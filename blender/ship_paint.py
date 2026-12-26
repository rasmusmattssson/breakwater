# Paints texture sheets for the ship from heights, photo materials and causes: water runs down, edges chip, corners hold dirt.
# Only numpy (Blender's own Python has it); imported by ship_sheets.py. Sheets are square, `M` metres wide, row 0 is the top. Heights in millimetres.
import numpy as np, subprocess, os, struct, zlib, time
HERE = os.path.dirname(os.path.abspath(__file__)); T0 = time.time()
def log(*a): print('[%.1fs]' % (time.time() - T0), *a, flush=True)
def hexc(h): return np.array([(h >> s & 255) / 255 for s in (16, 8, 0)], np.float32)
def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, k): return a + (b - a) * (k[..., None] if np.ndim(k) == 2 and (np.ndim(a) in (1, 3) or np.ndim(b) in (1, 3)) else k)
grey = lambda a: a @ np.array([.3, .59, .11], np.float32)

class Sheet:
    """One sheet being painted: colour, height, roughness and a mask (paint that may be tinted, metal or glow, see ship_sheets.py)."""
    def __init__(s, n, metres, seed=1):
        s.n, s.M, s.px, s.seed = n, metres, n / metres, seed
        y, x = np.mgrid[0:n, 0:n].astype(np.float32); s.x, s.y = (x + .5) / s.px, metres - (y + .5) / s.px
        s.c = np.zeros((n, n, 3), np.float32); s.h = np.zeros((n, n), np.float32); s.r = np.full((n, n), .5, np.float32); s.m = np.ones((n, n), np.float32); s.shade = np.ones((n, n), np.float32)
        f = np.fft.fftfreq(n) * n; s.fx, s.fy = np.meshgrid(f, f); s.photos = {}; s.stop = None # stop: rows where running water starts afresh (borders between parts)
    # --- patterns that repeat at the edges
    def cloud(s, size, power=2.2, seed=0, sx=1., sy=1.):
        """Uneven pattern 0..1, about `size` patches per metre; sx, sy stretch it."""
        k = size * s.M; r = np.hypot(s.fx * sx, s.fy * sy); a = np.where((s.fx != 0) | (s.fy != 0), (r ** 2 + k ** 2) ** (-power / 2), 0)
        q = np.fft.ifft2(a * np.fft.fft2(np.random.default_rng(seed + s.seed * 1000).normal(size=(s.n, s.n)))).real.astype(np.float32); lo, hi = np.percentile(q[::7, ::7], [2, 98]); return np.clip((q - lo) / (hi - lo), 0, 1)
    def blur(s, a, metres, my=None):
        k = metres * s.M; g = 1 / s.M; q = np.exp(-2 * (np.pi * g) ** 2 * ((s.fx * metres) ** 2 + (s.fy * (metres if my is None else my)) ** 2)); return np.fft.ifft2(np.fft.fft2(a) * q).real.astype(np.float32)
    def run(s, a, metres, seed=0, wander=.012):
        """Water carries it down: every spot leaves a trail that thins out over about `metres`; neighbouring columns run differently far."""
        g = np.random.default_rng(seed + 77 + s.seed * 1000); far = np.clip(s.cloud(9, 1.6, seed + 5, 1, 60)[0] * 1.5 + .25, .2, 1.8) * metres; k = np.exp(-1 / (far * s.px)).astype(np.float32); out = np.empty_like(a); q = np.zeros(s.n, np.float32)
        for turn in range(2):
            for i in range(s.n):
                if s.stop is not None: q = np.where(s.stop[i], 0, q)
                q = np.maximum(q * k, a[i]); out[i] = q
        w = (s.blur(s.cloud(2.2, 2.4, seed + 6), .03) - .5) * 2 * wander * s.px; col = (np.arange(s.n)[None, :] + np.round(w).astype(int)) % s.n; return np.take_along_axis(out, col, 1)
    def cells(s, step, jitter=.8, seed=0):
        """Distance to the nearest of points on a loose grid (metres), and a number 0..1 for each."""
        k = int(round(s.M / step)); st = s.M / k; g = np.random.default_rng(seed + 31 + s.seed * 1000); p = g.random((k, k, 2)) * jitter + (1 - jitter) / 2; v = g.random((k, k)); gx, gy = s.x / st, s.y / st; ix, iy = np.floor(gx).astype(int), np.floor(gy).astype(int); best = np.full((s.n, s.n), 9., np.float32); who = np.zeros((s.n, s.n), np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                a, b = (ix + dx) % k, (iy + dy) % k; d = np.hypot(ix + dx + p[b, a, 0] - gx, iy + dy + p[b, a, 1] - gy).astype(np.float32); t = d < best; best = np.where(t, d, best); who = np.where(t, v[b, a], who)
        return best * st, who
    def rects(s, count, seed, w=(.4, 1.1), h=(.25, .7), ragged=.03):
        """Patches somebody rolled on: how far inside one each spot is (metres, below 0 outside) and a number 0..1 for the patch."""
        g = np.random.default_rng(seed + s.seed * 1000); out = np.full((s.n, s.n), -9., np.float32); who = np.zeros((s.n, s.n), np.float32); rag = (s.cloud(9, 1.6, seed + 1, 1, 8) - .5) * ragged * 2 + (s.cloud(40, 1.5, seed + 2) - .5) * ragged * .5
        for _ in range(count):
            cx, cy = g.random(2) * s.M; hw, hh = g.uniform(*w) / 2, g.uniform(*h) / 2; dx = np.abs(s.x - cx); dy = np.abs(s.y - cy); d = np.minimum(hw - np.minimum(dx, s.M - dx) + rag, hh - np.minimum(dy, s.M - dy) + rag * .5); t = d > out; out = np.where(t, d, out); who = np.where(t, g.random(), who)
        return out, who
    def photo(s, name, kind, metres, dx=0., dy=0., flip=False):
        """A photo material at its real size, repeated over the sheet. metres: size of one tile, a whole part of the sheet."""
        key = (name, kind, metres)
        if key not in s.photos:
            q = int(round(metres * s.px)); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'photo', name, kind + '.jpg'), '-vf', f'scale={q}:{q}:flags=area,format=rgb24', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
            s.photos[key] = np.frombuffer(raw, np.uint8).reshape(q, q, 3).astype(np.float32) / 255
        a = s.photos[key]; a = a[:, ::-1] if flip else a; k = int(round(s.M / metres)); a = np.tile(a, (k, k, 1)); return np.roll(a, (int(dy * s.px), int(dx * s.px)), (0, 1))
    # --- from height to light
    def normal(s):
        k = s.px / 2000; gx, gy = (np.roll(s.h, -1, 1) - np.roll(s.h, 1, 1)) * k, (np.roll(s.h, 1, 0) - np.roll(s.h, -1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); return -gx / l, -gy / l
    def ao(s, k=1.):
        o = np.ones((s.n, s.n), np.float32)
        for m in (.006, .02, .06): o -= np.clip((s.blur(s.h, m) - s.h) / (m * 1000), 0, .6) * k * 1.1
        return np.clip(o, .15, 1)
    def hollow(s, m=.008): return np.clip((s.blur(s.h, m) - s.h) / (m * 1000) * 6, 0, 1)
    def proud(s, m=.006): return np.clip((s.h - s.blur(s.h, m)) / (m * 1000) * 6, 0, 1)
    def save(s, out, name, normals=1.):
        nx, ny = s.normal(); A = s.ao() * s.shade; os.makedirs(out, exist_ok=True)
        png(f'{out}/{name}-color.png', s.c); png(f'{out}/{name}-orm.png', np.stack([A, s.r, s.m], -1)); png(f'{out}/{name}-normal.png', np.stack([nx * normals * .5 + .5, ny * normals * .5 + .5, np.clip(1 - .5 * (nx * nx + ny * ny), 0, 1)], -1)); log('saved', name, 'mean', (s.c.mean((0, 1)) * 255).astype(int).tolist(), 'rough %.2f' % s.r.mean())

def png(path, a):
    b = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); h, w = b.shape[:2]; raw = np.concatenate([np.zeros((h, 1), np.uint8), b.reshape(h, -1)], 1).tobytes(); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 1)) + ch(b'IEND', b''))
