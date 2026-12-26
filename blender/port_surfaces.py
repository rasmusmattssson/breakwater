# The port's tiling surfaces: painted boards, bare boards, painted steel, cast concrete, rock, forest litter, ballast, bark, the sawn end of a log.
# Composed from the approved photos (blender/photo) and drawn detail with plain arithmetic on pictures: no rendering, a few seconds each.
#   bash tools/turn.sh blender -b --factory-startup -P blender/port_surfaces.py -- [only=rock,cast] [look=1]
# Out: blender/out/port/<name>-{color,normal,data}.png and look.png (all of them under a low lamp). blender/port_put.sh packs them into src/models.
#   color   linear 0.5 is neutral where paint can take any colour
#   data    red: mask (paint, cover, damp...), green: roughness, blue: height
# Pictures here are indexed [v, u] with v growing upwards. Everything repeats without a seam. Wood grain runs along u, bark along v.
import bpy, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out', 'port'); os.makedirs(OUT, exist_ok=True)
ARG = dict(a.split('=') for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []))
W, N = 2048, 1024 # worked at, saved at
F = np.float32
NAMES = ['painted', 'boards', 'plate', 'cast', 'rock', 'litter', 'ballast', 'bark', 'end']
TILE = dict(painted=1.6, boards=1.6, plate=2.0, cast=2.4, rock=2.0, litter=2.0, ballast=1.4, bark=1.0, end=1.0) # metres

# --- pictures -------------------------------------------------------------------------------------------------------------
def photo(name, kind, size=W):
    i = bpy.data.images.load(os.path.join(HERE, 'photo', name, kind + '.jpg')); i.colorspace_settings.name = 'Non-Color'; w, h = i.size
    a = np.empty(w * h * 4, F); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]; bpy.data.images.remove(i)
    if size != w: k = w // size; a = a.reshape(size, k, size, k, 3).mean((1, 3))
    return a if kind in ('color', 'normal') else a[..., 0]
def lin(a): return np.where(a <= .04045, a / 12.92, ((np.maximum(a, 0) + .055) / 1.055) ** 2.4).astype(F)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055).astype(F)
def save(path, a): # the first row of the file is v = 0, as the game reads it (flipY = false)
    h, w = a.shape[:2]; o = np.ones((h, w, 4), F); o[..., :3] = a if a.ndim == 3 else a[..., None]; i = bpy.data.images.new('o', w, h, alpha=False); i.colorspace_settings.name = 'Non-Color'
    i.pixels.foreach_set(np.clip(o[::-1], 0, 1).ravel()); i.filepath_raw = path; i.file_format = 'PNG'; i.save(); bpy.data.images.remove(i)
def small(a): k = W // N; return a.reshape((N, k, N, k) + a.shape[2:]).mean((1, 3))
def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, k): k = k[..., None] if np.ndim(a) == 3 and np.ndim(k) == 2 else k; return a * (1 - k) + b * k
def rgb(*c): return np.array(c, F)
def lum(c): return c @ rgb(.3, .59, .11)

# --- noise that repeats ---------------------------------------------------------------------------------------------------------
AX = (np.arange(W, dtype=F) + .5) / W
def val(cu, cv, seed):
    """Soft random values, cu x cv patches over the tile, 0..1."""
    r = np.random.default_rng(seed).random((cv, cu)).astype(F)
    def axis(c): x = AX * c - .5; i = np.floor(x).astype(int); f = x - i; f = f * f * f * (f * (f * 6 - 15) + 10); return i % c, (i + 1) % c, f
    a, b, f = axis(cu); c, d, g = axis(cv); g = g[:, None]; top = r[c][:, a] * (1 - f) + r[c][:, b] * f; low = r[d][:, a] * (1 - f) + r[d][:, b] * f
    return (top * (1 - g) + low * g).astype(F)
def fbm(cu, cv=None, octaves=5, seed=0, gain=.5, ridged=False):
    cv = cv or cu; o = np.zeros((W, W), F); a = 1.; t = 0.
    for i in range(octaves):
        if max(cu, cv) << i > W // 2: break
        n = val(cu << i, cv << i, seed * 131 + i); o += a * (1 - abs(n * 2 - 1) if ridged else n); t += a; a *= gain
    return o / t
def nrm(a): m, s = a.mean(), a.std(); return ((a - m) / (s + 1e-9)).astype(F) # mean 0, spread 1
def at(a, du, dv):
    """a, read du, dv pixels away (arrays)."""
    x = np.arange(W, dtype=F)[None] + du; y = np.arange(W, dtype=F)[:, None] + dv; i = np.floor(x).astype(int); j = np.floor(y).astype(int); f = x - i; g = y - j
    if a.ndim == 3: f, g = f[..., None], g[..., None]
    i0, i1, j0, j1 = i % W, (i + 1) % W, j % W, (j + 1) % W
    return ((a[j0, i0] * (1 - f) + a[j0, i1] * f) * (1 - g) + (a[j1, i0] * (1 - f) + a[j1, i1] * f) * g).astype(F)
