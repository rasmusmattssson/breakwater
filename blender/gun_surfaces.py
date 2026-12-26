# Real surfaces for the guns, the grenade and the knife: every surface name gets a layered material (what it is made of, how it was
# finished, how it has been used), baked by gun_kit.py into three pictures: colour, orm (occlusion, roughness, metal) and normal.
# All sizes are millimetres. Colours come from src/weapons/guns/common.js, so there is one place to change them.
# Only what is finer than a texel (moulding grain, brush lines) or must stay razor sharp (candy stripes, knitting) is left to the shader.
import os, re, math
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATTERN = dict(metal=0, polymer=1, rubber=2, steel=3, grip=4, wood=5, paint=6, plain=10, candy=13, lacquer=14, satin=15, nordic=16, glow=17, stipple=18, hull=19, sugar=20)

def surfaces():
    """{ name: (linear colour, roughness, metal, wear, pattern) } read from the game's own table."""
    out = {'dark': ((.0015, .0015, .0015), .9, .1, 0, 'metal')}; lin = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    rgb = lambda h: tuple(lin((int(h, 16) >> s & 255) / 255) for s in (16, 8, 0))
    for l in open(os.path.join(ROOT, 'src/weapons/guns/common.js')):
        m = re.match(r"\s+(\w+): surf\(0x([0-9a-f]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?(?:, P\.(\w+))?\)", l)
        if m: out[m[1]] = (rgb(m[2]), float(m[3]), float(m[4]), float(m[5] or .5), m[6] or 'metal')
        m = re.match(r"\s+(\w+): candy\(0x([0-9a-f]+)", l)
        if m: out[m[1]] = (rgb(m[2]), .13, 0, .42, 'candy')
    return out

def places(id):
    """Where hands rub, where the shells leave and where the muzzle is: [(x, y, up)] in mm, from the gun's own description."""
    p = os.path.join(ROOT, f'src/weapons/guns/{id}-blender.js'); out = {}
    if not os.path.exists(p): return out
    s = open(p).read(); names = {n: eval(v) for n, v in re.findall(r"\b([A-Za-z]\w*) = (-?[\d.]+)", s)}
    for n in ('muzzle', 'eject', 'leftHand', 'rightHand'):
        m = re.search(n + r": \[([^\]]+)\]", s)
        if m:
            try: x, y, f = eval('[' + m[1] + ']', {}, names); out[n] = (x * 1000, f * 1000, y * 1000)
            except Exception as e: print('[surfaces]', id, n, e)
    return out

USED = dict(firework=[(0, 256, 4, 50), (-30, 256, 40, 40), (0, -60, 50, 30), (0, 80, 100, 26), (0, -300, 0, 50)], snowball=[(0, 285, 10, 44), (0, -60, 60, 30), (-86, 118, 60, 60), (0, 480, 56, 44), (0, -300, 20, 50)], revolver=[(0, 192, 46, 30), (0, 0, 56, 26), (-16, 40, 34, 30), (0, -50, -92, 30)], smg=[(0, 88, -46, 30), (-17, 104, 66, 40), (0, 259, 44, 22), (0, -72, 24, 18)], pistol=[(0, 128, 44, 26), (0, -48, 40, 20), (0, -48, -94, 20)], shotgun=[(0, 60, 14, 46), (0, 628, 54, 60), (0, 250, 20, 24), (0, -250, 0, 30)],
            lmg=[(0, 40, 80, 30), (-19, 232, 36, 26), (0, 706, 56, 40), (0, 330, 24, 40), (-36, 118, 0, 26)],
            dmr=[(0, 100, -8, 40), (0, 772, 56, 40), (0, 270, 30, 30), (-16, 140, 64, 26)],
            sniper=[(0, 90, -30, 34), (20, 0, 66, 40), (0, 500, 40, 30), (0, 868, 62, 50)], ar=[(0, 100, -40, 36), (0, 480, 56, 30), (0, 300, 20, 30)])

class V:
    """A number (or a vector) somewhere in a node tree, so materials can be written as ordinary sums."""
    def __init__(s, t, k): s.t, s.k = t, k
    def __add__(s, o): return s.t.math('ADD', s, o)
    def __sub__(s, o): return s.t.math('SUBTRACT', s, o)
    def __mul__(s, o): return s.t.math('MULTIPLY', s, o)
    def __truediv__(s, o): return s.t.math('DIVIDE', s, o)
    def __rsub__(s, o): return s.t.math('SUBTRACT', o, s)
    def __neg__(s): return s.t.math('MULTIPLY', s, -1)
    __radd__, __rmul__ = __add__, __mul__

