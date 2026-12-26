# Flurry, the snowball launcher.   blender -b --factory-startup -P blender/gun_snowball.py -- count travel | bake size=1024
# Somebody in the workshop built it from what was there: an enamelled stove pipe for a barrel, a copper air flask for a stock, a wicker basket of snowballs on the
# left side, a wooden pump, a knitted scarf against the cold, and a pair of brass antlers to look between.
# `ball` is one snowball: the game lays copies of it in the basket (rack in src/weapons/guns/snowball-blender.js). The basket (`mag`) comes off to the left.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
from mathutils import noise
for n, h, r, m in [('frost', 0x8db4c0, .3, 0), ('wicker', 0x9a7040, .5, 0), ('snowy', 0xe8eef4, .75, 0), ('sugar', 0xf4ece4, .22, 0)]: look(n, h, r, m)
BY, K, R0, R1 = 56, 'frost', 30, 26                 # bore, the enamel, the barrel outside and inside
SY = 138                                            # the line of sight
AWAY = {'mag': 760, 'ball': 1040}
BX, BF = -60, 118                                   # middle of the basket; its half sizes and heights
BW, BL, B0, B1 = 25, 99, 22.6, 92

def ringf(r, n=24): return [(math.sin(i / n * 2 * math.pi) * r, math.cos(i / n * 2 * math.pi) * r) for i in range(n)]
def blob(x, y, f, a, b, c, mat='snowy', seed=0, sub=2, rough=.22, flat=None):
    """A lump, a long the gun's width, b its height, c along it. flat: nothing below this height."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        d = v.co.normalized(); k = 1 + rough * noise.noise(d * 1.7 + Vector((seed * 3.1, seed, 7))) + rough * .5 * noise.noise(d * 4.1 + Vector((seed, 5, seed * 2.3))); v.co = Vector((d.x * a * k + x, d.y * c * k + f, d.z * b * k + y))
        if flat is not None: v.co.z = max(v.co.z, flat)
    return new_obj(bm, mat)
def tube(P, r, n, mat, closed=True):
    """Round strand through points (x, y, f), straight between them."""
    P = [Vector((p[0], p[2], p[1])) for p in P]; N = len(P); rings = []
    for i, p in enumerate(P):
        T = (P[(i + 1) % N if closed else min(N - 1, i + 1)] - P[i - 1 if closed else max(0, i - 1)]).normalized(); S = T.cross(Vector((0, 0, 1))); S = S.normalized() if S.length > .01 else Vector((1, 0, 0)); U = S.cross(T)
        rings.append([p + S * math.cos(q) * r + U * math.sin(q) * r for q in (j / n * 2 * math.pi for j in range(n))])
    return loft(rings + ([rings[0]] if closed else []), mat, cap=not closed)

# ---------- the gun ----------
def receiver():
    sec = sym([(13, 4, 3), (24, 13, 8), (30.6, 32, 12), (31, 62, 16), (17, 87, 15)])
    o = isect(prism(sec, -80, 200, K, 'f', seg=4), slab([(-60, 20, 9), (-42, 8, 12), (60, 4, 3), (186, 5, 6), (191, 14, 4), (191, 90), (-26, 90, 22), (-60, 62, 16)], 80, K, seg=5)); o = bevel(o, 1.5, 2, 32)
    o = cut(o, rod(0, BY, 40, 240, R1, 'dark', 40), slab(rounded(rect(44, 34, 100, 82, 9), 5), 24, K, -30))
    # a long pressed panel on the right, round its edge a bead
    o = cut(o, slab(rounded([(-38, 30, 8), (22, 22, 8), (22, 70, 8), (-30, 70, 14)], 5), 3, K, 31.6, bev=.8, bseg=2), slab(rounded([(-38, 30, 8), (10, 22, 8), (10, 70, 8), (-30, 70, 14)], 5), 3, K, -31.6, bev=.8, bseg=2)); out = [o]
    # the mouth on the left that the balls go in by, framed in brass
    fr = slab(rounded(rect(40, 30, 104, 84, 11), 5), 4.6, 'brass', -31, bev=1, bseg=2); out.append(cut(fr, slab(rounded(rect(44, 34, 100, 82, 9), 5), 30, 'brass', -30)))
    # shelf the basket stands on, with a lip, on two brackets
    sh = union(slab([(22, 17.6, 1), (214, 17.6, 1), (214, 20.8, 1), (22, 20.8, 1)], 58, 'black', -57, bev=.6, bseg=1), slab([(22, 17.6, 1), (214, 17.6, 1), (208, 27.4, 5), (28, 27.4, 5)], 2.6, 'black', -87, bev=.6, bseg=1))
    sh = cut(sh, *[prism(rounded(rect(-80, 40 + i * 42, -42, 66 + i * 42, 9), 3), 0, 60, 'black', 'y') for i in range(4)]); out.append(sh)
    for f in (36, 202): out.append(slab([(f - 3, 17.8), (f + 3, 17.8), (f + 3, 6, 2), (f - 3, 6, 2)], 9, 'black', -29, bev=.6, bseg=1)); out.append(hull([(-30, 17.8, f - 3), (-30, 17.8, f + 3), (-74, 17.8, f - 3), (-74, 17.8, f + 3), (-24, 7, f - 3), (-24, 7, f + 3)], 'black', .5, 1))
    # wheel housing on the right: a brass lid with a star of ribs, that turns the balls into the barrel
    out += [ringx(1, [(29, 0), (29, 29.5), (33.4, 29.5), (35, 28), (35, 25.4), (33.6, 24.6), (33.6, 0)], 'brass', BY, 72, 36), ringx(1, [(33, 0), (33, 8.6), (37.6, 8), (38.8, 6), (38.8, 0)], 'steel', BY, 72, 18)]
    for i in range(6): a = i / 6 * 2 * math.pi; out += [move(move(slab([(7, -1.9, .8), (24.4, -1.2, .6), (24.4, 1.2, .6), (7, 1.9, .8)], 3, 'brass', 34.4, bev=.5, bseg=1), rx=math.degrees(a)), 0, 72, BY), screw(34.4, BY + math.sin(a + .52) * 20.6, 72 + math.cos(a + .52) * 20.6, 2.2, 'darkSteel', 1, 1.2, kind='slot', seg=8)]
    # copper pipe from the flask's neck to the wheel, with nuts at both ends; a lever on the valve
    out += [wire([(13, 37, -70), (29, 37, -66), (37, 40, -48), (38.6, 47, -20), (38, 53, 14), (33, BY, 44)], 3.3, 'copper', 9, 7), move(prism(ngon(6, 6.2), -3.4, 3.4, 'brass', 'f', bev=.7, bseg=1), 37.6, -42, 41.6, rx=0, rz=-8), move(prism(ngon(6, 6), -3, 3, 'brass', 'f', bev=.7, bseg=1), 36.4, 30, 54.6, rz=20)]
    out += [pin(30, 41, 24, 128, 4.4, 'steel', 18, .8), slab([(124, 20.6, 4), (133, 21, 4), (168, 35, 4), (164.6, 41.6, 4), (128, 28, 5)], 3.4, 'steel', 39, seg=5, bev=.8), move(rod(0, 0, -5, 5, 4.6, 'candyRed', 18, 1.2), 42.4, 165.6, 37.8, rz=90)]
    # brass rivets, two bands of steel round the body, the plate the antlers stand on
    for s in (-1, 1):
        P = [(-46, 36), (-34, 62), (-14, 17), (6, 16)] + ([(26, 15), (110, 13), (148, 13), (184, 14)] if s > 0 else []) + ([(118, 72), (140, 72), (162, 72), (184, 72), (184, 40)] if s > 0 else [])
        for f, y in P: x = 30.8 if 30 < y < 64 else 27.6 if y > 64 else 25.4; out.append(ringx(s, [(x - 1.2, 3), (x + .1, 2.8), (x + 1.1, 0)], 'brass', y, f, 8))
    band_ = lambda f0, f1: cut(isect(prism(rounded(sym([(14, 2.8, 3), (25, 12, 8), (31.8, 32, 12), (32.2, 62, 16), (17.4, 88.2, 15)]), 6), f0, f1, 'darkSteel', 'f', bev=.5, bseg=1), box(0, 50, f0, 90, 95, 60, 'darkSteel')), prism(rounded(sym([(12, 5, 3), (23, 14, 8), (29.8, 32, 12), (30.2, 62, 16), (16.4, 86, 15)]), 6), f0 - 5, f1 + 5, 'darkSteel', 'f'))
    out += [band_(114, 119), band_(181, 187)]
    out.append(slab([(-10, 85, 2), (26, 85, 2), (22, 90.4, 3), (-6, 90.4, 3)], 15, 'brass', bev=.8, bseg=2)); out += [screw(0, 90.4, f, 2.3, 'darkSteel', 1, 1, 'y', 'slot', 12) for f in (18.4,)]
    # guard, wide enough for a mitten
    out.append(slab([(6, 10), (4, -18, 9), (9, -35, 11), (55, -36.6, 9), (66, -30, 6), (68, 6), (63.6, 6), (62, -27, 4), (53.6, -32.4, 7), (12.4, -31, 8), (8.2, -17, 8), (10.6, 10)], 13, 'black', seg=5, bev=1.3))
    return out

def pistolgrip():
    return [grip([(14, -37, 14, 13.6, 3.4), (4, -37.6, 14, 14, 3.2), (-6, -39, 12, 14.4, 2.9), (-16, -40.4, 8, 14.8, 2.7), (-28, -42.2, 3.4, 15, 2.6), (-40, -44.2, 0, 15, 2.5), (-54, -46.4, -2.4, 14.8, 2.5), (-68, -49, -5.2, 14.7, 2.5), (-84, -51.6, -8.6, 15.2, 2.6), (-97, -54, -12, 16, 2.8), (-102, -53.4, -13.6, 14.6, 2.8)],
                 'birch', 'gingerGrip', groove=(1.1, -14, -72, 19.5), panel=(4, -3), edge='gold', rim=.7), slab([(-55, -101.4, 2), (-12, -101.4, 2), (-13, -106, 3), (-53, -106, 3)], 29, 'brass', bev=1.2, bseg=2)]

def flask():
    """The stock: a copper bottle of air with a laced leather sleeve, a walnut shoulder piece, a steel rod below."""
    y = 38; o = [lathe([(-48, 0), (-48, 13), (-74, 13), (-80, 14.4), (-88, 19.4), (-98, 26), (-110, 30.4), (-122, 32), (-234, 32), (-247, 30.4), (-257, 25.6), (-264, 17), (-267.4, 0)], 'copper', y=y, seg=34)]
    o.append(hoop([(-73, 12), (-73, 18.4), (-71, 20), (-59, 20), (-57, 18.4), (-57, 12)], 'brass', y=y, seg=8))
    o += [hoop([(f - 3.6, 31), (f - 3.6, 33), (f - 2.6, 33.8), (f + 2.6, 33.8), (f + 3.6, 33), (f + 3.6, 31)], 'brass', y=y, seg=36) for f in (-126, -232)]
    for f in (-126, -232): o += [box(0, y - 35.4, f, 8, 6, 7, 'brass', .9, 2), pin(-6.4, 6.4, y - 35.6, f, 1.8, 'darkSteel', 10, .3)]
    # the sleeve: thick leather with rolled ends, laced along the top left
    def wrap(f, r): return [(math.cos(t) * r * (1 + .012 * math.sin(3 * t + f * .06)), f, y + math.sin(t) * r * (1 + .010 * math.sin(2 * t + f * .09))) for t in (i / 34 * 2 * math.pi for i in range(34))]
    o.append(cut(loft([wrap(f, r) for f, r in ((-138, 31), (-138, 34.4), (-140, 36.2), (-144, 36.4), (-147, 35.2), (-178, 35.5), (-211, 35.2), (-214, 36.4), (-218, 36.2), (-220, 34.4), (-220, 31))], 'gingerGrip'), rod(0, y, -260, -100, 31.4, 'gingerGrip', 34)))
    at = lambda a, f, r=36.4: (math.sin(math.radians(a)) * r, y + math.cos(math.radians(a)) * r, f)
    for i in range(6): f = -150 - i * 11.4; o += [wire([at(-46, f), at(-40, f - 3, 37.6), at(-34, f - 6)], 1.2, 'cream', 5, 2), wire([at(-46, f - 6), at(-40, f - 3, 38.4), at(-34, f)], 1.2, 'cream', 5, 2)]
    # shoulder piece
    b = slab([(-300, -50, 6), (-284, -52, 4), (-268, -40, 10), (-262, -2, 16), (-240, 4, 10), (-240, 74, 8), (-264, 82, 10), (-298, 80, 6), (-295, 14, 60)], 38, 'wood', seg=5, bev=5, bseg=2); b = cut(b, lathe([(-268, 0), (-267.4, 8), (-264.4, 18), (-257.4, 26.4), (-247, 31), (-234, 32.4), (-220, 32.4), (-220, 0)], 'wood', y=y, seg=44)); o.append(b)
    p = slab([(-316, -52, 7), (-300, -53, 2), (-300, 83, 2), (-314, 81, 8), (-311, 14, 60)], 39, 'rubber', seg=5, bev=4.8, bseg=2); o += [cut(p, *[box(0, q, -313.4, 60, 2.4, 4, 'rubber') for q in range(-40, 76, 10)]), slab([(-301.4, -51.6, 2), (-297, -51, 1), (-297, 81.4, 1), (-301.4, 81.6, 2)], 39.6, 'brass', bev=.7, bseg=1)]
    o += [screw(s * 19, 62, -280, 3.2, 'brass', s, 1.2, kind='slot', seg=10) for s in (-1, 1)] + [screw(s * 19, -30, -285, 3.2, 'brass', s, 1.2, kind='slot', seg=10) for s in (-1, 1)]
    # steel rod from the grip to the shoulder, with a ring for a strap
    o += [wire([(0, 2, -44), (0, -12, -70), (0, -20, -110), (0, -24, -200), (0, -28, -278)], 4.4, 'darkSteel', 9, 5), lathe([(-272, 0), (-272, 6.4), (-262, 6.4), (-260, 5), (-260, 0)], 'brass', y=-26.8, seg=18), box(0, -23, -190, 11, 13, 9, 'brass', 1.2, 2), wire([(-5.6, -29, -190), (-7, -37, -190), (0, -43, -190), (7, -37, -190), (5.6, -29, -190)], 1.4, 'darkSteel', 8, 4)]
    return o

def barrel():
    out = [hoop([(186, R1), (186, R0), (210, R0), (212, 31.4), (215, 32), (218, 31.4), (220, R0), (386, R0), (388, 31.4), (391, 32), (394, 31.4), (396, R0), (468, R0), (474, 31.4), (478, 34.4), (480, 37), (481.6, 38), (484, 38), (485, 36.8), (484.4, 35), (480, 31), (472, 27), (462, R1)], K, y=BY, seg=38), rod(0, BY, 236, 238, R1 + .5, 'dark', 24)]
    # candy stripes in front of the last bead, a brass lip on the mouth
    out.append(striped([(x, BY + v) for x, v in ringf(R0 + .7, 38)], 397.4, 428, 34, 3, cy=BY)); out += [hoop([(f, R0 - .4), (f, 32), (f + 1, 32.4), (f + 2.4, 32), (f + 2.4, R0 - .4)], 'gold', y=BY, seg=38) for f in (396, 428)]
    out.append(hoop([(479, 36.6), (480, 39.6), (482.4, 40.6), (485.4, 40), (486.6, 38), (485.8, 36), (484, 36.8)], 'brass', y=BY, seg=38))
    # tube below that the pump runs on, and the clamp that ties it to the barrel and carries the front sight
    out += [lathe([(180, 0), (180, 8), (454, 8), (454, 9.6), (455, 10.6), (464, 10.6), (466, 9), (466, 0)], 'steel', y=11, seg=18)]
    c = union(rod(0, BY, 436, 450, 33.4, 'black', 28, 1), rod(0, 11, 436, 450, 12.6, 'black', 18, 1), box(0, 24, 443, 15, 20, 14, 'black', 1)); out.append(cut(c, rod(0, BY, 420, 470, R0 - .6, 'black', 28), rod(0, 11, 420, 470, 7.6, 'black', 14)))
    out += [box(s * 33.8, BY, 443, 5, 11, 12, 'black', 1, 2) for s in (-1, 1)] + [screw(s * 36, BY, 443, 3, 'brass', s, 1.4, kind='slot', seg=10) for s in (-1, 1)]
    return out

def sights():
    """In front a ladder of beads: the top one for near, the two below for far. Behind, two antlers with nothing between them."""
    out = [slab([(434, 87, 2), (452, 87, 2), (449, 93, 3), (437, 93, 3)], 22, 'black', bev=.9, bseg=2)]
    out.append(wire([(-9.4, 91, 443), (-9.4, 112, 443), (-9.0, 134, 443), (-6, 143.6, 443), (0, 146.4, 443), (6, 143.6, 443), (9.0, 134, 443), (9.4, 112, 443), (9.4, 91, 443)], 1.35, 'brass', 7, 4))
    for y, r, m in ((SY, 2.5, 'bead'), (SY - 24.6, 1.9, 'cream'), (SY - 49.4 + 2, 1.9, 'cream')): out += [pin(-9.2, 9.2, y, 443, .55, 'darkSteel', 8, 0), lathe([(443 - r, 0), (443 - r * .5, r * .87), (443 + r * .5, r * .87), (443 + r, 0)], m, y=y, seg=14)]
    for s in (-1, 1):
        out += [wire([(s * 3.4, 89, 6), (s * 8.6, 94, 6), (s * 15.4, 104, 5), (s * 17.4, 118, 4), (s * 14.6, 131, 4), (s * 10.6, SY + 1, 5)], 2.0, 'gold', 8, 5), wire([(s * 14.6, 102.4, 5), (s * 21, 107, 7), (s * 24.4, 115, 8)], 1.5, 'gold', 8, 5), wire([(s * 17.2, 119, 4), (s * 22.6, 124, 5), (s * 24, 131, 6)], 1.4, 'gold', 8, 5), wire([(s * 16.8, 112, 4.4), (s * 15.6, 117, .6), (s * 16.4, 122, -2)], 1.2, 'gold', 8, 4)]
        out += [blob(s * 10.6, SY + 1.4, 5, 2.4, 2.4, 2.4, 'gold', 1, 1, 0), blob(s * 24.4, 115.4, 8, 1.9, 1.9, 1.9, 'gold', 1, 1, 0), blob(s * 24, 131.4, 6, 1.8, 1.8, 1.8, 'gold', 1, 1, 0)]
    return out

def gauge():
    """Air pressure, turned towards the shooter's eye. The needle is a part of its own."""
    p = [(4, 0), (4, 10), (0, 13.4), (-7, 14.2), (-9, 15), (-10.4, 14.6), (-10.4, 12.6), (-8, 12.2), (-8, 0)]; a = [lathe(p, 'brass', seg=28), lathe([(-8.6, 0), (-8.6, 12.4), (-7.4, 12.4), (-7.4, 0)], 'cream', seg=32)]
    for i in range(11): t = math.radians(-130 + i * 26); L = 3 if i % 5 == 0 else 1.9; a.append(move(box(0, 11 - L / 2, -8.7, .9 if i % 5 == 0 else .6, L, .5, 'dark'), ry=math.degrees(t)))
    for i in range(3): a.append(move(box(0, 7.4, -8.7, 2.6, 1.2, .5, 'candyRed'), ry=-128 + i * 19))
    out = [move(q, 0, -34, 97, rx=TILT) for q in a]; return out + [rody(0, -30, 80, 90, 5, 'brass', 20, .6), prism(ngon(6, 7.6, 0, -30), 83.6, 87, 'brass', 'y', bev=.6, bseg=1)]
