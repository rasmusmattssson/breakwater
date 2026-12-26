# The nutcracker that marches with each team (src/soldiers/nutcracker.js): 25 stiff wooden parts, one bone each, named and placed as in src/soldiers/nutcracker-bones.json.
#   bash tools/turn.sh bash blender/nutcracker.sh 2048            (add: draft = fewer samples, shape = the model only, the pictures stay)
# Metres, P(right, up, forward). Every joint is a wooden ball and every end is closed, because the parts are seen from all sides when it falls apart.
# Two colour pictures (red and blue coat) share one set of shade, roughness, metal and relief.
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_bake; _wood = intro_bake._wood; TMP = intro_bake.TMP = os.path.join(HERE, 'out', 'nutcracker'); os.makedirs(TMP, exist_ok=True)
import intro_surfaces as IS
from intro_surfaces import weather
A = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(A.get('size', 2048)); PI = math.pi
LAY = json.load(open(os.path.join(HERE, '..', 'src', 'soldiers', 'nutcracker-bones.json'))); JOINT = {b[0]: (b[2], b[3], -b[4]) for b in LAY['bones']}
bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------- shapes ----------
def lath(prof, mat, m=32, e=2., sx=1., sf=1., M=None, charts=4, uneven=.007, relief=None, caps=(True, True), a0=.0):
    """Turned and then cut by hand: profile [(up, radius)], round for e = 2 and squarer above, a little uneven. relief(angle, up): metres outwards; angle 0 = right, pi/2 = forward.
    Unrolled into `charts` pieces, true to size, with the grain along the part."""
    y, r = arr([p[0] for p in prof]), arr([p[1] for p in prof]); n = len(y); a = np.arange(m) / m * 2 * PI + a0; c, s = np.cos(a), np.sin(a); X, F = np.sign(c) * np.abs(c) ** (2 / e) * sx, np.sign(s) * np.abs(s) ** (2 / e) * sf
    h = nr.uniform(0, 6.283, 3); Y = y[:, None]; q = 1 + uneven * (np.sin(a * 2 + h[0] + Y * 9) * .5 + np.sin(a * 3 + h[1] - Y * 14) * .35 + np.sin(a * 5 + h[2] + Y * 23) * .25); rr = r[:, None] * q
    if relief is not None: rr = rr + relief(a[None], Y)
    V = np.stack([rr * X, rr * F, np.broadcast_to(Y, rr.shape)], -1); return skin(V, mat, M, charts, caps)
