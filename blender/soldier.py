# The soldier.   blender -b --factory-startup -P blender/soldier.py -- [clay=front,back] [bake] [size=2048]
# Every piece is made twice: once finely (folds, stitches, webbing) and once lightly for the game. The fine one is
# then baked into pictures laid over the light one. Clothes come from the cloth simulation in body.py.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from body import *
from mathutils import noise
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OPT = dict(a.split('=') for a in ARGS if '=' in a)
PIECES = []          # (name, light object, [fine objects])
st = smooth01
mixf = lambda a, b, t: a + (b - a) * t
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'armL', 'foreL', 'twistL', 'handL', 'clavR', 'armR', 'foreR', 'twistR', 'handR', 'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR']
# brightness of details on the fine model, relative to the piece they sit on (1 = the same)
TONE = {'stitch': 1.45, 'seam': .55, 'web': 1.22, 'webdark': .72, 'buckle': .5, 'dark': .32, 'light': 1.35, 'lace': 1.3}

# ---------- which bones move a point (the same rules as the code-only soldier), points in Blender space ----------
def w_torso(p):
    x, y = p.x, p.z; s, c, n, r = st(1.0, 1.12, y), st(1.14, 1.27, y), st(1.455, 1.5, y), abs(x); cl = .65 * st(.1, .18, r) * st(1.3, 1.42, y) * (1 - n)
    return {'hips': 1 - s, 'spine': s * (1 - c), 'chest': s * c * (1 - n) * (1 - cl), 'neck': n, 'clavR' if x > 0 else 'clavL': s * c * cl * (1 - n)}
def w_vest(p): c = st(1.08, 1.2, p.z); return {'spine': 1 - c, 'chest': c}
def w_shirt(p):
    s, a, off = along_arm(p); up = st(-.01, .03, off.z); k = st(.12, .175, abs(p.x)) * (1 - st(.105 + .04 * up, .14 + .06 * up, off.length)) * st(-.05 - .07 * up, .0, a)
    if k <= 0: return w_torso(p)
    S = 'R' if s > 0 else 'L'; e = a - .285; A = st(-.105, .040, a - .040 * max(-1, min(1, off.z / .06))); f = st(-.045, .045, e); t = st(.05, .2, e); arm = {'clav' + S: 1 - A, 'arm' + S: A * (1 - f), 'fore' + S: A * f * (1 - t), 'twist' + S: A * f * t}
    return blend(w_torso(p), arm, k)
def blend(a, b, k): return {n: a.get(n, 0) * (1 - k) + b.get(n, 0) * k for n in set(a) | set(b)}
def w_trousers(p):
    x, y = p.x, p.z; S = 'R' if x > 0 else 'L'; t, k = 1 - st(.83, .97, y), 1 - st(.435, .56, y); leg = {'hips': 1 - t, 'thigh' + S: t * (1 - k), 'shin' + S: t * k}
    T = (1 - st(.82, .95, y)) * .75; r = st(-.05, .05, x); seat = {'hips': 1 - T, 'thighR': T * r, 'thighL': T * (1 - r)}
    w = blend(seat, leg, st(.02, .075, abs(x)) if y > .80 else 1); sp = st(1.01, 1.12, y); return blend(w, {'spine': 1}, sp)
def w_boot(p):
    S = 'R' if p.x > 0 else 'L'; f = 1 - st(.085, .175, p.z); t = st(.075, .135, p.y); return {'shin' + S: 1 - f, 'foot' + S: f * (1 - t), 'toe' + S: f * t}
def w_knee(p): S = 'R' if p.x > 0 else 'L'; return blend({'thigh' + S: .42, 'shin' + S: .58}, w_trousers(p), st(.012, -.030, p.y))      # the pad stays stiff, the straps behind follow the cloth
def w_head(p): h = st(1.49, 1.56, p.z); return {'neck': 1 - h, 'head': h}
def w_neck(p): n = st(1.44, 1.5, p.z); return {'chest': 1 - n, 'neck': n}
def w_strap(p): c = .25 * st(1.42, 1.47, p.z); return {'chest': 1 - c, 'clavR' if p.x > 0 else 'clavL': c}
def w_holster(p): t = 1 - st(.9, 1.0, p.z); return {'hips': 1 - t, 'thighR': t}
def w_cuff(p):
    s, a, _ = along_arm(p); S = 'R' if s > 0 else 'L'; t = st(-.045, .01, a - .547); return {'twist' + S: 1 - t * .7, 'hand' + S: t * .7}
def one(b): return lambda p: {b: 1}

_loft = loft
def loft(rings, mat, cap=True, wrap=True):
    """As in lib.py, but always facing outwards."""
    C = [sum((V(p) for p in r), V((0, 0, 0))) / len(r) for r in rings]; o = _loft(rings, mat, cap, wrap); me = o.data; d = 0
    for p in me.polygons: c = min(C, key=lambda q: (q - p.center).length_squared); d += p.area * p.normal.dot(p.center - c)
    if d < 0: me.flip_normals()
    return o
def add(name, lo, hi, weights):
    """Registers a finished piece."""
    for o in lo if isinstance(lo, list) else [lo]:   # joining would otherwise leave these without a place in the texture
        if not o.data.uv_layers.get('bake'): smart(o)
    lo = join(lo if isinstance(lo, list) else [lo], name); hi = [h for h in (hi if isinstance(hi, list) else [hi]) if h]
    for v in lo.data.vertices:
        for b, w in weights(v.co).items():
            if w > .004: (lo.vertex_groups.get(b) or lo.vertex_groups.new(name=b)).add([v.index], w, 'REPLACE')
    PIECES.append((name, lo, hi)); return lo
MIRROR = {b: b[:-1] + ('L' if b[-1] == 'R' else 'R') if b[-1] in 'LR' and b not in () else b for b in BONES}

# ---------- soft goods: one patch over any surface fn(x, z, off), fine and light from the same numbers ----------
def edges(size, r, th, rim, arc, mid):
    """Positions across the patch: up the side wall, round the edge, over the top."""
    L = [(0, None, rim), (0, 0.0, None)]
    for k in range(1, arc + 1): q = k / arc * math.pi / 2; L.append((r * (1 - math.cos(q)), math.sin(q), None))
    n = max(0, mid); L += [(r + (size - 2 * r) * i / (n + 1), 1.0, None) for i in range(1, n + 1)]
    return L + [(size - a, b, c) for a, b, c in L[arc + 1::-1]]
