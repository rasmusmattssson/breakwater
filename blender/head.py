# Heads for the soldiers.
#   blender -b --factory-startup -P blender/head.py -- clay=front,quarter,side [who=2] [step=.0012]     clay pictures of the shape
#   blender -b --factory-startup -P blender/head.py -- make [size=1024] [who=0,1]                       src/models/head.glb and the pictures laid over it
# One neutral head (head_shape.py) is a formula. A light mesh is cut from it once; every person is the same mesh pushed
# into another shape (head_people.py). Colour, normals and shade are worked out from the formula for every dot of the picture.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np, openvdb
import head_shape as S
import head_people as H
import head_hair as J

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OPT = dict(a.split('=') for a in ARGS if '=' in a)
CACHE = os.path.join(HERE, 'out', 'head-light.npz')

def mesh_of(P, F, name='head', mat=None):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(P).tolist(), [], [tuple(f) for f in F]); me.update()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(material(mat))
    return o
def points(o): n = len(o.data.vertices); a = np.zeros(n * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(np.float64)
def put(o, P): o.data.vertices.foreach_set('co', np.asarray(P, np.float32).ravel()); o.data.update()
def grad(P, h=.0003):
    x, y, z = P.T; f = S.field; d = f(x, y, z); G = np.stack([f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)], 1); return d, G / (np.linalg.norm(G, axis=1, keepdims=True) + 1e-12)
def settle(P, n=3, most=.0012):
    """Points moved exactly onto the surface."""
    for _ in range(n): d, G = grad(P); P = P - G * np.clip(d, -most, most)[:, None]
    return P

def sculpt(step=.0012, box=((-.105, .105), (-.125, .128), (1.440, 1.775))):
    ax = [np.arange(a, b, step, dtype=np.float32) for a, b in box]; D = np.empty([len(a) for a in ax], np.float32)
    for j in range(0, len(ax[1]), 12): x, y, z = np.meshgrid(ax[0], ax[1][j:j + 12], ax[2], indexing='ij'); D[:, j:j + 12, :] = S.field(x, y, z)
    g = openvdb.FloatGrid(1.0); g.copyFromArray(np.clip(D, -.02, .02)); P, T, Q = g.convertToPolygons(0, 0); P = settle(P.astype(np.float64) * step + np.array([b[0] for b in box]), 3, step)
    F = [tuple(f) for f in T.tolist()] + [tuple(f) for f in Q.tolist()]; log('sculpted', len(P), 'points'); return P, F

# ---------- the light mesh: dense where a face has something to say ----------
EAR = (.8, (.077, -.027, 1.614), (.010, .012, .030))      # the groove behind the ear. Found by trying 36 settings: this one leaves no triangle facing the wrong way there
def importance(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; a, e, r = S.eye_angles(*P.T); g = lambda c, s: np.exp(-(((x - c[0]) / s[0]) ** 2 + ((y - c[1]) / s[1]) ** 2 + ((z - c[2]) / s[2]) ** 2))
    w = .30 * S.smooth(.02, .05, y) * S.smooth(1.70, 1.67, z) * S.smooth(1.52, 1.54, z) + .10
    for k, c, s in ((1, (.0315, .078, 1.640), (.019, .02, .012)), (.75, (0, .095, 1.573), (.028, .02, .012)), (.95, (0, .088, 1.5590), (.026, .02, .0062)), (.80, (0, .100, 1.602), (.018, .02, .012)), (.35, (0, .09, 1.63), (.012, .02, .03)), (.42, (.030, .08, 1.661), (.024, .02, .008)), (.80, (.080, -.011, 1.622), (.016, .022, .036)), EAR): w = np.maximum(w, k * g(c, s))
    return np.where((z > 1.700) | ((y < -.02) & (x < .06)), .04, w)
def light_mesh(count=2860):
    P, F = sculpt(.0013); o = mesh_of(P, F)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 1.462), plane_no=(0, 0, -1), clear_outer=True)
    parts = sorted(({v for v in c} for c in pieces(bm)), key=len); [bmesh.ops.delete(bm, geom=list(c), context='VERTS') for c in parts[:-1]]; bm.to_mesh(o.data); bm.free()
    w = importance(points(o)); g = o.vertex_groups.new(name='keep')
    for i, k in enumerate(w): g.add([i], float(k), 'REPLACE')
    m = o.modifiers.new('t', 'TRIANGULATE'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = count / (2 * len(w)); m.vertex_group = 'keep'; m.invert_vertex_group = OPT.get('inv', '1') == '1'; m.vertex_group_factor = float(OPT.get('vf', 6)); m.use_symmetry = True; m.symmetry_axis = 'X'; m.use_collapse_triangulate = True; apply(o); tidy(o)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); put(o, settle(points(o), 2, .0004)); log('light head', tris(o), 'triangles,', len(wrong(o)), 'facing the wrong way'); return o
