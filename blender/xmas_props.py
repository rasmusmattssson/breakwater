# Christmas decorations for the map: snowman, bows, reindeer, nutcracker, teddy bear.
#   bash tools/turn.sh blender -b --factory-startup -P blender/xmas_props.py            writes src/models/xmas-props.glb
# Work space: METRES, points are (right, up, forward). src/world/xmas.js says what every surface name looks like.
import bpy, bmesh, math, random, os
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(HERE), 'src', 'models', 'xmas-props.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
rnd = random.Random(24)
P = lambda x, y, f=0: Vector((x, f, y))
MATS = {}
def mat(n):
    if n not in MATS: MATS[n] = bpy.data.materials.new(n)
    return MATS[n]
def link(me, n='p'):
    o = bpy.data.objects.new(n, me); bpy.context.collection.objects.link(o); return o
def active(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def mod(o, kind, **k):
    m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    active(o); bpy.ops.object.modifier_apply(modifier=m.name); return o
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def slim(o, n):
    t = tris(o); return mod(o, 'DECIMATE', ratio=n / t) if t > n else o
def smooth(o, on=True):
    for p in o.data.polygons: p.use_smooth = on
    return o
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o

def ball(c, r, m, seg=16, rings=10, sq=(1, 1, 1), rot=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    M = Matrix.Translation(P(*c)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((r * sq[0], r * sq[2], r * sq[1], 1)); bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); me.materials.append(mat(m)); return smooth(link(me))
def blob(balls, m, voxel=0.03, n=2000, lump=0.0, freq=4, it=6):
    """Balls melted into one body."""
    o = join([ball(b[0], b[1], m, 24, 16, b[2] if len(b) > 2 else (1, 1, 1), b[3] if len(b) > 3 else None) for b in balls], 'blob')
    mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel); mod(o, 'SMOOTH', factor=0.6, iterations=it)
    if lump:
        for v in o.data.vertices: v.co += v.normal * noise.fractal(v.co * freq, 0.9, 2.1, 4) * lump
    o.data.materials.clear(); o.data.materials.append(mat(m)); return smooth(slim(o, n))
def lathe(prof, m, seg=20, at=(0, 0, 0), sq=1.0, hard=30):
    bm = bmesh.new(); R = [[bm.verts.new((math.cos(a) * r, math.sin(a) * r * sq, y)) for a in (i / seg * 2 * math.pi for i in range(seg))] if r > 1e-5 else [bm.verts.new((0, 0, y))] for r, y in prof]
    for A, B in zip(R, R[1:]):
        for i in range(seg):
            q = [A[i % len(A)], A[(i + 1) % len(A)], B[(i + 1) % len(B)], B[i % len(B)]]; q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.translate(bm, vec=P(*at), verts=bm.verts)
    me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); me.materials.append(mat(m)); o = smooth(link(me)); return sharp(o, hard)
def sharp(o, deg=30):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(deg): e.smooth = False
    bm.to_mesh(o.data); bm.free(); return o
def spline(pts, n):
    p = [Vector(q) for q in pts]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; out = []; S = len(p) - 3
    for i in range(n):
        t = i / (n - 1) * S; k = min(int(t), S - 1); t -= k; a, b, c, d = p[k:k + 4]
        out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out
def tube(pts, r, m, seg=7, n=0):
    q = spline(pts, n) if n else [Vector(a) for a in pts]; bm = bmesh.new(); rings = []; up = Vector((0.13, 0.31, 0.94)).normalized()
    for i, p in enumerate(q):
        t = (q[min(i + 1, len(q) - 1)] - q[max(i - 1, 0)]).normalized(); u = (up - t * up.dot(t)).normalized(); up = u; v = t.cross(u); k = i / (len(q) - 1) * (len(r) - 1) if isinstance(r, (list, tuple)) else 0
        rr = (r[int(k)] + (r[min(int(k) + 1, len(r) - 1)] - r[int(k)]) * (k - int(k))) if isinstance(r, (list, tuple)) else r
        rings.append([bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * rr) for a in (j / seg * 2 * math.pi for j in range(seg))])
    for A, B in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); me.materials.append(mat(m)); return smooth(link(me))
def strip(rows, m, thick=0.0):
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rows]
    for A, B in zip(V, V[1:]):
        for i in range(len(A) - 1): bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); me.materials.append(mat(m)); o = smooth(link(me))
    return mod(o, 'SOLIDIFY', thickness=thick, offset=0) if thick else o