def patch(fn, W, H, th, r, mat, fine, mid=(0, 0), puff=0, rim=-.004, rough=0, seed=0, grain=24, arc=None):
    """W, H in metres. fine: spacing of the detailed version in metres, or 0 for the light one."""
    r = min(r, W * .49, H * .49, max(.0002, th - rim)); arc = arc or (5 if fine else 2 if r > .006 else 1)
    nx, nz = (int(W / fine), int(H / fine)) if fine else mid
    X, Z = edges(W, r, th, rim, arc, nx), edges(H, r, th, rim, arc, nz); bm = bmesh.new(); uv = bm.loops.layers.uv.new('bake'); um = bm.loops.layers.uv.new('metric'); grid = []; T = []
    def run(L):
        d, out = 0, []
        for i, (p, a, c) in enumerate(L):
            if i: d += abs(p - L[i - 1][0]) + (abs((th - r) - rim) if (c is None) != (L[i - 1][2] is None) else abs((a or 0) - (L[i - 1][1] or 0)) * r)
            out.append(d)
        return out
    U, Vv = run(X), run(Z)
    for i, (px, ax, cx) in enumerate(X):
        col = []
        for j, (pz, az, cz) in enumerate(Z):
            if cx is not None or cz is not None: o = rim; x, z = px, pz
            else:
                a, b = math.acos(min(1, ax)) , math.acos(min(1, az)); o = th - r + r * math.sqrt(max(0, 1 - math.cos(a if a > 0 else 0) ** 2 * (a > 1e-9) * 0 - (1 - min(1, ax) ** 2) - (1 - min(1, az) ** 2))); x, z = px, pz
            # rounded corners seen from the front
            dx = r - min(x, W - x); dz = r - min(z, H - z)
            if dx > 0 and dz > 0:
                l = math.hypot(dx, dz)
                if l > r: k = r / l; x = (r - dx * k) if x < W / 2 else W - (r - dx * k); z = (r - dz * k) if z < H / 2 else H - (r - dz * k)
            if cx is None and cz is None: o += puff * max(0, 1 - (2 * x / W - 1) ** 2) * max(0, 1 - (2 * z / H - 1) ** 2)
            p = fn(x - W / 2, z - H / 2, o)
            col.append(bm.verts.new(p))
        grid.append(col)
    for i in range(len(X) - 1):
        for j in range(len(Z) - 1):
            f = bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uv].uv = l[um].uv = (U[a], Vv[b])
    c = fn(0, 0, th + .01) - fn(0, 0, th); m = grid[len(X) // 2 - 1][len(Z) // 2 - 1].link_faces[-1]; m.normal_update()
    if m.normal.dot(c) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.normal_update()
    if fine and rough:
        for v in bm.verts: v.co += v.normal * rough * noise.fractal(v.co * grain + V((seed, seed * .7, 0)), .8, 2.1, 3)
    me = bpy.data.meshes.new('patch'); bm.to_mesh(me); bm.free(); me.materials.append(material(mat)); o = bpy.data.objects.new('patch', me); bpy.context.collection.objects.link(o)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return o

def on(M): return lambda x, z, o: M @ V((x, o, z))                                     # flat patch: matrix with X right, Y outwards, Z up
def shifted(fn, dx=0, dz=0, do=0): return lambda x, z, o: fn(x + dx, z + dz, o + do)
def seat(y, a, off=0, tilt=0):
    """Frame on the torso at height y and angle a, Y pointing out."""
    p = on_torso(y, a, off); t = on_torso(y, a + .05, off) - on_torso(y, a - .05, off); t.z = 0; t.normalize(); out = V((-t.y, t.x, 0))
    if out.dot(V((p.x, p.y, 0))) < 0: out.negate()
    x = out.cross(V((0, 0, 1))); return Matrix.Translation(p) @ Matrix((x, out, V((0, 0, 1)))).transposed().to_4x4() @ Matrix.Rotation(math.radians(tilt), 4, 'X')
def frame(x, fwd, up, out=(0, 1, 0), tilt=0, roll=0):
    o = V(out).normalized(); X = o.cross(V((0, 0, 1))).normalized(); Z = X.cross(o); return Matrix.Translation((x, fwd, up)) @ Matrix((X, o, Z)).transposed().to_4x4() @ Matrix.Rotation(math.radians(tilt), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Y')

def stitches(path, normal=None, step=.0052, size=(.0011, .0032), mat='stitch'):
    """A row of small raised threads along points on the surface: [(point, normal)...]."""
    bm = bmesh.new(); d = 0; w = 0
    for (p, n), (q, m) in zip(path, path[1:]):
        t = q - p; L = t.length
        if L < 1e-6: continue
        t.normalize(); s = t.cross(n).normalized()
        while w < d + L:
            c = p + t * (w - d); vs = [bm.verts.new(c + t * (a * size[1] / 2) + s * (b * size[0] / 2) + n * h) for h in (-.0004, .0006) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for f in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([vs[i] for i in f])
            w += step
        d += L
    return new_obj(bm, mat)
def line(fn, pts, off, n=14):
    """Points along straight runs in patch coordinates, with normals."""
    out = []
    for a, b in zip(pts, pts[1:]):
        for i in range(n + 1): x, z = mixf(a[0], b[0], i / n), mixf(a[1], b[1], i / n); p = fn(x, z, off); out.append((p, (fn(x, z, off + .01) - p).normalized()))
    return out
def rim_stitch(fn, W, H, off, inset=.006): w, h = W / 2 - inset, H / 2 - inset; return stitches(line(fn, [(-w, -h), (w, -h), (w, h), (-w, h), (-w, -h)], off))

def molle(fn, W, H, off, rows=None, puff=0, inset=.004):
    """Rows of webbing sewn down every 38 mm, slightly loose in between."""
    rows = rows or max(1, int((H - .006) / .0385)); out = []; pf = lambda x, z: puff * max(0, 1 - (2 * x / W) ** 2) * max(0, 1 - (2 * z / H) ** 2)
    w = W - 2 * inset; n = max(1, round(w / .038)); cell = w / n
    for r in range(rows):
        zc = (r - (rows - 1) / 2) * .0385
        g = lambda x, z, o, zc=zc: fn(x, z + zc, off + pf(x, z + zc) + o + .0013 * abs(math.sin((x + w / 2) / cell * math.pi)) ** .7)
        out.append(patch(g, w, .0245, .0022, .0008, 'web', .0032, rim=-.001))
        for i in range(n + 1): x = -w / 2 + i * cell; x = max(-w / 2 + .003, min(w / 2 - .003, x)); out.append(patch(shifted(g, x), .0034, .021, .0032, .0006, 'webdark', .0028, rim=0))
    return out

def pouch(M, W, H, D, mat='gear', r=.009, rows=0, flap=0, puff=.004, taper=1, seed=1, mids=(0, 0), lid='gear2', open_top=False):
    """Sewn pouch: soft body, edge stitching, webbing, and a flap with a pull tab."""
    base = on(M); fn = (lambda x, z, o: base(x * mixf(1, taper, z / H + .5), z, o)) if taper != 1 else base
    lo = [patch(fn, W, H, D, r, mat, 0, mids, puff)]; hi = [patch(fn, W, H, D, r, mat, .0028, puff=puff, rough=.0011, seed=seed)]
    hi.append(rim_stitch(fn, W, H, D + .0004, r * .75))
    if rows: hi += molle(shifted(fn, 0, -(flap / 2 if flap else 0)), W, H - flap, D, rows, 0, .005)
    if flap:
        g = shifted(fn, 0, H / 2 - flap / 2 + .002, .0035); w = W + .004
        lo.append(patch(g, w, flap, D, r, lid, 0, (0, 0), puff * .6, rim=D * .3)); hi.append(patch(g, w, flap, D, r, lid, .0026, puff=puff * .6, rough=.0010, seed=seed + 5, rim=D * .3)); hi.append(rim_stitch(g, w, flap, D + .0004, .0055))
        tab = shifted(g, 0, -flap / 2 - .001, D - .001); hi.append(patch(tab, .024, .030, .0030, .0012, 'web', .002, rim=-.002)); hi.append(stitches(line(tab, [(-.009, .009), (.009, .009), (-.009, -.001), (.009, -.001), (-.009, .009)], .0032)))
    return lo, hi

def soft(o, amp, scale, seed=0):
    """Small irregularities over a whole fine object."""
    me = o.data; no = [v.normal.copy() for v in me.vertices]
    for v, n in zip(me.vertices, no): v.co += n * amp * noise.fractal(v.co * scale + V((seed, 0, seed)), .8, 2.1, 3)
    return o
def lighten(o, count, name='lo', temp=False):
    """A light copy with about `count` triangles, keeping the outline."""
    c = copy(o); m = c.modifiers.new('t', 'TRIANGULATE'); m2 = c.modifiers.new('d', 'DECIMATE'); m2.ratio = min(1, count / max(1, tris(o))); m2.use_collapse_triangulate = True; apply(c); c.name = name
    c.data.polygons.foreach_set('use_smooth', [True] * len(c.data.polygons))
    if temp: drop(o)
    return c
def smoothed(o, it, f=.6):
    c = copy(o); m = c.modifiers.new('s', 'SMOOTH'); m.iterations = it; m.factor = f; return apply(c)
def drop(*os_):
    for o in os_: bpy.data.objects.remove(o, do_unlink=True)
def tree_of(o, it=0):
    t = smoothed(o, it); b = BVHTree.FromObject(t, bpy.context.evaluated_depsgraph_get()); drop(t); return b
def setmat(o, mat): o.data.materials.clear(); o.data.materials.append(material(mat)); return o
def charts(o, fn):
    """Lays texture by rule: fn(face centre, face normal) -> function(point) -> (u, v) in metres."""
    me = o.data
    for n in ('bake', 'metric'):
        if not me.uv_layers.get(n): me.uv_layers.new(name=n)
    a, b = me.uv_layers['bake'].data, me.uv_layers['metric'].data; ids = o.get('chart')
    for p in me.polygons:
        f = fn(p.center, p.normal)
        for l in p.loop_indices: a[l].uv = b[l].uv = f(me.vertices[me.loops[l].vertex_index].co)
    return o
def wrap(axis_u, R, cut, c):
    """Cylinder layout: angle about the centre, continuous within the face around centre angle c."""
    def ang(p): q = axis_u(p) - cut; return (q + math.pi) % (2 * math.pi) - math.pi
    c0 = ang(c); return lambda p: (c0 + ((ang(p) - c0 + math.pi) % (2 * math.pi) - math.pi)) * R

# ---------- clothes ----------
def load(name):
    with bpy.data.libraries.load(os.path.join(HERE, 'out', name + '.blend')) as (src, dst): dst.objects = [name]
    o = bpy.data.objects[name]; bpy.context.collection.objects.link(o); return o

def trousers():
    hi = setmat(load('trousers'), 'cloth'); lo = lighten(smoothed(hi, 14), 1480, temp=True)
    def lay(c, n):
        s = 1 if c.x > 0 else -1; cx = s * .105
        u = wrap(lambda p: math.atan2((p.x - cx) * s, p.y + .01), .092, -math.pi * .0 , c); k = 0 if s > 0 else 1
        return lambda p: (u(p) + k * .8, p.z)
    charts(lo, lay)
    # side seams, knee darts and fly drawn as sewn lines on the fine cloth
    bv = BVHTree.FromObject(hi, bpy.context.evaluated_depsgraph_get()); extra = []
    def on_leg(s, a, z):
        c = V((s * (.095 + .019 * min(1, (.9 - z) / .8) if z < .9 else .09), -.006, z)); d = V((math.sin(a) * s, math.cos(a), 0)); h = bv.ray_cast(c + d * .3, -d); return (h[0], h[1]) if h[0] else (c + d * .1, d)
    for s in (-1, 1):
        for da in (-.035, .035): extra.append(stitches([on_leg(s, math.pi / 2 + da, z / 100) for z in range(26, 97, 2)]))
        for z0 in (.575, .43): extra.append(stitches([on_leg(s, a / 10, z0) for a in range(-11, 12)])); extra.append(stitches([on_leg(s, a / 10, z0 - .008) for a in range(-11, 12)]))
    add('trousers', lo, [hi] + extra, w_trousers)
    sm = tree_of(hi, 30); global LEG, SOFTLEG, OVERLEG
    LOWLEG = BVHTree.FromObject(lo, bpy.context.evaluated_depsgraph_get())
    def OVERLEG(s, a, z):
        """Just outside both the fine and the light trouser leg."""
        L = [LEG(s, a + d, z + e, .0065, t) for t in (sm, LOWLEG) for d in (-.12, 0, .12) for e in (-.012, .012)]; c = V((s * (.095 + .019 * min(1, max(0, (.9 - z) / .8))), -.006, z)); d = V((math.sin(a) * s, math.cos(a), 0)); return c + d * min(.125, max(V((q.x - c.x, q.y - c.y)).length for q in L))
    SOFTLEG = tree_of(hi, 90)
    def LEG(s, a, z, o=0, tr=None):
        """Point o outside the trouser leg at height z; a = 0 in front, pi/2 on the outside."""
        c = V((s * (.095 + .019 * min(1, max(0, (.9 - z) / .8))), -.006 - .015 * st(.45, .3, z) * 0, z)); d = V((math.sin(a) * s, math.cos(a), 0)); h = (tr or sm).ray_cast(c, d, .16); return (h[0] if h[0] else c + d * .09) + d * o
    for s in (-1, 1):
        g = lambda x, z, o, s=s: LEG(s, math.pi / 2 * .96 - s * 0 - x / .098, .720 + z, o - .001); S = 'LR'[s > 0]
        bel = lambda x, z, o: g(x, z, o); lo = [patch(bel, .150, .170, .0135, .009, 'cloth', 0, (2, 1), .006)]; h = [patch(bel, .150, .170, .0135, .009, 'cloth', .003, puff=.007, rough=.0022, seed=s, grain=17), rim_stitch(bel, .150, .170, .0139, .009)]
        h.append(patch(shifted(bel, 0, -.020), .026, .128, .0165, .003, 'cloth', .003, puff=.004, rim=.006))
        f = shifted(bel, 0, .062, .006); lo.append(patch(f, .156, .054, .0135, .006, 'cloth', 0, (2, 0), .002, rim=.002)); h.append(patch(f, .156, .054, .0135, .006, 'cloth', .0028, puff=.002, rough=.0014, seed=s + 4, rim=.002)); h.append(rim_stitch(f, .156, .054, .0139, .006))
        for x in (-.052, .052): h.append(patch(shifted(f, x, -.012), .016, .016, .0155, .002, 'buckle', .0018, rim=.004))
        add('cargo' + S, lo, h, w_trousers)

def shirt():
    import soldier_xmas as X
    box = ((-.46, .46), (-.22, .42), (.97, 1.53)); hi = setmat(X.solid(lambda *a: X.coat_field(*a, 'shirt'), box, .0040), 'cloth'); keep = lambda p: .992 < p.z < 1.500 and not (along_arm(p)[1] > .528 and abs(p.x) > .17); trim(hi, keep)
    base = X.solid(lambda *a: X.coat_field(*a, 'shirt', .5), box, .0070); trim(base, keep); lo = setmat(lighten(smoothed(base, 2), 1750), 'cloth'); drop(base)
    def lay(c, n):
        s, a, off = along_arm(c)
        if abs(c.x) > .165 and off.length < .12 and a > .01:
            D = ARM_U if a < .285 else ARM_F; side = D.cross(V((0, 0, 1))).normalized(); up = side.cross(D)
            def ang(p): _, _a, o = along_arm(p); return math.atan2(o.dot(side), o.dot(up))
            u = wrap(ang, .060, 0, c); return lambda p: (u(p) + (1.7 if s > 0 else 2.2), along_arm(p)[1])
        if n.z > .55: return lambda p: (p.x + 5, p.y)
        u = wrap(lambda p: math.atan2(p.x, p.y), .155, 0, c); return lambda p: (u(p) + 3.2, p.z)
    charts(lo, lay)
    LT = BVHTree.FromObject(lo, bpy.context.evaluated_depsgraph_get())
    add('shirt', lo, hi, w_shirt)
    bv = BVHTree.FromObject(hi, bpy.context.evaluated_depsgraph_get())
    # team band round each upper arm and a collar
    sm = tree_of(hi, 25)
    for s in (-1, 1):
        side = ARM_U.cross(V((0, 0, 1))).normalized(); up = side.cross(ARM_U)
        def ring(a, q, off, tree, over=None):
            c = SH + ARM_U * a; d = side * math.sin(q) + up * math.cos(q); C, Dd = V((c.x * s, c.y, c.z)), V((d.x * s, d.y, d.z)); h = tree.ray_cast(C, Dd); r = min(.070, (h[0] - C).length if h[0] else .062)
            if over:   # the light sleeve has flat faces: look a little to each side and keep above the highest
                for dq in (-.2, -.1, 0, .1, .2):
                    for da in (-.012, 0, .012):
                        c2 = SH + ARM_U * (a + da); d2 = side * math.sin(q + dq) + up * math.cos(q + dq); C2, D2 = V((c2.x * s, c2.y, c2.z)), V((d2.x * s, d2.y, d2.z)); k = LT.ray_cast(C2, D2)
                        if k[0]: r = max(r, min(.072, (k[0] - C2).length))
            return C + Dd * (r + off)
        def band(n, m, tree, mat, a0, a1, th):
            R = []
            for j in range(m + 1): t = j / m; a = mixf(a0, a1, t); e = (th if 0 < j < m else -.003) if n > 40 else (.0042 if 0 < j < m else .0012); R.append([ring(a, 2 * math.pi * i / n * -s, e, tree, n < 40) for i in range(n)])
            return loft(R, mat, cap=False)
        bl = band(16, 4, sm, 'mark', .086, .170, .0082); bh = [band(96, 26, bv, 'mark', .087, .169, .0062)]
        for z in (.092, .164): bh.append(stitches([(ring(z, 2 * math.pi * i / 60, .0064, bv), (ring(z, 2 * math.pi * i / 60, .02, bv) - ring(z, 2 * math.pi * i / 60, .0, bv)).normalized()) for i in range(61)]))
        for w in [bl] + bh[:1]: w.data.polygons.foreach_set('use_smooth', [True] * len(w.data.polygons))
        def lay(c, n, s=s):
            u = wrap(lambda p: math.atan2(along_arm(p)[2].dot(side), along_arm(p)[2].dot(up)), .070, 0, c); return lambda p: (u(p), along_arm(p)[1])
        charts(bl, lay); add('band' + 'LR'[s > 0], bl, bh, w_shirt)

# ---------- head ----------
def collar():
    """Low standing collar; the head itself is a model of its own (head.py)."""
    col = lambda x, z, o: (lambda a, t: V((math.sin(a) * (mixf(.0835, .0765, t) + o), math.cos(a) * (mixf(.0845, .0785, t) + o) - .013 + .004 * t, 1.489 + z - .013 * math.cos(a) * (1 - .3 * t))))(x / .078, z / .046 + .5)
    l, hh = [patch(col, .478, .046, .0055, .0028, 'cloth', 0, (17, 0), rim=-.003, arc=1)], [patch(col, .478, .046, .0055, .0028, 'cloth', .0026, rough=.0013, rim=-.003, grain=30)]; hh += [stitches(line(col, [(-.234, z), (.234, z)], .0058, 90)) for z in (-.016, .017)]; hh.append(patch(shifted(col, 0, 0, .004), .030, .040, .0030, .001, 'cloth', .002, rim=-.002))
    add('collar', l, hh, w_neck)

HC, HS, HF, HB, HH = V((0, -.008, 1.652)), .1235, .1450, .1430, .158
def dome(z, a, off=0):
    t = (z - HC.z) / (HH + off); k = max(0, 1 - abs(t) ** 2.35) ** (1 / 2.35) if t > 0 else 1 - .05 * t; c = math.cos(a); return V((math.sin(a) * (HS + off) * k, c * ((HF if c > 0 else HB) + off) * k + HC.y, z))
def helmet():
    rim = lambda a: (lambda t: mixf(mixf(1.690, 1.716, st(.55, 1.15, t)), 1.606, st(1.95, 2.5, t)))(abs((a + math.pi) % (2 * math.pi) - math.pi))
    top = HC.z + HH
    def shell(n, m, fine):
        R = [[V((math.sin(a) * .066, math.cos(a) * .082 - .012, 1.748)) for a in A(n)], [dome(1.748, a, -.016) for a in A(n)], [dome(rim(a) + .02, a, -.016) for a in A(n)], [dome(rim(a) + .001, a, -.010) for a in A(n)], [dome(rim(a) - .0022, a, -.004) for a in A(n)], [dome(rim(a) - .0010, a, .0012) for a in A(n)]] + ([] if fine else [[dome(rim(a) + .007, a, .0018) for a in A(n)]])
        for j in range(m):
            t = j / m; ring = []
            if not fine and j == 0: continue
            for a in A(n):
                e = rim(a) + .004; z = e + (top - e) * math.sin(t * math.pi / 2); c = math.cos(a); lift = .0035 * st(.42, .50, t) * (1 - st(.88, .97, t)) * st(.30, .42, abs(math.sin(a)) + .25 * (c < 0))
                o = (.0022 * (1 - st(.02, .05, t))) + (lift if fine or m > 7 else lift)
                if fine: o += .00035 * noise.fractal(dome(z, a) * 160, .8, 2.1, 2)
                ring.append(dome(min(z, top - 1e-5), a, o))
            R.append(ring)
        c = sum(R[-1], V((0, 0, 0))) / n; R.append([c + (q - c) * .02 + V((0, 0, .0006)) for q in R[-1]]); o = loft(R, 'helmet', cap=False)
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o
    A = lambda n: [-math.pi + 2 * math.pi * i / n for i in range(n)]
    lo, hi = [shell(26, 8, False)], [shell(220, 80, True)]
    def cap(p): r = math.acos(max(-1, min(1, (p.z - HC.z) / HH))) * .15 if p.z > HC.z else .235 + (HC.z - p.z); a = math.atan2(p.x, p.y + .008); return (math.sin(a) * r, math.cos(a) * r)
    charts(lo[0], lambda c, n: cap if n.dot(c - V((0, HC.y, HC.z + .01))) > 0 else (lambda p, q=wrap(lambda p: math.atan2(p.x, p.y + .008), .11, 0, c): (q(p) + .9, p.z - .3 * math.hypot(p.x, p.y)))); L, H = [], []
    def onto(z0, a0, slope=0): return lambda x, z, o: dome(z0 + z + slope * x, a0 + x / .145, o)
    for s in (-1, 1):   # side rail with slots, hook-and-loop panels, bolts
        g = onto(1.7305, s * 1.55); L.append(patch(g, .150, .026, .0105, .003, 'metal', 0, (4, 0), rim=-.004, arc=1)); H.append(patch(g, .150, .026, .0085, .003, 'metal', .0022, rim=-.004))
        for i in range(6): H.append(patch(shifted(g, -.058 + i * .0232, 0, .0080), .016, .0165, .0030, .0015, 'metal', .002, rim=-.002))
        H.append(patch(shifted(g, 0, .0104, .0080), .144, .0040, .0034, .001, 'metal', .002, rim=-.002)); H.append(patch(shifted(g, 0, -.0104, .0080), .144, .0040, .0034, .001, 'metal', .002, rim=-.002))
        v = onto(1.774, s * 1.42); L.append(patch(v, .115, .040, .0058, .002, 'mark', 0, (3, 0), rim=-.002, arc=1)); H.append(patch(v, .115, .040, .0058, .002, 'mark', .0018, rim=-.002, rough=.0009, grain=420)); H.append(rim_stitch(v, .115, .040, .0062, .004))
        for z, a in ((1.708, .98), (1.690, 2.12)): M = seat_on(dome, z, s * a, .002); H.append(bolt_head(M, .0062))
    v = lambda x, z, o: dome(1.792 - abs(z) * .12, 0, o) if False else V((x, z + HC.y + .012, HC.z + (HH + .0035 + o) * max(0, 1 - ((x / HS) ** 2 + ((z + .012) / HF) ** 2) ** 1.175) ** (1 / 2.35)))
    L.append(patch(v, .046, .120, .0030, .002, 'gear2', 0, (0, 2), rim=-.004, arc=1)); H.append(patch(v, .046, .120, .0030, .002, 'gear2', .0018, rim=-.004, rough=.0009, grain=420)); H.append(rim_stitch(v, .046, .120, .0034, .004))
    # front mount: plate, dovetail, bungee; rear pouch and dial
    M = frame(0, .1340, 1.7385, (0, 1, .36)); g = on(M); L.append(patch(g, .050, .048, .0105, .004, 'metal', 0, rim=-.012, arc=1)); H.append(patch(g, .050, .048, .0075, .004, 'metal', .0018, rim=-.012)); L.append(patch(shifted(g, 0, .002, .010), .026, .030, .0062, .002, 'metal', 0, rim=-.002, arc=1))
    H += [patch(shifted(g, s * .0165, 0, .007), .0075, .040, .0050, .0016, 'metal', .0018) for s in (-1, 1)] + [patch(shifted(g, 0, .002, .007), .019, .030, .0092, .002, 'metal', .0018), patch(shifted(g, 0, .004, .016), .012, .010, .0020, .001, 'dark', .0018)] + [bolt_head(M @ Matrix.Translation((x, .008, z)), .0034) for x in (-.019, .019) for z in (-.019, .019)]
    g = lambda x, z, o: dome(1.690 + z, math.pi + x / .145, o); l, h = [patch(g, .092, .056, .030, .010, 'gear2', 0, (1, 0), .004, arc=2)], [patch(g, .092, .056, .030, .010, 'gear2', .0025, puff=.004, rough=.001)]; h.append(rim_stitch(g, .092, .056, .0305, .008)); L += l; H += h
    b = shifted(g, 0, .001, .032); L.append(patch(b, .062, .030, .0040, .0015, 'mark', 0, rim=-.004, arc=1)); H.append(patch(b, .062, .030, .0040, .0015, 'mark', .0018, rim=-.004, rough=.0008, grain=420)); H.append(rim_stitch(b, .062, .030, .0044, .0035))
    add('helmet', lo + L, hi + H, one('head'))
    # chin straps
    jaw = lambda z, a, o=.004: (lambda w, f: V((math.sin(a) * (w + o), math.cos(a) * (f + o) - .002, z)))(.079 if z > 1.58 else .069, .098 if z > 1.56 else .096)
    lo, hi = [], []
    for s in (-1, 1):
        for run, w in (([(1.712, 1.35, .030), (1.655, 1.33, .014), (1.605, 1.22, .008), (1.565, .95, .008), (1.548, .55, .010), (1.541, 0, .012)], .016), ([(1.68, 2.2, .024), (1.62, 1.75, .012), (1.585, 1.15, .010)], .014)):
            pts = [(lambda p: V((s * p.x, p.y, p.z)))(jaw(*q)) for q in run]; no = [V((s * math.sin(q[1]), math.cos(q[1]), -.6 if q[0] < 1.55 else 0)).normalized() for q in run]; lo.append(ribbon(pts, no, w, .003, 'strap', 0)); hi.append(ribbon(pts, no, w, .003, 'strap', 9)); hi.append(edge_stitch(pts, no, w, .0034))
    add('chinstrap', lo, hi, w_head)

def seat_on(fn, z, a, off):
    p = fn(z, a, off); out = (fn(z, a, off + .01) - p).normalized(); x = out.cross(V((0, 0, 1))).normalized(); zz = x.cross(out); return Matrix.Translation(p) @ Matrix((x, out, zz)).transposed().to_4x4()
def bolt_head(M, r, mat='buckle'):
    o = lathe([(0, 0), (0, r), (r * .3, r), (r * .55, r * .8), (r * .55, r * .42), (r * .25, r * .4), (r * .25, 0)], mat, seg=20); o.data.transform(M); return o
def spline(pts, no, k):
    """Points and normals along a smooth curve; k extra points per span."""
    if not k: return pts, no
    P, N = [], []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for j in range(k): t = j / k; P.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); N.append(no[i].lerp(no[i + 1], t).normalized())
    return P + [pts[-1]], N + [no[-1]]
def ribbon(pts, no, w, th, mat, k, closed=False):
    """Flat strap following points; the side against the body is left open."""
    if not k and len(pts) > 2: pts, no = spline(pts, no, 2)
    P, N = spline(pts, no, k) if k else (pts, no); R = []; bm = bmesh.new(); uv = bm.loops.layers.uv.new('bake'); um = bm.loops.layers.uv.new('metric'); d = [0]
    prof = [(-.5, -.3), (-.5, .75), (-.44, 1), (.44, 1), (.5, .75), (.5, -.3)] if k else [(-.5, -.3), (-.5, 1), (.5, 1), (.5, -.3)]; u = [0, th, th + w * .06, w * .94 + th, w + th, w + 2 * th] if k else [0, th, th + w, w + 2 * th]
    for i, (p, n) in enumerate(zip(P, N)):
        t = (P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]).normalized(); s = t.cross(n).normalized(); m = s.cross(t); R.append([bm.verts.new(p + s * a * w + m * b * th) for a, b in prof]); d.append(d[-1] + (P[i + 1] - p).length if i + 1 < len(P) else 0)
    for i, (A, B) in enumerate(zip(R, R[1:])):
        for j in range(len(prof) - 1):
            f = bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
            for l, (x, y) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): l[uv].uv = l[um].uv = (u[y], d[x])
    if (P[0] - P[-1]).length > .001:
        for E in (R[0], R[-1]):
            f = bm.faces.new(E)
            for l, (a, b) in zip(f.loops, prof): l[uv].uv = l[um].uv = (a * w, b * th - .02)
    bm.normal_update()
    if sum(f.normal.dot(N[0]) for f in R[0][len(prof) // 2].link_faces if f.normal.dot(N[0]) ** 2 > .2 and len(f.verts) == 4) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if (P[0] - P[-1]).length > .001 else None
    me = bpy.data.meshes.new('strap'); bm.to_mesh(me); bm.free(); me.materials.append(material(mat)); o = bpy.data.objects.new('strap', me); bpy.context.collection.objects.link(o)
    if k: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def edge_stitch(pts, no, w, h):
    P, N = spline(pts, no, 8); out = []
    for s in (-1, 1):
        q = []
        for i, (p, n) in enumerate(zip(P, N)): t = (P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]).normalized(); d = t.cross(n).normalized(); q.append((p + d * s * (w / 2 - .0022) + n * h, n))
        out.append(stitches(q, step=.0046, size=(.0009, .003)))
    return join(out)

# ---------- vest ----------
def vest():
    def plate(sign, top):
        def f(x, z, o):
            v = (z + .155) / .31; a = x / .148 * mixf(1, .69, st(.60, 1, v)); y = 1.255 + z + (top if z > 0 else 0) * z / .155; p = on_torso(y, a, .004 + o, 3.4) if sign > 0 else on_torso(y, math.pi - a, .004 + o, 3.4)
            k = .62 * (1 - min(1, abs(x) / .29)); p.y = mixf(p.y, sign * (.128 + o), k); return p
        return f
    fr, bk = plate(1, 0), plate(-1, .02)
    lo, hi = [patch(fr, .290, .310, .028, .013, 'gear', 0, (5, 4), rim=-.026)], [patch(fr, .290, .310, .028, .013, 'gear', .0036, rough=.0014, seed=2, rim=-.026)]; hi.append(rim_stitch(fr, .290, .310, .0285, .010)); hi += molle(shifted(fr, 0, -.050), .262, .200, .028, 5)
    # velcro field and name tape high on the chest
    v = shifted(fr, 0, .102, .027); lo.append(patch(shifted(v, .022), .105, .036, .0052, .002, 'mark', 0, (1, 0), rim=-.003, arc=1)); hi.append(patch(v, .190, .064, .0022, .001, 'gear', .0024, rim=-.003, rough=.0009, grain=420)); hi.append(patch(shifted(v, .022), .105, .036, .0052, .002, 'mark', .0018, rim=-.003, rough=.0008, grain=420)); hi.append(rim_stitch(shifted(v, .022), .105, .036, .0056, .0035))
    add('vestfront', lo, hi, w_vest)
    lo, hi = [patch(bk, .290, .330, .030, .013, 'gear', 0, (5, 4), rim=-.026)], [patch(bk, .290, .330, .030, .013, 'gear', .0036, rough=.0014, seed=7, rim=-.026)]; hi.append(rim_stitch(bk, .290, .330, .0305, .010)); hi += molle(shifted(bk, 0, -.045), .262, .215, .030, 5)
    v = shifted(bk, 0, .116, .029); lo.append(patch(v, .195, .058, .0052, .002, 'mark', 0, (1, 0), rim=-.003, arc=1)); hi.append(patch(v, .195, .058, .0052, .002, 'mark', .0018, rim=-.003, rough=.0008, grain=420)); hi.append(rim_stitch(v, .195, .058, .0056, .0035))
    h = shifted(bk, 0, .152, .026); P = [h(x, 0, o) for x, o in ((-.030, 0), (-.024, .016), (0, .020), (.024, .016), (.030, 0))]; N = [V((0, -1, .3)).normalized()] * 5; lo.append(ribbon(P, N, .026, .004, 'gear2', 0)); hi.append(ribbon(P, N, .026, .004, 'gear2', 8))
    add('vestback', lo, hi, w_vest)
    # side straps
    lo, hi = [], []
    for s in (-1, 1):
        g = lambda x, z, o, s=s: on_torso(1.187 + z, s * (1.57 + x / .172), .004 + o, 2.8); lo.append(patch(g, .262, .150, .015, .006, 'gear2', 0, (4, 1), arc=1)); hi.append(patch(g, .262, .150, .015, .006, 'gear2', .0036, rough=.0012, seed=s)); hi += molle(g, .250, .140, .015, 3); hi.append(rim_stitch(g, .262, .150, .0155, .005))
    add('sides', lo, hi, w_vest)
    lo, hi = [], []
    for s in (-1, 1):   # shoulder pads with a cable guide
        P = [V((s * x, -z, y)) for x, y, z in ((.088, 1.366, -.150), (.092, 1.408, -.139), (.100, 1.443, -.097), (.106, 1.470, -.046), (.108, 1.477, .012), (.105, 1.466, .068), (.098, 1.438, .120), (.092, 1.395, .144))]; N = [V((s * a, b, c)).normalized() for a, b, c in ((0, 1, 0), (0, 1, .35), (0, .6, .8), (.2, .2, 1), (.2, -.1, 1), (.15, -.6, .8), (0, -1, .45), (0, -1, 0))]
        lo.append(ribbon(P, N, .064, .015, 'gear2', 0)); hi.append(soft(ribbon(P, N, .064, .015, 'gear2', 14), .0009, 60)); hi.append(edge_stitch(P, N, .058, .0155)); hi.append(ribbon([p + n * .0145 for p, n in zip(P, N)], N, .026, .003, 'web', 10)); hi.append(edge_stitch([p + n * .0145 for p, n in zip(P, N)], N, .025, .0033))
        for i in (1, 5): M = seat_dir(P[i] + N[i] * .017, N[i]); hi.append(patch(on(M), .042, .016, .004, .0015, 'buckle', .002, rim=-.003))
    add('straps', lo, hi, w_strap)

def seat_dir(p, n): x = n.cross(V((0, 0, 1))).normalized() if abs(n.z) < .95 else V((1, 0, 0)); z = x.cross(n); return Matrix.Translation(p) @ Matrix((x, n.normalized(), z)).transposed().to_4x4()

def pouches():
    zf = .1575; lo, hi = [], []
    for i, x in enumerate((-.084, 0, .084)):   # rifle magazines behind elastic
        M = frame(x, zf - .004 * (i != 1), 1.176, (x * 1.2, 1, 0)); g = on(M); mg = on(M @ Matrix.Translation((0, .006, .076)) @ Matrix.Rotation(math.radians(-3), 4, 'X'))
        lo.append(patch(mg, .058, .074, .0235, .004, 'mag', 0, arc=1)); hi.append(patch(mg, .058, .074, .0235, .004, 'mag', .0025))
        for k in (-.016, 0, .016): hi.append(patch(shifted(mg, k, .004, .0232), .0065, .060, .0018, .0008, 'mag', .002, rim=-.002))
        hi.append(patch(shifted(mg, 0, .033, .002), .062, .012, .0255, .003, 'mag', .002))
        l, h = pouch(M, .076, .128, .036, 'gear', .009, 2, 0, .003, 1.03, 11 + i, (0, 1)); lo += l; hi += h
        t = shifted(g, 0, .034, .036); lo.append(patch(shifted(g, 0, .052, .035), .026, .052, .0048, .0015, 'gear2', 0, rim=-.003, arc=1)); hi.append(patch(shifted(g, 0, .052, .035), .026, .052, .0044, .0015, 'web', .0018, rim=-.003)); hi.append(stitches(line(shifted(g, 0, .038, .0398), [(-.010, -.006), (.010, -.006), (.010, .006), (-.010, .006), (-.010, -.006), (.010, .006)], 0))); hi.append(patch(shifted(g, 0, .070, .036), .018, .012, .0065, .002, 'buckle', .0016, rim=-.003))
    add('mags', lo, hi, w_vest)
    lo, hi = [], []
    M = seat(1.190, 1.52, .018); l, h = pouch(M, .092, .128, .046, 'gear', .012, 3, .040, .005, 1, 21, (0, 1)); lo += l; hi += h
    # radio in its holder, antenna, push-to-talk with a coiled lead to the headset
    M = seat(1.182, -1.38, .018); l, h = pouch(M, .064, .120, .038, 'gear2', .008, 2, 0, .002, 1, 23); lo += l; hi += h
    R = on(M @ Matrix.Translation((0, .002, .076))); lo.append(patch(R, .056, .062, .034, .005, 'metal', 0, arc=1)); hi.append(patch(R, .056, .062, .034, .005, 'metal', .0022)); hi += [patch(shifted(R, 0, z, .0335), .036, .0022, .0014, .0005, 'dark', .0018, rim=-.002) for z in (-.012, -.007, -.002, .003, .008)]
    P0 = M @ V((-.016, .016, .106)); 
    def cyl(p, q, r0, r1, n, mat): d = (q - p).normalized(); u = d.cross(V((1, 0, 0))).normalized(); w = d.cross(u); o = loft([[c + (u * math.cos(t) + w * math.sin(t)) * r for t in (2 * math.pi * i / n for i in range(n))] for c, r in ((p, r0), (q, r1))], mat); return o
    for a, b, r0, r1 in ((P0, P0 + V((0, 0, .030)), .0068, .0062), (P0 + V((0, 0, .028)), P0 + V((-.004, .012, .105)), .0040, .0026)): lo.append(cyl(a, b, r0, r1, 5, 'sole')); hi.append(cyl(a, b, r0, r1, 20, 'sole'))
    kn = P0 + V((.030 * 1, .0, .0)); lo.append(cyl(M @ V((.012, .016, .106)), M @ V((.012, .016, .121)), .0085, .0080, 6, 'metal')); hi.append(cyl(M @ V((.012, .016, .106)), M @ V((.012, .016, .121)), .0085, .0080, 24, 'metal'))
    M = frame(-.090, .1530, 1.338, (-.25, 1, .05)); lo.append(patch(on(M), .036, .052, .024, .006, 'metal', 0, arc=1)); hi.append(patch(on(M), .036, .052, .024, .006, 'metal', .002)); hi.append(patch(shifted(on(M), 0, .004, .023), .022, .022, .0035, .002, 'buckle', .0015, rim=-.003)); hi += [bolt_head(M @ Matrix.Translation((x, .0238, -.019)), .0024) for x in (-.012, .012)]
    lead = [V((-.090, .170, 1.362)), V((-.094, .150, 1.398)), V((-.104, .098, 1.446)), V((-.108, .045, 1.484)), V((-.100, .010, 1.545)), V((-.103, .002, 1.592))]
    def hose(k, n, r):
        P, N = spline(lead, [V((0, 0, 1))] * len(lead), k); RR = []
        for i, p in enumerate(P): t = (P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]).normalized(); u = t.cross(V((.3, .2, 1))).normalized(); w = u.cross(t); q0 = r * (1 + (.28 * math.sin(i * 1.9) if k > 4 else 0)); RR.append([p + (u * math.cos(q) + w * math.sin(q)) * q0 for q in (2 * math.pi * j / n for j in range(n))])
        return loft(RR, 'sole')
    lo.append(hose(2, 4, .0040)); hi.append(hose(26, 12, .0038))
    add('kit', lo, hi, lambda p: blend(w_vest(p), {'neck': .6, 'head': .4}, st(1.47, 1.60, p.z)))
    # hydration carrier on the back
    M = frame(0, -.158, 1.215, (0, -1, 0)); g = on(M); tp = lambda x, z, o: g(x * mixf(1, .84, st(.4, 1, z / .27 + .5)), z, o); lo, hi = [patch(tp, .165, .270, .044, .020, 'gear', 0, (1, 2), .010)], [patch(tp, .165, .270, .044, .020, 'gear', .0034, puff=.010, rough=.0022, seed=31, grain=15)]; hi.append(rim_stitch(tp, .165, .270, .0445, .017)); hi += molle(shifted(tp, 0, -.030), .140, .170, .046, 4, .009)
    for z in (-.075, .060): s = shifted(lambda x, y, o: tp(x, y, o + .009 * max(0, 1 - (2 * x / .165) ** 2) * (1 - (2 * z / .27) ** 2)), 0, z, .0445); lo.append(patch(s, .146, .022, .0050, .0015, 'gear2', 0, (3, 0), rim=-.006, arc=1)); hi.append(patch(s, .148, .022, .0036, .001, 'web', .002, rim=-.004)); hi.append(patch(shifted(s, .030, 0, .002), .034, .027, .0055, .002, 'buckle', .0018, rim=-.003))
    add('hydro', lo, hi, w_vest)

