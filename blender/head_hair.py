# Hair for the heads: one picture of strands (sheet) and small strips of it planted on scalp, chin, brow and lids (grow).
#   python3 or blender: head_hair.sheet(1024) -> (h, w, 3): red = how much hair, green = how light it is, blue = where along the shine sits
# The picture, v upwards:  0 .. .75  eight tufts side by side, root below: 0-2 straight, 3 a few loose hairs, 4-5 coarse waves, 6-7 tight curls
#                          .765 .. .875  a whole eyebrow, nose side left      .885 .. .94  upper lashes      .945 .. 1  lower lashes
import math
import numpy as np
import head_shape as S
from head_shape import smooth, gauss, rad

TUFT, BROW, LASH, LOW = (0, .75), (.765, .875), (.885, .940), (.945, .998)
MM = .012 / (1 / 8)      # one whole width of the picture is 96 mm of hair: a tuft is 12 mm wide and up to 72 mm long

# ---------- the picture ----------
def sheet(size=1024, seed=7):
    n = size * 2; A = np.zeros((n, n), np.float32); L = np.zeros((n, n), np.float32) + .45; Q = np.zeros((n, n), np.float32) + .5; R = np.random.default_rng(seed); px = n / 1024
    def hair(x, y, w, light, shift, clip):
        """One hair through the points (x, y), w wide (all in dots of a 1024 picture)."""
        x, y, w = np.asarray(x) * px, np.asarray(y) * px, np.asarray(w) * px * np.ones(len(x)); d = np.hypot(np.diff(x), np.diff(y)); s = np.concatenate([[0], np.cumsum(d)]); m = max(4, int(s[-1] / .7)); t = np.linspace(0, s[-1], m); x, y, w = np.interp(t, s, x), np.interp(t, s, y), np.interp(t, s, w)
        c0, c1, r0, r1 = (int(v * px) for v in clip); k = int(math.ceil(w.max() / 2 + 1)); x0, x1, y0, y1 = max(c0, int(x.min()) - k), min(c1, int(x.max()) + k + 2), max(r0, int(y.min()) - k), min(r1, int(y.max()) + k + 2)
        if x1 <= x0 or y1 <= y0: return
        M = np.zeros((y1 - y0, x1 - x0), np.float32); lit = np.zeros_like(M); ix, iy = np.floor(x).astype(int), np.floor(y).astype(int); f = t / max(1e-6, s[-1])
        for a in range(-k, k + 1):
            for b in range(-k, k + 1):
                X, Y = ix + a, iy + b; ok = (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1); r = np.hypot(X + .5 - x, Y + .5 - y); c = np.clip(w / 2 + .5 - r, 0, 1) * np.minimum(1, w / .9); np.maximum.at(M, (Y[ok] - y0, X[ok] - x0), c[ok])
        a = M; sl = (slice(y0, y1), slice(x0, x1)); L[sl] = L[sl] * (1 - a) + light * a; Q[sl] = Q[sl] * (1 - a) + shift * a; A[sl] = 1 - (1 - A[sl]) * (1 - a)
    top = TUFT[1] * 1024
    for c in range(8):      # tufts
        x0 = c * 128 + 5; wide = 118; clip = (c * 128 + 1, c * 128 + 127, 0, top); kind = ('straight', 'straight', 'straight', 'loose', 'wave', 'wave', 'curl', 'curl')[c]; many = {'straight': 105, 'loose': 24, 'wave': 74, 'curl': 58}[kind] - (22 if c in (5, 7) else 0)
        locks = R.uniform(.06, .94, 7 if kind != 'loose' else 12)
        for k in range(many):
            i = k / many; root = R.uniform(.03, .97); lock = locks[np.argmin(np.abs(locks - root) + R.uniform(0, .10, len(locks)))]; end = top * (R.uniform(.62, 1.0) if kind != 'loose' else R.uniform(.45, .98)); t = np.linspace(0, 1, 60 if kind != 'curl' else 420); pull = R.uniform(.35, .85) * smooth(.05, .95, t) ** 1.3
            x = root + (lock - root) * pull + R.normal(0, .035) * t ** 2 + .010 * np.sin(t * R.uniform(4, 9) + R.uniform(0, 6)); y = t * end
            if kind == 'loose': x = x + R.normal(0, .13) * t ** 2 + .03 * np.sin(t * R.uniform(3, 6) + R.uniform(0, 6)) * t
            if kind == 'wave': ph, fr = lock * 9 + R.normal(0, .5), R.uniform(13, 19); x = x + .040 * np.sin(t * fr + ph) * smooth(0, .15, t) + .012 * np.sin(t * 41 + ph)
            if kind == 'curl': turns = R.uniform(9, 15) * 2 * math.pi; ph = lock * 11 + R.normal(0, .6); am = R.uniform(.05, .11) * smooth(0, .08, t); x = x + am * np.sin(t * turns + ph); y = y + 118 * am * .85 * np.cos(t * turns + ph)
            w = R.uniform(1.0, 1.9) * {'wave': 1.45, 'curl': 1.05}.get(kind, 1.0) * np.minimum(1, (1.02 - t) * 4.5) + .25; under = i < .45; light = float(np.clip(R.normal(.31 if under else .66, .14), .08, .98))
            hair(x0 + np.clip(x, .01, .99) * wide, y, w, light, float(R.uniform(.1, .9)), clip)
    b0, b1 = BROW[0] * 1024, BROW[1] * 1024; h = b1 - b0      # eyebrow: upright at the nose, then lying down towards the temple
    for k in range(560):
        t = R.beta(1.15, 1.35); lay = 80 - 74 * smooth(-.05, .45, t); lay += R.normal(0, 9); row = R.normal(0, 1); half = h * (.30 - .20 * t ** 1.4) * (.55 + .45 * smooth(0, .12, t)); y = b0 + h * .42 + np.clip(row, -1.7, 1.7) * half * .72; x = 60 + t * 880 + R.normal(0, 6); down = row > .35 and t > .15
        L_ = R.uniform(34, 62) * (1 - .25 * t) * (.6 + .4 * smooth(0, .1, t)); a = rad(lay * (-.35 if down else 1)); u = np.linspace(0, 1, 14); bend = rad(-26 * (1 if not down else -.6)) * u; X = x + np.cumsum(np.cos(a + bend)) / 14 * L_; Y = y + np.cumsum(np.sin(a + bend)) / 14 * L_
        hair(X, Y, 1.55 * np.minimum(1, (1.04 - u) * 1.6) + .15, float(np.clip(R.normal(.46, .10), .22, .8)), .5, (0, 1024, b0, b1))
    for (r0, r1), many, long, up in ((LASH, 120, .92, 1), (LOW, 66, .74, 1)):      # lashes, in small clumps that touch at the tips
        r0, r1 = r0 * 1024, r1 * 1024; h = r1 - r0; cl = np.sort(R.uniform(10, 1014, many // 3))
        for k in range(many):
            x = R.uniform(8, 1016); c = cl[np.argmin(np.abs(cl - x))]; u = np.linspace(0, 1, 16); out = (x / 1024 - .42) * 34; ln = h * long * R.uniform(.66, 1.0) * (.55 + .45 * smooth(0, .3, x / 1024) * smooth(1.04, .92, x / 1024)); X = x + (c - x) * .55 * u ** 1.5 + out * u ** 1.4; Y = r0 + ln * u
            hair(X, Y, 4.2 * (1 - u) ** .8 + .7, .25, .5, (0, 1024, r0, r1))
    f = lambda a: a.reshape(size, 2, size, 2).mean((1, 3)); cov = f(A); w = np.maximum(f(A), 1e-3); return np.stack([cov, f(L * np.maximum(A, 1e-3)) / w, f(Q * np.maximum(A, 1e-3)) / w], -1)

# ---------- planting ----------
def grad(P, h=.0004):
    x, y, z = P.T; f = S.field; d = f(x, y, z); G = np.stack([f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)], 1); return d, G / (np.linalg.norm(G, axis=1, keepdims=True) + 1e-12)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def roots(P, F, want, gap, seed=1, tries=26000):
    """Points spread over the light mesh where want(points) > 0, about gap apart (gap: number, or function of the points)."""
    R = np.random.default_rng(seed); T = P[F]; area = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); f = R.choice(len(F), tries, p=area / area.sum()); a = R.random((tries, 2)); a = np.where(a.sum(1, keepdims=True) > 1, 1 - a, a); q = T[f, 0] + (T[f, 1] - T[f, 0]) * a[:, :1] + (T[f, 2] - T[f, 0]) * a[:, 1:]
    w = want(q); q, w = q[w > 0], w[w > 0]; g = gap(q) if callable(gap) else np.full(len(q), gap); keep = []; C = np.zeros((0, 3))
    for i, p in enumerate(q):
        if not len(C) or ((C - p) ** 2).sum(1).min() > g[i] ** 2: C = np.concatenate([C, p[None]]); keep.append(i)
    return q[keep], w[keep]
