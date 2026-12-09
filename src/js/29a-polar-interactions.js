  /* ---------- Polar interactions: hydrogen bonds and salt bridges (2.53.0), metal coordination (2.54.0) ----------
     Metal coordination and how a ligand's N and O take their part are set out where they are worked
     out (polarMetalCutoffs, polarLigandRole).
     The chemistry only — tables, roles and the search — with no page and no records, so the
     Interfaces table (29), the residue card (04c), the debug hook and a test harness all ask the same
     functions. Heavy atoms only: most structures and every prediction carry no hydrogens, so the
     angles are heavy-atom proxies (the definitions are stated in USAGE, VALIDATION.md and the
     methods text, and tests/reference.py implements them again in Biopython).

     Hydrogen bond: a donor N or O and an acceptor N or O in different residues, not covalently
     bonded to each other, donor–acceptor ≤ 3.5 Å, and both angles antecedent–donor···acceptor and
     donor···acceptor–antecedent ≥ 90° for every antecedent (a heavy atom covalently bonded to the
     atom); an atom with no antecedent skips its test.
     Salt bridge: a cationic N within 4.0 Å of an anionic O, in different residues; one per residue
     pair, reported at its shortest N–O distance. A salt-bridged residue pair is not also listed as
     hydrogen bonds between its charged atoms (an N–O pair whose N is cationic and whose O is
     anionic); hydrogen bonds between its other atoms still are. A chain's N-terminal N is a cation
     and its C-terminal O and OXT anions unless the end is capped (bonded to another residue); a
     nucleotide's free 3′ or 5′ hydroxyl donates as well as accepts, and every free phosphate O
     (OP1, OP2, a 5′ phosphate's OP3) is an anion. So is every phosphate O of a phosphorylated amino
     acid — TPO, SEP, PTR, by atom name (polarPhosphoSide) — and, in a ligand, an O bonded to one
     heavy atom only, a P: ATP's O1A–O3G, not its bridging O3A or O3B; and a ligand carboxylate's two O
     (polarLigandRole).
     Two atoms closer than 2.2 Å (polarMinimumDistance) are neither: no hydrogen bond or salt bridge is
     that short, and such a pair is a clash or a missing ion between them (an AlphaFold 3 ATP O2B
     1.95 Å from an Asp OD2, two O that the model's second Mg, 2.4 and 2.8 Å from them, holds together).

     Covalent bonds are read from geometry, as the residue card's peptide-bond tag is (04c
     contactBond): two heavy atoms of one residue within 1.9 Å, or the backbone link between two
     residues of one chain — C–N (peptide) or O3′–P (phosphodiester) within 1.9 Å. 3Dmol's own
     `bonds` are not used: they are its guess from element radii, and an independent implementation
     could not reproduce them. A residue is its chain, number and insertion code; where a crystal
     structure gives an atom alternate locations the first in the file is used, as everywhere else in
     the viewer (debugAtomPairDistance). */

  const polarHbondCutoff = 3.5;
  const polarSaltCutoff = 4.0;
  const polarBondLength = 1.9;
  /* Closer than this, two N or O atoms are no hydrogen bond or salt bridge (the shortest real ones,
     a short strong O–H···O, are about 2.4 Å). Applied before either test, so a clash is not taken as a
     residue pair's shortest salt bridge either. */
  const polarMinimumDistance = 2.2;
  /* More drawn at once than this and the values go: the lines alone say where they are. The type
     colours and names are polarTypeColor and polarTypeName (29), functions so that the legend and the
     measurement drawing, which can run before this part has, may ask for them at any time. */
  const polarValueLimit = 40;

  /* Donor (D), acceptor (A) or both (B), by atom name, for the residues whose chemistry is known.
     Backbone N, O and OXT are added in polarRole for every amino acid (PRO's N is no donor). */
  const polarAminoSide = {
    SER: { OG: 'B' }, THR: { OG1: 'B' }, TYR: { OH: 'B' },
    ASN: { OD1: 'A', ND2: 'D' }, GLN: { OE1: 'A', NE2: 'D' },
    HIS: { ND1: 'B', NE2: 'B' }, TRP: { NE1: 'D' }, LYS: { NZ: 'D' },
    ARG: { NE: 'D', NH1: 'D', NH2: 'D' }, ASP: { OD1: 'A', OD2: 'A' }, GLU: { OE1: 'A', OE2: 'A' },
    ALA: {}, CYS: {}, GLY: {}, ILE: {}, LEU: {}, MET: {}, PHE: {}, PRO: {}, VAL: {}
  };
  const polarBases = {
    A: { N1: 'A', N3: 'A', N6: 'D', N7: 'A' },
    G: { O6: 'A', N1: 'D', N2: 'D', N3: 'A', N7: 'A' },
    C: { O2: 'A', N3: 'A', N4: 'D' },
    U: { O2: 'A', N3: 'D', O4: 'A' },
    T: { O2: 'A', N3: 'D', O4: 'A' }
  };
  const polarNucleotideBase = { A: 'A', G: 'G', C: 'C', U: 'U', T: 'T', DA: 'A', DG: 'G', DC: 'C', DT: 'T', DU: 'U' };
  /* Sugar and phosphate, by the remediated names; the older O1P/O2P/O3P are the same atoms. O3′ and
     O5′ are the ester oxygens of a phosphodiester, acceptors only — except at a free end, where they
     are hydroxyls that donate as well (polarRole): a 3′ end's O3′ (no P of the next residue bonded to
     it) and a 5′ end's O5′ (its residue has no P). */
  const polarNucleotideBackbone = { "O2'": 'B', "O3'": 'A', "O4'": 'A', "O5'": 'A', OP1: 'A', OP2: 'A', OP3: 'A', O1P: 'A', O2P: 'A', O3P: 'A' };
  /* Phosphorylated amino acids, by atom name: the ester O accepts, the three phosphate O are anions
     (acceptors), so a pThr–Arg pair is a salt bridge. The older OP1/OP2/OP3 names are the same atoms.
     Backbone N, O and OXT as for any amino acid (polarRole). */
  const polarPhosphateOxygens = { O1P: 'A', O2P: 'A', O3P: 'A', OP1: 'A', OP2: 'A', OP3: 'A' };
  const polarPhosphoSide = { TPO: { OG1: 'A', ...polarPhosphateOxygens }, SEP: { OG: 'A', ...polarPhosphateOxygens }, PTR: { OH: 'A', ...polarPhosphateOxygens } };
  const polarCations = { LYS: ['NZ'], ARG: ['NE', 'NH1', 'NH2'] };
  const polarHistidineCations = ['ND1', 'NE2'];
  const polarAnions = { ASP: ['OD1', 'OD2'], GLU: ['OE1', 'OE2'] };
  /* Every free phosphate oxygen, a 5′-terminal phosphate's OP3 among them. */
  const polarPhosphateAnions = ['OP1', 'OP2', 'OP3', 'O1P', 'O2P', 'O3P'];

  /* ---------- Metal coordination (2.54.0) ----------
     A metal atom and an N, O or S of another residue within that metal's coordination distance. The
     cutoffs are the viewer's own: about 0.5 Å above the usual metal–donor bond lengths in protein
     metal sites, so a predicted or lower-resolution site is still found but the next shell is not.
     Those lengths are roughly 2.0–2.2 Å for Mg, Mn, Fe, Co, Ni, Cu and Zn to O or His N (2.2–2.4 Å to
     Cys S), 2.4 Å for Ca and Na and 2.8 Å for K to O, as surveyed by Harding (2006) Acta Cryst. D62,
     678–682 (whose tables were not re-read for this; VALIDATION.md checks the cutoffs against the
     depositors' own metal sites instead); Cd, Hg, Sr, Ba and Li are set the same way from their usual
     bond lengths (Cd–O 2.3, Hg–S 2.4, Sr–O 2.6, Ba–O 2.8, Li–O 2.0 Å). Mg at 2.6 Å and Mn at 2.7 Å leave out
     the second-shell phosphate O an ATP's metal sits beside without binding (1ATP Mn–O3B 3.0 Å). Any
     other metal counts when it is an ion on its own (a residue of one heavy atom: W, Pt, Au …), at
     polarMetalOtherCutoff. A metal inside a larger ligand (haem's Fe) counts as well, but not with the
     atoms of its own residue: haem's Fe–NA…ND are the ligand's own bonds. Below polarMetalMinimum a
     pair is a clash, not a bond; real metal–ligand bonds start at about 1.8 Å (1ATP Mn–water 1.85 Å),
     and an AlphaFold 3 Mg placed 1.6 Å from an ATP O is still drawn — the line shows where the model
     put it. Water is a partner only where the search includes water (never on screen: the viewer
     does not draw water). */
  const polarMetalCutoffs = { MG: 2.6, MN: 2.7, FE: 2.7, CO: 2.7, NI: 2.7, CU: 2.7, ZN: 2.7, CA: 3.0, NA: 3.0, K: 3.2, CD: 2.9, HG: 3.0, SR: 3.1, BA: 3.3, LI: 2.5 };
  const polarMetalOtherCutoff = 3.0;
  const polarMetalMinimum = 1.5;
  /* The elements that are not metals: a one-atom residue of any other element (W, PT, AU …) is a metal ion. */
  const polarNonMetals = new Set(['H', 'D', 'HE', 'B', 'C', 'N', 'O', 'F', 'NE', 'SI', 'P', 'S', 'CL', 'AR', 'AS', 'SE', 'BR', 'KR', 'TE', 'I', 'XE', 'X']);
  const polarMetalPartners = new Set(['N', 'O', 'S']);

  /* An atom's name with the older '*' for a prime written as one, so O2* and O2′ are the same atom. */
  function polarAtomName(atom) {
    return String(atom.atom || '').replace(/\*/g, "'");
  }

  function polarResidueKey(atom) {
    return (atom.chain || '') + '|' + atom.resi + '|' + insertionCodeOf(atom);
  }

  /* The atoms the search works on: heavy atoms, water left out unless asked for, and one copy of each
     atom of a residue — the first, where alternate locations repeat a name. */
  function polarAtomsOf(atoms, options = {}) {
    const seen = new Set();
    return atoms.filter(atom => {
      const element = atomElement(atom);
      if (element === 'H' || element === 'D') return false;
      if (!options.water && isWater(atom)) return false;
      const key = polarResidueKey(atom) + '|' + polarAtomName(atom);
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  }

  /* What a role needs to know beyond the atom: every atom of the model (the antecedents of an atom
     at the edge of a chosen set are outside it), the termini and the options. Built once per model.
     An amino acid is a polymer residue (not hetflag — a modified residue bonded into its chain has
     had hetflag cleared, 03b) with N, CA and C; a chain's first such residue's N is its N-terminus,
     its last such residue's O and OXT its C-terminus. These are the first and last residues in the
     file: where a crystal structure leaves a disordered end out, the residue taken for a terminus is
     not the real one (USAGE says so). A capped end is not charged: an N bonded to another residue (an
     acetyl or formyl cap's C) is no N-terminus, and a C bonded to another residue's N (an amide cap,
     NH2) makes no C-terminus — otherwise a neutral amide N or carbonyl O makes salt bridges.
     The context's atoms are its own copies (`own`), kept once so a search need not rebuild them.
     Its grid is binned where the atoms were when it was built: whatever moves a model's atoms in
     place (Align visible, Restore coordinates) forgets it (polarForget). */
  function polarContext(atoms, options = {}) {
    const all = polarAtomsOf(atoms, options);
    const residues = new Map();
    all.forEach(atom => {
      const key = polarResidueKey(atom);
      if (!residues.has(key)) residues.set(key, []);
      residues.get(key).push(atom);
    });
    const firstOfChain = new Map(); const lastOfChain = new Map();
    residues.forEach((list, key) => {
      const names = new Set(list.map(polarAtomName));
      if (list[0].hetflag || !names.has('N') || !names.has('CA') || !names.has('C')) return;
      const chain = list[0].chain || '';
      if (!firstOfChain.has(chain)) firstOfChain.set(chain, key);
      lastOfChain.set(chain, key);
    });
    const context = { all, own: new Set(all), residues, grid: spatialGrid(all, 2), nTermini: new Set(), cTermini: new Set(), histidineCharged: Boolean(options.histidineCharged), water: Boolean(options.water), antecedentCache: new Map(), roleCache: new Map(), metalCache: new Map() };
    const named = (key, name) => residues.get(key).find(atom => polarAtomName(atom) === name);
    const linkedOut = atom => Boolean(atom) && polarAntecedents(atom, context).some(other => polarResidueKey(other) !== polarResidueKey(atom));
    firstOfChain.forEach(key => { const n = named(key, 'N'); if (n && !linkedOut(n)) context.nTermini.add(n); });
    lastOfChain.forEach(key => {
      if (linkedOut(named(key, 'C'))) return;
      residues.get(key).forEach(atom => { if (['O', 'OXT'].includes(polarAtomName(atom))) context.cTermini.add(atom); });
    });
    return context;
  }

  /* A model's cached context, forgotten: its atoms moved in place (Align visible, Restore
     coordinates) or were let go (03 releaseHiddenModels). The next search builds a new one. */
  function polarForget(entry) {
    if (entry) entry.polarCache = null;
    /* The context a record's type is checked against (29 polarRecordHolds) is binned the same way. */
    polarRecordHolds.cache = null;
  }

  /* An N or O atom's part: { donor, acceptor, cation, anion, byElement }, or null when it takes none
     (any other element, PRO's N, a nucleotide's glycosidic N). A modified residue bonded into its
     chain (hetflag cleared, 03b) whose chemistry is not in the tables takes every N and O as both
     donor and acceptor, as in 2.53.0. A ligand (a HETATM residue: HEM, ATP, AlphaFold 3's LIG_B) takes
     its part from its bonding (polarLigandRole). Either way byElement says the part was not read from
     the name tables. */
  function polarRole(atom, context) {
    if (context.roleCache.has(atom)) return context.roleCache.get(atom);
    const element = atomElement(atom);
    let made = null;
    if (element === 'N' || element === 'O') {
      const name = polarAtomName(atom); const resn = String(atom.resn || '').toUpperCase();
      const role = code => ({ donor: code === 'D' || code === 'B', acceptor: code === 'A' || code === 'B', cation: false, anion: false, byElement: false });
      if (isWater(atom)) made = element === 'O' ? role('B') : null;
      else if (!atom.hetflag && polarAminoSide[resn]) {
        const side = polarAminoSide[resn];
        if (name === 'N') made = resn === 'PRO' ? null : role('D');
        else if (name === 'O' || name === 'OXT') made = role('A');
        else if (side[name]) made = role(side[name]);
        if (made) {
          made.cation = Boolean(polarCations[resn] && polarCations[resn].includes(name)) || (resn === 'HIS' && context.histidineCharged && polarHistidineCations.includes(name));
          made.anion = Boolean(polarAnions[resn] && polarAnions[resn].includes(name));
        }
      } else if (polarPhosphoSide[resn]) {
        /* A phosphorylated residue, bonded into its chain or not. */
        const side = polarPhosphoSide[resn];
        if (name === 'N') made = role('D');
        else if (name === 'O' || name === 'OXT') made = role('A');
        else if (side[name]) { made = role(side[name]); made.anion = Boolean(polarPhosphateOxygens[name]); }
      } else if (!atom.hetflag && polarNucleotideBase[resn]) {
        let code = polarNucleotideBackbone[name] || polarBases[polarNucleotideBase[resn]][name];
        /* A free end's hydroxyl: O3′ with no next residue's P bonded to it, O5′ of a residue with no P. */
        if (name === "O3'" && !polarAntecedents(atom, context).some(other => polarAtomName(other) === 'P' && polarResidueKey(other) !== polarResidueKey(atom))) code = 'B';
        if (name === "O5'" && !(context.residues.get(polarResidueKey(atom)) || []).some(other => polarAtomName(other) === 'P')) code = 'B';
        if (code) { made = role(code); made.anion = polarPhosphateAnions.includes(name); }
      } else if (!atom.hetflag) {
        /* A modified residue bonded into its chain: by element, both ways. A phosphate's O bonded to
           nothing but its P is an anion: a free phosphate O. */
        const bonded = element === 'O' ? polarAntecedents(atom, context) : [];
        made = { donor: true, acceptor: true, cation: false, anion: bonded.length === 1 && atomElement(bonded[0]) === 'P', byElement: true };
      } else made = polarLigandRole(atom, element, context);
      /* The chain's ends, whatever the residue: its N-terminal N is a donor and a cation (PRO's too),
         its C-terminal O and OXT acceptors and anions. */
      if (context.nTermini.has(atom)) { made = made || role('D'); made.donor = true; made.cation = true; }
      if (context.cTermini.has(atom)) { made = made || role('A'); made.acceptor = true; made.anion = true; }
    }
    context.roleCache.set(atom, made);
    return made;
  }

  /* The heavy atoms covalently bonded to an atom, by the geometric rule at the top of this part. */
  function polarAntecedents(atom, context) {
    if (context.antecedentCache.has(atom)) return context.antecedentCache.get(atom);
    const limit = polarBondLength * polarBondLength;
    const key = polarResidueKey(atom); const name = polarAtomName(atom);
    const partner = name === 'N' ? 'C' : name === 'C' ? 'N' : name === "O3'" ? 'P' : name === 'P' ? "O3'" : null;
    const found = [];
    context.grid.near(atom).forEach(index => {
      const other = context.all[index];
      if (other === atom || squaredDistance(atom, other) > limit) return;
      if (polarResidueKey(other) === key) { found.push(other); return; }
      if (partner && polarAtomName(other) === partner && (other.chain || '') === (atom.chain || '')) found.push(other);
    });
    context.antecedentCache.set(atom, found);
    return found;
  }

  /* A ligand's N or O, its part from the heavy atoms bonded to it (polarAntecedents) and their bond
     lengths — no hydrogens are read, so where hydrogens decide it the rule says so. Until 2.54.0 every
     ligand N and O was taken as donor and acceptor both, and two acceptors were called a hydrogen bond:
     haem's pyrrole N to the iron's histidine (2HHB), an ATP phosphate O to an Asp carboxylate O
     (AlphaFold 3 Aurora A). The rules, in order:
     - an N or O within its metal's coordination distance of a metal of its own residue gives its lone
       pair to the metal and carries no H: no part (haem's NA–ND, bonded to its Fe at 2.0 Å, beyond the
       1.9 Å bond rule). A metal ion of another residue does not take the part away: a phosphate O
       bound to a Mg still accepts and is still an anion;
     - an N with three or more heavy neighbours (a tertiary amine or amide N, a ring N bonded to three)
       has no H and no free lone pair worth counting: no part;
     - a nitrile N (one carbon neighbour, the C≡N at most 1.20 Å or the N–C–X line within 20° of
       straight — an AlphaFold 3 nitrile can be 1.24 Å long) has no H: acceptor only;
     - an O bonded to two heavy atoms (ether, ester, ring O, a phosphate's bridging O) has no H:
       acceptor only;
     - an O whose one neighbour is a P or S (a phosphate, sulphate or sulphonyl O) is acceptor only; a
       phosphate's is an anion too, as before;
     - an O whose one neighbour is at most 1.30 Å away is double-bonded (carbonyl, nitro, N-oxide) or
       half of a carboxylate: acceptor only, and an anion when its carbon holds a second such O — a
       carboxylate. A C–OH is 1.36–1.43 Å, a C=O 1.21–1.25 Å, a carboxylate's two O 1.25–1.27 Å;
     - an O whose one neighbour is further than 1.30 Å is a hydroxyl: donor and acceptor;
     - an N with one or two heavy neighbours and an O with none: donor and acceptor, since NH and N
       (an amide NH or an imine N, a pyrrole-like or a pyridine-like ring N) cannot be told apart
       without hydrogens.
     A pair is a hydrogen bond only when one side can donate (polarInteractions), so two acceptors are
     never one. byElement stays true: the part was inferred, not read from a table. */
  function polarLigandRole(atom, element, context) {
    const role = (donor, acceptor, anion = false) => ({ donor, acceptor, cation: false, anion, byElement: true });
    if (polarOwnMetalBound(atom, context)) return null;
    const bonded = polarAntecedents(atom, context); const length = other => Math.sqrt(squaredDistance(atom, other));
    if (element === 'N') {
      if (bonded.length >= 3) return null;
      if (bonded.length === 1 && polarNitrile(atom, bonded[0], context)) return role(false, true);
      return role(true, true);
    }
    if (bonded.length >= 2) return role(false, true);
    if (!bonded.length) return role(true, true);
    const other = bonded[0]; const otherElement = atomElement(other);
    if (otherElement === 'P' || otherElement === 'S') return role(false, true, otherElement === 'P');
    if (length(other) > 1.30) return role(true, true);
    /* A carboxylate: the carbon's other short, singly bonded O. */
    const partner = otherElement === 'C' && polarAntecedents(other, context).some(item => item !== atom && atomElement(item) === 'O' && polarAntecedents(item, context).length === 1 && Math.sqrt(squaredDistance(item, other)) <= 1.30);
    return role(false, true, partner);
  }

  /* A nitrile N: its one neighbour a carbon, the bond triple-short or the N–C–X line straight. */
  function polarNitrile(atom, carbon, context) {
    if (atomElement(carbon) !== 'C') return false;
    if (squaredDistance(atom, carbon) <= 1.20 * 1.20) return true;
    const beyond = polarAntecedents(carbon, context).filter(item => item !== atom);
    if (beyond.length !== 1) return false;
    const u = ['x', 'y', 'z'].map(axis => atom[axis] - carbon[axis]); const v = ['x', 'y', 'z'].map(axis => beyond[0][axis] - carbon[axis]);
    const cosine = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.sqrt((u[0] ** 2 + u[1] ** 2 + u[2] ** 2) * (v[0] ** 2 + v[1] ** 2 + v[2] ** 2));
    return cosine <= Math.cos(160 * Math.PI / 180);
  }

  /* An atom's metal coordination cutoff (Å) when it is a metal, else null: a listed metal element in
     any residue, or any other metal standing alone as an ion (a residue of one heavy atom). */
  function polarMetalCutoff(atom, context) {
    if (context.metalCache.has(atom)) return context.metalCache.get(atom);
    const element = atomElement(atom);
    let cutoff = polarMetalCutoffs[element] || null;
    if (!cutoff && !polarNonMetals.has(element) && !isWater(atom) && (context.residues.get(polarResidueKey(atom)) || []).length === 1) cutoff = polarMetalOtherCutoff;
    context.metalCache.set(atom, cutoff);
    return cutoff;
  }

  /* Whether an atom is within coordination distance of a metal of its own residue (haem's N and Fe). */
  function polarOwnMetalBound(atom, context) {
    return (context.residues.get(polarResidueKey(atom)) || []).some(other => {
      const cutoff = other !== atom && polarMetalCutoff(other, context);
      return Boolean(cutoff) && squaredDistance(atom, other) <= cutoff * cutoff;
    });
  }

  /* Every metal coordination between the atoms of `sideA` and those of `sideB` (the context's own
     atoms; the same array for one set): a metal on one side, an N, O or S of another residue on the
     other, polarMetalMinimum to the metal's cutoff apart. Every pair is kept — a metal binds both O of
     one Asp (1ATP Mn351–Asp184 OD1 and OD2) — so there is no one-per-residue-pair rule as for salt
     bridges. a from sideA, b from sideB; `donor` is the atom that gives the lone pair (the N, O or S),
     `acceptor` the metal. */
  function polarMetalInteractions(sideA, sideB, same, context) {
    const metals = side => side.filter(atom => polarMetalCutoff(atom, context));
    const partners = side => side.filter(atom => polarMetalPartners.has(atomElement(atom)));
    const found = [];
    const search = (metalSide, partnerSide, metalFirst) => {
      const list = partners(partnerSide); if (!list.length) return;
      const grid = spatialGrid(list, 3.5);
      metals(metalSide).forEach(metal => {
        const cutoff = polarMetalCutoff(metal, context); const key = polarResidueKey(metal);
        grid.near(metal).forEach(index => {
          const partner = list[index];
          if (polarResidueKey(partner) === key) return;
          const d2 = squaredDistance(metal, partner);
          if (d2 > cutoff * cutoff || d2 < polarMetalMinimum * polarMetalMinimum) return;
          found.push({ type: 'metal', a: metalFirst ? metal : partner, b: metalFirst ? partner : metal, distance: Math.sqrt(d2), byElement: false, donor: partner, acceptor: metal });
        });
      });
    };
    search(sideA, sideB, true);
    if (!same) search(sideB, sideA, false);
    return found;
  }

  /* A residue's interactions (`list`, from polarInteractions over it and its neighbourhood) with the
     rest of the coordination of every metal ion it binds: the card's Polar contacts on an ATP draws
     its Mg's lines to the Asp and Asn as well, so the figure shows the metal bridging them. Each added
     line has the metal as `b`, as a line from the residue to an ion has. A metal of the residue's own
     (haem's Fe) is searched already. */
  function polarWithMetalSpheres(list, entry) {
    const context = polarModel(entry);
    const known = new Set(list.map(item => polarPairKey(item.a, item.b)));
    const metals = [...new Set(list.filter(item => item.type === 'metal').map(item => item.acceptor))].filter(metal => !list.some(item => item.a === metal));
    const added = [];
    metals.forEach(metal => {
      polarMetalInteractions([metal], polarNear([metal], context).filter(atom => context.own.has(atom)), false, context).forEach(item => {
        const key = polarPairKey(item.a, item.b); if (known.has(key)) return;
        known.add(key); added.push({ ...item, a: item.b, b: item.a });
      });
    });
    return list.concat(added);
  }

  /* Whether every antecedent of `atom` makes an angle of at least 90° with `other` at `atom`. */
  function polarAnglesOpen(atom, other, context) {
    return polarAntecedents(atom, context).every(before => (before.x - atom.x) * (other.x - atom.x) + (before.y - atom.y) * (other.y - atom.y) + (before.z - atom.z) * (other.z - atom.z) <= 0);
  }

  /* The context's own copy of each atom (the first alternate location), so a set chosen from a
     model's atoms is searched as the context knows it. */
  function polarPick(atoms, context) {
    return atoms.filter(atom => context.own.has(atom)).map(atom => ({ atom, role: polarRole(atom, context) })).filter(item => item.role);
  }

  /* The context's atoms within reach of a few atoms (a residue): inside their box widened by the salt-
     bridge cutoff, so a search from one residue looks at its neighbourhood, not at the whole model. */
  function polarNear(atoms, context) {
    if (!atoms.length) return [];
    const low = ['x', 'y', 'z'].map(axis => Math.min(...atoms.map(atom => atom[axis])) - polarSaltCutoff);
    const high = ['x', 'y', 'z'].map(axis => Math.max(...atoms.map(atom => atom[axis])) + polarSaltCutoff);
    return context.all.filter(atom => atom.x >= low[0] && atom.x <= high[0] && atom.y >= low[1] && atom.y <= high[1] && atom.z >= low[2] && atom.z <= high[2]);
  }

  /* Every hydrogen bond, salt bridge and metal coordination between the atoms of `atomsA` and those of
     `atomsB` (the same array for the interactions within one set, each pair once): [{ type:
     'hbond'|'salt'|'metal', a, b, distance, byElement, donor, acceptor }], a from atomsA and b from
     atomsB. For a hydrogen bond `donor` and `acceptor` are the two atoms when the roles decide which
     is which, null when either could be; for a salt bridge they are the cationic N and the anionic O;
     for a metal coordination the N, O or S and the metal. Options: `context`
     (polarContext over the whole model; built from atomsA and atomsB when left out),
     `histidineCharged`, `water`. Sorted by the residues of a, then those of b, then distance. */
  function polarInteractions(atomsA, atomsB, options = {}) {
    const same = atomsA === atomsB;
    const context = options.context || polarContext(same ? atomsA : atomsA.concat(atomsB), options);
    const sideA = polarPick(atomsA, context); const sideB = same ? sideA : polarPick(atomsB, context);
    const grid = spatialGrid(sideB.map(item => item.atom), polarSaltCutoff);
    const hbondLimit = polarHbondCutoff * polarHbondCutoff; const saltLimit = polarSaltCutoff * polarSaltCutoff; const minimumLimit = polarMinimumDistance * polarMinimumDistance;
    const hbonds = []; const salts = new Map();
    sideA.forEach((first, indexA) => {
      const keyA = polarResidueKey(first.atom);
      grid.near(first.atom).forEach(indexB => {
        if (same && indexB <= indexA) return;
        const second = sideB[indexB];
        const keyB = polarResidueKey(second.atom);
        if (keyB === keyA) return;
        const d2 = squaredDistance(first.atom, second.atom);
        if (d2 > saltLimit || d2 < minimumLimit) return;
        const distance = Math.sqrt(d2);
        const byElement = first.role.byElement || second.role.byElement;
        const pairKey = keyA < keyB ? keyA + '>' + keyB : keyB + '>' + keyA;
        /* A salt bridge: one per residue pair, at its shortest cation–anion distance. */
        const cationFirst = first.role.cation && second.role.anion; const cationSecond = second.role.cation && first.role.anion;
        const charged = cationFirst || cationSecond;
        if (charged) {
          const held = salts.get(pairKey);
          if (!held || distance < held.distance) salts.set(pairKey, { type: 'salt', a: first.atom, b: second.atom, distance, byElement, donor: cationFirst ? first.atom : second.atom, acceptor: cationFirst ? second.atom : first.atom });
        }
        if (d2 > hbondLimit) return;
        const forward = first.role.donor && second.role.acceptor; const backward = second.role.donor && first.role.acceptor;
        if (!forward && !backward) return;
        if (polarAntecedents(first.atom, context).includes(second.atom)) return;
        if (!polarAnglesOpen(first.atom, second.atom, context) || !polarAnglesOpen(second.atom, first.atom, context)) return;
        const either = forward && backward;
        hbonds.push({ item: { type: 'hbond', a: first.atom, b: second.atom, distance, byElement, donor: either ? null : forward ? first.atom : second.atom, acceptor: either ? null : forward ? second.atom : first.atom }, charged, pairKey });
      });
    });
    /* A salt-bridged pair's charged N–O pairs are the salt bridge, not hydrogen bonds beside it. */
    const kept = hbonds.filter(found => !(found.charged && salts.has(found.pairKey))).map(found => found.item);
    /* Metal coordination (2.54.0), from every atom of the two sets the context knows — not only those
       with a hydrogen-bond part: a metal has none, nor does a haem N, and an S can coordinate. */
    const own = atoms => atoms.filter(atom => context.own.has(atom));
    const ownA = own(atomsA);
    const metals = polarMetalInteractions(ownA, same ? ownA : own(atomsB), same, context);
    const code = atom => insertionCodeOf(atom);
    const order = (x, y) => compareChains(x.a.chain || '', y.a.chain || '') || x.a.resi - y.a.resi || (code(x.a) < code(y.a) ? -1 : code(x.a) > code(y.a) ? 1 : 0)
      || compareChains(x.b.chain || '', y.b.chain || '') || x.b.resi - y.b.resi || (code(x.b) < code(y.b) ? -1 : code(x.b) > code(y.b) ? 1 : 0) || x.distance - y.distance;
    return [...kept, ...salts.values(), ...metals].sort(order);
  }

  /* Hydrogen bonds, salt bridges and metal coordination in a list of interactions. */
  function polarCounts(list) {
    const count = type => list.filter(item => item.type === type).length;
    return { hbonds: count('hbond'), salts: count('salt'), metals: count('metal') };
  }

  /* The context over a model's atoms, cached on the atoms array and the histidine option it was
     made with — so the card, the table and the debug hook build it once. */
  function polarModel(entry, histidineCharged = polarHistidineCharged()) {
    const charged = Boolean(histidineCharged);
    if (!entry.polarCache || entry.polarCache.atoms !== entry.atoms || entry.polarCache.histidineCharged !== charged) {
      entry.polarCache = { atoms: entry.atoms, histidineCharged: charged, context: polarContext(entry.atoms, { histidineCharged: charged }) };
    }
    return entry.polarCache.context;
  }

  /* "12 hydrogen bonds and 3 salt bridges", "1 hydrogen bond", "4 hydrogen bonds, 1 salt bridge and 3
     metal coordination bonds", "no hydrogen bonds, salt bridges or metal coordination". */
  function polarCountText(counts) {
    const parts = [];
    if (counts.hbonds) parts.push(counts.hbonds + ' hydrogen bond' + (counts.hbonds === 1 ? '' : 's'));
    if (counts.salts) parts.push(counts.salts + ' salt bridge' + (counts.salts === 1 ? '' : 's'));
    if (counts.metals) parts.push(counts.metals + ' metal coordination bond' + (counts.metals === 1 ? '' : 's'));
    return parts.length ? polarJoin(parts) : 'no hydrogen bonds, salt bridges or metal coordination';
  }

  /* "a", "a and b", "a, b and c". */
  function polarJoin(parts) {
    return parts.length > 2 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts.join(' and ');
  }