# ---------- belt, holster, knee pads ----------
def belt():
    n = lambda k: [-math.pi + 2 * math.pi * i / k for i in range(k)]; lo, hi = [], []
    def ring(k, prof, mat): return loft([[on_torso(1.02, a, .013 + o, 2.4) + V((0, 0, z)) for a in n(k)] for z, o in prof], mat, cap=False)
    lo.append(ring(24, [(-.026, -.008), (-.024, .009), (.022, .009), (.022, -.012)], 'strap')); hi.append(ring(260, [(-.026, -.008), (-.0255, .005), (-.023, .008), (-.013, .0082), (-.012, .0072), (-.011, .0082), (.009, .0082), (.010, .0072), (.011, .0082), (.021, .008), (.0235, .005), (.022, -.012)], 'strap'))
    for z in (-.021, .019): hi.append(stitches([(on_torso(1.02, a / 40, .0215, 2.4) + V((0, 0, z)), V((math.sin(a / 40), math.cos(a / 40), 0))) for a in range(-126, 127)]))
    g = lambda x, z, o: on_torso(1.02 + z, x / .15, .021 + o, 2.4); lo.append(patch(g, .062, .044, .0095, .003, 'metal', 0, (1, 0), rim=-.003, arc=1)); hi += [patch(shifted(g, s * .0195), .021, .044, .0085, .003, 'metal', .0018, rim=-.003) for s in (-1, 1)] + [patch(g, .024, .034, .0098, .003, 'metal', .0018, rim=-.003)] + [patch(shifted(g, s * .0195, 0, .0084), .004, .030, .0016, .0006, 'dark', .0016, rim=-.001) for s in (-1, 1)]
    charts(lo[0], lambda c, m: (lambda u: lambda p: (u(p) + (1.3 if abs(m.z) > .6 else 0), math.hypot(p.x, p.y) if abs(m.z) > .6 else p.z))(wrap(lambda p: math.atan2(p.x, p.y), .175, 0, c))); add('belt', lo, hi, one('hips'))
    lo, hi = [], []
    for a, W, H, D, y, fl, mat, sd in ((-1.92, .094, .104, .050, .995, .042, 'gear', 1), (2.58, .118, .090, .055, .990, .038, 'gear2', 2), (-1.02, .056, .092, .032, .988, .030, 'gear2', 3), (-2.72, .090, .130, .036, .968, .0, 'gear', 4), (1.0, .050, .080, .030, .990, .028, 'gear', 5)):
        l, h = pouch(seat(1.02, a, .022) @ Matrix.Translation((0, 0, y - 1.02)), W, H, D, mat, .011, 1 if fl else 2, fl, .006, 1, 40 + sd); lo += l; hi += h
    M = seat(1.02, -1.92, .077) @ Matrix.Translation((0, 0, -.036)); lo.append(patch(on(M), .030, .030, .0035, .001, 'mark2', 0, rim=-.004, arc=1)); hi.append(patch(on(M), .030, .030, .0035, .001, 'mark2', .0018, rim=-.004)); hi += [patch(shifted(on(M), 0, 0, .0034), a, b, .0012, .0005, 'light', .0016, rim=-.001) for a, b in ((.020, .0065), (.0065, .020))]
    add('beltkit', lo, hi, one('hips'))
    # pistol in a moulded holster on the right thigh
    lo, hi = [], []; M = frame(.196, -.012, .872, (1, .02, .03), 0, -4); g = on(M); tp = lambda x, z, o: g(x * mixf(.80, 1.08, z / .15 + .5), z, o)
    lo.append(patch(tp, .066, .150, .030, .008, 'pad', 0, (0, 1), .003, rim=-.016)); hi.append(patch(tp, .066, .150, .030, .008, 'pad', .0024, puff=.003, rim=-.016)); hi += [patch(shifted(tp, 0, z, .029), .040, .006, .0030, .0015, 'pad', .0018, rim=-.003) for z in (-.045, -.030, -.015)] + [bolt_head(M @ Matrix.Translation((x, .0305, z)), .0034) for x, z in ((-.022, .050), (.022, .050), (-.016, -.058), (.016, -.058))]
    sl = on(M @ Matrix.Translation((.004, .004, .086))); lo.append(patch(sl, .060, .034, .021, .004, 'metal', 0, arc=1)); hi.append(patch(sl, .060, .034, .021, .004, 'metal', .002)); hi += [patch(shifted(sl, x, 0, .0205), .0022, .026, .0014, .0005, 'dark', .0016, rim=-.001) for x in (-.024, -.020, -.016, -.012)]
    gp = on(M @ Matrix.Translation((-.026, .003, .106)) @ Matrix.Rotation(math.radians(18), 4, 'Y')); lo.append(patch(gp, .032, .080, .022, .007, 'metal', 0, arc=1)); hi.append(patch(gp, .032, .080, .022, .007, 'metal', .0018, rough=.0008, grain=500))
    dr = on(frame(.187, -.012, .985, (1, 0, .05))); lo.append(patch(dr, .048, .070, .014, .003, 'gear2', 0, rim=-.012, arc=1)); hi.append(patch(dr, .048, .070, .014, .003, 'gear2', .0022, rim=-.012)); hi.append(rim_stitch(dr, .048, .070, .0145, .005))
    add('holster', lo, hi, w_holster)
    lo, hi = [], []
    def round_leg(s, z, a, off): return LEG(s, a, z, off + .002)
    P = [round_leg(1, .826 + .004 * math.sin(a), a, 0) for a in [i / 16 * 2 * math.pi for i in range(17)]]; N = [V((math.sin(a), math.cos(a), 0)) for a in [i / 16 * 2 * math.pi for i in range(17)]]; lo.append(ribbon_loop([OVERLEG(1, i / 12 * 2 * math.pi, .826) for i in range(13)], [V((math.sin(i / 12 * 2 * math.pi), math.cos(i / 12 * 2 * math.pi), 0)) for i in range(13)], .036, .004, 'strap', 1)); hi.append(ribbon_loop(P, N, .036, .004, 'strap', 8)); hi.append(edge_stitch(P, N, .034, .0044)); add('legstrap', lo, hi, one('thighR'))
    for s in (-1, 1):
        lo, hi = [], []; k = lambda x, z, o, s=s: LEG(s, x / .080, .503 + z, o - .003 - .10 * max(0, abs(z) - .05), SOFTLEG)
        lo.append(patch(k, .172, .158, .0165, .009, 'gear2', 0, (3, 1), .004, arc=1)); hi.append(patch(k, .172, .158, .0165, .009, 'gear2', .003, puff=.004, rough=.001)); hi.append(rim_stitch(k, .172, .158, .017, .008))
        c = shifted(k, 0, 0, .0175); lo.append(patch(c, .118, .112, .0155, .012, 'pad', 0, (2, 1), .007, arc=1)); hi.append(patch(c, .118, .112, .0135, .012, 'pad', .0022, puff=.007)); hi += [patch(shifted(c, 0, z, .0125 + .006 * (1 - (z / .056) ** 2)), .070 - abs(z) * .5, .0085, .0030, .0014, 'pad', .0018, rim=-.004) for z in (-.030, -.015, 0, .015, .030)] + [bolt_head(seat_dir(c(x, z, .0125), (c(x, z, .02) - c(x, z, .01)).normalized()), .0040) for x in (-.047, .047) for z in (-.040, .040)]
        for z in (.462, .548):
            ang = [mixf(1.0, 2 * math.pi - 1.0, i / 10) for i in range(11)]; P = [LEG(s, a * s, z, .002) for a in ang]; N = [V((math.sin(a), math.cos(a), 0)) for a in ang]; al = [mixf(1.0, 2 * math.pi - 1.0, i / 8) for i in range(9)]; lo.append(ribbon_loop([OVERLEG(s, a * s, z) for a in al], [V((math.sin(a), math.cos(a), 0)) for a in al], .024, .004, 'strap', 1)); hi.append(ribbon(P, N, .024, .004, 'strap', 6)); hi.append(edge_stitch(P, N, .023, .0044))
        add('knee' + 'LR'[s > 0], lo, hi, w_knee)
