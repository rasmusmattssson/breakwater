# Wasp 9 submachine gun, candy-cane edition.   blender -b --factory-startup -P blender/gun_smg.py -- count | bake size=1024
# Same size, moving parts and hand positions as src/weapons/guns/smg.js.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY, WY, WF = 54, 112, 46   # bore height, sight height and place
K, G = 'black', 'pinePoly'

def upper():
    o = prism(sym([(15.4, 31.5, .8), (17.2, 34, 2), (17.6, 60, 6), (16.4, 68.5, 6), (10.6, 77, 3)]), -77, 151, K, 'f', seg=3, bev=.9, bseg=1)
    # thicker ends, a raised frame round the handle slot and one round the port
    o = union(o, prism(sym([(17.4, 31.5, 3), (18.6, 60, 7), (17.2, 69.5, 6), (10.6, 77.4, 3)]), -78, -66, K, 'f', seg=3, bev=1), prism(sym([(17.6, 31.5, 3), (18.7, 60, 7), (17.3, 69.5, 6), (10.6, 77.4, 3)]), 143, 152, K, 'f', seg=3, bev=1))
    o = union(o, slab([(56, 61.6, 3), (142, 61.6, 3), (142, 71.4, 3), (56, 71.4, 3)], 6, K, -15.6, seg=3, bev=.7, bseg=1), slab([(46, 43.4, 4), (96, 43.4, 4), (96, 69, 4), (46, 69, 4)], 6, K, 15.7, seg=3, bev=.8, bseg=1))
    # pressed panels: stamped steel is stiffened by shallow fields
    o = cut(o, slab(rounded(rect(-24, 35.6, 50, 51.2, 3), 3), 4, K, -19.0, bev=.5, bseg=1), slab(rounded(rect(62, 35.6, 138, 57.6, 3), 3), 4, K, -19.0, bev=.5, bseg=1), slab(rounded(rect(-24, 35.6, 38, 51.2, 3), 3), 4, K, 19.0, bev=.5, bseg=1), slab(rounded(rect(100, 35.6, 138, 67, 3), 3), 4, K, 19.0, bev=.5, bseg=1))
    gills = [slab([(f, 37), (f + 2.6, 37), (f + 7.4, 66), (f + 4.8, 66)], 3.4, K, s * 18.8) for s in (-1, 1) for f in (-62, -56, -50, -44, -38)]
    o = cut(o, *gills)
    # hollow for the bolt, open port, slot for the handle
    o = cut(o, rod(0, BY + .8, -58, 160, 15.3, 'dark', 36))
    o = cut(o, slab(rounded(rect(50, 47, 92, 65.5, 2.5), 3), 24, K, 20), slab(slot(59.5, 150, 66.5, 6.4, 4), 13, K, -15.5))
    out = [o, rail(-70, 262, K, 76.4, 8.6, foot=1.2)]
    out.append(box(0, 54, -79.5, 33, 43, 7, K, 2, 2, r=5))
    out.append(ringx(1, [(0, 0), (0, 7.2), (.9, 8), (2.4, 8), (2.4, 5.8), (1.6, 5.4), (1.6, 0)], 'darkSteel', 54, 0, 22)); move(out[-1], rz=-90); move(out[-1], 0, -83, 54 - 54)
    for s in (-1, 1):
        for f in (-70.5, 146.5): out.append(cut(ringx(s, [(16.4, 0), (16.4, 3.4), (18.9, 3.4), (19.5, 2.9), (19.5, 0)], 'brass', 38, f, 18), pin(s * 18.9, s * 21, 38, f, 1.5, 'brass', 6, 0)))
        # guides for the stock rods: a latch block at the back, a socket at the front
        out.append(cut(slab([(-86, 50.6, 2.5), (-60, 50.6, 2.5), (-60, 65.4, 2.5), (-86, 65.4, 2.5)], 8.4, K, s * 21, seg=3, bev=1, bseg=1), *[slab(rect(f, 48, f + 1.3, 68), 2, K, s * 25.4) for f in (-82, -79, -76, -73)]))
        out.append(slab([(29, 51.4, 2.5), (43, 51.4, 2.5), (45, 64.6, 2.5), (31, 64.6, 2.5)], 7.6, K, s * 20.4, seg=3, bev=1, bseg=1))
        out.append(rod_flat(s))
    return out
