# Everything that has walked, crawled or dropped in the snow of the woods, as one picture: slope east-west (red), slope north-south (green), crumbled snow (blue).
#   node tools/world/woodplan.mjs && bash tools/turn.sh blender -b --factory-startup -P blender/wood_tracks.py      -> src/models/wood-tracks.jpg (needs ffmpeg)
import bpy, json, os, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); F = np.float32; W, H = 6144, 1536; X0, Z0, WM, DM = -46., -54.2, 92., 21.2; SX, SZ = W / WM, H / DM
plan = json.load(open(os.path.join(HERE, 'out', 'wood-plan.json'))); rng = np.random.default_rng(2412); h = np.zeros((H, W), F); worn = np.zeros((H, W), F)
path_z = lambda x: -47 + 1.7 * np.cos(x * .17); R = rng.uniform
T = np.random.default_rng(7).random((512, 512)).astype(F)
def vn(x, y): # soft noise in metres * frequency
    i, j = np.floor(x).astype(int), np.floor(y).astype(int); f, g = x - i, y - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); t = lambda a, b: T[b & 511, a & 511]; return ((t(i, j) * (1 - f) + t(i + 1, j) * f) * (1 - g) + (t(i, j + 1) * (1 - f) + t(i + 1, j + 1) * f) * g).astype(F)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def area(x, z, r):
    i0, i1, j0, j1 = max(0, int((x - r - X0) * SX)), min(W, int((x + r - X0) * SX) + 2), max(0, int((z - r - Z0) * SZ)), min(H, int((z + r - Z0) * SZ) + 2)
    if i1 <= i0 or j1 <= j0: return None
    px = X0 + (np.arange(i0, i1) + .5) / SX; pz = Z0 + (np.arange(j0, j1) + .5) / SZ; return np.s_[j0:j1, i0:i1], px[None, :], pz[:, None]
def boot(x, z, a, deep=.055, left=1):
    q = area(x, z, .36)
    if q is None: return
    s, px, pz = q; dx, dz = px - x, pz - z; ca, sa = np.cos(a), np.sin(a); k = R(.9, 1.1); u = -(dx * sa + dz * ca); v = (dx * ca - dz * sa) * left; sd = R(0, 90); rag = (vn(px * 30 + sd, pz * 30) - .5) * .05; e = np.maximum(abs(v - .006 * np.sin(u * 9)) - (.048 + .011 * np.sin(u * 14 - .6)), abs(u) - .145 * k) + rag
    inn = 1 - ss(e, -.05, .022); y = -deep * inn * (.72 + .5 * vn(px * 17 + sd, pz * 17)) + .0045 * ss(np.sin(u * 180 + abs(v) * 50), -.2, .5) * (inn > .8) * (abs(u + .028) > .02); rim = np.exp(-((e - .034) ** 2) / .0013) * np.maximum(0, 2.2 * vn(px * 23 + sd, pz * 23) - .55); y = y + rim * .016 - deep * .4 * np.exp(-((u - .20) ** 2) / .005 - v * v / .002)
    h[s] = np.where(inn > .3, np.minimum(h[s], 0) * .35 + y, h[s] + y); worn[s] = np.maximum(worn[s], np.minimum(1, inn * .5 + rim * .85))
def walk(pts, step=.74, deep=.055, wander=.06, gait=.10):
    left = 1; rest = R(0, step)
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        L = np.hypot(bx - ax, bz - az); a = np.arctan2(-(bx - ax), -(bz - az)); d = rest
        while d < L: t = d / L; boot(ax + (bx - ax) * t + np.cos(a) * left * gait + R(-wander, wander), az + (bz - az) * t - np.sin(a) * left * gait + R(-wander, wander), a - left * .10 + R(-.08, .08), deep * R(.7, 1.25), left); left = -left; d += step * R(.9, 1.1)
        rest = max(0, d - L)
def curve(pts, n=14): # a soft line through the points
    p = np.array([pts[0]] + list(pts) + [pts[-1]], float); out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False): out.append(tuple(.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t * t + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3)))
    return out + [tuple(p[-2])]