def ribbon_loop(P, N, w, th, mat, k): p, n = spline(P, N, k) if k > 1 else (P, N); return ribbon(p, n, w, th, mat, 1)

# ---------- boots ----------
def boots():
    for s in (-1, 1):
        S = 'LR'[s > 0]; m = lambda x, y, z: V((s * x, -z, y))
        P = [cone(m(.113, .285, .020), .044, m(.114, .215, .021), .052), cone(m(.114, .215, .021), .052, m(.114, .160, .024), .047), cone(m(.114, .160, .024), .047, m(.115, .085, .034), .041), cone(m(.115, .085, .038), .041, m(.115, .058, .050), .039), cone(m(.115, .082, .010), .042, m(.119, .060, -.095), .038), ball(m(.119, .052, -.125), .046, .064, .036), ball(m(.117, .048, -.162), .038, .036, .031), cone(m(.114, .145, .008), .041, m(.117, .078, -.062), .037), cone(m(.1155, .046, .050), .036, m(.118, .046, -.10), .040)]
        up = remesh(join(P), .0036, 9)
        for v in up.data.vertices: v.co.z = max(.020, v.co.z)
        bm = bmesh.new(); bm.from_mesh(up.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > .290], context='VERTS'); bm.to_mesh(up.data); bm.free(); setmat(up, 'boot')
        pts = [v.co for v in up.data.vertices if .046 < v.co.z < .058]; cx, cy = s * .1165, .05; edge = {}
        for q in pts: k = round(math.atan2(q.y - cy, q.x - cx) / (2 * math.pi) * 72) % 72; edge[k] = max(edge.get(k, 0), math.hypot(q.x - cx, q.y - cy))
        for v in up.data.vertices:
            q = v.co
            if q.z < .050:
                k = math.atan2(q.y - cy, q.x - cx) / (2 * math.pi) * 72 % 72; i = int(k); e = mixf(edge.get(i, 0), edge.get((i + 1) % 72, 0), k - i); d = math.hypot(q.x - cx, q.y - cy)
                if d > e * .72 and e: f = mixf(d, e * .985, st(.052, .040, q.z) if False else 1 - st(.036, .050, q.z)); v.co = V((cx + (q.x - cx) / d * f, cy + (q.y - cy) / d * f, q.z))
        lo = lighten(smoothed(up, 3), 365, temp=True)
        # suede toe and heel counters are raised panels
        tree = BVHTree.FromObject(up, bpy.context.evaluated_depsgraph_get()); fx = []
        for v in up.data.vertices:
            p = v.co; toe = st(.128, .131, p.y + (p.z - .03) * .5) ; heel = st(.034, .037, -p.y - (p.z - .06) * .25) * (1 - st(.128, .131, p.z)); q = max(toe, heel); v.co = p + v.normal * (.0016 * q + .0006 * noise.fractal(p * 70, .8, 2.1, 3))
        smooth_shade(up); smooth_shade(lo)
        def hit(z, a, o): c = m(.1145, z, .018); d = V((s * math.sin(a), math.cos(a), 0)); h = tree.ray_cast(c + d * .25, -d); q = h[0] if h[0] else c + d * .05; return q + d * o
        # tongue, eyelets, laces crossing, padded collar, pull tab
        for i in range(8):
            z = .108 + i * .0205; w = .42 - .012 * i
            for q in (-1, 1): fx.append(bolt_head(seat_dir(hit(z, q * (w + .16), .0012), (hit(z, q * (w + .16), .01) - hit(z, q * (w + .16), 0)).normalized()), .0036))
            if i < 7:
                for q in (-1, 1): pts = [hit(mixf(z, z + .0205, t), mixf(q * (w + .13), -q * (w + .12), t), .0040 + .0018 * math.sin(t * math.pi) + (.0012 if q > 0 else 0)) for t in (0, .2, .4, .6, .8, 1)]; fx.append(cord(pts, .0021, 'lace'))
        for a0 in (-.72, .72): fx.append(stitches([(hit(.09 + i * .006, a0, .0010), V((s * math.sin(a0), math.cos(a0), 0))) for i in range(30)]))
        from mathutils.geometry import convex_hull_2d
        q = [V((v.co.x, v.co.y)) for v in up.data.vertices if v.co.z < .034]; H = [q[i] for i in convex_hull_2d(q)]
        area = sum(H[i - 1].x * H[i].y - H[i].x * H[i - 1].y for i in range(len(H))); H = H if area > 0 else H[::-1]
        L = [0]
        for i in range(len(H)): L.append(L[-1] + (H[(i + 1) % len(H)] - H[i]).length)
        def at(d): i = max(j for j in range(len(H)) if L[j] <= d + 1e-9); t = (d - L[i]) / max(1e-9, L[i + 1] - L[i]); return H[i].lerp(H[(i + 1) % len(H)], min(1, t))
        def outline(n):
            P = [at(L[-1] * i / n) for i in range(n)]; c = sum(P, V((0, 0))) / n
            for _ in range(max(0, n // 14)): P = [(P[i - 1] + P[i] * 2 + P[(i + 1) % n]) / 4 for i in range(n)]
            return P, c
        def sole(fine):
            q, c = outline(120 if fine else 16); R = []; G0 = .0025
            for z, k in (((0, -.002), (.003, G0), (.011, G0 + .001), (.0125, .0015), (.014, G0), (.022, G0), (.0232, .002), (.0245, G0 - .0005), (.029, G0 - .001), (.032, -.004)) if fine else ((0, -.001), (.004, G0), (.027, G0), (.032, -.004))): R.append([V((p.x + (p - c).normalized().x * k, p.y + (p - c).normalized().y * k, z + .008 * st(.10, .20, p.y) * (1 - z / .06))) for p in q])
            if fine:   # lugs round the edge
                for j in (1, 2):
                    for i, v in enumerate(R[j]):
                        if i % 6 < 2: d = (V((v.x, v.y)) - c).normalized() * .0022; v.x -= d.x; v.y -= d.y
            return loft(R, 'sole')
        so, sh = sole(False), sole(True)
        add('boot' + S, [charts(lo, lambda c, n: (lambda u: lambda p: (u(p), p.z + p.y * .6))(wrap(lambda p: math.atan2(p.x - s * .115, p.y + .02), .055, math.pi * 0, c)) if c.z > .11 else (lambda p, n=n: (p.x * (1 if n.z > .55 else 0) + (p.z * (1 if n.x > 0 else -1) if n.z <= .55 else 0) + (.2 if n.z > .55 else .4 if n.x > 0 else .6), p.y))), so], [up, sh] + fx, w_boot)
def smooth_shade(o): o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); return o
def cord(pts, r, mat, n=8, k=4):
    P, _ = spline(pts, [V((0, 0, 1))] * len(pts), k); R = []
    for i, p in enumerate(P): t = (P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]).normalized(); u = t.cross(V((.1, .2, 1))).normalized(); w = u.cross(t); R.append([p + (u * math.cos(q) + w * math.sin(q)) * r for q in (2 * math.pi * j / n for j in range(n))])
    return smooth_shade(loft(R, mat))

