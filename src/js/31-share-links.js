  /* ---------- Share links ---------- */

  /* A scene restricted to models that were fetched by identifier, so the recipient's
     viewer can fetch the same files. Local files never enter a link. */
  function shareableScene() {
    const shared = structures.filter(entry => entry.fetchId);
    if (!shared.length) return null;
    const ids = new Set(shared.map(entry => entry.id));
    const has = name => shared.some(entry => entry.name === name);
    const settings = sceneSettings();
    if (!has(settings.activeModel)) settings.activeModel = shared[0].name;
    if (!has(settings.referenceModel)) settings.referenceModel = null;
    if (!has(settings.leftModel)) settings.leftModel = null;
    settings.comparePanels = settings.comparePanels.filter(has);
    settings.alignmentApplied = settings.alignmentApplied && settings.referenceModel !== null && shared.length > 1;
    return {
      type: 'protein-viewer-scene',
      schemaVersion: 1,
      viewerVersion,
      createdAt: new Date().toISOString(),
      shared: true,
      provenance: provenanceValues(),
      /* Emphasis and faded chains are part of what the figure shows; applyScene sets both from the
         record, so a link without them reopened every model solid. */
      models: shared.map(entry => ({ name: entry.name, fetch: entry.fetchId, ...(entry.ensembleModel ? { ensembleModel: entry.ensembleModel } : {}), visible: entry.visible, color: entry.color, label: entry.label || '', hiddenChains: entry.hiddenChains || [], ...(entry.faded ? { faded: true } : {}), ...(entry.fadedChains && entry.fadedChains.length ? { fadedChains: entry.fadedChains } : {}) })),
      settings,
      ...sceneOverlays(entryId => ids.has(entryId)),
      savedViews: savedViews.filter(view => has(view.activeModel) || (view.visibleModels || []).some(has)).map(view => ({
        ...view,
        id: undefined,
        activeModel: has(view.activeModel) ? view.activeModel : shared[0].name,
        visibleModels: (view.visibleModels || []).filter(has),
        colors: Object.fromEntries(Object.entries(view.colors || {}).filter(([name]) => has(name))),
        faded: Object.fromEntries(Object.entries(view.faded || {}).filter(([name]) => has(name))),
        leftModel: has(view.leftModel) ? view.leftModel : null,
        comparePanels: (view.comparePanels || []).filter(has)
      }))
    };
  }

  function bytesToBase64Url(bytes) {
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(text) {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, char => char.charCodeAt(0));
  }

  async function packScene(scene) {
    const bytes = new TextEncoder().encode(JSON.stringify(scene));
    if (typeof CompressionStream === 'function') {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return 'z.' + bytesToBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
    }
    return 'j.' + bytesToBase64Url(bytes);
  }

  async function unpackScene(token) {
    const bytes = base64UrlToBytes(token.slice(2));
    if (token.startsWith('z.')) {
      if (typeof DecompressionStream !== 'function') throw new Error('this browser cannot decompress the link');
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return JSON.parse(await new Response(stream).text());
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  async function copyShareLink() {
    const scene = shareableScene();
    const field = root.querySelector('#gpv-share-url');
    if (!scene) { announce('Fetch a model by ID first — links can only carry models the recipient can fetch too', 'error'); return; }
    const link = location.href.split('#')[0] + '#scene=' + await packScene(scene);
    field.value = link; field.hidden = false;
    const skipped = structures.length - scene.models.length;
    const note = (skipped ? ' · ' + skipped + ' local model' + (skipped === 1 ? '' : 's') + ' not included' : '') + ' · ' + (link.length / 1024).toFixed(1) + ' KB';
    try {
      await navigator.clipboard.writeText(link);
      announce('Share link copied' + note);
    } catch (error) {
      field.focus(); field.select();
      announce('Link ready — copy it from the field' + note);
    }
  }

  /* The identifier a fetch stores on its entry (40 fetchIdentifier): '1brs', 'AF-P69905-F1'. */
  function sharedFetchKey(raw) {
    const target = parseIdentifier(String(raw || ''));
    if (!target) return null;
    return target.kind === 'pdb' ? target.code : 'AF-' + target.accession + '-F' + target.fragment;
  }

  /* A scene with its model names replaced through `rename` (old → new; null for a model that is not
     on this page, which then matches nothing). Every field that names a model is covered — the
     records, the settings, and the saved views, which applyViewState resolves by name later. */
  function renameSceneModels(scene, rename) {
    const name = value => (typeof value === 'string' && rename.has(value) ? rename.get(value) : value);
    const names = value => (Array.isArray(value) ? value.map(name).filter(item => item !== null) : value);
    const keyed = value => (value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, item]) => [name(key), item]).filter(([key]) => key !== null)) : value);
    const record = item => (item && typeof item === 'object' ? { ...item, model: name(item.model) } : item);
    const pointed = item => (item && typeof item === 'object' && Array.isArray(item.points) ? { ...item, points: item.points.map(record) } : item);
    const panels = item => ({ ...item, activeModel: name(item.activeModel), referenceModel: name(item.referenceModel), leftModel: name(item.leftModel), rightModel: name(item.rightModel), comparePanels: names(item.comparePanels) });
    return {
      ...scene,
      models: (scene.models || []).map(item => (item && typeof item === 'object' ? { ...item, name: name(item.name) } : item)),
      settings: scene.settings && typeof scene.settings === 'object' ? panels(scene.settings) : scene.settings,
      labels: Array.isArray(scene.labels) ? scene.labels.map(record) : scene.labels,
      selections: Array.isArray(scene.selections) ? scene.selections.map(record) : scene.selections,
      domains: Array.isArray(scene.domains) ? scene.domains.map(record) : scene.domains,
      measurements: Array.isArray(scene.measurements) ? scene.measurements.map(pointed) : scene.measurements,
      annotations: Array.isArray(scene.annotations) ? scene.annotations.map(pointed) : scene.annotations,
      residueData: scene.residueData && typeof scene.residueData === 'object' ? record(scene.residueData) : scene.residueData,
      savedViews: Array.isArray(scene.savedViews) ? scene.savedViews.map(view => (view && typeof view === 'object' ? { ...panels(view), visibleModels: names(view.visibleModels), colors: keyed(view.colors), faded: keyed(view.faded) } : view)) : scene.savedViews
    };
  }

  async function openSharedScene() {
    const match = location.hash.match(/^#scene=([A-Za-z0-9._-]+)$/);
    if (!match) return;
    let scene;
    try { scene = await unpackScene(match[1]); }
    catch (error) { announce('The shared link could not be read: ' + error.message, 'error'); return; }
    if (!scene || scene.type !== 'protein-viewer-scene' || !Array.isArray(scene.models)) return;
    const done = setBusy('Opening shared scene…');
    const missing = [];
    try {
      /* A link names its models as the sender's page did — "1brs.cif (2)" when a local 1brs.cif was
         open there too — and the recipient's own names differ: the same fetch is "1brs.cif" on an empty
         page, and a local file called 1brs.cif is someone else's copy, not the entry the link means.
         So each record is matched by what it was fetched as: a model already on this page from the
         same fetch (each used once), else the one fetching it now gives, and the scene is renamed to
         those models before it is applied. Matching by name skipped the fetch for a same-named local
         file and pinned the link's labels to it, or matched nothing at all. */
      const rename = new Map(); const claimed = new Set();
      for (const record of scene.models) {
        if (!record || typeof record.name !== 'string') continue;
        const key = record.fetch ? sharedFetchKey(record.fetch) : null;
        /* A record with no identifier (a hand-written link) keeps its name, as links always matched. */
        if (!key) continue;
        /* A fetched NMR entry is an ensemble, every model of it fetched under one identifier: each record
           names its model number, and is matched by it — not by the order models happen to be in. */
        const number = Number.isInteger(Number(record.ensembleModel)) && Number(record.ensembleModel) > 0 ? Number(record.ensembleModel) : null;
        const fits = item => item.fetchId === key && !claimed.has(item) && (number === null || item.ensembleModel === number);
        let entry = structures.find(fits);
        if (!entry) {
          try {
            const got = await fetchIdentifier(String(record.fetch));
            entry = number === null ? got.entry : (got.entries || [got.entry]).find(fits) || structures.find(fits) || null;
            if (!entry) missing.push(String(record.fetch) + ' model ' + number);
          } catch (error) { missing.push(String(record.fetch)); }
        }
        if (entry) claimed.add(entry);
        rename.set(record.name, entry ? entry.name : null);
      }
      pendingScene = null;
      const result = await applyScene(renameSceneModels(scene, rename));
      const loaded = scene.models.length - missing.length;
      /* applyScene's own count of records that matched no model is kept: before, this line replaced
         it, and a link whose labels had all been dropped said it had opened. */
      const unmatched = result && result.unmatched ? ' · ' + result.unmatched + ' record' + (result.unmatched === 1 ? '' : 's') + ' matched no model on this page' : '';
      announce('Opened a shared scene with ' + loaded + ' model' + (loaded === 1 ? '' : 's') + (missing.length ? ' · could not fetch ' + missing.join(', ') : '') + unmatched, missing.length || unmatched ? 'error' : 'info');
    } catch (error) {
      announce('Could not open the shared scene: ' + error.message, 'error');
    } finally {
      done();
    }
  }

  /* A scene's display settings, read as untrusted input: each control takes only a value it offers.
     Shared by applyScene and by undoing a scene restore (sceneDisplayState / applySceneDisplay). */
  function applySceneSettings(settings) {
    settings = settings && typeof settings === 'object' ? settings : {};
    if (['overlay', 'single'].includes(settings.viewMode)) root.querySelector('#gpv-view-mode').value = settings.viewMode;
    if (['cartoon', 'stick', 'sphere', 'line'].includes(settings.representation)) root.querySelector('#gpv-style').value = settings.representation;
    if (['structure', 'chain', 'entity', 'plddt', 'deviation', 'fromresidue', 'agreement', 'domain', 'annotated', 'data', 'charge', 'hydrophobicity', 'restype', 'amino', 'ss', 'spectrum', 'element'].includes(settings.colorMode)) root.querySelector('#gpv-color-mode').value = settings.colorMode;
    if (['loaded', 'ranking', 'plddt'].includes(settings.modelOrder)) root.querySelector('#gpv-order').value = settings.modelOrder;
    if (['sequence', 'identifier'].includes(settings.alignmentMode)) root.querySelector('#gpv-alignment-mode').value = settings.alignmentMode;
    if (['perspective', 'orthographic'].includes(settings.projection)) root.querySelector('#gpv-projection').value = settings.projection;
    if (['none', 'thin', 'bold'].includes(settings.outline)) root.querySelector('#gpv-outline').value = settings.outline;
    if (typeof settings.fog === 'boolean') root.querySelector('#gpv-fog').checked = settings.fog;
    if (['boxed', 'plain', 'outline'].includes(settings.labelStyle)) root.querySelector('#gpv-label-style').value = settings.labelStyle;
    setFigureLabels(settings.figureLabels);
    /* A scene, session or share link is untrusted input: keep only short chain ids and #rrggbb colours. */
    resetAllChainColors();
    Object.entries(settings.chainColors && typeof settings.chainColors === 'object' ? settings.chainColors : {}).slice(0, 200).forEach(([chain, color]) => {
      if (chain.length <= 16 && /^#[0-9a-f]{6}$/i.test(String(color))) setChainColor(chain, String(color).toLowerCase());
    });
    if (['bottom-left', 'bottom-right', 'top-left', 'top-right', 'left', 'right'].includes(settings.legendPosition)) root.querySelector('#gpv-legend-position').value = settings.legendPosition;
    root.querySelector('#gpv-legend-regions-only').checked = settings.legendRegionsOnly === true;
    root.querySelector('#gpv-legend-include-regions').checked = settings.legendIncludeRegions !== false;
    if (typeof settings.chainsByPosition === 'boolean') root.querySelector('#gpv-chain-position').checked = settings.chainsByPosition;
    /* The histidine rule the scene's salt bridges were drawn under (2.53.0); an older scene leaves the
       box as it is. A table counted under the other rule is counted again. */
    if (typeof settings.histidineCharged === 'boolean') { root.querySelector('#gpv-interface-histidine').checked = settings.histidineCharged; polarHistidineRecount(); }
    /* See-through cartoon as the scene's Focus was saved with it (2.54.0); an older scene leaves it. */
    if (typeof settings.focusSeeThrough === 'boolean') root.querySelector('#gpv-focus-seethrough').checked = settings.focusSeeThrough;
    if (['all', 'region', 'selection'].includes(settings.fitScope)) root.querySelector('#gpv-fit-scope').value = settings.fitScope;
    if (typeof settings.fitRegion === 'string') root.querySelector('#gpv-fit-region').value = settings.fitRegion.slice(0, 120);
    if (Number.isFinite(Number(settings.positionCutoff))) root.querySelector('#gpv-position-cutoff').value = String(Math.min(12, Math.max(3, Number(settings.positionCutoff))));
    renderFitControls();
    applyBuilderOptions(settings.figureBuilder);
    applyFigureTemplate(settings.figureTemplate);
    if ([0, 50, 70].includes(Number(settings.hideBelow))) root.querySelector('#gpv-hide-below').value = String(Number(settings.hideBelow));
    if (['stick', 'sphere', 'hide'].includes(settings.hetero)) root.querySelector('#gpv-hetero').value = settings.hetero;
    if (['none', 'translucent', 'opaque'].includes(settings.surface)) root.querySelector('#gpv-surface').value = settings.surface;
    if (['transparent', 'white', 'dark', 'custom'].includes(settings.background)) root.querySelector('#gpv-background').value = settings.background;
    if (/^#[0-9a-f]{6}$/i.test(settings.backgroundColor || '')) root.querySelector('#gpv-background-color').value = settings.backgroundColor;
  }

  /* What a scene restore replaces besides the records: the settings, the provenance (the title names
     the exports) and each model's colour, name, visibility and hidden chains. Kept on the 'scene
     restore' undo step; undo puts it back, redo the scene's. */
  function sceneDisplayState() {
    return {
      settings: sceneSettings(), provenance: provenanceValues(),
      models: structures.map(entry => ({ id: entry.id, visible: entry.visible, color: entry.color, label: entry.label || '', hiddenChains: [...(entry.hiddenChains || [])], fadedChains: [...(entry.fadedChains || [])], faded: entry.faded === true }))
    };
  }
  function applySceneDisplay(display) {
    if (!display || typeof display !== 'object') return;
    (display.models || []).forEach(item => {
      const entry = entryById(item.id); if (!entry) return;
      entry.visible = item.visible !== false; entry.color = item.color || entry.color; entry.label = item.label || '';
      entry.hiddenChains = [...(item.hiddenChains || [])]; entry.fadedChains = [...(item.fadedChains || [])];
      /* applyScene sets emphasis from the scene too, so undoing a restore puts it back with the rest. */
      entry.faded = item.faded === true;
    });
    const settings = display.settings || {};
    applySceneSettings(settings);
    root.querySelector('#gpv-all-labels').checked = settings.allResidueLabels === true;
    const active = structures.find(entry => entry.name === settings.activeModel); if (active) activeId = active.id;
    const provenance = display.provenance || {};
    ['title', 'source', 'method', 'notes'].forEach(key => { root.querySelector('#gpv-project-' + key).value = provenance[key] || ''; });
    applyModelOrder(); renderList(); applyAppearance(); applyStyle();
    if (settings.camera && typeof viewer.setView === 'function') viewer.setView(settings.camera);
    viewer.render();
  }

  async function applyScene(scene) {
    if (!scene || scene.type !== 'protein-viewer-scene') return;
    /* A restore replaces every record, so it is one undo step: ⌘Z puts back the labels, measurements,
       selections and views it replaced. Before 2.52.0 it emptied the history instead, and the work it
       wrote over was gone. A page with nothing to lose (a share link opening) takes no step. */
    if (labelRecords.length + selectionRecords.length + measurementRecords.length + annotationRecords.length + domainRecords.length + savedViews.length + spotlightResidues.length + (focusSite ? 1 : 0)) {
      remember('scene restore');
      /* The step also holds the display the scene is about to replace — colour scheme, representation,
         background, projection, title, model colours, camera — so ⌘Z gives back the page as it looked,
         not the old labels in the scene's style (05 reads `display` on undo and redo). */
      undoStack[undoStack.length - 1].state.display = sceneDisplayState();
    }
    const byName = new Map(structures.map(entry => [entry.name, entry]));
    /* Records are matched to the page's models by name; one whose model is not open is dropped, and the
       status says how many were, rather than "Scene restored" over half a scene. */
    const absent = name => !byName.has(name);
    const unmatched = [...(scene.labels || []), ...(scene.selections || [])].filter(record => record && absent(record.model)).length
      + [...(scene.measurements || []), ...(scene.annotations || [])].filter(record => record && (record.points || []).some(point => point && absent(point.model))).length
      + (scene.domains || []).filter(record => record && record.scope !== 'all' && absent(record.model)).length;
    let hashWarnings = 0;
    for (const modelRecord of scene.models || []) {
      const entry = byName.get(modelRecord.name);
      if (!entry) continue;
      entry.visible = modelRecord.visible !== false;
      if (/^#[0-9a-f]{6}$/i.test(modelRecord.color || '')) entry.color = modelRecord.color;
      if (typeof modelRecord.label === 'string') entry.label = modelRecord.label.trim().slice(0, 120);
      entry.hiddenChains = Array.isArray(modelRecord.hiddenChains) ? modelRecord.hiddenChains.map(String).slice(0, 200) : [];
      entry.fadedChains = Array.isArray(modelRecord.fadedChains) ? modelRecord.fadedChains.map(String).slice(0, 200) : [];
      entry.faded = modelRecord.faded === true;
      if (modelRecord.sha256) {
        const actual = entry.hash || await sha256(entry.text);
        if (actual && actual !== modelRecord.sha256) hashWarnings += 1;
      }
    }
    const settings = scene.settings || {};
    applySceneSettings(settings);
    const active = byName.get(settings.activeModel);
    if (active) activeId = active.id;
    const reference = byName.get(settings.referenceModel);
    /* Scenes are untrusted input: an insertion code is one letter or digit, or none. */
    const sceneInsertionCode = record => { const code = record && typeof record.icode === 'string' ? record.icode.trim() : ''; return /^[A-Za-z0-9]$/.test(code) ? code : ''; };
    const scenePoint = point => {
      const entry = byName.get(point.model); if (!entry) return null;
      const icode = sceneInsertionCode(point);
      return { entryId: entry.id, chain: point.chain || '', resi: point.resi, ...(icode ? { icode } : {}), atom: point.atom || '', index: point.index };
    };
    labelRecords = (scene.labels || []).map(label => {
      const entry = byName.get(label.model);
      if (!entry) return null;
      /* A scene names an insertion code only for a residue that has one (2.52.0); without the field
         the residue is the one with no code, as every older scene meant. */
      const icode = sceneInsertionCode(label);
      const atom = entry.atoms.find(item => sameResidue(item, label.chain, label.resi, icode) && (item.atom === label.atom || item.atom === 'CA'));
      if (!atom) return null;
      return { entryId: entry.id, chain: label.chain || '', resi: label.resi, icode, atom: label.atom || 'CA', resn: atom.resn, x: atom.x, y: atom.y, z: atom.z, key: residueKey(entry.id, label.chain, label.resi, icode), ...(label.kind === 'domain' || label.kind === 'position' ? { kind: label.kind } : {}), ...(label.offset && Number.isFinite(Number(label.offset.x)) ? { offset: { x: Number(label.offset.x), y: Number(label.offset.y), z: Number(label.offset.z) } } : {}), ...(label.autoPlaced === true ? { autoPlaced: true } : {}), ...(label.focus === true ? { focus: true } : {}), text: label.text, color: /^#[0-9a-f]{6}$/i.test(label.color || '') ? label.color : undefined, size: labelSizes.some(([value]) => value === Number(label.size)) ? Number(label.size) : undefined };
    }).filter(Boolean);
    /* A compared position carries its insertion code as `icode`, the way the scene wrote it: without
       it 100A would be restored onto 100, a different residue in an antibody-numbered model. */
    spotlightResidues = (Array.isArray(scene.positions) ? scene.positions : []).slice(0, 200)
      .map(record => { const icode = sceneInsertionCode(record); return { chain: String(record && record.chain || '').slice(0, 4), resi: Number(record && record.resi), ...(icode ? { icode } : {}) }; })
      .filter(spot => Number.isFinite(spot.resi));
    positionEffect = null; renderPositionEffect();
    renderPositionState();
    selectionRecords = (scene.selections || []).map(record => {
      const entry = byName.get(record.model); if (!entry) return null;
      /* `icodes` runs alongside `residues` ('' for a residue with no code), the shape selectionResidues
         writes: the two are read together so a code can never slide onto its neighbour, and the list is
         kept only when some residue has one — a record without codes keeps the older shape exactly. */
      const codes = Array.isArray(record.icodes) ? record.icodes : null;
      const residues = []; const icodes = [];
      (record.residues || []).forEach((value, index) => {
        const resi = Number(value);
        if (!Number.isFinite(resi)) return;
        residues.push(resi); icodes.push(codes ? sceneInsertionCode({ icode: codes[index] }) : '');
      });
      /* Colour residues ('paint') and a row's name came in 2.53.0; any other action reads as a highlight,
         as it always has, and a name is kept only as a short string. */
      const name = typeof record.name === 'string' ? record.name.trim().slice(0, 60) : '';
      return { id: nextAnnotationId++, entryId: entry.id, chain: record.chain || '', residues, ...(icodes.some(Boolean) ? { icodes } : {}), action: record.action === 'hide' || record.action === 'paint' ? record.action : 'highlight', color: /^#[0-9a-f]{6}$/i.test(record.color || '') ? record.color : '#f97316', ...(name ? { name } : {}) };
    }).filter(Boolean);
    measurementRecords = (scene.measurements || []).map(record => {
      const points = (record.points || []).map(scenePoint).filter(Boolean);
      if (points.length < 2) return null;
      /* Read as the annotations are: a hex colour, a finite offset, booleans; anything else is the
         default, which is the field left out. */
      const offset = record.offset && ['x', 'y', 'z'].every(axis => Number.isFinite(Number(record.offset[axis]))) ? { x: Number(record.offset.x), y: Number(record.offset.y), z: Number(record.offset.z) } : null;
      const text = typeof record.text === 'string' ? record.text.trim().slice(0, 120) : '';
      /* `autoPlaced` marks an offset Separate labels chose, not one dragged by hand: without it a
         reopened scene's separated labels counted as placed by hand, Separate labels would not move
         them again and the exports could no longer re-place them at print size. */
      /* `adopted`: a distance measured by hand that Show interactions took over — Hide interactions gives
         it back as that distance, after a reopened scene as before. */
      const made = { id: nextAnnotationId++, type: record.type === 'angle' ? 'angle' : 'distance', points, ...(text ? { text } : {}), ...(record.showValue === false ? { showValue: false } : {}), ...(labelOffsetLength({ offset }) ? { offset } : {}), ...(labelOffsetLength({ offset }) && record.autoPlaced === true ? { autoPlaced: true } : {}), ...(/^#[0-9a-f]{6}$/i.test(record.color || '') ? { color: record.color } : {}), ...(record.dashed === false ? { dashed: false } : {}), ...(record.type !== 'angle' && points.length === 2 && ['hbond', 'salt', 'metal'].includes(record.interaction) ? { interaction: record.interaction, ...(record.adopted === true ? { adopted: true } : {}) } : {}) };
      /* A record whose atoms do not make the type it claims loads as the plain measurement it is, here
         where the scene is read (29 polarRecordHolds; 29 polarSettleRecords asks again of a model whose
         atoms are read later). Its type's colour goes with the type; a colour of its own stays. */
      if (made.interaction && !polarRecordHolds(made.points, made.interaction)) {
        if (!measurementColourChanged(made)) delete made.color;
        polarRelease(made);
      }
      /* What Focus added, so Clear focus takes it away after a reopen (2.54.0). */
      if (record.focus === true) made.focus = true;
      if (record.focusAdopted === true && made.interaction) made.focusAdopted = true;
      return made;
    }).filter(Boolean);
    /* The focused residue, on the model of that name, or none. */
    const focusModel = scene.focus && byName.get(scene.focus.model);
    focusSite = focusModel && Number.isFinite(Number(scene.focus.resi)) ? { entryId: focusModel.id, chain: String(scene.focus.chain || '').slice(0, 8), resi: Number(scene.focus.resi), ...(sceneInsertionCode(scene.focus) ? { icode: sceneInsertionCode(scene.focus) } : {}) } : null;
    annotationRecords = (scene.annotations || []).map(record => {
      const type = record.type === 'screen' || annotationTools[record.type] ? record.type : null;
      if (!type) return null;
      const points = (record.points || []).map(scenePoint).filter(Boolean);
      if (type !== 'screen' && points.length < annotationTools[type].points) return null;
      const offset = record.offset && ['x', 'y', 'z'].every(axis => Number.isFinite(Number(record.offset[axis]))) ? { x: Number(record.offset.x), y: Number(record.offset.y), z: Number(record.offset.z) } : { x: 0, y: 0, z: 0 };
      return { id: nextAnnotationId++, type, points, text: String(record.text || ''), color: /^#[0-9a-f]{6}$/i.test(record.color || '') ? record.color : '#f97316', size: Math.min(3, Math.max(0.5, Number(record.size) || 1)), dashed: record.dashed === true, corner: screenCorners.includes(record.corner) ? record.corner : 'top-left', offset, distance: Number.isFinite(Number(record.distance)) ? Number(record.distance) : null, dx: Number(record.dx) || 0, dy: Number(record.dy) || 0 };
    }).filter(Boolean);
    domainRecords = (scene.domains || []).map(record => {
      const entry = byName.get(record.model) || (record.scope === 'all' ? structures[0] : null);
      if (!entry || !record.name) return null;
      const residues = (record.residues || []).map(Number).filter(Number.isFinite);
      if (!residues.length) return null;
      return { id: nextAnnotationId++, entryId: entry.id, name: String(record.name).slice(0, 60), color: /^#[0-9a-f]{6}$/i.test(record.color || '') ? record.color : domainColorFor(domainRecords.length + 1), chain: String(record.chain || ''), residues, scope: ['model', 'source', 'all'].includes(record.scope) ? record.scope : 'source' };
    }).filter(Boolean);
    domainVersion += 1;
    residueData = null;
    if (scene.residueData && Array.isArray(scene.residueData.rows)) {
      const owner = byName.get(scene.residueData.model) || structures[0];
      const table = parseResidueRows(scene.residueData.rows);
      if (owner && table) residueData = { ...table, name: String(scene.residueData.name || 'Values').slice(0, 40), scale: dataScales[scene.residueData.scale] ? scene.residueData.scale : 'viridis', scope: ['model', 'source', 'all'].includes(scene.residueData.scope) ? scene.residueData.scope : 'source', entryId: owner.id };
    }
    renderDataState();
    savedViews = (scene.savedViews || []).map(view => ({ ...view, id: nextAnnotationId++ }));
    root.querySelector('#gpv-all-labels').checked = settings.allResidueLabels === true;
    const provenance = scene.provenance || {};
    root.querySelector('#gpv-project-title').value = provenance.title || '';
    root.querySelector('#gpv-project-source').value = provenance.source || '';
    root.querySelector('#gpv-project-method').value = provenance.method || '';
    root.querySelector('#gpv-project-notes').value = provenance.notes || '';
    applyModelOrder();
    renderList();
    if (reference) root.querySelector('#gpv-reference').value = String(reference.id);
    const left = byName.get(settings.leftModel);
    if (left) root.querySelector('#gpv-left-model').value = String(left.id);
    if (['rotation', 'full'].includes(settings.syncMode)) root.querySelector('#gpv-sync-mode').value = settings.syncMode;
    setComparePanels(legacyPanelNames(settings).map(name => byName.get(name)).filter(Boolean));
    root.querySelector('#gpv-side-by-side').checked = settings.sideBySide === true;
    renderLabelList(); renderSelectionList(); renderMeasurementList(); renderAnnotationList(); renderDomainList(); renderSavedViews(); applyAppearance();
    applyStyle();
    if (settings.alignmentApplied && reference) alignVisible();
    if (settings.camera && typeof viewer.setView === 'function') viewer.setView(settings.camera);
    viewer.render();
    pendingScene = null;
    updateStatus('Scene restored' + (unmatched ? ' · ' + unmatched + ' record' + (unmatched === 1 ? '' : 's') + ' matched no model on this page' : '') + (hashWarnings ? ' · warning: ' + hashWarnings + ' file hash mismatch' + (hashWarnings === 1 ? '' : 'es') : ''));
    /* For a caller that writes a status line of its own (a share link): what this one said. */
    return { unmatched, hashWarnings };
  }

  function nextPaint() {
    return new Promise(resolve => requestAnimationFrame(() => resolve()));
  }

  function afterPaint() {
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  function importProgress(value, maximum, label) {
    const state = root.querySelector('#gpv-import-state');
    state.hidden = false;
    const progress = root.querySelector('#gpv-import-progress');
    progress.max = Math.max(1, maximum); progress.value = Math.max(0, value);
    root.querySelector('#gpv-import-label').textContent = label;
  }

  /* A second copy is "1brs.cif (2)". Before 2.52.0 it was "Individual files › 1brs.cif", which told two
     copies of one file apart by nothing (both come from Individual files), and the model menus, which
     name each model's source themselves, then read "Individual files › Individual files › 1brs.cif".
     The source still shows under the name in the Models list. */
  function uniqueModelName(name) {
    if (!structures.some(entry => entry.name === name)) return name;
    let index = 2;
    while (structures.some(entry => entry.name === name + ' (' + index + ')')) index += 1;
    return name + ' (' + index + ')';
  }

  async function loadFiles(files) {
    /* Its own list: an import may wait for an export below, and a drop's FileList is not the page's to keep. */
    files = Array.from(files || []);
    if (!files.length) return;
    /* An export renders one state of the page: a file opened while it renders waits for it, so the
       image and its legend describe the same models (40). */
    if (exportRendering()) await afterExportRenders(files.length === 1 ? files[0].name : files.length + ' files');
    showImportErrors([]);
    listLimit = listPageSize;
    const doneBusy = setBusy('Importing ' + files.length + ' file' + (files.length === 1 ? '' : 's') + '…');
    /* What this import added, as against what earlier ones did: the first new model becomes the
       current one, and only confidence files read now may be reported as attached. */
    const wasEmpty = structures.length === 0;
    const modeBefore = root.querySelector('#gpv-view-mode').value;
    const assetsBefore = confidenceAssets.length;
    let firstNew = null; let restoredSession = false; let sessionDeclined = false;
    stopCycle(); stopMotion();
    /* An armed Measure to… was armed among the models already open: the next click may land on one
       this import adds, and must open its card rather than measure into it. */
    cancelMeasureTo(true);
    importProgress(0, files.length, 'Reading ' + files.length + ' file' + (files.length === 1 ? '' : 's') + '…');
    updateStatus('Loading…');
    let loaded = 0;
    let skipped = 0;
    let deferredPae = 0;
    let importedArchive = false;
    const failures = [];
    const alignments = [];
    const ensembles = []; const watery = [];
    for (let fileIndex = 0; fileIndex < files.length; fileIndex += 1) {
      const file = files[fileIndex];
      const extension = file.name.split('.').pop().toLowerCase();
      try {
        if (extension === 'zip') {
          if (typeof JSZip === 'undefined') throw new Error('The ZIP reader did not load. Refresh the page and try again.');
          importProgress(fileIndex, files.length, 'Opening ' + file.name + '…');
          const zip = await JSZip.loadAsync(file);
          if (zip.file('session.json')) {
            const snapshot = await readSessionZip(zip);
            /* A session replaces the page (12): it asks first when there is anything to replace, and
               Cancel keeps the page and skips the archive. */
            if (snapshot) {
              const restored = await restoreSession(snapshot);
              if (restored) { loaded += restored.models; restoredSession = restored.message; } else sessionDeclined = true;
              continue;
            }
          }
          importedArchive = true;
          const members = Object.values(zip.files);
          const structureMembers = members.filter(member => {
            const lower = member.name.toLowerCase();
            const supported = lower.endsWith('.pdb') || lower.endsWith('.cif') || lower.endsWith('.mmcif');
            return !member.dir && supported && !lower.includes('/templates/') && !lower.includes('template_hit');
          });
          if (!structureMembers.length) { skipped += 1; failures.push(file.name + ': no structure models found'); continue; }
          /* A run's five models open one at a time on an empty page (they are rarely meant to be
             overlaid unaligned); added to models already open, they follow the View mode in use. */
          if (wasEmpty) root.querySelector('#gpv-view-mode').value = 'single';
          for (let memberIndex = 0; memberIndex < structureMembers.length; memberIndex += 1) {
            const member = structureMembers[memberIndex];
            const memberExtension = member.name.split('.').pop().toLowerCase();
            try {
              const pathParts = member.name.split('/').filter(Boolean);
              const displayName = pathParts.length > 1 ? pathParts.slice(-2).join(' / ') : pathParts[0];
              const memberText = await member.async('string'); const memberFormat = memberExtension === 'pdb' ? 'pdb' : 'cif';
              const added = addStructure(uniqueModelName(displayName), memberText, memberFormat, member.name, file.name, memberIndex > 0);
              /* A multi-model file inside an archive is still one model: the import says so (03b). */
              const ensembleNote = archiveEnsembleNote(member.name, memberText, memberFormat); if (ensembleNote) failures.push(ensembleNote);
              if (!firstNew) { firstNew = added; activeId = added.id; }
              loaded += 1;
              importProgress(fileIndex + (memberIndex + 1) / Math.max(1, structureMembers.length), files.length, file.name + ' · model ' + (memberIndex + 1) + ' of ' + structureMembers.length);
              if (memberIndex === 0) {
                renderList(); applyStyle();
                const active = activeEntry(); if (active && active.model) { viewer.zoomTo({ model: active.model.getID() }); viewer.render(); }
                /* The restyle ends in updateStatus('Ready'), which read "Ready" for seconds while the
                   rest of the archive was still being read. */
                updateStatus('Loading ' + file.name + '…');
              }
              if (memberIndex % 5 === 4) await nextPaint();
            } catch (error) { skipped += 1; failures.push(member.name + ': ' + error.message); }
          }
          const msaMembers = members.filter(member => !member.dir && /\.a3m$/i.test(member.name) && /unpaired/i.test(member.name));
          for (const member of msaMembers) {
            try {
              const text = await member.async('string');
              if (text.length > 80 * 1024 * 1024) { failures.push(member.name + ': alignment over 80 MB skipped'); continue; }
              msaAssets.push({ collection: file.name, name: member.name.split('/').pop(), text });
            } catch (error) { failures.push(member.name + ': alignment could not be read'); }
          }
          const metadataMembers = members.filter(member => {
            const lower = member.name.toLowerCase();
            return !member.dir && (lower.endsWith('.json') || lower.endsWith('.npz') || lower.endsWith('ranking_scores.csv')) && !lower.includes('/templates/');
          });
          const fullData = metadataMembers.filter(member => /_full_data_\d+\.json$/i.test(member.name));
          const selectedMetadata = structureMembers.length > 25 ? metadataMembers.filter(member => !fullData.includes(member)) : metadataMembers;
          deferredPae += metadataMembers.length - selectedMetadata.length;
          for (let metadataIndex = 0; metadataIndex < selectedMetadata.length; metadataIndex += 1) {
            const member = selectedMetadata[metadataIndex];
            try {
              if (/\.npz$/i.test(member.name)) await registerNpz(member.name, await member.async('uint8array'), file.name);
              else registerMetadata(member.name, /\.json$/i.test(member.name) ? await member.async('uint8array') : await member.async('string'), file.name);
            }
            catch (error) { skipped += 1; failures.push(member.name + ': confidence data could not be read'); }
            if (metadataIndex % 12 === 11) await nextPaint();
          }
        } else if (['pdb', 'cif', 'mmcif'].includes(extension)) {
          /* A file of several models (an NMR ensemble, MD snapshots) opens as one model per MODEL, a
             collection named after the file, as an archive's models do (03b addStructureFile) — on an
             empty page one at a time. The import says what it noticed in the file (notes). */
          const read = addStructureFile(file.name, await file.text(), extension === 'pdb' ? 'pdb' : 'cif', file.name, 'Individual files');
          if (!firstNew) firstNew = read.entries[0];
          loaded += read.entries.length;
          failures.push(...read.notes);
          if (read.entries.length > 1) {
            if (wasEmpty) root.querySelector('#gpv-view-mode').value = 'single';
            ensembles.push(file.name + ' · ' + read.entries.length + ' models' + (read.total > read.entries.length ? ' of ' + read.total : ''));
          }
          if (read.entries.length === 1 && read.entries[0].atoms.length && read.entries[0].atoms.every(isWater)) watery.push(displayName(read.entries[0]));
        } else if (extension === 'a3m') {
          /* An alignment dropped on its own belongs to no archive, so it is offered to every model —
             fetched, opened from a zip or from single files — and paintByMsa matches its query
             sequence to the chains. */
          msaAssets.push({ collection: 'Individual files', loose: true, name: file.name, text: await file.text() });
          alignments.push(file.name);
        } else if (['json', 'csv'].includes(extension)) {
          if (!registerMetadata(file.name, extension === 'json' ? new Uint8Array(await file.arrayBuffer()) : await file.text())) skipped += 1;
        } else if (extension === 'npz') {
          if (!await registerNpz(file.name, new Uint8Array(await file.arrayBuffer()))) { skipped += 1; failures.push(file.name + ': not a PAE or score file from Boltz or Chai-1'); }
        } else {
          skipped += 1; failures.push(file.name + ': unsupported file type');
        }
      } catch (error) {
        skipped += 1; failures.push(file.name + ': ' + error.message);
      }
      importProgress(fileIndex + 1, files.length, 'Finished ' + file.name);
      await nextPaint();
    }
    if ((importedArchive || ensembles.length) && wasEmpty && structures.length > 1) root.querySelector('#gpv-view-mode').value = 'single';
    /* The models just read are what the user is looking for: the first of them is current, so in One
       at a time it is the one shown (before, the previous model stayed current and the new ones were
       loaded out of sight), and in Overlay it joins the others. */
    if (firstNew && !restoredSession && structures.includes(firstNew)) activeId = firstNew.id;
    attachConfidenceAssets();
    const newAssets = confidenceAssets.slice(assetsBefore);
    const attachedNow = newAssets.some(asset => structures.some(entry => assetFitsEntry(asset, entry)));
    renderList();
    /* In the synchronized multi-view the current model is the primary panel's, as Current model and
       ← → make it: the import said "showing" a model no panel showed. */
    const intoPanel = Boolean(firstNew && !restoredSession && structures.includes(firstNew) && root.querySelector('#gpv-side-by-side').checked && comparePanels.length);
    if (intoPanel) root.querySelector('#gpv-left-model').value = String(firstNew.id);
    applyStyle();
    const active = activeEntry();
    if (loaded && active && active.model) viewer.zoomTo({ model: active.model.getID() });
    viewer.render();
    root.querySelector('#gpv-files').value = '';
    root.querySelector('#gpv-save-scene').disabled = structures.length === 0; root.querySelector('#gpv-save-session').disabled = structures.length === 0;
    root.querySelector('#gpv-import-state').hidden = true;
    if (pendingScene && structures.length) await applyScene(pendingScene);
    else {
      const added = alignments.length ? 'Alignment added: ' + clipText(alignments.join(', '), 80) : '';
      /* Only this import's confidence files count: the session-wide list made every later import, a
         failed one included, end "· confidence attached". */
      /* An archive opened on an empty page switches to One at a time, and says so, as ← → do. */
      const switched = modeBefore !== 'single' && root.querySelector('#gpv-view-mode').value === 'single' ? ' · one model at a time (View mode)' : '';
      const showing = loaded && firstNew && !restoredSession && structures.includes(firstNew) ? ' · showing ' + displayName(firstNew) + (intoPanel ? ' in the primary panel' : switched) : '';
      const note = restoredSession && files.length === 1 ? restoredSession
        : sessionDeclined && !loaded ? 'Session not opened · the page is kept as it was'
        : loaded ? 'Loaded ' + loaded + ' model' + (loaded === 1 ? '' : 's') + ' from ' + files.length + ' source' + (files.length === 1 ? '' : 's') + (ensembles.length ? ' (' + clipText(ensembles.join('; '), 90) + ')' : '') + (added ? ' · ' + added : '') + showing + (attachedNow ? ' · confidence attached' : '') + (watery.length ? ' · ' + clipText(watery.join(', '), 50) + ': water only — nothing to draw' : '')
        : added || (pendingScene ? 'Scene loaded; now add its matching structure files' : newAssets.length ? (attachedNow ? 'Confidence data attached to the open models' : 'Confidence data loaded; add matching structures') : 'No supported structures found');
      updateStatus(note + (deferredPae ? ' · skipped ' + deferredPae + ' large PAE files for performance' : '') + (skipped ? ' · ' + skipped + ' skipped' : ''));
    }
    if (alignments.length) renderMsaState();
    /* New work replaces the stored session within seconds, so its banner has nothing left to offer —
       and Restore would put the old scene's labels and settings over the ones just loaded. */
    if (loaded) dismissSessionBanner();
    /* The motion was stopped while the files were read; the Motion select still names it. */
    if (structures.length) applyMotion(false);
    showImportErrors(failures);
    doneBusy();
    if (loaded) toast('Loaded ' + loaded + ' model' + (loaded === 1 ? '' : 's') + (skipped ? ' · ' + skipped + ' skipped' : ''));
    else if (failures.length) toast(failures[0], 'error');
  }

  function stopMotion() {
    viewer.spin(false);
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  function startRock() {
    const tick = () => {
      const speed = Number(root.querySelector('#gpv-speed').value);
      const delta = 0.32 * speed * rockDirection;
      viewer.rotate(delta, 'y');
      viewer.render();
      rockPhase += Math.abs(delta);
      if (rockPhase >= 24) { rockPhase = 0; rockDirection *= -1; }
      animationFrame = requestAnimationFrame(tick);
    };
    tick();
  }

  /* announceIt is false when an import resumes the chosen motion: its own status line stays. */
  function applyMotion(announceIt = true) {
    stopMotion();
    const motion = root.querySelector('#gpv-motion').value;
    const speed = Number(root.querySelector('#gpv-speed').value);
    if (motion === 'spin') viewer.spin('y', 0.7 * speed);
    if (motion === 'rock') startRock();
    if (announceIt !== false) updateStatus(motion === 'off' ? 'Ready' : root.querySelector('#gpv-motion').selectedOptions[0].text);
  }

  function toggleSpin() {
    if (restoreMotion !== null) return;
    const motion = root.querySelector('#gpv-motion');
    motion.value = motion.value === 'spin' ? 'off' : 'spin';
    applyMotion();
  }

  function captureViewState(name = '', caption = '') {
    const active = activeEntry();
    return {
      id: nextAnnotationId++, name, caption,
      camera: typeof viewer.getView === 'function' ? viewer.getView() : null,
      activeModel: active ? active.name : null,
      visibleModels: structures.filter(entry => entry.visible).map(entry => entry.name),
      colors: Object.fromEntries(structures.map(entry => [entry.name, entry.color])),
      /* Emphasis is part of what a panel shows: the site close-up of Make site figure is the
         reference solid against the others faded, and a panel that forgot it would render solid. */
      faded: Object.fromEntries(structures.map(entry => [entry.name, Boolean(entry.faded)])),
      viewMode: root.querySelector('#gpv-view-mode').value,
      representation: root.querySelector('#gpv-style').value,
      colorMode: root.querySelector('#gpv-color-mode').value,
      projection: root.querySelector('#gpv-projection').value,
      background: root.querySelector('#gpv-background').value,
      backgroundColor: root.querySelector('#gpv-background-color').value,
      sideBySide: root.querySelector('#gpv-side-by-side').checked,
      syncMode: root.querySelector('#gpv-sync-mode').value,
      leftModel: (structures.find(entry => entry.id === Number(root.querySelector('#gpv-left-model').value)) || {}).name || null,
      comparePanels: panelNames(),
      panelCameras: comparePanels.map(panel => panel.viewer && typeof panel.viewer.getView === 'function' ? panel.viewer.getView() : null)
    };
  }

  /* options.panels === false applies everything except the synchronized panels: off-screen
     exports render the main view only, and rebuilding panel viewers for every rendered view
     would churn through WebGL contexts until the browser drops the oldest one. */
  function applyViewState(state, options = {}) {
    const panels = options.panels !== false;
    const byName = new Map(structures.map(entry => [entry.name, entry]));
    const visibleNames = new Set(state.visibleModels || []);
    /* Views saved before emphasis was recorded carry no faded map; those leave it as it is. */
    const fadedMap = state.faded && typeof state.faded === 'object' ? state.faded : null;
    structures.forEach(entry => {
      entry.visible = visibleNames.has(entry.name);
      if (/^#[0-9a-f]{6}$/i.test((state.colors || {})[entry.name] || '')) entry.color = state.colors[entry.name];
      if (fadedMap && Object.prototype.hasOwnProperty.call(fadedMap, entry.name)) entry.faded = fadedMap[entry.name] === true;
    });
    const active = byName.get(state.activeModel); if (active) activeId = active.id;
    if (['overlay', 'single'].includes(state.viewMode)) root.querySelector('#gpv-view-mode').value = state.viewMode;
    if (['cartoon', 'stick', 'sphere', 'line'].includes(state.representation)) root.querySelector('#gpv-style').value = state.representation;
    if (['structure', 'chain', 'entity', 'plddt', 'deviation', 'fromresidue', 'agreement', 'domain', 'annotated', 'data', 'charge', 'hydrophobicity', 'restype', 'amino', 'ss', 'spectrum', 'element'].includes(state.colorMode)) root.querySelector('#gpv-color-mode').value = state.colorMode;
    if (['perspective', 'orthographic'].includes(state.projection)) root.querySelector('#gpv-projection').value = state.projection;
    if (['transparent', 'white', 'dark', 'custom'].includes(state.background)) root.querySelector('#gpv-background').value = state.background;
    if (/^#[0-9a-f]{6}$/i.test(state.backgroundColor || '')) root.querySelector('#gpv-background-color').value = state.backgroundColor;
    if (panels) root.querySelector('#gpv-side-by-side').checked = state.sideBySide === true;
    if (['rotation', 'full'].includes(state.syncMode)) root.querySelector('#gpv-sync-mode').value = state.syncMode;
    const left = byName.get(state.leftModel);
    if (panels && state.sideBySide === true) setComparePanels(legacyPanelNames(state).map(name => byName.get(name)).filter(Boolean));
    renderList();
    if (left) root.querySelector('#gpv-left-model').value = String(left.id);
    applyAppearance(); applyStyle();
    if (state.camera && typeof viewer.setView === 'function') viewer.setView(state.camera);
    viewer.render();
    if (!panels) return;
    const cameras = Array.isArray(state.panelCameras) ? state.panelCameras : [];
    comparePanels.forEach((panel, index) => {
      if (panel.viewer && cameras[index] && typeof panel.viewer.setView === 'function') { panel.viewer.setView(cameras[index]); panel.viewer.render(); }
    });
    if (!cameras.length) syncViewsFrom(viewer);
  }

  function renderSavedViews(rebuildFigure = true) {
    if (rebuildFigure) renderFigureBuilder();
    const list = root.querySelector('#gpv-saved-views'); list.replaceChildren();
    savedViews.forEach(view => {
      const row = document.createElement('div'); row.className = 'gpv-entry';
      const textValue = document.createElement('span'); textValue.className = 'gpv-entry-name';
      textValue.textContent = panelLetter(view) + ' · ' + view.name + (view.caption ? ' — ' + view.caption : '');
      const load = document.createElement('button'); load.className = 'btn'; load.type = 'button'; load.textContent = 'Load'; load.addEventListener('click', () => { applyViewState(view); updateStatus('Loaded view ' + view.name); });
      const remove = document.createElement('button'); remove.className = 'btn btn-ghost'; remove.type = 'button'; remove.textContent = 'Remove'; remove.addEventListener('click', () => { remember('remove view'); savedViews = savedViews.filter(item => item.id !== view.id); renderSavedViews(); updateStatus('Saved view removed'); });
      row.append(textValue, load, remove); list.append(row);
    });
    updateStatus();
  }

  function saveCurrentView() {
    const nameInput = root.querySelector('#gpv-view-name'); const captionInput = root.querySelector('#gpv-view-caption');
    const name = nameInput.value.trim() || 'View ' + (savedViews.length + 1);
    remember('save view');
    savedViews.push(captureViewState(name, captionInput.value.trim()));
    nameInput.value = ''; captionInput.value = ''; renderSavedViews(); updateStatus('Saved publication view ' + name);
  }

  /* The export plan: pixel dimensions plus, in print mode, the physical width, the
     resolution written into the file, and the text scale that makes labels the
     chosen point size at that width. Overlays and legends read textScale. */
  function exportDimensions() {
    const maxPixels = 24000000;
    /* The longest side the export canvas can have on this GPU (see exportGpuLimit). The 24-megapixel
       cap keeps the page responsive; this one keeps the render from coming out black. */
    const ratio = exportPixelRatio();
    const maxSide = Math.max(256, Math.floor(exportGpuLimit() / ratio));
    const fit = (width, height) => {
      const forPixels = Math.sqrt(maxPixels / (width * height));
      const canvasArea = width * height * ratio * ratio;
      const forGpu = Math.min(maxSide / Math.max(width, height), Math.sqrt(exportAreaLimit() / canvasArea));
      return { factor: Math.min(1, forPixels, forGpu), gpu: forGpu < Math.min(1, forPixels) };
    };
    if (root.querySelector('#gpv-export-mode').value === 'print') {
      const choice = root.querySelector('#gpv-print-width').value;
      const mm = choice === 'custom' ? Math.min(400, Math.max(20, Number(root.querySelector('#gpv-print-custom').value) || 120)) : Number(choice);
      const requestedDpi = Number(root.querySelector('#gpv-print-dpi').value) || 300;
      const aspect = Number(root.querySelector('#gpv-print-aspect').value) || 1.5;
      const points = Number(root.querySelector('#gpv-print-text').value) || 8;
      /* A capped print figure keeps its physical width and gives up resolution: the dpi written into
         the PNG, TIFF and PDF is the one the pixels have, so 178 mm still prints at 178 mm. Capping
         the pixels and keeping the dpi printed it smaller than asked. */
      const capping = fit(mm / 25.4 * requestedDpi, mm / 25.4 * requestedDpi / aspect);
      const dpi = capping.factor < 1 ? Math.floor(requestedDpi * capping.factor) : requestedDpi;
      return { width: Math.round(mm / 25.4 * dpi), height: Math.round(mm / 25.4 * dpi / aspect), capped: capping.factor < 1, gpuLimited: capping.factor < 1 && capping.gpu, dpi, requestedDpi, mm, heightMm: mm / aspect, points, textScale: (points / 72 * dpi) / 12 };
    }
    const parts = root.querySelector('#gpv-export-size').value.split('x').map(Number);
    const requestedScale = Number(root.querySelector('#gpv-export-scale').value) || 1;
    const width = parts[0] * requestedScale; const height = parts[1] * requestedScale;
    const capping = fit(width, height);
    const sized = capping.factor < 1 ? { width: Math.floor(width * capping.factor), height: Math.floor(height * capping.factor) } : { width, height };
    return { ...sized, capped: capping.factor < 1, gpuLimited: capping.factor < 1 && capping.gpu, dpi: null, textScale: Math.max(1, sized.width / 600) };
  }

  /* What a capped plan gave up, for the estimate and every download's status line. */
  function exportCapNote(plan) {
    if (!plan.capped) return '';
    if (plan.dpi) return ' · rendered at ' + plan.dpi + ' dpi, the most ' + (plan.gpuLimited ? 'this GPU allows' : 'a browser page handles (24 megapixels)') + ' for ' + plan.mm + ' mm';
    return plan.gpuLimited ? ' · size capped at the most this GPU can render' : ' · size capped for browser stability';
  }

  /* The same note with the dpi that was asked for, for figures whose status does not otherwise name it
     (the builder, the composite): "600 dpi asked · rendered at 142 dpi, the most this GPU allows…". */
  function exportCapText(plan) {
    if (!plan.capped) return '';
    return (plan.dpi && plan.requestedDpi ? ' · ' + plan.requestedDpi + ' dpi asked' : '') + exportCapNote(plan);
  }

  /* 3Dmol draws its canvas at the page's pixel ratio, doubled below 2 for its antialiasing — so on an
     ordinary screen an export surface of W × H CSS pixels is a 2W × 2H canvas and the PNG it hands
     back is twice the plan (withLegend draws it back to the plan's size). */
  function exportPixelRatio() {
    const ratio = window.devicePixelRatio || 1;
    return ratio < 2 ? ratio * 2 : ratio;
  }
  /* The largest canvas side this GPU renders to: the smallest of its texture, renderbuffer and
     viewport limits, read once from the main view's context (the export context is on the same GPU).
     Past it WebGL leaves 3Dmol's framebuffer empty and the figure comes out black, only the overlays
     drawn on it. 8192 is common on integrated GPUs and software renderers; the regression suite
     lowers it through the debug hook rather than ask CI for an 8 000-pixel render. */
  let exportGpuLimitCache = 0; let exportGpuLimitOverride = 0;
  function exportGpuLimit() {
    if (exportGpuLimitOverride) return exportGpuLimitOverride;
    if (exportGpuLimitCache) return exportGpuLimitCache;
    const canvas = typeof viewer.getCanvas === 'function' ? viewer.getCanvas() : root.querySelector('#gpv-stage canvas');
    let context = null;
    for (const type of ['webgl2', 'webgl']) { try { context = canvas ? canvas.getContext(type) : null; } catch (error) { context = null; } if (context) break; }
    const viewport = context ? context.getParameter(context.MAX_VIEWPORT_DIMS) : null;
    const limit = context ? Math.min(context.getParameter(context.MAX_TEXTURE_SIZE) || 0, context.getParameter(context.MAX_RENDERBUFFER_SIZE) || 0, ...(viewport ? [viewport[0], viewport[1]] : [])) : 0;
    /* A lost or missing context says nothing: assume the common limit and ask again next time. */
    if (!(limit > 0)) return 8192;
    exportGpuLimitCache = limit;
    return limit;
  }
  /* A browser can also give the export canvas a smaller drawing buffer than it asked for, under the
     texture limit — Chromium gave 7055 × 4702 for an 8186 × 5456 canvas once the page held other
     contexts — and says so only through drawingBufferWidth. 3Dmol then draws its full-size framebuffer
     into the smaller buffer and the figure comes out shifted and cropped. It cannot be asked in
     advance (a fresh context gets the full size), so the first render that meets it records it here
     and every plan after fits under it. */
  let exportAreaLearned = Infinity;
  function exportAreaLimit() {
    return exportGpuLimitOverride ? exportGpuLimitOverride * exportGpuLimitOverride : exportAreaLearned;
  }
  function setExportGpuLimit(limit) {
    exportGpuLimitOverride = Number(limit) > 0 ? Number(limit) : 0;
    updateExportEstimate();
  }

  function figureScale(plan) {
    return plan && plan.textScale ? plan.textScale : Math.max(1, ((plan && plan.width) || 900) / 900);
  }

  function overlayScale(dimensions) {
    return dimensions && dimensions.textScale ? dimensions.textScale : 1;
  }

  function figureFont() {
    const value = root.querySelector('#gpv-figure-font').value;
    svgFont = value;
    return value;
  }

  function updateExportEstimate() {
    setTimeout(renderPublicationChecks, 0); setTimeout(renderCompositeControls, 0);
    const plan = exportDimensions();
    const printMode = root.querySelector('#gpv-export-mode').value === 'print';
    ['#gpv-export-size', '#gpv-export-scale'].forEach(selector => { root.querySelector(selector).closest('label').hidden = printMode; });
    ['#gpv-print-width', '#gpv-print-aspect', '#gpv-print-dpi', '#gpv-print-text'].forEach(selector => { root.querySelector(selector).closest('label').hidden = !printMode; });
    root.querySelector('#gpv-print-custom').closest('label').hidden = !printMode || root.querySelector('#gpv-print-width').value !== 'custom';
    root.querySelector('#gpv-export-estimate').textContent = printMode
      ? plan.width + ' × ' + plan.height + ' px · ' + plan.mm + ' × ' + Math.round(plan.heightMm) + ' mm at ' + plan.dpi + ' dpi · text ' + plan.points + ' pt' + printedLabelSizes(plan) + (plan.capped ? ' · ' + plan.requestedDpi + ' dpi asked' + exportCapNote(plan) + (plan.gpuLimited ? ' — it can drop again if the browser gives the render a smaller buffer; the download\u2019s status line states the dpi written' : '') : '')
      : plan.width + ' × ' + plan.height + ' px · no physical size recorded' + exportCapNote(plan);
  }

  /* Residue labels keep their own size control (12 is the figure's text size); the estimate says what
     they print at: " · labels 8 pt" or " · labels 6.7–8 pt". */
  function printedLabelSizes(plan) {
    if (!plan.points || typeof labelRecords === 'undefined') return '';
    const shown = new Set(displayedEntries().map(entry => entry.id));
    const sizes = [...new Set(labelRecords.filter(label => shown.has(label.entryId)).map(label => Math.round(plan.points * (label.size || 12) / 12 * 10) / 10))].sort((a, b) => a - b);
    if (!sizes.length) return '';
    return ' · labels ' + (sizes.length === 1 ? sizes[0] : sizes[0] + '–' + sizes[sizes.length - 1]) + ' pt';
  }

  /* Off-screen render target for PNG export.
     Browsers cap the number of live WebGL contexts (commonly 8–16) and silently
     kill the oldest one past the limit — which used to be the main viewer's.
     A contact sheet created one context per panel, so a 10-panel sheet reliably
     lost the scene. One reusable surface is created here instead and kept for the
     whole session; releaseExportViewer() only empties and shrinks it. */
  let exportSurface = null;
  let exportViewer = null;
  /* The ids of the models the export viewer is drawing, from renderPublicationImage until the export
     releases the viewer. The image, its labels, its legend and its scale bar are one state of the
     page, but every caller read the shown models again after the render's awaits, and a model cycled
     to (or shown, or hidden) meanwhile put model B's labels and key on model A's image. */
  let exportShown = null;
  /* The models a figure is of: those the export is drawing while one renders, else those on screen. */
  function figureEntries() {
    return exportShown ? structures.filter(entry => exportShown.has(entry.id) && entry.model) : displayedEntries().filter(entry => entry.model);
  }

  function acquireExportViewer(width, height) {
    if (!exportSurface) {
      exportSurface = document.createElement('div');
      exportSurface.className = 'gpv-export-surface';
      root.append(exportSurface);
    }
    exportSurface.style.width = width + 'px';
    exportSurface.style.height = height + 'px';
    if (!exportViewer) {
      /* No `upscale`: 3Dmol implements it through an OffscreenCanvas bitmap transfer that
         fails in Firefox and WebKit, leaving a blank export. The surface is already
         created at the requested output size, so nothing is lost. */
      exportViewer = $3Dmol.createViewer(exportSurface, viewerOptions());
    } else {
      exportViewer.removeAllModels();
      exportViewer.removeAllLabels();
      exportViewer.removeAllShapes();
      if (typeof exportViewer.removeAllSurfaces === 'function') exportViewer.removeAllSurfaces();
      exportViewer.resize();
    }
    return exportViewer;
  }

  /* Release after an export job: clear the scene and shrink the surface so the GPU memory
     goes, but keep the one context alive. Losing and recreating it per job counted against
     the browser's WebGL context limit (WebKit drops the oldest live context at sixteen, and
     a lost context still counts until it is garbage-collected), so a session with many
     exports eventually killed the main view. One export context for the whole session
     cannot. */
  function releaseExportViewer() {
    exportShown = null;
    if (!exportViewer) return;
    exportViewer.removeAllModels(); exportViewer.removeAllLabels(); exportViewer.removeAllShapes();
    if (typeof exportViewer.removeAllSurfaces === 'function') exportViewer.removeAllSurfaces();
    exportSurface.style.width = '4px'; exportSurface.style.height = '4px';
    exportViewer.resize();
  }

  /* strict: the caller can plan again and retry (renderFittedFigure), so a render the browser shrank is
     refused rather than returned. screenText: false leaves the corner texts out — a built figure's
     panels, whose SVG has never carried them, so the PNG printed a corner title once per panel. */
  async function renderPublicationImage(state = null, dimensions = exportDimensions(), overlays = true, strict = false, screenText = true) {
    const restore = state ? captureViewState() : null;
    if (state) applyViewState(state, { panels: false });
    const target = acquireExportViewer(dimensions.width, dimensions.height);
    const background = backgroundSpec();
    target.setBackgroundColor(background.color, background.alpha);
    if (typeof target.setProjection === 'function') target.setProjection(root.querySelector('#gpv-projection').value);
    applyViewStyle(target);
    /* The models this export is of, read once and used for everything below. displayedEntries() is
       live, and it used to be asked twice with awaits in between: a model that appeared — or was
       hidden, or removed — while the styles or the surface were being built reached the overlay pass
       but not the image, so the figure drew one set of models with another set's labels on it.
       The export finishes with the models it began with rather than being abandoned: abandoning it
       would raise an error for a race the user did not cause, and a file opened mid-export already
       waits for the busy badge to come down (40), so nothing here needs to stall. */
    const shown = displayedEntries().filter(entry => entry.model);
    const pending = [];
    shown.forEach(entry => {
      const model = target.addModel(entry.text, entry.format);
      /* The coordinates, and the insertion codes and modified residues the parser leaves out (03b). */
      adoptEntryAtoms(model.selectedAtoms({}), entry);
      pending.push(applyModelStyle(model, entry, target));
    });
    await Promise.all(pending);
    const shownIds = new Set(shown.map(entry => entry.id));
    exportShown = shownIds;
    /* The camera goes on before the overlays are drawn, because where the labels of this panel
       belong is a question about this panel's projection and there is no projection until the
       camera is set. */
    const frame = () => {
      target.zoomTo();
      if (typeof viewer.getView === 'function' && typeof target.setView === 'function') target.setView(viewer.getView());
    };
    frame();
    if (overlays) drawOverlays(target, shownIds, dimensions, screenText !== false, panelLabelPlacement(target, dimensions, shownIds));
    /* zoomTo again afterwards: its lasting effect past setView is the near and far clipping planes,
       and those have always been computed with the overlay shapes in the scene. */
    frame();
    target.render();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    /* exportDimensions keeps the plan inside the GPU's limits. A canvas past the texture limit all the
       same renders black: say so rather than save it. A drawing buffer the browser shrank is recorded
       so the next plan fits, and refused when the caller can plan again. */
    const surface = typeof target.getCanvas === 'function' ? target.getCanvas() : null;
    let surfaceContext = null;
    for (const type of ['webgl2', 'webgl']) { try { surfaceContext = surface ? surface.getContext(type) : null; } catch (error) { surfaceContext = null; } if (surfaceContext) break; }
    const clamped = Boolean(surfaceContext && !surfaceContext.isContextLost() && surfaceContext.drawingBufferWidth > 0 && surfaceContext.drawingBufferWidth < surface.width);
    if (clamped) { exportAreaLearned = Math.min(exportAreaLearned, surfaceContext.drawingBufferWidth * surfaceContext.drawingBufferHeight); setTimeout(updateExportEstimate, 0); }
    if (surface && (Math.max(surface.width, surface.height) > (exportGpuLimitOverride || exportGpuLimitCache || Infinity) || (clamped && strict))) {
      if (restore) applyViewState(restore, { panels: false });
      const error = new Error('this GPU could not render ' + surface.width + ' × ' + surface.height + ' px — choose a lower resolution or a smaller width');
      error.gpuRetry = clamped;
      throw error;
    }
    const uri = target.pngURI();
    if (restore) applyViewState(restore, { panels: false });
    return uri;
  }

  function hexLuminance(hex) {
    const value = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!value) return 1;
    const channels = [0, 2, 4].map(offset => parseInt(value[1].slice(offset, offset + 2), 16) / 255);
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  function figurePalette() {
    const mode = root.querySelector('#gpv-background').value;
    const background = backgroundSpec();
    const dark = mode === 'dark' || (mode === 'custom' && hexLuminance(background.color) < 0.45);
    return { paper: background.alpha ? background.color : '#ffffff', ink: dark ? '#f8fafc' : '#111827' };
  }

  /* The five models of one run share a long file-name stem, and five identical truncations name
     nothing. Drop what every name has in common, at a word boundary, and keep the rest — unless
     that leaves too little to read, in which case the full names are clipped. The file extension is
     set aside first, so the stem shared by 1brs.cif and its second copy is never cut down to "cif"
     and "cif (2)"; and the names are made unique after clipping, so two models whose names differ
     only past the 28th character are not both "chai_hbdimer / pred.model_i…" in a legend or the RMSD
     matrix: a clipped name that would repeat keeps its end instead, and one that still repeats is
     numbered. */
  function distinguishingNames(names) {
    if (names.length < 2) return names.map(name => clipText(name, 28));
    const finish = list => {
      const clippedMiddle = name => (name.length <= 28 ? name : name.slice(0, 12) + '…' + name.slice(-15));
      let out = list.map(name => clipText(name, 28));
      const repeated = value => out.filter(item => item === value).length > 1;
      out = out.map((name, index) => (repeated(name) ? clippedMiddle(list[index]) : name));
      const seen = new Map();
      return out.map(name => {
        const count = (seen.get(name) || 0) + 1; seen.set(name, count);
        return count === 1 ? name : clipText(name, 23) + ' (' + count + ')';
      });
    };
    const stems = names.map(name => name.replace(/\.(?:cif|mmcif|pdb|ent)((?: \(\d+\))?)$/i, '$1'));
    if (new Set(names).size !== names.length) return finish(names);
    if (new Set(stems).size === stems.length) names = stems;
    const clipped = names.map(name => clipText(name, 28));
    const boundary = /[ ._\-/|:]/;
    const backToBoundary = value => { let out = value; while (out && !boundary.test(out[out.length - 1])) out = out.slice(0, -1); return out; };
    let prefix = names[0];
    names.forEach(name => { let index = 0; while (index < prefix.length && index < name.length && prefix[index] === name[index]) index += 1; prefix = prefix.slice(0, index); });
    prefix = backToBoundary(prefix);
    let suffix = names[0];
    names.forEach(name => { let index = 0; while (index < suffix.length && index < name.length && suffix[suffix.length - 1 - index] === name[name.length - 1 - index]) index += 1; suffix = suffix.slice(suffix.length - index); });
    while (suffix && !boundary.test(suffix[0])) suffix = suffix.slice(1);
    /* The shared stem can swallow the part that names the model — every file ends `model_N` — so
       the prefix is given back one boundary at a time until what is left reads on its own. */
    for (;;) {
      const trimmed = names.map(name => name.slice(prefix.length, name.length - suffix.length).trim());
      if (trimmed.every(name => name.length >= 3) && new Set(trimmed).size === trimmed.length) return finish(trimmed);
      if (!prefix) return clipped.length && new Set(clipped).size === clipped.length ? clipped : finish(names);
      prefix = backToBoundary(prefix.slice(0, -1));
    }
  }

  /* How many entries a colour key names one by one before naming them all stops helping. Since
     2.42.0 a legend wraps onto extra rows inside the width it is given, so a long list costs rows
     rather than running off the panel, and rows are the cost that matters. The tightest place a
     key is drawn is a cell of a three-column 178 mm figure (700 × 466 px at 300 dpi); measured
     there, a chain key takes two rows at 15 chains (18 % of the cell height), three from 18 to 26
     (27 %) and four at 30 (36 %) — past about a third of the panel the key is a block over the
     model rather than a band under it. Twenty holds every case to three rows and leaves room for
     the wider labels of entity colouring and of multi-character mmCIF chain identifiers. */
  const legendNamedLimit = 20;
  /* Name every value while the rows are worth reading; past the limit name what fits and end with
     an explicit '+N more' so the key is honest about what it left out — the figure legend text
     carries the full list. Before 2.45.0 a list this long drew no legend at all, which shipped
     chain-coloured figures of the M13 virion (fifteen chains) with no key and no explanation. */
  function legendNamesOrCount(values, item) {
    const all = values.map(item);
    if (all.length <= legendNamedLimit) return { items: all };
    const named = all.slice(0, legendNamedLimit - 1);
    const rest = all.length - named.length;
    /* `all` keeps every entry with its colour for the legend key's text starter (34a), which has
       the room the drawn key does not. */
    return { items: [...named, ['#9ca3af', '+' + rest + ' more', '+' + rest + ' more — the figure legend text names them all']], abbreviated: all.map(entry => entry[1]), all };
  }
  /* Everything the drawn key stands for, when it had to abbreviate — the caption names it in full. */
  function legendAbbreviated(kind = 'figure') {
    const legend = defaultLegendItems(kind);
    return legend && legend.abbreviated ? legend.abbreviated : null;
  }
  /* Figure labels: what the legend's title and entries read as on screen and on every
     export, keyed by colour scheme and default entry text ('domain|D1', 'entity|α ×2',
     'chain|title'). Renaming changes nothing in the data — only the words in the legend —
     and is part of the scene, so scenes, sessions and share links carry it. */
  let figureLabels = {};
  const figureLabelLimit = 80;
  /* An entry may carry a fourth element, 'dashed' or 'solid': a line, not a colour, drawn as a short
     line in that colour (the hydrogen bonds and salt bridges drawn on the model, 29). They follow the
     colour scheme's entries and make a key of their own when the scheme has none — every figure's
     key lists what is drawn on it, with its colour and line. */
  /* After the scheme's entries and its lines come the residues the user coloured (Colour residues) and
     the ones highlighted as sticks (2.53.0), each set under its own heading — an entry whose
     fourth element is 'heading', drawn as its word alone — or, when nothing comes before it, as the
     key's title. Their eighth element names the set ('coloured', 'highlighted'), which is what Figure
     labels renames them by, whatever the colour scheme. */
  function legendItems(kind = 'figure') {
    const regionsOnly = kind !== 'screen' && root.querySelector('#gpv-legend-regions-only')?.checked;
    const annotatedMode = root.querySelector('#gpv-color-mode').value === 'annotated';
    const omitRegions = kind !== 'screen' && annotatedMode && root.querySelector('#gpv-legend-include-regions')?.checked === false;
    const scheme = (!regionsOnly || annotatedMode) && !omitRegions ? defaultLegendItems(kind) : null;
    const plain = regionsOnly ? [] : measurementLegendItems(kind);
    const lines = regionsOnly ? [] : [...polarLegendItems(kind), ...plain];
    const sets = [['coloured', 'Coloured', selectionLegendItems(kind, 'paint', regionsOnly)], ['highlighted', 'Highlighted', selectionLegendItems(kind, 'highlight', regionsOnly)]].filter(([, , entries]) => entries.length);
    if (!scheme && !lines.length && !sets.length) return null;
    let legend = !lines.length ? scheme : scheme ? { ...scheme, items: [...scheme.items, ...lines], ...(scheme.all ? { all: [...scheme.all, ...lines] } : {}) } : { title: plain.length ? 'Lines' : 'Interactions', items: lines };
    sets.forEach(([set, word, entries]) => {
      if (!legend) { legend = { title: word, items: entries, set }; return; }
      const heading = [null, word, word, 'heading', undefined, undefined, undefined, set];
      legend = { ...legend, items: [...legend.items, heading, ...entries], ...(legend.all ? { all: [...legend.all, heading, ...entries] } : {}) };
    });
    const mode = root.querySelector('#gpv-color-mode').value;
    const titleKey = (legend.set || mode) + '|title';
    const title = figureLabels[titleKey];
    const renamed = item => {
      const [color, short, long] = item;
      /* An entity renamed by a scene saved before 2.53.0 is keyed by its letter and copy count
         ('entity|α ×3'); when no rename has the current key, that one applies to the entity it names. */
      const custom = figureLabels[legendLabelKey(mode, item)] || (mode === 'entity' && item[6] ? figureLabels[mode + '|' + item[6]] : undefined);
      if (!custom) return item;
      const detail = long && long.includes(' · ') ? long.slice(long.indexOf(' · ')) : '';
      /* A rename wins in the sentence form (the sixth element) too. */
      const renamedItem = [color, custom, custom + detail, ...item.slice(3)];
      if (renamedItem.length > 5) renamedItem[5] = custom;
      return renamedItem;
    };
    const items = legend.items.map(renamed);
    /* `full`: every entry, renamed, even when the drawn key stopped at '+N more' — the list the
       legend key's text starter writes out. */
    return { title: title || legend.title, items, full: legend.all ? legend.all.map(renamed) : items, defaults: legend, titleKey };
  }
  /* The models a key of this kind describes: the screen's, a comparison's panels, or the export's. */
  function legendEntryIds(kind) {
    return kind === 'screen' ? displayedEntries().map(entry => entry.id)
      : kind === 'comparison' ? (panelLegendIds ? [...panelLegendIds] : comparisonPanes().map(pane => pane.entry.id))
        : figureEntries().map(entry => entry.id);
  }
  /* The key's entries for selection rows (2.53.0): Colour residues and Highlight rows, in every kind of
     key, as every viewer a model is styled in draws them (03 applyModelStyle). One entry per row on a shown model and a shown chain, named by the row's name or by
     its residues ("A 20–45", after the model's name when the key covers more than one model); rows of
     one colour and one name are one entry. The swatch is the colour as drawn — a faded model's or
     chain's tint. */
  function selectionLegendItems(kind = 'figure', action = 'paint', namedOnly = false) {
    const ids = legendEntryIds(kind); const shown = new Set(ids); const seen = new Map();
    const background = backgroundSpec(); const paper = background.alpha === 0 ? '#ffffff' : background.color;
    selectionRecords.forEach(record => {
      if (record.action !== action || !shown.has(record.entryId) || !record.residues.length || (namedOnly && !record.name?.trim())) return;
      const entry = entryById(record.entryId); if (!entry || !entry.model) return;
      if (record.chain && (entry.hiddenChains || []).includes(record.chain)) return;
      const faded = entry.faded || (record.chain && (entry.fadedChains || []).includes(record.chain));
      const color = String(faded ? mixHex(record.color, paper, 0.72) : record.color).toLowerCase();
      const name = record.name || selectionDefaultName(record, ids.length > 1);
      const key = color + '|' + name;
      if (!seen.has(key)) seen.set(key, [color, clipText(name, 40), name, undefined, undefined, name, undefined, action === 'paint' ? 'coloured' : 'highlighted']);
    });
    return [...seen.values()];
  }
  /* Plain distances and angles drawn on the figure, keyed as interactions are — "Distance (crimson,
     dashed line)" — one entry per colour and dash (FC4-24). A measurement with an end on a hidden chain
     or in a model the figure does not draw is not drawn, so it is not keyed. */
  function measurementLegendItems(kind = 'figure') {
    const shown = new Set(legendEntryIds(kind)); const seen = new Map();
    measurementRecords.forEach(record => {
      if (record.interaction || !measurementDrawnIn(record, shown)) return;
      if (record.points.some(point => !resolvePoint(point))) return;
      const color = String(measurementColor(record) || '#e11d48').toLowerCase(); const line = record.dashed === false ? 'solid' : 'dashed';
      const name = record.type === 'angle' ? 'Angle' : 'Distance';
      const key = name + '|' + color + '|' + line;
      if (!seen.has(key)) seen.set(key, [color, name, name + ' (' + line + ' line)', line]);
    });
    return [...seen.values()];
  }
  /* The Figure labels key of a legend entry: its scheme and its name ('chain|A', 'entity|α ×2'). A line
     entry (a hydrogen bond or salt bridge, 29) in its type's own colour and dash keeps that plain key;
     one recoloured or made solid adds its colour and line ('element|Hydrogen bond|#16a34a'), so two
     entries of one type in two colours are renamed one at a time. */
  function legendLabelKey(mode, item) {
    const [color, short, , line] = item;
    /* A coloured or highlighted set's entries and heading are renamed whatever the scheme (2.53.0). */
    if (item[7]) return item[7] + '|' + (line === 'heading' ? 'title' : short);
    if (!line) return mode + '|' + short;
    const type = ['hbond', 'salt', 'metal'].find(name => short === polarTypeName(name)) || null;
    const own = String(color || '').toLowerCase();
    if (type && own === polarTypeColor(type) && line === 'dashed') return mode + '|' + short;
    return mode + '|' + short + '|' + own + (line === 'dashed' ? '' : '|' + line);
  }
  function figureLabelsCustomised(legend = legendItems('figure')) {
    return Boolean(legend && (legend.title !== legend.defaults.title || legend.items.some((item, index) => item[1] !== legend.defaults.items[index][1])));
  }
  function setFigureLabels(next) {
    figureLabels = {};
    Object.entries(next && typeof next === 'object' ? next : {}).slice(0, 200).forEach(([key, value]) => {
      if (typeof key !== 'string' || !key.includes('|') || typeof value !== 'string') return;
      const text = value.trim().slice(0, figureLabelLimit); if (text) figureLabels[key.slice(0, figureLabelLimit * 2)] = text;
    });
  }
  /* The editor lists the current colour scheme's legend: one row for the title, one per entry. */
  function renderFigureLabels() {
    const wrap = root.querySelector('#gpv-labels-wrap'); const body = root.querySelector('#gpv-labels-rows'); const state = root.querySelector('#gpv-labels-state');
    if (wrap.hidden) return;
    if (wrap.contains(document.activeElement)) return;
    body.replaceChildren();
    const legend = legendItems('figure'); const mode = root.querySelector('#gpv-color-mode').value;
    if (!legend) { state.textContent = 'This colour scheme draws no legend, so there is nothing to rename. Choose a scheme with a legend — chains, entities, domains, models or per-residue data.'; return; }
    /* In Chain colour mode this is also the quickest place to recolour a chain while composing a
       figure — the swatch that only ever named the legend row becomes the same colour picker the
       Composition panel uses, so a change here, there, or in the on-screen legend all land on the
       one chainColor() override every consumer reads. */
    const row = (key, fallback, swatch, line = null) => {
      const tr = document.createElement('tr'); const th = document.createElement('th'); th.scope = 'row';
      const isChainSwatch = mode === 'chain' && key.startsWith('chain|') && swatch && !line && key !== mode + '|title' && !/^\+\d+ more$/.test(fallback) && !/ \(faded\)$/.test(fallback);
      if (isChainSwatch) {
        const chainId = fallback === '—' ? '' : fallback;
        const picker = document.createElement('input');
        picker.type = 'color'; picker.className = 'form-control-color gpv-chain-color';
        /* The chain's own colour, not a faded chain's tint the swatch shows. */
        picker.value = chainColor(chainId);
        picker.setAttribute('aria-label', 'Colour for chain ' + fallback);
        picker.title = 'Set a custom colour for this chain — used everywhere (view, panels, sequence strip, legends, exports). Double-click to reset to the default colour.';
        picker.addEventListener('input', () => { setChainColor(chainId, picker.value); applyStyle(); renderFigureLabelsState(); });
        picker.addEventListener('change', () => updateStatus('Chain ' + fallback + ' colour set'));
        picker.addEventListener('dblclick', event => {
          event.preventDefault();
          resetChainColor(chainId);
          picker.value = chainColor(chainId);
          applyStyle();
          updateStatus('Chain ' + fallback + ' colour reset to default');
        });
        th.append(picker, ' ');
      } else if (swatch) { th.append(legendSwatchElement(swatch, line), ' '); }
      th.append(fallback); tr.append(th);
      const td = document.createElement('td'); const input = document.createElement('input'); input.className = 'form-control'; input.type = 'text'; input.maxLength = figureLabelLimit;
      input.dataset.gpvLabelKey = key; input.placeholder = fallback; input.value = figureLabels[key] || ''; input.setAttribute('aria-label', 'Label for ' + fallback);
      /* The legend follows each keystroke, so the undo step is taken before the first one — taken on
         change it would hold the new name, and undo would bring back what is already there. */
      let remembered = false;
      input.addEventListener('focus', () => { remembered = false; });
      input.addEventListener('input', () => { if (!remembered) { remember('figure labels'); remembered = true; } const text = input.value.trim().slice(0, figureLabelLimit); if (text) figureLabels[key] = text; else delete figureLabels[key]; applyFigureLabels(false); });
      input.addEventListener('change', () => { setTimeout(renderFigureLabels, 0); });
      td.append(input); tr.append(td); body.append(tr);
    };
    row(legend.titleKey, legend.defaults.title, null);
    legend.defaults.items.forEach(item => {
      const key = legendLabelKey(mode, item);
      /* An entity rename from a scene saved before 2.53.0 ('entity|α ×3') moves to the entity's key now,
         so the box shows it and an edit replaces it. */
      const legacy = mode === 'entity' && item[6] ? mode + '|' + item[6] : null;
      if (legacy && legacy !== key && !figureLabels[key] && figureLabels[legacy]) { figureLabels[key] = figureLabels[legacy]; delete figureLabels[legacy]; }
      row(key, item[1], item[0], item[3] || null);
    });
    renderFigureLabelsState();
  }
  /* The renames Reset takes back and the count names: this scheme's, and the coloured and highlighted
     sets', which follow every scheme. */
  function figureLabelOwned(key, mode) {
    return key.startsWith(mode + '|') || key.startsWith('coloured|') || key.startsWith('highlighted|');
  }
  function renderFigureLabelsState() {
    const mode = root.querySelector('#gpv-color-mode').value;
    const count = Object.keys(figureLabels).filter(key => figureLabelOwned(key, mode)).length;
    const base = count ? count + ' custom label' + (count === 1 ? '' : 's') + ' for this colour scheme · they appear on screen, on every export and in the figure legend text' : 'Blank keeps the default. Names change only what the legend says, never the data.';
    root.querySelector('#gpv-labels-state').textContent = base + (mode === 'chain' ? ' · click a chain’s swatch to recolour it, double-click to reset' : '');
    root.querySelector('#gpv-labels-reset').disabled = !count;
  }
  function applyFigureLabels(rebuild = true) {
    renderScreenLegend(); if (typeof renderPublicationChecks === 'function') renderPublicationChecks();
    if (rebuild) renderFigureLabels(); else renderFigureLabelsState();
  }
  function openFigureLabels() {
    root.querySelector('[data-gpv-tab="publish"]').click();
    root.querySelector('#gpv-labels-wrap').hidden = false; renderFigureLabels();
    const first = root.querySelector('#gpv-labels-rows input'); if (first) { first.focus(); first.scrollIntoView({ block: 'center' }); }
  }
  root.querySelector('#gpv-labels-edit').addEventListener('click', () => { const wrap = root.querySelector('#gpv-labels-wrap'); wrap.hidden = !wrap.hidden; if (!wrap.hidden) renderFigureLabels(); });
  root.querySelector('#gpv-labels-reset').addEventListener('click', () => {
    const mode = root.querySelector('#gpv-color-mode').value; remember('figure labels');
    Object.keys(figureLabels).filter(key => figureLabelOwned(key, mode)).forEach(key => delete figureLabels[key]);
    applyFigureLabels(); announce('Legend labels reset to their defaults for this colour scheme');
  });
  /* What a colour legend should list for the current colour scheme, or null when
     the scheme has nothing worth naming. kind is 'figure', 'comparison' (each panel
     already names its model, so no model legend), or 'screen'. */
  /* Tell the reader about the named domains actually painted by this key's models. Include only
     visible polymer atoms still drawing the domain colour (not a later paint or hide override). */
  function annotatedDomainLegendGroups(kind) {
    const ids = [...new Set(legendEntryIds(kind))];
    const groups = new Map();
    const background = backgroundSpec(); const paper = background.alpha === 0 ? '#ffffff' : background.color;
    for (const id of ids) {
      const entry = entryById(id);
      if (!entry?.model) continue;
      const domain = domainLookup(entry);
      if (!domain.size) continue;
      const paint = paintLookup(entry);
      const hidden = selectionLookup(entry, 'hide');
      const threshold = entry.scores.length ? hideBelow() : 0;
      for (const atom of entry.atoms) {
        const chain = atom.chain || '';
        const record = domain.get(residueTag(atom));
        if (!record || atom.hetflag || (entry.hiddenChains || []).includes(chain) ||
            (threshold && Number(atom.b) < threshold) || hidden?.(atom) || paint?.(atom)) continue;
        const faded = entry.faded || (entry.fadedChains || []).includes(chain);
        const color = String(faded ? mixHex(record.color, paper, 0.72) : record.color).toLowerCase();
        const name = record.name + (faded ? ' (faded)' : '');
        const groupId = JSON.stringify([name, color]);
        if (!groups.has(groupId)) groups.set(groupId, { name, color, ranges: new Map(), several: ids.length > 1 });
        const group = groups.get(groupId);
        const rangeId = JSON.stringify([id, chain]);
        if (!group.ranges.has(rangeId)) group.ranges.set(rangeId, { chain, entry, residues: new Map() });
        const range = group.ranges.get(rangeId);
        range.residues.set(residueCodeTag(atom), [atom.resi, insertionCodeOf(atom)]);
      }
    }
    const values = [...groups.values()];
    const counts = new Map();
    values.forEach(({ name }) => counts.set(name, (counts.get(name) || 0) + 1));
    return values.map(group => counts.get(group.name) > 1 ? { ...group, name: group.name + ' (' + group.color + ')' } : group);
  }

  function annotatedDomainLegendWhere(group) {
    return [...group.ranges.values()].map(({ chain, entry, residues }) => {
      const points = [...residues.values()];
      return (group.several ? displayName(entry) + ' ' : '') + (chain ? chain + ':' : '') +
        compactRange(points.map(point => point[0]), points.map(point => point[1]));
    }).join('; ');
  }

  function defaultLegendItems(kind = 'figure') {
    const mode = root.querySelector('#gpv-color-mode').value;
    /* A key lists what is drawn (FC4-20, FC4-24): residue type names only the classes the shown
       polymers have — no "Nucleotide" on a protein — and amino-acid colouring keys the residues
       present, one entry per colour (RasMol gives Asp and Glu one red). */
    if ((mode === 'restype' || mode === 'amino') && kind !== 'screen') {
      const models = kind === 'comparison' && panelLegendIds ? structures.filter(entry => panelLegendIds.has(entry.id) && entry.model) : figureEntries();
      const residues = models.flatMap(entry => residueRows(entry).flatMap(row => row.residues));
      if (mode === 'restype') {
        const legend = residueLegends.restype(kind); const present = new Set(residues.map(atom => residueColor('restype', atom)));
        const items = legend.items.filter(([color]) => present.has(color));
        return items.length ? { ...legend, items } : legend;
      }
      const groups = new Map();
      residues.forEach(atom => { const letter = residueLetter(atom.resn); const color = residueColor('amino', atom); if (!groups.has(color)) groups.set(color, new Set()); groups.get(color).add(aminoColors[letter] ? letter : 'other'); });
      if (!groups.size) return null;
      return { title: 'Amino acid', items: [...groups.entries()].map(([color, letters]) => [color, [...letters].sort().join(' '), 'Residues ' + [...letters].sort().join(', ')]) };
    }
    if (residueLegends[mode]) return residueLegends[mode](kind);
    /* A ramp, not a set of categories: on screen five swatches say which end is which; a figure's key
       draws the ramp itself, N to C (FC4-24). */
    if (mode === 'spectrum') return kind === 'screen' ? { title: 'Sequence spectrum', items: [[spectrumRampColor(0), 'N', 'N-terminus →'], [spectrumRampColor(0.25), '', ''], [spectrumRampColor(0.5), '', ''], [spectrumRampColor(0.75), '', ''], [spectrumRampColor(1), 'C', 'C-terminus, per chain']] }
      : { title: 'Sequence spectrum', items: [[[0, 0.25, 0.5, 0.75, 1].map(spectrumRampColor), 'N → C', 'N-terminus (blue) to C-terminus (red), per chain', 'ramp']] };
    if (mode === 'data') {
      if (!residueData) return { title: 'Per-residue data', items: [['#d1d5db', 'none', 'No per-residue data loaded — Annotate → Per-residue data']] };
      const stops = dataScales[residueData.scale] || dataScales.viridis;
      const range = dataRange();
      const items = [0, 0.25, 0.5, 0.75, 1].map(t => [gradientColor(stops, t), formatDataValue(range.min + (range.max - range.min) * t)]);
      return { title: residueData.name, items: [...items, ['#d1d5db', 'no value', 'No value']] };
    }
    if (mode === 'annotated') {
      const groups = annotatedDomainLegendGroups(kind);
      if (!groups.length) return kind === 'screen'
        ? { title: 'Regions', items: [['#9ca3af', 'none shown', 'No named regions are visible — Annotate → Domains']] }
        : null;
      return { title: 'Regions', ...legendNamesOrCount(groups, group => [
        group.color, clipText(group.name, 40), group.name + ' · ' + annotatedDomainLegendWhere(group), undefined, undefined, group.name
      ]) };
    }
    if (mode === 'domain') {
      const active = sequenceEntry(); const found = active && active.domains;
      if (!found || !found.domains.length) return { title: 'PAE domains (heuristic)', items: [['#9ca3af', 'none yet', 'No domains found yet — Confidence → Find domains']] };
      return { title: 'PAE domains (heuristic)', items: [...found.domains.slice(0, 12).map(domain => [domainColorFor(domain.id), 'D' + domain.id, 'Domain ' + domain.id + ' · ' + clipText(domainRanges(domain), 36)]), ...(found.unassigned ? [['#9ca3af', 'other', 'Unassigned']] : [])] };
    }
    /* A key for colours that are not on the model would say they are: before an alignment model
       agreement is all grey, and a model without pLDDT is drawn in its own colour. Say why instead —
       on screen only. Printed on a figure, the note would be a key to nothing, and the checklist would
       ask for a legend the colours do not need. */
    if (mode === 'agreement' && !ensembleSpread) return kind === 'screen' ? { title: 'Cα RMSF', items: [['#9ca3af', 'align first', 'Grey until models are aligned — Compare → Align visible']] } : null;
    /* Deviation before an alignment is the same case: every residue grey, and a printed key would read
       the grey as "unmatched". */
    if (mode === 'deviation' && !alignmentResults.length) return kind === 'screen' ? { title: 'Cα deviation', items: [['#9ca3af', 'align first', 'Grey until models are aligned — Compare → Align visible']] } : null;
    /* A key on an export describes the models that export drew (figureEntries); the screen's, the screen. */
    const drawn = kind === 'screen' ? displayedEntries().filter(entry => entry.model) : figureEntries();
    if (mode === 'plddt' && !drawn.some(entry => entry.scores.length)) {
      if (kind !== 'screen') return null;
      const shownNow = drawn;
      const experimental = shownNow.length && shownNow.every(entry => entry.experimentalMethod || entry.collection === 'RCSB PDB');
      return { title: 'pLDDT', items: [['#9ca3af', 'no pLDDT', 'No pLDDT in ' + (shownNow.length === 1 ? displayName(shownNow[0]) : 'the shown models') + (experimental ? ' (experimental)' : '') + ' — drawn in the model colour']] };
    }
    if (mode === 'agreement') return { title: 'Cα RMSF', items: [...agreementBands.map(([, color, label]) => [color, label]), ['#9ca3af', 'single', 'In one model only']] };
    if (mode === 'deviation') return { title: 'Cα deviation', items: [...deviationBands.map(([, color, label]) => [color, label]), ['#9ca3af', 'unmatched']] };
    if (mode === 'fromresidue') return distanceColourLegend();
    if (mode === 'plddt') return { title: 'pLDDT', items: [['#ff7d45', '<50', 'Very low <50'], ['#ffdb13', '50–70', 'Low 50–70'], ['#65cbf3', '70–90', 'Confident 70–90'], ['#0053d6', '≥90', 'Very high ≥90']] };
    const shown = drawn;
    const panelEntries = root.querySelector('#gpv-side-by-side').checked ? comparePanels.map(panel => entryById(panel.entryId)).filter(entry => entry && entry.model) : [];
    if (mode === 'entity') {
      /* Every entity drawn, numbered across the models shown together (08 sharedEntities): one entry per
         entity, saying which chains it is — "Barnase ×3 (A, B, C)" for one model, "α · 1brs A, B, C;
         pred A" when it is in several — so the key, its text starter and the caption name the same
         things in the same colours. */
      const scope = entityScopeEntries(); if (!scope.length) return null;
      const shared = sharedEntities(scope);
      if (!shared.groups.length) return null;
      const several = scope.length > 1;
      const short = several ? distinguishingNames(scope.map(displayName)) : [];
      const where = (group, full) => group.members.map(member => (several ? (full ? displayName(member.entry) : short[scope.indexOf(member.entry)]) + ' ' : '') + member.chains.join(', ')).join('; ');
      /* An entity with the same chains in every model shown (an ensemble, a set of predictions of one
         complex) is one line for all of them — "α ×2 (A, B) · all 20 models" — not twenty. */
      const everywhere = group => several && group.members.length === scope.length && group.members.every(member => member.chains.join() === group.members[0].chains.join());
      /* An assembly with more distinct sequences than the key can name has the same problem as a
         many-chain one, and the same answer: name what fits, count the rest. */
      return { title: 'Entity', ...legendNamesOrCount(shared.groups, group => {
        const color = entityColorFor(group.index);
        /* The seventh element is the key a scene saved before 2.53.0 renamed this entity by ('α ×3'): a
           rename saved then still applies (renamed, below). */
        const legacy = group.letter + ' ×' + group.copies;
        if (everywhere(group)) { const chains = group.members[0].chains; const all = ' · all ' + scope.length + ' models'; return [color, group.label + ' ×' + chains.length + ' (' + clipText(chains.join(', '), 40) + ')' + all, group.label + ' ×' + chains.length + ' · ' + clipText(chains.join(', '), 24) + ' · ' + group.length + group.unit + all, undefined, undefined, undefined, group.letter + ' ×' + chains.length]; }
        /* The sixth element names the models in full for the text starter, a sentence (34a legendKeyText). */
        return several
          ? [color, group.label + ' · ' + clipText(where(group, false), 48), group.label + ' · ' + clipText(where(group, true), 72) + ' · ' + group.length + group.unit, undefined, undefined, group.label + ' · ' + where(group, true), legacy]
          : [color, group.label + ' ×' + group.copies + ' (' + clipText(where(group, false), 40) + ')', group.label + ' ×' + group.copies + ' · ' + clipText(where(group, false), 24) + ' · ' + group.length + group.unit, undefined, undefined, undefined, legacy];
      }) };
    }
    if (mode === 'chain') {
      /* Polymer atoms only. Ligands, ions and water are drawn in element colours whatever the colour
         scheme is, so a chain holding nothing else would be a key to a colour that is nowhere on the
         model — and the Composition panel, which lists the same chains, never listed it either. A
         chain switched off in Composition is not drawn (03), so it has no swatch either. */
      /* A faded chain is drawn as its tint on the paper (03 fadeOptions), so its swatch and colour word
         are that tint, as a faded model's are (FC4-2). A chain faded in one model and solid in another
         is two entries: "A" and "A (faded)". */
      const states = new Map();
      [...shown, ...panelEntries].forEach(entry => { const hidden = entry.hiddenChains || []; const faded = entry.fadedChains || []; entry.atoms.forEach(atom => { const chain = atom.chain || ''; if (atom.hetflag || hidden.includes(chain)) return; if (!states.has(chain)) states.set(chain, new Set()); states.get(chain).add(Boolean(entry.faded) || faded.includes(chain)); }); });
      const chains = [...states.keys()].sort(compareChains);
      if (!chains.length) return null;
      const background = backgroundSpec(); const paper = background.alpha === 0 ? '#ffffff' : background.color;
      const keyed = chains.flatMap(chain => { const seen = states.get(chain); return seen.size === 2 ? [{ chain, faded: false }, { chain, faded: true, both: true }] : [{ chain, faded: seen.has(true) }]; });
      return { title: 'Chain', ...legendNamesOrCount(keyed, item => item.faded ? [mixHex(chainColor(item.chain), paper, 0.72), (item.chain || '—') + (item.both ? ' (faded)' : ''), (item.chain || '—') + ' · faded'] : [chainColor(item.chain), item.chain || '—']) };
    }
    if (mode === 'structure' && kind !== 'comparison') {
      /* Past eight models the key used to vanish — on screen, on every export and from the checklist —
         although models have had twelve distinct colours since 2.52.0 precisely so that nine to twelve
         can be told apart. A long list is named as chains and entities are: what fits, then '+N more'. */
      if (shown.length < 2) return null;
      const names = distinguishingNames(shown.map(displayName));
      /* A faded model is drawn as a tint, so its swatch is that tint — the legend shows what is on the page. */
      const background = backgroundSpec(); const paper = background.alpha === 0 ? '#ffffff' : background.color;
      /* The sixth element is the name a sentence uses (34a legendKeyText): the model's full display name,
         never the cut-down form the drawn key fits in. */
      return { title: 'Model', ...legendNamesOrCount(shown, (entry, index) => [entry.faded ? mixHex(entry.color, paper, 0.72) : entry.color, names[index], displayName(entry) + (entry.faded ? ' · faded' : ''), undefined, undefined, displayName(entry)]) };
    }
    return null;
  }

  function legendWanted(kind = 'figure') {
    return root.querySelector('#gpv-export-legend').checked && legendItems(kind) !== null;
  }

  /* A legend entry's swatch on the page: a square of colour, or a short line of it ('dashed' or
     'solid') for a line drawn on the model. */
  function legendSwatchElement(color, line = null) {
    const swatch = document.createElement('i');
    if (line === 'ramp') { swatch.className = 'gpv-swatch gpv-swatch-ramp'; swatch.style.background = 'linear-gradient(to right, ' + (Array.isArray(color) ? color : [color]).join(', ') + ')'; swatch.style.width = '3em'; swatch.dataset.line = 'ramp'; return swatch; }
    swatch.className = line ? 'gpv-swatch gpv-swatch-line' : 'gpv-swatch';
    if (line) { swatch.style.borderTopColor = color; swatch.style.borderTopStyle = line === 'solid' ? 'solid' : 'dashed'; swatch.dataset.line = line; }
    else swatch.style.background = color;
    return swatch;
  }

  /* A line entry's dash, as fractions of the swatch: dash, gap, dash — two dashes filling the swatch
     width — and its stroke width; the canvas and the SVG both draw from these. */
  function legendLineDash(swatch, line) {
    return { width: Math.max(1.5, swatch / 6), dash: line === 'solid' ? [] : [swatch * 0.35, swatch * 0.3] };
  }

  function renderScreenLegend() {
    /* Every change that redraws the on-screen key — colour scheme, a model's colour, a hidden model,
       a renamed entry — comes through here, so the legend key's button and text follow it (34a). */
    renderLegendKey();
    const host = root.querySelector('#gpv-plddt-legend');
    const legend = legendItems('screen');
    host.hidden = !legend;
    host.replaceChildren();
    if (!legend) return;
    host.setAttribute('aria-label', legend.title + ' colour legend');
    const title = document.createElement('strong'); title.textContent = legend.title; host.append(title);
    legend.items.forEach(([color, short, long, line]) => {
      if (line === 'heading') { const heading = document.createElement('strong'); heading.className = 'gpv-legend-heading'; heading.textContent = short; host.append(heading); return; }
      const item = document.createElement('span');
      item.append(legendSwatchElement(color, line), long || short); host.append(item);
    });
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'btn btn-ghost gpv-legend-edit'; edit.id = 'gpv-legend-edit';
    edit.textContent = figureLabelsCustomised(legend) ? 'Edit labels ·' : 'Edit labels'; edit.title = 'Rename the legend title and entries for figures (Publish → Figure labels)';
    edit.addEventListener('click', openFigureLabels); host.append(edit);
    renderFigureLabels();
  }

  /* The legend is a row — (x, y) is its left edge and centre line — or, when the figure puts it
     down one side, a stack whose (x, y) is its top-left corner. One set of metrics serves the
     canvas and the SVG so a PNG and an SVG of the same figure agree to the pixel: `rows` is the
     whole layout, offsets from (x, y), and both drawers do nothing but walk it.
     `available` is the width the legend has actually been given (Infinity when nothing constrains
     it). A row legend that will not fit wraps onto as many rows as it needs — growing upwards, so
     a bottom legend stays clear of the figure's edge — and a label with no room even on a row of
     its own is cut with an ellipsis. Before 2.42.0 a long legend did neither and simply ran off
     the panel, the last swatch and its word falling outside the figure with no warning. */
  /* The body text of a figure in pixels: the chosen point size at the figure's dpi (12 × the text
     scale — the text scale is defined so that 12 px of screen text is the chosen size), rounded up to
     the hundredth, never down — 33.33 px is 8 pt at 300 dpi and 33 px would be 7.9. One size for the
     legend, the scale bar, panel captions, measurement values and every chart's axis and key text. */
  function figureBodyPx(scale) {
    return Math.ceil(12 * scale * 100 - 1e-6) / 100;
  }
  /* `kind` is a legend kind ('figure', 'comparison', 'screen') or a legend itself ({ title, items }):
     the multi-panel figure key and the charts' keys hand in their own entries and are drawn by the
     same rows. An entry whose fourth element is 'ramp' is a colour ramp — its first element a list of
     colours, drawn as a bar three swatches wide (a sequence spectrum N → C, a PAE or RMSD scale).
     `cut` says a label had to be shortened to fit: the caller reports it rather than ship it silently. */
  function legendMetrics(context, scale, kind, vertical, available = Infinity) {
    const legend = kind && typeof kind === 'object' ? kind : legendItems(kind); if (!legend) return null;
    const swatch = Math.round(14 * scale); const gap = Math.round(6 * scale); const font = figureBodyPx(scale);
    const swatchWidth = item => (item[3] === 'ramp' ? swatch * 3 : item[3] === 'heading' ? 0 : swatch);
    /* From an entry's left edge to its text: its swatch and a gap, or nothing for a heading (2.53.0). */
    const lead = item => (item[3] === 'heading' ? 0 : swatchWidth(item) + gap);
    context.font = '500 ' + font + 'px ' + figureFont();
    let cut = false;
    const fit = (text, room) => { const out = truncateToWidth(context, text, room); if (out !== String(text || '')) cut = true; return out; };
    /* Never truncate below one character plus the ellipsis, however narrow the panel. */
    const roomFor = room => Math.max(font, room);
    const title = fit(legend.title, roomFor(available - gap * 2));
    const titleWidth = context.measureText(title).width;
    if (vertical) {
      const step = Math.round(swatch * 1.7);
      const labels = legend.items.map(item => fit(item[1], roomFor(available - gap * 2 - lead(item))));
      const width = Math.max(titleWidth, ...labels.map((label, index) => lead(legend.items[index]) + context.measureText(label).width)) + gap * 2;
      const rows = [[{ textX: 0, text: title }], ...labels.map((label, index) => [{ color: legend.items[index][0], line: legend.items[index][3] || null, x: 0, swatchWidth: swatchWidth(legend.items[index]), textX: lead(legend.items[index]), text: label }])]
        .map((cells, index) => ({ dy: gap + step * index + step / 2, cells }));
      return { legend, swatch, gap, font, vertical: true, rows, top: 0, boxWidth: width, width, height: step * (legend.items.length + 1) + gap * 2, cut };
    }
    const rowStep = swatch * 2;
    const rows = [{ cells: [{ textX: 0, text: title }] }];
    let cursor = titleWidth + gap * 2; let width = cursor;
    legend.items.forEach(item => {
      const wide = swatchWidth(item); const before = lead(item);
      let label = item[1]; let itemWidth = before + context.measureText(label).width + gap * 2;
      /* Wrap first — a shorter legend in more rows reads better than a shrunken one. A heading (the
         coloured residues, 2.53.0) starts a row of its own, so its entries never read as the scheme's. */
      if (cursor > 0 && (cursor + itemWidth > available || item[3] === 'heading')) { rows.push({ cells: [] }); cursor = 0; }
      if (cursor + itemWidth > available) {
        label = fit(label, roomFor(available - cursor - before - gap * 2));
        itemWidth = before + context.measureText(label).width + gap * 2;
      }
      rows[rows.length - 1].cells.push({ color: item[0], line: item[3] || null, x: cursor, swatchWidth: wide, textX: cursor + before, text: label });
      cursor += itemWidth; width = Math.max(width, cursor);
    });
    /* The last row keeps the centre line the caller asked for; earlier rows stack above it. */
    rows.forEach((row, index) => { row.dy = (index - (rows.length - 1)) * rowStep; });
    return { legend, swatch, gap, font, vertical: false, rows, top: -swatch - (rows.length - 1) * rowStep, boxWidth: width + gap, width, height: rowStep * rows.length, cut };
  }
  /* A ramp swatch as stripes, left to right, so the canvas and the SVG draw the same bar. */
  function legendRampStripes(colors, x, width) {
    const list = Array.isArray(colors) && colors.length ? colors : ['#9ca3af'];
    const steps = Math.max(list.length, 48);
    return Array.from({ length: steps }, (_, index) => {
      const t = steps === 1 ? 0 : index / (steps - 1); const at = t * (list.length - 1); const low = Math.floor(at); const high = Math.min(list.length - 1, low + 1);
      return { x: x + width * index / steps, width: width / steps + 0.5, color: low === high ? list[low] : mixHex(list[low], list[high], at - low) };
    });
  }
  function drawPlddtLegend(context, x, y, scale, palette, kind = 'figure', measureOnly = false, vertical = false, available = Infinity) {
    context.save();
    const metrics = legendMetrics(context, scale, kind, vertical, available);
    if (!metrics) { context.restore(); return 0; }
    if (measureOnly) { context.restore(); return metrics.width; }
    const { swatch, gap } = metrics;
    context.textBaseline = 'middle'; context.textAlign = 'left';
    context.fillStyle = palette.paper; context.globalAlpha = 0.88;
    context.fillRect(x - gap, y + metrics.top, metrics.boxWidth, metrics.height); context.globalAlpha = 1;
    metrics.rows.forEach(row => row.cells.forEach(cell => {
      const rowY = y + row.dy;
      if (cell.color && (cell.line === 'dashed' || cell.line === 'solid')) {
        const stroke = legendLineDash(swatch, cell.line);
        context.save(); context.strokeStyle = cell.color; context.lineWidth = stroke.width; context.lineCap = 'butt'; context.setLineDash(stroke.dash);
        context.beginPath(); context.moveTo(x + cell.x, rowY); context.lineTo(x + cell.x + swatch, rowY); context.stroke(); context.restore();
      } else if (cell.color && cell.line === 'ramp') { legendRampStripes(cell.color, x + cell.x, cell.swatchWidth).forEach(stripe => { context.fillStyle = stripe.color; context.fillRect(stripe.x, rowY - swatch / 2, stripe.width, swatch); }); }
      else if (cell.color) { context.fillStyle = cell.color; context.fillRect(x + cell.x, rowY - swatch / 2, swatch, swatch); }
      context.fillStyle = palette.ink; context.fillText(cell.text, x + cell.textX, rowY);
    }));
    context.restore();
    return metrics.width;
  }

  /* Legend where the figure asks for it, scale bar bottom-right, and never one over the other.
     Used by every PNG and SVG export. Since 2.53.0 the legend is never shrunk: it is printed at the
     figure's text size (figureBodyPx) like every other piece of text, and a legend that does not fit
     wraps onto more rows; a stack down one side too tall for the panel goes along the bottom, where
     it wraps. Before, it shrank to as little as 55 % — 4.8 pt in an "8 pt" figure (FC4-5) — and the
     standalone key, drawn at full size, no longer matched it. */
  const furnitureMeasure = document.createElement('canvas').getContext('2d');
  function legendPlacement() {
    const control = root.querySelector('#gpv-legend-position');
    const value = control ? control.value : 'bottom-left';
    return { value, vertical: value === 'left' || value === 'right', right: /right$/.test(value) || value === 'right', top: value.startsWith('top') };
  }
  /* The legends an export could not fit at its text size, one per panel, read once by the export's
     status line (32 scaleBarMissNote) and kept for the checklist; null outside an export. */
  let legendMisses = null; let lastLegendMiss = null;
  /* A legend that had to cut a label, or that takes more than half the panel's height — it is then a
     block over the molecule rather than a band beside it. */
  function legendCrowded(metrics, height, margin) {
    if (!metrics) return null;
    if (metrics.cut) return 'cut';
    return metrics.height > (height - margin * 2) * 0.5 ? 'tall' : null;
  }
  /* The width the legend is given travels with the layout as legendAvailable, so the canvas and the
     SVG drawer wrap it the same way, and so does the standalone key (34a), which is drawn from the
     same layout so the two match exactly. `fixedText` is kept for callers that still pass it: every
     legend is fixed-size now. `panel` names the panel in a multi-panel figure's status line. */
  function furnitureLayout(width, height, scale, bar, palette, wanted = legendWanted(), fixedText = false, panel = '') {
    const margin = Math.round(24 * scale);
    const place = legendPlacement();
    let available = place.vertical ? Math.max(1, width * 0.45) : width - margin * 2;
    let metrics = null;
    if (wanted) {
      metrics = legendMetrics(furnitureMeasure, scale, 'figure', place.vertical, available);
      /* A stack down one side taller than the panel goes along the bottom instead, where a long list
         wraps into rows. */
      if (metrics && place.vertical && metrics.height > height - margin * 2) {
        place.vertical = false; place.top = false;
        available = width - margin * 2;
        metrics = legendMetrics(furnitureMeasure, scale, 'figure', false, available);
      }
    }
    const crowded = legendCrowded(metrics, height, margin);
    if (crowded && exportRendering()) {
      legendMisses = legendMisses || [];
      if (!legendMisses.some(miss => miss.panel === panel)) legendMisses.push({ panel, crowded });
    }
    const legendScale = scale;
    const legendWidth = metrics ? metrics.width : 0;
    const legendX = place.right ? Math.round(width - margin - legendWidth) : margin;
    /* Wrapped rows stack above the centre line, so a top legend is pushed down by what it grew
       and a bottom one is pushed down far enough to keep its first row inside the panel. */
    const stacked = metrics && !place.vertical ? metrics.height - metrics.swatch * 2 : 0;
    const legendY = place.vertical
      ? Math.round((height - (metrics ? metrics.height : 0)) / 2)
      : place.top ? margin + Math.round(13 * legendScale) + stacked
        : Math.max(height - Math.round(26 * legendScale), metrics ? metrics.swatch + stacked : 0);
    let barLift = 0; let barRect = null;
    if (bar) {
      const barMargin = Math.round(24 * scale); const thickness = Math.max(2, Math.round(3 * scale)); const barFont = figureBodyPx(scale);
      const barLeft = bar.width - barMargin - bar.pixels;
      barRect = { left: barLeft - barMargin / 3, right: barLeft + bar.pixels + barMargin / 3, top: bar.height - barMargin - barFont - thickness - barMargin / 3, bottom: bar.height - barMargin + thickness + barMargin / 6 };
    }
    const legendRect = metrics ? { left: legendX - metrics.gap, right: legendX - metrics.gap + metrics.boxWidth, top: legendY + metrics.top, bottom: legendY + metrics.top + metrics.height } : null;
    if (barRect && legendRect) {
      const meet = legendRect.left < barRect.right && barRect.left < legendRect.right && legendRect.top < barRect.bottom && barRect.top < legendRect.bottom;
      if (meet) barLift = Math.round(barRect.bottom - legendRect.top + 10 * scale);
    }
    if (barRect && barLift) barRect = { ...barRect, top: barRect.top - barLift, bottom: barRect.bottom - barLift };
    /* legendTop and legendHeight: the key's box in the panel, for anything that must keep inside it;
       legendRect and barRect: the boxes print-size label placement keeps every label out of (04). */
    return { legendX, legendY, legendScale, legendAvailable: available, barLift, vertical: place.vertical, position: place.value, legendTop: metrics ? legendY + metrics.top : null, legendHeight: metrics ? metrics.height : 0, legendRect, barRect, crowded, metrics };
  }
  function drawFurniture(context, width, height, scale, bar, palette, wanted = legendWanted(), fixedText = false, panel = '') {
    const layout = furnitureLayout(width, height, scale, bar, palette, wanted, fixedText, panel);
    if (wanted) drawPlddtLegend(context, layout.legendX, layout.legendY, layout.legendScale, palette, 'figure', false, layout.vertical, layout.legendAvailable);
    if (bar) { context.save(); context.translate(0, -layout.barLift); drawScaleBar(context, bar, scale, palette); context.restore(); }
    return layout;
  }
  /* The single-image exports (figure, views ZIP): render at the plan, and if the browser shrank the
     drawing buffer below it, once more at the plan that fits under what it allowed. Returns the plan
     actually rendered, which is what the status line must state. */
  async function renderFittedFigure(plan) {
    try { return { plan, uri: await withLegend(await renderPublicationImage(null, plan, true, true), plan) }; }
    catch (error) {
      if (!error.gpuRetry) throw error;
      const fitted = exportDimensions();
      return { plan: fitted, uri: await withLegend(await renderPublicationImage(null, fitted, true, true), fitted) };
    }
  }
  /* Always onto a canvas of exactly the plan's size, legend or not: 3Dmol hands back its canvas at
     twice the plan (exportPixelRatio), and before 2.52.0 a figure with nothing to add was saved at
     that size — an 85 mm, 300 dpi PNG that printed 170 mm wide. */
  async function withLegend(uri, plan) {
    const bar = scaleBarSpec(exportViewer, plan);
    const { width, height } = plan;
    const imageValue = await loadImage(uri);
    const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d');
    context.drawImage(imageValue, 0, 0, width, height);
    if (legendWanted() || bar) drawFurniture(context, width, height, figureScale(plan), bar, figurePalette(), legendWanted(), true, plan.panel || '');
    return canvas.toDataURL('image/png');
  }


  /* This limits the visual key on exports, not the explanatory caption or on-screen legend. */
  {
    const legendSwitch = root.querySelector('#gpv-export-legend');
    const control = document.createElement('label');
    control.className = 'form-check form-switch';
    control.title = 'Keep only named domains, coloured selections and highlights in exported colour keys. The full key still appears in the viewer.';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = 'gpv-legend-regions-only';
    input.className = 'form-check-input';
    const text = document.createElement('span');
    text.className = 'form-check-label';
    text.textContent = 'Named regions only';
    control.append(input, text);
    const includeControl = document.createElement('label');
    includeControl.className = 'form-check form-switch';
    includeControl.title = 'Include custom region swatches in exported legends. Turning this off keeps all region colours and labels on the structure.';
    const include = document.createElement('input');
    include.type = 'checkbox';
    include.id = 'gpv-legend-include-regions';
    include.className = 'form-check-input';
    include.checked = true;
    const includeText = document.createElement('span');
    includeText.className = 'form-check-label';
    includeText.textContent = 'Include region swatches';
    includeControl.append(include, includeText);
    legendSwitch.closest('label').after(control, includeControl);
    include.addEventListener('change', () => {
      renderFigureLabels();
      renderLegendKey();
      renderPublicationChecks();
      updateStatus(include.checked ? 'Region swatches included in exported legends' : 'Region swatches hidden from exported legends; labels and colours unchanged');
    });
    input.addEventListener('change', () => {
      renderFigureLabels();
      renderLegendKey();
      renderPublicationChecks();
      updateStatus(input.checked ? 'Exported colour keys show named regions only' : 'Exported colour keys show the full legend');
    });
  }
