# The warship's gun turret, a hero object: seen from 1 m. Built on the film's kit (intro_bake.py, intro_surfaces.py), which this file only reads.
#   bash tools/turn.sh bash blender/ship_gun.sh 2048        (add: draft = fast and noisy, shape = models only)
# Metres, X right, Y forward (the way the barrels point), Z up, middle of the turret on deck = 0. lib.py's order for points is (x, up, forward).
# Parts: base (stands still), house (turns), gun (tilts round PIVOT), tube (tilts and slides back when it fires). gun and tube are the right-hand ones; their origin in the file is PIVOT.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_bake; TMP = intro_bake.TMP = os.path.join(HERE, 'out', 'ship'); os.makedirs(TMP, exist_ok=True)
import intro_surfaces as IS
A = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(A.get('size', 2048))
bpy.ops.wm.read_factory_settings(use_empty=True); seed(24)
PX, PZ, PF = .75, 2.12, 1.0                                   # pivot of the right barrel: aside, up, forward
st = Set('ship-gun')
def add(o, part='house', mirror=True, w=1., sharp=40, copies=()): 
    for l in [l for l in o.data.uv_layers if l.name not in MAPS]: o.data.uv_layers.remove(l)      # pipes made from curves bring a layout of their own that covers the whole picture
    if 'g' not in o.data.uv_layers: dress(o)
    return st.add(o, part, mirror=mirror, w=w, sharp=sharp, copies=copies)
def V3(x, up, f): return Vector((x, f, up))
def frame(p, n, up=(0, 1, 0)):
    """Matrix: local x aside, local z up along the plate, local y out of the plate. p, n, up as (x, up, forward)."""
    n = V3(*n).normalized(); u = V3(*up); u = (u - n * u.dot(n)).normalized(); x = n.cross(u) * -1; x = u.cross(n) * -1 if x.length < .5 else x
    m = Matrix((x, n, u)).transposed().to_4x4()
    if m.determinant() < 0: m = Matrix((-x, n, u)).transposed().to_4x4()
    return Matrix.Translation(V3(*p)) @ m
