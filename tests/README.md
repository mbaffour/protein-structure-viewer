# Regression tests

A headless-browser suite that drives the real viewer in Chromium. It exists because
the viewer is a single file with no unit-testable seams: the bugs worth catching here
are ones only a browser can show you — a leaked WebGL context, a canvas covering its
own toolbar, a click that never lands.

## Running

```
cd tests
npm install
npm test
```

`npm install` pulls Playwright; the first run downloads a Chromium build. `npm test`
runs `vendor.mjs` first, which downloads the three libraries `../index.html` pins and
**verifies each against the SRI hash in that file** before writing it to `vendor/`.
The suite then serves a copy of the viewer with the CDN tags rewritten to those local
copies, so the tests do not depend on CDN reachability and cannot silently run against
a substituted library.

Set `PSV_BROWSER=firefox` or `PSV_BROWSER=webkit` to run the same suite in another engine (Playwright's
WebKit is the closest headless stand-in for Safari; install them once with `npx playwright install
firefox webkit`). Set `PSV_HEADED=1` to watch the run in a visible browser. Set `PSV_ONLY='<regexp>'` to run
only the steps whose name matches (`PSV_ONLY='under a GPU cap' node run.mjs`): the others are skipped and
counted, so it suits a step that opens its own page or a run of steps the pattern names together — a
quick check while writing a step, never a gate. Set `PSV_CHROMIUM` to an existing
Chromium binary to skip Playwright's own download — useful in CI images that already ship one:

```
PSV_CHROMIUM=/opt/pw-browsers/chromium/chrome-linux/chrome npm test
```

## Live release smoke test

`npm run test:live` checks the hosted viewer with real CDN, RCSB and AlphaFold DB requests.
It loads 1UBQ and human alpha-globin, checks the 142-residue PAE matrix, visits every tool tab,
checks desktop and phone layouts, rejects an unavailable AlphaFold fragment, and fails on browser
errors. It is intentionally separate from the reproducible regression suite because external
service outages can fail it. Run it after deploying a release candidate.

To check a local candidate, serve the repository (for example `python3 -m http.server 8765`), then
run `PSV_URL=http://localhost:8765 npm run test:live`. `PSV_BROWSER=firefox` or `PSV_BROWSER=webkit`
selects another engine. Screenshots go to `/tmp/psv-release-smoke`; set `PSV_ARTIFACTS` to change that.
Phone checks emulate viewport dimensions, not a physical phone or its GPU.

## What it covers

- Boot: 3Dmol present, no error banner, inline icons rendered
- Import: three models load, mean pLDDT computed from Cα B-factors, search filters, a model takes a
  display name that the model picker adopts
- Navigation: previous/next, arrow keys, digit shortcuts for all six tabs
- Appearance: entity colouring groups the two identical chains (α ×2, 30 aa) and the composition line
  reports the Cα extent and radius of gyration, and the extent equals a brute-force maximum Cα–Cα distance; the Okabe–Ito switch recolours chain A to rgb(0, 114, 178) and back; every representation, colour scheme, projection, background, motion;
  pLDDT legend; theme cycling; on-screen label colours resolved to plain hex in both light and dark
  themes, with text-to-box luminance contrast of at least 0.5 and a box colour that follows the theme;
  preference persistence across a reload
- Custom chain colours: a colour set on the chain A row of the Composition table switches the view to chain
  colouring (it is set from per-structure colouring, so an edit that did not switch would be invisible),
  changes the render, and reaches the on-screen key and the sequence strip row; double-clicking the swatch
  returns that chain to its palette colour and **Reset chain colours** returns all of them. The same picker
  on the chain rows of *Publish → Edit figure labels* is a swatch no wider than 40 px, recolours without
  leaving the tab, and the Composition table shows the same value — one override, not a copy per tab.
- Chain legend: a fourteen-chain model still gets a key — it is drawn, its wrapped box fits the width
  it is given (a 600 px panel wraps it onto three rows), the items name every chain or end with a
  `+N more` item, and the exported SVG carries the same labels
- Compare: sequence-aware and identifier alignment, non-zero RMSD against a
  deliberately different model, CSV export, synchronised multi-view with a third panel that
  follows a real drag on the primary, restore
- Import: the composition table lists both chains, hides one on request (render changes, strip marks
  it) and restores it; FASTA export has one record per chain with length and mean pLDDT in the header.
- Appearance: the five residue colour themes apply and the charge legend names its classes; a
  translucent surface changes the render and clears; 90° rotation changes the render and Shift+R resets it; the ligand control and the
  Thesis preset apply; hiding residues below pLDDT 70 changes the render and is named in the strip title;
  colour by chain lists the chains in the on-screen legend.
- Compare: the Cα-deviation colour scheme shows its band legend; after alignment, model agreement paints
  residue 5 and the RMSF CSV has a row per residue.
- Confidence: the synthetic models report no ligand sites; the pLDDT profile SVG has one panel per chain and a trace per model; the PNG variant downloads;
  a block-diagonal PAE matrix loaded as `model_a.json` yields two domains (A:1–30 and B), the domain
  colour scheme lists them in the legend, and Highlight all adds two selections; an AlphaFold 3-style
  `full_data` file with a `contact_probs` matrix attaches its 60 × 60 PAE as Float32Array rows with the
  right values and maximum, and the heatmap draws.
- Annotate: the motif `A{5}` highlights 12 matches as one selection per chain, with no-match and
  invalid-pattern messages; a 30-row `resi,value` CSV colours residue 30 viridis-yellow and residue 1 viridis-purple with
  a legend stating the range; residues within 6 Å of chain B are highlighted and listable; a named domain (residues 1–15, same-source scope) paints the sibling model's residue 5
  in its colour and appears in the legend on both models; the sequence strip lists both chains, a click selects a residue, a drag fills the
  selection range, Go to `B:12` selects that residue, the sequence-letters panel lists both chains with sixty clickable letters and a
  Copy button, overlay mode gives one row per model and chain; undo and redo (keyboard and buttons) walk a label change back and forth;
  residue-range highlight, blank chain meaning every chain, rejection of an
  unparseable range, an arrow annotation from two real atom clicks plus a corner title, nudging a
  label right and up, label-every-residue
- Confidence: metrics table, CSV export, interface geometry on the active model with highlight and
  CSV export
- Publish: export reachability, the busy state painting before the render blocks,
  button re-enabling, contact sheet, **the main viewport surviving seven off-screen
  renders**, captions, size estimate, scene manifest round-trip with hash check, figure and
  comparison SVG exports, an offline report that embeds the library
