# KRAMPUS .44 revolver: blued steel with gold wire, a grip and a hammer spur of reindeer horn.   blender -b --factory-startup -P blender/gun_revolver.py -- count travel | bake size=1024
# The cylinder hangs on a crane and swings out to the left about (PX, PY). view.js moves crane, cylinder, rod, loader, rounds and cases together by that hinge.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY, CY, RC, CR, SY = 42, 28.6, 13.4, 22.2, 66      # bore, axis of the cylinder, circle of the chambers, radius of the cylinder, sight line
PX, PY, OPEN = -4, 3, 102                          # hinge of the crane, how far it swings in degrees
F0, F1 = 17, 61                                    # the cylinder, back to front
K, C = 'blued', 'nickel'
for n, h, r, m in (('horn', 0xb39b78, .45, 0), ('nickel', 0x8d8a86, .26, 1), ('jewel', 0xb0101c, .08, 0), ('glowRed', 0xff3020, .4, 0)): look(n, h, r, m)
AWAY = {'cylinder': 300, 'crane': 420, 'rod': 520, 'loader': 700, 'round': 800, 'case': 880}      # painted apart from the gun, so nothing shades them that is not there when you see them
def away(n, objs): return [move(o, 0, AWAY[n]) for o in objs]
def ring6(i, r=RC): a = math.radians(i * 60); return math.sin(a) * r, CY + math.cos(a) * r
def oct_(a, f): return [(x, f, y) for x, y in ngon(8, a / math.cos(math.pi / 8), 0, BY, math.pi / 8)]
def wide(f): return 12.0 - (f - 70) / 128 * 1.7    # half the width of the barrel over its flats

def arm(grow=0):
    p = [(PX + math.cos(a) * (6.6 + grow), PY + math.sin(a) * (6.6 + grow)) for a in (i / 20 * 2 * math.pi for i in range(20))] + [(math.cos(a) * (8 + grow), CY + math.sin(a) * (8 + grow)) for a in (i / 20 * 2 * math.pi for i in range(20))]
    return p

def about(o, deg):
    """Turned about the hinge of the crane: where that part passes when it swings out."""
    o.data.transform(Matrix.Translation((PX, 0, PY)) @ Matrix.Rotation(-math.radians(deg), 4, 'Y') @ Matrix.Translation((-PX, 0, -PY))); return o
def frame():
    side = [(-5, 57.8, 3), (70, 57.8, .8), (70, 15), (84, 13, 5), (87, 0, 6), (70, -4.6, 6), (8, -7.5), (-20, -8), (-36, 2, 14), (-47, 18, 9), (-42, 27.5, 5), (-31, 31, 6), (-22, 42, 10), (-13, 52, 6)]
    o = isect(slab(side, 60, K, seg=5), prism(sym([(5.6, -12, 2), (8.8, -3, 4), (8.8, 50, 3), (6.6, 58, 2)]), -60, 100, K, 'f', seg=4)); o = bevel(o, .8, 2, 32)
    o = cut(o, *[hull([(s * a, y, f) for y in (-1, 70) for a, f in ((7.3, 17), (7.3, 100), (14, 100), (14, 13))], K) for s in (-1, 1)])
    # the shield that covers the rounds from behind: a low dome on both sides, hollowed out on the left so rounds can go in
    dome = lathe([(-14, 0), (-14, 7), (-9, 12), (-3, 16.6), (4, 20), (10, 21.8), (15.6, 22.2), (15.6, 0)], K, 0, CY, 44); dome = cut(dome, rod(-29.9, 1.6, -30, 20, 24, K, 40), box(0, 60, 0, 60, 18.6, 60, K)); dome = bevel(dome, .5, 1, 50)
    o = union(o, dome)
    o = cut(o, prism(rounded(rect(15.6, 5.6, 61.8, 51.6, 2.4), 3), -40, 40, K), *[about(hull([(x, y, f) for x, y in arm(.35) for f in (61.4, 70.4)], K), a) for a in range(0, 105, 17)], *[about(rod(0, CY, 16.2, 61.9, CR + .8, K, 60), a) for a in range(17, 105, 17)], rod(PX, PY, 69, 85, 4.4, K, 18), box(0, 40, -16, 9.0, 72, 40.4, K), box(0, 54, -17.5, 12.6, 28, 26.6, K), box(0, -6, 33, 9.4, 25, 21, K))
    # flats and lines: a panel behind the shield, a cut under the window
    for s in (-1, 1): o = cut(o, slab(slot(20, 58, 1.2, 1.5, 3), 1.0, K, s * 7.6), slab([(-38, 10.4, 1), (-13, 10.4, 1), (-13, 11.4, .4), (-38, 11.4, .4)], .9, K, s * 9))
    strap = box(0, 57.8, 38, 8.6, .9, 52, K); o = cut(o, *[box(x, 57.8, 44, .8, 1.0, 40, K) for x in (-4.4, -2.2, 0, 2.2, 4.4)]); drop(strap)
    guard = slab([(6, -5), (7.4, -24, 9), (15, -32.4, 9), (46, -33.4, 13), (61, -22, 11), (64, -3), (59.4, -3), (56.6, -20.6, 8), (45, -29, 10), (18, -28, 6), (12, -21.6, 6), (11, -5)], 10.4, K, seg=6, bev=1.7); guard = cut(guard, *[slab(rect(f, -40, f + 1, -32.2), 30, K) for f in (30, 33, 36, 39)])
    return [o, guard]

