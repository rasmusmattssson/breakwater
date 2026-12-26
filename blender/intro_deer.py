# One reindeer of the film's team: winter coat of real strands, grown antlers, wet nose and eyes, a stitched leather harness with brass bells.
#   bash tools/turn.sh blender -b --factory-startup -P blender/intro_deer.py -- size=2048 [draft] [shape]      -> blender/out/deer.glb, coat-*.png, tack-*.png
# Standing at its own origin, forward = -Z in the game. src/intro/sleigh.js makes the team and moves the bones.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_fur import *
import intro_surfaces as IS
OPT = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(OPT.get('size', 2048)); DRAFT = 'draft' in sys.argv
reset(); bpy.context.scene.unit_settings.scale_length = 1; seed(23); rng = np.random.default_rng(5); I = np.interp
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
FL = [(.13, .86, .43), (.13, .665, .355), (.125, .405, .395), (.125, .125, .375), (.125, .0, .43)]          # shoulder, elbow, knee, fetlock, toe
HL = [(.125, .95, -.50), (.15, .68, -.36), (.128, .475, -.63), (.128, .13, -.575), (.128, .0, -.515)]        # hip, stifle, hock, fetlock, toe
m_ = lambda p, s: (p[0] * s, p[1], p[2])
# ---- the body: muscles as balls and spindles, melted together
b = [ball(0, .955, .27, .205, .255, .40), ball(0, .95, -.12, .205, .222, .42), ball(0, 1.0, -.47, .178, .205, .25), ball(0, 1.165, .33, .060, .070, .21), ball(0, .80, .43, .125, .15, .17), cap((0, 1.17, .2), (0, 1.145, -.55), .060, .055), cap((0, 1.06, .5), (0, 1.43, .86), .155, .092), cap((0, .94, .58), (0, 1.27, .86), .115, .075), cap((0, .95, -.70), (0, .85, -.80), .042, .022)]
b += [ball(0, 1.525, .925, .074, .086, .115), cap((0, 1.505, .98), (0, 1.415, 1.20), .066, .049), ball(0, 1.398, 1.228, .062, .050, .046), cap((0, 1.435, .95), (0, 1.362, 1.18), .046, .032), ball(0, 1.545, .99, .045, .030, .08)]
for s in (-1, 1):
    b += [ball(s * .047, 1.462, .965, .030, .052, .062), ball(s * .050, 1.548, .985, .026, .018, .044), ball(s * .030, 1.408, 1.243, .025, .026, .030)]
    b += [ball(s * .125, .90, .42, .070, .22, .13, (8 * s, 0, 0)), ball(s * .105, 1.02, .36, .06, .15, .10), ball(s * .118, .90, -.50, .078, .215, .165), cap(m_(FL[0], s), m_(FL[1], s), .072, .054), cap(m_(FL[1], s), m_(FL[2], s), .052, .029), ball(*m_(FL[2], s), .032, .044, .034), cap(m_(FL[2], s), m_(FL[3], s), .0235, .0215), ball(*m_(FL[3], s), .026, .030, .030), cap(m_(FL[3], s), (s * .125, .050, .400), .025, .033)]
    b += [cap(m_(HL[0], s), m_(HL[1], s), .108, .074), cap(m_(HL[1], s), m_(HL[2], s), .066, .028), ball(s * .128, .485, -.638, .026, .046, .034), cap((s * .128, .62, -.52), (s * .128, .50, -.655), .020, .016), cap(m_(HL[2], s), m_(HL[3], s), .026, .0225), ball(*m_(HL[3], s), .027, .030, .030), cap(m_(HL[3], s), (s * .128, .050, -.543), .026, .034)]
body = melt(b, 'fur', .0072, 5); V = verts(body); EYE = np.array([.0665, 1.000, 1.530]); g = lambda c, r: np.exp(-(((np.abs(V[:, 0]) - c[0]) / r[0]) ** 2 + ((V[:, 1] - c[1]) / r[1]) ** 2 + ((V[:, 2] - c[2]) / r[2]) ** 2)); N = vnorm(body)
V = V - N * (g(EYE, (.022, .023, .016)) * .013 + g((.027, 1.272, 1.408), (.010, .014, .011)) * .011 + g((0, 1.262, 1.372), (.03, .02, .004)) * .004)[:, None] + N * (g(EYE + (-.004, -.002, .019), (.02, .026, .009)) * .0022)[:, None]; body.data.vertices.foreach_set('co', V.astype('f4').ravel()); body.data.update()
ref = Skin(body); dt = ref.tree; log('melted', tris(body)); half(body); mod(body, 'DECIMATE', ratio=(3700) / max(1, tris(body))); apply(body); smooth_by(body, 180); log('half a body', tris(body))
# normals across the middle seam must point straight
COAT = Set('coat'); COAT.add(dress(body), sharp=0); COAT.layout(SIZE); skin = picture_scale(Skin(body)); mid = np.abs(skin.V[:, 0]) < 1e-4; skin.N = arr([list(ref.tree.find_nearest(Vector(v))[1]) for v in skin.V]) * .4 + skin.N * .6; skin.N[mid, 0] = 0; skin.N = unit(skin.N)
# ---- which way the hair lies, how long it is, what colour
seg = [((0, 1.0, .55), (0, 1.0, -.62), .20, None), ((0, 1.08, .55), (0, 1.45, .88), .11, (0, -.62, -.78)), ((0, 1.52, .90), (0, 1.40, 1.26), .075, (0, -.93, .36)), ((0, .95, -.70), (0, .85, -.80), .035, (0, -.5, -.85))]
for L_, up_ in ((FL, .075), (HL, .095)):
    for i in range(4): d = arr(P(*L_[i + 1])) - arr(P(*L_[i])); seg.append((L_[i], L_[i + 1], [up_, .045, .027, .026][i], tuple(d / np.linalg.norm(d))))