def skin(V, mat, M=None, charts=4, caps=(True, True), closed=True):
    """Rows of points round a part (from its lower end up, against the clock) as a surface with honest unrolled pieces."""
    V = arr(V); n, m = V.shape[:2]; S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(V, axis=0), axis=2).mean(1))]); C = np.linalg.norm(np.roll(V, -1, 1) - V, axis=2); C = np.concatenate([np.zeros((n, 1)), np.cumsum(C, 1)], 1); mm = m if closed else m - 1
    i, j = [q.ravel() for q in np.meshgrid(np.arange(n - 1), np.arange(mm), indexing='ij')]; j1 = (j + 1) % m; Fc = np.stack([i * m + j, i * m + j1, (i + 1) * m + j1, (i + 1) * m + j], 1); ci = np.stack([i, i, i + 1, i + 1], 1).ravel(); cj = np.stack([j, j + 1, j + 1, j], 1).ravel()
    cut = np.round(np.linspace(0, mm, charts + 1)).astype(int); ch = np.repeat(np.searchsorted(cut, j, 'right') - 1, 4); mid = (C[ci, cut[ch]] + C[ci, cut[ch + 1]]) / 2; s, t = S[ci], C[ci, cj]; UV = {'uv': np.stack([s, t - mid + ch * 50.], 1), 'g': np.stack([s, t], 1), **_wood(s, t)}; Fl = Fc.tolist()
    if closed:
        for k, (row, down) in enumerate(((0, True), (n - 1, False))):
            if not caps[k]: continue
            ids = list(range(m)); ids = ids[::-1] if down else ids; p = V[row][ids]; c = p.mean(0); u = p[len(p) // 4] - c; u = u / (np.linalg.norm(u) + 1e-9); nn = np.cross(p[0] - c, p[m // 3] - c); nn /= np.linalg.norm(nn) + 1e-9; w = np.cross(nn, u); loc = np.stack([(p - c) @ u, (p - c) @ w], 1); Fl.append([row * m + x for x in ids])
            UV['uv'] = np.concatenate([UV['uv'], loc * .55 + (40 + k * 9, 0)]); UV['g'] = np.concatenate([UV['g'], loc]); W = _wood(loc[:, 0], loc[:, 1])
            for key in ('gb', 'gw'): UV[key] = np.concatenate([UV[key], W[key]])
    o = make(V.reshape(-1, 3), Fl, UV, mat)
    if M is not None: o.data.transform(M)
    return o
def torus(R_, r, mat, y=0, m=28, k=8, e=2., sx=1., sf=1., M=None, flat=1., relief=None, uneven=.004): return lath([(y + r * flat * math.sin(q), R_ + r * math.cos(q)) for q in np.linspace(-PI, PI, k + 1)], mat, m, e, sx, sf, M, 4, uneven, relief, (False, False))
def T(x=0, y=0, f=0): return Matrix.Translation(P(x, y, f))
def along(axis, x, y, f):
    """Turns a part made upwards so that it runs to the right ('x'), forward ('f') or backward ('b') from a point."""
    q = {'x': Matrix.Rotation(PI / 2, 4, 'Y'), 'f': Matrix.Rotation(-PI / 2, 4, 'X'), 'b': Matrix.Rotation(PI / 2, 4, 'X'), 'l': Matrix.Rotation(-PI / 2, 4, 'Y')}[axis]; return T(x, y, f) @ q
def solid_ball(x, y, f, rx, ry, rf, mat, sub=2): o = ball(x, y, f, rx, ry, rf, sub=sub); o.data.materials.append(material(mat)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return dress(o)
def knob(x, y, f, r, mat='joint', m=18, axis=None):
    """A turned ball."""
    return lath([(r * math.sin(q), max(.004, r * math.cos(q))) for q in np.linspace(-1.45, 1.45, 8)], mat, m, M=along(axis, x, y, f) if axis else T(x, y, f), uneven=.004)
def box(x, y, f, w, h, d, mat, bev=.004, M=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Diagonal((w, d, h, 1))); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=1 if max(w, h, d) < .04 else 2, affect='EDGES', profile=.6); bm.transform((T(x, y, f)) @ (M or Matrix.Identity(4))); me = bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(o); me.materials.append(material(mat)); return dress(o)
def bolt(x, y, f, axis, r=.013, h=.008, mat='iron'): return lath([(0, r), (h * .6, r), (h, r * .72), (h, r * .30), (h * .55, r * .26)], mat, 8, M=along(axis, x, y, f), charts=1, caps=(False, True))
def star(n, r0, r1, th, mat, M, ry=1.):
    """Flat cut plate with rays, thicker in the middle, made along +z."""
    a = np.arange(2 * n) / (2 * n) * 2 * PI + PI / 2; r = np.where(np.arange(2 * n) % 2 == 0, r0, r1); ring = lambda k, z: np.stack([np.cos(a) * r * k, np.sin(a) * r * k * ry, np.full(2 * n, z)], 1); return skin([ring(1, 0), ring(1, th * .45), ring(.35, th)], mat, M, 2)
def shell(rows_front, th, mat, out=None, step=4):
    """A sheet with a back: rows of points left to right, normals from the rows."""
    F = arr(rows_front); n, m = F.shape[:2]; du = np.gradient(F, axis=1); dv = np.gradient(F, axis=0); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    if out is not None and (N.reshape(-1, 3) @ arr(out)).mean() < 0: N = -N
    B = F - N * th; pick = np.unique(np.r_[np.arange(0, m, step), m - 1])[::-1]; b = len(pick); V = np.concatenate([F, B[:, pick]], 1); S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(F[:, m // 2], axis=0), axis=1))]); w = np.linalg.norm(np.diff(F, axis=1), axis=2).mean(0); t = np.concatenate([[0], np.cumsum(w)]); TT = np.concatenate([t, t[-1] + .01 + (t[-1] - t[pick]), [2 * t[-1] + .02]]); return grid(V, mat, S, TT, charts=[0, m - 1, m, m + b - 1, m + b], cw=[1., 1., .3, 1.])
def outward(o): bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free(); o.data.update(); return o
def fist(post, up, wrist, thumb=1, name='glove'):
    """A carved glove closed round a rod: post = middle of the rod inside the hand, up = its direction, wrist = where the arm ends."""
    c, u, w = arr(P(*post)), arr(P(*up)), arr(P(*wrist)); u = u / np.linalg.norm(u); d = w - c; d = d - u * (d @ u); d /= np.linalg.norm(d); s = np.cross(u, d) * thumb; objs = []   # d: towards the arm, s: where the fingertips come round
    pt = lambda ang, r, z: Vector((c + u * z + (d * math.cos(ang) + s * math.sin(ang)) * r).tolist())
    for k, z in enumerate((-.0375, -.0125, .0125, .0365)):
        L = (3.7, 3.95, 4.0, 3.8)[k]; pts = [pt(-.35 - L * q, .0370 - .004 * math.sin(q * PI), z * (1 - .05 * q)) for q in np.linspace(0, 1, 11)]; objs.append(tube(pts, [lerp(.0150, .0118, q) for q in np.linspace(0, 1, 11)], name, 9))
    objs.append(tube([pt(.55 + 1.9 * q, lerp(.050, .036, q), .040 + .012 * math.sin(q * 3)) for q in np.linspace(0, 1, 8)], [lerp(.0165, .0115, q) for q in np.linspace(0, 1, 8)], name, 9))
    palm = Vector((c + d * .048).tolist()); q = Matrix([[*d], [*np.cross(u, d)], [*u]]).transposed().to_4x4(); b = ball(0, 0, 0, 1, 1, 1, sub=3); b.data.transform(Matrix.Translation(palm) @ q @ Matrix.Diagonal((.026, .040, .054, 1))); objs.append(b)
    a_, b_ = Vector((c + d * .060).tolist()), Vector(w.tolist()); objs.append(tube([a_, a_.lerp(b_, .5), b_], [.040, .040, .044], name, 12)); o = melt(objs, name, voxel=.0052, smooth_it=3, tris_to=800); outward(o); return dress(o)
def walnut(M, mat='nut', sub=2):
    """Two halves with a raised seam and a wrinkled shell."""
    o = ball(0, 0, 0, 1, 1, 1, sub=sub); v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); s = R.random() * 40; k = arr([noise.noise(Vector((p[0] * 2.6 + s, p[1] * 2.6, p[2] * 1.7))) for p in v]); v = v * (1 + k * .10 + .07 * np.exp(-(v[:, 0] / .10) ** 2))[:, None] * (.0185, .0185, .0215); v[:, 2] += .003 * np.sign(v[:, 2]) * (np.abs(v[:, 2]) > .019)
    o.data.vertices.foreach_set('co', v.astype('f4').ravel()); o.data.materials.append(material(mat)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; dress(o); o.data.transform(M); return o
def verts(o): a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)

def cord(pts, r, mat='gold', per=6, pitch=.05, bends=None):
    """Gold cord: a plain round skin, the three strands are in the pictures (cord_ below)."""
    q = curve(pts, 500); n = max(4, min(bends or 40, int(q.length / .030) + 2, 2 * len(pts))); return pipe(q(np.linspace(0, 1, n)), r, 'cord', seg=6)

# ---------- surfaces ----------
def shots(s, d, scale=5.2, few=.80, pale=0xb48a58):
    """Where bullets went in: a dark hole, a ring of torn pale wood, long splinters along the grain. And cracks where the wood has dried."""
    co = s.P; v = photo.node(s.m, 'TexVoronoi', feature='F1'); v.inputs['Scale'].default_value = scale; v.inputs['Randomness'].default_value = 1.; s.m.node_tree.links.new(co, v.inputs['Vector']); D, C = v.outputs[0], v.outputs[1]; pick = s.ramp(photo.node(s.m, 'SeparateColor', {0: C}).outputs[1], few, few + .01)
    n, f = s.noise(90., 4., .6, 41), s.grain(18., 260., 4., 42); r = s.op('DIVIDE', D, scale); r = s.add(r, s.mul(s.sub(n, .5), .008), s.mul(s.sub(f, .5), .012)); hole = s.mul(s.inv(s.ramp(r, .0030, .0046)), pick); torn = s.mul(s.inv(s.ramp(r, .0085, .0135)), pick)
    wood = s.photo('brown_planks_03', 'gw', tint=pale, vary=1.1, bump=1.); crack = s.mul(s.ramp(s.grain(1.1, 34., 3., 43, .5), .690, .700), s.ramp(s.noise(3., 3., .5, 44), .50, .58)); c = s.mix(d['color'], wood['color'], torn); c = s.mix(c, 0x0b0705, s.max(hole, s.mul(crack, .92)))
    d['color'] = c; d['rough'] = s.lerp(d['rough'], .82, s.max(torn, crack)); d['metal'] = s.mul(d['metal'], s.sub(1., torn)); d['normal'] = s.bump(s.add(s.mul(torn, -.35), s.mul(torn, f, .5), s.mul(hole, -1.4), s.mul(crack, -.8)), .0032, d['normal'], .95); d['ao'] = s.mul(d['ao'], s.sub(1., s.mul(hole, .8))); return d
def paint(hexa, wear=.55, frost=.16, few=.78, fade=.20, crack=.8): return lambda s: shots(s, IS.lacquer(s, paint=hexa, wear=wear, fade=fade, frost=frost, crack=crack), few=few)
def face(s):
    """Painted wood: cheeks rubbed on with a dry brush, thin cracks, and one long split through the brow, past the left eye and down the cheek."""
    d = IS.lacquer(s, paint=0xd9a87f, wear=.36, fade=.0, frost=.10, crack=.6); X_ = s.op('ABSOLUTE', s.x); n = s.noise(40., 5., .65, 21); r = s.op('SQRT', s.add(s.op('POWER', s.op('ABSOLUTE', s.sub(X_, .112)), 2.), s.op('POWER', s.op('ABSOLUTE', s.sub(s.z, 1.708)), 2.))); k = s.mul(s.inv(s.ramp(s.add(r, s.mul(s.sub(n, .5), .03)), .014, .046)), s.ramp(s.y, .0, .05), .72); d['color'] = s.mix(d['color'], 0x9c2a1e, k)
    way = s.add(-.072, s.mul(s.sub(s.z, 1.75), -.22), s.mul(s.sub(s.noise(16., 4., .6, 23, s.P, (0., 0., 1.)), .5), .050)); w = s.mul(s.ramp(s.z, 1.655, 1.70), .0032); line = s.mul(s.inv(s.ramp(s.op('ABSOLUTE', s.sub(s.x, way)), .0008, .0050)), s.ramp(s.y, .03, .06), s.ramp(s.z, 1.655, 1.672)); chip = s.mul(s.inv(s.ramp(s.add(s.op('ABSOLUTE', s.sub(s.x, way)), s.mul(s.sub(n, .5), .030)), .004, .009)), s.ramp(s.y, .03, .06), s.ramp(s.z, 1.655, 1.672))
    d['color'] = s.mix(s.mix(d['color'], 0xa67c4e, chip), 0x140b07, line); d['rough'] = s.lerp(d['rough'], .8, chip); d['normal'] = s.bump(s.add(s.mul(line, -1.), s.mul(chip, -.25)), .0040, d['normal'], .95); return shots(s, d, few=.90)
def white(s):
    """Carved wood under old white paint: grey in the grooves, rubbed to the wood on the ridges."""
    d = IS.lacquer(s, paint=0xd8d0bd, wear=.42, fade=.0, frost=.12, crack=.7); g = s.ramp(s.add(s.mul(s.corner, 1.2), s.mul(s.sub(s.noise(30., 5., .65, 2), .5), .5)), .18, .70); d['color'] = s.mix(d['color'], 0x4b3d2c, s.mul(g, .72)); g2 = s.grain(3., 210., 4., 12); d['color'] = s.mix(d['color'], 0x6d5a40, s.mul(s.ramp(g2, .54, .68), .55)); d['normal'] = s.bump(g2, .0042, d['normal'], .9); return shots(s, d, few=.88)
def raw(s):
    """Where it was joined or broke: pale torn fibres, a little glue."""
    a = s.photo('brown_planks_03', 'gw', tint=0xbf955f, vary=1.3, bump=1.6); f = s.grain(24., 520., 5., 3); n = s.noise(22., 5., .65, 2); c = s.mix(a['color'], 0x6d4a28, s.mul(s.ramp(f, .50, .70), .75)); c = s.mix(c, 0x8a5a20, s.mul(s.ramp(n, .56, .66), .6)); return weather(s, s.done(c, s.add(.62, s.mul(f, .25)), 0., s.bump(s.add(f, s.mul(n, .5)), .0050, a['normal'], .95)), .7, .08)
def joint(s):
    """Balls in the joints: oiled wood, dark where it rubs, scored round and round."""
    a = s.photo('brown_planks_03', 'gw', tint=0x7a4f2a, vary=1.0, bump=.9); n = s.noise(20., 5., .65, 2); ring = s.noise(1., 3., .6, 5, s.P, (30., 30., 420.)); c = s.mix(a['color'], 0x2a180c, s.mul(s.ramp(n, .45, .7), .6)); c = s.mix(c, 0x1c1008, s.mul(s.ramp(ring, .60, .68), .7)); return s.done(c, s.add(.30, s.mul(n, .30)), 0., s.bump(s.mul(ring, -1.), .0010, a['normal'], .8), s.add(.62, s.mul(s.shade, .38)))
def barrel(s):
    """Blued iron: worn bright along the ridges, straw and violet where it has been red hot."""
    st = s.photo('metal_plate_02', tint=0x737983, vary=.9, scale=.5); n1, n2, n3 = s.noise(4., 5., .65, 1), s.noise(30., 6., .7, 2), s.noise(170., 4., .65, 3); hot = s.ramp(s.add(s.y, s.mul(s.sub(n1, .5), .14)), .74, 1.12); c = s.mix(st['color'], 0x6a4a2c, s.mul(s.ramp(hot, .10, .45), .50)); c = s.mix(c, 0x62517a, s.mul(s.ramp(hot, .45, .72), .60)); c = s.mix(c, 0x5a5656, s.ramp(hot, .75, 1.))
    e = s.ramp(s.add(s.mul(s.edge, .9), s.mul(s.sub(n2, .5), .9)), .50, .72); ru = s.mul(s.ramp(s.add(n2, s.mul(s.corner, .3)), .60, .74), .8); c = s.mix(s.mix(c, 0x9ba0a6, s.mul(e, .85)), 0x5e3014, ru); soot = s.ramp(s.y, 1.08, 1.16); c = s.mix(c, 0x0c0b0b, s.mul(soot, .8)); scr = s.ramp(s.grain(3., 700., 4., 7), .68, .73)
    return s.done(c, s.add(s.lerp(s.lerp(.36, .20, e), .82, s.max(ru, s.mul(soot, .7))), s.mul(n3, .10)), s.sub(1., s.mul(s.max(ru, s.mul(soot, .6)), .9)), s.bump(s.add(s.mul(n3, .3), s.mul(ru, .5), s.mul(scr, -.4)), .0008, st['normal'], .8))
def nut(s):
    n, w, f = s.noise(60., 5., .65, 2), s.cells(150., s.P, warp=1.6), s.noise(1., 4., .65, 5, s.P, (120., 120., 40.)); g = s.inv(s.ramp(w, .02, .20)); c = s.mix(s.mix(s.col(0xa87646), s.col(0x7a4c26), n), s.col(0x3a200e), s.mul(s.max(g, s.ramp(f, .54, .68)), .85)); c = s.mix(c, s.dark(c, .35), s.ramp(s.corner, .25, .9)); return s.done(c, s.add(.46, s.mul(n, .25)), 0., s.bump(s.add(s.mul(g, -1.), f), .0026, None, .95))
def teeth(s): n = s.noise(60., 5., .65, 2); return s.done(s.mix(s.mix(s.col(0xe2d7ba), s.col(0xb8985c), s.ramp(s.noise(14., 5., .6, 1), .40, .70)), 0x2e1d10, s.mul(s.ramp(s.add(s.mul(s.corner, .75), s.mul(s.sub(n, .5), .8)), .35, .8), .85)), s.add(.24, s.mul(n, .25)), 0., s.bump(s.noise(1., 4., .6, 3, s.P, (300., 300., 30.)), .0010, None, .8))
def eye(s): n = s.noise(70., 5., .65, 2); return s.done(s.mix(s.mix(s.col(0xe9e2d0), s.col(0xc9b68c), s.ramp(s.noise(12., 4., .6, 1), .4, .7)), 0x3a2618, s.mul(s.ramp(s.add(s.mul(s.corner, .5), s.mul(s.sub(n, .5), .5)), .4, .9), .6)), s.add(.16, s.mul(n, .12)), 0., s.N, s.add(.55, s.mul(s.shade, .45)))
def plume(tip):
    def f(s): h = s.noise(1., 4., .6, 3, s.P, (420., 420., 36.)); t = s.ramp(s.add(s.z, s.mul(s.sub(h, .5), .03)), 2.205, 2.225); c = s.mix(s.col(0xe6e0d2), s.col(tip), t); c = s.mix(s.dark(c, .30), c, s.ramp(h, .34, .60)); return s.done(c, s.v(.86), 0., s.bump(h, .0060, None, .95))
    return f
def cord_(s):
    """Twisted gold thread, dark between the strands, frayed here and there."""
    a = s.add(s.mul(s.s, 2 * PI / .017), s.mul(s.t, 3 / .0072)); h = s.op('ABSOLUTE', s.op('SINE', s.mul(a, .5))); f = s.op('SINE', s.add(s.mul(s.s, 2 * PI / .0032), s.mul(s.t, 900.))); n = s.noise(40., 5., .65, 2); c = s.mix(s.mix(s.col(0x9c6f26), s.col(0xe0b155), h), 0x1c1006, s.mul(s.inv(s.ramp(h, .10, .55)), .88)); c = s.mix(c, 0x5a4020, s.mul(s.ramp(n, .52, .70), .6)); return weather(s, s.done(c, s.lerp(.72, .34, h), s.mul(s.ramp(h, .2, .6), .78), s.bump(s.add(h, s.mul(f, .06)), .0042, None, 1.)), .6, .05)
def brass_(s):
    d = IS.brass(s, .80, .0, 0xc08a3c); d['color'] = vec_(s, d['color'], (1.10, .93, .74)); return d
def vec_(s, c, k): return photo.vec(s.m, 'MULTIPLY', c, k)
def sole(s): return IS.wood(s, 0x2a1c12, .7, .25)
def gun_wood(s): return shots(s, IS.wood(s, 0x4f2a14, .45, .06, oil=.9), few=.93)
BLUE_, RED_ = 0x164a94, 0x8a0e15
SURF = dict(coat=paint(RED_, .34, fade=.10), black=paint(0x15151a, .30, .10, fade=.0), ivory=paint(0xc9bb98, .50), glove=paint(0xd9d2c0, .40, .08, .93), face=face, white=white, raw=raw, joint=joint, gold=lambda s: IS.gold(s, .42, .04), brass=brass_, iron=lambda s: IS.iron(s, .45, frost=.04), barrel=barrel, wood=gun_wood,
  belt=lambda s: IS.leather(s, 0x17120f, .06), strap=lambda s: IS.leather(s, 0x4a2a16, .06), nut=nut, teeth=teeth, cord=cord_, eye=eye, iris=lambda s: s.done(s.mix(s.col(0x2f6f8f), s.col(0x0e2a3c), s.ramp(s.noise(300., 3., .6, 1), .4, .65)), s.v(.12), 0., s.N), pupil=lambda s: s.done(s.col(0x050507), s.v(.08), 0., s.N), mouth=lambda s: IS.lacquer(s, paint=0x5a0d10, wear=.35, fade=0., frost=0.), plume=plume(RED_), sole=sole)
OTHER = dict(coat=paint(BLUE_, .34, fade=.0), plume=plume(BLUE_))      # the same for the blue team

# ---------- the figure ----------
CHEST = [(1.000, .200), (1.015, .235), (1.070, .242), (1.120, .254), (1.200, .281), (1.300, .306), (1.385, .313), (1.440, .298), (1.478, .255), (1.502, .190), (1.512, .140)]; CE, CF = 2.5, .82
def front(x, y, off=0., prof=CHEST, e=CE, sf=CF): r = np.interp(y, [p[0] for p in prof], [p[1] for p in prof]); return sf * r * max(0., 1 - min(1, abs(x) / r) ** e) ** (1 / e) + off
def on(x, y, off=0., back=False, **k):
    """Place and direction on the coat."""
    h = .004; f = lambda a, b: front(a, b, 0., **k); g = -1 if back else 1; du = np.array([2 * h, (f(x + h, y) - f(x - h, y)) * g, 0]); dv = np.array([0, (f(x, y + h) - f(x, y - h)) * g, 2 * h]); n = np.cross(du, dv); n = n / np.linalg.norm(n); n = n if n[1] * g > 0 else -n; return arr([x, f(x, y) * g, y]) + n * off, n
def button(x, y, off=.004, r=.0135, back=False, **k): p, n = on(x, y, off, back, **k); return lath([(-.004, r * .8), (.001, r), (.004, r), (.008, r * .72), (.0105, r * .30)], 'brass', 10, M=at(p, n), charts=1, caps=(False, True))
def figure():
    seed(77); st = Set('nutcracker')
    def add(part, *os_, w=1., sharp=42, mirror=False, copies=()):
        for o in os_:
            q = o.data.attributes['rnd']; q.data.foreach_set('color', np.tile(np.array([R.random() * .45, R.random(), .2, 1], 'f4'), len(o.data.loops)))   # one pot of paint: no part redder or darker than the next
            st.add(o, (part + 'R', part + 'L') if mirror else part, w=w, sharp=sharp, mirror=mirror, copies=copies)
    ring_ = lambda R_, y, x=0, f=0, n=30, sx=1., sf=1.: [P(x + math.cos(q) * R_ * sx, y, f + math.sin(q) * R_ * sf) for q in np.linspace(0, 2 * PI, n)]
    # legs: boots of black lacquer, each cut on its own
    for s, n in ((1, 'R'), (-1, 'L')):
        x = s * JOINT['thighR'][0]; M = T(x)
        add('shin' + n, lath([(.076, .080), (.082, .093), (.115, .096), (.160, .092), (.240, .093), (.330, .100), (.405, .108), (.426, .110)], 'black', 28, 2.2, .98, 1.04, M), lath([(.420, .108), (.424, .123), (.440, .127), (.474, .124), (.489, .117), (.494, .107), (.488, .098), (.452, .092)], 'black', 28, 2.2, .98, 1.04, M, caps=(False, True)))
        add('shin' + n, lath([(.404, .108), (.406, .118), (.419, .120), (.424, .110)], 'gold', 28, 2.2, .98, 1.04, M, caps=(False, False)), cord(ring_(.1205, .488, x, 0, 13, sx=.98, sf=1.04), .0068, 'gold', per=6, pitch=.05), w=1.1)
        add('shin' + n, lath([(.372, .004), (.376, .017), (.402, .0135), (.424, .0085), (.430, .013), (.444, .013), (.450, .004)], 'gold', 12, M=T(x + s * .004, 0, .140), relief=lambda a, y: .0014 * np.cos(a * 6) * (y < .42), charts=2), w=1.3)
        F_ = [-.118, -.112, -.088, -.040, .020, .080, .130, .180, .214, .236, .244]; W_ = [.056, .070, .080, .086, .087, .092, .094, .086, .068, .045, .022]; H_ = [.082, .100, .113, .124, .126, .113, .097, .083, .071, .059, .051]
        def last(fs, grow, lo, hi, mat, m=22, e=2.7, top=None):
            rows = []; q = np.arange(m) / m * 2 * PI
            for f in fs:
                w = np.interp(f, F_, W_) + grow; h = (np.interp(f, F_, H_) + grow * .8) if top is None else top; b = lo; c, d = np.cos(q), np.sin(q); rows.append(np.stack([x + np.sign(c) * np.abs(c) ** (2 / e) * w + s * .010 * max(0, f / .24), np.full(m, f), (h + b) / 2 + np.sign(d) * np.abs(d) ** (2 / e) * (h - b) / 2], 1))
            return skin(rows[::-1], mat, None, 4)
        add('foot' + n, last(F_, 0., .018, None, 'black'), last([-.126, *F_[1:], .252], .008, 0., None, 'sole', 20, 5., .024), w=.8); add('foot' + n, last([.140, .146, .180, .214, .238, .252], .0065, .020, None, 'brass'), w=1.1); add('foot' + n, knob(x, .112, 0, .083)); add('foot' + n, *[bolt(x + s * .010 + dx, .100 - abs(dx) * .34, .152, 'f', .0075, .006, 'brass') for dx in (-.052, 0, .052)], w=1.3)
    x = JOINT['thighR'][0]
    add('thigh', knob(x, .470, 0, .084), knob(x, .872, 0, .086), lath([(.503, .076), (.511, .091), (.560, .097), (.640, .104), (.760, .111), (.835, .112), (.864, .102), (.872, .084)], 'ivory', 30, 2.15, M=T(x)), mirror=True); add('thigh', cord([P(x + .094, .512, 0), P(x + .101, .60, 0), P(x + .109, .74, 0), P(x + .111, .855, 0)], .0075, 'gold', per=6, pitch=.06), w=1.2, mirror=True)
    # the skirt of the coat: heavy folds, a slit in front, gold along the hem
    HE, HF = 2.35, .86; SK = [(.800, .200), (.740, .262), (.722, .286), (.716, .300), (.722, .309), (.760, .303), (.840, .289), (.920, .272), (.985, .256), (1.020, .246), (1.030, .215)]
    def folds(a, y): k = np.clip((1.0 - y) / .26, 0, 1); d = np.angle(np.exp(1j * (a - PI / 2))); b = np.angle(np.exp(1j * (a + PI / 2))); return k * ((.013 * np.abs(np.cos(a * 5.5 + .5 * np.sin(a * 2) + .6)) ** .6 - .006) * np.clip((np.abs(d) - .30) * 5, 0, 1) - .018 * np.exp(-(d / .050) ** 2) - .016 * np.exp(-(b / .055) ** 2))
    add('hips', lath(SK, 'coat', 88, HE, 1, HF, relief=folds)); add('hips', lath([(.721, .303), (.723, .3155), (.744, .3125), (.7475, .300)], 'gold', 88, HE, 1, HF, relief=folds, caps=(False, False)), w=1.1)
    H = dict(prof=SK[4:], e=HE, sf=HF)
    for s in (-1, 1):
        add('hips', cord([P(s * (.024 + .010 * k), y, front(0, y, .0045, **H) - .004) for k, y in ((1, .748), (.6, .84), (.2, .93), (0, 1.0))], .0062, 'gold', per=6, pitch=.05), w=1.2)
        p, n = on(s * .178, .895, .006, **H); add('hips', skin([[[*(arr(at(p, n, -s * .14) @ Vector((a, b, z))))] for a, b in ((-.046, -.018), (-.020, -.024), (.020, -.024), (.046, -.018), (.046, .020), (-.046, .020))] for z in (-.006, .006, .009)], 'coat', None, 1)); add('hips', button(s * .178, .890, .013, .011, **H), button(s * .055, .965, .003, .0125, True, **H), w=1.3)
    # the body
    add('torso', lath(CHEST, 'coat', 56, CE, 1, CF)); add('torso', lath([(1.018, .238), (1.021, .259), (1.027, .263), (1.080, .264), (1.086, .260), (1.089, .240)], 'belt', 48, 2.45, 1, .83, caps=(False, False)))
    f0 = .264 * .83; plate = lambda w, h, z0, z1, mat, bev=.004: box(0, 1.054, f0 + (z0 + z1) / 2, w, h, z1 - z0, mat, bev); add('torso', plate(.116, .084, -.004, .012, 'brass', .006), w=1.3); add('torso', star(8, .034, .015, .010, 'gold', along('f', 0, 1.054, f0 + .011)), w=1.4)
    ys = np.linspace(1.098, 1.468, 9); wide = lambda y: float(np.interp(y, [1.09, 1.20, 1.36, 1.43, 1.47], [.078, .112, .150, .150, .120])); add('torso', shell([[P(u * wide(y), y, front(u * wide(y), y, .0085)) for u in np.linspace(-1, 1, 13)] for y in ys], .014, 'ivory', out=(0, 1, 0)))
    for s in (-1, 1): add('torso', cord([P(s * (wide(y) + .001), y, front(s * wide(y), y, .006)) for y in np.linspace(1.10, 1.466, 12)], .0062, 'gold', per=6, pitch=.05), w=1.1)
    for i in range(5):
        y = 1.135 + i * .068; w = wide(y) * .80; add('torso', cord([P(u * w, y - .011 * (1 - u * u), front(u * w, y, .0125)) for u in np.linspace(-1, 1, 11)], .0070, 'gold', per=6, pitch=.055), button(-w, y, .013, .0155), button(w, y, .013, .0155), w=1.2)
    def collar(p): k = max(0, min(1, (p.z - 1.512) / .06)) * max(0, p.y / .15); return Vector((p.x, p.y, p.z - .046 * k))
    add('torso', mapped(lath([(1.488, .146), (1.496, .168), (1.518, .171), (1.566, .163), (1.582, .157), (1.583, .146), (1.570, .139), (1.520, .128)], 'coat', 44, 2.3, 1, .93), collar)); add('torso', mapped(lath([(1.570, .1635), (1.574, .1675), (1.586, .1630), (1.588, .150), (1.584, .144)], 'gold', 44, 2.3, 1, .93, caps=(False, False)), collar), w=1.1)
    add('torso', lath([(1.505, .100), (1.520, .096), (1.523, .060)], 'raw', 24))                                       # the neck, when the head is off
    # a bandolier with walnuts from the right shoulder to the left hip, once round
    a_, b_ = arr((.168, 1.498)), arr((-.238, 1.075)); path, outs = [], []
    for back in (False, True):
        for t in (np.linspace(0, 1, 22) if not back else np.linspace(1, 0, 10)[1:]):
            q = a_ + (b_ - a_) * t; p, n = on(q[0], q[1], .006 if back else lerp(.007, .0165, max(0., min(1., 6 * t))) if t < .5 else lerp(.0165, .007, max(0., min(1., 6 * (t - .82)))), back); path.append(p); outs.append(n)
    path, outs = arr(path), arr(outs); path = np.concatenate([path, path[:1]]); outs = np.concatenate([outs, outs[:1]]); d = np.gradient(path, axis=0); side = np.cross(d, outs); side /= np.linalg.norm(side, axis=1, keepdims=True); add('torso', shell([[p + sd * u for u in np.linspace(-.031, .031, 3)] for p, sd in zip(path, side)], .007, 'strap', out=None), w=1.1)
    first = True; spots = []
    for k in np.linspace(2.2, 19.2, 9):
        i = int(k); t = k - i; p, sd, n = path[i] * (1 - t) + path[i + 1] * t, side[i], outs[i]; f_ = np.cross(sd, n); spots.append(Matrix.Translation(Vector((p + n * .0145).tolist())) @ Matrix([[*n], [*np.cross(sd, n)], [*sd]]).transposed().to_4x4() @ Matrix.Rotation(R.uniform(-.5, .5), 4, 'Z')); add('torso', pipe([p + f_ * .024 * math.cos(q) + n * (.034 * math.sin(q) - .002) for q in np.linspace(0, PI, 6)], .0045, 'strap', section=[(-2.6, -.5), (0, -.7), (2.6, -.5), (2.6, .5), (0, .7), (-2.6, .5)], up=tuple(sd)), w=1.)
    for k in range(3): add('torso', walnut(Matrix.Identity(4)), w=1.5, sharp=0, copies=spots[k::3])
    p, n = on(-.212, 1.372, .003); M = at(p, n); add('torso', skin([[[*(M @ Vector((a, b, z)))] for a, b in ((-.016, -.012), (.016, -.012), (.018, .026), (-.018, .026))] for z in (0, .005)], 'mouth', None, 1), star(5, .031, .014, .010, 'brass', M @ Matrix.Translation((0, -.034, .001))), w=1.4)
    # its back: the plate the key sits in, a seam, the ring that says where
    zb = -front(0, 1.30); add('torso', lath([(-.010, .118), (.006, .118), (.009, .112), (.009, .096)], 'mouth', 36, M=along('b', 0, 1.30, zb), caps=(False, False)), w=1.1); add('torso', lath([(-.008, .097), (.012, .097), (.016, .091), (.017, .060), (.024, .054), (.046, .040), (.050, .030)], 'brass', 36, M=along('b', 0, 1.30, zb)), *[bolt(math.cos(q) * .078, 1.30 + math.sin(q) * .078, zb - .015, 'b', .0085, .006) for q in np.arange(6) / 6 * 2 * PI + .3], w=1.1)
    # the key: a big worn butterfly
    kz = zb - .044; add('key', lath([(0, .021), (.070, .021), (.074, .029), (.088, .029), (.092, .022), (.100, .022)], 'brass', 16, M=along('b', 0, 1.30, kz)), knob(0, 1.30, kz - .118, .030, 'brass', 16), w=1.2)
    for s in (-1, 1): add('key', torus(.056, .0185, 'brass', 0, 24, 8, 2.2, 1.0, .92, M=along('b', s * .080, 1.30, kz - .118) @ Matrix.Rotation(s * .0, 4, 'Z'), flat=.62), w=1.2); add('key', knob(s * .152, 1.30, kz - .118, .015, 'brass', 12, 'x'), w=1.2)
    # head: a square block. The jaw is a piece of its own
    fc = lambda x, r=.160, e=2.7, sf=.98: sf * r * max(0., 1 - min(1, abs(x) / r) ** e) ** (1 / e)
    add('head', lath([(1.646, .128), (1.652, .148), (1.660, .155), (1.705, .160), (1.760, .162), (1.820, .158), (1.846, .152), (1.852, .144)], 'face', 56, 2.7, 1, .98), w=1.45); add('head', lath([(1.500, .098), (1.512, .108), (1.600, .113), (1.655, .120)], 'face', 32, 2.3, M=T(0, 0, -.032)), lath([(1.850, .146), (1.856, .140), (1.857, .034), (1.884, .030), (1.888, .020)], 'raw', 24, 2.5), w=.6)
    nose = []
    for y, w, o in ((1.782, .010, .004), (1.768, .013, .018), (1.738, .018, .038), (1.712, .025, .058), (1.698, .027, .060), (1.688, .024, .048), (1.684, .018, .020)): nose.append([P(math.sin(q) * w * (1.15 if abs(q) > 1.4 else 1), y - (.004 if abs(q) < .5 else 0), .150 + (o * math.cos(q) if abs(q) < 1.58 else -.012)) for q in np.linspace(-2.2, 2.2, 13)[::-1]])
    add('head', skin(arr([[list(p) for p in r] for r in nose])[::-1], 'face', None, 2), w=1.7); add('head', *[solid_ball(s * .0255, 1.697, .172, .0125, .0105, .016, 'face') for s in (-1, 1)], w=1.5, sharp=0)
    for s in (-1, 1):
        ex, ey, ef = s * .061, 1.757, .137; add('head', solid_ball(ex, ey, ef, .035, .0275, .0265, 'eye'), w=1.8, sharp=0); look_ = Matrix.Translation(P(ex - s * .004, ey - .003, ef + .0245)) @ Matrix.Rotation(-PI / 2, 4, 'X'); add('head', lath([(-.004, .0142), (.0010, .0138), (.0022, .0110), (.0022, .007)], 'iris', 20, M=look_, charts=1), lath([(0, .0072), (.0032, .0068), (.0040, .0045)], 'pupil', 16, M=look_, charts=1), w=2.)
        for up, drop, mat in ((1, -.009 if s > 0 else .001, 'face'), (-1, .013, 'face')):                                # heavy lids; one hangs lower: it winks at you
            o = ball(0, 0, 0, .0395, .0315, .0315, sub=3); bm = bmesh.new(); bm.from_mesh(o.data); no = Vector((-s * .22 * (up > 0), .10, up)).normalized(); g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, 0, (-drop + .004) * up if up > 0 else -drop)), plane_no=no, clear_inner=True); g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, -.004, 0)), plane_no=Vector((0, 1, 0)), clear_inner=True); bm.to_mesh(o.data); bm.free(); mod(o, 'SOLIDIFY', thickness=.006, offset=-1); o.data.materials.append(material(mat)); o.data.transform(T(ex, ey, ef)); add('head', dress(o), w=1.6)
        brow = pipe(curve([P(s * .012, 1.776, .168), P(s * .046, 1.800, .176), P(s * .092, 1.818, .160), P(s * .138, 1.806, .120)])(np.linspace(0, 1, 11)), np.interp(np.linspace(0, 1, 11), [0, .12, .45, .85, 1], [.009, .015, .0185, .012, .004]), 'white', section=[(math.cos(q) * (1 + .16 * math.cos(q * 5)), math.sin(q) * .85 * (1 + .16 * math.cos(q * 5))) for q in np.arange(15) / 15 * 2 * PI], turn=5., uneven=.08); add('head', brow, w=1.4)
        tache = pipe(curve([P(s * .003, 1.688, .172), P(s * .050, 1.678, .184), P(s * .106, 1.672, .165), P(s * .152, 1.694, .126), P(s * .176, 1.738, .100), P(s * .164, 1.768, .094)])(np.linspace(0, 1, 19)), np.interp(np.linspace(0, 1, 19), [0, .10, .35, .65, .90, 1], [.014, .022, .0265, .017, .008, .003]), 'white', section=[(math.cos(q) * (1 + .15 * math.cos(q * 6)), math.sin(q) * .86 * (1 + .15 * math.cos(q * 6))) for q in np.arange(18) / 18 * 2 * PI], turn=s * 4.2); add('head', tache, w=1.4)
    add('head', box(0, 1.650, .070, .236, .024, .130, 'mouth', .004), w=1.)
    for j in range(6): x = (j - 2.5) * .0262 + R.uniform(-.001, .001); add('head', box(x, 1.6515 + R.uniform(-.0015, .001), fc(x, .156) - .003, .0245, .031, .018, 'brass' if j == 4 else 'teeth', .004), w=1.8)
    hair = []; q = np.linspace(math.radians(68), math.radians(292), 57)                                                  # carved locks from temple to temple
    for y, g in ((1.640, .006), (1.646, .022), (1.665, .026), (1.690, .021), (1.720, .023), (1.755, .019), (1.790, .017), (1.825, .013), (1.842, .004)):
        r = .158 * (np.abs(np.cos(q)) ** 2.7 + np.abs(np.sin(q)) ** 2.7) ** (-1 / 2.7) + g + .0058 * np.cos(q * 17 + 2.2 * math.sin(y * 34)) * (g > .005) * np.clip(np.minimum(q - q[0], q[-1] - q) * 6, 0, 1); hair.append(np.stack([np.sin(q) * r, np.cos(q) * r * .98, np.full(len(q), y)], 1))
    add('head', shell(hair, .030, 'white', out=None), w=1.2)
    # the jaw: a drawer with teeth
    jaw = T(0, 0, .028); add('jaw', lath([(1.532, .078), (1.538, .100), (1.556, .118), (1.580, .127), (1.603, .131), (1.609, .126)], 'face', 48, 2.9, 1, .945, jaw), w=1.3); add('jaw', box(0, 1.611, .066, .196, .008, .124, 'mouth', .002), w=1.)
    fj = lambda x: .028 + fc(x, .128, 2.9, .945)
    for j in range(6):
        if j == 1: continue                                                                                            # one is gone
        x = (j - 2.5) * .0248 + R.uniform(-.001, .001); add('jaw', box(x, 1.6225 + R.uniform(-.002, .001), fj(x) - .007, .0232, .029, .017, 'teeth', .004), w=1.8)
    add('jaw', pipe([P(x, 1.605, fj(x) + .001) for x in np.linspace(-.104, .104, 11)], .0085, 'mouth', seg=6), w=1.4); add('jaw', lath([(-.004, .040), (.002, .038), (.003, .02)], 'raw', 18, 2.4, M=along('f', 0, 1.566, .148)), w=1.)
    # the beard, one carved board that hangs from the jaw
    v = np.linspace(0, 1, 22); rows = []; u = np.linspace(-1, 1, 41)
    for t in v:
        w = float(np.interp(t, [0, .06, .22, .50, .72, .88, 1], [.088, .104, .122, .118, .094, .060, .020])) + .005 * math.sin(t * 21); f = float(np.interp(t, [0, .15, .30, .50, .75, 1], [.150, .184, .226, .284, .306, .300])); y = 1.592 - .325 * t; edge = np.sqrt(np.clip(1 - u ** 2, 0, 1)); cut = np.cos(u * PI * 5.5 + 1.5 * np.sin(t * 8.5 + np.abs(u) * 2.) * np.sign(u + 1e-6)); rows.append(np.stack([u * w, f + .030 * edge * (1 - .55 * t) + .0062 * cut * np.clip(edge * 1.6, 0, 1), y - .016 * edge * t + .010 * np.abs(u) * t], 1))
    add('beard', shell(rows, .026, 'white', out=(0, 1, 0)), w=1.35)
    # the hat
    HT = [(1.824, .150), (1.820, .168), (1.824, .178), (1.860, .177), (1.950, .178), (2.040, .183), (2.110, .191), (2.150, .197), (2.168, .201), (2.184, .199), (2.190, .190), (2.186, .177), (2.172, .171), (2.169, .100)]; add('hat', lath(HT, 'black', 44, 2.12)); add('hat', lath([(1.827, .1775), (1.829, .1845), (1.850, .1840), (1.853, .176)], 'gold', 44, 2.12, caps=(False, False)), lath([(2.124, .191), (2.127, .2015), (2.149, .2045), (2.153, .196)], 'gold', 44, 2.12, caps=(False, False)), w=1.1)
    rows = [[P(math.sin(a) * r, 1.832 - (r - .165) * .56 + z, math.cos(a) * r) for r, z in ((.166, .006), (.200, .006), (.236, .005), (.256, .001), (.254, -.006), (.232, -.005), (.198, -.006), (.166, -.006))] for a in np.radians(np.linspace(-64, 64, 17))]; add('hat', skin(arr([[list(p) for p in r] for r in rows]), 'black', None, 2), w=1.1); add('hat', pipe([P(math.sin(a) * .2565, 1.832 - .0915 * .56 - .002, math.cos(a) * .2565) for a in np.radians(np.linspace(-63, 63, 17))], .0052, 'gold', seg=5), w=1.1)
    M = along('f', 0, 1.978, .176); add('hat', star(14, .074, .050, .013, 'brass', M, 1.12), w=1.4); add('hat', lath([(.004, .034), (.012, .034), (.015, .030), (.0155, .012)], 'coat', 26, sf=1.15, M=M, charts=1), w=1.5)
    for k in range(3): o = skin([[[c * math.cos(k * PI / 3) - b * math.sin(k * PI / 3), c * math.sin(k * PI / 3) + b * math.cos(k * PI / 3), z] for c, b in ((-.0032, -.027), (.0032, -.027), (.0032, .027), (-.0032, .027))] for z in (.013, .0195)], 'brass', M, 1); add('hat', o, w=1.3)
    hf = lambda a, y: (lambda r: P(math.sin(a) * r, y, math.cos(a) * r))(float(np.interp(y, [p[0] for p in HT[2:9]], [p[1] for p in HT[2:9]])) + .010)
    for s in (-1, 1):
        for low, y1 in ((.0, 1.992), (.040, 1.950)): add('hat', cord([hf(s * 1.45, 2.105), hf(s * 1.20, 2.045 - low), hf(s * .80, 1.990 - low), hf(s * .36, y1)], .0075, 'gold', per=6, pitch=.06), w=1.1)
        p = hf(s * 1.50, 2.10); add('hat', solid_ball(p.x, p.z, p.y, .016, .016, .016, 'gold'), w=1.2, sharp=0)
    p = hf(1.52, 2.0)
    for dx, l in ((-.012, .0), (.014, -.022)): q = P(p.x + .004, 1.975 + l, p.y + dx * 1.6); add('hat', cord([hf(1.50, 2.09), (hf(1.5, 2.04) + q) / 2 + Vector((.003, dx * .4, .01)), q], .0055, 'gold', per=6, pitch=.05), lath([(-.052, .003), (-.050, .0155), (-.018, .0125), (-.004, .0085), (.002, .012), (.010, .012), (.014, .004)], 'gold', 12, M=Matrix.Translation(q), relief=lambda a, y: .0013 * np.cos(a * 6) * (y < -.006), charts=2), w=1.2)
    add('hat', lath([(0, .030), (.006, .031), (.009, .026)], 'ivory', 20, M=along('f', 0, 2.108, .192), charts=1), lath([(.006, .018), (.013, .016), (.015, .010)], 'coat', 16, M=along('f', 0, 2.108, .192), charts=1), lath([(2.080, .008), (2.088, .013), (2.120, .017), (2.132, .021), (2.136, .015)], 'brass', 14, M=T(0, 0, .213), charts=2), w=1.4)
    add('plume', lath([(2.118, .010), (2.140, .017), (2.165, .025), (2.195, .031), (2.225, .033), (2.250, .029), (2.270, .019), (2.283, .007), (2.286, .003)], 'plume', 30, M=T(0, 0, .213), relief=lambda a, y: .0055 * np.cos(a * 10 + 3 * np.sin(y * 60)) * np.clip((y - 2.12) * 25, 0, 1) * np.clip((2.29 - y) * 30, 0, 1)), w=1.1)
    # shoulders and arms
    ex = JOINT['epauletR'][0] - .003; M = T(ex); add('epaulet', lath([(1.470, .060), (1.466, .086), (1.473, .096), (1.490, .097), (1.507, .087), (1.519, .060), (1.525, .022)], 'gold', 30, 2.2, .96, 1.18, M, relief=lambda a, y: .0016 * np.cos(a * 14) * (y > 1.480) * (y < 1.518)), cord(ring_(.0945, 1.474, ex, 0, 12, .97, 1.17), .0115, 'gold', per=6, pitch=.055), w=1.1, mirror=True)
    for k, q in enumerate(np.linspace(-2.05, 2.05, 21)): c, s_ = math.cos(q), math.sin(q); L = R.uniform(.060, .068); add('epaulet', pipe([P(ex + c * r * .97, 1.470 - h, s_ * r * 1.17) for r, h in ((.091, 0), (.098, L * .35), (.099, L * .8), (.096, L))], [.0085, .0080, .0084, .0062], 'cord', seg=5), w=1., mirror=True)
    xs, xe = JOINT['armR'][0], JOINT['foreR'][0]; tilt = lambda p: Vector((p.x + (xe - xs) * (1.43 - p.z) / .31, p.y, p.z)); add('arm', mapped(lath([(1.150, .056), (1.156, .070), (1.250, .080), (1.350, .087), (1.415, .087), (1.450, .074), (1.468, .046)], 'coat', 30, 2.1, M=T(xs)), tilt), knob(xe, 1.12, 0, .066), mirror=True); add('arm', lath([(1.462, .024), (1.492, .021), (1.494, .012)], 'raw', 12, M=T(xs), charts=2), bolt(xe + .060, 1.12, 0, 'x', .017, .010), bolt(xe - .060, 1.12, 0, 'l', .017, .010), w=1.2, mirror=True)
    for j in range(3): add('arm', pipe([P(xs + .003 + math.cos(q) * .0865, 1.262 + j * .030 + .040 * abs(q) / .95, math.sin(q) * .0865) for q in np.linspace(-.95, .95, 13)], .0070, 'gold', section=[(-1, -1), (1, -1), (1, .55), (0, .8), (-1, .55)], up=(0, 0, 1)), w=1.1, mirror=True)
    for s, n in ((1, 'R'), (-1, 'L')):
        M = T(s * xe); add('fore' + n, lath([(.842, .046), (.850, .058), (.930, .066), (1.020, .071), (1.080, .072), (1.096, .060)], 'coat', 28, 2.1, M=M)); add('fore' + n, lath([(.850, .060), (.845, .078), (.855, .085), (.930, .091), (.942, .089), (.946, .072)], 'ivory', 28, 2.1, M=M, caps=(False, False)), w=1.1); add('fore' + n, lath([(.930, .0905), (.932, .0955), (.944, .0955), (.947, .087)], 'gold', 28, 2.1, M=M, caps=(False, False)), lath([(.845, .076), (.846, .0865), (.856, .088), (.859, .084)], 'gold', 28, 2.1, M=M, caps=(False, False)), w=1.1)
        for j in range(3): q = (.0 if s > 0 else PI) + s * (-.75 + j * .28); add('fore' + n, lath([(-.003, .009), (.001, .011), (.006, .008), (.008, .003)], 'brass', 10, M=at(P(s * xe + math.cos(q) * .0895, .895, math.sin(q) * .0895), Vector((math.cos(q), math.sin(q), 0))), charts=1), w=1.4)
    gx, gy, gf = JOINT['gun']; wl, wr = LAY['wrist']['L'], LAY['wrist']['R']; GL, GR = (gx - .172, 1.040, .424), (gx + .022, 1.000, .180)
    add('handL', fist(GL, (0, 1, 0), (wl[0], wl[1], -wl[2]), -1), knob(wl[0], wl[1], -wl[2], .047, 'glove', 18), w=1.2, sharp=0); add('handR', fist(GR, (0, 1, .15), (wr[0], wr[1], -wr[2]), 1), knob(wr[0], wr[1], -wr[2], .047, 'glove', 18), w=1.2, sharp=0)

    # the gun: a coffee mill that has gone to war
    G = lambda f=0: along('f', gx, gy, f); hoop = lambda f, w, r, mat='brass': lath([(f, r - .006), (f + .002, r + .003), (f + w - .002, r + .003), (f + w, r - .006)], mat, 36, M=G(), caps=(False, False))
    add('gun', lath([(.200, .074), (.206, .088), (.240, .097), (.340, .102), (.440, .098), (.474, .090), (.480, .078)], 'wood', 40, 2.25, M=G())); add('gun', hoop(.232, .022, .0985), hoop(.398, .020, .1025), hoop(.448, .026, .0975), w=1.1); add('gun', lath([(.180, .050), (.186, .062), (.200, .080), (.212, .092), (.216, .086)], 'brass', 32, M=G()), lath([(.474, .092), (.478, .099), (.494, .099), (.500, .090), (.502, .030)], 'iron', 32, M=G()), *[bolt(gx + math.cos(q) * .083, gy + math.sin(q) * .083, .499, 'f', .0085, .006, 'brass') for q in np.arange(6) / 6 * 2 * PI + .5], w=1.1)
    rod = lambda pts, r, mat='iron', seg=10: pipe([P(*q) for q in pts], r, mat, seg=seg)
    add('gun', rod([(GR[0], .918, .166), (GR[0], 1.000, .180), (GR[0], 1.085, .193)], .0195, 'joint', 14), rod([(GR[0], 1.078, .188), (GR[0] - .008, 1.090, .215)], .017), rod([(GR[0], .922, .165), (GR[0] - .004, .932, .200), (GR[0] - .008, .955, .222)], .013), rod([(GL[0], .955, GL[2]), (GL[0], 1.125, GL[2])], .0195, 'joint', 14)); add('gun', rod([(GL[0] - .004, 1.118, GL[2]), (GL[0] + .06, 1.118, GL[2]), (gx - .055, 1.105, GL[2])], .0125), rod([(GL[0] - .004, .962, GL[2]), (GL[0] + .06, .962, GL[2]), (gx - .055, .972, GL[2])], .0125), knob(GL[0], 1.128, GL[2], .022, 'brass', 12), knob(GL[0], .952, GL[2], .022, 'brass', 12), w=1.1)
    add('gun', lath([(1.105, .040), (1.118, .050), (1.140, .046), (1.150, .050), (1.214, .096), (1.232, .104), (1.243, .104), (1.246, .099), (1.238, .092), (1.176, .050)], 'brass', 44, 4.2, .92, 1., T(gx, 0, .340), uneven=.012), w=1.1)
    heap = [T(gx + math.cos(q) * r * .88 + R.uniform(-.004, .004), y + R.uniform(-.004, .004), .340 + math.sin(q) * r) @ Matrix.Rotation(R.uniform(0, 6), 4, 'Z') @ Matrix.Rotation(R.uniform(0, 3), 4, 'X') for r, y, k in ((.070, 1.226, 9), (.036, 1.244, 5), (0, 1.262, 1)) for q in np.arange(k) / k * 2 * PI + r * 9]
    for k in range(3): add('gun', walnut(Matrix.Identity(4)), w=1.4, sharp=0, copies=heap[k::3])
    add('gun', lath([(0, .058), (.012, .060), (.018, .054), (.020, .024), (.030, .020)], 'brass', 28, M=along('x', gx + .088, gy, .340)), *[bolt(gx + .104, gy + math.cos(q) * .043, .340 + math.sin(q) * .043, 'x', .0075, .005) for q in np.arange(5) / 5 * 2 * PI], w=1.1)
    cx = JOINT['crank'][0]; add('crank', lath([(-.012, .015), (.020, .015), (.024, .011)], 'iron', 12, M=along('x', cx, gy, .340), charts=2), rod([(cx + .010, gy + .012, .340), (cx + .013, gy - .045, .340), (cx + .014, gy - .098, .340)], .0095), lath([(0, .012), (.008, .0125), (.012, .019), (.045, .0235), (.074, .018), (.080, .010)], 'joint', 16, M=along('x', cx + .012, gy - .094, .340), charts=2), w=1.3)
    tube_ = [(.500, .0185), (1.090, .0185), (1.096, .0225), (1.146, .0225), (1.154, .0190), (1.154, .0120), (1.085, .0110)]; add('barrels', lath(tube_, 'barrel', 14, M=G() @ Matrix.Translation((.052, 0, 0)), uneven=.004, caps=(False, True)), w=1.15, copies=[Matrix.Identity(4), *[T(gx, gy, 0) @ Matrix.Rotation(k * PI / 3, 4, 'Y') @ T(-gx, -gy, 0) for k in range(1, 6)]])
    disc = lambda f, w, r: lath([(f, .020), (f, r - .004), (f + .004, r), (f + w - .004, r), (f + w, r - .004), (f + w, .020)], 'brass', 36, M=G(), caps=(False, False)); add('barrels', disc(.600, .026, .081), disc(1.010, .028, .083), w=1.1); add('barrels', lath([(.490, .024), (1.040, .024), (1.052, .020), (1.075, .012), (1.084, .004)], 'iron', 14, M=G(), charts=2), w=.9)
    return st

