# Draws carved and painted ornament as pictures: R = height of the relief, G = where gold leaf lies, B = dark outline or shadow line.
# All drawn by code: scrolls with leaves, rosettes, a compass star, lettering. Metres; blender -b -P blender/intro_ornament.py shows them.
import numpy as np, math, os, sys, random
class Board:
    def __init__(self, w, h, px=.0007): self.w, self.h, self.px = w, h, px; self.nx, self.ny = int(w / px), int(h / px); self.H = np.zeros((self.ny, self.nx), 'f4'); self.G = np.zeros_like(self.H); self.D = np.zeros_like(self.H)
    def win(self, x0, x1, y0, y1):
        a, b = max(0, int((x0 + self.w / 2) / self.px)), min(self.nx, int((x1 + self.w / 2) / self.px) + 2); c, d = max(0, int((y0 + self.h / 2) / self.px)), min(self.ny, int((y1 + self.h / 2) / self.px) + 2)
        if a >= b or c >= d: return None
        X = (np.arange(a, b) + .5) * self.px - self.w / 2; Y = (np.arange(c, d) + .5) * self.px - self.h / 2; return slice(c, d), slice(a, b), X[None], Y[:, None]
    def stroke(self, pts, r, h=1., groove=0., gold=1., flat=0.):
        """A rounded ridge along points with its own width at each. groove: a cut along the middle (leaf veins)."""
        P = np.asarray(pts, 'f4'); n = len(P); r = np.broadcast_to(np.asarray(r, 'f4'), (n,))
        for i in range(n - 1):
            (ax, ay), (bx, by) = P[i], P[i + 1]; ra, rb = max(r[i], 1e-5), max(r[i + 1], 1e-5); m = max(ra, rb) + self.px; w = self.win(min(ax, bx) - m, max(ax, bx) + m, min(ay, by) - m, max(ay, by) + m)
            if not w: continue
            sy, sx, X, Y = w; dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy + 1e-12; t = np.clip(((X - ax) * dx + (Y - ay) * dy) / L, 0, 1); q = np.hypot(X - ax - dx * t, Y - ay - dy * t); rr = ra + (rb - ra) * t; k = np.clip(1 - (q / rr) ** 2, 0, 1); z = np.sqrt(k)
            if flat: z = np.minimum(1, z / flat)
            if groove: z = z * (1 - groove * np.exp(-(q / (rr * .16)) ** 2))
            z = z * h * np.clip(rr / .011, .35, 1.25); np.maximum(self.H[sy, sx], z, out=self.H[sy, sx]); np.maximum(self.G[sy, sx], np.clip((rr - q) / self.px / 1.5, 0, 1) * gold, out=self.G[sy, sx])
    def dot(self, x, y, r, h=1., gold=1.): self.stroke([(x, y), (x + 1e-4, y)], r, h, gold=gold)
    def leaf(self, x, y, a, L, bend=.8, w=.2, h=1., side=1):
        """Acanthus leaf: a veined blade that bends as it grows, with pairs of smaller lobes and a curled tip."""
        n = 36; p = [(x, y)]; t = a; ts = [a]
        for i in range(n): t += bend * side / n * (.5 + 1.2 * i / n); p.append((p[-1][0] + math.cos(t) * L / n, p[-1][1] + math.sin(t) * L / n)); ts.append(t)
        q = np.linspace(0, 1, n + 1); r = L * w * .62 * (np.sin(np.pi * np.clip(q, .015, .995) ** .8) ** .9) + .0004
        if L > .034:
            for k, z in ((.16, .30), (.36, .34), (.56, .27)):
                for s in (-1, 1):
                    i = int(k * n); m = 14; c = [p[i]]; tt = ts[i] + s * 1.05; LL = L * z
                    for j in range(m): tt -= s * .75 / m; c.append((c[-1][0] + math.cos(tt) * LL / m, c[-1][1] + math.sin(tt) * LL / m))
                    u = np.linspace(0, 1, m + 1); self.stroke(c, LL * .27 * np.sin(np.pi * np.clip(u, .03, .985) ** .75) + .0004, h * .8, groove=.45)
        self.stroke(p, r, h, groove=.5)
    def rosette(self, x, y, r, n=8, a0=0., h=1.):
        for i in range(n): a = a0 + i / n * 6.283; self.leaf(x + math.cos(a) * r * .22, y + math.sin(a) * r * .22, a, r * .8, 0, .34, h * .9)
        self.dot(x, y, r * .28, h * 1.3)
    def scroll(self, x, y, r, a0, d, turns=1.55, th=.0085, leaves=6, h=1., flower=True):
        n = int(60 * turns); q = np.linspace(0, 1, n); a = a0 + d * q * turns * 6.283; rr = r * (1 - .80 * q ** .9); p = np.stack([x + np.cos(a) * rr, y + np.sin(a) * rr], 1); self.stroke(p, th * (1 - .5 * q), h)
        self.stroke(p, th * .34 * (1 - .5 * q), h * 1.25)                                    # a fine bead along the stem
        for i in range(leaves):
            k = int((.05 + i / leaves * .62) * n); t = a[k] + d * (math.pi / 2 + (-.55)); L = r * (.62 - .055 * i); self.leaf(p[k, 0], p[k, 1], t, L * .8, 1.0, .25, h * .95, d)
            if i % 2 == 0: self.leaf(p[k, 0], p[k, 1], a[k] + math.pi + d * -.7, L * .42, .8, .26, h * .8, -d)
        if flower: self.rosette(x, y, r * .27, 7, a0, h)
        else: self.dot(p[-1, 0], p[-1, 1], th * 1.5, h * 1.2)
        return p
    def beads(self, x0, x1, y, r, h=.7):
        n = int((x1 - x0) / (r * 2.35))
        for i in range(n): self.dot(x0 + (i + .5) * (x1 - x0) / n, y, r, h)
    def star(self, x, y, R_, n=8, inner=.30, h=1., a0=math.pi / 2, second=.62):
        """Compass star with facets: each point has a light and a dark side, carved as a ridge."""
        w = self.win(x - R_, x + R_, y - R_, y + R_); sy, sx, X, Y = w; X = X - x; Y = Y - y; q = np.hypot(X, Y); a = np.arctan2(Y, X) - a0; Z = np.zeros_like(q)
        for k in range(n):
            rad = R_ * (1 if k % 2 == 0 else second); b = a - k / n * 6.283; b = (b + math.pi) % 6.283 - math.pi; u, v = q * np.cos(b), np.abs(q * np.sin(b)); wd = rad * inner * np.clip(1 - u / rad, 0, 1) * np.clip(u / (rad * .16), 0, 1) * .55; Z = np.maximum(Z, np.where((u > 0) & (v < wd), (1 - v / np.maximum(wd, 1e-6)) * np.clip(wd / .012, .3, 1.4), 0))
        self.H[sy, sx] = np.maximum(self.H[sy, sx], Z * h); self.G[sy, sx] = np.maximum(self.G[sy, sx], (Z > 0).astype('f4'))
    def letters(self, s, size, x=0, y=0, gold=1.):
        """Hand-lettered look: flat gold with a dark drop line below and to the left."""
        import bpy
        cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size; cu.space_character = 1.16; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 6; cu.offset = size * .008; ob = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ob); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.calc_loop_triangles(); V = np.array([v.co[:2] for v in me.vertices]); M = np.zeros_like(self.H); base = V[:, 1].min()
        # serifs: short strokes would need a font of their own, so the letters flare out towards top and bottom instead
        hgt = np.ptp(V[:, 1]); mid = V[:, 1].mean()
        for t in me.loop_triangles:
            a, b, c = (V[i] + (x, y) for i in t.vertices); w = self.win(min(a[0], b[0], c[0]), max(a[0], b[0], c[0]), min(a[1], b[1], c[1]), max(a[1], b[1], c[1]))
            if not w: continue
            sy, sx, X, Y = w; e = lambda p, q: (q[0] - p[0]) * (Y - p[1]) - (q[1] - p[1]) * (X - p[0]); k = np.sign(e(a, b)); A, B, C = e(a, b), e(b, c), e(c, a); M[sy, sx] = np.maximum(M[sy, sx], (((A >= -1e-9) & (B >= -1e-9) & (C >= -1e-9)) | ((A <= 1e-9) & (B <= 1e-9) & (C <= 1e-9))).astype('f4'))
        bpy.data.objects.remove(ob); grow = lambda m, k: m if k <= 0 else grow(np.maximum.reduce([m, np.roll(m, 1, 0), np.roll(m, -1, 0), np.roll(m, 1, 1), np.roll(m, -1, 1)]), k - 1)
        k = max(1, int(.0022 / self.px)); sh = np.zeros_like(M)
        for i in range(1, k * 3): sh = np.maximum(sh, np.roll(np.roll(M, -i, 0), -i, 1))
        self.D = np.maximum(self.D, np.maximum(sh, grow(M, k)) * (1 - M)); self.G = np.maximum(self.G, M * gold); self.H = np.maximum(self.H, M * .10)
    def frame(self, m, r, h=.8):
        a, b = self.w / 2 - m, self.h / 2 - m; self.stroke([(-a, -b), (a, -b), (a, b), (-a, b), (-a, -b)], r, h)
    def image(self, name):
        import bpy
        for _ in range(2): self.H = (self.H * 4 + np.roll(self.H, 1, 0) + np.roll(self.H, -1, 0) + np.roll(self.H, 1, 1) + np.roll(self.H, -1, 1)) / 8
        a = np.ones((self.ny, self.nx, 4), 'f4'); a[..., 0] = np.clip(self.H / 1.6, 0, 1); a[..., 1] = self.G; a[..., 2] = self.D; i = bpy.data.images.new(name, self.nx, self.ny, alpha=False, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(a.ravel()); i.update(); i.pack(); return i
    def height(self, x, y):
        """Relief at places in metres (arrays), for real displacement."""
        i = np.clip((np.asarray(x) + self.w / 2) / self.px - .5, 0, self.nx - 1.001); j = np.clip((np.asarray(y) + self.h / 2) / self.px - .5, 0, self.ny - 1.001); a, b = i.astype(int), j.astype(int); f, g = i - a, j - b; H = self.H
        return H[b, a] * (1 - f) * (1 - g) + H[b, a + 1] * f * (1 - g) + H[b + 1, a] * (1 - f) * g + H[b + 1, a + 1] * f * g

def frieze(L=4.2, h=.21, gap=1.62):
    """Long carved board for the sleigh's side: a wavy vine with a scroll in every bend, and an empty field in the middle for the name board."""
    b = Board(L, h, .0008); r = h * .345; step = r * 2.28
    for side in (-1, 1):
        x = side * (gap / 2 + r * 1.15); i = 0; pts = [(side * (gap / 2 + .008), -.02)]
        while abs(x) < L / 2 - r * 1.1:
            s = 1 if i % 2 == 0 else -1; k = 1 - .035 * i; b.scroll(x, s * -.004, r * k, math.pi / 2 * s + (math.pi if side < 0 else 0) * 0 + (math.pi * .5 * side * -1 * s), -side * s, leaves=6, flower=i % 3 != 2)
            jx = x + side * step / 2; b.leaf(jx - side * .012, s * h * .20, (0 if side > 0 else math.pi) + side * s * .55, .085, 1.5, .2, .9, -side * s); b.leaf(jx + side * .012, -s * h * .20, (math.pi if side > 0 else 0) + side * s * .55, .085, 1.5, .2, .85, -side * s); b.dot(jx, 0, .0085, 1.1); b.dot(jx, .024 * s, .005); b.dot(jx, -.024 * s, .005)
            x += side * step; i += 1
        end = x - side * step + side * r * 1.15
        q = np.linspace(0, 1, 60); xs = side * (gap / 2 + .02) + (end - side * (gap / 2 + .02)) * q; b.stroke(np.stack([xs, np.cos((xs - side * (gap / 2 + r * 1.15)) / step * math.pi) * h * .36 * side], 1), .0062, .75)
        for j in range(5): b.leaf(end + side * .01, 0, (0 if side > 0 else math.pi) + (j - 2) * .5, .11 - abs(j - 2) * .022, (j - 2) * .15, .16, 1.)
    for y in (-1, 1): b.beads(-L / 2, L / 2, y * (h / 2 - .008), .0052, .55)
    return b
def crest(w=1.7, h=.86):
    """Painted centre piece for front and back: star, laurel and scrolls on both sides."""
    b = Board(w, h, .0012); b.star(0, 0, h * .43, 16, .30, .9, second=.60); b.stroke([(math.cos(a) * h * .20, math.sin(a) * h * .20) for a in np.linspace(0, 6.284, 90)], .0065, .8); b.dot(0, 0, .035, 1.2)
    for s in (-1, 1):
        b.scroll(s * w * .225, h * .20, .150, -math.pi * .5 + s * .5, s, 1.6, .0125, 7); b.scroll(s * w * .215, -h * .17, .115, math.pi * .5 - s * .3, -s, 1.55, .011, 6); b.scroll(s * w * .385, h * .02, .135, math.pi * (1 if s > 0 else 0), -s, 1.6, .0115, 7)
        t = np.linspace(0, 1, 50); arc = np.stack([s * (.20 + .42 * t * w / 1.7), -h * .36 + .10 * t ** 2 * h + .02 * np.sin(t * 9)], 1); b.stroke(arc, .006 * (1 - t * .6) + .001, .8)
        for i in range(7): k = 4 + i * 6; a = math.atan2(*(arc[k + 1] - arc[k])[::-1]); [b.leaf(arc[k, 0], arc[k, 1], a + j * .75, .058 - i * .004, j * -.5, .3, .85) for j in (-1, 1)]
    return b
def board(w=1.52, h=.165):
    b = Board(w, h, .0006); b.frame(.011, .0065, .9); b.frame(.021, .0022, .4); b.letters('NORTH POLE GUARD', .118, 0, .002)
    for s in (-1, 1): b.rosette(s * (w / 2 - .055), 0, .030, 8)
    return b
if __name__ == '__main__':
    import bpy
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); out = sys.argv[-1]
    for n, b in (('frieze', frieze()), ('crest', crest()), ('board', board())):
        gx, gy = np.gradient(b.H * .008, b.px)[::-1]; L = np.clip(.55 - gx * .5 + gy * .6, 0, 1); a = np.ones((b.ny, b.nx, 4), 'f4'); g = b.G[..., None]; a[..., :3] = (np.array([.35, .02, .03]) * (1 - g) + np.array([.95, .68, .25]) * g) * (L[..., None] * 1.6) * (1 - .85 * b.D[..., None] * (1 - g)); i = bpy.data.images.new(n, b.nx, b.ny); i.pixels.foreach_set(a.ravel()); i.filepath_raw = f'{out}/orn-{n}.png'; i.file_format = 'PNG'; i.save(); print(n, b.nx, b.ny)
