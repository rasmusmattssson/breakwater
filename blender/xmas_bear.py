# An old mohair teddy bear that sits on the presents. Curly plush from a photographed cloth, sewn from separate pieces, with tufts that stand off so the outline is woolly.
#   bash tools/turn.sh bash blender/xmas_bear.sh 1024 [draft]
# Built on the film's kit (intro_bake.py, intro_fur.py), which this file only reads. Metres, X right, Y forward, Z up. Parts: teddy (0.5 m high), teddylite.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_fur import *
import intro_bake, intro_fur; TMP = intro_bake.TMP = intro_fur.TMP = os.path.join(HERE, 'out', 'xmas'); os.makedirs(TMP, exist_ok=True)  # a folder of our own: other sessions bake a set called gifts too
import intro_surfaces as IS
A = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(A.get('size', 1024))
bpy.ops.wm.read_factory_settings(use_empty=True); seed(5); rng = np.random.default_rng(5)
def plush(tint, wear):
    def f(s):
        a = s.photo('curly_teddy_natural', tint=tint, vary=1.0, scale=.55, bump=2.4); n1, n2, n3 = s.noise(7., 5., .6, 1), s.noise(38., 6., .65, 2), s.noise(210., 4., .65, 3); curl = s.cells(95., s.P, 'SMOOTH_F1', 1., warp=1.2)[0]
        c = s.mix(a['color'], s.dark(a['color'], .42), s.ramp(n1, .44, .74)); c = s.mix(c, s.mix(c, 0xe8c890, .5), s.mul(s.ramp(s.add(s.edge, s.mul(s.sub(n2, .5), .9)), .30, .62), wear)); c = s.mix(c, s.dark(c, .30), s.ramp(s.add(curl, s.mul(n3, .3)), .55, .95)); c = s.mix(c, s.dark(c, .35), s.ramp(s.corner, .25, .9))
        bald = s.mul(s.ramp(s.add(n2, s.mul(s.edge, .35)), .74, .80), wear); c = s.mix(c, 0x8a6b48, s.mul(bald, .7)); seam = s.mul(s.inv(s.ramp(s.op('ABSOLUTE', s.x), .0015, .005)), s.ramp(s.z, .10, .13)); c = s.mix(c, 0x2a1a0d, s.mul(seam, .75))
        return s.done(c, s.add(.80, s.mul(n3, .16)), 0., s.bump(s.add(s.mul(s.inv(curl), .8), s.mul(n2, .4), s.mul(n3, .25), s.mul(bald, -.6), s.mul(seam, -1.4)), .010, a['normal'], .95))
    return f
def felt(s): n, n3 = s.noise(30., 6., .65, 2), s.noise(300., 3., .7, 3); c = s.mix(s.mix(s.col(0xb08a5c), s.col(0x7a5836), s.ramp(n, .4, .7)), 0x3a2817, s.mul(s.ramp(s.add(s.edge, s.mul(s.sub(n, .5), .8)), .4, .7), .6)); return s.done(c, s.add(.82, s.mul(n3, .1)), 0., s.bump(s.add(n, s.mul(n3, .4)), .0014, None, .9))
def thread(s): y = s.op('SINE', s.mul(s.x, 2200.)); n = s.noise(40., 4., .6, 1); return s.done(s.mix(s.col(0x140c08), s.col(0x3a2417), s.mul(s.ramp(y, -.2, 1.), n)), s.v(.55), 0., s.bump(y, .0012, None, .9))
def eye(s): n = s.noise(120., 4., .6, 1); return s.done(s.mix(s.col(0x1c0b04), s.col(0x040303), n), s.add(.07, s.mul(n, .10)), 0., s.N)
def silk(s): a = s.photo('crepe_satin', tint=0x7a121c, vary=.9, scale=1.6, bump=1.2); n = s.noise(16., 6., .65, 2); return s.done(s.mix(a['color'], s.dark(a['color'], .45), s.ramp(n, .48, .72)), s.add(.34, s.mul(n, .28)), 0., s.bump(s.grain(5., 60., 4., 4), .002, a['normal'], .8))
SURF = dict(plush=plush(0x9a6a36, .8), muzzle=plush(0xb98d58, .6), felt=felt, thread=thread, eye=eye, silk=silk)
st = Set('bear'); fur = []
def piece(objs, mat='plush', n=700, w=1.):
    o = melt(objs, mat, voxel=.0075, smooth_it=5); v, nn = verts(o), vnorm(o); o.data.vertices.foreach_set('co', (v + nn * arr([noise.fractal(Vector(p * 26), 1., 2.1, 3) * .0042 for p in v])[:, None]).astype('f4').ravel()); o.data.update(); mod(o, 'DECIMATE', ratio=min(1, n / max(1, tris(o)))); apply(o); st.add(dress(o), 'teddy', w=w, sharp=0); fur.append(o); return o