def rod_flat(s):
    """Stock rod with its row of stop holes."""
    r = slab([(-224, 54), (38, 54), (38, 62), (-224, 62)], 5, 'darkSteel', s * 20.6, bev=.9, bseg=1)
    return cut(r, *[slab(slot(f - 3.2, f + 3.2, 58, 4.2, 3), 2.4, 'darkSteel', s * 23.2) for f in (-105, -131, -157, -183)])

def lower():
    frame = isect(prism(sym([(9.4, -6, 2), (12.6, 4, 4), (13.4, 24, 3), (15.6, 34)]), -80, 80, G, 'f', seg=3), slab([(-73, 22, 6), (-41, 4, 14), (62, -1.2), (70, -1.2), (70, 33), (-73, 33)], 60, G, seg=4))
    well = isect(prism(sym([(15.6, -44), (15.6, 12, 8), (16.4, 33)]), 50, 150, G, 'f', seg=3), slab([(62.5, -44), (109.5, -44, 3), (119, -10, 24), (144.5, 17, 9), (144.5, 33), (62.5, 33)], 60, G, seg=6))
    o = union(bevel(frame, .9, 1, 34), bevel(well, 1.3, 2, 34)); 
    for s in (-1, 1): o = union(o, hull([(s * 9, 1, 46), (s * 12.4, 6, 48), (s * 13.2, 30, 48), (s * 15.4, 0, 66), (s * 15.4, 32, 66), (s * 9, -1, 66), (s * 9, 30, 46)], G, .8, 1))
    lip = slab([(60, -49, 2.5), (111.5, -49, 2.5), (113, -41, 3), (60, -41, 2.5)], 34.6, G, seg=3, bev=1.6); o = union(o, lip)
    # finger grooves cut into the front of the well, a sunk field on each side
    o = cut(o, *[box(0, y, 111 + (y + 34) * .22 + 2.0, 21, 3.0, 4, G) for y in (-34, -28.5, -23, -17.5)])
    for s in (-1, 1):
        o = cut(o, slab([(68.5, -37, 3), (104, -37, 3), (110, -8, 14), (127, 13, 6), (127, 25, 3), (68.5, 25, 3)], 3, G, s * 16.8, seg=3, bev=.5, bseg=1))
        o = union(o, *[slab(rounded(rect(71.5, y, 101.5, y + 3, 1.4), 3), 1.6, G, s * 15.3, bev=.4, bseg=1) for y in (-34, -27, -20)])
    # hollow well with a funnel
    o = cut(o, box(0, -10, 86.3, 22.6, 70, 40.2, G, r=2), hull([(s * x, y, f) for s in (-1, 1) for x, y, f in [(11.3, -40, 66), (11.3, -40, 106.5), (14, -52, 63), (14, -52, 109.4)]], G))
    out = [o]
    out.append(slab([(12, 3), (12.4, -27, 7.5), (18, -33.6, 7), (64, -33.8, 3), (64, -29.6), (20.6, -29.6, 5), (16.4, -25, 5), (16.2, 3)], 12.6, G, seg=4, bev=1.2))
    grips = grip([(8, -36.4, 13.6, 12.4, 4), (2, -37, 13.8, 12.8, 3.4), (-6, -36.9, 13.2, 13.4, 3), (-14, -37.8, 9.8, 13.9, 2.7), (-24, -39.6, 5.4, 14.2, 2.6), (-36, -41.8, -.8, 14.4, 2.5), (-50, -44.6, -3.0, 14.4, 2.5), (-64, -47.6, -5.4, 14.2, 2.6), (-80, -50.6, -9.8, 14, 2.7), (-92, -53, -13.8, 14, 2.9), (-97, -53, -15.4, 14, 3.1), (-99.6, -50.8, -17.4, 12.6, 3.1)], G, 'pineGrip', groove=(1.0, -22, -84, 20))
    out += [grips, slab(rounded(rect(-49, -101.4, -20.5, -98.8, 1.2)), 21, 'poly', bev=.6, bseg=1), screw(0, -101.2, -34, 3.4, 'brass', -1, 1, 'y', 'slot', 14)]
    for s in (-1, 1):
        lever = slab([(-5, -3.9, 3), (6, -2.8, 2), (17, -2, 1.6), (18, 2.2, 2), (6, 3, 2), (-5, 3.9, 3)], 3.2, 'darkSteel', 0, seg=3, bev=.8, bseg=1); lever = cut(union(lever, pin(-2, 1.7, 0, 0, 5.2, 'darkSteel', 20, .5)), *[slab(rect(f, -4, f + .9, 4), 2, 'darkSteel', 1.9) for f in (9.5, 11.8, 14)])
        out.append(move(flip(lever) if s < 0 else lever, s * 14.6, -6, 16.5, rx=14))
        for f, y, r in ((36, 14, 2.3), (12.5, 13, 2.3), (-52, 24, 3.2)): out.append(cut(pin(s * 11, s * (13.4 + .1 * (y - 13)), y, f, r, 'darkSteel', 14, .4), pin(s * 13, s * 16, y, f, r * .42, 'darkSteel', 8, 0)))
    out.append(cut(slab([(55.8, -13, 2), (60.4, -13, 2), (61, 5, 2), (55, 5, 2)], 33, 'darkSteel', seg=3, bev=1, bseg=1), *[box(0, y, 55.4, 26, 1, 1.4, 'darkSteel') for y in (-10, -7.4, -4.8)]))
    out.append(ringx(-1, [(12, 0), (12, 4.6), (16.8, 4.6), (17.4, 4), (17.4, 0)], 'darkSteel', 12, 56.5, 18))
    return out

