# Fir branches: wood, sprays of twigs cut out of the twig sheet (xmas_fir_twigs.py), and snow that lies on them. src/world/firs.js grows whole trees from these.
#   bash tools/turn.sh blender -b --factory-startup -P blender/xmas_fir.py            writes src/models/fir.glb
# Work space: METRES. A branch starts at the origin and grows forward (+Y here, -Z in the game). Every size is real, so a needle is the same on a small tree and a tall one.
# hero0..2 are single branches of 1.5 m for very close views. Parts: <name> fine, <name>M from about 8 m, <name>L from about 20 m. Surfaces: needle, bark, snow. Second texture layout: (0 foot .. 1 tip of the spray, how much snow dust sticks here).
import bpy, bmesh, math, os, random, time
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(HERE), 'src', 'models', 'fir.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
PX = .00045
CELLS = {'spray0': (0, 0, 1024, 480), 'spray1': (1024, 0, 1024, 480), 'spray2': (0, 480, 1024, 480), 'spray3': (1024, 480, 1024, 480), 'sparse': (0, 960, 1024, 440), 'bare': (1024, 960, 1024, 440), 'tip0': (0, 1400, 512, 200), 'tip1': (512, 1400, 512, 200), 'tip2': (1024, 1400, 512, 200), 'tip3': (1536, 1400, 512, 200)}
MATS = {n: bpy.data.materials.new(n) for n in ('needle', 'bark', 'snow')}
UP = Vector((0, 0, 1)); lerp = lambda a, b, t: a + (b - a) * t
def link(me, n): o = bpy.data.objects.new(n, me); bpy.context.collection.objects.link(o); return o
def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def mod(o, kind, **k):
    m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    active(o); bpy.ops.object.modifier_apply(modifier=m.name); return o
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

class Mesh:
    def __init__(s): s.v, s.f, s.uv, s.u2, s.m = [], [], [], [], []
    def vert(s, p, uv, u2=(0, 0)): s.v.append(tuple(p)); s.uv.append(uv); s.u2.append(u2); return len(s.v) - 1
    def face(s, *i, m=0): s.f.append(i); s.m.append(m)
    def done(s, name, mats):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); a, b = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='extra')
        for l in me.loops: a.data[l.index].uv = s.uv[l.vertex_index]; b.data[l.index].uv = s.u2[l.vertex_index]
        for p, m in zip(me.polygons, s.m): p.material_index = m; p.use_smooth = True
        for m in mats: me.materials.append(MATS[m])
        return link(me, name)

