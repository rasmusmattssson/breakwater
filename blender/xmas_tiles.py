# Bark and snow that repeat, for firs, snow lumps and anything else the world covers with them. Made from the photo materials, recoloured and layered.
#   blender -b --factory-startup -P blender/xmas_tiles.py -- out=/tmp/x       (see xmas_tiles.sh) -> src/models/fir-bark*.{webp,jpg}, src/models/xmas-snow.jpg
import bpy, os, sys
import numpy as np
A = dict(a.split('=') for a in sys.argv[sys.argv.index('--') + 1:]); OUT = A['out']; os.makedirs(OUT, exist_ok=True); HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photo'); N = 1024
def load(name, kind, n=N):
    im = bpy.data.images.load(os.path.join(HERE, name, kind + '.jpg')); im.colorspace_settings.name = 'Non-Color'; w = im.size[0]; a = np.empty(w * w * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(w, w, 4)[..., :3]; k = w // n; bpy.data.images.remove(im); return a.reshape(n, k, n, k, 3).mean((1, 3)) if k > 1 else a
def save(name, a):
    im = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([np.clip(a, 0, 1), np.ones((*a.shape[:2], 1))], -1).astype(np.float32).ravel()); im.filepath_raw = os.path.join(OUT, name + '.png'); im.file_format = 'PNG'; im.save()
rng = np.random.default_rng(7)
def cloud(size, power=2.2, seed=0):
    """Uneven grey pattern that repeats. size: how many patches across."""
    f = np.fft.fftfreq(N) * N; r = np.hypot(*np.meshgrid(f, f)); a = np.where(r > 0, (r ** 2 + size ** 2) ** (-power / 2), 0) * np.fft.fft2(np.random.default_rng(seed).normal(size=(N, N))); a[0, 0] = 0; x = np.fft.ifft2(a).real; lo, hi = np.percentile(x, [2, 98]); return np.clip((x - lo) / (hi - lo), 0, 1)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
grey = lambda a: a @ np.array([.3, .59, .11]); hexc = lambda h: np.array([(h >> s & 255) / 255 for s in (16, 8, 0)]); mix = lambda a, b, k: a + (b - a) * k[..., None]
# spruce bark: thin grey-brown scales, redder in the cracks, lichen and moss on the plates, frost on the weather side
c, n, ao, r = (load('bark_brown_02', k) for k in ('color', 'normal', 'ao', 'rough')); g = grey(c); g = (g - g.mean()) / g.std(); big, mid, fine = cloud(3, seed=1), cloud(9, seed=2), cloud(40, 1.8, seed=3)
col = mix(np.broadcast_to(hexc(0x5b4a3e), c.shape), hexc(0x7d6d60), ss(big * .6 + mid * .4, .3, .7)) * (1 + .30 * np.clip(g, -2, 2.2))[..., None]
crack = ss(-g, .4, 1.6); col = mix(col, hexc(0x3c2218), crack * .7); high = ss(g, -.2, .9)
col = mix(col, hexc(0x8f9a86) * (.8 + .3 * fine[..., None]), ss(mid * .55 + fine * .45, .60, .72) * high * .75); col = mix(col, hexc(0x4d5a2a) * (.7 + .5 * fine[..., None]), ss(big * .5 + fine * .3 + (1 - mid) * .2, .60, .75) * .6)
frost = ss(cloud(5, seed=5) * .45 + fine * .35 + high * .25, .66, .80); col = mix(col, hexc(0xd3dde8), frost * .8)
save('bark', np.clip(col * (.55 + .45 * grey(ao))[..., None], 0, 1)); save('bark-normal', np.stack([n[..., 0], n[..., 1], np.clip(grey(r) * .5 + .42 + .08 * frost, 0, 1)], -1))
# snow: r,g relief, b how open (dark between the grains and lumps)
soft = lambda v, k: k * np.tanh(v / k)
n, ao, c = .5 + soft(load('snow_02', 'normal') - .5, .13), grey(load('snow_02', 'ao')), grey(load('snow_02', 'color')); c = (c - c.mean()) / c.std(); a = np.clip(.80 + .10 * np.clip(c, -2, 2) + np.clip(ao - ao.mean(), -.2, .1), 0, 1); save('snow', np.stack([n[..., 0], n[..., 1], a], -1)); print('tiles', n[..., :2].std(), a.min(), a.mean(), flush=True)
