/* Validation of the viewer's atom-pair distances and residue contacts against values somebody else
   measured on deposited crystal structures — no reference computed by this project.

   node validate-experimental.mjs        (or: npm run validate:experimental)

   1. PDBePISA (Krissinel & Henrick 2007) lists the hydrogen bonds and salt bridges across the
      asymmetric-unit interfaces of 2HHB (human deoxyhaemoglobin) and 1BRS (barnase–barstar), each with
      the two atoms and their distance (fixtures/experimental/pisa-*.json). For every one of them the
      viewer's distance between the same two atoms (__viewerDebug.atomPairDistance — the first
      alternate location where an atom has several) must equal PISA's within 10⁻³ Å, and the residue
      card's contacts list of the first residue at 4.5 Å (__viewerDebug.residueContacts — the
      proximity rule the card, Highlight nearby residues and the count on the card share) must name
      the second residue with a closest heavy-atom distance no longer than PISA's: every bond is under
      4 Å, so every bonded pair is a contact.
   2. The catalytic triad of α-chymotrypsin (5CHA): the His57 NE2 – Ser195 OG and Asp102 OD1 – His57
      ND1 distances published from that entry (fixtures/experimental/published-distances.json) must be
      the viewer's to within 0.01 Å (the published values have two decimals), and the contacts list of
      the first residue must give exactly that atom pair as the closest pair of the two residues.
   3. The polymer composition each paper gives for its asymmetric unit — 2HHB α₂β₂, 1BRS three
      barnase–barstar pairs, 5CHA two three-chain chymotrypsin molecules — must be the viewer's
      Stoichiometry line: the same entities, the same chains in each.

   3. Hydrogen bonds and salt bridges (2.53.0) on the three barnase–barstar complexes of 1BRS (A–D, B–E,
      C–F) against PDBePISA's list for the same interfaces (the same pisa-1brs.json). PISA places
      hydrogens and uses its own cutoffs; the viewer uses heavy atoms only (donor–acceptor ≤ 3.5 Å, both
      heavy-atom angles ≥ 90°; a charged N–O pair ≤ 4.0 Å, one salt bridge per residue pair). So only
      what the definitions guarantee is asserted: every residue pair PISA calls a salt bridge between
      the viewer's charged groups (Lys NZ, Arg NE/NH1/NH2, the N-terminus; Asp, Glu, the C-terminus)
      is a salt bridge here — and, with histidine counted as charged, PISA's His102 bridges too. The
      hydrogen bonds are reported, not asserted: found, folded into a salt bridge (a charged N–O pair of
      a salt-bridged residue pair), longer than 3.5 Å, or missed, with the viewer's extra ones listed.

   5. Metal coordination (2.54.0) against the `metalc` rows of the deposited files' own `_struct_conn`
      (the depositors' curated metal sites): 2HHB's four haem Fe – His NE2, 1CA2's Zn²⁺ – His94/96/119
      and water, 1ATP's two Mn²⁺ – Asn171, Asp184, the ATP phosphates and waters. Every row must be a
      metal line of the viewer, the same two atoms, at the file's distance to 0.01 Å; and the viewer
      must draw no other metal line on those metals (searched with water included, as the rows include
      waters — on screen water is never drawn, so the default search must give exactly the rows that
      are not to water). And haem's pyrrole N, bonded to the iron, make no hydrogen bond (until 2.54.0
      each was called one to the iron's histidine).

   Offline: the viewer is served with the libraries in vendor/ exactly as run.mjs serves it (run
   `npm test`, or `node vendor.mjs`, once). Prints a table and exits non-zero on any failure or console
   error. The fixtures are the wwPDB and PDBePISA files as downloaded (fixtures/experimental/README.md)
   and are never modified. */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, 'fixtures', 'experimental');
if (!existsSync(join(here, 'vendor', '3Dmol-min.js'))) { console.error('vendor/ is missing: run `npm test` or `node vendor.mjs` in tests/ once'); process.exit(2); }

