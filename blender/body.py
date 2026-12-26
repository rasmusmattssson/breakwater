# The body under the clothes, and clothes made by simulating cloth over it. Metres; X right, Y forward, Z up.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import numpy as np

V = Vector
def G(x, y, z): return V((x, -z, y))          # the game's coordinates (y up, -z forward) to Blender's
ARM_U = V((.50, .42, -.76)).normalized(); ARM_F = V((.28, .73, -.62)).normalized()
SH = G(.185, 1.415, .015); EL = SH + ARM_U * .285; WR = EL + ARM_F * .262
HIP = G(.095, .93, .005); KN = G(.106, .5, -.004); AN = G(.114, .095, .022)
mir = lambda p: V((-p.x, p.y, p.z))

def cone(a, ra, b, rb, sub=3):
    """Two balls and everything between them."""
    bm = bmesh.new()
    for p, r in ((a, ra), (b, rb)): bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=Matrix.Translation(p))
    r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=list({g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
    return new_obj(bm, None)
def ball(p, rx, ry=None, rz=None, rot=None, sub=4):
    bm = bmesh.new(); M = Matrix.Translation(p) @ (Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() if rot else Matrix()) @ Matrix.Diagonal((rx, ry or rx, rz or rx, 1))
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1, matrix=M); return new_obj(bm, None)

TORSO = [(1.0, .160, .110, .108, .004, 2.3), (1.06, .153, .110, .100, .004, 2.3), (1.13, .153, .112, .098, .004, 2.3), (1.2, .163, .120, .106, .004, 2.4), (1.28, .175, .127, .117, .005, 2.5), (1.345, .180, .126, .124, .006, 2.5), (1.4, .176, .114, .122, .008, 2.4), (1.44, .158, .095, .110, .010, 2.2), (1.47, .120, .078, .092, .012, 2.0), (1.497, .075, .068, .076, .012, 2.0)]
def torso_at(y):
    y = max(TORSO[0][0], min(TORSO[-1][0], y))
    for a, b in zip(TORSO, TORSO[1:]):
        if y <= b[0]: t = (y - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t) * .5 + t * .5; return [p + (q - p) * t for p, q in zip(a, b)]
def on_torso(y, a, off=0, power=None):
    """Point on the torso at height y, angle a (0 front, + his right), pushed out by off."""
    _, s, f, b, cz, p = torso_at(y); e = 2 / (power or p); sn, cs = math.sin(a), math.cos(a)
    return V((math.copysign(abs(sn) ** e, sn) * (s + off), math.copysign(abs(cs) ** e, cs) * ((f if cs > 0 else b) + off) - cz, y))
def torso_loft(ys, off, n=48, mat=None):
    return loft([[on_torso(y, -math.pi + 2 * math.pi * i / n, off(y) if callable(off) else off) for i in range(n)] for y in ys], mat)

def remesh(o, size, smooth=0, factor=.5):
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size; m.adaptivity = 0; apply(o)
    if smooth: m = o.modifiers.new('s', 'SMOOTH'); m.factor = factor; m.iterations = smooth; apply(o)
    return o

def both(fn): return [fn(lambda p: p), fn(mir)]
def leg(g=0):
    """One leg and hip, g thicker than skin."""
    def f(m):
        return [cone(m(V((.088, -.004, .915))), .092 + g, m(V((.102, .004, .70))), .076 + g), cone(m(V((.102, .004, .70))), .076 + g, m(V((.106, .004, .53))), .056 + g), cone(m(V((.106, .010, .52))), .053 + g, m(V((.106, .006, .47))), .051 + g),
                cone(m(V((.107, -.006, .47))), .050 + g, m(V((.110, -.020, .34))), .055 + g), cone(m(V((.110, -.020, .34))), .055 + g, m(V((.114, -.021, .10))), .036 + g), ball(m(V((.075, -.050, .925))), .088 + g, .080 + g, .095 + g)]
    return [o for s in both(f) for o in s]
def arm(g=0):
    def f(m):
        e2 = EL + ARM_F * .075
        return [ball(m(SH + V((-.012, .0, -.012))), .066 + g), cone(m(SH + V((-.006, 0, -.004))), .060 + g, m(SH + ARM_U * .13), .050 + g), cone(m(SH + ARM_U * .13), .050 + g, m(EL), .041 + g), cone(m(EL), .042 + g, m(e2), .045 + g), cone(m(e2), .045 + g, m(WR), .029 + g), cone(m(V((.08, -.012, 1.43))), .055 + g, m(SH), .058 + g)]
    return [o for s in both(f) for o in s]

def hide(o): o.hide_render = True; o.hide_set(True); return o

GRIP = [12]
def simulate(o, body, rest, pinned, frames=36, bend=1.0, gravity=1.0, thick=.004, name=''):
    """Cloth: starts as it is, wants to be as large as rest(point), and is held where pinned(point) is 1."""
    n = len(o.data.vertices); co = np.zeros(n * 3); o.data.vertices.foreach_get('co', co); P = [V(c) for c in co.reshape(-1, 3)]
    o.shape_key_add(name='Basis'); k = o.shape_key_add(name='rest')
    for i, p in enumerate(P): k.data[i].co = rest(p)
    k.value = 0
    g = o.vertex_groups.new(name='pin')
    for i, p in enumerate(P):
        w = pinned(p)
        if w > 0: g.add([i], w, 'REPLACE')
    c = body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = thick; body.collision.cloth_friction = GRIP[0]
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings
    s.quality = 7; s.mass = .3; s.air_damping = 2; s.tension_stiffness = 18; s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = bend; s.bending_damping = 1; s.tension_damping = 8; s.compression_damping = 8
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.rest_shape_key = k; s.effector_weights.gravity = gravity
    q = m.collision_settings; q.collision_quality = 3; q.distance_min = .003; q.use_self_collision = True; q.self_distance_min = .003; q.self_friction = 5
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.shape_key_clear(); o.modifiers.clear(); o.vertex_groups.clear(); o.data = me; body.modifiers.remove(c); sc.frame_set(1)
    log('cloth', name, n, 'points'); return o

def trim(o, keep):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context='VERTS'); bm.to_mesh(o.data); bm.free(); return o

