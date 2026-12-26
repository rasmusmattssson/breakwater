# The port gate, its wall and watchtowers, and four presents: real boards, cast concrete, rusty steel, folded paper, satin ribbon.
#   bash tools/turn.sh blender -b --factory-startup -P blender/intro_things.py -- [size=2048] [only=gifts|gate] [draft] [shape]    -> blender/out/gate.glb, gifts.glb, pictures of the same names
# Metres, X right, Y forward (away from the woods), Z up. Every part is made at its own spot and moved to the origin at the end. src/intro/props.js puts them together.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_surfaces as IS
from photo import node, vec
OPT = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(OPT.get('size', 2048)); ONLY = OPT.get('only', ''); reset(); bpy.context.scene.unit_settings.scale_length = 1; seed(52); rng = np.random.default_rng(5)
def nz(x, y, z=0., f=1., s=0.): return arr([noise.noise(Vector((a * f + s * 7.7, b * f + s * 3.1, c * f))) for a, b, c in zip(np.ravel(np.broadcast_to(x, np.shape(x))), np.ravel(np.broadcast_to(y, np.shape(x))), np.ravel(np.broadcast_to(z, np.shape(x))))]).reshape(np.shape(x))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: arr(v) / np.linalg.norm(v)
class Yard:
    """Parts that stand apart from each other while they are baked."""
    def __init__(s, name, gap): s.set, s.at, s.gap = Set(name), {}, gap
    def add(s, part, objs, copies=None, w=1., sharp=40, loose=None):
        if part not in s.at: s.at[part] = Vector((len(s.at) * s.gap, 0, 0))
        w *= dict(door=1.5, lintel=1.35, pillarB=.75, rubble=.8, tower=.8).get(part, 1.); T = Matrix.Translation(s.at[part]); objs = objs if isinstance(objs, (list, tuple)) else [objs]
        for o in objs: s.set.add(o, copies=[T @ (m if isinstance(m, Matrix) else Matrix(m)) for m in (copies or [Matrix()])], part=part, sharp=sharp, w=w)
def block(x, y, z, w, d, h, mat, chip=.03, step=.5, seed_=0., bev=.03):
    """A cast block, middle (x, y, z): soft uneven edges with pieces broken off."""
    out = []; n = lambda L: max(2, int(L / step) + 1)
    ring = []; hw, hd = w / 2, d / 2; a = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    for (x0, y0), (x1, y1) in zip(a, a[1:] + a[:1]): L = math.hypot(x1 - x0, y1 - y0); k = n(L); ring += [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) for t in [bev / L, *[(i / k) for i in range(1, k)], 1 - bev / L]]
    zs = np.unique(np.concatenate([[-h / 2, -h / 2 + bev], np.linspace(-h / 2 + bev, h / 2 - bev, n(h) + 1), [h / 2 - bev, h / 2]])); R_ = arr(ring); rows = []
    for zz in zs:
        k = 1 if abs(zz) < h / 2 - bev * .5 else 1 - bev / max(hw, hd); q = R_ * k; e = np.minimum(np.abs(np.abs(q[:, 0]) - hw), np.abs(np.abs(q[:, 1]) - hd)) * 0 + (np.minimum(hw - np.abs(q[:, 0]), hd - np.abs(q[:, 1])) + np.maximum(hw - np.abs(q[:, 0]), hd - np.abs(q[:, 1]))); c = np.exp(-(e / .10) ** 2); b = np.maximum(0, nz(q[:, 0] + x, q[:, 1] + y, zz + z, 2.3, seed_) - .12) * chip * 9 * c; q = q * (1 - b / max(hw, hd))[:, None]; rows.append(np.c_[q[:, 0] + x, q[:, 1] + y, np.full(len(q), zz + z)])
    P_ = arr(rows); T = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(R_, -1, 0) - R_, axis=1))]); return grid(P_, mat, zs + z, T, closed=True, maxlen=9.)
def flat(x, z, y): return lambda u, v: np.stack([x + v, np.full(np.shape(u), y) if np.ndim(y) == 0 else y, z + u], -1)                      # upright board: runs up, faces the woods
def lying(x, z, y): return lambda u, v: np.stack([x + u, np.full(np.shape(u), y), z + v], -1)
def board(surf, L, w, th, mat, nu=9, **k):
    o = plank(surf, np.linspace(0, L, nu), -w / 2, w / 2, th, mat, side=1, bev=min(.008, th * .3), **k); return o
def angle_iron(a, b, w, mat='iron', up=(0, 0, 1)): t = .10; return pipe([a, tuple(lerp(p, q, .5) for p, q in zip(a, b)), b], w, mat, section=[(-1, -1), (1, -1), (1, -1 + 2 * t), (-1 + 2 * t, -1 + 2 * t), (-1 + 2 * t, 1), (-1, 1)], up=up)
def bolt(r=.03): return turned([(0, r * 1.5), (r * .25, r * 1.5), (r * .3, r), (r * .8, r * .95), (r * 1.0, r * .7), (r * 1.0, 0)], 'iron', 6)
def snow(x0, x1, y0, y1, z, h, seed_, n=9, m=9):
    n, m = int(n * 1.7), int(m * 1.5)
    """Snow that lies on a ledge, thick in the middle, hanging over a little."""
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'); X, Y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * v; e = np.minimum(np.minimum(u, 1 - u) * n / 2.2, np.minimum(v, 1 - v) * m / 2.2); k = np.clip(e, 0, 1) ** .5; Z = z + h * k * (1 + .9 * nz(X, Y, 0, .55, seed_) + .28 * nz(X, Y, 0, 1.4, seed_)) - .05 * (e < .01); X = X + (e < .01) * .03 * nz(X, Y, 1, 5., seed_); q = grid(np.stack([X, Y, Z], -1), 'snowcap', np.linspace(0, abs(x1 - x0), n), np.linspace(0, abs(y1 - y0), m), closed=False, maxlen=9.)
    if q.data.polygons[len(q.data.polygons) // 2].normal.z < 0: q.data.flip_normals()
    return q
def garland(a, b, sag, n, r=.075):
    p = [arr(a) + (arr(b) - arr(a)) * t - np.array([0, 0, sag * 4 * t * (1 - t)]) for t in np.linspace(0, 1, n)]; sec = [((1.25 if i % 2 else .55) * math.cos(i / 14 * 6.283), (1.25 if i % 2 else .55) * math.sin(i / 14 * 6.283)) for i in range(14)]; return p, pipe(p, r * (1 + .35 * np.sin(np.arange(n) * 2.4)), 'needles', section=sec, turn=2.2)
def bulb(m): return turned([(-.05, .018), (-.02, .02), (0, .035), (.04, .042), (.075, .03), (.09, 0)], m, 9)
def hang(p): return Matrix.Translation(Vector(p)) @ Matrix.Rotation(math.pi, 4, 'X')
def letters(s, size, depth):
    o = text(s, size, depth, 'cream')
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])                # a letter brings a map of its own that covers the whole picture
    return dress(o)
