# The shape of a human head as a smooth distance field: skull, jaw, brow, eyelids round a real eyeball, nose, lips, ears, neck.
# Metres, in Blender's axes: X = his right, Y = forward, Z = up. The neutral head; people.py-style differences are warps (head.py).
import numpy as np

EYE = np.array((.0315, .0688, 1.640)); R = .0130; LID = .0017      # eyeball centre (right eye), its radius, thickness of the lids
MOUTH = 1.5725; NOSE = 1.6045; CHIN = 1.527
rad = np.radians

def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def gauss(x, s): return np.exp(-(x / s) ** 2)

class Space:
    """Points, with x folded so that both sides are made at once."""
    def __init__(s, x, y, z): s.sx = x; s.x = np.abs(x); s.y = y; s.z = z
    def ell(s, c, r, turn=None):
        """Ellipsoid; turn = (axis, degrees) about its own centre."""
        x, y, z = s.x - c[0], s.y - c[1], s.z - c[2]
        for ax, deg in (turn or []):
            k, m = np.cos(rad(deg)), np.sin(rad(deg))
            if ax == 'x': y, z = y * k + z * m, z * k - y * m
            elif ax == 'y': x, z = x * k + z * m, z * k - x * m
            else: x, y = x * k + y * m, y * k - x * m
        a, b, c_ = x / r[0], y / r[1], z / r[2]; k0 = np.sqrt(a * a + b * b + c_ * c_); k1 = np.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (c_ / r[2]) ** 2) + 1e-9; return k0 * (k0 - 1) / k1
    def cap(s, a, b, ra, rb=None):
        """Round bar from a to b."""
        rb = ra if rb is None else rb; d = [q - p for p, q in zip(a, b)]; L = sum(v * v for v in d) + 1e-12; x, y, z = s.x - a[0], s.y - a[1], s.z - a[2]
        h = np.clip((x * d[0] + y * d[1] + z * d[2]) / L, 0, 1); return np.sqrt((x - h * d[0]) ** 2 + (y - h * d[1]) ** 2 + (z - h * d[2]) ** 2) - (ra + (rb - ra) * h)

# ---------- the eye opening, in angles seen from the eyeball's centre ----------
WIDE = (rad(-62), rad(67)); TEAR = rad(-83)      # the almond, and how far the tear corner runs on towards the nose
def eye_angles(x, y, z):
    qx, qy, qz = np.abs(x) - EYE[0], y - EYE[1], z - EYE[2]; r = np.sqrt(qx * qx + qy * qy + qz * qz) + 1e-9
    return np.arctan2(qx, qy), np.arcsin(np.clip(qz / r, -1, 1)), r
def margins(a, up=17.5, low=21.5, tilt=5):
    """Height of the upper and lower lid edge at side angle a (+ = towards the temple)."""
    t = (a - WIDE[0]) / (WIDE[1] - WIDE[0]) * 2 - 1; mid = rad(tilt) * np.clip(t, -1.3, 1.2) - rad(1.2)
    tu, tl = np.clip(t + .16 * (1 - t * t), -1, 1), np.clip(t - .22 * (1 - t * t), -1, 1); duct = rad(3.2) * smooth(TEAR, TEAR + rad(9), a) * smooth(WIDE[0] + rad(16), WIDE[0] + rad(4), a)
    return mid + np.maximum(rad(up) * (1 - np.abs(tu) ** 2.1), duct), mid - np.maximum(rad(low) * (1 - np.abs(tl) ** 2.5), duct * .9)
def opening(x, y, z):
    """< 0 inside the eye opening (metres)."""
    a, e, r = eye_angles(x, y, z); u, l = margins(a); d = -np.minimum(u - e, e - l) * r + .004 * smooth(TEAR + rad(3), TEAR - rad(3), a); return np.where(np.abs(a) < rad(100), np.maximum(d, r - (R + .0042)), .02)

# ---------- ear ----------
EAR = np.array((.0712, -.0115, 1.6265))
def ear(s):
    # own frame: h up along the ear, w towards the back, o outwards
    x, y, z = s.x - EAR[0], s.y - EAR[1], s.z - EAR[2]; k, m = np.cos(rad(-14)), np.sin(rad(-14)); y, z = y * k + z * m, z * k - y * m
    k, m = np.cos(rad(12)), np.sin(rad(12)); w, o = -y * k + x * m, x * k + y * m; h = z; w, o, h = w * 1.06, o * 1.06, h * 1.05
    wide = .0150 + .0045 * smooth(-.02, .018, h); q = np.sqrt((h / .0300) ** 2 + (w / wide) ** 2); disc = np.maximum((q - 1) * .015, np.abs(o - .0045 - .10 * w) - .0016)
    d = disc - .0010
    rim = np.sqrt(((q - .93) * wide) ** 2 + (o - .0068 - .10 * w) ** 2) - .0026 * (1 - .75 * gauss(h + .031, .010)) - .0004; rim = rim + .010 * smooth(-.003, -.007, w) * smooth(.011, .005, h); d = smin(d, rim, .0022)
    q2 = np.sqrt(((h + .001) / .0185) ** 2 + ((w - .0010) / .0098) ** 2); d = smin(d, np.sqrt(((q2 - .95) * .0105) ** 2 + (o - .0058) ** 2) - .0022, .0022)      # inner ridge
    bowl = np.sqrt(((h + .0045) / .0125) ** 2 + ((w + .0030) / .0085) ** 2 + ((o - .0085) / .0065) ** 2); d = smax(d, -(bowl - 1) * .0065, .0020)
    d = smin(d, np.sqrt((h + .0245) ** 2 * .8 + (w + .0005) ** 2 + ((o - .0046) * 1.7) ** 2) - .0076, .0036)                                          # lobe
    d = smin(d, np.sqrt((h + .0040) ** 2 * .35 + (w + .0125) ** 2 + (o - .0050) ** 2) - .0032, .0025)                                               # tragus
    return d