HERO = False   # single branches that hang right in front of the camera: every spray bends and cups, thicker wood, finer snow
def card(M, R, p, d, side, kind, size=1., wide=1., segs=2, sag=.10, fold=.22, dust=1., far=0.):
    """One spray: p foot, d direction, side its flat side. sag: how far the tip hangs (part of its length). fold: how far the sides hang."""
    x, y, w, h = CELLS[kind]; L, W = (w - 18) * PX * size, h * PX * size * wide / 2; d = d.normalized(); side = (side - d * side.dot(d)).normalized(); n = side.cross(d)
    if n.z < 0: n = -n
    flip = R.random() < .5; rows = []; tw = R.uniform(-.25, .25); across = (-1, -.5, 0, .5, 1) if HERO else (-1, 0, 1); segs = segs * 2 + 1 if HERO else segs; curl = 1.6 if HERO else 1
    for i in range(segs + 1):
        t = i / segs; c = p + d * L * t - UP * sag * L * t * t; s = side + n * tw * t; k = .55 + .45 * math.sin(min(1, t * 1.6) * 1.57); row = []
        for e in across: row.append(M.vert(c + s * W * e - UP * abs(e) ** curl * W * fold * k * (1.2 - .4 * t) + n * (1 - abs(e)) * .006, ((x + 1 + (w - 18) * t) / 2048, 1 - (y + h * (.5 + .5 * e * (-1 if flip else 1))) / 2048), (lerp(far, 1, t), dust)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for e in range(len(across) - 1): M.face(a[e], a[e + 1], b[e + 1], b[e], m=0)

def tube(M, P, r0, r1, sides, uvs=1.6):
    """Wood along points; uneven, thicker where it starts."""
    rings = []; s = 0; u0 = random.random()
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = t.cross(UP); a = a.normalized() if a.length > .05 else Vector((1, 0, 0)); b = a.cross(t); k = i / (len(P) - 1); r = lerp(r0, r1, k ** .8) * (1 + .10 * noise.noise(p * 19)); s += (p - P[i - 1]).length if i else 0; ring = []
        for j in range(sides + 1): q = j / sides * 2 * math.pi; ring.append(M.vert(p + (a * math.cos(q) + b * math.sin(q)) * r, (u0 + j / sides * max(.12, 2 * math.pi * r0 * uvs), s * uvs), (0, .6)))
        rings.append(ring)
    for A, B in zip(rings, rings[1:]):
        for j in range(sides): M.face(A[j], A[j + 1], B[j + 1], B[j], m=1)

def curve(R, L, rise, droop, tip, wob, n):
    """Middle line of a branch: goes up a little, hangs with its weight, the young end lifts again."""
    a, b = R.uniform(0, 9), R.uniform(-1, 1) * .10; out = []
    for i in range(n + 1):
        t = i / n; out.append(Vector((L * (b * t * t + wob * noise.noise(Vector((a, t * 3.1, 0))) * t), L * t * (1 - .10 * t), L * (rise * t - droop * t * t + tip * t ** 4 + wob * .6 * noise.noise(Vector((a, 7, t * 3.7))) * t))))
    return out
def on(P, t): x = min(max(t, 0), 1) * (len(P) - 1); i = min(int(x), len(P) - 2); return P[i].lerp(P[i + 1], x - i), (P[i + 1] - P[i]).normalized()

def snow(name, R, blobs, voxel, target, seed):
    """Balls of snow melted into cushions, lumpy, flat below."""
    if not blobs: return None
    bm = bmesh.new()
    for c, r, d in blobs:
        g = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)['verts']; y = d.normalized(); x = y.cross(UP).normalized(); z = x.cross(y); T = Matrix((x, y, z)).transposed().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation(c) @ T @ Matrix.Diagonal((r * 1.1, r * 1.4, r * .88, 1)), verts=g)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(me, name); mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel); mod(o, 'SMOOTH', factor=.5, iterations=3)
    S = Vector((seed * 3.7, 1.3, 0))
    for v in o.data.vertices:
        p = v.co + S; k = 1 if v.normal.z > -.2 else .35
        v.co += v.normal * (noise.fractal(p * 14, 1., 2.1, 3) * .011 + noise.fractal(p * 45, 1., 2.1, 2) * .0040) * k
    if not cushions(o): bpy.data.objects.remove(o); return []
    out = []; o.name = 'raw'
    if tris(o) > 9000: mod(o, 'DECIMATE', ratio=9000 / tris(o))    # both versions start from this one, not from the full mesh
    for k, n in zip(('', 'M'), target):                       # lighter versions first lose detail, then the underside, which nobody sees: it sits in the needles
        q = o.copy(); q.data = o.data.copy(); q.name = name.replace('_snow', k + '_snow'); bpy.context.collection.objects.link(q)
        if tris(q) > n * 1.5: mod(q, 'DECIMATE', ratio=n * 1.5 / tris(q))
        bm = bmesh.new(); bm.from_mesh(q.data); bm.normal_update(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.30], context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.normal_update(); rim = {}
        for v in bm.verts: rim[v.index] = 0 if v.is_boundary else .5 + .12 * v.normal.z if any(e.other_vert(v).is_boundary for e in v.link_edges) else .86 + .14 * v.normal.z   # 0 at the rim, where the game lets the snow crumble away
        me = q.data; bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(MATS['snow']); a, b = me.uv_layers.new(name='UVMap'), me.uv_layers.new(name='extra')
        for l in me.loops: v = me.vertices[l.vertex_index]; a.data[l.index].uv = (v.co.x, v.co.y); b.data[l.index].uv = (1, rim[l.vertex_index])
        for f in me.polygons: f.use_smooth = True
        me.validate(); out.append(q)
    bpy.data.objects.remove(o); return out
