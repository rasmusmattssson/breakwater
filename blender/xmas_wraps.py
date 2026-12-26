# Presents, bows and the tarpaulin that turns a container into a present. Built on the film's kit (intro_bake.py, intro_surfaces.py), which this file only reads.
#   bash tools/turn.sh bash blender/xmas_wraps.sh 2048            (add: draft, only=gifts or only=tarp, shape = models only)
# Baked are only the things every print shares: folds, creases, worn edges, shade. The print itself, its colours and the colour of the ribbon are chosen per present in the game (src/world/wraps.js),
# from a second map that says where on the sheet a point lies: _PRINT = metres on the sheet, + 100 x kind (0 paper, 1 tarpaulin, 2 tape, 3 ribbon, 4 rope, 5 brass).
# Metres, X right, Y forward, Z up. Parts: g0..g5 (sizes in SIZES), bow (0.36 m wide), bigbow (1.9 m), tarp (fits a 20 foot container); each also as <name>lite.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_bake; TMP = intro_bake.TMP = os.path.join(HERE, 'out', 'xmas'); os.makedirs(TMP, exist_ok=True)  # a folder of our own: other sessions bake a set called gifts too
import intro_surfaces as IS
A = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(A.get('size', 2048)); ONLY = A.get('only')
bpy.ops.wm.read_factory_settings(use_empty=True)
SIZES = [(.62, .57, .96), (.52, .53, .52), (.50, .57, .42), (.70, .44, .70), (.40, .28, .50), (1.1, 1.1, 1.1)]     # wide, high, deep
KIND = dict(paper=0, tarp=1, tape=2, band=3, velvet=3, hemp=4, brass=5)
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(p, f, seed_=0., oct_=3): return arr([noise.fractal(Vector((q[0] * f + seed_, q[1] * f + seed_ * .37, q[2] * f)), 1., 2.1, oct_) for q in p])
def ridge(p, f, seed_=0.): return 1 - np.abs(fbm(p, f, seed_, 2)) * 2
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def dist_along(p): return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(arr(p), axis=0), axis=1))])

# ---------- surfaces: colour is not used, blue of the second picture is wear (white fibre, rubbed print) ----------
def creased(s, soft, hard, fine, depth):
    """Buckles, places that were crumpled into flat facets, a few sharp creases. -> normal, lines"""
    zone = s.ramp(s.add(s.noise(2.7, 4., .6, 11), s.mul(s.edge, .12), s.mul(s.corner, .20)), .50, .70); f1 = s.cells(hard, s.P, 'F1', warp=.8)[0]; f2 = s.cells(hard * 2.3, s.P, 'F1', warp=.8)[0]; c1 = s.cells(hard, s.P, warp=.8); l1 = s.mul(s.inv(s.ramp(c1, .0, .03)), zone, s.ramp(s.noise(5., 4., .6, 12), .50, .62))
    pull = s.noise(1., 3., .5, 13, s.P, (3., 17., 3.)); h = s.add(s.mul(s.noise(soft, 3., .45, 1), .9), s.mul(pull, .35), s.mul(s.add(s.mul(f1, .6), s.mul(f2, .22)), zone), s.mul(s.noise(fine, 3., .5, 3), .035)); return s.bump(s.add(h, s.mul(l1, .05)), depth, None, 1.), l1
def paper(s):
    n, lines = creased(s, 6., 8., 60., .013); n2, n3 = s.noise(26., 6., .65, 2), s.noise(170., 4., .65, 4); rub = s.ramp(s.add(s.mul(s.edge, .85), s.mul(s.sub(n2, .5), .9), s.mul(s.sub(n3, .5), .5)), .42, .72); wear = s.max(rub, s.mul(lines, s.ramp(s.add(n2, s.mul(n3, .3)), .50, .80), .5)); tear = s.mul(s.ramp(s.noise(13., 5., .7, 8), .735, .75), 1.)
    return s.done(s.mix(s.col(0x888888), s.col(0xffffff), wear), s.add(.34, s.mul(lines, .16), s.mul(wear, .34), s.mul(n2, .12)), s.max(wear, tear), n)
