# TERN 9 service pistol, gingerbread edition.   blender -b --factory-startup -P blender/gun_pistol.py -- count | bake size=1024
# Same size, moving parts and hand positions as src/weapons/guns/pistol.js. The magazine now sits inside the grip instead of poking through its back.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY, SY, T = 34.5, 54.5, 16.2          # bore, sight height, lean of the magazine in degrees
G, SL = 'ginger', 'slide'; look('slide', 0x676a6c, .34, .85); look('icing', 0xe4dcc8, .4, 0); look('glowRed', 0xff3020, .4, 0); look('glowGreen', 0x30e060, .4, 0)
def lean(o): return move(o, 0, -19, -7.5, rx=-T)

def well(): return lean(box(0, -40, 0, 20.4, 160, 26.8, G, r=2.5))      # the shaft the magazine slides in

def frame():
    prof = sym([(8.6, -8, 2), (11.0, 1, 3.5), (11.7, 9, 2), (11.7, 19.5, .6)])
    o = isect(prism(prof, -60, 140, G, 'f', seg=3), slab([(-50.5, 12, 6), (-34, 4, 6), (20, 2), (50, -1.2, 6), (128, 3.4, 5), (128.6, 19.5), (-50.5, 19.5)], 60, G, seg=4)); o = bevel(o, .7, 1, 34)
    # a line cut along the dust cover, rail slots underneath, relief above the trigger
    for s in (-1, 1): o = cut(o, slab(rounded(rect(70, 13.4, 126, 14.6, .5), 2), 1.2, G, s * 11.9), slab(slot(24, 60, 6.4, 4.6, 4), 1.0, G, s * 11.6))
    o = cut(o, *[box(0, 0, f, 30, 5.4, 5, G) for f in (83, 95, 107)], *[slab([(76, -3), (124, -3), (124, 4), (118, 7.4), (82, 7.4), (76, 4)], 4, G, s * 13.2) for s in (-1, 1)])
    # hollow: room for the spring, the magazine and the works
    o = cut(o, box(0, 18, 94, 13, 17, 66, G, r=2), box(0, 17, 20, 15, 14, 84, G))
    tang = isect(prism(sym([(9, -10, 3), (11.6, 0, 5), (11.7, 13.6, 2)]), -80, 0, G, 'f', seg=4), slab([(-63, 13.6, 2), (-60.5, 8.8, 4), (-47, 1.6, 12), (-36, -8, 8), (-18, -8), (-18, 13.6)], 60, G, seg=5)); tang = bevel(tang, 1.1, 2, 32)
    guard = slab([(12, 5), (12.4, -21, 8), (18, -27.7, 8), (52, -28.8, 9), (59.6, -21.4, 9), (60.6, 3), (56.4, 3), (54.9, -19.6, 6), (50.6, -24.5, 5), (20.6, -24, 5), (16.4, -19.6, 5), (16.2, 5)], 12.6, G, seg=5, bev=1.4); guard = cut(guard, *[box(0, y, 60.4, 20, 1.1, 1.6, G) for y in (-15, -12, -9, -6, -3)])
    return [cut(o, well()), cut(tang, well()), guard]

def handle():
    g = grip([(10.4, -38.4, 15.6, 12.6, 4), (4, -37.0, 15.4, 13.2, 3.6), (-4, -36.6, 13.0, 13.9, 3), (-14, -39.4, 7.8, 14.4, 2.7), (-24, -41.8, 1.4, 14.8, 2.6), (-34, -44.2, -5.0, 15, 2.5), (-46, -47.8, -9.6, 15.1, 2.5), (-60, -51.6, -13.8, 15, 2.6), (-76, -56.4, -18.8, 14.8, 2.7), (-90, -60.8, -23.6, 14.7, 2.8), (-98, -63.2, -26.4, 14.7, 3), (-103.4, -63.8, -28.4, 14, 3.1)], G, 'gingerGrip', step=5.0, slope=-.16, panel=(5, -3), arc=4, edge='cream', rim=1.0, out=.5)
    g = cut(g, well(), lean(hull([(s * x, y, f) for s in (-1, 1) for x, y, f in [(10.2, -86, -13.2), (10.2, -86, 13.2), (12, -96, -15), (12, -96, 15)]], G)))
    # fine ribs on the back strap and the front strap
    return [g] + [pin(s * 10.4, s * 11.9, 6.5, -31, 1.8, 'darkSteel', 14, .4) for s in (-1, 1)]

