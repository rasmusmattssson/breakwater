# What the sniper in the woods wears over the soldier's own coat (src/soldiers/scout-look.js): a ragged white cape with the hood up, strips of cloth sewn on,
# a knitted wrap over the lower half of the face, and a band in the team's colour round each arm.
#   bash tools/turn.sh bash blender/scout_cape.sh 2048            (add: draft = fewer samples, shape = the model only, look = a quick picture)
# Metres, X right, Y forward, Z up, standing as the soldier does in soldier.glb. The shapes are taken from the coat and from all six heads, so it fits everybody.
# Pictures: colour, then shade / roughness / whose colour (blue: 0 = the team's, .5 = its own), then relief: the same meaning as the soldier's own.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_bake; TMP = intro_bake.TMP = os.path.join(HERE, 'out', 'scout-cape'); os.makedirs(TMP, exist_ok=True)
import intro_surfaces as IS
from mathutils.bvhtree import BVHTree
from mathutils import noise as MN
A = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(A.get('size', 2048)); PI = math.pi; V = Vector; seed(41)
bpy.ops.wm.read_factory_settings(use_empty=True); SRC = os.path.join(HERE, '..', 'src', 'models')
ARM_U = V((.50, .42, -.76)).normalized(); SH = V((.185, -.015, 1.415)); st_ = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0., min(1., (x - a) / (b - a))))
def n3(p, f, s=0, o=3): return MN.fractal(V(p) * f + V((s * 7.3, s * 3.1, s * 5.7)), 1., 2., o, noise_basis='PERLIN_ORIGINAL')
def bring(f):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f)); got = [o for o in set(bpy.data.objects) - old if o.type == 'MESH']
    for o in got: M = o.matrix_world.copy(); o.parent = None; o.modifiers.clear(); o.data.transform(M); o.matrix_world = Matrix(); o.hide_render = True
    return {o.name.split('.')[0]: o for o in got}
def bvh(objs):
    vs, fs = [], []
    for o in objs: k = len(vs); vs += [v.co.copy() for v in o.data.vertices]; fs += [[i + k for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(vs, fs)
worn, heads = bring('soldier.glb'), bring('head.glb'); parka = worn['parka']; COAT = bvh([parka])
bm = bmesh.new()
for o in heads.values():
    for v in o.data.vertices: bm.verts.new(v.co)
bmesh.ops.convex_hull(bm, input=bm.verts[:]); HEAD = BVHTree.FromBMesh(bm); bm.free()
def reach(tree, c, d, far=.6): h = tree.ray_cast(V(c) + V(d) * far, -V(d), far); return (h[0] - V(c)).length if h[0] else 0.

# ---------- bones ----------
GN = [g.name for g in parka.vertex_groups]
def coat_weights(p):
    q, n, i, d = COAT.find_nearest(p); w = {}
    for k in parka.data.polygons[i].vertices:
        v = parka.data.vertices[k]; f = 1 / (.004 + (v.co - q).length)
        for g in v.groups: w[GN[g.group]] = w.get(GN[g.group], 0) + f * g.weight
    t = sum(w.values()) or 1; return {k: x / t for k, x in w.items() if x / t > .02}
def head_weights(p): h = st_(1.500, 1.585, p.z); n = st_(1.452, 1.500, p.z) * (1 - h); return {k: x for k, x in dict(head=h, neck=n * .75, chest=1 - h - n * .75).items() if x > .01}
def weigh(o, fn):
    for i, v in enumerate(o.data.vertices):
        w = fn(v.co) if callable(fn) else fn; t = sum(w.values())
        for k, x in w.items(): (o.vertex_groups.get(k) or o.vertex_groups.new(name=k)).add([i], x / t, 'REPLACE')
    return o

# ---------- sheets ----------
def sheet(Q, mat, closed=False, charts=None, c=None):
    """Rows of points as a surface that faces away from c."""
    Q = arr(Q); S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2).mean(1))]); L = np.linalg.norm(np.roll(Q, -1, 1) - Q, axis=2); L = L if closed else L[:, :-1]; T = np.concatenate([np.zeros((len(Q), 1)), np.cumsum(L, 1)], 1); T = T - T[:, -1:] / 2
    if c is not None:
        a, b = Q[1:, :-1] - Q[:-1, :-1], Q[:-1, 1:] - Q[:-1, :-1]
        if np.einsum('ijk,ijk->', np.cross(b, a), Q[:-1, :-1] - arr(c)) < 0: Q, T = Q[:, ::-1], T[:, ::-1]
    return grid(Q, mat, S, T, closed=closed, charts=charts, caps=False)
