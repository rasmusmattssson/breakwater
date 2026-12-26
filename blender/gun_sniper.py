# Longwatch .338 bolt-action rifle, North Pole edition.   blender -b --factory-startup -P blender/gun_sniper.py -- count travel | bake size=1024
# Same size, moving parts and hand positions as src/weapons/guns/sniper.js. The cheek rest sits 40 mm further back with a tunnel, so the bolt has a free path.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY, SY = 62, 123.5
G, K = 'pine', 'black'

def notch(mat): return hull([(x, y, f) for f in (-90, -55.6) for x, y in [(3, BY - 9.5), (12, BY - 17), (34, BY - 32), (36, BY), (30, BY + 27), (3, BY + 7)]], mat)      # room for the root of the handle, open at the back

def chassis():
    out = [(-62, 18, 8), (-36, 3, 12), (50, -2, 3), (52, -26, 4), (150, -30, 6), (158, 12, 12), (200, 20, 10), (200, 50.5), (-62, 50.5)]
    o = isect(prism(sym([(13.4, -40), (15.25, -20, 6), (15.25, 47, 3), (13, 50.5)]), -70, 210, G, 'f', seg=3), slab(out, 60, G, seg=5)); o = bevel(o, 1.7, 2, 34)
    # long machined step under the action, sunk panel over the magazine, screws in counterbores
    for s in (-1, 1):
        o = cut(o, slab([(-52, 42.4, .6), (192, 42.4, .6), (192, 44, .6), (-52, 44, .6)], 1.4, G, s * 15.2, seg=2), slab(rounded([(60, -20, 4), (143, -23.4, 4), (149.6, 8, 10), (149.6, 12, 3), (60, 12, 3)], 4), 1.6, G, s * 15.6, bev=.4, bseg=1), pin(s * 13.6, s * 17, 31, 185, 4.4, G, 20, 0), pin(s * 13.6, s * 17, 31, -44, 4.4, G, 20, 0))
    # magazine well with a funnel, feed slot
    o = cut(o, box(0, 5, 100.5, 24.6, 100, 80.4, 'dark', r=2), hull([(s * x, y, f) for s in (-1, 1) for x, y, f in [(12.3, -20, 60.3), (12.3, -20, 140.7), (14.2, -34, 57.6), (14.2, -34, 143.4)]], G), rod(0, BY, -80, 220, 17.4, G, 36), notch(G))
    res = [o]
    for s in (-1, 1): res += [screw(s * 13.8, 31, 185, 3.5, 'gold', s, 1.6), screw(s * 13.8, 31, -44, 3.5, 'gold', s, 1.6)]
    res.append(slab([(12, 2), (12.4, -27, 6), (18, -34, 6), (54, -34.6, 3), (54, -30.4), (20, -30, 4), (16.6, -25.5, 4), (16, 2)], 12.5, 'blued', seg=4, bev=1.2))
    res.append(cut(slab([(48.4, -21, 2), (52.4, -21, 2), (53, 1, 2), (47.6, 1, 2)], 22, 'darkSteel', seg=3, bev=.9, bseg=1), *[box(0, y, 48, 26, 1, 1.4, 'darkSteel') for y in (-17, -14, -11)]))
    # sling loop with a sleigh bell under a small bow
    res += [pin(-15, -17.4, 21.5, 172, 4.6, 'gold', 18, .5), wire([(-17, 21.5, 169), (-20.4, 17, 169), (-20.4, 13.4, 172), (-20.4, 17, 175), (-17, 21.5, 175)], 1.1, 'gold', 8, 4), bell(-20.8, 14.6, 172, 6.4), bow(-16.6, 23, 172, .72, side=-1, tails=False)]
    return res