def put_(o, M): o.data.transform(M); return o
def drop(o, test):
    """Takes away faces nobody can see. test(middle, normal)."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if test(f.calc_center_median(), f.normal)], context='FACES'); bm.to_mesh(o.data); bm.free(); return o

# ---------- the armoured house: a block cut by planes, so every plate is truly flat ----------
def shell():
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=6)
    def plane(p, n):
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=V3(*p), plane_no=V3(*n).normalized(), clear_outer=True)
        e = [g for g in r['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]; bmesh.ops.contextual_create(bm, geom=e)
    K = 1.50
    plane((0, .52, 0), (0, -1, 0)); plane((0, 2.76, 0), (0, 1, .05))
    plane((0, K, 1.98), (0, .90, 1.24)); plane((0, K, 1.98), (0, -.18, .98)); plane((0, K, -2.0), (0, .30, -1.24)); plane((0, K, -2.0), (0, -.18, -.98))
    for s in (1, -1):
        plane((s * 1.88, K, 0), (s * 1.24, .34, 0)); plane((s * 1.88, K, 0), (s * .98, -.16, 0))
        plane((s * 1.28, K, 1.98), (s * .98, .46, .62)); plane((s * 1.28, K, 1.98), (s * .98, -.18, .62)); plane((s * 1.16, K, -2.0), (s * .98, .36, -.74)); plane((s * 1.16, K, -2.0), (s * .98, -.20, -.74))
        plane((s * .7, 2.745, 0), (s * .05, 1, .02))
    return bm
bm = shell(); edges = [(e.verts[0].co.copy(), e.verts[1].co.copy()) for e in bm.edges]; house = new_obj(bm, 'armour')
for s in (1, -1): house = cut(house, box(s * PX, 2.16, 1.55, .66, 1.02, 1.60, 'armour'))            # the slots the barrels move in
house = bevel(house, .016, 2, 25)
half = cut(house, box(-3, 1.5, 0, 6, 6, 8, 'armour')); bm = bmesh.new(); bm.from_mesh(half.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(abs(v.co.x) < 1e-3 for v in f.verts)], context='FACES'); bm.to_mesh(half.data); bm.free()
drop(half, lambda c, n: n.z < -.9); add(half, sharp=11)
def in_slot(p): return abs(abs(p.x) - PX) < .36 and p.y > .3 and 1.6 < p.z < 2.75
for a, b in edges:                                             # weld beads where the plates meet
    if a.z < .6 and b.z < .6: continue
    if a.x < -1e-4 or b.x < -1e-4:
        if a.x <= 1e-4 and b.x <= 1e-4: continue
        t = a.x / (a.x - b.x) if a.x < 0 else b.x / (b.x - a.x); m = a.lerp(b, t) if a.x < 0 else b.lerp(a, t); a, b = (m, b) if a.x < 0 else (a, m)
    n = max(2, int((b - a).length / .11)); q = [a.lerp(b, i / n) for i in range(n + 1)]; run = []
    for p in q + [None]:
        if p is None or in_slot(p):
            if len(run) > 2: add(pipe(run, .017, 'weld', seg=4, uneven=.22, caps=False), sharp=0, w=.8)
            run = []
        else: run.append(p)

BOLT = lambda r=.020, h=.016, mat='bolt': drop(lathe([(0, r * 1.25), (h, r * .95), (h, 0)], mat, seg=6), lambda c, n: n.y < -.5)     # along +forward
def bolts(M, pts, r=.020, h=.016, part='house', mirror=True):
    o = BOLT(r, h); add(o, part, mirror, sharp=30, w=1., copies=[M @ Matrix.Translation(V3(x, u, 0)) @ Matrix.Rotation(R.random() * 6, 4, 'Y') for x, u in pts])
def plate(M, pts, th, mat='armour', bev=.008, w=1., part='house', mirror=True): return add(put_(drop(prism(pts, -.01, th, mat, 'f', bev=bev, bseg=1), lambda c, n: n.y < -.9), M), part, mirror, w=w, sharp=11)
def bar(M, x0, u0, x1, u1, th, mat='armour', bev=.008, **k): return plate(M, rect(x0, u0, x1, u1), th, mat, bev, **k)

# ---------- front: frames round the slots, a snowflake badge between them ----------
SL = frame((PX, K_ := 1.50, 1.98), (0, .90, 1.24)); L = 1.532
bar(SL, -.45, .12, -.33, 1.44, .045); bar(SL, .33, .12, .45, 1.44, .045); bar(SL, -.45, .04, .45, .135, .055)
bolts(SL @ Matrix.Translation((0, .045, 0)), [(s * .39, .24 + i * .185) for s in (-1, 1) for i in range(7)] + [(-.27 + i * .18, .088) for i in range(4)])
C0 = frame((0, K_, 1.98), (0, .90, 1.24)); flake = []
for k in range(6):
    M = C0 @ Matrix.Translation((0, 0, .86)) @ Matrix.Rotation(k * math.pi / 3, 4, 'Y')
    flake.append(put_(prism(rect(-.013, 0, .013, .20), 0, .022, 'white', 'f'), M))
    for s in (-1, 1): flake.append(put_(prism([(0, .09), (s * .062, .145), (s * .050, .162), (0, .118)], 0, .020, 'white', 'f'), M)); flake.append(put_(prism([(0, .145), (s * .036, .178), (s * .026, .192), (0, .168)], 0, .020, 'white', 'f'), M))
add(join(flake), mirror=False, sharp=25, w=1.2); plate(C0 @ Matrix.Translation((0, 0, .86)), ngon(12, .235, turn=.26), .010, 'badge', .004, mirror=False)
F0 = frame((0, 1.0, 1.888), (0, -.18, .98)); bar(F0, .06, -.36, 1.02, .34, .030); bolts(F0 @ Matrix.Translation((0, .030, 0)), [(x, u) for u in (-.30, .28) for x in (.13, .35, .57, .79, .96)])
for x in (.32, .78): add(put_(wire([(x - .09, .10, .0), (x - .09, .10, .07), (x + .09, .10, .07), (x + .09, .10, .0)], .012, 'bolt', seg=6, res=3), F0 @ Matrix.Translation((0, .03, -.15))), sharp=50)

# ---------- sides ----------
def side(f, u, low=False): return frame((1.88 - (u - 1.5) * (.274 if not low else -.163), u, f), (1.24, .34, 0) if not low else (.98, -.16, 0))
S0 = side(0, 1.02, True); bar(S0, -.86, -.40, .88, .36, .030); bolts(S0 @ Matrix.Translation((0, .030, 0)), [(-.80 + i * .204, u) for u in (-.34, .30) for i in range(9)])
S1 = side(0, 2.02); LV = S1 @ Matrix.Translation((.52, 0, -.02))                                              # louvre: frame and slats
for q in ((-.25, -.22, -.21, .22), (.21, -.22, .25, .22), (-.25, .18, .25, .22), (-.25, -.22, .25, -.18)): bar(LV, *q, .045, bev=.006)
for i in range(6): add(put_(box(0, -.145 + i * .058, .022, .42, .010, .055, 'armour'), LV @ Matrix.Rotation(.0, 4, 'X')), w=.7)
add(put_(prism(rect(-.21, -.18, .21, .18), .0, .004, 'dark', 'f'), LV), w=.4)
HA = S1 @ Matrix.Translation((-.36, 0, .02)); plate(HA, rounded(rect(-.27, -.30, .27, .30, .09), 4), .022, bev=.006); plate(HA, rounded(rect(-.235, -.265, .235, .265, .07), 4), .050, bev=.012)     # side hatch with a wheel
bolts(HA @ Matrix.Translation((0, .022, 0)), [(-.252, -.18), (-.252, .18), (.252, -.18), (.252, .18)], .012, .01)
def wheel(M, r=.115, out=.10):
    o = [lathe([(0, .022), (out, .022), (out, .030), (out + .02, .030), (out + .02, 0)], 'red', seg=10)]
    ring = [(math.cos(a) * r, math.sin(a) * r, out) for a in (i / 16 * 6.2832 for i in range(16))]; o.append(wire(ring, .013, 'red', seg=6, res=1, cyclic=True))
    for k in range(4): a = k * math.pi / 2 + .3; o.append(wire([(0, 0, out), (math.cos(a) * r, math.sin(a) * r, out)], .009, 'red', seg=6, res=1))
    q = join(o); return add(put_(q, M), sharp=50, w=1.2)
wheel(HA @ Matrix.Translation((0, .05, 0)))
for u in (-.17, .17): add(put_(lathe([(-.06, 0), (-.06, .022), (.06, .022), (.06, 0)], 'bolt', seg=8, axis='y'), HA @ Matrix.Translation((.285, .025, u))), w=.8); bar(HA, .14, u - .03, .285, u + .03, .058, 'armour', .004)
add(lathe([(1.56, 0), (1.56, .25), (1.74, .25), (1.76, .21), (1.98, .19), (2.0, .21), (2.06, .21), (2.08, .18), (2.08, 0)], 'armour', x=0, seg=24, axis='x') and move(bpy.context.collection.objects[-1], 0, -1.02, 2.12), w=1.1)      # rangefinder ear
add(move(lathe([(0, 0), (0, .085), (.10, .085), (.12, .070), (.10, .062), (.03, .062), (.03, 0)], 'brass', x=0, seg=16), 1.90, -.86, 2.12), w=1.4); add(move(lathe([(.032, .062), (.040, 0)], 'lens', seg=12), 1.90, -.86, 2.12), w=1.2)
for i in range(4): add(put_(wire([(-.15, 0, 0), (-.15, 0, .085), (.15, 0, .085), (.15, 0, 0)], .013, 'bolt', seg=6, res=3), frame((1.54 + .0, .74 + i * .30, -1.52) if i < 3 else (1.44, 1.72, -1.46), (.98, -.10 if i < 3 else .36, -.74)) @ Matrix.Translation((0, -.02, 0))), sharp=50)         # rungs at the back corner
cable = [(1.70, 2.06, -.80), (1.76, 2.02, -.60), (1.79, 1.86, -.52), (1.83, 1.70, -.50), (1.90, 1.50, -.50), (1.895, 1.42, -.50)]; add(wire([(x + .02, u, f) for x, u, f in cable], .016, 'rubber', seg=6, res=4), sharp=0)

# ---------- back: a low door, two steps, lamps' box ----------
B0 = frame((0, 1.0, -1.908), (0, -.18, -.98)); plate(B0, rounded(rect(-.36, -.42, .36, .42, .12), 4), .020, bev=.006, mirror=False); plate(B0, rounded(rect(-.31, -.37, .31, .37, .09), 4), .055, bev=.012, mirror=False); q = wheel(B0 @ Matrix.Translation((0, .055, .02)), .13); st.items[-1]['mirror'] = False
for u in (-.24, .24): bar(B0, .22, u - .035, .43, u + .035, .064, bev=.005, mirror=False); add(put_(lathe([(-.07, 0), (-.07, .024), (.07, .024), (.07, 0)], 'bolt', seg=8, axis='y'), B0 @ Matrix.Translation((.42, .03, u))), mirror=False, w=.8)
B1 = frame((0, 2.0, -1.88), (0, .30, -1.24)); bar(B1, .12, -.32, .86, .30, .028); bolts(B1 @ Matrix.Translation((0, .028, 0)), [(x, u) for u in (-.27, .25) for x in (.18, .40, .60, .80)])

# ---------- roof ----------
def roof(x, f): return 2.76 - .05 * abs(x) * .9 - .05 * f * .5
add(hull([(s * a, u, f) for s in (-1, 1) for a, u, f in ((.34, 2.72, .72), (.34, 2.72, -.02), (.29, 2.99, .56), (.29, 3.0, .04))], 'armour', .018, 2), mirror=False)                                                # sighting hood
HD = frame((0, 2.875, .652), (0, .16, .27)); plate(HD, rect(-.235, -.05, .235, .045), .012, 'lens', .003, mirror=False, w=1.2)
for q in ((-.26, -.075, .26, -.05), (-.26, .045, .26, .07), (-.26, -.05, -.235, .045), (.235, -.05, .26, .045)): bar(HD, *q, .026, bev=.004, mirror=False)
h = roof(.86, -.82); add(move(lathe([(-.05, 0), (-.05, .33), (.035, .33), (.045, .31), (.045, .285), (.075, .285), (.10, .25), (.125, .12), (.13, 0)], 'armour', seg=26, axis='y'), .86, -.82, h)); add(wire([(.86 - .10, h + .115, -.72), (.86 - .10, h + .175, -.72), (.86 + .10, h + .175, -.72), (.86 + .10, h + .115, -.72)], .012, 'bolt', seg=6, res=3), sharp=50); add(move(box(0, 0, 0, .16, .06, .10, 'armour', .01), .86, -1.12, h + .05))
bolts(Matrix.Translation(V3(.86, h + .035, -.82)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), [(math.cos(a) * .31, math.sin(a) * .31) for a in (i * .7854 for i in range(8))], .012, .012)
h = roof(.42, -1.30); add(move(lathe([(-.05, 0), (-.05, .10), (.12, .10), (.12, .17), (.15, .175), (.20, .15), (.235, .08), (.24, 0)], 'armour', seg=18, axis='y'), .42, -1.30, h))              # mushroom vent
for x, f in ((1.38, .34), (1.36, -1.18)):
    h = roof(x, f) - .01; add(wire([(x, h, f - .07), (x, h + .09, f - .05), (x, h + .09, f + .05), (x, h, f + .07)], .020, 'bolt', seg=8, res=3), sharp=50); add(move(lathe([(0, 0), (0, .10), (.018, .10), (.018, 0)], 'armour', seg=12, axis='y'), x, f, h))
rail = [(1.40, 2.68, .10), (1.40, 2.90, .06), (1.40, 2.90, -.95), (1.40, 2.68, -.99)]; add(wire(rail, .015, 'bolt', seg=6, res=4), sharp=50); add(wire([(1.40, 2.68, -.44), (1.40, 2.90, -.44)], .013, 'bolt', seg=6, res=1), sharp=50)
for f in (.12, -.62): add(pipe([V3(x, roof(x, f) + .004, f) for x in np.linspace(0, 1.36, 12)], .015, 'weld', seg=4, uneven=.22, caps=False), sharp=0, w=.8)

# ---------- the part that tilts: drum, collar, canvas boot, recoil cylinder ----------
g = lambda o, **k: add(o, 'gun', False, **k); t = lambda o, **k: add(o, 'tube', False, **k)
front = lambda c, n: c.y < PF - .20 or c.z < PZ - .50; g(drop(move(lathe([(-.31, .30), (-.31, .50), (-.295, .53), (.295, .53), (.31, .50), (.31, .30)], 'armour', seg=44, axis='x'), PX, PF, PZ), lambda c, n: front(c, n) or abs(n.x) > .9))
for s in (-1, 1): g(drop(move(lathe([(s * .20 - .02, .52), (s * .20 - .02, .545), (s * .20 + .02, .545), (s * .20 + .02, .52)], 'armour', seg=44, axis='x'), PX, PF, PZ), lambda c, n: front(c, n) or abs(n.x) > .9 and False), w=.8)
G = lambda pr, mat, seg=28, **k: lathe([(PF + a, r) for a, r in pr], mat, x=PX, y=PZ, seg=seg, **k)
g(G([(.44, .0), (.44, .285), (.60, .285), (.615, .27), (.615, .235), (.72, .235), (.72, 0)], 'armour', 32), w=1.1); bolts(Matrix.Translation(V3(PX, PZ, PF + .615)), [(math.cos(a) * .262, math.sin(a) * .262) for a in (i / 12 * 6.2832 for i in range(12))], .014, .014, 'gun', False)
def boot():
    na, nt = 19, 28; P_ = np.zeros((na, nt, 3)); a = np.linspace(0, 1, na)[:, None]; th = np.arange(nt)[None] / nt * 6.2832
    r = .262 - .055 * a + .030 * np.abs(np.sin(a * math.pi * 4.5 + .35 * np.sin(th * 2 + 1))) ** 1.4 * np.sin(np.clip(a * math.pi, 0, math.pi)) ** .5 + .010 * np.sin(th * 5 + a * 6) * np.sin(a * math.pi) + .007 * np.sin(th * 11 - a * 9) * np.sin(a * math.pi)
    r = r - .012 * np.exp(-((a - .04) / .03) ** 2) - .014 * np.exp(-((a - .95) / .03) ** 2); sag = -.018 * np.sin(a * math.pi) * (1 - np.sin(th)) * .5
    P_[..., 0] = PX + np.cos(th) * r; P_[..., 1] = PF + .66 + a * .60; P_[..., 2] = PZ + np.sin(th) * r + sag; S_ = np.linspace(0, .75, na); return grid(P_[:, ::-1], 'canvas', S_, np.linspace(0, 1.5, nt + 1), caps=False)
g(boot(), sharp=0, w=1.25)
for a, r in ((.684, .262), (1.23, .204)): g(G([(a - .016, r), (a - .016, r + .010), (a + .016, r + .010), (a + .016, r)], 'strap', 32)); g(move(box(0, 0, 0, .05, .03, .045, 'brass', .006), PX + .0, PF + a, PZ - r - .012))
g(move(lathe([(.50, 0), (.50, .062), (.52, .070), (1.02, .070), (1.04, .055), (1.04, 0)], 'armour', seg=16), PX - .17, PF - .02, PZ + .215)); g(move(lathe([(.50, 0), (.50, .062), (.52, .070), (1.02, .070), (1.04, .055), (1.04, 0)], 'armour', seg=16), PX + .17, PF - .02, PZ + .215))

# ---------- the barrel ----------
t(G([(.55, .0), (.55, .163), (1.80, .163)], 'slide', 32), w=1.2)
t(G([(1.62, .163), (1.62, .196), (1.66, .204), (1.92, .204), (1.96, .196), (1.98, .160), (2.02, .154), (2.98, .140), (2.985, .148), (3.02, .148), (3.025, .139)], 'barrel', 36), w=1.35)
t(G([(3.025, .1385), (3.40, .1325), (3.78, .1265), (4.14, .121)], 'candy', 36), w=1.5)
t(G([(4.14, .121), (4.145, .134), (4.18, .134), (4.185, .124), (4.20, .128), (4.26, .158), (4.30, .168), (4.42, .168), (4.47, .160), (4.50, .142)], 'barrel', 36), w=1.5)
t(G([(4.50, .142), (4.505, .118), (4.50, .088), (4.47, .080)], 'steel', 36), w=1.6); t(G([(4.47, .080), (3.95, .076), (3.95, .0)], 'bore', 24), w=.8)
for a, r in ((1.70, .205), (1.88, .205)): bolts(Matrix.Translation(V3(PX, PZ, PF + a)), [], .01) if 0 else None

# ---------- the ring it turns on ----------
ring_ = lambda o: drop(o, lambda c, n: math.hypot(c.x, c.y) < 1.95 or n.z < -.9 or (c.x * n.x + c.y * n.y) < -.5)
add(ring_(lathe([(0, 2.02), (0, 2.37), (.05, 2.37), (.065, 2.355), (.065, 2.27), (.09, 2.24), (.33, 2.20), (.355, 2.25), (.42, 2.25), (.435, 2.235), (.435, 2.0)], 'armour', seg=60, axis='y')), 'base', False, w=.8)
tooth = prism([(-.045, -.03), (.045, -.03), (.026, .055), (-.026, .055)], .43, .505, 'gear', 'y'); drop(tooth, lambda c, n: n.z < -.9); add(tooth, 'base', False, w=1., copies=[Matrix.Rotation(i / 80 * 6.2832, 4, 'Z') @ Matrix.Translation((0, 2.10, 0)) for i in range(80)])
add(drop(lathe([(.43, 2.08), (.50, 2.08), (.50, 1.72)], 'gear', seg=60, axis='y'), lambda c, n: math.hypot(c.x, c.y) < 1.7 or n.z < -.9), 'base', False, w=.45)
nut = BOLT(.026, .030); add(nut, 'base', False, sharp=30, copies=[Matrix.Rotation(i / 40 * 6.2832, 4, 'Z') @ Matrix.Translation((0, 2.312, .062)) @ Matrix.Rotation(math.pi / 2, 4, 'X') for i in range(40)])
rib = prism([(2.19, .33), (2.34, .07), (2.19, .07)], -.012, .012, 'armour', 'x'); drop(rib, lambda c, n: n.z < -.9); add(rib, 'base', False, w=.7, copies=[Matrix.Rotation((i + .5) / 20 * 6.2832, 4, 'Z') for i in range(20)])

# ---------- what it is made of ----------
def painted(tint=0x788892, wear=.5, second=None, rough_=.36, frost=.16):
    """Grey ship's paint in many coats over red lead over steel. Bare on the edges, rust that runs down from bolts and seams."""
    def f(s):
        a = s.photo('green_metal_rust', tint=tint, vary=.42, bump=.55, scale=.7); b = IS.iron(s, .75, False, 0.); n1, n2, n3, n4 = s.noise(1.3, 5., .62, 1), s.noise(8., 6., .68, 2), s.noise(46., 5., .65, 3), s.noise(210., 3., .6, 4)
        base = s.mix(s.mix(s.col(tint), a['color'], .45), s.dark(s.col(tint), .80), s.ramp(n1, .35, .70)); base = s.mix(base, s.mix(base, 0xb9c4cc, .35), s.mul(s.ramp(s.add(s.mul(s.up, .5), s.mul(s.sub(n2, .5), 1.2)), .35, .7), .5))      # bleached by salt and sun where it faces up
        F = s.add(s.mul(s.edge, .95), s.mul(s.sub(n2, .5), .80), s.mul(s.sub(n3, .5), .85), s.mul(s.sub(n1, .5), .28), wear * .4 - .2); lead, bare = s.ramp(F, .40, .43), s.ramp(F, .50, .55); c = s.mix(base, s.mix(s.col(0x7a3220), s.col(0x53241a), n3), lead); c = s.mix(c, b['color'], bare)
        run = s.mul(s.ramp(s.noise(1., 5., .62, 7, s.P, (13., 13., .55)), .57, .74), s.ramp(s.noise(1.7, 3., .5, 8), .40, .62), s.inv(s.ramp(s.up, .3, .8))); c = s.mix(c, 0x5e2c14, s.mul(run, .80)); foot = s.mul(s.ramp(s.add(s.corner, s.mul(s.sub(n3, .5), .7)), .30, .70), .75); c = s.mix(c, s.mix(s.col(0x4a2413), s.col(0x241710), n2), foot)
        sc = s.mul(s.ramp(s.noise(1., 4., .6, 12, s.P, (6., 6., 160.)), .70, .73), s.ramp(n1, .45, .6)); c = s.mix(c, 0xa9b4bb, s.mul(sc, .45))
        if second: c = second(s, c, n2, n3, lead)
        rough = s.lerp(s.lerp(s.add(rough_, s.mul(n2, .16), s.mul(n4, .08), s.mul(run, .2), s.mul(foot, .3)), .62, lead), s.lerp(s.max(b['rough'], .45), .36, s.edge), bare); h = s.add(s.mul(lead, -.45), s.mul(bare, -.55), s.mul(n4, .05), s.mul(s.noise(5., 3., .5, 14), .9), s.mul(sc, -.2))
        return IS.weather(s, s.done(c, rough, s.mul(b['metal'], bare), s.bump(h, .0022, a['normal'], .9)), .75, frost)
    return f
