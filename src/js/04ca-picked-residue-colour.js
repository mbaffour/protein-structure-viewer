  /* Persistent single-residue colour controls in Annotate, even after the canvas popover closes. */
  function pickedResidueForColour() {
    if (!selectedResidue) return null;
    const entry = entryById(selectedResidue.entryId);
    return entry?.model ? { entry, atom: selectedResidue } : null;
  }

  function refreshPickedResidueColour() {
    const picker = root.querySelector('#gpv-picked-residue-colour');
    const apply = root.querySelector('#gpv-picked-residue-apply');
    const clear = root.querySelector('#gpv-picked-residue-clear');
    const note = root.querySelector('#gpv-picked-residue-note');
    const picked = pickedResidueForColour();
    picker.disabled = apply.disabled = !picked;
    if (!picked) {
      clear.disabled = true;
      delete picker.dataset.syncKey;
      note.textContent = 'Select one amino acid on the structure or sequence strip first.';
      return;
    }
    const { entry, atom } = picked;
    const state = cardPaintState(entry, atom);
    const current = state.covering?.color;
    const syncKey = cardPaintKey(entry, atom) + '|' + (current || '');
    if (syncKey !== picker.dataset.syncKey) {
      picker.value = current || root.querySelector('#gpv-selection-color').value;
      picker.dataset.syncKey = syncKey;
    }
    clear.disabled = !state.exact;
    const words = (atom.resn || 'RES') + ' ' + (atom.chain ? atom.chain + ':' : '') + residueNumber(atom);
    note.textContent = displayName(entry) + ' · ' + words + (current ? ' · current colour ' + current : ' · using the current colour scheme');
  }

  function changePickedResidueColour(remove) {
    const picked = pickedResidueForColour();
    if (!picked) return;
    const { entry, atom } = picked;
    const state = cardPaintState(entry, atom);
    if (remove && !state.exact) return;
    if (!remove && !atom.chain && entry.atoms.some(other => other.chain &&
        other.resi === atom.resi && insertionCodeOf(other) === insertionCodeOf(atom))) {
      announce('This blank chain ID is ambiguous with another chain at the same residue number. Give the chain an ID before colouring it.', 'error');
      return;
    }
    const color = root.querySelector('#gpv-picked-residue-colour').value;
    if (!remove && state.exact && state.exact === state.covering && state.exact.color === color) return;
    remember(remove ? 'remove residue colour override' : 'colour one residue');
    if (state.exact) selectionRecords = selectionRecords.filter(record => record !== state.exact);
    if (!remove) selectionRecords.push({
      id: nextAnnotationId++, entryId: entry.id, ...state.made, icodes: [insertionCodeOf(atom)], action: 'paint', color,
      ...(state.exact?.name ? { name: state.exact.name } : {})
    });
    renderSelectionList();
    applyStyle();
    refreshCardPaint();
    updateStatus((remove ? 'Removed colour override for ' : 'Coloured ') + (atom.resn || 'RES') + ' ' +
      (atom.chain ? atom.chain + ':' : '') + residueNumber(atom));
  }

  root.querySelector('#gpv-picked-residue-apply').addEventListener('click', () => changePickedResidueColour(false));
  root.querySelector('#gpv-picked-residue-clear').addEventListener('click', () => changePickedResidueColour(true));
  root.querySelector('#gpv-label-text').addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    addOrEditLabel();
  });