- Interface: help via `?`, `?` not hijacked while typing, full screen, cycle button
  keeping its icon, invalid fetch identifier
- Generated report: colouring by per-residue data shows its legend; colouring by annotated domains shows the domain legend; each panel carries a sequence strip whose hover names a residue and whose click zooms the panel;
  offers the residue colour themes and a ligand control; renders, carries provenance, **keeps its canvas inside `#view`**,
  guided views, navigation by real click, play/pause, element colouring, two panels that
  rotate together under a real drag
- Publish: all saved views download as a ZIP with a captions file; print-size export at 85 mm / 300 dpi yields a 1004 × 669 PNG carrying a `pHYs` chunk of
  11811 px/m; the TIFF is a little-endian baseline TIFF of the same size at 300 dpi; a 20 Å scale bar
  appears on screen and in the SVG with the Arial font; the legend text ends with the rendering credit;
  copying the PNG to the clipboard reports an outcome; the figure legend names the models,
  representation and colouring; the methods text names the Kabsch superposition, the RMSD rule, the
  dimension definitions and the software versions.
- Report parity: a report made with outline, depth cueing, a faded chain and computed contacts carries all four; the
  contact panel is visible with the pair count, and stays so after the background switches.
- MSA: a synthetic .a3m colours both fixture chains; the varied column scores below the half-varied and the invariant
  one, coverage counts 9 and 7, and the methods text gains the alignment sentence. Switching the Henikoff weights off
  changes the varied column's value, keeps the ordering, and the dataset name, the debug hook and the methods text say
  "unweighted"; switching them back on puts "Henikoff & Henikoff, 1994" in the methods text.
- PAE domains: the panel state and the figure legend call the segmentation a heuristic.
- Figure formats: the PDF starts with %PDF-1.4, its MediaBox matches 85 mm at 300 dpi to half a point, it carries an
  image object and a valid trailer; JPEG and WebP download with the right magic bytes (or as PNG where the browser
  cannot encode them); the checklist flags the lossy choice; TIFF now goes through the same button.
- Model agreement across a numbering offset: a copy of `model_a` with every residue numbered 10 higher and
  the same coordinates is aligned onto the original; the ensemble counts two models, matches at least 50
  residues, reports an RMSF under 0.01 Å everywhere, and paints the copy's residue 15 in the < 0.5 Å band —
  it was compared with residue 5, not with the residue ten positions along.
- RMSF profile: after aligning, the SVG has one chain group and one trace per fixture chain, the title, the axis label
  and the band legend; the PNG is at least the output width; the composite offers the panel.
- Medoid: it is one of the two fixture models that share a backbone, its mean is the smallest, exactly one row carries
  the star, and Use medoid as reference sets the reference, re-superposes the others onto it and emphasises it.
- Pairwise RMSD matrix: symmetric with a zero diagonal, the reference's row agrees with the alignment table to 0.005 Å,
  the CSV carries values, pair counts and settings, the SVG has a rect per cell and the colour bar, the PNG is at least
  300 px wide, the composite offers the panel and the methods text describes it.
- Emphasis: Emphasise on one model fades every other shown model and thins its ribbon, pressing it again restores them
  all, and the scene carries the faded flag.
- Identical chains by position: a copy of the fixture with its two chains renamed A↔B aligns badly while chains are
  paired by sequence, and lands under half that RMSD with positional matching, which reports the mapping A→B; B→A.
- A rejected positional re-pairing: two chains of the same sequence but different conformations, their centres 0.6 Å
  apart, with the copy putting each conformation at the other's centre — the centres invite the swap, the fit is far
  worse, and the pass is discarded. The mapping stays A→A; B→B, the RMSD is the one reported with the box unticked,
  and the RMSD in the table matches the coordinates on screen and the reference's mean deviation to 0.005 Å.
- Other predictors: ColabFold models pair with their scores files (unrelaxed and relaxed), keep the rank in the file
  name and ColabFold's own interface scores; a zipped Boltz folder reads its `.npz` PAE, ranks model 0 first and maps
  134 PAE rows onto 128 residues and a six-atom ligand; the same Boltz files dropped loose pair too, with no file
  reported as skipped; Chai-1 samples rank by aggregate score, float32 scores read back as 0.52 rather than
  0.5199999809, and the missing PAE is explained; a PAE that fits no layout is not matched to residues and the PAE
  line says so; the `.npy` reader handles a Fortran-ordered big-endian float64 array and a version-2 header.
- Interaction confidence: ipSAE, ipSAE_d0chn, ipSAE_d0dom, ipTM_d0chn, pDockQ, pDockQ2, LIS, the reported ipTM and
  the residue counts, in both directions and on the combined row, agree with ipsae.py's output
  (`fixtures/predictors/expected-ipsae.json`) on the ColabFold, Boltz and AlphaFold 3 fixtures at 10 and 15 Å, and
  ColabFold's own ipSAE is reproduced; the table, the cutoff switch, the summary across models, the CSV, the methods
  text and the report carry the scores; a Chai-1 model is scored by pDockQ alone and says why; a one-chain model
  cannot be scored. `validate-ipsae.mjs` runs the same comparison on real AlphaFold 3 archives.
- Published predictor outputs (`fixtures/published/`, real files with their licences): barnase–barstar from ColabFold,
  AlphaFold 2.3 run locally, the AlphaFold Server, Boltz-2 and Chai-1, Mpro with nirmatrelvir from a local AlphaFold 3,
  and Aurora A–TPX2 with a phosphothreonine, ATP and Mg²⁺ all load, pair with their confidence data and match PAE rows
  to residues; their interface scores agree with ipsae.py (354 values), ligands left out; a protein–ligand model says
  ligands are not partners; Chai-1's hand-saved PAE pairs and its asymmetric ipTM is reported as the larger direction; a
  PDB entry is not offered prediction-confidence scores; an RNA chain carries pLDDT through its C1′ atoms.
- Review fixes (2.48.1): scores are recomputed when a PAE attaches after scoring; a crystal or NMR file opened from disk
  carries no pLDDT and is not scored; the summary pools only models of the same complex and Score all is not held back
  by a monomer; an insertion code keeps a residue's own PAE row; the PAE layout is cached, float32 stays float32 and
  per-token chain_ids is stored per chain.
- Model legend names: a run's file names reduce to model_0 … model_4 (the stem is given back a boundary at a time when
  it would leave only a digit), two unrelated names lose only the shared extension, and a lone name is left whole.
