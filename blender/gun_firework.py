# Midnight, the firework launcher.   blender -b --factory-startup -P blender/gun_firework.py -- count travel | bake size=1024
# A short, fat signal mortar that breaks open in the middle: a dark blue tube full of painted stars, a blued frame with a gold moon, a walnut stock.
# The plate the shooter looks at is a clock. It stands at twelve when a rocket is in the tube. `tube` turns about the hinge; the rocket (`mag`) goes in from behind.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
from mathutils import noise
for n, h, r, m in [('midnight', 0x14264e, .2, 0), ('paperRed', 0xa5161c, .5, 0), ('paperWhite', 0xe6dcc4, .6, 0), ('cable', 0x24501f, .45, 0), ('glowRed', 0xff3020, .4, 0), ('glowGreen', 0x30e060, .4, 0), ('glowBlue', 0x4070ff, .4, 0), ('snowy', 0xe8eef4, .75, 0), ('dial', 0xe4dac2, .3, 0)]: look(n, h, r, m)
TY, SY, HINGE = 62, 124, (158, 8)                    # middle of the tube, the line of sight, the hinge (forward, up)
M, F = 'midnight', 'blued'
AWAY = {'mag': 780}

def star(R, r, x, y, f0, f1, mat, n=5, a0=0): return prism([(x + math.sin(a0 + i * math.pi / n) * (R if i % 2 == 0 else r), y + math.cos(a0 + i * math.pi / n) * (R if i % 2 == 0 else r)) for i in range(2 * n)], f0, f1, mat, 'f')
def starx(R, r, s, x, y, f, d, mat, n=5): return slab([(f + math.sin(i * math.pi / n) * (R if i % 2 == 0 else r), y + math.cos(i * math.pi / n) * (R if i % 2 == 0 else r)) for i in range(2 * n)], d, mat, s * x)
def moon(R, r, off, a0, a1, n=11):
    """A crescent as an outline round the origin, its horns up: outer arc and inner arc."""
    A = [(math.sin(a) * R, -math.cos(a) * R) for a in (a0 + (a1 - a0) * i / n for i in range(n + 1))]
    p = A[0]; b0 = math.atan2(p[0], -(p[1] - off)); return A + [(math.sin(b) * r, off - math.cos(b) * r) for b in (-b0 + (2 * b0) * i / n for i in range(1, n))]
def blob(x, y, f, a, b, c, mat='snowy', seed=0, sub=2, rough=.4):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts: d = v.co.normalized(); k = 1 + rough * noise.noise(d * 1.7 + Vector((seed * 3.1, seed, 7))) + rough * .5 * noise.noise(d * 4.1 + Vector((seed, 5, seed * 2.3))); v.co = Vector((d.x * a * k + x, d.y * c * k + f, d.z * b * k + y))
    return new_obj(bm, mat)