def dist(px, pz, line): # distance to a line, and how far along it
    best = np.full(np.broadcast_shapes(px.shape, pz.shape), 99., F)
    for (ax, az), (bx, bz) in zip(line, line[1:]): dx, dz = bx - ax, bz - az; t = np.clip(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz + 1e-9), 0, 1); best = np.minimum(best, np.hypot(px - ax - dx * t, pz - az - dz * t))
    return best
def tread(line, w, k=1.): # trodden flat by many feet
    for i in range(0, len(line) - 1, 6):
        seg = line[i:i + 7]; cx, cz = np.mean(seg, 0); r = max(np.hypot(p[0] - cx, p[1] - cz) for p in seg) + w * 1.6; q = area(cx, cz, r)
        if q is None: continue
        s, px, pz = q; d = dist(px, pz, line[max(0, i - 3):i + 10]) + (vn(px * 1.7, pz * 1.7) - .5) * .5 + (vn(px * 6, pz * 6) - .5) * .16; e = ss(d, w, w * .45) * k; new = e > tr[s]; y = h[s] * (1 - e * .5) - .035 * e + .022 * e * (vn(px * 11, pz * 11) - .5) + .012 * e * (vn(px * 31, pz * 31) - .5); h[s] = np.where(new, y, h[s]); worn[s] = np.maximum(worn[s], e * .85); tr[s] = np.maximum(tr[s], e)
def runners(line, gauge=.24): # a sledge has been drawn along here
    for i in range(0, len(line) - 1, 6):
        seg = line[i:i + 7]; cx, cz = np.mean(seg, 0); q = area(cx, cz, max(np.hypot(p[0] - cx, p[1] - cz) for p in seg) + .8)
        if q is None: continue
        s, px, pz = q; e = abs(dist(px, pz, line[max(0, i - 3):i + 10]) - gauge) + (vn(px * 12, pz * 12) - .5) * .02; inn = ss(e, .040, .012); fill = vn(px * 2.3, pz * 2.3); rim = np.exp(-((e - .055) ** 2) / .0005) * vn(px * 21, pz * 21); y = -.030 * inn * (.5 + .7 * fill) + .012 * rim; h[s] = np.where(np.abs(y) > np.abs(sl[s]), h[s] - sl[s] + y, h[s]); sl[s] = np.where(np.abs(y) > np.abs(sl[s]), y, sl[s]); worn[s] = np.maximum(worn[s], inn * .45 + rim * .5)
def hare(pts):
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        L = np.hypot(bx - ax, bz - az); ux, uz = (bx - ax) / L, (bz - az) / L; d = 0
        while d < L:
            for f, o, r in ((0, .02, .028), (.13, -.02, .028), (.30, .06, .043), (.31, -.06, .043)):
                x, z = ax + ux * (d + f) - uz * o, az + uz * (d + f) + ux * o; s, px, pz = area(x, z, r * 3) or (None, 0, 0)
                if s is None: continue
                u = ((px - x) * ux + (pz - z) * uz) / (r * 1.7); v = (-(px - x) * uz + (pz - z) * ux) / r; e = u * u + v * v; h[s] += -.032 * np.exp(-e * e) + .007 * np.exp(-((e - 1.6) ** 2) * 3)
            d += R(.75, 1.05)
def drops(x, z, s, n=60): # lumps of snow have fallen from the branches
    for _ in range(n):
        a, r = R(0, 6.28), s * (.4 + 1.8 * np.sqrt(rng.random())); px0, pz0 = x + np.cos(a) * r, z + np.sin(a) * r; q = .02 + .09 * rng.random() ** 3; d = q * R(.3, .7); k = area(px0, pz0, q * 2.4)
        if k is None: continue
        c, px, pz = k; e = np.hypot(px - px0, pz - pz0) / q + (vn(px * 34, pz * 34) - .5) * .5; h[c] += -d * np.exp(-(e ** 4)) + d * .3 * np.exp(-((e - 1.25) ** 2) * 9); worn[c] = np.maximum(worn[c], .6 * np.exp(-((e - 1) ** 2) * 2))