def action():
    o = lathe([(-75, 0), (-75, 16.6), (-73.8, 17.8), (176.6, 17.8), (178, 16.6), (178, 0)], 'darkSteel', y=BY, seg=40)
    o = union(o, prism(sym([(9, BY), (9, BY + 16.6, 1)]), -46, 166, 'darkSteel', 'f'))
    o = cut(o, rod(0, BY, -90, 131, 9.5, 'dark', 32))
    o = cut(o, slab(rounded(rect(58, 51.5, 130, 72.5, 3.5), 4), 14, 'darkSteel', 12.4), box(0, 48, 100, 17, 26, 74, 'dark', r=2))
    o = cut(o, notch('darkSteel'))
    nut = lathe([(176, 0), (176, 16.4), (210, 16.4), (210, 0)], 'darkSteel', y=BY, seg=32)
    out = [o, nut, rail(-45, 165, K, 77.6, 8.6, foot=.6)]
    rel = slab(rounded(rect(-56, 53, -34, 62, 2.4), 3), 4, K, -18.6, bev=.8, bseg=1); out.append(cut(rel, *[slab(rect(f, 50, f + 1, 66), 1.4, K, -20.8) for f in (-52, -49.4, -46.8)]))
    return out

def handle():
    g = grip([(10, -34.6, 13.4, 13, 4), (3, -36.4, 13.6, 13.4, 3.6), (-6, -37.8, 11.8, 13.9, 3), (-16, -39.4, 7.8, 14.4, 2.7), (-28, -41.4, 3, 14.8, 2.6), (-40, -43.6, -.4, 14.9, 2.5), (-54, -45.9, -2.6, 14.8, 2.5), (-68, -48.6, -5.4, 14.7, 2.6), (-84, -51.4, -9, 14.5, 2.7), (-96, -53.2, -12.4, 14.4, 2.9), (-101.6, -52.8, -14.4, 14.2, 3), (-104.4, -50.4, -16.4, 12.8, 3)], 'poly', 'grip', edge='gold', rim=.7, out=.5, panel=(4, -4))
    return [g, slab(rounded(rect(-44.5, -105.8, -22.5, -103.4, 1)), 14, 'blued', bev=.5, bseg=1), screw(0, -106, -33.4, 3.4, 'gold', -1, 1, 'y', 'slot', 14)]