# ---------- the frame ----------
def frame():
    o = slab([(-52, 47, 5), (-52, 9, 5), (-34, 0, 14), (62, -4, 10), (140, -9, 14), (168, -6, 9), (170, 14, 9), (160, 20, 5), (78, 20, 3), (78, 50), (50, 50), (48, 24, 4), (36, 25, 12), (-14, 42, 26)], 33, F, seg=6, bev=3.2, bseg=2)
    o = cut(o, rod(0, TY, 76.4, 200, 39, F, 40), box(0, 9, 160, 17, 44, 36, F), *[slab(rounded([(-42, 38, 5), (-42, 14, 5), (-30, 8, 12), (58, 2, 8), (66, 10, 4), (58, 18, 5), (32, 20, 12), (-14, 36, 20)], 4), 3, F, s * 16.8, bev=.6, bseg=1) for s in (-1, 1)]); out = [o]
    # the breech plate; behind it the clock: gold rim, cream dial, a mark for every hour
    out += [lathe([(47, 0), (47, 35.6), (47, 39), (49, 42.6), (53, 44), (70, 44), (75, 42.4), (75.8, 39), (75.8, 0)], F, y=TY, seg=44), hoop([(49, 34.4), (43.6, 35), (42.4, 36.2), (42.6, 38), (45, 40.4), (48, 41), (49, 40)], 'gold', y=TY, seg=44)]
    out[1] = cut(out[1], rod(0, TY, 40, 48.6, 35, F, 44)); out.append(lathe([(48.2, 0), (48.2, 35.2), (49.2, 35.2), (49.2, 0)], 'dial', y=TY, seg=40))
    for i in range(12):
        if i % 3: out.append(move(box(0, 29.4, 48.0, 1.5, 4.4, .7, 'dark'), 0, 0, TY, ry=i * 30))
    # moon and stars let into both sides, the hinge, screws
    mo = moon(12, 9.6, 4.2, -2.45, 2.45)
    out += spin(lambda i: prism([(math.sin(j * math.pi / 5) * (5.2 if j % 2 == 0 else 2.2), 61.5 + math.cos(j * math.pi / 5) * (5.2 if j % 2 == 0 else 2.2)) for j in range(10)], 43, 45, 'gold', 'y', bev=.5, bseg=1), 10, TY, a0=18)
    for s in (-1, 1):
        q = slab([(-12 + u * .74 - v * .67, 22 + u * .67 + v * .74) for u, v in mo], 1.8, 'gold', s * 15.9); out.append(q)
        out += [starx(R, R * .42, s, 15.8, y, f, 1.6, 'gold') for R, y, f in ((4.4, 22, -9), (2.6, 11, 56), (3.4, 13, 30), (2.4, 20, 18), (2.8, 9, 8), (2.6, 32, -34))]
        out += [screw(s * 16.4, y, f, 3.0, 'brass', s, 1.2, kind='slot', seg=10) for y, f in ((-1, 128), (12, 100))] + [ringx(s, [(16, 8.6), (19, 8.2), (20.4, 6.6), (20.8, 3.4), (20.4, 0)], 'brass', HINGE[1], HINGE[0], 20)]
    # the match that lights the rocket: a pan on the left with powder in it, a leaf spring
    out += [ringx(-1, [(15, 5.4), (21, 5.4), (22.4, 4.4), (22.4, 3.6), (19.4, 2.6), (19.4, 0)], 'brass', 31, 24, 16)]
    # guard, wide enough for a mitten
    out.append(slab([(6, 6), (4, -18, 9), (9, -35, 11), (55, -36.6, 9), (67, -30, 6), (70, 0), (65.6, 0), (62.6, -27, 4), (53.6, -32.4, 7), (12.4, -31, 8), (8.2, -17, 8), (10.6, 6)], 13, 'brass', seg=5, bev=1.3))
    return out

def striker():
    """The arm with the burning match, bent like an S, cocked back."""
    P = [(-20.4, 30, 26), (-20.8, 38, 20), (-21, 49, 20), (-21, 58, 27), (-21, 62, 37)]; out = [wire(P, 2.5, 'steel', 8, 5), ringx(-1, [(16, 6), (21.6, 6), (23.6, 4.8), (24, 2.6), (23.6, 0)], 'brass', 30, 26, 16)]
    out += [box(-21, 63, 39.6, 7, 7, 7, 'steel', 1.4, 2), pin(-26.4, -16, 64.6, 39.6, 1.5, 'brass', 10, .3), wire([(-21, 66.6, 31), (-21, 65, 37), (-21, 62.4, 44), (-21, 59, 48)], 1.9, 'cream', 7, 4), lathe([(47, 0), (47, 1.9), (50.4, 1.5), (51.4, 0)], 'bead', -21, 0, 8)]
    move(out[-1], 0, 0, 57.6); return [move(q, 0, -36, -7) for q in out]
STRIKE = (-10, 23)

