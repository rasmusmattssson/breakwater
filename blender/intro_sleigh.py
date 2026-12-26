# Santa's sleigh: hand-built, lacquered, gilded, and flown for many winters. Shapes here, surfaces in intro_surfaces.py, ornament in intro_ornament.py.
#   bash tools/turn.sh bash blender/intro_bake.sh sleigh 2048        (add: draft = fewer samples, only=hull or only=fit)
# Metres, forward = -Z in the game, origin on the ground under the middle of the runners.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_bake import *
import intro_surfaces as IS, intro_ornament as IO
OPT = dict(a.split('=') for a in sys.argv if '=' in a); SIZE = int(OPT.get('size', 2048)); ONLY = OPT.get('only', 'hull,fit').split(',')
reset(); bpy.context.scene.unit_settings.scale_length = 1; seed(11)
W = .93; I = np.interp
prof = curve([(2.42, 1.98, 0), (2.30, 2.12, 0), (2.10, 2.07, 0), (2.02, 1.86, 0), (2.06, 1.55, 0), (2.02, 1.16, 0), (1.74, .82, 0), (1.25, .68, 0), (.4, .655, 0), (-.6, .655, 0), (-1.35, .69, 0), (-1.78, .90, 0), (-2.02, 1.30, 0), (-2.16, 1.72, 0), (-2.34, 2.02, 0), (-2.56, 2.12, 0), (-2.70, 2.0, 0)])
top = curve([(2.42, 1.98, 0), (2.30, 2.12, 0), (2.10, 2.07, 0), (2.0, 1.86, 0), (1.88, 1.62, 0), (1.55, 1.42, 0), (1.0, 1.29, 0), (.2, 1.21, 0), (-.7, 1.22, 0), (-1.3, 1.36, 0), (-1.72, 1.66, 0), (-2.0, 1.98, 0), (-2.26, 2.16, 0), (-2.52, 2.19, 0), (-2.70, 2.0, 0)])
sm = lambda t: (lambda x: x * x * (3 - 2 * x))(np.clip(t, 0, 1))
widen = lambda f, y: .05 * sm((y - .7) / .9) - .10 * sm((f - 1.2) / 1.1)
def side(u, v):
    """The bulging side: u from the front curl to the back curl, v from the bottom edge to the top rail."""
    a, b = prof(u), top(u); L = np.linalg.norm(b - a, axis=-1); q = a + (b - a) * v[..., None]; return np.stack([W + widen(q[..., 0], q[..., 1]) + .085 * np.sin(np.pi * np.clip(v, 0, 1)) * np.minimum(1, L / .4), q[..., 0], q[..., 1]], -1)
def sheet(u, v): q = prof(v); return np.stack([u * (W + widen(q[..., 0], q[..., 1])), q[..., 0], q[..., 1]], -1)
UU = np.linspace(0, 1, 2000); Lside = np.linalg.norm(top(UU) - prof(UU), axis=-1)                                                                  # height of the side at u
GIFTS = []; HULL, FIT = Set('hull'), Set('fit'); RUN = ('runnerR', 'runnerL')
pt = lambda u, v, d=0.: (lambda P, N: (P + N * d, N))(side(arr([u]), arr([v]))[0], normals(side, arr([u]), arr([v]))[0])
SG = 1 if normals(side, arr([.5]), arr([.5]))[0][0] > 0 else -1; SHG = 1 if normals(sheet, arr([0.]), arr([.5]))[0][2] < 0 else -1
U0, U1 = .118, .945; us = np.linspace(U0, U1, 190)

