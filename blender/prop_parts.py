# Parts to put on the guns: sights, silencers and bigger magazines, one file and one set of pictures for all.   bash tools/turn.sh bash blender/bake.sh parts 1024
# Sights stand on a rail whose top is y = 0, their middle at f = 0, and all of them look along y = 33.6, so any sight aims the same (the pistol's: 15).
# Silencers have the bore at y = 0 and start at f = 0. Magazines keep the place they have in their gun. src/weapons/fit.js puts them on.
# Every part is baked at its own place along f (AT), so they do not shade each other, and saved at home.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
import gun_ar, gun_smg, gun_sniper, gun_pistol, gun_dmr
K, S, Y = 'black', 'sight', 33.6
_lathe = lathe
def lathe(prof, mat, x=0, y=0, seg=32, **k): return hoop(prof[:-1], mat, x, y, seg) if prof[0] == prof[-1] else _lathe(prof, mat, x, y, seg, **k)

def clamp(f0, f1, w=6.4, bolts=()):
    """The jaws that grip the rail, with their cross bolts."""
    o = [cut(slab([(f0, -7.4, 2), (f1, -7.4, 2), (f1, 2, 2), (f1 - 5, 5, 2), (f0 + 5, 5, 2), (f0, 2, 2)], w, K, 13.6, bev=.9), slab(rect(f0 - 4, -5.4, f1 + 4, -2.7), 4.4, K, 10.6)), slab([(f0, -7.4, 2), (f1, -7.4, 2), (f1, 3, 2), (f0, 3, 2)], 4.6, K, -12.9, bev=.8)]
    for f in bolts:
        o.append(move(prism(rounded(ngon(6, 5.0), 2, .5), 0, 4.0, 'darkSteel', 'f', bev=.6), 16.6, f, -2.2, rz=-90)); o.append(pin(20, 22, -2.2, f, 2.2, 'darkSteel', 12, .4))
    return o
def star(x, y, f, r, side): return move(flake(r, 1.1, 1.1, 'gold', 0), x + side * .3, f, y)

def dot():
    """Short tube with one red dot: riser, two gold rings, knurled caps, a small snowflake on the side."""
    t = lathe([(-32, 0), (-32, 17.6), (-31, 18.4), (-24, 18.4), (-22.6, 17.2), (22, 17.2), (23.6, 18.8), (33, 18.8), (34, 18), (34, 0)], S, y=Y, seg=56)
    t = union(t, prism(rounded(sym([(12.6, 2.5, 1), (13.4, 10, 4), (17.4, Y - 7, 6), (17.4, Y + 6, 6), (10, Y + 18.6, 5)]), 5), -17, 17, S, 'f', bev=1.5))
    t = cut(t, rod(0, Y, -60, 60, 14.6, 'dark', 56), lathe([(-40, 0), (-40, 16.4), (-29.6, 16.2), (-29, 14.6), (-29, 0)], 'dark', y=Y, seg=56), lathe([(40, 0), (40, 17), (31, 16.8), (30, 14.6), (30, 0)], 'dark', y=Y, seg=56))
    base = slab([(-27, 1.2), (27, 1.2), (27, 5, 2), (18, 9.4, 4), (-18, 9.4, 4), (-27, 5, 2)], 24.6, K, seg=4, bev=1.2); base = cut(base, *[slab(slot(-9, 9, 5.4, 4, 4), 3, K, s * 12.6) for s in (-1, 1)])
    out = [t, base] + clamp(-24, 24, bolts=(-13, 13))
    for f in (-27.6, 28.4): out.append(lathe([(f - 1.5, 14.9), (f - 1.5, 18.9), (f - .8, 19.6), (f + .8, 19.6), (f + 1.5, 18.9), (f + 1.5, 14.9), (f - 1.5, 14.9)], 'gold', y=Y, seg=56))
    def cap(r, l):
        c = cut(prism(knurl(r, .6, 26), 0, l, 'graphite', 'f'), box(0, 0, l, r * 1.3, 1.7, 2.2, 'graphite')); return join([c, lathe([(-.6, 0), (-.6, r + .5), (1.2, r + .5), (1.2, 0)], 'gold', seg=30)])
    out += [move(cap(7.6, 7), 0, 0, Y + 17.6, rx=90), move(cap(8.6, 8.4), 17, 0, Y, rz=-90)]
    out += [star(-17.5, Y, 0, 8.4, -1)] + [screw(-17.3, Y - 10.6, f, 1.7, 'darkSteel', -1, .8) for f in (-12.6, 12.6)]
    return out