def pistolgrip():
    return [grip([(12, -36, 13.4, 13.6, 3.6), (3, -36.6, 13.6, 13.8, 3.4), (-6, -38, 11.8, 14.1, 3), (-16, -39.6, 7.8, 14.6, 2.7), (-28, -41.6, 3, 14.9, 2.6), (-40, -43.8, -.4, 15, 2.5), (-54, -46.1, -2.6, 14.8, 2.5), (-68, -48.8, -5.4, 14.7, 2.5), (-84, -51.6, -9, 15.2, 2.6), (-97, -54, -12.6, 16, 2.8), (-102, -53.4, -14, 14.6, 2.8)],
                 'wood', 'gingerGrip', groove=(1.1, -14, -72, 19.5), panel=(4, -3), edge='gold', rim=.7), slab([(-55, -101.4, 2), (-12.6, -101.4, 2), (-13.6, -106, 3), (-53, -106, 3)], 29, 'brass', bev=1.2, bseg=2)]

def stock():
    beam = lambda R: loft([[(u, f, v) for u, v in super_ring(0, (a + b) / 2, w, (a - b) / 2, p, 32)] for f, a, b, w, p in R], 'wood')
    o = beam([(-46, 46, 9, 15.4, 4), (-56, 46.6, 10, 16.4, 3.4), (-78, 46, 13.6, 15.6, 2.9), (-104, 45.4, 15, 15, 2.8), (-126, 45.6, 11, 15.4, 2.8), (-150, 47.6, 0, 16.4, 2.8), (-180, 49.4, -14, 17.6, 2.9), (-220, 49, -29, 18.4, 3), (-262, 47, -43, 19, 3.2), (-298, 44.6, -53, 19.2, 3.6)])
    o = union(o, slab([(-60, 16, 3), (-44, 16, 3), (-44, 40, 3), (-60, 40, 3)], 24, 'wood', bev=2)); out = [o]
    out += [slab([(-316, -56, 7), (-301, -57, 2), (-301, 48, 2), (-314, 46, 9), (-311, -4, 60)], 38.4, 'rubber', seg=5, bev=4.6, bseg=2), slab([(-302.4, -55.6, 2), (-296.6, -55, 1), (-296.6, 47, 1), (-302.4, 47.4, 2)], 39.6, 'brass', bev=.7, bseg=1)]
    out[1] = cut(out[1], *[box(0, q, -313.4, 60, 2.4, 4, 'rubber') for q in range(-46, 42, 10)])
    # leather for the cheek with cream lacing, a ring of brass at the wrist, a gold star on each side
    prof = [(-142, 16.0, 13), (-143.6, 18.6, 15.8), (-148, 19.7, 17.2), (-180, 20.4, 17.4), (-226, 20.8, 17.4), (-231, 20.4, 17), (-234, 19.2, 15.6), (-235.4, 16.4, 13)]
    out.append(loft([[(u, f, 33.4 + v + (f + 190) * .016) for u, v in super_ring(0, 0, w, h, 2.9, 30)] for f, w, h in prof], 'gingerGrip'))
    for i in range(6): f = -152 - i * 14; out += [wire([(-20.6, 40, f), (-22, 34, f - 5), (-20.8, 27, f - 10)], 1.0, 'cream', 5, 2), wire([(-20.8, 27, f), (-22.6, 34, f - 5), (-20.6, 40, f - 10)], 1.0, 'cream', 5, 2)]
    out.append(loft([[(u, f, v) for u, v in super_ring(0, 28.4, w, h, 3.2, 28)] for f, w, h in ((-53.6, 14, 15), (-53.6, 17.4, 19.4), (-55, 18.4, 20.4), (-60, 18.2, 20.2), (-61.4, 17, 19), (-61.4, 14, 15))], 'brass'))
    for s in (-1, 1): out += [starx(9.4, 3.9, s, 18.9, -22, -268, 2, 'gold')] + [starx(3, 1.2, s, 18.8, y, f, 2, 'gold') for y, f in ((-6, -284), (-36, -282), (-10, -248))] + [screw(s * 19, 30, -286, 3, 'brass', s, 1.2, kind='slot', seg=10)]
    return out + [blob(-10, 46.8, -276, 6, 2, 13, seed=8), blob(5, 45.6, -286, 9, 2.2, 8, seed=9), box(0, -44, -262, 9, 9, 13, 'brass', 1.2, 2), pin(-6, 6, -46, -262, 2.6, 'darkSteel', 10, .5), wire([(-5.4, -46, -262), (-7.4, -55, -262), (0, -61, -262), (7.4, -55, -262), (5.4, -46, -262)], 1.4, 'darkSteel', 8, 4)]