class Tree:
    def __init__(t, N, L, mask, mm, spots, id=''):
        t.id, t.seed = id, sum(map(ord, id)) % 7
        t.N, t.L, t.spots, t.mm, t.tx = N, L, spots, mm, mm / mask.size[0]; g = N.new('ShaderNodeNewGeometry'); t.P = V(t, g.outputs['Position'])
        t.up = t.xyz(V(t, g.outputs['Normal']))[2]; t.side = t.math('ABSOLUTE', t.xyz(V(t, g.outputs['Normal']))[0]); t.x, t.f, t.y = t.xyz(t.P)
        u = N.new('ShaderNodeUVMap'); t.uv = t.vec('SCALE', V(t, u.outputs[0]), mm)          # the flat layout, in mm: scratches live here
        i = N.new('ShaderNodeTexImage'); i.image = mask; i.interpolation = 'Cubic'; L.new(u.outputs[0], i.inputs[0]); c = N.new('ShaderNodeSeparateColor'); L.new(i.outputs[0], c.inputs[0])
        t.ao, t.edge, t.near = (V(t, c.outputs[k]) for k in range(3)); t.cav = 1 - t.near; t.memo = {}
    def set(t, s, v):
        if isinstance(v, V): t.L.new(v.k, s)
        elif isinstance(v, (tuple, list)): s.default_value = (*v, 1)[:len(s.default_value)]
        else: s.default_value = v
    def math(t, op, a, b=None, clamp=False):
        q = t.N.new('ShaderNodeMath'); q.operation = op; q.use_clamp = clamp; t.set(q.inputs[0], a)
        if b is not None: t.set(q.inputs[1], b)
        return V(t, q.outputs[0])
    def vec(t, op, a, b=None):
        q = t.N.new('ShaderNodeVectorMath'); q.operation = op; t.set(q.inputs[0], a)
        if op == 'SCALE': t.set(q.inputs['Scale'], b)
        elif b is not None: t.set(q.inputs[1], b)
        return V(t, q.outputs['Value' if op in ('LENGTH', 'DISTANCE', 'DOT_PRODUCT') else 'Vector'])
    def xyz(t, v): q = t.N.new('ShaderNodeSeparateXYZ'); t.set(q.inputs[0], v); return [V(t, q.outputs[k]) for k in range(3)]
    def join(t, x, y, z): q = t.N.new('ShaderNodeCombineXYZ'); [t.set(q.inputs[k], v) for k, v in enumerate((x, y, z))]; return V(t, q.outputs[0])
    def ramp(t, a, b, x, lo=0, hi=1, soft=True):
        """0 below a, 1 above b (or the other way round when a > b), smooth between."""
        if not isinstance(a, V) and not isinstance(b, V) and a > b: a, b, lo, hi = b, a, hi, lo
        q = t.N.new('ShaderNodeMapRange'); q.interpolation_type = 'SMOOTHSTEP' if soft else 'LINEAR'; q.clamp = True
        for n, v in (('Value', x), ('From Min', a), ('From Max', b), ('To Min', lo), ('To Max', hi)): t.set(q.inputs[n], v)
        return V(t, q.outputs[0])
    def clamp(t, x): return t.math('ADD', x, 0, True)
    def max(t, a, b): return t.math('MAXIMUM', a, b)
    def mix(t, a, b, k):
        """Colours: a where k is 0, b where k is 1."""
        q = t.N.new('ShaderNodeMix'); q.data_type = 'VECTOR'; q.clamp_factor = True; t.set(q.inputs[0], k)
        for i, v in ((4, a), (5, b)): t.set(q.inputs[i], v)
        return V(t, q.outputs[1])
    def lerp(t, a, b, k): return a + (b - a) * k if isinstance(a, V) or isinstance(b, V) else k * (b - a) + a
    def times(t, c, k): return t.vec('SCALE', c, k) if not isinstance(k, (tuple, list)) else t.vec('MULTIPLY', c, k)
    def warp(t, v, size, much, seed=0):
        q = t.N.new('ShaderNodeTexNoise'); t.set(q.inputs['Vector'], t.vec('ADD', v, (seed * 31.7, seed * 17.3, seed * 7.9))); q.inputs['Scale'].default_value = 1 / size; q.inputs['Detail'].default_value = 1
        return t.vec('ADD', v, t.vec('SCALE', t.vec('SUBTRACT', V(t, q.outputs[1]), (.5, .5, .5)), much * 2))
    def noise(t, size, detail=2, seed=0, at=None, stretch=None, rough=.55):
        """Clouds about `size` mm across, spread evenly over 0..1. stretch: longer along an axis."""
        key = (size, detail, seed, id(at), stretch, rough)
        if key in t.memo: return t.memo[key]
        v = t.vec('ADD', at or t.P, (seed * 131.7, seed * 57.3, seed * 97.9)); q = t.N.new('ShaderNodeTexNoise')
        if stretch: v = t.vec('DIVIDE', v, stretch)
        t.set(q.inputs['Vector'], v); q.inputs['Scale'].default_value = 1 / size; q.inputs['Detail'].default_value = detail; q.inputs['Roughness'].default_value = rough
        t.memo[key] = r = t.ramp(.27, .73, V(t, q.outputs[0]), soft=False); return r
    def cells(t, size, seed=0, at=None, stretch=None, flat=False):
        """Scattered points: (distance to the nearest in units of its cell, a random number for it)."""
        v = t.vec('ADD', at or t.P, (seed * 71.7, seed * 37.3, seed * 47.9)); q = t.N.new('ShaderNodeTexVoronoi'); q.voronoi_dimensions = '2D' if flat else '3D'
        if stretch: v = t.vec('DIVIDE', v, stretch)
        t.set(q.inputs['Vector'], v); q.inputs['Scale'].default_value = 1 / size; c = t.N.new('ShaderNodeSeparateColor'); t.L.new(q.outputs['Color'], c.inputs[0]); return V(t, q.outputs['Distance']), V(t, c.outputs[0])
    def scratches(t, long, apart, width, angle, seed, keep=.5, bend=1.2):
        """Single thin lines on the flat layout: long mm by width texels, one for every place `apart` mm wide, each with its own depth. keep: how many places carry one."""
        q = t.N.new('ShaderNodeVectorRotate'); q.rotation_type = 'Z_AXIS'; t.set(q.inputs['Vector'], t.warp(t.uv, 30, bend, seed)); q.inputs['Angle'].default_value = math.radians(angle); width *= t.tx
        d, r = t.cells(1, seed, V(t, q.outputs[0]), (long / 2 * apart / (width / 2), apart, 1), True); w = width / 2 / apart
        return t.ramp(w, w * .45, d) * t.ramp(1 - keep, 1, r, .3, 1) * t.math('GREATER_THAN', r, 1 - keep)
    def dents(t, size, apart, seed, keep=.3):
        d, r = t.cells(apart, seed); w = size / apart; return t.ramp(w, w * .3, d) * t.math('GREATER_THAN', r, 1 - keep)
    def twigs(t, size, seed):
        """Fir twigs laid on the side of the gun, each turned its own way: 1 on stem and needles."""
        P = t.vec('ADD', t.warp(t.join(t.f, t.y, t.x * .2), 14, 1.6, seed), (seed * 13.7, seed * 29.3, 0)); q = t.N.new('ShaderNodeTexVoronoi'); q.voronoi_dimensions = '2D'; t.set(q.inputs['Vector'], P); q.inputs['Scale'].default_value = 1 / size; q.inputs['Randomness'].default_value = .85
        k = t.xyz(V(t, q.outputs['Color'])); r = t.N.new('ShaderNodeVectorRotate'); r.rotation_type = 'Z_AXIS'; t.set(r.inputs['Vector'], t.vec('SUBTRACT', P, V(t, q.outputs['Position']))); t.set(r.inputs['Angle'], k[0] * 6.283); u, v, _ = t.xyz(V(t, r.outputs[0])); a = t.math('ABSOLUTE', v)
        half = size * .52; wide = t.ramp(half, -half * .5, u, .5, size * .27, False) * t.ramp(-half, -half * .7, u); needle = t.ramp(.62, .40, t.math('ABSOLUTE', t.math('FRACT', (u - a * .95) / 2.3 + 40.0) - .5) * 2) * t.ramp(wide * .82, wide, a, 1, 0)
        return t.max(needle, t.ramp(.75, .45, a) * t.ramp(half, half * .9, t.math('ABSOLUTE', u))) * t.math('GREATER_THAN', k[1], .16)
    def by(t, name, r):
        """1 close to a place of the gun (rightHand, muzzle, ...), 0 from r mm on."""
        p = t.spots.get(name); return 0 if not p else t.ramp(r, r * .35, t.vec('DISTANCE', t.P, p))

    # ---------- what all surfaces share ----------
    def common(t):
        t.big, t.mid, t.small, t.fine = t.noise(70, 2, 1), t.noise(17, 3, 2), t.noise(4.6, 3, 3), t.noise(1.5, 2, 4); t.chips = t.noise(11, 4, 7, rough=.65)
        t.touch = t.clamp(t.ramp(.12, .9, t.by('rightHand', 85) + t.by('leftHand', 95) * .8 + (t.mid - .5) * .5)) if t.spots.get('rightHand') else t.mid * .4
        t.soot = t.clamp((t.by('muzzle', 75) + t.by('eject', 42) * .8) * t.ramp(.2, .8, t.mid * .6 + t.small * .4, .35, 1))
        # scratches come in groups, each group its own way: from a sling, a crate, a belt buckle
        group = lambda k, long, apart, width, angle, keep, size: t.scratches(long, apart, width, angle + t.seed * 23, k + t.seed, keep) * t.ramp(.57, .80, t.noise(size, 2, 200 + k + t.seed))
        t.hair = t.max(t.max(group(1, 26, 2.2, 1.6, 14, .55, 34), group(2, 11, 1.5, 1.5, 71, .5, 21)), t.max(group(3, 48, 3.4, 1.8, -33, .6, 46), group(4, 6, 1.3, 1.5, 118, .5, 15)))
        t.used = 0 * t.ao
        for x, f, y, r in USED.get(t.id, ()): t.used = t.max(t.used, t.ramp(r, r * .3, t.vec('DISTANCE', t.P, (x, f, y))))
        t.used = t.clamp(t.used + t.by('eject', 30) * .8 + t.by('muzzle', 50) * .8)
        t.gouge = t.max(t.scratches(8, 9, 3.0, 33, 5, .22), t.scratches(5, 10, 3.4, -64, 6, .2)) * t.ramp(.45, .8, t.big * .5 + t.mid * .5, .15, 1)
        # smudges: the outline of fingers and a sleeve wiped along the gun
        d, r = t.cells(24, 6, t.warp(t.P, 9, 4, 3), (1, 1.5, 1)); t.prints = t.ramp(.62, .30, d) * t.ramp(.45, .7, r) * t.ramp(.2, .75, t.small, .55, 1)
        t.wipe = t.noise(5, 3, 8, t.warp(t.P, 30, 6, 4), (1, 11, 1.3))
        t.dirt = t.clamp(t.ramp(.30, .95, t.cav * .85 + (1 - t.ao) * .62 + (t.small - .5) * .42 + (t.mid - .5) * .3))
        t.dust = t.ramp(.35, .95, t.up) * t.ramp(.42, .85, t.mid * .6 + t.small * .4) * (1 - t.touch)
        return t
    def wearline(t, wear, bias=0):
        """How likely the finish is gone here: outer edges first, more where hands rub, broken up by grain."""
        return t.edge * (.42 + wear * .34) + (t.chips * .5 + t.small * .32 + t.fine * .18 - .5) * 1.0 + (t.big - .5) * .55 + t.touch * .06 + t.used * .16 - .05 + bias
    def chipped(t, wear, bias=0):
        """Paint knocked off: only where the gun takes knocks, elsewhere the edges are merely polished."""
        return t.wearline(wear, bias) + t.used * .07 - (1 - t.clamp(t.used + t.ramp(.48, .74, t.noise(38, 2, 190 + t.seed)))) * .18
    def photo(t, name, kind, u, v, wide, high):
        """A clean piece (u0..u1, v0..v1) of a photographed surface as grey 0..1, wide x high mm, mirrored at its borders. blender/photo, Poly Haven, CC0."""
        key = f'{name}-{kind}'; im = bpy.data.images.get(key)
        if not im: im = bpy.data.images.load(os.path.join(ROOT, 'blender', 'photo', name, kind + '.jpg')); im.name = key; im.colorspace_settings.name = 'Non-Color'
        P = t.warp(t.P, 30, 3, 37); x, f, y = t.xyz(P); n = t.N.new('ShaderNodeTexImage'); n.image = im
        t.set(n.inputs[0], t.join(t.math('PINGPONG', f / wide + 20.0, 1) * (u[1] - u[0]) + u[0], t.math('PINGPONG', (y + x * .8) / high + 20.0, 1) * (v[1] - v[0]) + v[0], 0)); return t.xyz(V(t, n.outputs[0]))[0]
    def patina(t):
        """Stains and wiped patches of a real steel plate, taken from between its joints."""
        if 'patina' not in t.memo: t.memo['patina'] = t.ramp(.22, .86, t.photo('metal_plate_02', 'rough', (.180, .330), (.575, .835), 62, 104), soft=False)
        return t.memo['patina']

GRIME, DUST, SOOT = (.026, .020, .0135), (.17, .165, .155), (.011, .0105, .010)

def soil(t, s, dirt=1, dust=.3, soot=1):
    """Grease and dust in the corners, burnt powder near the muzzle and the port."""
    k = t.clamp(t.dirt * .85 * dirt); s['col'] = t.mix(s['col'], GRIME, k); s['rough'] = t.lerp(s['rough'], .82, k); s['metal'] = s['metal'] * (1 - k * .8)
    k = t.clamp(t.soot * .62 * soot); s['col'] = t.mix(s['col'], SOOT, k); s['rough'] = t.lerp(s['rough'], .78, k); s['metal'] = s['metal'] * (1 - k * .55)
    k = t.clamp(t.dust * dust); s['col'] = t.mix(s['col'], DUST, k); s['rough'] = t.lerp(s['rough'], .9, k); s['metal'] = s['metal'] * (1 - k)
    return s

