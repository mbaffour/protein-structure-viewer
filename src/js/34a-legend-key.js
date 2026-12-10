  /* ---------- Legend key ----------
     The figure's colour key on its own: a small image of every entry with its exact colour and its
     name, to set beside a figure or in a multi-panel layout where the key belongs outside the
     panels, and a sentence naming each entry's colour in words to paste into the figure legend.
     Nothing here is stored: the key is drawn from legendItems('figure') at the moment it is asked
     for, so it follows the colour scheme, the models shown, their colours and the Figure labels —
     there is no copy to go stale. The image is drawn by the code that draws the legend on every
     exported figure (legendMetrics' rows walked by drawPlddtLegend, and by svgLegend for the SVG),
     at the figure's text scale and in its font, ink and background, wrapped or stacked exactly as the
     figure's own legend is — the embedded and the standalone key are one drawing. */

  /* Why there is no key, in the words the buttons' tooltips and the text box use; '' when there is. */
  function legendKeyUnavailable() {
    if (!structures.length) return 'Load a model first — the key names what the figure is coloured by.';
    if (legendItems('figure')) return '';
    if (root.querySelector('#gpv-color-mode').value === 'annotated' && root.querySelector('#gpv-legend-include-regions')?.checked === false) return 'Region swatches are off. Labels and colours on the structure are unchanged.';
    if (root.querySelector('#gpv-legend-regions-only')?.checked) return 'No named regions are drawn. Name a coloured selection or highlight, or colour by named domains.';
    const mode = root.querySelector('#gpv-color-mode').value;
    const shown = displayedEntries().filter(entry => entry.model);
    const reasons = {
      element: 'Element colouring has no colour key: every atom takes the colour of its element.',
      amino: 'Amino-acid colouring uses twenty colours and prints no key — Residue type or Charge colouring has one.',
      spectrum: 'A sequence spectrum is a ramp from the N- to the C-terminus, not a set of colours, so it has no key.',
      agreement: 'Model agreement is grey until the models are aligned (Compare → Align visible), so it has no key yet.',
      deviation: 'Cα deviation is grey until the models are aligned (Compare → Align visible), so it has no key yet.',
      plddt: 'The shown models carry no pLDDT and are drawn in their model colours, so pLDDT has no key.',
      structure: shown.length > 8 ? 'More than eight models are shown — too many for a per-model key.' : 'One model in its own colour needs no key — show two to eight models, or colour by chain.'
    };
    return reasons[mode] || 'This colour scheme has nothing for a key to name.';
  }

  /* "pLDDT: <50 (orange); 50–70 (yellow); 70–90 (light blue); ≥90 (dark blue)." Each entry as the
     key draws it (item[1], renamed by Figure labels), its colour as a word (colourName, 01), and
     the hex as well only where two entries share a word, so the sentence never names two colours
     alike. A key that stopped at '+N more' is written out in full here — the text has the room. */
  /* A line entry (a hydrogen bond or salt bridge drawn on the model) names its line as well:
     "Hydrogen bond (blue, dashed line)". */
  /* A heading (the coloured and highlighted residues, 2.53.0) starts a sentence of its own:
     "pLDDT: … (dark blue). Coloured: A 20–45 (orange)." */
  function legendKeyText(legend = legendItems('figure')) {
    if (!legend) return '';
    const entries = legend.full.filter(([, label, , line]) => line !== 'heading' && String(label || '').trim());
    /* A ramp is named by its ends: "N → C (blue to red ramp)". */
    /* A chart's shaded band is named by the colour it is a tint of: "<50 (orange shading)". */
    const words = entries.map(([color, , , line, base]) => (line === 'ramp' && Array.isArray(color) ? colourName(color[0]) + ' to ' + colourName(color[color.length - 1]) + ' ramp' : line === 'band' && base ? colourName(base) + ' shading' : colourName(color)));
    const shared = word => words.filter(other => other === word).length > 1;
    const colour = (color, word) => word + (shared(word) && /^#/.test(String(color)) ? ', ' + String(color).toLowerCase() : '');
    const line = item => (item[3] === 'solid' || item[3] === 'dashed' ? ', ' + item[3] + ' line' : '');
    /* A sentence names a model by its full display name (an entry's sixth element), not the cut-down
       form the drawn key uses to fit ("pdb", "barnase_barstar"); a Figure-labels rename still wins. */
    const clauses = [{ title: legend.title, parts: [] }];
    legend.full.forEach(item => {
      if (item[3] === 'heading') { clauses.push({ title: item[1], parts: [] }); return; }
      const index = entries.indexOf(item); if (index < 0) return;
      clauses[clauses.length - 1].parts.push((item[5] || item[1]) + ' (' + colour(item[0], words[index]) + line(item) + ')');
    });
    return clauses.filter(clause => clause.parts.length).map(clause => clause.title + ': ' + clause.parts.join('; ') + '.').join(' ');
  }

  /* The key exactly as the figure's own legend is laid out: the same text scale, the same width to
     wrap in and the same row or stack (furnitureLayout, 31) — so the standalone key and the one on the
     figure are one drawing, entry for entry, row for row, at one type size (FC4-7). Before 2.53.0 the
     figure's legend could be shrunk to fit and the key never was, so the two differed in size.
     (x, y) puts the legend's box at the image's top-left corner: the drawers paint it from
     (x − gap, y + top). */
  function legendKeyLayout(measure) {
    const plan = exportDimensions(); const scale = figureScale(plan);
    const placed = furnitureLayout(plan.width, plan.height, scale, null, figurePalette(), true);
    const available = placed.legendAvailable; const vertical = placed.vertical;
    const metrics = legendMetrics(measure, scale, 'figure', vertical, available);
    if (!metrics) return null;
    return { plan, scale, available, vertical, metrics, x: metrics.gap, y: -metrics.top, width: Math.ceil(metrics.boxWidth), height: Math.ceil(metrics.height) };
  }
  /* The figure's ink and paper. On a transparent figure the key stays transparent: the paper panel
     the figure puts behind its legend (to keep it legible over the molecule) has nothing to cover
     here, so it is drawn in no colour. */
  function legendKeyPalette(vector) {
    const palette = figurePalette();
    return backgroundSpec().alpha ? palette : { ...palette, paper: vector ? 'none' : 'rgba(0, 0, 0, 0)' };
  }
  function legendKeyCanvas() {
    const canvas = document.createElement('canvas'); const context = canvas.getContext('2d');
    const layout = legendKeyLayout(context); if (!layout) return null;
    canvas.width = layout.width; canvas.height = layout.height;
    const background = backgroundSpec();
    if (background.alpha) { context.fillStyle = background.color; context.fillRect(0, 0, canvas.width, canvas.height); }
    drawPlddtLegend(context, layout.x, layout.y, layout.scale, legendKeyPalette(false), 'figure', false, layout.vertical, layout.available);
    return { canvas, layout };
  }
  function legendKeySvg() {
    const layout = legendKeyLayout(svgMeasure); if (!layout) return null;
    const background = backgroundSpec();
    const legend = svgLegend(layout.x, layout.y, layout.scale, legendKeyPalette(true), 'figure', layout.vertical, layout.available);
    return { svg: svgDocument(layout.width, layout.height, background.alpha ? background.color : null, legend.markup), layout };
  }
  /* The raster key in a figure format, encoded as the figure is: the resolution in a PNG or TIFF,
     the physical page in a PDF, flattened onto the paper for JPEG and WebP (which have no alpha). */
  async function legendKeyImage(key = 'png') {
    const drawn = legendKeyCanvas(); if (!drawn) return null;
    return encodeKeyCanvas(drawn.canvas, drawn.layout, key);
  }
  async function encodeKeyCanvas(canvas, layout, key = 'png') {
    const plan = layout.plan; const uri = canvas.toDataURL('image/png');
    if (key === 'png') return { blob: await pngWithDpi(uri, plan.dpi), extension: 'png', label: 'PNG', layout };
    if (key === 'tiff') return { blob: await tiffFromImage(uri, plan.dpi || 96), extension: 'tiff', label: 'TIFF', layout };
    if (key === 'pdf') return { blob: (await pdfFromImage(uri, plan)).blob, extension: 'pdf', label: 'PDF', layout };
    const format = imageFormats[key];
    const flat = document.createElement('canvas'); flat.width = canvas.width; flat.height = canvas.height;
    const context = flat.getContext('2d');
    context.fillStyle = figurePalette().paper; context.fillRect(0, 0, flat.width, flat.height); context.drawImage(canvas, 0, 0);
    const blob = await encodeCanvas(flat, format.mime, 0.95);
    if (!blob) throw new Error('this browser could not encode the image');
    const fellBack = blob.type !== format.mime;
    return { blob, extension: fellBack ? 'png' : format.extension, label: fellBack ? 'PNG' : format.label, fellBack, layout };
  }
  function legendKeyFileName(extension) {
    const title = provenanceValues().title.replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '');
    return (title || 'protein-figure') + '-legend-key.' + extension;
  }

  async function downloadLegendKey(vector = false) {
    const reason = legendKeyUnavailable();
    if (reason) { announce('No legend key to download: ' + reason, 'error'); return; }
    const button = root.querySelector(vector ? '#gpv-legend-key-svg' : '#gpv-legend-key');
    button.disabled = true;
    try {
      const entries = legendItems('figure').items.filter(item => item[3] !== 'heading').length; const count = entries + ' entr' + (entries === 1 ? 'y' : 'ies');
      if (vector) {
        const made = legendKeySvg();
        downloadBlob(made.svg, 'image/svg+xml', legendKeyFileName('svg'));
        announce('Legend key SVG downloaded · ' + count + ' · ' + made.layout.width + ' × ' + made.layout.height + ' · editable text');
      } else {
        const made = await legendKeyImage(imageFormat());
        const plan = made.layout.plan;
        downloadBlob(made.blob, made.blob.type, legendKeyFileName(made.extension));
        announce('Legend key ' + made.label + ' downloaded · ' + count + ' · ' + made.layout.width + ' × ' + made.layout.height + (plan.dpi ? ' at ' + plan.dpi + ' dpi, the figure’s text size' : '') + (made.fellBack ? ' · this browser cannot write ' + imageFormats[imageFormat()].label + ', so a PNG was saved instead' : ''));
      }
    } catch (error) {
      announce('Could not draw the legend key: ' + error.message, 'error');
    } finally { renderLegendKey(); }
  }

  /* Called from renderScreenLegend (31), which every change to the key passes through. The buttons'
     tooltips carry the reason when there is no key, and so does the text box, where it can be read
     without hovering a greyed-out button. */
  function renderLegendKey() {
    const reason = legendKeyUnavailable();
    ['#gpv-legend-key', '#gpv-legend-key-svg'].forEach(selector => {
      const button = root.querySelector(selector);
      if (!button.dataset.keyTip) button.dataset.keyTip = button.dataset.tooltip || '';
      button.disabled = Boolean(reason);
      button.dataset.tooltip = reason ? 'No legend key: ' + reason : button.dataset.keyTip;
    });
    root.querySelector('#gpv-legend-key-copy').disabled = Boolean(reason);
    const field = root.querySelector('#gpv-legend-key-text');
    field.value = reason ? '' : legendKeyText();
    field.placeholder = reason;
  }

  root.querySelector('#gpv-legend-key').addEventListener('click', () => { downloadLegendKey(false); });
  root.querySelector('#gpv-legend-key-svg').addEventListener('click', () => { downloadLegendKey(true); });
  root.querySelector('#gpv-legend-key-copy').addEventListener('click', () => {
    renderLegendKey();
    const text = root.querySelector('#gpv-legend-key-text').value;
    if (text) copyTextOrShow(text, 'Legend text copied — every key entry with its colour in words', 'the legend text');
  });
  /* A distance or angle added, removed, recoloured or re-dashed redraws the measurement list; the key's
     entries for plain measurements follow it, so the key and its text are never a stale copy. */
  if (typeof MutationObserver === 'function') new MutationObserver(() => renderScreenLegend()).observe(root.querySelector('#gpv-measurement-list'), { childList: true, subtree: true });
  /* A faded model's swatch is its tint on the paper, so a new background can change its colour word. */
  ['#gpv-background', '#gpv-background-color'].forEach(selector => root.querySelector(selector).addEventListener('change', renderLegendKey));

  /* ---------- Figure key: the key of a multi-panel figure ----------
     The built figure, the composite, the comparison and the per-model figure each get Download figure
     key (FC4-10): one image holding a block per distinct key, each headed by the letters of the panels
     it applies to, drawn by the drawer of the figure's own legends at the figure's text size and in
     the width the panel gives its legend — so a panel's key and its block are one drawing — plus a
     text starter per block. One press, one ZIP: the key in the Figure format, the key as SVG, and the
     legend text. Nothing is stored: the blocks are worked out on the press from the panels as they
     are now (a built figure's views applied one by one, as its download does), never a copy. */
  function figureKeyCopy(legend) {
    if (!legend) return null;
    const copy = item => [...item];
    return { title: legend.title, items: legend.items.map(copy), full: (legend.full || legend.items).map(copy) };
  }
  /* Panels with the same key share a block: "A, C". */
  function figureKeyGroup(entries) {
    const blocks = [];
    entries.forEach(({ panel, legend, available, vertical = false }) => {
      if (!legend || !legend.items.length) return;
      const signature = JSON.stringify([legend.title, legend.items, Math.round(available), vertical]);
      const same = blocks.find(block => block.signature === signature);
      if (same) same.panels.push(panel); else blocks.push({ signature, panels: [panel], legend, available, vertical });
    });
    return blocks;
  }
  const figureKeyKinds = {
    builder: { button: '#gpv-builder-key', partner: '#gpv-builder-svg', noun: 'built figure', stem: 'protein-figure' },
    composite: { button: '#gpv-composite-key', partner: '#gpv-composite', noun: 'composite figure', stem: 'protein-composite' },
    comparison: { button: '#gpv-compare-key', partner: '#gpv-compare-image', noun: 'comparison figure', stem: 'protein-comparison' },
    models: { button: '#gpv-model-panels-key', partner: '#gpv-model-panels', noun: 'per-model figure', stem: 'protein-models' }
  };
  /* The blocks of one figure. The builder applies each ticked view and puts the screen back, so the
     caller holds the export lock around this (beginExport) and announces after it returns. */
  function figureKeyBlocks(kind) {
    const plan = exportDimensions(); const scale = figureScale(plan); const palette = figurePalette();
    const letter = index => String.fromCharCode(65 + index);
    if (kind === 'builder') {
      const panels = figurePanelsSelected(); if (!panels.length) return [];
      /* Each view applied in turn for its legend, then laid out exactly as the download lays the
         legends out (35 builderLegendLayout): one shared key at the figure's width, or each panel's at
         its band's width — so the key and the figure's legends are one drawing. */
      const legends = [];
      const restore = captureViewState();
      try {
        panels.forEach(view => { applyViewState(view, { panels: false }); legends.push(figureKeyCopy(legendItems('figure'))); });
      } finally { applyViewState(restore, { panels: false }); }
      /* With the builder's legends switched off the key still lists what the panels draw, laid out as
         the figure would place it. */
      const layout = figureLayout(panels.length, panels);
      const placed = builderLegendLayout(legends, { ...layout, options: { ...layout.options, legends: true } }).placed;
      const entries = placed.flatMap(item => item.panels.map(panel => ({ panel, legend: item.legend, available: item.available, vertical: false })));
      return figureKeyGroup(entries);
    }
    if (kind === 'composite') {
      const entry = activeEntry(); if (!entry || !entry.model) return [];
      const columns = Math.max(1, Math.min(3, Number(root.querySelector('#gpv-composite-columns').value) || 2));
      const cell = plan.dpi ? Math.max(1, Math.floor(plan.width / columns)) : Math.max(300, Math.floor(plan.width / columns));
      const cellHeight = Math.round(cell / (plan.width / plan.height)); const box = cell - 2 * Math.round(cell * 0.03);
      const placed = furnitureLayout(cell, cellHeight, scale, null, palette, true);
      const entries = [{ panel: 'A', legend: figureKeyCopy(legendItems('figure')), available: placed.legendAvailable, vertical: placed.vertical }];
      const chartAvailable = box - Math.round(figureBodyPx(scale) * 1.2); const notes = [];
      compositePanelKinds().forEach((panel, index) => {
        const at = letter(index + 1);
        if (panel === 'contacts') notes.push('Panel ' + at + ' — the contact map carries its own colour bar.');
        if (panel === 'pae') entries.push({ panel: at, legend: figureKeyCopy(paeKey(entry)), available: chartAvailable });
        if (panel === 'profile') entries.push({ panel: at, legend: figureKeyCopy(plddtProfileKey()), available: chartAvailable });
        if (panel === 'rmsf') entries.push({ panel: at, legend: figureKeyCopy(rmsfProfileKey()), available: chartAvailable });
        if (panel === 'matrix') entries.push({ panel: at, legend: figureKeyCopy(rmsdMatrixKey()), available: chartAvailable });
        if (panel === 'architecture') { const model = architectureModel(entry); if (model) entries.push({ panel: at, legend: figureKeyCopy({ title: 'Domains' + (model.source === 'pae' ? ' (PAE, heuristic)' : ''), items: model.items.map(item => [item.color, item.name]) }), available: chartAvailable }); }
      });
      const blocks = figureKeyGroup(entries); blocks.notes = notes;
      return blocks;
    }
    const panes = kind === 'comparison' ? comparisonPanes() : modelPanelEntries().map(entry => ({ entry }));
    if (panes.length < 2) return [];
    const layout = panelFigureLayout(panes, kind === 'models');
    const legend = figureKeyCopy(legendItems('comparison'));
    /* In model colours each panel draws one model in its own colour, which the panel's caption names:
       its block keys that colour, so the key still says what every colour on the figure is. */
    const paper = backgroundSpec().alpha === 0 ? '#ffffff' : backgroundSpec().color;
    const own = pane => (root.querySelector('#gpv-color-mode').value === 'structure' ? figureKeyCopy({ title: 'Model', items: [[pane.entry.faded ? mixHex(pane.entry.color, paper, 0.72) : pane.entry.color, displayName(pane.entry)]] }) : null);
    /* Coloured and highlighted residues (2.53.0) under model colours: each panel's block keys its model's
       colour and the residues coloured or highlighted in that panel alone, so one painted model does not take the other panels' model
       entries away, nor list its rows under them. */
    const coloured = (legendItems('comparison') || { items: [] }).items.some(item => item[7] === 'coloured' || item[7] === 'highlighted');
    const paneLegend = pane => {
      const mine = own(pane); if (!mine || !coloured) return legend || mine;
      const saved = panelLegendIds; let theirs = null;
      try { panelLegendIds = new Set([pane.entry.id]); theirs = legendItems('comparison'); } finally { panelLegendIds = saved; }
      if (!theirs) return mine;
      const heading = [null, theirs.title, theirs.title, 'heading', undefined, undefined, undefined, theirs.defaults && theirs.defaults.set];
      return figureKeyCopy({ title: mine.title, items: [...mine.items, heading, ...theirs.items], full: [...mine.full, heading, ...theirs.full] });
    };
    return figureKeyGroup(panes.map((pane, index) => ({ panel: letter(index), legend: paneLegend(pane), available: layout.width - layout.inset * 2 })));
  }
  /* The RMSD matrix's key: its colour ramp and which model is the medoid. */
  function rmsdMatrixKey() {
    if (!rmsdMatrix) return null;
    const maximum = rmsdMatrixMaximum(); const medoid = rmsdMedoid();
    return { title: 'Cα RMSD' + (medoid ? ' (★ medoid: ' + rmsdMatrix.short[medoid.index] + ')' : ''), items: [[[0, 0.25, 0.5, 0.75, 1].map(t => gradientColor(dataScales.heat, t)), '0–' + maximum.toFixed(maximum < 1 ? 2 : 1) + ' Å', 'Pairwise Cα RMSD, 0 to ' + maximum.toFixed(2) + ' Å', 'ramp']] };
  }
  /* Blocks stacked down the page: the panel letters in bold at the text size, the legend under them
     wrapped at the width its panel gives it. */
  function figureKeyLayout(blocks, measure) {
    const plan = exportDimensions(); const scale = figureScale(plan); const font = figureBodyPx(scale);
    let y = 0; let width = 0;
    const placed = blocks.map(block => {
      const metrics = legendMetrics(measure, scale, block.legend, block.vertical, block.available);
      const heading = (block.panels.length === 1 ? 'Panel ' : 'Panels ') + block.panels.join(', ');
      measure.font = '700 ' + font + 'px ' + figureFont();
      const headingHeight = Math.round(font * 1.6); const top = y;
      width = Math.max(width, Math.ceil(metrics.boxWidth), Math.ceil(measure.measureText(heading).width + metrics.gap * 2));
      y += headingHeight + Math.ceil(metrics.height) + Math.round(font * 0.6);
      return { block, metrics, heading, headingY: top + headingHeight / 2, x: metrics.gap, y: top + headingHeight - metrics.top };
    });
    return { plan, scale, font, placed, width: Math.max(1, width), height: Math.max(1, y) };
  }
  function figureKeyText(blocks) {
    return [...blocks.map(block => (block.panels.length === 1 ? 'Panel ' : 'Panels ') + block.panels.join(', ') + ' — ' + legendKeyText(block.legend)), ...(blocks.notes || [])].join('\n');
  }
  async function downloadFigureKey(kind) {
    const spec = figureKeyKinds[kind];
    if (typeof JSZip === 'undefined') { announce('The ZIP writer did not load. Refresh the page and try again.', 'error'); return; }
    const finish = beginExport(); if (!finish) return;
    let outcome = null;
    try {
      const blocks = figureKeyBlocks(kind);
      if (!blocks.length) { outcome = ['No figure key: the ' + spec.noun + ' has no colours or lines to key yet', 'error']; return; }
      const palette = legendKeyPalette(false); const background = backgroundSpec();
      const canvas = document.createElement('canvas'); const context = canvas.getContext('2d');
      const layout = figureKeyLayout(blocks, context);
      canvas.width = layout.width; canvas.height = layout.height;
      if (background.alpha) { context.fillStyle = background.color; context.fillRect(0, 0, canvas.width, canvas.height); }
      const svgParts = [];
      const vectorPalette = legendKeyPalette(true);
      layout.placed.forEach(item => {
        context.save(); context.fillStyle = palette.ink; context.font = '700 ' + layout.font + 'px ' + figureFont(); context.textBaseline = 'middle'; context.textAlign = 'left';
        context.fillText(item.heading, item.x, item.headingY); context.restore();
        drawPlddtLegend(context, item.x, item.y, layout.scale, palette, item.block.legend, false, item.block.vertical, item.block.available);
        svgParts.push('<text x="' + f(item.x) + '" y="' + f(item.headingY) + '" dominant-baseline="central" font-family="' + svgFont + '" font-size="' + f(layout.font) + '" font-weight="700" fill="' + vectorPalette.ink + '">' + svgEscape(item.heading) + '</text>');
        svgParts.push(svgLegend(item.x, item.y, layout.scale, vectorPalette, item.block.legend, item.block.vertical, item.block.available).markup.replace('<g id="legend">', '<g class="legend" data-panels="' + svgEscape(item.block.panels.join(',')) + '">'));
      });
      const image = await encodeKeyCanvas(canvas, layout, imageFormat());
      const svg = svgDocument(layout.width, layout.height, background.alpha ? background.color : null, svgParts.join('\n'));
      const text = figureKeyText(blocks);
      const zip = new JSZip(); const stem = spec.stem + '-key';
      zip.file(stem + '.' + image.extension, image.blob); zip.file(stem + '.svg', svg); zip.file(stem + '-legend-text.txt', text + '\n');
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'application/zip', exportFileName(stem, layout.plan, 'zip'));
      lastFigureKey = { kind, text, blocks: blocks.map(block => ({ panels: block.panels, title: block.legend.title, items: block.legend.items.map(item => item[1]) })), svg };
      outcome = ['Figure key downloaded · ' + blocks.length + ' key' + (blocks.length === 1 ? '' : 's') + ' (' + blocks.map(block => block.panels.join(', ') + ': ' + block.legend.title).join('; ') + ') · ' + layout.width + ' × ' + layout.height + (layout.plan.dpi ? ' at ' + layout.plan.dpi + ' dpi, the figure’s text size' : '') + ' · ZIP with the key as ' + image.label + ' and SVG, and the legend text per panel'];
    } catch (error) {
      outcome = ['Could not draw the figure key: ' + error.message, 'error'];
    } finally {
      finish();
      if (outcome) announce(...outcome);
    }
  }
  /* The last figure key made, for the regression suite to read. */
  let lastFigureKey = null;
  /* Each figure's key button is usable exactly when that figure's own download is. */
  Object.entries(figureKeyKinds).forEach(([kind, spec]) => {
    const button = root.querySelector(spec.button); const partner = root.querySelector(spec.partner);
    if (!button || !partner) return;
    button.addEventListener('click', () => { downloadFigureKey(kind); });
    const follow = () => { button.disabled = partner.disabled; };
    follow();
    if (typeof MutationObserver === 'function') new MutationObserver(follow).observe(partner, { attributes: true, attributeFilter: ['disabled'] });
  });
