# Parts for the opening film: fir branches with needles and snow, the port gate whole and blown up, a wrapped gift.
#   bash tools/turn.sh blender -b --factory-startup -P blender/intro_props.py
# Metres, forward (+Y here) = -Z in the game. src/intro/props.js puts the parts together: trees from branches, the gate from pillars, doors and walls.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_kit import *
reset(); bpy.context.scene.unit_settings.scale_length = 1
C = dict(needle=(0x1a3a26, .85, 0), twig=(0x3a2a1c, .9, 0), snow=(0xe6eefb, .82, 0), concrete=(0x757b82, .9, 0), concrete2=(0x565c63, .9, 0), broken=(0x8d8a84, .95, 0), steel=(0x7d1a18, .5, .35), rib=(0x4a4f56, .5, .7), rust=(0x4a2a1c, .8, .4), wire=(0x9aa3ab, .35, 1), stripeR=(0xb3121d, .5, 0), stripeW=(0xe9e6de, .5, 0),
  lampWarm=(0xffc169, .4, 0), lampRed=(0xff2a14, .4, 0), garland=(0x1d4a2a, .85, 0), bow=(0xa3141c, .6, 0), sign=(0x16202c, .6, .2), letters=(0xf4efe2, .5, 0), hot=(0xff5a14, .8, 0), paper=(0xff0000, .45, 0), ribbon=(0xe9d9b4, .35, 0), char=(0x15120f, .95, 0))
for n, (h, r, m) in C.items(): look(n, h, r, m)
LIN = {n: srgb(h) for n, (h, r, m) in C.items()}
R = random.Random(5); OUT_ = []
def base(m): return m.split('.')[0]
def keep(name, parts, others=(), ao=0.8, low=0.3, rays=26, tint=None, sharp=42, flat=True):
    o = join(parts, name); o.name = name
    if flat: edges_flat(o, sharp)
    def col(p, n, m):
        m = base(m); c = LIN[m]
        if m in ('concrete', 'concrete2', 'broken'): j = 1 + .16 * noise.noise(p * 1.3) + .12 * noise.noise(p * 5) - .22 * smooth((.9 - p.z) / .9); c = [q * j for q in c]
        if m in ('steel', 'rib', 'rust'): j = 1 + .25 * noise.noise(p * 2.1) - .3 * smooth((.7 - p.z) / .7); c = [q * j for q in c]
        return tint(p, n, m, c) if tint else c
    paint(o, col)
    if ao: shade([o], others, ao, low, rays)
    OUT_.append(o); log(name, tris(o)); return o

# ------------------------------------------------------------------ fir branches, 1 m long, pointing forward
def needles(pts, step, size, bm, width=.55):
    """Two combs of needle tufts along a twig, tilted like a shallow V."""
    L = [0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + (b - a).length)
    n = max(2, int(L[-1] / step)); q = spline(pts, n + 1)
    for i in range(n):
        a, b = q[i], q[i + 1]; t = (b - a).normalized(); side = t.cross(Vector((0, 0, 1))).normalized(); k = 1 - .45 * (i / n) ** 2
        for s in (-1, 1):
            l = size * k * R.uniform(.8, 1.25); tip = a.lerp(b, .5) + t * l * R.uniform(.55, .85) + side * s * l + Vector((0, 0, l * R.uniform(-.30, .12)))
            f = bm.faces.new([bm.verts.new(a - t * step * width * .3), bm.verts.new(b + t * step * width * .5), bm.verts.new(tip)]); f.smooth = True
    a = q[-1]; t = (q[-1] - q[-2]).normalized(); side = t.cross(Vector((0, 0, 1))).normalized(); bm.faces.new([bm.verts.new(a - side * size * .3), bm.verts.new(a + side * size * .3), bm.verts.new(a + t * size * 1.4)])