GATE, GIFT = Yard('gate', 16.), Yard('gifts', 1.6)
if ONLY != 'gifts':
    G = GATE.add
    # ---------- pillar: cast in boards, steel on its corners, a lit slit, a lamp on top
    def pillar(part, top=9.):
        G(part, [block(0, 0, top / 2, 4, 4, top, 'concrete', .05, .55, 1), block(0, 0, .5, 4.7, 4.7, 1.0, 'concrete', .09, .6, 2)], sharp=50)
        for s in (-1, 1): G(part, block(s * 1.55, -2.1, .5 + (top - .9) / 2, .5, .4, top - 1.6, 'concrete', .05, .5, 3 + s), sharp=50); G(part, pipe([(s * 2.02, -2.02, 1.0), (s * 2.02, -2.02, 3.4)], .11, 'hazard', section=[(-1, 1), (-1, -1), (1, -1), (1, -.86), (-.86, -.86), (-.86, 1)] if s > 0 else [(1, 1), (1, -1), (-1, -1), (-1, -.86), (.86, -.86), (.86, 1)]))
        for i in range(5): G(part, board(lying(-1.28, 1.42 + i * .235, -2.05 - .004 * (i % 2)), 2.56, .222, .05, 'hazard', 7))
        G(part, bolt(.028), [at((x, -2.10, 1.42 + i * .235), (0, -1, 0), i) for i in range(5) for x in (-1.18, 1.18)])
    pillar('pillar'); G('pillar', block(0, 0, 8.75, 4.5, 4.5, .62, 'concrete', .07, .6, 5), sharp=50)
    G('pillar', [pipe([(-.85, -2.06, 5.1), (.85, -2.06, 5.1)], .10, 'iron', section=[(-2.6, -.8), (-2.6, .8), (-2.1, .8), (-2.1, -.3), (2.1, -.3), (2.1, .8), (2.6, .8), (2.6, -.8)]), board(lying(-.8, 5.1, -2.05), 1.6, .30, .02, 'lampWarm', 3), pipe([(0, 1.2, 9.0), (0, 1.2, 12.2)], .05, 'iron', 8)])
    G('pillar', [turned([(-.18, .2), (-.16, .26), (.10, .30), (.16, .30), (.16, .26)], 'iron', 20)], [at((0, -1.75, 9.62), (0, -1, -.18))]); G('pillar', turned([(.13, .25), (.17, .16), (.18, 0)], 'lampWarm', 20), [at((0, -1.75, 9.62), (0, -1, -.18))]); G('pillar', bulb('lampRed'), [Matrix.Translation((0, 1.2, 12.2)) @ Matrix.Scale(2.2, 4)])
    G('pillar', [snow(-2.3, 2.3, -2.3, 2.3, 9.05, .34, 3, 11, 11), snow(-2.9, 2.9, -3.3, -1.95, .0, .8, 8, 13, 7), snow(-2.4, 2.4, -2.42, -1.98, 1.0, .15, 4, 13, 5)], sharp=0)
    for z in (6.6,): p, q = garland((-2.05, -2.12, z), (2.05, -2.12, z), .35, 22); G('pillar', q, sharp=0, w=.7); [G('pillar', bulb('lampRed' if i % 2 else 'lampWarm'), [hang(p[2 + i * 3] + np.array([0, -.08, -.05]))]) for i in range(6)]
    # ---------- one leaf of the gate, hinge at the left: boards between steel, braces, big bolts, a wreath
    def door(part, bent=None):
        O = []; add = lambda o, c=None, w=1.: O.append((o, c, w)); xs = np.linspace(-4.18, -.22, 14)
        for i, (a, b) in enumerate(zip(xs[:-1], xs[1:])): z0, z1 = .12 + R.random() * .06, 5.86 + R.random() * .10; add(board(flat((a + b) / 2, z0, -.02 - R.random() * .02), z1 - z0, b - a - .008 - R.random() * .008, .07, 'gatewood', 14))
        for z in (.45, 2.95, 5.5): add(pipe([(-4.30, -.10, z), (-2.2, -.10, z), (-.10, -.10, z)], .13, 'gatesteel', section=[(-1, .25), (-1, -.55), (1, -.55), (1, .25), (.86, .25), (.86, -.40), (-.86, -.40), (-.86, .25)], up=(0, 0, 1)))
        for x in (-4.30, -.10): add(pipe([(x, -.06, .10), (x, -.06, 3), (x, -.06, 5.95)], .11, 'gatesteel', section=[(-1, -1), (1, -1), (1, 1), (-1, 1)], up=(1, 0, 0)))
        for z0, z1 in ((.62, 2.78), (3.12, 5.34)): add(pipe([(-4.15, -.12, z0), (-2.2, -.12, (z0 + z1) / 2), (-.25, -.12, z1)], .085, 'gatesteel', section=[(-1, .3), (-1, -.4), (1, -.4), (1, .3)], up=(0, 0, 1)))
        add(bolt(.032), [at((x, -.175, z + d), (0, -1, 0), x * 5) for z in (.45, 2.95, 5.5) for x in np.linspace(-4.05, -.35, 13) for d in (-.06, .06)]); add(bolt(.045), [at((x, -.165, z), (0, -1, 0), z) for x in (-4.30, -.10) for z in np.linspace(.4, 5.7, 9)])
        for z in (1.1, 3.0, 4.9): add(pipe([(-4.42, -.08, z - .22), (-4.42, -.08, z + .22)], .085, 'iron', 12)); add(board(lying(-4.42, z, -.19), 1.25, .15, .03, 'iron', 4))
        for i in range(4): add(board(lying(-3.9, .98 + i * .23, -.205), 3.4, .215, .03, 'hazard', 7))
        c = arr((-2.2, -.30, 4.15)); ring = [c + np.array([math.cos(a) * .62, 0, math.sin(a) * .62]) for a in np.linspace(0, 6.283, 34)]; sec = [((1.3 if i % 2 else .6) * math.cos(i / 16 * 6.283), (1.3 if i % 2 else .6) * math.sin(i / 16 * 6.283)) for i in range(16)]; add(pipe(ring, .15 * (1 + .22 * np.sin(np.arange(34) * 2.4)), 'needles', section=sec, turn=1.6, caps=False), None, .8)
        add(bulb('lampWarm'), [at(c + np.array([math.cos(a) * .62, -.14, math.sin(a) * .62]), (0, -1, 0)) for a in np.arange(5) / 5 * 6.283]); add(bulb('lampRed'), [at(c + np.array([math.cos(a) * .62, -.14, math.sin(a) * .62]), (0, -1, 0)) for a in np.arange(5) / 5 * 6.283 + .63])
        for s in (-1, 1): add(ribbon([c + np.array([0, -.2, -.62]), c + np.array([s * .22, -.27, -.40]), c + np.array([s * .40, -.22, -.52]), c + np.array([s * .24, -.20, -.72]), c + np.array([0, -.2, -.62])], .13, (0, -1, 0), 'velvetbow')); add(ribbon([c + np.array([0, -.2, -.62]), c + np.array([s * .12, -.22, -.95]), c + np.array([s * .24, -.18, -1.30])], .13, (0, -1, 0), 'velvetbow'))
        for o, cc, w in O:
            if bent: cc = cc or [Matrix()]
            G(part, o, cc, w)
    def ribbon(pts, w, face, mat, n=18):
        p = curve(pts)(np.linspace(0, 1, n)); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; f_ = arr(face); side = np.cross(d, f_); side /= np.linalg.norm(side, axis=1)[:, None] + 1e-9; rows = np.stack([p + side * w * k - f_ * .02 * (1 - (2 * k) ** 2) * -1 for k in np.linspace(-.5, .5, 5)], 1); S_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); o = grid(rows, mat, S_, np.linspace(-w / 2, w / 2, 5), closed=False); return thick(o, .006)
    door('door')
    # ---------- the beam over the gate with the name of the port
    G('lintel', [pipe([(-4.6, 0, 6.75), (0, 0, 6.75), (4.6, 0, 6.75)], .42, 'gatesteel', section=[(-1, -.6), (-1, .6), (-.86, .6), (-.86, .10), (.86, .10), (.86, .6), (1, .6), (1, -.6), (.86, -.6), (.86, -.10), (-.86, -.10), (-.86, -.6)], up=(0, 0, 1))]); G('lintel', bolt(.03), [at((x, -.26, z), (0, -1, 0), x) for x in np.linspace(-4.3, 4.3, 26) for z in (6.36, 7.14)])
    for i in range(4): G('lintel', board(lying(-3.55, 7.42 + i * .29, -.34 - .006 * (i % 2)), 7.1, .278, .06, 'signwood', 11))
    for x in (-3.2, 0, 3.2): G('lintel', angle_iron((x, -.27, 6.9), (x, -.27, 8.5), .05))
    G('lintel', mapped(letters('PORT GATE 7', .82, .02), lambda c: Vector((c.x, -.43 - c.z, 7.84 + c.y))), sharp=30, w=1.5); G('lintel', snow(-3.6, 3.6, -.50, -.16, 8.42, .20, 6, 21, 5), sharp=0); G('lintel', snow(-4.5, 4.5, -.28, .28, 7.15, .16, 7, 21, 5), sharp=0)
    p, q = garland((-4.3, -.5, 6.5), (4.3, -.5, 6.5), .55, 40, .09); G('lintel', q, sharp=0, w=.7); [G('lintel', bulb('lampRed' if i % 2 else 'lampWarm'), [hang(p[2 + i * 3] + np.array([0, -.08, -.05]))]) for i in range(12)]
    # ---------- six metres of wall: cast panels between posts, wire, snow
    G('wall', [block(0, 0, 2.05, 5.62, .42, 4.1, 'concrete', .05, .7, 11), block(-2.98, 0, 2.15, .52, .68, 4.3, 'concrete', .06, .7, 12), block(0, 0, .25, 5.7, .8, .5, 'concrete', .06, .8, 13)], sharp=50)
    for z in (1.5, 2.9): G('wall', block(0, -.23, z, 5.5, .10, .16, 'concrete', .03, .8, z), sharp=50)
    for x in (-2.98, 0, 2.9): G('wall', angle_iron((x, 0, 4.1), (x, -.38, 4.85), .035))
    t = np.linspace(0, 1, 97); G('wall', pipe(np.stack([lerp(-3, 3, t), -.10 + np.cos(t * 62.83) * .30, 4.62 + np.sin(t * 62.83) * .30], 1), .016, 'iron', 3), w=.5)
    for k in (.2, .55): G('wall', pipe([(-3, -.19 * k * 2, 4.1 + .75 * k * 1.3), (0, -.19 * k * 2, 4.08 + .75 * k * 1.3), (3, -.19 * k * 2, 4.1 + .75 * k * 1.3)], .010, 'iron', 3), w=.5)
    G('wall', [snow(-3.05, 3.05, -.30, .30, 4.10, .17, 9, 17, 5), snow(-3.1, 3.1, -1.25, -.18, -.02, .72, 10, 15, 7)], sharp=0)
    p, q = garland((-3, -.34, 3.95), (3, -.34, 3.95), .32, 30, .06); G('wall', q, sharp=0, w=.6); [G('wall', bulb('lampRed' if i % 2 else 'lampWarm'), [hang(p[2 + i * 3] + np.array([0, -.07, -.04]))]) for i in range(9)]
    # ---------- watchtower, 12 m to the floor: angle iron, a cabin of boards, a tin roof with snow
    H = 12.; c4 = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; leg = lambda i, z: (c4[i][0] * lerp(1.75, 1.25, z / H), c4[i][1] * lerp(1.75, 1.25, z / H), z)
    for i in range(4):
        G('tower', angle_iron(leg(i, 0), leg(i, H), .10)); j = (i + 1) % 4
        for z0, z1 in ((.3, 3.2), (3.2, 6.1), (6.1, 9.0), (9.0, 11.9)): G('tower', [angle_iron(leg(i, z0), leg(j, z1), .045), angle_iron(leg(j, z0), leg(i, z1), .045), angle_iron(leg(i, z1), leg(j, z1), .055)])
        G('tower', block(leg(i, 0)[0], leg(i, 0)[1], .2, .7, .7, .5, 'concrete', .05, .4, i), sharp=50)
    for s in (-1, 1): G('tower', pipe([(s * .22, -1.95, 0), (s * .22, -1.45, H + .9)], .022, 'iron', 6), w=.6)
    G('tower', pipe([(-.22, 0, 0), (.22, 0, 0)], .016, 'iron', 5), [Matrix.Translation((0, lerp(-1.95, -1.45, z / (H + .9)), z)) for z in np.arange(.4, H + .8, .34)], w=.5)
    for i in range(9): G('tower', board(lambda u, v, x=-1.52 + i * .38: np.stack([x + v, -1.6 + u, np.full(np.shape(u), H + .06)], -1), 3.2, .365, .06, 'gatewood', 5))
    for i in range(4):                                                              # boarded sides up to the breast, posts, open above
        M_ = Matrix.Rotation(i * math.pi / 2, 4, 'Z')
        for k in range(9): z1 = 1.12 + R.random() * .05; o = board(flat(-1.42 + k * .355, H + .06, -1.52 - R.random() * .02), z1, .338, .035, 'towerwood', 6); G('tower', o, [M_])
        G('tower', [board(lying(-1.6, H + 1.18, -1.57), 3.2, .15, .06, 'gatewood', 6), pipe([(-1.48, -1.48, H), (-1.48, -1.48, H + 2.55)], .075, 'gatewood', section=[(-1, -1), (1, -1), (1, 1), (-1, 1)])], [M_])
    X = np.linspace(-2.0, 2.0, 65); Yv = np.linspace(-2.1, 2.1, 7); cor = np.sin(X * 6.283 / .16) * .022
    for s in (-1, 1): rows = np.stack([np.stack([X, np.full(65, s * y), H + 3.25 - y * .36 + cor + .02 * nz(X, X * 0 + y, 0, 1.7, 4)], -1) for y in np.linspace(0, 2.1, 6)], 0); o = grid(rows, 'tin', np.linspace(0, 2.2, 6), X, closed=False, maxlen=9.); (o.data.flip_normals() if o.data.polygons[9].normal.z < 0 else None); G('tower', thick(o, .012), sharp=60)
    sn = lambda s: grid(np.stack([np.stack([X[::4] * .98, np.full(17, s * y), H + 3.25 - y * .36 + (.02 if y in (0,) else 0) + (0 if e in (0, 5) else 1) * (.16 + .10 * nz(X[::4], X[::4] * 0 + y, 0, 1.4, 5 + s)) * np.r_[.15, np.ones(15), .15]], -1) for e, y in enumerate((.0, .12, .6, 1.2, 1.75, 2.0))], 0), 'snowcap', np.linspace(0, 2, 6), X[::4], closed=False, maxlen=9.)
    for s in (-1, 1): o = sn(s); (o.data.flip_normals() if o.data.polygons[30].normal.z < 0 else None); G('tower', o, sharp=0)
    G('tower', turned([(-.30, .16), (-.26, .27), (.12, .34), (.20, .36), (.20, .31)], 'iron', 22), [at((0, -1.45, H + 1.62), (0, -1, -.25))]); G('tower', turned([(.17, .30), (.21, .2), (.23, 0)], 'lampWarm', 22), [at((0, -1.45, H + 1.62), (0, -1, -.25))]); G('tower', pipe([(0, -1.45, H + 1.15), (0, -1.45, H + 1.45)], .05, 'iron', 8))
    # ---------- after the bombs: a stump with bare iron, blocks, a leaf torn from its hinges (the same door, bent in the game)
    def ragged(z): return lambda c: Vector((c.x * (1 - .04 * max(0, noise.noise(c * 1.7))), c.y * (1 - .04 * max(0, noise.noise(c * 1.9))), min(c.z, z + 1.1 * noise.noise(Vector((c.x * .55, c.y * .55, 3.3))) + .35 * noise.noise(c * 2.1) + .25 * c.x)))
    o = block(0, 0, 2.6, 4, 4, 5.2, 'charred', .10, .26, 21); G('pillarB', mapped(o, ragged(3.4)), sharp=35); G('pillarB', block(0, 0, .5, 4.7, 4.7, 1.0, 'charred', .12, .5, 22), sharp=50)
    for i in range(15): a = R.random() * 6.28; r = 1.2 + R.random() * .6; x, y = math.cos(a) * r, math.sin(a) * r; z = 2.7 + .25 * x; G('pillarB', pipe([(x, y, z), (x + R.uniform(-.1, .1), y + R.uniform(-.1, .1), z + .9), (x * 1.15 + R.uniform(-.4, .4), y * 1.15 + R.uniform(-.4, .4), z + 1.3 + R.random() * .7)], .022, 'iron', 6), w=.6)
    G('pillarB', snow(-2.9, 2.9, -3.3, -1.95, .0, .5, 8, 13, 7), sharp=0)
    for i in range(26):
        s_ = .22 + 1.0 * R.random() ** 2.2; o = block(0, 0, 0, s_ * R.uniform(.7, 1.5), s_ * R.uniform(.7, 1.3), s_ * R.uniform(.5, 1.), 'charred', .22, s_ * .28, i * 1.3, s_ * .06); mapped(o, lambda c, k=i: c * (1 + .28 * noise.noise(c * 1.6 / s_ + Vector((k, 0, 0))))); a, r = R.random() * 6.28, 2.9 * R.random() ** .6; G('rubble', o, [Matrix.Translation((math.cos(a) * r * 1.3, math.sin(a) * r * .8, .10 + s_ * .22 + max(0, 1.1 - r) * .7)) @ Euler((R.random() * 6, R.random() * 6, R.random() * 6)).to_matrix().to_4x4()], sharp=35)
    for i in range(7): a = R.random() * 6.28; G('rubble', pipe([(0, 0, 0), (.3, .1, .6), (.2 + R.random() * .5, .3, 1.2)], .02, 'iron', 5), [Matrix.Translation((math.cos(a) * 1.4, math.sin(a) * 1., .2)) @ Matrix.Rotation(a * 3, 4, 'Z') @ Matrix.Rotation(R.uniform(-.7, .7), 4, 'X')], w=.6)
    for i in range(6): G('rubble', board(flat(0, 0, 0), R.uniform(.8, 1.9), .26, .06, 'burntwood', 7), [Matrix.Translation((R.uniform(-2.6, 2.6), R.uniform(-1.8, 1.), .25 + R.random() * .5)) @ Euler((R.uniform(.9, 1.7), R.uniform(-.4, .4), R.random() * 6)).to_matrix().to_4x4()])
