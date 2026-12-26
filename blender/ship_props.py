# Small hero objects on board, seen from half a metre: wheel and telegraph, the Christmas dinner, the toy workshop, wrapped shells, the snowman's cap and spyglass.
#   bash tools/turn.sh bash blender/ship_props.sh 2048        (add: draft = fast and noisy, shape = models only)
# Same kit as ship_gun.py. Metres, X right, Y forward, Z up; you look at things from -Y. Every part has its foot (or middle) at 0; while baking they stand STEP metres apart.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_bake; TMP = intro_bake.TMP = os.path.join(HERE, 'out', 'ship'); os.makedirs(TMP, exist_ok=True)
import intro_surfaces as IS
A = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(A.get('size', 2048))
bpy.ops.wm.read_factory_settings(use_empty=True); seed(25)
st = Set('ship-props'); STEP = 4.; PLACE = {}; pi = math.pi
def V3(x, up, f): return Vector((x, f, up))
def add(o, part, w=1., sharp=40, copies=()):
    for l in [l for l in o.data.uv_layers if l.name not in MAPS]: o.data.uv_layers.remove(l)
    if 'g' not in o.data.uv_layers: dress(o)
    off = Matrix.Translation((PLACE.setdefault(part, len(PLACE) * STEP), 0, 0))
    if copies: return st.add(o, part, w=w, sharp=sharp, copies=[off @ c for c in copies])
    o.data.transform(off); return st.add(o, part, w=w, sharp=sharp)
def drop(o, test): bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if test(f.calc_center_median(), f.normal)], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
_lathe = lathe
def lathe(*a, **k):
    """The kit closes both ends of a profile with a lid. Nobody sees those here, and in a ring they would fill the hole."""
    o = _lathe(*a, **k); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if len(f.verts) > 4], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
