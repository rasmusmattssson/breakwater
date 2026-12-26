# Christmas bauble grenade and sharpened candy-cane knife, one file for both.   bash tools/turn.sh bash blender/bake.sh frag 1024
# Same size and places as in src/weapons/props.js: grenade centred on its body, up = up; knife with its blade along +x, handle centred on the origin.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
look('bauble', 0xb01020, .12, .9); look('caneRed', 0xb8141e, .14, 0); look('caneWhite', 0xefe8dc, .14, 0); look('sugar', 0xf6f0ea, .2, 0); look('wrap', 0x1f4d2b, .6, 0); look('blade', 0xb8141e, .1, 0)

# ---------- grenade ----------
R = 29
def globe(rows, mat, n=84, lobes=14, deep=1.5):
    """Ribbed glass: rings (height, how deep the ribs are 0..1) on a ball of radius R."""
    out = []
    for y, k in rows:
        q = math.sqrt(max(.04, R * R - y * y)); out.append([(math.cos(a) * (q - deep * k * (1 - abs(math.sin(a * lobes / 2)) ** .8)), math.sin(a) * (q - deep * k * (1 - abs(math.sin(a * lobes / 2)) ** .8)), y) for a in (i / n * 2 * math.pi for i in range(n))])
    return loft(out, mat)
def grenade():
    lat = lambda a, b, n: [math.sin(a + (b - a) * i / n) * R for i in range(n + 1)]
    up = lat(math.asin(8.2 / R), 1.36, 10); lo = lat(-1.53, math.asin(-8.2 / R), 12)
    fade = lambda y: min(1, (abs(y) - 8.2) / 3.5) * min(1, math.sqrt(max(0, 1 - (y / R) ** 2)) / .5)
    out = [globe([(y, fade(y)) for y in up], 'bauble'), globe([(y, fade(y)) for y in lo], 'bauble')]
    out.append(lathe([(-9, 0), (-9, 27.2), (-6, 28.0), (-3, 28.5), (0, 28.7), (3, 28.5), (6, 28.0), (9, 27.2), (9, 0)], 'caneWhite', seg=64, axis='y'))
    for s in (-1, 1): out.append(lathe([(s * 8.8 - 1.5, 0), (s * 8.8 - 1.5, 27.8), (s * 8.8 - .8, 28.8), (s * 8.8 + .8, 28.8), (s * 8.8 + 1.5, 27.8), (s * 8.8 + 1.5, 0)], 'gold', seg=64, axis='y'))
    ball = lambda: lathe([(-9, 0), (-9, 27.6), (-6, 28.45), (-3, 28.95), (0, 29.15), (3, 28.95), (6, 28.45), (9, 27.6), (9, 0)], 'gold', seg=64, axis='y')
    for i in range(8): out.append(isect(ball(), move(move(flake(6.8, 1.15, 12, 'gold', i % 2), 27), rz=i * 45 + 22.5)))
    # crimped cap, then the fuse: threaded collar, body and head
    crown = lathe([(24.6, 0), (24.6, 13.6), (25.6, 14.2), (28.6, 11.6), (30.6, 10.8), (34, 10.8), (35, 10.2), (35, 0)], 'gold', seg=48, axis='y')
    crown = cut(crown, *[move(box(0, 25.4, -13.4, 1.5, 6, 3.2, 'gold'), rz=i * 22.5) for i in range(16)]); out.append(crown)
    out.append(lathe([(34.8, 0), (34.8, 9.3), (35.4, 9.3), (35.8, 8.6), (36.4, 9.3), (37, 8.6), (37.6, 9.3), (38.2, 8.6), (38.6, 9.2), (39, 10.2), (46.6, 10.2), (47.4, 9.4), (47.4, 8.2), (52, 8.2), (53, 7.2), (53, 0)], 'darkSteel', seg=36, axis='y'))
    out += [cut(box(0, 49.4, 0, 13, 7.6, 12, 'darkSteel', .8, 1), box(0, 51.6, 0, 20, 5.6, 8.4, 'dark')), pin(-7.6, 7.6, 51, 3.6, 1.2, 'steel', 10, .3)]
    return out
def lever():
    o = slab([(4, 53.5, 2), (-6, 56.5, 3), (-16, 53, 4), (-29.6, 31, 10), (-34.6, 4, 20), (-33.8, -20, 2), (-32.4, -21, .6), (-32.8, 4, 20), (-28, 30.2, 10), (-15, 50.8, 4), (4, 50.8, .5)], 11.5, 'steel', seg=5, bev=.5, bseg=1)
    return [cut(o, slab([(-42, 16, 3), (-26, 16, 3), (-26, -14, 3), (-42, -14, 3)], 3.4, 'steel', seg=3)), pin(-6.6, 6.6, 53.6, 1.8, 1.5, 'steel', 12, .3)]
def ringpin():
    ring = wire([(27.5 + math.cos(a) * 11.5, 43.5 + math.sin(a) * 11.5, math.sin(a * 2)) for a in (i / 12 * 2 * math.pi for i in range(12))], 1.15, 'gold', 10, 4, True)
    knot = bow(38.6, 43.5, 0, .5, 'ribbon', 1)
    return [ring, pin(-11, 17.5, 44.5, 0, 1.2, 'steel', 10, .3), knot]

