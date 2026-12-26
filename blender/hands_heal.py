# Repairs the hands' pictures after baking: in the deep folds between the fingers a few dots catch the wrong side of the glove.
# Those are islands of leather in the cloth (or the other way round) and dots whose relief points sideways out of nowhere; they are filled from around them.
#   blender -b --factory-startup -P blender/hands_heal.py [-- look]        reads and writes blender/out/hands-*.png; look: only lists what it finds
import bpy, sys, os, numpy as np
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); NAMES = ('zone', 'normal', 'mask', 'surface'); LOOK = 'look' in sys.argv

def load(n):
    i = bpy.data.images.load(os.path.join(OUT, f'hands-{n}.png')); i.colorspace_settings.name = 'Non-Color'; a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); return i, a.reshape(i.size[1], i.size[0], 4)
def islands(m):
    """Joined-up areas of a yes/no picture: [(size, rows, columns)]."""
    runs, up, prev = [], [], []
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for y in range(m.shape[0]):
        d = np.diff(np.concatenate([[0], m[y].view(np.int8), [0]])); a, b = np.flatnonzero(d == 1), np.flatnonzero(d == -1); now = []
        for p, q in zip(a.tolist(), b.tolist()): now.append(len(runs)); up.append(len(runs)); runs.append((y, p, q))
        i = j = 0
        while i < len(prev) and j < len(now):
            u, v = runs[prev[i]], runs[now[j]]
            if u[1] < v[2] and v[1] < u[2]: up[root(prev[i])] = root(now[j])
            if u[2] < v[2]: i += 1
            else: j += 1
        prev = now
    g = {}
    for i, r in enumerate(runs): g.setdefault(root(i), []).append(r)
    return [(sum(q - p for _, p, q in r), r) for r in g.values()]
def grow(m, n):
    for _ in range(n): k = m.copy(); k[1:] |= m[:-1]; k[:-1] |= m[1:]; k[:, 1:] |= m[:, :-1]; k[:, :-1] |= m[:, 1:]; m = k
    return m

if __name__ == '__main__':
    P = {n: load(n) for n in NAMES}; Z, N = P['zone'][1], P['normal'][1]; s = Z.shape[0] / 2048; bad = np.zeros(Z.shape[:2], bool); half = Z.shape[0] // 2; stray = bad.copy()    # the glove fills the lower half
    glove = np.zeros_like(bad); glove[:half, :Z.shape[1] * 27 // 64 * 2 // 1] = True
    thread = grow(P['mask'][1][..., 1] > .62, max(1, round(2 * s)))
    tests = {'leather': (Z[..., 0] > .5) & glove, 'cloth': (Z[..., 0] <= .5) & (Z[..., 1] <= .5) & (Z[..., 2] <= .5) & glove, 'sideways': (N[..., 2] < .62) & glove}
    for name, m in tests.items():
        if name == 'cloth': m = m & ~thread                                          # stitches are islands on purpose
        found = [(c, r) for c, r in islands(m) if c < {'leather': 1500, 'cloth': 900, 'sideways': 1e9}[name] * s * s and (name != 'sideways' or c > 4)]
        for c, r in sorted(found, key=lambda x: -x[0])[:22] if LOOK else []: print('[%s] %d dots at %d,%d' % (name, c, np.mean([(p + q) / 2 for _, p, q in r]), Z.shape[0] - np.mean([y for y, _, _ in r])))
        print('[%s] %d places, %d dots' % (name, len(found), sum(c for c, _ in found)))
        for c, r in found:
            for y, p, q in r: bad[y, p:q] = True; stray[y, p:q] |= name == 'leather' and c > 100 * s * s
    if not LOOK:
        bad = grow(bad, max(2, round(3 * s))) & glove & ~(thread & ~grow(bad, 1)) | grow(stray, round(14 * s)) & glove       # a big stray piece brings its own stitches along
        for n, (i, a) in P.items():
            left = bad.copy(); a = a.copy()
            while left.any():                                                      # from the rim inwards, each dot becomes the average of its finished neighbours
                w = np.zeros(a.shape[:2], np.float32); t = np.zeros_like(a); ok = ~left
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)): k = np.roll(ok, (dy, dx), (0, 1)); w += k; t += np.roll(a, (dy, dx), (0, 1)) * k[..., None]
                now = left & (w > 0); a[now] = t[now] / w[now][:, None]; left &= ~now
            i.pixels.foreach_set(a.ravel()); i.filepath_raw = os.path.join(OUT, f'hands-{n}.png'); i.file_format = 'PNG'; i.save()
        print('[heal] %d dots filled' % bad.sum())
