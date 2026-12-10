  /* ---------- Preference persistence ---------- */

  const persistedControls = [
    '#gpv-style', '#gpv-color-mode', '#gpv-projection', '#gpv-outline', '#gpv-label-style', '#gpv-background', '#gpv-background-color', '#gpv-hetero',
    '#gpv-export-mode', '#gpv-print-width', '#gpv-print-custom', '#gpv-print-aspect', '#gpv-print-dpi', '#gpv-print-text', '#gpv-figure-font', '#gpv-scale-bar', '#gpv-legend-position', '#gpv-image-format',
    '#gpv-view-mode', '#gpv-order', '#gpv-alignment-mode', '#gpv-fit-scope', '#gpv-position-cutoff', '#gpv-export-size', '#gpv-export-scale',
    '#gpv-panel-columns', '#gpv-video-length', '#gpv-cycle-speed', '#gpv-speed', '#gpv-report-scope',
    '#gpv-position-figure-deviation', '#gpv-ipsae-pae', '#gpv-ipsae-dist',
    /* Depth cueing, the surface, the Okabe–Ito palette, Low confidence and the legend on exports: USAGE
       promised these were remembered and they came back at their defaults. */
    '#gpv-fog', '#gpv-surface', '#gpv-safe-palette', '#gpv-hide-below', '#gpv-export-legend',
    /* Interfaces' Count histidine as charged (2.53.0), so the rule stays as chosen; and the Action of a
       selection — Highlight, Colour residues or Hide — that every highlight tool follows (2.53.0). */
    '#gpv-interface-histidine', '#gpv-selection-action',
    /* Annotate → Ligands → Show distances (2.54.0): whether Focus writes its lines' values. */
    '#gpv-focus-distances',
    /* … and See-through cartoon (2.54.0), whether a focused model's cartoon is drawn see-through. */
    '#gpv-focus-seethrough'
  ];

  /* Whether Label style was chosen by hand (2.55.0). Every control above is written whenever any one
     changes, so every page before 2.55.0 stored "boxed" whether or not anyone had picked it; a stored
     Boxed counts only when this flag says it was chosen, and a page that never chose opens on the new
     default, Outlined text. A scene or session still opens in the style it was saved with (31). */
  let labelStyleChosen = false;

  /* Annotate → Ligands carries a second Label style beside Show distances; #gpv-label-style is the one
     the page reads, saves and restores, and the second shows what it holds. Called wherever the style
     is set without a change event (preferences, scenes) as well as on a change. */
  function syncLabelStyleControls() {
    const value = figureLabelStyle();
    const mirror = root.querySelector('#gpv-focus-label-style');
    if (mirror && mirror.value !== value) mirror.value = value;
    refreshLabelEditorBox();
  }

  function savePreferences() {
    /* A switch is remembered by its state, not by its value — a checkbox's value is "on" whether it
       is ticked or not. */
    writeJson(preferenceKey, {
      ...Object.fromEntries(persistedControls.map(selector => {
        const control = root.querySelector(selector);
        return [selector, control.type === 'checkbox' ? control.checked : control.value];
      })),
      /* The card's Cα–Cα / closest-atoms choice (04c) lives in the same store; its select exists only
         once the card has opened, so it is carried by value rather than by selector. */
      measureAtoms,
      labelStyleChosen
    });
  }

  function restorePreferences() {
    const stored = readJson(preferenceKey, null);
    if (!stored || typeof stored !== 'object') return;
    persistedControls.forEach(selector => {
      const control = root.querySelector(selector);
      const value = stored[selector];
      if (control.type === 'checkbox') { if (typeof value === 'boolean') control.checked = value; return; }
      if (typeof value !== 'string') return;
      if (selector === '#gpv-label-style') {
        if (value === 'boxed' && stored.labelStyleChosen !== true) return;
        labelStyleChosen = true;
      }
      /* Only accept values the control actually offers, so a stale or hand-edited
         preference cannot put a control into an unhandled state. */
      if (control.tagName === 'SELECT') {
        if ([...control.options].some(option => option.value === value)) control.value = value;
      } else control.value = value;
    });
    root.querySelector('#gpv-cycle-value').textContent = Number(root.querySelector('#gpv-cycle-speed').value).toFixed(1) + ' s';
    root.querySelector('#gpv-speed-value').textContent = Number(root.querySelector('#gpv-speed').value).toFixed(2).replace(/0$/, '') + '×';
    /* The palette switch is read through a flag, and depth cueing is the viewer's own setting. */
    safePaletteOn = root.querySelector('#gpv-safe-palette').checked;
    if (root.querySelector('#gpv-fog').checked) applyAppearance();
    syncLabelStyleControls();
  }

  root.querySelector('#gpv-files').addEventListener('change', event => loadFiles([...event.target.files]));

  const dropZone = root.querySelector('#gpv-drop');
  let dragDepth = 0;
  const carriesFiles = event => [...(event.dataTransfer ? event.dataTransfer.types : [])].includes('Files');
  /* dragenter/dragleave fire for every child element, so count them rather than
     toggling on each event — otherwise the highlight flickers while dragging. */
  window.addEventListener('dragenter', event => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    dragDepth += 1;
    dropZone.classList.add('is-dragging');
  });
  window.addEventListener('dragover', event => { if (carriesFiles(event)) event.preventDefault(); });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) dropZone.classList.remove('is-dragging');
  });
  window.addEventListener('drop', event => {
    /* Without this the browser opens the dropped file and the session is lost. */
    event.preventDefault();
    dragDepth = 0;
    dropZone.classList.remove('is-dragging');
    const files = [...(event.dataTransfer ? event.dataTransfer.files : [])];
    if (files.length) loadFiles(files);
  });
  root.querySelector('#gpv-theme').addEventListener('click', () => {
    const current = root.querySelector('#gpv-theme').dataset.mode || 'system';
    const index = themeModes.findIndex(mode => mode.value === current);
    applyTheme(themeModes[(index + 1) % themeModes.length].value);
  });
  root.querySelector('#gpv-help-open').addEventListener('click', openHelp);
  root.querySelector('#gpv-fullscreen').addEventListener('click', () => setFullscreen(!fullscreen));
  root.querySelector('#gpv-fetch-form').addEventListener('submit', event => { event.preventDefault(); fetchStructure(); });
  /* Before the save below, so the choice is saved as a choice. */
  root.querySelector('#gpv-label-style').addEventListener('change', () => { labelStyleChosen = true; syncLabelStyleControls(); });
  root.querySelector('#gpv-focus-label-style').addEventListener('change', event => {
    const style = root.querySelector('#gpv-label-style');
    if (style.value === event.target.value) return;
    style.value = event.target.value;
    style.dispatchEvent(new Event('change', { bubbles: true }));
  });
  persistedControls.forEach(selector => {
    root.querySelector(selector).addEventListener('change', savePreferences);
  });
  root.querySelector('#gpv-show-more').addEventListener('click', () => { listLimit += listPageSize; renderList(); });
  root.querySelector('#gpv-report-scope').addEventListener('change', updateReportEstimate);
  root.querySelector('#gpv-style').addEventListener('change', applyStyle);
  root.querySelector('#gpv-color-mode').addEventListener('change', applyStyle);
  root.querySelectorAll('[data-gpv-tab]').forEach((button, index, buttons) => {
    const panel = root.querySelector('[data-gpv-panel="' + button.dataset.gpvTab + '"]');
    button.id = 'gpv-tab-' + button.dataset.gpvTab; button.setAttribute('aria-controls', 'gpv-panel-' + button.dataset.gpvTab);
    panel.id = 'gpv-panel-' + button.dataset.gpvTab; panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', button.id);
    button.addEventListener('click', () => selectToolTab(button.dataset.gpvTab));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      selectToolTab(buttons[nextIndex].dataset.gpvTab); buttons[nextIndex].focus();
    });
  });
  root.querySelector('#gpv-projection').addEventListener('change', applyAppearance);
  root.querySelector('#gpv-outline').addEventListener('change', applyAppearance);
  /* While a journal preset sets the controls below, their change events are its own, not hand edits. */
  let applyingJournal = false;
  root.querySelector('#gpv-journal').addEventListener('change', event => {
    const [mm, dpi, points] = String(event.target.value || '').split('|').map(Number);
    if (!mm) return;
    applyingJournal = true;
    const set = (selector, value) => { const control = root.querySelector(selector); if ([...control.options].some(option => option.value === String(value))) control.value = String(value); control.dispatchEvent(new Event('change', { bubbles: true })); };
    set('#gpv-export-mode', 'print');
    const width = root.querySelector('#gpv-print-width');
    if ([...width.options].some(option => option.value === String(mm))) set('#gpv-print-width', mm);
    else { root.querySelector('#gpv-print-custom').value = String(mm); set('#gpv-print-width', 'custom'); root.querySelector('#gpv-print-custom').dispatchEvent(new Event('change', { bubbles: true })); }
    set('#gpv-print-dpi', dpi); set('#gpv-print-text', points); set('#gpv-figure-font', 'Arial, Helvetica, sans-serif');
    applyingJournal = false;
    updateExportEstimate();
    announce(event.target.selectedOptions[0].textContent + ' · ' + mm + ' mm at ' + dpi + ' dpi, ' + points + ' pt Arial');
  });
  /* A hand edit to anything a preset set means the figure no longer follows that journal's guide, so
     the select stops naming it. */
  ['#gpv-export-mode', '#gpv-print-width', '#gpv-print-custom', '#gpv-print-dpi', '#gpv-print-text', '#gpv-figure-font'].forEach(selector => root.querySelector(selector).addEventListener('change', () => {
    const journal = root.querySelector('#gpv-journal');
    if (!applyingJournal && journal.value) journal.value = '';
  }));
  root.querySelector('#gpv-fog').addEventListener('change', applyAppearance);
  root.querySelector('#gpv-background').addEventListener('change', applyAppearance);
  root.querySelector('#gpv-background-color').addEventListener('input', applyAppearance);
  /* Labels are drawn in the paper's colours — a box's fill, outlined text's halo, the ink that reads on
     either — so a new background draws them again, as a new Label style does; the colour well once it is
     let go, not on every step of a drag. */
  root.querySelector('#gpv-background').addEventListener('change', applyStyle);
  root.querySelector('#gpv-background-color').addEventListener('change', applyStyle);
  root.querySelector('#gpv-view-mode').addEventListener('change', () => {
    stopCycle();
    applyStyle();
    fitPrimary();
    viewer.render();
  });
  root.querySelector('#gpv-current').addEventListener('change', event => {
    stopCycle();
    selectModel(structures.find(entry => entry.id === Number(event.target.value)));
  });
  root.querySelector('#gpv-order').addEventListener('change', () => {
    stopCycle();
    applyModelOrder();
    renderList();
    applyStyle();
    updateStatus('Model order updated' + modelOrderNote());
  });
  root.querySelector('#gpv-source-filter').addEventListener('change', () => {
    stopCycle(); listLimit = listPageSize; renderList();
    const count = filteredStructures().length;
    updateStatus(count + ' model' + (count === 1 ? '' : 's') + ' in this source');
  });
  root.querySelector('#gpv-model-search').addEventListener('input', () => {
    stopCycle(); listLimit = listPageSize; renderList();
    const count = filteredStructures().length;
    updateStatus(count + ' matching model' + (count === 1 ? '' : 's'));
  });
  root.querySelector('#gpv-previous').addEventListener('click', () => { stopCycle(); selectRelative(-1); });
  root.querySelector('#gpv-next').addEventListener('click', () => { stopCycle(); selectRelative(1); });
  root.querySelector('#gpv-cycle').addEventListener('click', toggleCycle);
  root.querySelector('#gpv-cycle-speed').addEventListener('input', event => {
    root.querySelector('#gpv-cycle-value').textContent = Number(event.target.value).toFixed(1) + ' s';
    if (cycleTimer) { stopCycle(); toggleCycle(); }
  });
  root.querySelector('#gpv-motion').addEventListener('change', applyMotion);
  root.querySelector('#gpv-speed').addEventListener('input', event => {
    root.querySelector('#gpv-speed-value').textContent = Number(event.target.value).toFixed(2).replace(/0$/, '') + '×';
    applyMotion();
  });
  /* Results computed from the models Clear all removes. Model ids are never reused (nextStructureId
     keeps counting), so none of them could attach to a new model, but their tables, buttons and the
     sentences the legend and methods text build from them would stay. Renamed legend entries name
     things that are gone too; chain colours are a preference and stay. */
  const motifIdleText = root.querySelector('#gpv-motif-state').textContent;
  function resetAnalyses() {
    siteResults = null; renderLigandSites(null);
    ensembleSpread = null;
    rmsdMatrix = null; renderRmsdMatrix();
    msaAssets = []; renderMsaState();
    nearbyResult = null; root.querySelector('#gpv-near-copy').disabled = true;
    root.querySelector('#gpv-motif-state').textContent = motifIdleText;
    setFigureLabels({}); renderFigureLabels();
  }
  root.querySelector('#gpv-clear').addEventListener('click', () => {
    /* Clear all cannot be undone, so it asks whenever there is anything to lose beyond a single
       model: work on it, saved views, or more models. */
    const work = labelRecords.length + selectionRecords.length + measurementRecords.length + annotationRecords.length + drawnShapes.length + domainRecords.length + savedViews.length;
    if ((structures.length > 1 || work) && !confirm('Remove ' + (structures.length === 1 ? 'the model' : 'all ' + structures.length + ' models') + ' and everything made on ' + (structures.length === 1 ? 'it' : 'them') + ' — labels, selections, measurements, annotations, domains and saved views? This cannot be undone.')) return;
    /* Emptying the page is the session's own path (12 sessionEmptyPage), which a session file takes
       before it writes its own work over the page: the models, their records and panels, the
       analyses made on them, the undo history and the drawing and measuring modes. What is left
       here is what Clear all alone does — the fields and the Motion select nobody is restoring. */
    sessionEmptyPage();
    /* Nothing is left to turn; the Motion select says so, and S starts it again from off. */
    root.querySelector('#gpv-motion').value = 'off';
    root.querySelector('#gpv-interface-state').textContent = '';
    root.querySelector('#gpv-label-text').value = '';
    root.querySelector('#gpv-position-set').value = '';
    root.querySelector('#gpv-add-label').disabled = true;
    root.querySelector('#gpv-position-compare').disabled = true;
    root.querySelector('#gpv-all-labels').checked = false;
    root.querySelector('#gpv-model-search').value = '';
    root.querySelector('#gpv-source-filter').value = 'all';
    root.querySelector('#gpv-import-errors').hidden = true;
    root.querySelector('#gpv-pae-detail').textContent = 'Move over the heatmap to inspect a residue pair.';
    root.querySelector('#gpv-fetch-id').value = '';
    listLimit = listPageSize;
    nextAnnotationId = 1;
    renderList();
    applyStyle();
    renderComparePanels();
    announce('Cleared everything');
  });
  root.querySelector('#gpv-show-all').addEventListener('click', () => {
    filteredStructures().forEach(entry => { entry.visible = true; });
    renderList();
    applyStyle();
  });
  root.querySelector('#gpv-hide-all').addEventListener('click', () => {
    filteredStructures().forEach(entry => { entry.visible = false; });
    renderList();
    applyStyle();
  });
  root.querySelector('#gpv-fit').addEventListener('click', () => { fitAllViews(); updateStatus('Fitted every panel'); });
  root.querySelector('#gpv-align').addEventListener('click', alignVisible);
  root.querySelector('#gpv-fit-scope').addEventListener('change', renderFitControls);
  root.querySelector('#gpv-fit-region').addEventListener('input', renderFitControls);
  root.querySelector('#gpv-alignment-csv').addEventListener('click', downloadAlignmentCsv);
  root.querySelector('#gpv-restore').addEventListener('click', () => restoreCoordinates(true));
  root.querySelector('#gpv-add-label').addEventListener('click', addOrEditLabel);
  root.querySelector('#gpv-label-text').addEventListener('keydown', event => { if (event.key === 'Enter') addOrEditLabel(); });
  root.querySelector('#gpv-all-labels').addEventListener('change', () => rebuildOverlays());
  root.querySelector('#gpv-labels-separate').addEventListener('click', () => {
    /* A dry run first: a press that would leave every offset as it is (a second press at the same
       camera) moves nothing, says so and takes no undo step that would undo nothing. */
    const preview = separateLabels({ write: false });
    /* Without a projection there is no way to know which boxes overlap; saying so beats moving
       labels on a guess. */
    if (!preview) { announce('Cannot measure the label positions yet — render the view first', 'error'); return; }
    const count = (number, one) => number + ' ' + one + (number === 1 ? '' : 's');
    const still = remaining => (remaining ? ' · ' + count(remaining, 'pair') + ' still overlap' : '');
    if (!preview.changed) {
      if (preview.blocked) announce('The labels still overlapping are ones you placed by hand — drag them, or Reset a row first');
      else if (preview.remaining) announce('Nothing more to move' + still(preview.remaining) + ' — zoom in, or drag them apart');
      else announce('Labels already clear of each other');
      return;
    }
    remember('separate labels');
    const result = separateLabels();
    renderLabelList(); renderMeasurementList(); rebuildOverlays();
    /* "3 labels moved apart" as it has always read; measurement text it moved is counted beside them. */
    const movedLabels = result.changedLabels || 0; const movedMeasurements = result.changedMeasurements || 0;
    announce((movedLabels && movedMeasurements ? count(movedLabels, 'label') + ' and ' + count(movedMeasurements, 'measurement') : movedMeasurements ? count(movedMeasurements, 'measurement') : count(movedLabels, 'label')) + ' moved apart' + still(result.remaining));
  });
  root.querySelector('#gpv-clear-labels').addEventListener('click', () => {
    if (labelRecords.length) remember('clearing labels');
    dismissCanvasText();
    labelRecords = [];
    renderLabelList();
    root.querySelector('#gpv-all-labels').checked = false;
    root.querySelector('#gpv-label-text').value = '';
    rebuildOverlays();
    updateStatus('Residue labels cleared');
  });
  root.querySelector('#gpv-add-selection').addEventListener('click', addSelection);
  root.querySelector('#gpv-selection-action').addEventListener('change', relabelHighlightButtons);
  root.querySelector('#gpv-selection-range').addEventListener('keydown', event => { if (event.key === 'Enter') addSelection(); });
  root.querySelector('#gpv-clear-selections').addEventListener('click', () => { if (selectionRecords.length) remember('clearing selections'); selectionRecords = []; renderSelectionList(); applyStyle(); updateStatus('Selections cleared'); });
  root.querySelector('#gpv-measure').addEventListener('click', toggleMeasurement);
  root.querySelector('#gpv-annotate').addEventListener('click', () => toggleAnnotating());
  root.querySelector('#gpv-annotation-type').addEventListener('change', () => { annotationDraft = []; if (annotationActive) root.querySelector('#gpv-annotation-state').textContent = annotationPrompt(); });
  root.querySelector('#gpv-annotation-size').addEventListener('input', () => { root.querySelector('#gpv-annotation-size-value').textContent = String(Number(root.querySelector('#gpv-annotation-size').value)) + '×'; });
  root.querySelector('#gpv-add-screen-text').addEventListener('click', addScreenText);
  root.querySelector('#gpv-screen-text').addEventListener('keydown', event => { if (event.key === 'Enter') addScreenText(); });
  root.querySelector('#gpv-clear-annotations').addEventListener('click', () => { if (annotationRecords.length || drawnShapes.length) remember('clearing annotations'); annotationRecords = []; annotationDraft = []; drawnShapes = []; drawingsReplaced(); renderAnnotationList(); rebuildOverlays(); updateStatus('Annotations cleared'); });
  root.querySelector('#gpv-measure-type').addEventListener('change', () => { measurementDraft = []; if (measurementActive) root.querySelector('#gpv-measure-state').textContent = 'Select ' + (root.querySelector('#gpv-measure-type').value === 'angle' ? 3 : 2) + ' atoms in the viewer.'; });
  root.querySelector('#gpv-measurements-copy').addEventListener('click', copyMeasurements);
  root.querySelector('#gpv-measurements-csv').addEventListener('click', downloadMeasurementsCsv);
  root.querySelector('#gpv-clear-measurements').addEventListener('click', () => { if (measurementRecords.length) remember('clearing measurements'); measurementRecords = []; measurementDraft = []; renderMeasurementList(); rebuildOverlays(); updateStatus('Measurements cleared'); });
  root.querySelector('#gpv-side-by-side').addEventListener('change', event => {
    stopCycle();
    const left = structures.find(entry => entry.id === Number(root.querySelector('#gpv-left-model').value));
    if (left) activeId = left.id;
    if (event.target.checked && !comparePanels.length && structures.length) addComparePanel();
    else applyStyle();
    setTimeout(() => panelViewers().forEach(target => target.resize()), 0);
    updateStatus(event.target.checked ? 'Synchronized multi-view on · drag any panel' : 'Single view');
  });
  root.querySelector('#gpv-left-model').addEventListener('change', event => { dismissCanvasText(); activeId = Number(event.target.value); root.querySelector('#gpv-current').value = event.target.value; applyStyle(); fitPrimary(); viewer.render(); syncViewsFrom(viewer); });
  root.querySelector('#gpv-sync-mode').addEventListener('change', () => { fitAllViews(); updateStatus(root.querySelector('#gpv-sync-mode').value === 'full' ? 'Cameras locked together' : 'Rotation shared · each panel keeps its own framing'); });
  root.querySelector('#gpv-add-panel').addEventListener('click', () => { const panel = addComparePanel(); if (panel) updateStatus('Added panel ' + (comparePanels.length + 1) + ' · ' + ((entryById(panel.entryId) || {}).name || '')); });
  root.querySelector('#gpv-clear-panels').addEventListener('click', () => { clearComparePanels(); applyStyle(); setTimeout(() => viewer.resize(), 0); updateStatus('Comparison panels removed'); });
  root.querySelector('#gpv-compare-image').addEventListener('click', downloadComparisonPng);
  root.querySelector('#gpv-svg').addEventListener('click', downloadPublicationSvg);
  root.querySelector('#gpv-compare-svg').addEventListener('click', downloadComparisonSvg);
  root.querySelector('#gpv-image').addEventListener('click', () => { downloadPublicationImage().catch(error => announce('Could not render the figure: ' + error.message, 'error')); });
  root.querySelector('#gpv-image-format').addEventListener('change', () => { renderImageButton(); renderPublicationChecks(); });
  renderImageButton();
  root.querySelector('#gpv-save-view').addEventListener('click', saveCurrentView);
  root.querySelector('#gpv-contact-sheet').addEventListener('click', downloadContactSheet);
  root.querySelector('#gpv-captions').addEventListener('click', downloadCaptions);
  root.querySelector('#gpv-video').addEventListener('click', recordSpinVideo);
  root.querySelector('#gpv-report').addEventListener('click', downloadReport);
  root.querySelector('#gpv-report-pae').addEventListener('change', updateReportEstimate);
  root.querySelector('#gpv-report-offline').addEventListener('change', updateReportEstimate);
  root.querySelector('#gpv-confidence-csv').addEventListener('click', downloadConfidenceCsv);
  root.querySelector('#gpv-profile-svg').addEventListener('click', downloadProfileSvg);
  root.querySelector('#gpv-rmsf-svg').addEventListener('click', () => { downloadChartFigure('rmsf', true); });
  root.querySelector('#gpv-rmsf-png').addEventListener('click', () => { downloadChartFigure('rmsf', false).catch(error => announce('Could not render the RMSF profile: ' + error.message, 'error')); });
  root.querySelector('#gpv-profile-png').addEventListener('click', () => { downloadProfilePng().catch(error => announce('Could not render the profile: ' + error.message, 'error')); });
  root.querySelector('#gpv-hide-below').addEventListener('change', () => { applyStyle(); updateStatus(hideBelow() ? 'Residues with pLDDT below ' + hideBelow() + ' hidden in the viewer, panels and exports' : 'Every residue shown'); });
  root.querySelector('#gpv-color-mode').addEventListener('change', () => {
    const mode = root.querySelector('#gpv-color-mode').value;
    if (mode === 'deviation' && !alignmentResults.length) announce('Deviation colouring stays grey until you align: Compare → Align visible');
    if (mode === 'agreement' && !ensembleSpread) announce('Model agreement stays grey until you align: Compare → Align visible');
    if (mode === 'fromresidue' && !distanceColourTarget()) announce(distanceColourHint + ' — distance colouring stays grey until a residue is selected');
    /* Okabe–Ito's eight colours repeat past eight entities or chains: say how many share one (08). */
    const repeats = paletteRepeatNote(); if (repeats) announce(repeats);
  });
  root.querySelector('#gpv-interface-run').addEventListener('click', analyseInterfaces);
  root.querySelector('#gpv-interface-csv').addEventListener('click', downloadInterfaceCsv);
  root.querySelector('#gpv-interface-cutoff').addEventListener('input', () => { root.querySelector('#gpv-interface-cutoff-value').textContent = Number(root.querySelector('#gpv-interface-cutoff').value).toFixed(1) + ' Å'; });
  root.querySelector('#gpv-pae-png').addEventListener('click', () => { downloadPaeFigure().catch(error => announce('Could not render the PAE figure: ' + error.message, 'error')); });
  root.querySelector('#gpv-save-scene').addEventListener('click', saveScene);
  root.querySelector('#gpv-save-session').addEventListener('click', downloadSessionFile);
  root.querySelector('#gpv-model-panels').addEventListener('click', downloadModelPanels);
  root.querySelector('#gpv-contact-run').addEventListener('click', () => { computeContacts(); renderCompositeControls(); });
  root.querySelector('#gpv-composite').addEventListener('click', downloadCompositeFigure);
  root.querySelector('#gpv-msa-paint').addEventListener('click', paintByMsa);
  root.querySelector('#gpv-data-csv').addEventListener('click', downloadResidueDataCsv);
  root.querySelector('#gpv-contact-highlight').addEventListener('click', highlightContactInterface);
  root.querySelector('#gpv-contact-csv').addEventListener('click', downloadContactsCsv);
  root.querySelector('#gpv-contact-distances').addEventListener('click', downloadDistancesCsv);
  root.querySelector('#gpv-contact-view').addEventListener('change', setContactView);
  root.querySelector('#gpv-contact-png').addEventListener('click', () => { downloadContactPng().catch(error => announce('Could not render the contact map: ' + error.message, 'error')); });
  root.querySelector('#gpv-contact-canvas').addEventListener('pointermove', event => { const hit = contactAt(event); root.querySelector('#gpv-contact-readout').textContent = hit ? contactPairText(hit) : 'Hover a cell to read the pair and its Cα–Cα distance'; });
  root.querySelector('#gpv-contact-canvas').addEventListener('click', measureContactCell);
  root.querySelector('#gpv-label-style').addEventListener('change', applyStyle);
  root.querySelector('[data-gpv-tab="publish"]').addEventListener('click', () => { setTimeout(renderPublicationChecks, 0); setTimeout(renderCompositeControls, 0); });
  renderCompositeControls();
  renderPublicationChecks();
  root.querySelector('#gpv-open-session').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file) return;
    try { await openSessionFile(file); } catch (error) { announce('Could not open that session file: ' + error.message, 'error'); }
    event.target.value = '';
  });
  root.querySelector('#gpv-load-scene').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const scene = JSON.parse(await file.text());
      if (scene.type !== 'protein-viewer-scene') throw new Error('Not a scene file');
      /* A scene replaces the records, the colours and the camera an export is drawing; it waits, as a
         file opened or fetched during one does (40). */
      if (exportRendering()) await afterExportRenders(file.name);
      if (structures.length) await applyScene(scene);
      else { pendingScene = scene; updateStatus('Scene loaded; now add its matching structure files'); }
    } catch (error) {
      updateStatus('Could not read that scene JSON');
    }
    event.target.value = '';
  });
  root.querySelector('#gpv-pae').addEventListener('pointermove', event => {
    const entry = structures.find(item => item.id === Number(event.currentTarget.dataset.entryId));
    const matrix = entry && entry.confidence && entry.confidence.pae;
    if (!matrix || !matrix.length) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const row = Math.min(matrix.length - 1, Math.max(0, Math.floor((event.clientY - bounds.top) * matrix.length / bounds.height)));
    /* PAE matrices are square in practice, but do not assume it. */
    const columns = isMatrixRow(matrix[row]) ? matrix[row].length : matrix.length;
    const column = Math.min(columns - 1, Math.max(0, Math.floor((event.clientX - bounds.left) * columns / bounds.width)));
    const value = finiteNumber(matrix[row] && matrix[row][column]);
    const layout = paeTokenIds(entry);
    const chains = layout.chainIds;
    const residues = layout.residueIds;
    const describe = index => 'token ' + (index + 1) + (chains[index] !== undefined ? ', chain ' + chains[index] : '') + (residues[index] !== undefined ? ', residue ' + residues[index] : '');
    root.querySelector('#gpv-pae-detail').textContent = describe(row) + ' → ' + describe(column) + ' · PAE ' + (value === null ? '—' : value.toFixed(2) + ' Å');
    const mark = index => chains[index] !== undefined && residues[index] !== undefined ? { entryId: entry.id, chain: String(chains[index]), resi: Number(residues[index]) } : null;
    sequenceMarks = [mark(row), mark(column)].filter(Boolean);
    renderSequenceSoon();
  });
  root.querySelector('#gpv-pae').addEventListener('pointerleave', () => { if (sequenceMarks.length) { sequenceMarks = []; renderSequenceSoon(); } });
  const tabOrder = ['models', 'appearance', 'annotate', 'compare', 'confidence', 'publish'];
  window.addEventListener('keydown', event => {
    const target = event.target;
    /* event.target is not always an Element (it can be the document), and a
       shortcut must never swallow a character someone is typing — including the
       "?" that opens help. */
    const typing = target instanceof Element && (target.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=button]):not([type=file]), select, textarea, [contenteditable]') || Boolean(target.closest('dialog[open]')));
    /* The read-only box the clipboard fallback puts text in holds nothing to type or undo: Esc closes
       it, and ⌘Z / Ctrl+Z undoes in the app, as anywhere else outside a field. */
    if (target instanceof Element && target.id === 'gpv-copy-fallback-text') {
      if (event.key === 'Escape') { event.preventDefault(); root.querySelector('#gpv-copy-fallback-close').click(); updateStatus('Copy box closed'); return; }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
    }
    /* A field or the help dialog owns every key it gets, Esc included: Esc there cancels a rename or
       closes the dialog, and must not also leave full screen, Drag to select, drawing or measuring.
       A switch, slider or colour well is not typing, so the shortcuts still work after a click on one. */
    if (typing) return;
    /* A key another control has already used — a tab button's or the divider's arrows — is not also a
       shortcut; nor is an arrow, Delete or Backspace on a slider, a radio button, or inside the residue
       card or the box popover, where it would step to another model or move the active label. */
    if (event.defaultPrevented) return;
    if (target instanceof Element && /^(Arrow|Delete$|Backspace$)/.test(event.key) && target.closest('input[type=range], input[type=radio], #gpv-label-editor, #gpv-box-popover')) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    /* The label editor, the active label's arrows and Delete, and L come first: while a label is
       active the arrows move it instead of stepping through the models. */
    if (canvasTextKeydown(event, typing)) return;
    if (event.key === '?') { event.preventDefault(); openHelp(); return; }
    if (event.key === 'Escape') {
      /* Selecting by dragging is the most passing of the modes, so Esc leaves it first. */
      if (boxSelectMode) { setBoxSelectMode(false, true); return; }
      if (fullscreen) { setFullscreen(false); return; }
      if (annotationActive) { toggleAnnotating(false); return; }
      if (measurementActive) { toggleMeasurement(); return; }
      return;
    }
    /* ← → and C change the model on show; during an export that is the model being drawn, and its
       image and its labels would describe two different models (an export stops the cycle as it starts). */
    const stepsModel = event.key === 'ArrowLeft' || event.key === 'ArrowRight' || (event.key.toLowerCase() === 'c' && !event.shiftKey);
    if (stepsModel && exportRendering()) { event.preventDefault(); updateStatus('An export is rendering · the model on show changes when it has finished'); return; }
    if (event.key === 'ArrowLeft') { event.preventDefault(); stopCycle(); selectRelative(-1); return; }
    if (event.key === 'ArrowRight') { event.preventDefault(); stopCycle(); selectRelative(1); return; }
    const key = event.key.toLowerCase();
    if (key === 'f') { event.preventDefault(); if (event.shiftKey) setFullscreen(!fullscreen); else fitAllViews(); return; }
    if (key === 'c' && !event.shiftKey) { event.preventDefault(); toggleCycle(); return; }
    if (key === 's' && !event.shiftKey) { event.preventDefault(); toggleSpin(); return; }
    if (['x', 'y', 'z'].includes(key)) { event.preventDefault(); rotateView(key, event.shiftKey ? -90 : 90); return; }
    if (key === 'r' && event.shiftKey) { event.preventDefault(); resetOrientation(); return; }
    const tabIndex = Number(event.key) - 1;
    if (Number.isInteger(tabIndex) && tabIndex >= 0 && tabIndex < tabOrder.length) {
      event.preventDefault();
      selectToolTab(tabOrder[tabIndex]);
      root.querySelector('[data-gpv-tab="' + tabOrder[tabIndex] + '"]').focus();
    }
  });
  new ResizeObserver(() => viewer.resize()).observe(root.querySelector('#gpv-stage'));