TILT = -38
def needle():
    n = [slab([(-9.4, -2.4, .4), (-8.9, -2.4, .4), (-8.9, 9.4, .2), (-9.4, 9.4, .2)], .9, 'candyRed'), rod(0, 0, -10, -8.6, 1.7, 'darkSteel', 12, .3)]; return [move(q, 0, -34, 97, rx=TILT) for q in n]

def scarf():
    """Two turns of knitted scarf, a knot at the upper left and two ends with fringes."""
    N = 38; C = (0, BY); out = []
    def turn(f0, w, r, s):
        prof = [(0, 0), (0, 3.6), (.09, 5.9), (.32, 7.1), (.68, 7), (.91, 5.6), (1, 3.3), (1, 0)]; rings = []
        for u, h in prof: rings.append([(math.sin(t) * (r + h * (1 + .16 * math.sin(5 * t + s) + .1 * math.sin(9 * t + 2 * s))), f0 + u * w + 1.6 * math.sin(2 * t + s), BY + math.cos(t) * (r + h * (1 + .16 * math.sin(5 * t + s) + .1 * math.sin(9 * t + 2 * s)))) for t in (i / N * 2 * math.pi for i in range(N))])
        return cut(loft(rings, 'nordic'), rod(0, BY, f0 - 20, f0 + w + 20, R0 - .3, 'nordic', N))
    out += [turn(344, 21, 29.6, 0), turn(361, 20, 29.4, 2.1)]
    a = math.radians(-52); kx, ky = math.sin(a) * 39, BY + math.cos(a) * 39
    out.append(blob(kx, ky, 363, 9.4, 10, 11.6, 'nordic', 3, 3, .3)); w = lambda t: 17 + 5 * t
    ends = [curve([(kx + 1, ky, 358), (kx - 9, ky - 12, 353), (-44, 46, 350), (-45, 18, 345), (-42, -12, 347)], 5), curve([(kx + 1, ky - 2, 369), (kx - 8, ky - 13, 376), (-42.6, 44, 380), (-45, 22, 385), (-43, 4, 383)], 5)]
    for i, P in enumerate(ends):
        out.append(band(P, (.12, .1, 1), w, 3.2, 'nordic')); e, q = P[-1], P[-2]; d = (e - q).normalized()
        for j in range(8): z = (j - 3.5) * 2.75; p = e + Vector((0, 0, z)); g = d + Vector((.18 * math.sin(j * 2.1), 0, .16 * math.sin(j * 1.7 + i))); out.append(tube([p - d * 1.5, p + g * 5, p + g * 11 + Vector((0, 0, .8 * math.sin(j)))], 1.05, 5, 'cream', False))
    return out