def trims(o, f, snap=True):
    """Keeps what lies where f > 0; the edge is moved onto the line itself, so it is torn and not a flight of stairs."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces[:]); val = {v: f(v.co) for v in bm.verts}
    if snap:
        to = {}
        for v in bm.verts:
            if val[v] > 0:
                c = [v.co.lerp(e.other_vert(v).co, val[v] / (val[v] - val[e.other_vert(v)])) for e in v.link_edges if val[e.other_vert(v)] <= 0]
                if c: to[v] = sum(c, V()) / len(c)
        for v, p in to.items(): v.co = p
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if val[v] <= 0], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o

# ---------- the cape: the coat's own outline, larger and without its quilting, hanging free at the back ----------
def armlong(p): q = V((abs(p.x), p.y, p.z)) - SH; s = q.dot(ARM_U); return s, (q - ARM_U * s).length
def cape_edge(p):
    """> 0 where there is cloth."""
    s, off = armlong(p); a = math.atan2(p.x, p.y); r = math.hypot(p.x, p.y + .012); torn = .030 * n3((p.x, p.y, p.z * .3), 13, 3) + .016 * n3(p, 42, 5); neck = r - .083 if p.z > 1.43 else 1
    if s > .015 and off < .090 and abs(p.x) > .150 and p.z > 1.10: return min(.196 + torn - s, neck)
    back = st_(1.25, 2.35, abs(a)); hem = 1.285 - .045 * math.exp(-(a / .30) ** 2) + (.865 - 1.285) * back; return min((p.z - hem) * .8 + torn * (1 + back), neck)
def cape():
    o = parka.copy(); o.data = parka.data.copy(); bpy.context.collection.objects.link(o); o.vertex_groups.clear(); o.hide_render = False; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bm.normal_update()
    for v in bm.verts: v.co += v.normal * .010
    bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .026; m.offset = -1; m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0085; m = o.modifiers.new('s', 'SMOOTH'); m.factor = .6; m.iterations = 14; apply(o); me = o.data; log('solid', len(me.vertices), [round(x, 3) for a in range(3) for x in (min(v.co[a] for v in me.vertices), max(v.co[a] for v in me.vertices))])
    bm = bmesh.new(); bm.from_mesh(me); gone = [] # only the outer skin
    for v in bm.verts:
        q, n, _, _ = COAT.find_nearest(v.co)
        if (v.co - q).dot(n) < .001 or v.normal.dot(n) < 0: gone.append(v)
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(me); bm.free()
    hang = {}
    def yb(x):
        k = round(max(-.15, min(.15, x)) / .01)
        if k not in hang: h = COAT.ray_cast(V((k * .01, -.6, 1.315)), V((0, 1, 0))); hang[k] = h[0].y if h[0] else -.14
        return hang[k]
    for v in me.vertices:
        p, n = v.co.copy(), v.normal.copy(); low = st_(1.42, 1.00, p.z); s, off = armlong(p); arm = s > .02 and off < .09 and abs(p.x) > .16
        if n.y < -.1 and not arm and p.z < 1.33: k = st_(-.1, -.7, n.y) * st_(.19, .13, abs(p.x)); p.y = min(p.y, p.y + (min(p.y, yb(p.x) - .012 * low) - p.y) * k)
        a = math.atan2(p.x, p.y + .01); f = abs(n3((a * 1.6, p.z * .55, 1.7), 3.1, 9, 2)); fold = (.5 - f) * 2; g = s * 14 if arm else 0
        v.co = p + n * (.0050 + (.0045 + .0125 * low) * max(0, fold) + .0030 * n3(p, 24, 2) + (.004 * math.sin(g + 5 * n3(p, 6, 8)) if arm else 0))
    log('cape, before', len(me.vertices), 'kept', sum(cape_edge(v.co) > 0 for v in me.vertices)); trims(o, cape_edge); log('trimmed', len(o.data.vertices)); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 2600 / tris(o)); m.use_collapse_triangulate = True; apply(o)
    bm = bmesh.new(); bm.from_mesh(o.data); loose = []; todo = set(bm.verts) # crumbs along the torn edge
    while todo:
        q = [todo.pop()]; isle = set(q)
        while q:
            for e in q.pop().link_edges:
                for w in e.verts:
                    if w not in isle: isle.add(w); q.append(w)
        todo -= isle
        if len(isle) < 60: loose += list(isle)
    bmesh.ops.delete(bm, geom=loose, context='VERTS'); bm.to_mesh(o.data); bm.free(); o.data.materials.append(material('cape')); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; o.name = 'cape'; return dress(o, 'z')

# ---------- the hood, up: loose round every head, with a tip that sags backwards ----------
HC = V((0, -.005, 1.625))
def hood_at(th, ph, off=0.):
    d = V((math.sin(th) * math.sin(ph), math.cos(th), math.sin(th) * math.cos(ph))); r = reach(HEAD, HC, d); up, back = max(0, math.cos(ph)), st_(1.2, 2.4, th)
    loose = .013 + .012 * back + .030 * math.exp(-((th - 2.15) / .42) ** 2) * up ** 2 + .006 * abs(math.sin(ph)) * st_(1.0, 1.5, th)
    fold = max(0, .5 - abs(n3((ph * 1.5, th * .55, 4.), 1.9, 4, 2))) * 2; r += loose + .013 * fold * st_(1.05, 1.7, th) + .003 * n3(d, 5, 6) + off
    p = HC + d * r
    if p.z < 1.57: k = st_(1.57, 1.45, p.z); p += V((d.x, d.y, 0)).normalized() * (.040 + .012 * math.sin(ph * 9 + 2 * n3(d, 3, 8))) * k                                  # spreads over the shoulders of the cape
    return p
def hood():
    m = 44; th0 = lambda ph: .98 + .13 * math.sin(ph) ** 2 - .06 * max(0, math.cos(ph)) + .035 * n3((math.cos(ph), math.sin(ph), 0), 2.2, 12)
    rows = [0., .035, .085, .16, .25, .35, .45, .55, .65, .75, .85, .93, .985, 1.]; Q = [[hood_at(th0(ph) + (PI - th0(ph)) * t, ph, .004 * math.exp(-(t / .035) ** 2) - (.006 if t == 0 else 0)) for ph in (np.arange(m) / m * 2 * PI + PI)] for t in rows]
    o = sheet(Q, 'hood', closed=True, charts=[0, 11, 22, 33, 44], c=HC); trims(o, lambda p: p.z - 1.458 - .006 * n3(p, 30, 2)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); bm.to_mesh(o.data); bm.free(); return o

# ---------- the wrap: two turns of knitted wool round the neck, pulled up over the nose ----------
def wrap():
    a = np.linspace(-2.15, 2.15, 35); c = V((0, -.010, 0)); Q = []; top = lambda a: 1.6235 - .0165 * st_(.10, .62, abs(a)) + .020 * st_(1.0, 1.9, abs(a)) + .0018 * math.sin(a * 5 + 1)
    for v in np.linspace(0, 1, 21):
        row = []
        for q in a:
            z = 1.458 + (top(q) - 1.458) * v; d = V((math.sin(q), math.cos(q), 0)); r = reach(HEAD, c + V((0, 0, z)), d); low = st_(1.560, 1.500, z); tilt = z + .016 * math.sin(q + .5) + .007 * math.sin(q * 2.3)
            roll = abs(math.sin(PI * (tilt - 1.455) / .036)) ** .7; cowl = math.exp(-((z - 1.500) / .026) ** 2) * st_(1.5, .5, abs(q)); r += .0075 + low * (.006 + .0150 * roll) + .024 * cowl + (1 - low) * .0085 * abs(math.sin(PI * (tilt + .016 * abs(q) + .004 * math.sin(q * 3)) / .029)) ** 1.6 + .0022 * n3((q, z * 6, 0), 3.2, 7) - .005 * st_(.93, 1, v); row.append(c + V((0, 0, z)) + d * r)
        Q.append(row)
    return sheet(Q, 'wrap', charts=[0, 17, 34], c=V((0, -.01, 1.54)))

# ---------- strips of cloth, sewn on at one end ----------
def strip(p, n, L, w, tree, mat='strip', curl=0., rows=5, stiff=.0):
    down = V((0, 0, -1)); d = down - n * down.dot(n); d = d.normalized() if d.length > .25 else V((n.x + R.uniform(-.4, .4), n.y - .3, -.4)).normalized(); d = (d + n.cross(d) * R.uniform(-.45, .45)).normalized(); q = p - d * .006 + n * .003; Q = []; turn = R.uniform(-.25, .25); wob_ = R.uniform(0, 6.28); ends = [R.uniform(-.1, .5), R.uniform(-.9, -.1), R.uniform(-.1, .5)]; R.shuffle(ends)
    for i in range(rows + 1):
        t = i / rows; side = n.cross(d).normalized(); up = d.cross(side); up = up if up.dot(n) > 0 else -up; ang = turn * (1 + 3.2 * t) + curl * t * t * 1.6; side2 = (side * math.cos(ang) + up * math.sin(ang)).normalized(); wd = w * (.82 + .30 * math.sin(t * 5 + wob_) * .5 + .10 * t); bow = .0030 * (1 - .4 * t)
        Q.append([tuple(q + side2 * wd * .5 * k + up * (bow if k == 0 else 0) + (d * (L / rows) * ends[k + 1] if i == rows else V())) for k in (-1, 0, 1)]); q = q + d * (L / rows); d = (d * (1 - .30 * (1 - stiff)) + down * .30 * (1 - stiff) + n * .16 * (1 - t) * curl).normalized()
        h, hn, _, dist = tree.find_nearest(q); gap = .004 + .010 * t + .012 * max(0, curl) * t
        if h and (q - h).dot(hn) < gap: q = h + hn * gap; d = (d - hn * min(0, d.dot(hn))).normalized(); n = (n * .5 + hn * .5).normalized()
    return sheet(Q, mat, c=p - n * .3)
def scatter(o, count, apart, keep, tree):
    me = o.data; me.calc_loop_triangles(); T = [t for t in me.loop_triangles]; area = np.array([t.area for t in T]); area /= area.sum(); got = []; tries = 0
    while len(got) < count and tries < count * 40:
        tries += 1; t = T[int(nr.choice(len(T), p=area))]; u, v = R.random(), R.random(); u, v = (1 - u, 1 - v) if u + v > 1 else (u, v); a, b, c = (me.vertices[i].co for i in t.vertices); p = a + (b - a) * u + (c - a) * v
        if keep(p) and all((p - q).length > apart for q, _ in got): got.append((p, t.normal.copy()))
    return got

# ---------- the team's band round each arm, tied, with two tails ----------
def band(s, sgn, k):
    c = SH + ARM_U * s; side = ARM_U.cross(V((0, 0, 1))).normalized(); up = side.cross(ARM_U); f = V((sgn, 1, 1)); m = 22; Q = []
    for i, (e, o) in enumerate(((-.017, -.004), (-.0155, .003), (-.005, .0052), (.006, .0045), (.0155, .003), (.017, -.004))):
        row = []
        for j in range(m): a = j / m * 2 * PI; d = side * math.sin(a) + up * math.cos(a); q = c + ARM_U * (e + .004 * math.sin(a * 2 + k)); r = reach(COAT, V((q.x * sgn, q.y, q.z)), V((d.x * sgn, d.y, d.z)), .12) or .06; r = min(r, .078); row.append([(q.x + d.x * (r + o + .0012 * math.sin(a * 7 + i))) * sgn, q.y + d.y * (r + o), q.z + d.z * (r + o)])
        Q.append(row)
    cc = V((c.x * sgn, c.y, c.z)); return sheet(Q, 'band', closed=True, charts=[0, 11, 22], c=cc), cc

# ---------- what it is made of ----------
def own(s, d, k=.5): d['metal'] = s.v(k); d['ao'] = s.add(.30, s.mul(d['ao'], .70)); return d # thin cloth lets light through: never black between the strips
def weave(s, k=1450.): return s.mul(s.op('SINE', s.mul(s.s, k)), s.op('SINE', s.mul(s.t, k)))
def printed(s, base=0xd6dbde):
    """White cotton printed with bare twigs and the shadows between them; washed out, grey along the edges, dirty and wet at the hem."""
    f = s.photo('knitted_fleece', tint=0x8d9296, vary=.35, bump=.5, scale=1.6); n1, n2, n3_ = s.noise(3.2, 5., .6, 1), s.noise(17., 6., .65, 2), s.noise(90., 4., .65, 3); c = s.mix(s.col(base), s.col(0xb9c2c9), s.ramp(n1, .42, .70))
    big = s.noise(1., 5., .62, 4, None, (9., 9., 4.2)); c = s.mix(c, 0x8794a0, s.mul(s.ramp(s.add(big, s.mul(s.sub(n2, .5), .20)), .575, .600), .85))                          # blue-grey shadow
    e = s.cells(1., photo.vec(s.m, 'MULTIPLY', photo.vec(s.m, 'ADD', s.P, photo.vec(s.m, 'SCALE', photo.node(s.m, 'TexNoise', {'Vector': s.P, 'Scale': 9., 'Detail': 4.}).outputs[1], .05)), (15., 15., 4.6))); twig = s.mul(s.sub(1., s.ramp(e, .030, .052)), s.ramp(s.noise(7., 4., .6, 9), .47, .53)); c = s.mix(c, 0x6d6255, s.mul(twig, .88))      # twigs
    spots = s.ramp(s.noise(34., 5., .6, 12), .640, .665); c = s.mix(c, 0x9a8f7f, s.mul(spots, .75)); c = s.mix(c, base, s.mul(s.ramp(n3_, .52, .74), .55))                         # the print is worn off the threads
    c = s.mix(c, 0xe9ebea, s.mul(s.edge, .6)); crease = s.ramp(s.noise(1., 5., .6, 21, None, (26., 26., 9.)), .50, .62); c = s.mix(c, s.dark(c, .74), s.mul(crease, .5)); wet = s.ramp(s.add(s.mul(s.sub(1.02, s.z), 5.), s.mul(s.sub(n1, .5), 1.6)), .0, .9); c = s.mix(c, 0x7e776c, s.mul(wet, .50))
    c = s.mix(c, s.dark(c, .58), s.ramp(s.corner, .3, 1.)); w = weave(s); return dict(c=c, rough=s.add(.86, s.mul(n2, .1), s.mul(wet, -.22)), h=s.add(s.mul(w, .10), s.mul(s.noise(34., 5., .6, 22), 1.3), s.mul(crease, -1.1), s.mul(n3_, .25)), n=f['normal'], n2=n2)
def cloth(s): d = printed(s); return own(s, IS.weather(s, s.done(d['c'], d['rough'], 0., s.bump(d['h'], .0030, d['n'], .8)), .22, .46))
def hood_(s):
    d = printed(s); hem = s.sub(1., s.ramp(s.op('ABSOLUTE', s.sub(s.s, .0115)), .0008, .0020)); dash = s.ramp(s.op('SINE', s.mul(s.t, 1250.)), -.35, .1); c = s.mix(d['c'], 0x6e6a63, s.mul(hem, dash, .8)); c = s.mix(c, s.dark(c, .62), s.mul(s.sub(1., s.ramp(s.op('ABSOLUTE', s.sub(s.s, .0115)), .001, .006)), .5))
    return own(s, IS.weather(s, s.done(c, d['rough'], 0., s.bump(s.add(d['h'], s.mul(hem, -1.2)), .0030, d['n'], .8)), .22, .40))
def strip_(s):
    """Torn cotton, linen and sacking: every strip its own shade, threads pulled out along the edges."""
    n1, n2 = s.noise(14., 5., .6, 1), s.noise(1., 5., .65, 2, s.g, (40., 900., 1.)); r = s.r[0]; c = s.mix(s.col(0xdfe3e5), s.col(0xc4ccd2), s.ramp(r, .34, .36)); c = s.mix(c, 0xd3cdbf, s.ramp(r, .52, .54)); c = s.mix(c, 0x9aa5ad, s.ramp(r, .68, .70)); c = s.mix(c, 0x9d9180, s.ramp(r, .82, .84)); c = s.mix(c, 0x75695a, s.ramp(r, .925, .935))
    c = s.mix(c, s.dark(c, .60), s.mul(s.ramp(n1, .46, .72), .55)); c = s.mix(c, 0xe8eaea, s.mul(s.ramp(n2, .60, .78), .55)); c = s.mix(c, s.dark(c, .62), s.ramp(s.corner, .3, 1.)); w = weave(s, 1100.); return own(s, IS.weather(s, s.done(c, s.add(.88, s.mul(n1, .1)), 0., s.bump(s.add(s.mul(w, .5), s.mul(n2, .9)), .0016, None, .9)), .20, .42))
def wrap_(s):
    """Grey wool that takes the team's colour; breath has frozen on it in front of the mouth."""
    n1, n2 = s.noise(18., 5., .6, 1), s.noise(130., 4., .65, 2); g = s.add(.44, s.mul(s.sub(n1, .5), .34), s.mul(s.sub(n2, .5), .22), s.mul(s.edge, .10)); g = s.mul(g, s.sub(1., s.mul(s.ramp(s.corner, .15, .95), .55))); c = photo.node(s.m, 'CombineXYZ', {0: g, 1: g, 2: g}).outputs[0]
    m = s.mul(s.ramp(s.y, .060, .120), s.ramp(s.z, 1.500, 1.560), s.sub(1., s.ramp(s.z, 1.572, 1.616))); n3_ = s.noise(420., 3., .7, 5); ice = s.ramp(s.add(s.mul(m, .34), s.mul(s.edge, .30, m), s.mul(s.sub(n2, .5), 1.1), s.mul(s.sub(n1, .5), 1.3, m), s.mul(s.sub(n3_, .5), .9)), .34, .95); ice = s.mul(ice, m); c = s.mix(c, 0xdbe4ea, s.mul(ice, .80)); d = s.done(c, s.add(.90, s.mul(ice, -.12)), 0., s.bump(s.add(n2, s.mul(ice, .8)), .0016, None, .7)); d['metal'] = s.mul(ice, .5); return d
