# What the film's hero objects are made of, as layers: photographed raw material below, own paint, wear, stitches, tarnish, grime and frost on top.
# Every function builds the nodes for one material and returns dict(color, rough, metal, normal, ao).  X = the helpers of one material (maps, masks, patterns).
import bpy, math
import photo
from photo import node, vec, ramp, rgb
def lin(h): return tuple(photo._lin(h))
class X:
    """One material under construction. Masks come from the picture `mask` (baked first): shade, near, edge."""
    def __init__(s, name, mask=None):
        s.m = bpy.data.materials.get(name) or bpy.data.materials.new(name); s.m.use_nodes = True; s.name = name; nt = s.m.node_tree
        for n in list(nt.nodes):
            if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
        s.N = node(s.m, 'NewGeometry').outputs['Normal']; s.g = node(s.m, 'UVMap', uv_map='g').outputs[0]; a = node(s.m, 'SeparateXYZ', {0: s.g}).outputs; s.s, s.t = a[0], a[1]
        r = node(s.m, 'SeparateXYZ', {0: node(s.m, 'Attribute', attribute_name='rnd').outputs['Vector']}).outputs; s.r = [r[0], r[1], r[2]]; s.P = node(s.m, 'TexCoord').outputs['Object']; q = node(s.m, 'SeparateXYZ', {0: s.P}).outputs; s.x, s.y, s.z = q[0], q[1], q[2]; s.up = node(s.m, 'SeparateXYZ', {0: s.N}).outputs[2]
        if mask: c = node(s.m, 'SeparateColor', {0: node(s.m, 'TexImage', {'Vector': node(s.m, 'UVMap', uv_map='uv').outputs[0]}, image=mask).outputs[0]}).outputs; s.shade, s.near, s.edge = c[0], c[1], c[2]
        else: s.shade = s.near = s.v(1.); s.edge = s.v(0.)
        s.corner = s.sub(1., s.near)
    def v(s, x): n = node(s.m, 'Value'); n.outputs[0].default_value = x; return n.outputs[0]
    def op(s, o, a, b=0., c=False): return photo.math(s.m, o, a, b, c)
    def add(s, *a):
        r = a[0]
        for b in a[1:]: r = s.op('ADD', r, b)
        return r
    def mul(s, *a):
        r = a[0]
        for b in a[1:]: r = s.op('MULTIPLY', r, b)
        return r
    def sub(s, a, b): return s.op('SUBTRACT', a, b)
    def inv(s, a): return s.op('SUBTRACT', 1., a, True)
    def max(s, *a):
        r = a[0]
        for b in a[1:]: r = s.op('MAXIMUM', r, b)
        return r
    def min(s, a, b): return s.op('MINIMUM', a, b)
    def ramp(s, x, a, b): return ramp(s.m, x, a, b)
    def lerp(s, a, b, f): return s.add(s.mul(a, s.sub(1., f)), s.mul(b, f))
    def noise(s, scale, detail=5., rough=.6, seed=0., at=None, stretch=None):
        co = at if at is not None else s.P
        if stretch: co = vec(s.m, 'MULTIPLY', co, stretch)
        co = vec(s.m, 'ADD', co, node(s.m, 'CombineXYZ', {0: s.op('ADD', s.mul(s.r[0], 0. if at is None else 37.), seed * 7.3), 1: seed * 3.1, 2: seed * 5.7}).outputs[0]); return node(s.m, 'TexNoise', {'Vector': co, 'Scale': scale, 'Detail': detail, 'Roughness': rough}).outputs[0]
    def grain(s, along, across, detail=4., seed=0., rough=.6): return s.noise(1., detail, rough, seed, s.g, (along, across, 1.))       # streaks along the part
    def cells(s, scale, at=None, feature='DISTANCE_TO_EDGE', rand=1., warp=0.):
        co = at if at is not None else s.P
        if warp: co = vec(s.m, 'ADD', co, vec(s.m, 'SCALE', vec(s.m, 'SUBTRACT', node(s.m, 'TexNoise', {'Vector': co, 'Scale': scale * .8, 'Detail': 3.}).outputs[1], (.5, .5, .5)), warp / scale))
        n = node(s.m, 'TexVoronoi', feature=feature); n.inputs['Scale'].default_value = scale; n.inputs['Randomness'].default_value = rand; s.m.node_tree.links.new(co, n.inputs['Vector']); return n.outputs[0] if feature == 'DISTANCE_TO_EDGE' else n.outputs
    def mix(s, a, b, f, how='MIX'): return rgb(s.m, a, b, f, how)
    def dark(s, c, k): return vec(s.m, 'SCALE', c, k)
    def col(s, h): return vec(s.m, 'SCALE', lin(h), 1.)
    def tone(s, a, b, f): return s.mix(a, b, f)
    def bump(s, h, d, n=None, k=1.): return node(s.m, 'Bump', {'Height': h, 'Distance': d, 'Strength': k, **({'Normal': n} if n is not None else {})}).outputs[0]
    def pic(s, img, uv='o'): return node(s.m, 'SeparateColor', {0: node(s.m, 'TexImage', {'Vector': node(s.m, 'UVMap', uv_map=uv).outputs[0]}, image=img, extension='CLIP').outputs[0]}).outputs
    def photo(s, name, uv=None, **k): return photo.layer(s.m, name, uv=uv, **k)
    def done(s, color, rough, metal=0., normal=None, ao=None): return dict(m=s.m, color=color, rough=rough, metal=metal if isinstance(metal, bpy.types.NodeSocket) else s.v(metal), normal=normal if normal is not None else s.N, ao=ao if ao is not None else s.shade)