def tape(s): n = s.noise(90., 4., .6, 1); b = s.ramp(s.noise(150., 2., .5, 3), .60, .68); return s.done(s.col(0xbbbbbb), s.add(.16, s.mul(n, .22)), s.mul(b, .8), s.bump(s.add(n, s.mul(b, .6)), .0025, None, .8))
def tarp(s):
    """Coated cloth: old fold lines from the packet, rubbed corners, water marks."""
    q = lambda c, w: s.op('ABSOLUTE', s.sub(s.op('FRACT', s.op('DIVIDE', c, w)), .5)); n1, n2, n3 = s.noise(1.6, 5., .6, 1), s.noise(9., 6., .65, 2), s.noise(60., 4., .65, 3); gx, gy = s.add(s.s, s.mul(s.sub(n2, .5), .03)), s.add(s.t, s.mul(s.sub(n2, .5), .03)); line = s.max(s.ramp(q(gx, .92), .484, .4995), s.ramp(q(gy, .78), .484, .4995)); line = s.mul(line, s.ramp(n1, .30, .52))
    c = s.cells(2.3, s.P, warp=1.2); f1 = s.cells(2.0, s.P, 'F1', warp=.9)[0]; l1 = s.mul(s.inv(s.ramp(c, 0., .03)), s.ramp(s.noise(1.9, 4., .6, 12), .52, .64)); stretch = s.noise(1., 4., .55, 5, s.P, (7., 7., 1.1)); h = s.add(s.mul(stretch, .55), s.mul(n2, .30), s.mul(line, .16), s.mul(f1, s.ramp(s.noise(1.4, 4., .6, 14), .44, .62), .45), s.mul(l1, .03), s.mul(n3, .030))
    wear = s.ramp(s.add(s.mul(s.edge, .7), s.mul(line, .45), s.mul(l1, .15), s.mul(s.sub(n2, .5), .8), s.mul(s.sub(n3, .5), .7)), .45, .80); return s.done(s.mix(s.col(0x888888), s.col(0xffffff), wear), s.add(.42, s.mul(wear, .25), s.mul(n2, .16)), wear, s.bump(h, .060, None, 1.))
def band(s, deep=.004): a = s.photo('crepe_satin', scale=1.4, bump=1.1); f = s.grain(4., 70., 4., 4); n = s.noise(18., 5., .6, 2); hem = s.mul(s.ramp(s.op('ABSOLUTE', s.t), .0, .001), 1.); return s.done(s.col(0x999999), s.add(.26, s.mul(n, .20), s.mul(f, .10)), s.ramp(s.add(s.mul(s.edge, .8), s.mul(s.sub(n, .5), .9)), .55, .85), s.bump(s.add(f, s.mul(n, .5)), deep, a['normal'], .8))
def velvet(s): a = s.photo('velour_velvet', scale=2.2, bump=1.4); f = s.grain(1.3, 14., 4., 4); n, n3 = s.noise(5., 5., .6, 2), s.noise(200., 3., .7, 3); press = s.ramp(s.noise(3.3, 5., .6, 7), .46, .62); return s.done(s.col(0x999999), s.add(.62, s.mul(press, -.16), s.mul(n3, .14)), s.mul(s.ramp(s.add(s.mul(s.edge, .7), s.mul(s.sub(n, .5), .9)), .55, .9), .6), s.bump(s.add(s.mul(f, .8), s.mul(press, -.35), s.mul(n3, .06)), .016, a['normal'], .85))
def hemp(s): y = s.op('SINE', s.add(s.mul(s.s, 700.), s.op('DIVIDE', s.t, .003))); f = s.grain(60., 900., 4., 2); return s.done(s.col(0x999999), s.v(.86), s.ramp(f, .4, .8), s.bump(s.add(s.mul(y, .5), f), .0016, None, .9))
def brass(s): n = s.noise(120., 5., .65, 2); return s.done(s.col(0x999999), s.add(.24, s.mul(n, .4)), s.ramp(n, .55, .7), s.bump(n, .0006, None, .8))
SURF = dict(paper=paper, tape=tape, tarp=tarp, band=band, velvet=velvet, hemp=hemp, brass=brass)