def coated(t, c, r, m, w):
    """Phosphated and oiled steel: stained in patches, browned with age, rubbed grey on the edges, bare where it was knocked."""
    pat = t.patina(); tone = .56 + t.big * .30 + t.mid * .20 + pat * .34; col = t.times(c, tone); warm = t.ramp(.50, .80, t.noise(38, 3, 11)); cold = t.ramp(.52, .8, t.noise(30, 2, 12))
    col = t.mix(col, t.times(col, (1.30, 1.02, .76)), warm * .85); col = t.mix(col, t.times(col, (.74, .94, 1.24)), cold * .75)
    rough = r - .07 + (pat - .45) * .30 + (t.wipe - .5) * .22 + (t.mid - .5) * .12 - t.prints * .14 - t.touch * .12; metal = m * 1.0; col = t.times(col, 1 - t.prints * .18)
    q = t.wearline(w); rub = t.ramp(.26, .74, q); col = t.mix(col, (.140, .137, .134), rub * .66); rough = t.lerp(rough, .30, rub * .7); metal = t.lerp(metal, .88, rub * .85)
    bare = t.ramp(.62, .78, t.chipped(w, .06)) * t.ramp(.16, .32, t.edge); col = t.mix(col, (.42, .405, .385), bare); rough = t.lerp(rough, .20 + t.fine * .18, bare); metal = t.lerp(metal, 1, bare)
    rust = t.ramp(.60, .8, t.noise(3.0, 3, 14)) * t.ramp(.55, .85, t.noise(26, 2, 15)) * t.ramp(.25, .6, t.cav + bare * .5) * w; col = t.mix(col, (.115, .042, .014), rust); rough = t.lerp(rough, .86, rust); metal = t.lerp(metal, .1, rust)
    hair = t.hair * (.45 + w * .5); col = t.mix(col, (.23, .225, .22), hair * .8); rough = t.lerp(rough, .28, hair * .6)
    g = t.gouge * w; col = t.mix(col, (.36, .35, .335), g); metal = t.lerp(metal, 1, g); pit = t.dents(.9, 6.5, 21, .28)
    return dict(col=col, rough=rough, metal=metal, h=(pat - .5) * .012 - bare * .045 - hair * .035 - g * .10 - pit * .06 + rust * .03)

def blued(t, c, r, m, w):
    """Polished steel, blued in hot salts: deep blue going to black, plum brown where it is old, straw and bare steel where it is worn."""
    pat = t.patina(); a, b = t.noise(52, 3, 16), t.noise(24, 4, 17); col = t.mix((.040, .058, .112), (.036, .037, .043), t.ramp(.30, .66, a)); plum = t.ramp(.50, .80, b * .7 + pat * .3); col = t.mix(col, (.125, .072, .050), plum * .72); col = t.times(col, .74 + pat * .52)
    q = t.wearline(w); thin = t.ramp(.24, .62, q); col = t.mix(col, (.150, .145, .155), thin * .7); straw = t.ramp(.48, .66, q); col = t.mix(col, (.27, .200, .115), straw * .55); bare = t.ramp(.60, .80, q + t.used * .10) * t.ramp(.10, .3, t.edge + t.used * .3); col = t.mix(col, (.44, .425, .40), bare)
    rough = .20 + plum * .16 + (pat - .45) * .22 + (t.wipe - .5) * .16 + t.prints * .16 - thin * .03; rough = t.lerp(rough, .20 + t.fine * .16, bare); hair = t.hair * (.5 + w * .4); col = t.mix(col, (.30, .29, .28), hair * .75); g = t.gouge * w; col = t.mix(col, (.38, .37, .35), g)
    rust = t.ramp(.62, .8, t.noise(2.4, 3, 18)) * t.ramp(.5, .8, t.noise(20, 2, 19)) * t.ramp(.2, .6, t.cav + thin * .3) * w; col = t.mix(col, (.11, .040, .014), rust * .9); rough = t.lerp(rough, .84, rust)
    return dict(col=col, rough=rough, metal=1 - rust * .9, h=(t.mid - .5) * .02 - bare * .02 - hair * .03 - g * .09 - t.dents(1.0, 9, 20, .24) * .05 + rust * .03)

def steel(t, c, r, m, w):
    """Bare machined steel: tool lines round the part, stains, straw and blue where it got hot, a little rust in the corners."""
    pat = t.patina(); lines = t.noise(1.6, 2, 31, t.join(t.x * .06, t.f, t.y * .06), rough=.7); broad = t.noise(7, 2, 32, t.join(t.x * .1, t.f, t.y * .1)); tone = .54 + lines * .20 + broad * .16 + t.mid * .20 + pat * .30
    col = t.times(c, tone); heat = t.by('muzzle', 160); stain = t.ramp(.48, .82, t.noise(13, 4, 33) * .7 + pat * .3) * (.4 + w * .7)
    col = t.mix(col, t.times(col, (.74, .56, .40)), stain); col = t.mix(col, t.times(col, (1.0, .74, .42)), t.clamp(t.ramp(.2, .55, heat) * .6)); col = t.mix(col, t.times(col, (.55, .62, 1.05)), t.clamp(t.ramp(.55, .95, heat) * .6))
    rough = r - .04 + (lines - .5) * .14 + (pat - .45) * .26 + stain * .18 + (t.wipe - .5) * .14 - t.prints * .08
    shine = t.ramp(.3, .8, t.edge + (t.small - .5) * .5); col = t.mix(col, t.times(c, 1.25), shine * .6); rough = t.lerp(rough, r * .72, shine * .6)
    rust = t.ramp(.56, .80, t.noise(2.6, 4, 34)) * t.ramp(.38, .8, t.noise(22, 2, 35) * .6 + t.cav * .7) * (.4 + w); col = t.mix(col, (.13, .046, .015), rust * .9); rough = t.lerp(rough, .85, rust); metal = m * (1 - rust * .9)
    col = t.mix(col, t.times(c, 1.35), t.hair * .45); rough = rough + t.hair * .08
    return dict(col=col, rough=rough, metal=metal, h=(lines - .5) * .016 - t.hair * .03 - t.gouge * .06 - t.dents(.8, 7, 36, .25) * .05 + rust * .03)

def brass(t, c, r, m, w, tarnish=1):
    """Cast brass and gilding: polished bright on the edges and where it is handled, brown to nearly black in the recesses, stained and pitted between."""
    pat = t.patina(); cloud = t.noise(9, 4, 41); q = cloud * .42 + pat * .22 + t.big * .16 + t.cav * 1.10 + (1 - t.ao) * .80 - t.edge * .60 - t.touch * .15
    old = t.ramp(.26, .66, q) * tarnish; deep = t.ramp(.62, 1.02, q) * t.math('MINIMUM', tarnish * 1.15, 1.0); col = t.mix(t.times(c, 1.02), t.times(c, (.64, .53, .40)), t.clamp(old)); col = t.mix(col, t.times(c, (.20, .13, .09)), t.clamp(deep)); col = t.mix(col, t.times(c, (.95, .80, .68)), t.ramp(.55, .82, t.noise(17, 3, 45)) * .45)
    green = t.ramp(.62, .84, t.noise(3.2, 3, 42)) * t.ramp(.42, .9, t.cav * .8 + t.noise(24, 2, 43) * .5) * .5 * tarnish; col = t.mix(col, (.085, .150, .105), green); pit = t.dents(.75, 3.1, 46, .30) * (1 - t.ramp(.2, .6, t.edge)) * t.ramp(.35, .85, old + deep * .5); col = t.times(col, 1 - pit * .30)
    bright = t.ramp(.30, .75, t.edge + (t.small - .5) * .5); col = t.mix(col, t.vec('ADD', t.times(c, 1.12), (.05, .06, .06)), bright * .85)
    rough = r * .66 + old * .19 + deep * .28 + (pat - .45) * .22 + (t.wipe - .5) * .16 + t.prints * .16 - bright * .08; rough = t.lerp(rough, .8, green); col = t.mix(col, t.times(c, 1.2), t.hair * .5); hit = t.dents(1.4, 9, 44, .34)
    return dict(col=col, rough=rough, metal=m * (1 - t.clamp(deep * .35 + green)), h=(cloud - .5) * .025 + (t.small - .5) * .02 - pit * .025 - t.hair * .03 - hit * .07 - t.gouge * .05 + green * .02)

def polymer(t, c, r, m, w, name=''):
    """Moulded glass-filled nylon: flow lines from the mould, a parting line down the middle, pale scuffs, shine where it is held."""
    swirl = t.noise(9, 3, 51, t.warp(t.P, 22, 14, 6), (1, 2.6, 1)); tone = .60 + t.big * .34 + t.ramp(.3, .75, swirl) * .26 + t.small * .10
    col = t.times(c, tone); rough = r + (swirl - .5) * .16 + (t.wipe - .5) * .22 + (t.mid - .5) * .10 + .04; pale = t.vec('ADD', t.times(c, 1.6), (.035, .034, .032)); rough = rough - t.touch * .20 - t.prints * .14; col = t.times(col, 1 - t.touch * .22 - t.prints * .14)
    q = t.wearline(w); scuff = t.ramp(.36, .84, q); col = t.mix(col, pale, scuff * .55); rough = t.lerp(rough, r * .82, scuff * .5); field = t.ramp(.55, .85, t.noise(19, 3, 53)); rub = t.ramp(.52, .8, t.noise(2.2, 3, 54, None, (1, 5, 1))) * field; col = t.mix(col, pale, rub * .30); rough = rough + rub * .10
    line = t.hair * (.4 + field * .6); col = t.mix(col, pale, line * .75); seam = t.ramp(.55, .15, t.math('ABSOLUTE', t.x)) * t.ramp(.8, .4, t.side)
    return dict(col=col, rough=rough, metal=0 * t.ao, h=(t.small - .5) * .03 - line * .05 - t.gouge * .12 - t.dents(1.0, 9, 55, .3) * .08 + seam * .07)

