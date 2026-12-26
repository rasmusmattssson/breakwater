# Kit for the film's hero objects (sleigh, reindeer, Santa, props): parts that know their own grain, one texture set per group, baked from layered materials.
# Metres, X right, Y forward, Z up. Used by intro_sleigh.py, intro_deer.py, intro_santa.py, intro_things.py.
# Maps on every mesh:  uv = place in the baked picture (first, the only one exported)   g = metres along and across the part (own patterns: stripes, stitches, brush marks)
#   gb, gw = place on one plank of the photos blue_painted_planks / brown_planks_03       o = place in an ornament picture       rnd = three random numbers per part
import bpy, bmesh, math, os, sys, random, json, struct, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from intro_kit import *
import photo
MAPS = ('uv', 'g', 'gb', 'gw', 'o'); TMP = os.path.join(HERE, 'out'); os.makedirs(TMP, exist_ok=True)
BLUE = [.805, .637, .469, .305, .142]; BROWN = [.062, .183, .296, .404, .51, .613, .72, .83, .942]          # middle of each plank in the pictures (half width .075 and .046)
R = random.Random(7); nr = np.random.default_rng(7)
def seed(n): global nr; R.seed(n); nr = np.random.default_rng(n)
def arr(p): return np.asarray(p, 'f8')
def fold(t, h): return np.abs((t + h) % (4 * h) - 2 * h) - h                       # runs to and fro between -h and h
def curve(pts, n=900):
    """Smooth way through points, as a function of 0..1 (even by length) on arrays."""
    q = arr([list(p) for p in spline(pts, n)]); t = np.linspace(0, 1, n)
    f = lambda u: np.stack([np.interp(u, t, q[:, k]) for k in range(q.shape[1])], -1); f.length = np.linalg.norm(np.diff(q, axis=0), axis=1).sum(); return f
def wob(u, amp, freq, s=0): return amp * (np.sin(u * freq * 6.283 + s) * .5 + np.sin(u * freq * 2.31 * 6.283 + s * 2.1) * .3 + np.sin(u * freq * 5.17 * 6.283 + s * 3.7) * .2)