def flow(Q, N):
    D = np.zeros_like(Q); W = np.zeros(len(Q))
    for a, c, r, d in seg:
        a, c = arr(P(*a)), arr(P(*c)); u = c - a; t = np.clip(((Q - a) @ u) / (u @ u), 0, 1); q = np.linalg.norm(Q - a - t[:, None] * u, axis=1) / r; w = 1 / (q ** 6 + .02); v = np.stack([0 * t, -np.ones_like(t), -.55 * (1 - np.abs(N[:, 2])) - .15], 1) if d is None else np.broadcast_to(arr(d), Q.shape); D += unit(v) * w[:, None]; W += w
    return tangent(D / W[:, None], N)
x_ = lambda Q: (np.abs(Q[:, 0]), Q[:, 1], Q[:, 2])
def ruff(Q): x, f, z = x_(Q); return sm(.40, .60, f - .25 * np.maximum(0, z - 1.15)) * (1 - sm(1.36, 1.45, z - .35 * np.maximum(0, .92 - f))) * sm(.60, .76, z) * (1 - .75 * sm(0, .11, (z - 1.10) - (f - .58) * 1.05))
def leg(Q): x, f, z = x_(Q); return sm(.66, .46, z)
def face(Q): x, f, z = x_(Q); return sm(.90, .97, f) * sm(1.30, 1.36, z)
def length(Q):
    x, f, z = x_(Q); L = np.full(len(Q), .034); L = L + .040 * ruff(Q) + .012 * sm(.78, .70, z) * (z > .58); L = L * (1 - leg(Q)) + leg(Q) * .013; L = L * (1 - face(Q)) + face(Q) * (.013 - .0065 * sm(1.10, 1.22, f)); L = np.where((f < -.70) & (z > .7), .05, L); return np.where((z < .10), .020, L)
lin_ = lambda h: arr(IS.lin(h))
def colour(Q, r):
    """Winter coat: grey-brown back, pale neck, belly, rump and rings above the hooves, dark legs and face."""
    x, f, z = x_(Q); w1, w2 = wander(Q, 5., 1.).T, wander(Q, 24., 7.).T; w1, w2 = w1[0], w2[0]; mix = lambda a, b, k: a + (b - a) * np.clip(k, 0, 1)[:, None]; back, dark, cream, grey, rust = (lin_(h) for h in (0x4e3b2d, 0x241a14, 0xc9baa2, 0x857564, 0x6d4a31))
    c = mix(np.broadcast_to(grey, Q.shape), back, sm(.80, 1.04, z + .07 * w1)); c = mix(c, dark, .55 * sm(.045, .0, x - .02 * w2) * sm(1.05, 1.12, z) * (f < .5)); c = mix(c, rust, .35 * sm(.1, .6, w1)); band = np.exp(-((z - .80 - .03 * w1) / .045) ** 2) * (f < .40) * (f > -.40); c = mix(c, dark, .55 * band); c = mix(c, cream, .75 * sm(.755, .69, z) * (z > .60) * (np.abs(f) < .45))
    c = mix(c, cream, .92 * np.clip(ruff(Q) * 1.15 + .25 * w2 * ruff(Q), 0, 1)); c = mix(c, dark, leg(Q) * (.80 + .2 * w2)); c = mix(c, cream, .85 * sm(.155, .115, z + .012 * w2) * sm(.050, .075, z)); c = mix(c, cream, .92 * sm(-.60, -.665, f + .03 * w2 - .10 * np.maximum(0, .10 - x)) * sm(.74, .84, z))
    c = mix(c, back * .9, face(Q)); c = mix(c, dark, face(Q) * .75 * sm(1.0, 1.12, f)); c = mix(c, cream, face(Q) * .85 * sm(1.232, 1.262, f + .006 * w2)); c = mix(c, cream, .55 * np.exp(-((x - EYE[0]) / .02) ** 2 - ((f - EYE[1]) / .032) ** 2 - ((z - EYE[2] + .004) / .020) ** 2)); c = mix(c, cream, face(Q) * .5 * sm(1.40, 1.37, z) * sm(1.15, 1.0, f)); return c * (r.uniform(.74, 1.26, len(Q)) * (1 + .16 * w2))[:, None] * np.stack([r.normal(1, .035, len(Q)), np.ones(len(Q)), r.normal(1, .05, len(Q))], 1)