if ONLY != 'gate':
    def loop(pts, w, mat, up, n=26, wav=.0): return None
    def box_paper(part, w, h, l, mat, crush=(), seed_=0.):
        """Paper wound round a box and folded at both ends. The sheet runs on over every edge, so the print does too."""
        hw, hh = w / 2, h / 2; k = 11; ring = []; r = .007
        for (x0, z0), (x1, z1) in zip([(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh)], [(hw, -hh), (hw, hh), (-hw, hh), (-hw, -hh)]): L = math.hypot(x1 - x0, z1 - z0); ring += [(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) for t in [r / L, *np.linspace(.09, .91, k), 1 - r / L]]
        Q = arr(ring); m = len(Q); T = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(Q, -1, 0) - Q, axis=1))]); ys = np.concatenate([[-l / 2 + .0005, -l / 2 + r], np.linspace(-l / 2 + .03, l / 2 - .03, 19), [l / 2 - r, l / 2 - .0005]]); rows, S_ = [], []
        for f_ in (.06, .3, .6, .85): rows.append((Q * f_, -l / 2)); S_.append(-l / 2 - (1 - f_) * hh)
        for y in ys: rows.append((Q * (1 if abs(y) < l / 2 - r * .5 else 1 - r / min(hw, hh) * .6), y)); S_.append(y)
        for f_ in (.85, .6, .3, .06): rows.append((Q * f_, l / 2)); S_.append(l / 2 + (1 - f_) * hh)
        V_ = arr([np.c_[q[:, 0], np.full(m, y), q[:, 1]] for q, y in rows]); N_ = V_ / np.maximum(np.abs(V_ / arr([hw, l / 2, hh])).max(-1, keepdims=True), 1e-6) * 0 + np.sign(V_) * (np.abs(V_) / arr([hw, l / 2, hh]) > .985)
        inner = 1 - np.sort(np.abs(V_) / arr([hw, l / 2, hh]), axis=-1)[..., 1]; soft = np.clip(inner * 3, 0, 1); V_ = V_ - N_ * (soft * (.006 + .010 * nz(V_[..., 0], V_[..., 1], V_[..., 2], 5., seed_)) + .0035 * np.abs(nz(V_[..., 0], V_[..., 1], V_[..., 2], 17., seed_ + 1)))[..., None]
        def dent(V_):
            for cx, cy, cz, d in crush: C_ = arr([cx * hw, cy * l / 2, cz * hh]); g = np.linalg.norm(V_ - C_, axis=-1); a = np.exp(-(g / .085) ** 2); V_ = V_ - np.sign(C_) * (a * d * (1 + 1.1 * nz(V_[..., 0], V_[..., 1], V_[..., 2], 26., seed_ + 2)))[..., None]
            return V_
        V_ = dent(V_)
        GIFT.add(part, grid(V_, mat, S_, T, closed=True, maxlen=9.), sharp=28, w=1.)
        for s in (-1, 1):                                                           # the ends: side flaps tucked in, then top and bottom folded over each other
            for up, off, reach in ((-1, .0030, .62), (1, .0058, 1.12)):
                n = 9; rows = []
                for i in range(n):
                    t = i / (n - 1); z = up * (hh - .002 - t * hh * reach); half_ = (hw - .010) * (1 - t * .92 * min(1, hh / hw)); xx = np.linspace(-half_, half_, 9); y = s * (l / 2 + off + .004 * math.sin(t * 3.1) + (.0035 * t if up > 0 else 0)); rows.append(np.c_[xx, y + s * .0024 * nz(xx, xx * 0 + z, 0., 24., seed_ + up), np.full(9, z)])
                o = grid(dent(arr(rows)), mat, np.linspace(0, hh * reach, n) + l / 2, np.linspace(-hw, hw, 9), closed=False); p = o.data.polygons[len(o.data.polygons) // 2]; (o.data.flip_normals() if p.normal.y * s < 0 else None); GIFT.add(part, thick(o, .0016), sharp=60)
            z = -hh * .12; q = grid(arr([[(x, s * (l / 2 + .0118 + .0006 * math.sin(x * 60)), z + dz) for x in np.linspace(-.032, .032, 7)] for dz in (-.011, 0, .011)]), 'tape', [0, .011, .022], np.linspace(0, .064, 7), closed=False); (q.data.flip_normals() if q.data.polygons[3].normal.y * s < 0 else None); GIFT.add(part, thick(q, .0008), sharp=60, w=1.3)
        return hw, hh, l / 2
    def band(part, a, b, axis, off, w, mat, shift=0.):
        """Ribbon round the box, pulled tight: it cuts in a little at the edges. axis 0: over the width, 1: over the length."""
        q = []; r = .004
        for (x0, z0), (x1, z1) in zip([(-a, -b), (a, -b), (a, b), (-a, b)], [(a, -b), (a, b), (-a, b), (-a, -b)]): L = math.hypot(x1 - x0, z1 - z0); q += [(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, math.sin(t * math.pi)) for t in [r / L, *np.linspace(.08, .92, 9), 1 - r / L]]
        q.append(q[0]); n = len(q); rows = []
        for i, (x, z, c) in enumerate(q):
            d = np.array([x / a, z / b]); nn = np.array([np.sign(d[0]) * (abs(d[0]) > .985), np.sign(d[1]) * (abs(d[1]) > .985)]); e = off - .006 * c * 1.; row = []
            for t in np.linspace(-.5, .5, 7): y = shift + t * w * (1 - .16 * (1 - c)) + .003 * math.sin(i * .9); h = e + .0016 * math.cos(t * 9 + i * .4) + .0008 * math.sin(t * 40); row.append((x + nn[0] * h, y, z + nn[1] * h) if axis == 0 else (y, x + nn[0] * h, z + nn[1] * h))
            rows.append(row)
        P_ = arr(rows); S_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P_[:, 3], axis=0), axis=1))]); o = grid(P_, mat, S_, np.linspace(-w / 2, w / 2, 7), closed=False, maxlen=9.); p = o.data.polygons[len(o.data.polygons) // 8]; (o.data.flip_normals() if Vector(p.normal).dot(p.center) < 0 else None); GIFT.add(part, thick(o, .0012), sharp=60, w=1.2)
    def strip(part, pts, w, mat, twist=0., cut=False, n=30):
        f_ = curve(pts); u = np.linspace(0, 1, n); p = f_(u); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; side = arr(twist if np.ndim(twist) else (0, 0, 0)); rows = []
        for i in range(n):
            a = side - d[i] * (side @ d[i]); a /= np.linalg.norm(a) + 1e-9; nn = np.cross(d[i], a); ww = w * (.62 + .38 * min(1, min(u[i], 1 - u[i] if not cut else 1) * 7)); row = []
            for t in np.linspace(-.5, .5, 7): x = p[i] + a * t * ww + nn * (.006 * math.cos(t * 3.14) + .0012 * math.sin(t * 34 + i * .3)); x = x - d[i] * (cut and i == n - 1) * (.5 - abs(t)) * w * .9; row.append(x)
            rows.append(row)
        P_ = arr(rows); o = grid(P_, mat, u * f_.length, np.linspace(-w / 2, w / 2, 7), closed=False); GIFT.add(part, thick(o, .0012), sharp=70, w=1.2)
    def bow(part, z, w, mat, size, turn=.3):
        for i, (a, r, h) in enumerate(((0, 1, .55), (math.pi, 1, .5), (math.pi / 2, .86, .6), (-math.pi / 2, .9, .52), (.8, .66, .9), (.8 + math.pi, .7, .85))):
            a += turn; d = np.array([math.cos(a), math.sin(a), 0]); s_ = np.array([-math.sin(a), math.cos(a), 0]); q = lambda x, y: tuple(d * x * size * r + np.array([0, 0, z + y * size])); strip(part, [q(0, .02), q(.45, h * .62), q(.95, h * .72), q(1.08, h * .34), q(.7, .06), q(.3, .02), q(0, .02)], w * (1 if i < 4 else .8), mat, s_)
        for k, a in enumerate((.9, -2.3)): a += turn; d = np.array([math.cos(a), math.sin(a), 0]); s_ = np.array([-math.sin(a), math.cos(a), 0]); q = lambda x, y, c=0: tuple(d * x * size + s_ * c * size + np.array([0, 0, z + y * size])); strip(part, [q(0, .04), q(.5, .16, .05), q(1.05, .05, -.03), q(1.5, .20, .08), q(1.9, .10, .02)], w, mat, s_, cut=True)
        strip(part, [(-.010, 0, z + size * .03), (-.012, 0, z + size * .16), (0, 0, z + size * .22), (.012, 0, z + size * .16), (.010, 0, z + size * .03)], w * .8, mat, (0, 1, 0), n=14)
    for part, (w, h, l), m, rb, wd, sz, cr, sd in (('gift0', (.46, .34, .50), 'paperA', 'satinA', .046, .115, ((1, -1, 1, .030), (-1, 1, -1, .022)), 1), ('gift1', (.36, .46, .36), 'paperB', 'satinB', .036, .095, ((-1, -1, 1, .034),), 2), ('gift2', (.58, .20, .42), 'paperC', 'satinC', .052, .120, ((1, 1, 1, .024), (-1, -1, 1, .018)), 3), ('gift3', (.40, .30, .40), 'paperD', 'twine', .010, .085, ((1, 1, 1, .040), (1, -1, -1, .02)), 4)):
        a, b, c = box_paper(part, w, h, l, m, cr, sd)
        if rb != 'twine': band(part, a, b, 0, .005, wd, rb, .02); band(part, c + .010, b, 1, .0065, wd, rb, -.015); bow(part, b + .006, wd, rb, sz, sd * .7)
        else:
            for k, (p, q, ax) in enumerate(((a, b, 0), (c, b, 1), (a, b, 0))):
                y = (.0, .0, .014)[k]; e = .006; pts = [(-p - e, -b - e), (0, -b - e + .003), (p + e, -b - e), (p + e - .002, 0), (p + e, b + e), (0, b + e - .003), (-p - e, b + e), (-p - e + .002, 0), (-p - e, -b - e)]; GIFT.add(part, cord([(x, y, z) if ax == 0 else (y, x, z) for x, z in [tuple(lerp(u0, v0, t) for u0, v0 in zip(A, B)) for A, B in zip(pts[:-1], pts[1:]) for t in (0, .33, .66)] + [pts[0]]], .0042, 'twine', pitch=.016), w=.9)
            for s_ in (-1, 1): f_ = curve([(0, 0, b + .008), (s_ * .05, .03, b + .05), (s_ * .10, .02, b + .035), (s_ * .06, -.01, b + .012), (0, 0, b + .010)]); GIFT.add(part, cord(f_(np.linspace(0, 1, 40)), .0042, 'twine', pitch=.016), w=.9); f_ = curve([(0, 0, b + .010), (s_ * .05, -.04, b + .02), (s_ * .09, -.10, b + .008), (s_ * .13, -.12, b + .012)]); GIFT.add(part, cord(f_(np.linspace(0, 1, 30)), .0042, 'twine', pitch=.016), w=.9)
    # ---------- pieces that explosions throw about: a splintered board of the sleigh, a charred one, a broken branch, a lump of concrete
    def splinter(part, L, w, th, mat, sd):
        n = 15; u = np.linspace(-.5, .5, n); rows = []
        for i, t in enumerate(u): k = max(0, abs(t) - .30) / .20; a = nz(arr([t * 3., 0, 0, t * 3.]), arr([0, 1., 2., 3.]), 0., 2.3, sd); cut0, cut1 = np.clip(1 - k * (1.1 + 1.6 * a[0]), .04, 1), np.clip(1 - k * (.7 + 1.9 * a[1]), .04, 1); hh = th * (1 - .55 * k * (1 + a[2])); bend = .02 * math.sin(t * 4 + sd); rows.append([(-w / 2 * cut0, 0, -hh / 2), (0, 0, -hh / 2), (w / 2 * cut1, 0, -hh / 2), (w / 2 * cut1, 0, hh / 2), (w * .1 * a[3], 0, hh / 2 * (1 + .2 * a[3])), (-w / 2 * cut0, 0, hh / 2)]); rows[-1] = [(x, t * L + .03 * k * nz(arr([x * 60]), arr([z * 90]), 0., 1., sd)[0], z + bend) for x, _, z in rows[-1]]
        GIFT.add(part, grid(arr(rows), mat, u * L, np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(arr(rows)[7], -1, 0) - arr(rows)[7], axis=1))]), closed=True), sharp=32, w=.8)
    splinter('bit0', .46, .10, .022, 'redboard', 1.); splinter('bit1', .42, .085, .028, 'burntwood', 2.)
    br = [curve([(0, -.24, 0), (.015, -.05, .01), (-.01, .10, -.005), (.01, .25, .02)]), curve([(0, .02, .0), (.05, .08, .02), (.09, .16, .05)]), curve([(0, -.08, .0), (-.05, -.01, -.02), (-.08, .05, -.03)])]
    for f_, r0, r1, m_ in zip(br, (.014, .007, .006), (.006, .002, .002), (18, 9, 9)): t = np.linspace(0, 1, m_); GIFT.add('bit2', pipe(f_(t), (r0 + (r1 - r0) * t) * (1 + .10 * np.sin(t * 37)), 'bark', 8, uneven=.12), sharp=50, w=1.)
    for f_, k0 in ((br[0], .55), (br[1], .2), (br[2], .2)):
        for i in range(9 if k0 > .5 else 6): t = np.linspace(min(.93, k0 + i * .05), min(1., k0 + i * .05 + .12), 3); a = i * 2.4; q = f_(t); d_ = unit(f_(arr([1.]))[0] - f_(arr([0.]))[0]); s_ = np.cross(d_, (0, 0, 1.)); s_ /= np.linalg.norm(s_); n_ = np.cross(s_, d_); o_ = s_ * math.cos(a) + n_ * math.sin(a); p_ = [q[0], q[0] + o_ * .022 + d_ * .012, q[0] + o_ * .034 + d_ * .030]; GIFT.add('bit2', pipe(p_, [.0022, .0018, .0004], 'needles', 4), sharp=60, w=.7)
    o = block(0, 0, 0, .30, .24, .20, 'lump', .3, .07, 3.3, .02); mapped(o, lambda c: c * (1 + .75 * noise.noise(c * 5.5 + Vector((9, 0, 0))) + .22 * noise.noise(c * 15.))); GIFT.add('bit3', o, sharp=28, w=.6)