def reflex():
    """Open window for the pistol's slide. Its foot is y = 0, it looks along y = 15."""
    b = slab([(-22, 0), (22, 0), (22, 3.4, 1.5), (12, 5.6, 3), (-20, 5.6, 2), (-22, 4, 1)], 24.6, S, seg=4, bev=1.0)
    w = prism(rounded([(-14.6, 1, 1), (14.6, 1, 1), (15.2, 12, 4), (14.6, 23.4, 6.5), (-14.6, 23.4, 6.5), (-15.2, 12, 4)], 6), -1, 11.4, S, 'f', bev=1.1)
    w = cut(w, prism(rounded([(-12.4, 5.6, 1.4), (12.4, 5.6, 1.4), (12.7, 13, 3), (12.2, 21.4, 5), (-12.2, 21.4, 5), (-12.7, 13, 3)], 6), -20, 40, 'dark', 'f'), hull([(x, y, f) for x in (-20, 20) for y, f in ((26, -2), (15.6, -2), (26, 4.6))], S))
    b = cut(union(b, w), prism(rounded(rect(-9.4, 4.2, 9.4, 9, 1)), -19, -1.4, S, 'f'))
    out = [b, box(0, 4.5, -10.4, 16.8, 1.2, 15.6, 'cranberry', .4, 1, 1), star(0, 0, 0, 5.6, 1)]
    out[-1] = move(move(out[-1], ry=90), 0, -10.4, 5.2)
    out += [screw(s * 9.4, 5.5, 16.6, 2.0, 'darkSteel', 1, .7, 'y') for s in (-1, 1)] + [pin(s * 14.6, s * 16.4, 9.5, 5.2, 2.5, 'gold', 16, .4) for s in (-1, 1)]
    out.append(rod(0, 6.4, -1.8, .4, 1.4, 'bead', 12))
    return out

def holo(): return [move(q, 0, -74, -87.9) for q in gun_ar.sight()]

def scope4():
    """Short 4x scope: cast body, rubber eye cup, and a candy cane that catches the light on its back and feeds the mark in the glass."""
    o = lathe([(-70, 0), (-70, 22.6), (-69, 23.4), (-57, 23.4), (-55, 22.2), (-50, 19.2), (-40, 18.4), (24, 18.4), (34, 21.4), (40, 23.6), (62, 24.2), (64, 25), (69, 25), (70, 24.2), (70, 0)], S, y=Y, seg=60)
    core = prism(rounded(sym([(13, 3, 1), (14, 11, 4), (20.6, Y - 11, 5), (21.4, Y + 2, 6), (15, Y + 17, 6), (7.4, Y + 23.4, 3)]), 5), -45, 30, S, 'f', bev=2.2)
    o = union(o, core, slab([(-40, 2, 1), (40, 2, 1), (50, Y - 15, 6), (44, Y - 6, 4), (-46, Y - 6, 4), (-44, Y - 15, 4)], 25, S, seg=5, bev=1.6))
    o = cut(o, lathe([(-80, 0), (-80, 21.8), (-68, 21.4), (-66.6, 20.2), (-62, 19.8), (-62, 0)], 'dark', y=Y, seg=60), lathe([(80, 0), (80, 23), (66, 22.6), (60, 20.6), (56, 20.4), (56, 0)], 'dark', y=Y, seg=60))
    for s in (-1, 1): o = cut(o, slab(rounded([(-30, Y - 18, 3), (18, Y - 18, 3), (24, Y - 8, 3), (-30, Y - 8, 3)], 4), 2.6, S, s * 17.4, bev=.5, bseg=1))
    o = cut(o, prism(rounded(rect(-3.8, Y + 19.4, 3.8, Y + 30, 1.4), 3), -38, 25, S, 'f'))
    out = [o]
    # the cane, lying in its groove, held by two gold clips
    c = lathe([(-37, 0), (-37, 2.2), (-36, 3.1), (23, 3.1), (24, 2.2), (24, 0)], 'candy', y=Y + 22.4, seg=24); out.append(c)
    for f in (-30, 17): out.append(cut(prism(rounded(rect(-6, Y + 18, 6, Y + 26.7, 2.4), 4), f - 2.4, f + 2.4, 'gold', 'f', bev=.5, bseg=1), rod(0, Y + 22.4, f - 9, f + 9, 3.0, 'gold', 24)))
    # ribbed rubber eye cup and gold rings
    cup = lathe([(-71.4, 20.6), (-71.4, 23.4), (-70.4, 24.6), (-58.4, 24.6), (-57.4, 23.2), (-57.4, 21.6), (-71.4, 20.6)], 'rubber', y=Y, seg=60); out.append(cut(cup, *spin(lambda i: box(0, 25, -64, 1.5, 1.7, 8.4, 'rubber'), 34, Y)))
    for f, r in ((-55.2, 22.8), (37.6, 23.6)): out.append(lathe([(f - 1.2, 17), (f - 1.2, r), (f - .5, r + .7), (f + .5, r + .7), (f + 1.2, r), (f + 1.2, 17), (f - 1.2, 17)], 'gold', y=Y, seg=60))
    def cap(r, l):
        c = cut(prism(knurl(r, .6, 28), 0, l, 'graphite', 'f'), box(0, 0, l, r * 1.35, 1.8, 2.2, 'graphite')); return join([c, lathe([(-.8, 0), (-.8, r + .9), (1.4, r + .9), (1.4, 0)], S, seg=30)])
    out += [move(cap(8.2, 7), 20.6, -8, Y + 1, rz=-90), move(cap(8.2, 5), -20.6, -8, Y + 1, rz=90)]
    base = slab([(-38, 1), (38, 1), (38, 5, 2), (30, 8, 3), (-30, 8, 3), (-38, 5, 2)], 25.4, K, seg=4, bev=1.2); out += [base] + clamp(-34, 34, bolts=(-22, 22))
    out += [star(-20.4, Y - 13, 14, 5.4, -1)] + [screw(s * 14.2, 5.2, f, 1.7, 'darkSteel', s, .8) for s in (-1, 1) for f in (-34, 34)]
    return out

