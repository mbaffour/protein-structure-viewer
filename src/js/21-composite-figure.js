  /* ---------- Composite figure ----------
     The 3D view and the confidence panels a paper puts beside it — PAE heatmap, pLDDT profile,
     contact map — stitched into one lettered figure at the chosen print size. Each panel is
     rendered fresh at output resolution; nothing is scaled up from the screen. */
  function compositeAvailability() {
    const entry = activeEntry();
    const shown = displayedEntries().filter(item => item.model);
    return {
      pae: Boolean(entry && entry.confidence && Array.isArray(entry.confidence.pae) && entry.confidence.pae.length),
      profile: shown.some(item => item.scores.length),
      /* The All distances view is a figure even when no pair is within the cutoff. */
      contacts: Boolean(contactResult && entry && contactResult.entryId === entry.id && (contactResult.pairs.size || contactResult.view === 'distances')),
      architecture: Boolean(entry && architectureModel(entry)),
      matrix: Boolean(rmsdMatrix && rmsdMatrix.names.length >= 2),
      rmsf: Boolean(ensembleSpread && ensembleSpread.values.size)
    };
  }

  /* The chart panels a composite draws after the 3D view, in the order it draws them (B, C, …). */
  function compositePanelKinds() {
    const available = compositeAvailability();
    return ['pae', 'profile', 'contacts', 'rmsf', 'matrix', 'architecture'].filter(kind => available[kind] && root.querySelector('#gpv-composite-' + (kind === 'profile' ? 'profile' : kind)).checked);
  }

  function renderCompositeControls() {
    const available = compositeAvailability();
    /* A switch that cannot be drawn shows unticked — ticked and greyed out read as "included", and in
       the dark theme looked on (FC4-16). What the user chose is kept in data-wish and comes back when
       the panel can be drawn again. The pLDDT profile, until it is touched, is ticked only when every
       shown model carries pLDDT: among crystal structures one AlphaFold trace is a panel nobody asked
       for, and tutorial 3's two ticks are then exactly what the figure holds. */
    const shown = displayedEntries().filter(item => item.model);
    [['#gpv-composite-pae', available.pae], ['#gpv-composite-profile', available.profile], ['#gpv-composite-contacts', available.contacts], ['#gpv-composite-architecture', available.architecture], ['#gpv-composite-matrix', available.matrix], ['#gpv-composite-rmsf', available.rmsf]].forEach(([selector, ok]) => {
      const control = root.querySelector(selector);
      if (!control.dataset.wishBound) {
        control.dataset.wishBound = '1'; control.dataset.wish = String(control.checked);
        control.addEventListener('change', () => { control.dataset.wish = String(control.checked); control.dataset.touched = '1'; });
      }
      let wish = control.dataset.wish === 'true';
      if (selector === '#gpv-composite-profile' && !control.dataset.touched) wish = shown.length > 0 && shown.every(item => item.scores.length);
      control.disabled = !ok; control.checked = ok && wish;
      control.closest('label').title = ok ? '' : 'Not available for the current model';
    });
    root.querySelector('#gpv-composite').disabled = structures.length === 0;
    /* Runs a tick after every restyle, so a figure rendering panel by panel would enable it again. */
    holdExportButtons();
  }

  /* The heatmap with a colour bar beside it when `font` (its label size in pixels) is given: a PAE
     panel with no key left the reader to guess what dark meant. */
  function drawPaePanel(entry, size, font = 0, palette = figurePalette()) {
    const matrix = entry.confidence.pae; const n = matrix.length;
    const barWidth = font ? Math.round(font * 0.9) : 0; const barArea = font ? Math.round(font * 4.6) : 0;
    const canvas = document.createElement('canvas'); canvas.width = size + barArea; canvas.height = size;
    const context = canvas.getContext('2d'); const image = context.createImageData(size, size);
    const maximum = finiteNumber(entry.confidence.paeMaximum) || matrixMaximum(matrix);
    for (let y = 0; y < size; y += 1) {
      const row = matrix[Math.min(n - 1, Math.floor(y * n / size))] || [];
      for (let x = 0; x < size; x += 1) {
        const value = finiteNumber(row[Math.min(row.length - 1, Math.floor(x * row.length / size))]) || 0;
        const color = paeColor(value, maximum); const offset = (y * size + x) * 4;
        image.data[offset] = color[0]; image.data[offset + 1] = color[1]; image.data[offset + 2] = color[2]; image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const chains = paeTokenIds(entry).chainIds;
    context.strokeStyle = '#111827'; context.globalAlpha = 0.7; context.lineWidth = Math.max(1, size / 600);
    for (let index = 1; index < chains.length; index += 1) {
      if (chains[index] === chains[index - 1]) continue;
      const position = Math.round(index * size / n) + 0.5;
      context.beginPath(); context.moveTo(position, 0); context.lineTo(position, size); context.moveTo(0, position); context.lineTo(size, position); context.stroke();
    }
    context.globalAlpha = 1;
    if (font) {
      context.fillStyle = palette.paper; context.fillRect(size, 0, barArea, size);
      const x = size + Math.round(font * 0.7); const top = Math.round(font * 1.8); const bottom = size - Math.round(font * 0.8); const span = bottom - top;
      for (let row = 0; row < span; row += 1) { const color = paeColor(maximum * (1 - row / Math.max(1, span - 1)), maximum); context.fillStyle = 'rgb(' + color[0] + ',' + color[1] + ',' + color[2] + ')'; context.fillRect(x, top + row, barWidth, 1); }
      context.strokeStyle = palette.ink; context.lineWidth = Math.max(1, font / 14); context.strokeRect(x, top, barWidth, span);
      context.fillStyle = palette.ink; context.font = '500 ' + font + 'px ' + figureFont(); context.textBaseline = 'middle'; context.textAlign = 'left';
      context.fillText(maximum.toFixed(0), x + barWidth + Math.round(font * 0.3), top);
      context.fillText('0', x + barWidth + Math.round(font * 0.3), bottom);
      context.fillText('Å', x, Math.round(font * 0.8));
    }
    return { canvas, caption: 'Predicted aligned error, ' + n + ' × ' + n + ' tokens, 0 Å (blue) to ' + maximum.toFixed(1) + ' Å (yellow)' };
  }

  /* The PAE heat map as a figure: the map, residue ticks and titles on both axes, chain boundaries
     named, and the colour bar in Å — every piece of text at `textPx`, the figure's text size. The
     PAE PNG used to be the 420-pixel screen canvas, with no scale, axis or resolution (FC4-8). */
  function paeFigureCanvas(entry, width, textPx, palette = figurePalette()) {
    const n = entry.confidence.pae.length;
    const left = Math.round(textPx * 4.2); const top = Math.round(textPx * 0.8); const bottom = Math.round(textPx * 3.4); const barArea = Math.round(textPx * 4.6);
    const size = Math.max(40, Math.floor(width - left - barArea - textPx * 0.5));
    const map = drawPaePanel(entry, size, Math.round(textPx * 100) / 100, palette);
    const canvas = document.createElement('canvas'); canvas.width = Math.ceil(left + map.canvas.width + textPx * 0.5); canvas.height = Math.ceil(top + size + bottom);
    const context = canvas.getContext('2d');
    context.fillStyle = palette.paper; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(map.canvas, left, top);
    context.strokeStyle = palette.ink; context.lineWidth = Math.max(1, textPx / 14); context.strokeRect(left, top, size, size);
    const tokens = paeTokenIds(entry); const residues = tokens.residueIds || []; const chains = tokens.chainIds || [];
    const label = index => String(residues[index] !== undefined ? residues[index] : index + 1);
    context.fillStyle = palette.ink; context.font = '500 ' + textPx + 'px ' + figureFont();
    /* Ticks no closer than four label widths. */
    context.textBaseline = 'top'; context.textAlign = 'center';
    const most = Math.max(2, Math.floor(size / (textPx * 4)));
    const step = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find(candidate => n / candidate <= most) || 5000;
    for (let index = step - 1; index < n; index += step) {
      const at = (index + 0.5) * size / n;
      context.fillRect(left + at, top + size, Math.max(1, textPx / 14), textPx * 0.3);
      context.fillText(label(index), left + at, top + size + textPx * 0.4);
      context.save(); context.textAlign = 'right'; context.textBaseline = 'middle';
      context.fillRect(left - textPx * 0.3, top + at, textPx * 0.3, Math.max(1, textPx / 14));
      context.fillText(label(index), left - textPx * 0.4, top + at); context.restore();
    }
    /* Chain names at the centre of each chain's block, under the ticks. */
    const blocks = []; chains.forEach((chain, index) => { if (!blocks.length || blocks[blocks.length - 1].chain !== chain) blocks.push({ chain, start: index, end: index }); else blocks[blocks.length - 1].end = index; });
    const chainText = blocks.length > 1 ? blocks.map(block => block.chain).join(' · ') : '';
    context.textAlign = 'center'; context.textBaseline = 'top';
    context.fillText('Scored residue' + (blocks.length > 1 ? ' (chains ' + chainText + ')' : ''), left + size / 2, top + size + textPx * 1.9);
    context.save(); context.translate(textPx * 0.9, top + size / 2); context.rotate(-Math.PI / 2); context.textBaseline = 'middle'; context.fillText('Aligned residue', 0, 0); context.restore();
    return { canvas, caption: map.caption, size, maximum: finiteNumber(entry.confidence.paeMaximum) || matrixMaximum(entry.confidence.pae) };
  }
  /* The PAE heat map's key: its colour ramp, 0 to the maximum, in Å. */
  function paeKey(entry) {
    if (!entry || !entry.confidence || !Array.isArray(entry.confidence.pae) || !entry.confidence.pae.length) return null;
    const maximum = finiteNumber(entry.confidence.paeMaximum) || matrixMaximum(entry.confidence.pae);
    const colours = [0, 0.25, 0.5, 0.75, 1].map(t => { const c = paeColor(maximum * t, maximum); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); });
    return { title: 'PAE', items: [[colours, '0–' + maximum.toFixed(0) + ' Å', 'Predicted aligned error, 0 Å (blue) to ' + maximum.toFixed(1) + ' Å (yellow)', 'ramp']] };
  }
  async function downloadPaeFigure() {
    const entry = activeEntry();
    if (!entry || !paeKey(entry)) { announce('This model has no PAE to draw', 'error'); return; }
    const layout = chartPlan(); const plan = layout.plan;
    const made = paeFigureCanvas(entry, layout.width, layout.textPx);
    downloadBlob(await pngWithDpi(made.canvas.toDataURL('image/png'), plan.dpi), 'image/png', exportFileName('predicted-aligned-error', plan, 'png'));
    updateStatus('PAE figure PNG downloaded · ' + made.canvas.width + ' × ' + made.canvas.height + (plan.dpi ? ' at ' + plan.dpi + ' dpi (' + Math.round(made.canvas.width / plan.dpi * 25.4) + ' mm wide), text ' + plan.points + ' pt' : '') + ' · colour bar in Å, residue axes');
  }

  /* The caption strip under a row of panels, as the figure builder lays it out (35): the letter in bold
     at 1.3 × the text size, the caption at the text size wrapped onto up to three lines, the strip as
     tall as the longest caption needs. The text size is the one chosen for print — before 2.52.0 the
     composite, comparison and per-model figures sized it from the cell, 3–5 pt at 85 mm. */
  function figureCaptionLayout(captions, cellWidth, fontPx) {
    const inset = Math.round(cellWidth * 0.025);
    furnitureMeasure.font = '700 ' + Math.round(fontPx * 1.3) + 'px ' + figureFont();
    const letterWidth = furnitureMeasure.measureText('W').width + fontPx * 0.8;
    const width = Math.max(fontPx * 3, cellWidth - inset * 2 - letterWidth);
    furnitureMeasure.font = '500 ' + fontPx + 'px ' + figureFont();
    const cut = [];
    const lines = captions.map((caption, index) => {
      const wrapped = wrapText(furnitureMeasure, caption, width).map(line => truncateToWidth(furnitureMeasure, line, width));
      if (wrapped.length <= 3) return wrapped.length ? wrapped : [''];
      cut.push(String.fromCharCode(65 + index));
      return [wrapped[0], wrapped[1], truncateToWidth(furnitureMeasure, wrapped.slice(2).join(' '), width)];
    });
    const most = Math.max(1, ...lines.map(item => item.length));
    return { fontPx, inset, letterWidth, width, lines, height: Math.round(fontPx * (0.9 + 1.3 * most)), cut };
  }
  function figureCaptionsCutNote(layout) {
    return layout.cut.length ? ' · caption' + (layout.cut.length === 1 ? ' of panel ' : 's of panels ') + layout.cut.join(', ') + ' shortened to fit three lines' : '';
  }
  /* (x, top) is the left edge of the cell and the top of its caption strip. */
  function drawFigureCaption(context, layout, index, x, top, palette) {
    const first = top + Math.round(layout.fontPx * 1.1); const step = Math.round(layout.fontPx * 1.3);
    context.save(); context.fillStyle = palette.ink; context.textBaseline = 'middle'; context.textAlign = 'left';
    context.font = '700 ' + Math.round(layout.fontPx * 1.3) + 'px ' + figureFont();
    context.fillText(String.fromCharCode(65 + index), x + layout.inset, first);
    context.font = '500 ' + layout.fontPx + 'px ' + figureFont();
    layout.lines[index].forEach((line, lineIndex) => context.fillText(line, x + layout.inset + layout.letterWidth, first + lineIndex * step));
    context.restore();
  }
  function svgFigureCaption(layout, index, x, top, palette) {
    const first = top + Math.round(layout.fontPx * 1.1); const step = Math.round(layout.fontPx * 1.3);
    const text = (tx, ty, size, weight, value) => '<text x="' + f(tx) + '" y="' + f(ty) + '" dominant-baseline="central" font-family="' + svgFont + '" font-size="' + f(size) + '" font-weight="' + weight + '" fill="' + palette.ink + '">' + svgEscape(value) + '</text>';
    return [text(x + layout.inset, first, Math.round(layout.fontPx * 1.3), 700, String.fromCharCode(65 + index)), ...layout.lines[index].map((line, lineIndex) => text(x + layout.inset + layout.letterWidth, first + lineIndex * step, layout.fontPx, 500, line))].join('\n');
  }
  /* The text size of a print figure in pixels: the chosen points at the figure's dpi, or the screen
     export's 12 px scaled with its width. */
  function figureTextPx(plan) {
    /* Rounded up, never down: 33 px at 300 dpi is 7.9 pt in an "8 pt" figure. */
    return Math.max(10, figureBodyPx(figureScale(plan)));
  }

  async function downloadCompositeFigure() {
    const entry = activeEntry(); if (!entry || !entry.model) { announce('Show a model first', 'error'); return; }
    const finish = beginExport(); if (!finish) return;
    const button = root.querySelector('#gpv-composite');
    const requested = exportDimensions();
    const available = compositeAvailability();
    const wanted = {
      pae: available.pae && root.querySelector('#gpv-composite-pae').checked,
      profile: available.profile && root.querySelector('#gpv-composite-profile').checked,
      contacts: available.contacts && root.querySelector('#gpv-composite-contacts').checked,
      architecture: available.architecture && root.querySelector('#gpv-composite-architecture').checked,
      matrix: available.matrix && root.querySelector('#gpv-composite-matrix').checked,
      rmsf: available.rmsf && root.querySelector('#gpv-composite-rmsf').checked
    };
    const columns = Math.max(1, Math.min(3, Number(root.querySelector('#gpv-composite-columns').value) || 2));
    const count = 1 + Object.values(wanted).filter(Boolean).length;
    const rows = Math.ceil(count / columns);
    /* A pixel export keeps its 300 px floor, so a small screen size still gives readable cells. A print
       size is the width the journal asked for: the floor made a 35 mm figure in two columns 600 px —
       51 mm at 300 dpi — under a file name and a dpi that still said 35 mm. */
    const cell = requested.dpi ? Math.max(1, Math.floor(requested.width / columns)) : Math.max(300, Math.floor(requested.width / columns));
    const cellHeight = Math.round(cell / (requested.width / requested.height));
    const palette = figurePalette();
    const done = setBusy('Rendering composite…'); button.disabled = true; button.textContent = 'Rendering…';
    await afterPaint();
    try {
      const panels = [];
      /* Every panel's text at the figure's text size: the 3D panel keeps the figure's textScale (its
         legend and labels were halved at two columns), and the charts are laid out at the size of the
         box they are drawn into, with their text at that size — drawn 1:1 (`natural`), never shrunk to
         fit. A chart that cannot hold its text in the cell makes its row taller instead. */
      const panelPlan = { ...requested, width: cell, height: cellHeight, mm: requested.mm ? requested.mm / columns : undefined, fixedText: true, panel: 'A' };
      /* Panel A keeps its legend clear of the molecule (FC4-15): a row legend gets a band of its own
         under the image (over it, when the legend sits at the top) and the molecule is drawn, with the
         screen's camera, in what is left — at two columns the key was printed over its lower half. A
         stacked side legend is drawn as before. */
      const panelScale = figureScale(panelPlan);
      const band = legendWanted() ? furnitureLayout(cell, cellHeight, panelScale, null, palette, true) : null;
      const banded = Boolean(band && band.metrics && !band.vertical);
      const bandHeight = banded ? Math.ceil(band.metrics.height + 12 * panelScale) : 0;
      const atTop = banded && legendPlacement().top;
      const imagePlan = { ...panelPlan, height: Math.max(40, cellHeight - bandHeight), legend: banded ? false : undefined };
      let uri;
      if (banded) {
        const rendered = await loadImage(await renderPublicationImage(null, imagePlan));
        const cellCanvas = document.createElement('canvas'); cellCanvas.width = cell; cellCanvas.height = cellHeight;
        const cellContext = cellCanvas.getContext('2d'); cellContext.fillStyle = palette.paper; cellContext.fillRect(0, 0, cell, cellHeight);
        const imageTop = atTop ? bandHeight : 0;
        cellContext.drawImage(rendered, 0, imageTop, cell, imagePlan.height);
        const bar = scaleBarSpec(exportViewer, imagePlan, 'A');
        if (bar) { cellContext.save(); cellContext.translate(0, imageTop); drawScaleBar(cellContext, bar, panelScale, palette); cellContext.restore(); }
        const boxTop = atTop ? Math.round(6 * panelScale) : imagePlan.height + Math.round(6 * panelScale);
        drawPlddtLegend(cellContext, band.legendX, boxTop - band.metrics.top, panelScale, palette, 'figure', false, false, band.legendAvailable);
        uri = cellCanvas.toDataURL('image/png');
      } else uri = await withLegend(await renderPublicationImage(null, imagePlan), imagePlan);
      /* "coloured by pLDDT confidence", not "plddt": only a leading capital that starts a word is lowered. */
      /* Panel A names the models it draws — four superposed globins are not "1hho.cif" (FC4-15). */
      const drawnModels = displayedEntries().filter(item => item.model);
      const subject = drawnModels.length > 1 ? drawnModels.length + ' superposed models (' + drawnModels.map(displayName).join(', ') + ')' : displayName(entry);
      panels.push({ image: await loadImage(uri), whole: true, caption: subject + (root.querySelector('#gpv-color-mode').value !== 'structure' ? ', coloured by ' + root.querySelector('#gpv-color-mode').selectedOptions[0].textContent.replace(/^[A-Z](?=[a-z])/, letter => letter.toLowerCase()) : '') });
      const pad = Math.round(cell * 0.03); const box = { width: cell - 2 * pad, height: cellHeight - 2 * pad };
      const labelPx = requested.dpi ? requested.points / 72 * requested.dpi : 12 * figureScale(requested);
      const fit = { ...box, scale: labelPx / 11 };
      const inner = Math.round(labelPx * 0.4);
      const keyLayout = { textPx: labelPx, legendScale: labelPx / 12 };
      if (wanted.pae) { const pae = paeFigureCanvas(entry, box.width, labelPx, palette); panels.push({ image: pae.canvas, natural: true, caption: pae.caption }); }
      if (wanted.profile) {
        const profile = plddtProfileSvg(fit);
        if (profile) {
          /* Its key names every model it plots, in the figure legend's own drawer, and the caption says
             which shown models it leaves out for having no pLDDT (FC4-10). */
          const keyed = chartWithKey(profile, plddtProfileKey(profile.entries), keyLayout);
          const image = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(keyed.svg));
          const without = profileEntries().filter(item => !item.scores.length);
          panels.push({ image, natural: true, caption: 'Per-residue pLDDT of ' + profile.entries.map(displayName).join(', ') + (without.length ? ' (' + without.map(displayName).join(', ') + (without.length === 1 ? ' has' : ' have') + ' no pLDDT)' : '') });
        }
      }
      if (wanted.contacts) {
        /* Ticks and titles at the text size (11-unit ticks, as the profile's), the grid sized to the
           width that is left — up to square, the row growing to hold it: a map squeezed into the cell's
           height left its title no room at all at 8 pt. */
        /* The map's smallest text is its 10-unit tick labels: at labelPx / 10 they are the text size. */
        const canvas = document.createElement('canvas'); const textScale = labelPx / 10;
        const n = contactResult.rowA.residues.length; const m = contactResult.rowB.residues.length;
        const gridWidth = Math.max(20, box.width - 96 * textScale); const gridHeight = Math.max(gridWidth, box.height - 118 * textScale);
        const side = Math.min(gridWidth / m, gridHeight / n);
        drawContactMap(canvas, true, textScale, side / contactCell(canvas));
        panels.push({ image: canvas, natural: true, caption: contactCaption() });
      }
      if (wanted.rmsf) {
        /* rmsfProfileSvg fits its text to the height it is given: give it the height that keeps the
           text at the figure's size, and its band key above it, as the standalone RMSF figure has. */
        const chains = new Set([...ensembleSpread.values.keys()].map(tag => agreementTagParts(tag).chain)).size;
        const profile = rmsfProfileSvg({ ...fit, height: Math.max(fit.height, Math.ceil((50 + (Math.min(12, chains) - 1) * 30 + Math.min(12, chains) * 40) * fit.scale)) });
        if (profile) { const keyed = chartWithKey(profile, rmsfProfileKey(), keyLayout); const image = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(keyed.svg)); panels.push({ image, natural: true, caption: 'Per-residue Cα RMSF across ' + ensembleSpread.count + ' aligned models' }); }
      }
      if (wanted.matrix) {
        /* Model names at the text size (10-unit labels); a matrix too short for its values takes the width. */
        /* The side that keeps every name whole (the label column is 28 % of the side) and every value at
           the text size (a value is 32 % of its cell), as far as the cell's width allows. The medoid
           carries its ★ as the matrix table does (FC4-10). */
        const scale = labelPx / 10; const n = rmsdMatrix.names.length;
        const medoid = rmsdMedoid();
        furnitureMeasure.font = '500 ' + Math.round(10 * scale) + 'px ' + figureFont();
        const nameWidth = Math.max(...rmsdMatrix.short.map(name => furnitureMeasure.measureText(name).width)) + 8 * scale;
        const sideWanted = Math.max(Math.round(labelPx * (4 + 2.5 * n)), Math.ceil(nameWidth / 0.28), Math.ceil(Math.min(nameWidth, 120 * scale) + n * labelPx * 3.2 + 40 * scale));
        const side = Math.min(box.width - inner * 2, Math.max(box.height - inner * 2, sideWanted));
        const canvasM = document.createElement('canvas'); const metrics = rmsdMatrixMetrics(side, scale); canvasM.width = metrics.width + inner * 2; canvasM.height = metrics.height + inner * 2;
        const contextM = canvasM.getContext('2d'); contextM.fillStyle = palette.paper; contextM.fillRect(0, 0, canvasM.width, canvasM.height);
        const drawnMatrix = drawRmsdMatrix(contextM, inner, inner, side, scale, palette);
        /* The medoid's ★ in its own diagonal cell, which is otherwise blank (FC4-10); the caption and
           the key name it as well. */
        if (medoid) {
          const at = drawnMatrix.cell / 2;
          contextM.save(); contextM.font = '600 ' + Math.max(drawnMatrix.font, labelPx) + 'px ' + figureFont(); contextM.fillStyle = palette.ink; contextM.textBaseline = 'middle'; contextM.textAlign = 'center';
          contextM.fillText('★', inner + drawnMatrix.gridX + medoid.index * drawnMatrix.cell + at, inner + drawnMatrix.gridY + medoid.index * drawnMatrix.cell + at);
          contextM.restore();
        }
        panels.push({ image: canvasM, natural: true, caption: 'Pairwise Cα RMSD between ' + n + ' models' + (rmsdMatrix.fitRegion ? ', fitted on ' + rmsdMatrix.fitRegion : '') + (rmsdMatrix.byPosition ? ', identical chains matched by position' : '') + (medoid ? '; ★ medoid ' + rmsdMatrix.names[medoid.index] : '') });
      }
      if (wanted.architecture) {
        /* Its smallest text is the 9-unit domain names outside their boxes. */
        const model = architectureModel(entry); const scale = labelPx / 9;
        const canvasA = document.createElement('canvas'); canvasA.width = box.width; canvasA.height = architectureHeight(model, scale) + inner * 2;
        const contextA = canvasA.getContext('2d'); contextA.fillStyle = palette.paper; contextA.fillRect(0, 0, canvasA.width, canvasA.height);
        drawArchitecture(contextA, 0, inner, box.width, model, scale, palette);
        panels.push({ image: canvasA, natural: true, caption: 'Domain architecture (' + (model.source === 'pae' ? 'PAE domains, heuristic' : 'annotated domains') + ')' });
      }
      const captions = figureCaptionLayout(panels.map(panel => panel.caption), cell, figureTextPx(requested));
      /* Each row as tall as the cell, or as its tallest chart drawn at its own size. */
      const drawnSize = panel => { const k = panel.natural ? Math.min(1, box.width / panel.image.width) : 1; return { w: panel.image.width * k, h: panel.image.height * k }; };
      const rowHeights = Array.from({ length: rows }, (_, row) => Math.max(cellHeight, ...panels.slice(row * columns, row * columns + columns).filter(panel => panel.natural).map(panel => Math.ceil(drawnSize(panel).h) + 2 * pad)));
      const rowTops = rowHeights.map((_, row) => rowHeights.slice(0, row).reduce((sum, value) => sum + value + captions.height, 0));
      const grown = rowHeights.some(value => value > cellHeight);
      const canvas = document.createElement('canvas');
      canvas.width = columns * cell; canvas.height = rowHeights.reduce((sum, value) => sum + value + captions.height, 0);
      const context = canvas.getContext('2d');
      context.fillStyle = palette.paper; context.fillRect(0, 0, canvas.width, canvas.height);
      panels.forEach((panel, index) => {
        const row = Math.floor(index / columns); const x = (index % columns) * cell; const y = rowTops[row]; const rowHeight = rowHeights[row];
        if (panel.whole) context.drawImage(panel.image, x, y + (rowHeight - cellHeight) / 2, cell, cellHeight);
        else if (panel.natural) { const { w, h } = drawnSize(panel); context.drawImage(panel.image, x + pad + (box.width - w) / 2, y + pad + (rowHeight - 2 * pad - h) / 2, w, h); }
        else {
          const boxH = rowHeight - 2 * pad; const ratio = panel.image.width / panel.image.height; let w = box.width; let h = w / ratio; if (h > boxH) { h = boxH; w = h * ratio; }
          context.drawImage(panel.image, x + pad + (box.width - w) / 2, y + pad + (boxH - h) / 2, w, h);
        }
        drawFigureCaption(context, captions, index, x, y + rowHeight, palette);
      });
      downloadBlob(await pngWithDpi(canvas.toDataURL('image/png'), requested.dpi), 'image/png', exportFileName('protein-composite-' + panels.length + '-panel' + (panels.length === 1 ? '' : 's'), requested, 'png'));
      announce('Composite figure downloaded · ' + panels.length + ' panel' + (panels.length === 1 ? '' : 's') + ' · ' + canvas.width + ' × ' + canvas.height + (requested.dpi ? ' at ' + requested.dpi + ' dpi (' + Math.round(canvas.width / requested.dpi * 25.4) + ' mm wide)' : '') + exportCapText(requested) + (grown ? ' · rows made taller to keep the text at ' + (requested.dpi ? requested.points + ' pt' : 'its size') : '') + figureCaptionsCutNote(captions) + scaleBarMissNote());
    } catch (error) {
      announce('Could not render the composite figure: ' + error.message, 'error');
    } finally {
      releaseExportViewer(); done(); button.textContent = 'Download composite figure'; button.disabled = structures.length === 0;
      finish();
    }
  }