def icing():
    """Sugar piped along the dust cover by hand: a scalloped bead with a dot over every arch."""
    import random; rnd = random.Random(24); out = []; n = 9; J = lambda k: rnd.uniform(-k, k)
    for s in (-1, 1):
        P = [(s * (11.72 + J(.06)), 8.9 + 1.95 * abs(math.sin(i / 6 * math.pi)) + J(.14), 70 + i * 54 / (n * 6) + J(.16)) for i in range(n * 6 + 1)]; out.append(wire(P, .62, 'icing', 8, 2))
        for i in range(n + 1): r = .82 + J(.10); out.append(ringx(s, [(11.4, 0), (11.4, r), (11.95, r * .96), (12.25, r * .66), (12.4, r * .28), (12.42, 0)], 'icing' if i % 2 else 'cranberry', 11.75 + J(.15), 70 + i * 6 + J(.25), 12))
    return out

def metal():
    out = []
    b = lathe([(19.4, 0), (19.4, 7.8), (135.4, 7.8), (136.5, 6.9), (136.5, 5.2), (134.8, 4.6), (100, 4.6), (100, 0)], 'gold', y=BY, seg=28)
    hood = prism(sym([(6.2, 26, 2), (8.2, 30, 1), (8.2, 43.4, 1.6), (6.6, 45.1, 1)]), 19.4, 53, 'gold', 'f', seg=2, bev=.4, bseg=1); hood = cut(hood, slab(rect(16, 44, 22, 48), 5, 'gold'))
    out += [b, hood, rod(0, 21.8, 60, 130.5, 3.4, 'steel', 14, .6), lathe([(128.4, 0), (128.4, 3.6), (130.8, 3.6), (131.6, 2.8), (131.6, 0)], 'darkSteel', 0, 21.8, 14)]
    for s in (-1, 1):
        lever = slab([(-17, 13.8, 2.4), (6, 13.0, 3), (19, 14.6, 2), (22, 18.6, 1), (-17, 19.2, 2)], 2.2, 'darkSteel', s * 12.5, seg=3, bev=.6, bseg=1); out.append(cut(lever, *[slab(rect(f, 12, f + .9, 21), 1.2, 'darkSteel', s * 13.8) for f in (-14.5, -12.5, -10.5, -8.5, -6.5)]))
        out += [cut(pin(s * 9, s * 12.2, 10.4, 23.5, 2.2, 'darkSteel', 14, .3), pin(s * 12, s * 14, 10.4, 23.5, 1, 'darkSteel', 6, 0)), slab(rounded(rect(47, 12.6, 60, 17, 1.4), 2), 1.6, 'darkSteel', s * 11.8, bev=.4, bseg=1)]
    btn = slab(rounded(rect(5, -18.4, 14, -10.4, 2.4), 3), 5, 'darkSteel', -12.6, bev=.7, bseg=1); out.append(cut(btn, *[slab(rect(3, y, 16, y + .8), 1, 'darkSteel', -15.2) for y in (-16.4, -14.4, -12.4)]))
    out.append(box(11.6, 9.3, 41, .9, 5.2, 15, 'steel', .2, 1))
    return out

def body(): return frame() + handle() + metal() + icing()
def trigger():
    t = slab([(28.6, 4), (29.4, -6.5), (26.6, -15, 8), (28.6, -22.0, 1.5), (32.2, -22.2, 1.6), (31.4, -15, 8), (34.6, -5.5, 4), (37.2, 4)], 7.2, 'cranberry', seg=5, bev=1.4); return [t, slab([(29.8, -7), (27.2, -14.4, 7), (28, -19.2), (30, -19), (30, -7)], 2.6, 'darkSteel', bev=.4, bseg=1)]