def weather(s, d, grime=.7, frost=.5, soot=None, frost_low=0.):
    """Over everything: dirt in corners, then frost where snow would settle and in the gaps."""
    n = s.noise(9., 6., .65, 5); n2 = s.noise(60., 4., .6, 6); c = s.op('POWER', s.corner, 1.25); g = s.mul(s.ramp(s.add(c, s.mul(s.sub(n, .5), .55)), .22, .75), grime)
    d['color'] = s.mix(d['color'], 0x120c08, g); d['rough'] = s.lerp(d['rough'], .78, s.mul(g, .8)); d['metal'] = s.mul(d['metal'], s.sub(1., s.mul(g, .8)))
    if frost > 0:
        up = s.ramp(s.up, .05, .85); w = s.add(s.mul(up, .42), s.mul(c, .62, s.add(.12, s.mul(up, .88))), s.mul(s.sub(n, .5), 1.0), s.mul(s.sub(n2, .5), .55), s.mul(s.sub(s.noise(240., 3., .7, 8), .5), .5), frost_low, s.mul(s.sub(s.ramp(s.noise(4.5, 4., .6, 31), .40, .62), 1.), s.sub(1., s.mul(up, .55)), .42))
        f = s.mul(s.ramp(w, 1.10 - frost * .62, 1.20 - frost * .62), .94); thin = s.mul(s.ramp(w, .92 - frost * .62, 1.08 - frost * .62), .20)
        k = s.max(f, thin); d['color'] = s.mix(d['color'], 0xd9e6f2, k); d['rough'] = s.lerp(d['rough'], .86, k); d['metal'] = s.mul(d['metal'], s.sub(1., k)); d['normal'] = s.bump(s.add(s.mul(f, .8), s.mul(f, n2, 1.1), s.mul(f, s.noise(260., 3., .6, 7), .6)), .0035, d['normal'], .9); d['ao'] = s.max(d['ao'], s.mul(f, .85))
    return d

