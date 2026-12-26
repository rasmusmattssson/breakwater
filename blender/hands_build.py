# The whole arm: fine model, light model, baked pictures.   blender -b --factory-startup -P blender/hands_build.py -- [clay=eye,back] [bake=mask,normal,zone size=1024] [export] [sleeve=c]
# Used through blender/hands-bake.sh. Budget: 20,000 triangles per arm once the game has grown the fur (it adds 3,500).
# Four pictures: mask (shade, tone, ridges), normal, zone (leather, pads, knit) and surface (light and dark, roughness, small shade) from the photo materials.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hands_kit import *
import photo

for k, v in {'sleeve': (0x28609f, .8, 0), 'cap': (0x28609f, .8, 0), 'fur': (0xeef3f7, .9, 0)}.items(): look(k, *v)
TAG = OPT.get('sleeve', '')
SHARE = {'glove': 1.0, 'sleeve': .60, 'strap': 1.0, 'brass': .85}
CAGE = {'glove': (.0022, .006), 'sleeve': (.007, .018), 'strap': (.0015, .004), 'brass': (.0010, .003)}
AO = {'glove': .013, 'sleeve': .045, 'strap': .012, 'brass': .006}

def light_glove(count=10600):
    V, F = base(.0014); F = F[V[F][:, :, 2].max(1) < .0480]; used = np.unique(F); re = np.full(len(V), -1); re[used] = np.arange(len(used)); hi = mesh('glove', V[used], re[F], 'glove'); m = hi.modifiers.new('s', 'SMOOTH'); m.iterations = 3
    hi.modifiers.new('t', 'TRIANGULATE'); apply(hi); m = hi.modifiers.new('d', 'DECIMATE'); m.ratio = count / tris(hi); m.use_collapse_triangulate = True; apply(hi); charts(hi); log('light glove', tris(hi)); return hi
def charts(o):
    """Cuts the glove into a back and a palm half along the sewn seams and lays them flat."""
    me = o.data; P = points(o); K = H.places(P)['K']; T = np.array([p.vertices[:] for p in me.polygons]); side = K[T].mean(1) > 0; E = {}
    for i, t in enumerate(T):
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): E.setdefault((min(a, b), max(a, b)), []).append(i)
    nb = [[] for _ in T]
    for f in E.values():
        if len(f) == 2: nb[f[0]].append(f[1]); nb[f[1]].append(f[0])
    for _ in range(4): side = np.array([sum([side[j] for j in nb[i]], side[i] * 1.01) > (len(nb[i]) + 1) / 2 for i in range(len(T))])
    while True:                                                                 # small patches join what surrounds them
        seen = np.full(len(T), -1); n = 0; size = []
        for i in range(len(T)):
            if seen[i] >= 0: continue
            q = [i]; seen[i] = n; c = 0
            while q:
                j = q.pop(); c += 1
                for k in nb[j]:
                    if seen[k] < 0 and side[k] == side[i]: seen[k] = n; q.append(k)
            size.append(c); n += 1
        small = np.array(size)[seen] < 60
        if not small.any() or n < 3: break
        side = np.where(small, ~side, side)
    log('glove charts', size)
    bm = bmesh.new(); bm.from_mesh(me); bm.edges.ensure_lookup_table()
    for e in bm.edges: f = e.link_faces; e.seam = bool(len(f) == 2 and side[f[0].index] != side[f[1].index])
    bm.to_mesh(me); bm.free(); me.uv_layers.new(name='bake'); only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', fill_holes=True, iterations=60, margin=0); bpy.ops.object.mode_set(mode='OBJECT')
def only(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]
def smart(o, angle=55):
    o.data.uv_layers.new(name='bake'); only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
def even(o):
    """Texture measured in metres on every chart, times the share the piece deserves."""
    me = o.data; uv = me.uv_layers['bake'].data
    for isl in islands(me):
        A = U = 0
        for p in isl: q = me.polygons[p]; a, b, c = (uv[l].uv for l in q.loop_indices); A += q.area; U += abs((b - a).cross(c - a)) / 2
        k = math.sqrt(A / max(U, 1e-12)) * SHARE[o.name.split('.')[0]]
        for p in isl:
            for l in me.polygons[p].loop_indices: uv[l].uv = uv[l].uv * k