/* ---------- the viewer, served with vendor/ as the suite serves it ---------- */
const work = await mkdtemp(join(tmpdir(), 'psv-experimental-'));
const source = await readFile(join(here, '..', 'index.html'), 'utf8');
const local = source.replace(/<script src="https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/(?:[^"]+\/)?([^"/]+\.js)"[^>]*><\/script>/g, (_, file) => `<script src="vendor/${file}"></script>`);
if (local === source) throw new Error('no CDN script tags were rewritten — check index.html');
await writeFile(join(work, 'index.html'), local);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const roots = [work, here];
const server = createServer((request, response) => {
  const name = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  if (name.includes('..')) { response.writeHead(400).end(); return; }
  const file = roots.map(root => resolve(root, name)).find(candidate => existsSync(candidate));
  if (!file) { response.writeHead(404).end(); return; }
  response.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }); createReadStream(file).pipe(response);
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PSV_CHROMIUM ? { executablePath: process.env.PSV_CHROMIUM } : {}),
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage']
});
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error' && !/favicon|404/.test(message.text())) errors.push(message.text()); });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?debug=1`); await page.waitForTimeout(1500);

const structureFiles = ['2hhb.cif', '1brs.cif', '5cha.cif', '1ca2.cif', '1atp.cif'];
await page.setInputFiles('#gpv-files', structureFiles.map(name => join(fixtures, name)));
for (let i = 0; i < 240; i += 1) {
  await page.waitForTimeout(500);
  if ((await page.locator('#gpv-list .gpv-entry').count()) >= structureFiles.length && await page.locator('#gpv-import-state').isHidden()) break;
}
const entryIds = await page.evaluate(names => {
  const all = window.__viewerDebug.entries();
  return Object.fromEntries(names.map(name => { const stem = name.replace(/\.cif$/, ''); const entry = all.find(item => new RegExp(stem, 'i').test(item.name)); return [stem.toUpperCase(), entry ? entry.id : null]; }));
}, structureFiles);

const rows = []; let failed = 0;
const record = (structure, what, viewer, reference, delta, ok, note = '') => { rows.push({ structure, what, viewer, reference, delta, ok, note }); if (!ok) failed += 1; };
const missingEntry = Object.entries(entryIds).filter(([, id]) => id === null).map(([name]) => name);
if (missingEntry.length) { missingEntry.forEach(name => record(name, 'structure loaded', NaN, NaN, NaN, false, 'not loaded')); }

/* For a list of atom pairs on one model: the viewer's distance between the two named atoms, and the
   contacts list of the first residue at `cutoff`, looked up once per residue. */
const measurePairs = (id, pairs, cutoff) => page.evaluate(([id, pairs, cutoff]) => {
  const d = window.__viewerDebug; const lists = new Map();
  const contactsOf = (chain, resi) => { const key = chain + '|' + resi; if (!lists.has(key)) lists.set(key, d.residueContacts(id, chain, resi, cutoff)); return lists.get(key); };
  return pairs.map(pair => {
    const list = contactsOf(pair.chain_1, pair.resi_1);
    const row = list ? list.find(item => item.chain === pair.chain_2 && item.resi === pair.resi_2) : null;
    return { distance: d.atomPairDistance(id, pair.chain_1, pair.resi_1, pair.atom_1, pair.chain_2, pair.resi_2, pair.atom_2), listed: list !== null, row: row || null };
  });
}, [id, pairs, cutoff]);