def make(V, F, UV, mat, name='p', rnd=None, smooth_=True):
    """Mesh from arrays. F: list of faces (index lists); UV: {map: one pair per corner}."""
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F if isinstance(F, list) else F.tolist())
    n = len(me.loops)
    for k in MAPS: l = me.uv_layers.new(name=k); l.data.foreach_set('uv', (arr(UV[k]) if k in UV else np.zeros((n, 2))).astype('f4').ravel())
    r = rnd or (R.random(), R.random(), R.random()); a = me.attributes.new('rnd', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.tile(np.array([*r, 1], 'f4'), n))
    me.materials.append(material(mat)); me.polygons.foreach_set('use_smooth', [smooth_] * len(me.polygons)); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def grid(P, mat, S, T, closed=True, charts=None, maxlen=1.0, caps=True, o=None, k=None, rnd=None, name='p', cw=None, ofront=None):
    """A sheet or closed tube of points P[along][across]. S: metres along, T: metres across (one more than points when closed). charts: where the skin is cut open across."""
    P = arr(P); n, m = P.shape[:2]; mm = m if closed else m - 1; S = arr(S); T = arr(T)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(mm), indexing='ij'); i, j = i.ravel(), j.ravel(); j1 = (j + 1) % m
    F = np.stack([i * m + j, i * m + j1, (i + 1) * m + j1, (i + 1) * m + j], 1)
    ci = np.stack([i, i, i + 1, i + 1], 1).ravel(); cj = np.stack([j, j + 1, j + 1, j], 1).ravel(); fi, fj = np.repeat(i, 4), np.repeat(j, 4)
    t2 = T if T.ndim == 2 else np.repeat(T[None], n, 0); s, t = S[ci], t2[ci, cj]
    cuts = charts or [0, mm]; c = np.searchsorted(cuts, fj, 'right') - 1                                  # which strip
    L = abs(S[-1] - S[0]); q = max(1, math.ceil(L / maxlen)); part = np.minimum(q - 1, ((S[fi] + S[np.minimum(fi + 1, n - 1)]) / 2 - S[0]) / (S[-1] - S[0]) * q).astype(int)
    UV = {'uv': np.stack([s + part * 20 + c * 300, t + c * 50 + part * 7], 1) * (np.repeat(arr(cw), 1)[np.minimum(c, len(cw) - 1)][:, None] if cw else 1.), 'g': np.stack([s, t], 1), **_wood(s, t, k)}
    if o is not None:
        O = arr(o); UV['o'] = (O[ci, cj % O.shape[1]] if closed else O[ci, cj]).copy()
        if ofront: UV['o'][fj >= ofront] = -1                                                           # edges and back stay plain
    if closed:                                                                                          # the skin must face outwards
        q = P.reshape(-1, 3) - P.reshape(-1, 3).mean(0); vol = np.einsum('ij,ij->i', q[F[:, 0]], np.cross(q[F[:, 1]], q[F[:, 2]])).sum() + np.einsum('ij,ij->i', q[F[:, 0]], np.cross(q[F[:, 2]], q[F[:, 3]])).sum()
        if vol < 0: F = F[:, ::-1]; UV = {key: val.reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2) for key, val in UV.items()}
    else: vol = 1
    Fl = F.tolist()
    if caps and closed:
        for row, rev in ((0, vol > 0), (n - 1, vol < 0)):
            ring = P[row]; a = ring[m // 2] - ring[0]; e = a / (np.linalg.norm(a) + 1e-9); nn = np.cross(e, ring[m // 4] - ring[0]); nn /= np.linalg.norm(nn) + 1e-9; b = np.cross(nn, e); id_ = [row * m + x for x in range(m)]; id_ = id_[::-1] if rev else id_
            loc = np.array([[(P[x // m, x % m] - ring[0]) @ e, (P[x // m, x % m] - ring[0]) @ b] for x in id_]); Fl.append(id_); UV['uv'] = np.concatenate([UV['uv'], loc + (900 + row * 3, 0)])
            for key in list(UV):
                if key != 'uv': UV[key] = np.concatenate([UV[key], (loc * .3 + UV[key][:1]) if key != 'o' else np.full((m, 2), -1.)])
    return make(P.reshape(-1, 3), Fl, UV, mat, name, rnd)
def _wood(s, t, k=None):
    a, b = R.choice(BLUE), R.choice(BROWN); w = np.ptp(t[np.abs(t) < 9]) if k is None else k; kb, kw = max(1, min(1.7, (k or .1) / .15)), max(1, min(2, (k or .08) / .092)); r1, r2 = R.random() * 5, R.random() * 5
    return {'gb': np.stack([s / kb + r1, a + fold(t / kb, .073)], 1), 'gw': np.stack([b + fold(t / kw, .045), s / kw + r2], 1)}

def normals(surf, U, V, e=1e-3):
    a = surf(U + e, V) - surf(U - e, V); b = surf(U, V + e) - surf(U, V - e); n = np.cross(a, b); return n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12)
def plank(surf, us, v0, v1, th, mat, nv=5, bev=.004, off=0., lap=0., relief=None, o=None, rough=.0012, side=1, ni=3, **k):
    """A board on a curved surface surf(u, v) -> points: u runs along the board, v0..v1 across it (numbers or functions of u). th: thickness, inwards. relief(u, v) lifts the front."""
    us = arr(us); n = len(us); ph = R.random() * 9; f = lambda v: (v(us) if callable(v) else np.full(n, float(v))); a, b = f(v0), f(v1)
    pa, pb = surf(us, a), surf(us, b); w = np.linalg.norm(pb - pa, axis=-1); w = np.maximum(w, 1e-4); a = a + (b - a) * (wob(us, rough, 9 / max(1e-6, np.ptp(us)) * .4, ph) / w); b = b + (b - a) * (wob(us, rough, 7 / max(1e-6, np.ptp(us)) * .4, ph + 3) / w)
    be = np.minimum(bev, w * .2)[:, None]; W = w[:, None]; h = 1 - math.sqrt(.5)
    c, d = [], []; x = np.linspace(0, 1, nv + 1)[None]; c.append(be + (W - 2 * be) * x); d.append(np.zeros((n, nv + 1)))
    A = lambda cc, dd: (c.append(np.broadcast_to(cc, (n, np.shape(cc)[-1])) + 0.), d.append(np.broadcast_to(dd, (n, np.shape(dd)[-1])) + 0.))
    A(W - be * h, -be * h); A(W, -be); A(W, be - th); A(W - be * h, be * h - th); xi = np.linspace(1, 0, ni + 1)[None]; c.append(be + (W - 2 * be) * xi); d.append(np.full((n, ni + 1), -th)); A(be * h, be * h - th); A(be * 0, be - th); A(be * 0, -be); A(be * h, -be * h)
    c, d = np.concatenate(c, 1), np.concatenate(d, 1); m = c.shape[1]; vv = a[:, None] + (b - a)[:, None] * c / W; uu = np.repeat(us[:, None], m, 1)
    P = surf(uu, vv); N = normals(surf, uu, vv) * side; lift = off + lap * (1 - c / W) + d
    if relief is not None: front = np.zeros(m); front[:nv + 1] = 1; lift = lift + relief(uu, vv) * front
    P = P + N * lift[..., None]
    mid = P[:, nv // 2]; S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(mid, axis=0), axis=1))]); q = int(np.argmax(w)); ring = P[q]; T = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(ring, -1, 0) - ring, axis=1))]); T = T - T[nv] / 2
    T = np.concatenate([(c[:, :nv + 1] - W / 2), np.broadcast_to(T[nv + 1:], (n, m - nv))], 1); T[:, nv + 1:] += (w[:, None] - w[q]) / 2
    if o is not None: o = o(uu, vv); k['ofront'] = nv
    q = grid(P, mat, S, T, charts=[0, nv + 1, nv + 4, nv + ni + 6, m], o=o, k=float(w.max()), **k); q['front'], q['mm'], q['quads'] = nv + 1, m, (n - 1) * m; return q

def pipe(pts, r, mat, seg=10, flat=1., up=(0, 0, 1), section=None, turn=0., caps=True, uneven=0., **k):
    """Tube along points (N x 3). r: number or one per point. section: list of (a, b) around, in units of r, in place of a circle."""
    p = arr([list(q) for q in pts]); n = len(p); r = np.broadcast_to(arr(r), (n,)); fr = frames([Vector(q) for q in p], Vector(up)); X, Y = arr([list(f[1]) for f in fr]), arr([list(f[2]) for f in fr])
    S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); sec = arr(section) if section is not None else np.array([(math.cos(a) * flat, math.sin(a)) for a in np.arange(seg) / seg * 2 * math.pi])
    if turn: a = S * turn * 2 * math.pi; ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]; sx, sy = sec[None, :, 0] * ca - sec[None, :, 1] * sa, sec[None, :, 0] * sa + sec[None, :, 1] * ca
    else: sx, sy = np.repeat(sec[None, :, 0], n, 0), np.repeat(sec[None, :, 1], n, 0)
    rr = r[:, None]
    if uneven: rr = rr * (1 + uneven * (np.sin(S[:, None] * 31 + np.arange(len(sec))[None] * 1.7) * .5 + np.sin(S[:, None] * 83 + np.arange(len(sec))[None] * 2.9) * .5))
    P = p[:, None] + X[:, None] * (sx * rr)[..., None] + Y[:, None] * (sy * rr)[..., None]; ring = np.linalg.norm(np.roll(sec, -1, 0) - sec, axis=1) * r.mean(); T = np.concatenate([[0], np.cumsum(ring)])
    return grid(P, mat, S, T, caps=caps, **k)
def rope(pts, r, mat='rope', pitch=None, seg=7, step=None, **k):
    """Three strands laid round each other."""
    q = curve(pts, 400) if not callable(pts) else pts; L = q.length; pitch = pitch or r * 7; n = max(8, int(L / (step or pitch / 11))); u = np.linspace(0, 1, n); p = q(u); fr = frames([Vector(x) for x in p]); X, Y = arr([list(f[1]) for f in fr]), arr([list(f[2]) for f in fr]); out = []
    for i in range(3): a = u * L / pitch * 6.283 + i * 2.094; out.append(pipe(p + (X * np.cos(a)[:, None] + Y * np.sin(a)[:, None]) * r * .52, r * .56, mat, seg, maxlen=.5, **k))
    return join(out)
def cord(pts, r, mat='rope', pitch=None, per=12, **k):
    """Three-strand rope as one twisted skin: far fewer triangles than rope(), for long pieces."""
    q = curve(pts, 700) if not callable(pts) else pts; L = q.length; pitch = pitch or r * 7; n = max(8, int(L / (pitch / 9))); a = np.arange(per) / per * 6.283; rad = .74 + .30 * np.abs(np.cos(a * 1.5)) ** .7
    return pipe(q(np.linspace(0, 1, n)), r, mat, section=np.stack([np.cos(a) * rad, np.sin(a) * rad], 1), turn=1 / pitch, **k)
def turned(prof, mat, seg=24, axis='z', sharp=True, **k):
    """Turned part: profile [(along, radius)]. Laid out by smart projection."""
    o = lathe(prof, mat, seg=seg, axis={'z': 'y', 'y': 'f', 'x': 'x'}[axis]); return dress(o)
def dress(o, along=None, scale=1.):
    """Gives any mesh the maps of the kit: g/gb/gw from a flat view along each face's main side."""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free(); n = len(me.loops)
    for k in MAPS:
        if k not in me.uv_layers: me.uv_layers.new(name=k)
    if 'rnd' not in me.attributes: a = me.attributes.new('rnd', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.tile(np.array([R.random(), R.random(), R.random(), 1], 'f4'), n))
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(n, int); me.loops.foreach_get('vertex_index', vi); ext = np.ptp(co, axis=0); ax = 'xyz'.index(along) if along else int(np.argmax(ext)); s = np.zeros(n); t = np.zeros(n); c0 = co.mean(0)
    for p in me.polygons:
        k = [a for a in np.argsort(-np.abs(np.array(p.normal))) if a != ax]; b = k[-1] if abs(p.normal[ax]) < .9 else None; l = slice(p.loop_start, p.loop_start + p.loop_total)
        v = co[vi[l]] - c0
        if b is None: q = [a for a in range(3) if a != ax]; s[l], t[l] = v[:, q[0]], v[:, q[1]]
        else: s[l], t[l] = v[:, ax], v[:, b]
    s *= scale; t *= scale
    for key, val in {'g': np.stack([s, t], 1), **_wood(s, t)}.items(): me.uv_layers[key].data.foreach_set('uv', val.astype('f4').ravel())
    o['smart'] = 1; return o
def smooth_by(o, deg=40):
    bm = bmesh.new(); bm.from_mesh(o.data); a = math.radians(deg)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < a
    bm.to_mesh(o.data); bm.free(); return o

def thick(o, th, back=False, bevel=.0018):
    """Gives a sheet its thickness. The side that lies against something goes away; with back=True it gets a place of its own in the picture."""
    n = len(o.data.polygons); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = th; m.offset = 1; m.material_offset = 1; m.material_offset_rim = 2; k = o.data.materials[0]; o.data.materials.append(k); o.data.materials.append(k); apply(o); me = o.data; bm = bmesh.new(); bm.from_mesh(me); was = [f for f in bm.faces if f.material_index == 1]
    if back:
        lay = bm.loops.layers.uv[0]; u = [l[lay].uv.x for f in bm.faces for l in f.loops]; w = max(u) - min(u)
        for f in was:
            for l in f.loops: l[lay].uv.x += w * 1.5 + .01
    else: bmesh.ops.delete(bm, geom=was, context='FACES')
    for f in bm.faces: f.material_index = 0
    bm.to_mesh(me); bm.free()
    while len(me.materials) > 1: me.materials.pop(index=len(me.materials) - 1)
    if bevel: mod(o, 'BEVEL', width=bevel, segments=2, limit_method='ANGLE'); apply(o)
    return o

# ---------- one group of parts that shares a texture set ----------
MIRROR = Matrix.Scale(-1, 4, (1, 0, 0))
class Set:
    def __init__(self, name): self.name, self.items, self.log = name, [], []
    def add(self, o, part='body', copies=(), mirror=False, w=1., sharp=52, flip=False):
        """copies: matrices of further places (they use the same piece of the picture). mirror: also on the other side. flip: the mirrored one keeps its lettering readable. w: share of texture."""
        for q in (o if isinstance(o, (list, tuple)) else [o]):
            more = list(copies)
            if more: M0 = more[0]; q.data.transform(M0); inv = M0.inverted(); more = [c @ inv for c in more[1:]]
            if sharp: smooth_by(q, sharp)
            self.items.append(dict(o=q, part=part, copies=more, mirror=mirror, w=w, flip=flip))
        return o
    def layout(self, size):
        for q in self.items:
            o = q['o']; me = o.data; me.uv_layers.active_index = 0
            if o.get('smart'):
                bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
                bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.01, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
            u = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2)
            if o.get('smart'):
                me.calc_loop_triangles(); A = sum(p.area for p in me.polygons); B = sum(abs(np.cross(u[t.loops[1]] - u[t.loops[0]], u[t.loops[2]] - u[t.loops[0]])) / 2 for t in me.loop_triangles); u = u * math.sqrt(A / max(B, 1e-9))
            u = u * q['w'] ; me.uv_layers[0].data.foreach_set('uv', u.ravel())
        os_ = [q['o'] for q in self.items]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=2.2 / size, shape_method='CONCAVE' if len(os_) < 400 else 'AABB'); bpy.ops.object.mode_set(mode='OBJECT')
        A = B = 0
        for q in self.items:
            me = q['o'].data; me.calc_loop_triangles(); u = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2); a = sum(p.area for p in me.polygons)
            t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', t); t = t.reshape(-1, 3); e, f = u[t[:, 1]] - u[t[:, 0]], u[t[:, 2]] - u[t[:, 0]]; b = np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]).sum() / 2; q['mm'] = math.sqrt(a / max(b, 1e-12)) / size * 1000; A += a; B += b
        log(self.name, f'{len(self.items)} pieces, {A:.1f} square metres, picture used {B * 100:.0f}%, one texel at weight 1: {np.median([q["mm"] * q["w"] for q in self.items]):.2f} mm'); by = {}
        for q in self.items: n = q['o'].data.materials[0].name; by.setdefault(n, []).append((sum(p.area for p in q['o'].data.polygons) / q['mm'] ** 2, q['mm']))
        T_ = sum(x for l in by.values() for x, _ in l); log('   share of the picture:', ', '.join(f'{n} {sum(x for x, _ in l) / T_ * 100:.0f}% ({np.median([y for _, y in l]):.1f} mm)' for n, l in by.items()))
    def spread(self):
        """Makes the copies: list of (object, part) with everything, sources first."""
        out = [(q['o'], q['part'][0] if isinstance(q['part'], tuple) else q['part']) for q in self.items]; self.occ = []
        for q in self.items:
            if len(q['copies']) > 4: self.occ += many(q); continue
            for k, Mx in enumerate([None, *q['copies']]):
                for mir in ((False, True) if q['mirror'] else (False,)):
                    if Mx is None and not mir: continue
                    o = q['o']; c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c)
                    if Mx is not None: c.data.transform(Mx)
                    if mir:
                        if q['flip']: turn_text(c)
                        c.data.transform(MIRROR); c.data.flip_normals()
                    part = q['part']; part = (part[1] if mir else part[0]) if isinstance(part, tuple) else part; self.occ.append((c, part))
        return out + self.occ