def crop(Q, N): x, f, z = x_(Q); e = np.sqrt(((x - EYE[0] - .004) / .017) ** 2 + ((f - EYE[1]) / .019) ** 2 + ((z - EYE[2]) / .0125) ** 2); return sm(.95, 1.25, e) * (1 - sm(1.268, 1.276, f)) * sm(.050, .062, z)
if 'shape' not in sys.argv:
    n = 46000 if DRAFT else 210000; Q, N = skin.scatter(n, rng, lambda q, n_: crop(q, n_) * np.clip(.022 / length(q), .35, 1)); L = length(Q) * rng.uniform(.6, 1.25, len(Q)); hair = [strands(Q - N * .001, N, flow(Q, N), L, np.clip(L * .055, .0012, .0026) * (2 if DRAFT else 1), I(L, [.006, .02, .07], [.22, .30, .42]), colour(Q, rng), rng, segs=4, messy=.13, droop=.10 + .55 * ruff(Q), clump=26., curl=.10)]
    short = lambda q, n_: crop(q, n_) * np.clip(face(q) * (.35 + .65 * sm(1.05, 1.20, q[:, 1])) + .45 * leg(q), 0, 1); Q2, N2 = skin.scatter(n * 3, rng, short); L2 = length(Q2) * rng.uniform(.7, 1.3, len(Q2)); hair.append(strands(Q2, N2, flow(Q2, N2), L2, np.clip(L2 * .075, .0007, .0013) * (2 if DRAFT else 1), .30, colour(Q2, rng), rng, segs=3, messy=.16)); log('short hairs', len(Q2)); hair = [join(hair)]; c = hair[0]                                                                                      # hairs that come over from the other side
    c2 = c.copy(); c2.data = c.data.copy(); bpy.context.collection.objects.link(c2); c2.data.transform(MIRROR); c2.data.flip_normals(); hair.append(c2); log('strands', len(Q)); bake_strands('coat', body, hair, SIZE, far=.05, base=tuple(lin_(0x2a1f18)), rough=.60, root=.34); [bpy.data.objects.remove(h) for h in hair]
# ---- locks on both sides, each side its own
def tufts(share=1., wide=1.):
    out = []
    for go, (n, w, seg_, L, W, lift, dr) in enumerate((( 720, lambda q, n_: ruff(q) ** .7, 3, (1.5), .0145, .42, .75), (820, lambda q, n_: crop(q, n_) * (1 - leg(q)) * (1 - face(q)) * (1 - ruff(q)) * (.35 + .65 * sm(.80, .70, q[:, 2]) + .5 * sm(-.6, -.7, q[:, 1])), 2, 1.35, .0125, .30, .25), (90, lambda q, n_: sm(.62, .50, q[:, 2]) * sm(.40, .47, q[:, 2]) + 1. * sm(.13, .10, q[:, 2]) * sm(.055, .065, q[:, 2]), 2, 1.6, .008, .28, .2), (170, lambda q, n_: face(q) * sm(1.12, 1.0, q[:, 1]) * crop(q, n_), 2, 1.6, .0075, .26, .15))):
        n = int(n * share); W *= wide; k = 0; A, B = [], []
        while k < n: q, nn = skin.scatter(n * 3, rng, w); A.append(q); B.append(nn); k += len(q)
        q, nn = np.concatenate(A)[:n], np.concatenate(B)[:n]; out.append(locks(skin, q, nn, flow(q, nn), length(q) * L, W, lift, rng, 'coat', segs=seg_, droop=dr, soft=.74, curl=.12))
    return out
T1, T2 = tufts(), tufts(); log('locks', sum(tris(o) for o, _, _ in T1 + T2))
# ---- head: ears, eyes, nose, antlers
TK = Set('tack')
def ear():
    u, v = np.linspace(0, 1, 13), np.linspace(-1, 1, 9); w = .040 * np.sin(np.pi * np.clip(u, 0, 1) ** .72) ** .8 + .004; Pn = np.stack([v[None] * w[:, None], np.broadcast_to((u * .145)[:, None], (13, 9)), (.030 * v[None] ** 2 * np.sin(np.pi * u[:, None] ** .8) - .012 * u[:, None])], -1); return Pn
for s in (1, -1):
    M = Matrix.Translation((s * .052, .895, 1.585)) @ Matrix.Rotation(math.radians(-s * 62), 4, 'Y') @ Matrix.Rotation(math.radians(62), 4, 'X') @ Matrix.Rotation(math.radians(s * 25), 4, 'Y'); e = grid(ear(), 'ear', np.linspace(0, .15, 13), np.linspace(0, .08, 9), closed=False); thick(e, .006, True, None); e.data.transform(M); TK.add(e, part='head', sharp=0, w=.9)
    Q = []; [Q.append((M @ Vector((x, y * .145, .004)), )) for x, y in ()]