def build():
    fine = 'bake' in OPT or 'clay' in OPT; P = {}
    g = light_glove(); add_weights(g); P['glove'] = [g, []]
    sl = sleeve_light(TAG, 4300); P['sleeve'] = [sl, []]; group(sl, sleeve_weights)
    kit = [(k, k.data.materials[0].name) for k in strap(False)]; st_, br = [join([k for k, m in part], n) for n, part in [(n, [q for q in kit if q[1] == n]) for n in ('strap', 'brass')]]
    for o in (st_, br): m = o.modifiers.new('t', 'TRIANGULATE'); apply(o); smart(o, 66 if o is st_ else 60)
    group(st_, H.weights); group(br, rigid); P['strap'] = [st_, []]; P['brass'] = [br, []]
    if fine:
        P['glove'][1] = list(fine_glove(.0009)); P['sleeve'][1] = sleeve_fine(TAG); k = strap(True)
        for o in k: n = len(o.data.vertices); zones(o, *[np.full(n, v) for v in (0, 0, 0, 1)])
        P['strap'][1] = [o for o in k if o.data.materials[0].name == 'strap']; P['brass'][1] = [o for o in k if o.data.materials[0].name == 'brass']
        T = tree_of(P['strap'][1][1]); A = np.linspace(BUCKLE_A + .28, 1.02, 60); L = [on_strap(A, np.full(60, ZC + w), np.full(60, .0036)) for w in (-.0062, .0062)]; t = threads([resample(l, .0030) for l in L], T, size=(.00045, .0018)); zones(t, *[np.full(len(t.data.vertices), v) for v in (0, 0, 0, 1)]); P['strap'][1].append(t)
    for n, (lo, _) in P.items(): even(lo)
    los = [lo for lo, _ in P.values()]
    for o in los: o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    only(*los); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=.0022, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    U = np.zeros((512, 512), np.uint8); used = 0
    for o in los:
        uv = o.data.uv_layers['bake'].data; tw = 0
        for p in o.data.polygons:
            a, b, c = (uv[l].uv * 512 for l in p.loop_indices); d = (b - a).cross(c - a); used += abs(d) / 2; x0, x1, y0, y1 = int(max(0, min(a.x, b.x, c.x))), int(max(a.x, b.x, c.x)) + 1, int(max(0, min(a.y, b.y, c.y))), int(max(a.y, b.y, c.y)) + 1
            if abs(d) < 1e-4: continue
            X, Y = np.meshgrid(np.arange(x0, min(x1, 512)) + .5, np.arange(y0, min(y1, 512)) + .5); u = ((X - a.x) * (c.y - a.y) - (Y - a.y) * (c.x - a.x)) / d; v = ((b.x - a.x) * (Y - a.y) - (b.y - a.y) * (X - a.x)) / d; m = (u > .02) & (v > .02) & (u + v < .98); W = U[y0:min(y1, 512), x0:min(x1, 512)]; tw += int((W[m] > 0).sum()); W[m] = 1
        log('%s: %d triangles, %d dots of 512x512 used twice' % (o.name, tris(o), tw))
    log('texture use %d%%' % (used / 512 ** 2 * 100)); return P
def group(o, fn):
    i, w = H.top4(fn(points(o))); gr = [o.vertex_groups.new(name=f'b{k}') for k in range(35)]
    for v in range(len(i)):
        for a, b in zip(i[v], w[v]):
            if b > 0: gr[a].add([v], float(b), 'REPLACE')
def rigid(P):
    """Metal does not bend: every loose piece follows the strap under its own middle."""
    c = [on_strap(np.array([a]), np.array([ZC]), np.array([0.]))[0] for a in (BUCKLE_A, BELL_A)]; W_ = H.weights(np.array(c)); k = (np.linalg.norm(P - c[1], axis=1) < np.linalg.norm(P - c[0], axis=1)).astype(int); return W_[k]

def shader(m, kind, dist):
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links; at = N.new('ShaderNodeAttribute'); at.attribute_name = 'zone'; e = N.new('ShaderNodeEmission'); o = N.new('ShaderNodeOutputMaterial'); L.new(e.outputs[0], o.inputs[0])
    if kind == 'zone': L.new(at.outputs['Color'], e.inputs[0]); return
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 16; ao.inputs['Distance'].default_value = dist; g = N.new('ShaderNodeNewGeometry'); r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = .42; r.inputs[2].default_value = .58; L.new(g.outputs['Pointiness'], r.inputs[0])
    c = N.new('ShaderNodeCombineColor'); L.new(ao.outputs['AO'], c.inputs[0]); L.new(r.outputs[0], c.inputs[2])
    if m.name.startswith('stitch'): c.inputs[1].default_value = 1
    else: k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = .5; L.new(at.outputs['Alpha'], k.inputs[0]); L.new(k.outputs[0], c.inputs[1])
    L.new(c.outputs[0], e.inputs[0])
