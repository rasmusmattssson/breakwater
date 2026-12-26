# Snowman and wooden nutcracker for the map, each with its own baked pictures. Built on the film's kit (intro_bake.py, intro_surfaces.py), which this file only reads.
#   bash tools/turn.sh bash blender/xmas_figures.sh 2048            (add: draft = fewer samples, only=snowman or only=nutcracker, shape = models only)
# Metres, X right, Y forward (the way they look), Z up. Parts: <name> fine, <name>lite from about 12 m. Shown by src/world/figures.js.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_bake; TMP = intro_bake.TMP = os.path.join(HERE, 'out', 'xmas'); os.makedirs(TMP, exist_ok=True)  # a folder of our own: other sessions bake a set called gifts too
import intro_surfaces as IS
from intro_surfaces import weather
A = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(A.get('size', 2048)); ONLY = A.get('only')
bpy.ops.wm.read_factory_settings(use_empty=True)
def verts(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def vnorm(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
def put(o, v): o.data.vertices.foreach_set('co', v.astype('f4').ravel()); o.data.update(); return o
def move(o, x=0, y=0, f=0, rot=(0, 0, 0), k=(1, 1, 1)): o.data.transform(Matrix.Translation(P(x, y, f)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((k[0], k[2], k[1], 1))); return o
def slim(o, n): t = tris(o); return mod(o, 'DECIMATE', ratio=n / t) if t > n else o
def boxed(o, centres):
    """Cuts a lumpy body into six sides round each of its middles, so the picture has a few large pieces and no slivers."""
    dress(o); me = o.data; C = arr([list(P(*c[:3])) for c in centres]); K = arr([c[3] for c in centres]); u = np.empty((len(me.loops), 2), 'f4'); v = verts(o); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi)
    for p in me.polygons:
        l = slice(p.loop_start, p.loop_start + p.loop_total); q = v[vi[l]]; m = q.mean(0); i = int(np.argmin(np.linalg.norm(m - C, axis=1) / K)); d = m - C[i]; a = int(np.argmax(np.abs(d))); b = [k for k in range(3) if k != a]; g = 1 if d[a] > 0 else -1; u[l] = (q[:, b] - C[i][b]) * ((g if a != 1 else -g), 1) + (i * 5 + a * 1.7, g * 9.)
    me.uv_layers[0].data.foreach_set('uv', u.ravel()); del o['smart']; return o
def lump(x, y, f, r, mat, amount=.18, scale=2.2, sub=3, k=(1, 1, 1)):
    o = ball(x, y, f, r * k[0], r * k[1], r * k[2], sub=sub); s = R.random() * 50; v = verts(o); c = np.array(P(x, y, f)); d = (v - c) / r
    v = c + (v - c) * (1 + arr([noise.fractal(Vector(p * scale) + Vector((s, 0, 0)), 1., 2.1, 3) for p in d]) * amount)[:, None]; put(o, v); o.data.materials.append(material(mat)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return dress(o)
def strap(path, side, out, width, thick, mat, nf=7, ripple=.006, **k):
    """Flat band of cloth along points; side and out: which way is across and which way is up, one or one per point."""
    p = arr([list(q) for q in path]); n = len(p); side, out = (np.broadcast_to(arr(x), (n, 3)) for x in (side, out)); w = np.broadcast_to(arr(width), (n,)); x = np.linspace(-.5, .5, nf); ph = R.random() * 9; rows = []
    S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    for i in range(n):
        z = ripple * np.sin(x * 9 + ph + S[i] * 13) + ripple * .7 * np.sin(S[i] * 31 + x * 3); f = p[i] + side[i] * (x * w[i])[:, None] + out[i] * (z + thick / 2 * (1 - (2 * x) ** 6 * .7))[:, None]; b = p[i] + side[i] * (x[::-1] * w[i])[:, None] + out[i] * (z[::-1] - thick / 2 * (1 - (2 * x) ** 6 * .7))[:, None]; rows.append(np.concatenate([f, b]))
    T = np.concatenate([(x + .5) * w.max(), w.max() + .01 + (x + .5) * w.max(), [2 * w.max() + .02]]); return grid(rows, mat, S, T, charts=[0, nf, 2 * nf], **k)

# ---------- surfaces ----------
HANDS = [((.025, 1.02, -.01), .352, a, e, t) for a, e, t in ((20, 10, 30), (-62, -5, -20), (100, 15, 70), (185, 5, 10), (-130, -12, 50))] + [((0, .40, 0), .455, a, e, t) for a, e, t in ((-15, 12, 65), (48, 30, 20), (150, 18, 80), (-100, 22, -30))] + [((-.015, 1.50, .01), .250, a, e, t) for a, e, t in ((75, 5, 80), (-80, 10, 60), (170, 0, 20))]
def fingers(s):
    """Where a hand in a glove was pulled over the wet snow: four grooves side by side."""
    out = None
    for (cx, cz, cy), r, az, el, tilt in HANDS:
        A_, E_ = math.radians(az), math.radians(el); n = Vector((math.sin(A_) * math.cos(E_), math.cos(A_) * math.cos(E_), math.sin(E_))); side = n.cross(Vector((0, 0, 1))).normalized(); up = side.cross(n); d = side * math.cos(math.radians(tilt)) + up * math.sin(math.radians(tilt)); w = n.cross(d); c = Vector((cx, cy, cz)) + n * r; D = (s.sub(s.x, c.x), s.sub(s.y, c.y), s.sub(s.z, c.z)); dot = lambda v: s.add(s.mul(D[0], v.x), s.mul(D[1], v.y), s.mul(D[2], v.z))
        u, v = dot(d), s.add(dot(w), s.mul(s.sub(s.noise(9., 3., .5, 31), .5), .03)); k = s.mul(s.inv(s.ramp(s.op('ABSOLUTE', s.add(u, s.mul(s.op('ABSOLUTE', v), .7))), .045, .095)), s.inv(s.ramp(s.op('ABSOLUTE', v), .034, .044)), s.inv(s.ramp(s.op('ABSOLUTE', dot(n)), .06, .10)), s.op('POWER', s.op('ABSOLUTE', s.op('COSINE', s.mul(v, 3.1416 / .0215))), .7)); out = k if out is None else s.max(out, k)
    return out
def snow(s):
    """Packed by hand: flat pats, finger drags, frozen patches, grit and twigs from the yard, dirtier near the ground."""
    a = s.photo('snow_02', scale=.5, tint=0xd6dee8, vary=.35, bump=.7); n1, n2, n3, n4 = s.noise(2.3, 5., .6, 1), s.noise(9., 6., .65, 2), s.noise(46., 5., .65, 3), s.noise(190., 3., .7, 4); pats = s.cells(7.5, s.P, 'SMOOTH_F1', 1.)[0]
    low = s.inv(s.ramp(s.z, .02, .60)); dirt = s.ramp(s.add(s.mul(low, .42), s.mul(s.sub(n2, .5), 1.2), s.mul(s.sub(n1, .5), .9), s.mul(s.corner, .35)), .24, .66); c = s.mix(a['color'], 0xaab8c8, s.mul(s.ramp(n1, .42, .7), .40)); c = s.mix(c, 0x6d5f4e, s.mul(dirt, .66)); hand = fingers(s); c = s.mix(c, 0x93a0b0, s.mul(hand, .40))
    grit = s.mul(s.ramp(n4, .68, .73), s.ramp(s.add(n2, s.mul(low, .12)), .50, .64)); c = s.mix(c, 0x2e2419, s.mul(grit, .85)); ice = s.ramp(s.noise(5.5, 5., .6, 9), .56, .66); c = s.mix(c, 0xa9c3dc, s.mul(ice, .42))
    drag = s.mul(s.noise(1., 4., .6, 12, s.P, (10., 10., 95.)), s.ramp(s.noise(3.1, 3., .5, 14), .47, .60)); h = s.add(s.mul(pats, 1.0), s.mul(n2, .60), s.mul(n3, .20), s.mul(n4, .05), s.mul(drag, .10), s.mul(ice, -.10), s.mul(hand, -.55))
    return s.done(c, s.lerp(s.add(.74, s.mul(n3, .22)), s.add(.24, s.mul(n3, .15)), s.mul(ice, .85)), 0., s.bump(h, .018, a['normal'], .9))
def coal(s):
    q = node_(s, s.cells(34., s.P, 'F1', 1.)[1]); n = s.noise(70., 5., .65, 2); e = s.cells(34., s.P); c = s.mix(s.col(0x08080a), s.col(0x34343c), s.mul(q[0], n)); return weather(s, s.done(c, s.lerp(.22, .80, s.add(s.mul(q[1], .7), s.mul(n, .3))), 0., s.bump(s.add(s.mul(q[0], .7), s.mul(n, .3), s.mul(s.ramp(e, 0., .06), .4)), .006, None, .9)), .3, .42)
def node_(s, sock): return photo.node(s.m, 'SeparateColor', {0: sock}).outputs
def carrot(s):
    r1, r2, n = s.grain(150., 9., 4., 3), s.grain(26., 30., 5., 5), s.noise(40., 5., .65, 1); ring = s.ramp(r1, .56, .70); c = s.mix(s.mix(s.col(0xcf5a16), s.col(0xe07a26), r2), 0x6e2f0e, s.mul(ring, .7)); c = s.mix(c, 0x3d2a18, s.mul(s.ramp(n, .56, .72), .6))
    return weather(s, s.done(c, s.add(.42, s.mul(n, .3)), 0., s.bump(s.add(s.mul(ring, -.8), s.mul(r2, .4)), .0022, None, .9)), .5, .32)
def bark(s): a = s.photo('bark_brown_02', scale=.20, vary=1.1, bump=2.2, along='x', tint=0x5b4632); n = s.noise(24., 6., .65, 2); c = s.mix(a['color'], 0x7f8a6a, s.mul(s.ramp(n, .60, .74), .45)); return weather(s, s.done(c, s.add(.66, s.mul(n, .25)), 0., s.bump(a['ao'], .004, a['normal'], .9)), .6, .62)
def knit(s, a=0x8a1620, b=0xd6cab0):
    """Hand-knitted wool: rows of V-shaped stitches, a loose thread here and there, matted where it is wet."""
    w, h = .0135, .0105; fu = s.op('ABSOLUTE', s.sub(s.op('FRACT', s.op('DIVIDE', s.t, w)), .5)); v = s.op('FRACT', s.add(s.op('DIVIDE', s.s, h), s.mul(fu, 1.7))); leg = s.inv(s.ramp(s.op('ABSOLUTE', s.sub(fu, .25)), .10, .25)); st = s.mul(leg, s.op('POWER', s.op('SINE', s.mul(v, 3.1416)), .55))
    n1, n2, fz = s.noise(6., 5., .6, 1), s.noise(38., 5., .65, 2), s.noise(520., 3., .7, 3); row = s.op('DIVIDE', s.op('FLOOR', s.op('DIVIDE', s.s, h)), 1.); k = s.op('FRACT', s.op('DIVIDE', row, 17.)); band = s.mul(s.ramp(k, .55, .56), s.inv(s.ramp(k, .88, .89))); wool = s.photo('wool_boucle', scale=1.2, bump=1.2)
    c = s.mix(s.col(a), s.col(b), band); c = s.mix(c, s.dark(c, .55), s.mul(s.ramp(n1, .42, .7), .6)); c = s.mix(s.dark(c, .22), c, s.ramp(s.add(st, s.mul(s.sub(fz, .5), .5)), .10, .62)); c = s.mix(c, s.mix(c, 0xffffff, .18), s.mul(s.ramp(fz, .55, .75), .7)); mat = s.mul(s.ramp(n2, .55, .72), .5)
    return weather(s, s.done(c, s.add(.80, s.mul(fz, .18)), 0., s.bump(s.add(s.mul(st, s.sub(1., mat)), s.mul(fz, .22)), .0055, wool['normal'], .95)), .45, .50)
def yarn(s): y = s.op('SINE', s.add(s.mul(s.s, 900.), s.op('DIVIDE', s.t, .0016))); f = s.grain(80., 1500., 4., 2); c = s.mix(s.col(0xb9ab8c), s.col(0xe2d8c0), s.ramp(y, -.4, .9)); return weather(s, s.done(c, s.v(.9), 0., s.bump(s.add(y, f), .0012, None, .9)), .5, .45)
def felt(s):
    """Old wool felt hat: shiny where hands took it, moth holes, dust, water marks."""
    a = s.photo('knitted_fleece', tint=0x24252e, vary=.8, scale=2.2, bump=1.6); n1, n2, n3 = s.noise(4., 5., .6, 1), s.noise(30., 6., .65, 2), s.noise(330., 3., .7, 3); worn = s.ramp(s.add(s.mul(s.edge, .75), s.mul(s.sub(n1, .5), 1.0), s.mul(s.sub(n2, .5), .8)), .22, .60); c = s.mix(a['color'], 0x6a6258, s.mul(worn, .55)); tide = s.mul(s.ramp(s.op('ABSOLUTE', s.sub(s.noise(3., 2., .4, 15), .54)), .030, .0), .16); c = s.mix(c, 0x8d8576, tide)
    hole = s.mul(s.ramp(s.noise(58., 3., .5, 7), .72, .75), 1.); c = s.mix(c, 0x050506, hole); c = s.mix(c, s.mix(c, 0xb8b0a0, .35), s.ramp(n3, .62, .74)); return weather(s, s.done(c, s.sub(s.add(.84, s.mul(n3, .12)), s.mul(worn, .28)), 0., s.bump(s.add(s.mul(n3, .5), s.mul(n2, .5), s.mul(hole, -1.5)), .0022, a['normal'], .9)), .8, .60)
def satin(s, tint=0x7a121c): a = s.photo('crepe_satin', tint=tint, vary=.9, scale=1.6, bump=1.2); n = s.noise(16., 6., .65, 2); f = s.grain(5., 60., 4., 4); c = s.mix(a['color'], s.dark(a['color'], .45), s.ramp(n, .48, .72)); return weather(s, s.done(c, s.add(.30, s.mul(n, .28)), 0., s.bump(f, .003, a['normal'], .8)), .7, .35)
def paint(hexa, wear=.5, frost=.32): return lambda s: IS.lacquer(s, paint=hexa, wear=wear, fade=.25, frost=frost)
def face(s):
    """Painted wood: rosy cheeks rubbed on with a dry brush, thin cracks along the grain."""
    d = IS.lacquer(s, paint=0xdcb08c, wear=.30, fade=.0, frost=.18, crack=.5); X_ = s.op('ABSOLUTE', s.x); r = s.op('SQRT', s.add(s.op('POWER', s.op('ABSOLUTE', s.sub(X_, .088)), 2.), s.op('POWER', s.op('ABSOLUTE', s.sub(s.z, 1.685)), 2.))); n = s.noise(40., 5., .65, 21); k = s.mul(s.inv(s.ramp(s.add(r, s.mul(s.sub(n, .5), .03)), .018, .052)), s.ramp(s.y, .02, .06), .55); d['color'] = s.mix(d['color'], 0xa03224, k); return d
def hair(s):
    """Beard and moustache: rabbit fur glued on, yellowed and clotted."""
    n1, f, g = s.noise(7., 5., .6, 1), s.noise(1., 5., .65, 2, s.P, (260., 260., 26.)), s.noise(1., 4., .6, 3, s.P, (70., 70., 9.)); c = s.mix(s.col(0xb7a98c), s.col(0xefe8d8), s.ramp(f, .32, .66)); c = s.mix(c, 0x8d7650, s.mul(s.ramp(n1, .5, .75), .5)); c = s.mix(c, s.dark(c, .30), s.ramp(s.add(s.mul(s.inv(g), .7), s.mul(s.corner, .5)), .42, .78)); return weather(s, s.done(c, s.v(.86), 0., s.bump(s.add(s.mul(f, .55), g), .012, None, .95)), .4, .3)
teeth = lambda s: weather(s, s.done(s.mix(s.mix(s.col(0xd9cfb4), s.col(0xb59c69), s.ramp(s.noise(9., 5., .6, 1), .4, .7)), 0x3a2a1a, s.mul(s.ramp(s.add(s.mul(s.corner, .8), s.mul(s.sub(s.noise(60., 5., .65, 2), .5), .7)), .35, .8), .8)), s.add(.26, s.mul(s.noise(60., 5., .65, 2), .25)), 0., s.bump(s.noise(1., 4., .6, 3, s.P, (300., 300., 30.)), .0010, None, .8)), .5, .10)
pupil = lambda s: s.done(s.mix(s.col(0x07080a), s.col(0x1d2836), s.ramp(s.noise(50., 4., .6, 1), .4, .7)), s.v(.14), 0., s.N)
fringe = lambda s: (lambda f, d: weather(s, s.done(s.mix(s.mix(s.col(0x4a2c0c), s.col(0xb98a35), f), 0x1a0f05, s.mul(s.inv(f), .7)), s.lerp(.75, .34, f), s.mul(f, .7), s.bump(f, .010, None, 1.)), .5, .2))(s.ramp(s.noise(1., 3., .5, 2, s.P, (150., 150., 6.)), .40, .60), 0)
SURF = dict(teeth=teeth, pupil=pupil, fringe=fringe, snow=snow, coal=coal, carrot=carrot, bark=bark, knit=knit, yarn=yarn, felt=felt, band=satin, red=paint(0x860d14), black=paint(0x15151a, .55), ivory=paint(0xc9bb98, .5), green=paint(0x15402b, .6, .5), white=paint(0xd8d0bc, .25, .15), face=face, hair=hair, gold=lambda s: IS.gold(s, .45, .25), brass=lambda s: IS.brass(s, .6, .2))

# ---------- snowman, 1.95 m with hat ----------
def snowman():
    seed(24); st = Set('snowman'); add = lambda o, w=1.: st.add(o, 'snowman', w=w, sharp=0)
    b = melt([ball(0, .40, 0, .50, .43, .47), ball(.025, 1.02, -.01, .365, .325, .35), ball(-.015, 1.50, .01, .262, .245, .255), ball(.36, .08, .12, .24, .13, .24), ball(-.36, .07, -.14, .27, .12, .24), ball(.02, .05, .36, .30, .10, .20), ball(-.10, .06, -.38, .28, .12, .18), ball(.10, .74, .14, .24, .10, .22), ball(-.12, 1.27, .02, .19, .08, .19)], 'snow', voxel=.016, smooth_it=5)
    v, n = verts(b), vnorm(b); d = arr([noise.fractal(Vector(p * 3.1), .9, 2.1, 4) * .040 + noise.fractal(Vector(p * 11) + Vector((5, 0, 0)), 1., 2.1, 3) * .012 for p in v]); v = v + n * d[:, None]
    for _ in range(46):                                                       # pats of a hand: the surface is pressed flat there
        i = nr.integers(len(v)); r = nr.uniform(.07, .15); q = v - v[i]; k = np.clip(1 - np.linalg.norm(q, axis=1) / r, 0, 1); k = k * k * (3 - 2 * k); h = q @ n[i]; v = v - n[i] * (np.maximum(h + .010, 0) * k)[:, None]
    v[:, 2] = np.maximum(v[:, 2], -.02); put(b, v); add(boxed(slim(b, 8600), [(0, .40, 0, .47), (.025, 1.02, -.01, .35), (-.015, 1.50, .01, .255), (.36, .08, .12, .20), (-.36, .07, -.14, .20), (.02, .03, .40, .14), (-.10, .04, -.42, .14)]))
    for x, y, f, r in ((-.092, 1.575, .235, .030), (.080, 1.560, .236, .027)): add(lump(x, y, f, r, 'coal', .30, 1.6, 2), 1.3)
    for i in range(6): a = (i - 2.4) * .25; add(lump(math.sin(a) * .135, 1.488 - math.cos(a) * .085 + R.uniform(-.006, .006), .243 - abs(a) * .020, R.uniform(.014, .020), 'coal', .32, 1.6, 1), 1.3)
    for y, x, f in ((.84, .012, .372), (1.00, -.010, .362), (1.15, .004, .315)): add(lump(x, y, f, R.uniform(.026, .034), 'coal', .28, 1.6, 2), 1.3)
    add(pipe(curve([P(0, 1.505, .20), P(.006, 1.500, .30), P(-.004, 1.480, .39), P(.016, 1.468, .485)])(np.linspace(0, 1, 16)), np.interp(np.linspace(0, 1, 16), [0, .15, .6, .92, 1], [.036, .038, .025, .009, .003]), 'carrot', seg=12, uneven=.09), 1.4)
    for s in (-1, 1):
        z = R.uniform(-.03, .05); main = [P(s * .26, 1.08, 0), P(s * .47, 1.20 + z, .05), P(s * .62, 1.22 + z, .02), P(s * .78, 1.35 + z, .05), P(s * .94, 1.43 + z, .03)]; add(pipe(curve(main)(np.linspace(0, 1, 16)), np.linspace(.024, .008, 16), 'bark', seg=7, uneven=.20), 1.2)
        for a, e, r in ((.50, (.60, 1.36, .12), .012), (.68, (.80, 1.24, .15), .011), (.80, (.86, 1.55, -.03), .010), (.80, (.98, 1.36, .13), .009), (.62, (.70, 1.10, -.05), .009)):
            p0 = curve(main)(np.array([(a - .26) / .70]))[0]; e = arr(P(s * e[0], e[1] + z, e[2])); m = (p0 + e) / 2 + nr.normal(0, .022, 3); add(pipe(curve([p0, m, e])(np.linspace(0, 1, 7)), np.linspace(r, r * .35, 7), 'bark', seg=5, uneven=.2), 1.2)
    bv, bn = verts(b), vnorm(b)
    for i in range(13):                                                       # bits of twig that were rolled up with the snow
        j = nr.integers(len(bv)); d = bn[j] * R.uniform(.15, .9) + nr.normal(0, .6, 3); d /= np.linalg.norm(d); l = R.uniform(.03, .10); p = bv[j]
        if p[2] < .1 or p[2] > 1.7: continue
        add(pipe([p - bn[j] * .012, p + d * l * .5 + nr.normal(0, .004, 3), p + d * l], [.0045, .0036, .002], 'bark', seg=4, uneven=.2), 1.)
    # scarf: twice round the neck, two ends, one thrown forward
    t = np.linspace(0, 1, 60); a = t * 2 * math.pi * 1.72 + 2.2; rr = .232 + .012 * np.sin(a * 3.1) + .026 * t; ring = [P(math.sin(q) * k, 1.285 + .036 * math.sin(q * 1.0 + 1) + (.052 * u - .02), math.cos(q) * k * .97) for q, k, u in zip(a, rr, t)]; sec = [(math.cos(q) * .46 * (1 + .16 * math.cos(5 * q + .6)), math.sin(q) * (1 + .07 * math.cos(4 * q))) for q in np.arange(18) / 18 * 6.283]
    add(pipe(ring, .070 * (1 + .12 * np.sin(a * 2.3 + 1) + .07 * np.sin(a * 5.1) + .04 * np.sin(a * 11)), 'knit', section=sec, up=(0, 0, 1), uneven=.05, maxlen=1.2), 1.25)
    for x, L, tw, lean in ((.105, .56, .16, .05), (.205, .43, -.12, .10)):
        u = np.linspace(0, 1, 20); path = [P(x + lean * q + .012 * math.sin(q * 5), 1.325 - q * (L + .06), float(np.interp(q, [0, .10, .20, .42, .7, 1], [.215, .305, .335, .362, .385, .372])) - .012 * (x > .15)) for q in u]; side = np.stack([np.cos(tw * 3 * u), np.sin(tw * 3 * u), 0 * u], 1); out = np.stack([-np.sin(tw * 3 * u), np.cos(tw * 3 * u), 0 * u], 1); add(strap(path, side, out, .135 + .018 * u, .020, 'knit'), 1.25)
        e = arr(path[-1])
        for j in range(11): c = e + side[-1] * ((j / 10 - .5) * .142); l = R.uniform(.05, .085); add(pipe([c + (0, 0, .008), c + (R.uniform(-.006, .006), R.uniform(-.004, .010), -l * .5), c + (R.uniform(-.016, .016), R.uniform(-.004, .018), -l)], [.0062, .0056, .0040], 'yarn', seg=5))
    # hat: worn, brim bent, crown pushed in, snow on it
    h = turned([(.012, .0), (.004, .165), (.0, .20), (-.004, .245), (.0, .288), (.012, .300), (.024, .290), (.022, .245), (.024, .20), (.034, .184), (.07, .176), (.12, .174), (.18, .177), (.23, .184), (.265, .186), (.283, .172), (.286, .12), (.274, .06), (.268, .0)], 'felt', seg=40, axis='z'); band = turned([(.034, .182), (.036, .191), (.062, .186), (.088, .1845), (.090, .175)], 'band', seg=40, axis='z')
    def bend(p):
        r = math.hypot(p.x, p.y); g = math.atan2(p.y, p.x); w = max(0, (r - .18) / .12); z = p.z + w * w * (.030 * math.sin(2 * g + .6) + .012 * math.sin(5 * g)) ; k = max(0, (p.z - .10) / .18); return Vector((p.x * (1 + .05 * k * math.sin(3 * g + 1)) + .016 * k, p.y * (1 + .05 * k * math.sin(2 * g)) - .010 * k, z - .020 * k * max(0, math.sin(g + .7)) * r / .17))
    M = Matrix.Translation(P(-.022, 1.705, -.028)) @ Matrix.Rotation(math.radians(-10), 4, 'Y') @ Matrix.Rotation(math.radians(5), 4, 'X')
    CAPC = ((.02, .30, .01, .1), (.21, .034, -.10, .07), (.10, .036, -.21, .07), (-.20, .040, -.11, .07), (-.05, .036, .235, .06)); cap = melt([ball(.02, .30, .01, .115, .040, .10), ball(-.05, .295, -.03, .09, .035, .09), ball(.21, .034, -.10, .075, .026, .065), ball(.10, .036, -.21, .10, .028, .05), ball(-.20, .040, -.11, .06, .024, .08), ball(-.05, .036, .235, .07, .018, .035)], 'snow', voxel=.008, smooth_it=4); lumpy(cap, .010, 24, 3); boxed(slim(cap, 1300), CAPC); mapped(cap, bend)
    for o in (h, band): mapped(o, bend)
    for o, w in ((h, 1.1), (band, 1.1), (cap, 1.)): o.data.transform(M); add(o, w)
    return st

# ---------- nutcracker, 2.35 m ----------
def nutcracker():
    seed(31); st = Set('nutcracker'); add = lambda o, w=1., sharp=42: st.add(o, 'nutcracker', w=w, sharp=sharp)
    T = lambda prof, mat, x=0, y=0, f=0, seg=28, sq=1., w=1.: add(move(turned(prof, mat, seg=seg, axis='z'), x, y, f, k=(1, 1, sq)), w)
    T([(0, 0), (0, .355), (.012, .372), (.030, .376), (.045, .362), (.060, .372), (.098, .372), (.112, .350), (.132, .338), (.135, 0)], 'green', seg=40)
    for i in range(14): a = i / 14 * 6.283; q = lump(math.cos(a) * .352, .121, math.sin(a) * .352, .012, 'brass', .12, 1.5, 1); add(q, 1., 0)
    for s in (-1, 1):
        x = s * .13; T([(.13, 0), (.13, .118), (.150, .128), (.172, .122), (.215, .098), (.30, .092), (.42, .097), (.49, .096), (.505, .112), (.525, .118), (.548, .117), (.560, .100), (.562, 0)], 'black', x, seg=22); T([(.500, .114), (.512, .122), (.538, .122), (.550, .114)], 'gold', x, seg=22)
        shoe = melt([ball(x, .185, .06, .098, .062, .135), ball(x, .170, .135, .080, .046, .085)], 'black', voxel=.012, smooth_it=5); mapped(shoe, lambda p: Vector((p.x, p.y, max(p.z, .132)))); add(dress(slim(shoe, 420)))
        T([(.555, 0), (.557, .088), (.66, .097), (.78, .108), (.86, .118), (.90, .116), (.90, 0)], 'ivory', x, seg=20); add(cord([P(x + s * .100, .57, 0), P(x + s * .108, .70, 0), P(x + s * .121, .86, 0)], .008, 'gold', per=6, pitch=.075), 1.2)
    T([(.835, 0), (.835, .285), (.842, .302), (.862, .304), (.876, .292), (.905, .283), (.985, .248), (1.050, .226), (1.095, .218), (1.150, .226), (1.240, .243), (1.330, .254), (1.410, .251), (1.460, .226), (1.498, .185), (1.520, .110), (1.530, 0)], 'red', seg=40, sq=.80)
    T([(1.040, .226), (1.044, .242), (1.060, .247), (1.090, .245), (1.106, .240), (1.110, .222)], 'black', seg=36, sq=.82); T([(.836, .300), (.846, .315), (.866, .315), (.876, .300)], 'gold', seg=40, sq=.80)
    from_ = [P(-.036, 1.045, .197), P(.036, 1.045, .197)]; buckle = prism_box(0, 1.076, .206, .082, .064, .014, 'brass'); add(buckle, 1.3)
    front = lambda x, y: (.80 * math.sqrt(max(0, np.interp(y, [1.05, 1.15, 1.24, 1.33, 1.41, 1.46], [.226, .226, .243, .254, .251, .226]) ** 2 - x * x)))
    for i in range(5):
        y = 1.150 + i * .064; pts = [P(x, y + .016 * abs(x) / .12, front(x, y) + .006) for x in np.linspace(-.120, .120, 11)]; add(cord(pts, .0085, 'gold', per=6, pitch=.065), 1.3)
        for x in (-.124, 0, .124): add(move(turned([(0, .0), (0, .016), (.006, .018), (.013, .013), (.016, 0)], 'brass', seg=12, axis='y'), x, y + (.016 if x else 0), front(x, y) + .004), 1.6)
    for s in (-1, 1):
        T([(1.432, 0), (1.432, .104), (1.446, .114), (1.462, .112), (1.482, .090), (1.496, .050), (1.500, 0)], 'gold', s * .285, seg=22)
        rows = [[P(s * .285 + math.cos(q) * r * (1 + .05 * math.sin(q * 11 + j)), y - .010 * math.sin(q * 13 + s) * (j == 3), math.sin(q) * r * (1 + .05 * math.sin(q * 11 + j))) for q in np.arange(26) / 26 * 6.283] for j, (r, y) in enumerate(((.103, 1.446), (.110, 1.424), (.112, 1.400), (.109, 1.362), (.098, 1.366)))]; add(grid([[list(p) for p in q] for q in rows], 'fringe', np.array([0, .024, .048, .086, .098]), np.arange(27) / 26 * .70, caps=False), 1.2, 0)
        arm = curve([P(s * .285, 1.445, 0), P(s * .312, 1.32, .0), P(s * .326, 1.20, .006), P(s * .320, 1.02, .048)]); add(pipe(arm(np.linspace(0, 1, 14)), np.interp(np.linspace(0, 1, 14), [0, .2, .5, 1], [.074, .080, .070, .063]), 'red', seg=16, uneven=.02)); add(pipe(arm(np.linspace(.86, 1.02, 5)), [.066, .076, .078, .078, .070], 'gold', seg=16), 1.1); add(pipe(arm(np.linspace(.70, .74, 3)), [.071, .074, .070], 'gold', seg=16), 1.1)
        hand = melt([ball(s * .315, .955, .064, .050, .055, .046), *[ball(s * (.292 + j * .015), .905 - .004 * (j in (0, 3)), .082, .0095, .036, .013) for j in range(4)], ball(s * .275, .945, .090, .012, .030, .013, rot=(0, 0, s * 25))], 'white', voxel=.0065, smooth_it=3); add(dress(slim(hand, 700)), 1.2, 0)
    # head: a turned block with a hinged jaw, big teeth, glued beard
    T([(1.520, 0), (1.520, .100), (1.545, .130), (1.580, .146), (1.660, .157), (1.760, .160), (1.840, .156), (1.862, .150), (1.865, 0)], 'face', seg=34, w=1.4)
    nose = melt([ball(0, 1.712, .165, .020, .036, .022), ball(0, 1.692, .180, .026, .022, .022), ball(-.018, 1.688, .168, .013, .012, .012), ball(.018, 1.688, .168, .013, .012, .012)], 'face', voxel=.005, smooth_it=4); add(dress(slim(nose, 420)), 1.6, 0)
    for s in (-1, 1):
        add(dress(solid_ball(s * .057, 1.750, .137, .029, .025, .021, 'teeth')), 1.5, 0); add(dress(solid_ball(s * .054, 1.750, .1555, .0135, .0145, .0055, 'pupil')), 1.6, 0)
        brow = pipe(curve([P(s * .020, 1.788, .158), P(s * .060, 1.806, .152), P(s * .104, 1.784, .128)])(np.linspace(0, 1, 9)), np.interp(np.linspace(0, 1, 9), [0, .4, 1], [.011, .014, .005]), 'hair', seg=7, uneven=.12); add(brow, 1.2, 0)
        m = pipe(curve([P(s * .002, 1.670, .172), P(s * .050, 1.660, .172), P(s * .104, 1.668, .148), P(s * .142, 1.712, .112)])(np.linspace(0, 1, 15)), np.interp(np.linspace(0, 1, 15), [0, .35, .8, 1], [.018, .023, .012, .003]), 'hair', seg=9, uneven=.14); add(m, 1.2, 0)
    add(prism_box(0, 1.612, .140, .100, .062, .050, 'black'), 1.); add(prism_box(0, 1.571, .156, .108, .020, .040, 'red'), 1.2)
    for row, y in ((0, 1.628), (1, 1.592)):
        for j in range(5): add(prism_box((j - 2) * .0188 + R.uniform(-.0008, .0008), y + R.uniform(-.0012, .0012), .163 - abs(j - 2) * .0016, .0172, .026 if row == 0 else .022, .012, 'teeth', .003), 1.8)
    beard = melt([ball(0, 1.525, .128, .098, .060, .046), ball(-.080, 1.575, .092, .040, .060, .040), ball(.080, 1.575, .092, .040, .060, .040), ball(.012, 1.450, .165, .066, .062, .040), ball(-.030, 1.470, .160, .040, .050, .034), ball(.006, 1.385, .192, .034, .052, .026), ball(-.012, 1.345, .204, .016, .036, .016)], 'hair', voxel=.008, smooth_it=3)
    v, n = verts(beard), vnorm(beard); put(beard, v + n * arr([noise.noise(Vector((p[0] * 60, p[1] * 60, p[2] * 9))) * .012 for p in v])[:, None]); add(dress(slim(beard, 1500)), 1.1, 0)
    # tall hat
    T([(1.795, .150), (1.798, .172), (1.812, .178), (1.835, .177), (1.848, .168), (1.90, .167), (2.00, .172), (2.10, .180), (2.19, .189), (2.225, .203), (2.245, .203), (2.262, .186), (2.268, .120), (2.262, 0)], 'black', seg=36); T([(1.850, .170), (1.854, .184), (1.872, .188), (1.892, .184), (1.898, .169)], 'gold', seg=36); T([(2.205, .194), (2.210, .208), (2.232, .213), (2.252, .207), (2.258, .190)], 'gold', seg=36)
    u = np.radians(np.linspace(-66, 66, 17)); rows = []
    for a in u: rows.append([P(math.sin(a) * r, 1.838 - (r - .165) * .50 + z, math.cos(a) * r) for r, z in ((.166, .006), (.200, .006), (.234, .005), (.252, .001), (.250, -.006), (.230, -.004), (.198, -.005), (.166, -.006))])
    rows = arr([[list(p) for p in q] for q in rows]); S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(rows[:, 2], axis=0), axis=1))]); add(grid(rows, 'black', S, np.array([0, .034, .068, .088, .096, .116, .148, .180, .192])), 1.1)
    badge = dress(solid_ball(0, 2.045, .176, .048, .062, .014, 'brass', 3)); add(badge, 1.5, 0); add(dress(solid_ball(0, 2.045, .187, .026, .036, .012, 'red', 2)), 1.5, 0)
    for s in (-1, 1): add(cord([P(s * .176, 2.20, .03), P(s * .150, 2.05, .120), P(s * .060, 1.965, .180), P(0, 1.955, .186)], .0085, 'gold', per=6, pitch=.075), 1.2)
    plume = melt([ball(0, 2.29, .13, .040, .050, .040), ball(.004, 2.36, .120, .052, .062, .048), ball(-.006, 2.43, .100, .042, .052, .040), ball(0, 2.48, .080, .022, .034, .022)], 'hair', voxel=.009, smooth_it=3); v, n = verts(plume), vnorm(plume); put(plume, v + n * arr([noise.noise(Vector((p[0] * 70, p[1] * 70, p[2] * 14))) * .012 for p in v])[:, None]); add(dress(slim(plume, 700)), 1., 0)
    lever = pipe(curve([P(0, 1.60, -.13), P(0, 1.56, -.20), P(0, 1.30, -.265), P(0, 1.00, -.285)])(np.linspace(0, 1, 16)), np.interp(np.linspace(0, 1, 16), [0, .2, 1], [.034, .030, .040]), 'red', seg=8, section=[(-1, -.5), (0, -.62), (1, -.5), (1.08, 0), (1, .5), (0, .62), (-1, .5), (-1.08, 0)], up=(1, 0, 0)); add(lever)
    return st
def solid_ball(x, y, f, rx, ry, rf, mat, sub=2): o = ball(x, y, f, rx, ry, rf, sub=sub); o.data.materials.append(material(mat)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
def prism_box(x, y, f, w, h, d, mat, bev=.004):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Translation(P(x, y, f)) @ Matrix.Diagonal((w, d, h, 1))); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES', profile=.6); me = bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(o); me.materials.append(material(mat)); return dress(o)

sets = {}
for fn in (snowman, nutcracker):
    if ONLY and fn.__name__ != ONLY: continue
    st = fn(); log(st.name, sum(tris(q['o']) for q in st.items), 'triangles before baking'); sets[st.name] = bake_set(st, SURF, SIZE, near=.045, edge=.008)
root = empty('figures'); objs = assemble_parts(sets, root); lite = [q for o in objs for q in lighter([o], min(1, 2600 / tris(o)))]
for a, b in zip(objs, lite): b.name = b.data.name = a.name.split('.')[0] + 'lite'; log(b.name, tris(b), 'triangles')
export_glb(os.path.join(TMP, 'xmas-figures.glb'), objs + lite)
