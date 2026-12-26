# The ship's fittings: a board of 4 x 4 metres with every part laid out in its real size (doors, hatches, portholes, tread plate, cables, lettering).
#   bash tools/turn.sh bash blender/ship_sheets.sh 2048 fit      writes also src/world/ship-parts.js with the place of every part
# mask: under .25 cut away, .5 paint, over .7 shines by itself.
from ship_paint import *
from ship_sheets import painted, weld, rusty, RUST, BARE
M = 4.
PLACES = {} # name: x, y (from the top left), width, height in metres
def place(n, x, y, w, h): PLACES[n] = (x, y, w, h)
for q in [('tread', 0, 0, 4, .5), ('cables', 0, .5, 4, .25), ('hazard', 0, .75, 4, .125), ('rope', 0, .875, 4, .125), ('door', 0, 1, 1, 2.25), ('hatch', 1, 1, 1, 1), ('locker', 1, 2, .75, 1.25), ('louvre', 2, 1, .75, .5), ('fuse', 2.75, 1, .5, .5), ('hose', 3.25, 1, .5, .5), ('plate1', 3.75, 1, .25, .125), ('plate2', 3.75, 1.125, .25, .125), ('plate3', 3.75, 1.25, .25, .125), ('plate4', 3.75, 1.375, .25, .125),
          ('portlit', 2, 1.5, .5, .5), ('portdark', 2.5, 1.5, .5, .5), ('case', 3, 1.5, 1, .5), ('port', 1.75, 2, .5, .25), ('run1', 1.75, 2.25, .5, 1), ('run2', 2.25, 2.25, .5, 1), ('run3', 2.75, 2.25, .5, 1), ('soot', 3.25, 2.75, .75, .5), ('grid', 2.25, 2, .75, .25), ('canvas', 3, 2, 1, .75), ('number', 0, 3.25, 1.125, .75), ('name', 1.125, 3.25, 2.125, .25), ('port2', 1.125, 3.5, 1.0, .125), ('marks', 3.25, 3.25, .125, .75), ('drain', 2.125, 3.5, .25, .25), ('bolts', 1.125, 3.625, 1.0, .125), ('plain', 1.125, 3.75, .5, .25), ('dark', 1.625, 3.75, .25, .25), ('bench', 3.375, 3.25, .625, .625), ('eye', 2.375, 3.5, .25, .25), ('gauge', 2.625, 3.5, .25, .25), ('chain', 1.875, 3.75, 1.375, .125), ('tape', 1.875, 3.875, 1.375, .125)]: place(*q)

exec(open(os.path.join(HERE, '..', 'blender', 'ship_font.py')).read())
def sbox(u, v, cx, cy, w, h, r=0.): qx, qy = np.abs(u - cx) - w / 2 + r, np.abs(v - cy) - h / 2 + r; return r - np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) - np.minimum(np.maximum(qx, qy), 0)   # inside > 0
def disc(u, v, cx, cy, r): return r - np.hypot(u - cx, v - cy)
def seg(u, v, a, b, r): px, py, bx, by = u - a[0], v - a[1], b[0] - a[0], b[1] - a[1]; t = np.clip((px * bx + py * by) / (bx * bx + by * by + 1e-9), 0, 1); return r - np.hypot(px - bx * t, py - by * t)
def text(u, v, words, x, y, h, width=1., weight=1., gap=1.1):
    """Distance field of lettering; x, y: lower left corner."""
    k = h / 6; out = np.full(u.shape, -9., np.float32); cx = x
    for ch in words:
        if ch == ' ': cx += k * 2.6 * width; continue
        o = .95 * k * width if ch == 'I' else 0
        for s in FONT[ch]:
            for p, q in zip(s, s[1:]): out = np.maximum(out, seg(u, v, (cx - o + p[0] * k * width, y + h - p[1] * k), (cx - o + q[0] * k * width, y + h - q[1] * k), k * weight / 2))
        cx += ((2.1 if ch == 'I' else 4) + gap) * k * width
    return out
def wide(words, h, width=1., gap=1.1): return sum(2.6 if c == ' ' else (2.1 if c == 'I' else 4) + gap for c in words) * h / 6 * width - gap * h / 6 * width