def facing(o, d):
    """An open sheet shows only one side: this one looks towards d."""
    n = sum((p.normal * p.area for p in o.data.polygons), Vector()); d = Vector(d)
    if n.dot(d) < 0: o.data.flip_normals()
    return o
# ---------- cloth bands ----------
def strap(path, side, out, width, thick, mat, nf=5, lift=None, cut=0., w=1., **k):
    """Flat band along points. side, out: directions across and up. lift(s 0..1 along, x -.5...5 across) -> metres. cut: depth of the swallow tail at the end."""
    p = arr([list(q) for q in path]); n = len(p); side, out = (nrm(np.broadcast_to(arr(x), (n, 3)) + 0.) for x in (side, out)); w = np.broadcast_to(arr(width), (n,)); x = np.linspace(-.5, .5, nf); s = np.linspace(0, 1, n); z = np.stack([lift(np.full(nf, u), x) if lift else 0 * x for u in s]); d = nrm(np.gradient(p, axis=0)); e = thick / 2 * (1 - (2 * x) ** 8 * .6)
    f = p[:, None] + side[:, None] * (x[None] * w[:, None])[..., None] + out[:, None] * (z + e)[..., None]; b = p[:, None] + side[:, None] * (x[None] * w[:, None])[..., None] + out[:, None] * (z - e)[..., None]
    if cut: c = (np.abs(2 * x) - 1)[None] * cut * sstep(.72, 1., s)[:, None]; f, b = f + d[:, None] * c[..., None], b + d[:, None] * c[..., None]
    W = w.max(); return grid(np.concatenate([f, b[:, ::-1]], 1), mat, dist_along(p), np.concatenate([x * W, W + .004 + (x + .5) * W, [2 * W + .008]]), charts=[0, nf, 2 * nf], **k)
def bow(part, W, mat, tails, w, nf=7, rows=17):
    """Loops that come out of a knot in pleats, open wide and fall a little. W: whole width."""
    L = W * .54; bw = W * .30; pl = bw * .095
    def loop(a, l, rise, tilt, bw_):
        t = np.linspace(.035, .965, rows); u = 2 * math.pi * t; x = l * (1 - np.cos(u)) / 2 * (1 + .06 * np.sin(u)); z = l * .34 * np.sin(u) * (1 - .25 * np.cos(u)) + rise * (1 - np.cos(u)) / 2 * l - l * .10 * ((1 - np.cos(u)) / 2) ** 3; D, Sd = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]); Sd = Sd * math.cos(tilt) + np.array([0, 0, 1]) * math.sin(tilt); c = np.array([0, 0, W * .055])
        p = c + x[:, None] * D + z[:, None] * np.array([0, 0, 1.]); tan = nrm(np.gradient(p, axis=0)); out = nrm(np.cross(tan, Sd)); wd = bw_ * (.30 + .70 * np.sin(math.pi * t) ** .75); ph = R.random() * 6
        lift = lambda s, q: pl * ((1 - np.sin(math.pi * (.035 + .93 * s))) ** 1.3 * 2.0 * np.cos(q * 3 * 6.283 + ph) + .55 * np.sin(q * 6.283 * 1.1 + ph + s * 5) * np.sin(math.pi * s) + .35 * np.sin(s * 23 + q * 5 + ph))
        return strap(p, Sd, out, wd, W * .006, mat, nf, lift)
    for a, l, rise, tilt, k in ((.10, L, .10, .16, 1.), (math.pi - .06, L * 1.03, .06, -.14, 1.), (.95, L * .66, .42, .30, .8), (math.pi + .85, L * .70, .38, -.24, .8), (-.92, L * .60, .48, .10, .74)): S_.add(loop(a, l, rise, tilt, bw * k), part, w=w, sharp=0)
    for a, l in tails:
        t = np.linspace(0, 1, rows); D, Sd = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]); ph = R.random() * 6; p = np.stack([D[0] * l * t + Sd[0] * W * .05 * np.sin(t * 4 + ph) * t, D[1] * l * t + Sd[1] * W * .05 * np.sin(t * 4 + ph) * t, W * .050 * (1 - t) ** 2 + W * .012 + W * .030 * np.abs(np.sin(t * 7.5 + ph)) * sstep(0, .3, t)], 1)
        lift = lambda s, q, ph=ph: pl * ((1 - s) ** 2.5 * 1.6 * np.cos(q * 3 * 6.283 + ph) + .4 * np.sin(q * 6 + s * 9 + ph)); out = nrm(np.cross(np.gradient(p, axis=0), Sd)); S_.add(strap(p, Sd, out, bw * (.42 + .50 * sstep(0, .35, t)), W * .006, mat, nf, lift, cut=bw * .42), part, w=w, sharp=0)
    a = np.linspace(-.6, math.pi + .6, 11); p = np.stack([0 * a, np.cos(a) * W * .058, W * .040 + np.sin(a) * W * .072], 1); S_.add(strap(p, (1, 0, 0), np.stack([0 * a, np.cos(a), np.sin(a)], 1), bw * (.52 + .06 * np.sin(a * 3)), W * .010, mat, 7, lambda s, q: pl * (.9 * np.cos(q * 3.4 * 6.283 + s * 2) + 1.2 * (1 - (2 * q) ** 2))), part, w=w, sharp=0)

