# Picture of every Christmas part side by side: bash tools/turn.sh blender -b --factory-startup -P blender/xmas_look.py
import bpy, math, os
from mathutils import Vector
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=H + '/src/models/xmas-props.glb')
C = dict(snow='e9eef5', coal='15151a', carrot='d9661c', twig='4a3322', scarf='a3242b', ivory='f0e8d6', hat='1c1d24', red='a3242b', berry='c01a22', ribbon='b3202a', deer='8a5a34', antler='c9b08a', nose='d01818', green='1d4d3a', black='17171c', gold='d9a441', face='e6b48f', cheek='d9705a', white='f2efe6', teddy='9a6a3c', cream='dcc29a')
for m in bpy.data.materials:
    h = C.get(m.name.split('.')[0], 'ff00ff'); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*[(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)], 1); b.inputs['Roughness'].default_value = .5
x = 0
for n, w in (('snowman', 2.0), ('nutcracker', 1.0), ('deer', 1.2), ('deergraze', 1.4), ('teddy', .8), ('bow', 1.3), ('bowlite', 1)):
    o = bpy.data.objects[n]; x += w / 2; o.location = (x, 0, 0); x += w / 2
    if n.startswith('deer'): o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(-55))
    elif n not in ('bow', 'bowlite'): o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(180 - 22))
    elif n == 'bow': o.rotation_mode = 'XYZ'; o.rotation_euler = (math.radians(35), 0, 0)
s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in s.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
bpy.ops.mesh.primitive_plane_add(size=60); w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .42, .55, 1)
l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 3; l.rotation_euler = (.8, .3, .5); s.collection.objects.link(l)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); c.location = (x / 2, -11, 2.6); c.rotation_euler = (Vector((x / 2, 0, 1.0)) - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 42; s.camera = c
s.render.resolution_x = 1800; s.render.resolution_y = 640; s.render.filepath = H + '/shots/xmas/parts.png'; bpy.ops.render.render(write_still=True)