def wrong(o, least=.35):
    """Triangles that face away from the skin they stand for: they show as dark spikes."""
    P = points(o); F = np.array([p.vertices[:] for p in o.data.polygons]); a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; n = np.cross(b - a, c - a); n = n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]; return np.nonzero((n * grad((a + b + c) / 3)[1]).sum(1) < least)[0]
def tidy(o):
    for k in range(12):
        bad = wrong(o); bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
        if not k: bmesh.ops.dissolve_degenerate(bm, dist=.0002, edges=bm.edges[:]); bmesh.ops.beautify_fill(bm, faces=bm.faces[:], edges=[e for e in bm.edges if e.is_manifold], method='ANGLE')
        elif not len(bad): bm.free(); break
        else:      # pull the corners of what is left towards their neighbours, then turn the edges again
            vs = {v for i in bad for v in bm.faces[i].verts if not v.is_boundary}; bmesh.ops.smooth_vert(bm, verts=list(vs), factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True); fs = {f for v in vs for f in v.link_faces}; bmesh.ops.beautify_fill(bm, faces=list(fs), edges=[e for e in {e for f in fs for e in f.edges} if e.is_manifold], method='ANGLE')
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3]); bm.to_mesh(o.data); bm.free(); put(o, settle(points(o), 1, .0004))
    log('tidied', len(wrong(o)), 'left')
    # Near the eyes no edge may cut a corner: the eyeball would show through the lid. Such an edge gets a point more, on the skin.
    for k in range(5):
        bm = bmesh.new(); bm.from_mesh(o.data); E = [e for e in bm.edges if not e.is_boundary]; A, C = (np.array([e.verts[j].co[:] for e in E]) for j in (0, 1)); M = (A + C) / 2; d = S.field(*M.T); near = (np.abs(np.abs(M[:, 0]) - .0315) < .021) & (np.abs(M[:, 2] - 1.6445) < .0165) & (M[:, 1] > .056)
        cut = [E[i] for i in np.nonzero(near & (d < -.00045))[0]]
        if cut: bmesh.ops.subdivide_edges(bm, edges=cut, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        bm.to_mesh(o.data); bm.free(); put(o, settle(points(o), 2, .0010)); log('lids: split', len(cut), 'edges, now', len(o.data.polygons), 'triangles')
        if not cut: break
def pieces(bm):
    seen = set()
    for v in bm.verts:
        if v in seen: continue
        c, todo = {v}, [v]
        while todo:
            for e in todo.pop().link_edges:
                for q in e.verts:
                    if q not in c: c.add(q); todo.append(q)
        seen |= c; yield c

def lay_out(o):
    """Seams: up the back of the head and round each ear. Then the face is enlarged, because nobody looks at the neck."""
    me = o.data; P = points(o); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; s = S.Space(*P.T); isear = (S.field(*P.T, ears=False) > .0022) & (x > .055) & (y < .03) & (z > 1.585) & (z < 1.665)
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.edges.ensure_lookup_table()
    earf = {f for f in bm.faces if sum(isear[v.index] for v in f.verts) >= 2}
    if 'earseam' in ARGS:
        for e in bm.edges: e.seam = len(e.link_faces) == 2 and (e.link_faces[0] in earf) != (e.link_faces[1] in earf)
    # shortest way up the back, along edges close to the middle
    import heapq
    start = min((v for v in bm.verts if v.is_boundary and v.co.y < -.05), key=lambda v: abs(v.co.x)); end = min(bm.verts, key=lambda v: (v.co - Vector((0, .010, 1.767))).length); best = {start: 0}; came = {}; Q = [(0, start.index)]
    while Q:
        d, i = heapq.heappop(Q); v = bm.verts[i]
        if v is end: break
        for e in v.link_edges:
            q = e.other_vert(v); c = d + e.calc_length() * (1 + 60 * (abs(q.co.x) + abs(v.co.x)) / .1) + (9 if q.co.y > .012 else 0)
            if c < best.get(q, 1e9): best[q] = c; came[q] = (v, e); heapq.heappush(Q, (c, q.index))
    v = end
    while v is not start: v, e = came[v]; e.seam = True
    bm.to_mesh(me); bm.free()
    if not me.uv_layers: me.uv_layers.new(name='uv')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='MINIMUM_STRETCH', iterations=80, fill_holes=True); bpy.ops.object.mode_set(mode='OBJECT')
    n = len(me.loops); uv = np.zeros(n * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2).astype(np.float64); lv = np.zeros(n, np.int32); me.loops.foreach_get('vertex_index', lv)
    groups = sorted((np.array([l for p in g for l in me.polygons[p].loop_indices]) for g in islands(me)), key=len, reverse=True); g = groups[0]
    nose = lv[g] == np.argmin(np.linalg.norm(P - (0, .098, 1.612), axis=1)); mid = uv[g][nose].mean(0); q = uv[g] - mid
    top = lv[g] == np.argmin(np.linalg.norm(P - (0, .085, 1.700), axis=1)); d = uv[g][top].mean(0) - mid; k = math.atan2(d[0], d[1]); c, m = math.cos(k), math.sin(k); q = np.stack([q[:, 0] * c - q[:, 1] * m, q[:, 0] * m + q[:, 1] * c], 1)      # forehead up
    # left to right as on the picture: his right side (x > 0) at u > 0
    side = lv[g] == np.argmin(np.linalg.norm(P - (.05, .05, 1.60), axis=1));
    if q[side].mean(0)[0] < 0: q[:, 0] *= -1
    r = np.linalg.norm(q, axis=1); K = 3.6 / r.max(); f = np.arcsinh(K * r) / np.maximum(r, 1e-9); q = q * f[:, None]; q -= (q.max(0) + q.min(0)) / 2; span = q.max(0) - q.min(0)
    lo, hi = np.array((.012, 0 + .012)), np.array((.988, .988)); uv[g] = (q / span) * (hi - lo) * np.array((1, 1)) + (lo + hi) / 2
    log('texture islands', [len(x) // 3 for x in groups[:6]])
    # ears go into the two emptiest corners
    A = np.zeros((128, 128), bool); T = uv[g].reshape(-1, 3, 2)
    for t in T: x0, y0 = np.maximum((t.min(0) * 128).astype(int) - 1, 0); x1, y1 = (t.max(0) * 128).astype(int) + 2; A[y0:y1, x0:x1] = True
    A[:int((0 + .012) * 128) + 1] = True; A[:, :1] = A[:, -1:] = A[-1:] = True; done = []
    for h in groups[1:]:
        t = uv[h] - uv[h].min(0); size = t.max(0)
        if len(h) < 60:      # a stray triangle gets the colour of its lowest corner, and no place of its own to paint on
            k = [l for l in sorted(h, key=lambda l: P[lv[l], 2]) if (lv[g] == lv[l]).any()]; uv[h] = uv[g[lv[g] == lv[k[0]]][0]] if k else (.004, .006)
            continue
        b = None
        for w in range(40, 6, -1):
            hh = max(4, int(math.ceil(w * size[1] / size[0]))); C = np.pad(A.astype(np.int32).cumsum(0).cumsum(1), ((1, 0), (1, 0))); Z = C[hh:, w:] - C[:-hh, w:] - C[hh:, :-w] + C[:-hh, :-w]; ok = np.argwhere(Z == 0)
            if len(ok): b = (*ok[0], w, hh); break
        if b: j, i, w, hh = b; uv[h] = (np.array((i + .5, j + .5)) + t / size * np.array((w - 1, hh - 1))) / 128; A[j:j + hh, i:i + w] = True; done.append(w)
    log('ears', done); me.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel()); return o

def eye_parts():
    """Front halves of the eyeballs and the lashes, in the neutral head's place. -> name, points, faces, extra values"""
    out = []
    for s in (1, -1):
        P, F = [], []; n, m = 14, 6
        for j in range(m + 1):
            q = math.radians(96) * j / m
            for i in range(n): a = 2 * math.pi * i / n; P.append((math.sin(q) * math.cos(a), math.cos(q), math.sin(q) * math.sin(a)))
        for j in range(m):
            for i in range(n):
                a, b, c, d = j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i; F += [(a, b, c), (a, c, d)] if j else [(a, c, d)]
        P = np.array(P); out.append(('eye', S.EYE * (s, 1, 1) + P * S.R, F, P))
        for upper in (True, False):
            L, G, U = [], [], []; k = 12 if upper else 9; v0, v1 = J.LASH if upper else J.LOW
            for i in range(k + 1):
                a = math.radians((-52 + 116 * i / k) if upper else (-38 + 98 * i / k)); u, w = (float(x) for x in S.margins(np.array(a))); l = (.0066 if upper else .0036) * (1 - .35 * abs(2 * i / k - 1.2) ** 2)
                for t, rise in ((0, 0), (.5, .06), (1, .46)) if upper else ((0, 0), (1, -.42)):
                    r = S.R + S.LID * .75 + l * t; e = (u + .01 if upper else w - .015) + rise * l / S.R * .95 - (.03 * t if upper else 0); L.append((s * (S.EYE[0] + math.sin(a) * math.cos(e) * r), S.EYE[1] + math.cos(a) * math.cos(e) * r, S.EYE[2] + math.sin(e) * r)); U.append((.004 + .992 * i / k, 1 - (v0 + .001 + (v1 - v0 - .002) * t)))
            q = 3 if upper else 2
            for i in range(k):
                for t in range(q - 1): a, b, c, d = i * q + t, i * q + t + 1, (i + 1) * q + t + 1, (i + 1) * q + t; G += [(a, c, b), (a, d, c)] if s > 0 else [(a, b, c), (a, c, d)]
            out.append(('lash', np.array(L), G, np.array(U)))
    return out

def face_values(P):
    """How far each point turns about the eye when the lid shuts (radians), how far the lower lid lifts, how much brow and jaw move."""
    a, e, r = S.eye_angles(*P.T); u, l = S.margins(a); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; sm = S.smooth
    near = sm(S.R + .0075, S.R + .0040, r) * (np.abs(a) < math.radians(80)); gap = np.maximum(u - l, 0); up = near * gap * .84 * sm(math.radians(30), math.radians(3), e - u) * (e > (u + l) / 2); lo = near * gap * .16 * sm(math.radians(26), math.radians(2), l - e) * (e <= (u + l) / 2)
    g = lambda c, s: np.exp(-(((x - c[0]) / s[0]) ** 2 + ((y - c[1]) / s[1]) ** 2 + ((z - c[2]) / s[2]) ** 2)); brow = g((.016, .085, 1.6605), (.018, .03, .0085)); jaw = g((.058, .018, 1.585), (.02, .024, .018)); return np.stack([up, lo, brow, jaw], 1)

# ---------- pictures: every dot knows which point of the head it shows ----------
def raster(uv, size):
    """uv: (faces, 3, 2) -> face number (or -1) and the three weights for every dot."""
    face = np.full((size, size), -1, np.int32); W = np.zeros((size, size, 3), np.float32); near = np.full((size, size), -9., np.float32)
    for k, t in enumerate(uv * size):
        d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[1, 1] - t[0, 1]) * (t[2, 0] - t[0, 0])
        if abs(d) < 1e-9: continue
        m = 4; x0, y0 = np.maximum(np.floor(t.min(0)).astype(int) - m, 0); x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int) + m, size)
        X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); b = ((X - t[0, 0]) * (t[2, 1] - t[0, 1]) - (Y - t[0, 1]) * (t[2, 0] - t[0, 0])) / d; c = ((t[1, 0] - t[0, 0]) * (Y - t[0, 1]) - (t[1, 1] - t[0, 1]) * (X - t[0, 0])) / d; a = 1 - b - c
        L = np.linalg.norm(t[[2, 0, 1]] - t[[1, 2, 0]], axis=1); D = np.minimum(np.minimum(a * abs(d) / L[0], b * abs(d) / L[1]), c * abs(d) / L[2])      # distance inside the triangle, in dots
        q = near[y0:y1, x0:x1]; take = (D > -m) & (D > q) & ((q < 0) | (D >= 0)); q[take] = D[take]; face[y0:y1, x0:x1][take] = k; w = np.stack([a, b, c], -1); w = np.clip(w, 0, None); w /= w.sum(-1, keepdims=True); W[y0:y1, x0:x1][take] = w[take]
    return face, W