/* ---------- 1. PDBePISA hydrogen bonds and salt bridges ---------- */
const pisaDetails = [];
for (const file of ['pisa-2hhb.json', 'pisa-1brs.json']) {
  const pisa = JSON.parse(await readFile(join(fixtures, file), 'utf8'));
  const id = entryIds[pisa.pdb];
  if (!id) continue;
  const seen = await measurePairs(id, pisa.bonds, 4.5);
  let worst = 0; let wrong = 0; let missing = 0; let notContact = 0;
  pisa.bonds.forEach((bond, index) => {
    const got = seen[index];
    const name = bond.resn_1 + bond.resi_1 + ' ' + bond.chain_1 + ':' + bond.atom_1 + ' – ' + bond.resn_2 + bond.resi_2 + ' ' + bond.chain_2 + ':' + bond.atom_2 + ' (' + bond.kind + ')';
    if (!Number.isFinite(got.distance)) { missing += 1; pisaDetails.push(pisa.pdb + ' ' + name + ': an atom was not found'); return; }
    const delta = Math.abs(got.distance - bond.dist); worst = Math.max(worst, delta);
    if (delta > 1e-3) { wrong += 1; pisaDetails.push(pisa.pdb + ' ' + name + ': viewer ' + got.distance.toFixed(4) + ' Å, PISA ' + bond.dist + ' Å'); }
    /* PISA's distance differs from the coordinates' by up to 10⁻³ Å (above), so the closest pair may
       read that much longer than PISA's figure for the same two atoms. */
    if (!got.row || !(got.row.closest <= bond.dist + 1e-3)) { notContact += 1; pisaDetails.push(pisa.pdb + ' ' + name + ': ' + (got.row ? 'listed with closest ' + got.row.closest.toFixed(4) + ' Å, longer than the bond' : 'not in the contacts list of the first residue')); }
  });
  const kinds = pisa.bonds.reduce((count, bond) => ({ ...count, [bond.kind]: (count[bond.kind] || 0) + 1 }), {});
  const what = Object.entries(kinds).map(([kind, count]) => count + ' ' + kind).join(' + ');
  record(pisa.pdb, 'PISA ' + what + ' · atom-pair distance, largest difference (Å)', worst, 0, worst, wrong === 0 && missing === 0, wrong || missing ? wrong + ' beyond 10⁻³ Å, ' + missing + ' atoms not found' : 'all ' + pisa.bonds.length + ' within 10⁻³ Å');
  record(pisa.pdb, 'PISA ' + what + ' · bonded residue pairs listed as contacts at 4.5 Å', pisa.bonds.length - notContact - missing, pisa.bonds.length, notContact === 0 && missing === 0 ? 0 : NaN, notContact === 0 && missing === 0, notContact ? notContact + ' missing or listed longer than the bond' : 'closest atoms never longer than the bond');
}

/* ---------- 2. published catalytic-triad distances ---------- */
const published = JSON.parse(await readFile(join(fixtures, 'published-distances.json'), 'utf8'));
for (const item of published.entries) {
  const id = entryIds[item.pdb];
  if (!id) continue;
  const seen = await measurePairs(id, item.distances, 4.5);
  item.distances.forEach((pair, index) => {
    const got = seen[index];
    const name = pair.resn_1 + pair.resi_1 + ' ' + pair.chain_1 + ':' + pair.atom_1 + ' – ' + pair.resn_2 + pair.resi_2 + ' ' + pair.chain_2 + ':' + pair.atom_2;
    const delta = Number.isFinite(got.distance) ? Math.abs(got.distance - pair.published) : NaN;
    record(item.pdb, name + ' (Å)', got.distance, pair.published, delta, delta <= 0.01, 'published to two decimals');
    const row = got.row;
    const samePair = Boolean(row && row.atomA === pair.atom_1 && row.atomB === pair.atom_2);
    const listed = row ? row.atomA + '–' + row.atomB + ' ' + row.closest.toFixed(3) + ' Å' : 'not listed';
    record(item.pdb, 'contacts of ' + pair.resn_1 + pair.resi_1 + ' · ' + pair.chain_1 + ': closest pair to ' + pair.resn_2 + pair.resi_2 + ' · ' + pair.chain_2, samePair ? 1 : 0, 1, samePair ? 0 : NaN, samePair, listed);
  });
}

