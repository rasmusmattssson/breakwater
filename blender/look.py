# Quick clay pictures of any saved scene:  blender -b x.blend -P blender/look.py -- name=front,side [size=900x1100]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def clay(name, views, res=(900, 1150), samples=24, color=None, target=(0, 0, .95), dist=4.2, lens=75, engine='CYCLES'):
    s = bpy.context.scene
    if engine == 'CYCLES': cycles(samples); s.cycles.use_denoising = True
    else: s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x, s.render.resolution_y = res
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .38, .43, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .22
    def area(loc, e, size, col):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
    area((-2.4, 2.6, 3.2), 420, .7, (1, .93, .84)); area((3, 1, 1.6), 40, 2.5, (.75, .86, 1)); area((1.5, -3, 2.6), 160, 1.2, (.9, .95, 1)); area((-2.5, -2.5, 2.4), 110, 1.5, (1, .95, .9))
    if color:
        m = bpy.data.materials.new('clay'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = .8
        for o in bpy.data.objects:
            if o.type == 'MESH' and not o.data.materials: o.data.materials.append(m)
    cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); s.camera = co; cam.lens = lens
    A = {'front': 0, 'quarter': 35, 'side': 90, 'back': 180, 'backq': 215, 'left': -90, 'leftq': -40}
    for v in views:
        a = math.radians(A[v]); co.location = Vector(target) + Vector((math.sin(a) * dist, math.cos(a) * dist, .25 * dist / 4.2)); co.rotation_euler = (Vector(target) - co.location).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(os.path.dirname(HERE), 'shots', 'blender', f'{name}-{v}.png'); bpy.ops.render.render(write_still=True); log('picture', v)
if __name__ == '__main__':
    A = dict(a.split('=') for a in sys.argv[sys.argv.index('--') + 1:])
    if 'size' in A: A['size'] = tuple(int(x) for x in A['size'].split('x'))
    b = bpy.data.objects.get('body')
    if b: b.hide_render = 'body' not in A
    clay(A['name'], A['views'].split(','), A.get('size', (900, 1150)), color=(.42, .42, .40), target=tuple(float(x) for x in A.get('at', '0,0,.95').split(',')), dist=float(A.get('dist', 4.2)))
