# Lodestar 14, the semi-automatic rifle for the long views in the woods, Bethlehem-star edition.   blender -b --factory-startup -P blender/gun_dmr.py -- count travel | bake size=1024
# Honey-coloured birch with a hole for the thumb, a blued receiver, stars cut through the fore-end. Comes without a sight: fit.js puts one on the rail (top y = 85).
# The grip, the cocking handle and the rail sit where the smg's and the sniper's do, so hands and reload movements fit.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY = 56
W, K = 'birch', 'blued'
look('birch', 0x7c5b38, .3, 0); look('wrap', 0x2c4a2a, .55, 0)

def star(R, r, n, d, mat, tall=1, turn=0):
    """Flat star seen from the side (forward, up): n points of length R with waists of radius r. tall: the upright pair is this much longer."""
    P = []
    for i in range(n * 2):
        a = turn + i * math.pi / n; q = R if i % 2 == 0 else r
        if i in (0, n): q *= tall
        P.append((math.sin(a) * q, math.cos(a) * q))
    return slab(P, d, mat)
def northstar(R, d, mat):
    """Four long rays, the lower one longest, and four short ones between them."""
    L = [1.15, .34, .62, .34, 1.75, .34, .62, .34]; P = []
    for i in range(16):
        a = i * math.pi / 8; P.append((math.sin(a) * R * (L[i // 2] if i % 2 == 0 else .15), math.cos(a) * R * (L[i // 2] if i % 2 == 0 else .15)))
    return slab(P, d, mat)

def receiver():
    front = sym([(12.6, -4, 3), (13.6, 10, 5), (15.8, 20, 5), (15.8, 62, 7), (12.4, 73.5, 8), (9.4, 78)])
    side = [(-60, 22, 8), (-44, 12, 10), (50, 9, 3), (54, -2, 3), (150, -4, 4), (154, 12, 6), (174, 22, 6), (174, 78), (-42, 78, 14), (-60, 62, 12)]
    o = isect(prism(front, -70, 190, K, 'f', seg=5), slab(side, 60, K, seg=6)); o = bevel(o, 1.2, 2, 34)
    # a long step along the cover, a sunk panel for the name, ribs stamped into the cover
    for s in (-1, 1): o = cut(o, slab([(-52, 41.6, .5), (170, 41.6, .5), (170, 43, .5), (-52, 43, .5)], 1.3, K, s * 15.9, seg=2))
    o = cut(o, slab(rounded([(60, 6, 4), (146, 5, 4), (150, 20, 5), (150, 37, 4), (60, 37, 4)], 4), 1.5, K, -15.6, bev=.4, bseg=1), slab(rounded([(60, 6, 4), (146, 5, 4), (150, 20, 5), (150, 37, 4), (60, 37, 4)], 4), 1.5, K, 15.6, bev=.4, bseg=1))
    o = cut(o, *[slab(slot(-34 + i * 15, -26 + i * 15, 60, 3.4, 4), 1.4, K, s * 16.0) for i in range(4) for s in (-1, 1)])
    # hollow for the bolt, the port on the right, the slot for the handle on the left, the well for the magazine
    o = cut(o, rod(0, BY, -48, 160, 13.6, 'dark', 40), slab(rounded(rect(46, 47, 122, 66, 4), 4), 20, K, 19), slab(slot(58, 151, 64, 6.4, 4), 13, K, -15.5))
    o = cut(o, box(0, 2, 101.5, 24.4, 60, 81, 'dark', r=3), hull([(s * x, y, f) for s in (-1, 1) for x, y, f in [(12.2, 4, 61), (12.2, 4, 142), (13.4, -7, 58.4), (13.4, -7, 144.6)]], K), rod(0, BY + 17, 150, 190, 6.6, 'dark', 20))
    out = [o, rail(-40, 166, K, 76.5, 8.5, foot=1.2)]
    # rim round the port, brass pins, safety lever like a small leaf, sling plate
    r = slab(rounded(rect(43, 44.4, 125, 68.6, 5.6), 5), 2.6, K, 15.4, bev=.8, bseg=1); out.append(cut(r, slab(rounded(rect(46, 47, 122, 66, 4), 4), 20, K, 19), rod(0, BY, 20, 150, 13.6, 'dark', 40)))
    for s in (-1, 1):
        for f, y in ((-40, 27), (22, 19), (160, 32)): out.append(cut(pin(s * 13, s * 16.6, y, f, 3.7, 'brass', 20, .6), pin(s * 16, s * 18, y, f, 1.5, 'darkSteel', 10, 0)))
    sf = union(pin(15, 18.6, 28, -14, 5.6, 'darkSteel', 24, .6), slab([(-14, 24.6, 3), (12, 26.4, 2), (26, 28.6, 2), (26, 31, 2), (10, 31.6, 2), (-14, 31.4, 3)], 2.6, 'darkSteel', 17.2, bev=.8)); out.append(sf)
    # guard, and the catch for the magazine in front of it
    g = slab([(8, 12), (7, -20, 8), (13, -33.4, 9), (48, -34.6, 6), (56.4, -30, 5), (57, 0), (53, 0), (52.6, -27.6, 4), (47, -30.6, 5), (15.8, -29.6, 7), (10.8, -19, 7), (12, 12)], 12, K, seg=5, bev=1.2); out.append(g)
    c = slab([(56, -1, 1), (60.5, -1, 1), (60.4, -16, 2), (57.6, -24, 3), (52.6, -25, 1.5), (54.8, -15, 6)], 13, 'darkSteel', seg=4, bev=.9); out.append(cut(c, *[box(0, y, 52.4, 16, 1.1, 2.4, 'darkSteel') for y in (-23, -20.4, -17.8)]))
    return out

def handle():
    y = 64; b = slab([(133.8, y - 2.6, 1), (146.2, y - 2.6, 1), (146.2, y + 2.6, 1), (133.8, y + 2.6, 1)], 9.4, 'darkSteel', -17.1, bev=.5, bseg=1)
    k = prism(knurl(5.2, .5, 18), 0, 9, 'gold', 'f'); k = union(k, lathe([(-1.6, 0), (-1.6, 3.6), (-1, 3.6), (0, 4.8), (1, 4.8), (1, 0)], 'gold', seg=18), lathe([(8.6, 0), (8.6, 4.6), (9.8, 6), (12.6, 6.2), (14.4, 5), (15, 0)], 'gold', seg=22))
    inlay = lathe([(14.6, 0), (14.6, 3.4), (15.4, 2.8), (15.8, 0)], 'jewel', seg=16)
    return [b] + [move(move(q, rx=-7), -20.4, 140, y - .4, rz=90) for q in (k, inlay)]

def stock():
    """Skeleton stock: comb, thumb hole and a lower strut that starts at the foot of the grip."""
    # three rounded beams that grow into each other: (place, top, bottom, half width, squareness)
    beam = lambda R: loft([[(u, f, v) for u, v in super_ring(0, (a + b) / 2, w, (a - b) / 2, p, 44)] for f, a, b, w, p in R], W)
    o = union(beam([(-45.5, 53.4, 14.6, 16.4, 4.2), (-54, 53.6, 14.8, 16.6, 3.6), (-70, 53.6, 17, 16.6, 3.1), (-100, 53.6, 22.6, 16.6, 2.9), (-130, 53.6, 24, 16.6, 2.8), (-165, 53.4, 21.6, 16.6, 2.8), (-200, 52.8, 16, 16.7, 2.8), (-240, 51.4, 6, 16.9, 2.9), (-275, 49.6, -8, 17.1, 3), (-300, 48, -24, 17.2, 3.2), (-329, 45.6, -36, 17.2, 3.6)]),
              beam([(-283, 40, -80, 12, 3.4), (-284.6, 45, -86, 14.8, 3.4), (-289, 47.6, -89.6, 16.6, 3.4), (-298, 48, -91.2, 17.2, 3.5), (-329, 45.6, -91.6, 17.2, 3.8)]),
              beam([(-23, -87, -103, 9.6, 2.8), (-25.6, -84.4, -106.6, 12.2, 2.8), (-32, -83, -110, 13.8, 2.9), (-46, -84, -112, 14.4, 3), (-74, -87, -111.4, 14, 2.9), (-130, -84.6, -108, 13.6, 2.8), (-200, -76.6, -101.4, 13.8, 2.8), (-262, -64, -94.4, 15, 2.9), (-300, -50, -91, 17, 3.2)]))
    # the front end is let into the receiver
    o = union(o, slab([(-66, 18, 3), (-20, 18, 3), (-20, 40.6, 3), (-66, 40.6, 3)], 27, W, bev=2)); out = [o]
    # leather cheek rest with cream lacing on the left
    prof = [(-126, 15.0, 13), (-127.6, 17.6, 15.6), (-132, 18.7, 17), (-140, 19, 17.4), (-200, 18.8, 17.4), (-246, 18.6, 17.4), (-254, 18.4, 17), (-258.4, 17.4, 15.6), (-260, 14.8, 13)]
    out.append(loft([[(u, f, 47.6 + v + (f + 190) * .012) for u, v in super_ring(0, 0, w, h, 3.0, 44)] for f, w, h in prof], 'gingerGrip'))
    for i in range(7):
        f = -140 - i * 18; a, b = (-19.4, 53.5, f), (-19.4, 38.5, f - 13); out.append(wire([a, (-20.4, 46, f - 6.5), b], .85, 'cream', 8, 3))
        if i < 6: out.append(wire([(-19.4, 38.5, f - 13), (-20.7, 46, f - 15.6), (-19.4, 53.5, f - 18)], .85, 'cream', 8, 3))
        for y, q in ((53.5, f), (38.5, f - 13)): out.append(ringx(-1, [(18.4, 0), (18.4, 2.2), (19.4, 2.0), (19.4, 0)], 'brass', y, q, 12))
    out.append(bow(-20, 38.5, -262, .6, 'cream', -1))
    pad = slab([(-347, -89, 7), (-330, -92.4, 1.5), (-330, 47, 1.5), (-345, 46, 8), (-341.4, -20, 70)], 34, 'rubber', seg=6, bev=4.4, bseg=3)
    out += [cut(pad, *[box(0, y, -345 + 1.6, 60, 2.0, 3.8, 'rubber') for y in range(-78, 42, 9)]), slab([(-331, -91, 3), (-326.6, -90, 1), (-326.6, 46.6, 1), (-331, 46.6, 3)], 34.2, 'brass', bev=.6, bseg=1)]
    out += [pin(-5, 5, -98.5, -282, 4.6, 'darkSteel', 14, .6), wire([(-7, -98, -282), (-8.4, -106, -282), (0, -113, -282), (8.4, -106, -282), (7, -98, -282)], 1.3, 'darkSteel', 8, 4)]
    return out

def pistolgrip():
    g = grip([(12, -36, 13.0, 13, 3.6), (3, -36.4, 13.4, 13.4, 3.4), (-6, -37.8, 11.8, 13.9, 3), (-16, -39.4, 7.8, 14.4, 2.7), (-28, -41.4, 3, 14.8, 2.6), (-40, -43.6, -.4, 14.9, 2.5), (-54, -45.9, -2.6, 14.8, 2.5), (-68, -48.6, -5.4, 14.7, 2.5), (-84, -51.4, -9, 15, 2.6), (-98, -54, -13, 15.4, 2.8), (-104, -54, -15, 14.6, 2.8)],
             W, 'pineGrip', groove=(1.0, -14, -72, 19.5), panel=(4, -3), edge='gold', rim=.7)
    return [g]

def handguard():
    """Two birch halves over the gas tube, stars cut through both sides, vents on top, a gold ring at each end."""
    sec = sym([(13, 28.6, 7), (21.6, 37, 8), (22.2, 62, 10), (15.4, 75.6, 8)])
    o = isect(prism(sec, 174, 438, W, 'f', seg=5), slab([(174, 26, 2), (426, 28.6, 20), (438, 38, 6), (438, 72, 6), (420, 75.6, 30), (174, 75.6, 2)], 80, W, seg=6)); o = bevel(o, 1.6, 3, 38)
    o = cut(o, prism(rounded(sym([(10, 34, 5), (17.4, 40, 6), (17.8, 62, 8), (12, 71, 6)]), 4), 160, 460, 'dark', 'f'))
    o = cut(o, *[move(star(11, 3.4, 4, 80, W, 1.12), 0, 214 + i * 50, 53) for i in range(5)], *[move(star(4.6, 1.5, 4, 80, W, 1.1), 0, 239 + i * 50, 53 + (6 if i % 2 else -6)) for i in range(4)])
    o = cut(o, *[prism(rounded(rect(-3.4, 196 + i * 40, 3.4, 222 + i * 40, 3.2), 4), 60, 100, W, 'y') for i in range(6)], *[slab(slot(188, 424, 37.4, 1.4, 3), 1.6, W, s * 21.8) for s in (-1, 1)]); out = [o]
    def ring(a, b, g): return cut(isect(prism(rounded(sym([(13 + g, 28.6 - g, 7), (21.6 + g, 37, 8), (22.2 + g, 62, 10), (15.4 + g, 75.6 + g, 8)]), 5), a, b, 'gold', 'f', bev=.5, bseg=1), box(0, 52, (a + b) / 2, 90, 90, 40, 'gold')), rod(0, BY, a - 9, b + 9, 11.4, 'gold', 28), rod(0, BY + 17, a - 9, b + 9, 6.2, 'gold', 20))
    out += [ring(171.4, 176, 1.0), ring(434.4, 439.4, .3)]
    for s in (-1, 1): out.append(screw(s * 21.8, 50, 186, 3.2, 'brass', s, 1.2))
    return out

def barrel():
    b = lathe([(150, 0), (150, 10.8), (250, 10.2), (440, 9.4), (703, 8.4), (703, 0)], K, y=BY, seg=36)
    gas = lathe([(158, 0), (158, 6), (476, 6), (477, 5.4), (477, 0)], 'steel', y=BY + 17, seg=24)
    # gas block with a stub of rail for the front sight, and a regulator like a little crown
    gb = prism(rounded(sym([(8, 43.6, 6), (12.4, 50, 6), (12.4, 62, 6), (9.6, 78.4, 2)]), 5), 446, 474, K, 'f', bev=1.2); gb = cut(gb, box(0, 47, 474, 40, 9, 10, K)); out = [b, gas, gb, rail(446, 474, K, 76.5, 8.5, foot=1)]
    out.append(cut(lathe([(474, 0), (474, 7.4), (475, 8.2), (483, 8.2), (484, 7.2), (484, 0)], 'brass', y=BY + 17, seg=24), *spin(lambda i: box(0, 8.4, 481.6, 2.4, 2.6, 5, 'brass'), 8, BY + 17)))
    for f in (452, 467): out.append(cut(pin(-13.4, 13.4, 50, f, 2.2, 'darkSteel', 14, .4)))
    # rings of gold, red and cream along the bare barrel
    for f in (520, 536, 552): out.append(lathe([(f - 1.6, 0), (f - 1.6, 9.5), (f - .8, 10.3), (f + .8, 10.3), (f + 1.6, 9.5), (f + 1.6, 0)], 'gold', y=BY, seg=30))
    for a, m in ((521.4, 'cranberry'), (537.4, 'cream')): out.append(lathe([(a, 0), (a, 9.6), (a + 13.2, 9.6), (a + 13.2, 0)], m, y=BY, seg=30))
    return out

def hider():
    """Long slotted flash hider with a star-shaped mouth."""
    m = lathe([(700, 0), (700, 10.4), (701, 11.4), (714, 11.4), (715.4, 10.2), (719, 10.2), (766, 12.2), (770, 12.6), (772, 11.6), (772, 7.4), (768, 5.4), (722, 5.2), (722, 0)], K, y=BY, seg=40)
    m = cut(m, *spin(lambda i: slab(slot(724, 761, 0, 4.0, 5), 16, 'dark', 11), 5, BY, a0=90), *spin(lambda i: box(0, 11.8, 707.5, 4, 2, 9, K, .5, 1), 10, BY)); return [m]

def dressing():
    """A twig of fir with red berries under a silk ribbon, and a tin star on the sling ring."""
    out = []; F = 452
    P = [(math.sin(a) * 13.4, 57 + math.cos(a) * (15 if math.cos(a) > 0 else 14.2), F - 9.5) for a in (math.radians(d) for d in range(150, 391, 20))]
    P = [(math.sin(a) * 10.2, BY + math.cos(a) * 10.2, 494) for a in (math.radians(d) for d in range(0, 360, 20))]
    out += [band(P, (0, 0, 1), 7.4, .8, 'ribbon', True), bow(-10.6, BY - 1, 494, 1.12, side=-1)]
    import random; R = random.Random(24)
    for stem in ([(-11.4, 60, 487), (-14.6, 61.5, 470), (-20.6, 60, 446), (-25.4, 56, 420)], [(-11.4, 55, 487), (-14.4, 51, 474), (-18.6, 45, 458), (-22.6, 40, 446)]):
        S = curve(stem, 6); out.append(wire([tuple(p) for p in S], .8, 'ginger', 6, 1)); n = 64 if stem[-1][2] < 440 else 44
        for i in range(n):
            t = .16 + .84 * i / (n - 1); k = min(len(S) - 2, int(t * (len(S) - 1))); p = S[k].lerp(S[k + 1], t * (len(S) - 1) - k); d = (S[k + 1] - S[k]).normalized(); side = 1 if i % 2 else -1
            up = Vector((-.25, 1, 0)); up = (up - d * up.dot(d)).normalized(); v = (d * .72 + up * side * (.5 + R.random() * .35) + Vector((-.75 * R.random(), 0, 0))).normalized(); L = 10.5 + R.random() * 3 - 4 * t
            q = up.cross(d) * .5; e = d * .95; a = [p + q, p - q * .5 + e, p - q * .5 - e]; tip = p + v * L
            out.append(hull([tuple(x) for x in a] + [tuple(tip)], 'wrap'))
    for x, y, f in ((-15.4, 57.4, 478), (-14.6, 53, 481), (-17.6, 55, 472.6)): out.append(lathe([(f - 3.1, 0), (f - 2.3, 2.2), (f, 3.1), (f + 2.3, 2.2), (f + 3.1, 0)], 'jewel', x, y, 14))
    # sling ring under the gas block with the star
    out += [slab(rounded(rect(453, 38, 465, 47, 2), 3), 5, K, bev=.8, bseg=1), wire([(0, 41, 455.5), (-3.4, 34, 456), (0, 29, 459), (3.4, 34, 462), (0, 41, 462.5)], 1.1, 'gold', 8, 4, True)]
    s = union(star(10.5, 4.3, 5, 1.8, 'gold'), move(lathe([(-2.0, 0), (-1.6, 2.6), (1.6, 2.6), (2.0, 0)], 'gold', seg=16), rz=90)); out += [move(s, 0, 459, 14.6, rz=22), wire([(0, 29.6, 459), (.8, 27, 459.6), (0, 24.4, 459), (-.8, 27, 458.4)], .55, 'gold', 6, 3, True)]
    return out

def body(): return receiver() + stock() + pistolgrip() + handguard() + barrel() + hider() + dressing()
def trigger():
    t = slab([(29, 10), (29.8, -8), (27.4, -18, 9), (30.4, -26.6, 1.5), (33.8, -26.4, 1.6), (32.5, -18, 10), (35.4, -7, 4), (38, 10)], 7.2, 'gold', seg=5, bev=1.3); return [t]
def bolt():
    b = lathe([(14, 0), (14, 12), (15, 13), (118, 13), (119, 12), (119, 9.6), (134, 9.6), (135, 8.6), (135, 0)], 'steel', y=BY, seg=36)
    b = cut(b, slab(slot(60, 84, 59, 5, 4), 3, 'steel', 12.8), *[move(box(13, 0, 52 + i * 3.6, 1.8, 9, 1.5, 'steel'), 0, 0, BY) for i in range(-1, 2)], slab(rect(98, 50, 116, 56), 3, 'steel', 12.8))
    return [b, box(11.6, 58.4, 106, 1.6, 3.4, 18, 'darkSteel', .3, 1)]

def mag(more=0):
    """Pressed steel, bent a little forward. more: mm longer than the standard one."""
    H = 86 + more; e = lambda s, o: (101.5 + 11 * (s / 110) ** 2 + o, 6 - s); st = lambda a, b, s0, s1, n=8: [e(s0 + (s1 - s0) * i / n, a) for i in range(n + 1)] + [e(s1 - (s1 - s0) * i / n, b) for i in range(n + 1)]
    o = slab(st(-38.6, 38.6, 0, H), 23, K, bev=2.4, bseg=3)
    for s in (-1, 1):
        o = cut(o, *[slab(st(a, a + 7, 24, H - 9, 6), 2, K, s * 11.7, bev=.5, bseg=1) for a in (-30, -11.5, 7)], slab(st(22, 30, 24, H - 9, 6), 2, K, s * 11.7, bev=.5, bseg=1))
    o = cut(o, box(0, 6, 101, 17, 14, 70, 'dark', r=2)); out = [o, box(0, .5, 101, 16.6, 3, 69, 'poly', .6)]
    out.append(slab([(61.4, 1, 1), (64.6, 1, 1), (64.6, -9, 1), (61.4, -6, 1)], 9, K, bev=.6, bseg=1))
    for x, y in ((-3.6, 6.4), (3.8, 1.4)):
        out += [lathe([(66, 0), (66, 5.2), (66.6, 6), (68.6, 6), (69.2, 5.1), (70.2, 5.1), (70.9, 6), (112, 5.6), (117, 4.1), (121, 4.0), (121, 0)], 'brass', x, y, 20), lathe([(120.8, 0), (120.8, 3.7), (127, 3.2), (133, 1.7), (135.4, .6), (135.8, 0)], 'copper', x, y, 16)]
    df, a = e(H + 2, 0)[0], math.degrees(math.atan2(22 * H / 12100, 1)); p = box(0, 0, 0, 27.4, 10.6, 84, 'cranberry', 2.2, 3, r=3); p = cut(p, *[box(s * 14, 0, 0, 1.6, 3, 60, 'cranberry') for s in (-1, 1)])
    out += [move(q, 0, df, 4 - H, rx=-a) for q in [p]]
    return out

PARTS = {'body': body, 'trigger': trigger, 'handle': handle, 'bolt': bolt, 'mag': mag}
MOVES = {'handle': slide(-72), 'bolt': slide(-58), 'mag': slide(0, -110)}

def lite():
    o = [isect(prism(sym([(13, -4), (15.8, 20), (15.8, 66), (9.4, 78)]), -70, 190, K, 'f'), slab([(-60, 22), (-44, 12), (50, 9), (54, -3), (150, -4), (154, 12), (174, 22), (174, 78), (-42, 78), (-60, 62)], 60, K)), prism(sym([(7.7, 77), (10.4, 82), (8.6, 85)]), -40, 166, K, 'f')]
    s = slab([(-330, -88), (-200, -103), (-44, -112), (-24, -104), (-14, -40), (-14, 10), (-46, 16), (-46, 53.5), (-200, 53), (-330, 45)], 31, W); o.append(bevel(cut(s, slab([(-292, -62), (-200, -79), (-74, -90), (0, -90), (0, 13.5), (-64, 16), (-128, 24), (-238, 9), (-288, -10)], 60, W)), 5, 1, 34))
    R = [[(u, (f + b) / 2 + v, y + v * .1) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, 12)] for y, b, f, w in [(12, -36, 13, 13), (-16, -39.4, 7.8, 14.4), (-40, -43.6, -.4, 14.9), (-104, -54, -15, 14.8)]]; o.append(loft(R, 'pineGrip'))
    ring = lambda f, w, h: [(u, f, 47.6 + v) for u, v in super_ring(0, 0, w, h, 3, 12)]
    o += [loft([ring(-126, 15.4, 13.4), ring(-134, 19, 17.4), ring(-252, 18.8, 17.4), ring(-260, 15, 13)], 'gingerGrip'), slab([(-347, -89), (-327, -92), (-327, 47), (-345, 46)], 34, 'rubber')]
    for q in (-1, 1): o += [move(northstar(21, .8, 'gold'), q * 15.8, -308, -12)]
    for i in range(6): o.append(box(-19.6, 46, -146 - i * 18, 1.6, 17, 2.4, 'cream'))
    o.append(isect(prism(sym([(13, 28.6), (21.6, 38), (22.2, 63), (15.4, 75.6)]), 174, 438, W, 'f'), slab([(174, 26), (426, 28.6), (438, 38), (438, 72), (420, 76), (174, 76)], 80, W)))
    o += [move(star(11, 3.4, 4, .8, 'dark', 1.12), q * 22.1, 214 + i * 50, 53) for i in range(5) for q in (-1, 1)] + [box(0, 52, 173.6, 45, 48, 4, 'gold', r=9), box(0, 52, 437, 44, 47, 4, 'gold', r=9)]
    o += [lathe([(170, 0), (170, 10), (703, 8.4), (703, 0)], K, 0, BY, 10), lathe([(436, 0), (436, 6), (474, 6), (475, 8.2), (484, 8.2), (484, 0)], 'brass', 0, BY + 17, 8), slab([(446, 44), (474, 52), (474, 85), (446, 85)], 21, K), lathe([(701, 0), (701, 11.4), (714, 11.4), (718, 10), (770, 12.6), (772, 7), (750, 0)], K, 0, BY, 12)]
    o += [lathe([(521, 0), (521, 10), (535, 10), (535, 0)], 'cranberry', 0, BY, 10), lathe([(537, 0), (537, 10), (551, 10), (551, 0)], 'cream', 0, BY, 10), box(0, BY, 494, 21.5, 21.5, 7, 'ribbon'), hull([(-10, 55, 494), (-18, 66, 518), (-18, 50, 520), (-12, 57, 494)], 'ribbon'), hull([(-10, 55, 494), (-18, 66, 470), (-18, 50, 468), (-12, 57, 494)], 'ribbon'), hull([(-12, 60, 486), (-14, 52, 486), (-27, 66, 440), (-26, 46, 446), (-26, 56, 418), (-20, 58, 440)], 'wrap'), move(star(10.5, 4.3, 5, 1.8, 'gold'), 0, 459, 14.6)]
    # the scope it is always seen with
    Y = 118.6; q = lathe([(-28, 0), (-28, 20), (-28, 24.4), (-14, 24.4), (-8, 18.4), (66, 18.4), (82, 23.8), (112, 25), (112, 21), (104, 0)], 'sight', 0, Y, 16); o += [q, slab([(0, 85), (84, 85), (76, 108), (4, 108)], 26, 'sight'), rod(0, Y + 22, 6, 66, 3, 'candyRed', 6)]
    o += [slab(rect(48, 48, 121, 65), 1, 'steel', 15.8), move(lathe([(0, 0), (0, 5.4), (14, 6), (15, 0)], 'gold', seg=8), -18, 140, 64, rz=90)]
    o += [slab([(8, 10), (7, -20), (14, -34), (50, -34), (57, -28), (57, 0), (53, 0), (50, -30), (16, -30), (11, -18), (12, 10)], 11, K), slab([(29, 10), (28, -18), (31, -26), (34, -18), (38, 10)], 6, 'gold')]
    e = lambda s, a: (101.5 + 11 * (s / 110) ** 2 + a, 6 - s); o += [slab([e(q, -38.6) for q in (0, 45, 86)] + [e(q, 38.6) for q in (86, 45, 0)], 23, K), move(box(0, 0, 0, 27.4, 10.6, 84, 'cranberry'), 0, e(88, 0)[0], -82, rx=-9)]
    return o

def share(c, n, mat):
    x, f, y = c; w = 1.0
    if mat == 'dark': return .2
    r = math.hypot(x, y - BY)
    if 176 < f < 434 and r < 19 and mat in (W, 'dark') and (x * n.x + (y - BY) * n.z) < 0: return .22
    if 160 < f < 430 and r < 12: return .3
    if f > 560: w = .7
    elif f < -70: w = .72 if y < 20 else .95
    elif y > 74 and f < 170: w = 1.7
    elif f < 180: w = 1.25
    if y < -50: w *= .8
    if n.z < -.6: w *= .6
    if n.x > .8 and x > 10: w *= .8
    if mat == 'wrap': w *= .6
    return w

if __name__ == '__main__': run('dmr', PARTS, lite, share, (receiver, stock, pistolgrip, handguard, barrel, hider, dressing, trigger, handle, bolt, mag, lite), MOVES)