def handguard():
    """The candy cane: a lacquered shroud with vents over the barrel, on a green lower half with a hand stop."""
    sec = rounded(sym([(18.6, 35.6), (18.8, 62, 11), (15.6, 76.2, 4)]), 5)
    o = prism(sec, 153, 256.5, 'candy', 'f'); o = bevel(o, .8, 1, 50)
    o = cut(o, prism(rounded(sym([(15.6, 30), (15.6, 62, 10), (13, 72.6, 3)]), 3), 140, 270, 'candy', 'f'))
    rows = [(62.4, 164, 5, 21, 14.6, 7.4), (47.6, 174.5, 4, 21, 14.6, 7.4)]
    for y, f0, n, p, L, h in rows:
        o = cut(o, join([slab(slot(f0 + i * p - L / 2, f0 + i * p + L / 2, y, h, 4), 60, 'candy') for i in range(n)]))
    out = [bevel(o, .5, 1, 55)]
    # inner tube so the vents show metal, not daylight; brass rings at both ends of the shroud
    out.append(cut(rod(0, BY, 152, 257, 13.6, 'darkSteel', 24), rod(0, BY, 150, 262, 12.4, 'dark', 24)))
    for a, b in ((150.6, 153.2), (256.4, 258.4)):
        q = prism(rounded(sym([(18.9, 34.8), (19.2, 62, 11), (15.9, 76.5, 4)]), 5), a, b, 'gold', 'f', bev=.4, bseg=1); out.append(cut(q, rod(0, BY, 140, 270, 13.4, 'gold', 24)))
    front = prism(rounded(rect(-17, 33.6, 17, 76.2, 7), 4), 258, 263.4, K, 'f', bev=1.4); front = cut(front, rod(0, BY, 250, 270, 12.2, K, 28)); out.append(front)
    for s in (-1, 1):
        for y in (39.5, 70): out.append(screw(s * 13.2, y, 263, 1.9, 'brass', 1, .9, 'f'))
    low = isect(prism(sym([(9, 0, 4), (15.4, 22, 5), (16.6, 40)]), 140, 270, G, 'f', seg=4), slab([(151, 24, 2), (216, 21, 26), (236, 5.4, 6), (248.5, 3.8, 5), (262.6, 31, 7), (262.6, 37), (151, 37)], 60, G, seg=5))
    low = bevel(low, 1.7, 2, 32); low = cut(low, *[box(0, 21.2 - i * .1, 162 + i * 6.2, 14, 4, 2.6, G) for i in range(8)]); out.append(low)
    for s in (-1, 1): out += [slab([(152, 34.6), (257, 34.6), (257, 38), (152, 38)], 2, K, s * 17.2), screw(s * 16.0, 30, 158, 2.4, 'brass', s, 1.0), screw(s * 16.0, 30, 246, 2.4, 'brass', s, 1.0)]
    return out