def ginger(t, c, r, m, w):
    """Gingerbread-brown nylon: honey and burnt sugar run through it from the mould, toasted dark along the edges, scuffed pale, black and shiny where the hand sits."""
    flow = t.noise(15, 3, 61, t.warp(t.P, 30, 18, 6), (1, 2.4, 1)); vein = t.ramp(.10, .0, t.math('ABSOLUTE', flow - .5)) * t.ramp(.35, .7, t.mid); col = t.mix(t.times(c, (.54, .47, .42)), t.times(c, (1.22, 1.12, 1.0)), t.ramp(.26, .74, flow * .7 + t.big * .3)); col = t.mix(col, t.times(c, (.34, .27, .23)), vein * .55)
    toast = t.ramp(.18, .95, t.edge * .75 + (t.mid - .5) * .8 + (1 - t.ao) * .3); col = t.mix(col, t.times(c, (.36, .28, .24)), toast * .72); rough = r + (flow - .5) * .20 + (t.wipe - .5) * .22 - t.touch * .22 - t.prints * .16 + toast * .05
    pale = t.vec('ADD', t.times(c, 1.35), (.045, .040, .035)); q = t.wearline(w + .2); scuff = t.ramp(.50, .80, q) * t.ramp(.1, .4, t.edge); col = t.mix(col, pale, scuff * .75); field = t.ramp(.56, .82, t.noise(17, 3, 63)); rub = t.ramp(.5, .8, t.noise(1.9, 3, 64, None, (1, 6, 1))) * field; col = t.mix(col, pale, rub * .34); rough = rough + rub * .14 + scuff * .08
    col = t.times(col, 1 - t.touch * .30 - t.prints * .16); col = t.mix(col, pale, t.hair * .55); seam = t.ramp(.55, .15, t.math('ABSOLUTE', t.x)) * t.ramp(.8, .4, t.side)
    return dict(col=col, rough=rough, metal=0 * t.ao, h=(flow - .5) * .03 - scuff * .02 - t.hair * .05 - t.gouge * .13 - t.dents(1.1, 10, 65, .3) * .08 + seam * .08)

def rubber(t, c, r, m, w):
    speck = t.noise(1.2, 2, 71); bloom = t.ramp(.42, .85, t.noise(14, 4, 72)); col = t.times(c, .6 + t.big * .3 + t.small * .3 + (speck - .5) * .3); col = t.mix(col, (.085, .083, .080), bloom * .38 + t.ramp(.4, .9, t.edge + t.small * .4 - .2) * .25)
    return dict(col=col, rough=r + (speck - .5) * .10 - t.touch * .16 - bloom * .04 + (t.wipe - .5) * .12, metal=0 * t.ao, h=(speck - .5) * .05 - t.dents(1.1, 6, 73, .4) * .12 - t.gouge * .15)

def paint(t, c, r, m, w, under=(.052, .054, .058)):
    """Baked-on ceramic paint: faded in bands and stained, rubbed through to a dark primer and bright metal where it gets used."""
    cloud, patch = t.noise(38, 3, 81), t.noise(12, 4, 82); pat = t.patina(); col = t.mix(t.times(c, (.58, .54, .50)), t.times(c, (1.16, 1.15, 1.14)), t.ramp(.24, .74, cloud * .6 + patch * .4)); col = t.mix(col, t.times(col, (.64, .54, .42)), t.ramp(.52, .82, t.noise(24, 4, 83)) * .66); col = t.times(col, .90 + pat * .22)
    rough = r + (t.wipe - .5) * .26 + (patch - .5) * .16 + (pat - .45) * .14 - t.touch * .17 - t.prints * .15; col = t.times(col, 1 - t.touch * .26 - t.prints * .18); worn = t.ramp(.34, .62, t.wearline(w)); col = t.mix(col, t.times(c, 1.45), worn * .45); rough = t.lerp(rough, r * .8, worn * .5); line = t.hair; col = t.mix(col, t.times(c, .40), line * .70)
    return chips(t, dict(col=col, rough=rough, metal=m * 1.0 + 0 * t.ao, h=(patch - .5) * .02 - line * .04), c, w, under, (.40, .39, .375), 1, .01)

def chips(t, s, c, w, primer, under, metal, bias=0):
    """Knocks through a coat of paint: a pale thinned rim, a ring of primer, then what is below."""
    q = t.chipped(w, bias); gate = t.ramp(.10, .26, t.edge + t.used * .10); k = t.dents(1.7, 24, 95, .26) * t.ramp(.3, .5, t.small, .4, 1) * t.ramp(.45, .7, t.noise(44, 2, 96)); rim = t.ramp(.50, .575, q) * gate; a = t.max(t.ramp(.575, .605, q) * gate, t.ramp(.12, .3, k)); b = t.max(t.ramp(.655, .69, q) * gate, t.ramp(.5, .7, k)); g = t.gouge * w
    s['col'] = t.mix(s['col'], t.vec('ADD', t.times(c, 1.35), (.02, .02, .02)), rim * .55); s['col'] = t.mix(s['col'], t.times(primer, .7 + t.small * .5), a); s['col'] = t.mix(s['col'], t.times(under, .72 + t.fine * .5), b); s['col'] = t.mix(s['col'], primer, t.ramp(.2, .5, g)); s['col'] = t.mix(s['col'], under, t.ramp(.55, .8, g))
    s['rough'] = t.lerp(t.lerp(s['rough'], .66, a), .30 + t.fine * .22 if metal else .62, b); s['metal'] = t.max(t.lerp(s['metal'], 0, a), b * metal); s['metal'] = t.max(s['metal'], t.ramp(.55, .8, g) * metal); s['h'] = s['h'] - a * .05 - b * .045 - g * .10 + rim * .010; s['chip'] = a * .5 + b * .5; return s

def lacquer(t, c, r, m, w, chip=((.17, .165, .155), (.40, .39, .37), 1), tint=None, bias=0):
    """Many coats, polished: deep where it lies thick, thin and warm on the edges, clouded by handling, wiped, scratched and chipped."""
    depth, cloud = t.noise(13, 3, 92), t.noise(30, 3, 97); base = tint or t.mix(t.times(c, (.42, .36, .36)), t.times(c, (1.16, 1.20, 1.10)), t.ramp(.24, .78, t.big * .30 + depth * .35 + cloud * .35)); thin = t.ramp(.25, .85, t.edge + (t.small - .5) * .4); col = t.mix(base, t.times(base, (1.30, 1.30, 1.22)), thin * .5); col = t.mix(col, t.times(base, (.40, .38, .40)), t.ramp(.22, .75, t.cav + (1 - t.ao) * .45) * .8)
    haze = t.ramp(.48, .78, t.noise(21, 4, 94)); scuff = t.ramp(.55, .82, t.noise(2.4, 3, 98, None, (1, 5, 1))) * haze; rough = r + haze * .20 + (t.wipe - .5) * .22 + t.prints * .20 - t.touch * .04 + scuff * .16; col = t.mix(col, (.20, .20, .20), t.prints * .03 + scuff * .07)
    line = t.hair; col = t.mix(col, t.vec('ADD', t.times(c, 1.5), (.05, .05, .05)), line * .45); rough = rough + line * .25
    return chips(t, dict(col=col, rough=rough, metal=m * 1.0 + 0 * t.ao, h=(depth - .5) * .03 - line * .03), c, w, *chip, bias)

def enamel(t, c, r, m, w, pattern=None):
    """Lacquer sprayed on steel by hand and baked hard: bands where the passes overlap, dry dusty overspray, faded on top, oiled and stained below, knocked through red primer to bare steel.
    pattern: (0..1 mask, colour) of a second colour sprayed through a stencil."""
    passes = t.noise(20, 2, 171, t.warp(t.P, 40, 9, 17), (1, 8, 1)); cloud = t.noise(44, 3, 172); col = t.mix(t.times(c, (.38, .46, .52)), t.times(c, (1.12, 1.02, .80)), t.ramp(.28, .72, passes * .42 + cloud * .58)); dry = t.ramp(.54, .80, t.noise(27, 4, 174))
    if pattern: k = pattern[0] * t.ramp(.18, .50, t.small * .45 + t.mid * .55, .35, 1); col = t.mix(col, t.times(pattern[1], .72 + cloud * .5), k)
    top = t.ramp(.05, .9, t.up) * t.ramp(.3, .75, t.mid); col = t.mix(col, t.vec('ADD', t.times(col, 1.10), (.010, .011, .009)), t.clamp(top * .45 + dry * .30)); pat = t.patina(); oil = t.ramp(.54, .78, t.noise(16, 4, 173, t.warp(t.P, 20, 8, 18), (1, 1, 2.6))); col = t.mix(col, t.times(col, (.42, .38, .30)), oil * .72); grit = t.ramp(.55, .74, t.noise(3.4, 4, 177)) * t.ramp(.30, .62, t.noise(26, 3, 178) + t.cav * .5); col = t.mix(col, (.022, .019, .013), grit * .50)
    rough = r + (cloud - .5) * .12 + (t.wipe - .5) * .22 + dry * .24 - oil * .13 + grit * .20 + (pat - .45) * .16 + t.prints * .14 - t.touch * .12; col = t.times(col, 1 - t.touch * .16 - t.prints * .12); scuff = t.ramp(.55, .80, t.noise(2.1, 3, 175, None, (1, 6, 1))) * t.ramp(.55, .80, t.noise(18, 3, 176)); pale = t.vec('ADD', t.times(c, 1.45), (.040, .043, .038)); col = t.mix(col, pale, scuff * .34); rough = rough + scuff * .12
    thin = t.ramp(.36, .70, t.wearline(w)); col = t.mix(col, pale, thin * .30); col = t.mix(col, t.times(c, (.30, .33, .34)), t.ramp(.3, .8, t.cav + (1 - t.ao) * .4) * .6); line = t.hair; col = t.mix(col, pale, line * .55); rough = rough + line * .10
    return chips(t, dict(col=col, rough=rough, metal=0 * t.ao, h=(passes - .5) * .02 - line * .035), c, w, (.130, .046, .027), (.38, .37, .355), 1, .075)