def cushions(o):
    """Crumbs go. Anything left?"""
    bm = bmesh.new(); bm.from_mesh(o.data); todo = set(bm.verts); drop = []
    while todo:
        q = [todo.pop()]; isl = list(q)
        while q:
            for e in q.pop().link_edges:
                for w in e.verts:
                    if w in todo: todo.discard(w); q.append(w); isl.append(w)
        if sum(f.calc_area() for v in isl for f in v.link_faces) / 3 < .010: drop += isl
    bmesh.ops.delete(bm, geom=drop, context='VERTS'); n = len(bm.faces); bm.to_mesh(o.data); bm.free(); return n > 40
def blanket(name, P, w, R):
    """Snow for far away: one strip with a ridge, ragged by the game."""
    M = Mesh(); rows = []
    for i in range(3):
        p, d = on(P, .08 + .38 * i); x = d.cross(UP).normalized() * w * (.62, 1., .55)[i]; rows.append([M.vert(p - x - UP * w * .35, (0, 0), (1, 0)), M.vert(p + UP * (.05 + w * .06), (0, 0), (1, 1)), M.vert(p + x - UP * w * .35, (0, 0), (1, 0))])
    for a, b in zip(rows, rows[1:]):
        for e in (0, 1): M.face(a[e], a[e + 1], b[e + 1], b[e])
    return M.done(name, ('snow',))