# ---------- hands, closed round the gun ----------
def basis(d, side): x = d.normalized(); y = (side - x * side.dot(x)).normalized(); return Matrix((x, y, x.cross(y))).transposed()
def hands():
    # everything here is in the game's axes and turned at the end, exactly as rig.js places the grip
    g2b = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()
    AFg = V((.28, -.62, -.73)).normalized()
    GR = {'R': (V((.014, .004, .098)), V((.06, -.06, -1)), V((-1, 0, 0)), V((-1, 0, .2)), WR), 'L': (V((-.052, -.048, .072)), V((.62, .12, -.76)), V((.15, 1, .1)), V((1, 0, .2)), mir(WR))}
    F = {'R': dict(palm=[((.014, .004, .100), .027, (.019, .010, .070), .029), ((.019, .016, .072), .024, (.028, .028, .008), .0165), ((.019, -.004, .072), .024, (.029, .008, .006), .0160), ((.017, -.016, .070), .022, (.029, -.012, .006), .0155), ((.016, -.022, .068), .020, (.028, -.029, .008), .0140)],
                   fing=[([(.029, .030, .002), (.034, .034, -.030), (.027, .034, -.056), (.011, .031, -.068)], .0118, .0088), ([(.029, .010, .000), (.034, .009, -.028), (.015, .006, -.044), (-.012, .004, -.039), (-.023, .004, -.018)], .0120, .0088), ([(.029, -.010, .000), (.033, -.012, -.024), (.015, -.014, -.039), (-.011, -.016, -.034), (-.022, -.016, -.014)], .0115, .0086), ([(.028, -.029, .002), (.031, -.032, -.018), (.014, -.034, -.032), (-.009, -.036, -.028), (-.020, -.036, -.011)], .0105, .0078), ([(.012, .026, .066), (-.008, .040, .040), (-.024, .039, .012), (-.027, .035, -.018)], .0160, .0100)], knuck=(.046, .010, .006), kdir=(1, 0, -.15)),
         'L': dict(palm=[((-.058, -.052, .080), .026, (-.040, -.042, .054), .024), ((-.042, -.040, .054), .021, (-.014, -.022, -.032), .0150), ((-.038, -.040, .056), .021, (.004, -.021, -.018), .0150), ((-.032, -.040, .058), .020, (.020, -.021, -.004), .0145), ((-.028, -.040, .060), .019, (.036, -.020, .010), .0130)], fing=[], knuck=(.008, -.036, -.014), kdir=(.10, -1, -.05))}
    for k, r in ((-.033, .0112), (-.011, .0114), (.011, .0108), (.032, .0098)):
        x = .012 + .76 * k; z = -.012 + .62 * k; reach = .041 + max(0, x - .022) * .6; F['L']['fing'].append(([(x, -.016, z), (mixf(x, reach, .55), -.011, z - .013), (reach, .010, z - .024), (reach - .002, .034, z - .028)], r * 1.04, r * .80))
    F['L']['fing'].append(([(-.034, -.034, .034), (-.043, -.012, -.000), (-.040, .006, -.030), (-.034, .015, -.054)], .0160, .0098))
    # the left hand as a fist, for running with a gun in the right: made as a right hand, then turned over
    GR['F'] = GR['R']; F['F'] = dict(F['R'], fing=[([(.029, y, .002), (.034, y * 1.04, -.027), (.013, y * .98, -.041), (-.009, y * .94, -.030), (-.006, y * .92, -.008)], r, r * .76) for y, r in ((.030, .0118), (.010, .0120), (-.010, .0115), (-.029, .0105))] + [([(.012, .026, .066), (-.008, .044, .044), (-.024, .038, .012), (-.026, .016, -.012)], .0160, .0104)])
    for S in 'RLF':
        wrist, d, palm, bp, W = GR[S]; f = AFg if S in 'RF' else V((-AFg.x, AFg.y, AFg.z)); Q = basis(f, bp) @ basis(d, palm).inverted(); T = Matrix.Translation(W) @ g2b @ Q.to_4x4() @ Matrix.Translation(-wrist)
        P = [cone(V(a), ra, V(b), rb) for a, ra, b, rb in F[S]['palm']]; tips = []
        for pts, r0, r1 in F[S]['fing']:
            n = len(pts) - 1
            for i in range(n): P.append(cone(V(pts[i]), mixf(r0, r1, i / n) * (1.05 if i else 1), V(pts[i + 1]), mixf(r0, r1, (i + 1) / n) * (1.05 if i + 1 < n else 1)))
        h = remesh(join(P), .0021, 5, .5); setmat(h, 'glove')
        lo = lighten(smoothed(h, 2), 530, temp=True); soft(h, .0007, 140, 3)
        # creases where fingers bend, padded knuckles, sewn panels
        for pts, r0, r1 in F[S]['fing']:
            for q in pts[1:-1]:
                q = V(q)
                for v in h.data.vertices:
                    dd = (v.co - q).length
                    if dd < r0 * 1.7: v.co -= v.normal * .0007 * (.5 + .5 * math.sin(dd * 2600)) * (1 - dd / (r0 * 1.7))
        fx = []; kd = V(F[S]['kdir']).normalized()
        tree = BVHTree.FromObject(h, bpy.context.evaluated_depsgraph_get())
        for pts, r0, r1 in F[S]['fing'][:4]:
            c = V(pts[0]); q = tree.ray_cast(c + kd * .05, -kd)
            if q[0]: b = ball(q[0] - kd * .0085, .0125); setmat(b, 'pad'); fx.append(b)
            m2 = (V(pts[0]) + V(pts[1])) / 2; q = tree.ray_cast(m2 + kd * .05, -kd)
            if q[0]: b = ball(q[0] - kd * .0070, .0095); setmat(b, 'pad'); fx.append(b)
        lk = [lighten(copy(b), 18, temp=True) for b in fx[::2]]
        if S == 'F': T = Matrix.Scale(-1, 4, (1, 0, 0)) @ T
        for o in [h, lo] + fx + lk:
            o.data.transform(T); smooth_shade(o)
            if S == 'F': o.data.flip_normals()
        smart(lo); [smart(o) for o in lk]
        if S == 'F': add('fistL', [lo] + lk, [h] + fx, one('handL')); continue
        add('hand' + S, [lo] + lk, [h] + fx, one('hand' + S))
        # cuff
        s = 1 if S == 'R' else -1; A = V((ARM_F.x * s, ARM_F.y, ARM_F.z)); sd = A.cross(V((0, 0, 1))).normalized(); u = sd.cross(A)
        def cuff(n, prof, mat, fold=0): 
            R = []
            for dd, r in prof: R.append([W + A * dd + (sd * math.cos(t) + u * math.sin(t)) * (r + fold * noise.noise(V((math.cos(t) * 2, math.sin(t) * 2, dd * 90)))) for t in (2 * math.pi * i / n * s for i in range(n))])
            return smooth_shade(loft(R, mat, cap=False))
        base = [(-.070, .040), (-.066, .0505), (-.052, .0520), (-.030, .0475), (.000, .0365), (.020, .0320)]; fineprof = [(-.070, .040), (-.068, .049), (-.066, .0510), (-.062, .0500), (-.052, .0520)] + [(-.050 + i * .0025, mixf(.0520, .0330, (i / 28) ** .9)) for i in range(1, 29)]
        c0 = cuff(12, base, 'glove'); c1 = cuff(110, fineprof, 'glove', .0018); s0 = cuff(12, [(-.040, .044), (-.038, .0525), (-.018, .0465), (-.016, .036)], 'strap'); s1 = cuff(110, [(-.040, .044), (-.039, .0520), (-.037, .0530), (-.019, .0470), (-.017, .0460), (-.016, .036)], 'strap', .0006)
        for o in (c0, s0): charts(o, lambda c, n: (lambda uu: lambda p: (uu(p), (p - W).dot(A)))(wrap(lambda p: math.atan2((p - W).dot(u), (p - W).dot(sd)), .042, 0, c)))
        add('cuff' + S, [c0, s0], [c1, s1], w_cuff)