def grain(t, scale=1.0, centre=(34, -62), knots=(), seed=0):
    """Wood: (ring value 0..1 from soft to hard, streaks, pores, how the light catches the curl). The tree stood along the gun."""
    P = t.warp(t.join(t.x, t.f * .115, t.y), 46 * scale, 15 * scale, 21 + seed); P = t.warp(P, 11 * scale, 1.5 * scale, 23 + seed); x, f, y = t.xyz(P); lift = 0
    for kx, kf, ky, kr in knots:
        d = t.vec('LENGTH', t.join((t.f - kf) * .55, (t.y - ky), 0)); lift = t.ramp(kr * 3.2, 0, d) * kr * 1.7 + lift
    r = t.vec('LENGTH', t.join(x - centre[0], y - centre[1], 0)) + lift; ring = r / (2.7 * scale) + t.noise(13, 2, 24 + seed, P) * 2.2 + t.noise(38, 1, 30 + seed) * .7; q = t.math('FRACT', ring); late = t.ramp(.15, .93, q) * t.ramp(1.0, .93, q)
    streak = t.noise(6.5 * scale, 3, 25 + seed, P, (1, 2.4, 1)); d, k = t.cells(1.25, 26 + seed, t.warp(t.P, 20, 2.2, 27), (1, 11, 1)); pore = t.ramp(.36, .16, d) * t.math('GREATER_THAN', k, .30) * (.35 + late * .65)
    curl = t.noise(5.5, 3, 28 + seed, t.warp(t.P, 18, 9, 29), (4.5, 1, 4.5)) * t.ramp(.2, .8, t.noise(34, 2, 31 + seed), .35, 1) + .2; return late, streak, pore, curl
def fibre(t):
    """Real wood fibre from the walnut photo (blender/photo, Poly Haven, CC0): -1..1, laid along the gun and bent a little with the grain."""
    P = t.warp(t.P, 46, 5, 33); x, f, y = t.xyz(P); im = bpy.data.images.get('walnut-photo')
    if not im: im = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photo', 'black_walnut_veneer_01', 'color.jpg')); im.name = 'walnut-photo'
    n = t.N.new('ShaderNodeTexImage'); n.image = im; t.set(n.inputs[0], t.join(f / 620.0, (y + x * .8) / 620.0, 0)); return t.ramp(.30, .52, t.xyz(V(t, n.outputs[0]))[0], -1, 1, False)
KNOTS = dict(shotgun=[(0, -196, 8, 6.5), (0, -118, -22, 3.2)])

def walnut(t, c, r, m, w, knots=()):
    """Oiled walnut: dark growth rings, streaks of heartwood, open pores, a curl that shimmers, darkened by hands, dented and dry where the oil has worn off."""
    late, streak, pore, curl = grain(t, 1.0, knots=knots); fib = fibre(t); col = t.mix((.150, .078, .040), (.034, .0155, .0085), late * .40 + streak * .46); col = t.mix(col, t.times(col, (.90, 1.02, 1.12)), t.ramp(.4, .8, t.noise(60, 2, 103)) * .8)
    heart = t.ramp(.56, .86, t.noise(15, 3, 101, t.warp(t.P, 40, 12, 9), (1, 9, 1))); col = t.mix(col, (.020, .0095, .0065), heart * .74); col = t.times(col, .66 + curl * .60 + t.big * .12)
    for kx, kf, ky, kr in knots:
        d = t.vec('LENGTH', t.join((t.f - kf) * .72, (t.y - ky), 0)) + (t.small - .5) * 2.0; col = t.mix(col, (.014, .006, .0035), t.ramp(kr * 1.05, kr * .35, d) * .88)
    col = t.times(col, 1 + fib * .50); col = t.mix(col, (.009, .005, .003), pore * .85); hand = t.ramp(.2, .95, t.touch); col = t.times(col, 1 - hand * .42); rough = r - .10 + (1 - late) * .10 + (t.wipe - .5) * .22 + (t.mid - .5) * .16 + pore * .24 - hand * .16 - curl * .06
    q = t.wearline(w); dry = t.ramp(.46, .90, q); col = t.mix(col, (.235, .150, .088), dry * .55); rough = t.lerp(rough, .72, dry * .6); worn = t.ramp(.55, .8, t.noise(26, 4, 104)); rough = rough + worn * .16; col = t.mix(col, t.vec('ADD', t.times(col, 1.12), (.010, .008, .006)), worn * .6)
    dent = t.dents(2.4, 19, 102, .34); col = t.times(col, 1 - dent * .45); line = t.hair; col = t.mix(col, (.21, .135, .08), line * .50); g = t.gouge * .8; col = t.mix(col, (.030, .015, .008), g * .7)
    return dict(col=col, rough=rough, metal=0 * t.ao, h=late * .020 + fib * .035 - pore * .08 - dent * .22 - line * .05 - g * .14)

def stained(t, c, r, m, w, plies=0):
    """Birch stained green under clear lacquer. plies: thickness of the layers it is glued from, seen where the shape cuts through them."""
    late, streak, pore, curl = grain(t, .9, (60, -45), seed=40); flame = t.ramp(.25, .8, curl); fib = fibre(t); soak = t.noise(34, 4, 112)
    base = t.mix(t.times(c, (1.42, 1.30, 1.10)), t.times(c, (.34, .42, .46)), late * .34 + streak * .24); base = t.times(base, .66 + flame * .22 + soak * .24 + fib * .36); base = t.mix(base, t.times(c, (.12, .15, .16)), pore * .80)
    if plies:                                                                          # one ply is what a flat side shows: its own grain, only a shade darker
        u = t.x / plies + (t.noise(40, 1, 111) - .5) * .12; k = t.math('FRACT', u + 50.0); dark = t.ramp(.47, .53, k) * t.ramp(1.0, .95, k); glue = t.max(t.ramp(.06, .0, k), t.ramp(.07, .0, t.math('ABSOLUTE', k - .5))) * t.ramp(.9, .55, t.side); base = t.mix(base, t.times(base, (.44, .50, .54)), dark * t.lerp(.45, 1.0, t.ramp(.9, .6, t.side))); base = t.mix(base, (.010, .012, .008), glue * .60)
    s = lacquer(t, c, r, m, w, ((.36, .25, .145), (.21, .135, .072), 0), base); s['h'] = s['h'] - pore * .02 + fib * .012; return s

def satin(t, c, r, m, w):
    """Woven satin ribbon: threads, broad folds that go from nearly black to a pale shimmer, creases, a frayed and faded edge, dried melt water."""
    a = t.noise(1.4, 2, 121, t.uv, (1, 9, 1)); fold = t.noise(8, 2, 123); crease = t.ramp(.035, .0, t.math('ABSOLUTE', t.noise(12, 3, 125) - .5)) * t.ramp(.45, .7, t.mid); stain = t.ramp(.5, .56, t.noise(17, 3, 124)) * t.ramp(.72, .58, t.noise(17, 3, 124))
    col = t.mix(t.times(c, (.30, .22, .24)), t.times(c, (1.15, 1.10, 1.08)), t.ramp(.20, .80, fold * .62 + t.big * .15 + a * .23)); col = t.mix(col, t.times(c, (.24, .18, .20)), t.ramp(.15, .8, t.cav * .8 + (1 - t.ao) * .7) * .85); col = t.mix(col, t.vec('ADD', t.times(c, 1.15), (.03, .022, .022)), crease * .28)
    col = t.mix(col, t.vec('ADD', t.times(c, 1.2), (.045, .035, .035)), t.ramp(.4, .95, t.edge + (t.fine - .5) * .6) * .45); col = t.mix(col, t.times(c, .4), stain * .5)
    return dict(col=col, rough=r + (a - .5) * .18 + (fold - .5) * .22 + stain * .14, metal=0 * t.ao, h=(a - .5) * .05 + (fold - .5) * .16 + crease * .05)

def bauble(t, c, r, m, w):
    """Blown glass, silvered inside: streaks from the blowing, the silver gone thin and speckled in patches, fingerprints, hairline scratches and dust outside."""
    run = t.noise(5, 3, 131, t.warp(t.P, 16, 6, 12), (1, 1, 7)); thin = t.ramp(.55, .80, t.noise(11, 4, 132)); freckle = t.dents(.5, 2.6, 133, .4) * t.ramp(.4, .7, t.mid); col = t.times(c, .62 + run * .36 + t.mid * .22); col = t.mix(col, t.times(c, (.34, .26, .26)), thin * .66); col = t.mix(col, t.times(c, (.12, .10, .10)), freckle * .8)
    dust = t.ramp(.25, .95, t.up) * t.ramp(.4, .75, t.small * .6 + t.mid * .4); col = t.mix(col, (.30, .27, .25), dust * .16); line = t.hair
    rough = r - .05 + t.prints * .34 + t.ramp(.5, .85, t.noise(16, 4, 134)) * .14 + line * .30 + thin * .10 + dust * .30; return dict(col=t.mix(col, (.42, .30, .28), line * .45), rough=rough, metal=m * (1 - thin * .30 - dust * .3), h=(t.noise(13, 1, 135) - .5) * .10 - line * .025)

def sugar(t, c, r, m, w, honed=False):
    """Boiled sugar: clear and deep with clouds of tiny bubbles (their depth is drawn by the shader), amber where it lies thick, broken like glass along the edges, powdery and sticky where it was touched."""
    along = t.warp(t.P, 26, 4, 13); band = t.noise(4.2, 3, 144, along, (1, 9, 1)); cloud = t.noise(13, 4, 142); col = t.times(c, .70 + band * .24 + cloud * .28); amber = t.ramp(.30, .9, t.cav * .6 + (1 - t.ao) * .5 + (cloud - .4) * .5); col = t.mix(col, t.times(c, (.72, .50, .30)), amber * .55)
    q = t.wearline(w + .62, .05); a = t.ramp(.60, .66, q) * t.ramp(.12, .28, t.edge); hit = t.dents(2.2, 15, 146, .3); a = t.max(a, t.ramp(.25, .6, hit)); col = t.mix(col, t.vec('ADD', t.times(c, .55), (.42, .39, .36)), a * .75)
    powder = t.ramp(.56, .80, t.noise(5, 4, 147) * .6 + t.cav * .5); col = t.mix(col, (.62, .59, .55), powder * .30); line = t.hair; col = t.mix(col, t.vec('ADD', t.times(c, .8), (.16, .15, .15)), line * .5)
    rough = r + (cloud - .5) * .14 + t.prints * .32 + a * .10 + line * .2 + powder * .36; h = (band - .5) * .07 + (cloud - .5) * .16 - a * .20 - line * .04 - t.dents(.6, 5, 148, .3) * .05
    if honed: g = t.noise(.9, 2, 149, None, (9, 1, 9)); col = t.mix(col, t.times((.66, .60, .56), .7 + g * .5), .72); rough = .40 + (g - .5) * .30 + powder * .2; h = (g - .5) * .06 - a * .2
    return dict(col=col, rough=rough, metal=0 * t.ao, h=h, chip=a)

