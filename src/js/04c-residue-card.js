  /* ---------- Residue card, residue marker and Measure to… ----------
     "Select a residue and show what it is on the canvas; measure between residues, in contact or
     not." The label editor (04a) already opens at a clicked residue, so it becomes the residue card:
     above the label field it says what the residue is — pLDDT, secondary structure, how many
     residues sit around it. A small marker on the canvas keeps naming the selected residue after
     the card closes. And Measure to… (or M) takes the residue as the first point of a one-shot
     distance to the next residue clicked. All of it is UI state: the card and the marker are saved
     nowhere and never reach an export, and the measurement it makes is an ordinary measurement
     record, so scenes, sessions, share links and reports keep their shape. */

  /* The residue Measure to… measures from while it waits for the second click:
     { entryId, chain, resi, name }, or null when nothing is armed. */
  let measureFrom = null;

  /* What a residue-to-residue measurement made from the card joins: 'ca' (the two Cα atoms, as
     2.50.0 always did) or 'closest' (the closest heavy-atom pair of the two residues). A UI
     preference, kept in the same store as the others under `measureAtoms`; the record it makes is
     an ordinary two-atom distance either way, so nothing saved changes shape. Read here, at start-up,
     because the card's select is built only when the card first opens. */
  const measureAtomChoices = ['ca', 'closest'];
  let measureAtoms = storedMeasureAtoms();
  /* The card's contacts list for this opening of the card — { entryId, chain, resi, cutoff, rows,
     near } once the list has been opened, null before. Worked out on first open and kept until the
     card closes or opens at another residue, so hovering and measuring rows never recompute it. */
  let cardContacts = null;
  /* The residue a contacts row is pointing at while the pointer or focus is on it:
     { entryId, chain, resi }, drawn as a temporary label on the main view only. */
  let contactHover = null;
  /* True while a spin video records the stage canvas (30): the marker would be in every frame, but
     the residue stays selected — colour by distance from it is what such a video is often for. */
  let markerHiddenForVideo = false;

  function storedMeasureAtoms() {
    const stored = readJson(preferenceKey, null);
    return stored && typeof stored === 'object' && measureAtomChoices.includes(stored.measureAtoms) ? stored.measureAtoms : 'ca';
  }

  /* The atom that stands for a residue — the Cα, else a nucleotide's P, else the residue's first
     atom — so the card, the marker and a measurement read the same atom whichever atom of the
     residue the click happened to land nearest. With an insertion code ('' for none) it is that
     residue's atom — 100A's, not 100's; with null, as the contacts rows call it, any residue numbered
     resi. A ligand or ion — a group of hetero atoms alone — stands for itself by its centre atom
     (ligandCentreAtom): its first atom was an arbitrary end of it, and the card's measure choice read
     "CHA–CHA" for a haem. */
  function residueAlphaCarbon(entry, chain, resi, icode = null) {
    let found = null; const own = [];
    for (const atom of entry.atoms) {
      if ((atom.chain || '') !== (chain || '') || atom.resi !== resi) continue;
      if (icode !== null && insertionCodeOf(atom) !== icode) continue;
      if (atom.atom === 'CA' && !atom.hetflag) return atom;
      own.push(atom);
      if (!found || (atom.atom === 'P' && found.atom !== 'P')) found = atom;
    }
    if (found && own.every(atom => atom.hetflag)) return ligandCentreAtom(own) || found;
    return found;
  }

  /* The heavy atom of a ligand nearest the centroid of its heavy atoms — the atom a measurement from
     the ligand starts at, its marker sits on and its label is anchored to; the first such atom in file
     order on a tie, so the answer depends on the file alone. An ion is its own atom. */
  function ligandCentreAtom(atoms) {
    const heavy = atoms.filter(atom => atomElement(atom) !== 'H' && atomElement(atom) !== 'D');
    if (!heavy.length) return null;
    const centre = heavy.reduce((sum, atom) => ({ x: sum.x + atom.x / heavy.length, y: sum.y + atom.y / heavy.length, z: sum.z + atom.z / heavy.length }), { x: 0, y: 0, z: 0 });
    let best = null; let bestDistance = Infinity;
    heavy.forEach(atom => { const d2 = squaredDistance(atom, centre); if (d2 < bestDistance - 1e-9) { bestDistance = d2; best = atom; } });
    return best;
  }

  /* How the card names the atom its distances start from: "Cα–Cα" between amino acids, "P–P" between
     nucleotides, "centre atom C14" for a ligand of several atoms, the ion's own atom for an ion. */
  function cardReachWords(entry, atom) {
    const word = atomWord(atom);
    if (atom.hetflag) return heteroGroupAtoms(entry, atom).length > 1 ? 'centre atom ' + word : word;
    return word === 'Cα' ? 'Cα–Cα' : word + '–' + word;
  }

  /* Whether this model's secondary structure says anything. 3Dmol assigns `ss` from HELIX/SHEET
     records or its own DSSP-like pass; a file it gave nothing to has 'c' (or no value) on every
     residue, and a card reading "loop" for every residue of a helical protein would be wrong, so
     such a model gets no secondary-structure word at all. Cached on the atoms array it describes. */
  function entryHasSecondaryStructure(entry) {
    if (!entry.ssCache || entry.ssCache.atoms !== entry.atoms) {
      entry.ssCache = { atoms: entry.atoms, known: entry.atoms.some(atom => atom.atom === 'CA' && (atom.ss === 'h' || atom.ss === 's')) };
    }
    return entry.ssCache.known;
  }

  const secondaryStructureWords = { h: 'α-helix', s: 'β-strand', c: 'loop' };
  function secondaryStructureWord(entry, atom) {
    /* A ligand or ion has no secondary structure; 3Dmol gives its atoms 'c', which read "loop". */
    if (!atom || atom.hetflag || !entryHasSecondaryStructure(entry)) return '';
    return secondaryStructureWords[atom.ss] || '';
  }

  /* `pLDDT 94.8 · α-helix · 7 residues within 4.5 Å`, each part only when it is known. The count is
     the proximity tool's own answer for this residue at the panel's cutoff, so the two never
     disagree; it is worked out once when the card opens, not every frame it follows the residue.
     The count comes back apart from the rest because the card makes it the link that opens the
     contacts list. */
  function residueCardFacts(entry, atom) {
    const parts = [];
    /* The residue's confidence atom — its Cα, a nucleotide's C1′ — as Composition, the FASTA and the
       profile read it, not the P the card stands a nucleotide by (J3-2). */
    const confidence = residueConfidenceText(entry, atom);
    if (confidence) parts.push(confidence);
    const ss = secondaryStructureWord(entry, atom);
    if (ss) parts.push(ss);
    const near = entry.model ? nearbyResidues({ entry, mode: 'residue', residue: { chain: atom.chain || '', resi: atom.resi, icode: insertionCodeOf(atom) } }) : null;
    const nearText = near && !near.error ? plural(near.residues.length, 'residue') + ' within ' + near.cutoff + ' Å' : '';
    return { parts, nearText };
  }

  /* The card's own parts, made once with the editor (labelEditorElement) and placed by it: the
     facts line under the residue line, the contacts list under that, and Measure to…, the measure
     choice, Contacts and the distances CSV among the buttons. */
  function residueCardElements() {
    const facts = document.createElement('div');
    facts.id = 'gpv-residue-card-facts'; facts.className = 'gpv-residue-card-facts text-small'; facts.hidden = true;
    const measure = document.createElement('button');
    measure.type = 'button'; measure.className = 'btn btn-ghost'; measure.id = 'gpv-label-editor-measure'; measure.textContent = 'Measure to…';
    measure.addEventListener('click', measureToFromCard);
    const contacts = document.createElement('button');
    contacts.type = 'button'; contacts.className = 'btn btn-ghost'; contacts.id = 'gpv-label-editor-contacts'; contacts.textContent = 'Contacts';
    contacts.title = 'List the residues in contact with this one — the residues counted on the line above — nearest first, with the closest atoms and the Cα–Cα distance';
    contacts.setAttribute('aria-controls', 'gpv-residue-contacts'); contacts.setAttribute('aria-expanded', 'false');
    contacts.addEventListener('click', toggleResidueContacts);
    const distances = document.createElement('button');
    distances.type = 'button'; distances.className = 'btn btn-ghost'; distances.id = 'gpv-label-editor-distances'; distances.textContent = 'Distances CSV';
    distances.title = 'Download the distance from this residue to every residue of its model — Cα–Cα and closest heavy atoms — nearest first';
    distances.addEventListener('click', downloadResidueDistancesFromCard);
    const polar = document.createElement('button');
    polar.type = 'button'; polar.className = 'btn btn-ghost'; polar.id = 'gpv-label-editor-polar'; polar.textContent = 'Polar contacts';
    polar.title = 'Draw this residue’s hydrogen bonds (blue), salt bridges (red) and metal coordination (magenta, with the rest of each bound metal’s coordination) as dashed lines, with the side chains (and the backbone atoms that take part) as sticks, in one undo step';
    polar.addEventListener('click', drawCardPolarContacts);
    /* Colour: this residue drawn in the well's colour over the colour scheme — a Colour residues row of
       one residue, one undo step — and Uncolour once it is. The well starts at Annotate's Highlight
       colour; while the residue is coloured it shows that colour, and changing it recolours the row in
       place, one undo step per change, as a row's own well does. */
    const paint = document.createElement('button');
    paint.type = 'button'; paint.className = 'btn btn-ghost'; paint.id = 'gpv-label-editor-paint'; paint.textContent = 'Colour';
    paint.title = 'Draw this residue in the colour beside, over the colour scheme (a Colour residues selection)';
    paint.addEventListener('click', colourResidueFromCard);
    const paintColor = document.createElement('input');
    paintColor.type = 'color'; paintColor.className = 'form-control form-control-color'; paintColor.id = 'gpv-label-editor-paint-color';
    paintColor.title = 'The colour Colour draws this residue in; while it is coloured, a new colour here recolours it';
    paintColor.setAttribute('aria-label', 'Colour for this residue');
    paintColor.addEventListener('input', () => recolourResidueFromCard(paintColor));
    paintColor.addEventListener('change', () => { delete paintColor.dataset.remembered; renderSelectionList(); refreshCardPaint(); });
    /* Focus (2.54.0): zoom to the residue's site, its side chains as sticks, its residues labelled and
       its interactions drawn, in one undo step (focusOnResidue). */
    const focus = document.createElement('button');
    focus.type = 'button'; focus.className = 'btn btn-ghost'; focus.id = 'gpv-label-editor-focus'; focus.textContent = 'Focus';
    focus.title = 'Zoom to this residue and the residues within 5 Å, draw their side chains as sticks, label the residues it interacts with and draw its interactions — one undo step; Clear focus or Undo takes it back';
    focus.addEventListener('click', focusFromCard);
    const atoms = document.createElement('label');
    atoms.className = 'gpv-residue-card-atoms text-small'; atoms.id = 'gpv-label-editor-measure-atoms-wrap';
    atoms.title = 'What Measure to…, M, a click on a contact and Measure all join: the two residues’ Cα atoms, or their closest pair of heavy atoms. Remembered for next time; the contact and distance map always measures Cα–Cα';
    const select = document.createElement('select');
    select.className = 'form-select'; select.id = 'gpv-label-editor-measure-atoms';
    [['ca', 'Cα–Cα'], ['closest', 'closest atoms']].forEach(([value, text]) => select.append(new Option(text, value)));
    select.value = measureAtoms;
    select.addEventListener('change', () => setMeasureAtoms(select.value));
    atoms.append('Measure ', select);
    const list = residueContactsElement();
    return { facts, measure, contacts, distances, polar, paint, paintColor, focus, atoms, list };
  }

  /* The contacts list: three actions over a scrolling list of rows, each row a button so the list
     can be walked with Tab and a row measured with Enter. Filled by renderResidueContacts. */
  function residueContactsElement() {
    const panel = document.createElement('div');
    panel.id = 'gpv-residue-contacts'; panel.className = 'gpv-residue-contacts'; panel.hidden = true;
    const tools = document.createElement('div'); tools.className = 'gpv-residue-contacts-tools';
    const button = (id, text, title, action) => {
      const item = document.createElement('button');
      item.type = 'button'; item.className = 'btn btn-ghost'; item.id = id; item.textContent = text; item.title = title;
      /* Highlight follows the Action: it reads Colour under Colour residues (03 relabelHighlightButtons). */
      if (text === 'Highlight') { item.dataset.gpvHighlight = text; item.textContent = highlightButtonText(text); }
      item.addEventListener('click', action);
      return item;
    };
    tools.append(
      button('gpv-residue-contacts-measure-all', 'Measure all', 'Draw a measurement from this residue to every residue listed — Cα–Cα or closest atoms, as the Measure choice says — in one undo step', measureAllContacts),
      button('gpv-residue-contacts-highlight', 'Highlight', 'Highlight the listed residues in the Annotate tab’s highlight colour — what Highlight nearby residues makes for this residue', highlightContactsFromCard),
      button('gpv-residue-contacts-copy', 'Copy', 'Copy the list as tab-separated text: residue, chain, closest distance, the two atoms, any covalent bond, hydrogen bond or salt bridge, Cα–Cα distance', copyContactsFromCard)
    );
    const rows = document.createElement('ul'); rows.className = 'gpv-residue-contacts-rows'; rows.id = 'gpv-residue-contacts-rows';
    rows.setAttribute('aria-label', 'Residues in contact');
    const empty = document.createElement('div'); empty.className = 'gpv-residue-contacts-empty text-small'; empty.hidden = true;
    panel.append(tools, rows, empty);
    return panel;
  }

  /* Called by openLabelEditor once the head line is set. A residue's card gets the two lines,
     Measure to…, the measure choice and Contacts; annotation and measurement text, which belong to no
     one residue, get none of them. Every opening starts with the contacts list closed and uncomputed. */
  function fillResidueCard(host, target, residueLine) {
    resetResidueContacts(true);
    const facts = host.querySelector('#gpv-residue-card-facts');
    const own = ['#gpv-label-editor-paint', '#gpv-label-editor-paint-color', '#gpv-label-editor-focus', '#gpv-label-editor-measure', '#gpv-label-editor-contacts', '#gpv-label-editor-distances', '#gpv-label-editor-polar', '#gpv-label-editor-measure-atoms-wrap'].map(selector => host.querySelector(selector));
    const entry = residueLine && !textWithoutResidue(target) ? entryById(target.entryId) : null;
    if (!entry || !target.atom) { facts.hidden = true; facts.textContent = ''; own.forEach(item => { item.hidden = true; }); return; }
    const chain = target.atom.chain || '';
    const atom = residueAlphaCarbon(entry, chain, target.atom.resi, insertionCodeOf(target.atom)) || target.atom;
    /* The model is named only when there is more than one to tell apart. */
    host.querySelector('.gpv-label-editor-residue').textContent = residueName(atom, 'prose') + (structures.length > 1 ? ' · ' + displayName(entry) : '');
    const { parts, nearText } = residueCardFacts(entry, atom);
    /* The line reads exactly as before — the count is a link only in how it behaves. */
    facts.replaceChildren();
    if (parts.length) facts.append(parts.join(' · ') + (nearText ? ' · ' : ''));
    if (nearText) {
      const link = document.createElement('button');
      link.type = 'button'; link.className = 'gpv-residue-card-near'; link.id = 'gpv-residue-card-near'; link.textContent = nearText;
      link.title = 'List these residues: closest atoms and Cα–Cα distance for each';
      link.setAttribute('aria-controls', 'gpv-residue-contacts'); link.setAttribute('aria-expanded', 'false');
      link.addEventListener('click', toggleResidueContacts);
      facts.append(link);
    }
    facts.hidden = !parts.length && !nearText;
    own.forEach(item => { item.hidden = false; });
    const select = host.querySelector('#gpv-label-editor-measure-atoms');
    if (select.value !== measureAtoms) select.value = measureAtoms;
    /* A nucleotide stands for itself by its P: its card says P–P, never Cα–Cα; a ligand by its centre
       atom, named. The buttons' tooltips name the same atoms. */
    const reach = cardReachWords(entry, atom);
    select.options[0].textContent = reach;
    host.dataset.reach = reach;
    host.querySelector('#gpv-label-editor-contacts').title = 'List the residues in contact with this one — the residues counted on the line above — nearest first, with the closest atoms and the ' + (atom.hetflag ? 'distance from the ' + reach : reach + ' distance');
    host.querySelector('#gpv-label-editor-distances').title = 'Download the distance from this ' + (atom.hetflag ? 'ligand' : 'residue') + ' to every residue of its model — ' + (atom.hetflag ? 'from its ' + reach : reach) + ' and closest heavy atoms — nearest first';
    fillCardPaint(host, entry, atom);
    refreshMeasureToButton();
  }

  /* The kinds of text the editor opens on that are not one residue's: no card, no Measure to…. */
  function textWithoutResidue(editor) {
    return editor.kind === 'annotation' || editor.kind === 'measurement';
  }

  /* One mode at a time: a click while measuring or drawing already belongs to that mode, so the
     one-shot cannot be armed beside either. Null when nothing is in the way. */
  function measureToBlocker() {
    if (measurementActive) return 'Measure to… is off while measurement mode is on — stop measuring first';
    if (annotationActive) return 'Measure to… is off while drawing — stop drawing first';
    return null;
  }

  /* Run when the card opens and every frame it follows its residue, so turning measurement or
     drawing on or off from the panel while the card is open is reflected at once. Assignments are
     skipped when nothing changed, to leave the DOM alone 60 times a second. */
  function refreshMeasureToButton() {
    const button = labelEditorHost && labelEditorHost.querySelector('#gpv-label-editor-measure');
    if (!button || button.hidden) return;
    const blocker = measureToBlocker();
    const reach = labelEditorHost.dataset.reach || 'Cα–Cα';
    const ligand = !/–/.test(reach);
    const title = blocker || (measureAtoms === 'closest' ? 'Measure the closest heavy-atom distance from this ' + (ligand ? 'ligand' : 'residue') : ligand ? 'Measure the distance from this ligand’s ' + reach : 'Measure the ' + reach + ' distance from this residue') + ' to the next residue you click (M)';
    if (button.disabled !== Boolean(blocker)) button.disabled = Boolean(blocker);
    if (button.title !== title) button.title = title;
  }

  /* The card's residue as a Colour residues row would name it — { chain, residues, icodes? } — and
     the paint rows of its model that take it in: `exact`, a row of this residue alone, and `covering`,
     the row whose colour it is drawn in now (the later row wins, as paintLookup decides). */
  function cardPaintState(entry, atom) {
    const chain = atom.chain || ''; const code = insertionCodeOf(atom);
    const made = { chain, ...selectionResidues([atom]) };
    const takes = record => record.action === 'paint' && record.entryId === entry.id && (!record.chain || record.chain === chain) && record.residues.some((resi, index) => resi === atom.resi && (!Array.isArray(record.icodes) || (record.icodes[index] || '') === code));
    const rows = selectionRecords.filter(takes);
    const key = selectionResidueKeys(made).join();
    const exact = rows.filter(record => (record.chain || '') === chain && selectionResidueKeys(record).join() === key).pop() || null;
    return { made, exact, covering: rows[rows.length - 1] || null };
  }

  /* The well and the button follow the residue's paint: its colour and Uncolour while it is coloured,
     the Highlight colour and Colour while it is not. */
  function fillCardPaint(host, entry, atom) {
    const { covering } = cardPaintState(entry, atom);
    const well = host.querySelector('#gpv-label-editor-paint-color');
    /* An uncoloured residue keeps a colour picked for it in the well until the card moves on, so the
       next press of Colour uses it; otherwise the well shows the residue's colour or the Highlight colour. */
    const chosen = !covering && well.dataset.chosen === cardPaintKey(entry, atom);
    if (!chosen) delete well.dataset.chosen;
    const wanted = covering ? covering.color : root.querySelector('#gpv-selection-color').value;
    if (well.value !== wanted && !well.dataset.remembered && !chosen) well.value = wanted;
    const button = host.querySelector('#gpv-label-editor-paint');
    button.textContent = covering ? 'Uncolour' : 'Colour';
    button.title = covering ? 'Take this residue’s own colour away (the colour scheme shows again)' : 'Draw this residue in the colour beside, over the colour scheme (a Colour residues selection)';
  }

  function cardPaintKey(entry, atom) { return entry.id + '|' + (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom); }

  function refreshCardPaint() {
    const picked = cardResidue(); if (!picked || !labelEditorHost) return;
    fillCardPaint(labelEditorHost, picked.entry, picked.atom);
  }

  /* A ligand's row is named by the ligand in the key ("ATP C:1"); a residue's by its residues, as
     every row is by default. */
  function cardPaintName(atom) {
    return atom.hetflag ? (atom.resn || 'LIG') + ' ' + (atom.chain ? atom.chain + ':' : '') + residueNumber(atom) : '';
  }

  function colourResidueFromCard() {
    const picked = cardResidue();
    if (!picked) { if (labelEditor && !textWithoutResidue(labelEditor)) updateStatus('That residue’s model is no longer loaded'); return; }
    const { entry, atom } = picked;
    const words = residueName(atom, 'prose');
    const state = cardPaintState(entry, atom);
    if (state.exact) {
      remember('uncolour residue');
      selectionRecords = selectionRecords.filter(record => record !== state.exact);
      renderSelectionList(); applyStyle(); refreshCardPaint();
      updateStatus('Uncoloured ' + words + (cardPaintState(entry, atom).covering ? ' · it is still coloured by the row ' + selectionDefaultName(cardPaintState(entry, atom).covering) : '') + ' · one undo step');
      return;
    }
    if (state.covering) {
      updateStatus(words + ' is coloured as part of the row ' + (state.covering.name || selectionDefaultName(state.covering)) + ' — remove or recolour that row in Annotate → Selections; a new colour in the well here colours this residue alone');
      return;
    }
    const color = labelEditorHost.querySelector('#gpv-label-editor-paint-color').value;
    remember('colour residue');
    const name = cardPaintName(atom);
    selectionRecords.push({ id: nextAnnotationId++, entryId: entry.id, ...state.made, action: 'paint', color, ...(name ? { name } : {}) });
    renderSelectionList(); applyStyle(); refreshCardPaint();
    updateStatus('Coloured ' + words + ' ' + colourName(color) + ' · Uncolour takes it away · Annotate → Selections to rename it');
  }

  /* The well changed: a coloured residue's own row takes the colour in place; a residue coloured only
     as part of a longer row gets a row of its own over it (the later row wins); an uncoloured one keeps
     the colour for the next press of Colour. The undo step is taken on the first input of a drag. */
  function recolourResidueFromCard(well) {
    const picked = cardResidue(); if (!picked) return;
    const { entry, atom } = picked;
    const state = cardPaintState(entry, atom);
    if (!state.covering) { well.dataset.chosen = cardPaintKey(entry, atom); return; }
    if (!well.dataset.remembered) { remember('residue colour'); well.dataset.remembered = '1'; }
    if (state.exact) state.exact.color = well.value;
    else { const name = cardPaintName(atom); selectionRecords.push({ id: nextAnnotationId++, entryId: entry.id, ...state.made, action: 'paint', color: well.value, ...(name ? { name } : {}) }); }
    applyStyle();
    updateStatus(residueName(atom, 'prose') + ' coloured ' + colourName(well.value));
  }

  function measureToFromCard() {
    const editor = labelEditor;
    if (!editor || textWithoutResidue(editor)) return;
    const blocker = measureToBlocker();
    if (blocker) { updateStatus(blocker); return; }
    const entry = entryById(editor.entryId);
    closeLabelEditor(true);
    if (!entry) { updateStatus('That residue’s model is no longer loaded'); return; }
    armMeasureTo(entry, editor.atom);
  }

  /* M: the residue already selected, without opening the card. */
  function measureToFromSelection() {
    if (!selectedResidue) { updateStatus('Select a residue first — click it in the viewer or the sequence strip — then press M to measure from it'); return; }
    const blocker = measureToBlocker();
    if (blocker) { updateStatus(blocker); return; }
    const entry = entryById(selectedResidue.entryId);
    if (!entry) { updateStatus('The selected residue’s model is no longer loaded'); return; }
    closeLabelEditor(false);
    armMeasureTo(entry, selectedResidue);
  }

  function armMeasureTo(entry, atom) {
    const chain = atom.chain || '';
    const first = residueAlphaCarbon(entry, chain, atom.resi, insertionCodeOf(atom));
    if (!first) { updateStatus('No atoms of that residue are loaded to measure from'); return; }
    measureFrom = { entryId: entry.id, chain, resi: atom.resi, icode: insertionCodeOf(atom), name: labelEditorDefaultText(first) };
    root.querySelector('#gpv-stage').classList.add('is-measuring-to');
    updateStatus('Click a second residue to measure from ' + measureFrom.name + ' · Esc cancels');
  }

  /* Returns whether there was anything to cancel, so Esc can tell whether it was used. */
  function cancelMeasureTo(announceIt = false) {
    if (!measureFrom) return false;
    measureFrom = null;
    root.querySelector('#gpv-stage').classList.remove('is-measuring-to');
    if (announceIt) updateStatus('Measure to… cancelled');
    return true;
  }

  /* Turning measuring, drawing or Drag to select on drops an armed Measure to…: the next click is
     that mode's now. The card's button follows the change too. */
  function measureToModesChanged() {
    if (measurementActive || annotationActive || boxSelectMode) cancelMeasureTo(false);
    refreshMeasureToButton();
  }

  /* Every residue's heavy atoms, in file order, keyed chain|resi|icode — so the closest-pair search below
     does not filter the whole model once per pair when a contacts list asks it twenty times over, or
     the validation once per residue of a chain. Cached on the atoms array it indexes; the atoms are
     the model's own objects, so a superposition that moves them moves what the index holds. */
  function residueHeavyAtomIndex(entry) {
    if (!entry.residueAtomCache || entry.residueAtomCache.atoms !== entry.atoms) {
      const map = new Map();
      heavyAtoms(entry).forEach(atom => {
        const key = (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(atom);
      });
      entry.residueAtomCache = { atoms: entry.atoms, map };
    }
    return entry.residueAtomCache.map;
  }

  /* The closest approach of the two residues' heavy atoms — what says whether they touch, which the
     Cα–Cα distance alone does not — as the pair of atoms itself, so a measurement can be drawn
     between them. A residue has a few dozen atoms at most, so every pair is tried; a tie keeps the
     first pair found in atom order, so the answer never depends on anything but the file. A residue is
     its chain, number and insertion code: 57, 57A and 57B are three residues — before 2.52.0 they were
     one atom set, and Measure to… from 57 to 57B paired an atom with itself (0.00 Å). */
  function closestHeavyAtomPair(entryA, residueA, entryB, residueB) {
    const atomsA = residueHeavyAtomIndex(entryA).get((residueA.chain || '') + '|' + residueA.resi + '|' + insertionCodeOf(residueA)) || [];
    const atomsB = residueHeavyAtomIndex(entryB).get((residueB.chain || '') + '|' + residueB.resi + '|' + insertionCodeOf(residueB)) || [];
    let best = Infinity; let a = null; let b = null;
    for (const first of atomsA) {
      for (const second of atomsB) {
        const d2 = squaredDistance(first, second);
        if (d2 < best) { best = d2; a = first; b = second; }
      }
    }
    return a ? { a, b, distance: Math.sqrt(best) } : null;
  }

  function closestHeavyAtomDistance(entryA, residueA, entryB, residueB) {
    const pair = closestHeavyAtomPair(entryA, residueA, entryB, residueB);
    return pair ? pair.distance : null;
  }

  /* The second click of an armed Measure to…, from handleAtomClick — so a click in the viewer, a
     pick in the strip or the letters, and Go to all finish it the same way. The result is the
     record measurement mode would have made for a click on each Cα: drawn by drawMeasurements,
     listed, exported, saved and undone exactly like one, as one undo step. */
  function finishMeasureTo(entry, atom) {
    const from = measureFrom;
    const chain = atom.chain || '';
    /* A slip onto the same residue measures nothing and keeps the arm, so the next click can still
       land on the residue that was meant. */
    if (from.entryId === entry.id && from.chain === chain && from.resi === atom.resi && (from.icode || '') === insertionCodeOf(atom)) {
      updateStatus('That is ' + from.name + ' itself — nothing measured · click a different residue, or Esc to cancel');
      return;
    }
    cancelMeasureTo(false);
    const fromEntry = entryById(from.entryId);
    const made = fromEntry && measureResiduePair(fromEntry, from, entry, { chain, resi: atom.resi, icode: insertionCodeOf(atom) }, measureAtoms);
    if (!made) { updateStatus('The first residue’s model is no longer loaded · nothing measured'); return; }
    updateStatus(from.name + ' — ' + made.summary);
  }

  /* The record measurement mode would have made for a click on each residue's Cα — or, with atoms
     'closest', on the two atoms of their closest heavy-atom pair: drawn by drawMeasurements, listed,
     exported, saved and undone exactly like one, as one undo step. Shared by Measure to…, the card's
     contacts list and a click on the distance map (19), so they can never make different records;
     the map leaves `atoms` at its default because the map is a Cα map. Returns the two atoms, the
     distances and the status-line wording after the first residue's name, or null when either
     residue has no atoms loaded. */
  function measureResiduePair(entryA, residueA, entryB, residueB, atoms = 'ca') {
    const made = residuePairMeasurement(entryA, residueA, entryB, residueB, atoms);
    if (!made) return null;
    remember('measurement');
    measurementRecords.push(made.record);
    renderMeasurementList(); rebuildOverlays();
    return made;
  }

  /* The measurement record for a residue pair and what to say about it, without taking an undo step
     or adding it — so Measure all can add a whole list under one step. */
  function residuePairMeasurement(entryA, residueA, entryB, residueB, atoms = 'ca') {
    const chainA = residueA.chain || ''; const chainB = residueB.chain || '';
    /* Every caller names the residue with its insertion code ('' for none): the selected residue, the
       card's, a contacts row, a cell of the distance map. */
    const alphaA = residueAlphaCarbon(entryA, chainA, residueA.resi, insertionCodeOf(residueA));
    const alphaB = residueAlphaCarbon(entryB, chainB, residueB.resi, insertionCodeOf(residueB));
    if (!alphaA || !alphaB) return null;
    const nearest = closestHeavyAtomPair(entryA, residueA, entryB, residueB);
    const closest = nearest ? nearest.distance : null;
    /* A residue with no heavy atom has no closest pair to draw; its Cα (or stand-in) still has a place. */
    const byAtoms = atoms === 'closest' && nearest;
    const first = byAtoms ? nearest.a : alphaA;
    const second = byAtoms ? nearest.b : alphaB;
    const record = { id: nextAnnotationId++, type: 'distance', points: [atomReference(entryA, first), atomReference(entryB, second)] };
    const distance = Math.sqrt(squaredDistance(first, second));
    const pair = [first, second].map(atomWord).join('–');
    /* The closest approach is worth a mention only when it says something the Cα distance does not —
       and is the distance itself when the closest atoms were measured. */
    const contact = !byAtoms && closest !== null && closest < distance - 0.05 ? ' · closest atoms ' + closest.toFixed(1) + ' Å' : '';
    return { record, first, second, distance, closest, summary: labelEditorDefaultText(second) + ': ' + pair + ' ' + distance.toFixed(2) + ' Å' + contact };
  }

  /* Distances from this residue: the card's residue against every residue of its model (one
     representative atom per residue, as the sequence strip and the distance map use — the Cα, else
     a nucleotide's P), with the closest heavy-atom approach for every one of them. One residue
     against a model is a few hundred thousand distance checks at most, so nothing is cut off by a
     cutoff here. The residue itself is left out: its distance to itself says nothing, and the
     first row is then the nearest other residue. Rows nearest first. A residue is its chain, number
     and insertion code: 57A is measured from as itself, and 57 and 57B are rows of their own. Each row
     says which atoms its distance joins: Cα–Cα for amino acids, P–P for nucleotides. */
  function residueDistanceRows(entry, chain, resi, icode = '') {
    const origin = residueAlphaCarbon(entry, chain, resi, icode);
    if (!origin) return null;
    const heavy = heavyAtoms(entry).filter(atom => !isWater(atom));
    const own = heavy.filter(atom => sameResidue(atom, chain, resi, icode));
    /* One pass over the model's heavy atoms, each tried against the few atoms of this residue. */
    const closest = new Map();
    heavy.forEach(atom => {
      if (atom.hetflag || sameResidue(atom, chain, resi, icode)) return;
      let best = Infinity;
      for (const mine of own) { const d2 = squaredDistance(atom, mine); if (d2 < best) best = d2; }
      const key = (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom);
      if (!closest.has(key) || closest.get(key) > best) closest.set(key, best);
    });
    const rows = [];
    residueRows(entry).forEach(row => row.residues.forEach(atom => {
      if (sameResidue(atom, chain, resi, icode)) return;
      const best = closest.get(row.chain + '|' + atom.resi + '|' + insertionCodeOf(atom));
      rows.push({ chain: row.chain, resi: atom.resi, icode: insertionCodeOf(atom), resn: atom.resn || '', ca: Math.sqrt(squaredDistance(origin, atom)), atoms: atomWord(origin) + '–' + atomWord(atom), heavy: best === undefined || !Number.isFinite(best) ? null : Math.sqrt(best) });
    }));
    rows.sort((x, y) => x.ca - y.ca || compareChains(x.chain, y.chain) || x.resi - y.resi || (x.icode < y.icode ? -1 : x.icode > y.icode ? 1 : 0));
    return { origin, rows };
  }

  /* How an atom is written beside a distance: an amino acid's Cα as Cα, every other atom by its own
     name — a nucleotide's P, a calcium ion's CA (which is not a Cα). */
  function atomWord(atom) {
    return atom.atom === 'CA' && !atom.hetflag ? 'Cα' : atom.atom || 'atom';
  }

  function downloadResidueDistancesFromCard() {
    const editor = labelEditor;
    if (!editor || textWithoutResidue(editor) || !editor.atom) return;
    const entry = entryById(editor.entryId);
    if (!entry || !entry.model) { updateStatus('That residue’s model is no longer loaded'); return; }
    const chain = editor.atom.chain || '';
    const result = residueDistanceRows(entry, chain, editor.atom.resi, insertionCodeOf(editor.atom));
    if (!result || !result.rows.length) { updateStatus('No other residues in this model to measure to'); return; }
    /* The column stays ca_distance; between nucleotides it is the P–P distance (USAGE). The residue
       number carries its insertion code, 57A, so the column count never changes. */
    const lines = [['chain', 'resi', 'resn', 'ca_distance', 'min_heavy_distance'].map(csvCell).join(',')];
    result.rows.forEach(row => lines.push([row.chain, residueNumber(row), row.resn, row.ca.toFixed(3), row.heavy === null ? '' : row.heavy.toFixed(3)].map(csvCell).join(',')));
    const name = labelEditorDefaultText(result.origin);
    downloadBlob(lines.join('\n'), 'text/csv', 'distances-from-' + (chain ? chain + '-' : '') + residueNumber(result.origin) + '.csv');
    const nearest = result.rows[0];
    updateStatus('Distances from ' + name + ' · ' + plural(result.rows.length, 'residue') + ' · nearest ' + residueName(nearest) + ' at ' + nearest.ca.toFixed(2) + ' Å (' + nearest.atoms + ')');
  }

  /* The marker naming the selected residue on the main viewer: `GLU57 · B · pLDDT 94.8`, smaller
     than a label, on translucent paper with the accent border, so it never reads as a label record.
     drawLabels asks for it only when drawing the main viewer, as it does for the active label's
     ring — exports, comparison panels, figures and the report never get it. None when the residue's
     model or chain is not shown, or when the residue carries a label, which already says what it is. */
  function residueMarkerSpec(shownIds) {
    const picked = selectedResidue;
    if (!picked || markerHiddenForVideo || !shownIds.has(picked.entryId)) return null;
    const entry = entryById(picked.entryId);
    if (!entry || !entry.model || (entry.hiddenChains || []).includes(picked.chain)) return null;
    const key = residueKey(picked.entryId, picked.chain, picked.resi, picked.icode);
    if (labelRecords.some(label => label.key === key)) return null;
    const atom = residueAlphaCarbon(entry, picked.chain, picked.resi, insertionCodeOf(picked)) || picked;
    /* The marker names the residue, not an atom: its confidence atom's pLDDT, as the card says (J3-2). */
    const confidence = residueConfidenceText(entry, atom);
    return { text: labelEditorDefaultText(atom) + (confidence ? ' · ' + confidence : ''), style: residueMarkerStyle(atom) };
  }

  function residueMarkerStyle(atom) {
    return {
      /* Always on its paper, whatever the figure's label style: it is the card talking, not a label. */
      ...labelStyle({ x: atom.x, y: atom.y, z: atom.z }, { size: 10, style: 'boxed' }),
      borderColor: themeColor('--primary', '#339cff'), borderOpacity: 1, borderThickness: 1,
      showBackground: true, backgroundOpacity: 0.7
    };
  }

  /* The temporary label naming the residue a contacts row points at, in the marker's style so it
     reads as the card talking, not as a label. drawLabels asks for it on the main viewer only, as
     for the marker: never a record, never in an export. None when that residue's model or chain is
     not shown. */
  function contactHoverSpec(shownIds) {
    const hover = contactHover;
    if (!hover || !shownIds.has(hover.entryId)) return null;
    const entry = entryById(hover.entryId);
    if (!entry || !entry.model || (entry.hiddenChains || []).includes(hover.chain)) return null;
    const atom = residueAlphaCarbon(entry, hover.chain, hover.resi, insertionCodeOf(hover));
    return atom ? { text: labelEditorDefaultText(atom), style: residueMarkerStyle(atom) } : null;
  }

  function residueMarkerText() {
    const spec = residueMarkerSpec(new Set(displayedEntries().map(entry => entry.id)));
    return spec ? spec.text : null;
  }

  /* Esc with nothing else to close, Clear all, and removing the residue's model leave no residue
     selected — and so no marker. The panel's readout goes back to what a fresh page says. */
  function clearSelectedResidue(shouldRender = true) {
    cancelMeasureTo(false);
    if (!selectedResidue) return false;
    selectedResidue = null;
    root.querySelector('#gpv-residue').textContent = idleResidueText;
    root.querySelector('#gpv-label-text').value = '';
    root.querySelector('#gpv-add-label').disabled = true;
    updatePositionCompare();
    /* Colour by distance from the selected residue (03a) goes grey with nothing selected. */
    distanceColourSelectionChanged();
    if (shouldRender) rebuildOverlays();
    return true;
  }

  /* ---------- The residue's contacts, on the card ----------
     "Pick a residue and look for its contacts, or measure the distance between it and them." The
     list is the proximity tool's own answer for this residue at the Annotate cutoff — the same rule
     and the same residues as the count on the card and as Highlight nearby residues — with, for each
     one, its closest heavy-atom pair and the Cα–Cα distance. It is UI state: computed when opened,
     dropped when the card closes, saved nowhere. What it makes — measurements and a highlight — are
     ordinary records. */

  /* Whether a contact is covalently joined to this residue, from the closest heavy-atom pair alone:
     'peptide' when the pair is backbone C and N (either way round) within 1.9 Å, 'disulfide' when
     both residues are CYS and the pair is SG–SG within 2.3 Å, else null. Geometry rather than
     numbering, because insertion codes and chain breaks make |Δresi| = 1 unreliable both ways. */
  function contactBond(ownResn, row) {
    if (row.closest === null) return null;
    const pair = row.atomA + '–' + row.atomB;
    if ((pair === 'C–N' || pair === 'N–C') && row.closest <= 1.9) return 'peptide';
    if (ownResn === 'CYS' && row.resn === 'CYS' && pair === 'SG–SG' && row.closest <= 2.3) return 'disulfide';
    return null;
  }

  /* The residue's contacts at `cutoff` (the Annotate panel's Within when left out), nearest first by
     closest heavy-atom distance: { cutoff, rows: [{ chain, resi, resn, closest, atomA, atomB, ca,
     bond }], near } — atomA is this residue's atom, atomB the contact's, bond is contactBond's — or
     nearbyResidues' { error }. The residue and every row carry the insertion code, so the card at 57A
     lists 57 and 57B, its bonded neighbours, rather than counting them as itself. `reach` names the two
     atoms the last column measures between: Cα–Cα, or P–P for nucleotides. */
  function residueContactRows(entry, chain, resi, cutoff, icode = '') {
    const near = nearbyResidues({ entry, mode: 'residue', residue: { chain, resi, icode }, cutoff });
    if (!near) return { error: 'That residue’s model is not loaded' };
    if (near.error) return near;
    const origin = residueAlphaCarbon(entry, chain, resi, icode);
    const polar = residuePolarInteractions(entry, chain, resi, icode);
    /* The metals this residue coordinates (and, on an ion's card, the ligands it binds): nearbyResidues
       lists polymer residues only, so an ATP's Mg or an Asp's Mg would be missing from the very list
       whose tag says what holds them. Added as rows of their own, at their closest-atom distance. */
    const listed = new Set(near.residues.map(item => (item.chain || '') + '|' + item.resi + '|' + insertionCodeOf(item)));
    const metalPartners = [];
    polar.filter(found => found.type === 'metal' && found.b.hetflag && !isWater(found.b)).forEach(found => {
      const key = (found.b.chain || '') + '|' + found.b.resi + '|' + insertionCodeOf(found.b);
      if (listed.has(key)) return;
      listed.add(key);
      metalPartners.push({ chain: found.b.chain || '', resi: found.b.resi, icode: insertionCodeOf(found.b), resn: found.b.resn || '' });
    });
    const rows = near.residues.concat(metalPartners).map(item => {
      const pair = closestHeavyAtomPair(entry, { chain, resi, icode }, entry, item);
      const other = residueAlphaCarbon(entry, item.chain, item.resi, insertionCodeOf(item));
      const row = {
        chain: item.chain, resi: item.resi, icode: insertionCodeOf(item), resn: item.resn,
        closest: pair ? pair.distance : null, atomA: pair ? pair.a.atom || '' : '', atomB: pair ? pair.b.atom || '' : '',
        ca: origin && other ? Math.sqrt(squaredDistance(origin, other)) : null,
        reach: origin && other ? atomWord(origin) + '–' + atomWord(other) : ''
      };
      row.bond = contactBond(pair ? pair.a.resn || '' : '', row);
      /* Its hydrogen bonds and salt bridges with this residue (29a), this residue's atom first. The
         closest-atom columns still give the closest heavy-atom pair, which need not be one of them. */
      row.interactions = polar.filter(found => sameResidue(found.b, item.chain, item.resi, insertionCodeOf(item))).map(found => ({ type: found.type, atomA: found.a.atom || '', atomB: found.b.atom || '', distance: found.distance, byElement: found.byElement }));
      return row;
    });
    const nearestFirst = value => (value === null ? Infinity : value);
    rows.sort((x, y) => nearestFirst(x.closest) - nearestFirst(y.closest) || compareChains(x.chain, y.chain) || x.resi - y.resi || (x.icode < y.icode ? -1 : x.icode > y.icode ? 1 : 0));
    return { cutoff: near.cutoff, rows, near };
  }

  /* The card's residue and its model, or null when the card is not at a residue whose model is loaded. */
  function cardResidue() {
    const editor = labelEditor;
    if (!editor || textWithoutResidue(editor) || !editor.atom) return null;
    const entry = entryById(editor.entryId);
    if (!entry || !entry.model) return null;
    const chain = editor.atom.chain || '';
    const atom = residueAlphaCarbon(entry, chain, editor.atom.resi, insertionCodeOf(editor.atom)) || editor.atom;
    return { entry, atom, chain, resi: editor.atom.resi, icode: insertionCodeOf(editor.atom), name: labelEditorDefaultText(atom) };
  }

  /* The card's count and its contacts list use Annotate → Within (Å). A new cutoff is a new answer,
     so an open card works both out again rather than keep the old count. */
  root.querySelector('#gpv-near-cutoff').addEventListener('change', () => {
    /* The field says the distance everything is counted at: a value outside 2–12 Å is the nearest
       end of the range, written back, as the contact map's cutoff is — not left in the field while the
       card silently counts at another. */
    const field = root.querySelector('#gpv-near-cutoff');
    const cutoff = Math.min(12, Math.max(2, Number(field.value) || 4.5));
    if (field.value !== String(cutoff)) { field.value = String(cutoff); updateStatus('Within is ' + cutoff + ' Å — it runs from 2 to 12 Å'); }
    const editor = labelEditor; const host = labelEditorHost;
    if (!editor || !host || host.hidden || textWithoutResidue(editor)) return;
    const open = contactsPanelOpen();
    fillResidueCard(host, editor, host.querySelector('.gpv-label-editor-residue').textContent);
    if (open) openResidueContacts(); else positionLabelEditor();
  });

  function contactsPanelOpen() {
    const panel = labelEditorHost && labelEditorHost.querySelector('#gpv-residue-contacts');
    return Boolean(panel && !panel.hidden);
  }

  function toggleResidueContacts() {
    if (contactsPanelOpen()) { resetResidueContacts(false); return; }
    openResidueContacts();
  }

  function openResidueContacts() {
    const picked = cardResidue();
    if (!picked) { updateStatus('That residue’s model is no longer loaded'); return; }
    if (!cardContacts) cardContacts = { entryId: picked.entry.id, chain: picked.chain, resi: picked.resi, icode: picked.icode, ...residueContactRows(picked.entry, picked.chain, picked.resi, undefined, picked.icode) };
    renderResidueContacts();
    setContactsExpanded(true);
    positionLabelEditor();
  }

  /* Closes the list; `forget` also drops this opening's rows (the card is closing or moving to
     another residue) — a list merely folded away keeps them for when it is opened again. The hover
     label goes with it either way. */
  function resetResidueContacts(forget = true) {
    if (forget) cardContacts = null;
    setContactHover(null);
    if (labelEditorHost && labelEditorHost.querySelector('#gpv-residue-contacts')) setContactsExpanded(false);
  }

  function setContactsExpanded(open) {
    const host = labelEditorHost; if (!host) return;
    host.querySelector('#gpv-residue-contacts').hidden = !open;
    host.classList.toggle('has-contacts', open);
    host.querySelectorAll('#gpv-label-editor-contacts, #gpv-residue-card-near').forEach(item => item.setAttribute('aria-expanded', String(open)));
    if (!open && labelEditor) positionLabelEditor();
  }

  function contactRowName(row) {
    return residueName(row);
  }

  function renderResidueContacts() {
    const host = labelEditorHost; const found = cardContacts; if (!host || !found) return;
    const list = host.querySelector('#gpv-residue-contacts-rows');
    const empty = host.querySelector('.gpv-residue-contacts-empty');
    const rows = found.rows || [];
    list.replaceChildren();
    rows.forEach(row => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'gpv-residue-contact';
      button.dataset.chain = row.chain; button.dataset.resi = residueNumber(row);
      button.dataset.closest = row.closest === null ? '' : row.closest.toFixed(3);
      button.dataset.atoms = row.atomA + '–' + row.atomB;
      button.dataset.bond = row.bond || '';
      const part = (className, text) => { const span = document.createElement('span'); span.className = className; span.textContent = text; return span; };
      /* A covalent neighbour stays in the list, in its place, with a quiet tag inside the name cell. */
      const bondText = row.bond === 'peptide' ? 'peptide bond' : row.bond === 'disulfide' ? 'disulfide' : '';
      const name = part('gpv-contact-name', contactRowName(row));
      if (bondText) name.append(part('gpv-contact-bond', bondText));
      /* A salt bridge or hydrogen bond with this residue: a tag of its type's colour whose tooltip names
         the atoms and the distance. */
      ['salt', 'hbond', 'metal'].forEach(type => {
        const found = (row.interactions || []).filter(item => item.type === type); if (!found.length) return;
        const tag = part('gpv-contact-bond gpv-contact-' + type, type === 'salt' ? 'salt bridge' : type === 'metal' ? 'metal' : 'H-bond');
        tag.title = found.map(item => item.atomA + '–' + item.atomB + ' ' + item.distance.toFixed(2) + ' Å').join(', ') + ' (' + (type === 'salt' ? 'salt bridge' : type === 'metal' ? 'metal coordination' : 'hydrogen bond' + (found.length === 1 ? '' : 's')) + ')';
        name.append(tag);
      });
      button.dataset.interaction = contactInteractionText(row);
      button.append(
        name,
        part('gpv-contact-closest', row.closest === null ? '—' : row.closest.toFixed(2) + ' Å'),
        /* Cα as the Cα column and the status line write it; the raw names stay in data-atoms and the copy.
           The last column names its atoms: Cα between amino acids, P–P between nucleotides. */
        part('gpv-contact-atoms', row.atomA && row.atomB ? [row.atomA, row.atomB].map(name => (name === 'CA' ? 'Cα' : name)).join('–') : ''),
        part('gpv-contact-ca', row.ca === null ? '' : (row.reach === 'Cα–Cα' || !row.reach ? 'Cα' : row.reach) + ' ' + row.ca.toFixed(2) + ' Å')
      );
      button.title = 'Measure to ' + contactRowName(row) + (bondText ? ' (' + bondText + ')' : '') + ' (' + (measureAtoms === 'closest' ? 'closest atoms' : 'Cα–Cα') + ')';
      const point = () => setContactHover({ entryId: found.entryId, chain: row.chain, resi: row.resi, icode: row.icode });
      button.addEventListener('mouseenter', point);
      button.addEventListener('focus', point);
      button.addEventListener('mouseleave', () => setContactHover(null));
      button.addEventListener('blur', () => setContactHover(null));
      button.addEventListener('click', () => measureContactRow(row));
      item.append(button); list.append(item);
    });
    list.hidden = !rows.length;
    empty.hidden = Boolean(rows.length);
    empty.textContent = found.error ? found.error : 'No residues within ' + found.cutoff + ' Å';
    ['#gpv-residue-contacts-measure-all', '#gpv-residue-contacts-highlight', '#gpv-residue-contacts-copy'].forEach(selector => { host.querySelector(selector).disabled = !rows.length; });
  }

  function setContactHover(target) {
    const same = target && contactHover && target.entryId === contactHover.entryId && target.chain === contactHover.chain && target.resi === contactHover.resi && insertionCodeOf(target) === insertionCodeOf(contactHover);
    if (same || (!target && !contactHover)) return;
    contactHover = target;
    rebuildOverlays();
  }

  /* The card's rows belong to the residue the card was opened at; a card since moved or closed has
     none to act on. */
  function liveContacts() {
    const picked = cardResidue();
    const found = cardContacts;
    if (!picked || !found || found.entryId !== picked.entry.id || found.chain !== picked.chain || found.resi !== picked.resi || insertionCodeOf(found) !== picked.icode) return null;
    return { picked, found };
  }

  function measureContactRow(row) {
    const live = liveContacts(); if (!live) return;
    const made = measureResiduePair(live.picked.entry, live.picked, live.picked.entry, row, measureAtoms);
    if (!made) { updateStatus('No atoms of ' + contactRowName(row) + ' are loaded to measure to'); return; }
    updateStatus(labelEditorDefaultText(made.first) + ' — ' + made.summary);
  }

  /* The two atoms a distance joins, in either order, so the same pair measured twice is recognised. */
  function measuredPairKey(record) {
    if (record.type !== 'distance' || record.points.length !== 2) return null;
    return record.points.map(point => [point.entryId, point.chain || '', point.resi, insertionCodeOf(point), point.atom || ''].join('|')).sort().join(' ↔ ');
  }

  /* Every contact as a measurement, in one undo step: the step is taken once, then every record is
     added, so one ⌘Z takes the whole list back. A contact already measured between the same two atoms
     — a row clicked first, an earlier Measure all — is not drawn a second time on top of itself. */
  function measureAllContacts() {
    const live = liveContacts(); if (!live || !live.found.rows || !live.found.rows.length) return;
    const { picked, found } = live;
    const made = found.rows.map(row => residuePairMeasurement(picked.entry, picked, picked.entry, row, measureAtoms)).filter(Boolean);
    if (!made.length) { updateStatus('No atoms of the contacts are loaded to measure to'); return; }
    const measured = new Set(measurementRecords.map(measuredPairKey).filter(Boolean));
    const fresh = made.filter(item => { const key = measuredPairKey(item.record); if (measured.has(key)) return false; measured.add(key); return true; });
    const already = made.length - fresh.length;
    const how = '(' + (measureAtoms === 'closest' ? 'closest atoms' : 'Cα–Cα') + ')';
    if (!fresh.length) { updateStatus('All ' + plural(made.length, 'contact') + ' of ' + picked.name + ' are already measured ' + how + ' · nothing added'); return; }
    remember('contact measurements');
    fresh.forEach(item => measurementRecords.push(item.record));
    renderMeasurementList(); rebuildOverlays();
    updateStatus(plural(fresh.length, 'measurement') + ' from ' + picked.name + ' to its contacts within ' + found.cutoff + ' Å ' + how + (already ? ' · ' + fresh.length + ' new · ' + already + ' already measured' : '') + ' · one undo step');
  }

  /* What Highlight nearby residues makes for this residue (10): the same residues, the same records. */
  function highlightContactsFromCard() {
    const live = liveContacts(); if (!live || !live.found.near) return;
    highlightNearbyResult(live.found.near);
  }

  function contactsText(found) {
    const lines = [['residue', 'chain', 'resi', 'resn', 'closest_distance', 'closest_atoms', 'bond', 'interaction', 'ca_distance'].join('\t')];
    found.rows.forEach(row => lines.push([contactRowName(row), row.chain, residueNumber(row), row.resn, row.closest === null ? '' : row.closest.toFixed(3), row.atomA + '–' + row.atomB, row.bond || '', contactInteractionDetail(row), row.ca === null ? '' : row.ca.toFixed(3)].join('\t')));
    return lines.join('\n');
  }

  /* Copy's interaction column: each interaction with its atoms (this residue's first) and distance —
     "salt bridge NH2–OD1 2.50 Å; H-bond NE–OD2 2.90 Å" — salt bridges first, '' with none. */
  function contactInteractionDetail(row) {
    return ['salt', 'hbond', 'metal'].flatMap(type => (row.interactions || []).filter(item => item.type === type).map(item => (type === 'salt' ? 'salt bridge ' : type === 'metal' ? 'metal ' : 'H-bond ') + item.atomA + '–' + item.atomB + ' ' + item.distance.toFixed(2) + ' Å')).join('; ');
  }

  /* "salt bridge", "H-bond", "metal", "salt bridge; H-bond" or '' — the tags a contacts row carries. */
  function contactInteractionText(row) {
    const types = new Set((row.interactions || []).map(item => item.type));
    return [types.has('salt') ? 'salt bridge' : '', types.has('hbond') ? 'H-bond' : '', types.has('metal') ? 'metal' : ''].filter(Boolean).join('; ');
  }

  /* A residue's hydrogen bonds and salt bridges with every other residue of its model (water out),
     this residue's atom first in each — searched among the atoms within reach of it (29a polarNear),
     not the whole model, so a card on a capsid opens as fast as one on a dimer. */
  function residuePolarInteractions(entry, chain, resi, icode = '') {
    const context = polarModel(entry);
    const own = context.all.filter(atom => sameResidue(atom, chain, resi, icode));
    return own.length ? polarInteractions(own, polarNear(own, context), { context }) : [];
  }

  /* The card's Polar contacts: this residue's hydrogen bonds and salt bridges drawn as Show
     interactions draws a chain pair's (29), in one undo step. */
  function drawCardPolarContacts() {
    const picked = cardResidue();
    if (!picked) { updateStatus('That residue’s model is no longer loaded'); return; }
    const list = polarWithMetalSpheres(residuePolarInteractions(picked.entry, picked.chain, picked.resi, picked.icode), picked.entry);
    /* The Contacts list stops at Annotate → Within; a salt bridge can reach 4.0 Å. Say how many of the
       lines join a residue the list does not show, so the two are not read as disagreeing. */
    const beyond = polarBeyondWithin(picked, list);
    drawPolarInteractions(picked.entry, list, 'from ' + picked.name, (beyond.count ? ' · ' + beyond.count + ' beyond Within ' + beyond.cutoff + ' Å' : '') + (beyond.ligand ? ' · ' + beyond.ligand + ' with a ligand or ion, which the Contacts list does not show' : ''));
  }

  /* How many of a residue's interactions join a residue its contacts list (Within) leaves out: a
     polymer residue beyond Within (`count`), and a ligand or ion (`ligand`), which the list never shows
     at any distance (10 nearbyResidues takes polymer residues only). */
  function polarBeyondWithin(picked, list) {
    const near = nearbyResidues({ entry: picked.entry, mode: 'residue', residue: { chain: picked.chain, resi: picked.resi, icode: picked.icode } });
    if (!near || near.error) return { count: 0, ligand: 0, cutoff: null };
    const listed = new Set(near.residues.map(item => (item.chain || '') + '|' + item.resi + '|' + insertionCodeOf(item)));
    const ligand = list.filter(item => item.b.hetflag).length;
    return { count: list.filter(item => !item.b.hetflag && !listed.has((item.b.chain || '') + '|' + item.b.resi + '|' + insertionCodeOf(item.b))).length, ligand, cutoff: near.cutoff };
  }

  async function copyContactsFromCard() {
    const live = liveContacts(); if (!live || !live.found.rows || !live.found.rows.length) return;
    const text = contactsText(live.found);
    const what = plural(live.found.rows.length, 'contact') + ' of ' + live.picked.name;
    await copyTextOrShow(text, what + ' copied as tab-separated text', what);
  }

  function setMeasureAtoms(value) {
    measureAtoms = measureAtomChoices.includes(value) ? value : 'ca';
    const stored = readJson(preferenceKey, null);
    writeJson(preferenceKey, { ...(stored && typeof stored === 'object' ? stored : {}), measureAtoms });
    const select = labelEditorHost && labelEditorHost.querySelector('#gpv-label-editor-measure-atoms');
    if (select && select.value !== measureAtoms) select.value = measureAtoms;
    refreshMeasureToButton();
    if (contactsPanelOpen()) renderResidueContacts();
    updateStatus('Measure to…, M and the contacts now measure ' + (measureAtoms === 'closest' ? 'the closest heavy atoms' : 'Cα–Cα'));
  }

  /* The debug hook's view of the same functions, for the validation scripts: the model is parsed if
     it has not been yet (archives load lazily), and only plain values come back. */
  function debugEntry(entryId) {
    const entry = entryById(Number(entryId));
    if (entry && !entry.model) { try { materializeEntry(entry); } catch (error) { return null; } }
    return entry && entry.model ? entry : null;
  }

  function debugResidueContacts(entryId, chain, resi, cutoff, icode = '') {
    const entry = debugEntry(entryId); if (!entry) return null;
    const found = residueContactRows(entry, chain || '', Number(resi), cutoff, icode || '');
    return found.error ? null : found.rows.map(row => ({ ...row }));
  }

  function debugResidueDistances(entryId, chain, resi, icode = '') {
    const entry = debugEntry(entryId); if (!entry) return null;
    const result = residueDistanceRows(entry, chain || '', Number(resi), icode || '');
    return result ? result.rows.map(row => ({ ...row })) : null;
  }

  /* Two named atoms, the first of each name in file order — which is the first alternate location
     where a crystal structure gives an atom several. */
  function debugAtomPairDistance(entryId, chainA, resiA, atomA, chainB, resiB, atomB) {
    const entry = debugEntry(entryId); if (!entry) return null;
    const find = (chain, resi, name) => entry.atoms.find(atom => (atom.chain || '') === (chain || '') && atom.resi === Number(resi) && (atom.atom || '') === name);
    const a = find(chainA, resiA, atomA); const b = find(chainB, resiB, atomB);
    return a && b ? Math.sqrt(squaredDistance(a, b)) : null;
  }

