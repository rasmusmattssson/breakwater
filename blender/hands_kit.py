# Everything on the arm besides the glove: wrist strap with buckle and bell, fur cuff, and the sleeve dressed up from the simulated cloth.
# Used by hands_build.py. Hand space as in hands_shape.py; angle a round the wrist: 0 = back of the hand, - = thumb side.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hands import *
from hands_sleeve import axis, SK_, RX, RY, NU, NV, Z0, S1, ELBOW, UP

C0 = np.array([0, -.002])
def reach(a, z, f=None):
    """How far the glove reaches from the wrist's centre in direction a."""
    a, z = np.broadcast_arrays(np.asarray(a, float), np.asarray(z, float)); sh = a.shape; a, z = a.ravel(), z.ravel(); lo, hi = np.full(len(a), .006), np.full(len(a), .060); f = f or H.hand
    for _ in range(18):
        m = (lo + hi) / 2; d = f(np.stack([np.sin(a) * m, C0[1] + np.cos(a) * m, z], 1)); lo = np.where(d < 0, m, lo); hi = np.where(d < 0, hi, m)
    return ((lo + hi) / 2).reshape(sh)
_A = np.linspace(-np.pi, np.pi, 181)[:-1]
def _ring(z): r = reach(_A, np.full(180, z)); k = np.exp(-(np.arange(-12, 13) / 6.) ** 2); k /= k.sum(); return np.convolve(np.r_[r[-12:], r, r[:12]], k, 'valid')
SZ = (-.0045, .0135)                                                  # the strap runs from here to here
_R0, _R1 = _ring(SZ[0]), _ring(SZ[1])
def strap_r(a, z): t = (z - SZ[0]) / (SZ[1] - SZ[0]); a = (np.asarray(a) + np.pi) % (2 * np.pi) - np.pi; g = np.r_[_A, np.pi]; return np.interp(a, g, np.r_[_R0, _R0[0]]) * (1 - t) + np.interp(a, g, np.r_[_R1, _R1[0]]) * t
def on_strap(a, z, up): r = strap_r(a, z) + up; return np.stack([np.sin(a) * r, C0[1] + np.cos(a) * r, z], -1)

def ribbon(a0, a1, n, zc, hw, lo, hi, mat, fine, closed=False, tip=0.0):
    """A strap round the wrist from angle a0 to a1, zc +- hw wide, between lo and hi above the glove. tip: length (radians) of the rounded end."""
    A = np.linspace(a0, a1, n + (0 if closed else 1), endpoint=not closed); h = hi - lo; r = min(h * .48, .0009)
    if fine:
        q = np.linspace(0, math.pi / 2, 5); c = [(-1 + 0, lo, 0)]; pr = [(-hw, lo)] + [(-hw + r - r * math.cos(t), hi - r + r * math.sin(t)) for t in q] + [(x, hi) for x in np.linspace(-hw + r, hw - r, 30)[1:-1]] + [(hw - r + r * math.sin(t), hi - r + r * math.cos(t)) for t in q] + [(hw, lo)]
    else: pr = [(-hw, lo), (-hw + r * .15, hi - r * .35), (0, hi), (hw - r * .15, hi - r * .35), (hw, lo)]
    V = []
    for a in A:
        k = 1.0
        if tip and a > a1 - tip: u = (a - a1 + tip) / tip; k = max(.05, math.sqrt(max(0, 1 - (u * .985) ** 2.4)))
        z = zc + np.array([p[0] for p in pr]) * k; V.append(on_strap(np.full(len(z), a), z, np.array([p[1] for p in pr])))
    m = len(pr); V = np.concatenate(V); F = [[i * m + j, i * m + j + 1, ((i + 1) % len(A)) * m + j + 1, ((i + 1) % len(A)) * m + j] for i in range(len(A) if closed else len(A) - 1) for j in range(m - 1)]
    if not closed:
        c = len(V); V = np.concatenate([V, V[-m:].mean(0)[None]]); last = (len(A) - 1) * m; F += [[last + j, last + j + 1, c, c] for j in range(m - 1)]
    F = np.array(F); tri = F[:, 2] == F[:, 3]; o = quads(mat, V, F[~tri], F[tri][:, :3], mat); return outwards(o)
def quads(name, V, Q, T, mat):
    bm = bmesh.new(); vs = [bm.verts.new(g2b(p)) for p in V]
    for f in list(Q) + list(T): bm.faces.new([vs[i] for i in f]).smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(material(mat)); return o