def hull(t, c, r, m, w):
    """Shell case: ribbed plastic (the ribs are drawn by the shader), sun-bleached in patches, scuffed grey by its loops, greasy, dusty at the brass."""
    cloud = t.noise(12, 4, 151); col = t.mix(t.times(c, (.62, .60, .60)), t.times(c, (1.02, 1.04, 1.04)), t.ramp(.2, .85, cloud)); pale = t.vec('ADD', t.times(c, .9), (.075, .072, .068)); scuff = t.ramp(.5, .8, t.noise(1.8, 3, 152, None, (1, 1, 7))) * t.ramp(.42, .72, t.noise(9, 3, 153)); col = t.mix(col, pale, scuff * .55)
    q = t.ramp(.36, .8, t.wearline(.7)); col = t.mix(col, pale, q * .6); col = t.mix(col, pale, t.hair * .6); return dict(col=col, rough=r - .08 + cloud * .16 + scuff * .16 + (t.wipe - .5) * .22 + t.prints * .14, metal=0 * t.ao, h=(cloud - .5) * .05 - t.hair * .05 - t.dents(1.2, 8, 154, .35) * .10)

def horn(t, c, r, m, w):
    """Reindeer antler: brown bark in furrows along it, the ridges between them rubbed down to pale bone and polished by hands, fine cracks across, grey pores."""
    P = t.warp(t.P, 24, 5, 211); long = t.noise(4.4, 4, 212, P, (1, 1, 6.5), .6); fine = t.noise(1.5, 3, 213, P, (1, 1, 9), .6); knob = t.noise(7.5, 3, 214); high = long * .55 + fine * .2 + knob * .25 + (t.edge - .3) * .30 + (t.touch - .4) * .22 - (1 - t.ao) * .4
    bark = t.ramp(.60, .38, high); deep = t.ramp(.44, .24, high); bone = t.mix(t.times(c, (1.40, 1.36, 1.28)), t.times(c, (.98, .84, .66)), t.ramp(.25, .8, t.noise(28, 3, 215) * .6 + t.mid * .4)); col = t.mix(bone, t.times(c, (.30, .205, .14)), bark * .90); col = t.mix(col, t.times(c, (.060, .038, .027)), deep * .94)
    d, k = t.cells(1.15, 216, t.P, (1, 1, 3.2)); pore = t.ramp(.34, .12, d) * t.math('GREATER_THAN', k, .55) * (1 - bark * .6); col = t.mix(col, t.times(c, (.30, .22, .16)), pore * .75); crack = t.ramp(.030, .0, t.math('ABSOLUTE', t.noise(9, 3, 217, P, (1, 1, 5)) - .5)) * t.ramp(.5, .75, t.noise(15, 2, 218)); col = t.mix(col, (.018, .011, .007), crack * .85)
    col = t.times(col, 1 - t.touch * .10 - t.prints * .10); rough = r - .14 + bark * .30 + deep * .12 + (t.wipe - .5) * .16 - t.touch * .10 + pore * .2; col = t.mix(col, t.times(c, 1.55), t.hair * .35)
    return dict(col=col, rough=rough, metal=0 * t.ao, h=(long - .5) * .95 + (fine - .5) * .16 - pore * .05 - crack * .16 - t.hair * .03 - t.gouge * .1)