def band_(s):
    n1, n2 = s.noise(40., 5., .6, 1), s.noise(200., 4., .6, 2); g = s.mul(s.add(.52, s.mul(s.sub(n1, .5), .40), s.mul(s.edge, .15)), s.sub(1., s.mul(s.ramp(s.corner, .15, .95), .6))); return s.done(photo.node(s.m, 'CombineXYZ', {0: g, 1: g, 2: g}).outputs[0], .84, 0., s.bump(s.add(s.mul(weave(s, 1300.), .4), n1, s.mul(n2, .4)), .0018, None, .9))
SURF = {'cape': cloth, 'hood': hood_, 'strip': strip_, 'wrap': wrap_, 'band': band_}

# ---------- everything together ----------
c_, h_, w_ = cape(), hood(), wrap(); log('cape', tris(c_), 'hood', tris(h_), 'wrap', tris(w_)); skin_ = bvh([c_, h_, parka]); st = Set('cape'); light = []
weigh(c_, coat_weights); weigh(h_, head_weights); weigh(w_, head_weights)
def near_hood(p): return p.z > 1.47 and math.hypot(p.x, p.y) < .17
strips = []
for o, count, apart, keep, fn, L, W in ((c_, int(A.get('n', 200)), .030, lambda p: cape_edge(p) > .004, coat_weights, (.075, .165), (.016, .032)), (h_, int(A.get('m', 58)), .024, lambda p: p.z > 1.50 and p.y < .072, head_weights, (.045, .105), (.012, .024))):
    for i, (p, n) in enumerate(scatter(o, count, apart, keep, skin_)):
        long = R.uniform(*L) * (1.25 if o is c_ and p.y < -.05 else 1) * (.72 if o is c_ and p.y > .03 else 1); q = strip(p, n, long, R.uniform(*W), skin_, curl=R.choice((-.2, 0, .1, .4, .9)), rows=4 if long < .09 else 5); weigh(q, fn(p)); strips.append(q); q['lite'] = 1 if i % 5 < 2 else 0