def outwards(o):
    """Faces look away from the wrist's axis."""
    s = 0
    for p in o.data.polygons: c = b2g(p.center); n = b2g(p.normal); s += (n[0] * c[0] + n[1] * (c[1] - C0[1])) * p.area
    if s < 0: o.data.flip_normals()
    return o
def frame_at(a, z, up):
    """Matrix (Blender space): X along the wrist's circumference, Y away from the skin, Z towards the elbow, at a place on the strap."""
    p = on_strap(np.array([a]), np.array([z]), np.array([up]))[0]; e = .02; q0, q1 = on_strap(np.array([a - e, a + e]), np.array([z, z]), np.array([up, up])); x = (q1 - q0) / np.linalg.norm(q1 - q0); zz = np.array([0, 0, 1.]); y = np.cross(zz, x)
    B = [Vector(g2b(v)) for v in (x, y, zz)]; M = Matrix(B).transposed().to_4x4(); M.translation = Vector(g2b(p)); return M
def tube_path(P, r, n, mat, closed=True, flat=1.0):
    """Round bar along points given in local metres (x, y, z)."""
    P = [Vector(p) for p in P]; k = len(P); bm = bmesh.new(); R = []
    for i, p in enumerate(P):
        t = (P[(i + 1) % k] - P[i - 1]) if closed else (P[min(k - 1, i + 1)] - P[max(0, i - 1)]); t.normalize(); u = Vector((0, 1, 0)); u = (u - t * u.dot(t)).normalized(); w = t.cross(u); R.append([bm.verts.new(p + (u * math.cos(q) * flat + w * math.sin(q)) * r) for q in (2 * math.pi * (j + .5) / n for j in range(n))])
    for i in range(k if closed else k - 1):
        for j in range(n): bm.faces.new((R[i][j], R[i][(j + 1) % n], R[(i + 1) % k][(j + 1) % n], R[(i + 1) % k][j]))
    if not closed: bm.faces.new(R[0]); bm.faces.new(R[-1])
    o = new_obj(bm, mat)
    for p in o.data.polygons: p.use_smooth = True
    return o
def round_rect(w, h, r, n):
    return [(sx * (w - r) + r * math.cos(q), 0, sy * (h - r) + r * math.sin(q)) for sx, sy, q0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for q in (math.radians(q0 + 90 * i / n) for i in range(n + 1))]
def put(o, M): o.data.transform(M); return o

ZC, HW = .0045, .0088
BUCKLE_A, BELL_A = -.50, -1.28
def strap(fine):
    """Webbing band, its free end laid back over it, brass buckle, brass bell."""
    n = 220 if fine else 30; band = ribbon(-np.pi, np.pi, n, ZC, HW, -.0004, .0019, 'strap', fine, closed=True); end = ribbon(BUCKLE_A + .02, 1.22, 110 if fine else 14, ZC, HW * .93, .0017, .0036, 'strap', fine, tip=.30); out = [band, end]
    M = frame_at(BUCKLE_A, ZC, .0040); k, s = (8, 14) if fine else (2, 5); out.append(put(tube_path(round_rect(.0066, .0116, .0028, k), .00135, s, 'brass', flat=.8), M))
    out.append(put(tube_path([(.0010, .0002, z) for z in np.linspace(-.0114, .0114, 9 if fine else 2)], .0011, s, 'brass', closed=False), M)); out.append(put(tube_path([(.0010 - .0068 * t, .0010 + .0010 * math.sin(t * 3), 0) for t in np.linspace(0, 1, 9 if fine else 3)], .0008, s, 'brass', closed=False), M))
    out += bell(fine); return out
def bell(fine):
    R = .0060; M = frame_at(BELL_A, ZC, .0019 + R + .0021) @ Matrix.Rotation(math.pi, 4, 'X'); n, m = (56, 40) if fine else (12, 8); prof = []
    for i in range(m + 1):
        t = math.pi * i / m; r = R * math.sin(t); y = R * math.cos(t)
        if fine: r += .00055 * math.exp(-(y / .00055) ** 2)                     # the rim where both halves meet
        prof.append((y, max(r, 0)))
    b = lathe(prof, 'brass', seg=n)                                              # turned round local Y = away from the skin
    if fine:
        cuts = [box(0, 0, -R, R * .20, R * 1.75, R * 1.0, 'brass'), box(0, 0, -R, R * 1.75, R * .20, R * 1.0, 'brass')]; pass
        for c in cuts: b = cut(b, c)
        for q in (45, 135, 225, 315): b = cut(b, move(rod(0, 0, -R * 1.4, 0, R * .17, 'brass', seg=16), rx=0, x=0) if False else hole(R, q))
    for p in b.data.polygons: p.use_smooth = True
    loop = tube_path([(math.cos(q) * .0021, R + .0011 + math.sin(q) * .0021, 0) for q in np.linspace(0, 2 * math.pi, 25 if fine else 7)[:-1]], .00065, 10 if fine else 4, 'brass'); return [put(b, M), put(loop, M)]