- Fitting on a region: fitting on `A:1-12` keeps the matched pair count, reports exactly 12 Cα in the fitted-on cell, a
  fitted RMSD at or below the overall one, both in the CSV header and row, and the region in the methods text; with
  nothing selected the selection scope says so.
- Dragging a label: hovering the label offers to move it, a 70 × −45 px drag moves it by the same amount on screen,
  leaves a model-space offset of more than 1 Å, does not move the camera, and Reset clears it.
- Labelling on the canvas: a tap on a residue opens the label editor within 40 px of it, holding the suggested text
  with the focus in it, and Enter adds exactly one label (one undo step), shows it in the list, announces
  `Label added at …` and hands the focus back to the stage; Esc adds nothing and no undo step; a click on a label that
  does not move it opens the editor on its text and Enter changes `text` and nothing else; while measuring a click
  counts for the measurement and opens no editor; a sequence strip pick opens the editor and `L` reopens it for the
  selected residue without typing the L; the active label moves with ArrowRight (offset changes, `autoPlaced` goes),
  less with Shift, and ← → leave the models alone until Esc lets go; Delete removes it and undo brings it back; a
  row's arrow button moves its label and Select makes it active; a `touchscreen.tap` in a touch-enabled context opens
  the editor; and add, edit, nudge and remove are four undo steps walked back in order.
- Selecting a region: a Shift-drag over a box computed from projected Cα atoms leaves the camera where it was and
  adds highlight records listing exactly the residues projected inside, one undo step, and a popover with that count;
  Label all labels each of them except one already labelled (whose record is untouched), pushes the new labels apart,
  in one more undo step, and two undos take back the labels and then the highlight; a Shift-drag under 6 px is a click
  that opens the label editor; with Drag to select on a plain drag selects, Esc turns the mode off, and starting to
  measure turns it off too; a highlight row's Label residues labels its residues and a hide row has no such button;
  the popover's Esc keeps the highlight and its Undo removes it.
- The residue card, marker and Measure to… (2.50.0): the card for a tapped residue names it (and its model, with
  several loaded), shows the Cα's pLDDT to one decimal, a secondary-structure word or none, and exactly the neighbour
  count `nearbyResidues` gives that residue at the panel's cutoff; once the card closes the main view draws one label
  more than `labelRecords` holds — the marker, naming the residue — Esc clears it, and a labelled residue gets none;
  the card's Measure to… and the `M` key each add one distance record between the two Cα atoms whose drawn value
  matches the atoms to 0.01 Å, named in the status, as one undo step that undo takes away (tapping the same residue
  measures nothing and keeps waiting); Esc cancels an armed Measure to… and the next tap opens the card; with
  measurement mode on the card's button is disabled and `M` arms nothing; and a non-main drawing target and a figure
  export draw every label but never the marker.
- A residue's contacts, closest-atom measurements and colour by distance (2.51.0, right after the card steps, still in
  the turned view): the neighbour count opens the contacts list, which has exactly the `nearbyResidues` rows, nearest
  first, each closest distance equal to the atoms' own to 10⁻³ Å, within the cutoff, with an atom pair whose named
  atoms are that far apart, and as many rows as the count says; a click on a row adds one Cα–Cα record (and, with
  *closest atoms* chosen, one record between the two atoms the row names at the row's distance, the status naming
  them), one undo step each, and the list stays open; Measure all adds one record per row in one undo step that one
  undo takes back, and Highlight adds one highlight record per chain covering exactly the listed residues in one undo
  step; with *closest atoms* chosen `M` measures the closest heavy-atom pair to the next residue tapped, the status
  reading `first — second: ATOM–ATOM d.dd Å`; Distance from selected residue paints a residue within 4 Å `#1e3a8a`
  and one beyond 20 Å `#d1d5db` and the residue itself `#f97316`, the same in the dark interface theme, a
  spin video recorded meanwhile keeps the residue selected and hides only the marker, the strip's pixels agree, the legend,
  strip title and methods text name the residue, another selection recolours, nothing selected is grey and the mode
  announces *Click a residue first*, and a saved and reloaded scene keeps the mode; and on
  `fixtures/experimental/5cha.cif` His57 of chain B lists `SER195 · C` at NE2–OG 3.02 Å and `ASP102 · B` at ND1–OD1
  2.67 Å. Each step takes its records, selection, measure choice and colour scheme back, and the last removes 5CHA.
- Measurements you can read, edit, place and export (2.52.0, right after the 5CHA step, still in the turned view;
  every measurement is made by a click on the card's first contacts row, Cα–Cα): a click on the measurement's
  label (found with `labelHitAt` at its projected anchor) opens the editor as kind `measurement`, headed
  `Distance · … · d.dd Å` with the row's value, with Remove and the measurement controls shown and no Measure to…;
  Name the atoms fills the field with `measurementAtomsText` without committing, and Enter stores it as the record's
  text in one undo step, the row's field and `measurementLabelText` (`text · value`) follow, the measurement is the
  active text and undo takes the text away; a mouse drag of the label moves it by the drag (±14 px) into a model-space
  offset with the camera still and no editor, Reset in the row is enabled, Select then → moves it 8 px, Reset clears
  the offset and disables itself — three undo steps — and undoing Reset puts the nudged offset back; hovering the row
  sets `measurementHover` and leaving clears it; the row's colour, Dashed, text and Show value and then the editor's
  colour, Dashed and Show value each change the record in exactly one undo step, the editor opening on what the row
  set and the row following the editor; the editor's Atoms choice starts at Cα–Cα, re-points the same record to the
  two atoms the contacts row names at the row's closest distance (±0.006 Å, head line following) and back to CA–CA,
  one undo step each; a saved and reloaded scene keeps text, Show value off, offset, colour and a solid line and
  writes them into the JSON; the figure SVG carries `Salt bridge · d.dd Å` in the measurement's colour, its dashed
  line, and a solid leader from the line's middle to the label's centre at least 20 px away; Separate labels moves a
  measurement's text off a residue label it covers (the boxes no longer overlap), undo puts both back, and the panel
  placement of an exported figure leaves the two print-size boxes clear of each other; and `measurementsText` has
  the 19-column header and one row per measurement whose chains, residues, residue names, atoms, distance (±0.0005 Å),
  unit and text match the records, Copy measurements copies it or fills the paste box, and the downloaded
  `measurements.csv` matches it cell for cell. Each step removes its measurements, labels and active text.
- The contact and distance map (2.50.0, in 'figure finishing' after the methods-text step, beside the other
  contact-map steps): A against A gives a square map with no diagonal or mirrored pair stored and a diagonal cell
  painted like the paper while its contacting neighbour is painted on both sides; All chains lays A and B end to end
  (60 × 60, blocks 0–30 and 30–60) and A against All chains is twice as wide as tall; in the All distances view a
  hover over A1–B30 reads `Cα–Cα … · no contact` within 0.01 Å of the atoms, and a contact cell reads the contacts
  CSV's closest-atom distance; a click on a cell out of contact adds one Cα–Cα distance record (one undo step, which
  undo takes away); the distances CSV has n(n − 1)/2 rows for A against A and n × m for A–B, three rows match the
  atoms to 10⁻³ Å and the A1–B30 row has a blank closest-atom distance; the residue card's Distances CSV has one row
  per other residue, nearest first, the first being the residue the status names; and the All distances PNG
  downloads with a scale reading `0 Å` to min(40 Å, the largest distance). Each step puts back the A–B contact map at 6 Å.