def slide_():
    y0, y1 = 19.8, 47.2
    o = prism(sym([(12.9, y0, .5), (13.0, 38, 6), (11.6, 44.2, 3), (8.8, y1, 1.4)]), -49.5, 133.5, SL, 'f', seg=3, bev=.7, bseg=1)
    # nose narrowed in two steps, long flats along the sides
    o = cut(o, *[hull([(s * a, y, f) for y in (15, 50) for a, f in [(12.0, 140), (12.9, 108), (18, 108), (18, 140)]], SL) for s in (-1, 1)], hull([(s * 20, y, f) for s in (-1, 1) for y, f in [(50, 122), (44.6, 134), (44.6, 140), (50, 140)]], SL))
    for s in (-1, 1):
        o = cut(o, slab([(-20, 22.2, 1), (92, 22.2, 1), (89, 24.4, 1), (-20, 24.4, 1)], 1.2, SL, s * 13.3, seg=2))
        o = cut(o, join([slab([(f, 21), (f + 2.2, 21), (f + 5.4, 45), (f + 3.2, 45)], 1.8, SL, s * 13.2) for f in [-44 + i * 4.5 for i in range(6)] + [94 + i * 4.5 for i in range(4)]]))
    o = cut(o, *[box(x, y1, 40, .9, 1.0, 145, SL) for x in (-4.4, -2.2, 0, 2.2, 4.4)])
    # hollow: barrel, chamber and spring need room when it slides back; the port is open to the right and the top
    o = cut(o, box(0, 32, 58, 17.4, 27.4, 79, 'dark'), rod(0, BY, 60, 140, 8.4, 'dark', 28), rod(0, 21.8, 10, 140, 4.4, 'dark', 16), box(0, 20, 60, 8.8, 7, 170, 'dark'))
    o = cut(o, hull([(x, y, f) for f in (18.5, 53.5) for x, y in [(-7.6, 52), (-7.6, 43), (0, 34.5), (20, 34.5), (20, 52)]], SL))
    out = [o]
    out.append(cut(box(0, 32.8, -49.2, 15, 18, 2.2, 'darkSteel', .5, 1, r=1.6), rod(0, 38, -52, -49.6, 2.2, 'darkSteel', 14)))
    out.append(union(slab([(8, 35.6, .8), (18.4, 35.6, .8), (18.4, 39.6, .8), (8, 39.6, .8)], 2, 'steel', 12.4, bev=.3, bseg=1), slab(rect(2, 36.6, 9, 38.6), 1.6, 'steel', 12.4)))
    # sights: a square notch and a post, each with a glowing dot
    r = prism(sym([(10.3, 46.4), (9.9, 52.6, 1.6), (8.6, 55.1, 1)])[:3] + [(2.2, 55.1), (2.2, 51.2), (-2.2, 51.2), (-2.2, 55.1)] + sym([(10.3, 46.4), (9.9, 52.6, 1.6), (8.6, 55.1, 1)])[3:], -41.8, -34.2, 'sight', 'f', seg=2, bev=.35, bseg=1)
    r = cut(r, hull([(s * 12, y, f) for s in (-1, 1) for y, f in [(58, -37.4), (58, -30), (50, -33.4), (50, -30)]], 'sight')); out.append(r)
    out.append(slab([(117.5, 46.6), (128, 46.6), (126, 50), (125.4, 54.9, .4), (120.6, 54.9, .4)], 3.2, 'sight', bev=.25, bseg=1)); out.append(slab([(114, 46), (130.5, 46), (128.5, 48.4, .8), (116, 48.4, .8)], 7, 'sight', bev=.5, bseg=1))
    for s in (-1, 1): out += [lathe([(-42.5, 0), (-42.5, 1.15), (-41, 1.15), (-41, 0)], 'glowGreen', s * 5.7, 52.7, 16)]
    out.append(lathe([(119.7, 0), (119.7, 1.2), (121.5, 1.2), (121.5, 0)], 'glowRed', 0, 52.7, 16))
    return out

