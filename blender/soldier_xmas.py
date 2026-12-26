# The soldiers' winter clothes: quilted parka, fur trims, knitted and Santa hats, trapper hat, scarf, bandoliers.
# Used by soldier.py. Every surface is a formula f(u, v) -> points; the fine and the light version come from the same one.
# X right, Y forward, Z up, metres. Pieces are combined into looks in src/soldiers/looks.js.
import math
import numpy as np
import openvdb
from soldier import *
from head_shape import smin, smooth, gauss
from head_people import vn, fbm

TAU = 2 * math.pi
def surf(f, n, m, mat, relief=None, closed=True, flat=False, rows=None, cut=0):
    """A sheet: u runs round (closed) or across, v along. mat: a name, or a list with one name per row. Texture in metres from the sheet's own lengths."""
    vs = np.linspace(0, 1, m + 1) if rows is None else np.asarray(rows, float); m = len(vs) - 1; us = np.linspace(0, 1, n + 1); U, W = np.meshgrid(us, vs); P = np.stack(f(U, W), -1).astype(float)
    du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
    if closed: du[:, 0] = du[:, -1] = (P[:, 1] - P[:, -2]) / 2
    N = np.cross(du, dv); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-12; c = P[:, :-1].mean(1, keepdims=True) if closed else None
    if not closed: c = np.stack([0 * P[..., 0], 0 * P[..., 1] - .006, P[..., 2]], -1)      # an open sheet faces away from the body
    turned = (N * (P - c)).sum() < 0; N = -N if turned else N
    L = np.linalg.norm(np.diff(P, axis=1), axis=-1).sum(1); wide = np.median(L[L > L.max() * .3]); vlen = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, n // 4 if closed else n // 2], axis=0), axis=-1))])
    um, vm = U * wide, np.repeat(vlen[:, None], n + 1, 1)
    if relief is not None: P = P + N * relief(um, vm, P)[..., None]
    k = n if closed else n + 1; idx = lambda j, i: j * k + (i % n if closed else i); V3 = P[:, :k].reshape(-1, 3); F, uv, mi = [], [], []; names = [mat] if isinstance(mat, str) else list(dict.fromkeys(mat))
    for j in range(m):
        for i in range(n):
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; q = q[::-1] if turned else q; F.append(tuple(idx(a, b) for a, b in q)); uv += [((um[a, b] - (wide if cut and b / n > cut else 0)), vm[a, b]) for a, b in q]; mi.append(0 if isinstance(mat, str) else names.index(mat[min(j, len(mat) - 1)]))
    me = bpy.data.meshes.new('s'); me.from_pydata(V3.tolist(), [], F); [me.materials.append(material(x)) for x in names]; me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', [not flat] * len(F))
    for name in ('bake', 'metric'): l = me.uv_layers.new(name=name); l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    me.validate(); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); return o
def noise3(P, f, seed=0, n=2): s = P.shape[:-1]; return fbm(P.reshape(-1, 3), f, n, seed).reshape(s)

# ---------- fabrics as height over the surface, u across and v along, in metres ----------
def knit(rib=.0085, deep=.0016):
    def h(u, v, P): return deep * np.abs(np.sin(math.pi * u / rib)) ** .8 + .0011 * noise3(P, 46, 3) + .0003 * noise3(P, 300, 4)      # the stitches themselves come from the close-up tiles (soldier_detail.py)
    return h
def furry(amp=.004): return lambda u, v, P: amp * (.6 * noise3(P, 70, 5) + .7 * noise3(P * np.array((1, 1, .5)), 190, 8, 3)) + .0006
def felt(amp=.0016): return lambda u, v, P: amp * noise3(P, 26, 11, 3) + .00025 * noise3(P, 420, 12, 1)
def pathf(pts, closed=False):
    """Smooth curve through points -> f(t) and direction."""
    P = np.array(pts, float); n = len(P)
    if closed: P = np.concatenate([P[-1:], P, P[:2]])
    else: P = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]])
    spans = n if closed else n - 1
    def f(t):
        q = np.clip(np.asarray(t) * spans, 0, spans - 1e-6) if not closed else (np.asarray(t) % 1) * spans; i = np.floor(q).astype(int); s = (q - i)[..., None]; a, b, c, d = P[i], P[i + 1], P[i + 2], P[i + 3]; return .5 * (2 * b + (c - a) * s + (2 * a - 5 * b + 4 * c - d) * s ** 2 + (3 * b - a - 3 * c + d) * s ** 3)
    return f
