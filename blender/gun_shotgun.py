# Dockhand 12 pump shotgun, Christmas-market edition.   blender -b --factory-startup -P blender/gun_shotgun.py -- count travel | bake size=1024
# Same size, moving parts and hand positions as src/weapons/guns/shotgun.js. The pump now stops short of the receiver when it is pulled back, and the loading port is open.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY, TY, SY, BLY = 54, 25.5, 93.5, 51          # barrel, magazine tube, sight, bolt centre
K, W = 'blued', 'wood'

def shell12(hull, n=20, fold=True):
    """12-bore shell along f, brass at the back, folded end at the front."""
    b = lathe([(0, 0), (0, 3.4), (.5, 3.4), (.5, 4.2), (0, 4.2), (0, 10.7), (.5, 11.2), (1.8, 11.2), (2.3, 10.3), (14.6, 10.3), (15.6, 10.5), (16, 10.1), (16, 0)], 'brass', seg=n)
    h = lathe([(15.8, 0), (15.8, 10.0), (55.4, 10.1), (57.6, 9.5), (58.5, 8.2), (57.8, 6.4), (56.4, 2.4), (56.4, 0)], hull, seg=n)
    if fold: h = cut(h, *[move(box(0, 5, 58, .7, 11, 3, hull), ry=i * 60) for i in range(6)])
    return [b, h]

def receiver():
    o = isect(prism(sym([(15.2, 0, 3), (17.2, 9, 4), (17.2, 61, 5), (12, 71, 5)]), -60, 180, K, 'f', seg=4), slab([(-52, 18, 12), (-28, 4, 14), (168, 6, 6), (168, 71, 5), (-30, 71, 12), (-52, 56, 12)], 60, K, seg=5)); o = bevel(o, 1.1, 2, 34)
    # shallow machined panel round the port and a line along the lower edge
    o = cut(o, slab(rounded(rect(56, 35, 156, 66, 6), 4), 2, K, 17.9, bev=.4, bseg=1), *[slab(rounded(rect(-24, 13.2, 158, 14.4, .5), 2), 1, K, s * 17.2) for s in (-1, 1)])
    # hollow: bolt tunnel, room for the action bars, the loading port underneath, the ejection port on the right
    o = cut(o, rod(0, BLY, -12, 152, 15.9, 'dark', 40), box(0, 23, 72, 29.4, 36.4, 156, 'dark'), rod(0, TY, 140, 172, 12.2, 'dark', 28), *[box(s * 12.8, 36.6, 160, 3.4, 9, 60, 'dark') for s in (-1, 1)])
    o = cut(o, prism(rounded([(-11.8, 70, 4), (11.8, 70, 4), (11.8, 142, 11), (-11.8, 142, 11)], 5), -5, 20, K, 'y'), hull([(s * x, y, f) for s in (-1, 1) for x, y, f in [(11.8, 8, 71), (11.8, 8, 140), (13.6, 1, 68), (13.6, 1, 144)]], K))
    o = cut(o, slab(rounded(rect(66, 39.4, 142, 62.5, 5), 4), 14, K, 18))
    out = [o]
    for f, y in ((-12, 26), (50, 18)): out += [cut(pin(s * 14, s * 17.9, y, f, 3.2, 'darkSteel', 16, .5), pin(s * 17.5, s * 19, y, f, 1.3, 'darkSteel', 8, 0)) for s in (-1, 1)]
    for s in (-1, 1): out += [screw(s * 17.0, 24, 153, 3.6, 'brass', s, 1.1), pin(s * 15, s * 19.2, 12.4, -11, 4.2, 'darkSteel', 18, .6)]
    out.append(ringx(1, [(17.4, 0), (17.4, 4.5), (18.6, 4.5), (18.6, 0)], 'jewel', 12.4, -11, 18))
    # trigger group
    p = slab([(0, 8), (-2, -2.2, 4), (66, -2.2, 4), (68, 8)], 21, K, seg=3, bev=1.4); out.append(p)
    g = slab([(8, 0), (6, -22, 10), (14, -33.6, 10), (50, -33.8, 12), (61.4, -18, 12), (64.4, 0), (60.5, 0), (57.4, -16.5, 10), (48, -30, 10), (15.6, -29.9, 8), (9.8, -21.4, 8), (11.8, 0)], 12.5, K, seg=5, bev=1.3); out.append(g)
    out.append(rail(-28, 158, K, 70.4, 8, foot=1.4))
    return out

