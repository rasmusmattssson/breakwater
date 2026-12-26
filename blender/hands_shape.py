# The shape of the gloved hand as one distance field, written with numpy. Everything is in the game's hand space:
# metres, wrist at the origin, fingers along -Z, back of the hand +Y, thumb towards -X (right hand), half closed.
import json, math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SK = json.load(open(os.path.join(HERE, 'hands-bones.json')))   # written by tools/hands/dump.mjs from src/weapons/hands.js
W = [np.array(b['w'], float).reshape(4, 4).T for b in SK['bones']]; INV = [np.linalg.inv(m) for m in W]; LEN = [b['len'] for b in SK['bones']]
mm = .001
bone = lambda c, j: 2 + c * 3 + j
def to_local(b, P): m = INV[b]; return P @ m[:3, :3].T + m[:3, 3]
def to_world(b, P): m = W[b]; return np.asarray(P, float) @ m[:3, :3].T + m[:3, 3]
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def cone(P, a, b, ra, rb):
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; h = np.clip((P - a) @ d / (d @ d), 0, 1)
    return np.linalg.norm(P - a - h[:, None] * d, axis=1) - (ra + (rb - ra) * h)
def ellipsoid(q, w, h, l):
    """First-order distance to an ellipsoid with half sizes per point."""
    a = np.stack([q[:, 0] / w, q[:, 1] / h, q[:, 2] / l], 1); k0 = np.linalg.norm(a, axis=1); k1 = np.sqrt((q[:, 0] / w ** 2) ** 2 + (q[:, 1] / h ** 2) ** 2 + (q[:, 2] / l ** 2) ** 2)
    return np.where(k1 > 1e-9, k0 * (k0 - 1) / np.maximum(k1, 1e-9), -np.minimum(w, h))
def rbox(q, h, r):
    d = np.abs(q) - (np.asarray(h) - r); return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r

# half width, height above the bone and below it along each phalanx, millimetres (t = 0, .25, .5, .75, 1)
T5 = np.array([0, .25, .5, .75, 1])
PROF = [
    [([10.6, 10.1, 9.8, 9.7, 9.9], [10.3, 9.6, 9.1, 9.1, 9.7], [9.8, 10.5, 10.7, 9.9, 9.0]), ([9.9, 9.4, 9.1, 9.0, 9.1], [9.7, 8.9, 8.4, 8.4, 8.8], [9.0, 9.7, 9.8, 9.1, 8.3]), ([9.1, 8.8, 8.6, 8.1, 6.9], [8.8, 8.1, 7.6, 7.0, 5.8], [8.3, 9.2, 9.6, 8.9, 7.0])],
    [([15.5, 14.6, 13.2, 12.2, 11.7], [14.0, 12.6, 11.4, 11.0, 11.2], [15.0, 14.6, 13.4, 12.2, 11.4]), ([11.7, 11.0, 10.6, 10.5, 10.7], [11.2, 10.2, 9.6, 9.6, 10.1], [11.4, 11.6, 11.2, 10.4, 10.0]), ([10.7, 10.6, 10.3, 9.4, 7.9], [10.1, 9.1, 8.4, 7.7, 6.3], [10.0, 11.0, 11.3, 10.3, 7.8])],
]
SCALE = [1.0, 1.02, .97, .885, 1.0]
def cubic(t, y):
    """Smooth curve through five evenly spaced values."""
    y = np.asarray(y, float); m = np.empty(5); m[1:-1] = (y[2:] - y[:-2]) / 2; m[0] = y[1] - y[0]; m[-1] = y[-1] - y[-2]
    x = np.clip(t, 0, 1) * 4; i = np.minimum(x.astype(int), 3); u = x - i; u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * m[i] + (-2 * u3 + 3 * u2) * y[i + 1] + (u3 - u2) * m[i + 1]

