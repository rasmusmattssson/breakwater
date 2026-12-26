# What the guns share: rails, grips, ornaments, the baking recipe, a check that moving parts have room, and small files.
# Every gun script ends with  run('smg', PARTS, lite, share, ...).   blender -b --factory-startup -P blender/gun_smg.py -- count | travel | bake size=1024 | preview=left
import sys, os, math, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np
import gun_surfaces

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OPT = dict(a.split('=') for a in ARGS if '=' in a)

for n, h, r, m in [('black', 0x474a4f, .44, .62), ('sight', 0x3c3f43, .55, .4), ('graphite', 0x585c61, .4, .7), ('blued', 0x3c434c, .3, .82), ('steel', 0xa7a5a0, .3, 1), ('darkSteel', 0x67666a, .34, .95),
                   ('poly', 0x2f3133, .62, 0), ('grip', 0x2b2d2f, .7, 0), ('rubber', 0x232425, .86, 0), ('wood', 0x71452a, .5, 0), ('brass', 0xc79a4a, .28, 1), ('gold', 0xd9a441, .2, 1), ('copper', 0xb06c42, .3, 1), ('dark', 0x0c0d0e, .8, 0),
                   ('white', 0xd8d8d0, .6, 0), ('bead', 0xff9a50, .35, 0), ('candy', 0xd03038, .15, 0), ('candyBarrel', 0xd03038, .15, 0), ('candyRed', 0xa8141e, .2, 0), ('cream', 0xe6dfd0, .22, 0), ('pine', 0x1f4a34, .2, 0), ('pinePoly', 0x2b5a41, .5, 0), ('pineGrip', 0x24493a, .7, 0),
                   ('cranberry', 0x8c1420, .2, 0), ('ginger', 0x8a5229, .6, 0), ('gingerGrip', 0x7a4522, .7, 0), ('ribbon', 0xa8141e, .5, 0), ('nordic', 0x9c1a22, .9, 0), ('hullRed', 0xa8202a, .45, 0), ('hullGreen', 0x1f6a42, .45, 0)]: look(n, h, r, m)

def sym(half, r=0):
    """Right half of an outline [(x, y, radius)...] from the bottom up -> the whole outline."""
    h = [(p[0], p[1], p[2] if len(p) > 2 else r) for p in half]; return h + [(-x, y, q) for x, y, q in h[::-1]]
def both(fn): return [q for s in (-1, 1) for q in (lambda v: v if isinstance(v, list) else [v])(fn(s))]
def drop(o): bpy.data.objects.remove(o)
def flip(o):
    c = mirrored(o); drop(o); return c
def ringx(s, prof, mat, y, f, seg=24):
    """Turned part facing sideways; profile [(x, radius)...] for the right side, s = -1 mirrors it."""
    o = lathe(prof, mat, seg=seg, axis='x'); return move(flip(o) if s < 0 else o, 0, f, y)
def hoop(prof, mat, x=0, y=0, seg=32):
    """A ring: the profile [(along, radius)...] is a closed line, so the middle stays open (lathe() would fill it)."""
    bm = bmesh.new(); R = [[bm.verts.new((x + math.sin(q) * r, f, y + math.cos(q) * r)) for q in (i / seg * 2 * math.pi for i in range(seg))] for f, r in prof]
    for A, B in zip(R, R[1:] + R[:1]):
        for i in range(seg): bm.faces.new((A[i], B[i], B[(i + 1) % seg], A[(i + 1) % seg]))
    return new_obj(bm, mat)
def rody(x, f, y0, y1, r, mat, seg=14, bev=0):
    o = rod(0, 0, y0, y1, r, mat, seg, bev); move(o, rx=90); return move(o, x, f, 0)
def spin(fn, n, y, x=0, a0=0):
    """n copies turned about the bore. fn(i) builds one at the top of the circle."""
    return [move(fn(i), x, 0, y, ry=a0 + i * 360 / n) for i in range(n)]
def knurl(r, d, n): return [(math.cos(t) * q, math.sin(t) * q) for i in range(n) for t, q in ((i / n * 2 * math.pi, r), ((i + .5) / n * 2 * math.pi, r - d))]