def build(t, id, name, S):
    c, r, m, w, pat = S.get(name, S['black']); t.common(); one = (.2140, .2140, .2140)      # one = mid grey: the shader multiplies it with its own pattern
    if name == 'dark' or pat == 'glow': return dict(col=c if pat != 'glow' else (1, 1, 1), rough=r + 0 * t.ao, metal=m * 1.0 + 0 * t.ao, h=0 * t.ao)
    if name in ('brass', 'gold', 'copper'): return soil(t, brass(t, c, r, m, w, .78 if name == 'gold' else 1), .75, .12, .7)
    if name in ('ginger', 'gingerGrip'): return soil(t, ginger(t, c, r, m, w), .9, .1, .5)
    if name == 'nickel':                                                              # nickel plate: even and bright, a little yellow, rings of powder at the front of the chambers, a dull line where the stop drags round it, worn to darker steel on the edges
        pat = t.patina(); tone = .84 + t.big * .10 + pat * .14; col = t.times(c, tone); col = t.mix(col, t.times(col, (1.02, .92, .76)), t.ramp(.45, .85, t.noise(22, 3, 221)) * .45)
        lines = t.noise(1.3, 2, 222, t.join(t.x * .5, t.f * .04, t.y * .5), rough=.7); rough = r + (pat - .45) * .20 + (t.wipe - .5) * .18 + t.prints * .18 + (lines - .5) * .06
        worn = t.ramp(.48, .72, t.wearline(.35)) * t.ramp(.08, .3, t.edge); col = t.mix(col, t.times(c, (.50, .47, .44)), worn * .8); rough = rough + worn * .10
        drag = t.ramp(1.5, .3, t.math('ABSOLUTE', t.f - 325.5)) * t.ramp(.25, .6, t.small, .3, 1); col = t.mix(col, t.times(c, (.46, .43, .40)), drag * .75); rough = t.lerp(rough, .46, drag)
        burn = t.ramp(352, 360.5, t.f + (t.small - .5) * 7) * .85; col = t.mix(col, (.045, .038, .033), burn); rough = t.lerp(rough, .60, burn); col = t.mix(col, t.times(c, 1.25), t.hair * .5)
        return soil(t, dict(col=col, rough=rough, metal=m * (1 - burn * .5), h=(lines - .5) * .006 - t.hair * .03 - t.gouge * .05 - t.dents(.8, 8, 223, .25) * .04 - worn * .02), 1.0, .08, .3)
    if name == 'dial':                                                                # an old clock face: ivory enamel, a printed minute track, two hair cracks, yellowed towards the rim
        rr = t.math('SQRT', t.x * t.x + (t.y - 62) * (t.y - 62)); an = t.math('ARCTAN2', t.x, t.y - 62) / (2 * math.pi); mnt = t.math('ABSOLUTE', t.math('FLOORED_MODULO', an * 60 + .5, 1) - .5) * rr * (2 * math.pi / 60); ln = lambda r0, w_: t.ramp(w_ + .16, w_ - .10, t.math('ABSOLUTE', rr - r0))
        ink = t.max(t.max(ln(33.1, .22), ln(31.9, .14)), t.ramp(.40, .16, mnt) * t.ramp(31.8, 32.0, rr) * t.ramp(33.3, 33.1, rr)); ink = t.max(ink, ln(9.4, .16)); crack = t.ramp(.020, .004, t.math('ABSOLUTE', t.noise(38, 3, 281) - .5)) * t.ramp(18, 34, rr) * t.ramp(.55, .7, t.noise(30, 1, 282))
        col = t.mix(t.times(c, (1.03, 1.02, 1.0)), t.times(c, (.80, .66, .42)), t.ramp(22, 36, rr + (t.big - .5) * 10) * .6); col = t.mix(col, t.times(c, (.62, .48, .30)), t.ramp(.62, .70, t.noise(6, 3, 283)) * t.ramp(26, 34, rr) * .4); col = t.mix(col, (.035, .028, .022), t.max(ink * .92, crack * .7))
        return dict(col=col, rough=r + (t.wipe - .5) * .10 + crack * .2, metal=0 * t.ao, h=-crack * .04)
    if name == 'midnight':                                                            # deep lacquer painted as a night sky: a pale band of far stars, four-pointed ones in gold by hand, some half worn away
        ang = t.math('ARCTAN2', t.x, t.y - 62) * 37.0; s = lacquer(t, c, r, m, w, chip=((.10, .095, .09), (.42, .40, .37), 1), tint=t.mix(t.mix(t.times(c, (.36, .36, .52)), t.times(c, (1.5, 1.15, 1.25)), t.ramp(.25, .8, t.noise(60, 3, 261))), t.times(c, (1.2, 2.1, 2.3)), t.ramp(.42, .85, t.noise(26, 4, 262)) * .5), bias=.05)
        def rnd(a, b, k): q = t.N.new('ShaderNodeTexWhiteNoise'); q.noise_dimensions = '3D'; t.set(q.inputs['Vector'], t.join(a, b, k)); return t.xyz(V(t, q.outputs['Color']))
        def stars(S, k, lo, hi, share, sharp=.62):
            fl = lambda q: t.math('FLOOR', q / S); cu, cv = fl(ang), fl(t.f); wrap = t.math('FLOORED_MODULO', cu, round(232.48 / S)); a, b, e = rnd(wrap, cv, k); g = rnd(wrap, cv, k + 9)[0]; size = lo + (hi - lo) * e * e; ab = lambda q: t.math('ABSOLUTE', q)
            du, dv = ab(ang - (cu + .5) * S - (a - .5) * S * .5) / size, ab(t.f - (cv + .5) * S - (b - .5) * S * .5) / size; return t.ramp(1.06, .94, t.math('POWER', du, sharp) + t.math('POWER', dv, sharp)) * t.ramp(share + .01, share - .01, g)
        on = t.ramp(94, 97, t.f) * t.ramp(372, 368, t.f); keep = t.ramp(.20, .36, t.small * .5 + t.mid * .5); way = t.ramp(26, 6, t.math('ABSOLUTE', t.math('SINE', t.f * .016 + .5) * 44 - ang + (t.big - .5) * 26))
        gold = t.max(stars(23.248, 3, 3.2, 8.6, .72), stars(11.624, 5, 1.2, 3.0, .55, .8)) * on * keep; dust = t.max(stars(5.812, 7, .35, .95, .22, 1.4), stars(3.874, 8, .3, .8, .6, 1.4) * way) * on * keep
        s['col'] = t.mix(s['col'], t.times(c, (2.6, 3.0, 2.7)), way * on * .30); s['col'] = t.mix(s['col'], (.62, .66, .74), dust * .85); s['col'] = t.mix(s['col'], t.mix((.50, .30, .09), (.86, .60, .24), t.mid), gold); s['metal'] = t.lerp(s['metal'], .92, gold); s['rough'] = t.lerp(s['rough'], .30 + t.fine * .12, gold); s['h'] = s['h'] + gold * .03
        return soil(t, s, .8, .2, .2)
    if name in ('paperRed', 'paperWhite'):                                            # printed paper wound in a spiral: seam, creases, corners rubbed through to the grey board, spots of damp
        turn = t.math('ARCTAN2', t.x, t.y - 62) / (2 * math.pi); seam = t.math('ABSOLUTE', t.math('FLOORED_MODULO', t.f / 31 + turn, 1) - .5); lip = t.ramp(.022, .004, seam); crease = t.ramp(.06, .0, t.math('ABSOLUTE', t.noise(24, 2, 271) - .5)) * t.ramp(.45, .7, t.noise(34, 2, 272)); fib = t.noise(.6, 2, 273, None, (3, 3, 1)); board = t.vec('ADD', (.30, .26, .20), (0, 0, 0))
        col = t.mix(t.times(c, (.66, .60, .56)), t.times(c, (1.14, 1.12, 1.08)), t.ramp(.2, .8, t.noise(16, 4, 274) * .6 + fib * .4)); col = t.mix(col, board, crease * .45 + lip * .30); rub = t.ramp(.42, .72, t.edge * .8 + (t.small - .5) * .5); col = t.mix(col, board, rub * .75); damp = t.ramp(.60, .64, t.noise(13, 4, 275)) * t.ramp(.76, .66, t.noise(13, 4, 275)); col = t.mix(col, t.times(col, (.70, .60, .46)), damp * .6)
        return soil(t, dict(col=col, rough=r + (t.noise(9, 3, 276) - .5) * .16 + rub * .2 + crease * .12, metal=0 * t.ao, h=(fib - .5) * .02 - lip * .09 + crease * .10), .7, .2, .5)
    if name == 'frost':                                                               # pale blue stove enamel: chipped through white ground coat to steel, tea-brown stains in the corners, rime creeping back from the cold mouth
        run, pool = t.noise(34, 3, 235, None, (1, 1, .35)), t.noise(11, 3, 236); col = t.mix(t.times(c, (.70, .82, .90)), t.times(c, (1.10, 1.06, 1.0)), t.ramp(.25, .75, run * .6 + pool * .4)); col = t.mix(col, t.times(c, (.42, .56, .64)), t.ramp(.25, .8, t.cav + (1 - t.ao) * .5) * .75); thin = t.ramp(.3, .8, t.edge + (t.small - .5) * .3); col = t.mix(col, (.62, .68, .68), thin * .35)
        craze = t.ramp(.16, .05, t.cells(4.6, 237, None, (1, 1, 1))[0]) * t.ramp(.48, .66, t.noise(24, 3, 238)); col = t.mix(col, t.times(c, (.34, .32, .26)), craze * .40); tea = t.ramp(.45, .8, t.cav + (1 - t.ao) * .6) * t.ramp(.35, .7, t.noise(7, 4, 231, None, (1, 1, .3))); col = t.mix(col, (.20, .105, .045), tea * .45)
        # painted by hand along the upper edges: a white vine with green leaves and red berries between two lines, worn thin; white rings on the pipe
        body = t.ramp(-52, -50, t.f) * t.ramp(189, 187, t.f) * t.ramp(60, 61, t.y) * t.ramp(.30, .42, t.side); on = lambda w0, d: t.ramp(w0 + .25, w0 - .25, d); ab = lambda q: t.math('ABSOLUTE', q); mod = lambda q, m: t.math('FLOORED_MODULO', q, m); wob = (t.small - .5) * .5; vy = 74.6 + t.math('SINE', t.f * (2 * math.pi / 44)) * 4.2 + wob
        leaf = lambda u, u0, y0, a, L, W: on(1, t.math('SQRT', t.math('POWER', ((u - u0) * math.cos(a) + (t.y + wob - y0) * math.sin(a)) / L, 2) + t.math('POWER', ((t.y + wob - y0) * math.cos(a) - (u - u0) * math.sin(a)) / W, 2))); u = mod(t.f + 200, 44); red_ = (.42, .018, .022); white_ = (.80, .77, .68)
        paint = [(white_, t.max(on(.7, ab(t.y - vy)), t.max(on(.55, ab(t.y - 64.2 + wob * .6)), on(.55, ab(t.y - 85.2 + wob * .6))))), ((.035, .17, .085), t.max(t.max(leaf(u, 24, 80.5, .75, 4.6, 1.9), leaf(u, 33, 80.6, 2.3, 4.6, 1.9)), t.max(leaf(u, 2, 69.0, -.75, 4.6, 1.9), leaf(u, 11, 69.0, -2.3, 4.6, 1.9)))), (red_, t.max(t.max(leaf(u, 28.5, 82.4, 0, 1.9, 1.9), leaf(u, 6.5, 67.2, 0, 1.9, 1.9)), leaf(u, 17.5, 73.6, 0, 1.3, 1.3)))]
        keep = t.ramp(.24, .40, t.small * .55 + t.mid * .45) * t.ramp(.75, .35, t.edge)
        for c_, k_ in paint: col = t.mix(col, t.times(c_, .82 + pool * .3), k_ * body * keep * .94)
        back = t.ramp(-30, -31, t.f) * t.ramp(-62, -60, t.f) * t.ramp(.30, .2, t.side); sy, flake = (t.y - 75.4) * 1.57 + wob, None; rr = t.math('SQRT', t.x * t.x + sy * sy)
        for k_ in range(3):
            ca, sa = math.cos(k_ * math.pi / 3 + math.pi / 2), math.sin(k_ * math.pi / 3 + math.pi / 2); al, ac = ab(t.x * ca + sy * sa), ab(sy * ca - t.x * sa); one = t.max(t.max(on(.62, ac) * on(11.5, al), on(.6, ab(ac - (al - 6.2) * .8)) * on(1.7, ab(al - 7.8))), on(.5, ab(ac - (al - 3.2) * .8)) * on(1.0, ab(al - 4.2))); flake = one if flake is None else t.max(flake, one)
        col = t.mix(col, white_, t.max(flake, on(.5, ab(rr - 14.2))) * back * keep * .92)
        ring = t.max(on(.8, ab(t.f - 224.5 + wob)), t.max(on(.8, ab(t.f - 382 + wob)), on(1.6, ab(t.f - 230 + wob)))) * t.ramp(26, 27, t.math('SQRT', t.x * t.x + (t.y - 56) * (t.y - 56))); col = t.mix(col, white_, ring * keep * .9)
        rough = .27 + (pool - .5) * .06 + (t.wipe - .5) * .20 + t.prints * .16 + craze * .15 + tea * .3 + t.ramp(.5, .8, t.noise(27, 4, 239)) * .16; col = t.mix(col, t.times(c, 1.5), t.hair * .35); s = chips(t, dict(col=col, rough=rough, metal=0 * t.ao, h=(t.noise(34, 1, 235, None, (1, 1, .35)) - .5) * .03 + (t.noise(11, 1, 236) - .5) * .02 - t.hair * .006), (.55, .62, .64), w, (.022, .022, .026), (.17, .10, .065), .35, .14)
        d, id = t.cells(27, 240); d = d + (t.fine - .5) * .05 + (t.small - .5) * .10; big = t.ramp(.48, .50, id) * t.ramp(.30, .44, t.noise(70, 2, 241)); r0 = .05 + .11 * t.ramp(.6, 1.0, id); white = t.ramp(.035, .015, d - r0) * big; black = t.ramp(.008, -.008, d - r0) * big; rust = t.ramp(-.01, -.05, d - r0) * big; weep = t.ramp(.16, .0, d - r0) * big
        s['col'] = t.mix(s['col'], (.26, .15, .07), weep * (1 - white) * .30); s['col'] = t.mix(s['col'], (.62, .66, .66), white * .8); s['col'] = t.mix(s['col'], (.020, .020, .024), black); s['col'] = t.mix(s['col'], t.mix((.10, .040, .016), (.24, .10, .038), t.fine), rust * .9); s['rough'] = t.lerp(s['rough'], .7, black); s['h'] = s['h'] - black * .10
        cold = t.clamp(t.ramp(300, 480, t.f + (t.big - .5) * 90) * .80 + t.ramp(.25, .8, t.up) * .08); fern = t.max(t.ramp(.5, .2, t.cells(9, 232, None, (1, 2.4, 1))[0]), t.ramp(.4, .75, t.noise(3.2, 4, 233))); rime = t.ramp(.46, .72, t.noise(26, 4, 234) * .5 + cold * .62 + t.cav * .1) * (fern * .7 + .3)
        s['col'] = t.mix(s['col'], (.70, .78, .85), rime * .72); s['rough'] = t.lerp(s['rough'], .74, rime); s['metal'] = s['metal'] * (1 - rime); s['h'] = s['h'] + rime * .018 * (.4 + t.fine); return soil(t, s, .8, .1, .2)
    if name == 'wicker':                                                              # split willow: every strip its own brown, long fibres, polished where it is carried, black in the gaps, pale where it has cracked
        along = t.ramp(.35, .65, t.side); a = t.lerp(t.noise(12, 2, 241, None, (3, 1, 1)), t.noise(12, 2, 241, None, (1, 3, 1)), along); b = t.lerp(t.noise(1.1, 3, 242, None, (22, 1, 1)), t.noise(1.1, 3, 242, None, (1, 22, 1)), along); d = t.noise(31, 3, 243); col = t.mix(t.times(c, (.34, .26, .19)), t.times(c, (1.50, 1.42, 1.22)), t.clamp(a * .50 + b * .44 + d * .24 - .12)); col = t.mix(col, t.times(c, (.10, .08, .06)), t.ramp(.12, .7, t.cav * .9 + (1 - t.ao) * .55) * .9)
        node = t.dents(2.2, 21, 244, .3); col = t.mix(col, t.times(c, (.30, .22, .16)), node * .7); split = t.ramp(.62, .72, t.lerp(t.noise(1.1, 2, 245, None, (18, 1, 1)), t.noise(1.1, 2, 245, None, (1, 18, 1)), along)) * t.ramp(.5, .75, t.mid); col = t.mix(col, t.times(c, (.24, .18, .12)), split * .6); rub = t.ramp(.3, .85, t.edge + (t.small - .5) * .4); col = t.mix(col, t.times(c, (1.9, 1.75, 1.5)), rub * .35)
        return soil(t, dict(col=col, rough=r + (b - .5) * .18 - rub * .12 + t.cav * .2, metal=0 * t.ao, h=(b - .5) * .09 - split * .10 + node * .04), 1, .25, .35)
    if name == 'snowy':                                                               # packed by hand: lumps, crumbs, blue in the hollows, a few grains that catch the light
        lump, crumb = t.noise(7.5, 3, 251), t.noise(1.7, 3, 252); hollow = t.clamp(t.ramp(.55, .22, lump) * .6 + t.ramp(.5, .2, crumb) * .45 + t.cav * .5 + (1 - t.ao) * .35); col = t.mix(t.times(c, (1.06, 1.05, 1.03)), t.times(c, (.50, .62, .80)), hollow * .85); icy = t.dents(.7, 3.1, 253, .3)
        return dict(col=col, rough=r + (crumb - .5) * .14 - icy * .45, metal=0 * t.ao, h=(lump - .5) * .55 + (crumb - .5) * .22)
    if name == 'horn': return soil(t, horn(t, c, r, m, w), .7, .1, .5)
    if name == 'blued': return soil(t, blued(t, c, r, m, w), .9, .25)
    if name == 'bauble': return soil(t, bauble(t, c, r, m, w), .5, 0, 0)
    if name in ('sugar', 'caneRed', 'caneWhite'): return soil(t, sugar(t, c, r, m, w, name == 'sugar'), .45, 0, 0)
    if name == 'blade': s = soil(t, sugar(t, one, r, m, 0), .45, 0, 0); s['metal'] = s['chip']; return s                                    # its stripes run through the glass and are drawn by the shader
    if name == 'jewel': s = lacquer(t, c, r, m, -1.6, bias=-1); s['col'] = t.mix(t.times(c, (1.6, 2.6, 2.4)), t.times(c, .16), t.ramp(-.75, .55, t.up + (t.small - .5) * .3)); return soil(t, s, .7, 0, 0)       # small red glass stones: too round to be chipped by the edge rule
    if name == 'pine': return soil(t, stained(t, c, r, m, w, 3.4 if id == 'sniper' else 0), .75, .06, .8)
    if name == 'birch': return soil(t, stained(t, c, r, m, w), .8, .1, .9)
    if name == 'pinePoly':                                                            # fir green over steel, with a few real twigs used as stencils for a second, greyer green
        return soil(t, enamel(t, c, r, m, w, (t.max(t.twigs(33, 3), t.twigs(25, 8) * .75) * t.ramp(.15, .4, t.side) * t.ramp(.30, .52, t.noise(36, 2, 161)), t.times(c, (2.6, 1.95, 1.55)))), .95, .25)
    if name == 'tan':                                                               # the rifle's handguard: sand enamel sprayed by hand, the same twigs stencilled over it in a thin olive brown
        return soil(t, enamel(t, c, r, m, w + .1, (t.max(t.twigs(31, 5), t.twigs(22, 11) * .7) * t.ramp(.10, .4, t.side) * t.ramp(.28, .50, t.noise(34, 2, 162)), t.times(c, (.40, .47, .36)))), 1.1, .3)
    if name == 'tanPoly':                                                             # its magazine: rubbed by the well every time it goes in, black grease in every corner
        s = polymer(t, c, r, m, w); rub = t.ramp(.50, .74, t.noise(1.7, 3, 191, None, (1, 1, 8))) * t.ramp(.38, .66, t.noise(20, 3, 192)); grime = t.ramp(.46, .78, t.noise(17, 4, 193) * .8 + t.cav * .7 + (1 - t.ao) * .5); pat2 = t.patina()
        s['col'] = t.times(s['col'], .80 + pat2 * .36); s['col'] = t.mix(s['col'], t.times(c, (.36, .31, .25)), grime * .72); s['col'] = t.mix(s['col'], t.vec('ADD', t.times(c, 1.3), (.05, .05, .05)), rub * .55); s['rough'] = s['rough'] + rub * .10 - grime * .14 + (pat2 - .45) * .2; s['h'] = s['h'] - rub * .02; return soil(t, s, 1.3, .3)
    if pat == 'steel': return soil(t, steel(t, c, r, m, w), .8, .12)
    if pat == 'wood': return soil(t, walnut(t, c, r, m, w, KNOTS.get(id, ())), .7, .2, .5)
    if pat == 'rubber': return soil(t, rubber(t, c, r, m, w), 1.0, .5)
    if pat == 'paint': return soil(t, paint(t, c, r, m, w), 1, .35)
    if pat == 'lacquer': return soil(t, lacquer(t, c, r, m, w, bias=.035), .75, .2, .8)
    if pat == 'candy': s = soil(t, lacquer(t, one, r + .10, 0, .75, bias=.03), .8, .15, .8); s['metal'] = s['chip']; return s   # metal carries "stripe gone here"
    if pat == 'satin': return soil(t, satin(t, c, r, m, w), .6, .2, .3)
    if pat == 'nordic': s = satin(t, one, r, m, w); return soil(t, s, .5, .3, 0)
    if pat == 'hull': return soil(t, hull(t, c, r, m, w), 1.2, .2)
    if pat in ('polymer', 'grip', 'plain', 'stipple'): return soil(t, polymer(t, c, r, m, w if pat != 'plain' else .3), .9, .3)
    return soil(t, coated(t, c, r, m, w), 1, .3)

