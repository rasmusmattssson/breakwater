# The player's gloved hand.   blender -b --factory-startup -P blender/hands.py -- [thin] [clay=back,palm]
import sys, os, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np
import hands_shape as H
from mathutils.bvhtree import BVHTree

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OPT = dict(a.split('=', 1) for a in ARGS if '=' in a)
mm = .001
look('glove', 0x6b5a48, .7, 0); look('stitch', 0xd8c8a0, .8, 0); look('strap', 0x2a3440, .8, 0); look('brass', 0xc79a4a, .3, 1)
def g2b(P): P = np.asarray(P, float); return np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
def b2g(P): P = np.asarray(P, float); return np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)

def mesh(name, V, F, mat=None, smooth=True):
    me = bpy.data.meshes.new(name); V = g2b(V); F = np.asarray(F); k = F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, k, dtype=np.int32)); me.polygons.foreach_set('use_smooth', [smooth] * len(F)); me.update(calc_edges=True); me.validate()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(material(mat))
    return o
def points(o): n = len(o.data.vertices); a = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', a); return b2g(a.reshape(-1, 3))
def set_points(o, P): o.data.vertices.foreach_set('co', g2b(P).astype(np.float32).ravel()); o.data.update()

def base(h=.0009):
    f = H.glove; V, F = H.surface(f, (-.120, -.110, -.175), (.062, .036, .100), h); V = H.settle(f, V, 1); log('surface', len(V)); return V, F
def normals(o): n = len(o.data.vertices); a = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('normal', a); return b2g(a.reshape(-1, 3))

# ---------- the fine glove ----------
def gauss(x, w): return np.exp(-(x / w) ** 2)
def detail(P, N):
    """Height of every small shape above the smooth glove (metres), and which material each point is made of."""
    st = H.st; L = H.places(P); K, C, S, A, R = L['K'], L['C'], L['S'], L['A'], L['R']; x, y, z = P.T; h = np.zeros(len(P)); pd, pg = H.pads(P); pn = H.panel(P); pp = H.patch_palm(P)
    leather = st(-.0002, .0002, K); onhand = C[:, 0]; wrist = st(-.004, .004, z - .003 * np.sin(np.arctan2(x, y) * 2)); cuffz = st(.012, .013, z)
    knit = st(.0002, -.0002, pn) * (1 - st(-.012, -.006, z) * 0); pad = st(.0006, .0002, pd); grip = np.zeros(len(P))
    # leather rises over the cloth where it is sewn on; both dip into the seam
    h += .00055 * st(-.0008, .0010, K) - .00075 * gauss(K, .00075) * (1 - wrist) * (1 - pad)
    # cord round the knitted field, knit a little lower
    ring = np.sqrt(np.maximum(0, 1 - (pn / .00125) ** 2)); h += .0010 * ring - .0004 * knit - .0006 * gauss(np.abs(pn) - .0016, .0005) * (P[:, 1] > 0)
    h += -.00065 * gauss(pd - .0010, .00055) - .00095 * pg * pad                                               # pads: a dip round them, grooves across
    h += .00075 * st(.0004, -.0010, pp) - .0006 * gauss(pp - .0004, .0006) * (y < -.004)                         # second leather layer on the palm
    # fingers: creases on the inside, stretch folds on the back, rubber on the pads
    for c in range(5):
        w = C[:, c + 1]; s, a, r = S[:, c], A[:, c], R[:, c]; J = np.cumsum([0] + [H.LEN[H.bone(c, j)] for j in range(3)]); under = st(1.35, 2.0, np.abs(a)); back = 1 - st(.9, 1.25, np.abs(a)); wob = .0011 * H.noise3(P, 90, 40 + c)
        for j, at in enumerate(J[:3]):
            if j or c == 4:
                for k, dp in ((-1.25, .45), (0, .85), (1.2, .5)): h -= w * under * dp * mm * gauss(s + wob - at - k * 2.6 * mm, .00062)
            if j:
                for k, dp in ((-1.5, .30), (-.5, .42), (.5, .42), (1.5, .30)): h -= w * back * (1 - pad) * dp * mm * gauss(s + wob * .5 - at - k * 2.1 * mm, .00055)
        # loose cloth between the joints
        h += w * (1 - pad) * (.00030 * H.fbm(np.stack([s * 130, a * 1.1, np.full(len(P), c * 3.)], 1), 1, 60 + c, 2)) * st(L['tot'][c] - .008, L['tot'][c] - .016, s)
        lo, hi = J[2] + .0045, L['tot'][c] + (.0045 if c < 4 else .0055); g = st(1.95, 2.10, np.abs(a)) * st(lo - .0003, lo + .0003, s) * st(hi + .0003, hi - .0003, s)
        if c < 4: m0, m1 = J[1] + .0065, J[2] - .0060; g = np.maximum(g, st(2.05, 2.20, np.abs(a)) * st(m0 - .0003, m0 + .0003, s) * st(m1 + .0003, m1 - .0003, s))
        rib = np.abs(((s * 1000 / 2.1) + .5 * np.abs(np.pi - np.abs(a))) % 1 - .5) * 2; grip = np.maximum(grip, g * w); h += w * g * (.00018 + .00050 * st(.25, .65, rib))
    # folds pulled from the thumb web across the palm, palm lines
    q = P @ np.array([[.82, 0, .57], [0, 1, 0], [-.57, 0, .82]]); low = onhand * st(.002, -.006, y); web = np.exp(-(np.linalg.norm(P - [-.036, -.008, -.066], axis=1) / .024) ** 2)
    h -= .0009 * web * np.maximum(0, H.ridged(q * [1.0, .6, .28], 210, 5) - .45) * (1 - pad); h -= .0007 * low * np.maximum(0, H.ridged(q * [.35, .4, 1.0], 95, 9) - .62) * st(.0, .008, np.abs(pp) + .004)
    for (ax, az), (bx, bz), bow in (((-.026, -.078), (.024, -.064), .010), ((-.030, -.070), (.012, -.040), .012), ((-.012, -.066), (-.004, -.012), -.014)):
        t = np.clip(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); d = np.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az) - bow * 4 * t * (1 - t)); h -= .0010 * low * gauss(d, .0010) * np.sin(np.pi * np.clip(t, .04, .96)) ** .5
    h += leather * (1 - pad) * (1 - wrist) * (.00028 * H.fbm(P, 150, 21, 3) - .00022 * np.maximum(0, H.ridged(P, 330, 31) - .55))                        # soft dents and grain creases
    h += (1 - leather) * (1 - knit) * (1 - pad) * (1 - wrist) * .00030 * H.fbm(P * [1, 1, 2.2], 110, 25, 3)
    # wrist: gathered by elastic under the strap, then a ribbed knitted cuff
    an = np.arctan2(x, y); gather = st(-.0175, -.0045, z) * st(.030, .018, z) * st(.0015, .006, pn); pl = 1 - np.abs(np.sin(an * 17 + 1.3 * H.noise3(np.stack([np.sin(an) * 2, np.cos(an) * 2, z * 40], 1), 1, 3))) ** .8 * 2; h += gather * .00085 * pl
    knit = np.maximum(knit, cuffz); leather = leather * (1 - cuffz); h += cuffz * .0009 * np.abs(np.sin(an * 24)) ** .7
    # cloth and leather alike turn darker where the hand grabs things: tone 1 = untouched
    tone = 1 - .16 * leather * st(-.2, .8, H.fbm(P, 60, 77, 3)) - .10 * leather * st(.4, 1, web)
    pad = np.maximum(pad, grip); return h, leather, pad, knit, tone, K, pn, pp, pd

