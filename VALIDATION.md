# Validation

The core structural quantities below were compared with an independent implementation on three real
AlphaFold 3 runs. Later sections record separate interaction-confidence checks on real and published
predictor outputs. This file records the methods, results, limits and ways to rerun them. The core
three-run check was last run on 2026-11-08 with viewer 2.52.0 (175 comparisons: the original 130 plus the distance-map and residue-contacts checks added in 2.50.0 and 2.51.0, all within tolerance, re-run after batch L changed what counts as a residue and excluded water from interfaces — no recorded number moved); the interaction-confidence check was
run on 2026-09-27 with viewer 2.48.0.

## Method

`tests/reference.py` computes, with **Biopython 1.85** (`Bio.PDB.MMCIFParser`, `Bio.SVDSuperimposer`,
`Bio.PDB.NeighborSearch`) and **numpy 2.0.2**:

- the mean pLDDT of every model over Cα atoms (from the B-factor column);
- the Kabsch least-squares superposition of every model onto model 0, Cα atoms paired by chain and
  residue id, and the RMSD over the paired atoms;
- the per-residue Cα root-mean-square fluctuation about the mean position across the five superposed
  models (count, maximum, mean and the first five residues);
- the radius of gyration of model 0 over Cα atoms with equal weights, and its exact maximum Cα–Cα
  distance (full pairwise scan);
- the set of residues (chain, number, name) with any heavy atom within a cutoff of any heavy atom of
  one chain, hetero groups excluded;
