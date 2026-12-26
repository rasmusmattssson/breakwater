# Fur, wool and beards for the film's figures. Real strands are laid on the body, combed along a direction field, and baked down into its texture.
# On top come locks: narrow bent strips of the same skin, lifted off it, so the outline is hairy and not smooth. They read the picture right under them.
from intro_bake import *
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def verts(o): n = len(o.data.vertices); a = np.empty(n * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def vnorm(o): n = len(o.data.vertices); a = np.empty(n * 3); o.data.vertices.foreach_get('normal', a); return a.reshape(-1, 3)
class Skin:
    """A triangle mesh that can be asked for random points, nearest points and picture places."""
    def __init__(s, o):
        me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); s.o = o; s.V, s.N = verts(o), vnorm(o); f = np.empty(n * 3, int); me.loop_triangles.foreach_get('vertices', f); s.F = f.reshape(-1, 3); l = np.empty(n * 3, int); me.loop_triangles.foreach_get('loops', l); l = l.reshape(-1, 3)
        s.U = None
        if me.uv_layers: u = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); s.U = u.reshape(-1, 2)[l]
        a, b, c = (s.V[s.F[:, i]] for i in range(3)); s.A = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2; s.tree = BVHTree.FromPolygons(s.V.tolist(), s.F.tolist())
    def scatter(s, n, rng, weight=None):
        """n points spread evenly (weight: function of place, 0..1). -> places, normals"""
        w = s.A / s.A.sum(); f = rng.choice(len(w), int(n), p=w); r = rng.random((len(f), 2)); r[r.sum(1) > 1] = 1 - r[r.sum(1) > 1]; b = np.c_[1 - r.sum(1), r]; T = s.F[f]; P = (s.V[T] * b[..., None]).sum(1); N = unit((s.N[T] * b[..., None]).sum(1))
        if weight is not None: k = rng.random(len(P)) < weight(P, N); P, N = P[k], N[k]
        return P, N
    def near(s, p):
        q, n, i, d = s.tree.find_nearest(Vector(p)); a, b, c = (s.V[k] for k in s.F[i]); q = np.array(q); v0, v1, v2 = b - a, c - a, q - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; k = d00 * d11 - d01 * d01 or 1e-12; v = (d11 * d20 - d01 * d21) / k; w = (d00 * d21 - d01 * d20) / k; B = np.clip([1 - v - w, v, w], 0, 1); B /= B.sum()
        return q, (s.N[s.F[i]] * B[:, None]).sum(0), i, (s.U[i] * B[:, None]).sum(0)
def tangent(D, N): return unit(D - N * (D * N).sum(-1, keepdims=True))
def wander(P, f, seed): return np.stack([arr([noise.noise(Vector(p * f) + Vector((seed + k * 9.1, k * 4.7, 0))) for p in P]) for k in range(2)], 1)
def strands(P, N, D, L, W, lift, color, rng, segs=4, messy=.18, droop=.0, clump=0., curl=0., fan=None):
    """Ribbons with a raised middle. L length, W width, lift angle at the root (radians), droop: how much gravity bends them. color: (n, 3). -> object with colour and height along the hair"""
    n = len(P); one = lambda x: np.broadcast_to(arr(x), (n,)).copy(); L, W, lift, droop = one(L), one(W), one(lift), one(droop); D = tangent(D, N); S = np.cross(D, N); a = rng.normal(0, messy, n); D = D * np.cos(a)[:, None] + S * np.sin(a)[:, None]
    if clump: w = wander(P, clump, 3.) ; D = tangent(D + S * w[:, :1] * .8, N)
    lift = lift * rng.uniform(.6, 1.4, n); C = [P]; dirs = []; p = P.copy(); cw = rng.uniform(-1, 1, n)
    for j in range(segs):
        t = (j + .5) / segs; e = lift * (1 - 1.1 * t); d = unit(D * np.cos(e)[:, None] + N * np.sin(e)[:, None] + np.array([0, 0, -1.]) * (droop * t)[:, None] + np.cross(D, N) * (np.sin(cw * 6 + t * 5) * curl)[:, None]); dirs.append(d); p = p + d * (L / segs)[:, None]; C.append(p)
    dirs.append(dirs[-1]); V, prof = [], np.array([1., .95, .8, .55, .12]) if segs == 4 else np.interp(np.linspace(0, 1, segs + 1), [0, .5, 1], [1, .85, .12])
    roll = rng.normal(0, .5, n)
    for c, d, k in zip(C, dirs, prof): s = unit(np.cross(d, N)); u = unit(np.cross(s, d)); s2 = s * np.cos(roll)[:, None] + u * np.sin(roll)[:, None]; w = (W * k / 2)[:, None]; V.append(np.stack([c - s2 * w, c + u * w * .8, c + s2 * w], 1))
    V = np.stack(V, 1); m = segs + 1; idx = np.arange(n * m * 3).reshape(n, m, 3); a, b, c, d = idx[:, :-1, :-1], idx[:, 1:, :-1], idx[:, 1:, 1:], idx[:, :-1, 1:]; F = np.stack([a, d, c, b], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('hair'); X = V.reshape(-1, 3); me.vertices.add(len(X)); me.vertices.foreach_set('co', X.astype('f4').ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype('i4')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype='i4')); me.polygons.foreach_set('loop_total', np.full(len(F), 4, 'i4')); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    t = np.broadcast_to(np.linspace(0, 1, m)[None, :, None], (n, m, 3)); c = np.concatenate([np.broadcast_to(arr(color)[:, None, None, :], (n, m, 3, 3)), t[..., None]], -1).reshape(-1, 4); A = me.attributes.new('hair', 'FLOAT_COLOR', 'POINT'); A.data.foreach_set('color', c.astype('f4').ravel()); r = me.attributes.new('rnd', 'FLOAT', 'POINT'); r.data.foreach_set('value', np.repeat(rng.random(n), m * 3).astype('f4'))
    o = bpy.data.objects.new('hair', me); bpy.context.collection.objects.link(o); return o