def snow():
    """What sticks where wet snow is thrown out of a cold pipe: round the mouth, on top of the clamp, on the shelf, and three icicles."""
    out = []
    for i, (a, g, l) in enumerate([(168, 7, 1.3), (196, 8, 1.5), (222, 6, 1.1), (142, 5.4, 1), (12, 4.6, 1.2), (-24, 5, 1.3), (48, 3.6, .8), (252, 4, .9)]):
        t = math.radians(a); r = 37.4; out.append(move(blob(0, 0, 0, g * l, g * .5, g * .72, seed=i, sub=2, rough=.42), math.sin(t) * r, 479 + (i % 3) * 1.4, BY + math.cos(t) * r, ry=a))
    out += [blob(0, 85.6, 460, 13, 3.6, 11, seed=20, sub=2, rough=.4), blob(-7, 86, 418, 11, 2.6, 9, seed=21, sub=2, rough=.45), blob(10, 93, 442, 6, 2.6, 5.4, seed=22, sub=2, rough=.4), blob(-88, 27.6, 60, 3.2, 2.4, 17, seed=23, sub=2, rough=.45), blob(-87.6, 27.8, 172, 3.4, 2.6, 13, seed=24, sub=2, rough=.45), blob(-9, 88.6, 150, 12, 2.6, 19, seed=25, sub=2, rough=.45), blob(9, 88, 168, 8, 2.2, 9, seed=26, sub=2, rough=.45)]
    for f, x, l, r in ((462, -4, 15, 2.6), (455, 6, 10, 2.1), (472, 9, 19, 2.9)): top = BY - math.sqrt(R0 ** 2 - x * x) - (0 if f < 466 else 1.4); top = top if f > 466 else 1.4; o = lathe([(0, 0), (0, r), (l * .3, r * .74), (l * .62, r * .46), (l * .9, r * .16), (l, 0)], 'sugar', seg=9); out.append(move(move(o, rx=-90), x, f, top + 1.2))
    return out