# ---------------------------------------------------------------- what they are made of
def concrete(burn=0.):
    def f(s):
        n1, n2, n3, n4 = s.noise(.55, 5., .6, 1), s.noise(3.2, 6., .65, 2), s.noise(22., 6., .7, 3), s.noise(130., 3., .7, 4); q = s.op('MULTIPLY', s.add(s.z, s.mul(s.sub(n2, .5), .012)), 3.6); row = s.op('FLOOR', q); line = s.inv(s.ramp(s.op('ABSOLUTE', s.sub(s.op('FRACT', q), .5)), .50, .455)); rnd_ = s.op('FRACT', s.mul(s.op('SINE', s.mul(row, 12.9)), 43758.)); wood_ = s.noise(1., 5., .65, 5, s.P, (4., 4., 95.))
        c = s.mix(s.col(0x8a867c), s.col(0x5b5954), s.ramp(n1, .3, .7)); c = s.mix(c, s.dark(c, .72), s.mul(rnd_, .8)); c = s.mix(c, 0x9b968a, s.mul(s.ramp(n2, .55, .8), .6)); c = s.mix(c, s.dark(c, .5), s.mul(line, .75)); c = s.mix(c, s.dark(c, .75), s.mul(s.ramp(wood_, .45, .7), .5)); pit = s.ramp(s.cells(9., s.P, 'F1')[0], .10, .06); pit = s.mul(pit, s.ramp(n3, .5, .6)); c = s.mix(c, 0x1d1b19, s.mul(pit, .8))
        run = s.mul(s.ramp(s.noise(1., 5., .6, 7, s.P, (5.5, 5.5, .28)), .52, .74), s.ramp(s.noise(.8, 3., .5, 8), .35, .65)); c = s.mix(c, 0x231e19, s.mul(run, .72)); rust = s.mul(s.ramp(s.noise(1., 5., .6, 9, s.P, (9., 9., .35)), .66, .76), .8); c = s.mix(c, 0x7a3f1c, s.mul(rust, .7)); chip = s.ramp(s.add(s.mul(s.edge, .8), s.mul(s.sub(n3, .5), 1.1), s.mul(s.sub(n2, .5), .5)), .42, .55); agg = s.cells(28., s.P, 'F1')[1]; c = s.mix(c, s.mix(s.col(0x9a9284), agg, .22), s.mul(chip, .8)); green = s.mul(s.ramp(s.add(s.mul(s.z, -.25), n2), .35, .7), .35); c = s.mix(c, 0x3c4630, green)
        if burn: b = s.ramp(s.add(s.mul(s.sub(n1, .5), 1.6), s.mul(s.sub(n2, .5), .8), burn), .3, .75); c = s.mix(c, 0x0e0c0b, s.mul(b, .92))
        return IS.weather(s, s.done(c, s.add(.78, s.mul(n3, .18)), 0., s.bump(s.add(s.mul(line, -.8), s.mul(pit, -1.2), s.mul(wood_, .35), s.mul(n3, .5), s.mul(n4, .25), s.mul(chip, -1.)), .030, None, 1.)), .7, .0 if burn else .55, frost_low=-.1)
    return f
