# Small modelling kit on top of Blender for hard-surface parts. Run by the other scripts, never on its own.
# Work space: millimetres, X = right, Y = forward, Z = up. The exporter scales to metres.
# glTF turns this into the game's space by itself: x right, y up, -z forward.
import bpy, bmesh, math, os, sys, time
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'src', 'models')
T0 = time.time()
def log(*a): print('[%.1fs]' % (time.time() - T0), *a, flush=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.unit_settings.scale_length = 0.001
    return s

# ---------- materials: the name is what matters, the game looks it up in its own surface table ----------
LOOK = {}
def look(name, hexa, rough, metal):
    LOOK[name] = (hexa, rough, metal)
def srgb(h):
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return [f(((h >> s) & 255) / 255) for s in (16, 8, 0)]
def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    h, r, me = LOOK.get(name, (0x888888, 0.6, 0))
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*srgb(h), 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
    return m

# ---------- objects ----------
def new_obj(bm, mat, name='p'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(material(mat))
    return o

def apply(o):
    """Bakes the modifiers into the mesh."""
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    old = o.data; o.modifiers.clear(); o.data = me
    if old.users == 0: bpy.data.meshes.remove(old)
    return o

def bevel(o, w, seg=2, angle=32, clamp=True, profile=0.5):
    if w <= 0: return o
    m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(angle)
    m.use_clamp_overlap = clamp; m.miter_outer = 'MITER_ARC' if seg > 1 else 'MITER_SHARP'; m.profile = profile; m.harden_normals = False
    return apply(o)

def boolean(o, others, op='DIFFERENCE', solver=None):
    if not isinstance(others, (list, tuple)): others = [others]
    for c in others:
        for s in ([solver] if solver else ['MANIFOLD', 'EXACT']):
            m = o.modifiers.new('x', 'BOOLEAN'); m.operation = op; m.object = c; m.solver = s
            dg = bpy.context.evaluated_depsgraph_get(); dg.update()
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
            o.modifiers.clear()
            if len(me.polygons) and len(me.polygons) != len(o.data.polygons) or s == 'EXACT':
                o.data = me; break
            bpy.data.meshes.remove(me)
        bpy.data.objects.remove(c)
    return o
def cut(o, *cs): return boolean(o, list(cs), 'DIFFERENCE')
def union(o, *cs): return boolean(o, list(cs), 'UNION')
def isect(o, *cs): return boolean(o, list(cs), 'INTERSECT')

def join(objs, name=None):
    objs = [o for o in objs if o]
    a = objs[0]
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=a, selected_editable_objects=objs, selected_objects=objs, object=a):
            bpy.ops.object.join()
    if name: a.name = name; a.data.name = name
    return a

def move(o, x=0, f=0, y=0, rx=0, ry=0, rz=0):
    """Turns about the origin (degrees; x = pitch, y = roll about forward, z = yaw), then moves."""
    o.data.transform(Matrix.Translation((x, f, y)) @ Euler((math.radians(rx), math.radians(ry), math.radians(rz))).to_matrix().to_4x4())
    return o
def mirrored(o):
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c)
    c.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); c.data.flip_normals(); return c
def copy(o):
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); return c

# ---------- outlines ----------
def rounded(pts, seg=4, r=0):
    """[(u, v, radius?)...] -> outline with rounded corners."""
    n, out = len(pts), []
    for i, p in enumerate(pts):
        P = Vector(p[:2]); rad = p[2] if len(p) > 2 else r
        A = Vector(pts[i - 1][:2]); B = Vector(pts[(i + 1) % n][:2])
        a, b = (A - P), (B - P); la, lb = a.length, b.length; a.normalize(); b.normalize()
        ang = a.angle(b)
        if rad <= 0 or ang > math.pi - 0.02: out.append(P); continue
        t = min(rad / math.tan(ang / 2), la * 0.49, lb * 0.49); rr = t * math.tan(ang / 2)
        c = P + (a + b).normalized() * (rr / math.sin(ang / 2))
        s, e = P + a * t - c, P + b * t - c
        a0 = math.atan2(s.y, s.x); d = math.atan2(e.y, e.x) - a0
        while d > math.pi: d -= 2 * math.pi
        while d < -math.pi: d += 2 * math.pi
        k = max(1, round(seg * abs(d) / (math.pi / 2)))
        for j in range(k + 1): q = a0 + d * j / k; out.append(c + Vector((math.cos(q), math.sin(q))) * rr)
    return out
