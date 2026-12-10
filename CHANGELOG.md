# Changelog

All notable changes to this project are recorded here.

## 2.55.0

### Added

- **Outlined text: labels without a box that still read.** A third *Label style* beside *Boxed* and
  *Plain text*: the letters alone, with a thin edge (halo) in the paper colour — the figure's
  background, white when it is transparent — so dark text reads over a dark cartoon and light sticks
  without a box covering the structure. On a dark background the halo is dark and the text light. It is
  drawn the same on screen, in comparison panels, in every export the export viewer draws (PNG, PDF,
  JPEG, WebP, TIFF, per-model panels, built figures, composite panel A, the site figure) and in the HTML
  report: 3Dmol cannot stroke text, so the halo is the label's text stroked onto a canvas exactly where
  3Dmol fills its letters and handed to the label as its background image. The SVG writes it as one
  text element stroked in the paper colour under its fill (`paint-order="stroke"`), so the words stay
  one editable string. The halo is three tenths of the text size (never under 2 px) everywhere.
  Dragging, the canvas label editor and *Separate labels* measure an outlined label as they measure a
  boxed one. Checked by suite steps `[l55 A]`–`[l55 I]`.
- **A Box switch on the residue card.** The editor that opens on a residue, a label, a measurement's
  value or annotation text has a small **Box** switch: it shows how that text is drawn, and switching it
  makes the choice the text's own (`box` in scenes) — on, boxed whatever Label style says; off, outlined
  (plain under *Plain text*). Switched before **Label**, the new label is made that way in the same undo
  step; otherwise each switch is one undo step. It travels in scenes, sessions, share links and the
  report; a label never switched follows Label style.
- **Label style beside Focus.** Annotate → Ligands shows *Label style* beside *Show distances* — the
  same setting as Annotate's, so Focus's labels and values can be made outlined where Focus is pressed.

- **Draw on the figure.** A **Draw** button over the view (and Annotate → *Draw on the figure*) opens a
  compact toolbar along the top of the view: **Select**, **Arrow**, **Line**, **Text**, **Box**,
  **Ellipse** and **Bracket**, a colour, a line width (thin, medium, thick), **Dashed**, arrowheads at
  the end or at both ends, and **Fixed on the figure**. Shapes are drawn by dragging anywhere on the
  view, not only from atom to atom; text is placed with a click and typed in place (several lines
  allowed). A shape is pinned to the molecule — it turns and zooms with it, each point at the depth of
  the atom under it — and an arrow or line end let go within 10 px of an atom snaps onto it and stays on
  it; *Fixed on the figure* keeps it in place on the figure instead. Boxes, ellipses and brackets keep
  their screen shape and never skew. A click selects a shape: drag to move it, handles to reshape it,
  the toolbar edits its colour, width, dash, heads and Fixed in place, arrow keys nudge it, Delete
  removes it, a double-click edits text; each change is one undo step, and every shape is listed in
  Annotate → Figure annotations with Select and Remove. Text follows the figure font, the text size and
  the label style. Shapes are in every export exactly as on screen — PNG, TIFF, JPEG and WebP at print
  size, SVG as vector paths, PDF with vector strokes, per-model and comparison panels, built figures,
  composite panel A, the site figure and the HTML report — and in scenes, share links and the session.
  They are not data groups, so they are not in the key.

### Changed

- **New pages draw labels as Outlined text.** A page with no label style chosen now opens on
  *Outlined text* instead of *Boxed*. A scene, session or share link opens in the style it was saved in,
  so work saved before 2.55.0 opens boxed (a scene with no label style, from before the setting existed,
  opens boxed too). A *Boxed* that earlier versions stored with every other preference, without anyone
  choosing it, no longer counts as a choice; one chosen from 2.55.0 on is remembered. The regression
  suite keeps its own pages on Boxed, the style its earlier steps were written against.
- The residue marker and the contacts-row hover label stay on their card whatever the label style: they
  are the card talking, not labels.

- **Clear annotations** also clears the shapes drawn with the Draw toolbar.

### Fixed

- **A new background redraws the labels.** Labels take the paper's colours — a box's fill, outlined
  text's halo, the ink that reads on either — but changing Background (or letting go of its colour
  well) only recoloured the view, so on screen a box kept the old paper until something else redrew
  it. The exports were always right, since they draw their labels afresh.

## 2.54.0

### Added