class Strips:
    """Collects strips: points, normals, places in the picture, colours, how they follow the face."""
    def __init__(s): s.P, s.N, s.U, s.F, s.C, s.R, s.T = [], [], [], [], [], [], []; s.n = 0
    def add(s, L, N, W, col, long, color, root, v_of=None):
        """L: (cards, k+1, 3) middle lines; N, W same shape: normals and half widths; col: tuft number; long: length in metres; color: (cards, 3)."""
        m, k = L.shape[0], L.shape[1] - 1; t = np.linspace(0, 1, k + 1)[None, :, None]; a, b = L - W, L + W; P = np.stack([a, b], 2).reshape(m, -1, 3); v1 = TUFT[1] - .004; span = np.minimum(np.asarray(long) / MM, v1 - .004)[:, None]; v = v1 - span + span * t[..., 0]; c = np.asarray(col)[:, None]
        u0, u1 = (c + .03) / 8, (c + .97) / 8; U = np.stack([np.stack([np.repeat(u0, k + 1, 1), v], -1), np.stack([np.repeat(u1, k + 1, 1), v], -1)], 2).reshape(m, -1, 2); s.P.append(P.reshape(-1, 3)); s.N.append(np.repeat(N, 2, 1).reshape(-1, 3)); s.U.append(U.reshape(-1, 2)); s.C.append(np.repeat(color, 2 * (k + 1), 0)); s.R.append(np.repeat(root, 2 * (k + 1), 0)); s.T.append(np.tile(np.repeat(np.linspace(0, 1, k + 1), 2), m))
        i = np.arange(k)[None, :] * 2 + (np.arange(m) * 2 * (k + 1))[:, None] + s.n; q = np.stack([i, i + 1, i + 3, i, i + 3, i + 2], -1).reshape(-1, 3); s.F.append(q); s.n += m * 2 * (k + 1)
    def grid(s, P, N, U, color, root):
        """A sheet of (m, n) points with its own place in the picture."""
        m, n = P.shape[:2]; i = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)[None]).ravel() + s.n; s.F.append(np.stack([i, i + 1, i + n + 1, i, i + n + 1, i + n], -1).reshape(-1, 3)); s.P.append(P.reshape(-1, 3)); s.N.append(N.reshape(-1, 3)); s.U.append(U.reshape(-1, 2)); s.C.append(np.repeat(np.asarray(color, float)[None], m * n, 0)); s.R.append(root.reshape(-1, 3)); s.T.append(np.ones(m * n)); s.n += m * n
    def done(s): return tuple(np.concatenate(x) for x in (s.P, s.N, s.U, s.F, s.C, s.R, s.T)) if s.P else None