def rect(u0, v0, u1, v1, r=0): return [(u0, v0, r), (u1, v0, r), (u1, v1, r), (u0, v1, r)]
def ngon(n, r, cu=0, cv=0, turn=0): return [(cu + math.cos(turn + i / n * 2 * math.pi) * r, cv + math.sin(turn + i / n * 2 * math.pi) * r) for i in range(n)]
def slot(u0, u1, v, h, n=6): return rounded(rect(u0, v - h / 2, u1, v + h / 2, h / 2 - 0.01), n)

def place(axis, u, v, w):
    """Outline coordinates to space. 'x': (forward, up) pushed along x. 'f': (x, up) along forward. 'y': (x, forward) along up."""
    return (w, u, v) if axis == 'x' else (u, w, v) if axis == 'f' else (u, v, w)

def prism(pts, a, b, mat, axis='x', r=0, seg=4, bev=0, bseg=2, taper=None):
    """Outline pushed from a to b. taper: scale of the far end about its centre."""
    pts = rounded(pts, seg, r); bm = bmesh.new()
    cu = sum(p[0] for p in pts) / len(pts); cv = sum(p[1] for p in pts) / len(pts); k = taper or 1
    A = [bm.verts.new(place(axis, p[0], p[1], a)) for p in pts]
    B = [bm.verts.new(place(axis, cu + (p[0] - cu) * k, cv + (p[1] - cv) * k, b)) for p in pts]
    n = len(pts); bm.faces.new(A); bm.faces.new(B[::-1])
    for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    o = new_obj(bm, mat); return bevel(o, bev, bseg) if bev else o

def slab(pts, w, mat, x=0, **k): return prism(pts, x - w / 2, x + w / 2, mat, 'x', **k)
def box(x, y, f, w, h, l, mat, bev=0, bseg=2, r=0): return prism(rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, r), f - l / 2, f + l / 2, mat, 'f', bev=bev, bseg=bseg)

def lathe(prof, mat, x=0, y=0, seg=32, axis='f', a0=0, a1=360, smooth=True):
    """Profile [(along, radius)...] turned about an axis through (x, y)."""
    bm = bmesh.new(); full = abs(a1 - a0) >= 360; n = seg if full else seg + 1; rings = []
    for f, r in prof:
        if r < 1e-6: rings.append([bm.verts.new((0, f, 0))]); continue
        rings.append([bm.verts.new((math.sin(q) * r, f, math.cos(q) * r)) for q in (math.radians(a0 + (a1 - a0) * i / seg) for i in range(n))])
    for A, B in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % n
            if len(A) == 1 and len(B) == 1: continue
            if len(A) == 1: bm.faces.new((A[0], B[i], B[j]))
            elif len(B) == 1: bm.faces.new((A[i], B[0], A[j]))
            else: bm.faces.new((A[i], B[i], B[j], A[j]))
    if full:
        for R in (rings[0], rings[-1]):
            if len(R) > 1: bm.faces.new(R)
    o = new_obj(bm, mat)
    if axis == 'x': move(o, rz=-90)
    elif axis == '-x': move(o, rz=90)
    elif axis == 'y': move(o, rx=90)
    return move(o, *( (x, 0, y) if axis == 'f' else (0, 0, 0)))
def rod(x, y, f0, f1, r, mat, seg=20, bev=0, axis='f'):
    """Cylinder with a small chamfer. Along f by default."""
    b = bev; p = [(f0, 0), (f0, r - b), (f0 + b, r), (f1 - b, r), (f1, r - b), (f1, 0)] if b else [(f0, 0), (f0, r), (f1, r), (f1, 0)]
    return lathe(p, mat, x, y, seg)