def mag(x=0):
    """x: mm longer. The longer one goes deeper into its foot, which nothing hides then, and has a slimmer foot."""
    e = 9 if x else 0
    o = box(0, -36 - (x + e) / 2, 0, 19.4, 112 + x + e, 25, 'black', 1.6, 2, r=2.4)
    o = cut(o, box(0, 18, 1.5, 14.6, 9, 24, 'black'), *[pin(s * 8, s * 12, -72 - int(x / 13.5) * 13.5 + i * 13.5, 1.5, 2.0, 'black', 12, 0) for s in (-1, 1) for i in range(5 + int(x / 13.5))], *[box(s * 9.9, -36 - x / 2, -6.5, 1.2, 96 + x, 3.4, 'black') for s in (-1, 1)])
    out = [o] + [pin(s * 7.6, s * 8.8, -72 - int(x / 13.5) * 13.5 + i * 13.5, 1.5, 1.9, 'brass', 10, .5) for s in (-1, 1) for i in range(5 + int(x / 13.5))]
    out += [lathe([(-11, 0), (-11, 4), (-10.4, 4.8), (-9, 4.8), (-8.4, 4.2), (-7.6, 4.2), (-7, 4.9), (3, 4.8), (3, 0)], 'brass', 0, 17.6, 16), lathe([(2.8, 0), (2.8, 4.5), (7, 4), (10, 2.8), (12, 1), (12.4, 0)], 'copper', 0, 17.6, 14)]
    out = [lean(q) for q in out]
    p = slab([(-69.5, -103.6, 2), (-27, -106.4, 2), (-23.4, -112, 4), (-26.5, -116, 4), (-68, -113, 4), (-71, -109, 3)], 24.5 if x else 30, 'cranberry', seg=4, bev=2.6); p = cut(p, *[slab([(-64, -108.4), (-32, -110.6), (-32, -111.8), (-64, -109.6)], 1.6, 'cranberry', s * (12.4 if x else 15.2)) for s in (-1, 1)]); out.append(move(p, 0, -x * math.sin(math.radians(T)), -x * math.cos(math.radians(T))))
    return out
PARTS = {'body': body, 'trigger': trigger, 'slide': slide_, 'mag': mag}
MOVES = {'slide': slide(-43), 'mag': slide(-34.9, -120)}

def lite():
    o = [slab([(-50, 12), (-34, 4), (20, 2), (50, -1), (128, 3.4), (128, 19.5), (-50, 19.5)], 23, G), slab([(-63, 13.6), (-60, 8.8), (-40, -4), (-18, -8), (-18, 13.6)], 22, G), slab([(12, 5), (12.4, -23), (18, -27.7), (54, -28.6), (60.6, -20), (60.6, 3), (56.4, 3), (55, -20), (50, -24.5), (20.6, -24), (16.2, -18), (16.2, 5)], 12, G)]
    R = [[(u, (f + b) / 2 + v, y - v * .09) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, 12)] for y, b, f, w in [(10, -38, 15.6, 12.6), (-14, -39.4, 7.8, 14.4), (-34, -44.2, -5, 15), (-76, -56.4, -18.8, 14.8), (-103, -63.8, -28.4, 14)]]; o.append(loft(R, 'gingerGrip'))
    o += [prism(sym([(12.9, 19.8), (13, 40), (9, 47.2)]), -49.5, 133.5, SL, 'f'), lathe([(133, 0), (133, 7.6), (136.5, 7.4), (136.5, 4.6), (130, 0)], 'gold', 0, BY, 12), hull([(x, y, f) for f in (19, 53) for x, y in [(13.3, 34), (13.3, 42), (9.4, 47.6), (-7, 47.6)]], 'gold')]
    o += [box(0, 51, -38, 19, 8.4, 7.6, 'sight'), box(0, 51, 123, 3.6, 8, 7, 'sight'), box(0, 52.7, 119.3, 2.4, 2.4, .8, 'glowRed'), slab([(28.6, 4), (27, -15), (29, -22), (33, -20), (37, 4)], 7, 'cranberry')] + [box(s * 5.7, 52.7, -42, 2.2, 2.2, .8, 'glowGreen') for s in (-1, 1)]
    o += [slab([(-69.5, -103.6), (-27, -106.4), (-23.4, -112), (-26.5, -116), (-68, -113), (-71, -109)], 30, 'cranberry')]
    o += [slab(rect(24, 12, 126, 14), .8, 'cream', s * 11.7) for s in (-1, 1)]
    return o

def share(c, n, mat):
    x, f, y = c; w = 1.0
    if mat == 'dark': return .25
    if mat == SL and f > 18 and abs(x) < 9 and y < 46: return .25
    if y > 45: w = 1.7
    elif f < -44 and y > 15: w = 1.7      # the back end fills the aimed view
    elif y > 15: w = 1.25
    elif y < -70: w = .75
    if mat == 'black': w = .6
    if n.z < -.6: w *= .6
    if n.x > .8 and x > 8 and mat != 'sight': w *= .78          # the right side is only seen when the gun is turned over
    return w

if __name__ == '__main__': run('pistol', PARTS, lite, share, (frame, handle, icing, metal, trigger, slide_, mag, lite), MOVES)