def turn(pr, mat, x=0, f=0, up=0, seg=24): return move(lathe(pr, mat, seg=seg, axis='y'), x, f, up)          # profile (height, radius) round an upright axis
def lump(r, mat, x=0, up=0, f=0, k=(1, 1, 1), rough=.06, sub=2, s=0):
    """Round but never perfectly round: something baked, boiled or thrown."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.)
    for v in bm.verts: q = v.co.copy(); n = noise.noise(q * 1.3 + Vector((s, s * 2, 3))) + .5 * noise.noise(q * 3.1 + Vector((7, s, s))); v.co = q * (1 + n * rough); v.co = Vector((v.co.x * r * k[0] + x, v.co.y * r * k[2] + f, v.co.z * r * k[1] + up))
    return new_obj(bm, mat)
from mathutils import noise
RZ = lambda a: Matrix.Rotation(a, 4, 'Z'); RY = lambda a: Matrix.Rotation(a, 4, 'Y'); T = lambda x, up, f: Matrix.Translation(V3(x, up, f))

# ---------- bridge: wheel (middle at 0, upright), telegraph (foot at 0) ----------
def ring(r, prof, mat, seg=48): return lathe([(f, r + d) for f, d in prof], mat, seg=seg, axis='f')
p = 'wheel'; add(ring(.300, [(-.022, -.030), (-.026, -.022), (-.026, .022), (-.022, .030), (.022, .030), (.026, .022), (.026, -.022), (.022, -.030), (-.022, -.030)], 'teak', 56), p, 1.6)
add(ring(.300, [(-.0275, -.009), (-.0285, -.007), (-.0285, .007), (-.0275, .009), (-.0275, -.009)], 'brass', 56), p, 1.4)
spoke = turned([(.0, .012), (.055, .013), (.07, .020), (.085, .012), (.10, .018), (.15, .021), (.20, .015), (.22, .020), (.235, .012), (.262, .014), (.33, .014), (.345, .019), (.36, .013), (.38, .016), (.415, .021), (.445, .017), (.462, .006), (.465, 0)], 'teak', seg=12, axis='z')
add(spoke, p, 1.6, 35, [RY(i * pi / 4) for i in range(8)])
add(lathe([(-.058, 0), (-.058, .022), (-.050, .034), (-.040, .036), (-.034, .070), (-.020, .078), (.02, .078), (.05, .06), (.12, .04)], 'brass', seg=32, axis='f'), p, 1.6)
add(lathe([(-.004, 0), (-.004, .008), (.0, .009)], 'brass', seg=6, axis='f'), p, 1., 30, [RY((i + .5) * pi / 4) @ T(0, .30, -.028) for i in range(8)])
p = 'telegraph'; add(turn([(0, .12), (.015, .125), (.035, .115), (.05, .07), (.10, .048), (.30, .042), (.33, .055), (.35, .05)], 'brass', seg=28), p, 1.2)
add(move(lathe([(-.075, .0), (-.075, .150), (-.070, .165), (-.05, .176), (.05, .176), (.070, .165), (.075, .150), (.075, 0)], 'brass', seg=44, axis='f'), 0, 0, .50), p, 1.1)
add(move(box(0, .09, -.090, .024, .22, .014, 'brass', .004), 0, 0, .50, ry=0), p, 1.2); add(move(lathe([(-.10, 0), (-.10, .016), (-.085, .02), (-.075, .02)], 'brass', seg=16, axis='f'), 0, 0, .50), p, 1.2); add(lump(.024, 'teak', 0, .715, -.095, sub=2, rough=.02), p, 1.4)

# ---------- the Christmas dinner ----------
p = 'ham'; add(turn([(.0, .16), (.006, .17), (.010, .20), (.026, .245), (.032, .248), (.034, .243), (.016, .19), (.013, .0)], 'enamel', seg=44), p, 1.5)
def ham():
    n, m = 34, 44; Q = np.zeros((n, m, 3)); a = np.linspace(0, 1, n)[:, None]; th = np.arange(m)[None] / m * 2 * pi
    r = .112 * np.sin(np.clip(a * .93 + .07, 0, 1) * pi) ** .55 * (1 - .28 * a); r = r * (1 + .05 * np.sin(th * 2 + 1) + .035 * np.sin(th * 3 + a * 7))
    g1, g2 = (a * 9.5 + th * 1.6) % 1, (a * 9.5 - th * 1.6 + .5) % 1; cut_ = np.exp(-((np.minimum(g1, 1 - g1) / .09) ** 2)) + np.exp(-((np.minimum(g2, 1 - g2) / .09) ** 2)); top = np.clip(np.sin(th) * 1.8 + .6, 0, 1) * np.clip((a - .10) * 12, 0, 1) * np.clip((.90 - a) * 9, 0, 1); r = r - .0055 * np.clip(cut_, 0, 1) * top
    Q[..., 0] = -.165 + a * .33; Q[..., 1] = np.cos(th) * r * 1.06; Q[..., 2] = .108 + np.sin(th) * r * .92; return grid(Q, 'ham', np.linspace(0, .36, n), np.linspace(0, .7, m + 1), caps=True)
add(move(ham(), 0, 0, .012, rz=.35), p, 2.2, 70)
pts = []
for i in range(5):
    for j in range(5): a, th = (i + .5 + (j % 2) * .5) / 9.5 * 1.55 + .12, .35 + j * .62; r = .112 * math.sin(min(1, a * .93 + .07) * pi) ** .55 * (1 - .28 * a); (a < .85) and pts.append((-.165 + a * .33, .120 + math.sin(th) * r * .92, math.cos(th) * r * 1.06))
add(lathe([(-.004, .002), (.004, .003), (.008, .0055), (.012, .004), (.014, 0)], 'clove', seg=6, axis='y'), p, 1.5, 30, [RZ(.35) @ T(*q) @ Matrix.Rotation(-math.atan2(q[2], q[1] - .1), 4, 'X') for q in pts])
add(move(lathe([(-.02, 0), (-.02, .016), (.05, .013), (.058, .020), (.075, .018), (.08, 0)], 'bone', seg=12, axis='x'), .175, .064, .115, rz=.35), p, 1.6)
for i in range(9): a = i * .7 + .3; add(lump(.020, 'leafy' if i % 3 else 'berry', math.cos(a) * .19, .026, math.sin(a) * .18, (1.3, .35, .8) if i % 3 else (.45, .45, .45), .12, 1, i), p, 1.4)
p = 'plate'; add(turn([(.0, .062), (.004, .066), (.005, .085), (.016, .128), (.019, .130), (.020, .126), (.009, .084), (.007, 0)], 'enamel', seg=36), p, 1.6)
for i, (x, f, r) in enumerate(((-.040, .042, .021), (.004, .055, .023), (-.018, .018, .020))): add(lump(r, 'potato', x, .024, f, (1.2, .85, 1), .10, 2, i), p, 1.8)
add(lump(.036, 'cabbage', .052, .016, .020, (1.1, .42, 1), .34, 3, 5), p, 2.); [add(move(prism(rounded(rect(-.040, -.022, .040, .022, .02), 4), 0, .006, 'slice', 'y', bev=.002, bseg=1), -.02 + i * .02, -.045 + i * .008, .009 + i * .006, rz=.2 + i * .12), p, 1.8) for i in range(3)]
add(move(prism([(-.004, -.09), (.004, -.09), (.003, .02), (.010, .04), (.010, .075), (-.010, .075), (-.010, .04), (-.003, .02)], 0, .003, 'silver', 'y'), -.160, 0, .001), p, 1.4); add(move(prism([(-.005, -.09), (.005, -.09), (.005, 0), (.009, .01), (.008, .08), (.0, .10), (-.005, .06)], 0, .003, 'silver', 'y'), .160, 0, .001), p, 1.4)
p = 'mug'; add(turn([(.0, 0), (.0, .034), (.004, .040), (.085, .041), (.088, .043), (.091, .041), (.088, .038), (.066, .038), (.064, 0)], 'mugred', seg=24), p, 1.6); add(wire([(.038, .072, 0), (.066, .070, 0), (.070, .040, 0), (.060, .022, 0), (.038, .018, 0)], .0052, 'mugred', seg=8, res=4), p, 1.5, 0)
p = 'candles'; add(turn([(0, .10), (.012, .105), (.022, .09), (.028, .03), (.06, .018), (.075, .026), (.09, .016), (.14, .016)], 'brass', seg=28), p, 1.4); add(wire([(-.21, .16, 0), (-.19, .135, 0), (-.10, .125, 0), (0, .14, 0), (.10, .125, 0), (.19, .135, 0), (.21, .16, 0)], .0085, 'brass', seg=8, res=5), p, 1.4, 0)
for i, x in enumerate((-.21, -.07, .07, .21)):
    y = .16 if abs(x) > .1 else .132; add(turn([(y, .008), (y + .004, .030), (y + .012, .032), (y + .012, .014), (y + .034, .015), (y + .034, .012)], 'brass', x, seg=18), p, 1.4); h = (.15, .115, .135, .165)[i]; add(turn([(y + .02, .0112), (y + .02 + h, .0108), (y + .024 + h, .008), (y + .019 + h, 0)], 'wax', x, seg=14), p, 1.5); add(turn([(y + .015 + h, .0012), (y + .030 + h, .0010), (y + .031 + h, 0)], 'clove', x, seg=5), p, 1.)
p = 'pudding'; add(turn([(0, 0), (0, .06), (.012, .066), (.016, .058), (.05, .105), (.095, .135), (.102, .138), (.103, .131), (.080, .118), (.080, .117)], 'enamel', seg=36), p, 1.3)
def rice():
    n, m = 16, 40; Q = np.zeros((n, m, 3)); r = np.linspace(.003, .1175, n)[:, None]; th = np.arange(m)[None] / m * 2 * pi; Q[..., 0] = np.cos(th) * r; Q[..., 1] = np.sin(th) * r; Q[..., 2] = .080 + .016 * (1 - (r / .118) ** 2) + .0022 * np.sin(th * 7 + r * 90) * np.sin(r * 130) - .008 * np.exp(-(r / .024) ** 2); return grid(Q[::-1], 'rice', np.linspace(0, .12, n), np.linspace(0, .6, m + 1), caps=True)
add(rice(), p, 1.9, 0); add(move(box(0, 0, 0, .026, .013, .022, 'butter', .004), .003, 0, .096, rz=.5), p, 1.8); add(lump(.008, 'almond', .052, .092, -.036, (1.5, .5, .9), .05, 1), p, 1.5)
p = 'ginger'      # a gingerbread house with icing
W, D_, HH, RF = .13, .10, .13, .235
gable = prism([(-W, 0), (W, 0), (W, HH), (0, RF), (-W, HH)], -.006, .006, 'ginger', 'f', bev=.002, bseg=1)
for s in (-1, 1): add(move(gable if s < 0 else copy(gable), 0, s * D_, .008), p, 1.7)
for s in (-1, 1): add(move(box(0, HH / 2, 0, .012, HH, D_ * 2, 'ginger', .002), s * (W - .006), 0, .008), p, 1.6); L_ = math.hypot(W + .035, RF - HH + .03); add(put := move(box(0, 0, 0, L_, .012, D_ * 2 + .05, 'ginger', .003), s * (W + .025) / 2, 0, .008 + (HH + RF) / 2 + .002, ry=s * math.atan2(RF - HH, W)), p, 1.7)
add(prism(rounded(rect(-.21, -.17, .21, .17, .05), 4), 0, .008, 'ginger', 'y', bev=.002, bseg=1), p, 1.3); add(prism(rounded(rect(-.030, .0, .030, .085, .028), 5), -D_ - .013, -D_ - .005, 'ginger2', 'f', bev=.002, bseg=1), p, 1.5)
ic = lambda q, r=.0038, **k: add(wire(q, r, 'icing', seg=6, res=2, **k), p, 1.5, 0); F = -D_ - .008
for x in (-.078, .078): ic([(x - .02, .055, F), (x + .02, .055, F), (x + .02, .095, F), (x - .02, .095, F)], cyclic=True); ic([(x - .02, .075, F), (x + .02, .075, F)], .0028); ic([(x, .055, F), (x, .095, F)], .0028)
ic([(-.034, .008, F - .005), (-.034, .06, F - .005), (0, .098, F - .005), (.034, .06, F - .005), (.034, .008, F - .005)])
for s in (-1, 1):
    n = 30; q = [(s * (W + .036) * i / n, RF + .022 - (RF - HH + .032) * i / n + (.0 if i % 2 else -.016), -D_ - .030) for i in range(n + 1)]; ic(q, .0042); ic([(s * (W + .035), HH - .004 + (0 if i % 2 else -.014), -D_ - .026 + (2 * D_ + .052) * i / 24) for i in range(25)], .0042)
    for k in range(3): ic([(s * (W + .03) * (.22 + .28 * k) + s * .011 * math.sin(i * pi / 2), RF + .020 - (RF - HH + .032) * (.22 + .28 * k), -D_ - .01 + (2 * D_ + .02) * i / 16) for i in range(17)], .0032)
for i in range(11): x = -.10 + i * .02; add(lump(.0065, ('sweetr', 'sweetg', 'sweety')[i % 3], x, .008 + HH + .012 + (RF - HH - .03) * (1 - abs(x) / .11) * .62, F - .002, (1, 1, .6), .02, 1, i), p, 1.4)
add(lump(.05, 'icing', .15, .008, -.12, (1.2, .22, .9), .12, 2, 3), p, 1.2); add(lump(.06, 'icing', -.15, .008, .06, (1, .2, 1.4), .12, 2, 6), p, 1.2)
for x, f, h in ((.165, -.06, .12), (-.17, -.10, .09)): add(turn([(.004, .036 * h / .12), (.03, .030 * h / .12), (.032, .037 * h / .12), (.062, .022 * h / .12), (.064, .029 * h / .12), (h, 0)], 'marzipan', x, f, 0, 12), p, 1.5, 25)
p = 'bottle'; add(turn([(0, 0), (0, .035), (.006, .039), (.17, .039), (.20, .030), (.225, .016), (.28, .0145), (.284, .0175), (.296, .0175), (.298, .013), (.30, 0)], 'bottle', seg=26), p, 1.3); add(turn([(.045, .0394), (.045, .0398), (.135, .0398), (.135, .0394)], 'label', seg=26), p, 1.5)

# ---------- the toy workshop ----------
p = 'train'; B = lambda x, up, f, w, h, l, m, b=.004: add(box(x, up, f, w, h, l, m, b), p, 1.6)
B(0, .042, 0, .07, .018, .30, 'toygreen'); B(0, .108, .085, .078, .108, .085, 'toyred'); B(0, .168, .085, .098, .014, .115, 'toygreen'); add(move(lathe([(-.145, 0), (-.145, .030), (-.138, .034), (.04, .034), (.04, 0)], 'toyred', seg=26, axis='f'), 0, 0, .086), p, 1.6); add(turn([(.110, .011), (.150, .012), (.158, .021), (.176, .022), (.178, .016), (.17, 0)], 'toygreen', 0, -.105, 0, 16), p, 1.6); add(turn([(.112, .016), (.124, .017), (.136, .010), (.140, 0)], 'brass', 0, -.03, 0, 16), p, 1.4)
for f, r in ((-.105, .026), (-.040, .026), (.085, .038)):
    for s in (-1, 1): add(move(lathe([(-.008, 0), (-.008, r * .9), (-.006, r), (.006, r), (.008, r * .9), (.008, r * .55), (.004, r * .5), (.004, r * .25), (.013, r * .22), (.013, 0)] if s > 0 else [(-.013, 0), (-.013, r * .22), (-.004, r * .25), (-.004, r * .5), (-.008, r * .55), (-.008, r * .9), (-.006, r), (.006, r), (.008, r * .9), (.008, 0)], 'toyyellow', seg=20, axis='x'), s * .044, f, r + .002), p, 1.5)
B(0, .115, .129, .040, .040, .004, 'clove', .001); add(prism([(-.038, .012), (.038, .012), (.0, .045)], -.162, -.148, 'toyyellow', 'f', bev=.002, bseg=1), p, 1.4)
p = 'vise'; add(prism(rounded(rect(-.09, -.07, .09, .07, .03), 3), 0, .022, 'iron', 'y', bev=.004), p, 1.2); add(turn([(.02, .055), (.05, .040), (.075, .045)], 'iron', seg=16), p, 1.2); add(box(0, .118, .055, .15, .10, .055, 'iron', .010), p, 1.2); add(box(0, .118, -.055, .15, .10, .045, 'iron', .010), p, 1.2); add(box(0, .090, -.02, .055, .045, .22, 'iron', .006), p, 1.); add(move(lathe([(-.19, 0), (-.19, .016), (-.16, .018), (-.158, .011), (-.07, .011)], 'silver', seg=14, axis='f'), 0, 0, .100), p, 1.2); add(wire([(-.10, .055, -.175), (.10, .145, -.175)], .0065, 'silver', seg=8, res=1), p, 1.2); [add(lump(.011, 'silver', s * .10, .1 + s * .045, -.175, rough=.0, sub=2), p, 1.) for s in (-1, 1)]
p = 'glue'; add(turn([(0, 0), (0, .044), (.004, .046), (.088, .046), (.092, .049), (.095, .046), (.092, .043), (.074, .043), (.073, 0)], 'tin', seg=24), p, 1.4); add(turn([(.0, .0462), (.0, .0468), (.0, .0462)], 'tin', seg=6), p, .2) if 0 else None
for x, f, a, c in ((.012, .01, .25, 'toyred'), (-.018, .0, -.3, 'teak')): add(move(turned([(0, .008), (.05, .0085), (.06, .0045), (.17, .006), (.20, .003), (.201, 0)], c, seg=10, axis='z'), x, f, .04, ry=a), p, 1.3)

# ---------- shells wrapped as presents (0.98 m), three papers ----------
prof = [(0, 0), (0, .150), (.012, .158), (.035, .158), (.045, .148), (.50, .148), (.58, .146), (.68, .132), (.78, .106), (.87, .066), (.925, .030), (.945, .012)]
for k, pap in enumerate(('paper1', 'paper2', 'paper3')):
    p = 'shell' + 'ABC'[k]; add(turn([(0, 0), (0, .150), (.012, .160), (.036, .160), (.046, .150), (.085, .150)], 'brass', seg=20), p, .9)
    def body(a0=.075):
        n, m = 18, 26; hs = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, 9), [a0, .22, .40, .52, .62, .72, .80, .86, .895]); rs = np.interp(hs, [q[0] for q in prof], [q[1] for q in prof]) + .004; th = np.arange(m)[None] / m * 2 * pi; pl = np.clip((hs - .60) / .28, 0, 1)[:, None]; g = np.random.default_rng(k)
        r = rs[:, None] * (1 + pl * .075 * np.sin(th * 13 + k) + pl * .05 * np.sin(th * 7 + 2)) + .0022 * np.sin(th * 5 + hs[:, None] * 31 + k) * np.sin(hs[:, None] * 17); Q = np.stack([np.cos(th) * r, np.sin(th) * r, np.repeat(hs[:, None], m, 1)], -1); return grid(Q, pap, hs, np.linspace(0, .95, m + 1), caps=False)
    add(body(), p, 1., 0); fan = 18; Q = np.zeros((6, fan, 3)); th = np.arange(fan) / fan * 2 * pi
    for i, (h, r) in enumerate(((.892, .052), (.905, .040), (.925, .050), (.955, .078), (.975, .094), (.982, .100))): rr = r * (1 + (.28 if i > 1 else .05) * np.sin(th * 9 + i * .2)); Q[i] = np.stack([np.cos(th) * rr, np.sin(th) * rr, h + .012 * np.sin(th * 9) * (i > 2)], -1)
    ruff = grid(Q, pap, np.linspace(0, .12, 6), np.linspace(0, .5, fan + 1), caps=False); add(ruff, p, 1., 0); inner = copy(ruff); inner.data.flip_normals(); add(inner, p, .5, 0)
    add(ring_ := turn([(.898, .043), (.899, .049), (.911, .049), (.912, .043)], 'ribbon', seg=12), p, 1.); 
    for a in (0, pi / 2): q = [(math.cos(a) * r_ * s, h, math.sin(a) * r_ * s) for s, r_, h in [(1, np.interp(h, [q[0] for q in prof], [q[1] for q in prof]) + .0085, h) for h in [.08, .30, .50, .60, .68, .76, .82, .885]]]; q2 = [(-x, h, -f) for x, h, f in q]; [add(pipe([V3(*v) for v in l], .016, 'ribbon', seg=4, flat=.18, up=(math.cos(a) * s, math.sin(a) * s, 0), caps=False), p, .9, 0) for l, s in ((q, 1), (q2, -1))]
    for s in (-1, 1):
        loop = [V3(0, .905, -.050), V3(s * .045, .935, -.075), V3(s * .100, .930, -.085), V3(s * .118, .898, -.088), V3(s * .085, .872, -.090), V3(s * .035, .890, -.075), V3(0, .902, -.055)]; add(pipe(loop, .017, 'ribbon', seg=4, flat=.16, up=(0, -1, .2), caps=False), p, 1., 0); tail = [V3(s * .008, .897, -.060), V3(s * .030, .850, -.092), V3(s * .055, .79, -.130), V3(s * .050, .73, -.160)]; add(pipe(tail, .016, 'ribbon', seg=4, flat=.14, up=(0, -1, .2), caps=False), p, 1., 0)
    add(lump(.018, 'ribbon', 0, .903, -.062, (1.1, 1, .8), .1, 2, k), p, 1.)

# ---------- the snowman's things, handles for the gun console, glasses for the chart table ----------
p = 'cap'; add(turn([(0, .150), (.002, .158), (.052, .160), (.056, .152)], 'band', seg=36), p, 1.3); add(turn([(.050, .152), (.075, .185), (.095, .215), (.108, .218), (.118, .205), (.128, .10), (.130, 0)], 'wool', seg=36), p, 1.1)
def peak():
    n, m = 6, 22; Q = np.zeros((n, m, 3)); a = np.linspace(-1.05, 1.05, m); t = np.linspace(0, 1, n)[:, None]; r = .156 + t * .085 * np.cos(a * 1.35) ** .5; Q[..., 0] = np.sin(a) * r; Q[..., 1] = -np.cos(a) * r; Q[..., 2] = .010 - t * .035 * np.cos(a); return thick(grid(Q, 'patent', np.linspace(0, .09, n), np.linspace(0, .35, m), closed=False), .005)
add(peak(), p, 1.2, 50); add(wire([(math.sin(a) * .163, .016, -math.cos(a) * .163) for a in np.linspace(-1.1, 1.1, 14)], .0055, 'brass', seg=6, res=1), p, 1.2, 0); add(move(lathe([(-.008, 0), (-.008, .014), (-.003, .024), (0, .026)], 'brass', seg=10, axis='f'), 0, -.160, .034), p, 1.6)
p = 'spyglass'; add(lathe([(-.24, 0), (-.24, .026), (-.225, .030), (-.215, .024), (-.02, .024)], 'brass', seg=22, axis='f'), p, 1.2); add(lathe([(-.03, .027), (-.03, .031), (0, .031), (.19, .031), (.19, .027)], 'cordleather', seg=22, axis='f'), p, 1.2); add(lathe([(.18, .031), (.185, .035), (.205, .035), (.21, .031), (.35, .031), (.355, .037), (.385, .038), (.39, .034), (.375, .030), (.375, 0)], 'brass', seg=22, axis='f'), p, 1.2)
p = 'grip'; add(turn([(0, .045), (.012, .050), (.020, .046), (.030, .026), (.036, .028), (.050, .020)], 'iron', seg=20), p, 1.4); add(turn([(.045, .014), (.072, .017), (.09, .022), (.12, .0205), (.145, .024), (.170, .021), (.185, .013), (.188, 0)], 'rubber', seg=18), p, 1.6); add(box(0, .158, -.024, .012, .030, .014, 'trigger', .004), p, 1.6); add(turn([(.184, .010), (.192, .010), (.194, .006), (.194, 0)], 'trigger', seg=12), p, 1.6)
p = 'glasses'; [add(move(lathe([(-.075, 0), (-.075, .017), (-.066, .020), (-.050, .018), (-.048, .024), (.010, .026), (.030, .031), (.075, .033), (.078, .029), (.070, .027), (.070, 0)], 'cordleather', seg=20, axis='f'), s * .036, 0, .034), p, 1.4) for s in (-1, 1)]; add(box(0, .036, -.02, .030, .014, .05, 'iron', .004), p, 1.2)

# ---------- what it is made of ----------
no = dict(frost=0.)
def flatc(hexa, hexb, rough=.5, size=20., bump=.0008, seed_=1, wear=.0, under=0x2a1c12, gr=.5):
    """Something of one kind of stuff: two shades of it, darker in corners, worn or chipped on the edges if asked."""
    def f(s):
        n1, n2, n3 = s.noise(size, 6., .62, seed_), s.noise(size * 5, 5., .65, seed_ + 1), s.noise(size * 22, 3., .6, seed_ + 2); c = s.mix(s.col(hexa), s.col(hexb), s.ramp(n1, .32, .70)); c = s.mix(c, s.dark(c, .72), s.mul(s.ramp(n2, .5, .75), .4)); r = s.add(rough, s.mul(n2, .14)); h = s.add(s.mul(n1, .7), s.mul(n2, .35), s.mul(n3, .15))
        if wear: k = s.ramp(s.add(s.edge, s.mul(s.sub(n2, .5), .9), s.mul(s.sub(n3, .5), .5)), 1.02 - wear * .5, 1.08 - wear * .5); c = s.mix(c, under, k); r = s.lerp(r, .7, k); h = s.add(h, s.mul(k, -.8))
        return IS.weather(s, s.done(c, r, 0., s.bump(h, bump)), gr, 0.)
    return f
def enamel(tint, rim):
    """Tin plate under glass: a coloured rim, black where it was dropped."""
    def f(s): n1, n2 = s.noise(9., 5., .6, 1), s.noise(60., 5., .65, 2); c = s.mix(s.col(tint), s.dark(s.col(tint), .86), n1); c = s.mix(c, rim, s.ramp(s.add(s.edge, s.mul(s.sub(n1, .5), .05)), .42, .50)); k = s.ramp(s.add(s.mul(s.edge, .55), n2), 1.02, 1.05); c = s.mix(c, 0x16181c, k); return IS.weather(s, s.done(c, s.lerp(s.add(.10, s.mul(n1, .10)), .6, k), 0., s.bump(s.add(s.mul(n1, .5), s.mul(k, -1.)), .0007)), .35, 0.)
    return f
def ham_(s): n1, n2, n3 = s.noise(18., 6., .62, 1), s.noise(90., 5., .65, 2), s.noise(400., 3., .6, 3); c = s.mix(s.mix(s.col(0xa8501c), s.col(0x7c2c10), s.ramp(n1, .3, .7)), 0xd08a34, s.mul(s.ramp(s.add(n2, s.mul(s.edge, .3)), .55, .8), .7)); c = s.mix(c, 0x35100a, s.mul(s.ramp(s.corner, .10, .55), .9)); c = s.mix(c, 0xe0c070, s.mul(s.ramp(n3, .62, .72), .45)); return s.done(c, s.add(.20, s.mul(n2, .22)), 0., s.bump(s.add(n2, s.mul(n3, .4)), .0009))
def rice_(s): n1, n2 = s.noise(120., 4., .6, 1), s.cells(150.); c = s.mix(s.col(0xe9dfc6), s.col(0xcdbd98), s.ramp(n1, .4, .75)); cin = s.mul(s.ramp(s.noise(16., 4., .6, 5), .48, .62), s.ramp(s.noise(420., 3., .7, 6), .42, .6)); return s.done(s.mix(c, 0x7a3f18, s.mul(cin, .9)), s.v(.42), 0., s.bump(s.add(n2, s.mul(n1, .6)), .0016))
def local(s): return s.sub(s.op('MODULO', s.add(s.x, STEP / 2), STEP), STEP / 2)
def paper(ground, second, mark, kind):
    """Gift paper: printed, creased, a little rubbed. kind 0 dots, 1 slanting stripes, 2 checks."""
    def f(s):
        a = s.mul(s.op('DIVIDE', s.op('ARCTAN2', s.y, local(s)), 6.28318), 12.); u, v = s.add(a, 40.), s.mul(s.z, 12.9); fr = lambda q: s.op('FRACT', q); n1, n2, n3 = s.noise(7., 5., .6, 1), s.noise(38., 6., .68, 2), s.cells(17., warp=.6)
        if kind == 0: row = s.op('FLOOR', v); uu = s.sub(fr(s.add(u, s.mul(row, .5))), .5); vv = s.sub(fr(v), .5); q = s.op('SQRT', s.add(s.mul(uu, uu), s.mul(vv, vv))); an = s.op('ARCTAN2', vv, uu); star = s.add(.20, s.mul(s.op('COSINE', s.mul(an, 6.)), .085)); m = s.inv(s.ramp(s.sub(q, star), -.012, .012)); c = s.mix(ground, mark, m)
        elif kind == 1: q = fr(s.add(s.mul(u, .5), s.mul(v, .5))); m = s.mul(s.ramp(q, .0, .02), s.inv(s.ramp(q, .42, .44))); m2 = s.mul(s.ramp(q, .66, .68), s.inv(s.ramp(q, .74, .76))); c = s.mix(s.mix(s.col(ground), second, m), mark, m2)
        else: b1, b2 = s.inv(s.ramp(s.op('ABSOLUTE', s.sub(fr(u), .5)), .20, .22)), s.inv(s.ramp(s.op('ABSOLUTE', s.sub(fr(v), .5)), .20, .22)); c = s.mix(s.mix(s.col(ground), second, s.mul(b1, .55)), second, s.mul(b2, .55)); t1 = s.max(s.inv(s.ramp(s.op('ABSOLUTE', s.sub(fr(u), .5)), .03, .04)), s.inv(s.ramp(s.op('ABSOLUTE', s.sub(fr(v), .5)), .03, .04))); c = s.mix(c, mark, s.mul(t1, .8))
        crease = s.inv(s.ramp(n3, .0, .10)); c = s.mix(c, 0xd8d4c8, s.mul(crease, s.ramp(n2, .45, .7), .55)); c = s.mix(c, s.dark(c, .6), s.mul(s.ramp(s.corner, .15, .7), .7)); return IS.weather(s, s.done(c, s.add(.30, s.mul(n2, .18), s.mul(crease, .15)), 0., s.bump(s.add(s.mul(s.ramp(n3, 0., .5), .9), s.mul(n2, .3)), .0035)), .45, .18)
    return f
def ribbon(s): n = s.noise(24., 4., .6, 1); ln = s.noise(1., 3., .6, 3, s.P, (400., 400., 60.)); return IS.weather(s, s.done(s.mix(s.col(0xb01420), s.col(0x7e0a14), n), s.add(.26, s.mul(ln, .16)), 0., s.bump(ln, .0004)), .5, .12)
def label(s): a = s.mul(s.op('DIVIDE', s.op('ARCTAN2', s.y, local(s)), 6.28318), 6.); n = s.noise(60., 5., .6, 1); c = s.mix(s.col(0xe6dcc0), s.col(0xcbbb92), n); q = s.sub(s.op('FRACT', s.add(a, 20.)), .5); z = s.mul(s.sub(s.z, .092), 24.); r = s.op('SQRT', s.add(s.mul(q, q), s.mul(z, z))); c = s.mix(c, 0xa01820, s.inv(s.ramp(r, .27, .29))); c = s.mix(c, 0xe6dcc0, s.inv(s.ramp(r, .17, .18))); c = s.mix(c, 0x8a6a24, s.ramp(s.op('ABSOLUTE', z), .85, .88)); return s.done(c, s.v(.55), 0., s.bump(n, .0004))
def wool(s): w = s.photo('poly_wool_herringbone', tint=0x1d2a44, vary=.7, bump=1.2, scale=.35); n = s.noise(40., 5., .6, 1); return IS.weather(s, s.done(s.mix(w['color'], s.col(0x23355a), .35), s.add(.8, s.mul(n, .1)), 0., s.bump(n, .001, w['normal'], .8)), .4, .45)
SURF = dict(teak=lambda s: IS.wood(s, 0x7a4a26, .45, 0., oil=.6), brass=lambda s: IS.brass(s, .75, 0.), iron=lambda s: IS.iron(s, .28, False, 0.), silver=lambda s: IS.iron(s, .05, True, 0.), enamel=enamel(0xe8e4d8, 0x24407a), mugred=enamel(0xb4231c, 0x1c1d20), ham=ham_, rice=rice_,
  clove=flatc(0x2a160c, 0x120805, .7), bone=flatc(0xe6d8b8, 0xc2a878, .45), leafy=flatc(0x2f5a24, 0x4f7a30, .45, 60.), berry=flatc(0xb0141c, 0x7a0c14, .15), potato=flatc(0xe0bc62, 0xc79a40, .38, 60., .0014), cabbage=flatc(0x6a1a44, 0x3e0c2c, .30, 90., .003), slice=flatc(0xd98f86, 0xb9605c, .34, 50.), butter=flatc(0xf2d060, 0xe0b840, .22), almond=flatc(0xc99a5e, 0x9a6c38, .4),
  ginger=flatc(0x9a5a2a, 0x74401c, .72, 40., .0016), ginger2=flatc(0x6e3a18, 0x54290f, .7, 40., .0016), icing=flatc(0xf2f0ea, 0xdedbd4, .42, 50.), sweetr=flatc(0xc01820, 0x90101a, .12), sweetg=flatc(0x2a8a3c, 0x1c6a2c, .12), sweety=flatc(0xe8b428, 0xc88c18, .12), marzipan=flatc(0x3f8a44, 0x2c6a34, .5, 50.), wax=flatc(0xefe6d0, 0xd8c8a4, .34, 14.), bottle=flatc(0x1c3a20, 0x10240f, .08, 8.), label=label,
  toyred=flatc(0xa81c18, 0x8a1412, .28, 14., .0005, 1, .55, 0xb98a54), toygreen=flatc(0x1f5a38, 0x17452a, .28, 14., .0005, 2, .55, 0xb98a54), toyyellow=flatc(0xd6a02a, 0xb8841c, .30, 14., .0005, 3, .55, 0xb98a54), tin=flatc(0x9aa4a8, 0x6a7478, .35, 30.), rubber=flatc(0x1c1d1f, 0x2b2c2e, .6, 90., .0012), trigger=flatc(0xc01c14, 0x92120e, .25, 20., .0004, 1, .3, 0x8a8f92),
  paper1=paper(0x1c3560, 0x1c3560, 0xe4e0d2, 0), paper2=paper(0x1d5236, 0xd8d2bc, 0xb98a34, 1), paper3=paper(0xe2dac4, 0x2f6a45, 0xa8232a, 2), ribbon=ribbon, wool=wool, band=flatc(0x101418, 0x1c2228, .6, 120.), patent=flatc(0x0c0d0f, 0x17181b, .12, 20.), cordleather=lambda s: IS.leather(s, 0x3a1d10, 0.))
log('triangles before baking', sum(tris(q['o']) * (1 + len(q['copies'])) for q in st.items), 'parts', ' '.join(PLACE))
every = bake_set(st, SURF, SIZE, far=.25, near=.018, edge=.004, samples=(40, 20, 20)); root = empty('propsRoot'); parts = assemble_parts({'props': every}, root)
for o in parts: o.data.transform(Matrix.Translation((-PLACE[o.name.split('.')[0]], 0, 0))); log(o.name, tris(o), 'triangles')
export_glb(os.path.join(TMP, 'ship-props.glb'), [root, *parts]); log('done')