def lacquer(s, paint=0x7c0a10, wear=.5, orn=None, relief=.0045, gild='leaf', fade=.4, inner=False, frost=.45, crack=.8):
    """Red lacquer in many coats over an older green one over planks. orn: picture with relief, gold and outline."""
    wood = s.photo('brown_planks_03', 'gw', tint=0x7d5a3a, vary=.9, bump=.8); blue = s.photo('blue_painted_planks', 'gb', vary=.42, tint=paint, bump=.30)
    raw = s.photo('blue_painted_planks', 'gb')['color']; q = node(s.m, 'SeparateColor', {0: raw}).outputs; peel = s.inv(s.ramp(s.op('DIVIDE', s.sub(q[2], q[0]), s.add(q[0], q[1], q[2], .02)), -.01, .11))      # where the photographed paint is gone
    n1, n2, n3 = s.noise(1.7, 4., .6, 1), s.noise(14., 6., .65, 2), s.noise(70., 4., .6, 3); zone = s.ramp(s.add(n1, s.mul(s.r[1], .16), s.mul(s.edge, .20)), .60 - wear * .16, .82 - wear * .16)
    F = s.max(s.mul(s.add(peel, s.mul(s.sub(n3, .5), .5)), zone, .95), s.add(s.mul(s.edge, .80), s.mul(s.sub(n2, .5), 1.15), s.mul(s.sub(n3, .5), .45), wear * .34 - .34))
    F = s.max(F, s.mul(s.ramp(s.grain(3.5, 90., 5., 4), .73 - wear * .05, .76 - wear * .05), .62))                                                      # long scratches
    offred, offold = s.ramp(F, .52, .56), s.ramp(F, .64, .70)
    # the red itself: darker where the coats lie thick, faded where the sun reaches it, brush marks, a fine net of cracks
    red = s.mix(blue['color'], s.dark(blue['color'], .45), s.mul(s.ramp(n1, .42, .70), .55)); red = s.mix(red, 0xa8483a, s.mul(s.ramp(s.up, .1, .9), s.ramp(s.noise(3.1, 5., .6, 8), .4, .7), fade)); red = s.mix(red, s.dark(red, .58), s.mul(s.r[0], .75)); red = s.mix(red, 0x8a2a1c, s.mul(s.ramp(s.r[2], .55, 1.), .30)); brush = s.grain(2.2, 260., 4., 9)
    red = s.mix(red, s.dark(red, .70), s.mul(s.ramp(brush, .40, .68), .45)); cr = s.cells(85., s.P, warp=.7); cz = s.mul(s.ramp(s.noise(3.7, 4., .6, 11), .48, .66), crack, s.ramp(s.noise(24., 3., .6, 12), .35, .6)); line = s.mul(s.inv(s.ramp(cr, .010, .050)), cz); red = s.mix(red, 0x1c0405, s.mul(line, .85))
    old = s.mix(s.col(0x1f3a2b), s.col(0x41604a), n2); under = s.mix(old, wood['color'], offold); c = s.mix(red, under, offred)
    rough = s.lerp(s.add(.20, s.mul(brush, .16), s.mul(s.ramp(n1, .35, .7), .20), s.mul(line, .4), s.mul(s.ramp(n3, .5, .8), .10)), s.lerp(.62, s.add(s.mul(wood['rough'], .5), .42), offold), offred)
    coat = s.sub(1., s.add(s.mul(offred, .45), s.mul(offold, .55))); h = s.add(coat, s.mul(brush, .10), s.mul(line, -.22)); nrm = photo.mix(s.m, blue, wood, offold)['normal']; metal = s.v(0.)
    if orn is not None:
        o = s.pic(orn); high, gold, ink = o[0], o[1], o[2]; worn = s.add(s.mul(s.ramp(high, .45, .8), .55), s.mul(s.sub(n2, .5), 1.3), s.mul(s.sub(n3, .5), .6), s.mul(s.edge, .5)); bare = s.ramp(worn, .74 - wear * .22, .84 - wear * .22); c = s.mix(c, 0x0a0506, s.mul(ink, s.sub(1., s.mul(offred, .9)), .92))
        # leaf laid in squares over red clay, rubbed through on the high places
        sq = s.cells(13., s.P, 'F1', .35)[1]; q2 = node(s.m, 'SeparateColor', {0: sq}).outputs; leaf = s.mix(s.col(0xc58f35), s.col(0xe6bb63), s.add(s.mul(q2[0], .5), s.mul(n2, .5))); clay = s.mix(s.col(0x6b2417), wood['color'], s.ramp(worn, .92 - wear * .2, 1.05 - wear * .2)); gc = s.mix(leaf, clay, bare)
        gone = s.mul(gold, s.sub(1., s.mul(offold, .85))); c = s.mix(c, gc, gone); wash = s.mul(gold, s.inv(s.ramp(s.add(high, s.mul(s.sub(n3, .5), .12)), .06, .42)), 1. if relief > .004 else .35); c = s.mix(c, 0x241206, s.mul(wash, .82)); gm = s.mul(gone, s.sub(1., bare)); rough = s.lerp(rough, s.lerp(s.add(.24, s.mul(n2, .20), s.mul(q2[1], .10)), .72, bare), gone); rough = s.lerp(rough, .7, s.mul(wash, .8)); metal = s.mul(gm, s.sub(.97, s.mul(wash, .75)))
        nrm = s.bump(high, relief * 1.6, nrm, 1.); h = s.mul(h, s.sub(1., s.mul(gold, .8)))
    nrm = s.bump(h, .0011, nrm, .9); nrm = s.bump(s.mul(wood['ao'], offold), .0016, nrm, .6)
    return weather(s, s.done(c, rough, metal, nrm), .85, frost)
