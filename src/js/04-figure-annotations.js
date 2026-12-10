  /* ---------- Figure annotations ---------- */

  const annotationTools = {
    arrow: { points: 2, label: 'Arrow' },
    line: { points: 2, label: 'Line' },
    marker: { points: 1, label: 'Residue marker' },
    callout: { points: 1, label: 'Text callout' }
  };
  const screenCorners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

  function annotationSettings() {
    return {
      color: root.querySelector('#gpv-annotation-color').value,
      size: Number(root.querySelector('#gpv-annotation-size').value) || 1,
      dashed: root.querySelector('#gpv-annotation-dashed').checked,
      text: root.querySelector('#gpv-annotation-text').value.trim()
    };
  }

  function annotationLabelStyle(position, record, scale = 1) {
    return { ...labelStyle(position, { color: record.color }), fontSize: Math.round(13 * record.size * scale), fontColor: record.color, borderColor: record.color, backgroundOpacity: 0.85 };
  }

  function modelCentroid(entry) {
    const alphaCarbons = entry.atoms.filter(atom => atom.atom === 'CA');
    const source = alphaCarbons.length ? alphaCarbons : entry.atoms;
    if (!source.length) return { x: 0, y: 0, z: 0 };
    const sum = source.reduce((total, atom) => ({ x: total.x + atom.x, y: total.y + atom.y, z: total.z + atom.z }), { x: 0, y: 0, z: 0 });
    return { x: sum.x / source.length, y: sum.y / source.length, z: sum.z / source.length };
  }

  function shiftBy(position, offset) {
    if (!offset) return position;
    return { x: position.x + (offset.x || 0), y: position.y + (offset.y || 0), z: position.z + (offset.z || 0) };
  }

  /* view[4..7] is the quaternion that turns model space into camera space; rotating a
     camera axis by its conjugate gives the model-space direction that reads as
     "screen right" or "screen up" at the current orientation. */
  function screenAxisInModelSpace(view, axis) {
    const x = -view[4], y = -view[5], z = -view[6], w = view[7];
    const ix = w * axis.x + y * axis.z - z * axis.y;
    const iy = w * axis.y + z * axis.x - x * axis.z;
    const iz = w * axis.z + x * axis.y - y * axis.x;
    const iw = -x * axis.x - y * axis.y - z * axis.z;
    return { x: ix * w - iw * x - iy * z + iz * y, y: iy * w - iw * y - iz * x + ix * z, z: iz * w - iw * z - ix * y + iy * x };
  }

  /* A callout floats outward from the model centre so its leader line clears the structure. */
  function calloutAnchor(point, record) {
    const entry = entryById(record.points[0].entryId);
    const centre = entry ? modelCentroid(entry) : { x: 0, y: 0, z: 0 };
    const direction = { x: point.x - centre.x, y: point.y - centre.y, z: point.z - centre.z };
    const length = Math.hypot(direction.x, direction.y, direction.z) || 1;
    const distance = Number.isFinite(record.distance) ? record.distance : 8 * record.size;
    return shiftBy({ x: point.x + direction.x / length * distance, y: point.y + direction.y / length * distance, z: point.z + direction.z / length * distance }, record.offset);
  }

  function screenTextSpec(record, dimensions, scale) {
    const margin = Math.round(16 * scale);
    const width = dimensions && dimensions.width ? dimensions.width : 800;
    const height = dimensions && dimensions.height ? dimensions.height : 480;
    const right = record.corner.endsWith('right'); const bottom = record.corner.startsWith('bottom');
    const top = margin + (dimensions && dimensions.topInset ? dimensions.topInset : 0);
    const x = Math.max(0, Math.min(width, (right ? width - margin : margin) + (record.dx || 0) * scale));
    const y = Math.max(0, Math.min(height, (bottom ? height - margin : top) + (record.dy || 0) * scale));
    return {
      ...annotationLabelStyle({ x, y, z: 0 }, record, scale),
      useScreen: true, font: figureFont(),
      alignment: (bottom ? 'bottom' : 'top') + (right ? 'Right' : 'Left'),
      fontSize: Math.round(16 * record.size * scale)
    };
  }

  function drawAnnotations(target, shownIds, dimensions, includeScreenText = true) {
    /* Exports are several times wider than the on-screen stage; keep annotation text legible at print size. */
    const scale = dimensions && dimensions.textScale ? dimensions.textScale : dimensions && dimensions.width ? Math.max(1, dimensions.width / 600) : 1;
    annotationRecords.forEach(record => {
      if (record.type === 'screen') {
        if (includeScreenText) addFigureText(target, record.text, screenTextSpec(record, dimensions, scale));
        return;
      }
      if (!record.points.every(point => shownIds.has(point.entryId))) return;
      const points = record.points.map(resolvePoint);
      if (points.some(point => !point)) return;
      if (record.type === 'arrow') target.addArrow({ start: points[0], end: points[1], radius: 0.35 * record.size, radiusRatio: 2.2, mid: 0.72, color: record.color });
      if (record.type === 'line') target.addCylinder({ start: points[0], end: points[1], radius: 0.15 * record.size, color: record.color, dashed: record.dashed, fromCap: 1, toCap: 1 });
      if (record.type === 'marker') target.addSphere({ center: points[0], radius: 1.4 * record.size, color: record.color, alpha: 0.55 });
      if (record.type === 'callout') {
        const anchor = calloutAnchor(points[0], record);
        target.addCylinder({ start: points[0], end: anchor, radius: 0.08 * record.size, color: record.color, dashed: record.dashed, fromCap: 1, toCap: 1 });
        target.addSphere({ center: points[0], radius: 0.45 * record.size, color: record.color });
        addFigureText(target, record.text || pointName(record.points[0]), annotationLabelStyle(anchor, record, scale));
        return;
      }
      if (record.text) addFigureText(target, record.text, annotationLabelStyle(shiftBy(points.length > 1 ? midpoint(points[0], points[1]) : points[0], record.offset), record, scale));
    });
  }

  function annotationSummary(record) {
    if (record.type === 'screen') return 'Screen text · "' + record.text + '" · ' + record.corner.replace('-', ' ');
    return annotationTools[record.type].label + ' · ' + record.points.map(pointName).join(' → ') + (record.text ? ' · "' + record.text + '"' : '');
  }

  /* A row button is one 12 px step on screen; dyScreen counts upward, as the buttons read. */
  function nudgeAnnotation(record, dxScreen, dyScreen) {
    remember('label nudge');
    nudgeCanvasText({ kind: record.type === 'screen' ? 'screen' : 'annotation', record }, dxScreen * 12, -dyScreen * 12);
    rebuildOverlays();
  }

  /* Whether an annotation's text or leader is anywhere but where it started: what Reset puts back. */
  function annotationMoved(record) {
    const offset = record.offset || { x: 0, y: 0, z: 0 };
    return Boolean(offset.x || offset.y || offset.z || record.dx || record.dy || Number.isFinite(record.distance));
  }

  function annotationHasLabel(record) {
    return record.type === 'screen' || record.type === 'callout' || Boolean(record.text);
  }

  /* A list rebuilt by an edit made in one of its rows puts the keyboard focus back on the same control
     of the same row — or, when that row has gone, of the row now in its place — instead of dropping it
     on the page. Controls say which they are with data-control, rows which record with data-row-id. */
  function rememberListFocus(list) {
    const focused = document.activeElement;
    if (!(focused instanceof Element) || !list.contains(focused) || !focused.dataset.control) return null;
    const row = focused.closest('.gpv-entry');
    return { id: row ? row.dataset.rowId : null, index: [...list.children].indexOf(row), control: focused.dataset.control };
  }

  /* A control that greys itself out once used (Reset) names a neighbour to take the focus instead
     with data-control-fallback. */
  function restoreListFocus(list, kept) {
    if (!kept) return;
    const rows = [...list.children];
    const row = rows.find(item => item.dataset.rowId === kept.id) || rows[Math.min(kept.index, rows.length - 1)];
    let control = row && row.querySelector('[data-control="' + kept.control + '"]');
    if (control && control.disabled && control.dataset.controlFallback) control = row.querySelector('[data-control="' + control.dataset.controlFallback + '"]');
    if (control && !control.disabled) control.focus({ preventScroll: true });
  }

  /* Work-list filters are deliberately UI-only: all annotations still render and export. */
  function annotationMatches(record, type, terms) {
    if (type && record.type !== type) return false;
    const searchable = [annotationSummary(record), ...record.points.map(point => {
      const entry = entryById(point.entryId);
      return entry ? entry.name : '';
    })].join(' ').toLowerCase();
    return terms.every(term => searchable.includes(term));
  }

  /* Frame the first anchor without simulating an atom click: that could add a drawing point,
     complete a measurement, or change the selected residue while preparing a figure. */
  function zoomToAnnotationAnchor(record) {
    const anchor = record.points[0];
    const entry = anchor && entryById(anchor.entryId);
    if (!entry) { announce('The annotation anchor model is not loaded', 'error'); return; }
    try { materializeEntry(entry); }
    catch (error) { announce('Could not open the annotation anchor: ' + error.message, 'error'); return; }
    const atom = resolvePoint(anchor);
    if (!atom) { announce('The anchored atom is not in the loaded model', 'error'); return; }
    selectModel(entry, false, true);
    const selection = { model: entry.model.getID(), resi: atom.resi, chain: atom.chain || '',
      predicate: item => insertionCodeOf(item) === insertionCodeOf(atom) };
    viewer.zoomTo(selection);
    viewer.render(); syncViewsFrom(viewer);
    updateStatus('Annotation anchor: ' + pointName(anchor));
  }

  function renderAnnotationList() {
    const list = root.querySelector('#gpv-annotation-list');
    const kept = rememberListFocus(list);
    const search = root.querySelector('#gpv-annotation-search');
    const filter = root.querySelector('#gpv-annotation-filter');
    const resetFilter = root.querySelector('#gpv-annotation-reset-filter');
    const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = terms.length > 0 || Boolean(filter.value);
    const records = annotationRecords.filter(record => annotationMatches(record, filter.value, terms));
    resetFilter.disabled = !search.value && !filter.value;
    const count = filtered ? records.length + ' of ' + annotationRecords.length : String(records.length);
    root.querySelector('#gpv-annotation-count').textContent = count +
      (annotationRecords.length === 1 ? ' annotation' : ' annotations') +
      (filtered && !records.length ? ' · no matches' : '');
    list.replaceChildren();
    records.forEach(record => {
      const row = document.createElement('div'); row.className = 'gpv-entry'; row.dataset.rowId = String(record.id);
      const swatch = document.createElement('i'); swatch.className = 'gpv-swatch'; swatch.style.background = record.color;
      const copy = document.createElement('span'); copy.className = 'gpv-edit-copy';
      const text = document.createElement('input'); text.className = 'form-control'; text.type = 'text'; text.maxLength = 160;
      text.value = record.text || ''; text.placeholder = record.type === 'screen' ? 'Title text' : record.type === 'callout' ? 'Callout text' : 'Optional label';
      text.setAttribute('aria-label', 'Text for this ' + (record.type === 'screen' ? 'screen text' : annotationTools[record.type].label.toLowerCase()));
      text.dataset.control = 'text';
      const commit = () => {
        const value = text.value.trim();
        if (!value && (record.type === 'screen')) { text.value = record.text; return; }
        if (value === (record.text || '')) return;
        remember('annotation text'); record.text = value; renderAnnotationList(); rebuildOverlays(); updateStatus('Annotation text updated');
      };
      text.addEventListener('change', commit);
      /* Enter commits where the field is, so the rebuilt row gets the focus back. */
      text.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); commit(); } });
      const where = document.createElement('span'); where.className = 'gpv-entry-source text-small';
      where.textContent = record.type === 'screen' ? 'Screen text · ' + record.corner.replace('-', ' ') : annotationTools[record.type].label + ' · ' + record.points.map(pointName).join(' → ');
      copy.append(text, where);
      const tools = document.createElement('span'); tools.className = 'gpv-edit-tools';
      const color = document.createElement('input'); color.className = 'form-control form-control-color'; color.type = 'color'; color.value = record.color; color.setAttribute('aria-label', 'Annotation colour');
      color.addEventListener('input', () => { if (!color.dataset.remembered) { remember('annotation colour'); color.dataset.remembered = '1'; } record.color = color.value; swatch.style.background = record.color; rebuildOverlays(); });
      color.addEventListener('change', () => { delete color.dataset.remembered; });
      const size = document.createElement('input'); size.className = 'form-control'; size.type = 'number'; size.min = '0.5'; size.max = '3'; size.step = '0.25'; size.value = String(record.size); size.title = 'Size'; size.setAttribute('aria-label', 'Annotation size');
      size.addEventListener('change', () => { remember('annotation size'); record.size = Math.min(3, Math.max(0.5, Number(size.value) || 1)); size.value = String(record.size); rebuildOverlays(); });
      tools.append(color, size);
      row.append(swatch, copy, tools);
      if (annotationHasLabel(record)) {
        const nudge = document.createElement('span'); nudge.className = 'gpv-nudge';
        nudge.setAttribute('role', 'group'); nudge.setAttribute('aria-label', 'Move the label');
        [['←', 'Move label left', -1, 0], ['→', 'Move label right', 1, 0], ['↑', 'Move label up', 0, 1], ['↓', 'Move label down', 0, -1]].forEach(([glyph, title, dx, dy]) => {
          const button = document.createElement('button'); button.className = 'btn btn-ghost'; button.type = 'button'; button.textContent = glyph;
          button.setAttribute('aria-label', title); button.title = title;
          button.addEventListener('click', () => { nudgeAnnotation(record, dx, dy); reset.disabled = !annotationMoved(record); });
          nudge.append(button);
        });
        if (record.type === 'callout') {
          const distance = document.createElement('input'); distance.className = 'form-control'; distance.type = 'number'; distance.min = '2'; distance.max = '60'; distance.step = '1';
          distance.value = String(Number.isFinite(record.distance) ? record.distance : Math.round(8 * record.size));
          distance.title = 'Leader length in Å'; distance.setAttribute('aria-label', 'Leader length in angstroms');
          distance.addEventListener('change', () => { remember('leader length'); record.distance = Math.max(2, Math.min(60, Number(distance.value) || 8)); reset.disabled = !annotationMoved(record); rebuildOverlays(); });
          nudge.append(distance);
        }
        /* Greyed out with nothing to put back, as the label and measurement rows' Reset are: pressed on an
           arrow never moved it took an undo step ("Undid label reset") that changed nothing. */
        const reset = document.createElement('button'); reset.className = 'btn btn-ghost'; reset.type = 'button'; reset.textContent = 'Reset'; reset.title = 'Put the label back where it started'; reset.dataset.control = 'reset';
        reset.disabled = !annotationMoved(record);
        reset.addEventListener('click', () => { if (!annotationMoved(record)) return; remember('label reset'); record.offset = { x: 0, y: 0, z: 0 }; record.dx = 0; record.dy = 0; record.distance = null; renderAnnotationList(); rebuildOverlays(); });
        nudge.append(reset);
        row.append(nudge);
      }
      if (record.points.length) {
        const jump = document.createElement('button'); jump.className = 'btn btn-ghost'; jump.type = 'button'; jump.textContent = 'Go to anchor';
        jump.dataset.control = 'anchor'; jump.title = 'Center the first atom used by this annotation';
        jump.setAttribute('aria-label', 'Go to anchor: ' + pointName(record.points[0]));
        jump.addEventListener('click', () => zoomToAnnotationAnchor(record));
        row.append(jump);
      }
      const remove = document.createElement('button'); remove.className = 'btn btn-ghost'; remove.type = 'button'; remove.textContent = 'Remove';
      remove.dataset.control = 'remove'; remove.setAttribute('aria-label', 'Remove the ' + annotationSummary(record));
      remove.addEventListener('click', () => { remember('annotation removal'); annotationRecords = annotationRecords.filter(item => item.id !== record.id); renderAnnotationList(); rebuildOverlays(); updateStatus('Annotation removed'); });
      row.append(remove); list.append(row);
    });
    restoreListFocus(list, kept);
    if (kept && !list.children.length) search.focus({ preventScroll: true });
  }

  root.querySelector('#gpv-annotation-search').addEventListener('input', renderAnnotationList);
  root.querySelector('#gpv-annotation-filter').addEventListener('change', renderAnnotationList);
  root.querySelector('#gpv-annotation-reset-filter').addEventListener('click', () => {
    const search = root.querySelector('#gpv-annotation-search');
    search.value = '';
    root.querySelector('#gpv-annotation-filter').value = '';
    renderAnnotationList();
    search.focus({ preventScroll: true });
  });

  function annotationPrompt() {
    const type = root.querySelector('#gpv-annotation-type').value;
    const remaining = annotationTools[type].points - annotationDraft.length;
    return 'Click ' + remaining + ' atom' + (remaining === 1 ? '' : 's') + ' in the main viewer for the ' + annotationTools[type].label.toLowerCase() + '.';
  }

  function toggleAnnotating(force = null) {
    annotationActive = force === null ? !annotationActive : force;
    annotationDraft = [];
    if (annotationActive && measurementActive) toggleMeasurement();
    if (annotationActive && boxSelectMode) setBoxSelectMode(false);
    measureToModesChanged();
    setButtonText(root.querySelector('#gpv-annotate'), annotationActive ? 'Stop drawing' : 'Start drawing');
    root.querySelector('#gpv-stage').classList.toggle('is-drawing', annotationActive);
    root.querySelector('#gpv-annotation-state').textContent = annotationActive ? annotationPrompt() : 'Pick a tool, start drawing, then click atoms in the main viewer.';
  }

  function handleAnnotationClick(entry, atom) {
    annotationDraft.push(atomReference(entry, atom));
    const type = root.querySelector('#gpv-annotation-type').value;
    const needed = annotationTools[type].points;
    if (annotationDraft.length < needed) { root.querySelector('#gpv-annotation-state').textContent = annotationPrompt(); return; }
    remember('annotation');
    annotationRecords.push({ id: nextAnnotationId++, type, points: annotationDraft.slice(0, needed), ...annotationSettings(), offset: { x: 0, y: 0, z: 0 }, distance: null });
    annotationDraft = [];
    renderAnnotationList(); rebuildOverlays();
    root.querySelector('#gpv-annotation-state').textContent = annotationTools[type].label + ' added. ' + annotationPrompt();
    updateStatus(annotationTools[type].label + ' added');
  }

  function addScreenText() {
    const text = root.querySelector('#gpv-screen-text').value.trim();
    if (!text) { updateStatus('Type the screen text first'); return; }
    const settings = annotationSettings();
    remember('corner text');
    annotationRecords.push({ id: nextAnnotationId++, type: 'screen', points: [], text, color: settings.color, size: settings.size, dashed: false, corner: root.querySelector('#gpv-screen-corner').value, dx: 0, dy: 0 });
    root.querySelector('#gpv-screen-text').value = '';
    renderAnnotationList(); rebuildOverlays(); updateStatus('Screen text added');
  }

  /* ---------- Measurements: the list, the editor's own controls, Copy and CSV ----------
     A measurement is { id, type, points } and, once someone has touched its text, { text, showValue,
     offset, color, dashed, autoPlaced }. Every one of those is optional and its absence is the
     measurement as it always was — a crimson dashed line and the bare value at the midpoint — so a
     record made by measurement mode, Measure to…, the card or the distance map, or read back from an
     old scene, needs nothing added to draw exactly as before. */

  /* The measurement whose row the pointer or focus is on: drawn with a thicker line on the main
     viewer only, as a contacts row names its residue (04c). Never saved, never exported. */
  let measurementHover = null;

  function setMeasurementHover(id) {
    if (measurementHover === id) return;
    measurementHover = id;
    rebuildOverlays();
  }

  /* "HIS57 · B NE2 ↔ SER195 · C OG · 3.02 Å": what the row names and the editor offers — after its
     type for a hydrogen bond or salt bridge, "H-bond · ASP39 · D OD2 ↔ HIS102 · A NE2 · 2.81 Å". */
  function measurementRowText(record) {
    return (record.interaction ? polarTypeName(record.interaction, 'short') + ' · ' : '') + measurementAtomsText(record) + ' · ' + measurementText(record);
  }

  /* Whether a measurement's colour is its own: any colour on a measurement made by hand, a colour
     other than its type's on a hydrogen bond or salt bridge — which is what Default is for. */
  function measurementColourChanged(record) {
    const own = record && /^#[0-9a-f]{6}$/i.test(record.color || '') ? record.color.toLowerCase() : null;
    return Boolean(own) && own !== (record.interaction ? polarTypeColor(record.interaction) : null);
  }

  /* An edit to one measurement from anywhere — its row, the editor, the keyboard — redraws it, and
     the other of the row and the editor follows if it shows the same measurement. `list` false keeps
     the row in place, for a colour picker still being dragged in it. */
  function measurementChanged(record, list = true) {
    if (list) renderMeasurementList();
    if (labelEditor && labelEditor.kind === 'measurement' && labelEditor.id === record.id && labelEditorHost) fillMeasurementEditor(labelEditorHost, record);
    rebuildOverlays();
  }

  function setMeasurementText(record, value) {
    const text = String(value || '').trim().slice(0, 120);
    if ((record.text || '') === text) return false;
    remember('measurement text');
    if (text) record.text = text; else delete record.text;
    return true;
  }

  function setMeasurementFlag(record, field, on, what) {
    if ((record[field] !== false) === on) return;
    remember(what);
    if (on) delete record[field]; else record[field] = false;
    measurementChanged(record);
    /* Each toggle says what it did, rather than leave the last edit's words in the status line. */
    const name = record.interaction ? polarTypeName(record.interaction) : 'Measurement';
    if (field === 'dashed') updateStatus(name + ' line ' + (on ? 'dashed' : 'solid'));
    else if (field === 'showValue') updateStatus(name + ' value ' + (on ? 'shown' : 'hidden') + (!on && record.interaction && !String(record.text || '').trim() ? ' — with no text it is drawn as its line alone' : !on && !String(record.text || '').trim() ? ' — with no text the value is still written' : ''));
  }

  /* The first end of a measurement on a chain its model hides — { entry, chain } — or null. Hiding a
     chain hides it everywhere (USAGE), so a line to it is not drawn either: one rule for every
     measurement, a hydrogen bond or a distance made by hand. */
  function measurementHiddenChain(record) {
    for (const point of record.points) {
      const entry = entryById(point.entryId);
      if (entry && (entry.hiddenChains || []).includes(point.chain || '')) return { entry, chain: point.chain || '' };
    }
    return null;
  }

  /* Whether a view that shows the models `shownIds` draws a measurement: each of its points in one of
     them and none on a hidden chain. Every drawer and every count of what is drawn asks this — the
     screen, the PNG (drawMeasurements), the legend and key (29), the hit-testing below. */
  function measurementDrawnIn(record, shownIds) {
    return record.points.every(point => shownIds.has(point.entryId)) && !measurementHiddenChain(record);
  }

  /* Why a measurement is not drawn on any view, or null when it is: a model it joins is hidden (One at a
     time shows one model; a switch can hide any), or, in the synchronized multi-view, its models are in
     different panels — each panel draws only what lies within its own model — or an end is on a hidden
     chain. A row's Show and arrows used to answer for a measurement no one could see: the camera went to
     empty space and the status said "Measurement text moved right". */
  function measurementUndrawnReason(record) {
    const ids = [...new Set(record.points.map(point => point.entryId))];
    const entries = ids.map(entryById);
    if (entries.some(entry => !entry)) return 'Its model is no longer loaded';
    const chainReason = () => {
      const hidden = measurementHiddenChain(record); if (!hidden) return null;
      return 'Chain ' + (hidden.chain || '(blank)') + (structures.length > 1 ? ' of ' + displayName(hidden.entry) : '') + ' is hidden — this measurement is not drawn until it is shown (Models → Composition)';
    };
    const shown = new Set(displayedEntries().map(entry => entry.id));
    if (ids.every(id => shown.has(id))) return chainReason();
    const comparing = root.querySelector('#gpv-side-by-side').checked && comparePanels.length > 0;
    const inPanel = id => comparePanels.some(panel => panel.entryId === id);
    if (comparing) {
      if (ids.length === 1 && inPanel(ids[0])) return chainReason();
      if (ids.every(id => shown.has(id) || inPanel(id))) return 'It joins models in different panels, so no panel draws it — show them in one view (Overlay) to see it';
    }
    const hidden = entries.find(entry => !shown.has(entry.id) && !(comparing && inPanel(entry.id)));
    return 'Show ' + displayName(hidden) + ' first — this measurement is not drawn while it is hidden';
  }

  /* The rows say which measurements are not drawn, without being rebuilt: applyStyle calls this. */
  function markUndrawnMeasurements() {
    root.querySelectorAll('#gpv-measurement-list .gpv-entry[data-measurement-id]').forEach(row => {
      const record = measurementRecords.find(item => item.id === Number(row.dataset.measurementId));
      const reason = record ? measurementUndrawnReason(record) : null;
      row.classList.toggle('is-undrawn', Boolean(reason));
      const where = row.querySelector('.gpv-entry-source');
      if (reason) row.title = reason; else row.removeAttribute('title');
      /* "not drawn", or "not drawn — chain B is hidden" when that is why. */
      const chain = reason ? measurementHiddenChain(record) : null;
      if (where) where.dataset.undrawn = reason ? 'not drawn' + (chain && /^Chain /.test(reason) ? ' — chain ' + (chain.chain || '(blank)') + ' is hidden' : '') : '';
    });
  }

  function centreOnMeasurement(record) {
    const anchor = measurementAnchor(null, record);
    if (!anchor || typeof viewer.getView !== 'function' || typeof viewer.setView !== 'function') return;
    /* The view's first three numbers are the model group's position — minus the point at the centre
       of the screen — so writing the anchor there centres it and leaves the zoom (view[3]) and the
       rotation exactly as they were. zoomTo would also zoom, and on a measurement between two models
       it has no selection to zoom to. */
    const view = viewer.getView();
    viewer.setView([-anchor.x, -anchor.y, -anchor.z, ...view.slice(3)]);
    viewer.render();
    syncViewsFrom(viewer);
  }

  /* Which row the pointer or focus is on is asked of the list, not of each row: a row is rebuilt by
     every edit made in it, and a row replaced under a resting pointer never hears that it was left —
     the list it sits in does. */
  function watchMeasurementHover(list) {
    if (list.dataset.hoverWatched) return;
    list.dataset.hoverWatched = '1';
    const rowId = target => { const row = target instanceof Element ? target.closest('.gpv-entry[data-measurement-id]') : null; return row && list.contains(row) ? Number(row.dataset.measurementId) : null; };
    list.addEventListener('mouseover', event => setMeasurementHover(rowId(event.target)));
    list.addEventListener('mouseleave', () => setMeasurementHover(rowId(document.activeElement)));
    list.addEventListener('focusin', event => setMeasurementHover(rowId(event.target)));
    list.addEventListener('focusout', event => { if (!list.contains(event.relatedTarget)) setMeasurementHover(list.matches(':hover') ? measurementHover : null); });
  }

  /* Back to the colour every measurement has always had: the crimson line and the plain ink label —
     or, for a hydrogen bond or salt bridge, its type's blue or red (measurementColor falls back to it). */
  function setMeasurementDefaultColour(record) {
    if (!measurementColourChanged(record)) return;
    remember('measurement colour');
    delete record.color;
    if (record.interaction) record.color = polarTypeColor(record.interaction);
    measurementChanged(record);
    updateStatus(record.interaction ? polarTypeName(record.interaction) + ' colour back to the default' : 'Measurement colour back to the default');
  }

  function measurementDefaultTitle(record) {
    if (record && record.interaction === 'hbond') return 'Back to the default colour: a hydrogen bond’s blue';
    if (record && record.interaction === 'salt') return 'Back to the default colour: a salt bridge’s red';
    if (record && record.interaction === 'metal') return 'Back to the default colour: a metal coordination’s magenta';
    return 'Back to the default colour: a crimson line and plain ink text';
  }

  /* A small Default beside a measurement's colour well, in its row and in the editor. */
  function measurementDefaultButton(id) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'btn btn-ghost gpv-colour-default'; button.textContent = 'Default';
    if (id) button.id = id;
    button.title = measurementDefaultTitle(null);
    return button;
  }

  function renderMeasurementList() {
    /* A record that claims a type its atoms do not make is read as a plain measurement (29). */
    polarSettleRecords();
    const list = root.querySelector('#gpv-measurement-list');
    const kept = rememberListFocus(list);
    list.replaceChildren();
    watchMeasurementHover(list);
    if (measurementHover !== null && !measurementRecords.some(record => record.id === measurementHover)) measurementHover = null;
    ['#gpv-measurements-copy', '#gpv-measurements-csv', '#gpv-clear-measurements'].forEach(selector => { const button = root.querySelector(selector); if (button) button.disabled = !measurementRecords.length; });
    updateSeparateLabelsButton();
    measurementRecords.forEach(record => {
      const row = document.createElement('div'); row.className = 'gpv-entry'; row.dataset.rowId = String(record.id);
      const named = measurementAtomsText(record);
      const copy = document.createElement('span'); copy.className = 'gpv-edit-copy';
      const text = document.createElement('input'); text.className = 'form-control'; text.type = 'text'; text.maxLength = 120;
      /* A hydrogen bond or salt bridge says what it is where its text would be. */
      text.value = record.text || ''; text.placeholder = record.interaction ? polarTypeName(record.interaction, 'short') + ' (text optional)' : 'Text (optional)'; text.dataset.control = 'text';
      text.setAttribute('aria-label', 'Text for the measurement ' + named);
      const commit = () => { if (setMeasurementText(record, text.value)) { measurementChanged(record); updateStatus('Measurement text updated'); } };
      text.addEventListener('change', commit);
      /* Enter commits where the field is, rather than a blur committing after the focus has already
         gone to the page, and hands the focus to the row's Show: a field still focused counts as typing,
         so ⌘Z right after Enter did nothing at all. The row keeps its focus mark. */
      text.addEventListener('keydown', event => {
        if (event.key !== 'Enter') return;
        event.preventDefault(); commit();
        const own = root.querySelector('#gpv-measurement-list .gpv-entry[data-row-id="' + record.id + '"] [data-control="show"]');
        if (own) own.focus({ preventScroll: true });
      });
      /* The one element of the row with this class: what it names ends in the value, which the
         regression suite reads off the end of it. */
      const where = document.createElement('span'); where.className = 'gpv-entry-name gpv-entry-source text-small';
      where.textContent = measurementRowText(record);
      /* A predicted interaction's confidence — both residues' pLDDT and their PAE (29) — on hover. */
      const sure = polarConfidenceText(record); if (sure) where.title = measurementRowText(record) + ' · ' + sure;
      copy.append(text, where);
      const tools = document.createElement('span'); tools.className = 'gpv-edit-tools';
      const color = document.createElement('input'); color.className = 'form-control form-control-color'; color.type = 'color';
      color.value = measurementColor(record) || '#e11d48'; color.setAttribute('aria-label', 'Colour of the measurement ' + named); color.dataset.control = 'color';
      color.title = 'Colour of the line and the label';
      const colourDefault = measurementDefaultButton(null); colourDefault.dataset.control = 'default';
      colourDefault.disabled = !measurementColourChanged(record); colourDefault.title = measurementDefaultTitle(record);
      colourDefault.setAttribute('aria-label', 'Default colour for the measurement ' + named);
      colourDefault.addEventListener('click', () => setMeasurementDefaultColour(record));
      color.addEventListener('input', () => { if (!color.dataset.remembered) { remember('measurement colour'); color.dataset.remembered = '1'; } record.color = color.value; colourDefault.disabled = false; measurementChanged(record, false); });
      color.addEventListener('change', () => { delete color.dataset.remembered; });
      const toggle = (name, field, what, title) => {
        const wrap = document.createElement('label'); wrap.className = 'form-check gpv-check text-small'; wrap.title = title;
        const box = document.createElement('input'); box.type = 'checkbox'; box.className = 'form-check-input'; box.checked = record[field] !== false; box.dataset.control = field;
        box.setAttribute('aria-label', name + ' — the measurement ' + named);
        box.addEventListener('change', () => setMeasurementFlag(record, field, box.checked, what));
        const words = document.createElement('span'); words.className = 'form-check-label'; words.textContent = name;
        wrap.append(box, words);
        return wrap;
      };
      const dashed = toggle('Dashed', 'dashed', 'measurement dashed', 'Draw the line dashed, as measurements always have been, or solid');
      const value = toggle('Show value', 'showValue', 'measurement value', record.interaction ? 'Write the distance after the text; a hydrogen bond or salt bridge with no text and no value is drawn as its line alone' : 'Write the distance or angle after the text; with no text the value is always written');
      const show = document.createElement('button'); show.className = 'btn btn-ghost'; show.type = 'button'; show.textContent = 'Show'; show.dataset.control = 'show';
      show.title = 'Centre the view on this measurement without changing the zoom';
      show.setAttribute('aria-label', 'Show the measurement ' + named);
      show.addEventListener('click', () => {
        const undrawn = measurementUndrawnReason(record);
        if (undrawn) { updateStatus(undrawn); return; }
        centreOnMeasurement(record); updateStatus('Centred on ' + measurementRowText(record));
      });
      const reset = document.createElement('button'); reset.className = 'btn btn-ghost'; reset.type = 'button'; reset.textContent = 'Reset'; reset.dataset.control = 'reset'; reset.dataset.controlFallback = 'show';
      reset.title = 'Put the text back where it started'; reset.disabled = labelOffsetLength(record) === 0;
      reset.setAttribute('aria-label', 'Put back the text of the measurement ' + named);
      reset.addEventListener('click', () => { remember('measurement position'); record.offset = null; delete record.autoPlaced; measurementChanged(record); updateStatus('Measurement text put back in place'); });
      const remove = document.createElement('button'); remove.className = 'btn btn-ghost'; remove.type = 'button'; remove.textContent = 'Remove'; remove.dataset.control = 'remove';
      remove.setAttribute('aria-label', 'Remove the measurement ' + named);
      remove.addEventListener('click', () => { remember('measurement removal'); measurementRecords = measurementRecords.filter(item => item.id !== record.id); renderMeasurementList(); rebuildOverlays(); updateStatus('Measurement removed'); });
      tools.append(color, colourDefault, dashed, value, show, reset, remove);
      /* The arrows and Select, as a label row has them: the way to move the text without a mouse. */
      const nudge = document.createElement('span'); nudge.className = 'gpv-nudge';
      nudge.setAttribute('role', 'group'); nudge.setAttribute('aria-label', 'Move the text of the measurement ' + named);
      [['←', 'Move the text left', -12, 0, 'left'], ['→', 'Move the text right', 12, 0, 'right'], ['↑', 'Move the text up', 0, -12, 'up'], ['↓', 'Move the text down', 0, 12, 'down']].forEach(([glyph, title, dx, dy, direction]) => {
        const button = document.createElement('button'); button.className = 'btn btn-ghost'; button.type = 'button'; button.textContent = glyph;
        button.setAttribute('aria-label', title); button.title = title; button.dataset.control = direction;
        button.addEventListener('click', () => {
          const undrawn = measurementUndrawnReason(record);
          if (undrawn) { updateStatus(undrawn); return; }
          remember('measurement text move'); nudgeCanvasText({ kind: 'measurement', record }, dx, dy); reset.disabled = false; rebuildOverlays(); updateStatus('Measurement text moved ' + direction);
        });
        nudge.append(button);
      });
      const select = document.createElement('button'); select.className = 'btn btn-ghost'; select.type = 'button'; select.textContent = 'Select'; select.dataset.control = 'select';
      select.title = 'Make this the active text: the arrow keys move it (Shift for 1 px), Delete removes the measurement, Esc lets go';
      select.setAttribute('aria-label', 'Select the measurement ' + named + ' to move its text with the arrow keys');
      select.addEventListener('click', () => {
        setActiveText('measurement', record);
        root.querySelector('#gpv-stage').focus({ preventScroll: true });
        updateStatus('“' + clipText(measurementLabelText(record), 40) + '” selected · arrow keys move it, Shift for 1 px, Enter opens its editor, Delete removes it, Esc lets go');
      });
      /* The editor — Atoms, Name the atoms, Show value, colour, Dashed — from the keyboard: it opened only
         on a click on the value. Tab walks it and Esc closes it, as for a label. */
      const edit = document.createElement('button'); edit.className = 'btn btn-ghost'; edit.type = 'button'; edit.textContent = 'Edit'; edit.dataset.control = 'edit';
      edit.title = 'Open this measurement’s editor on the view: its text, the atoms it joins, Name the atoms, colour and line (Enter on the selected measurement does the same)';
      edit.setAttribute('aria-label', 'Edit the measurement ' + named);
      edit.addEventListener('click', () => openMeasurementEditorFromRow(record));
      nudge.append(select, edit);
      row.dataset.measurementId = String(record.id);
      row.append(copy, tools, nudge); list.append(row);
    });
    restoreListFocus(list, kept);
    markUndrawnMeasurements();
    polarRefreshHideButtons();
  }

  function openMeasurementEditorFromRow(record) {
    const undrawn = measurementUndrawnReason(record);
    if (undrawn) { updateStatus(undrawn); return; }
    openLabelEditorForItem({ kind: 'measurement', record });
    updateStatus('Editing ' + measurementRowText(record) + ' · Tab walks the editor, Enter keeps the text, Esc closes it');
  }

  /* ---- The editor's measurement row ----
     Built once with the label editor (04a) and shown only while it edits a measurement. */
  function measurementEditorElement() {
    const row = document.createElement('div'); row.className = 'gpv-measure-editor gpv-label-editor-actions'; row.id = 'gpv-measure-editor'; row.hidden = true;
    const atoms = document.createElement('button'); atoms.type = 'button'; atoms.className = 'btn btn-ghost'; atoms.id = 'gpv-measure-editor-atoms'; atoms.textContent = 'Name the atoms';
    atoms.title = 'Put the atoms this measurement joins into the text — Enter or Update keeps it';
    atoms.addEventListener('click', () => {
      const record = labelEditorRecord(); if (!record || labelEditor.kind !== 'measurement') return;
      const input = labelEditorHost.querySelector('#gpv-label-editor-text');
      input.value = measurementAtomsText(record).slice(0, 120);
      input.focus({ preventScroll: true });
    });
    const check = (id, name, title) => {
      const wrap = document.createElement('label'); wrap.className = 'form-check gpv-check text-small'; wrap.title = title;
      const box = document.createElement('input'); box.type = 'checkbox'; box.className = 'form-check-input'; box.id = id;
      const words = document.createElement('span'); words.className = 'form-check-label'; words.textContent = name;
      wrap.append(box, words);
      return { wrap, box };
    };
    const value = check('gpv-measure-editor-value', 'Show value', 'Write the distance or angle after the text');
    value.box.addEventListener('change', () => { const record = editorMeasurement(); if (record) setMeasurementFlag(record, 'showValue', value.box.checked, 'measurement value'); });
    const color = document.createElement('input'); color.type = 'color'; color.className = 'form-control form-control-color'; color.id = 'gpv-measure-editor-color';
    color.title = 'Colour of the line and the label'; color.setAttribute('aria-label', 'Colour of the measurement');
    color.addEventListener('input', () => {
      const record = editorMeasurement(); if (!record) return;
      if (!color.dataset.remembered) { remember('measurement colour'); color.dataset.remembered = '1'; }
      record.color = color.value; rebuildOverlays();
    });
    color.addEventListener('change', () => { delete color.dataset.remembered; const record = editorMeasurement(); if (record) measurementChanged(record); });
    const colourDefault = measurementDefaultButton('gpv-measure-editor-color-default');
    colourDefault.addEventListener('click', () => { const record = editorMeasurement(); if (record) setMeasurementDefaultColour(record); });
    const dashed = check('gpv-measure-editor-dashed', 'Dashed', 'Draw the line dashed, or solid');
    dashed.box.addEventListener('change', () => { const record = editorMeasurement(); if (record) setMeasurementFlag(record, 'dashed', dashed.box.checked, 'measurement dashed'); });
    const pair = document.createElement('label'); pair.className = 'gpv-measure-editor-pair text-small'; pair.id = 'gpv-measure-editor-pair-wrap';
    pair.title = 'Which atoms of the two residues the distance joins: their Cα atoms, or their closest pair of heavy atoms';
    const select = document.createElement('select'); select.className = 'form-select'; select.id = 'gpv-measure-editor-pair';
    select.addEventListener('change', () => { const record = editorMeasurement(); if (record) repointMeasurement(record, select.value); });
    pair.append('Atoms ', select);
    row.append(atoms, value.wrap, color, colourDefault, dashed.wrap, pair);
    return row;
  }

  function editorMeasurement() {
    return labelEditor && labelEditor.kind === 'measurement' ? labelEditorRecord() : null;
  }

  /* "Distance · HIS57 · B NE2 ↔ SER195 · C OG · 3.02 Å". */
  function measurementEditorHead(record) {
    return (record.type === 'angle' ? 'Angle' : 'Distance') + ' · ' + measurementRowText(record);
  }

  /* The two residues of a two-point distance, when both are in loaded models and are not the same
     residue — the only measurement whose atoms can be chosen again — and which pair it joins now:
     'ca' when its atoms are the residues' own representative atoms (residueAlphaCarbon: the Cα, a
     nucleotide's P — what the card's Measure to… joins by default), 'closest' when they are the
     residues' closest heavy-atom pair, 'measured' otherwise. Tested by name, a P–P measurement the
     card had just made read "as measured" under an option called Cα–Cα. */
  function measurementPairState(record) {
    if (!record || record.type !== 'distance' || record.points.length !== 2) return null;
    const [first, second] = record.points;
    const entryA = entryById(first.entryId); const entryB = entryById(second.entryId);
    if (!entryA || !entryB || !entryA.model || !entryB.model) return null;
    if (first.entryId === second.entryId && (first.chain || '') === (second.chain || '') && first.resi === second.resi && insertionCodeOf(first) === insertionCodeOf(second)) return null;
    const residueA = { chain: first.chain || '', resi: first.resi, icode: insertionCodeOf(first) }; const residueB = { chain: second.chain || '', resi: second.resi, icode: insertionCodeOf(second) };
    const atomA = resolvePoint(first); const atomB = resolvePoint(second);
    const nearest = closestHeavyAtomPair(entryA, residueA, entryB, residueB);
    const alphaA = residueAlphaCarbon(entryA, residueA.chain, residueA.resi, residueA.icode); const alphaB = residueAlphaCarbon(entryB, residueB.chain, residueB.resi, residueB.icode);
    let state = 'measured';
    if (atomA && atomB && atomA === alphaA && atomB === alphaB) state = 'ca';
    else if (nearest && atomA === nearest.a && atomB === nearest.b) state = 'closest';
    return { entryA, entryB, residueA, residueB, nearest, state, alphaA, alphaB };
  }

  /* The same two residues joined by other atoms: their Cα atoms, their closest heavy-atom pair, or —
     for a measurement first made between other atoms — the atoms it was made between, which the
     record keeps in memory (`measured`, never saved in a scene) once it is first re-pointed, so the
     choice is not one-way. The record keeps its id, its text, its offset and its colour — only the
     atoms change. */
  function repointMeasurement(record, choice) {
    /* A hydrogen bond's or salt bridge's atoms are what it is: the editor offers no Atoms for one. */
    if (record.interaction) { updateStatus(polarTypeName(record.interaction) + ' joins the atoms that make it — its atoms cannot be changed'); return; }
    const pair = measurementPairState(record);
    if (!pair || pair.state === choice) return;
    let points = null;
    if (choice === 'measured') points = Array.isArray(record.measured) && record.measured.length === 2 ? record.measured.map(point => ({ ...point })) : null;
    else {
      let first = null; let second = null;
      if (choice === 'closest' && pair.nearest) { first = pair.nearest.a; second = pair.nearest.b; }
      if (choice === 'ca') { first = residueAlphaCarbon(pair.entryA, pair.residueA.chain, pair.residueA.resi, pair.residueA.icode); second = residueAlphaCarbon(pair.entryB, pair.residueB.chain, pair.residueB.resi, pair.residueB.icode); }
      if (first && second) points = [atomReference(pair.entryA, first), atomReference(pair.entryB, second)];
    }
    if (!points || points.some(point => !resolvePoint(point))) { updateStatus('Those atoms are not loaded'); return; }
    /* The same atoms under another name (a pair whose closest atoms are its Cα atoms): nothing to
       change, so no undo step that undoes nothing. */
    if (points.every((point, index) => resolvePoint(point) === resolvePoint(record.points[index]))) { updateStatus('Measurement already joins ' + measurementAtomsText(record)); return; }
    remember('measurement atoms');
    if (pair.state === 'measured' && !record.measured) record.measured = record.points.map(point => ({ ...point }));
    record.points = points;
    measurementChanged(record);
    updateStatus('Measurement now joins ' + measurementAtomsText(record) + ' · ' + measurementText(record));
  }

  /* Called by openLabelEditor with the measurement it is editing, or null for any other kind of
     text — which hides the row. */
  function fillMeasurementEditor(host, record) {
    const row = host.querySelector('#gpv-measure-editor');
    if (!row) return;
    row.hidden = !record;
    const head = host.querySelector('.gpv-label-editor-residue');
    if (!record) { head.removeAttribute('title'); return; }
    const line = measurementEditorHead(record);
    if (head.textContent !== line) head.textContent = line;
    head.hidden = false;
    head.title = line;
    host.querySelector('#gpv-measure-editor-value').checked = record.showValue !== false;
    host.querySelector('#gpv-measure-editor-dashed').checked = record.dashed !== false;
    const color = host.querySelector('#gpv-measure-editor-color');
    const wanted = measurementColor(record) || '#e11d48';
    if (color.value !== wanted) color.value = wanted;
    const colourDefault = host.querySelector('#gpv-measure-editor-color-default');
    colourDefault.disabled = !measurementColourChanged(record); colourDefault.title = measurementDefaultTitle(record);
    /* Not for a hydrogen bond or salt bridge: its atoms are its definition (Name the atoms still works). */
    const pair = record.interaction ? null : measurementPairState(record);
    const wrap = host.querySelector('#gpv-measure-editor-pair-wrap');
    const select = host.querySelector('#gpv-measure-editor-pair');
    wrap.hidden = !pair;
    if (!pair) return;
    /* Named as the card names it: P–P for two nucleotides, Cα–Cα for two amino acids. */
    const representative = pair.alphaA && pair.alphaB ? atomWord(pair.alphaA) + '–' + atomWord(pair.alphaB) : 'Cα–Cα';
    const options = [['ca', representative], ['closest', 'closest atoms']];
    if (pair.state === 'measured' || Array.isArray(record.measured)) options.push(['measured', 'as measured']);
    select.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
    select.value = pair.state;
  }

  function commitMeasurementText(text) {
    const record = labelEditorRecord();
    if (!record) { closeLabelEditor(true); return; }
    if (setMeasurementText(record, text)) { renderMeasurementList(); rebuildOverlays(); updateStatus('Measurement text updated'); }
    closeLabelEditor(true);
    setActiveText('measurement', record);
  }

  function removeMeasurementFromEditor() {
    const record = labelEditorRecord();
    if (!record) { closeLabelEditor(true); return; }
    remember('measurement removal');
    measurementRecords = measurementRecords.filter(item => item.id !== record.id);
    closeLabelEditor(true);
    clearActiveText(false);
    renderMeasurementList(); rebuildOverlays();
    updateStatus('Measurement removed');
  }

  /* One row per measurement, every point a model, chain, residue number, residue name and atom —
     the third left empty for a distance — then the value, its unit and the measurement's text. */
  const measurementColumns = ['type', 'model_1', 'chain_1', 'resi_1', 'resn_1', 'atom_1', 'model_2', 'chain_2', 'resi_2', 'resn_2', 'atom_2', 'model_3', 'chain_3', 'resi_3', 'resn_3', 'atom_3', 'value', 'unit', 'text'];
  function measurementTableRows() {
    return measurementRecords.map(record => {
      const cells = [record.type];
      for (let index = 0; index < 3; index += 1) {
        const point = record.points[index];
        if (!point) { cells.push('', '', '', '', ''); continue; }
        const entry = entryById(point.entryId); const atom = resolvePoint(point);
        /* `resi` carries the insertion code ("10A"), so the columns stay as they were and 10A and 10B
           are not both 10. */
        cells.push(entry ? displayName(entry) : '', point.chain || '', residueNumber(point), atom && atom.resn ? atom.resn : '', point.atom || '');
      }
      const value = measurementValue(record);
      cells.push(value === null ? '' : value.toFixed(3), record.type === 'angle' ? '°' : 'Å', record.text || '');
      return cells;
    });
  }

  function measurementsText() {
    const clean = value => String(value).replace(/[\t\r\n]+/g, ' ');
    return [measurementColumns, ...measurementTableRows()].map(row => row.map(clean).join('\t')).join('\n');
  }

  async function copyMeasurements() {
    if (!measurementRecords.length) return;
    const text = measurementsText();
    const what = plural(measurementRecords.length, 'measurement');
    await copyTextOrShow(text, what + ' copied as tab-separated text', what);
  }

  function downloadMeasurementsCsv() {
    if (!measurementRecords.length) return;
    const lines = [measurementColumns, ...measurementTableRows()].map(row => row.map(csvCell).join(','));
    downloadBlob(lines.join('\n'), 'text/csv', 'measurements.csv');
    updateStatus(plural(measurementRecords.length, 'measurement') + ' downloaded as CSV');
  }

  /* 3Dmol's own hit-testing only knows the geometry it drew — in cartoon mode
     that is a small sphere per Cα — so clicks on a ribbon mostly miss. Picking
     the nearest projected atom within a few pixels makes labels, measurements,
     and figure annotations land where the user clicked, in any representation. */
  function coarseAtoms(entry) {
    if (!entry.coarseCache || entry.coarseCache.atoms !== entry.atoms) entry.coarseCache = { atoms: entry.atoms, list: entry.atoms.filter(atom => atom.atom === 'CA' || atom.atom === 'P' || atom.hetflag) };
    return entry.coarseCache.list;
  }

  /* Every atom of a residue, keyed chain|resi|icode, for the refining pass below. Cached on the atoms
     array it indexes, as the other per-model caches are. */
  function residueAtomIndex(entry) {
    if (!entry.residueIndexCache || entry.residueIndexCache.atoms !== entry.atoms) {
      const map = new Map();
      entry.atoms.forEach(atom => {
        const key = (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(atom);
      });
      entry.residueIndexCache = { atoms: entry.atoms, map };
    }
    return entry.residueIndexCache.map;
  }

  /* A large model is searched coarse first — its Cα, P and hetero atoms — and then refined: every
     atom of each residue whose coarse atom is near the pointer is tried too, so a click on a side
     chain lands on that atom (in stick style, while measuring or drawing) rather than on the nearest
     Cα. "Near" is 24 px plus the 8 Å a side chain can reach from its Cα, at the residue's own depth:
     after Go to a histidine's NE2 is a couple of hundred pixels from its Cα. The hover readout keeps
     the coarse pass alone. */
  function refinedAtoms(entry, pageX, pageY) {
    const coarse = coarseAtoms(entry);
    const index = residueAtomIndex(entry);
    const view = viewer.getView();
    const right = screenAxisInModelSpace(view, { x: 1, y: 0, z: 0 });
    const reach = 8;
    const atoms = [...coarse];
    coarse.forEach(atom => {
      if (atom.hetflag) return;
      const screen = viewer.modelToScreen({ x: atom.x, y: atom.y, z: atom.z });
      if (!screen) return;
      const edge = viewer.modelToScreen({ x: atom.x + right.x * reach, y: atom.y + right.y * reach, z: atom.z + right.z * reach });
      const radius = 24 + (edge ? Math.hypot(edge.x - screen.x, edge.y - screen.y) : 0);
      if (Math.hypot(screen.x - pageX, screen.y - pageY) > radius) return;
      (index.get((atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom)) || []).forEach(item => { if (item !== atom) atoms.push(item); });
    });
    return atoms;
  }

  /* Picking prefers ligands and ions. A ligand sits among side chains, and in cartoon those side
     chains are not drawn, yet their atoms project onto the ligand: by the nearest projected atom
     alone a click on a haem opened PHE98 or LYS90 unless it landed on a haem atom exactly. The rule: a
     ligand or ion atom (hetero, not water) projecting within ligandPickRadius px of the pointer wins
     over a polymer atom unless that polymer atom is clearly nearer — nearer by more than
     ligandPickMargin px — so a click on a residue beside a ligand still opens the residue. A ligand
     that is not drawn (Ligands and ions hidden, its chain hidden) is never preferred. The hover
     readout searches the coarse atoms, which hold every hetero atom; when one is within the radius it
     asks the click's own atoms for the polymer side, so what the hover names is what a click opens. */
  const ligandPickRadius = 8;
  const ligandPickMargin = 4;
  function pickAtomAt(pageX, pageY, coarse = false) {
    if (typeof viewer.modelToScreen !== 'function') return null;
    const ligandsDrawn = root.querySelector('#gpv-hetero').value !== 'hide';
    const search = refine => {
      let best = null; let bestDistance = 14; let ligand = null; let ligandDistance = ligandPickRadius;
      displayedEntries().filter(entry => entry.model).forEach(entry => {
        const hiddenChains = entry.hiddenChains || [];
        const candidates = !refine ? coarseAtoms(entry) : entry.atoms.length > 3000 ? refinedAtoms(entry, pageX, pageY) : entry.atoms;
        candidates.forEach(atom => {
          const screen = viewer.modelToScreen({ x: atom.x, y: atom.y, z: atom.z });
          if (!screen) return;
          const distance = Math.hypot(screen.x - pageX, screen.y - pageY);
          if (distance < bestDistance) { bestDistance = distance; best = { entry, atom }; }
          if (ligandsDrawn && atom.hetflag && distance < ligandDistance && !isWater(atom) && !hiddenChains.includes(atom.chain || '')) { ligandDistance = distance; ligand = { entry, atom }; }
        });
      });
      return { best, bestDistance, ligand, ligandDistance };
    };
    let found = search(!coarse);
    if (coarse && found.ligand) found = search(true);
    const { best, bestDistance, ligand, ligandDistance } = found;
    if (ligand && (!best || best.atom.hetflag || bestDistance >= ligandDistance - ligandPickMargin)) return ligand;
    return best;
  }

  /* ---- Dragging a label ----
     Every piece of text in the view can be picked up with a mouse or finger: residue labels and the text
     of callouts, measurements and corner titles. The drag is stored where that kind of text keeps
     its position — a model-space offset for anything attached to the structure, screen pixels for
     a corner title — so the figure survives a camera move. On a touchscreen a drag away from
     a label still rotates the model. */
  const labelMeasure = document.createElement('canvas').getContext('2d');
  /* Where a piece of text attached to the structure is drawn, in model space: a label at its residue
     plus its offset, a measurement's text at its midpoint or vertex plus its offset, a callout at the
     end of its leader, other annotation text at its midpoint. Null when its atoms are not loaded. */
  function canvasTextPoint(kind, record) {
    if (kind === 'label') return labelPosition(record);
    if (kind === 'measurement') { const anchor = measurementAnchor(null, record); return anchor ? shiftBy(anchor, record.offset) : null; }
    if (kind !== 'annotation' || !record.points || !record.points.length) return null;
    const points = record.points.map(resolvePoint); if (points.some(point => !point)) return null;
    return record.type === 'callout' ? calloutAnchor(points[0], record) : shiftBy(points.length > 1 ? midpoint(points[0], points[1]) : points[0], record.offset);
  }

  function draggableLabels() {
    const shown = new Set(displayedEntries().map(entry => entry.id));
    const byId = entriesById();
    const stage = root.querySelector('#gpv-stage');
    const items = [];
    labelRecords.filter(label => shown.has(label.entryId)).forEach(label => {
      items.push({ kind: 'label', record: label, position: labelPosition(label, byId), text: label.text, size: label.size || 12 });
    });
    annotationRecords.forEach(record => {
      if (!annotationHasLabel(record)) return;
      if (record.type === 'screen') {
        const margin = 16; const fontSize = 16 * record.size;
        const right = record.corner.endsWith('right'); const bottom = record.corner.startsWith('bottom');
        const x = Math.max(0, Math.min(stage.clientWidth, (right ? stage.clientWidth - margin : margin) + (record.dx || 0)));
        const y = Math.max(0, Math.min(stage.clientHeight, (bottom ? stage.clientHeight - margin : margin) + (record.dy || 0))) + (bottom ? -fontSize * 0.8 : fontSize * 0.8);
        items.push({ kind: 'screen', record, screen: { x, y }, anchor: right ? 'end' : 'start', text: record.text, size: fontSize });
        return;
      }
      if (!record.points.every(point => shown.has(point.entryId))) return;
      const position = canvasTextPoint('annotation', record); if (!position) return;
      items.push({ kind: 'annotation', record, position, text: record.text || pointName(record.points[0]), size: 13 * record.size });
    });
    measurementRecords.forEach(record => {
      if (!measurementDrawnIn(record, shown)) return;
      const position = canvasTextPoint('measurement', record); if (!position) return;
      /* A hydrogen bond or salt bridge drawn without its value has no text to hit or move. */
      const text = measurementLabelText(record); if (!text) return;
      items.push({ kind: 'measurement', record, position, text, size: 12 });
    });
    return items;
  }

  function labelHitAt(pageX, pageY) {
    if (typeof viewer.modelToScreen !== 'function') return null;
    const rect = root.querySelector('#gpv-stage').getBoundingClientRect();
    let best = null; let bestDistance = Infinity;
    draggableLabels().forEach(item => {
      const screen = item.screen ? { x: rect.left + scrollX + item.screen.x, y: rect.top + scrollY + item.screen.y } : viewer.modelToScreen(item.position);
      if (!screen) return;
      labelMeasure.font = '500 ' + item.size + 'px ' + figureFont();
      const halfWidth = Math.max(10, labelMeasure.measureText(String(item.text || '')).width / 2 + item.size * 0.45);
      const halfHeight = item.size * 0.95;
      const centre = item.anchor === 'end' ? { x: screen.x - halfWidth, y: screen.y } : item.anchor === 'start' ? { x: screen.x + halfWidth, y: screen.y } : screen;
      const dx = Math.abs(pageX - centre.x); const dy = Math.abs(pageY - centre.y);
      if (dx > halfWidth || dy > halfHeight) return;
      const distance = Math.hypot(dx, dy);
      if (distance < bestDistance) { bestDistance = distance; best = item; }
    });
    return best;
  }

  /* ---- Separating labels that landed on top of each other ----
     Compare this position writes one label per model at the same residue, and superposed models hold
     those atoms within a few ångström of each other: at anything but a close-up zoom the two boxes
     cover the same pixels and the press produces a figure that has to be repaired by hand — dozens
     of times over for a compared set. The boxes are measured exactly as the drag hit-test measures
     them, and the ones that collide are nudged down the screen into a stack. The nudge is written to
     the same `offset` the mouse writes, so it stays editable, resets from the label's own row,
     travels in the scene and undoes with the press that made it — and past leaderMinimum it grows
     the leader line back to the residue that says which label belongs to which. */
  const labelSeparationPadding = 3;
  const labelSeparationPasses = 6;
  /* A label may travel six of its own heights and no further, so one can never end up off the
     structure it names however tangled the pile it started in. */
  const labelSeparationCap = 6;

  /* Which boxes cover which is asked in three projections, and they do not agree. A figure panel is
     not the stage enlarged: its camera frames the scene its own way, while its text is drawn at
     overlayScale(plan) — at 178 mm, 300 dpi, 8 pt that is 2.78× the screen's text against a panel
     only ~1.11× the stage, so a label is about two and a half times larger *relative to the
     structure* on paper than on screen, and a pair that clears by a pixel on screen prints half on
     top of each other. So the geometry below is measured against whichever projection is asking —
     how it projects a point, its pixels per ångström, its camera and its text scale — and each
     caller hands in its own. */
  function labelBoxAt(projection, label, position) {
    const screen = projection.project(position);
    if (!screen || !Number.isFinite(screen.x) || !Number.isFinite(screen.y)) return null;
    const size = (label.size || 12) * projection.scale;
    labelMeasure.font = '500 ' + size + 'px ' + figureFont();
    const halfWidth = Math.max(10 * projection.scale, labelMeasure.measureText(String(label.text || '')).width / 2 + size * 0.45);
    return { x: screen.x, y: screen.y, halfWidth, halfHeight: size * 0.95 };
  }

  function labelScreenBox(label, byId = entriesById()) {
    if (typeof viewer.modelToScreen !== 'function') return null;
    return labelBoxAt({ project: point => viewer.modelToScreen(point), scale: 1 }, label, labelPosition(label, byId));
  }

  /* A measurement's text box on screen, measured as labelScreenBox measures a label's: what Separate
     labels compares (read by the regression suite). */
  function measurementScreenBox(record) {
    if (typeof viewer.modelToScreen !== 'function') return null;
    const anchor = measurementAnchor(null, record); if (!anchor) return null;
    const text = measurementLabelText(record); if (!text) return null;
    return labelBoxAt({ project: point => viewer.modelToScreen(point), scale: 1 }, { text, size: 12 }, shiftBy(anchor, record.offset));
  }

  function screenProjection() {
    if (typeof viewer.modelToScreen !== 'function') return null;
    const perAngstrom = pixelsPerAngstrom(viewer);
    if (!perAngstrom) return null;
    return { project: point => viewer.modelToScreen(point), perAngstrom, perAngstromAt: point => pixelsPerAngstrom(viewer, point) || perAngstrom, view: typeof viewer.getView === 'function' ? viewer.getView() : [0, 0, 0, 0, 0, 0, 0, 1], scale: 1 };
  }

  /* The projection of one figure panel: the export viewer as the panel's camera has left it, and
     the text size that panel's plan will draw at. Page coordinates or panel-local ones makes no
     difference to which boxes overlap — the shift between them is the same for every label — so the
     raw projection is enough, and what comes back out is a model-space position each drawer
     projects its own way. */
  function panelProjection(target, dimensions) {
    if (!target || typeof target.modelToScreen !== 'function' || typeof target.getView !== 'function') return null;
    const perAngstrom = pixelsPerAngstrom(target);
    if (!perAngstrom) return null;
    const height = dimensions && dimensions.height > 0 ? dimensions.height : 0;
    /* Panel-local pixels, as the SVG drawer projects (34 projectorFor): the legend and scale-bar boxes
       the placement keeps labels out of are measured in the panel's own frame. */
    const project = projectorFor(target);
    return { project, perAngstrom, perAngstromAt: point => pixelsPerAngstrom(target, point) || perAngstrom, view: target.getView(), scale: overlayScale(dimensions), frameHeight: height, frameWidth: dimensions && dimensions.width > 0 ? dimensions.width : 0 };
  }

  /* What a separation pass moves and avoids: every shown residue label and every shown measurement's
     text, each as { record, kind, anchor, text, size } — the box labelBoxAt measures is the text at
     its size, and the offset the pass writes is the record's own, so a label and a measurement mean
     the same thing by it. A measurement's model order is its first point's. */
  function separationItems(byId, shown) {
    const items = [];
    labelRecords.filter(label => shown.has(label.entryId)).forEach(label => {
      items.push({ record: label, kind: 'label', entryId: label.entryId, anchor: labelAnchor(label, byId), text: label.text, size: label.size || 12 });
    });
    measurementRecords.forEach(record => {
      if (!measurementDrawnIn(record, shown)) return;
      const points = record.points.map(resolvePoint); if (points.some(point => !point)) return;
      const text = measurementLabelText(record); if (!text) return;
      items.push({ record, kind: 'measurement', entryId: record.points[0].entryId, anchor: measurementAnchor(points, record), text, size: 12 });
    });
    return items;
  }

  /* options.include picks the labels this press is allowed to move — the position labels, say, or
     only the ones it just added. A measurement is moved only by a press with no such choice (Separate
     labels itself, and a figure panel's placement); a press that names its labels leaves measurement
     text where it is but still steers its labels clear of it. options.keepPlaced (on unless asked otherwise) leaves a label the
     user has dragged exactly where the user put it. Either way every label on screen still counts as
     something to avoid: a label moved out of one collision must not land in another.
     options.write off resolves without moving anything: the run answers where the labels would go
     and leaves labelRecords alone, which is how a panel gets its own placement without disturbing
     the one on screen. Either way `placed` carries the resolved model-space position of every label
     the run looked at, keyed by record. options.shown narrows the run to what one panel actually
     draws. */
  function separateLabelsIn(projection, options = {}) {
    const byId = entriesById();
    const shown = options.shown instanceof Set ? options.shown : new Set(displayedEntries().map(entry => entry.id));
    const order = new Map(structures.map((entry, index) => [entry.id, index]));
    const keepPlaced = options.keepPlaced !== false;
    const choosing = typeof options.include === 'function';
    /* options.includeMeasurements lets a press that names its labels name measurements too (Focus moves
       its own labels and its own interaction values, 04d). */
    const include = (item) => (item.kind === 'label' ? !choosing || options.include(item.record) : !choosing || (options.includeMeasurements === true && options.include(item.record)));
    const write = options.write !== false;
    const padding = labelSeparationPadding * projection.scale;
    const items = separationItems(byId, shown).map(item => ({
      ...item,
      movable: include(item) && !(keepPlaced && labelOffsetLength(item.record) > 0 && !item.record.autoPlaced),
      /* Ties are broken by the order the models were loaded, so the reference model's label is the
         one that keeps its place and the rest stack under it; within a model a residue label comes
         before a measurement, so of the two it is the measurement's text that gives way. */
      order: order.has(item.entryId) ? order.get(item.entryId) : structures.length,
      shift: 0
    }));
    const placed = new Map();
    if (items.length < 2) return { moved: 0, movedLabels: 0, movedMeasurements: 0, changed: 0, changedLabels: 0, changedMeasurements: 0, remaining: 0, blocked: 0, overlapping: false, placed, items: [] };
    items.sort((a, b) => a.order - b.order);
    /* Which labels cover each other is a question about the current framing, and an offset this
       routine wrote at some earlier one is this run's to recompute rather than to build on: starting
       from the residue again makes a second press at the same camera a no-op instead of a drift,
       keeps the cap a real bound on how far a label can end up from its residue — and is what lets a
       panel place a label for print without inheriting the screen's answer. */
    items.forEach(item => {
      /* What the record holds before this run, to tell a press that changes nothing from one that does. */
      item.before = item.record.offset || null;
      item.wasAuto = Boolean(item.movable && item.record.autoPlaced);
      item.base = item.movable && item.record.autoPlaced ? null : item.record.offset || null;
      if (write && item.movable && item.record.autoPlaced) { item.record.offset = null; delete item.record.autoPlaced; }
      /* Pixels per ångström at the label's own depth: in perspective a shift worked out in pixels at
         the model centre would put a label nearer the camera too far down, and one behind too little. */
      item.perAngstrom = (projection.perAngstromAt && projection.perAngstromAt(shiftBy(item.anchor, item.base))) || projection.perAngstrom;
    });
    const up = screenAxisInModelSpace(projection.view, { x: 0, y: 1, z: 0 });
    /* Screen y grows downward, the model-space "up" axis does not: the same sign convention the drag
       uses, so a separated label and a dragged one mean the same thing by their offset. */
    const offsetFor = item => {
      const base = item.base || { x: 0, y: 0, z: 0 };
      const step = item.shift / item.perAngstrom;
      return { x: base.x - up.x * step, y: base.y - up.y * step, z: base.z - up.z * step };
    };
    const positionFor = item => shiftBy(item.anchor, offsetFor(item));
    let overlapping = false;
    let blocked = 0;
    for (let pass = 0; pass < labelSeparationPasses; pass += 1) {
      /* Re-projected every pass: a label that has just moved is in a new place, and the pixels it
         covers there are what the next collision has to be measured against. */
      const boxes = items.map(item => labelBoxAt(projection, item, positionFor(item)));
      let collided = false;
      blocked = 0;
      for (let i = 0; i < items.length; i += 1) {
        for (let j = i + 1; j < items.length; j += 1) {
          const a = boxes[i]; const b = boxes[j];
          if (!a || !b) continue;
          if (Math.abs(b.x - a.x) >= a.halfWidth + b.halfWidth + padding) continue;
          const overlapY = a.halfHeight + b.halfHeight + padding - Math.abs(b.y - a.y);
          if (overlapY <= 0) continue;
          collided = true; overlapping = true;
          /* One of the pair keeps its place: the later model's label is the one that gives way, and
             only if both are locked is there nothing to be done about the collision. */
          const mover = items[j].movable ? j : items[i].movable ? i : -1;
          if (mover < 0) { blocked += 1; continue; }
          const other = mover === j ? i : j;
          const away = boxes[mover].y >= boxes[other].y ? 1 : -1;
          /* Six of the label's own heights — except that in a panel, at print text size, six heights
             can be more than the whole cell: a site with a dozen positions compared at it cannot be
             untangled however far the labels travel, and travelling that far only turns an overlap
             into a label the reader never sees, or, in the SVG, one sitting over the next panel. So a
             panel also bounds the travel by its own frame. The stage has no such frame — it scrolls
             and turns — and keeps the rule it has always had. */
          const cap = Math.min(labelSeparationCap * boxes[mover].halfHeight * 2, projection.frameHeight ? projection.frameHeight / 2 : Infinity);
          let wanted = Math.max(-cap, Math.min(cap, items[mover].shift + away * overlapY));
          if (projection.frameHeight) {
            const wall = Math.min(boxes[mover].halfHeight, projection.frameHeight / 2);
            const y = boxes[mover].y + wanted - items[mover].shift;
            wanted += Math.max(wall, Math.min(projection.frameHeight - wall, y)) - y;
          }
          boxes[mover].y += wanted - items[mover].shift;
          items[mover].shift = wanted;
        }
      }
      if (!collided) break;
    }
    /* The pairs still covering each other where the run leaves them, measured as the passes measure. */
    const finalBoxes = items.map(item => labelBoxAt(projection, item, positionFor(item)));
    let remaining = 0;
    for (let i = 0; i < finalBoxes.length; i += 1) {
      for (let j = i + 1; j < finalBoxes.length; j += 1) {
        const a = finalBoxes[i]; const b = finalBoxes[j];
        if (a && b && Math.abs(b.x - a.x) < a.halfWidth + b.halfWidth + padding && Math.abs(b.y - a.y) < a.halfHeight + b.halfHeight + padding) remaining += 1;
      }
    }
    /* Which records end up with an offset other than the one they had: a second press at the same
       camera recomputes the same shifts, and is no move at all. */
    const sameOffset = (a, b) => (labelOffsetLength({ offset: a }) === 0 && labelOffsetLength({ offset: b }) === 0) || (Boolean(a) && Boolean(b) && ['x', 'y', 'z'].every(axis => Math.abs((a[axis] || 0) - (b[axis] || 0)) < 1e-6));
    const changedItems = items.filter(item => !sameOffset(item.before, item.shift ? offsetFor(item) : item.wasAuto ? null : item.before));
    items.forEach(item => {
      placed.set(item.record, positionFor(item));
      if (!write || !item.shift) return;
      item.record.offset = offsetFor(item);
      item.record.autoPlaced = true;
    });
    const moved = items.filter(item => item.shift !== 0);
    const movedMeasurements = moved.filter(item => item.kind === 'measurement').length;
    const changedMeasurements = changedItems.filter(item => item.kind === 'measurement').length;
    return { moved: moved.length, movedLabels: moved.length - movedMeasurements, movedMeasurements, changed: changedItems.length, changedLabels: changedItems.length - changedMeasurements, changedMeasurements, remaining, blocked, overlapping, placed, items };
  }

  /* Returns null when the view cannot be projected yet, so the caller can say so rather than guess. */
  function separateLabels(options = {}) {
    const projection = screenProjection();
    return projection ? separateLabelsIn(projection, options) : null;
  }

  /* Where one figure panel's labels belong, worked out in that panel's own camera and text size and
     handed to the drawing pass as a position per label. The figure is a rendering, not an edit:
     labelRecords is not touched, so exporting never moves a label on screen. Null when the panel
     cannot be projected, or when every label already sits clear — then it draws what the screen has.

     Since 2.53.0 the panel's furniture is part of the question: the legend's box and the scale bar's
     are occupied, and so is the frame's edge, so no label or value prints under the key (FC4-3, FC4-4)
     or half off the figure (FC4-13). Each label is placed greedily, reference model first, at the
     nearest free spot on rings around where it would sit — down, up, sideways, diagonally, in steps
     of its own box — so a pile spreads into the space beside it rather than a column running under the
     legend; a compared position's label also keeps off its own side chain, with a leader back to it.
     A label the user dragged keeps its place unless the furniture covers it. What still overlaps is
     counted for the export's status line (labelPlacementNote). */
  function panelLabelPlacement(target, dimensions, shownIds) {
    const projection = panelProjection(target, dimensions);
    if (!projection) return null;
    const byId = entriesById();
    const items = separationItems(byId, shownIds);
    if (!items.length) return null;
    const width = projection.frameWidth; const height = projection.frameHeight;
    const scale = projection.scale; const padding = labelSeparationPadding * scale;
    const obstacles = panelFurnitureBoxes(target, dimensions);
    /* The side chains the compared positions are about: a position label is not printed over its own. */
    items.filter(item => item.kind === 'label' && item.record.kind === 'position').forEach(item => {
      const entry = byId.get(item.record.entryId); if (!entry) return;
      const atoms = entry.atoms.filter(atom => sameResidue(atom, item.record.chain, item.record.resi, insertionCodeOf(item.record)) && !/^(N|C|O|H.*)$/.test(atom.atom || ''));
      const points = atoms.map(atom => projection.project(atom)).filter(point => point && Number.isFinite(point.x));
      if (!points.length) return;
      const xs = points.map(point => point.x); const ys = points.map(point => point.y); const grow = 4 * scale;
      item.ownBox = { left: Math.min(...xs) - grow, right: Math.max(...xs) + grow, top: Math.min(...ys) - grow, bottom: Math.max(...ys) + grow };
    });
    const order = new Map(structures.map((entry, index) => [entry.id, index]));
    const up = screenAxisInModelSpace(projection.view, { x: 0, y: 1, z: 0 });
    const right = screenAxisInModelSpace(projection.view, { x: 1, y: 0, z: 0 });
    items.forEach(item => {
      item.handPlaced = labelOffsetLength(item.record) > 0 && !item.record.autoPlaced;
      item.base = item.handPlaced ? item.record.offset : null;
      item.start = shiftBy(item.anchor, item.base);
      item.perAngstrom = (projection.perAngstromAt && projection.perAngstromAt(item.start)) || projection.perAngstrom;
      item.box = labelBoxAt(projection, item, item.start);
      item.order = order.has(item.entryId) ? order.get(item.entryId) : structures.length;
    });
    const rect = (box, dx = 0, dy = 0) => (box ? { left: box.x + dx - box.halfWidth, right: box.x + dx + box.halfWidth, top: box.y + dy - box.halfHeight, bottom: box.y + dy + box.halfHeight } : null);
    const overlap = (a, b, pad = 0) => { const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left) + pad; const tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + pad; return wide > 0 && tall > 0 ? wide * tall : 0; };
    const outside = r => (width && height ? Math.max(0, -r.left) * (r.bottom - r.top) + Math.max(0, r.right - width) * (r.bottom - r.top) + Math.max(0, -r.top) * (r.right - r.left) + Math.max(0, r.bottom - height) * (r.right - r.left) : 0);
    const cost = (r, placed, own) => placed.reduce((sum, other) => sum + overlap(r, other, padding), 0) + obstacles.reduce((sum, other) => sum + overlap(r, other), 0) + (own ? overlap(r, own) : 0) + outside(r) * 4;
    /* Where every label is now, scored the same way, to tell whether the placement is needed at all. */
    const current = items.map(item => ({ item, r: rect(labelBoxAt(projection, item, shiftBy(item.anchor, item.record.offset))) }));
    const before = current.reduce((sum, entry, index) => (entry.r ? sum + cost(entry.r, current.slice(0, index).map(other => other.r).filter(Boolean), entry.item.ownBox) : sum), 0);
    if (before <= 0) return null;
    const sorted = [...items].sort((a, b) => (a.handPlaced === b.handPlaced ? 0 : a.handPlaced ? -1 : 1) || a.order - b.order || (a.kind === b.kind ? 0 : a.kind === 'label' ? -1 : 1));
    const placed = []; const positions = new Map(); let remaining = 0; let after = 0;
    sorted.forEach(item => {
      const r0 = rect(item.box);
      if (!r0) { positions.set(item.record, item.start); return; }
      const w = r0.right - r0.left + padding; const h = r0.bottom - r0.top + padding;
      const candidates = [[0, 0]];
      for (let k = 1; k <= 8; k += 1) {
        candidates.push([0, k * h], [0, -k * h], [k * w * 0.6, 0], [-k * w * 0.6, 0], [k * w * 0.6, k * h], [-k * w * 0.6, k * h], [k * w * 0.6, -k * h], [-k * w * 0.6, -k * h]);
      }
      /* A label the user placed stays, unless the legend, the bar or the edge covers it. */
      const pool = item.handPlaced && cost(r0, [], null) === 0 ? [[0, 0]] : candidates;
      let best = null;
      for (const [dx, dy] of pool) {
        const r = { left: r0.left + dx, right: r0.right + dx, top: r0.top + dy, bottom: r0.bottom + dy };
        const score = cost(r, placed, item.ownBox);
        if (!best || score < best.score - 1e-6) best = { dx, dy, r, score };
        if (score <= 0) break;
      }
      placed.push(best.r); after += best.score; if (best.score > 0) remaining += 1;
      const step = 1 / item.perAngstrom; const base = item.base || { x: 0, y: 0, z: 0 };
      positions.set(item.record, { x: item.anchor.x + base.x + (right.x * best.dx - up.x * best.dy) * step, y: item.anchor.y + base.y + (right.y * best.dx - up.y * best.dy) * step, z: item.anchor.z + base.z + (right.z * best.dx - up.z * best.dy) * step });
    });
    if (after >= before) return null;
    if (remaining && exportRendering()) {
      labelPlacementMisses = labelPlacementMisses || [];
      labelPlacementMisses.push({ panel: (dimensions && dimensions.panel) || '', remaining });
    }
    return positions;
  }
  /* The boxes a panel's furniture takes: its legend and its scale bar, laid out exactly as the export
     will draw them (31 furnitureLayout). A plan says whether its panel has them — `legend` and `bar`
     false for a comparison cell, whose key is in the footer — and otherwise the figure's settings do. */
  function panelFurnitureBoxes(target, dimensions) {
    if (!dimensions || !(dimensions.width > 0)) return [];
    const wanted = dimensions.legend !== undefined ? Boolean(dimensions.legend) : legendWanted();
    let bar = null;
    if (dimensions.bar !== false) {
      /* Asked quietly: the drawing pass asks again, and that is the call that records a miss. */
      const misses = scaleBarMisses; scaleBarMisses = null;
      try { bar = scaleBarSpec(target, dimensions); } finally { scaleBarMisses = misses; }
    }
    if (!wanted && !bar) return [];
    const layout = furnitureLayout(dimensions.width, dimensions.height, figureScale(dimensions), bar, figurePalette(), wanted, true, dimensions.panel || '');
    return [layout.legendRect, layout.barRect].filter(Boolean);
  }
  /* Labels the print placement could not clear, per export: " · 2 labels in panel B still overlap". */
  let labelPlacementMisses = null;
  function labelPlacementNote() {
    const misses = labelPlacementMisses || []; labelPlacementMisses = null;
    if (!misses.length) return '';
    const total = misses.reduce((sum, miss) => sum + miss.remaining, 0); const panels = [...new Set(misses.map(miss => miss.panel).filter(Boolean))];
    return ' · ' + total + ' label' + (total === 1 ? '' : 's') + (panels.length ? ' in panel' + (panels.length === 1 ? ' ' : 's ') + panels.join(', ') : '') + ' could not be placed clear of the others at print size — drag them, or zoom in';
  }

  /* How much of itself a set of label boxes covers: the summed area of every overlapping pair. */
  function labelCoveredArea(boxes) {
    let total = 0;
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i]; const b = boxes[j];
        if (!a || !b) continue;
        const wide = Math.min(a.x + a.halfWidth, b.x + b.halfWidth) - Math.max(a.x - a.halfWidth, b.x - b.halfWidth);
        const tall = Math.min(a.y + a.halfHeight, b.y + b.halfHeight) - Math.max(a.y - a.halfHeight, b.y - b.halfHeight);
        if (wide > 0 && tall > 0) total += wide * tall;
      }
    }
    return total;
  }

  let labelDrag = null;
  function startLabelDrag(item, event, threshold = 0) {
    labelDrag = { item, x: event.pageX, y: event.pageY, moved: false, threshold };
    root.querySelector('#gpv-stage').style.cursor = 'grabbing';
  }
  function moveLabelDrag(event) {
    const drag = labelDrag; if (!drag) return;
    const dx = event.pageX - drag.x; const dy = event.pageY - drag.y;
    if ((!dx && !dy) || (!drag.moved && Math.hypot(dx, dy) < drag.threshold)) return;
    /* The undo step is taken on the first real move, not on the press: a press that only opens the
       editor has changed nothing and must leave no empty step behind. */
    if (!drag.moved) remember(drag.item.kind === 'measurement' ? 'measurement text move' : drag.item.kind === 'label' ? 'label position' : 'annotation text move');
    drag.x = event.pageX; drag.y = event.pageY; drag.moved = true;
    nudgeCanvasText(drag.item, dx, dy);
    rebuildOverlays();
  }
  /* A press on a piece of text that never moved was a click on it: that opens the editor for it —
     unless measuring, drawing or an armed Measure to… is waiting for an atom, when the click goes to
     the atom under the text, as it would with no text there (and the status says so when there is no
     atom under it). A cancelled pointer (no event) is not a click. Text that was dragged becomes the
     active text, so the arrow keys and Delete act on it next. */
  function endLabelDrag(event) {
    const drag = labelDrag; labelDrag = null;
    root.querySelector('#gpv-stage').style.cursor = '';
    if (!drag) return;
    renderCanvasTextLists(drag.item.kind);
    if (drag.moved) {
      setActiveText(drag.item.kind, drag.item.record);
      const noun = canvasTextNoun(drag.item.kind);
      updateStatus(noun.charAt(0).toUpperCase() + noun.slice(1) + (drag.item.kind === 'measurement' ? ' text' : '') + (drag.threshold ? ' moved · tap the row arrows to nudge it, or use Undo' : ' moved · arrow keys nudge it, Delete removes it, Reset in its row puts it back'));
      return;
    }
    if (!event) return;
    if (annotationActive || measurementActive || measureFrom) {
      const hit = pickAtomAt(event.pageX, event.pageY);
      if (hit) handleAtomClick(hit.entry, hit.atom);
      else updateStatus('That click landed on text, not an atom — click an atom beside the text');
      return;
    }
    openLabelEditorForItem(drag.item);
  }

  let pointerStart = null;
  function watchStageClicks() {
    const stage = root.querySelector('#gpv-stage');
    let labelTouch = null;
    let swallowTouch = false;
    stage.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && swallowTouch) return;
      /* The label editor and the box selection's popover live inside the stage; a press on their
         own fields or buttons is not a press on the structure. Anywhere else on the stage closes
         them — the editor uncommitted, the popover keeping its highlight — before anything else. */
      if (isInLabelEditor(event.target) || isInBoxPopover(event.target)) return;
      closeLabelEditor(false);
      closeBoxPopover(false);
      if (event.button !== 0) return;
      /* Shift (or the Drag to select toggle) makes the drag a selection rectangle (04b). */
      if (beginBoxSelection(event)) return;
      if (event.pointerType !== 'touch') {
        const hit = labelHitAt(event.pageX, event.pageY);
        if (hit) {
          /* Capture phase: stopping here keeps the click away from 3Dmol, so the camera
             stays put while the label moves. */
          event.preventDefault(); event.stopPropagation();
          try { stage.setPointerCapture(event.pointerId); } catch { /* capture is optional */ }
          startLabelDrag(hit, event);
          return;
        }
      }
      pointerStart = { x: event.pageX, y: event.pageY, time: Date.now() };
    }, true);
    /* 3Dmol tracks touch events independently of pointer events. Own only a gesture that
       starts on a label, before the model sees it, leaving all other camera gestures alone. */
    const consumeTouch = event => { event.preventDefault(); event.stopImmediatePropagation(); };
    const findTouch = (touches, id) => Array.from(touches).find(touch => touch.identifier === id);
    stage.addEventListener('touchstart', event => {
      if (swallowTouch) {
        if (labelTouch !== null && event.touches.length > 1) { endLabelDrag(); labelTouch = null; }
        consumeTouch(event); return;
      }
      if (event.touches.length !== 1 || boxSelectMode || boxDrag || annotationActive || measurementActive || measureFrom || isInLabelEditor(event.target) || isInBoxPopover(event.target)) return;
      const touch = event.changedTouches[0];
      const hit = touch && labelHitAt(touch.pageX, touch.pageY);
      if (!hit) return;
      pointerStart = null;
      labelTouch = touch.identifier; swallowTouch = true;
      startLabelDrag(hit, touch, 5);
      consumeTouch(event);
    }, { capture: true, passive: false });
    stage.addEventListener('touchmove', event => {
      if (!swallowTouch) return;
      const touch = labelTouch !== null && findTouch(event.changedTouches, labelTouch);
      if (touch) moveLabelDrag(touch);
      consumeTouch(event);
    }, { capture: true, passive: false });
    for (const type of ['touchend', 'touchcancel']) stage.addEventListener(type, event => {
      if (!swallowTouch) return;
      const touch = labelTouch !== null && findTouch(event.changedTouches, labelTouch);
      if (type === 'touchcancel' || touch) {
        if (touch && type === 'touchend') moveLabelDrag(touch);
        if (labelDrag) endLabelDrag(type === 'touchend' ? touch : undefined);
        labelTouch = null;
      }
      if (!event.touches.length) swallowTouch = false;
      consumeTouch(event);
    }, { capture: true, passive: false });
    stage.addEventListener('pointermove', event => {
      if (!labelDrag || event.pointerType === 'touch') return;
      event.preventDefault(); event.stopPropagation();
      moveLabelDrag(event);
    }, true);
    stage.addEventListener('pointerup', event => {
      if (!labelDrag || event.pointerType === 'touch') return;
      event.preventDefault(); event.stopPropagation();
      endLabelDrag(event);
    }, true);
    stage.addEventListener('pointercancel', event => { if (labelDrag && event.pointerType !== 'touch') endLabelDrag(); }, true);
    stage.addEventListener('pointerup', event => {
      const start = pointerStart; pointerStart = null;
      if (event.pointerType === 'touch' && swallowTouch) return;
      if (!start || event.button !== 0 || Math.hypot(event.pageX - start.x, event.pageY - start.y) > 4 || Date.now() - start.time > 700) return;
      const hit = pickAtomAt(event.pageX, event.pageY);
      /* A click that no drawing or measurement took is a request to label the residue. */
      if (hit && !handleAtomClick(hit.entry, hit.atom)) openLabelEditorForResidue(hit.entry, hit.atom);
    });
    /* Scrolling zooms the camera under the editor; the editor goes rather than float over a
       residue it no longer marks. */
    stage.addEventListener('wheel', event => { if (!isInLabelEditor(event.target)) closeLabelEditor(false); }, { passive: true });
    /* Hover readout: nearest Cα within a few pixels, at most once per frame, and
       never while a drag is in progress. */
    const readout = root.querySelector('#gpv-hover');
    let hoverFrame = 0; let hoverAt = null;
    stage.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || pointerStart || boxDrag) return;
      if (isInLabelEditor(event.target) || isInBoxPopover(event.target)) { hoverAt = null; stage.style.cursor = ''; return; }
      hoverAt = { x: event.pageX, y: event.pageY };
      if (hoverFrame) return;
      hoverFrame = requestAnimationFrame(() => {
        hoverFrame = 0;
        if (!hoverAt) return;
        /* While Drag to select is on, a drag from a label draws a box, so it offers no move. */
        const overLabel = !boxSelectMode && labelHitAt(hoverAt.x, hoverAt.y);
        stage.style.cursor = overLabel ? 'grab' : '';
        if (overLabel) { readout.textContent = 'Drag to move · click to edit “' + clipText(String(overLabel.text || ''), 40) + '”'; return; }
        const hit = pickAtomAt(hoverAt.x, hoverAt.y, true);
        readout.textContent = hit ? describeResidue(hit.entry, hit.atom) + (displayedEntries().length > 1 ? ' · ' + displayName(hit.entry) : '') : '';
        const next = hit ? { entryId: hit.entry.id, chain: hit.atom.chain || '', resi: hit.atom.resi, icode: insertionCodeOf(hit.atom) } : null;
        const changed = next ? !sequenceHover || sequenceHover.entryId !== next.entryId || sequenceHover.chain !== next.chain || sequenceHover.resi !== next.resi || (sequenceHover.icode || '') !== next.icode : Boolean(sequenceHover);
        if (changed) { sequenceHover = next; renderSequenceSoon(); }
      });
    });
    stage.addEventListener('pointerleave', () => { hoverAt = null; readout.textContent = ''; if (sequenceHover) { sequenceHover = null; renderSequenceSoon(); } });
  }

  /* Returns true when drawing or measuring took the click. The callers that open the label editor
     (a click in the viewer, a pick in the sequence strip) open it only when this returns false, so
     the mode check lives here alone; Go to and the contact map call it for selection only. */
  function handleAtomClick(entry, atom) {
    selectResidue(entry, atom);
    /* The second click of an armed Measure to… (04c); it is never armed while a mode is on. */
    if (measureFrom) { finishMeasureTo(entry, atom); return true; }
    if (annotationActive) { handleAnnotationClick(entry, atom); return true; }
    if (!measurementActive) return false;
    measurementDraft.push(atomReference(entry, atom));
    const required = root.querySelector('#gpv-measure-type').value === 'angle' ? 3 : 2;
    root.querySelector('#gpv-measure-state').textContent = 'Selected ' + measurementDraft.length + ' of ' + required + ' atoms.';
    if (measurementDraft.length >= required) {
      remember('measurement');
      measurementRecords.push({ id: nextAnnotationId++, type: root.querySelector('#gpv-measure-type').value, points: measurementDraft.slice(0, required) });
      measurementDraft = [];
      renderMeasurementList(); rebuildOverlays();
      root.querySelector('#gpv-measure-state').textContent = 'Measurement added. Select ' + required + ' atoms for another.';
    }
    return true;
  }

  function toggleMeasurement() {
    /* Nothing to click with nothing loaded; Start drawing is disabled then, and this says why. */
    if (!measurementActive && !structures.length) { updateStatus('Load a model first — then Start measuring and click its atoms'); return; }
    measurementActive = !measurementActive; measurementDraft = [];
    if (measurementActive && annotationActive) toggleAnnotating(false);
    if (measurementActive && boxSelectMode) setBoxSelectMode(false);
    measureToModesChanged();
    root.querySelector('#gpv-measure').textContent = measurementActive ? 'Stop measuring' : 'Start measuring';
    const required = root.querySelector('#gpv-measure-type').value === 'angle' ? 3 : 2;
    root.querySelector('#gpv-measure-state').textContent = measurementActive ? 'Select ' + required + ' atoms in the viewer.' : 'Measurement mode is off.';
  }