def barrel():
    out = [lathe([(120, 0), (120, 9.8), (268, 9.8), (272, 9.4), (274, 8.5), (285, 8.5), (285, 0)], 'darkSteel', y=BY, seg=26)]
    m = lathe([(275.6, 0), (275.6, 11.4), (276.6, 12.4), (280, 12.4), (281, 11.2), (283.4, 11.2), (284.4, 12.9), (303, 12.9), (304, 11.6), (306, 11.6), (307, 12.9), (312.6, 12.9), (314.6, 10.8), (314.6, 6.6), (313, 5.4), (290, 5.4), (290, 0)], K, y=BY, seg=36)
    out.append(cut(m, *spin(lambda i: box(0, 13.3, 293.8, 1.9, 2.4, 16.5, K), 16, BY)))
    return out

def sight():
    """Small dot sight. The opening is exactly where it was, so aiming does not move."""
    W = 'sight'; y0, y1 = 93.5, 128.6
    win = sym([(13.8, 98.5, 4), (15, 113.5, 9), (9.5, 125.2, 7.5)]); win = [(x, y, r) for x, y, r in win]
    h = prism(rounded(sym([(17.4, y0, 3), (18.5, 114, 12), (12, y1, 9)]), 4), WF - 15.5, WF + 15.5, W, 'f', bev=1.2)
    h = union(h, slab([(23, 84.4, 1), (69, 84.4, 1), (69, 93, 3), (65.5, 97, 3), (26.5, 97, 3), (23, 93, 3)], 29.4, W, seg=3, bev=1.1))
    # brow over the front lens and thin side rails that keep knocks off the glass
    h = union(h, prism(rounded(sym([(12, 119, 2), (17.6, 119, 3), (12.4, 130, 9)]), 3), WF + 4, WF + 19, W, 'f', bev=.9, bseg=1))
    for s in (-1, 1): h = union(h, slab([(34, 98, 2), (60, 98, 2), (57.5, 117, 5), (36.5, 117, 5)], 2.4, W, s * 18.2, seg=3, bev=.8, bseg=1))
    h = cut(h, prism(rounded(win, 5), 0, 90, W, 'f'))
    big = [(x * 1.075, 111.9 + (y - 111.9) * 1.075, r + 1) for x, y, r in win]; h = cut(h, prism(rounded(big, 5), WF - 20, WF - 12.9, W, 'f'), prism(rounded(big, 5), WF + 13.4, WF + 30, W, 'f')); h = bevel(h, .4, 1, 60)
    for s in (-1, 1): h = cut(h, slab([(39, 101, 2), (55, 101, 2), (53.6, 113, 3), (40.4, 113, 3)], 1.6, W, s * 19.8, seg=2))
    out = [h, cut(prism(rounded([(x * 1.04, 111.9 + (y - 111.9) * 1.04, r) for x, y, r in win], 4), WF + 9.8, WF + 11, 'dark', 'f'), prism(rounded([(x * .985, 111.9 + (y - 111.9) * .985, r) for x, y, r in win], 4), WF, WF + 20, 'dark', 'f'))]
    c = move(prism(knurl(7.9, .5, 22), 0, 4.6, 'graphite', 'f'), rz=-90); c = cut(union(c, ringx(1, [(4, 0), (4, 7), (5.2, 7), (6, 6.2), (6, 0)], 'graphite', 0, 0, 22)), box(5.8, 0, 0, 2, 1.7, 11, 'graphite')); out.append(move(c, 18.6, WF, 104.5))
    for d in (-6.2, 6.2): out.append(slab(rounded(rect(WF + d - 4, 102.6, WF + d + 4, 109, 1.6), 3), 2.2, 'rubber', -19.6, bev=.7, bseg=1))
    out.append(slab([(26, 78.6, 1.5), (66, 78.6, 1.5), (66, 87, 2), (62, 90, 2), (30, 90, 2), (26, 87, 2)], 5.2, W, 12.6, seg=2, bev=.8, bseg=1)); out.append(slab([(26, 78.6, 1.5), (66, 78.6, 1.5), (66, 88, 2), (26, 88, 2)], 4.0, W, -12.4, seg=2, bev=.7, bseg=1))
    for f in (36, 56): out += [move(prism(rounded(ngon(6, 4.5), 1), 0, 3, 'darkSteel', 'f', bev=.5, bseg=1), 15.2, 0, 0, 0) if False else move(move(prism(rounded(ngon(6, 4.5), 1), 0, 3, 'darkSteel', 'f', bev=.5, bseg=1), rz=-90), 15.2, f, 84.4), pin(18, 19.6, 84.4, f, 2, 'darkSteel', 12, .3)]
    for s in (-1, 1): out.append(screw(s * 8.4, 97, 27.6, 1.5, 'darkSteel', 1, .6, 'y'))
    return out