piece([ball(0, .165, 0, .132, .150, .120), ball(0, .245, .0, .100, .080, .092), ball(0, .12, .035, .110, .095, .095)], n=900); piece([ball(0, .388, .015, .110, .100, .102), ball(0, .372, .060, .080, .070, .070)], n=900, w=1.25); piece([ball(0, .358, .118, .046, .037, .044)], 'muzzle', 300, 1.3)
for s in (-1, 1):
    piece([ball(s * .083, .474, -.005, .043, .043, .020, rot=(0, 0, 0)), ball(s * .070, .452, .0, .030, .030, .020)], n=260); piece([cap(P(s * .108, .262, .030), P(s * .160, .150, .118), .043, .037), ball(s * .163, .142, .124, .038, .038, .038)], n=460); piece([cap(P(s * .070, .066, .070), P(s * .120, .060, .225), .060, .050), ball(s * .124, .070, .238, .050, .058, .034)], n=520)
    d = turned([(0, 0), (.0015, .010), (.002, .034), (-.004, .040)], 'felt', seg=18, axis='y'); d.data.transform(Matrix.Translation(P(s * .126, .070, .269)) @ Matrix.Rotation(math.radians(-6 * s), 4, 'Z') @ Matrix.Diagonal((1, 1, 1.22, 1))); st.add(d, 'teddy', w=1.2, sharp=0)
    e = ball(s * .040, .404, .104, .0125, .0125, .009, sub=2); e.data.materials.append(material('eye')); st.add(dress(e), 'teddy', w=1.4, sharp=0); st.add(pipe([P(0, .352, .162), P(s * .012, .336, .160), P(s * .027, .334, .150)], .0024, 'thread', seg=5), 'teddy', w=1.5, sharp=0)
nz = ball(0, .374, .156, .019, .013, .011, sub=2); nz.data.materials.append(material('thread')); st.add(dress(nz), 'teddy', w=1.8, sharp=0); st.add(pipe([P(0, .366, .166), P(0, .352, .163)], .0024, 'thread', seg=5), 'teddy', w=1.5, sharp=0)
FL = [(math.cos(q) * .16, math.sin(q)) for q in np.arange(10) / 10 * 6.283]; a = np.linspace(0, 6.283, 33); st.add(pipe([P(math.sin(q) * .088, .298 + .006 * math.sin(q * 2), math.cos(q) * .084 + .006) for q in a], .020 + .002 * np.sin(a * 5), 'silk', section=FL, uneven=.05, caps=False), 'teddy', w=1.2, sharp=0)
for s in (-1, 1):
    t = np.linspace(.03, .97, 15) * 6.283; st.add(pipe([P(s * .058 * (1 - math.cos(q)) / 2, .292 + .030 * math.sin(q) - .010 * (1 - math.cos(q)) / 2, .100 + .012 * (1 - math.cos(q)) / 2) for q in t], .008 + .013 * np.sin(t / 2) ** .8, 'silk', section=FL, up=(0, 1, 0), uneven=.08, caps=False), 'teddy', w=1.2, sharp=0); st.add(pipe([P(s * .004, .290, .100), P(s * .020, .250, .118), P(s * .032, .205, .130), P(s * .046, .168, .126)], [.008, .014, .016, .016], 'silk', section=FL, up=(0, 1, 0), uneven=.08), 'teddy', w=1.2, sharp=0)
kn = ball(0, .292, .103, .013, .012, .010, sub=2); kn.data.materials.append(material('silk')); st.add(dress(kn), 'teddy', w=1.3, sharp=0)
every = bake_set(st, SURF, SIZE, near=.018, edge=.004, far=.12)
# tufts: the plush under them goes on in them
parts, lite = [], []
for o, _ in every: c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); lite.append(corner_normals(c)); parts.append(corner_normals(o))
for o in fur:
    sk = picture_scale(Skin(o)); area = sk.A.sum(); n = int(area * 5200); Q, N = sk.scatter(n, rng); D = tangent(np.tile(np.array([0, .25, -1.]), (len(Q), 1)) + rng.normal(0, .8, (len(Q), 3)), N); k = .6 if o.data.materials[0].name.startswith('muzzle') else 1.; l, m, _ = locks(sk, Q, N, D, .017 * k, .0085, .62, rng, 'plush', segs=2, droop=.15, messy=.6, soft=.70, curl=.5); parts.append(corner_normals(l, m))
for o in parts + lite: o.data.materials.clear(); o.data.materials.append(material('bear')); o.hide_render = False
big = one_mesh(parts, 'teddy'); small = one_mesh(lite, 'teddylite'); mod(small, 'DECIMATE', ratio=min(1, 1300 / tris(small))); apply(small); log('teddy', tris(big), 'triangles, light', tris(small)); export_glb(os.path.join(TMP, 'xmas-bear.glb'), [big, small])