def candy(s, c, n2, n3, lead):
    """Red and white wound round the barrel, painted by hand by somebody on watch."""
    ang = s.op('DIVIDE', s.op('ARCTAN2', s.sub(s.z, PZ), s.sub(s.x, PX)), 6.28318); u = s.op('FRACT', s.add(s.mul(s.y, 2.7), ang, s.mul(s.sub(n2, .5), .05), 8.)); band = s.mul(s.ramp(u, .0, .02), s.inv(s.ramp(u, .50, .52))); return s.mix(s.mix(s.mix(s.col(0xd9d6cc), s.col(0xb7b3a6), n2), s.mix(s.col(0xa51018), s.col(0x7c0b12), n2), band), c, lead)
def slide(s): st_ = s.photo('metal_plate_02', tint=0x9aa1a6, vary=.6, bump=.3); n = s.noise(12., 5., .6, 1); ln = s.noise(1., 4., .6, 5, s.P, (5., 260., 5.)); return IS.weather(s, s.done(s.mix(s.mix(s.col(0xaab0b4), st_['color'], .4), 0x3a3128, s.mul(s.ramp(n, .52, .7), .6)), s.add(.18, s.mul(ln, .2), s.mul(n, .14)), .95, s.bump(ln, .0004)), .4, .05)
def canvas(s):
    """Tarred sailcloth: weave, creases, a lighter wear on the folds."""
    w = s.photo('poly_wool_herringbone', tint=0x5a5648, vary=.8, bump=1.2, scale=.5); n1, n2, n3 = s.noise(5., 5., .6, 1), s.noise(30., 6., .65, 2), s.noise(260., 3., .7, 3); c = s.mix(w['color'], s.col(0x4d4a3e), .45); c = s.mix(c, 0x8f8a76, s.mul(s.ramp(s.add(s.mul(s.edge, .7), s.mul(s.sub(n2, .5), .9), s.mul(s.sub(n1, .5), .5)), .25, .7), .6)); c = s.mix(c, s.dark(c, .4), s.ramp(s.add(s.corner, s.mul(s.sub(n2, .5), .5)), .2, .8)); c = s.mix(c, 0x1c1a16, s.mul(s.ramp(n1, .58, .72), .5))
    return IS.weather(s, s.done(c, s.add(.78, s.mul(n2, .15)), 0., s.bump(s.add(s.mul(n2, .8), s.mul(n3, .4)), .0022, w['normal'], .9)), .6, .42)