def lips(X, Y, Z):
    """Distance to the upper and the lower lip, height of the line between them, how far forward it lies."""
    m = np.clip(X / .0258, 0, 1.2); full = np.clip(1 - m ** 2.0, 0, 1) ** .72; arc = .0918 - .0132 * m * m - .0010 * m ** 6
    line = MOUTH - .0011 * gauss(X, .0052) + .0009 * gauss(X - .0105, .0060) + .0005 * smooth(.45, 1.0, m)      # dips in the middle, rises beside it, sinks at the corners
    zu = line + .0008 + .0040 * full + .0011 * gauss(X - .0058, .0044) - .0006 * gauss(X, .0032); ru = .0010 + .0040 * full ** .8; up = np.sqrt((Y - arc - .0002) ** 2 + ((Z - zu) * .84) ** 2) - ru
    zl = line - .0010 - .0051 * full - .0003 * gauss(X - .0080, .0060); rl = .0010 + .0052 * full ** .75; lo = np.sqrt((Y - arc + .0014 - .0006 * gauss(X - .0070, .0060)) ** 2 + ((Z - zl) * .86) ** 2) - rl
    far = np.maximum(X - .0258, 0) * 1.2; return up + far, lo + far, line, arc

def field(x, y, z, ears=True):
    s = Space(x, y, z); X, Y, Z = s.x, s.y, s.z
    # ---------- skull, face block, jaw ----------
    d = s.ell((0, -.0150, 1.6860), (.0740, .0930, .0810)); d = smin(d, s.ell((0, -.0500, 1.6600), (.0610, .0560, .0620)), .030); d = smin(d, s.ell((0, .0140, 1.6830), (.0640, .0740, .0640)), .030)
    d = smin(d, s.ell((0, .0200, 1.6060), (.0540, .0620, .0570)), .030)
    d = smin(d, s.ell((0, .0535, 1.5760), (.0330, .0350, .0400)), .022)                                                                               # muzzle
    d = smin(d, s.cap((.0400, .0000, 1.5760), (.0150, .0640, 1.5425), .0112, .0125), .020)                                                           # jaw bone
    d = smin(d, s.cap((.0400, .0000, 1.5760), (.0540, -.0040, 1.6250), .0112, .0115), .022)
    d = smin(d, s.ell((0, .0705, 1.5425), (.0205, .0170, .0145)), .016); d = smin(d, s.ell((.0065, .0740, 1.5385), (.0110, .0110, .0090)), .012)                                                                               # chin
    d = smin(d, s.cap((.0420, .0590, 1.6165), (.0570, .0220, 1.6270), .0108, .0075), .028)                                                            # cheekbone
    d = smin(d, s.ell((.0325, .0555, 1.6030), (.0205, .0190, .0230)), .028); d = smin(d, s.ell((.0350, .0480, 1.5800), (.0175, .0190, .0260)), .030)                                                                           # cheek
    # a little hollow at the temple and under the cheekbone
    d = smax(d, -s.ell((.0930, .0500, 1.6800), (.0190, .0360, .0320)), .050); d = smax(d, -s.ell((.0745, .0480, 1.5880), (.0150, .0320, .0220)), .040); d = smin(d, s.ell((.0395, .0120, 1.6040), (.0155, .0330, .0280)), .030); d = smin(d, s.ell((.0450, .0300, 1.6440), (.0120, .0300, .0280)), .030); d = smin(d, s.cap((.0600, -.0280, 1.6400), (.0470, -.0260, 1.6050), .0105, .0085), .020)
    # ---------- brow and sockets ----------
    d = smin(d, s.ell((0, .0455, 1.6720), (.0480, .0400, .0300)), .030); d = smin(d, s.cap((.0080, .0785, 1.6585), (.0300, .0785, 1.6625), .0064, .0062), .026); d = smin(d, s.cap((.0300, .0785, 1.6625), (.0480, .0590, 1.6570), .0062, .0054), .026)
    d = smax(d, -s.ell((.0310, .0890, 1.6410), (.0175, .0135, .0110)), .012); d = smax(d, -s.ell((.0190, .0860, 1.6420), (.0055, .0080, .0080)), .008)
    d = smin(d, s.cap((.0480, .0600, 1.6540), (.0480, .0560, 1.6290), .0064, .0070), .022)                                                            # outer rim of the socket
    # ---------- nose ----------
    d = smin(d, s.cap((0, .0815, 1.6560), (0, .0855, 1.6400), .0068, .0062), .012); d = smin(d, s.cap((0, .0855, 1.6400), (0, .1010, 1.6110), .0062, .0058), .009)
    d = smin(d, s.cap((.0045, .0785, 1.6330), (.0080, .0860, 1.6070), .0070, .0075), .011)
    tip = smin(s.ell((0, .1045, NOSE), (.0084, .0082, .0080)), s.ell((.0036, .1040, NOSE - .0006), (.0056, .0066, .0062)), .005); d = smin(d, tip, .0085)
    d = smin(d, s.ell((.0112, .0922, 1.6012), (.0054, .0090, .0066), [('z', 12)]), .0060)                                                             # wings
    d = smin(d, s.cap((0, .0985, 1.5980), (0, .0890, 1.5935), .0032, .0050), .007)                                                                    # between the nostrils
    d = smax(d, s.ell((.0062, .0960, 1.5940), (.0031, .0058, .0036), [('z', 16)]) * -1, .0030)
    crease = np.sqrt((np.sqrt(((Y - .0910) / 1.35) ** 2 + (Z - 1.6018) ** 2) - .0082) ** 2 + (X - .0160) ** 2); d = d + .0009 * gauss(crease, .0024) * smooth(.1000, .0950, Y)
    d = smin(d, s.ell((0, .0830, 1.5865), (.0150, .0105, .0100)), .014)      # between nose and lip
    # ---------- lips: each a soft roll along the curve of the mouth ----------
    up, lo, line, arc = lips(X, Y, Z)
    d = smin(d, up, .0060); d = smin(d, lo, .0056)
    k = np.clip(X / .0258, 0, 1); slot = np.sqrt((Z - line) ** 2 + (np.maximum(arc + .0008 - Y, 0) * .55) ** 2); d = d + (.0012 + .0003 * k ** 3) * gauss(slot, .0010 + .0006 * k) * smooth(.0300, .0215, X)       # the closed line between them
    d = d + .0011 * gauss(np.sqrt((X - .0268) ** 2 + (Z - MOUTH + .0020) ** 2 * .7), .0046) * (Y > .06)                                                       # corners tucked in
    d = d - .0010 * gauss(np.hypot((X - .0350) * .9, Z - MOUTH + .0020), .0058) * (Y > .05)                                                                    # muscle beside them
    d = d + (.0007 * gauss(X, .0034) - .0004 * gauss(X - .0062, .0028)) * smooth(1.5785, 1.5835, Z) * smooth(1.5935, 1.5880, Z) * smooth(.080, .086, Y)                    # groove under the nose and its two ridges
    d = d + .0026 * gauss(X, .0165) * gauss(Z - 1.5560, .0044) * (Y > .06)                                                                                     # above the chin
    d = d + .0010 * gauss(X - .0215, .0050) * gauss(Z - 1.5585, .0075) * (Y > .06)
    fold = s.cap((.0190, .0860, 1.6040), (.0330, .0760, 1.5740), .0001); d = d + .0008 * gauss(fold, .0048) - .0006 * gauss(s.cap((.0250, .0800, 1.6060), (.0400, .0700, 1.5760), .0001), .0060)
    # ---------- neck ----------
    n = s.cap((0, -.0210, 1.4300), (0, -.0190, 1.6000), .0570, .0525); n = smin(n, s.cap((.0450, -.0260, 1.6000), (.0190, .0330, 1.4450), .0085, .0070), .014)
    n = smin(n, s.cap((.0200, -.0600, 1.6200), (.0480, -.0560, 1.4400), .0200, .0260), .030); n = smin(n, s.ell((0, .0330, 1.5040), (.0080, .0085, .0130)), .012); d = smin(d, n, .020)
    if ears: d = smin(d, s.ell((.0690, -.0130, 1.6220), (.0070, .0120, .0190)), .008); d = smin(d, ear(s), .0040)
    # ---------- eyelids: a shell on the eyeball, cut open ----------
    a, e, r = eye_angles(x, y, z); u, l = margins(a); front = smooth(rad(150), rad(118), np.abs(a)); ball = r - (R + LID)
    d = smin(d, ball + .02 * (1 - front), .0050)
    d = d - front * .0011 * gauss(e - u - rad(29) + rad(8) * smooth(rad(-10), rad(50), a), rad(8)) * smooth(rad(-50), rad(-20), a) * smooth(R + .014, R + .006, r)
    d = d + front * (.0013 * gauss(e - u - rad(15) * (1 - .35 * smooth(rad(0), rad(60), a)), rad(3.4)) * smooth(rad(-62), rad(-40), a) * smooth(rad(85), rad(50), a) + .0005 * gauss(e - l + rad(21), rad(6))) * smooth(R + .010, R + .004, r)
    d = d - .0004 * smooth(rad(80), rad(50), np.abs(a)) * (gauss(e - u - rad(4), rad(4)) + .8 * gauss(e - l + rad(4), rad(4))) * smooth(R + .006, R + .002, r)
    return smax(d, -opening(x, y, z), .0009)