/* ---------- 3. hydrogen bonds and salt bridges against PISA (2.53.0) ---------- */
const polarDetails = [];
if (entryIds['1BRS']) {
  const pisa = JSON.parse(await readFile(join(fixtures, 'pisa-1brs.json'), 'utf8'));
  const charged = { cation: { LYS: ['NZ'], ARG: ['NE', 'NH1', 'NH2'] }, anion: { ASP: ['OD1', 'OD2'], GLU: ['OE1', 'OE2'] } };
  const isCharged = (kind, resn, atom) => (charged[kind][resn] || []).includes(atom);
  for (const [chainA, chainB] of [['A', 'D'], ['B', 'E'], ['C', 'F']]) {
    const seen = await page.evaluate(([id, a, b]) => ({ neutral: window.__viewerDebug.polarInteractions(id, a, b, false), charged: window.__viewerDebug.polarInteractions(id, a, b, true) }), [entryIds['1BRS'], chainA, chainB]);
    const pairKey = (c1, r1, c2, r2) => [c1 + r1, c2 + r2].sort().join('~');
    const atomKey = (c1, r1, a1, c2, r2, a2) => [c1 + r1 + ':' + a1, c2 + r2 + ':' + a2].sort().join('~');
    const bonds = pisa.bonds.filter(bond => [bond.chain_1, bond.chain_2].sort().join('') === [chainA, chainB].sort().join(''));
    /* Salt bridges, per residue pair: PISA's between the viewer's charged groups must all be found. */
    const pisaSalts = new Map();
    bonds.filter(bond => bond.kind === 'salt-bridges').forEach(bond => pisaSalts.set(pairKey(bond.chain_1, bond.resi_1, bond.chain_2, bond.resi_2), bond));
    const viewerSalts = rows => new Set(rows.map(row => pairKey(row[0], row[1], row[3], row[4])));
    const ours = viewerSalts(seen.neutral.salt_bridges); const oursCharged = viewerSalts(seen.charged.salt_bridges);
    const guaranteed = [...pisaSalts.entries()].filter(([, bond]) => (isCharged('cation', bond.resn_1, bond.atom_1) && isCharged('anion', bond.resn_2, bond.atom_2)) || (isCharged('cation', bond.resn_2, bond.atom_2) && isCharged('anion', bond.resn_1, bond.atom_1)));
    const missing = guaranteed.filter(([key]) => !ours.has(key)).map(([key]) => key);
    record('1BRS', chainA + '–' + chainB + ' salt bridges: PISA residue pairs between Lys/Arg and Asp/Glu found (histidine neutral)', guaranteed.length - missing.length, guaranteed.length, missing.length ? NaN : 0, !missing.length, missing.length ? 'missing ' + missing.join(', ') : 'viewer ' + ours.size + ' residue pairs, PISA ' + pisaSalts.size + (pisaSalts.size > guaranteed.length ? ' (not between those groups: ' + [...pisaSalts.entries()].filter(([key]) => !guaranteed.some(([other]) => other === key)).map(([key]) => key).join(', ') + ')' : ''));
    const missingCharged = [...pisaSalts.keys()].filter(key => !oursCharged.has(key));
    record('1BRS', chainA + '–' + chainB + ' salt bridges: every PISA residue pair found with histidine charged', pisaSalts.size - missingCharged.length, pisaSalts.size, missingCharged.length ? NaN : 0, !missingCharged.length, missingCharged.length ? 'missing ' + missingCharged.join(', ') : 'viewer ' + oursCharged.size + ' residue pairs');
    /* Hydrogen bonds: reported against PISA, each difference by criterion. */
    const viewerHbonds = new Set(seen.neutral.hbonds.map(row => atomKey(row[0], row[1], row[2], row[3], row[4], row[5])));
    let found = 0; let folded = 0; let longer = 0; const missed = []; const matched = new Set();
    bonds.filter(bond => bond.kind === 'h-bonds').forEach(bond => {
      const key = atomKey(bond.chain_1, bond.resi_1, bond.atom_1, bond.chain_2, bond.resi_2, bond.atom_2);
      const name = bond.resn_1 + bond.resi_1 + ' ' + bond.chain_1 + ':' + bond.atom_1 + ' – ' + bond.resn_2 + bond.resi_2 + ' ' + bond.chain_2 + ':' + bond.atom_2 + ' ' + bond.dist + ' Å';
      if (viewerHbonds.has(key)) { found += 1; matched.add(key); return; }
      if (bond.dist > 3.5) { longer += 1; polarDetails.push('longer than 3.5 Å (not a hydrogen bond here): ' + name); return; }
      if (ours.has(pairKey(bond.chain_1, bond.resi_1, bond.chain_2, bond.resi_2)) && ((isCharged('cation', bond.resn_1, bond.atom_1) && isCharged('anion', bond.resn_2, bond.atom_2)) || (isCharged('cation', bond.resn_2, bond.atom_2) && isCharged('anion', bond.resn_1, bond.atom_1)))) { folded += 1; polarDetails.push('part of a salt bridge here: ' + name); return; }
      missed.push(name);
    });
    const extra = seen.neutral.hbonds.filter(row => !matched.has(atomKey(row[0], row[1], row[2], row[3], row[4], row[5]))).map(row => row[0] + row[1] + ':' + row[2] + ' – ' + row[3] + row[4] + ':' + row[5] + ' ' + row[6].toFixed(3) + ' Å');
    missed.forEach(name => polarDetails.push('PISA hydrogen bond not found (heavy-atom angle under 90°, or roles): ' + name));
    extra.forEach(name => polarDetails.push('viewer hydrogen bond PISA does not list: ' + chainA + '–' + chainB + ' ' + name));
    record('1BRS', chainA + '–' + chainB + ' hydrogen bonds (reported, not asserted): PISA found / in a salt bridge / over 3.5 Å / missed; viewer extra', found, bonds.filter(bond => bond.kind === 'h-bonds').length, NaN, true, found + ' / ' + folded + ' / ' + longer + ' / ' + missed.length + '; extra ' + extra.length + ' · viewer ' + seen.neutral.hbonds.length + ' hydrogen bonds, ' + seen.neutral.salt_bridges.length + ' salt bridges');
  }
}