def tube(pts, r, up=(0, 0, 1), closed=False, squash=1, r2=None):
    """Sheet f(u, v): u round the bar, v along it. r(t) or number; squash: height against width."""
    c = pathf(pts, closed) if not callable(pts) else pts; R = r if callable(r) else (lambda t: r + 0 * t); up = np.array(up, float)
    def f(u, v):
        e = 1e-3; p = c(v); d = c(v + e) - c(v - e) if closed else c(np.minimum(v + e, 1)) - c(np.maximum(v - e, 0)); d /= np.linalg.norm(d, axis=-1, keepdims=True) + 1e-12; s = np.cross(d, up); s /= np.linalg.norm(s, axis=-1, keepdims=True) + 1e-12; w = np.cross(s, d); a = TAU * u; k = R(v)[..., None]; q = p + s * np.cos(a)[..., None] * k + w * np.sin(a)[..., None] * k * squash; return q[..., 0], q[..., 1], q[..., 2]
    return f
def egg(c, r, squash=1):
    def f(u, v): b = math.pi * (v * .998 + .001); a = TAU * u; return c[0] + r * np.sin(b) * np.sin(a), c[1] + r * np.sin(b) * np.cos(a), c[2] - r * squash * np.cos(b)
    return f

# ---------- hats: a dome over the skull (a: 0 in front, + his right; h: metres above the hat line, then over the top) ----------
HY, HZ = -.0095, 1.690
def dome2(a, th, off, tall=.078, slack=0):
    """th: angle, 0 at the hat line, pi/2 on top; below 0 straight down (metres = th * .1)."""
    t = np.clip(th, 0, None); k = np.cos(t) ** .82; w = off + slack * np.sin(t) ** 2; return np.sin(a) * (.078 + w) * k, HY + np.cos(a) * (.1025 + w) * k, HZ + (tall + w) * np.sin(t) + np.minimum(th, 0) * .1
def brim(a): return .5 * (1 + np.cos(a)) * .010 - .026 - .004 * gauss(np.abs(a) - 1.9, .5) + .016 * smooth(1.2, .5, np.abs(a))

def lathe_hat(prof, tall, slack, n, m, mat, relief):
    """prof: [(height above the brim line, how far out)] from the inside edge outwards and up; the crown follows."""
    pr = np.array(prof, float); k = len(pr)
    def f(u, v):
        a = (u - .5) * TAU + math.pi * 0; q = v * (k - 1 + m); i = np.clip(np.floor(q), 0, k - 2).astype(int); s = np.clip(q - i, 0, 1); h = pr[i, 0] + (pr[i + 1, 0] - pr[i, 0]) * s; o = pr[i, 1] + (pr[i + 1, 1] - pr[i, 1]) * s
        z = brim(a) * (1 - smooth(.045, .075, h)) + h; t = np.clip((q - (k - 1)) / m, 0, 1); th0 = np.minimum(z, .055) / .1; th = np.where(t > 0, np.arcsin(np.clip(z / (tall + .012), 0, .9)) * (1 - t) + (math.pi / 2 - .002) * t, np.where(z > 0, np.arcsin(np.clip(z / (tall + .012), 0, .95)), th0)); return dome2(a, th, o, tall, slack * smooth(0, .5, t) if slack else 0)
    return f
def bobble_hat():
    prof = [(.006, .0030), (-.001, .0075), (.002, .0150), (.018, .0185), (.036, .0175), (.0425, .0130), (.0445, .0095)]; f = lathe_hat(prof, .082, .012, 0, 6, None, None); mats = ['knit2'] * 5 + ['knit'] * 7
    ks, ms = len(prof) - 1, 6; T = ks + ms; lo = [surf(f, 30, T, mats)]; hi = [surf(f, 430, T * 12, sum([[m] * 12 for m in mats], []), lambda u, v, P: knit(.0092, .0021)(u, v, P))]
    c = (0, HY - .006, HZ + .1265); lo.append(surf(egg(c, .0345), 12, 7, 'fur')); hi.append(surf(egg(c, .0350), 200, 120, 'fur', furry(.0055))); add('bobble', lo, hi, one('head'))

