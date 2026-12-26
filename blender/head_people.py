# The people: how each one differs from the neutral head, and the colour of skin, lips, brows, beard and hair.
# Everything is a function of a point on the NEUTRAL head, so "the left cheek" is in the same place for everybody.
import math
import numpy as np
import head_shape as S
from head_shape import smooth, gauss, rad

def lin(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def mix(a, b, t): t = np.asarray(t); return a + (b - a) * (t[..., None] if np.ndim(b) and np.ndim(t) and np.shape(b)[-1] == 3 and np.ndim(t) < max(np.ndim(a), np.ndim(b)) or (np.ndim(t) == 1 and np.ndim(a) == 2) else t)

# ---------- noise ----------
def _h(i, j, k, seed): n = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
_TURN = np.linalg.qr(np.array([[.62, .51, -.33], [-.41, .70, .58], [.55, -.28, .77]]))[0]
def vn(P, f, seed=0):
    """Smooth noise -1..1; f = bumps per metre, one number or one per axis."""
    if np.ndim(f) == 0 and f >= 300: P = P @ _TURN      # fine grain must not line up with the axes
    q = P * np.asarray(f) + 100.; i = np.floor(q).astype(np.int64); t = q - i; t = t * t * (3 - 2 * t); r = 0; x, y, z = i.T
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + _h(x + a, y + b, z + c, seed) * (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
    return r * 2 - 1
def fbm(P, f, n=3, seed=0): return sum(vn(P, f * 2 ** i, seed + i) * .55 ** i for i in range(n)) / 1.6
def strand(u, v, fu, fv, seed=0):
    """Hairs: fine across (u), long along (v). 0..1"""
    q = np.stack([u, v, np.zeros_like(u)], 1); w = q.copy(); w[:, 0] = u + .0011 * vn(q, (180, 60, 1), seed + 7); return np.clip(.5 + .42 * vn(w, (fu, fv, 1), seed) + .30 * vn(w, (fu * 1.9, fv * 1.4, 1), seed + 1), 0, 1)

# ---------- places on the neutral head ----------
LINE = np.array([(0, 1.699), (30, 1.7005), (45, 1.698), (56, 1.690), (66, 1.678), (75, 1.662), (82, 1.638), (87, 1.616), (91, 1.612), (96, 1.618), (103, 1.626), (112, 1.606), (124, 1.580), (145, 1.564), (180, 1.558)]).T; _d = np.linspace(0, 180, 181); LINE = (_d, np.convolve(np.pad(np.interp(_d, *LINE), 6, 'edge'), np.ones(13) / 13, 'valid'))
def brow_line(t, rise=1, low=0): t = np.clip(t, -.1, 1.15); return 1.6580 - low + .0062 * rise * np.sin(np.pi * np.clip(t * .80 + .10, 0, 1)) - .0025 * rise + .0024 * t
class Place:
    def __init__(s, P):
        s.P = P; s.X = P[:, 0]; s.x = np.abs(P[:, 0]); s.y = P[:, 1]; s.z = P[:, 2]; s.a, s.e, s.r = S.eye_angles(*P.T); s.u, s.l = S.margins(s.a); s.turn = np.arctan2(P[:, 0], P[:, 1] + .01)
    def g(s, c, r): return np.exp(-(((s.x - c[0]) / r[0]) ** 2 + ((s.y - c[1]) / r[1]) ** 2 + ((s.z - c[2]) / r[2]) ** 2))
    def brow(s, thick=1, rise=1, low=0):
        t = (s.x - .0095) / .0385; c = brow_line(t, rise, low); w = (.0056 + (.0022 - .0056) * np.clip(t, 0, 1) ** 1.2) * thick * (.72 + .28 * smooth(0, .22, t)); return (1 - np.abs(s.z - c) / w), t, c
    def lips(s): up, lo, line, _ = S.lips(s.x, s.y, s.z); return smooth(.0017, .0004, np.minimum(up, lo)) * (s.y > .07), s.z - line
    def beard(s, high=0):
        """> 0 where a beard grows (about metres from its edge)."""
        top = 1.6170 + high - .0400 * smooth(.004, .058, s.y); cheek = np.minimum(np.minimum(top - s.z, s.z - 1.5160 - .010 * smooth(.02, -.01, s.y)), s.y + .002); lip = np.minimum(np.minimum(1.5950 - .30 * np.maximum(s.x - .006, 0) - s.z, s.z - 1.5600), (.0345 - s.x) * .8); lip = np.where(s.y > .055, lip, -.01); k = .010; h = np.maximum(k - np.abs(cheek - lip), 0) / k; return np.maximum(cheek, lip) + h * h * k * .25
    def scalp(s, front=0, burn=0):
        """> 0 where hair grows on the head: height above a hairline that runs round the head."""
        d = np.degrees(np.abs(s.turn)); line = np.interp(d, LINE[0], LINE[1]) - front * smooth(75, 40, d); h = (s.z - line) * .75
        if not burn: return h
        b = np.where((s.x > .050) & (s.y > -.01), np.minimum(np.minimum(.0085 - np.abs(s.y - .0145 - .12 * (s.z - 1.64)), (s.z - 1.6190) * .8), 1.700 - s.z), -1); k = .006; m = np.maximum(k - np.abs(h - b), 0) / k; return np.maximum(h, b) + m * m * k * .25      # sideburns
    def nearear(s): return smooth(.0640, .0660, s.x) * smooth(-.040, -.034, s.y) * smooth(.0065, .0040, s.y) * smooth(1.584, 1.590, s.z) * smooth(1.664, 1.658, s.z)
    def ear(s): d = S.ear(S.Space(*s.P.T)); return smooth(.0016, .0002, np.where(s.x > .055, d, .02))

class Person:
    def __init__(s, name, skin, **k):
        s.name = name; s.skin = lin(skin); s.k = dict(dict(seed=1, age=.2, moves=[], sizes=[], eye_out=0, eye_size=1, lids=(0, 0), brow='#4a3626', brow_thick=1, brow_rise=1, brow_low=0, lip='#a5605a', lip_paint=.55, hair='#3b2b20', stubble=.0, beard=0, tash=0, grey=0, freckles=0, blush=.5, iris='#6b8a9c', sides=1, liner=.35, front=0, curl=0, bun=None, locks=(), style='short', scars=(), moles=3, oil=.5, lash=.45, burn=0 if k.get('bun') else 1), **k)
    def __getattr__(s, n): return s.__dict__['k'][n]
    # ---------- shape ----------
    def bend(s, P):
        q = Place(P); D = np.zeros_like(P); sg = np.where(P[:, 0] < 0, -1., 1.); far = np.linalg.norm(np.stack([q.x, q.y, q.z], 1) - S.EYE, axis=1); keep = 1 - smooth(.0290, .0165, far); hat = smooth(1.712, 1.690, q.z)
        for c, r, d in s.moves: w = q.g(c, r) * keep * hat; D[:, 0] += w * d[0] * sg; D[:, 1] += w * d[1]; D[:, 2] += w * d[2]
        for c, r, k in s.sizes + [((.076, -.012, 1.627), (.022, .034, .044), (1, .88, .84))]: w = q.g(c, r) * keep * hat; D[:, 0] += w * (k[0] - 1) * (q.x - c[0]) * sg; D[:, 1] += w * (k[1] - 1) * (q.y - c[1]); D[:, 2] += w * (k[2] - 1) * (q.z - c[2])
        E = 1 - smooth(.0165, .0330, far); D[:, 0] += E * (s.eye_out + (s.eye_size - 1) * (q.x - S.EYE[0])) * sg; D[:, 1] += E * (s.eye_size - 1) * (q.y - S.EYE[1]); D[:, 2] += E * (s.eye_size - 1) * (q.z - S.EYE[2])
        # lids: rounder, sleepier, narrower
        near = smooth(S.R + .0080, S.R + .0040, q.r) * (np.abs(q.a) < rad(80)); gap = np.clip((q.u - q.l) / rad(40), 0, 1); mid = (q.u + q.l) / 2
        turn = near * gap * np.where(q.e > mid, rad(s.lids[0]) * smooth(rad(28), rad(4), q.e - q.u), rad(s.lids[1]) * smooth(rad(26), rad(3), q.l - q.e)); c, n = np.cos(turn), np.sin(turn); y, z = q.y - S.EYE[1], q.z - S.EYE[2]; D[:, 1] += y * c - z * n - y; D[:, 2] += z * c + y * n - z
        # nobody is the same on both sides
        k = s.seed * 1.7; D[:, 0] += hat * keep * (.0006 * np.sin(q.z * 70 + k) * smooth(.05, .09, q.y)); D[:, 2] += hat * keep * .0007 * np.sin(k * 2.3) * np.clip(P[:, 0] / .03, -1, 1) * smooth(.06, .085, q.y)
        if s.beard or s.tash: D += s.bush(q)
        return P + D
    def bend_eye(s, P, kind):
        """Eyeballs and lashes: only moved and resized with the socket (lashes follow the lid as well)."""
        q = P.copy(); sg = np.sign(P[:, :1].mean()); q[:, 0] = sg * (S.EYE[0] + s.eye_out + (np.abs(P[:, 0]) - S.EYE[0]) * s.eye_size); q[:, 1:] = S.EYE[1:] + (P[:, 1:] - S.EYE[1:]) * s.eye_size
        if kind == 'lash': q = S.EYE * (sg, 1, 1) + (q - S.EYE * (sg, 1, 1)) * (1 - (1 - s.lash) * np.clip((np.linalg.norm(P - S.EYE * (sg, 1, 1), axis=1) - S.R - .0012) / .0066, 0, 1) * .33)[:, None]; a, e, r = S.eye_angles(*P.T); u, l = S.margins(a); t = rad(s.lids[0]) * np.clip((u - l) / rad(40), 0, 1); y, z = q[:, 1] - S.EYE[1], q[:, 2] - S.EYE[2]; q[:, 1] = S.EYE[1] + y * np.cos(t) - z * np.sin(t); q[:, 2] = S.EYE[2] + z * np.cos(t) + y * np.sin(t)
        return q
    def bush(s, q):
        """Beard and moustache as real volume, pushed out from the skin."""
        m = smooth(-.001, .012, q.beard(.002)) * (1 - .95 * smooth(.0095, .0005, np.minimum(*S.lips(q.x, q.y, q.z)[:2]))); front = smooth(-.01, .05, q.y); chin = q.g((0, .070, 1.545), (.036, .05, .030)); tash = q.g((.012, .092, 1.5865), (.018, .03, .0060)) * smooth(1.5970, 1.5920, q.z)
        out = np.stack([q.X, q.y - .005, np.zeros_like(q.X)], 1); out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9; clump = .80 + .34 * vn(np.stack([q.turn * .08, q.z * .45, q.y * 0], 1), 95, s.seed + 3)
        th = s.beard * m * (.0060 + .0075 * front * smooth(1.60, 1.56, q.z)) * clump; D = out * th[:, None]; low = s.beard * chin * m; D[:, 2] -= .020 * low * clump; D[:, 1] += .010 * low + s.tash * tash * .0065 * clump; D[:, 2] -= s.tash * tash * .0022; return D
    # ---------- fine relief: pores, wrinkles, hairs (metres, outwards) ----------
    def relief(s, P):
        q = Place(P); A = s.age; h = .000045 * vn(P, 1500, s.seed + 6) + .00011 * fbm(P, 420, 2, s.seed + 1) + .00016 * fbm(P, 150, 2, s.seed + 50); front = smooth(.03, .06, q.y); pz = np.clip(.35 + .9 * q.g((.022, .09, 1.612), (.026, .03, .022)) + .8 * q.g((0, .1, 1.61), (.02, .03, .03)) + .5 * q.g((0, .08, 1.69), (.05, .04, .02)), 0, 1.2); h -= .00013 * smooth(.30, .85, vn(P, 980, s.seed + 5)) * pz
        wob = .0012 * vn(P, 90, 5); row = np.zeros(len(P))
        for z0, k in ((1.6735, .8), (1.6820, 1), (1.6910, .9), (1.7000, .7)): row += k * gauss(q.z - z0 - wob - .0018 * np.cos(q.X * 70), .0010)
        h -= A * .00055 * row * front * smooth(.052, .034, q.x)
        h -= A * .00050 * gauss(q.x - .0052 - .05 * (q.z - 1.655), .0009) * gauss(q.z - 1.6600, .0085) * front                                                    # frown
        cx, cy = q.x - .0425, q.z - 1.6400; ang = np.arctan2(cy, cx + 1e-9); d = np.hypot(cx, cy); h -= A * .00045 * (.5 + .5 * np.cos(ang * 11 + 1.2 * vn(P, 200, 8))) ** 3 * smooth(.003, .007, d) * smooth(.020, .011, d) * (np.abs(ang) < 1.0) * (q.y > .02)      # crow's feet
        below = q.l - q.e; h += A * .00050 * smooth(S.R + .012, S.R + .004, q.r) * gauss(below - rad(26), rad(8)) * (np.abs(q.a) < rad(60)); h -= A * .0004 * smooth(S.R + .012, S.R + .004, q.r) * gauss(below - rad(38), rad(4)) * (np.abs(q.a) < rad(60))      # bags
        fold = S.Space(*P.T).cap((.0195, .0865, 1.6030), (.0335, .0760, 1.5700), .0001); h -= A * .0009 * gauss(fold, .0022)
        m, dz = q.lips(); h -= m * .00017 * (.5 + .5 * np.cos(q.X * 2300 + 2.4 * vn(P, (260, 260, 120), 3))) ** 3                                                                 # creases in the lips
        for z0 in (1.500, 1.4850): h -= A * .0007 * gauss(q.z - z0 - .004 * np.cos(q.turn) - wob, .0011) * smooth(1.52, 1.51, q.z)
        b, t, c = q.brow(s.brow_thick, s.brow_rise, s.brow_low); bm = smooth(-.10, .55, b) * smooth(-.03, .06, t) * smooth(1.06, .92, t) * (q.y > .03); hs = s.brow_hairs(q, t); h = h + bm * (.00010 + .00018 * hs)
        for i in range(len(s.scars)): w, t_ = s.scar(q, i); h = h * (1 - .7 * w) - .00035 * w + .00015 * smooth(.05, .3, w) * smooth(.7, .4, w)
        st, amt = s.face_hair(q); amt = amt * smooth(-.0005, .0070, np.minimum(*S.lips(q.x, q.y, q.z)[:2])); h = h + amt * (.00010 + .00060 * st * (1 + 1.4 * min(1, s.beard)))
        hs = s.scalp_hairs(q); sc = s.sides * smooth(-.003, .007, q.scalp(s.front) + .004 * (hs - .5)) * (1 - q.ear()); return h + sc * (.0004 + .0006 * hs)
    def brow_hairs(s, q, t): a = .95 - .95 * np.clip(t * 1.3, 0, 1); return strand(q.x * np.sin(a) - (q.z - 1.66) * np.cos(a), q.x * np.cos(a) + (q.z - 1.66) * np.sin(a), 1250, 130, s.seed + 11)
    def face_hair(s, q):
        d = q.beard(.004 if s.beard > .5 else 0) + .0030 * fbm(q.P, 170, 3, 6); amt = smooth(-.0020, .0095, d) * (1 - q.nearear()); lips = np.minimum(*S.lips(q.x, q.y, q.z)[:2]); amt = amt * smooth(.0002, .0018, lips)
        if s.beard < .3 and not s.full: amt = amt * s.pattern(q)
        if s.curl: return np.clip(.5 + .60 * vn(q.P, (900, 900, 620), s.seed + 21) + .3 * vn(q.P, 1500, s.seed + 22), 0, 1), amt * min(1, max(s.beard, s.tash) * 2.2)
        return strand(q.turn * .078 + .25 * (q.y - .05) * np.sign(q.X), q.z, 2300, 90, s.seed + 21), amt * min(1, max(s.beard, s.tash if s.beard else 0) * 3 if s.beard else 0)
    full = True
    def pattern(s, q): return 1
    def scalp_hairs(s, q):
        if s.curl: return np.clip(.5 + .55 * vn(q.P, 420, s.seed + 31) + .3 * vn(q.P, 900, s.seed + 32), 0, 1)
        return strand(q.turn * .080 + .30 * (q.z - 1.62) * np.sign(q.X) * smooth(.0, -.06, q.y), q.z + .6 * q.y, 700, 45, s.seed + 31)
    # ---------- colour ----------
    def scar(s, q, i):
        """A healed cut from a to b: how much of it is here, and how far along."""
        a, b, w = s.scars[i]; a, b = np.array(a), np.array(b); d = b - a; P = np.stack([q.X, q.y, q.z], 1); t = np.clip((P - a) @ d / (d @ d), 0, 1); r = np.linalg.norm(P - a - t[:, None] * d, axis=1) + .0005 * vn(P, 420, 44 + i); return gauss(r, w * (.35 + .65 * np.sin(math.pi * np.clip(t * .94 + .03, 0, 1)))), t
    def paint(s, P, n, shade):
        q = Place(P); A = s.age; dark = 1 - smooth(.08, .45, s.skin.mean()); front = smooth(.02, .06, q.y); mul = lambda c, k, t: c * (1 - np.clip(t, 0, 1)[:, None] * (1 - np.array(k))); lift = 1 - .45 * dark
        # large patches: pale and yellow over bone, red where blood is close, bluish round the mouth and at the temples
        n1, n2, n3 = fbm(P, 26, 3, s.seed), fbm(P, 75, 3, s.seed + 40), fbm(P, 260, 3, s.seed + 2); c = np.repeat(s.skin[None], len(P), 0)
        c = c * (1 + .13 * n1[:, None] * np.array((.7, 1, 1.15)) + .12 * n2[:, None] * np.array((.45, 1, 1.1)) + .10 * n3[:, None] * np.array((.6, 1, 1.05)))
        c = mul(c, (1.03, 1.02, .88), .75 * smooth(1.664, 1.686, q.z) * front + .5 * q.g((0, .097, 1.632), (.007, .03, .016))); c = mul(c, (.94, .97, 1.00), .40 * q.g((.056, .045, 1.660), (.012, .03, .018)) + .35 * (s.stubble > 0) * q.g((0, .08, 1.555), (.05, .05, .030)))
        vein = gauss(vn(P, (70, 70, 46), s.seed + 61), .055) * q.g((.060, .035, 1.668), (.012, .04, .022)); c = mul(c, (.86, .95, 1.02), .55 * vein * lift)
        # cold: nose, cheeks, ears and chin, in blotches with fine blood vessels
        blot = np.clip(.72 + .55 * fbm(P, 105, 3, s.seed + 9) + .20 * fbm(P, 420, 2, s.seed + 10), .1, 1.4); ears = q.ear(); B = s.blush; behind = ears * smooth(.35, -.15, n[:, 0] * np.sign(P[:, 0])); shade = shade + (np.maximum(shade, .88) - shade) * behind # the back of the ear: its deep shade would end in a jagged line on the rim
        c = mul(c, (.62, .42, .38), .80 * ears * smooth(.93, .55, shade))
        cold = (.85 * B * q.g((.040, .066, 1.606), (.017, .032, .015)) + 1.0 * (.35 + .65 * B) * q.g((0, .106, 1.605), (.015, .013, .010)) + .55 * (.4 + .6 * B) * q.g((.014, .094, 1.602), (.007, .012, .007)) + .80 * ears * (.55 + .45 * smooth(1.615, 1.650, q.z)) + .40 * q.g((0, .086, 1.542), (.018, .02, .011)) + .28 * q.g((.020, .086, 1.664), (.018, .02, .008))) * blot
        red = np.array((1.08, .66, .62)) * (1 - dark) + np.array((1.04, .84, .80)) * dark; c = mul(c, red, cold); caps = gauss(vn(P, (430, 430, 330), 17) + .4 * vn(P, 900, 18), .11); c = mul(c, (1.02, .66, .64), caps * np.clip(cold, 0, 1) * (.22 + .55 * A) * lift)
        # pores and fine unevenness
        pz = np.clip(.35 + .9 * q.g((.022, .09, 1.612), (.026, .03, .022)) + .8 * q.g((0, .1, 1.61), (.02, .03, .03)) + .5 * q.g((0, .08, 1.69), (.05, .04, .02)), 0, 1.2) * smooth(1.52, 1.54, q.z); pore = smooth(.30, .85, vn(P, 980, s.seed + 5)); c = mul(c, (.80, .72, .70), .34 * pore * pz); c = c * (1 + .045 * vn(P, 1500, s.seed + 6)[:, None])
        # round the eyes
        near = smooth(S.R + .0125, S.R + .0030, q.r) * (np.abs(q.a) < rad(82)); under = near * smooth(rad(3), rad(16), q.l - q.e) * smooth(rad(64), rad(34), q.l - q.e); c = mul(c, (.80, .64, .69), under * (.22 + .42 * A)); c = mul(c, (.72, .66, .74), .40 * q.g((.0175, .0790, 1.6335), (.0070, .01, .0075)) * (.5 + .5 * A)); c = mul(c, (.94, .80, .78), near * .30 * smooth(rad(0), rad(6), q.e - q.u) * smooth(rad(34), rad(16), q.e - q.u))
        op = S.opening(*P.T); inside = smooth(.0010, .0002, op); up = q.e > (q.u + q.l) / 2; c = mix(c, lin('#a85f58') * (1 - .45 * dark), .62 * smooth(S.R + .0012, S.R + .0003, q.r) * inside * ~up); c = mix(c, c * .22, (.25 + .6 * s.liner) * smooth(.0008, .0001, op) * up * (np.abs(q.a) < rad(80))); c = mix(c, lin('#a34c47') * (1 - .4 * dark), .80 * smooth(S.R + .0060, S.R + .0025, q.r) * smooth(rad(-56), rad(-66), q.a) * smooth(.0020, .0, op))
        # folds are warm and dark, never grey
        sh = np.clip(shade, 0, 1)[:, None]; sh = 1 - (1 - sh) * (1 - smooth(S.R + .016, S.R + .006, q.r) * np.where(q.e < q.l, .55, .96))[:, None]; sh = 1 - (1 - sh) * (.62 + .38 * (smooth(.055, .075, q.y) + ears * 1.4).clip(0, 1.4))[:, None]; sh = 1 - (1 - sh) * (1 - .62 * q.g((.0300, .078, 1.6545), (.022, .03, .0090)))[:, None]; c = c * (1 - (1 - sh) * np.array((.52, .69, .74))); fold = S.Space(*P.T).cap((.0195, .0865, 1.6030), (.0335, .0760, 1.5700), .0001); c = mul(c, (.88, .74, .72), gauss(fold, .0030) * (.25 + .45 * A))
        # lips: close to the skin, redder inside, the edge dissolves
        m, dz = q.lips(); d = np.minimum(*S.lips(q.x, q.y, q.z)[:2]); m = smooth(.0024, -.0004, d + .0005 * vn(P, 380, 33)) * (q.y > .07); inner = gauss(dz, .0028); lc = lin(s.lip); crack = (.5 + .5 * np.cos(q.X * 2300 + 2.4 * vn(P, (260, 260, 120), 3))) ** 3; c = mix(c, lc * (1 - .16 * (dz > 0)[:, None]) * (1 + .22 * n3[:, None]) * (1 - .22 * crack[:, None]), m * (s.lip_paint * .85 + .25 * inner)); c = mul(c, (1.02, .62, .60), .45 * inner * m); c = mix(c, c * np.array((.20, .12, .12)), gauss(dz, .00075) * smooth(.0270, .0180, q.x) * (q.y > .075) * .92); c = mul(c, (.80, .68, .66), .5 * gauss(np.hypot(q.x - .0268, dz + .0012), .0032) * (q.y > .06))
        # freckles, moles, spots of age, scars
        if s.freckles:
            zone = np.clip(q.g((.030, .08, 1.612), (.030, .03, .018)) + q.g((0, .1, 1.624), (.02, .02, .020)) + .45 * front * smooth(1.53, 1.56, q.z) * smooth(1.715, 1.69, q.z), 0, 1)
            for f, lo, k in ((520, .46, .85), (300, .58, .75), (900, .50, .45)): c = mul(c, (.72, .50, .38), s.freckles * k * zone * smooth(lo, lo + .20, vn(P, f, 14 + f)))
        R = np.random.default_rng(s.seed * 77)
        for i in range(s.moles): t, z = R.uniform(-.9, .9), R.uniform(1.545, 1.69); r = R.uniform(.0006, .0011); d2 = np.hypot(q.turn - t, (q.z - z) / .085) * .085; c = mul(c, (.42, .28, .22), .85 * smooth(r * 1.5, r * .6, d2))
        if A > .5: f = vn(P, 95, 16); c = mul(c, (.80, .64, .52), (A - .4) * .75 * smooth(.50, .72, f) * smooth(1.60, 1.63, q.z))
        for i in range(len(s.scars)): w, t = s.scar(q, i); c = mix(c, s.skin * np.array((1.25, 1.02, 1.0)) * (1 + .12 * vn(P, 700, 45)[:, None]), .72 * w); c = mul(c, (.90, .62, .60), .35 * smooth(.10, .35, w) * smooth(.75, .45, w))
        # how wet or dry: oily nose and forehead, dry cheeks, chapped lips with a moist line
        oily = s.oil * (.95 * q.g((0, .1, 1.618), (.013, .03, .026)) + .75 * q.g((0, .08, 1.688), (.042, .03, .018)) + .55 * q.g((0, .085, 1.546), (.016, .02, .010)) + .45 * q.g((.036, .07, 1.615), (.014, .03, .009))); rough = .60 - .22 * np.clip(oily * (1 + .6 * n2), 0, 1.2) + .055 * n3 + .05 * pore * pz - .03 * caps * 0; rough = mix(rough, .50 + .14 * crack, m); rough = mix(rough, .30, gauss(dz + .0010, .0014) * m); rough = mix(rough, .36, near * smooth(.0016, .0002, op)); rough = mix(rough, .44, under * .5)
        for i in range(len(s.scars)): rough = mix(rough, .40, s.scar(q, i)[0])
        # stubble: a blue-grey shadow in the skin and the cut ends of hairs
        grey = lambda v, k: mix(np.repeat(lin(s.hair)[None], len(P), 0), lin('#cfccc6'), np.clip(s.grey * k + (v - .5) * .9 * (s.grey > .05) * (s.grey < .9), 0, 1)); lipd = np.minimum(*S.lips(q.x, q.y, q.z)[:2])
        if s.stubble: d = q.beard() + .0045 * fbm(P, 140, 2, 20); k = s.stubble * smooth(-.004, .012, d) * smooth(.0006, .0045, lipd) * (.80 + .35 * n2); c = mul(c, (.66, .74, .84), k * .78); tilt = P + np.stack([0 * q.z, 0 * q.z, .4 * q.y], 1); dots = smooth(.30, .62, vn(tilt, (1750, 1750, 1050), 21)); c = mix(c, lin(s.hair) * .55, np.clip(k * dots * .52, 0, 1)); rough = rough + .05 * k
        # eyebrows and hair at the root: a thin, broken shadow, the hairs themselves are strips
        b, t, _ = q.brow(s.brow_thick, s.brow_rise, s.brow_low); bm = smooth(-.35, .75, b + .35 * vn(P, 420, 19)) * smooth(-.05, .14, t) * smooth(1.08, .80, t) * front; hs = s.brow_hairs(q, t); c = mix(c, c * .35 + lin(s.brow) * .55, np.clip(bm * (.14 + .42 * smooth(.35, .80, hs)), 0, 1)); rough = mix(rough, .62, bm * .6)
        st, amt = s.face_hair(q)
        amt = amt * smooth(-.0004, .0024, lipd)
        if amt.max() > 0: c = mix(c, grey(st, 1.1) * (.30 + .55 * s.grey + .75 * st[:, None] * (1 - .5 * s.grey)) * (.76 + .24 * sh), np.clip(amt * (.55 + .7 * st) * (.75 if s.beard < .5 else 1), 0, 1)); rough = mix(rough, .68, amt)
        sh2 = s.scalp_hairs(q); sc = s.sides * smooth(.0015, .0120, q.scalp(s.front, s.burn) + .0030 * vn(P, 130, 71) + .010 * (sh2 - .5)) * (1 - ears) * (1 - q.nearear()); c = mix(c, grey(sh2, .9) * (.28 + .72 * sh2[:, None]) * np.array((1.16, 1.0, .82)), np.clip(sc * (.74 + .5 * sh2), 0, 1)); rough = mix(rough, .84, sc); return np.clip(c, 0, 1), np.clip(rough, .2, .95)
    def core(s):
        """The solid inside of a bun or puff: points, places in the strand picture, faces."""
        if not s.bun: return None
        (cx, cy, cz), r, twist = s.bun; r = r * (.90 if twist else .84); n, m = 14, 9; P, U, F = [], [], []
        for j in range(m + 1):
            for i in range(n + 1):
                u, v = i / n, j / m; a, b = 2 * math.pi * u, math.pi * v; k = 1 + (.10 * math.cos(3 * a + twist * v * 6) if twist else .10 * float(vn(np.array([[math.cos(a) * math.sin(b), math.cos(b), math.sin(a) * math.sin(b)]]), 2.6, 5)[0])); q = np.array([math.cos(a) * math.sin(b), -math.cos(b) * .80, math.sin(a) * math.sin(b)]) * r * k; P.append((cx + q[0], cy - q[1], cz + q[2])); c = (0 if twist else 6); U.append(((c + .06 + .88 * abs(1 - (u * 4 + v * 1.4) % 2)) / 8, .02 + .40 * abs(1 - (u * 2 + v) % 2)))
        for j in range(m):
            for i in range(n): a, b, c, d = j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i; F += [(a, b, c), (a, c, d)]
        return np.array(P), np.array(U), np.array(F)

# ---------- who they are ----------
# moves / sizes: (where on the neutral head, how far it reaches, how much)
JAW, CHIN, CHEEK, NOSE, TIP, LIPS, BROW, BRIDGE, NECK, WING = (.050, .010, 1.580), (0, .075, 1.545), (.045, .055, 1.612), (0, .095, 1.615), (0, .104, 1.6045), (0, .090, 1.573), (.026, .082, 1.661), (0, .088, 1.640), (0, 0, 1.485), (.014, .094, 1.602)
EAR, HOLLOW, FACE = (.076, -.012, 1.627), (.054, .045, 1.583), (0, .02, 1.570)
WOMAN = [(JAW, (.034, .05, .032), (-.0085, 0, .0020)), (BROW, (.030, .03, .011), (0, -.0042, .0012)), (HOLLOW, (.024, .04, .022), (.0052, .0046, 0)), (CHIN, (.024, .03, .020), (0, -.0016, .0050)), (CHEEK, (.020, .03, .013), (.0002, .0032, .0010)), (EAR, (.016, .03, .034), (-.0045, .002, 0)), ((0, .075, 1.690), (.04, .03, .02), (0, .0020, 0)), ((0, .072, 1.522), (.03, .03, .016), (0, -.004, .002))]
SLIM = [(NECK, (.3, .3, .036), (.80, .86, 1)), (NOSE, (.024, .032, .032), (.80, .88, .95)), (CHIN, (.034, .03, .02), (.80, 1, .94)), (EAR, (.02, .03, .036), (.95, .93, .93)), (FACE, (.09, .09, .030), (.955, 1, 1))]
PEOPLE = [
    Person('Nils', '#c8977d', seed=1, oil=.55, scars=(((.040, .070, 1.6185), (.052, .055, 1.6060), .0011),), age=.30, hair='#4b3526', brow='#614833', brow_thick=1.0, stubble=.85, blush=.7, iris='#5f87a0', lids=(1, 1), lip='#a8655c', lip_paint=.42,
           moves=[(JAW, (.03, .04, .03), (.003, 0, 0)), (CHIN, (.02, .03, .02), (0, .002, -.001))], sizes=[(NOSE, (.022, .03, .03), (1.04, 1.02, 1.0)), (LIPS, (.034, .03, .014), (.94, 1, .95))]),
    Person('Amina', '#8f6048', seed=2, style='puff', lash=1, moles=2, oil=.62, age=.10, hair='#1c1411', brow='#2a1d17', brow_thick=.86, brow_rise=1.35, brow_low=-.0012, blush=.35, iris='#3b2416', lids=(4, 0), lip='#98524a', lip_paint=.70, liner=.95, curl=1, eye_size=1.08, bun=((0, -.092, 1.585), .040, 0),
           moves=WOMAN + [(LIPS, (.03, .03, .012), (0, .0020, 0)), (TIP, (.016, .02, .012), (0, -.0025, .0006))], sizes=SLIM + [(WING, (.016, .02, .012), (1.26, 1, 1)), (LIPS, (.032, .03, .013), (.88, 1.02, 1.06))]),
    Person('Gunnar', '#c68972', seed=3, moles=4, oil=.55, scars=(((-.026, .083, 1.6560), (-.030, .080, 1.6690), .0010),), age=1.0, hair='#8d867b', brow='#8f887c', brow_thick=1.45, brow_low=.0008, grey=.62, beard=1.0, tash=1.0, blush=.80, iris='#6d8ea1', lids=(-2, 1), lip='#a45f58', lip_paint=.5,
           moves=[(CHEEK, (.022, .03, .016), (.0030, .0030, 0)), (JAW, (.03, .05, .03), (.0035, 0, -.001)), (BROW, (.022, .03, .008), (0, .0015, -.0010))], sizes=[(TIP, (.022, .03, .018), (1.20, 1.06, 1.08)), (LIPS, (.034, .03, .014), (.92, 1, .90))]),
    Person('Freja', '#dbae98', seed=4, style='bun', lash=1, moles=2, oil=.40, locks=((((.0705, .021, 1.690), (.0790, .017, 1.655), (.0785, .016, 1.618), (.0745, .021, 1.582)), .0036),), age=.05, hair='#8a431f', brow='#7a4425', brow_thick=.80, brow_rise=1.25, brow_low=-.0012, blush=1.0, freckles=.75, iris='#6c8757', lids=(4, 0), lip='#b8645e', lip_paint=.62, liner=.8, eye_size=1.08, bun=((0, -.090, 1.572), .031, 1),
           moves=WOMAN + [(TIP, (.016, .02, .010), (0, -.0010, .0022))], sizes=SLIM + [(LIPS, (.032, .03, .013), (.84, 1.0, .92))]),
    Person('Kenji', '#c49772', seed=5, moles=4, oil=.62, age=.55, hair='#1d1916', brow='#322822', brow_thick=.95, brow_rise=.8, brow_low=-.0010, stubble=.32, grey=.0, blush=.45, iris='#38241a', lids=(-3, 1), lip='#a0635a', lip_paint=.45, liner=.6,
           moves=[(CHEEK, (.022, .035, .016), (.0045, .0030, .0010)), (BRIDGE, (.012, .02, .014), (0, -.0040, 0)), (BROW, (.030, .03, .010), (0, -.0030, 0)), (JAW, (.03, .04, .03), (.0025, 0, .001))], sizes=[(WING, (.018, .02, .012), (1.10, .97, .95)), (LIPS, (.034, .03, .014), (.92, 1, 1.0))]),
    Person('Malik', '#7b503b', seed=6, style='crop', moles=3, oil=.70, scars=(((.012, .084, 1.5490), (.021, .080, 1.5420), .0010),), age=.32, hair='#17110e', brow='#241a14', brow_thick=1.05, beard=.36, tash=.5, blush=.3, iris='#33200f', lids=(1, 0), lip='#87504a', lip_paint=.50, curl=1,
           moves=[(JAW, (.03, .04, .03), (.0025, 0, 0)), (TIP, (.016, .02, .012), (0, -.0020, 0)), (LIPS, (.03, .03, .012), (0, .0015, 0))], sizes=[(WING, (.018, .02, .013), (1.18, 1, 1.02)), (LIPS, (.034, .03, .014), (.95, 1.02, 1.04))]),
]
