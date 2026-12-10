  /* ---------- Figure legend ---------- */

  /* Runs of consecutive residue numbers, "20–24" for 20, 21, 22, 23, 24. `icodes`, when it is given,
     runs alongside `values` ('' for a residue with no code), the shape a selection record carries.
     A residue with an insertion code is a residue of its own and never folds into a run: 100A sits
     between 100 and 101 and is written out, so "9, 10A, 10B, 11–13" — never "9–13", which is what a
     compactor that saw only the numbers made of it, having first deduplicated 10 against 10. */
  function compactRange(values, icodes = null) {
    const seen = new Set(); const items = [];
    values.forEach((value, index) => {
      const resi = Number(value);
      if (!Number.isFinite(resi)) return;
      const code = Array.isArray(icodes) && icodes[index] ? String(icodes[index]).trim() : '';
      const key = resi + '|' + code;
      if (seen.has(key)) return;
      seen.add(key); items.push({ resi, code });
    });
    items.sort((a, b) => a.resi - b.resi || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
    const parts = []; let start = null; let previous = null;
    const flush = () => { if (start !== null) parts.push(start === previous ? String(start) : start + '–' + previous); start = null; previous = null; };
    items.forEach(item => {
      if (item.code) { flush(); parts.push(item.resi + item.code); return; }
      if (start !== null && item.resi === previous + 1) { previous = item.resi; return; }
      flush(); start = item.resi; previous = item.resi;
    });
    flush();
    return parts.join(', ');
  }

  /* The entity sentence: every entity drawn and which chains of which model it is, one entity shared by
     several models named once (08 sharedEntities); "copies … share a colour" only where an entity has a
     second copy. */
  function entityLegendSentence() {
    const scope = entityScopeEntries();
    const groups = scope.length ? sharedEntities(scope).groups : [];
    if (!groups.length) return 'coloured by entity';
    const several = scope.length > 1;
    const chainWords = list => (list.length === 1 ? 'chain ' : 'chains ') + list.join(', ');
    const where = group => group.members.map(member => (several ? displayName(member.entry) + ' ' : '') + chainWords(member.chains)).join('; ');
    const everywhere = group => several && group.members.length === scope.length && group.members.every(member => member.chains.join() === group.members[0].chains.join());
    const items = groups.map(group => (everywhere(group) ? group.label + ' ×' + group.members[0].chains.length + ' (' + chainWords(group.members[0].chains) + ', in every model)' : group.label + (several ? '' : ' ×' + group.copies) + ' (' + where(group) + ')'));
    const copies = groups.some(group => group.copies > 1);
    return 'coloured by entity' + (several ? ', each entity in one colour in every model (one entity where the chains of two models read as one sequence)' : '') + (copies ? '; copies of one polymer entity share a colour' : '') + ': ' + items.join('; ');
  }

  function figureLegendText() {
    const shown = displayedEntries().filter(entry => entry.model);
    const provenance = provenanceValues();
    const mode = root.querySelector('#gpv-color-mode').value;
    /* When the drawn key ran out of room and ended '+N more', the caption is where the reader
       finds out what the other colours are: name every one of them here. Entity colouring already
       lists its groups below, so only chain colouring needs the list adding. */
    const abbreviated = legendAbbreviated('figure');
    let colourText = {
      structure: 'coloured per model' + (shown.length > 1 ? ' (' + shown.map(entry => displayName(entry) + ' ' + colourName(entry.color) + ', ' + String(entry.color).toLowerCase()).join('; ') + ')' : ''),
      chain: 'coloured by chain' + (abbreviated ? ' (' + abbreviated.length + ' chains: ' + abbreviated.join(', ') + ')' : ''),
      entity: entityLegendSentence(),
      plddt: 'coloured by per-residue pLDDT (very low <50 orange, low 50–70 yellow, confident 70–90 light blue, very high ≥90 dark blue)',
      agreement: 'coloured by per-residue Cα RMSF across ' + (ensembleSpread ? ensembleSpread.count + ' aligned models' : 'the aligned models') + ' (<0.5 Å blue, 0.5–1 Å green, 1–2 Å yellow, 2–4 Å orange, ≥4 Å red; residues present in one model grey)',
      deviation: 'coloured by Cα deviation from the reference after superposition (<1 Å blue, 1–2 Å green, 2–4 Å yellow, 4–8 Å orange, ≥8 Å red; unmatched residues grey)',
      fromresidue: distanceColourCaption(),
      spectrum: 'coloured as a sequence spectrum from the N- to the C-terminus',
      element: 'coloured by element',
      charge: 'coloured by residue charge at neutral pH (Lys and Arg blue, His light blue, Asp and Glu red, others grey)',
      hydrophobicity: 'coloured by Kyte–Doolittle hydrophobicity (hydrophilic blue through white to hydrophobic orange)',
      restype: 'coloured by residue type (hydrophobic amber, aromatic purple, polar green, positive blue, negative red, Gly/Pro/Cys grey)',
      amino: 'coloured by amino acid identity (RasMol colours)',
      ss: 'coloured by secondary structure (helix magenta, strand yellow, loop grey)',
      domain: 'coloured by PAE-derived domains' + (shown[0] && shown[0].domains && shown[0].domains.domains.length ? ' (' + shown[0].domains.domains.length + ' domains; ten-residue segments merged while the mean PAE between groups stayed below ' + shown[0].domains.cutoff + ' Å; grey residues unassigned)' : ' (none computed)'),
      data: residueData ? 'coloured by ' + residueData.name + ' (' + ({ viridis: 'viridis', diverging: 'blue–white–red diverging', heat: 'white–red' })[residueData.scale] + ' scale from ' + formatDataValue(dataRange().min) + ' to ' + formatDataValue(dataRange().max) + '; residues without a value grey)' : 'coloured by per-residue data (none loaded)',
      annotated: 'coloured by annotated domains (' + (annotatedDomainLegendGroups('screen').map(group => group.name + ' ' + annotatedDomainLegendWhere(group) + ' ' + group.color).join('; ') || 'none visible') + '; unassigned residues grey)'
    }[mode] || 'coloured per model';
    const legend = legendItems('figure');
    if (figureLabelsCustomised(legend)) colourText += '; legend: ' + legend.title + ' — ' + legend.items.map(item => item[1]).join(', ');
    const surfaceChoice = root.querySelector('#gpv-surface').value;
    if (surfaceChoice !== 'none') colourText += ', with a ' + (surfaceChoice === 'translucent' ? 'translucent' : 'solid') + ' molecular surface in the same colours';
    if (mode === 'deviation' && !alignmentResults.length) colourText = 'shown in grey (Cα deviation colouring is selected but no alignment has been made)';
    if (mode === 'agreement' && !ensembleSpread) colourText = 'shown in grey (model agreement colouring is selected but no models have been aligned)';
    if (mode === 'fromresidue' && !distanceColourTarget()) colourText = distanceColourCaption();
    const representation = { cartoon: 'Cartoon representation', stick: 'Stick representation', sphere: 'Space-filling representation', line: 'Line representation' }[root.querySelector('#gpv-style').value] || 'Representation';
    const sentences = [];
    sentences.push((provenance.title ? provenance.title + '. ' : '') + representation + ' of ' + (shown.length ? shown.map(displayName).join(', ') : 'the model') + (provenance.method ? (shown.length && shown.every(entry => !reportPredicted(entry)) ? ' determined by ' : ' predicted with ') + provenance.method : '') + (provenance.source ? ' (' + provenance.source + ')' : '') + ', ' + colourText + '.');
    const cut = hideBelow();
    if (cut && shown.some(entry => entry.scores.length)) sentences.push('Residues with pLDDT below ' + cut + ' are not shown.');
    const hetero = root.querySelector('#gpv-hetero').value;
    if (hetero !== 'hide' && shown.some(entry => entry.atoms.some(atom => atom.hetflag && !isWater(atom)))) sentences.push('Ligands and ions are drawn as ' + (hetero === 'sphere' ? 'spheres' : 'sticks') + '; water is omitted.');
    if (alignmentResults.length) sentences.push('Models were superposed on ' + alignedReferenceName(alignmentResults[0]) + ' by ' + alignmentResults[0].method + (alignmentResults[0].fitRegion ? ', fitting on ' + alignmentResults[0].fitRegion : '') + ' (' + alignmentResults.map(result => alignedModelName(result) + ': ' + result.count + ' Cα pairs, RMSD ' + result.rmsd.toFixed(2) + ' Å' + (result.fitRegion ? '; fitted region ' + result.fitCount + ' Cα, RMSD ' + result.fitRmsd.toFixed(2) + ' Å' : '')).join('; ') + ').');
    /* A built figure whose panels are coloured differently describes each panel's colouring, not only
       the one on screen (FC4-17). */
    const builtPanels = figurePanelsSelected();
    const panelModes = builtPanels.map(view => view.colorMode || mode);
    if (builtPanels.length > 1 && new Set(panelModes).size > 1) {
      const select = root.querySelector('#gpv-color-mode');
      const schemeName = value => { const option = [...select.options].find(item => item.value === value); return option ? option.textContent.replace(/^[A-Z](?=[a-z])/, letter => letter.toLowerCase()) : value; };
      sentences.push('Panels: ' + builtPanels.map((view, index) => String.fromCharCode(65 + index) + ' (' + view.name + ') coloured by ' + schemeName(panelModes[index])).join('; ') + '.');
    }
    /* A deviation panel in the figure needs its own sentence even when the main view is coloured
       some other way: the reader is looking at colours the surrounding text never explains. */
    if (alignmentResults.length && figurePanelsSelected().some(view => view.colorMode === 'deviation')) sentences.push('One panel is coloured by Cα deviation from ' + alignedReferenceName(alignmentResults[0]) + ' after superposition — the distance between each residue’s Cα and the one the alignment pairs it with — in five bands (<1 Å blue, 1–2 Å green, 2–4 Å yellow, 4–8 Å orange, ≥8 Å red; unmatched residues grey), so a residue’s colour is how far it moved.');
    if (rmsdMatrix && rmsdMatrix.names.length >= 2) { const off = rmsdMatrix.values.flatMap((row, i) => row.filter((value, j) => j > i && Number.isFinite(value))); if (off.length) sentences.push('Pairwise Cα RMSDs between the ' + rmsdMatrix.names.length + ' models were computed by superposing each pair (Kabsch, ' + (rmsdMatrix.mapping === 'sequence' ? 'sequence-aware residue mapping' : 'chain and residue identifiers') + (rmsdMatrix.fitRegion ? ', fitted on ' + rmsdMatrix.fitRegion : '') + (rmsdMatrix.byPosition ? ', identical chains matched by position' : '') + ') and range from ' + Math.min(...off).toFixed(2) + ' to ' + Math.max(...off).toFixed(2) + ' Å.'); }
    if (root.querySelector('#gpv-side-by-side').checked && comparePanels.length) sentences.push('Panels share one orientation' + (root.querySelector('#gpv-sync-mode').value === 'full' ? ' and zoom' : '') + '.');
    const shownIds = new Set(shown.map(entry => entry.id));
    const labels = labelRecords.filter(label => shownIds.has(label.entryId));
    /* A renamed label names its residue too — "Catalytic Ser (SER195 · C)" — so the reader can find it;
       a label that already reads as its residue is not repeated, and a domain label names a domain. */
    const labelResidue = label => (label.resn || 'RES') + label.resi + (label.icode || '') + (label.chain ? ' · ' + label.chain : '');
    /* Labels on more than one model name the model each is on: Compare this position puts one on every
       model, and "His102, His102" said nothing about which was which (FB4-13). */
    const labelModels = new Set(labels.map(label => label.entryId)).size > 1;
    const labelModel = label => { const entry = entryById(label.entryId); return labelModels && entry ? ' in ' + displayName(entry) : ''; };
    if (labels.length) sentences.push('Labelled residues: ' + labels.map(label => label.text + (label.kind === 'domain' || label.text === labelResidue(label) ? '' : ' (' + labelResidue(label) + ')') + labelModel(label)).join(', ') + '.');
    spotlightResidues.forEach(spot => {
      const sentence = positionSentence(spot); if (sentence) sentences.push(sentence);
      const effect = positionEffectLegend(spot); if (effect) sentences.push(effect);
    });
    const highlights = selectionRecords.filter(record => record.action === 'highlight' && shownIds.has(record.entryId) && record.residues.length && !(record.chain && ((entryById(record.entryId) || {}).hiddenChains || []).includes(record.chain)));
    if (highlights.length) sentences.push('Highlighted residues: ' + highlights.map(record => selectionDefaultName(record, shownIds.size > 1) + (record.name ? ' (' + record.name + ')' : '') + ' in ' + colourName(record.color)).join('; ') + '.');
    /* Colour residues (2.53.0): "Residues A 20–45 are coloured orange." — each row as the key names it
       (its residues, after its model when more than one is shown), its name in parentheses, its colour
       in words. A row on a hidden chain is not drawn, so it is not described. */
    const painted = selectionRecords.filter(record => record.action === 'paint' && shownIds.has(record.entryId) && record.residues.length && !(record.chain && ((entryById(record.entryId) || {}).hiddenChains || []).includes(record.chain)));
    if (painted.length) {
      const several = new Set(shown.map(entry => entry.id)).size > 1;
      const text = painted.map(record => 'residues ' + selectionDefaultName(record, several) + (record.name ? ' (' + record.name + ')' : '') + ' are coloured ' + colourName(record.color)).join('; ');
      sentences.push(text[0].toUpperCase() + text.slice(1) + '.');
    }
    /* Hydrogen bonds and salt bridges have a sentence of their own (29), not a line each here. */
    const measurements = measurementRecords.filter(record => !record.interaction && measurementDrawnIn(record, shownIds));
    /* The atoms each joins, its value, and the user's words for it in parentheses. */
    if (measurements.length) sentences.push('Measurements: ' + measurements.map(record => measurementAtomsText(record, true) + ' ' + measurementText(record) + (record.text ? ' (' + record.text + ')' : '')).join('; ') + '.');
    const polar = polarLegendSentence(shownIds); if (polar) sentences.push(polar);
    const annotations = annotationRecords.filter(record => record.text && record.points.every(point => shownIds.has(point.entryId)));
    if (annotations.length) sentences.push('Annotations: ' + annotations.map(record => record.text).join('; ') + '.');
    const plan = exportDimensions();
    if (plan.mm) sentences.push('Figure prepared at ' + plan.mm + ' mm width, ' + plan.dpi + ' dpi, ' + plan.points + ' pt labels.');
    if (provenance.notes) sentences.push(provenance.notes);
    sentences.push('Rendered with Protein Structure Viewer ' + viewerVersion + ' (3Dmol.js; Rego & Koes, 2015).');
    return sentences.join(' ');
  }

  async function writeFigureLegend() {
    const text = figureLegendText();
    const field = root.querySelector('#gpv-legend-text');
    field.value = text; field.hidden = false;
    try { await navigator.clipboard.writeText(text); announce('Figure legend written and copied to the clipboard'); }
    catch (error) { field.focus(); field.select(); announce('Figure legend written — copy it from the field'); }
  }

  /* The PDB code a model came with: the identifier it was fetched by, the mmCIF entry id, the PDB
     HEADER's id columns, or a file named after it (5cha.cif). */
  function pdbCodeOf(entry) {
    if (entry.fetchId && /^[0-9][a-z0-9]{3}$/i.test(entry.fetchId)) return entry.fetchId.toUpperCase();
    const text = String(entry.text || '').slice(0, 20000);
    const found = text.match(/^_entry\.id\s+'?([0-9][a-z0-9]{3})'?\s*$/im) || text.match(/^HEADER.{56}([0-9][A-Z0-9]{3})/m) || String(entry.name || '').match(/^([0-9][a-z0-9]{3})(?:\.|$)/i);
    return found ? found[1].toUpperCase() : null;
  }
  /* What the methods say was inspected. A crystal structure is not a prediction: experimental models
     (a method record, or fetched from the PDB) are named with their codes, predicted ones (pLDDT read,
     or a predictor's confidence files) as predicted, and anything mixed or unknown as structures. */
  function methodsSubject(shown) {
    const experimental = entry => Boolean(entry.experimentalMethod || entry.collection === 'RCSB PDB');
    const predicted = entry => !experimental(entry) && Boolean(entry.scores.length || (entry.confidence && Object.keys(entry.confidence).length));
    if (shown.length && shown.every(experimental)) {
      const codes = [...new Set(shown.map(pdbCodeOf).filter(Boolean))];
      return 'Experimental structure' + (shown.length === 1 ? '' : 's') + (codes.length ? ' (PDB ' + codes.join(', ') + ')' : '') + (shown.length === 1 ? ' was' : ' were');
    }
    if (shown.length && shown.every(predicted)) return 'Predicted structure' + (shown.length === 1 ? ' was' : 's were');
    return 'Structure' + (shown.length === 1 ? ' was' : 's were');
  }

  /* A methods paragraph in the past tense, stating the definitions behind every number the
     viewer can show, so a paper's Methods section describes what was actually computed. */
  function methodsText() {
    const shown = displayedEntries().filter(entry => entry.model);
    const first = shown[0] || structures.find(entry => entry.model) || null;
    const mode = root.querySelector('#gpv-color-mode').value;
    const sentences = [];
    sentences.push(methodsSubject(shown) + ' inspected in Protein Structure Viewer ' + viewerVersion + ' (Awuah, 2026; github.com/mbaffour/protein-structure-viewer), a browser application built on 3Dmol.js 2.4.2 (Rego & Koes, 2015).');
    if (shown.some(entry => entry.scores.length)) sentences.push('Per-residue pLDDT was read from the B-factor column of the model files and mean pLDDT was calculated over Cα atoms (C1′ for nucleotides)' + (shown.some(entry => entry.confidence && entry.confidence.pae) ? '; predicted aligned error (PAE) matrices were read from the accompanying confidence files' : '') + '.');
    if (alignmentResults.length) {
      const bySequence = alignmentResults[0].method !== 'chain/residue IDs';
      sentences.push('Models were superposed on ' + alignedReferenceName(alignmentResults[0]) + ' by least-squares (Kabsch) fitting of Cα atoms paired by ' + (bySequence ? 'global Needleman–Wunsch alignment of each chain pair (match +2, mismatch −1, gap −2), chains being matched greedily by sequence identity and, where a chain had several partners of equal identity (within 1 %), by the set of copies giving the lowest Cα RMSD (each candidate anchored on one chain pair, the remaining chains paired with the nearest equal copy after that fit)' : 'chain and residue identifier') + (alignmentResults[0].fitRegion ? '; the rotation was computed from ' + alignmentResults[0].fitRegion + ' alone' : '') + '; RMSD is reported over all paired Cα atoms without outlier rejection' + (alignmentResults[0].fitRegion ? ', and separately over the fitted region' : '') + ' (' + alignmentResults.map(result => alignedModelName(result) + ': n = ' + result.count + ', ' + result.rmsd.toFixed(2) + ' Å').join('; ') + ').');
      if (rmsdMatrix && rmsdMatrix.names.length >= 2) { const off = rmsdMatrix.values.flatMap((row, i) => row.filter((value, j) => j > i && Number.isFinite(value))); if (off.length) sentences.push('Pairwise Cα RMSDs between the ' + rmsdMatrix.names.length + ' shown models were obtained by superposing each pair independently with the same pairing rules' + (rmsdMatrix.fitRegion ? ', the rotation computed from ' + rmsdMatrix.fitRegion : '') + (rmsdMatrix.byPosition ? ', identical chains re-paired by position after a first fit' : '') + ', and range from ' + Math.min(...off).toFixed(2) + ' to ' + Math.max(...off).toFixed(2) + ' Å over all paired Cα atoms' + (rmsdMedoid() ? '; ' + rmsdMedoid().name + ' has the lowest mean RMSD to the other models (' + rmsdMedoid().mean.toFixed(2) + ' Å) and is the medoid of the set' : '') + '.'); }
      sentences.push('Per-residue Cα deviation is the distance between paired Cα atoms after superposition.');
      if (figurePanelsSelected().some(view => view.colorMode === 'deviation')) sentences.push('One figure panel maps that deviation onto the models in five bands (<1, 1–2, 2–4, 4–8 and ≥8 Å), residues the alignment did not pair being left grey.');
    }
    if (ensembleSpread) sentences.push('Model agreement was expressed per residue as the Cα root-mean-square fluctuation about the mean Cα position across the ' + ensembleSpread.count + ' superposed models, for residues present in at least two models; each model\'s residues were matched to the reference (' + ensembleModelNames()[0] + ') through the residue pairing used for its superposition, and values are reported in the reference\'s residue numbering.');
    /* The contact or distance map's sentence (19): the contact rule, or the Cα–Cα scale of the All distances view. */
    const contactSentence = contactMethodsSentence(); if (contactSentence) sentences.push(contactSentence);
    /* The legend quotes each measurement's value; this says what it was measured between. */
    const shownIds = new Set(shown.map(entry => entry.id));
    const measured = measurementRecords.filter(record => !record.interaction && measurementDrawnIn(record, shownIds));
    if (measured.length) {
      const distances = measured.filter(record => record.type === 'distance'); const angles = measured.length - distances.length;
      const alpha = distances.filter(record => record.points.every(point => point.atom === 'CA')).length;
      const named = 'the specific atoms named in the figure legend (for two residues, the closest pair of heavy atoms where that was chosen)';
      const tail = ', in Å, from the model coordinates without fitting or averaging.';
      const plural = distances.length === 1 ? 'The distance shown was' : 'The ' + distances.length + ' distances shown were';
      if (distances.length && alpha === distances.length) sentences.push(plural + ' measured between Cα atoms' + tail);
      else if (distances.length && !alpha) sentences.push(plural + ' measured between ' + named + tail);
      else if (distances.length) sentences.push('Of the ' + distances.length + ' distances shown, ' + alpha + (alpha === 1 ? ' was' : ' were') + ' measured between Cα atoms and ' + (distances.length - alpha) + ' between ' + named + tail);
      if (angles) sentences.push((angles === 1 ? 'The angle' : 'The ' + angles + ' angles') + ' shown ' + (angles === 1 ? 'was' : 'were') + ' measured at the middle of the three atoms named in the figure legend, in degrees.');
    }
    if (residueData && residueData.msa && root.querySelector('#gpv-color-mode').value === 'data') sentences.push('Per-residue ' + (residueData.msa.metric === 'depth' ? 'alignment coverage (number of sequences with a residue at the column)' : residueData.msa.metric === 'identity' ? 'identity to the query (fraction of aligned sequences sharing the query residue)' : 'conservation, defined as 1 − H/log₂20 with H the Shannon entropy of the amino-acid distribution at the column (gaps excluded' + (residueData.msa.weighted ? '; sequences weighted with the position-based scheme of Henikoff & Henikoff, 1994' : '; sequences unweighted') + '),') + ' was computed from the unpaired multiple sequence alignment written by AlphaFold 3 (' + residueData.msa.sequences.join(' and ') + ' sequences) and mapped onto the chains whose sequence matches the query.');
    const domains = first && first.domains;
    if (domains && domains.domains.length) sentences.push('Domains were derived from the PAE matrix by greedy agglomeration of ten-residue segments: the pair with the lowest mean inter-segment PAE was merged while that mean stayed below ' + domains.cutoff + ' Å; groups of fewer than twenty residues were absorbed into the nearest domain when within twice the cutoff and otherwise left unassigned. This segmentation is a heuristic and differs from the graph clustering used by the AlphaFold Protein Structure Database.');
    if (nearbyResult && nearbyResult.residues) sentences.push('Contacting residues were defined as residues with any heavy atom within ' + nearbyResult.cutoff + ' Å of any heavy atom of the ' + (nearbyResult.mode === 'chain' ? 'target chain' : nearbyResult.mode === 'hetero' ? 'ligands and ions' : 'target residue') + ' (hydrogens and water excluded).');
    const interactionSentence = interactionMethodsSentence(); if (interactionSentence) sentences.push(interactionSentence);
    const polarSentence = polarMethodsSentence(shownIds); if (polarSentence) sentences.push(polarSentence);
    if (siteResults && siteResults.rows.length) sentences.push('Ligand-binding sites were defined as protein residues with any heavy atom within ' + siteResults.cutoff + ' Å of a ligand or ion heavy atom' + (siteResults.rows.some(row => row.pae !== null) ? '; ligand–site PAE is the mean of the symmetrised PAE between ligand tokens and site-residue tokens' : '') + '.');
    if (first) {
      const size = assemblyDimensions(first);
      if (size) sentences.push('Assembly size was summarised as the Cα extent (' + (size.exact ? 'the maximum Cα–Cα distance' : 'a two-pass lower-bound estimate of the maximum Cα–Cα distance, used above 6 000 residues') + ') and the radius of gyration over Cα atoms with equal weights.');
    }
    /* Same question the caption answers: did the drawn key have to abbreviate? */
    const abbreviated = legendAbbreviated('figure');
    const colourNotes = {
      plddt: 'pLDDT colouring used the AlphaFold bands (<50 very low, 50–70 low, 70–90 confident, ≥90 very high).',
      charge: 'Residue charge colouring used formal charges at neutral pH (Lys and Arg positive; Asp and Glu negative; His shown as partially positive).',
      hydrophobicity: 'Hydrophobicity colouring used the Kyte–Doolittle scale.',
      chain: abbreviated ? 'Each chain was given its own colour; the figure key names the first ' + (legendNamedLimit - 1) + ' of the ' + abbreviated.length + ' chains and counts the remainder, all of which are named in the figure legend.' : null,
      entity: 'Chains were grouped into entities by the mmCIF entity table where the file has one, otherwise by observed sequence (copies with ragged ends or a missing loop counted as one).',
      fromresidue: distanceColourMethods(),
      data: residueData ? 'Per-residue values (' + residueData.name + ') were mapped linearly onto a ' + ({ viridis: 'viridis', diverging: 'diverging blue–white–red', heat: 'white–red' })[residueData.scale] + ' scale between the minimum and maximum of the data.' : null
    };
    if (colourNotes[mode]) sentences.push(colourNotes[mode]);
    if (spotlightResidues.length) sentences.push('Position' + (spotlightResidues.length === 1 ? ' ' : 's ') + spotlightResidues.map(positionTag).join(', ') + ' w' + (spotlightResidues.length === 1 ? 'as' : 'ere') + ' compared across the shown models by ' + (alignmentResults.length ? 'the Cα pairing of the superposition, so each model contributes the residue the alignment places opposite the reference residue whatever its number' : 'matching chain and residue number, not by sequence alignment; an insertion or deletion between two predictions therefore shifts the position compared') + '.');
    if (positionEffect) {
      /* One neighbourhood sentence however many sites the table covers: with a set it is the union of
         their neighbourhoods, which is what the methods have to say to be reproducible. */
      const sites = positionEffect.spots || [positionEffect.spot];
      sentences.push('The neighbourhood of ' + (sites.length === 1 ? positionTag(sites[0]) : 'the ' + sites.length + ' compared positions (' + sites.map(positionTag).join(', ') + ')') + ' was defined as every residue of the reference model (' + positionEffectReferenceName() + ') with any heavy atom within ' + positionEffect.cutoff + ' Å of any heavy atom of ' + (sites.length === 1 ? 'that residue' : 'any of them') + ', hydrogens excluded (' + positionEffect.summary.neighbourCount + ' residue' + (positionEffect.summary.neighbourCount === 1 ? '' : 's') + '); the deviation reported for ' + (sites.length === 1 ? 'the site' : 'each site') + ' and for each neighbour is the distance between paired Cα atoms after the superposition described above.');
    }
    if (hideBelow()) sentences.push('Residues with pLDDT below ' + hideBelow() + ' were hidden from the figures.');
    const plan = exportDimensions();
    if (plan.mm) sentences.push('Figures were exported at ' + plan.mm + ' mm width and ' + plan.dpi + ' dpi' + (safePaletteOn ? ' using the Okabe–Ito colour-blind-safe palette' : '') + '.');
    sentences.push('Definitions and their cross-validation against Biopython are documented in the software repository (SCIENTIFIC-AUDIT.md, VALIDATION.md).');
    return sentences.join(' ');
  }

  async function writeMethodsText() {
    const text = methodsText();
    const field = root.querySelector('#gpv-methods-field');
    field.value = text; field.hidden = false;
    try { await navigator.clipboard.writeText(text); announce('Methods text written and copied to the clipboard'); }
    catch (error) { field.focus(); field.select(); announce('Methods text written — copy it from the field'); }
  }

