"""PLIP (Salentin et al. 2015, Nucleic Acids Res. 43, W443) as an independent reference for the
viewer's ligand interactions and metal coordination (VALIDATION.md, "Ligand roles and metal
coordination"). PLIP adds hydrogens with Open Babel and uses its own distance and angle criteria, so
residue and atom pairs are compared, not distances. Offline; not part of the suite.

    python3 -m venv plip-venv && plip-venv/bin/pip install openbabel-wheel biopython lxml numpy
    plip-venv/bin/pip install --no-deps plip      # plip asks for the source build of openbabel
    plip-venv/bin/python tests/plip-compare.py tests/fixtures/experimental/2hhb.cif ...

For each mmCIF given: the file is written as PDB (Biopython) into a temporary folder and every
ligand's hydrogen bonds, salt bridges and metal complexes are printed, one per line, as
chain:resi:atom pairs."""
import os
import sys
import tempfile
import warnings

warnings.filterwarnings('ignore')
from Bio.PDB import MMCIFParser, PDBIO
from plip.structure.preparation import PDBComplex


def name(atom):
    residue = atom.GetResidue()
    return '%s:%d:%s' % (residue.GetChain(), residue.GetNum(), residue.GetAtomID(atom).strip())


for path in sys.argv[1:]:
    print('==', os.path.basename(path))
    with tempfile.TemporaryDirectory() as folder:
        pdb = os.path.join(folder, 'structure.pdb')
        writer = PDBIO()
        writer.set_structure(MMCIFParser(QUIET=True).get_structure('x', path))
        writer.save(pdb)
        cwd = os.getcwd(); os.chdir(folder)
        try:
            complex_ = PDBComplex(); complex_.load_pdb(pdb); complex_.analyze()
        finally:
            os.chdir(cwd)
    for key, site in sorted(complex_.interaction_sets.items()):
        for bond in site.hbonds_ldon + site.hbonds_pdon:
            print('hbond', key, name(bond.d.OBAtom), name(bond.a.OBAtom), round(bond.distance_ad, 2))
        for bridge in site.saltbridge_lneg + site.saltbridge_pneg:
            print('salt', key, ' '.join(name(atom.OBAtom) for atom in bridge.positive.atoms), '|', ' '.join(name(atom.OBAtom) for atom in bridge.negative.atoms), round(bridge.distance, 2))
        for metal in site.metal_complexes:
            print('metal', key, name(metal.metal.OBAtom), name(metal.target.atom.OBAtom), round(metal.distance, 2), metal.location)