def stock():
    o = slab([(-300, -62, 8), (-262, -66, 14), (-236, -34, 40), (-120, 8, 20), (-60, 14, 6), (-60, 48.6, 3), (-300, 48.6, 6)], 32.5, G, seg=5, bev=0)
    o = cut(o, slab([(-284, -44, 6), (-264, -46, 10), (-238, -13, 20), (-144, 20.5, 6), (-144, 26, 5), (-284, 26, 6)], 50, G, seg=5)); o = bevel(o, 3.2, 3, 34)
    for s in (-1, 1): o = cut(o, slab([(-290, 33.4, .8), (-70, 33.4, .8), (-70, 35.2, .8), (-290, 35.2, .8)], 1.4, G, s * 16.2, seg=2))
    o = cut(o, notch(G)); out = [o]
    # knitted cheek rest on two gold posts, with a tunnel for the bolt
    prof = [(-164.6, 14.4, 11.6), (-166.4, 17.0, 14.4), (-171, 18.6, 16.2), (-180, 18.9, 16.6), (-210, 18.6, 16.4), (-250, 18.6, 16.4), (-282, 18.9, 16.6), (-291, 18.4, 16), (-295.4, 16.8, 14), (-297, 14, 11.4)]
    c = loft([[(u, f, 71.4 + v) for u, v in super_ring(0, 0, w, h, 2.9, 40)] for f, w, h in prof], 'nordic'); c = cut(c, hull([(s * x, y, f) for s in (-1, 1) for f in (-150, -207) for x, y in [(13.0, 48), (13.0, 62), (9.2, 71.2), (0, 75)]], 'dark')); out.append(c)
    for a, b in ((-172.6, -166.8), (-294.6, -288.8)):
        q = [(a - .6, 0), (a, 1), (b, 1), (b + .6, 0)]; q = loft([[(u, f, 71.4 + v) for u, v in super_ring(0, 0, 18.7 + g, 16.4 + g, 2.9, 40)] for f, g in q], 'cream'); out.append(cut(q, hull([(s * x, y, f) for s in (-1, 1) for f in (-150, -207) for x, y in [(13.0, 48), (13.0, 62), (9.2, 71.2), (0, 75)]], 'dark')))
    out.append(loft([[(u, f, 71.4 + v) for u, v in super_ring(0, 0, 14.6 - i * .8, 12 - i * .8, 2.9, 40)] for i, f in ((0, -296), (0, -297.4), (1, -298.2))], 'cream'))
    for f in (-222, -276): out += [rody(0, f, 40, 60, 5, 'gold', 18), rody(0, f, 47.4, 51.2, 7.4, 'gold', 18, .6)]
    pad = slab([(-325, -66.4, 7), (-309, -66.6, 1.5), (-309, 61.8, 1.5), (-322, 61, 8), (-320, 0, 60)], 38.5, 'rubber', seg=5, bev=4.4, bseg=3)
    out += [cut(pad, *[box(0, y, -322.4, 60, 2.2, 3.6, 'rubber') for y in range(-50, 54, 9)]), slab([(-309.4, -64.6, 3), (-304, -64.6, 1), (-304, 59, 1), (-309.4, 59, 3)], 36, 'cranberry', bev=.6, bseg=1), box(0, -4, -302.4, 27, 100, 5, 'darkSteel', .6, 1, r=3)]
    for s in (-1, 1):
        wheel = move(prism(knurl(9.6, .6, 26), 0, 7.6, 'gold', 'f', bev=.4, bseg=1), rz=-90); wheel = cut(wheel, ringx(1, [(6.9, 0), (6.9, 5.2), (9, 5.2), (9, 0)], 'gold', 0, 0, 24)); wheel = join([wheel, ringx(1, [(5, 0), (5, 3), (8, 3), (8.4, 2.4), (8.4, 0)], 'jewel', 0, 0, 18)])
        out.append(move(flip(wheel) if s < 0 else wheel, s * 15.6, -200 - 12, 39))
    return out

def handguard():
    """Hollow tube with snowflakes cut through its sides; the striped barrel shows behind them."""
    sec = sym([(20.4, 34, 4), (23.7, 38.5, 4), (23.7, 76, 9), (13, 84.6, 7)])
    o = isect(prism(sec, 196, 500, G, 'f', seg=4), slab([(196, 34, 3), (490, 34, 14), (500, 44, 4), (500, 78.5, 8), (470, 84.6, 30), (196, 84.6, 3)], 80, G, seg=5)); o = bevel(o, 1.1, 2, 40)
    o = cut(o, prism(rounded(sym([(17, 38, 4), (20, 42, 4), (20, 74, 8), (11, 81, 6)]), 3), 180, 520, 'dark', 'f'))
    F = [move(flake(14.6, 4.4, 70, G, 0), 0, 224 + i * 48, 60) for i in range(6)]; o = cut(o, *F)
    dots = [pin(-40, 40, y, 248 + i * 48, 2.7, G, 14, 0) for i in range(5) for y in (47, 73)] + [pin(-40, 40, 60, 248 + i * 48, 3.6, G, 16, 0) for i in range(5)]; o = cut(o, *dots)
    o = cut(o, *[prism(rounded(rect(-4, 212 + i * 42, 4, 238 + i * 42, 3.8), 4), 70, 100, G, 'y') for i in range(6)], *[prism(rounded(rect(-3.6, 226 + i * 50, 3.6, 256 + i * 50, 3.4), 4), 20, 45, G, 'y') for i in range(4)])
    out = [o]
    for s in (-1, 1): out += [screw(s * 23.3, y, 203, 2.7, 'gold', s, 1) for y in (44, 74)]
    ring = isect(prism(rounded(sym([(20.6, 33.7, 4), (24, 38.3, 4), (24, 76.2, 9), (13.2, 84.9, 7)]), 4), 194.6, 198.4, 'gold', 'f', bev=.5, bseg=1), box(0, 60, 196, 90, 90, 20, 'gold')); out.append(cut(ring, rod(0, BY, 180, 210, 15, 'gold', 28)))
    return out

