# The needles of all firs, garlands and wreaths: real twigs, needle by needle, photographed from above into one sheet.
#   bash tools/turn.sh bash blender/xmas_fir_twigs.sh            writes src/models/fir-{color.webp,mask.jpg,normal.jpg}
# The sheet has one fixed size: 0.45 mm per pixel at 2048 (92 cm across). src/world/firs.js and xmas_fir.py know the places (CELLS).
import bpy, math, os, sys
import numpy as np
A = dict(a.split('=') for a in sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else {}
SIZE = int(A.get('size', 2048)); OUT = A['out']; os.makedirs(OUT, exist_ok=True)
PX = 921.6 / 2048                                            # millimetres per pixel of the 2048 sheet
CELLS = {                                                     # x, y (from the top), width, height in pixels of the 2048 sheet; the foot of a twig is on the left
  'spray0': (0, 0, 1024, 480), 'spray1': (1024, 0, 1024, 480), 'spray2': (0, 480, 1024, 480), 'spray3': (1024, 480, 1024, 480),
  'sparse': (0, 960, 1024, 440), 'bare': (1024, 960, 1024, 440),
  'tip0': (0, 1400, 512, 200), 'tip1': (512, 1400, 512, 200), 'tip2': (1024, 1400, 512, 200), 'tip3': (1536, 1400, 512, 200),
  'garland': (0, 1600, 2048, 448) }
R = np.random.default_rng(1224)
rnd = lambda a, b, n=None: R.uniform(a, b, n)
lin = lambda *c: np.array([(v / 255 / 12.92 if v <= 10 else ((v / 255 + .055) / 1.055) ** 2.4) for v in c])
DARK, MID, LIGHT, PALE, DRY, WOOD, WOOD2 = lin(24, 47, 29), lin(47, 80, 42), lin(98, 128, 62), lin(112, 138, 120), lin(128, 88, 46), lin(118, 84, 56), lin(86, 74, 64)

needles, wood = [], []                                        # (base, dir, up, length, width, bend, colour foot, colour tip, thin) and tubes
def norm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def tube(P, r0, r1, col, seg=8, rough=.12):
    wood.append((P, np.linspace(r0, r1, len(P)) * (1 + rough * rnd(-1, 1, len(P))), col, seg))

def path(p, ang, length, curl=0., lift=0., step=5., wob=.03):
    """Points of a twig in the sheet plane. curl: turn in radians from foot to tip. lift: height gained at the tip (mm)."""
    n = max(3, int(length / step)); a = ang + curl * np.linspace(0, 1, n) + np.cumsum(rnd(-wob, wob, n)); d = np.stack([np.cos(a), np.sin(a)], 1) * length / n
    q = np.zeros((n + 1, 3)); q[1:, :2] = np.cumsum(d, 0); q[:, 2] = lift * np.linspace(0, 1, n + 1) ** 1.4; return q + np.asarray(p, float)

def clothe(P, nl=21., per=1.55, young=.35, tone=0., gone=None, dry=.012, r=1.1, w=1.75):
    """Needles all round a twig. per: needles per mm. gone(t) -> share that has fallen off."""
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); L = s[-1]; n = int(L * per); 
    if n < 4: return
    t = (np.arange(n) + rnd(0, 1, n)) / n; at = np.stack([np.interp(t * L, s, P[:, k]) for k in range(3)], 1); T = norm(np.stack([np.interp(np.clip(t * L + 2, 0, L), s, P[:, k]) - np.interp(np.clip(t * L - 2, 0, L), s, P[:, k]) for k in range(3)], 1))
    U = norm(np.array([0, 0, 1.]) - T * T[:, 2:3]); S = np.cross(T, U); f = np.arange(n) * 2.39996 + rnd(-.35, .35, n)
    c = np.cos(f); rad = norm(np.where(c < -.2, .45 * c + .25, c)[:, None] * U + np.sin(f)[:, None] * S)              # needles from below bend out to the sides
    a = np.interp(t, [0, .75, 1], [1.02, .82, .30]) * rnd(.82, 1.16, n); d = norm(T * np.cos(a)[:, None] + rad * np.sin(a)[:, None] + rnd(-.09, .09, (n, 3)))
    up = norm(rad * np.cos(a)[:, None] - T * np.sin(a)[:, None] + rnd(-.45, .45, (n, 3))); up = norm(up - d * np.sum(up * d, 1, keepdims=True))
    ln = nl * rnd(.74, 1.10, n) * np.interp(t, [0, .08, .85, 1], [.72, 1, .92, .62]); k = np.clip(rnd(-.25, 1, n) * .75 + tone, 0, 1)
    col = DARK + (MID - DARK) * k[:, None]; y = np.clip((t - (1 - young)) / max(young, .01), 0, 1) ** .8 * rnd(.45, 1, n); col = col + (LIGHT - col) * (y * .72)[:, None]
    q = R.random(n); under = up[:, 2] < -.1; col = np.where((under & (q < .5))[:, None], col * .4 + PALE * .6, col); col = np.where((q > 1 - dry)[:, None], DRY * rnd(.6, 1.2, (n, 1)), col)
    foot = col * .82 + LIGHT * .10; tip = np.where((R.random(n) < .16)[:, None], col * .55 + DRY * .45, col * 1.08)
    keep = np.ones(n, bool) if gone is None else R.random(n) > gone(t)
    needles.append([v[keep] for v in (at + rad * r, d, up, ln, np.full(n, w) * rnd(.82, 1.14, n), rnd(-.05, .16, n), foot, tip, np.clip(.25 + .75 * y, 0, 1), np.clip(t, 0, 1))])