# ---------- a present ----------
def ring_rect(a, b, r, n):
    """Points round a rectangle with rounded corners. -> places (N x 2), outward directions"""
    P_, N_ = [], []
    for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for q in (0, 45, 90): t = math.radians(a0 + q); c = np.array([math.cos(t), math.sin(t)]); P_.append(np.array([sx * (a - r), sy * (b - r)]) + c * r); N_.append(c)
        nx = {(1, -1): (1, 1), (1, 1): (-1, 1), (-1, 1): (-1, -1), (-1, -1): (1, -1)}[(sx, sy)]; e = np.array([nx[0] * (a - r), nx[1] * (b - r)]) + N_[-1] * r; s = P_[-1]
        for i in range(1, n): P_.append(s + (e - s) * i / n); N_.append(N_[-1] if i == n else c)
    return arr(P_), arr(N_)
def present(part, w, h, d, k):
    big = w > 1; z0 = h / 2; sc = max(w, h, d); dents = [(nr.choice([-1, 1], 3) * np.array([w / 2, d / 2, h / 2]) * np.where(np.arange(3) == nr.integers(3), nr.uniform(-.6, .8), 1), nr.uniform(.08, .16) * (1.4 if big else 1), nr.uniform(.008, .020)) for _ in range(5)]
    def push(p, n):
        q = p - (0, 0, z0); e = np.sort(np.stack([w / 2 - np.abs(q[:, 0]), d / 2 - np.abs(q[:, 1]), h / 2 - np.abs(q[:, 2])], 1), 1)[:, 1]; o = .006 * sstep(0, .16, e) + fbm(p, 4.5, k * 3.) * .006 * (1.5 if big else 1) * sstep(-.02, .10, e)
        for c, r, m in dents: o -= m * np.clip(1 - np.linalg.norm(q - c, axis=1) / r, 0, 1) ** 1.4
        return p + n * o[:, None]
    c, cn = ring_rect(w / 2, h / 2, .007, 5); m = len(c); ys = [-d / 2, -d / 2 + .003, -d / 2 + .010, *np.linspace(-d / 2 + d * .12, d / 2 - d * .12, 6), d / 2 - .010, d / 2 - .003, d / 2]; ins = [.008, .0025, 0, *[0] * 6, 0, .0025, .008]; rows = []
    for y, i in zip(ys, ins): p = np.c_[c[:, 0] - cn[:, 0] * i, np.full(m, y), c[:, 1] - cn[:, 1] * i + z0]; rows.append(push(p, np.c_[cn[:, 0], np.zeros(m), cn[:, 1]]))
    T = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(c, -1, 0) - c, axis=1))]); st = 7; S_.add(grid(rows, 'paper', arr(ys), T, caps=False, charts=[0, st, 2 * st, 3 * st, m]), part, w=k_big(big), sharp=0)
    f = min(h * .60, w * .46); flip = Matrix.Rotation(math.pi, 4, 'Z')
    def sheet(pt, nu, nv, U, V): g = arr([[pt(i / (nu - 1), j / (nv - 1)) for j in range(nv)] for i in range(nu)]); return facing(grid(g, 'paper', np.linspace(0, U, nu), np.linspace(0, V, nv), closed=False), (0, 1, 0))
    wob_ = lambda x, z: .004 * noise.fractal(Vector((x * 7 + k, z * 7, k * 2.)), 1., 2.1, 3)
    S_.add(sheet(lambda a, b: (-(w / 2 - .006) + (w - .012) * b, d / 2 - .004 + wob_(b * w, a * h) * .7 - .010 * math.exp(-((abs(b - .5) * w - w / 2 + (abs(a - .5) * h)) / .03) ** 2), .006 + (h - .012) * a), 7, 9, h, w), part, copies=[Matrix(), flip], w=k_big(big), sharp=0)
    for up, reach, off in ((1, f, .003), (-1, f * .92, .0065)):                                              # the upper and the lower flap, their sides cut at an angle
        def flap(a, b, up=up, reach=reach, off=off): x = (b - .5) * ((w - .010) - 2 * reach * a * .93); z = (h - .004 - reach * a) if up > 0 else .004 + reach * a; edge = min(1, min(b, 1 - b) * 7, (1 - a) * 5); return (x, d / 2 + off * (a > 0) - .003 * (a == 0) + .005 * math.sin(math.pi * a) * edge + wob_(x + 3, z) * edge, z)
        S_.add(sheet(flap, 6, 9, reach, w), part, copies=[Matrix(), flip], w=k_big(big), sharp=0)
    zt = .004 + f * .92; S_.add(sheet(lambda a, b: ((b - .5) * .065, d / 2 + .0105 + .0008 * math.sin(b * 9), zt - .014 + .028 * a), 3, 5, .028, .065), part, copies=[Matrix(), flip], w=k_big(big) * 1.2, sharp=0).data.materials[0] = material('tape')
    bw = min(.075, max(.034, min(w, d) * .11)) * (1.5 if big else 1)
    for ax, half in ((0, w / 2), (1, d / 2)):                                                                 # the ribbon goes round both ways
        q, qn = ring_rect(half + .0075, h / 2 + .0075, .012, 4); q, qn = np.concatenate([q[-3:], q[:-2]]), np.concatenate([qn[-3:], qn[:-2]]); O = np.zeros((len(q), 3)); N = O.copy(); O[:, ax] = q[:, 0]; O[:, 2] = q[:, 1] + z0; N[:, ax] = qn[:, 0]; N[:, 2] = qn[:, 1]; O += N * (.0022 * ax + .0010); ph = R.random() * 9
        S_.add(strap(O, (0, 1, 0) if ax == 0 else (1, 0, 0), N, bw, .0022, 'band', 5, lambda s, x, ph=ph: .0016 * np.sin(x * 7 + ph + s * 31) + .0020 * np.sin(s * 43 + ph) ** 2), part, w=k_big(big) * 1.2, sharp=0)