def branch(name, L, seed, droop=.30, rise=.10, tip=.10, load=.8, kind='green', gap=.14, seen=.12, girth=1.):
    """One branch in three levels of detail."""
    T0 = time.time(); R = random.Random(seed); random.seed(seed); P = curve(R, L, rise, droop, tip, .07, 14); wide = (.40 * L ** .82 + .06) * girth; twigs = []
    s = seen * L + .05; q = 1 if R.random() < .5 else -1
    while s < L * .93:
        t = s / L; env = math.sin(min(1, (t - seen) / .22 + .32) * 1.57) * (1 - t) ** .62; l = max(.17, wide * env * R.uniform(.72, 1.18) + .10)
        if R.random() > (.10 if kind == 'green' else .30): twigs.append((t, q, l, R.uniform(.92, 1.16) - t * .30, -R.uniform(.10, .42) * (1.1 - t)))
        q = -q; s += gap * R.uniform(.42, .74)
    parts, blobs = {'': Mesh(), 'M': Mesh(), 'L': Mesh()}, []; F, G, H = parts[''], parts['M'], parts['L']; pick = lambda: 'spray%d' % R.randrange(4) if kind == 'green' else R.choice(('sparse', 'sparse', 'bare', 'spray1'))
    fine = 18 if HERO else 7; tube(F, [on(P, i / fine)[0] for i in range(fine + 1)], .0052 + .0105 * L, .0022, 9 if HERO else 5); tube(G, [on(P, i / 2)[0] for i in range(3)], .0052 + .0105 * L, .002, 3)
    # sprays along the side twigs: the last one goes to the tip, longer twigs also carry some on both sides
    for t, q, l, a, pit in twigs:
        p, d = on(P, t); x = d.cross(UP).normalized() * q; dr = (d * math.cos(a) + x * math.sin(a) + UP * pit * .8).normalized(); side = (d * math.sin(a) - x * math.cos(a)); side = (side + UP * R.uniform(-.30, .30)); k = pick(); size = min(1.12, max(.40, l / .45)); dust = R.uniform(.55, 1.)
        p2 = p + dr * max(0, l - .46 * size); card(F, R, p2 + UP * R.uniform(-.008, .012), dr, side, k, size, R.uniform(.95, 1.2), 2, R.uniform(.05, .22), dust=dust)
        if l > .5:
            tube(F, [p, p + dr * (l - .3)], .0045 + .004 * l, .0025, 6 if HERO else 3); m = max(1, int((l - .28) / .17))
            for i in range(m):
                f = (i + .5) / m; q2 = 1 if i % 2 else -1; b = R.uniform(.72, 1.0); e = (dr * math.cos(b) + side * q2 * math.sin(b)).normalized() - UP * R.uniform(.05, .3); card(F, R, p + dr * (l - .32) * f, e, dr * q2 - side * .2, pick(), min(1.05, max(.5, (l * (1 - f * .6) * .62) / .45)), 1.15, 1, R.uniform(.08, .25), dust=dust * .9)
        card(G, R, p, dr, side, k, l / .45, 1.25 if l > .5 else 1.15, 1, .14, dust=dust)
        if load and kind == 'green' or R.random() < .25:
            # snow lies on the twig from near its foot to well before its end, with holes
            z = 0; n = max(2, int(l * .80 / .042)); g0 = R.uniform(0, 50)
            for i in range(n):
                f = .06 + .74 * i / n; c = p + dr * l * f - UP * .10 * l * f * f; hole = noise.noise(Vector((c.x * 6.5 + g0 * .02 + seed, c.y * 6.5, 0))) + (load - .74) * 1.1
                if hole < -.02 or R.random() < .06: continue
                r = lerp(.052, .028, f) * (.62 + .62 * R.random()) * (.7 + .5 * load) * min(1.1, .55 + L * .4) * min(1, .55 + hole * 2.2); blobs.append((c + UP * r * .28 + Vector((R.uniform(-1, 1), R.uniform(-1, 1), 0)) * .010, r, dr))
    p, d = on(P, .86); card(F, R, p, d + UP * .03, d.cross(UP), 'tip%d' % R.randrange(4) if L < .5 else pick(), min(1.05, max(.55, L * .5)), 1., 2, .02, dust=.6)
    for i in range(int(L / .27)):                             # short shoots straight on the wood, turned every way, so the middle is not a gap
        t = R.uniform(seen + .02, .9); p, d = on(P, t); a = R.uniform(-1.3, 1.3); x = d.cross(UP).normalized(); e = d * R.uniform(.5, 1) + x * math.sin(a) + UP * (.25 * math.cos(a) - .1); card(F, R, p, e, x * math.cos(a) + UP * R.uniform(-.6, .6), 'tip%d' % R.randrange(4) if kind == 'green' else 'bare', R.uniform(.7, 1.15) if kind == 'green' else .5, 1.1, 1, .05, dust=.7)
    if load:
        n = int(L * .86 / .045)
        for i in range(n):
            t = .05 + .84 * i / n; c, d = on(P, t); hole = noise.noise(Vector((seed * 1.7, t * L * 4.2, 3))) + (load - .72) * 1.2
            if hole < 0 and kind == 'green' or kind != 'green' and hole < .25: continue
            r = lerp(.060, .028, t) * R.uniform(.70, 1.25) * min(1.15, .6 + L * .35) * min(1, .5 + abs(hole) * 2); blobs.append((c + UP * r * .40, r, d))
    # light versions: a few long sprays stand for the whole fan
    p, d = on(P, .05); d2 = (P[-1] - P[0]).normalized(); x = d2.cross(UP).normalized(); card(H, R, Vector(P[0]), d2, x, 'spray%d' % R.randrange(4) if kind == 'green' else 'bare', L * 1.04 / .455, min(1.45, wide * 1.7 / (L * .47)), 2 if L > 1 else 1, .0, .30, 1.)
    if L > .9 and kind == 'green':
        for q in (-1, 1): p, _ = on(P, .22); card(H, R, p, d2 * .8 + x * q * .75 - UP * .16, d2 * q - x * .3, 'spray%d' % R.randrange(4), wide * 1.15 / .455, 1.25, 1, .1, .2, 1.)
    if HERO:
        objs = [F.done(name, ('needle', 'bark'))] + (snow(name + '_snow', R, blobs, .0065, (2600, 60), seed)[:1] if blobs else []); print(name, 'tris', [tris(o) for o in objs], '%.1f s' % (time.time() - T0), flush=True); return objs
    objs = [F.done(name, ('needle', 'bark')), G.done(name + 'M', ('needle', 'bark')), H.done(name + 'L', ('needle',))]
    if blobs:
        objs += snow(name + '_snow', R, blobs, .0100 if L > 1.2 else .0070, (int(90 + 230 * L), int(12 + 34 * L)), seed)
    if load > .6: objs.append(blanket(name + 'L_snow', P, wide * .48, R))
    print(name, 'L %.2f' % L, 'twigs', len(twigs), 'tris', [tris(o) for o in objs], '%.1f s' % (time.time() - T0), flush=True); return objs