def snowman():
    o = [blob([((0, .40, 0), .50, (1, .86, 1)), ((0, 1.02, 0), .36, (1, .95, 1)), ((0, 1.50, .01), .255), ((.36, .10, .1), .22, (1, .5, 1)), ((-.34, .08, -.16), .24, (1, .5, 1)), ((0, .06, .34), .26, (1, .45, 1))], 'snow', .032, 2600, .030, 3.2)]
    for s in (-1, 1): o.append(ball((s * .085, 1.565, .235), .026, 'coal', 8, 6))
    for i in range(6): a = (i - 2.5) * .26; o.append(ball((math.sin(a) * .13, 1.505 - math.cos(a) * .085, .238 - abs(a) * .016), .0165, 'coal', 6, 5))
    for y in (.86, 1.02, 1.17): o.append(ball((0, y, .345 - abs(y - 1.0) * .10), .027, 'coal', 8, 6))
    o.append(tube([P(0, 1.51, .22), P(.005, 1.505, .33), P(.0, 1.485, .47)], [.036, .026, .004], 'carrot', 9, 7))
    for s in (-1, 1):
        o.append(tube([P(s * .30, 1.10, 0), P(s * .52, 1.24, .05), P(s * .74, 1.30, .02), P(s * .92, 1.46, .06)], [.021, .017, .014, .008], 'twig', 6, 9))
        for a, b, c in (((.72, 1.30, .02), (.80, 1.29, .10), (.90, 1.32, .15)), ((.78, 1.34, .03), (.82, 1.44, -.02), (.82, 1.55, -.05)), ((.50, 1.225, .05), (.56, 1.30, .11), (.58, 1.39, .13))): o.append(tube([P(s * p[0], p[1], p[2]) for p in (a, b, c)], [.010, .008, .004], 'twig', 5, 5))
    # scarf: ring and two hanging ends with stripes
    ring = []; n = 28
    for i in range(n + 1): a = i / n * 2 * math.pi; ring.append(P(math.sin(a) * .245, 1.285 + .02 * math.sin(a * 3 + 1), math.cos(a) * .24))
    o.append(tube(ring, .062, 'scarf', 8))
    for k, (x, l) in enumerate(((.085, .52), (.175, .40))):
        rows = [[P(x + (j / 3 - .5) * .13 + .02 * t, 1.27 - t * l, .30 + .075 * math.sin(t * 2.4) + .012 * math.sin(j * 2 + k)) for j in range(4)] for t in (i / 9 for i in range(10))]
        s = strip(rows, 'scarf', .024); s.data.materials.append(mat('ivory'))
        for p in s.data.polygons: y = (p.center.z - (1.27 - l)) / l; p.material_index = 1 if (y * 5) % 1 < .34 else 0
        o.append(s)
        for j in range(5): fx = x + (j / 4 - .5) * .12 + .02; o.append(tube([P(fx, 1.27 - l, .30 + .075 * math.sin(2.4)), P(fx + .006, 1.27 - l - .055, .305 + .075 * math.sin(2.4))], .007, 'ivory', 4))
    hat = [lathe([(0, 0), (.30, 0), (.305, .012), (.30, .024), (.185, .03), (.175, .06), (.182, .27), (.172, .285), (0, .285)], 'hat', 26), lathe([(.178, .032), (.186, .035), (.187, .082), (.178, .086)], 'red', 26), ball((.155, .085, .11), .02, 'berry', 8, 6), ball((.175, .062, .085), .019, 'berry', 8, 6)]
    h = join(hat, 'hat'); h.matrix_world = Matrix.Translation(P(-.015, 1.70, -.02)) @ Matrix.Rotation(math.radians(-9), 4, 'Y') @ Matrix.Rotation(math.radians(-6), 4, 'X'); active(h); bpy.ops.object.transform_apply(); o.append(h)
    return join(o, 'snowman')