def stock():
    p = slab([(-232, 76, 6), (-218, 77, 5), (-214.6, 45, 12), (-218.6, -30, 40), (-227.5, -48.4, 6), (-236.4, -46, 5), (-231, 10, 60)], 45, K, seg=4, bev=2.4)
    p = cut(p, slab([(-240, 44, 5), (-205, 44, 5), (-205, 4, 5), (-240, 4, 5)], 21, K, seg=3), *[box(s * 23, 24, -224, 3, 40, 5, K, .6, 1) for s in (-1, 1)])
    out = [p]
    for s in (-1, 1): out += [slab([(-229, 50.4, 3), (-208, 50.4, 3), (-206, 58, 3), (-208, 65.6, 3), (-229, 65.6, 3)], 9, K, s * 20.6, seg=3, bev=1.2, bseg=1), screw(s * 25.1, 58, -214.6, 2.6, 'brass', s, 1)]
    pad = slab([(-238.8, 73.6, 4), (-230.6, 75.4, 1), (-229.6, 10, 60), (-234.6, -45.4, 1), (-242.4, -43, 4), (-237.6, 10, 60)], 42, 'rubber', seg=4, bev=2.2); out.append(cut(pad, *[box(0, y, -238.6 - (3 if y < -20 else 0) + (0 if y < 40 else -.6), 50, 1.8, 4, 'rubber') for y in range(-38, 72, 8)]))
    # sling loop with a sleigh bell, on the left of the latch block
    out.append(cut(slab([(-81, 40.4, 3), (-67, 40.4, 3), (-67, 49.6, 3), (-81, 49.6, 3)], 3, 'gold', -22, seg=3, bev=.8, bseg=1), slab(slot(-78, -70, 45, 4, 4), 8, 'gold', -22))); out.append(slab([(-79, 48), (-69, 48), (-69, 51.6), (-79, 51.6)], 3, 'gold', -22))
    out.append(bell(-23.4, 43.6, -74, 6.6))
    return out

def body(): return upper() + lower() + handguard() + barrel() + sight() + stock()
def trigger():
    t = slab([(30, 6), (30.8, -7), (28.4, -17, 9), (31.2, -26.4, 1.5), (34.6, -26.6, 1.6), (33.6, -17, 10), (36.8, -6, 4), (39.4, 6)], 7, 'gold', seg=5, bev=1.3)
    return [cut(t, *[slab(rect(26, y, 29.9 + (abs(y + 15) * .08), y + .8), 4.4, 'gold') for y in (-20, -17, -14, -11)])]
def handle():
    b = slab([(133.8, 64, 1), (146.2, 64, 1), (146.2, 69, 1), (133.8, 69, 1)], 9.4, 'darkSteel', -17.1, bev=.5, bseg=1)
    k = prism(knurl(5.4, .55, 18), 0, 10, 'gold', 'f'); k = union(k, lathe([(-1.6, 0), (-1.6, 3.6), (-1, 3.6), (0, 4.6), (.8, 4.6), (.8, 0)], 'gold', seg=18), lathe([(9.4, 0), (9.4, 4.8), (10.4, 5.6), (12.6, 5.6), (13.8, 4.4), (14.2, 0)], 'gold', seg=20))
    inlay = lathe([(14, 0), (14, 3.0), (14.7, 2.4), (15, 0)], 'jewel', seg=16)
    return [b] + [move(move(q, rx=-7), -20.4, 140, 66.5, rz=90) for q in (k, inlay)]