def smart(o):
    """Automatic layout for lumpy things."""
    me = o.data
    for n in ('bake', 'metric'):
        if not me.uv_layers.get(n): me.uv_layers.new(name=n)
    me.uv_layers.active = me.uv_layers['bake']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.002, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    A = sum(p.area for p in me.polygons); uv = me.uv_layers['bake'].data; B = sum(abs((uv[p.loop_indices[1]].uv - uv[p.loop_indices[0]].uv).cross(uv[p.loop_indices[2]].uv - uv[p.loop_indices[0]].uv)) / 2 for p in me.polygons) or 1; k = math.sqrt(A / B)
    m = me.uv_layers['metric'].data
    for i in range(len(uv)): uv[i].uv = uv[i].uv * k; m[i].uv = uv[i].uv
    return o

LOOKS = {'cloth': (0x7d8894, .9, 0), 'gear': (0x5a6d80, .86, 0), 'gear2': (0x465768, .86, 0), 'helmet': (0x6b8196, .7, 0), 'glove': (0x3a4550, .85, 0), 'boot': (0x6b5a48, .8, 0), 'sole': (0x24282c, .8, 0), 'pad': (0x3a444e, .55, 0), 'mask': (0x4d606e, .95, 0), 'skin': (0xad8b78, .6, 0), 'mark': (0x17c3b2, .8, 0), 'mark2': (0x0f8f88, .8, 0), 'metal': (0x33383e, .45, .3), 'lens': (0x16242c, .1, 0), 'strap': (0x3a4855, .86, 0), 'mag': (0x2e343a, .55, 0),
         'stitch': (0x8a98a6, .9, 0), 'web': (0x66798c, .9, 0), 'webdark': (0x394754, .9, 0), 'buckle': (0x22272c, .5, 0), 'dark': (0x111315, .8, 0), 'light': (0xc8d0d4, .8, 0), 'lace': (0x7d6c58, .9, 0), 'seam': (0x39434c, .9, 0),
         'parka': (0x3a6a9c, .85, 0), 'hat': (0x2f5f94, .9, 0), 'fur': (0xf0f3f6, .95, 0), 'knit': (0x2a5f96, .95, 0), 'knit2': (0xeef2f5, .95, 0), 'bauble1': (0xd9a441, .2, .5), 'bauble2': (0xc22a22, .2, .3), 'bauble3': (0x2f8a4a, .2, .3), 'cane1': (0xc8242a, .3, 0), 'cane2': (0xf2f0ec, .3, 0)}

