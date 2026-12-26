# The snow of the film's woods as two repeating pictures: fresh (wind ripples, crust, grain) and worn (crumbled, trodden). Red and green: slope, blue: height.
#   bash tools/turn.sh blender -b --factory-startup -P blender/intro_snow.py        -> src/models/film-snow-fresh.jpg, film-snow-worn.jpg
# Grain and crust come from the photographed snow, without its holes; ripples and crumbs are grown here.
import bpy, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); N = 1024; R = np.random.default_rng(12)
def photo(name, kind):
    img = bpy.data.images.load(os.path.join(HERE, 'photo', name, kind + '.jpg')); img.colorspace_settings.name = 'Non-Color'; img.scale(N, N); a = np.empty(N * N * 4, 'f4'); img.pixels.foreach_get(a); return a.reshape(N, N, 4)[..., :3]
fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij'); fr = np.hypot(fx, fy)
def band(seed, lo, hi, dirn=None, tight=0., slope=0.):
    """Noise that repeats: waves between lo and hi per picture, dirn: the way they run, tight: how strictly."""
    w = np.fft.fft2(np.random.default_rng(seed).normal(size=(N, N))); k = np.exp(-(np.log(np.maximum(fr, .5) / np.sqrt(lo * hi)) / np.log(hi / lo) * 2) ** 2) * np.maximum(fr, 1) ** -slope; k[0, 0] = 0
    if dirn is not None: a = np.arctan2(fy, fx) - dirn; k = k * np.exp(-tight * np.sin(a) ** 2)
    h = np.fft.ifft2(w * k).real; return h / h.std()
def blur(a, s): return np.fft.ifft2(np.fft.fft2(a) * np.exp(-(fr / (N / (2 * np.pi * s))) ** 2 / 2)).real
def height_of(nx, ny):
    """A height whose slope is (nx, ny)."""
    X, Y = np.fft.fft2(nx), np.fft.fft2(ny); d = fr ** 2; d[0, 0] = 1; h = (-1j * fx * X - 1j * fy * Y) / d * N / (2 * np.pi); h[0, 0] = 0; return np.fft.ifft2(h).real
p = photo('snow_02', 'normal') * 2 - 1; h0 = height_of(-p[..., 0], -p[..., 1])                    # texels
big = blur(h0, 14); hole = blur((np.abs(np.gradient(big)[0]) + np.abs(np.gradient(big)[1]) > .16).astype(float), 16); hole = np.clip(hole * 6, 0, 1)
other = np.roll(h0 - blur(h0, 22), (N // 2 + 90, N // 3), (0, 1)); fine = h0 - blur(h0, 22); fine = fine * (1 - hole) + other * hole * (1 - np.roll(hole, (N // 2 + 90, N // 3), (0, 1))); fine /= fine.std()
# 1 texel = 2 mm (picture 2 m)
wind = .35; warp = blur(R.normal(size=(N, N)), 60); warp /= warp.std(); rip = band(3, 7, 15, wind, 9.); rip = np.where(rip > 0, np.abs(rip) ** .8, rip * .6); calm = np.clip(.55 + .5 * band(8, 1, 3), .08, 1.3)
crust = band(5, 20, 60, wind, 3.); plate = np.clip(band(6, 3, 30, wind, 1.5, 1.1) - .7, 0, .22)                  # thin edges where the crust has broken
fresh = rip * 2.1 * calm + crust * .42 * calm + band(7, 2, 5) * 2.2 + plate * 7 + fine * .62 + band(9, 150, 420) * .16
def lumps(count, rmin, rmax, seed, power=2.2):
    """Crumbs of snow: each one a rough dome, the highest wins."""
    G = np.random.default_rng(seed); H = np.zeros((N, N)); rough = band(seed + 50, 30, 120)
    for i in range(count):
        r = rmin + (rmax - rmin) * G.random() ** power; cx, cy = G.random(2) * N; q = int(r * 1.5) + 2; yy, xx = np.mgrid[-q:q + 1, -q:q + 1]; a = G.random() * 6.28; u = (xx * np.cos(a) + yy * np.sin(a)) / r; v = (-xx * np.sin(a) + yy * np.cos(a)) / r / G.uniform(.6, 1); iy, ix = (yy + int(cy)) % N, (xx + int(cx)) % N
        d = (np.abs(u) ** 2.6 + np.abs(v) ** 2.6) ** (1 / 2.6) + rough[iy, ix] * .10; d = np.maximum(d, 0); dome = r * .62 * np.sqrt(np.clip(1 - d ** 2.4, 0, 1)) * G.uniform(.55, 1.1); H[iy, ix] = np.maximum(H[iy, ix], dome)
    return H
worn = lumps(900, 4, 34, 1) + lumps(5200, 2, 10, 2) * .7 + lumps(16000, 1.2, 4, 3) * .5 + band(11, 3, 9) * 5.5 + band(12, 9, 26) * 2.2 + fine * .55
def save(name, h, k, q=88):
    gx, gy = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) / 2 * k, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / 2 * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); lo, hi = np.percentile(h, (.5, 99.5)); out = np.ones((N, N, 4), 'f4'); out[..., 0] = gx / l * .5 + .5; out[..., 1] = gy / l * .5 + .5; out[..., 2] = np.clip((h - lo) / (hi - lo), 0, 1)
    img = bpy.data.images.new(name, N, N, alpha=False); img.colorspace_settings.name = 'Non-Color'; img.pixels.foreach_set(out.ravel()); s = bpy.context.scene.render.image_settings; s.file_format = 'JPEG'; s.quality = q; img.file_format = 'JPEG'; img.filepath_raw = os.path.join(HERE, '..', 'src', 'models', name + '.jpg'); img.save(quality=q); print('[snow]', name, os.path.getsize(img.filepath_raw) // 1024, 'kB', 'slope', float(np.hypot(gx, gy).mean()))
save('film-snow-fresh', fresh, .55); save('film-snow-worn', worn, .55)
open(os.path.join(HERE, '..', 'src', 'models', 'film-snow.model.js'), 'w').write("// Made by blender/intro_snow.py. Used by src/intro/ground.js\nexport default { key: 'filmSnow', lazy: true, textures: { fresh: { file: 'film-snow-fresh.jpg', repeat: true }, worn: { file: 'film-snow-worn.jpg', repeat: true } } }\n")