def bolt():
    b = lathe([(44, 0), (44, 13.8), (45, 14.7), (89, 14.7), (90, 13.8), (90, 11), (97, 11), (98, 10.2), (98, 0)], 'steel', y=BY + .8, seg=32)
    b = cut(b, slab(slot(56, 70, 52, 4.4, 4), 3, 'steel', 14.6), slab(rect(74, 57, 92, 62.4), 2.4, 'steel', 14.4), *[move(box(14.6, 0, 48 + i * 3.4, 1.8, 10, 1.5, 'steel'), 0, 0, BY + .8) for i in range(3)])
    return [b, box(12.6, 59.8, 83, 1.5, 3.6, 15, 'darkSteel', .3, 1)]
def mag(more=0):
    """more: mm longer than the standard one."""
    o = slab([(67, -166 - more, 1.5), (105.5, -166 - more, 3), (105.5, 5.6, 2), (67, 5.6, 2)], 21.4, K, seg=3, bev=2.4)
    for s in (-1, 1):
        o = cut(o, *[slab(rounded(rect(a, -160 - more, a + 4.6, -50, 2), 3), 1.8, K, s * 11, bev=.3, bseg=1) for a in (75.6, 92.8)], *[pin(s * 9, s * 14, -66 - i * 15.5, 86.7, 2.5, K, 14, 0) for i in range(6 + int(more / 15.5))])
    o = cut(o, box(0, 4, 85, 15.6, 9, 33, K, r=2), slab([(78, 3, 5), (108, 3), (108, 12), (78, 12)], 30, K, seg=3))
    out = [o, box(0, 1.6, 85, 15.4, 2.4, 31, 'pinePoly', .5, 1)]
    for s in (-1, 1): out += [pin(s * 8.4, s * 9.7, -66 - i * 15.5, 86.7, 2.4, 'brass', 12, .6) for i in range(6 + int(more / 15.5))]
    for x, y in ((-3.4, 8.2), (3.4, 4.6)):
        out += [lathe([(70, 0), (70, 4), (70.6, 4.8), (72, 4.8), (72.6, 4.2), (73.4, 4.2), (74, 4.9), (89.6, 4.8), (89.6, 0)], 'brass', x, y, 16), lathe([(89.4, 0), (89.4, 4.5), (93.5, 4.2), (97, 3), (100, 1.3), (101, 0)], 'copper', x, y, 14)]
    p = slab([(63.8, -174.6 - more, 3), (108.6, -174.6 - more, 5), (108.6, -164.4 - more, 2), (63.8, -164.4 - more, 2)], 25.6, 'cranberry', seg=3, bev=1.8); p = cut(p, *[slab(slot(70, 103, -169.4 - more, 2.6, 4), 1.6, 'cranberry', s * 12.9) for s in (-1, 1)]); out.append(p)
    return out
PARTS = {'body': body, 'trigger': trigger, 'handle': handle, 'bolt': bolt, 'mag': mag}
MOVES = {'handle': slide(-72), 'bolt': slide(-40), 'mag': slide(0, -60)}