def phalanx(P, c, j, grow=0.0):
    q = to_local(bone(c, j), P); L = LEN[bone(c, j)]; t = -q[:, 2] / L; tc = np.clip(t, 0, 1); w, u, d = PROF[c == 4][j]; s = SCALE[c] * mm
    h = np.where(q[:, 1] > 0, cubic(tc, u), cubic(tc, d)) * s + grow; w = cubic(tc, w) * s + grow
    q = q.copy(); q[:, 2] = np.where(t < 0, q[:, 2], np.where(t > 1, q[:, 2] + L, 0)); l = np.where(t > 1, (w + h) * (.52 if j == 2 else .5), (w + h) / 2)
    return ellipsoid(q, w, h, l)
def finger(P, c, grow=0.0):
    d = phalanx(P, c, 0, grow)
    for j in (1, 2): d = smin(d, phalanx(P, c, j, grow), 3.2 * mm)
    return d

META = [((-.0150, -.0010, -.004), -.0010), ((-.0050, .0000, -.004), .0010), ((.0060, .0000, -.004), .0000), ((.0150, -.0010, -.004), -.0030)]
def palm(P, grow=0.0):
    at = [np.array(SK['fingers'][i]['at']) for i in range(4)]; d = np.full(len(P), 1.0); k = 11 * mm
    for i in range(4): d = smin(d, cone(P, META[i][0], at[i] + [0, META[i][1] - .0012, .001], 16.0 * mm, [12.2, 12.6, 12.0, 11.0][i] * mm), k)
    d = smin(d, rbox(P - [.0, -.0030, -.056], (.0355, .0125, .036), 10 * mm), k)
    d = smin(d, cone(P, (-.0170, -.0110, -.010), (-.0390, -.0140, -.050), 15.5 * mm, 12.0 * mm), k)       # thumb muscle
    d = smin(d, cone(P, (.0190, -.0095, -.012), (.0290, -.0085, -.066), 14.5 * mm, 11.8 * mm), k)          # little-finger muscle
    # wrist: two rods side by side that run on into the sleeve
    d = smin(d, smin(cone(P, (-.0085, -.0020, .120), (-.0085, -.0020, -.006), 18.6 * mm, 17.6 * mm), cone(P, (.0085, -.0020, .120), (.0085, -.0020, -.006), 18.6 * mm, 17.6 * mm), 8 * mm), 14 * mm)
    return d - grow
def webs(P):
    """Skin between neighbouring fingers, reaching almost halfway up the first joint, and the saddle between thumb and index finger."""
    d = np.full(len(P), 1.0)
    for i in range(3):
        a = (to_world(bone(i, 0), [[0, -.0020, .002]]) + to_world(bone(i + 1, 0), [[0, -.0020, .002]]))[0] / 2; L = (LEN[bone(i, 0)] + LEN[bone(i + 1, 0)]) / 2
        b = (to_world(bone(i, 0), [[0, -.0030, -L * .36]]) + to_world(bone(i + 1, 0), [[0, -.0030, -L * .36]]))[0] / 2; d = np.minimum(d, cone(P, a, b, 9.0 * mm, 5.2 * mm))
    a = to_world(bone(4, 0), [[.004, 0, -LEN[bone(4, 0)] * .55]])[0]; b = np.array([-.031, -.004, -.074]); d = np.minimum(d, smin(cone(P, a, b, 8.0 * mm, 7.6 * mm), cone(P, (a * .55 + b * .45) + [.006, 0, .010], (a * .4 + b * .6) + [.004, 0, .006], 9 * mm, 8.6 * mm), 8 * mm))
    return d
def hand(P):
    d = palm(P); f = np.full(len(P), 1.0)
    for c in range(4): f = np.minimum(f, finger(P, c))
    w = webs(P); d = smin(d, w, 9 * mm); d = smin(d, f, 7.5 * mm); return smin(d, finger(P, 4), 11 * mm)