def branch(name, seed, pairs, step, size, snow_tris, cover, fat=1):
    R.seed(seed); bm = bmesh.new(); arch = R.uniform(.05, .11)
    at = lambda t: Vector((.035 * math.sin(t * 5 + seed), t, arch * math.sin(t * 2.4) - .20 * t * t))
    main = [at(i / 12) for i in range(13)]; needles(main[1:], step, size, bm); twigs = [(main, 1)]
    for i in range(pairs):
        t = .10 + .82 * (i + .5) / pairs
        for s in (-1, 1):
            u = min(.97, t + R.uniform(-.03, .03)); l = (.50 * (1 - u) ** .75 + .07) * R.uniform(.82, 1.12); a = math.radians(lerp(58, 34, u) + R.uniform(-6, 6)); o = at(u); d = Vector((math.sin(a) * s, math.cos(a), 0)); sag = R.uniform(.10, .24)
            p = [o + d * l * k + Vector((0, l * .10 * k * k, .02 * math.sin(k * 3) - sag * l * k * k)) for k in (0, .33, .66, 1)]; needles(p, step, size * (.72 + .28 * (1 - u)), bm); twigs.append((p, .8))
    me = bpy.data.meshes.new('n'); bm.to_mesh(me); bm.free(); green = bpy.data.objects.new('n', me); bpy.context.collection.objects.link(green); me.materials.append(material('needle'))
    wood = tube(main[::3] + [main[-1]], [.016, .013, .010, .007, .004, .003][:len(main[::3]) + 1], 'twig', 4)
    # snow lies on the twigs in long pillows, thicker near the middle
    blobs = []
    for p, w in twigs:
        n = 7 if w == 1 else 4
        for i in range(n):
            k = (i + .35) / n
            if R.random() > cover: continue
            q = spline(p, 12)[min(11, int(k * 11))]; r = fat * (.075 if w == 1 else .056) * R.uniform(.75, 1.25) * (1 - .45 * k); blobs.append(ball(q.x, q.z + r * .50, q.y, r * 1.25, r * .72, r * 1.7, (0, 0, R.uniform(-20, 20)), 2))
    sn = melt(blobs, 'snow', .017, 3); lumpy(sn, .010, 9, seed)
    bm = bmesh.new(); bm.from_mesh(sn.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.45], context='FACES'); bm.to_mesh(sn.data); bm.free(); mod(sn, 'DECIMATE', ratio=min(1, snow_tris / max(1, tris(sn))))
    for q in sn.data.polygons: q.use_smooth = True
    def tint(p, n, m, c):
        if m == 'needle': k = smooth(p.length); e = 1 + .35 * noise.noise(p * 9 + Vector((seed, 0, 0))); return [lerp(a, b, k) * e for a, b in zip((.0045, .016, .009), (.020, .062, .034))]
        return c
    o = keep(name, [green, wood, sn], ao=.28, low=.38, rays=18, tint=tint, flat=False)
for i in range(4): branch(f'branch{i}', 11 + i * 7, 7, .048, .076, 230, .88)
for i in range(2): branch(f'twig{i}', 71 + i * 7, 3, .125, .15, 44, 1, 1.5)

# ------------------------------------------------------------------ gate parts. The outside faces -Y (towards the woods).
def slope_snow(x0, x1, y0, y1, z, h, seed, n=7):
    rows = []
    for i in range(n + 1):
        r = []
        for j in range(n + 1):
            u, v = i / n, j / n; e = min(u, 1 - u, v, 1 - v); x, y = lerp(x0, x1, u), lerp(y0, y1, v); r.append(Vector((x, y, z + h * smooth(e * 4.5) * (1 + .5 * noise.noise(Vector((x * .9, y * .9, seed)))) - (.10 if e == 0 else 0))))
        rows.append(r)
    o = grid_mesh(rows, 'snow')
    for q in o.data.polygons: q.use_smooth = True
    if o.data.polygons[0].normal.z < 0: o.data.flip_normals()
    return o