def barrel():
    out = [lathe([(196, 0), (196, 14.6), (300, 14.2), (330, 12.8), (766, 11.0), (766, 0)], 'candyBarrel', y=BY, seg=40)]
    out += [lathe([(a, 0), (a, r), (a + .8, r + .8), (b - .8, r + .8), (b, r), (b, 0)], 'gold', y=BY, seg=30) for a, b, r in ((501, 507, 12.9), (760, 768, 11.8))]
    m = lathe([(766, 0), (766, 15.2), (767.4, 16.5), (789, 16.5), (790, 15.6), (791, 14.8), (796, 14.8), (797, 16.8), (798, 17.8), (860, 17.8), (862.4, 16.6), (863.6, 14.4), (864, 8.4), (862, 6.2), (800, 6.2), (800, 0)], K, y=BY, seg=40)
    m = cut(m, *[slab(rounded([(f, 48, 1), (f + 8, 48, 1), (f + 5, 76, 1), (f - 3, 76, 1)], 2), 50, 'dark') for f in (807, 824.5, 842)], *[box(0, BY + 18.2, 829, w, 3, 60, K) for w in (6,)])
    m = cut(m, *[move(box(0, 16.7, 778, 9, 1.4, 14, K), 0, 0, BY, ry=a) for a in (90, 270)]); out.append(m)
    return out

def bipod():
    out = [prism(rounded([(-15, 455, 3), (15, 455, 3), (12, 486, 4), (-12, 486, 4)], 3), 25, 35, K, 'y', bev=1.2), pin(-19, 19, 22.4, 470, 3.6, 'darkSteel', 16, .5)]
    for s in (-1, 1):
        L = [lathe([(-7, 0), (-7, 5), (-6, 6.2), (30, 6.2), (32, 5.6), (146, 5.6), (147, 6.6), (152, 6.6), (153, 5.8), (153, 0)], K, seg=20), rod(0, 0, 150, 222, 4.3, 'darkSteel', 16, .4), lathe([(214, 0), (214, 5.4), (218, 7.4), (233, 7.8), (237, 6), (238, 0)], 'rubber', seg=20), *[lathe([(160 + i * 9, 0), (160 + i * 9, 4.9), (161.6 + i * 9, 4.9), (161.6 + i * 9, 0)], 'darkSteel', seg=14) for i in range(5)], lathe([(148, 0), (148, 7), (149, 7.4), (151, 7.4), (152, 7), (152, 0)], 'gold', seg=20), box(0, 6.6, 144, 4, 3, 9, 'darkSteel', .6, 1)]
        out.append(move(join(L), s * 15.5, 470, 21.5, rx=-2))
    return out

