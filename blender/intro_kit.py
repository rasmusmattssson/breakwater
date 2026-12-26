# Extra helpers for the opening film's models, on top of lib.py. Work space here: METRES, X right, Y forward, Z up (points are written x, y up, f forward like in lib.py).
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

def P(x, y, f): return Vector((x, f, y))          # (right, up, forward) -> Blender space
def lerp(a, b, t): return a + (b - a) * t
def smooth(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def spline(pts, n):
    """Catmull-Rom through points (any dimension), n samples spread evenly by length."""
    p = [Vector(q) for q in pts]; p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]; fine = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for k in range(24): t = k / 24; fine.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    fine.append(p[-2]); L = [0]
    for a, b in zip(fine, fine[1:]): L.append(L[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n):
        s = L[-1] * i / (n - 1)
        while j < len(L) - 2 and L[j + 1] < s: j += 1
        out.append(fine[j].lerp(fine[j + 1], (s - L[j]) / max(1e-9, L[j + 1] - L[j])))
    return out

def frames(pts, up=Vector((0, 0, 1))):
    """Directions for sweeping a shape along points without twist."""
    T = [((pts[min(i + 1, len(pts) - 1)]) - pts[max(i - 1, 0)]).normalized() for i in range(len(pts))]
    n = up - T[0] * up.dot(T[0]); n = n.normalized() if n.length > 1e-4 else T[0].orthogonal().normalized(); out = []
    for t in T: n = (n - t * n.dot(t)).normalized(); out.append((t, n, t.cross(n)))
    return out

def tube(pts, rad, mat, seg=8, cap=True, flat=1.0, mats=None, twist=0.0):
    """Tube along Blender-space points; rad: number or list. mats=[a, b] with twist (turns per metre) paints a candy-cane spiral."""
    bm = bmesh.new(); rings = []; n = len(pts); r = rad if isinstance(rad, (list, tuple)) else [rad] * n; L = 0
    lens = [0]
    for a, b in zip(pts, pts[1:]): lens.append(lens[-1] + (b - a).length)
    for p, (t, u, v), q, s in zip(pts, frames(pts), r, lens):
        tw = s * twist * 2 * math.pi
        rings.append([bm.verts.new(p + (u * math.cos(a) * flat + v * math.sin(a)) * q) for a in (2 * math.pi * i / seg + tw for i in range(seg))])
    for A, B in zip(rings, rings[1:]):
        for i in range(seg): f = bm.faces.new((A[i], A[(i + 1) % seg], B[(i + 1) % seg], B[i])); f.material_index = (1 if mats and i % seg >= seg // 2 else 0); f.smooth = True
    if cap: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o)
    for m in (mats or [mat]): me.materials.append(material(m))
    return o

def grid_mesh(rows, mat, close=False):
    """Surface through rows of points (all rows the same length)."""
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rows]; n = len(V[0])
    for A, B in zip(V, V[1:]):
        for i in range(n if close else n - 1): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('g', me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(material(mat))
    return o
def mod(o, kind, **k):
    m = o.modifiers.new('m', kind)
    for a, b in k.items(): setattr(m, a, b)
    return apply(o)
def solid(o, t, offset=0): return mod(o, 'SOLIDIFY', thickness=t, offset=offset, use_even_offset=True)

# ---------- organic shapes: overlapping balls and capsules melted together ----------
def ball(x, y, f, rx, ry, rf, rot=(0, 0, 0), sub=3):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    M = Matrix.Translation(P(x, y, f)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((rx, rf, ry, 1)); bm.transform(M)
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.collection.objects.link(o); return o
def cap(a, b, ra, rb, seg=14, flat=1.0):
    """Capsule from a to b, both (x, y, f)."""
    A, B = P(*a), P(*b); d = (B - A); L = d.length; d.normalize(); pts, rad = [], []
    for i in range(6): t = math.pi / 2 * i / 5; pts.append(A - d * ra * math.cos(t)); rad.append(max(ra * math.sin(t), 0.001))
    for i in range(1, 4): pts.append(A.lerp(B, i / 4)); rad.append(lerp(ra, rb, i / 4))
    for i in range(6): t = math.pi / 2 * i / 5; pts.append(B + d * rb * math.sin(t)); rad.append(max(rb * math.cos(t), 0.001))
    return tube(pts, rad, None, seg, flat=flat) if False else _bare(tube(pts, rad, 'x', seg, flat=flat))
def _bare(o): o.data.materials.clear(); return o
def melt(objs, mat, voxel=0.014, smooth_it=6, tris_to=None, factor=0.5):
    o = join(objs); o.data.materials.clear(); mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel); mod(o, 'SMOOTH', factor=factor, iterations=smooth_it)
    if tris_to: mod(o, 'DECIMATE', ratio=min(1, tris_to / max(1, tris(o))))
    for p in o.data.polygons: p.use_smooth = True
    o.data.materials.append(material(mat)); return o
def lumpy(o, amount, scale, seed=0, along=None):
    """Pushes the surface in and out with noise: snow, fur, cloth."""
    me = o.data; no = [v.normal.copy() for v in me.vertices]
    for v, q in zip(me.vertices, no): p = v.co * scale + Vector((seed * 7.3, 0, seed)); v.co += q * noise.noise(p) * amount + q * noise.noise(p * 2.7) * amount * 0.4
    me.update(); return o
def mapped(o, fn):
    for v in o.data.vertices: v.co = fn(v.co)
    o.data.update(); return o
def tree_of(objs):
    bm = bmesh.new()
    for o in objs: bm.from_mesh(o.data)
    t = BVHTree.FromBMesh(bm); bm.free(); return t

# ---------- colour per vertex, shade, bones, export ----------
def paint(o, fn):
    """fn(position, normal, material name) -> (r, g, b) linear, kept per corner in 'Col'."""
    me = o.data; a = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        n = me.materials[p.material_index].name if me.materials else ''
        for l in p.loop_indices: v = me.vertices[me.loops[l].vertex_index]; a.data[l].color = (*fn(v.co, v.normal, n), 1)
    me.color_attributes.active_color = a; me.color_attributes.render_color_index = me.color_attributes.find('Col'); return o
def shade(objs, others=(), dist=0.6, low=0.25, rays=40, power=1.0):
    """Ambient shade by casting rays, multiplied into the vertex colours."""
    t = tree_of(list(objs) + list(others)); rng = random.Random(3); dirs = []
    for i in range(rays): z = 1 - (i + 0.5) / rays; a = i * 2.399963; s = math.sqrt(1 - z * z); dirs.append(Vector((math.cos(a) * s, math.sin(a) * s, z)))
    for o in objs:
        me = o.data; a = me.color_attributes['Col']; val = []
        for v in me.vertices:
            n = v.normal.normalized() if v.normal.length > 0 else Vector((0, 0, 1)); q = n.to_track_quat('Z', 'Y'); s = 0; w = 0; p = v.co + n * 0.004
            for d in dirs:
                k = d.z; w += k; h = t.ray_cast(p, q @ d, dist)
                s += k * (1 if h[0] is None else min(1, h[3] / dist) ** 1.5 * 0.7)
            val.append(lerp(low, 1, (s / w) ** power))
        for l in me.loops: c = a.data[l.index].color; k = val[l.vertex_index]; a.data[l.index].color = (c[0] * k, c[1] * k, c[2] * k, 1)
def rig(name, bones):
    """bones: {name: (head, tail, parent)}, points (x, y, f)."""
    arm = bpy.data.armatures.new(name); o = bpy.data.objects.new(name, arm); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in bones.items(): b = arm.edit_bones.new(n); b.head = P(*h); b.tail = P(*t); b.roll = 0
    for n, (h, t, p) in bones.items():
        if p: arm.edit_bones[n].parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return o
def seg_dist(p, a, b): d = b - a; t = max(0, min(1, (p - a).dot(d) / max(1e-9, d.dot(d)))); return (p - a - d * t).length
def bind(o, arm, reach, only=None, soft=0.35):
    """Weights from the distance to each bone's segment, divided by its reach. only(co) may limit the bones."""
    for b in arm.data.bones: o.vertex_groups.new(name=b.name)
    B_ = [(b.name, b.head_local.copy(), b.tail_local.copy(), reach.get(b.name, 0.1)) for b in arm.data.bones]
    for v in o.data.vertices:
        names = only(v.co) if only else None
        d = sorted(((seg_dist(v.co, h, t) / r, n) for n, h, t, r in B_ if names is None or n in names))[:4]; m = d[0][0]
        w = [(math.exp(-((x - m) / soft) ** 2), n) for x, n in d]; s = sum(x for x, _ in w)
        for x, n in w:
            if x / s > 0.02: o.vertex_groups[n].add([v.index], x / s, 'REPLACE')
    o.parent = arm; m = o.modifiers.new('arm', 'ARMATURE'); m.object = arm; return o
def stiff(o, arm, bone):
    """The whole object follows one bone."""
    for b in arm.data.bones:
        if b.name not in o.vertex_groups: o.vertex_groups.new(name=b.name)
    o.vertex_groups[bone].add([v.index for v in o.data.vertices], 1, 'REPLACE'); o.parent = arm
    if not o.modifiers: m = o.modifiers.new('arm', 'ARMATURE'); m.object = arm
    return o
def empty(name, x=0, y=0, f=0, parent=None):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); e.location = P(x, y, f); e.parent = parent; return e
def edges_flat(o, sharp=40):
    bm = bmesh.new(); bm.from_mesh(o.data); a = math.radians(sharp)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < a
    bm.to_mesh(o.data); bm.free(); return o
def save(path, objs=None):
    bpy.ops.object.select_all(action='DESELECT'); objs = objs or list(bpy.context.scene.objects)
    for o in objs: o.select_set(True)
    for m in bpy.data.materials:                                                 # the colour lives in the vertices
        if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes: m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_skins=True, export_image_format='NONE',
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_tangents=False, export_texcoords=False, export_def_bones=False, export_all_influences=False)
    log('saved', os.path.basename(path), os.path.getsize(path) // 1024, 'kB')
