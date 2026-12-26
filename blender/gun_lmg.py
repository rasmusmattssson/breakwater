# Bellringer 100, the belt-fed light machine gun, sleigh edition.   blender -b --factory-startup -P blender/gun_lmg.py -- count travel | bake size=1024
# Black pressed steel, a red lacquered heat shield, sleigh bells on a leather strap, striped legs, and the belt in a gift tin.
# The cover on top opens round a hinge in front (y 74, f 176) and carries the rail (top y = 88), so its sight goes up with it. `round` is one round with its link:
# the game draws the belt from copies of it (belt in src/weapons/guns/lmg-blender.js). Comes without a sight, see fit.js.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY, K, RED, TIN = 56, 'black', 'cranberry', 'pinePoly'
FEED = (84, 152)          # where the belt goes in, along the gun
AWAY = {'cover': 760, 'round': 1010}      # these two are painted apart from the gun, so nothing shades them that is not there when you see them

def receiver():
    o = isect(prism(sym([(12, 3, 3), (18.6, 9, 4), (18.6, 70, 3), (15, 78, 3)]), -70, 250, K, 'f', seg=5),
              slab([(-62, 24, 8), (-46, 12, 10), (50, 8, 3), (54, 3, 3), (238, 3, 6), (244, 12, 4), (244, 78), (-48, 78, 12), (-62, 64, 10)], 60, K, seg=6)); o = bevel(o, 1.2, 2, 34)
    # room for the cover, the feedway from the left, the bolt, the port on the right, the slot for the handle on the left
    o = cut(o, box(0, 90, 91, 60, 40.4, 172.6, K), box(-14, 76, (FEED[0] + FEED[1]) / 2, 62, 25, FEED[1] - FEED[0], K, .8, 1), rod(0, BY - 6, -44, 236, 12.6, 'dark', 36))
    o = cut(o, slab(rounded(rect(92, 38, 150, 56, 4), 4), 20, K, 19), slab(slot(164, 241, 36, 6.4, 4), 13, K, -18.6), rod(0, BY, 200, 260, 13.2, 'dark', 32))
    # pressed ribs and sunk panels that keep thin plate stiff
    for s in (-1, 1):
        o = cut(o, slab(rounded([(-46, 48, 4), (76, 48, 4), (76, 66.4, 3), (-46, 66.4, 6)], 4), 1.6, K, s * 18.9, bev=.4, bseg=1), slab(slot(176, 236, 22, 5, 5), 1.8, K, s * 18.6, bev=.5, bseg=1), slab(slot(176, 236, 13, 3.4, 5), 1.6, K, s * 18.6, bev=.5, bseg=1))
    out = [o]
    # rivets in two rows, the hinge of the cover, pins
    for s in (-1, 1):
        for f, y in [(q, 42) for q in (-50, -25, 0, 25, 50, 74)] + [(q, 13.4) for q in (0, 25, 50, 80, 110, 140, 162)] + [(q, 72.6) for q in (188, 204, 220, 236)] + [(q, 28.6) for q in (182, 206, 230)]: out.append(ringx(s, [(18.2, 0), (18.2, 2.5), (19.1, 2.2), (19.7, 1.2), (19.8, 0)], 'darkSteel', y, f, 12))
        for f, y in ((-48, 30), (18, 20)): out.append(cut(pin(s * 15, s * 19.8, y, f, 3.9, 'brass', 20, .6), pin(s * 19, s * 21, y, f, 1.6, 'darkSteel', 10, 0)))
        out += [slab([(168, 68, 2), (184, 68, 2), (183, 76, 5), (176, 80.4, 6), (169, 76, 5)], 4, K, s * 17.4, seg=5, bev=.7), ringx(s, [(18.4, 0), (18.4, 4.2), (20.6, 4.2), (21.4, 3.4), (21.4, 0)], 'gold', 74, 176, 20)]
    out.append(pin(-19, 19, 74, 176, 2.6, 'steel', 16, .3))
    # the tray: a polished floor with grooves, and a lip that leads the belt in from the side
    t = box(-3.5, 63, 118, 31, 2.6, 67.4, 'steel', .4, 1); out.append(cut(t, *[box(-3.5, 64.6, 118 + q, 40, 1.6, 2.2, 'steel') for q in (-26, -13, 0, 13, 26)]))
    lip = prism(rounded([(-17.6, 64.3, .4), (-22, 63.8, 3), (-28.6, 59, 4), (-31, 53, 1), (-29, 52.6, .6), (-26.6, 57.4, 4), (-21.4, 61.4, 3), (-17.6, 61.7, .4)], 4), FEED[0] + 1, FEED[1] - 1, 'steel', 'f', bev=.5, bseg=1); out.append(lip)
    for f in (FEED[0] + 3, FEED[1] - 3): out.append(slab([(f - 1.5, 44), (f + 1.5, 44), (f + 1.5, 63), (f - 1.5, 63)], 9, K, -22.6, bev=.5, bseg=1))
    # rim round the port with a dust lid that hangs open
    r = slab(rounded(rect(89, 35.4, 153, 58.6, 5.6), 5), 2.4, K, 18.6, bev=.8, bseg=1); out.append(cut(r, slab(rounded(rect(92, 38, 150, 56, 4), 4), 20, K, 19)))
    out += [move(slab(rounded(rect(93, -17, 149, 0, 3), 4), 1.8, K, 0, bev=.5, bseg=1), 21.2, 0, 34.6, ry=-14), rod(20.2, 34.8, 91, 151, 1.6, 'darkSteel', 10)]
    # safety button, guard, the shelf the tin hangs on
    out.append(cut(pin(-20.6, 20.6, 22, 40, 4, 'darkSteel', 20, .6), pin(-22, -19.6, 22, 40, 2.4, 'candyRed', 14, 0))); out.append(ringx(-1, [(19.6, 0), (19.6, 2.3), (20.2, 2.3), (20.2, 0)], 'candyRed', 22, 40, 14))
    out.append(slab([(8, 12), (7, -20, 8), (13, -33.4, 9), (48, -34.6, 6), (56.4, -30, 5), (57, 0), (53, 0), (52.6, -27.6, 4), (47, -30.6, 5), (15.8, -29.6, 7), (10.8, -19, 7), (12, 12)], 12, K, seg=5, bev=1.2))
    for s in (-1, 1): out.append(cut(slab([(70, 6, 2), (162, 6, 2), (160, -2.6, 2), (72, -2.6, 2)], 3, K, s * 12.4, bev=.6, bseg=1), *[slab(slot(80 + i * 26, 96 + i * 26, 1, 3, 4), 8, K, s * 12.4) for i in range(3)]))
    return out