def bow(name, loops, seg, wseg, thick, tails=2):
    """Ribbon bow standing on y = 0, one unit wide."""
    o = []
    for (yaw, tilt, L, H, W) in loops:
        rows = []
        for i in range(seg + 1):
            t = i / seg; a = t * 2 * math.pi - math.pi; x = (1 + math.cos(a)) * .5; pinch = .34 + .66 * min(1, x * 2.1) ** .8; h = math.sin(a) * H * (x ** .55) * (1 if math.sin(a) > 0 else .55)
            row = []
            for j in range(wseg + 1): w = (j / wseg - .5) * W * pinch; row.append(Vector((x * L + .02, w, h + .012 * math.cos(j / wseg * math.pi * 2) * pinch)))
            rows.append(row)
        M = Matrix.Translation((0, 0, .055)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(-tilt, 4, 'Y'); rows = [[M @ p for p in r] for r in rows]; o.append(strip(rows, 'ribbon', thick))
    for k in range(tails):
        a = (-.62, -2.45, .7, 2.5)[k]; rows = []; T = max(3, seg // 2)
        for i in range(T + 1): t = i / T; r = .05 + t * .50; y = .055 - .045 * min(1, t * 3) + .028 * math.sin(t * 7 + k) * t; w = .10 + .055 * t; rows.append([Vector((math.cos(a) * r - math.sin(a) * w * (j / wseg - .5) * 2 * .8, math.sin(a) * r + math.cos(a) * w * (j / wseg - .5) * 2 * .8, y - (.0 if i < T else 0))) + (Vector((math.cos(a), math.sin(a), 0)) * (.06 * abs(j / wseg - .5) * 2) if i == T else Vector()) for j in range(wseg + 1)])
        o.append(strip(rows, 'ribbon', thick))
    o.append(ball((0, .065, 0), .078, 'ribbon', 12 if seg > 8 else 7, 8 if seg > 8 else 5, (1, .85, 1.15))); return join(o, name)

def skin(name, edges, n, m, sub=2):
    """edges: list of chains [(point, radius), ...]; points that repeat are shared."""
    V, E, R = [], [], []
    def idx(p, r):
        for i, q in enumerate(V):
            if (q - p).length < 1e-4: return i
        V.append(p); R.append(r); return len(V) - 1
    for c in edges:
        ids = [idx(P(*p), r) for p, r in c]; E += list(zip(ids, ids[1:]))
    me = bpy.data.meshes.new(name); me.from_pydata(V, E, []); o = link(me); md = o.modifiers.new('s', 'SKIN'); md.branch_smoothing = .6
    for i, r in enumerate(R): o.data.skin_vertices[0].data[i].radius = r if isinstance(r, tuple) else (r, r)
    o.data.skin_vertices[0].data[0].use_root = True; active(o); bpy.ops.object.modifier_apply(modifier='s'); mod(o, 'SUBSURF', levels=sub, render_levels=sub); o.data.materials.clear(); o.data.materials.append(mat(m)); return smooth(slim(o, n))

def deer(name, graze):
    # faces forward (+f); about 1.35 m at the shoulder with antlers above
    hip, sh = (0, 1.01, -.38), (0, 1.04, .28); neck = [((0, 1.20, .44), .145), ((0, 1.36, .55), .112), ((0, 1.49, .64), .096)] if not graze else [((0, 1.04, .52), .135), ((0, .80, .74), .100), ((0, .54, .90), .088)]
    head = [((0, 1.57, .70), .096), ((0, 1.54, .84), .072), ((0, 1.50, .97), .048)] if not graze else [((0, .42, .96), .092), ((0, .31, 1.05), .068), ((0, .18, 1.12), .047)]
    e = [[((0, 1.12, -.60), .045), (hip, .200), ((0, .97, -.05), .205), (sh, .225)] + neck + head]
    for s in (-1, 1):
        f = .06 * s
        e.append([(sh, .225), ((s * .125, .80, .30), .100), ((s * .125, .52, .30 + f), .050), ((s * .125, .27, .27 + f), .034), ((s * .125, .05, .30 + f), .040)])
        e.append([(hip, .200), ((s * .13, .80, -.40), .120), ((s * .13, .56, -.49 - f), .058), ((s * .13, .30, -.41 - f), .034), ((s * .13, .05, -.43 - f), .040)])
    o = [skin('body', e, 2300, 'deer')]
    hy, hf, tilt = (1.62, .67, 0) if not graze else (.49, .915, -1.15)
    def A(x, y, f): c, s = math.cos(tilt), math.sin(tilt); return P(x, hy + y * c - f * s * -1 * -1, hf + f * c - y * s) if graze else P(x, hy + y, hf + f)
    for s in (-1, 1):
        beam = [A(s * .045, .03, 0), A(s * .12, .22, -.10), A(s * .25, .44, -.12), A(s * .30, .68, -.02), A(s * .24, .86, .10)]; o.append(tube(beam, [.020, .020, .017, .013, .006], 'antler', 6, 12)); pt = spline(beam, 25)
        for k, d in ((3, (.02, .12, .17)), (9, (.10, .17, .10)), (14, (.12, .16, -.02)), (19, (.10, .13, -.06))): q = pt[k]; o.append(tube([q, q + (A(s * d[0] * .5, d[1] * .5, d[2] * .5) - A(0, 0, 0)) * 1.05, q + (A(s * d[0] * .8, d[1], d[2]) - A(0, 0, 0))], [.014, .011, .004], 'antler', 5, 5))
        ear = A(s * .06, .0, -.02); tip = A(s * .20, .05, -.07); o.append(tube([ear, ear.lerp(tip, .5) + Vector((0, 0, .02)), tip], [.018, .034, .005], 'deer', 6, 6))
    o.append(ball(head[-1][0][:1] + (head[-1][0][1] + (.012 if not graze else -.015), head[-1][0][2] + (.05 if not graze else .035)), .034, 'nose', 10, 8))
    return join(o, name)

def nutcracker():
    # 2.35 m tall wooden soldier on a round base
    o = [lathe([(0, 0), (.36, 0), (.37, .02), (.37, .10), (.34, .13), (0, .13)], 'green', 28)]
    for s in (-1, 1): o.append(lathe([(0, .13), (.125, .13), (.13, .17), (.10, .22), (.095, .50), (.115, .53), (.115, .56), (0, .56)], 'black', 16, (s * .13, 0, .0))); o.append(ball((s * .13, .185, .09), .10, 'black', 12, 8, (1, .62, 1.2))); o.append(lathe([(0, .56), (.092, .56), (.10, .72), (.115, .90), (0, .90)], 'ivory', 16, (s * .13, 0, 0)))
    o += [lathe([(0, .84), (.30, .84), (.285, .90), (.225, 1.06), (.215, 1.10), (.25, 1.32), (.25, 1.42), (.19, 1.50), (.10, 1.53), (0, 1.53)], 'red', 28, sq=.80), lathe([(.226, 1.045), (.240, 1.055), (.240, 1.105), (.224, 1.115)], 'gold', 28, sq=.82), lathe([(.292, .838), (.306, .845), (.300, .875), (.290, .88)], 'gold', 28, sq=.80)]
    for i in range(4):
        y = 1.16 + i * .078; o.append(tube([P(-.115, y + .012, .172 + i * .006), P(0, y, .196 + i * .006), P(.115, y + .012, .172 + i * .006)], .009, 'gold', 5, 7))
        for s in (-1, 1): o.append(ball((s * .115, y + .012, .180 + i * .006), .019, 'gold', 8, 6))
    for s in (-1, 1):
        o.append(lathe([(0, 1.50), (.10, 1.49), (.112, 1.455), (.105, 1.43), (0, 1.43)], 'gold', 16, (s * .285, 0, 0)))
        o.append(tube([P(s * .285, 1.44, 0), P(s * .325, 1.22, .005), P(s * .315, 1.02, .05)], [.078, .070, .062], 'red', 12, 8)); o.append(tube([P(s * .315, 1.04, .045), P(s * .312, .985, .058)], .070, 'gold', 12, 3)); o.append(ball((s * .310, .935, .068), .058, 'ivory', 10, 8))
    o += [lathe([(0, 1.52), (.10, 1.52), (.145, 1.56), (.158, 1.66), (.158, 1.80), (.15, 1.86), (0, 1.86)], 'face', 24), lathe([(.15, 1.80), (.172, 1.80), (.176, 1.835), (.165, 1.85), (.185, 2.20), (.20, 2.24), (.17, 2.27), (0, 2.28)], 'black', 26), lathe([(.170, 1.845), (.182, 1.85), (.184, 1.90), (.172, 1.905)], 'gold', 26), lathe([(.190, 2.215), (.206, 2.225), (.206, 2.25), (.186, 2.262)], 'gold', 26)]
    o.append(ball((0, 2.33, .10), .062, 'red', 10, 8, (1, 1.35, 1))); o.append(ball((0, 2.03, .178), .045, 'gold', 10, 8, (1, 1.2, .5)))
    vis = [[P(math.sin(a) * r, 1.835 - (r - .17) * .35, math.cos(a) * r) for r in (.165, .205, .245)] for a in (math.radians(d) for d in range(-62, 63, 14))]; o.append(strip(vis, 'black', .014))
    for s in (-1, 1): o.append(ball((s * .058, 1.745, .146), .027, 'white', 10, 8, (1, 1.15, .6))); o.append(ball((s * .058, 1.745, .163), .013, 'coal', 8, 6, (1, 1.1, .5))); o.append(tube([P(s * .022, 1.785, .155), P(s * .06, 1.80, .152), P(s * .098, 1.785, .135)], .010, 'coal', 5, 5)); o.append(ball((s * .098, 1.69, .122), .030, 'cheek', 8, 6, (1, .9, .5)))
    o.append(ball((0, 1.70, .165), .024, 'face', 8, 6, (1, 1.1, 1.2)))
    for s in (-1, 1): o.append(tube([P(s * .004, 1.672, .170), P(s * .06, 1.664, .164), P(s * .118, 1.690, .128)], [.018, .017, .004], 'white', 6, 7))
    o.append(prismbox((0, 1.622, .150), (.085, .030, .030), 'white')); o.append(prismbox((0, 1.594, .152), (.094, .014, .030), 'red'))
    o.append(blob([((0, 1.545, .135), .062, (1.15, 1, .7)), ((0, 1.47, .165), .046, (1.1, 1.2, .7)), ((-.075, 1.58, .105), .042), ((.075, 1.58, .105), .042), ((0, 1.40, .18), .026, (1, 1.4, .8))], 'white', .012, 420, .006, 24))
    return join(o, 'nutcracker')
def prismbox(c, s, m):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.transform(bm, matrix=Matrix.Translation(P(*c)) @ Matrix.Diagonal((s[0], s[2], s[1], 1)), verts=bm.verts); me = bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); me.materials.append(mat(m)); return link(me)

def teddy():
    R = lambda ax, d: Matrix.Rotation(math.radians(d), 4, ax)
    o = [blob([((0, .165, 0), .155, (1, 1.05, .92)), ((0, .39, .02), .118, (1.06, .95, .95)), ((-.095, .485, 0), .046, (1, 1, .6)), ((.095, .485, 0), .046, (1, 1, .6)), ((-.155, .22, .06), .052, (1, 1.9, 1), R('Y', -35)), ((.155, .22, .06), .052, (1, 1.9, 1), R('Y', 35)), ((-.10, .07, .17), .062, (1, 1, 2.0), R('Z', 14)), ((.10, .07, .17), .062, (1, 1, 2.0), R('Z', -14))], 'teddy', .013, 1300, .004, 30, 3), ball((0, .365, .118), .046, 'cream', 10, 8, (1.1, .85, .8)), ball((0, .385, .155), .014, 'coal', 6, 5)]
    for s in (-1, 1): o.append(ball((s * .042, .42, .118), .012, 'coal', 6, 5)); o.append(ball((s * .125, .075, .287), .040, 'cream', 8, 6, (1, 1, .3)))
    o.append(tube([P(math.sin(a) * .095, .285, math.cos(a) * .09) for a in (i / 12 * 2 * math.pi for i in range(13))], .018, 'red', 6)); return join(o, 'teddy')

S = 0.0
parts = [snowman(), bow('bow', [(0, .42, .50, .20, .26), (math.pi, .42, .50, .20, .26), (.75, .80, .36, .16, .22), (math.pi + .75, .80, .36, .16, .22)], 18, 4, .010), bow('bowlite', [(0, .5, .48, .22, .30), (math.pi, .5, .48, .22, .30)], 6, 1, 0, 0), deer('deer', False), deer('deergraze', True), nutcracker(), teddy()]
# the game shows several of each: thin the meshes out where nobody sees the difference
for o in parts:
    k = {'snowman': .60, 'nutcracker': .42, 'deer': .42, 'deergraze': .42, 'bow': .42, 'teddy': .4}.get(o.name)
    if k: m = o.modifiers.new('thin', 'DECIMATE'); m.ratio = k; bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='thin')
for o in parts: print('[part]', o.name, tris(o), 'tris', [round(d, 2) for d in o.dimensions], flush=True)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_texcoords=False, export_tangents=False, export_animations=False)
print('[done]', OUT, os.path.getsize(OUT), 'bytes', flush=True)