- the inter-chain contact map of two chains on model 0: every residue pair with a heavy-atom pair
  within the cutoff, with the closest such distance (the Compare tab's *Interface contact map*);
- the full Cα–Cα distance matrix of the same two chains on model 0, and of the first chain against
  itself, from the `CA` atom of every standard residue (numpy; the *All distances* view of the Compare
  tab's *Contact and distance map*, added 2.50.0);
- for every residue of that first chain on model 0, its contacts — the polymer residues of any chain
  with a heavy atom within the cutoff of one of its heavy atoms, the residue itself excluded — each
  with the closest heavy-atom distance, the two atom names and the Cα–Cα distance, and for its first
  three residues the closest heavy-atom distance to every residue of the model (the residue card's
  *Contacts* and *Distance from selected residue*, added 2.51.0);
- the buried surface area of every chain pair in contact on model 0, with `Bio.PDB.SASA.ShrakeRupley`
  set to the viewer's parameters — probe radius 1.4 Å, 92 sphere points per atom, Bondi radii (C 1.70,
  N 1.55, O 1.52, S 1.80 Å; Biopython's defaults are identical for every element these runs contain),
  every non-hydrogen atom of the chain included — as
  BSA(A,B) = SASA(A alone) + SASA(B alone) − SASA(A and B together), **not** halved and floored at
  zero, which is exactly what the Confidence tab's interface table reports;
- per-column statistics of every unpaired `.a3m` in the run — conservation (1 − H/log₂20, gaps and X
  excluded) both with Henikoff & Henikoff (1994) position-based sequence weights and unweighted,
  identity to the query and coverage — with lowercase insertions dropped, exactly as the viewer's
  *Colour by MSA* defines them. The weights are computed independently in Python (1/(r·n) per column,
  summed over the columns where the sequence has a residue, scaled to a mean of 1).

`tests/validate.mjs` then opens the same files in the real viewer (headless Chromium via Playwright),
runs *Align visible* in identifier mode with model 0 as reference, reads the same quantities through the
`?debug=1` hook, and compares. Tolerances: 0.01 for pLDDT, 0.001 Å for every distance, exact match for
the residue set, 2 % on a solvent-accessible area and 5 % on a buried surface area (why those two are
loose is explained under *Buried surface area* below). The reference values are rounded to four
decimals, so differences of a few 10⁻⁵ Å are the rounding of the reference, not of the viewer.

The runs are the author's own predictions of phage assemblies and are not committed; the scripts run on
any AlphaFold 3 archive.

## Results


### Run A — M13 virion tip, 15 chains (5 × 33, 5 × 32, 5 × 73 residues), 690 Cα, 5 models, loaded as the archive

| quantity | viewer | reference | abs. difference | |
|---|---:|---:|---:|:--:|
| Cα extent (Å) | 78.8932 | 78.8932 | 3.1e-05 | ✓ |
| radius of gyration (Å) | 27.2349 | 27.2349 | 2.5e-05 | ✓ |
| contacts within 6 Å of chain K (residue set) | 57 | 57 | 0.0e+00 | ✓ |
| Cα pairs · model 1 | 690 | 690 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 1 | 20.1718 | 20.1718 | 4.6e-05 | ✓ |
| Cα pairs · model 2 | 690 | 690 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 2 | 28.2407 | 28.2407 | 1.3e-05 | ✓ |
| Cα pairs · model 3 | 690 | 690 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 3 | 28.1157 | 28.1157 | 2.0e-05 | ✓ |
| Cα pairs · model 4 | 690 | 690 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 4 | 18.8659 | 18.8659 | 4.4e-05 | ✓ |
| RMSF residues | 690 | 690 | 0.0e+00 | ✓ |
| RMSF maximum (Å) | 30.3474 | 30.3474 | 4.2e-05 | ✓ |
| RMSF mean (Å) | 15.5558 | 15.5558 | 2.8e-05 | ✓ |
| RMSF A:1 (Å) | 12.0724 | 12.0724 | 3.5e-05 | ✓ |
| RMSF A:2 (Å) | 13.8633 | 13.8633 | 4.6e-05 | ✓ |
| RMSF A:3 (Å) | 15.4920 | 15.4920 | 3.6e-05 | ✓ |
| RMSF A:4 (Å) | 14.1056 | 14.1056 | 1.4e-05 | ✓ |
| RMSF A:5 (Å) | 13.6969 | 13.6969 | 3.7e-05 | ✓ |
| mean Cα pLDDT · model 0 | 45.4848 | 45.4850 | 2.0e-04 | ✓ |
| mean Cα pLDDT · model 1 | 43.0367 | 43.0370 | 2.8e-04 | ✓ |
| mean Cα pLDDT · model 2 | 45.7664 | 45.7660 | 3.6e-04 | ✓ |
| mean Cα pLDDT · model 3 | 45.4728 | 45.4730 | 2.2e-04 | ✓ |
| mean Cα pLDDT · model 4 | 46.2431 | 46.2430 | 1.3e-04 | ✓ |

PAE domains at 6 Å on model 0: 10 domains, 365 residues unassigned (heuristic; run without error, not compared). Console errors: 0.

### Run B — MS2 maturation protein with a coat-protein dimer, 3 chains (393, 130, 130 residues), 653 Cα, 5 models, loaded as files

| quantity | viewer | reference | abs. difference | |
|---|---:|---:|---:|:--:|
| mean Cα pLDDT · model 0 | 79.1519 | 79.1520 | 5.5e-05 | ✓ |
| mean Cα pLDDT · model 1 | 79.1366 | 79.1370 | 3.5e-04 | ✓ |
| mean Cα pLDDT · model 2 | 79.0363 | 79.0360 | 2.9e-04 | ✓ |
| mean Cα pLDDT · model 3 | 79.0368 | 79.0370 | 2.2e-04 | ✓ |
| mean Cα pLDDT · model 4 | 78.7073 | 78.7070 | 3.2e-04 | ✓ |
| Cα extent (Å) | 141.7048 | 141.7048 | 7.3e-06 | ✓ |
| radius of gyration (Å) | 41.3064 | 41.3064 | 2.2e-05 | ✓ |
| contacts within 5 Å of chain A (residue set) | 17 | 17 | 0.0e+00 | ✓ |
| Cα pairs · model 1 | 653 | 653 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 1 | 11.9874 | 11.9874 | 4.3e-05 | ✓ |
| Cα pairs · model 2 | 653 | 653 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 2 | 21.5298 | 21.5298 | 2.2e-05 | ✓ |
| Cα pairs · model 3 | 653 | 653 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 3 | 13.2599 | 13.2599 | 2.0e-05 | ✓ |
| Cα pairs · model 4 | 653 | 653 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 4 | 16.3028 | 16.3028 | 2.6e-05 | ✓ |
| RMSF residues | 653 | 653 | 0.0e+00 | ✓ |
| RMSF maximum (Å) | 35.2334 | 35.2334 | 4.4e-05 | ✓ |
| RMSF mean (Å) | 9.9836 | 9.9836 | 2.5e-05 | ✓ |
| RMSF A:1 (Å) | 5.0374 | 5.0374 | 1.0e-05 | ✓ |
| RMSF A:2 (Å) | 5.2609 | 5.2609 | 9.7e-07 | ✓ |
| RMSF A:3 (Å) | 4.9791 | 4.9791 | 1.0e-05 | ✓ |
| RMSF A:4 (Å) | 5.5625 | 5.5625 | 4.8e-05 | ✓ |
| RMSF A:5 (Å) | 5.6312 | 5.6312 | 1.0e-05 | ✓ |

PAE domains at 6 Å on model 0: 6 domains, 50 residues unassigned (heuristic; run without error, not compared). Console errors: 0.

### Run C — phiX174 F and G proteins, 2 chains (427, 175 residues), 602 Cα, 5 models, loaded as files

| quantity | viewer | reference | abs. difference | |
|---|---:|---:|---:|:--:|
| mean Cα pLDDT · model 0 | 94.8500 | 94.8500 | 3.3e-05 | ✓ |
| mean Cα pLDDT · model 1 | 94.8033 | 94.8030 | 2.9e-04 | ✓ |
| mean Cα pLDDT · model 2 | 94.7843 | 94.7840 | 3.0e-04 | ✓ |
| mean Cα pLDDT · model 3 | 94.9468 | 94.9470 | 1.9e-04 | ✓ |
| mean Cα pLDDT · model 4 | 94.8608 | 94.8610 | 1.7e-04 | ✓ |
| Cα extent (Å) | 112.7738 | 112.7738 | 5.0e-06 | ✓ |
| radius of gyration (Å) | 33.3298 | 33.3298 | 4.9e-05 | ✓ |
| contacts within 5 Å of chain A (residue set) | 10 | 10 | 0.0e+00 | ✓ |
| Cα pairs · model 1 | 602 | 602 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 1 | 0.3927 | 0.3927 | 4.9e-05 | ✓ |
| Cα pairs · model 2 | 602 | 602 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 2 | 0.7602 | 0.7602 | 3.6e-05 | ✓ |
| Cα pairs · model 3 | 602 | 602 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 3 | 0.7482 | 0.7482 | 1.7e-05 | ✓ |
| Cα pairs · model 4 | 602 | 602 | 0.0e+00 | ✓ |
| RMSD onto model 0 (Å) · model 4 | 0.5764 | 0.5764 | 4.7e-05 | ✓ |
| RMSF residues | 602 | 602 | 0.0e+00 | ✓ |
| RMSF maximum (Å) | 1.3968 | 1.3968 | 1.1e-05 | ✓ |
| RMSF mean (Å) | 0.3545 | 0.3545 | 4.0e-07 | ✓ |
| RMSF A:1 (Å) | 1.3860 | 1.3860 | 3.9e-05 | ✓ |
| RMSF A:2 (Å) | 1.3968 | 1.3968 | 1.1e-05 | ✓ |
| RMSF A:3 (Å) | 1.1258 | 1.1258 | 1.6e-05 | ✓ |
| RMSF A:4 (Å) | 1.1499 | 1.1499 | 2.6e-05 | ✓ |
| RMSF A:5 (Å) | 0.9598 | 0.9598 | 4.9e-05 | ✓ |

PAE domains at 6 Å on model 0: 4 domains, 10 residues unassigned (heuristic; run without error, not compared). Console errors: 0.

**All 130 comparisons agree within tolerance** (72 from the 2.14.0 pass, 12 for the contact map added in 2.18.1, 21 for the MSA statistics added in 2.21.0 plus 7 for the Henikoff-weighted conservation added in 2.24.0, 18 for buried surface area added in 2.23.0). RMSD, RMSF, radius of gyration and extent agree to
better than 5 × 10⁻⁵ Å; contact residue sets are identical; mean pLDDT agrees to 4 × 10⁻⁴; buried
surface areas agree to 2.7 % of two independently sampled Shrake–Rupley calculations.

## What the check found

The Cα *extent* reported up to 2.13.0 was a two-pass estimate (farthest atom from the centre, then farthest
from that atom). Against the exact maximum it under-read Run A by 3.9 Å (75.0 versus 78.9 Å, 4.9 %) and
Run C by 5.1 Å (107.7 versus 112.8 Å, 4.5 %). Since 2.14.0 the extent is the exact pairwise maximum for
assemblies up to 6 000 residues; above that the estimate is kept and shown with a ≥ sign. Everything else
agreed before and after.

## Scale

The same session measured the viewer on the author's three largest runs in headless Chromium with
software rendering (SwiftShader), before and after the 2.14.0 byte-level confidence parser:

| run | atoms per model | PAE tokens | confidence JSON per model | import (s) before → after | JS heap after import before → after |
|---|---:|---:|---:|---:|---:|
| M13 virion tip (Run A) | 5 215 | 690 | 4.5 MB | 1.1 → 1.0 | 51 MB → 12 MB |
| M13 virion, pointed tip | 22 780 | 3 045 | 84 MB | 4.7 → 4.3 | 1 016 MB → 31 MB |
| M13 five-protein sub-complex | 34 485 | 4 410 | 175 MB | 8.5 → 7.6 | 2 071 MB → 65 MB |

The heap figure is Chromium's `JSHeapUsedSize`, which excludes typed-array storage; the PAE matrices
themselves now occupy 4 bytes per cell (78 MB per model at 4 410 tokens, 390 MB for five models),
compared with the boxed doubles and the whole parsed contact matrix they replaced. Alignment of five
models, PAE domain detection and the heatmap gave the same values before and after, with zero console
errors. Rendering cost 0.5, 1.9 and 3.1 ms per frame under software rendering.

## Not covered

- **Sequence-aware pairing.** The Needleman–Wunsch chain pairing is a design choice, not a measured
  quantity; identifier pairing is what is validated (`validate.mjs` selects *Chain and residue IDs*, so
  the numbers above do not depend on the sequence-aware rules). Chains are paired greedily by identity;
  since 2.53.0, where one chain has more than one partner of equal identity (within 1 %, on either
  side) — copies of a complex in a crystal, a homo-oligomer — each equal partner of the first-chosen
  chain is tried as an anchor, the target is fitted on that one chain pair, the remaining chains are
  paired nearest-centroid-first among their equal partners in that frame, and the assignment with the
  lowest Cα RMSD after a fit on all its pairs is kept (file order breaks a tie). It replaces the greedy
  pairing only when it fits better than that pairing by more than 10⁻⁶ Å, so where no chain has an
  equal partner the result is bit-identical to 2.52.0. The suite checks it on real structures: 1BRS
  (three barnase–barstar complexes) against the AlphaFold 3, Boltz-2, Chai-1, ColabFold and
  AlphaFold-Multimer predictions of barnase–barstar under `tests/fixtures/published/foldmetrics` gives
  0.30–0.66 Å with both chains mapped into one complex (2.52.0: 21.2–21.3 Å, barnase and barstar taken
  from two different complexes), in either load order and with either as the reference; 2HHB against
  itself with its chains written in reverse order gives 0.000 Å with A→A, B→B, C→C, D→D; a homodimer
  against a file holding two copies of it gives 0.000 Å mapped into one copy. Inspect the chain mapping,
  the copy line and the identity the viewer reports before quoting an RMSD from sequence-aware mode.
- **PAE domains.** A heuristic (greedy merge of ten-residue segments below a mean-PAE cutoff, minimum
  twenty residues). It is checked only to run on real matrices without error. It is not the clustering
  used by the AlphaFold Protein Structure Database and will cut differently.
- **Ligand-site PAE** (Confidence tab's ligand-site table) is **not validated**: none of the three runs
  contains a ligand or an ion, so there is nothing to compare against and no synthetic structure has
  been substituted for one. The reference is written down under *Ligand-site PAE* below and can be run
  the day a ligand-bearing prediction exists.
- **Buried surface area** *is* cross-validated since 2.23.0 (below), but only to a few per cent: both
  implementations sample the sphere at 92 points and the two point sets differ.
- **Residue colour themes** are lookups (formal charge at neutral pH, Kyte–Doolittle hydrophobicity,
  RasMol amino colours); nothing to compute, but state the scale when you use one.
- Anything **drawn** — cartoons, surfaces, the PAE heatmap — is 3Dmol.js's or the canvas's rendering
  and is checked only for absence of errors.

## Contact map (added 2.18.1)

Chain pair chosen as the one with the most contacts to the chain used above; heavy atoms, hetero groups
excluded. The viewer's pair set, interface residue counts and every closest-atom distance were compared.

| run | chains | cutoff | pairs (viewer / reference) | interface residues (viewer / reference) | largest distance difference | |
|---|---|---:|---:|---:|---:|:--:|
| A — M13 virion tip | K–F | 6 Å | 42 / 42 | 20 + 19 / 20 + 19 | 4.9 × 10⁻⁵ Å | ✓ |
| B — MS2 maturation protein–coat | A–B | 5 Å | 31 / 31 | 15 + 16 / 15 + 16 | 4.7 × 10⁻⁵ Å | ✓ |
| C — phiX174 F–G | A–B | 5 Å | 18 / 18 | 9 + 10 / 9 + 10 | 4.6 × 10⁻⁵ Å | ✓ |

The differences are the four-decimal rounding of the reference values.

## Distance map (added 2.50.0)

Same chain pair as the contact map above, on model 0. `tests/reference.py` writes the Cα–Cα distance
of every residue of the first chain against every residue of the second, and of the first chain
against itself (diagonal included), from Biopython's `CA` atoms with numpy, rounded to four decimals.
`tests/validate.mjs` reads the viewer's matrix through `__viewerDebug.distanceMatrix(entryId, chainA,
chainB)` — the same axes and coordinates the *All distances* view, its hover readout and the distances
CSV use — matches residues by number along each axis, and compares every cell. Tolerance 10⁻³ Å; an
axis that differs (a residue on one side only) fails. The viewer stands a residue without a Cα for its
P or first atom, the reference leaves it out, so a run with such residues would fail the axis check by
design; the three runs are proteins with a Cα on every residue.

Run on 2026-11-01 with viewer 2.50.0; the differences are the four-decimal rounding of the
reference values.

| run | chains | cells (viewer = reference) | largest difference | intra-chain | cells | largest difference | |
|---|---|---:|---:|---|---:|---:|:--:|
| A — M13 virion tip | K–F | 73 × 32 = 2 336 | 5.1 × 10⁻⁵ Å | K–K | 73 × 73 = 5 329 | 5.1 × 10⁻⁵ Å | ✓ |
| B — MS2 maturation protein–coat | A–B | 393 × 130 = 51 090 | 5.3 × 10⁻⁵ Å | A–A | 393 × 393 = 154 449 | 5.4 × 10⁻⁵ Å | ✓ |
| C — phiX174 F–G | A–B | 427 × 175 = 74 725 | 5.4 × 10⁻⁵ Å | A–A | 427 × 427 = 182 329 | 5.2 × 10⁻⁵ Å | ✓ |

## Residue contacts and distance from a residue (added 2.51.0)

On model 0, for every standard residue of the contact-map chain, `tests/reference.py` lists the polymer
residues of any chain with a heavy atom within the cutoff of one of its heavy atoms (`NeighborSearch`
over all polymer heavy atoms; water and hetero groups never a neighbour, the residue itself left out —
the viewer's rule for one residue), and for each one the closest heavy-atom distance, the two atom
names (this residue's first; on a tie the first pair in atom order), the Cα–Cα distance (the Cα, else
P, else the residue's first atom, as the viewer stands in) and the viewer's bond flag by the same rule
on that pair (`peptide` for C–N within 1.9 Å, `disulfide` for SG–SG of two cysteines within 2.3 Å, else
none). For the chain's first three residues it also
writes the closest heavy-atom distance to every other polymer residue of the model — the values *Colour
by distance from the selected residue* bands. Coordinates in float64 and values to six decimals.
`tests/validate.mjs` reads the viewer's contacts list through `__viewerDebug.residueContacts(entryId,
chain, resi, cutoff)` (the function the residue card's *Contacts* list is built from) and the distance
rows through `__viewerDebug.residueDistances(entryId, chain, resi)`, and checks: identical neighbour sets
for every residue (the count of residues whose sets differ must be 0); every closest distance within
5 × 10⁻⁵ Å; every Cα–Cα distance within 10⁻³ Å; the same closest atom pair, or a pair the viewer measures
as exactly as close (a tie broken the other way); the same number of bonded contacts on both sides and
no contact whose peptide-bond / disulfide flag differs; every distance row within 5 × 10⁻⁵ Å. Biopython holds
coordinates as float32, which accounts for differences of a few 10⁻⁶ Å. By design, two things would fail
the check on a run that has them: the viewer's distance rows come from its sequence rows — the polymer
residues of chains with more than one residue — while the reference lists every polymer residue, so a
one-residue polymer chain would be missing on the viewer's side; and Biopython names atoms by
`label_atom_id` where the viewer reads `auth_atom_id`, which AlphaFold 3 writes identically.

| run | chain | cutoff | residues | contacts | sets differ | largest closest-distance difference | largest Cα–Cα difference | pairs differ (ties) | bonded (viewer / reference) | distance rows (3 residues) | largest difference | |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:--:|
| A — M13 virion tip | K | 6 Å | 73 | 785 | 0 | 2.4 × 10⁻⁶ Å | 2.0 × 10⁻⁶ Å | 0 (0) | 144 / 144 | 3 × 689 | 3.7 × 10⁻⁶ Å | ✓ |
| B — MS2 maturation protein–coat | A | 5 Å | 393 | 4 075 | 0 | 5.7 × 10⁻⁶ Å | 4.9 × 10⁻⁶ Å | 0 (0) | 784 / 784 | 3 × 652 | 2.9 × 10⁻⁶ Å | ✓ |
| C — phiX174 F–G | A | 5 Å | 427 | 4 294 | 0 | 3.8 × 10⁻⁶ Å | 3.1 × 10⁻⁶ Å | 0 (0) | 852 / 852 | 3 × 601 | 3.8 × 10⁻⁶ Å | ✓ |

Run on 2026-11-01 with viewer 2.51.0 (49 comparisons per run, all within tolerance; the bonded column counts peptide-bond and disulfide contacts flagged on both sides, with no contact flagged differently).

### Against measured structures

The checks above compare the viewer with a second implementation of the same definitions. This one
compares it with numbers measured by others on deposited crystal structures, so a shared mistake in
the definitions would show. `tests/validate-experimental.mjs` (`npm run validate:experimental` in
`tests/`; offline; run in CI after the regression suite) loads the wwPDB mmCIF files in
`tests/fixtures/experimental/` — their sources and citations are in that folder's README — and checks:

- **PDBePISA interface bonds** (Krissinel & Henrick 2007). Every hydrogen bond and salt bridge PISA
  lists across the asymmetric-unit interfaces of human deoxyhaemoglobin (2HHB; Fermi, Perutz, Shaanan &
  Fourme 1984; 44 bonds, three of them between a haem and a histidine or lysine) and of barnase–barstar
  (1BRS; Buckle, Schreiber & Fersht 1994; 77 bonds). For each: the viewer's distance between the two
  named atoms (`__viewerDebug.atomPairDistance`, the first alternate location where there are several)
  must equal PISA's within 10⁻³ Å; and the contacts list of the first residue at 4.5 Å must name the
  second residue with a closest heavy-atom distance no greater than the bond's — every bond is under
  4 Å, so every bonded pair is a contact.
- **A published catalytic triad.** α-Chymotrypsin at 1.67 Å (5CHA; Blevins & Tulinsky 1985),
  molecule 1: His57 NE2 – Ser195 OG 3.02 Å and Asp102 OD1 – His57 ND1 2.67 Å as printed on J. D.
  Cronk's catalytic-triad page (Gonzaga University, CHEM 440), which is drawn from this entry. The
  viewer's distance must match within 0.01 Å (the values are printed to two decimals), and the contacts
  list of the first residue must give exactly that atom pair as the closest pair of the two residues.

| structure | check | viewer | reference | largest difference | |
|---|---|---:|---:|---:|:--:|
| 2HHB | 44 PISA bonds · atom-pair distance | 44 within 10⁻³ Å | 44 | 8.2 × 10⁻⁴ Å | ✓ |
| 2HHB | 44 PISA bonds · bonded pairs listed as contacts | 44 | 44 | closest atoms never longer than the bond | ✓ |
| 1BRS | 77 PISA bonds · atom-pair distance | 77 within 10⁻³ Å | 77 | 4.9 × 10⁻⁵ Å | ✓ |
| 1BRS | 77 PISA bonds · bonded pairs listed as contacts | 77 | 77 | closest atoms never longer than the bond | ✓ |
| 5CHA | His57 NE2 – Ser195 OG (published 3.02 Å) · closest pair | 3.0205 Å, NE2–OG | 3.02 Å | 5.3 × 10⁻⁴ Å | ✓ |
| 5CHA | Asp102 OD1 – His57 ND1 (published 2.67 Å) · closest pair | 2.6738 Å, OD1–ND1 | 2.67 Å | 3.8 × 10⁻³ Å | ✓ |

Run on 2026-11-01 with viewer 2.51.0 (8 checks, all pass). PISA's distances for 2HHB differ from the
deposited coordinates by up to 8 × 10⁻⁴ Å — PISA works from the three-decimal PDB-format coordinates,
and 2HHB is a 1984 entry — so the "no longer than the bond" check allows the same 10⁻³ Å; for 1BRS the
agreement is 5 × 10⁻⁵ Å. The published triad values are printed to two decimals; the viewer reads
3.021 and 2.674 Å from the coordinates, as Biopython does.

## MSA statistics (added 2.21.0; Henikoff-weighted conservation added 2.24.0)

For every unpaired alignment in the archive, the viewer's per-residue values on the first chain whose
sequence contains the query were compared column by column with the reference. Tolerance 10⁻⁵ for
conservation and identity, exact for coverage. Since 2.24.0 conservation is checked twice: with the
Henikoff position-based weights the viewer applies by default, and with the weights switched off. The
last column gives the largest change the weighting makes to any column of that alignment — a
statement about the alignment, reported so nobody mistakes the weighting for a rounding detail.

| run | alignment (chains) | sequences | columns | conservation (weighted) | conservation (unweighted) | identity | coverage | max Δ weighting |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A — M13 virion tip | b_d_e_c_a (α) | 1 | 33 | 0 | 0 | 0 | exact | 0 |
| A — M13 virion tip | j_g_i_h_f (β) | 13 | 32 | 4.4 × 10⁻⁷ | 3.5 × 10⁻⁷ | 3.8 × 10⁻⁷ | exact | 0.117 |
| A — M13 virion tip | n_l_o_k_m (γ) | 90 | 73 | 5.0 × 10⁻⁷ | 5.0 × 10⁻⁷ | 4.9 × 10⁻⁷ | exact | 0.121 |
| B — MS2 maturation protein–coat | a | 1 875 | 393 | 5.0 × 10⁻⁷ | 5.0 × 10⁻⁷ | 5.0 × 10⁻⁷ | exact | 0.138 |
| B — MS2 maturation protein–coat | b_c | 62 | 130 | 5.0 × 10⁻⁷ | 5.0 × 10⁻⁷ | 4.9 × 10⁻⁷ | exact | 0.130 |
| C — phiX174 F–G | a | 2 048 | 427 | 5.0 × 10⁻⁷ | 5.0 × 10⁻⁷ | 5.0 × 10⁻⁷ | exact | 0.261 |
| C — phiX174 F–G | b | 798 | 175 | 5.0 × 10⁻⁷ | 4.9 × 10⁻⁷ | 5.0 × 10⁻⁷ | exact | 0.317 |

Differences are the six-decimal rounding of the reference. Note the single-sequence alignment for the
M13 α entity: its "conservation" of 1 everywhere is a statement about the alignment, not the protein.
The weighting matters most for the deep phiX174 alignments, where clusters of near-identical
sequences otherwise make moderately variable columns look invariant.

## Buried surface area (added 2.23.0)

Same chain pair as the contact map above. The viewer computes the Shrake–Rupley area of each chain
alone and of the two together over all non-hydrogen atoms (probe 1.4 Å, 92 golden-spiral points,
Bondi radii) and reports BSA = SASA(A) + SASA(B) − SASA(A+B), not halved. `tests/reference.py` does
the same with `Bio.PDB.SASA.ShrakeRupley(probe_radius=1.4, n_points=92)`, whose default radii match
the viewer's table for every element present. The number of chain pairs found in contact and the sum
of BSA over all of them were compared as well as the named pair.

| run | chains | SASA A (viewer / ref, Å²) | SASA B (viewer / ref, Å²) | SASA A+B (viewer / ref, Å²) | BSA (viewer / ref, Å²) | rel. diff. | pairs | total BSA (viewer / ref, Å²) | |
|---|---|---:|---:|---:|---:|---:|---:|---:|:--:|
| A — M13 virion tip | K–F | 7 271.8 / 7 223.4 | 3 290.1 / 3 258.2 | 9 537.9 / 9 429.7 | 1 024.0 / 1 051.9 | 2.7 % | 34 / 34 | 22 246 / 22 089 | ✓ |
| B — MS2 maturation protein–coat | A–B | 22 101.3 / 22 134.0 | 9 554.0 / 9 556.0 | 30 585.4 / 30 628.7 | 1 069.9 / 1 061.4 | 0.8 % | 3 / 3 | 7 668 / 7 588 | ✓ |
| C — phiX174 F–G | A–B | 23 907.2 / 23 893.5 | 9 757.0 / 9 760.8 | 32 954.8 / 32 956.1 | 709.5 / 698.1 | 1.6 % | 1 / 1 | 710 / 698 | ✓ |

**A crystal structure, without its water (added 2.52.0, batch L).** The three runs above are predicted
models, which have no water. On the deposited barnase–barstar structure 1BRS
(`tests/fixtures/experimental/1brs.cif`), whose 513 waters all carry protein chain letters, the viewer
counted them as part of their chains until 2.52.0 (A–D: 280 contacts, 2 289 Å²). It now leaves water
out. The reference is `tests/reference.py`, unmodified, run on 1BRS with its HOH records removed
(`python3 reference.py <folder> A 4 A D`, the file copied as `1brs_model_0.cif` and `_1.cif`, since the
script wants two models); the atom-pair count, which reference.py does not report, is Biopython's
`NeighborSearch` over the same water-free heavy atoms. Checked by a step of `tests/run.mjs`.

| run | chains | atom contacts (viewer / ref) | residue pairs (viewer / ref) | residues (viewer / ref) | BSA (viewer / ref, Å²) | rel. diff. | pairs | total BSA (viewer / ref, Å²) | |
|---|---|---:|---:|---:|---:|---:|---:|---:|:--:|
| 1BRS, water removed | A–D | 165 / 165 | 36 / 36 | 16 + 14 / 16 + 14 | 1 561.5 / 1 551.8 | 0.6 % | 5 / 5 | 5 330 / 5 348 | ✓ |

The residue pairs of the other four chain pairs agree too (A–B 11, A–C 2, B–E 37, C–F 34). With the
waters left in, reference.py gives 2 319.8 Å² for A–D — its BSA comment says it keeps every
non-hydrogen atom, water included, which is what the viewer did before — so the 47 % was a difference
in what was counted, not in how.

**Why the tolerance is per cent and not 10⁻⁵.** Shrake–Rupley is a sampling method: it counts how many
of a fixed set of points on each atom's expanded sphere escape every neighbour. The viewer and
Biopython both use 92 points laid out by a golden-angle spiral, but not the *same* 92 points (the
viewer spans the poles, `y = 1 − 2i/91`; Biopython offsets by half a step, `z = 1 − 1/n − 2i/n`), so
the two estimators differ by their sampling error even though their definitions are identical. That
they *are* identical was checked directly: recomputing both at 960 points brings them to within 0.2 %
of each other (run A: BSA 1 030.3 by the viewer's point set, 1 032.7 by Biopython's; run C: 709.4 and
710.2), so the per-cent gaps at 92 points are noise, not a disagreement about what BSA means.

The measured spread at 92 points is up to 1.2 % on a per-chain SASA — worst for run A, whose chains
are 250–540 atoms, against 0.06 % for run C's 3 000-atom chain — and up to 2.7 % on a BSA, which is a
difference of three numbers twenty times its own size, so only the interface atoms survive the
cancellation and the noise does not shrink with it. The check therefore allows 2 % on a SASA and 5 %
on a BSA: above the observed sampling spread, and far below what any real difference in definition
(halving the area, excluding hetero atoms, a different radii table, a different probe) would produce —
each of those is a 50–100 % effect.

A consequence for users: the viewer's BSA is worth about two significant figures. The table rounds it
to whole Å², which over-states the precision by roughly an order of magnitude; read 1 024 Å² as
"about 1 000 Å²".

## Hydrogen bonds and salt bridges (added 2.53.0)

Definitions, as the viewer implements them (`src/js/29a-polar-interactions.js`) and as
`tests/reference.py` implements them again in Biopython from this text:

- **Hydrogen bond (by geometry).** A donor N or O and an acceptor N or O in different residues and
  not covalently bonded to each other, with donor–acceptor distance 2.2–3.5 Å, and both heavy-atom angles
  ≥ 90°: antecedent–donor···acceptor and donor···acceptor–antecedent (antecedent = a heavy atom
  covalently bonded to the donor / acceptor; if an atom has several, every one must satisfy it; an atom
  with no antecedent, such as a water O, skips its angle test). Roles for the 20 standard amino acids
  come from a table by atom name: backbone N donor (not Pro), backbone O and OXT acceptors; Ser OG, Thr
  OG1, Tyr OH (both), Asn OD1 (acceptor) ND2 (donor), Gln OE1 (acceptor) NE2 (donor), His ND1 and NE2
  (both), Trp NE1 (donor), Lys NZ (donor), Arg NE NH1 NH2 (donors), Asp OD1 OD2 and Glu OE1 OE2
  (acceptors); Cys SG and Met SD take no part. Standard nucleotides: a table for the bases, the ribose
  O2′ (both), O3′/O5′/O4′ (acceptors — but a free end's hydroxyl, an O3′ with no next phosphate bonded
  to it or the O5′ of a residue with no phosphate, is both), phosphate OP1/OP2/OP3 (acceptors). Water O:
  both. Phosphorylated amino acids (TPO, SEP, PTR) by atom name: backbone as any amino acid, the ester O
  (OG1, OG, OH) an acceptor, the phosphate O1P/O2P/O3P (or OP1/OP2/OP3) acceptors. Any other residue
  in the polymer chain (a modified residue): every N and O is both donor and acceptor, and the row is
  marked "by element". A ligand (a HETATM residue) takes its roles from its bonding since 2.54.0 — see
  *Ligand roles and metal coordination* below. The N-terminal N is a donor; it is also a cation for
  salt bridges.
- **Salt bridge.** A cationic N (Lys NZ; Arg NE, NH1, NH2; the chain's N-terminal N; His ND1/NE2 only
  with **Count histidine as charged** on — default off) 2.2–4.0 Å from an anionic O (Asp OD1/OD2; Glu
  OE1/OE2; the chain's C-terminal O/OXT; nucleotide OP1/OP2/OP3; the phosphate O of TPO, SEP and PTR;
  in a residue read by element, an O whose only covalent neighbour is a P — a free phosphate O). One
  salt bridge per residue pair, reported at its shortest N–O distance, with those two atoms (Barlow &
  Thornton 1983 criterion).
- Two N or O atoms closer than **2.2 Å** are neither a hydrogen bond nor a salt bridge (a clash, or an
  ion missing between them); the bound is applied before either test, so such a pair is not a residue
  pair's shortest salt bridge either.
- A **capped** chain end is not a charged terminus: an N-terminal N bonded to another residue (an
  acetyl or formyl cap's C) is an ordinary backbone donor, and a C-terminal residue whose C is bonded to
  another residue's N (an amide cap, NH2) has an ordinary carbonyl O.
- A residue pair that is a salt bridge is reported once as a salt bridge, not also as hydrogen bonds
  between its charged atoms (an N–O pair whose N is cationic and O anionic); hydrogen bonds between
  *other* atoms of the same two residues are still listed. Hydrogen bonds are per atom pair; backbone
  i→i+4 bonds within a helix are listed when the scope is one chain.
- Covalent bonds (for "antecedent" and "not bonded") are read from geometry, as the residue card's
  peptide-bond tag is: two heavy atoms of one residue within 1.9 Å, or the backbone link to another
  residue of the same chain (C–N peptide, O3′–P phosphodiester) within 1.9 Å. Hydrogens are ignored,
  water is left out, and an atom with alternate locations is read at its first. The chain's termini
  are its first and last amino-acid residues in the file, unless capped.

**Against a second implementation.** `tests/reference.py` writes `interactions` for the contact-map
chain pair of model 0 (its own role tables, antecedents by the 1.9 Å rule within a residue plus the
peptide and phosphodiester links, `NeighborSearch`), and `tests/validate.mjs` compares the viewer's list
(`__viewerDebug.polarInteractions`, histidine neutral): the atom-pair set of each kind must be identical
and every distance within 0.005 Å.

| run | chains | hydrogen bonds (viewer / ref) | salt bridges (viewer / ref) | largest distance difference | |
|---|---|---:|---:|---:|:--:|
| A — M13 virion tip | K–F | 1 / 1 | 0 / 0 | 5.2 × 10⁻⁷ Å | ✓ |
| B — MS2 maturation protein–coat | A–B | 3 / 3 | 0 / 0 | 5.7 × 10⁻⁷ Å | ✓ |
| C — phiX174 F–G | A–B | 4 / 4 | 0 / 0 | 7.3 × 10⁻⁷ Å | ✓ |
| AF3 fixture `hbdimer` | A–B | 2 / 2 | 0 / 0 | 1.2 × 10⁻⁶ Å | ✓ |

The review of 2.53.0 added the capped-terminus rule and the nucleotide-end roles to both implementations;
none of these runs or measured structures has a cap or a nucleic acid at an interface, and every number
above is unchanged (re-run: the three runs 57, 61 and 61 comparisons within tolerance; 1BRS's 670
interactions over all 21 chain pairs identical before and after). The new rules are checked on
hand-made models in the suite (`[r53 LB1]`, `[r53 W3]`), where `reference.py` gives the same pairs.

Stress round 4 added three rules to both implementations: the 2.2 Å lower bound, the phosphate oxygens
of TPO, SEP and PTR as anions, and a by-element O bonded to nothing but one P as an anion. None of the
three runs or 1BRS has a pair under 2.2 Å or a phosphate at the compared interfaces, and every number
above is unchanged (re-run on the build with the new rules: 57, 61 and 61 comparisons within tolerance,
the same tables line for line; `validate-experimental.mjs` all 20 checks, its tables identical). On the
AlphaFold 3 AURKA–TPX2 fixture (`tests/fixtures/published/ipsae-aurka-tpx2`, model 0), `reference.py`'s
`polar_interactions` gives, before → after: chain A with itself 304 hydrogen bonds and 16 salt bridges →
299 and 19 (pThr161 O1P, O2P, O3P now salt bridges with Arg53 NH1 2.538 Å, Arg128 NH1 2.721 Å and
Arg159 NH2 2.681 Å — five N–O hydrogen bonds folded into those three); AURKA–ATP (A–C) 9 and 0 → 7 and 1
(Lys35 NZ – ATP O1A 2.970 Å a salt bridge; Asp147 OD2 – ATP O2B 1.952 Å, a missing Mg, no longer
listed); AURKA–TPX2 (A–B) 12 and 3 and TPX2 with itself 22 and 0, unchanged. The viewer's
`__viewerDebug.polarInteractions` gives the same lists for all four chain pairs — every atom-pair set
identical, distances within 2 × 10⁻⁶ Å — and the suite checks the pT161 and ATP salt bridges
(`[x4 FA4-7 I1]`).

Beyond the pairs the validator compares, the two implementations were run against each other in pure
node and Python on model 0 of each run and on the measured structures, chain pairs and single chains
(the intra-chain case, helices included), with histidine neutral and charged: 1BRS A–D, B–E, C–F, A–C,
A, D; 2HHB A–B, A–C, A; 5CHA B–C; the three runs' K–F, K, A–B, A (histidine charged: 391 hydrogen bonds,
17 salt bridges), B — every atom-pair set identical, distances within 4 × 10⁻⁶ Å (single- against
double-precision coordinates).

**Against PDBePISA on barnase–barstar (1BRS).** `tests/validate-experimental.mjs` compares the three
barnase–barstar complexes of the asymmetric unit with the hydrogen bonds and salt bridges PISA lists for
them (`tests/fixtures/experimental/pisa-1brs.json`; Krissinel & Henrick 2007 — the same file the
atom-distance check above uses). PISA places hydrogens and uses its own cutoffs, so only what the
definitions guarantee is asserted: every residue pair PISA calls a salt bridge between Lys/Arg and
Asp/Glu groups (or a chain terminus) is a salt bridge here, and with histidine counted as charged every
PISA salt-bridge residue pair is. The hydrogen bonds are reported by criterion, not asserted.

| complex | salt bridges: viewer (His neutral / charged) · PISA residue pairs | PISA hydrogen bonds | found | part of a salt bridge here | over 3.5 Å | missed | viewer extra |
|---|---|---:|---:|---:|---:|---:|---:|
| A–D | 3 / 4 · 4 | 14 | 8 | 4 | 2 | 0 | 1 |
| B–E | 3 / 4 · 4 | 13 | 9 | 4 | 0 | 0 | 1 |
| C–F | 3 / 4 · 4 | 14 | 7 | 4 | 3 | 0 | 1 |

A–D, histidine neutral: hydrogen bonds Lys27 NZ – Thr42 OG1 2.949, Arg59 N – Asp35 OD1 2.877, Glu60 N –
Asp35 OD2 3.375, Glu60 OE2 – Leu34 N 2.836, Arg83 O – Tyr29 OH 2.652, Arg83 NH1 – Gly43 O 3.066, His102 O
– Asn33 ND2 3.221, His102 ND1 – Gly31 N 3.035, His102 NE2 – Asp39 OD2 2.805 Å; salt bridges Arg59 NH1 –
Glu76 OE1 2.965, Arg83 NH2 – Asp39 OD1 2.497, Arg87 NH2 – Asp39 OD2 2.926 Å (barnase first). The
differences, each by criterion: PISA's His102 NE2 – Asp39 OD2 salt bridge is a hydrogen bond here until
histidine is counted as charged; PISA's hydrogen bonds between the charged atoms of a salt-bridged pair
(Asp39 OD1 – Arg83 NH2, Glu76 OE1 – Arg59 NH1 …) are that salt bridge here; PISA's bonds at 3.50–3.81 Å
(Asp39 O – Arg83 NH1 3.745, Asp39 OD1 – Arg87 NE 3.807; in C–F also Gly43 O – Arg83 NH1 3.582 and Val45 O
– Ser38 OG 3.5004) are over this definition's 3.5 Å; and in each complex the viewer adds His102 ND1 –
Gly31 N (2.85–3.03 Å), His102 ND1 taken as an acceptor, where PISA's hydrogen placement protonates ND1
(a donor–donor pair, no bond). The asymmetric-unit crystal contacts A–B and A–C, also in PISA's list, are
not asserted: PISA's three A–B hydrogen bonds are over 3.5 Å or fail the Cα-side angle here (Arg110 N –
Ile109 O, C–N···O 59.5°), and its A–C salt bridge (Val3 N, the first modelled residue, – Asp8 OD2
3.689 Å) is found.

Run on 2026-11-26 with viewer 2.53.0: all 17 checks of `validate-experimental.mjs` pass (the 8 earlier ones and 9 for the three complexes); `validate.mjs` on the three runs above passes 57, 61 and 61 comparisons, the interaction rows among them. The `hbdimer` fixture is a single model, which `validate.mjs` cannot align, so it was run with model 0 copied as model 1 (44 comparisons, all pass).

## Ligand roles and metal coordination (added 2.54.0)

**What was wrong in 2.53.0.** Every N and O of a ligand counted as both donor and acceptor, so two
acceptors were called a hydrogen bond whenever they sat within 3.5 Å: on 2HHB each haem's pyrrole NB, NC
and ND were "hydrogen-bonded" to the proximal His NE2 (3.1–3.4 Å; twelve such bonds over the four
chains) though they are bonded to the iron and carry no H; on the AlphaFold 3 Aurora A–TPX2 model the ATP
phosphate O2A to Asp147 OD2 (2.94 Å) and Asn134 OD1 (3.42 Å), and O2G to Asp147 OD1 (3.47 Å), were
called hydrogen bonds — phosphate and carboxylate O are both acceptors, and in the model they are
bridged by the two Mg²⁺, which were not shown at all.

**Ligand roles (heavy atoms only).** A ligand's N or O takes its part from its covalently bonded heavy
atoms (the 1.9 Å rule above) and their bond lengths:

- within its metal's coordination distance (below) of a metal **of its own residue** → no part (haem's
  NA–ND, 2.0–2.2 Å from their Fe). A metal ion of another residue does not take the part away;
- N with three or more heavy neighbours → no part;
- nitrile N (one carbon neighbour, C≡N ≤ 1.20 Å or N–C–X within 20° of straight) → acceptor only. The
  straightness test was added because the AlphaFold 3 nirmatrelvir nitrile is 1.239 Å long;
- O with two heavy neighbours (ether, ester, ring O, bridging phosphate O) → acceptor only;
- O whose one neighbour is P or S → acceptor only; a phosphate O is also an anion (as before);
- O whose one neighbour is ≤ 1.30 Å away (carbonyl, nitro, N-oxide) → acceptor only; when that neighbour
  is a carbon carrying a second such O, a carboxylate: acceptor and anion;
- O whose one neighbour is > 1.30 Å away (hydroxyl), O with none, and N with one or two neighbours →
  donor and acceptor (an amide NH cannot be told from an imine N, nor a pyrrole-like ring N from a
  pyridine-like one, without hydrogens), marked "by element" as before.

A modified residue bonded into its chain keeps the 2.53.0 reading (both ways), and the amino-acid,
nucleotide and phospho tables are unchanged, so `validate.mjs` and `reference.py` are untouched.

**Metal coordination.** A metal atom — Mg, Mn, Fe, Co, Ni, Cu, Zn, Ca, Na, K, Cd, Hg, Sr, Ba, Li in any
residue, or any other metal standing alone as a single-atom ion — and an N, O or S of a different
residue, between 1.5 Å and the metal's cutoff: Mg 2.6, Mn 2.7, Fe 2.7, Co 2.7, Ni 2.7, Cu 2.7, Zn 2.7, Ca
3.0, Na 3.0, K 3.2, Cd 2.9, Hg 3.0, Sr 3.1, Ba 3.3, Li 2.5 Å, other metals 3.0 Å. The cutoffs are the
viewer's own: about 0.5 Å above the usual metal–donor bond lengths in protein metal sites (roughly
2.0–2.2 Å to O or His N for Mg, Mn, Fe, Co, Ni, Cu, Zn, 2.2–2.4 Å to Cys S, 2.4 Å for Ca and Na, 2.8 Å
for K — the kind of values Harding (2006) *Acta Cryst.* D62, 678–682 surveys; its tables were not
re-checked for this release). What is checked is the result: the depositors' own metal sites below. Every atom pair is kept (a metal binds both O of an Asp: 1ATP Mn351 – Asp184 OD1
and OD2), not one per residue pair. A metal's bonds within its own residue (haem Fe–NA…ND) are not
drawn. Water is a partner only when the search includes water, which the viewer never draws, so on
screen a metal's water ligands are not shown. The lower bound is 1.5 Å, not the 2.2 Å of the polar
types: real metal–ligand bonds start at about 1.8 Å (1ATP Mn–water 1.848 Å, 1CA2 Zn–His119 ND1 1.910
Å), and the AlphaFold 3 Mg placed 1.620 Å from ATP O2G is drawn — the line shows where the model put it.

**Against the depositors' curated metal sites** (`validate-experimental.mjs`, section 5). Each file's own
`_struct_conn` `metalc` rows (chains and numbers as `auth_*`) against the viewer's metal lines on the same
metals, searched over every chain pair, with water included and without:

| Entry | Site | `metalc` rows | Found, same atoms | Largest distance difference | Extra lines on those metals |
| --- | --- | ---: | ---: | ---: | ---: |
| 2HHB | four haem Fe – proximal His NE2 (87 α, 92 β) | 4 | 4 | 0.0004 Å | 0 (the nearest water, 3.39 Å from the α1 Fe, is beyond 2.7 Å) |
| 1CA2 | Zn²⁺ – His94 NE2, His96 NE2, His119 ND1, water | 4 (3 without water) | 4 (3) | 0.0004 Å | 0 |
| 1ATP | Mn351 – Asp184 OD1/OD2, ATP O1B/O3G, 2 waters; Mn352 – Asn171 OD1, Asp184 OD2, ATP O2A/O2G, water | 11 (8 without water) | 11 (8) | 0.0004 Å | 0 (ATP O3B, 3.0 and 3.3 Å from the two Mn, is second-shell) |

The differences are the files' three-decimal rounding. On 2HHB no hydrogen bond has a haem pyrrole N at
either end (twelve in 2.53.0). All 27 checks of `validate-experimental.mjs` pass (2026-12-09, viewer
2.54.0 build).

**Predictions** (suite steps `[c54 C]`, `[c54 D]`; no `struct_conn`, so reported):

- *AlphaFold 3 Aurora A–TPX2 with ATP and two Mg²⁺* (`tests/fixtures/published/ipsae-aurka-tpx2`). Metal
  lines: Mg (chain D) – Asn134 OD1 2.266, Asp147 OD2 2.114, ATP O2A 2.116 Å; Mg (chain E) – Asp147 OD1
  2.167, ATP O2B 2.379, ATP O2G 1.620 Å — each Mg bridging the ATP phosphates and Asp147 as in the
  Mg₂ATP sites of crystal structures (compare 1ATP above). Mg D – ATP O2B (2.72 Å) and Mg E – Asp147 OD2
  (2.78 Å) are beyond Mg's 2.6 Å. The three acceptor pairs above are gone, so ATP–chain A goes from 7
  hydrogen bonds and 1 salt bridge to 4 and 1: Phe17 N – O3G, Glu84 O – N6, Ala86 N – N1, Glu133 O –
  O3′ remain, and Lys35 NZ – O1A (2.970 Å) stays the salt bridge.
- *AlphaFold 3 Mpro–nirmatrelvir* (`tests/fixtures/published/foldmetrics/af3_mpro_ligand`). The eight
  hydrogen bonds are unchanged, with the same donors: Phe140 O – N4, Gly143 N – N5 (nitrile), Cys145 N –
  N5, His163 NE2 – O4, His164 O – N3, Glu166 O – N2, Glu166 N – O1, Glu166 OE2 – N4 — the published
  binding mode (Owen et al. 2021, *Science* 374, 1586–1593). The lactam and amide N, each with two heavy
  neighbours, stay donor-and-acceptor; the carbonyl O and the nitrile N now only accept, and none of the
  eight needed them to donate.
- *2HHB, chain by chain* (crystal structure, no ligand restraint from PISA): besides the Fe – His lines
  and the twelve pyrrole bonds gone, each haem's propionate is now a carboxylate: Lys66 NZ – O1A (β2,
  2.944 Å, a hydrogen bond in 2.53.0) and Lys61 NZ – O1A (α1, 3.777 Å) and Lys66 NZ – O1A (β1, 3.996 Å)
  are salt bridges; His45 NE2 – O2D (α) stays a hydrogen bond (histidine neutral).

**Against PLIP** (Salentin et al. 2015, *Nucleic Acids Res.* 43, W443–W447; PLIP 3.0.1 with Open Babel,
run 2026-12-09 by `tests/plip-compare.py`, offline, not part of the suite). PLIP adds hydrogens and uses
angle criteria with them, its own cutoffs (hydrogen bond ≤ 4.1 Å donor–acceptor, salt bridge ≤ 5.5 Å
between charge centres, metal ≤ 3.0 Å), and analyses each ligand or ion as a binding site against the
protein and water only — never ligand against ligand. So residue and atom pairs are compared, not
distances:

- *1CA2*: the same four Zn²⁺ lines (His94 NE2, His96 NE2, His119 ND1, water 263). Full agreement.
- *2HHB*: the same four Fe – His NE2 lines. PLIP also lists Fe – NA…ND, the haem's own bonds, which the
  viewer leaves out by design. PLIP gives no hydrogen bond to any pyrrole N, as the viewer now does
  not. Its salt bridges are haem propionate – Lys61 (α1, α2), Lys66 (β1, β2) and His45 (α1, α2, PLIP
  charging His): the viewer finds the α1 Lys61, β1 and β2 Lys66 ones (N–O 3.78, 4.00, 2.94 Å); α2 Lys61
  is 5.17 Å between PLIP's charge centres and beyond the viewer's 4.0 Å N–O; His45 is a hydrogen bond
  here until histidine is counted as charged.
- *1ATP*: PLIP's metal lines are Mn351 – Asp184 OD1, OD2 and waters 447, 477; Mn352 – Asp184 OD2 and
  water 635 — all among the viewer's. PLIP lists no Mn – ATP line (ligand against ligand) and leaves
  out Mn352 – Asn171 OD1 (2.09 Å), which the deposited `metalc` rows and the viewer include. ATP's
  hydrogen bonds: seven of PLIP's eight are the viewer's (Ser53, Phe54 and Gly55 N, Glu121 O, Val123 N, Glu127
  OE2, PKI Ala21 N); PLIP's eighth, PKI Arg18 NH2 – O2′, is 3.92 Å, over 3.5 Å. The viewer adds Glu127 OE2
  – O3′, Glu170 O – O3′, Thr183 OG1 – N7 and PKI Arg18 NH2 – O3′, which PLIP does not list (not traced
  to a particular PLIP criterion; its angle test on placed hydrogens is the likely one). Salt bridges: Lys72 and Lys168 to the phosphates, in both. Neither calls Asn171 OD1 – O2A or
  Asp184 OD2 – O2A a hydrogen bond (2.53.0 did).
- *AlphaFold 3 Aurora A*: PLIP's metal lines are Mg D – Asp147 OD2 and Mg E – Asp147 OD1 and OD2; the
  viewer has the first two, not Mg E – OD2 at 2.78 Å (over Mg's 2.6 Å), and adds Mg D – Asn134 OD1
  (2.27 Å), which PLIP leaves out as it does Asn171 in 1ATP, and the four Mg – ATP lines PLIP does not
  look for. ATP's hydrogen bonds: PLIP's Glu84 O – N6, Glu133 O – O3′, Phe17 N – O3G and Ala86 N – N1 are
  the viewer's four; PLIP's Lys16 N – O1B (3.36 Å) fails the viewer's heavy-atom angle (C(15)–N···O
  86°), Gly18 N – O3B is 3.97 Å, and O2B – Asp147 OD2 is 1.95 Å — two O squeezed together around Mg E
  (2.38 and 2.78 Å from them), under the viewer's 2.2 Å floor. Neither calls the three acceptor pairs of 2.53.0 hydrogen bonds.
  Lys35 – phosphate is a salt bridge in both.

**What is not checked.** The ligand rules are not compared with a second implementation's bond orders
(no hydrogens are placed, so a deprotonated phenol, a protonated amine or an enol is read by its bond
lengths only); a ligand N bound to a metal of another residue keeps its part.

## Ligand-site PAE — not validated

The viewer's ligand-site table reports, for each ligand or ion group, the mean of the symmetrised PAE
(½(PAE[i][j] + PAE[j][i])) over every ligand token *i* against every token of every site residue *j*,
the site being the residues with a heavy atom within the cutoff (default 4.5 Å) of any ligand atom,
with ligand tokens found through the AlphaFold 3 `token_chain_ids` / `token_res_ids` arrays.

**None of the three validation runs contains a ligand or an ion** — all three are protein-only
predictions, with no `HETATM` record and no ligand in the job request; the validator now prints this
for each run. No comparison is therefore possible and none is claimed. Building a synthetic
ligand-bearing structure would validate the arithmetic against itself, not the viewer against an
independent reading of a real AlphaFold 3 file, so it was not done.

When a ligand-bearing run exists, the reference is: parse `*_full_data_*.json`, read `pae`,
`token_chain_ids`, `token_res_ids`; take the ligand's tokens as every index whose chain and residue id
match the ligand group (AlphaFold 3 gives one token per ligand *atom*, all sharing the residue id);
take the site with Biopython — residues with any heavy atom within the cutoff of any ligand heavy
atom, water excluded — and map each to its tokens by chain and residue id; report
mean over (i, j) of ½(PAE[i][j] + PAE[j][i]). Tolerance 10⁻³ Å, since this is an exact mean over a
matrix read from disk, not a sampled quantity. The site residue set should be compared as a set, as
the contact residue set already is.

## Interaction confidence (added 2.48.0)

The reference is the published implementation itself: DunbrackLab/IPSAE `ipsae.py`, version 4
(2026-01-03, commit 6174cf9, SHA-256 `10cf9b08c68c91e06cb28526cf2026f47a3980c9048fd3226d13e3304eaf1c27`),
run unmodified with numpy 2.0.2. `tests/validate-ipsae.mjs` runs it on every model of an AlphaFold 3
archive at PAE/distance cutoffs 10/10 and 15/15, drives the viewer headless on the same archive, and
compares every chain pair in both directions and on the combined row: ipSAE, ipSAE_d0chn, ipSAE_d0dom,
ipTM_d0chn, pDockQ, pDockQ2, LIS, the ipTM the model reported for the pair, and the counts n0res,
n0chn, n0dom, nres1, nres2, dist1, dist2. The reference prints the ipSAE family to 6 decimals and
pDockQ, pDockQ2 and LIS to 4, so the tolerance is half a unit in that place — for the ipSAE family
with 1 × 10⁻⁷ added, because the viewer keeps PAE as float32 and ipsae.py as float64, and a value on
a rounding boundary can print differently (a true 0.413344501 prints 0.413345 in the reference and is
0.413344481 in the viewer; 4 of the 304 650 values below sit on such a boundary). Counts must be equal.

Run on 2026-09-27, viewer 2.48.0 (commit 9f88c9f), on 31 of the user's 33 AlphaFold 3 server runs —
155 models of phage M13, MS2, φX174 and other complexes, 2 to 15 chains, 65 to 2 348 residues,
homomers and heteromers. The first eight, which found the two bugs below:

| Run | Chains | Residues |
| --- | ---: | ---: |
| M13 pVII–pIX | 2 | 65 |
| M13 pV homodimer | 2 | 174 |
| gp75–gp63–gp62 | 3 | 357 |
| MS2 pool | 4 | 1 143 |
| M13 pVI pentamer | 5 | 560 |
| M13 virion pVIII segment | 10 | 730 |
| gp63 × 14 | 14 | 1 540 |
| M13 virion round tip | 15 | 690 |

and 23 more — M13 assembly, initiation, hypothesis and follow-up pools (up to 11 chains and 2 164
residues), M13 pools 0001–0003 (up to 14 chains and 2 348 residues), MS2 and φX174 confirmations and
pools.

**304 650 comparisons, none outside tolerance** (117 900 on the first eight, 186 750 on the rest). The
largest difference in every score is the rounding of the reference's printed value; the reported ipTM
and every count agree exactly.

The two remaining runs, the 5× subcomplex (4 410 residues, 15 chains) and the pointy tip (3 045
residues, 15 chains), were not compared: ipsae.py evaluates its kernel with `np.vectorize` over the
whole N × N matrix for every chain pair, which there needs about 1 GB per model and hours of CPU. The
viewer scores the 4 410-residue model in under half a second. On that model the smallest inter-chain
PAE is 11.6 Å, so at a 10 Å cutoff every chain pair's ipSAE is 0 — a property of the prediction,
checked directly on its full_data file.

What the check found on the way, both now fixed:

- **pDockQ and pDockQ2 differed by up to 7.5 × 10⁻⁵.** The AlphaFold Server writes each atom's pLDDT
  twice — in `full_data`'s `atom_plddts` and, rounded, in the mmCIF B-factor column — and the two
  differ by up to 0.1 (63.98 against 63.9 on one of these runs). ipsae.py reads `atom_plddts`; the
  viewer had read the B-factors. The interface scores now use `atom_plddts` whenever it is loaded.
  Mean pLDDT and pLDDT colouring still use the B-factors, as the models' own record of it.
- **The model's ipTM was missing for most multi-chain runs, and the chain-pair table was mislabelled.**
  The server's `summary_confidences` lists `chain_ids` once per *token* (1 143 entries for the MS2
  run), and the viewer took it as one entry per chain: the chain-pair ipTM lookup failed for runs of
  three or more chains, and the chain-pair ipTM table under the PAE map labelled its rows with the
  first entries of that list — "A–A". Chain order is now taken from the list with repeats removed.

**Published predictions.** The same comparison was then run on real files other people have
published, which cover what the user's runs do not (`tests/fixtures/published/`, with provenance and
licences; the suite repeats it on every run):

| Prediction | Tool | What it adds |
| --- | --- | --- |
| barnase–barstar | ColabFold 1.6 | a real ColabFold scores file |
| barnase–barstar | AlphaFold Server | — |
| barnase–barstar | Boltz-2 | a real `.npz` PAE; chains named A and D |
| SARS-CoV-2 Mpro + nirmatrelvir | AlphaFold 3, run locally | a ligand; local file names |
| Aurora A–TPX2 (the ipSAE authors' example) | AlphaFold Server | a phosphothreonine tokenised atom by atom, ATP, two Mg²⁺ |
| a single-chain RNA (coqylight/boltz_dap) and RNase T1 with a ligand (amitashnanda/ESM3-Guided…) | Boltz-2 | real Boltz files with one polymer chain each, so they test loading, the RNA's pLDDT and the ligand handling, not the scores; checked locally, not committed (no licence given) |

**354 comparisons, none outside tolerance** — the ligand chains left out as ipsae.py leaves them out,
the phosphothreonine's Cα token chosen as it chooses it. The published Chai-1 example's PAE (saved
by its author; Chai-1 does not write one) and a locally run AlphaFold 2.3 model load and pair too,
but ipsae.py reads neither format, so they are not in the count. foldmetrics, the tool those examples
come from, prints its own ipSAE and pDockQ for five of them; eleven of its twelve values match the
viewer's to three decimals, and the twelfth, Chai-1's pDockQ (0.513 here, 0.504 there), differs
because Chai-1 writes pLDDT per atom and the viewer — like ipsae.py for AlphaFold 3 — takes the Cβ
atom's.

**Not covered by real data.** DNA and protein–nucleic-acid interfaces (a published Boltz RNA model
was loaded, but it is a single chain), and real Chai-1 or AlphaFold 2.3 files against ipsae.py, which
reads neither. The nucleic-acid d0 minimum is tested on nothing real.

To rerun:

```
node validate-ipsae.mjs path/to/ipsae.py fold_a.zip fold_b.zip …        # IPSAE_JOBS=4 by default
IPSAE_CACHE=ref.json node validate-ipsae.mjs …                           # keep the slow reference half between runs
```

## Rerunning

```
cd tests && npm install && npm test            # once; installs Playwright and verifies the vendored libraries
mkdir run && unzip -d run fold_x.zip -x "templates/*" "msas/*paired*"   # keep the unpaired .a3m for the MSA check
python3 reference.py run K 6                    # chain K, 6 Å; needs biopython and numpy
python3 reference.py run K 6 K F                # optionally name the two chains for the contact map and BSA
node validate.mjs run                           # or: node validate.mjs run fold_x.zip
npm run validate:experimental                   # PISA bonds, the 5CHA triad and the metalc sites; needs nothing but the suite's setup
plip-venv/bin/python plip-compare.py fixtures/experimental/1atp.cif   # optional: PLIP's view (install as its docstring says)
```

The validator prints the table above for your run, writes `run/validation.json`, and exits non-zero on
any disagreement.