def barrel():
    P = [(f, wide(f)) for f in (69.8, 74, 186, 197, 198.4)]; P[-1] = (198.4, wide(198) - 1.2)
    b = loft([oct_(a, f) for f, a in P], K); b = bevel(b, .7, 2, 30)
    lug = isect(prism(sym([(4.6, 16.4, 3), (7.6, 21, 4), (7.9, 40)]), 69.8, 128, K, 'f', seg=4), slab([(60, 14), (118, 16.2, 6), (127.6, 24, 9), (128, 44), (60, 44)], 40, K, seg=6)); lug = bevel(lug, .6, 1, 34)
    b = union(b, lug); rib = isect(prism(sym([(4.2, 51, 0), (3.7, 57.2, .6)]), 69.7, 196, K, 'f', seg=2), slab([(60, 50), (200, 50), (196, 57.2, 2), (60, 57.2)], 20, K)); b = union(b, rib)
    b = cut(b, rod(0, BY, 120, 210, 5.6, 'dark', 28), lathe([(196.4, 0), (196.4, 5.8), (199, 8.4), (199, 0)], 'steel', 0, BY, 28), rod(0, CY, 60, 113, 4.6, 'dark', 20), prism(rounded(rect(-30, CY - 4.6, 0, CY + 5.6, .6), 2), 60, 113, K, 'f'))
    b = cut(b, *[box(0, 57.2, 78 + i * 3.1, 5.0, .7, .9, K) for i in range(30)], *[slab(slot(80, 180, BY, 1.2, 3), .8, K, s * 12.1) for s in (1,)])
    out = [b, lathe([(108, 0), (108, 2.0), (113.4, 2.0), (113.4, 0)], 'steel', 0, CY, 12)]
    # gold wire laid in at both ends
    for f0, w in ((76, 1.5), (79, .7), (188.5, 2.2), (185.8, .7)):
        q = loft([oct_(wide(f) + e, f) for f, e in ((f0, -1), (f0, .22), (f0 + .25, .42), (f0 + w - .25, .42), (f0 + w, .22), (f0 + w, -1), (f0, -1))], 'gold', cap=False)
        out.append(cut(q, box(-3.6, CY, 78, 16.4, 9.4, 12, 'gold')) if f0 < 90 else q)
    return out