- Legend position: the same figure SVG carries the legend as one row at the bottom left, and as a stack of three or more
  rows on the right when the position is changed; the scene records the choice.
- Comparing a position: a mutant of `model_a` with chain A residue 15 changed from ALA to GLY is dropped in and shown
  beside the original; selecting A:15 with Go to and pressing Compare this position gives a readout naming both models
  and their residues with `differs`, one entry in the spotlight list, exactly two new labels reading `Ala15` and `Gly15`,
  and both of those texts in the figure SVG; Clear compared positions removes them and empties the list.
- Labels at one site do not cover each other: the wild-type/mutant pair shares its coordinates exactly, so
  the two labels Compare this position writes at A:15 are anchored to the same pixel; the step checks the
  anchors are within 4 px of each other, that the two measured screen boxes nonetheless do not overlap,
  that exactly one label was moved and neither is past the six-label-height cap, and then drags the label
  that stayed back over the other and presses **Separate labels** — the hand-placed offset must come
  through unchanged while the other label moves, and the button must be disabled once the labels are gone.
- Labels at print size: the same pair is exported as a figure SVG at 85 mm / 300 dpi / 10 pt, where the
  label text is drawn 3.5× its screen size. The step first checks the two labels do *not* cover each
  other on screen, then reads the two label boxes out of the exported markup — the rect's width, the
  text's centre and its font size — and requires that those boxes do not overlap either, which they did
  before the placement was resolved per panel. It also compares every label's stored offset before and
  after the export: a figure is a rendering, so the labels on screen must come through untouched.