def pin(x0, x1, y, f, r, mat, seg=16, bev=0.3):
    """Cylinder across the gun, from x0 to x1."""
    b = bev; p = [(x0, 0), (x0, r - b), (x0 + b, r), (x1 - b, r), (x1, r - b), (x1, 0)]
    return move(lathe(p, mat, seg=seg, axis='x'), 0, f, y)

def screw(x, y, f, r, mat, out=1, h=1.2, axis='x', kind='hex', seg=18):
    """Button-head screw with a socket. out: +1 faces +axis, -1 faces -axis."""
    head = lathe([(0, 0), (0, r), (h * 0.45, r), (h * 0.85, r * 0.86), (h, r * 0.7), (h, 0)], mat, seg=seg)
    head = cut(head, prism(ngon(6 if kind == 'hex' else 4, r * 0.48), h * 0.35, h + 1, mat, 'f') if kind != 'slot' else box(0, 0, h, r * 3, r * 0.3, h * 0.9, mat))
    if axis == 'x': move(head, rz=-90 * out)
    elif axis == 'y': move(head, rx=90 * out)
    elif axis == 'f' and out < 0: move(head, rz=180)
    return move(head, x, f, y)

def loft(rings, mat, cap=True, wrap=True):
    """rings: list of closed loops of (x, f, y) with equal counts."""
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(V[0])
    for A, B in zip(V, V[1:]):
        for i in range(n if wrap else n - 1): j = (i + 1) % n; bm.faces.new((A[i], A[j], B[j], B[i]))
    if cap: bm.faces.new(V[0]); bm.faces.new(V[-1][::-1])
    return new_obj(bm, mat)
def super_ring(cx, cy, a, b, p, n, b2=None, fn=None):
    """Superellipse outline (u, v); b2: other half height below the centre."""
    out = []
    for i in range(n):
        t = i / n * 2 * math.pi; c, s = math.cos(t), math.sin(t); e = 2 / p
        u = math.copysign(abs(c) ** e, c) * a; v = math.copysign(abs(s) ** e, s) * (b if s >= 0 or b2 is None else b2)
        out.append((cx + u, cy + v))
    return out

