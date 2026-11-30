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
    if (plan.points) push(plan.points >= 7 ? 'ok' : 'info', 'Text ' + plan.points + ' pt at the printed width' + (plan.points < 7 ? ' — 7 pt is the common minimum; check the journal guide.' : '.'));
    if (['chain', 'entity', 'domain'].includes(mode)) {
      if (safePaletteOn) push('ok', 'Chains and domains use the Okabe–Ito colour-blind-safe palette.');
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