def wreath(x, z, y, r, tall=1):
    out = []; ring = [Vector((x + math.cos(a) * r, y, z + math.sin(a) * r)) for a in [i / 26 * 2 * math.pi for i in range(27)]]; bm = bmesh.new()
    for k in range(3): needles([p + Vector((0, -.05 * k, 0)) + (p - Vector((x, y, z))).normalized() * (.08 * (k - 1)) for p in ring], r * .16, r * .30, bm)
    me = bpy.data.meshes.new('w'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('w', me); bpy.context.collection.objects.link(o); me.materials.append(material('garland')); out += [o, tube(ring, r * .13, 'garland', 6, cap=False)]
    for i in range(9): a = i / 9 * 2 * math.pi + .2; out.append(place_ball(x + math.cos(a) * r, z + math.sin(a) * r, y - r * .18, r * .075, 'lampWarm' if i % 2 else 'lampRed'))
    for s in (-1, 1): out.append(tube(spline([Vector((x, y - r * .2, z - r)), Vector((x + s * r * .45, y - r * .26, z - r * .72)), Vector((x + s * r * .55, y - r * .22, z - r * 1.12)), Vector((x, y - r * .2, z - r))], 12), r * .09, 'bow', 6)); out.append(tube([Vector((x, y - r * .2, z - r)), Vector((x + s * r * .2, y - r * .2, z - r * 1.4)), Vector((x + s * r * .34, y - r * .2, z - r * 1.85))], [r * .05, r * .09, r * .10], 'bow', 6))
    return out
def place_ball(x, z, y, r, m): o = ball(x, z, y, r, r, r, sub=1); o.data.materials.append(material(m)); return o
def stripes(x0, x1, z0, z1, y, n, t=.03):
    """Candy stripes on a board facing the woods."""
    out = []; w = (x1 - x0) / n; sl = (z1 - z0) * .7
    for i in range(-3, n + 3):
        a = x0 + i * w; q = [(a, z0), (a + w, z0), (a + w + sl, z1), (a + sl, z1)]; q = clip(q, x0, x1)
        if len(q) > 2: out.append(grid_poly([Vector((u, y, v)) for u, v in q], 'stripeR' if i % 2 else 'stripeW'))
    return out
def clip(q, x0, x1):
    for lim, s in ((x0, 1), (x1, -1)):
        r = []
        for (a, b), (c, d) in zip(q, q[1:] + q[:1]):
            ia, ic = (a - lim) * s >= 0, (c - lim) * s >= 0
            if ia: r.append((a, b))
            if ia != ic: t = (lim - a) / (c - a); r.append((lim, b + (d - b) * t))
        q = r
        if not q: break
    return q
def grid_poly(pts, m):
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new(p) for p in pts]); f.normal_update()
    if f.normal.y > 0: f.normal_flip()
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); me.materials.append(material(m)); return o
def razor(x0, x1, z, y, r=.34, turns=9):
    return tube([Vector((lerp(x0, x1, t / (turns * 9)), y + math.cos(t / 9 * 2 * math.pi) * r, z + math.sin(t / 9 * 2 * math.pi) * r)) for t in range(turns * 9 + 1)], .016, 'wire', 3, cap=False)
def lights(a, b, sag, n, m0=0):
    p = [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]; return [tube(p, .018, 'rib', 4)] + [place_ball(q.x, q.z - .07, q.y, .07, ['lampWarm', 'lampRed'][(i + m0) % 2]) for i, q in enumerate(p[1:-1])]
def concrete(x, z, f, w, h, l, bev=.12, m='concrete'): return box(x, z, f, w, h, l, m, bev, 2)