- The effect of a mutation: the same step then superposes the pair on `model_a` (with identifier mapping, because the
  fixture's two chains are identical poly-alanine and sequence matching is free to pair chain A with chain B) and
  compares again: the neighbourhood is measured, its first row is the site at residue 15, at least two neighbours fall
  within the cutoff, every site deviation is a small finite distance (the mutant shares the backbone), the table body
  carries one row per residue plus the summary row, the readout states how far the site moved, Highlight neighbourhood
  adds one `#f97316` selection per chain of the neighbourhood, and the effect CSV starts `"chain","resi","resn","role"`
  with a `site` row for residue 15; clearing removes the table and disables both buttons.
- A set of positions in one press: the same wild-type/mutant pair is superposed with identifier mapping and
  `a:12-14 , A:20` typed into Positions; Compare these positions leaves exactly those four spots in the order
  given, one `position` label per model per position (eight, none repeated, four per model), an effect table
  whose `summary.siteCount` and site-row count are both four, no residue appearing as both a site row and a
  neighbour row, `summary.neighbourCount` equal to the number of non-site rows, and a readout opening
  `4 positions compared`; Clear compared positions takes the eight labels and the four spots back.
- Make site figure: the same step then presses it, with the models superposed and **Deviation panel** on, and
  checks that exactly three saved views are added, named `Overview`, `Site A:15` and `Deviation`, that those
  three are the only ones ticked into the figure (letters A, B and C, every earlier view `—`), that the
  Publish tab is open with three panel columns, that the `Deviation` view stored `colorMode` `deviation` with
  every model unfaded, that the live colour mode is back to what it was before the press, and that the figure
  PNG downloads at the three-column width the export estimate implies with `3-panels` in its name.
- The deviation panel switched off: the same step presses *Make site figure* a second time with
  `#gpv-position-figure-deviation` unticked and checks the unchanged two-panel behaviour — two views,
  `Overview` and `Site A:15`, letters A and B, two panel columns. The step then clears the comparison, which
  disables the button again, and takes every view it added back so the figure builder step still finds six
  included views.
- Domain labels and architecture: on the block-diagonal PAE model, Label domains adds exactly two labels, D1 and D2, at
  the domain centroids; the architecture model reads two chains with one domain run each; the SVG carries the chain rows,
  names and residue numbers, the PNG is as wide as the export estimate says; the composite offers the panel, the builder
  estimate mentions the row, and Clear domain labels leaves the other labels alone.
- Figure builder: with six saved views, unticking three and moving one up gives panels A–C in the order View 1, View 3,
  View 2; at 178 mm, 300 dpi and three columns the estimate and the PNG are 2100 px wide with a dpi chunk, and the SVG
  carries three images, the letters, the edited caption and the panels in builder order.
- Legend fit: in a 35 mm figure the four pLDDT bands cannot share one row even at the 55 % shrink floor, so the metrics
  report a legend no wider than the room it has, over more than one row, with its box inside the panel; the exported SVG
  carries exactly those rows, every band label present, none of them starting outside the legend box.
- Figure templates: a distinctive configuration (three columns, captions `name`, no letters, no per-panel legends,
  85 mm at 600 dpi) saved under a name survives changing every one of those controls to something else — Apply brings
  each of them back and the builder estimate follows; the stored localStorage record carries the same values, and
  Delete empties the select again.
- Figure labels: the legend's Edit button opens the Publish editor listing the title and both domains; renaming the title
  and D1 changes the on-screen legend (ranges kept), the scene settings, the generated legend text and the SVG export;
  Reset restores the defaults and empties the scene's labels.
- Composite figure: with contacts computed, the three-panel composite downloads at the 178 mm width (2102 px) with
  resolution metadata.
- Publication checklist: pixel export with chain colours yields at least two warnings; the two one-click fixes switch
  to print size and the Okabe–Ito palette and the warning count drops by two.
- Contact map: chains A and B of the fixture within 6 Å yield residue pairs, two interface selections, a CSV with one
  row per pair and a PNG with resolution metadata; the plain label style is a scene setting; the methods text names
  the contact rule.
- Figure finishing: outline and depth cueing switch on without errors and survive a scene round-trip; fading
  chain B lightens its colour and dims its strip row; a journal preset sets width, dpi, text size and font; the
  per-model figure downloads as a PNG three panels wide with resolution metadata.
- Layout: at 1280 px the tool panel sits on the left of the pinned stage; the arrows button moves it right and the
  side survives a reload; the panel and scrolls on its own; the divider resizes it;
  the header button switches to the stacked layout and the choice survives a reload; 900 px stacks.
- Session: reloading the page offers to restore the autosaved session; Restore brings back every model and label;
  a session file downloads as a ZIP with `session.json` and reopens every model, label and PAE matrix both through
  *Open session file* and when dropped as a structure file.
- AlphaFold DB entry: a real, committed download for human haemoglobin alpha (UniProt P69905,
  `fixtures/alphafold-db/`) loads from disk as a 142-residue, 1000+-atom entry with one pLDDT score
  per residue; fetching the same accession (routed to the same two files instead of the network)
  attaches the real 142×142 PAE matrix, and PAE domains, assembly dimensions, the confidence
  summary and pLDDT colouring all run against it.
- Share links: a model fetched by ID (served from a stubbed RCSB response) enables *Copy share
  link*; that PDB entry carries no confidence scores and, although its stubbed B-factors are
  pLDDT-like, pLDDT colouring gives it its model colour rather than a pLDDT colour; opening the link
  in a fresh page refetches the model and restores its corner text and the custom colour chain A was
  given before the link was made, while chain B keeps its own.
- Generated report, confidence: every predicted model in the report is flagged as carrying
  confidence; a model flagged experimental reads `pLDDT —`, reports no mean pLDDT, and its strip is
  drawn in its model colour under pLDDT colouring.

The two emphasised checks are regressions against bugs that shipped in 2.0.

- UX fixes (2.52.0), most on a page of their own (`freshViewer`, a new browser context with its own storage)
  because they clear, remove or reload: *Not now* keeps the autosave for the next visit and *Forget it*
  discards it; loading other work takes the restore banner down; Remove takes the card, the selected
  residue, its labels and the modes with the model; Clear all asks before discarding one labelled model,
  not for one bare model, clears the RMSD matrix and model agreement, and model ids keep counting; a
  Nature 89 mm width survives a reload; ← → on a tab button, the divider or a slider leave the model alone;
  Esc in help keeps full screen and in a rename keeps drawing; `?` works after a click on a switch; undo
  restores Emphasise, a renamed legend title, MSA colouring and a compared position's neighbourhood table;
  an RNA chain is box-selected and labelled through its P atoms and a calcium ion is not labelled;
  residues 100, 100A and 100B are separate in the strip, Go to (`100A`, `H:100B`), a label's key and
  anchor, the card's pLDDT and a scene; a loose `.a3m` colours a fetched model; the card closes over a
  hidden model or chain, recounts on a new cutoff, and fits a phone's 380 px view; a contact map is marked
  out of date when its settings change and a hidden model drops the RMSD matrix; the saved-views list and
  captions use the figure's letters; a refused clipboard fills its own box, not the paste box; a fetch
  keeps an overlay, and → from an overlay says it shows one model and saves the mode.

- 2.53.0 fixes (builder B, on pages of their own, helpers `e53`): 1BRS reads α ×3 (A, B, C) · β ×3 (D, E, F) in
  the Stoichiometry line, the entity colours, the legend and the legend key text, by its `_entity_poly` table;
  2HHB α₂β₂ and 5CHA's two three-chain molecules likewise; without an entity table, a ragged-ended copy and a copy
  missing a loop join their full-length chain while a chain sharing a six-residue motif does not (PDB and mmCIF),
  an `_entity_poly` table that contradicts the sequence wins, and one that gives each identical copy its own
  entity (as the AlphaFold 3 server writes it) still reads α ×3 · β ×1;
  the contact map's axis prints 100, 100A and 100B as such, never "100" three times; a ligand site's mean pLDDT is
  its residues' Cα values when every other atom differs; a 50 Å scale bar too wide for the figure is drawn at a
  shorter offered length and said so, and left out (and said so) only when none fits; the busy badge names the
  fetch again once an import started during it has finished; an uncoloured label's leader is `#94a3b8` in an
  exported PNG in the dark theme, as in the SVG, and the theme's colour on screen.
- Stress round 4, loading and entities (block `w4`, on pages of their own, helpers `w4…`: `w4ModelLines`,
  `w4EnsemblePdb`, `w4EnsembleCif` build an ensemble of N bent copies of one chain; `w4Backbone`, `w4Text`,
  `w4CifOf`, `w4Stoichiometry` are copies of the j3/e53 builders, which are defined after the block): a
  three-model PDB and mmCIF open as three models of one collection, one at a time, the later two made only
  when shown, and Align visible measures the RMSF over all three; a one-model file is unchanged; 102 models
  read as 100 with a note; a fetched three-model mmCIF opens three models carrying the identifier; a chain id
  after its own TER (PDB) or under a second polymer label_asym_id (mmCIF) is `A_2`, in Composition and the
  FASTA, with a note; fifteen distinct chains get fifteen entity and chain colours, and Okabe–Ito says 14 of
  15 share one; an empty atom table, water alone and a cut mmCIF each say so; entities are lettered by first
  appearance; a FASTA header lists `observed=1-4,7-9`; COMPND names an entity in Stoichiometry, the key and
  the figure legend; barnase in 1BRS and in a prediction share a colour that haemoglobin does not; the
  checklist keeps a shortened scale bar in perspective. `PSV_ONLY='\[w4'` runs them; each fails on 48808bd.

## Recovering from a failed step

Every stateful step captures what it changes and puts it back in its own `finally` — loading a
mutant model and removing it again, taking back the selections *Highlight neighbourhood* added,
restoring the alignment mode, the colour mode and the tab. **That is still the primary
mechanism, and a new step should be written that way.** Nothing below replaces it.

The safety net is for the case that idiom cannot cover: a step that *hangs*. Its `finally` runs
into the same slow page and times out too, so the extra model stays loaded and the compared
position stays set — and then every later step that counts models, strip rows or positions fails
on the leftovers. One hung step gets reported as ten, and the ten look like a broken viewer.

There are two references, and which one is used for what is the heart of the design.

- **The baseline** is captured once, immediately after the import group — the first moment the
  three fixture models the remaining ~150 steps assume exist. It is the reference for **the
  models and their ticks, and those alone**: a step that loads a fixture should always have it
  taken away again, whatever else the run has done since. It logs a line:

  ```
    ..   baseline: 3 models (model_a.pdb, model_b.pdb, model_c.pdb) · models tab · 113 controls · 6 ms
  ```

- **The mark** is captured before *every* step, in one round trip: how full each accumulating
  list is, which tab is open, and the value or tick of every `input`, `select` and `textarea` in
  the panel that carries one — enumerated from the DOM, so a control added to the viewer is
  covered without editing the suite. It is the reference for **the settings, the lists and the
  tab**, because the suite legitimately moves on as it goes: the six saved views made for the
  contact sheet are still wanted four steps later, and a passing step may deliberately leave a
  setting for the steps that follow it. Restoring those from the import-time baseline would let
  one failure quietly undo a setting a later step depends on — a safety net with a state bug of
  its own, and an unreadable transcript when it bites. Restoring to the mark means recovery
  **only ever puts back what the failed step itself moved**.

- **Recovery runs when `step()` records a FAIL** — after the existing single retry, which is
  unchanged (a step that times out is still retried once, and a step that passes on the retry is
  not recovered from). It removes any model the baseline does not know about, puts the shown
  ticks back, clears what the step piled onto each list above the mark (compared positions,
  labels, selections, measurements, annotations, named domains, comparison panels, saved views)
  using the app's own Clear buttons where there is one and each row's Remove where there is not,
  puts back every control whose value or tick differs from the mark, and reopens the tab the step
  found open. A control greyed out both at the mark and now is left alone — that is the app
  deriving it, not a leftover. If the mark could not be read at all, the baseline stands in for
  it and the recovery says so, which makes it *incomplete*.

  What this does **not** cover is the tick and text boxes inside rendered list rows — the figure
  builder's per-panel checkboxes and captions have no ids, because they belong to the rows rather
  than to the panel. A step that changes those still owns putting them back in its own `finally`
  (as the site-figure step's `takeSiteFigureBack` does).

- **Nothing here can hang the run.** Every action has its own deadline (3 s) and the whole
  recovery has a hard cap (25 s); each piece is guarded separately, so one failing piece is
  written down and the rest still runs.

- **Nothing here hides a failure.** Recovery restores *state*: it never re-runs an assertion and
  never takes a name out of `failures`, so a genuinely broken viewer is still red, and the exit
  code is still non-zero whenever a step failed.

### The lines it prints

```
  ..   recovered after [a step name]: removed model_mutant.pdb, cleared 1 compared position, restored 1 control (#gpv-view-mode) · 1.7 s
  ..   recovered after [another step]: cleared 1 saved view, restored 4 controls (#gpv-export-mode, #gpv-print-width, #gpv-panel-columns, #gpv-builder-letters) · 0.9 s
```
What it had to put back — read this as the list of things the failed step leaked, and nothing
else: because the reference is the mark rather than the baseline, a control named on this line is
one *that step* moved and did not move back. `nothing needed restoring` means the step's own
`finally` did its job and only the assertion failed.

```
  !!   RECOVERY INCOMPLETE after [a step name]: press #gpv-position-clear: gave up after 3000 ms · could not put back #gpv-outline: greyed out, still "bold"
  !!   the page was not put back — every later failure is suspect until a recovery finishes
```
Recovery could not finish. Later failures may be the leftovers rather than the viewer; they are
still counted, but they are also listed separately at the end. A later recovery that does finish
prints `recovery finished cleanly — later failures count again` and the suspicion is lifted.

```
safety net: baseline 3 ms · marks 1.1 s over 156 steps · recoveries 1 in 1.7 s · incomplete 0
failed steps: a, b
failed on their own: a, b
failed after an incomplete recovery (suspect): none
```
`failed steps` is unchanged and still lists every failure (CI and grep read that line). The two
lines under it split those names into the ones that failed on a page recovery had put back and
the ones that did not.

## Cross-validation against Biopython

`reference.py` (Biopython + numpy) and `validate.mjs` check the viewer's analysis numbers on a real
AlphaFold 3 run — mean Cα pLDDT, Kabsch RMSD onto model 0, per-residue Cα RMSF, radius of gyration,
exact Cα extent and the residue set within a cutoff of a chain:

```
python3 reference.py /path/to/run K 6       # writes /path/to/run/reference.json
node validate.mjs /path/to/run              # or: node validate.mjs /path/to/run /path/to/run.zip
```

The folder holds the run's `*_model_*.cif` and `*_full_data_*.json` / `*_summary_confidences_*.json`.
Passing the archive as well loads through the ZIP path instead of individual files. The validator prints
a Markdown table, writes `validation.json` next to the reference and exits non-zero on any disagreement
(0.01 pLDDT, 0.001 Å, exact residue set). Results on three runs are in `../VALIDATION.md`. No run data
is committed; point the scripts at your own. Since 2.51.0 it also compares every residue's contacts on the
contact-map chain (neighbour set, closest heavy-atom distance and atom pair, Cα–Cα) and three residues' distances to
every residue.

## Validation against measured structures

`validate-experimental.mjs` (`npm run validate:experimental`; needs only `vendor/` from `npm test`) checks the
viewer's atom-pair distances and residue contacts against numbers measured by others on the deposited structures in
`fixtures/experimental/` (sources in its README): every hydrogen bond and salt bridge PDBePISA lists across the
interfaces of 2HHB and 1BRS — the distance between the two named atoms within 10⁻³ Å of PISA's, and the bonded
residue in the first residue's contacts list at 4.5 Å no farther than the bond — and the published 5CHA
catalytic-triad distances to 0.01 Å, each the closest atom pair of its two residues — and, since 2.53.0, the polymer
composition each paper gives (2HHB α₂β₂, 1BRS three barnase–barstar pairs, 5CHA two three-chain molecules) against
the viewer's Stoichiometry line, chain by chain — and, since 2.54.0, metal coordination against the
`_struct_conn` `metalc` rows of 2HHB, 1CA2 and 1ATP (section 5: every row a metal line, the same atoms, the file's
distance to 0.01 Å, nothing else on those metals, with and without water; no haem pyrrole N in a hydrogen bond).
It prints a table and exits non-zero on any failure; CI runs it in the Chromium leg after `npm test`.

`plip-compare.py` lists PLIP's ligand hydrogen bonds, salt bridges and metal complexes for any mmCIF, for the
comparison in VALIDATION.md ("Ligand roles and metal coordination"). It is not part of the suite or CI; its
docstring says how to install PLIP offline-capable in a venv.

## Notes

- A step that fails only because Playwright timed out (a `TimeoutError`, or "Timeout … exceeded" in the message)
  is retried once and logged as `RETRY`; the summary counts these. Assertion failures are never retried, so a
  wrong answer still fails the run on the first attempt.
- An unhandled promise rejection (typically a `waitForEvent('download')` left behind by a click that timed out) is
  logged with the step it happened in and does not abort the run.
- A step that fails is followed by a recovery that puts the page back to the baseline, so one hung step does not
  fail the ten steps after it — see [Recovering from a failed step](#recovering-from-a-failed-step). A step's own
  `finally` is still where cleanup belongs.
- The suite fronts the viewer tab after the generated-report group; a headed engine otherwise leaves the report
  tab in front and clicks on the viewer hang.

- Most fixtures are synthetic (`fixtures.mjs`) — two-chain poly-alanine helices with
  pLDDT-like B-factors, generated from a seeded PRNG so runs are reproducible. No
  synthetic structure data is committed. The one exception is
  `fixtures/alphafold-db/`, a real AlphaFold Protein Structure Database download
  (CC-BY-4.0, see its README) used by the "AlphaFold DB entry" group.
- Timings assume software rendering. A supersampled export takes roughly 18 seconds
  under SwiftShader and under a second on a real GPU, so the render-blocking assertion
  is skipped when nothing blocks for more than 300 ms.
- `vendor/` and `node_modules/` are generated; both are git-ignored.

The suite opens the page with `?debug=1`, which exposes `window.__viewerDebug` (the 3Dmol viewer, the
atom picker and the displayed entries). Setting `PSV_DIAG=/path/to/screenshot.png` makes the suite save a
screenshot and print picking diagnostics at the start of the Annotate group.


The validation harness (`reference.py` + `validate.mjs`) also compares the Compare tab's contact map with
Biopython: `python3 reference.py <folder> <chain> <cutoff> [chainA chainB]` chooses the second chain with the
most contacts when it is not given.

## Hydrogen bonds and salt bridges (2.53.0)

The group `2.53.0: hydrogen bonds and salt bridges` (helpers prefixed `p53`) checks, on 1BRS: the
Interfaces columns (A–D 9 hydrogen bonds and 3 salt bridges, 8 and 4 with histidine charged), the exact
pair list through `__viewerDebug.polarInteractions`, the interface CSV's two new columns and the
interactions CSV; Show interactions (12 dashed records in the type colours, sticks on Asp39 · D, one undo
step, a second press adds nothing, Hide takes only A–D and leaves B–E and a hand-made measurement); the
residue card's tags, Copy column and Polar contacts at barstar Asp39; hand-made pairs (a Lys NZ 3.0 Å from
an Asp OD1 is one salt bridge and no hydrogen bond, a closed angle gives none, a proline N never donates,
with open-angle and alanine controls); the legend, the legend key text and the SVG (dashed lines and
legend line swatches in both colours), recolouring and Default, a scene round trip of `interaction`, and
Clear. One step checks J3-2: a nucleotide's pLDDT on the card and the marker is its C1′'s.
`validate.mjs` compares the interactions with `reference.py`'s, and `validate-experimental.mjs` with
PDBePISA's list for 1BRS.

The review's fixes (helpers prefixed `r53`; each step's name starts with its finding, so
`PSV_ONLY='\[r53'` runs them all, and each fails on the build before the fix): after Align visible and
Restore coordinates a bad-angle pair is still no hydrogen bond and the moved model's Interfaces table is
marked (B1); acetyl- and amide-capped ends make hydrogen bonds, not salt bridges, beside uncapped
controls (LB1); the histidine rule comes back with a scene, is a preference, and an old scene with a His
salt bridge says so (LB2); the comparison SVG's key names the lines in its panels only (LB3); one Show
interactions press styles the models once and a row's Remove still drops its sticks (LB4); sticks on
side chains and Cα, backbone only where it takes part (D3); a released model drops its caches (W2); a
free 3′ hydroxyl donates and OP3 is an anion (W3); 5 new lines beside 40 drawn keep their values (W4);
entities linked through shared sequences merge transitively (W5); comment lines in an mmCIF table
(W6); two hydrogen-bond colours renamed one at a time (W7). `r53Pdb`, `r53Put`, `r53Polar`, `r53Stick`
and `r53Moved` build the hand-made models and read the results.

Stress round 4's fixes (block `x4`, placed before the `confidence` group; `PSV_ONLY='\[x4'` runs them,
and each fails on 48808bd): an interaction line's editor has no Atoms picker and a scene record whose
atoms do not make its type loads plain, while a histidine salt bridge holds with the box off (FA4-1);
the histidine box re-derives drawn lines in one undo step, names what changed, keeps an edited line's
text, and leaves drawn counts equal to the table and to a second Polar contacts press (FA4-2); a hand
measurement over the same atoms is adopted and Hide gives it back (FA4-3); the Interfaces table does not
scroll sideways at 1400 and 600 px, its actions sit under the pair and inside the window, a real click on
Show works, and Hide follows what is drawn through undo (FA4-5/11/13); a salt-bridge-only pair is listed
at a 3.0 Å cutoff (FA4-6); no pair under 2.2 Å, pThr161's and ATP's phosphate salt bridges in the AURKA
model, and the interactions CSV's `plddt_a, plddt_b, pae_ab` (blank for 1BRS) (FA4-7, I1, I2); Polar
contacts' "beyond Within" count and Copy's atom-and-distance column (FA4-9, I3); the Dashed and Show value
statuses and a predicted line's pLDDT/PAE tooltip (FA4-12); a line to a hidden chain is not drawn, not
keyed, and its row says why (FC4-1). `x4Analyse`, `x4Row`, `x4Press`, `x4Records`, `x4Count`,
`x4Histidine` and `x4Pdb` are the block's own helpers (the `p53`/`r53` ones are declared later in the file).
## Stress round 4: comparing (2.53.0)

Fixer Y1's steps (helpers and names prefixed `y4`, so `PSV_ONLY='\[y4'` runs them; each fails on
48808bd): 1BRS against each barnase–barstar prediction under `fixtures/published/foldmetrics` pairs the
prediction with one complex of the crystal (A–D, B–E or C–F) under 2 Å and names the copy, in the table,
the matrix and with the prediction loaded first as the reference (FB4-1); 2HHB against itself with its
chains written D, C, B, A, and the ColabFold homodimer against a file holding two copies of it, both at
0 Å (FB4-1); a renamed model in the position readout, effect table and figure legend (FB4-2/13/14) and
in the sequence strip (FC4-21); the medoid button cleared with the matrix (FB4-6); a 6 × 6 contact map
PNG prints its title whole (FB4-10); several fit ranges, and an unreadable or absent region turning
Align visible off (FB4-20); Go to on a nucleotide lands on its C1′ (FB4-21). `y4Predictions`, `y4Model`,
`y4Rows`, `y4Reference` and `y4OneComplex` find the published models and read the alignment table.
Two older steps changed with the rule: *identical chains are re-paired by position* now pairs by chain
name first (sequence-aware pairing resolves the swapped copies itself, which it also checks), and the
5CHA–1BRS caution reads *large RMSD* alone at 31 % identity.
Stress round 4's figure fixes (fixer Z, helpers prefixed `z4`, steps named `[z4 FC4-…]`, so
`PSV_ONLY='\[z4'` runs them all, each failing on 48808bd): no text in an "8 pt" figure SVG under 8 pt and
the figure's legend and the standalone key SVG one drawing (FC4-5/6/7); a three-column built figure's
legends at 8 pt, never shrunk; no interaction value under the legend or over another at print size
(FC4-3); a value dragged to the frame's edge pulled inside (FC4-13); Download figure key for a built
figure — a block per distinct panel key with its letters, PNG, SVG and text (FC4-10); composite switches
unticked when they cannot be drawn (FC4-16); PAE and profile exports at the print plan naming every
model (FC4-8/11/12); the report's key and a hidden value drawn bare (FC4-9, FA4-4/8); a faded chain keyed
as its tint (FC4-2); keys for the spectrum, amino acids, residue type and plain distances (FC4-20/24); the
legend draft's "determined by" and per-panel colouring (FC4-17); the legend controls beside the key
(FC4-22); the estimate under a GPU cap (FC4-18); the checklist naming a small label (FC4-6); and the
composite key (FC4-10). `z4Fonts`, `z4LegendGroups`, `z4LabelBoxes`, `z4LegendBox` read the SVGs and
`z4Zip` opens a key ZIP with the page's own JSZip.

