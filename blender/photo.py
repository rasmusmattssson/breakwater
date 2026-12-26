# Photographed surfaces (Poly Haven, CC0) as layers for Blender materials. They are the raw material, not the finished look:
# recolour them, stack them, add wear and dirt, then bake the result into the object's own texture set.
#   import photo
#   m, out = photo.start('lacquer')                          new material; out = its Principled node
#   wood  = photo.layer(m, 'brown_planks_03', along='y')      projected from three sides by real size, no unwrapping needed
#   paint = photo.layer(m, 'green_metal_rust', tint=0x8a1218) same surface in another colour
#   photo.finish(m, out, photo.mix(m, paint, wood, mask))     mask: 0 = first layer, 1 = second (any node output or a number)
#   edge, dirt = photo.edges(m, 0.01), photo.corners(m, 0.03)   masks: worn edges and dirty corners (Cycles only)
# A layer is a dict of node outputs: color, rough, ao, normal. unit: how many object units make one metre (lib.py works in mm: 1000).
# uv='Name' uses that UV map (0..1 = one tile, times `scale`) in place of the three-sided projection.
import bpy, os
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photo')
# metres per tile, average brightness, grain direction in the picture (u = sideways, v = upright)
INFO = {
  'bark_brown_02': (1, 0.1032, 'v'),
  'black_walnut_veneer_01': (1, 0.3183, 'u'),
  'blue_painted_planks': (1, 0.1334, 'u'),
  'brown_leather': (0.4, 0.0371, 'v'),
  'brown_planks_03': (1, 0.1375, 'v'),
  'chinese_cedar_bark': (2.27, 0.059, 'v'),
  'crepe_satin': (0.265, 0.4593, 'v'),
  'curly_teddy_natural': (0.333, 0.6778, 'v'),
  'distressed_painted_planks': (1.6, 0.198, 'v'),
  'green_metal_rust': (1, 0.0659, 'v'),
  'knitted_fleece': (0.268, 0.075, 'v'),
  'metal_plate_02': (2, 0.0712, 'v'),
  'poly_wool_herringbone': (0.273, 0.1822, 'v'),
  'snow_02': (2, 0.3781, 'v'),
  'snow_field_aerial': (80, 0.256, 'v'),
  'velour_velvet': (0.279, 0.1135, 'v'),
  'wool_boucle': (0.352, 0.2039, 'v'),
}
def _lin(h): return [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in (((h >> s) & 255) / 255 for s in (16, 8, 0))]
def _img(name, kind):
    k = f'photo-{name}-{kind}'; i = bpy.data.images.get(k)
    if not i: i = bpy.data.images.load(os.path.join(HERE, name, kind + '.jpg')); i.name = k; i.colorspace_settings.name = 'sRGB' if kind == 'color' else 'Non-Color'
    return i
def node(m, kind, inputs=None, **props):
    """One node: inputs by name or number, a value or another node's output."""
    n = m.node_tree.nodes.new('ShaderNode' + kind)
    for k, v in props.items(): setattr(n, k, v)
    for k, v in (inputs or {}).items():
        if isinstance(v, bpy.types.NodeSocket): m.node_tree.links.new(v, n.inputs[k])
        else: n.inputs[k].default_value = v
    return n
def math(m, op, a, b=0.0, clamp=False): return node(m, 'Math', {0: a, 1: b}, operation=op, use_clamp=clamp).outputs[0]
def vec(m, op, a, b=(0, 0, 0)):
    n = node(m, 'VectorMath', {0: a}, operation=op)
    if op == 'SCALE':
        if isinstance(b, bpy.types.NodeSocket): m.node_tree.links.new(b, n.inputs['Scale'])
        else: n.inputs['Scale'].default_value = b
    elif isinstance(b, bpy.types.NodeSocket): m.node_tree.links.new(b, n.inputs[1])
    else: n.inputs[1].default_value = b
    return n.outputs[0]
