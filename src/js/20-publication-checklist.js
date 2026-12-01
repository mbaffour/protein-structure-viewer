  /* ---------- Publication checklist ----------
     Reads the current export and appearance settings and lists what a journal or a reviewer
     would flag: physical size and resolution, text size, colour-blind safety, legend, scale-bar
     projection, unaligned models, missing title. Each warning has a one-click fix where one exists. */
  function publicationChecks() {
    const items = [];
    const push = (level, text, fix) => items.push({ level, text, fix });
    const plan = exportDimensions();
    const mode = root.querySelector('#gpv-color-mode').value;
    const shown = displayedEntries().filter(entry => entry.model);
    const format = imageFormat();
    if (format === 'jpeg' || format === 'webp') push('warn', imageFormats[format].label + ' is lossy and carries no resolution field: fine for slides, not for a figure a journal will print. Save PNG, TIFF or PDF instead.', { label: 'Use PNG', action: () => { root.querySelector('#gpv-image-format').value = 'png'; root.querySelector('#gpv-image-format').dispatchEvent(new Event('change', { bubbles: true })); updateStatus('Image format set to PNG'); } });
    else if (format === 'pdf') push('ok', 'PDF at the physical page size; the text in it is part of the image, so keep the SVG if an editor needs to retype a label.');
    if (plan.dpi) push('ok', 'Print size ' + plan.mm + ' × ' + Math.round(plan.heightMm) + ' mm at ' + plan.dpi + ' dpi (' + plan.width + ' × ' + plan.height + ' px), written into the PNG and TIFF.');
    else push('warn', 'Pixel export: the file carries no physical size. Choose a print width and 300 dpi so the journal sees the figure at the size you intend.', { label: 'Use print size', action: () => { root.querySelector('#gpv-export-mode').value = 'print'; root.querySelector('#gpv-export-mode').dispatchEvent(new Event('change', { bubbles: true })); const print = exportDimensions(); updateStatus('Exports set to print size · ' + print.mm + ' mm wide at ' + print.dpi + ' dpi, text ' + print.points + ' pt'); } });
    if (plan.dpi && plan.dpi < 300) push('warn', plan.dpi + ' dpi is below the 300 dpi most journals require for images.');
    if (plan.points) {
      /* "Text 8 pt" is a ✓ only when nothing in the file is smaller: the legend, the scale bar, captions,
         values and chart text are printed at the chosen size (31 figureBodyPx), but residue labels and
         annotations keep their own size control and can be set below it, and a legend too long for its
         panel has a label cut. Name what is smaller, at its printed size. */
      const small = figureTextBelow(plan);
      if (small.length) push('warn', 'Text ' + plan.points + ' pt chosen, but some text prints smaller: ' + small.join('; ') + '. Set those to at least ' + plan.points + ' pt.');
      else push(plan.points >= 7 ? 'ok' : 'info', 'Text ' + plan.points + ' pt at the printed width — no text in the figure is smaller' + (plan.points < 7 ? '; 7 pt is the common minimum — check the journal guide.' : '.'));
    }
    /* A legend that cannot fit its panel at the text size is never shrunk (31 furnitureLayout): it wraps,
       and when it still cuts a label or covers half the panel the checklist says which. */
    const crowded = figureLegendCrowded(plan);
    if (crowded) push('warn', crowded);
    if (['chain', 'entity', 'domain'].includes(mode)) {
      /* Okabe–Ito has eight colours, so past eight entities or chains some share one (08 paletteRepeatNote). */
      const repeats = safePaletteOn ? paletteRepeatNote() : '';
      if (repeats) push('warn', 'Okabe–Ito colour-blind-safe palette, but ' + repeats + ': the key cannot tell those apart by colour. Name them in the legend text, or turn the palette off for distinct colours.');
      else if (safePaletteOn) push('ok', 'Chains and domains use the Okabe–Ito colour-blind-safe palette.');
      else push('warn', 'Chain and domain colours are not colour-blind safe. Turn on the Okabe–Ito palette, or make sure no comparison depends on red against green.', { label: 'Use Okabe–Ito', action: () => { root.querySelector('#gpv-safe-palette').checked = true; root.querySelector('#gpv-safe-palette').dispatchEvent(new Event('change', { bubbles: true })); } });
    }
    if (legendItems('figure') !== null) {
      if (root.querySelector('#gpv-export-legend').checked) push('ok', 'The colour legend is drawn on exports.');
      else push('warn', 'The colours need a key: the legend is switched off for exports.', { label: 'Draw legend', action: () => { root.querySelector('#gpv-export-legend').checked = true; root.querySelector('#gpv-export-legend').dispatchEvent(new Event('change', { bubbles: true })); updateStatus('The colour legend is now drawn on exports'); } });
    }
    const scaleBar = Number(root.querySelector('#gpv-scale-bar').value) || 0;
    const projection = root.querySelector('#gpv-projection').value;
    /* The fix goes through the control's change event, as every other fix here does: the projection
       is a saved preference, and setting the value alone left the next visit in perspective. */
    if (scaleBar && projection !== 'orthographic') push('warn', 'A scale bar is only exact in orthographic projection; in perspective its length depends on depth.', { label: 'Switch to orthographic', action: () => { root.querySelector('#gpv-projection').value = 'orthographic'; root.querySelector('#gpv-projection').dispatchEvent(new Event('change', { bubbles: true })); updateStatus('Projection set to orthographic · the scale bar is exact at every depth'); } });
    /* A bar that did not fit a panel of the last export was drawn shorter (or longer) there, or left out
       where no offered length fitted (32): neither is a ✓ for the length chosen. Said in perspective too —
       behind the perspective warning (an else) it never appeared in the default projection. */
    if (scaleBar && lastScaleBarMiss && lastScaleBarMiss.length === scaleBar && lastScaleBarMiss.left) push('warn', 'The last export left the ' + scaleBar + ' Å scale bar out of ' + (lastScaleBarMiss.small ? 'a panel where even the longest bar was under 8 px — zoom in.' : 'a panel no offered length fitted — zoom out.'));
    else if (scaleBar && lastScaleBarMiss && lastScaleBarMiss.length === scaleBar) {
      const drawn = lastScaleBarMiss.small ? Math.max(...lastScaleBarMiss.drawn) : Math.min(...lastScaleBarMiss.drawn);
      push('warn', 'The last export drew a ' + lastScaleBarMiss.drawn.filter((value, index, all) => all.indexOf(value) === index).join(' / ') + ' Å bar where the ' + scaleBar + ' Å one did not fit; choose ' + drawn + ' Å for one length in every panel.');
    }
    else if (scaleBar && projection === 'orthographic') push('ok', scaleBar + ' Å scale bar in orthographic projection.');
    if (measurementRecords.length && projection !== 'orthographic') push('info', 'Distances and angles are drawn in perspective; the numbers are exact, but orthographic projection keeps their lengths comparable across a panel.');
    if (shown.length > 1 && !alignmentResults.length) push('warn', shown.length + ' models are shown without superposition. Run Align visible, or state in the legend that the coordinates are as predicted.');
    else if (shown.length > 1) push('ok', shown.length + ' models shown after superposition (' + alignmentResults[0].method + ').');
    const cut = hideBelow();
    if (cut && shown.some(entry => entry.scores.length)) push('info', 'Residues below pLDDT ' + cut + ' are hidden; the figure legend says so — keep that sentence.');
    const background = root.querySelector('#gpv-background').value;
    if (background === 'dark' || background === 'custom') push('info', 'Non-white background. Fine for slides; most journals expect white or transparent for print.');
    const chains = shown.reduce((sum, entry) => sum + residueRows(entry).length, 0);
    if (chains > 4 && root.querySelector('#gpv-outline').value === 'none') push('info', chains + ' chains in view: a thin outline (Appearance → Outline) keeps overlapping chains legible at column width.');
    if (!provenanceValues().title) push('info', 'No figure title yet. A title in Provenance names the exports and appears in the report.');
    else push('ok', 'Figure title set: ' + clipText(provenanceValues().title, 60) + '.');
    /* Distance colouring means nothing without the residue it is measured from, and the selection is
       not saved with a view or a session — so say which residue it is, or that there is none. */
    if (mode === 'fromresidue') {
      const target = distanceColourTarget();
      if (!target) push('warn', 'Colour by distance from the selected residue is on, but no residue is selected, so every residue is grey. Click the residue to measure from.');
      else push('info', 'Colours are distances from ' + target.short + '; the legend and methods text name it. Saved views do not keep the selection — reselect it before exporting one again.');
    }
    /* The colour scheme's own key, not one made only of hydrogen bonds and salt bridges (2.53.0). */
    if (shown.some(entry => entry.scores.length) && !['plddt', 'deviation', 'agreement'].includes(mode) && !(root.querySelector('#gpv-export-legend').checked && defaultLegendItems('figure') !== null)) push('info', 'pLDDT is available but not shown; a confidence panel or legend note helps a reviewer weigh the model.');
    return items;
  }

  /* What prints below the chosen size, each as "residue labels at 6.7 pt (size 10)". The figure's own
     text — legend, scale bar, captions, values, chart axes — is at the chosen size by construction. */
  function figureTextBelow(plan) {
    const out = []; const pt = value => Math.round(value * 10) / 10;
    const shown = new Set(displayedEntries().map(entry => entry.id));
    const labelSizes = [...new Set(labelRecords.filter(label => shown.has(label.entryId)).map(label => label.size || 12))].filter(size => size < 12);
    if (labelSizes.length) out.push('residue labels at ' + labelSizes.sort((a, b) => a - b).map(size => pt(plan.points * size / 12) + ' pt (size ' + size + ')').join(', '));
    const annotations = annotationRecords.filter(record => (record.type === 'screen' ? 16 : 13) * (record.size || 1) < 12 && (record.text || record.type === 'callout'));
    if (annotations.length) out.push(annotations.length + ' annotation' + (annotations.length === 1 ? '' : 's') + ' at ' + [...new Set(annotations.map(record => pt(plan.points * (record.type === 'screen' ? 16 : 13) * (record.size || 1) / 12)))].join(', ') + ' pt');
    return out;
  }
  /* The figure's legend as the next export would lay it out, and what the last export reported for the
     panels of a multi-panel figure; null when every legend fits. */
  function figureLegendCrowded(plan) {
    const scale = figureScale(plan);
    const layout = legendWanted() ? furnitureLayout(plan.width, plan.height, scale, null, figurePalette(), true) : null;
    const here = layout && layout.crowded;
    const earlier = (lastLegendMiss || []).map(miss => miss.panel).filter(Boolean);
    if (!here && !earlier.length) return null;
    return (here ? 'The legend does not fit the figure at ' + (plan.dpi ? plan.points + ' pt' : 'its text size') + ' (' + (here === 'cut' ? 'a label is cut short' : 'it covers more than half the figure') + ')' : 'The last export could not fit the legend' + (earlier.length === 1 ? ' of panel ' : 's of panels ') + earlier.join(', ') + ' at the text size')
      + ' — legends are never shrunk: ' + legendFitAdvice() + '.';
  }

  function renderPublicationChecks() {
    const list = root.querySelector('#gpv-check-list'); const badge = root.querySelector('#gpv-check-badge');
    if (!list) return;
    if (!structures.length) { list.replaceChildren(); badge.textContent = ''; const li = document.createElement('li'); li.className = 'is-info'; li.innerHTML = '<i>i</i><span>Load a model to check its figure settings.</span>'; list.append(li); return; }
    const items = publicationChecks();
    list.replaceChildren();
    items.forEach(item => {
      const li = document.createElement('li'); li.className = 'is-' + item.level;
      const icon = document.createElement('i'); icon.textContent = item.level === 'ok' ? '✓' : item.level === 'warn' ? '!' : 'i'; icon.setAttribute('aria-label', item.level);
      const text = document.createElement('span'); text.textContent = item.text + ' ';
      if (item.fix) { const button = document.createElement('button'); button.type = 'button'; button.textContent = item.fix.label; button.addEventListener('click', () => { item.fix.action(); renderPublicationChecks(); }); text.append(button); }
      li.append(icon, text); list.append(li);
    });
    const warnings = items.filter(item => item.level === 'warn').length;
    badge.textContent = warnings ? warnings + ' to fix' : 'ready';
  }


  /* The rules read these two controls live, but nothing else they touch re-renders the list: switching
     the legend off left it ticking "The colour legend is drawn on exports" until some other setting
     changed. */
  ['#gpv-export-legend', '#gpv-scale-bar'].forEach(selector => root.querySelector(selector).addEventListener('change', () => renderPublicationChecks()));
  /* The title rule too: "No figure title yet" stayed after a title was typed, until another setting changed. */
  root.querySelector('#gpv-project-title').addEventListener('input', () => renderPublicationChecks());