def candy(s, stripe=5.4, frost=.35):
    """Red and cream lacquer in a spiral on a turned wooden pole; hands have worn it."""
    wood = s.photo('brown_planks_03', 'gw', tint=0x8a6a48, vary=.8); n1, n2, n3 = s.noise(3., 4., .6, 1), s.noise(22., 6., .65, 2), s.noise(110., 4., .6, 3); u = s.op('FRACT', s.add(s.mul(s.s, stripe), s.op('DIVIDE', s.t, .2388), s.mul(s.sub(n2, .5), .035)))
    band = s.mul(s.ramp(u, .02, .035), s.inv(s.ramp(u, .50, .515))); thin = s.mul(s.ramp(u, .70, .708), s.inv(s.ramp(u, .775, .783))); r = s.max(band, thin); red, cream = s.mix(s.col(0x8f0b12), s.col(0x5c070c), n1), s.mix(s.col(0xd9ccae), s.col(0xb39a6d), s.ramp(n1, .35, .72)); c = s.mix(cream, red, r)
    F = s.add(s.mul(s.sub(n2, .5), 1.2), s.mul(s.sub(n1, .5), .9), s.mul(s.sub(n3, .5), .4), s.mul(s.edge, .3)); off = s.ramp(F, .33, .37); cr = s.cells(60., s.P, warp=.5); line = s.mul(s.inv(s.ramp(cr, .015, .06)), s.ramp(s.noise(5., 4., .6, 11), .42, .6)); c = s.mix(s.mix(c, 0x24140c, s.mul(line, .8)), wood['color'], off); brush = s.grain(300., 3., 3., 9)
    return weather(s, s.done(c, s.lerp(s.add(.20, s.mul(n1, .22), s.mul(line, .3)), .72, off), 0., s.bump(s.add(s.sub(1., off), s.mul(line, -.4), s.mul(r, .22), s.mul(brush, .08)), .0009, photo.mix(s.m, photo.plain(s.m, 0, .5, s.N), wood, off)['normal'], .9)), .75, frost)