def pistolgrip():
    return [grip([(12, -36, 13.0, 13.4, 3.6), (3, -36.4, 13.4, 13.6, 3.4), (-6, -37.8, 11.8, 13.9, 3), (-16, -39.4, 7.8, 14.4, 2.7), (-28, -41.4, 3, 14.8, 2.6), (-40, -43.6, -.4, 14.9, 2.5), (-54, -45.9, -2.6, 14.8, 2.5), (-68, -48.6, -5.4, 14.7, 2.5), (-84, -51.4, -9, 15, 2.6), (-96, -53.6, -12.4, 15.4, 2.8), (-101, -53, -14, 14, 2.8)],
                 'poly', 'gingerGrip', groove=(1.1, -14, -72, 19.5), panel=(4, -3), edge='gold', rim=.7)]

def stock():
    beam = lambda R, m='poly': loft([[(u, f, v) for u, v in super_ring(0, (a + b) / 2, w, (a - b) / 2, p, 44)] for f, a, b, w, p in R], m)
    o = beam([(-48, 72, 14, 16.4, 5), (-62.6, 72.4, 14.6, 17.4, 4.4), (-70, 72.6, 16, 18, 3.8), (-84, 72, 20, 17.4, 3.2), (-104, 70.6, 23, 16.4, 3), (-134, 69.4, 21, 16.2, 3), (-170, 68, 10, 16.8, 3), (-210, 66, -8, 17.4, 3.1), (-250, 64, -28, 17.8, 3.3), (-290, 62, -45, 18, 3.6), (-316, 60.6, -52, 18, 3.9)])
    # a slot that saves weight, ribs where the shoulder hand would hold, a lacquered panel with gold piping on each side
    o = cut(o, slab([(-176, 2, 5), (-150, 13, 7), (-132, 16, 5), (-142, 8, 6), (-170, -5, 6), (-196, -16, 5)], 60, 'poly', seg=5, bev=1.6), *[slab(slot(-104 - i * 7, -101 - i * 7, 47, 26, 3), 1.6, 'poly', s * 17) for i in range(4) for s in (-1, 1)])
    P = [(-300, 48, 8), (-300, -34, 8), (-262, -18, 14), (-206, 12, 12), (-160, 26, 12), (-156, 50, 8)]
    for s in (-1, 1):
        o = cut(o, slab(P, 4, 'poly', s * 18.6, seg=6))
    out = [o]
    for s in (-1, 1): out += [slab(P, 3.4, RED, s * 16.0, seg=6, bev=.9), wire([(s * 17.5, y, f) for f, y in rounded([(f, y, r) for f, y, r in P], 5)], .85, 'gold', 6, 1, True)] + [screw(s * 17.6, y, f, 3, 'brass', s, 1.1) for f, y in ((-288, 38), (-170, 40))]
    pad = slab([(-338, -55, 7), (-320, -56.4, 1.5), (-320, 62, 1.5), (-336, 60.6, 9), (-333, 4, 70)], 36, 'rubber', seg=6, bev=4.6, bseg=3)
    out += [cut(pad, *[box(0, y, -334.6, 60, 2.2, 4, 'rubber') for y in range(-44, 56, 9)]), slab([(-321, -55, 3), (-315.6, -54, 1), (-315.6, 61.6, 1), (-321, 61.6, 3)], 36.4, 'brass', bev=.7, bseg=1)]
    # carrying strap ring
    out += [pin(-5, 5, -38, -272, 4.4, 'darkSteel', 14, .6), wire([(-7, -38, -272), (-8.4, -48, -272), (0, -55, -272), (8.4, -48, -272), (7, -38, -272)], 1.3, 'darkSteel', 8, 4)]
    return out

