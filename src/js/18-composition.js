  /* ---------- Composition ---------- */

  /* What a chain's residues are counted in: nucleotides for an RNA or DNA chain, amino acids for a
     protein one, plain residues for a chain of both. The Composition panel, the entity legend and the
     contact map's chain menu all read it from here, so they say the same thing about the same chain —
     the panel and the legend called a 24-nucleotide chain "24 aa" while the menu called it "24 nt". */
  function residueCountUnit(residues) {
    if (!residues.length) return ' residues';
    if (residues.every(isNucleotide)) return ' nt';
    if (residues.some(isNucleotide)) return residues.length === 1 ? ' residue' : ' residues';
    return ' aa';
  }

  function heteroInventory(entry) {
    const groups = new Map();
    entry.atoms.forEach(atom => {
      if (!atom.hetflag || isWater(atom)) return;
      const name = String(atom.resn || '?').toUpperCase();
      if (!groups.has(name)) groups.set(name, new Set());
      /* Two copies of one ligand at 101 and 101A are two groups, not one. */
      groups.get(name).add((atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom));
    });
    /* The chains each name sits in, third: AlphaFold 3 puts every ligand in a chain of its own (ATP in
       C, the two MG in D and E), and that chain is what Annotate → Selections and Go to take. */
    return [...groups.entries()].map(([name, set]) => [name, set.size, [...new Set([...set].map(key => key.split('|')[0]))].sort(compareChains)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }

  function renderComposition() {
    const entry = activeEntry();
    contactChainOptions(entry);
    renderMsaState();
    const wrap = root.querySelector('#gpv-composition');
    if (!entry || !entry.model) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const body = root.querySelector('#gpv-chain-rows'); body.replaceChildren();
    const hidden = entry.hiddenChains || [];
    /* A model of ligands and ions has no chains to list: say so instead of drawing an empty table. */
    const rows = residueRows(entry);
    body.closest('table').hidden = !rows.length;
    rows.forEach(row => {
      const tr = document.createElement('tr');
      const chainCell = document.createElement('th');
      const swatch = document.createElement('input');
      swatch.type = 'color';
      swatch.className = 'form-control-color gpv-chain-color';
      swatch.value = chainColor(row.chain);
      swatch.setAttribute('aria-label', 'Colour for chain ' + (row.chain || '—'));
      swatch.title = 'Set a custom colour for this chain — used in Chain colour mode everywhere (view, panels, sequence strip, legends, exports). Double-click to reset to the default colour.';
      swatch.addEventListener('input', () => { setChainColor(row.chain, swatch.value); root.querySelector('#gpv-color-mode').value = 'chain'; applyStyle(); });
      swatch.addEventListener('change', () => updateStatus('Chain ' + (row.chain || '—') + ' colour set'));
      swatch.addEventListener('dblclick', event => {
        event.preventDefault();
        resetChainColor(row.chain);
        swatch.value = chainColor(row.chain);
        root.querySelector('#gpv-color-mode').value = 'chain';
        applyStyle();
        updateStatus('Chain ' + (row.chain || '—') + ' colour reset to default');
      });
      chainCell.append(swatch, document.createTextNode(row.chain || '—')); tr.append(chainCell);
      const count = document.createElement('td'); count.className = 'text-end'; count.textContent = String(row.residues.length); tr.append(count);
      const range = document.createElement('td'); range.textContent = row.residues[0].resi + '–' + row.residues[row.residues.length - 1].resi; tr.append(range);
      const confidence = document.createElement('td'); confidence.className = 'text-end';
      confidence.textContent = entry.scores.length ? (mean(row.residues.map(atom => residueConfidence(entry, atom))) || 0).toFixed(1) : '—'; tr.append(confidence);
      const toggleCell = document.createElement('td');
      const toggle = document.createElement('input'); toggle.type = 'checkbox'; toggle.className = 'form-check-input'; toggle.checked = !hidden.includes(row.chain);
      toggle.setAttribute('aria-label', 'Show chain ' + (row.chain || '—'));
      toggle.addEventListener('change', () => {
        entry.hiddenChains = toggle.checked ? (entry.hiddenChains || []).filter(chain => chain !== row.chain) : [...new Set([...(entry.hiddenChains || []), row.chain])];
        applyStyle();
        updateStatus((toggle.checked ? 'Showing' : 'Hiding') + ' chain ' + (row.chain || '—') + ' of ' + displayName(entry));
      });
      const wrapper = document.createElement('label'); wrapper.className = 'form-check form-switch gpv-chain-switch'; wrapper.append(toggle);
      toggleCell.append(wrapper); tr.append(toggleCell);
      const fadeCell = document.createElement('td');
      const fade = document.createElement('input'); fade.type = 'checkbox'; fade.className = 'form-check-input'; fade.checked = (entry.fadedChains || []).includes(row.chain);
      fade.setAttribute('aria-label', 'Fade chain ' + (row.chain || '—'));
      fade.addEventListener('change', () => {
        entry.fadedChains = fade.checked ? [...new Set([...(entry.fadedChains || []), row.chain])] : (entry.fadedChains || []).filter(chain => chain !== row.chain);
        applyStyle();
        updateStatus((fade.checked ? 'Faded' : 'Restored') + ' chain ' + (row.chain || '—') + ' of ' + displayName(entry));
      });
      const fadeWrap = document.createElement('label'); fadeWrap.className = 'form-check form-switch gpv-chain-switch'; fadeWrap.append(fade);
      fadeCell.append(fadeWrap); tr.append(fadeCell);
      body.append(tr);
    });
    const inventory = heteroInventory(entry);
    /* A file of water alone draws nothing (water is never drawn): one line says so, where two said
       "ligands and ions only" and "No ligands or ions" one under the other. */
    const waterOnly = !rows.length && !inventory.length && entry.atoms.length > 0 && entry.atoms.every(isWater);
    root.querySelector('#gpv-hetero-summary').textContent = waterOnly ? '' : inventory.length
      ? 'Ligands and ions: ' + inventory.slice(0, 12).map(([name, count, chains]) => name + (count > 1 ? ' ×' + count : '') + (chains.some(Boolean) ? ' (chain' + (chains.length === 1 ? ' ' : 's ') + clipText(chains.map(chain => chain || '—').join(', '), 24) + ')' : '')).join(', ') + (inventory.length > 12 ? ' and ' + (inventory.length - 12) + ' more' : '')
      : 'No ligands or ions (water is not counted).';
    root.querySelector('#gpv-chains-all').disabled = hidden.length === 0 && !(entry.fadedChains || []).length;
    const groups = entityGroups(entry); const size = assemblyDimensions(entry);
    root.querySelector('#gpv-assembly-summary').textContent = waterOnly ? 'Water only — nothing to draw.' : !rows.length ? 'No polymer chains (ligands and ions only).' : (groups.length ? 'Stoichiometry: ' + groups.map(group => group.label + ' ×' + group.chains.length + ' (' + clipText(group.chains.join(', '), 30) + ', ' + group.length + group.unit + ')').join(' · ') : '')
      + (size ? (groups.length ? ' · ' : '') + 'Cα extent ' + (size.exact ? '' : '≥ ') + (size.extent / 10).toFixed(1) + ' nm · radius of gyration ' + (size.gyration / 10).toFixed(1) + ' nm' : '');
  }