bands = []
for sgn, k in ((1, .3), (-1, 1.9)):
    b, cc = band(.228, sgn, k); weigh(b, coat_weights); bands.append(b); out = V((.80 * sgn, -.45, .10)).normalized(); h = COAT.ray_cast(cc + out * .2, -out); p = (h[0] or cc + out * .06) + out * .006
    for j in range(2): q = strip(p + V((0, -.004 + .008 * j, 0)), out, .062 + .016 * j, .019, skin_, 'band', curl=.5 - .4 * j, rows=4); weigh(q, coat_weights(p)); bands.append(q)
for o, w in ((c_, 1.), (h_, 1.25), (w_, 1.6)): st.add(o, o.name, w=w, sharp=0)
for o in strips: st.add(o, 'strips', w=.85, sharp=0)
for o in bands: st.add(o, 'bands', w=1., sharp=0)
log('strips', len(strips))
if 'look' in A: # only a quick look at the shapes, in plain colours, on the coat and one of the heads
    import look as LK
    def plain(n, c): m = bpy.data.materials.new('p_' + n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .85; return m
    col = dict(cape=plain('c', (.62, .66, .70)), hood=plain('h', (.70, .74, .78)), strip=plain('s', (.80, .82, .83)), wrap=plain('w', (.08, .20, .42)), band=plain('b', (.05, .45, .42)))
    for o in (c_, h_, w_, *strips, *bands): n = o.data.materials[0].name.split('.')[0]; o.data.materials.clear(); o.data.materials.append(col[n])
    f = heads[A.get('face', 'f0')]; keep = [f, parka] + [worn[k] for k in ('trousers', 'handL', 'handR', 'bootL', 'bootR', 'belt', 'furcuffs')]
    for o in keep: o.hide_render = False
    for i, m in enumerate(f.data.materials): f.data.materials[i] = plain('f%d' % i, {'skin': (.55, .33, .24), 'eye': (.8, .8, .8)}.get(m.name.split('.')[0], (.05, .03, .02)))
    for o in keep[1:]: o.data.materials.clear(); o.data.materials.append(plain(o.name, (.45, .47, .50)))
    LK.clay('cape', A.get('look', 'front,quarter,side,back').split(','), (900, 1100), 12, None, tuple(float(x) for x in A.get('at', '0,0,1.35').split(',')), float(A.get('dist', 2.6))); sys.exit()
bake_set(st, SURF, SIZE, far=.16, near=.022, edge=.006)

def both_sides(o, inner=0.):
    """The same cloth seen from behind."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); g = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])['geom']; bmesh.ops.reverse_faces(bm, faces=[f for f in g if isinstance(f, bmesh.types.BMFace)])
    if inner:
        for v in g:
            if isinstance(v, bmesh.types.BMVert) and not v.is_boundary: v.co -= v.normal * inner * (-1 if False else 1)
    bm.to_mesh(o.data); bm.free(); return o
def model(lite):
    part = lambda o, n, k: (lambda c: (setattr(c, 'data', o.data.copy()), bpy.context.collection.objects.link(c), c)[2])(o.copy()); out = []
    def less(o, ratio):
        if ratio < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; apply(o)
        return o
    a = less(part(c_, 'cape', 0), .19 if lite else 1); b = both_sides(less(part(h_, 'hood', 0), .30 if lite else 1), 0 if lite else .004); w = less(part(w_, 'wrap', 0), .22 if lite else 1)
    ss = [part(o, 'strips', 0) for o in strips if not lite or o['lite']]
    for o in ss:
        if lite: less(o, .4); c0 = sum((v.co for v in o.data.vertices), V()) / len(o.data.vertices)
        both_sides(o)
    bb = [both_sides(less(part(o, 'bands', 0), .5 if lite else 1)) for o in bands]; objs = []
    for name, group, mat in (('cape', [a], 'cape'), ('uphood', [b], 'cape'), ('wrap', [w], 'wrap'), ('strips', ss, 'strip'), ('ties', bb, 'mark')):
        o = join(group, name) if len(group) > 1 else group[0]; o.name = o.data.name = name; o.data.materials.clear(); o.data.materials.append(bpy.data.materials.get('x_' + mat) or bpy.data.materials.new('x_' + mat)); o.hide_render = False
        for k in [l.name for l in o.data.uv_layers if l.name not in ('uv', 'g')]: o.data.uv_layers.remove(o.data.uv_layers[k])
        if 'rnd' in o.data.attributes: o.data.attributes.remove(o.data.attributes['rnd'])
        m = o.modifiers.new('t', 'TRIANGULATE'); apply(o); objs.append(o)
    return objs
for o in bpy.data.objects: o.name = o.data.name = 'base'
for lite in (False, True):
    objs = model(lite); arm = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm); bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for b in GN: e = arm.edit_bones.new(b); e.head = (0, 0, 1); e.tail = (0, 0, 1.05)
    bpy.ops.object.mode_set(mode='OBJECT'); names = [o.name.split('.')[0] for o in objs]
    for o, n in zip(objs, names):
        o.data.name = n; o.parent = rig; m = o.modifiers.new('rig', 'ARMATURE'); m.object = rig; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    log('light' if lite else 'full', {n: tris(o) for o, n in zip(objs, names)}, sum(tris(o) for o in objs), 'triangles'); bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); [o.select_set(True) for o in objs]; q = os.path.join(TMP, 'cape-lite.glb' if lite else 'cape.glb')
    bpy.ops.export_scene.gltf(filepath=q, export_format='GLB', use_selection=True, export_tangents=True, export_attributes=False, export_image_format='NONE', export_yup=True, export_apply=False, export_animations=False, export_skins=True, export_def_bones=False)
    import head_squeeze; head_squeeze.squeeze(q); log('saved', os.path.basename(q))
    for o in (rig, *objs): o.name = 'done'
    for m in [o.data for o in objs]: m.name = 'done'