def sights():
    base = slab([(-7, 57.6), (24, 57.6), (24, 58.6, .8), (6, 61.2, 2), (-7, 61.2, .6)], 9.6, 'sight', bev=.4, bseg=1); base = cut(base, box(0, 59.8, 15.5, 3.4, 4, 1.0, 'sight'), rod(0, 0, 0, 1, .1, 'sight', 4))
    p = sym([(7.8, 58.4, .6), (7.8, 63.4, 1.6), (6.6, 66, .8)]); prof = p[:3] + [(2.25, 66), (2.25, 61.3), (-2.25, 61.3), (-2.25, 66)] + p[3:]
    blade = prism(prof, -7, -2.6, 'sight', 'f', seg=2, bev=.3, bseg=1)
    line = [prism([(s * 2.75, 65.2), (s * 3.65, 65.2), (s * 3.65, 60.4), (s * 2.75, 60.4)], -7.25, -6.9, 'cream', 'f') for s in (-1, 1)] + [prism(rect(-3.65, 59.9, 3.65, 60.8), -7.25, -6.9, 'cream', 'f')]      # a pale line round the notch
    foot = slab([(168, 56.8), (195.6, 56.8), (194.6, 59, 1), (170, 59, 1)], 6.4, 'sight', bev=.5, bseg=1); post = slab([(172, 58.4), (194.6, 58.4), (193, 66, .5), (188.6, 66, .4), (175, 59.4, 2)], 3.5, 'sight', bev=.25, bseg=1)
    red = slab([(178.4, 60.75), (187.4, 65.15), (187.0, 65.95), (178.0, 61.55)], 2.9, 'glowRed', bev=.2, bseg=1)
    return [base, blade, foot, post, red, screw(0, 58.9, 18.6, 1.9, 'steel', 1, .8, 'y', 'slot')] + line

ROWS = [(12, -46.6, -16, 9.6, 3.0), (6, -47.6, -4, 11.6, 2.8), (-2, -46.6, 5.4, 12.4, 2.6), (-12, -45.2, 5.6, 12.9, 2.4), (-22, -46.6, -1.5, 13.9, 2.3), (-34, -51.5, -8.5, 15.2, 2.25), (-46, -57.5, -14.6, 15.6, 2.2), (-58, -64, -20.2, 15.0, 2.25), (-70, -71, -24.4, 14.4, 2.35), (-80, -78, -26.6, 15.4, 2.5), (-88, -83.5, -26.0, 16.8, 2.6)]
LOW = ROWS[-1][0]
def at(y):
    for a, b in zip(ROWS, ROWS[1:]):
        if a[0] >= y >= b[0]: t = (a[0] - y) / (a[0] - b[0]); t2 = t; return [p + (q - p) * t2 for p, q in zip(a, b)]
def ridges(t, y, amp=.8, seed=0):
    """The bark of an antler: rough furrows running along it, joining and splitting, worn flat where the palm sits."""
    k = lambda n, sp, ph: math.sin(t * n + sp * y * .05 + ph + seed + .8 * math.sin(y * .043 + n + seed)); v = .5 * k(9, 1.0, 0) + .3 * k(14, -1.4, 2.1) + .2 * k(23, 2.2, 4.4)
    return -amp * max(0, .35 - v) ** 1.0

def handle():
    n, m = 44, 34; ys = [12 - i * (12 - LOW) / m for i in range(m + 1)]; R = []
    for y in ys:
        _, b, f, w, p = at(y); c, h = (f + b) / 2, (f - b) / 2; r = []
        for i, (u, v) in enumerate(super_ring(0, 0, w, h, p, n)):
            t = i / n * 2 * math.pi; fade = min(1, (12 - y) / 8, (y - LOW) / 6); g = 1 + ridges(t, y, .10) * fade; sl = .18 * min(1, max(0, -y) / 8); r.append((u * g, c + v * g, y + v * sl * .55))
        R.append(r)
    o = loft(R, 'horn'); o = cut(o, box(0, 20, -16, 9.2, 34, 41, 'horn'))
    # the steel of the frame shows between the two halves of horn, front and back
    back = [(at(y)[1] - .7 - .1 * at(y)[3] * 0, y - .099 * (at(y)[2] - at(y)[1]) / 2 * min(1, max(0, -y) / 8)) for y in range(10, LOW, -6)]; front = [(at(y)[2] + .5, y + .099 * (at(y)[2] - at(y)[1]) / 2 * min(1, max(0, -y) / 8)) for y in range(-4, LOW, -6)]
    st = [slab(back + [(f + 5, y) for f, y in back[::-1]], 7.6, K, bev=.8, bseg=2), slab(front + [(f - 5, y) for f, y in front[::-1]], 7.0, K, bev=.8, bseg=2)]
    # cap of gilded brass with a ring for a cord
    def ring(y, g): _, b, f, w, p = at(max(LOW, y)); c, h = (f + b) / 2, (f - b) / 2; return [(u, c + v, y + v * .099) for u, v in super_ring(0, 0, w + g, h + g, p, 36)]
    cap = loft([ring(LOW + 3.6, .2), ring(LOW + 3.4, 1.3), ring(LOW + 2.6, 1.7), ring(LOW - 1.6, 1.7), ring(LOW - 4, .4), ring(LOW - 5, -2.6)], 'gold')
    out = [o, *st, cap]
    for s in (-1, 1): # the medal in the horn: red enamel under a snowflake, in a turned gold rim
        out += [ringx(s, [(10, 0), (10, 7.6), (13.6, 7.6), (14.4, 7.1), (14.5, 6.3), (13.9, 5.9), (13.9, 0)], 'gold', -11, -20, 28), ringx(s, [(13, 0), (13, 5.9), (14.2, 5.7), (14.7, 3.2), (14.9, 0)], 'cranberry', -11, -20, 24), move(flake(4.7, .75, .7, 'gold'), s * 14.75, -20, -11)]
    return out