def gold(s, wear=.5, frost=.35):
    """Gilded wood: mouldings, rope edge, scrolls that are carved free."""
    n2, n3 = s.noise(9., 7., .7, 2), s.noise(80., 4., .6, 3); wood = s.photo('brown_planks_03', 'gw', tint=0x6a4a2e, vary=.9); worn = s.add(s.mul(s.edge, .7), s.mul(s.sub(n2, .5), 1.4), s.mul(s.sub(n3, .5), .5)); clay, bare = s.ramp(worn, .56 - wear * .3, .64 - wear * .3), s.ramp(worn, .84 - wear * .3, .92 - wear * .3)
    q = node(s.m, 'SeparateColor', {0: s.cells(13., s.P, 'F1', .35)[1]}).outputs; leaf = s.mix(s.col(0xb67f2a), s.col(0xe2b75e), s.add(s.mul(q[0], .5), s.mul(n2, .5))); c = s.mix(s.mix(s.mix(leaf, 0x2c1a0a, s.mul(s.ramp(s.add(s.corner, s.mul(s.sub(n2, .5), .5)), .06, .45), .85)), 0x6b2417, clay), wood['color'], bare)
    return weather(s, s.done(c, s.lerp(s.add(.22, s.mul(n2, .22), s.mul(q[1], .1)), .75, clay), s.mul(s.sub(1., clay), s.sub(.97, s.mul(s.ramp(s.corner, .05, .5), .7))), s.bump(s.add(s.mul(s.sub(1., clay), .5), s.mul(n3, .22)), .0010, photo.mix(s.m, photo.plain(s.m, 0, .5, s.N), wood, bare)['normal'], .9)), .95, frost)
def brass(s, polish=.5, frost=.3, tone=0xb58a3e):
    """Cast brass: a pitted skin, brown and green tarnish in the hollows, bright where sleeves and hands rub."""
    st = s.photo('metal_plate_02', bump=.5, scale=.35); n1, n2, n3 = s.noise(5., 5., .6, 1), s.noise(28., 6., .7, 2), s.noise(190., 3., .6, 3); rub = s.ramp(s.add(s.mul(s.edge, .9), s.mul(s.sub(n2, .5), .8), s.mul(s.sub(n1, .5), .5), polish * .5 - .25), .28, .62); tar = s.ramp(s.add(s.mul(s.corner, 1.1), s.mul(s.sub(n2, .5), 1.1), s.mul(s.sub(n1, .5), .6)), .28, .75); green = s.mul(tar, s.ramp(s.noise(11., 5., .7, 9), .58, .70))
    c = s.mix(s.mix(s.col(tone), s.col(0x7c5a28), s.ramp(n1, .35, .7)), s.col(0xe8c578), rub); c = s.mix(c, 0x2e2010, s.mul(tar, .85)); c = s.mix(c, 0x4e7a66, s.mul(green, .75)); lines = s.ramp(s.noise(1., 3., .6, 4, s.P, (30., 500., 900.)), .66, .72); hair = s.ramp(s.noise(1., 3., .6, 5, s.P, (700., 40., 300.)), .68, .73)
    return weather(s, s.done(c, s.add(s.lerp(.36, .15, rub), s.mul(tar, .38), s.mul(n2, .14), s.mul(s.max(lines, hair), .12)), s.sub(1., s.mul(s.max(green, s.mul(tar, .35)), .85)), s.bump(s.add(s.mul(n3, .5), s.mul(n2, .6), s.mul(s.max(lines, hair), -.35)), .0006, st['normal'], .7)), .55, frost)