# ---------- padding on the back: knuckles, finger segments, thumb ----------
def frame_of(b): return W[b]
PADS = []   # (4x4 local-to-world, half size, corner radius, groove spacing)
def _pad(M, at, h, r, groove): T = np.eye(4); T[:3, 3] = np.array(at) * mm; PADS.append((np.linalg.inv(M @ T), np.array(h) * mm, r * mm, groove * mm))
for _c in range(4):
    _k = SCALE[_c]; _t = math.radians(18); _R = W[bone(_c, 0)].copy(); _R[:3, :3] = _R[:3, :3] @ np.array([[1, 0, 0], [0, math.cos(_t), -math.sin(_t)], [0, math.sin(_t), math.cos(_t)]])   # halfway between hand and finger
    _pad(_R, (0, 10.6 * _k, .5), (8.3 * _k, 3.6, 9.4), 3.4, 4.6)      # over the knuckle
    _pad(W[bone(_c, 0)], (0, 9.3 * _k, -LEN[bone(_c, 0)] * 560), (6.6 * _k, 2.7, 8.2 * _k), 2.6, 4.4)
    _pad(W[bone(_c, 1)], (0, 8.6 * _k, -LEN[bone(_c, 1)] * 520), (5.8 * _k, 2.1, 5.2 * _k), 2.0, 99)
_pad(W[bone(4, 1)], (0, 9.8, -LEN[bone(4, 1)] * 480), (7.0, 2.9, 8.6), 2.8, 4.4)
def pads(P):
    """Distance to the nearest pad, its groove depth 0..1."""
    d = np.full(len(P), 1.0); g = np.zeros(len(P))
    for M, h, r, sp in PADS:
        q = P @ M[:3, :3].T + M[:3, 3]; near = np.linalg.norm(q, axis=1) < .030
        if not near.any(): continue
        e = np.full(len(P), 1.0); e[near] = rbox(q[near], h, r); m = e < d; d = np.where(m, e, d)
        z = q[:, 2] / sp; g = np.where(m, np.exp(-(((z - np.round(z - .5) - .5) * sp / (.55 * mm)) ** 2)) * (np.abs(q[:, 2]) < h[2] - 1.6 * mm), g)
    return d, g
def glove(P): return smin(hand(P), pads(P)[0], 1.3 * mm)

# ---------- places on the glove: along each finger, round it, and where the panels meet ----------
def noise3(P, f, seed=0):
    """Smooth noise -1..1."""
    r = np.random.RandomState(seed + 7).rand(32, 32, 32).astype(np.float32); q = P * f + 100.37 + seed * 3.1; i = np.floor(q).astype(int); u = q - i; u = u * u * u * (u * (u * 6 - 15) + 10); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + r[(i[:, 0] + a) % 32, (i[:, 1] + b) % 32, (i[:, 2] + c) % 32] * np.where(a, u[:, 0], 1 - u[:, 0]) * np.where(b, u[:, 1], 1 - u[:, 1]) * np.where(c, u[:, 2], 1 - u[:, 2])
    return o * 2 - 1
def fbm(P, f, seed=0, n=3): return sum(noise3(P, f * 2.07 ** k, seed + k) * .5 ** k for k in range(n)) / (2 - .5 ** (n - 1))
def ridged(P, f, seed=0): return 1 - np.abs(noise3(P, f, seed)) * 2

def along(P, c):
    """Distance along finger c from its knuckle, angle round it (0 = back, + = little-finger side), radius."""
    Ls = [LEN[bone(c, j)] for j in range(3)]; s = np.zeros(len(P)); x = np.zeros(len(P)); y = np.zeros(len(P)); rest = np.ones(len(P)); o = 0
    for j in range(3):
        q = to_local(bone(c, j), P)
        if j < 2: b = bone(c, j + 1); n_ = -W[bone(c, j)][:3, 2] - W[b][:3, 2]; n_ /= np.linalg.norm(n_); k = st(-.0025, .0025, (P - W[b][:3, 3]) @ n_)
        else: k = np.zeros(len(P))
        w = rest * (1 - k); s += w * (o + (-q[:, 2] if j in (0, 2) else np.clip(-q[:, 2], -.004, Ls[j] + .004))); x += w * q[:, 0]; y += w * q[:, 1]; rest = rest * k; o += Ls[j]
    return s, np.arctan2(x, y), np.hypot(x, y)