def pillar_parts():
    p = [concrete(0, 4.5, 0, 4, 9, 4), concrete(0, .5, 0, 4.7, 1.0, 4.7, .16, 'concrete2'), concrete(0, 8.7, 0, 4.5, .7, 4.5, .12, 'concrete2')]
    for s in (-1, 1): p.append(concrete(s * 1.55, 4.6, -2.1, .5, 7.4, .4, .08, 'concrete2'))
    p += stripes(-1.25, 1.25, 1.35, 2.35, -2.03, 6); p += [box(0, 5.1, -2.02, 1.7, .5, .12, 'rib', .04), box(0, 5.1, -2.06, 1.4, .26, .08, 'lampWarm')]           # a lit slit
    p += [box(0, 9.7, -1.7, 1.1, .6, .5, 'rib', .06), box(0, 9.7, -1.97, .95, .46, .05, 'lampWarm'), rod_(0, 9.0, 1.2, 12.2, .05), place_ball(0, 12.25, 1.2, .12, 'lampRed')]
    return p + [slope_snow(-2.3, 2.3, -2.3, 2.3, 9.03, .38, 3), slope_snow(-2.9, 2.9, -3.2, -1.9, .0, .75, 8), slope_snow(-2.42, 2.42, -2.42, -1.95, 1.0, .16, 4, 5)]
def rod_(x, z0, y, z1, r, m='rib'): return tube([Vector((x, y, z0)), Vector((x, y, z1))], r, m, 6)
keep('pillar', pillar_parts(), ao=1.6)
def door_parts():
    p = [box(-2.2, 3.05, 0, 4.36, 5.9, .10, 'steel', .02)]
    for z in (.25, 2.0, 4.1, 5.85): p.append(box(-2.2, z, -.10, 4.4, .24, .16, 'rib', .03))
    for x in (-4.28, -2.2, -.13): p.append(box(x, 3.05, -.11, .22, 5.9, .18, 'rib', .03))
    for i in range(13): p.append(box(-4.1 + i * .32, 3.05, -.055, .07, 5.7, .05, 'steel', .012, 1))
    p += stripes(-4.15, -.25, .42, 1.12, -.20, 9) + wreath(-2.2, 3.35, -.25, .62)
    for i in range(16): p.append(place_ball(-4.28 + .2 * (i % 2) - .1, .5 + i * .35, -.21, .035, 'wire'))
    return p + [slope_snow(-4.4, 0, -.30, .06, 5.97, .10, 6, 5)]
keep('door', door_parts(), ao=.6)
lint = [box(0, 7.75, -.2, 9.4, .22, .22, 'rib', .03), box(0, 8.75, -.2, 9.4, .22, .22, 'rib', .03), box(0, 8.75, .9, 9.4, .22, .22, 'rib', .03), box(0, 7.75, .9, 9.4, .22, .22, 'rib', .03)]
for i in range(9):
    x = -4.2 + i * 1.05
    for f in (-.2, .9): lint.append(tube([Vector((x - .5, f, 7.75 if i % 2 else 8.75)), Vector((x + .5, f, 8.75 if i % 2 else 7.75))], .05, 'rib', 5))