def many(q):
    """All copies of one small part as a single mesh."""
    me = q['o'].data; n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = np.c_[co.reshape(-1, 3), np.ones(n)]; vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); u = np.empty(len(vi) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2)
    st = np.array([p.loop_start for p in me.polygons]); tot = np.array([p.loop_total for p in me.polygons]); sharp = np.empty(len(me.edges), bool); me.edges.foreach_get('use_edge_sharp', sharp); out = []
    for mir in ((False, True) if q['mirror'] else (False,)):
        Ms = [Matrix.Identity(4), *q['copies']][0 if mir else 1:]; V = np.concatenate([(co @ np.array(M).T)[:, :3] for M in Ms])
        if mir: V[:, 0] *= -1
        k = len(Ms); L = np.concatenate([vi[a:a + t][::-1] if mir else vi[a:a + t] for a, t in zip(st, tot)]); LU = np.concatenate([u[a:a + t][::-1] if mir else u[a:a + t] for a, t in zip(st, tot)]); f, c = [], 0
        for t in tot: f.append(L[c:c + t]); c += t
        F = [(x + n * i).tolist() for i in range(k) for x in f]; part = q['part']; part = (part[1] if mir else part[0]) if isinstance(part, tuple) else part; o = make(V, F, {'uv': np.tile(LU, (k, 1))}, me.materials[0].name); smooth_by(o, 52); out.append((o, part))
    return out
