  /* ---------- Focus: one press zooms on a residue's or a ligand's site (2.54.0) ----------
     "Zoom in and put labels and show interactions like we do in AlphaFold." Focus takes a residue, a
     ligand or an ion and, in one undo step: moves the camera onto it and its site (the residues with
     any heavy atom within focusRadius of it), keeping the orientation; draws the site's side chains as
     sticks; labels the residues it interacts with (or, with none, the nearest few) and the focused
     residue itself; draws its interactions as the card's Polar contacts does; and pushes the labels
     apart. What it adds are ordinary records — labels and measurement records, draggable, editable,
     exported, saved in scenes — tagged `focus` so Clear focus can take exactly those away; the sticks
     are derived from `focusSite` each time a model is styled, so nothing else is stored. Labels and
     lines that were there before Focus are left alone, and are not taken by Clear focus. */

  /* The focused residue: { entryId, chain, resi, icode? }, or null. */
  let focusSite = null;
  const focusRadius = 5;
  const focusNearestCount = 6;
  const focusAnimationMs = 350;
  let focusAnimation = 0;
  /* How far, in screen pixels, a Focus label keeps from each atom of the focused group: the sticks are
     about 4 px across at a site's zoom, and a label edge closer than this reads as sitting on them. */
  const focusAtomClearance = 7;
  /* The least a Focus frames across, in ångströms (see focusOnResidue). */
  const focusMinimumFrame = 12;
  /* See-through cartoon: the focused model's cartoon at this opacity while a Focus is on, so the site's
     sticks and its lines show through the helix or loop in front of them. 3Dmol's cartoon transparency
     is much stronger than the number says — at 0.6 the fold is a ghost, at 0.45 gone — and 0.75 keeps
     the fold legible while the sticks and dashed lines behind a helix still read (judged on the AURKA
     ATP, its Mg and the Mpro inhibitor). */
  const focusCartoonOpacity = 0.75;
  /* Focus's lines, in pixels across (other measurement lines are 2): drawn as cylinders on screen too,
     since a GL line is clamped to one device pixel and a thread of it is lost against the sticks. */
  const focusLineWidth = 4;

  function focusKey(atom) {
    return (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom);
  }

  /* The focused residue's heavy atoms (a ligand's group, an ion's one atom). */
  function focusTargetAtoms(entry, site) {
    return heavyAtoms(entry).filter(atom => sameResidue(atom, site.chain, site.resi, insertionCodeOf(site)) && !isWater(atom));
  }

  /* The site: every other residue, polymer or hetero (water out), with a heavy atom within focusRadius
     of one of the focused residue's, as { key, chain, resi, icode, resn, hetflag, distance } nearest
     first — the closest heavy-atom distance. Cached on the atoms array and the site it was asked for. */
  function focusSiteResidues(entry, site) {
    const siteKey = focusKey(site);
    if (entry.focusCache && entry.focusCache.atoms === entry.atoms && entry.focusCache.siteKey === siteKey) return entry.focusCache.result;
    const own = focusTargetAtoms(entry, site);
    const heavy = heavyAtoms(entry).filter(atom => !isWater(atom));
    const grid = spatialGrid(heavy, focusRadius); const limit = focusRadius * focusRadius;
    const near = new Map();
    own.forEach(target => grid.near(target).forEach(index => {
      const atom = heavy[index]; const key = focusKey(atom);
      if (key === siteKey) return;
      const d2 = squaredDistance(atom, target); if (d2 > limit) return;
      const held = near.get(key);
      if (!held) near.set(key, { key, chain: atom.chain || '', resi: atom.resi, icode: insertionCodeOf(atom), resn: atom.resn || '', hetflag: Boolean(atom.hetflag), d2 });
      else if (d2 < held.d2) held.d2 = d2;
    }));
    const residues = [...near.values()].map(item => ({ ...item, distance: Math.sqrt(item.d2) })).sort((a, b) => a.distance - b.distance || compareChains(a.chain, b.chain) || a.resi - b.resi);
    const result = { own, residues };
    entry.focusCache = { atoms: entry.atoms, siteKey, result };
    return result;
  }

  /* The residues whose sticks Focus draws in a model: the focused residue and its site. */
  function focusStickKeys(entry) {
    const site = focusSite;
    if (!site || site.entryId !== entry.id || !entry.atoms || !entry.atoms.length) return null;
    const found = focusSiteResidues(entry, site);
    if (!found.own.length) return null;
    return new Set([focusKey(site), ...found.residues.map(item => item.key)]);
  }

  /* Called by applyModelStyle (03), so the main view, every panel, every export and every built figure
     draw them: the side chains (and Cα) of the focused residue and its site as sticks in element
     colours, as the interaction sticks are (29 polarStyleSticks) — a ligand, an ion, a nucleotide or a
     modified residue whole — over whatever the model is drawn as. A residue coloured by a Colour
     residues row keeps its colour on its sticks. A hidden chain stays hidden, and so do residues under
     Hide pLDDT below, as a highlight's sticks do; Hide rows, applied after, clear them. */
  function focusStyleSticks(model, entry) {
    const keys = focusStickKeys(entry);
    if (!keys) return;
    const hidden = entry.hiddenChains || [];
    const threshold = entry.scores.length ? hideBelow() : 0;
    const paint = paintLookup(entry);
    const colour = paint ? { colorfunc: atom => paint(atom) || elementColorOf(atom) } : { colorscheme: 'default' };
    model.setStyle({ predicate: atom => {
      if (hidden.includes(atom.chain || '') || isWater(atom)) return false;
      if (!keys.has(focusKey(atom))) return false;
      if (threshold && !atom.hetflag && Number(atom.b) < threshold) return false;
      const resn = String(atom.resn || '').toUpperCase(); const name = atom.atom || '';
      if (atom.hetflag || !polarAminoSide[resn] || !polarMainChainAtom(name)) return true;
      return resn === 'PRO' && name === 'N';
    } }, { stick: { radius: 0.22, ...colour } }, true);
  }

  /* A residue as a label names it on a figure: "His163" for an amino acid, a ligand or ion by its own
     name ("ATP", "MG"), a nucleotide by its residue name and number ("DG5"). */
  function focusShortName(atom) {
    const resn = String(atom.resn || 'RES');
    if (atom.hetflag) return resn;
    const name = polarAminoSide[resn.toUpperCase()] ? resn.charAt(0).toUpperCase() + resn.slice(1).toLowerCase() : resn;
    return name + residueNumber(atom);
  }

  /* The label records Focus adds: one per residue named, skipping a residue that already carries a
     label (that label is the user's and stays as it is). Two residues of one name in different chains
     (His163 of A and of B) are told apart by their chain. */
  function focusLabelRecords(entry, residues) {
    const texts = residues.map(item => focusShortName(item));
    return residues.map((item, index) => {
      const key = residueKey(entry.id, item.chain, item.resi, insertionCodeOf(item));
      if (labelRecords.some(label => label.key === key)) return null;
      const atom = residueAlphaCarbon(entry, item.chain || '', item.resi, insertionCodeOf(item));
      if (!atom) return null;
      const text = texts.filter(other => other === texts[index]).length > 1 && item.chain ? texts[index] + ' · ' + item.chain : texts[index];
      const icode = insertionCodeOf(atom);
      return { entryId: entry.id, chain: atom.chain || '', resi: atom.resi, icode, resn: atom.resn || 'RES', atom: atom.atom || '', x: atom.x, y: atom.y, z: atom.z, b: atom.b, key, text, focus: true };
    }).filter(Boolean);
  }

  /* Takes away what a Focus added — its labels and its interaction lines; a distance measured by hand
     that Focus adopted as an interaction goes back to being that distance — and says how many. The
     caller takes the undo step. */
  function stripFocusRecords() {
    const labels = labelRecords.filter(label => label.focus).length;
    labelRecords = labelRecords.filter(label => !label.focus);
    const lines = measurementRecords.filter(record => record.focus).length;
    measurementRecords = measurementRecords.filter(record => !record.focus);
    measurementRecords.filter(record => record.focusAdopted).forEach(record => { polarRelease(record); delete record.focusAdopted; });
    return { labels, lines };
  }

  function focusTargetName(entry, site) {
    const atom = residueAlphaCarbon(entry, site.chain, site.resi, insertionCodeOf(site));
    if (atom && atom.hetflag) return focusGroupText({ resn: atom.resn || 'LIG', chain: atom.chain || '', resi: atom.resi, icode: insertionCodeOf(atom) });
    return atom ? residueName(atom) : (site.chain ? site.chain + ':' : '') + site.resi;
  }

  /* Focus on a residue, a ligand or an ion of a model, in one undo step. A second Focus replaces the
     first within the same step. */
  function focusOnResidue(entry, atom) {
    if (!entry || !entry.model || !atom) { updateStatus('Load and show a model first'); return false; }
    const site = { entryId: entry.id, chain: atom.chain || '', resi: atom.resi, ...(insertionCodeOf(atom) ? { icode: insertionCodeOf(atom) } : {}) };
    const found = focusSiteResidues(entry, site);
    if (!found.own.length) { updateStatus('No atoms of that residue are loaded to focus on'); return false; }
    const name = focusTargetName(entry, site);
    /* Every interaction type the chemistry offers (29a), found as the card's Polar contacts finds them:
       with the rest of each bound metal's coordination, so an ATP's Mg is seen bridging it to the Asp. */
    const interactions = polarWithMetalSpheres(residuePolarInteractions(entry, site.chain, site.resi, insertionCodeOf(site)), entry);
    remember('focus');
    if (focusSite || labelRecords.some(label => label.focus) || measurementRecords.some(record => record.focus || record.focusAdopted)) stripFocusRecords();
    focusSite = site;
    if (!entry.visible) { entry.visible = true; renderList(); }
    closeLabelEditor(false);
    /* The lines: what drawPolarInteractions would add, under this one step and tagged as Focus's. */
    const plan = polarPlan(entry, interactions);
    const many = polarApplyPlan(plan);
    /* Without their values unless Show distances is on: a site's dozen "2.9 Å" boxes cover the residue
       names, which are what a Focus is read for. Polar contacts and Show interactions keep theirs. */
    const values = focusDistancesWanted() && !many;
    plan.fresh.forEach(record => { record.focus = true; record.showValue = values; });
    plan.adopt.forEach(([record]) => { record.focusAdopted = true; });
    /* The labels: the residues it interacts with, nearest first, or with none the nearest few. */
    const byKey = new Map(found.residues.map(item => [item.key, item]));
    /* Every interaction partner is within the site: the longest, a salt bridge, is 4 Å. */
    /* Both ends: a metal's other partners (the Asp the Mg also binds) are named as well as the metal. */
    const partners = [...new Set(interactions.flatMap(item => [focusKey(item.a), focusKey(item.b)]))].map(key => byKey.get(key)).filter(Boolean).sort((a, b) => a.distance - b.distance);
    const named = partners.length ? partners : found.residues.slice(0, focusNearestCount);
    const ownAtom = residueAlphaCarbon(entry, site.chain, site.resi, insertionCodeOf(site)) || found.own[0];
    const labels = focusLabelRecords(entry, [ownAtom, ...named]);
    labels.forEach(label => labelRecords.push(label));
    renderLabelList(); renderMeasurementList(); applyStyle(); renderFocusControls();
    /* Framed on what the figure is about — the group, both atoms of every line (a metal's other
       partners too) and the atom each label hangs from (its partners' Cα, or with no lines the nearest
       few residues') — not every residue within 5 Å, which pulls the camera back until the names
       crowd; the sticks still cover the whole site. */
    let framed = new Set([...found.own, ...interactions.flatMap(item => [item.a, item.b]), ...labels.map(label => labelAnchor(label))]);
    /* An ion's three or four partners span a few ångströms: framed that tight, the helix in front fills
       the view. Under focusMinimumFrame across, the whole site is framed instead, as before. */
    const spread = [...framed]; const span = Math.max(...['x', 'y', 'z'].map(axis => Math.max(...spread.map(point => point[axis])) - Math.min(...spread.map(point => point[axis]))));
    if (span < focusMinimumFrame) framed = new Set([...framed, ...heavyAtoms(entry).filter(atom => found.residues.some(item => sameResidue(atom, item.chain, item.resi, item.icode)))]);
    const separated = focusCamera(entry, framed, site);
    const counts = polarCounts(plan.fresh.map(record => ({ type: record.interaction })).concat(plan.adopt.map(([, type]) => ({ type }))));
    const lineWords = plan.fresh.length + plan.adopt.length ? polarCountText(counts) + ' drawn' + (many ? ' without their values' : values || !plan.fresh.length ? '' : ' (Show distances adds their values)') : interactions.length ? 'its interactions already drawn' : 'no interactions found';
    updateStatus('Focused on ' + name + ' · ' + plural(found.residues.length, 'residue') + ' within ' + focusRadius + ' Å as sticks · ' + plural(labels.length, 'label') + (partners.length ? '' : ' (the ' + Math.min(focusNearestCount, found.residues.length) + ' nearest residues)') + ' · ' + lineWords + (separated ? ' · labels separated' : '') + ' · Undo or Clear focus takes it back');
    return true;
  }

  /* The camera onto the focused residue and its site, the orientation kept: zoomTo frames them, the
     labels are pushed apart at that final framing (Separate labels, Focus's own labels and lines only),
     and then the view moves there from where it was over a third of a second — or at once under reduced
     motion. Returns whether any label was moved. */
  /* `framed` holds atoms, or for a label's anchor its position, all of the focused model. */
  function focusCamera(entry, framed, site) {
    if (typeof viewer.getView !== 'function' || typeof viewer.setView !== 'function') return false;
    if (focusAnimation) { cancelAnimationFrame(focusAnimation); focusAnimation = 0; }
    const start = viewer.getView();
    const near = (atom, point) => Math.abs(atom.x - point.x) < 1e-3 && Math.abs(atom.y - point.y) < 1e-3 && Math.abs(atom.z - point.z) < 1e-3;
    const points = [...framed];
    viewer.zoomTo({ model: entry.model.getID(), predicate: atom => framed.has(atom) || points.some(point => near(atom, point)) });
    viewer.render();
    const end = viewer.getView();
    /* At the final framing: every label and shown value placed clear of the others and of the focused
       group's own atoms. */
    const moved = focusPlaceLabels(entry, site);
    rebuildOverlays();
    if (reduceMotion || start.length !== end.length) { viewer.setView(end); viewer.render(); syncViewsFrom(viewer); return moved > 0; }
    viewer.setView(start); viewer.render();
    const began = performance.now();
    const frame = now => {
      const t = Math.min(1, (now - began) / focusAnimationMs);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      viewer.setView(t >= 1 ? end : start.map((value, index) => value + (end[index] - value) * eased));
      viewer.render();
      if (t < 1) { focusAnimation = requestAnimationFrame(frame); return; }
      focusAnimation = 0;
      syncViewsFrom(viewer);
    };
    focusAnimation = requestAnimationFrame(frame);
    return moved > 0;
  }

  /* Focus's labels — and its lines' values, when shown — placed on screen at the current camera, each
     at the nearest free spot on rings around where it belongs (down, up, sideways, diagonally, in steps
     of its own box, as a figure panel places its labels, 04 panelLabelPlacement), so that none covers
     another, a label or value of the user's, or an atom of the focused group: the group's own label
     ("ATP") starts on its centre atom and is the one that most needs to move. In order — the group's
     label, its partners' nearest first, then the values — and written as each record's offset (a leader
     is drawn back when it is long enough), not marked automatic, so a later Separate labels keeps them
     where they are, as it keeps one dragged by hand. With `labels` off (Show distances turned on) the
     labels stay where they are and only the values are placed around them. Returns how many moved. */
  function focusPlaceLabels(entry, site, labels = true) {
    const projection = screenProjection(); if (!projection) return 0;
    const byId = entriesById();
    const ownKey = residueKey(entry.id, site.chain, site.resi, insertionCodeOf(site));
    const focusLabels = labelRecords.filter(label => label.focus && label.entryId === entry.id).sort((a, b) => (a.key === ownKey ? -1 : b.key === ownKey ? 1 : 0));
    const values = measurementRecords.filter(record => record.focus && measurementLabelText(record));
    const items = (labels ? focusLabels.map(label => ({ record: label, anchor: labelAnchor(label, byId), text: label.text, size: label.size || 12 })) : [])
      .concat(values.map(record => ({ record, anchor: measurementAnchor(null, record), text: measurementLabelText(record), size: 12 }))).filter(item => item.anchor);
    if (!items.length) return 0;
    const rect = box => (box ? { left: box.x - box.halfWidth, right: box.x + box.halfWidth, top: box.y - box.halfHeight, bottom: box.y + box.halfHeight } : null);
    const overlap = (a, b, pad = 0) => { const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left) + pad; const tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + pad; return wide > 0 && tall > 0 ? wide * tall : 0; };
    const clear = focusAtomClearance;
    const atoms = focusTargetAtoms(entry, site).map(atom => projection.project(atom)).filter(point => point && Number.isFinite(point.x)).map(point => ({ left: point.x - clear, right: point.x + clear, top: point.y - clear, bottom: point.y + clear }));
    const shown = new Set(displayedEntries().map(item => item.id));
    const others = labelRecords.filter(label => shown.has(label.entryId) && (!label.focus || !labels)).map(label => rect(labelScreenBox(label, byId)))
      .concat(measurementRecords.filter(record => !record.focus).map(record => rect(measurementScreenBox(record)))).filter(Boolean);
    const stage = root.querySelector('#gpv-stage').getBoundingClientRect();
    const frame = { left: stage.left + scrollX, top: stage.top + scrollY, right: stage.right + scrollX, bottom: stage.bottom + scrollY };
    const outside = r => Math.max(0, frame.left - r.left) + Math.max(0, r.right - frame.right) + Math.max(0, frame.top - r.top) + Math.max(0, r.bottom - frame.bottom);
    const padding = labelSeparationPadding;
    const up = screenAxisInModelSpace(projection.view, { x: 0, y: 1, z: 0 });
    const right = screenAxisInModelSpace(projection.view, { x: 1, y: 0, z: 0 });
    const placed = []; let moved = 0;
    items.forEach(item => {
      const r0 = rect(labelBoxAt(projection, item, item.anchor));
      if (!r0) return;
      const w = r0.right - r0.left + padding; const h = r0.bottom - r0.top + padding;
      const cost = r => placed.reduce((sum, other) => sum + overlap(r, other, padding), 0) + others.reduce((sum, other) => sum + overlap(r, other, padding), 0) + atoms.reduce((sum, other) => sum + overlap(r, other), 0) * 4 + outside(r) * (r.right - r.left) * 4;
      const candidates = [[0, 0]];
      for (let k = 1; k <= 12; k += 1) {
        const dx = k * w * 0.5; const dy = k * h * 0.75;
        candidates.push([0, dy], [0, -dy], [dx, 0], [-dx, 0], [dx, dy], [-dx, dy], [dx, -dy], [-dx, -dy]);
      }
      let best = null;
      for (const [dx, dy] of candidates) {
        const r = { left: r0.left + dx, right: r0.right + dx, top: r0.top + dy, bottom: r0.bottom + dy };
        const score = cost(r);
        if (!best || score < best.score - 1e-6) best = { dx, dy, r, score };
        if (score <= 0) break;
      }
      placed.push(best.r);
      delete item.record.autoPlaced;
      if (!best.dx && !best.dy) { item.record.offset = null; return; }
      const step = 1 / ((projection.perAngstromAt && projection.perAngstromAt(item.anchor)) || projection.perAngstrom);
      item.record.offset = { x: (right.x * best.dx - up.x * best.dy) * step, y: (right.y * best.dx - up.y * best.dy) * step, z: (right.z * best.dx - up.z * best.dy) * step };
      moved += 1;
    });
    return moved;
  }

  /* Whether `entry`'s cartoon is drawn see-through: it is the focused model and Annotate → Ligands →
     See-through cartoon is on (on to begin with, remembered). Read by applyModelStyle (03), so the main
     view, panels, every export and built figure draw it, and by the report (35); Clear focus and Undo
     take it away with the focus. */
  function focusSeeThrough(entry) {
    const box = root.querySelector('#gpv-focus-seethrough');
    return Boolean(focusSite && entry && focusSite.entryId === entry.id && box && box.checked);
  }

  /* The switch turned: a view setting, as the surface is, restyled at once (no undo step); a scene
     records it (30) so a reopened Focus looks as it was saved. */
  function focusSeeThroughChanged() {
    const on = root.querySelector('#gpv-focus-seethrough').checked;
    applyStyle();
    updateStatus('See-through cartoon ' + (on ? 'on' : 'off') + (focusSite ? ' · the focused model’s cartoon is ' + (on ? 'drawn see-through so the site shows' : 'solid again') : ' · the next Focus draws its model’s cartoon ' + (on ? 'see-through' : 'solid')));
  }

  /* Annotate → Ligands → Show distances: off unless asked, remembered as a preference (41). */
  function focusDistancesWanted() {
    const box = root.querySelector('#gpv-focus-distances');
    return Boolean(box && box.checked);
  }

  /* The switch turned: the values of Focus's own lines on or off, in one undo step, and the next Focus
     follows it. Lines drawn by Polar contacts or Show interactions are not Focus's and keep theirs. */
  function focusDistancesChanged() {
    const on = focusDistancesWanted();
    const lines = measurementRecords.filter(record => record.focus && record.interaction);
    if (!lines.length) { updateStatus('Show distances ' + (on ? 'on' : 'off') + ' · the next Focus draws its lines ' + (on ? 'with' : 'without') + ' their values'); return; }
    remember('focus distances');
    lines.forEach(record => { record.showValue = on; });
    /* Shown values are placed clear of the labels, which stay where Focus put them. */
    const entry = focusSite && entryById(focusSite.entryId);
    if (on && entry && entry.model) focusPlaceLabels(entry, focusSite, false);
    renderMeasurementList(); rebuildOverlays();
    updateStatus((on ? 'Values shown on ' : 'Values hidden on ') + plural(lines.length, 'Focus line') + ' · one undo step');
  }

  /* After an undo or redo, the switch says what the focused lines show (the records are the truth). */
  function syncFocusDistances() {
    const box = root.querySelector('#gpv-focus-distances'); if (!box) return;
    const lines = measurementRecords.filter(record => record.focus && record.interaction);
    if (lines.length) box.checked = lines.some(record => record.showValue !== false);
  }

  /* Clear focus: the sticks, Focus's labels and its lines go, in one undo step; the camera stays. */
  function clearFocus() {
    const anything = focusSite || labelRecords.some(label => label.focus) || measurementRecords.some(record => record.focus || record.focusAdopted);
    if (!anything) { updateStatus('Nothing is focused'); return; }
    const entry = focusSite && entryById(focusSite.entryId);
    const name = entry ? focusTargetName(entry, focusSite) : 'the site';
    remember('clear focus');
    const gone = stripFocusRecords();
    focusSite = null;
    renderLabelList(); renderMeasurementList(); applyStyle(); renderFocusControls();
    updateStatus('Focus on ' + name + ' cleared · its sticks, ' + plural(gone.labels, 'label') + ' and ' + plural(gone.lines, 'interaction line') + ' taken away · the camera stays · Undo puts them back');
  }

  function focusFromCard() {
    const picked = cardResidue();
    if (!picked) { updateStatus('That residue’s model is no longer loaded'); return; }
    focusOnResidue(picked.entry, picked.atom);
  }

  /* "ATP C1": a ligand or ion as the Ligands picker lists it, by name, chain and number. */
  function focusGroupText(group) {
    return group.resn + ' ' + group.chain + residueNumber(group);
  }

  /* Annotate's Ligands picker: the current model's ligands and ions, Focus and Clear focus. Rebuilt
     only when the model or its atoms change, since applyStyle (through renderComposition) asks often. */
  function renderFocusControls() {
    const select = root.querySelector('#gpv-focus-ligand'); if (!select) return;
    const entry = activeEntry();
    const atoms = entry && entry.model ? entry.atoms : null;
    if (select.dataset.entryId !== String(entry ? entry.id : '') || renderFocusControls.atoms !== atoms) {
      renderFocusControls.atoms = atoms;
      select.dataset.entryId = String(entry ? entry.id : '');
      const groups = atoms ? ligandGroups(entry) : [];
      const kept = select.value;
      select.replaceChildren(...groups.map(group => new Option(focusGroupText(group), group.chain + '|' + group.resi + '|' + (group.icode || ''))));
      if ([...select.options].some(option => option.value === kept)) select.value = kept;
      const note = root.querySelector('#gpv-focus-note');
      note.textContent = !entry ? '' : groups.length ? plural(groups.length, 'ligand or ion', 'ligands or ions') + ' in ' + displayName(entry) : displayName(entry) + ' has no ligands or ions to focus on (water is not counted) — a residue’s card has Focus too';
      select.disabled = !groups.length;
      root.querySelector('#gpv-focus-run').disabled = !groups.length;
    }
    root.querySelector('#gpv-focus-clear').disabled = !focusSite && !labelRecords.some(label => label.focus) && !measurementRecords.some(record => record.focus || record.focusAdopted);
  }

  function focusFromPicker() {
    const entry = activeEntry(); const value = root.querySelector('#gpv-focus-ligand').value;
    if (!entry || !entry.model || !value) { updateStatus('Show a model with ligands or ions first'); return; }
    const [chain, resi, icode] = value.split('|');
    const atom = entry.atoms.find(item => item.hetflag && sameResidue(item, chain, Number(resi), icode || ''));
    if (!atom) { updateStatus('That ligand is no longer in ' + displayName(entry)); return; }
    focusOnResidue(entry, atom);
  }

  /* A model removed, or every record replaced, can leave the focus pointing at nothing. */
  function settleFocusSite() {
    if (focusSite && !entryById(focusSite.entryId)) focusSite = null;
    renderFocusControls();
  }

  /* The report draws the focused site's sticks as the page does (35): per model, the residues taken in. */
  function focusReportSticks(entry) {
    const keys = focusStickKeys(entry);
    return keys ? [...keys] : [];
  }