def sections(grow=0):
    """Stock as cross-sections from front to back: place, top, bottom, half width, squareness."""
    R = [(4, 19, 3.2, 14, 2.6), (-6, 19, -1.2, 15.6, 2.6), (-14, 19, -6.4, 16.5, 2.6), (-22, 19, -14, 16.9, 2.5), (-30, 19, -25.4, 17, 2.4), (-38, 19, -38.6, 17, 2.35), (-46, 19, -52, 17, 2.3), (-50.4, 19, -58.6, 17, 2.3),
         (-50.5, 62.6, -58.7, 17.1, 2.5), (-52.5, 64, -61.4, 17.2, 2.5), (-60, 64, -69, 17.3, 2.45), (-69, 62.6, -74.6, 17.5, 2.35), (-80, 59.6, -76.6, 17.7, 2.3), (-92, 55, -74.2, 17.9, 2.3), (-104, 49.4, -68, 18.1, 2.3), (-116, 44, -61.2, 18.4, 2.3), (-128, 40.4, -55.8, 18.7, 2.3), (-142, 38.8, -53.2, 19.1, 2.3), (-158, 39.2, -54.6, 19.5, 2.3), (-180, 40.2, -60, 20.2, 2.35), (-210, 39.4, -68.6, 21, 2.45), (-250, 37.6, -78.4, 21.9, 2.6), (-300, 35.4, -88.6, 22.7, 2.8), (-366, 32.6, -94.4, 23.2, 3)]
    return [[(u, f, v) for u, v in super_ring(0, (t + b) / 2, w + grow, (t - b) / 2 + grow, p, 36)] for f, t, b, w, p in R]
def stock():
    out = [loft(sections(), W)]
    def skin(g, mat): return loft(sections(g), mat)
    def ringed(f0, f1, g, mat): return bevel(isect(skin(g, mat), box(0, 0, (f0 + f1) / 2, 90, 260, abs(f1 - f0), mat)), .25, 1, 50)
    # lacquered end: pine green, a cranberry band, brass lines
    out += [ringed(-367, -292, .35, 'pine'), ringed(-290.4, -280, .35, 'cranberry'), ringed(-292.2, -290.2, .75, 'gold'), ringed(-280.2, -278.2, .75, 'gold')]
    # snowflake let into the walnut on both sides, a small one on the red and green end
    for s in (-1, 1):
        for r, w, f, y, k, g in ((20, 2.7, -222, -13, 1, .22), (11, 1.9, -330, -28, 0, .55)): out.append(isect(skin(g, 'gold'), move(flake(r, w, 30, 'gold', k), s * 22, f, y)))
        # checkered panel at the wrist
        out.append(bevel(isect(skin(.55, 'grip'), slab(rounded([(-52, -28, 4), (-36, -4, 6), (-44, 4, 6), (-66, 2, 10), (-88, -20, 14), (-90, -56, 10), (-76, -68, 8), (-62, -62, 8)], 4), 30, 'grip', s * 24)), .3, 1, 50))
    pad = slab([(-388, -96.4, 8), (-369.4, -96.4, 1.5), (-369.4, 34.4, 1.5), (-386, 34, 12), (-383.6, -30, 60)], 47.4, 'rubber', seg=5, bev=5.5, bseg=3)
    out += [cut(pad, *[box(0, y, -384.6, 60, 2.2, 3.4, 'rubber') for y in range(-78, 24, 9)]), slab([(-369.6, -95.4, 3), (-365.6, -95.4, 1), (-365.6, 33.6, 1), (-369.6, 33.6, 3)], 46.6, 'brass', bev=.5, bseg=1)]
    out += [pin(-5, 5, -91.5, -322, 4.6, 'darkSteel', 14, .6), wire([(-7, -91, -322), (-8.4, -99, -322), (0, -106, -322), (8.4, -99, -322), (7, -91, -322)], 1.3, 'darkSteel', 8, 4)]
    return out

