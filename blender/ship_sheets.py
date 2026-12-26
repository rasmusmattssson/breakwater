# The ship's shared texture sheets: steel (hull and walls), deck. Each 4 m square, repeating.
#   bash tools/turn.sh bash blender/ship_sheets.sh 2048 [steel deck ...]        1024 while trying things out
# Files: color; orm = shade, roughness, mask; normal. The mask is 1 where the grey paint is (the game may tint it there) and 0 on rust and bare steel.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ship_paint import *
A = dict(a.split('=') for a in sys.argv[1:] if '=' in a); N = int(A.get('size', 1024)); ONLY = A['only'].split(',') if A.get('only') else None; OUT = A.get('out', os.path.join(HERE, 'out', 'ship'))
RUST = [hexc(0x3a1c10), hexc(0x6b3214), hexc(0x9a5220), hexc(0xb8793c)]; PRIMER = hexc(0x7d3a2a); BARE = hexc(0x8a8f92)

def weld(s, d, along, seed, w=.0075, h=4.2):
    """A bead laid by hand: d = distance to its middle, along = place along it. Scales, spatter and a dull burnt edge."""
    n = s.cloud(18, 2., seed); k = np.exp(-(d / (w * (.8 + .5 * n))) ** 2); return k * h * (.78 + .22 * np.sin(along * 2 * np.pi / .0085 + n * 5) + (n - .5) * .5) * (.8 + .4 * s.cloud(3, 2., seed + 1))
def near(v, at, M):
    d = np.abs(v - at); return np.minimum(d, M - d)
def rusty(s, seed):
    """Colour of rust: dark and dense in the middle of a spot, orange where it is thin."""
    a, b = s.cloud(7, 1.9, seed), s.cloud(45, 1.7, seed + 1); c = lerp(RUST[1], RUST[0], ss(a, .35, .75)); c = lerp(c, RUST[2], ss(b, .45, .85) * .8); return lerp(c, RUST[3], ss(b * .6 + (1 - a) * .4, .72, .9) * .6), a, b

