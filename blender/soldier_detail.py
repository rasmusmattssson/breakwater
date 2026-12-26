# Close-up fabric for the soldiers: eight square tiles above one another in one picture, laid many times over the clothes in the game.
#   blender -b --factory-startup -P blender/soldier_detail.py -- [size=768]        writes blender/out/soldier-detail.png
# red, green: relief (normal), blue: light and dark (half = average). Order and size in metres: TILES, the same as in src/soldiers/textures.js.
# Wool, velvet, leather and paint come from the photographs in blender/photo; knitting, canvas, webbing and fur are drawn thread by thread.
# In the fur tile red is how tall a hair stands, green its own shade, blue the shade of the lock it belongs to.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
import photo
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OPT = dict(a.split('=') for a in ARGS if '=' in a); N = int(OPT.get('size', 768)); OUT = os.path.join(os.path.dirname(photo.HERE), 'out')
TILES = [('wool', .46), ('canvas', .064), ('knit', .0736), ('leather', .30), ('paint', .50), ('web', .048), ('velvet', .28), ('fur', .056)]
Y, X = np.mgrid[0:N, 0:N] / N + .5 / N; TAU = 2 * math.pi; R = np.random.default_rng(3)

def load(name, kind):
    i = bpy.data.images.load(os.path.join(photo.HERE, name, kind + '.jpg')); i.colorspace_settings.name = 'Non-Color'; i.scale(N, N); a = np.zeros(N * N * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(N, N, 4)[..., :3]
def blur(a, s):
    """Soft average that wraps round."""
    f = np.fft.fft2(a); u = np.fft.fftfreq(N) * N; g = np.exp(-2 * (math.pi * s) ** 2 * (u[:, None] ** 2 + u[None] ** 2)); return np.real(np.fft.ifft2(f * g))
def fuzz(s, seed=1, stretch=1):
    """Tiling noise, about -1..1. s: size of the spots as a share of the tile."""
    f = np.fft.fft2(np.random.default_rng(seed).normal(0, 1, (N, N))); u = np.fft.fftfreq(N) * N; g = np.exp(-2 * (math.pi * s) ** 2 * ((u[:, None] / stretch) ** 2 + u[None] ** 2)); a = np.real(np.fft.ifft2(f * g)); return a / (a.std() * 2.2)
def tile(h, shade, depth):
    """h: height, depth: how steep (height of 1 as a share of the tile)."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N / 2 * depth; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * N / 2 * depth; l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([.5 - dx / l * .5, .5 - dy / l * .5, np.clip(shade / shade.mean() * .5, 0, 1)], -1)
def from_photo(name, keep=.8, steep=1.0, flat=.12):
    c = load(name, 'color') @ np.array((.3, .59, .11)); c = c ** 2.2; c = c / np.maximum(blur(c, flat), 1e-4); n = load(name, 'normal')[..., :2] * 2 - 1; n = n - n.mean((0, 1)); return np.stack([np.clip(.5 + n[..., 0] * .5 * steep, 0, 1), np.clip(.5 + n[..., 1] * .5 * steep, 0, 1), np.clip(.5 * (1 + (c / c.mean() - 1) * keep), 0, 1)], -1)
def canvas(k=56):
    """Plain weave: threads over and under each other, none of them quite even."""
    wob = .10 * fuzz(.03, 5); u, v = X * k + wob + .10 * fuzz(.10, 6, .2), Y * k + wob + .10 * fuzz(.10, 7); i, j = np.floor(u), np.floor(v); thick = lambda a, s: np.random.default_rng(s).uniform(.72, 1.08, k)[a.astype(int) % k]; p = lambda q, t: np.sqrt(np.clip(1 - ((q % 1 - .5) * 2 / t) ** 2, 0, 1))
    over = (i + j) % 2; bow = lambda q: .5 + .5 * np.sin(math.pi * (q % 1)); warp, weft = p(u, thick(i, 11)) * (.45 + .55 * over * bow(v)), p(v, thick(j, 12)) * (.45 + .55 * (1 - over) * bow(u)); h = np.maximum(warp, weft); tone = np.where(warp > weft, np.random.default_rng(13).uniform(.88, 1.10, k)[i.astype(int) % k], np.random.default_rng(14).uniform(.88, 1.10, k)[j.astype(int) % k])
    return tile(h + .10 * fuzz(.004, 8), (.42 + .62 * h) * tone * (1 + .10 * fuzz(.003, 9) + .06 * fuzz(.05, 10)), .0065)
def knit(cols=8, rows=10):
    """Stocking stitch: each stitch is two leaning loops of yarn, each yarn twisted from fibres."""
    u, v = X * cols + .035 * fuzz(.05, 21), Y * rows + .06 * fuzz(.05, 22); h = np.zeros((N, N)); tone = np.zeros((N, N)); cid = np.floor(u).astype(int) % cols
    for s in (-1, 1):
        for up in (-1, 0, 1):
            c = (u % 1) - .5 - s * .235; lean = v + s * c * 1.55 + abs(.235) * .3; j = np.floor(lean) + up; q = lean - j - .5; along = c * .92 + q * s * .30; across = q * .80 - s * c * .28 * 0; w = .56 * np.sqrt(np.clip(1 - (c / .315) ** 2, 0, 1)); H = np.sqrt(np.clip(1 - (across / np.maximum(w, 1e-3)) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (c / .315) ** 2, 0, 1)) ** .6; H = H * (1 - .16 * up)
            ply = .5 + .5 * np.sin(TAU * (q * 1.5 + s * c * 3.2)); fib = fuzz(.0022, 23 + (s > 0), 3); H2 = H * (.90 + .10 * ply) + .035 * fib * (H > 0); pick = H2 > h; tint = np.random.default_rng(24).uniform(.90, 1.08, (rows + 4, cols * 2))[(j.astype(int) % rows), cid * 2 + (s > 0)]; h = np.where(pick, H2, h); tone = np.where(pick, tint * (.80 + .24 * ply), tone)
    halo = np.clip(fuzz(.0035, 26) - .62, 0, 1); h = h + .20 * halo; return tile(blur(h, .0012), (.20 + .85 * h ** .8) * np.maximum(tone, .8) * (1 + .13 * fuzz(.0022, 27)) + .35 * halo, .050)
def web(k=24):
    """Woven strap: narrow ribs, each a row of slanting threads."""
    u, v = X * k, Y * k * 1.5; r = u % 1 - .5; ri = np.sqrt(np.clip(1 - (r / .48) ** 2, 0, 1)); s = np.where(np.floor(u) % 2 > 0, 1, -1); t = (v + s * r * .9) % 1 - .5; th = np.sqrt(np.clip(1 - (t / .50) ** 2, 0, 1)); h = ri * (.55 + .45 * th); return tile(h + .05 * fuzz(.004, 31), (.40 + .65 * h) * (1 + .10 * fuzz(.004, 32) + .07 * fuzz(.06, 33)), .012)
def fur(k=62):
    """Hairs as dots seen from above: locks of about 5 mm share a height, the middle of a lock stands tallest."""
    m = 11; P = (np.stack(np.meshgrid(np.arange(m), np.arange(m)), -1).reshape(-1, 2) + R.uniform(.1, .9, (m * m, 2))) / m; tall = R.uniform(.45, 1, m * m); sh = R.uniform(.30, .70, m * m); wx, wy = X + .014 * fuzz(.04, 41), Y + .014 * fuzz(.04, 42); best = np.full((N, N), 9.); lock = np.zeros((N, N), int)
    for i, p in enumerate(P): dx, dy = np.abs(wx - p[0]) % 1, np.abs(wy - p[1]) % 1; d = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy)); t = d < best; best[t] = d[t]; lock[t] = i
    L = tall[lock] * np.clip(1.10 - best * m * .95, .10, 1); q = np.stack([X * k, Y * k], -1); c = np.floor(q).astype(int); H = np.zeros((N, N)); S = np.full((N, N), .3); J = R.uniform(.15, .85, (k, k, 2)); T = R.uniform(.55, 1.0, (k, k)); C = R.uniform(.25, .80, (k, k))
    for a in (-1, 0, 1):
        for b in (-1, 0, 1): i, j = (c[..., 0] + a), (c[..., 1] + b); o = J[j % k, i % k]; d = np.hypot(q[..., 0] - i - o[..., 0], q[..., 1] - j - o[..., 1]); v = T[j % k, i % k] * np.clip(1.25 - d * 1.35, 0, 1); t = v > H; H = np.where(t, v, H); S = np.where(t, C[j % k, i % k], S)
    return np.stack([np.clip(H * (.35 + .75 * L), 0, 1), S, np.clip(sh[lock] * (1.15 - .9 * best * m), 0, 1)], -1)

make = {'wool': lambda: from_photo('poly_wool_herringbone', 1.5, 1.6), 'canvas': canvas, 'knit': knit, 'leather': lambda: from_photo('brown_leather', .9, 1.5), 'paint': lambda: from_photo('green_metal_rust', .7, 1.2), 'web': web, 'velvet': lambda: from_photo('velour_velvet', 1.3, 1.4), 'fur': fur}
A = np.ones((N * len(TILES), N, 4), np.float32)
for i, (n, _) in enumerate(TILES): A[i * N:(i + 1) * N, :, :3] = make[n](); print('[tile]', n, 'light %.2f spread %.2f' % (A[i * N:(i + 1) * N, :, 2].mean(), A[i * N:(i + 1) * N, :, 2].std()))
img = bpy.data.images.new('detail', N, N * len(TILES), alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'; img.pixels.foreach_set(A[::-1].ravel()); img.filepath_raw = os.path.join(OUT, 'soldier-detail.png'); img.file_format = 'PNG'; img.save(); print('[tile] saved')