/* ---------- 5. metal coordination against _struct_conn metalc (2.54.0) ---------- */
/* The rows of one mmCIF category loop, as objects keyed by the tag after the category's dot. Values
   are whitespace-separated, single- or double-quoted where they hold spaces; a value on its own
   ;-delimited lines is read whole. */
const cifLoop = (text, category) => {
  const lines = text.split('\n'); const out = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].trim() !== 'loop_' || !(lines[index + 1] || '').startsWith(category + '.')) continue;
    const tags = []; let at = index + 1;
    while ((lines[at] || '').startsWith(category + '.')) { tags.push(lines[at].trim().slice(category.length + 1)); at += 1; }
    const values = [];
    for (; at < lines.length && !/^(#|loop_|_)/.test(lines[at]); at += 1) {
      if (lines[at].startsWith(';')) { const block = [lines[at].slice(1)]; at += 1; while (at < lines.length && !lines[at].startsWith(';')) { block.push(lines[at]); at += 1; } values.push(block.join(' ').trim()); continue; }
      values.push(...[...lines[at].matchAll(/'([^']*)'|"([^"]*)"|(\S+)/g)].map(match => match[1] ?? match[2] ?? match[3]));
    }
    for (let start = 0; start + tags.length <= values.length; start += tags.length) out.push(Object.fromEntries(tags.map((tag, k) => [tag, values[start + k]])));
    return out;
  }
  return out;
};
const metalElements = new Set(['MG', 'MN', 'FE', 'CO', 'NI', 'CU', 'ZN', 'CA', 'NA', 'K', 'CD', 'HG', 'SR', 'BA', 'LI']);
const metalDetails = [];
for (const pdb of ['2HHB', '1CA2', '1ATP']) {
  const id = entryIds[pdb]; if (!id) continue;
  const text = await readFile(join(fixtures, pdb.toLowerCase() + '.cif'), 'utf8');
  /* Each metalc row as metal and partner: chain|resi|atom, the partner's residue name, the distance. */
  const rows = cifLoop(text, '_struct_conn').filter(row => row.conn_type_id === 'metalc').map(row => {
    const side = n => ({ key: row['ptnr' + n + '_auth_asym_id'] + '|' + row['ptnr' + n + '_auth_seq_id'] + '|' + row['ptnr' + n + '_label_atom_id'], resn: row['ptnr' + n + '_auth_comp_id'], atom: row['ptnr' + n + '_label_atom_id'] });
    const [metal, partner] = metalElements.has(side(1).atom) ? [side(1), side(2)] : [side(2), side(1)];
    return { metal: metal.key, partner: partner.key, water: partner.resn === 'HOH', distance: Number(row.pdbx_dist_value) };
  });
  const seen = await page.evaluate(id => {
    const d = window.__viewerDebug; const entry = d.entries().find(item => item.id === id);
    const chains = [...new Set(entry.atoms.map(atom => atom.chain || ''))];
    const collect = water => { const lines = []; chains.forEach((a, i) => chains.slice(i).forEach(b => lines.push(...d.polarInteractions(id, a, b, false, { water }).metal))); return lines; };
    /* Hydrogen bonds with a haem pyrrole N at either end, over every chain pair. */
    const resn = (chain, resi) => (entry.atoms.find(atom => atom.chain === chain && atom.resi === resi) || {}).resn;
    const pyrrole = (chain, resi, atom) => resn(chain, resi) === 'HEM' && ['NA', 'NB', 'NC', 'ND'].includes(atom);
    const hbonds = []; chains.forEach((a, i) => chains.slice(i).forEach(b => hbonds.push(...d.polarInteractions(id, a, b, false).hbonds)));
    return { withWater: collect(true), plain: collect(false), pyrrole: hbonds.filter(row => pyrrole(row[0], row[1], row[2]) || pyrrole(row[3], row[4], row[5])).length };
  }, id);
  /* A viewer line as metal and partner, whichever end its row put first. */
  const asPair = line => { const a = line[0] + '|' + line[1] + '|' + line[2]; const b = line[3] + '|' + line[4] + '|' + line[5]; return metalElements.has(line[2]) && !metalElements.has(line[5]) ? { metal: a, partner: b, distance: line[6] } : { metal: b, partner: a, distance: line[6] }; };
  const compare = (lines, wanted, label) => {
    const viewer = new Map(lines.map(asPair).map(pair => [pair.metal + ' ~ ' + pair.partner, pair.distance]));
    const metals = new Set(wanted.map(row => row.metal));
    let worst = 0; const missing = []; const wrong = [];
    wanted.forEach(row => {
      const key = row.metal + ' ~ ' + row.partner; const got = viewer.get(key);
      if (got === undefined) { missing.push(key + ' ' + row.distance); return; }
      worst = Math.max(worst, Math.abs(got - row.distance));
      if (Math.abs(got - row.distance) > 0.01) wrong.push(key + ': viewer ' + got.toFixed(3) + ', file ' + row.distance);
    });
    const extra = [...viewer.entries()].filter(([key]) => metals.has(key.split(' ~ ')[0]) && !wanted.some(row => row.metal + ' ~ ' + row.partner === key)).map(([key, distance]) => key + ' ' + distance.toFixed(3));
    const ok = !missing.length && !wrong.length && !extra.length;
    [...missing.map(item => 'missing ' + item), ...wrong, ...extra.map(item => 'not in metalc ' + item)].forEach(item => metalDetails.push(pdb + ' ' + label + ': ' + item));
    record(pdb, 'metalc rows ' + label + ' found as metal coordination, same atoms, largest distance difference (Å)', worst, 0, worst, ok, wanted.length + ' rows · ' + (ok ? 'none missing, none extra on those metals' : missing.length + ' missing, ' + wrong.length + ' beyond 0.01 Å, ' + extra.length + ' extra'));
  };
  compare(seen.withWater, rows, '(water searched)');
  compare(seen.plain, rows.filter(row => !row.water), '(default: water left out)');
  if (pdb === '2HHB') record(pdb, 'hydrogen bonds made by a haem pyrrole N (NA–ND, bonded to the iron)', seen.pyrrole, 0, seen.pyrrole, seen.pyrrole === 0, 'until 2.54.0 twelve of them, to the proximal His NE2');
}