def at(p, n, turn=0., k=1.):
    """Matrix that puts a part made along +z at point p, standing on a surface with normal n."""
    q = Vector(n).to_track_quat('Z', 'Y').to_matrix().to_4x4(); return Matrix.Translation(Vector(p)) @ q @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(k, 4)
def turn_text(o):
    """The mirrored name board reads the picture from the other end, so the letters come out right."""
    me = o.data; n = len(me.loops); u, g = np.empty(n * 2, 'f4'), np.empty(n * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); me.uv_layers['g'].data.foreach_get('uv', g); u, g = u.reshape(-1, 2), g.reshape(-1, 2)
    a = np.zeros(n, bool)
    for p in me.polygons:
        if p.index < o['quads'] and p.index % o['mm'] < o['front']: a[p.loop_start:p.loop_start + p.loop_total] = True
    s0 = (g[a, 0].min() + g[a, 0].max()) / 2; X = np.c_[g[a], np.ones(a.sum())]; K = np.linalg.lstsq(X, u[a], rcond=None)[0]; Y = X.copy(); Y[:, 0] = 2 * s0 - Y[:, 0]; u[a] = Y @ K; me.uv_layers[0].data.foreach_set('uv', u.ravel())

# ---------- baking ----------
def gpu(samples):
    s = cycles(samples); s.unit_settings.scale_length = 1; return s