k_big = lambda big: .62 if big else 1.

# ---------- the tarpaulin ----------
def tarpaulin():
    L, W, H = 6.06, 2.44, 2.59; a, b = L / 2 + .022, W / 2 + .022; ROPES = (-1.92, 1.92); HEM = .24
    def loop_cols():
        P_, N_, C_ = [], [], []
        for sx, sy, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
            for q in (0, 45, 90): t = math.radians(a0 + q); P_.append((sx * (a - .035) + math.cos(t) * .035, sy * (b - .035) + math.sin(t) * .035)); N_.append((math.cos(t), math.sin(t)))
            long_ = a0 in (0, 180); n = 30 if long_ else 12; s = arr(P_[-1]); e = s.copy(); e[0 if long_ else 1] *= -1
            for i in range(1, n): P_.append(tuple(s + (e - s) * i / n)); N_.append(N_[-1])
        return arr(P_), arr(N_)
    C, CN = loop_cols(); m = len(C); U = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(C, -1, 0) - C, axis=1))]); LONG = np.abs(CN[:, 1]) > .9
    def out_side(x, y, z, u, long_):
        """How far the cloth stands off the steel."""
        q = np.stack([u * 1., z * .0, z * .16], 1); hang = np.clip((H - z) / H, 0, 1); near = np.where(long_, np.minimum(np.abs(np.abs(x) - 1.92) / .55, np.abs(x) / .75), np.abs(y) / .6); tight = sstep(0.06, 1., near) * sstep(.10, .55, np.abs(z - 1.28) + .02); edge = np.where(long_, L / 2 - np.abs(x), W / 2 - np.abs(y))
        d = .012 + .055 * tight * sstep(0, .5, hang * 2) + ridge(q, 1.9, 3.) * .026 * hang ** .8 * (.35 + .65 * tight) + fbm(np.stack([u * 5.2, z * 1.1, z * 0], 1), 1., 9.) * .018 * (.3 + .7 * tight)
        d += .016 * np.sin((edge * .8 + z) * 13) * np.exp(-edge / .35) * hang + .030 * np.sin(u * 4.3 + 1) * np.exp(-(z - HEM) / .30); return np.maximum(d, .002)
    prof = [(.13, H + .030), (.06, H + .029), (.016, H + .018), (.0, H - .012), (0, H - .10), (0, 2.28), (0, 2.02), (0, 1.76), (0, 1.52), (0, 1.28), (0, 1.04), (0, .82), (0, .62), (0, .46), (0, .34), (0, HEM), (.012, HEM - .010), (.030, HEM + .005), (.045, HEM + .07)]; rows = []; V = [0]
    for i, (ins, z) in enumerate(prof):
        x, y = C[:, 0] * (1 - ins / a), C[:, 1] * (1 - ins / b); zz = np.full(m, z); wave = .025 * np.sin(U[:-1] * 3.7) + .015 * np.sin(U[:-1] * 9.1 + 2); zz = zz + wave * sstep(.8, HEM, z); o = out_side(x, y, np.full(m, min(z, H)), U[:-1], LONG) * sstep(H + .02, H - .25, z) if z > HEM - .02 else out_side(x, y, np.full(m, HEM), U[:-1], LONG)
        rows.append(np.stack([x + CN[:, 0] * o, y + CN[:, 1] * o, zz], 1)); V.append(V[-1] + .1)
    # rows run down: the print stands upright, u goes round
    P_ = arr(rows); down = np.concatenate([[0], np.cumsum([math.hypot(p1[0] - p0[0], p1[1] - p0[1]) for p0, p1 in zip(prof, prof[1:])])]); cor = [j for j in range(m) if j in (0, 14 , 0)]; q = grid(P_, 'tarp', -down, U, caps=False, charts=[0, 2 + 12, 2 + 12 + 2 + 30, 2 + 12 + 2 + 30 + 2 + 12, m], maxlen=9.); S_.add(q, 'tarp', w=1., sharp=0)
    nx, ny = 27, 11; X, Y = np.linspace(-1, 1, nx), np.linspace(-1, 1, ny); top = np.zeros((nx, ny, 3)); ia, ib = a * (1 - .13 / a) + .0, b * (1 - .13 / b)
    for i, x in enumerate(X):
        for j, y in enumerate(Y): e = min(1 - abs(x), 1 - abs(y)); top[i, j] = (x * (ia + .006), y * (ib + .006), H + .029 + min(1, e * 6) * (.014 * math.sin(x * ia * 7.5) * .8 - .018 + .020 * noise.fractal(Vector((x * 5, y * 2, 4)), 1., 2.1, 3)))
    S_.add(facing(grid(top, 'tarp', X * ia, Y * ib, closed=False, maxlen=9.), (0, 0, 1)), 'tarp', w=.8, sharp=0)
    def on_side(x, y, z, extra=0.):
        """Point on the cloth of a long (y = +-b) or short side."""
        long_ = np.abs(np.abs(y) - b) < 1e-6; n = np.stack([np.where(long_, 0, np.sign(x)), np.where(long_, np.sign(y), 0), 0 * x], 1); u = np.interp(np.arange(len(x)), np.arange(len(x)), [U[int(np.argmin((C[:, 0] - xx) ** 2 + (C[:, 1] - yy) ** 2))] for xx, yy in zip(x, y)]); o = out_side(x, y, np.minimum(z, H), u, long_) * sstep(H + .02, H - .25, z) + extra; return np.stack([x, y, z], 1) + n * o[:, None], n
    for sx in (-1, 1):                                                                                     # what is left over at the corners is folded flat against the long side
        for sy in (-1, 1):
            g = [];
            for z in np.linspace(H - .06, HEM + .02, 12): t = (H - z) / H; f = np.linspace(0, 1, 6); x = sx * (a - .02 - f * (.06 + .52 * t)); p, n = on_side(x, np.full(6, sy * b), np.full(6, z), .010 + .030 * np.sin(math.pi * f) * t + .012 * (f == 1) * 0); p[-1, 1] -= sy * .022; g.append(p)
            g = arr(g); g = g if sx * sy < 0 else g[:, ::-1]; S_.add(facing(grid(g, 'tarp', -np.linspace(0, H - .3, 12), np.linspace(0, .58, 6), closed=False, maxlen=9.), (0, sy, 0)), 'tarp', w=.9, sharp=0)
    def over(x0, off, half=0.):
        z = np.array([HEM + .02, .45, .7, 1., 1.28, 1.55, 1.9, 2.2, 2.42, 2.53]); (s1, n1), (s2, n2) = (max((on_side(np.full(len(z), x0 + dx), np.full(len(z), yy), z, off) for dx in ((-half, 0, half) if half else (0,))), key=lambda q: np.abs(q[0][:, 1]).sum()) for yy in (-b, b)); s1[:, 0] = s2[:, 0] = x0; y = np.linspace(-b + .06, b - .06, 9); t = np.stack([np.full(9, x0), y, H + .030 + off + 0 * y], 1); e1, e2 = np.array([[x0, -b + .010, H + .018 + off]]), np.array([[x0, b - .010, H + .018 + off]]); up = np.array([[0, 0, 1.]])
        return np.concatenate([s1, e1, t, e2, s2[::-1]]), np.concatenate([n1, nrm(n1[:1] + up), np.repeat(up, 9, 0), nrm(n2[:1] + up), n2[::-1]])
    p, n = over(0., .024, .2); S_.add(strap(p, (1, 0, 0), n, .46, .008, 'velvet', 7, lambda s, x: .010 * np.sin(x * 8 + s * 17) + .008 * np.sin(s * 41 + x * 3)), 'tarp', w=1., sharp=0)
    k = np.concatenate([np.arange(0, m), [0]]); cx, cy = C[k, 0], C[k, 1]; mid = 1.28 + .03 * np.sin(U[:-1][k] * 1.1); xs = np.linspace(-.5, .5, 7); front, back = [], []
    for x in xs: z = mid + x * .40; o = np.stack([out_side(cx, cy, z + dz, U[:-1][k], LONG[k]) for dz in (-.03, 0, .03)]).max(0) + .012 - .006 * (abs(x) > .45) + .006 * np.sin(x * 9 + U[:-1][k] * 9); front.append(np.stack([cx + CN[k, 0] * o, cy + CN[k, 1] * o, z], 1)); back.append(np.stack([cx + CN[k, 0] * (o - .008), cy + CN[k, 1] * (o - .008), z], 1))
    S_.add(grid(np.stack(front + back[::-1], 1), 'velvet', U, np.concatenate([xs * .4, .41 + (xs + .5) * .4, [.83]]), charts=[0, 7, 14], maxlen=6.), 'tarp', w=1., sharp=0)
    for x0 in ROPES: p, n = over(x0, .012); S_.add(pipe(curve(p)(np.linspace(0, 1, 34)), .0125, 'hemp', seg=6, maxlen=4.), 'tarp', w=.8, sharp=0)
    ey = turned([(-.002, .013), (.002, .014), (.006, .019), (.006, .024), (.002, .031), (-.002, .032)], 'brass', seg=10); Ms = []; lace = []; j = 0; n_ = 46
    for i in range(n_):
        u = (i + .5) / n_ * U[-1]; j = int(np.searchsorted(U, u)) % m; j0 = (j - 1) % m; t = (u - U[j - 1 if j else m - 1]) / max(1e-6, (U[j] if j else U[-1]) - U[j - 1 if j else m - 1]); c = C[j0] + (C[j] - C[j0]) * t; nn = nrm((CN[j0] + CN[j])[None])[0]; z = HEM + .055 + .025 * math.sin(u * 3.7) + .015 * math.sin(u * 9.1 + 2); o = float(out_side(arr([c[0]]), arr([c[1]]), arr([z]), arr([u]), arr([abs(nn[1]) > .9]))[0]); q = np.array([c[0] + nn[0] * (o + .006), c[1] + nn[1] * (o + .006), z]); Ms.append(at(q, (nn[0], nn[1], 0), R.random() * 6)); lace += [q + (nn[0] * .012, nn[1] * .012, 0)]; u2 = (i + 1.) / n_ * U[-1]; j = int(np.searchsorted(U, u2)) % m; lace.append(np.array([C[j][0] + CN[j][0] * .012, C[j][1] + CN[j][1] * .012, .085 + .01 * math.sin(i * 5)]))
    S_.add(ey, 'tarp', copies=Ms, w=3.); lace = arr(lace + lace[:1]); S_.add(grid(np.stack([lace + (0, 0, .0085), lace + np.c_[nrm(np.c_[lace[:, :2]]) * .0085, 0 * lace[:, :1]], lace - (0, 0, .0085), lace - np.c_[nrm(np.c_[lace[:, :2]]) * .0085, 0 * lace[:, :1]]], 1), 'hemp', dist_along(lace), np.arange(5) * .0125, maxlen=2., caps=False), 'tarp', w=.8, sharp=0)