def shoot(p, ang, length, z=0, order=1, **k):
    """A side twig with its own small twigs."""
    s = np.sign(ang) or 1; P = path(p, ang, length, -s * rnd(.12, .42), rnd(-9, 12)); tube(P, .75 + length / 130, .55, WOOD * rnd(.8, 1.15)); clothe(P, r=1.0 + length / 200, **k)
    if order and length > 52:
        m = int(length / rnd(20, 27))
        for i in range(1, m):
            t = i / m + rnd(-.04, .04); j = int(t * (len(P) - 1)); dirn = math.atan2(*(P[min(j + 1, len(P) - 1)] - P[max(j - 1, 0)])[1::-1])
            for q in (-1, 1):
                if R.random() < .74: shoot(P[j] + [0, 0, rnd(-2, 2)], dirn + q * rnd(.62, 1.0), length * (1 - t) * rnd(.38, .62) + rnd(12, 20), order=0, **{**k, 'young': .5})

def frond(L=446., half=99., seed_gap=(17, 25), full=(.62, 1., .12), miss=.05, **k):
    """A flat fan of twigs, foot at the origin, growing to the right."""
    P = path((-6, rnd(-3, 3), 0), rnd(-.04, .04), L - 14, rnd(-.10, .10), rnd(-4, 10), wob=.022); tube(P, 3.1, .8, WOOD2 * .5 + WOOD * .5, 10); clothe(P, r=2.2, **k)
    s = 6.
    while s < L * .965:
        t = s / L; e = np.interp(t, [0, .24, 1], full); j = int(t * (len(P) - 1)); dirn = math.atan2(*(P[min(j + 1, len(P) - 1)] - P[max(j - 1, 0)])[1::-1])
        for q in (-1, 1):
            if R.random() < miss: continue
            a = rnd(.86, 1.12) - t * .22; shoot(P[j] + [rnd(-4, 4), 0, rnd(-5, 5)], dirn + q * a, max(24, half * e / math.sin(a) * rnd(.70, 1.04) - 14), order=1, **k)
        s += rnd(*seed_gap)