def barrel():
    b = lathe([(147, 0), (147, 15.3), (169.4, 15.3), (170.4, 14.2), (170.4, 12.4), (400, 11.8), (624, 11.2), (625, 10.6), (625, 9.8), (623.6, 9.3), (585, 9.2), (585, 0)], K, y=BY, seg=36)
    t = lathe([(146, 11.5), (146, 12.5), (547, 12.5), (547, 11.5)], K, y=TY, seg=32); t = lathe([(146, 0), (146, 12.5), (547, 12.5), (547, 0)], K, y=TY, seg=32); t = cut(t, rod(0, TY, 140, 190, 11.5, 'dark', 28))
    cap = lathe([(546.5, 0), (546.5, 13.4), (547.5, 14.6), (550, 14.6), (550.6, 13.8), (572, 13.8), (573, 14.4), (576, 14.4), (578.4, 11), (579.6, 6), (579.6, 0)], 'brass', y=TY, seg=30); cap = cut(cap, *spin(lambda i: box(0, 14.3, 561.5, 1.5, 1.6, 19, 'brass'), 18, TY))
    c = prism(rounded(sym([(8, TY - 15.2, 6), (15.2, TY - 6, 8), (15.2, TY + 8, 6), (13.4, 41, 5), (14.2, BY, 10), (9, BY + 13.8, 8)]), 4), 525, 539, K, 'f', bev=1.3)
    out = [b, t, cap, c]
    for s in (-1, 1): out.append(screw(s * 13.7, 40.5, 532, 3.5, 'brass', s, 1.2))
    out += [slab(rounded(rect(527, TY - 18.4, 537, TY - 12, 2), 3), 5, K, bev=.8, bseg=1), wire([(0, TY - 15.4, 528.5), (-3.6, TY - 24, 529), (0, TY - 29.5, 532), (3.6, TY - 24, 535), (0, TY - 15.4, 535.5)], 1.2, 'gold', 8, 4, True), bell(0, TY - 28.4, 532, 7.6)]
    # ribbon tied round barrel and tube, with a bow on the side the player sees
    P = [(math.sin(a) * 12.5, BY + math.cos(a) * 12.5, 452) for a in (math.radians(d) for d in range(-90, 91, 18))] + [(math.sin(a) * 13.1, TY - math.cos(a) * 13.1, 452) for a in (math.radians(d) for d in range(90, -91, -18))]
    out += [band(P, (0, 0, 1), 7, .8, 'ribbon', True), bow(-12.7, 42, 452, 1.25, side=-1)]
    return out

def sights():
    S = 'sight'; out = []
    base = slab([(-27, 77, 1), (3, 77, 1), (3, 83, 3), (-3, 85, 3), (-24, 85, 3), (-27, 82, 2)], 22, S, seg=3, bev=.9, bseg=1)
    r = union(rod(0, SY, -19, -13, 9.9, S, 44, .7), prism([(-7.4, 82), (7.4, 82), (6.2, 88), (-6.2, 88)], -19.4, -12.6, S, 'f', bev=.6, bseg=1)); r = cut(r, rod(0, SY, -30, 0, 6.9, S, 44), lathe([(-19.8, 0), (-19.8, 7.8), (-18.6, 6.6), (-18.6, 0)], S, y=SY, seg=44)); out += [base, r]
    for s in (-1, 1): out += [slab([(-27, 82), (-3, 82), (-7, 98, 3), (-11, 101.6, 3), (-20, 101.6, 3), (-24, 98, 3)], 2.4, S, s * 12.6, seg=3, bev=.7, bseg=1), pin(s * 13, s * 15.4, 88, -15.6, 2.7, 'darkSteel', 14, .4)]
    ramp = prism(sym([(9.4, 60, 2), (6.4, 67.4, 2)]), 579, 618, K, 'f', seg=2, bev=1, bseg=1); out.append(ramp)
    out.append(slab([(584, 66), (613, 66), (609.4, 72, 3), (605.8, SY - 1, .5), (602.8, SY - 1, .5), (596, 75, 8)], 4.0, S, seg=4, bev=.5, bseg=1))
    out.append(lathe([(599.4, 0), (599.4, 1.9), (600, 2.2), (605, 2.2), (605.6, 1.6), (605.6, 0)], 'glowRed', y=SY - 2.2, seg=18))
    return out

