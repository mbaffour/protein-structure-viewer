  /* ---------- Interface geometry ---------- */

  const vdwRadii = { C: 1.7, N: 1.55, O: 1.52, S: 1.8, P: 1.8, SE: 1.9, F: 1.47, CL: 1.75, BR: 1.85, I: 1.98 };
  const probeRadius = 1.4;
  /* 92 points on a unit sphere by golden-angle spiral — the classic Shrake–Rupley count. */
  const spherePoints = Array.from({ length: 92 }, (_, index) => {
    const y = 1 - (index / 91) * 2; const r = Math.sqrt(Math.max(0, 1 - y * y)); const theta = Math.PI * (3 - Math.sqrt(5)) * index;
    return [Math.cos(theta) * r, y, Math.sin(theta) * r];
  });

  function atomElement(atom) {
    return String(atom.elem || (atom.atom || '').replace(/[^A-Za-z]/g, '').slice(0, 1)).toUpperCase();
  }

  function atomRadius(atom) {
    return vdwRadii[atomElement(atom)] || 1.7;
  }

  function heavyAtoms(entry) {
    return entry.atoms.filter(atom => atomElement(atom) !== 'H' && atomElement(atom) !== 'D');
  }

  function spatialGrid(atoms, cell) {
    const cells = new Map();
    const keyOf = (x, y, z) => x + ',' + y + ',' + z;
    atoms.forEach((atom, index) => {
      const key = keyOf(Math.floor(atom.x / cell), Math.floor(atom.y / cell), Math.floor(atom.z / cell));
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(index);
    });
    return {
      near(atom) {
        const cx = Math.floor(atom.x / cell); const cy = Math.floor(atom.y / cell); const cz = Math.floor(atom.z / cell);
        const out = [];
        for (let dx = -1; dx <= 1; dx += 1) for (let dy = -1; dy <= 1; dy += 1) for (let dz = -1; dz <= 1; dz += 1) {
          const bucket = cells.get(keyOf(cx + dx, cy + dy, cz + dz)); if (bucket) out.push(...bucket);
        }
        return out;
      }
    };
  }

  function squaredDistance(a, b) {
    return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
  }

  function solventAccessibleArea(atoms) {
    const radii = atoms.map(atom => atomRadius(atom) + probeRadius);
    const grid = spatialGrid(atoms, 2 * Math.max(...radii, 1));
    let total = 0;
    atoms.forEach((atom, index) => {
      const radius = radii[index];
      const neighbours = grid.near(atom).filter(other => other !== index && squaredDistance(atom, atoms[other]) < (radius + radii[other]) ** 2);
      let exposed = 0;
      for (const point of spherePoints) {
        const x = atom.x + point[0] * radius; const y = atom.y + point[1] * radius; const z = atom.z + point[2] * radius;
        let buried = false;
        for (const other of neighbours) {
          const candidate = atoms[other]; const limit = radii[other] * radii[other];
          if ((x - candidate.x) ** 2 + (y - candidate.y) ** 2 + (z - candidate.z) ** 2 < limit) { buried = true; break; }
        }
        if (!buried) exposed += 1;
      }
      total += 4 * Math.PI * radius * radius * exposed / spherePoints.length;
    });
    return total;
  }

  /* Residues are kept as the file numbers them (100, 100A), so an antibody's 100, 100A and 100B are
     three interface residues and three pairs, not one; keyed by number alone, a contact at 100A
     counted once for all three, Highlight lit 100 and 100B with it and the CSV wrote "100". */
  function contactSummary(atoms, cutoff) {
    const grid = spatialGrid(atoms, cutoff);
    const limit = cutoff * cutoff;
    const pairs = new Map();
    atoms.forEach((atom, index) => {
      const chain = atom.chain || '';
      grid.near(atom).forEach(other => {
        if (other <= index) return;
        const partner = atoms[other]; const partnerChain = partner.chain || '';
        if (partnerChain === chain || squaredDistance(atom, partner) > limit) return;
        const [first, second] = chain < partnerChain ? [atom, partner] : [partner, atom];
        const key = (first.chain || '') + '|' + (second.chain || '');
        if (!pairs.has(key)) pairs.set(key, { chains: [first.chain || '', second.chain || ''], contacts: 0, residuePairs: new Set(), residuesA: new Set(), residuesB: new Set() });
        const record = pairs.get(key);
        record.contacts += 1;
        record.residuePairs.add(residueNumber(first) + '|' + residueNumber(second));
        record.residuesA.add(residueNumber(first)); record.residuesB.add(residueNumber(second));
      });
    });
    return [...pairs.values()].sort((a, b) => b.contacts - a.contacts);
  }

  async function analyseInterfaces() {
    const entry = entryById(Number(root.querySelector('#gpv-interface-model').value)) || activeEntry();
    if (!entry) return;
    const cutoff = Number(root.querySelector('#gpv-interface-cutoff').value) || 4;
    const button = root.querySelector('#gpv-interface-run'); const state = root.querySelector('#gpv-interface-state');
    const done = setBusy('Analysing interfaces…');
    button.disabled = true; state.textContent = 'Finding contacts…';
    root.querySelector('#gpv-contacts-wrap').classList.remove('is-stale');
    await afterPaint();
    try {
      if (!entry.model) materializeEntry(entry);
      /* Water is solvent, not a side of an interface. A crystal structure's waters carry the protein
         chains' letters, so they were counted as contacts, listed as interface residues (barnase
         "residue 241") and buried as surface: 1BRS A–D read 280 contacts and 2289 Å² where the
         protein–protein interface is 165 and about 1550 Å². PDBePISA leaves water out of interface
         areas the same way. Ligands and ions stay with their chain: a bound cofactor at an interface
         is part of it, and a predicted model's ligand chain is a partner of its own. */
      const atoms = heavyAtoms(entry).filter(atom => !isWater(atom));
      const chains = [...new Set(atoms.map(atom => atom.chain || ''))];
      if (chains.length < 2) { interfaceResults = { entryId: entry.id, cutoff, rows: [] }; renderInterfaceResults(); state.textContent = displayName(entry) + ' has a single chain — no inter-chain interface to measure.'; return; }
      const rows = contactSummary(atoms, cutoff);
      const byChain = new Map(chains.map(chain => [chain, atoms.filter(atom => (atom.chain || '') === chain)]));
      /* The interactions are searched to their own limits whatever the contact cutoff: a pair with a
         salt bridge at 3.9 Å and nothing closer than 3.0 Å is listed at a 3.0 Å cutoff, with 0 contacts
         and its interactions counted (polarExtraRows). */
      const histidineCharged = polarHistidineCharged();
      const extra = polarExtraRows(entry, atoms, rows, byChain, cutoff, histidineCharged);
      rows.push(...extra);
      const soloArea = new Map();
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        state.textContent = 'Buried surface for ' + row.chains.join('–') + ' (' + (index + 1) + ' / ' + rows.length + ')…';
        await afterPaint();
        row.chains.forEach(chain => { if (!soloArea.has(chain)) soloArea.set(chain, solventAccessibleArea(byChain.get(chain))); });
        const together = solventAccessibleArea(byChain.get(row.chains[0]).concat(byChain.get(row.chains[1])));
        row.bsa = Math.max(0, soloArea.get(row.chains[0]) + soloArea.get(row.chains[1]) - together);
      }
      /* The hydrogen bonds and salt bridges of every pair, by 29a's definitions, from the same press. */
      state.textContent = 'Hydrogen bonds and salt bridges…'; await afterPaint();
      polarInterfaceRows(entry, rows.filter(row => !row.polar), byChain, histidineCharged);
      interfaceResults = { entryId: entry.id, cutoff, rows, histidineCharged };
      renderInterfaceResults();
      state.textContent = polarInterfaceState(rows, cutoff) + (rows.length ? ' · ' + displayName(entry) : '');
      announce('Interface analysis finished · ' + rows.length + ' chain pair' + (rows.length === 1 ? '' : 's'));
    } catch (error) {
      announce('Interface analysis failed: ' + error.message, 'error');
    } finally {
      done(); button.disabled = structures.length === 0;
    }
  }

  function renderInterfaceResults() {
    const wrap = root.querySelector('#gpv-contacts-wrap'); const body = root.querySelector('#gpv-contacts-rows'); body.replaceChildren();
    const rows = interfaceResults ? interfaceResults.rows : [];
    wrap.hidden = rows.length === 0;
    root.querySelector('#gpv-interface-csv').disabled = rows.length === 0;
    root.querySelector('#gpv-interface-polar-csv').disabled = !rows.some(row => row.polar && row.polar.length);
    rows.forEach(row => {
      const tr = document.createElement('tr'); tr.setAttribute('role', 'row');
      const counts = row.polar ? polarCounts(row.polar) : null;
      const cells = [row.chains.join(' – '), String(row.contacts), String(row.residuePairs.size), row.residuesA.size + ' + ' + row.residuesB.size, Number.isFinite(row.bsa) ? row.bsa.toFixed(0) : '—', counts ? String(counts.hbonds) : '—', counts ? String(counts.salts) : '—', counts ? String(counts.metals) : '—'];
      cells.forEach((value, index) => { const cell = document.createElement(index === 0 ? 'th' : 'td'); cell.textContent = value; cell.setAttribute('role', index === 0 ? 'rowheader' : 'cell'); if (index > 0) cell.className = 'text-end'; tr.append(cell); });
      const action = document.createElement('td'); action.setAttribute('role', 'cell');
      /* The row's actions sit on a line of their own under the pair (CSS: the row is a grid whose last
         cell spans it), so the table never scrolls sideways in the panel and the pair stays in view. */
      action.className = 'gpv-contacts-actions';
      const highlight = document.createElement('button'); highlight.className = 'btn btn-ghost'; highlight.type = 'button'; highlight.dataset.gpvHighlight = 'Highlight'; highlight.textContent = highlightButtonText('Highlight');
      highlight.title = 'Highlight this interface’s residues in the Annotate tab’s Highlight colour';
      /* A pair listed for its interactions alone has no residues in contact at the cutoff to light. */
      highlight.disabled = !row.residuesA.size && !row.residuesB.size;
      if (highlight.disabled) highlight.title = 'No residues of this pair are in contact at the cutoff — it is listed for its hydrogen bonds or salt bridges';
      highlight.addEventListener('click', () => highlightInterface(row));
      /* Highlight stays the row's first button (the suite presses it as the first). */
      const show = document.createElement('button'); show.className = 'btn btn-ghost'; show.type = 'button'; show.textContent = 'Show interactions';
      show.title = 'Draw this pair’s hydrogen bonds (blue), salt bridges (red) and metal coordination (magenta) as dashed lines with their side chains, and the backbone atoms that take part, as sticks, in one undo step';
      show.disabled = !row.polar || !row.polar.length;
      show.addEventListener('click', () => showInterfaceInteractions(row));
      const hide = document.createElement('button'); hide.className = 'btn btn-ghost'; hide.type = 'button'; hide.textContent = 'Hide interactions';
      hide.title = 'Remove the interaction lines drawn between these two chains, and nothing else, in one undo step';
      hide.dataset.chains = row.chains.join('|'); hide.classList.add('gpv-interface-hide');
      hide.addEventListener('click', () => hideInterfaceInteractions(row));
      action.append(highlight, show, hide); tr.append(action); body.append(tr);
    });
    polarRefreshHideButtons();
  }

  /* Hide interactions is pressable only while its pair has lines drawn: called by renderMeasurementList
     (04), which every change to the records ends in — a press, a Remove, Clear, undo. */
  function polarRefreshHideButtons() {
    const entryId = interfaceResults ? interfaceResults.entryId : null;
    root.querySelectorAll('#gpv-contacts-rows .gpv-interface-hide').forEach(button => {
      const drawn = entryId !== null && polarPairRecords(entryId, button.dataset.chains.split('|')).length > 0;
      button.disabled = !drawn;
      button.title = drawn ? 'Remove the interaction lines drawn between these two chains, and nothing else, in one undo step' : 'No hydrogen bonds, salt bridges or metal coordination are drawn between these two chains';
    });
  }

  /* The chain pairs that are in contact at less than the salt-bridge cutoff only (cutoff < 4.0 Å) but
     have hydrogen bonds or salt bridges: rows of their own with 0 contacts, so the interactions do not
     depend on the contact cutoff. Their buried surface is worked out as any row's. */
  function polarExtraRows(entry, atoms, rows, byChain, cutoff, histidineCharged) {
    if (cutoff >= polarSaltCutoff) return [];
    const listed = new Set(rows.map(row => row.chains.join('|')));
    const context = polarModel(entry, histidineCharged);
    return contactSummary(atoms, polarSaltCutoff).filter(row => !listed.has(row.chains.join('|'))).map(row => {
      const polar = polarInteractions(byChain.get(row.chains[0]) || [], byChain.get(row.chains[1]) || [], { context });
      return polar.length ? { chains: row.chains, contacts: 0, residuePairs: new Set(), residuesA: new Set(), residuesB: new Set(), polar, polarOnly: true } : null;
    }).filter(Boolean);
  }

  /* "3 chain pairs in contact at 3.0 Å · 1 more with hydrogen bonds or salt bridges only". */
  function polarInterfaceState(rows, cutoff) {
    const contact = rows.filter(row => !row.polarOnly).length; const only = rows.length - contact;
    const head = contact ? contact + ' chain pair' + (contact === 1 ? '' : 's') + ' in contact at ' + cutoff.toFixed(1) + ' Å' : 'No inter-chain contacts within ' + cutoff.toFixed(1) + ' Å' + (only ? '' : '.');
    return head + (only ? ' · ' + only + ' more with hydrogen bonds or salt bridges only' : '');
  }

  /* A side's residues back as { resi, icode }, in residue order: 99, 100, 100A, 100B, 101. */
  function interfaceResidueItems(residues) {
    return [...residues].map(value => { const match = String(value).match(/^(-?\d+)(.*)$/); return match ? { resi: Number(match[1]), icode: match[2] } : { resi: Number(value), icode: '' }; })
      .sort((a, b) => a.resi - b.resi || (a.icode < b.icode ? -1 : a.icode > b.icode ? 1 : 0));
  }

  function highlightInterface(row) {
    /* One highlight colour for the whole viewer: Annotate's, as the contact map, the card, Near and
       Ligand sites use. Interfaces had a colour well of its own until 2.52.0. */
    const entryId = interfaceResults.entryId; const color = root.querySelector('#gpv-selection-color').value; const action = highlightAction();
    const entry = entryById(entryId); if (!entry) return;
    remember('interface highlight');
    [[row.chains[0], row.residuesA], [row.chains[1], row.residuesB]].forEach(([chain, residues]) => {
      selectionRecords.push({ id: nextAnnotationId++, entryId, chain, ...selectionResidues(interfaceResidueItems(residues)), action, color });
    });
    if (!entry.visible) entry.visible = true;
    renderSelectionList(); renderList(); applyStyle();
    updateStatus('Interface ' + row.chains.join('–') + ' ' + highlightVerb(action, color) + ' on ' + displayName(entry) + ' · manage it in the Annotate tab');
  }

  function downloadInterfaceCsv() {
    if (!interfaceResults || !interfaceResults.rows.length) return;
    const entry = entryById(interfaceResults.entryId);
    const quote = value => '"' + String(value).replace(/"/g, '""') + '"';
    /* The counts of hydrogen bonds and salt bridges come last, so every earlier column keeps its place;
       metal coordination (2.54.0) after them for the same reason. */
    const lines = [['model', 'chain_a', 'chain_b', 'cutoff_angstrom', 'atom_contacts', 'residue_pairs', 'interface_residues_a', 'interface_residues_b', 'buried_surface_area_A2', 'residues_a', 'residues_b', 'hbonds', 'salt_bridges', 'metal_coordination'].join(',')];
    interfaceResults.rows.forEach(row => {
      const counts = row.polar ? polarCounts(row.polar) : null;
      lines.push([entry ? entry.name : '', row.chains[0], row.chains[1], interfaceResults.cutoff, row.contacts, row.residuePairs.size, row.residuesA.size, row.residuesB.size, Number.isFinite(row.bsa) ? row.bsa.toFixed(1) : '', interfaceResidueItems(row.residuesA).map(residueNumber).join(' '), interfaceResidueItems(row.residuesB).map(residueNumber).join(' '), counts ? counts.hbonds : '', counts ? counts.salts : '', counts ? counts.metals : ''].map(quote).join(','));
    });
    downloadBlob(lines.join('\n'), 'text/csv', 'interface-geometry.csv');
    announce('Interface CSV downloaded');
  }

  /* Called by Align visible and Restore coordinates (30) for a model whose atoms they moved: its
     interaction search starts again from the new coordinates (29a polarForget), and an Interfaces
     table of that model is dimmed and says so, as a contact map whose settings change is (19). A rigid
     move changes none of the table's numbers; Analyse interfaces makes it current again. */
  function interfaceModelMoved(entry) {
    polarForget(entry);
    if (!interfaceResults || interfaceResults.entryId !== entry.id || !interfaceResults.rows.length) return;
    const wrap = root.querySelector('#gpv-contacts-wrap');
    if (wrap.classList.contains('is-stale')) return;
    wrap.classList.add('is-stale');
    const state = root.querySelector('#gpv-interface-state');
    state.textContent = 'Model moved (Align visible or Restore coordinates) · Analyse interfaces to update · shown: ' + state.textContent;
  }


  /* ---------- Hydrogen bonds and salt bridges, drawn (2.53.0) ----------
     29a finds them; this draws them. An interaction is an ordinary measurement record — a two-atom
     distance — that also says what it is (`interaction: 'hbond'|'salt'`) and carries its type's colour,
     dashed, with its value: so the list, the editor, Clear, undo, scenes, sessions, share links, the
     PNG, the SVG and the report treat it as they treat any measurement, and the legend names it (31).
     The side chains of the residues it joins (and the backbone atoms that take part) are drawn as
     sticks for as long as it exists: derived
     from the records each time a model is styled (polarStyleSticks), so nothing else is stored. */

  /* Annotate → Interfaces' "Count histidine as charged": off unless ticked. */
  function polarHistidineCharged() {
    const box = root.querySelector('#gpv-interface-histidine');
    return Boolean(box && box.checked);
  }

  /* Metal coordination (2.54.0) is magenta (#a21caf; colourName calls it magenta): apart from the blue and red, from the crimson of a
     plain distance, and from the purple (#8b5cf6) a first model's cartoon is drawn in by default. Every list, legend and sentence gives the types in the order hbond, salt, metal. */
  function polarTypeColor(type) {
    return type === 'hbond' ? '#0284c7' : type === 'salt' ? '#dc2626' : type === 'metal' ? '#a21caf' : null;
  }

  function polarTypeName(type, form = 'legend') {
    if (form === 'short') return type === 'hbond' ? 'H-bond' : type === 'salt' ? 'Salt bridge' : type === 'metal' ? 'Metal' : '';
    /* The words a sentence uses: "a hydrogen bond", "3 salt bridges". */
    if (form === 'words') return type === 'hbond' ? 'hydrogen bond' : type === 'salt' ? 'salt bridge' : type === 'metal' ? 'metal coordination bond' : '';
    return type === 'hbond' ? 'Hydrogen bond' : type === 'salt' ? 'Salt bridge' : type === 'metal' ? 'Metal coordination' : '';
  }

  /* The interactions of every analysed chain pair, from the chains' own atoms (water already out). */
  function polarInterfaceRows(entry, rows, byChain, histidineCharged) {
    const context = polarModel(entry, histidineCharged);
    rows.forEach(row => { row.polar = polarInteractions(byChain.get(row.chains[0]) || [], byChain.get(row.chains[1]) || [], { context }); });
  }

  /* A measurement record for one interaction: its type's colour, dashed, the value shown unless the
     press draws more than polarValueLimit at once. */
  function polarRecord(entry, item, showValue) {
    const record = { id: nextAnnotationId++, type: 'distance', points: [atomReference(entry, item.a), atomReference(entry, item.b)], interaction: item.type, color: polarTypeColor(item.type), dashed: true, showValue };
    /* Made from a search, so it holds: polarSettleRecords need not ask. */
    (polarSettleRecords.seen || (polarSettleRecords.seen = new WeakSet())).add(record);
    return record;
  }

  /* Draws a list of interactions in one undo step and says what it drew — "12 hydrogen bonds and 3
     salt bridges drawn between A and D". A pair of atoms already drawn as an interaction (an earlier
     press, the card) is not drawn again on top of itself; with nothing new the press adds nothing and
     says so, as Measure all does. A distance made by hand between the same two atoms is adopted
     (polarPlan): it becomes the interaction — keeping its own text, colour and offset — so the legend
     counts it and Hide interactions gives it back as the plain measurement it was. "More than 40"
     counts the lines this press adds: 5 new beside 40 already drawn keep their values, as a press of 5
     would. */
  function drawPolarInteractions(entry, list, where, tail = '') {
    if (!list.length) { updateStatus('No hydrogen bonds, salt bridges or metal coordination ' + where); return; }
    const plan = polarPlan(entry, list);
    if (!plan.fresh.length && !plan.adopt.length) { updateStatus('Already drawn: ' + polarCountText(polarCounts(list)) + ' ' + where + ' · nothing added' + tail); return; }
    remember('hydrogen bonds and salt bridges');
    const many = polarApplyPlan(plan);
    if (!entry.visible) { entry.visible = true; renderList(); }
    renderMeasurementList(); applyStyle();
    const counts = polarCounts([...plan.fresh.map(record => ({ type: record.interaction })), ...plan.adopt.map(([, type]) => ({ type }))]);
    const already = list.length - plan.fresh.length - plan.adopt.length;
    const adopted = plan.adopt.length ? ' · ' + plan.adopt.length + ' of them measured by hand before, ' + (plan.adopt.length === 1 ? 'which keeps its' : 'which keep their') + ' text and colour' : '';
    updateStatus(polarCountText(counts).replace(/^./, letter => letter.toUpperCase()) + ' drawn ' + where + adopted + (already ? ' · ' + already + ' already drawn' : '') + (many ? ' · more than ' + polarValueLimit + ', so without their values — Show value on a row brings one back' : ' · Separate labels if the values crowd') + ' · one undo step' + tail);
  }

  /* What drawing `list` would change, without changing it: { fresh: new records, adopt: [[record,
     type]] — distances made by hand over the same two atoms }. An interaction record over the pair
     already is left alone. */
  function polarPlan(entry, list) {
    const held = new Map();
    measurementRecords.forEach(record => { const key = measuredPairKey(record); if (key && !held.has(key)) held.set(key, record); });
    const fresh = []; const adopt = [];
    list.forEach(item => {
      const record = polarRecord(entry, item, true); const key = measuredPairKey(record);
      const existing = held.get(key);
      if (existing) {
        if (!existing.interaction && existing.type === 'distance') { adopt.push([existing, item.type]); held.set(key, { interaction: item.type }); }
        return;
      }
      held.set(key, record); fresh.push(record);
    });
    return { fresh, adopt };
  }

  /* Carries a plan out (the caller has taken the undo step): true when more than polarValueLimit new
     lines go without their values. An adopted measurement keeps what it has; with no colour of its
     own it is drawn in the type's (measurementColor), and `adopted` says Hide gives it back. */
  function polarApplyPlan(plan) {
    const many = plan.fresh.length > polarValueLimit;
    if (many) plan.fresh.forEach(record => { record.showValue = false; });
    plan.fresh.forEach(record => measurementRecords.push(record));
    plan.adopt.forEach(([record, type]) => { record.interaction = type; record.adopted = true; (polarSettleRecords.seen || (polarSettleRecords.seen = new WeakSet())).add(record); });
    return many;
  }

  /* A measurement back to a plain distance (Hide interactions on an adopted one, a re-derived line the
     new rule no longer finds): its text, colour, offset and line stay. */
  function polarRelease(record) {
    delete record.interaction; delete record.adopted;
  }

  function showInterfaceInteractions(row) {
    const entry = interfaceResults && entryById(interfaceResults.entryId);
    if (!entry || !row.polar) return;
    drawPolarInteractions(entry, row.polar, 'between ' + row.chains[0] + ' and ' + row.chains[1]);
  }

  /* Whether two record points still make the interaction a record claims: the atoms' roles, the
     distance (2.2–3.5 Å for a hydrogen bond, with the angles open and the two not bonded; 2.2–4.0 Å
     between a cation and an anion for a salt bridge), under the widest rule — histidine charged — so a
     line drawn under either histidine rule holds. The per-pair bookkeeping (one salt bridge per residue
     pair) is not asked: that is how a list is made, not what a line is. A model whose atoms are not read
     yet cannot be asked: true. */
  function polarRecordHolds(points, type) {
    if (points.length !== 2 || points[0].entryId !== points[1].entryId || !['hbond', 'salt', 'metal'].includes(type)) return false;
    const entry = entryById(points[0].entryId);
    if (!entry || !entry.atoms || !entry.atoms.length) return true;
    let held = polarRecordHolds.cache;
    if (!held || held.atoms !== entry.atoms) {
      const context = polarContext(entry.atoms, { histidineCharged: true });
      held = polarRecordHolds.cache = { atoms: entry.atoms, context, byKey: new Map(context.all.map(atom => [polarAtomKey(atom), atom])) };
    }
    const { context } = held;
    const [a, b] = points.map(point => held.byKey.get(polarAtomKey(point)));
    if (!a || !b || polarResidueKey(a) === polarResidueKey(b)) return false;
    /* A metal coordination: one end a metal, the other an N, O or S, within the metal's distance. */
    if (type === 'metal') {
      const [metal, partner] = polarMetalCutoff(a, context) ? [a, b] : [b, a];
      const cutoff = polarMetalCutoff(metal, context); const d2 = squaredDistance(a, b);
      return Boolean(cutoff) && polarMetalPartners.has(atomElement(partner)) && d2 <= cutoff * cutoff && d2 >= polarMetalMinimum * polarMetalMinimum;
    }
    const roleA = polarRole(a, context); const roleB = polarRole(b, context);
    const d2 = squaredDistance(a, b);
    if (!roleA || !roleB || d2 < polarMinimumDistance * polarMinimumDistance) return false;
    if (type === 'salt') return d2 <= polarSaltCutoff * polarSaltCutoff && ((roleA.cation && roleB.anion) || (roleB.cation && roleA.anion));
    return d2 <= polarHbondCutoff * polarHbondCutoff && ((roleA.donor && roleB.acceptor) || (roleB.donor && roleA.acceptor)) && !polarAntecedents(a, context).includes(b) && polarAnglesOpen(a, b, context) && polarAnglesOpen(b, a, context);
  }

  /* Called first by renderMeasurementList (04): a record that claims to be a hydrogen bond or salt bridge
     but whose atoms do not make one (a scene edited by hand, a file of the same name with other atoms)
     becomes the plain measurement it is. Each record is asked once (records made here are known good);
     an undo brings back copies, which are asked again and hold. */
  function polarSettleRecords() {
    /* Kept on the function: renderMeasurementList can run before this part's declarations have. */
    const settled = polarSettleRecords.seen || (polarSettleRecords.seen = new WeakSet());
    measurementRecords.forEach(record => {
      if (!record.interaction || settled.has(record)) return;
      settled.add(record);
      if (polarRecordHolds(record.points, record.interaction)) return;
      /* Its type's colour goes with the type; a colour of its own stays. */
      if (!measurementColourChanged(record)) delete record.color;
      polarRelease(record);
    });
  }

  /* The interaction records between two chains of a model — whichever press drew them. */
  function polarPairRecords(entryId, chains) {
    const wanted = chains.slice().sort().join('|');
    return measurementRecords.filter(record => record.interaction && record.points.length === 2 && record.points.every(point => point.entryId === entryId) && record.points.map(point => point.chain || '').sort().join('|') === wanted);
  }

  function hideInterfaceInteractions(row) {
    if (!interfaceResults) return;
    const gone = polarPairRecords(interfaceResults.entryId, row.chains);
    if (!gone.length) { updateStatus('No hydrogen bonds, salt bridges or metal coordination are drawn between ' + row.chains[0] + ' and ' + row.chains[1]); return; }
    remember('hiding hydrogen bonds and salt bridges');
    const counts = polarCounts(gone.map(record => ({ type: record.interaction })));
    /* A measurement made by hand that a press adopted goes back to being that measurement. */
    const kept = gone.filter(record => record.adopted);
    kept.forEach(polarRelease);
    const drop = new Set(gone.filter(record => !kept.includes(record)));
    measurementRecords = measurementRecords.filter(record => !drop.has(record));
    renderMeasurementList(); applyStyle();
    updateStatus(polarCountText(counts).replace(/^./, letter => letter.toUpperCase()) + ' between ' + row.chains[0] + ' and ' + row.chains[1] + ' removed' + (kept.length ? ' · ' + kept.length + ' measured by hand ' + (kept.length === 1 ? 'stays as a plain measurement' : 'stay as plain measurements') : '') + ' · one undo step');
  }

  /* A predicted interaction's confidence, when the model has it: each residue's pLDDT (its confidence
     atom — Cα, a nucleotide's C1′, a ligand atom's own — 01 residueConfidence) and the PAE between the
     two residues, the larger of the two directions (over every token of each, so a ligand's atoms
     too). null where the model has none: an experimental structure's B-factors are not pLDDT. Made once
     per model and reused for every pair. */
  function polarConfidenceReader(entry) {
    const plddt = entry && entry.scores && entry.scores.length ? atom => residueConfidence(entry, atom) : null;
    const index = entry ? paeTokenIndex(entry) : null; const matrix = index ? entry.confidence.pae : null;
    const tokens = atom => (index && index.get((atom.chain || '') + '|' + Number(atom.resi))) || [];
    return (a, b) => {
      let pae = null;
      if (matrix) tokens(a).forEach(i => tokens(b).forEach(j => {
        const value = Math.max(Number(matrix[i] && matrix[i][j]), Number(matrix[j] && matrix[j][i]));
        if (Number.isFinite(value) && (pae === null || value > pae)) pae = value;
      }));
      return { plddtA: plddt ? plddt(a) : null, plddtB: plddt ? plddt(b) : null, pae };
    };
  }

  /* "pLDDT 92.9 and 88.1 · PAE 3.2 Å": a drawn line's confidence for its row's tooltip, '' with none. */
  function polarConfidenceText(record) {
    if (!record.interaction || record.points.length !== 2 || record.points[0].entryId !== record.points[1].entryId) return '';
    const atoms = record.points.map(resolvePoint); if (atoms.some(atom => !atom)) return '';
    const read = polarConfidenceReader(entryById(record.points[0].entryId))(atoms[0], atoms[1]);
    const parts = [];
    if (read.plddtA !== null) parts.push('pLDDT ' + read.plddtA.toFixed(1) + ' and ' + read.plddtB.toFixed(1));
    if (read.pae !== null) parts.push('PAE ' + read.pae.toFixed(1) + ' Å (the larger of the two directions)');
    return parts.join(' · ');
  }

  /* One row per interaction of every analysed pair. `donor` says which atom donates a hydrogen bond
     — a, b, or either when both atoms can — for a salt bridge which atom is the cation, and for a
     metal coordination which atom gives its lone pair to the metal (the N, O or S). A prediction's
     confidence comes after (plddt_a, plddt_b, pae_ab; blank where the model has none), and the metal's
     element last (2.54.0; blank for the other types), so every earlier column keeps its place. */
  function downloadInteractionsCsv() {
    if (!interfaceResults || !interfaceResults.rows.some(row => row.polar && row.polar.length)) return;
    const entry = entryById(interfaceResults.entryId);
    const lines = [['model', 'chain_a', 'resi_a', 'resn_a', 'atom_a', 'chain_b', 'resi_b', 'resn_b', 'atom_b', 'type', 'distance_angstrom', 'donor', 'by_element', 'plddt_a', 'plddt_b', 'pae_ab', 'metal_element'].join(',')];
    let count = 0;
    const confidence = polarConfidenceReader(entry);
    const number = value => (value === null ? '' : value.toFixed(2));
    interfaceResults.rows.forEach(row => (row.polar || []).forEach(item => {
      count += 1;
      const donor = item.donor === item.a ? 'a' : item.donor === item.b ? 'b' : 'either';
      const read = confidence(item.a, item.b);
      lines.push([entry ? entry.name : '', item.a.chain || '', residueNumber(item.a), item.a.resn || '', item.a.atom || '', item.b.chain || '', residueNumber(item.b), item.b.resn || '', item.b.atom || '', item.type === 'hbond' ? 'hydrogen bond' : item.type === 'salt' ? 'salt bridge' : 'metal coordination', item.distance.toFixed(3), donor, item.byElement ? 'yes' : 'no', number(read.plddtA), number(read.plddtB), number(read.pae), item.type === 'metal' ? atomElement(item.acceptor) : ''].map(csvCell).join(','));
    }));
    downloadBlob(lines.join('\n'), 'text/csv', 'interface-interactions.csv');
    announce('Interactions CSV downloaded · ' + count + ' row' + (count === 1 ? '' : 's'));
  }

  /* A new histidine rule is a new answer: the analysed pairs are counted again on the spot. The box is
     a preference (41) and part of a scene (30 sceneSettings), so the rule a figure was drawn under
     comes back with it. */
  function polarHistidineChanged() {
    polarHistidineRecount();
    /* The lines already drawn follow the new rule too, in one undo step (polarRederive) — only here: a
       scene that sets the box (31 applySceneSettings) brings its own lines and takes no step. */
    const changed = polarRederive();
    updateStatus('Histidine is ' + (polarHistidineCharged() ? 'now counted as charged: its ND1 and NE2 can make salt bridges' : 'no longer counted as charged: its ND1 and NE2 make hydrogen bonds only') + (changed ? ' · ' + changed : ''));
  }

  /* An atom of a record or of a model as one key — chain|resi|icode|name — so a record's point and a
     search's atom are recognised as one; and a pair of them in either order. */
  function polarAtomKey(atom) {
    return (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom) + '|' + polarAtomName(atom);
  }

  function polarPairKey(a, b) {
    const keys = [polarAtomKey(a), polarAtomKey(b)].sort();
    return keys[0] + ' ↔ ' + keys[1];
  }

  /* "His102–Asp39": a residue pair as a sentence names it. */
  function polarResiduePairName(a, b) {
    /* A record's point names no residue; the atom it stands for does. */
    const word = atom => { const named = atom.resn ? atom : (resolvePoint(atom) || atom); const name = String(named.resn || 'RES'); return name.charAt(0) + name.slice(1).toLowerCase() + residueNumber(atom); };
    return word(a) + '–' + word(b);
  }

  /* The drawn hydrogen bonds and salt bridges worked out again under the histidine rule now in force,
     in one undo step: a chain pair whose every interaction under the old rule was drawn (Show
     interactions drew it) is drawn as the pair is now; a residue whose every interaction was drawn (the
     card's Polar contacts) as the residue is now; any other line as its two residues are now. A line
     that survives keeps its record — text, colour, offset — and takes its new type (and the new type's
     colour, unless it had one of its own); a line the rule no longer finds goes (a distance made by hand
     and adopted goes back to being that distance); a new one is drawn. Says what changed —
     "His102–Asp39 is now a hydrogen bond" — or '' when nothing did. */
  function polarRederive() {
    const charged = polarHistidineCharged();
    const drawn = measurementRecords.filter(record => record.interaction && record.type === 'distance' && record.points.length === 2 && record.points[0].entryId === record.points[1].entryId);
    if (!drawn.length) return '';
    const retype = []; const release = []; const remove = []; const plans = []; const changes = new Map();
    const note = (a, b, before, after) => {
      const key = [polarAtomKey(a).replace(/\|[^|]*$/, ''), polarAtomKey(b).replace(/\|[^|]*$/, '')].sort().join(' ');
      if (!changes.has(key)) changes.set(key, { name: polarResiduePairName(a, b), before: [], after: [] });
      if (before) changes.get(key).before.push(before); if (after) changes.get(key).after.push(after);
    };
    [...new Set(drawn.map(record => record.points[0].entryId))].forEach(entryId => {
      const entry = entryById(entryId);
      if (!entry || !entry.atoms || !entry.atoms.length) return;
      const own = drawn.filter(record => record.points[0].entryId === entryId);
      const oldContext = polarContext(entry.atoms, { histidineCharged: !charged }); const newContext = polarModel(entry, charged);
      const drawnKeys = new Set(own.map(record => polarPairKey(record.points[0], record.points[1])));
      const chainOf = (context, chain) => context.all.filter(atom => (atom.chain || '') === chain);
      const residueOf = (context, point) => context.all.filter(atom => polarResidueKey(atom) === polarResidueKey(point));
      const search = (context, scope) => {
        if (scope.kind === 'pair') { const a = chainOf(context, scope.chains[0]); return polarInteractions(a, scope.chains[0] === scope.chains[1] ? a : chainOf(context, scope.chains[1]), { context }); }
        if (scope.kind === 'residue') { const a = residueOf(context, scope.point); return a.length ? polarInteractions(a, polarNear(a, context), { context }) : []; }
        const a = residueOf(context, scope.points[0]); const b = residueOf(context, scope.points[1]);
        return a.length && b.length ? polarInteractions(a, b, { context }) : [];
      };
      const whole = list => list.length > 0 && list.every(item => drawnKeys.has(polarPairKey(item.a, item.b)));
      /* Each line's scope: its chain pair, else one of its residues, else its residue pair. */
      const scopes = new Map(); const tried = new Map(); const covered = new Set();
      own.forEach(record => {
        const [p, q] = record.points; const recordKey = polarPairKey(p, q);
        if (covered.has(recordKey)) return;
        const chains = [p.chain || '', q.chain || ''].sort();
        const candidates = [{ kind: 'pair', chains, key: 'pair:' + chains.join('|') }, { kind: 'residue', point: p, key: 'residue:' + polarResidueKey(p) }, { kind: 'residue', point: q, key: 'residue:' + polarResidueKey(q) }];
        let chosen = null;
        for (const scope of candidates) {
          if (!tried.has(scope.key)) { const old = search(oldContext, scope); tried.set(scope.key, { ...scope, old, whole: whole(old) }); }
          const known = tried.get(scope.key);
          if (known.whole && known.old.some(item => polarPairKey(item.a, item.b) === recordKey)) { chosen = known; scopes.set(scope.key, known); break; }
        }
        if (!chosen) { chosen = { kind: 'residues', points: [p, q], key: 'residues:' + recordKey, old: search(oldContext, { kind: 'residues', points: [p, q] }) }; scopes.set(chosen.key, chosen); }
        chosen.old.forEach(item => covered.add(polarPairKey(item.a, item.b)));
        covered.add(recordKey);
      });
      /* The new answer over every scope, each atom pair once. */
      const found = new Map();
      scopes.forEach(scope => search(newContext, scope).forEach(item => { const key = polarPairKey(item.a, item.b); if (!found.has(key)) found.set(key, item); }));
      own.forEach(record => {
        const [p, q] = record.points; const key = polarPairKey(p, q); const now = found.get(key);
        if (now && now.type === record.interaction) return;
        if (now) { retype.push([record, now.type]); note(p, q, record.interaction, now.type); return; }
        (record.adopted ? release : remove).push(record); note(p, q, record.interaction, null);
      });
      const fresh = [...found.entries()].filter(([key]) => !drawnKeys.has(key)).map(([, item]) => item);
      if (fresh.length) { const plan = polarPlan(entry, fresh); plans.push(plan); fresh.forEach(item => note(item.a, item.b, null, item.type)); }
    });
    if (!retype.length && !release.length && !remove.length && !plans.some(plan => plan.fresh.length || plan.adopt.length)) return '';
    remember('hydrogen bonds and salt bridges under the histidine rule');
    /* The box is part of this step: undo puts back the lines and the rule they were drawn under (05). */
    undoStack[undoStack.length - 1].state.histidineCharged = !charged;
    retype.forEach(([record, type]) => {
      /* The type's colour follows the type; a colour chosen by hand stays. */
      if (!measurementColourChanged(record) && record.color) record.color = polarTypeColor(type);
      record.interaction = type;
    });
    release.forEach(polarRelease);
    const drop = new Set(remove);
    measurementRecords = measurementRecords.filter(record => !drop.has(record));
    plans.forEach(polarApplyPlan);
    renderMeasurementList(); applyStyle();
    const typeWords = list => {
      const counts = polarCounts(list.map(type => ({ type })));
      if (!list.length) return null;
      return list.length === 1 ? 'a ' + polarTypeName(list[0], 'words') : polarCountText(counts);
    };
    const sentences = [...changes.values()].map(change => {
      const after = typeWords(change.after);
      return change.name + (after ? ' is now ' + after : ' is no longer ' + typeWords(change.before));
    });
    return sentences.slice(0, 3).join('; ') + (sentences.length > 3 ? '; ' + (sentences.length - 3) + ' more residue pair' + (sentences.length === 4 ? '' : 's') + ' redrawn' : '') + ' · one undo step';
  }

  /* The Interfaces table and an open card counted again under the box's rule — after the box changes,
     or a scene sets it (31 applySceneSettings) to another rule than the table was counted with. */
  function polarHistidineRecount() {
    const entry = interfaceResults && entryById(interfaceResults.entryId);
    if (entry && entry.model && interfaceResults.rows.length && interfaceResults.histidineCharged !== polarHistidineCharged()) {
      const atoms = heavyAtoms(entry).filter(atom => !isWater(atom));
      const byChain = new Map();
      atoms.forEach(atom => { const chain = atom.chain || ''; if (!byChain.has(chain)) byChain.set(chain, []); byChain.get(chain).push(atom); });
      interfaceResults.histidineCharged = polarHistidineCharged();
      /* The pairs listed for their interactions alone are found again: the rule can make or unmake one. */
      const kept = interfaceResults.rows.filter(row => !row.polarOnly);
      polarInterfaceRows(entry, kept, byChain, interfaceResults.histidineCharged);
      const extra = polarExtraRows(entry, atoms, kept, byChain, interfaceResults.cutoff, interfaceResults.histidineCharged);
      extra.forEach(row => {
        const solo = chain => solventAccessibleArea(byChain.get(chain) || []);
        row.bsa = Math.max(0, solo(row.chains[0]) + solo(row.chains[1]) - solventAccessibleArea((byChain.get(row.chains[0]) || []).concat(byChain.get(row.chains[1]) || [])));
      });
      interfaceResults.rows = kept.concat(extra);
      renderInterfaceResults();
      const state = root.querySelector('#gpv-interface-state');
      if (!root.querySelector('#gpv-contacts-wrap').classList.contains('is-stale')) state.textContent = polarInterfaceState(interfaceResults.rows, interfaceResults.cutoff) + ' · ' + displayName(entry);
    }
    /* The card's tags follow too. */
    if (contactsPanelOpen()) { cardContacts = null; openResidueContacts(); }
  }

  /* An amino acid's main-chain atoms other than its Cα, drawn as sticks only where they take part. A
     function, not a list, for the reason polarSticksStale keeps its signature on itself. */
  function polarMainChainAtom(name) {
    return name === 'N' || name === 'C' || name === 'O' || name === 'OXT';
  }

  /* The residues joined by interaction records, per model — `chain|resi|icode` — with, apart, those
     whose own main-chain atom (N, C, O, OXT) is an end of one; and the signature that says whether
     either changed since the models were last styled. */
  function polarStickKeys() {
    const keys = new Map();
    measurementRecords.forEach(record => {
      /* A line not drawn because an end's chain is hidden (04) leaves the other end's residue as it was. */
      if (!record.interaction || measurementHiddenChain(record)) return;
      record.points.forEach(point => {
        if (!keys.has(point.entryId)) keys.set(point.entryId, { residues: new Set(), mainChain: new Set() });
        const key = (point.chain || '') + '|' + point.resi + '|' + insertionCodeOf(point);
        keys.get(point.entryId).residues.add(key);
        if (polarMainChainAtom(point.atom)) keys.get(point.entryId).mainChain.add(key);
      });
    });
    return keys;
  }

  /* Called by applyModelStyle (03): the side chains (and Cα) of the residues an interaction joins
     drawn as sticks over whatever the model is drawn as, on the main view, every panel and every export,
     as compared positions are; a residue's N, C and O too where one of them is itself an end of an
     interaction (a backbone hydrogen bond), and a proline's N always, which closes its ring. A
     nucleotide, a ligand or a modified residue is drawn whole. A hidden chain stays hidden. */
  function polarStyleSticks(model, entry) {
    const keys = polarStickKeys().get(entry.id);
    if (!keys || !keys.residues.size) return;
    const hidden = entry.hiddenChains || [];
    model.setStyle({ predicate: atom => {
      if (hidden.includes(atom.chain || '')) return false;
      const key = (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom);
      if (!keys.residues.has(key)) return false;
      const resn = String(atom.resn || '').toUpperCase(); const name = atom.atom || '';
      if (atom.hetflag || !polarAminoSide[resn] || !polarMainChainAtom(name)) return true;
      return keys.mainChain.has(key) || (resn === 'PRO' && name === 'N');
    } }, { stick: { radius: 0.22, colorscheme: 'default' } }, true);
  }

  /* Called at the start of applyStyle and first by rebuildOverlays (03): true, once, when the
     residues the interaction records join are not the ones the models were last styled with — a
     row's Remove, Clear measurements and the editor's Remove change the records and redraw only the
     overlays — so the sticks follow. applyStyle calls it first so that the overlays it rebuilds do not
     style every model a second time. Kept on the function itself: rebuildOverlays can run before
     this part's own declarations have. */
  function polarSticksStale() {
    const keys = polarStickKeys();
    const signature = [...keys.entries()].map(([id, sets]) => id + ':' + [...sets.residues].sort().join(',') + '/' + [...sets.mainChain].sort().join(',')).sort().join(';');
    if (signature === (polarSticksStale.signature || '')) return false;
    polarSticksStale.signature = signature;
    return true;
  }

  /* The interaction records a view draws: every point in a model the figure (or, for 'screen', the
     page) shows. A comparison or per-model figure draws each panel's own model, so its key reads the
     panels' models (34 panelLegendIds, set while the figure is laid out; the comparison's panes
     otherwise), as the chain key does. */
  function polarShownRecords(kind = 'figure') {
    const ids = kind === 'screen' ? displayedEntries().map(entry => entry.id)
      : kind === 'comparison' ? (panelLegendIds ? [...panelLegendIds] : comparisonPanes().map(pane => pane.entry.id))
        : figureEntries().map(entry => entry.id);
    const shown = new Set(ids);
    return measurementRecords.filter(record => record.interaction && measurementDrawnIn(record, shown));
  }

  /* The legend's entries for them (31 legendItems): one per type, colour and line as they are drawn
     now — a recoloured hydrogen bond gets an entry of its own colour — hydrogen bonds first, then salt
     bridges, then metal coordination. */
  function polarLegendItems(kind = 'figure') {
    const records = polarShownRecords(kind);
    const seen = new Map();
    ['hbond', 'salt', 'metal'].forEach(type => records.forEach(record => {
      if (record.interaction !== type) return;
      const color = String(measurementColor(record) || '').toLowerCase(); const line = record.dashed === false ? 'solid' : 'dashed';
      const key = type + '|' + color + '|' + line;
      if (!seen.has(key)) seen.set(key, [color, polarTypeName(type), polarTypeName(type) + ' (' + line + ' line)', line]);
    }));
    return [...seen.values()];
  }

  /* Called by rebuildOverlays (03): true, once, when the legend entries the interaction records make
     have changed since the legend was last drawn — a colour, a dash — so the on-screen legend, the
     legend key and its text follow at once. Kept on the function, as polarSticksStale's signature is. */
  function polarLegendStale() {
    const signature = JSON.stringify([polarLegendItems('screen'), polarLegendItems('figure')]);
    if (signature === (polarLegendStale.signature || '[[],[]]')) return false;
    polarLegendStale.signature = signature;
    return true;
  }

  /* The figure legend's sentence (28): "Dashed lines: 12 hydrogen bonds (blue) and 3 salt bridges
     (red), by geometry (…)", in the colours and line the records are drawn in now; with metal
     coordination drawn, "… and 4 metal coordination bonds (magenta)" and its distances. */
  function polarLegendSentence(shownIds) {
    const records = measurementRecords.filter(record => record.interaction && measurementDrawnIn(record, shownIds));
    if (!records.length) return '';
    const part = type => {
      const own = records.filter(record => record.interaction === type); if (!own.length) return '';
      const colours = [...new Set(own.map(record => colourName(measurementColor(record))))];
      return own.length + ' ' + polarTypeName(type, 'words') + (own.length === 1 ? '' : 's') + ' (' + colours.join(', ') + ')';
    };
    const dashed = records.every(record => record.dashed !== false); const solid = records.every(record => record.dashed === false);
    /* Only metal lines drawn: only their definition. */
    const metal = records.some(record => record.interaction === 'metal') ? 'a metal to an N, O or S within ' + polarMetalRangeText(records) : '';
    const polar = records.some(record => record.interaction !== 'metal') ? 'donor–acceptor 2.2–3.5 Å, angles ≥ 90°; N–O 2.2–4.0 Å between charged groups' + (polarHistidineStated(records) ? ', histidine counted as charged' : '') : '';
    return (dashed ? 'Dashed lines' : solid ? 'Solid lines' : 'Lines') + ': ' + polarJoin(['hbond', 'salt', 'metal'].map(part).filter(Boolean)) + ' ' + polarChainPairsText(records) + ', by geometry (' + [polar, metal].filter(Boolean).join('; ') + ').';
  }

  /* The cutoffs of the metals the drawn metal lines join: "2.6 Å (Mg)", "2.6 Å (Mg) or 2.7 Å (Mn,
     Zn)". A metal outside the table is an ion of its own at polarMetalOtherCutoff. */
  function polarMetalRangeText(records) {
    const byCutoff = new Map();
    records.filter(record => record.interaction === 'metal').forEach(record => record.points.map(resolvePoint).forEach(atom => {
      if (!atom) return;
      const element = atomElement(atom); if (polarMetalPartners.has(element)) return;
      const cutoff = polarMetalCutoffs[element] || polarMetalOtherCutoff;
      if (!byCutoff.has(cutoff)) byCutoff.set(cutoff, new Set());
      byCutoff.get(cutoff).add(element.charAt(0) + element.slice(1).toLowerCase());
    }));
    const parts = [...byCutoff.entries()].sort((x, y) => x[0] - y[0]).map(([cutoff, elements]) => cutoff.toFixed(1) + ' Å (' + [...elements].sort().join(', ') + ')');
    return parts.length ? parts.join(' or ') : 'its element’s distance';
  }

  /* "between chains A and D", "between chains A and D and chains B and E", "within chain A", or
     "between 5 chain pairs": where the drawn lines are. */
  function polarChainPairsText(records) {
    const pairs = [...new Set(records.map(record => record.points.map(point => point.chain || '').sort(compareChains).join('|')))].sort();
    if (pairs.length > 3) return 'between ' + pairs.length + ' chain pairs';
    const between = pairs.filter(pair => pair.split('|')[0] !== pair.split('|')[1]).map(pair => 'chains ' + pair.split('|').map(chain => chain || '(blank)').join(' and '));
    const within = pairs.filter(pair => pair.split('|')[0] === pair.split('|')[1]).map(pair => 'chain ' + (pair.split('|')[0] || '(blank)'));
    return [between.length ? 'between ' + between.join(' and ') : '', within.length ? 'within ' + within.join(' and ') : ''].filter(Boolean).join(' and ');
  }

  /* Whether the words beside the lines say histidine was counted as charged: when the box is ticked,
     or when any drawn salt bridge has a histidine's ND1 or NE2 at an end — a line drawn under that
     rule, from a scene or before the box was cleared, is a charged histidine whatever the box says now. */
  function polarHistidineStated(records) {
    if (polarHistidineCharged()) return true;
    return records.some(record => record.interaction === 'salt' && record.points.some(point => {
      if (!polarHistidineCations.includes(point.atom)) return false;
      const atom = resolvePoint(point);
      return Boolean(atom) && String(atom.resn || '').toUpperCase() === 'HIS';
    }));
  }

  /* The methods text's sentence (28): the definitions behind the lines, once any is drawn. */
  function polarMethodsSentence(shownIds) {
    const records = measurementRecords.filter(record => record.interaction && measurementDrawnIn(record, shownIds));
    if (!records.length) return '';
    const histidine = polarHistidineStated(records) ? 'histidine ND1 and NE2 counted as charged' : 'histidine treated as neutral';
    /* Metal coordination (2.54.0) has a sentence of its own when any is drawn, with every cutoff. */
    const metal = records.some(record => record.interaction === 'metal') ? ' Metal coordination was assigned between a metal atom (Mg, Mn, Fe, Co, Ni, Cu, Zn, Ca, Na, K, Cd, Hg, Sr, Ba, Li, or any other metal present as a single-atom ion) and an N, O or S of a different residue at 1.5 Å to an element-specific cutoff set about 0.5 Å above usual metal–donor bond lengths: ' + Object.entries(polarMetalCutoffs).map(([element, cutoff]) => element.charAt(0) + element.slice(1).toLowerCase() + ' ' + cutoff.toFixed(1)).join(', ') + ' Å, ' + polarMetalOtherCutoff.toFixed(1) + ' Å for other metals; a metal\'s bonds within its own residue (a haem iron to its pyrrole N) were not counted.' : '';
    if (records.every(record => record.interaction === 'metal')) return metal.trim().replace('was assigned', 'was identified from heavy-atom geometry ' + polarChainPairsText(records) + ',');
    return 'Hydrogen bonds and salt bridges were identified from heavy-atom geometry (no hydrogens were placed) ' + polarChainPairsText(records) + ': a hydrogen bond joined a donor and an acceptor N or O of different residues at 2.2–3.5 Å with every antecedent–donor···acceptor and donor···acceptor–antecedent angle ≥ 90°, roles being assigned by atom name for the standard amino acids, phosphoserine, phosphothreonine, phosphotyrosine and the nucleotides, by element for other residues in the polymer chain, and for ligands from each N and O atom\'s covalently bonded heavy atoms and bond lengths (an N bonded to three heavy atoms, or an N or O bonded to a metal of its own residue, taking no part; nitrile N and ether, ester, carbonyl, carboxylate, phosphate and sulphonyl O accepting only; hydroxyl O and other N both donating and accepting); a salt bridge joined a charged N (Lys NZ, Arg NE/NH1/NH2, an uncapped chain N-terminus) and a charged O (Asp OD1/OD2, Glu OE1/OE2, an uncapped C-terminus, a nucleotide or phosphorylated residue\'s phosphate, a ligand phosphate O bonded only to its P, a ligand carboxylate O) at 2.2–4.0 Å, one per residue pair (' + histidine + '; water excluded).' + metal;
  }

  /* The debug hook's view (validate.mjs, validate-experimental.mjs, the suite): the hydrogen bonds and
     salt bridges between two chains of a model — within one chain when the two are the same — as rows
     [chainA, resiA, atomA, chainB, resiB, atomB, distance], the shape tests/reference.py writes, with
     the insertion codes, the by-element flag and the donors of those beside them; and apart, the metal
     coordination (2.54.0) in the same row shape with the two residue names after it. Water out unless
     `options.water` (the curated metal sites of 1ATP and 1CA2 include waters), histidine as the option
     says unless `histidineCharged` is given. */
  function debugPolarInteractions(entryId, chainA, chainB, histidineCharged = null, options = {}) {
    const entry = debugEntry(entryId); if (!entry) return null;
    const charged = histidineCharged === null ? polarHistidineCharged() : histidineCharged;
    const context = options && options.water ? polarContext(entry.atoms, { histidineCharged: charged, water: true }) : polarModel(entry, charged);
    const side = chain => context.all.filter(atom => (atom.chain || '') === (chain || ''));
    const atomsA = side(chainA); const atomsB = (chainA || '') === (chainB || '') ? atomsA : side(chainB);
    const all = polarInteractions(atomsA, atomsB, { context });
    const list = all.filter(item => item.type !== 'metal');
    const row = item => [item.a.chain || '', item.a.resi, item.a.atom || '', item.b.chain || '', item.b.resi, item.b.atom || '', item.distance];
    return {
      hbonds: list.filter(item => item.type === 'hbond').map(row), salt_bridges: list.filter(item => item.type === 'salt').map(row),
      icodes: list.map(item => [insertionCodeOf(item.a), insertionCodeOf(item.b)]), byElement: list.filter(item => item.byElement).length,
      donors: list.map(item => (item.donor === item.a ? 'a' : item.donor === item.b ? 'b' : 'either')),
      metal: all.filter(item => item.type === 'metal').map(item => [...row(item), item.a.resn || '', item.b.resn || ''])
    };
  }

  root.querySelector('#gpv-interface-polar-csv').addEventListener('click', downloadInteractionsCsv);
  root.querySelector('#gpv-interface-histidine').addEventListener('change', polarHistidineChanged);