# ---------- the tube with all that sits on it ----------
def pipe():
    out = [hoop([(90, 30.6), (90, 37), (374, 37), (374, 30.6)], M, y=TY, seg=44)]
    out += [hoop([(76.6, 30.6), (76.6, 36), (78, 38.2), (88, 38.2), (90, 40), (94, 40), (96, 38.4), (97, 36.6), (90, 36.6), (90, 30.8)], 'brass', y=TY, seg=44)]
    # the mouth: a rolled brass lip with a crown of rays, like a sun
    out.append(hoop([(368, 36.6), (369, 38.6), (373, 39.4), (377, 38.8), (381, 39.6), (387, 42.6), (391, 46), (393.6, 47), (396, 46.4), (396.4, 44.6), (392, 40.6), (384, 34.6), (376, 31.4), (370, 30.6), (370, 36.6)], 'brass', y=TY, seg=44))
    ray = lambda i: hull([(-4.6, 44, 390), (4.6, 44, 390), (-4.6, 44, 395), (4.6, 44, 395), (0, 56 if i % 2 == 0 else 52, 396.4), (0, 45, 397.4)], 'gold', .4, 1)
    out += spin(ray, 12, TY, a0=15)
    for f in (141, 337): out.append(hoop([(f - 5, 36.8), (f - 5, 38.4), (f - 3.6, 39.4), (f + 3.6, 39.4), (f + 5, 38.4), (f + 5, 36.8)], 'brass', y=TY, seg=44)); out += spin(lambda i: rody(0, f, 39, 40.4, 1.9, 'gold', 8, .5), 9, TY, a0=20)
    # the eye the hinge pin goes through, a hook that catches the breech plate
    out += [slab([(140, 26), (148, 0, 8), (158, -3, 9), (168, 1, 9), (170, 26)], 15, F, bev=1, bseg=1), slab([(90, 100.4), (78, 100.4), (70, 107.6, 1), (72, 109.4, 1), (92, 105, 3)], 9, 'steel', bev=.8, bseg=1)]
    return out

def foregrip():
    """Half a sleeve of walnut under the tube, with grooves for the fingers and gold ends."""
    o = isect(prism(rounded(sym([(17, 5, 9), (36, 21, 16), (45, 50, 9), (42.4, 68, 3)]), 5), 192, 322, 'wood', 'f'), slab([(192, 12, 14), (206, 3, 22), (306, 3, 22), (322, 14, 12), (322, 64, 10), (310, 70, 6), (204, 70, 6), (192, 64, 10)], 110, 'wood', seg=5)); o = bevel(o, 2, 2, 34)
    o = cut(o, rod(0, TY, 180, 340, 37.3, 'wood', 36), *[hoop([(f - 3.4, 60), (f - 1.6, 54.6), (f + 1.6, 54.6), (f + 3.4, 60)], 'wood', y=TY, seg=36) for f in range(218, 304, 16)])
    # a gold line round the name on each side, a thin gold band at both ends
    frame_ = lambda s: wire([(s * (45.2 - max(0, y - 52) * .12), y, f) for f, y in rounded([(212, 41, 5), (302, 41, 5), (302, 60.6, 5), (212, 60.6, 5)], 4)], .8, 'gold', 5, 1, True)
    return [o, frame_(-1), frame_(1)] + [screw(s * 44.8, 34, f, 3, 'brass', s, 1.2, kind='slot', seg=10) for s in (-1, 1) for f in (203, 311)]

