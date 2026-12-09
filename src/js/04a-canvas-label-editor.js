  /* ---------- Canvas label editor ----------
     Labelling used to mean clicking a residue, finding the Annotate tab, typing in its field and
     pressing a button a screen away from the residue being named. The editor brings that field to
     the residue: a small popover inside the stage, anchored beside the residue, that takes the
     text and Enter. It is UI state only — a commit goes through the same records, the same undo
     step and the same renderers as the panel does, so nothing saved in a scene, session, share
     link or report changes shape because of it. */

  /* Which piece of text the arrow keys move and Delete removes. Stored by identity — a label's
     `key`, an annotation's or a measurement's `id` — rather than by object, because addOrEditLabel replaces a record
     with a merged copy and undo rebuilds every array from a clone: a stored reference would go on
     pointing at an object nothing draws any more. */
  let activeText = null;
  /* { kind: 'new' | 'label' | 'annotation' | 'measurement', entryId, atom, key, id, textKind } while
     the editor is open; null when it is closed. */
  let labelEditor = null;
  let labelEditorFrame = 0;
  let labelEditorHost = null;
  /* The Annotate panel's readout before anything is selected; the same words as the page's markup,
     so Clear all puts back what a fresh page shows. */
  const idleResidueText = 'Click a residue in the viewer or the sequence strip to inspect it — a label editor opens at it. L opens it for the selected residue. Shift-drag over the model, or Drag to select, picks a region to highlight and label.';

  function canvasTextIdentity(kind, record) {
    if (kind === 'label') return { kind, key: record.key || null, record };
    return { kind, id: record.id, record };
  }

  /* The live record behind an identity, or null once it has gone (removed, cleared, undone). */
  function resolveCanvasText(identity) {
    if (!identity) return null;
    if (identity.kind === 'label') {
      const record = identity.key ? labelRecords.find(label => label.key === identity.key) : labelRecords.find(label => label === identity.record);
      return record ? { kind: 'label', record } : null;
    }
    if (identity.kind === 'measurement') {
      const record = measurementRecords.find(item => item.id === identity.id);
      return record ? { kind: 'measurement', record } : null;
    }
    const record = annotationRecords.find(item => item.id === identity.id);
    return record ? { kind: record.type === 'screen' ? 'screen' : 'annotation', record } : null;
  }

  function activeCanvasText() {
    const resolved = resolveCanvasText(activeText);
    if (!resolved && activeText) activeText = null;
    return resolved;
  }

  /* Read by drawLabels on the main viewer only: the outline says which label the arrows will move,
     and must never reach a figure. */
  function activeLabelRecord() {
    const resolved = activeCanvasText();
    return resolved && resolved.kind === 'label' ? resolved.record : null;
  }

  /* The same for drawMeasurements: the measurement whose text the arrow keys move, ringed on the
     main viewer alone. */
  function activeMeasurementRecord() {
    const resolved = activeCanvasText();
    return resolved && resolved.kind === 'measurement' ? resolved.record : null;
  }

  /* A 2 px ring in the interface accent. Outlined and plain text have no box to ring, so they are given
     a transparent one — the border alone shows, and the text keeps its look, halo included. */
  function activeLabelStyle(style) {
    const ring = { ...style, borderColor: themeColor('--primary', '#339cff'), borderOpacity: 1, borderThickness: 2 };
    if (!style.showBackground) { ring.showBackground = true; ring.backgroundOpacity = 0; }
    return ring;
  }

  function setActiveText(kind, record, shouldRender = true) {
    activeText = record ? canvasTextIdentity(kind, record) : null;
    if (shouldRender) rebuildOverlays();
  }

  function clearActiveText(shouldRender = true) {
    if (!activeText) return;
    activeText = null;
    if (shouldRender) rebuildOverlays();
  }

  /* One move for every way a label is moved — the mouse drag, the arrow keys, the row buttons — in
     screen pixels with y growing downward. Text attached to the structure keeps a model-space
     offset, so the screen step is turned into ångström along the camera's own right and up axes;
     a corner title keeps screen pixels. Callers take their own undo step: a drag takes one for the
     whole gesture, a key press one per press. The pixels per ångström are measured at the text's own
     anchor, every move: in perspective a label nearer the camera than the model centre moves further
     per ångström than one behind it, and measured at the centre an arrow press or a drag after Go to
     moved the text half the distance asked. */
  function nudgeCanvasText(item, dxScreen, dyScreen, perAngstrom = null) {
    const record = item.record;
    if (item.kind === 'screen') {
      record.dx = (record.dx || 0) + dxScreen;
      record.dy = (record.dy || 0) + dyScreen;
      return;
    }
    const scale = perAngstrom || pixelsPerAngstrom(viewer, canvasTextPoint(item.kind, record)) || pixelsPerAngstrom(viewer) || 20;
    const view = typeof viewer.getView === 'function' ? viewer.getView() : [0, 0, 0, 0, 0, 0, 0, 1];
    const right = screenAxisInModelSpace(view, { x: 1, y: 0, z: 0 });
    const up = screenAxisInModelSpace(view, { x: 0, y: 1, z: 0 });
    const step = 1 / scale;
    const offset = record.offset || { x: 0, y: 0, z: 0 };
    record.offset = {
      x: offset.x + (right.x * dxScreen - up.x * dyScreen) * step,
      y: offset.y + (right.y * dxScreen - up.y * dyScreen) * step,
      z: offset.z + (right.z * dxScreen - up.z * dyScreen) * step
    };
    /* Once a hand has been on it the placement is the user's, and Separate labels leaves it alone. */
    if (item.kind === 'label' || item.kind === 'measurement') delete record.autoPlaced;
  }

  function renderCanvasTextLists(kind) {
    if (kind === 'label') renderLabelList(); else if (kind === 'measurement') renderMeasurementList(); else renderAnnotationList();
  }

  function labelEditorElement() {
    if (labelEditorHost) return labelEditorHost;
    const host = document.createElement('div');
    host.id = 'gpv-label-editor'; host.className = 'gpv-label-editor'; host.hidden = true;
    host.setAttribute('role', 'group');
    const head = document.createElement('div'); head.className = 'gpv-label-editor-head';
    const residue = document.createElement('span'); residue.className = 'gpv-label-editor-residue text-small';
    const close = document.createElement('button'); close.type = 'button'; close.className = 'btn btn-ghost gpv-label-editor-close';
    close.textContent = '×'; close.title = 'Close (Esc)'; close.setAttribute('aria-label', 'Close the editor');
    /* Box (2.55.0): whether this text sits on its paper. It shows what the figure's Label style gives
       until it is switched; a switch is this text's own (`box`, 03 recordLabelStyle), one undo step. */
    const box = document.createElement('label'); box.className = 'form-check gpv-check text-small gpv-label-editor-box';
    box.title = 'On: this text sits on a box of the figure’s paper. Off: the letters alone, outlined in the paper colour (plain when Label style is Plain text). Overrides Annotate → Label style for this text only';
    const boxInput = document.createElement('input'); boxInput.type = 'checkbox'; boxInput.className = 'form-check-input'; boxInput.id = 'gpv-label-editor-box';
    const boxText = document.createElement('span'); boxText.className = 'form-check-label'; boxText.textContent = 'Box';
    box.append(boxInput, boxText);
    boxInput.addEventListener('change', () => setLabelEditorBox(boxInput.checked));
    head.append(residue, box, close);
    const input = document.createElement('input');
    input.id = 'gpv-label-editor-text'; input.className = 'form-control'; input.type = 'text'; input.maxLength = 120;
    input.autocomplete = 'off'; input.setAttribute('aria-label', 'Label text');
    const actions = document.createElement('div'); actions.className = 'gpv-label-editor-actions';
    const commit = document.createElement('button'); commit.type = 'button'; commit.className = 'btn btn-primary'; commit.id = 'gpv-label-editor-commit';
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'btn btn-ghost'; remove.id = 'gpv-label-editor-remove'; remove.textContent = 'Remove';
    /* The residue card's facts line, its contacts list, Measure to…, the measure choice, Contacts and
       the distances CSV (04c). */
    const card = residueCardElements();
    actions.append(commit, card.paint, card.paintColor, card.focus, card.measure, card.atoms, card.contacts, card.distances, card.polar, remove);
    /* A measurement's own controls (04): Name the atoms, Show value, colour, Dashed and the atoms it
       joins. Hidden for every other kind of text. */
    const measure = measurementEditorElement();
    host.append(head, card.facts, card.list, input, measure, actions);
    /* Enter and Esc are the editor's own. Stopping them here keeps the page's shortcuts from also
       acting on them — Esc would otherwise leave full screen or stop a measurement as well. */
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter') return;
      event.preventDefault(); event.stopPropagation();
      commitLabelEditor();
    });
    host.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation();
      closeLabelEditor(true);
    });
    commit.addEventListener('click', commitLabelEditor);
    remove.addEventListener('click', removeFromLabelEditor);
    close.addEventListener('click', () => closeLabelEditor(true));
    /* The editor sits inside the stage, which is also 3Dmol's container: a drag that selects text in
       the field would otherwise reach 3Dmol as a mouse drag and turn the model, and a two-finger
       scroll over the editor would zoom it. These events are the editor's own. */
    ['mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel', 'contextmenu', 'dblclick'].forEach(type => host.addEventListener(type, event => event.stopPropagation()));
    root.querySelector('#gpv-stage').append(host);
    labelEditorHost = host;
    return host;
  }

  function isInLabelEditor(target) {
    return Boolean(labelEditorHost && target instanceof Node && labelEditorHost.contains(target));
  }

  /* One residue, one spelling, in three forms: 'short' — "GLU57 · B" — on the canvas (a label's
     default text, the marker, the contacts list, the distance key); 'prose' — "GLU57 · chain B" —
     where a line of text names it (the card's head, the hover readout); 'list' — "B:GLU57" — in a
     list copied for a methods section. The number carries its insertion code. */
  function residueName(atom, form = 'short') {
    const name = (atom.resn || 'RES') + residueNumber(atom);
    const chain = atom.chain || '';
    if (form === 'list') return (chain ? chain + ':' : '') + name;
    return name + (chain ? (form === 'prose' ? ' · chain ' : ' · ') + chain : '');
  }

  function labelEditorDefaultText(atom) {
    return residueName(atom);
  }

  function locationText(chain, resi) {
    return (chain ? chain + ':' : '') + resi;
  }

  /* A residue picked in the viewer or the strip: a new label, or the one already on it. */
  function openLabelEditorForResidue(entry, atom) {
    const key = residueKey(entry.id, atom.chain, atom.resi, insertionCodeOf(atom));
    const existing = labelRecords.find(label => label.key === key);
    if (existing) { openLabelEditor({ kind: 'label', entryId: entry.id, atom, key }, existing.text, describeResidue(entry, atom)); setActiveText('label', existing); return; }
    /* selectResidue has just filled the panel's field; that is the suggestion, so the panel and the
       popover never disagree about what the label would say. */
    const field = root.querySelector('#gpv-label-text');
    const suggestion = field && field.value.trim() ? field.value.trim() : labelEditorDefaultText(atom);
    openLabelEditor({ kind: 'new', entryId: entry.id, atom, key }, suggestion, describeResidue(entry, atom));
  }

  /* A label, callout text or corner title clicked without being moved. */
  function openLabelEditorForItem(item) {
    if (item.kind === 'label') {
      const label = item.record;
      const entry = entryById(label.entryId);
      const atom = { chain: label.chain, resi: label.resi, icode: insertionCodeOf(label), resn: label.resn, b: label.b, x: label.x, y: label.y, z: label.z, atom: label.atom };
      openLabelEditor({ kind: 'label', entryId: label.entryId, atom, key: label.key, record: label }, label.text, entry ? describeResidue(entry, atom) : residueName(atom, 'prose'));
    } else if (item.kind === 'measurement') {
      openLabelEditor({ kind: 'measurement', id: item.record.id }, String(item.record.text || ''), measurementEditorHead(item.record));
    } else {
      openLabelEditor({ kind: 'annotation', id: item.record.id, textKind: item.kind }, String(item.record.text || ''), null);
    }
    setActiveText(item.kind, item.record);
  }

  /* L: the residue already selected — by a click, the strip, its letters, or Go to —
     gets the editor without another click. */
  function openLabelEditorForSelection() {
    if (!selectedResidue) { updateStatus('Select a residue first — click it in the viewer or the sequence strip — then press L to label it'); return; }
    const entry = entryById(selectedResidue.entryId);
    if (!entry) { updateStatus('The selected residue’s model is no longer loaded'); return; }
    openLabelEditorForResidue(entry, selectedResidue);
  }

  function openLabelEditor(target, text, residueLine) {
    const host = labelEditorElement();
    /* An armed Measure to… and an open card are never both waiting: the card's own Measure to… closes
       it before arming, and opening a card (L, a click on text) drops the arm and says so — otherwise
       the crosshair stayed on behind the card and its Esc closed the card alone. */
    const disarmed = cancelMeasureTo(false);
    labelEditor = target;
    const residue = host.querySelector('.gpv-label-editor-residue');
    /* Annotation text belongs to no one residue, so its editor has no residue line. */
    residue.textContent = residueLine || '';
    residue.hidden = !residueLine;
    const measuring = target.kind === 'measurement';
    host.setAttribute('aria-label', measuring ? 'Text for the measurement ' + residueLine : residueLine ? 'Label for ' + residueLine : 'Edit annotation text');
    fillResidueCard(host, target, residueLine);
    fillMeasurementEditor(host, measuring ? labelEditorRecord() : null);
    refreshLabelEditorBox();
    const commit = host.querySelector('#gpv-label-editor-commit');
    commit.textContent = target.kind === 'new' ? 'Label' : 'Update';
    host.querySelector('#gpv-label-editor-remove').hidden = target.kind !== 'label' && !measuring;
    const input = host.querySelector('#gpv-label-editor-text');
    input.maxLength = target.kind === 'annotation' ? 160 : 120;
    input.placeholder = measuring ? 'Text before the value, e.g. H-bond' : '';
    input.setAttribute('aria-label', measuring ? 'Measurement text' : 'Label text');
    input.value = text;
    host.hidden = false;
    positionLabelEditor();
    /* preventScroll: the stage is usually already in view, and a jump of the page would move the
       very residue the editor was opened at. */
    input.focus({ preventScroll: true });
    input.select();
    if (!labelEditorFrame) labelEditorFrame = requestAnimationFrame(followLabelEditor);
    if (disarmed) updateStatus('Measure to… cancelled · the card is open' + (residueLine ? ' at ' + residueLine : ''));
  }

  /* There is no render event to listen to, and the camera moves under the editor through 3Dmol's
     own mouse handling, spin, rock, cycling and the X/Y/Z keys — so the editor follows its anchor
     every frame while it is open, and the loop stops the moment it closes. */
  function followLabelEditor() {
    labelEditorFrame = 0;
    if (!labelEditor) return;
    /* The text it was editing may have been removed from its row, cleared or undone. */
    if (labelEditor.kind !== 'new' && !labelEditorRecord()) { closeLabelEditor(false); return; }
    /* A residue whose model or chain has just been hidden, or that Low confidence now cuts, is no
       longer on screen; the card would be following nothing. */
    if (!labelEditorResidueShown()) { closeLabelEditor(false); return; }
    positionLabelEditor();
    refreshMeasureToButton();
    labelEditorFrame = requestAnimationFrame(followLabelEditor);
  }

  function labelEditorResidueShown() {
    const editor = labelEditor;
    if (!editor || (editor.kind !== 'new' && editor.kind !== 'label')) return true;
    const entry = entryById(editor.entryId);
    if (!entry || !displayedEntries().includes(entry)) return false;
    if ((entry.hiddenChains || []).includes(editor.atom.chain || '')) return false;
    const threshold = entry.scores.length ? hideBelow() : 0;
    return !(threshold && Number.isFinite(Number(editor.atom.b)) && Number(editor.atom.b) < threshold);
  }

  function labelEditorRecord() {
    const editor = labelEditor; if (!editor) return null;
    if (editor.kind === 'label') return labelRecords.find(label => (editor.key ? label.key === editor.key : label === editor.record)) || null;
    if (editor.kind === 'annotation') return annotationRecords.find(item => item.id === editor.id) || null;
    if (editor.kind === 'measurement') return measurementRecords.find(item => item.id === editor.id) || null;
    return null;
  }

  /* Where the editor points, in stage pixels. */
  function labelEditorAnchor() {
    const editor = labelEditor; if (!editor || typeof viewer.modelToScreen !== 'function') return null;
    const stage = root.querySelector('#gpv-stage');
    const rect = stage.getBoundingClientRect();
    const record = labelEditorRecord();
    let point = null;
    if (editor.kind === 'annotation' || editor.kind === 'measurement') {
      const item = record && draggableLabels().find(candidate => candidate.record === record);
      if (item && item.screen) return { x: item.screen.x, y: item.screen.y };
      point = item ? item.position : null;
    } else if (editor.kind === 'label' && record) point = labelPosition(record);
    /* A new label is anchored where it will be drawn — labelAnchor, the residue's Cα as a rule —
       not at whichever atom of the residue the click happened to land nearest. */
    else point = labelAnchor({ entryId: editor.entryId, chain: editor.atom.chain || '', resi: editor.atom.resi, icode: insertionCodeOf(editor.atom), atom: editor.atom.atom || '', x: editor.atom.x, y: editor.atom.y, z: editor.atom.z });
    if (!point || !Number.isFinite(point.x)) return null;
    const screen = viewer.modelToScreen(point);
    if (!screen || !Number.isFinite(screen.x) || !Number.isFinite(screen.y)) return null;
    return { x: screen.x - (rect.left + scrollX), y: screen.y - (rect.top + scrollY) };
  }

  /* Below the residue and centred on it, so neither the residue nor its label is covered; above it
     when there is no room below; and always inside the stage — a residue turned out of view leaves
     the editor at the nearest edge rather than zooming to bring it back. */
  function positionLabelEditor() {
    const host = labelEditorHost; if (!host || host.hidden) return;
    const stage = root.querySelector('#gpv-stage');
    const anchor = labelEditorAnchor() || { x: stage.clientWidth / 2, y: stage.clientHeight / 2 };
    const width = host.offsetWidth; const height = host.offsetHeight; const gap = 22; const margin = 4;
    let left = anchor.x - width / 2;
    let top = anchor.y + gap;
    if (top + height > stage.clientHeight - margin && anchor.y - gap - height >= margin) top = anchor.y - gap - height;
    left = Math.max(margin, Math.min(stage.clientWidth - width - margin, left));
    top = Math.max(margin, Math.min(stage.clientHeight - height - margin, top));
    const x = Math.round(left) + 'px'; const y = Math.round(top) + 'px';
    if (host.style.left !== x) host.style.left = x;
    if (host.style.top !== y) host.style.top = y;
  }

  function closeLabelEditor(returnFocus = false) {
    if (!labelEditor) return;
    const host = labelEditorHost;
    const hadFocus = isInLabelEditor(document.activeElement);
    labelEditor = null;
    if (labelEditorFrame) { cancelAnimationFrame(labelEditorFrame); labelEditorFrame = 0; }
    /* The contacts list closes with the card, and its hover label with it (04c). */
    resetResidueContacts(true);
    if (host) host.hidden = true;
    /* Focus goes back to the stage so the arrow keys and Delete reach the label just edited — and so
       focus is never left on an element that has just been hidden. */
    if (returnFocus || hadFocus) root.querySelector('#gpv-stage').focus({ preventScroll: true });
  }

  function commitLabelEditor() {
    const editor = labelEditor; if (!editor) return;
    const text = labelEditorHost.querySelector('#gpv-label-editor-text').value.trim();
    /* A measurement's text may be emptied: the label then reads the value alone, as it always did. */
    if (editor.kind === 'measurement') { commitMeasurementText(text); return; }
    /* An empty commit is a cancel: a label of nothing is never created, and an existing label is
       removed with Remove, not by emptying it. Annotation text has rules of its own. */
    if (!text && editor.kind === 'annotation' && labelEditorRecord()) { commitEmptyAnnotationText(labelEditorRecord()); return; }
    if (!text) { closeLabelEditor(true); return; }
    if (editor.kind === 'new') {
      const entry = entryById(editor.entryId);
      if (!entry) { closeLabelEditor(true); return; }
      /* The panel's own path, so a label added here is the label the panel would have added: one
         record, one undo step. If something else was selected meanwhile, re-select this residue
         first so the panel names what is being labelled. */
      const selected = selectedResidue && residueKey(selectedResidue.entryId, selectedResidue.chain, selectedResidue.resi, selectedResidue.icode);
      if (selected !== editor.key) selectResidue(entry, editor.atom);
      root.querySelector('#gpv-label-text').value = text;
      addOrEditLabel();
      const record = labelRecords.find(label => label.key === editor.key);
      /* A Box switched before the label existed is the new label's own, in the same undo step. */
      if (record && typeof editor.box === 'boolean') record.box = editor.box;
      closeLabelEditor(true);
      if (record) setActiveText('label', record);
      updateStatus('Label added at ' + locationText(editor.atom.chain, residueNumber(editor.atom)) + ' · arrow keys move it, Esc lets go');
      return;
    }
    const record = labelEditorRecord();
    if (!record) { closeLabelEditor(true); return; }
    if (editor.kind === 'label') {
      if (record.text !== text) {
        /* Text only: a position-comparison or domain label carries fields of its own (kind, colour,
           size) that a full upsert from the selected residue would overwrite. */
        remember('label change');
        record.text = text;
        renderLabelList(); rebuildOverlays();
        updateStatus('Label updated');
      }
      closeLabelEditor(true);
      setActiveText('label', record);
      return;
    }
    if (record.text !== text) {
      remember('annotation text');
      record.text = text;
      renderAnnotationList(); rebuildOverlays();
      updateStatus('Annotation text updated');
    }
    closeLabelEditor(true);
    setActiveText(editor.textKind || 'annotation', record);
  }

  /* An emptied field on annotation text: an arrow's, a line's or a marker's text is optional, and an
     empty commit takes it away, as the row does. A callout and a corner title are their text, so they
     keep it, and the status says how to remove them instead. */
  function commitEmptyAnnotationText(record) {
    if (record.type === 'callout' || record.type === 'screen') {
      closeLabelEditor(true);
      updateStatus((record.type === 'screen' ? 'Screen text' : 'A callout') + ' keeps its text — type new words, or Remove it from its row in Annotate');
      return;
    }
    if (record.text) {
      remember('annotation text');
      record.text = '';
      renderAnnotationList(); rebuildOverlays();
      updateStatus(annotationTools[record.type].label + ' text removed');
    }
    closeLabelEditor(true);
  }

  function removeFromLabelEditor() {
    if (labelEditor && labelEditor.kind === 'measurement') { removeMeasurementFromEditor(); return; }
    const record = labelEditor && labelEditor.kind === 'label' ? labelEditorRecord() : null;
    if (!record) { closeLabelEditor(true); return; }
    remember('label removal');
    labelRecords = labelRecords.filter(label => label !== record);
    closeLabelEditor(true);
    clearActiveText(false);
    renderLabelList(); rebuildOverlays();
    updateStatus('Label removed');
  }

  /* The Box switch shows how the text in the editor is drawn: its own `box`, else the figure's style.
     A label not yet made keeps its switch on the editor until Label commits it. */
  function refreshLabelEditorBox() {
    const editor = labelEditor; const input = labelEditorHost && labelEditorHost.querySelector('#gpv-label-editor-box');
    if (!editor || !input) return;
    const record = editor.kind === 'new' ? null : labelEditorRecord();
    input.checked = recordLabelStyle(editor.kind === 'new' ? editor.box : record ? record.box : undefined) === 'boxed';
  }

  function setLabelEditorBox(on) {
    const editor = labelEditor; if (!editor) return;
    const unboxed = recordLabelStyle(false) === 'plain' ? 'plain text' : 'outlined text';
    if (editor.kind === 'new') { editor.box = on; updateStatus('The label will be ' + (on ? 'boxed' : unboxed) + ' · Label or Enter adds it'); return; }
    const record = labelEditorRecord(); if (!record) return;
    const kind = editor.kind === 'annotation' ? 'annotation' : editor.kind;
    remember(kind === 'measurement' ? 'measurement box' : kind === 'label' ? 'label box' : 'annotation box');
    record.box = on;
    rebuildOverlays();
    const noun = canvasTextNoun(kind);
    updateStatus(noun.charAt(0).toUpperCase() + noun.slice(1) + (kind === 'measurement' ? ' text' : '') + (on ? ' boxed' : ' drawn as ' + unboxed) + ' · Undo puts it back');
  }

  /* Anything that changes what is on screen underneath the editor or the active text — another
     model, Clear labels, Clear all — leaves neither behind. Nothing is committed. */
  function dismissCanvasText() {
    closeLabelEditor(false);
    closeBoxPopover(false);
    activeText = null;
  }

  /* What a piece of canvas text is called in the status line and the undo history. */
  function canvasTextNoun(kind) {
    return kind === 'measurement' ? 'measurement' : kind === 'label' ? 'label' : 'annotation text';
  }

  /* The undo step a move of that text takes: "Undid measurement text move". */
  function canvasTextMoveStep(kind) {
    return kind === 'measurement' ? 'measurement text move' : kind === 'label' ? 'label nudge' : 'annotation text move';
  }

  /* Why the active text is drawn on no view, or null: the rows' arrows, Show and Edit already refuse a
     measurement on a hidden model (measurementUndrawnReason, 04), and the arrow keys moved it anyway —
     an undo step and "Measurement text moved" for text no one could see. A label on a hidden model is
     refused the same way. */
  function canvasTextUndrawnReason(resolved) {
    if (resolved.kind === 'measurement') return measurementUndrawnReason(resolved.record);
    if (resolved.kind !== 'label') return null;
    const entry = entryById(resolved.record.entryId);
    if (!entry) return 'Its model is no longer loaded';
    if (displayedEntries().includes(entry)) return null;
    if (root.querySelector('#gpv-side-by-side').checked && comparePanels.some(panel => panel.entryId === entry.id)) return null;
    return 'Show ' + displayName(entry) + ' first — this label is not drawn while it is hidden';
  }

  function nudgeActiveText(dx, dy, repeat) {
    const resolved = activeCanvasText(); if (!resolved) return;
    const undrawn = canvasTextUndrawnReason(resolved);
    if (undrawn) { updateStatus(undrawn); return; }
    /* Holding an arrow key is one move, not sixty undo steps. */
    if (!repeat) remember(canvasTextMoveStep(resolved.kind));
    nudgeCanvasText(resolved, dx, dy);
    renderCanvasTextLists(resolved.kind);
    rebuildOverlays();
    const noun = canvasTextNoun(resolved.kind);
    updateStatus(noun.charAt(0).toUpperCase() + noun.slice(1) + (resolved.kind === 'measurement' ? ' text' : '') + ' moved · arrow keys move it, Shift for 1 px, Esc lets go');
  }

  function removeActiveText() {
    const resolved = activeCanvasText(); if (!resolved) return;
    closeLabelEditor(false);
    activeText = null;
    if (resolved.kind === 'label') {
      remember('label removal');
      labelRecords = labelRecords.filter(label => label !== resolved.record);
      renderLabelList(); rebuildOverlays();
      updateStatus('Label removed');
    } else if (resolved.kind === 'measurement') {
      remember('measurement removal');
      measurementRecords = measurementRecords.filter(item => item.id !== resolved.record.id);
      renderMeasurementList(); rebuildOverlays();
      updateStatus('Measurement removed');
    } else {
      remember('annotation removal');
      annotationRecords = annotationRecords.filter(item => item.id !== resolved.record.id);
      renderAnnotationList(); rebuildOverlays();
      updateStatus('Annotation removed');
    }
  }

  /* The page's keyboard reach for labels, called from the global keydown handler before its own
     shortcuts. Returns true when the key was used. Never acts while someone is typing: the editor's
     own input is a text field like any other. */
  function canvasTextKeydown(event, typing) {
    if (typing) return false;
    if (event.key === 'Escape') {
      /* An armed Measure to… is the most passing state of all, so Esc drops it before anything else. */
      if (cancelMeasureTo(true)) return true;
      if (labelEditor) { closeLabelEditor(true); return true; }
      if (activeText) { const kind = activeText.kind; clearActiveText(); updateStatus('No ' + canvasTextNoun(kind) + ' selected'); return true; }
      /* Then the selected residue and its marker — but only when no mode or full screen is waiting
         for this Esc: a residue is selected by nearly every click, and Esc must still leave Drag to
         select, full screen, measuring and drawing in one press, as it always has. */
      if (selectedResidue && !boxSelectMode && !fullscreen && !annotationActive && !measurementActive) { clearSelectedResidue(); updateStatus('No residue selected'); return true; }
      return false;
    }
    if (event.key.toLowerCase() === 'l') { event.preventDefault(); openLabelEditorForSelection(); return true; }
    if (event.key.toLowerCase() === 'm') { event.preventDefault(); measureToFromSelection(); return true; }
    /* Arrows belong to the label only while one is active and nothing else (a tab button, say)
       has already taken the key; with nothing active ← and → still step through the models. */
    if (event.defaultPrevented || !activeCanvasText()) return false;
    /* Enter on the selected measurement — after its row's Select, which hands the focus to the stage —
       opens its editor, so its atoms and Name the atoms are not mouse-only. A focused button or field
       keeps its own Enter. */
    const resolved = activeCanvasText();
    if (event.key === 'Enter' && resolved.kind === 'measurement' && !labelEditor && !(event.target instanceof Element && event.target.closest('button, input, select, textarea, a, summary'))) {
      event.preventDefault(); openMeasurementEditorFromRow(resolved.record); return true;
    }
    const step = event.shiftKey ? 1 : 8;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) { event.preventDefault(); nudgeActiveText(moves[event.key][0], moves[event.key][1], event.repeat); return true; }
    if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); removeActiveText(); return true; }
    return false;
  }

