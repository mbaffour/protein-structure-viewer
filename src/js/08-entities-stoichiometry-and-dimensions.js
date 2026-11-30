  /* ---------- Entities, stoichiometry and dimensions ---------- */

  /* The whole Greek alphabet, then α′ … ω′, α″ … — never "e13". */
  const greekLetters = ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ', 'ι', 'κ', 'λ', 'μ', 'ν', 'ξ', 'ο', 'π', 'ρ', 'σ', 'τ', 'υ', 'φ', 'χ', 'ψ', 'ω'];
  function entityLetter(index) { return greekLetters[index % greekLetters.length] + '′'.repeat(Math.floor(index / greekLetters.length)); }

  /* Past the end of a palette, colours are generated rather than repeated: hues a golden angle apart
     (137.5°), lightness alternating between two levels, each darkened until it keeps 3:1 contrast against
     white (a ribbon on a white page, a swatch in a key) and never one already given out — so entity 13 is
     not α's blue, nor chain 13 chain A's. The Okabe–Ito palette is eight colours chosen to be told apart by
     every reader; it is not stretched with made-up colours: past eight they repeat, and paletteRepeatNote
     says how many share one. */
  const generatedPalette = [];
  function hexContrastOnWhite(hex) {
    const channel = value => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const number = Number.parseInt(hex.slice(1), 16);
    const luminance = 0.2126 * channel((number >> 16) & 255) + 0.7152 * channel((number >> 8) & 255) + 0.0722 * channel(number & 255);
    return 1.05 / (luminance + 0.05);
  }
  function hslHex(hue, saturation, lightness) {
    const s = saturation / 100; const l = lightness / 100;
    const k = n => (n + hue / 30) % 12; const a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
    return '#' + [f(0), f(8), f(4)].map(value => value.toString(16).padStart(2, '0')).join('');
  }
  function generatedColor(index) {
    const taken = new Set([...chainPalette, ...modelPalette, ...palette]);
    while (generatedPalette.length <= index) {
      const n = generatedPalette.length;
      let hue = (n * 137.508 + 17) % 360; let lightness = n % 2 ? 34 : 46; let color = hslHex(hue, 72, lightness);
      while (hexContrastOnWhite(color) < 3 && lightness > 12) { lightness -= 2; color = hslHex(hue, 72, lightness); }
      while (taken.has(color) || generatedPalette.includes(color)) { hue = (hue + 3) % 360; color = hslHex(hue, 72, lightness); }
      generatedPalette.push(color);
    }
    return generatedPalette[index];
  }
  /* A palette's colour at any index: its own while it lasts, generated after. */
  function extendedPaletteColor(base, index) {
    return index < base.length ? base[index] : generatedColor(index - base.length);
  }
  function entityColorFor(index) { return safePaletteOn ? okabeIto[index % okabeIto.length] : extendedPaletteColor(chainPalette, index); }

  /* Which polymer entity each chain belongs to, by the file's own word: an mmCIF file lists its
     polymer entities in _entity_poly, with the author chain ids of every copy in pdbx_strand_id — the
     ids 3Dmol names chains by, as it reads auth_asym_id first. A file whose atoms carry no
     auth_asym_id is named by label_asym_id, which _struct_asym maps to entities instead.
     _atom_site.label_entity_id alone is not trusted: a minimal mmCIF of atom_site alone (the suite's
     synthetic AlphaFold 3 file, its j3Cif builder) can give every chain an entity of its own, identical
     copies included, or every chain the same one.
     Map of chain → entity id, or null when the file says nothing usable. Cached per text. */
  function mmcifChainEntities(entry) {
    if (!entry || entry.format !== 'cif' || typeof entry.text !== 'string') return null;
    if (entry.chainEntities && entry.chainEntities.text === entry.text) return entry.chainEntities.map;
    const text = entry.text; let map = null;
    const poly = mmcifCategory(text, 'entity_poly', ['entity_id', 'pdbx_strand_id']);
    const ids = poly && poly.values.entity_id;
    const usable = value => value !== undefined && value !== '?' && value !== '.' && value !== '';
    if (ids) {
      map = new Map();
      if (/^_atom_site\.auth_asym_id\b/im.test(text)) {
        const strands = poly.values.pdbx_strand_id || [];
        ids.forEach((id, row) => { if (usable(strands[row])) strands[row].split(',').map(chain => chain.trim()).filter(Boolean).forEach(chain => { if (!map.has(chain)) map.set(chain, id); }); });
      } else {
        const asym = mmcifCategory(text, 'struct_asym', ['id', 'entity_id']);
        const polymer = new Set(ids);
        if (asym && asym.values.id && asym.values.entity_id) asym.values.id.forEach((chain, row) => { const id = asym.values.entity_id[row]; if (polymer.has(id) && !map.has(chain)) map.set(chain, id); });
      }
      if (!map.size) map = null;
    }
    entry.chainEntities = { text, map };
    return map;
  }

  /* Without the file's entities, chains are grouped by observed sequence. Two chains are one entity
     when they are the same kind of polymer, the shorter has at least 80 % of the longer's observed
     residues, and either its observed sequence is a contiguous stretch of the longer's — copies of
     one protein whose disordered ends were built to different lengths — or every residue it has
     is the same residue at the same number (and insertion code) in the longer, which also covers a
     copy with a disordered loop left out (barstar D and E of 1BRS, without residues 64–65). Each
     chain is compared with the longest copy of a group (chains are taken longest first), so a copy
     missing its N-terminus and one missing its C-terminus both join the full-length copy; two chains
     that merely share a short motif never meet the 80 %. A point mutant is its wild type's entity: over
     the residue numbers both chains have (at least 80 % of the shorter's), 95 % or more carrying the same
     residue is enough — T4 lysozyme L99A and the wild type, shown together, are one entity, as they were
     before 2.53.0. The file's own entity table still decides within one model (localEntityGroups). */
  function sameEntitySequence(longer, shorter) {
    if (longer.unit !== shorter.unit || shorter.sequence.length < 0.8 * longer.sequence.length) return false;
    if (longer.sequence.includes(shorter.sequence)) return true;
    let common = 0; let same = 0;
    for (const [key, letter] of shorter.numbered) {
      const other = longer.numbered.get(key); if (other === undefined) continue;
      common += 1; if (other === letter) same += 1;
    }
    return common > 0 && common >= 0.8 * shorter.numbered.size && same >= 0.95 * common;
  }

  /* What the file calls each chain's molecule: an mmCIF's _entity.pdbx_description for the chain's entity
     (by the same table mmcifChainEntities reads), a PDB's COMPND MOLECULE: for the chains its CHAIN: lists.
     All-capitals names (the PDB writes BARNASE) are set in sentence case, short words of capitals (DNA,
     III) kept. Map of chain → name; cached per text. */
  function entityNameText(raw) {
    let name = String(raw || '').trim().replace(/^['"]|['"]$/g, '').replace(/\s+/g, ' ');
    if (!name || name === '?' || name === '.') return '';
    if (!/[a-z]/.test(name)) {
      const small = new Set(['OF', 'AND', 'THE', 'IN', 'FOR', 'WITH', 'TO', 'A', 'AN', 'BY', 'ON', 'OR', 'FROM']);
      name = name.split(' ').map((word, index) => {
        if (small.has(word)) return index ? word.toLowerCase() : word.charAt(0) + word.slice(1).toLowerCase();
        if (/\d/.test(word) || (word.replace(/[^A-Z]/g, '').length <= 3 && /^[A-Z]+$/.test(word))) return word;
        const lower = word.toLowerCase();
        return index ? lower : lower.replace(/[a-z]/, letter => letter.toUpperCase());
      }).join(' ');
    }
    return clipText(name, 40);
  }
  function entityNamesByChain(entry) {
    if (!entry || typeof entry.text !== 'string') return new Map();
    if (entry.entityNames && entry.entityNames.text === entry.text) return entry.entityNames.map;
    const map = new Map();
    if (entry.format === 'cif') {
      const chains = mmcifChainEntities(entry);
      const table = chains ? mmcifCategory(entry.text, 'entity', ['id', 'pdbx_description']) : null;
      if (table && table.values.id && table.values.pdbx_description) {
        const byId = new Map(table.values.id.map((id, row) => [id, entityNameText(table.values.pdbx_description[row])]));
        chains.forEach((id, chain) => { const name = byId.get(id); if (name) map.set(chain, name); });
      }
    } else {
      const compnd = (entry.text.match(/^COMPND[^\n]*/gm) || []).map(line => line.slice(10).replace(/\s+$/, '')).join(' ');
      let molecule = '';
      compnd.split(';').forEach(part => {
        const at = part.indexOf(':'); if (at < 0) return;
        const key = part.slice(0, at).trim().toUpperCase(); const value = part.slice(at + 1).trim();
        if (key === 'MOL_ID') molecule = '';
        else if (key === 'MOLECULE') molecule = entityNameText(value);
        else if (key === 'CHAIN' && molecule) value.split(',').map(chain => chain.trim()).filter(Boolean).forEach(chain => { if (!map.has(chain)) map.set(chain, molecule); });
      });
    }
    entry.entityNames = { text: entry.text, map };
    return map;
  }

  /* Polymer chains grouped into entities — by the file's own entity table where an mmCIF file has one
     that names every chain, otherwise by observed sequence (above) — in order of first appearance in the
     file (the chain whose first atom comes first is α, whatever its id sorts as). A group's length is its
     longest observed copy, in the unit Composition and the entity legend print. Two of the file's
     entities whose copies read the same sequence are one group, as they always were here. The groups of
     one model; entityGroups numbers them across the shown models. */
  function localEntityGroups(entry) {
    if (!entry || !entry.model) return [];
    if (entry.entityCache && entry.entityCache.atoms === entry.atoms) return entry.entityCache.groups;
    const firstSeen = new Map(); entry.atoms.forEach((atom, index) => { if (!atom.hetflag && !firstSeen.has(atom.chain || '')) firstSeen.set(atom.chain || '', index); });
    /* `unit` is how the group's length is counted — nt, aa or residues — so every place that prints
       it (Composition, the entity legend) says the same thing about the same chain. */
    const chains = residueRows(entry).map(row => {
      const letters = row.residues.map(atom => residueLetter(atom.resn));
      const numbered = new Map(row.residues.map((atom, index) => [atom.resi + '|' + insertionCodeOf(atom), letters[index]]));
      return { chain: row.chain, order: firstSeen.has(row.chain) ? firstSeen.get(row.chain) : Infinity, sequence: letters.join(''), numbered, length: row.residues.length, unit: residueCountUnit(row.residues) };
    });
    const fileEntities = mmcifChainEntities(entry);
    const fromFile = Boolean(fileEntities) && chains.length > 0 && chains.every(item => fileEntities.has(item.chain));
    const sets = [];
    if (fromFile) {
      const byId = new Map();
      const tables = [];
      chains.forEach(item => { const id = fileEntities.get(item.chain); if (!byId.has(id)) { byId.set(id, []); tables.push(byId.get(id)); } byId.get(id).push(item); });
      /* One group for entities whose copies read the same sequence, as sequence grouping gives — and
         through any chain of such links (union–find): entity 1 {A}, 2 {B, C} and 3 {D} with B reading as
         A and D as C are one group, though D reads nothing like A. A single pass compared each entity
         only with the group as it stood and left D apart. */
      const parent = tables.map((_, index) => index);
      const find = index => { while (parent[index] !== index) { parent[index] = parent[parent[index]]; index = parent[index]; } return index; };
      for (let i = 0; i < tables.length; i += 1) for (let j = i + 1; j < tables.length; j += 1) {
        if (tables[j].some(b => tables[i].some(a => a.unit === b.unit && a.sequence === b.sequence))) parent[find(j)] = find(i);
      }
      const merged = new Map();
      tables.forEach((set, index) => { const top = find(index); if (!merged.has(top)) { merged.set(top, []); sets.push(merged.get(top)); } merged.get(top).push(...set); });
    } else {
      [...chains].sort((a, b) => b.sequence.length - a.sequence.length || a.order - b.order).forEach(item => {
        const home = sets.find(set => sameEntitySequence(set[0], item));
        if (home) home.push(item); else sets.push([item]);
      });
    }
    const names = entityNamesByChain(entry);
    const groups = sets
      .map(set => set.sort((a, b) => a.order - b.order))
      .sort((a, b) => a[0].order - b[0].order)
      .map((set, index) => {
        const longest = set.reduce((best, item) => (item.length > best.length ? item : best), set[0]);
        const named = set.find(item => names.get(item.chain));
        return { chains: set.map(item => item.chain), length: longest.length, unit: longest.unit, localIndex: index, source: fromFile ? 'file' : 'sequence', name: named ? names.get(named.chain) : '', representative: longest };
      });
    entry.entityCache = { atoms: entry.atoms, groups };
    return groups;
  }

  /* The models whose entities are numbered together: those a figure is drawing while one renders, else
     the shown ones and the synchronized panels' — the models one image or one screen puts side by side. */
  function entityScopeEntries() {
    const base = exportShown ? structures.filter(entry => exportShown.has(entry.id)) : displayedEntries();
    const panels = root.querySelector('#gpv-side-by-side').checked ? comparePanels.map(panel => entryById(panel.entryId)) : [];
    return [...new Set([...base, ...panels])].filter(entry => entry && entry.model);
  }

  /* Entities across models (FB4-19): a group of one model and a group of another are one entity when
     their longest copies are one by the same rule chains of one file are (sameEntitySequence) — barnase in
     1BRS and in a prediction of it — and then share its letter, its colour and one line of the key; two
     different proteins never share one, and two groups of one model are never joined here. Numbered in the
     order the models stand on the page, then of first appearance. An entity named by any of its models'
     files takes that name, and the name is its label where no other entity shown has the same name (5CHA's
     three chymotrypsin chains keep α, β, γ). Returns { groups: [{ index, letter, name, label, unit, length,
     members: [{ entry, chains, length }] }], byEntry: Map(entry → [global index by local index]) }. */
  let entityShareMemo = null;
  function sharedEntities(entries) {
    const list = [...new Set(entries)].filter(entry => entry && entry.model);
    if (entityShareMemo && entityShareMemo.entries.length === list.length && entityShareMemo.entries.every((entry, index) => entry === list[index] && entityShareMemo.atoms[index] === entry.atoms && entityShareMemo.texts[index] === entry.text)) return entityShareMemo.result;
    const groups = []; const byEntry = new Map();
    list.forEach(entry => {
      const indexes = [];
      localEntityGroups(entry).forEach(group => {
        const rep = group.representative;
        const home = groups.find(global => !global.members.some(member => member.entry === entry) && global.unit === group.unit && (global.representative.sequence.length >= rep.sequence.length ? sameEntitySequence(global.representative, rep) : sameEntitySequence(rep, global.representative)));
        if (home) {
          home.members.push({ entry, chains: group.chains, length: group.length });
          if (group.length > home.length) { home.length = group.length; home.representative = rep; }
          if (!home.name && group.name) home.name = group.name;
          indexes.push(home.index);
        } else {
          const index = groups.length;
          groups.push({ index, letter: entityLetter(index), name: group.name, unit: group.unit, length: group.length, representative: rep, members: [{ entry, chains: group.chains, length: group.length }] });
          indexes.push(index);
        }
      });
      byEntry.set(entry, indexes);
    });
    const nameCount = new Map(); groups.forEach(group => { if (group.name) nameCount.set(group.name, (nameCount.get(group.name) || 0) + 1); });
    groups.forEach(group => { group.label = group.name && nameCount.get(group.name) === 1 ? group.name : group.letter; group.copies = group.members.reduce((sum, member) => sum + member.chains.length, 0); });
    /* Chain → entity index per model, ready for the colour functions (the strip asks per residue). */
    const chainIndexes = new Map(list.map(entry => { const map = new Map(); localEntityGroups(entry).forEach((group, local) => group.chains.forEach(chain => map.set(chain, byEntry.get(entry)[local]))); return [entry, map]; }));
    const result = { groups, byEntry, chainIndexes };
    entityShareMemo = { entries: list, atoms: list.map(entry => entry.atoms), texts: list.map(entry => entry.text), result };
    return result;
  }

  /* One model's entity groups, numbered, lettered and named across the models shown with it. */
  function entityGroups(entry) {
    if (!entry || !entry.model) return [];
    const scope = entityScopeEntries();
    const shared = sharedEntities(scope.includes(entry) ? scope : [...scope, entry]);
    const indexes = shared.byEntry.get(entry) || [];
    return localEntityGroups(entry).map((group, local) => {
      const global = shared.groups[indexes[local]];
      return { chains: group.chains, length: group.length, unit: group.unit, index: global.index, letter: global.letter, name: global.name, label: global.label, source: group.source };
    });
  }

  /* Chain → entity index for one model, read once per restyle (the colour function runs per atom). */
  function entityChainIndexes(entry) {
    if (!entry || !entry.model) return new Map();
    const scope = entityScopeEntries();
    return sharedEntities(scope.includes(entry) ? scope : [...scope, entry]).chainIndexes.get(entry) || new Map();
  }
  function entityColorAt(indexes, atom) {
    const index = indexes.get(atom.chain || '');
    return index === undefined ? '#9ca3af' : entityColorFor(index);
  }
  function entityColor(entry, atom) {
    return entityColorAt(entityChainIndexes(entry), atom);
  }

  /* With Okabe–Ito on, its eight colours repeat past eight entities or chains: how many of those shown
     share a colour with another, in words for the status line and the checklist ('' when none do). */
  function paletteRepeatNote() {
    if (!safePaletteOn) return '';
    const mode = root.querySelector('#gpv-color-mode').value;
    let colours = []; let noun = '';
    if (mode === 'entity') { colours = sharedEntities(entityScopeEntries()).groups.map(group => entityColorFor(group.index)); noun = 'entities'; }
    else if (mode === 'chain') {
      const chains = [...new Set(entityScopeEntries().flatMap(entry => entry.atoms.filter(atom => !atom.hetflag && !(entry.hiddenChains || []).includes(atom.chain || '')).map(atom => atom.chain || '')))];
      colours = chains.map(chainColor); noun = 'chains';
    } else return '';
    const count = new Map(); colours.forEach(color => count.set(color, (count.get(color) || 0) + 1));
    const sharing = colours.filter(color => count.get(color) > 1).length;
    return sharing ? sharing + ' of ' + colours.length + ' ' + noun + ' share a colour — the Okabe–Ito palette has eight' : '';
  }

  /* Maximum Cα–Cα distance and radius of gyration of the Cα atoms, in Å. */
  function assemblyDimensions(entry) {
    const cas = entry.atoms.filter(atom => atom.atom === 'CA' && !atom.hetflag);
    if (cas.length < 2) return null;
    const centre = { x: mean(cas.map(a => a.x)), y: mean(cas.map(a => a.y)), z: mean(cas.map(a => a.z)) };
    const gyration = Math.sqrt(mean(cas.map(a => squaredDistance(a, centre))));
    /* The exact maximum Cα–Cα distance up to 6 000 residues (18 million pairs, under a
       second). Beyond that a two-pass estimate — farthest from the centre, then farthest
       from that point — which is a lower bound and is reported as one (exact: false). */
    let extent = 0; let exact = true;
    if (cas.length <= 6000) {
      const xs = Float64Array.from(cas, a => a.x); const ys = Float64Array.from(cas, a => a.y); const zs = Float64Array.from(cas, a => a.z);
      for (let i = 0; i < xs.length; i += 1) for (let j = i + 1; j < xs.length; j += 1) {
        const d = (xs[i] - xs[j]) ** 2 + (ys[i] - ys[j]) ** 2 + (zs[i] - zs[j]) ** 2; if (d > extent) extent = d;
      }
    } else {
      exact = false;
      let far = cas[0]; cas.forEach(a => { if (squaredDistance(a, centre) > squaredDistance(far, centre)) far = a; });
      cas.forEach(a => { extent = Math.max(extent, squaredDistance(a, far)); });
    }
    return { extent: Math.sqrt(extent), gyration, exact, residues: cas.length };
  }