def sights():
    """Behind lies a crescent moon, in front stands a star: it goes in between the horns."""
    mo = moon(11.6, 9.4, 3.6, -2.3, 2.3); o = prism([(x, SY + 5.6 + y) for x, y in mo], 101.4, 104.6, 'gold', 'f')
    out = [bevel(o, .6, 1, 30), slab([(95, 98, 2), (111, 98, 2), (107, 104, 4), (105, 119, 1), (101, 119, 1), (99, 104, 4)], 7, 'brass', bev=.8, bseg=1)]
    return out + [star(6.2, 2.7, 0, SY, 354.6, 357.4, 'gold'), lathe([(353.6, 0), (353.9, 1.3), (354.6, 1.7), (355, 0)], 'bead', y=SY, seg=10), slab([(348, 98, 2), (364, 98, 2), (360, 103, 4), (357, 121, .4), (355, 121, .4), (352, 103, 4)], 4.4, 'brass', bev=.6, bseg=1)]

def lights():
    """Old fairy lights with big bulbs, wound round the tube three times."""
    R = 38.4; pt = lambda u, r=R: (math.sin(u) * r, TY + math.cos(u) * r, 118 + (u / (2 * math.pi)) * 72); u0, u1 = .5, 2 * math.pi * 3.02; n = 64; out = [wire([pt(u0 + (u1 - u0) * i / n, R + .5 * math.sin(i * 1.9)) for i in range(n + 1)], 1.05, 'cable', 5, 1)]
    col = ['glowRed', 'bead', 'glowGreen', 'glowBlue']; k = 0
    for i in range(27):
        u = .62 + i * .685; a = (u + math.pi) % (2 * math.pi) - math.pi; x, y, f = pt(u)
        if u > u1 or abs(a) < .3 or abs(a) > 2.6 or abs(f - 141) < 7 or abs(f - 337) < 7 or f > 330 or (192 < f < 322 and abs(a) > 1.35): continue
        t = .5 if i % 2 else -.45; m = [lathe([(-1, 0), (-1, 2.7), (3.6, 2.7), (4.2, 2.2), (4.2, 0)], 'cable', seg=8), lathe([(4, 0), (4, 2.2), (6.2, 3.7), (9.4, 3.9), (13, 2.3), (15.4, .5), (15.6, 0)], col[k % 4], seg=9)]; k += 1
        for q in m: out.append(move(move(q, rx=90), rx=math.degrees(t))); d = out[-1]; move(d, 0, 0, 0, ry=math.degrees(a)); move(d, x, f, y)
    return out

def dressing():
    return [bow(-38.6, 96 - 22, 356, 1.25, 'ribbon', -1), blob(0, 99.4, 126, 12, 2.6, 7, seed=3), blob(-8, 98.4, 300, 11, 2.6, 15, seed=4), blob(9, 98.6, 276, 9, 2.4, 10, seed=5), blob(6, 100.6, 372, 13, 2.6, 5, seed=6)]
def tube(): return pipe() + foregrip() + sights() + lights() + dressing()

