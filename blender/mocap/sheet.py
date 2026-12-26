"""Stick figures. sheet.py out.svg run 09_01,35_17 [pictures]   |   sheet.py out.svg clip 111_03 [pictures] [from] [to]
Right side red, left side blue, body black; seen from his left side (top row) and from the front (below)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mocap import Clip, HERE
B = [('Hips', 'Spine'), ('Spine', 'Neck'), ('Neck', 'Head'), ('Head', 'HeadEnd')]; L = ['UpLeg', 'Leg', 'Foot', 'ToeBase', 'ToeBaseEnd']; A = ['Arm', 'ForeArm', 'Hand']
def bones():
    for a, b in B: yield a, b, '#222', 5
    for s, c in (('Right', '#d33'), ('Left', '#26c')):
        yield 'Hips', s + 'UpLeg', c, 4; yield 'Neck', s + 'Arm', c, 4
        for q in (L, A):
            for a, b in zip(q, q[1:]): yield s + a, s + b, c, 4
out, kind, names, *r = sys.argv[1:]; n = int(r[0]) if r else 8; o = []; W, H = 190, 240; y = 0
for w in names.split(','):
    if kind == 'run': q = json.load(open(f'{HERE}/cycles/{w}.json')); m = q['pictures']; hip = np.array(q['hips']); P = {k: np.array(v) + hip for k, v in q['fromHips'].items()}; I = [i * m // n for i in range(n)]; cap = f"{w}  {q['speed']} m/s  {q['seconds']} s"; T = [f"{i / m:.2f}" for i in I]
    else: c = Clip(w).face(); lo = float(r[1]) if len(r) > 1 else 0; hi = float(r[2]) if len(r) > 2 else c.n * c.dt; I = [min(c.n - 1, int((lo + (hi - lo) * i / n) / c.dt)) for i in range(n)]; P = c.P; cap = w; T = [f"{i * c.dt:.2f} s" for i in I]
    g = min(P[s + 'ToeBase'][:, 1].min() for s in ('Left', 'Right')); o.append(f'<text x="6" y="{y + 16}" font-size="14" font-family="Menlo">{cap}</text>')
    for view in (0, 1):
        for x, i in enumerate(I):
            h = P['Hips'][i]; f = (lambda p: ((p[2] - h[2]) * 105 + W * (x + 0.5), y + H - 18 - (p[1] - g) * 105)) if view == 0 else (lambda p: (-(p[0] - h[0]) * 105 + W * (x + 0.5), y + H - 18 - (p[1] - g) * 105))
            o.append(f'<line x1="{W * x + 8}" x2="{W * (x + 1) - 8}" y1="{y + H - 16}" y2="{y + H - 16}" stroke="#bbb"/>')
            for a, b, c0, t in bones(): (x1, y1), (x2, y2) = f(P[a][i]), f(P[b][i]); o.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{c0}" stroke-width="{t}" stroke-linecap="round"/>')
            if view == 0: o.append(f'<text x="{W * x + 80}" y="{y + 34}" font-size="12" fill="#777" font-family="Menlo">{T[x]}</text>')
        y += H
open(out, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W * n}" height="{y}" viewBox="0 0 {W * n} {y}"><rect width="100%" height="100%" fill="#fff"/>' + ''.join(o) + '</svg>')