def tangents(o):
    me = o.data; me.calc_tangents(uvmap=me.uv_layers[0].name); n = len(me.loops); a = lambda k, m: (lambda v: (me.loops.foreach_get(k, v), v.reshape(-1, m) if m > 1 else v)[1])(np.zeros(n * m, np.float32)); T, N, s = a('tangent', 3), a('normal', 3), a('bitangent_sign', 1); me.free_tangents(); return T.reshape(-1, 3, 3), N.reshape(-1, 3, 3), s.reshape(-1, 3)

def picture(o, base, person, size, face, W, G, n0, shade, off):
    """Colour and normal picture of one person. base: the neutral light mesh's points; G: exact points of the neutral surface, n0 its normals."""
    ok = face >= 0; f = face[ok]; w = W[ok][:, :, None]; T, N, sg = tangents(o); t = (T[f] * w).sum(1); n = (N[f] * w).sum(1); b = (np.cross(N, T) * sg[:, :, None])[f]; b = (b * w).sum(1)
    n /= np.linalg.norm(n, axis=1, keepdims=True); t1 = np.cross(n0, np.where(np.abs(n0[:, 2:3]) < .8, (0, 0, 1.), (1., 0, 0))); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(n0, t1); h = .00022
    # the true surface of this person: bend the neutral one, add hair and wrinkles, and see which way it faces
    at = lambda q: person.bend(q); rel = person.relief; p0 = at(G); a, c = at(G + t1 * h) - p0, at(G + t2 * h) - p0; m = np.cross(a, c); m /= np.linalg.norm(m, axis=1, keepdims=True); h0 = rel(G); a = a + m * (rel(G + t1 * h) - h0)[:, None]; c = c + m * (rel(G + t2 * h) - h0)[:, None]; m = np.cross(a, c); m /= np.linalg.norm(m, axis=1, keepdims=True)
    m = m + (n - m) * off[:, None]; m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-6)
    # in the light mesh's own terms, the way the graphics card will undo it
    M = np.stack([t, b, n], 2); v = np.linalg.solve(M, m[:, :, None])[:, :, 0]; v /= np.linalg.norm(v, axis=1, keepdims=True); v[:, 2] = np.maximum(v[:, 2], .25)
    col, rough = person.paint(G, n0, shade); C = np.zeros((size, size, 3), np.float32); C[:] = person.skin; X = np.zeros((size, size, 3), np.float32); X[:] = (.5, .5, .55); C[ok] = np.clip(col, 0, 1); v = v / np.linalg.norm(v, axis=1, keepdims=True); X[ok] = np.stack([v[:, 0] * .5 + .5, v[:, 1] * .5 + .5, rough], 1)
    return C, X