def scope():
    S = 'sight'
    o = lathe([(-88, 0), (-88, 21.4), (-87.2, 22.2), (-51, 22.2), (-49.6, 21.2), (-48, 20.4), (-20, 20.4), (-18.6, 20.6), (-12, 17.1), (152, 17.1), (156, 17.6), (180, 27.6), (186, 28.8), (246, 30.2), (247, 31.2), (260.6, 31.2), (262, 30.2), (262, 0)], S, y=SY, seg=56)
    o = cut(o, lathe([(-92, 0), (-92, 20.4), (-86.6, 20.2), (-85.4, 19.5), (-80, 19.5), (-76, 17), (-75.6, 15), (-62, 12), (-62, 0)], 'dark', y=SY, seg=56), lathe([(236, 0), (236, 19), (243, 25), (244, 27.9), (257, 27.9), (258, 28.8), (270, 29), (270, 0)], 'dark', y=SY, seg=56))
    out = [o]
    out.append(cut(lathe([(-46.5, 0), (-46.5, 21.6), (-45.7, 22.2), (-23, 22.2), (-22.2, 21.6), (-22.2, 0)], 'rubber', y=SY, seg=48), *spin(lambda i: box(0, 22.6, -34.4, 2, 1.9, 30, 'rubber'), 26, SY)))
    out.append(slab([(-39.5, SY + 20), (-29.5, SY + 20), (-31, SY + 29, 2.4), (-37, SY + 30, 2.4)], 6, K, seg=3, bev=1.1, bseg=1))
    out.append(prism(rounded(rect(-18.6, SY - 18.6, 18.6, SY + 18.6, 8), 5), 41, 83, S, 'f', bev=1.6))
    def turret(r, l):
        c = prism(knurl(r, .7, 30), 5, l - 2.6, S, 'f'); c = join([lathe([(0, 0), (0, r - 1.2), (4.4, r - 1.2), (4.4, 0)], S, seg=28), lathe([(4.2, 0), (4.2, r + .3), (6.6, r + .3), (6.6, 0)], 'gold', seg=30), c, cut(lathe([(l - 3, 0), (l - 3, r - .2), (l - .8, r - .2), (l, r - 1.2), (l, 0)], S, seg=28), box(0, 0, l, r * 1.3, 1.8, 1.6, S))]); return c
    out += [move(turret(13.6, 26), 0, 62, SY + 17, rx=90), move(turret(12.6, 21), 17, 62, SY, rz=-90), move(turret(14.6, 16), -17, 62, SY, rz=90)]
    for f in (12, 118):
        r = prism(rounded(sym([(12.4, 87.6, 1.5), (13, 94, 3), (22.4, SY - 5, 4), (22.4, SY + 6, 4), (16, SY + 18.8, 9)]), 5), f - 10.5, f + 10.5, 'brass', 'f', bev=1.3); r = cut(r, rod(0, SY, f - 20, f + 20, 16.8, 'dark', 40), box(0, SY + .4, f, 60, 1.1, 30, 'dark')); out.append(r)
        out.append(slab(rounded(rect(f - 8.5, 80.4, f + 8.5, 91, 1.5), 3), 5, 'brass', -12.6, bev=.6, bseg=1))
        for s in (-1, 1): out += [screw(s * 21.9, SY + 1, f + d, 2.3, 'darkSteel', s, 1.1) for d in (-5.4, 5.4)]
        out.append(move(lathe([(0, 0), (0, 5), (5, 5), (6, 4.2), (6, 0)], 'darkSteel', seg=6), 12.4, f, 85.6, rz=-90))
    return out

def body(): return chassis() + action() + handle() + stock() + handguard() + barrel() + bipod() + scope()
def trigger():
    t = slab([(29, 6), (29.8, -8), (27.4, -18, 9), (30.4, -26.6, 1.5), (33.8, -26.4, 1.6), (32.5, -18, 10), (35.4, -7, 4), (37.6, 6)], 7.2, 'gold', seg=5, bev=1.3); return [t]
def bolt():
    b = lathe([(-111, 0), (-111, 8), (-110, 9.4), (-98, 11), (-92, 11.7), (-76.6, 11.7), (-75.8, 11), (-75.8, 8.9), (127, 8.9), (128, 8), (128, 0)], 'steel', y=BY, seg=32)
    b = cut(b, *spin(lambda i: box(0, 9.4, 32, 2.6, 1.8, 170, 'dark', .3, 1), 6, BY, a0=30), lathe([(-112, 0), (-112, 5), (-109, 5), (-109, 0)], 'dark', y=BY, seg=18))
    p = lathe([(-111.6, 0), (-111.6, 2.2), (-107, 2.6), (-107, 0)], 'jewel', y=BY, seg=14)
    # turned-down handle that ends in a small Christmas bauble
    h = [wire([(7, 0, 0), (20, 0, 0), (33, -1.6, -2.6), (45, -5.4, -5)], 4.0, 'steel', 12, 5), move(lathe([(0, 0), (0, 5.4), (2.6, 5.8), (4.4, 4.8), (4.4, 0)], 'gold', seg=20), 45.5, -5.4, -5.6, rz=-90)]
    n = 9; h.append(move(lathe([(-math.cos(i / n * math.pi) * 10.2, max(0, math.sin(i / n * math.pi) * 10.2) if 0 < i < n else 0) for i in range(n + 1)], 'cranberry', seg=26), 58.6, -7, -7.6, rz=-90))
    h.append(move(lathe([(-1.6, 0), (-1.6, 10.2), (-1, 10.7), (1, 10.7), (1.6, 10.2), (1.6, 0)], 'gold', seg=26), 58.6, -7, -7.6, rz=-90))
    return [b, p, move(join(h), 0, -62, BY, ry=30)]