def santa(name, base, r0, y0, scale=1.0, band=.021, tilt=1.0):
    """Pointed hat that falls to his left, with a fur band round `base(a)` -> point."""
    B = lambda a: base(a)
    ring = lambda t: np.stack(B((np.asarray(t) % 1 - .5) * TAU), -1)
    s = scale; X = lambda x, y, z: (x * s, y0 + y * s, r0 + z * s * tilt)
    mid = pathf([X(0, 0, .0), X(0, -.004, .050), X(-.008, -.012, .098), X(-.046, -.030, .140), X(-.102, -.050, .138), X(-.142, -.062, .090), X(-.153, -.066, .032)]); up = np.array((-.42, -.24, .02))
    wx = lambda t: np.interp(t, (0, .16, .33, .5, .67, .84, 1), (.087, .078, .060, .043, .032, .024, .015)) * s; wy = lambda t: np.interp(t, (0, .16, .33, .5, .67, .84, 1), (.1115, .099, .073, .049, .034, .025, .015)) * s
    def cone(u, v):
        a = (u - .5) * TAU; e = 1e-3; p = mid(v); d = mid(np.minimum(v + e, 1)) - mid(np.maximum(v - e, 0)); d /= np.linalg.norm(d, axis=-1, keepdims=True); k = smooth(.0, .25, v)[..., None]; d = d * k + np.array((0, 0, 1.)) * (1 - k); d /= np.linalg.norm(d, axis=-1, keepdims=True)
        x = np.cross(np.broadcast_to(np.array((0, 1., 0)), d.shape), d); x /= np.linalg.norm(x, axis=-1, keepdims=True); y = np.cross(d, x); q = p + x * (np.sin(a) * wx(v))[..., None] + y * (np.cos(a) * wy(v))[..., None]; b0 = np.stack(B(a), -1); q = q + (b0 - q) * (smooth(.12, 0, v) * 1.0)[..., None]; return q[..., 0], q[..., 1], q[..., 2]
    folds = lambda u, v, P: felt()(u, v, P) + .0045 * np.sin(v / .017 + 2.2 * noise3(P, 12, 4, 1)) * smooth(.07, .11, v) * smooth(.26, .16, v) - .0010 * gauss(np.abs(np.mod(u + .02, .30) - .02), .0015)
    lo = [surf(cone, 20, 15, 'hat'), surf(tube(ring, band, closed=True, squash=1.12), 7, 28, 'fur')]; hi = [surf(cone, 260, 260, 'hat', folds), surf(tube(ring, band * 1.02, closed=True, squash=1.12), 120, 520, 'fur', furry(.0050))]
    e = mid(np.array(1.0)); c = (float(e[0]) - .002, float(e[1]), float(e[2]) - .016 * s); lo.append(surf(egg(c, .029 * s), 10, 6, 'fur')); hi.append(surf(egg(c, .0295 * s), 180, 110, 'fur', furry(.0050))); add(name, lo, hi, one('head'))
def santa_hats():
    santa('santa', lambda a: dome2(a, (brim(a) + .020) / .1 * (brim(a) + .020 < 0) + np.maximum(brim(a) + .020, 0) / .09, .0135), HZ + .006, HY)
    def helm(a): z = 1.7335 + .004 * np.cos(a); t = (z - HC.z) / HH; k = (1 - np.abs(t) ** 2.35) ** (1 / 2.35); c = np.cos(a); return np.sin(a) * (HS + .0115) * k, c * (np.where(c > 0, HF, HB) + .0115) * k + HC.y + .009 * smooth(.6, 1, c), z
    santa('santahelmet', helm, 1.745, HC.y, 1.22, .0235, .74)