# ---------- small parts ----------
def trigger(): return [slab([(30, 8), (30.6, -8), (28.4, -18, 9), (31.4, -27, 1.6), (35, -26.8, 1.6), (33.6, -18, 10), (36.6, -7, 4), (39.4, 8)], 8, 'gold', seg=5, bev=1.4)]
def minute(): return [prism([(x, TY + y) for x, y in ((-2, -7), (2, -7), (2.6, 14), (1.1, 28), (0, 31), (-1.1, 28), (-2.6, 14))], 45.0, 45.9, 'darkSteel', 'f'), rod(0, TY, 43.6, 47, 3, 'gold', 14, .5)]
def hour(): return [prism([(x, TY + y) for x, y in ((-2.4, -5), (2.4, -5), (2, 9), (4.6, 14), (0, 22), (-4.6, 14), (-2, 9))], 46.6, 47.5, 'darkSteel', 'f')]
def rocket():
    """Paper tube in candy stripes, a cap of gold foil, a cream label, a gold ribbon at the tail and a short fuse."""
    A = AWAY['mag']; y = TY; ring = lambda r, n=30: [(math.sin(i / n * 2 * math.pi) * r, y + math.cos(i / n * 2 * math.pi) * r) for i in range(n)]; out = [striped(ring(27), 130, 256, 62, 2, 'paperRed', 'paperWhite', cy=y)]
    out += [lathe([(248, 0), (248, 27.6), (251, 28.8), (254, 28.6), (257, 27.6), (274, 22.6), (292, 15.6), (310, 7.8), (320, 3.6), (323, 4.6), (327, 4.8), (331, 3.4), (333, 0)], 'gold', y=y, seg=30), hoop([(170, 26.8), (170, 27.5), (214, 27.5), (214, 26.8)], 'paperWhite', y=y, seg=30)] + [hoop([(f - 1.4, 26.8), (f - 1.4, 28), (f + 1.4, 28), (f + 1.4, 26.8)], 'gold', y=y, seg=30) for f in (170, 214)]
    pl = []; N = 32
    for f, r, w in ((130, 27, 0), (128, 26.6, .3), (122, 20, 1.6), (117, 13.6, 2.2), (113, 12.4, 1.6), (108, 15, 2.6), (101, 19.6, 4.2), (100, 18.6, 4.0), (106, 13.4, 2.2)): pl.append([(math.sin(a) * (r + w * math.cos(8 * a)), f, y + math.cos(a) * (r + w * math.cos(8 * a))) for a in (i / N * 2 * math.pi for i in range(N))])
    out += [loft(pl, 'paperWhite'), hoop([(110.6, 11), (110.6, 14.8), (112, 16), (116, 16), (117.4, 14.8), (117.4, 11)], 'gold', y=y, seg=18), wire([(0, y, 112), (1, y + 1, 102), (-3, y - 1, 96), (3, y + 3, 92)], 1.5, 'cream', 6, 3), rod(6, y - 5, 94, 114, 2.6, 'birch', 8, .5)]
    return [move(q, 0, A, 0) for q in out]

PARTS = {'body': lambda: frame() + pistolgrip() + stock(), 'tube': tube, 'striker': striker, 'trigger': trigger, 'minute': minute, 'hour': hour, 'mag': rocket}
def about(f, y, a): return Matrix.Translation((0, f, y)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, -f, -y))
OPEN = .72
MOVES = {'tube': lambda t: about(*HINGE, -OPEN * t), 'striker': lambda t: about(*STRIKE, -.5 * t)}