def ironRear():
    """Standing back-up sight: a ring to look through on a folding leg."""
    b = cut(box(0, 2.4, 0, 22, 7.0, 25, K, 1.1, r=2), box(0, 7, -4, 13.4, 6, 20, K)); out = [b]
    leg = prism(rounded([(-6.4, 2, 1), (6.4, 2, 1), (5.4, 18, 4), (9.2, 27, 4), (9.2, 39, 5), (4.6, 43, 4), (-4.6, 43, 4), (-9.2, 39, 5), (-9.2, 27, 4), (-5.4, 18, 4)], 5), -8.2, -3.8, S, 'f', bev=.8)
    leg = cut(leg, lathe([(-20, 0), (-20, 8.6), (-7.4, 7.6), (-6.2, 6.2), (-3, 6.2), (-3, 0)], S, y=Y, seg=48), prism(rounded(rect(-2.6, 8, 2.6, 19, 2.4), 5), -20, 20, S, 'f')); leg = cut(leg, rod(0, Y, -20, 20, 5.8, S, 48)); out.append(leg)
    out.append(lathe([(-7.2, 5.8), (-7.2, 6.7), (-8.2, 7.0), (-8.6, 6.7), (-8.6, 6.0), (-8.2, 5.8), (-7.2, 5.8)], 'gold', y=Y, seg=48))
    out.append(pin(-10.8, 10.8, 3.2, -6, 1.7, 'darkSteel', 12)); out.append(move(prism(knurl(4, .5, 20), 9.0, 12.6, K, 'x', bev=0), 0, -6, Y - 6)); out.append(screw(12.6, Y - 6, -6, 2.0, 'darkSteel', 1, .6, 'x', 'slot'))
    out.append(slab([(-12.4, -7, 1), (12.4, -7, 1), (12.4, 1, 1), (-12.4, 1, 1)], 3.4, K, -11.6, bev=.6)); out.append(slab([(-12.4, -7, 1), (12.4, -7, 1), (12.4, 1, 1), (-12.4, 1, 1)], 3.4, K, 11.6, bev=.6)); out.append(screw(-13.2, -2.6, 0, 2.6, 'darkSteel', -1, 1))
    return out
def ironFront():
    """Standing front post between two ears; the tip is what you aim with. A small red berry glows in it."""
    b = cut(box(0, 2.4, 0, 22, 7.0, 27, K, 1.1, r=2), box(0, 7, 4, 12, 6, 24, K)); out = [b]
    leg = prism(rounded([(-6.2, 2, 1), (6.2, 2, 1), (6.2, 15, 3), (14.4, 24, 5), (15.4, 43, 2), (12.4, 44.6, 1), (11.0, 30, 6), (5, 22.4, 4), (-5, 22.4, 4), (-11.0, 30, 6), (-12.4, 44.6, 1), (-15.4, 43, 2), (-14.4, 24, 5), (-6.2, 15, 3)], 5), 3.6, 9.8, S, 'f', bev=.7)
    out += [cut(leg, prism(rounded(rect(-2.4, 7, 2.4, 17, 2.2), 5), -20, 30, S, 'f')), rody(0, 6.7, 20, 28.4, 2.6, 'darkSteel', 14, .3), prism(rounded([(-1.8, 27), (1.8, 27), (1.5, Y, .3), (-1.5, Y, .3)], 3), 5.6, 7.8, S, 'f'), rod(0, Y - 2.4, 5.2, 5.8, 1.15, 'glowRed', 14)]
    out.append(pin(-10.8, 10.8, 3.2, 7, 1.7, 'darkSteel', 12)); out += [slab([(-13.4, -7, 1), (13.4, -7, 1), (13.4, 1, 1), (-13.4, 1, 1)], 3.4, K, s * 11.6, bev=.6) for s in (-1, 1)] + [screw(-13.2, -2.6, 0, 2.6, 'darkSteel', -1, 1)]
    return out

