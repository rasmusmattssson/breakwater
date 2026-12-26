# What the soldiers' clothes are made of: one Blender material per surface, layered from the photographs in blender/photo with
# fading, folds, mud, wet hems, frost and worn edges. soldier.py bakes them (bake=color, bake=orm, bake=normal).
# One picture serves both teams. Cloth is painted in neutral greys around .5 and takes the team's colour in the game (PALETTE);
# leather, steel, brass, mud and snow keep their own colour. The picture "orm" says which is which:
#   red: open to the sky (1) or deep in a fold (0)    green: roughness    blue: 0 team colour .. .5 own colour .. 1 own colour, metal
import bpy
import photo as Q
N = 0xbcbcbc      # neutral: .5 in linear light

class Paint:
    """One material under construction: a layer (colour, roughness, relief) and what it counts as (code)."""
    def __init__(s, name):
        s.name = name; s.m, s.out = Q.start(name); m = s.m; g = Q.node(m, 'NewGeometry'); s.z = Q.node(m, 'SeparateXYZ', {0: Q.node(m, 'TexCoord').outputs['Object']}).outputs[2]; s.up = Q.node(m, 'SeparateXYZ', {0: g.outputs['Normal']}).outputs[2]; s.l = None; s.code = 0.
        s._n = {}
    def noise(s, f, seed=0, detail=5., rough=.6):
        k = (f, seed, detail); s._n[k] = s._n.get(k) or Q.noise(s.m, f, detail, rough, seed); return s._n[k]
    def ramp(s, x, a, b): return Q.ramp(s.m, x, a, b)
    def mul(s, *a):
        r = a[0]
        for b in a[1:]: r = Q.math(s.m, 'MULTIPLY', r, b)
        return r
    def add(s, a, b): return Q.math(s.m, 'ADD', a, b)
    def sat(s, a): return Q.math(s.m, 'ADD', a, 0., True)
    def lerp(s, a, b, f): return s.add(s.mul(a, Q.math(s.m, 'SUBTRACT', 1., f)), s.mul(b, f))
    def base(s, photo, tint=N, code=0., **k): s.l = Q.layer(s.m, photo, tint=tint, **k); s.code = code; return s
    def flat(s, tint=N, rough=.5, code=0.): s.l = Q.plain(s.m, tint, rough); s.code = code; return s
    def over(s, layer, f, code=None):
        """Another layer on top where f is 1."""
        s.l = Q.mix(s.m, s.l, layer, f)
        if code is not None: s.code = s.lerp(s.code, code, f)
        return s
    def coat(s, tint, rough, f, code=.5): return s.over(Q.plain(s.m, tint, rough, s.l['normal']), f, code)
    def light(s, k): s.l['color'] = Q.vec(s.m, 'SCALE', s.l['color'], k); return s
    def rougher(s, k): s.l['rough'] = s.sat(s.add(s.l['rough'], k)); return s
    # ---------- age and weather ----------
    def fade(s, big=.30, small=.18, f1=3.2, f2=17): return s.light(s.mul(s.lerp(1 - big, 1 + big, s.ramp(s.noise(f1, 1), .30, .70)), s.lerp(1 - small, 1 + small, s.ramp(s.noise(f2, 2), .30, .70))))
    def folds(s, d=.022, k=.55, power=1.): s.deep = s.sat(s.mul(Q.corners(s.m, d, power), 1.7)); return s.light(s.lerp(1., 1 - k, s.deep))
    def worn(s, r=.006, k=.35, wear=.42, patch=None): return s.light(s.lerp(1., 1 + k, Q.edges(s.m, r, wear, patch))).rougher(.0)
    def ridges(s, k=.30, a=.515, b=.57): p = Q.node(s.m, 'NewGeometry').outputs['Pointiness']; return s.light(s.lerp(1., 1 + k, s.ramp(p, a, b)))
    def stains(s, k=.22, f=6.5): return s.light(s.lerp(1., 1 - k, s.mul(s.ramp(s.noise(f, 5), .56, .64), s.ramp(s.noise(f * 6, 6), .35, .60))))
    def mud(s, top=.42, low=.05, k=.8):
        """Slush and earth from the ground up, wet and dark below."""
        h = s.add(s.z, s.mul(s.add(s.noise(8, 7), -.5), .55 * top)); f = s.ramp(h, top, low); s.light(s.lerp(1., .62, s.ramp(h, top * 1.25, top * .5))); s.rougher(s.mul(s.ramp(h, top * 1.1, top * .5), -.22)); return s.coat(0x574a3c, .82, s.mul(f, s.ramp(s.noise(45, 8), .38, .62), k))
    def hem(s, z0=.757, reach=.085):
        """The lowest edge of a coat has been dragged through wet snow."""
        h = s.add(s.z, s.mul(s.add(s.noise(11, 9), -.5), .10)); f = s.mul(s.ramp(h, z0 + reach, z0 + .01), s.ramp(s.z, z0 - .06, z0 - .02)); s.light(s.lerp(1., .56, f)); s.rougher(s.mul(f, -.26)); return s.coat(0x6d6256, .8, s.mul(f, s.ramp(s.noise(60, 10), .50, .66), .55))
    def frost(s, k=.75, low=1.0, f=70, start=.25, clump=.52):
        """Dry snow caught on whatever faces up: a dusting, thickest on top."""
        n = s.add(s.add(s.mul(s.noise(f / 6, 12), .30), s.mul(s.noise(f, 11, 8.), .35)), s.mul(s.noise(f * 4.5, 13), .35)); up = s.ramp(s.up, start, .95); t = s.ramp(s.add(n, s.mul(up, .16)), clump + .06, clump + .27); g = s.mul(t, s.ramp(s.up, start - .1, start + .25), s.ramp(s.z, low, low + .15), k); snow = Q.layer(s.m, 'snow_02', tint=0xe9f0f8, scale=.12, vary=.35, bump=1.4); snow['rough'] = .62; return s.over(snow, g, .5)
    # ---------- into the picture ----------
    def finish(s, kind, ao=.35):
        m, L = s.m, s.m.node_tree.links; l = s.l; o = m.node_tree.nodes['Material Output']
        if kind == 'normal': Q.finish(m, s.out, l, 0., 0.); return m
        if kind == 'color': shade = s.add(s.mul(l['ao'], ao), 1 - ao); c = Q.vec(m, 'SCALE', l['color'], shade)
        else: a = Q.node(m, 'AmbientOcclusion', {'Distance': .09}, samples=10).outputs['AO']; c = Q.node(m, 'CombineColor', {0: a, 1: l['rough'], 2: s.code}).outputs[0]
        e = Q.node(m, 'Emission', {0: c}); L.new(e.outputs[0], o.inputs[0]); return m

