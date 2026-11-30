# Backlog

Known defects, warts and design questions deferred from a stress round: what is wrong, where it lives, why it waits.

## Round 4 (2.53.0) — not taken

- **Ideas on interactions.** Clashes (heavy atoms closer than their van der Waals contact); interactions
  compared between two models (which bonds a prediction keeps, loses or gains against a crystal); a
  per-residue hot-spot summary (each interface residue's bonds and buried area in one table); metal- and
  water-mediated bridges; a type filter on Show interactions (hydrogen bonds or salt bridges alone).
- **Measured atoms drawn as sticks (FC4-14).** After tutorial 6 the triad's two dashed lines end in empty
  space beside the ribbon: an offer (or a default) to draw the side chains of measured residues would make
  it a triad figure. Interaction lines already draw theirs; plain measurements do not.
- **Figure templates as files (FC4-23).** A saved template lives only in the browser's storage, not in a
  scene or session file, so it does not travel to a co-author's machine. Export and import of templates,
  or carrying them in the session.
- **Comparison figure at the chosen total width (FC4-26).** The comparison figure is columns × the chosen
  width (356 mm for two panels at 178 mm, as documented); a switch to fit the whole figure to the chosen
  width would give a journal-ready file without resizing.
- **Captions cut to three lines (FC4-27).** A built figure's caption past three lines ends in an
  ellipsis (the status says so); offering the full text in the drafted figure legend, or a short-caption
  field, would keep the number the reader needs.
- **The standalone key stops at "+N more" too (FB4-17), on purpose.** With thirty entities the key image
  lists nineteen and "+11 more", while the text starter names all thirty. The owner's rule is that the
  embedded and the standalone key match exactly, so both keep "+N more"; the full list is the text
  starter's. Revisit only with a rule that allows the two to differ.
- **Compare against each copy (FB4-18, full form).** The alignment row now names the copy set used and
  the RMSD of every copy set tried; a row per reference copy set (the best copy and the spread across
  copies as a table, with its own CSV) is not built.
- **Multi-model files that are still read as one.** A multi-model PDB or mmCIF inside a ZIP is read as
  one model (the first, for a PDB; every model's atoms together, for an mmCIF), and an mmCIF whose
  atom_site rows wrap across lines (or hold a text field) is not split by model. Each now gets an import
  note; splitting them needs the archive reader to go through addStructureFile, and a tokenising split.
- **Make site figure and Compare these positions hold the page for several seconds on a software
  renderer** — the work is synchronous (the neighbourhood search, the saved views, the faded copies). A
  yield between models or positions, with the busy badge, would keep the page responsive.

## Round 3 — Fixer J (loading, compare, annotate)

- **J3-4** · The sequence strip's pLDDT colour for a nucleotide still reads its P's pLDDT, while the strip hint, the card, Composition, the FASTA and the profile read C1′ (FA-15, J3-2) · found while fixing J3-2 in 2.53.0; the strip's colour function is shared with the view's per-atom colouring, so changing it is a separate decision.

## Round 3 — Fixer I (publish, export, share)

- **The report's domain and data colours ignore insertion codes.** Domain records and per-residue data
  name residues by number, and the report looks them up by `chain|resi`, so a domain over 100 colours
  100A and 100B too. That matches the viewer's rule for records without codes (decision 5: a record
  without `icodes` takes every code of its number), so it waits for that rule to change.
- **A report of a model never drawn parses it once more.** `reportAtomNotes` (35) reads an unviewed
  archive model on the export surface to carry its insertion codes and polymer HETATM residues; a
  report of forty unviewed models parses forty files. Fine at today's sizes; measure if reports of
  large archives become slow.