def painted(s, plates, coat, g_seed, chips=.5, runs=1., salt=1., wear=None, streaks=True, patches=5, calm=(.07, .05), gloss=0.):
    """Paint on steel. plates: number of the plate at each spot (0..1), coat: colour. Everything that happened to it since, in the order it happened."""
    n1, n2, n3, n4 = s.cloud(.5, 2.4, g_seed), s.cloud(2.6, 2.2, g_seed + 1), s.cloud(14, 2., g_seed + 2), s.cloud(90, 1.6, g_seed + 3)
    # two shifted copies of a photographed painted plate, changing over in patches, so the photo never shows twice in the same place
    k = ss(s.cloud(1.1, 2., g_seed + 4), .42, .58); P = [s.photo('green_metal_rust', q, 2., .31, .77) * (1 - k)[..., None] + s.photo('green_metal_rust', q, 2., 1.37, 1.19, True) * k[..., None] for q in ('color', 'rough')]
    lum = grey(P[0]); lum = (lum - lum.mean()) / lum.std(); red = np.clip((P[0][..., 0] - P[0][..., 1]) * 6, 0, 1); pr = grey(P[1]); pr = (pr - pr.mean()) / pr.std()
    W = [s.photo('metal_plate_02', 'rough', 2., .5, .3), s.photo('metal_plate_02', 'rough', 2., 1.3, 1.1, True)]; w = grey(W[0] * (1 - k)[..., None] + W[1] * k[..., None]); w = (w - w.mean()) / w.std()
    roll = s.cloud(5, 1.7, g_seed + 5, 14, 1) if streaks else s.cloud(5, 1.7, g_seed + 5)                             # the way the roller went
    c = np.broadcast_to(hexc(coat) if isinstance(coat, int) else coat, s.c.shape) * (1 + (plates - .5)[..., None] * .13)
    c = c * (1 + ((n1 - .5) * calm[0] + (n2 - .5) * calm[1] + (roll - .5) * .07 + (n4 - .5) * .04 + np.clip(lum, -2, 2) * .030)[..., None])
    c = lerp(c, c * np.array([1.05, 1.0, .92], np.float32), ss(n2 * .6 + n3 * .4, .5, .8) * .45); r = .50 - gloss + (n1 - .5) * .16 + (n2 - .5) * .12 + pr * .05 + w * .05 + (roll - .5) * .10
    # touched up: patches in a slightly different grey, with rolled edges
    d, who = s.rects(patches, g_seed + 6); patch = ss(d, 0, .010); wet = np.exp(-(d / .012) ** 2)
    c = lerp(c, c * (1 + (who - .45) * .30)[..., None] * np.array([.985, 1., 1.02], np.float32), patch * .85); c = c * (1 - wet * .10)[..., None]; r = r + patch * (who - .5) * .22; s.h += patch * .18 + wet * .10
    # salt and chalk dried in curtains
    veil = s.run(ss(n3 * .5 + n2 * .5, .62, .9), .5, g_seed + 7) * ss(s.cloud(1.6, 1.8, g_seed + 8, 7, 1), .45, .85) if streaks else ss(s.cloud(2.4, 2., g_seed + 8), .6, .9) * ss(n3, .3, .8); c = lerp(c, hexc(0xb9c1c4), veil * .30 * salt); r = r + veil * .16 * salt
    dirt = s.hollow(.014) * .8 + (s.run(s.hollow(.02) * ss(n3, .3, .8), .35, g_seed + 9) * .6 if streaks else 0) + ss(n1 * .5 + n2 * .3 + n3 * .2, .62, .85) * .35; c = lerp(c, hexc(0x3b3a36), np.clip(dirt, 0, 1) * .42); r = r + np.clip(dirt, 0, 1) * .10
    # paint gone: where the wear is, along welds and edges, and where the photo has a hole
    edge = s.proud(.007); need = 1.10 - chips * .34 - edge * .30 - s.hollow(.012) * .22 - (wear if wear is not None else 0) - (red > .35) * .25 * ss(n2, .35, .6); q = n4 * .34 + n3 * .40 + n2 * .26
    chip = ss(q, need - .02, need + .015); ring = ss(q, need - .055, need - .02) * (1 - chip); spread = ss(s.blur(chip, .016) * 1.6 + (n3 - .5) * .3, .12, .6) * (1 - chip)
    rc, ra, rb = rusty(s, g_seed + 11); bare = chip * ss(w * .2 + n2, .72, .9) * .8                                            # bare: fresh scars still shine
    trail = s.run(np.clip(chip * ss(s.cloud(4, 2., g_seed + 13), .40, .75) + spread * .25, 0, 1), .42, g_seed + 14) * (1 - chip) * runs if streaks else spread * .5 * runs
    trail = s.blur(trail, .0025, .010) if streaks else trail
    c = lerp(c, c * np.array([.84, .66, .52], np.float32) + np.array([.055, .018, 0], np.float32), np.clip(trail * (.35 + .75 * s.cloud(20, 1.6, g_seed + 15, 12, 1)) + spread * .55, 0, .88)); c = lerp(c, PRIMER * (.8 + .4 * n4)[..., None], ring * .75); c = lerp(c, rc, chip); c = lerp(c, BARE * (.7 + .5 * n4)[..., None], bare)
    s.c = np.clip(c, 0, 1); s.r = np.clip(lerp(lerp(r + trail * .12, .86 + (rb - .5) * .16, chip), .34, bare), .16, .98); s.m = 1 - np.clip(chip + trail * .35 + ring * .7, 0, 1)
    s.h += (-chip * .35 + chip * (rb - .5) * .5 + (roll - .5) * .05 + (n4 - .5) * .10 + np.clip(lum, -3, 3) * .025)
    return chip, trail

def steel(N):
    """Hull and wall plating: three rows of plates per 4 m, welded, a little sunken between the frames behind them."""
    s = Sheet(N, 4., 3); R = 4 / 3; row = np.floor(s.y / R).astype(int) % 3; fy = s.y / R - np.floor(s.y / R); joints = np.array([[1.0, 3.0], [2.2, 3.6], [.4, 2.6]])
    a, b = joints[row, 0], joints[row, 1]; plate = np.where((s.x > a) & (s.x < b), .2, .8) + row * .13; plate = (plate * 7.31) % 1
    # hungry steel: between frames 50 cm apart every field hangs in by a few millimetres, each one by its own amount
    fx = (s.x / .5) % 1.; amount = .35 + 1.0 * s.blur(s.cloud(2.2, 2., 40), .10); field = (np.sin(np.pi * fx) ** 1.4) * np.clip(np.sin(np.pi * fy) * 1.5, 0, 1); s.h -= field * 13 * amount
    s.h += (s.cloud(1.3, 2.6, 41) - .5) * 5 + (plate - .5) * 1.2
    for cx, cy, r0, dp in ((.72, 3.3, .16, 9), (2.9, 1.9, .22, 12), (1.75, .55, .13, 7)): s.h -= dp * np.exp(-(np.hypot(s.x - cx, (s.y - cy) * 1.4) / r0) ** 2)     # where a fender or a boat hit
    for q in range(3): s.h += weld(s, near(s.y, q * R, 4.), s.x, 50 + q * 3)
    d = np.minimum(near(s.x, a, 4.), near(s.x, b, 4.)); s.h += weld(s, d, s.y, 60) * ss(np.minimum(fy, 1 - fy), .0, .01)
    # stitch welds of the frames behind, showing through as a row of faint marks
    f = near(s.x % .5, 0, .5); s.h += np.exp(-(f / .006) ** 2) * .5 * (np.sin(s.y * 2 * np.pi / .16) > .2)
    weldn = np.maximum(*(np.exp(-(q / .035) ** 2) for q in (d, np.minimum(fy, 1 - fy) * R))); painted(s, plate, 0x808b94, 100, chips=.47, salt=.55, gloss=.10, wear=weldn * .10 * ss(s.cloud(1.7, 2., 70), .35, .8)); return s