def real(m):
    """What each piece is made of, from photographs: worn leather, brushed jersey, rubber, heavy twill, scratched brass. Only light, dark and relief: the game adds the colours."""
    m.use_nodes = True; m.node_tree.nodes.clear(); kind = m.name.split('.')[0]; W = 0xffffff; z = photo.node(m, 'SeparateColor', {0: photo.node(m, 'Attribute', attribute_name='zone').outputs['Color']}).outputs
    if kind == 'glove':
        jersey = photo.layer(m, 'knitted_fleece', tint=W, scale=2.2, bump=1.2, vary=1.2)
        hide = photo.mix(m, photo.layer(m, 'brown_leather', tint=W, scale=.75, bump=1.7, vary=1.5, along='z'), photo.layer(m, 'brown_leather', tint=W, scale=1.3, bump=1.5, vary=1.7, along='x', shift=(.31, .17, .43)), photo.ramp(m, photo.noise(m, 38, seed=3), .42, .60))
        rubber = photo.layer(m, 'brown_leather', tint=W, scale=.45, bump=.5, vary=.6, rough=.06, shift=(.6, .2, .1)); rib = photo.plain(m, W, .95)
        return photo.mix(m, photo.mix(m, photo.mix(m, jersey, hide, z[0]), rubber, z[1]), rib, z[2])
    if kind == 'sleeve': return photo.mix(m, photo.layer(m, 'poly_wool_herringbone', tint=W, scale=2.0, bump=1.5, vary=1.5, uv='photo'), photo.layer(m, 'crepe_satin', tint=W, scale=1.2, bump=1.0, uv='photo'), z[0])
    if kind == 'strap': return photo.layer(m, 'poly_wool_herringbone', tint=W, scale=1.2, bump=.8)
    if kind == 'brass': return photo.layer(m, 'metal_plate_02', tint=W, scale=.10, bump=.35, vary=1.2)
    return photo.plain(m, W, .75)
def surface(m, kind):
    l = real(m); L = m.node_tree.links; o = photo.node(m, 'OutputMaterial')
    if kind == 'normal': b = photo.node(m, 'BsdfPrincipled', {'Normal': l['normal']}); L.new(b.outputs[0], o.inputs[0]); return
    c = photo.node(m, 'CombineColor', {0: photo.math(m, 'MULTIPLY', photo.node(m, 'RGBToBW', {0: l['color']}).outputs[0], .5, True), 1: l['rough'], 2: l['ao']}); e = photo.node(m, 'Emission', {0: c.outputs[0]}); L.new(e.outputs[0], o.inputs[0])
def bake_all(P, kinds, size):
    s = cycles(16); b = s.render.bake; b.use_selected_to_active = True; b.use_cage = False; b.use_clear = False; b.normal_space = 'TANGENT'; M = max(4, size // 256)
    hi = {n: join(h, n + '_fine') for n, (_, h) in P.items()}; furry = cuff(60, 12)
    for n, h in hi.items():                                                      # own copies of the materials, so each piece has its own shading distance
        for i, m in enumerate(h.data.materials): c = m.copy(); c.name = f'{m.name}.{n}'; h.data.materials[i] = c
    for n, (lo, _) in P.items(): lo.hide_render = True
    for kind in kinds:
        img = image(kind, size, True, {'mask': (1, .5, .5, 1), 'normal': (.5, .5, 1, 1), 'zone': (0, 0, 0, 1), 'surface': (.5, .8, 1, 1)}[kind]); s.cycles.samples = {'mask': 24, 'normal': 12, 'zone': 4, 'surface': 8}[kind]
        t = bpy.data.materials.new('target'); t.use_nodes = True; tex = t.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = img; t.node_tree.nodes.active = tex
        for n, h in hi.items():
            for m in h.data.materials: shader(m, kind, AO[n]) if kind in ('mask', 'zone') else surface(m, kind)
        for n, (lo, _) in P.items():
            mats = list(lo.data.materials); lo.hide_render = False
            for i in range(len(mats)): lo.data.materials[i] = t
            for q, h in hi.items(): h.hide_render = kind != 'mask' and q != n
            furry.hide_render = kind != 'mask' or n == 'brass'; only(hi[n], lo); e, d = CAGE[n]
            bpy.ops.object.bake(type='NORMAL' if kind == 'normal' else 'EMIT', use_clear=False, margin=M, use_selected_to_active=True, cage_extrusion=e, max_ray_distance=d)
            for i, m in enumerate(mats): lo.data.materials[i] = m
            lo.hide_render = True
        log('baked', kind); os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); save_image(img, os.path.join(HERE, 'out', f'hands-{kind}.png'))

if __name__ == '__main__':
    s = reset(); s.unit_settings.scale_length = 1; P = build()
    if 'clay' in OPT:
        for lo, _ in P.values(): lo.hide_render = True
        cuff(60, 12); clay(OPT.get('name', 'arm'), OPT['clay'].split(','), res=(1200, 900), at=tuple(float(x) for x in OPT.get('at', '0,-.02,.03').split(',')), scale=float(OPT.get('zoom', 1.0)))
    if 'export' in ARGS:
        furry = cuff(onto=P['sleeve'][0]); group(furry, H.weights); furry.modifiers.new('t', 'TRIANGULATE'); apply(furry); end = elbow_cap(P['sleeve'][0]); group(end, sleeve_weights)
        end.data.uv_layers.new(name='bake')
        export_hand([lo for lo, _ in P.values()] + [furry, end], os.path.join(OPT.get('to', OUT), 'hands.glb'))
    if 'bake' in OPT: bake_all(P, OPT['bake'].split(','), int(OPT.get('size', 1024)))