def iron(s, rust=.5, shoe=False, frost=.35):
    """Forged iron: scale and hammer marks, rust where water stands; the sole of a runner is ground bright by ice."""
    st = s.photo('metal_plate_02', tint=0x4a4744, vary=.9, scale=.6); n1, n2, n3 = s.noise(3.2, 5., .65, 1), s.noise(24., 7., .7, 2), s.noise(150., 4., .65, 3); ham = s.cells(55., s.P, 'SMOOTH_F1', 1.)[0]; z = s.add(s.mul(s.sub(n1, .5), 1.5), s.mul(s.sub(n2, .5), 1.0), s.mul(s.corner, .55), s.mul(s.ramp(s.up, 0., 1.), .12), rust * .5 - .25); ru = s.ramp(z, .02, .30); deep = s.ramp(z, .28, .55)
    rc = s.mix(s.mix(s.col(0x5a2c14), s.col(0x9a5020), n2), s.col(0x2c150b), s.mul(n3, .7)); c = s.mix(st['color'], rc, s.mul(ru, .94)); c = s.mix(c, 0xa8622c, s.mul(deep, s.ramp(n3, .5, .7), .7)); rough = s.lerp(s.add(s.mul(st['rough'], .5), .20), s.add(.72, s.mul(n3, .2)), ru); metal = s.sub(1., s.mul(ru, .92)); h = s.add(s.mul(ham, .35), s.mul(ru, .35), s.mul(ru, n3, .9)); edge = s.ramp(s.add(s.mul(s.edge, .9), s.mul(s.sub(n2, .5), .9)), .55, .75); c = s.mix(c, 0x9a9fa3, s.mul(edge, .8)); metal = s.max(metal, edge); rough = s.lerp(rough, .28, edge)
    if shoe:
        k = s.ramp(s.add(s.mul(s.up, -1.), s.mul(s.sub(n2, .5), .5), s.mul(s.edge, .15)), .35, .75); sc = s.grain(1.5, 900., 5., 5); c = s.mix(c, s.mix(s.col(0xa9b0b6), s.col(0x6d7378), sc), k); rough = s.lerp(rough, s.add(.12, s.mul(sc, .26)), k); metal = s.max(metal, k); h = s.lerp(h, s.mul(sc, .30), k)
    return weather(s, s.done(c, rough, metal, s.bump(h, .0014, st['normal'], .9)), .5, frost)
def wood(s, tint=0x6d4a2d, worn=.5, frost=.5, snow_low=0., oil=.0):
    a = s.photo('brown_planks_03', 'gw', tint=tint, vary=1.1, bump=1.2); n1, n2 = s.noise(2.6, 5., .6, 1), s.noise(18., 6., .65, 2); pale = s.ramp(s.add(s.mul(s.edge, .8), s.mul(s.sub(n1, .5), 1.2), worn * .5 - .3), .15, .6); c = s.mix(a['color'], s.mix(a['color'], 0xa98a66, .55), pale); c = s.mix(c, s.dark(c, .6), s.mul(s.r[2], .5)); sc = s.ramp(s.grain(3., 120., 5., 4), .70, .74); c = s.mix(c, 0xb39770, s.mul(sc, .5))
    return weather(s, s.done(c, s.add(s.mul(a['rough'], .5), .38 - oil * .25, s.mul(n2, .1)), 0., s.bump(s.mul(sc, -1.), .0008, a['normal'], .8)), .9, frost, frost_low=snow_low)
def leather(s, tint=0x4a2113, frost=.3, stitch=None):
    """Tufted seat: grain, creases that run into the buttons, pale rubbed tops, cracks where people sit."""
    a = s.photo('brown_leather', tint=tint, vary=1.3, bump=1.7, scale=.8); b = s.photo('brown_leather', tint=0xa87a4d, vary=.8, scale=.8); n1, n2, n3 = s.noise(4., 5., .6, 1), s.noise(26., 6., .65, 2), s.noise(120., 4., .6, 3); rub = s.ramp(s.add(s.mul(s.edge, .55), s.mul(s.shade, .30), s.mul(s.sub(n1, .5), 1.2), s.mul(s.sub(n2, .5), .8)), .42, .85); c = s.mix(a['color'], b['color'], s.mul(rub, .62))
    fold_ = s.cells(20., s.P, warp=1.4); cz = s.ramp(s.noise(5., 4., .6, 12), .42, .62); line = s.mul(s.inv(s.ramp(fold_, .01, .07)), cz); c = s.mix(c, 0x160a06, s.mul(line, .7)); c = s.mix(c, s.dark(c, .4), s.ramp(s.corner, .25, .9))
    return weather(s, s.done(c, s.add(s.mul(a['rough'], .45), .16, s.mul(rub, .18), s.mul(line, .25), s.mul(n1, .10)), 0., s.bump(s.add(s.mul(line, -.8), s.mul(n2, .5)), .0016, a['normal'], .8)), .6, frost)