def ramp(m, x, a, b):
    """0 below a, 1 above b, soft in between. a > b turns it round."""
    return node(m, 'MapRange', {'Value': x, 'From Min': min(a, b), 'From Max': max(a, b), 'To Min': 0. if a < b else 1., 'To Max': 1. if a < b else 0.}, interpolation_type='SMOOTHSTEP').outputs[0]
def noise(m, scale, detail=6., rough=.6, seed=0.):
    """Uneven grey pattern in object space. scale: patches per object unit."""
    co = node(m, 'TexCoord').outputs['Object']
    return node(m, 'TexNoise', {'Vector': vec(m, 'ADD', co, (seed * 7.3, seed * 3.1, seed * 5.7)), 'Scale': scale, 'Detail': detail, 'Roughness': rough}).outputs[0]
def rgb(m, a, b, f, how='MIX'):
    n = node(m, 'Mix', data_type='RGBA', blend_type=how, clamp_factor=True); L = m.node_tree.links
    for sock, v in ((n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)):
        if isinstance(v, bpy.types.NodeSocket): L.new(v, sock)
        else: sock.default_value = (*_lin(v), 1) if isinstance(v, int) else v
    return n.outputs[2]

def start(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree.nodes['Principled BSDF']

def layer(m, name, tint=None, along='z', scale=1., unit=1., uv=None, bump=1., vary=1., rough=0., shift=(0, 0, 0)):
    """tint: new colour (0xrrggbb), keeps the light and dark of the photo. vary: 0 flat .. 1 as the photo .. 2 stronger.
    along: axis the grain follows. scale: 2 = pattern twice as large. bump: strength of the relief. rough: added to the roughness."""
    size, mean, grain = INFO[name]; tex = {}
    if uv is not None:
        co = vec(m, 'SCALE', node(m, 'UVMap', uv_map=uv).outputs[0], 1 / scale)
        for k in ('color', 'rough', 'ao', 'normal'): tex[k] = node(m, 'TexImage', {'Vector': vec(m, 'ADD', co, shift)}, image=_img(name, k)).outputs[0]
        nor = node(m, 'NormalMap', {'Strength': bump, 'Color': tex['normal']}, uv_map=uv).outputs[0]
    else:
        co = node(m, 'SeparateXYZ', {0: vec(m, 'ADD', vec(m, 'SCALE', node(m, 'TexCoord').outputs['Object'], 1 / (size * scale * unit)), shift)}).outputs
        N = node(m, 'VectorTransform', {0: node(m, 'NewGeometry').outputs['Normal']}, vector_type='NORMAL', convert_from='WORLD', convert_to='OBJECT').outputs[0]
        a = node(m, 'SeparateXYZ', {0: vec(m, 'ABSOLUTE', N)}).outputs
        w = [math(m, 'POWER', a[i], 6.) for i in range(3)]; s = math(m, 'ADD', math(m, 'ADD', w[0], w[1]), w[2]); w = [math(m, 'DIVIDE', q, s) for q in w]
        g = 'xyz'.index(along); bend = None
        for i in range(3):
            p, q = [j for j in range(3) if j != i]                     # the two axes of this side
            if g == p and grain == 'v' or g == q and grain == 'u': p, q = q, p
            c = node(m, 'CombineXYZ', {0: math(m, 'ADD', co[p], i * .37), 1: math(m, 'ADD', co[q], i * .61)}).outputs[0]
            for k in ('color', 'rough', 'ao', 'normal'):
                o = node(m, 'TexImage', {'Vector': c}, image=_img(name, k)).outputs[0]
                if k == 'normal':
                    d = node(m, 'SeparateXYZ', {0: vec(m, 'SUBTRACT', vec(m, 'SCALE', o, 2.), (1, 1, 1))}).outputs
                    o = node(m, 'CombineXYZ', {p: d[0], q: d[1]}).outputs[0]
                o = vec(m, 'SCALE', o, w[i]); tex[k] = vec(m, 'ADD', tex[k], o) if k in tex else o
        nor = vec(m, 'NORMALIZE', vec(m, 'ADD', N, vec(m, 'SCALE', tex['normal'], bump)))
        nor = node(m, 'VectorTransform', {0: nor}, vector_type='NORMAL', convert_from='OBJECT', convert_to='WORLD').outputs[0]
    color, r = tex['color'], node(m, 'RGBToBW', {0: tex['rough']}).outputs[0]
    if tint is not None:
        k = math(m, 'POWER', math(m, 'DIVIDE', node(m, 'RGBToBW', {0: color}).outputs[0], mean), vary)
        color = vec(m, 'SCALE', tuple(_lin(tint)), k)
    return {'color': color, 'rough': math(m, 'ADD', r, rough, True) if rough else r, 'ao': node(m, 'RGBToBW', {0: tex['ao']}).outputs[0], 'normal': nor}

def plain(m, color, rough, normal=None):
    """A layer without a photo: colour and roughness (values or node outputs)."""
    if isinstance(color, int): color = vec(m, 'SCALE', tuple(_lin(color)), 1.)
    return {'color': color, 'rough': rough, 'ao': 1., 'normal': normal or node(m, 'NewGeometry').outputs['Normal']}

def mix(m, a, b, f):
    """Layer b on top of a where f is 1."""
    def num(x, y): return math(m, 'ADD', math(m, 'MULTIPLY', x, math(m, 'SUBTRACT', 1., f)), math(m, 'MULTIPLY', y, f))
    n = vec(m, 'NORMALIZE', vec(m, 'ADD', vec(m, 'SCALE', a['normal'], math(m, 'SUBTRACT', 1., f)), vec(m, 'SCALE', b['normal'], f if isinstance(f, bpy.types.NodeSocket) else float(f))))
    return {'color': rgb(m, a['color'], b['color'], f), 'rough': num(a['rough'], b['rough']), 'ao': num(a['ao'], b['ao']), 'normal': n}

def edges(m, radius, wear=.5, patch=None):
    """1 on outer edges, 0 on flat faces: where paint wears off, broken up into chips. Slow, for baking.
    radius: how far in from the edge, in object units (parts thinner than this wear all over). wear: 0 none .. 1 bare edges.
    patch: chips per object unit (default 1.2 / radius)."""
    a = node(m, 'AmbientOcclusion', {'Distance': radius}, samples=16, inside=True).outputs['AO']   # looks inwards: only edges are thin
    k = math(m, 'MULTIPLY', math(m, 'SUBTRACT', 1., a, True), 2., True)
    n = noise(m, patch or 1.2 / radius, seed=4)
    return ramp(m, math(m, 'ADD', k, math(m, 'MULTIPLY', math(m, 'SUBTRACT', n, .5), 1.6)), 1.05 - wear * .85, 1.13 - wear * .85)
def corners(m, distance, power=1.):
    """1 deep in corners and gaps, 0 in the open: where dirt, snow and tarnish stay."""
    a = node(m, 'AmbientOcclusion', {'Distance': distance}, samples=8).outputs['AO']
    return math(m, 'POWER', math(m, 'SUBTRACT', 1., a, True), power)

def finish(m, out, l, metal=0., ao=.6):
    """Connects a layer to the material. ao: how much of the photo's own shade goes into the colour."""
    L = m.node_tree.links; shade = math(m, 'ADD', math(m, 'MULTIPLY', l['ao'], ao), 1 - ao)
    L.new(vec(m, 'SCALE', l['color'], shade), out.inputs['Base Color'])
    for k, v in (('Roughness', l['rough']), ('Metallic', metal), ('Normal', l['normal'])):
        if isinstance(v, bpy.types.NodeSocket): L.new(v, out.inputs[k])
        else: out.inputs[k].default_value = v
    return m