def painted(tint, wear=.5, second=None):
    """Old paint on steel, blistered, rust running from the bolts."""
    def f(s):
        a = s.photo('green_metal_rust', tint=tint, vary=1.4, bump=1.6); b = IS.iron(s, .9, False, 0.); n1, n2, n3 = s.noise(1.1, 5., .65, 1), s.noise(9., 6., .7, 2), s.noise(60., 4., .65, 3); F = s.add(s.mul(s.sub(n1, .5), 1.2), s.mul(s.sub(n2, .5), 1.3), s.mul(s.edge, .7), s.mul(s.corner, .5), wear - .5); off = s.ramp(F, .30, .36); c = s.mix(a['color'], b['color'], off); halo = s.sub(s.ramp(F, .12, .34), off); c = s.mix(c, 0x5b2d17, s.mul(s.max(halo, 0.), .65)); run = s.ramp(s.noise(1., 5., .6, 7, s.P, (14., 14., .7)), .60, .74); c = s.mix(c, 0x6a3315, s.mul(run, .5))
        return IS.weather(s, s.done(c, s.lerp(s.add(s.mul(a['rough'], .5), .28), b['rough'], off), s.mul(b['metal'], off), s.bump(s.add(s.mul(off, -1.), s.mul(n3, .25)), .0022, a['normal'], .9)), .9, .45)
    return f