def bake_pass(o, img, kind, samples, margin):
    s = gpu(samples); b = s.render.bake; b.margin = margin; b.margin_type = 'EXTEND'; b.use_clear = False; b.use_selected_to_active = False; b.normal_space = 'TANGENT'
    o.data.uv_layers.active_index = 0; o.data.uv_layers[0].active_render = True; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for m in o.data.materials: nt = m.node_tree; t = nt.nodes.get('TARGET') or nt.nodes.new('ShaderNodeTexImage'); t.name = 'TARGET'; t.image = img; nt.nodes.active = t
    bpy.ops.object.bake(type=kind, use_clear=False, margin=margin); log('baked', img.name, img.size[0])
def emit(m, sock):
    nt = m.node_tree; e = nt.nodes.get('EMIT') or nt.nodes.new('ShaderNodeEmission'); e.name = 'EMIT'; nt.links.new(sock, e.inputs[0]); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0])
def mask_material(far=.4, near=.035, edge=.007):
    """Red: open to the sky. Green: tight corners are dark. Blue: outer edges are bright."""
    m = bpy.data.materials.new('mask'); m.use_nodes = True
    ao = lambda d, inside=False, n=8: photo.node(m, 'AmbientOcclusion', {'Distance': d}, samples=n, inside=inside).outputs['AO']
    c = photo.node(m, 'CombineColor', {0: ao(far), 1: ao(near), 2: photo.math(m, 'MULTIPLY', photo.math(m, 'SUBTRACT', 1., ao(edge, True), True), 2., True)}).outputs[0]; emit(m, c); return m