def handguard():
    """Black grip below, red heat shield above with long holes and small stars, a gold ring at each end."""
    low = isect(prism(sym([(11, 17, 7), (20.4, 25, 8), (22.6, 44, 8), (22, 55, 1)]), 247, 432, 'poly', 'f', seg=5), slab([(247, 14, 2), (418, 17, 22), (432, 29, 6), (432, 55), (247, 55)], 80, 'poly', seg=6)); low = bevel(low, 1.6, 3, 38)
    low = cut(low, *[slab(rounded([(264 + i * 21, 21, 2), (271 + i * 21, 21, 2), (274 + i * 21, 48, 2), (267 + i * 21, 48, 2)], 3), 3.6, 'poly', s * 22.4, bev=.6, bseg=1) for i in range(7) for s in (-1, 1)], *[box(0, 17, 268 + i * 21, 16, 3, 6, 'poly', .6, 1) for i in range(7)])
    a, b = sym([(22.6, 54.6, .5), (22.6, 62, 13), (11.4, 78.6, 11)]), sym([(20.4, 40, .5), (20.4, 61, 11), (10.6, 76.4, 10)])
    top = cut(prism(rounded(a, 6), 247, 432, RED, 'f', bev=.7, bseg=1), prism(rounded(b, 6), 240, 440, RED, 'f'))
    holes = [move(slab(slot(-13, 13, 0, 7.4, 6), 40, RED, 20), 0, 277 + i * 42, 66, ry=-q) for i in range(4) for q in (24,)] + [move(slab(slot(-13, 13, 0, 7.4, 6), 40, RED, -20), 0, 277 + i * 42, 66, ry=q) for i in range(4) for q in (24,)]
    holes += [prism(rounded(rect(-3.7, 264 + i * 42, 3.7, 290 + i * 42, 3.6), 5), 60, 100, RED, 'y') for i in range(4)]
    star = lambda f, s: move(slab([(math.sin(k * math.pi / 5) * (4.4 if k % 2 == 0 else 1.9), math.cos(k * math.pi / 5) * (4.4 if k % 2 == 0 else 1.9)) for k in range(10)], 30, RED, s * 20), 0, f, 66, ry=-s * 24)
    top = cut(top, *holes, *[star(298 + i * 42, s) for i in range(3) for s in (-1, 1)]); out = [low, top]
    def ring(f0, f1, g): return cut(isect(prism(rounded(sym([(11, 17 - g, 7), (20.4 + g, 25, 8), (22.6 + g, 44, 8), (22.6 + g, 62, 12), (11.4 + g, 78.6 + g, 11)]), 5), f0, f1, 'gold', 'f', bev=.5, bseg=1), box(0, 56, (f0 + f1) / 2, 90, 76, 40, 'gold')), rod(0, BY, f0 - 9, f1 + 9, 12, 'gold', 28), rod(0, 30, f0 - 9, f1 + 9, 6.4, 'gold', 20))
    return out + [ring(244, 248.4, .8), cut(ring(429, 434, .5), box(0, 14, 431, 60, 24, 20, 'gold'))]