def comb(st, q0, comb_at, long, wide, k, col, color, R, lift=.35, off=.0008, rise=.0030, hang=.25, roll=.35, bend=None):
    """Strips that start at q0 and run along comb_at(points) -> direction, staying outside the head."""
    n = len(q0)
    if not n: return
    _, g = grad(q0); d = unit(unit(comb_at(q0)) * (1 - lift) + g * lift); p = q0 - g * .0006; L, G = [p], [g]; long = np.broadcast_to(np.asarray(long, float), (n,)); rise = np.broadcast_to(np.asarray(rise, float), (n,))
    for j in range(k):
        p = p + d * (long / k)[:, None]; f, g = grad(p); low = off + rise * ((j + 1) / k); p = p + g * (np.maximum(low - f, 0) - .75 * np.maximum(f - low - rise * .8, 0))[:, None]; w = unit(comb_at(p)); d = unit(d * .45 + w * .8 + np.array((0, 0, -1.)) * hang * (j + 1) / k); d = unit(d - g * np.maximum(0, (d * g).sum(1, keepdims=True)) * .6); L.append(p); G.append(g)
    L, G = np.stack(L, 1), np.stack(G, 1); T = np.gradient(L, axis=1); T = unit(T); W = unit(np.cross(T, G)); a = R.normal(0, roll, (n, 1, 1)); W = W * np.cos(a) + G * np.sin(a); N = unit(np.cross(W, T)); N = np.where((N * G).sum(-1, keepdims=True) < 0, -N, N); N = unit(N * .45 + G * .75)
    taper = 1 - .25 * np.linspace(0, 1, k + 1)[None, :, None] ** 2; W = W * (np.broadcast_to(np.asarray(wide, float), (n,))[:, None, None] / 2) * taper; st.add(L, N, W, col, long, color, q0)