lint += [box(0, 8.3, -.42, 6.6, 1.25, .10, 'sign', .04), box(0, 8.95, -.42, 6.7, .08, .14, 'stripeW'), box(0, 7.65, -.42, 6.7, .08, .14, 'stripeW')]
t = text('PORT GATE 7', 1.0, .05, 'letters'); bpy.context.view_layer.update(); me = t.data; X = [v.co.x for v in me.vertices]; Zs = [(min(v.co[i] for v in me.vertices), max(v.co[i] for v in me.vertices)) for i in range(3)]; log('text', Zs)
w = max(Zs, key=lambda a: a[1] - a[0]); ax = Zs.index(w); rest = sorted([i for i in range(3) if i != ax], key=lambda i: Zs[i][1] - Zs[i][0]); th, hi = rest; k = 5.9 / (w[1] - w[0]); kh = .72 / (Zs[hi][1] - Zs[hi][0])
flip = -1 if (ax, hi) == (1, 2) else 1
mapped(t, lambda c: Vector(((c[ax] - (w[0] + w[1]) / 2) * k, -.50 - (c[th] - Zs[th][0]) * .6, 8.3 + (c[hi] - (Zs[hi][0] + Zs[hi][1]) / 2) * kh))); lint.append(t)
lint += [slope_snow(-4.7, 4.7, -.45, 1.1, 8.85, .22, 9, 9)] + lights(Vector((-4.6, -.5, 7.6)), Vector((0, -.5, 7.6)), .55, 12) + lights(Vector((0, -.5, 7.6)), Vector((4.6, -.5, 7.6)), .55, 12, 1)
keep('lintel', lint, ao=.9)
wl = [concrete(0, 2.1, 0, 5.94, 4.2, .55, .07), concrete(0, .35, 0, 5.94, .7, 1.5, .14, 'concrete2'), concrete(-2.95, 2.3, -.05, .34, 4.7, .85, .06, 'concrete2'), slope_snow(-3, 3, -.36, .36, 4.16, .20, 2, 7), slope_snow(-3, 3, -1.7, -.3, .0, .6, 5, 7), razor(-3, 3, 4.75, 0, .32, 9)]
for x in (-2.9, 0, 2.9): wl.append(tube([Vector((x, 0, 4.1)), Vector((x, 0, 5.1))], .025, 'rib', 4))
wl += lights(Vector((-3, -.42, 4.0)), Vector((3, -.42, 4.0)), .35, 10); keep('wall', wl, ao=.9)