def hull(pts, mat, bev=0, bseg=2):
    """Smallest solid around points (x, y, f)."""
    bm = bmesh.new(); vs = [bm.verts.new((p[0], p[2], p[1])) for p in pts]
    r = bmesh.ops.convex_hull(bm, input=vs)
    bmesh.ops.delete(bm, geom=[g for g in r['geom_interior'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=0.02, verts=bm.verts, edges=bm.edges)
    o = new_obj(bm, mat); return bevel(o, bev, bseg) if bev else o

def wire(pts, r, mat, seg=8, res=6, cyclic=False):
    """Round tube through points (x, y, f), smoothed."""
    cu = bpy.data.curves.new('w', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(0, seg // 4 - 1); cu.resolution_u = res; cu.use_fill_caps = True
    s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1); s.use_cyclic_u = cyclic
    for b, p in zip(s.bezier_points, pts): b.co = (p[0], p[2], p[1]); b.handle_left_type = b.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('w', cu); bpy.context.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    q = bpy.data.objects.new('w', me); bpy.context.collection.objects.link(q); me.materials.clear(); me.materials.append(material(mat)); return q

def text(s, size, depth, mat):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth / 2; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 2
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    q = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(q); me.materials.clear(); me.materials.append(material(mat)); return q

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def bounds(o):
    v = [Vector(c) for c in o.bound_box]; return [round(min(p[i] for p in v), 2) for i in range(3)], [round(max(p[i] for p in v), 2) for i in range(3)]

# ---------- finishing: shading, texture layout, baking, export ----------
def finish(o, sharp=38, weld=0.002):
    """Triangles, sharp edges marked, flat faces kept flat by weighted normals."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    if weld: bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=weld or 0.0005)
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    a = math.radians(sharp)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < a
    bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('n', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 80; m.mode = 'FACE_AREA_WITH_ANGLE'
    return apply(o)

def unwrap(objs, weight=None, angle=50, margin=0.0016, size=2048):
    """One shared layout for all objects. weight(face centre, normal, material) -> how much texture a face deserves."""
    for o in objs:
        if not o.data.uv_layers: o.data.uv_layers.new(name='bake')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    if weight:
        for o in objs:
            me = o.data; uv = me.uv_layers[0].data
            for isl in islands(me):
                A = sum(me.polygons[p].area for p in isl) or 1; w = sum(weight(me.polygons[p].center, me.polygons[p].normal, me.materials[me.polygons[p].material_index].name) * me.polygons[p].area for p in isl) / A
                for p in isl:
                    for l in me.polygons[p].loop_indices: uv[l].uv = uv[l].uv * w
    for o in objs: o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    used = 0
    for o in objs:
        uv = o.data.uv_layers[0].data
        for p in o.data.polygons: a, b, c = (uv[l].uv for l in p.loop_indices); used += abs((b - a).cross(c - a)) / 2
    log('texture layout uses %d%%' % (used * 100))

def islands(me):
    """Groups of faces joined in the texture layout."""
    uv = me.uv_layers[0].data; par = list(range(len(me.polygons)))
    def find(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    seen = {}
    for p in me.polygons:
        for l in p.loop_indices:
            k = (me.loops[l].vertex_index, round(uv[l].uv.x, 5), round(uv[l].uv.y, 5))
            if k in seen: par[find(p.index)] = find(seen[k])
            else: seen[k] = p.index
    g = {}
    for i in range(len(par)): g.setdefault(find(i), []).append(i)
    return g.values()

def cycles(samples=32):
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    s.cycles.device = 'GPU'; s.cycles.samples = samples; s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False
    s.view_settings.view_transform = 'Standard'
    return s

def image(name, size, data=True, color=(0, 0, 0, 1)):
    i = bpy.data.images.new(name, size, size, alpha=False, float_buffer=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; i.generated_color = color; return i

def bake(objs, img, kind, build, samples=32, margin=12):
    """Bakes all objects into one picture. build(nodes, links, surface name) returns the socket for the shader."""
    s = cycles(samples); saved = []
    for o in objs:
        slots = list(o.data.materials); saved.append((o, slots))
        for i, m in enumerate(slots):
            t = bpy.data.materials.new('bake'); t.use_nodes = True; nt = t.node_tree; nt.nodes.clear()
            out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(build(nt.nodes, nt.links, m.name), out.inputs[0])
            tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
            o.data.materials[i] = t
    s.render.bake.margin = margin; s.render.bake.margin_type = 'EXTEND'; s.render.bake.use_clear = False; s.render.bake.use_selected_to_active = False
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        others = [q for q in objs if q is not o]   # parts move, so none may leave its shadow on another
        for q in others: q.hide_render = True
        bpy.ops.object.bake(type=kind, use_clear=False, margin=margin)
        for q in others: q.hide_render = False
    for o, slots in saved:
        for i, m in enumerate(slots):
            t = o.data.materials[i]; o.data.materials[i] = m; bpy.data.materials.remove(t)
    log('baked', img.name)

def save_image(img, path):
    img.filepath_raw = path; img.file_format = 'PNG'; img.save(); log('saved', os.path.basename(path), os.path.getsize(path) // 1024, 'kB')

def export(objs, path, tangents=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for o in objs: o.data.transform(Matrix.Scale(0.001, 4)); o.location = o.location * 0.001
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_tangents=tangents, export_attributes=True, export_image_format='NONE', export_yup=True, export_apply=False, export_animations=False, export_skins=True)
    log('saved', os.path.basename(path), os.path.getsize(path) // 1024, 'kB')