def place(cell, make):
    """Builds at the origin, then moves everything into its cell and drops what sticks out."""
    a, b = len(needles), len(wood); make(); x, y, w, h = CELLS[cell]; o = np.array([x * PX, (2048 - y - h / 2) * PX, 0]); wrap = cell == 'garland'; m = 5 * PX
    for g in needles[a:]:
        tip = g[0] + g[1] * g[3][:, None]; ok = (np.abs(tip[:, 1]) < h / 2 * PX - m) & (np.abs(g[0][:, 1]) < h / 2 * PX - m)
        if not wrap: ok &= (tip[:, 0] < w * PX - m) & (tip[:, 0] > m * .4) & (g[0][:, 0] > -3)
        for i in range(len(g)): g[i] = g[i][ok]
        g[0] = g[0] + o
    wood[b:] = [(P + o, r, c, sg) for P, r, c, sg in wood[b:] if np.abs(P[:, 1]).max() < h / 2 * PX - m * .5 and (wrap or P[:, 0].max() < w * PX - m * .5)]

place('spray0', lambda: frond())
place('spray1', lambda: frond(full=(.75, .92, .10), miss=.12, tone=.12))
place('spray2', lambda: frond(full=(.48, 1., .16), seed_gap=(18, 28), tone=-.08, young=.25))
place('spray3', lambda: frond(full=(.70, 1., .10), miss=.16, seed_gap=(19, 30), tone=.05, young=.5))
place('sparse', lambda: frond(half=88, full=(.6, .95, .2), miss=.30, seed_gap=(24, 40), gone=lambda t: .30 + .55 * (np.sin(t * 9 + 1.) > .1), dry=.10, tone=-.05))
def bare():                                                   # a dead branch end: broken, grey, a few dry needles left
    P = path((-6, 0, 0), .03, 400, .16, 6, wob=.06); tube(P, 4.2, 1.5, WOOD2, 10, .2); s = 14.
    while s < 380:
        j = int(s / 400 * (len(P) - 1))
        for q in (-1, 1):
            if R.random() < .72:
                l = rnd(18, 120) * (1.1 - s / 520); p2 = path(P[j], q * rnd(.7, 1.25), l, -q * rnd(-.2, .7), rnd(-12, 14), wob=.09); tube(p2, 1.0 + l / 70, .5, WOOD2 * rnd(.75, 1.2), 7, .2)
                if l > 45 and R.random() < .7: j2 = int(len(p2) * rnd(.35, .7)); p3 = path(p2[j2], q * rnd(.1, 1.5), l * rnd(.3, .55), 0, rnd(-6, 6), wob=.1); tube(p3, .9, .4, WOOD2 * rnd(.8, 1.2), 6)
                if R.random() < .5: clothe(p2, per=.5, dry=.6, gone=lambda t: .55 + .4 * (t < .6), young=.1)
        s += rnd(15, 34)
place('bare', bare)
for i in range(4):
    def tip(i=i):
        P = path((-5, 0, 0), 0, 212, rnd(-.12, .12), 6); tube(P, 1.7, .6, WOOD); clothe(P, nl=23, per=1.75, r=1.5, young=(.3, .5, .4, .25)[i], tone=(0, .1, -.1, .05)[i])
        for k in range((2, 3, 1, 4)[i]):
            t = .10 + .22 * k + rnd(0, .08); j = int(t * (len(P) - 1)); q = 1 if (k + i) % 2 else -1; shoot(P[j], q * rnd(.6, .85), rnd(46, 74) * (1.1 - t), order=0, young=.5)
    place(f'tip{i}', tip)
def garland():
    W = 2048 * PX; tube(np.stack([np.linspace(-20, W + 20, 60), np.sin(np.linspace(0, 6.283, 60)) * 0, np.zeros(60)], 1), 3, 3, WOOD2 * .6)
    for i in range(150):                                      # twigs leave the middle both ways; those over the edge come in again on the other side
        x, q, back = rnd(0, W), 1 if i % 2 else -1, R.random() < .5; a = q * rnd(.12, 1.05); a = math.pi - a if back else a; l = rnd(72, 132); a0 = len(needles), len(wood)
        shoot((x, rnd(-6, 6), rnd(-22, 34)), a, l, order=0, nl=22, young=rnd(.2, .5), tone=rnd(-.15, .15))
        for o in (-W, W):
            if x + o > -160 and x + o < W + 160:
                for g in needles[a0[0]:a0[0] + 1]: c = [v.copy() for v in g]; c[0] = c[0] + [o, 0, 0]; needles.append(c)
                for P, r, c, sg in wood[a0[1]:a0[1] + 1]: wood.append((P + [o, 0, 0], r, c, sg))
