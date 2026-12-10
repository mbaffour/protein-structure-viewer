  /* ---------- Annotated domains ---------- */

  let domainRecords = [];
  let domainVersion = 0;

  function domainApplies(record, entry) {
    if (record.scope === 'all') return true;
    const owner = entryById(record.entryId);
    if (!owner) return false;
    if (record.scope === 'model') return owner.id === entry.id;
    return owner.collection === entry.collection;
  }

  /* Per-entry lookup from chain|resi to the domain that claims it, rebuilt when the
     records change. Earlier records win where definitions overlap. */
  function domainLookup(entry) {
    if (entry.domainCache && entry.domainCache.version === domainVersion) return entry.domainCache.map;
    const map = new Map();
    domainRecords.filter(record => domainApplies(record, entry)).forEach(record => {
      const chains = record.chain ? [record.chain] : [...new Set(entry.atoms.map(atom => atom.chain || ''))];
      chains.forEach(chain => record.residues.forEach(resi => { const key = chain + '|' + resi; if (!map.has(key)) map.set(key, record); }));
    });
    entry.domainCache = { version: domainVersion, map };
    return map;
  }

  function annotatedColor(entry, atom) {
    const record = domainLookup(entry).get(residueTag(atom));
    return record ? record.color : '#9ca3af';
  }

  function domainRecordRanges(record) {
    return (record.chain ? record.chain + ':' : '') + compactRange(record.residues);
  }

  const scopeNames = { model: 'this model', source: 'same source', all: 'all models' };

  function addDomainRecord(paintAndLabel = false) {
    /* The original button passes a click event; only the explicit shortcut does all three actions. */
    paintAndLabel = paintAndLabel === true;
    const entry = activeEntry();
    if (!entry) { if (paintAndLabel) announce('Show a model first', 'error'); return; }
    const nameField = root.querySelector('#gpv-domain-name');
    const rangeField = root.querySelector('#gpv-domain-range');
    const chainField = root.querySelector('#gpv-domain-chain');
    const name = nameField.value.trim();
    if (!name) { updateStatus('Give the domain a name'); nameField.focus(); return; }
    const unread = unreadableRangePart(rangeField.value);
    if (unread !== null) { updateStatus('Could not read "' + unread + '" — enter a residue range such as 1-75 or 1-75,120-140'); rangeField.focus(); return; }
    const residues = parseResidueRange(rangeField.value);
    if (!residues.length) { updateStatus('Enter a residue range such as 1-75 or 1-75,120-140'); rangeField.focus(); return; }
    const color = root.querySelector('#gpv-domain-colour').value;
    const chain = chainField.value.trim();
    const scope = root.querySelector('#gpv-domain-scope').value;
    let label = null; let covered = 0; let skipped = 0;
    if (paintAndLabel) {
      const cas = entry.atoms.filter(atom => atom.atom === 'CA' && !atom.hetflag);
      if (chain && !cas.some(atom => (atom.chain || '') === chain)) {
        announce('No protein Cα atoms on chain ' + chain + ' in ' + displayName(entry), 'error');
        chainField.focus(); return;
      }
      const wanted = new Set(residues);
      const earlier = domainLookup(entry);
      const selected = cas.filter(atom => (!chain || (atom.chain || '') === chain) && wanted.has(atom.resi));
      const unclaimed = selected.filter(atom => !earlier.has(residueTag(atom)));
      covered = new Set(unclaimed.map(residueTag)).size;
      skipped = new Set(selected.map(residueTag)).size - covered;
      if (!unclaimed.length) {
        announce(selected.length ? 'Earlier domains already colour this range. Edit or remove them first.' : 'No observed Cα atoms in that residue range', 'error');
        rangeField.focus(); return;
      }
      const keys = new Set(labelRecords.map(record => record.key));
      const free = unclaimed.filter(atom => !keys.has(residueKey(entry.id, atom.chain || '', atom.resi, insertionCodeOf(atom))));
      if (!free.length) {
        announce('Every Cα in this range already has a text label. Use Add domain to keep those labels.', 'error');
        return;
      }
      const centre = centroid(unclaimed.map(atom => [atom.x, atom.y, atom.z]));
      const dist = atom => (atom.x - centre[0]) ** 2 + (atom.y - centre[1]) ** 2 + (atom.z - centre[2]) ** 2;
      const anchor = free.reduce((best, atom) => dist(atom) < dist(best) ? atom : best);
      const icode = insertionCodeOf(anchor);
      label = { entryId: entry.id, chain: anchor.chain || '', resi: anchor.resi, icode,
        resn: anchor.resn || 'RES', atom: 'CA', x: anchor.x, y: anchor.y, z: anchor.z,
        key: residueKey(entry.id, anchor.chain || '', anchor.resi, icode), text: name, color, size: 15, kind: 'domain' };
    }
    remember(paintAndLabel ? 'domain colour and label' : 'domain', { colorMode: paintAndLabel });
    domainRecords.push({ id: nextAnnotationId++, entryId: entry.id, name, color, chain, residues, scope });
    domainVersion += 1;
    if (label) {
      labelRecords.push(label);
      root.querySelector('#gpv-color-mode').value = 'annotated';
      renderLabelList();
      savePreferences();
    }
    nameField.value = ''; rangeField.value = '';
    root.querySelector('#gpv-domain-colour').value = domainColorFor(domainRecords.length + 1);
    renderDomainList(); applyStyle();
    updateStatus('Domain "' + name + '" added · applies to ' + scopeNames[scope] +
      (label ? ' · ' + covered + ' observed residue' + (covered === 1 ? '' : 's') + ' coloured and one label placed' +
        (skipped ? ' · ' + skipped + ' already coloured by earlier domains' : '') : ''));
  }

  root.querySelector('#gpv-add-and-label-domain').addEventListener('click', () => addDomainRecord(true));

  function adoptPaeDomains() {
    const entry = activeEntry();
    if (!entry || !entry.domains || !entry.domains.domains.length) { updateStatus('Find PAE domains in the Confidence tab first'); return; }
    remember('adopting PAE domains');
    const scope = root.querySelector('#gpv-domain-scope').value;
    entry.domains.domains.forEach(domain => {
      const byChain = new Map();
      domain.tags.forEach(tag => { const [chain, resi] = tag.split('|'); if (!byChain.has(chain)) byChain.set(chain, []); byChain.get(chain).push(Number(resi)); });
      byChain.forEach((residues, chain) => domainRecords.push({ id: nextAnnotationId++, entryId: entry.id, name: 'Domain ' + domain.id, color: domainColorFor(domain.id), chain, residues: residues.sort((a, b) => a - b), scope }));
    });
    domainVersion += 1;
    renderDomainList(); applyStyle();
    updateStatus(entry.domains.domains.length + ' PAE domain' + (entry.domains.domains.length === 1 ? '' : 's') + ' adopted as named domains · rename or recolour them in the list');
  }

  function renderDomainList() {
    const list = root.querySelector('#gpv-domain-list'); const kept = rememberListFocus(list); list.replaceChildren();
    const active = activeEntry();
    root.querySelector('#gpv-add-domain').disabled = !active;
    root.querySelector('#gpv-domain-adopt').disabled = !(active && active.domains && active.domains.domains.length);
    root.querySelector('#gpv-domain-paint').disabled = !domainRecords.length;
    domainRecords.forEach(record => {
      const owner = entryById(record.entryId);
      const row = document.createElement('div'); row.className = 'gpv-entry'; row.dataset.rowId = String(record.id);
      const copy = document.createElement('span'); copy.className = 'gpv-edit-copy';
      const name = document.createElement('input'); name.className = 'form-control'; name.type = 'text'; name.value = record.name; name.maxLength = 60; name.setAttribute('aria-label', 'Domain name');
      name.addEventListener('change', () => { const value = name.value.trim(); if (!value) { name.value = record.name; return; } remember('domain name'); record.name = value; domainVersion += 1; applyStyle(); updateStatus('Domain renamed'); });
      name.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); name.blur(); } });
      const where = document.createElement('span'); where.className = 'gpv-entry-source text-small';
      where.textContent = domainRecordRanges(record) + ' · ' + (record.chain ? 'chain ' + record.chain : 'all chains') + ' · ' + scopeNames[record.scope] + (owner ? ' (' + displayName(owner) + (record.scope === 'source' && owner.collection ? ' · ' + owner.collection : '') + ')' : '');
      copy.append(name, where);
      const tools = document.createElement('span'); tools.className = 'gpv-edit-tools';
      const color = document.createElement('input'); color.className = 'form-control form-control-color'; color.type = 'color'; color.value = record.color; color.setAttribute('aria-label', 'Domain colour');
      color.addEventListener('input', () => { if (!color.dataset.remembered) { remember('domain colour'); color.dataset.remembered = '1'; } record.color = color.value; domainVersion += 1; applyStyle(); });
      color.addEventListener('change', () => { delete color.dataset.remembered; });
      const scope = document.createElement('select'); scope.className = 'form-select'; scope.setAttribute('aria-label', 'Where the domain applies'); scope.dataset.control = 'scope';
      [['source', 'Same source'], ['model', 'This model'], ['all', 'All models']].forEach(([value, label]) => scope.append(new Option(label, value)));
      scope.value = record.scope;
      scope.addEventListener('change', () => { remember('domain scope'); record.scope = scope.value; domainVersion += 1; renderDomainList(); applyStyle(); });
      const remove = document.createElement('button'); remove.className = 'btn btn-ghost'; remove.type = 'button'; remove.textContent = 'Remove';
      remove.addEventListener('click', () => { remember('domain removal'); domainRecords = domainRecords.filter(item => item !== record); domainVersion += 1; renderDomainList(); applyStyle(); updateStatus('Domain removed'); });
      tools.append(color, scope, remove);
      row.append(copy, tools); list.append(row);
    });
    restoreListFocus(list, kept);
  }