def fittings():
    out = []
    latch = slab([(-14, 21, 3), (1, 21, 3), (3, 26, 3), (1, 34, 3), (-10, 35, 4), (-15, 29, 4)], 5.4, 'darkSteel', -11.0, seg=4, bev=1.1); latch = cut(latch, *[slab(rect(f, 18, f + .8, 40), 1.1, 'darkSteel', -13.9) for f in (-12, -10, -8, -6, -4, -2)]); out.append(latch)
    for y, f, r in ((4, -30, 2.4), (45.5, 8, 2.0), (-1, 8, 2.4), (-1, 52, 2.2)): out.append(screw(7.2 if f > 10 else 8.5, y, f, r, 'darkSteel', 1, 1.1, 'x', 'slot', 18))
    out += both(lambda s: pin(s * 6, s * 9.3, 15.5, -14, 2.6, 'steel', 16, .5))
    # red cord wound three times round the front of the barrel lug, with the eye the bell hangs from
    for i in range(3): f = 119.4 + i * 1.75; q = [(-8.7, 38), (-8.6, 26), (-6.4, 18.6), (0, 16.1), (6.4, 18.6), (8.6, 26), (8.7, 38), (11.5, 41), (9.4, 48.4), (3.2, 53), (-3.2, 53), (-9.4, 48.4), (-11.5, 41)]; out.append(wire([(x, y, f) for x, y in q], .95, 'ribbon', 8, 3, True))
    out.append(bow(-10.6, 33, 121.4, .62)); out.append(wire([(0, 15.6 + math.cos(a) * 2.6 - 2, 121.2 + math.sin(a) * 2.6) for a in (i / 8 * 2 * math.pi for i in range(8))], .6, 'gold', 6, 3, True))
    return out

def body(): return frame() + barrel() + sights() + handle() + fittings()
def bell_(): return [bell(0, 14.4, 121.2, 6.2, 'gold')]
def trigger():
    t = slab([(25.6, 5), (28.6, -6, 4), (26.6, -15, 9), (30.6, -25.4, 1.5), (34.2, -25, 1.6), (33.2, -15, 9), (37.4, -4, 4), (40, 5)], 7.8, 'gold', seg=6, bev=1.5); return [cut(t, *[slab([(20, y), (28.6 - max(0, -8 - y) * .02, y), (28.6, y - .7), (20, y - .7)], 20, 'gold') for y in ()])]
def spur():
    """The thumb piece: the tip of a small horn, ringed, bent back and down."""
    P = curve([(0, 45, -7), (0, 53.5, -13.5), (0, 58.6, -22), (0, 57.6, -31), (0, 52.4, -37.5), (0, 47, -39.6)], 8); n = len(P); R = []
    for i, p in enumerate(P):
        T = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); U = Vector((0, T.z, -T.y)); u = i / (n - 1); r = 4.3 * (1 - u) ** .62 + .5; r *= 1 + .075 * math.sin(i * 2.05) * (1 - u); R.append([(math.cos(a) * r * 1.12, p.z + U.z * math.sin(a) * r, p.y + U.y * math.sin(a) * r) for a in (k / 14 * 2 * math.pi for k in range(14))])
    return loft(R, 'horn')