Stress round 4's integration (batch N, block `n4` after the `z4` block, steps named `[n4 …]`, so
`PSV_ONLY='\[n4'` runs them; each fails on c8a9dcb, the four fixers merged): a measurement with an end
on a hidden chain is left out alike of the screen, the SVG, the report, the figure legend sentence, the
methods text and the key (A); an adopted distance stays adopted through a saved and reopened scene (B1);
the methods text states the copy-set pairing, the key's text starter names an ensemble's models in full,
and the multi-view's panel menu does not prefix them twice (B2–B4); `A_2` in Go to and Fit on, and the
report's atoms keep the copy apart, for a PDB and an mmCIF (B5, B7); a share link matches an ensemble's
models by number (B6); the checklist counts chains sharing an Okabe–Ito colour (B8); the standalone RMSD
matrix at the chosen text size with its medoid ★ (B9); undo of a histidine redraw puts the box back (B10);
a point mutant is its wild type's entity (C2); built figures draw legends in a band — the wild-type/mutant
site figure, three panels in three schemes (one band, three keys), three in one scheme (one key under the
panels, centred) — with the figure key drawn from the same layout (C1); an older scene's entity rename
(C4); a multi-model file in a ZIP and a wrapped multi-model mmCIF each get an import note (C7). Set
`PSV_N4_OUT` to a folder to keep the figures the C1 step exports (`n4-site-figure.png`,
`n4-three-schemes.png`) for a person to look at. `n4Mutant` cuts 1BRS's barnase Arg59 to alanine;
`n4Legends`, `n4Images` and `n4LegendsOffImages` read a built figure's SVG. Five older steps changed with
the batch: `[z4 FC4-5]` (three panels with one key now share one legend), `[x4 FA4-1]` (the key lists plain
distances too — the decision that every drawn line is keyed), `[w4 FB4-19]` and *the legend text starter
names each colour…* (the text starter names models in full), and *the figure builder composes the ticked
views…* (the estimate leaves the legend band out, and the band adds to the figure's height).

## Ligand roles and metal coordination (2.54.0)

The group `c54: ligand hydrogen-bond roles and metal coordination (2.54.0)` (helpers prefixed `c54`;
`PSV_ONLY='\[c54'` runs its seven steps) checks: hand-made HETATM ligands — an ether, a tertiary N, a
nitrile N (1.24 Å, straight) and an N bonded to its own Fe make no hydrogen bond with an Asp O, a hydroxyl
does (as donor), a carboxylate makes a salt bridge with a Lys — and ions: Zn 2.3 Å from a Cys SG
coordinates, 2.9 Å does not, Na at 2.9 Å and a lone Pt ion at 2.5 Å do, a Cl ion does not (A); 2HHB's
four Fe – His NE2 lines at the `metalc` distances, no pyrrole hydrogen bond, Lys66–propionate a salt
bridge (B); the AlphaFold 3 Aurora A ATP site through the hook, the Interfaces **Metal** column and both
CSVs (C); Mpro–nirmatrelvir's eight hydrogen bonds and donors (D); a metal line through the status,
records, legend, key text, figure legend, methods, the SVG and the standalone key SVG, Figure labels and
a scene round trip (E); the card's Polar contacts on ATP drawing each Mg's whole coordination in one step
(F); an older scene and a false metal record (G). In a hand-made PDB, a two-letter element's atom name
must start in column 13 (`'ZN  '`), as deposited files write it, or 3Dmol reads `' NA '` as nitrogen.
Four older steps read the new columns: the 2.53.0 Interfaces step (table head, interface CSV header,
interactions CSV header) and `[x4 FA4-7 I1]` (17 columns; the 2.2 Å floor is not a metal line's).

## Continuous integration

`.github/workflows/tests.yml` runs on every push and pull request to `main`. A `playwright` job runs this
suite as a matrix over the three engines (`chromium`, `firefox`, `webkit`) — each runs `npm ci` and
`npx playwright install --with-deps <engine>` in `tests/`, then `npm test` with `PSV_BROWSER` set to that
engine. The three engines run in parallel and independently (`fail-fast: false`), so one engine failing
does not cancel the others; a superseded run on the same branch or PR is cancelled automatically. A
separate `validate-scripts` job does a quick sanity check that `fixtures.mjs` imports cleanly and that
`reference.py` compiles, without installing Playwright or Biopython. To read a failure, open the failed
job's log: each regression step prints its own name followed by `FAIL` when it fails, and the run ends with
a summary — look for `failed steps: none` (success) versus a list of the failing step names, plus any
`console error` lines the suite captured from the page.