class Skin:
    """The three baking recipes of one gun. mask: picture from mask_shader. mm: how many millimetres the whole picture is wide."""
    def __init__(s, id, mask, mm, lite=False): s.id, s.mask, s.mm, s.S, s.spots, s.lite = id, mask, mm, surfaces(), places(id), lite
    def make(s, N, L, name):
        t = Tree(N, L, s.mask, s.mm, s.spots, s.id); c, r, m, w, pat = s.S.get(name, s.S['black'])
        if s.lite and pat in ('candy', 'nordic', 'glow'):       # the light version is drawn without the shader's own patterns: plain colours, its stripes are real shapes
            t.common(); q = lacquer(t, c, r, m, w) if pat == 'candy' else satin(t, c, r, m, w) if pat == 'nordic' else dict(col=c, rough=.3 + 0 * t.ao, metal=0 * t.ao, h=0 * t.ao); return t, q
        return t, build(t, s.id, name, s.S)
    def surface(s, N, L, name):
        """The whole recipe as one shared group: built once and used by all three pictures (Blender checks a network again after every link, so building is slow)."""
        key = f"{s.id}-{'lite' if s.lite else 'full'}-{name}"; g = bpy.data.node_groups.get(key)
        if not g:
            g = bpy.data.node_groups.new(key, 'ShaderNodeTree'); g.use_fake_user = True
            for k, kind in (('col', 'Color'), ('orm', 'Vector'), ('h', 'Float')): g.interface.new_socket(k, in_out='OUTPUT', socket_type='NodeSocket' + kind)
            t, q = s.make(g.nodes, g.links, name); ao = t.math('POWER', t.ao, 1.5) * (t.near * .45 + .55); o = g.nodes.new('NodeGroupOutput'); t.set(o.inputs['col'], q['col']); t.set(o.inputs['h'], q['h'])
            t.set(o.inputs['orm'], t.join(t.clamp(ao), t.math('MAXIMUM', t.clamp(q['rough']), .06), t.clamp(q['metal'])))
        n = N.new('ShaderNodeGroup'); n.node_tree = g; return n
    def out(s, N, L, socket): e = N.new('ShaderNodeEmission'); L.new(socket, e.inputs[0]); return e.outputs[0]
    def colour(s, N, L, name): return s.out(N, L, s.surface(N, L, name).outputs['col'])
    def orm(s, N, L, name): return s.out(N, L, s.surface(N, L, name).outputs['orm'])
    def normal(s, radius):
        def fn(N, L, name):
            v = N.new('ShaderNodeBevel'); v.samples = 8; v.inputs['Radius'].default_value = radius(name); b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = 1
            L.new(s.surface(N, L, name).outputs['h'], b.inputs['Height']); L.new(v.outputs[0], b.inputs['Normal']); d = N.new('ShaderNodeBsdfDiffuse'); L.new(b.outputs[0], d.inputs['Normal']); return d.outputs[0]
        return fn