WOOL, LEATHER, STEEL, CURLS = 'poly_wool_herringbone', 'brown_leather', 'metal_plate_02', 'curly_teddy_natural'
def leather(p, tint, edge, code=.5, bump=1.5, vary=.9, wear=.8): p.base(LEATHER, tint, code, scale=1.2, bump=bump, vary=vary, rough=-.06).fade(.22, .22, 5, 30).folds(.012, .6); w = Q.edges(p.m, .005, .50); return p.over(Q.layer(p.m, LEATHER, tint=edge, scale=1.2, vary=.5, rough=.18), p.mul(w, wear))
def cloth(p, photo=WOOL, scale=2.4, vary=1.1, bump=1.3): return p.base(photo, scale=scale, vary=vary, bump=bump, rough=.05)
def pills(p, k=.12, f=230): return p.light(p.lerp(1., 1 + k, p.ramp(p.noise(f, 21, 2.), .58, .70)))
def steel(p, tint, bright, dark, wear=.45, rough=.1): p.base(STEEL, tint, 1., scale=.25, vary=.7, bump=1.5, rough=-.22 + rough).fade(.20, .25, 9, 60); p.coat(dark, .85, p.mul(Q.corners(p.m, .006, 1.), 1.3), .62); return p.over(Q.plain(p.m, bright, .26, p.l['normal']), p.mul(Q.edges(p.m, .0022, wear), .85), 1.)