def rail(f0, f1, mat, y=76.5, h=8.5, w=20.8, pitch=10.0, foot=0):
    """Accessory rail: one profile, cross slots cut out of it. y: its underside. foot: extra depth below, to sink it into the receiver."""
    a, b, t = w / 2, w * .37, y + h
    prof = [(-b, y - foot), (b, y - foot), (b, y + h * .38), (a, y + h * .64), (a, y + h * .80), (a - h * .2, t), (-a + h * .2, t), (-a, y + h * .80), (-a, y + h * .64), (-b, y + h * .38)]
    o = prism(prof, f0, f1, mat, 'f'); n = int((f1 - f0 - 5) // pitch); s = f0 + ((f1 - f0) - (n - 1) * pitch) / 2
    return cut(o, join([box(0, y + h * .42 + 6, s + i * pitch, w + 8, 12, 4.9, mat) for i in range(n)]))

def grip(K, mat, tex, n=28, step=5.2, groove=(0, 0, 0, 1), panel=(4, -4), slope=.22, out=.45, arc=5, edge=None, rim=.6):
    """Lofted pistol grip. K: rows (y, back, front, half width, squareness) from the top down. groove: (depth, y0, y1, pitch). panel: rows left free at the top and bottom."""
    top, low = K[0][0], K[-1][0]
    def at(y):
        for a, b in zip(K, K[1:]):
            if a[0] >= y >= b[0]: t = (a[0] - y) / (a[0] - b[0]); return [p + (q - p) * t for p, q in zip(a, b)]
    m = max(4, round((top - low - 6) / step)); ys = [top] + [top - 3 - i * (top - low - 5) / m for i in range(m + 1)] + [low + .8, low]
    rings = []
    for y in ys:
        _, b, f, w, p = at(max(low, min(top, y))); sl = slope * min(1, max(0, -y) / 8); g = 0
        if groove[0] and groove[2] < y < groove[1]: g = groove[0] * math.cos((y - groove[1]) / groove[3] * 2 * math.pi)
        c, h = (f + b) / 2, (f - b) / 2
        rings.append([(u, c + v - g * max(0, v / h) ** 2, y + v * sl * .55) for u, v in super_ring(0, 0, w, h, p, n)])
    o = loft(rings, mat)
    if tex:
        me = o.data; me.materials.append(material(tex)); edge and me.materials.append(material(edge)); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); rows = len(ys) - 1; lo, hi = panel[0], rows + panel[1]
        for a, b in ((-arc, arc), (n // 2 - arc, n // 2 + arc)):
            pick = [q for q in bm.faces if len(q.verts) == 4 and q.index < rows * n and lo <= q.index // n < hi and any(a <= k < b for k in (q.index % n, q.index % n - n))]
            r = bmesh.ops.inset_region(bm, faces=pick, thickness=rim, depth=out, use_even_offset=True, use_boundary=True)
            if edge:
                for q in r['faces']: q.material_index = 2
            for q in pick: q.material_index = 1
        bm.to_mesh(me); bm.free()
    return o

# ---------- ornaments ----------
def curve(P, n=6, closed=False):
    """Smooth line through points."""
    P = [Vector(p) for p in P]; N = len(P); out = []
    for i in range(N if closed else N - 1):
        a, b, c, d = (P[(i + k) % N] if closed else P[max(0, min(N - 1, i + k))] for k in (-1, 0, 1, 2))
        for j in range(n): t = j / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out if closed else out + [P[-1]]
def band(P, wide, w, t, mat, closed=False):
    """Flat ribbon along points (x, y, f). wide: direction of its width (or one per point); w: width or function of 0..1."""
    P = [Vector((p[0], p[2], p[1])) for p in P]; n = len(P); W = wide if isinstance(wide, list) else [wide] * n; rings = []
    for i, p in enumerate(P):
        T = (P[(i + 1) % n if closed else min(n - 1, i + 1)] - P[i - 1 if closed else max(0, i - 1)]).normalized(); S = Vector((W[i][0], W[i][2], W[i][1])); S = (S - T * S.dot(T)).normalized(); U = T.cross(S)
        q = (w(i / (n - 1)) if callable(w) else w) / 2; rings.append([p + S * a * q + U * b * t / 2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    return loft(rings + ([rings[0]] if closed else []), mat, cap=not closed)
def bow(x, y, f, s=1, mat='ribbon', side=-1, tails=True):
    """Tied ribbon lying against the side of a gun (side: -1 left, +1 right). s = 1: about 34 mm wide."""
    o = []; X = lambda d: side * d
    for k in (-1, 1):
        loop = curve([(X(1.5), 0, 0), (X(4.6), 4.2, k * 6), (X(6.2), 5.4, k * 13), (X(4.2), 1.0, k * 16.5), (X(2.0), -2.6, k * 12.5), (X(1.6), -1.6, k * 5)], 4, True)
        o.append(band(loop, (.25 * side, 1, .25 * k), 6.4, .7, mat, True))
        if tails: o.append(band(curve([(X(1.6), 0, 0), (X(2.6), -6, k * 4.2), (X(1.7), -12.5, k * 6), (X(2.6), -19, k * 10)], 4), (0, .2, 1), lambda t: 4.6 + 1.8 * t, .7, mat))
    o.append(move(box(0, 0, 0, 4.4, 5.6, 5.4, mat, 1.2, 2, 1.4), X(3)))
    o = join(o); o.data.transform(Matrix.Scale(s, 4)); return move(o, x, f, y)
def bell(x, y, f, r=8, mat='gold', tilt=0):
    """Sleigh bell hanging from (x, y, f): two half shells with a rim, slot and holes, on a wire ring."""
    p = [(-r, 0)] + [(-math.cos(a) * r, math.sin(a) * r) for a in (i / 5 * math.pi / 2 for i in range(1, 5))] + [(-r * .09, r), (-r * .07, r * 1.1), (r * .07, r * 1.1), (r * .09, r)] + [(math.sin(a) * r, math.cos(a) * r) for a in (i / 5 * math.pi / 2 for i in range(1, 5))] + [(r, 0)]
    b = move(lathe(p, mat, seg=20), rx=90)
    inner = move(lathe([(-r * .9, 0), (-r * .6, r * .66), (0, r * .88), (r * .6, r * .66), (r * .9, 0)], 'dark', seg=14), rx=90)
    b = cut(b, inner, box(0, -r, 0, r * .22, r * 1.5, r * 3, mat), *[pin(k * r * .3, k * r * 2, -r * .28, 0, r * .17, mat, 12, 0) for k in (-1, 1)])
    top = lathe([(r * .92, 0), (r * .92, r * .34), (r * 1.12, r * .3), (r * 1.18, 0)], mat, seg=14); move(top, rx=90)
    eye = wire([(math.cos(a) * r * .26, r * 1.36 + math.sin(a) * r * .26, 0) for a in (i / 8 * 2 * math.pi for i in range(8))], r * .075, mat, 6, 2, True)
    ball = move(lathe([(-r * .26, 0), (-r * .13, r * .23), (r * .13, r * .23), (r * .26, 0)], 'darkSteel', seg=8), 0, 0, -r * .5)
    o = join([b, top, eye, ball]); return move(o, x, f, y - r * 1.6, rx=tilt)
def flake(r, w, d, mat, kind=0):
    """Six-armed snowflake, flat, in the plane seen from the side (forward, up), d thick, centred on the origin."""
    arm = []
    def bar(a, b, wd):
        v = Vector((b[0] - a[0], b[1] - a[1])).normalized() * wd / 2; n = Vector((-v.y, v.x))
        return slab([(a[0] + n.x, a[1] + n.y), (a[0] - n.x, a[1] - n.y), (b[0] - n.x, b[1] - n.y), (b[0] + v.x * .8, b[1] + v.y * .8), (b[0] + n.x, b[1] + n.y)], d, mat)
    arm.append(bar((0, 0), (0, r), w))
    for h, l in (((.42, .3), (.68, .26)) if kind == 0 else ((.34, .2), (.55, .3), (.78, .17))):
        for s in (-1, 1): arm.append(bar((0, r * h), (s * r * l * .87, r * h + r * l * .5), w * .82))
    a = union(arm[0], *arm[1:]); out = [a] + [move(copy(a), rx=i * 60) for i in range(1, 6)]
    hub = slab(ngon(6, r * .2, 0, 0, math.pi / 6), d, mat); return union(hub, *out)

# ---------- shapes for the light versions ----------
def striped(sec, f0, f1, period, starts, a='candyRed', b='cream', cy=0, share=.5):
    """Tube with real candy stripes: every side of the outline is split along slanted lines."""
    bm = bmesh.new(); n = len(sec); ang = [math.atan2(x, y - cy) / (2 * math.pi) for x, y in sec]; V = {}
    def vert(i, f):
        k = (i % n, round(f, 3))
        if k not in V: V[k] = bm.verts.new((sec[i % n][0], f, sec[i % n][1]))
        return V[k]
    for i in range(n):
        a0, a1 = ang[i], ang[(i + 1) % n]
        if a1 - a0 > .5: a1 -= 1
        if a1 - a0 < -.5: a1 += 1
        at = lambda u, q: max(f0, min(f1, (u - q * starts) * period))
        for j in range(int(f0 / period) - starts - 2, int(f1 / period) + starts + 2):
            for c, (u0, u1) in enumerate(((j, j + share), (j + share, j + 1))):
                L = [(i, at(u0, a0)), (i + 1, at(u0, a1)), (i + 1, at(u1, a1)), (i, at(u1, a0))]
                vs = []
                for p in L:
                    v = vert(*p)
                    if v not in vs: vs.append(v)
                if len(vs) > 2:
                    try: bm.faces.new(vs).material_index = c
                    except ValueError: pass
    o = new_obj(bm, a); o.data.materials.append(material(b)); return o

# ---------- baking ----------
def mask_shader(N, L, name):
    """Red: open to the sky (occlusion). Green: outer edges, where paint wears off. Blue: tight corners, where dirt sits."""
    def ao(dist, inside=False, k=6):
        a = N.new('ShaderNodeAmbientOcclusion'); a.samples = k; a.inside = inside; a.inputs['Distance'].default_value = dist; return a.outputs['AO']
    far, near, ins = ao(45, k=10), ao(3.2, k=8), ao(2.4, True, 8)
    def m(op, a, b, c=None):
        q = N.new('ShaderNodeMath'); q.operation = op; q.use_clamp = True
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: L.new(v, q.inputs[i])
        return q.outputs[0]
    edge = m('MULTIPLY', m('MULTIPLY_ADD', ins, -2.4, 2.4), m('MULTIPLY_ADD', near, 3.0, -1.9))
    cc = N.new('ShaderNodeCombineColor')
    for s, i in ((far, 0), (edge, 1), (near, 2)): L.new(s, cc.inputs[i])
    e = N.new('ShaderNodeEmission'); L.new(cc.outputs[0], e.inputs[0]); return e.outputs[0]
ROUND = dict(default=.8)
def normal_shader(N, L, name):
    """Rounded edges and soft joints that would cost far too many triangles as real shapes."""
    v = N.new('ShaderNodeBevel'); v.samples = 8; v.inputs['Radius'].default_value = ROUND.get(name, ROUND['default'])
    b = N.new('ShaderNodeBsdfDiffuse'); L.new(v.outputs[0], b.inputs['Normal']); return b.outputs[0]
def tight(objs, size, gap=1.7):
    """Packs the layout again, closer together: gap texels round every piece. About a sixth more detail for the same picture."""
    k = uv_width(objs)
    for q in (1.15, None):
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; q = q or 1.0
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='ADD', margin=gap / size / q, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    n = uv_width(objs); log('packed closer: one picture covers %.0f mm, was %.0f' % (n, k))
def uv_width(objs):
    """How many millimetres of gun one picture width covers."""
    A = B = 0
    for o in objs:
        uv = o.data.uv_layers[0].data
        for p in o.data.polygons: a, b, c = (uv[l].uv for l in p.loop_indices); B += abs((b - a).cross(c - a)) / 2; A += p.area
    return math.sqrt(A / B)

def flat_shader(N, L, name):
    e = N.new('ShaderNodeEmission'); return e.outputs[0]
def fill(img, cover):
    """Lets the empty space between the pieces take the colour of its neighbours: no hard borders, so a much smaller file and no bleeding at a distance."""
    n = img.size[0]; get = lambda i: np.array(i.pixels[:], 'f4').reshape(n, n, 4)
    a, w = get(img)[..., :3], (get(cover)[..., :1] > .5).astype('f4'); levels = []; c, k = a * w, w
    while c.shape[0] > 1: levels.append((c, k)); c = c.reshape(c.shape[0] // 2, 2, -1, 2, 3).sum((1, 3)); k = k.reshape(k.shape[0] // 2, 2, -1, 2, 1).sum((1, 3)); m = np.maximum(k, 1); c, k = c / m, np.minimum(k, 1)
    low = c / np.maximum(k, 1e-6)
    for c, k in levels[::-1]: up = low.repeat(2, 0).repeat(2, 1); up = (up + np.roll(up, 1, 0) + np.roll(up, 1, 1) + np.roll(up, (1, 1), (0, 1))) / 4; low = c / np.maximum(k, 1e-6) * k + up * (1 - k)
    out = np.ones((n, n, 4), 'f4'); out[..., :3] = low; img.pixels[:] = out.ravel(); img.update()

def pack(path):
    """Rewrites a .glb with small numbers: position in 16 bits (metres, steps of 0.03 mm), normal in 8, texture place in 16."""
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); B = raw[28 + n:]
    T = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def read(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); k = W[a['type']]
        return np.frombuffer(B, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    out, views, acc, blob = [], [], [], b''
    def put(arr, comp, typ, norm, target, stride=0, extra=None):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); v = dict(buffer=0, byteOffset=len(blob), byteLength=arr.nbytes, target=target)
        if stride: v['byteStride'] = stride
        views.append(v); blob += arr.tobytes(); a = dict(bufferView=len(views) - 1, componentType=comp, count=len(arr), type=typ, **({'normalized': True} if norm else {}), **(extra or {})); acc.append(a); return len(acc) - 1
    verts = 0
    for me in J['meshes']:
        for p in me['primitives']:
            A = p['attributes']; new = {}; P = read(A['POSITION']); verts += len(P); assert abs(P).max() < 1, 'a gun must fit in one metre around its grip'
            q = np.zeros((len(P), 4), 'i2'); q[:, :3] = np.round(P * 32767); new['POSITION'] = put(q, 5122, 'VEC3', True, 34962, 8, dict(min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist()))
            N = read(A['NORMAL']); q = np.zeros((len(N), 4), 'i1'); q[:, :3] = np.round(N * 127); new['NORMAL'] = put(q, 5120, 'VEC3', True, 34962, 4)
            if 'TEXCOORD_0' in A: U = np.clip(read(A['TEXCOORD_0']), 0, 1); new['TEXCOORD_0'] = put(np.round(U * 65535).astype('u2'), 5123, 'VEC2', True, 34962, 4)
            I = read(p['indices']); big = I.max() > 65534; p['indices'] = put(I.astype('u4' if big else 'u2').ravel()[:, None], 5125 if big else 5123, 'SCALAR', False, 34963); p['attributes'] = new
    J.update(accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'])
    for m in J['materials']: m.pop('extensions', None); m.pop('pbrMetallicRoughness', None)
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); blob += b'\0' * (-len(blob) % 4)
    open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(j) + len(blob)) + struct.pack('<I', len(j)) + b'JSON' + j + struct.pack('<I', len(blob)) + b'BIN\0' + blob)
    log('packed', os.path.basename(path), os.path.getsize(path) // 1024, 'kB,', verts, 'points')

def cull(o, rays=44):
    """Removes triangles nobody can ever see: from spots 5 mm apart on each, not one straight line reaches the open air."""
    from mathutils.bvhtree import BVHTree
    me = o.data; T = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices[:] for p in me.polygons], epsilon=0); dirs = []
    for i in range(rays): z = 1 - (i + .5) / rays * .97; a = i * 2.39996; q = math.sqrt(1 - z * z); dirs.append(Vector((math.cos(a) * q, math.sin(a) * q, z)))
    dead = []
    for p in me.polygons:
        n = p.normal; R = n.to_track_quat('Z', 'Y').to_matrix(); V = [me.vertices[i].co for i in p.vertices]; c = p.center; D = [R @ d for d in dirs]; spots = [c] + [c.lerp(v, .9) for v in V]
        k = min(24, int(max((V[i] - V[i - 1]).length for i in range(3)) / 5))
        if k > 1: spots += [c.lerp(V[0] + (V[1] - V[0]) * (i / k) + (V[2] - V[0]) * (j / k), .97) for i in range(k + 1) for j in range(k + 1 - i)]
        if not any(T.ray_cast(s + n * .02, d, 400)[0] is None for s in spots for d in D): dead.append(p.index)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in dead], context='FACES'); bm.to_mesh(me); bm.free(); return len(dead)