def hair_material(kind, rough=.62, root=.42, sheen=.0):
    """kind color | orm | normal. Roots lie in the shade of the others."""
    m = bpy.data.materials.new('hair-' + kind); m.use_nodes = True; a = photo.node(m, 'Attribute', attribute_name='hair'); t = a.outputs['Alpha']; r = photo.node(m, 'Attribute', attribute_name='rnd').outputs['Fac']; M = lambda *q: photo.math(m, *q)
    if kind == 'color': k = M('ADD', root, M('MULTIPLY', t, 1.12 - root)); k = M('MULTIPLY', k, M('ADD', .72, M('MULTIPLY', r, .56))); emit(m, photo.vec(m, 'SCALE', a.outputs['Color'], k))
    elif kind == 'orm': ao = photo.node(m, 'AmbientOcclusion', {'Distance': .02}, samples=8).outputs['AO']; emit(m, photo.node(m, 'CombineColor', {0: M('MULTIPLY', M('ADD', .45, M('MULTIPLY', ao, .55)), M('ADD', .6, M('MULTIPLY', t, .4))), 1: M('ADD', rough - .10, M('MULTIPLY', r, .22)), 2: 0.}).outputs[0])
    return m
def bake_strands(name, body, hairs, size, far=.045, samples=(12, 12, 8), base=None, rough=.62, root=.42):
    """Pictures <name>-color, -orm, -normal of the strands as seen from outside the body. base: linear colour under them."""
    out = os.path.join(TMP, name); fast = 'draft' in sys.argv; cover = coverage(body, size); hid = [q for q in bpy.context.scene.objects if q.type == 'MESH' and q not in hairs and q is not body]; was = [q.hide_render for q in hid]; [setattr(q, 'hide_render', True) for q in hid]; tgt = bpy.data.materials.new('target'); tgt.use_nodes = True; keep = list(body.data.materials); body.data.materials.clear(); body.data.materials.append(tgt)
    for kind, n in zip(('color', 'orm', 'normal'), samples):
        img = image(f'{name}-{kind}', size, kind != 'color', (*(base or (.1, .07, .05)), 1) if kind == 'color' else (.5, rough, 0, 1) if kind == 'orm' else (.5, .5, 1, 1)); m = hair_material(kind, rough, root)
        for h in hairs: h.data.materials.clear(); h.data.materials.append(m)
        s = gpu(4 if fast else n); b = s.render.bake; b.use_selected_to_active = True; b.cage_extrusion = far; b.max_ray_distance = far * 1.6; b.use_clear = False; b.margin = 1; b.normal_space = 'TANGENT'; nt = tgt.node_tree; t = nt.nodes.get('TARGET') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'TARGET'; t.image = img; nt.nodes.active = t; body.data.uv_layers.active_index = 0; body.data.uv_layers[0].active_render = True
        for go in range(4):
            bpy.ops.object.select_all(action='DESELECT'); [h.select_set(True) for h in hairs]; body.select_set(True); bpy.context.view_layer.objects.active = body; bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False, margin=1, use_selected_to_active=True, cage_extrusion=far, max_ray_distance=far * 1.6); a = read(img)
            if (a[..., :3][cover[..., 0] > .5].sum(-1) < 1e-5).mean() < .5: break
            log('black picture, once more', img.name)
        write(img, spread_colour(a, cover)); save_image(img, f'{out}-{kind}.png'); log('baked strands', name, kind)
    b.use_selected_to_active = False; body.data.materials.clear(); [body.data.materials.append(q) for q in keep]; [setattr(q, 'hide_render', w) for q, w in zip(hid, was)]