/* ---------- 4. published assembly composition ---------- */
/* The polymer composition of each asymmetric unit as its paper gives it (fixtures/experimental/README.md):
   2HHB α₂β₂ (Fermi et al. 1984), 1BRS three barnase–barstar complexes (Buckle et al. 1994), 5CHA two
   chymotrypsin molecules of three chains each (Blevins & Tulinsky 1985) — against the viewer's
   Stoichiometry line, each structure on a page of its own (the line describes the active model). Copies
   built to different ends (1BRS) must still count as one entity (FA-5, 2.53.0). */
const composition = { '2HHB': [['A', 'C'], ['B', 'D']], '1BRS': [['A', 'B', 'C'], ['D', 'E', 'F']], '5CHA': [['A', 'E'], ['B', 'F'], ['C', 'G']] };
for (const [pdb, wanted] of Object.entries(composition)) {
  const single = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  single.on('pageerror', error => errors.push(error.message));
  try {
    await single.goto(`http://127.0.0.1:${server.address().port}/index.html?debug=1`); await single.waitForTimeout(1500);
    await single.setInputFiles('#gpv-files', join(fixtures, pdb.toLowerCase() + '.cif'));
    await single.waitForFunction(() => window.__viewerDebug.entries().some(entry => entry.model), null, { timeout: 120000 });
    await single.click('[data-gpv-tab="models"]'); await single.waitForTimeout(500);
    const line = ((await single.locator('#gpv-assembly-summary').textContent()) || '').trim();
    const seen = [...line.matchAll(/(\S+) ×(\d+) \(([^)]*?), \d+ (?:aa|nt|residues)\)/g)].map(match => match[3].split(', '));
    const ok = JSON.stringify(seen) === JSON.stringify(wanted);
    record(pdb, 'polymer entities (copies) in the Stoichiometry line', seen.length, wanted.length, ok ? 0 : NaN, ok, (ok ? '' : 'expected ' + wanted.map(chains => chains.length + ' × (' + chains.join(', ') + ')').join(' · ') + '; ') + line.split(' · Cα')[0]);
  } finally { await single.close(); }
}

