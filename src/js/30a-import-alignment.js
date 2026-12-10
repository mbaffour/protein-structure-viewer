  /* Import a pairwise 0p result; never send model coordinates anywhere. */
  function makeImportedAlignment(data, reference, target) {
    const cap = 10000;
    const err = message => { throw new Error(message); };
    if (!Array.isArray(data?.path) || data.path.length < 3 || data.path.length > cap ||
        data.aligned !== data.path.length) err('Expected a pairwise 0p JSON result with at least three matched residues.');
    const pairedChain = (side, entry, name) => {
      if (!side || (side.chain != null && typeof side.chain !== 'string') || typeof side.seq !== 'string' ||
          typeof side.pdb !== 'string' || !Array.isArray(side.labels) || !Number.isInteger(side.L) ||
          side.L < 3 || side.L > cap || side.labels.length !== side.L || side.seq.length !== side.L) {
        err('The 0p ' + name + ' is missing its chain, residue labels, sequence, or source coordinates.');
      }
      const coordinates = new Map();
      const sourceChains = new Set();
      for (const line of side.pdb.split(/\r?\n/)) {
        if (!line.startsWith('ATOM  ') || line.slice(12, 16).trim() !== 'CA') continue;
        sourceChains.add(line.slice(21, 22).trim());
        const label = line.slice(22, 26).trim() + line.slice(26, 27).trim();
        if (coordinates.has(label)) err('The 0p ' + name + ' contains ambiguous source Cα labels.');
        const xyz = [30, 38, 46].map(i => Number(line.slice(i, i + 8).trim() || NaN));
        if (xyz.some(v => !Number.isFinite(v))) err('Invalid 0p source coordinates.');
        coordinates.set(label, xyz);
      }
      if (sourceChains.size !== 1) err('Expected one source chain in the 0p ' + name + '.');
      const chain = side.chain ?? [...sourceChains][0];
      const atoms = new Map();
      entry.atoms.forEach((atom, i) => {
        if (atom.atom !== 'CA' || atom.hetflag || (atom.chain || '').trim() !== chain) return;
        const key = String(atom.resi) + insertionCodeOf(atom);
        atoms.set(key, atoms.has(key) ? null : { atom, xyz: entry.originalAtoms[i] || atom });
      });
      const used = new Set();
      const mapped = side.labels.map((label, i) => {
        if (typeof label !== 'string' || !/^-?\d+[A-Za-z]?$/.test(label) || used.has(label)) {
          err('Invalid or ambiguous residue labels in the 0p ' + name + '.');
        }
        used.add(label);
        const local = atoms.get(label);
        const source = coordinates.get(label);
        const residue = local && aminoAcids[local.atom.resn];
        if (!local || !source || !residue || residue !== side.seq[i] ||
            Math.hypot(local.xyz.x - source[0], local.xyz.y - source[1], local.xyz.z - source[2]) > 0.003) {
          err('The 0p ' + name + ' does not match ' + displayName(entry) + ', chain ' +
              (chain || '(blank)') + ', residue ' + label + '. Check the reference, chain, and model.');
        }
        return local.atom;
      });
      if (atoms.size !== mapped.length) err('The 0p ' + name + ' and loaded chain have different Cα coverage.');
      return { atoms: mapped, chain };
    };
    const query = pairedChain(data.query, reference, 'query');
    const hit = pairedChain(data.target, target, 'target');
    const a = query.atoms, b = hit.atoms;
    let lastI = -1, lastJ = -1, same = 0;
    const pairs = data.path.map(pair => {
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isInteger) ||
          pair[0] <= lastI || pair[1] <= lastJ || pair[0] >= a.length || pair[1] >= b.length) {
        err('The 0p residue pairs must be in order, unique, and within both chains.');
      }
      [lastI, lastJ] = pair;
      if (a[lastI].resn === b[lastJ].resn) same++;
      return [a[lastI], b[lastJ]];
    });
    const hasPlane = index => {
      const p = pairs[0][index], q = pairs[1][index];
      const u = [q.x - p.x, q.y - p.y, q.z - p.z];
      return pairs.slice(2).some(pair => {
        const r = pair[index], v = [r.x - p.x, r.y - p.y, r.z - p.z];
        return Math.hypot(u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0]) > 1e-6;
      });
    };
    if (!hasPlane(0) || !hasPlane(1)) err('Matched residues do not define a unique 3D rotation.');
    return {
      pairs, method: '0p pairs → viewer Kabsch', identity: same / pairs.length,
      chainPairs: (query.chain || '(blank)') + '→' + (hit.chain || '(blank)'),
      coverage: [a.length, b.length]
    };
  }

  async function importResidueAlignment(file) {
    if (!file) return;
    const output = root.querySelector('#gpv-import-alignment-state');
    const fail = message => { output.textContent = message; announce(message, 'error'); };
    if (file.size > 5000000) { fail('Use a pairwise 0p JSON file under 5 MB.'); return; }
    const shown = visibleEntries();
    const ref = entryById(Number(root.querySelector('#gpv-reference').value));
    const target = shown.find(entry => entry !== ref);
    if (shown.length !== 2 || !shown.includes(ref)) { fail('Show exactly two models and select the 0p query as reference.'); return; }
    try {
      const raw = await file.text();
      if (visibleEntries().length !== 2 || !visibleEntries().includes(ref) || !visibleEntries().includes(target) ||
          Number(root.querySelector('#gpv-reference').value) !== ref.id) {
        throw new Error('The selected models changed while reading the file. Import it again.');
      }
      if (typeof numeric === 'undefined' || typeof numeric.svd !== 'function') throw new Error('The numeric.js fit library did not load.');
      materializeEntry(ref);
      materializeEntry(target);
      let data;
      try { data = JSON.parse(raw); }
      catch { throw new Error('This file is not valid JSON.'); }
      const pairing = makeImportedAlignment(data, ref, target);
      restoreCoordinates(false);
      ref.deviationSamples = new Map();
      const result = alignEntry(ref, target, null, pairing);
      result.importCoverage = pairing.coverage;
      ref.deviations = new Map([...ref.deviationSamples].map(([tag, list]) => [tag, mean(list)]));
      ensembleSpread = ensembleAgreement(ref, [target]);
      ref.deviationSamples = null;
      alignmentResults = [result];
      renderAlignmentResults();
      applyStyle();
      fitPrimary();
      viewer.render();
      const describe = total => result.count + '/' + total + ' (' + (100 * result.count / total).toFixed(1) + '%)';
      output.dataset.applied = 'true';
      output.textContent = 'Imported 0p pairs: reference ' + describe(result.importCoverage[0]) +
        ', target ' + describe(result.importCoverage[1]) + ' · ' + result.rmsd.toFixed(3) +
        ' Å viewer RMSD. Reimport the JSON after reopening a scene or session.';
      announce('Imported ' + result.count + ' 0p residue pairs · viewer Kabsch RMSD ' + result.rmsd.toFixed(3) + ' Å.');
    } catch (error) { fail(error.message); }
  }

  const importedAlignmentInput = root.querySelector('#gpv-import-alignment-file');
  root.querySelector('#gpv-import-alignment').addEventListener('click', () => importedAlignmentInput.click());
  importedAlignmentInput.addEventListener('change', () => {
    const file = importedAlignmentInput.files[0];
    importedAlignmentInput.value = '';
    void importResidueAlignment(file);
  });