def saddle():
    out = [slab([(51, 19.6, 4), (160, 19.6, 4), (160, 56, 4), (51, 56, 4)], 3.4, 'rubber', -18.7, seg=3, bev=.9, bseg=1)]
    for i in range(4):
        f = 69 + i * 24.2
        for q in shell12('hullRed' if i % 2 == 0 else 'hullGreen', 18, False): out.append(move(q, -31.6, f, 66.5, rx=-90))
        for y in (30, 47): out.append(move(lathe([(-3.8, 0), (-3.8, 11.6), (-3, 12.3), (3, 12.3), (3.8, 11.6), (3.8, 0)], 'poly', seg=20), -31.6, f, y, rx=-90))
        out.append(box(-22, 38.5, f, 7, 27, 12, 'poly', .8, 1))
    for f in (56.6, 154.4): out += [screw(-20.3, y, f, 2.2, 'brass', -1, .9) for y in (24.6, 51)]
    return out

def body(): return receiver() + stock() + barrel() + sights() + saddle()
def trigger():
    t = slab([(30, 4), (31, -8), (28, -18, 9), (31.4, -26.4, 1.5), (34.8, -26.4, 1.6), (33.4, -18, 10), (36.8, -7, 4), (39.6, 4)], 7, 'gold', seg=5, bev=1.3); return [t]
def pump():
    y = TY - .5; prof = [(262, 0), (262, 19.4), (264.4, 21.4), (269, 22.6)]; rings = []
    n, p, f0 = 11, 11.6, 272
    for i in range(n):
        f = f0 + i * p; prof += [(f, 22.8), (f + .8, 22.0), (f + .8, 20.2), (f + 4.4, 20.2), (f + 4.4, 22.0), (f + 5.2, 22.8)]
        rings.append(lathe([(f + .7, 0), (f + .7, 20.6), (f + 1.6, 20.9), (f + 3.6, 20.9), (f + 4.5, 20.6), (f + 4.5, 0)], ('cranberry', 'pine')[i % 2], y=y, seg=36))
    prof += [(398, 22.6), (402, 21.6), (405, 19.6), (405, 0)]
    room = lambda: rod(0, BY, 240, 420, 13.6, W, 40)
    out = [cut(q, room(), rod(0, TY, 240, 420, 12.8, W, 32)) for q in [lathe(prof, W, y=y, seg=44)] + rings]
    for a, b in ((258.6, 263), (404, 409)): out.append(cut(lathe([(a, 0), (a, 17.6), (a + .8, 18.4), (b - .8, 18.4), (b, 17.6), (b, 0)], 'brass', y=TY, seg=30), rod(0, TY, 240, 420, 12.8, 'brass', 32), rod(0, BY, 240, 420, 13.6, 'brass', 40)))
    for s in (-1, 1): out.append(cut(slab([(126, 33, 1.5), (268, 33), (268, 40.2), (126, 40.2, 1.5)], 2.6, 'steel', s * 12.8, bev=.4, bseg=1), slab(rounded(rect(136, 35, 146, 38.4, 1), 2), 8, 'steel', s * 12.8)))
    return out
def bolt():
    b = lathe([(62, 0), (62, 14.4), (63, 15.4), (138, 15.4), (139, 14.4), (139, 11), (146, 10.4), (146, 0)], 'steel', y=BLY, seg=40)
    b = cut(b, slab(rounded(rect(96, 45.4, 134, 51.6, 1), 2), 5, 'steel', 15.4), slab(rounded(rect(68, 55, 90, 58.4, 1.6), 3), 4, 'steel', 14.6), *[box(s * 12.8, 36, 100, 3.6, 13, 90, 'steel') for s in (-1, 1)])
    return [b, box(13.6, 48.5, 116, 1.8, 4.6, 34, 'darkSteel', .4, 1)]
def shell(): return [move(q, 0, -29) for q in shell12('hullRed', 24)]
PARTS = {'body': body, 'trigger': trigger, 'pump': pump, 'bolt': bolt, 'shell': shell}
MOVES = {'pump': slide(-88), 'bolt': slide(-68)}