# ---------- pictures ----------
def bake_two(st, surfaces, other, size, far=.35, near=.040, edge=.007, samples=(48, 24, 24)):
    """As bake_set in intro_bake.py, with one colour picture more for the parts that differ between the teams."""
    st.layout(size); every = st.spread()
    if 'shape' in sys.argv: return every
    src = [q['o'] for q in st.items]; c = []; fast = 'draft' in sys.argv
    for it in st.items: # what the arms carry stands aside while the shadows in the corners are made: they move, and would leave a dark spot on the coat
        o = it['o']; q = o.copy(); q.data = o.data.copy(); bpy.context.collection.objects.link(q); c.append(q)
        if str(np.ravel(it['part'])[0])[:4] in ('fore', 'hand', 'gun', 'barr', 'cran'): q.data.transform(Matrix.Translation((3, 0, 0)))
    B_ = join(c); [setattr(o, 'hide_render', True) for o in src]; out = os.path.join(TMP, st.name); ms = min(size, 2048); mask = image(st.name + '-mask', ms, True, (1, 1, 0, 1)); mm = mask_material(far, near, edge); keep = list(B_.data.materials)
    for i in range(len(keep)): B_.data.materials[i] = mm
    steady(B_, mask, 'EMIT', 8 if fast else samples[0]); cover = coverage(B_, size); mcover = cover if ms == size else coverage(B_, ms)
    write(mask, spread_colour(soften(read(mask), 1), mcover)); D = {}
    for i, m in enumerate(keep):
        n = m.name.split('.')[0]
        if n not in D: D[n] = IS.build(n, surfaces[n], mask)
        B_.data.materials[i] = D[n]['m']
    names = [m.name.split('.')[0] for m in keep]
    def through(img, kind, n): steady(B_, img, kind, n); a = spread_colour(read(img), cover); write(img, a); save_image(img, f'{out}-{img.name.split("-")[-1]}.png')
    e = 4 if fast else samples[1]
    for d in D.values(): emit(d['m'], photo.node(d['m'], 'CombineColor', {0: d['ao'], 1: d['rough'], 2: d['metal']}).outputs[0])
    through(image(st.name + '-orm', size), 'EMIT', e)
    for d in D.values(): nt = d['m'].node_tree; b = photo.node(d['m'], 'BsdfDiffuse', {'Normal': d['normal']}); nt.links.new(b.outputs[0], nt.nodes['Material Output'].inputs[0])
    through(image(st.name + '-normal', size, True, (.5, .5, 1, 1)), 'NORMAL', 4 if fast else samples[2])
    for d in D.values(): emit(d['m'], d['color'])
    through(image(st.name + '-red', size, False), 'EMIT', e)
    for n, fn in other.items():
        d = IS.build(n, fn, mask); emit(d['m'], d['color'])
        for i, k in enumerate(names):
            if k == n: B_.data.materials[i] = d['m']
    through(image(st.name + '-blue', size, False), 'EMIT', e); bpy.data.objects.remove(B_); return every