ALL = []
for i in range(3): ALL += branch(f'a{i}', (2.35, 2.2, 2.5)[i], 11 + i, droop=(.34, .26, .42)[i], rise=(.12, .06, .16)[i], tip=(.12, .08, .16)[i], load=(.85, .7, .95)[i])
for i in range(3): ALL += branch(f'b{i}', (1.6, 1.5, 1.75)[i], 21 + i, droop=(.30, .22, .38)[i], rise=(.12, .06, .15)[i], load=(.8, .95, .68)[i])
for i in range(3): ALL += branch(f'c{i}', (1.05, 1.0, 1.15)[i], 31 + i, droop=(.26, .18, .34)[i], load=(.85, .65, .95)[i], gap=.115, seen=.08)
for i in range(3): ALL += branch(f'd{i}', (.66, .62, .72)[i], 41 + i, droop=(.20, .12, .28)[i], load=(.85, .7, .95)[i], gap=.105, seen=.06)
for i in range(2): ALL += branch(f'e{i}', (.38, .42)[i], 51 + i, droop=(.10, .16)[i], load=(.7, .9)[i], gap=.10, seen=.04)
for i in range(3): ALL += branch(f'x{i}', (1.2, .8, 1.6)[i], 61 + i, droop=(.42, .30, .5)[i], rise=.02, tip=(0, .1, .1)[i], load=(.35, .25, .5)[i], kind='dead', gap=.17, seen=.2)
HERO = True
for i in range(3): ALL += branch(f'hero{i}', 1.5, 71 + i, droop=(.30, .20, .40)[i], rise=(.12, .08, .15)[i], tip=(.12, .10, .16)[i], load=(.85, .70, .95)[i], gap=.105, seen=.10)
HERO = False
def leader():                                                 # the top: one straight shoot with a wreath of short ones
    R = random.Random(5); objs = []
    for lv, n in (('', 9), ('M', 5), ('L', 3)):
        M = Mesh(); H = .62; lv == 'L' or tube(M, [Vector((.012 * math.sin(i * 1.3), .01 * math.cos(i * 1.7), H * i / 4)) for i in range(5)], .011, .003, 5 if not lv else 3)
        for i in range(n): a = i * 2.4; z = H * (.10 + .55 * i / n); o = Vector((math.cos(a), math.sin(a), 0)); card(M, R, Vector((0, 0, z)), o * .75 + UP * .75, o.cross(UP), 'tip%d' % R.randrange(4), 1.15 - .4 * i / n, 1.2, 1, .1, dust=.6)
        for i in range(3): a = i * 1.05; o = Vector((math.cos(a), math.sin(a), 0)); card(M, R, Vector((0, 0, H * .56)), UP, o, 'tip2', 1.3, 1.0, 1, 0, 0, dust=.4)
        objs.append(M.done('top' + lv, ('needle', 'bark')))
    return objs
ALL += leader()

me_all = [o for o in ALL if o]; bpy.ops.object.select_all(action='DESELECT')
for o in me_all: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_tangents=False, export_attributes=False, export_image_format='NONE', export_yup=True, export_apply=False, export_animations=False, export_skins=False, export_vertex_color='NONE')
print('saved', os.path.getsize(OUT) // 1024, 'kB', flush=True)