def deck(N):
    """Deck: plates under rough non-slip paint, trodden smooth in places; two sockets for lashing chains."""
    s = Sheet(N, 4., 5); R = 2.; row = np.floor(s.y / R).astype(int) % 2; fy = (s.y / R) % 1; joint = np.array([1.1, 3.1])[row]; plate = ((row * .37 + (s.x > joint) * .41) * 5.7) % 1
    s.h += (s.cloud(1.1, 2.6, 41) - .5) * 5; dh = np.minimum(fy, 1 - fy) * R; dv = near(s.x, joint, 4.); s.h += weld(s, dh, s.x, 50, .008, 3.2) + weld(s, dv, s.y, 54, .008, 3.2)
    trod = ss(s.cloud(.9, 2.2, 42) * .65 + s.cloud(4, 2., 43) * .35, .50, .72); grit = s.cloud(130, 1.2, 44); g2 = s.cells(.011, 1., 45)[0]; bump = np.clip(1 - g2 / .0062, 0, 1); s.h += (bump * .9 + (grit - .5) * .5) * (1 - trod * .85)
    ring = np.zeros_like(s.h); cup = np.zeros_like(s.h)
    for cx, cy in ((.55, 1.0), (2.55, 3.0)): # cloverleaf sockets
        q = np.hypot(s.x - cx, s.y - cy); an = np.arctan2(s.y - cy, s.x - cx); leaf = .052 + .014 * np.cos(4 * an); i = ss(leaf - q, 0, .004); cup = np.maximum(cup, i); ring = np.maximum(ring, ss(.088 - q, 0, .003) * (1 - i)); bar = ss(.009 - np.abs(s.x - cx), 0, .003) * i; s.h += ss(.088 - q, 0, .004) * 2.5 * (1 - i) - i * 16 * (1 - bar)
    chip, trail = painted(s, plate, 0x4b555b, 200, chips=.40, runs=.8, salt=.8, wear=trod * .085 + ring * .30, streaks=False, patches=3, calm=(.15, .10))
    smooth = trod * (1 - chip); s.c = lerp(s.c, s.c * 1.18 + .012, smooth * .7); s.r = np.clip(s.r + .20 * (1 - trod) - .10 * trod, .2, .97); s.c = lerp(s.c, hexc(0x15140f), cup * .8 * (1 - ring)); s.r = lerp(s.r, .5, cup)
    # where water stood and froze: rings of salt
    d, who = s.cells(.8, .9, 47); d = d + (s.cloud(7, 2., 48) - .5) * .12; tide = np.exp(-((d - .22 - who * .1) / .009) ** 2) * (who > .55); s.c = lerp(s.c, hexc(0xaab2b4), tide * .22); return s

SHEETS = {'steel': steel, 'deck': deck}
if __name__ == '__main__':
    for k, f in SHEETS.items():
        if ONLY and k not in ONLY: continue
        f(N).save(OUT, k)
    if not ONLY or 'fit' in ONLY:
        import ship_fit; ship_fit.fit(N).save(OUT, 'fit'); ship_fit.write_places(os.path.join(HERE, '..', 'src', 'world', 'ship-parts.js'))
    if not ONLY or 'room' in ONLY:
        import ship_room; ship_room.room(N).save(OUT, 'room'); ship_room.write_places(os.path.join(HERE, '..', 'src', 'world', 'ship-parts-room.js'))
