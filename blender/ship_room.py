# What is inside the ship: a board of 4 x 4 metres with instruments, screens, papers and furniture fronts in their real size.
#   bash tools/turn.sh bash blender/ship_sheets.sh 2048 room      writes also src/world/ship-parts-room.js
# mask: under .25 cut away, .5 plain, over .7 shines by itself.
from ship_paint import *
from ship_sheets import painted
import ship_fit
from ship_fit import sbox, disc, seg, text, wide
M = 4.; PLACES = {}
for q in [('chart', 0, 0, 2, 1), ('console', 2, 0, 1.25, .75), ('radar', 3.25, 0, .75, .75), ('books', 2, .75, 1.25, .25), ('meters', 3.25, .75, .75, .25), ('rack', 0, 1, .75, 1.75), ('plot', .75, 1, 1, .75), ('switch', 1.75, 1, .75, 1), ('tools', 2.5, 1, 1.5, .75), ('notice', 2.5, 1.75, 1, .625), ('clock', 3.5, 1.75, .375, .375), ('teleg', 3.5, 2.125, .375, .375),
          ('screen', .75, 1.75, .5, .5), ('sonar', 1.25, 1.75, .5, .5), ('stove', .75, 2.25, .75, .875), ('drawers', 1.75, 2, .75, .875), ('radio', 2.5, 2.375, .75, .5), ('tins', 3.25, 2.5, .75, .375), ('signA', 0, 2.75, .375, .1875), ('signW', .375, 2.75, .375, .1875), ('signE', 0, 2.9375, .375, .1875), ('signG', .375, 2.9375, .375, .1875),
          ('gunfront', 0, 3.125, 1.75, .875), ('gunpan', 1.75, 2.875, 1.75, .5625), ('planks', 1.75, 3.4375, 1.25, .5625), ('cloth', 3, 3.5, .5, .5), ('lino', 3.5, 2.875, .5, .5), ('menu', 3.5, 3.375, .5, .625), ('leather', 1.5, 2.25, .25, .875), ('brassy', 3.875, 1.75, .125, .75)]: PLACES[q[0]] = q[1:]
PAPER, INK, CREAM = 0xd9ceb0, 0x26303a, 0xcfc9b8