def barrel():
    b = lathe([(204, 0), (204, 13), (250, 13), (252, 11.4), (440, 10.4), (560, 9.6), (640, 9.2), (640, 0)], 'blued', y=BY, seg=36)
    gas = lathe([(236, 0), (236, 6), (498, 6), (500, 5), (500, 0)], 'steel', y=30, seg=22); out = [b, gas]
    # gas block, and on it the tower that carries the front sight as high as the rail
    g = union(rod(0, BY, 462, 496, 15, K, 32, 1), box(0, 38, 479, 17, 26, 34, K, 2, 2, 3), rod(0, 30, 462, 508, 9.6, K, 24, 1)); g = cut(g, *[box(s * 16, 40, 479, 8, 3, 24, K, .8, 1) for s in (-1, 1)]); out.append(g)
    t = slab([(464, 66, 1), (494, 66, 1), (491, 80, 3), (491, 82), (465, 82), (465, 80, 3)], 13, K, seg=4, bev=1.2); out += [cut(t, slab([(471, 68, 2), (486, 68, 2), (485, 76, 2), (472, 76, 2)], 30, K, seg=4)), rail(465, 491, K, 79.5, 8.5, foot=1)]
    out.append(cut(lathe([(507, 0), (507, 6.6), (508, 7.6), (516, 7.6), (517.4, 6.4), (517.4, 0)], 'brass', y=30, seg=24), *spin(lambda i: box(0, 7.6, 515, 2.2, 2.4, 5, 'brass'), 8, 30)))
    # carrying handle, folded down to the right, wrapped in leather
    out.append(wire([(13, 62, 232), (30, 66, 236), (37, 64, 250), (38.4, 63, 300), (38.4, 63, 344)], 3.1, 'darkSteel', 12, 6)); L = [(296, 0), (296, 5.2), (298, 6.6), (341, 6.6), (344, 5.2), (344, 0)]
    out.append(lathe(L, 'gingerGrip', 38.4, 63, 20)); out += [lathe([(f - 1.6, 0), (f - 1.6, 7), (f + 1.6, 7), (f + 1.6, 0)], 'gold', 38.4, 63, 20) for f in (295.4, 345.4)]
    return out

def hider():
    """A cone like the mouth of a bell, with a gold lip."""
    m = lathe([(632, 0), (632, 11.6), (633, 12.4), (646, 12.4), (647, 11), (652, 10.6), (668, 11.4), (684, 13.4), (698, 16.6), (706, 19), (706, 16.6), (690, 11.6), (668, 6.4), (668, 0)], K, y=BY, seg=44)
    m = cut(m, *spin(lambda i: box(0, 12.8, 639.6, 4, 2.4, 9, K, .6, 1), 10, BY), *spin(lambda i: slab(slot(660, 688, 0, 4.4, 5), 14, 'dark', 13), 6, BY, a0=60)); return [m, hoop([(704.4, 16.4), (704.4, 19.3), (705.4, 20.4), (708, 20.6), (709.4, 19.6), (709.4, 17), (704.4, 16.4)], 'gold', y=BY, seg=48)]

def legs():
    """Two striped legs folded forward under the barrel, with small rubber boots."""
    out = [cut(union(rod(0, BY, 518, 536, 14.4, K, 30, 1), box(0, 40, 527, 30, 13, 16, K, 2.4, 2)), rod(0, BY, 500, 550, 9.6, K, 28)), pin(-19, 19, 38, 527, 3.6, 'darkSteel', 16, .5)]
    for s in (-1, 1):
        ring = lambda r: [(math.sin(i / 16 * 2 * math.pi) * r, math.cos(i / 16 * 2 * math.pi) * r) for i in range(16)]
        a = [striped(ring(4.7), 8, 118, 30, 2), lathe([(-7, 0), (-7, 4.4), (-5, 6.2), (9, 6.2), (10, 5.4), (10, 0)], 'darkSteel', seg=18), lathe([(116, 0), (116, 5.6), (117, 6.2), (124, 6.2), (125, 5.6), (125, 0)], 'gold', seg=20), lathe([(124, 0), (124, 4.4), (146, 4.2), (146, 0)], 'steel', seg=16),
             lathe([(144, 0), (144, 5.6), (146, 6.8), (158, 7.2), (161.6, 6), (162, 0)], 'rubber', seg=20)]
        out += [move(q, s * 15.6, 529, 37, rx=-1.4, rz=-s * 1.6) for q in a]
    return out