# ------------------------------------------------------------------ the same after the blast
def jagged(o, seed, height, slope):
    """Cuts a part along a rough break."""
    n = 14; rows = []
    for i in range(n + 1): rows.append([Vector((x, y, height + slope * x + .55 * noise.noise(Vector((x * .9, y * .9, seed))) + .35 * noise.noise(Vector((x * 2.6, y * 2.6, seed + 4))))) for x, y in ((lerp(-3.4, 3.4, i / n), lerp(-3.4, 3.4, j / n)) for j in range(n + 1))])
    c = grid_mesh(rows, 'broken'); bm = bmesh.new(); bm.from_mesh(c.data); r = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); bmesh.ops.translate(bm, vec=(0, 0, 14), verts=[g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(c.data); bm.free()
    return boolean(o, [c], 'DIFFERENCE', 'EXACT')
def rock(x, y, z, r, m, seed):
    o = ball(0, 0, 0, r, r * R.uniform(.5, .9), r * R.uniform(.7, 1.3), sub=1); lumpy(o, r * .7, 1.7 / r, seed); o.data.materials.clear(); o.data.materials.append(material(m)); o.rotation_euler = (R.uniform(0, 6), R.uniform(0, 6), R.uniform(0, 6)); o.location = (x, y, z); apply(o); return o
R.seed(40)
def soot(p, n, m, c):
    k = smooth(1 - (p - Vector((3.5, 0, .5))).length / 6.5); return c if m in ('hot', 'lampRed', 'lampWarm') else [lerp(a, b, k * .75) for a, b in zip(c, LIN['char'])]
bp = [jagged(concrete(0, 4.5, 0, 4, 9, 4), 2, 4.6, -.55), concrete(0, .5, 0, 4.7, 1.0, 4.7, .16, 'concrete2')]; bp += stripes(-1.25, .3, 1.35, 2.35, -2.03, 6)
for i in range(18):
    x, y = R.uniform(-1.7, 1.7), R.uniform(-1.7, 1.7); z = 4.5 - .55 * x; a, b = R.uniform(-.8, .8), R.uniform(-.8, .8); h = R.uniform(.5, 1.6); bp.append(tube([Vector((x, y, z - .5)), Vector((x + a * .2, y + b * .2, z + h * .5)), Vector((x + a * h, y + b * h, z + h * .9))], .03, 'rust', 4))
for i in range(16): a = R.uniform(0, 6.28); r = R.uniform(1.9, 4.2); bp.append(rock(math.cos(a) * r, math.sin(a) * r, .15, R.uniform(.25, .8), 'broken' if i % 3 else 'concrete2', i))
for i in range(5): a = R.uniform(0, 6.28); r = R.uniform(1.8, 2.8); bp.append(rock(math.cos(a) * r + .6, math.sin(a) * r, .15, R.uniform(.12, .25), 'hot', 30 + i))
bp += [slope_snow(-2.9, 1.4, -3.4, -1.9, .0, .5, 8)]; keep('pillarB', bp, ao=1.4, tint=soot)
rb = []
for i in range(46): x = R.gauss(0, 2.6); y = R.gauss(0, 1.7); rb.append(rock(x, y, .05, R.uniform(.12, .62) * (1.2 - min(1, abs(x) / 8)), ['broken', 'concrete2', 'char', 'rust'][i % 4], 60 + i))
for i in range(14): rb.append(rock(R.gauss(0, 2.4), R.gauss(0, 1.5), .05, R.uniform(.08, .22), 'hot', 120 + i))
for i in range(9): x, y = R.gauss(0, 2.2), R.gauss(0, 1.4); rb.append(tube([Vector((x, y, 0)), Vector((x + R.uniform(-.4, .4), y, .7)), Vector((x + R.uniform(-1.3, 1.3), y + R.uniform(-.6, .6), R.uniform(.9, 1.9)))], .04, 'rust', 4))
keep('rubble', rb, ao=.8, tint=lambda p, n, m, c: c if m == 'hot' else [q * (.55 + .45 * smooth(p.length / 6)) for q in c])
db = join(door_parts()[:-1]); mod(db, 'SUBSURF', subdivision_type='SIMPLE', levels=1, render_levels=1)
def bend(c): k = smooth((-1.2 - c.x) / 2.8); u = c.z / 6; return Vector((c.x + .5 * math.sin(u * 3) * k, c.y + 1.5 * k * k + .5 * math.sin(u * 4 + 1) * (1 - k) + .16 * noise.noise(c * .9), c.z - .7 * k * smooth(u)))
mapped(db, bend); mod(db, 'DECIMATE', ratio=.42); keep('doorB', [db], ao=.6, tint=lambda p, n, m, c: [lerp(a, b, .55 * smooth(1 - (p - Vector((-.3, 0, 1.5))).length / 5)) for a, b in zip(c, LIN['char'])] if m not in ('lampWarm', 'lampRed') else LIN['char'])

# ------------------------------------------------------------------ a gift
g = [box(0, 0, 0, .5, .42, .5, 'paper', .018, 2), box(0, .165, 0, .53, .09, .53, 'paper', .016, 2)]
for a in (0, 1): g += [box(0, .004, 0, .09 if a else .512, .428, .512 if a else .09, 'ribbon', .004, 1), box(0, .168, 0, .092 if a else .542, .098, .542 if a else .092, 'ribbon', .004, 1)]
for i in range(6):
    a = i / 6 * 2 * math.pi + .3; d = Vector((math.cos(a), math.sin(a), 0)); u = Vector((0, 0, 1)); o = Vector((0, 0, .215)); s = 1 if i % 2 else .8
    g.append(tube(spline([o, o + d * .10 * s + u * .085, o + d * .185 * s + u * .07, o + d * .16 * s + u * .012, o], 11), .024, 'ribbon', 5, flat=.28))
for s in (-1, 1): g.append(tube([Vector((0, 0, .215)), Vector((s * .10, .07, .235)), Vector((s * .19, .15, .22)), Vector((s * .25, .24, .20))], .022, 'ribbon', 4, flat=.25))
g.append(place_ball(0, .235, 0, .034, 'ribbon')); keep('gift', g, ao=0)
save(os.path.join(OUT, 'intro-props.glb'), OUT_)