BUILT = os.path.join(HERE, 'out', 'soldier-built.blend'); LAID = os.path.join(HERE, 'out', 'soldier-laid.blend')
MAKES = {'trousers': 'trousers cargoL cargoR kneeL kneeR legstrap holster belt beltkit', 'shirt': 'shirt bandL bandR', 'collar': 'collar', 'helmet': 'helmet chinstrap', 'vest': 'vestfront vestback sides straps', 'pouches': 'mags kit hydro', 'boots': 'bootL bootR', 'hands': 'handL handR fistL cuffL cuffR',
         'bobble_hat': 'bobble', 'santa_hats': 'santa santahelmet', 'trapper': 'trapper', 'scarf': 'scarf', 'parka': 'parka furhem furcuffs furhood hood furfront', 'bandoliers': 'baubles canes'}
def store(path):
    for n, lo, hi in PIECES: lo.name = 'lo|' + n; join(hi, 'hi|' + n).name = 'hi|' + n
    bpy.ops.wm.save_as_mainfile(filepath=path + '.new', compress=False, check_existing=False); os.replace(path + '.new', path); log('stored', os.path.basename(path))
def fetch(path, leave=()):
    """Pieces from an earlier run, except those named in leave."""
    with bpy.data.libraries.load(path) as (src, dst): dst.objects = [n for n in src.objects if '|' in n and n.split('|')[1] not in leave]; order = src.objects[:]
    got = {o.name: o for o in dst.objects}
    for o in dst.objects: bpy.context.collection.objects.link(o)
    names = sorted({n.split('|')[1] for n in got}); PIECES.extend((n, got['lo|' + n], [got['hi|' + n]]) for n in names)
def build(only=None):
    """only: names of functions to run again; the rest comes from the last build."""
    import soldier_xmas as X
    if only: fetch(BUILT, {p for f in only for p in MAKES[f].split()})
    for k, v in LOOKS.items(): look(k, *v)
    run = lambda *f: [(getattr(X, n, None) if n in ('bobble_hat', 'santa_hats', 'trapper', 'scarf', 'parka', 'bandoliers') else globals()[n])() for n in f if not only or n in only]
    run('trousers'); (belt() if not only or 'trousers' in only else None); run('shirt', 'collar', 'helmet', 'vest', 'pouches', 'boots', 'hands', 'bobble_hat', 'santa_hats', 'trapper', 'scarf', 'parka', 'bandoliers'); PIECES.sort(key=lambda p: p[0])
    log('light model', sum(tris(lo) for _, lo, _ in PIECES), 'fine model', sum(tris(h) for _, _, hh in PIECES for h in hh))

# ---------- baking: the fine model's shape, shadows and details onto one picture for the light model ----------
SHARE = {'helmet': 1.0, 'chinstrap': 1.1, 'collar': 1.0, 'vestfront': 1.15, 'mags': 1.1, 'kit': 1.0, 'handR': 1.3, 'handL': 1.3, 'fistL': 1.0, 'cuffR': 1.0, 'cuffL': 1.0, 'trousers': .85, 'shirt': .95, 'hydro': .85, 'legstrap': .8, 'holster': .9, 'beltkit': .95, 'parka': .95, 'hood': .8, 'furhem': .50, 'furcuffs': .55, 'furhood': .60, 'furfront': .55, 'scarf': 1.0, 'bobble': 1.1, 'santa': .85, 'santahelmet': .75, 'trapper': .9, 'baubles': .6, 'canes': .7}      # how much picture each piece gets per metre
CAGE = {'trousers': (.022, .05), 'shirt': (.014, .032), 'bandL': (.012, .03), 'bandR': (.012, .03), 'cargoL': (.016, .034), 'cargoR': (.016, .034), 'beltkit': (.010, .024), 'kneeL': (.012, .026), 'kneeR': (.012, .026), 'legstrap': (.006, .024), 'handL': (.004, .010), 'handR': (.004, .010), 'fistL': (.004, .010), 'bootL': (.012, .024), 'bootR': (.012, .024),
        'parka': (.016, .036), 'hood': (.010, .024), 'furhem': (.010, .024), 'furcuffs': (.009, .020), 'furhood': (.012, .026), 'furfront': (.010, .022), 'scarf': (.007, .016), 'bobble': (.009, .020), 'santa': (.010, .024), 'santahelmet': (.010, .024), 'trapper': (.008, .018), 'baubles': (.004, .010), 'canes': (.003, .008)}
