"""Recorded human movement (Carnegie Mellon, free also for commercial use; list in sources.txt, terms in README.md).

  PY=/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13   (has numpy)
  $PY -I blender/mocap/mocap.py                 one full stride of every run as cycles/<clip>.json, and its numbers
  $PY -I blender/mocap/mocap.py 35_17,127_07 48   the same for some clips, 48 pictures per stride

Everything comes out in metres and seconds in the game's axes: x right, y up, he moves towards -z.
"""
import json, math, os, re, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); UNIT = 0.0254 / 0.45  # the library's own unit
SLOW = ('141', '143')  # recorded with 60 pictures a second although the files say 120: at 120 they would take 340 steps a minute


def rot(axis, d):
    c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); o, i = np.zeros_like(c), np.ones_like(c)
    m = {'X': [[i, o, o], [o, c, -s], [o, s, c]], 'Y': [[c, o, s], [o, i, o], [-s, o, c]], 'Z': [[c, -s, o], [s, c, o], [o, o, i]]}[axis]
    return np.moveaxis(np.array(m), [0, 1], [-2, -1])


class Clip:
    """P[name] frames x 3 positions, R[name] frames x 3 x 3 turns in the world, dt seconds per picture."""
    def __init__(self, name, dt=None):
        self.name = name; text = open(f'{HERE}/bvh/{name}.bvh', errors='replace').read(); head, body = text.split('MOTION')
        J, stack, cur = [], [], None
        for line in head.splitlines():
            w = line.split()
            if not w: continue
            if w[0] in ('ROOT', 'JOINT'): cur = dict(n=w[1], p=stack[-1] if stack else None, ch=[]); J.append(cur)
            elif w[0] == 'End': cur = dict(n=(stack[-1]['n'] + 'End'), p=stack[-1], ch=[]); J.append(cur)
            elif w[0] == '{': stack.append(cur)
            elif w[0] == '}': stack.pop()
            elif w[0] == 'OFFSET': cur['o'] = np.array([float(x) for x in w[1:4]])
            elif w[0] == 'CHANNELS': cur['ch'] = w[2:]
        rows = [l.split() for l in body.splitlines()[1:] if l.strip() and not re.match(r'\s*Frame', l)]
        M = np.array(rows, float)[1:]  # the first picture is an added T-pose
        self.dt = dt or (1 / 60 if name[:3] in SLOW else 1 / 120); self.P, self.R, self.J = {}, {}, J; k = 0
        for j in J:
            t = np.tile(j['o'], (len(M), 1)); r = np.tile(np.eye(3), (len(M), 1, 1))
            for c in j['ch']:
                if c.endswith('position'): t[:, 'XYZ'.index(c[0])] = M[:, k] + (0 if j['p'] is None else 0)
                else: r = r @ rot(c[0], M[:, k])
                k += 1
            if j['p'] is None: self.P[j['n']], self.R[j['n']] = t, r
            else: q = j['p']['n']; self.P[j['n']] = self.P[q] + np.einsum('nij,nj->ni', self.R[q], t); self.R[j['n']] = self.R[q] @ r
        for n in self.P: self.P[n] = self.P[n] * UNIT
        self.n = len(M)

    def face(self):
        """Turn the clip so that he moves towards -z, and put the floor at 0."""
        h = self.P['Hips']; d = h[-1] - h[0]; a = math.degrees(math.atan2(d[0], -d[2])); m = rot('Y', np.array(a))
        for n in self.P: self.P[n] = self.P[n] @ m.T; self.R[n] = m @ self.R[n]
        o = np.array([self.P['Hips'][:, 0].mean(), min(np.percentile(self.P[s + 'ToeBase'][:, 1], 3) for s in ('Left', 'Right')), 0])
        for n in self.P: self.P[n] = self.P[n] - o
        return self


def angle(a, b): return np.degrees(np.arccos(np.clip((a * b).sum(-1) / np.linalg.norm(a, axis=-1) / np.linalg.norm(b, axis=-1), -1, 1)))
def knee(c, s): return angle(c.P[s + 'Leg'] - c.P[s + 'UpLeg'], c.P[s + 'Foot'] - c.P[s + 'Leg'])
def thigh(c, s): v = c.P[s + 'Leg'] - c.P[s + 'UpLeg']; return np.degrees(np.arctan2(-v[:, 2], -v[:, 1]))