def body(): return receiver() + pistolgrip() + flask() + barrel() + sights() + gauge() + scarf() + snow()
def trigger(): return [slab([(30, 12), (30.6, -8), (28.4, -18, 9), (31.4, -27, 1.6), (35, -26.8, 1.6), (33.6, -18, 10), (36.6, -7, 4), (39.4, 12)], 8, 'candyRed', seg=5, bev=1.4)]
def pump():
    """Turned birch with finger grooves; its rods run back into the body."""
    n = 26; prof = []; f0, f1 = 238, 334
    for i in range(21):
        u = i / 20; f = f0 + (f1 - f0) * u; e = min(1, min(u, 1 - u) * 9); g = 1.5 * (.5 + .5 * math.cos((u - .5) * 5 * 2 * math.pi)) * (1 if .08 < u < .92 else 0); prof.append((f, 15.4 + 6.6 * math.sin(e * math.pi / 2) - g, 10.4 + 5 * math.sin(e * math.pi / 2) - g * .7, 12 + 6.6 * math.sin(e * math.pi / 2) - g))
    o = loft([[(u, f, 9.6 + v) for u, v in super_ring(0, 0, w, h, 2.5, n, b2=lo)] for f, w, h, lo in prof], 'birch'); o = cut(o, rod(0, 11, 200, 380, 8.5, 'birch', 26))
    out = [o] + [hoop([(f - 2.6, 8.6), (f - 2.6, 13.2), (f - 1.4, 14.6), (f + 1.4, 14.6), (f + 2.6, 13.2), (f + 2.6, 8.6)], 'gold', y=10.4, seg=30) for f in (238, 334)]
    return out + [rod(s * 12.6, 14.6, 176, 240, 2.2, 'steel', 12, .3) for s in (-1, 1)]