def hammer():
    h = slab([(-21, 9, 5), (-8, 8.6, 5), (-3, 30, 8), (4.0, 36, 2), (4.0, 46.6, 1.5), (-4, 50.4, 4), (-12.6, 48.6, 5), (-19, 30, 14)], 7.8, 'darkSteel', seg=5, bev=1.0); h = cut(h, *both(lambda s: slab([(-14, 24, 3), (-7, 23, 3), (-3.4, 36, 3), (-9, 43, 3)], 1.2, 'darkSteel', s * 3.9, seg=3)))
    return [h, spur(), lathe([(-1.4, 4.9), (-1.4, 5.5), (1.4, 5.2), (1.4, 4.5)], 'gold', seg=16) if False else move(hoop([(-1.3, 3.6), (-1.3, 5.3), (1.3, 5.1), (1.3, 3.6)], 'gold', seg=18), 0, -9.6, 48.6, rx=48)]

def cylinder():
    b = lathe([(F0, 0), (F0, 20.6), (F0 + 1.4, 22.2), (F1 - 2.4, 22.2), (F1, 20.0), (F1, 0)], C, 0, CY, 60)
    fl = lambda i: move(lathe([(33, 0), (34, 4.4), (36.4, 7.2), (40, 8.4), (70, 8.4), (70, 0)], C, 0, 28.4, 22), 0, 0, CY, ry=30 + i * 60)
    holes = [rod(*ring6(i), 10, 70, 5.95, 'dark', 22) for i in range(6)] + [rod(0, CY, 40, 70, 4.8, 'dark', 18), rod(0, CY, 10, F0 + 2.5, 9.9, 'darkSteel', 24)]
    b = cut(b, *[fl(i) for i in range(6)]); b = cut(b, *holes, *[move(hull([(x, y, f) for x, y, f in ((-2, 21.3, 23.5), (2, 21.3, 23.5), (-2, 21.3, 28), (2, 21.3, 28), (-2, 24, 23), (3.6, 24, 23), (-2, 24, 28.5), (3.6, 24, 28.5))], C), 0, 0, CY, ry=30 + i * 60) for i in range(6)])
    g = [hoop([(f, 21.6), (f, 22.32), (f + .2, 22.5), (f + w - .2, 22.5), (f + w, 22.32), (f + w, 21.6)], 'gold', 0, CY, 60) for f, w in ((F0 + 2.8, 1.3), (30.6, .8), (55.4, 1.4))]; g[2] = cut(g[2], *[fl(i) for i in range(6)])
    return away('cylinder', [b, *g])
def crane():
    a = hull([(x, y, f) for x, y in arm() for f in (62.0, 69.2)], K); a = isect(a, box(0, 20, 66, 14.4, 60, 20, K)); a = bevel(a, .5, 1, 34); a = cut(a, rod(0, CY, 50, 80, 3.2, 'dark', 16))
    return away('crane', [a, rod(PX, PY, 69, 84, 4.0, 'steel', 18, .5), cut(rod(0, CY, 44, 62.4, 4.5, 'steel', 18, .4), rod(0, CY, 40, 70, 3.2, 'dark', 16))])
def rod_():
    star = cut(lathe([(F0 + .1, 0), (F0 + .1, 9.4), (F0 + .5, 9.7), (F0 + 2.3, 9.7), (F0 + 2.3, 0)], 'steel', 0, CY, 36), *[rod(*ring6(i), 0, 40, 6.5, 'steel', 22) for i in range(6)], rod(0, CY, 10, F0 + .7, 2.4, 'steel', 14))
    tip = prism([(x, CY + y) for x, y in knurl(3.7, .35, 16)], 98, 106.4, 'steel', 'f', bev=.5, bseg=1); return away('rod', [star, rod(0, CY, F0 + 2, 99, 2.4, 'steel', 14), tip])