def quat(m):
    q = np.empty(4); t = np.trace(m)
    if t > 0: k = math.sqrt(t + 1) * 2; q[:] = [(m[2, 1] - m[1, 2]) / k, (m[0, 2] - m[2, 0]) / k, (m[1, 0] - m[0, 1]) / k, k / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, l = (i + 1) % 3, (i + 2) % 3; k = math.sqrt(1 + m[i, i] - m[j, j] - m[l, l]) * 2; q[i] = k / 4; q[j] = (m[j, i] + m[i, j]) / k; q[l] = (m[l, i] + m[i, l]) / k; q[3] = (m[l, j] - m[j, l]) / k
    return q


KEEP = lambda k: not re.search('Finger|Thumb|Index', k)


def cycle(name, n=32):
    """One stride, n pictures from LEFT foot down to left foot down again, closed so that it repeats without a jump.
    The clips are short, so the cut is made where the pose repeats best, not at a foot; the start is moved to the foot afterwards."""
    c = Clip(name).face(); h = c.P['Hips']; K = [k for k in c.P if KEEP(k)]; X = np.stack([c.P[k] - h for k in K], 1); V = np.gradient(X, c.dt, axis=0) * 0.05; W = np.concatenate([X, V], 1); best = (9,)
    for a in range(1, c.n - 2):
        for b in range(a + int(0.54 / c.dt), min(c.n - 1, a + int(0.86 / c.dt)) + 1):
            if h[a, 2] - h[b, 2] > 2.2 * (b - a) * c.dt: best = min(best, (float(np.sqrt(((W[a] - W[b]) ** 2).sum(-1)).mean()), a, b))
    if len(best) < 3: return None
    if best[0] > 0.036: return best[0]  # he starts, stops or turns: no steady stride
    miss, a, b = best; T = (b - a) * c.dt; m = 384; u = np.arange(m) / m
    def loop(v):
        x = a + u * (b - a); i = x.astype(int); f = (x - i)[:, None]; return v[i] * (1 - f) + v[np.minimum(i + 1, c.n - 1)] * f - u[:, None] * (v[b] - v[a])
    rel = {k: loop(c.P[k] - h) for k in K}; hip = loop(h); hip -= [hip[:, 0].mean(), 0, hip[:, 2].mean()]; Q = {}; step = np.linalg.norm((h[b] - h[a])[[0, 2]])
    for k in K:
        if k.endswith('End'): continue
        q = np.array([quat(x) for x in c.R[k]])
        for t in range(1, len(q)): q[t] *= 1 if q[t] @ q[t - 1] >= 0 else -1
        z = loop(q); Q[k] = z / np.linalg.norm(z, axis=1)[:, None]
    def down(s):
        y = lambda k: rel[s + k][:, 1] + hip[:, 1]; ball, ankle = y('ToeBase'), y('Foot'); on = np.minimum(ball - ball.min(), ankle - ankle.min()) < 0.025; far = rel[s + 'Foot'][:, 2]; mid = next(i for i in np.argsort(np.where(on, abs(far), 9)))
        i = j = mid
        while on[(i - 1) % m] and mid - i < m // 2: i -= 1
        while (on[(j + 1) % m] or ball[(j + 1) % m] - ball.min() < 0.035) and j - mid < m // 2: j += 1
        return i, j
    (l0, l1), (r0, r1) = down('Left'), down('Right'); roll = lambda v: np.roll(v, -(l0 % m), axis=0)[np.arange(n) * m // n]; ph = lambda x: round(((x - l0) / m) % 1, 3)
    P = {k: roll(v) for k, v in rel.items()}; D = type('D', (), {})(); D.P, D.dt = {k: np.roll(v, -(l0 % m), axis=0) for k, v in rel.items()}, T / m; e = (l1 - l0) % m or m - 1; k = knee(D, 'Left'); t = thigh(D, 'Left'); N = D.P['Neck']; f = D.P['LeftFoot'][:, 2]
    info = dict(clip=name, pictures=n, seconds=round(T, 3), speed=round(float(step / T), 2), miss=round(miss, 3), leg=round(float(np.linalg.norm(D.P['LeftLeg'][0] - D.P['LeftUpLeg'][0]) + np.linalg.norm(D.P['LeftFoot'][0] - D.P['LeftLeg'][0])), 3), leftDown=0, leftUp=ph(l1), rightDown=ph(r0), rightUp=ph(r1),
                stride=step, footAhead=-f[0], footBehind=f[e], kneeDown=k[0], kneeSupport=k[:e].max(), kneeOff=k[e], kneeSwing=k.max(), thighUp=t.max(), thighBack=t.min(), bounce=np.ptp(hip[:, 1]), lean=np.degrees(np.arctan2(-N[:, 2], N[:, 1])).mean(), pelvisTurn=np.ptp(yaw(D.P['LeftUpLeg'] - D.P['RightUpLeg'])), shoulderTurn=np.ptp(yaw(D.P['LeftArm'] - D.P['RightArm'])))
    info = {k: round(float(v), 3) if isinstance(v, (float, np.floating)) else v for k, v in info.items()}
    return dict(info, hips=np.round(roll(hip), 4).tolist(), fromHips={k: np.round(v, 4).tolist() for k, v in P.items()}, turn={k: np.round(roll(v), 4).tolist() for k, v in Q.items()})


def yaw(v): return np.degrees(np.arctan2(v[:, 2], -v[:, 0]))


if __name__ == '__main__':
    os.makedirs(f'{HERE}/cycles', exist_ok=True); names = sys.argv[1].split(',') if len(sys.argv) > 1 else sorted(f[:-4] for f in os.listdir(f'{HERE}/bvh') if f[:-4] not in ('111_03', '140_01', '140_02', '143_03'))
    for w in names:
        q = cycle(w, int(sys.argv[2]) if len(sys.argv) > 2 else 32)
        if isinstance(q, dict): json.dump(q, open(f'{HERE}/cycles/{w}.json', 'w')); print(' '.join(f'{k}={v}' for k, v in q.items() if k not in ('hips', 'fromHips', 'turn', 'pictures', 'leftDown')))
        else: print(w, 'has no steady stride', f'(the pose repeats only within {q * 100:.0f} cm)' if q else '')