def places(P):
    """Everything the panels, seams and creases are drawn from."""
    D = np.stack([palm(P)] + [finger(P, c) for c in range(5)], 1); soft = np.array([2.6, 1.6, 1.6, 1.6, 1.6, 4.0]) * mm; C = np.exp(-(D - D.min(1, keepdims=True)) / soft); C /= C.sum(1, keepdims=True)
    S, A, R = [np.stack(v, 1) for v in zip(*[along(P, c) for c in range(5)])]
    side = [1.13, 1.13, 1.13, 1.13, 1.05]; G = R * (np.abs(A) - np.array(side)); tot = np.array([sum(LEN[bone(c, j)] for j in range(3)) for c in range(5)]); cap = tot - np.array([12.5, 12.5, 12.5, 11, 15]) * mm
    x, y, z = P.T; edge = -.0045 + .0035 * st(.0, -.03, x) ; Gp = (edge - y) * 1.15                 # palm: the seam runs round the sides of the hand
    K = C[:, 0] * Gp + (C[:, 1:] * smax(G, S - cap, 2.5 * mm)).sum(1)
    return dict(D=D, C=C, S=S, A=A, R=R, K=K, cap=cap, tot=tot)
PANEL = ((.0015, -.0445), (.0275, .0255), .0095)
def panel(P):
    """Knitted field on the back of the hand: distance to its rounded outline (negative inside), only on the back."""
    (cx, cz), (hx, hz), r = PANEL; q = np.stack([np.abs(P[:, 0] - cx - .10 * (P[:, 2] - cz)) - (hx - .10 * (P[:, 2] + .02)) + r, np.abs(P[:, 2] - cz) - hz + r], 1); d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    return np.maximum(d, (-.002 - P[:, 1]) * 2)
def patch_palm(P):
    """Sewn-on second layer of leather across the palm and up over the thumb web."""
    q = np.stack([np.abs(P[:, 0] + .001) - .0255 + .012, np.abs(P[:, 2] + .053) - .0270 + .012], 1); d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .012
    return np.maximum(d, (P[:, 1] + .004) * 2)