def dressing():
    """Sleigh bells: five on a riveted strap along the left side, and a ring of six round the barrel."""
    y = 34.4; out = [slab(rounded(rect(-44, y - 5, 76, y + 5, 4.6), 6), 2.2, 'gingerGrip', -19.9, bev=.6, bseg=2)]
    out += [wire([(-21.2, y + q, -40), (-21.2, y + q, 72)], .5, 'cream', 6, 1) for q in (-3.6, 3.6)]
    for i, f in enumerate((-30, -6, 18, 42, 66)):
        out += [ringx(-1, [(20.8, 0), (20.8, 3.4), (21.8, 3.2), (22.4, 1.8), (22.5, 0)], 'gold', y, f, 16), bell(-26.6, y - .6, f, 6.5, 'gold', (6, -5, 3, -4, 7)[i]), wire([(-21.8, y + .6, f), (-24.6, y + 1.2, f), (-26.8, y - .6, f), (-26.4, y - 3, f)], .8, 'darkSteel', 6, 3)]
    C = [(math.sin(a) * 11.6, BY + math.cos(a) * 11.6, 566) for a in (i / 18 * 2 * math.pi for i in range(18))]; out.append(band(C, (0, 0, 1), 11, 2, 'gingerGrip', True))
    for i in range(6): a = math.radians(30 + i * 60); out.append(move(bell(0, 11, 0, 5.4, 'gold'), math.sin(a) * 18, 566, BY + math.cos(a) * 18, ry=math.degrees(a) + 180))
    return out

def body(): return receiver() + pistolgrip() + stock() + handguard() + barrel() + hider() + legs() + dressing()
def trigger(): return [slab([(29, 10), (29.8, -8), (27.4, -18, 9), (30.4, -26.6, 1.5), (33.8, -26.4, 1.6), (32.5, -18, 10), (35.4, -7, 4), (38, 10)], 7.2, 'gold', seg=5, bev=1.3)]
def handle():
    y = 36; b = slab([(225.8, y - 2.6, 1), (238.2, y - 2.6, 1), (238.2, y + 2.6, 1), (225.8, y + 2.6, 1)], 11, 'darkSteel', -19.4, bev=.5, bseg=1)
    k = union(prism(knurl(5.6, .5, 18), 0, 9, 'gold', 'f'), lathe([(-1.6, 0), (-1.6, 3.8), (-1, 3.8), (0, 5.2), (1, 5.2), (1, 0)], 'gold', seg=18), lathe([(8.6, 0), (8.6, 5), (9.8, 6.6), (12.6, 6.8), (14.4, 5.4), (15, 0)], 'gold', seg=22))
    return [b] + [move(move(q, rx=-7), -23.6, 232, y - .4, rz=90) for q in (k, lathe([(14.6, 0), (14.6, 3.6), (15.4, 3), (15.8, 0)], 'jewel', seg=16))]
def bolt():
    b = lathe([(56, 0), (56, 10.6), (57, 11.4), (146, 11.4), (147, 10.6), (147, 8.6), (160, 8.6), (161, 7.6), (161, 0)], 'steel', y=BY - 6, seg=36)
    return [cut(b, slab(slot(100, 126, 47, 5, 4), 3, 'steel', 11.2), slab(rect(132, 44, 146, 50), 3, 'steel', 11.2), *[box(12, 47, 88 + i * 3.6, 3, 12, 1.5, 'steel') for i in range(3)])]