frieze, crest, board = IO.frieze(4.1, .21, 1.62), IO.crest(), IO.board(); IMG = {n: b.image('orn-' + n) for n, b in (('frieze', frieze), ('crest', crest), ('board', board))}
# ---- the side: three lapped boards, a carved board above them, the name board on it
line = lambda v: (lambda P: np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]))(side(UU, np.full(2000, v))); arc = line(.72); c0 = I(.5185, UU, arc); along = lambda u: I(u, UU, arc) - c0; back = lambda s: I(s + c0, arc, UU)
if 'hull' in ONLY:
    for i, (a, b) in enumerate(((0., .175), (.165, .345), (.335, .515))):
        HULL.add(plank(side, us, a, b, .022, 'lacquer', nv=5, bev=.0035, off=.004 * i, lap=.010, side=SG, cw=[1, .8, .62, .5], maxlen=1.3), mirror=True)
    uf = np.linspace(U0, U1, 330); va, vb = .505, .935; pl = lambda u, v: ((v - va) / (vb - va) - .5) * frieze.h
    HULL.add(plank(side, uf, va, vb, .024, 'carved', nv=30, bev=.004, off=.006, side=SG, cw=[1.25, .7, .62, .7], maxlen=1.3, relief=lambda u, v: frieze.height(along(u), np.clip(pl(u, v), -frieze.h / 2, frieze.h / 2)) * .0075 * (np.abs(along(u)) < frieze.w / 2), o=lambda u, v: np.stack([along(u) / frieze.w + .5, pl(u, v) / frieze.h + .5], -1)), mirror=True)
    s = np.linspace(-board.w / 2, board.w / 2, 110); ub = back(s); hh = I(ub, UU, Lside); v0, v1 = .72 - board.h / 2 / hh, .72 + board.h / 2 / hh
    HULL.add(plank(side, ub, lambda u: v0, lambda u: v1, .020, 'named', nv=22, bev=.005, off=.026, rough=0, side=SG, cw=[1.35, .8, .25, .8], maxlen=9, relief=lambda u, v: board.height(-along(u), (v - .72) * I(u, UU, Lside)) * .006, o=lambda u, v: np.stack([-along(u) / board.w + .5, (v - .72) * I(u, UU, Lside) / board.h + .5], -1)), mirror=True, flip=True)
    # rail for the hands, and carved rope along top and bottom edge
    rail = side(us, np.full(190, .985)); sec = [(math.copysign(abs(math.cos(a)) ** .75, math.cos(a)) * 1.0, math.copysign(abs(math.sin(a)) ** .85, math.sin(a)) * 1.25) for a in np.arange(16) / 16 * 6.283]
    HULL.add(pipe(rail, .031, 'oak', section=sec, uneven=.02, maxlen=1.2), mirror=True)
    for v, r, d in ((.925, .0115, .012), (.0, .019, .006)): P, N = side(us, np.full(190, v)), normals(side, us, np.full(190, v)) * SG; HULL.add(cord(curve((P + N * d)[::4], 900), r, 'gold'), mirror=True, w=.85)
    # ribs inside
    for u in np.linspace(.27, .84, 7): v = np.linspace(.03, .93, 14); P, N = side(np.full(14, u), v), normals(side, np.full(14, u), v) * SG; HULL.add(pipe(P - N * .038, .022, 'oakIn', section=[(-1, -.6), (-.9, -.75), (.9, -.75), (1, -.6), (1, .75), (-1, .75)], up=(0, 1, 0)), mirror=True, w=.7)
    # ---- front, floor and back in one sweep of bent boards
    PL = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(prof(UU), axis=0), axis=1))]); x = .02; ux = np.linspace(-1, 1, 26); cf = I(1.47, prof(UU)[:760, 1][::-1], PL[:760][::-1]); cb = PL[1000:][np.argmin(np.abs(prof(UU)[1000:, 1] - 1.45) + (prof(UU)[1000:, 0] < -2.3) * 9)]
    while x < PL[-1] - .03:
        q = prof(arr([I(x, PL, UU)]))[0]; curl = q[1] > 1.86; w = min(.055 if curl else R.uniform(.105, .135), PL[-1] - .01 - x); a, b = I(x, PL, UU), I(x + w, PL, UU); f = q[0]; under = q[1] < .75
        fo = lambda u, v: np.stack([u * (W - .05) / crest.w + .5, (cf - I(v, UU, PL)) / crest.h + .5], -1); bo = lambda u, v: np.stack([-u * (W - .05) / crest.w + .5, (I(v, UU, PL) - cb) / crest.h + .5], -1)
        HULL.add(plank(sheet, ux, a, b, .030, 'floorOut' if under else 'crested', nv=4 if not curl else 3, bev=.0030, off=.018 + R.uniform(-.0018, .0018), rough=.0003, side=SHG, o=None if under else fo if f > 0 else bo, cw=[.3, .2, .05, .2] if under else [1, .55, .55, .55] if f > 0 else [.85, .5, .45, .5], maxlen=1.0), w=1); x += w
    # floor boards, trodden bare in the middle
    x = -.86
    while x < .84: w = R.uniform(.13, .17); w = min(w, .87 - x); a = x; HULL.add(plank(lambda u, v: np.stack([v, u, np.full_like(u, .715)], -1), np.linspace(-1.36, 1.22, 40), a + .001, a + w - .001, .022, 'deck', nv=4, bev=.003, off=R.uniform(-.0015, .0015), rough=.0016, side=-1 if normals(lambda u, v: np.stack([v, u, 0 * u], -1), arr([0.]), arr([0.]))[0][2] < 0 else 1, cw=[1, .3, .04, .3]), w=.62); x += w
    # rivets along the laps
    for k in range(2):
        riv = dress(lathe([(-.002, 0), (-.002, .0068), (.0012, .0066), (.0030, .0048), (.0040, .0022), (.0042, 0)], 'brassy', seg=12, axis='y')); Ms = []
        for j, v in enumerate((.170, .340)):
            for u in np.arange(U0 + .03 + .01 * k, U1 - .03, .0265): p, n = pt(u, v, SG * (.0105 + .004 * j)); Ms.append(at(p, n * SG, R.random() * 6, R.uniform(.85, 1.15)))
        HULL.add(riv, copies=Ms[k::2], mirror=True, w=2)
    HULL.items = [q for q in HULL.items]