RECIPES = {
    'cloth': lambda p: cloth(p).fade(.26, .16).folds(.028, .52).ridges(.22).stains(.25).mud(.50, .06),
    'sweater': lambda p: pills(p.base('knitted_fleece', scale=3., vary=.7, bump=.5, rough=.05)).fade(.18, .14).folds(.030, .50).ridges(.12).stains(.14, 5).frost(.62, 1.26, 90),
    'parka': lambda p: cloth(p, WOOL, 3.0, 1.0, 1.1).fade(.26, .15).folds(.024, .58).ridges(.30).worn(.008, .20, .30).stains(.22).hem().frost(.90, 1.16),
    'hat': lambda p: p.base('velour_velvet', scale=1.6, vary=1.5, bump=1.2).fade(.22, .20, 7, 30).folds(.016, .55).ridges(.28).frost(.70, 1.5, 90),
    'fur': lambda p: p.base(CURLS, scale=.62, vary=1.5, bump=1.5).fade(.10, .16, 9, 42).folds(.007, .62, 1.).coat(0xc9b48e, .95, p.mul(p.ramp(p.noise(26, 14), .52, .72), .32), .30).coat(0x8d8478, .7, p.mul(p.ramp(p.add(p.z, p.mul(p.add(p.noise(30, 15), -.5), .10)), .80, .745), .72)).frost(.85, .70, 150, .05, .54),
    'knit': lambda p: pills(p.base('knitted_fleece', scale=2., vary=.8, bump=.5)).fade(.15, .13, 7, 30).folds(.006, .55).frost(.70, 1.40, 110, .3),
    'knit2': lambda p: pills(p.base('knitted_fleece', scale=2., vary=.7, bump=.5), .06).fade(.09, .10, 7, 30).folds(.006, .48).coat(0xb0a694, .95, p.mul(p.ramp(p.noise(9, 16), .50, .70), .40)).frost(.55, 1.40, 110, .3),
    'gear': lambda p: cloth(p, WOOL, 1.5, .8, 1.).fade(.24, .20, 5, 26).folds(.014, .60).worn(.0035, .55, .46).rougher(-.10).stains(.3, 11).frost(.55, 1.05, 110, .55),
    'mark': lambda p: cloth(p, 'velour_velvet', 1.4, 1.1).fade(.12, .12, 8, 40).folds(.006, .5).worn(.002, .15),
    'web': lambda p: cloth(p, WOOL, 1.0, 1.0).light(1.22).fade(.18, .2, 9, 50).folds(.006, .55).worn(.0016, .5, .5),
    'webdark': lambda p: cloth(p, WOOL, 1.0, 1.0).light(.70),
    'strap': lambda p: leather(p, 0x5f3b22, 0x8d6a47, .5, 1.5, .7, .45),
    'glove': lambda p: leather(p, N, 0xc8b79c, 0., 1.2, .45, .45).folds(.008, .5).frost(.25, .6, 120, .6),
    'boot': lambda p: leather(p, 0x4b3424, 0x8d6c4b).mud(.17, .02, .9).frost(.75, .02, 90, .45, .50),
    'sole': lambda p: p.flat(0x1b1917, .82, .5).coat(0x5d5144, .9, p.mul(p.ramp(p.noise(50, 3), .42, .62), .7)).coat(0xd8e2ec, .7, p.mul(Q.corners(p.m, .006), p.ramp(p.noise(80, 4), .40, .60))),
    'pad': lambda p: leather(p, N, 0x9d948a, 0., 1.4, .6, .6).mud(.62, .30, .55),
    'mag': lambda p: steel(p, 0x33363a, 0x8c8f92, 0x3a2a1e, .36, .22),
    'metal': lambda p: steel(p, 0x4a4e54, 0xb4b8bd, 0x47301f, .5),
    'buckle': lambda p: steel(p, 0x9c7738, 0xe0bd70, 0x35402f, .55, .05),
    'dark': lambda p: p.flat(0x0d0d0e, .8, .5), 'lens': lambda p: p.flat(0x10181c, .1, .5),
    'stitch': lambda p: p.flat(N, .85).light(1.42).fade(.1, .25, 9, 120), 'light': lambda p: p.flat(N, .85).light(1.35), 'seam': lambda p: p.flat(N, .9).light(.42),
    'lace': lambda p: p.base(WOOL, 0x8b7552, .5, scale=.5).fade(.2, .25, 30, 200).mud(.17, .02, .7),
    'bauble1': lambda p: p.flat(N, .12).fade(.05, .05, 20, 90).rougher(p.mul(p.ramp(p.noise(60, 5), .48, .66), .22)).folds(.004, .6).frost(.85, .5, 160, .35, .52),
    'cane1': lambda p: p.flat(N, .20).fade(.06, .08, 20, 120).rougher(p.mul(p.ramp(p.noise(90, 5), .45, .62), .25)).folds(.004, .5).frost(.6, .5, 160, .5, .54),
}
def helmet(p):
    """Painted steel: paint in the team's colour, chipped to bare metal, rust round the chips, long scratches, snow on top."""
    p.base('green_metal_rust', scale=.55, vary=.8, bump=1.6, rough=.06).fade(.20, .16, 6, 34).folds(.010, .55); st = Q.layer(p.m, STEEL, tint=0x9aa0a6, scale=.3, vary=.8); st['rough'] = .34
    e = Q.edges(p.m, .006, .42, 160.); n = p.ramp(p.noise(38, 17, 9., .72), .655, .675); q = Q.node(p.m, 'TexNoise', {'Vector': Q.vec(p.m, 'MULTIPLY', Q.node(p.m, 'TexCoord').outputs['Object'], (30., 30., 420.)), 'Scale': 1., 'Detail': 3.}).outputs[0]; scr = p.mul(p.ramp(q, .665, .69), p.ramp(p.noise(9, 18), .50, .60)); chip = p.sat(p.add(p.add(e, n), scr)); p.coat(0x5a321c, .8, p.mul(p.sat(p.add(p.ramp(p.noise(38, 17, 9., .72), .615, .655), p.mul(e, .7))), .8)); return p.over(st, chip, 1.).frost(.80, 1.72, 90, .55, .50)
RECIPES['helmet'] = helmet
SAME = {'legs': 'cloth', 'gear2': 'gear', 'mark2': 'mark', 'bauble2': 'bauble1', 'bauble3': 'bauble1', 'cane2': 'cane1', 'mask': 'gear', 'skin': 'cloth', 'toe': 'boot'}
def make(name, kind):
    """name: surface of the fine model. kind: color, orm or normal."""
    p = Paint(f'{name}!{kind}'); return RECIPES[SAME.get(name, name)](p).finish(kind)