def cover():
    """The lid of the feedway: ribs and a rail on top, levers and rollers underneath, a mouth on the left where the belt goes in."""
    F = AWAY['cover']; o = isect(prism(sym([(18.6, 70.3, 1.2), (18.6, 76.6, 4), (13.4, 82.4, 3)]), 5.4, 176, K, 'f', seg=5), slab([(5.4, 70), (5.4, 78, 4), (12, 83, 4), (166, 83, 4), (173, 78, 4), (173, 70)], 60, K, seg=5)); o = bevel(o, 1, 2, 34)
    o = cut(o, box(0, 71, 90, 30, 14.4, 156, K, 1, 1), box(-20, 71, sum(FEED) / 2, 30, 13.6, FEED[1] - FEED[0] - 1, K, .8, 1), box(18, 70, 121, 12, 8, 50, K, .8, 1), *[slab(slot(26 + i * 11, 30 + i * 11, 76, 7, 4), 1.6, K, s * 18.4) for i in range(4) for s in (-1, 1)])
    out = [o, rail(9, 163, K, 79.5, 8.5, foot=1.2)]
    # rim round the mouth, a red band on each shoulder, latch buttons, knuckle on the hinge
    rim = slab(rounded(rect(FEED[0] - 3.4, 69.6, FEED[1] + 3.4, 80, 3), 4), 1.8, 'gold', -18.6, bev=.5, bseg=1); out.append(cut(rim, box(-20, 71, sum(FEED) / 2, 30, 13.6, FEED[1] - FEED[0] - 1, 'gold', .8, 1)))
    for s in (-1, 1): out += [slab([(70 if s < 0 else 16, 72.4, 1), (78 if s < 0 else 90, 72.4, 1), (78 if s < 0 else 90, 77.4, 1), (70 if s < 0 else 16, 77.4, 1)], 1.2, RED, s * 18.6, bev=.3, bseg=1), cut(pin(s * 14, s * 22.4, 74.6, 11, 4.4, 'gold', 20, .7), *[box(s * 22.6, 74.6 + q, 11, 1.4, .8, 12, 'gold') for q in (-2, 0, 2)])]
    out.append(cut(union(rod(0, 0, -11.6, 11.6, 5.4, K, 24, .5), box(0, 3, 0, 12, 7, 23.2, K)), rod(0, 0, -20, 20, 2.8, K, 16))); move(out[-1], 0, 176, 74, rz=90)
    # inside: the feed lever, two rows of claws on springs, a roller
    lever = slab([(28, -4, 3), (34, 4, 3), (150, 9, 4), (156, 3, 4), (150, -3, 4), (40, -7, 4)], 2.4, 'steel', 0, seg=4, bev=.6); lever.data.transform(Matrix.Rotation(math.radians(90), 4, 'Y')); out.append(move(lever, 0, 0, 77.0))
    out += [rody(0, 34, 73, 78.4, 4.6, 'darkSteel', 20, .4), rody(6, 146, 72.4, 78.4, 3.8, 'brass', 18, .4)]
    for x, f in ((-9, 100), (-9, 136), (5, 100), (5, 136)): out.append(hull([(x - 5, 77.6, f - 6), (x + 5, 77.6, f - 6), (x - 5, 77.6, f + 6), (x + 5, 77.6, f + 6), (x + 4, 74.6, f - 5), (x + 4, 74.6, f + 5)], 'steel', .5, 1))
    return [move(q, 0, F, 0) for q in out]

def mag(more=0):
    """The belt's tin, wrapped like a present: fir green, a red ribbon both ways, a bow and a sprig of holly. The belt leaves through the slot on the left."""
    x, f, w, l = -8, 116, 66, 108; o = box(x, -57, f, w, 92, l, TIN, 2.4, 3, 7); lid = box(x, -19, f, w + 4, 17, l + 4, TIN, 1.6, 2, 8); out = []
    # pressed ribs, a rolled foot, hooks for the shelf
    o = cut(o, *[box(x + s * (w / 2), -64, f + q, 2.6, 62, 5, TIN, .8, 1) for s in (-1, 1) for q in (-40, 40)], *[box(x + q, -64, f + s * (l / 2), 5, 62, 2.6, TIN, .8, 1) for s in (-1, 1) for q in (-22, 22)]); out.append(o)
    lid = cut(lid, box(-36, -8, 118, 14.6, 14, 66, 'dark', 1.4, 2)); out += [lid, box(x, -101.4, f, w + 2.6, 4.4, l + 2.6, TIN, 1.4, 2, 7.4)]
    c = box(-36, -7.4, 118, 19, 9.4, 71, 'steel', 1, 2, 2.4); out.append(cut(c, box(-36, -7.4, 118, 14.6, 20, 66, 'steel', .6, 1)))
    out += [box(0, -6.4, 116, 21, 9.6, 84, 'darkSteel', 1, 1, 2), *[box(s * 8.6, -1.4, 116 + q, 3, 5, 12, 'steel', .6, 1) for s in (-1, 1) for q in (-28, 28)]]
    # ribbons: one round the middle, one along
    R = 'ribbon'; b = lambda g, q: cut(box(x, -54, f, w + g, 95 + g, q, R, .5, 1, 5), box(x, -54, f, w - 4, 91, q + 8, R)); out.append(cut(b(5.4, 15), box(-36, -7.4, 118, 21, 11, 74, R), box(0, -3, 116, 22, 9, 90, R)))
    h = cut(box(x, -58, f, w + 2.0, 13, l + 2.0, R, .5, 1, 7.6), box(x, -58, f, w - 4, 30, l - 4, R)); out.append(h)
    out.append(bow(x - w / 2 - 2.4, -56, f, 1.55, R, -1))
    leaf = lambda: slab([(0, 0), (3, 3.2, .8), (4.4, 7.4), (7.6, 4.8, 1.2), (11, 7.8), (13, 4.4, 1.2), (17, 5.6), (17.4, 2.4, 1), (23, 0), (17.4, -2.4, 1), (17, -5.6), (13, -4.4, 1.2), (11, -7.8), (7.6, -4.8, 1.2), (4.4, -7.4), (3, -3.2, .8)], 1.1, 'pine', seg=3, bev=.3, bseg=1)
    for a, e in ((24, 0), (156, .7), (-88, 1.4)): out.append(move(move(leaf(), rx=a), x - w / 2 - 9.4 - e, f, -48, ry=7))
    for a in range(3): out.append(lathe([(-3.6, 0), (-2.6, 2.6), (0, 3.6), (2.6, 2.6), (3.6, 0)], 'jewel', x - w / 2 - 12.6, 0, 14)); move(out[-1], 0, f + math.cos(a * 2.1) * 4.2, -48 + math.sin(a * 2.1) * 4.2)
    return out

