  /* ---------- Large confidence files ----------
     An AlphaFold 3 full_data file carries two N×N matrices: the PAE, which the viewer uses,
     and contact probabilities, which it does not. For a 4 400-token assembly that is 175 MB
     of JSON per model, and JSON.parse would build sixteen million boxed numbers for each
     matrix. This scanner reads the bytes once: the PAE is copied straight into Float32Array
     rows, the contact matrix is dropped, and JSON.parse only ever sees the small remainder.
     Measured on that assembly the browser heap fell from 2.2 GB to well under 1 GB. */
  const jsonWhitespace = code => code === 32 || code === 10 || code === 13 || code === 9;

  function findJsonKey(bytes, key) {
    const pattern = new TextEncoder().encode('"' + key + '"');
    const first = pattern[0]; const length = pattern.length;
    for (let i = 0; i <= bytes.length - length; i += 1) {
      if (bytes[i] !== first) continue;
      let matched = true;
      for (let k = 1; k < length; k += 1) { if (bytes[i + k] !== pattern[k]) { matched = false; break; } }
      if (!matched) continue;
      let j = i + length;
      while (j < bytes.length && jsonWhitespace(bytes[j])) j += 1;
      if (bytes[j] !== 58) continue;
      j += 1;
      while (j < bytes.length && jsonWhitespace(bytes[j])) j += 1;
      if (bytes[j] !== 91) continue;
      return { keyStart: i, valueStart: j };
    }
    return null;
  }

  /* Index of the bracket closing the array that opens at start, or -1 when the array holds
     strings or objects (then it is not a numeric matrix and is left to JSON.parse). */
  function matrixEnd(bytes, start) {
    let depth = 0;
    for (let i = start; i < bytes.length; i += 1) {
      const code = bytes[i];
      if (code === 91) depth += 1;
      else if (code === 93) { depth -= 1; if (depth === 0) return i; }
      else if (code === 34 || code === 123) return -1;
    }
    return -1;
  }

  function readFloatRows(bytes, start, end) {
    const rows = []; let row = null; let filled = 0; let depth = 0; let expected = 0;
    const push = value => {
      if (!row) return;
      if (filled === row.length) { const bigger = new Float32Array(Math.max(16, row.length * 2)); bigger.set(row); row = bigger; }
      row[filled] = value; filled += 1;
    };
    let i = start;
    while (i <= end) {
      const code = bytes[i];
      if (code === 91) { depth += 1; if (depth === 2) { row = new Float32Array(expected || 1024); filled = 0; } i += 1; continue; }
      if (code === 93) { if (depth === 2 && row) { rows.push(filled === row.length ? row : row.slice(0, filled)); expected = filled; row = null; } depth -= 1; i += 1; continue; }
      if ((code >= 48 && code <= 57) || code === 45 || code === 43 || code === 46) {
        let j = i; let negative = false;
        if (code === 45 || code === 43) { negative = code === 45; j += 1; }
        let whole = 0; let fraction = 0; let scale = 1;
        while (j <= end && bytes[j] >= 48 && bytes[j] <= 57) { whole = whole * 10 + (bytes[j] - 48); j += 1; }
        if (bytes[j] === 46) { j += 1; while (j <= end && bytes[j] >= 48 && bytes[j] <= 57) { fraction = fraction * 10 + (bytes[j] - 48); scale *= 10; j += 1; } }
        let value = whole + fraction / scale;
        if (bytes[j] === 101 || bytes[j] === 69) {
          j += 1; let sign = 1; if (bytes[j] === 45) { sign = -1; j += 1; } else if (bytes[j] === 43) j += 1;
          let exponent = 0; while (j <= end && bytes[j] >= 48 && bytes[j] <= 57) { exponent = exponent * 10 + (bytes[j] - 48); j += 1; }
          value *= Math.pow(10, sign * exponent);
        }
        push(negative ? -value : value); i = j; continue;
      }
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) { /* null, NaN, Infinity */
        let j = i; while (j <= end && ((bytes[j] >= 65 && bytes[j] <= 90) || (bytes[j] >= 97 && bytes[j] <= 122))) j += 1;
        push(NaN); i = j; continue;
      }
      i += 1;
    }
    return rows;
  }

  function parseConfidenceBytes(bytes) {
    const cuts = []; let pae = null;
    ['pae', 'predicted_aligned_error', 'contact_probs'].forEach(key => {
      const found = findJsonKey(bytes, key); if (!found) return;
      const end = matrixEnd(bytes, found.valueStart); if (end < 0) return;
      if (key !== 'contact_probs' && !pae) pae = readFloatRows(bytes, found.valueStart, end);
      cuts.push([found.valueStart, end]);
    });
    cuts.sort((a, b) => a[0] - b[0]);
    const decoder = new TextDecoder(); let text = ''; let position = 0;
    cuts.forEach(([start, end]) => { text += decoder.decode(bytes.subarray(position, start)) + 'null'; position = end + 1; });
    text += decoder.decode(bytes.subarray(position));
    const data = JSON.parse(text);
    if (pae && pae.length) { const target = normalizeConfidenceJson(data); if (target && typeof target === 'object' && !Array.isArray(target)) target.pae = pae; }
    return data;
  }

  function fileStem(path) {
    return path.split('/').pop().replace(/\.(pdb|cif|mmcif|json|csv|npz)$/i, '');
  }

  function associationKey(path) {
    const stem = fileStem(path).toLowerCase();
    /* AlphaFold DB downloads: AF-P69905-F1-model_v6 and AF-P69905-F1-predicted_aligned_error_v6
       (or -confidence_v6) belong together; the version suffix carries no model index. */
    const database = stem.replace(/-(model|predicted_aligned_error|confidence)_v\d+$/, '');
    if (database !== stem) return database;
    /* ColabFold: <job>_unrelaxed_rank_001_<model>_seed_000.pdb, the _relaxed_ one beside it, and
       <job>_scores_rank_001_<model>_seed_000.json all belong together. */
    const colabfold = stem.match(/^(.*)_(?:unrelaxed|relaxed|scores)_(rank_\d+_.+)$/);
    if (colabfold) return colabfold[1] + '_' + colabfold[2];
    /* Chai-1: pred.model_idx_0.cif and scores.model_idx_0.npz, and a PAE saved by hand from
       run_inference's candidates as pae_model_idx_0.npz or pae.model_idx_0.npz. */
    const chai = stem.match(/^(?:pred|scores|pae)[._](model_idx_\d+)$/);
    if (chai) return chai[1];
    /* AlphaFold 2.3 run locally: unrelaxed_<model>.pdb/.cif (and relaxed_) beside pae_<model>.json
       and confidence_<model>.json, <model> being model_1_multimer_v3_pred_0 and the like. */
    const alphafold2 = stem.match(/^(?:unrelaxed|relaxed|pae|confidence)_(model_\d+(?:_[a-z0-9]+)*_pred_\d+|model_\d+(?:_ptm)?)$/);
    if (alphafold2) return alphafold2[1];
    /* Boltz: confidence_<name>_model_0.json and pae_/plddt_/pde_<name>_model_0.npz go with
       <name>_model_0.cif. The prefix is only removed from those files, never from a structure,
       so an AlphaFold 3 job whose name happens to start with "pae_" still pairs with its own data. */
    const extension = (path.split('.').pop() || '').toLowerCase();
    const boltz = extension === 'npz' ? stem.match(/^(?:confidence|pae|plddt|pde)_(.+_model_\d+)$/) : extension === 'json' ? stem.match(/^confidence_(.+_model_\d+)$/) : null;
    const unprefixed = boltz ? boltz[1] : stem;
    return unprefixed.replace(/_(summary_confidences|confidences|full_data|model)(?:_(\d+))?$/, (_, marker, index) => index ? '_' + index : '');
  }

  function assetFitsEntry(asset, entry) {
    if (asset.collection && entry.collection && asset.collection !== entry.collection) return false;
    const assetKey = associationKey(asset.name);
    const entryKey = associationKey(entry.sourcePath || entry.name);
    if (assetKey === entryKey) return true;
    const assetBase = fileStem(asset.name).toLowerCase();
    /* The member's own path, as associationKey reads it: an archive member is named by its last two
       path parts with spaces ("job / ranked_0.pdb"), whose stem " ranked_0" never matched ranked_N,
       and a second copy's "(2)" kept the extension on. */
    const entryBase = fileStem(entry.sourcePath || entry.name).toLowerCase();
    const ranked = entryBase.match(/^ranked_(\d+)$/);
    if (ranked && asset.rankIndex === Number(ranked[1])) return true;
    if (asset.modelName && (entryBase === asset.modelName.toLowerCase() || entryBase.endsWith('_' + asset.modelName.toLowerCase()))) return true;
    if (asset.seed !== undefined && asset.sample !== undefined) {
      return entryBase.includes('seed-' + asset.seed + '_sample-' + asset.sample);
    }
    return false;
  }

  function normalizeConfidenceJson(value) {
    if (Array.isArray(value) && value.length === 1 && typeof value[0] === 'object') return value[0];
    return value;
  }

  function confidenceFromJson(raw) {
    const data = normalizeConfidenceJson(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const pae = Array.isArray(data.pae) ? data.pae : Array.isArray(data.predicted_aligned_error) ? data.predicted_aligned_error : null;
    return {
      ptm: finiteNumber(data.ptm ?? data.predicted_tm_score),
      iptm: finiteNumber(data.iptm ?? data.interface_predicted_tm_score),
      /* Boltz calls its ranking score confidence_score. */
      rankingScore: finiteNumber(data.ranking_score ?? data.ranking_confidence ?? data.confidence_score),
      fractionDisordered: finiteNumber(data.fraction_disordered),
      hasClash: data.has_clash === undefined ? null : data.has_clash === true || Number(data.has_clash) === 1,
      pae,
      paeMaximum: pae ? matrixMaximum(pae) : null,
      tokenChainIds: Array.isArray(data.token_chain_ids) ? data.token_chain_ids : null,
      tokenResidueIds: Array.isArray(data.token_res_ids) ? data.token_res_ids : null,
      /* One entry per chain; the AlphaFold Server's summary lists one per token. */
      chainIds: Array.isArray(data.chain_ids) ? chainOrderFromIds(data.chain_ids) : null,
      /* AlphaFold 3 per-atom pLDDT, in atom order. The mmCIF B-factors carry a rounded copy that can
         differ by up to 0.1; the interface scores read these, as ipsae.py does. */
      atomPlddts: Array.isArray(data.atom_plddts) ? data.atom_plddts.map(Number) : null,
      chainPairIptm: Array.isArray(data.chain_pair_iptm) ? data.chain_pair_iptm : indexedPairMatrix(data.pair_chains_iptm),
      chainPairPaeMin: Array.isArray(data.chain_pair_pae_min) ? data.chain_pair_pae_min : null,
      /* ColabFold 1.5.5+ scores its own complexes (PAE cutoff 15 Å); kept to compare against. */
      reportedInterface: data.ipsae && typeof data.ipsae === 'object' && !Array.isArray(data.ipsae) ? { ipsae: data.ipsae, pdockq: data.pdockq || null, pdockq2: data.pdockq2 || null } : null
    };
  }

  function mergeConfidence(target, incoming) {
    if (!incoming) return target || {};
    const merged = { ...(target || {}) };
    Object.entries(incoming).forEach(([key, value]) => {
      if (value !== null && value !== undefined) merged[key] = value;
    });
    return merged;
  }

  function attachConfidenceAssets() {
    rankScoreRankedAssets();
    structures.forEach(entry => {
      confidenceAssets.filter(asset => assetFitsEntry(asset, entry)).forEach(asset => {
        entry.confidence = mergeConfidence(entry.confidence, asset.confidence);
        if (asset.rank !== null && asset.rank !== undefined) entry.rank = asset.rank;
      });
    });
    /* A PAE or summary file dropped after scoring changes the scores; recompute what was scored
       rather than keep showing, exporting and citing the old numbers. */
    if (interactionResults && interactionResults.byEntry.size) scoreInteractions([...interactionResults.byEntry.keys()].map(entryById).filter(Boolean));
    applyModelOrder();
    if (!root.querySelector('[data-gpv-panel="confidence"]').hidden) renderConfidence();
  }

  /* An archive's models after the first are read only when they are first shown (lazy loading), so until
     then they have no pLDDT. Under Mean pLDDT order they were sorted as if theirs were the lowest, below
     every viewed model, with nothing to say why. They are "not yet ranked": listed after the ranked
     models in the order they were loaded, labelled so in the list and counted in the status bar. They are
     not parsed to rank them — that would undo lazy loading for a 40-model archive. */
  function notYetRanked(entry) {
    return root.querySelector('#gpv-order').value === 'plddt' && !entry.model && !entry.scores.length;
  }
  function modelOrderNote() {
    const count = structures.filter(notYetRanked).length;
    return count ? ' · ' + count + ' not yet ranked' : '';
  }

  function applyModelOrder() {
    const mode = root.querySelector('#gpv-order').value;
    const value = entry => mode === 'ranking' ? finiteNumber(entry.confidence && entry.confidence.rankingScore) : mode === 'plddt' ? mean(entry.scores) : -entry.loadIndex;
    /* Ranked first, then not yet ranked, then models that have no pLDDT at all (an experimental structure). */
    const tier = entry => (mode !== 'plddt' || value(entry) !== null ? 0 : notYetRanked(entry) ? 1 : 2);
    structures.sort((a, b) => {
      if (mode === 'loaded') return a.loadIndex - b.loadIndex;
      return tier(a) - tier(b) || (value(b) ?? -Infinity) - (value(a) ?? -Infinity) || a.loadIndex - b.loadIndex;
    });
  }

  function renderConfidence() {
    const panel = root.querySelector('#gpv-confidence-panel');
    panel.hidden = structures.length === 0;
    const body = root.querySelector('#gpv-metrics');
    body.replaceChildren();
    structures.forEach(entry => {
      const row = document.createElement('tr');
      const values = [
        displayName(entry),
        formatMetric(mean(entry.scores), 1),
        formatMetric(entry.confidence && entry.confidence.ptm),
        formatMetric(entry.confidence && entry.confidence.iptm),
        formatMetric(entry.confidence && entry.confidence.rankingScore),
        entry.rank === null || entry.rank === undefined ? '—' : String(entry.rank),
        Object.prototype.hasOwnProperty.call(entry.confidence || {}, 'hasClash') ? (entry.confidence.hasClash ? 'Yes' : 'No') : '—'
      ];
      values.forEach((value, index) => {
        const cell = document.createElement(index === 0 ? 'th' : 'td');
        cell.textContent = value;
        if (index > 0 && index < 6) cell.className = 'text-end';
        row.append(cell);
      });
      body.append(row);
    });
    drawPae(activeEntry());
    renderInteractions();
  }

  function paeColor(value, maximum) {
    const t = Math.max(0, Math.min(1, value / Math.max(1, maximum)));
    const low = [0, 83, 214];
    const high = [255, 219, 19];
    return low.map((channel, index) => Math.round(channel + (high[index] - channel) * t));
  }

  function drawPae(entry) {
    renderDomains(entry);
    renderLigandSites(entry);
    const panel = root.querySelector('#gpv-pae-panel');
    const plot = root.querySelector('#gpv-pae-plot');
    const matrix = entry && entry.confidence && entry.confidence.pae;
    if (!Array.isArray(matrix) || !matrix.length || !isMatrixRow(matrix[0])) {
      plot.hidden = true;
      renderInterfaceMetrics(entry);
      return;
    }
    plot.hidden = false;
    const canvas = root.querySelector('#gpv-pae');
    const context = canvas.getContext('2d');
    const size = matrix.length;
    const image = context.createImageData(canvas.width, canvas.height);
    const maximum = finiteNumber(entry.confidence.paeMaximum) || matrixMaximum(matrix);
    for (let y = 0; y < canvas.height; y += 1) {
      const row = matrix[Math.min(size - 1, Math.floor(y * size / canvas.height))] || [];
      for (let x = 0; x < canvas.width; x += 1) {
        const value = finiteNumber(row[Math.min(row.length - 1, Math.floor(x * row.length / canvas.width))]) || 0;
        const color = paeColor(value, maximum);
        const offset = (y * canvas.width + x) * 4;
        image.data[offset] = color[0];
        image.data[offset + 1] = color[1];
        image.data[offset + 2] = color[2];
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const layout = paeTokenLayout(entry);
    const chains = layout && !layout.mismatch ? layout.chainIds : [];
    context.save();
    context.strokeStyle = themeColor('--foreground', '#111827');
    context.globalAlpha = 0.7;
    context.lineWidth = 1;
    for (let index = 1; index < chains.length; index += 1) {
      if (chains[index] === chains[index - 1]) continue;
      const position = Math.round(index * canvas.width / size) + 0.5;
      context.beginPath();
      context.moveTo(position, 0);
      context.lineTo(position, canvas.height);
      context.moveTo(0, position);
      context.lineTo(canvas.width, position);
      context.stroke();
    }
    context.restore();
    canvas.dataset.entryId = String(entry.id);
    canvas.dataset.maximum = String(maximum);
    canvas.setAttribute('aria-label', 'Predicted aligned error heatmap for ' + entry.name + ', ' + size + ' by ' + size + ' tokens, maximum ' + maximum.toFixed(1) + ' angstroms');
    root.querySelector('#gpv-pae-detail').textContent = entry.name + ' · ' + size + ' × ' + size + ' tokens · maximum ' + maximum.toFixed(1) + ' Å'
      + (layout && layout.mismatch ? ' · residues not matched to rows: ' + layout.mismatch : '');
    renderInterfaceMetrics(entry);
  }

  function renderInterfaceMetrics(entry) {
    const panel = root.querySelector('#gpv-pae-panel');
    const wrap = root.querySelector('#gpv-interface-wrap');
    const body = root.querySelector('#gpv-interface-metrics');
    body.replaceChildren();
    const confidence = entry && entry.confidence || {};
    const iptm = confidence.chainPairIptm;
    const pae = confidence.chainPairPaeMin;
    const size = Math.max(Array.isArray(iptm) ? iptm.length : 0, Array.isArray(pae) ? pae.length : 0);
    const derivedChainIds = [...new Set(paeTokenIds(entry).chainIds)];
    /* Boltz and Chai-1 index their per-chain-pair ipTM by the model's chain order. */
    const modelChains = modelChainOrder(entry);
    const listed = chainOrderFromIds(confidence.chainIds);
    const chainIds = listed.length === size ? listed : derivedChainIds.length === size ? derivedChainIds : modelChains.length === size ? modelChains : derivedChainIds.length ? derivedChainIds : Array.from({ length: size }, (_, index) => String(index + 1));
    for (let i = 0; i < size; i += 1) {
      for (let j = i + 1; j < size; j += 1) {
        const row = document.createElement('tr');
        const values = [
          (chainIds[i] ?? i + 1) + '–' + (chainIds[j] ?? j + 1),
          formatMetric(iptm && iptm[i] && iptm[i][j]),
          formatMetric(pae && pae[i] && pae[i][j], 2)
        ];
        values.forEach((value, index) => {
          const cell = document.createElement(index === 0 ? 'th' : 'td');
          cell.textContent = value;
          if (index > 0) cell.className = 'text-end';
          row.append(cell);
        });
        body.append(row);
      }
    }
    /* Chai-1 scores chain pairs but keeps its PAE in memory; say so rather than show an empty map. */
    const note = root.querySelector('#gpv-interface-note');
    const withoutPae = confidence.predictor === 'Chai-1' && !Array.isArray(confidence.pae);
    note.hidden = !withoutPae;
    note.textContent = withoutPae ? 'Chai-1 writes per-chain-pair ipTM but does not save its PAE to disk, so this model has no PAE map.' : '';
    wrap.hidden = body.children.length === 0;
    panel.hidden = root.querySelector('#gpv-pae-plot').hidden && wrap.hidden;
  }

  async function sha256(textValue) {
    if (!globalThis.crypto || !crypto.subtle) return null;
    const bytes = new TextEncoder().encode(textValue);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function downloadBlob(contents, type, filename) {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function csvCell(value) {
    return '"' + String(value ?? '').replace(/"/g, '""') + '"';
  }

  function confidenceSourcesByEntry() {
    const sources = new Map(structures.map(entry => [entry.id, []]));
    confidenceAssets.forEach(asset => {
      structures.forEach(entry => { if (assetFitsEntry(asset, entry)) sources.get(entry.id).push(asset.name); });
    });
    return sources;
  }

  /* Per-residue pLDDT plot: one panel per chain, one line per displayed model,
     the four confidence bands shaded behind. */
  /* The models a chart is of: those shown, and in the synchronized multi-view every panel's model as
     well — displayedEntries() is the left panel alone there, and the profile plotted one model of two
     (FC4-11). */
  function profileEntries() {
    const shown = displayedEntries().filter(entry => entry.model);
    if (!root.querySelector('#gpv-side-by-side').checked) return shown;
    const panels = comparePanels.map(panel => entryById(panel.entryId)).filter(entry => entry && entry.model);
    return [...new Set([...shown, ...panels])];
  }
  /* `fit` lays the profile out at a given width with its text at a given size — { width, height,
     scale } in pixels, scale being the text size (1 = 11 px tick labels, the chart's smallest text) —
     for a composite cell or a print-plan export. The text is never shrunk to fit: the rows take the
     height they need (at least `height`) and the figure grows. The key is not drawn inside: the caller
     draws it with the figure legend's own drawer (plddtProfileKey), so a chart's key and its key file
     are one drawing. Without `fit` it is the 1200-unit page it has always been, with title and key. */
  function plddtProfileSvg(fit = null) {
    const entries = profileEntries().filter(entry => entry.scores.length).slice(0, 8);
    const chains = [...new Set(entries.flatMap(entry => residueRows(entry).map(row => row.chain)))].sort(compareChains).slice(0, 12);
    if (!entries.length || !chains.length) return null;
    const keyRow = !fit;
    let k = 1; let width = 1200; let left = 72; let right = 30; let top = 64; let rowHeight = 170; let gap = 40; let bottom = 40; let axisLabel = 52;
    if (fit) {
      left = 50; right = 12; top = 24; gap = 30; bottom = 26; axisLabel = 40;
      k = fit.scale;
      [left, right, top, gap, bottom, axisLabel] = [left, right, top, gap, bottom, axisLabel].map(value => value * k);
      width = fit.width;
      rowHeight = Math.max(40 * k, ((fit.height || 0) - top - bottom - (chains.length - 1) * gap) / chains.length);
    }
    const height = top + chains.length * rowHeight + (chains.length - 1) * gap + bottom;
    const ink = '#111827'; const muted = '#6b7280'; const grid = '#e5e7eb';
    const parts = [];
    const text = (x, y, value, size, anchor = 'start', weight = 400, fill = ink, extra = '') => '<text x="' + f(x) + '" y="' + f(y) + '" font-family="' + svgFont + '" font-size="' + f(size * k) + '" font-weight="' + weight + '" text-anchor="' + anchor + '" fill="' + fill + '"' + extra + '>' + svgEscape(value) + '</text>';
    if (!fit) parts.push('<g id="title">' + text(left, 32, provenanceValues().title || 'Per-residue pLDDT', 20, 'start', 600) + '</g>');
    if (keyRow) {
      const keyY = 34;
      parts.push('<g id="models">');
      let cursor = width - right;
      svgMeasure.font = '500 12px ' + svgFont;
      const keyLabels = entries.map(entry => clipText(displayName(entry), 30));
      /* A trace is a line, so its key swatch is a line in its colour. */
      [...entries].reverse().forEach((entry, reverseIndex) => {
        const label = keyLabels[entries.length - 1 - reverseIndex]; const labelWidth = svgMeasure.measureText(label).width;
        cursor -= labelWidth; parts.push(text(cursor, keyY, label, 12, 'start', 500));
        cursor -= 22; parts.push('<line x1="' + f(cursor) + '" x2="' + f(cursor + 16) + '" y1="' + f(keyY - 4) + '" y2="' + f(keyY - 4) + '" stroke="' + entry.color + '" stroke-width="2.5"/>'); cursor -= 12;
      });
      parts.push('</g>');
    }
    const plotWidth = width - left - right;
    chains.forEach((chain, index) => {
      const y0 = top + index * (rowHeight + gap);
      const rows = entries.map(entry => ({ entry, row: residueRows(entry).find(item => item.chain === chain) })).filter(item => item.row);
      const minResi = Math.min(...rows.map(item => item.row.residues[0].resi));
      const maxResi = Math.max(...rows.map(item => item.row.residues[item.row.residues.length - 1].resi));
      const x = resi => left + (maxResi === minResi ? 0 : (resi - minResi) / (maxResi - minResi) * plotWidth);
      const y = value => y0 + rowHeight - value / 100 * rowHeight;
      parts.push('<g id="chain-' + svgEscape(chain || 'none') + '">');
      plddtBands.forEach(([low, high, color]) => parts.push('<rect x="' + f(left) + '" y="' + f(y(high)) + '" width="' + f(plotWidth) + '" height="' + f(y(low) - y(high)) + '" fill="' + color + '" fill-opacity="0.12"/>'));
      /* A short row keeps the 0, 50 and 100 labels only; the band edges still have their grid lines. */
      const labelled = fit && rowHeight < 70 * k ? [0, 50, 100] : [0, 50, 70, 90, 100];
      [0, 50, 70, 90, 100].forEach(value => {
        parts.push('<line x1="' + f(left) + '" x2="' + f(left + plotWidth) + '" y1="' + f(y(value)) + '" y2="' + f(y(value)) + '" stroke="' + grid + '"/>');
        if (labelled.includes(value)) parts.push(text(left - 8 * k, y(value) + 4 * k, String(value), 11, 'end', 400, muted));
      });
      /* Ticks no closer than five label widths in a narrow cell. */
      const most = fit ? Math.max(3, Math.min(14, Math.floor(plotWidth / (40 * k)))) : 14;
      const step = [10, 20, 25, 50, 100, 200, 250, 500, 1000].find(candidate => (maxResi - minResi) / candidate <= most) || 1000;
      for (let resi = Math.ceil(minResi / step) * step; resi <= maxResi; resi += step) {
        parts.push('<line x1="' + f(x(resi)) + '" x2="' + f(x(resi)) + '" y1="' + f(y0 + rowHeight) + '" y2="' + f(y0 + rowHeight + 4 * k) + '" stroke="' + muted + '"/>');
        parts.push(text(x(resi), y0 + rowHeight + 17 * k, String(resi), 11, 'middle', 400, muted));
      }
      parts.push('<rect x="' + f(left) + '" y="' + f(y0) + '" width="' + f(plotWidth) + '" height="' + f(rowHeight) + '" fill="none" stroke="' + muted + '"/>');
      parts.push(text(left, y0 - 8 * k, chain ? 'Chain ' + chain : 'Chain —', fit ? 11 : 13, 'start', 600));
      parts.push(text(left - axisLabel, y0 + rowHeight / 2, 'pLDDT', 11, 'middle', 400, muted, ' transform="rotate(-90 ' + f(left - axisLabel) + ' ' + f(y0 + rowHeight / 2) + ')"'));
      rows.forEach(item => {
        const d = item.row.residues.map((atom, position) => (position ? 'L' : 'M') + f(x(atom.resi)) + ' ' + f(y(Math.max(0, Math.min(100, residueConfidence(item.entry, atom)))))).join(' ');
        parts.push('<path d="' + d + '" fill="none" stroke="' + item.entry.color + '" stroke-width="' + f((entries.length > 1 ? 1.6 : 2) * k) + '" stroke-linejoin="round"/>');
      });
      parts.push('</g>');
    });
    return { svg: svgDocument(width, height, '#ffffff', parts.join('\n')), width, height, entries };
  }
  /* The pLDDT bands the profiles shade, as drawn: the band colour at 12 % on white. */
  const plddtBands = [[0, 50, '#ff7d45', '<50'], [50, 70, '#ffdb13', '50–70'], [70, 90, '#65cbf3', '70–90'], [90, 100, '#0053d6', '≥90']];
  /* The profile's key, as a legend the figure legend's drawer takes (31 legendMetrics): one line per
     model in its colour, then the four shaded bands in the tint they are drawn in. Every model plotted
     is named — a key is where a reader learns which trace is which (FC4-10, FC4-11). */
  function plddtProfileKey(entries = profileEntries().filter(entry => entry.scores.length).slice(0, 8)) {
    if (!entries.length) return null;
    /* Named by what tells them apart ("model_0", "model_1"), as the model legend names them, every
       entry shortened alike; the full name is the entry's long form. */
    const names = distinguishingNames(entries.map(displayName));
    return { title: 'pLDDT', items: [...entries.map((entry, index) => [entry.color, names[index], displayName(entry) + ' (line)', 'solid', undefined, displayName(entry)]), ...plddtBands.map(([, , color, label]) => [mixHex(color, '#ffffff', 0.88), label, 'pLDDT ' + label + ' (shaded band)', 'band', color])] };
  }
  /* The RMSF profile's key: its trace, and the agreement bands as shaded behind it. */
  function rmsfProfileKey() {
    if (!ensembleSpread || !ensembleSpread.values.size) return null;
    return { title: 'Cα RMSF', items: [['#111827', 'RMSF, ' + ensembleSpread.count + ' models', 'Per-residue Cα RMSF across ' + ensembleSpread.count + ' aligned models (line)', 'solid'], ...agreementBands.map(([, color, label]) => [mixHex(color, '#ffffff', 0.88), label, label + ' (shaded band)', 'band', color])] };
  }
  /* A chart export at the Publish plan: the width, dpi, font and text size chosen there, the axis text
     at the chosen size (FC4-12) and the key above the chart, drawn by the figure legend's drawer. */
  function chartPlan() {
    const plan = exportDimensions(); const textPx = Math.max(10, figureBodyPx(figureScale(plan)));
    return { plan, textPx, width: plan.width, scale: textPx / 11, legendScale: textPx / 12 };
  }
  function chartWithKey(chart, legend, layout) {
    const palette = { paper: '#ffffff', ink: '#111827' };
    const inset = Math.round(layout.textPx * 0.6);
    const metrics = legend ? legendMetrics(svgMeasure, layout.legendScale, legend, false, chart.width - inset * 2) : null;
    const keyHeight = metrics ? Math.ceil(metrics.height + inset) : 0;
    const body = chart.svg.replace(/^[\s\S]*?<svg[^>]*>\n?/, '').replace(/<\/svg>\s*$/, '').replace(/<rect width="100%" height="100%" fill="#ffffff"\/>\n?/, '');
    const key = metrics ? svgLegend(inset + metrics.gap, inset - metrics.top, layout.legendScale, palette, legend, false, chart.width - inset * 2).markup : '';
    const height = Math.ceil(chart.height + keyHeight);
    return { svg: svgDocument(chart.width, height, '#ffffff', key + '\n<g transform="translate(0 ' + keyHeight + ')">' + body + '</g>'), width: chart.width, height, keyHeight };
  }
  function chartFigure(kind) {
    const layout = chartPlan();
    const fit = { width: layout.width, height: Math.round(layout.width / 3), scale: layout.scale };
    if (kind === 'rmsf') {
      if (!ensembleSpread || !ensembleSpread.values.size) return null;
      const chains = new Set([...ensembleSpread.values.keys()].map(tag => agreementTagParts(tag).chain)).size;
      /* rmsfProfileSvg (15) fits its text to the height it is given; give it the height that keeps the
         text at the chosen size. */
      fit.height = Math.max(fit.height, Math.ceil((24 + 26 + (Math.min(12, chains) - 1) * 30 + Math.min(12, chains) * 60) * layout.scale));
      const chart = rmsfProfileSvg(fit); if (!chart) return null;
      return { ...chartWithKey(chart, rmsfProfileKey(), layout), layout };
    }
    const chart = plddtProfileSvg(fit); if (!chart) return null;
    return { ...chartWithKey(chart, plddtProfileKey(chart.entries), layout), layout };
  }
  async function downloadChartFigure(kind, vector) {
    const made = chartFigure(kind);
    const noun = kind === 'rmsf' ? 'RMSF profile' : 'pLDDT profile'; const stem = kind === 'rmsf' ? 'rmsf-profile' : 'plddt-profile';
    if (!made) { announce(kind === 'rmsf' ? 'Align two or more models first (Compare → Align visible) to plot the RMSF' : 'No displayed model carries pLDDT scores', 'error'); return; }
    const plan = made.layout.plan;
    const size = made.width + ' × ' + made.height + (plan.dpi ? ' at ' + plan.dpi + ' dpi (' + plan.mm + ' mm wide), text ' + plan.points + ' pt' : '');
    if (vector) { downloadBlob(made.svg, 'image/svg+xml', exportFileName(stem, plan, 'svg')); updateStatus(noun + ' SVG downloaded · ' + size); return; }
    const image = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(made.svg));
    const canvas = document.createElement('canvas'); canvas.width = made.width; canvas.height = made.height;
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    downloadBlob(await pngWithDpi(canvas.toDataURL('image/png'), plan.dpi), 'image/png', exportFileName(stem, plan, 'png'));
    updateStatus(noun + ' PNG downloaded · ' + size);
  }

  function downloadProfileSvg() { return downloadChartFigure('plddt', true); }
  async function downloadProfilePng() { return downloadChartFigure('plddt', false); }

  function downloadConfidenceCsv() {
    if (!structures.length) { announce('Load a model before exporting confidence metrics', 'error'); return; }
    const sources = confidenceSourcesByEntry();
    const rows = [['model', 'source_archive', 'mean_plddt', 'ptm', 'iptm', 'ranking_score', 'rank', 'has_clash', 'confidence_sources']];
    structures.forEach(entry => {
      const confidence = entry.confidence || {};
      rows.push([entry.name, entry.collection ?? '', mean(entry.scores) ?? '', confidence.ptm ?? '', confidence.iptm ?? '', confidence.rankingScore ?? '', entry.rank ?? '', Object.prototype.hasOwnProperty.call(confidence, 'hasClash') ? confidence.hasClash : '', (sources.get(entry.id) || []).join('; ')]);
    });
    downloadBlob(rows.map(row => row.map(csvCell).join(',')).join('\n'), 'text/csv', 'protein-confidence-metrics.csv');
    announce('Confidence CSV downloaded');
  }

  function entriesById() {
    return new Map(structures.map(entry => [entry.id, entry]));
  }

  function displayName(entry) {
    return entry.label || entry.name;
  }

  function entryById(id) {
    return structures.find(entry => entry.id === id) || null;
  }

  function activeEntry() {
    if (root.querySelector('#gpv-side-by-side').checked) return structures.find(entry => entry.id === Number(root.querySelector('#gpv-left-model').value)) || structures[0] || null;
    return structures.find(entry => entry.id === activeId && entry.visible) || structures.find(entry => entry.visible) || structures[0] || null;
  }

  function displayedEntries() {
    if (root.querySelector('#gpv-side-by-side').checked) {
      const left = structures.find(entry => entry.id === Number(root.querySelector('#gpv-left-model').value));
      return left ? [left] : [];
    }
    const visible = structures.filter(entry => entry.visible);
    if (root.querySelector('#gpv-view-mode').value === 'single') {
      const active = activeEntry();
      return active && active.visible ? [active] : [];
    }
    return visible;
  }

  function selectToolTab(name) {
    root.querySelectorAll('[data-gpv-tab]').forEach(button => {
      const selected = button.dataset.gpvTab === name;
      button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1;
    });
    root.querySelectorAll('[data-gpv-panel]').forEach(panel => { panel.hidden = panel.dataset.gpvPanel !== name; });
    if (name === 'confidence') renderConfidence();
    if (name === 'annotate') renderAnnotationList();
  }

  function backgroundSpec() {
    const mode = root.querySelector('#gpv-background').value;
    if (mode === 'transparent') return { color: '#ffffff', alpha: 0 };
    if (mode === 'dark') return { color: '#101827', alpha: 1 };
    if (mode === 'custom') return { color: root.querySelector('#gpv-background-color').value, alpha: 1 };
    return { color: '#ffffff', alpha: 1 };
  }

  /* Silhouette outline and depth cueing are properties of a viewer, not of a model, so
     every viewer that shows the scene — main, panels, export — gets them from one place. */
  function applyViewStyle(target) {
    if (!target || typeof target.setViewStyle !== 'function') return;
    const mode = root.querySelector('#gpv-outline').value;
    const background = backgroundSpec();
    const dark = background.alpha > 0 && hexLuminance(background.color) < 0.45;
    try {
      target.setViewStyle(mode === 'none' ? { style: 'none' } : { style: 'outline', color: dark ? '#f8fafc' : '#111827', width: mode === 'bold' ? 0.12 : 0.06 });
      if (typeof target.enableFog === 'function') target.enableFog(root.querySelector('#gpv-fog').checked);
    } catch (error) { /* an engine without the feature keeps the plain view */ }
  }

  function applyAppearance() {
    const background = backgroundSpec();
    root.querySelector('#gpv-background-color').disabled = root.querySelector('#gpv-background').value !== 'custom';
    viewer.setBackgroundColor(background.color, background.alpha);
    if (typeof viewer.setProjection === 'function') viewer.setProjection(root.querySelector('#gpv-projection').value);
    applyViewStyle(viewer);
    comparePanels.forEach(panel => {
      if (!panel.viewer) return;
      panel.viewer.setBackgroundColor(background.color, background.alpha);
      if (typeof panel.viewer.setProjection === 'function') panel.viewer.setProjection(root.querySelector('#gpv-projection').value);
      applyViewStyle(panel.viewer);
      panel.viewer.render();
    });
    viewer.render();
  }