# ---------- knife, built with its blade forward and turned to +x at the end ----------
STRIPE = (['caneRed'] * 10 + ['caneWhite'] * 4 + ['caneRed'] * 2 + ['caneWhite'] * 3 + ['caneRed'] * 2 + ['caneWhite'] * 11)
def cane(path, r, lead=46):
    """Round stick along points (f, y) in the middle plane, with its stripes wound round it as separate faces."""
    P = [Vector((0, p[0], p[1])) for p in path]; rings = []; s = 0; n = len(STRIPE)
    for i, p in enumerate(P):
        T = (P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]).normalized(); N = T.cross(Vector((1, 0, 0))); s += (p - P[i - 1]).length if i else 0; q = r(i / (len(P) - 1)) if callable(r) else r
        rings.append([p + (Vector((1, 0, 0)) * math.cos(a) + N * math.sin(a)) * q for a in (k / n * 2 * math.pi + s / lead * 2 * math.pi for k in range(n))])
    o = loft(rings, 'caneRed'); o.data.materials.append(material('caneWhite'))
    for i, f in enumerate(o.data.polygons):
        if i < (len(P) - 1) * n: f.material_index = 0 if STRIPE[i % n] == 'caneRed' else 1
        else: f.material_index = 1
    return o
def off(points):
    """Everything on the outside of a plane through three points, as a big block to grind away with. The first corner list also says which side: the point given last is kept."""
    a, b, c, keep = [Vector((p[0], p[2], p[1])) for p in points]; n = (b - a).cross(c - a).normalized()
    if (keep - a).dot(n) > 0: n = -n
    u = (b - a).normalized(); v = n.cross(u); m = (a + b) / 2; k = 160
    q = [m + u * x * k + v * y * k + n * z for z in (0, 120) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; return hull([(p.x, p.z, p.y) for p in q], 'sugar')
def knife():
    r = 10.4; b = rod(0, 0, 58, 218, r, 'caneRed', 40); tip, k = (0, 2.5, 214), (0, 4, 120)
    main = [[(0, -r, 60), (0, -r, 160), (s * 6.4, 5.6, 60), k] for s in (-1, 1)] + [[(0, -r + .2, 164), tip, (s * 6.0, 8.6, 160), k] for s in (-1, 1)] + [[(-9, r + .1, 146), (9, r + .1, 146), tip, k]]
    hone = [[(0, -8.6, 60), (0, -8.6, 160), (s * 2.9, -5.0, 60), k] for s in (-1, 1)] + [[(0, -8.6, 161.5), (0, 2.5, 212), (s * 2.9, -5.0, 158), k] for s in (-1, 1)]
    b = cut(b, *[off(q) for q in main + hone])
    # the stripes run right through the glass and are drawn by the shader; only the honed edge is a surface of its own
    planes = []
    for q in hone: v = [Vector((c[0], c[2], c[1])) for c in q[:3]]; planes.append((v[0], (v[1] - v[0]).cross(v[2] - v[0]).normalized()))
    b.data.materials.clear(); [b.data.materials.append(material(m)) for m in ('blade', 'sugar')]
    for f in b.data.polygons: c = Vector(f.center); n = Vector(f.normal); f.material_index = 1 if any(abs((c - a).dot(k)) < .02 and abs(n.dot(k)) > .999 for a, k in planes) else 0
    out = [b]
    bend = [(-56, 0), (-60, 0), (-64, 0)] + [(-67 - math.sin(a) * 17, -17 + math.cos(a) * 17) for a in (math.radians(d) for d in range(0, 173, 4))]
    out.append(cane(bend, lambda t: 9.3 * math.sqrt(1 - max(0, (t - .87) / .13) ** 2 * .84)))
    # handle: waxed ribbon wound tightly over the stick, brass guard and ferrule
    prof = [(-57, 0), (-57, 10)]; n = 21
    for i in range(n): f = -56 + i * 5.1; g = 11.7 + 1.1 * math.sin(max(0, min(1, (i + .5) / n)) * math.pi); prof += [(f + .2, g - .9), (f + 1.1, g), (f + 4.0, g), (f + 4.9, g - .9)]
    h = lathe(prof + [(52, 10), (52, 0)], 'wrap', seg=20); h.data.transform(Matrix.Diagonal((.92, 1, 1.06, 1))); out.append(h)
    out.append(lathe([(-61, 0), (-61, 10.2), (-60, 11.4), (-57.4, 11.4), (-56.4, 12.2), (-54.8, 12.2), (-54, 11.4), (-54, 0)], 'gold', seg=32))
    g = slab([(51.4, -19, 3), (58.6, -19, 3), (60, -8, 6), (60, 8, 6), (58.6, 17, 3), (51.4, 17, 3)], 15, 'gold', seg=6, bev=2.4, bseg=4); out.append(g)
    for y in (-21.4, 19.6): out.append(move(lathe([(-5, 0)] + [(-math.cos(a) * 5, math.sin(a) * 5) for a in (i / 9 * math.pi for i in range(1, 9))] + [(5, 0)], 'gold', seg=26), 0, 55, y))
    for s in (-1, 1): out.append(move(flake(4.3, 1.2, .8, 'jewel', 0), s * 7.6, 55.7, -1))
    out += [bell(-9.6, -28, -84, 5.4)]
    return [move(o, rz=-90) for o in out]
PARTS = {'body': grenade, 'lever': lever, 'pin': ringpin, 'knife': knife}
def share(c, n, mat): return .3 if mat == 'dark' else 1.4 if mat == 'gold' else 1.0
run('frag', PARTS, None, share, (grenade, lever, ringpin, knife), None)
