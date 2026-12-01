  /* ---------- What the parsers leave out of a structure's atoms ----------
     Two facts 3Dmol 2.4.2 does not put on the atoms it reads, set here once, as a model is made
     (materializeEntry), so the strip, the card, picking, the contact map and every export read the
     same residues whichever format the file came in.

     1. An mmCIF file's insertion codes. 3Dmol's mmCIF reader never reads
        _atom_site.pdbx_PDB_ins_code, so 100, 100A and 100B came in as three residues all numbered 100
        and every lookup by chain and number merged them — for every .cif, including every structure
        fetched by PDB ID — while its PDB reader fills `icode` from column 27. The code is read here
        from the file's own atom_site loop and set as `icode`, the property the PDB reader fills, so
        one path (insertionCodeOf) serves both formats.

     2. Modified residues written as HETATM. TPO, SEP, PTR, MSE and the like are residues of their
        chain, but they are HETATM records, and 3Dmol's `hetflag` is the record name — so the viewer,
        which reads `hetflag` as "ligand", dropped them from the strip, Composition, the FASTA, the
        contact map and the card, and listed them under Ligands. The rule: a HETATM residue that has a
        backbone (N, Cα and C; or C1′ with P or O3′ for a nucleotide) and is bonded into its chain —
        its C within 1.9 Å of another residue's N, or its N of another's C (O3′–P for a nucleotide),
        the bond length the residue card already calls a peptide bond — is a polymer residue: its
        `hetflag` is cleared and `polymerHetatm` keeps the record type. A name list would miss any
        modification it did not know; the bond test asks the structure. A free amino acid, a
        cap (ACE, NH2: no Cα) or a ligand is not bonded into a chain this way and stays a ligand.
        The neighbour may itself be HETATM, so two phosphothreonines in a row both count. */

  /* The parent of common modified residues (the wwPDB chemical component dictionary's
     mon_nstd_parent_comp_id), for the one-letter code only: membership is the bond test above. */
  const modifiedResidueParents = {
    MSE: 'MET', FME: 'MET', TPO: 'THR', SEP: 'SER', PTR: 'TYR', HYP: 'PRO', MLY: 'LYS', M3L: 'LYS',
    ALY: 'LYS', KCX: 'LYS', LLP: 'LYS', CSO: 'CYS', CSD: 'CYS', CME: 'CYS', OCS: 'CYS', NEP: 'HIS',
    HIC: 'HIS', CGU: 'GLU', PSU: 'U', '5MU': 'U', H2U: 'U', '4SU': 'U', '5MC': 'C', OMC: 'C',
    '1MA': 'A', OMG: 'G', '1MG': 'G', '2MG': 'G', M2G: 'G', '7MG': 'G'
  };

  /* One category of an mmCIF file — `_atom_site`, `_entity_poly`, `_struct_asym` — as columns of
     values, read from the file's text, whether it is written as a `loop_` table or as single
     `_category.item value` rows. `items` names the columns wanted (all when omitted), so a large
     atom_site loop keeps three columns, not twenty. Values keep the file's spelling ('?' and '.' are
     left to the caller). A value may be quoted ('…' or "…", a quote ending it only where whitespace
     follows, so C1' stays one value) or a text field: a line starting with ';' opens it and the next
     line starting with ';' closes it, the lines between joined with newlines. A text field that never
     closes gives null, so nothing is guessed. Returns { loop, columns, count, values, textFields } or null when
     the category is not in the file. The data of a loop end at the next tag, loop_, data_ or save_. A
     line starting with '#' is a comment wherever it stands — the PDB's own files put one between
     categories, and a hand-edited file may put one between loop_ and its tags or among a loop's rows —
     and is skipped: read as the end of the table, it cut the rows after it off. */
  function mmcifCategory(text, category, items = null) {
    if (typeof text !== 'string') return null;
    const name = String(category).toLowerCase();
    const prefix = '_' + name + '.';
    const found = new RegExp('^[ \\t]*_' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.', 'im').exec(text);
    if (!found) return null;
    let at = found.index;
    const readLine = () => {
      if (at >= text.length) return null;
      let end = text.indexOf('\n', at); if (end < 0) end = text.length;
      const line = text.slice(at, end); at = end + 1;
      return line.endsWith('\r') ? line.slice(0, -1) : line;
    };
    /* A loop_ header is the line before the first tag (blank and comment lines aside). */
    const comment = line => line.trim().startsWith('#');
    let back = found.index - 1; let previous = '';
    while (back > 0) {
      const start = text.lastIndexOf('\n', back - 1) + 1;
      previous = text.slice(start, back).trim();
      if (previous && !comment(previous)) break;
      previous = '';
      back = start - 1;
    }
    const loop = /^loop_$/i.test(previous);
    const token = /'(.*?)'(?=\s|$)|"(.*?)"(?=\s|$)|(\S+)/g;
    const tokens = line => { const out = []; token.lastIndex = 0; let match; while ((match = token.exec(line))) out.push({ value: match[1] ?? match[2] ?? match[3], bare: match[3] !== undefined }); return out; };
    /* The rest of a text field whose first line is `line`; null if it never closes. The closing line
       may carry more values after its ';'. */
    const textField = line => {
      const parts = [line.slice(1)];
      for (let next = readLine(); next !== null; next = readLine()) {
        if (next.startsWith(';')) return { value: parts.join('\n'), rest: next.slice(1) };
        parts.push(next);
      }
      return null;
    };
    const columns = []; const values = {}; let textFields = false;
    if (loop) {
      let line;
      while (at < text.length) {
        const mark = at; line = readLine();
        if (comment(line)) continue;
        if (!line.trim().toLowerCase().startsWith(prefix)) { at = mark; break; }
        columns.push(line.trim().split(/\s/)[0].slice(prefix.length).toLowerCase());
      }
      if (!columns.length) return null;
      const wanted = new Map();
      (items ? items.map(item => item.toLowerCase()) : columns).forEach(item => { const place = columns.indexOf(item); if (place >= 0) { wanted.set(place, item); values[item] = []; } });
      let cell = 0;
      const take = value => { const item = wanted.get(cell % columns.length); if (item !== undefined) values[item][Math.floor(cell / columns.length)] = value; cell += 1; };
      while ((line = readLine()) !== null) {
        if (comment(line)) continue;
        if (/^(_|loop_|data_|save_)/i.test(line.trim())) break;
        if (line.startsWith(';')) {
          const field = textField(line); if (!field) return null;
          textFields = true; take(field.value); tokens(field.rest).forEach(item => take(item.value));
          continue;
        }
        tokens(line).forEach(item => take(item.value));
      }
      return { loop: true, columns, count: Math.ceil(cell / columns.length), values, textFields };
    }
    /* Single rows: `_category.item value`, the value on the same line or the next (a text field). */
    const row = {}; let item = null; let done = false;
    for (let line = readLine(); line !== null && !done; line = readLine()) {
      if (line.startsWith(';')) {
        const field = textField(line); if (!field) return null;
        textFields = true;
        if (item !== null) { row[item] = field.value; item = null; }
        line = field.rest;
      } else if (comment(line)) continue;
      else if (/^(loop_|data_|save_)/i.test(line.trim())) break;
      for (const part of tokens(line)) {
        if (part.bare && part.value.startsWith('_')) {
          if (!part.value.toLowerCase().startsWith(prefix)) { done = true; break; }
          item = part.value.slice(prefix.length).toLowerCase(); columns.push(item);
        } else if (item !== null) { row[item] = part.value; item = null; }
      }
    }
    (items ? items.map(entry => entry.toLowerCase()) : columns).forEach(key => { if (key in row) values[key] = [row[key]]; });
    return { loop: false, columns, count: 1, values, textFields };
  }

  /* The insertion code of every row of an mmCIF file's atom_site loop, by row — 3Dmol's mmCIF reader
     numbers its atoms' `serial` by that row (TER rows included, though it skips them) — with each
     row's residue number and atom name to check the pairing against. null when the file has no such
     column or no such loop, so nothing is guessed. */
  function mmcifInsertionCodes(text) {
    if (typeof text !== 'string' || !/^_atom_site\.pdbx_PDB_ins_code\b/im.test(text)) return null;
    const table = mmcifCategory(text, 'atom_site', ['pdbx_pdb_ins_code', 'auth_seq_id', 'label_seq_id', 'auth_atom_id', 'label_atom_id']);
    /* An atom_site row split by a text field is not a file 3Dmol numbers row by row: no codes. */
    if (!table || !table.loop || table.textFields || !table.values.pdbx_pdb_ins_code) return null;
    const { values } = table;
    const codes = values.pdbx_pdb_ins_code.map(value => (value === '?' || value === '.' ? '' : value));
    return { codes, numbers: values.auth_seq_id || values.label_seq_id || [], names: values.auth_atom_id || values.label_atom_id || [] };
  }

  /* Sets `icode` on the atoms of an mmCIF model from the table above. Every atom must line up with
     its row (same residue number, same atom name) or none is changed: a file 3Dmol read some other
     way keeps the merged residues it had rather than codes from the wrong atoms. Cached per text,
     since a model is made again when a hidden one comes back (releaseHiddenModels). */
  function applyMmcifInsertionCodes(entry, atoms) {
    if (!entry.insertionCodes || entry.insertionCodes.text !== entry.text) entry.insertionCodes = { text: entry.text, table: mmcifInsertionCodes(entry.text) };
    const table = entry.insertionCodes.table;
    if (!table || !table.codes.some(Boolean)) return;
    const lined = atoms.every(atom => {
      const row = atom.serial;
      if (!Number.isInteger(row) || table.codes[row] === undefined) return false;
      if (table.numbers[row] !== undefined && Number.parseInt(table.numbers[row], 10) !== Number(atom.resi)) return false;
      return table.names[row] === undefined || table.names[row].replace(/"/g, '') === atom.atom;
    });
    if (!lined) return;
    atoms.forEach(atom => { const value = table.codes[atom.serial]; if (value) atom.icode = value; });
  }

  /* The HETATM atoms of residues bonded into their chain, by the rule at the top of this section. */
  function linkedHetatmAtoms(atoms) {
    const bond = 1.9 * 1.9;
    const keyOf = atom => (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom);
    const groups = new Map();
    atoms.forEach(atom => {
      if (!atom.hetflag || isWater(atom)) return;
      const key = keyOf(atom);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(atom);
    });
    const has = (list, ...names) => names.every(name => list.some(atom => (Array.isArray(name) ? name : [name]).includes(atom.atom)));
    const candidates = [...groups.entries()].filter(([, list]) => has(list, 'N', 'CA', 'C') || has(list, ["C1'", 'C1*'], ['P', "O3'", 'O3*']));
    if (!candidates.length) return [];
    const partners = { C: ['N'], N: ['C'], P: ["O3'", 'O3*'], "O3'": ['P'], 'O3*': ['P'] };
    const ends = new Map();
    atoms.forEach(atom => {
      if (!partners[atom.atom] || isWater(atom)) return;
      const chain = atom.chain || '';
      if (!ends.has(chain)) ends.set(chain, []);
      ends.get(chain).push(atom);
    });
    const linked = [];
    candidates.forEach(([key, list]) => {
      const pool = ends.get(list[0].chain || '') || [];
      const bonded = list.some(atom => partners[atom.atom] && pool.some(other => partners[atom.atom].includes(other.atom) && keyOf(other) !== key && squaredDistance(atom, other) <= bond));
      if (bonded) linked.push(...list);
    });
    return linked;
  }

  /* 3. A chain id used by two chains. 3Dmol names a chain by its id alone, so a PDB with two different
     chains both labelled A (the id written again after its own TER) or an mmCIF with the polymer atoms of
     one author chain id under two polymer label_asym_ids came in as ONE chain A: Composition counted 60
     residues of 105, two residues were numbered 1, and the FASTA record was a chimera of two proteins. The
     second copy is named A_2 (the third A_3 …) on its atoms, here, before anything reads them, so every
     consumer sees two chains; the import says so (chainCopyNotes). A ligand or water written after the
     chain's TER under the same id keeps it: only a stretch with polymer atoms is a copy. Returns
     { rename: Map(key → new id), keyed: 'serial' | 'row', copies: [[id, new id]] } or null. */
  function chainCopies(text, format) {
    if (typeof text !== 'string') return null;
    const rename = new Map(); const copies = [];
    if (format === 'pdb') {
      /* Stretches of one chain id, ended by TER, by another id or by MODEL; a stretch holding an ATOM
         record is a chain, and a chain whose id an earlier chain already had is a copy. */
      const seen = new Map(); let stretch = null; const serials = new Set(); let clash = false;
      const close = () => {
        if (!stretch) return;
        if (stretch.polymer && stretch.backbone.size >= 2) {
          const count = (seen.get(stretch.chain) || 0) + 1; seen.set(stretch.chain, count);
          if (count > 1) { const name = stretch.chain + '_' + count; stretch.serials.forEach(serial => rename.set(serial, name)); copies.push([stretch.chain, name]); }
        }
        stretch = null;
      };
      const lines = /^(ATOM  |HETATM|TER|MODEL|ENDMDL)([^\n]*)/gm; let match;
      while ((match = lines.exec(text))) {
        if (match[1] !== 'ATOM  ' && match[1] !== 'HETATM') { close(); if (match[1] === 'MODEL') seen.clear(); continue; }
        const line = match[0]; const chain = line.charAt(21).trim(); const serial = Number.parseInt(line.slice(6, 11), 10);
        if (stretch && stretch.chain !== chain) close();
        if (!stretch) stretch = { chain, polymer: false, backbone: new Set(), serials: [] };
        if (match[1] === 'ATOM  ') stretch.polymer = true;
        /* A chain has a backbone: a Cα (or a nucleotide's C1′) in two residues at least — a stretch of
           waters or ions written as ATOM, as MD tools write them, each after its own TER, is not one. */
        const atomName = line.slice(12, 16).trim();
        if (atomName === 'CA' || atomName === "C1'" || atomName === 'C1*') stretch.backbone.add(line.slice(17, 27));
        if (Number.isFinite(serial)) { if (serials.has(serial)) clash = true; serials.add(serial); stretch.serials.push(serial); } else clash = true;
      }
      close();
      if (!copies.length) return null;
      /* Serials that repeat (or overflow the column) cannot pick the atoms out: no renaming, but the note. */
      return { rename: clash ? new Map() : rename, keyed: 'serial', copies };
    }
    const loop = mmcifAtomSiteLoop(text);
    if (!loop) return null;
    const auth = loop.columns.indexOf('auth_asym_id'); const label = loop.columns.indexOf('label_asym_id');
    if (auth < 0 || label < 0) return null;
    const entityColumn = loop.columns.indexOf('label_entity_id'); const group = loop.columns.indexOf('group_pdb');
    const poly = mmcifCategory(text, 'entity_poly', ['entity_id', 'pdbx_strand_id']);
    const polymerEntities = poly && poly.values.entity_id ? new Set(poly.values.entity_id) : null;
    /* The file's own tables answer it without reading the atoms when they agree: as many polymer
       label_asym_ids (_struct_asym) as distinct author ids among the polymer strands (_entity_poly) is one
       author id per polymer chain — every file from the PDB, so a large one is not read row by row. */
    if (polymerEntities && poly.values.pdbx_strand_id) {
      const asym = mmcifCategory(text, 'struct_asym', ['id', 'entity_id']);
      const strands = new Set(poly.values.pdbx_strand_id.flatMap(value => String(value).split(',').map(item => item.trim()).filter(item => item && item !== '?' && item !== '.')));
      const polymerAsyms = asym && asym.values.entity_id ? asym.values.entity_id.filter(id => polymerEntities.has(id)).length : -1;
      if (polymerAsyms === strands.size && strands.size > 0) return null;
    }
    const width = loop.columns.length; const atomColumn = loop.columns.indexOf('label_atom_id') >= 0 ? loop.columns.indexOf('label_atom_id') : loop.columns.indexOf('auth_atom_id');
    const seqColumn = loop.columns.indexOf('auth_seq_id') >= 0 ? loop.columns.indexOf('auth_seq_id') : loop.columns.indexOf('label_seq_id');
    const wanted = [auth, label, entityColumn, group, atomColumn, seqColumn];
    /* First pass: which polymer label_asym_ids have a backbone (a Cα or C1′ in two residues at least),
       and in what order each author id meets them. */
    const rowsOf = []; const backbone = new Map(); let at = loop.dataStart;
    while (at < loop.dataEnd) {
      let end = text.indexOf('\n', at); if (end < 0 || end > loop.dataEnd) end = loop.dataEnd;
      const line = text.slice(at, end); at = end + 1;
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      if (line.startsWith(';')) return null;
      const values = cifLineCells(line, wanted);
      if (values.count !== width) return null;
      const [authId, labelId, entityId, record, atomName, seq] = values.cells;
      const polymer = polymerEntities && entityColumn >= 0 ? polymerEntities.has(entityId) : record === 'ATOM';
      rowsOf.push(polymer ? [authId, labelId] : null);
      if (polymer && (atomName === 'CA' || atomName === '"C1\'"' || atomName === "C1'" || atomName === 'C1*')) {
        const key = authId + '\u0000' + labelId; if (!backbone.has(key)) backbone.set(key, new Set()); backbone.get(key).add(seq);
      }
    }
    const labelsOf = new Map();
    rowsOf.forEach((pair, row) => {
      if (!pair) return;
      const [authId, labelId] = pair;
      if ((backbone.get(authId + '\u0000' + labelId) || new Set()).size < 2) return;
      if (!labelsOf.has(authId)) labelsOf.set(authId, []);
      const labels = labelsOf.get(authId);
      let place = labels.indexOf(labelId);
      if (place < 0) { labels.push(labelId); place = labels.length - 1; if (place > 0) copies.push([authId, authId + '_' + (place + 1)]); }
      if (place > 0) rename.set(row, authId + '_' + (place + 1));
    });
    return copies.length ? { rename, keyed: 'row', copies } : null;
  }

  /* The words the import adds for chainCopies' result. */
  function chainCopyNotes(name, found) {
    if (!found || !found.copies.length) return [];
    const byChain = new Map(); found.copies.forEach(([chain, copy]) => { if (!byChain.has(chain)) byChain.set(chain, []); byChain.get(chain).push(copy); });
    const shown = list => (list.length > 4 ? list.slice(0, 3).join(', ') + ' … ' + list[list.length - 1] : list.join(', '));
    const entries = [...byChain.entries()];
    const told = entries.slice(0, 3).map(([chain, list]) => 'chain ' + (chain || '(blank)') + ' appears ' + (list.length === 1 ? 'twice' : list.length + 1 + ' times') + ' — ' + (found.rename.size ? 'the ' + (list.length === 1 ? 'second copy is' : 'later copies are') + ' shown as ' + shown(list) : 'the copies could not be told apart (their atom serials repeat)'));
    return [name + ': ' + told.join('; ') + (entries.length > 3 ? '; and ' + (entries.length - 3) + ' more chain ids' : '')];
  }

  /* Renames the atoms of the later copies, all or none: every atom the table names must carry the id the
     file gave it, or the file was read some other way and nothing is changed. Cached per text. */
  function applyChainCopies(entry, atoms) {
    if (!entry.chainCopies || entry.chainCopies.text !== entry.text) entry.chainCopies = { text: entry.text, found: chainCopies(entry.text, entry.format) };
    const found = entry.chainCopies.found;
    if (!found || !found.rename.size) return;
    const targets = atoms.filter(atom => found.rename.has(atom.serial));
    const lined = targets.length && targets.every(atom => String(found.rename.get(atom.serial)).startsWith((atom.chain || '') + '_'));
    if (!lined) return;
    targets.forEach(atom => { atom.chain = found.rename.get(atom.serial); });
  }

  /* Run on a model's atoms as it is made, before anything reads them. */
  function prepareStructureAtoms(entry, atoms) {
    if (entry.format === 'cif') applyMmcifInsertionCodes(entry, atoms);
    applyChainCopies(entry, atoms);
    linkedHetatmAtoms(atoms).forEach(atom => { atom.hetflag = false; atom.polymerHetatm = true; });
  }

  /* A second copy of a model (an export, a compare panel) is parsed from the same text, so it has
     neither of the above: it takes them, with the coordinates, from the entry's atoms by index. */
  function adoptEntryAtoms(atoms, entry) {
    atoms.forEach((atom, index) => {
      const source = entry.atoms[index]; if (!source) return;
      atom.x = source.x; atom.y = source.y; atom.z = source.z;
      atom.hetflag = source.hetflag;
      /* A later copy of a chain id is A_2 on the entry's atoms (chainCopies). */
      if (source.chain !== undefined) atom.chain = source.chain;
      if (source.icode !== undefined) atom.icode = source.icode;
      if (source.polymerHetatm) atom.polymerHetatm = true;
    });
  }


  /* ---------- A file of several models: an NMR ensemble, MD snapshots ----------
     3Dmol 2.4.2 reads a multi-MODEL PDB as its first model alone (the rest silently dropped) and a
     multi-model mmCIF as ONE model holding every model's atoms on top of each other (1D3Z: ten copies of
     ubiquitin as one chain A of 12 310 atoms) — and every structure fetched by PDB ID is an mmCIF, so a
     fetched NMR entry was the second. Such a file is split here into one text per model, each a complete
     file on its own — the header records or categories (EXPDTA / _exptl, COMPND / _entity, SEQRES …) are
     kept in every piece, so a piece reads as a one-model file to every reader of entry.text (the export and
     panel copies, the insertion codes by atom_site row, the entity table, the experimental method), and a
     piece read again (a session) is never split again. Opened as a collection named after the file, as the
     models of a predictor archive are (31 loadFiles, 40 fetchIdentifier). */
  const ensembleModelLimit = 100;

  /* The atom_site loop of an mmCIF: its columns, where its rows start and end, or null when the file has
     no atom_site loop. Read without tokenising the rows. */
  let atomSiteLoopMemo = { text: null, loop: null };
  function mmcifAtomSiteLoop(text) {
    /* Asked several times of one text at import (the split, the empty check, the chain copies, the
       truncation notes): read once. */
    if (atomSiteLoopMemo.text === text) return atomSiteLoopMemo.loop;
    const loop = readAtomSiteLoop(text);
    atomSiteLoopMemo = { text, loop };
    return loop;
  }
  function readAtomSiteLoop(text) {
    const found = /^[ \t]*_atom_site\./im.exec(text);
    if (!found) return null;
    let back = found.index - 1; let previous = '';
    while (back > 0) {
      const start = text.lastIndexOf('\n', back - 1) + 1;
      previous = text.slice(start, back).trim();
      if (previous && !previous.startsWith('#')) break;
      previous = ''; back = start - 1;
    }
    if (!/^loop_$/i.test(previous)) return null;
    const columns = []; let at = found.index;
    while (at < text.length) {
      let end = text.indexOf('\n', at); if (end < 0) end = text.length;
      const line = text.slice(at, end).trim();
      if (line.startsWith('#')) { at = end + 1; continue; }
      if (!line.toLowerCase().startsWith('_atom_site.')) break;
      columns.push(line.split(/\s/)[0].slice('_atom_site.'.length).toLowerCase());
      at = end + 1;
    }
    /* The loop ends at the next tag, loop_, data_ or save_ at a line start — found with indexOf, which
       crosses 25 MB of atom rows in milliseconds where a multiline expression took a tenth of a second. */
    const ends = ['\n_', '\nloop_', '\ndata_', '\nsave_', '\nLOOP_', '\nDATA_'].map(mark => text.indexOf(mark, Math.max(0, at - 1))).filter(index => index >= 0);
    const dataEnd = ends.length ? Math.min(...ends) + 1 : text.length;
    return { columns, dataStart: Math.min(at, text.length), dataEnd: Math.max(Math.min(at, text.length), dataEnd) };
  }

  const cifRowToken = /'(.*?)'(?=\s|$)|"(.*?)"(?=\s|$)|(\S+)/g;
  function cifLineValues(line) {
    const out = []; cifRowToken.lastIndex = 0; let match;
    while ((match = cifRowToken.exec(line))) out.push(match[1] ?? match[2] ?? match[3]);
    return out;
  }

  /* How many values a data line holds and the one at `column` — by a walk over its characters where the
     line has no quote (nearly every atom_site row), so a 143 000-row ensemble is read in a fraction of
     the time a regular expression per line takes; a quoted line goes through cifLineValues. */
  function cifLineCell(line, column) {
    if (line.indexOf("'") >= 0 || line.indexOf('"') >= 0) { const values = cifLineValues(line); return { count: values.length, value: values[column] }; }
    let count = 0; let value; let start = -1;
    for (let index = 0; index <= line.length; index += 1) {
      const code = index < line.length ? line.charCodeAt(index) : 32;
      const space = code === 32 || code === 9 || code === 13;
      if (!space && start < 0) start = index;
      else if (space && start >= 0) { if (count === column) value = line.slice(start, index); count += 1; start = -1; }
    }
    return { count, value };
  }

  /* The values at several columns of a data line, and how many values it holds. */
  function cifLineCells(line, columns) {
    if (line.indexOf("'") >= 0 || line.indexOf('"') >= 0) { const values = cifLineValues(line); return { count: values.length, cells: columns.map(column => (column >= 0 ? values[column] : undefined)) }; }
    const cells = columns.map(() => undefined); let count = 0; let start = -1;
    for (let index = 0; index <= line.length; index += 1) {
      const code = index < line.length ? line.charCodeAt(index) : 32;
      const space = code === 32 || code === 9 || code === 13;
      if (!space && start < 0) start = index;
      else if (space && start >= 0) { const place = columns.indexOf(count); if (place >= 0) { const value = line.slice(start, index); columns.forEach((column, at) => { if (column === count) cells[at] = value; }); } count += 1; start = -1; }
    }
    return { count, cells };
  }

  /* An mmCIF whose atom_site loop has its columns and no rows: 3Dmol's reader throws its own TypeError
     on it ("Cannot read properties of undefined (reading '0')"), worded by each engine. */
  function mmcifAtomSiteEmpty(text) {
    const loop = mmcifAtomSiteLoop(text);
    if (!loop || !loop.columns.length) return false;
    return mmcifLastDataLine(text, loop) === null;
  }

  /* The last line of a loop's rows that is neither blank nor a comment, or null when it has none. */
  function mmcifLastDataLine(text, loop) {
    let end = loop.dataEnd;
    while (end > loop.dataStart) {
      const start = Math.max(loop.dataStart, text.lastIndexOf('\n', end - 2) + 1);
      const line = text.slice(start, end).replace(/\r?\n$/, '');
      if (line.trim() && !line.trim().startsWith('#')) return line;
      end = start;
    }
    return null;
  }

  /* The models of a PDB file: each MODEL … ENDMDL block (a MODEL with no ENDMDL ends at the next MODEL or
     the end of the file), with the text before the first block (the header) and after the last (CONECT,
     MASTER, END). Blocks without an atom are left out. */
  function pdbModelBlocks(text) {
    const marks = /^(MODEL|ENDMDL)\b[^\n]*(?:\n|$)/gm;
    const blocks = []; let open = null; let match;
    while ((match = marks.exec(text))) {
      if (match[1] === 'MODEL') {
        if (open) { open.end = match.index; blocks.push(open); }
        open = { start: match.index, end: text.length, number: Number.parseInt(match[0].slice(5).trim(), 10) };
      } else if (open) { open.end = match.index + match[0].length; blocks.push(open); open = null; }
    }
    if (open) blocks.push(open);
    if (blocks.length < 2) return null;
    const kept = blocks.filter(block => /^(?:ATOM  |HETATM)/m.test(text.slice(block.start, block.end)));
    if (kept.length < 2) return null;
    return { blocks: kept, header: text.slice(0, blocks[0].start), footer: text.slice(blocks[blocks.length - 1].end) };
  }

  /* The model numbers of an mmCIF's atom_site rows, by row, and where each row starts — or null when the
     file is one model (or none). A quick look at the first and last row first, so a one-model file (every
     structure fetched by PDB ID carries the column) is not read row by row. */
  function mmcifModelRows(text) {
    if (!/^[ \t]*_atom_site\.pdbx_PDB_model_num\b/im.test(text)) return null;
    const loop = mmcifAtomSiteLoop(text);
    if (!loop) return null;
    const column = loop.columns.indexOf('pdbx_pdb_model_num');
    if (column < 0) return null;
    const width = loop.columns.length;
    /* First and last data lines, without splitting the whole region. */
    const firstLine = () => { let at = loop.dataStart; while (at < loop.dataEnd) { let end = text.indexOf('\n', at); if (end < 0 || end > loop.dataEnd) end = loop.dataEnd; const line = text.slice(at, end); if (line.trim() && !line.trim().startsWith('#')) return line; at = end + 1; } return null; };
    const first = firstLine(); const last = mmcifLastDataLine(text, loop);
    if (first === null) return null;
    const firstValues = cifLineValues(first); const lastValues = cifLineValues(last || '');
    if (firstValues.length === width && lastValues.length === width && firstValues[column] === lastValues[column]) return null;
    /* Row by row: one row per line is how every writer lays atom_site out; a row wrapped over lines or a
       text field is not split (the file loads as it always did). */
    const starts = []; const numbers = [];
    let at = loop.dataStart;
    while (at < loop.dataEnd) {
      let end = text.indexOf('\n', at); if (end < 0 || end > loop.dataEnd) end = loop.dataEnd;
      const line = text.slice(at, end);
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        if (line.startsWith(';')) return null;
        const cell = cifLineCell(line, column);
        if (cell.count !== width) return null;
        starts.push(at); numbers.push(cell.value);
      }
      at = end + 1;
    }
    if (new Set(numbers).size < 2) return null;
    return { loop, starts, numbers };
  }

  /* Split a structure file into its models: { total, models: [{ number, text }] } with at most `limit`
     models built (total counts them all), or null for a file of one model. */
  function splitEnsemble(text, format, limit = ensembleModelLimit) {
    if (typeof text !== 'string') return null;
    if (format === 'pdb') {
      if (!/^MODEL /m.test(text)) return null;
      const found = pdbModelBlocks(text);
      if (!found) return null;
      const numbers = found.blocks.map(block => block.number);
      const own = numbers.every(Number.isFinite) && new Set(numbers).size === numbers.length;
      return {
        total: found.blocks.length,
        models: found.blocks.slice(0, limit).map((block, index) => ({ number: own ? block.number : index + 1, text: found.header + text.slice(block.start, block.end) + found.footer }))
      };
    }
    const rows = mmcifModelRows(text);
    if (!rows) return null;
    const { loop, starts, numbers } = rows;
    const order = []; const runs = new Map();
    numbers.forEach((number, row) => {
      if (!runs.has(number)) { runs.set(number, []); order.push(number); }
      const list = runs.get(number); const end = row + 1 < starts.length ? starts[row + 1] : loop.dataEnd;
      const lastRun = list[list.length - 1];
      if (lastRun && lastRun[1] === starts[row]) lastRun[1] = end; else list.push([starts[row], end]);
    });
    const head = text.slice(0, loop.dataStart); const tail = text.slice(loop.dataEnd);
    const own = order.every(number => /^\d+$/.test(number));
    return {
      total: order.length,
      models: order.slice(0, limit).map((number, index) => {
        const runsOf = runs.get(number);
        let body = runsOf.map(([from, to]) => text.slice(from, to)).join('');
        if (!body.endsWith('\n')) body += '\n';
        return { number: own ? Number(number) : index + 1, text: head + body + tail };
      })
    };
  }

  /* How many model numbers an mmCIF's atom table holds when it could not be split by line (a row wrapped
     over lines, or a text field in it): splitEnsemble reads one row per line and leaves such a file whole,
     so it opens as one model holding every model's atoms — said in an import note. Read token by token,
     only for a file whose first and last rows do not already say it is one model. 0 when not known. */
  function mmcifWrappedModelCount(text) {
    if (typeof text !== 'string' || !/^[ \t]*_atom_site\.pdbx_PDB_model_num\b/im.test(text)) return 0;
    const loop = mmcifAtomSiteLoop(text); if (!loop) return 0;
    const column = loop.columns.indexOf('pdbx_pdb_model_num'); const width = loop.columns.length;
    if (column < 0 || !width) return 0;
    /* Whole first and last rows with one model number: one model, as mmcifModelRows reads it. */
    let at = loop.dataStart; let first = null;
    while (at < loop.dataEnd && first === null) { let end = text.indexOf('\n', at); if (end < 0 || end > loop.dataEnd) end = loop.dataEnd; const line = text.slice(at, end); if (line.trim() && !line.trim().startsWith('#')) first = line; at = end + 1; }
    const last = mmcifLastDataLine(text, loop);
    if (first === null) return 0;
    const firstValues = cifLineValues(first); const lastValues = cifLineValues(last || '');
    if (firstValues.length === width && lastValues.length === width && firstValues[column] === lastValues[column]) return 0;
    const lines = text.slice(loop.dataStart, loop.dataEnd).split('\n');
    const values = []; let field = null;
    for (const line of lines) {
      if (field !== null) { if (line.startsWith(';')) { values.push(field); field = null; } else field += line; continue; }
      if (line.startsWith(';')) { field = line.slice(1); continue; }
      const trimmed = line.trim(); if (!trimmed || trimmed.startsWith('#')) continue;
      values.push(...cifLineValues(line));
    }
    const numbers = new Set();
    for (let at = column; at < values.length; at += width) numbers.add(values[at]);
    return numbers.size;
  }

  /* A file that stops inside its atom table: a last row with fewer values than the table has columns (an
     mmCIF), or a last ATOM/HETATM record cut before its coordinates end (a PDB, column 54). And an mmCIF
     whose entity table names a chain the atoms never reach. Read from the text at import, once per file. */
  function truncationNotes(name, text, format, chains = null) {
    if (typeof text !== 'string') return [];
    const notes = [];
    let bodyEnd = text.length; while (bodyEnd > 0 && /\s/.test(text.charAt(bodyEnd - 1))) bodyEnd -= 1;
    if (format === 'pdb') {
      const last = text.slice(text.lastIndexOf('\n', bodyEnd - 1) + 1, bodyEnd);
      if (/^(?:ATOM  |HETATM)/.test(last) && last.length < 54) notes.push(name + ': the file ends inside an atom record — it may be truncated');
      return notes;
    }
    const loop = mmcifAtomSiteLoop(text);
    if (!loop || !loop.columns.length) return notes;
    const last = mmcifLastDataLine(text, loop) || '';
    const cut = last.trim() && !last.trim().startsWith('#') && !last.startsWith(';') && cifLineCells(last, []).count !== loop.columns.length;
    if (cut) notes.push(name + ': the file ends inside its atom table — it may be truncated');
    if (chains && /^[ \t]*_atom_site\.auth_asym_id\b/im.test(text)) {
      const poly = mmcifCategory(text, 'entity_poly', ['pdbx_strand_id']);
      const named = poly && poly.values.pdbx_strand_id ? [...new Set(poly.values.pdbx_strand_id.flatMap(value => String(value).split(',').map(item => item.trim()).filter(item => item && item !== '?' && item !== '.')))] : [];
      const missing = named.filter(chain => !chains.has(chain));
      if (missing.length) notes.push(name + ': the entity table names chain' + (missing.length === 1 ? ' ' : 's ') + clipText(missing.join(', '), 40) + ' but the file has no atoms for ' + (missing.length === 1 ? 'it' : 'them') + (cut || loop.dataEnd >= bodyEnd ? ' — it may be truncated' : ''));
    }
    return notes;
  }

  /* One structure file into the page: one model, or one per model of an ensemble (splitEnsemble) as a
     collection named after the file — "2k39.pdb · model 3" — with every model after the first made only
     when it is shown (lazy, as an archive's models are). Returns { entries, total, notes }: total is the
     number of models in the file (more than entries past ensembleModelLimit), notes what the import says
     (chain ids used twice, a truncated file, models left out). Throws when nothing can be read. */
  function addStructureFile(name, text, format, sourcePath = name, collection = 'Individual files') {
    if (format === 'cif' && mmcifAtomSiteEmpty(text)) throw new Error('No atoms could be read from ' + name);
    const ensemble = splitEnsemble(text, format);
    const entries = [];
    if (!ensemble) entries.push(addStructure(uniqueModelName(name), text, format, sourcePath, collection));
    else ensemble.models.forEach((model, index) => entries.push(addStructure(uniqueModelName(name + ' · model ' + model.number), model.text, format, sourcePath, name, index > 0)));
    if (ensemble) entries.forEach((entry, index) => { entry.ensembleModel = ensemble.models[index].number; });
    const first = entries[0];
    const chains = first.atoms.length ? new Set(first.atoms.map(atom => atom.chain || '')) : null;
    if (!first.chainCopies) first.chainCopies = { text: first.text, found: chainCopies(first.text, format) };
    const notes = [...chainCopyNotes(name, first.chainCopies.found), ...truncationNotes(name, text, format, chains)];
    const total = ensemble ? ensemble.total : 1;
    if (total > entries.length) notes.push(name + ': ' + total + ' models — the first ' + entries.length + ' are read, ' + (total - entries.length) + ' left out');
    if (!ensemble && format === 'cif') { const wrapped = mmcifWrappedModelCount(text); if (wrapped > 1) notes.push(name + ': ' + wrapped + ' model numbers in an atom table whose rows wrap across lines — read as one model holding every model\'s atoms; rewrite it one row per line (or open each model as its own file) to read them apart'); }
    return { entries, total, notes };
  }
  /* A file of several models inside an archive is read as one model (31 loadFiles): its import note. */
  function archiveEnsembleNote(memberName, text, format) {
    let models = 0;
    try { const split = splitEnsemble(text, format, 0); models = split ? split.total : format === 'cif' ? mmcifWrappedModelCount(text) : 0; } catch (error) { models = 0; }
    return models > 1 ? memberName + ': ' + models + ' models in this file — inside an archive it is read as one model (' + (format === 'pdb' ? 'the first' : 'every model\'s atoms together') + '); open the file on its own to read each model' : null;
  }
