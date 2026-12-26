# The jacket sleeve, made by simulating cloth over an arm.   blender -b --factory-startup -P blender/hands_sleeve.py -- [length=1.3 width=1.1 bend=20 frames=60 tag=x clay=eye,thumb]
# Hand space as in hands_shape.py: the forearm runs along +Z from the wrist, the elbow is bent 40 degrees towards the palm side.
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hands import *

ELBOW, BEND = .265, math.radians(40); UP = np.array([0, -math.sin(BEND), math.cos(BEND)]); Z0, S1 = .050, .435
def axis(s):
    """Point and frame of the arm's centre line, s metres from the wrist, bent smoothly round the elbow."""
    s = np.asarray(s, float); r = .055; a = np.clip((s - ELBOW + r) / (2 * r), 0, 1); th = BEND * (a * a * (3 - 2 * a)); p = np.zeros((len(s), 3)); g = np.linspace(0, .6, 1201); ga = np.clip((g - ELBOW + r) / (2 * r), 0, 1); gt = BEND * (ga * ga * (3 - 2 * ga)); cy = np.r_[0, np.cumsum(-np.sin(gt))[:-1]] * (g[1] - g[0]); cz = np.r_[0, np.cumsum(np.cos(gt))[:-1]] * (g[1] - g[0])
    p[:, 1] = np.interp(s, g, cy); p[:, 2] = np.interp(s, g, cz); t = np.stack([np.zeros(len(s)), -np.sin(th), np.cos(th)], 1); u = np.stack([np.zeros(len(s)), np.cos(th), np.sin(th)], 1); return p, t, u
def tube(s, a, rx, ry):
    p, t, u = axis(s); return p + np.stack([np.sin(a) * rx, np.zeros(len(s)), np.zeros(len(s))], 1) + u * (np.cos(a) * ry)[:, None]
SK_ = np.array([Z0, .10, .18, .265, .33, S1]); RX = np.array([.0355, .0405, .0475, .0540, .0580, .0620]); RY = np.array([.0300, .0355, .0435, .0520, .0570, .0610])
NU, NV = 76, 104
def grid(s0, s1, fx, fy, nu=NU, nv=NV):
    s, a = [q.ravel() for q in np.meshgrid(np.linspace(s0, s1, nv + 1), np.arange(nu) / nu * 2 * math.pi, indexing='ij')]; F = np.array([[j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i] for j in range(nv) for i in range(nu)]); return s, a, tube(s, a, np.interp(s, SK_, fx), np.interp(s, SK_, fy)), F
def simulate(c):
    """A sleeve that is too long hangs straight; then its ends are pushed together over the arm, and at last the elbow bends, so the cloth bunches up as on a real jacket."""
    s, a, P, F = grid(Z0, S1, RX, RY); rng = np.random.RandomState(3); L = c['length']; w = H.st(Z0, Z0 + .03, s) * H.st(S1, S1 - .03, s); sl = Z0 + (s - Z0) * L; k = 1 + (c['width'] - 1) * w
    X = np.stack([np.sin(a) * .045, np.cos(a) * .045, sl], 1); wob = 1 + c['wob'] * w * H.fbm(X * [1, 1, 1.6], 42, 5, 2); Q = np.stack([np.sin(a) * np.interp(s, SK_, RX) * k * wob, np.cos(a) * np.interp(s, SK_, RY) * k * wob, sl], 1)
    o = mesh('sleeve', Q, F[:, ::-1]); ax, ay = RX - c['gap'], RY - c['gap']; s2, _, B0, BF = grid(.02, .62, ax, ay, 40, 80); g, ang = [q.ravel() for q in np.meshgrid(np.linspace(.02, .62, 81), np.arange(40) / 40 * 2 * math.pi, indexing='ij')]
    straight = np.stack([np.sin(ang) * np.interp(g, SK_, ax), np.cos(ang) * np.interp(g, SK_, ay), g], 1); body = mesh('arm', straight, BF[:, ::-1]); n = int(c['frames']); n1, n2 = int(n * .5), int(n * .82); short = Q.copy(); short[:, 2] = s
    for ob, keys in ((o, (('push', short), ('bent', P))), (body, (('bent', B0),))):
        ob.shape_key_add(name='Basis')
        for name, to in keys:
            K = ob.shape_key_add(name=name); K.data.foreach_set('co', g2b(to).astype(np.float32).ravel())
            for f, v in ((2, 0), (n1, 1), (n2, 0)) if name == 'push' else ((n1, 0), (n2, 1)): K.value = v; K.keyframe_insert('value', frame=f)
    pin = np.maximum(H.st(Z0 + .010, Z0 + .002, s), H.st(S1 - .016, S1 - .004, s)); pin = np.maximum(pin, c['guide']); gr = o.vertex_groups.new(name='pin')      # a weak pull everywhere spreads the bunching along the arm
    for i in np.where(pin > 0)[0]: gr.add([int(i)], float(pin[i]), 'REPLACE')
    body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .002; body.collision.cloth_friction = c['grip']
    m = o.modifiers.new('cloth', 'CLOTH'); t = m.settings; t.quality = 6; t.mass = .3; t.air_damping = 2.5; t.tension_stiffness = t.compression_stiffness = c['stiff']; t.shear_stiffness = c['stiff'] * .15; t.bending_model = 'ANGULAR'; t.bending_stiffness = c['bend']; t.bending_damping = 1; t.tension_damping = t.compression_damping = 6
    t.vertex_group_mass = 'pin'; t.pin_stiffness = 1; t.effector_weights.gravity = c['gravity']; t.use_pressure = c['air'] > 0; t.uniform_pressure_force = c['air']; q = m.collision_settings; q.collision_quality = 3; q.distance_min = .002; q.use_self_collision = True; q.self_distance_min = .0015; q.self_friction = 5
    m.point_cache.frame_start = 1; m.point_cache.frame_end = n; sc = bpy.context.scene; sc.gravity = tuple(g2b([.0, -9.8, 0])); sc.frame_start = 1; sc.frame_end = n
    for f in range(1, n + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); o.modifiers.clear(); o.shape_key_clear(); o.vertex_groups.clear(); o.data = me; bpy.data.objects.remove(body)
    q = points(o); r = np.hypot(q[:, 0], q[:, 1])[(s > .12) & (s < .2)]; log('cloth', len(me.vertices), 'half width along the forearm %.1f to %.1f mm' % (r.min() * 1000, r.max() * 1000)); return o

if __name__ == '__main__':
    A = dict(a.split('=') for a in sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else {}; tag, cl = A.pop('tag', ''), A.pop('clay', ''); c = {**dict(length=1.40, width=1.0, bend=25, frames=44, stiff=120, wob=.10, grip=1, gravity=.3, gap=.012, air=0, guide=.004), **{k: float(v) for k, v in A.items()}}
    s = reset(); s.unit_settings.scale_length = 1; o = simulate(c); os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); np.save(os.path.join(HERE, 'out', f'hands-sleeve{tag}.npy'), points(o)); log('kept')
    if cl:
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = 2; apply(o); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); V, F = base(.003); keep = V[F][:, :, 2].max(1) < .05; mesh('hand', V, F[keep]); clay('sleeve' + tag, cl.split(','), res=(900, 700), at=(0, -.03, .16), scale=1.35)