def room(N):
    s = Sheet(N, M, 14); n = s.n; top = M - s.y; coat = np.broadcast_to(hexc(0x808b94), (n, n, 3)).copy(); worn = np.full((n, n), -.10, np.float32); s.stop = np.zeros((n, n), bool); after = []; rough = np.full((n, n), -1., np.float32); rng = np.random.default_rng(24); cloud, kept = s.cloud, {}
    def remember(*q):
        if q not in kept:
            if len(kept) > 5: kept.pop(next(iter(kept)))
            kept[q] = cloud(*q)
        return kept[q]
    s.cloud = remember
    def at(name): x, y, w, h = PLACES[name]; a = (slice(int(round(y * s.px)), int(round((y + h) * s.px))), slice(int(round(x * s.px)), int(round((x + w) * s.px)))); return a, s.x[a] - x, h - (top[a] - y), w, h
    for q in PLACES: a, *_ = at(q); s.stop[a[0].start, a[1]] = True
    up = lambda a, d, mm, bev=.004: s.h.__setitem__(a, s.h[a] + mm * ss(d, 0, bev))
    col = lambda a, d, c, soft=.0012: coat.__setitem__(a, lerp(coat[a], hexc(c), ss(d, -soft, soft)))
    ink = lambda a, d, c, k=.9: after.append(('ink', a, d, c, k))
    glow = lambda a, d, c, k=.9: after.append(('glow', a, d, c, k))
    lay = lambda a, c, r: after.append(('lay', a, c, r))                         # own colour instead of paint
    def bolt(a, u, v, x, y, r=.007, mm=4): d = disc(u, v, x, y, r); up(a, d, mm, .003); up(a, .0012 - np.minimum(np.abs(u - x), 9), -1.5, .001) if 0 else None
    def words(a, u, v, t, cx, y, h, c=CREAM, wd=1., wt=1., k=.9): ink(a, text(u, v, t, cx - wide(t, h, wd) / 2, y, h, wd, wt), c, k)
    def dial(a, u, v, x, y, r, val=.6, face=0xd8d2bd, hand=0x8a1c14, ticks=11): # round instrument: rim, glass, scale and needle
        q = np.hypot(u - x, v - y); t = np.arctan2(u - x, v - y); up(a, r - q, 14, .005); up(a, r * .84 - q, -7, .003); col(a, r - q, 0x1f2428); ink(a, r * .82 - q, face, 1.); sw = 2.3
        m = np.abs((t + sw) / (2 * sw) * (ticks - 1) % 1 - .5); m = (.5 - m) * 2 * sw / (ticks - 1) * r * .7; ink(a, np.where(np.abs(t) < sw + .03, np.minimum(.0016 - m, np.minimum(r * .74 - q, q - r * .58)), -1), INK); A = -sw + 2 * sw * val; ink(a, np.maximum(seg(u, v, (x - np.sin(A) * r * .15, y - np.cos(A) * r * .15), (x + np.sin(A) * r * .62, y + np.cos(A) * r * .62), r * .022), r * .08 - q), hand, 1.); after.append(('shine', a, r * .84 - q))
    def lamp(a, u, v, x, y, c, r=.010, on=1.): up(a, r * 1.5 - np.hypot(u - x, v - y), 4, .003); col(a, r * 1.5 - np.hypot(u - x, v - y), 0x23282c); glow(a, r - np.hypot(u - x, v - y), c, on)
    def switch(a, u, v, x, y, on=1): up(a, sbox(u, v, x, y, .022, .034, .004), 3, .002); col(a, sbox(u, v, x, y, .022, .034, .004), 0x23282c); up(a, sbox(u, v, x, y + (.006 if on else -.006), .010, .018, .004), 9, .003); col(a, sbox(u, v, x, y + (.006 if on else -.006), .009, .017, .004), 0xc9ccc9)
    def knob(a, u, v, x, y, r=.022, t=.5): q = np.hypot(u - x, v - y); up(a, r - q, 15, .004); col(a, r - q, 0x1b1f22); ink(a, seg(u, v, (x, y), (x + np.sin(t) * r * .85, y + np.cos(t) * r * .85), .0018), CREAM, 1.)
    def frame(a, u, v, w, h, c=0x3c464d, e=.012, mm=6): coat[a] = hexc(0x2b3237); D = sbox(u, v, w / 2, h / 2, w - e, h - e, .012); up(a, D, mm, .005); col(a, D, c); return D
    def crt(a, u, v, x, y, w, h, base): # a screen: bezel, bulging glass, lines
        D = sbox(u, v, x, y, w + .04, h + .04, .035); up(a, D, 12, .008); col(a, D, 0x1c2023); I = sbox(u, v, x, y, w, h, .025); up(a, I, -9, .006); after.append(('crt', a, I, base, u, v, x, y, w, h)); return I

    # --- the sea chart: coast, depths, course to the north
    a, u, v, w, h = at('chart'); D = sbox(u, v, w / 2, h / 2, w - .02, h - .02, .004); c = np.broadcast_to(hexc(PAPER), coat[a].shape).copy(); f = s.cloud(.9, 2.6, 3)[a]; f2 = s.cloud(.75, 2.2, 5)[a]; land = ss(f * .75 + f2 * .25 + (np.abs(u - 1.0) - .55) * .55, .60, .612); depth = np.clip(f * .75 + f2 * .25 + (np.abs(u - 1.0) - .55) * .55, 0, 1)
    c = lerp(c, hexc(0xa9c2c4), ss(.60 - depth, 0, .30) * .8); c = lerp(c, hexc(0xc7ac73), land); lines = np.max([.0011 - np.abs(depth - k) * .9 for k in (.30, .37, .44, .51, .60)], 0); c = lerp(c, hexc(INK), ss(lines, -.0004, .0008) * .55); g = np.minimum(np.abs(u % .25 - .125), np.abs(v % .25 - .125)); c = lerp(c, hexc(INK), ss(.0009 - g, 0, .0006) * .35)
    for i in range(46): x, y = rng.uniform(.08, 1.9), rng.uniform(.08, .9); j, k = int((1 - y / h) * land.shape[0]), int(x / w * land.shape[1]); (land[j, k] < .1) and c.__setitem__(slice(None), lerp(c, hexc(INK), ss(text(u, v, str(rng.integers(3, 88)), x, y, .015), -.0006, .0008) * .7))
    pts = [(.34, .16), (.62, .30), (.86, .34), (1.10, .52), (1.22, .74), (1.36, .88)]
    for p, q in zip(pts, pts[1:]): L = np.hypot(q[0] - p[0], q[1] - p[1]); t = ((u - p[0]) * (q[0] - p[0]) + (v - p[1]) * (q[1] - p[1])) / L; c = lerp(c, hexc(0xa3201a), ss(np.where((t / .03) % 1 < .62, seg(u, v, p, q, .0024), -1), -.0006, .0008) * .85)
    for p in pts: c = lerp(c, hexc(0xa3201a), ss(.0018 - np.abs(np.hypot(u - p[0], v - p[1]) - .010), 0, .001))
    q = np.hypot(u - 1.70, v - .24); t = np.arctan2(u - 1.70, v - .24); star = np.maximum(.105 * (1 - np.abs(((t / (np.pi / 2) + .5) % 1) - .5) * 5.4) - q * .4, .060 * (1 - np.abs(((t / (np.pi / 2)) % 1) - .5) * 5.4) - q * .4); c = lerp(c, hexc(INK), ss(star, 0, .002) * .8); c = lerp(c, hexc(INK), ss(.0014 - np.minimum(np.abs(q - .125), np.abs(q - .112)), 0, .001) * .8); c = lerp(c, hexc(INK), ss(text(u, v, 'N', 1.688, .378, .03), -.0006, .0008))
    c = lerp(c, hexc(INK), ss(text(u, v, 'NORTHERN APPROACHES', .10, .90, .040, .9), -.0006, .0008) * .9); c = lerp(c, hexc(0xa3201a), ss(text(u, v, 'SLEIGH ROUTE 24', 1.40, .86, .022, .9), -.0006, .0008)); stain = np.hypot(u - .42, v - .70); c = lerp(c, hexc(0x8a6034), ss(.0045 - np.abs(stain - .043 + (f2 - .5) * .01), 0, .004) * .45)
    fold = np.minimum.reduce([np.abs(u - .5), np.abs(u - 1.), np.abs(u - 1.5), np.abs(v - .5)]); c = c * (1 - .16 * ss(.004 - fold, 0, .004))[..., None]; c = c * (.90 + .16 * s.cloud(3, 2., 8)[a])[..., None]; s.h[a] += ss(.006 - fold, 0, .006) * .9 + s.cloud(2.5, 2.4, 9)[a] * 3; lay(a, lerp(np.broadcast_to(hexc(0x3a2a1c), c.shape), c, ss(D, 0, .001)), .78)
    # --- instruments
    a, u, v, w, h = at('console'); frame(a, u, v, w, h, 0x5d6b64); [bolt(a, u, v, x, y) for x in (.03, w / 2, w - .03) for y in (.03, h - .03)]
    for i, x in enumerate((.16, .40, .64)): dial(a, u, v, x, .57, .098, (.35, .72, .5)[i]); words(a, u, v, ('KNOTS', 'DEPTH', 'WIND')[i], x, .425, .020)
    dial(a, u, v, .98, .53, .165, .62, 0x18221f, 0xe0b040, 17); words(a, u, v, 'HEADING', .98, .315, .022)
    for i in range(12): switch(a, u, v, .09 + i * .054, .26, i % 5 != 2); lamp(a, u, v, .09 + i * .054, .315, (0xff5030, 0x60e070, 0xffb040)[(i * 7 + i // 3) % 3], .007, 1. if i % 4 else .25)
    for i in range(6): knob(a, u, v, .11 + i * .11, .14, .026, i * 1.3 - 2); words(a, u, v, str(i + 1), .11 + i * .11, .070, .018)
    for i in range(8): up(a, sbox(u, v, .82 + (i % 4) * .085, .20 - (i // 4) * .085, .062, .062, .010), 9, .005); col(a, sbox(u, v, .82 + (i % 4) * .085, .20 - (i // 4) * .085, .062, .062, .010), (0x9b231b, 0xc9c4b2, 0xc9c4b2, 0x2f6a45, 0xc9c4b2, 0xc48a24, 0xc9c4b2, 0xc9c4b2)[i])
    a, u, v, w, h = at('meters'); frame(a, u, v, w, h, 0x4a555b); [dial(a, u, v, x, .125, .092, k) for x, k in ((.135, .3), (.375, .66), (.615, .48))]
    a, u, v, w, h = at('radar'); frame(a, u, v, w, h, 0x4f5b62); q = np.hypot(u - .375, v - .41); t = np.arctan2(u - .375, v - .41); up(a, .305 - q, 14, .008); up(a, .272 - q, -10, .006); col(a, .305 - q, 0x1c2023); after.append(('radar', a, .272 - q, q, t, u, v)); [knob(a, u, v, x, .055, .020, x * 9) for x in (.10, .20, .55, .65)]; [bolt(a, u, v, x, y) for x in (.03, w - .03) for y in (.03, h - .03)]; words(a, u, v, 'RADAR', .375, .045, .022)
    a, u, v, w, h = at('plot'); frame(a, u, v, w, h, 0x4f5b62); I = crt(a, u, v, .5, .40, .88, .58, 0x04141c)     # the port from above, with the three places
    for x, y, ww, hh in ((.5, .16, .78, .035), (.5, .50, .30, .12), (.20, .42, .10, .05), (.80, .42, .10, .05), (.25, .60, .12, .04), (.75, .60, .12, .04), (.35, .33, .08, .03), (.65, .33, .08, .03), (.12, .53, .05, .10), (.88, .53, .05, .10)): glow(a, .0022 - np.abs(sbox(u, v, x, y, ww, hh, .004)), 0x3fb8d8, .75)
    for x, y, ch, c in ((.5, .16, 'A', 0xffb040), (.5, .50, 'B', 0xffb040), (.5, .645, 'C', 0xffb040)): glow(a, .003 - np.abs(np.hypot(u - x, v - y) - .030), c, 1.); glow(a, text(u, v, ch, x - .0117, y - .0175, .035), c, 1.)
    for i in range(11): x, y = rng.uniform(.12, .88), rng.uniform(.22, .66); glow(a, disc(u, v, x, y, .006), (0xff5030, 0x70ff90)[i % 2], .9)
    words(a, u, v, 'BREAKWATER', .5, .035, .024); [lamp(a, u, v, x, .045, c) for x, c in ((.08, 0x60e070), (.12, 0xffb040), (.90, 0xff5030))]
    a, u, v, w, h = at('screen'); frame(a, u, v, w, h, 0x4f5b62); crt(a, u, v, .25, .28, .40, .32, 0x1a0e02)
    for i, t in enumerate(('WATCH 24 DEC', 'WIND NW 6', 'TEMP -24', 'SLEIGH 1 AIR', 'ETA 00 00')): glow(a, text(u, v, t, .075, .385 - i * .055, .026, .82), 0xffa030, .95)
    [knob(a, u, v, x, .055, .015, x * 11) for x in (.32, .38, .44)]; lamp(a, u, v, .07, .055, 0x60e070, .007)
    a, u, v, w, h = at('sonar'); frame(a, u, v, w, h, 0x4f5b62); crt(a, u, v, .25, .28, .40, .32, 0x02140c); f = .30 + .035 * np.sin(u * 40) * np.sin(u * 13) + .02 * np.sin(u * 97); I = sbox(u, v, .25, .28, .39, .31, .025); [glow(a, np.minimum(I, .0016 - np.abs(v - f - k * .032 * (1 + .4 * np.sin(u * 23 + k)))), 0x50ff90, 1. - abs(k) * .22) for k in (-3, -2, -1, 0, 1)]; [knob(a, u, v, x, .055, .015, x * 7) for x in (.06, .12, .44)]
    a, u, v, w, h = at('rack'); frame(a, u, v, w, h, 0x39434a, .008, 3); y = .05                                             # racks of drawers with handles, lamps and small dials
    for i, hh in enumerate((.20, .26, .15, .30, .15, .22, .32)):
        D = sbox(u, v, w / 2, y + hh / 2, w - .06, hh - .012, .006); up(a, D, 9, .004); col(a, D, (0x56636a, 0x5d6b64, 0x56636a, 0x4a555b)[i % 4]); [(bolt(a, u, v, x, yy, .006, 3)) for x in (.045, w - .045) for yy in (y + .022, y + hh - .034)]; [up(a, sbox(u, v, x, y + hh / 2, .014, hh * .55, .006), 16, .005) for x in (.075, w - .075)]
        if i in (0, 5): [up(a, sbox(u, v, .375, y + .035 + k * .024, .44, .009, .004), -6, .002) for k in range(int((hh - .06) / .024))]
        elif i == 1: [dial(a, u, v, x, y + hh / 2 + .015, .070, k) for x, k in ((.19, .4), (.375, .7), (.56, .55))]
        elif i == 3: glow_ = [lamp(a, u, v, .16 + (k % 8) * .062, y + .07 + (k // 8) * .05, (0x60e070, 0xffb040, 0xff5030, 0x60e070, 0x60b0ff)[(k * 5 + k // 8) % 5], .008, 1. if (k * 7) % 3 else .2) for k in range(32)]
        elif i == 6: up(a, disc(u, v, .25, y + .16, .105), 5, .006); up(a, disc(u, v, .50, y + .16, .105), 5, .006); [(up(a, .012 - np.abs(np.hypot(u - x, v - y - .16) - .065), 6, .005), up(a, .022 - np.hypot(u - x, v - y - .16), 10, .005), col(a, .062 - np.hypot(u - x, v - y - .16), 0x2a2320)) for x in (.25, .50)]
        else: [switch(a, u, v, .17 + k * .058, y + hh * .45, (k * 5) % 3 > 0) for k in range(8)]; [lamp(a, u, v, .17 + k * .058, y + hh * .80, 0xffb040, .006, .9 if k % 3 else .2) for k in range(8)]
        y += hh
    a, u, v, w, h = at('switch'); frame(a, u, v, w, h, 0x5d6b64)
    for i in range(3): dial(a, u, v, .15 + i * .225, .86, .080, (.5, .62, .44)[i])
    for j in range(2):
        for i in range(4): x, y = .125 + i * .167, .60 - j * .27; D = sbox(u, v, x, y, .115, .20, .008); up(a, D, 7, .004); col(a, D, 0x20262a); up(a, sbox(u, v, x, y + (.03 if (i + j) % 3 else -.03), .030, .085, .010), 22, .007); col(a, sbox(u, v, x, y + (.03 if (i + j) % 3 else -.03), .030, .085, .010), 0x8a1c14 if (i + 2 * j) % 4 == 0 else 0xbfc4c2); lamp(a, u, v, x, y + .118, 0x60e070 if (i + j) % 3 else 0xff5030, .007)
    words(a, u, v, 'DECK LAMPS   TREE   GALLEY', w / 2, .165, .018); words(a, u, v, 'DO NOT OPEN BEFORE CHRISTMAS', w / 2, .065, .021, 0xd6a832, .72); [bolt(a, u, v, x, y) for x in (.03, w - .03) for y in (.03, h - .03)]
    # --- walls: tools, notices, books, clock
    def timber(a, c=0x8a6238, dark=1.): g = s.photo('brown_planks_03', 'color', 2., .3, .2)[a]; k = grey(g); return np.clip(hexc(c) * (k / k.mean())[..., None] * dark, 0, 1)
    a, u, v, w, h = at('tools'); c = timber(a, 0x7a6248); D = sbox(u, v, w / 2, h / 2, w - .02, h - .02, .006); hole = np.hypot(u % .05 - .025, v % .05 - .025); c = c * (1 - .7 * ss(.004 - hole, 0, .001))[..., None]; up(a, D, 6, .003); s.h[a] -= 3 * ss(.004 - hole, 0, .001); st, wd, rd = 0xa9b0b4, 0xb07a3c, 0x9a241a; T = []
    def tool(d, k, mm=14, bev=.005): sh = np.roll(d, (int(.006 * s.px), int(.004 * s.px)), (0, 1)); T.append((d, k, sh)); up(a, d, mm, bev)
    tool(seg(u, v, (.12, .12), (.12, .50), .013), wd); tool(sbox(u, v, .12, .53, .13, .045, .010), st, 26); tool(seg(u, v, (.30, .14), (.30, .36), .017), rd); tool(seg(u, v, (.30, .36), (.30, .60), .006), st, 9)
    q = np.hypot(u - .46, v - .55); tool(np.maximum(seg(u, v, (.46, .20), (.46, .50), .012), np.minimum(.040 - q, np.maximum(.016 - np.abs(v - .57), 0) * -1 + np.where((v > .55) & (np.abs(u - .46) < .015), -1, 9))), st, 12)
    tool(np.minimum(np.minimum(v - .20 - (u - .60) * .28, .42 + (u - .60) * .02 - v), np.minimum(u - .60, .98 - u)), st, 5, .003); tool(sbox(u, v, 1.03, .32, .11, .17, .035), wd, 18); tool(seg(u, v, (.62, .52), (.95, .52), .010), st, 8); tool(sbox(u, v, .62, .545, .05, .06, .006), st, 14); tool(sbox(u, v, .74, .56, .035, .075, .006), rd, 14)
    [tool(seg(u, v, (x, .64 - k), (x, .64), .0055), (0xc9b27a, 0x8fa6b4)[i % 2], 7) for i, (x, k) in enumerate(((.80, .09), (.84, .11), (.88, .08), (.92, .12)))]; q = np.hypot(u - 1.28, v - .40); tool(np.maximum(.012 - np.abs(q - .10), seg(u, v, (1.28, .50), (1.28, .64), .006)), 0xb03028, 14); tool(sbox(u, v, 1.28, .14, .26, .10, .012), 0x3f6a4a, 20); [tool(seg(u, v, (1.17 + i * .045, .19), (1.17 + i * .045, .26 + (i % 3) * .02), .006), (0xc9b27a, 0xb03028, 0xd9d2bd)[i % 3], 10) for i in range(6)]
    for d, k, sh in T: c = c * (1 - .55 * ss(sh, -.003, .006))[..., None]
    for d, k, sh in T: c = lerp(c, hexc(k) * (.80 + .22 * s.cloud(20, 1.8, 33, 1, 7)[a] + .16 * ss(d, 0, .012))[..., None], ss(d, -.0006, .0008))
    lay(a, c, .55)
    a, u, v, w, h = at('notice'); D = sbox(u, v, .5, h / 2, w - .02, h - .02, .004); I = sbox(u, v, .5, h / 2, w - .08, h - .08, .003); g = s.cloud(110, 1.2, 50)[a]; c = lerp(timber(a, 0x5a3c24), hexc(0xa8804e) * (.7 + .6 * g)[..., None], ss(I, 0, .001)); up(a, D, 12, .004); up(a, I, -6, .003); s.h[a] += (g - .5) * .8 * ss(I, 0, .002)
    def sheet(x, y, ww, hh, ang, colr, fn=None, pin=0xb02018):
        nonlocal c; ca, sa = np.cos(ang), np.sin(ang); p, q = (u - x) * ca + (v - y) * sa, (v - y) * ca - (u - x) * sa; d = np.minimum(ww / 2 - np.abs(p), hh / 2 - np.abs(q)); c = c * (1 - .45 * ss(np.roll(d, (int(.005 * s.px), int(.003 * s.px)), (0, 1)), -.004, .005))[..., None]; k = np.broadcast_to(hexc(colr), c.shape).copy(); k = fn(k, p, q) if fn else k; c = lerp(c, k * (.94 + .08 * s.cloud(6, 2, 51)[a])[..., None], ss(d, 0, .0008)); s.h[a] += ss(d, 0, .001) * 1.2 + ss(d, 0, .02) * np.abs(q) / hh * 3; z = .007 - np.hypot(p, q - hh / 2 + .018); c = lerp(c, hexc(pin), ss(z, 0, .001)); up(a, z, 7, .004)
    I_ = lambda k, d, colr, m=.9: lerp(k, hexc(colr), ss(d, -.0006, .0008) * m)
    def roster(k, p, q):
        k = I_(k, text(p, q, 'WATCH LIST', -.085, .115, .022, .85), 0x7a1f18)
        for i in range(8): k = I_(k, seg(p, q, (-.085, .085 - i * .026), (-.085 + .05 + .06 * ((i * 37) % 10) / 10, .085 - i * .026), .0022), INK, .7); k = I_(k, .0012 - np.abs(np.abs(sbox(p, q, .080, .085 - i * .026, .014, .014)) - .001), INK, .7)
        return k
    def tree(k, p, q):                                                             # drawn by a child
        for i in range(3): k = I_(k, np.minimum((q + .06 - i * .042), (.075 - i * .018 - np.abs(p) * 1.05) - (q + .06 - i * .042)) * .7, 0x3d7a44, .85)
        k = I_(k, sbox(p, q, 0, -.075, .018, .03), 0x7a4a24); k = I_(k, .009 - np.hypot(p, q - .075), 0xe0b030)
        for i in range(9): k = I_(k, .005 - np.hypot(p - .05 * np.sin(i * 2.4) * (1 - i / 11), q + .05 - i * .012), (0xc02820, 0xe0b030, 0x3060b0)[i % 3])
        return I_(k, text(p, q, 'TO DAD', -.040, -.118, .020), 0xb02018)
    def boat(k, p, q): k = I_(k, np.minimum(q + .045, np.minimum(-.005 - q, .10 - np.abs(p) + q * .5)), 0x50606c); k = I_(k, sbox(p, q, 0, .015, .07, .035), 0x8a97a0); k = I_(k, seg(p, q, (.0, .03), (.0, .075), .003), INK); k = I_(k, .003 - np.abs(q + .05 + .006 * np.sin(p * 90)), 0x3070b0); return I_(k, .011 - np.hypot(p - .07, q - .06), 0xe0b030)
    def card(k, p, q): k = k * (1 - .35 * ss(q, -.06, .06))[..., None]; k = I_(k, .015 - np.hypot(p - .05, q - .025), 0xf0ead8); return I_(k, text(p, q, 'GREETINGS', -.075, -.045, .020, .9), 0xf0ead8)
    sheet(.18, .33, .24, .32, .03, 0xe2dac4, roster); sheet(.44, .36, .20, .27, -.06, 0xe9e4d6, tree, 0x3060b0); sheet(.70, .42, .24, .17, .05, 0xe9e4d6, boat); sheet(.70, .20, .19, .13, -.08, 0x2f4a74, card, 0xe0b030); sheet(.88, .30, .10, .28, .02, 0xd8c890, lambda k, p, q: I_(k, np.max([text(p, q, str(i + 21), -.030, .07 - i * .055, .036) for i in range(4)], 0), 0x7a1f18)); sheet(.46, .13, .28, .10, .02, 0xb8c4a0, lambda k, p, q: I_(k, text(p, q, 'NO SKATING ON DECK', -.128, -.014, .020, .72), INK)); lay(a, c, .72)
    a, u, v, w, h = at('books'); x = 0.; c = np.broadcast_to(hexc(0x1a120c), coat[a].shape).copy(); i = 0
    while x < w - .02:
        ww = rng.uniform(.022, .055); hh = rng.uniform(.165, .225); d = np.minimum(np.minimum(u - x, x + ww - .0015 - u), np.minimum(v - .006, hh - v)); k = (0x5a1c18, 0x1f3a4a, 0x2f4a30, 0x6a4a24, 0x3a2a40, 0x8a7a54, 0x23282c)[rng.integers(7)]; c = lerp(c, hexc(k) * (.8 + .3 * s.cloud(30, 1.6, 55)[a])[..., None], ss(d, 0, .001)); s.h[a] += np.where(d > 0, 20 + 9 * np.sqrt(np.clip(1 - ((u - x - ww / 2) / (ww / 2)) ** 2, 0, 1)) + rng.uniform(-5, 5), 0); y1 = hh * rng.uniform(.6, .8); c = lerp(c, hexc(0xc9a24a), ss(np.minimum(.0018 - np.minimum(np.abs(v - y1), np.abs(v - y1 + .014)), d), 0, .0006) * .85); c = lerp(c, hexc(0xc9a24a), ss(np.minimum(sbox(u, v, x + ww / 2, y1 - .035, ww * .5, .010), d), 0, .001) * .6); x += ww; i += 1
    lay(a, c, .6)
    a, u, v, w, h = at('clock'); q = np.hypot(u - w / 2, v - h / 2); t = np.arctan2(u - w / 2, v - h / 2); up(a, .175 - q, 24, .010); up(a, .150 - q, -12, .004); c = np.broadcast_to(hexc(0xb48638), coat[a].shape).copy() * (.8 + .35 * s.cloud(14, 1.8, 60)[a])[..., None]; c = lerp(c, hexc(0xe0dac6), ss(.150 - q, 0, .001)); m = .5 - np.abs((t / (np.pi / 6)) % 1 - .5); c = lerp(c, hexc(INK), ss(np.minimum(.0035 - m * np.pi / 6 * .13, np.minimum(.142 - q, q - .122)), 0, .0008)); A = 2 * np.pi * 23.6 / 12
    for ang, l, r in ((A, .085, .0045), (2 * np.pi * .60, .125, .003)): c = lerp(c, hexc(INK), ss(seg(u, v, (w / 2 - np.sin(ang) * .02, h / 2 - np.cos(ang) * .02), (w / 2 + np.sin(ang) * l, h / 2 + np.cos(ang) * l), r), 0, .0008))
    lay(a, c, .32); after.append(('cut', a, .176 - q))
    a, u, v, w, h = at('teleg'); q = np.hypot(u - w / 2, v - h / 2); t = np.arctan2(u - w / 2, v - h / 2); up(a, .175 - q, 14, .008); c = np.broadcast_to(hexc(0xb48638), coat[a].shape).copy() * (.8 + .35 * s.cloud(14, 1.8, 61)[a])[..., None]; sect = np.floor((t + np.pi) / (2 * np.pi / 8)); face = np.where((sect % 2 == 0)[..., None], hexc(0xdcd6c2), hexc(0xb8322a)); c = lerp(c, face, ss(np.minimum(.155 - q, q - .055), 0, .001)); c = lerp(c, hexc(INK), ss(.0014 - np.abs(((t + np.pi) / (2 * np.pi / 8) + .5) % 1 - .5) * .785 * q, 0, .0006) * ss(.155 - q, 0, .001))
    for i, wd_ in enumerate(('FULL', 'HALF', 'SLOW', 'STOP', 'SLOW', 'HALF', 'FULL', 'HO HO')): g = -np.pi + (i + .5) * np.pi / 4 + np.pi * 0; x, y = w / 2 + np.sin(g) * .112, h / 2 + np.cos(g) * .112; c = lerp(c, hexc(INK if i % 2 == 0 else 0xf0ead8), ss(text(u, v, wd_, x - wide(wd_, .019, .8) / 2, y - .0095, .019, .8), -.0005, .0007))
    lay(a, c, .30); after.append(('cut', a, .176 - q))
    # --- galley and workshop furniture
    a, u, v, w, h = at('stove'); D = frame(a, u, v, w, h, 0xc9c6b8, .01, 6); up(a, sbox(u, v, w / 2, .36, .62, .50, .03), 9, .008); up(a, sbox(u, v, w / 2, .37, .44, .28, .03), -8, .006); after.append(('oven', a, sbox(u, v, w / 2, .37, .43, .27, .025), u, v)); up(a, .012 - np.abs(v - .595) - ss(np.abs(u - w / 2) - .24, 0, .001), 26, .006); col(a, np.minimum(.012 - np.abs(v - .595), .25 - np.abs(u - w / 2)), 0xb9bec0); [knob(a, u, v, .12 + i * .13, .76, .028, i * 1.1 - 2) for i in range(5)]; lamp(a, u, v, .70, .82, 0xff5030, .007); words(a, u, v, 'GINGERBREAD ONLY', w / 2, .675, .018, 0x7a1f18)
    a, u, v, w, h = at('drawers'); frame(a, u, v, w, h, 0x5d6b64)
    for i in range(4): y = .115 + i * .212; D = sbox(u, v, w / 2, y, w - .05, .198, .010); up(a, D, 9, .005); up(a, sbox(u, v, w / 2, y + .02, .22, .026, .010), 16, .006); col(a, sbox(u, v, w / 2, y + .02, .22, .026, .010), 0xb9bec0); col(a, sbox(u, v, .13, y + .045, .12, .045, .003), 0xddd6c2); words(a, u, v, ('BELLS', 'SCREWS', 'PAINT', 'WHEELS')[i], .13, y + .036, .017, INK, .85)
    a, u, v, w, h = at('radio'); frame(a, u, v, w, h, 0x2f3a36, .01, 10); q = np.hypot(u - .19, v - .27); up(a, .155 - q, -6, .006); after.append(('hole', a, np.minimum(.150 - q, np.minimum(.0065 - np.abs(u % .016 - .008), .0065 - np.abs(v % .016 - .008)) - .0015))); glow(a, sbox(u, v, .53, .37, .32, .10, .008), 0xffc060, .72); ink(a, np.minimum(sbox(u, v, .53, .37, .30, .09), .0014 - np.abs(u % .02 - .01)) * np.where(v > .385, 1, 9) if 0 else np.minimum(.0014 - np.abs(u % .02 - .01), np.minimum(v - .365, .400 - v)) - np.where(np.abs(u - .53) > .15, 1, 0), 0x3a1c08); ink(a, .0022 - np.abs(u - .60) - np.where(np.abs(v - .37) > .045, 1, 0), 0xb01810, 1.); [knob(a, u, v, x, .20, .034, x * 5) for x in (.42, .53, .64)]; [switch(a, u, v, .40 + i * .055, .09, i % 2) for i in range(5)]; words(a, u, v, 'CAROLS', .19, .055, .024, 0xd6a832)
    a, u, v, w, h = at('tins'); c = np.broadcast_to(hexc(0x1d1712), coat[a].shape).copy(); x = .008; i = 0
    while x < w - .08:
        ww = (.10, .075, .12, .085, .10, .07, .11)[i % 7]; hh = (.20, .28, .16, .24, .30, .14, .22)[i % 7]; k = (0xa8281e, 0xd8cfb8, 0x2f5a44, 0xc99a3a, 0x274a6a, 0xd8cfb8, 0x7a4a2a)[i % 7]; d = np.minimum(np.minimum(u - x, x + ww - u), np.minimum(v - .012, hh - v)); r = np.clip(1 - ((u - x - ww / 2) / (ww / 2)) ** 2, 0, 1); s.h[a] += np.where(d > 0, np.sqrt(r) * 34, 0); z = hexc(k) * (.45 + .65 * np.sqrt(r) * (.85 + .3 * s.cloud(20, 1.8, 66)[a]))[..., None]; z = np.where((np.abs(v - hh * .5) < hh * .22)[..., None], hexc(0xe4dcc6) * (.5 + .55 * np.sqrt(r))[..., None], z); z = np.where((np.minimum(np.abs(v - hh + .012), np.abs(v - .022)) < .004)[..., None], hexc(0xb9bec0) * (.5 + .6 * r)[..., None], z); wd_ = ('COCOA', 'TEA', 'PLUMS', 'SUGAR', 'FLOUR', 'NUTS', 'PEAS')[i % 7]; z = lerp(z, hexc(0x3a1c14), ss(text(u, v, wd_, x + ww / 2 - wide(wd_, .018, .62) / 2, hh * .5 - .009, .018, .62), -.0005, .0007)); c = lerp(c, np.clip(z, 0, 1), ss(d, 0, .001)); x += ww + .006; i += 1
    shelf = np.maximum(.012 - v, v - h + .010); c = lerp(c, timber(a, 0x6a4a2c), ss(shelf, 0, .001)); lay(a, c, .5)
    for nm, t, ic in (('signA', 'CONTROL', 0x24272b), ('signW', 'GALLEY', 0x24272b), ('signE', 'TOYSHOP', 0x24272b), ('signG', 'BIG GUNS', 0x7a1f18)): a, u, v, w, h = at(nm); coat[a] = hexc(0xd3cebf); up(a, sbox(u, v, w / 2, h / 2, w - .012, h - .012, .010), 2, .002); ink(a, .002 - np.abs(sbox(u, v, w / 2, h / 2, w - .035, h - .035, .008)), ic); words(a, u, v, t, w / 2, h / 2 - .030, .060, ic, min(1., (w - .07) / wide(t, .060)), 1.1); [bolt(a, u, v, x, y, .005, 2) for x in (.024, w - .024) for y in (.024, h - .024)]
    # --- the console that fires the big guns
    a, u, v, w, h = at('gunpan'); frame(a, u, v, w, h, 0x59675f, .01, 5); I = crt(a, u, v, .875, .33, .50, .34, 0x04141c); [glow(a, np.minimum(I - .004, .0018 - np.abs(np.hypot(u - .875, v - .20) - r)), 0x3fb8d8, .8) for r in (.06, .12, .18, .24)] ; [glow(a, np.minimum(I - .004, seg(u, v, (.875, .20), (.875 + np.sin(k) * .26, .20 + np.cos(k) * .26), .0012)), 0x3fb8d8, .7) for k in (-1.1, -.55, 0, .55, 1.1)]; [glow(a, disc(u, v, x, y, .007), c, 1.) for x, y, c in ((.80, .36, 0xff5030), (.98, .40, 0xff5030), (.90, .30, 0x70ff90), (1.05, .28, 0xff5030))]
    for k, x in ((-1, .28), (1, 1.47)): dial(a, u, v, x, .38, .125, .5 + k * .16, 0x18221f, 0xe0b040, 17); words(a, u, v, 'TURRET ' + ('WEST' if k < 0 else 'EAST'), x, .205, .020); q = np.hypot(u - x, v - .10); up(a, .075 - q, 8, .006); col(a, .075 - q, 0xd0a424); up(a, .055 - q, 20, .012); after.append(('button', a, .054 - q))
    for i in range(6): lamp(a, u, v, .70 + i * .07, .085, (0x60e070, 0x60e070, 0xffb040)[i % 3], .009); switch(a, u, v, .70 + i * .07, .045, i % 2)
    words(a, u, v, 'FIRE', .28 + .13, .088, .026, 0xd0a424); words(a, u, v, 'FIRE', 1.47 - .13, .088, .026, 0xd0a424); [bolt(a, u, v, x, y) for x in (.03, w - .03) for y in (.03, h - .03)]
    a, u, v, w, h = at('gunfront'); frame(a, u, v, w, h, 0x59675f, .01, 6); D = sbox(u, v, w / 2, .56, 1.50, .36, .02); up(a, D, 4, .004); k = ((u + v) / .20 % 1) < .5; b_ = np.minimum(D, .05 - sbox(u, v, w / 2, .56, 1.50, .36, .02)); after.append(('hazard', a, b_, k)); words(a, u, v, 'MAIN BATTERY', w / 2, .565, .095, 0xe0d8c4, 1., 1.2); words(a, u, v, 'SNOWBALL SHELLS ONLY', w / 2, .455, .042, 0xd0a424); [up(a, sbox(u, v, x, .18, .62, .24, .012), 7, .005) for x in (.46, 1.29)]; [[up(a, sbox(u, v, x, .10 + i * .032, .44, .012, .005), -7, .003) for i in range(6)] for x in (.46, 1.29)]; [bolt(a, u, v, x, y) for x in (.03, w - .03) for y in (.03, .36, h - .03)]
    # --- table tops, cloth, floor
    a, u, v, w, h = at('planks'); c = timber(a, 0xa87c4c); c = lerp(c, c * np.array([.62, .54, .46], np.float32), ss(s.cloud(4, 2.2, 70)[a], .68, .95) * .5); lay(a, c, .50 + .2 * s.cloud(8, 2, 71)[a])
    a, u, v, w, h = at('cloth'); k = (np.abs((u / .125) % 1 - .5) < .25).astype(np.float32) + (np.abs((v / .125) % 1 - .5) < .25); c = np.where((k == 2)[..., None], hexc(0xa3161a), np.where((k == 1)[..., None], hexc(0xcf7a72), hexc(0xe6e0d0))); wv = np.sin(u * 2 * np.pi / .005) * np.sin(v * 2 * np.pi / .005); s.h[a] += wv * .15 + s.cloud(3, 2.4, 73)[a] * 4; lay(a, c * (.92 + .07 * wv + .08 * s.cloud(4, 2, 74)[a])[..., None], .86)
    a, u, v, w, h = at('lino'); k = (np.floor(u / .25) + np.floor(v / .25)) % 2; e = np.minimum(np.abs(u % .25 - .125), 9); g = np.minimum(np.minimum(u % .25, .25 - u % .25), np.minimum(v % .25, .25 - v % .25)); c = np.where((k > 0)[..., None], hexc(0x5c746a), hexc(0xa39c84)) * (.80 + .3 * s.cloud(3, 2.2, 75)[a])[..., None] * (.6 + .4 * ss(g, .0008, .003))[..., None]; c = lerp(c, hexc(0x2a241c), ss(s.cloud(10, 1.8, 76)[a], .7, .95) * .16); lay(a, c, .34 + .3 * s.cloud(6, 2, 77)[a])
    a, u, v, w, h = at('menu'); D = sbox(u, v, .25, h / 2, w - .02, h - .02, .006); I = sbox(u, v, .25, h / 2, w - .07, h - .07, .003); up(a, D, 14, .005); up(a, I, -8, .003); c = lerp(timber(a, 0x7a5230), hexc(0x1d2522) * (.8 + .5 * s.cloud(5, 2.2, 78)[a])[..., None], ss(I, 0, .001)); ch = s.cloud(120, 1.1, 79)[a]
    for i, (t, hh, k) in enumerate((('TONIGHT', .050, 0xe8c860), ('HAM', .036, 0xe4e0d4), ('RED CABBAGE', .030, 0xe4e0d4), ('RICE PUDDING', .030, 0xe4e0d4), ('GLOGG', .036, 0xe08070), ('SING BY 9', .030, 0xe4e0d4))): c = lerp(c, hexc(k), ss(text(u, v, t, .25 - wide(t, hh, .80) / 2 + .006 * np.sin(i * 5), .50 - i * .078, hh, .80, 1.2) + (ch - .5) * .003, -.0006, .001) * (.55 + .4 * ch))
    lay(a, c, .8)
    a, u, v, w, h = at('leather'); g = s.photo('brown_leather', 'color', 1., .2, .1)[a]; k = grey(g); lay(a, np.clip(hexc(0x6a2c1c) * (k / k.mean())[..., None], 0, 1), .48); s.h[a] += (k - k.mean()) * 6
    a, u, v, w, h = at('brassy'); lay(a, hexc(0xb48638) * (.75 + .4 * s.cloud(18, 1.8, 82)[a])[..., None], .30)

    plates = np.full((n, n), .5, np.float32); keep = s.h.copy(); chip, trail = painted(s, plates, coat, 700, chips=.40, runs=.12, salt=.10, wear=worn, streaks=False, patches=0, gloss=.10); s.m[:] = .5; soft = .80 + .28 * s.cloud(5, 2., 90)
    for job in after:
        k, a = job[:2]
        if k == 'lay': s.c[a] = np.clip(job[2], 0, 1); s.r[a] = job[3]; s.h[a] = keep[a]; continue
        d = job[2]; e = ss(d, -.0008, .0010)
        if k == 'ink': s.c[a] = lerp(s.c[a], hexc(job[3]) * soft[a][..., None], e * job[4])
        elif k == 'cut': s.m[a] = .5 * ss(d, -.0012, .0012)
        elif k == 'hole': s.c[a] = lerp(s.c[a], hexc(0x07090b), e * .93); s.r[a] = lerp(s.r[a], .8, e)
        elif k == 'shine': s.r[a] = lerp(s.r[a], .14, e)
        elif k == 'glow': f = e * job[4]; s.c[a] = np.maximum(s.c[a] * (1 - f * .8)[..., None], hexc(job[3]) * f[..., None]); s.m[a] = np.maximum(s.m[a], .5 + .45 * f)
        elif k == 'crt':
            base, u, v, x, y, w, h = job[3:]; vig = np.clip(1.15 - ((u - x) / w * 1.5) ** 2 - ((v - y) / h * 1.5) ** 2, .3, 1.1); c = hexc(base) * (vig * (.8 + .2 * np.sin(v * 2 * np.pi / .006)) * 2.2)[..., None]; s.c[a] = lerp(s.c[a], np.clip(c, 0, 1), e); s.r[a] = lerp(s.r[a], .12, e); s.m[a] = lerp(s.m[a], .80, e)
        elif k == 'radar':
            q, t, u, v = job[3:]; sweep = ((t - .9) / (2 * np.pi)) % 1; g = .10 + .62 * sweep ** 5; ring = ss(.0016 - np.abs(q % .068 - .034), 0, .001) * .4 + ss(.0012 - np.minimum(np.abs(u - .375), np.abs(v - .41)), 0, .001) * .3; f = s.cloud(1.6, 2.4, 91)[a]; coast = ss(f, .60, .66) * .5 * (.3 + .7 * s.cloud(30, 1.6, 92)[a]); I = g + ring + coast * (.35 + sweep)
            for x, y in ((.30, .52), (.47, .47), (.25, .33), (.52, .28), (.40, .60)): I = I + ss(.010 - np.hypot((u - x), (v - y) * 1.6), 0, .006) * 1.2
            s.c[a] = lerp(s.c[a], np.clip(hexc(0x40ff90) * (I * .8)[..., None] + hexc(0x03180e), 0, 1), e); s.r[a] = lerp(s.r[a], .12, e); s.m[a] = lerp(s.m[a], .88, e)
        elif k == 'oven':
            u, v = job[3:]; w = .75; g = np.exp(-((v - .28) / .16) ** 2); c = hexc(0xff8a30) * (.25 + .75 * g)[..., None]
            for i in range(4): x, y = .22 + i * .103, .335; c = lerp(c, hexc(0x7a3a14), ss(np.maximum.reduce([.021 - np.hypot(u - x, v - y - .052), seg(u, v, (x, y + .03), (x, y - .01), .016), seg(u, v, (x - .032, y + .022), (x + .032, y + .022), .009), seg(u, v, (x, y - .005), (x - .020, y - .045), .010), seg(u, v, (x, y - .005), (x + .020, y - .045), .010)]), -.001, .001) * .85)
            c = lerp(c, hexc(0x2a1a10), ss(.002 - np.minimum(np.abs(v - .285), np.abs(v - .45)), 0, .001)); s.c[a] = lerp(s.c[a], c, e); s.r[a] = lerp(s.r[a], .12, e); s.m[a] = lerp(s.m[a], .84, e)
        elif k == 'button': s.c[a] = lerp(s.c[a], hexc(0xe02818), e); s.r[a] = lerp(s.r[a], .22, e); s.m[a] = lerp(s.m[a], .78, e)
        elif k == 'hazard': s.c[a] = lerp(s.c[a], np.where(job[3][..., None], hexc(0xc79a22), hexc(0x22262a)), ss(d, -.0008, .001) * (1 - chip[a] * .8))
    return s

def write_places(path):
    rows = ',\n  '.join(f"{k}: [{x / M:g}, {1 - (y + h) / M:g}, {(x + w) / M:g}, {1 - y / M:g}, {w:g}, {h:g}]" for k, (x, y, w, h) in PLACES.items()); open(path, 'w').write('// Written by blender/ship_room.py: where each thing lies in the picture `room` [u0, v0, u1, v1, width, height in metres].\nexport const ROOM = {\n  ' + rows + ',\n}\n')