def mag(x=0):
    o = slab([(61.5, -63 - x, 4), (139.5, -66.5 - x, 6), (139.5, 26, 2), (61.5, 26, 2)], 23, K, seg=4, bev=1.9)
    for s in (-1, 1): o = cut(o, slab(rounded([(71, -57 - x, 4), (131, -59.6 - x, 4), (131, -34, 4), (71, -32, 4)], 4), 1.8, K, s * 11.6, bev=.5, bseg=1)); o = union(o, *[slab([(75 + i * 10, -54 - x, 1), (79 + i * 10, -54 - x, 1), (79 + i * 10, -38, 1), (75 + i * 10, -38, 1)], 1.4, K, s * 11.2, seg=2) for i in range(6)])
    o = cut(o, box(0, 24, 100, 16.8, 10, 72, 'dark', r=1.5), box(0, 24, 128, 12, 14, 40, 'dark'))
    p = slab([(58.4, -70.6 - x, 4), (142.6, -74 - x, 5), (142.6, -63.6 - x, 3), (58.4, -60 - x, 3)], 27.4, 'cranberry', seg=4, bev=2.3)
    c = [lathe([(63.4, 0), (63.4, 6.6), (64, 7.4), (65.6, 7.4), (66.4, 6.3), (67.6, 6.3), (68.4, 7.3), (111, 6.9), (117, 4.6), (123, 4.5), (123, 0)], 'brass', y=30, seg=20), lathe([(122.8, 0), (122.8, 4.3), (129, 3.7), (135, 2), (137.6, .7), (138, 0)], 'copper', y=30, seg=16)]
    return [o, p] + c
PARTS = {'body': body, 'trigger': trigger, 'bolt': bolt, 'mag': mag}
def work(t):
    up = min(1, t / .4) * 1.05; back = max(0, (t - .4) / .6) * 92
    return Matrix.Translation((0, -back, BY)) @ Matrix.Rotation(-up, 4, 'Y') @ Matrix.Translation((0, 0, -BY))
MOVES = {'bolt': work, 'mag': slide(0, -110)}