def lite():
    o = [prism(sym([(15.4, 31.5), (17.6, 36), (17.6, 60), (10.6, 77)]), -78, 151, K, 'f'), prism(sym([(8, 76), (10.4, 81), (9, 84.6)]), -70, 262, K, 'f'), box(0, 54, -80, 33, 43, 7, K)]
    o += [slab([(-73, 22), (-41, 4), (66, -1), (66, 33), (-73, 33)], 26, G), slab([(62.5, -44), (109.5, -44), (120, -8), (144.5, 17), (144.5, 33), (62.5, 33)], 31.4, G), box(0, -45, 86, 34.6, 8, 52, G), slab([(12, 3), (13, -28), (19, -33.6), (64, -33.6), (64, -29.6), (20, -29.6), (16.2, 3)], 12, G)]
    R = [[(u, (f + b) / 2 + v, y + v * .1) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, 12)] for y, b, f, w in [(8, -36, 13.6, 12.4), (-14, -37.8, 9.8, 13.9), (-36, -42, -.8, 14.4), (-92, -53, -13.8, 14), (-100, -51, -17, 12.6)]]; o.append(loft(R, 'pineGrip'))
    o += [striped([(p[0], p[1]) for p in sym([(18.6, 35.6), (18.8, 54), (18, 66), (12, 76.2)])], 152, 257, 30, 3, cy=52), prism(sym([(17, 33.6), (17, 62), (12, 76)]), 257, 263, K, 'f'), prism(sym([(19, 35), (19, 62), (12.6, 76.6)]), 150, 153, 'gold', 'f'), slab([(151, 24), (216, 21), (236, 5), (249, 4), (262, 31), (262, 37), (151, 37)], 30, G)]
    o += [lathe([(262, 0), (262, 9.8), (276, 9.8), (276, 0)], 'darkSteel', 0, BY, 10), lathe([(275, 0), (275, 12.6), (313, 12.6), (314.6, 10.6), (314.6, 5), (300, 0)], K, 0, BY, 12)]
    h = prism(sym([(17.4, 93), (18.5, 114), (12, 128.6)]), 30.5, 61.5, 'sight', 'f'); o += [cut(h, prism(sym([(13.8, 98.5), (15, 113.5), (9.5, 125.2)]), 0, 90, 'sight', 'f')), slab(rect(23, 84, 69, 97), 29, 'sight'), box(20.6, 104.5, WF, 5, 15, 15, 'graphite')]
    for s in (-1, 1): o += [slab(rect(-216, 54, 38, 62), 5, 'darkSteel', s * 20.6), slab(rect(-86, 50.6, -60, 65.4), 8.4, K, s * 21)]
    o += [slab([(-232, 76), (-218, 77), (-214.6, 45), (-218.6, -30), (-227.5, -48), (-236, -46), (-231, 10)], 45, K), slab([(-238.8, 73.6), (-231, 75.4), (-230, 10), (-235, -45.4), (-242.4, -43), (-237.6, 10)], 42, 'rubber')]
    o += [slab(rect(50, 47, 92, 65.5), 1.4, 'steel', 18), slab(rect(60, 63.4, 149, 69.6), 1.2, 'dark', -18.4), slab([(30, 6), (29, -18), (32, -26), (35, -17), (39, 6)], 6, 'gold'), ringx(-1, [(16, 0), (16, 4.8), (34, 5.6), (34, 0)], 'gold', 66.5, 140, 8), move(lathe([(-6, 0), (-4, 5.4), (4, 5.4), (6, 0)], 'gold', seg=8), -23.4, -74, 34)]
    o += [slab(rect(67, -166, 105.5, -40), 21.4, K), slab(rect(63.8, -174.6, 108.6, -164.4), 25.6, 'cranberry')]
    return o

def share(c, n, mat):
    """How sharp each spot needs to be: most for what sits in front of the player's eye."""
    x, f, y = c; r = math.hypot(x, y - BY); w = 1.0
    if mat == 'dark': return .25
    if mat == 'black' and -58 < f < 152 and r < 15.7: return .25               # bolt tunnel
    if 140 < f < 258 and r < 15.8 and mat != 'black': return .3 if mat == 'darkSteel' else .45
    if mat == G and 60 < f < 112 and abs(x) < 12 and -44 < y < 24: return .3    # inside of the magazine well
    if f < -90: w = .55
    elif y > 84: w = 1.9 if n.y < -.4 else 1.5
    elif y > 74: w = 1.5
    elif y < -50: w = .7
    elif f < 160 and x < 0: w = 1.35
    if n.z < -.6: w *= .6
    if n.x > .8 and x > 12 and mat not in ('sight', 'rubber'): w *= .74          # the right side is only seen when the gun is turned over
    return w

if __name__ == '__main__': run('smg', PARTS, lite, share, (upper, lower, handguard, barrel, sight, stock, trigger, handle, bolt, mag, lite), MOVES)