def smooth01(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def along_arm(p):
    """Side, distance from the shoulder along the arm, and offset from the bone."""
    s = 1 if p.x > 0 else -1; q = V((abs(p.x), p.y, p.z)); a = (q - SH).dot(ARM_U)
    if a <= .285: b = (q - EL).dot(ARM_F); 
    f = (q - EL).dot(ARM_F)
    if f > 0 and (a > .285 or f > (.285 - a)): return s, .285 + f, q - (EL + ARM_F * f)
    return s, a, q - (SH + ARM_U * a)
def arm_point(s): return SH + ARM_U * s if s < .285 else EL + ARM_F * (s - .285)

def make_body():
    b = join(leg() + arm() + [torso_loft([1.0, 1.04, 1.1, 1.16, 1.22, 1.28, 1.34, 1.39, 1.43, 1.46, 1.49], -.012), ball(V((0, -.006, .965)), .150, .098, .085), cone(V((0, -.014, 1.44)), .060, V((0, -.002, 1.56)), .056)], 'body')
    return remesh(b, .011, 3)

# how the clothes are cut and how stiff the fabric is:  blender -b --factory-startup -P blender/body.py -- part=trousers | part=shirt
CUTS = {'trousers': dict(bend=4.0, length=1.22, width=1.14, gap=.018, voxel=.0095, frames=56, grip=1.5), 'shirt': dict(bend=22.0, length=1.24, width=1.12, gap=.022, voxel=.0105, frames=50, grip=1.5)}

def make_trousers(body, c):
    g = c['gap']
    o = join(leg(g) + [ball(V((0, -.006, .965)), .150 + .012, .098 + .012, .085 + .012), torso_loft([.97, 1.0, 1.04, 1.075], lambda y: -.002)], 'trousers'); remesh(o, c['voxel'], 6)
    trim(o, lambda p: .222 < p.z < 1.055)
    # snug at the waist and where the leg goes into the boot
    for v in o.data.vertices:
        p = v.co; s = 1 if p.x > 0 else -1; t = 1 - smooth01(.225, .30, p.z); a = V((s * .113, -.021, p.z)); d = p - a; v.co = a + d * (1 - .22 * t)
    def rest(p):
        if p.z > .93: return p
        s = 1 if p.x > 0 else -1; t = (.93 - p.z); cx = s * (.095 + (.114 - .095) * min(1, t / .8)); cy = -.004 - .016 * smooth01(.3, .7, t); w = smooth01(0, .15, t)
        k = 1 + (c['width'] - 1) * w; return V((cx + (p.x - cx) * k, cy + (p.y - cy) * k, .93 - t * (1 + (c['length'] - 1) * w)))
    return simulate(o, body, rest, lambda p: max(smooth01(.955, .985, p.z), 1 - smooth01(.235, .250, p.z)), c['frames'], c['bend'], 1.0, name='trousers')

def make_shirt(body, c):
    g = c['gap'] - .004
    o = join(arm(g) + [torso_loft([.985, 1.0, 1.04, 1.1, 1.16, 1.22, 1.28, 1.34, 1.39, 1.43, 1.46, 1.49, 1.515], .001), cone(V((0, -.012, 1.44)), .068, V((0, -.004, 1.53)), .066)], 'shirt'); remesh(o, c['voxel'] * .9, 5)
    isarm = lambda p, a, off: smooth01(.12, .17, abs(p.x)) * smooth01(-.01, .07, a) * (1 - smooth01(.10, .13, off.length))
    trim(o, lambda p: .99 < p.z < 1.512 and (along_arm(p)[1] < .530 or abs(p.x) < .19))
    for v in o.data.vertices:   # cuffs
        s, a, off = along_arm(v.co)
        if a > .43: q = arm_point(a) + off * (1 - .26 * smooth01(.43, .51, a)); v.co = V((q.x * s, q.y, q.z))
    def rest(p):
        s, a, off = along_arm(p); w = isarm(p, a, off)
        if w <= 0: return p
        q = arm_point(a) + ARM_F * 0 + off * (1 + (c['width'] - 1) * w); ext = (c['length'] - 1) * max(0, a); q = q + (ARM_U if a < .285 else ARM_F) * ext * w; return V((q.x * s, q.y, q.z))
    def pin(p):
        _, a, off = along_arm(p); return max(1 - smooth01(.0, .35, isarm(p, a, off)), smooth01(.505, .518, a))
    return simulate(o, body, rest, pin, c['frames'], c['bend'] * .7, .8, name='shirt')

if __name__ == '__main__':
    A = dict(a.split('=') for a in sys.argv[sys.argv.index('--') + 1:]); part = A.pop('part'); tag = A.pop('tag', ''); c = {**CUTS[part], **{k: (int if k == 'frames' else float)(v) for k, v in A.items()}}
    s = reset(); s.unit_settings.scale_length = 1; s.gravity = (0, 0, -9.8)
    GRIP[0] = c['grip']; b = make_body(); o = (make_trousers if part == 'trousers' else make_shirt)(b, c)
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; apply(o); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); log(part, len(o.data.vertices))
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'out', f'{part}{tag}.blend'))
