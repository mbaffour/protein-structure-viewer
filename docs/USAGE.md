# Usage guide

A task-oriented walkthrough of the viewer. For an overview see the [README](../README.md); for the
interpretation caveats see [`SCIENTIFIC-AUDIT.md`](../SCIENTIFIC-AUDIT.md).


## Contents

- [Tutorials](TUTORIALS.md) — six walkthroughs, start to finish, each ending in a file
- [Layout](#layout)
- [Composite figure](#composite-figure)
- [Publication checklist](#publication-checklist)
- [Figure finishing](#figure-finishing)
- [Contact and distance map](#contact-and-distance-map)
- [Getting structures in](#getting-structures-in)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Models tab](#models-tab)
- [Appearance tab](#appearance-tab)
- [Annotate tab](#annotate-tab)
- [Compare tab](#compare-tab)
- [Confidence tab](#confidence-tab)
- [Publish tab](#publish-tab)
- [Reproducible scenes](#reproducible-scenes)
- [Recipes](#recipes)
- [Working with large AlphaFold archives](#working-with-large-alphafold-archives)
- [Validation](#validation)
- [Troubleshooting](#troubleshooting)

## Layout

**Workspace (default on screens 1100 px and wider).** The tool tabs — Models, Appearance, Annotate,
Compare, Confidence, Publish — sit in a panel on the left that scrolls on its own; the 3D view, the
status line and the sequence strip stay pinned beside it on the right. The arrows button in the header
swaps the two sides, and the choice is remembered. The stage
grows to fill the window height, so a colour change, a label or an alignment is visible the
moment it is made. Drag the divider between the columns to give the panel more or less room
(tables inside it scroll sideways when it is narrow); double-click the divider, or press Enter
on it, to reset the width. The panel button in the header switches to the **stacked layout**,
the single column, and back; the choice is remembered on this browser. Full screen still
expands the 3D view alone. Screens narrower than 1100 px always use the stacked layout.

## Getting structures in

Files downloaded from the AlphaFold Database pair up on their names: drop `AF-P69905-F1-model_v6.cif`
together with `AF-P69905-F1-predicted_aligned_error_v6.json` and the PAE is attached, exactly as when
you fetch the accession.

**Drag and drop.** Drop files anywhere on the page — the drop target is the whole window, not just
the upload card. Several archives can be dropped together.

**File picker.** The **Choose model files** control accepts `.pdb`, `.cif`, `.mmcif`, `.json`, `.npz`,
`.csv`, `.a3m` and `.zip`, multiple at a time.

**Fetch by identifier.** Type an ID and press **Fetch**:

| Input | Resolves to |
| --- | --- |
| `1ubq`, `7cn3` | `files.rcsb.org` — the mmCIF for that PDB entry |
| `P69905`, `P0DTC2` | AlphaFold DB — the current model for that UniProt accession |
| `AF-P0DTC2-F1` | AlphaFold DB — that specific entry and fragment |

AlphaFold DB entries are resolved through the EBI API rather than by guessing a file name, so the
current model version is always used, and the entry's predicted-aligned-error file is pulled in with
the coordinates when it is available. A fetched model joins the view as an opened file does: it becomes
the current model (in the synchronized multi-view, the primary panel's, and the status says so) and
cancels an armed *Measure to…*. When the request cannot reach the server at all — offline, or blocked
— the status says *Could not reach the PDB (1ubq) — check the network and the id* (or *AlphaFold DB*);
an entry the server does not have says so in its own words. A file opened or fetched while a figure is
rendering waits for the figure to finish (*Export in progress — 1brs.cif will load when it finishes*),
so the image and its legend show the same models; so does *Load scene JSON*. Exports themselves take
turns: while one renders the other export buttons are off, and a press that gets through is refused
(*An export is still rendering · wait for it to finish, then press again*). An export stops *Cycle
models* as it starts, and ← → and C do nothing until it has finished, so the image, its labels and its
legend are all of one model.

**Confidence and ranking metadata.** Drop these alongside (or inside) your models and they attach
automatically by file-name matching:

- `*_confidences.json` / `*_summary_confidences.json` (AlphaFold 3) — pTM, ipTM, ranking score,
  fraction disordered, clash flag, PAE, chain-pair ipTM, chain-pair minimum PAE
- `ranking_debug.json` (AlphaFold 2) — model order and per-model ranking confidence
- `ranking_scores.csv` (AlphaFold Server) — seed/sample ranking scores, converted to ranks
- `<job>_scores_rank_001_<model>_seed_000.json` (ColabFold 1.5+) — pLDDT, PAE, pTM, ipTM, and for
  complexes ColabFold's own ipSAE, pDockQ and pDockQ2; pairs with `<job>_unrelaxed_rank_001_…pdb` and
  `<job>_relaxed_rank_001_…pdb`, and the rank is read from the name
- `confidence_<name>_model_0.json` and `pae_<name>_model_0.npz` (Boltz) — ranking score, pTM, ipTM,
  per-chain-pair ipTM and the PAE; pairs with `<name>_model_0.cif`. Model 0 is rank 1. The `plddt_`
  and `pde_` files are recognised but not needed: pLDDT is in the model's B-factors
- `scores.model_idx_0.npz` (Chai-1) — aggregate score, pTM, ipTM, per-chain-pair ipTM and the clash
  flag; pairs with `pred.model_idx_0.cif`. Samples are ranked by aggregate score within one archive.
  Chai-1 files carry no job name, so zip each run's folder (or drop one run at a time) to keep runs
  apart. Chai-1 does not write its PAE matrix to disk, so its models have no PAE map — unless you saved
  it from `run_inference`'s candidates as `pae_model_idx_N.npz` (key `pae`), which pairs with
  `pred.model_idx_N.cif`
- `pae_<model>.json` and `confidence_<model>.json` (AlphaFold 2.3 run locally) — the PAE, pairing with
  `unrelaxed_<model>.pdb`/`.cif` and `relaxed_<model>`, where `<model>` is `model_1_multimer_v3_pred_0`
  and the like; `ranking_debug.json` gives the ranks

**Which residue a PAE row is.** AlphaFold 3 lists the chain and residue of every row. For the other
tools the viewer works it out from the model: one row per polymer residue and one per heavy atom of a
ligand (how AlphaFold 3 and Boltz-2 tokenise), or one per residue (ColabFold). The layout is used only
when its length is exactly the matrix size; otherwise the PAE is still drawn but not matched to
residues, and the line under the map gives both counts.

**A file of several models.** A PDB with several `MODEL` blocks (an NMR ensemble, MD snapshots) or an
mmCIF whose atoms carry several `pdbx_PDB_model_num` values opens as one model per model, a collection
named after the file (*2k39.pdb · model 3*), as the models of a predictor archive do: on an empty page
one at a time, every model after the first read only when it is first shown, and from there Model
order, Cycle models, *Align visible*, the RMSF, the RMSD matrix (up to its limit) all treat them as
models. Each model keeps the file's header records or categories, so it is still read as the NMR (or
crystal) structure it is. A fetched NMR entry — the PDB serves every entry as an mmCIF — opens the same
way, each model carrying the identifier. Up to 100 models are read; past that the status and the notice
say how many were left out. A share link names each model by its number, so a recipient's fetch matches
model 3 to model 3. Two cases are still read as one model, and the import says so: a multi-model file
inside a ZIP (a PDB as its first model, an mmCIF as every model's atoms together — open the file on its
own to read each model), and an mmCIF whose atom rows wrap across lines. A one-model file opens as it always did. Before 2.53.0 a multi-model PDB
opened as its first model alone, without a word, and a multi-model mmCIF as one model with every
model's atoms on top of each other.

**What the import notices.** The notice below the upload card also says when a file is not quite what
it seems: a chain id used by two different chains (a PDB that writes chain A again after its own `TER`,
an mmCIF with the polymer atoms of one author chain id under two polymer `label_asym_id`s) — the second
copy is shown as `A_2`, the third `A_3`, so it is counted, coloured, listed and written to FASTA as a
chain of its own rather than merged into the first (Go to, Fit on, Compare these positions and the HTML
report take `A_2` as they take `A`); a file that ends inside its atom table (*may be
truncated*), or an mmCIF whose entity table names a chain with no atoms; and an mmCIF whose atom table
has no rows (*No atoms could be read*). A file of water alone loads, and the status and Composition say
*Water only — nothing to draw* (water is never drawn).

Anything the viewer cannot interpret is skipped and reported in the red notice below the upload card.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| <kbd>←</kbd> / <kbd>→</kbd> | Previous / next model, shown one at a time (while a label is active they move the label instead) |
| <kbd>L</kbd> | Open the label editor at the selected residue |
| <kbd>M</kbd> | *Measure to…*: the distance from the selected residue to the next residue you click — Cα–Cα, or the closest heavy atoms when the residue card's *Measure* choice says *closest atoms* |
| <kbd>Enter</kbd> / <kbd>Esc</kbd> | In the label editor: add or update the label / close it without changes |
| <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> | Move the active label 8 px (<kbd>Shift</kbd>: 1 px) |
| <kbd>Delete</kbd> / <kbd>Backspace</kbd> | Remove the active label (or the active measurement or annotation text) |
| <kbd>Esc</kbd> / <kbd>Delete</kbd> / arrows (Draw) | With the Draw toolbar: <kbd>Esc</kbd> goes back to Select, then lets go of the selected shape; <kbd>Delete</kbd> removes the selected shape; the arrows nudge it 1 px (<kbd>Shift</kbd>: 10 px); <kbd>Enter</kbd> edits selected text — while the focus is on the view, the toolbar or the list of shapes, so a tab, slider or the sequence keeps its own keys |
| <kbd>Shift</kbd> + drag | Draw a box over the model: the residues inside are highlighted, and the popover labels them all (<kbd>Enter</kbd>) or keeps the highlight (<kbd>Esc</kbd>) |
| <kbd>C</kbd> | Start or pause automatic cycling |
| <kbd>F</kbd> | Fit every panel to what it displays |
| <kbd>S</kbd> | Start or stop spinning |
| <kbd>Shift</kbd> + <kbd>F</kbd> | Toggle full screen |
| <kbd>X</kbd> / <kbd>Y</kbd> / <kbd>Z</kbd> | Rotate 90° about that axis (<kbd>Shift</kbd> reverses) |
| <kbd>Shift</kbd> + <kbd>R</kbd> | Reset orientation to the file's coordinate frame |
| <kbd>1</kbd>–<kbd>6</kbd> | Jump to Models / Appearance / Annotate / Compare / Confidence / Publish |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Z</kbd> | Undo the last label, selection, measurement or annotation change (add <kbd>Shift</kbd> to redo) |
| <kbd>?</kbd> | Open in-app help |
| <kbd>Esc</kbd> | Cancel an armed *Measure to…*; close the label editor or let go of the active label; otherwise close help, leave *Drag to select*, leave full screen, or stop measuring or drawing; with none of those, clear the selected residue and its marker |

Shortcuts are suppressed while you are typing in a text field or a select, and while the help dialog is
open: there <kbd>Esc</kbd> only cancels the edit or closes help, and leaves full screen, *Drag to
select*, measuring and drawing as they were. A switch, checkbox or colour well does not hold them back
— after a click on one, <kbd>?</kbd> still opens help — and keys a control uses itself stay with it:
the arrows of a slider, a tab button, the panel divider, the residue card and the box popover never
also step to another model.

## Orientation

The toolbar's **↻ X**, **↻ Y** and **↻ Z** buttons (and the <kbd>X</kbd>, <kbd>Y</kbd>, <kbd>Z</kbd>
keys) rotate the view by exactly 90° about that axis; hold <kbd>Shift</kbd> to go the other way.
**Reset** (<kbd>Shift</kbd>+<kbd>R</kbd>) returns to the orientation of the coordinate file. With the
synchronized multi-view on, every panel turns together. This is how to make a front, side and top
panel of the same model that line up exactly.

## Models tab

- **Source** filters to one loaded archive. **Find models** filters by name or stoichiometry.
- **View mode** switches between overlaying every shown model and displaying one at a time. A
  structure fetched by ID joins the view in whichever mode it is in. Files you open do the same, and
  the first model they add becomes the current one — the one shown in one-at-a-time mode — and the
  status line names it (`Loaded 2 models from 1 source · showing hbdimer / hbdimer_model_0.cif`). A
  second copy of a file already open is named `1brs.cif (2)`.
- **Model order** sorts by load order, ranking score, or mean pLDDT. Models without the chosen score
  sort last. An archive's models are read only when first shown, so under mean pLDDT the ones not yet
  viewed read *Not yet ranked*, follow the ranked models, and are counted in the status bar
  (*· 4 not yet ranked*); show one and choose the order again to place it.
- **Cycle models** steps through the currently filtered, visible models at the chosen interval.
  Navigation (*Current model*, ← →, Previous/Next) and cycling switch the view to one at a time; the
  status line says so when it leaves an overlay, and the mode is remembered like a choice made in
  *View mode*. In the synchronized multi-view they change the model in the primary panel instead.
  Cycling needs a shown model: after **Hide all** the button is off, and the view itself says *All
  models are hidden* with a **Show all** button.
- Each row has its own visibility switch, mean pLDDT readout, colour picker, and remove button.
  Changing a row's colour switches the colour scheme to *Per structure* so the change is visible.
  Models take twelve distinct colours in the order they are opened; past twelve further colours are
  generated (hues a golden angle apart, kept at 3:1 contrast or more against white), and a colour a
  model on the page already has is passed over (the *Model* key on the view names every shown model).
  **Remove** takes the model's labels, selections, measurements and annotations with it, closes the
  residue card and clears the selected residue if they were on that model, drops the alignment and
  comparison it was part of, closes any comparison panel showing it, and says *Removed …* (`· its panel
  closed`); with no model left, *Drag to select*, measuring and drawing turn off.
- **Clear all** removes every model and everything made on them. It cannot be undone, so it asks
  first whenever there are two or more models, or any label, selection, measurement, annotation,
  domain or saved view; one bare model clears at once. Analyses go with the models (ligand sites,
  model agreement, the RMSD matrix, a loose alignment, renamed legend entries), and the next models
  never inherit them; custom chain colours stay, as a preference.
- Long lists are paged: **Show more** adds another 60 rows.

**Display names.** **Rename** on a model row sets the name that badges, captions, the confidence
table, annotation names, and the report show. The file name stays underneath as the identifier that
scene manifests and saved views match on, so renaming never breaks a restore. Clear the field to go
back to the file name.

**Composition of the current model** lists each chain with its residue count, residue range, mean
pLDDT and colour, and **Shown** and **Faded** switches. The colour is a picker, not only a key:
click it to give that chain whatever colour the figure needs — applied at once in the viewer, the
synchronized panels, the sequence strip, the legend, every export and the report — double-click it
to hand that chain back its palette colour, and **Reset chain colours** to hand them all back.
Setting a colour switches the view to chain colouring, so you see the change you just made. The
colours are part of the scene: the autosaved session, session and scene files, and share links
all bring them back.
Unticking a chain hides it everywhere — viewer,
synchronized panels, PNG and SVG exports, the surface — while the sequence strip keeps the row, dimmed
and marked *hidden*, so you still see what is missing. **Show all chains** restores them. The line
underneath counts ligands and ions by residue name (HEM ×4, ZN ×2 …); water is never counted. Hidden
chains are stored in scene JSON, carried by share links, and respected by the report. A file of
ligands and ions alone has no table: the line reads *No polymer chains (ligands and ions only)*, and
it is given no pLDDT (a file without a header is otherwise read as a prediction, as ColabFold and
AlphaFold write none).

Under the table, a line gives the **stoichiometry** (entities with their chains and lengths) and the **Cα extent** (the exact maximum Cα–Cα distance, or a lower bound marked ≥ above 6 000 residues) and **radius of gyration**, both in
nanometres, so a capsid diameter or a filament length is read off directly.

**Download FASTA** writes the sequences of the displayed models, one record per chain. Headers carry
the model's display name, chain, length and — for models with pLDDT — the chain's mean pLDDT. The
letters are the residues the model has; where its numbering has a gap (a loop left out of the model)
the header lists the observed ranges, `observed=1-63,66-89`, so the joined sequence is not mistaken for
the protein's.
Standard amino acids and nucleotides get their single-letter codes; anything else is X.

## Appearance tab

Representation (cartoon / sticks / spheres / lines), colour scheme, projection, background, and
motion.

**Presets** at the top set several controls at once: **Thesis figure** (white background,
orthographic cartoon, legend on exports, 1800 × 1200 at 2×), **Dark slide** (dark background,
perspective, colour by chain) and **Confidence review** (pLDDT colouring with the legend, every residue
shown, ligands as sticks). Nothing is locked; adjust any control afterwards.

**Ligands and ions** decides how hetero groups are drawn — AlphaFold 3 ligands, cofactors, ions and
glycans, or the ligands in an experimental structure: sticks with small spheres (default), spheres
only, or hidden. Water is never drawn. Cartoon mode alone would hide all of them. A modified residue bonded into its chain — a phosphothreonine or selenomethionine written as
HETATM — is not a ligand: it is drawn, counted and written (as its parent's letter) with its chain.

**Surface** adds a molecular surface — translucent or opaque — coloured by the current scheme, on top
of the representation. Combined with *Residue charge* or *Hydrophobicity* it gives the familiar
electrostatics-style view of a binding face without any external calculation (it is a property map,
not a Poisson–Boltzmann potential; say so in the legend). Hidden low-confidence residues and hetero
groups are left out of the surface. Panels and exports build the same surface. Models above forty
thousand atoms are skipped with a message, because the surface calculation would stall the page.

Notes on the colour schemes:

- **pLDDT** colouring uses the standard AlphaFold bands and reveals the legend under the viewport.
  It reads the B-factor column, so it is only meaningful for files that carry pLDDT there. A model
  without confidence scores — any structure fetched from the PDB — keeps its own model colour instead,
  in the view, the strip, every export and the report, so crystallographic B-factors are never shown
  as pLDDT. A structure opened from a local file is treated as scored if its B-factor column holds
  values, so check what an experimental file you open yourself is being coloured by. With no scored
  model shown, the legend under the viewport says so (*No pLDDT in 5cha.cif (experimental) — drawn in
  the model colour*). That line is a note for you, not a key: it is not printed on exports, and the
  publication checklist does not ask for a legend for it.
- **Per entity** gives every copy of one protein (or nucleic acid) one colour, so a sixty-copy capsid
  shows its two or three distinct proteins; the legend names each entity with its name or a Greek letter,
  its copy count, chains and length (*Barnase ×3 · A, B, C · 110 aa*), abbreviating with `+N more` past
  twenty entities. The composition table carries the same line. An entity takes its name from the file —
  an mmCIF's `_entity.pdbx_description`, a PDB's `COMPND MOLECULE:` (all-capitals names in sentence
  case) — where no other entity shown has the same name; otherwise, and with no name, its Greek letter
  (*Figure labels* still renames it). The legend key, its text starter and the figure legend say which
  chains each entity is (*Barnase ×3 (A, B, C)*). With **several models shown together** (an overlay,
  the synchronized panels, a figure of several), entities are identified across them: a chain of one
  model and a chain of another are one entity by the same rule two chains of one file are (below) —
  barnase in 1BRS and in a prediction of it share one colour and one key entry, *Barnase · 1brs A, B, C;
  pred A* — and different proteins never share a colour. A point mutant shown with its wild type is the
  wild type's entity (T4 lysozyme L99A and the wild type are one entity in Per entity colouring), since
  two chains differing at a few residues pass the 95 % rule below. A rename saved by a scene from before
  2.53.0, which keyed an entity by its letter and copy count (`α ×3`), still applies to that entity. Past the palette's twelve colours further ones
  are generated, so no two entities (or chains) shown share one; the Okabe–Ito palette has eight, so with
  it on colours repeat past eight, and the status and the publication checklist say how many share one.
  What counts as one entity:
  - **An mmCIF file that lists its polymer entities** (`_entity_poly`, as every PDB entry and the
    AlphaFold DB, AlphaFold 3 server, Boltz, Chai-1 and AlphaFold 2 multimer mmCIF files do) is taken at
    its word: chains named for one entity are one entity, however much of each copy was built — 1BRS is
    barnase ×3 and barstar ×3 although its copies end at different residues. The table is used when it
    names every polymer chain of the model (otherwise the rule below decides for all of them), and two
    of its entities whose copies read exactly the same observed sequence are shown as one, through any
    chain of such links (entity 1 reads as a copy of 2, and 2 as a copy of 3: all three are one) — the
    AlphaFold 3 server gives every chain an entity of its own, so a homopentamer would otherwise read as
    five entities. Comment lines (`#`) inside or between the file's tables are skipped. Ligands and
    water are never entities here.
  - **Otherwise** — a PDB file (ColabFold's, for one), or an mmCIF of atom records alone — chains are
    grouped by their observed sequence. Two chains of the same kind (protein, or nucleic acid) are one
    entity when the shorter has at least 80 % of the longer's residues and either its sequence is an
    unbroken stretch of the longer's (copies whose disordered ends were built to different lengths) or,
    over the residue numbers both chains have (at least 80 % of the shorter's), at least 95 % carry the
    same residue (a copy with a disordered loop left out, a point mutant). Two chains that merely share a
    short motif are never one entity. Across models the same rule decides; within one model a file's
    entity table, where it has one, still decides.
  - Entities are lettered α, β, γ … ω, then α′, β′ …, in order of first appearance in the file (the
    chain whose first atom comes first is α, whatever its id), and an entity's length is its longest
    observed copy.
  - Limit: the comparison is of one-letter sequences, so two entities that differ only by a
    modification the one-letter code hides — a phosphorylated and an unmodified copy (TPO reads as T),
    a selenomethionine and a methionine form — read as one entity, from a file's table as by sequence.
- **Per chain** colouring assigns a palette colour in sorted chain order, so chain A is the same
  colour in every model, every synchronized panel, the sequence strip, the exported legend, and the
  report — unless you choose otherwise: the colour picker on each row of the **Composition** table
  (and, while this scheme is active, on each chain row of *Publish → Edit figure labels*) overrides
  the palette for that chain everywhere those surfaces read it. The
  legend under the viewport names every chain, wrapping onto as many rows as it needs; past twenty
  chains it names the first nineteen and ends with `+N more`, and the generated figure legend text
  names them all. A chain switched off in Composition is not in the key. In overlay mode with
  per-structure colouring the legend names the models instead, the same way: every model up to twenty,
  then `+N more`.
- **Cα deviation after alignment** colours each residue by the distance between its Cα and the
  matched residue of the reference once you have used *Align visible* (Compare tab): under 1 Å blue,
  1–2 Å green, 2–4 Å yellow, 4–8 Å orange, 8 Å and above red; residues the alignment did not match
  are grey. The reference model shows its mean deviation across the aligned models. Before an
  alignment everything is grey: the status line and the legend under the viewport say to align first,
  and, as for model agreement, that note is screen-only — an export prints no band key over grey.
- **Distance from selected residue** colours every residue of the selected residue's model by the
  distance of its closest heavy atom to that residue (the `min_heavy_distance` of the card's
  *Distances CSV*): ≤4 Å dark blue, 4–6 Å blue, 6–10 Å light blue, 10–20 Å pale blue, over 20 Å light
  grey (`#d1d5db`, dark enough to read on white paper); the residue itself is orange (`#f97316`, the
  Annotate highlight colour, the same in either interface theme so an export does not depend on it),
  and other models, ligands and water are grey.
  Click a residue first — with nothing selected everything is grey and the status says *Click a residue
  first*, until a click answers it with *Coloured by distance from GLU57 · B*; selecting another residue recolours at once. The sequence strip follows, the legend names the
  residue (`Distance from GLU57 · B`), and the methods text gains a sentence defining the bands. Scenes,
  sessions and share links keep the scheme, but not the selection (they never have), so a restored
  scene or a saved view is grey until you click the residue again.
- **Sequence spectrum** runs each chain from blue at its N-terminus to red at its C-terminus, by the
  residue's place in the chain; the sequence strip and its letters are painted from the same colours,
  and so are the HTML report's view and strip. The legend under the viewport shows the ramp
  (*N-terminus → C-terminus, per chain*); exports carry no key for it.
- **Residue charge**, **Hydrophobicity (Kyte–Doolittle)**, **Residue type**, **Amino acid** and
  **Secondary structure** colour by what the residue is rather than by model or confidence. Charge:
  Lys and Arg blue, His light blue (partial), Asp, Glu and nucleotides red, everything else grey.
  Hydrophobicity runs from hydrophilic blue through white to hydrophobic orange on the Kyte–Doolittle
  scale. Residue type groups hydrophobic, aromatic, polar, positive, negative, Gly/Pro/Cys and
  nucleotides. Amino acid uses the RasMol colours. Secondary structure shows helix, strand and loop
  as assigned in the file or by the renderer. Each has a legend and colours the sequence strip too.
- **Model agreement (Cα RMSF)** colours each residue by how much its Cα position varies across the
  models you aligned with *Align visible* (Compare tab): under 0.5 Å blue, 0.5–1 Å green, 1–2 Å
  yellow, 2–4 Å orange, 4 Å and above red; residues present in only one model are grey. Where
  *Cα deviation* compares one model to a reference, this asks the whole run at once. Residues are
  matched through the same pairing the superposition used, so models that number their residues
  differently — an AlphaFold DB model with its initiator Met beside a crystal structure without it —
  are compared residue for residue; values are reported in the reference's numbering. **Download RMSF
  CSV** in the Compare tab writes the values per residue, how many models each residue was found in,
  and the models used. Before an alignment every residue is grey: choosing the scheme says *Model
  agreement stays grey until you align: Compare → Align visible*, and the legend under the viewport says
  the same. Like the pLDDT note above, that line is screen-only — never printed on an export.
- **Low confidence** hides residues below pLDDT 50 or 70 — in the viewer, in every synchronized
  panel, and in every PNG and SVG export, so a figure without disordered tails takes one click. The
  sequence strip dims the hidden residues and its title says what is hidden. The setting is stored in
  scene JSON. It applies only to models that carry pLDDT.
- **Transparent** background is the right choice for figures that will be composited; PNG export
  preserves the alpha channel.

Appearance choices — style, colour scheme, projection, outline, label style, background, hetero
groups, depth cueing, surface, the Okabe–Ito palette and *Low confidence* — export settings (the
legend on exports included), and animation speeds are remembered in the browser between sessions.

## Annotate tab

**Inspecting.** Click any atom to see its model, residue, chain, atom name, and pLDDT. Clicks pick
the nearest atom within a few pixels, so a click on a cartoon ribbon lands on the closest Cα.
Hovering shows the nearest residue in the status bar without clicking.

**Go to.** Type a residue in the *Go to* field — `B:45`, `B45` (as the card and the labels write
`HIS57 · B`), `45B`, or plain `45` for any chain — and press **Go** or <kbd>Enter</kbd>. It lands on the
residue's Cα, or a nucleotide's C1′ — the atom its marker, card and pLDDT read. An insertion code follows the number: `H:100A`, or `100A` when the
model has a residue 100A and no chain A (otherwise `100A` still means chain A); a plain `100` is the
residue without one. A chain is matched as typed, ignoring case only when no chain has exactly that
name. Residues told apart only by an insertion code — 100, 100A, 100B in Kabat-numbered antibodies —
are separate cells in the sequence strip and keep their own labels, card and marker, from a PDB or an
mmCIF file alike; a scene, session
or share link records the code (`"icode": "A"`) only where there is one. The residue is selected as if clicked (the label field fills in, and
a drawing or measurement in progress takes it as a point), the camera zooms to it, and the strip
marks it. A residue card left open at another residue closes, as it does for a click on the view.

**Sequence strip.** Under the viewer, each chain of the displayed model is drawn as a row of residues
coloured by pLDDT (or by chain, when that colouring is on), with residue numbers along the bottom.
Hover to read a residue, **click** to select it — the label editor opens at the residue in the
viewer, ready for a label — **drag** across a range to fill the model, chain, and range fields of *Selections*, and
**double-click** to zoom the camera to that residue. Labelled residues carry a small marker above
their cell and highlighted ranges are underlined in the highlight colour, so the strip doubles as an
index of your annotations. In **overlay** mode the strip shows one row per displayed model and chain,
active model first, so the pLDDT of competing predictions lines up residue by residue; one-at-a-time
and side-by-side views show the active model alone. Hovering the PAE heatmap in the Confidence tab
marks both residues of the pair on the strip in magenta. *Hide sequence* collapses it; the choice is
remembered. Very large sets show the first twenty-four rows, and the strip draws at most eight models
at once: with more shown its title says so (*first 8 of 10 models*).

**Sequence letters.** Open *Sequence letters* under the strip to read each chain's one-letter
sequence, fifty residues a line in blocks of ten with the first residue number of each line in the
gutter. Every letter is a chip in the current colour scheme, so charge, hydrophobicity or pLDDT can be
read residue by residue; hidden low-confidence residues are faded. Click a letter to select that
residue (the label field fills in), and **Copy** puts the chain's sequence on the clipboard. The
letters are the strip's keyboard way in: each chain is one <kbd>Tab</kbd> stop, the arrow keys walk the
letters (↑ ↓ a line of fifty, <kbd>Home</kbd> and <kbd>End</kbd> the ends) without stepping through the
models, and <kbd>Enter</kbd> or <kbd>Space</kbd> picks the residue as a click does. The strip
cells also print their letters when the window is wide enough for them. *Download FASTA* in the Models
tab writes the same sequences to a file.

**Undo and redo.** <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> undoes the last change to labels,
selections, measurements, or figure annotations — additions, removals, text or colour edits, nudges,
and clears — as well as a model's fade, *Emphasise*, *Use medoid*, a renamed legend entry and *Colour
by MSA*, and <kbd>Shift</kbd> with it redoes. The Undo and Redo buttons beside the residue
readout do the same. Sixty steps are kept. Loading a scene or *Clear all* starts a fresh history.

**Labels.** Click a residue in the viewer — or pick one in the sequence strip or the sequence
letters — and a small label editor opens beside it, naming the residue and holding the suggested
label (`ALA45 · A`) already selected: type over it and press <kbd>Enter</kbd>, or <kbd>Esc</kbd> to
close it without changes. A residue that already has a label opens with its text, **Update** and
**Remove**. Click an existing label, callout text or corner title without dragging it to edit its
text the same way. <kbd>L</kbd> opens the editor for the residue already selected (after *Go to*, for
instance). The editor follows the residue as the view turns; clicking elsewhere in the view,
scrolling, switching models, clearing labels or undoing closes it without changes. While drawing a
figure annotation or measuring, clicks keep doing that and the editor does not open. The panel's
field and **Add or update** still work as before.

**The residue card.** The editor that opens at a residue is also its card. Above the label field it
says what the residue is, in two short lines: `GLU57 · chain B` (and the model's name when more than
one model is loaded), then `pLDDT 94.8 · α-helix · 7 residues within 4.5 Å`. The pLDDT is the Cα's
and appears only for a model with confidence scores; the secondary structure (α-helix, β-strand or
loop) is the one 3Dmol assigned to the Cα, and is left out for a model whose file gave it none; the
neighbour count is the proximity tool's own count for that residue (see *Nearby residues* below) —
residues with any heavy atom within its *Within (Å)* cutoff, 4.5 Å unless you change it — so the card
and **Highlight nearby residues** always agree; changing the cutoff recounts an open card and its
contacts list. The cutoff runs from 2 to 12 Å: a value outside that is set to the nearest end, in the
field as well as in the count. Nothing on the card is saved. The card never runs past the bottom of the view: when it
is taller than the view (a phone, five or six panels), it scrolls; at a desktop size the contacts list
is kept short enough that the card's buttons stay in view. It closes when its residue is no
longer drawn — its model or chain hidden, or cut by *Low confidence*.

**A ligand's card.** On a ligand or ion the card reads `ATP1 · chain C`, then `mean pLDDT 91.9 · 21
residues within 4.5 Å`: no secondary structure (a ligand has none), and the pLDDT is the mean over its
heavy atoms — the same number in the card, the readout under the view and the marker. An ion of one
atom reads plain `pLDDT`. The card's *Measure* choice reads **centre atom O5'** — the ligand's heavy
atom nearest its centroid, which *Measure to…* measures from — or **closest atoms**; an ion measures
from its own atom. A click near a ligand opens the ligand: when a ligand or ion atom is drawn within
8 px of the pointer, it is taken over a protein atom that is not at least 4 px nearer, so a click on a
small molecule buried among side chains reaches it, and the hover readout names what the click would
open. Hidden ligands (*Ligands and ions: Hide*) are never preferred.

**Colour one residue.** The card's **Colour** draws its residue — a ligand or an ion as a whole group —
in the colour of the well beside it, which starts at Annotate's *Highlight colour*: a one-residue
*Colour residues* row (see *Selections*), named `ATP C:1` for a ligand, listed in the colour key and
kept in scenes. While the residue is coloured the well shows its colour and the button reads
**Uncolour**; a new colour in the well recolours it in place, one undo step per change, and Uncolour
removes the row. A residue coloured only as part of a longer row (`A 140–160`) is not taken out of it:
Uncolour says which row colours it, and a new colour in the well gives it a row of its own over the
range. The well and the button are reached with <kbd>Tab</kbd>.

**Focus.** **Focus** on the card, on a row of Confidence → *Ligand sites*, or Annotate → **Ligands**
(choose one, press *Focus*) turns the view onto one site, in one undo step:

- the site's side chains — the residues with a heavy atom within 5 Å of the ligand or residue — are
  drawn as sticks in element colours (an amino acid's N, C and O left out, a ligand, ion or nucleotide
  whole; a coloured residue keeps its colour; hidden chains stay hidden);
- its hydrogen bonds, salt bridges and metal coordination (with the rest of each bound metal's) are
  drawn as interaction lines, as *Polar contacts* draws them — but without their values, so the names
  stay readable, unless **Show distances** is on;
- the residues at either end of those lines — or the six nearest, when there are none — get short
  labels (`His163`, `ATP`; a chain letter added where two would read the same), ordinary labels you can
  move, edit and delete;
- the camera zooms onto the group and those partners, not the whole site, keeping the orientation (a
  short glide, or a jump when the system asks for reduced motion); a site less than 12 Å across, an
  ion's, is framed whole;
- at that framing the labels (and the values, when shown) are placed clear of one another, of the
  group's own atoms and of the edge of the view, each at the nearest free spot, with a leader back to
  its residue when it had to move far. *Separate labels* afterwards leaves them where they are;
- while the Focus is on, the model's cartoon is drawn see-through and the Focus lines twice as wide as
  other measurement lines, so the sticks and lines behind the helix or loop in front of the site are
  seen — on screen and in every export, panel, built figure and the report. Clear focus (or Undo)
  makes the cartoon solid again.

**See-through cartoon**, beside Focus, is on to begin with and remembered, and a scene records it; off,
a Focus leaves the cartoon solid. **Show distances**, beside it, writes the value on each line Focus draws. It is off
to begin with and remembered; turning it changes the current Focus's lines in one undo step (the values
placed clear of the labels) and every Focus after. Lines drawn by *Polar contacts* or *Show interactions*
keep their values whatever it says. **Label style**, beside them, is the figure's Label style (see
*Label style* below): *Outlined text*, the default, writes Focus's labels and values with a thin edge
in the paper colour, so they read over the sticks and cartoon without a box hiding the site.

The card closes, and the status says what was drawn and that *Undo* or **Clear focus** takes it back.
Clear focus removes exactly what Focus added — a label of yours at a site residue stays, and a distance
you had measured between the same atoms goes back to a plain distance — and leaves the camera where it
is. A second Focus replaces the first. The focus travels in scenes, share links and the kept session,
the HTML report draws the site sticks, and the exports — PNG, SVG, PDF, figures, panels — draw the
sticks, the labels and the lines as they draw any other (the sticks are part of the model's style). *Ligands* is unavailable, with a note, for a model with no ligands or
ions; a residue's card still has Focus.

**Ligands by chain and name.** AlphaFold 3 puts each ligand in a chain of its own; the Models tab's
Composition line names them (`Ligands and ions: MG ×2 (chains D, E), ATP (chain C)`), the Selections
*Chain* field offers them (`C · ATP`), so chain `C`, residues `1` colours or highlights the ATP, and
*Go to* takes `C:1` or the name itself — `ATP`, `atp`, `LIG_B` — and opens the ligand's card. A name
with several copies (`MG`) goes to the first and the status lists the rest.

**The residue marker.** While a residue is selected and its model is shown, a small marker on the
view names it — `GLU57 · B · pLDDT 94.8` — in a smaller type with an accent-coloured border, so it is
not mistaken for a label. It is screen-only: exports, comparison panels, figures, videos and the
report never draw it, and a residue that already carries a label gets no marker. <kbd>Esc</kbd> with
no editor open, no active label and no mode on clears the selection and the marker, and so does
*Clear all* or removing its model; while the residue's model is not the one shown, the marker is
simply not drawn. A spin video hides the marker while it records but keeps the residue selected, so
a video coloured by distance from it stays coloured.

**Measure to….** The card's **Measure to…** button (or <kbd>M</kbd> for the selected residue, without
opening the card) keeps the residue as the first point and waits for a second: the cursor turns to a
crosshair and the status says `Click a second residue to measure from GLU57 · B · Esc cancels`. The
next residue you click — in the view, the sequence strip or the letters, or with *Go to* — finishes it
as an ordinary distance measurement between the two Cα atoms (or their closest heavy atoms — see
*Measure* below), drawn, listed, exported, saved and undone exactly like one made in measurement mode
(one undo step). The status gives the distance and,
when the residues come closer than their Cα atoms do, the closest heavy-atom approach as well:
`GLU57 · B — ARG59 · A: Cα–Cα 9.42 Å · closest atoms 3.1 Å` — so a pair in contact and a pair far
apart are both one click each. Clicking the same residue again measures nothing and keeps waiting;
<kbd>Esc</kbd> cancels. The button is unavailable while measurement mode or drawing is on, whose
clicks are already spoken for, and turning either on (or *Drag to select*) drops a waiting
*Measure to…*. So does opening a card (<kbd>L</kbd>, or a click on a label): the status says *Measure
to… cancelled*, and the crosshair goes.

**Distances from this residue.** The card's **Distances CSV** button downloads the residue against
every other residue of its model — `chain, resi, resn, ca_distance, min_heavy_distance`, the Cα–Cα
distance and the closest approach of any two heavy atoms, both in Å — nearest first, and the status
names the nearest residue. A residue with an insertion code is written with it in `resi` (`57A`), so
the columns stay the same; 57, 57A and 57B are three rows, and the card at 57A measures from 57A. For
nucleotides `ca_distance` is the distance between their P atoms, and the status and the contacts list
say *P–P* rather than *Cα*; an ion or a ligand atom is named by its own atom name (a calcium ion is
`CA`, never *Cα*). The residue itself is left out, so the first row is its nearest neighbour.
For a whole map of distances, see *Contact and distance map* in the Compare tab.

**Contacts.** The neighbour count on the card (`6 residues within 4.5 Å` — a link) or the card's
**Contacts** button opens the residue's contacts inside the card: one row per residue the proximity
tool counts — any heavy atom within the *Within (Å)* cutoff of any heavy atom of this residue, water
and hetero groups never listed, so the list, the count and **Highlight nearby residues** always agree —
nearest first by closest heavy-atom distance, with the two atoms (this residue's first) and the
Cα–Cα distance: `ARG59 · B   2.87 Å  NH1–OD1   Cα 9.42 Å`. Every row names its chain, the residue's own
included. The first few rows show (about four on a desktop), then the list scrolls. Hover a row (or Tab to it) and a temporary
label names that residue on the view — never a record, never exported. Click a row to measure it as an
ordinary measurement (the list stays open); **Measure all** measures every row in one undo step,
leaving out a contact already measured between the same two atoms (`10 measurements … · 10 new · 1
already measured`) — pressed again it adds nothing and says so;
**Highlight** makes exactly the selection *Highlight nearby residues* would make for this residue (one
record per chain, in the highlight colour, one undo step; a chain already highlighted with the same
residues in the same colour is not added again); **Copy** puts the rows on the clipboard as
tab-separated text (where the browser refuses the clipboard, here and for *Copy measurements* and *Copy
residue list*, the text appears selected in a read-only box under the view, ready for
<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>C</kbd>, and **Done** closes it) (`residue, chain, resi, resn, closest_distance, closest_atoms, bond, ca_distance`,
Å to three decimals). Residues covalently joined to this one are listed too, in their place, but
tagged *peptide bond* (closest atoms C–N within 1.9 Å; the tag drops under the name when the cell is narrow) or *disulfide* (SG–SG of two cysteines within
2.3 Å) — decided by geometry, so insertion codes and chain breaks do not mislead it — and the `bond`
column says which. The list is worked out when you open it and forgotten when the card closes; nothing
about it is saved.

**Measure: Cα–Cα or closest atoms.** The small *Measure* select on the card decides what every
residue-to-residue measurement made from the card joins — *Measure to…*, <kbd>M</kbd>, a contact row
and *Measure all*: the two Cα atoms (the default), or the closest pair of heavy atoms of the two
residues, so the drawn value is that closest distance and the record lists like any atom-pair
measurement. The status then names the atoms: `HIS57 · B — SER195 · C: NE2–OG 3.02 Å`. The choice is
remembered with your other preferences. A click on the *Contact and distance map* always measures
Cα–Cα, because the map is a Cα map.

The label you have just added, edited, clicked or dragged is the *active* label, outlined in the accent colour
on screen (never in an export). The arrow keys move it 8 px at a time (<kbd>Shift</kbd>: 1 px),
<kbd>Delete</kbd> (or <kbd>Backspace</kbd>) removes it, and <kbd>Esc</kbd> lets go of it — after which ← and → step through the
models again. The text moves by the pixels asked at any zoom and in either projection: in perspective
the step is measured at the label's own depth, so after *Go to* a 100 px drag is still 100 px. Each row of the label list also has ← → ↑ ↓ buttons that move the label 12 px per press
and **Select**, which makes it the active label. On a touchscreen, tap a residue to label it and tap
a label to edit it; use the row arrows to move it, since a finger drag turns the model.

*Label every residue* labels every residue of the current model at its Cα (a nucleotide at its P);
ligands and ions — a calcium ion's atom is also called CA — are left out. Useful for small structures,
unreadable for large ones.

**Selections.** Pick a model, optionally a chain, and a residue range (`20-45`, or `20,24,31`, or a
mix), choose an **Action** and press **Add selection**. Leaving the chain blank applies the range to
every chain. The three actions:

- **Highlight (sticks)** draws the residues' atoms as sticks and small spheres in the *Highlight
  colour*, on top of whatever the model is drawn as (and of any compared-position or interaction
  sticks); the ribbon keeps the colour scheme's colour. The sticks are drawn wherever the model is —
  the view, every export, comparison and per-model panels, built and composite figures, the views ZIP
  and the HTML report — except on a hidden chain or under *Hide pLDDT below*.
- **Colour residues** draws the residues themselves in the *Highlight colour* — cartoon, sticks,
  spheres, lines and the surface alike — over any colour scheme (per model, chain, entity, pLDDT,
  per-residue data …); no sticks are added. Where two rows overlap, the later one wins. It is part of
  the colouring, so it is in every export (PNG, SVG, the built and composite figures, comparison
  panels, the views ZIP and the HTML report) and in the sequence strip's cells. A faded model or chain
  fades its coloured residues with it; a hidden chain and *Hide pLDDT below* still hide them.
- **Hide** removes the residues from the view and from every export, panel and the report (and from
  the surface); it is applied after everything else, so it hides a highlight's sticks too.

The Action is remembered, and every tool that makes a highlight — *Drag to select* (and Shift-drag),
*Highlight nearby residues*, *Highlight motif*, *Highlight neighbourhood*, the Interfaces table's and
a ligand site's *Highlight*, the contact map's *Highlight interface* and the residue card's contacts
*Highlight* — makes what it says when it says Highlight or Colour residues: under Colour residues their
buttons read *Colour …* and the status line says what was coloured, and in which colour. The residue
card also has **Colour**, which colours that one residue in the *Highlight colour*.

Each row of the list can be changed in place, one undo step each: its action (Highlight, Colour
residues, Hide), its colour (the colour well), and — for a row that is drawn — a **name** for the key.
Coloured rows are listed in the colour key (on screen, on every export, in the standalone legend key
and its text starter) after the colour scheme's entries, under **Coloured** — one entry per row, named
by the row's name or by its residues ("A 20–45", after the model's name when more than one model is
shown), rows of the same colour and name as one entry — and the figure legend text says "Residues A
20–45 are coloured orange." Highlight rows are listed the same way under **Highlighted**, in every
key. *Figure labels* can rename either heading and its entries, whatever the colour scheme. A row's action and name are kept in scenes, sessions and share links. A range takes residue numbers only: one with a part that cannot be read
(`100A-100C, 105`, or a typed `2O`) is refused and the part named, rather than kept in part; a residue
with an insertion code, such as 100A, is selected with Shift-drag (below). Domains and the fit region
read ranges the same way.

**Selecting a region of the model.** Hold <kbd>Shift</kbd> and drag across the model: instead of
turning, the view draws a box, and every residue whose Cα lies inside it — in every displayed model,
except hidden chains and residues hidden by the confidence cut — becomes a highlight in the highlight
colour, one row per model and chain, as a single undo step. A popover at the box says how many
residues it caught and offers **Label all** (<kbd>Enter</kbd>), which labels each of them
`ALA45 · A`, leaves residues that already have a label as they are, and pushes the new labels apart so
they do not land in a pile — one more undo step; **Keep highlight only** (or <kbd>Esc</kbd>); and
**Undo**, which takes the selection back. A box smaller than 6 px is a click. On a touchscreen, or
without a Shift key to hand, turn on **Drag to select** beside *Add selection*: while it reads
**Stop selecting**, any drag draws the box; <kbd>Esc</kbd>, or starting to measure or draw, turns it
off. Every highlight row in the list also has **Label residues**, which labels that highlight's
residues the same way. To pick a range by residue number instead of by where it sits, drag across
the sequence strip.

**Domains.** Name a region — for example *N-lobe*, chain blank for every chain or a chain ID for
one, residues `1-75` or `1-75,120-140`, a colour — and choose where it applies: **Every model from the
same source** (the models of one AlphaFold run, which share a sequence), **This model only**, or
**Every loaded model**. **Add domain** stores it; the list lets you rename, recolour, re-scope or
remove it, and every change can be undone. Removing the model a domain was added on moves a *same
source* domain to another model of that source (per-residue data likewise), and takes a *this model
only* domain with it. **Colour by annotated domains** switches the colour scheme
so the domains are painted in their colours and everything else is grey; the legend under the viewer
and on every export lists the domains by name, so a figure legend can point at "the N-lobe in blue"
and the picture agrees. Where two definitions overlap, the earlier one wins. **Adopt PAE domains**
takes the groups found under *Confidence → PAE domains* and turns them into named domains you can
edit. Domains are stored in scene JSON, travel in share links, and the shared report offers the same
colour scheme with a legend of names.

**Per-residue data.** Choose or paste a table with a residue column and a numeric value column —
a chain column is optional; header names such as `resi`, `residue`, `position`, `chain`, `value`,
`score` are recognised, and a header-less `resi,value` or `chain,resi,value` table works too. Give the
dataset a name, a colour scale (viridis for sequential values, blue–white–red centred on zero for
signed ones such as ΔΔG, white–red for densities), and a scope (this model, every model from the
same source, every model). **Colour by data** paints the values; the legend shows five steps of the
scale with their values; residues without a value are grey; the sequence strip follows. A row whose
residue number or value is not a number (an insertion-coded `100A`, `n/a`) is left out, and the
announcement counts them: `… · 2 rows skipped`. Datasets are
stored in scene JSON and share links. A CSV dropped together with the structures is read as
per-residue data when it is not an AlphaFold ranking file.

**Nearby residues.** Under *Selections*, **Near** highlights every residue of the current model with a
heavy atom within the cutoff (default 4.5 Å) of the **ligands and ions**, of **a chain** you name, or
of **the selected residue** (click one first). The result is an ordinary highlight selection in the
chosen colour, so it can be edited, undone, and it appears in exports and reports; **Copy residue
list** puts `A:HIS87, A:LEU91, …` on the clipboard for a methods section.

**Sequence motif.** Type a regular expression over one-letter codes and press **Highlight motif**:
`N[^P][ST]` finds N-glycosylation sequons, `RGD` an integrin-binding motif, `C.{2,4}C` a zinc knuckle,
`[KR]{4,}` a basic patch. Every match in every chain of the current model becomes a highlight selection
in the chosen colour, and the hits are listed by chain and position. Unknown residues are `X`.

**Measurements.** Choose distance (two atoms) or angle (three atoms), press **Start measuring**, and
click the atoms in the viewport — side-chain atoms too, in a model of any size: on a large model the
click is searched among the Cα atoms first and then among every atom of the residues near the pointer — or use *Measure to…*, `M`, a contact on the residue card or a click on
the contact and distance map. Values update as coordinates change — so aligning models updates the
distances between them. <kbd>Esc</kbd> leaves measurement mode.

A measurement is drawn as a crimson dashed line with its value at the midpoint (at the vertex for an
angle), and its text is canvas text like a label's. Click it on the view and an editor opens at it: the
head line names it — `Distance · HIS57 · B NE2 ↔ SER195 · C OG · 3.02 Å` — and the field takes words
that are written before the value, so the label reads `H-bond · 3.02 Å` (empty the field and it reads the
value alone again). **Name the atoms** puts `HIS57 · B NE2 ↔ SER195 · C OG` into the field for you;
<kbd>Enter</kbd> or **Update** keeps it. **Show value** hides the number when the words say enough, the
colour picker colours the line and the text together (**Default** beside it puts back the crimson line
and plain ink text), **Dashed** makes the line solid or dashed again, and
for a distance between two residues the **Atoms** choice joins their Cα atoms or their closest pair of
heavy atoms — the same record, its text and colour kept, the value and head line following. A
measurement first made between other atoms keeps *as measured* in that choice, so the atoms you clicked
can be chosen again (for this session; a scene saves the atoms it is on). **Remove**
deletes it. Drag the text to move it (a thin leader line in the measurement's colour leads back to the
line once it has moved), or click **Select** in its row and use the arrow keys — 8 px a press, 1 px with
<kbd>Shift</kbd> — and <kbd>Delete</kbd> to remove it; <kbd>Esc</kbd> lets go. Every change is one undo
step. From the keyboard the editor opens with the row's **Edit**, or with <kbd>Enter</kbd> once **Select**
has made the measurement active; <kbd>Tab</kbd> walks its controls and <kbd>Esc</kbd> closes it, as for
a label.

Each measurement has a row in *Measurements*: its text field, the atoms and value it joins, a colour
and its **Default**,
**Dashed**, **Show value**, **Show** (centres the view on it without changing the zoom), **Reset** (puts
the text back where it started), **Remove**, the arrow buttons and **Select** a label row has, and
**Edit**, which opens the editor. Each control is read out with the measurement it belongs to.
<kbd>Enter</kbd> in the text field keeps the text and moves the focus to the row's **Show**, so
<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> undoes it straight away. A measurement whose model is hidden
(One at a time shows one model), or one between two models that sit in different panels of the
multi-view, is not drawn: its row says *not drawn* and why, and **Show**, the arrows and **Edit** say so
instead of moving anything.
Hovering a row draws that measurement's line thicker on the view (never in an export).
**Copy measurements** copies every measurement as tab-separated text, and **Download measurements CSV**
writes the same table — `type`, then `model`, `chain`, `resi`, `resn` and `atom` for each of three points
(the third empty for a distance), `value`, `unit` and `text` — one row per measurement. A residue with
an insertion code keeps it in `resi` (`10A`), as the row and the figure legend name it
(`ALA10A · A CA ↔ ALA10B · A CA`).

**Draw on the figure.** The **Draw** button over the view (or Annotate → *Draw on the figure*) opens
a small toolbar along the top of the view, as in a slide editor: **Select**, **Arrow**, **Line**,
**Text**, **Box**, **Ellipse** and **Bracket**, then a colour, the line width (thin, medium, thick),
**Dashed**, the arrowheads (at the end, or at both ends) and **Fixed on the figure**. Pick a tool and
drag anywhere on the view — not only from atom to atom: the molecule does not turn while a tool is on.
With **Text**, click where the text goes and type; <kbd>Enter</kbd> places it, <kbd>Shift</kbd> +
<kbd>Enter</kbd> starts a new line, <kbd>Esc</kbd> cancels. After each shape the toolbar goes back to
Select with the new shape selected.

A shape is *pinned to the molecule*: it turns and zooms with the structure. Each point is kept at the
depth of the atom under it (over empty space, the depth of the middle of the scene), and an arrow or
line end let go within about 10 px of an atom snaps onto that atom — a ring shows it while you drag —
and stays on it, through a superposition too. A box, ellipse or bracket keeps the shape it was drawn
with on the screen and grows and shrinks with the zoom; it never skews when the molecule turns.
Switch on **Fixed on the figure** (before drawing, or for the selected shape) and it stays where it is
on the figure instead — for a callout in a corner that should not move when the molecule turns; in an
export it keeps the same place within the figure, and its size follows the figure's height.

Click a shape to select it (no tool needed): drag it to move it, drag its square handles to move an
end or a corner (an arrow end let go on an atom snaps to it), change its colour, width, dash,
arrowheads or *Fixed* in the toolbar, nudge it with the arrow keys (1 px, <kbd>Shift</kbd>: 10 px),
remove it with <kbd>Delete</kbd> or the bin button, and double-click text (or press <kbd>Enter</kbd> with it selected) to edit it. A bracket's ticks
stand on the left of the direction it was drawn: drawn downwards it reads "[", upwards "]". <kbd>Esc</kbd>
goes back to Select, then lets go of the shape. Every change is one undo step. Text is in the figure
font at the figure's text size, in its own colour, boxed, outlined or plain as the *Label style* says.

In the synchronized multi-view every panel draws the shapes, each in its own camera — a shape with an
end on an atom only in the panels that show that atom's model — and they are edited on the first panel.

Every shape is listed under Annotate → Figure annotations, with **Select** and **Remove**, so one
that is off screen can be found; **Clear annotations** clears them with the rest. Shapes are drawn
in every export exactly as on screen — PNG, TIFF, JPEG and WebP at print size (lines and arrowheads
scaled with the text, as measurement lines are), SVG as vector paths with their arrowheads, PDF with
their strokes as vector paths (their text is in the image, as every PDF text is), per-model and
comparison panels and built figures (a pinned shape in each panel's own camera; a shape with an end on
an atom only in panels that show that atom's model), composite panel A, the site figure and the HTML
report — and saved in scenes, share links and the session. They are annotations, not data groups, so
they never appear in the legend or the colour key.

**Figure annotations.** Pick a tool, press **Start drawing**, and click atoms in the main viewer:
an **arrow** or **line** joins two clicked atoms, a **residue marker** drops a translucent sphere on
one atom, and a **text callout** places your text on a leader line pointing away from the model.
Choose colour, size, dashed style, and optional label text before you click. A residue clicked on the
sequence strip or in the sequence letters counts as an atom click while drawing or measuring, so an
arrow between residue 16 and residue 112 needs no hunting in three dimensions. **Screen text** adds a
corner title (for panel letters or captions) that stays put while the model rotates. While drawing
or measuring (or with *Measure to…* armed), a click on a label or other text over an atom goes to the
atom, as it would with no text there. On the canvas, emptying an arrow's, a line's or a marker's text
and pressing <kbd>Enter</kbd> removes the text, as its row does; a callout and a corner title keep
theirs (remove them from their row). Annotations are
anchored to atoms, so they follow rotation and alignment, and they are drawn into publication and
comparison PNGs, comparison panels, and the shared report. Remove any one from the list, or clear
them all. <kbd>Esc</kbd> stops drawing.

Every annotation with text has arrow buttons in its row: they move the label in screen space — left,
right, up, down — and the offset is stored in model coordinates, so the label stays where you put it
when the model rotates. Callouts also take a leader length in Å. **Reset** puts a label back.

**pLDDT profile.** **pLDDT profile SVG** and **pLDDT profile PNG** (Confidence tab) plot per-residue
confidence for every displayed model that carries pLDDT — in the synchronized multi-view, every
panel's model too — one panel per chain, one line per model in the model's colour, the four confidence
bands shaded behind, residue numbers along the axis, and above them a key drawn by the figure legend's
own drawer: every model's line under its full name and the bands in the tint they are shaded. Both
follow the Publish plan: the chosen width, dpi (written into the PNG) and font, with every piece of
text at the chosen point size. Up to eight models and twelve chains are plotted. **Download PAE PNG**
writes the PAE heat map as a figure at the same plan: residue ticks and titles on both axes (the chains
named), chain boundaries, and a colour bar from 0 to its maximum in Å.

**Ligand sites.** With a model that carries ligands or ions shown, choose a contact cutoff (default
4.5 Å) and press **Analyse ligand sites**. Each ligand or ion group gets a row: its atom count, the
residues with a heavy atom within the cutoff, the mean pLDDT of those residues and — when the PAE
matrix carries AlphaFold 3 ligand tokens — the mean predicted aligned error between the ligand's tokens
and the site's residues. **Highlight** adds the site as a selection in Annotate's *Highlight colour*; **Download
sites CSV** lists everything with the residue lists. Read the two numbers together: a site with high
pLDDT but high ligand–site PAE is a well-folded pocket with an uncertain pose.

**PAE domains.** With a model that carries a PAE matrix shown, choose a cutoff (4 Å strict, 6 Å,
8 Å loose) and press **Find domains**. Ten-residue segments along each chain are merged greedily —
the pair with the lowest mean PAE between them first — while that mean stays below the cutoff, so
groups that the prediction places rigidly relative to one another end up together, even across
chains or with gaps. A domain needs at least twenty residues; smaller leftovers join the nearest domain when they are
within twice the cutoff and are otherwise reported as unassigned. The panel, the hint and the figure
legend label the result a *heuristic*: it is a segmentation of the PAE matrix, it differs from the graph
clustering the AlphaFold Protein Structure Database uses, and it is not a curated domain assignment. The table gives each domain's
residue ranges per chain, its size, and the mean PAE within it; **Highlight** adds a selection for one
domain, **Highlight all** does so for every domain in the domain colours, and **Colour by domains**
switches the colour scheme (the legend lists the domains). AlphaFold 3 token ids are honoured, so
ligand tokens are skipped; for AlphaFold 2 and AlphaFold DB the tokens are matched to Cα atoms in
file order. This is a reading of the PAE matrix — which parts the model treats as one unit — not a
structural domain assignment, and it says nothing about whether that unit is placed correctly.

## Compare tab

**Alignment.** Choose a reference model and a residue-mapping strategy:

- *Sequence-aware* runs a global Needleman–Wunsch alignment between every reference chain and every
  target chain, then greedily pairs chains by identity. Use this when chain IDs or numbering differ
  between predictions. When one chain has several partners of equal identity (within 1 %) — a crystal
  holding three copies of a complex, as 1BRS holds three barnase–barstar pairs A–D, B–E and C–F, or a
  homodimer — the chains are paired so that they form one physical complex: each equal partner of the
  first chain is tried as the anchor, the model is fitted on that one pair, the remaining chains are
  paired with the equal partner whose centre lies nearest in that frame, and the assignment with the
  lowest Cα RMSD over all its pairs is kept (file order breaks a tie). It replaces the identity pairing
  only when it fits better, so where no chain has an equal partner the result is what it always was.
  The row then names the copy used and the RMSD of every copy set tried — *copy A–D · 0.32 Å; B–E 0.75;
  C–F 0.46* — and the RMSD CSV carries the same in its `copy_sets` column. (Before 2.53.0 the copies
  were chosen one chain at a time, and a prediction of barnase–barstar was compared with barnase B and
  barstar F of two different complexes: 21 Å at 100 % identity.)
- *Chain and residue IDs* pairs Cα atoms with identical chain and residue identifiers. Use this when
  the models genuinely share a numbering scheme, and you want no sequence heuristics involved.

**Align visible** superposes every visible model onto the reference using a Kabsch rotation over the
paired Cα atoms, and reports per-model Cα pairs, sequence identity, RMSD, and the chain mapping used.
It needs two shown models, and is off until there are. A pair under 30 % identity or over 10 Å RMSD is
aligned all the same, but the status line and its row add a caution that says which: *low identity*,
*large RMSD*, or *low identity / large RMSD* — *these models may not be comparable*. The table names models by their current display names, and a row whose model
has been hidden since is dimmed (*hidden since — Align visible to update*). **Restore coordinates**
undoes the superposition, and is off while nothing is superposed. **Download RMSD CSV** exports the table.

Alignment needs at least three paired Cα atoms. If nothing aligns, the models likely share no chains
under the chosen mapping — try the sequence-aware mode.

**Synchronized multi-view.** Turn it on to place up to six models in linked viewports — the primary
panel plus up to five more, each with its own model picker and name badge. Two or three panels sit in
one row, four make a 2 × 2 grid, five or six use three columns. Dragging, wheel-zooming, spinning, or
rocking any panel moves them all. **Camera sync** chooses what is shared: *Rotation only* keeps each
model framed on its own centre, which suits assemblies of different size; *Rotation and zoom* locks
the cameras completely, which suits superposed models after **Align visible**. **Fit** (or
<kbd>F</kbd>) refits every panel. **Add panel** offers the next model without a panel and is off once
every loaded model has one; ← → and *Current model* change the primary panel. The panel set, sync
mode, and each panel's camera are stored in saved views and scene manifests, and the shared report
opens with the same panels.


### Contact and distance map

At the foot of the Compare tab (called *Interface contact map* before 2.50.0). Choose two chains of
the current model, a **cutoff** (default 4.5 Å) and whether **any heavy atom** or **Cα only** counts,
then **Compute map**. The first chain runs down the side, the second along the top; faint lines mark
every 10, 25, 50 or 100 residues depending on chain length. Changing the chains, the cutoff or the
atoms afterwards dims the map and its state line reads *Settings changed · Compute map to update*: the
map, its CSVs and its composite panel still describe the settings they were computed with until you
compute again.

- **Which chains.** Two different chains give the interface map. The **same chain twice** gives the
  familiar square residue–residue map of one chain, symmetric about an empty diagonal (a residue is
  never in contact with itself, and each pair is counted once). **All chains**, in either select, lays
  every chain of the model end to end along that axis, with a thin divider between chains. Above
  1 500 residues on an axis the map uses **Cα only** whatever you chose, and says so: a heavy-atom
  search over every pair of thousands of residues would be too slow.
- **View.** *Contacts within cutoff* draws the pairs whose atoms come within the cutoff, closer pairs
  darker, as the map always has. *All distances* colours **every** pair by its Cα–Cα distance (P–P
  for nucleotides) on a continuous scale from 0 Å (dark) to the largest distance on the map or 40 Å,
  whichever is smaller (light) — the pairs that touch and the ones that do not. The cutoff still
  decides which pairs are contacts for the contacts CSV and **Highlight interface**.
- **Hover** any cell to read the pair with its Cα–Cα distance, and the closest heavy-atom distance
  when the pair is a contact: `A:GLU57 — B:ARG59 · Cα–Cα 9.42 Å · closest atoms 3.12 Å`, or
  `… · Cα–Cα 21.70 Å · no contact within 4.5 Å`.
- **Click** any cell to draw that distance on the model: an ordinary distance measurement between
  the two residues' Cα atoms — listed, exported, saved and undone like one made in measurement mode,
  in one undo step — with the first residue selected and the view zoomed to the pair. A distance
  between two residues that do not interact is one click away.

**Highlight interface** adds one selection per chain involved (two for a pair of chains) in Annotate's
*Highlight colour*, as every other highlight does. **Download map PNG** writes the map as shown — contacts or all distances — with
axes, title and a distance scale in Å at 300 dpi. **Download contacts CSV** lists one row per pair in
contact with the closest-atom distance. **Download distances CSV** lists **every** pair of the map in
long form — `model, chain_a, resi_a, resn_a, chain_b, resi_b, resn_b, ca_distance_angstrom,
min_heavy_distance_angstrom` — in residue order; the last column is blank for a pair outside the
cutoff on a heavy-atom map, and equals the Cα distance on a Cα map. A map of one chain against itself
writes each pair once and never a residue with itself, n(n − 1)/2 rows; two different axes give
n × m rows (less any residue that is on both). The file stops at **2 000 000 rows** — an all-chains
map of a large assembly would otherwise run to tens of millions — and the status line says when it
did; map fewer chains for the rest.

For one residue against everything else, the residue card's **Distances CSV** (Annotate tab, *The
residue card*) is quicker.

The contact definition is the same heavy-atom distance rule as *Nearby residues*; VALIDATION.md checks
the pair set, every closest-atom distance and the full Cα–Cα matrix against Biopython and numpy. The
methods text states the rule and the counts, or for the *All distances* view the Cα–Cα scale. The
shared report carries the contact map of two chains or of one chain against itself (not an all-chains
map, whose residue numbers repeat from chain to chain). A predicted interface is still a prediction:
read the contact map alongside the inter-chain PAE and the interface pTM before believing it.

## Confidence tab

The metrics table lists mean pLDDT, pTM, ipTM, ranking score, rank, and clash flag per model, and
exports to CSV along with the source archive and which files each number came from.

The PAE heatmap shows the active model's predicted aligned error, with chain boundaries drawn in and
per-token inspection on hover. Chain-pair ipTM and minimum PAE appear underneath when the confidence
file provides them. Both export to PNG.

Read these together with pLDDT rather than instead of it: pLDDT is local and per-residue, PAE and
ipTM are what speak to domain and chain placement.

**Interfaces.** Pick a model and a contact cutoff (3–6 Å, default 4) and press **Analyse
interfaces**. For every pair of chains in contact the table lists heavy-atom contacts, residue pairs,
interface residues on each chain, and buried surface area — the solvent-accessible area each chain
loses on forming the pair, by Shrake–Rupley with a 1.4 Å probe and 92 points per atom. Water is left
out (ligands and ions count with their chain). **Highlight**
adds the interface residues of a pair as a selection in Annotate's *Highlight colour* — the one colour
every highlight in the viewer uses — which you can manage in the Annotate tab;
**Download interface CSV** exports the table with the residue lists. This is geometry of the model as
loaded — it says how the prediction is packed, not whether the interaction exists — so read it next
to the chain-pair ipTM and PAE above it. The table also counts each pair's **H-bonds** and **Salt
bridges** (next section), and the interface CSV ends with the same two counts (`hbonds`,
`salt_bridges`).

### Hydrogen bonds and salt bridges

The same press of **Analyse interfaces** finds the hydrogen bonds and salt bridges between every pair
of chains, searched to their own limits whatever the contact cutoff: a pair with a salt bridge at
3.9 Å and nothing closer is listed at a 3.0 Å cutoff with 0 contacts and its interactions counted, and
the status says so ("3 chain pairs in contact at 3.0 Å · 1 more with hydrogen bonds or salt bridges
only"). They show in three places:

1. **Confidence → Interfaces.** Each row counts them and has **Show interactions**: one press, one undo
   step, draws every hydrogen bond (blue, `#0284c7`) and salt bridge (red, `#dc2626`) of the pair as a
   dashed measurement with its distance, and the side chains of the residues involved as sticks — side
   chain and Cα, and a residue's N, C and O as well where one of them takes part (a backbone hydrogen
   bond); a proline keeps its ring, and a nucleotide or ligand is drawn whole. The
   status says what was drawn ("9 hydrogen bonds and 3 salt bridges drawn between A and D"); a second
   press adds nothing and says so; when one press adds more than 40 lines they are drawn without their
   values (lines already drawn do not count; a row's *Show value* brings one back). A distance you
   measured by hand between the same two atoms becomes that interaction: it keeps its text, colour and
   offset, counts in the legend, and **Hide interactions** gives it back as a plain measurement.
   **Hide interactions** removes that pair's interaction lines and nothing else, in one undo step; it can
   be pressed only while the pair has lines drawn. A row's three actions sit on a line of their own
   under its numbers, so the table fits the side panel. **Download interactions CSV** writes one row per
   interaction of every analysed pair: `model, chain_a, resi_a, resn_a, atom_a, chain_b, resi_b, resn_b,
   atom_b, type, distance_angstrom, donor, by_element, plddt_a, plddt_b, pae_ab, metal_element` — `type`
   is `hydrogen bond`, `salt bridge` or `metal coordination`; `donor` is `a`, `b` or `either` (for a salt
   bridge, the cation; for a metal coordination, the N, O or S that binds the metal); `metal_element`
   names the metal of a metal coordination and is blank for the other types; for a prediction, `plddt_a`/`plddt_b` are each residue's
   pLDDT (its Cα, a nucleotide's C1′, a ligand atom's own) and `pae_ab` the PAE between the two residues,
   the larger of the two directions; the three are blank for a model without them (an experimental
   structure). A drawn line's row shows the same on hover. **Count histidine as charged** recounts the
   table at once and works out the lines already drawn again under the new rule, in one undo step: a
   pair drawn with Show interactions is drawn as the pair is now, a residue drawn with Polar contacts as
   the residue is now, and the status says what changed ("His102–Asp39 is now a hydrogen bond"); a line
   that stays keeps its text, colour and offset. The box is remembered as a
   preference and saved in scenes, sessions and share links, and the figure legend and the methods text
   say histidine was counted as charged while the box is on or any drawn salt bridge has a histidine at
   an end. **Align visible** or **Restore coordinates** on the analysed model dims the table and says
   *Model moved … Analyse interfaces to update* (a rigid move changes none of its numbers), and the next
   search for that model starts from where its atoms now are.
2. **The residue card's Contacts list** tags each contact that makes one: *H-bond* or *salt bridge*,
   whose tooltip names the two atoms and their distance (the closest-atom column still gives the
   closest heavy-atom pair). **Copy** gains an `interaction` column after `bond` that names each one's
   atoms (this residue's first) and distance: "salt bridge NH2–OD1 2.50 Å; H-bond NE–OD2 2.90 Å". A
   metal coordination is tagged *metal*, in the metal colour, and the metals a residue or a ligand
   binds are listed with it (the ATP's two Mg, Asp147's), though the list otherwise holds polymer
   residues only.
   **Polar contacts** on the card draws this residue's hydrogen bonds and salt bridges as Show
   interactions does; the Contacts list stops at Annotate → Within, so when some of the lines join a
   residue beyond it the status says how many ("… · 3 beyond Within 2.6 Å"), and it names the lines to a
   ligand or ion apart, since the list never shows those.
3. **Measurements.** Each one is an ordinary measurement: its row starts with its type ("H-bond",
   "Salt bridge", "Metal") and the text field says so; colour, dashed, text, Show value and Remove work as for
   any measurement, and **Default** puts back the type's colour. Its editor has no *Atoms* choice — the
   two atoms are what makes it a hydrogen bond or salt bridge (*Name the atoms* still works) — and a
   scene record that claims a type its atoms do not make (under either histidine rule) is read as a
   plain measurement. A line with an end on a hidden chain, like any measurement, is not drawn on the
   view or in the PNG (nor are its residues' interaction sticks) and not counted in the legend, the key or
   the methods text; its row says "not drawn — chain B is hidden". Clear measurements, undo, scenes,
   sessions, share links, the PNG, SVG and PDF exports and the HTML report (which prints the type on
   the line) all carry them. While any is drawn, the figure's legend, the standalone legend key and its
   text name them ("Hydrogen bond (blue, dashed line); Salt bridge (red, dashed line)"), one entry per
   colour if you recolour some, each renamed on its own in *Figure labels*; a comparison or per-model
   figure's key names the lines drawn in its panels. The figure legend text adds "Dashed lines: … between
   chains A and D, by geometry" and the methods text states the criteria and the chain pairs.

Definitions (heavy atoms only — most structures and every prediction carry no hydrogens):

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
  (OG1, OG, OH) an acceptor, the phosphate O1P/O2P/O3P acceptors. Any other residue built into the
  chain (a modified residue): every N and O is both donor and acceptor, and the row is marked "by
  element". A ligand takes its roles from what its atoms are bonded to (below). The N-terminal N is a
  donor; it is also a cation for salt bridges.
- **A ligand's N and O (2.54.0).** Read from the atoms bonded to each and how long those bonds are,
  without hydrogens. An N or O bonded to a metal of its own ligand (a haem's four N, bonded to its
  iron) takes no part, nor does an N bonded to three atoms. A nitrile N, an O bonded to two atoms (an
  ether, ester or ring O, a phosphate's bridging O), an O bonded only to a P or S (phosphate, sulphate)
  and a double-bonded O (C=O at most 1.30 Å: carbonyl, carboxylate) only accept; a phosphate O and both
  O of a carboxylate also count as anions for salt bridges. A hydroxyl O (C–O longer than 1.30 Å) and
  any other N both donate and accept, since without hydrogens an NH cannot be told from an N. So two
  acceptors — an ATP phosphate O and an Asp carboxylate O — are never a hydrogen bond. Before 2.54.0
  every ligand N and O counted as both, which called haem's pyrrole N hydrogen-bonded to the iron's
  histidine.
- **Metal coordination (2.54.0).** A metal atom (Mg, Mn, Fe, Co, Ni, Cu, Zn, Ca, Na, K, Cd, Hg, Sr, Ba,
  Li, or any other metal present as an ion on its own) and an N, O or S of another residue, closer than
  the metal's coordination distance: Mg 2.6 Å; Mn, Fe, Co, Ni, Cu and Zn 2.7 Å; Li 2.5 Å; Cd 2.9 Å; Ca,
  Na and Hg 3.0 Å; Sr 3.1 Å; K 3.2 Å; Ba 3.3 Å; any other metal 3.0 Å — the usual metal–ligand distances
  plus about half an ångström — and no closer than 1.5 Å. Drawn in magenta (`#a21caf`),
  dashed, named "Metal coordination" (rows "Metal · …"), counted in the Interfaces table's **Metal**
  column and the interface CSV's `metal_coordination`. Every atom pair counts (a metal holding both O of
  one Asp is two lines). A metal inside a larger ligand counts too, but not its bonds within that
  ligand: a haem's iron is drawn to its histidine, not to its own four N. Show interactions draws a
  metal line between two chains when the metal is on one of them (an AlphaFold 3 Mg in a chain of its
  own is drawn with the chain it binds); the card's **Polar contacts** on a ligand or residue that binds
  a metal draws the rest of that metal's coordination as well, so the figure shows the metal bridging
  ATP and the Asp. Water is never drawn, so a metal's water ligands are not shown.
- **Salt bridge.** A cationic N (Lys NZ; Arg NE, NH1, NH2; the chain's N-terminal N; His ND1/NE2 only
  with **Count histidine as charged** on — default off) 2.2–4.0 Å from an anionic O (Asp OD1/OD2; Glu
  OE1/OE2; the chain's C-terminal O/OXT; nucleotide OP1/OP2/OP3; the phosphate O of phosphoserine,
  phosphothreonine and phosphotyrosine; in a residue read by element, an O bonded to nothing but one P —
  a ligand's free phosphate O, such as ATP's O1A–O3G but not its bridging O3A/O3B). One salt bridge per
  residue pair, reported at its shortest N–O distance, with those two atoms (Barlow & Thornton 1983
  criterion). So a pThr–Arg pair is a salt bridge.
- **Closer than 2.2 Å.** Two atoms closer than 2.2 Å are neither a hydrogen bond nor a salt
  bridge (the shortest real ones are about 2.4 Å); such a pair is a clash or a missing ion between them
  — the AlphaFold 3 AURKA model's ATP O2B is 1.95 Å from Asp147 OD2, two O pressed together around one of its Mg — and is
  not listed, drawn or written to the CSV.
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

Limits: with no hydrogens the angles are heavy-atom proxies, so a hydrogen bond here is a geometric
candidate, not an energy; no water-mediated bridges are counted in this version; histidine is neutral
unless you say otherwise; modified residues built into the chain are taken by element, and a ligand's
roles come from its bond lengths, so a protonated amine or a deprotonated phenol is not recognised as
charged (phosphoserine, -threonine and -tyrosine have a table); a metal's coordination is a distance
test, with no check of its geometry; the termini are the first and last residues the file models, so a crystal structure with a
disordered end calls its first modelled residue the N-terminus (a modelled acetyl or amide cap is
recognised and makes the end uncharged). Validated against an independent
Biopython implementation and against PDBePISA on barnase–barstar (VALIDATION.md).

### Interaction confidence

ipTM is averaged over every residue of both chains, so a small, confident interface between two
large chains scores low, and disordered tails drag it down. **Interaction confidence** scores each
chain pair on the interface itself, with four published scores:

| Score | What it is |
| --- | --- |
| **ipSAE** (Dunbrack, 2025) | For each residue of chain 1, the TM-score kernel 1/(1 + (PAE/d0)²) averaged over the chain-2 residues it is aligned to with PAE below the cutoff, d0 set from how many there are; the best residue gives the score. Directional — the table shows both directions and reports the larger |
| **pDockQ** (Bryant et al., 2022) | A logistic function of mean interface pLDDT × log10(number of Cβ–Cβ contacts within 8 Å); the interface pLDDT is that of the Cβ atom (Cα for glycine), from AlphaFold 3's `full_data` when it is loaded — the server's mmCIF B-factors are a rounded copy up to 0.1 away — and from the B-factor otherwise |
| **pDockQ2** (Zhu et al., 2023) | A logistic function of mean interface pLDDT × the mean kernel 1/(1 + (PAE/10)²) over those contacts; directional |
| **LIS** (Kim et al., 2024) | The mean of (12 − PAE)/12 over every inter-chain PAE below 12 Å; directional, the two directions averaged |

Choose a **PAE cutoff** (10 Å by default; the reference's AlphaFold 3 example uses 10, its
AlphaFold 2 example and ColabFold's own scores 15) and an **interface distance** (which only changes
the residue counts), then **Score chain pairs** for the current model or **Score all shown models**
(which first reads any shown model of an archive you have not looked at yet).
The table gives ipSAE with both directions, the ipTM the predictor itself reported for the pair,
pDockQ, pDockQ2, LIS and the interface residues of each chain (PAE below the cutoff and Cβ within the
distance). Hover the ipSAE to see which residue gives it. With two or more models scored, a second
table summarises each chain pair across them — median, range and the top-ranked model's value.
Changing a cutoff rescores everything already scored. **Download interaction CSV** writes every
model and pair in both directions plus the combined row, in the columns ipsae.py writes, so the two
can be compared line for line; the scores go into the methods text, and the report shows each
scored model's three most confident pairs.

Everything follows the reference implementation, DunbrackLab/IPSAE `ipsae.py` (version 4),
including its two d0 functions and its choice of ligand-free residues: ligands and ions are not
chain partners here. VALIDATION.md records the comparison with it on real AlphaFold 3 runs. For a
ColabFold model the scores ColabFold wrote for itself (at 15 Å) are shown beside the viewer's. A
Chai-1 model has no PAE, so only pDockQ can be computed; the state line says so.

The predictor's own pair ipTM is shown as the larger of its two directions when it reports them
differently (Chai-1 does). A structure with neither pLDDT nor PAE — a PDB entry, or a model loaded
without its confidence files — is not scored: every value would be blank, and *Interfaces* below
measures its contacts instead. A file that declares an experimental method (mmCIF `_exptl.method`
or PDB `EXPDTA`, anything but *theoretical model*) is read as experimental however it was opened,
so its B-factors are never taken for pLDDT.

Higher is more confident for all four. They are the model's own estimates of its interface, not
measurements, and no single threshold separates a real interaction from a spurious one — a
confident interface can still be wrong, and a true one can be predicted poorly.


### Colour by MSA

AlphaFold 3 archives include, under `msas/`, the unpaired multiple sequence alignment for each
entity as an `.a3m` file. The viewer keeps these when the archive is opened (an `.a3m` can also be
added on its own with **Choose model files**, and then serves every model — fetched, unzipped or opened as
a file — with the import line saying *Alignment added*), and **Colour by MSA** maps the alignment's per-column
statistic onto every chain whose sequence matches the alignment's query. Three statistics:
**conservation**, 1 − H/log₂20 where H is the Shannon entropy of the amino-acid distribution at the
column with gaps and X excluded (1 = one residue everywhere, 0 = uniform). By default the entropy uses
the position-based sequence weights of Henikoff & Henikoff (1994): at each column a sequence receives
1/(r·n), r being the number of residue types in the column and n the number of sequences sharing its
residue; a sequence's weight is the sum over the columns where it has a residue, scaled so the weights
average 1. A family represented by fifty near-identical sequences and one distant one then no longer
looks invariant wherever the fifty agree. The **Henikoff weights** switch turns this off and gives the
plain column entropy; the dataset name, legend, CSV and methods text record which was used, and both are
cross-validated in `VALIDATION.md`. Identity and coverage are never weighted; **identity to the
query**, the fraction of aligned sequences carrying the query residue; **coverage**, the number of
sequences with a residue at the column. The result is loaded as a per-residue dataset named for the
statistic, so it behaves like any pasted table: the viridis legend, the sequence strip, exports, the
shared report and the methods text all follow, **Download data CSV** writes it as `chain,resi,resn,value`, and
*Clear data* removes it. Lowercase letters in the
`.a3m` are insertions relative to the query and are dropped; sequences whose match-column length
differs from the query are skipped. Conservation reflects the alignment AlphaFold used, not a curated
family alignment, so read the coverage first: a column supported by eleven sequences says little.

## Publish tab

**Images.** **Output** chooses between **Print size** — a physical width (85 mm single column,
114 mm, 178 mm double column, or a custom width), an aspect ratio, a resolution of 300 or 600 dpi,
and a text size in points — and **Pixels**, a fixed size times a supersampling factor. In print mode
the estimate line gives the pixel dimensions and the physical size, the PNG carries its dpi in the
file (a `pHYs` chunk, which is what journal figure checkers read), and the chosen point size is the
size of the figure's own text: the legend, the scale-bar label, panel captions (letters are 1.3 × it),
measurement values, and the axis and key text of every chart (pLDDT and RMSF profiles, PAE heat map,
RMSD matrix, contact map, architecture bar) — rounded up, never down, so an "8 pt" figure has nothing
at 7.9 pt. Residue labels and annotations keep their own size control (a label of size 12 prints at the
chosen size, size 10 at 10/12 of it), and the estimate line states what the labels print at
(`labels 6.7–8 pt`); the checklist names any text that prints below the chosen size. The
**figure font** (Arial/Helvetica by default, Times, or the system font) applies to all of them and to
SVG text. **Figure format → TIFF** makes the download button write a baseline uncompressed RGBA TIFF
with the resolution set instead of a PNG; it is large (about 4 bytes per pixel) but it is what some
journals ask for. The PNG is rendered off-screen at full resolution, independent of your window size,
and the file is exactly the size the estimate states, legend or not. Very large requests are capped at roughly 24 megapixels for browser
stability, and at the largest canvas your graphics card can draw (often 8192 px a side, which 3Dmol's
doubled drawing resolution reaches at 178 mm and 600 dpi). A capped print figure keeps its width and
gives up resolution — the estimate and the status line say `rendered at 584 dpi, the most this GPU
allows for 178 mm`, and that dpi is the one written into the file, so it still prints 178 mm wide. If
the browser then allows the canvas less than the card reports, the figure is drawn once more at what it
allows and later estimates fit under it; a render that would still pass the limit says so and saves
nothing.

Rendering is one long synchronous WebGL call, so the page stops responding while it runs — expect a
few seconds on a machine with a real GPU and considerably longer without one. A warning appears above
6 megapixels. If you only need a figure for a slide, 1× scale is four times faster than 2×.

**Copy PNG to clipboard** renders the same publication figure and places it on the clipboard, so a
figure goes into a slide or a manuscript draft without a file in between. It is rendered the way the
download is — inside the GPU's limit, and once more at the size the browser allowed if it gave the
canvas less — and the status states the size copied (`Figure copied to the clipboard · 1004 × 669 at
300 dpi (85 mm wide)`), with the same *rendered at … dpi, the most this GPU allows* when it was lowered. Chrome and Edge support
image clipboard writes; Firefox and Safari may refuse, in which case the viewer says so and the
download remains.

**RMSF profile.** Once models are aligned, **RMSF profile SVG** and **RMSF profile PNG** plot the
per-residue Cα root-mean-square fluctuation across the aligned models — the quantity *Model agreement*
colouring paints — as one panel per chain: residue number along the bottom, RMSF in ångströms up the
side, the agreement bands as pale stripes behind the trace so the stretches the models agree on are
read at a glance, and the y-axis ceiling set just above the largest value, with the trace and the bands
keyed above it. The SVG and the PNG follow the Publish plan — width, dpi and font, text at the chosen
point size. The same plot can be ticked into the
composite figure as the ensemble counterpart of the pLDDT profile.

**Pairwise RMSD matrix.** **Compute matrix** under *Pairwise RMSD* superposes every shown model onto
every other — up to twelve — with the same rules as *Align visible*: the residue mapping, the fit
region and positional chain matching if switched on. Nothing on screen moves; the fits are computed on
copies. The table tints each cell from white to red by RMSD; hovering a cell gives the number of Cα
pairs and the chain mapping that pair used. **Download matrix CSV** writes the values, the pair counts
and the settings; **Download matrix PNG** and **SVG** draw the heat map at the output resolution with
the values in the cells and a colour bar, and the same panel can be ticked into the composite figure.
The **Mean** column gives each model's mean RMSD to the others and ★ marks the **medoid**, the
model closest to all the rest — usually the one to show, and not necessarily the top-ranked one.
Hiding, showing, adding, removing or renaming a model drops the matrix, which would otherwise go on
naming models the view no longer shows, together with **Use medoid as reference**, and the state line
says the matrix was cleared because the shown models changed; compute it again for the new set.
**Use medoid as reference** sets it as the alignment reference, superposes every shown model onto it,
and draws it solid with the others faded, in one press. The methods text gains a sentence stating
how the pairs were superposed, the range of values and which model is the medoid. Recompute after
aligning on a different region or changing the mapping; the state line says which settings the
current matrix used.

**Emphasising one model.** An overlay of several models drawn identically is a tangle. Each row of the
Models list carries a fade switch, and **Emphasise** fades every other shown model in one press: the
emphasised model keeps its colour and full ribbon while the others are mixed towards the paper and
drawn thin, so the figure reads as one subject against context. It needs two shown models (with one
there is nothing to fade, and the button says *Needs two shown models*). Pressing **Emphasise** again on a
model that is already the only solid one puts them all back. Fading is per model and independent of
the per-chain fading in the composition table, it dims the sequence strip as well, and it is carried
by scenes, session files, share links and the shared report.

**Assemblies of identical subunits.** When several chains share a sequence, every chain pairs equally
well with every copy. Sequence-aware pairing resolves that itself since 2.53.0 (above); with *Chain and
residue IDs*, a prediction that names the same subunit differently is measured against the wrong copy,
and the RMSD says more about the bookkeeping than about the models. **Match identical chains by
position** starts from the pairing above, re-pairs
chains of identical sequence by the distance between their centroids (nearest first, each chain used
once), and fits again, keeping the new pairing only when it brings the models closer. The mapping it
chose — `K→L; L→K` — is printed with each result and in the RMSD CSV, because the matching is greedy:
where subunits sit closer to each other than to their counterparts it can still choose badly, and you
should read the mapping before trusting the number. The switch is off by default. (Numbers from
earlier versions are reproduced exactly with *Chain and residue IDs*, and with *Sequence-aware* wherever
no chain has a partner of equal identity; where one does, 2.53.0 may pick a better-fitting copy.)

**Fitting on a region.** By default **Align visible** computes the superposition from every residue
that matches between the models. **Fit on** changes that to a chain (`A`), a residue range
(`A:20-140`, or `20-140` across all chains), several of them separated by commas as *Compare these
positions* takes them (`A:20-60, B:1-30`; a bare range after a chain stays on that chain, so
`A:20-60, 70-80` is two ranges of chain A), or **the selected residues** — whatever you have
highlighted in the Annotate tab. A region that cannot be read, an empty selection, or a region in which
the reference has no residue at all (`Z` when there is no chain Z, `A:500-600` past the chain's end)
turns **Align visible** off, and the line under the field says why by name. Only that region drives the rotation; the pairing, and therefore
what is measured, is unchanged. The results table then carries two numbers per model: **RMSD (Å)**
over every matched Cα, and **Fit RMSD (Å)** over the fitted region, with the region and its residue
count beside them. A small fitted RMSD next to a large overall one is the signature of a hinge or a
domain that has moved, and colouring by *Cα deviation* shows which residues they are. The RMSD CSV
and the methods text carry both numbers and the region. If fewer than three residues of the region
match between two models, that pair is fitted on everything and the table says why — *no chain Z in
1brs.cif*, *chain A is not paired with …* (when the copy chosen for that model was another), or *too
few matched*.

**Moving labels.** Every piece of text in the 3D view can be dragged with the mouse: residue labels,
callout and measurement text, and corner titles. A click on any of them without dragging opens the editor
on it; a measurement's text is moved, nudged, reset and removed exactly as a label's is, keeps its own
leader line in the measurement's colour, and its place is a model-space offset that travels with the
scene the same way. Hover one and the pointer becomes a grab cursor while
the readout names the label; drag it where the figure needs it. The camera stays put during the drag,
and on a touchscreen a finger drag still rotates the model, so nothing is lost on a tablet. A residue
label that has moved keeps a thin leader line back to its residue in the label's colour — on screen and
in every export, the composite and built figures and the shared report — so a reader can still tell what
is being named. The move is kept as a model-space offset, which means it holds its place against the
structure as the camera turns rather than sliding across the screen, and it travels with scenes,
sessions and share links and is undone with ⌘Z. **Reset** in the label's row puts it back on its
residue; the arrow buttons in a label's, a measurement's or an annotation's row nudge its text 12 px a
press for fine work, and the arrow keys move the active label or measurement (see *Labels* above).

**Separating labels that overlap.** One label per model at the same residue of superposed models is a
pile by construction, so *Compare this position* and *Compare these positions* untangle what they place:
each label's box is measured at the current framing and the ones that cover each other are stacked down
the screen, the reference model's label keeping its place. *Make site figure* does the same again for the
close-up, because the framing decides which labels collide. **Separate labels**, beside *Clear labels*,
runs the pass over every label on screen whenever you want it — after turning the model, say — and reports
`3 labels moved apart` or `Labels already clear of each other` — with `· 4 pairs still overlap` when it
could not clear them all. A press that would leave every label where it is (pressed again at the same
camera) says *Nothing more to move* and takes no undo step. Measurement text takes part as well: a
measurement's value sitting on a residue label is moved off it like a label (`2 labels and 1 measurement
moved apart`), and the button is available whenever there are labels or measurements to separate. The nudge is an ordinary offset: it keeps
its leader line, **Reset** puts the label back, and ⌘Z undoes it. A label you have dragged yourself is
never moved, only avoided, and no label travels more than six of its own heights, so one can never end up
off the structure it names.

A figure is not the screen enlarged: at 178 mm and 8 pt the label text is drawn about 2.8× larger
relative to the structure than it is on screen, so labels that clear each other in the view could still
print on top of each other. Every panel of an exported figure therefore works its placement out again
for itself, in that panel's own framing and at the size that panel prints its text — the PNG and the SVG
of a figure agree exactly, each panel of a multi-panel figure gets its own answer, and nothing on screen
moves: the export is a rendering, not an edit, and a label you have placed by hand is left where you put
it there too. Measurement text is placed in the same pass, so a value never prints on top of a label. A panel keeps what you would otherwise have got whenever the new placement would not cover
less: a site of a dozen positions is more print-size boxes than a panel can hold however they are
arranged, and is best split over more panels.

**Comparing positions across models.** Two runs of the same protein — a wild type and a point
mutant — are the usual reason for loading two models of the same length. Select the residue in
question (click it, pick it from the sequence strip, or type it into **Go to**) and press **Compare
this position** in Annotate. In every shown model the viewer draws the side chain at that position as
sticks on top of the current representation, places a label naming *that model's* residue there —
`Ala15` in one, `Gly15` in the other, each in its model's colour — and writes a single line under the
button: `A:15 · Ala in all 3 models` when the models agree, or `A:15 · model_wt Arg → model_mut His ·
differs` when they do not, using the shortened model names. Compare a second position and both stay
marked. The sticks are part of the style, so the main view, each panel of a side-by-side comparison
and every export agree; **Side chains at compared positions** turns them off while keeping the
labels, and **Clear compared positions** removes only the labels and sticks the comparison placed,
leaving your own labels alone. The labels are ordinary residue labels — drag them, recolour them,
resize them, undo with ⌘Z — and the comparison travels with scenes, sessions and share links. The
generated figure legend names the position and what each model has there, and the methods text
records how the comparison was made. **Positions are matched by the alignment pairing when the models
are superposed, and by chain and residue number otherwise.** Once **Align visible** has run, the
selected residue is taken in the reference model and each other model contributes the residue the
superposition paired with it — the pairing that was actually fitted on, fit region and positional
chain matching included — so a construct that numbers the same residue differently is still compared
correctly, and the labels and the readout name the number each model carries (`Ala15` against
`Gly17`). Without an alignment the numbers are all there is to go on, and an insertion or a deletion
between two runs shifts them; the readout says `Align visible first to measure what moved`.

**What the substitution did to its surroundings.** After a superposition, the same press also measures
the local effect. **Neighbourhood (Å)** (3–12, default 5) defines the neighbourhood: every residue of
the reference model with any heavy atom that close to any heavy atom of the compared residue. The
table under the controls gives one row for the site (bold, marked *(site)*) and one for each
neighbour, with a column per other shown model holding that residue's Cα deviation from the reference
after the fit, the rows ordered by how far they moved and closed by a **Neighbourhood mean** row; the
readout adds `site moved 0.42 Å in model_mutant · 7 neighbours within 5 Å moved 0.31 Å on average`.
A substitution that only swaps a side chain leaves a table of near-zero deviations; one that shifts a
helix shows it residue by residue. **Highlight neighbourhood** puts the neighbours into the Selections
list as an ordinary highlight in Annotate's *Highlight colour* on the reference model — one row per
chain, so it can be recoloured, removed or undone; pressing it again with nothing changed adds nothing —
and **Download effect CSV** writes `chain,resi,resn,role` with
`role` reading `site` or `neighbour`, plus one deviation column per model. Change the cutoff and the
table is measured again; the value is remembered between sessions and travels in scenes and share
links. The figure legend gains the sentence *After superposition the Cα at A:15 moved 0.42 Å in
model_mutant, and the 7 residues within 5 Å moved 0.31 Å on average*, and the methods text states the
neighbourhood rule.

**A whole set of positions at once.** A binding site, an interface or a loop is several residues, and
comparing them one press at a time leaves an effect table about the last one rather than about the site.
Type the set into **Positions** — `A:20-30, A:45`, `K:12`, `H:100A` for a residue with an insertion code
(a single position, not a range), or bare numbers and ranges like `20-30, 45`, which take the chain of the
selected residue or the only chain the models have — and press **Compare
these positions**. Spacing is free and chain names are matched case-insensitively against the chains the
models carry. Each position is then compared exactly as a single one is: the side chain drawn in every
shown model, a label naming that model's own residue, and the position added to the compared set; a
position fewer than two shown models carry is skipped and counted, so the announcement reads
`6 positions compared · 2 skipped (found in fewer than two of the shown models)`. The whole press is one undo step, and a set is
capped at 40 positions. The effect table then covers the set: one row per compared site first, in the
order they were given, then the **union** of their neighbourhoods — every residue with a heavy atom
within the cutoff of *any* site, deduped, with a residue that is itself a site never listed as a
neighbour — and a caption saying how many sites and how many neighbours. With several sites the
readout is one line for the set, `4 positions compared · A:20, A:21, A:24, A:45 · sites moved 3.10 Å on
average in model_3 · 18 neighbours within 5 Å moved 2.40 Å` (the list is cut with `…` past six), the
site movement reported per model is the mean across the sites, and the legend and methods text name the
whole set and define the neighbourhood as the union. **Highlight neighbourhood** and **Download effect
CSV** work on the set unchanged — the CSV's `role` column reads `site` for every one of them.

**Make site figure.** With a position compared, one press builds the whole figure. **Make site figure**
saves **Overview**, every shown model solid with the superposition in frame and the site
marked, and **Site A:15**, the camera on the compared residue in the reference model, backed off a
little so the neighbours stay in the panel, with the side chains drawn, each model's own residue
labelled, and the reference — the wild type — solid against every other shown model faded. The close-up
is framed on the site *and its neighbourhood* — every residue with a heavy atom within the
**Neighbourhood (Å)** cutoff of it — not the lone residue, so a position in a large assembly keeps the
context around it instead of filling the panel with the nearest wall of ribbon. It needs a
compared position and at least two shown models; it switches colouring to one colour per model and turns
**Side chains at compared positions** on. The close-up takes the comparison readout as its caption;
a position with an insertion code keeps it (*Site H:100A*).
With the models superposed and **Deviation panel** on (it is on by default), a third panel follows:
**Deviation**, the close-up framed exactly as panel B but with every model drawn solid and coloured by
Cα deviation from the reference — the distance between paired Cα atoms after the superposition — blue
under 1 Å through green, yellow and orange to red at 8 Å and over, residues the alignment did not pair
grey. Panel B says where the site is and which residue each model has there; panel C says how far each
part of it moved. Its legend is the band scale, its caption names the reference, and the figure legend
and methods text gain a sentence defining the bands. Without a superposition the press is not an error:
the figure comes back as the usual two panels and the line reads *align the models to add the deviation
panel*. The viewer's own colour mode is put back afterwards, exactly as the camera and the emphasis are.
The panels are ticked as the *only* panels of the figure builder, in two columns — three with the
deviation panel — with letters, captions and a legend on each, and the Publish tab opens at the
builder, so the next press is
**Download built figure PNG** or **Download built figure SVG**. The screen goes back to what it was — solid, never
left faded — the panels keep their own emphasis, and the whole press is a single ⌘Z. If several
positions are compared the figure covers all of them: the close-up frames every site and their shared
neighbourhood, the panel is named **Sites** and captioned with the set readout, and the overview reads
*Superposed models, 4 sites marked*.

**Legend position.** The **Legend position** control in Publish decides where the colour legend is drawn
on exports: any of the four corners, or stacked as a column down the **left** or **right** side, which
is what a tall single-panel figure usually wants. It applies to the publication PNG and TIFF, the figure
SVG, each panel of a figure built from saved views, and the composite figure, and it is part of the
scene. Wherever the legend and the scale bar would meet, the bar is lifted clear. Since 2.53.0 a legend is
never shrunk: it prints at the chosen text size like the rest of the figure's text, and a legend too wide
for the figure — many bands or chains in the narrow panel of a multi-panel figure, or a single-column
figure — wraps onto as many rows as it needs, so the box grows taller but never wider than the panel; a
stack down one side too tall for the panel goes along the bottom. An entry with no room even on a row of
its own has its label cut with an ellipsis. When a legend still cuts a label, or takes more than half its
panel's height, the export's status line and the checklist say which panel — widen the figure, move the
legend to the bottom, or rename entries shorter under *Figure labels*. The PNG and the SVG wrap
identically.

**Nothing under the legend.** At print size every residue label and measurement value is placed for the
panel it prints in: the legend's box, the scale bar's box and the frame's edge are occupied, so no label
or value prints under the key or half off the figure, and a pile of labels (the values of a dozen
hydrogen bonds at an interface) spreads into the free space around it — down, up, sideways — each with a
leader back to what it names, rather than a column. A compared position's label keeps off its own side
chain. A label you dragged keeps its place unless the furniture covers it. The placement is the
figure's alone: the labels on screen do not move. Labels that still could not be placed clear are
counted in the status line.

**Domain labels and the architecture bar.** With domains defined (Annotate → Domains) or found
(Confidence → PAE domains), **Label domains** writes each domain's name on the structure: one residue
label at the Cα nearest the domain's centroid, in the domain colour, using the legend's names — so a
PAE domain renamed "N-lobe" under *Figure labels* is labelled "N-lobe". Which definition is used
follows the colour scheme: PAE domains when the structure is coloured by them, otherwise annotated
domains, otherwise PAE domains if any were found; the button under the PAE domains always uses those.
The labels are ordinary residue labels: edit their text or size in the label list, export them in PNG
and SVG, carry them in scenes and reports, undo them, and **Clear domain labels** removes only them
(rerun *Label domains* after renaming a domain to relabel). **Download architecture PNG** and **SVG**
draw the linear domain diagram at the output width and resolution: one row per chain, the sequence as a
thin line from its first to its last residue, a coloured box per contiguous domain run with the name
inside (or above when it does not fit), and residue numbers at the chain ends and at every domain
boundary. The same bar is offered as a panel of the composite figure (*Domain architecture*) and, with
**Domain architecture row under the panels** ticked in the figure builder, spans the bottom of the
built figure, reading the domains of the model on screen.

**Figure labels.** The colour legend carries an **Edit labels** button (also *Publish → Edit figure
labels*). It opens a table with the legend's title and each entry in the current colour scheme —
"PAE domains (heuristic)", "D1", "D2"; "Entity", "α ×2"; "Chain", "A" — and a text field beside each.
Type the name the figure should use: "N-lobe" for a domain, the protein's name for an entity, the
subunit for a chain. The legend under the viewport, every PNG, TIFF and SVG export, the composite and
comparison figures and the generated figure legend text ("legend: Lobes — N-lobe, D2") all use the new
names; renamed entries keep their residue ranges on screen, and nothing in the data changes. Blank
keeps the default. Labels are keyed by colour scheme and default entry, so a name given to "D1" in PAE
domain colouring does not touch the chain legend, and they are part of the scene: scenes, session files
and share links carry them, undo covers them, and **Reset labels** clears the current scheme's names.

While **chain** colouring is the active scheme, the swatch beside each chain row in that table is the
same colour picker the Composition table carries, so a chain can be recoloured without leaving the
figure you are composing: click to set it, double-click to go back to its palette colour. It is one
override rather than a per-figure copy — what you set here is what the viewer, the other panels, the
sequence strip and every export show.
Model names in the *Model* legend come from the display name set in the Models tab; annotated domains
are named where they are defined, in Annotate → Domains.

**Figure format.** One button saves the figure, and **Figure format** decides what it writes.
**PNG** and **TIFF** carry the resolution in the file, which is what a journal's figure checker reads.
**PDF** writes a single page whose box is the physical size you chose — 85 mm at 300 dpi becomes a
240.96 pt page — with the figure embedded as one image, deflated losslessly where the browser supports
it and JPEG-compressed where it does not; the text in a PDF is part of that image, so keep the SVG if
an editor may need to retype a label. **JPEG** and **WebP** are lossy and carry no resolution field:
they are for slides and email, and the publication checklist says so and offers PNG in one click. A
browser that cannot encode WebP saves a PNG instead and the status line tells you. **Download figure
SVG** is unchanged: raster molecule, vector labels, legend and scale bar.

**Comparison figure.** With the synchronized multi-view on, **Download comparison PNG** renders every
panel at the chosen size and stitches them into one lettered figure with each model's name and mean
pLDDT in a caption strip at the chosen text size; the whole figure is therefore columns × the chosen
width, which the status states (*2008 × 860 at 300 dpi (170 mm wide)*). The total is capped at roughly 24 megapixels, so six panels at a large
size come out smaller per panel than one. With *pLDDT legend on exports* ticked and confidence
colouring active, the four-band legend is drawn onto both kinds of PNG, and the comparison figure gets
a footer with the legend and your project title.

**Scale bar.** Choose 10, 20, 50 or 100 Å. The bar is measured along the screen's horizontal axis
at the model centre, shown bottom-right on screen, and drawn into PNG, TIFF and SVG exports with the
legend. A bar that does not fit a panel of an export — wider than 90 % of it, or under 8 px — is drawn
at the nearest offered length that does (the longest shorter one for a bar too wide), labelled with
the length it is, and the status line says so (*scale bar shortened to 20 Å in panel B*), as does the
publication checklist, since the panels of one figure then carry bars of different lengths. Only when
no offered length fits is the bar left out, and the status line says that instead. In perspective projection the bar is exact only at the model's depth; use orthographic
projection for figures that carry one.

**Vector figures.** **Download figure SVG** and **Download comparison SVG** write the same figures with
the molecule as a raster image and everything drawn over it — residue labels, measurements, arrows,
callouts, markers, corner titles, panel letters, captions, legend — as SVG elements. A measurement's
text, colour, solid or dashed line and the place you moved its text to (with its leader line) are written
exactly as on screen, in the SVG as in the PNG, PDF and TIFF, and every label takes the PNG's colours
— its box the figure's background, its text the ink that reads on it, its leader line slate grey
unless the label has a colour of its own — whichever interface theme you work in; *Outlined text* is one
text element stroked in the paper colour under its letters (`paint-order="stroke"`), so it stays a
single editable string, and *Plain text* labels have no box in either file. Open the file in
Illustrator, Inkscape, or Affinity to restyle type, recolour arrows, or move a label without
re-rendering.

**Legend key.** **Download legend key** saves the figure's colour key on its own: a small image of the
title and every entry with its exact swatch colour and its name, as the legend on the figure draws them
(Figure labels renames included), in the figure font, at the figure's text size, in its ink on its
background — a transparent figure gives a transparent key. It writes the format chosen in **Figure
format** (PNG and TIFF with the resolution, PDF at its physical size, JPEG, WebP), named
`<figure title>-legend-key.png` (`protein-figure-legend-key.png` without a title). **Download legend key
SVG** writes the same key with editable text. The key is drawn by the code that draws the legend on
every exported figure, from the same layout — the same text size, the same width to wrap in, the same row
or stack — so the key and the figure's legend are one drawing, swatch for swatch, row for row and at one
type size. The one difference: on a transparent background the key has no panel behind it, where the
figure's legend keeps its light panel to stay legible over the molecule. A line drawn on the model is
keyed as a line — hydrogen bonds and salt bridges, and plain distances and angles (`Distance (crimson,
dashed line)`); a ramp (the sequence spectrum, N → C) as a bar; residue-type colouring names only the
classes the shown polymers have, amino-acid colouring the residues present (one entry per colour); a
faded chain or model is keyed in the tint it is drawn in. The box under the buttons
says the same key in words, ready to paste into the figure legend and edit — `Model: model_a (purple);
model_b (cyan); model_c (orange).` or `pLDDT: <50 (orange); 50–70 (yellow); 70–90 (light blue); ≥90
(dark blue).` Each colour is named by the nearest of a few dozen colour words measured perceptually
(CIEDE2000), and the hex code is added only where two entries would otherwise share a word; a long chain
key that stops at `+N more` is written out in full, and, being a sentence, it names every model by its
full display name (`ens.pdb · model 2`), not the shortened form the drawn key fits in (a Figure-labels
rename still wins). **Copy legend text** copies it. The drawn key and the standalone key image keep
`+N more` alike — the two match exactly — and the text starter lists every entry. The image, the SVG
and the text are drawn at the moment you ask, so they follow the colour scheme, the models shown, their
colours and the Figure labels — there is no stored copy to go stale. A colour scheme with nothing to
name (element colouring, a single model in its own colour) greys the buttons out and the box says why.
**Download all views (ZIP)** puts the key in the ZIP as `legend-key.png` and `legend-key.svg` — one pair
per distinct key, named after the first view that uses it, when views are coloured differently. The
**Colour legend on exports** switch (place on figure), **Legend position** and **Edit figure labels**
sit with the key's buttons and its text box.

**Figure keys for multi-panel figures.** The built figure (**Download figure key**), the composite
(**Download composite key**), the comparison (**Download comparison key**) and the per-model figure
(**Download per-model key**) each have a key of their own, worked out when you press it from the panels
as they are then: one image with a block per distinct key, headed by the letters of the panels it
applies to (`Panels B, C`), each drawn exactly as that panel's legend — the 3D views' colours, the PAE
and RMSD scales as ramps, the profiles' model lines and shaded bands, the domains of the architecture
bar. One ZIP holds it in the **Figure format**, as SVG, and as `…-legend-text.txt`, a text starter per
panel (`Panel A — Chain: A (blue); …`).

**Video.** Record a 5, 10, or 15 second WebM of the structure spinning. Chrome and Firefox support
this; Safari does not, and the viewer will say so.

**All views as a ZIP.** **Download all views (ZIP)** renders each saved view as a publication PNG
at the current output settings — print size, resolution, text size, legend, scale bar — named
`01-A-<view>.png` onward (the letter is the view's panel letter in the figure; a view left out of the
figure has none), together with `captions.txt` (title, captions, notes and the generated
figure legend). Large view sets take a while; the button counts progress.

**Saved views.** Save the current camera, model selection, colours, representation, and background
under a name and caption. Saved views can be reloaded, become the panels of the figure builder,
be exported as caption text, and be followed as a guided tour inside the shared report.

**Figure builder.** Saved views are the panels. The table under *Figure builder* lists every saved
view with an include switch, its panel letter, an editable caption and move up/down buttons; the
letters follow the order of the included views, and the saved-views list, *Download captions* and the
views ZIP use the same letters (a view left out of the figure shows —). Choose **Panel columns** (Auto picks a near-square
grid, or 1 to 4), the **Captions** style (name and caption, name only, caption only, none), and
whether each panel carries its **legend and scale bar**. A built figure never draws a legend over a
panel's image: each panel's legend goes in a band between its image and its caption, at the figure's
text size and wrapped to the panel's width, every panel of a row sharing the band's height; when every
panel has the same key it is drawn once, centred under the last row of panels (above the architecture
row). The scale bar stays on the image, **Legend position** does not apply to built figures, and
**Download figure key** is drawn from the same layout. The estimate line's height leaves out the legend
band, which is known only once the panels are rendered. **Download built figure PNG** renders every
ticked view from its own camera, colour scheme, model selection and background at the same text
size, puts the letter and caption in a strip under each cell, and writes the resolution into the
file; **Download built figure SVG** does the same with vector captions, labels, legends and scale bars.
A corner title (Annotate → screen text) belongs to one figure and is printed in no panel of a built
figure, PNG or SVG; add it as a caption or in the layout program.
A caption wraps onto up to three lines; one longer than that ends in an ellipsis, and the estimate
line and the download's status say which panel's caption was shortened.
The cells share the aspect ratio set under *Output* and are sized so the whole figure is exactly the
chosen figure width: a 178 mm double-column figure stays 178 mm whether it holds two panels or six,
and the estimate line gives the pixel size of the figure and of each panel before you render. The
builder options are part of the scene and which views are included travels with the saved views,
so a session file or share link reproduces the figure.

**Figure templates.** The figures of one paper have to match each other, so the whole presentation
of a figure can be saved under a name and applied again — in this session or a month later. Type a
name under the builder (*Main figures*, *Supplementary*) and press **Save template**: the panel
columns, captions, panel letters, per-panel legends and architecture row, the output mode with its
width, aspect, resolution and text size (and the pixel size and scale for pixel mode), the figure
format, the legend switch, the legend position and the scale bar are stored together in this
browser. Pick a template from **Saved templates** and press **Apply**, and every one of those
controls goes back to it, with a line saying what changed at a glance — `Template "Main figures"
applied · 2 columns · 178 mm at 300 dpi`. **Delete** forgets one, after asking — a template is not
part of the undo history. A template carries presentation
only — never the ticked views, the models, the camera, the colours or any file name — so one saved
for an earlier project is safe to apply here: it changes how the figure is drawn, never what is in
it. Up to 20 are kept, listed by name; saving a name that already exists replaces it and says
`updated`. The current settings also travel in the scene as `figureTemplate`, so a scene file,
session file or share link reproduces the figure's presentation as well as its contents.

**Reports.** **Share report** builds a standalone HTML file with the coordinate data embedded —
including aligned positions if you superposed models, plus labels, measurements — with their text,
colour, line style and moved text — and figure annotations. Choose whether it carries the models currently shown or every loaded model; the
estimated size is shown before you build it. The report opens with no server and lets a reader show
one to six synchronized panels (it starts with the panels you had open), pick a model per panel, step
every panel forward and backward or cycle automatically, spin and fit them together, switch the
background and the colour scheme (including residue charge, hydrophobicity, residue type, amino acid
and secondary structure), show ligands as sticks or spheres or hide them, follow your guided views,
read pLDDT and PAE for the focused panel, and export a stitched lettered PNG or a composite video of
their own. Chains you hid stay hidden in the report, and so do measurements with an end on one. The
report shows the figure's colour key for the scheme its own colour select is on — the same entries,
swatches and lines as the figure's legend, hydrogen bonds, salt bridges and distances named — with the
key's text starter under it. A hydrogen bond or salt bridge whose value is hidden (more than 40 drawn at
once) is a bare line in the report, as everywhere else. Under every panel a sequence strip shows the model's
residues in the panel's colour scheme, one row per chain, hidden chains dimmed: hover to read chain,
residue and pLDDT, click to zoom that panel to the residue. The report reads residues as the viewer
does: insertion codes from an mmCIF file (100, 100A and 100B are three residues), and a modified
residue written as HETATM but bonded into its chain (a phosphothreonine) drawn and listed with the
chain, not as a ligand.

Two controls govern size and portability. **PAE in report** keeps the heatmaps at full detail (up to
400 × 400), compacts them to 200 × 200, or omits them; the size estimate updates as you switch.
**Embed 3Dmol.js for offline use** inlines the rendering library — about 500 KB, which the size
estimate counts — after re-checking it against the page's integrity hash, so the report opens with no
network at all. Leave it off when the recipient will be online and you want the smallest file; the
report then loads 3Dmol.js from the CDN with the same integrity hash the viewer uses. The report's
header calls its models predictions only when it holds a predicted one.

**Provenance.** Fill in the figure title, model source, method and version, and notes. These travel
into the report header, the caption export, and the scene manifest.

**Figure legend.** **Write figure legend** drafts a legend from the scene: models shown,
representation, colour scheme with its bands written out, any low-confidence cut, ligand handling,
the alignment reference, method and per-model Cα RMSD, whether panels are synchronized, labelled
residues (a label you renamed is followed by its residue, `Catalytic Ser (SER195 · C)`), highlighted
ranges, measurements with the atoms they join, their values and their text
(`HIS57 · B NE2 ↔ SER195 · C OG 3.02 Å (H-bond)`), annotation text, and your provenance
notes. The text is copied to the clipboard and appears in an editable field. It is a draft in the
tool's words; edit it into yours.

**Methods text.** **Write methods text** drafts the paragraph a Methods section needs: how the
models were superposed (Kabsch least squares on Cα atoms, and whether the pairs came from chain and
residue identifiers or from sequence alignment), that RMSD is over all paired Cα atoms without outlier
rejection, how RMSF and Cα deviation are defined, the PAE-domain heuristic with its cutoff, the
contact and ligand-site cutoffs, how extent and radius of gyration are computed, the colour scale in
use, how the distances and angles shown were measured (between Cα atoms, or between the atoms the
figure legend names), any hidden low-confidence residues and the export size — with the viewer and
3Dmol.js versions and a pointer to the validation record. It opens by saying what was inspected:
*Experimental structure (PDB 5CHA)* for a model with an experimental method record or fetched from the
PDB, *Predicted structures* for models with pLDDT or a predictor's confidence files, and *Structures*
for a mixture or anything else. Only sentences that apply to the current scene are written.

**Session files.** **Save session file** writes one ZIP that carries the models themselves (their
coordinate text), every confidence matrix as binary floats, the current alignment, labels, selections,
measurements, annotations, named domains, per-residue data, saved views, provenance and every setting.
**Open session file** — or dropping the ZIP onto the page, or choosing it with **Choose model files** —
restores all of it, on any computer, with no other files. A session is a whole workspace, so it
*replaces* the page: with models or work on the page it first asks *Replace the … and the work on this
page with the session? Cancel keeps the page.*, and the status then counts the models on the page.
Replacing cannot be undone (the models it replaced are gone). Scene JSON is the opposite: it carries
records for the models you already have and applies them to the page's models by file name. It is the
way to stop work and continue
later, to move between machines, or to give a colleague the exact state behind a figure. The file
name starts with the figure title when one is set. Compared with the two other ways of keeping work:
the browser autosave is automatic but stays on this machine and skips coordinates over 80 MB and PAE
matrices over 1 500 tokens; scene JSON is small and reproducible but expects the original files
alongside it.

**What the report carries.** Beyond models, coordinates after alignment, labels, selections,
measurements, callouts, named domains and per-residue data, the report reproduces the silhouette
outline and depth cueing you had on, draws faded chains the same way, and shows the interface
contact map beside the PAE heatmap when one was computed for a model that is in the report.

**Share links.** **Copy share link** builds a URL that reopens the current scene in the viewer:
the models that were fetched by identifier, plus the camera, representation, colours, projection,
background, synchronized panels, labels, selections, measurements, figure annotations, and title.
The scene is compressed into the URL fragment (the part after `#`), so nothing is sent to a server
and the link works wherever the viewer is hosted. Files you opened from disk cannot travel this way —
the recipient has no way to fetch them — so they are left out, and the status line says how many.
Saved views whose models were fetched by identifier travel in the link too, so the recipient can
follow your guided tour. Emphasis and faded chains travel with the models. The recipient's viewer
matches each model by what it was fetched as, not by its name on your page: a model you named
`1brs.cif (2)` because a local `1brs.cif` was open beside it is the recipient's `1brs.cif`, and a
recipient's own local file of the same name is never taken for it. If some records find no model
(a fetch that failed), the status line says how many. Links are typically one
to three kilobytes; a scene with many annotations may run longer, and every modern browser accepts
fragments far larger than that.

## Publishing a figure

A checklist that fits most journals and theses:

1. **Set the view.** Fit, then rotate in 90° steps (X/Y/Z keys) so companion panels share an
   orientation; orthographic projection for anything with a scale bar or distances.
2. **Choose what the colours mean.** pLDDT for confidence, Cα deviation after *Align visible* for
   disagreement, chain or annotated domains for architecture, Okabe–Ito (*Appearance → Colour-blind-safe
   palette*) whenever chains or domains carry the message. Keep the legend on.
3. **Hide what distracts.** Low-confidence residues below 50 or 70, chains not under discussion, water
   (never shown), ligands as sticks or hidden.
4. **Annotate.** Residue labels, arrows, callouts, measurements; nudge labels into place; a corner
   title for the panel letter.
5. **Set the output.** *Print size*, 85 mm for a single column or 178 mm for a double, 300 dpi (600 for
   line-heavy figures), 7–8 pt text, Arial/Helvetica unless the journal says otherwise, scale bar if
   dimensions matter.
6. **Export.** PNG or TIFF for submission systems, SVG when a designer or Illustrator will finish the
   type. Comparison PNG/SVG for lettered multi-panel figures.
7. **Write the legend.** *Write figure legend* drafts it with the colour bands, cut-offs, alignment
   statistics, print settings and rendering credit; edit it into your voice.
8. **Keep the scene.** Download scene JSON next to the structure files so the figure can be rebuilt,
   and share a link or report with co-authors.

## How to cite

Awuah, M. B. (2026). *Protein Structure Viewer* (version 2.10.0) [software].
https://github.com/mbaffour/protein-structure-viewer. Each GitHub release is archived on Zenodo with
its own DOI; cite the DOI of the release you used, which the release page shows. Metadata for
reference managers is in `CITATION.cff` (GitHub shows a "Cite this repository" button from it). The
viewer renders with 3Dmol.js, which should be cited as well: Rego, N. & Koes, D. (2015). 3Dmol.js:
molecular visualization with WebGL. *Bioinformatics* 31(8), 1322–1324.
doi:10.1093/bioinformatics/btu829. *Help → How to cite* in the viewer has both.

## Your work is kept

A moment after every change, the open models (coordinates and confidence data), annotations,
domains, per-residue data, views and settings are saved in the browser's IndexedDB. Reopening the
page shows *Restore your last session?* with the model count and time; **Restore** rebuilds it,
**Not now** leaves it for later — it is offered again on the next visit — and **Forget it** deletes
it. Opening or fetching other work takes the banner down, since the autosave then holds the new work. Sessions above 80 MB of coordinates are
not autosaved (the viewer says so once). The copy lives only in that browser profile; scene JSON,
reports and share links remain the deliberate ways to keep or hand over work.



**Label style (Annotate).** Three ways to draw every label, measurement value and annotation text:

- *Outlined text* (the default on a new page) — the letters alone with a thin edge in the paper
  colour, the figure's background (white when it is transparent). The edge is what lets dark text read
  over a dark cartoon or light sticks, without a box covering the structure behind it. On a dark
  background the edge is dark and the text light.
- *Boxed* — the letters on a small card of the paper colour with a thin border; reads on anything, and
  covers what is behind it.
- *Plain text* — the letters alone, nothing around them, for those who want exactly that.

The same choice sits beside **Show distances** under Annotate → Ligands, so the labels Focus writes
can be switched where Focus is pressed; the two are one setting. It is remembered for your next visit
once you choose it, saved in scenes, sessions and share links, and used by every export — PNG, PDF,
JPEG, WebP, TIFF, the SVG, per-model panels, built figures, the composite figure and the site figure —
and by the HTML report. A scene or session saved before 2.55.0 opens in the style it was saved in
(Boxed, as before), whatever the default.

**One label boxed, the rest outlined.** The residue card (the editor that opens when you click a
residue or a label, or press L) has a small **Box** switch at its top. It shows how this text is drawn;
switching it makes the choice this label's own: on puts it on a card whatever Label style says, off
draws it outlined (or plain, when Label style is *Plain text*). Switch it before pressing Label and the
new label is made that way. A measurement's editor (its value, or Edit on its row) and annotation text
have the same switch. Each switch is one undo step and travels in scenes, sessions, share links and
the report; a label you never switched follows Label style.



## Composite figure

In the Publish tab, under the export buttons. **Download composite figure** renders one lettered
figure at the chosen print size and resolution: panel A is the 3D view as it stands (with the legend
and scale bar you have chosen), followed by the panels you tick — the **PAE heatmap** of the current
model, the **pLDDT profile** of the displayed models, and the **contact or distance map** when one has
been computed in the Compare tab. Each panel is rendered fresh at output resolution, never scaled up
from the screen, and carries a caption; the file carries its resolution. The pLDDT and RMSF profiles
are laid out at the size of their cell with their axis text at the chosen point size, and the PAE
heatmap has a colour bar from 0 to its maximum in Å. Every caption, panel letter, panel A's legend, the profiles' keys (the RMSF profile keeps its band key,
the pLDDT profile names every model it plots, and its caption names any shown model without pLDDT) and
the labels of the contact map, RMSD matrix (the medoid marked ★) and architecture bar print at the
chosen text size. Panel A names every model it shows and gives its legend a band of its own under the
molecule, which is drawn with the screen's camera in the rest of the cell; captions
wrap onto up to three lines, and a chart that cannot hold its text in its cell makes its row taller
(the status says so) rather than shrinking the text. At a print size the figure is the width chosen,
however many columns (the status gives the printed width); a pixel export keeps each cell at least
300 px wide. Choose one, two or three
columns. Panels that are not available for the current model are greyed out and unticked, with the
reason in their tooltip, and come back as you left them when they become available; the pLDDT profile
starts ticked only when every shown model carries pLDDT. The result is the confidence figure most AlphaFold papers need, assembled in one step; open
it in Illustrator or Inkscape for the final layout if the journal needs a different arrangement.

## Publication checklist

At the foot of the Publish tab. The viewer reads its own settings and lists, with a tick, a warning
or a note, what a journal's figure guide or a careful reviewer would raise: a pixel export that
carries no physical size; resolution below 300 dpi; text under 7 pt at the printed width, and any text
that prints below the chosen size (it ticks "Text 8 pt" only when nothing in the figure is smaller, and
names what is — `residue labels at 6.7 pt (size 10)`); a legend that cannot fit its panel at the text
size; chain,
entity or domain colours that are not colour-blind safe; a colour scheme whose legend is switched
off; a scale bar in perspective projection, where its length depends on depth; a scale bar the last export
had to leave out of a panel because it did not fit there (the export's status names the panel; choose a
shorter bar); several models shown
without superposition; a pLDDT cut that hides residues; a dark or custom background; many chains
without an outline; no figure title. Warnings have a one-click fix where one exists (use print size,
use Okabe–Ito, draw legend, switch to orthographic), and the status line says what each one set. The
list refreshes as you change settings — the legend switch, the scale bar and the title field
included — and
the badge on the heading reads *ready* when no warning remains. It is a checklist, not a judge:
notes are suggestions, and a warning you have a reason to ignore can be ignored.

## Figure finishing

**Outline and depth cueing (Appearance).** *Outline* draws a silhouette line around every
element — thin for most figures, bold for small panels — so overlapping chains stay legible at
column width; the line is dark on light backgrounds and light on dark ones. *Depth cueing* fades
the parts farthest from the camera. Both are properties of the view rather than of a model:
they apply to the main view, every synchronized panel, every PNG, TIFF and SVG export, and
they are saved with scenes and sessions.

**Fading a chain (Models → Composition).** The *Faded* switch keeps a chain visible but blends
its colour most of the way into the background, which spotlights the other chains without
removing the context. Faded chains are drawn that way in panels and exports, are dimmed on the
sequence strip, and are saved with scenes. *Show all chains* clears hidden and faded chains
together. Spectrum and element colouring cannot be faded, because those colours are computed
inside the renderer.

**Journal presets (Publish).** Choosing a journal sets the print width, the resolution (300 dpi),
the text size and Arial from that journal's figure guide: Nature 89 / 183 mm, Science 55 / 121 /
184 mm, Cell Press 85 / 114 / 174 mm, PNAS 87 / 178 mm, PLOS 190 mm, eLife 85 / 170 mm. Guides
change; treat the preset as a starting point and check the current instructions before you
submit. Every setting can still be changed afterwards; once one is, the select goes back to *Choose a
journal…*, since the figure no longer follows that guide.

**One panel per model (Publish).** Renders every shown model — or, when one model is shown,
every model of the current run — from the camera of the main view into one lettered figure of
the chosen width (the panels share it, as in the figure builder; the status gives the width in mm),
with the model name and mean pLDDT under each panel at the chosen text size and the resolution
written into the PNG. This is the "five models, identically framed" figure that a reviewer asks for
first. Align the models first if you want superposed frames rather than the raw coordinates.

## Reproducible scenes

**Download scene JSON** writes a manifest describing the scene without the coordinates: a SHA-256
hash of every structure file, the camera, model order and visibility, colours, labels, selections,
measurements, saved views, comparison and alignment settings, and your provenance notes.

To restore one, load the structure files first, then pick the scene JSON under **Restore scene JSON**
(or just drop the JSON in with the files — it is applied once structures are present). Hashes are
recomputed on restore, and the status line warns if any file no longer matches the one the scene was
saved from. Records whose model is not on the page are dropped, and the status says how many
(*Scene restored · 2 records matched no model on this page*). A restore replaces the labels,
selections, measurements, annotations and saved views on the page, so it is one undo step:
<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> (*Undid scene restore*) brings back what it replaced — the
colour scheme, representation, background, projection, title, model colours and camera included — and
redo puts the scene back. A session file is different: it replaces the whole page (see *Session files*).

The manifest is what you archive alongside a figure so the scene can be rebuilt later. It is not a
substitute for keeping the coordinate files.

## Recipes

Three workflows the viewer was built around, end to end. For the same ground covered a step at a
time — with what you should see after each press, and a public structure to practise on — see
[`TUTORIALS.md`](TUTORIALS.md).

**A thesis figure comparing several predictions.** Drop the result archives. In **Models**, order by
ranking score and hide anything you will not show. In **Appearance**, colour by pLDDT confidence and
choose orthographic projection. In **Compare**, turn on **Synchronized multi-view**, add a panel per
model, and leave the sync on *Rotation only* if the models differ in size. Drag any panel until the
view makes your point, press <kbd>F</kbd> to refit. In **Annotate**, draw the arrow or callout that
names the feature, and add a corner title. In **Publish**, pick the size and scale, then **Download
comparison PNG**; save the view under a name too, so the same camera can be reused.

**A report a reviewer can open on a laptop.** Load only the models the report should carry, or set
*Report contents* to *Models currently shown*. Fill in the provenance fields — title, run, method —
they become the report header. Save two or three named views with captions; they become the guided
tour. Leave the multi-view on with the panels you want the reader to start from, and press **Share
report**. The single HTML file embeds coordinates, aligned positions, confidence, PAE, labels, and
annotations, and opens with no install. Download the scene JSON alongside it for your own records.

**Checking a superposition honestly.** Show the models to compare, pick the reference in **Compare**,
run **Align visible**, and read the table: aligned Cα count, identity, chain mapping, RMSD. If the
mapping is not what you expected, switch residue mapping and align again. Then enable the multi-view
with *Rotation and zoom* so every panel shares the exact camera, add a distance measurement across the
region of interest, and quote the alignment statistics next to any RMSD you report.

## Working with large AlphaFold archives

Archives with hundreds of predictions are handled with a few deliberate compromises:

- Multi-model archives — and multi-model PDB and mmCIF files, an NMR ensemble — opened on an empty page
  open in one-at-a-time mode rather than as a single overlay; added to models already open, they follow
  the View mode in use. A multi-model file is read up to its first 100 models.
- Only the first model of an archive is parsed eagerly; the rest are parsed when first displayed.
- Above 40 loaded models, models that are not displayed and not referenced by an annotation are
  released from GPU memory and re-parsed on demand.
- `*_full_data_*.json` files are scanned byte by byte rather than parsed whole: the PAE matrix is
  copied into compact Float32 rows and the contact-probability matrix, which the viewer does not use,
  is skipped. A five-model, 4 410-token assembly (175 MB of confidence JSON per model) opens in about
  eight seconds and keeps the browser well under a gigabyte.
- Above 25 models in one archive, the `*_full_data_*.json` PAE payloads are skipped altogether. Drop the
  specific ones you need separately.
- PAE matrices above 1 500 tokens are not written to the session autosave; everything else is. The
  restore says so, naming the models (*the PAE of … was too large to autosave*); reopen the archive to
  get them back, or keep them with **Save session file**.
- The model list renders 60 rows at a time.

## Validation

The analysis numbers are cross-checked against an independent implementation. In `tests/`:

```
python3 reference.py <folder of one run> <chain> <cutoff>   # Biopython + numpy → <folder>/reference.json
node validate.mjs <folder> [archive.zip]                    # drives the viewer, compares, exits non-zero on disagreement
```

The folder holds a run's `*_model_*.cif`, `*_full_data_*.json` and `*_summary_confidences_*.json`
(unzip the archive and drop `msas/` and `templates/`). The reference script computes the mean Cα pLDDT
of every model, the Kabsch RMSD of each model onto model 0 with Cα atoms paired by chain and residue
id, the per-residue Cα RMSF across the superposed models, the radius of gyration and the exact maximum
Cα–Cα distance of model 0, and the residues with any heavy atom within `<cutoff>` Å of `<chain>`. The
validator loads the same files (or the archive, to exercise the ZIP path), runs *Align visible* in
identifier mode with model 0 as reference, reads the same quantities through the viewer's debug hook and
prints a table. Tolerances are 0.01 for pLDDT and 0.001 Å for distances; the residue set must match
exactly. `VALIDATION.md` at the repository root records the results on three real runs.

Since 2.51.0 the same check also covers every residue's contacts on the contact-map chain (the residue
card's list: neighbour set, closest heavy-atom distance and atom pair, Cα–Cα distance) and the
closest heavy-atom distances behind *Distance from selected residue*.

**Reproducibility: against measured structures.** Contacts and distances are also checked against
numbers this project did not compute. `npm run validate:experimental` (in `tests/`, offline, run in CI)
loads three deposited crystal structures and compares the viewer with PDBePISA's hydrogen bonds and
salt bridges across the interfaces of haemoglobin (2HHB) and barnase–barstar (1BRS) — every bonded atom
pair's distance to 10⁻³ Å, and every bonded residue pair present in the contacts list — and with the
published catalytic-triad distances of α-chymotrypsin (5CHA). The sources and results are in
`VALIDATION.md`, section *Against measured structures*.

Not covered by the check: the sequence-aware pairing (a design choice, not a computed quantity —
inspect its reported chain mapping and identity), the PAE-domain heuristic (it is only checked to run
on real matrices without error), interface geometry and buried area, and anything drawn rather than
computed.

## Troubleshooting

**"The 3Dmol.js rendering library could not be loaded."** The page could not reach
`cdnjs.cloudflare.com`. Check connectivity, and any extension or network policy blocking CDNs. The
viewer needs that one fetch at startup; everything afterwards is local.

**A model loads but shows nothing.** Check the red notice under the upload card. A file with no
readable atoms is reported there and its visibility switched off.

**pLDDT reads "—".** The file has no Cα B-factor values to average — normal for experimental
structures and for prediction tools that do not write pLDDT into the B-factor column.

**Confidence JSON did not attach.** Matching is by file name. A confidence file is paired with a model
when their stems match after stripping the `_confidences`, `_summary_confidences`, `_full_data`, and
`_model` suffixes, or via `ranked_N` ordering, or via a `seed-X_sample-Y` name. ColabFold files match
once `_unrelaxed_`, `_relaxed_` or `_scores_` is set aside; Boltz files once the `confidence_`, `pae_`,
`plddt_` or `pde_` prefix is; Chai-1 files by `model_idx_N`. If yours does not match any of those,
rename it to its model's stem plus `_confidences.json`.

**The PAE map says residues were not matched to rows.** The matrix has a different number of rows from
the model's residues (and from its residues plus ligand atoms). This happens when a PAE file is paired
with a model it was not computed for, or with a model whose ligands were removed. The map is still
drawn; chain boundaries, PAE domains and ligand-site PAE are not, rather than being assigned to the
wrong residues.

**Alignment produced no rows.** Fewer than three Cα atoms could be paired. Switch to sequence-aware
mapping, or check that the models actually contain protein chains.

**Video recording is unavailable.** `MediaRecorder` canvas capture is not implemented in Safari. Use
Chrome or Firefox, or export a PNG.

**The report is enormous.** It embeds coordinates for every model it carries. Switch **Report
contents** to *Models currently shown* and hide everything you do not need.