def isolines(P, F, val, level, keep=None, step=.0032, minimum=.010):
    """Evenly spaced points along a line on the mesh where val == level."""
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); v = val - level; s = v > 0; m = s[T].any(1) & ~s[T].all(1)
    if keep is not None: m &= keep[T].all(1)
    seg = {}; pos = {}
    for t in T[m]:
        k = []
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            if s[a] != s[b]: e = (min(a, b), max(a, b)); k.append(e); u = v[a] / (v[a] - v[b]); pos[e] = P[a] + (P[b] - P[a]) * u
        if len(k) == 2: seg.setdefault(k[0], []).append(k[1]); seg.setdefault(k[1], []).append(k[0])
    seen = set(); out = []
    for start in sorted(seg, key=lambda e: len(seg[e])):
        if start in seen: continue
        line = [start]; seen.add(start)
        while True:
            n = [e for e in seg[line[-1]] if e not in seen]
            if not n: break
            line.append(n[0]); seen.add(n[0])
        if len(line) > 2 and line[0] in seg[line[-1]]: line.append(line[0])
        Q = np.array([pos[e] for e in line])
        for _ in range(4): Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
        if d[-1] < minimum: continue
        n = max(2, int(d[-1] / step)); g = np.linspace(0, d[-1], n + 1); out.append(np.stack([np.interp(g, d, Q[:, i]) for i in range(3)], 1))
    return out
def threads(lines, tree, size=(.00052, .0021), lift=.00022, mat='stitch'):
    """Real little stitches along those lines."""
    bm = bmesh.new()
    for L in lines:
        for a, b in zip(L, L[1:]):
            c = (a + b) / 2; hit = tree.find_nearest(Vector(g2b(c)))
            if hit[0] is None: continue
            n = hit[1]; t = Vector(g2b(b - a)).normalized(); t = (t - n * t.dot(n)).normalized(); w = n.cross(t); M = Matrix((t * size[1] / 2, w * size[0], n * size[0])).transposed().to_4x4(); M.translation = hit[0] + n * lift
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1, matrix=M)
    for f in bm.faces: f.smooth = True
    return new_obj(bm, mat)
def tree_of(o): return BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
def zones(o, leather, pad, knit, tone):
    a = o.data.attributes.new('zone', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.stack([leather, pad, knit, tone], 1).astype(np.float32).ravel())