place('garland', garland)

# ---------- one mesh ----------
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
B, D, Up, Ln, Wd, Be, C0, C1, Th, Tt = (np.concatenate([g[i] for g in needles]) for i in range(10)); n = len(B); Sd = np.cross(D, Up); print('needles', n, 'twigs', len(wood), flush=True)
S, W = np.array([0, .10, .42, .80, 1.]), np.array([.40, .85, 1., .74, .10]) / 2; V, C, F, X = [], [], [], []
for i in range(5):
    mid = B + D * (Ln * S[i])[:, None] + Up * (Be * Ln * S[i] ** 2)[:, None]
    for k in (-1, 0, 1): V.append(mid + Sd * (k * W[i] * Wd)[:, None] + Up * ((k == 0) * .30 * Wd * W[i] * 2)[:, None]); C.append(C0 + (C1 - C0) * S[i]); X.append(np.stack([Th * (.4 + .6 * S[i]), np.full(n, S[i]), Tt], 1))
V, C, X = (np.stack(q, 1).reshape(-1, 3) for q in (V, C, X)); quad = np.array([(r * 3 + k, r * 3 + k + 1, r * 3 + k + 4, r * 3 + k + 3) for r in range(4) for k in (0, 1)]); F = (np.arange(n)[:, None, None] * 15 + quad).reshape(-1, 4); base = len(V)
v2, c2, x2, f2 = [], [], [], []
for P, r, col, sg in wood:
    T = norm(np.gradient(P, axis=0)); U = norm(np.array([0, 0, 1.]) - T * T[:, 2:3]); Q = np.cross(T, U); m = len(P)
    for i in range(sg): a = i / sg * 2 * math.pi; v2.append(P + (U * math.cos(a) + Q * math.sin(a)) * r[:, None])
    v2[-sg:] = [np.stack(v2[-sg:], 1).reshape(-1, 3)]; c2.append(np.repeat(col[None] * rnd(.75, 1.2, (m, 1)), sg, 0)); x2.append(np.tile([0., .3, .5], (m * sg, 1)))
    i, j = np.meshgrid(np.arange(m - 1), np.arange(sg), indexing='ij'); f2.append(np.stack([i * sg + j, i * sg + (j + 1) % sg, (i + 1) * sg + (j + 1) % sg, (i + 1) * sg + j], -1).reshape(-1, 4) + base); base += m * sg
V, C, X, F = np.concatenate([V] + v2), np.concatenate([C] + c2), np.concatenate([X] + x2), np.concatenate([F] + f2)
me = bpy.data.meshes.new('twigs'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32)); me.update(calc_edges=True)
for name, d in (('col', C), ('dat', X)): at = me.attributes.new(name, 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', d.astype(np.float32).ravel())
me.polygons.foreach_set('use_smooth', np.zeros(len(F), bool)); o = bpy.data.objects.new('twigs', me); sc.collection.objects.link(o)

# ---------- pictures ----------
sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in pr.devices]; sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 0; sc.render.film_transparent = True; sc.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; sc.cycles.filter_width = 1.1
sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.color_mode = 'RGBA'
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 921.6; cam.location = (460.8, 460.8, 500); cam.data.clip_end = 2000
m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; me.materials.append(m)
def picture(name, build, samples):
    nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(em.outputs[0], out.inputs[0]); nt.links.new(build(), em.inputs[0]); sc.cycles.samples = samples; f = os.path.join(OUT, name + '.exr'); sc.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.remove(f); print('picture', name, flush=True); return a.reshape(SIZE, SIZE, 4)