def boards(tint, paint=None, burn=0., frost=.45):
    def f(s):
        d = IS.wood(s, tint, .6, 0.); n1, n2, n3 = s.noise(1.3, 5., .6, 11), s.noise(12., 6., .7, 12), s.noise(70., 4., .6, 13)
        if paint: p = s.photo('distressed_painted_planks', 'gb', tint=paint, vary=.8, bump=.9); F = s.add(s.mul(s.sub(n1, .5), 1.3), s.mul(s.sub(n2, .5), 1.2), s.mul(s.sub(n3, .5), .5), s.mul(s.edge, .8), s.mul(s.sub(s.grain(2., 60., 5., 4), .5), 1.)); off = s.ramp(F, .05, .13); d['color'] = s.mix(s.mix(p['color'], s.dark(p['color'], .55), s.mul(s.r[0], .8)), d['color'], off); d['rough'] = s.lerp(s.add(s.mul(p['rough'], .5), .32), d['rough'], off); d['normal'] = s.bump(s.mul(off, -1.), .0012, d['normal'], .8)
        d['color'] = s.mix(d['color'], 0x120d0a, s.mul(s.ramp(s.noise(1., 4., .6, 15, s.P, (8., 8., .5)), .5, .8), .55)); ring = s.ramp(s.cells(2.1, s.P, 'F1')[0], .10, .05); d['color'] = s.mix(d['color'], 0x1c110a, s.mul(ring, .6))
        if burn: b = s.ramp(s.add(s.mul(s.sub(n1, .5), 1.4), s.mul(s.sub(n2, .5), .8), burn), .2, .6); cr = s.inv(s.ramp(s.cells(22., s.P), .02, .10)); d['color'] = s.mix(d['color'], s.mix(s.col(0x0c0a09), s.col(0x3a3634), s.mul(cr, .6)), b); d['normal'] = s.bump(s.mul(cr, b, -1.), .003, d['normal'], 1.)
        return IS.weather(s, d, 1., frost)
    return f