def surface(f, lo, hi, h):
    """Surface nets on a sparse grid. Returns points and quads facing outwards."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; B = 6; val = np.ones(n, np.float32)
    bx = [np.arange(0, n[i], B) for i in range(3)]; g = np.stack(np.meshgrid(*bx, indexing='ij'), -1).reshape(-1, 3); c = f(lo + (g + B / 2) * h); near = np.abs(c) < B * h * 1.35
    for i in np.where(c < 0)[0]:
        if not near[i]: x, y, z = g[i]; val[x:x + B, y:y + B, z:z + B] = -1
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3); idx = (g[near][:, None] + o[None]).reshape(-1, 3); idx = idx[(idx < n).all(1)]
    for k in range(0, len(idx), 400000): i = idx[k:k + 400000]; val[i[:, 0], i[:, 1], i[:, 2]] = f(lo + i * h)
    s = val < 0; cells = np.zeros(n - 1, np.uint8); C = [(a, b, c) for a in (0, 1) for b in (0, 1) for c in (0, 1)]
    for a, b, c in C: cells += s[a:n[0] - 1 + a, b:n[1] - 1 + b, c:n[2] - 1 + c]
    act = np.argwhere((cells > 0) & (cells < 8)); num = np.full(n - 1, -1, np.int64); num[act[:, 0], act[:, 1], act[:, 2]] = np.arange(len(act)); acc = np.zeros((len(act), 3)); cnt = np.zeros(len(act))
    for ax in range(3):
        o1, o2 = [i for i in range(3) if i != ax]
        for a in (0, 1):
            for b in (0, 1):
                p = np.zeros(3, int); p[o1], p[o2] = a, b; e = p.copy(); e[ax] = 1; u, v = act + p, act + e; va, vb = val[u[:, 0], u[:, 1], u[:, 2]], val[v[:, 0], v[:, 1], v[:, 2]]; m = (va < 0) != (vb < 0)
                t = va[m] / (va[m] - vb[m]); q = np.tile(p.astype(float), (m.sum(), 1)); q[:, ax] = t; acc[m] += q; cnt[m] += 1
    V = lo + (act + acc / cnt[:, None]) * h; F = []
    for ax in range(3):
        o1, o2 = (ax + 1) % 3, (ax + 2) % 3; sl0 = [slice(1, n[i] - 1) for i in range(3)]; sl1 = list(sl0); sl1[ax] = slice(2, n[ax]); s0, s1 = s[tuple(sl0)], s[tuple(sl1)]; w = np.argwhere(s0 != s1) + 1; inside = s[w[:, 0], w[:, 1], w[:, 2]]
        def cell(a, b): q = w.copy(); q[:, o1] -= a; q[:, o2] -= b; return num[q[:, 0], q[:, 1], q[:, 2]]
        Q = np.stack([cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0)], 1); Q[~inside] = Q[~inside][:, ::-1]; F.append(Q)
    return V, np.concatenate(F)
def gradient(f, P, e=.0004):
    g = np.stack([f(P + np.eye(3)[i] * e) - f(P - np.eye(3)[i] * e) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
def settle(f, P, n=2):
    for _ in range(n): P = P - gradient(f, P) * f(P)[:, None]
    return P

# ---------- which bones move a point ----------
# 0 forearm, 1 hand, 2..16 finger bones, 17..31 the halfway bones of the same joints, 32 half wrist, 33 upper arm, 34 half elbow
def weights(P):
    n = len(P); O = np.zeros((n, 35)); D = np.stack([np.minimum(palm(P), webs(P) + .0015)] + [finger(P, c) for c in range(5)], 1)
    soft = np.array([2.2, 2.2, 2.2, 2.2, 2.2, 4.5]) * mm; m = D.min(1, keepdims=True); C = np.exp(-(D - m) / soft); C /= C.sum(1, keepdims=True); O[:, 1] = C[:, 0]
    # the flesh between fingers belongs to its neighbours, not to the palm
    near = np.exp(-(D[:, 1:5] - D[:, 1:5].min(1, keepdims=True)) / (3 * mm)); near /= near.sum(1, keepdims=True); web = C[:, 0] * st(.0045, .0, webs(P) - palm(P)) * st(-.080, -.098, P[:, 2]) * st(-.045, -.030, P[:, 0]); C[:, 1:5] += near * web[:, None]; O[:, 1] -= web
    for c in range(5):
        rest = C[:, c + 1].copy(); parent = 1
        for j in range(3):
            b = bone(c, j); p = W[b][:3, 3]; za = -W[parent][:3, 2] if parent > 1 else (-W[b][:3, 2] if c == 4 else np.array([0, 0, -1.])); n_ = za - W[b][:3, 2]; n_ /= np.linalg.norm(n_); z = (P - p) @ n_
            L = ([15, 9, 8.5] if c < 4 else [20, 11, 10])[j] * mm; a, e = st(-L, .15 * L, z), st(-.15 * L, L, z)
            O[:, parent] += rest * (1 - a); O[:, 15 + b] += rest * (a - e); rest = rest * e; parent = b
        O[:, parent] += rest
    a, e = st(.002, .022, P[:, 2]), st(.014, .036, P[:, 2]); h = O[:, 1].copy(); O[:, 1] = h * (1 - a); O[:, 32] = h * (a - e); O[:, 0] = h * e      # bends behind the strap, under the fur, round WRIST in hands.js
    return O
def top4(O):
    i = np.argsort(-O, 1)[:, :4]; w = np.take_along_axis(O, i, 1); w[w < .012] = 0; return i, w / w.sum(1, keepdims=True)
