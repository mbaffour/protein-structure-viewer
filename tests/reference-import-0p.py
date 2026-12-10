"""Compute an independent pairwise Cα least-squares RMSD with NumPy."""
import json
import sys
import numpy as np

data = json.load(open(sys.argv[1]))

def trace(side):
    coords = {
        line[22:26].strip() + line[26].strip(): [float(line[i:i+8]) for i in (30, 38, 46)]
        for line in side["pdb"].splitlines()
        if line.startswith("ATOM  ") and line[12:16].strip() == "CA"
    }
    return np.array([coords[label] for label in side["labels"]])

path = np.array(data["path"])
p = trace(data["query"])[path[:, 0]]
q = trace(data["target"])[path[:, 1]]
p -= p.mean(axis=0)
q -= q.mean(axis=0)
u, _, vt = np.linalg.svd(q.T @ p)
correction = np.eye(3)
correction[-1, -1] = np.linalg.det(u @ vt)
fit = q @ (u @ correction @ vt)
print(float(np.sqrt(np.mean(np.sum((fit - p) ** 2, axis=1)))))