def lite():
    o = [slab([(-52, 46), (-52, 9), (-32, 0), (62, -4), (166, -8), (170, 14), (160, 20), (78, 20), (78, 50), (50, 50), (48, 24), (36, 26), (-14, 41)], 32, F), lathe([(44, 0), (44, 40), (52, 44), (72, 44), (76, 39)], F, 0, TY, 14), lathe([(43, 0), (43, 34), (44, 34)], 'dial', 0, TY, 14), hoop([(42.6, 33.4), (42.6, 38), (46, 41), (46, 33.4)], 'gold', 0, TY, 14)]
    o += [lathe([(76, 39), (90, 40), (97, 37)], 'brass', 0, TY, 14), lathe([(97, 37), (370, 37)], M, 0, TY, 14), lathe([(368, 39), (380, 39.4), (394, 47), (396, 45), (384, 34), (372, 30), (372, 0)], 'brass', 0, TY, 14)] + [hoop([(f - 5, 36), (f - 4, 39.6), (f + 4, 39.6), (f + 5, 36)], 'brass', 0, TY, 14) for f in (141, 337)]
    o += [move(hull([(-5, 43, 390), (5, 43, 390), (0, 55, 396.4), (0, 43, 397)], 'gold'), 0, 0, TY, ry=i * 40 + 20) for i in range(9)] + [lathe([(366, 23), (386, 1), (386.4, 0)], 'gold', 0, TY, 8)]
    o += [isect(prism(sym([(17, 5), (36, 21), (45, 50), (42, 68)]), 192, 322, 'wood', 'f'), slab([(192, 12), (206, 3), (306, 3), (322, 14), (322, 66), (192, 66)], 110, 'wood'))]
    beam = lambda R: loft([[(u, f, v) for u, v in super_ring(0, (a + b) / 2, w, (a - b) / 2, p, 10)] for f, a, b, w, p in R], 'wood')
    o += [beam([(-46, 46, 9, 16, 3.4), (-104, 45.4, 15, 15, 2.8), (-150, 47.6, 0, 16.4, 2.8), (-220, 49, -29, 18.4, 3), (-298, 44.6, -53, 19.2, 3.6)]), loft([[(u, f, 33 + v) for u, v in super_ring(0, 0, w, h, 2.9, 10)] for f, w, h in ((-142, 18, 15), (-146, 20, 17.4), (-231, 21, 17.4), (-235, 18, 15))], 'gingerGrip'), slab([(-315, -56), (-299, -57), (-299, 48), (-313, 46)], 38, 'rubber')]
    R = [[(u, (f + b) / 2 + v, y + v * .1) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, 10)] for y, b, f, w in [(8, -37, 13, 13.8), (-16, -39.6, 7.8, 14.8), (-40, -44, 0, 15), (-104, -54, -13.6, 15)]]; o.append(loft(R, 'wood'))
    o += [slab([(8, 4), (5, -20), (10, -36), (54, -37), (67, -30), (70, 0), (65, 0), (61, -29), (52, -32), (13, -31), (9, -18), (12, 4)], 12, 'brass'), slab([(30, 4), (29, -18), (32, -27), (37, -8), (39, 4)], 7, 'gold')]
    for s in (-1, 1): o += [slab([(-12 + u * .74 - v * .67, 22 + u * .67 + v * .74) for u, v in moon(12, 9.6, 4.2, -2.45, 2.45, 5)], 1.6, 'gold', s * 16.6), starx(9, 4, s, 18.8, -22, -268, 2, 'gold')]
    o += [prism([(x, SY + 5.6 + y) for x, y in moon(11.6, 9.0, 3.6, -2.3, 2.3, 5)], 101, 105, 'gold', 'f'), box(0, 108, 103, 6, 20, 5, 'brass'), star(6.4, 2.8, 0, SY, 354, 358, 'gold'), box(0, 108, 356, 4, 24, 5, 'brass'), wire([(-20.4, 23, -10), (-21, 42, -16), (-21, 55, 1)], 3, 'steel', 5, 2)]
    pt = lambda u, r=38.6: (math.sin(u) * r, TY + math.cos(u) * r, 118 + (u / (2 * math.pi)) * 72); col = ['glowRed', 'bead', 'glowGreen', 'glowBlue']; k = 0
    for i in range(27):
        u = .62 + i * .685; a = (u + math.pi) % (2 * math.pi) - math.pi; x, y, f = pt(u, 44)
        if abs(a) < .3 or abs(a) > 2.6 or f > 330 or (192 < f < 322 and abs(a) > 1.35): continue
        o.append(lathe([(f - 5, 0), (f, 4.2), (f + 5, 0)], col[k % 4], x, y, 5)); k += 1
    return o + [blob(0, 99.6, 290, 13, 3, 20, sub=1, seed=4), box(-40, 76, 356, 4, 12, 22, 'ribbon'), box(-42, 62, 356, 2, 18, 14, 'ribbon')]

def share(c, n, mat):
    x, f, y = c
    if f > 700: return .85 if f - 780 > 118 else .6
    if mat == 'dark': return .25
    r = math.hypot(x, y - TY)
    if 78 < f < 372 and r < 31: return .25
    if mat == 'cable': return .5
    if mat in ('snowy', 'ribbon', 'glowRed', 'glowGreen', 'glowBlue', 'bead'): return .7
    if 42 < f < 50 and r < 36: return 1.3                                    # the clock
    w = .95 if f > 60 else .62 if f < -60 else 1.0
    if n.z < -.6: w *= .55
    if n.x > .8 and x > 10: w *= .74
    if mat == 'brass' and 368 < f and n.y > .3: w *= .6
    return w

if __name__ == '__main__': run('firework', PARTS, lite, share, (frame, pistolgrip, stock, pipe, foregrip, sights, lights, dressing, striker, trigger, minute, hour, rocket, lite), MOVES, home=AWAY)