def hazard(s):
    """Red and cream slanted stripes, painted by hand over boards and plates, most of it scraped by bumpers."""
    u = s.op('FRACT', s.mul(s.add(s.x, s.mul(s.z, .75), s.mul(s.sub(s.noise(7., 4., .6, 21), .5), .03)), 2.35)); r = s.mul(s.ramp(u, .0, .02), s.inv(s.ramp(u, .5, .52))); d = IS.wood(s, 0x5f452e, .7, 0.); n1, n2, n3 = s.noise(2.2, 5., .6, 1), s.noise(17., 6., .7, 2), s.noise(90., 4., .6, 3); c = s.mix(s.mix(s.col(0xc9bd9f), s.col(0x9a8a68), n1), s.mix(s.col(0x8a1216), s.col(0x560a0d), n1), r); F = s.add(s.mul(s.sub(n1, .5), 1.1), s.mul(s.sub(n2, .5), 1.2), s.mul(s.edge, .7), s.mul(s.sub(s.grain(2., 90., 5., 5), .5), 1.1)); off = s.ramp(F, .22, .28); c = s.mix(c, d['color'], off); return IS.weather(s, s.done(c, s.lerp(s.add(.38, s.mul(n2, .2)), d['rough'], off), 0., s.bump(s.add(s.mul(off, -1.), s.mul(n3, .2)), .0012, d['normal'], .8)), .9, .45)
def cream(s): n1, n2, n3 = s.noise(4., 5., .6, 1), s.noise(30., 6., .7, 2), s.noise(120., 4., .6, 3); off = s.ramp(s.add(s.mul(s.sub(n1, .5), 1.), s.mul(s.sub(n2, .5), 1.3), s.mul(s.edge, .6)), .28, .34); return IS.weather(s, s.done(s.mix(s.mix(s.col(0xd8ccab), s.col(0xa8966e), n1), 0x4a3524, off), s.add(.45, s.mul(off, .35), s.mul(n2, .1)), 0., s.bump(s.add(s.mul(off, -1.), s.mul(n3, .3)), .0015)), .7, .35)
def snowcap(s): n1, n2, n3 = s.noise(1.6, 5., .6, 1), s.noise(12., 6., .65, 2), s.noise(90., 4., .7, 3); return s.done(s.mix(s.mix(s.col(0xe4ecf6), s.col(0xb9c9de), s.ramp(s.corner, .1, .7)), 0xcfd9e6, s.ramp(n1, .4, .7)), s.add(.82, s.mul(n2, .14)), 0., s.bump(s.add(s.mul(n1, 1.4), s.mul(n2, .5), s.mul(n3, .22)), .028, None, .8), s.max(s.shade, .7))
def tin(s): d = IS.iron(s, 1.15, False, 0.); run = s.ramp(s.noise(1., 5., .6, 7, s.g, (.6, 22., 1.)), .5, .7); d['color'] = s.mix(d['color'], 0x5e2c14, s.mul(run, .6)); return IS.weather(s, d, .8, .6)
def velvetbow(s): a = s.photo('velour_velvet', tint=0x7a0a12, vary=1.2, scale=2.); n1 = s.noise(6., 5., .6, 1); return IS.weather(s, s.done(s.mix(a['color'], s.dark(a['color'], .5), n1), s.v(.85), 0., a['normal']), .6, .5)
def paper(kind, base, ink, gold=False, burn=None, foil=False):
    """Printed gift paper: creases that crack the print, white fibre on worn edges, damp stains. burn: corner (x, y, z) that has caught fire."""
    def f(s):
        n1, n2, n3, n4 = s.noise(3.1, 5., .6, 1), s.noise(17., 6., .65, 2), s.noise(90., 4., .65, 3), s.noise(420., 3., .7, 4); q = vec(s.m, 'ADD', s.g, vec(s.m, 'SCALE', node(s.m, 'TexNoise', {'Vector': s.P, 'Scale': 9., 'Detail': 3.}).outputs[1], .003)); uv = node(s.m, 'SeparateXYZ', {0: q}).outputs; u, v = uv[0], uv[1]; F = lambda x: s.op('FRACT', x); A = lambda x: s.op('ABSOLUTE', x); second = s.v(0.)
        if kind == 'stars':
            k = 11.; row = s.op('FLOOR', s.mul(v, k)); a, b = s.sub(F(s.add(s.mul(u, k), s.mul(row, .5))), .5), s.sub(F(s.mul(v, k)), .5); r = s.op('SQRT', s.add(s.mul(a, a), s.mul(b, b))); an = s.op('ARCTAN2', b, a); st = s.add(.17, s.mul(s.op('COSINE', s.mul(an, 6.)), .085)); p = s.ramp(s.sub(st, r), -.004, .010); second = s.mul(s.ramp(A(s.sub(r, .33)), .012, .006), s.ramp(s.op('SINE', s.mul(an, 12.)), .0, .2))
        elif kind == 'plaid': w = lambda x, a, b: s.mul(s.ramp(F(x), a, a + .012), s.inv(s.ramp(F(x), b, b + .012))); g1, g2 = w(s.mul(u, 8.), .1, .42), w(s.mul(v, 8.), .1, .42); tw = s.ramp(s.op('SINE', s.mul(s.add(u, v), 1900.)), -.3, .3); p = s.add(s.mul(g1, .5), s.mul(g2, .5)); p = s.mul(p, s.add(.72, s.mul(tw, .28))); second = s.max(w(s.mul(u, 8.), .68, .715), w(s.mul(v, 8.), .68, .715))
        elif kind == 'flakes':
            k = 8.; row = s.op('FLOOR', s.mul(v, k)); a, b = s.sub(F(s.add(s.mul(u, k), s.mul(row, .5))), .5), s.sub(F(s.mul(v, k)), .5); r = s.op('SQRT', s.add(s.mul(a, a), s.mul(b, b))); an = s.op('ARCTAN2', b, a); sec = A(s.sub(F(s.add(s.op('DIVIDE', an, 1.0472), .5)), .5)); arm = s.ramp(s.mul(sec, r), .020, .012); br = s.ramp(A(s.sub(s.sub(r, s.mul(sec, .35)), .19)), .022, .014); br2 = s.ramp(A(s.sub(s.sub(r, s.mul(sec, .35)), .28)), .020, .012); p = s.mul(s.max(arm, s.mul(s.max(br, br2), s.ramp(sec, .34, .28))), s.ramp(r, .40, .385))
        else: x = F(s.mul(s.add(s.mul(u, .7), s.mul(v, .7)), 12.)); p = s.mul(s.ramp(x, .0, .02), s.inv(s.ramp(x, .42, .44))); y = s.op('ABSOLUTE', s.sub(x, .71)); second = s.ramp(y, .045, .035)
        ground = s.mix(s.col(base), s.dark(s.col(base), .62), s.ramp(n1, .3, .75)); c = s.mix(ground, s.mix(s.col(ink), s.dark(s.col(ink), .75), n1), s.mul(p, s.add(.86, s.mul(n3, .14)))); gm = second if gold else s.v(0.); c = s.mix(c, 0xd0a24a if gold else 0xe8dfc8, second)
        cr1, cr2 = s.cells(7., s.P, warp=.5), s.cells(19., s.P, warp=.7); z1, z2 = s.ramp(s.noise(4., 4., .6, 12), .40, .62), s.ramp(s.noise(7., 4., .6, 13), .50, .70); fold_ = s.max(s.mul(s.inv(s.ramp(cr1, .004, .030)), z1), s.mul(s.inv(s.ramp(cr2, .006, .035)), z2, .7)); broken = s.mul(s.inv(s.ramp(cr1, .002, .009)), z1); white_ = s.ramp(s.add(s.mul(s.edge, .85), s.mul(broken, .55), s.mul(s.sub(n2, .5), .8), s.mul(s.sub(n3, .5), .5)), .55, .72); c = s.mix(c, 0xcfc7b8, s.mul(white_, .85)); c = s.mix(c, s.dark(c, .55), s.mul(s.ramp(s.corner, .1, .7), .8)); damp = s.ramp(A(s.sub(s.noise(2.3, 4., .6, 14), .5)), .012, .004); c = s.mix(c, s.dark(c, .70), s.mul(damp, .6))
        rough = s.add(.22 if foil else .40, s.mul(n2, .12), s.mul(white_, .35), s.mul(fold_, .12)); metal = s.mul(s.max(s.mul(gm, .95), .55 if foil else 0.), s.sub(1., white_)); h = s.add(s.mul(s.cells(6., s.P, 'SMOOTH_F1', 1.)[0], 2.2), s.mul(fold_, -.55), s.mul(s.noise(26., 4., .6, 15), .55), s.mul(n4, .05), s.mul(p, .05)); d = s.done(c, rough, metal, s.bump(h, .0045, None, .85))
        if burn is not None:
            pos = GIFT.at[burn[0]]; q = node(s.m, 'VectorMath', {0: s.P, 1: tuple(pos + Vector(burn[1:4]))}, operation='DISTANCE').outputs[1]; b = s.add(s.op('DIVIDE', q, burn[4]), s.mul(s.sub(n1, .5), .8), s.mul(s.sub(n2, .5), .45), s.mul(s.sub(n3, .5), .2)); brown, black = s.inv(s.ramp(b, .75, 1.10)), s.inv(s.ramp(b, .62, .80)); ash = s.mul(black, s.ramp(s.noise(38., 5., .7, 16), .55, .68)); d['color'] = s.mix(s.mix(s.mix(d['color'], 0x4a2810, s.mul(brown, .85)), 0x070605, s.mul(black, .97)), 0x5f5c58, s.mul(ash, .55)); d['rough'] = s.lerp(d['rough'], .93, brown); d['metal'] = s.mul(d['metal'], s.inv(brown)); d['normal'] = s.bump(s.mul(black, s.inv(s.ramp(s.cells(70., s.P), .02, .14)), -1.), .0022, d['normal'], 1.)
        return IS.weather(s, d, .35, .22)
    return f
