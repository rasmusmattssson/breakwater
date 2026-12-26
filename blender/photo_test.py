# Shows every photo material on a ball and three layered examples, and checks the relief direction.
#   bash tools/turn.sh blender -b --factory-startup -P blender/photo_test.py            (add `-- layered` for only the last picture)
import bpy, sys, os, math as M
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import photo
import numpy as np
OUT = os.path.join(os.path.dirname(photo.HERE), '..', 'shots', 'photo'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pr.devices]; s.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
def shot(path, w, h): s.render.resolution_x, s.render.resolution_y = w, h; s.render.filepath = path; bpy.ops.render.render(write_still=True)
def camera(loc, look, width):
    from mathutils import Vector
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); c.location = loc; c.data.type = 'ORTHO'; c.data.ortho_scale = width
    c.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); s.camera = c
def only(objs):
    for o in s.objects:
        if o.type == 'MESH': o.hide_render = o not in objs

# 1. relief: the three-sided projection must agree with Blender's own normal map on each side
bad = 0
for ax, loc, rot in () if 'layered' in sys.argv else (('z', (0, 0, 3), (0, 0, 0)), ('y', (0, -3, 0), (M.pi / 2, 0, 0)), ('x', (3, 0, 0), (M.pi / 2, 0, M.pi / 2))):
    bpy.ops.mesh.primitive_plane_add(size=1, rotation=rot); o = bpy.context.object; bpy.ops.object.transform_apply(rotation=True); r = []
    P, Q = {'z': (0, 1), 'y': (0, 2), 'x': (1, 2)}[ax]; i = 'xyz'.index(ax)
    for l in o.data.loops: v = o.data.vertices[l.vertex_index].co; o.data.uv_layers[0].data[l.index].uv = (v[P] + i * .37, v[Q] + i * .61)
    for uv in (None, 'UVMap'):
        m, out = photo.start('n'); a = photo.layer(m, 'bark_brown_02', uv=uv); e = photo.node(m, 'Emission', {0: photo.vec(m, 'ADD', photo.vec(m, 'SCALE', a['normal'], .5), (.5, .5, .5))})
        m.node_tree.links.new(e.outputs[0], m.node_tree.nodes['Material Output'].inputs[0]); o.data.materials.clear(); o.data.materials.append(m); only([o]); camera(loc, (0, 0, 0), 1)
        s.view_settings.view_transform = 'Raw'; s.cycles.samples = 16; s.cycles.use_denoising = False; f = f'/tmp/breakwater-n-{ax}.exr'; s.render.image_settings.file_format = 'OPEN_EXR'; shot(f, 128, 128)
        im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; r.append(np.array(im.pixels[:]).reshape(-1, 4)[:, :3] * 2 - 1); bpy.data.images.remove(im); os.remove(f)
    d = np.abs(r[0] - r[1]).mean(); flat = r[1].copy(); flat[:, i] = 0; k = np.corrcoef(r[0][:, P], r[1][:, P])[0, 1], np.corrcoef(r[0][:, Q], r[1][:, Q])[0, 1]
    ok = min(k) > .9; bad += not ok; print(f'relief {ax}: difference {d:.3f}, agreement {k[0]:.2f} {k[1]:.2f}', 'ok' if ok else 'WRONG'); o.hide_render = True
s.view_settings.view_transform = 'AgX'; s.cycles.samples = 48; s.cycles.use_denoising = True; s.render.image_settings.file_format = 'PNG'

# 2. all materials, real size: balls of 30 cm (tile repeats show as on a real object)
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .42, .55, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
for loc, e, size, c in (((-3, -4, 5), 420, 1.2, (1, .93, .82)), ((4, -1, 2), 160, .4, (.6, .75, 1))):
    from mathutils import Vector
    L = bpy.data.lights.new('l', 'AREA'); L.energy = e; L.size = size; L.color = c; q = bpy.data.objects.new('l', L); s.collection.objects.link(q); q.location = loc; q.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def ball(x, z, r=.15): bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=96, ring_count=48, location=(x, 0, z)); bpy.ops.object.shade_smooth(); return bpy.context.object
balls = []
for i, n in enumerate(photo.INFO):
    o = ball((i % 6 - 2.5) * .34, (1 - i // 6) * .34); m, out = photo.start(n); photo.finish(m, out, photo.layer(m, n, scale=.02 if n == 'snow_field_aerial' else 1)); o.data.materials.append(m); balls.append(o)
only(balls); 'layered' in sys.argv or camera((0, -5, 0), (0, 0, 0), 2.1)
if 'layered' not in sys.argv: shot(os.path.join(OUT, 'all.png'), 1600, 830)

# 3. layered: lacquer over old planks with worn edges, painted steel with chips, leather with worn edges
def slab(x, bev=.012, size=(.52, .12, .6)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, 0)); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(scale=True, location=False)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3; bpy.ops.object.shade_smooth(); o.rotation_euler = (0, 0, .5); return o
ex = []
o = slab(-.72); m, out = photo.start('lacquer'); wood = photo.layer(m, 'brown_planks_03', tint=0x8a6748); red = photo.layer(m, 'blue_painted_planks', tint=0x8a0f16, vary=.5, rough=-.25)
wear = photo.math(m, 'ADD', photo.edges(m, .03, .55), photo.ramp(m, photo.noise(m, 9, seed=1), .58, .64), True)
dirt = photo.math(m, 'MULTIPLY', photo.corners(m, .05), .8); top = photo.mix(m, red, wood, wear); top['color'] = photo.rgb(m, top['color'], 0x1a120c, dirt); photo.finish(m, out, top); o.data.materials.append(m); ex.append(o)
o = slab(0); m, out = photo.start('steel'); st = photo.layer(m, 'metal_plate_02', tint=0x8e9298, vary=.6, rough=-.3); gr = photo.layer(m, 'green_metal_rust', tint=0x14532d, vary=.6, rough=-.1)
wear = photo.math(m, 'ADD', photo.edges(m, .03, .5), photo.ramp(m, photo.noise(m, 26, seed=2), .66, .69), True); photo.finish(m, out, photo.mix(m, gr, st, wear), metal=wear); o.data.materials.append(m); ex.append(o)
o = slab(.72, .05); m, out = photo.start('leather'); a = photo.layer(m, 'brown_leather', tint=0x5a2f18, bump=1.6, rough=-.1); b = photo.layer(m, 'brown_leather', tint=0xb48a5c, vary=.6, rough=.15)
photo.finish(m, out, photo.mix(m, a, b, photo.math(m, 'MULTIPLY', photo.edges(m, .06, .75), .8))); o.data.materials.append(m); ex.append(o)
only(ex); camera((0, -5, 1.2), (0, 0, 0), 2.3); shot(os.path.join(OUT, 'layered.png'), 1200, 600)
print('photo test', 'FAILED' if bad else 'ok'); sys.exit(bad)