def shell(live):
    x = [lathe([(15.9, 0), (15.9, 2.2), (16.2, 2.35), (16.2, 2.75), (15.9, 2.9), (15.9, 6.0), (16.2, 6.35), (17.2, 6.35), (17.5, 6.0), (17.7, 5.1), (18.5, 5.1), (19.1, 5.75), (47.2, 5.72), (48, 5.4)] + ([(48, 0)] if live else [(48, 5.1), (24, 4.9), (24, 0)]), 'brass', 0, CY, 22)]
    if live: x += [lathe([(47.6, 0), (47.6, 5.35), (52.0, 5.3), (55.4, 4.2), (55.4, 0)], 'copper', 0, CY, 20), lathe([(55.2, 0), (55.2, 4.0), (57.8, 2.9), (58.4, 2.1), (58.4, 0)], 'candyRed', 0, CY, 18)]
    return x
def round_(): return away('round', shell(True))
def case_(): return away('case', shell(False))
def loader():
    """Holds six rounds by their rims; the gold knob lets go of all at once."""
    pts = []
    for i in range(6):
        cx, cy = ring6(i)
        for k in range(7): a = math.radians(i * 60 - 66 + k * 22); pts.append((cx + math.sin(a) * 7.8, cy + math.cos(a) * 7.8))
        a = math.radians(i * 60 + 30); pts.append((math.sin(a) * 15.6, CY + math.cos(a) * 15.6))
    b = prism(pts[::-1], 4.6, 15.2, 'cranberry', 'f', bev=1.1, bseg=2); b = cut(b, *[rod(*ring6(i), 12.6, 20, 6.6, 'dark', 20) for i in range(6)], lathe([(3, 0), (3, 13), (6, 12), (6, 0)], 'cranberry', 0, CY, 32))
    kn = prism([(x, CY + y) for x, y in knurl(9.2, .7, 22)], -9, 3.6, 'gold', 'f', bev=.9, bseg=2); kn = cut(kn, lathe([(-12, 0), (-12, 7.2), (-7.9, 6.8), (-7.9, 0)], 'gold', 0, CY, 24))
    fl = move(flake(5.9, 1.0, .9, 'gold'), rz=90); return away('loader', [b, kn, rod(0, CY, 3, 8, 6, 'steel', 18), move(fl, 0, -7.9, CY)])
PARTS = {'body': body, 'bell': bell_, 'trigger': trigger, 'hammer': hammer, 'crane': crane, 'cylinder': cylinder, 'rod': rod_, 'round': round_, 'case': case_, 'loader': loader}
def swing(n, deg=OPEN, back=0):
    P = Matrix.Translation((PX, 0, PY)); return lambda t: P @ Matrix.Rotation(-math.radians(deg) * t, 4, 'Y') @ P.inverted() @ Matrix.Translation((0, -AWAY[n], 0))
def cocked(t): P = Matrix.Translation((0, -14, 15.5)); return P @ Matrix.Rotation(math.radians(42) * t, 4, 'X') @ P.inverted()
MOVES = {'crane': swing('crane'), 'cylinder': swing('cylinder'), 'rod': swing('rod'), 'hammer': cocked}