def report(fns):
    for fn in fns:
        for i, q in enumerate(fn()):
            bm = bmesh.new(); bm.from_mesh(q.data); bad = [[tuple(round(c, 1) for c in v.co) for v in e.verts] for e in bm.edges if len(e.link_faces) != 2]; bm.free(); t = tris(q)
            if bad or t > 500: log(fn.__name__, i, t, 'triangles', 'open edges %d %s' % (len(bad), bad[:2]) if bad else '')

def travel(parts, moves, against='body', steps=12):
    """Moves each part through its whole path and says where it passes through solid metal. moves: {part: fn(0..1) -> 4x4 matrix}."""
    from mathutils.bvhtree import BVHTree
    from collections import Counter
    def tree(o, M):
        me = o.data; return BVHTree.FromPolygons([M @ v.co for v in me.vertices], [p.vertices[:] for p in me.polygons], epsilon=0)
    byname = {o.name.split('.')[0]: o for o in parts}; fixed = {n: tree(o, Matrix.Identity(4)) for n, o in byname.items()}
    for n, fn in moves.items():
        o = byname[n]
        for other, T in fixed.items():
            if other == n: continue
            hit = []
            for i in range(steps + 1):
                t = i / steps; M = fn(t); A = tree(o, M); H = A.overlap(T)
                if H: ps = [M @ o.data.polygons[a].center for a, _ in H]; c = Counter(o.data.materials[o.data.polygons[a].material_index].name for a, _ in H); lo = [round(min(p[k] for p in ps)) for k in range(3)]; hi = [round(max(p[k] for p in ps)) for k in range(3)]; hit.append((round(t, 2), len(H), lo, hi, dict(c)))
            log('travel', n, 'against', other + ':', 'free' if not hit else f'{len(hit)} of {steps + 1} places touch'); [log('      ', h) for h in (hit[:1] + hit[len(hit) // 2:len(hit) // 2 + 1] + hit[-1:] if hit else [])]
def slide(f=0, y=0, x=0): return lambda t: Matrix.Translation((x * t, f * t, y * t))

def paintwork(id, name, objs, size, samples, T, lite=False):
    """Bakes the pictures of one model: colour, orm (occlusion, roughness, metal) and normal."""
    # first where edges, corners and shade are; then the surfaces, which use that to decide where they wear and where dirt sits
    k = 1 if lite else size / 2048; new = lambda n, data=True, c=(0, 0, 0, 1): image(n, size, data, c); mask, cover = new('mask', c=(1, 0, 1, 1)), new('cover')
    bake(objs, mask, 'EMIT', mask_shader, samples[0] if k >= 1 else 24, 1); bake(objs, cover, 'EMIT', flat_shader, 1, 1); fill(mask, cover)
    mm = uv_width(objs); skin = gun_surfaces.Skin(id, mask, mm, lite); log('one texel is %.2f mm' % (mm / size), 'places', skin.spots)
    col, orm, nor = new('color', False), new('orm'), new('normal', c=(.5, .5, 1, 1))
    bake(objs, col, 'EMIT', skin.colour, 8, 1); bake(objs, orm, 'EMIT', skin.orm, 8, 1); bake(objs, nor, 'NORMAL', skin.normal(lambda n: ROUND.get(n, ROUND['default'])), samples[1] if k >= 1 else 16, 1)
    for n, q in (('color', col), ('orm', orm), ('normal', nor)): fill(q, cover); save_image(q, os.path.join(T, f'{name}-{n}.png'))

def run(id, parts, lite, share, sections=(), moves=None, size=2048, sharp=48, uv=72, samples=(96, 40), preview=None, home=None):
    """home: { part: mm } for parts that were spread out along f for baking; they are moved back before they are saved."""
    reset()
    if 'count' in ARGS: report(sections); report([lambda: lite()] if 'lite' in ARGS else []);
    if 'count' in ARGS and 'travel' not in ARGS: return
    objs = []
    if 'liteonly' not in ARGS:
        for n, fn in parts.items():
            if OPT.get('only') and n not in OPT['only'].split(','): continue
            o = finish(join(fn(), n), sharp); objs.append(o); log(n, tris(o), 'triangles', bounds(o))
        log('total', sum(tris(o) for o in objs), 'triangles')
        if moves: travel(objs, moves)
    if 'bake' in ARGS:
        T = os.path.join(HERE, 'out'); os.makedirs(T, exist_ok=True)
        if 'liteonly' not in ARGS:
            log('hidden triangles removed:', {o.name: cull(o) for o in objs}, 'left', sum(tris(o) for o in objs))
            size = int(OPT.get('size', size)); unwrap(objs, share, angle=uv, margin=3.0 / size); tight(objs, size)
            for o in objs: o.modifiers.new('t', 'TRIANGULATE'); apply(o)
            paintwork(id, id, objs, size, samples, T)
            [move(o, 0, -home.get(o.name, 0)) for o in objs if home]
            p = os.path.join(T, id + '.glb'); export(objs, p, False); pack(p)
        if lite:
            reset(); o = join(lite(), 'gun-lite'); finish(o, 30); log('light version', tris(o), 'triangles', bounds(o)); small = 512
            unwrap([o], None, angle=66, margin=2 / small); tight([o], small, 1.2); o.modifiers.new('t', 'TRIANGULATE'); apply(o); paintwork(id, id + '-lite', [o], small, (64, 24), T, True); p = os.path.join(T, id + '-lite.glb'); export([o], p, False); pack(p)