def round_():
    """One round pointing forward with the steel link that ties it to the next one."""
    F = AWAY['round']
    o = [lathe([(-32, 0), (-32, 5.0), (-31.4, 5.5), (-30, 5.5), (-29.4, 4.7), (-28.4, 4.7), (-27.6, 5.5), (8, 5.2), (13, 3.7), (18, 3.6), (18, 0)], 'brass', seg=16), lathe([(17.8, 0), (17.8, 3.3), (24, 2.8), (29, 1.5), (31.6, .4), (32, 0)], 'copper', seg=14)]
    o += [hoop([(f, 5.2), (f, 6.2), (f + w, 6.2), (f + w, 5.2)], 'darkSteel', seg=16) for f, w in ((-21, 8), (-3, 6))] + [box(6.4, -3.4, -9.6, 8, 1.1, 14, 'darkSteel', .3, 1)]
    return [move(q, 0, F, 0) for q in o]

PARTS = {'body': body, 'trigger': trigger, 'handle': handle, 'bolt': bolt, 'cover': cover, 'mag': mag, 'round': round_}
MOVES = {'handle': slide(-58), 'bolt': slide(-54), 'mag': slide(0, -120)}

def lite():
    o = [isect(prism(sym([(12, 3), (18.6, 9), (18.6, 74), (13, 83)]), -62, 244, K, 'f'), slab([(-62, 24), (-46, 12), (54, 3), (240, 3), (244, 78), (170, 83), (6, 83), (-62, 70)], 60, K)), prism(sym([(7.7, 82), (10.4, 85), (8.6, 88)]), 9, 163, K, 'f')]
    ring = lambda f, a, b, w, n=10: [(u, f, v) for u, v in super_ring(0, (a + b) / 2, w, (a - b) / 2, 3.4, n)]
    o += [loft([ring(-56, 72, 15, 17), ring(-104, 70.6, 22, 16.4), ring(-170, 68, 10, 16.8), ring(-250, 64, -28, 17.8), ring(-316, 60.6, -52, 18)], 'poly'), slab([(-338, -54), (-317, -56), (-317, 62), (-336, 60)], 36, 'rubber')]
    for s in (-1, 1): o.append(slab([(-300, 48), (-300, -34), (-206, 12), (-158, 27), (-156, 50)], .8, RED, s * 17.8))
    R = [[(u, (f + b) / 2 + v, y + v * .1) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, 10)] for y, b, f, w in [(12, -36, 13, 13.4), (-16, -39.4, 7.8, 14.4), (-40, -43.6, -.4, 14.9), (-100, -53, -14, 14.6)]]; o.append(loft(R, 'gingerGrip'))
    o += [isect(prism(sym([(11, 17), (20.4, 25), (22.6, 44), (22.6, 55)]), 247, 432, 'poly', 'f'), slab([(247, 14), (418, 17), (432, 29), (432, 56), (247, 56)], 80, 'poly')), prism(sym([(22.6, 54), (22.6, 65), (11.4, 78.6)]), 247, 432, RED, 'f')]
    for i in range(4): o += [box(0, 78.4, 277 + i * 42, 7.4, 1, 26, 'dark')] + [move(box(s * 22.0, 0, 0, 1.4, 7.4, 26, 'dark'), 0, 277 + i * 42, 67, ry=-s * 24) for s in (-1, 1)]
    o += [box(0, 48, 246, 47, 62, 4, 'gold', r=9), box(0, 53, 431.6, 47, 53, 4, 'gold', r=9), lathe([(244, 0), (244, 11), (640, 9.2), (640, 0)], 'blued', 0, BY, 10), rod(0, 30, 430, 508, 7.6, 'steel', 8), rod(0, BY, 462, 496, 15, K, 10), box(0, 40, 479, 17, 26, 34, K), slab([(464, 60), (494, 60), (491, 88), (465, 88)], 16, K)]
    o += [lathe([(632, 0), (632, 12.4), (650, 10.8), (684, 13.4), (704, 19), (706, 0)], K, 0, BY, 12), lathe([(704, 0), (704, 20.4), (709, 20), (709, 12), (698, 0)], 'gold', 0, BY, 12), box(0, 44, 527, 32, 28, 17, K)]
    for s in (-1, 1):
        c = [rod(0, 0, 8 + i * 13.75, 21.75 + i * 13.75, 4.9, 'candyRed' if i % 2 == 0 else 'cream', 6) for i in range(8)] + [rod(0, 0, 118, 162, 6.4, 'rubber', 6)]; o += [move(q, s * 15.6, 529, 37, rx=-1.4, rz=-s * 1.6) for q in c]
    o += [slab(rect(-44, 29.4, 76, 39.4), 2, 'gingerGrip', -19.6), box(0, BY, 566, 24, 24, 11, 'gingerGrip', r=6)]
    ball = lambda x, y, f, r: move(lathe([(-r, 0), (-r * .5, r * .87), (r * .5, r * .87), (r, 0)], 'gold', seg=6), x, f, y); o += [ball(-26, 23.6, f, 7) for f in (-30, -6, 18, 42, 66)] + [ball(math.sin(a) * 18, BY + math.cos(a) * 18, 566, 6) for a in (math.radians(30 + i * 60) for i in range(6))]
    # the standard sights, the belt, the tin
    o += [slab([(16, 88), (24, 88), (22, 130), (17, 130)], 14, 'steel'), slab([(474, 88), (482, 88), (480, 121), (476, 121)], 3, 'steel')] + [slab([(476, 104), (482, 104), (482, 131), (476, 131)], 2, 'steel', s * 14) for s in (-1, 1)]
    for x, y in ((-14, 70), (-26, 68), (-35, 60), (-39.6, 48), (-40.6, 34), (-40, 20), (-38, 6)): o += [lathe([(86, 0), (86, 5.6), (130, 5.4), (138, 3.4), (150, 0)], 'brass', x, y, 6)]
    o += [box(-8, -57, 116, 66, 92, 108, TIN, r=6), box(-8, -19, 116, 70, 17, 112, TIN, r=7), box(-8, -56, 116, 71, 96, 15, 'ribbon'), box(-8, -58, 116, 68, 13, 110, 'ribbon', r=6), box(0, -4, 116, 24, 14, 90, K)]
    o += [hull([(-44, -56, 116), (-54, -46, 92), (-54, -62, 90), (-46, -56, 114)], 'ribbon'), hull([(-44, -56, 116), (-54, -46, 140), (-54, -62, 142), (-46, -56, 118)], 'ribbon'), slab([(8, 10), (7, -20), (14, -34), (50, -34), (57, -28), (57, 4), (53, 0), (50, -30), (16, -30), (11, -18), (12, 10)], 11, K), move(rod(0, 0, 0, 15, 6, 'gold', 6), -23, 232, 36, rz=90)]
    o.append(rod(38.4, 63, 296, 344, 6.8, 'gingerGrip', 6)); o.append(hull([(12, 60, 230), (12, 66, 238), (38, 66, 246), (38, 60, 246), (38, 63, 300)], 'darkSteel'))
    return o

def share(c, n, mat):
    x, f, y = c; w = 1.0
    if f > 720: return 1.25 if f > 990 else (1.5 if y > 78 else .8 if n.z < 0 else 1.1)      # the round, the cover
    if mat == 'dark': return .2
    r = math.hypot(x, y - BY)
    if 247 < f < 432 and r < 21 and (x * n.x + (y - BY) * n.z) < 0: return .2
    if 200 < f < 430 and r < 14: return .3
    if f > 520: w = .7
    elif f < -70: w = .6
    elif f < 180: w = 1.2
    if y < -8 and f > 58: w = .85 if x < 0 else .5
    if n.z < -.6: w *= .55
    if n.x > .8 and x > 10: w *= .72
    return w

if __name__ == '__main__': run('lmg', PARTS, lite, share, (receiver, pistolgrip, stock, handguard, barrel, hider, legs, dressing, trigger, handle, bolt, cover, mag, round_, lite), MOVES, home=AWAY)