def blur(a, s):
    f = np.fft.fftfreq(W).astype(F); k = np.exp(-2 * (np.pi * s) ** 2 * (f[:, None] ** 2 + f[None, :W // 2 + 1] ** 2)); return np.fft.irfft2(np.fft.rfft2(a) * k, s=(W, W)).astype(F)
def cells(n, seed, m=None):
    """Distance to the nearest point and to the border between two, and a number for each cell. n points across, in cell units."""
    m = m or n; rng = np.random.default_rng(seed); P = rng.random((m, n, 2)).astype(F); I = rng.random((m, n)).astype(F); x = AX * n; y = AX * m; i = np.floor(x).astype(int); j = np.floor(y).astype(int); fx = (x - i)[None]; fy = (y - j)[:, None]
    d1 = np.full((W, W), 9, F); d2 = d1.copy(); who = np.zeros((W, W), F)
    for b in range(-1, 2):
        for a in range(-1, 2):
            p = P[(j + b) % m][:, (i + a) % n]; d = np.hypot(p[..., 0] + a - fx, p[..., 1] + b - fy); near = d < d1; d2 = np.where(near, d1, np.minimum(d2, d)); who = np.where(near, I[(j + b) % m][:, (i + a) % n], who); d1 = np.where(near, d, d1)
    return d1, d2 - d1, who
def slope(h, tile): # h in mm
    k = .001 / (tile / W) * .5; return -(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
def cavity(h, s, k): return np.clip(1 + (h - blur(h, s)) * k, 0, 2) # above 1 on what sticks out, below in hollows
def stamp(px, py, half):
    """Index grids (wrapped) and offsets in pixels round a point."""
    i = np.arange(int(px - half), int(px + half) + 2); j = np.arange(int(py - half), int(py + half) + 2); return np.ix_(j % W, i % W), (i - px).astype(F)[None], (j - py).astype(F)[:, None]

def wood():
    """The planks photo with the boards lying along u: colour, slope, roughness, height, and how far across its board a place is (0..1), number of the board."""
    c = lin(photo('brown_planks_03', 'color')).transpose(1, 0, 2); n = photo('brown_planks_03', 'normal').transpose(1, 0, 2) * 2 - 1; r = photo('brown_planks_03', 'rough').T; ao = photo('brown_planks_03', 'ao').T
    row = lum(c).mean(1); row = row / np.convolve(np.r_[row[-120:], row, row[:120]], np.ones(241) / 241, 'valid'); gaps = []
    for j in np.argsort(row):
        if row[j] > .62: break
        if all(min(abs(j - g), W - abs(j - g)) > 120 for g in gaps): gaps.append(int(j))
    gaps.sort(); g = np.array(gaps + [gaps[0] + W]); y = np.arange(W); y = np.where(y < g[0], y + W, y); k = np.searchsorted(g, y, 'right') - 1; t = ((y - g[k]) / (g[k + 1] - g[k])).astype(F)
    gap = ss(lum(c) / blur(lum(c), 60), .55, .25); return c, (n[..., 1], n[..., 0]), r, ao, np.repeat(t[:, None], W, 1), k % len(gaps), gap, len(gaps)
def nails(k, nb, t, seed, every):
    """Two nail heads on every board, `every` times over the tile: inside, ring of rust, run of rust below, mm."""
    head = np.zeros((W, W), F); halo = head.copy(); rng = np.random.default_rng(seed); rows = [np.where(k == b)[0] for b in range(nb)]
    for b, r in enumerate(rows):
        r = np.sort((r - r[0]) % W + r[0]) if r[-1] - r[0] > W / 2 else r; r = np.arange(len(r)) + (r[0] if len(r) < W / 2 and r[-1] - r[0] < W / 2 else r[np.argmax(np.diff(r)) + 1])
        for e in range(every):
            for f in (.24, .76):
                if rng.random() < .07: continue
                px = (e + .5) / every * W + rng.normal(0, 7); py = r[0] + f * len(r) + rng.normal(0, 4); ix, x, y = stamp(px, py, 46); d = np.hypot(x, y); head[ix] = np.maximum(head[ix], ss(d, 7.5, 5.5)); a = np.exp(-(d / 15) ** 2) + .55 * np.exp(-(y / 7) ** 2) * np.exp(-abs(x) / 24); halo[ix] = np.maximum(halo[ix], a * rng.uniform(.35, 1))
    return head, np.clip(halo, 0, 1)

# --- the surfaces: colour (linear), mask, roughness, height in mm, slope on top of the height's own ------------------------------------------------
def boards():
    c, n, r, ao, t, k, gap, nb = wood(); u = 2 * AX[None] - 1; tone = np.random.default_rng(5).uniform(.72, 1.3, nb)[k][:, None]; warm = np.random.default_rng(6).uniform(0, 1, nb)[k][:, None]
    c = c * tone[..., None] * 1.55; c = mix(c, c * rgb(1.18, .96, .72), np.broadcast_to(warm, (W, W)) * .7); big = nrm(fbm(3, 5, 5, 11)); damp = ss(big, .3, 1.6)
    c *= (1 - .42 * damp)[..., None]; wear = ss(nrm(fbm(2, 24, 4, 12)), .5, 1.8) * ss(np.minimum(t, 1 - t), .12, .4); c = mix(c, c * 1.35 + .02, wear) # polished by boots and boxes
    head, halo = nails(k, nb, t, 13, 2); c = mix(c, rgb(.055, .032, .022), halo * .7); c = mix(c, rgb(.10, .075, .06), head)
    moss = ss(nrm(fbm(4, 9, 5, 14)), 1.3, 2.4) * (1 - gap) * .6; c = mix(c, rgb(.075, .085, .045), moss)
    return c, 1 - gap, np.clip(.78 + (r - r.mean()) * .8 - wear * .22 + moss * .1 - damp * .18 - head * .3, .2, 1), -gap * 9 + head * 1.6 + moss * 1.2, (n[0] * .9, n[1] * .9)
def painted():
    c, n, r, ao, t, k, gap, nb = wood(); g = lum(c); g = nrm(g / blur(g, 40)); fibre = nrm(fbm(5, 150, 4, 21)); rnd = np.random.default_rng(22).normal(0, .55, nb)[k][:, None]; edge = np.minimum(t, 1 - t)
    lose = .95 * nrm(fbm(3, 7, 6, 23)) + .55 * fibre + .35 * g + rnd + 1.3 * np.exp(-edge * 13) - 1.75; at0 = ss(lose, .12, .02); paint = at0 * (1 - gap); near = ss(lose, -.75, .05) # flakes first where the grain stands up and along the edges
    bare = c * 1.5 * np.random.default_rng(24).uniform(.75, 1.2, nb)[k][:, None, None]; tone = .5 * (1 + .10 * nrm(fbm(4, 4, 6, 25)) + .05 * fibre + np.random.default_rng(26).normal(0, .05, nb)[k][:, None]); run = ss(nrm(fbm(40, 2, 4, 27)), .6, 2.2)
    p = np.repeat((tone * (1 - .22 * near) * (1 - .20 * run))[..., None], 3, 2) * rgb(1, .985, .95); crack = ss(nrm(fbm(7, 190, 3, 28)), 1.35, 1.9) * ss(near, .1, .8); p *= (1 - .55 * crack)[..., None]
    out = mix(bare, p, paint); out *= (1 - .75 * gap)[..., None]; head, halo = nails(k, nb, t, 29, 2); out = mix(out, out * rgb(.62, .42, .30), halo * .75); out = mix(out, rgb(.09, .065, .05), head * .8)
    lift = np.exp(-((lose + .02) / .10) ** 2) * (1 - gap) # paint curls up where it ends
    return out, paint * (1 - halo * .6) * (1 - head), np.clip(mix(.86 + (r - r.mean()) * .5, .52 + .10 * near + .06 * fibre * .5, paint), .2, 1), paint * .55 + lift * .75 - gap * 9 + head * 1.5 - crack * .3, (n[0] * mix(np.ones_like(paint), np.full_like(paint, .38), paint), n[1] * mix(np.ones_like(paint), np.full_like(paint, .38), paint))
def plate():
    # green_metal_rust as the paint, turned grey; scratches and blisters of our own, rust where it has gone through
    c = lin(photo('green_metal_rust', 'color')); n = photo('green_metal_rust', 'normal') * 2 - 1; r = photo('green_metal_rust', 'rough'); spot = ss(c[..., 0] / (c[..., 1] + .004) - .62, .02, .42); g = lum(c); g = np.clip(g / blur(g, 90), .6, 1.5)
    c2 = lin(photo('metal_plate_02', 'color')); g2 = nrm(lum(c2)); big = nrm(fbm(3, 3, 7, 31)); mid = nrm(fbm(9, 9, 6, 32)); fine = nrm(fbm(60, 60, 4, 33)); lose = .8 * big + .7 * mid + .35 * fine; hole = np.maximum(ss(lose, 2.55, 2.75), spot * .85); halo = np.maximum(ss(lose, 1.5, 2.6), blur(spot, 9) * 1.4).clip(0, 1)
    # scratches: thin, long, a few in a row
    sc = np.zeros((W, W), F); rng = np.random.default_rng(34)
    for _ in range(150):
        x, y, a = rng.random() * W, rng.random() * W, rng.normal(0, .5) + (rng.random() < .3) * 1.5; L = int(20 + rng.random() ** 3 * 420); s = np.arange(L); q = rng.normal(0, .0009); px = (x + np.cumsum(np.cos(a + q * s))).astype(int) % W; py = (y + np.cumsum(np.sin(a + q * s))).astype(int) % W; v = np.sin(s / L * np.pi) * rng.uniform(.3, 1); sc[py, px] = np.maximum(sc[py, px], v)
    sc = np.clip(blur(sc, .8) * 2.4, 0, 1); rust = mix(rgb(.105, .038, .016) * np.ones((W, W, 3), F), rgb(.27, .105, .032), ss(mid + .6 * fine, -1, 1.6)); rust = mix(rust, rgb(.045, .026, .020), ss(g2, .3, 1.8) * .7)
    tone = .5 * (g ** .8) * (1 + .07 * big + .05 * g2 + .03 * fine); p = np.repeat(tone[..., None], 3, 2); p = mix(p, p * rgb(.80, .60, .42), halo * .7); p = mix(p, p * 1.3 + .05, sc * .55); out = mix(p, rust, hole)
    return out, 1 - hole, np.clip(mix(.46 + (r - r.mean()) * .9 + .06 * big + .16 * halo + .12 * sc, .90, hole), .15, 1), -hole * .5 + ss(lose, 2.1, 2.6) * .5 * (1 - hole) + .06 * fine + .9 * big - sc * .10 + hole * fine * .22, (n[..., 0] * .8, n[..., 1] * .8)
def cast():
    big = nrm(fbm(2, 2, 7, 41)); mid = nrm(fbm(7, 7, 6, 42)); fine = nrm(fbm(70, 70, 4, 43)); nb = 16; y = AX[:, None] * nb; k = np.floor(y).astype(int)[:, 0] % nb; t = y - np.floor(y); rng = np.random.default_rng(44) # the marks of the boards it was cast between
    seam = np.exp(-np.minimum(t, 1 - t) * 44.) * (.35 + .65 * ss(val(30, nb, 45), .35, .7)); grain = nrm(fbm(6, 260, 4, 46)); off = rng.normal(0, .5, nb)[k][:, None]; tone = rng.normal(0, .055, nb)[k][:, None]
    d, b, who = cells(74, 47); size = .10 + .26 * who ** 6; pore = ss(d, size, size * .55) * (who > .52) * ss(nrm(fbm(5, 5, 3, 48)), -.6, .9)
    wb = nrm(fbm(9, 9, 5, 49)) * 26; e = cells(3, 50)[1]; e2 = cells(7, 51)[1]; e = at(e, wb, np.roll(wb, 700, 0)); e2 = at(e2, wb * .6, np.roll(wb, 300, 1) * .6); crack = ss(e, .010, .002) * ss(nrm(fbm(3, 3, 3, 52)), .1, .9) + .7 * ss(e2, .012, .002) * ss(nrm(fbm(3, 3, 3, 53)), .7, 1.4); crack = np.clip(crack, 0, 1)
    sd = .85 * nrm(fbm(3, 3, 5, 54)) + .35 * mid + .25 * nrm(fbm(26, 26, 3, 55)); spall = ss(sd, 2.02, 2.12); ad, ab, aw = cells(64, 56); stones = np.clip(1.15 - ad * 1.5, 0, 1) # broken places show the stones inside
    # runs of water and rust: they start somewhere and fade on the way down
    run = np.zeros((W, W), F); rust = run.copy()
    for i in range(46):
        x, y0, L, w = rng.random() * W, rng.random() * W, rng.uniform(.10, .42) * W, rng.uniform(5, 30); s = np.arange(int(L)); r = i % 9 == 0
        for ii in range(int(-w * 2), int(w * 2) + 1):
            f = s / L; v = np.exp(-(ii / (w * (.55 + .5 * f))) ** 2) * (1 - f) ** 1.3 * ss(f, 0, .03); a = (int(x) + ii + (np.sin(s * .012 + i) * 5).astype(int)) % W; (rust if r else run)[(int(y0) - s) % W, a] += v * rng.uniform(.35, .75)
    run = np.clip(run, 0, 1) * (.6 + .4 * val(200, 30, 57)); rust = np.clip(rust, 0, 1)
    v = .385 * (1 + .10 * big + .07 * mid + .035 * fine + .035 * grain + tone); c = v[..., None] * rgb(1.02, 1., .955); c = mix(c, c * rgb(.60, .60, .59), run * .85); c = mix(c, c * rgb(.95, .66, .42), rust * .8); c = mix(c, c * 1.18 + .02, ss(nrm(fbm(4, 4, 6, 58)), 1.2, 2.2) * .7)
    st = mix(rgb(.20, .185, .165) * np.ones((W, W, 3), F), rgb(.36, .34, .32), aw) * (.55 + .6 * stones)[..., None]; c = mix(c, st, spall); c *= (1 - .62 * pore - .75 * crack - .30 * seam).clip(.1, 1)[..., None]
    h = off * .8 + big * .8 + grain * .10 + fine * .10 - pore * 3.2 - crack * 3.5 - seam * 1.1 + spall * (-9 + stones * 7) - ss(sd, 1.92, 2.05) * .8
    return c, run, np.clip(.80 + .05 * mid + .03 * fine - run * .16 + spall * .1, .3, 1), h, (0, 0)
def rock():
    warp = nrm(fbm(3, 3, 6, 61)); w2 = nrm(fbm(8, 8, 6, 62)); y = AX[:, None] * 5 + AX[None] * 2 + warp * .16 + w2 * .035; band = at(np.repeat(nrm(fbm(1, 28, 5, 63))[:, :1], W, 1), 0 * warp, warp * 60 + AX[None] * W * 2) # layers in the stone, bent
    big = nrm(fbm(2, 2, 7, 64)); mid = nrm(fbm(12, 12, 6, 65)); fine = nrm(fbm(110, 110, 3, 66)); grit, gb, gi = cells(200, 67); ridge = nrm(fbm(5, 5, 7, 68, ridged=True))
    e = at(cells(3, 69)[1], w2 * 34 + mid * 5, np.roll(w2, 900, 0) * 34); e2 = at(cells(8, 70)[1], w2 * 16 + mid * 5, np.roll(w2, 500, 1) * 16); crack = np.clip(ss(e, .045, .004) * ss(big, -1.0, .6) + .5 * ss(e2, .03, .004) * ss(np.roll(big, 800, 1), 1.0, 1.7), 0, 1)
    v = .205 * (1 + .16 * big + .17 * band + .10 * mid + .05 * fine); c = v[..., None] * mix(rgb(.98, 1.0, 1.05) * np.ones((W, W, 3), F), rgb(1.16, .98, .84), ss(np.roll(big, 512, 0), .2, 1.7) * .75); c = mix(c, rgb(.42, .41, .40) * np.ones(3, F), ((gi > .90) * ss(grit + .3 * fine * .3, .55, .2)) * .32); c = mix(c, rgb(.045, .045, .05), ((gi < .13) * ss(grit, .5, .3)) * .7) # single grains, white and black
    quartz = ss(abs(at(nrm(fbm(2, 3, 5, 71)), w2 * 20, warp * 20)), .035, .012) * ss(big, .1, .9); c = mix(c, rgb(.44, .43, .41), quartz * .8); stain = ss(nrm(fbm(9, 3, 5, 72)), .9, 2.2); c = mix(c, c * rgb(.46, .46, .48), stain * .8); c = mix(c, c * rgb(1.2, .78, .5), ss(nrm(fbm(4, 4, 6, 73)), 1.4, 2.4) * .8)
    # lichen: round plates that grow outwards, paler at the rim, cracked in the middle; mostly grey-green, a little yellow, black dots
    lich = np.zeros((W, W), F); lc = np.zeros((W, W, 3), F); rng = np.random.default_rng(74); rag = nrm(fbm(22, 22, 6, 75)); crumb = cells(150, 76)[1]; home = nrm(fbm(3, 3, 4, 77))
    for i in range(420):
        x, y0 = rng.random(2) * W;
        if home[int(y0), int(x)] < .15: continue
        kind = rng.random(); R = np.exp(rng.uniform(np.log(7), np.log(120 if kind < .5 else 70 if kind < .72 else 34))); ix, dx, dy = stamp(x, y0, R * 1.5); an = np.arctan2(dy, dx); d = np.hypot(dx, dy) / R + rag[ix] * .19 + .09 * np.sin(an * rng.integers(3, 7) + rng.random() * 6); a = ss(d, 1., .90) * (.35 + .65 * ss(d, .05, .7)) * (1 - .6 * ss(crumb[ix], .10, .02) * ss(d, .9, .3))
        col = rgb(.36, .40, .34) if kind < .5 else rgb(.44, .45, .42) if kind < .72 else rgb(.38, .37, .075) if kind < .87 else rgb(.40, .19, .045) if kind < .92 else rgb(.035, .037, .04); col = col * (.80 + .35 * ss(d, .5, .92) - .25 * ss(d, .94, 1.))[..., None] * (1 + .12 * rag[ix])[..., None]; m = a > lich[ix]; lc[ix] = np.where(m[..., None], col, lc[ix]); lich[ix] = np.maximum(lich[ix], a)
    c = mix(c, lc, lich * .9); h = big * 7 + ridge * 4.2 + band * 1.5 + mid * 1.7  - ss(y * 3.2 - np.floor(y * 3.2), .80, 1.) * 3.2 * ss(np.roll(big, 300, 0), -.3, .8) + fine * .42 - crack * 9 + lich * .32 - quartz * -.8; cav = cavity(h, 26, .040); c *= (.45 + .55 * cav.clip(.2, 1.5))[..., None]; c *= (1 - .72 * crack)[..., None]
    return c, lich, np.clip(.80 + .06 * mid + .05 * fine - stain * .22 + lich * .10, .3, 1), h, (0, 0)
def litter():
    c = np.zeros((W, W, 3), F); m = np.zeros((W, W), F); h = np.zeros((W, W), F); rng = np.random.default_rng(81); home = nrm(fbm(3, 3, 4, 82)); px = W / TILE['litter']
    def put(ix, a, z, col): # what lies higher covers what lies lower
        up = (z > h[ix] - .3) & (a > .02); k = np.where(up, a, 0); c[ix] = c[ix] * (1 - k[..., None]) + col * k[..., None]; h[ix] = np.where(up, np.maximum(h[ix], z * a), h[ix]); m[ix] = np.maximum(m[ix], a)
    def stick(x, y, a, L, r, col, base, bend=0., taper=.4): # curved, thinner at the far end; lengths in pixels, base in mm
        n = max(1, int(L / 26)); s = L / n
        for i in range(n):
            f = i / n; rr = r * (1 - taper * f); ix, dx, dy = stamp(x + np.cos(a) * s / 2, y + np.sin(a) * s / 2, s / 2 + rr + 2); u = dx * np.cos(a) + dy * np.sin(a); v = -dx * np.sin(a) + dy * np.cos(a); q = np.hypot(np.maximum(abs(u) - s / 2, 0), v) / rr; z = np.sqrt(np.maximum(1 - np.minimum(q, 1) ** 2, 0)); put(ix, ss(q, 1.12, .82), base + z * rr / px * 1000, col * (.55 + .6 * z + .25 * np.sin(u * .9 + v * 2))[..., None]); x += np.cos(a) * s; y += np.sin(a) * s; a += bend + rng.normal(0, .05)
        return x, y, a
    def needle(x, y, a, green, z): L = rng.uniform(.012, .024) * px; stick(x, y, a, L, 1.25, (rgb(.030, .058, .022) if green else rgb(.115, .058, .020)) * rng.uniform(.6, 1.5), z, 0, .2)
    for _ in range(9500): # loose needles, thick in some places, hardly any in others
        x, y = rng.random(2) * W
        if home[int(y), int(x)] + rng.normal(0, .7) > .55: needle(x, y, rng.random() * 6.28, rng.random() < .25, rng.uniform(0, 1.2))
    for _ in range(46): # flakes of bark
        x, y = rng.random(2) * W; R = rng.uniform(.006, .021) * px; ix, dx, dy = stamp(x, y, R * 1.6); d = np.full(np.broadcast_shapes(dx.shape, dy.shape), -9, F)
        for q in range(6): b = q * 1.047 + rng.normal(0, .25); d = np.maximum(d, (dx * np.cos(b) + dy * np.sin(b)) / (R * rng.uniform(.55, 1.05)))
        put(ix, ss(d, 1., .9), 2.2 + .8 * (1 - d.clip(0, 1)), rgb(.105, .062, .040) * rng.uniform(.6, 1.6) * (.8 + .3 * np.sin(dx * .5 + dy * .16))[..., None])
    for _ in range(58): # bare twigs, some with a side twig
        x, y = rng.random(2) * W; a = rng.random() * 6.28; L = rng.uniform(.06, .34) * px; r = rng.uniform(.0014, .0036) * px; col = rgb(.085, .056, .038) * rng.uniform(.7, 1.6); stick(x, y, a, L, r, col, 1.2, rng.normal(0, .05))
        for q in range(rng.integers(0, 4)): f = rng.uniform(.2, .8); stick(x + np.cos(a) * L * f, y + np.sin(a) * L * f, a + rng.choice([-1, 1]) * rng.uniform(.5, .9), L * .3, r * .6, col, 1.0, rng.normal(0, .06))
    for _ in range(20): # green sprigs torn off by the snow
        x, y = rng.random(2) * W; a = rng.random() * 6.28; L = rng.uniform(.07, .16) * px; bend = rng.normal(0, .04); n = int(L / 5); q = (x, y, a)
        for i in range(n):
            f = i / n; stick(*q, 5, .0016 * px, rgb(.10, .065, .035), 3.0, bend, 0);
            for s in (-1, 1): needle(q[0], q[1], q[2] + s * rng.uniform(.5, .95), rng.random() < .93, rng.uniform(2, 5))
            q = (q[0] + np.cos(q[2]) * 5, q[1] + np.sin(q[2]) * 5, q[2] + bend * .4)
    for _ in range(13): # spruce cones: a spindle covered with scales in two crossing spirals
        x, y = rng.random(2) * W; a = rng.random() * 6.28; L = rng.uniform(.085, .125) * px; r = L * .165; ix, dx, dy = stamp(x, y, L * .6); u = (dx * np.cos(a) + dy * np.sin(a)) / (L / 2); v = (-dx * np.sin(a) + dy * np.cos(a)) / r; R = np.clip(1 - np.maximum(abs(u + .12) - .25, 0) ** 2 * 1.75, .02, 1) * (1 - .35 * ss(u, .3, 1.)); q = v / R; z = np.sqrt(np.maximum(1 - np.minimum(abs(q), 1) ** 2, 0)); th = np.arcsin(q.clip(-1, 1)); p1, p2 = u * 13 + th * 2.6, u * 13 - th * 2.6; f1, f2 = p1 - np.floor(p1), p2 - np.floor(p2); sc = np.minimum(f1, f2); tip = ss(np.maximum(f1, f2), .62, 1.)
        put(ix, ss(abs(q), 1.02, .93) * (abs(u) < 1), 3 + z * r * R / px * 1000 + 3.2 * sc, (rgb(.155, .078, .036) * (.35 + 1.0 * sc)[..., None] + rgb(.10, .055, .025) * tip[..., None]) * rng.uniform(.75, 1.25) * (.55 + .5 * z)[..., None])
    return c / np.maximum(m, .25)[..., None] * 1.0, m, np.full((W, W), .86, F), h, (0, 0)
def ballast():
    c = np.ones((W, W, 3), F) * rgb(.045, .036, .030); h = np.full((W, W), -30, F); rng = np.random.default_rng(91); px = W / TILE['ballast']; mid = nrm(fbm(16, 16, 6, 92)); fine = nrm(fbm(120, 120, 3, 93)); who = np.zeros((W, W), F)
    for n, lo, hi, base in ((1500, .010, .017, -20), (900, .016, .026, -10), (620, .020, .034, 0)):
        for _ in range(n):
            x, y = rng.random(2) * W; R = rng.uniform(lo, hi) * px; ix, dx, dy = stamp(x, y, R * 1.35); tx, ty = rng.normal(0, .30, 2); z = (dx * tx + dy * ty) + R * .55; z = np.broadcast_to(z, np.broadcast_shapes(dx.shape, dy.shape)).copy()
            for q in range(rng.integers(6, 10)): b = rng.random() * 6.283; s = rng.uniform(.8, 2.4); z = np.minimum(z, (R * rng.uniform(.72, 1.05) - (dx * np.cos(b) + dy * np.sin(b))) * s)
            z = z / px * 1000 + base + rng.uniform(-3, 5); up = (z > h[ix]) & (z > base - 12); k = rng.random(); col = (rgb(.22, .215, .215) if k < .5 else rgb(.29, .275, .26) if k < .72 else rgb(.20, .155, .13) if k < .9 else rgb(.12, .12, .13)) * rng.uniform(.65, 1.3); h[ix] = np.where(up, z, h[ix]); c[ix] = np.where(up[..., None], col, c[ix]); who[ix] = np.where(up, k, who[ix])
    c *= (1 + .13 * mid + .10 * fine)[..., None]; low = ss(h, 6, -22); c = mix(c, rgb(.060, .043, .032), low * .75); c = mix(c, c * rgb(1.15, .72, .48), ss(nrm(fbm(3, 3, 5, 94)), .2, 1.8) * .55); h2 = np.maximum(h, -26) + mid * .5 + fine * .35; c *= (.45 + .55 * cavity(h2, 14, .045).clip(0, 1.5))[..., None]
    return c, ss(h, -24, 12), np.clip(.82 + .05 * mid + .1 * low, 0, 1), h2, (0, 0)
def bark():
    c = lin(photo('bark_brown_02', 'color')); n = photo('bark_brown_02', 'normal') * 2 - 1; r = photo('bark_brown_02', 'rough'); ao = photo('bark_brown_02', 'ao'); L = lum(c); g = nrm(L / blur(L, 70)); green = ss(c[..., 1] / (c[..., 0] + .004), .95, 1.25)
    v = blur(L, 40); base = (L / (v + .01)).clip(.25, 2.2) * .078; o = base[..., None] * mix(rgb(1.16, .92, .74) * np.ones((W, W, 3), F), rgb(.94, .97, 1.02), ss(nrm(fbm(3, 2, 5, 101)), -.4, 1.5)); o = mix(o, base[..., None] * rgb(.75, 1.05, .52), green * .45); pale = ss(nrm(fbm(10, 7, 5, 102)), 1.0, 1.9) * ss(g, -.3, .9); o = mix(o, rgb(.27, .30, .26), pale * .62)
    return o, ss(g, -1, 1.6), np.clip(.86 + (r - r.mean()) * .5, .4, 1), g * 1.6 + pale * .5, (n[..., 0], n[..., 1])
def end():
    x = (AX[None] - .5) * 2; y = (AX[:, None] - .5) * 2; an = np.arctan2(y, x); w = nrm(fbm(3, 3, 5, 111)); d = np.hypot(x + .05, y - .03); d = d * (1 + .035 * np.sin(an * 3 + 1) + .02 * np.sin(an * 5)) + w * .008; R = .90; mid = nrm(fbm(12, 12, 5, 112)); fine = nrm(fbm(120, 120, 3, 113))
    ring = val(2, 120, 114)[:, 0]; ph = d * 46 + 1.6 * np.interp((d * 700) % W, np.arange(W), ring); s = ph - np.floor(ph); late = ss(s, .45, .95) * (1 - ss(s, .95, 1.)); c = mix(rgb(.46, .30, .155) * np.ones((W, W, 3), F), rgb(.27, .135, .058), late * .62); c = mix(c, c * rgb(.86, .66, .52), ss(d, .52, .44) * .75); c = mix(c, c * rgb(1.12, 1.08, .98), ss(d, .60, .72))
    rng = np.random.default_rng(115); crack = np.zeros((W, W), F) # cracks run from the heart outwards
    for i in range(13): a = rng.random() * 6.283; q = (an - a + np.pi) % (2 * np.pi) - np.pi + w * .02; r0, r1 = rng.uniform(.0, .45), rng.uniform(.5, .93); crack = np.maximum(crack, ss(abs(q) * d, .011 * rng.uniform(.5, 1.4), .002) * ss(d, r0, r0 + .06) * ss(d, r1, r1 - .1))
    saw = np.sin((np.hypot(x - 2.6, y + 1.1) + .004 * mid) * 260) * ss(mid + 1, .2, 1.4); c *= (1 + .09 * mid + .05 * fine + .05 * saw)[..., None]; c = mix(c, c * rgb(.62, .60, .58), ss(nrm(fbm(4, 4, 5, 116)), .3, 1.8) * .7); c *= (1 - .8 * crack)[..., None]; bk = ss(d, R - .012, R + .004); b = lin(photo('bark_brown_02', 'color')); b = lum(b)[..., None] * rgb(.8, .62, .5) * .55; c = mix(c, b, bk); c = mix(c, rgb(.05, .026, .014), np.exp(-((d - R) / .008) ** 2) * .8)
    return c, ss(d, 1.0, .985), np.clip(.80 + .06 * mid + .05 * saw, 0, 1), saw * .25 + late * .35 - crack * 5 + mid * .4 + fine * .2 - bk * (2 - 2.5 * mid), (0, 0)

def look(names):
    """All of them side by side, lit from the upper left, as in raking light."""
    rows = []; L = rgb(-.62, .45, .64); L /= np.linalg.norm(L)
    for nm in names:
        g = lambda k: read(os.path.join(OUT, f'{nm}-{k}.png')); c = lin(g('color')); n = g('normal') * 2 - 1; n[..., 2] = np.sqrt(np.clip(1 - n[..., 0] ** 2 - n[..., 1] ** 2, 0, 1)); d = g('data'); s = np.clip(n @ L, 0, 1); H = L + rgb(0, 0, 1); H /= np.linalg.norm(H); sp = np.clip(n @ H, 0, 1) ** (2 + 60 * (1 - d[..., 1:2])[..., 0] ** 2) * (1 - d[..., 1]) * .5; base = c + (.80 - c) * (1 - d[..., :1]) if nm == 'litter' else c; rows.append(srgb(base * (.35 + 1.9 * s)[..., None] + sp[..., None]))
    while len(rows) % 3: rows.append(np.zeros_like(rows[0]))
    a = np.concatenate([np.concatenate(rows[i:i + 3], 1)[::-1] for i in range(0, len(rows), 3)], 0); save(os.path.join(OUT, 'look.png'), a[::-1][::-1])
def read(p):
    i = bpy.data.images.load(p); i.colorspace_settings.name = 'Non-Color'; w, h = i.size; a = np.empty(w * h * 4, F); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h, w, 4)[::-1, :, :3].copy()

import time
only = ARG['only'].split(',') if 'only' in ARG else NAMES
for nm in only:
    t0 = time.time(); c, m, r, h, (sx, sy) = globals()[nm](); T = TILE[nm]; gx, gy = slope(h, T); gx, gy = gx + sx, gy + sy; l = 1 / np.sqrt(1 + gx * gx + gy * gy); n = np.stack([gx * l, gy * l, l], 2); n = small(n); n /= np.linalg.norm(n, axis=2, keepdims=True) + 1e-9
    span = max(abs(np.percentile(h, .5)), abs(np.percentile(h, 99.5)), .1); save(os.path.join(OUT, f'{nm}-color.png'), srgb(small(c))); save(os.path.join(OUT, f'{nm}-normal.png'), n * .5 + .5); save(os.path.join(OUT, f'{nm}-data.png'), np.stack([small(m), small(np.broadcast_to(r, (W, W)).astype(F)), np.clip(.5 + small(h) / span * .5, 0, 1)], 2))
    print(f'[surface] {nm} {time.time() - t0:.1f} s, colour {small(c).mean((0, 1)).round(3)}, mask {m.mean():.2f}, rough {np.mean(r):.2f}, height +-{span:.1f} mm', flush=True)
look(only)