eyeb = dress(ball(0, 0, 0, .0172, .0160, .0200, sub=4)); eyeb.data.materials.append(material('eye')); eyeb.data.transform(Matrix.Translation(Vector(EYE) + Vector((-.0095, 0, 0)))); TK.add(eyeb, part='head', mirror=True, sharp=0, w=1.6)
lid = [EYE + np.array([.0035 - .0060 * math.cos(a) ** 2, .0195 * math.cos(a), .0118 * math.sin(a) + .0015 * math.cos(a)]) for a in np.linspace(0, 6.2832, 41)]; TK.add(pipe(lid, [.0030 + .0012 * max(0, math.sin(a)) for a in np.linspace(0, 6.2832, 41)], 'nose', 8, caps=False), part='head', mirror=True, sharp=0, w=1.4)
nz = ball(0, 1.410, 1.258, .043, .029, .022, sub=4); nz.data.materials.append(material('nose')); X_ = verts(nz); q = np.exp(-(((np.abs(X_[:, 0]) - .021) / .0085) ** 2 + ((X_[:, 2] - 1.410) / .0075) ** 2)) * (X_[:, 1] > 1.262); X_[:, 1] -= q * .014; X_[:, 1] -= .006 * np.exp(-(X_[:, 0] / .0022) ** 2) * (X_[:, 2] < 1.414) * (X_[:, 1] > 1.262); nz.data.vertices.foreach_set('co', X_.astype('f4').ravel()); nz.data.update(); TK.add(dress(nz), part='head', sharp=0, w=2.4)
def antler(s, j):
    r = random.Random(j); k = lambda a: r.uniform(-a, a); q = curve([P(s * .045, 1.592, .895), P(s * (.10 + k(.01)), 1.70, .82), P(s * (.23 + k(.02)), 1.90 + k(.02), .72), P(s * (.345 + k(.025)), 2.10 + k(.02), .725), P(s * (.375 + k(.03)), 2.31, .84 + k(.02)), P(s * (.30 + k(.03)), 2.47 + k(.03), 1.01)], 600); u = np.linspace(0, 1, 74); out = []
    rad = I(u, [0, .02, .06, .5, .85, 1], [.031, .034, .0235, .019, .012, .0035]) * (1 + .05 * np.sin(u * 40 + j)); sec = [(math.cos(a) * (1 + .10 * math.sin(3 * a + j)), math.sin(a) * (1.10 + .08 * math.sin(5 * a))) for a in np.arange(13) / 13 * 6.283]; out.append(pipe(q(u), rad, 'antler', section=sec, uneven=.10, maxlen=1.2))
    def tine(t, d, L, r0, flat=1., bend=.06): a = arr(q(t)); d = unit(arr([s * d[0], d[2], d[1]])); c = curve([a - d * .012, a + d * L * .5 + np.array([0, 0, .006 + k(.008)]), a + d * L + np.array([s * k(.02), k(.02), bend])], 100); v = np.linspace(0, 1, 18); out.append(pipe(c(v), I(v, [0, .12, .6, 1], [r0 * 1.45, r0, r0 * .7, .0028]), 'antler', section=[(math.cos(a_) * flat, math.sin(a_)) for a_ in np.arange(10) / 10 * 6.283], uneven=.10, up=(0, 1, 0)))
    tine(.045, (.10, .10, .21), .25 + k(.03), .0125); tine(.16, (.03, .16, .17), .23 + k(.03), .0125, 1.5); tine(.50, (-.02, .10, -.17), .17 + k(.03), .0105); tine(.68, (.11, .16, .02), .21 + k(.03), .0105); tine(.80, (.05, .16, -.08), .18 + k(.02), .0088); tine(.90, (-.04, .15, .05), .14 + k(.02), .0072); tine(.24, (.06, .15, .13), .10 + k(.03), .0085)
    if s > 0:                                                                                                                      # the brow shovel, a flat palm over the face
        v = np.linspace(0, 1, 16); wid = .004 + .052 * np.sin(np.pi * v ** 1.3) ** .7 * (1 + .22 * np.sin(v * 21)); pal = [[P(.035 + .010 * v_, 1.640 + .085 * v_ + t * w_, .905 + .215 * v_ - .012 * (t * t)) + Vector((.0085 * math.cos(math.pi * t / 2) * sg, 0, 0)) for t, sg in [(-1 + i / 4, 1) for i in range(9)] + [(1 - i / 4, -1) for i in range(1, 8)]] for v_, w_ in zip(v, wid)]; out.append(grid(pal, 'antler', v * .24, np.linspace(0, .22, 17), closed=True, maxlen=1.))
    return out
for s in (1, -1): TK.add(antler(s, 3 + s), part='head', sharp=0, w=.85)
# ---- hooves: two broad toes and the small ones behind
def toe(k, small=False):
    n, m = 9, 14; rows = []
    for i in range(n): t = i / (n - 1); h = .070 * (1 - t); w = 1 - .42 * t ** 1.4; rows.append([(k * .0215 + math.cos(a) * .0195 * w * (1.0 if math.cos(a) * k > 0 else .85), .030 * w * math.sin(a) * (1.35 if math.sin(a) > 0 else 1) + .022 * (1 - t) - .014, h * (1 - .32 * max(0, math.sin(a)) * t)) for a in np.arange(m) / m * 6.283])
    rows = rows[::-1]; o = grid(rows, 'hoof', np.linspace(0, .075, n), np.linspace(0, .16, m + 1), closed=True, k=1.)
    if small: o.data.transform(Matrix.Translation((k * .002, -.036, .058)) @ Matrix.Scale(.40, 4))
    return o
for nm, q in (('F', FL), ('H', HL)):
    for k in (-1, 1):
        for small in (False, True): o = toe(k, small); o.data.transform(Matrix.Translation((q[4][0], q[4][2] - .020, 0)) @ Matrix.Diagonal((1.22, 1.16, 1.0, 1))); TK.add(o, part=(nm + 'R4', nm + 'L4'), mirror=True, sharp=50, w=.9)
# ---- harness, laid round the finished body
def around(centre, tilt, w, n=72, off=.009, m=5, a0=0., a1=360., r=.8, fl=0):
    c = arr(P(*centre)); R_ = np.array(Euler((math.radians(tilt), 0, 0)).to_matrix()); rows = []; s_ = [0]
    A = np.radians(np.linspace(a0, a1, n)); base = np.zeros((n, m, 3))
    for i, a in enumerate(A):
        for k in range(m): d = R_ @ np.array([math.cos(a), 0, math.sin(a)]); o = c + R_ @ np.array([0, (k / (m - 1) - .5) * w, 0]); h = dt.ray_cast(Vector(o + d * r), Vector(-d), r); base[i, k] = (arr(h[0]) if h[0] else o + d * .1) + d * off
    for _ in range(3): base[1:-1] = (base[:-2] + base[1:-1] * 2 + base[2:]) / 4; base[:, 1:-1] = (base[:, :-2] + base[:, 1:-1] * 2 + base[:, 2:]) / 4
    if a1 - a0 >= 360: base[-1] = base[0]
    return base