def lens(s): n = s.noise(20., 4., .6, 1); return IS.weather(s, s.done(s.mix(s.col(0x0c1a22), s.col(0x27414c), n), s.add(.06, s.mul(n, .1)), .3), .3, .35)
SURF = dict(armour=painted(), barrel=painted(0x6d7d88, .30, rough_=.30), candy=painted(0x6d7d88, .30, candy, .28, .10), badge=painted(0x26405e, .45), white=painted(0xd2d6d6, .35, rough_=.32, frost=.05), bolt=painted(0x6b7a84, .80), red=painted(0x9b1a16, .55, rough_=.30), weld=painted(0x788892, .25),
  gear=lambda s: IS.iron(s, .45, False, .15), steel=lambda s: IS.iron(s, .1, True, .05), bore=lambda s: s.done(s.col(0x050506), s.v(.7), 0.), dark=lambda s: s.done(s.col(0x0a0b0c), s.v(.8), 0.), rubber=lambda s: IS.weather(s, s.done(s.mix(s.col(0x17181a), s.col(0x2c2d2e), s.noise(30., 5., .6, 1)), s.v(.62)), .5, .25),
  brass=lambda s: IS.brass(s, .55, .10), strap=lambda s: IS.leather(s, 0x3a2a1c, .1), slide=slide, canvas=canvas, lens=lens)
log('triangles before baking', sum(tris(q['o']) * (1 + len(q['copies'])) * (2 if q['mirror'] else 1) for q in st.items))
every = bake_set(st, SURF, SIZE, far=.55, near=.045, edge=.009, samples=(40, 20, 20)); root = empty('gunRoot'); parts = assemble_parts({'gun': every}, root)
for o in parts:
    if o.name.split('.')[0] in ('gun', 'tube'): o.data.transform(Matrix.Translation(-V3(PX, PZ, PF)))
for o in [q for q in parts if q.name.split('.')[0] != 'base']:                  # light ones for the turret that is far away
    q = o.copy(); q.data = o.data.copy(); q.name = o.name.split('.')[0] + 'Far'; bpy.context.collection.objects.link(q); q.parent = root; mod(q, 'DECIMATE', ratio=.24); parts.append(q); log(q.name, tris(q), 'triangles')
export_glb(os.path.join(TMP, 'ship-gun.glb'), [root, *parts]); log('done')