def tone(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - .055)
def save_pair(cols, nors, size, name='head'):
    n = len(cols); wide = min(3, n) if n > 1 else 1; high = math.ceil(n / wide); os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
    for kind, L in (('color', cols), ('normal', nors)):
        A = np.ones((high * size, wide * size, 4), np.float32)
        for i, c in enumerate(L): j, k = divmod(i, wide); A[j * size:(j + 1) * size, k * size:(k + 1) * size, :3] = tone(c) if kind == 'color' else c
        img = bpy.data.images.new(kind, wide * size, high * size, alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'; img.pixels.foreach_set(A[::-1].ravel()); save_image(img, os.path.join(HERE, 'out', f'{name}-{kind}.png'))   # glTF counts from the top
    return wide, high

def save_sheet(size=1024):
    A = np.ones((size, size, 4), np.float32); A[..., :3] = J.sheet(size); img = bpy.data.images.new('strands', size, size, alpha=False, float_buffer=False); img.colorspace_settings.name = 'Non-Color'; img.pixels.foreach_set(A[::-1].ravel()); save_image(img, os.path.join(HERE, 'out', 'head-hair.png')); log('strands drawn')

def make(size, who):
    if 'cut' in ARGS or not os.path.exists(CACHE):
        o = lay_out(light_mesh(int(OPT.get('count', 2860)))); me = o.data; F = np.array([p.vertices[:] for p in me.polygons]); uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); np.savez(CACHE, P=points(o), F=F, uv=uv.reshape(-1, 3, 2)); bpy.data.objects.remove(o)
    Z = np.load(CACHE); P, F, uv = Z['P'], Z['F'], Z['uv']; face, W = raster(uv, size); ok = face >= 0; log('picture covers %d%%' % (100 * ok.mean()))
    exact = CACHE.replace('light', f'surface{size}')
    if os.path.exists(exact) and os.path.getmtime(exact) > os.path.getmtime(CACHE): E = np.load(exact); G, n0, shade = E['G'], E['n0'], E['shade']
    else:
        G = (P[F[face[ok]]] * W[ok][:, :, None]).sum(1); G = settle(G, 7, .0010); _, n0 = grad(G); shade = np.ones(len(G))
        for d, k in ((.003, .22), (.008, .26), (.018, .30), (.036, .24)): q = G + n0 * d; shade -= k * np.clip(1 - S.field(*q.T) / d, 0, 1)
        np.savez(exact, G=G, n0=n0, shade=shade)
    # where the light mesh spans a narrow gap (under the earlobe) it stands off the skin: no deep shade there, and its own direction
    off = S.smooth(.0010, .0018, np.abs(S.field(*(P[F[face[ok]]] * W[ok][:, :, None]).sum(1).T))) * (np.abs(G[:, 0]) > .060) * (np.abs(G[:, 2] - 1.595) < .012) * (np.abs(G[:, 1] + .015) < .020); shade = np.maximum(shade, .82 * off)
    log('surface found'); parts = eye_parts(); val = face_values(P); cols, nors, objs = [], [], []; people = [H.PEOPLE[i] for i in who]; n = len(people); wide = min(3, n) if n > 1 else 1; high = math.ceil(n / wide)
    for i, h in enumerate(people):
        o = mesh_of(h.bend(P), F, f'f{i}', 'skin'); o.data.uv_layers.new(name='uv'); o.data.uv_layers[0].data.foreach_set('uv', tile(uv.reshape(-1, 2), i, wide, high).astype(np.float32).ravel()); c, x = picture(o, P, h, size, face, W, G, n0, np.clip(shade, 0, 1), off); cols.append(c); nors.append(x); log('painted', h.name)
        extra(o, val, thin(P), raw=True); L = [o]
        for kind, p, f, e in parts:
            q = h.bend_eye(p, kind); g = mesh_of(q, f, kind, kind); g.data.uv_layers.new(name='uv'); vi = np.array([v for t in f for v in t])
            if kind == 'lash': g.data.uv_layers[0].data.foreach_set('uv', e[vi].astype(np.float32).ravel()); extra(g, face_values_lash(p), None)
            else: extra(g, np.repeat(np.array([[math.radians(h.lids[0]), math.radians(h.lids[1]), h.k.get('dark_lid', .5), 0]]), len(p), 0), e)
            L.append(g)
        hp, hn, hu, hf, hc, hr, ht = J.grow(h, P, F, i); v = face_values(hr) * (0, 0, 1, 1); v[:, 0] = ht; L.append(hair_mesh(h.bend(hp), hn, hu, hf, hc, v)); z = hr[:, 2][hf[:, 0]]; log(h.name, 'hair', len(hf), 'triangles, below the hat', int((hp[hf][:, :, 2].min(1) < 1.700).sum()))
        core = h.core()
        if core: L.append(hair_mesh(core[0], None, core[1], core[2], np.repeat(H.lin(h.hair)[None], len(core[0]), 0), np.zeros((len(core[0]), 4)), 'bun'))
        o = join(L, f'f{i}'); objs.append(o)
    save_pair(cols, nors, size); save_sheet(); bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    write('head.glb', objs)
    # the light version: far away and in the shadow map. No lashes, few triangles, the same pictures
    small = []
    for o in objs:
        o.select_set(False); c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); name = o.name; o.name = name + '-full'; c.name = name; k = [i for i, m in enumerate(c.data.materials) if m.name.startswith(('lash', 'hair'))]
        bm = bmesh.new(); bm.from_mesh(c.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in k], context='FACES'); bm.to_mesh(c.data); bm.free()
        m = c.modifiers.new('d', 'DECIMATE'); m.ratio = int(OPT.get('lite', 640)) / tris(c); m.use_collapse_triangulate = True; bpy.context.view_layer.objects.active = c; c.select_set(True); bpy.ops.object.modifier_apply(modifier='d'); small.append(c)
    write('head-lite.glb', small)