st = figure()
if 'list' in sys.argv:
    L = [(sum(p.area for p in q['o'].data.polygons) * q['w'] ** 2, tris(q['o']) * (2 if q['mirror'] else 1) * max(1, len(q['copies']) + 1), str(q['part']), q['o'].data.materials[0].name) for q in st.items]
    for t, k in (('area', 0), ('triangles', 1)): log(t, ' | '.join(f'{x[2]} {x[3]} {x[0]:.3f} {x[1]}' for x in sorted(L, key=lambda x: -x[k])[:46]))
log(st.name, sum(tris(q['o']) for q in st.items), 'triangles of its own'); every = bake_two(st, SURF, OTHER, SIZE)
root = empty('parts'); objs = assemble_parts({'nutcracker': every}, root); before = sum(tris(o) for o in objs); keep_ = {'head': .92, 'hips': .9, 'jaw': 1.}; rest = sum(tris(o) for o in objs if o.name not in keep_); room = float(A.get('fine', 39500)) - sum(tris(o) * keep_[o.name] for o in objs if o.name in keep_)
for o in objs:
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, keep_.get(o.name, room / rest)); m.use_collapse_triangulate = True; apply(o)
total = sum(tris(o) for o in objs); log('all together', before, 'triangles, of which', total, 'are kept')
want = float(A.get('lite', 7900)); lite = []
for o in objs: n = tris(o); lite += lighter([o], min(1, want / total * (.62 if n > 4000 else 1.0 if n > 900 else 1.5)))
k = want / sum(tris(o) for o in lite); log('light version before the last cut', sum(tris(o) for o in lite))
for a, b in zip(objs, lite):
    if k < 1: m = b.modifiers.new('d', 'DECIMATE'); m.ratio = k; m.use_collapse_triangulate = True; apply(b)
    b.name = b.data.name = a.name.split('.')[0] + 'lite'; b.parent = root
log('light version', sum(tris(o) for o in lite), 'triangles'); export_glb(os.path.join(TMP, 'nutcracker.glb'), objs + lite)
