  /* ---------- Go to residue ---------- */

  /* B:45, B/45, B 45, B45, 45B or 45, with an insertion code after the number: H:100A. B45 is chain B
     when the model has a chain of that name — the way the card and the labels write a residue. A letter right
     after the number is the insertion code when the model has that residue and no chain of that
     name, so 45B still means chain B wherever there is no residue 45B. A chain is matched as typed,
     and regardless of case only when no chain has exactly that name — an assembly can have both a
     and A. A bare number is the residue without an insertion code where there is one. */
  function goToResidue(raw) {
    const text = String(raw || '').trim();
    const entry = activeEntry();
    if (!entry || !entry.model) { updateStatus('Load and show a model first'); return; }
    let chain = ''; let resi = null; let icode = null;
    const chains = new Set(entry.atoms.map(atom => atom.chain || ''));
    const hasCode = code => entry.atoms.some(atom => atom.resi === resi && insertionCodeOf(atom) === code);
    /* A chain id may carry a copy suffix: a second chain written under one id is shown as A_2 (03b). */
    let match = text.match(/^([A-Za-z0-9]{1,4}(?:_\d+)?)[:/\s]+(-?\d+)([A-Za-z]?)$/);
    if (match) { chain = match[1]; resi = Number(match[2]); icode = match[3] || null; }
    else if ((match = text.match(/^(-?\d+)(\s*)([A-Za-z]{1,4})$/))) {
      resi = Number(match[1]); const letter = match[3];
      const code = letter.length === 1 && !match[2] ? [letter, letter.toUpperCase()].find(hasCode) : undefined;
      if (code && !chains.has(letter)) icode = code; else chain = letter;
    }
    else if ((match = text.match(/^(-?\d+)$/))) resi = Number(match[1]);
    else if ((match = text.match(/^([A-Za-z]{1,4})(-?\d+)([A-Za-z]?)$/)) && [...chains].some(name => name.toUpperCase() === match[1].toUpperCase())) { chain = match[1]; resi = Number(match[2]); icode = match[3] || null; }
    /* A ligand or ion by its name — ATP, MG, LIG_B — when no residue reading took the text or no such
       residue is there ("PO4" reads as chain PO, residue 4 only where the model has a chain PO). The
       first copy in chain order is the one gone to; the status names the others. */
    const ligand = ligandByName(entry, text);
    if (ligand && (resi === null || !entry.atoms.some(atom => atom.resi === resi && (!chain || (atom.chain || '') === chain || (atom.chain || '').toUpperCase() === chain.toUpperCase())))) { goToLigand(entry, ligand); return; }
    if (resi === null) { updateStatus('Type a residue number, optionally with its chain and insertion code: B:45, B45, 45B, 45, or H:100A — or a ligand by name, such as ATP'); return; }
    if (chain && !chains.has(chain)) chain = [...chains].find(name => name.toUpperCase() === chain.toUpperCase()) ?? chain;
    let candidates = entry.atoms.filter(atom => atom.resi === resi && (!chain || (atom.chain || '') === chain));
    if (icode !== null) candidates = candidates.filter(atom => insertionCodeOf(atom) === icode || insertionCodeOf(atom) === icode.toUpperCase());
    else if (candidates.some(atom => !insertionCodeOf(atom))) candidates = candidates.filter(atom => !insertionCodeOf(atom));
    /* A nucleotide has no Cα: Go to lands on its C1′, the atom its marker, card and pLDDT read, so the
       readout and the marker name one atom (it took the P, the first atom of the residue). */
    const atom = candidates.find(item => item.atom === 'CA' && !item.hetflag) || candidates.find(item => (item.atom === "C1'" || item.atom === 'C1*') && !item.hetflag) || candidates.find(item => item.atom === 'CA') || candidates[0];
    if (!atom) { announce('No residue ' + text + ' in ' + displayName(entry), 'error'); return; }
    goToAtom(entry, atom);
  }

  /* Select, frame and read out one atom's residue, as a click on it would. */
  function goToAtom(entry, atom) {
    const resi = atom.resi;
    /* Go to can be the second residue of Measure to…, whose result the status line then keeps. */
    const measuring = Boolean(measureFrom);
    /* An open card names the residue it was opened at; Go to moves the selection elsewhere, so the
       card closes, as it does for a click on the stage — its Enter would otherwise label the old one. */
    closeLabelEditor(false);
    handleAtomClick(entry, atom);
    const selection = { model: entry.model.getID(), resi };
    if (atom.chain) selection.chain = atom.chain;
    /* Frame the residue itself: 57A, not 57, 57A and 57B together. */
    const code = insertionCodeOf(atom);
    selection.predicate = item => insertionCodeOf(item) === code;
    viewer.zoomTo(selection); viewer.render(); syncViewsFrom(viewer);
    sequenceHover = { entryId: entry.id, chain: atom.chain || '', resi, icode: insertionCodeOf(atom) }; renderSequenceSoon();
    if (!measuring) updateStatus(residueText(entry, atom));
    /* A ligand or ion gone to opens its card, which has its Colour and Focus — unless a mode took the
       pick (Measure to…, measuring, drawing). */
    if (atom.hetflag && !isWater(atom) && !measuring && !measurementActive && !annotationActive) openLabelEditorForResidue(entry, atom);
  }

  /* The ligand groups of a model named `text` (case aside), first in chain order; null when none. */
  function ligandByName(entry, text) {
    const name = String(text || '').trim().toUpperCase();
    if (!name || !/^[A-Z0-9_]{1,8}$/.test(name)) return null;
    const groups = ligandGroups(entry).filter(group => group.resn === name).sort((a, b) => compareChains(a.chain, b.chain) || a.resi - b.resi);
    return groups.length ? groups : null;
  }

  function goToLigand(entry, groups) {
    const group = groups[0];
    const where = (group.chain ? group.chain + ':' : '') + residueNumber(group);
    /* The group's own atom, not its number typed back: a ligand with no chain id would otherwise go to
       the protein residue of the same number. */
    goToAtom(entry, group.atoms[0]);
    if (groups.length > 1) updateStatus(group.resn + ' ' + where + ' · ' + groups.length + ' copies in ' + displayName(entry) + ': ' + groups.map(item => item.chain + ':' + residueNumber(item)).join(', ') + ' — type one of them to go to it');
  }

