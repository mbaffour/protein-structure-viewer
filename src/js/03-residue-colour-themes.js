  /* ---------- Residue colour themes ---------- */

  const residueModes = ['charge', 'hydrophobicity', 'restype', 'amino', 'ss'];
  const kyteDoolittle = { I: 4.5, V: 4.2, L: 3.8, F: 2.8, C: 2.5, M: 1.9, A: 1.8, G: -0.4, T: -0.7, S: -0.8, W: -0.9, Y: -1.3, P: -1.6, H: -3.2, E: -3.5, Q: -3.5, D: -3.5, N: -3.5, K: -3.9, R: -4.5 };
  const residueTypeOf = { A: 'aliphatic', V: 'aliphatic', L: 'aliphatic', I: 'aliphatic', M: 'aliphatic', F: 'aromatic', W: 'aromatic', Y: 'aromatic', S: 'polar', T: 'polar', N: 'polar', Q: 'polar', K: 'positive', R: 'positive', H: 'positive', D: 'negative', E: 'negative', G: 'special', P: 'special', C: 'special' };
  const residueTypeColors = { aliphatic: ['#f59e0b', 'Hydrophobic (A V L I M)'], aromatic: ['#a855f7', 'Aromatic (F W Y)'], polar: ['#22c55e', 'Polar (S T N Q)'], positive: ['#3b82f6', 'Positive (K R H)'], negative: ['#ef4444', 'Negative (D E)'], special: ['#94a3b8', 'Gly · Pro · Cys'], nucleic: ['#0ea5e9', 'Nucleotide'], other: ['#d1d5db', 'Other'] };
  const chargeColors = { positive: ['#2563eb', 'Positive (Lys, Arg)'], partial: ['#7dd3fc', 'His (partial +)'], negative: ['#dc2626', 'Negative (Asp, Glu, nucleotide)'], neutral: ['#d1d5db', 'Neutral'] };
  /* RasMol amino-acid colours. */
  const aminoColors = { A: '#c8c8c8', R: '#145aff', N: '#00dcdc', D: '#e60a0a', C: '#e6e600', Q: '#00dcdc', E: '#e60a0a', G: '#ebebeb', H: '#8282d2', I: '#0f820f', L: '#0f820f', K: '#145aff', M: '#e6e600', F: '#3232aa', P: '#dc9682', S: '#fa9600', T: '#fa9600', W: '#b45ab4', Y: '#3232aa', V: '#0f820f' };
  const ssColors = { h: ['#d946ef', 'Helix'], s: ['#facc15', 'Strand'], c: ['#9ca3af', 'Coil / loop'] };

  function hydrophobicityColor(value) {
    const t = Math.max(-1, Math.min(1, value / 4.5));
    const mix = (a, b, k) => a.map((channel, index) => Math.round(channel + (b[index] - channel) * k));
    const rgb = t < 0 ? mix([241, 245, 249], [37, 99, 235], -t) : mix([241, 245, 249], [234, 88, 12], t);
    return '#' + rgb.map(channel => channel.toString(16).padStart(2, '0')).join('');
  }

  function isNucleotide(atom) {
    /* A modified nucleotide (PSU, 5MC …) counts as its parent, so an RNA chain with one is still "nt". */
    const name = String(atom.resn || '').toUpperCase().trim(); const code = modifiedResidueParents[name] || name;
    return !aminoAcids[code] && Boolean(nucleotides[code]);
  }

  function residueColor(mode, atom) {
    const letter = residueLetter(atom.resn);
    if (mode === 'charge') {
      const key = isNucleotide(atom) ? 'negative' : letter === 'K' || letter === 'R' ? 'positive' : letter === 'H' ? 'partial' : letter === 'D' || letter === 'E' ? 'negative' : 'neutral';
      return chargeColors[key][0];
    }
    if (mode === 'hydrophobicity') return letter in kyteDoolittle ? hydrophobicityColor(kyteDoolittle[letter]) : '#d1d5db';
    if (mode === 'restype') return residueTypeColors[isNucleotide(atom) ? 'nucleic' : residueTypeOf[letter] || 'other'][0];
    if (mode === 'amino') return aminoColors[letter] || '#d1d5db';
    if (mode === 'ss') return (ssColors[atom.ss] || ssColors.c)[0];
    return '#d1d5db';
  }

  /* Sequence spectrum: each chain runs from blue at its N-terminus to red at its C-terminus, by the
     residue's place in the chain — the cells of the sequence strip, so the view and the strip are
     painted from one table. 3Dmol has no colour scheme called "spectrum"; asked for one it drew the
     model grey and warned once per atom. */
  function spectrumRampColor(t) {
    const hue = 240 * (1 - Math.max(0, Math.min(1, t))); const saturation = 0.85; const lightness = 0.5;
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation; const x = chroma * (1 - Math.abs((hue / 60) % 2 - 1)); const m = lightness - chroma / 2;
    const [r, g, b] = hue < 60 ? [chroma, x, 0] : hue < 120 ? [x, chroma, 0] : hue < 180 ? [0, chroma, x] : [0, x, chroma];
    return '#' + [r, g, b].map(channel => Math.round((channel + m) * 255).toString(16).padStart(2, '0')).join('');
  }

  function spectrumColor(entry, atom) {
    if (!entry.spectrumCache || entry.spectrumCache.atoms !== entry.atoms) {
      const map = new Map();
      residueRows(entry).forEach(row => row.residues.forEach((residue, index) => map.set(row.chain + '|' + residue.resi + '|' + insertionCodeOf(residue), spectrumRampColor(row.residues.length > 1 ? index / (row.residues.length - 1) : 0.5))));
      entry.spectrumCache = { atoms: entry.atoms, map };
    }
    return entry.spectrumCache.map.get((atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom)) || entry.color;
  }

  const residueLegends = {
    charge: () => ({ title: 'Charge', items: Object.values(chargeColors).map(([color, label]) => [color, label]) }),
    hydrophobicity: () => ({ title: 'Kyte–Doolittle', items: [[hydrophobicityColor(-4.5), '−4.5 hydrophilic'], [hydrophobicityColor(-2), '−2'], [hydrophobicityColor(0), '0'], [hydrophobicityColor(2), '+2'], [hydrophobicityColor(4.5), '+4.5 hydrophobic']] }),
    restype: () => ({ title: 'Residue type', items: Object.values(residueTypeColors).slice(0, 7).map(([color, label]) => [color, label]) }),
    amino: kind => kind === 'screen' ? { title: 'Amino acid', items: Object.entries(aminoColors).map(([letter, color]) => [color, letter]) } : null,
    ss: () => ({ title: 'Secondary structure', items: Object.values(ssColors).map(([color, label]) => [color, label]) })
  };

  /* Residue colours by three-letter code for every theme, so the report can colour
     without carrying the scoring tables. */
  function residueThemeTables() {
    const names = [...Object.keys(aminoAcids), ...Object.keys(nucleotides)];
    const table = mode => Object.fromEntries(names.map(name => [name, residueColor(mode, { resn: name })]));
    return { charge: table('charge'), hydrophobicity: table('hydrophobicity'), restype: table('restype'), amino: table('amino'), ss: Object.fromEntries(Object.entries(ssColors).map(([key, [color]]) => [key, color])), fallback: '#d1d5db' };
  }

  /* The colour part of a style — shared by the representation and the surface. */
  function mixHex(color, target, amount) {
    const parse = value => { const m = /^#([0-9a-f]{6})$/i.exec(String(value || '').trim()); return m ? [0, 2, 4].map(o => parseInt(m[1].slice(o, o + 2), 16)) : null; };
    const a = parse(color); const b = parse(target);
    if (!a || !b) return color;
    return '#' + a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount).toString(16).padStart(2, '0')).join('');
  }

  /* Faded chains keep their colour scheme but are blended most of the way into the paper,
     which spotlights one subunit without the per-model opacity limits of cartoon rendering. */
  /* Fading pushes colour towards the paper: per chain, to spotlight the rest of a model, or for a
     whole model, so one model of a superposition reads as the subject and the others as context. */
  function fadeOptions(entry, options) {
    const faded = entry.fadedChains || [];
    if (!faded.length && !entry.faded) return options;
    const background = backgroundSpec(); const paper = background.alpha === 0 ? '#ffffff' : background.color;
    const colorOf = options.colorfunc ? options.colorfunc : options.color ? () => options.color : null;
    if (!colorOf) return options;
    if (entry.faded) return { colorfunc: atom => mixHex(colorOf(atom), paper, 0.72) };
    return { colorfunc: atom => faded.includes(atom.chain || '') ? mixHex(colorOf(atom), paper, 0.72) : colorOf(atom) };
  }

  function colorOptions(entry) {
    return fadeOptions(entry, paintOptions(entry, baseColorOptions(entry)));
  }

  /* Colour residues (2.53.0): a selection whose action is 'paint' draws its residues in its own colour
     over whatever the colour scheme gives them — a colour override in this layer, not a style added
     on top, so the cartoon, sticks, spheres, lines and the surface, the export viewer, comparison
     panels, built and composite figures all take it from the one function they take colour from. A
     fade still tints it (fadeOptions wraps this), and a hidden chain or Hide pLDDT below still hides
     it (those clear the style afterwards). The lookup matches exactly what selectionSpec selects: no
     chain is every chain, a record without codes every insertion code at its number, one with codes
     those residues alone; where two records overlap the later one wins. It is built once per call —
     one Map for the model, as the entity map is — so a restyle asks a Map per atom, not every record. */
  function paintLookup(entry) {
    return selectionLookup(entry, 'paint');
  }
  /* The same lookup for any action: the record's colour for a residue it takes in, the later record winning. */
  function selectionLookup(entry, action) {
    const records = selectionRecords.filter(record => record.action === action && record.entryId === entry.id && record.residues.length);
    if (!records.length) return null;
    const map = new Map();
    records.forEach((record, order) => {
      const chain = record.chain || '*'; const codes = Array.isArray(record.icodes) ? record.icodes : null;
      const hit = [order, record.color];
      record.residues.forEach((resi, index) => map.set(codes ? chain + '|' + resi + '|' + (codes[index] || '') : chain + '|' + resi, hit));
    });
    return atom => {
      const chain = atom.chain || ''; const resi = atom.resi; const code = insertionCodeOf(atom);
      let best = map.get(chain + '|' + resi);
      const consider = key => { const hit = map.get(key); if (hit && (!best || hit[0] > best[0])) best = hit; };
      consider('*|' + resi); consider(chain + '|' + resi + '|' + code); consider('*|' + resi + '|' + code);
      return best ? best[1] : undefined;
    };
  }
  /* An element-coloured atom's own colour, for the atoms a painted model leaves alone: 3Dmol's number,
     not a hex string, so a fade (mixHex) leaves it as element colouring always has. */
  const elementColorOf = atom => $3Dmol.getColorFromStyle(atom, { colorscheme: 'default' }).getHex();
  function paintOptions(entry, options, paint = paintLookup(entry)) {
    if (!paint) return options;
    const { colorfunc, color, colorscheme, ...rest } = options;
    const colorOf = colorfunc || (color !== undefined ? () => color : colorscheme ? elementColorOf : null);
    if (!colorOf) return options;
    return { ...rest, colorfunc: atom => paint(atom) || colorOf(atom) };
  }

  function baseColorOptions(entry) {
    const mode = root.querySelector('#gpv-color-mode').value;
    if (mode === 'chain') return { colorfunc: atom => chainColor(atom.chain) };
    /* The entity of each chain, numbered across the shown models (08), worked out once here, not per atom. */
    if (mode === 'entity') { const indexes = entityChainIndexes(entry); return { colorfunc: atom => entityColorAt(indexes, atom) }; }
    /* Only a model that carries confidence scores goes on the pLDDT scale. An experimental structure
       has crystallographic B-factors in that column; painting them as pLDDT shows a crystal structure
       as "very low confidence". The sequence strip already falls back to the model colour here. */
    if (mode === 'plddt') return entry.scores.length ? { colorfunc: atom => plddtColor(Number(atom.b || 0)) } : { color: entry.color };
    if (mode === 'deviation') return { colorfunc: atom => deviationColor(entry, atom) };
    if (mode === 'fromresidue') return { colorfunc: distanceFromResidueColorFunc(entry) };
    if (mode === 'agreement') return { colorfunc: atom => agreementColor(entry, atom) };
    if (mode === 'domain') return { colorfunc: atom => domainColor(entry, atom) };
    if (mode === 'annotated') return { colorfunc: atom => annotatedColor(entry, atom) };
    if (mode === 'data') return { colorfunc: atom => dataColor(entry, atom) };
    if (residueModes.includes(mode)) return { colorfunc: atom => residueColor(mode, atom) };
    if (mode === 'spectrum') return { colorfunc: atom => spectrumColor(entry, atom) };
    if (mode === 'element') return { colorscheme: 'default' };
    return { color: entry.color };
  }

  function styleFor(entry) {
    const representation = root.querySelector('#gpv-style').value;
    const options = { ...colorOptions(entry) };
    if (representation === 'line') options.linewidth = 2;
    /* A faded model is also drawn thinner, so an overlay of five predictions reads as one subject
       against context rather than as a tangle of equals. */
    if (entry.faded) {
      if (representation === 'cartoon') { options.thickness = 0.15; options.arrows = false; }
      if (representation === 'line') options.linewidth = 1;
      if (representation === 'stick') options.radius = 0.08;
      if (representation === 'sphere') options.scale = 0.3;
    }
    const style = {};
    style[representation] = options;
    return style;
  }

  function hideBelow() {
    return Number(root.querySelector('#gpv-hide-below').value) || 0;
  }

  /* One place that styles a model the way the viewer shows it, so panels and
     exports agree with the main view: colour scheme, the low-confidence cut,
     hetero groups, and the optional surface. Returns a promise that resolves when
     any surface has been built, so exports can wait for it. */
  const surfaceAtomLimit = 40000;
  let surfaceWarned = false;
  function applyModelStyle(model, entry, host = null) {
    const base = styleFor(entry);
    /* While a Focus is on (04d), the focused model's cartoon is see-through, so the site's sticks and
       lines are not hidden by the helix in front of them. One opacity for the whole model: 3Dmol draws
       a cartoon's transparency per chain, so a mixed one would be ambiguous. */
    if (base.cartoon && focusSeeThrough(entry)) base.cartoon.opacity = focusCartoonOpacity;
    model.setStyle({}, base);
    const threshold = hideBelow();
    if (threshold && entry.scores.length) model.setStyle({ predicate: atom => Number(atom.b) < threshold }, {});
    /* Hetero groups are invisible in cartoon mode unless styled on their own.
       Water is never drawn. */
    const hetero = root.querySelector('#gpv-hetero').value;
    /* A ligand or ion coloured by a Colour residues row (the card's Colour, a row on its chain) is drawn
       in that colour; every other hetero atom keeps its element colour. Without this the hetero style
       below, set after the painted base style, put the element colours back and a coloured haem
       looked exactly as before. */
    const heteroColour = heteroColourOptions(entry);
    const heteroStyle = hetero === 'hide' ? {} : hetero === 'sphere' ? { sphere: { scale: 0.35, ...heteroColour } } : { stick: { radius: 0.25, ...heteroColour }, sphere: { scale: 0.28, ...heteroColour } };
    model.setStyle({ hetflag: true }, heteroStyle);
    model.setStyle({ resn: waterNames }, {});
    if (entry.hiddenChains && entry.hiddenChains.length) model.setStyle({ chain: entry.hiddenChains }, {});
    /* Compared positions (Annotate → Compare this position) get side-chain sticks added on top of
       whatever the model is drawn as, so the position under discussion is visible in the main view,
       every panel and every export at once. A hidden chain stays hidden. */
    if (spotlightResidues.length && root.querySelector('#gpv-position-sticks').checked) {
      spotlightResidues.forEach(spot => {
        if (spot.chain && (entry.hiddenChains || []).includes(spot.chain)) return;
        const selection = spot.chain ? { chain: spot.chain, resi: spot.resi } : { resi: spot.resi };
        /* Always by code, blank included: comparing plain 57 must not draw sticks on 57A and 57B. */
        selection.predicate = atom => insertionCodeOf(atom) === insertionCodeOf(spot);
        model.setStyle(selection, { stick: { radius: 0.22, colorscheme: 'default' } }, true);
      });
    }
    /* The residues a drawn hydrogen bond or salt bridge joins, as sticks too (29). */
    polarStyleSticks(model, entry);
    /* The focused site's side chains (04d), after the sticks above and before Highlight and Hide rows,
       so a highlight recolours them and a Hide row clears them, as it does any other sticks. */
    focusStyleSticks(model, entry);
    /* Highlight sticks and Hide ranges (2.53.0), here so that every viewer a model is styled in — the
       main view, the export viewer, comparison and per-model panels, built and composite figures, the
       views ZIP — draws them, not the main view alone. */
    applySelections(model, entry);
    const hidden = selectionLookup(entry, 'hide');
    const surface = root.querySelector('#gpv-surface').value;
    if (surface === 'none' || !host || typeof host.addSurface !== 'function') return Promise.resolve();
    if (entry.atoms.length > surfaceAtomLimit) {
      if (!surfaceWarned) { surfaceWarned = true; announce(displayName(entry) + ' has too many atoms for a surface (limit ' + surfaceAtomLimit.toLocaleString() + ')', 'error'); }
      return Promise.resolve();
    }
    const hiddenChains = entry.hiddenChains || [];
    const selection = { model, hetflag: false, predicate: atom => !isWater(atom) && !hiddenChains.includes(atom.chain || '') && !(threshold && entry.scores.length && Number(atom.b) < threshold) && !(hidden && hidden(atom)) };
    const style = { ...colorOptions(entry), opacity: surface === 'translucent' ? 0.6 : 1 };
    try {
      return Promise.resolve(host.addSurface($3Dmol.SurfaceType.MS, style, selection)).then(() => { if (typeof host.render === 'function') host.render(); }).catch(() => {});
    } catch (error) {
      return Promise.resolve();
    }
  }
  /* Element colours, with a Colour residues row's colour on the hetero atoms it takes in. */
  function heteroColourOptions(entry) {
    const paint = paintLookup(entry);
    return paint ? { colorfunc: atom => paint(atom) || elementColorOf(atom) } : { colorscheme: 'default' };
  }
  const waterNames = ['HOH', 'WAT', 'DOD', 'H2O', 'TIP', 'SOL'];
  const isWater = atom => waterNames.includes(String(atom.resn || '').toUpperCase());

  const residueTag = atom => (atom.chain || '') + '|' + atom.resi;
  /* The tag with the insertion code, where one residue is looked up as itself — an alignment pair, a
     deviation, a compared position — so 100, 100A and 100B are three. A residue without a code has the
     same tag as before. Domains and PAE tokens, which are number ranges, keep residueTag. */
  const residueCodeTag = atom => residueTag(atom) + (insertionCodeOf(atom) ? '|' + insertionCodeOf(atom) : '');
  const deviationBands = [[1, '#2563eb', '<1 Å'], [2, '#22c55e', '1–2 Å'], [4, '#eab308', '2–4 Å'], [8, '#f97316', '4–8 Å'], [Infinity, '#dc2626', '≥8 Å']];
  function deviationColor(entry, atom) {
    const value = entry.deviations ? entry.deviations.get(residueCodeTag(atom)) : undefined;
    if (value === undefined) return '#9ca3af';
    return deviationBands.find(([limit]) => value < limit)[1];
  }

  /* Whether Download one panel per model has models to draw, by the rule it draws by (34): the shown
     models when there are two, otherwise the active model's whole collection. Enabled whenever two
     models were loaded, it refused a fetched entry and a local file with one of them hidden. */
  function modelPanelsAvailable() {
    if (displayedEntries().filter(entry => entry.model).length >= 2) return true;
    const active = activeEntry();
    return Boolean(active) && structures.filter(entry => entry.collection === active.collection).length >= 2;
  }

  function updateStatus(message = 'Ready') {
    if (!root.querySelector('[data-gpv-panel="publish"]').hidden) { setTimeout(renderPublicationChecks, 0); setTimeout(renderCompositeControls, 0); }
    const visible = displayedEntries();
    /* Models loaded but none of them shown (Hide all, or every switch off): an empty stage that does not
       say why looks like a failed load. */
    const allHidden = structures.length > 0 && !structures.some(entry => entry.visible);
    if (allHidden && message === 'Ready') message = 'All models are hidden · Show all brings them back';
    let hiddenHint = root.querySelector('#gpv-stage-hidden');
    if (!hiddenHint && allHidden) {
      hiddenHint = document.createElement('div'); hiddenHint.className = 'gpv-stage-empty'; hiddenHint.id = 'gpv-stage-hidden';
      const title = document.createElement('strong'); title.textContent = 'All models are hidden';
      const show = document.createElement('button'); show.className = 'btn'; show.type = 'button'; show.textContent = 'Show all';
      show.addEventListener('click', () => root.querySelector('#gpv-show-all').click());
      hiddenHint.append(title, show); root.querySelector('#gpv-stage-empty').after(hiddenHint);
    }
    if (hiddenHint) hiddenHint.hidden = !allHidden;
    root.querySelector('#gpv-count').textContent = visible.length + ' displayed / ' + structures.length + ' loaded' + modelOrderNote();
    followSelectionModel();
    const scores = visible.flatMap(entry => entry.scores);
    const score = mean(scores);
    root.querySelector('#gpv-confidence').textContent = score === null ? 'Mean pLDDT —' : 'Mean pLDDT ' + score.toFixed(1);
    root.querySelector('#gpv-state').textContent = message;
    root.querySelector('#gpv-empty').hidden = structures.length > 0;
    root.querySelector('#gpv-stage-empty').hidden = structures.length > 0;
    root.querySelector('#gpv-drop').classList.toggle('is-compact', structures.length > 0);
    root.querySelector('#gpv-report').disabled = structures.length === 0;
    root.querySelector('#gpv-share-link').disabled = !structures.some(entry => entry.fetchId);
    root.querySelector('#gpv-fasta').disabled = structures.length === 0;
    root.querySelector('#gpv-copy-image').disabled = structures.length === 0;
    root.querySelector('#gpv-add-domain').disabled = !activeEntry();
    updatePositionCompare();
    root.querySelector('#gpv-figure-legend').disabled = structures.length === 0;
    root.querySelector('#gpv-methods-text').disabled = structures.length === 0;
    const scored = structures.some(entry => entry.visible && entry.scores.length);
    root.querySelector('#gpv-profile-svg').disabled = !scored;
    root.querySelector('#gpv-profile-png').disabled = !scored;
    root.querySelector('#gpv-image').disabled = structures.length === 0; root.querySelector('#gpv-model-panels').disabled = !modelPanelsAvailable();
    root.querySelector('#gpv-rmsd-matrix-run').disabled = visible.filter(entry => entry.visible).length < 2;
    root.querySelector('#gpv-svg').disabled = structures.length === 0;
    if (typeof renderImageButton === 'function') renderImageButton();
    root.querySelector('#gpv-video').disabled = structures.length === 0;
    root.querySelector('#gpv-save-scene').disabled = structures.length === 0; root.querySelector('#gpv-save-session').disabled = structures.length === 0;
    root.querySelector('#gpv-save-view').disabled = structures.length === 0;
    root.querySelector('#gpv-contact-sheet').disabled = !savedViews.some(view => view.inFigure !== false);
    root.querySelector('#gpv-builder-svg').disabled = !savedViews.some(view => view.inFigure !== false);
    root.querySelector('#gpv-views-zip').disabled = savedViews.length === 0;
    root.querySelector('#gpv-near-run').disabled = structures.length === 0;
    root.querySelector('#gpv-motif-run').disabled = structures.length === 0;
    root.querySelector('#gpv-data-apply').disabled = structures.length === 0;
    scheduleSessionSave();
    dropStaleRmsdMatrix();
    followPositionNames();
    root.querySelector('#gpv-captions').disabled = savedViews.length === 0;
    ['#gpv-domain-labels', '#gpv-pae-domain-labels', '#gpv-architecture-png', '#gpv-architecture-svg'].forEach(selector => { root.querySelector(selector).disabled = structures.length === 0; });
    updateReportEstimate();
    ['#gpv-current', '#gpv-reference', '#gpv-selection-model', '#gpv-left-model', '#gpv-previous', '#gpv-next', '#gpv-add-selection', '#gpv-box-select', '#gpv-annotate', '#gpv-add-screen-text', '#gpv-interface-model', '#gpv-interface-run'].forEach(selector => {
      root.querySelector(selector).disabled = structures.length === 0;
    });
    /* Nothing to click with nothing loaded, as for Start drawing; a mode already on can still be turned off. */
    root.querySelector('#gpv-measure').disabled = structures.length === 0 && !measurementActive;
    /* Align needs a second shown model to superpose; Restore needs something superposed to put back;
       Cycle needs a shown model. Each used to stay enabled and answer with a misleading status. */
    root.querySelector('#gpv-align').disabled = structures.filter(entry => entry.visible).length < 2 || fitRegionBlocked();
    root.querySelector('#gpv-restore').disabled = !structures.some(entry => entry.superposed);
    root.querySelector('#gpv-cycle').disabled = !structures.some(entry => entry.visible) && !cycleTimer;
    const comparing = root.querySelector('#gpv-side-by-side').checked && comparePanels.length > 0 && structures.length > 0;
    renderAddPanelButton();
    root.querySelector('#gpv-clear-panels').disabled = comparePanels.length === 0;
    root.querySelector('#gpv-compare-image').disabled = !comparing;
    root.querySelector('#gpv-compare-svg').disabled = !comparing;
    /* Across the panels: three models in three panels is "3 displayed", not the primary's 1. */
    if (comparing) root.querySelector('#gpv-count').textContent = new Set([...visible.map(entry => entry.id), ...comparePanels.map(panel => panel.entryId).filter(id => entryById(id))]).size + ' displayed / ' + structures.length + ' loaded · ' + (comparePanels.length + 1) + ' panels' + modelOrderNote();
    /* The buttons set above (the contact sheet, the views ZIP, the comparison) come after
       renderImageButton's hold, so an export in flight holds them again here (40). */
    holdExportButtons();
  }

  function materializeEntry(entry) {
    if (entry.model) return entry.model;
    const model = viewer.addModel(entry.text, entry.format);
    const atoms = model.selectedAtoms({});
    if (!atoms.length) {
      viewer.removeModel(model);
      throw new Error('No atoms could be read from ' + entry.name);
    }
    /* mmCIF insertion codes and modified residues bonded into their chain (03b), before anything —
       the chain colours, the pLDDT read below, the strip — looks at the atoms. */
    prepareStructureAtoms(entry, atoms);
    entry.model = model;
    entry.atoms = atoms;
    seedChainColors(atoms);
    /* Experimental structures carry crystallographic B-factors, not pLDDT, in the same
       column; do not report them as confidence. */
    entry.experimentalMethod = entry.experimentalMethod ?? experimentalMethod(entry.text);
    /* A header-less PDB is read as a prediction (ColabFold and AlphaFold write none), but only one with
       a polymer: a file of ligands and ions has no pLDDT, and its calcium ion, named CA, is not a Cα. */
    const polymer = atoms.some(atom => !atom.hetflag && (atom.atom === 'CA' || atom.atom === "C1'"));
    if (!entry.scores.length && entry.collection !== 'RCSB PDB' && !entry.experimentalMethod && polymer) entry.scores = modelScores(model);
    entry.originalAtoms = atoms.map(atom => ({ x: atom.x, y: atom.y, z: atom.z }));
    return model;
  }

  function releaseHiddenModels(shown) {
    if (structures.length < 40 || root.querySelector('#gpv-view-mode').value !== 'single' || alignmentResults.length) return;
    const protectedIds = new Set([
      ...labelRecords.map(record => record.entryId),
      ...selectionRecords.map(record => record.entryId),
      ...measurementRecords.flatMap(record => record.points.map(point => point.entryId))
    ]);
    structures.forEach(entry => {
      if (!entry.model || shown.has(entry) || protectedIds.has(entry.id)) return;
      viewer.removeModel(entry.model);
      entry.model = null;
      entry.atoms = [];
      entry.originalAtoms = [];
      /* What was worked out from the atoms goes with them: the interaction search's copy of every heavy
         atom (29a), the entity groups (08) and the confidence atoms (01) are built again if it returns. */
      polarForget(entry); entry.entityCache = null; entry.confidenceAtomCache = null;
    });
  }

  function applyStyle() {
    /* Every model is styled below with the interaction sticks as the records are now (29): the
       signature is brought up to date first, so the overlays rebuilt at the end do not find it stale
       and style every model a second time from inside this one. */
    polarSticksStale();
    applyStyle.depth = (applyStyle.depth || 0) + 1;
    try { applyStyleNow(); } finally { applyStyle.depth -= 1; }
  }

  function applyStyleNow() {
    if (typeof viewer.removeAllSurfaces === 'function') viewer.removeAllSurfaces();
    let shown = new Set(displayedEntries());
    const broken = [];
    structures.forEach(entry => {
      if (shown.has(entry) && !entry.model) {
        try { materializeEntry(entry); }
        catch (error) { entry.visible = false; shown.delete(entry); broken.push(error.message); }
      }
      if (!entry.model) return;
      entry.model.setStyle({}, {});
      if (shown.has(entry)) applyModelStyle(entry.model, entry, viewer);
    });
    if (broken.length) {
      shown = new Set(displayedEntries());
      showImportErrors(broken);
    }
    releaseHiddenModels(shown);
    /* Colour by distance (03a) is drawn now for the residue selected now. */
    distanceColourStyled();
    renderScreenLegend();
    renderSequenceSoon();
    renderComposition();
    /* The Ligands picker follows the current model (04d). */
    renderFocusControls();
    rebuildOverlays(false);
    renderComparePanels();
    /* A measurement row says when what it measures is not drawn (04). */
    markUndrawnMeasurements();
    viewer.render();
    if (!root.querySelector('[data-gpv-panel="confidence"]').hidden) renderConfidence();
    updateStatus();
  }

  function syncModelControls() {
    if (!structures.length) activeId = null;
    if (structures.length && !structures.some(entry => entry.id === activeId)) activeId = structures[0].id;
    ['#gpv-current', '#gpv-reference', '#gpv-selection-model', '#gpv-left-model', '#gpv-interface-model'].forEach(selector => {
      const select = root.querySelector(selector);
      const previous = selector === '#gpv-current' ? activeId : (select.value || (selector === '#gpv-left-model' ? activeId : ''));
      select.replaceChildren();
      structures.forEach(entry => {
        const option = document.createElement('option');
        option.value = String(entry.id);
        /* A name that already carries its source (from an older scene or session) is not prefixed twice. */
        /* An ensemble's model is named after its collection already ("2k39.pdb · model 3", 03b). */
        option.textContent = (entry.collection && !displayName(entry).startsWith(entry.collection + ' › ') && !displayName(entry).startsWith(entry.collection + ' · ') ? entry.collection + ' › ' : '') + displayName(entry);
        select.append(option);
      });
      if (structures.some(entry => String(entry.id) === String(previous))) select.value = String(previous);
    });
    followSelectionModel();
    renderPanelControls();
    const sourceFilter = root.querySelector('#gpv-source-filter');
    const previousSource = sourceFilter.value || 'all';
    sourceFilter.replaceChildren(new Option('All loaded sources', 'all'));
    [...new Set(structures.map(entry => entry.collection).filter(Boolean))].forEach(collection => sourceFilter.append(new Option(collection, collection)));
    sourceFilter.value = [...sourceFilter.options].some(option => option.value === previousSource) ? previousSource : 'all';
    if (!root.querySelector('[data-gpv-panel="confidence"]').hidden) renderConfidence();
  }

  /* Annotate → Selections adds its rows to the model the user is looking at. The select follows the
     current model whenever that changes (the Current model select, ← →, Previous/Next, a row of the
     list, a scene) and the model of a residue picked in the viewer or the strip when that is another
     model; a model chosen in the select by hand is kept until one of those two changes again. Before
     2.54.0 it kept whatever it first held, so a range added while viewing the second model coloured the
     first one, hidden, and the status said it had been coloured. Called from syncModelControls and
     updateStatus, which every way of changing the current model reaches, and from selectResidue. What
     it last followed is kept on the function: updateStatus can run before this part's declarations. */
  function followSelectionModel(pickedId = null) {
    const selectionModelSeen = followSelectionModel.seen || (followSelectionModel.seen = { active: null, picked: null });
    let target = null;
    if (activeId !== selectionModelSeen.active) { selectionModelSeen.active = activeId; target = activeId; }
    if (pickedId !== null && pickedId !== selectionModelSeen.picked) { selectionModelSeen.picked = pickedId; target = pickedId; }
    const select = root.querySelector('#gpv-selection-model');
    if (target !== null && select && [...select.options].some(option => option.value === String(target))) select.value = String(target);
  }

  /* Whether a model is drawn anywhere on the page: the main view or a panel of the multi-view. */
  function entryOnScreen(entry) {
    if (!entry) return false;
    if (displayedEntries().includes(entry)) return true;
    return root.querySelector('#gpv-side-by-side').checked && comparePanels.some(panel => panel.entryId === entry.id);
  }

  function filteredStructures() {
    const source = root.querySelector('#gpv-source-filter').value;
    const query = root.querySelector('#gpv-model-search').value.trim().toLowerCase();
    return structures.filter(entry => (source === 'all' || entry.collection === source) && (!query || (entry.name + ' ' + (entry.label || '') + ' ' + entry.sourcePath + ' ' + entry.collection).toLowerCase().includes(query)));
  }

  function renderList() {
    syncModelControls();
    const list = root.querySelector('#gpv-list');
    const kept = rememberListFocus(list);
    list.replaceChildren();
    const matching = filteredStructures();
    /* Large AlphaFold archives routinely hold hundreds of models. Building a row
       for every one of them makes each re-render visibly slow, so page them. */
    const shownRows = matching.slice(0, listLimit);
    const more = root.querySelector('#gpv-list-more');
    more.hidden = matching.length <= shownRows.length;
    root.querySelector('#gpv-list-more-label').textContent = more.hidden
      ? ''
      : 'Showing ' + shownRows.length + ' of ' + matching.length + ' models';
    shownRows.forEach(entry => {
      const row = document.createElement('div');
      row.className = 'gpv-entry' + (entry.id === activeId ? ' is-active' : '');
      row.dataset.entryId = String(entry.id); row.dataset.rowId = String(entry.id);

      const visibleLabel = document.createElement('label');
      visibleLabel.className = 'form-check form-switch';
      const visible = document.createElement('input');
      visible.className = 'form-check-input';
      visible.type = 'checkbox';
      visible.checked = entry.visible;
      visible.setAttribute('aria-label', 'Show ' + entry.name);
      visible.addEventListener('change', () => { entry.visible = visible.checked; applyStyle(); renderAlignmentResults(); renderEmphasiseButtons(); });
      visibleLabel.append(visible);

      const copy = document.createElement('span');
      copy.className = 'gpv-entry-copy';
      const name = document.createElement('span');
      name.className = 'gpv-entry-name';
      name.textContent = displayName(entry);
      const source = document.createElement('span');
      source.className = 'gpv-entry-source text-small';
      source.textContent = (entry.label ? entry.name + ' · ' : '') + (entry.collection || 'Individual files');
      copy.append(name, source);

      const rename = document.createElement('button');
      rename.className = 'btn btn-ghost';
      rename.type = 'button';
      rename.textContent = 'Rename';
      rename.setAttribute('aria-label', 'Rename ' + entry.name); rename.dataset.control = 'rename';
      rename.addEventListener('click', () => {
        const input = document.createElement('input');
        /* The field stands in for the button while it is open, so the rebuilt row gives the focus back to Rename. */
        input.className = 'form-control'; input.type = 'text'; input.maxLength = 120; input.dataset.control = 'rename';
        input.value = displayName(entry); input.placeholder = entry.name;
        input.setAttribute('aria-label', 'Display name for ' + entry.name);
        let done = false;
        const commit = () => {
          if (done) return; done = true;
          const value = input.value.trim();
          entry.label = value && value !== entry.name ? value : '';
          renderList(); applyStyle();
          updateStatus(entry.label ? 'Renamed to ' + entry.label : 'Display name reset to the file name');
        };
        input.addEventListener('keydown', event => {
          if (event.key === 'Enter') { event.preventDefault(); commit(); }
          if (event.key === 'Escape') { event.preventDefault(); done = true; renderList(); }
        });
        input.addEventListener('blur', commit);
        copy.replaceChildren(input); input.focus(); input.select();
      });

      const score = document.createElement('span');
      score.className = 'gpv-entry-score text-small';
      const average = mean(entry.scores);
      score.textContent = average === null ? (entry.model ? 'pLDDT —' : notYetRanked(entry) ? 'Not yet ranked' : 'Not viewed') : average.toFixed(1);
      if (average === null && notYetRanked(entry)) score.title = 'Not read yet, so it has no pLDDT to sort by: listed after the ranked models. Show it to read its pLDDT; the order is applied again when you choose it or load more files.';

      const color = document.createElement('input');
      color.className = 'form-control form-control-color';
      color.type = 'color';
      color.value = entry.color;
      color.setAttribute('aria-label', 'Colour for ' + displayName(entry));
      color.addEventListener('input', () => { entry.color = color.value; root.querySelector('#gpv-color-mode').value = 'structure'; applyStyle(); });

      const fadeLabel = document.createElement('label');
      fadeLabel.className = 'form-check form-switch';
      fadeLabel.title = 'Draw this model faded and thin, as context behind the others';
      const fade = document.createElement('input');
      fade.className = 'form-check-input'; fade.type = 'checkbox'; fade.checked = Boolean(entry.faded);
      fade.setAttribute('aria-label', 'Fade ' + entry.name);
      fade.addEventListener('change', () => { remember('model fade'); entry.faded = fade.checked; applyStyle(); renderSequenceSoon(); updateStatus(displayName(entry) + (fade.checked ? ' is drawn faded, as context' : ' is drawn solid again')); });
      fadeLabel.append(fade);

      const focus = document.createElement('button');
      focus.className = 'btn btn-ghost'; focus.type = 'button'; focus.textContent = 'Emphasise';
      focus.title = 'Draw this model solid and fade every other shown model';
      focus.setAttribute('aria-label', 'Emphasise ' + entry.name); focus.dataset.control = 'emphasise';
      /* Emphasis fades the other shown models; with one shown there is none to fade, and the press used
         to say it had faded them and take an undo step that changed nothing. */
      const shownCount = structures.filter(item => item.visible).length;
      if (shownCount < 2 || !entry.visible) { focus.disabled = true; focus.title = shownCount < 2 ? 'Needs two shown models' : 'Show this model to emphasise it'; }
      focus.addEventListener('click', () => {
        const shown = structures.filter(item => item.visible && item.model);
        if (shown.length < 2 || !shown.includes(entry)) { updateStatus(shown.length < 2 ? 'Only one model is shown — nothing to fade · Emphasise needs two shown models' : 'Show ' + displayName(entry) + ' first to emphasise it'); return; }
        remember('emphasis');
        const alone = entry.faded === false && shown.every(item => item === entry || item.faded);
        shown.forEach(item => { item.faded = alone ? false : item !== entry; });
        renderList(); applyStyle(); renderSequenceSoon();
        updateStatus(alone ? 'Every shown model is drawn solid again' : displayName(entry) + ' is drawn solid, the other shown models faded');
      });

      const remove = document.createElement('button');
      remove.className = 'btn btn-ghost';
      remove.type = 'button';
      remove.textContent = 'Remove'; remove.dataset.control = 'remove';
      remove.setAttribute('aria-label', 'Remove ' + displayName(entry));
      remove.addEventListener('click', () => removeModelEntry(entry));

      row.append(visibleLabel, copy, score, color, fadeLabel, focus, rename, remove);
      list.append(row);
    });
    restoreListFocus(list, kept);
    /* The alignment table names models and dims hidden ones; Show all, Hide all and Rename come here. */
    renderAlignmentResults();
  }

  /* Everything that names the model goes with it: its records, the card and the selected residue
     if they were its, the comparison that included it, and the modes when nothing is left to draw
     on. Otherwise Add or update would label a "Missing model", and the card would follow a residue
     that is no longer drawn. */
  /* Removed models whose "same source" records moved to another model of their source, by id: undo
     brings back snapshots taken before the move, and their records are moved the same way (05). */
  const rehomedModels = new Map();
  function rehomedRecord(record) {
    if (!record || record.scope !== 'source') return record;
    let id = record.entryId; const seen = new Set();
    while (!entryById(id) && rehomedModels.has(id) && !seen.has(id)) { seen.add(id); id = rehomedModels.get(id); }
    return id === record.entryId ? record : { ...record, entryId: id };
  }

  /* Named domains and per-residue data hang on the model they were made on. Scoped to the same
     source, they colour every model of its collection — until that model was removed: domainApplies
     found no owner and the domain silently stopped colouring the rest, its row still listed. Such a
     record moves to a surviving model of the same source; a record of this model alone, or of a
     source with no model left, goes with it. */
  function rehomeModelRecords(entry) {
    const successor = structures.find(item => item.collection === entry.collection) || null;
    if (successor) rehomedModels.set(entry.id, successor.id);
    const owned = record => record.scope !== 'all' && record.entryId === entry.id;
    domainRecords = domainRecords.filter(record => !owned(record) || (record.scope === 'source' && successor)).map(record => (owned(record) ? { ...record, entryId: successor.id } : record));
    domainVersion += 1; renderDomainList();
    if (residueData && owned(residueData)) {
      residueData = residueData.scope === 'source' && successor ? { ...residueData, entryId: successor.id } : null;
      renderDataState();
    }
  }

  function removeModelEntry(entry) {
    const hadAlignment = alignmentResults.length > 0;
    const wasReference = hadAlignment && Number(root.querySelector('#gpv-reference').value) === entry.id;
    dismissCanvasText();
    if (selectedResidue && selectedResidue.entryId === entry.id) clearSelectedResidue(false);
    if (entry.model) viewer.removeModel(entry.model);
    structures = structures.filter(item => item !== entry);
    if (activeId === entry.id) activeId = structures[0] ? structures[0].id : null;
    const keeps = point => point.entryId !== entry.id;
    labelRecords = labelRecords.filter(keeps);
    selectionRecords = selectionRecords.filter(keeps);
    measurementRecords = measurementRecords.filter(measurement => measurement.points.every(keeps));
    annotationRecords = annotationRecords.filter(record => record.points.every(keeps));
    /* The deviations, the agreement and the position comparison were all made with this model. The
       others stay where the superposition put them; Restore coordinates still takes them back. */
    alignmentResults = [];
    structures.forEach(item => { item.deviations = null; item.alignedPairs = null; });
    ensembleSpread = null;
    spotlightResidues = []; positionEffect = null; renderPositionEffect(); renderPositionState();
    if (focusSite && focusSite.entryId === entry.id) focusSite = null;
    if (siteResults && siteResults.entryId === entry.id) siteResults = null;
    if (nearbyResult && nearbyResult.entry === entry) { nearbyResult = null; root.querySelector('#gpv-near-copy').disabled = true; }
    /* Its interface table: the rows named chain pairs of a model that was gone, Highlight did nothing
       and the CSV wrote them with an empty model column. */
    if (interfaceResults && interfaceResults.entryId === entry.id) { interfaceResults = null; renderInterfaceResults(); root.querySelector('#gpv-interface-state').textContent = ''; }
    /* A measurement or a drawing half made on it: the next click on another model completed a record
       whose first point was the removed model — made after its model had gone. */
    const draftRequired = root.querySelector('#gpv-measure-type').value === 'angle' ? 3 : 2;
    if (measurementDraft.some(point => !keeps(point))) {
      measurementDraft = measurementDraft.filter(keeps);
      if (measurementActive) root.querySelector('#gpv-measure-state').textContent = 'Selected ' + measurementDraft.length + ' of ' + draftRequired + ' atoms.';
    }
    if (annotationDraft.some(point => !keeps(point))) {
      annotationDraft = annotationDraft.filter(keeps);
      if (annotationActive) root.querySelector('#gpv-annotation-state').textContent = annotationPrompt();
    }
    rehomeModelRecords(entry);
    if (rmsdMatrix) { rmsdMatrix = null; rmsdMatrixCleared = true; renderRmsdMatrix(); }
    /* Its comparison panels close with it. They used to be handed silently to the first model, until
       every panel showed the same one; and with no panel left the multi-view has nothing to compare. */
    const panelsClosed = comparePanels.filter(panel => panel.entryId === entry.id);
    panelsClosed.forEach(destroyPanelViewer);
    comparePanels = comparePanels.filter(panel => panel.entryId !== entry.id);
    const wasPrimary = root.querySelector('#gpv-side-by-side').checked && Number(root.querySelector('#gpv-left-model').value) === entry.id;
    if (!comparePanels.length) root.querySelector('#gpv-side-by-side').checked = false;
    if (!structures.length) {
      setBoxSelectMode(false);
      if (annotationActive) toggleAnnotating(false);
      if (measurementActive) toggleMeasurement();
    }
    renderAlignmentResults();
    renderLabelList(); renderSelectionList(); renderMeasurementList(); renderAnnotationList();
    renderList();
    applyStyle();
    const primary = root.querySelector('#gpv-side-by-side').checked ? activeEntry() : null;
    /* The alignment was made with this model: its table, deviations and agreement go with it, and the
       status says so — the colours that relied on them turn grey with nothing else to explain why. The
       other models stay where the superposition put them, which Restore coordinates puts back. */
    const aligned = !hadAlignment ? '' : wasReference
      ? ' · it was the alignment reference — alignment cleared' + (structures.some(item => item.superposed) ? '; Restore coordinates puts the others back' : '')
      : ' · alignment cleared — Align visible again to compare the others';
    announce('Removed ' + displayName(entry) + (panelsClosed.length ? ' · its panel' + (panelsClosed.length === 1 ? '' : 's') + ' closed' : '') + (wasPrimary && primary ? ' · the primary panel now shows ' + displayName(primary) : '') + aligned);
  }

  /* The model colours: the eight of the palette, then four more as distinct from them and from each
     other, so a ninth model is not drawn in the first one's violet; past twelve they are generated
     (extendedPaletteColor, 08), and a colour a model on the page already has is passed over — after a
     removal the next model took the colour of one still open. */
  const modelPalette = [...palette, '#0f766e', '#92400e', '#4338ca', '#65a30d'];
  function nextModelColor() {
    const used = new Set(structures.map(entry => entry.color));
    const own = extendedPaletteColor(modelPalette, structures.length);
    if (!used.has(own)) return own;
    for (let index = 0; ; index += 1) { const color = extendedPaletteColor(modelPalette, index); if (!used.has(color)) return color; }
  }

  function addStructure(name, text, format, sourcePath = name, collection = 'Individual files', lazy = false) {
    const entry = {
      id: nextStructureId++,
      loadIndex: nextStructureId - 2,
      name,
      collection,
      model: null,
      visible: true,
      color: nextModelColor(),
      text,
      format,
      sourcePath,
      confidence: {},
      rank: null,
      label: '',
      hiddenChains: [],
      scores: [],
      atoms: [],
      originalAtoms: []
    };
    structures.push(entry);
    if (activeId === null) activeId = entry.id;
    if (!lazy) {
      try { materializeEntry(entry); }
      catch (error) { structures = structures.filter(item => item !== entry); if (activeId === entry.id) activeId = structures[0] ? structures[0].id : null; throw error; }
    }
    if (!lazy) sha256(text).then(hash => { entry.hash = hash; });
    return entry;
  }

  function stopCycle() {
    clearInterval(cycleTimer);
    cycleTimer = 0;
    const button = root.querySelector('#gpv-cycle');
    setButtonText(button, 'Cycle models');
    const host = button.querySelector('[data-icon]');
    host.setAttribute('data-icon', 'play');
    host.replaceChildren();
    if (typeof gpvRenderIcons === 'function') gpvRenderIcons(button);
  }

  function visibleEntries() {
    return structures.filter(entry => entry.visible);
  }

  function cycleEntries() {
    return filteredStructures().filter(entry => entry.visible);
  }

  /* Picking a model — Current model, ← →, Previous/Next, cycling — shows it on its own, and says so
     when that leaves an overlay; the mode is a preference, so the change is saved like a choice made
     in the select. keepMode is for a model that arrives (a fetch): it joins the view as it is. */
  function selectModel(entry, fit = true, keepMode = false) {
    if (!entry) return;
    /* The editor and the active label belong to what was on screen; another model is something else.
       The selected residue stays selected — the panel names its model — and its marker is simply not
       drawn while that model is not shown. */
    if (entry.id !== activeId) dismissCanvasText();
    if (!entry.visible) {
      entry.visible = true;
      renderList();
    }
    activeId = entry.id;
    root.querySelector('#gpv-current').value = String(entry.id);
    /* In the synchronized multi-view the primary panel is the current model: it changes with the
       choice, where the status used to say "Showing" a model no panel showed. The View mode is not
       the multi-view's, so it is left alone. */
    const comparing = root.querySelector('#gpv-side-by-side').checked;
    /* In the multi-view a model already in another panel swaps places with the primary one, rather than
       showing twice while the model it replaced is in no panel. */
    let swapped = null;
    if (comparing) {
      const previous = Number(root.querySelector('#gpv-left-model').value);
      const panel = comparePanels.find(item => item.entryId === entry.id);
      if (panel && previous && previous !== entry.id && entryById(previous)) { panel.entryId = previous; swapped = { panel: comparePanels.indexOf(panel) + 2, entry: entryById(previous) }; renderPanelControls(); }
      root.querySelector('#gpv-left-model').value = String(entry.id);
    }
    const mode = root.querySelector('#gpv-view-mode');
    const leftOverlay = !keepMode && !comparing && mode.value !== 'single';
    if (leftOverlay) { mode.value = 'single'; savePreferences(); }
    applyStyle();
    root.querySelectorAll('#gpv-list [data-entry-id]').forEach(row => row.classList.toggle('is-active', Number(row.dataset.entryId) === entry.id));
    const activeRow = root.querySelector('#gpv-list [data-entry-id="' + entry.id + '"] .gpv-entry-score');
    const average = mean(entry.scores);
    if (activeRow) activeRow.textContent = average === null ? 'pLDDT —' : average.toFixed(1);
    if (fit && entry.model) { viewer.zoomTo({ model: entry.model.getID() }); viewer.render(); }
    if (comparing) syncViewsFrom(viewer);
    updateStatus('Showing ' + displayName(entry) + (comparing ? ' in the primary panel' + (swapped ? ' · ' + displayName(swapped.entry) + ' moved to panel ' + swapped.panel : '') : leftOverlay ? ' · one model at a time (View mode)' : ''));
  }

  /* The rows' Emphasise follows the shown models without rebuilding the list. */
  function renderEmphasiseButtons() {
    const shownCount = structures.filter(item => item.visible).length;
    root.querySelectorAll('#gpv-list [data-entry-id]').forEach(row => {
      const button = row.querySelector('[data-control="emphasise"]'); const entry = entryById(Number(row.dataset.entryId));
      if (!button || !entry) return;
      button.disabled = shownCount < 2 || !entry.visible;
      button.title = shownCount < 2 ? 'Needs two shown models' : !entry.visible ? 'Show this model to emphasise it' : 'Draw this model solid and fade every other shown model';
    });
  }

  function selectRelative(delta, fit = true) {
    const candidates = cycleEntries();
    if (!candidates.length) return;
    let index = candidates.findIndex(entry => entry.id === activeId);
    if (index < 0) index = delta > 0 ? -1 : 0;
    selectModel(candidates[(index + delta + candidates.length) % candidates.length], fit);
  }

  function toggleCycle() {
    if (cycleTimer) { stopCycle(); return; }
    if (!cycleEntries().length) { updateStatus('No shown models to cycle'); return; }
    const delay = Math.max(500, Number(root.querySelector('#gpv-cycle-speed').value) * 1000);
    cycleTimer = setInterval(() => selectRelative(1, false), delay);
    const button = root.querySelector('#gpv-cycle');
    setButtonText(button, 'Pause cycle');
    const host = button.querySelector('[data-icon]');
    host.setAttribute('data-icon', 'pause');
    host.replaceChildren();
    if (typeof gpvRenderIcons === 'function') gpvRenderIcons(button);
    const candidates = cycleEntries();
    const active = activeEntry();
    selectModel(candidates.includes(active) ? active : candidates[0], false);
  }

  /* An insertion code tells residues 100, 100A and 100B apart (antibody and Kabat numbering). 3Dmol
     reads a blank as ' ' from a PDB file; its mmCIF reader does not read the column at all, so the
     code is set from the file's atom_site loop as the model is made (03b), and '?' or '.' there mean
     none, as a blank does. Records (a label, the selected residue, a measurement point) carry it as
     `icode`, read the same way. */
  function insertionCodeOf(atom) {
    const code = String((atom && atom.icode) ?? '').trim();
    return code === '?' || code === '.' ? '' : code;
  }

  /* The residue number as the file writes it: 100, or 100A. */
  function residueNumber(atom) {
    return String(atom.resi) + insertionCodeOf(atom);
  }

  function sameResidue(atom, chain, resi, icode = '') {
    return (atom.chain || '') === (chain || '') && atom.resi === resi && insertionCodeOf(atom) === (icode || '');
  }

  /* The key is entry|chain|resi as it always was; an insertion code adds a fourth part, so keys,
     scenes and share links written before 2.52.0 still match their residues. */
  function residueKey(entryId, chain, resi, icode = '') {
    return [entryId, chain || '', resi].join('|') + (icode ? '|' + icode : '');
  }

  /* The Annotate readout and the status: the model as the lists name it, the residue as the card does. */
  function residueText(entry, atom) {
    /* A ligand reads the mean over its atoms, as its card does; a residue the picked atom's own value. */
    const confidence = atom.hetflag ? (residueConfidenceText(entry, atom) ? ' · ' + residueConfidenceText(entry, atom) : '') : entry.scores.length && Number.isFinite(Number(atom.b)) ? ' · pLDDT ' + Number(atom.b).toFixed(1) : '';
    return displayName(entry) + ' · ' + residueName(atom, 'prose') + ' · atom ' + (atom.atom || '—') + confidence;
  }

  function selectResidue(entry, atom) {
    selectedResidue = {
      entryId: entry.id,
      chain: atom.chain || '',
      resi: atom.resi,
      icode: insertionCodeOf(atom),
      resn: atom.resn || 'RES',
      atom: atom.atom || '',
      x: atom.x,
      y: atom.y,
      z: atom.z,
      b: atom.b
    };
    root.querySelector('#gpv-residue').textContent = residueText(entry, atom);
    /* A residue picked on another model makes that model the one Selections adds to. */
    followSelectionModel(entry.id);
    const key = residueKey(entry.id, atom.chain, atom.resi, insertionCodeOf(atom));
    const saved = labelRecords.find(label => label.key === key);
    root.querySelector('#gpv-label-text').value = saved ? saved.text : (atom.resn || 'RES') + residueNumber(atom) + (atom.chain ? ' · ' + atom.chain : '');
    root.querySelector('#gpv-add-label').disabled = false;
    updatePositionCompare();
    /* Colour by distance from the selected residue (03a) follows the selection. */
    distanceColourSelectionChanged();
    /* The residue marker (04c) moves to the residue just selected. */
    rebuildOverlays();
  }

  function addOrEditLabel() {
    if (!selectedResidue || !entryById(selectedResidue.entryId)) return;
    const text = root.querySelector('#gpv-label-text').value.trim();
    if (!text) return;
    const key = residueKey(selectedResidue.entryId, selectedResidue.chain, selectedResidue.resi, selectedResidue.icode);
    remember('label change');
    const record = { ...selectedResidue, key, text };
    const index = labelRecords.findIndex(label => label.key === key);
    if (index >= 0) labelRecords[index] = { ...labelRecords[index], ...record };
    else labelRecords.push(record);
    renderLabelList();
    rebuildOverlays();
    updateStatus(index >= 0 ? 'Residue label updated' : 'Residue label added');
  }

  /* How text is drawn on the figure (2.55.0): Boxed, on a patch of paper with a border; Outlined text,
     the letters alone with a thin halo in the paper colour, so they read over cartoon, sticks and
     surface without hiding them; or Plain text, the letters alone. Annotate → Label style is the
     figure's choice. A label, measurement or annotation may carry its own `box` (the card's Box
     switch): true draws it boxed whatever the figure's style; false draws it without a box —
     outlined, or plain when the figure's style is plain. Without `box` it follows the figure. */
  const labelStyleNames = ['boxed', 'outlined', 'plain'];
  function figureLabelStyle() {
    const value = root.querySelector('#gpv-label-style').value;
    return labelStyleNames.includes(value) ? value : 'boxed';
  }
  function recordLabelStyle(box) {
    const figure = figureLabelStyle();
    if (typeof box !== 'boolean') return figure;
    return box ? 'boxed' : figure === 'plain' ? 'plain' : 'outlined';
  }

  /* The halo's width, the whole stroke (half of it shows outside the letters): three tenths of the
     text size, never under 2 px, so it scales with the text as an export's text scales. The SVG
     (34) and the report (35) stroke by the same rule. Closure-free: the report carries it as source. */
  function textHaloWidth(fontSize) {
    return Math.max(2, Number(fontSize) * 0.3);
  }

  /* A label spec with a `halo` colour, made into one 3Dmol can draw. 3Dmol draws each label onto a
     canvas of its own and has no way to stroke text, but it draws a background image under the text
     before filling it. So the halo is drawn here — the text stroked in the paper colour, in the font,
     size and place 3Dmol then fills it at (its 2.4.2 Label.setContext: the font string with two
     spaces, the text at padding + border from the left and fontSize + padding + border from the top,
     the canvas the text's width plus 2.5 borders and 2 paddings by 1.25 sizes plus 2 of each) — and
     handed over as that image, a canvas so it is drawn at once. 3Dmol widens its canvas to the image's
     whole pixels, so the image is drawn unscaled and every stroke sits under its own letter. The
     padding grows with the halo so a large export's halo is not clipped at the edge. Every viewer's
     addLabel passes through here (withTextHalos); a spec without `halo` is returned as it came.
     Closure-free: the HTML report carries it as source (35). */
  function textHaloSpec(text, spec) {
    if (!spec || !spec.halo || typeof document === 'undefined') return spec;
    const size = parseInt(spec.fontSize, 10) || 18;
    const width = textHaloWidth(size);
    const padding = Math.max(Number(spec.padding) || 4, Math.ceil(width / 2) + 1);
    const boxed = !(spec.showBackground === false || spec.showBackground === 'false' || spec.showBackground === '0');
    const border = boxed ? Number(spec.borderThickness) || 0 : 0;
    const font = (spec.bold ? 'bold ' : '') + size + 'px  ' + (spec.font || 'sans-serif');
    const canvas = document.createElement('canvas');
    let context = canvas.getContext('2d');
    if (!context) return spec;
    context.font = font;
    const words = String(text);
    const textWidth = context.measureText(words).width;
    canvas.width = Math.ceil(textWidth + 2.5 * border + 2 * padding);
    canvas.height = Math.ceil(1.25 * size + 2 * border + 2 * padding);
    /* Resizing a canvas resets its drawing state, the font with it. */
    context = canvas.getContext('2d');
    context.font = font; context.lineJoin = 'round'; context.lineWidth = width; context.strokeStyle = spec.halo;
    context.strokeText(words, border + padding, size + border + padding, textWidth);
    return { ...spec, padding, backgroundImage: canvas };
  }

  /* Every viewer the page makes — the stage, the comparison panels, the export viewer — draws its
     labels through textHaloSpec, so outlined text is drawn the same wherever a label is added from.
     The library's own addLabel is looked up on each call, not kept, so anything that later stands in
     for it on the prototype is still the one called. */
  function withTextHalos(target) {
    target.addLabel = function (text, spec, ...rest) { return Object.getPrototypeOf(this).addLabel.call(this, text, textHaloSpec(text, spec), ...rest); };
    return target;
  }

  function labelStyle(position, options = {}) {
    const color = /^#[0-9a-f]{6}$/i.test(options.color || '') ? options.color : null;
    const kind = labelStyleNames.includes(options.style) ? options.style : recordLabelStyle(options.box);
    const plain = kind === 'plain';
    const background = backgroundSpec();
    const onDark = background.alpha > 0 && hexLuminance(background.color) < 0.45;
    if (kind === 'outlined') {
      /* The halo is the figure's paper — white when the background is transparent — and the text the
         ink that reads on it, whichever interface theme is on: a figure is the same in either. */
      const halo = background.color;
      const ink = hexLuminance(halo) < 0.45 ? '#f8fafc' : '#111827';
      return {
        position, backgroundColor: halo, fontColor: color || ink, borderColor: color || halo, borderThickness: 0,
        fontSize: Math.round((options.size || 12) * (options.scale || 1)), font: figureFont(), inFront: true, showBackground: false, halo
      };
    }
    /* A boxed label is a patch of the figure's paper with text on it. Once a background colour is
       chosen the box takes that colour, which is what the SVG export has always drawn; only with a
       transparent background does it fall back to the interface's own card colour. */
    const paper = background.alpha > 0 ? background.color : themeColor('--card', '#ffffff');
    const ink = background.alpha > 0 ? (onDark ? '#f8fafc' : '#111827') : themeColor('--card-foreground', '#111827');
    return {
      position,
      backgroundColor: paper,
      fontColor: color || (plain ? (onDark ? '#f8fafc' : '#111827') : ink),
      borderColor: color || (background.alpha > 0 ? (onDark ? '#475569' : '#cbd5e1') : themeColor('--border', '#cbd5e1')),
      borderThickness: plain ? 0 : 1,
      fontSize: Math.round((options.size || 12) * (options.scale || 1)),
      font: figureFont(),
      inFront: true,
      showBackground: !plain
    };
  }

  const labelSizes = [[10, 'Small'], [12, 'Normal'], [15, 'Large'], [19, 'Huge']];

  /* Separate labels has something to do whenever there is text it can move: a label or a measurement. */
  function updateSeparateLabelsButton() {
    const separate = root.querySelector('#gpv-labels-separate');
    if (separate) separate.disabled = !labelRecords.length && !measurementRecords.length;
  }

  function renderLabelList() {
    renderSequenceSoon();
    const list = root.querySelector('#gpv-label-list'); const kept = rememberListFocus(list); list.replaceChildren();
    updateSeparateLabelsButton();
    labelRecords.forEach(label => {
      const entry = entryById(label.entryId);
      const row = document.createElement('div'); row.className = 'gpv-entry'; row.dataset.rowId = label.key;
      const copy = document.createElement('span'); copy.className = 'gpv-edit-copy';
      const text = document.createElement('input'); text.className = 'form-control'; text.type = 'text'; text.value = label.text; text.maxLength = 120;
      text.setAttribute('aria-label', 'Label text for ' + residueName(label, 'prose'));
      text.addEventListener('change', () => { const value = text.value.trim(); if (!value) { text.value = label.text; return; } remember('label text'); label.text = value; rebuildOverlays(); updateStatus('Label updated'); });
      text.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); text.blur(); } });
      const where = document.createElement('span'); where.className = 'gpv-entry-source text-small';
      where.textContent = (entry ? displayName(entry) : 'Missing model') + ' · ' + residueName(label, 'prose');
      copy.append(text, where);
      const tools = document.createElement('span'); tools.className = 'gpv-edit-tools';
      const size = document.createElement('select'); size.className = 'form-select'; size.setAttribute('aria-label', 'Label size');
      labelSizes.forEach(([value, name]) => size.append(new Option(name, String(value))));
      size.value = String(label.size || 12);
      size.addEventListener('change', () => { remember('label size'); label.size = Number(size.value); rebuildOverlays(); });
      const color = document.createElement('input'); color.className = 'form-control form-control-color'; color.type = 'color';
      color.value = label.color || themeColor('--card-foreground', '#111827');
      color.setAttribute('aria-label', 'Label colour');
      color.addEventListener('input', () => { if (!color.dataset.remembered) { remember('label colour'); color.dataset.remembered = '1'; } label.color = color.value; rebuildOverlays(); });
      color.addEventListener('change', () => { delete color.dataset.remembered; });
      const show = document.createElement('button'); show.className = 'btn btn-ghost'; show.type = 'button'; show.textContent = 'Show'; show.dataset.control = 'show';
      show.title = 'Zoom to this residue';
      /* Frames the label's residue alone, by its insertion code too (blank included), as Go to does. */
      show.addEventListener('click', () => { if (!entry || !entry.model) return; const selection = { model: entry.model.getID(), resi: label.resi, predicate: atom => insertionCodeOf(atom) === insertionCodeOf(label) }; if (label.chain) selection.chain = label.chain; viewer.zoomTo(selection); viewer.render(); syncViewsFrom(viewer); });
      const reset = document.createElement('button'); reset.className = 'btn btn-ghost'; reset.type = 'button'; reset.textContent = 'Reset';
      reset.title = 'Put the label back on its residue'; reset.disabled = labelOffsetLength(label) === 0;
      /* Reset greys itself out once used; the focus then goes to Show beside it rather than onto the page. */
      reset.dataset.control = 'reset'; reset.dataset.controlFallback = 'show';
      reset.addEventListener('click', () => { remember('label position'); label.offset = null; delete label.autoPlaced; renderLabelList(); rebuildOverlays(); updateStatus('Label put back on its residue'); });
      const remove = document.createElement('button'); remove.className = 'btn btn-ghost'; remove.type = 'button'; remove.textContent = 'Remove'; remove.dataset.control = 'remove';
      remove.setAttribute('aria-label', 'Remove the label on ' + residueName(label, 'prose'));
      remove.addEventListener('click', () => { remember('label removal'); labelRecords = labelRecords.filter(item => item !== label); renderLabelList(); rebuildOverlays(); updateStatus('Label removed'); });
      tools.append(size, color, show, reset, remove);
      /* Dragging is mouse-only by design (a finger drag turns the model), so these are how a label is
         moved on a touchscreen or from the keyboard. The list is not redrawn on a press, so focus
         stays on the button and Enter can be pressed again. */
      const nudge = document.createElement('span'); nudge.className = 'gpv-nudge';
      nudge.setAttribute('role', 'group'); nudge.setAttribute('aria-label', 'Move the label');
      [['←', 'Move label left', -12, 0, 'left'], ['→', 'Move label right', 12, 0, 'right'], ['↑', 'Move label up', 0, -12, 'up'], ['↓', 'Move label down', 0, 12, 'down']].forEach(([glyph, title, dx, dy, direction]) => {
        const button = document.createElement('button'); button.className = 'btn btn-ghost'; button.type = 'button'; button.textContent = glyph;
        button.setAttribute('aria-label', title); button.title = title;
        button.addEventListener('click', () => { remember('label nudge'); nudgeCanvasText({ kind: 'label', record: label }, dx, dy); reset.disabled = false; rebuildOverlays(); updateStatus('Label moved ' + direction + ' · Reset puts it back'); });
        nudge.append(button);
      });
      const select = document.createElement('button'); select.className = 'btn btn-ghost'; select.type = 'button'; select.textContent = 'Select';
      select.title = 'Make this the active label: the arrow keys move it (Shift for 1 px), Delete removes it, Esc lets go';
      select.setAttribute('aria-label', 'Select this label to move it with the arrow keys');
      select.addEventListener('click', () => {
        setActiveText('label', label);
        root.querySelector('#gpv-stage').focus({ preventScroll: true });
        updateStatus('“' + clipText(String(label.text || ''), 40) + '” selected · arrow keys move it, Shift for 1 px, Delete removes it, Esc lets go');
      });
      nudge.append(select);
      row.append(copy, tools, nudge); list.append(row);
    });
    restoreListFocus(list, kept);
  }

  /* A label belongs to its residue: that is its anchor. Dragging it stores `offset`, a
     model-space vector, so the text keeps its place against the structure as the camera moves,
     and a thin leader line is drawn back to the residue once it has moved a clear distance. */
  function labelAnchor(label, byId = entriesById()) {
    const entry = byId.get(label.entryId);
    const atom = entry && entry.atoms.find(item => sameResidue(item, label.chain, label.resi, insertionCodeOf(label)) && (item.atom === 'CA' || item.atom === label.atom));
    return atom ? { x: atom.x, y: atom.y, z: atom.z } : { x: label.x, y: label.y, z: label.z };
  }
  function labelOffsetLength(label) {
    const offset = label && label.offset;
    return offset ? Math.hypot(offset.x || 0, offset.y || 0, offset.z || 0) : 0;
  }
  function labelPosition(label, byId = entriesById()) { return shiftBy(labelAnchor(label, byId), label.offset); }
  const leaderMinimum = 0.75;
  function leaderLength(anchor, position) { return Math.hypot(position.x - anchor.x, position.y - anchor.y, position.z - anchor.z); }
  /* A label with no colour of its own draws its leader in the theme's muted foreground on screen, and
     in the figure's slate grey in an export (the export viewer, and the SVG, 34) — the PNG of a figure
     made in the dark theme drew it light grey on white, where the SVG of the same figure drew it slate. */
  const figureLeaderColor = '#94a3b8';
  function leaderColor(figure = false) { return figure ? figureLeaderColor : themeColor('--muted-foreground', figureLeaderColor); }
  /* `placement`, when a figure panel has resolved one (panelLabelPlacement), says where each label
     goes in that panel — its text prints several times larger against the structure than on screen,
     so the screen's placement is not the panel's. Without one the label sits at its own offset. */
  function drawLabels(target, shownIds, scale = 1, placement = null) {
    const byId = entriesById();
    /* The ring that marks the label the arrow keys move belongs to the screen alone: exports and
       comparison panels draw into viewers of their own and never get it. */
    const active = target === viewer ? activeLabelRecord() : null;
    labelRecords.filter(label => shownIds.has(label.entryId)).forEach(label => {
      const anchor = labelAnchor(label, byId);
      const position = (placement && placement.get(label)) || shiftBy(anchor, label.offset);
      if (leaderLength(anchor, position) > leaderMinimum) {
        /* A cylinder in an export, as a measurement's line is (drawMeasurements). */
        const leader = { start: anchor, end: position, color: label.color || leaderColor(target === exportViewer) };
        const radius = exportStrokeRadius(target, midpoint(anchor, position), Math.max(1, scale));
        if (radius) target.addCylinder({ ...leader, radius, fromCap: 1, toCap: 1 }); else target.addLine({ ...leader, linewidth: Math.max(1, Math.round(scale)) });
      }
      const style = labelStyle(position, { color: label.color, size: label.size, scale, box: label.box });
      target.addLabel(label.text, label === active ? activeLabelStyle(style) : style);
    });
    /* The selected residue's marker is the screen's alone, like the ring above. */
    const marker = target === viewer ? residueMarkerSpec(shownIds) : null;
    if (marker) target.addLabel(marker.text, marker.style);
    /* So is the label a row of the card's contacts list puts on the residue it points at. */
    const hover = target === viewer ? contactHoverSpec(shownIds) : null;
    if (hover) target.addLabel(hover.text, hover.style);
    if (root.querySelector('#gpv-all-labels').checked) {
      const entry = activeEntry();
      if (entry && shownIds.has(entry.id)) {
        /* One per polymer residue — Cα, else P — so nucleotides are labelled and a calcium ion,
           whose atom is also called CA, is not. */
        residueRows(entry).flatMap(row => row.residues).forEach(atom => {
          const text = (atom.resn || 'RES') + residueNumber(atom) + (atom.chain ? ' · ' + atom.chain : '');
          target.addLabel(text, labelStyle({ x: atom.x, y: atom.y, z: atom.z }, { scale }));
        });
      }
    }
  }

  /* Labels, measurements, and figure annotations share one pass so that adding
     any one of them never wipes the others, and so exports and comparison panels
     can draw the same overlays into their own viewers. */
  function drawOverlays(target, shownIds, dimensions, includeScreenText = true, placement = null) {
    const scale = overlayScale(dimensions);
    drawLabels(target, shownIds, scale, placement);
    drawMeasurements(target, shownIds, scale, placement);
    drawAnnotations(target, shownIds, dimensions, includeScreenText);
  }

  function rebuildOverlays(shouldRender = true) {
    /* A hydrogen bond or salt bridge removed from the list takes its side-chain sticks with it: the
       models are styled again, which rebuilds the overlays itself (29 polarSticksStale). */
    if (!applyStyle.depth && polarSticksStale()) { applyStyle(); return; }
    /* A hydrogen bond recoloured or made solid changes the legend's entries, and so the key and its text. */
    if (polarLegendStale()) renderScreenLegend();
    viewer.removeAllLabels();
    viewer.removeAllShapes();
    const stage = root.querySelector('#gpv-stage');
    /* The model badge sits in the top-left corner while comparing; keep corner titles clear of it. */
    const comparing = root.querySelector('#gpv-side-by-side').checked && comparePanels.length > 0 && structures.length > 0;
    const topInset = comparing ? 44 : 0;
    drawOverlays(viewer, new Set(displayedEntries().map(entry => entry.id)), { width: stage.clientWidth, height: stage.clientHeight, topInset });
    if (shouldRender) viewer.render();
  }

  /* The first part of a residue range the reader below cannot read ("100A-100C", a typo "2O"), or
     null. Such a part was skipped without a word, so "100A-100C, 105" made a selection of 105 alone
     and said "Selection added". Ranges take numbers only: an insertion-code run names no defined set. */
  function unreadableRangePart(value) {
    const part = String(value || '').split(',').map(item => item.trim()).find(item => item && !/^(-?\d+)(?:\s*-\s*(-?\d+))?$/.test(item));
    return part === undefined ? null : part;
  }

  function parseResidueRange(value) {
    const residues = new Set();
    String(value || '').split(',').forEach(part => {
      const match = part.trim().match(/^(-?\d+)(?:\s*-\s*(-?\d+))?$/);
      if (!match) return;
      const start = Number(match[1]);
      const end = match[2] === undefined ? start : Number(match[2]);
      const step = start <= end ? 1 : -1;
      for (let residue = start; residue !== end + step && residues.size < 10000; residue += step) residues.add(residue);
    });
    return [...residues];
  }

  /* A selection record names its residues by number, as it always has; one that takes in a residue
     with an insertion code also carries `icodes`, a list as long as `residues` ('' for none), so 57,
     57A and 57B stay three residues. Records without codes keep their old shape. */
  function selectionResidues(items) {
    const residues = items.map(item => item.resi);
    const icodes = items.map(item => insertionCodeOf(item));
    return icodes.some(Boolean) ? { residues, icodes } : { residues };
  }

  function selectionResidueKeys(record) {
    return record.residues.map((resi, index) => resi + (Array.isArray(record.icodes) && record.icodes[index] ? record.icodes[index] : ''));
  }

  /* Of the highlight records a press would add ({ chain, residues, icodes? }), the ones not already
     on the list for this model in this colour: a second press with nothing changed is refused rather
     than stacking identical rows and undo steps (as Near's highlight does, 10). */
  function newHighlightRecords(entryId, records, color, action = highlightAction()) {
    const same = (record, made) => record.entryId === entryId && record.action === action && (record.chain || '') === (made.chain || '') && record.color === color && selectionResidueKeys(record).join() === selectionResidueKeys(made).join();
    return records.filter(made => !selectionRecords.some(record => same(record, made)));
  }

  /* The atoms a record takes in, as a 3Dmol selection: by number, and by insertion code when it has them. */
  function selectionSpec(record) {
    const selection = { resi: record.residues };
    if (record.chain) selection.chain = record.chain;
    if (Array.isArray(record.icodes)) {
      const keys = new Set(selectionResidueKeys(record));
      selection.predicate = atom => keys.has(residueNumber(atom));
    }
    return selection;
  }

  /* A model's selection rows, in the style of whichever viewer it is drawn in (applyModelStyle).
     Highlight rows add sticks and small spheres in their colour on top of everything drawn so far — the
     representation, the compared positions' and the interactions' sticks — so all of them show together;
     Hide rows come after every highlight and clear their residues, whatever drew them. Colour residues
     rows are drawn by the colour layer (paintOptions) and add nothing here. Until 2.53.0 the highlight
     asked a 3Dmol model for addStyle, which only the viewer has, so it drew nothing in 3D (only its mark
     on the sequence strip), and both kinds were applied to the main view alone, never to an export. A
     highlight's sticks stay off a hidden chain and off residues under Hide pLDDT below, and take a faded
     model's or chain's tint, as the key's swatch does. */
  function applySelections(model, entry) {
    const records = selectionRecords.filter(record => record.entryId === entry.id && record.residues.length);
    if (!records.length) return;
    const threshold = entry.scores.length ? hideBelow() : 0;
    const hiddenChains = entry.hiddenChains || []; const fadedChains = entry.fadedChains || [];
    const background = backgroundSpec(); const paper = background.alpha === 0 ? '#ffffff' : background.color;
    const drawn = atom => !hiddenChains.includes(atom.chain || '') && !(threshold && Number(atom.b) < threshold);
    const within = (record, test) => { const selection = selectionSpec(record); const own = selection.predicate; selection.predicate = own ? atom => own(atom) && test(atom) : test; return selection; };
    records.filter(record => record.action === 'highlight').forEach(record => {
      const tint = atom => (entry.faded || fadedChains.includes(atom.chain || '') ? mixHex(record.color, paper, 0.72) : record.color);
      model.setStyle(within(record, drawn), { stick: { colorfunc: tint, radius: 0.25 }, sphere: { colorfunc: tint, scale: 0.3 } }, true);
    });
    records.filter(record => record.action === 'hide').forEach(record => model.setStyle(selectionSpec(record), {}));
  }

  /* Colour residues (2.53.0). Every tool that makes a highlight — Add selection, Drag to select, Near,
     Motif, the neighbourhood, Interfaces, Ligand sites, the contact map, the card — makes what the
     Action select says when it says Highlight or Colour residues; Hide is for Add selection alone. */
  function highlightAction() {
    return root.querySelector('#gpv-selection-action').value === 'paint' ? 'paint' : 'highlight';
  }
  /* "highlighted" or "coloured orange", for the status a tool writes. */
  function highlightVerb(action = highlightAction(), color = null) {
    return action === 'paint' ? 'coloured' + (color ? ' ' + colourName(color) : '') : 'highlighted';
  }
  /* A tool's button names what it makes: "Highlight motif" reads "Colour motif" under Colour residues.
     The button keeps its own words in data-gpv-highlight. */
  function highlightButtonText(text, action = highlightAction()) {
    return action === 'paint' ? String(text).replace(/^Highlight\b/, 'Colour') : text;
  }
  function relabelHighlightButtons() {
    root.querySelectorAll('[data-gpv-highlight]').forEach(button => { button.textContent = highlightButtonText(button.dataset.gpvHighlight); });
  }
  /* What a selection row is called in the key and the legend text when it has no name: its residues,
     "A 20–45", after its model's name when more than one model is shown. */
  function selectionDefaultName(record, several = false) {
    const entry = entryById(record.entryId);
    const range = Array.isArray(record.icodes) ? compactRange(record.residues, record.icodes) : compactRange(record.residues);
    return (several && entry ? displayName(entry) + ' ' : '') + (record.chain ? record.chain + ' ' : '') + range;
  }
  const selectionActionWords = { highlight: 'highlight', paint: 'colour', hide: 'hide' };
  const selectionActionOptions = [['highlight', 'Highlight (sticks)'], ['paint', 'Colour residues'], ['hide', 'Hide']];

  function renderSelectionList() {
    const list = root.querySelector('#gpv-selection-list');
    list.replaceChildren();
    selectionRecords.forEach(record => {
      const entry = structures.find(item => item.id === record.entryId);
      if (!entry) return;
      const row = document.createElement('div');
      row.className = 'gpv-entry';
      const name = document.createElement('span');
      name.className = 'gpv-entry-name';
      /* compactRange (28-figure-legend.js) folds a long selection into runs — "10–20" instead of
         "10, 11, 12, 13 … 20" — the same way the figure legend and domain ranges already read. A
         selection with insertion codes goes through it too, now that it keeps a coded residue out of
         every run, so this row and the figure legend's caption read alike: "9, 10A, 10B, 11–13". */
      name.textContent = displayName(entry) + ' · ' + (record.chain ? 'chain ' + record.chain : 'all chains') + ' · ' + (Array.isArray(record.icodes) ? clipText(compactRange(record.residues, record.icodes), 60) : compactRange(record.residues)) + ' · ' + (selectionActionWords[record.action] || record.action);
      const remove = document.createElement('button');
      remove.className = 'btn btn-ghost'; remove.type = 'button'; remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove the selection ' + name.textContent);
      remove.addEventListener('click', () => { remember('selection removal'); selectionRecords = selectionRecords.filter(item => item.id !== record.id); renderSelectionList(); applyStyle(); });
      /* A highlight is a set of residues worth naming; a hidden range has nothing on screen to label. */
      row.append(name, selectionRowTools(record, name.textContent));
      if (record.action !== 'hide') row.append(selectionLabelButton(record));
      row.append(remove); list.append(row);
    });
  }

  /* A row's own controls (2.53.0): what it draws (Highlight as sticks, Colour residues, Hide), its
     colour, and — for a row that is drawn — the name the key and the legend text give it. Each change
     is one undo step: the action on change, the colour and the name on their first input. */
  function selectionRowTools(record, words) {
    const tools = document.createElement('span'); tools.className = 'gpv-edit-tools gpv-selection-tools';
    const action = document.createElement('select'); action.className = 'form-select gpv-selection-row-action';
    selectionActionOptions.forEach(([value, text]) => action.append(new Option(text, value)));
    action.value = selectionActionWords[record.action] ? record.action : 'highlight';
    action.setAttribute('aria-label', 'What the selection ' + words + ' draws');
    action.addEventListener('change', () => {
      remember('selection action'); record.action = action.value;
      renderSelectionList(); applyStyle();
      updateStatus('Selection ' + selectionDefaultName(record) + (record.action === 'paint' ? ' is coloured ' + colourName(record.color) : record.action === 'hide' ? ' is hidden' : ' is highlighted as sticks'));
    });
    const color = document.createElement('input'); color.className = 'form-control form-control-color'; color.type = 'color'; color.value = record.color;
    color.setAttribute('aria-label', 'Colour of the selection ' + words);
    color.addEventListener('input', () => { if (!color.dataset.remembered) { remember('selection colour'); color.dataset.remembered = '1'; } record.color = color.value; applyStyle(); });
    color.addEventListener('change', () => { delete color.dataset.remembered; renderSelectionList(); });
    tools.append(action, color);
    if (record.action === 'hide') return tools;
    const label = document.createElement('input'); label.className = 'form-control gpv-selection-row-name'; label.type = 'text'; label.maxLength = 60;
    label.value = record.name || ''; label.placeholder = selectionDefaultName(record);
    label.setAttribute('aria-label', 'Name in the key for the selection ' + words);
    label.title = 'What the key and the legend text call these residues — blank names them by their residues';
    let remembered = false;
    label.addEventListener('focus', () => { remembered = false; });
    label.addEventListener('input', () => {
      if (!remembered) { remember('selection name'); remembered = true; }
      const text = label.value.trim().slice(0, 60); if (text) record.name = text; else delete record.name;
      renderScreenLegend(); scheduleSessionSave();
    });
    label.addEventListener('change', () => { setTimeout(renderSelectionList, 0); });
    tools.append(label);
    return tools;
  }

  function addSelection() {
    const entryId = Number(root.querySelector('#gpv-selection-model').value);
    const chain = root.querySelector('#gpv-selection-chain').value.trim();
    const unread = unreadableRangePart(root.querySelector('#gpv-selection-range').value);
    if (unread !== null) { updateStatus('Could not read "' + unread + '" — enter a valid residue number or range, such as 10-25, 40 (a residue with an insertion code, such as 100A, is selected with Shift-drag)'); return; }
    const residues = parseResidueRange(root.querySelector('#gpv-selection-range').value);
    if (!entryId || !residues.length) { updateStatus('Enter a valid residue number or range'); return; }
    remember('selection');
    const action = root.querySelector('#gpv-selection-action').value; const color = root.querySelector('#gpv-selection-color').value;
    const record = { id: nextAnnotationId++, entryId, chain, residues, action: selectionActionWords[action] ? action : 'highlight', color };
    selectionRecords.push(record);
    renderSelectionList(); applyStyle();
    /* "Coloured 12 residues of chain A orange" — what was made, in the Action's words. */
    const count = plural(residues.length, 'residue') + (chain ? ' of chain ' + chain : '');
    /* A row on a model that is not drawn changes nothing on screen; the status says where it went. */
    const entry = entryById(entryId);
    const where = entry && !entryOnScreen(entry) ? ' on ' + displayName(entry) + ', which is not shown' : '';
    updateStatus((record.action === 'paint' ? 'Coloured ' + count + ' ' + colourName(color) : record.action === 'hide' ? 'Selection added · ' + count + ' hidden' : 'Selection added · ' + count + ' highlighted') + where);
  }

  function atomReference(entry, atom) {
    const icode = insertionCodeOf(atom);
    return { entryId: entry.id, chain: atom.chain || '', resi: atom.resi, ...(icode ? { icode } : {}), atom: atom.atom || '', index: Number.isInteger(atom.index) ? atom.index : null };
  }

  function resolvePoint(reference) {
    const entry = structures.find(item => item.id === reference.entryId);
    if (!entry) return null;
    /* The stored index is a shortcut, not the identity: a scene restored onto a file of the same name
       but another atom order (a re-run, a remediated entry, waters stripped) put other atoms at those
       indices, and the distance between them was shown under the scene's atom names. The index hit
       counts only when it is the named atom; otherwise the atom is found by its name, or not at all. */
    const named = atom => sameResidue(atom, reference.chain, reference.resi, insertionCodeOf(reference)) && (atom.atom || '') === reference.atom;
    const indexed = Number.isInteger(reference.index) ? entry.atoms.find(atom => atom.index === reference.index) : null;
    if (indexed && (typeof reference.atom !== 'string' || named(indexed))) return indexed;
    return entry.atoms.find(named) || null;
  }

  function pointName(reference) {
    const entry = structures.find(item => item.id === reference.entryId);
    return (entry ? displayName(entry) : 'Missing model') + ' · ' + (reference.chain || '—') + ':' + residueNumber(reference) + ' ' + (reference.atom || 'atom');
  }

  function measurementValue(record) {
    const points = record.points.map(resolvePoint);
    if (points.some(point => !point)) return null;
    const vector = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
    const length = value => Math.hypot(...value);
    if (record.type === 'distance') return length(vector(points[0], points[1]));
    const a = vector(points[0], points[1]); const b = vector(points[2], points[1]);
    const cosine = a.reduce((sum, value, index) => sum + value * b[index], 0) / Math.max(1e-9, length(a) * length(b));
    return Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
  }

  function measurementText(record) {
    const value = measurementValue(record);
    return value === null ? '—' : value.toFixed(2) + (record.type === 'distance' ? ' Å' : '°');
  }

  /* Where a measurement's text sits before anyone moves it: the vertex of an angle, the middle of a
     distance. `points` are the resolved atoms; given only the record they are resolved here. */
  function measurementAnchor(points, record) {
    const atoms = points || (record ? record.points.map(resolvePoint) : []);
    if (!atoms.length || atoms.some(point => !point)) return null;
    return record && record.type === 'angle' ? atoms[1] : midpoint(atoms[0], atoms[1]);
  }

  /* The words a measurement's label reads: the user's text and the value — "H-bond · 3.02 Å" — the
     value alone with no text, the text alone with Show value off. Never empty for a measurement made
     by hand: with no text and the value hidden, the value shows anyway, since a label of nothing would
     be a box on its own. A hydrogen bond or salt bridge with its value hidden (more than 40 drawn at
     once) is a line with no label at all: '' here, and every drawer leaves the label out. */
  function measurementLabelText(record) {
    const text = String(record.text || '').trim();
    const value = measurementText(record);
    if (!text) return record.interaction && record.showValue === false ? '' : value;
    return record.showValue === false ? text : text + ' · ' + value;
  }

  /* A colour the user chose, or null: the line then keeps the crimson every measurement has always
     had, and the label the plain ink of a residue label. A hydrogen bond or salt bridge is drawn in its
     type's colour (29 polarTypeColor) until it is given another. */
  function measurementColor(record) {
    if (record && /^#[0-9a-f]{6}$/i.test(record.color || '')) return record.color;
    return record && record.interaction ? polarTypeColor(record.interaction) : null;
  }

  /* One point as a reader names it: residue, number with its insertion code and chain, then the atom —
     "HIS57 · B NE2", "ALA10A · A CA". Without the code a distance from 10A to 10B read as ALA10 to ALA10. */
  function measurementPointText(reference) {
    const atom = resolvePoint(reference);
    return (atom && atom.resn ? atom.resn : 'RES') + residueNumber(reference) + (reference.chain ? ' · ' + reference.chain : '') + ' ' + (reference.atom || 'atom');
  }

  /* The atoms a measurement joins — "HIS57 · B NE2 ↔ SER195 · C OG", "→" between the points of an
     angle. With more than one model loaded the model is named too, once in front when every point
     is in the same model, before each point when they are not; `compact` (the figure legend) leaves
     the model out. */
  function measurementAtomsText(record, compact = false) {
    const joiner = record.type === 'angle' ? ' → ' : ' ↔ ';
    const names = record.points.map(measurementPointText);
    if (compact || structures.length < 2) return names.join(joiner);
    const modelName = point => { const entry = entryById(point.entryId); return entry ? displayName(entry) : 'Missing model'; };
    const models = new Set(record.points.map(point => point.entryId));
    if (models.size === 1) return modelName(record.points[0]) + ' · ' + names.join(joiner);
    return record.points.map((point, index) => modelName(point) + ' · ' + names[index]).join(joiner);
  }

  function midpoint(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
  }

  /* `placement`, when a figure panel or Separate labels has resolved one, says where the label goes;
     without one it sits at its own offset from its anchor, as a residue label does. */
  function drawMeasurements(target, shownIds, scale = 1, placement = null) {
    /* The ring on the measurement the arrow keys move, and the thicker line under the row the pointer
       is on, are the screen's alone: exports and comparison panels draw into viewers of their own. */
    const onScreen = target === viewer;
    const active = onScreen ? activeMeasurementRecord() : null;
    const hovered = onScreen ? measurementHover : null;
    measurementRecords.forEach(record => {
      /* Not on a hidden chain either (04 measurementDrawnIn): a line to nothing, with its value. */
      if (!measurementDrawnIn(record, shownIds)) return;
      const points = record.points.map(resolvePoint);
      if (points.some(point => !point)) return;
      const color = measurementColor(record) || '#e11d48';
      const linewidth = hovered !== null && hovered === record.id ? 4 : 2;
      /* An export draws the line as a cylinder at the SVG's stroke (32 exportStrokeRadius): a GL line
         is clamped to one device pixel, a 0.6 px hairline in a 300 dpi figure. Dashes as the SVG's. */
      const stroke = (start, end, px, dashed) => {
        const radius = exportStrokeRadius(target, midpoint(start, end), px); if (!radius) return false;
        target.addCylinder({ start, end, radius, color, fromCap: 1, toCap: 1, dashed, dashLength: radius * 6, gapLength: radius * 4 });
        return true;
      };
      /* A Focus line (04d) is focusLineWidth across, a cylinder on screen and in panels as in exports. */
      const width = (record.focus ? focusLineWidth : 2) * scale;
      const thick = (start, end, dashed) => {
        if (!record.focus) return false;
        const perAngstrom = pixelsPerAngstrom(target, midpoint(start, end)); if (!perAngstrom) return false;
        const radius = width / 2 / perAngstrom;
        target.addCylinder({ start, end, radius, color, fromCap: 1, toCap: 1, dashed, dashLength: radius * 6, gapLength: radius * 4 });
        return true;
      };
      const line = (start, end) => { const dashed = record.dashed !== false; if (!stroke(start, end, width, dashed) && !thick(start, end, dashed)) target.addLine({ start, end, color, dashed, linewidth }); };
      line(points[0], points[1]);
      if (record.type === 'angle') line(points[1], points[2]);
      const anchor = measurementAnchor(points, record);
      const words = measurementLabelText(record); if (!words) return;
      const position = (placement && placement.get(record)) || shiftBy(anchor, record.offset);
      if (leaderLength(anchor, position) > leaderMinimum && !stroke(anchor, position, Math.max(1, scale), false)) target.addLine({ start: anchor, end: position, color, linewidth: Math.max(1, Math.round(scale)) });
      const style = labelStyle(position, { color: measurementColor(record), scale, box: record.box });
      target.addLabel(words, record === active ? activeLabelStyle(style) : style);
    });
  }