# ---------- together ----------
def finish(st):
    """One object per part with two maps: the picture, and the place on the sheet of paper."""
    away = {q: Matrix.Translation((5. * i, 0, 0)) for i, q in enumerate(dict.fromkeys(q['part'] for q in st.items))} if st.name == 'gifts' else {}      # side by side, or the small ones would be baked in the dark inside the big ones
    for q in st.items:
        if away: T = away[q['part']]; q['o'].data.transform(T); q['copies'] = [T @ c @ T.inverted() for c in q['copies']]
    every = bake_set(st, SURF, SIZE, near=.05, edge=.010 if st.name == 'gifts' else .03, far=.35); parts = {}
    for o, part in every:
        if away: o.data.transform(away[part].inverted())
        me = o.data; k = KIND[me.materials[0].name.split('.')[0]]; g = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers['g'].data.foreach_get('uv', g); g[0::2] += k * 100; me.uv_layers['g'].data.foreach_set('uv', g); o.hide_render = False; me.materials[0] = material('wrap-' + st.name)
        for n in ('gb', 'gw', 'o'): me.uv_layers.remove(me.uv_layers[n])
        if 'rnd' in me.attributes: me.attributes.remove(me.attributes['rnd'])
        parts.setdefault(part, []).append(o)
    return [join(v, k) for k, v in parts.items()]