def surface_y(x, z, start=.125):
    """How far forward the face is at (x, z)."""
    lo, hi = np.full(x.shape, .02).ravel(), np.full(x.shape, start).ravel(); X, Z = x.ravel(), z.ravel(); y = hi.copy()
    for _ in range(60): y = y - np.clip(S.field(X, y, Z), -.004, .004) * .9
    return y.reshape(x.shape)

# ---------- what grows on whom ----------
def grow(h, P, F, seed=0):
    """All loose hair of one person, planted on the neutral head and bent with the face. -> points, normals, places, faces, colours, roots"""
    from head_people import Place, lin, vn, fbm, brow_line
    st = Strips(); R = np.random.default_rng(100 + seed); k = h.k; base = lin(h.hair); white = lin('#bdb9b1'); sg = lambda q: np.where(q[:, :1] < 0, -1., 1.)
    def shade(n, spread=.20, grey=None):
        g = np.clip(R.normal(h.grey if grey is None else grey, .22, n), 0, 1) * ((h.grey if grey is None else grey) > .02); c = base[None] * np.exp(R.normal(0, spread, (n, 1))) * (1 + R.normal(0, .05, (n, 3))); return np.clip(c * (1 - g[:, None]) + white * g[:, None] * np.exp(R.normal(0, .10, (n, 1))), .002, .98)
    line = lambda q: Place(q).scalp(h.front, h.burn) + .0030 * vn(q, 130, 71) + .0016 * vn(q, 420, 72)      # an uneven hairline
    noear = lambda q: 1 - ((np.abs(q[:, 0]) > .0655) & (q[:, 1] > -.036) & (q[:, 1] < .0055) & (q[:, 2] > 1.588) & (q[:, 2] < 1.662)); temple = lambda q: (np.abs(q[:, 0]) > .045) & (q[:, 1] > -.004) & (q[:, 2] < 1.664)      # the sideburns are painted: loose strips there stand out like whiskers
    inside = lambda q: np.where((noear(q) > .6) & ~temple(q) & (q[:, 2] < 1.765), line(q) + .0008, -1)
    # ---------- on the head ----------
    def short(q):
        """Combed down and back at the sides, over from a parting on top."""
        top = smooth(1.700, 1.742, q[:, 2])[:, None]; fr = smooth(.02, .07, q[:, 1])[:, None]; side = np.stack([q[:, 0] * 1.5, np.where(q[:, 1] > -.02, -.62, -.12), np.full(len(q), -1.)], 1); part = -.030; w = np.stack([np.where(q[:, 0] > part, 1., -1.) * .9, np.where(q[:, 1] > .03, .35, -.35), np.full(len(q), -.10)], 1); return unit(side) * (1 - top) * (1 - fr) + unit(w) * np.maximum(top, fr)
    if h.style in ('short', 'crop'):
        crop = h.style == 'crop'; q, w = roots(P, F, inside, lambda q: np.where(q[:, 2] < 1.703, .0090, .0100) * (.84 if crop else 1), seed + 1); n = len(q); edge = smooth(.0, .011, w); low = 1 - smooth(1.700, 1.735, q[:, 2])
        long = (.0065 + .0050 * edge) if crop else (.0100 + .0090 * edge) * low + (1 - low) * (.020 + .024 * edge); long = long * R.uniform(.8, 1.25, n); soft = (edge < .35) & (R.random(n) < .55)
        for m, col, wide, lift, rise in ((soft, 7 if crop else 3, .0100, .30, .0022), (~soft, None, .0135, .40 if crop else .22, .0026)):
            c = np.full(m.sum(), col) if col is not None else R.choice((6, 7) if crop else (0, 1, 2), m.sum()); comb(st, q[m], short, long[m], wide, 1 if crop else 2, c, shade(m.sum()), R, lift, rise=rise * (1 + 1.6 * (1 - low[m])), hang=.2, roll=.5 if crop else .25)
        q, w = roots(P, F, lambda q: np.where((line(q) < .012) & (q[:, 2] < 1.72), inside(q), -1), .017, seed + 2); comb(st, q, short, .024 if not crop else .011, .011, 2, np.full(len(q), 7 if crop else 3), shade(len(q)), R, .28, rise=.004, hang=.35, roll=.6)      # a few that stand off
    if h.style in ('puff', 'bun'):
        (bx, by, bz), br, _ = h.bun; curl = h.style == 'puff'; to = np.array((bx, by + .010, bz + .004)); back = lambda q: unit(to - q) + np.array((0, 0, .10)) * smooth(-.02, .05, q[:, 1])[:, None]
        q, w = roots(P, F, inside, lambda q: np.where(q[:, 2] < 1.705, .0106, .0125), seed + 1); n = len(q); edge = smooth(.0, .010, w); long = np.minimum(np.linalg.norm(q - to, axis=1) * .9 + .004, .030 + .020 * edge); soft = (edge < .4) & (R.random(n) < .5)
        for m, cols, wide, lift, rise in ((soft, (7,) if curl else (3,), .0100, .16, .0016), (~soft, (6, 7) if curl else (0, 1, 2), .0135, .10, .0014)): comb(st, q[m], back, long[m], wide, 2, R.choice(cols, m.sum()), shade(m.sum()), R, lift, rise=rise, hang=0, roll=.14)
        q, w = roots(P, F, lambda q: np.where((line(q) < .007) & (q[:, 2] < 1.71) & ~temple(q) & ~((np.abs(q[:, 0]) > .050) & (q[:, 1] > -.040) & (q[:, 2] < 1.700)), line(q) + .003, -1), .0125, seed + 2); loose = lambda q: np.stack([q[:, 0] * 4, np.where(q[:, 1] > 0, .25, -.5), np.full(len(q), -1.)], 1); comb(st, q, loose, R.uniform(.011, .024, len(q)), .0095, 2, np.full(len(q), 7 if curl else 3), shade(len(q)), R, .30, rise=.003, hang=.5, roll=.7)      # short new hairs round the edge
        m = 60 if curl else 34; d = unit(R.normal(0, 1, (m * 3, 3))); d = d[(d[:, 1] < .55)][:m]; m = len(d); c = np.array(h.bun[0]); q = c + d * br * np.array((1, .82, 1)) * .80; swirl = unit(np.cross(d, np.array((0, 1., .2)))) * np.where(R.random((m, 1)) < .5, 1, -1); l = .032 if curl else .020; ks = 2; L = np.stack([q + d * (l * (.75 if curl else .30) * t) + swirl * (l * (.45 if curl else .9) * t ** 1.3) for t in np.linspace(0, 1, ks + 1)], 1); T = unit(np.gradient(L, axis=1)); G = np.repeat(d[:, None], ks + 1, 1); W = unit(np.cross(T, G)); st.add(L, unit(G), W * (.0085 if curl else .0060), R.choice((6, 7) if curl else (3, 0), m), np.full(m, l * 1.1), shade(m), q)
        for pts, w in h.locks:      # thin locks in front of the ears
            for s in (1, -1):
                q = np.array(pts, float) * (s, 1, 1); t = np.linspace(0, 1, 6); L = np.stack([np.interp(t, np.linspace(0, 1, len(q)), q[:, i]) for i in range(3)], 1)[None]; L = np.repeat(L, 4, 0) + R.normal(0, .0016, (4, 1, 3)) + R.normal(0, .0050, (4, 1, 3)) * t[None, :, None] ** 1.5 * np.array((1, 1, .4)); T = unit(np.gradient(L, axis=1)); G = unit(np.repeat(np.array((s, .35, 0.))[None, None], 6, 1).repeat(4, 0)); W = unit(np.cross(T, G)); st.add(L, unit(np.cross(W, T) * np.sign((np.cross(W, T) * G).sum(-1, keepdims=True))), W * w * np.array((.62, .5, .5, .75))[:, None, None], np.array((0, 1, 3, 3)), np.full(4, .060), shade(4), np.repeat(L[:, 0][:, :], 1, 0))
    # ---------- beard and moustache ----------
    if h.beard:
        big = h.beard > .5; want = lambda q: np.where(np.minimum(*S.lips(np.abs(q[:, 0]), q[:, 1], q[:, 2])[:2]) > .0017, Place(q).beard(.004 if big else 0) + .0030 * fbm(q, 170, 3, 6), -1) * noear(q)
        q, w = roots(P, F, lambda q: np.where(q[:, 2] > (1.505 if big else 1.512), want(q), -1), .0100 if big else .0080, seed + 3); n = len(q); edge = smooth(0, .012, w); chin = Place(q).g((0, .070, 1.545), (.040, .05, .034)); lip = (q[:, 2] > 1.5745) & (np.abs(q[:, 0]) < .030) & (q[:, 1] > .055)
        down = lambda q: np.stack([q[:, 0] * 5, .30 + 0 * q[:, 0], -1. + 0 * q[:, 0]], 1); side = lambda q: np.stack([sg(q)[:, 0] * (.55 + .5 * smooth(0, .008, np.abs(q[:, 0]))), .16 - 6 * np.abs(q[:, 0]), -.46 - 8 * np.abs(q[:, 0])], 1); m = ~lip
        frost = lambda c, k: c + (np.array((.80, .84, .90)) - c) * np.clip(k * R.random((len(c), 1)) ** 2.2, 0, 1)
        if big:
            long = (.011 + .010 * edge + .022 * chin) * R.uniform(.8, 1.2, n); c = shade(n, .14); comb(st, q[m], down, long[m], .0125, 2, R.choice((4, 5, 5), m.sum()), c[m], R, .34, rise=.0062 + .004 * chin[m], hang=.35, roll=.45); comb(st, q[lip], side, (.0125 + .22 * np.abs(q[lip][:, 0])) * R.uniform(.85, 1.15, lip.sum()), .0092, 2, R.choice((4, 5), lip.sum()), c[lip] * .96, R, .20, rise=.0034, hang=.55, roll=.22)
            p, _ = roots(P, F, lambda q: np.where((q[:, 2] > 1.5790) & (np.abs(q[:, 0]) < .029) & (q[:, 1] > .055), want(q), -1), .0060, seed + 9); comb(st, p, side, (.0122 + .20 * np.abs(p[:, 0])) * R.uniform(.8, 1.2, len(p)), .0074, 2, R.choice((4, 5), len(p)), shade(len(p), .16), R, .30, rise=.0040, hang=.8, roll=.25)      # the moustache is dense
            t = m & (R.random(n) < .30); comb(st, q[t], down, long[t] * 1.25, .012, 2, np.full(t.sum(), 3), c[t] * 1.1, R, .55, rise=.010, hang=.3, roll=.9)
        else:
            long = (.0045 + .0035 * edge + .0045 * chin) * R.uniform(.8, 1.25, n); c = shade(n); comb(st, q[m], down, long[m], .0100, 1, R.choice((6, 7) if h.curl else (4, 5), m.sum()), c[m], R, .52, rise=.0040, hang=.1, roll=.8); comb(st, q[lip], side, long[lip] * 1.15, .0085, 1, R.choice((6, 7) if h.curl else (4, 5), lip.sum()), c[lip], R, .42, rise=.0032, hang=.2, roll=.6)
    # ---------- eyebrows: two thin sheets of hairs on each side ----------
    t = np.linspace(-.13, 1.13, 11); v = np.linspace(-1, 1, 3); T, V = np.meshgrid(t, v); x = .0095 + .0385 * T; c0 = brow_line(T, h.brow_rise, h.brow_low); half = .0050 * h.brow_thick * (1 - .10 * np.clip(T, 0, 1)); z = c0 + V * half + .0004; y = surface_y(x, z); q = np.stack([x, y, z], -1); _, g = grad(q.reshape(-1, 3)); g = g.reshape(q.shape); col = lin(h.brow)
    for s in (1, -1):
        for j, (up, dz, f) in enumerate(((.0004, 0, 1.0), (.0013, .0005, 1.18))):
            Q = (q + g * up + np.array((0, 0, dz))) * (s, 1, 1); U = np.stack([(T + .13) / 1.26 * .99 + .005 + (j * .021) * (1 - T * .5) * .6, BROW[0] + .002 + (V * .5 + .5) * (BROW[1] - BROW[0] - .004)], -1); U[..., 0] = np.clip(U[..., 0], .004, .996); st.grid(Q, g * (s, 1, 1), U, col * f * (1 + .0 * j), Q)
    return st.done()