# ---------- the basket ----------
def rim(k, off=0, n=36):
    """Points round the basket with their outward direction; k: 0 at the bottom, 1 at the rim."""
    q = .955 + .055 * k; w, l = BW * q + off, BL * q + off; per = 2 * (w + l) * 2; out = []; r = 15
    P = rounded(rect(-w, -l, w, l, r), 6); L = [(Vector(P[i]) - Vector(P[i - 1])).length for i in range(len(P))]; tot = sum(L)
    for j in range(n):
        s = (j + .5) / n * tot; i = 0
        while s > L[i]: s -= L[i]; i += 1
        a, b = Vector(P[i - 1]), Vector(P[i]); d = (b - a).normalized(); p = a + d * s; out.append((p, Vector((d.y, -d.x))))
    return out
def mag():
    F = AWAY['mag']; n = 30; out = []; rows = 8; h = (B1 - B0 - 3) / rows; W = 'wicker'
    base = prism(rounded(rect(-BW * .955, -BL * .955, BW * .955, BL * .955, 15), 6), B0, B0 + 3.4, W, 'y', bev=1, bseg=1); out.append(move(base, BX, BF, 0))
    A, B = rim(0, 0, n), rim(1, 0, n)
    for (a, _), (b, _) in zip(A, B): out.append(tube([(BX + a.x, B0 + 1, BF + a.y), (BX + b.x, B1 + 1, BF + b.y)], 2.0, 4, W, False))
    for j in range(rows):
        y = B0 + 3.2 + (j + .5) * h; k = (y - B0) / (B1 - B0); P = []; red = j == 5
        for i, (p, m) in enumerate(rim(k, 0, n * 2)):
            u = math.sin((i + .5) * math.pi / 2 + j * math.pi); q = p + m * u * 2.75; P.append((BX + q.x, y + (.35 * math.sin(i * 1.7 + j) if not red else 0), BF + q.y))
        out.append(band(P, (0, 1, 0), h - (.5 if not red else 1.0), 1.9 if not red else 1.2, 'ribbon' if red else W, True))
    for s in (0, math.pi):
        P = []
        for i, (p, m) in enumerate(rim(1.02, 0, n * 2)): t = i / (n * 2) * 2 * math.pi * 18 + s; q = p + m * math.cos(t) * 2.3; P.append((BX + q.x, B1 + 2.2 + math.sin(t) * 2.3, BF + q.y))
        out.append(tube(P, 2.8, 5, W))
    # a brass plate with two hooks towards the gun, leather loops on the far side, a bow on the red strip
    out += [slab(rounded(rect(BF - 70, 40, BF + 60, 58, 4), 4), 1.6, 'brass', -33.6, bev=.4, bseg=1)] + [screw(-32.8, 49, BF + q, 2.6, 'darkSteel', 1, 1, kind='slot', seg=12) for q in (-60, 50)]
    y = B0 + 3.2 + 5.5 * h; out.append(bow(BX - BW - 4.4, y + 1, BF - 4, 1.35, 'ribbon', -1))
    for f in (BF - 66, BF + 62): out += [band([(BX - BW - 3.8, B1 + 1, f), (BX - BW - 5.4, B1 - 16, f), (BX - BW - 5.2, B0 + 18, f), (BX - BW - 1.6, B0 + 1, f)], (0, 0, 1), 10, 2, 'gingerGrip'), ringx(-1, [(-BX + BW + 4.6, 0), (-BX + BW + 4.6, 3), (-BX + BW + 6.6, 2.6), (-BX + BW + 7.2, 0)], 'gold', B1 - 17, f, 12)]
    return [move(q, 0, F, 0) for q in out]