def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_skins=False, export_image_format='NONE', export_vertex_color='NONE', export_tangents=False, export_texcoords=True)
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n])
    for me in J['meshes']:
        for p in me['primitives']: p['attributes']['_PRINT'] = p['attributes'].pop('TEXCOORD_1')
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); rest = raw[20 + n:]; open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 20 + len(j) + len(rest)) + struct.pack('<I', len(j)) + b'JSON' + j + rest); pack_glb(path)
seed(12); objs = []
if ONLY in (None, 'gifts'):
    S_ = Set('gifts')
    for i, (w, h, d) in enumerate(SIZES): present(f'g{i}', w, h, d, i + 1)
    bow('bow', .36, 'band', ((-.55, .20), (math.pi + .45, .22)), 1.1); bow('bigbow', 1.9, 'velvet', ((-.62, 1.30), (math.pi + .50, 1.42), (-1.15, .95)), .34, nf=9, rows=21); objs += finish(S_)
if ONLY in (None, 'tarp'): S_ = Set('tarp'); tarpaulin(); objs += finish(S_)
lite = [q for o in objs for q in lighter([o], .105 if o.name.split('.')[0] == 'bow' else .22)]
for a, b in zip(objs, lite): b.name = b.data.name = a.name.split('.')[0] + 'lite'; log(a.name, tris(a), 'triangles, light', tris(b))
export(os.path.join(TMP, f'xmas-wraps{"-" + ONLY if ONLY else ""}.glb'), objs + lite)