def read(img): n = img.size[0]; a = np.empty(n * n * 4, 'f4'); img.pixels.foreach_get(a); return a.reshape(n, n, 4)
def write(img, a): img.pixels.foreach_set(a.astype('f4').ravel()); img.update()
def spread_colour(a, w):
    """The empty space between the pieces takes the colour of its neighbours."""
    levels = []; c, k = a[..., :3] * w, w
    while c.shape[0] > 1: levels.append((c, k)); c = c.reshape(c.shape[0] // 2, 2, -1, 2, 3).sum((1, 3)); k = k.reshape(k.shape[0] // 2, 2, -1, 2, 1).sum((1, 3)); m = np.maximum(k, 1); c, k = c / m, np.minimum(k, 1)
    low = c / np.maximum(k, 1e-6)
    for c, k in levels[::-1]: up = low.repeat(2, 0).repeat(2, 1); up = (up + np.roll(up, 1, 0) + np.roll(up, 1, 1) + np.roll(up, (1, 1), (0, 1))) / 4; low = c / np.maximum(k, 1e-6) * k + up * (1 - k)
    out = np.ones(a.shape, 'f4'); out[..., :3] = low; return out
def soften(a, k=1):
    for _ in range(k): a = (a * 4 + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 8
    return a
def coverage(o, size):
    """Which texels belong to a piece."""
    img = bpy.data.images.new('cover', size, size, float_buffer=False); m = bpy.data.materials.new('white'); m.use_nodes = True; w = photo.node(m, 'RGB').outputs[0]; w.default_value = (1, 1, 1, 1); emit(m, w); keep = list(o.data.materials)
    for i in range(len(keep)): o.data.materials[i] = m
    bake_pass(o, img, 'EMIT', 1, 0); a = read(img)[..., :1] > .5
    for i, q in enumerate(keep): o.data.materials[i] = q
    bpy.data.images.remove(img); return a.astype('f4')

def steady(o, img, kind, n):
    """Bakes, and looks whether something came out: with several Blenders at work the graphics card can run out of memory and leave the picture black."""
    c = coverage(o, 256) > .99
    for go in range(5):
        bake_pass(o, img, kind, n, 1); a = read(img); k = max(1, a.shape[0] // 256); q = a[k // 2::k, k // 2::k, :3][:c.shape[0], :c.shape[1]]
        q = q[c[:q.shape[0], :q.shape[1]].reshape(q.shape[:2])] if c.any() else q.reshape(-1, 3)
        if not len(q) or (q.sum(-1) < 1e-5).mean() < .5: return
        log('black picture, once more:', img.name, go + 1); import time; time.sleep(8 + go * 8)
    raise RuntimeError('error: the graphics card has no room for ' + img.name)
def bake_set(st, surfaces, size, far=.4, near=.035, edge=.007, samples=(48, 24, 24), colour_size=None):
    """Unwraps, makes the copies, bakes shade first and then colour, orm and normal. Returns [(object, part)] with everything. surfaces: {material name: function(X)}."""
    import intro_surfaces as IS
    st.layout(size); every = st.spread()
    if 'shape' in sys.argv: return every                                    # only the model again, the pictures are still right
    src = [q['o'] for q in st.items]; tag = {}
    solid = [o for o in src if not o.data.materials[0].name.startswith('glass')]; clear = [o for o in src if o not in solid]
    def united(objs):
        c = []
        for o in objs: q = o.copy(); q.data = o.data.copy(); bpy.context.collection.objects.link(q); c.append(q)
        return join(c) if c else None
    A, B = united(solid), united(clear); [setattr(o, 'hide_render', True) for o in src]
    for o, _ in st.occ:
        if o.data.materials[0].name.startswith('glass'): o.hide_render = True
    out = os.path.join(TMP, st.name); fast = 'draft' in sys.argv
    # 1. shade, corners and edges
    ms = min(size, 2048); mask = image(st.name + '-mask', ms, True, (1, 1, 0, 1)); mm = mask_material(far, near, edge); cover = mcover = None
    for o in (A, B):
        if not o: continue
        if B: B.hide_render = o is A
        keep = list(o.data.materials)
        for i in range(len(keep)): o.data.materials[i] = mm
        steady(o, mask, 'EMIT', 8 if fast else samples[0]); c = coverage(o, size); cover = c if cover is None else np.maximum(cover, c); c = c if ms == size else coverage(o, ms); mcover = c if mcover is None else np.maximum(mcover, c)
        for i, q in enumerate(keep): o.data.materials[i] = q
    a = spread_colour(soften(read(mask), 1), mcover); write(mask, a)
    # 2. the surfaces themselves
    D = {}
    for o in (A, B):
        if not o: continue
        for i, m in enumerate(o.data.materials):
            n = m.name.split('.')[0]
            if n not in D: D[n] = IS.build(n, surfaces[n], mask)
            o.data.materials[i] = D[n]['m']
    col, orm, nor = image(st.name + '-color', size, False), image(st.name + '-orm', size), image(st.name + '-normal', size, True, (.5, .5, 1, 1))
    def every_material(fn): [fn(d) for d in D.values()]
    def through(img, kind, n):
        for o in (A, B):
            if o: steady(o, img, kind, n)
        a = spread_colour(read(img), cover); write(img, a); save_image(img, f'{out}-{img.name.split("-")[-1]}.png')
    every_material(lambda d: emit(d['m'], d['color'])); through(col, 'EMIT', 4 if fast else samples[1])
    every_material(lambda d: emit(d['m'], photo.node(d['m'], 'CombineColor', {0: d['ao'], 1: d['rough'], 2: d['metal']}).outputs[0])); through(orm, 'EMIT', 4 if fast else samples[1])
    def nrm(d): nt = d['m'].node_tree; b = photo.node(d['m'], 'BsdfDiffuse', {'Normal': d['normal']}); nt.links.new(b.outputs[0], nt.nodes['Material Output'].inputs[0])
    every_material(nrm); through(nor, 'NORMAL', 4 if fast else samples[2])
    [bpy.data.objects.remove(o) for o in (A, B) if o]; return every
SPLIT = ('glass', 'lampRed', 'lampWarm', 'flame')
def assemble_parts(sets, root, thin={}):
    """sets: {name: [(object, part)]} -> one object per part, one material per texture set (glass and lamps keep their own)."""
    parts = {}; count = {}; before = {}
    for name, every in sets.items():
        for o, part in every:
            k = o.data.materials[0].name.split('.')[0]
            was = tris(o)
            if isinstance(thin.get(k, 1), str):                                                    # flat places only: boards with something painted or carved on them would smear
                m = o.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(float(thin[k])); m.delimit = {'UV', 'SHARP', 'SEAM'}; m = o.modifiers.new('t', 'TRIANGULATE'); m.quad_method = 'BEAUTY'; m.ngon_method = 'BEAUTY'; apply(o)
            elif thin.get(k, 1) < 1 and tris(o) > 60: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = thin[k]; m.use_collapse_triangulate = True; apply(o)
            before[k] = before.get(k, 0) + was
            count[k] = count.get(k, 0) + tris(o)
            n = o.data.materials[0].name.split('.')[0]; o.data.materials[0] = material(n if n in SPLIT else name); o.hide_render = False
            for k in MAPS[1:]:
                if k in o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[k])
            if 'rnd' in o.data.attributes: o.data.attributes.remove(o.data.attributes['rnd'])
            parts.setdefault(part, []).append(o)
    log('triangles by surface:', {k: (before[k], n) for k, n in sorted(count.items(), key=lambda q: -q[1])[:22]}); out = []
    for part, objs in parts.items(): o = join(objs, part); o.parent = root; out.append(o); log(part, tris(o), 'triangles')
    return out
def export_glb(path, objs):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_skins=True, export_image_format='NONE', export_vertex_color='NONE', export_tangents=False, export_texcoords=True, export_def_bones=False)
    pack_glb(path)
def pack_glb(path):
    """Rewrites a .glb small: places in 16 bits (the node carries the size), directions in 8, picture places in 16, pieces of at most 65535 points."""
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); B = raw[28 + n:]; T = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}; Wd = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}; views, acc, blob = [], [], bytearray()
    def rd(i): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); k = Wd[a['type']]; return np.frombuffer(B, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    def put(x, comp, typ, norm=False, target=34962, stride=0, extra=None):
        while len(blob) % 4: blob.append(0)
        v = dict(buffer=0, byteOffset=len(blob), byteLength=x.nbytes); v.update({'target': target} if target else {}); v.update({'byteStride': stride} if stride else {}); views.append(v); blob.extend(x.tobytes()); acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(x), type=typ, **({'normalized': True} if norm else {}), **(extra or {}))); return len(acc) - 1
    verts = tris_ = 0; skinned = {nd['mesh'] for nd in J['nodes'] if 'skin' in nd and 'mesh' in nd}
    for mi, me in enumerate(J['meshes']):
        P_all = [rd(p['attributes']['POSITION']) for p in me['primitives']]; size = max(float(np.abs(P).max()) for P in P_all) * 1.0001; prims = []
        for p, P in zip(me['primitives'], P_all):
            A = {k: rd(i) for k, i in p['attributes'].items()}; I = rd(p['indices']).ravel().astype('i8').reshape(-1, 3); tris_ += len(I); start = 0
            while start < len(I):
                end = min(len(I), start + 60000)
                while len(np.unique(I[start:end])) > 65500: end = start + (end - start) * 9 // 10
                U, inv = np.unique(I[start:end], return_inverse=True); verts += len(U); new = {}
                for k, x in A.items():
                    x = x[U]
                    if k == 'POSITION':
                        if mi in skinned: new[k] = put(x.astype('f4'), 5126, 'VEC3', extra=dict(min=x.min(0).tolist(), max=x.max(0).tolist()))
                        else: q = np.zeros((len(x), 4), 'i2'); q[:, :3] = np.round(x / size * 32767); new[k] = put(q, 5122, 'VEC3', True, stride=8, extra=dict(min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist()))
                    elif k == 'NORMAL': q = np.zeros((len(x), 4), 'i1'); q[:, :3] = np.round(x * 127); new[k] = put(q, 5120, 'VEC3', True, stride=4)
                    elif k == 'TEXCOORD_0': new[k] = put(np.round(np.clip(x, 0, 1) * 65535).astype('u2'), 5123, 'VEC2', True, stride=4)
                    elif k == 'JOINTS_0': new[k] = put(x.astype('u1'), 5121, 'VEC4', stride=4)
                    elif k == 'WEIGHTS_0': w = np.round(x / np.maximum(x.sum(1, keepdims=True), 1e-9) * 255).astype(int); w[np.arange(len(w)), w.argmax(1)] += 255 - w.sum(1); new[k] = put(w.astype('u1'), 5121, 'VEC4', True, stride=4)
                    elif k.startswith('_'): new[k] = put(x.astype('f4'), 5126, J['accessors'][p['attributes'][k]]['type'])
                q = {'attributes': new, 'indices': put(inv.astype('u2').ravel()[:, None], 5123, 'SCALAR', target=34963)}; q.update({'material': p['material']} if 'material' in p else {}); prims.append(q); start = end
        me['primitives'] = prims
        if mi not in skinned:
            for nd in J['nodes']:
                if nd.get('mesh') == mi: nd['scale'] = [size * k for k in nd.get('scale', [1, 1, 1])]
    for sk in J.get('skins', []): sk['inverseBindMatrices'] = put(rd(sk['inverseBindMatrices']).astype('f4'), 5126, 'MAT4', target=0)
    while len(blob) % 4: blob.append(0)
    J.update(accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'])
    for m in J.get('materials', []): m.pop('extensions', None); m.pop('pbrMetallicRoughness', None)
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(j) + len(blob)) + struct.pack('<I', len(j)) + b'JSON' + j + struct.pack('<I', len(blob)) + b'BIN\0' + bytes(blob)); log('packed', os.path.basename(path), os.path.getsize(path) // 1024, 'kB', tris_, 'triangles', verts, 'points')
def lighter(objs, ratio):
    """A light version with the same layout."""
    out = []
    for o in objs:
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); m = c.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; apply(c); out.append(c)
    return out