def hole(R, q):
    d = Vector((math.cos(math.radians(q)) * .62, -.62, math.sin(math.radians(q)) * .62)).normalized(); bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=16, radius1=R * .15, radius2=R * .15, depth=R * .9, matrix=Matrix.Translation(d * R) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); return new_obj(bm, 'brass')

# ---------- fur cuff: the game grows the hairs on this ring ----------
FZ0, FZ1, FUR = .0265, .0600, .0044
def cuff(n=22, m=5, onto=None):
    """Half a doughnut from the glove's knitted end over the start of the sleeve. onto: the sleeve; the back rim is sunk into its real folds, so no gap shows."""
    A = np.linspace(-np.pi, np.pi, n + 1)[:-1]; V = []; tr = onto and BVHTree.FromPolygons(points(onto).tolist(), [list(q.vertices) for q in onto.data.polygons])  # in the game's axes, like the ring
    def cloth_at(a, z):
        d = Vector((math.sin(a), math.cos(a), 0)); h = tr.ray_cast(Vector((0, C0[1], z)) + d * .12, -d); assert h[0], 'the fur ring found no sleeve'; return .12 - h[3]
    for a in A:
        r0 = reach(a, FZ0 + .004) - .0010; r1 = 1 / math.hypot(math.sin(a) / np.interp(FZ1, SK_, RX), math.cos(a) / np.interp(FZ1, SK_, RY)) - .0005 + .002 * math.cos(a)
        for t in np.linspace(0, math.pi, m + 1): z = (FZ0 + FZ1) / 2 - math.cos(t) * (FZ1 - FZ0) / 2; r = r0 + (r1 - r0) * (1 - math.cos(t)) / 2 + FUR * math.sin(t) ** .8 * (1.05 - .25 * math.cos(t)); V.append([math.sin(a) * r, C0[1] + math.cos(a) * r, z])
        if tr:
            for j, dr in ((m, -.0035), (m - 1, .0012)):
                z = V[j - m - 1][2]; c = [cloth_at(a + e, z + f) for e in (-.14, -.07, 0, .07, .14) for f in (-.0015, 0, .0015)]; r = min(c) + dr if j == m else max(max(c) + dr, math.hypot(V[j - m - 1][0], V[j - m - 1][1] - C0[1])); V[j - m - 1] = [math.sin(a) * r, C0[1] + math.cos(a) * r, z]
    k = m + 1; F = [[i * k + j, i * k + j + 1, ((i + 1) % n) * k + j + 1, ((i + 1) % n) * k + j] for i in range(n) for j in range(m)]; o = quads('fur', np.array(V), F, [], 'fur'); uv = o.data.uv_layers.new(name='bake').data      # laid out in metres: round the wrist, across the roll
    for p in o.data.polygons:
        for l in p.loop_indices: i, j = divmod(o.data.loops[l].vertex_index, k); uv[l].uv = ((n if i == 0 and p.index // m == n - 1 else i) / n * 2 * math.pi * .036, j / m * .045)
    return outwards(o)

# ---------- sleeve ----------
def bspline(n, up, cyclic):
    """Matrix that turns n points into n*up points on a smooth curve."""
    M = np.zeros((n * up if cyclic else (n - 1) * up + 1, n))
    for i in range(len(M)):
        k, u = divmod(i, up); u /= up
        for j, w in ((-1, (1 - u) ** 3 / 6), (0, (3 * u ** 3 - 6 * u * u + 4) / 6), (1, (-3 * u ** 3 + 3 * u * u + 3 * u + 1) / 6), (2, u ** 3 / 6)):
            c = (k + j) % n if cyclic else min(n - 1, max(0, k + j)); M[i, c] += w
    return M
SE = .405                                                                    # the last bit, crumpled where the simulation held it, is cut off
def cloth(tag, up):
    P = np.load(os.path.join(HERE, 'out', f'hands-sleeve{tag}.npy')).reshape(NV + 1, NU, 3); A, B = bspline(NV + 1, up, False), bspline(NU, up, True); Q = np.einsum('ij,jkc,lk->ilc', A, P, B); s = np.linspace(Z0, S1, len(A)); a = np.arange(len(B)) / len(B) * 2 * np.pi; k = s <= SE; return Q[k], s[k], a
def grid_normals(Q):
    da = np.roll(Q, -1, 1) - np.roll(Q, 1, 1); ds = np.gradient(Q, axis=0); n = np.cross(ds, da); n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-12)
    c = Q.mean(1, keepdims=True); return n * np.sign(((Q - c) * n).sum(2).mean())
QUILT, QS0 = .0430, .0560
BAND = (.128, .166)
def quilt(s): t = (s - QS0) / QUILT; k = np.round(t); d = np.abs(t - k) * QUILT; return d, (QS0 + k * QUILT)
def puff(S_, A_):
    """Height of the padding between the quilting seams."""
    d, _ = quilt(S_); inb = H.st(BAND[0] - .003, BAND[0] + .001, S_) * H.st(BAND[1] + .003, BAND[1] - .001, S_); p = np.minimum(1, d / (QUILT / 2)); return .0030 * (1 - (1 - p) ** 2.3) * (1 - .55 * inb), d, inb
def sleeve_fine(tag, up=7):
    Q, s, a = cloth(tag, up); N = grid_normals(Q); S_, A_ = np.meshgrid(s, a, indexing='ij'); h, d, inb = puff(S_, A_); X = np.stack([np.sin(A_) * .045, np.cos(A_) * .045, S_], 2).reshape(-1, 3); sh = S_.shape
    pucker = H.ridged(X * [1, 1, .12], 210, 71).reshape(sh); h = h + (1 - inb) * np.exp(-d / .0065) * .0011 * (pucker - .2) * np.minimum(1, d / .0015) - (1 - inb) * .0010 * np.exp(-(d / .0009) ** 2)
    h += (1 - inb) * (.00060 * H.fbm(X, 60, 72, 3) - .00050 * np.maximum(0, H.ridged(X * [1, 1, .55], 120, 73) - .5)).reshape(sh)
    edge = np.minimum(np.abs(S_ - BAND[0]), np.abs(S_ - BAND[1])); inside = H.st(-.0003, .0003, np.minimum(S_ - BAND[0], BAND[1] - S_)); h += inside * (.0016 + .00035 * np.abs(np.sin((S_ - BAND[0]) / .0022 * np.pi)) ** .6) - .0008 * np.exp(-(edge / .0008) ** 2) * (1 - inside)
    u = (A_ - np.pi) * .047; h += -.0011 * np.exp(-(u / .0007) ** 2) + .0007 * H.st(.0004, .0014, u) * H.st(.0110, .0098, u)          # felled seam along the underside
    P = Q + N * h[..., None]; nv, nu = sh; i = np.arange(nv - 1)[:, None] * nu; j = np.arange(nu)[None]; j1 = (j + 1) % nu; F = np.stack([i + j, i + j1, i + nu + j1, i + nu + j], 2).reshape(-1, 4)
    f0 = F[0]; e = np.cross(P.reshape(-1, 3)[f0[1]] - P.reshape(-1, 3)[f0[0]], P.reshape(-1, 3)[f0[2]] - P.reshape(-1, 3)[f0[0]]); F = F if (e * N.reshape(-1, 3)[f0[0]]).sum() > 0 else F[:, ::-1]
    o = mesh('sleevefine', P.reshape(-1, 3), F, 'sleeve'); one = np.ones(nu * nv); zones(o, inside.ravel(), one * 0, one * 0, 1 - .10 * (1 - inb.ravel()) * np.exp(-(d.ravel() / .0035) ** 2))
    al = A_.ravel()[F]; al = np.where(al.max(1, keepdims=True) - al > np.pi, al + 2 * np.pi, al); l = o.data.uv_layers.new(name='photo'); l.data.foreach_set('uv', np.stack([al.ravel() * .0475 / .273, S_.ravel()[F].ravel() / .273], 1).astype(np.float32).ravel())        # metres, for the photographed cloth
    # threads: along every quilting line, both edges of the band, both sides of the seam
    tr = tree_of(o); L = []
    def along_s(z): k = np.interp(z, s, np.arange(nv)); k0 = int(k); row = P[k0] * (1 - k + k0) + P[min(nv - 1, k0 + 1)] * (k - k0); return resample(np.concatenate([row, row[:1]]), .0040)
    for q in np.arange(QS0, SE - .004, QUILT):
        if not BAND[0] - .004 < q < BAND[1] + .004: L.append(along_s(q))
    for z in (BAND[0] + .0022, BAND[1] - .0022): L.append(along_s(z))
    for w in (.0022, .0088): L.append(resample(P[:, int(round((np.pi + w / .047) / (2 * np.pi) * nu)) % nu], .0040))
    t = threads(L, tr, size=(.00055, .0026), lift=.00012); zones(t, *[np.full(len(t.data.vertices), v) for v in (0, 0, 0, 1)]); log('sleeve', nu * nv, 'stitches', sum(len(l) for l in L)); return [o, t]
def resample(Q, step): d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; g = np.linspace(0, d[-1], max(2, int(d[-1] / step)) + 1); return np.stack([np.interp(g, d, Q[:, i]) for i in range(3)], 1)
def sleeve_light(tag, count):
    Q, s, a = cloth(tag, 2); N = grid_normals(Q); S_, A_ = np.meshgrid(s, a, indexing='ij'); h, d, inb = puff(S_, A_); P = (Q + N * (h + .0012 * inb)[..., None]).reshape(-1, 3); nv, nu = S_.shape; i = np.arange(nv - 1)[:, None] * nu; j = np.arange(nu)[None]; j1 = (j + 1) % nu; F = np.stack([i + j, i + j1, i + nu + j1, i + nu + j], 2).reshape(-1, 4)
    e = np.cross(P[F[0][1]] - P[F[0][0]], P[F[0][2]] - P[F[0][0]]); F = F if (e * N.reshape(-1, 3)[F[0][0]]).sum() > 0 else F[:, ::-1]; o = mesh('sleeve', P, F, 'sleeve'); me = o.data; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li)
    for n, u, v in (('ang', np.sin(A_).ravel(), np.cos(A_).ravel()), ('len', S_.ravel(), S_.ravel())): l = me.uv_layers.new(name=n); l.data.foreach_set('uv', np.stack([u[li], v[li]], 1).astype(np.float32).ravel())
    o.modifiers.new('t', 'TRIANGULATE'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = count / (2 * len(F)); m.use_collapse_triangulate = True; apply(o); me = o.data; n = len(me.loops)
    ang, ln = np.empty(n * 2, np.float32), np.empty(n * 2, np.float32); me.uv_layers['ang'].data.foreach_get('uv', ang); me.uv_layers['len'].data.foreach_get('uv', ln); al = np.arctan2(ang[0::2], ang[1::2]).reshape(-1, 3) % (2 * np.pi); al += 2 * np.pi * (al.max(1, keepdims=True) - al > np.pi)      # triangles across the seam go to one side
    al = np.where(al.min(1, keepdims=True) >= 2 * np.pi, al - 2 * np.pi, al); uv = np.stack([al.ravel() * .0475, ln[0::2]], 1)
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    l = me.uv_layers.new(name='bake'); l.data.foreach_set('uv', uv.astype(np.float32).ravel()); log('light sleeve', tris(o)); return o
def elbow_cap(o):
    """Closes the sleeve's far end."""
    n = {}
    for p in o.data.polygons:
        for a, b in p.edge_keys: n[(a, b)] = n.get((a, b), 0) + 1
    P = points(o); rim = [e for e, k in n.items() if k == 1 and np.dot(P[e[0]] - axis([SE])[0][0], UP) > -.03 and P[e[0]][2] > .2]; V = []; F = []
    for a, b in rim: k = len(V); V += [P[a], P[b]]; F.append((k, k + 1))
    V = np.array(V); c = V.mean(0) + UP * .012; o2 = quads('cap', np.concatenate([V, c[None]]), [], [[a, b, len(V)] for a, b in F], 'cap')
    for p in o2.data.polygons:
        if np.dot(b2g(p.normal), UP) < 0: p.flip()
    return o2
E_ = np.array([0, 0, ELBOW]); BIS = (np.array([0, 0, 1.]) + UP); BIS /= np.linalg.norm(BIS)
def sleeve_weights(P):
    d = (P - E_) @ BIS; a, e = H.st(-.060, .012, d), H.st(-.012, .060, d); O = np.zeros((len(P), 35)); O[:, 0] = 1 - a; O[:, 34] = a - e; O[:, 33] = e; return O
def wrist_weights(P): return H.weights(P * [.8, .8, 1])