def lite():
    o = [slab([(-5, 57.8), (70, 57.8), (70, 15), (86, 12), (86, -2), (8, -7.5), (-20, -8), (-47, 18), (-42, 28), (-22, 42), (-13, 52)], 15, K), lathe([(-10, 0), (-10, 9), (4, 19), (16, 21), (16, 0)], K, 0, CY, 10), lathe([(F0, 0), (F0, 21), (F0 + 1, 22.2), (F1 - 2, 22.2), (F1, 20), (F1, 0)], C, 0, CY, 18)]
    o += [move(slab(rect(35, 21.0, 61.4, 22.9), 8, 'darkSteel'), 0, 0, CY, ry=30 + i * 60) for i in range(6)] + [lathe([(55, 0), (55, 22.6), (57, 22.6), (57, 0)], 'gold', 0, CY, 18)]
    o += [loft([oct_(wide(f), f) for f in (70, 198)], K), lathe([(198, 0), (198, 6), (198.4, 6), (198.4, 0)], 'dark', 0, BY, 10), slab([(70, 16), (118, 16), (128, 24), (128, 34), (70, 34)], 15, K), slab([(70, 52), (196, 52), (196, 57), (70, 57)], 7.6, K)] + [loft([oct_(wide(f) + .5, f) for f in (a, b)], 'gold') for a, b in ((75, 80), (185, 191))]
    o += [slab([(-7, 57), (22, 57), (4, 61), (-2.6, 66), (-7, 66)], 13, 'sight'), slab([(170, 57), (195, 57), (193, 66), (188, 66)], 3.6, 'sight'), slab([(178, 61), (188, 66.1), (187, 64.6), (180, 60.4)], 3.9, 'glowRed')]
    R = [[(u, (f + b) / 2 + v, y + v * .09) for u, v in super_ring(0, 0, w, (f - b) / 2, p, 12)] for y, b, f, w, p in (ROWS[0], ROWS[2], ROWS[4], ROWS[6], ROWS[8], ROWS[10])]; o.append(loft(R, 'horn'))
    R = [[(u, (f + b) / 2 + v, y + v * .09) for u, v in super_ring(0, 0, w + 1.6, (f - b) / 2 + 1.6, p, 12)] for y, b, f, w, p in ((LOW + 4,) + ROWS[9][1:], (LOW - 4,) + ROWS[10][1:])]; o.append(loft(R, 'gold'))
    o += [ringx(s, [(10, 0), (10, 7.4), (14.6, 6.8), (14.8, 0)], 'gold', -11, -20, 10) for s in (-1, 1)] + [ringx(s, [(14, 0), (14, 5), (15.2, 0)], 'cranberry', -11, -20, 8) for s in (-1, 1)]
    o += [slab([(6, -5), (7.4, -24), (15, -32.4), (48, -33), (61, -22), (64, -3), (59.4, -3), (56.6, -20.6), (45, -29), (18, -28), (12, -21.6), (11, -5)], 10, K), slab([(26, 5), (27, -15), (31, -25), (34, -24), (33, -14), (39, 5)], 7, 'gold')]
    o += [slab([(-20, 14), (-30, 22), (-52, 36), (-46, 42), (-18, 40), (-8, 20)], 7.6, 'darkSteel'), loft([[(math.cos(a) * r, f + math.sin(a) * r * .6, y + math.sin(a) * r) for a in (k / 6 * 2 * math.pi for k in range(6))] for y, f, r in ((38, -44, 4.2), (44, -54, 3.4), (40, -62, 2.2), (34, -65, .8))], 'horn')]
    o += [slab(rect(118, 15.6, 124, 38), 18, 'ribbon'), bell(0, 14.4, 121.2, 6.2, 'gold') if False else move(lathe([(-6, 0), (-4, 5), (0, 6.2), (4, 5), (6, 0)], 'gold', seg=8), 0, 121.2, 5), slab([(110, 26), (121, 32), (110, 39)], 2, 'ribbon', -11.6), slab([(133, 26), (121, 32), (133, 39)], 2, 'ribbon', -11.6)]
    return o

def share(c, n, mat):
    x, f, y = c; w = 1.0
    if f > 840: return .7
    if f > 760: return .8
    if f > 640: return 1.1
    if f > 480: return .8
    if f > 380: return .9
    if f > 250: return .3 if mat == 'dark' else 1.25
    if mat == 'dark': return .25
    if y > 45: w = 1.6
    elif f < -20 and y > 0: w = 1.6
    elif y > 8: w = 1.3
    elif y < -70: w = .8
    if 15 < f < 62 and 5 < y < 52 and abs(x) < 7: return .3
    if n.z < -.6: w *= .6
    if n.x > .8 and x > 6: w *= .75
    return w

if 'probe' in ARGS:
    from mathutils.bvhtree import BVHTree
    reset(); T = lambda o: BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices[:] for p in o.data.polygons], epsilon=0); r = join(rod_()); move(r, 0, -AWAY['rod'])
    for i, q in enumerate(body()):
        H = T(q).overlap(T(r))
        if H: log('body piece', i, q.data.materials[0].name, len(H), [tuple(round(c) for c in q.data.polygons[a].center) for a, _ in H[:6]])
elif __name__ == '__main__': run('revolver', PARTS, lite, share, (frame, barrel, sights, handle, fittings, bell_, trigger, hammer, cylinder, crane, rod_, round_, case_, loader, lite), MOVES, home=AWAY)