def lite():
    o = [slab([(-52, 22), (-28, 4), (168, 6), (168, 71), (-30, 71), (-52, 56)], 34.4, K), box(0, 74.4, 65, 17, 8, 186, K), slab([(0, 7), (0, -2), (66, -2), (66, 7)], 20, K), slab([(8, 0), (6, -24), (14, -33.6), (50, -33.6), (62, -18), (64, 0), (60, 0), (56, -18), (48, -30), (16, -30), (10, -20), (12, 0)], 11, K)]
    pick = (0, 3, 6, 7, 8, 10, 12, 15, 17, 19, 21, 22, 23); R = sections()
    ring = lambda i: R[i][::3]
    o.append(loft([ring(i) for i in pick[:-1]], W)); a, b = ring(21), ring(23); at = lambda t: [tuple(p + (q - p) * t for p, q in zip(u, v)) for u, v in zip(a, b)]
    o += [loft([at((250 - 278) / -116 * 1.0), at((292 - 250) / 116)], 'cranberry'), loft([at((292 - 250) / 116), b], 'pine')]
    o.append(slab([(-388, -96), (-366, -96), (-366, 34), (-386, 34)], 46, 'rubber'))
    for s in (-1, 1): o.append(move(slab(ngon(6, 16), .8, 'gold'), s * 21.4, -222, -13))
    o += [lathe([(166, 0), (166, 12.4), (625, 11.2), (625, 8), (600, 0)], K, 0, BY, 12), lathe([(166, 0), (166, 12.5), (548, 12.5), (548, 0)], K, 0, TY, 10), lathe([(547, 0), (547, 14.4), (576, 14.4), (579, 0)], 'brass', 0, TY, 10), box(0, 40, 532, 29, 56, 12, K)]
    for i in range(5): f = 262 + i * 28.6; o.append(lathe([(f, 0), (f, 22), (f + 19, 22), (f + 19, 0)], W, 0, TY, 10)); o.append(lathe([(f + 19, 0), (f + 19, 21.4), (f + 28.6, 21.4), (f + 28.6, 0)], ('cranberry', 'pine')[i % 2], 0, TY, 10))
    o += [slab(rect(150, 33, 264, 40), 3, 'steel', s * 12.8) for s in (-1, 1)]
    h = prism(sym([(10, 82), (10, 96), (6, 103.6)]), -19, -13, 'sight', 'f'); o += [cut(h, rod(0, SY, -30, 0, 6.9, 'sight', 10)), slab([(584, 66), (613, 66), (605, 92), (602, 92)], 4, 'sight'), box(0, 91.3, 601.6, 4.4, 4.4, 4, 'glowRed')]
    for i in range(4): f = 69 + i * 24.2; o += [move(lathe([(0, 0), (0, 10.8), (16, 10.5), (16, 0)], 'brass', seg=8), -31.6, f, 66.5, rx=-90), move(lathe([(16, 0), (16, 10.2), (58, 10), (58, 0)], ('hullRed', 'hullGreen')[i % 2], seg=8), -31.6, f, 66.5, rx=-90)]
    o += [box(-20.5, 38, 105.5, 6, 36, 106, 'rubber'), slab([(30, 4), (28.6, -18), (32, -26), (35, -18), (39, 4)], 6, 'gold'), slab(rect(66, 39, 142, 62), 1, 'steel', 17.2)]
    o += [box(0, 40, 452, 27, 55, 7, 'ribbon'), hull([(-14, 42, 452), (-22, 52, 476), (-22, 38, 478), (-16, 44, 452)], 'ribbon'), hull([(-14, 42, 452), (-22, 52, 428), (-22, 38, 426), (-16, 44, 452)], 'ribbon')]
    return o

def share(c, n, mat):
    x, f, y = c; w = 1.0
    if mat == 'dark': return .2
    if f < -110: w = .55
    elif f < -46: w = .7
    elif mat == 'sight' and f < 10: w = 2.0
    elif y > 69: w = 1.4
    elif f < 170 and x < -16: w = 1.35 if y > 14 else .9
    elif f > 410: w = .75
    if mat == 'steel' and abs(x) < 14: w = .7
    if mat == 'wood' and f < -46: w = 1.5 if n.z > .25 else .95                  # the comb lies right in front of the eye when aiming
    if n.z < -.6: w *= .6
    if n.x > .8 and x > 10 and mat not in ('sight', 'rubber'): w *= .74          # the right side is only seen when the gun is turned over
    return w

run('shotgun', PARTS, lite, share, (receiver, stock, barrel, sights, saddle, trigger, pump, bolt, shell, lite), MOVES)