def satin(tint, stitched=False):
    def f(s): a = s.photo('crepe_satin', 'g', tint=tint, vary=.8, bump=.8, scale=.25); n1, n2 = s.noise(9., 5., .6, 1), s.noise(60., 4., .6, 2); th = s.op('SINE', s.mul(s.s, 5200.)); wv = s.grain(6., 900., 3., 3); c = s.mix(a['color'], s.dark(a['color'], .55), s.ramp(n1, .35, .75)); c = s.mix(c, s.mix(c, 0xffffff, .30), s.mul(s.ramp(wv, .5, .75), .5)); c = s.mix(c, s.dark(c, .55), s.ramp(s.corner, .35, 1.)); fray = s.ramp(s.add(s.mul(s.edge, .5), s.mul(s.sub(n2, .5), 1.1)), .62, .82); c = s.mix(c, s.mix(c, 0xe8dcc8, .25), fray); return IS.weather(s, s.done(c, s.add(.26, s.mul(wv, .16), s.mul(fray, .3), s.mul(n1, .08)), .10, s.bump(s.add(s.mul(th, .12), s.mul(wv, .4)), .0006, a['normal'], .7), s.max(s.shade, .45)), .15, 0.)
    return f
def tape(s): n1, n2 = s.noise(30., 5., .6, 1), s.noise(140., 4., .6, 2); return IS.weather(s, s.done(s.mix(s.col(0xc9b27a), s.col(0x8f7846), n1), s.add(.10, s.mul(n2, .15)), 0., s.bump(n1, .0008)), .5, .1)
L_ = dict(lampWarm=lambda s: IS.lamp(s), lampRed=lambda s: IS.lamp(s, 0xff3a22))
def redboard(s):
    d = IS.lacquer(s, 0x6e0a10, .75, frost=0.); n = s.noise(30., 5., .6, 41); tip = s.ramp(s.add(s.op('ABSOLUTE', s.s), s.mul(s.sub(n, .5), .12)), .13, .16); w = IS.wood(s, 0x8a6440, .3, 0.); soot = s.ramp(s.noise(7., 5., .6, 42), .45, .62); d['color'] = s.mix(s.mix(d['color'], w['color'], tip), 0x0d0a08, s.mul(soot, .85)); d['rough'] = s.lerp(d['rough'], .85, s.max(tip, soot)); d['metal'] = s.mul(d['metal'], s.inv(tip)); return d
def bark(s): n1, n2 = s.noise(1., 5., .65, 1, s.P, (90., 26., 90.)), s.noise(40., 5., .6, 2); cr = s.ramp(n1, .42, .60); return IS.weather(s, s.done(s.mix(s.mix(s.col(0x1e140d), s.col(0x5b4433), cr), 0x6f7568, s.mul(s.ramp(n2, .58, .7), .5)), s.v(.9), 0., s.bump(s.add(s.mul(cr, 1.), s.mul(n2, .3)), .004)), .6, .3)
SURF = dict(redboard=redboard, bark=bark, lump=concrete(.12), concrete=concrete(), charred=concrete(.55), gatewood=boards(0x5d4630), towerwood=boards(0x5d4630, 0x5a1713), signwood=boards(0x4a3826, 0x1c3527), burntwood=boards(0x4a3422, burn=.75, frost=0.), gatesteel=painted(0x3f4a44, .62), iron=lambda s: IS.iron(s, .8, False, .4), hazard=hazard, cream=cream, snowcap=snowcap, tin=tin, needles=IS.needles, velvetbow=velvetbow,
  paperA=paper('stars', 0x6f0c12, 0xd9c79a, True, ('gift0', .20, -.25, .15, .17)), paperB=paper('plaid', 0x123a26, 0x7d1016, True), paperC=paper('flakes', 0x17305a, 0xdfe6ee), paperD=paper('lines', 0x8a6238, 0xe6dcc4, False, ('gift3', .2, .2, .15, .20)), satinA=satin(0xc08a2e), satinB=satin(0xb8141c), satinC=satin(0xd8d2c2), twine=lambda s: IS.hemp(s, 0xb08a52, .1), tape=tape, **L_)
for Y_, size, far in ((GATE, SIZE, 1.2), (GIFT, SIZE, .22)):
    if not Y_.at: continue
    name = Y_.set.name; every = bake_set(Y_.set, SURF, size, far=far, near=.10 if name == 'gate' else .022, edge=.03 if name == 'gate' else .006, samples=(32, 16, 16)); root = empty(name + 'Root', 0, 0, 0); parts = assemble_parts({name: every}, root, dict(needles=.5, iron='4', concrete='.6', charred='2', gatewood='.8', towerwood='.8', gatesteel='1', satinA='2.5', satinB='2.5', satinC='2.5', twine=.22, paperA=.75, paperB=.75, paperC=.75, paperD=.75))
    for o in parts:
        d = Y_.at[o.name.split('.')[0]]; me = o.data; V_ = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', V_); me.vertices.foreach_set('co', (V_.reshape(-1, 3) - arr(d)).ravel()); me.update()
    if name == 'gifts':                                                              # light copies for the ones that fly far away
        for o in [p for p in parts if p.name.startswith('gift')]: q = o.copy(); q.data = o.data.copy(); q.name = o.name.split('.')[0] + 'Far'; bpy.context.collection.objects.link(q); q.parent = root; mod(q, 'DECIMATE', ratio=1100 / tris(q)); parts.append(q); log(q.name, tris(q), 'triangles')
    export_glb(os.path.join(TMP, name + '.glb'), [root, *parts])