def fine_glove(h=.0009):
    V, F = base(h); o = mesh('fine', V, F, 'glove'); m = o.modifiers.new('m', 'SMOOTH'); m.iterations = 2; m.factor = .5; m = o.modifiers.new('s', 'SUBSURF'); m.levels = 1; apply(o); P = points(o); N = normals(o); hh, leather, pad, knit, tone, K, pn, pp, pd = detail(P, N); set_points(o, P + N * hh[:, None]); zones(o, leather, pad, knit, tone); log('fine glove', len(P))
    Q = points(o); quads = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', quads); quads = quads.reshape(-1, 4); tr = tree_of(o); free = (pd > .0016) & (P[:, 2] < -.010); fx = []
    fx += isolines(Q, quads, K, .0021, free & (np.abs(pp) > .0022)); fx += isolines(Q, quads, pp, -.0016, P[:, 1] < -.006); fx += isolines(Q, quads, pp, -.0036, P[:, 1] < -.006); fx += isolines(Q, quads, pn, .0031, free & (P[:, 1] > .003))
    t = threads(fx, tr); zones(t, *[np.full(len(t.data.vertices), v) for v in (0, 0, 0, 1)]); log('stitches', sum(len(l) - 1 for l in fx)); return o, t

def add_weights(o):
    i, w = H.top4(H.weights(points(o))); gr = [o.vertex_groups.new(name=f'b{k}') for k in range(35)]
    for v in range(len(i)):
        for a, b in zip(i[v], w[v]):
            if b > 0: gr[a].add([v], float(b), 'REPLACE')
def rig(objs):
    a = bpy.data.armatures.new('rig'); r = bpy.data.objects.new('rig', a); bpy.context.collection.objects.link(r); bpy.context.view_layer.objects.active = r; bpy.ops.object.select_all(action='DESELECT'); r.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for k in range(35): e = a.edit_bones.new(f'b{k}'); e.head = (0, 0, k * .001); e.tail = (0, .01, k * .001)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objs: o.parent = r; m = o.modifiers.new('rig', 'ARMATURE'); m.object = r
    return r
def export_hand(objs, path):
    r = rig(objs); bpy.ops.object.select_all(action='DESELECT'); r.select_set(True)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_tangents=bool(objs[0].data.uv_layers), export_attributes=False, export_image_format='NONE', export_yup=True, export_apply=False, export_animations=False, export_skins=True, export_def_bones=False)
    log('saved', os.path.basename(path), os.path.getsize(path) // 1024, 'kB', sum(tris(o) for o in objs), 'triangles')

VIEWS = {'back': (-.12, .42, -.02), 'palm': (.05, -.42, -.02), 'thumb': (-.42, .12, .02), 'little': (.42, .05, .02), 'front': (-.1, .1, -.45), 'wrist': (-.16, .22, .36), 'eye': (-.30, .22, .24)}
def clay(name, views, res=(900, 900), samples=24, at=(-.012, -.018, -.07), color=(.42, .40, .38), scale=1.0):
    s = cycles(samples); s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = res; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .5, .58, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .30
    T = Vector(g2b(at))
    def area(loc, e, size, col): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); o.location = T + Vector(g2b(loc)); o.rotation_euler = (T - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
    area((-.5, .55, .25), 5.5, .12, (1, .92, .82)); area((.6, .2, -.4), 1.6, .4, (.75, .86, 1)); area((.2, -.6, .3), 1.2, .5, (.9, .95, 1))
    m = bpy.data.materials.new('clay'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = .62
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.data.materials: o.data.materials.append(m)
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); s.camera = co; cam.lens = 60; cam.clip_start = .01
    for v in views: co.location = T + Vector(g2b(VIEWS[v])) * scale; co.rotation_euler = (T - co.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = os.path.join(os.path.dirname(HERE), 'shots', 'hands', 'clay', f'{name}-{v}.png'); bpy.ops.render.render(write_still=True); log('picture', v)

if __name__ == '__main__':
    s = reset(); s.unit_settings.scale_length = 1
    if 'fine' in ARGS: fine_glove(float(OPT.get('h', .0009))); clay(OPT.get('name', 'fine'), OPT.get('clay', 'back,palm,thumb,eye').split(','), res=(1100, 1100), scale=float(OPT.get('zoom', .8)))
    if 'thin' in ARGS:
        V, F = base(.0014); hi = mesh('hand', V, F); m = hi.modifiers.new('s', 'SMOOTH'); m.iterations = 3; apply(hi)
        lo = copy(hi); m = lo.modifiers.new('t', 'TRIANGULATE'); m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = 6500 / tris(hi); m.use_collapse_triangulate = True; apply(lo); lo.data.materials.append(material('glove')); log('light', tris(lo)); add_weights(lo); lo.hide_render = True
        if 'clay' in OPT: clay('thin', OPT['clay'].split(','))
        lo.hide_render = False; bpy.data.objects.remove(hi); export_hand([lo], os.path.join(OUT, 'hands.glb'))