def lite():
    o = [slab([(-62, 18), (-36, 3), (50, -2), (52, -26), (150, -30), (158, 12), (200, 20), (200, 50.5), (-62, 50.5)], 30.5, G), lathe([(-75, 0), (-75, 17.8), (200, 17.8), (200, 0)], 'darkSteel', 0, BY, 12), box(0, 82, 60, 18, 9, 210, K)]
    R = [[(u, (f + b) / 2 + v, y + v * .1) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, 12)] for y, b, f, w in [(8, -36, 13.6, 13), (-16, -39.4, 7.8, 14.4), (-40, -43.6, -.4, 14.9), (-94, -53, -12, 14.4), (-104, -50.4, -16, 12.8)]]; o.append(loft(R, 'poly'))
    st = slab([(-300, -62), (-262, -66), (-236, -32), (-120, 8), (-60, 16), (-60, 48.6), (-300, 48.6)], 32.5, G); o.append(cut(st, slab([(-284, -44), (-262, -46), (-238, -13), (-144, 20.5), (-144, 26), (-284, 26)], 50, G)))
    ring = lambda f, w, h: [(u, f, 71.4 + v) for u, v in super_ring(0, 0, w, h, 2.9, 12)]
    o += [loft([ring(-164.6, 15, 12), ring(-172, 18.8, 16.6), ring(-290, 18.8, 16.6), ring(-297, 15, 12)], 'nordic'), box(0, 71.4, -170, 39, 34, 5, 'cream', r=8), box(0, 71.4, -291, 39, 34, 5, 'cream', r=8), box(0, 52, -222, 9, 14, 9, 'gold'), box(0, 52, -276, 9, 14, 9, 'gold'), slab([(-325, -66), (-304, -66), (-304, 61), (-321, 61)], 38, 'rubber')]
    o += [isect(prism(sym([(20.4, 34), (23.7, 38.5), (23.7, 70), (13, 84.6)]), 196, 500, G, 'f'), slab([(196, 30), (490, 30), (500, 44), (500, 78.5), (470, 90), (196, 90)], 80, G))] + [slab(ngon(6, 12, 224 + i * 48, 60), .8, 'gold', s * 23.7) for i in range(6) for s in (-1, 1)]
    o += [striped(ngon(10, 12, 0, BY)[::-1], 500, 766, 72, 2, cy=BY, share=.5), lathe([(764, 0), (764, 17), (862, 17.6), (862, 7), (840, 0)], K, 0, BY, 12)]
    for s in (-1, 1): o.append(move(join([rod(0, 0, -6, 150, 6, K, 8), rod(0, 0, 150, 222, 4.4, 'darkSteel', 6), rod(0, 0, 216, 238, 7.6, 'rubber', 8)]), s * 15.5, 470, 21.5, rx=-2))
    o += [lathe([(-80, 0), (-88, 19), (-88, 22), (-20, 21.4), (-12, 17.1), (155, 17.1), (184, 28.8), (262, 31), (262, 27), (250, 0)], 'sight', 0, SY, 16), box(0, SY, 62, 37, 37, 42, 'sight'), rody(0, 62, SY + 17, SY + 43, 13, 'sight', 10), pin(-34, 38, SY, 62, 13, 'sight', 10, 0)] + [box(0, 107, f, 44, 40, 21, 'gold', r=6) for f in (12, 118)]
    o += [lathe([(-111, 0), (-111, 11), (-75, 11.6), (-75, 0)], 'steel', 0, BY, 10), slab(rect(58, 52, 130, 72), 1, 'steel', 17.6), slab([(12, 2), (13, -30), (18, -34), (54, -34), (54, -30), (20, -30), (16, 2)], 12, 'blued'), slab([(29, 6), (28, -18), (31, -26), (34, -18), (37, 6)], 6, 'gold')]
    h = join([rod(0, 0, 0, 50, 4, 'steel', 6), lathe([(48, 0), (53, 8), (60, 10.4), (66, 7), (69, 0)], 'cranberry', seg=10)]); o.append(move(h, 0, -66, BY, rz=-90, rx=0)); h.data.transform(Matrix.Identity(4))
    o += [slab([(61.5, -63), (139.5, -66.5), (139.5, 0), (61.5, 0)], 23, K), slab([(58.4, -70.6), (142.6, -74), (142.6, -63.6), (58.4, -60)], 27.4, 'cranberry')]
    return o

def share(c, n, mat):
    x, f, y = c; w = 1.0
    if mat == 'dark': return .2
    if f > 700: w = .7
    elif f < -110: w = .75
    elif y > 95 and f < 0: w = 1.5
    elif y > 76: w = 1.15
    elif f < 210 and x < 0: w = 1.25
    elif f > 510: w = .75
    if y < 0 and f < 5: w = .8
    if n.z < -.6: w *= .6
    if n.x > .8 and x > 10 and mat not in ('sight', 'rubber'): w *= .74          # the right side is only seen when the gun is turned over
    return w

if __name__ == '__main__': run('sniper', PARTS, lite, share, (chassis, action, handle, stock, handguard, barrel, bipod, scope, trigger, bolt, mag, lite), MOVES)