def trapper():
    prof = [(.010, .0040), (.004, .0070), (.010, .0110), (.030, .0125)]; f = lathe_hat(prof, .084, .008, 0, 6, None, None); T = len(prof) - 1 + 6
    seams = lambda u, v, P: felt(.0012)(u, v, P) + .0040 * np.abs(np.sin(math.pi * u / .1045)) ** .45 - .0030
    lo, hi = [surf(f, 20, T, 'hat')], [surf(f, 330, T * 14, 'hat', seams)]
    # fur turned up over the forehead
    A = 1.12; tz = lambda a: .0005 + .010 * smooth(.5, 1.1, np.abs(a)); up = lambda u, v: (u - .5) * 2 * A
    def front(u, v):
        a = (u - .5) * 2 * A; q = TAU * v; h = .0285 + .0275 * -np.cos(q) * (1 - .25 * np.abs(a / A) ** 3); o = .0215 + .0125 * np.sin(q) + .010 * (h / .056); z = tz(a) - .006 + h; e = 1 - .55 * smooth(.86, 1, np.abs(a / A)); return np.sin(a) * (.078 + .012 + (o - .012) * e) * 1, HY + np.cos(a) * (.1025 + .012 + (o - .012) * e), HZ + z
    g = lambda u, v: front(v, u); lo.append(surf(g, 8, 11, 'fur')); hi.append(surf(g, 150, 330, 'fur', furry(.0050)))
    # flaps down over the ears and the neck: fur below, cloth on top
    E = 1.16
    def flap(inset, off, thick):
        def f(u, v):
            t = v * 2 - 1; a = math.pi + t * (math.pi - E); s = np.abs(t); low = -.036 - .066 * gauss(s - .84, .20) - .016 * gauss(s, .3); low = low + (.020 - low) * smooth(.90, 1.0, s) * .62; top = .018 + inset * .55; low = low + inset; q = TAU * u; mid, half = (top + low) / 2, (top - low) / 2; z = mid + half * np.sign(np.sin(q)) * np.abs(np.sin(q)) ** .7; o = off + thick * np.sign(np.cos(q)) * np.abs(np.cos(q)) ** .7
            ears = .0105 * gauss(np.abs(np.abs(a - math.pi) - 1.50), .40) * smooth(.010, -.030, z); w = 1 + .10 * 0; tuck = -.020 * smooth(-.030, -.10, z); o = o + ears + tuck; da = (1 - inset * 5 * smooth(.7, 1, s)); a = math.pi + (a - math.pi) * da; return np.sin(a) * (.078 + o) * w, HY + np.cos(a) * (.1025 + o - .012 * smooth(-.02, -.10, z)), HZ + z
        return f
    fu = flap(0, .0105, .0075); cl = flap(.012, .0185, .0070); lo += [surf(fu, 7, 20, 'fur'), surf(cl, 6, 20, 'hat')]; hi += [surf(fu, 160, 560, 'fur', furry(.0045)), surf(cl, 130, 480, 'hat', felt(.0016))]
    add('trapper', lo, hi, w_flaps)
def w_flaps(p): h = st(1.545, 1.60, p.z); return {'neck': (1 - h) * .35, 'head': 1 - (1 - h) * .35}