if 'fit' in ONLY: exec(open(os.path.join(HERE, 'intro_sleigh_fit.py')).read())
SURF = dict(lacquer=lambda s: IS.lacquer(s, wear=.45), carved=lambda s: IS.lacquer(s, wear=.42, orn=IMG['frieze'], relief=.0060), named=lambda s: IS.lacquer(s, paint=0x143022, wear=.35, orn=IMG['board'], relief=.0050), crested=lambda s: IS.lacquer(s, wear=.45, orn=IMG['crest'], relief=.0036), floorOut=lambda s: IS.wood(s, 0x4d3726, .3, .6), oak=lambda s: IS.wood(s, 0x6a3f20, .75, .35, oil=1.), oakIn=lambda s: IS.wood(s, 0x5a3a22, .4, .4), deck=lambda s: IS.wood(s, 0x6b4d33, .85, .55), gold=lambda s: IS.gold(s, .72), brassy=lambda s: IS.brass(s, .6, .15))
if 'fit' in ONLY: SURF.update(FITSURF)
root = empty('sleigh'); sets = {}
for st in (HULL, FIT):
    if st.items: sets[st.name] = bake_set(st, SURF, SIZE)
parts = assemble_parts(sets, root, dict(rope=.32, leather=.32, leatherDark=.4, gold=.42, needles=.62, brassy=.6, lampWarm=.45, sack=.68, carved='.55', crested='.6', floorOut='1.2', lacquer='.7', plaid=.42, named='.5', deck='1', candy=.5, brass=.55, shoe=.5, ash=.5, oak=.5, panel='1', lampRed=.6, plaidF=.6))
for n, x, y, f in (('lampRed', 0, 2.08, .42), ('lampHead', 0, 1.52, 2.25), ('hitchL', -.62, .95, 2.05), ('hitchR', .62, .95, 2.05), ('seat', 0, 1.17, 1.02), *GIFTS): empty(n, x, y, f, root)
objs = [root, *root.children]; export_glb(os.path.join(TMP, 'sleigh.glb'), objs)
lite = lighter(parts, .14); [setattr(o, 'name', o.name + '_full') for o in parts]
for a, b in zip(lite, parts): a.name = b.name[:-5]
export_glb(os.path.join(TMP, 'sleigh-lite.glb'), [root, *[e for e in root.children if e.type == 'EMPTY'], *lite]); log('light version', sum(tris(apply(o)) for o in lite))
