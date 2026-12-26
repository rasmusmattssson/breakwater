# Santa, who flies the sleigh: a real old face, a beard of strands, a velvet coat with folds, sheepskin trim, leather gloves on the reins, goggles pushed up on the hat.
#   bash tools/turn.sh blender -b --factory-startup -P blender/intro_santa.py -- size=2048 [draft] [shape]      -> blender/out/santa.glb, suit-*.png, wool-*.png, face-*.png
# Origin at the seat, forward = -Z in the game. The face is grown from the project's own head (head_shape.py, head_people.py) as a person of its own.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_fur import *
import intro_surfaces as IS, head_shape as HS, head_people as HP, head as HD
OPT = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(OPT.get('size', 2048)); DRAFT = 'draft' in sys.argv; SHAPE = 'shape' in sys.argv
reset(); bpy.context.scene.unit_settings.scale_length = 1; seed(31); rng = np.random.default_rng(9); I = np.interp; node, vec = photo.node, photo.vec
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); lin_ = lambda h: arr(IS.lin(h))
def nz(Q, f, seed): return arr([noise.noise(Vector(q * f) + Vector((seed * 7.7, seed * 3.1, 0))) for q in Q])
def ridge(Q, f, seed): return 1 - 2 * np.abs(nz(Q, f, seed))
def push(o, fn):
    V, N = verts(o), vnorm(o); o.data.vertices.foreach_set('co', (V + N * fn(V, N)[:, None]).astype('f4').ravel()); o.data.update(); return o
def seg_t(Q, a, b): a, b = arr(P(*a)), arr(P(*b)); u = b - a; L = np.linalg.norm(u); t = (Q - a) @ u / L; return t, np.linalg.norm(Q - a - np.clip(t, 0, L)[:, None] * u / L, axis=1), L
# ---------------------------------------------------------------- the face
KIT = HP.Person('Santa', '#cb8d76', seed=11, age=1.0, hair='#cfcac0', brow='#d6d2c9', brow_thick=1.7, brow_low=.0006, grey=.95, beard=.40, tash=.35, blush=1.15, iris='#4d7fa6', lids=(-5, 3), lip='#a4564f', lip_paint=.45, oil=.62, moles=3, liner=.2, freckles=.12,
  moves=[(HP.CHEEK, (.026, .034, .018), (.0062, .0066, .0012)), (HP.JAW, (.034, .05, .034), (.0070, .001, -.001)), (HP.BROW, (.024, .03, .009), (0, .0022, -.0012)), ((.036, .075, 1.622), (.018, .03, .009), (0, .0018, .0008))], sizes=[(HP.NOSE, (.022, .03, .030), (1.14, 1.05, 1.0)), (HP.TIP, (.022, .03, .018), (1.30, 1.10, 1.12)), (HP.LIPS, (.034, .03, .014), (.96, 1, .9))])
HK, H0 = 1.13, np.array([0, .030, -.772]); HC = np.array([0, .03, .86]); toward = lambda p: (np.asarray(p, float) + H0 - HC) * HK + HC
FS = 512 if DRAFT else 1024; cache = os.path.join(TMP, f'santa-face{FS}.npz')
if not os.path.exists(cache):
    Z = np.load(HD.CACHE); P0, F0, uv0 = Z['P'], Z['F'], Z['uv']; tri_, W0 = HD.raster(uv0, FS); ok = tri_ >= 0; G = HD.settle((P0[F0[tri_[ok]]] * W0[ok][:, :, None]).sum(1), 7, .0010); _, n0 = HD.grad(G); sh = np.ones(len(G))
    for d, k in ((.003, .22), (.008, .26), (.018, .30), (.036, .24)): q = G + n0 * d; sh -= k * np.clip(1 - HS.field(*q.T) / d, 0, 1)
    np.savez(cache, P=P0, F=F0, uv=uv0, face=tri_, W=W0, G=G, n0=n0, sh=np.clip(sh, 0, 1)); log('face surface found')
