# KV-7 rifle, Christmas Eve watch edition.   blender -b --factory-startup -P blender/gun_ar.py -- count travel | bake size=1024
# Same size, same moving parts and same hand positions as the code-only rifle, so every animation still fits.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
BY = 56  # height of the bore
look('tan', 0x82745c, .55, .05); look('tanPoly', 0x7b6d55, .62, 0); look('red', 0xb03020, .5, 0); look('glowRed', 0xff3020, .4, 0); look('glowGreen', 0x30e060, .4, 0); look('glowBlue', 0x4a90ff, .4, 0); look('cable', 0x1d4a2a, .5, 0)

def rail(f0, f1, mat, skip=()):
    """Picatinny rail: one profile, cross slots cut out of it."""
    prof = [(-7.9, 79.3), (7.9, 79.3), (7.9, 82.4), (10.5, 84.8), (10.5, 86.3), (8.9, 87.9), (-8.9, 87.9), (-10.5, 86.3), (-10.5, 84.8), (-7.9, 82.4)]
    o = prism(prof, f0, f1, mat, 'f'); n = int((f1 - f0 - 5) // 10); s = f0 + ((f1 - f0) - (n - 1) * 10) / 2
    cs = [box(0, 86.6, s + i * 10, 30, 6.4, 5.0, mat) for i in range(n)]
    return bevel(cut(o, join(cs)), 0.5, 1, 40)

def upper():
    half = [(16.2, 33.6), (16.5, 43), (18.9, 48.5), (19.4, 55), (18.7, 62.5), (15.8, 70.5), (11.4, 76.5), (10.6, 80.4)]
    pts = [(x, y, 3.2) for x, y in half] + [(-x, y, 3.2) for x, y in half[::-1]]; pts[0] = (16.2, 33.6, .5); pts[-1] = (-16.2, 33.6, .5)
    o = prism(pts, -56.5, 146.5, 'black', 'f', seg=3, bev=0.9)
    # front ring and thicker rear wall, forged into the body
    o = union(o, prism(rounded(rect(-20.6, 36, 20.6, 77, 11), 5), 135, 147, 'black', 'f', bev=1.2), prism([(-19.9, 34, 2), (19.9, 34, 2), (20.2, 62, 8), (13, 78, 6), (-13, 78, 6), (-20.2, 62, 8)], -56.5, -44, 'black', 'f', bev=1.1))
    # right side: case deflector, forward assist housing, port rim
    o = union(o, hull([(17, 45, 4), (17, 68, 9), (17, 46, 29), (17, 68, 29), (24.5, 49, 18), (24.5, 64, 19), (24, 50, 25), (24, 63, 25)], 'black', 1.6, 3))
    fa = move(lathe([(-22, 0), (-22, 6.6), (-21.4, 7.2), (17, 7.2), (22, 3), (22, 0)], 'black', seg=26), 19.2, -22, 53.5, rz=20)
    o = union(o, fa, slab(rounded(rect(24, 43.4, 96, 70, 4)), 4.4, 'black', 18.6, bev=0.8))
    # left side: two shallow forge pockets with a rib between them
    o = cut(o, slab(rounded(rect(-36, 45.5, 40, 63, 5)), 4, 'black', -20.3, bev=0.6), slab(rounded(rect(47, 45.5, 126, 63, 5)), 4, 'black', -20.3, bev=0.6))
    # bolt tunnel, open port, gas tube hole
    o = cut(o, rod(0, BY, -70, 128, 15.4, 'dark', 40), rod(0, BY, 120, 160, 12, 'dark', 32))
    o = cut(o, prism(rounded(rect(29, 46.6, 91, 66.6, 3.2)), 8, 30, 'black', 'x'), rod(0, BY + 15, 100, 160, 3.4, 'dark', 14))
    # slot for the charging handle
    o = cut(o, box(0, 74.6, -40, 13.6, 7.4, 46, 'black'))
    out = [o, rail(-54, 146.5, 'black')]
    # forward assist button, hinge rod, dust cover hanging open
    b = lathe([(-31, 0), (-31, 4.6), (-30.2, 5.6), (-26, 5.6), (-25.4, 5.0), (-20, 5.0), (-20, 0)], 'darkSteel', seg=24)
    b = cut(b, *[box(0, 0, -31, 12, .8, 1.4, 'darkSteel') if i == 0 else move(box(0, 0, -31, 12, .8, 1.4, 'darkSteel'), y=i * 2.4) for i in (-1, 0, 1)])
    out.append(move(b, 19.2, -22, 53.5, rz=20))
    out.append(rod(20.6, 43.2, 24, 97, 1.25, 'darkSteel', 12, .2))
    dc = slab(rounded(rect(30, -17.5, 90, 0, 2.5)), 1.3, 'black', bev=.35)
    dc = union(dc, slab(rounded(rect(34, -14.5, 86, -3.2, 2)), 1.0, 'black', .9, bev=.4), slab(rounded(rect(56, -17, 66, -11, 1.5)), 2.6, 'black', .6, bev=.4))
    out.append(move(dc, 20.9, 0, 43.2, ry=-14)); out.append(rod(20.6, 43.2, 34, 42, 2.1, 'black', 14, .3)); out.append(rod(20.6, 43.2, 78, 86, 2.1, 'black', 14, .3))
    sp = [(20.6 + math.cos(t) * 1.9, 43.2 + math.sin(t) * 1.9, 46 + t * .32) for t in [i * math.pi / 3 for i in range(37)]]
    out.append(wire(sp, .32, 'steel', 4, 2))
    return out

def lower():
    # two outlines crossed: seen from the front and from the side, which gives slopes a flat plate never has
    side = [(-60.5, 34), (-60.5, 21, 7), (-36, 4.2, 12), (-20, 1.5), (13, -.6), (66, -3.4), (66, 34)]
    front = [(-16.2, 34), (-16.2, 29.6, 1.5), (-12.4, 24.6, 3), (-11.9, 2), (-10.6, -8), (10.6, -8), (11.9, 2), (12.4, 24.6, 3), (16.2, 29.6, 1.5), (16.2, 34)]
    a = isect(prism(front, -70, 80, 'black', 'f', seg=3), slab(side, 60, 'black', seg=5)); a = bevel(a, .9, 2, 34)
    wf = [(-15.5, 34), (-15.4, -14, 20), (-17.2, -33, 4), (-17.8, -43), (17.8, -43), (17.2, -33, 4), (15.4, -14, 20), (15.5, 34)]
    ws = [(62.5, -31, 3), (62.5, 34), (143.2, 34), (143.2, 14, 6), (140.2, -12, 20), (142.2, -37.2, 3)]
    w = isect(prism(wf, 40, 170, 'black', 'f', seg=5), slab(ws, 60, 'black', seg=5)); w = bevel(w, 1.1, 3, 30)
    o = union(a, w)
    # sloped shoulders where the magazine well grows out of the receiver
    for s in (-1, 1): o = union(o, hull([(s * 9, 2, 44), (s * 11.6, 3, 47), (s * 11.6, 24, 47), (s * 15.2, 0, 66), (s * 15.2, 27, 66), (s * 9, -2, 66), (s * 9, 27, 44)], 'black', .8))
    # raised name panel, front serrations, magazine well opening with a funnel
    for s in (-1, 1): o = cut(o, slab(rounded([(73, -21), (131.5, -25), (134, 12), (73, 12)], 4, 4), 3, 'black', s * 16.0, bev=.5))
    o = cut(o, *[box(0, y, 142.6 - 2.4 * math.cos((y + 12) / 26 * 1.57) + .5, 22, 2.0, 2.6, 'black') for y in range(-29, 7, 5)])
    o = cut(o, box(0, -4, 103, 24.0, 74, 64.4, 'black', r=3), hull([(s * x, y, f) for s in (-1, 1) for x, y, f in [(12, -28, 71), (12, -28, 135), (15.6, -44, 67), (15.6, -44, 139.5)]], 'black'))
    # rear tower that holds the buffer tube
    t = prism([(-12.4, 14, 5), (12.4, 14, 5), (15.4, 30, 6), (19.4, 50, 12), (17.5, 68, 12), (9, 76.3, 10), (-9, 76.3, 10), (-17.5, 68, 12), (-19.4, 50, 12), (-15.4, 30, 6)], -68, -56.8, 'black', 'f', seg=5, bev=1.6, bseg=3)
    o = union(o, t); o = cut(o, box(0, 76.6, -63, 14, 8, 20, 'black', r=1))
    out = [o]
    # trigger guard
    g = slab([(10.5, 2), (11, -26, 6), (16, -33.6, 7), (40, -35.4, 30), (68, -34.4, 3), (68, -30.2), (40, -31, 30), (20, -29.6, 5), (15.4, -24, 5), (15, 2)], 11.6, 'black', seg=5, bev=1.2); out.append(g)
    # left: bolt catch, selector, pins and fences
    out.append(union(slab([(69, 12, 3.5), (77.5, 12, 3.5), (78.5, 37.5, 2), (71.5, 37.5, 2)], 3.4, 'darkSteel', -14.9, bev=1.0), slab(rounded(rect(64.5, 29.4, 84, 39, 2.6)), 4.0, 'darkSteel', -17.4, bev=1.1), solver_none=None) if False else
               union(slab([(69, 12, 3.5), (77.5, 12, 3.5), (78.5, 37.5, 2), (71.5, 37.5, 2)], 3.4, 'darkSteel', -14.9, bev=1.0), slab(rounded(rect(64.5, 29.4, 84, 39, 2.6)), 4.0, 'darkSteel', -17.4, bev=1.1)))
    out[-1] = cut(out[-1], *[slab(rect(66.5, y, 82, y + 1), 2, 'darkSteel', -20.1) for y in (31.4, 33.7, 36)])
    out.append(pin(-16.6, -14, 21, 73.2, 1.5, 'darkSteel', 12))
    for s in (-1, 1):
        lever = slab([(-5.2, -4.2, 3), (6, -3.0, 2), (19.5, -2.0, 1.6), (20.5, 2.4, 2), (6, 3.2, 2), (-5.2, 4.2, 3)], 3.4, 'darkSteel', 0, bev=.9)
        lever = cut(union(lever, pin(-2.2, 1.9, 0, 0, 5.6, 'darkSteel', 24, .5)), *[slab(rect(f, -4, f + .9, 4), 2, 'darkSteel', 2.0) for f in (11, 13.4, 15.8)])
        if s < 0: lever = mirrored_replace(lever)
        out.append(move(lever, s * 14.0, -4, 16.5, rx=-8 if s < 0 else 4))
        out.append(cut(pin(s * 11, s * 13.3, 27, -47, 3.8, 'darkSteel', 20, .5), pin(s * 12.6, s * 15, 27, -47, 1.5, 'darkSteel', 12, 0)))
        out.append(cut(pin(s * 14, s * 16.7, 24.6, 134.6, 3.8, 'darkSteel', 20, .5), pin(s * 15.9, s * 18, 24.6, 134.6, 1.5, 'darkSteel', 12, 0)))
        for f, y in ((14.5, 12), (37, 13)): out.append(pin(s * 11, s * 12.5, y, f, 2.1, 'darkSteel', 14, .3))
        out.append(pin(s * 4, s * 6.6, -31, 65, 1.5, 'darkSteel', 12, .2))
    # right: magazine release inside a fence
    fence = slab([(54, 3, 3), (69.5, 3, 3), (71, 21, 5), (60, 24, 4), (52, 19, 4)], 3.2, 'black', 13.4, bev=.9); fence = cut(fence, slab(rounded(rect(56.5, 6, 66.8, 18, 3)), 4, 'black', 15)); out.append(fence)
    btn = slab(rounded(rect(57.2, 6.7, 66.1, 17.3, 2.6)), 6, 'darkSteel', 13.4, bev=.8); out.append(cut(btn, *[slab(rect(56, y, 68, y + .9), 2, 'darkSteel', 17) for y in (9, 11.5, 14)]))
    # end plate with a sling socket, castle nut, tube
    ep = prism([(-13, 21, 5), (13, 21, 5), (17.5, 40, 8), (18.6, 56, 10), (13.5, 71.5, 9), (-13.5, 71.5, 9), (-18.6, 56, 10), (-17.5, 40, 8)], -71.6, -68, 'darkSteel', 'f', seg=5, bev=.7)
    for s in (-1, 1):
        ep = union(ep, hull([(s * 15, 34, -71.6), (s * 15, 50, -71.6), (s * 15, 34, -68), (s * 15, 50, -68), (s * 24, 37, -71), (s * 24, 47, -71), (s * 24, 37, -68.4), (s * 24, 47, -68.4)], 'darkSteel', .8)); ep = cut(ep, rod(s * 20.4, 42, -80, -60, 3.1, 'darkSteel', 18))
    out.append(ep)
    nut = lathe([(-82.5, 14), (-82.5, 17.4), (-81.6, 18.4), (-73, 18.4), (-71.8, 17.4), (-71.8, 14)], 'black', y=BY, seg=48)
    out.append(cut(nut, *[move(box(0, 18.4, -81, 5.2, 3.4, 6.4, 'black'), 0, 0, BY, ry=a) for a in range(0, 360, 45)]))
    tube = lathe([(-214, 0), (-214, 13.6), (-213, 14.7), (-73, 14.7), (-73, 0)], 'darkSteel', y=BY, seg=40)
    tube = union(tube, box(0, BY - 15.6, -146, 9, 5.4, 134, 'darkSteel', .8)); out.append(cut(tube, *[rod_y(0, -100 - i * 17, 36, 42, 2.6, 'dark') for i in range(6)]))
    return out

def rod_y(x, f, y0, y1, r, mat, seg=14):
    o = rod(0, 0, y0, y1, r, mat, seg); move(o, rx=90); return move(o, x, f, 0)
def mirrored_replace(o):
    c = mirrored(o); bpy.data.objects.remove(o); return c

def grip():
    """Lofted: narrow neck, palm swell, finger grooves, flared foot."""
    n = 40; rings = []
    # y, back f, front f, half width, squareness
    K = [(9, -38.5, 12.5, 11.8, 4), (4, -39.5, 13.2, 12.4, 3.4), (-4, -36.2, 13.6, 12.9, 3), (-12, -36.6, 11.6, 13.1, 2.7), (-22, -38.8, 7.4, 13.4, 2.6), (-32, -41.4, 3.2, 13.9, 2.5), (-42, -44.0, -.4, 14.2, 2.5), (-52, -46.8, -3.6, 14.3, 2.5),
         (-62, -49.8, -7.0, 14.1, 2.5), (-72, -52.8, -10.2, 13.8, 2.6), (-82, -55.8, -13.0, 13.6, 2.7), (-92, -58.8, -16.0, 13.6, 2.9), (-99, -61.0, -18.6, 13.8, 3.2), (-104, -61.8, -20.6, 13.7, 3.4), (-106.8, -60.6, -22.4, 12.6, 3.4)]
    def at(y):
        for a, b in zip(K, K[1:]):
            if a[0] >= y >= b[0]:
                t = (a[0] - y) / (a[0] - b[0]); return [p + (q - p) * t for p, q in zip(a, b)]
    ys = [9, 4, 0] + [-3 - i * 3.35 for i in range(30)] + [-104.4, -106.0, -106.8]
    for y in ys:
        _, b, f, w, p = at(max(-106.8, min(9, y))); slope = .22 if y < -8 else .22 * max(0, -y) / 8
        groove = 1.05 * math.cos((y + 24) / 19.5 * 2 * math.pi) if -84 < y < -14 else 0
        c, h = (f + b) / 2, (f - b) / 2; ring = []
        for i, (u, v) in enumerate(super_ring(0, 0, w, h, p, n)):
            d = groove * max(0, v / h) ** 2; ring.append((u * (1 - .0 * d), c + v - d, y + (v / h) * h * slope * .55))
        rings.append(ring)
    o = loft(rings, 'poly')
    # texture panels: faces between two heights, raised a little with a clean border
    me = o.data; me.materials.append(material('grip')); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); m = len(ys) - 1
    for lo, hi in ((-6, 6), (n // 2 - 6, n // 2 + 6)):
        pick = [f for f in bm.faces if len(f.verts) == 4 and f.index < m * n and 7 <= f.index // n <= 28 and any(lo <= k < hi for k in (f.index % n, f.index % n - n))]
        bmesh.ops.inset_region(bm, faces=pick, thickness=.5, depth=.4, use_even_offset=True, use_boundary=True)
        for f in pick: f.material_index = 1
    bm.to_mesh(me); bm.free()
    foot = slab(rounded([(-60.5, -105.6), (-22.5, -105.6), (-24, -109.6, 1.2), (-59, -109.6, 1.2)]), 21, 'poly', bev=.8)
    return [o, foot, screw(0, -109.2, -41, 3.6, 'darkSteel', -1, 1.0, 'y', 'slot')]

def stock():
    n = 36; rings = []
    # f, half width, top, bottom, squareness
    for f, w, top, bot, p in [(-111.4, 16.2, 71, 37, 3.4), (-112.6, 17.6, 72.6, 35.2, 3.4), (-118, 18.4, 74, 33, 3.2), (-130, 18.9, 75.8, 29.5, 3), (-150, 19.2, 77.4, 27, 2.9), (-180, 19.6, 78.4, 26.2, 2.8), (-215, 19.8, 78.8, 26.2, 2.8), (-240, 19.6, 78.8, 26.5, 3), (-252, 19.2, 78.6, 27, 3.2)]:
        c, h = (top + bot) / 2, (top - bot) / 2; rings.append([(u, f, v) for u, v in super_ring(0, c, w, h, p, n)])
    o = loft(rings, 'poly')
    frame = slab([(-255, -61, 7), (-228, -63.5, 12), (-207, -37, 32), (-150, 20, 14), (-124, 30, 10), (-124, 44), (-255, 44)], 27, 'poly', seg=6, bev=5, bseg=4)
    frame = cut(frame, slab([(-242, -42, 6), (-229.5, -42, 9), (-166, 17, 7), (-166, 25, 5), (-242, 25, 6)], 60, 'poly', seg=6))
    frame = bevel(frame, 1.6, 3, 50)
    o = union(o, frame, slab([(-256.5, -61.5, 6), (-244, -61.5, 4), (-243, 0, 60), (-246, 78, 4), (-256.5, 79, 5)], 34, 'poly', seg=5, bev=4, bseg=3))
    # cheek line, sling slot, sling sockets, lock lever
    for s in (-1, 1):
        o = cut(o, move(slab(rounded(rect(-240, -1.1, -126, 1.1, 1)), 2.4, 'poly', s * 19.9), 0, 0, 46.5), pin(s * 15, s * 24, 58, -233, 6.0, 'poly', 24, 0), slab(rounded(rect(-226, 63, -140, 71, 3)), 2.2, 'poly', s * 19.7, bev=.5))
    o = cut(o, slab(rounded(rect(-251, -30, -246.6, -8, 1.8)), 60, 'poly'))
    out = [o]
    for s in (-1, 1): out.append(lathe_x(s, [(15.5, 0), (15.5, 3.9), (19.4, 3.9), (20.1, 4.6), (20.1, 5.9), (19.2, 6.4), (15.5, 6.4)], 'darkSteel', 58, -233))
    lever = slab([(-190, 27, 2), (-188, 21.5, 2), (-150, 19.5, 3), (-128, 22, 3), (-125, 27.5, 2)], 13, 'poly', seg=4, bev=1.3); out.append(cut(lever, *[box(0, 19.6, f, 20, 1.6, 1.4, 'poly') for f in range(-168, -140, 4)]))
    pad = slab([(-271, -57, 7), (-268, -63.5, 4), (-256, -63.5, 1), (-256, 80, 1), (-266, 79.5, 7), (-270.5, 60, 40), (-266.5, 10, 80)], 33, 'rubber', seg=6, bev=4, bseg=3)
    out.append(cut(pad, *[box(0, y, -270 + (4 if -10 < y < 40 else 1.5) * .4, 50, 2.0, 5.6, 'rubber') for y in range(-50, 74, 7)]))
    return out

def oct(ap, r=0, cy=BY):
    h = ap * math.tan(math.pi / 8); return [(ap, cy - h, r), (ap, cy + h, r), (h, cy + ap, r), (-h, cy + ap, r), (-ap, cy + h, r), (-ap, cy - h, r), (-h, cy - ap, r), (h, cy - ap, r)]

def handguard():
    o = prism(oct(23.9, 5), 150, 424, 'tan', 'f', seg=3)
    o = cut(o, rod(0, BY, 140, 430, 19.4, 'tan', 40))
    o = cut(o, hull([(s * 40, y, f) for s in (-1, 1) for y, f in [(20, 409), (20, 430), (70, 430), (70, 423)]], 'tan'))   # raked muzzle end
    holes = []
    for i in range(8):
        a = i * 45
        if i == 2: continue
        main = i % 2 == 0; cnt, L, st, h = (6, 32, 184, 7.6) if main else (6, 19, 184 - (20.75 if i in (1, 3) else -20.75), 6.4)
        for j in range(cnt):
            c = st + j * 41.5
            if c + L / 2 > 404: continue
            sl = slab(slot(c - L / 2, c + L / 2, 0, h, 5), 12, 'tan', 23.9); ch = slab(slot(c - L / 2 - 1.1, c + L / 2 + 1.1, 0, h + 2.2, 5), 6, 'tan', 26.0)
            holes += [move(x, 0, 0, BY, ry=-a) for x in (sl, ch)]
    a, b = holes[0::2], holes[1::2]
    o = cut(o, join(b)); o = cut(o, join(a))
    # clamp at the receiver, split and bolted
    c = prism(oct(25.4, 5.5), 148.5, 161, 'tan', 'f', seg=3, bev=1.0); c = cut(c, rod(0, BY, 140, 170, 19.4, 'tan', 40), box(0, 30, 155, 2.2, 14, 20, 'tan'))
    for s in (-1, 1): c = cut(c, pin(s * 23.6, s * 30, 47, 154.8, 3.5, 'tan', 20, 0), pin(s * 23.6, s * 30, 65, 154.8, 3.5, 'tan', 20, 0))
    out = [o, c, rail(150, 424, 'tan')]
    for s in (-1, 1):
        for y in (47, 65): out.append(screw(s * 23.4, y, 154.8, 2.9, 'darkSteel', s, 1.6))
        out.append(slab([(152, 73), (423, 73), (423, 79.8), (152, 79.8)], 2.6, 'tan', s * 5.6))  # rail legs down to the tube
        out.append(lathe_x(s, [(20, 0), (20, 3.6), (24.1, 3.6), (24.7, 4.2), (24.7, 5.6), (24, 6.2), (20, 6.2)], 'darkSteel', BY, 414 - 3))
    return out
def lathe_x(s, prof, mat, y, f, seg=26):
    o = lathe(prof, mat, seg=seg, axis='x')
    if s < 0: o = mirrored_replace(o)
    return move(o, 0, f, y)

def barrel():
    b = lathe([(128, 0), (128, 10.6), (236, 10.6), (240, 9.2), (300, 9.2), (303, 10.0), (388, 10.0), (389, 9.1), (412, 9.1), (413, 8.4), (426, 8.4), (426, 0)], 'darkSteel', y=BY, seg=36)
    b = cut(b, *[move(slab(slot(306, 384, 10.6, 3.6, 6), 3.2, 'darkSteel'), 0, 0, BY, ry=a) for a in range(0, 360, 60)]) if False else b
    out = [b, rod(0, BY + 15, 120, 392, 2.4, 'steel', 12), lathe([(425, 0), (425, 8.9), (456, 8.9), (456, 0)], 'candyBarrel', y=BY, seg=36), lathe([(424, 0), (424, 9.2), (424.6, 9.8), (426.4, 9.8), (427, 9.2), (427, 0)], 'gold', y=BY, seg=30)]
    gb = prism([(-9.5, 45, 5), (9.5, 45, 5), (11, 58, 4), (6.5, 74.5, 4), (-6.5, 74.5, 4), (-11, 58, 4)], 388, 410, 'black', 'f', seg=4, bev=1.0); out.append(gb)
    for f in (393, 404): out.append(screw(0, 45, f, 2.4, 'darkSteel', -1, 1.0, 'y'))
    # muzzle brake: ports cut right through, crowned front
    m = lathe([(455, 0), (455, 10.2), (456, 11.4), (467, 11.4), (468, 10.4), (470.4, 10.4), (471.4, 11.7), (517.2, 11.7), (519.6, 9.6), (519.6, 7.2), (517, 5.6), (486, 5.6), (486, 0)], 'black', y=BY, seg=40)
    m = cut(m, *[move(slab(slot(477, 510, 0, 4.2, 6), 14, 'black', 10), 0, 0, BY, ry=a) for a in (0, 60, 120, 180, 240, 300)])
    m = cut(m, *[box(s * 11.6, BY, 461.5, 2.6, 30, 7, 'black') for s in (-1, 1)]); out.append(m)
    return out

def light():
    """Weapon light, its clamp and the cable to a pressure pad on the rail."""
    x, y = 40.5, BY; out = []
    prof = [(326, 0), (326, 8.4), (327.2, 9.8), (333, 9.8), (334, 9.1), (342, 9.1)]
    for i in range(7): f = 344 + i * 4; prof += [(f, 9.1), (f + .5, 9.9), (f + 2.2, 9.9), (f + 2.7, 9.1)]
    prof += [(376, 9.1), (398, 9.1), (403, 12.3), (404, 13.0), (418.5, 13.0), (420, 12.2), (420, 10.6), (417.4, 10.2), (417.4, 0)]
    l = lathe(prof, 'black', x, y, 36); l = cut(l, *[move(box(0, 13.2, 420, 5, 3.4, 3.2, 'black'), x, 0, y, ry=a) for a in range(0, 360, 60)]); out.append(l)
    out.append(lathe([(417.2, 0), (417.2, 10.0), (417.9, 9.8), (418.2, 7), (418.4, 0)], 'white', x, y, 32))
    out.append(union(box(29.6, y, 380, 12, 16, 30, 'black', 1.4), prism(rounded([(p[0] + x, p[1] + y) for p in ngon(8, 11.6, 0, 0, .39)], 3, 2), 366, 372.5, 'black', 'f', bev=.7), prism(rounded([(p[0] + x, p[1] + y) for p in ngon(8, 11.6, 0, 0, .39)], 3, 2), 387.5, 394, 'black', 'f', bev=.7)))
    for f in (369, 391): out.append(screw(x, y + 10.4, f, 2.6, 'darkSteel', 1, 1.6, 'y'))
    out.append(rod(x, y, 318, 327, 6.2, 'rubber', 22, 1.4))
    # cable: out of the tail cap, up over the edge of the handguard, into the pad
    out.append(wire([(40.5, 56, 319), (39.5, 57, 306), (33, 64, 294), (24, 74, 282), (15.5, 82, 266), (12.2, 87, 250), (9, 89.6, 240)], 1.55, 'rubber', 8, 7))
    pad = box(0, 90.6, 212, 17.5, 5.4, 58, 'rubber', 1.6, 3); pad = cut(pad, *[box(0, 93.6, f, 11, 1.4, 2.2, 'rubber') for f in range(194, 228, 5)]); out.append(pad)
    for f in (188, 235): out.append(prism([(-11.4, 82.5, 1.5), (11.4, 82.5, 1.5), (11.4, 90, 3), (8.6, 94.2, 2.5), (-8.6, 94.2, 2.5), (-11.4, 90, 3)], f - 1.7, f + 1.7, 'rubber', 'f', seg=3, bev=.5))
    out.append(prism([(9.6, 78, 1), (12.6, 78, 1), (12.9, 86, 1), (9.6, 86, 1)], 255.5, 258.5, 'poly', 'f', bev=.3))
    return out

def fairy():
    """A string of fairy lights wound round the handguard. It crosses the top inside slots of the rail and leaves the place for the left hand free."""
    lay = lambda a, r=1.0: 23.9 / math.cos(math.radians((a + 22.5) % 45 - 22.5)) + r         # distance from the bore to the flat sides
    at = lambda a, f, r=1.0: (math.sin(math.radians(a)) * lay(a, r), BY + math.cos(math.radians(a)) * lay(a, r), f)
    out = []; col = ['glowRed', 'bead', 'glowGreen', 'glowBlue']; k = 0
    def strand(tops, tail):
        P = []
        for i, f in enumerate(tops):
            P += [(-11.6, 83.6, f), (-6, 84.4, f), (6, 84.4, f), (11.6, 83.6, f)]
            n = tops[i + 1] if i + 1 < len(tops) else f + tail
            P += [at(a, f + (n - f) * (a - 34) / 292) for a in range(34, 327 if i + 1 < len(tops) else 200, 12)]
        return P
    for tops, tail, where in (((172, 202, 232), 14, ((62, 98, 262, 288, 318), (62, 98, 262, 288, 318), (62, 98))), ((352, 372, 402), 8, ((262, 292), (262, 292), (70,)))):
        out.append(wire(strand(tops, tail), .72, 'cable', 6, 2))
        for i, W in enumerate(where):
            f0 = tops[i]; f1 = tops[i + 1] if i + 1 < len(tops) else f0 + tail
            for a in W:
                f = f0 + (f1 - f0) * (a - 34) / 292; x, y, _ = at(a, f, .7)
                b = [lathe([(-.6, 0), (-.6, 1.5), (2.4, 1.7), (2.4, 0)], 'cable', seg=10), lathe([(2.3, 0), (2.3, 1.5), (3.6, 2.15), (5.2, 2.0), (7.0, .9), (7.6, 0)], col[k % 4], seg=12)]; k += 1
                b = join(b); move(b, rx=90 - 28); move(b, ry=a); out.append(move(b, x, f, y))        # each bulb leans a little forward
    return out

def sight():
    """Window sight. The opening is exactly where it was, so aiming does not move."""
    y, f = 121.5, 74; W = 'black'
    base = slab([(22, 86.8), (106, 86.8), (106, 97, 4), (97, 103.6, 5), (28, 103.6, 5), (22, 98, 5)], 35, W, seg=4, bev=1.5, bseg=3)
    hood = prism(rounded(rect(-23.6, 95, 23.6, 142.4, 7.5), 6), f - 21.5, f + 22.5, W, 'f', bev=1.5, bseg=3)
    hood = union(hood, base, prism([(-25, 90, 3), (25, 90, 3), (25.4, 101, 4), (22.5, 112, 6), (-22.5, 112, 6), (-25.4, 101, 4)], f - 19, f + 21, W, 'f', seg=4, bev=1.4))
    # protective wings, a scooped brow and lightening pockets
    for s in (-1, 1): hood = union(hood, slab([(56, 104, 3), (92, 104, 3), (90, 132, 7), (62, 136, 9)], 3.4, W, s * 24.4, seg=5, bev=1.2))
    hood = cut(hood, prism(rounded(rect(-18.7, 106.1, 18.7, 136.9, 4.4), 6), 30, 120, W, 'f'), prism(rounded(rect(-20.4, 104.6, 20.4, 138.6, 5.6), 6), f - 30, f - 18.6, W, 'f'), prism(rounded(rect(-20.4, 104.6, 20.4, 138.6, 5.6), 6), f + 19.8, f + 40, W, 'f'))
    for s in (-1, 1): hood = cut(hood, slab([(62, 109, 2.5), (86, 109, 2.5), (84.5, 127, 5), (66.5, 129.5, 6)], 1.6, W, s * 26.0, seg=4), slab(rounded(rect(28, 90, 44, 98, 2.5)), 2, W, s * 18))
    hood = bevel(hood, .45, 2, 55)
    out = [hood]
    # inner frame that carries the glass
    fr = prism(rounded(rect(-19.0, 105.8, 19.0, 137.2, 4.6), 6), f - 1.6, f + 1.6, 'dark', 'f'); fr = cut(fr, prism(rounded(rect(-17.9, 107.0, 17.9, 136.0, 3.8), 6), f - 5, f + 5, 'dark', 'f')); out.append(fr)
    # battery cap on the left with knurling and a coin slot
    kn = [(math.cos(t) * r, math.sin(t) * r) for i in range(28) for t, r in ((i / 28 * 2 * math.pi, 9.3), ((i + .5) / 28 * 2 * math.pi, 8.7))]
    cap = prism(kn, 0, 7, 'graphite', 'f', bev=.0); cap = union(cap, lathe([(6.5, 0), (6.5, 8.6), (7.6, 8.6), (8.6, 7.6), (8.6, 0)], 'graphite', seg=30)); cap = cut(cap, box(0, 0, 8.8, 13, 1.8, 2.6, 'graphite')); out.append(move(move(cap, rz=90), -22.5, 58, 98.4))
    out.append(wire([(-27, 90, 52), (-24.8, 88.4, 45), (-19, 88, 41)], .55, 'steel', 6, 6))
    # two rear buttons in a raised frame, screws, clamp with cross bolts
    fr2 = box(0, 95, 21.6, 25, 9.6, 2.6, W, .7, 2, r=2.5); out.append(fr2)
    for s in (-1, 1): out.append(rod(s * 6.4, 95, 18.7, 22, 3.7, 'rubber', 20, .8))
    for s in (-1, 1): out.append(screw(s * 13.6, 99.8, 21.8, 1.5, 'darkSteel', -1, .7, 'f'))
    clamp = slab([(32, 80.6, 2), (98, 80.6, 2), (98, 88, 2), (92, 91, 2), (38, 91, 2), (32, 88, 2)], 6.4, W, 13.8, bev=.9); clamp = cut(clamp, slab(rect(28, 82.4, 102, 85.2), 4.5, W, 10.8)); out.append(clamp)
    out.append(slab([(32, 80.6, 2), (98, 80.6, 2), (98, 88, 2), (32, 88, 2)], 4.6, W, -13, bev=.8))
    for ff in (46, 84):
        nut = move(prism(rounded(ngon(6, 5.0), 2, .5), 0, 4.0, 'darkSteel', 'f', bev=.6), rz=-90); out.append(move(nut, 16.8, ff, 85.6)); out.append(pin(20, 22.2, 85.6, ff, 2.2, 'darkSteel', 14, .4))
    for s in (-1, 1): out.append(screw(s * 14.5, 142.2, f + 12, 1.7, 'darkSteel', 1, .7, 'y')); out.append(screw(s * 14.5, 142.2, f - 11, 1.7, 'darkSteel', 1, .7, 'y'))
    return out

def irons():
    """Folded back-up sights."""
    out = []
    b = box(0, 90.0, -35, 22, 7.4, 25, 'black', 1.1, r=2); b = cut(b, box(0, 93.4, -31, 13.4, 4.6, 26, 'black')); out.append(b)
    leaf = prism(rounded(rect(-6, -46.5, 6, -20, 4.5), 6), 91.6, 94.6, 'black', 'y', bev=.6); leaf = cut(leaf, rod_y(0, -27.4, 88, 98, 2.5, 'black'), rod_y(0, -27.4, 93.6, 98, 3.9, 'black')); out.append(leaf)
    out.append(pin(-10.8, 10.8, 92.0, -44.5, 1.5, 'darkSteel', 12)); kn = [(math.cos(t) * r, math.sin(t) * r) for i in range(20) for t, r in ((i / 20 * 6.2832, 4.6), ((i + .5) / 20 * 6.2832, 4.1))]
    out.append(move(prism(kn, 10.8, 14.6, 'black', 'x', bev=0), 0, -35, 90.6)); out.append(screw(14.6, 90.6, -35, 2.4, 'darkSteel', 1, .6, 'x', 'slot'))
    b = box(0, 90.0, 397, 22, 7.4, 27, 'black', 1.1, r=2); b = cut(b, box(0, 93.4, 393, 12, 4.6, 30, 'black')); out.append(b)
    leaf = slab([(380, 91.4, 1), (409, 91.4, 1), (409, 95.4, 1.5), (380, 94.6, 1.5)], 9.6, 'black', bev=.7); out.append(leaf)
    for s in (-1, 1): out.append(slab([(382, 94, 1), (396, 94, 1), (394, 97.4, 1.4), (384, 97.4, 1.4)], 1.6, 'black', s * 4.0, bev=.4))
    out.append(pin(-10.8, 10.8, 92.0, 407, 1.5, 'darkSteel', 12))
    for f in (-35, 397): out.append(screw(-11, 89.2, f, 2.6, 'darkSteel', -1, 1.0))
    return out

def body(): return upper() + lower() + grip() + stock() + handguard() + barrel() + light() + fairy() + sight() + irons()

def trigger():
    t = slab([(31, 6), (31.6, -7), (29.2, -17, 9), (31.4, -26.4, 1.5), (34.6, -27, 1.6), (33.8, -17, 10), (37.4, -6, 4), (39.5, 6)], 7.4, 'darkSteel', seg=6, bev=1.5, bseg=3)
    return [cut(t, *[slab(rect(27, y, 30.6 + (abs(y + 15) * .08), y + .7), 5, 'darkSteel') for y in (-21, -18.5, -16, -13.5, -11)])]

def handle():
    y = 74.5; pts = [(-12, -57.5, 2), (12, -57.5, 2), (15, -62, 4), (24.5, -66, 3), (26, -73, 3), (20, -76.4, 4), (-20, -76.4, 4), (-26, -73, 3), (-24.5, -66, 3), (-15, -62, 4)]
    h = prism(pts, y - 3.9, y + 3.9, 'black', 'y', seg=4, bev=1.3, bseg=3)
    h = union(h, prism([(-9, -75.6, 2), (9, -75.6, 2), (7.6, -58, 2), (-7.6, -58, 2)], y + 3, y + 5.6, 'black', 'y', bev=.9))
    h = cut(h, *[move(box(s * (18.2 + i * 2.1), y, -76.6 + i * .7, 1.0, 12, 3, 'black'), 0) for s in (-1, 1) for i in range(4)])
    arm = box(0, y, -42, 12.4, 6.2, 44, 'black', .8); out = [h, arm]
    for s in (-1, 1):
        l = prism([(13, -60.4, 1.5), (19, -62.6, 1.5), (27.6, -65.2, 2), (27.8, -69, 2), (14, -66, 1.5)], y - 2.4, y + 2.4, 'darkSteel', 'y', bev=.7)
        if s < 0: l = mirrored_replace(l)
        out += [l, rod_y(s * 16.4, -64, y - 4.3, y + 4.3, 1.4, 'steel', 12)]
    return out

def bolt():
    b = lathe([(24, 0), (24, 14.2), (25, 14.9), (82.4, 14.9), (83.4, 14.2), (83.4, 11.4), (93.6, 11.4), (94.6, 10.6), (94.6, 0)], 'steel', y=BY, seg=40)
    b = cut(b, *[move(box(14.8, 0, 50 + i * 4.4, 2.0, 9, 1.9, 'steel'), 0, 0, BY, ry=-4) for i in range(5)], slab(slot(67, 79, 60, 5, 6), 3, 'steel', 14.8))
    out = [b, box(13.4, 60.4, 73.5, 1.6, 3.2, 11, 'darkSteel', .3)]
    return out

def mag(x=0):
    """x: how many mm longer than the standard one (prop_parts.py makes the bigger magazine with it)."""
    edge = lambda s, o: (102.5 + 19 * (s / 190) ** 2 + 4 * s / 190 + o, 4 - s)
    strip = lambda o0, o1, s0, s1, n=14: [edge(s0 + (s1 - s0) * i / n, o0) for i in range(n + 1)] + [edge(s1 - (s1 - s0) * i / n, o1) for i in range(n + 1)]
    T = 'tanPoly'; m = slab(strip(-30.4, 30.4, 0, 172 + x), 23.0, T, bev=2.4, bseg=3)
    # spine and front ribs, waffle ribs, reinforcement at the bottom
    parts = [slab(strip(-30.6, -20.5, 47, 170 + x), 25.4, T, bev=1.5), slab(strip(21.5, 30.6, 47, 170 + x), 25.4, T, bev=1.5), slab(strip(-30.6, 30.6, 44, 50, 3), 25.4, T, bev=1.4)]
    for i in range(6 + int(x / 17.6)): parts.append(slab(strip(-21, 5.0, 60 + i * 17.6, 66.4 + i * 17.6, 3), 25.0, T, bev=1.2))
    parts.append(slab(strip(4.6, 9.2, 48, 170 + x), 25.2, T, bev=1.1))
    m = union(m, *parts)
    # open top with feed lips, windows that show the cartridges
    m = cut(m, box(0, 0, 102.5, 18.4, 12, 55, T, r=2))
    for s in (-1, 1): m = cut(m, slab(strip(11.6, 18.4, 58, 160 + x), 14, T, s * 11.6, bev=0))
    out = [m]
    for i in range(11 + int(x / 9.3)):
        for s in (-1, 1): f, y = edge(62.5 + i * 9.3 + (0 if s < 0 else 1.2), 15); out.append(move(lathe([(-6, 0), (-6, 4.5), (6, 4.5), (6, 0)], 'brass', seg=16, a0=(20 if s > 0 else 200), a1=(160 if s > 0 else 340)), 5.0 * s, f, y))
    out.append(slab(strip(10.5, 19.5, 57, 161 + x), 11.4, 'dark'))
    out.append(box(0, 1.2, 102.5, 17.6, 4, 54, 'poly', .8))
    def shell(x, y):
        c = lathe([(-24, 0), (-24, 4.1), (-23.4, 4.8), (-21.6, 4.8), (-21.2, 4.1), (-20.4, 4.1), (-19.8, 4.8), (8, 4.6), (11.5, 3.3), (15.5, 3.2), (15.5, 0)], 'brass', x, y, 24)
        t = lathe([(15, 0), (15, 2.85), (21, 2.75), (26, 2.1), (30, 1.1), (31.4, .5), (31.6, 0)], 'copper', x, y, 20); return [c, t]
    for o in shell(-3.6, 9.4) + shell(4.0, 5.2): out.append(move(o, 0, 101, 0))
    R = 'cranberry'; p = box(0, 0, 0, 27.6, 12.6, 68, R, 2.4, 3, r=3); p = union(p, box(0, -3.4, -33.5, 21, 5.4, 5, R, 1.4)); p = cut(p, *[box(s * 14, -.5, 0, 1.6, 3.4, 48, R) for s in (-1, 1)]); p = cut(p, *[box(0, -6.6, -20 + i * 8, 18, 1.4, 3.4, R) for i in range(6)])
    df = edge(177.5 + x, 0)[0] - edge(177.5, 0)[0]
    out += [move(q, 0, 123.5 + df, -173.5 - x, rx=-10.3) for q in (p, rod_y(0, 6, -7.0, -5, 3.2, 'poly', 18))]
    return out

MOVES = {'handle': slide(-56), 'bolt': slide(-56), 'mag': slide(0, -60)}
PARTS = {'body': body, 'trigger': trigger, 'handle': handle, 'bolt': bolt, 'mag': mag}

def lite():
    """The gun other soldiers carry: same outline, flat shapes, under 2500 triangles."""
    o = []
    up = [(16.4, 34), (19.4, 52), (18, 66), (10.6, 80), (-10.6, 80), (-18, 66), (-19.4, 52), (-16.4, 34)]
    o += [prism(up, -57, 147, 'black', 'f'), prism([(-8, 80), (8, 80), (10.4, 85), (9, 87.8), (-9, 87.8), (-10.4, 85)], -54, 147, 'black', 'f')]
    o += [slab([(-60, 34), (-60, 20), (-34, 3), (66, -3), (66, 34)], 24, 'black'), slab([(62.5, -34), (62.5, 34), (143, 34), (140, -12), (142, -39)], 32, 'black')]
    o += [hull([(s * 11.8, 2, 46) for s in (-1, 1)] + [(s * 15.6, y, 64) for s in (-1, 1) for y in (0, 27)] + [(s * 11.8, 26, 46) for s in (-1, 1)], 'black'), slab([(13, 0), (16, -33), (66, -35), (66, -31), (19, -29), (16, 0)], 11, 'black')]
    o += [slab([(31, 6), (30, -18), (33, -26), (37, -6), (39, 6)], 6, 'darkSteel'), prism([(-12, 14), (12, 14), (19, 50), (12, 75), (-12, 75), (-19, 50)], -72, -56, 'black', 'f')]
    o += [prism([(-15, -58), (15, -58), (26, -67), (22, -76), (-22, -76), (-26, -67)], 71, 79, 'black', 'y'), lathe([(-214, 0), (-214, 14.7), (-72, 14.7), (-72, 0)], 'darkSteel', 0, BY, 12), lathe([(-83, 0), (-83, 18.4), (-72, 18.4), (-72, 0)], 'black', 0, BY, 12)]
    n = 12; R = []
    for y, b, f, w in [(8, -38, 13, 12), (-12, -36.6, 11.6, 13), (-52, -47, -3.6, 14.2), (-99, -61, -18.6, 13.8), (-108, -60, -23, 12)]: R.append([(u, (f + b) / 2 + v, y + v * .1) for u, v in super_ring(0, 0, w, (f - b) / 2, 2.8, n)])
    o.append(loft(R, 'poly')); R = []
    for f, w, t, b in [(-111.4, 16.5, 72, 36), (-130, 18.9, 75.8, 29.5), (-180, 19.6, 78.4, 26.2), (-255, 19, 78.6, 27)]: R.append([(u, f, v) for u, v in super_ring(0, (t + b) / 2, w, (t - b) / 2, 3, 12)])
    o.append(loft(R, 'poly'))
    o.append(cut(slab([(-255, -61), (-228, -63), (-150, 20), (-124, 30), (-124, 40), (-255, 40)], 26, 'poly'), slab([(-242, -42), (-229, -42), (-166, 17), (-166, 25), (-242, 25)], 60, 'poly')))
    o.append(slab([(-270, -56), (-266, -63), (-250, -62), (-248, 78), (-264, 79), (-270, 60)], 33, 'rubber'))
    hg = prism(oct(23.9), 150, 418, 'tan', 'f'); hg = cut(hg, *[slab(slot(168 + j * 41.5, 200 + j * 41.5, BY, 7.6, 2), 10, 'tan', s * 23) for s in (-1, 1) for j in range(5)], *[move(slab(slot(168 + j * 41.5, 200 + j * 41.5, 0, 7.6, 2), 10, 'tan', 23), 0, 0, BY, ry=a) for a in (45, 135) for j in range(5)]); o.append(hg)
    o += [prism(oct(25.4), 148.5, 161, 'tan', 'f'), prism([(-8, 78), (8, 78), (10.4, 85), (9, 87.8), (-9, 87.8), (-10.4, 85)], 150, 424, 'tan', 'f')]
    o += [lathe([(410, 0), (410, 8.6), (426, 8.6), (426, 0)], 'darkSteel', 0, BY, 10), striped(ngon(10, 8.9, 0, BY)[::-1], 425, 457, 44, 2, cy=BY), lathe([(455, 0), (455, 11.4), (517, 11.7), (519.6, 9.4), (519.6, 6), (500, 5.5), (500, 0)], 'black', 0, BY, 12)]
    o += [lathe([(320, 0), (320, 6), (327, 9.6), (398, 9.6), (404, 13), (420, 13), (420, 10), (416, 0)], 'black', 40.5, BY, 12), box(29.6, BY, 380, 12, 16, 28, 'black'), box(0, 90.6, 212, 18, 5.4, 58, 'rubber')]
    h = prism(rect(-23.6, 95, 23.6, 142.4, 7), 52, 97, 'black', 'f', seg=2); h = cut(h, prism(rect(-18.7, 106.1, 18.7, 136.9), 30, 120, 'black', 'f')); o += [h, slab([(22, 84), (106, 84), (106, 98), (97, 104), (28, 104), (22, 98)], 35, 'black'), box(-27, 98.4, 58, 9, 17, 17, 'graphite')]
    o += [box(0, 90.5, -35, 22, 8.4, 25, 'black'), box(0, 91, 397, 22, 8.4, 27, 'black'), slab(rect(29, 46.6, 91, 66.6), 1, 'steel', 19.2), slab(rect(30, 27, 90, 43), 1.4, 'black', 22), hull([(17, 45, 4), (17, 68, 9), (17, 46, 29), (17, 68, 29), (24.5, 50, 20), (24.5, 64, 20)], 'black')]
    e = lambda s, q: (102.5 + 19 * (s / 190) ** 2 + 4 * s / 190 + q, 4 - s); st = lambda a, b, s0, s1, n=5: [e(s0 + (s1 - s0) * i / n, a) for i in range(n + 1)] + [e(s1 - (s1 - s0) * i / n, b) for i in range(n + 1)]
    o += [slab(st(-30.4, 30.4, 30, 172), 23, 'tanPoly'), slab(st(-30.6, -20.5, 47, 170, 4), 25.4, 'tanPoly'), slab(st(21.5, 30.6, 47, 170, 4), 25.4, 'tanPoly'), move(box(0, 0, 0, 27.6, 12.6, 68, 'cranberry'), 0, 123.5, -173.5, rx=-10.3)]
    for i, f in enumerate((180, 196, 212, 228, 356, 372, 388)): o += [box(s * 24.4, BY + (6 if i % 2 else -4), f, 4.4, 4.4, 5, ('glowRed', 'bead', 'glowGreen', 'bead', 'glowBlue')[(i + (s > 0)) % 5]) for s in (-1, 1)]
    return [x for x in o if x]

def texture_share(c, n, mat):
    """How sharp each spot needs to be: most for what sits in front of the player's eye."""
    x, f, y = c; w = 1.0
    if mat == 'dark': return .3
    r = math.hypot(x, y - BY)
    if 149 < f < 424 and r < 21.5 and (x * n.x + (y - BY) * n.z) < 0: return .22   # inside of the handguard
    if 120 < f < 420 and r < 17: return .3                                          # barrel under the handguard
    if f < -112: w = .55
    elif y > 84 and f < 110: w = 2.6 if n.y < -.5 and f < 60 else 1.7   # what you look at when aiming
    elif f < -50 and y > 20: w = 1.35
    elif y > 0 and f < 147: w = 1.3
    elif y < -35 and f < 0: w = .85
    elif f > 425: w = .75
    if n.z < -.6: w *= .6
    if 30 < f < 100 and r < 15.6 and mat == 'black': w *= .4                        # bolt tunnel
    return w

if __name__ == '__main__':
    run('ar', PARTS, lite, texture_share, (upper, lower, grip, stock, handguard, barrel, light, fairy, sight, irons, trigger, handle, bolt, mag, lite), MOVES, sharp=38, uv=66)