def strap(base, mat, th=.007, part='flex', w=1.):
    mid = base[:, base.shape[1] // 2]; S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]); T_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(base[len(base) // 2], axis=0), axis=1))]); T_ -= T_[-1] / 2; o = grid(base, mat, S, T_, closed=False, maxlen=1.1); ce = base.mean((0, 1)); k = o.data.polygons[len(o.data.polygons) // 2]
    if Vector(k.normal).dot(k.center - Vector(ce)) < 0: o.data.flip_normals()
    thick(o, th); TK.add(o, part=part, sharp=60, w=w); return S
collar = around((0, 1.12, .60), 42, .088, off=.014); strap(collar, 'collar', .012, w=1.25); strap(around((0, .93, .16), 0, .062, off=.013), 'strapA', .007); strap(around((0, .93, -.14), 0, .048, off=.011), 'strapB', .006)
pad = around((0, .95, .06), 0, .46, n=46, m=15, a0=-14, a1=194, off=.013); wv = np.sin(np.linspace(0, 9, 46))[:, None] * .004; pad = pad + unit(pad - arr(P(0, .95, .06))) * wv[..., None]; strap(pad, 'pad', .010, w=.95)
edge = np.concatenate([pad[:, 0], pad[-1, 1:], pad[::-1, -1][1:], pad[0, ::-1][1:]]); out_ = unit(edge - arr(P(0, .95, .06))); TK.add(cord(curve(edge + out_ * .010, 900), .0105, 'braid', pitch=.040), part='flex', w=.8)
def side_strap(s, a, b, w, off, n, reach, back, s_over=False):
    """Strap along one side of the animal from a to b (height, forward), pressed against it."""
    rows = np.zeros((n, 5, 3)); d = np.array([b[1] - a[1], b[0] - a[0]]); d = d / np.linalg.norm(d); last = None
    for i in range(n):
        y, f = lerp(a[0], b[0], i / (n - 1)), lerp(a[1], b[1], i / (n - 1))
        for k in range(5): e = (k / 4 - .5) * w; h = dt.ray_cast(P(s * reach, y + d[0] * e, f - d[1] * e), Vector((-s, 0, 0))); rows[i, k] = arr(h[0]) if h[0] else last if last is not None else arr(P(s * back, y, f)); last = rows[i, k]
    for _ in range(4): rows[1:-1] = (rows[:-2] + rows[1:-1] * 2 + rows[2:]) / 4; rows[:, 1:-1] = (rows[:, :-2] + rows[:, 1:-1] * 2 + rows[:, 2:]) / 4
    f = rows[:, :, 1:2]; over = sm(.33, .27, f) * sm(-.21, -.15, f) * .020 if s_over else 0; return rows + np.array([s, 0, 0]) * (off + over - (sm(.55, .62, f) * .010 if s_over else 0))
ring = lambda c, r, t, turn=0.: pipe([Vector(c) + Vector((math.sin(turn) * math.cos(a) * r, math.cos(turn) * math.cos(a) * r, math.sin(a) * r)) for a in np.linspace(0, 6.283, 29)], t, 'brass', 8, caps=False)
for s in (1, -1): tr = side_strap(s, (1.050, .625), (.905, -.620), .046, .017, 60, .8, .2, True); strap(tr, 'strapB', .0065); TK.add(ring(arr(tr[-1, 2]) + np.array([s * .006, -.016, 0]), .022, .0042), part='hips', w=1.3)
# halter: noseband, headband, cheek pieces; rings where the reins begin
for f0, y0, t_, w in ((1.10, 1.452, 23, .022), (.965, 1.515, 12, .022)): strap(around((0, y0, f0), t_, w, n=40, m=3, off=.0065, r=.4), 'strapC', .005, 'head')
for s in (1, -1): ck = side_strap(s, (1.485, .955), (1.448, 1.092), .020, .0075, 16, .4, .06); strap(ck, 'strapC', .0045, 'head'); TK.add(ring(arr(ck[-1, 2]) + np.array([s * .007, .002, -.010]), .019, .0030), part='head', w=1.3)
# brass: bells on the collar, studs, buckles, a rosette on the chest
def bell(r):
    o = lathe([(-r * 1.32, 0), (-r * 1.30, r * .20), (-r * 1.12, r * .24), (-r * 1.0, r * .30), (-r * .9, r * .50), (-r * .55, r * .86), (0, r * 1.02), (r * .10, r * 1.05), (r * .16, r * 1.0), (r * .6, r * .80), (r * .90, r * .44), (r, 0)], 'brass', seg=22, axis='y'); cut(o, move(box(0, 0, 0, r * .16, r * .9, r * 2.6, 'brass'), 0, 0, r * .75), move(box(0, 0, 0, r * 2.6, r * .9, r * .16, 'brass'), 0, 0, r * .75)); return dress(o)
c0 = arr(P(0, 1.12, .60)); R42 = np.array(Euler((math.radians(42), 0, 0)).to_matrix()); Ms, St = [], []
for i, a in enumerate(np.linspace(196, 344, 11)):
    k = int(a / 360 * 71); q = collar[k, 2]; d = unit(R42 @ np.array([math.cos(math.radians(a)), 0, math.sin(math.radians(a))])); Ms.append(at(q + d * .040 + np.array([0, .006, -.016]), d * .75 + np.array([0, .10, -.75]), i * 1.7, [.92, 1.1, 1][i % 3]))
TK.add(bell(.0245), copies=Ms, part='bells', w=1.5)
stud = turned([(-.002, 0), (-.002, .0062), (.0010, .0060), (.0032, .0040), (.0040, 0)], 'brass', 12)
for i in range(72):
    for k in (0, 4): q, n_ = collar[i, k] * .93 + collar[i, 2] * .07, unit(collar[i, 2] - c0); St.append(at(q + n_ * .0125, n_)) if i % 2 == 0 else None
TK.add(stud, copies=St, part='bells', w=1.8)
def buckle(w, h): return pipe([(math.copysign(abs(math.cos(a)) ** .35, math.cos(a)) * w, math.copysign(abs(math.sin(a)) ** .35, math.sin(a)) * h, 0) for a in np.linspace(.001, 6.284, 33)], .0032, 'brass', 8, caps=False)
for (y, f, w) in ((.93, .16, .036), (.93, -.14, .029)):
    for s in (1, -1): h = dt.ray_cast(P(s * .8, y - .06, f), Vector((-s, 0, 0))); TK.add([buckle(w, .024), pipe([(0, -.024, .002), (0, .022, .005)], .0024, 'brass', 6)], copies=[at(arr(h[0]) + np.array([s * .024, 0, 0]), (s, 0, .12), math.pi / 2 if False else 0)], part='flex', w=1.4)
q = collar[int(270 / 360 * 71), 2]; TK.add(turned([(-.004, 0), (-.004, .034), (.002, .035), (.005, .031), (.0035, .026), (.0055, .021), (.0105, .015), (.013, .006), (.0135, 0)], 'brass', 32), copies=[at(q + np.array([0, .016, -.006]), (0, .8, -.6))], part='bells', w=1.5)
# ---- surfaces that only the reindeer needs
def antler_(s):
    n1, n2, n3 = s.noise(6., 5., .6, 1), s.noise(40., 5., .6, 2), s.noise(210., 3., .6, 3); gr = s.grain(5., 190., 5., 4, .7); gv = s.grain(2.4, 55., 3., 5); hi = s.ramp(s.z, 1.62, 2.40); c = s.mix(s.mix(s.col(0x4a3120), s.col(0x8a6a48), s.ramp(s.add(hi, s.mul(s.sub(n1, .5), .8)), .1, .8)), s.col(0x231610), s.mul(s.ramp(s.add(gr, s.mul(gv, .5)), .82, .58), .8)); rub = s.ramp(s.add(s.mul(s.edge, 1.0), s.mul(hi, .45), s.mul(s.sub(n2, .5), .9)), .55, 1.0); c = s.mix(c, 0xcbb48c, s.mul(rub, .85))
    return IS.weather(s, s.done(c, s.add(s.lerp(.68, .38, rub), s.mul(n2, .12)), 0., s.bump(s.add(s.mul(gr, .9), s.mul(gv, 1.1), s.mul(n3, .25)), .0032, None, .9)), .8, .30)
def hoof_(s): n2, n3 = s.noise(60., 5., .6, 2), s.noise(300., 3., .6, 3); ring = s.op('SINE', s.add(s.mul(s.z, 900.), s.mul(n2, 5.))); st = s.grain(300., 8., 4., 5); c = s.mix(s.mix(s.col(0x1c1613), s.col(0x4a3b30), s.ramp(st, .4, .75)), s.col(0x7d6a55), s.mul(s.ramp(s.add(s.edge, s.mul(s.sub(n2, .5), .7)), .4, .8), .7)); return IS.weather(s, s.done(c, s.add(.36, s.mul(n2, .3)), 0., s.bump(s.add(s.mul(ring, .35), s.mul(st, .6), s.mul(n3, .4)), .0010)), .6, .5)
def nose_(s): ce = s.cells(400., s.P, warp=.5); n1, n2 = s.noise(40., 4., .6, 1), s.noise(500., 3., .6, 2); c = s.mix(s.mix(s.col(0x0f0b0a), s.col(0x241a17), n1), s.col(0x3a2b26), s.mul(s.edge, .5)); c = s.mix(c, 0x050303, s.ramp(s.corner, .15, .7)); return s.done(c, s.add(.20, s.mul(n1, .26)), 0., s.bump(s.add(s.ramp(ce, .0, .22), s.mul(n2, .12)), .00045))
def eye_(s):
    q = vec(s.m, 'SUBTRACT', s.P, node(s.m, 'CombineXYZ', {0: float(EYE[0]) + .007, 1: float(EYE[1]) + .001, 2: float(EYE[2])}).outputs[0]); e = node(s.m, 'SeparateXYZ', {0: q}).outputs; y, z = e[1], e[2]; r = s.op('SQRT', s.add(s.mul(y, y), s.mul(z, z))); pr = s.op('SQRT', s.add(s.mul(y, y, .30), s.mul(z, z, 1.7))); a = s.op('ARCTAN2', z, y); ir = s.noise(1., 4., .7, 3, node(s.m, 'CombineXYZ', {0: s.mul(a, 9.), 1: s.mul(r, 260.), 2: 0.}).outputs[0]); c = s.mix(s.mix(s.col(0x0c0503), s.col(0x34190a), ir), s.col(0x060302), s.ramp(r, .0095, .0130)); c = s.mix(c, 0x020101, s.ramp(pr, .0046, .0038)); c = s.mix(c, 0x4a3b34, s.mul(s.ramp(r, .0165, .0190), .5)); return s.done(c, s.v(.045), 0., s.N, s.v(1.))
def ear_(s): st = s.grain(26., 640., 4., 4); n1 = s.noise(30., 4., .6, 1); inn = s.ramp(s.corner, .02, .30); c = s.mix(s.mix(s.col(0x3c2c21), s.col(0x7a6551), st), s.col(0xb39c84), s.mul(inn, .8)); c = s.mix(c, 0x1b120d, s.mul(s.ramp(st, .45, .2), .7)); return s.done(c, s.add(.75, s.mul(st, .15)), 0., s.bump(st, .0022))
def strap_(tint, wide, frost=.25):
    """Harness leather: cut edges, two rows of waxed thread, cracks across the bends."""
    def f(s):
        d = IS.leather(s, tint, 0., None); t = s.op('ABSOLUTE', s.t); at_ = s.op('ABSOLUTE', s.sub(t, wide / 2 - .0065)); row = s.ramp(at_, .00135, .0007); dash = s.ramp(s.op('ABSOLUTE', s.sub(s.op('FRACT', s.mul(s.s, 135.)), .5)), .36, .30); th = s.mul(row, dash); groove = s.ramp(at_, .0034, .0008); hole = s.mul(row, s.sub(1., dash)); d['color'] = s.mix(d['color'], 0x0a0504, s.mul(s.max(s.mul(groove, .5), hole), .8)); d['color'] = s.mix(d['color'], s.mix(s.col(0xc7ab78), s.col(0x7c5f3a), s.noise(70.)), th); d['rough'] = s.lerp(d['rough'], .8, th); d['normal'] = s.bump(s.add(s.mul(groove, -.6), s.mul(th, 1.3), s.mul(hole, -.5)), .0016, d['normal'], 1.); cut_ = s.ramp(t, wide / 2 - .0018, wide / 2 - .0006); d['color'] = s.mix(d['color'], 0x7a5233, s.mul(cut_, .8)); return IS.weather(s, d, .6, frost)
    return f
def pad_(s):
    """Saddle cloth: heavy red felt with a woven band and small gold stars."""
    a = s.photo('poly_wool_herringbone', tint=0x6a0e14, vary=1.2, bump=2.2, scale=1.4); n1, n2, n3 = s.noise(4., 5., .6, 1), s.noise(30., 5., .6, 2), s.noise(420., 3., .7, 3); c = s.mix(a['color'], s.dark(a['color'], .5), s.ramp(n1, .4, .75)); c = s.mix(c, 0xb07a6a, s.mul(s.ramp(n3, .62, .8), .3)); t = s.op('ABSOLUTE', s.t); band = s.mul(s.ramp(s.op('ABSOLUTE', s.sub(t, .185)), .0165, .0145)); zig = s.op('ABSOLUTE', s.sub(s.op('FRACT', s.mul(s.s, 32.)), .5)); pat = s.ramp(s.op('ABSOLUTE', s.sub(s.sub(t, .185), s.mul(s.sub(zig, .25), .036))), .0034, .0022); gold = s.mix(s.col(0xb98a3a), s.col(0x6d4a18), s.ramp(s.op('SINE', s.mul(s.add(s.s, s.t), 3800.)), -.4, .6)); c = s.mix(c, 0x1c3526, band); c = s.mix(c, gold, s.mul(band, pat))
    U_, V_ = s.sub(s.op('FRACT', s.mul(s.s, 9.)), .5), s.sub(s.op('FRACT', s.add(s.mul(s.t, 9.), .5)), .5); q_ = s.op('SQRT', s.add(s.mul(U_, U_), s.mul(V_, V_))); an = s.op('ARCTAN2', V_, U_); star = s.mul(s.ramp(s.mul(q_, s.add(1.55, s.mul(s.op('COSINE', s.mul(an, 6.)), -.85))), .215, .19), s.ramp(t, .150, .145)); star = s.mul(star, s.ramp(n1, .20, .34)); c = s.mix(c, gold, star); worn = s.ramp(s.noise(9., 5., .65, 7), .55, .78); c = s.mix(c, 0x7c4a42, s.mul(worn, .35)); band = s.max(band, star); pat = s.max(pat, star)
    line = s.mul(s.ramp(s.op('ABSOLUTE', s.sub(s.op('ABSOLUTE', s.sub(t, .185)), .0175)), .0016, .0009)); c = s.mix(c, gold, line)
    return IS.weather(s, s.done(c, s.add(.80, s.mul(n2, .14)), s.mul(s.max(line, s.mul(band, pat)), .35), s.bump(s.add(s.mul(band, .8), s.mul(band, pat, .8), s.mul(n3, .5), s.mul(line, 1.)), .0014, a['normal'], .9)), .9, .30)
node = photo.node; vec = photo.vec
SURF = dict(antler=antler_, hoof=hoof_, nose=nose_, eye=eye_, ear=ear_, collar=strap_(0x4a120f, .088), strapA=strap_(0x3a1a10, .062), strapB=strap_(0x3a1a10, .047), strapC=strap_(0x34170e, .022), pad=pad_, braid=lambda s: IS.hemp(s, 0xb08a48, .3), brass=lambda s: IS.brass(s, .75, .12))
TS = int(OPT.get('tack', SIZE)); every = bake_set(TK, SURF, TS)
# ---- bones
D = {'spine': ((0, .98, -.05), (0, .98, .2), None), 'chest': ((0, .98, .2), (0, .98, .55), 'spine'), 'hips': ((0, 1.0, -.1), (0, 1.0, -.6), 'spine'), 'neck': ((0, 1.06, .5), (0, 1.28, .72), 'chest'), 'neck2': ((0, 1.28, .72), (0, 1.47, .90), 'neck'), 'head': ((0, 1.47, .90), (0, 1.40, 1.25), 'neck2'), 'tail': ((0, .92, -.70), (0, .84, -.84), 'hips')}
for s, k in ((-1, 'L'), (1, 'R')):
    for q, n, par in ((FL, 'F', 'chest'), (HL, 'H', 'hips')):
        D[n + k + '1'] = (m_(q[0], s), m_(q[1], s), par); D[n + k + '2'] = (m_(q[1], s), m_(q[2], s), n + k + '1'); D[n + k + '3'] = (m_(q[2], s), m_(q[3], s), n + k + '2'); D[n + k + '4'] = (m_(q[3], s), m_(q[4], s), n + k + '3')
arm = rig('deer', D); Rd = {'spine': .24, 'chest': .24, 'hips': .22, 'neck': .15, 'neck2': .12, 'head': .09, 'tail': .05}
for k in 'LR':
    for n in 'FH':
        for i, r in ((1, .10), (2, .062), (3, .036), (4, .036)): Rd[n + k + str(i)] = r
def dset(c):
    s = 'L' if c.x < 0 else 'R'; front = c.y > -.05; a = set()
    if c.z > .62: a |= {'spine', 'chest', 'hips'} if c.y < .75 else set()
    if c.z > .62 and c.y > .35: a |= {'neck', 'neck2', 'head', 'chest'}
    if c.z > .7 and c.y < -.6: a |= {'tail'}
    if c.z <= .62 and abs(c.x) <= .02 or c.y >= .75 and c.z <= .62: a |= {'spine'}
    if abs(c.x) > .02 and c.z < 1.02: q = 'F' if front else 'H'; a |= {q + s + str(i) for i in (1, 2, 3, 4)}
    return a or {'chest'}
body.data.materials.clear(); body.data.materials.append(material('coat')); nb = skin.N; me = body.data; corner_normals(body, nb); w = body.copy(); w.data = body.data.copy(); bpy.context.collection.objects.link(w); w.data.transform(MIRROR); w.data.flip_normals(); corner_normals(w, nb * (-1, 1, 1)); bind(body, arm, Rd, dset, .4); bind(w, arm, Rd, dset, .4); parts = [body, w]
for T_, mir in ((T1, 0), (T2, 1)):
    for o, nn, rr in T_:
        if mir: o.data.transform(MIRROR); o.data.flip_normals(); nn, rr = nn * (-1, 1, 1), rr * (-1, 1, 1)
        corner_normals(o, nn); by_root(o, arm, Rd, dset, .4, rr); parts.append(o)
THIN = dict(antler=.55, brass=.6, braid=.30, hoof=.6, eye=.35, nose=.4, ear=.8); LOG = {}; KEEP = []
for o, part in every:
    k = o.data.materials[0].name.split('.')[0]
    if THIN.get(k, 1) < 1 and tris(o) > 80: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = THIN[k]; m.use_collapse_triangulate = True; apply(o)
    LOG[k] = LOG.get(k, 0) + tris(o); corner_normals(o); o.data.materials.clear(); o.data.materials.append(material('tack'))
    if part == 'flex': bind(o, arm, Rd, dset, .4)
    elif part == 'bells': bind(o, arm, Rd, lambda c: {'neck', 'chest'}, .4)
    else: stiff(o, arm, part)
    KEEP.append((o, k)); parts.append(o)
lite = []
if 'nolite' not in sys.argv:
    sl = [(o, 1) for o in (body, w)] + [(o, {'antler': .16, 'brass': .13, 'braid': .10, 'hoof': .25, 'eye': .3, 'nose': .25, 'ear': .3}.get(k, '3' if k != 'collar' else '4')) for o, k in KEEP]
    for o, k in sl:
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); was = [m for m in c.modifiers if m.type == 'ARMATURE']; [c.modifiers.remove(m) for m in was]
        if k == 1: m = c.modifiers.new('d', 'DECIMATE'); m.ratio = .36; m.use_collapse_triangulate = True
        elif isinstance(k, str): m = c.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(float(k)); m.delimit = {'UV'}; c.modifiers.new('t', 'TRIANGULATE')
        elif tris(c) > 60: m = c.modifiers.new('d', 'DECIMATE'); m.ratio = k; m.use_collapse_triangulate = True
        g = [v.name for v in c.vertex_groups]; apply(c)
        for n_ in g:
            if n_ not in c.vertex_groups: c.vertex_groups.new(name=n_)
        c.modifiers.new('arm', 'ARMATURE').object = arm; lite.append(c)
    for mir in (0, 1):
        for o, nn, rr in tufts(1 / 7, 2.3):
            if mir: o.data.transform(MIRROR); o.data.flip_normals(); nn, rr = nn * (-1, 1, 1), rr * (-1, 1, 1)
            corner_normals(o, nn); by_root(o, arm, Rd, dset, .4, rr); lite.append(o)
dm = one_mesh(parts, 'deerMesh'); dm.parent = arm; log('deer', tris(dm), LOG)
bpy.ops.object.select_all(action='DESELECT')
def out(path): export_glb(path, [arm, dm])
out(os.path.join(TMP, 'deer.glb'))
if lite: dm.name = 'full'; dm.data.name = 'full'; dm = one_mesh(lite, 'deerMesh'); dm.parent = arm; log('light deer', tris(dm)); out(os.path.join(TMP, 'deer-lite.glb'))
