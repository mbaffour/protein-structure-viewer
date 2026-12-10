  /* Optional camera-driven detail. Scope it to the primary interactive view, not saved
     scene representations, export cameras, or the independently controlled comparison panels. */
  const autoAtomDetailControl = root.querySelector('#gpv-auto-atom-detail');
  const autoAtomDetailStatus = root.querySelector('#gpv-auto-atom-detail-status');
  let autoAtomDetailCache = null;
  let autoAtomDetailActive = null;
  let autoAtomDetailTimer = 0;

  function autoAtomDetailTarget() {
    if (!selectedResidue) return null;
    const entry = entryById(selectedResidue.entryId);
    if (!entry?.model || !displayedEntries().includes(entry)) return null;
    if (autoAtomDetailCache?.selection === selectedResidue && autoAtomDetailCache.atoms === entry.atoms) {
      return autoAtomDetailCache.target;
    }
    const anchor = residueAlphaCarbon(entry, selectedResidue.chain, selectedResidue.resi, selectedResidue.icode);
    const polymerCa = anchor?.atom === 'CA' && !anchor.hetflag;
    const keys = polymerCa ? new Set(entry.atoms.filter(atom => atom.atom === 'CA' && !atom.hetflag &&
      (atom.x - anchor.x) ** 2 + (atom.y - anchor.y) ** 2 + (atom.z - anchor.z) ** 2 <= 49).map(focusKey)) : null;
    const hasDetail = keys && entry.atoms.some(atom => !atom.hetflag && atom.atom !== 'CA' && keys.has(focusKey(atom)));
    const target = hasDetail ? { entry, anchor, keys } : null;
    autoAtomDetailCache = { selection: selectedResidue, atoms: entry.atoms, target };
    return target;
  }

  function applyAutoAtomDetail(model, entry, host) {
    const detail = autoAtomDetailActive;
    if (host !== viewer || detail?.entry !== entry || !autoAtomDetailControl.checked ||
        root.querySelector('#gpv-style').value !== 'cartoon') return;
    const hidden = entry.hiddenChains || [];
    const threshold = entry.scores.length ? hideBelow() : 0;
    const paint = paintLookup(entry);
    const color = paint ? { colorfunc: atom => paint(atom) || elementColorOf(atom) } : { colorscheme: 'default' };
    model.setStyle({ predicate: atom => !atom.hetflag && detail.keys.has(focusKey(atom)) &&
      !hidden.includes(atom.chain || '') && (!threshold || Number(atom.b) >= threshold) },
      { stick: { radius: 0.16, ...color } }, true);
  }

  function updateAutoAtomDetail() {
    autoAtomDetailTimer = 0;
    const enabled = autoAtomDetailControl.checked;
    autoAtomDetailStatus.hidden = !enabled;
    const cartoon = root.querySelector('#gpv-style').value === 'cartoon';
    const surface = root.querySelector('#gpv-surface').value !== 'none';
    const target = enabled && cartoon && !surface ? autoAtomDetailTarget() : null;
    if (enabled && (document.hidden || exportsInFlight)) {
      autoAtomDetailTimer = setTimeout(updateAutoAtomDetail, 160);
      return;
    }
    /* Hysteresis keeps the representation from blinking on/off at one zoom boundary. */
    const scale = target ? pixelsPerAngstrom(viewer, target.anchor) : null;
    const threshold = target === autoAtomDetailActive ? 15 : 19;
    const next = scale && scale >= threshold ? target : null;
    const message = next ? 'Close-up: sticks around ' + (next.anchor.resn || 'residue') + ' ' +
      (next.anchor.chain ? next.anchor.chain + ':' : '') + residueNumber(next.anchor) :
      !cartoon || surface ? 'Close-up detail is available in Cartoon mode without a surface.' :
      target ? 'Zoom in to show nearby atoms.' :
      selectedResidue ? 'Select a protein residue with atomic coordinates.' : 'Select a protein residue, then zoom in.';
    if (autoAtomDetailStatus.textContent !== message) autoAtomDetailStatus.textContent = message;
    if (next !== autoAtomDetailActive) { autoAtomDetailActive = next; applyStyle(); }
    if (enabled) autoAtomDetailTimer = setTimeout(updateAutoAtomDetail, 160);
    else autoAtomDetailCache = null;
  }

  autoAtomDetailControl.addEventListener('change', () => {
    clearTimeout(autoAtomDetailTimer);
    updateAutoAtomDetail();
  });