TOGETHER = [set('trousers cargoL cargoR kneeL kneeR legstrap holster belt beltkit bootL bootR'.split()), set('handL cuffL handR cuffR'.split()), set('vestfront vestback sides straps mags kit hydro'.split()), set('helmet chinstrap santahelmet'.split()), set('parka hood furhem furcuffs furhood'.split())]
def together(a, b): return a == b or any(a in g and b in g for g in TOGETHER)      # only pieces that are always worn together shade each other
LITE = {'chinstrap': .5, 'canes': .25, 'baubles': .35, 'furhem': .45, 'furhood': .4, 'furcuffs': .4, 'furfront': .45, 'bobble': .42, 'santa': .36, 'santahelmet': .36, 'trapper': .32, 'handL': .16, 'handR': .16, 'fistL': .10, 'kneeL': .3, 'kneeR': .3, 'bootL': .24, 'bootR': .24, 'beltkit': .20, 'mags': .22, 'kit': .22, 'parka': .27, 'shirt': .28, 'trousers': .30, 'scarf': .32, 'collar': .3, 'helmet': .24}

def layout():
    los = [lo for _, lo, _ in PIECES]
    for n, lo, _ in PIECES:
        me = lo.data; me.uv_layers.active = me.uv_layers['bake']; me.uv_layers['bake'].active_render = True; k = SHARE.get(n, 1)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        for l in me.uv_layers['bake'].data: l.uv = l.uv * k
        m = lo.modifiers.new('t', 'TRIANGULATE'); m2 = lo.modifiers.new('n', 'WEIGHTED_NORMAL'); m2.weight = 50; m2.keep_sharp = True; apply(lo)
    bpy.ops.object.select_all(action='DESELECT')
    for o in los: o.select_set(True)
    bpy.context.view_layer.objects.active = los[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=.0024, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT'); used = 0; metres = 0
    for o in los:
        uv = o.data.uv_layers['bake'].data
        for p in o.data.polygons: a, b, c = (uv[l].uv for l in p.loop_indices); used += abs((b - a).cross(c - a)) / 2; metres += p.area
    log('texture layout uses %d%%, %.2f m2 of surface, about %.2f mm per dot at 3072' % (used * 100, metres, math.sqrt(metres / used) / 3072 * 1000))

def overlaps(size=1024):
    """Share of the used texture that is claimed twice, per piece."""
    owner = np.full((size, size), -1, np.int32); hit = {}; empty = {}
    k = 0
    for n, lo, _ in PIECES:
        uv = lo.data.uv_layers['bake'].data; bad = tot = 0
        for p in lo.data.polygons:
            a, b, c = (uv[l].uv * size for l in p.loop_indices); x0, x1 = int(max(0, min(a.x, b.x, c.x))), int(min(size - 1, max(a.x, b.x, c.x))) + 1; y0, y1 = int(max(0, min(a.y, b.y, c.y))), int(min(size - 1, max(a.y, b.y, c.y))) + 1
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); d = (b - a).cross(c - a)
            if abs(d) < 1e-3: empty[n] = empty.get(n, 0) + p.area; continue
            u = ((X - a.x) * (c.y - a.y) - (Y - a.y) * (c.x - a.x)) / d; v = ((b.x - a.x) * (Y - a.y) - (b.y - a.y) * (X - a.x)) / d; m = (u > .02) & (v > .02) & (u + v < .98); R = owner[y0:y1, x0:x1]; bad += int((m & (R >= 0)).sum()); tot += int(m.sum()); R[m] = k
            k += 1
        if bad > tot * .01: hit[n] = '%d%%' % (100 * bad / max(1, tot))
    log('texture used twice:', hit or 'nowhere', '  parts without texture:', {k: '%.1f cm2' % (v * 1e4) for k, v in empty.items() if v > 2e-5} or 'none')

def shades():
    """Average of the baked picture per piece and surface: a dark one means its fine model faces the wrong way."""
    i = bpy.data.images.load(os.path.join(HERE, 'out', 'soldier-orm.png')); w, h = i.size; a = np.zeros(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)
    for n, lo, _ in PIECES:
        uv = lo.data.uv_layers['bake'].data; S = {}
        for p in lo.data.polygons: u = sum((uv[l].uv for l in p.loop_indices), Vector((0, 0))) / len(p.loop_indices); c = a[min(h - 1, int(u.y * h)), min(w - 1, int(u.x * w))]; S.setdefault(lo.data.materials[p.material_index].name, []).append((p.area, *c[:3]))
        for m, L in S.items(): t = sum(l[0] for l in L); v = [sum(l[0] * l[k] for l in L) / t for k in (1, 2, 3)]; print('[s] %-10s %-7s shade %.2f tone %.2f ridge %.2f%s' % (n, m, *v, '   <-- dark' if v[0] < .42 else ''))

KNITTED = {'shirt'}      # this piece is a sweater although its surface is called cloth
def bake_soldier(size, kind, only=None):
    """kind: color, orm (open sky, roughness, whose colour) or normal; the materials are in soldier_paint.py."""
    import soldier_paint as W
    img = image(kind, size, True, {'color': (.5, .5, .5, 1), 'orm': (1, .85, 0, 1)}.get(kind, (.5, .5, 1, 1))) if kind != 'color' else image(kind, size, False, (.735, .735, .735, 1)); s = cycles(int(OPT.get('spp', 10 if kind != 'normal' else 6))); b = s.render.bake
    b.use_selected_to_active = True; b.use_cage = False; b.margin = max(4, size // 512); b.margin_type = 'EXTEND'; b.use_clear = False; b.normal_space = 'TANGENT'
    hs = []; made = {}
    for n, lo, hi in PIECES:
        h = join(hi, n + '_fine') if len(hi) > 1 else hi[0]; hs.append((n, lo, h)); lo.hide_render = True
        for i, m in enumerate(h.data.materials):
            k = m.name.split('.')[0]; k = 'sweater' if n in KNITTED and k == 'cloth' else k; made[k] = made.get(k) or W.make(k, kind); h.data.materials[i] = made[k]
    log(kind, len(made), 'materials')
    t = bpy.data.materials.new('target'); t.use_nodes = True; tex = t.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = img; t.node_tree.nodes.active = tex
    for n, lo, h in hs:
        if only and n not in only: continue
        slots = list(lo.data.materials); lo.hide_render = False
        for i in range(len(slots)): lo.data.materials[i] = t
        for m, _, q in hs: q.hide_render = q is not h if kind == 'normal' else not together(m, n)
        bpy.ops.object.select_all(action='DESELECT'); h.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
        e, d = CAGE.get(n, (.007, .018)); bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False, margin=b.margin, use_selected_to_active=True, cage_extrusion=e, max_ray_distance=d)
        for i, m in enumerate(slots): lo.data.materials[i] = m
        lo.hide_render = True; log(kind, n)
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); save_image(img, os.path.join(HERE, 'out', f'soldier-{kind}.png')); log('baked', kind)

def export_soldier(path):
    J = {'hips': (0, .97, 0), 'spine': (0, 1.09, .005), 'chest': (0, 1.24, .01), 'neck': (0, 1.475, .015), 'head': (0, 1.555, .005)}; par = {'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck'}; pos = {k: G(*v) for k, v in J.items()}
    for S, m in (('R', lambda p: p), ('L', mir)):
        for b, p, q in (('clav', G(.03, 1.43, 0), 'chest'), ('arm', SH, 'clav'), ('fore', EL, 'arm'), ('twist', EL + ARM_F * .12, 'fore'), ('hand', WR, 'fore'), ('thigh', HIP, 'hips'), ('shin', KN, 'thigh'), ('foot', AN, 'shin'), ('toe', G(.118, .03, -.108), 'foot')): pos[b + S] = m(p); par[b + S] = q if q in ('chest', 'hips') else q + S
    a = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', a); bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for b in BONES: e = a.edit_bones.new(b); e.head = pos[b]; e.tail = pos[b] + V((0, 0, .05))
    for b, q in par.items(): a.edit_bones[b].parent = a.edit_bones[q]
    bpy.ops.object.mode_set(mode='OBJECT'); import head_squeeze
    for lite in (False, True):
        objs = []; bpy.ops.object.select_all(action='DESELECT')
        for n, lo, _ in PIECES:
            o = copy(lo) if lite else lo; lo.name = n + '_was' if lite else n
            if lite: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = LITE.get(n, .28); m.use_collapse_triangulate = True; apply(o); o.name = n
            o.data.name = n; o.hide_render = False; o.parent = rig; m = o.modifiers.new('rig', 'ARMATURE'); m.object = rig; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4); bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False); objs.append(o)
        bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); [o.select_set(True) for o in objs]; q = path.replace('.glb', '-lite.glb') if lite else path
        bpy.ops.export_scene.gltf(filepath=q, export_format='GLB', use_selection=True, export_tangents=True, export_attributes=False, export_image_format='NONE', export_yup=True, export_apply=False, export_animations=False, export_skins=True, export_def_bones=False)
        head_squeeze.squeeze(q); log('saved', os.path.basename(q), len(objs), 'pieces', sum(tris(o) for o in objs), 'triangles')


if __name__ == '__main__':
    # build [only=parka,scarf]  makes the pieces      layout  places them in the texture and saves the model      bake=color|orm|normal size=2048      shades  checks the result
    # clay=front,back show=parka,santa [lo] name=x    a quick look
    sys.modules['soldier'] = sys.modules['__main__']      # soldier_xmas.py adds its pieces to the same list
    s = reset(); s.unit_settings.scale_length = 1
    if 'build' in ARGS: build(OPT['only'].split(',') if 'only' in OPT else None); store(BUILT)
    elif 'bake' in OPT or 'shades' in ARGS: fetch(LAID)
    else: fetch(BUILT)
    if 'count' in ARGS: print('\n'.join(f'[n] {n} {tris(lo)} {sum(tris(h) for h in hi)}' for n, lo, hi in PIECES))
    if 'clay' in OPT:      # sets=name:part,part;name:part ... several pictures from one run
        import look as L
        Z = np.load(os.path.join(HERE, 'out', 'head-light.npz')); me = bpy.data.meshes.new('face'); me.from_pydata(Z['P'].tolist(), [], Z['F'].tolist()); me.materials.append(material('skin')); o = bpy.data.objects.new('face', me); bpy.context.collection.objects.link(o); smooth_shade(o)
        at = tuple(float(x) for x in OPT.get('at', '0,0,.92').split(','))
        for job in OPT.get('sets', OPT.get('name', 'soldier') + ':' + OPT.get('show', '')).split(';'):
            name, _, show = job.partition(':'); show = show.split(',') if show else None
            for n, lo, hi in PIECES:
                for o in [lo] + hi: o.hide_render = bool(show and n not in show) or (o is not lo) == ('lo' in ARGS)
            for l in [o for o in bpy.data.objects if o.type in ('LIGHT', 'CAMERA')]: bpy.data.objects.remove(l)
            L.clay(name, OPT['clay'].split(','), tuple(int(x) for x in OPT.get('res', '1000x1300').split('x')), int(OPT.get('samples', 16)), None, at, float(OPT.get('dist', 4.4)))
    if 'layout' in ARGS: layout(); overlaps(); store(LAID); export_soldier(os.path.join(HERE, 'out', 'soldier.glb'))
    if 'shades' in ARGS: shades()
    if OPT.get('bake', 'color') not in ('color', 'orm', 'normal'): sys.exit('[soldier] Error: bake=color, orm or normal') # it used to load everything and bake nothing
    if 'bake' in OPT: bake_soldier(int(OPT.get('size', 2048)), OPT['bake'], OPT['pieces'].split(',') if 'pieces' in OPT else None)