def hemp(s, tint=0xa88a5a, frost=.4):
    """Rope strands: twisted yarn with loose fibres."""
    y = s.op('SINE', s.add(s.mul(s.s, 1450.), s.op('DIVIDE', s.t, .0026))); f = s.grain(60., 900., 4., 2); n1 = s.noise(9., 5., .6, 1); c = s.mix(s.mix(s.col(tint), s.col(0x5d4526), s.ramp(n1, .4, .75)), s.col(0xd0b98a), s.mul(s.ramp(y, -.2, 1.), f)); c = s.mix(c, s.dark(c, .3), s.ramp(s.corner, .2, .9))
    return weather(s, s.done(c, s.add(.80, s.mul(f, .12)), 0., s.bump(s.add(s.mul(y, .45), s.mul(f, 1.)), .0010, None, .9)), .5, frost)
def canvas(s, tint=0x7a5c38, frost=.45):
    """The gift sack: thick woven wool, faded on the folds, a few patches and seams."""
    a = s.photo('wool_boucle', scale=1.3, bump=2.); w = s.photo('knitted_fleece', tint=tint, vary=.9, bump=2.2, scale=1.25); n1, n2, n3 = s.noise(2.4, 5., .6, 1), s.noise(16., 6., .65, 2), s.noise(300., 3., .7, 3); wv = s.mul(s.op('SINE', s.mul(s.s, 1500.)), s.op('SINE', s.mul(s.t, 1500.))); c = s.mix(w['color'], s.mix(w['color'], 0xa8926a, .50), s.ramp(s.add(s.mul(s.edge, .6), s.mul(s.sub(n1, .5), 1.4), s.mul(s.shade, .2)), .30, .8)); c = s.mix(c, s.dark(c, .45), s.ramp(s.corner, .15, .8)); c = s.mix(c, s.dark(c, .7), s.mul(s.ramp(n2, .5, .7), .6)); c = s.mix(c, 0xb39c74, s.mul(s.ramp(n3, .60, .76), .40)); snag = s.ramp(s.noise(1., 3., .6, 33, s.g, (22., 260., 1.)), .66, .72); c = s.mix(c, 0xc2ab82, s.mul(snag, .55)); rib = s.op('SINE', s.mul(s.t, 95.)); c = s.mix(c, 0x6b1a16, s.mul(s.ramp(s.op('ABSOLUTE', s.sub(s.op('FRACT', s.mul(s.s, 1.45)), .5)), .052, .046), s.sub(1., s.mul(s.ramp(n2, .5, .66), .7)), .85)); c = s.mix(c, 0x2a1c12, s.mul(s.ramp(s.noise(3.3, 6., .65, 21), .56, .70), .55))
    return weather(s, s.done(c, s.add(.80, s.mul(n2, .15)), 0., s.bump(s.add(s.mul(wv, .5), s.mul(n3, .6), s.mul(snag, .8)), .0013, w['normal'], .8)), .5, frost)
def glass(s, tint=0xdfe8ea): n = s.noise(12., 5., .6, 1); return weather(s, s.done(s.mix(s.col(tint), s.col(0x8f8a72), s.ramp(s.corner, .2, .8)), s.add(.05, s.mul(n, .10)), 0., s.bump(n, .0008, None, .4)), .5, .42)
def lamp(s, hexa=0xffb45a): n = s.noise(40., 4., .6, 1); return s.done(s.mix(s.col(hexa), s.dark(s.col(hexa), .45), n), s.v(.35), 0., s.N, s.v(1.))
def needles(s): n = s.noise(60., 4., .6, 1); return weather(s, s.done(s.mix(s.mix(s.col(0x2c5a34), s.col(0x5f8048), s.r[0]), s.col(0x24482a), n), s.add(.42, s.mul(n, .2)), 0., s.N), .5, .5)

def build(name, fn, mask):
    s = X(name, mask); d = fn(s); return d
