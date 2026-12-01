  /* ---------- Sequences ---------- */

  const nucleotides = { DA: 'A', DC: 'C', DG: 'G', DT: 'T', DU: 'U', A: 'A', C: 'C', G: 'G', U: 'U', I: 'I' };
  function residueLetter(resn) {
    const code = String(resn || '').toUpperCase().trim();
    /* A modified residue (TPO, MSE …) is written as its parent's letter, as the PDB's own sequence
       records write it (03b); one with no known parent is X. */
    const parent = modifiedResidueParents[code];
    return aminoAcids[code] || nucleotides[code] || (parent && (aminoAcids[parent] || nucleotides[parent])) || 'X';
  }

  /* The observed residue numbers of a chain as ranges, "3-63,66-89", when its numbering has a gap (a loop
     the model leaves out, a disordered end) — '' when it runs unbroken. The letters are the observed
     residues joined, so the header is where a reader sees that 64–65 are missing from …QLTGAES…. */
  function observedRanges(residues) {
    const ranges = []; let start = null; let previous = null;
    residues.forEach(atom => {
      const number = Number(atom.resi);
      if (start !== null && number - previous > 1) { ranges.push([start, previous]); start = null; }
      if (start === null) start = number;
      previous = number;
    });
    if (start !== null) ranges.push([start, previous]);
    return ranges.length > 1 ? ranges.map(([from, to]) => (from === to ? String(from) : from + '-' + to)).join(',') : '';
  }

  function fastaText(entries) {
    const records = [];
    entries.forEach(entry => residueRows(entry).forEach(row => {
      const sequence = row.residues.map(atom => residueLetter(atom.resn)).join('');
      const confidence = entry.scores.length ? mean(row.residues.map(atom => residueConfidence(entry, atom))) : null;
      const gaps = observedRanges(row.residues);
      const header = '>' + displayName(entry).replace(/\s+/g, '_') + (row.chain ? '|chain_' + row.chain : '') + ' length=' + sequence.length + (gaps ? ' observed=' + gaps : '') + (confidence === null ? '' : ' mean_pLDDT=' + confidence.toFixed(1));
      records.push(header + '\n' + (sequence.match(/.{1,60}/g) || ['']).join('\n'));
    }));
    return records.join('\n') + '\n';
  }

  function downloadFasta() {
    const entries = displayedEntries().filter(entry => entry.model);
    if (!entries.length) { announce('Show at least one model first', 'error'); return; }
    downloadBlob(fastaText(entries), 'text/plain', 'sequences.fasta');
    updateStatus('FASTA for ' + entries.length + ' model' + (entries.length === 1 ? '' : 's') + ' downloaded');
  }