# ---------- scarf ----------
def scarf():
    r1 = lambda t: np.stack([.0830 * np.sin(TAU * t), -.006 + .0870 * np.cos(TAU * t), 1.5060 - .0120 * np.cos(TAU * t) + .004 * np.sin(TAU * t)], -1); r2 = lambda t: np.stack([.1010 * np.sin(TAU * t), -.004 + .1060 * np.cos(TAU * t), 1.4760 - .0150 * np.cos(TAU * t) - .006 * np.sin(TAU * t)], -1)
    pat = lambda n: [('knit2' if (j // 2) % 4 == 3 else 'knit') for j in range(n)]; lo, hi = [], []; soft_k = lambda u, v, P: knit(.0095, .0018)(u, v, P) + .0030 * noise3(P, 24, 21)
    for r, w, q in ((r1, .0225, 1.35), (r2, .0245, 1.20)): f = tube(r, w, closed=True, squash=q); lo.append(surf(f, 7, 24, pat(24))); hi.append(surf(f, 110, 480, sum([[m] * 20 for m in pat(24)], []), soft_k))
    for x, y, L, turn in ((-.034, .004, .250, -.12), (-.072, -.006, .185, .16)):      # two ends in front, one over the other
        P = [(x - .004, .098 + y, 1.476), (x + turn * .10, .139 + y, 1.452), (x + turn * .16, .170 + y, 1.385), (x + turn * .22, .181 + y, 1.320), (x + turn * .24, .183 + y, 1.476 - L)]
        def tail(u, v, c=pathf(P)): p = c(v); q = TAU * u; w = .0300 + .010 * smooth(.05, .4, v); return p[..., 0] + w * np.cos(q), p[..., 1] + .0085 * np.sign(np.sin(q)) * np.abs(np.sin(q)) ** .6 + .004 * np.sin(v * 9), p[..., 2]
        n = 11 if L > .2 else 9; lo.append(surf(tail, 6, n, pat(n))); hi.append(surf(tail, 90, n * 26, sum([[m] * 26 for m in pat(n)], []), soft_k))
    add('scarf', lo, hi, w_scarf)
def w_scarf(p): n = st(1.45, 1.52, p.z) * .75; f = st(.10, .15, p.y); return {'chest': 1 - n * (1 - f), 'neck': n * (1 - f)}

# ---------- parka ----------
TB = np.array(TORSO); SHn, ELn, WRn = (np.array(v) for v in (SH, EL, WR))
SK = np.array([(.70, .222, .176, .178, .010, 2.1), (.80, .208, .164, .170, .010, 2.15), (.90, .190, .146, .152, .008, 2.2), (.97, .174, .127, .128, .006, 2.25), (1.02, .164, .117, .112, .004, 2.3)])
def coat_field(x, y, z, kind='parka', puff=1.0):
    """Distance to a garment over the body: torso, sloping shoulders, sleeves. kind: parka (quilted, thick) or shirt."""
    P = np.stack([x, y, z], -1).reshape(-1, 3).astype(float); ax = np.abs(P[:, 0]); T = np.concatenate([SK, TB[1:]]); s, f, b, cz, p = (np.interp(P[:, 2], T[:, 0], T[:, i]) for i in range(1, 6)); r = np.where(P[:, 1] + cz > 0, f, b); thick = kind == 'parka'
    s = s - .020 * smooth(1.30, 1.42, P[:, 2]); q = (np.abs(ax / s) ** p + np.abs((P[:, 1] + cz) / r) ** p) ** (1 / p); radial = np.hypot(ax, P[:, 1] + cz); dt = radial * (1 - 1 / np.maximum(q, 1e-3)); dt = np.maximum(dt, P[:, 2] - 1.50 + .55 * np.maximum(ax - .07, 0)) * .90
    Q = np.stack([ax, P[:, 1], P[:, 2]], 1)
    def bar(a, c, ra, rb): a, c = np.array(a), np.array(c); d = c - a; L = d @ d; h = np.clip((Q - a) @ d / L, 0, 1); return np.linalg.norm(Q - a - h[:, None] * d, axis=1) - (ra + (rb - ra) * h), h * math.sqrt(L)
    d0, _ = bar((.02, -.012, 1.472), (.145, -.004, 1.398), .058, .050); dt = smin(dt, d0, .05)
    top = SHn + np.array((-.022, 0, -.022)); U = ELn - top; U /= np.linalg.norm(U); d1, h1 = bar(top, ELn, .053, .0475); d2, h2 = bar(ELn, WRn, .0475, .036); da = smin(d1, d2, .02); along = np.where(d1 < d2, h1, .285 + h2); waist = gauss(P[:, 2] - 1.028, .022)
    if thick:
        q1 = np.abs(np.cos(math.pi * (P[:, 2] - 1.028) / .072 + math.pi / 2)) ** .55; q2 = np.abs(np.sin(math.pi * (along + .012) / .066)) ** .55; seam = .5 + .5 * np.cos(np.clip(P[:, 0] / .010, -math.pi, math.pi))
        dt = dt - (.0125 + puff * .0135 * q1 * (1 - .8 * waist)) * (1 - .85 * waist) + puff * .004 * seam * (P[:, 1] > 0); da = da - (.0095 + puff * .0115 * q2); d = smin(dt, da, .055)
        d = d - puff * (.0040 * fbm(P, 15, 3, 31) + .0016 * fbm(P * np.array((1, 1, 2.0)), 42, 2, 33))
    else:
        d = smin(dt - .0090 * (1 - .5 * waist), da - .0065, .045); arm = smooth(.02, -.02, da - dt); u = np.arctan2(Q[:, 1] - SHn[1] - along * .5, Q[:, 0] - SHn[0] - along * .4)
        S2 = np.stack([u * .035, along * 2.6, 0 * u], 1); T2 = P * np.array((1, 1, 2.3)); bend = .35 + 1.0 * gauss(along - .285, .085) + .6 * smooth(.40, .50, along); low = .5 + 1.0 * smooth(1.18, 1.05, P[:, 2])
        d = d - puff * (arm * bend * (.0052 * fbm(S2, 16, 3, 51) + .0012 * np.sin(along * 150 + 5 * fbm(P, 9, 1, 52))) + (1 - arm) * low * .0052 * fbm(T2, 12, 3, 53))
    return d.reshape(np.shape(x))
def parka_field(x, y, z, puff=1.0): return coat_field(x, y, z, 'parka', puff)
def solid(field, box, step, name='solid'):
    ax = [np.arange(a, b, step) for a, b in box]; D = np.empty([len(a) for a in ax], np.float32)
    for j in range(0, len(ax[1]), 16): x, y, z = np.meshgrid(ax[0], ax[1][j:j + 16], ax[2], indexing='ij'); D[:, j:j + 16, :] = field(x, y, z)
    g = openvdb.FloatGrid(1.0); g.copyFromArray(np.clip(D, -.03, .03)); P, T, Q = g.convertToPolygons(0, 0); P = P * step + np.array([b[0] for b in box]); me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], T.tolist() + Q.tolist()); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def w_skirt(p):
    if p.z > 1.03: return w_shirt(p)
    T = .86 * (1 - st(.70, .985, p.z)); r = st(-.13, .13, p.x); w = {'hips': 1 - T, 'thighR': T * r, 'thighL': T * (1 - r)}; return blend(w, w_shirt(p), st(.985, 1.03, p.z))
HEM = .757
def parka():
    box = ((-.47, .47), (-.24, .44), (.70, 1.53)); hi = setmat(solid(parka_field, box, .0042), 'parka'); base = solid(lambda *a: parka_field(*a, puff=.62), box, .0072)
    keep = lambda p: HEM < p.z < 1.486 and not (along_arm(p)[1] > .512 and abs(p.x) > .17 and p.z > .94); trim(hi, keep); trim(base, keep); lo = setmat(lighten(smoothed(base, 2), 2050, temp=False), 'parka'); drop(base)
    def lay(c, n):
        s, a, off = along_arm(c)
        if abs(c.x) > .165 and off.length < .12 and a > .01 and c.z > 1.0:
            D = ARM_U if a < .285 else ARM_F; side = D.cross(V((0, 0, 1))).normalized(); up = side.cross(D)
            def ang(p): _, _a, o = along_arm(p); return math.atan2(o.dot(side), o.dot(up))
            u = wrap(ang, .066, 0, c); return lambda p: (u(p) + (1.7 if s > 0 else 2.4), along_arm(p)[1])
        if n.z > .62 and c.z > 1.3: return lambda p: (p.x + 5, p.y)
        u = wrap(lambda p: math.atan2(p.x, p.y), .185, 0, c); return lambda p: (u(p) + 3.6, p.z)
    charts(lo, lay); bv = BVHTree.FromObject(lo, bpy.context.evaluated_depsgraph_get()); fine = tree_of(hi, 3)
    global COAT
    def COAT(a, z, o=0, tr=None):
        d = V((math.sin(a), math.cos(a), 0)); c = V((0, -.006, z)); h = (tr or bv).ray_cast(c + d * .45, -d); q = h[0] if h[0] and abs(h[0].x) < .30 else c + d * .17; return q + d * o
    # pockets with flaps on the skirt
    L, H = [lo], [hi]
    for s in (-1, 1):
        def pk(x, z, o, s=s): a = s * .62 + x / .175; qs = [COAT(a + e, .872 + z + g, 0) for e in (-.05, 0, .05) for g in (-.01, .01)]; d = V((math.sin(a), math.cos(a), 0)); c = V((0, -.006, .872 + z)); return c + d * (max(V((q.x, q.y + .006)).length for q in qs) + o)
        L.append(patch(pk, .118, .104, .0100, .006, 'parka', 0, (2, 0), .004, rim=-.010)); H.append(patch(pk, .118, .104, .0100, .006, 'parka', .003, puff=.005, rough=.0016, seed=s + 5, rim=-.010)); H.append(rim_stitch(pk, .118, .104, .0104, .006))
        fl = shifted(pk, 0, .044, .008); L.append(patch(fl, .126, .040, .0080, .004, 'parka', 0, (2, 0), rim=-.004, arc=1)); H.append(patch(fl, .126, .040, .0080, .004, 'parka', .0028, puff=.002, rough=.0012, rim=-.004)); H.append(rim_stitch(fl, .126, .040, .0084, .005)); H.append(patch(shifted(fl, 0, -.008), .014, .014, .0100, .002, 'buckle', .0016, rim=.002))
    add('parka', L, H, w_skirt)
    # fur: hem, cuffs, turned-down hood, and the edge down the front
    ang = lambda t: (np.asarray(t) % 1 - .5) * TAU
    hemr = np.array([COAT((i / 48 - .5) * TAU, HEM + .006, .004)[:] for i in range(48)]); hemr = (np.roll(hemr, 1, 0) + 2 * hemr + np.roll(hemr, -1, 0)) / 4; f = tube(list(hemr), .0215, closed=True, squash=1.25); lo2, hi2 = [surf(f, 6, 24, 'fur')], [surf(f, 130, 760, 'fur', furry(.0055))]; add('furhem', lo2, hi2, w_skirt)
    L, H = [], []
    side = np.array(ARM_F.cross(V((0, 0, 1))).normalized()); upv = np.cross(side, np.array(ARM_F))
    for s in (-1, 1):
        c = np.array(arm_point(.506)); r = lambda t, s=s: (c + (side * np.sin(TAU * t)[..., None] + upv * np.cos(TAU * t)[..., None]) * .0475) * np.array((s, 1, 1)); f = tube(r, .0185, up=tuple(np.array(ARM_F) * (s, 1, 1)), closed=True, squash=1.35); L.append(surf(f, 6, 13, 'fur')); H.append(surf(f, 100, 300, 'fur', furry(.0045)))
    add('furcuffs', L, H, w_shirt)
    hood = lambda t: (lambda a: np.stack([.1040 * np.sin(a), -.012 + .1010 * np.cos(a) - .010 * smooth(.3, -.9, np.cos(a)), 1.4880 - .0250 * np.cos(a) - .004 * np.sin(a) ** 2], -1))(ang(t)); w = lambda t: .0300 + .0100 * smooth(.2, -.8, np.cos(ang(t))); f = tube(hood, w, closed=True, squash=.92); add('furhood', [surf(f, 8, 20, 'fur')], [surf(f, 170, 560, 'fur', furry(.0065))], w_hood)
    sack = lambda u, v: (lambda a, t: (np.sin(a) * (.112 - .035 * t), -.098 - .034 * np.cos(a * 1.1) - .046 * np.sin(math.pi * np.clip(t * .9 + .08, 0, 1)) * np.cos(a * 1.05), 1.462 - .150 * t * (.55 + .45 * np.cos(a))))((u - .5) * 2.7, v); add('hood', [surf(sack, 9, 5, 'parka', closed=False)], [surf(sack, 170, 120, 'parka', lambda u, v, P: .0060 * noise3(P, 22, 41, 3), closed=False)], w_vest)
    q = [COAT(0, z, .004) for z in (1.435, 1.38, 1.30, 1.22, 1.14, 1.07, 1.03, .98, .90, .82, .765)]; f = tube([(p.x, p.y, p.z) for p in q], .0230, up=(1, 0, 0), squash=.55); g = lambda u, v: f(u, v); add('furfront', [surf(g, 6, 18, 'fur')], [surf(g, 100, 640, 'fur', furry(.0050))], w_skirt)
def w_hood(p): n = st(1.45, 1.50, p.z) * .30; return {'chest': 1 - n, 'neck': n}

# ---------- bandoliers: a strap over his left shoulder, with baubles (over the sweater) or candy canes (over the parka) ----------
def strap_path(tree, off, n=44, most=.02):
    """Round the body from the left shoulder to the right hip and back up; smoothed so that it hangs taut."""
    out = []; c0 = V((.030, 0, 1.285)); ax = V((.80, 0, .60)).normalized(); u = V((0, 1, 0)); w = ax.cross(u).normalized(); tilt = (u, w)
    for i in range(n): t = TAU * i / n; d = u * math.cos(t) + w * math.sin(t); h = tree.ray_cast(c0 + d * .6, -d); r = (h[0] - c0).length if h[0] else .2; q = BODY().ray_cast(c0 + d * .6, -d); r = min(r, (q[0] - c0).length + most) if q[0] else r; out.append((d, r))
    R = np.array([r for _, r in out]); R = np.minimum(R, .30)
    for _ in range(3): R = np.maximum(R, (np.roll(R, 1) + np.roll(R, -1)) / 2 - .0005)
    return [c0 + d * (r + off) for (d, _), r in zip(out, R)], [d for d, _ in out]
_body = []
def BODY():
    if not _body: o = torso_loft([1.0 + .02 * i for i in range(24)], 0); _body.append(BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())); drop(o)
    return _body[0]