def locks(skin, P, N, D, L, W, lift, rng, mat, segs=3, droop=0., messy=.2, soft=.72, curl=0.):
    """Lifted strips of the skin. -> object, normals to use, root of every point"""
    n = len(P); one = lambda x: np.broadcast_to(arr(x), (n,)).copy(); L, W, lift, droop = one(L) * rng.uniform(.65, 1.3, n), one(W) * rng.uniform(.7, 1.3, n), one(lift) * rng.uniform(.5, 1.5, n), one(droop); D = tangent(D, N); S = np.cross(D, N); a = rng.normal(0, messy, n); D = D * np.cos(a)[:, None] + S * np.sin(a)[:, None]; cw = rng.uniform(-1, 1, n)
    prof = np.interp(np.linspace(0, 1, segs + 1), [0, .35, .75, 1], [.75, 1, .62, .04]); V, F, U, NN, RR = [], [], [], [], []
    for i in range(n):
        p = P[i] - N[i] * .002; d0, n0 = D[i], N[i]; q, qn, f0, uv = skin.near(P[i]); base = len(V); u0 = uv; q0 = P[i]; mm = None
        for j in range(segs + 1):
            t = j / segs; e = lift[i] * (1 - .9 * t); d = d0 * math.cos(e) + n0 * math.sin(e) + np.array([0, 0, -1.]) * droop[i] * t + np.cross(d0, n0) * math.sin(cw[i] * 6 + t * 5) * curl; d /= np.linalg.norm(d); s = np.cross(d, n0); s /= max(1e-9, np.linalg.norm(s)); up = np.cross(s, d); w = W[i] * prof[j] / 2
            for k, h in ((-1, 0), (0, .42), (1, 0)):
                if j == segs and k != 0: continue
                x = p + s * k * w + up * h * w; V.append(x); m = up * .55 + s * k * .75; m /= np.linalg.norm(m); NN.append(unit(n0 * soft + m * (1 - soft))); RR.append(P[i]); y = q0 + d0 * L[i] * t * .8 + s * k * w; h_, _, f, v = skin.near(y)
                if np.linalg.norm(v - u0) > (L[i] + W[i]) * skin.scale * 1.6: v = u0 + (v - u0) * 0 + np.array([.0004 * k, .0004 * j])
                U.append(v)
            if j: a_ = base + (j - 1) * 3; F += [[a_, a_ + 1, a_ + 3], [a_ + 1, a_ + 2, a_ + 3]] if j == segs else [[a_, a_ + 1, a_ + 4, a_ + 3], [a_ + 1, a_ + 2, a_ + 5, a_ + 4]]
            p = p + d * L[i] / segs
    F = [f[::-1] for f in F]; vi = np.concatenate([np.array(f) for f in F]); u = arr(U)[vi]; o = make(arr(V), F, {k: u for k in ('uv', 'g', 'gb', 'gw')}, mat, smooth_=True); return o, arr(NN), arr(RR)
def picture_scale(skin): e = skin.V[skin.F[:, 1]] - skin.V[skin.F[:, 0]]; u = skin.U[:, 1] - skin.U[:, 0]; skin.scale = float(np.median(np.linalg.norm(u, axis=1) / np.maximum(np.linalg.norm(e, axis=1), 1e-9))); return skin
def half(o):
    """Keeps the right side (x > 0) and closes nothing: the other side is its mirror image."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    for v in bm.verts:
        if abs(v.co.x) < 2e-4: v.co.x = 0
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(o.data); bm.free(); o.data.update(); return o
def corner_normals(o, N=None):
    """Remembers the normals of a part (its own with sharp edges, or one per point) so they survive the joining."""
    me = o.data; n = len(me.loops)
    if N is None: a = np.empty(n * 3, 'f4'); me.corner_normals.foreach_get('vector', a)
    else: vi = np.empty(n, int); me.loops.foreach_get('vertex_index', vi); a = arr(N)[vi].astype('f4').ravel()
    k = me.attributes.get('cn') or me.attributes.new('cn', 'FLOAT_VECTOR', 'CORNER'); k.data.foreach_set('vector', a); return o
def whole(o):
    """Half a body and its mirror image, welded along the middle."""
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); c.data.transform(MIRROR); c.data.flip_normals(); o = join([o, c]); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if abs(v.co.x) < 1e-4], dist=1e-4); bm.to_mesh(o.data); bm.free(); o.data.update(); return o
def one_mesh(objs, name, keep=1):
    """Joins parts that carry 'cn' and gives the result those normals. Only the first map stays."""
    o = join(objs, name); me = o.data; n = len(me.loops); a = np.empty(n * 3, 'f4'); me.attributes['cn'].data.foreach_get('vector', a); a = unit(a.reshape(-1, 3)); me.attributes.remove(me.attributes['cn'])
    while len(me.uv_layers) > keep: me.uv_layers.remove(me.uv_layers[-1])
    for k in ('rnd', 'hair'):
        if k in me.attributes: me.attributes.remove(me.attributes[k])
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool)); me.normals_split_custom_set(a.tolist()); return o
def by_root(o, arm, reach, only, soft, roots):
    """Binds every point as if it sat at its root, so a lock never stretches."""
    was = verts(o); o.data.vertices.foreach_set('co', roots.astype('f4').ravel()); o.data.update(); bind(o, arm, reach, only, soft); o.data.vertices.foreach_set('co', was.astype('f4').ravel()); o.data.update(); return o