def silencer(L=190, r=19, knit=(50, 134)):
    """Steel can in a knitted sleeve, a gold ring and a ribbon at the back."""
    a, b = knit
    o = lathe([(-7, 0), (-7, 9), (0, 9), (0, r - 4), (1.6, r - 1.6), (3.4, r - .6), (13, r - .6), (14, r - 1.8), (15.4, r - 1.8), (16.4, r - .4), (L - 18, r - .4), (L - 17, r - 1.8), (L - 15.4, r - 1.8), (L - 14.4, r - .4), (L - 3, r - .4), (L - .8, r - 1.2), (L, r - 3), (L, 0)], K, seg=64)
    o = cut(o, *spin(lambda i: box(0, r, 8.4, 3.2, 2.6, 7.4, K, .5, 1), 14, 0), lathe([(L - 3.4, 0), (L - 3.4, r - 6), (L + 4, r - 4.6), (L + 4, 0)], 'dark', seg=48), rod(0, 0, L - 40, L + 9, 5.2, 'dark', 28))
    out = [o, lathe([(L - 5.4, 5.3), (L - 5.4, 10), (L - 2.4, 9), (L - 2.4, 5.3), (L - 5.4, 5.3)], 'steel', seg=36)] + spin(lambda i: rod(0, r - 8.6, L - 4, L - 2.6, 1.3, 'dark', 10), 6, 0)
    n = 10; puff = [(a + (b - a) * i / n, r + .5 + 1.5 * math.sin(math.pi * i / n) ** .5) for i in range(n + 1)]
    out.append(lathe([(a, r - 1.6)] + puff + [(b, r - 1.6), (a, r - 1.6)], 'nordic', seg=64))
    for q in (a - 3.4, b + 3.4): out.append(cut(lathe([(q - 4.6, r - 1.6), (q - 4.6, r + .6), (q - 3.6, r + 1.7), (q + 3.6, r + 1.7), (q + 4.6, r + .6), (q + 4.6, r - 1.6), (q - 4.6, r - 1.6)], 'cream', seg=72), *spin(lambda i: box(0, r + 2, q, 1.0, 1.5, 12, 'cream'), 36, 0)))
    f = a - 14; out.append(lathe([(f - 3.4, r - 1.6), (f - 3.4, r + .6), (f - 2.4, r + 1.4), (f + 2.4, r + 1.4), (f + 3.4, r + .6), (f + 3.4, r - 1.6), (f - 3.4, r - 1.6)], 'gold', seg=64)); out.append(bow(-r - 1.3, 1, f, .62, 'ribbon', -1))
    out.append(lathe([(L - 13, r - 1.6), (L - 13, r + .1), (L - 12.4, r + .6), (L - 10.6, r + .6), (L - 10, r + .1), (L - 10, r - 1.6), (L - 13, r - 1.6)], 'gold', seg=64))
    return out
def silencerS(): return silencer(138, 16.4, (40, 92))

FNS = {'dot': dot, 'reflex': reflex, 'holo': holo, 'scope4': scope4, 'ironRear': ironRear, 'ironFront': ironFront, 'silencer': silencer, 'silencerS': silencerS,
       'magAr': lambda: gun_ar.mag(72), 'magSmg': lambda: gun_smg.mag(56), 'magSniper': lambda: gun_sniper.mag(38), 'magPistol': lambda: gun_pistol.mag(34), 'magDmr': lambda: gun_dmr.mag(40)}
STEP = 400
AT = {n: i * STEP for i, n in enumerate(FNS)}
PARTS = {n: (lambda n=n, fn=fn: [move(q, 0, AT[n], 0) for q in fn()]) for n, fn in FNS.items()}
NEAR = dict(dot=1.5, reflex=1.8, holo=1.35, scope4=1.6, ironRear=2.0, ironFront=1.5, silencer=.95, silencerS=1.0, magAr=.62, magSmg=.6, magSniper=.6, magPistol=.75, magDmr=.6)
NAMES = list(FNS)
def share(c, n, mat):
    """How sharp each spot needs to be: most for what stands right before the eye."""
    k = NAMES[max(0, min(len(NAMES) - 1, round(c[1] / STEP)))]; w = NEAR[k]; f = c[1] - AT[k]
    if mat == 'dark': return .25
    if k in ('dot', 'holo', 'scope4', 'ironRear') and n.y < -.5: w *= 1.4       # the side the player looks at
    if n.z < -.6: w *= .5
    if k.startswith('silencer') and mat == 'nordic': w *= .8
    return w
if __name__ == '__main__': run('parts', PARTS, None, share, [(lambda n=n, fn=fn: fn()) for n, fn in FNS.items()], None, home=AT)