- **Focus on a ligand or a residue.** **Focus** — on the residue card, on each row of Confidence →
  *Ligand sites*, and as Annotate → **Ligands** (a picker of the model's ligands and ions with *Focus*
  and *Clear focus*, unavailable with a note when there are none) — turns the view onto one site in one
  undo step: the side chains of the residues with a heavy atom within 5 Å are drawn as sticks in
  element colours; the residues at either end of its hydrogen bonds, salt bridges and metal
  coordination (or the six nearest) get short labels — `His163`, `ATP` — as ordinary labels; the
  interactions are drawn through the same path as *Polar contacts*, without their values unless
  **Show distances** (beside Focus, remembered, off to begin with) is on — the switch turns the values of
  the current Focus on or off in one undo step; and the camera zooms onto the group and those partners,
  keeping the orientation (a short glide, a jump under reduced motion; an ion's small site is framed
  whole). The labels, and the values when shown, are placed at that framing clear of one another, of
  the group's own atoms and of the edge of the view. While the Focus is on, its model's cartoon is
  drawn see-through (**See-through cartoon**, beside Focus, on to begin with, remembered and written in
  scenes) and its lines twice as wide as other measurement lines, as cylinders on screen too, so the
  sticks and lines behind a helix or loop are seen — on screen, in PNG, SVG and PDF, panels, built
  figures and the report; Clear focus and Undo take both away with the focus. The card closes and the
  status says what was drawn.
  **Clear focus** removes exactly what Focus added and leaves the camera; a second Focus replaces the
  first. The focus travels in scenes, share links and the kept session, the HTML report draws the site
  sticks, and the exports draw the sticks, labels and lines as they draw any other (the sticks are
  part of the model's style, which every view and export takes). Checked by suite steps
  `[u54 E1]`–`[u54 E3]` and `[u54 G1]`–`[u54 G3]` (one undo step, orientation kept, labels are the
  interaction partners, Clear focus keeps a label of yours, Undo/Redo, a second focus, a round trip
  through a scene, a restored session and a share link, the SVG labels and lines, the report sticks;
  the framing closer than the whole site; values off, the switch, its undo and its memory; no label box
  over another, over the group or past the edge on the ATP, its Mg and the Mpro inhibitor; the
  see-through cartoon on screen, in the PNG's viewer and the report, gone with Clear focus and back
  with Undo, the switch remembered and in the scene; the SVG's Focus lines twice a Polar contacts
  line's width, `[u54 G5]`).

- **Metals in the card's Contacts list.** A contact that is a metal coordination carries a **metal**
  tag in the metal colour, as an H-bond or salt bridge carries its own, and a ligand's or a residue's
  list now includes the metals it binds (the ATP's two Mg, Asp147's), which the list — polymer
  residues only — left out. `[u54 G4]`.

- **Colour one residue from its card.** The card's **Colour** now has a colour well beside it (the
  *Highlight colour* to begin with): Colour makes a one-residue *Colour residues* row in that colour —
  a whole ligand or ion as a group, named `ATP C:1` — and the button then reads **Uncolour**, which
  removes it; a new colour in the well recolours the residue in place, one undo step per change. A
  residue coloured as part of a longer row says which row and leaves it; a new colour gives it a row of
  its own. Ligands and ions are now drawn in a *Colour residues* colour too (they kept element colours
  before). `[u54 B]`.

- **Ligands by chain and name.** The Models tab's Composition line names each ligand's chains (`MG ×2
  (chains D, E), ATP (chain C)`); Annotate → Selections' *Chain* field offers the model's chains with
  their ligands (`C · ATP`), so an AlphaFold 3 ligand is coloured or highlighted by its own chain; and
  *Go to* takes a ligand by name (`ATP`, `atp`, `LIG_B`; the first of several copies, the rest listed)
  or by chain (`C:1`) and opens its card. `[u54 F]`.

- **Metal coordination**, a third kind of interaction line beside hydrogen bonds and salt bridges: a
  metal atom (Mg, Mn, Fe, Co, Ni, Cu, Zn, Ca, Na, K, Cd, Hg, Sr, Ba, Li, or any other metal present as
  an ion on its own) and an N, O or S of another residue within that metal's coordination distance
  (Mg 2.6 Å; Mn, Fe, Co, Ni, Cu, Zn 2.7 Å; Ca, Na 3.0 Å; K 3.2 Å …, about 0.5 Å above usual metal–donor
  bond lengths). Drawn magenta (`#a21caf`) and dashed wherever the other two are found — Interfaces' *Show
  interactions* (a new **Metal** column; `metal_coordination` in the interface CSV; rows of type
  `metal coordination` with a `metal_element` column in the interactions CSV) and the card's *Polar
  contacts*, which also draws the rest of each bound metal's coordination, so an ATP's Mg is shown
  bridging the phosphates and the Asp. A haem's iron is drawn to its histidine, not to its own four N.
  The type is named in the legend, the legend key (standalone and on the figure) and its text starter
  ("Metal coordination (magenta, dashed line)"), the figure legend sentence, the methods text (with every
  cutoff), Figure labels, the HTML report, scenes, sessions and share links; an older scene loads
  unchanged. Checked against the depositors' own `_struct_conn` metal sites of 2HHB (four haem Fe–His),
  1CA2 (Zn by three His and a water) and 1ATP (two Mn by Asn, Asp, ATP and waters) — every row found,
  the same atoms, the file's distance to 0.0004 Å, and nothing else on those metals
  (`validate-experimental.mjs`, 27 checks); against PLIP on the same structures and the AlphaFold 3
  Aurora A model (VALIDATION.md); and by seven suite steps (`[c54`).

### Fixed

- **Annotate → Selections followed the first model loaded.** With 2hhb loaded and an AlphaFold model
  then viewed, a range typed into Selections went onto 2hhb. The *Selection model* now follows the
  current model (and a residue picked on another model); a model chosen in it by hand is kept until
  the current model changes, and a row added to a model not on screen says "… on 2hhb.cif, which is
  not shown". `[u54 A]`.

- **A click near a ligand opened the side chain beside it.** A ligand or ion atom drawn within 8 px of
  the pointer is now taken over a protein atom that is not at least 4 px nearer, so a haem or an ATP
  among side chains is reached; the hover readout agrees with what the click opens, and hidden ligands
  are never preferred. `[u54 C]`.

- **The card on a ligand read like a residue's.** It said "loop", offered "CHA–CHA" as its distance and
  gave the pLDDT of whichever atom was clicked. It now has no secondary structure, reads **centre atom
  O5'** (the heavy atom nearest the centroid, which *Measure to…* measures from) and "closest atoms",
  and gives the **mean pLDDT** of its heavy atoms, the same in the card, the readout and the marker.
  `[u54 D]`.

- **A ligand's hydrogen bonds no longer pair two acceptors.** 2.53.0 took every N and O of a ligand as
  both donor and acceptor, so it called the four haem groups of 2HHB hydrogen-bonded to the iron's
  histidine through their pyrrole N (twelve bonds; those N are bonded to the iron and carry no H) and,
  in the AlphaFold 3 Aurora A model, an ATP phosphate O hydrogen-bonded to Asp147 and Asn134 side-chain
  O (three bonds between acceptors, which the model's Mg ions bridge). A ligand's N and O now take their
  part from their bonded atoms and bond lengths: an N or O bound to its own metal and an N bonded to
  three atoms take none; nitrile N, ether, ester, carbonyl, phosphate and sulphonyl O only accept; a
  carboxylate's O accept and are anions (a haem propionate and a Lys now make a salt bridge); a hydroxyl
  and any other N both donate and accept. The amino-acid, nucleotide and phospho tables are unchanged,
  and the eight hydrogen bonds of the AlphaFold 3 Mpro–nirmatrelvir model are all still found.

## 2.53.0

### Added

- **Colour residues in the colour you choose.** Annotate → Selections has a third *Action*, **Colour
  residues**, beside *Highlight (sticks)* and *Hide*: the residues are drawn in the chosen colour —
  cartoon, sticks, spheres, lines and the surface — over any colour scheme (per model, chain, entity,
  pLDDT, data …), without adding sticks; a later row wins where two overlap, a faded model or chain
  fades them, a hidden chain or *Hide pLDDT below* still hides them. It is done where every view takes
  its colour, so the screen, the PNG and SVG, built and composite figures, comparison panels, the views
  ZIP, the sequence strip and the HTML report all show it. The Action is remembered and every highlight
  tool follows it (Drag to select, Near, Motif, the neighbourhood, Interfaces, Ligand sites, the contact
  map, the card's contacts; their buttons read *Colour …*), and the residue card has **Colour** for one
  residue. Each row of the list switches action, changes colour and takes a name in place, one undo
  step each; coloured rows are listed in the colour key, the standalone legend key and its text starter
  under **Coloured**, Figure labels renames them, the
  figure legend says "Residues A 20–45 are coloured orange", and scenes, sessions and share links keep
  the action and the name. Checked by eight suite steps (`[p4`) that read the colour
  function inside and outside a painted range under three schemes, sample the stage at the painted
  residues' projected Cα positions and count the colour in an 85 mm, 300 dpi PNG (and its absence
  after Undo), and follow the key, the scene, the report, a fade, a hidden chain, the card, the motif tool, an overlap and a per-model figure key; each fails on the
  build before it.

- **Hydrogen bonds and salt bridges.** Confidence → Interfaces now counts them for every chain pair in
  contact, in two new columns (**H-bonds**, **Salt bridges**) worked out by the same press of *Analyse
  interfaces*. Each row gains **Show interactions** — one press, one undo step — which draws every
  hydrogen bond (blue) and salt bridge (red) of the pair as a dashed line with its distance, and the
  side chains of the residues involved as sticks, with the backbone atoms that take part; a second
  press adds nothing and says so, and when one press adds more than 40 lines they are drawn without
  their values. **Hide interactions** takes that
  pair's lines away and nothing else. **Download interactions CSV** writes one row per interaction of
  every analysed pair (the two atoms, the type, the distance, which atom donates, and whether the roles
  were assigned by element), and the interface CSV ends with the two counts. **Count histidine as
  charged** (off by default) recounts at once, is remembered, and is saved in scenes, sessions and share
  links; the legend and methods text say histidine was counted as charged while it is on or a drawn
  salt bridge has a histidine at an end. A capped chain end (an acetyl or amide cap) is not a charged
  terminus, a nucleotide's free 3′ or 5′ hydroxyl donates as well as accepts, and a 5′ phosphate's OP3
  is an anion. Align visible and Restore coordinates start the search for a moved model again from
  where its atoms are, and dim its Interfaces table until it is analysed again. A line's atoms are its
  definition: the measurement editor offers no *Atoms* picker for one (re-pointing it could make a
  Cα–Cα "hydrogen bond"), and a scene record claiming a type its atoms do not make opens as a plain
  measurement. Changing *Count histidine as charged* works out the lines already drawn again, in one undo
  step that puts the box back too, and says what changed ("His102–Asp39 is now a hydrogen bond"); a line
  that survives keeps its text, colour and offset. A distance already measured by hand between the same
  two atoms is adopted — it keeps its text and colour, the legend counts it, a scene keeps it adopted and
  Hide interactions gives it back. The search no longer depends on the contact cutoff (at 3.0 Å, 1BRS A–C
  is listed with 0 contacts and its salt bridge), two atoms closer than 2.2 Å are neither a hydrogen bond
  nor a salt bridge, each row's actions sit on a line under its chain pair so the table fits the panel,
  Hide interactions can be pressed only while its pair has lines drawn, the card's *Polar contacts*
  says how many of its lines lie beyond *Within* (and names lines to a ligand apart, which the list never
  shows), and *Dashed* and *Show value* say what they did.
- **The residue card tags its contacts.** A contact that makes a hydrogen bond or a salt bridge with
  the card's residue carries an *H-bond* or *salt bridge* tag whose tooltip names the two atoms and their
  distance; **Copy** gains an `interaction` column after `bond`; **Polar contacts** draws the residue's
  hydrogen bonds and salt bridges as Show interactions does.
- **Interactions are measurements that say what they are.** Their rows start with "H-bond" or "Salt
  bridge"; colour, dashed, text, Show value and Remove work as for any measurement, and **Default** goes
  back to the type's colour rather than crimson. Scenes, sessions, share links and undo carry the new
  `interaction` field (older scenes load as before); the HTML report prints the type on each line.
- **The legend names them.** While any is drawn, the on-figure legend, the standalone legend key (PNG,
  SVG and the other formats) and the legend text starter gain "Hydrogen bond" and "Salt bridge" entries
  drawn as short dashed lines in their current colours — an entry per colour if some were recoloured,
  each renamed on its own in Figure labels, and a key of their own ("Interactions") when the colour
  scheme has none. A comparison or per-model figure's key names the lines drawn in its panels. The figure legend text says
  "Dashed lines: … by geometry (donor–acceptor ≤ 3.5 Å, angles ≥ 90°; N–O ≤ 4.0 Å between charged
  groups)" and the methods text states the criteria.
- **Phosphorylated residues and ligand phosphates carry charge.** The phosphate oxygens of
  phosphothreonine, phosphoserine and phosphotyrosine (TPO, SEP, PTR) are anions, and so is a ligand
  oxygen bonded to nothing but one phosphorus (ATP's O1A–O3G, not its bridging O3A/O3B): a pThr–Arg pair
  is a salt bridge. In the AlphaFold 3 AURKA–TPX2 model pThr161 makes salt bridges with Arg53, Arg128 and
  Arg159, and Lys35 one with ATP's α-phosphate. `tests/reference.py` applies the same rule, and now runs
  to the end on a model with chains made only of HETATM records (a ligand, an ion).
- **A predicted interaction's confidence.** The interactions CSV gains `plddt_a`, `plddt_b` (each
  residue's pLDDT) and `pae_ab` (the PAE between the two residues, the larger of the two directions),
  blank for a model without them; a drawn line's row shows the same on hover. The residue card's Copy
  `interaction` column names the atoms and the distance ("salt bridge NH2–OD1 2.50 Å"), and the figure
  legend's sentence and the methods text name the chain pairs ("… between chains A and D").
- How it was checked: `tests/reference.py` implements the same definitions again in Biopython and
  `tests/validate.mjs` compares the atom-pair sets and distances (to 0.005 Å) through a new debug hook;
  on 1BRS (barnase–barstar) `tests/validate-experimental.mjs` compares the three complexes with
  PDBePISA's list — every PISA salt bridge between Lys/Arg and Asp/Glu is found (and the His102 ones with
  histidine counted as charged), and every PISA hydrogen bond under 3.5 Å that is not part of a salt
  bridge is found (VALIDATION.md). Eighteen suite steps cover the table, the CSVs, Show and Hide, the
  card, hand-made pairs (a Lys–Asp pair, a bad angle, a proline N, capped ends, nucleotide ends), the
  sticks, the legend and its labels, the SVG and the comparison key, a scene round trip, the histidine
  rule in scenes and preferences, a search after Align visible, more than 40 at once, one styling per
  press and a released model.

- **A multi-model file opens as an ensemble.** A PDB with several `MODEL` blocks (an NMR ensemble, MD
  snapshots) or an mmCIF with several `pdbx_PDB_model_num` values opens as one model per model, a
  collection named after the file (*2k39.pdb · model 3*), as a predictor archive's models do: one at a
  time on an empty page, each model after the first read only when it is first shown, and from there
  Model order, Cycle models, *Align visible*, the RMSF and the RMSD matrix treat them as models. Every
  model keeps the file's header (EXPDTA / `_exptl`, COMPND / `_entity` …), so an NMR model is still an
  NMR structure. A fetched NMR entry opens the same way, each model carrying its identifier, and a share
  link matches each model by its number. Up to 100 models are read; the status and the notice say how
  many were left out. A multi-model file inside a ZIP, and an mmCIF whose atom rows wrap across lines,
  are still read as one model, and the import now says so.
- **Entities are named from the file** (`_entity.pdbx_description`, PDB `COMPND MOLECULE:`) in
  Stoichiometry, Composition, the legend, the key and its text starter — *Barnase ×3 (A, B, C)* — where
  no other entity shown has the same name; Figure labels still renames them, and a rename saved by an
  older scene (keyed by the entity's letter and copy count) still applies. The key, its text starter and
  the figure legend say which chains each entity is.
- **Entities across models.** With several models shown together, a chain of one and a chain of another
  that are one entity share its letter, its colour and one key entry (*Barnase · 1brs.cif A, B, C;
  pred.cif A*); different proteins never share a colour. A point mutant is its wild type's entity: two
  chains are one when, over the residue numbers both have (at least 80 % of the shorter's), 95 % or more
  carry the same residue — the same rule groups chains of one file that has no entity table.
- **Copies of a complex are compared as one complex.** Sequence-aware pairing, when a chain has several
  partners of equal identity (within 1 %) — a crystal holding three barnase–barstar complexes, a
  homodimer — tries each as the anchor, pairs the other chains with the nearest equal copy after fitting
  on it, and keeps the assignment with the lowest Cα RMSD; it replaces the identity pairing only when it
  fits better, so results without such a tie are unchanged. The alignment row names the copy used and
  the RMSD of every copy set tried (*copy A–D · 0.32 Å; B–E 0.75; C–F 0.46*), the RMSD CSV gains a
  `copy_sets` column, and the methods text states the rule. **Fit on** takes several ranges, as Compare
  these positions does (`A:20-60, B:1-30`).
- **A key for every figure.** The built figure (**Download figure key**), the composite (**Download
  composite key**), the comparison (**Download comparison key**) and the per-model figure (**Download
  per-model key**) each get a one-press key: one image with a block per distinct key, headed by the
  letters of the panels it applies to (`Panels B, C`), drawn by the figure legend's own drawer at the
  figure's text size — the 3D views' colours, the PAE and RMSD scales as ramps, the profiles' model lines
  and shaded bands, the architecture bar's domains — in one ZIP with the key in the Figure format, as
  SVG, and a text starter per panel. The Publish text box keeps showing the current view's starter.
- **Every colour scheme has a key**: the sequence spectrum as an N → C ramp, amino-acid colouring as the
  residues present (one entry per colour); residue-type colouring keys only the classes present (no
  "Nucleotide" on a protein). **The HTML report carries the figure's colour key** for the scheme its
  colour select is on, interaction and distance lines named, with the key's text starter under it.
- **The PAE heat map exports as a figure**: residue ticks and titles on both axes, the chains named,
  chain boundaries and a colour bar in Å, at the Publish width, dpi and text size (it was the bare
  420-pixel screen canvas).
- **Nothing under the legend.** At print size every label and measurement value is placed for the panel
  it prints in: the legend's box, the scale bar's box and the frame's edge are occupied, a pile of values
  spreads into the free space around it with leaders instead of a column, and a compared position's
  label keeps off its own side chain. Labels that still overlap are counted in the status line.
- The FASTA header lists the observed ranges of a chain whose numbering has a gap
  (`observed=1-63,66-89`).

### Changed

- **One rule for text size.** In a print plan the chosen point size is the size of the legend, the
  scale-bar label, captions, measurement values and every chart's axis and key text (profiles, PAE, RMSD
  matrix, contact map, architecture), rounded up, never down. A legend is never shrunk: it wraps, a side
  stack too tall goes along the bottom, and a legend that still cannot fit is named, with its panel, in
  the status line and the checklist. (A built figure's deviation panel printed its legend at 4.8 pt in an
  "8 pt" figure.) The standalone legend key is drawn at exactly the size and layout of the figure's
  legend, and the checklist ticks "Text 8 pt" only when nothing in the figure is smaller, naming what is
  (`residue labels at 6.7 pt (size 10)`); the estimate line states the labels' printed size.
- **Legends in a band in built figures.** At the no-shrink size an 8 pt legend over a 60 mm panel
  covered the molecule (the deviation panel of a site figure lost its lower half). A built figure now
  draws each panel's legend in a band between its image and its caption — every panel of a row shares
  the band's height — and when every panel has the same key it is drawn once, centred under the last
  row of panels (above the architecture row). The scale bar stays on the image, Legend position no longer
  applies to built figures, and the figure key is drawn from the same layout. The single-image figure is
  unchanged: its legend sits on the image at the corner chosen.
- **Measurement lines are keyed.** The key lists everything drawn on the figure, so plain distances and
  angles have entries too — `Distance (crimson, dashed line)` — one per colour and dash.
- **The key's wording names chains and models in full.** An entity entry says which chains of which
  model it is (*Barnase ×3 (A, B, C)*), and the text starter, being a sentence, names every model by its
  full display name (a Figure-labels rename still wins); the drawn key keeps the shortened names that fit.
- The pLDDT and RMSF profile exports follow the Publish plan (width, dpi in the PNG, font, text at the
  chosen size; they were 1200 units wide with 4.6–5.5 pt text), and the pLDDT profile plots and names
  every displayed model, the multi-view's panels included. The standalone RMSD matrix and the contact-map
  PNG print their text at the chosen size too, the matrix with the medoid ★ in its diagonal cell and the
  map stamped with the plan's dpi.

### Fixed

- **Highlight and Hide reach every figure.** Since 2.22.0 (11 September 2026) Annotate's *Highlight*
  drew nothing in the 3D view — only the underline on the sequence strip — because it asked a 3Dmol
  model for a method only the viewer has; and neither highlights nor hidden ranges reached an exported
  figure, a comparison or per-model panel, a built or composite figure, the views ZIP or the HTML
  report, which were styled without them. Now a Highlight row draws its sticks and a Hide row hides its
  residues wherever the model is drawn, and the colour key, the standalone legend key and its text
  starter name highlighted residues under **Highlighted**. Checked by four suite steps (`[p4 I]`–`[p4 L]`:
  sticks counted in an 85 mm PNG and gone after Undo, a hidden range's pixels gone from the PNG, sticks in
  a per-model panel figure, the report's styles), each of which fails on the build before it.

- **A nucleotide's pLDDT on the residue card, its marker, the sequence-strip hint and the hover readout
  is now its C1′'s**, as Composition, the FASTA and the profile have read it since 2.52.0; it was the
  P's, which AlphaFold 3 and Boltz give a different per-atom value (backlog J3-2). The Annotate readout,
  which names the atom, keeps that atom's value.
- `tests/reference.py` no longer stops on a run of one model (the RMSF summary had no values to take a
  maximum of), and `tests/validate.mjs` runs on a folder of one model: it skips the RMSD and RMSF
  comparisons with a note instead of waiting for an alignment that cannot run.
- **Entities follow the file's own entity table.** Chains were grouped into entities by their observed
  sequence alone, so copies of one protein built to different ends read as different proteins: 1BRS
  (three barnase–barstar complexes) came out as five entities, α ×2 · β · γ · δ · ε, in the
  Stoichiometry line, the entity colours, the entity legend, its key text and the figure legend. An
  mmCIF file that lists its polymer entities (`_entity_poly`, as every PDB entry and the AlphaFold DB,
  AlphaFold 3 server, Boltz, Chai-1 and AlphaFold 2 multimer files do) is now used when it names every
  polymer chain: chains it names for one entity are one entity however much of each copy was built, and
  entities whose copies read the same observed sequence are shown as one, through any chain of such
  links — which is how an AlphaFold 3 server file, with an entity per chain, still reads α ×5 for a
  homopentamer. Comment lines inside or between the file's tables are skipped. 1BRS is α ×3 (A, B, C) ·
  β ×3 (D, E, F), 2HHB α₂β₂ and 5CHA two copies of its three chains. A PDB file, or an
  mmCIF of atom records alone, is grouped by sequence with a rule for ragged copies: two chains of the same kind are one entity when the shorter has at least 80 % of the longer's
  residues and is either an unbroken stretch of it or, over the numbers both have (at least 80 % of its
  own), the same residue at 95 % of them or more (a copy missing a disordered loop, a point mutant);
  chains that only share a short motif stay apart. An entity's length is
  its longest observed copy.
- **Contact-map ticks name insertion codes.** The axis of an exported contact map printed "100" for each
  of 100, 100A and 100B; a tick now prints the residue as the strip does, and a tick whose text would run
  into the one before it is left out.
- **A ligand site's mean pLDDT is its residues' Cα pLDDT.** With a per-atom pLDDT (AlphaFold 3, Boltz)
  the site averaged whichever heavy atom of each residue lay nearest the ligand; it now reads each
  residue's Cα (C1′ for a nucleotide), as Composition, the FASTA and the profile do.
- **The busy badge names the job still running.** A job that ended put nothing back, so an import
  started during a fetch or an export left the badge naming the import until everything had finished;
  the badge now returns to the label of the job still running.
- **Label leader lines in a PNG match the SVG.** A label with no colour of its own drew its leader in the
  interface theme's muted grey, so a figure exported in the dark theme had light-grey leaders on its
  white background where the SVG of the same figure drew them slate; every export now draws them slate
  (`#94a3b8`) whatever the theme. On screen they still follow the theme.
- **A scale bar that does not fit is shortened, not dropped.** A bar wider than its panel (or under
  8 px) was left out of that panel; it is now drawn at the nearest offered length that fits — 20 or
  10 Å in a close-up of a 50 Å figure — labelled with the length it is, and the status line says so
  (*scale bar shortened to 20 Å in panel B*), as does the publication checklist. Only when no offered
  length fits is the bar left out, and the status line and the checklist say that instead.
- **A measurement with an end on a hidden chain is no longer drawn.** A distance or angle to a chain
  switched off in Composition was still drawn, with its value, pointing at nothing — on screen and in the
  PNG — and the legend still named it. It is now left out of the view, the PNG, the SVG, the HTML report
  and print-size label placement (with its residues' interaction sticks), and out of the legend, the key,
  the figure legend sentence and the methods text; its row says "not drawn — chain B is hidden".
- **Aligning a prediction to a crystal of several complexes.** Aligning a barnase–barstar prediction to
  1BRS paired its barnase and barstar with copies from two different complexes of the crystal (B and F)
  and reported 21 Å at 100 % identity; it now reports 0.30–0.66 Å with both chains in one complex, in the
  table, the pairwise matrix (in either load order) and with the prediction as the reference. *Match
  identical chains by position* starts from that pairing. The alignment caution says which limit was
  crossed — *low identity*, *large RMSD* or both — instead of "low identity / large RMSD" at 100 %
  identity.
- **Fit regions.** A fit region that cannot be read, an empty selection, or a region the reference has no
  residue in (`Z`, `A:500-600`) turns Align visible off and the hint says why by name; it used to fit on
  every residue under a table that said "all matched" or "too few matched". A pair that falls back says
  why (*no chain Z in …*, *chain A is not paired with …*).
- **One name for a model.** A renamed model is named by its new name in the position readout, the effect
  table and its CSV, the RMSF CSV, the sequence strip and every sentence of the figure legend that names a
  model; sentences never use the cut-down legend name ("pdb", "barnase_barstar"). The figure legend's
  per-model colours name each colour in words and hex (*Boltz2 cyan, #06b6d4*), labels on more than one
  model say which model each is on ("His102 in fold_…, His102 in Boltz2"; two models read "His in both
models"), and an ensemble's model reads "2k39.pdb · model 3", not
  "2k39.pdb › 2k39.pdb · model 3", in the multi-view's panel menus.
- **A multi-model file.** A multi-model PDB opened as its first model alone, without a word, and a
  multi-model mmCIF — every NMR entry fetched by PDB ID — as one model holding every model's atoms on top
  of each other.
- **A chain id used twice.** A chain id written again after its own TER, or one author id under two
  polymer `label_asym_id`s, merged two chains into one, with a chimeric FASTA record: the second copy is
  now `A_2`, the import says so, Go to, Fit on and Compare these positions accept `A_2`, and the HTML
  report keeps the copy apart.
- **Colours past the palette.** Past twelve chains (or models, or entities) the colours repeated, so
  chain 13 was chain A's blue: further colours are generated (golden-angle hues, at least 3:1 against
  white), and a new model never takes the colour of one still open. With Okabe–Ito on (eight colours),
  the status and the publication checklist say how many entities or chains share one.
- **Empty, water-only and truncated files.** An mmCIF whose atom table has no rows reported the browser's
  own error (*Cannot read properties of undefined*); it now says *No atoms could be read*. A file that
  ends inside its atom table, or whose entity table names a chain with no atoms, gets an import note
  (*may be truncated*), and a file of water alone says *Water only — nothing to draw*.
- Entities are lettered through ω, then α′ …, never *e13*, and by first appearance in the file, as USAGE
  always said (they followed sorted chain ids).
- **Figures and exports.** A value at the frame's edge is pulled inside the frame in the PNG and the SVG
  alike (the PNG dropped it, the SVG cut it in half). A faded chain is keyed in the tint it is drawn in.
  The drafted figure legend says "determined by X-ray" for an experimental structure (not "predicted
  with X-ray") and describes each panel's colouring when a built figure's panels differ. The HTML report
  draws a hydrogen bond or salt bridge whose value is hidden as a bare line (it wrote "H-bond" on all
  83). The contact- and distance-map PNG grows to fit its title and axis titles (wrapping a very long
  title) instead of cutting them to "k…".
- **The composite figure.** Panel A names every model it shows and keeps its legend in a band of its own
  clear of the molecule; the pLDDT profile panel keys every model and its caption names shown models
  without pLDDT; the RMSF panel keeps its band key; the matrix panel marks the medoid ★; switches that
  cannot be drawn show unticked (and come back as left — also after a reload in Firefox, which restores
  form controls and so brought the contact map switch back unticked), and the pLDDT profile starts
  ticked only when every shown model has pLDDT.
- **Compare.** *Use medoid as reference* is disabled and reset together with the matrix when the shown
  models change, and the matrix state line says why it was cleared. Go to on a nucleotide lands on its
  C1′, so the readout and the residue marker report one atom's pLDDT.
- **Publish.** The legend switch ("place on figure"), Legend position and Edit figure labels sit with the
  key's buttons and its text box; the checklist names a scale bar the last export shortened in
  perspective projection too (the perspective warning hid it); under a GPU cap the estimate says the dpi
  can drop again and the download's status line states the dpi written.

## 2.52.0

### Added

- **A measurement's text is edited on the canvas, like a label's.** Click a measurement's value on the
  view and the editor opens at it, headed `Distance · HIS57 · B NE2 ↔ SER195 · C OG · 3.02 Å`. The field
  takes words written before the value (`H-bond · 3.02 Å`); **Name the atoms** fills it with
  `HIS57 · B NE2 ↔ SER195 · C OG`, kept with <kbd>Enter</kbd> or **Update**; **Show value** hides the
  number; a colour picker colours the line and the text together; **Dashed** makes the line solid or
  dashed; for a distance between two residues **Atoms** re-joins the same record to their Cα atoms or
  their closest heavy-atom pair, keeping its text, colour and place; **Remove** deletes it. Drag the text
  to move it (a thin leader line in the measurement's colour leads back once it has moved), or make it
  the active text and move it with the arrow keys (<kbd>Shift</kbd> for 1 px) and remove it with
  <kbd>Delete</kbd>; one undo step per change.
- **A row per measurement in Annotate → Measurements** with the same controls: a text field, the atoms
  and the value it joins, colour, **Dashed**, **Show value**, **Show** (centres the view on it, keeping
  the zoom), **Reset**, **Remove**, arrow buttons and **Select**. Hovering a row draws its line thicker
  on the view, never in an export.
- **Copy measurements** and **Download measurements CSV**: one row per measurement — the type, each
  point's model, chain, residue number, residue name and atom (the third empty for a distance), the
  value, its unit and the measurement's text.
- **Measurement text, colour and placement reach every export**: PNG, TIFF, PDF and SVG figures (with
  the leader line), the shared report, the figure legend (`HIS57 · B NE2 ↔ SER195 · C OG 3.02 Å
  (H-bond)`), scenes, sessions and share links. A scene writes the new fields only when they differ from
  the defaults.
- **Separate labels and per-panel placement include measurement text**: a measurement's value lying on
  a residue label is moved off it on screen (`2 labels and 1 measurement moved apart`) and again at
  print size in every exported panel; text placed by hand is left where it was put.
- **A tutorials guide, [`docs/TUTORIALS.md`](docs/TUTORIALS.md).** Six walkthroughs, each ending in a
  file: a first figure, a wild type against a mutant, an ensemble, exporting cleanly, a figure someone
  else can rebuild, and measuring a catalytic triad. Every one can be followed with a public structure
  from the PDB or AlphaFold DB. `tests/tutorials.mjs` drives the steps against the built page, and
  `node tests/tutorials.mjs --text-only` — which CI runs — checks that every control the tutorials name
  in bold is a control `src/00-head.html` actually has, with the help dialog left out of the corpus so
  prose describing a feature cannot stand in for the control itself. The walkthrough itself runs in
  CI's Chromium leg: it drives every step of all six tutorials against the built page and fails if a
  named control is missing, greyed out at the point the tutorial presses it, or needs a step the
  tutorial does not give. Green in Chromium and WebKit, with no console errors. Linked from the README,
  the usage guide's contents and the in-app help.
- **The text check also verifies navigation chains** — `Appearance → Colour scheme → pLDDT
  confidence` — across `docs/USAGE.md`, `docs/USE-CASES.md` and `docs/TUTORIALS.md`, against the
  structure of `src/00-head.html` rather than against a list of names: the second segment has to be an
  option of the select the first one labels, a control under the heading it names, or a control in the
  tab it names. Checking names alone could not find this class of drift, because `Colour by` is a real
  prefix of the `Colour by MSA` button and so matched something every time. Only chains written wholly
  inside one bold or italic run are checked, which is what gives a chain its boundaries; a paragraph
  lead-in that happens to contain an arrow is left alone.
- **A legend key for every figure, in one click.** **Download legend key** (Publish) saves the
  figure's colour key on its own — the title and every entry with its exact swatch colour and name,
  Figure labels renames included, in the figure font, text size, ink and background (a transparent
  figure gives a transparent key) — in the chosen **Figure format** (PNG and TIFF with the dpi, PDF at
  its physical size, JPEG, WebP) as `<figure title>-legend-key.<ext>`; **Download legend key SVG** writes
  it with editable text. It is drawn by the code that draws the legend on every exported figure
  (`legendMetrics` → `drawPlddtLegend` / `svgLegend`), always as a row wrapping at its own width. A
  read-only box under the buttons gives a **legend text starter** — `Model: model_a (purple); model_b
  (cyan); model_c (orange).` — each colour named by `colourName()`, the nearest of a set of colour words
  by CIEDE2000 in CIELAB (checked against the viewer's own palettes and Okabe–Ito), with the hex only
  where two entries share a word; **Copy legend text** copies it. All three are derived when asked and
  follow the colour scheme, shown models, their colours and the Figure labels; a scheme with no key
  (element colouring, one model) greys the buttons out with the reason. **Download all views (ZIP)**
  now carries `legend-key.png` and `legend-key.svg`. Each has a suite step, and tutorial 4 drives it.

### Changed

- The figure legend names a measurement by its atoms — `HIS57 · B NE2 ↔ SER195 · C OG 3.02 Å` — where
  it wrote `B:57–C:195 3.02 Å`; the sentence changes for every scene, old ones included. Nothing drawn
  changes: a measurement with none of the new fields looks exactly as it did.
- **Colour by distance from the selected residue**: the residue itself is now orange (`#f97316`, the
  Annotate highlight colour) in either interface theme, where it took the theme's accent blue — close
  to the 4–6 Å and 6–10 Å bands, and different in a figure exported from a dark interface. The band
  beyond 20 Å is `#d1d5db` instead of `#e5e7eb`, which all but vanished on white paper. The legend,
  figure legend and methods text say so.

### Fixed

- **Insertion codes from mmCIF files.** 3Dmol's mmCIF reader never reads `_atom_site.pdbx_PDB_ins_code`,
  so in every `.cif` — including every structure fetched by PDB ID — residues 100, 100A and 100B were one
  residue numbered 100: the strip, Composition, the FASTA, Go to, labels, the card and Measure to… kept
  only the last of them, and all of 2.52.0's insertion-code work applied to PDB files alone. The viewer
  now reads the column from the file itself as the model is made and sets the code where the PDB reader
  sets it, so the same residues give the same strip, Composition, FASTA and measurements in either
  format. If the file's rows cannot be matched to the atoms one for one, nothing is changed.
- **Modified residues written as HETATM stay in their chain.** Phosphothreonine (TPO), phosphoserine,
  phosphotyrosine, selenomethionine (MSE) and the like are polymer residues written as HETATM records,
  and the viewer read every HETATM as a ligand: AlphaFold 3's Aurora A model counted 274 residues in
  chain A instead of 276, its FASTA lost "TT" at 160–161, the strip jumped from 159 to 162, and *Ligands
  and ions* listed `TPO ×2`; the contact map, box selection, the card's Contacts and Distances, Highlight
  nearby residues and Colour by distance left them out, and the card on one stood on its phosphorus. A
  HETATM residue now counts as a residue of its chain when it has a backbone (N, Cα and C; C1′ with P or
  O3′ for a nucleotide) and is bonded into the chain — its C within 1.9 Å of another residue's N or its N
  of another's C (O3′–P for a nucleotide), the length the card already calls a peptide bond. A free amino
  acid, a cap such as ACE or NH2, and every ligand still are ligands. Its letter is its parent's (TPO →
  T, MSE → M, SEP → S, PTR → Y, PSU → U and about twenty more), `X` for one the viewer does not know. It
  is now drawn in the cartoon with its chain rather than as hetero sticks, and *Ligands and ions → hide*
  no longer hides it.
- **Interfaces counted water.** Every water of a crystal structure carries a protein chain's letter, so
  Confidence → Interfaces counted water–protein and water–water contacts, listed waters as interface
  residues (barnase "residue 241"), and buried the water shell's surface: 1BRS barnase–barstar A–D read
  280 contacts, 43 + 39 residues and 2 289 Å² where the protein interface has 165 contacts, 16 + 14
  residues and about 1 550 Å² (`tests/reference.py` on 1BRS with its waters removed: 1 551.8 Å²).
  Water is now left out of the contacts, the areas, Highlight and the CSV, as PDBePISA leaves it out;
  ligands and ions still count with their chain.
- **Documentation drift: nine control names that the viewer no longer spells that way.** Found by
  sweeping both guides against the control inventory rather than by reading them. In
  `docs/USE-CASES.md`, the colour select was called *Colour by* in five places (it is **Colour
  scheme**; the similarly named **Colour by MSA**, **Colour by data**, **Colour by domains** and
  **Colour by annotated domains** buttons are untouched and correct), the Compare block was called
  *Interface contact map* with a *Compute contacts* button (renamed to **Contact and distance map**
  and **Compute map** in 2.50.0), and the label button was called *Add label* (it is **Add or
  update**). In `docs/USAGE.md`, *Download publication TIFF* described a button that stopped existing
  when 2.35.0 moved the formats into the **Figure format** select, and the file picker was called
  *Add structures* in two places (it is **Choose model files**). The navigation-chain check added
  above now fails CI on the first of these; the rest are not reachable by any name check, and are
  recorded here so the next sweep knows they were deliberate corrections.
- **Two tutorial steps that could not be followed as written**, caught by the walkthrough rather than
  by reading: *Go to* was described as opening the residue card, when it deliberately *closes* one —
  the card names the residue it was opened at, and the selection has just moved — so the card has to be
  asked for with <kbd>L</kbd> or a click; and *Use medoid as reference* relabels itself to name the
  model it found once a matrix is computed, so the reader presses a button reading *Use … as
  reference*. Both are now in the tutorials, with the step the first one was missing.
- **Not now kept nothing.** Every page load saved the empty page about 1.5 s in, which deleted the
  autosaved session the banner was offering, so *Not now* behaved as *Forget it* and the next visit
  offered nothing. An empty page now never replaces a stored session; only a page that has held models
  (or *Forget it*) does. Opening or fetching other work also takes the banner down, so a later
  *Restore* can no longer pour the old scene's labels and settings over the new work.
- **Arrow keys on a tab button, the panel divider or the residue card also changed the model**, switched
  the view to one at a time and closed the card. A key a control has already used is no longer also a
  shortcut, and the arrows, Delete and Backspace inside the card and the box popover stay theirs.
- **Esc in the help dialog or a text field also left full screen, Drag to select, drawing or
  measuring** — closing help left full screen, cancelling a rename stopped drawing. Esc there now only
  closes help or cancels the edit. And the shortcuts no longer stop after a click on a switch, checkbox,
  slider or colour well (only text fields and selects count as typing; a slider keeps its own arrows).
- **Removing a model left its residue selected and its card open**: *Add or update* then added a
  "Missing model" label, its annotations stayed listed, deviation colours kept painting, and with the
  last model gone drawing or Drag to select stayed on. Remove now takes the card, the selection, its
  annotations, the deviations, the comparison and the RMSD matrix with the model, turns the modes off
  when nothing is left, and says *Removed …*.
- **Clear all**: it discarded a single model's labels, views and figure without asking — it now asks
  whenever there is work to lose (one bare model still clears at once). Ligand sites, model agreement
  (and its enabled RMSF buttons), the RMSD matrix, a loose `.a3m`, renamed legend entries, the motif
  line and *Copy residue list* outlived it, and because model ids restarted at 1 the old results
  attached to the next models loaded; ids now keep counting and those results are cleared. The Motion
  select goes back to off with nothing left to turn. The named domains were emptied but their rows in
  Annotate → Domains stayed on screen: Clear all now empties the page through the same path a session
  file takes, which re-renders every list it empties.
- **Undo steps that undid nothing**: undoing a fade, *Emphasise*, *Use medoid*, *Colour by MSA* or a
  renamed legend entry said "Undid …" and changed nothing, using up the step. They now come back; the
  legend rename is remembered before the first keystroke, not after the last. Undoing *Compare this
  position* now takes its neighbourhood table, its buttons and its figure-legend sentence with it, and
  redo brings them back.
- **A journal width that is not a listed width** (Nature's 89 mm, Science's 55 mm …) printed at 120 mm
  after a reload: *Custom width* is now remembered with the other export preferences.
- **Insertion codes**: residues 100, 100A and 100B were one cell in the sequence strip, a label on 100A
  sat on 100's Cα and shared its key, the card for 100A read 100's pLDDT, and Go to read `100A` as chain
  A. Each is now its own residue in the strip, labels, the card, the marker and Measure to…; Go to
  takes `H:100A`, and `100A` where the model has that residue and no chain A; scenes, sessions and share
  links record `"icode"` only for a residue that has one, so older scenes load as before. Go to also
  matches a chain's case exactly when both `a` and `A` exist. Restoring a scene reads those codes back:
  a compared position and a highlighted selection used to come back one residue out, 100A landing on
  100. The figure legend writes them too — `Highlighted residues: chain A 9, 10A, 10B, 11–13`, where the
  range compactor saw six numbers, deduplicated 10 against 10 and printed `9–13`; a residue with an
  insertion code is now never folded into a numeric run. **Model agreement (Cα RMSF)** keyed its
  residues by chain and number while the superposition pairs them by chain, number and code, so every
  coded residue was dropped from the ensemble and 100 held whichever of 100, 100A and 100B came last in
  the file: six residues now come back where four did, and the RMSF CSV's `resi` column names the code.
  Two copies of one ligand at 101 and 101A also count as two in *Ligands and ions*, not one.
- **A nucleotide chain was counted in amino acids** in Models → Composition (`Stoichiometry: β ×1 (R, 24
  aa)`) and in the entity legend, while the contact map's chain menu called the same chain `24 nt`. All
  three now read the count from one place: `nt` for an RNA or DNA chain, `aa` for a protein one,
  `residues` for a chain of both. A chain of nothing but ligands, ions or water is no longer a row in the
  chain key either: hetero groups are drawn in element colours whatever the colour scheme, so its swatch
  named a colour that was nowhere on the model — and the Composition panel never listed it.
- **The clipboard fallback had a branch nobody read aloud**: with one measurement refused by the browser
  it said *the 1 measurement are selected in the box under the view*. The sentence is now written around
  the name the caller passes, which already carries its own count, so it reads the same for one as for
  twelve — and *Copy residue list* says *1 residue*, not *1 residues*.
- **A model that appeared while a figure was rendering could reach its labels but not its image**
  (FA-18). Opening a file already waits for an export to finish, but the renderer itself asked which
  models were shown twice, once to add them and once — after the styles and any surface had been
  awaited — to decide whose labels to draw. It now reads that list once and finishes the figure with the
  models it began with; nothing waits.
- **An `.a3m` dropped on its own only served models opened as individual files**: with a fetched or
  unzipped model *Colour by MSA* stayed disabled and the import said "No supported structures found". It
  now serves every model, and the import says *Alignment added*.
- **A spin video recorded under distance colouring was grey**, because recording deselected the residue.
  It now hides only the marker while it records and keeps the selection.
- **Motion said Spin but nothing spun** after loading files: the chosen motion now resumes once they are
  in.
- **The residue card with its contacts open ran past the bottom of a short view** (a phone, five or six
  panels), cutting off its field and buttons; it now fits and scrolls. It also closes when its model or
  chain is hidden or its residue is cut by *Low confidence*, instead of following a residue no longer
  drawn.
- **RNA and DNA could not be box-selected or labelled per residue, and calcium ions were labelled**:
  Drag to select and *Label every residue* looked for atoms named CA. Both now use one atom per polymer
  residue, the Cα or a nucleotide's P.
- **Panel letters disagreed**: the saved-views list, *Download captions* and the views ZIP lettered every
  view in order, while the figure lettered only the ticked ones — after *Make site figure* the list said D
  for the panel printed as A. All of them now use the figure's letters (a view left out shows —).
- **A refused clipboard overwrote the Per-residue data paste box** (Copy in the card's contacts, *Copy
  measurements*, *Copy residue list*). The text now goes to a read-only box of its own under the view,
  selected for Ctrl/⌘+C.
- **Results that no longer matched their settings**: a contact map whose chains, cutoff or atoms change
  is dimmed and says *Settings changed · Compute map to update*; an open card recounts its neighbours and
  its contacts list when *Within (Å)* changes; the pairwise RMSD matrix is dropped when a model is hidden,
  shown, added or renamed.
- **Stepping to a model from an overlay switched to one at a time without a word**, and a fetched
  structure did the same. A fetch now keeps the View mode; Current model, ← →, Previous/Next and cycling
  still show one model, but say so in the status line, and the mode is saved as a preference.
- **Dragging or nudging text in perspective moved it the wrong distance.** After *Go to* a 100 px drag
  moved a label 49 px and five arrow presses 20 px instead of 40, and a callout far from the model centre
  overshot, because pixels per ångström were measured at the model centre. They are now measured at the
  text's own anchor for the drag, the arrow keys, the row arrows and *Separate labels* (on screen and at
  print size), so text moves by the pixels asked at any zoom.
- **Side-chain atoms could not be clicked on a model over 3 000 atoms** (5CHA): a click on His57 NE2
  picked nothing and one on Ser195 OG picked another residue's Cα, so measurement mode and drawing only
  ever took Cα atoms or water. The click is still searched among the Cα atoms first, then among every atom
  of the residues near the pointer; NE2 to OG now measures the published 3.02 Å.
- **Sequence spectrum drew every model grey** and logged a warning per atom (3Dmol has no scheme of that
  name). Each chain now runs blue at its N-terminus to red at its C-terminus, and the sequence strip and
  its letters, which kept the model colour, are painted from the same colours.
- **The residue card and Measure to…**: opening the card (<kbd>L</kbd>) left an armed *Measure to…* on
  behind it, and <kbd>Esc</kbd> in the card closed the card and left the crosshair; opening the card now
  drops the arm and says so. *Go to* with the card open left it naming the old residue, and its
  <kbd>Enter</kbd> labelled that one; *Go to* now closes it. (Removing the armed residue's model already
  cancels the arm since the model-removal fix above.)
- **Measure all and Highlight made duplicates**: a contact clicked first and then *Measure all* drew that
  pair twice, text on text, and every press of the card's *Highlight* added another set of rows. *Measure
  all* now leaves out a pair already measured between the same atoms and says *N new · M already
  measured*; a press with nothing new, or a *Highlight* of residues already highlighted in that colour,
  adds nothing and takes no undo step.
- **While measuring, drawing or with Measure to… armed, a click on text over an atom was swallowed**:
  the press started a drag of the text that did nothing. A click without a drag now goes to the atom
  under the text, and the status says so when there is none.
- **Separate labels pressed again announced the same move and took an undo step that undid nothing.** A
  press that would leave every offset as it is now says *Nothing more to move* (or that labels are
  already clear) and takes no step, and a press that leaves boxes overlapping says how many pairs remain.
- **"As measured" could not be chosen again** once a measurement made between other atoms was re-pointed
  to Cα–Cα or the closest atoms; the clicked atoms are now kept for that record (in memory only, not in
  scenes) and stay one choice of *Atoms*.
- **The canvas editor could not empty an arrow's, a line's or a marker's text** (the row could): an empty
  commit now removes the text; a callout or a corner title keeps its text and the status says how to
  remove it instead.
- **Under distance colouring the status kept saying "Click a residue first"** after a residue was clicked
  and the model coloured; it now says *Coloured by distance from SER14 · D*.
- **Light theme: accent-coloured text read below 4.5:1** — the selected tab (2.9:1), the current model's
  name in the Models list (2.5:1) and the card's count of nearby residues. Text in the accent now takes a
  darker blue (`--accent-ink`, `#0b6bcb`) in the light theme; fills and rings keep the accent, and the
  dark theme is unchanged.
- **Measurement text and rows**: dragging measurement text said *Label moved*, <kbd>Esc</kbd> on it *No
  label selected*, and undoing its arrow move *Undid label nudge*; they now name the measurement (and
  annotation text its own), and an arrow move, the row arrows, *Show* and the row's *Remove* say what they
  did. Enter in a row's text, and its *Dashed* or *Show value*, rebuilt the list and dropped the keyboard
  focus on the page; it now comes back to the same control (annotation rows too), and every measurement
  and annotation *Remove* is named for screen readers (*Remove the measurement HIS57 · B NE2 ↔ …*). A
  label just dragged is now the active one, so the arrows and <kbd>Delete</kbd> act on it. The measurement
  colour had no way back to the default: a **Default** button beside it, in the row and in the editor, puts
  back the crimson line in one undo step.
- **Small things in the card and Annotate**: the *peptide bond* tag in the contacts list was cut to
  "peptide bon…" (it now wraps under the name) and the atoms column wrote `CA` beside a `Cα` column (it
  writes Cα); *Within (Å)* kept 15 or 1 in its field while the card counted at 12 or 2 Å (it is now set
  to the nearest end); *Clear measurements* was enabled and *Start measuring* turned on with nothing
  loaded (Clear is greyed out until there is a measurement, and Start until there is a model); *Go to*
  rejected `B57`, the way the card writes a residue (it now reads a chain name then a number).
- **Polish**: one way of spelling a residue in the card, its contacts, the marker, the hover readout and
  *Copy residue list* (`HIS57 · B`, `HIS57 · chain B`, `B:HIS57`); *Colour scheme* and *Highlight colour*
  spelt as everywhere else; the figure builder's buttons are *Download built figure PNG/SVG*, no longer
  named like the view's; the sequence letters can be reached and walked from the keyboard (one Tab stop
  per chain, arrows, Enter); the help lists <kbd>Backspace</kbd> beside <kbd>Delete</kbd>; deleting a
  figure template asks first; a hand edit after a journal preset sets the journal select back to *Choose
  a journal…*; a per-residue table says how many rows it could not read (`· 2 rows skipped`).
- **A figure with no colour legend and no scale bar was saved at twice the stated size.** 3Dmol draws at
  twice the screen's resolution, and only a figure with a legend or a bar was drawn back to the plan:
  an 85 mm, 300 dpi PNG or TIFF was 2008 × 1338 px with 300 dpi written in it, so it printed 170 mm wide;
  the PDF page was 170 mm while its status said 85; JPEG, WebP, the views ZIP and *Copy PNG* were doubled
  too. Every raster export is now exactly the size the estimate states.
- **Large print figures came out black, with "downloaded" in the status.** At 178 mm and 600 dpi the
  canvas passed the 8192 px a side many integrated GPUs and software renderers allow, and the PNG held
  only the labels. The plan now stays inside the GPU's limit: the width is kept and the resolution
  lowered, the estimate and the status say `rendered at 584 dpi, the most this GPU allows for 178 mm`,
  and that is the dpi written into the file. When the browser then gives the canvas a smaller drawing
  buffer than it asked for (Chromium does under memory pressure, and the figure came out shifted and
  cropped), the figure is drawn once more at the size it allowed (`rendered at 503 dpi …`) and later
  plans fit under it. A canvas past the limit all the same says so and saves nothing. The 24-megapixel
  cap also keeps a print figure's width now; it kept the dpi and printed the figure smaller.
- **Restoring a scene emptied the undo history** — Restore scene JSON, the autosaved session's *Restore*
  and a session file alike — so the labels, measurements and views it replaced could not be got back.
  A scene restore is now one undo step: ⌘Z says *Undid scene restore* and brings them back. (A session
  file opened over other work now replaces the page after asking first; see below.)
- **The methods text called every structure predicted**, a crystal structure included. It now begins
  *Experimental structure (PDB 5CHA) was inspected…*, *Predicted structures…* or *Structures…* from
  what is shown, and says how the distances and angles in the figure were measured (between Cα atoms
  or the atoms named). The figure legend names a renamed label's residue: *Catalytic Ser (SER195 · C)*.
- **Opening an archive beside a loaded model hid the models it added**: View mode went to one at a time
  with the old model still current, and stayed there, so later imports were hidden too. The first model
  an import adds is now the current one, the status names it (`· showing hbdimer_model_0.cif`), and an
  archive opens one at a time only on an empty page. *· confidence attached* counted every confidence
  file loaded since the page opened, so it ended every later import, and a failed one read *Confidence
  data loaded*; it now counts only the import's own files. A second copy of a file is `1brs.cif (2)`,
  not `Individual files › 1brs.cif`, which the model menus read as *Individual files › Individual files ›*.
- **A file of ligands and ions was given a pLDDT** (its calcium ion, atom name CA, read as a Cα), with an
  empty chain table. It now has none, and the composition says *No polymer chains (ligands and ions
  only)*. The legend no longer shows a key for colours that are not drawn: pLDDT on a model without
  pLDDT says *No pLDDT in 5cha.cif (experimental) — drawn in the model colour*, and model agreement
  before an alignment says to align first. Those two lines are notes on screen, not keys: they are not
  printed on exports, and the publication checklist does not ask for a legend for them. Choosing *Model
  agreement* before an alignment also says *Model agreement stays grey until you align*, as Cα deviation
  does. A calcium ion in a predicted model with protein in it was averaged into the mean pLDDT the same
  way (five residues scored 80 read 66.7); only polymer residues are scored.
- **Compare**: *Align visible* with one shown model blamed the matching, and *Restore coordinates* with
  nothing aligned said it had restored; both, and the RMSD matrix, are now off until they have
  something to do. Unrelated proteins superposed without a word (5CHA on 1BRS: 34 Å RMSD); an alignment
  under 30 % identity or over 10 Å now says *low identity / large RMSD — these models may not be
  comparable* in the status and its row. The alignment table follows renames and dims a model hidden
  since. In the synchronized multi-view, ← → and *Current model* said *Showing …* and changed nothing:
  they now change the primary panel. Removing a model handed its panel silently to the first model; the
  panel now closes with it and the status says so. *Add panel* is off once every model has a panel.
- **Hide all left a blank grey stage saying "Ready"**; the stage now says *All models are hidden* with
  a *Show all* button, the status too, and *Cycle models* is off until a model is shown.
- **Publish, smaller ones**: after the figure builder's downloads and *Download all views (ZIP)* the
  status line read "Ready" instead of what was written; a builder caption longer than two lines was cut
  mid-word without a word — captions now take three lines and the estimate and status name a panel whose
  caption was shortened; the publication checklist kept ticking "The colour legend is drawn on exports"
  after the legend was switched off, and missed a scale bar in perspective, until another setting
  changed; in the composite figure the pLDDT profile was a 1200-unit chart shrunk into its cell (tick
  labels about 1 pt) — it and the RMSF profile are now laid out at the cell's size with text at the
  chosen point size — the PAE panel gains a colour bar, and its caption says "pLDDT", not "plddt".
- **A session file opened over other work added its models beside the page's and put its records on
  the wrong model**: a session of run A opened over a different `model.pdb` (run B) arrived as
  `model.pdb (2)`, and its rename, labels and measurements were matched by file name to run B, while
  the status said "1 model" of two. A session is a whole workspace, so it now replaces the page — asking
  first whenever there is a model or work on it (*Cancel keeps the page*) — and the status counts the
  models on the page afterwards. Scene JSON still applies its records to the page's models by name, and
  now says how many matched no model there.
- **Undoing a scene restore kept the scene's look**: the old labels came back in the scene's colour
  scheme, representation, background and title. The undo step now holds the display it replaced —
  settings, title, model colours and names, camera — and puts it back; redo puts the scene's back.
- **The composite, comparison and per-model figures printed their text at 2–5 pt** whatever the text
  size: captions, panel letters, panel A's legend, the contact map, the RMSD matrix and the architecture
  bar were sized from the cell (captions 3.4 pt at 85 mm, 8 pt chosen). They now print at the chosen
  point size, captions wrapping onto three lines as in the figure builder; a chart that cannot hold its
  text in its cell makes its row taller and the status says so. *Download one panel per model* is now
  the chosen width overall — two models at 85 mm made a 170 mm figure named `…-85mm-300dpi.png` — and
  the comparison figure, which keeps the chosen size per panel, states its whole width.
- **A measurement between insertion-code residues was named without the codes** — `ALA10 · A CA ↔
  ALA10 · A CA`, a residue measured to itself — in its row, its editor, the figure legend and the
  measurements CSV. All name `ALA10A` and `ALA10B`; the CSV and *Copy measurements* write `10A` in
  `resi`, keeping their columns.
- **Cα deviation before an alignment printed its band key on exports**, *unmatched* included, over a
  model drawn all grey, and the checklist ticked the legend. Like model agreement, it is now a note on
  screen (*Grey until models are aligned*), not printed and not asked for.
- **The shared report**: a crystal structure's report said *Predicted structures are predictions*; the
  sentence now appears only when the report holds a predicted model, by the methods text's rule. The
  online report loads 3Dmol.js with the viewer's own integrity hash, and the size estimate counts the
  library at its real size (about 500 KB, not 1.5 MB — 1.8 MB estimated for a 960 KB file) and the page
  around the data. The report's mean pLDDT no longer averages in a calcium ion named CA.
- **Publish, round two**: under a GPU limit the figure builder's estimate and status and the composite's
  status gave the lowered dpi without saying it was lowered; they now say *600 dpi asked · rendered at
  142 dpi, the most this GPU allows*, as the single figure does. The composite said *1 panels*; the
  pLDDT profile's model key in the composite ran off the cell's left edge — it names the models by what
  tells them apart (`model_0`, `model_1`) and cuts each name to its share. The publication checklist
  kept *No figure title yet* after a title was typed, and *Use print size*, *Draw legend* and *Switch to
  orthographic* said nothing; the title now updates it and each fix says what it set. Opening a
  predictor ZIP read *Ready* for seconds while it was still being read; it reads *Loading* until the
  import's own message.
- **An armed *Measure to…* survived an import**, so the first click on the model just loaded measured
  into it. Loading a file now cancels it, and the click opens that residue's card.
- **Sequence spectrum was grey in the HTML report**, which asked 3Dmol for a colour scheme it does not
  have. The report's view and strip now run each chain blue to red with the viewer's own colours, and
  the legend under the viewer shows the ramp, *N-terminus → C-terminus, per chain* (exports carry no
  key for it).
- ***Copy PNG to clipboard* stated the size asked for**, and rendered without the second try the
  downloads make when the browser gives the canvas less than it asked. It now renders as they do and
  states the size copied, with *rendered at … dpi, the most this GPU allows* when it had to be lowered.
- **Colour by distance stayed grey after Go to.** The sequence strip's colour lookup marked the view as
  already drawn, so whenever the strip repainted first — after Go to always, after a click about one
  time in five, and on Firefox after the first clicks — the model stayed grey under a key saying no
  residue was selected, and a figure exported then printed that key. Every change of residue now
  recolours the view and its key, and the status names the residue the colours are measured from now,
  not the first one clicked.
- **Residues told apart only by an insertion code were one residue** to Measure to…, the card's contacts
  and its Distances CSV: *Measure to…* from 57 to 57B in closest atoms recorded 57 N to 57 N, 0.00 Å; the
  card at 57A left out 57 and 57B, its bonded neighbours, as itself, and its CSV said *Distances from
  ALA57*. They are three residues there now, and in the card's count, *Highlight*, *Highlight nearby
  residues*, a box selection, the contact map's *Highlight* and its zoom, Go to's framing, *Compare
  this position* and *Align visible*'s chain-and-number pairing. The Distances CSV and the contacts copy
  write `57A` in `resi` (the column count is unchanged).
- **A file opened while a figure was rendering** went in between the export's steps: the image showed
  the old models and its key the new model's chains. It now waits for the figure to finish, saying
  *Export in progress — 1brs.cif will load when it finishes*, then loads; a fetch waits the same way.
- **Fetch by identifier left an armed *Measure to…* armed**, so the next click measured into the fetched
  structure. A fetch now cancels it as an opened file does. In the synchronized multi-view an opened
  file is put in the primary panel, as a fetch already was, and both say *in the primary panel*; an
  archive opened on an empty page says it switched to *one model at a time (View mode)*. A fetch that
  cannot reach the server says *Could not reach the PDB (1ubq) — check the network and the id* on every
  engine, rather than the browser's own words (*Failed to fetch*, *Load failed*, *NetworkError…*).
- **Two models could share one short name** in an exported Model key, the RMSD matrix, the site figure
  and the position comparison: names differing past the 28th character were clipped alike, and 1brs.cif
  and its second copy became *cif* and *cif (2)*. Short names are now unique after clipping (a name that
  would repeat keeps its end), and a stem is never cut down to its extension (*1brs*, *1brs (2)*).
- **Depth cueing, the surface, Okabe–Ito, Low confidence and the legend on exports were forgotten** at
  the next visit, though USAGE said appearance and export choices were remembered; a user who turned the
  export legend off got it back without noticing. They are remembered now.
- **Past eight models the colours repeated with nothing to tell them apart**, and the strip said
  *8 models* beside *10 displayed*. Models now take twelve distinct colours before repeating, and the
  strip says *first 8 of 10 models*.
- **Emphasise with one shown model** said it had faded the others and took an undo step that changed
  nothing; it is off below two shown models (*Needs two shown models*), and the row's fade switch now
  says what it did.
- **Removing the alignment reference** left the deviation colours to turn grey with only *Removed
  syn_b.pdb* to say why. The status now says the alignment was cleared with it, and that Restore
  coordinates puts the others back.
- **← → in the synchronized multi-view could show one model in two panels** and leave another in none,
  while the count read *1 displayed*. The model chosen now swaps places with the primary one
  (*… moved to panel 2*), and the count reads every panel (*3 displayed / 3 loaded · 3 panels*).
- **A measurement on a hidden model still answered Show and the arrows**: the camera went to empty space
  and the status said the text had moved. Its row now says *not drawn* and why, and Show, the arrows and
  Edit say *Show model_a.pdb first …* and move nothing; a measurement between two models in different
  panels of the multi-view says it is drawn in none.
- **Keyboard**: <kbd>Enter</kbd> in a measurement row's text field moves the focus to the row's *Show*,
  so <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> undoes the text straight away (it did nothing while the
  field kept the focus); in the clipboard fallback box <kbd>Esc</kbd> closes it and ⌘Z undoes. The
  measurement editor — Atoms, Name the atoms, colour, Dashed — opens from the keyboard: the row's new
  **Edit**, or <kbd>Enter</kbd> on the measurement made active with **Select**; Tab walks it, Esc closes
  it.
- **Light theme: muted text and every ghost button were 3.2:1 on white** — the card's facts, the contacts'
  atoms, the measurement rows, Show, Remove, the arrows. They are 5.6:1 now; the dark theme is unchanged.
- **Nucleotides and ions were called Cα**: the contacts' last column read *Cα 6.01 Å* between two
  nucleotides and the card offered *Cα–Cα*, Distances CSV said *(Cα–Cα)*, and *Measure to…* a calcium ion
  said *C1–Cα*. A nucleotide is measured and named by its P (*P–P*), an ion by its own atom name, and the
  contact map's chain menu counts an RNA or DNA chain in *nt*.
- **Polish, round 2**: Help says *Appearance → Colour scheme*; a label row's arrows say *Label moved up ·
  Reset puts it back*; every control in a measurement row is read out with its measurement, and the
  editor's × is *Close the editor*; at 1400 × 900 the card with Contacts open keeps *Distances CSV* in
  view; Interfaces' *Highlight* uses Annotate's *Highlight colour*, as every other highlight does, and
  its own colour well is gone.
- **Polish, continued**: the Annotate readout and the status name a renamed model by its new name and
  the residue as the card does (`Wild type · ALA12 · chain B · atom CA`), the label list writes
  `ALA12 · chain B`, the selection list *all chains* rather than *chain —*, and the contact map's readout
  `A:GLU57 — B:ARG59`; *Highlight interface* and a ligand site's *Highlight* use Annotate's *Highlight
  colour*, as every other highlight does; the model rows' colour wells are read out as *Colour for …*,
  and every *Remove* in the model, label and selection lists names its row; Rename, Emphasise, a label's
  or a measurement's *Reset* (the focus goes to *Show* beside it once Reset greys out), a domain's
  scope, and the figure builder's tick and ↑/↓ keep the keyboard focus instead of dropping it on the
  page; the site-figure tip in Help names *Download built figure PNG or SVG*.
- **Stress loop, round 3 (batch J): insertion codes everywhere else a residue is named.** The contact map
  indexed residues by chain and number, so 100 and 100A both found 100B's row — one pair, on 100B, at
  100A's distance — and its two CSVs wrote *100* three times; Interfaces counted 100, 100A and 100B as one
  interface residue, highlighted all three for a contact at one and wrote *100*; *Compare this position*
  at 100A measured around 100 (or gave no table) and labelled it *Ala100*; a ligand site lined by 57 and
  57A counted one residue; a motif matched at 100A highlighted 100 too and said *H:100*; *Label residues*
  on a highlight of 57A labelled 57 and 57B; comparing plain 57 drew sticks on 57A and 57B, and a label's
  *Show* and a strip double-click framed all three; per-residue data painted 100A with 100's value; the
  card's status said *Label added at A:57* for 57A. Each now keeps the code, as PDB and as mmCIF. *Compare
  a set of positions* takes `H:100A`.
- **Sequence-aware superposition paired calcium ions as Cα atoms** (an ion is a HETATM named CA), and read
  a phosphothreonine as X, so it mis-scored against its own unmodified copy; ions are left out and a
  modified residue reads as its parent.
- **Removing a model left work behind**: its Interfaces table, a measurement or a drawing half made on it
  (the next click finished it on a model that was gone), and named domains and per-residue data of *Same
  source*, which stopped colouring the rest of the archive. The table and the half go with it; a *Same
  source* record moves to a surviving model of its source. Undo no longer brings back an effect table
  measured against the removed model.
- **A session file restored every model solid and a scene un-faded every chain**: each wrote one of the
  two fades. Both write both. A scene also writes which label offsets *Separate labels* chose.
- **A session file opened during a figure export** emptied the page under the render; it now waits, as a
  file and a fetch do, and any restore takes the autosave banner down. A restored autosave says when a
  model's PAE was too large to keep.
- **Numbers that were missing read 0**: the metrics table gave *0.0* for the mean pLDDT of a model with
  none, and a blank ranking score ranked as 0. An RNA or DNA chain's pLDDT in Composition, the FASTA and
  the profile was its P's, while the header and the methods text use C1′; all use C1′.
- **An AlphaFold 2 output folder zipped as `job/ranked_0.pdb`** never paired with `ranking_debug.json`, so
  its models had no rank or ranking confidence.
- **A header-less `chain,resi,value` table lost its first row**, taken as a header.
- **Mean pLDDT order sank an archive's unviewed models below every viewed one** without a word, as if
  their pLDDT were the lowest. They now read *Not yet ranked*, follow the ranked models (before any model
  with no pLDDT at all), and the status bar counts them; nothing is parsed to rank them.
- **A scene restored onto a file of the same name but another atom order** measured between whatever atoms
  now sat at the stored indices; a point is the named atom, or nothing.
- **Polish, round 3**: a range with a part that cannot be read (`100A-100C, 105`) is refused and the part
  named, in Selections, Domains and the fit region, instead of keeping the rest; *Highlight neighbourhood*
  uses Annotate's *Highlight colour*, and it and a ligand site's *Highlight* refuse a press that would add
  the same rows again; a compared nucleotide's label hangs on its P and follows a superposition; the
  measurement editor names a nucleotide pair *P–P*, shows a measurement *Measure to…* made as such, and
  choosing the atoms it already joins takes no undo step; the arrow keys refuse to move a label or a
  measurement on a hidden model, and say why; an annotation's *Reset* is greyed out until it has moved;
  *Download one panel per model* is off unless two models are shown or the active one's source has two.
- **One export at a time.** A second export pressed while one rendered — another *Download built figure*
  press, *Download all views (ZIP)*, *Download figure SVG*, the composite — ran on the same export
  surface: it emptied the first one's scene between its awaits, shrank the surface under it, and took a
  saved view's colours and camera as "the page to go back to", so both files came out wrong and the
  screen was left in panel A's colours. The export buttons were disabled only by the export itself and
  every restyle enabled them again, still reading "Rendering 1 / 3…". Exports now take a turn: a press
  while one renders is refused with a line saying so, and the buttons stay off until it ends. The
  "export in progress" test that makes a dropped file wait no longer reads the busy badge's label, which
  any job started meanwhile (Align visible) overwrote, so a file dropped then loaded halfway through.
- **An export draws one state of the page.** The SVG overlay, the built figure's SVG panels, the legend
  and the scale bar read the shown models again after the image had rendered, so with *Cycle models*
  running (or ← →) the image was one model and its labels, key and bar another's. They now use the models
  the image was drawn with; an export stops the cycle as it starts, and ← → and C do nothing until it ends.
- **SVG labels follow the figure, not the interface theme.** In the dark theme every uncoloured label and
  measurement value in an SVG was white text on a white box, invisible; the PNG was readable. SVG labels
  now take their box, text and border by the PNG's rule — the figure's background first, the theme only
  for a transparent one — and *Labels: Plain text* draws no box in the SVG either.
- **A built figure's PNG and SVG agree on corner text.** The PNG printed a corner title (Annotate →
  screen text) in every panel and the SVG in none; neither does now — it is a title for one figure.
- **A print-size composite is the width asked for.** Each cell had a 300 px floor, so a 35 mm composite
  in two columns at 300 dpi came out 600 px — 51 mm — under a name that still said 35 mm. The floor now
  applies to pixel exports only, and the status gives the composite's printed width.
- **Share links match their models by what was fetched, not by name.** A link records the sender's
  model names, and a sender with a local `1brs.cif` beside the fetched one named it `1brs.cif (2)`: the
  recipient's fetch was `1brs.cif`, so every label, measurement and selection was dropped and each
  saved view hid every model — under a status that said the scene had opened. A recipient whose own
  file was called `1brs.cif` skipped the fetch and got the link's labels on their file. Each model is
  now matched to the model fetched from its identifier, the scene is read through those names, and the
  status keeps the count of records that matched nothing.
- **Share links keep emphasis and faded chains**, and a scene keeps which labels and measurement values
  were placed by *Separate labels* rather than by hand, so after reopening it Separate labels still
  moves them and the exports still re-place them at print size. Undoing a scene restore puts emphasis
  back with the colours.
- **Make site figure keeps a site's insertion code.** At H:100A the panels were named "Site H:100", the
  close-up's caption gave residue 100's identities, and 100, 100A and 100B were all framed as the site;
  the code now travels through the panels, the caption and the neighbourhood.
- **The HTML report reads residues as the viewer does.** It parses each file again with 3Dmol, which
  reads no mmCIF insertion codes and treats a phosphothreonine as a ligand: an antibody `.cif` merged
  100, 100A and 100B and Aurora A's TPO160–161 were drawn as sticks and left out of the strip. The report
  now carries the viewer's reading of each atom, numbers its strip readout with the code, and its
  contact map keys residues by 100A rather than 100.
- **The legend for many models, and for hidden chains.** Colour scheme *Structure* drew no Model key at all
  from nine models on (on screen, on every export, and no checklist line), although models have had
  twelve colours since this release; it names them as chains are named, then "+N more". The chain key
  no longer lists a chain switched off in Composition.
- **A legend down the side stays inside the panel.** A stacked legend taller than the panel — nine chains
  at 85 mm — was centred anyway and ran off the top and bottom. It now shrinks for height (to the same
  55 % floor as for width) and, if still too tall, goes along the bottom.
- ***Score all shown* scores every shown model.** An archive's models after the first are read only when
  shown, and a Chai-1 run writes no PAE, so the second sample counted as unscorable and was left out;
  they are read first now.
- **Measurement lines in a PNG were hairlines.** WebGL draws a line one device pixel wide whatever
  width it is given, so a measurement's line and a label's leader in a 300 dpi PNG, TIFF or PDF were 0.6 px
  wide where the SVG strokes 5.56 px (9.31 px at 600 dpi). Exports now draw them as thin cylinders at the
  SVG's stroke width, dashed as the SVG dashes them; on screen and in comparison panels they stay lines.
- **Smaller things**: an export says when it left the scale bar out of a panel (and which) because the bar
  did not fit, and the checklist stops ticking it; a comparison or per-model figure capped at 24
  megapixels says how wide each panel now prints; the checklist's *Switch to orthographic* is remembered
  after a reload like its other fixes; *Load scene JSON* waits for an export to finish; the per-model
  figure's refusal says to show two models.

## 2.51.0

### Added

- **A residue's contacts, on its card.** The card's neighbour count (`6 residues within 4.5 Å`) is now
  a link, and a **Contacts** button sits beside *Measure to…*; either opens the residue's contacts
  inside the card — exactly the residues the count and *Highlight nearby residues* use (any heavy atom
  within the Annotate cutoff; water and hetero groups never listed) — nearest first by closest
  heavy-atom distance, each row giving the residue and chain, that distance, the two atoms (this
  residue's first) and the Cα–Cα distance: `ARG59 · B   2.87 Å  NH1–OD1   Cα 9.42 Å`. About nine
  rows show before the list scrolls. Hovering a row names that residue on the view with a temporary
  label (screen only, never a record); clicking a row measures it and keeps the list open; **Measure
  all** measures every row in one undo step; **Highlight** makes the selection *Highlight nearby
  residues* makes; **Copy** copies the rows as tab-separated text. Residues joined to this one by a
  peptide bond or a disulfide are listed too, in their place, but tagged *peptide bond* / *disulfide*
  (closest atoms C–N within 1.9 Å, SG–SG of two cysteines within 2.3 Å — geometry, not numbering),
  and Copy carries a `bond` column. The list is computed when opened and forgotten when the card
  closes; nothing about it is saved.
- **Measure the closest atoms, not only Cα.** A small *Measure* select on the card — *Cα–Cα* (the
  default) or *closest atoms*, remembered with the other preferences — governs *Measure to…*, `M`, a
  contact row and *Measure all*. With *closest atoms* the measurement joins the closest heavy-atom
  pair of the two residues, an ordinary two-atom distance record, and the status names the atoms:
  `HIS57 · B — SER195 · C: NE2–OG 3.02 Å`. A click on the contact and distance map stays Cα–Cα.
- **Colour by distance from the selected residue** (*Appearance → Color scheme*): every residue of
  the selected residue's model by the distance of its closest heavy atom to that residue, ≤4 Å
  `#1e3a8a`, 4–6 Å `#2563eb`, 6–10 Å `#60a5fa`, 10–20 Å `#bfdbfe`, >20 Å `#e5e7eb`, the residue itself
  in the accent colour, other models grey. Selecting another residue recolours; with nothing selected
  the status says *Click a residue first*. The sequence strip follows, the legend names the residue,
  the figure legend and methods text describe the bands, and scenes, sessions and share links carry
  the scheme (not the selection).

### Validation

- `tests/reference.py` writes, for every residue of the contact-map chain on model 0, its contacts
  with the closest heavy-atom distance, the atom pair and the Cα–Cα distance, and for three residues
  the closest heavy-atom distance to every residue; `tests/validate.mjs` compares the viewer's
  contacts lists and distance rows with them (identical neighbour sets, 5 × 10⁻⁵ Å on closest
  distances, 10⁻³ Å on Cα–Cα, the same atom pair or an exact tie, and the same peptide-bond /
  disulfide flag on every contact). See *Residue contacts and distance from a residue* in
  VALIDATION.md.
- **Against measured structures**: a new `tests/validate-experimental.mjs` (`npm run
  validate:experimental`, run in CI) checks the viewer's atom-pair distances and contacts against
  every hydrogen bond and salt bridge PDBePISA lists across the interfaces of haemoglobin (2HHB, 44)
  and barnase–barstar (1BRS, 77) — distance within 10⁻³ Å, and the bonded pair present in the
  contacts list no farther apart than the bond — and against the published catalytic-triad distances
  of α-chymotrypsin (5CHA): His57 NE2 – Ser195 OG 3.02 Å, Asp102 OD1 – His57 ND1 2.67 Å, each the
  closest pair of its two residues. The fixtures and their sources are in
  `tests/fixtures/experimental/`.

## 2.50.0

### Added

- **The residue card: what a clicked residue is, on the canvas.** The editor that opens at a clicked
  residue now also says what the residue is, in two short lines above the label field:
  `GLU57 · chain B` (with the model's name when more than one model is loaded), then
  `pLDDT 94.8 · α-helix · 7 residues within 4.5 Å` — the Cα's pLDDT for a model with scores, the
  secondary structure 3Dmol assigned (left out for a model whose file gave it none), and the number of
  residues with a heavy atom within the Annotate tab's *Within (Å)* cutoff, counted by the proximity
  tool itself so the two always agree. Nothing on the card is saved.
- **A marker that keeps naming the selected residue.** While a residue is selected and its model is
  shown, a small marker on the view reads `GLU57 · B · pLDDT 94.8`, smaller than a label and edged in
  the accent colour so it is not taken for one. It is drawn on screen only — never in an export, a
  comparison panel, a figure, a video or the report — and not on a residue that already has a label.
  `Esc` with nothing else to close clears the selection and the marker, and so does *Clear all*; while
  the residue's model is not the one shown, the marker is simply not drawn.
- **Measure to… — the distance between any two residues, in contact or not.** The card's
  **Measure to…** button, or `M` for the selected residue, keeps the residue as the first point and
  turns the cursor to a crosshair; the next residue clicked — in the view, the sequence strip or the
  letters, or with Go to — finishes an ordinary distance measurement between the two Cα atoms, drawn,
  listed, exported, saved and undone like any other (one undo step). The status line gives the
  Cα–Cα distance and, when the residues come closer than that, their closest heavy-atom approach:
  `GLU57 · B — ARG59 · A: Cα–Cα 9.42 Å · closest atoms 3.1 Å`. `Esc` cancels; clicking the same
  residue again measures nothing. It is unavailable while measurement mode or drawing is on.
- **The contact map is now a contact and distance map** (Compare tab, renamed *Contact and distance
  map*). The second chain may be the first — the square residue–residue map of one chain, its diagonal
  empty, each pair counted once — and either axis may be **All chains**, every chain end to end with a
  thin divider between them. A new **View** select keeps *Contacts within cutoff* exactly as it was and
  adds *All distances*: every residue pair coloured by its Cα–Cα distance from 0 Å (dark) to the
  largest distance on the map or 40 Å, whichever is smaller, with that scale on the PNG. Hovering any
  cell reads its Cα–Cα distance, and the closest heavy-atom distance for a contact
  (`A:GLU 57 — B:ARG 59 · Cα–Cα 9.42 Å · closest atoms 3.12 Å`); **clicking any cell draws that
  distance on the model** as an ordinary measurement between the two Cα atoms (one undo step), so a
  distance between residues that do not touch is one click away. Above 1 500 residues on an axis the
  map uses Cα atoms only and says so. The methods text describes the Cα–Cα scale for the *All
  distances* view; the composite figure takes either view; the report carries maps of single chains.
- **Download distances CSV**: every residue pair of the map in long form — Cα–Cα distance, and the
  closest heavy-atom distance for pairs within the cutoff — in residue order, n(n − 1)/2 rows for a
  chain against itself and n × m for two chains, capped at 2 000 000 rows (the status says when).
- **Distances from this residue**: the residue card's **Distances CSV** lists the residue against every
  other residue of its model, Cα–Cα and closest heavy atoms, nearest first, with the nearest named in
  the status.

### Validation

- `tests/reference.py` now also writes the full Cα–Cα matrix of the contact-map chain pair and of its
  first chain against itself (numpy), and `tests/validate.mjs` compares the viewer's matrix with it cell
  by cell (tolerance 10⁻³ Å). See *Distance map* in VALIDATION.md.

## 2.49.0

### Added

- **Label a residue where you clicked it.** Clicking a residue in the viewer, or picking one in the
  sequence strip or the sequence letters, opens a small label editor right beside the residue: it
  names the residue, holds the suggested label (`ALA45 · A`) with the text selected, and takes the
  label with `Enter` — no trip to the Annotate tab. `Esc` closes it without
  changes. A residue that already has a label opens with that label's text, an **Update** button and
  **Remove**. The editor follows the residue as the model turns, spins or zooms, stays inside the
  viewer when the residue turns out of view, and closes when you click elsewhere in the view, scroll,
  switch models, clear labels or undo. Drawing and measuring keep their clicks exactly as before: the
  editor does not open while either is on. Taps on a touchscreen open it too.
- **Edit a label on the canvas.** Clicking a label, callout text or corner title without dragging it
  opens the same editor on its text. Only the text changes — a position or domain label keeps its
  colour, size and kind.
- **The L key** opens the editor for the residue already selected — by Go to, say — without another
  click.
- **An active label you can move from the keyboard.** The label you just added, edited or clicked
  becomes the active one, drawn with an accent-coloured outline on screen (never in an export). The
  arrow keys move it 8 px (`Shift`: 1 px), `Delete` removes it, and `Esc`
  lets go of it, after which ← and → step through the models again as before. Every move and removal
  is one undo step.
- **Move buttons on every residue label row.** Each row in the label list now has ← → ↑ ↓ buttons
  (12 px a press) and **Select**, which makes that label the active one. Dragging stays mouse-only —
  a finger drag turns the model — so these are how a label is moved on a touchscreen.
- **Select a region by dragging over the model, and label it in one go.** `Shift` + drag draws a box
  over the model instead of turning it; every residue whose Cα falls inside becomes a highlight (one
  row per model and chain, one undo step), and a popover at the box offers **Label all** — a label
  per residue, `ALA45 · A`, leaving existing labels as they are and pushing the new ones apart so
  they do not pile up, as one more undo step — **Keep highlight only** or **Undo**. On a touchscreen
  the **Drag to select** button in Annotate makes any drag draw the box; `Esc` turns it off. Every
  highlight row in the selection list now has a **Label residues** button that does the same for that
  highlight.

### Changed

- The arrow buttons on figure annotation rows now move the text 12 px on screen per press, the same
  step as the label rows, instead of a step in ångström that varied with the zoom.
- Clicking a label without moving it no longer leaves an empty "label position" step in the undo
  history; the step is taken when the label actually moves.
- The hover readout over a label says `Drag to move · click to edit`, the help dialog lists the new
  keys, and the Annotate tab's readout says that a click opens the label editor.

## 2.48.2 — release candidate

### Fixed

- An unavailable AlphaFold DB fragment now reports an error instead of silently loading the first
  fragment returned for the accession. Shared links retain the requested structure identity.
- The compact 380 px phone viewport now applies in the default workspace layout too.

### Release checks

- CI verifies that the shipped HTML matches `src/` and that its inline scripts parse.
- Added an optional live browser smoke test for real CDN, RCSB and AlphaFold DB requests,
  desktop/phone layouts, tab navigation and unavailable-fragment handling: `cd tests && npm run test:live`.

## 2.48.1

### Fixed

Found reviewing 2.47.0–2.48.0; each is now a regression step that fails on 2.48.0.

- **A crystal or NMR structure opened from disk was treated as a prediction.** Its B-factors were read
  as pLDDT — so it was painted on the pLDDT scale and scored with pDockQ (0.019 for 4HHB's α1–β1
  pair) — whereas the same entry fetched from the PDB was not. A model that declares an experimental
  method (mmCIF `_exptl.method`, PDB `EXPDTA`) now carries no pLDDT wherever it comes from, and the
  interaction panel says which method. Predictions, which state no method or *theoretical model*,
  are unaffected: all 37 real predictions at hand and every fixture are still read as predictions.
- **Interaction scores went stale when a PAE arrived after scoring.** Scoring a model and then
  dropping its PAE or summary file left the old, PAE-less scores in the table, the CSV, the methods
  text and the report. Scored models are now rescored when confidence data attaches.
- **The summary across models pooled different complexes that shared chain letters.** Two unrelated
  dimers both called A–B were summarised as one pair (median 0.500 of 0.110 and 0.890). Models are
  now pooled only when the pair carries the same sequences, and like-named rows say which model or
  archive they come from.
- **Score all shown models was disabled whenever the current model was a monomer**, even with
  scorable complexes shown.
- **Residues distinguished only by an insertion code shared a PAE row.** Relabelling one residue 10A
  changed ipSAE from 0.110 to 0.109. Insertion codes now keep their residues apart when the PAE
  layout is derived from the model.
- The derived PAE layout was rebuilt on every movement over the PAE map (about 8 ms per event on a
  35 000-atom model); it is now built once per model. float32 `.npy` arrays are kept as float32 rather
  than decoded to float64 first, halving the memory a large Boltz PAE takes while loading.
  AlphaFold Server `chain_ids` lists are stored once per chain when read, not deduplicated by each
  reader.

## 2.48.0

### Added

- **Interaction confidence: ipSAE, pDockQ, pDockQ2 and LIS for every chain pair.** ipTM is averaged
  over both chains whole, so a small confident interface between large chains scores low and
  disordered tails pull it down; these four look at the interface itself. In the Confidence tab,
  **Score chain pairs** scores the current model and **Score all shown models** the ticked ones, with
  a PAE cutoff (10 Å by default; 12 and 15 offered) and an interface distance for the residue counts.
  The table gives ipSAE with both directions (A→B, B→A) and the residue that sets it, the ipTM the
  predictor reported for the pair (AlphaFold 3, Boltz and Chai-1 per pair; ColabFold's single ipTM for
  a dimer), pDockQ, pDockQ2, LIS and the interface residues of each chain. Scoring several models adds
  a summary per chain pair: median, range and the top-ranked model's value. **Download interaction
  CSV** writes both directions and the combined row in the columns ipsae.py writes. The methods text
  cites the four scores and the cutoff, and the report shows each scored model's three most
  confident pairs (a 15-chain assembly has 105; the CSV has them all).
- **Computed as the reference implementation does, and checked against it.** The scoring follows
  DunbrackLab/IPSAE `ipsae.py` (version 4) step for step: its two d0 functions (1.0 up to L = 27 for
  the chain-pair and domain variants; L raised to 26 for the per-residue one), Cβ (Cα for glycine)
  contacts within 8 Å, the Cβ atom's own pLDDT for pDockQ, ligands left out of the chain partners,
  the Cα token of a residue AlphaFold 3 tokenised atom by atom, and the reference's rules for which
  direction's counts a combined row reports. On the committed fixtures every value agrees with the
  reference to the last place it prints (6 decimals for the ipSAE family, 4 for the rest; counts
  exactly), and ColabFold's own ipSAE, written by its reimplementation at 15 Å, is reproduced too.
  On 31 real AlphaFold 3 runs — 155 models of phage complexes, 2 to 15 chains and up to 2 348
  residues — 304 650 values were compared with ipsae.py, none outside that tolerance
  (VALIDATION.md).
- For a ColabFold model the ipSAE ColabFold wrote for itself is shown beside the viewer's. A Chai-1
  model has no PAE, so only pDockQ is scored, and the state line says why.
- **Tested on published outputs.** Real files other people have published — one barnase–barstar
  complex from ColabFold, AlphaFold 2.3 run locally, the AlphaFold Server, Boltz-2 and Chai-1; a
  locally run AlphaFold 3 model of SARS-CoV-2 Mpro with nirmatrelvir; and the ipSAE authors' Aurora
  A–TPX2 example with a phosphothreonine, ATP and two Mg²⁺ — are now fixtures (with their licences),
  and their interface scores agree with ipsae.py to its printed precision, including the modified
  residue and the ligands. That testing added:
  - **AlphaFold 2.3 run locally**: `unrelaxed_<model>` (and `relaxed_`) pairs with `pae_<model>.json`,
    `<model>` being `model_1_multimer_v3_pred_0` and the like; the rank comes from `ranking_debug.json`.
  - **A Chai-1 PAE saved by hand** as `pae_model_idx_N.npz` (Chai-1 keeps it in memory; people save
    it) pairs with `pred.model_idx_N.cif`, so those models get a PAE map and ipSAE.
  - **The pair ipTM is the larger of the two directions** when a predictor reports them differently —
    Chai-1's published matrix gives barnase→barstar 0.896 and barstar→barnase 0.937 — as ipsae.py's
    combined row does.
- A structure with neither pLDDT nor PAE — a PDB entry, or a model without its confidence files — is
  not offered these scores, which would all be blank; the state line says so and points to
  *Interfaces*. A protein–ligand model says that ligands are not scored as partners.

### Fixed

- **The chain-pair ipTM table labelled AlphaFold Server complexes "A–A".** The server's
  `summary_confidences` lists `chain_ids` once per token, not once per chain, and the table took the
  first entries of that list as its chain names; on a two-chain run the only pair read "A–A", and on
  larger runs the labels were wrong throughout. The numbers were right; only the labels were not.
  Chain order is now the list with repeats removed. Found by the cross-validation against ipsae.py.
- The interface scores read AlphaFold 3's per-atom pLDDT from `full_data` rather than from the
  mmCIF B-factors, which the server writes as a rounded copy up to 0.1 away.
- **An RNA or DNA prediction had no pLDDT.** pLDDT was read from Cα atoms only, so a nucleic-acid
  model — a published Boltz RNA prediction was the case that showed it — had no mean pLDDT, no pLDDT
  colouring and no low-pLDDT hiding. Nucleotides now contribute their C1′ atom; proteins are unchanged.

### Tests

- A new **interaction confidence** group (6 steps): every score, both directions and the combined row,
  against ipsae.py's output on the ColabFold, Boltz (with a ligand) and AlphaFold 3 fixtures at 10 and
  15 Å; ColabFold's own ipSAE reproduced; the table, the cutoff switch, the cross-model summary, the
  CSV, the methods text and the report; Chai-1 scored by pDockQ alone; a one-chain model refused.
- `tests/validate-ipsae.mjs` runs the same comparison on any AlphaFold 3 archives: ipsae.py on every
  model at 10/10 and 15/15, the viewer headless on the same archives, every chain pair compared.

## 2.47.0

### Added

- **Output from ColabFold, Boltz and Chai-1 is read, not only AlphaFold's.** Each tool writes the same
  things — a model, pLDDT, a PAE matrix and summary scores — under its own names, and until now only
  AlphaFold's names were recognised: a ColabFold model loaded without its PAE, and Boltz and Chai-1
  scores were not read at all. The file layouts were taken from each tool's own writer.
  - **ColabFold 1.5+**: `<job>_unrelaxed_rank_001_<model>_seed_000.pdb` (and the `_relaxed_` model
    beside it) pairs with `<job>_scores_rank_001_<model>_seed_000.json` — pLDDT, PAE, pTM, ipTM, and
    the rank from the file name. The ipSAE, pDockQ and pDockQ2 values that ColabFold 1.5.5 adds for
    complexes are kept with the model.
  - **Boltz**: `<name>_model_0.cif` pairs with `confidence_<name>_model_0.json` (confidence score as
    the ranking score, pTM, ipTM, per-chain-pair ipTM) and `pae_<name>_model_0.npz`. Model 0 is rank 1,
    as Boltz writes them in rank order. The `plddt_` and `pde_` files are recognised and not reported
    as skipped; pLDDT is read from the model's B-factors, where Boltz also writes it.
  - **Chai-1**: `pred.model_idx_0.cif` pairs with `scores.model_idx_0.npz` — the aggregate score (which
    sets the rank: a sample index is not a rank), pTM, ipTM, per-chain-pair ipTM and the inter-chain
    clash flag. Chai-1 keeps its PAE in memory and never writes it to disk, so a Chai-1 model has no
    PAE map, and the Confidence tab says so instead of showing an empty space.
  - Zipped output folders and loose files both work; `.npz` joins the file picker.
- **NumPy `.npz` and `.npy` are read in the browser** — stored (`np.savez`) and deflated
  (`np.savez_compressed`), versions 1–3 of the header, float16/32/64, integer and boolean arrays, either
  byte order and Fortran order. A float32 score that reads back as 0.5199999809 is reported as 0.52.
- **Which residue each PAE row belongs to is worked out when the file does not say.** Only AlphaFold 3
  lists it. For the others the layout follows from how the models tokenise — one token per polymer
  residue and one per heavy atom of a ligand (AlphaFold 3, Boltz-2), or one per residue (ColabFold) —
  and is used only when its length is exactly the matrix size. A Boltz complex with a six-atom ligand
  has 134 PAE rows for 128 residues and reads correctly; a matrix that fits neither layout is not
  guessed at, and the PAE line says why (`the PAE has 134 rows but the model has 128 residues`). The PAE
  map's chain boundaries, PAE domains, ligand sites, the hover readout, the composite figure and the
  report all use the same layout.
- The chain-pair table labels Boltz and Chai-1 pairs by the model's chains (`A–B`, `A–C`) rather than
  by index.

### Tests

- Six steps in a new **other predictors** group, on fixtures written the way each tool writes them:
  the NumPy files by NumPy, the Boltz and Chai-1 mmCIF by `python-modelcif` (the library both tools
  use), from the real AlphaFold DB model of haemoglobin α already in the repository.
  `tests/fixtures/predictors/make_fixtures.py` regenerates them.

## 2.46.3

### Fixed

- **Model agreement compared the wrong residues whenever two models numbered them differently.**
  The per-residue Cα RMSF behind *Model agreement* colouring, the RMSF profile and the RMSF CSV pooled
  every model's Cα atoms by chain and residue *number*, ignoring the residue pairing the superposition
  had just used. Models from one AlphaFold run share their numbering, so it looked right there. Models
  from different sources often do not: the AlphaFold DB model of human α-globin keeps the initiator
  methionine (residues 1–142) that the crystal structures' mature chain lacks (1–141), so each residue
  was averaged with its neighbour. Four α-globin structures that superpose within 0.3–0.7 Å were
  painted a uniform 1–2 Å "disagreement" — about what a one-residue offset of 3.8 Å between
  consecutive Cα atoms produces. Each model is now matched to the reference through its own
  superposition pairing, and values are reported in the reference's numbering. The same four
  structures now read a median of 0.22 Å, with 135 of 141 residues under 0.5 Å, and the spread that
  remains is where the chain really differs: the C-terminal Tyr140–Arg141 and residues 88–89 beside
  the proximal His87. The RMSD, the alignment table and *Compare this position* were never affected —
  they already went through the pairing. The RMSF CSV's `models` column now counts the models each
  residue was actually found in rather than repeating the ensemble size, and the methods text says how
  residues were matched.
- **Every label on screen was a black box with black text.** The interface theme defines its colours
  as `light-dark()` and `color-mix()` expressions. CSS resolves those; the code that hands theme
  colours to 3Dmol, to canvas drawing and to exported SVG read them raw with `getPropertyValue`, which
  returns the expression itself — and 3Dmol parses `light-dark(rgb(26 28 31), rgb(255 255 255))` as
  black. Residue labels, measurement labels and their borders and leader lines all came out black on
  black in both themes (a figure with a set background was unaffected, because it uses fixed colours).
  The same raw reads reached canvas drawing and SVG export, where a canvas rejects `light-dark()` and
  keeps whatever colour was set before: the sequence strip's residue numbers and hover outline, the
  contact map's grid and ink, and the PAE overlay stroke drew in a leftover colour, the contact map's
  paper resolved as though the light theme were always on, and transparent SVG exports wrote an
  expression no SVG editor understands as their label ink. Theme colours are now resolved by the browser for the
  current theme and passed on as plain hex, translucent tokens composited over the page background as
  the interface shows them. Switching theme — or the operating system switching it under **System** —
  redraws the labels and the strip in the new colours.
- The in-app tip about chain colouring still said the palette was fixed.

## 2.46.2

### Fixed

- **A chain colour you chose was forgotten the moment the page closed.** 2.46.0 kept chain colour
  overrides only in memory. Every other appearance setting is part of the scene, so reloading the
  page, reopening a session file or following a share link brought back the models, labels, legend
  names and camera — and handed every chain its palette colour again. A figure recoloured to match a
  paper came back in the default colours, and a share link sent to a collaborator showed them
  something other than what was shared. Chain colours are now saved with the scene and restored
  everywhere a scene is: the autosaved session, session and scene files, and share links. A restored
  scene replaces whatever overrides were set before it, and only short chain identifiers with
  `#rrggbb` colours are accepted from a file or link.
- Restoring overrides no longer risks moving the chains that were not overridden. Setting a chain's
  colour used to claim that chain's place in the palette order; restored before the models it
  belongs to were read, it could push every later chain one palette colour along.

## 2.46.1

### Fixed

- **A crystal structure was shown as a low-confidence prediction.** pLDDT colouring painted every
  model from the B-factor column, whether or not that column holds confidence. An experimental
  structure keeps crystallographic B-factors there — mostly well under 50 — so a structure fetched
  from the PDB came out orange, "very low", under a pLDDT legend: a crystal structure presented as a
  poor prediction. The sequence strip had always known better and drew such a model in its own
  colour, so the view and the strip disagreed on the same screen. The view now follows the strip —
  only a model that carries confidence scores goes on the pLDDT scale — and so do the synchronized
  panels, the surface and every export, which share its colouring. The project's own audit asks for
  exactly this: predictions presented as predictions, kept distinct from experimental structures.
- **The interactive report printed a mean pLDDT for a crystal structure.** The report averaged the
  B-factor column of every model and stated the result as *Mean pLDDT* in its readout and panel
  captions, and coloured by it. It is now told which models carry confidence, reads `pLDDT —` for
  the rest, and draws them, and their sequence strips, in their model colour. A structure opened from
  a local file is still judged the way the viewer judges it — by whether it carries per-residue
  scores — so a non-AlphaFold PDB file opened from disk can still be read as scored; fetched
  structures are the case this closes.
- The chain colour picker in *Publish → Edit figure labels* is a swatch again, not a 160 px bar. The
  table's minimum width for its name fields caught the picker too when 2.46.0 added it.

## 2.46.0

### Added

- **A chain can be given the colour you want it, instead of the one the palette handed it.** Chain
  colouring assigned from a fixed twelve-colour palette in sorted chain order and there was no way
  to change it, so a figure that needed the light chain grey and the heavy chain blue — or that had
  to match a figure already in the paper, or a collaborator's — could not be made at all. Each row
  of the **Composition** table now carries a colour picker in place of its static swatch. What it
  sets is an override on the one `chainColor()` function every surface reads, so it lands at once in
  the viewer, the synchronized panels, the sequence strip, the on-screen key, the publication PNG,
  SVG, TIFF and PDF, a built figure's panels and the interactive report. Double-click a swatch to
  give that chain its palette colour back, or **Reset chain colours** to give them all back. The
  colour-blind-safe palette still applies to every chain not overridden.
- **The same picker in the figure label editor, where a figure is actually built.** *Publish → Edit
  figure labels* already listed one row per chain, each with the swatch its legend entry prints in,
  for renaming; while chain colouring is the active scheme those swatches are now that picker too.
  Recolouring no longer means leaving the figure you are composing to go back to **Models**. The two
  places and the on-screen key are three views of one override: a change in either shows in the
  other at once.

### Fixed

- **Editing a chain's colour appeared to do nothing unless you were already colouring by chain.**
  The Composition picker set the override but left the colour mode alone, so from the default
  per-structure colouring — or pLDDT, or any other scheme — the swatch changed and the structure on
  screen did not, which reads as a broken control rather than as a setting that will matter later.
  It now switches the view to chain colouring, as the per-model colour picker in the **Models** list
  has always done.
- **The Models list squeezed a model's name to nothing.** Each row lays out a visibility switch, the
  name and source, the mean pLDDT, a colour swatch, a fade switch and the **Emphasise**, **Rename**
  and **Remove** buttons in one flex row — around 470 px of content in a tool panel that is a fixed
  ~400 px wide at every window size, so the name column, the one part able to shrink, was shrunk to
  zero and `overflow-wrap: anywhere` broke `4hhb.cif` down the row one character per line. The row
  now wraps the way the annotation and label lists already did: name and source first, buttons under
  them.
- The Composition table's colour picker no longer takes a line of its own and double the row height.
  It carried `.form-control`, which is `display: block` — harmless in the flex rows that class is
  used in elsewhere, not in a table cell, where it pushed the chain letter underneath.
- **A superposition's numbers were unreadable in the panel that shows them.** The alignment results
  table has eight columns — model, reference, Cα pairs, identity, RMSD, what it was fitted on, the
  fitted RMSD and the chain mapping — and `width: 100%` meant the browser shrank every column to fit
  the ~400 px panel rather than let the wrapper it already sits in scroll. It now keeps a legible
  width and scrolls sideways, as the other wide tables do.
- A highlighted range reads as a range again. The selection list spelled out every residue it
  covered — `10, 11, 12, 13, … 20`, several lines of it for anything longer than a motif — instead of
  folding runs the way the domain list and the generated figure legend already do. It now reads
  `10–20, 25, 30–32`.

## 2.45.0

### Fixed

- **A figure coloured by chain came out with no key at all above twelve chains.** The chain legend
  had a hard cap: more than twelve chains and `defaultLegendItems` returned nothing, so no key was
  drawn on screen, in the publication PNG, in the SVG or in a built figure's panels — a
  chain-coloured figure of the M13 virion tip, which has fifteen chains, printed fifteen colours and
  no way to tell which subunit was which. The cap was a width guard from before 2.42.0, when a
  legend that did not fit simply ran off the panel; since 2.42.0 it wraps onto extra rows inside the
  width it is given and truncates a label only as a last resort, so the guard was guarding against
  something that no longer happens. The key is now drawn for any number of chains: the M13 tip's
  fifteen fit one row of a 178 mm panel and wrap onto two at 85 mm, every chain named, nothing
  truncated.
- The same cap, and the same fix, for **entity** colouring: an assembly with more than twelve
  distinct sequences also lost its key. Twenty-two entities now draw nineteen names and `+3 more`
  instead of nothing.
- A list genuinely too long to print is abbreviated rather than dropped. Measured in the tightest
  place a key is drawn — a cell of a three-column 178 mm figure, 700 × 466 px at 300 dpi — a chain
  key takes two rows at fifteen chains (18 % of the cell height), three from eighteen to twenty-six
  (27 %) and four at thirty (36 %), which is a block over the model rather than a band under it.
  Past twenty entries the key therefore names the first nineteen and ends with an explicit
  `+N more`, and the **figure legend text** names every chain in full (`coloured by chain (26
  chains: A, B, …)`), with a methods sentence saying how many the key names and how many it counts.
  What no longer happens, at any chain count, is a coloured figure with no key and no explanation.

## 2.44.0

### Fixed

- **Labels were placed for the screen and printed at a different size, so a figure could still go out
  with one label on top of another.** 2.43.0 separates overlapping labels by measuring their boxes in
  the live view — and a figure is not the live view enlarged. A print export draws label text at the
  plan's text scale (2.78× at 178 mm, 300 dpi and 8 pt) while the panel's *geometry* is only about
  1.11× the stage, so on paper a label is roughly two and a half times larger relative to the
  structure than it is on screen: the *Make site figure* overview panel came out with the wild type's
  `Thr15` covering 35 px of the mutant's 67 px-tall box, after a press that had just cleared them.
  Worse, a label's offset is one model-space vector shared by every panel, so the nudge that separates
  the overview's labels is the wrong size for the close-up beside it. Placement is now resolved **per
  panel, at render time**, in that panel's own projection and at the text size that panel prints at,
  and handed to the drawing pass as a position per label. The exported PNG and the exported SVG run
  the same resolver on the same panel, so a figure's two files place every label on the same pixel.
  Nothing on screen moves: `labelRecords` is not touched by an export, a label you placed by hand is
  left alone in a panel exactly as it is on screen, and a panel whose viewer cannot be projected draws
  what the screen has rather than guessing. Every panel of a multi-panel figure resolves
  independently, which is the point — the overview and the close-up need different answers.
- A label can no longer be pushed out of the panel it belongs to. Six of its own heights is most of a
  figure cell once the text is print size, and a label shoved past the edge is one the reader never
  sees — or, in the SVG, one sitting over the next panel. In a panel the travel now also stops at the
  frame; on screen, which scrolls and turns, the rule is unchanged.

### Known limits

- A site with a dozen positions compared at it is twenty-two boxes of print-size text in a cell that
  holds six, and no placement untangles that. A panel therefore takes the resolved placement only when
  it measurably covers less of itself than what would otherwise have been printed, so a pile this
  crowded is never made worse than it was — but it is still a pile. Compare fewer positions per panel,
  or give the figure more panels.

## 2.43.0

### Fixed

- **Labels made at one site no longer land on top of each other.** *Compare this position* writes one
  label per model at the same residue, and superposed models hold those atoms within a few ångström of
  each other, so at anything but a close-up framing the two boxes covered the same pixels: the wild
  type's `Ala15` sat on the mutant's `Gly15` with only a sliver of the second showing. The figure could
  be repaired by dragging the labels apart, but a single press should not produce a figure that needs
  repairing — and *Compare these positions* over a binding site makes dozens of the same pile at once.
  Overlaps are now resolved automatically. Each label's box is measured the way the drag hit-test
  measures it — the figure font, the label's own size, the residue's projected position — and boxes that
  cover each other are nudged apart down the screen, the reference model's label keeping its place and
  the others stacking under it. The nudge is written to the same `offset` a drag writes, so it stays
  editable, goes back with **Reset** in the label's row, travels in scenes, sessions and share links, and
  is undone with the press that made it; past 0.75 Å it grows the leader line that says which label
  belongs to which residue. A label you have placed yourself is never moved, only avoided. The pass runs
  at the end of *Compare this position* and *Compare these positions*, and again inside *Make site
  figure* once the close-up camera is set, because the framing decides which labels collide. It is
  bounded: at most six passes, and no label travels more than six of its own heights, so one can never
  end up off the structure it names.

### Added

- **Separate labels**, next to *Clear labels* in Annotate, runs the same pass over every label on
  screen at the current framing and says what it did — `3 labels moved apart`, or `Labels already clear
  of each other`. It is disabled when there are no labels, and if the view cannot be projected yet it
  says so rather than moving anything on a guess.

### Known limits

- The separation is measured against the framing it runs at, and a label's offset is one model-space
  vector shared by every panel of a figure. A figure whose panels differ widely in zoom cannot have all
  of them cleared by one set of offsets. Print exports compound this: at 300 dpi and 8 pt the figure
  draws label text about 2.8× larger relative to the model than the screen does, so a pair that clears
  on screen can still touch on paper. Separating a site of ten or more positions helps a great deal but
  does not always finish the job — the cap stops before a crowded stack is fully unpicked.

## 2.42.0

### Fixed

- **A legend wider than its panel is no longer cut off in silence.** The colour legend was laid out as
  one row however long it was; when it would not fit, the only remedy was shrinking it, and that stopped
  at 55 % of the figure's text size. Past that point the row was simply drawn at its full width and
  whatever hung over the panel's right edge was lost — the three-panel *Make site figure* output at
  178 mm was the plain case, its six-band **Cα deviation** legend ending in a grey swatch flush with the
  edge and the word *unmatched* nowhere on the page. Nothing warned anyone; the figure just went out
  wrong. The legend now wraps: when the entries do not fit one row in the width the panel gives it, they
  run onto as many rows as they need, the box growing taller and never wider than the panel. Shrinking
  is still tried first, so a legend that fits today is drawn exactly as it was. An entry too long even
  for a row of its own has its label truncated with an ellipsis rather than clipped mid-glyph, and the
  wrapped box is kept inside the panel rather than climbing off the top of a small figure. Canvas and
  SVG share one layout, so the PNG and the SVG of a figure wrap and truncate the same way, and the
  wrapped height is reported back to the furniture layout, which goes on placing the legend and lifting
  the scale bar clear of it. The side (left/right) legends stack as before, their labels now trimmed to
  the width they are given instead of spilling over the structure.

## 2.41.0

- **A third site-figure panel: what moved.** *Make site figure* answered where the site is and which
  residue each model has there; with the models superposed it now also answers how far each part of it
  travelled. A **Deviation** panel follows the close-up, framed on exactly the same thing, every model
  drawn solid — fading the models whose movement is being measured would hide the measurement — and
  coloured by Cα deviation from the reference after superposition: blue under 1 Å through green, yellow
  and orange to red at 8 Å and over, residues the alignment did not pair grey. Its legend is that band
  scale and its caption names the reference, so the panel reads on its own in a paper.
- **On by default, one switch away.** **Deviation panel** sits beside *Make site figure* in Annotate and
  is remembered between sessions. With it on the figure is three panels in three columns; with it off,
  or with no superposition, it is the same two panels in two columns as before — pressing it unaligned
  is not an error, the line simply reads *align the models to add the deviation panel*. The figure
  legend and the methods text gain a sentence defining the bands whenever the panel is in the figure,
  the viewer's own colour mode is put back after the press along with the camera and the emphasis, and
  the whole press is still a single ⌘Z.

## 2.40.0

- **Figure templates.** Every figure of a paper has to match the others, so the whole presentation of a
  figure can now be saved under a name and applied again — in this session or a month later. Under the
  figure builder in Publish: type a name, press **Save template**, and the panel columns, captions,
  panel letters, per-panel legends and architecture row, the output mode with its width, aspect,
  resolution and text size (and the pixel-mode size and scale), the figure format, the legend switch,
  the legend position and the scale bar are all stored together in this browser. Pick the template and
  press **Apply** and every one of those controls goes back to it, with a line saying what changed at a
  glance — `Template "Main figures" applied · 2 columns · 178 mm at 300 dpi`. **Delete** forgets one.
- **A template holds presentation, never data.** Not the ticked views, the models, the camera, the
  colours or any file name — so a template saved for last year's project is safe to apply to this one:
  it changes how the figure is drawn, never what is in it. Up to 20 templates are kept, sorted by name;
  saving a name that already exists replaces it and says so. Private windows that refuse localStorage
  cost the library, not the page.
- **The current settings travel with the scene.** Scene JSON, session files and share links carry them
  under `figureTemplate`, and restoring one puts the figure's presentation back with the structures.

## 2.39.0

- **Compare a whole set of positions at once.** A binding site or an interface is several residues, so
  Annotate takes the set: type it into **Positions** — `A:20-30, A:45`, or plain numbers and ranges for
  the chain of the selected residue (or the only chain the models have) — and press **Compare these
  positions**. Every position in the list is compared the way one position always was: the side chain
  drawn in every shown model, a label there naming that model's own residue, one undo step for the whole
  press, and one line saying what happened — `6 positions compared · 2 skipped (found in fewer than two of the shown models)`. A
  position that only one shown model carries is skipped and counted rather than guessed at. Up to 40
  positions per set.
- **The effect table covers every compared site.** The neighbourhood table now opens with one row per
  compared site, in the order they were given, followed by the *union* of their neighbourhoods — every
  residue with a heavy atom within the cutoff of any site, each counted once, and never a site counted
  as somebody else's neighbour. Its caption says how many sites and how many neighbours; the summary
  adds the number of sites and, with several, reports the site movement as the mean across them. The
  readout becomes one line for the set — `4 positions compared · A:20, A:21, A:24, A:45 · sites moved
  3.10 Å on average in model_3 · 18 neighbours within 5 Å moved 2.40 Å` — and the figure legend and
  methods text name the whole set and define the neighbourhood as the union.
- **Make site figure follows the set.** With several positions compared the close-up frames all of them
  and their shared neighbourhood, the panel is named **Sites** with the set readout as its caption, and
  the overview reads *Superposed models, 4 sites marked*. With one position compared nothing changes.

## 2.38.1

- **Fixed:** the site close-up frames the site with its neighbourhood (every residue within the effect
  cutoff), not the lone residue, so a compared position in a large assembly keeps its context.

## 2.38.0

- **Make site figure.** The figure a mutation study ends up drawing is always the same two panels, so
  the viewer now draws them. With a position compared, **Make site figure** in Annotate saves
  **Overview** — every shown model solid, the whole superposition in frame, the site marked — and
  **Site A:15** — the camera on the compared residue in the reference model, backed off a little so the
  neighbours show, the side chains drawn, each model's own residue labelled, and the reference (the wild
  type) solid against every other shown model faded. Both are saved views, captioned (the close-up takes
  the comparison readout, `A:15 · model_a Ala → model_mutant Gly · differs`, as its caption), ticked as
  the only two panels of the figure builder in two columns with letters, captions and per-panel legends
  on, and the Publish tab opens at the figure builder ready for **Download figure PNG** or **SVG**. The
  press needs a compared position and at least two shown models; it switches colouring to one colour per
  model and turns the side chains on; it leaves the screen as it found it, solid, not faded; and the
  whole thing is one undo step. With several positions compared it builds the figure for the first.
- **Saved views now record which models are faded**, so a panel built with one model emphasised renders
  that way in the figure and in the report, and **undo covers saved views** — the two panels of a site
  figure, a tick in the figure builder, a reordered panel, and saving or removing a view.

## 2.37.0

- **Fixed: a rejected positional re-pairing left the model in the rejected superposition.** With *Match identical
  chains by position* on, the second pass re-fitted the model to test the new pairing and, when that pairing was worse
  and discarded, the coordinates, deviations and reference samples from the discarded fit stayed applied while the
  table reported the first fit. The re-pairing is now evaluated without moving anything and applied only when it wins.
  Found by the subagent building this release.
- **The effect of a mutation.** Superpose a wild-type and a mutant run with *Align visible*, then press
  **Compare this position** on the mutated residue: besides the side chains and the per-model labels, the
  viewer now measures what the substitution did to the structure around it. A **neighbourhood table** under
  the controls lists the site and every residue of the reference model with any heavy atom within the
  cutoff (**Neighbourhood (Å)**, 3–12, default 5) of it, one column per other shown model giving that
  residue's Cα deviation from the reference after the superposition, sorted with the site first and then by
  how far each neighbour moved, with a *Neighbourhood mean* row at the bottom. The readout gains the summary
  — `site moved 0.42 Å in model_mutant · 7 neighbours within 5 Å moved 0.31 Å on average` — and so do the
  figure legend and the methods text, which state the neighbourhood rule and that the deviations are
  distances between paired Cα atoms after the fit. **Highlight neighbourhood** turns the neighbours into an
  ordinary highlight selection on the reference model (one record per chain, orange, undoable), and
  **Download effect CSV** writes `chain,resi,resn,role` plus one deviation column per model. The cutoff is
  remembered between sessions and travels in scenes and share links.
- **Positions are matched by the alignment pairing when the models are superposed**, and by chain and residue
  number otherwise. Compare this position now looks the selected residue up in the reference model and finds
  each other model's corresponding residue through the Cα pairing that *Align visible* actually fitted on —
  including any fit region and positional chain re-matching — so a construct that numbers the same residue
  differently is compared correctly, and the labels and the readout name the number each model really carries
  (`Ala15` against `Gly17`). Without an alignment the old rule stands, and the readout says
  `Align visible first to measure what moved`.

## 2.36.0

- **Compare this position across models.** A mutation study loads the same protein twice — one run of
  the wild type, one of the point mutant. Select the residue and press **Compare this position**
  (Annotate, under the residue label controls): every shown model gets the side chain drawn at that
  position as sticks on top of the cartoon, a label naming *that model's* residue there (`Ala15`,
  `Gly15`) in the model's colour, and a one-line readout that either says the models agree
  (`A:15 · Ala in all 3 models`) or names the difference (`A:15 · model_wt Arg → model_mut His ·
  differs`). The sticks are part of the style, so the main view, every panel and every export —
  PNG, TIFF, PDF, SVG, the composite and built figures — show the same thing, and the labels are
  ordinary residue labels: draggable, recolourable, undoable, and carried by scenes, sessions and
  share links. *Side chains at compared positions* turns the sticks off without losing the labels,
  *Clear compared positions* removes only what the comparison placed, and the generated figure
  legend and methods text state the position and what each model has there.
  **Positions are matched by chain and residue number, not by sequence alignment**: two runs of the
  same sequence line up, but an insertion or deletion between the runs shifts the numbering and the
  comparison follows the numbers, so check the alignment before trusting a comparison across
  models of different lengths. The methods text says so as well.

## 2.35.0

- **More figure formats.** *Publish → Figure format* saves the same figure as **PNG** or **TIFF** with the resolution
  written into the file, as a **PDF** whose page is exactly the physical size chosen (85 mm at 300 dpi becomes a
  240.96 pt page, the image deflated losslessly where the browser can, JPEG otherwise), or as **JPEG** or **WebP** for
  slides and email. One button, labelled with the format. *Download figure SVG* is unchanged and remains the vector
  option with editable text. The publication checklist warns when a lossy format is selected and offers PNG in one
  click; when a browser cannot encode WebP the file is saved as PNG and the status line says so. The separate
  "Download publication TIFF" button is now the TIFF entry in the format list.

## 2.34.0

- **RMSF profile.** After *Align visible*, **RMSF profile SVG** and **PNG** in Compare plot the per-residue Cα spread
  across the aligned models — one panel per chain, the agreement bands (<0.5, 0.5–1, 1–2, 2–4, ≥4 Å) as stripes behind
  the trace, residue ticks, the same layout as the pLDDT profile — as editable vector graphics or as a PNG at the output
  width and resolution. The plot is also a panel of the composite figure, so an ensemble figure can carry the overlay,
  the matrix and the per-residue agreement together.

## 2.33.0

- **The medoid, and one click to use it.** The pairwise RMSD table gained a **Mean** column and marks with ★ the medoid:
  the model with the lowest mean RMSD to all the others, the one an ensemble figure should show. **Use medoid as
  reference** makes it the alignment reference, superposes every shown model onto it and draws it solid with the rest
  faded, in one press; the methods text names it. On a run whose top-ranked model is the odd one out, this is the
  difference between showing the outlier and showing the consensus.

## 2.32.0

- **Pairwise RMSD matrix.** *Compare → Pairwise RMSD → Compute matrix* superposes every shown model onto every other
  with the rules set above — residue mapping, fit region, positional chain matching — without moving anything on
  screen, and tabulates the Cα RMSDs with a heat tint; hovering a cell gives the pair count and the chain mapping. The
  matrix downloads as CSV (values, pair counts and the settings), as a heat-map PNG at the output resolution and as SVG
  with the values in the cells and a colour bar, and it is a panel of the composite figure. The methods text gains a
  sentence with the range. Up to twelve shown models.
- **The build refuses duplicate function names.** All source parts share one scope, so a second declaration of the
  same name silently replaces the first everywhere; that had happened twice. `scripts/build.mjs` now fails, in the
  build and in the CI drift check, when two parts declare the same top-level function.

## 2.31.1

- **Fixed: the Model legend showed full colours for faded models.** With one model emphasised, the others are drawn as
  pale tints but their legend swatches kept the full colour. The swatch is now the tint that is on the page, and the
  on-screen entry says "faded".

## 2.31.0

- **Emphasise one model in a superposition.** Each row of the Models list gained a fade switch and an **Emphasise**
  button: the model you emphasise is drawn solid while every other shown model fades towards the paper and is drawn as
  a thin ribbon, which is what an overlay of five predictions needs to be readable. Pressing Emphasise on a model that
  is already alone puts them all back. Faded models dim in the sequence strip too, and the state travels with scenes,
  sessions, share links and the shared report.

## 2.30.0

- **Match identical chains by position.** In an assembly of identical subunits every chain pairs equally well by
  sequence, so the pairing is arbitrary: a model that places the same subunit somewhere else is compared against the
  wrong copy and its RMSD means nothing. The new switch in Compare does a first fit, re-pairs chains of identical
  sequence by the distance between their centroids — nearest first, each chain used once — and fits again, keeping the
  result only when it brings the models closer. The chain mapping it chose is printed with every result and in the CSV.
  It is off by default, so existing numbers and the cross-validation are unchanged, and the matching is greedy rather
  than optimal, which is why the mapping is always shown.

## 2.29.1

- **The Model legend names the models again.** Overlaying the five models of one AlphaFold run gave a legend of five
  identical truncations, because every file starts with the same long stem. What all the names share is now dropped at
  a word boundary — `fold_m13_virion_round_tip_model_0.cif` and its siblings read as `model_0` … `model_4` — while
  names that would become too short, or that would collide, are clipped in full as before. The long name stays in the
  on-screen legend's tooltip text, and *Edit labels* still overrides everything.

## 2.29.0

- **Superpose on part of the structure.** *Compare → Fit on* takes **All matched residues** (as before), **a chain or
  residue range** (`A`, `A:20-140`, `20-140`), or **the selected residues**. The rotation is computed from that region
  alone, and the results table, the CSV and the methods text now carry the RMSD over the fitted region beside the RMSD
  over every matched Cα — the pair of numbers that shows a hinge or a shifted domain ("0.4 Å over the core, 6.8 Å
  overall"). Colouring by Cα deviation then paints exactly what moved. If too few residues of the region match, the fit
  falls back to all pairs and says so in the table. The choice is a scene setting and a saved preference, and fitting on
  all residues is byte-for-byte what earlier versions did, so the cross-validated numbers are unchanged.

## 2.28.1

- **Fixed: boxed labels printed dark boxes on a white figure.** A boxed label took its background from the
  interface's card colour, so with the dark interface and a white figure background every label came out as a black
  box — while the SVG export drew the same labels on white. The box now takes the figure's background colour whenever
  one is chosen, and the interface's only when the background is transparent, so the view, the PNG and the SVG agree.

## 2.28.0

- **Labels can be dragged.** Pick up any label in the 3D view with the mouse — a residue label, a callout, a
  measurement value, a corner title — and put it where the figure needs it. A residue label keeps a thin leader line
  back to its residue once it has moved, in the label's colour, drawn on screen, in every PNG and SVG export, in the
  composite and built figures and in the shared report. The move is stored as a model-space offset, so it holds its
  place against the structure as the camera turns, travels with scenes, sessions and share links, and is undone with
  ⌘Z; *Reset* in the label's row puts it back on its residue. The pointer shows a grab cursor and the readout says
  which label it would move, and the drag never moves the camera. Touch is untouched: a finger drag still rotates.
- **Legend position.** *Publish → Legend position* puts the colour legend in any corner of the figure, or stacks it as
  a column down the left or right side. It applies to every PNG, TIFF and SVG export, to each panel of a built figure,
  and travels with the scene; the scale bar is lifted clear wherever the two would meet.

## 2.27.1

- **Architecture bar: one name per domain, no piled-up numbers.** A domain that the PAE segmentation splits into several
  runs is named once, on its widest run (the other runs keep the colour); boundary residue numbers that would overlap a
  number already placed are dropped, the chain ends always stay. Seen on PARP1, where residues 531–691 alternate between
  two PAE domains.

## 2.27.0

- **Label domains.** *Annotate → Domains → Label domains* (and *Label domains* beside the PAE domains in Confidence)
  writes each domain's name on the structure: one residue label at the Cα nearest the domain's centroid, in the domain
  colour, using the legend's names (so a domain renamed under Figure labels is labelled with that name). They are
  ordinary labels — editable in the label list, exported in PNG and SVG, carried by scenes and the report, undone with
  ⌘Z — and *Clear domain labels* removes only them. Which definition is used follows the colour scheme: PAE domains
  when colouring by them, otherwise annotated domains, otherwise PAE domains if found.
- **Domain architecture bar.** *Download architecture PNG/SVG* draws the linear domain diagram: one row per chain, the
  sequence as a line from its first to its last residue, a coloured box per contiguous domain run with the name inside
  (or above when it does not fit), residue numbers at the chain ends and at every domain boundary, at the output width
  and resolution. The same bar is a panel of the composite figure and, with *Domain architecture row under the panels*
  ticked, spans the bottom of a figure-builder figure so the structure panels and the architecture read as one figure.

## 2.26.1

- **Legend and scale bar no longer collide on narrow exports.** The legend is shrunk (never below 55 %) when it would
  not fit the export's width, and the scale bar is lifted above it when the two would still overlap — on every PNG and
  SVG export, single or multi-panel. Builder captions wrap onto a second line instead of being cut, and the caption strip
  is as tall as the longest caption in the figure needs.
- **Fixed: the figure builder's include switches were invisible.** The theme only draws a checkbox inside a
  `.form-check` label; the builder rendered bare inputs, which worked but could not be seen. They are wrapped now.

## 2.26.0

- **Figure builder.** Saved views are now the panels of a figure. Under *Publish → Figure builder* each saved view has
  an include switch, a panel letter, an editable caption and move up/down buttons; choose the columns (auto, 1–4), the
  caption style and whether each panel carries its legend and scale bar, and download the figure as PNG (dpi written
  into the file) or SVG (vector captions, labels, legends and scale bars). Every panel is rendered from its own camera,
  colour scheme and model selection at the same text size, and the cells are sized so the whole figure is the width
  chosen under *Output* — a 178 mm figure is 178 mm with two panels or six. The builder options are part of the scene,
  and which views are included travels with the saved views. It replaces the fixed-size contact sheet.
- **Fixed: the all-views ZIP drew the wrong legend.** Each view's legend and scale bar were drawn after the on-screen
  state had been restored, so every file carried the legend of the view on screen rather than its own. The view is now
  applied first.
- **Exports no longer eat WebGL contexts.** Every export job used to lose and recreate the off-screen render
  context, and applying a saved view for an off-screen render recreated the synchronized panel viewers; a session
  with many exports then hit the browser's context limit (WebKit drops the oldest live context at sixteen, and a lost
  context still counts until it is collected), which could kill the main view. One export context now lives for the
  whole session, emptied and shrunk between jobs, and off-screen renders apply everything but the panels.

## 2.25.0

- **Editable figure labels.** *Edit labels* on the colour legend (or *Publish → Edit figure labels*) opens a table of
  the current legend's title and entries with a text field beside each: rename "D1" to "N-lobe", an entity's Greek
  letter to the protein's name, a chain letter to its subunit. The names apply on screen, on every PNG, TIFF and SVG
  export, in the composite and comparison figures and in the generated figure legend text ("legend: Lobes — N-lobe,
  D2"); renamed entries keep their residue ranges, and the data are untouched. Labels belong to the colour scheme and
  are part of the scene, so scenes, sessions and share links carry them; *Reset labels* clears them for that scheme.
  The SVG export already wrote the legend as text, so it stays editable in Illustrator or Inkscape as well.

## 2.24.1

- **Fixed: the Confidence tab collapsed inside the side panel.** In the workspace layout the tab kept its
  two-column arrangement (controls beside the PAE map), so with a large PAE matrix the map took the whole
  420 px panel and the MSA controls, the confidence exports and the *Henikoff weights* switch were squeezed to
  zero width underneath it. The panel now stacks the controls above the map, the map never exceeds the panel
  width, and a regression step checks the controls keep their width and do not overlap the map.
- **Suite hardening for headed engines.** After the generated-report group the suite brings the viewer tab back
  to the front (in headed Firefox under Xvfb the report tab stayed in front and every later click timed out);
  a download promise left behind by a timed-out click is logged against its step instead of aborting Node;
  the report-strip hover step reports what sat under the pointer when it fails.

## 2.24.0

- **Henikoff-weighted MSA conservation.** *Colour by MSA → Conservation* now applies the position-based
  sequence weights of Henikoff & Henikoff (1994) before the column entropy, so a cluster of near-identical
  homologues no longer counts as many independent observations. A *Henikoff weights* switch (on by default)
  gives the plain column entropy instead; the dataset name, the legend, the CSV, the report and the methods
  text all say which was used. Both versions are cross-validated against an independent Python implementation
  on the three AlphaFold 3 runs (weighted and unweighted differ by up to 0.32 at some columns of the phiX174
  alignments, so the choice is not cosmetic).
- **Heuristics say so in the interface.** PAE domains are labelled a heuristic segmentation in the panel state,
  the hint and the figure legend ("PAE domains (heuristic)"); the ligand-site state says its PAE column is a
  summary mean that has not been validated against a reference.
- **Suite retries a step once after a Playwright timeout** (never after an assertion failure) and logs the retry
  loudly, so a slow CI runner does not fail a green build while a real regression still does.
- **CI fixes.** Firefox runs headed under Xvfb on the Linux runner because headless Firefox cannot create a
  WebGL context there; the report-strip hover test polls for the readout instead of assuming the strip is
  drawn within 300 ms.

## 2.23.0

Built to be maintained.

### Added

- **Continuous integration.** `.github/workflows/tests.yml` runs the regression suite in Chromium,
  Firefox and WebKit on every push and pull request, checks that `index.html` is built from `src/`
  without drift, and compiles the validation scripts.
- **A source tree.** `index.html` is now generated from `src/` (one file per section of the
  application) by `node scripts/build.mjs`, byte for byte; the shipped artefact is still one HTML
  file. Edits belong in `src/`.
- **A real fixture.** The suite loads a committed AlphaFold Database entry (human haemoglobin α,
  P69905, CC-BY-4.0) from disk and through the fetch path, and checks its PAE, domains, extent and
  colouring.
- **Buried surface area is cross-validated** against Biopython's Shrake–Rupley on the three real
  runs (18 new comparisons; 123 in total). Ligand-site PAE remains unvalidated for want of a
  ligand-bearing run; VALIDATION.md states the reference to compute.

### Fixed

- Files downloaded from AlphaFold DB (`AF-…-model_v6.cif` with `…-predicted_aligned_error_v6.json`)
  now pair up when dropped in; before, only fetching by accession attached the PAE.

## 2.22.1

### Changed

- **The tool panel sits on the left** of the 3D view in the workspace layout, the way most
  molecular viewers place their menus; the arrows button in the header swaps the two sides, and
  the choice is remembered. The divider drags in the natural direction on either side.

## 2.22.0

The report shows what you saw.

### Added

- **Report parity.** The shared HTML report now carries the silhouette outline and depth cueing,
  draws faded chains the same way, and shows the interface contact map beside the PAE heatmap
  when one was computed for a model in the report, with the same rows-against-columns layout,
  closer pairs darker, and the pair count and cutoff spelled out. Switching the report's
  background recolours the outline and the fade to match.

## 2.21.1

### Added

- **Download data CSV** (Annotate → Per-residue data): the loaded dataset — a pasted table, a CSV,
  or the MSA statistics — as `chain,resi,resn,value` with the dataset name in the header, so the
  conservation or coverage behind a figure can be tabulated in the supplement.

## 2.21.0

What the alignment knew.

### Added

- **Colour by MSA** (Confidence tab). AlphaFold 3 archives carry the unpaired multiple sequence
  alignment per entity as `.a3m`; the viewer now reads it and colours every chain whose sequence
  matches the query by **conservation** (1 − H/log₂20, H the Shannon entropy of the column),
  **identity to the query**, or **coverage** (sequences per column). The result is a per-residue
  dataset, so the viridis legend, the sequence strip, exports, the report and the methods text all
  follow, and the CSV of values downloads from the Annotate tab. An `.a3m` can also be added on
  its own for models from any source.

### Validated

- The three statistics are compared column by column with an independent Python implementation on
  the seven alignments of the three real runs (21 new comparisons; 105 in total). See VALIDATION.md.

## 2.20.0

The whole figure, not just the picture.

### Added

- **Composite figure** (Publish tab). One lettered figure at the chosen print size: the 3D view
  first, then the panels a paper puts beside it — the PAE heatmap, the per-residue pLDDT profile
  and the interface contact map — each rendered fresh at output resolution, with captions under
  every panel and the resolution written into the PNG. Tick the panels you want; panels that are
  not available for the current model (no PAE, no scores, no computed contacts) are greyed out.
  One to three columns.

## 2.19.0

A reviewer's eye before you export.

### Added

- **Publication checklist** (Publish tab). Reads the current settings and lists what a journal
  or a reviewer would flag: no physical size on a pixel export, resolution below 300 dpi, text
  under 7 pt, chain or domain colours that are not colour-blind safe, a legend switched off, a
  scale bar in perspective projection, several models shown without superposition, a hidden
  pLDDT cut, a non-white background, many chains without an outline, no figure title. Warnings
  carry one-click fixes; the badge reads *ready* when none remain. The list refreshes as you
  change settings.

## 2.18.1

### Validated

- The interface contact map is now part of the Biopython cross-validation: on the three real
  runs, the residue-pair sets, the interface residue counts and every closest-atom distance
  agree with NeighborSearch to within 5 × 10⁻⁵ Å (12 new comparisons; 84 in total). See
  VALIDATION.md.

## 2.18.0

The interface, as a map.

### Added

- **Interface contact map** (Compare tab). Pick two chains of the current model, a cutoff and
  whether any heavy atom or only Cα counts; the map shows every residue pair within the cutoff,
  closer pairs darker, with the first chain down the side and the second along the top. Hover
  reads the pair and distance; a click selects both residues and zooms to them. *Highlight
  interface* colours every interface residue of both chains in the 3D view. Download the map as
  a 300 dpi PNG with axes, title and distance scale, or the pairs as CSV with the closest-atom
  distance. The methods text states the rule and the counts. Same distance definition as the
  proximity tool, which is cross-validated in VALIDATION.md.
- **Label style** (Annotate). *Boxed* or *plain text* for every residue label, measurement and
  callout; saved with scenes and preferences, and carried into the shared report.

## 2.17.0

Figures that read in print.

### Added

- **Outline and depth cueing.** Appearance → *Outline* draws a thin or bold silhouette line
  around every element, the ink-drawing look that keeps overlapping chains legible at column
  width; *Depth cueing* fades distant parts. Both apply to the main view, every synchronized
  panel and every export, and are saved with scenes and sessions.
- **Fade a chain.** The composition table gains a *Faded* switch per chain: the chain keeps
  its colour scheme but is blended most of the way into the background, spotlighting the
  others. Carried into panels, exports and the sequence strip; saved with scenes.
- **Journal presets.** Publish → *Journal preset* sets the printed width, resolution, text
  size and font from the figure guides of Nature, Science, Cell Press, PNAS, PLOS and eLife.
  Check the current guide before submitting; the presets are a starting point.
- **One panel per model.** Publish → *Download one panel per model* renders every shown
  model (or every model of the current run) from the same camera into one lettered figure at
  the chosen print size, with the resolution written into the file.

## 2.16.0

See the model while you work.

### Added

- **Workspace layout.** On screens 1100 px and wider the 3D view, status line and sequence
  strip stay pinned in the left column while the six tool tabs live in a scrolling panel on
  the right, so every change is visible as it is made. The stage grows to fill the window
  height. A header button switches to the stacked layout and back; the choice is remembered.
  Drag the divider to resize the panel (double-click or Enter to reset); tables inside the
  panel scroll sideways when it is narrow. Narrower screens keep the stacked layout.

## 2.15.0

Save your progress as a file and pick it up anywhere.

### Added

- **Session files.** *Publish → Save session file* writes one ZIP holding the models themselves,
  their confidence data (every PAE matrix, as compact binary), the alignment, labels, selections,
  measurements, annotations, named domains, per-residue data, saved views, provenance and settings.
  *Open session file*, or dropping the ZIP on the page, restores all of it on any computer with no
  other files. This complements the browser autosave (same machine, size-capped) and scene JSON (light,
  but expects the original files).

## 2.14.0

The numbers are checked, the big runs fit, and the methods write themselves.

### Added

- **Cross-validation.** Every quantity the viewer reports — mean Cα pLDDT, Kabsch RMSD, per-residue
  Cα RMSF, radius of gyration, Cα extent and residue contacts — is now compared against an independent
  implementation (Biopython and numpy) on three real AlphaFold 3 runs: an M13 virion tip (15 chains),
  an MS2 maturation-protein–coat complex and a phiX174 F–G complex. All 72 comparisons agree to
  within 5 × 10⁻⁵ Å (the reference's rounding). `tests/reference.py` and `tests/validate.mjs` rerun
  the check on any run; `VALIDATION.md` records the results.
- **Methods text.** *Publish → Write methods text* drafts a Methods paragraph that states exactly how
  the numbers on screen were computed — superposition and pairing rule, RMSD without outlier
  rejection, RMSF definition, the PAE-domain heuristic and its cutoff, contact and ligand-site
  cutoffs, extent and radius of gyration, colour scales, hidden residues and export settings — with
  the software versions. Like the figure legend, it is a draft in the tool's words.
- **A second CDN.** If cdnjs is blocked or down, the three libraries load from jsDelivr under the
  same integrity hashes; the two hosts serve byte-identical files for these versions.

### Changed

- **Large AlphaFold 3 archives.** A `full_data` confidence file carries two N×N matrices, and the
  viewer only needs one. The file is now scanned byte by byte: the predicted aligned error is copied
  straight into compact Float32 rows, the unused contact-probability matrix is skipped, and
  `JSON.parse` only ever sees the small remainder. On a five-model, 4 410-token M13 sub-complex
  (175 MB of confidence JSON per model) the JavaScript heap after import fell from 2.2 GB to
  0.16 GB, with the matrices themselves held in about 78 MB of typed arrays per model; RMSD,
  domain and PAE values are unchanged. Matrices above 1 500 tokens are left out of the session
  autosave to keep it fast; reopen the archive to get them back.
- **Exact extent.** The Cα extent is the exact maximum Cα–Cα distance for assemblies up to 6 000
  residues. The previous two-pass estimate under-read it by up to 5 % on real assemblies; it remains
  as an explicit lower bound (shown as ≥) above that size.

### Fixed

- The README had a duplicated *Development* heading.

## 2.13.0

Assemblies read as assemblies.

### Added

- **Colour by entity.** Chains with identical sequences share one colour and the legend reads like a
  stoichiometry — α ×60 (A, B, …) 426 aa — so a capsid or a filament shows its distinct proteins
  rather than sixty colours. The composition table adds the same stoichiometry line plus the Cα extent
  and radius of gyration in nanometres.
- **Sequence motif selection.** *Annotate → Selections → Sequence motif* takes a regular expression
  over one-letter codes (`N[^P][ST]` for N-glycosylation sequons, `RGD`, `C.{2,4}C`) and highlights
  every match in every chain of the current model, listing the hits.

## 2.12.0

Where the models of a run disagree, and whether a ligand pose deserves trust.

### Added

- **Model agreement.** After *Align visible*, a new colour scheme paints each residue by the
  root-mean-square fluctuation of its Cα across the aligned models (under 0.5 Å blue, 0.5–1 green,
  1–2 yellow, 2–4 orange, 4 Å and above red; residues present in one model only grey). The legend,
  strip, panels and exports follow, and *Compare → Download RMSF CSV* writes the per-residue values.
- **Ligand sites.** *Confidence → Ligand sites* lists every ligand and ion of the current model with
  its contact residues at a chosen cutoff, the site's mean pLDDT and — when the PAE matrix carries
  AlphaFold 3 ligand tokens — the mean predicted aligned error between ligand and site, with a
  Highlight per site and a CSV.
- **Reports** offer the per-residue data colour scheme with its gradient legend.

## 2.11.0

Your data on the structure, and your work kept. Scenes from 2.2 onward still load; scene manifests
gain an optional `residueData` block.

### Added

- **Per-residue data.** *Annotate → Per-residue data* takes a CSV or TSV (file or pasted) with a
  residue column, a numeric value column and an optional chain column — conservation, deep
  mutational scanning scores, ΔΔG, coverage — and a new colour scheme paints the values with a
  viridis, diverging (centred on zero) or white–red scale. The legend states the range, the strip
  follows, residues without a value are grey, and the dataset applies to this model, every model
  from the same source, or every model. A CSV dropped with the models that is not an AlphaFold ranking
  file is read the same way. Datasets travel in scene JSON and share links.
- **Nearby residues.** *Annotate → Selections → Near* highlights every residue of the current model
  with a heavy atom within a chosen distance of the ligands and ions, of a chain, or of the residue
  you clicked, and copies the residue list for a methods section.
- **Session autosave.** The open models, confidence data, annotations, domains, views and settings
  are saved in the browser's IndexedDB a moment after every change (up to 80 MB of coordinates).
  Reopening the page offers to restore them, or to forget the copy. Nothing leaves the browser.
- **All views as a ZIP.** *Publish → Download all views (ZIP)* renders every saved view as a
  publication PNG at the current output settings (print size, dpi, text size, legend, scale bar) and
  packs them with a captions file and the generated figure legend.

## 2.10.0

Publication output and citability. Scenes from 2.2 onward still load.

### Added

- **Print-size export.** *Publish → Output* defaults to a physical width (85 mm single column, 114 mm,
  178 mm double column, or custom), an aspect, a resolution (300 or 600 dpi) and a text size in points.
  Pixel dimensions follow, the estimate line shows them, and every label, callout, measurement, legend
  and caption is scaled so text prints at the chosen point size. Pixel mode (size × scale) remains.
- **Resolution in the file.** Publication PNGs carry a `pHYs` chunk stating the dpi, so journal
  checkers and image editors read the intended print size. A **publication TIFF** (baseline,
  uncompressed RGBA, resolution tags set) is available for journals that require TIFF.
- **Figure font.** Arial/Helvetica by default, Times, or the system font, applied to every label,
  legend, caption and to SVG text.
- **Scale bar.** 10, 20, 50 or 100 Å, measured along the screen's horizontal axis at the model
  centre, shown bottom-right on screen and drawn into PNG, TIFF and SVG exports. Exact in orthographic
  projection.
- **Colour-blind-safe palette.** *Appearance* switches chain and domain colours to Okabe–Ito, with
  chain A staying blue.
- **Citation.** *Help → How to cite* gives the viewer and 3Dmol.js references; the generated figure
  legend ends with a rendering credit and, in print mode, the width, dpi and text size. The repository
  gains `CITATION.cff` and `.zenodo.json` so each GitHub release is archived on Zenodo with a DOI.

### Fixed

- Exported residue labels, callouts and measurements were drawn at their on-screen pixel size, so a
  12-pixel label printed at about 2 pt in a 3600-pixel figure. Overlays now scale with the export.

## 2.9.0

Reading the PAE matrix as structure, and giving reviewers the strip. Scenes from 2.2 onward still load.

### Added

- **PAE domains.** *Confidence → PAE domains* segments the current model into groups of residues that
  the prediction places together: ten-residue segments are merged greedily, lowest mean PAE first,
  while the mean PAE between groups stays below a chosen cutoff (4, 6 or 8 Å). Domains need at least twenty residues, may be
  discontinuous and may span chains; smaller leftovers join the nearest domain or are reported as
  unassigned. The table lists each domain's residue ranges per chain, size and
  mean internal PAE, with a Highlight button per domain, *Highlight all*, and *Colour by domains* — a
  new colour scheme (with legend) in the viewer, the strip, the panels and every export. Token
  mapping follows AlphaFold 3 token ids when present and falls back to Cα order, so ligand tokens are
  skipped. The figure legend describes the scheme and cutoff.
- **Annotated domains.** *Annotate → Domains* names a region — chain (or all chains), residue
  ranges, colour — and chooses how far it applies: this model only, every model from the same source
  (one AlphaFold run), or every loaded model. *Colour by annotated domains* paints them in the viewer,
  the strip, the panels, every export and the report, and the legend lists them by name. Names,
  colours and scope are editable in the list; *Adopt PAE domains* turns the groups found in the
  Confidence tab into named domains. Domains take part in undo, scene JSON and share links.
- **Sequence strip in the report.** Every panel of the shared report carries a strip of its model's
  residues coloured by the panel's colour scheme, one row per chain, hidden chains dimmed. Hovering
  reads chain, residue and pLDDT; clicking zooms that panel to the residue.

## 2.8.0

Working on assemblies and answering by number. Scenes from 2.2 onward still load; scene manifests gain
an optional per-model `hiddenChains` list.

### Added

- **Composition table.** Under the Models list, the current model's chains are listed with residue
  count, residue range, mean pLDDT and a chain colour swatch, plus a **Shown** switch per chain and
  *Show all chains*. Hidden chains disappear from the viewer, every panel, every export and the surface,
  and are dimmed and marked on the sequence strip. A line beneath counts the model's ligands and ions
  (HEM ×4, ZN ×2 …), water excluded. Hidden chains travel in scene JSON, share links and reports.
- **Go to residue.** In the Annotate tab, type `B:45`, `45B` or `45` and press Go (or Enter) to select
  that residue of the current model, fill the label field, zoom to it and mark it on the strip.
- **Copy PNG to clipboard.** Publish renders the publication figure at the chosen size and puts it on
  the clipboard for pasting into a slide or document; browsers that cannot do this are told so.
- **Reports catch up.** The shared report now offers the residue colour themes (charge,
  hydrophobicity, residue type, amino acid, secondary structure) and a **Ligands** control (sticks,
  spheres, hidden); it starts from the ligand setting you had, and honours hidden chains.

### Fixed

- The **Shown** controls in the composition table are drawn as switches; as bare checkboxes the
  design system rendered them as empty squares whether on or off.

## 2.7.0

Reading the sequence, and colouring by what residues are. Scenes from 2.2 onward still load; scene
manifests gain an optional `surface` setting.

### Added

- **Residue colour themes.** Five new colour schemes: **residue charge** (Lys and Arg blue, His light
  blue, Asp, Glu and nucleotides red, others grey), **hydrophobicity** on the Kyte–Doolittle scale
  (hydrophilic blue through white to hydrophobic orange), **residue type** (hydrophobic, aromatic,
  polar, positive, negative, Gly/Pro/Cys, nucleotide), **amino acid** identity in RasMol colours, and
  **secondary structure** (helix, strand, loop). Each has a legend on screen and on exports (the
  twenty-colour amino-acid legend stays on screen only), colours the sequence strip and letters, and
  is spelled out by the figure-legend writer.
- **Molecular surface.** *Appearance → Surface* adds a translucent or opaque molecular surface
  coloured by the current scheme — charge or hydrophobicity on a surface reads like an electrostatics
  view of a binding face. Hidden low-confidence residues and hetero groups are excluded. Panels and
  exports build the same surface and wait for it before capturing. Models above forty thousand atoms
  are skipped with a message.
- **Sequence letters.** *Sequence letters* under the strip shows each chain's one-letter sequence,
  fifty residues a line in blocks of ten with residue numbers in the gutter, every letter a chip in
  the current colour scheme. Click a letter to select that residue for labelling; **Copy** puts the
  chain's sequence on the clipboard. The strip itself now prints letters in its cells when they are
  wide enough. The panel's open state is remembered.
- **Draw from the sequence.** While drawing annotations or measuring, a residue clicked on the strip or
  in the letters counts as an atom click, so arrows, callouts and distances can join residues chosen by
  number.

### Fixed

- Opening the viewer with `?debug=1` exposes a small `window.__viewerDebug` object (viewer, atom
  picking, displayed entries) for the regression suite and for bug reports; it has no effect otherwise.

## 2.6.0

Getting a figure out faster. Scenes from 2.2 onward still load; scene manifests gain an optional
`hetero` setting.

### Added

- **Ligands and ions.** Hetero groups — AlphaFold 3 ligands, cofactors, ions, glycans, and the ligands
  of experimental structures — are drawn as sticks with small spheres by default, or as spheres, or
  hidden (*Appearance → Ligands and ions*). Cartoon mode used to hide them entirely. Water is never
  drawn. The choice applies to panels and exports and is stored in scene JSON and preferences.
- **90° rotations.** Toolbar buttons and the <kbd>X</kbd>, <kbd>Y</kbd>, <kbd>Z</kbd> keys rotate the
  view by exactly 90° about that axis (<kbd>Shift</kbd> reverses), and <kbd>Shift</kbd>+<kbd>R</kbd>
  returns to the file's own orientation. Synchronized panels follow. Front, side and top panels of the
  same model now line up exactly.
- **Presets.** *Thesis figure* (white background, orthographic cartoon, legend on exports, 1800 × 1200
  at 2×), *Dark slide* (dark background, perspective, colour by chain) and *Confidence review* (pLDDT
  colouring with the legend, every residue shown, ligands as sticks). Every control stays editable
  afterwards.
- **FASTA export.** *Models → Download FASTA* writes the sequences of the displayed models, one record
  per chain, with length and mean pLDDT in the header. Nucleic acids use single-letter codes; unknown
  residues are X.
- **Figure legend writer.** *Publish → Write figure legend* drafts a legend from the scene: the
  models shown, representation, colour scheme with its bands spelled out, the low-confidence cut,
  ligand handling, the alignment reference, method and per-model RMSD, synchronized panels, labelled
  residues, highlighted ranges, measurements with values, and annotation text, followed by your
  provenance notes. It is copied to the clipboard and shown in an editable field.

## 2.5.0

Reading disagreement and confidence. Scenes and reports from 2.2 onward still load; scene manifests
gain an optional `hideBelow` setting, and share links now carry saved views.

### Added

- **Cα deviation colouring.** After *Align visible*, a new colour scheme paints each residue by how
  far its Cα sits from the matched residue in the reference (under 1 Å blue, 1–2 green, 2–4 yellow,
  4–8 orange, 8 Å or more red, unmatched grey). The reference is coloured by its mean deviation
  across the aligned models. The legend, the sequence strip, comparison panels and every export
  follow the scheme.
- **Hide low-confidence residues.** *Appearance → Low confidence* hides residues below pLDDT 50 or
  70 in the viewer, every synchronized panel and every PNG and SVG export at once; the sequence strip
  dims them. The setting travels in scene JSON.
- **pLDDT profile figure.** *Confidence → pLDDT profile SVG / PNG* plots per-residue confidence for
  every displayed model, one panel per chain with the four confidence bands shaded behind, residue
  numbers along the axis, and a model legend, using your figure title. The SVG is editable; the PNG is
  rendered at 2×.
- **Multi-model sequence strip.** In overlay mode the strip shows one row per model and chain (active
  model first), so competing predictions line up residue by residue. One-at-a-time and side-by-side
  views keep the single-model strip.
- **PAE to sequence.** Hovering the PAE heatmap marks both residues of the pair on the sequence strip.
- **Saved views in share links.** Views whose models were fetched by identifier now travel in the
  link, so a recipient gets the guided tour as well as the scene.

## 2.4.0

Working faster on residues, and sharing without files. Scenes and reports from 2.2 and 2.3 still load;
scene manifests gain an optional per-model `fetch` identifier.

### Added

- **Sequence strip.** Under the viewer, every chain of the displayed model is drawn as a row of
  residues coloured by pLDDT (or by chain, when that colouring is active). Hover reads the residue,
  click selects it for a label, drag across a range fills the Selections fields, and double-click
  zooms to it. Labelled residues carry a marker; highlighted ranges are underlined in their colour.
  The strip hides on request and remembers that choice.
- **Hover readout.** Moving over the 3D view names the nearest residue and its pLDDT in the status
  bar and highlights it in the sequence strip.
- **Undo and redo.** <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> (and Undo / Redo buttons in the
  Annotate tab) step back through label, selection, measurement and annotation changes, including
  edits, nudges and clears. Up to sixty steps are kept; loading a scene or clearing everything
  starts afresh.
- **Share links.** *Copy share link* in Publish encodes models fetched by identifier (PDB, UniProt,
  AlphaFold DB) together with the camera, colours, representation, panels, labels, selections,
  measurements and annotations into a compressed URL fragment. Opening the link fetches the same
  files and restores the scene. Files opened from disk are never included, and the status line says
  how many were left out.
- **Chain legend.** Colour by chain now uses a fixed palette in sorted chain order, so chain A is the
  same colour in every model, every panel, the sequence strip and the report. The on-screen legend
  and the export legend (PNG and SVG) name each chain; in overlay mode with model colouring the legend
  names the models instead. *pLDDT legend on exports* became *Colour legend on exports*.

### Changed

- Fetching by identifier is shared between the Fetch button and share links, and fetched models
  remember their identifier in scene JSON (`fetch`).

### Fixed

- Structures fetched from RCSB PDB no longer report their crystallographic B-factors as pLDDT; the
  status bar, confidence table, sequence strip and pLDDT colouring treat them as having no confidence
  scores.

## 2.3.0

Figure-readiness and analysis. Scenes and reports from 2.2 still load; scene manifests gain per-model
`label` and per-annotation `offset`, `distance`, `dx`, `dy`.

### Added

- **Display names.** Rename any model from the Models list. Badges, comparison captions, the confidence
  table, annotation names, and the report use the display name; the file name stays as the identifier
  that scenes and saved views match on.
- **pLDDT legend on exports.** Publication and comparison PNGs (and their SVG variants) carry the
  standard four-band legend when colouring by confidence; the comparison figure also prints the project
  title in a footer strip.
- **Adjustable annotation placement.** Every label — callout text, arrow and line captions, marker
  text, corner titles — has arrow buttons that nudge it in screen space; the offset is stored in model
  space so it stays put when the view rotates. Callouts take an explicit leader length. Offsets round-trip
  through scene JSON and the report.
- **Vector figure export.** *Download figure SVG* and *Download comparison SVG* write the rendered
  molecule as a raster and everything on top of it — residue labels, measurements, arrows, callouts,
  markers, corner titles, panel letters, captions, legend — as editable SVG elements.
- **Offline reports.** *Embed 3Dmol.js for offline use* inlines the pinned library into the report after
  re-verifying it against the page's Subresource Integrity hash, so the file opens with no network.
- **PAE detail in reports.** Choose full, compact (200 × 200), or omitted heatmaps; the size estimate
  now accounts for PAE data and the embedded library instead of counting coordinates alone.
- **Interface geometry.** In the Confidence tab, analyse a model for inter-chain heavy-atom contacts at a
  chosen cutoff, residue pairs, interface residues per chain, and buried surface area by Shrake–Rupley
  (1.4 Å probe, 92 points). Highlight a pair's interface residues in one click and export the table
  with residue lists as CSV.
- **Editable labels.** Residue labels are listed under the label controls; each row edits the text in
  place, sets Small/Normal/Large/Huge and a colour, zooms to its residue, or removes it. Annotation
  rows edit their text, colour, and size inline as well. All of it carries into scenes, exports, and
  the report.
- The regression suite runs in Firefox and WebKit as well as Chromium (`PSV_BROWSER=firefox|webkit`),
  attributes console errors to the step that produced them, checks that exports are not blank, and
  covers display names, nudging, SVG export, offline reports, and interface analysis.

### Fixed

- **Firefox and WebKit rendered multi-view panels and exports with page errors.** 3Dmol draws every
  viewer through one shared OffscreenCanvas and transfers a bitmap into each canvas; those engines fail
  the transfer as soon as a second viewer of a different size exists. They now get a WebGL context of
  their own per canvas (3Dmol's single-cell grid path); Chromium keeps the shared context. The export
  surface also no longer asks for 3Dmol's `upscale` mode, which used the same transfer.
- **Fit** framed the primary panel far too small while comparing, because it zoomed to every model the
  viewer held — including ones styled invisible — rather than the one displayed. Annotation rows now
  wrap on narrow screens instead of crushing their text, and corner titles clear the panel badge.

## 2.2.0

A capability release for comparing many predictions at once and for making figures. Scenes and
reports from 2.1 still load; scene manifests gain `annotations`, `comparePanels`, and `syncMode`.

### Added

- **Synchronized multi-view.** The comparison view takes up to six models (a primary panel plus five
  more), laid out one row for two or three panels, a 2 × 2 grid for four, and three columns for five
  or six. Every panel carries its model name. Dragging, wheel-zooming, spinning, or rocking any panel
  moves them all; the primary is no longer special.
- **Camera sync modes.** *Rotation only* (the default) shares orientation while each panel keeps its own
  centre and zoom, so assemblies of different size stay framed. *Rotation and zoom* locks the cameras
  completely, which is the right mode for superposed models after **Align visible**.
- **Download comparison PNG** stitches the current panels into one lettered figure at the chosen
  export size and scale, with each model's name and mean pLDDT in a caption strip.
- **Figure annotations.** In the Annotate tab: arrows and lines between two clicked atoms, residue
  markers and text callouts on one clicked atom, and corner titles as screen text. They are anchored to
  atoms, so they follow rotation and alignment, and they are drawn into publication PNGs, comparison
  figures, comparison panels, and the shared report. They round-trip through scene JSON.
- **Multi-panel reports.** The shared HTML report now shows one to six synchronized panels with their
  own model pickers, steps every panel together, spins and fits them together, switches background,
  exports a stitched lettered PNG or a composite video, and offers full screen. Superposed models are
  exported with their aligned coordinates, and labels, measurements, and figure annotations travel too.
- Nearest-atom picking: clicks in the main viewer select the closest projected atom within a few
  pixels, so labels, measurements, and annotations land in cartoon mode instead of requiring a hit on
  a Cα sphere.
- A rotating tips bar under the viewport, a **Load an example** button in the empty state, an `S`
  shortcut for spinning, and a *Tips for figures and reviewers* section in the help dialog.

### Fixed

- Adding a residue label no longer erases measurement labels: labels, measurements, and annotations
  are rebuilt in one pass.
- The comparison viewport is now genuinely synchronized. 3Dmol redraws drags through a path that
  bypasses its state-change callback, so the previous side-by-side view only matched the camera at
  the moment it was set up.
- Publication PNG export now includes residue labels and measurements.

## 2.1.0

A correctness, robustness, and interface pass over the 2.0 viewer. No file formats or exports changed
shape, so scenes and reports produced by 2.0 still load.

### Fixed

- **Dropping a file outside the upload card navigated the browser away from the viewer**, discarding
  the whole session. Drops are now accepted anywhere on the page, and the default browser handling is
  suppressed everywhere else.
- **Publication and contact-sheet export leaked a WebGL context per render.** Browsers cap the number
  of live contexts and silently discard the oldest, so a multi-panel contact sheet reliably killed the
  main viewport. Export now reuses one off-screen render target and explicitly releases it when the
  job finishes.
- **Generated HTML reports rendered the molecule on top of their own toolbar**, and every control in
  the report — previous, next, play, spin, download — was unclickable as a result. 3Dmol.js positions
  its canvas absolutely; the report's `#view` container had no positioning context, so the canvas laid
  itself out against the page instead. The container is now `position: relative`.
- **Structure fetch by AlphaFold accession** now resolves through the EBI API instead of assuming a
  `_v4` file name. AlphaFold DB is on v6, so the previous scheme would have returned 404 for every
  entry.
- **Highlight and hide selections with an empty chain field matched nothing.** The chain is now
  omitted from the selection rather than passed as an empty string, so a blank chain means every chain.
- Selections, labels, and measurements referring to a model that has been released to save memory no
  longer throw; they are skipped until the model is displayed again.
- `Restore coordinates` no longer throws when a model's atom list was released.
- Alignment reports missing or unreadable models instead of aborting, and says so when `numeric.js`
  failed to load rather than failing silently.
- The drag highlight no longer flickers when the pointer crosses a child element of the drop zone.
- Arrow-key navigation no longer throws when the keyboard event target is not an element.
- PAE hover readout indexes rows and columns independently, so it is correct for non-square matrices.
- The side-by-side comparison pane materialises its model before cloning coordinates, so it reflects
  alignment and styling instead of showing the raw file coordinates. It also resizes with its
  container now.
- The comparison **Left model** selection is no longer reset to the active model every time the model
  list re-renders.
- Spin-video recording restores the motion setting it interrupted, and refuses to start a second
  recording while one is running.
- `Cycle models` no longer destroys its own icon when its label changes.
- `Clear all` resets the source filter, PAE readout, error notice, fetch field, comparison viewer, and
  identifier counters, and asks for confirmation when more than one model would be discarded.
- Contact-sheet captions wrap across up to three lines instead of being horizontally squashed.
- Confidence CSV export no longer rescans every metadata asset per row, and now records each model's
  source archive.
- In generated reports: guided views apply their representation and colour scheme in one render rather
  than two, `Element` colouring is selectable, arrow keys no longer hijack typing in the interval
  field, and the recording length follows the length chosen in the Publish tab.

### Added

- **Fetch a structure by identifier** — a PDB ID from RCSB, or a UniProt accession or AlphaFold DB
  entry name from EMBL-EBI. AlphaFold fetches pull in the entry's predicted-aligned-error data too.
- **Appearance theme control** cycling system / light / dark, remembered between sessions.
- **Full-screen mode** for the 3D view (<kbd>Shift</kbd> + <kbd>F</kbd>).
- **In-app help** (<kbd>?</kbd>) covering import, interaction, shortcuts, and how to read the
  confidence numbers.
- **Keyboard shortcuts**: <kbd>C</kbd> to cycle, <kbd>F</kbd> to fit, <kbd>Shift</kbd> + <kbd>F</kbd>
  for full screen, <kbd>1</kbd>–<kbd>6</kbd> for tool tabs, <kbd>?</kbd> for help, <kbd>Esc</kbd> to
  back out.
- **Report scope control** — build a report from the models currently shown or from every loaded
  model — with a size estimate shown before you build it. Reports previously always embedded every
  loaded model regardless of what was displayed.
- Transient toast notifications for actions and errors, alongside the existing status line.
- A busy indicator on the viewport during imports, fetches, alignment, and rendering. A large
  supersampled export is one long synchronous WebGL call — around 18 seconds for 3600 × 2400 on a
  software renderer — so the indicator and the button's "Rendering…" label are now given a frame to
  paint before the main thread locks up, and a warning is shown above 6 megapixels.
- Tooltips on the controls whose effect is not obvious from their label.
- Preference persistence for representation, colours, projection, background, view mode, model order,
  alignment mode, export size and scale, panel columns, video length, and animation speeds.
- Paging in the model list, so archives with hundreds of models stay responsive.
- A headless regression suite in [`tests/`](tests/), driving the real viewer in Chromium. It carries
  explicit regressions for the WebGL context leak and the report canvas overlay, and verifies the
  pinned libraries against their SRI hashes before running.

### Changed

- **Third-party libraries are now integrity-pinned.** 3Dmol.js, JSZip, and numeric.js carry SRI
  hashes, so a tampered or substituted CDN file will not execute.
- **Two CDN dependencies removed.** The icon set (Lucide) and the tooltip implementation are now
  inline, cutting roughly 600 KB and two network round-trips from page load, and letting the interface
  render correctly with no connectivity.
- The Content-Security-Policy is narrowed from seven allowed origins to `cdnjs.cloudflare.com` for
  scripts and `files.rcsb.org` / `alphafold.ebi.ac.uk` for fetches.
- A failure to load 3Dmol.js now shows an explanatory message instead of a blank page.
- The page has a real header, title, and description; the document title is no longer "Generic
  Protein Viewer".
- Documentation restructured: a shorter README, a full [usage guide](docs/USAGE.md) with a
  troubleshooting section, and this changelog.

## 2.0.0

Publication and reviewer workflow: tabbed interface, publication PNG and WebM export, named views with
captions, contact sheets, chain/residue selections, distance and angle measurements, synchronised
side-by-side comparison, sequence-aware alignment, PAE heatmaps and interface confidence, reproducible
scene manifests with SHA-256 hashes, and portable interactive HTML reports.