def write(name, objs):
    from head_squeeze import squeeze
    path = os.path.join(os.path.join(HERE, 'out') if 'hold' in ARGS else OUT, name); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_tangents=True, export_attributes=True, export_image_format='NONE', export_yup=True, export_animations=False, export_skins=False); squeeze(path); log('saved', name, os.path.getsize(path) // 1024, 'kB', [tris(o) for o in objs])
def tile(uv, i, wide, high): j, k = divmod(i, wide); return np.stack([(uv[:, 0] + k) / wide, 1 - (j + uv[:, 1] * 1.0) / high], 1)      # Blender's v runs up, the exporter turns it
def face_values_lash(P):
    v = face_values(P); a, e, r = S.eye_angles(*P.T); u, l = S.margins(a); v[:] = 0; top = e.mean() > np.mean((u + l) / 2); v[:, 0 if top else 1] = np.maximum(u - l, 0) * (.84 if top else .16); return v
def thin(P):
    """Where light shines through: ears, the wings of the nose."""
    s = S.Space(*P.T); ear = S.smooth(.0024, .0004, np.where((s.x > .055) & (s.y < .03), S.ear(s), .02)) * S.smooth(1.600, 1.612, s.z); g = np.exp(-(((s.x - .0125) / .005) ** 2 + ((s.y - .094) / .010) ** 2 + ((s.z - 1.6005) / .006) ** 2)); return np.stack([np.maximum(ear, .7 * g), 0 * s.x, 0 * s.x], 1)
def hair_mesh(P, N, U, F, C, val, kind='hair'):
    o = mesh_of(P, F, kind, kind); o.data.uv_layers.new(name='uv'); vi = F.ravel(); o.data.uv_layers[0].data.foreach_set('uv', np.stack([U[vi, 0], 1 - U[vi, 1]], 1).astype(np.float32).ravel()); extra(o, val, C, raw=True)
    if N is not None: o.data.normals_split_custom_set_from_vertices(N.tolist())
    return o
def extra(o, val, eye, raw=False):
    """val: four numbers for the shader; eye: direction seen from the eyeball's centre, in the game's axes."""
    me = o.data; n = len(me.vertices); a = me.attributes.new('_FACE', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.asarray(val, np.float32).ravel()); b = me.attributes.new('_EYE', 'FLOAT_VECTOR', 'POINT'); e = np.zeros((n, 3), np.float32) if eye is None else np.asarray(eye, np.float32) if raw else np.stack([eye[:, 0], eye[:, 2], -eye[:, 1]], 1).astype(np.float32); b.data.foreach_set('vector', e.ravel())

if __name__ == '__main__':
    s = reset(); s.unit_settings.scale_length = 1
    if 'make' in ARGS: make(int(OPT.get('size', 1024)), [int(x) for x in OPT['who'].split(',')] if 'who' in OPT else range(len(H.PEOPLE)))
    if 'clay' in OPT:
        import look as K
        look('skin', 0xb98a72, .55, 0); look('eye', 0xe8e4de, .15, 0); h = H.PEOPLE[int(OPT['who'])] if 'who' in OPT else None
        P, F = sculpt(float(OPT.get('step', .0014))); mesh_of(h.bend(P) if h else P, F, mat='skin')
        for s in (1, -1):
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1, matrix=Matrix.Rotation(math.radians(90), 4, 'X')); q = np.array([v.co[:] for v in bm.verts]) * S.R + S.EYE * (s, 1, 1); q = h.bend_eye(q, 'eye') if h else q
            for v, c in zip(bm.verts, q): v.co = c
            o = new_obj(bm, 'eye'); smooth = [True] * len(o.data.polygons); o.data.polygons.foreach_set('use_smooth', smooth)
        nt = bpy.data.materials['eye'].node_tree; geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Normal'], sep.inputs[0]); r = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(sep.outputs['Y'], r.inputs[0])
        e = r.color_ramp.elements; e[0].position = .872; e[0].color = (.80, .77, .73, 1); e[1].position = .884; e[1].color = (.10, .06, .035, 1); n = e.new(.972); n.color = (.14, .085, .05, 1); n = e.new(.978); n.color = (.004, .004, .004, 1); nt.links.new(r.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
        K.clay(OPT.get('name', 'headtest'), OPT['clay'].split(','), (760, 960), 40, None, tuple(float(x) for x in OPT.get('at', '0,.01,1.625').split(',')), float(OPT.get('dist', 1.0)), float(OPT.get('lens', 85)))