tr = np.zeros((H, W), F); sl = np.zeros((H, W), F)
for x, z, s in plan['trees']: drops(x, z, s * .8)
way = [(x, path_z(x) + .12 * np.sin(x * .9)) for x in np.arange(-46, 46.1, .7)]
hare(curve([(6.5, -40.6), (11, -38.6), (17, -39.4), (22, -37.6), (24.6, -36.4), (31, -40.8)])); hare(curve([(-7, -41.4), (-12.2, -37.2), (-18, -39), (-23, -42.2), (-30.8, -41)])); hare(curve([(-34, -36.6), (-38.6, -40.4), (-43, -44)])); hare(curve([(3, -53.6), (8.6, -52.6), (16.6, -50.4), (24, -52.4)]))
tread(way, .62); runners([(x, path_z(x) - .16 + .10 * np.sin(x * .5 + 1)) for x in np.arange(-46, 46.1, .6)])
for s in (-1, 1): tread(curve([(s * .4, -33), (s * 1.6, -36.4), (s * 2.3, -40.4), (s * 6.8, -41.6), (s * 10, -43.4), (s * 10.6, path_z(10.6))]), .46, .8); tread(curve([(s * 32, -33), (s * 31.4, -36), (s * 33, -38.8 - .0), (s * 38.3, -41.8), (s * 40, path_z(40))]), .36, .55)
for s in (-1, 1): # who has been here: from the gate, along the fence, through the passages, up on the ridge
    for pts, n in (([(s * 1, -33.2), (s * 2, -37), (s * 2.4, -40.2), (s * 7, -41.2), (s * 10, -43.6), (s * 11, path_z(11))], 3), ([(s * 1.4, -34.6), (s * 7.8, -38.2), (s * 11.8, -37.6), (s * 17.2, -38.4), (s * 22.4, -38), (s * 28.4, -37.4), (s * 32, -33.4)], 2), ([(s * 32, -33.2), (s * 31, -37), (s * 32.4, -41), (s * 38.5, -42.4), (s * 41, path_z(41))], 3), ([(s * 23.5, path_z(23.5)), (s * 23.4, -43.4), (s * 21.6, -39.4), (s * 23, -36), (s * 31.6, -34.6)], 2), ([(s * 44.6, -42), (s * 38.6, -36), (s * 33, -35.4)], 2), ([(s * 1.7, -39.8), (s * 2.2, -42.6), (s * 5.6, -43.2), (s * 8, -42.4)], 2), ([(s * 7.5, path_z(7.5)), (s * 8, -50.4), (s * 11.6, -52.4), (s * 21, -50.6), (s * 25, path_z(25))], 1)):
        for k in range(n): o = R(-.3, .3); walk(curve([(x + o, z + R(-.25, .25)) for x, z in (pts if k % 2 else pts[::-1])]))
for k in range(5): o = R(-.5, .5); walk([(x, z + o) for x, z in (way if k % 2 else way[::-1])], deep=.045)
# nothing walks through a stone
X = X0 + (np.arange(W) + .5) / SX; Z = Z0 + (np.arange(H) + .5) / SZ; keep = np.ones((H, W), F)
for x, z, a, b, yaw in plan['boxes']:
    q = area(x, z, np.hypot(a, b) + .6); s, px, pz = q; dx, dz = px - x, pz - z; u = dx * np.cos(yaw) - dz * np.sin(yaw); v = dx * np.sin(yaw) + dz * np.cos(yaw); keep[s] = np.minimum(keep[s], ss(np.maximum(abs(u) - a, abs(v) - b), .02, .28))
h *= keep; worn *= keep; gx = -(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * SX * .5; gz = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * SZ * .5; l = 1 / np.sqrt(1 + gx * gx + gz * gz)
out = np.ones((H, W, 4), F); out[..., 0] = gx * l * .5 + .5; out[..., 1] = gz * l * .5 + .5; out[..., 2] = worn; i = bpy.data.images.new('o', W, H, alpha=False); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.clip(out[::-1], 0, 1).ravel()); p = os.path.join(HERE, 'out', 'wood-tracks.png'); i.filepath_raw = p; i.file_format = 'PNG'; i.save()
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', p, '-pix_fmt', 'yuvj444p', '-q:v', '5', os.path.join(HERE, '..', 'src', 'models', 'wood-tracks.jpg')], check=True)
print('[tracks]', os.path.getsize(os.path.join(HERE, '..', 'src', 'models', 'wood-tracks.jpg')) // 1024, 'kB, deepest', h.min(), 'worn', worn.mean())