/* ---------- the table ---------- */
const format = value => Number.isInteger(value) ? String(value) : Number.isFinite(value) ? value.toFixed(4) : '—';
console.log('\n| structure | quantity | viewer | reference | abs. difference | | note |\n|---|---|---:|---:|---:|:--:|---|');
rows.forEach(row => console.log('| ' + row.structure + ' | ' + row.what + ' | ' + format(row.viewer) + ' | ' + format(row.reference) + ' | ' + (Number.isFinite(row.delta) ? row.delta.toExponential(1) : '—') + ' | ' + (row.ok ? '✓' : '✗') + ' | ' + row.note + ' |'));
if (pisaDetails.length) { console.log('\nbonds that failed:'); pisaDetails.forEach(line => console.log('  ' + line)); }
if (metalDetails.length) { console.log('\nmetal coordination against metalc:'); metalDetails.forEach(line => console.log('  ' + line)); }
if (polarDetails.length) { console.log('\nhydrogen bonds and salt bridges against PISA, by criterion:'); polarDetails.forEach(line => console.log('  ' + line)); }
console.log('\nconsole errors: ' + errors.length + (errors.length ? ' :: ' + errors[0].slice(0, 160) : ''));
console.log(failed ? 'FAILED ' + failed + ' check' + (failed === 1 ? '' : 's') : 'all ' + rows.length + ' checks pass');
await browser.close(); server.close();
process.exit(failed || errors.length ? 1 : 0);