Z = np.load(cache); HP_, HF_, HU_ = Z['P'], Z['F'], Z['uv']
face = HD.mesh_of(KIT.bend(HP_), HF_, 'face', 'face'); face.data.uv_layers.new(name='uv'); face.data.uv_layers[0].data.foreach_set('uv', HD.tile(HU_.reshape(-1, 2), 0, 1, 1).astype('f4').ravel())
if not SHAPE:
    C_, X_ = HD.picture(face, HP_, KIT, FS, Z['face'], Z['W'], Z['G'], Z['n0'], Z['sh']); a = np.ones((FS, FS)); a[Z['face'] >= 0] = .35 + .65 * Z['sh']; nx, ny = X_[..., 0] * 2 - 1, X_[..., 1] * 2 - 1; pics = dict(color=HD.tone(C_), orm=np.stack([a, X_[..., 2], 0 * a], -1), normal=np.stack([X_[..., 0], X_[..., 1], np.sqrt(np.clip(1 - nx * nx - ny * ny, .01, 1)) * .5 + .5], -1))
    for k, A in pics.items(): img = bpy.data.images.new('face-' + k, FS, FS, alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'; B_ = np.ones((FS, FS, 4), 'f4'); B_[..., :3] = A; img.pixels.foreach_set(B_[::-1].ravel()); save_image(img, os.path.join(TMP, f'face-{k}.png'))
    log('face painted')
face.data.vertices.foreach_set('co', toward(verts(face)).astype('f4').ravel()); face.data.update(); smooth_by(face, 180); face_n = vnorm(face).copy()
SUIT = Set('suit'); EYES = []
for name, p, f, e in HD.eye_parts():
    if name == 'eye': q = KIT.bend_eye(p, 'eye'); EYES.append(toward(KIT.bend_eye(np.array([HS.EYE * (np.sign(p[:, 0].mean()), 1, 1)]).repeat(2, 0), 'eye'))[0]); o = dress(HD.mesh_of(toward(q), f, 'eye', 'eye')); SUIT.add(o, part='head', sharp=0, w=2.2)
# ---------------------------------------------------------------- coat, trousers, hat: cloth with folds
ARM = [(.22, .575, 0), (.33, .36, .12), (.205, .33, .38)]; vox = .0085 if DRAFT else .0065
coat = melt([ball(0, .04, -.02, .25, .16, .24), ball(0, .245, .055, .272, .25, .272), ball(0, .5, -.01, .242, .22, .188), cap((-.17, .6, -.02), (.17, .6, -.02), .108, .108), ball(0, .02, .2, .24, .13, .2), cap((0, .60, -.02), (0, .70, .0), .115, .085)] + [cap((s * .13, .0, .1), (s * .17, .0, .36), .128, .124) for s in (-1, 1)] + [cap((s * .23, .565, 0), (s * .33, .36, .12), .100, .086) for s in (-1, 1)] + [cap((s * .33, .36, .12), (s * .215, .332, .355), .086, .070) for s in (-1, 1)], 'velvet', vox, 7)
def folds(Q, N):
    x, f, z = Q.T; s = np.sign(x); X = np.abs(x); h = .0055 * ridge(Q * (1, 1, .55), 7.5, 1) + .0030 * ridge(Q, 17, 2)
    h -= .013 * np.exp(-((z - .17) / .020) ** 2) * (X < .30) * (np.hypot(x, f) > .15); an = np.arctan2(x, f - .03); h += .0075 * np.sin(an * 15 + 2.5 * nz(Q, 4, 3)) * sm(.13, .05, z) * sm(-.10, -.02, z) * (f < .30) + .0055 * np.sin(an * 21 + 3 * nz(Q, 5, 4)) * np.exp(-((z - .225) / .035) ** 2) * (X < .27)
    A = arr(P(.205, .47, .05)); d = np.stack([X, f, z], 1) - A; r = np.linalg.norm(d, axis=1); w = np.arctan2(d[:, 2], -d[:, 0]); h += .0080 * np.sin(w * 11 + r * 14 + 2 * nz(Q, 6, 5)) * np.exp(-((r - .10) / .075) ** 2) * (f > -.05)                                       # pulled from the armpit across the chest
    for a, b, e in ((ARM[0], ARM[1], 1), (ARM[1], ARM[2], 0)):
        t, q, L = seg_t(np.stack([X, f, z], 1), a, b); g = np.exp(-((t - L * e) / .062) ** 2) * (q < .135); h += .0080 * np.sin(t * 135 + 3.2 * nz(Q, 9, 6) + s) * g + .0045 * ridge(np.stack([t * 9, w * 1.2, 0 * t], 1), 1.6, 7) * (q < .13) * np.exp(-((t - L * .5) / .1) ** 2)
    return h
push(coat, folds); dt = tree_of([coat]); log('coat', tris(coat)); mod(coat, 'DECIMATE', ratio=(6000 if DRAFT else 17000) / tris(coat)); SUIT.add(dress(coat), part='soft', sharp=0, w=1.)
for s in (-1, 1):
    leg = melt([cap((s * .17, .0, .30), (s * .18, -.02, .46), .108, .094), cap((s * .18, -.02, .47), (s * .18, -.27, .52), .096, .080)], 'velvet2', .0075, 5)
    def lf(Q, N): t, q, L = seg_t(Q, (s * .18, -.02, .47), (s * .18, -.27, .52)); return .006 * np.sin(t * 95 + 3 * nz(Q, 9, 8)) * np.exp(-((t - .02) / .06) ** 2) + .007 * np.sin(t * 80 + 3 * nz(Q, 8, 9)) * np.exp(-((t - L) / .07) ** 2) + .004 * ridge(Q, 13, 10)
    push(leg, lf); mod(leg, 'DECIMATE', ratio=1900 / tris(leg)); SUIT.add(dress(leg), part='hips', sharp=0, w=.8)
UP = .026
hat = melt([ball(0, .955 + UP, .020, .125, .085, .131), cap((0, .985 + UP, 0), (.018, 1.095 + UP, -.065), .102, .076), cap((.018, 1.095 + UP, -.065), (.048, 1.09 + UP, -.195), .070, .046), cap((.048, 1.09 + UP, -.195), (.082, .985 + UP, -.285), .043, .028)], 'velvet', .0065, 5)
def hf(Q, N): Q = Q - (0, 0, UP); x, f, z = Q.T; an = np.arctan2(x, f); return .0060 * np.sin(an * 9 + 3 * nz(Q, 7, 11)) * sm(1.06, .98, z) + .0065 * np.sin((f * 80 - z * 50) + 3 * nz(Q, 9, 12)) * np.exp(-((Q - arr(P(.02, 1.09, -.10))) ** 2).sum(1) / .0065) + .0050 * np.sin((f * 60 + z * 90) + 3 * nz(Q, 9, 13)) * np.exp(-((Q - arr(P(.055, 1.07, -.23))) ** 2).sum(1) / .0045) + .0028 * ridge(Q, 20, 14)
push(hat, hf); mod(hat, 'DECIMATE', ratio=(2000 if DRAFT else 4200) / tris(hat)); SUIT.add(dress(hat), part='head', sharp=0, w=1.1)
# ---------------------------------------------------------------- leather: boots, gloves, belt, goggles
def around(tree, centre, tilt, w, n=72, off=.009, m=5, r=.8, upright=False):
    """Rays from outside find the body; a band lies on it. upright: a band round a standing body, else round something that lies along f."""
    c = arr(P(*centre)); R_ = np.array(Euler((math.radians(tilt), 0, 0)).to_matrix()); A = np.linspace(0, 2 * math.pi, n); base = np.zeros((n, m, 3))
    for i, a in enumerate(A):
        for k in range(m): d = R_ @ (np.array([math.sin(a), math.cos(a), 0]) if upright else np.array([math.cos(a), 0, math.sin(a)])); o = c + R_ @ (np.array([0, 0, (k / (m - 1) - .5) * w]) if upright else np.array([0, (k / (m - 1) - .5) * w, 0])); h = tree.ray_cast(Vector(o + d * r), Vector(-d), r); base[i, k] = (arr(h[0]) if h[0] else o + d * .1) + d * off
    for _ in range(5): base[1:-1] = (base[:-2] + base[1:-1] * 2 + base[2:]) / 4; base[:, 1:-1] = (base[:, :-2] + base[:, 1:-1] * 2 + base[:, 2:]) / 4
    base[-1] = base[0]; return base
def strap(base, mat, th=.007, part='soft', w=1.):
    mid = base[:, base.shape[1] // 2]; S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]); T_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(base[len(base) // 2], axis=0), axis=1))]); T_ -= T_[-1] / 2; o = grid(base, mat, S, T_, closed=False, maxlen=1.1); ce = base.mean((0, 1)); k = o.data.polygons[len(o.data.polygons) // 2]
    if Vector(k.normal).dot(k.center - Vector(ce)) < 0: o.data.flip_normals()
    thick(o, th); SUIT.add(o, part=part, sharp=60, w=w); return S
belt = around(dt, (0, .170, .03), 0, .078, 84, .006, 5, .7, True); strap(belt, 'belt', .0075, w=1.2)
f0 = belt[0, 2]; sq = lambda w, h, e=.30: [(math.copysign(abs(math.cos(a)) ** e, math.cos(a)) * w, math.copysign(abs(math.sin(a)) ** e, math.sin(a)) * h, 0) for a in np.linspace(.001, 6.284, 49)]
Mb = at(f0 + np.array([0, .013, 0]), (0, 1, 0)); SUIT.add([pipe(sq(.062, .054), .0075, 'brass', 12, caps=False), pipe(sq(.049, .041), .0028, 'brass', 8, caps=False), pipe([(-.060, 0, .004), (.0, .001, .0085), (.060, 0, .004)], .0042, 'brass', 8)], copies=[Mb], part='soft', w=1.6)
btn = turned([(-.004, 0), (-.004, .0145), (.001, .0165), (.004, .0155), (.0055, .0120), (.0045, .0100), (.0060, .0070), (.0072, .003), (.0074, 0)], 'brass', 24); Ms = []
for y in (.30, .39, .48):
    for s in (-1, 1): h = dt.ray_cast(P(s * .082, y, .9), Vector((0, -1, 0))); Ms.append(at(arr(h[0]) + arr(h[1]) * .004, h[1], y * 9 + s))
SUIT.add(btn, copies=Ms, part='soft', w=1.8)
for y in (.30, .39, .48):                                                        # braided loops from button to button, over the fur strip
    for k in (-1, 1): p_ = [arr(dt.ray_cast(P(x, y + k * .006, .9), Vector((0, -1, 0)))[0]) + np.array([0, .005 + .040 * math.exp(-(x / .032) ** 4), k * .006 * math.cos(x * 19)]) for x in np.linspace(-.082, .082, 23)]; SUIT.add(cord(curve(p_, 90), .0042, 'braid', pitch=.018), part='soft', w=1.)
for s in (-1, 1):
    boot = melt([cap((s * .18, -.23, .518), (s * .18, -.37, .530), .087, .070), ball(s * .182, -.395, .545, .058, .052, .072), cap((s * .182, -.402, .56), (s * .190, -.418, .685), .054, .046), ball(s * .191, -.412, .70, .048, .040, .042)], 'boot', .0065, 5)
    def bf(Q, N): t, q, L = seg_t(Q, (s * .18, -.23, .518), (s * .18, -.39, .54)); return .0055 * np.sin(t * 120 + 3.5 * nz(Q, 8, 20)) * np.exp(-((t - .11) / .05) ** 2) + .0022 * ridge(Q, 24, 21) + .0035 * np.sin(Q[:, 1] * 170 + 3 * nz(Q, 9, 22)) * np.exp(-((Q[:, 1] - .635) / .022) ** 2) * (Q[:, 2] > -.40)
    push(boot, bf); mod(boot, 'DECIMATE', ratio=2600 / tris(boot)); SUIT.add(dress(boot), part='hips', sharp=0, w=1.)
    out_ = [(s * .186 + math.cos(a) * (.052 + .010 * math.sin(a)) + s * .004 * math.sin(a), .610 + math.sin(a) * .137) for a in np.linspace(0, 6.283, 41)]; rows = [[(x, y, z) for x, y in out_[:-1]] for z in (-.448, -.470)]; ce = arr(rows[0]).mean(0); rows = [[(ce[0] + (p[0] - ce[0]) * .1, ce[1] + (p[1] - ce[1]) * .1, z) for p in rows[0]] for z in (-.447,)] + rows + [[(ce[0] + (p[0] - ce[0]) * .1, ce[1] + (p[1] - ce[1]) * .1, z) for p in rows[0]] for z in (-.471,)]; SUIT.add(grid(rows, 'sole', [0, .05, .072, .12], np.linspace(0, .72, 41), closed=True), part='hips', sharp=35, w=.6)
    # a fist round the reins, thumb on top
    a, b_ = arr(P(s * .33, .36, .12)), arr(P(s * .205, .33, .38)); d = unit(b_ - a); up = np.array([0, 0, 1.]); up = unit(up - d * (d @ up)); inn = unit(np.cross(d, up)); inn = inn * (1 if inn[0] * s < 0 else -1); hand = b_ + d * .030; T2 = lambda v: (v[0], v[2], v[1]); parts = [cap(T2(b_ - d * .045), T2(hand), .041, .036), ball(*T2(hand + d * .022), .034, .045, .036)]
    for i in range(4): y = .034 - i * .0225; k = hand + up * y - inn * .020; q1, q2_, q3 = k + d * .050, k + d * (.060 - .004 * i) + inn * .030, k + d * .026 + inn * .044; parts += [cap(T2(k + d * .012), T2(q1), .0138, .0132), cap(T2(q1), T2(q2_), .0132, .0125), cap(T2(q2_), T2(q3), .0125, .0112)]
    parts += [cap(T2(hand + up * .030 + inn * .006), T2(hand + up * .046 + d * .034 + inn * .012), .0165, .0140), cap(T2(hand + up * .046 + d * .034 + inn * .012), T2(hand + up * .040 + d * .062 + inn * .022), .0138, .0120)]; glove = melt(parts, 'glove', .0036, 4)
    push(glove, lambda Q, N: .0016 * ridge(Q, 48, 23) + .0010 * ridge(Q, 95, 24)); mod(glove, 'DECIMATE', ratio=3000 / tris(glove)); SUIT.add(dress(glove), part='soft', sharp=0, w=1.7)
# goggles pushed up on the brim
gz, gt = .972 + UP, 22
gc = [P(math.sin(a) * .155, gz - .018 * math.cos(a) * 0 - .02 * (1 - math.cos(a)) * .5, .022 + math.cos(a) * .168) for a in np.linspace(.42, 6.283 - .42, 50)]; SUIT.add(pipe(gc, .0022, 'gogstrap', section=[(-7, 1), (7, 1), (7, -1), (-7, -1)], up=(0, 0, 1)), part='head', sharp=40, w=1.)
for s in (-1, 1):
    M_ = at(P(s * .040, gz + .002, .183), (s * .22, 1, .30)); cup = turned([(-.026, .030), (-.018, .0385), (0, .0385), (.004, .0400), (.012, .0400), (.014, .0370), (.012, .0345), (.006, .0340)], 'brass', 40); rim = turned([(-.030, .026), (-.034, .036), (-.024, .042), (-.018, .039), (-.018, .030)], 'glove', 32); lens = turned([(.0055, .0345), (.0085, .026), (.0105, .014), (.0112, 0)], 'lens', 32); SUIT.add([cup, rim, lens], copies=[M_], part='head', w=1.8)
    SUIT.add(turned([(-.002, 0), (-.002, .0045), (.0015, .0045), (.003, .002), (.0032, 0)], 'brass', 12), copies=[M_ @ at((math.cos(a) * .0385, math.sin(a) * .0385, .0135), (0, 0, 1)) for a in np.arange(6) / 6 * 6.283 + .3], part='head', w=1.8)
SUIT.add(pipe([P(-.012, gz + .004, .198), P(0, gz + .009, .203), P(.012, gz + .004, .198)], .0052, 'brass', 10), part='head', w=1.6)
# ---------------------------------------------------------------- hair and sheepskin
def tuft_(pts, r, seg=12): return _strip(tube([P(*p) for p in pts], r, 'x', seg))
def _strip(o): o.data.materials.clear(); return o
beard = [ball(0, .728, .122, .092, .075, .060), ball(0, .660, .158, .112, .085, .064), cap((0, .64, .180), (.004, .485, .252), .086, .034), cap((-.060, .665, .152), (-.056, .535, .222), .060, .026), cap((.060, .665, .152), (.064, .548, .222), .060, .026), cap((-.028, .60, .20), (-.030, .455, .262), .050, .016), cap((.030, .60, .20), (.036, .470, .262), .050, .016)]
for s in (-1, 1): beard += [cap((s * .087, .905, .020), (s * .088, .815, .045), .020, .032), cap((s * .088, .815, .045), (s * .060, .755, .098), .034, .048), cap((s * .082, .89, -.02), (s * .080, .76, -.03), .026, .046), cap((s * .013, .815, .172), (s * .054, .796, .166), .0125, .0165), cap((s * .054, .796, .166), (s * .098, .758, .138), .0165, .0100), cap((s * .098, .758, .138), (s * .120, .757, .116), .0100, .0045)]
beard += [cap((x0, .885, -.062 - .014 * (x0 == 0)), (x0 * 1.25 + .006, .70 - .02 * (i % 2), -.092 - .012 * (i % 2)), .050, .036) for i, x0 in enumerate((-.072, -.036, 0, .036, .072))]
beard = melt(beard, 'wool', .0058, 3); push(beard, lambda Q, N: .0070 * ridge(Q * (1, 1, .22) + np.stack([.012 * np.sin(Q[:, 2] * 52), 0 * Q[:, 0], 0 * Q[:, 0]], 1), 30, 30) * sm(.92, .86, Q[:, 2]) * (1 - .6 * np.exp(-((Q[:, 2] - .795) / .03) ** 2) * (Q[:, 1] > .10)) + .0085 * ridge(Q * (1, 1, .30) + np.stack([.016 * np.sin(Q[:, 2] * 38), 0 * Q[:, 0], 0 * Q[:, 0]], 1), 17, 36) * sm(.02, -.05, Q[:, 1])); beard_t = tree_of([beard]); mod(beard, 'DECIMATE', ratio=5600 / tris(beard))
trim = [_strip(tube([P(.123 * math.sin(a), .930 + UP + .010 * math.cos(a), .022 + .130 * math.cos(a)) for a in np.linspace(0, 6.283, 40)], .0315, 'x', 14, cap=False)), ball(.088, .955 + UP, -.305, .050, .050, .050)]
ring_ = around(dt, (0, -.035, .08), 0, .02, 56, -.004, 3, .8, True)[:, 1]; trim.append(_strip(tube([Vector(q) for q in ring_], .043, 'x', 12, cap=False)))
for lo, hi, m_ in ((-.03, .108, 9), (.232, .60, 20)):                             # a flat band of fleece down the front, broad and uneven
    for x0 in (-.033, 0, .033): trim.append(_strip(tube([Vector(arr(h[0]) + np.array([.004 * math.sin(y * 41 + x0 * 90), -.012 + .003 * math.sin(y * 57 + x0 * 130), 0])) for h, y in ((dt.ray_cast(P(x0, y, 1), Vector((0, -1, 0))), y) for y in np.linspace(lo, hi, m_)) if h[0]], .031, 'x', 12)))
trim.append(_strip(tube([P(.158 * math.sin(a), .672 + .018 * math.cos(a) * -1, -.005 + .138 * math.cos(a)) for a in np.linspace(0, 6.283, 36)], .054, 'x', 12, cap=False)))
for s in (-1, 1): 
    a_, b_ = arr(P(s * .33, .36, .12)), arr(P(s * .205, .33, .38)); ax_ = unit(b_ - a_); e1 = unit(np.cross(ax_, (0, 0, 1.))); e2 = np.cross(ax_, e1)                     # cuffs: two rolls of fleece round the end of the sleeve
    for t_, r_ in ((.80, .067), (.96, .062)): c_ = a_ + (b_ - a_) * t_; trim.append(_strip(tube([Vector(c_ + e1 * r_ * math.cos(w_) + e2 * r_ * math.sin(w_)) for w_ in np.linspace(0, 6.283, 28)], .0275, 'x', 12, cap=False)))
    trim += [ cap((s * .18, -.188, .512), (s * .18, -.242, .522), .101, .100)]
trim = melt(trim, 'wool', .0075, 4); push(trim, lambda Q, N: .0055 * ridge(Q, 34, 31) + .0030 * ridge(Q, 70, 32)); mod(trim, 'DECIMATE', ratio=6200 / tris(trim)); log('beard, trim', tris(beard), tris(trim))
WOOL = Set('wool'); WOOL.add(dress(beard), sharp=0, w=1.35); WOOL.add(dress(trim), sharp=0, w=1.); WS = SIZE // 2 if DRAFT else SIZE; WOOL.layout(WS); SB, ST = picture_scale(Skin(beard)), picture_scale(Skin(trim))
tash = lambda Q: np.exp(-((Q[:, 2] - .806 + .55 * np.maximum(0, np.abs(Q[:, 0]) - .03)) / .021) ** 2) * sm(.128, .152, Q[:, 1] + .30 * np.abs(Q[:, 0]))
def hang(Q, N):
    x, f, z = Q.T; D = np.stack([.9 * x + .34 * np.sin(z * 58 + 5 * nz(Q, 11, 35)), .10 + 0 * x, -1 + 0 * x], 1); D[f < -.02] = (0, -.15, -1); T_ = np.stack([np.sign(x) * (.35 + 5 * np.abs(x)) , -.5 * np.abs(x) * 4, -.55 - 2.2 * np.abs(x)], 1); k = np.clip(tash(Q), 0, 1)[:, None]; return tangent(unit(D) * (1 - k) + unit(T_) * k, N)
def curly(Q, N): w = wander(Q, 13., 5.); a = np.cross(N, (0, 0, 1.)); a = unit(a + 1e-6); b = np.cross(N, a); t = w[:, 0] * 5; return tangent(a * np.cos(t)[:, None] + b * np.sin(t)[:, None] + np.array([0, 0, -.35]), N)
def white(Q, r, beardy): base = lin_(0xe4ddd0) if beardy else lin_(0xe9e2d4); c = base * r.uniform(.84, 1.16, len(Q))[:, None] * np.stack([np.ones(len(Q)), r.normal(.985, .015, len(Q)), r.normal(.95, .035, len(Q))], 1); g = r.random(len(Q)) < (.10 if beardy else .02); c[g] *= .66; return c * (1 - (.18 * np.clip(tash(Q), 0, 1) if beardy else 0 * Q[:, 0]))[:, None] * ((1, 1, 1) if beardy else np.stack([np.ones(len(Q)), .985 - .03 * np.clip(nz(Q, 9, 33), 0, 1), .95 - .10 * np.clip(nz(Q, 9, 33), 0, 1)], 1))
WSETS = []
if not SHAPE:
    k = 5 if DRAFT else 1; Q1, N1 = SB.scatter(120000 // k, rng); L1 = np.where(tash(Q1) > .5, .034, .070) * rng.uniform(.6, 1.3, len(Q1)); Q2, N2 = ST.scatter(150000 // k, rng)
    hair = [strands(Q1 - N1 * .001, N1, hang(Q1, N1), L1, .0013 * (2 if DRAFT else 1), .16, white(Q1, rng, True), rng, segs=5, messy=.09, droop=.25, clump=30., curl=.12), strands(Q2 - N2 * .001, N2, curly(Q2, N2), .026 * rng.uniform(.6, 1.3, len(Q2)), .0012 * (2 if DRAFT else 1), .62, white(Q2, rng, False), rng, segs=4, messy=.5, droop=.1, curl=.95)]
    log('strands', len(Q1), len(Q2)); both = [q.copy() for q in (beard, trim)]
    for q, o in zip(both, (beard, trim)): q.data = o.data.copy(); bpy.context.collection.objects.link(q)
    both = join(both); bake_strands('wool', both, hair, WS, far=.05, base=tuple(lin_(0xcfc6b7)), rough=.68, root=.80); [bpy.data.objects.remove(q) for q in hair + [both]]
LK = []
def plant(S_, n, w, flow_, L, W, lift, segs, droop, soft=.7, curl=.1, on=None):
    A, B, k = [], [], 0
    while k < n: q, nn = S_.scatter(n * 3, rng, w); A.append(q); B.append(nn); k += len(q)
    q, nn = np.concatenate(A)[:n], np.concatenate(B)[:n]; o, m, rr = locks(S_, q, nn, flow_(q, nn), L(q) if callable(L) else L, W, lift, rng, 'wool', segs=segs, droop=droop, soft=soft, curl=curl); LK.append((o, m, rr, 'beard' if S_ is SB else 'trim')); return o
fr = lambda q, n_: (q[:, 1] > -.02) * 1.
plant(SB, 900, lambda q, n_: fr(q, n_) * (1 - np.clip(tash(q) * 1.4, 0, 1)) * sm(.90, .84, q[:, 2]), hang, lambda q: .055 + .055 * sm(.80, .60, q[:, 2]), .0105, .20, 5, .35, .80, .22)
plant(SB, 300, lambda q, n_: np.clip(tash(q) * 1.6 - .5, 0, 1), hang, .042, .0066, .16, 4, .22, .78, .16)
plant(SB, 150, lambda q, n_: (q[:, 1] < .05) * sm(.92, .88, q[:, 2]) * 1., hang, .045, .012, .22, 3, .3)
plant(ST, 1500, lambda q, n_: np.ones(len(q)), curly, .025, .0125, .55, 2, .05, .66, .5)
# eyebrows: long white bristles that stand out over the eyes
qb, nb, db = [], [], []
for s in (-1, 1):
    for i in range(100): t = rng.random(); q = np.array([[s * (.0095 + .0385 * t), .12, HP.brow_line(np.array(t), KIT.brow_rise, KIT.brow_low) + rng.normal(0, .0032)]]); q[0, 1] = HS.field and HD.J.surface_y(q[:, 0], q[:, 2])[0]; _, g = HD.grad(q); qb.append(toward(KIT.bend(q))[0]); nb.append(g[0]); db.append((s * (.35 + 1.1 * t), .35, .55 - 1.15 * t))
qb, nb, db = arr(qb), arr(nb), arr(db); o, m, rr = locks(SB, qb, nb, tangent(unit(db), nb), .0240, .0052, .55, rng, 'wool', segs=3, droop=.30, messy=.25, soft=.7, curl=.12); LK.append((o, m, rr, 'head'))
log('locks', sum(tris(q[0]) for q in LK))
# ---------------------------------------------------------------- surfaces
def velvet(tint, wear=.5):
    def f(s):
        a = s.photo('velour_velvet', tint=tint, vary=1.3, bump=1.0, scale=.8); b = s.photo('poly_wool_herringbone', tint=tint, vary=.8, bump=1.4, scale=.55); n1, n2, n3 = s.noise(5., 5., .6, 1), s.noise(24., 5., .62, 2), s.noise(320., 3., .7, 3); c = s.mix(a['color'], b['color'], .5); nap = s.ramp(s.add(n1, s.mul(s.sub(n2, .5), .5)), .35, .68); c = s.mix(s.dark(c, .62), c, nap); rub = s.ramp(s.add(s.mul(s.edge, .75), s.mul(s.sub(n2, .5), .7), s.mul(s.sub(n1, .5), .4)), .42, .85); c = s.mix(c, 0x9c3a35, s.mul(rub, .42 * wear * 2)); c = s.mix(c, s.dark(c, .30), s.mul(s.ramp(s.corner, .12, .75), .85)); lint = s.ramp(n3, .70, .80); c = s.mix(c, 0xb9a59a, s.mul(lint, .30)); mud = s.mul(s.ramp(s.z, .04, -.22), s.ramp(n2, .35, .7)); c = s.mix(c, 0x2c211b, s.mul(mud, .55)); fine = s.grain(30., 260., 4., 9)
        return IS.weather(s, s.done(c, s.add(.74, s.mul(n2, .16), s.mul(rub, .06)), 0., s.bump(s.add(s.mul(n3, .45), s.mul(fine, .35), s.mul(n2, .6)), .0016, b['normal'], .95)), .45, .32)
    return f
def boot_(s): d = IS.leather(s, 0x1b120d, .0); sc = s.ramp(s.add(s.mul(s.edge, .8), s.mul(s.sub(s.noise(40., 5., .65, 4), .5), .9)), .45, .85); d['color'] = s.mix(d['color'], 0x6b4a33, s.mul(sc, .5)); salt = s.ramp(s.sub(s.noise(18., 5., .7, 6), s.mul(s.ramp(s.z, -.45, -.33), .35)), .46, .52); d['color'] = s.mix(d['color'], 0xa8a39a, s.mul(salt, .28)); d['rough'] = s.lerp(d['rough'], .75, s.mul(salt, .6)); return IS.weather(s, d, .8, .25)
def sole_(s): n1, n2 = s.noise(60., 5., .6, 1), s.noise(300., 3., .6, 2); st = s.op('SINE', s.mul(s.t, 700.)); return IS.weather(s, s.done(s.mix(s.col(0x15110e), s.col(0x3b3026), s.ramp(s.add(n1, s.mul(s.edge, .3)), .4, .8)), s.add(.7, s.mul(n1, .2)), 0., s.bump(s.add(s.mul(st, .4), n2), .0014)), .8, .5)
def glove_(s):
    d = IS.leather(s, 0x2b170d, .0); w = s.noise(9., 4., .6, 5); d['color'] = s.mix(d['color'], 0x7a5232, s.mul(s.ramp(s.add(s.mul(s.edge, .7), s.mul(s.sub(w, .5), .8)), .40, .85), .55)); return IS.weather(s, d, .6, .2)
def belt_(s):
    d = IS.leather(s, 0x20130d, .0); wide = .078; t = s.op('ABSOLUTE', s.t); at_ = s.op('ABSOLUTE', s.sub(t, wide / 2 - .0075)); row = s.ramp(at_, .0014, .0007); dash = s.ramp(s.op('ABSOLUTE', s.sub(s.op('FRACT', s.mul(s.s, 120.)), .5)), .36, .30); th = s.mul(row, dash); gr = s.ramp(at_, .0034, .0008); q = s.op('FRACT', s.mul(s.s, 22.)); r = s.op('SQRT', s.add(s.mul(s.sub(q, .5), s.sub(q, .5), (1 / 22.) ** 2), s.mul(s.t, s.t))); star = s.op('ABSOLUTE', s.sub(r, .0105)); tool = s.max(s.ramp(star, .0016, .0008), s.ramp(r, .0042, .0032)); d['color'] = s.mix(d['color'], 0x070403, s.mul(s.max(s.mul(gr, .5), tool), .75)); d['color'] = s.mix(d['color'], s.mix(s.col(0xb99a66), s.col(0x6f5433), s.noise(70.)), th); d['rough'] = s.lerp(d['rough'], .8, th); d['normal'] = s.bump(s.add(s.mul(gr, -.6), s.mul(th, 1.3), s.mul(tool, -1.)), .0016, d['normal'], 1.); return IS.weather(s, d, .7, .2)
def lens_(s): n1, n2 = s.noise(30., 5., .6, 1), s.noise(260., 4., .7, 2); return IS.weather(s, s.done(s.mix(s.col(0x1c0f06), s.col(0x5a2f0c), s.ramp(n1, .2, .9)), s.add(.05, s.mul(s.ramp(n2, .6, .8), .25)), .55, s.bump(n1, .0004, None, .3)), .5, .35)
E_ = {k: float(v) for k, v in zip('xyz', EYES[0] if EYES[0][0] > 0 else EYES[1])}
def eye_(s):
    ax = s.op('ABSOLUTE', node(s.m, 'SeparateXYZ', {0: s.P}).outputs[0]); q = node(s.m, 'SeparateXYZ', {0: s.P}).outputs; x, z = s.sub(ax, E_['x']), s.sub(q[2], E_['z'] - .0006); r = s.op('SQRT', s.add(s.mul(x, x), s.mul(z, z))); a = s.op('ARCTAN2', z, x); ir = s.noise(1., 4., .7, 3, node(s.m, 'CombineXYZ', {0: s.mul(a, 7.), 1: s.mul(r, 500.), 2: 0.}).outputs[0]); ve = s.op('ABSOLUTE', s.sub(s.noise(420., 4., .6, 7), .5)); c = s.mix(s.col(0xcfc4b8), s.col(0xa8574c), s.mul(s.ramp(ve, .035, .005), s.ramp(r, .0070, .0125), .7)); c = s.mix(c, 0xb98a7c, s.mul(s.ramp(r, .0095, .0135), .6))
    i_ = s.mix(s.mix(s.col(0x2f5a7c), s.col(0x9cc3d8), ir), s.col(0x14283a), s.ramp(r, .0046, .0062)); i_ = s.mix(i_, 0x8a7a4a, s.mul(s.ramp(r, .0036, .0022), .5)); c = s.mix(c, i_, s.ramp(r, .0066, .0060)); c = s.mix(c, 0x020203, s.ramp(r, .0024, .0020)); return s.done(c, s.v(.05), 0., s.N, s.v(1.))
SURF = dict(velvet=velvet(0x7e0a10), velvet2=velvet(0x6a090e, .7), boot=boot_, sole=sole_, glove=glove_, belt=belt_, gogstrap=lambda s: IS.leather(s, 0x3a2012, .2), brass=lambda s: IS.brass(s, .7, .12), braid=lambda s: IS.hemp(s, 0xb58a3c, .15), lens=lens_, eye=eye_)
every = bake_set(SUIT, SURF, SIZE)
# ---------------------------------------------------------------- bones (the film's code knows them by name and place)
B_ = {'hips': ((0, 0, 0), (0, .16, 0), None), 'chest': ((0, .2, 0), (0, .55, 0), 'hips'), 'head': ((0, .70, .0), (0, 1.0, .02), 'chest')}
for s, k in ((-1, 'L'), (1, 'R')): B_['arm' + k] = ((s * .22, .57, 0), (s * .33, .36, .12), 'chest'); B_['fore' + k] = ((s * .33, .36, .12), (s * .205, .33, .38), 'arm' + k); B_['hand' + k] = ((s * .205, .33, .38), (s * .185, .325, .47), 'fore' + k)
arm = rig('santa', B_); R_ = {'hips': .26, 'chest': .24, 'head': .13, 'armL': .1, 'armR': .1, 'foreL': .085, 'foreR': .085, 'handL': .07, 'handR': .07}
def sset(c):
    side = 'L' if c.x < 0 else 'R'; a = {'hips', 'chest'} if c.z > -.12 else {'hips'}
    f0, f1 = arm.data.bones['fore' + side].head_local, arm.data.bones['fore' + side].tail_local; t = max(0., min(1., (c - f0).dot(f1 - f0) / (f1 - f0).length_squared))
    if (c - f0.lerp(f1, t)).length < .078 + .012 * t: return {'arm' + side, 'fore' + side} if t < .5 else {'fore' + side, 'hand' + side} # the sleeve belongs to the arm all the way round, however near the belly is
    if abs(c.x) > .16 and c.z > .2: a |= {'arm' + side, 'fore' + side, 'hand' + side}
    if c.z > .72 and abs(c.x) < .15: a |= {'head'}
    return a
def hairy(o, roots):
    """The beard follows the head at the jaw and the chest at its tip; sheepskin on the hat follows the head."""
    for n_ in B_: o.vertex_groups.new(name=n_)
    z, x, f = roots[:, 2], np.abs(roots[:, 0]), roots[:, 1]; k = sm(.54, .74, z)
    for i, w in enumerate(k):
        o.vertex_groups['head'].add([i], float(max(w, .001)), 'REPLACE'); o.vertex_groups['chest'].add([i], float(1 - w), 'REPLACE') if w < .999 else None
    o.parent = arm; o.modifiers.new('arm', 'ARMATURE').object = arm; return o
def tset(c): # the cuffs sit on the sleeve and stay stiff when the wrist turns
    if c.z > .86: return {'head'}
    for n_ in ('foreL', 'foreR'):
        f0, f1 = arm.data.bones[n_].head_local, arm.data.bones[n_].tail_local
        if min((c - f0.lerp(f1, t)).length for t in (.72, .80, .88, .96, 1.04)) < .108 and abs(c.x) > .095: return {n_}
    return sset(c)
def gset(c): return {'foreL', 'handL'} if c.x < 0 else {'foreR', 'handR'}
def trimmed(o, roots): by_root(o, arm, R_, tset, .35, roots); return o
THIN = dict(brass=.55, braid=.30, lens=.5, eye=1, glove=1); LOG = {}; parts = []; KEEP = []
def done(o, mat, n=None): corner_normals(o, n); o.data.materials.clear(); o.data.materials.append(material(mat)); parts.append(o); KEEP.append(o)
for o, part in every:
    k = o.data.materials[0].name.split('.')[0]
    if THIN.get(k, 1) < 1 and tris(o) > 80: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = THIN[k]; m.use_collapse_triangulate = True; apply(o)
    LOG[k] = LOG.get(k, 0) + tris(o); done(o, 'suit'); bind(o, arm, R_, gset if k == 'glove' else sset) if part == 'soft' else stiff(o, arm, part)
bm = bmesh.new(); bm.from_mesh(face.data); hidden = [v for v in bm.verts if v.co.z > .955 or v.co.z < .69]; keepv = [v.index for v in bm.verts if v not in set(hidden)]; bmesh.ops.delete(bm, geom=hidden, context='VERTS'); bm.to_mesh(face.data); bm.free(); done(face, 'face', face_n[keepv]); stiff(face, arm, 'head')
done(beard, 'wool', SB.N); hairy(beard, verts(beard)); done(trim, 'wool', ST.N); trimmed(trim, verts(trim))
for o, m, rr, kind in LK: done(o, 'wool', m); (hairy if kind == 'beard' else trimmed if kind == 'trim' else (lambda q, r: stiff(q, arm, 'head')))(o, rr)
lite = []
if 'nolite' not in sys.argv:
    for o in KEEP:
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); [c.modifiers.remove(m) for m in list(c.modifiers)]; g = [v.name for v in c.vertex_groups]
        if any(o is q[0] for q in LK): m = c.modifiers.new('d', 'DECIMATE'); m.ratio = .34; m.use_collapse_triangulate = True
        elif tris(c) > 60: m = c.modifiers.new('d', 'DECIMATE'); m.ratio = .24 if tris(c) > 2500 else .32; m.use_collapse_triangulate = True
        apply(c); [c.vertex_groups.new(name=n_) for n_ in g if n_ not in c.vertex_groups]; c.modifiers.new('arm', 'ARMATURE').object = arm; lite.append(c)
sa = one_mesh(parts, 'santaMesh'); sa.parent = arm; log('santa', tris(sa), LOG)
def torn(o): # raises the arms as the film does and looks for edges that become much longer
    bpy.context.view_layer.update(); was = verts(o); arm.pose.bones['armR'].rotation_mode = arm.pose.bones['foreR'].rotation_mode = arm.pose.bones['handR'].rotation_mode = 'XYZ'; out = []
    for turn_ in ((1.7, .7, .5), (-.6, .9, 0.)):
        for n_, a in zip(('armR', 'foreR', 'handR'), turn_): arm.pose.bones[n_].rotation_euler = (a, 0, 0)
        bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = np.empty(len(o.data.vertices) * 3, 'f4'); e.data.vertices.foreach_get('co', q); q = q.reshape(-1, 3); ed = np.empty(len(o.data.edges) * 2, 'i4'); o.data.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2)
        L0, L1 = np.linalg.norm(was[ed[:, 0]] - was[ed[:, 1]], axis=1), np.linalg.norm(q[ed[:, 0]] - q[ed[:, 1]], axis=1); bad = L1 > L0 * 2.5 + .02; c_ = was[ed[bad, 0]]; who = [o.data.materials[p_.material_index].name for p_ in o.data.polygons]; vm = {}; [vm.setdefault(v_, who[p_.index]) for p_ in o.data.polygons for v_ in p_.vertices]; cnt = {}; [cnt.__setitem__(vm.get(int(v_), '?'), cnt.get(vm.get(int(v_), '?'), 0) + 1) for v_ in ed[bad, 0]]; out.append((int(bad.sum()), cnt, round(float(L1.max()), 3), [[round(float(v), 2) for v in w] for w in c_[::max(1, len(c_) // 5)][:6]]))
    for n_ in ('armR', 'foreR', 'handR'): arm.pose.bones[n_].rotation_euler = (0, 0, 0)
    bpy.context.view_layer.update(); return out
log('torn edges with the arm raised', torn(sa))
export_glb(os.path.join(TMP, 'santa.glb'), [arm, sa])
if lite: sa.name = sa.data.name = 'full'; sa = one_mesh(lite, 'santaMesh'); sa.parent = arm; log('light santa', tris(sa)); export_glb(os.path.join(TMP, 'santa-lite.glb'), [arm, sa])