def nd(kind, inp={}, **p):
    x = nt.nodes.new('ShaderNode' + kind)
    for k, v in p.items(): setattr(x, k, v)
    for k, v in inp.items():
        if isinstance(v, bpy.types.NodeSocket): nt.links.new(v, x.inputs[k])
        else: x.inputs[k].default_value = v
    return x
attr = lambda n: nd('Attribute', attribute_name=n).outputs['Vector']
def normal(): return nd('VectorMath', {0: nd('VectorMath', {0: nd('NewGeometry').outputs['Normal'], 'Scale': .5}, operation='SCALE').outputs[0], 1: (.5, .5, .5)}, operation='ADD').outputs[0]
def shade():                                                  # r: how open the place is, g: free height over the twig, b: clumps where snow settles first
    ao = nd('AmbientOcclusion', {'Distance': 26.}, samples=16).outputs['AO']; pos = nd('NewGeometry').outputs['Position']; z = nd('SeparateXYZ', {0: pos}).outputs[2]
    h = nd('MapRange', {'Value': z, 'From Min': -14., 'From Max': 22.}).outputs[0]; nz = nd('TexNoise', {'Vector': pos, 'Scale': .034, 'Detail': 4., 'Roughness': .62}).outputs[0]; return nd('CombineXYZ', {0: ao, 1: h, 2: nz}).outputs[0]
col, dat, nor, sha = picture('col', lambda: attr('col'), 96), picture('dat', lambda: attr('dat'), 48), picture('nor', normal, 96), picture('sha', shade, 64)

def solid(a):
    """Colour under the gaps between needles is taken from the needles round it, so edges never turn black."""
    al = a[..., 3:4]; lev = [(a[..., :3] * 1., al * 1.)]
    while lev[-1][0].shape[0] > 1: c, w = lev[-1]; h = c.shape[0] // 2; lev.append((c.reshape(h, 2, h, 2, 3).mean((1, 3)), w.reshape(h, 2, h, 2, 1).mean((1, 3))))
    out = lev[-1][0] / np.maximum(lev[-1][1], 1e-6)
    for c, w in lev[-2::-1]: up = out.repeat(2, 0).repeat(2, 1); k = np.clip(w * 2.2, 0, 1); out = (c / np.maximum(w, 1e-6)) * k + up * (1 - k)
    return out
alpha = np.clip(col[..., 3], 0, 1); c, d, n3, s = solid(col), solid(dat), solid(nor), solid(sha)
n3 = n3 * 2 - 1; n3 /= np.maximum(np.linalg.norm(n3, axis=-1, keepdims=True), 1e-6)
ao = np.clip(s[..., 0], 0, 1) * (.55 + .45 * np.clip(s[..., 1], 0, 1)); c = c * (.45 + .55 * ao[..., None])
nz = (s[..., 2] - np.percentile(s[..., 2], 3)) / np.ptp(np.percentile(s[..., 2], [3, 97])); settle = np.clip(.52 * nz + .26 * (1 - d[..., 1]) + .16 * np.clip(s[..., 1], 0, 1) + .12 * n3[..., 2], 0, 1)
def save(name, a, srgb=False):
    a = np.clip(a, 0, 1); a = np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055) if srgb else a; im = bpy.data.images.new(name, SIZE, SIZE, alpha=False); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([a, np.ones((SIZE, SIZE, 1))], -1).astype(np.float32).ravel()); im.filepath_raw = os.path.join(OUT, name + '.png'); im.file_format = 'PNG'; im.save()
save('color', c, True); save('mask', np.stack([ao, alpha, np.clip(d[..., 0], 0, 1)], -1)); save('normal', np.stack([n3[..., 0] * .5 + .5, n3[..., 1] * .5 + .5, settle], -1))
save('look', np.where(alpha[..., None] > .4, c * 1.6, .55), True); print('done, cover', round(float((alpha > .5).mean()), 3), flush=True)