def bandolier(name, tree, kind):
    P, N = strap_path(tree, .005, most=.022 if kind == 'bauble' else .046); P2, N2 = P + P[:1], N + N[:1]; lo, hi = [ribbon(P2[::2], N2[::2], .044, .006, 'strap', 0)], [ribbon(P2, N2, .044, .006, 'strap', 3), edge_stitch(P2, N2, .044, .0064)]
    front = [i for i in range(len(P)) if N[i].y > .42]; back = [i for i in range(len(P)) if N[i].y < -.42]; back = back if back[-1] - back[0] < len(P) - 1 else sorted(back, key=lambda i: (i + len(P) // 2) % len(P))
    f, b = (6, 4) if kind == 'bauble' else (4, 2); todo = [(front, k, f) for k in range(f)] + [(back, k, b) for k in range(b)]
    for side, k, n in todo:
        path = pathf([P[i][:] for i in side]); nor = pathf([N[i][:] for i in side])
        t = (k + .55) / (n + .1); p = path(np.array(t)); d = nor(np.array(t)); d = d / np.linalg.norm(d); tg = path(np.array(min(1, t + .02))) - path(np.array(max(0, t - .02))); tg /= np.linalg.norm(tg); s = np.cross(d, tg)
        if kind == 'bauble':
            c = p + d * .0225; m = ('bauble1', 'bauble2', 'bauble3')[k % 3]; r = .0205; lo.append(surf(egg(c, r), 9, 5, m)); hi.append(surf(egg(c, r), 90, 60, m)); hi.append(surf(egg(c + np.array((0, 0, r)), .0055), 24, 16, 'buckle'))
        else:
            q = p + d * .0135; up = np.array((0, 0, 1.)) - d * d[2]; up /= np.linalg.norm(up); sd = np.cross(up, d); L = [q - up * .046, q - up * .012, q + up * .022] + [q + up * (.022 + .0155 * math.sin(e)) + sd * .0155 * (1 - math.cos(e)) for e in (.9, 1.75, 2.6, 3.3)]; f = tube([x.tolist() for x in L], .0066, up=tuple(d)); mats = ['cane1', 'cane2'] * 7; lo.append(surf(f, 4, 13, mats)); hi.append(surf(f, 40, 13 * 8, sum([[x] * 8 for x in mats], [])))
            lp = lambda x, z, o, q=q, up=up, sd=sd, d=d: V(q + sd * x - up * (.012 - z) + d * (o - .004)); lo.append(patch(lp, .026, .020, .0125, .003, 'strap', 0, rim=-.004, arc=1)); hi.append(patch(lp, .026, .020, .0125, .003, 'strap', .0018, rim=-.004))
    add(name, lo, hi, w_strapped)
def w_strapped(p): w = w_torso(p); return {k: v for k, v in w.items() if v > .02}

def bandoliers():
    dg = bpy.context.evaluated_depsgraph_get(); tr = lambda n: BVHTree.FromObject(next(lo for k, lo, _ in PIECES if k == n), dg); bandolier('baubles', tr('shirt'), 'bauble'); bandolier('canes', tr('parka'), 'cane')