def ball(): return [move(blob(0, 0, 0, 22.8, 22.8, 22.8, seed=9, sub=3, rough=.13), 0, AWAY['ball'], 0)]

PARTS = {'body': body, 'trigger': trigger, 'pump': pump, 'needle': needle, 'mag': mag, 'ball': ball}
MOVES = {'pump': slide(-43)}

def lite():
    o = [isect(prism(sym([(13, 4), (24, 13), (31, 34), (31, 66), (16, 87)]), -60, 191, K, 'f'), slab([(-60, 24), (-44, 8), (60, 4), (191, 6), (191, 88), (-34, 88), (-60, 62)], 80, K)), lathe([(188, 0), (188, 30), (470, 30), (482, 38), (486, 38), (470, 24), (440, 0)], K, 0, BY, 14)]
    o += [lathe([(-54, 0), (-54, 19), (-74, 19), (-76, 14), (-98, 27), (-122, 32.6), (-138, 33)], 'copper', 0, 38, 12), lathe([(-138, 33), (-138, 36), (-220, 36), (-220, 33)], 'gingerGrip', 0, 38, 12), lathe([(-220, 33), (-246, 31), (-266, 10), (-267, 0)], 'copper', 0, 38, 12)]
    o += [slab([(-300, -50), (-280, -50), (-262, 0), (-242, 6), (-242, 78), (-298, 80)], 36, 'wood'), slab([(-315, -52), (-299, -52), (-299, 82), (-313, 80)], 38, 'rubber'), slab([(-270, -30), (-270, -22), (-110, -15), (-50, 6), (-50, -4), (-112, -24)], 8, 'darkSteel')]
    R = [[(u, (f + b) / 2 + v, y + v * .1) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, 10)] for y, b, f, w in [(12, -37, 14, 13.8), (-16, -40.4, 8, 14.8), (-40, -44, 0, 15), (-104, -54, -13, 15)]]; o.append(loft(R, 'birch'))
    o += [lathe([(236, 0), (236, 17), (242, 21), (330, 21), (336, 17), (336, 0)], 'birch', 0, 10, 10), rod(0, 11, 190, 466, 9, 'steel', 8), box(0, 40, 443, 40, 78, 14, 'black'), rod(0, BY, 436, 450, 33.4, 'black', 12), lathe([(344, 0), (344, 34), (352, 37), (372, 37), (381, 34), (381, 0)], 'nordic', 0, BY, 12)]
    for i in range(6): a = 397 + i * 5.2; o.append(lathe([(a, 0), (a, 31.4), (a + 5.2, 31.4), (a + 5.2, 0)], 'candyRed' if i % 2 == 0 else 'cream', 0, BY, 12))
    o += [box(-37, 30, 350, 4, 82, 20, 'nordic'), box(-37, 40, 380, 4, 64, 20, 'nordic'), hull([(-26, 72, 352), (-40, 84, 356), (-38, 70, 374), (-24, 88, 372), (-30, 86, 354)], 'nordic')]
    o += [slab([(8, 10), (5, -20), (10, -36), (54, -37), (66, -30), (68, 6), (63, 6), (60, -29), (52, -32), (13, -31), (9, -18), (12, 10)], 12, 'black'), slab([(30, 10), (29, -18), (32, -27), (37, -8), (39, 10)], 7, 'candyRed')]
    o += [box(-57, 19, 118, 60, 4, 192, 'black'), prism(rounded(rect(BX - 26, 20, BX + 25, 217, 12), 2), 22, 95, 'wicker', 'y'), prism(rounded(rect(BX - 28.4, 17.6, BX + 27, 219.4, 13), 2), 91, 96.4, 'wicker', 'y'), prism(rounded(rect(BX - 27.6, 18.4, BX + 26, 218.6, 13), 2), 70, 77, 'ribbon', 'y')]
    for i in range(4): o += [blob(BX, 94 + (i % 2) * 2, 46 + i * 48, 22, 22, 22, 'snowy', i, 1, .1)]
    o += [lathe([(30, 0), (30, 29), (35, 27), (38, 6), (38, 0)], 'brass', 0, 0, 12, 'x'), lathe([(-10, 0), (-10, 14), (2, 13), (2, 0)], 'brass', 0, 98, 8)]; move(o[-2], 0, 72, BY); move(o[-1], 0, -34, 0)
    for s in (-1, 1): o += [slab([(3, 88), (9, 88), (7, 138), (3, 138)], 3, 'gold', s * 14), slab([(3, 106), (6, 104), (8, 118), (5, 118)], 3, 'gold', s * 21), slab([(441, 90), (445, 90), (445, 144), (441, 144)], 2.4, 'brass', s * 8)]
    o += [box(0, 144, 443, 18, 2.4, 3, 'brass'), box(0, SY, 443, 4, 4, 4, 'bead'), blob(0, 86, 462, 14, 4, 12, 'snowy', 20, 1, .3), blob(2, 20, 480, 17, 4, 5, 'snowy', 3, 1, .3)]
    return o

def share(c, n, mat):
    x, f, y = c; w = 1.0
    if f > 900: return 1.0                                                  # the ball
    if f > 700:                                                             # the basket: what faces the gun is seldom seen
        if n.x > .6 and x > -40: return .35
        return .95 if n.x < -.4 or n.z > .5 else .55 if y < 60 else .8
    if mat == 'dark': return .2
    r = math.hypot(x, y - BY)
    if 200 < f < 470 and r < R0 - 1 and mat != 'steel': return .22
    if mat in ('nordic', 'snowy', 'sugar'): return .75
    if 190 < f < 430: w = .9 if n.z > -.3 else .45
    elif f < -60: w = .62
    elif f < 190: w = .8 if x < -20 and f > 10 else 1.05
    if f > 430: w = .8
    if n.z < -.6: w *= .55
    if n.x > .8 and x > 10: w *= .74
    return w

if __name__ == '__main__': run('snowball', PARTS, lite, share, (receiver, pistolgrip, flask, barrel, sights, gauge, needle, scarf, snow, trigger, pump, mag, ball, lite), MOVES, home=AWAY)