def fit(N):
    s = Sheet(N, M, 9); n = s.n; s.x0 = s.x; top = M - s.y; coat = np.broadcast_to(hexc(0x808b94), (n, n, 3)).copy(); rust_more = np.zeros((n, n), np.float32); s.stop = np.zeros((n, n), bool); after = []
    def at(name):
        x, y, w, h = PLACES[name]; a = (slice(int(round(y * s.px)), int(round((y + h) * s.px))), slice(int(round(x * s.px)), int(round((x + w) * s.px)))); return a, s.x[a] - x, h - (top[a] - y), w, h
    for q in PLACES: a, *_ = at(q); s.stop[a[0].start, a[1]] = True
    up = lambda a, d, mm, bev=.004: s.h.__setitem__(a, s.h[a] + mm * ss(d, 0, bev))
    col = lambda a, d, c, soft=.0015: coat.__setitem__(a, lerp(coat[a], hexc(c), ss(d, -soft, soft)))
    def bolt(a, u, v, x, y, r=.011, mm=6):
        d = disc(u, v, x, y, r); hexa = np.maximum.reduce([np.abs((u - x) * np.cos(t) + (v - y) * np.sin(t)) for t in (0, 1.047, 2.094)]); up(a, r * .87 - hexa, mm, .002); up(a, r * 1.6 - np.hypot(u - x, v - y), 1.2, .002)
    def wheel(a, u, v, x, y, R, mm=26, spokes=5, tube=.011):
        q = np.hypot(u - x, v - y); k = np.arctan2(v - y, u - x); g = np.maximum(tube - np.abs(q - R), 0); s.h[a] += mm * np.sqrt(np.clip(g / tube, 0, 1)) * .9
        for i in range(spokes): t = i * 2 * np.pi / spokes + .3; up(a, seg(u, v, (x, y), (x + R * np.cos(t), y + R * np.sin(t)), .007), mm * .6, .004)
        up(a, disc(u, v, x, y, .030), mm * .9, .008); col(a, np.maximum(tube - np.abs(q - R), disc(u, v, x, y, .02)), 0x8c3a2c)
    def dog(a, u, v, x, y, ang, L=.12): # a clip that presses the door shut
        c, d = np.cos(ang), np.sin(ang); up(a, disc(u, v, x, y, .024), 16, .006); up(a, seg(u, v, (x, y), (x + c * L, y + d * L), .010), 12, .006); up(a, seg(u, v, (x + c * L * .8, y + d * L * .8), (x + c * L, y + d * L), .013), 5, .006)

    a, u, v, w, h = at('tread')    # raised lozenges, two and two at right angles
    st = .04; i, j = np.floor(u / st), np.floor(v / st); fu, fv = (u / st % 1 - .5) * st, (v / st % 1 - .5) * st; turn = (i + j) % 2 == 0; p, q = np.where(turn, fu + fv, fu - fv) * .7071, np.where(turn, fu - fv, fu + fv) * .7071; d = 1 - np.hypot(p / .0165, q / .0052); s.h[a] += 1.9 * ss(d, 0, .55); coat[a] = hexc(0x59626a); rust_more[a] += .16 * ss(d, 0, .3) + .02
    a, u, v, w, h = at('cables')   # a tray with a bundle of cables held by clips
    s.h[a] += -14 * ss(np.minimum(v, h - v) - .012, 0, .004); coat[a] = hexc(0x6a747b); cs = [0x24272a, 0x2b2f33, 0x7a7466, 0x24272a, 0x33383c, 0x8b8f8c, 0x202326, 0x4a3a2a]; y0 = .027
    for i, c in enumerate(cs): r = (.0125, .010, .013, .0085, .0115, .010, .013, .009)[i]; y0 += r; yy = y0 + .0035 * np.sin(u * 2 * np.pi / 2 + i * 1.7) + .002 * np.sin(u * 2 * np.pi / .8 + i); t = np.clip(1 - ((v - yy) / r) ** 2, 0, 1); s.h[a] = np.maximum(s.h[a], np.where(t > 0, -14 + np.sqrt(t) * r * 1700, -99)); col(a, r - np.abs(v - yy), c, .001); y0 += r + .0008
    clip = .012 - np.abs((u % .5) - .25); up(a, np.minimum(clip, .112 - np.abs(v - h / 2)), 16, .003); col(a, np.minimum(clip, .112 - np.abs(v - h / 2)), 0x9aa3a8); [bolt(a, u % .5, v, .25, y, .006, 4) for y in (.022, h - .022)]
    a, u, v, w, h = at('hazard'); k = ((u + v) / .25 % 1) < .5; coat[a] = np.where(k[..., None], hexc(0xc79a22), hexc(0x26282a)); s.h[a] += .3 * k
    a, u, v, w, h = at('rope'); t = np.clip(1 - ((v - h / 2) / (h / 2)) ** 2, 0, 1); k = np.abs(((u / .1 + v / h * .9) % 1) - .5) * 2; s.h[a] += np.sqrt(t) * 14 + 7 * np.sqrt(np.clip(1 - k ** 2, 0, 1)); coat[a] = hexc(0xa08a62) * (.55 + .5 * (1 - k ** 3))[..., None]
    a, u, v, w, h = at('door'); D = sbox(u, v, w / 2, h / 2, w - .03, h - .03, .16); up(a, D, 9, .008); up(a, D - .075, -6, .012); up(a, D - .10, 5, .012)
    for y in (.52, .98, 1.72): up(a, sbox(u, v, w / 2, y, .62, .055, .02), 9, .014)
    for x in (.25, .75): up(a, sbox(u, v, x, 1.12, .05, 1.6, .02), 7, .014)
    for x, y, t in ((.105, .42, .3), (.105, 1.12, .3), (.105, 1.80, -.3), (w - .105, .42, 2.8), (w - .105, 1.12, 2.8), (w - .105, 1.80, -2.8)): dog(a, u, v, x, y, t)
    wheel(a, u, v, .5, 1.14, .155, 30); q = np.hypot(u - .5, v - 1.72); up(a, .118 - q, 12, .006); up(a, .085 - q, -14, .004); col(a, .085 - q, 0x101820); after.append(('glass', a, .082 - q)); [bolt(a, u, v, .5 + .102 * np.cos(t), 1.72 + .102 * np.sin(t), .007, 4) for t in np.arange(8) * np.pi / 4 + .39]
    up(a, sbox(u, v, .5, 1.44, .30, .07, .006), 1.5, .002); col(a, sbox(u, v, .5, 1.44, .30, .07, .006), 0xd6d2c4); after.append(('ink', a, text(u, v, 'KEEP SHUT', .5 - wide('KEEP SHUT', .030, .9) / 2, 1.425, .030, .9, .95), 0x7a1f18)); up(a, sbox(u, v, .5, .2, .5, .16, .01), 1.5, .002)
    a, u, v, w, h = at('hatch'); D = sbox(u, v, .5, .5, .96, .96, .14); coat[a] = hexc(0x4b555b); col(a, D, 0x6d777d); up(a, D, 5, .006); E = sbox(u, v, .5, .5, .80, .80, .10); up(a, E, 24, .010); up(a, E - .03, -4, .01)
    for t in (0, np.pi / 2): c, d = np.cos(t), np.sin(t); up(a, np.minimum(sbox((u - .5) * c + (v - .5) * d, (v - .5) * c - (u - .5) * d, 0, 0, .70, .05, .015), np.hypot(u - .5, v - .5) - .19), 8, .014)
    wheel(a, u, v, .5, .5, .14, 30, 4)
    for i in range(8): t = i * np.pi / 4 + np.pi / 8; dog(a, u, v, .5 + .435 * np.clip(np.cos(t) * 1.25, -1, 1), .5 + .435 * np.clip(np.sin(t) * 1.25, -1, 1), t + np.pi, .10)
    a, u, v, w, h = at('locker'); D = sbox(u, v, w / 2, h / 2, w - .02, h - .02, .02); up(a, D, 4, .003); up(a, D - .012, 10, .006); up(a, D - .07, -5, .010); up(a, D - .10, 2, .006); [up(a, sbox(u, v, w / 2, y, .34, .012, .006), -7, .004) for y in (h - .20, h - .225, h - .25, .20, .225, .25)]
    up(a, sbox(u, v, w - .115, h / 2, .034, .16, .012), 16, .006); up(a, sbox(u, v, w - .15, h / 2, .10, .026, .012), 26, .006); [up(a, sbox(u, v, .030, y, .035, .11, .006), 12, .004) for y in (.2, h - .2)]; up(a, sbox(u, v, w / 2 - .05, h - .38, .24, .08, .004), 1.2, .002); col(a, sbox(u, v, w / 2 - .05, h - .38, .24, .08, .004), 0xcfcabb); after.append(('ink', a, text(u, v, 'STORE 7', w / 2 - .05 - wide('STORE 7', .036, .9) / 2, h - .398, .036, .9), 0x23262a))
    a, u, v, w, h = at('louvre'); D = sbox(u, v, w / 2, h / 2, w - .02, h - .02, .02); up(a, D, 8, .005); I = sbox(u, v, w / 2, h / 2, w - .10, h - .10, .008); t = (v / .05) % 1; s.h[a] += np.where(I > 0, -6 - 30 * (1 - t) * ss(I, 0, .006) + 6, 0); coat[a] = lerp(coat[a], coat[a] * .35, ss(I, 0, .004) * ss(.45 - t, 0, .3)); [bolt(a, u, v, x, y, .008, 4) for x in (.028, w / 2, w - .028) for y in (.028, h - .028)]
    a, u, v, w, h = at('fuse'); D = sbox(u, v, .25, .25, .47, .47, .02); up(a, D, 12, .005); up(a, D - .02, 6, .004); up(a, D - .055, -3, .006); up(a, sbox(u, v, .43, .25, .03, .10, .008), 14, .005); tri = np.minimum.reduce([v - .225, (.345 - v) - (u - .25) * 1.732 + .02, (.345 - v) + (u - .25) * 1.732 + .02]) * .6; col(a, tri + .008, 0x1d1d1b); col(a, tri - .001, 0xd0a424); bolt_ = np.maximum(seg(u, v, (.262, .325), (.242, .285), .004), np.maximum(seg(u, v, (.242, .285), (.258, .285), .004), seg(u, v, (.258, .285), (.240, .240), .004))); col(a, bolt_, 0x1d1d1b)
    after.append(('ink', a, text(u, v, '440 V', .25 - wide('440 V', .034) / 2, .14, .034), 0x20242a)); [bolt(a, u, v, x, y, .007, 4) for x in (.035, .465) for y in (.035, .465)]; [up(a, sbox(u, v, x, .478, .05, .04, .01), 10, .006) for x in (.13, .25, .37)]
    a, u, v, w, h = at('hose'); D = sbox(u, v, .25, .25, .48, .48, .03); up(a, D, 12, .005); col(a, D, 0x7c241d); up(a, D - .03, -4, .006); q = np.hypot(u - .25, v - .25); s.h[a] += np.where(q < .165, 9 * np.sqrt(np.clip(1 - ((q % .03 - .015) / .015) ** 2, 0, 1)), 0) + 8 * ss(.17 - q, 0, .004); col(a, .165 - q, 0xb9ae94); up(a, .04 - q, 14, .006); col(a, .04 - q, 0x7c241d); up(a, seg(u, v, (.36, .13), (.43, .07), .016), 16, .008); col(a, seg(u, v, (.36, .13), (.43, .07), .016), 0xa8863a)
    for nm, words, bg, ink in (('plate1', 'DECK 1', 0xd3cebf, 0x24272b), ('plate2', 'MIND HEAD', 0xc9a02a, 0x1e1e1c), ('plate3', 'BRIDGE', 0xd3cebf, 0x24272b), ('plate4', 'NO STEP', 0xd3cebf, 0x7a1f18)):
        a, u, v, w, h = at(nm); D = sbox(u, v, w / 2, h / 2, w - .012, h - .02, .008); coat[a] = hexc(bg); up(a, D, 2, .002); t = .042; ww = min(1., (w - .05) / wide(words, t)); after.append(('ink', a, text(u, v, words, w / 2 - wide(words, t, ww) / 2, h / 2 - t / 2, t, ww), ink)); [bolt(a, u, v, x, h / 2, .005, 2) for x in (.017, w - .017)]
    for nm in ('portlit', 'portdark'):
        a, u, v, w, h = at(nm); q = np.hypot(u - .25, v - .25); up(a, .205 - q, 16, .006); up(a, .180 - q, 6, .008); up(a, .150 - q, -30, .006); [bolt(a, u, v, .25 + .185 * np.cos(t), .25 + .185 * np.sin(t), .010, 7) for t in np.arange(8) * np.pi / 4]; k = np.arctan2(v - .25, u - .25); eb = np.minimum(.012 - np.abs(q - .222), np.sin(k) - .35); up(a, eb, 26, .006); after.append((nm, a, .148 - q, u - .25, v - .25)); after.append(('cut', a, np.maximum(.206 - q, np.where(np.sin(k) > .33, .236 - q, -1))))
    a, u, v, w, h = at('case'); D = sbox(u, v, .5, .25, .98, .48, .02); up(a, D, 6, .004); col(a, D, 0x59644a); [up(a, sbox(u, v, x, .25, .035, .46, .008), 9, .006) for x in (.09, .5, .91)]; up(a, sbox(u, v, .5, .33, .98, .012, .004), -5, .003); [(up(a, sbox(u, v, x, .32, .06, .12, .008), 12, .004), up(a, sbox(u, v, x, .29, .03, .06, .008), 10, .006)) for x in (.29, .71)]; after.append(('ink', a, np.maximum(text(u, v, 'SNOWBALLS', .5 - wide('SNOWBALLS', .055, .95) / 2, .17, .055, .95), text(u, v, 'LOT 24-12', .5 - wide('LOT 24-12', .036) / 2, .09, .036)), 0xc9c4a8))
    a, u, v, w, h = at('port'); I = sbox(u, v, .25, .125, .42, .15, .05); up(a, I + .025, 6, .005); up(a, I, -34, .006); after.append(('hole', a, I)); [(up(a, np.minimum(.008 - np.abs(u - x), I + .01), 26, .005)) for x in (.17, .33)]
    a, u, v, w, h = at('port2'); I = sbox(u, v, .5, .0625, .9, .06, .02); up(a, I + .015, 3, .004); up(a, I, -20, .004); after.append(('hole', a, I))
    a, u, v, w, h = at('drain'); q = np.hypot(u - .125, v - .125); up(a, .115 - q, 4, .004); up(a, .095 - q, -4, .004); hole = np.minimum(.088 - q, np.sin(u * 2 * np.pi / .028) * .006); s.h[a] -= 14 * ss(hole, 0, .002); after.append(('hole', a, hole)); coat[a] = hexc(0x4b555b)
    a, u, v, w, h = at('grid'); g = np.maximum(.006 - np.abs(u % .05 - .025), .004 - np.abs(v % .0625 - .03125)); s.h[a] += 10 * ss(g, -.001, .002); after.append(('cut', a, g + .001)); coat[a] = hexc(0x8d9599); rust_more[a] += .1
    a, u, v, w, h = at('canvas'); f = s.cloud(1.6, 2.0, 60, 1, .45)[a]; s.h[a] += (f - .5) * 16 + (s.cloud(5, 2.6, 61, 1, .3)[a] - .5) * 3 + np.sin(u * 2 * np.pi / .004) * .12; coat[a] = hexc(0x6a6f5c) * (.8 + .35 * f)[..., None]; [(up(a, .016 - np.hypot(u - x, v - y), 3, .003), col(a, .012 - np.hypot(u - x, v - y), 0xa88a4a), col(a, .006 - np.hypot(u - x, v - y), 0x111111)) for x in np.arange(.08, 1, .21) for y in (.04, h - .04)]; [up(a, .003 - np.abs(v - y), -1.5, .002) for y in (.075, h - .075)]
    a, u, v, w, h = at('number'); d = text(u, v, '24', .5 * (w - wide('24', .60)), .075, .60, 1, 1.25); sh = text(u, v, '24', .5 * (w - wide('24', .60)) + .028, .047, .60, 1, 1.25); coat[a] = lerp(np.broadcast_to(hexc(0x24282c), coat[a].shape), hexc(0xd9dcda), ss(d, 0, .0015)); after.append(('cut', a, np.maximum(d, sh)))
    a, u, v, w, h = at('name'); d = text(u, v, 'FROSTVAKT', .5 * (w - wide('FROSTVAKT', .17, 1.15)), .04, .17, 1.15, 1.2); coat[a] = hexc(0xd9dcda); after.append(('cut', a, d))
    a, u, v, w, h = at('marks'); d = np.maximum.reduce([text(u, v, str(k), .04, .03 + i * .1875, .115, .55, 1.) for i, k in enumerate((2, 3, 4, 5))]); coat[a] = hexc(0xd9dcda); after.append(('cut', a, d))
    a, u, v, w, h = at('bolts'); coat[a] = hexc(0x808b94); [bolt(a, u, v, x, h / 2, .013, 7) for x in np.arange(.0625, 1, .125)]
    a, u, v, w, h = at('eye'); q = np.hypot(u - .125, v - .125); up(a, sbox(u, v, .125, .125, .2, .2, .03), 7, .004); [bolt(a, u, v, x, y, .010, 5) for x in (.05, .2) for y in (.05, .2)]
    a, u, v, w, h = at('gauge'); q = np.hypot(u - .125, v - .125); up(a, .115 - q, 16, .006); up(a, .095 - q, -8, .004); col(a, .095 - q, 0xd8d4c4); t = np.arctan2(v - .125, u - .125); tick = np.minimum(np.minimum(.090 - q, q - .072), np.sin(t * 24) * .004); tick = np.where((t > -2.4) & (t < -.75), -1, tick); after.append(('ink', a, np.maximum(tick, seg(u, v, (.105, .110), (.180, .165), .0025)), 0x1c1e20)); coat[a] = np.where((q < .095)[..., None], coat[a], hexc(0x2f3438))
    a, u, v, w, h = at('chain'); f = (u / .16) % 1; link = np.abs(sbox(f * .16, v, .08, h / 2, .15, .085, .042)); d = .014 - link; s.h[a] += 16 * np.sqrt(np.clip(d / .014, 0, 1)); side = sbox((f + .5) % 1 * .16, v, .08, h / 2, .11, .026, .013); s.h[a] += 20 * np.sqrt(np.clip(side / .013, 0, 1)); after.append(('cut', a, np.maximum(d, side))); coat[a] = hexc(0x3b3632); rust_more[a] += .25
    a, u, v, w, h = at('tape'); coat[a] = hexc(0xb4b0a4)
    a, u, v, w, h = at('bench'); D = sbox(u, v, w / 2, h / 2, w - .012, h - .012, .012); up(a, D, 5, .004); up(a, D - .03, -4, .008); up(a, D - .055, 7, .012); up(a, sbox(u, v, w / 2, h - .12, .26, .045, .02), -8, .006); up(a, sbox(u, v, w / 2, h - .115, .20, .016, .008), 12, .006); [(up(a, sbox(u, v, x, h - .035, .05, .06, .006), 9, .004), up(a, sbox(u, v, x, h - .055, .02, .07, .006), 9, .005)) for x in (.12, w - .12)]; [bolt(a, u, v, x, y, .008, 4) for x in (.028, w - .028) for y in (.028, .3)]
    a, u, v, w, h = at('dark'); coat[a] = hexc(0x23272a)
    for nm in ('run1', 'run2', 'run3', 'soot'): a, *_ = at(nm); coat[a] = hexc(0x808b94)

    for nm, k in (('cables', .8), ('rope', 9), ('canvas', 9), ('hazard', .12), ('tape', 9), ('hose', .15), ('plate1', .1), ('plate2', .1), ('plate3', .1), ('plate4', .1), ('number', .06), ('name', .06), ('marks', .06), ('gauge', .2), ('portlit', .12)): a, *_ = at(nm); rust_more[a] -= k
    plates = np.full((n, n), .5, np.float32); chip, trail = painted(s, plates, coat, 300, chips=.44, runs=.55, salt=.45, wear=rust_more, patches=0, gloss=.08); s.m[:] = .5
    for job in after:
        k, a, d = job[:3]; e = ss(d, -.0008, .0010)
        if k == 'ink': f = e * (1 - chip[a]) * (.72 + .28 * ss(s.cloud(30, 1.6, 70)[a], .25, .45)); s.c[a] = lerp(s.c[a], hexc(job[3]), f)
        elif k == 'hole': s.c[a] = lerp(s.c[a], hexc(0x07090b), e * .93); s.r[a] = lerp(s.r[a], .8, e)
        elif k == 'cut': s.m[a] = .5 * ss(d, -.0012, .0012)
        elif k == 'glass': s.c[a] = lerp(s.c[a], hexc(0x0d141a), e); s.r[a] = lerp(s.r[a], .10, e)
        elif k == 'wood':
            g = s.photo('brown_planks_03', 'color', 2., .1, .1)[a]; s.c[a] = np.clip(g * (.85 + .3 * ((job[3] * .37) % 1))[..., None] * 1.05, 0, 1) * ss(d, -.0005, .003)[..., None] ** .5; s.r[a] = .62; s.h[a] += grey(g) * 1.2
        elif k in ('portlit', 'portdark'):
            x, y = job[3:]; q = np.hypot(x, y)
            if k == 'portlit': # a warm cabin behind thick glass: lamp, curtain, frost creeping in from the rim
                g = hexc(0xffb861) * (.50 + .5 * np.exp(-((x - .03) ** 2 + (y - .06) ** 2) / .010))[..., None]; cur = ss(np.abs(x + .012 * np.sin(y * 14)) - .062, 0, .004); g = lerp(g, hexc(0xc0442c) * (.55 + .35 * np.sin(x * 520 + np.sin(y * 20)))[..., None], cur * .85); g = g * (1 - .55 * ss(-.075 - y, 0, .004))[..., None]; fr = ss(q + (s.cloud(16, 1.7, 80)[a] - .5) * .06, .098, .140); g = lerp(g, hexc(0xc79a68), fr * .6); s.c[a] = lerp(s.c[a], np.clip(g, 0, 1), e); s.m[a] = lerp(s.m[a], .92 - .1 * fr, e)
            else: fr = ss(q + (s.cloud(16, 1.7, 81)[a] - .5) * .08, .085, .135); s.c[a] = lerp(s.c[a], lerp(np.broadcast_to(hexc(0x0b1218), s.c[a].shape), hexc(0x8fa0ad), fr * .55), e)
            s.r[a] = lerp(s.r[a], .08 + .5 * fr, e)
    # rust runs and soot: laid over the plating by multiplying, so white changes nothing
    for i, nm in enumerate(('run1', 'run2', 'run3')):
        a, u, v, w, h = at(nm); g = np.random.default_rng(500 + i); src = np.zeros((n, n), np.float32); x0 = PLACES[nm][0]; tp = a[0].start
        for q in range((9, 14, 5)[i]): cx = x0 + .25 + g.normal() * (.07, .10, .03)[i]; wd = g.uniform(.003, .012); src[tp + 2] = np.maximum(src[tp + 2], np.exp(-((s.x[0] - cx) / wd) ** 2) * g.uniform(.5, 1))
        t = s.run(src, (.40, .22, .55)[i], 90 + i, .02); t = s.blur(t, .004, .012)[a]; halo = s.blur(s.run(src, .25, 95 + i, .02), .022, .03)[a]; fade = ss(v, 0, .3) * ss(np.minimum(u, w - u), 0, .06) * (.0 + 1. * ss(h - v, .0, .05)); k = np.clip(t * 1.1, 0, 1) * fade; kk = np.clip(halo * 1.4, 0, 1) * fade; b = s.cloud(24, 1.7, 97, 10, 1)[a]; s.c[a] = lerp(lerp(np.ones_like(s.c[a]), hexc(0xd9b48f), kk * .8), hexc(0x9a5426) * (.75 + .5 * b)[..., None], k * .9); s.h[a] = 0; s.r[a] = .5; s.m[a] = .5
    a, u, v, w, h = at('soot'); q = 1 - np.hypot((u - w / 2) / (w / 2), (v - h / 2) / (h / 2)) + (s.cloud(5, 2, 98)[a] - .5) * .5; s.c[a] = lerp(np.ones_like(s.c[a]), hexc(0x4a4540), ss(q, .05, .9) * .8); s.h[a] = 0; s.r[a] = .5
    return s

def write_places(path):
    rows = ',\n  '.join(f"{k}: [{x / M:g}, {1 - (y + h) / M:g}, {(x + w) / M:g}, {1 - y / M:g}, {w:g}, {h:g}]" for k, (x, y, w, h) in PLACES.items()); open(path, 'w').write('// Written by blender/ship_fit.py: where each fitting lies in the picture `fit` [u0, v0, u1, v1, width, height in metres].\nexport const FIT = {\n  ' + rows + ',\n}\n')
