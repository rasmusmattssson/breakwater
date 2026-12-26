import * as THREE from 'three'
import { B, BIND, LIMB, GRIP, ARM_F, LEN, basisQuat, mirror } from './rig.js'
import { lie, newLow } from './prone.js'

// Fully procedural animation. Order each frame: smooth the actor's state, pose the trunk so the head sits in its hit
// volume, place the gun, solve both arms onto it, then solve the legs onto feet that are locked to the ground in world space.

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion()
const { damp, lerp, clamp } = THREE.MathUtils
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI }
const dampA = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt))
/** Rotation = yaw, then pitch (+ = look up), then roll. */
export function ypr(q, y, p, r) {
  const cx = Math.cos(p / 2), sx = Math.sin(p / 2), cy = Math.cos(y / 2), sy = Math.sin(y / 2), cz = Math.cos(r / 2), sz = Math.sin(r / 2)
  return q.set(sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz)
}
/** Damped spring towards zero. Never steps further than 20 ms at a time: with 50 ms the stiff ones grow without end, and the gun flies out of the world. */
class Spring {
  constructor(w, z) { this.w = w; this.z = z; this.x = 0; this.v = 0 }
  step(dt) { const n = dt > 0.02 ? Math.max(2, Math.ceil(dt / 0.02 - 1e-6)) : 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.w * this.w * this.x - 2 * this.z * this.w * this.v) * h; this.x += this.v * h } return this.x }
  clear() { this.x = this.v = 0 }
}

const t1 = V(), t2 = V(), t3 = V(), t4 = V(), t5 = V(), pole = V(), n = V(), o = V(), hinge = V(), eye = V(), pocket = V(), fwd = V(), headC = V()
const q1 = Q(), q2 = Q(), q3 = Q(), qAim = Q(), qGun = Q(), pGun = V(), pB = V(), qB = Q(), lh = V(), qLh = Q()
const UP = new THREE.Vector3(0, 1, 0)
const rel = (a, b) => BIND[a].clone().sub(BIND[b])
const OFF = {
  spine: rel(B.spine, B.hips), chest: rel(B.chest, B.spine), neck: rel(B.neck, B.chest), head: rel(B.head, B.neck), headC: new THREE.Vector3(0, 0.095, 0.0),
  clavL: rel(B.clavL, B.chest), clavR: rel(B.clavR, B.chest), armL: rel(B.armL, B.clavL), armR: rel(B.armR, B.clavR), thighL: rel(B.thighL, B.hips), thighR: rel(B.thighR, B.hips),
}
const ANKLE = BIND[B.footR].y, BALL = BIND[B.toeR].z - BIND[B.footR].z, HEEL = 0.06, TOE = new THREE.Vector3(0, BIND[B.toeR].y - ANKLE, BALL)
const FORE_AXIS = { R: ARM_F.clone(), L: mirror(ARM_F) }
// ---------- the running stride ----------
// Key poses of one leg while it is off the ground, from push-off (0) to the next landing (1), in degrees:
// thigh from straight down (+ forward), bend of the knee, and how far the foot points away from square to the shin.
const KEYS = {
  at:  [0, 0.08, 0.18, 0.30, 0.42, 0.55, 0.68, 0.78, 0.87, 0.94, 1],
  //    push-off   heel up     knees pass  figure four  knee high   shin out    pulled back and down
  jog: { thigh: [-15, -28, -29, -17, 2, 28, 41, 39, 34, 30, 27], knee: [25, 10, 23, 60, 96, 111, 92, 62, 34, 24, 23], foot: [26, 26, 19, 10, 5, 0, -4, -6, -5, -3, 0] },
  // jog: the average of five recorded runs at 3.5 m/s, both legs (blender/mocap). run: nobody recorded runs that fast, drawn by hand
  run: { thigh: [-23, -26, -21, -6, 17, 41, 57, 59, 51, 41, 31], knee: [16, 34, 66, 98, 116, 114, 93, 69, 45, 31, 25], foot: [28, 30, 24, 14, 6, 0, -6, -8, -6, -2, 2] },
}
const STEPS = 64
/** The keys as a smooth curve, sampled once: thigh, knee, foot in radians. */
const curve = (k) => {
  const T = KEYS.at, n = T.length, out = new Float32Array((STEPS + 1) * 3)
  ;[k.thigh, k.knee, k.foot].forEach((v, c) => {
    const d = v.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (v[b] - v[a]) / (T[b] - T[a]) })
    for (let j = 0, i = 0; j <= STEPS; j++) {
      const w = j / STEPS; while (i < n - 2 && w > T[i + 1]) i++
      const h = T[i + 1] - T[i], t = (w - T[i]) / h, t2 = t * t, t3 = t2 * t
      out[j * 3 + c] = ((2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * h * d[i] + (3 * t2 - 2 * t3) * v[i + 1] + (t3 - t2) * h * d[i + 1]) * Math.PI / 180
    }
  })
  return out
}
const JOG = curve(KEYS.jog), RUN = curve(KEYS.run), leg = { x: 0, y: 0, pitch: 0 }
/** Ankle seen from the hip joint (x forward, y up) and pitch of the foot, w of the way through the swing. fast: 0 jogging, 1 sprinting. */
function swingLeg(fast, w) {
  const f = clamp(w, 0, 1) * STEPS, i = Math.min(STEPS - 1, f | 0) * 3, k = f - i / 3, at = (T, c) => T[i + c] + (T[i + 3 + c] - T[i + c]) * k
  const th = lerp(at(JOG, 0), at(RUN, 0), fast), sh = th - lerp(at(JOG, 1), at(RUN, 1), fast)
  leg.x = Math.sin(th) * LEN.thigh + Math.sin(sh) * LEN.shin; leg.y = -Math.cos(th) * LEN.thigh - Math.cos(sh) * LEN.shin; leg.pitch = lerp(at(JOG, 2), at(RUN, 2), fast) - sh
  return leg
}
const STRIKE = -0.07 // the foot lands nearly flat, a touch on the outside of the heel

/** Running with the gun close to the chest, seen from the neck in the turn of the chest: [right, up, back, yaw left, pitch up, roll left]. */
const CARRY = { ar: [0.135, -0.330, -0.250, 0.92, 0.28, -0.20], smg: [0.110, -0.315, -0.265, 0.78, 0.32, -0.18], shotgun: [0.140, -0.340, -0.250, 0.92, 0.34, -0.16], sniper: [0.140, -0.340, -0.255, 0.95, 0.28, -0.20], dmr: [0.140, -0.335, -0.255, 0.94, 0.28, -0.20], lmg: [0.145, -0.355, -0.245, 0.92, 0.24, -0.16], pistol: [0.030, -0.250, -0.340, 0.20, -0.38, 0] }

/** Two-bone IK. Writes position and rotation of the root and middle bone and the position of the tip. */
export function limb(sk, a, b, c, def, target, pl) {
  const S = sk.pos[a]
  n.subVectors(target, S); let d = n.length(); n.divideScalar(d || 1)
  d = clamp(d, Math.abs(def.l1 - def.l2) + 0.02, (def.l1 + def.l2) * 0.9985)
  o.copy(pl).addScaledVector(n, -pl.dot(n)); if (o.lengthSq() < 1e-6) o.set(n.y, -n.x, 0.01); o.normalize()
  const k = clamp((def.l1 * def.l1 + d * d - def.l2 * def.l2) / (2 * def.l1 * d), -1, 1), h = Math.sqrt(1 - k * k) * def.l1
  sk.pos[b].copy(S).addScaledVector(n, k * def.l1).addScaledVector(o, h); sk.pos[c].copy(S).addScaledVector(n, d)
  hinge.crossVectors(o, n)
  basisQuat(t5.subVectors(sk.pos[b], S), hinge, sk.quat[a]).multiply(def.upper)
  basisQuat(t5.subVectors(sk.pos[c], sk.pos[b]), hinge, sk.quat[b]).multiply(def.lower)
}

// ---------- climbing ----------
// Hands are modelled closed round a gun. This turns "fingers point f, back of the hand faces b" into the turn of such a hand, and says where its wrist is.
const HOLD = { R: basisQuat(GRIP.R.dir, GRIP.R.palm, Q()).invert(), L: basisQuat(GRIP.L.dir, GRIP.L.palm, Q()).invert() }
const KEEP = [B.hips, B.spine, B.chest, B.neck, B.head, B.clavL, B.clavR], ARMS = [['L', -1], ['R', 1]]
const SOLE = new THREE.Vector3(0, -ANKLE, BALL * 0.85) // from the ankle to the part of the sole that stands on a rung
/** The gun on the back, seen from the chest: place, then turn (yaw, pitch, roll). A long gun hangs from the right hip to beyond the left shoulder: no barrel through the neck, and clear of a backpack. */
const SLUNG = { rifle: [[0.02, 0, 0.225], [1.5, 0.9, 3.4]], pistol: [[0.205, -0.30, 0.03], [0.1, -1.25, 0]] }

class Foot {
  constructor(side) { this.side = side; this.pos = V(); this.from = V(); this.to = V(); this.from0 = V(); this.left = this.rw = 0; this.yaw = this.fromYaw = this.toYaw = 0; this.pitch = this.fromPitch = 0; this.swing = false; this.w = 0; this.dur = 0.3; this.prev = 0; this.probed = false; this.ankle = V(); this.lift = 0; this.slope = Q(); this.arc = 0.07; this.travel = 0; this.lp = 0; this.bend = 0; this.at = V(); this.p0 = 0 }
}

export class Animator {
  constructor(skel, seed) {
    this.sk = skel; this.seed = seed; this.t = seed * 13.7
    this.root = V(); this.last = V(); this.vel = V(); this.acc = V(); this.lastVel = V()
    this.feet = [new Foot(-1), new Foot(1)]
    this.recoil = new Spring(26, 0.62); this.rise = new Spring(20, 0.6); this.jolt = new Spring(22, 0.5); this.dip = new Spring(15, 0.75)
    this.fx = new Spring(13, 0.62); this.fz = new Spring(13, 0.62); this.fy = new Spring(12, 0.6); this.hx = new Spring(15, 0.5); this.hz = new Spring(15, 0.5); this.px = new Spring(11, 0.7); this.pz = new Spring(11, 0.7)
    this.springs = [this.recoil, this.rise, this.jolt, this.dip, this.fx, this.fz, this.fy, this.hx, this.hz, this.px, this.pz]
    this.climb = this.kind = null; this.mix = 0; this.mixT = 0.16; this.snap = { P: BIND.map(() => V()), R: BIND.map(() => Q()), gp: V(), gq: Q(), root: V() }; this.slip = { hL: 0, hR: 0, fL: 0, fR: 0 }; this.sunk = 0
    this.muzzleLocal = V(); this.gunPos = V(); this.gunQuat = Q(); this.fresh = true; this.style = { lean: 0, blade: 0, stance: 1 }
    this.low = newLow(); this.ahead = V(); this.pouch = V() // on the ground (prone.js); the way the gun aims; where the next magazine is, if not on the chest
  }

  /** Forget everything and stand at the actor's position. */
  reset(a) {
    this.root.copy(a.position); this.last.copy(a.position); this.vel.set(0, 0, 0); this.acc.set(0, 0, 0); this.lastVel.set(0, 0, 0)
    this.yaw = a.yaw; this.yawRate = 0; this.pitch = a.pitch; this.legYaw = a.yaw - 0.3; this.crouch = a.crouching ? 1 : 0; this.aim = 0.3; this.sprint = 0; this.move = 0; this.air = 0; this.airTime = 0
    this.reload = 0; this.reloadT = 0; this.phase = 0; this.moving = false; this.backing = false; this.turning = false; this.shotAge = 9; this.lean = 0; this.side = 0; this.reachDrop = 0; this.fwdness = 1; this.slide = 0; this.goX = this.goZ = 0; this.hipX = this.hipZ = 0; this.runW = 0; this.fast = 0; this.vy = 0; this.hill = 0
    this.climb = this.kind = null; this.mix = 0; this.sunk = 0; this.low.on = false
    for (const s of this.springs) s.clear()
    for (const f of this.feet) { f.swing = false; f.pitch = f.lp = f.bend = 0; f.prev = 0; this.ideal(f, f.pos); f.pos.y = a.position.y; f.yaw = this.footYaw(f); f.slope.identity() }
    this.fresh = true
  }

  shot(spec) { const k = spec.kick; this.shotAge = 0; this.recoil.v += 1.25 * k; this.rise.v += 1.35 * k; this.jolt.v += (Math.random() - 0.5) * 1.6 * k }

  /** Follow the actor's yaw closely, but with a human start and top speed when it jumps. */
  turn(want, k, dt) {
    if (dt <= 0) return
    const rate = wrap(want - this.yaw) * (1 - Math.exp(-k * dt)) / dt, was = rate * this.yawRate > 0 ? Math.abs(this.yawRate) : 0
    this.yawRate = Math.sign(rate) * Math.min(Math.abs(rate), was + 170 * dt, 15); this.yaw += this.yawRate * dt
  }

  /** A bullet arrived: the hit part is pushed along dir and springs back. */
  hit(dir, part, amount) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), r = dir.x * c - dir.z * s, f = -dir.x * s - dir.z * c, m = clamp(amount / 30, 0.35, 1.6)
    const push = part === 'legs' ? 0.9 : 2.3; this.px.v += dir.x * push * m; this.pz.v += dir.z * push * m
    this.jolt.v += (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2.5) * m; this.rise.v += (Math.random() * 3 - 1) * m
    if (part === 'head') { this.hx.v -= f * 12 * m; this.hz.v -= r * 12 * m; this.fx.v -= f * 3 * m; this.fz.v -= r * 3 * m }
    else if (part === 'legs') { this.dip.v += 2.2 * m; this.fx.v -= 3.5 * m; this.fz.v -= r * 2.5 * m }
    else { this.fx.v -= f * 9 * m; this.fz.v -= r * 7.5 * m; this.fy.v += (r > 0 ? -1 : 1) * (2.5 + Math.random() * 2.5) * m; this.hx.v += f * 6 * m; this.hz.v += r * 4 * m; this.dip.v += 0.5 * m }
    for (const q of this.springs) q.v = clamp(q.v, -13, 13) // a burst must not fold anyone in half
    this.px.v = clamp(this.px.v, -3.2, 3.2); this.pz.v = clamp(this.pz.v, -3.2, 3.2)
  }
  land(speed) { this.dip.v += clamp(speed * 0.32, 0.4, 2.6) }

  footYaw(f) { const c = this.crouch, run = this.move; return this.legYaw + (f.side < 0 ? lerp(0.14, 0.05, c) : lerp(-0.42, -0.08, c)) * (1 - run) - f.side * 0.06 * run }
  /** Where a foot wants to be when standing still. */
  ideal(f, out) {
    const c = this.crouch, st = this.style.stance, x = f.side * lerp(0.125, 0.13, c) * st, z = f.side < 0 ? lerp(-0.10, -0.19, c) : lerp(0.13, 0.44, c), s = Math.sin(this.legYaw), k = Math.cos(this.legYaw)
    return out.set(this.root.x + x * k + z * s, this.root.y, this.root.z - x * s + z * k)
  }

  update(a, dt, spec, phys, detail) {
    const sk = this.sk, P = sk.pos, R = sk.quat
    this.t += dt
    const kind = a.climb ? a.climb.kind + (a.climb.enter === 'top') : a.lying ? 'lie' : null
    if ((a.climb || null) !== this.climb || kind !== this.kind) { // taking hold or letting go: from the pose of this moment, whatever it is
      if (this.last.distanceToSquared(a.position) > 4) this.reset(a)
      else if (kind === 'lie' || (this.kind === 'lie' && !a.climb)) { if (kind !== 'lie') this.getOff(a); this.keep(); this.mixT = this.climb ? 0.2 : 0.16; this.mix = 1; this.swap = false }
      else { if (this.climb && !a.climb) this.stepOff(a, this.climb); this.keep(); this.mixT = !a.climb ? 0.26 : this.climb ? 0.12 : 0.17; this.mix = 1; this.swap = !this.climb || !a.climb }
      if (kind !== 'lie') this.low.on = false; this.climb = a.climb || null; this.kind = kind
    }
    if (kind === 'lie' && this.last.distanceToSquared(a.position) < 4) { lie(this, a, dt, spec, phys); return this.finish(a, spec, dt) }
    if (a.climb && this.last.distanceToSquared(a.position) < 4) { this.climbing(a, a.climb, dt, spec, phys); return this.finish(a, spec, dt) }
    // ---------- state ----------
    t1.subVectors(a.position, this.last); const jump = t1.lengthSq() > 4; this.last.copy(a.position)
    if (jump) this.reset(a)
    const inv = dt > 0 ? 1 / dt : 0
    if (!jump) { // speed from what the body really did, so walls and slides are right
      const k = 1 - Math.exp(-16 * dt); this.vel.x += (t1.x * inv - this.vel.x) * k; this.vel.z += (t1.z * inv - this.vel.z) * k
    }
    const vx = this.vel.x, vz = this.vel.z, speed = Math.hypot(vx, vz)
    this.acc.x = damp(this.acc.x, (vx - this.lastVel.x) * inv, 7, dt); this.acc.z = damp(this.acc.z, (vz - this.lastVel.z) * inv, 7, dt); this.lastVel.copy(this.vel)
    this.root.x = a.position.x; this.root.z = a.position.z
    this.vy = damp(this.vy, a.grounded ? clamp(t1.y * inv, -8, 8) : 0, 12, dt); this.hill = clamp(this.vy / Math.max(speed, 2.5), -0.6, 0.6) // how steep it is along the way
    this.root.y = !a.grounded || Math.abs(this.root.y - a.position.y) > 0.7 ? a.position.y : damp(this.root.y, a.position.y + this.vy / 16, 16, dt)
    this.shotAge += dt
    this.turn(a.yaw, this.shotAge < 0.3 ? 30 : 17, dt); this.pitch = damp(this.pitch, clamp(a.pitch, -1.35, 1.35), this.shotAge < 0.3 ? 30 : 16, dt)
    this.crouch = damp(this.crouch, a.crouching ? 1 : 0, 9, dt)
    const air = !a.grounded; this.airTime = air ? this.airTime + dt : 0
    if (!air && this.air > 0.35 && this.airWas) this.land(this.fall || 3)
    this.airWas = air; this.fall = air ? Math.max(0, -a.velocity.y) : this.fall
    this.air = damp(this.air, this.airTime > 0.09 ? 1 : 0, air ? 14 : 22, dt)
    const sprinting = a.sprinting && speed > 3 && this.shotAge > 0.35
    this.sprint = damp(this.sprint, sprinting ? 1 : 0, 9, dt)
    this.aim = damp(this.aim, a.ads || this.shotAge < 1.4 ? 1 : 0.12, this.shotAge < 0.2 ? 34 : 9, dt)
    if (a.reloading) this.reloadT += dt; else if (this.reload < 0.05) this.reloadT = 0
    this.reload = damp(this.reload, a.reloading ? 1 : 0, a.reloading ? 10 : 8, dt)
    this.move = damp(this.move, speed > 0.35 ? 1 : 0, 9, dt)
    this.slide = damp(this.slide, a.crouching && a.grounded && speed > 4.4 ? 1 : 0, 15, dt); this.dt = dt
    const run = ss(2.2, 5.0, speed), c = this.crouch, mv = this.move * (1 - this.slide), aim = this.aim * (1 - this.sprint) * (1 - this.reload), sp = this.sprint, rl = this.reload

    // ---------- which way the legs face ----------
    const rifle = !spec.pistol, blade = (rifle ? 0.42 + spec.far * 0.9 : 0.12) + this.style.blade
    if (speed > 0.35) {
      const dir = wrap(Math.atan2(-vx, -vz) - this.yaw), ad = Math.abs(dir)
      if (this.backing ? ad < 1.45 : ad > 1.95) this.backing = !this.backing
      const off = this.backing ? wrap(dir - Math.PI) : dir
      this.legYaw = dampA(this.legYaw, this.yaw + clamp(off * 0.78, -0.95, 0.95), 9, dt); this.turning = false
    } else {
      const want = this.yaw - blade * 0.75, e = wrap(want - this.legYaw)
      if (Math.abs(e) > 0.62) this.turning = true
      if (this.turning) { this.legYaw = dampA(this.legYaw, want, 7, dt); if (Math.abs(e) < 0.06) this.turning = false }
      if (Math.abs(e) > 1.2) this.legYaw = this.yaw - blade * 0.75 - Math.sign(e) * 1.2 // never wring the spine
    }
    const lf = speed > 0.1 ? (-vx * Math.sin(this.legYaw) - vz * Math.cos(this.legYaw)) / speed : 1
    this.fwdness = damp(this.fwdness, lf, 12, dt)
    const F = this.fwdness, S = speed > 0.1 ? (vx * Math.cos(this.legYaw) - vz * Math.sin(this.legYaw)) / speed : 0

    // ---------- gait ----------
    // running proper: forwards, upright, on the ground
    const go = ss(2.4, 3.6, speed) * ss(0.5, 0.95, Math.min(F, lf)) * (1 - ss(0.1, 0.6, c)) * (1 - this.slide); this.runW = damp(this.runW, go, go > this.runW ? 11 : lf < 0.3 && speed > 0.5 ? 40 : 14, dt); this.fast = damp(this.fast, clamp((speed - 3.2) / 3.3, 0, 1), 9, dt)
    const own = Math.sin(this.seed * 7.3), own2 = Math.sin(this.seed * 4.1 + 1) // everyone runs a little differently: length of the stride, turn of the shoulders
    const G = this.runW, fast = this.fast, down = clamp(-this.hill * 2, 0, 1), ground = lerp(0.72, 0.89, Math.sqrt(fast)) * (1 - 0.35 * down) // metres the body travels over a planted foot. steeply down: short, quick steps
    const L0 = c > 0.5 ? 0.72 + 0.34 * speed : lerp(0.64 + 0.36 * speed, 0.78 + 0.42 * speed, ss(3, 5.5, speed)) * lerp(0.88, 1, ss(-0.4, 0.6, F)), L = lerp(L0, (1.08 + 0.434 * speed) * (1 - 0.28 * down) * (1 + 0.035 * own), G)
    const duty = lerp(lerp(lerp(0.62, 0.37, ss(1.6, 4.4, speed)), 0.25, ss(3.9, 6.3, speed)) + c * 0.06, Math.min(0.5, ground / L), G)
    const rate = speed / L
    this.gait(dt, speed, duty, rate, phys, F, run)
    const ph = this.phase * Math.PI * 2, mid = ph - duty * Math.PI // zero at the left foot's mid-stance
    const bob = lerp(lerp(0.016, -0.034, run), -lerp(0.041, 0.038, fast), G) * Math.cos(2 * mid) * mv * (1 - 0.5 * c), sway = -(Math.cos(mid) * lerp(0.026, 0.014, run) * (1 - G) + Math.cos(ph - 1.156) * 0.028 * G) * mv // running, the hips go straight and the head sways over the standing foot
    const swing = Math.cos(ph - 1.76 * Math.PI) * G * mv, // 1: left leg and right shoulder in front, -1: the other way round
      // running, from the average of six recorded people: turn and tilt of the hips, turn of the shoulders
      twist = lerp(-Math.cos(ph) * lerp(0.11, 0.2, run) * mv * F, Math.cos(ph - 0.572) * lerp(0.086, 0.11, fast) * mv, G),
      tilt = (Math.cos(ph - 5.196) * 0.067 + Math.cos(3 * ph - 5.843) * 0.020) * G * mv, shoulders = Math.cos(ph - 5.95) * G * mv * (1 + 0.2 * own2),
      two = Math.cos(2 * mid - 0.7) * G * mv, // 1: just after the body is lowest, -1: in the air
      breath = Math.sin(this.t * 1.7), slow = Math.sin(this.t * 0.43 + this.seed) * (1 - mv)

    // ---------- springs ----------
    const rec = this.recoil.step(dt), rise = this.rise.step(dt), jolt = this.jolt.step(dt), dip = this.dip.step(dt), fx = this.fx.step(dt), fz = this.fz.step(dt), fy = this.fy.step(dt), hx = this.hx.step(dt), hz = this.hz.step(dt), px = this.px.step(dt), pz = this.pz.step(dt)

    // ---------- trunk ----------
    const sl = Math.sin(this.legYaw), cl = Math.cos(this.legYaw)
    const accF = clamp((-this.acc.x * sl - this.acc.z * cl) * 0.011, -0.16, 0.16), accS = clamp((this.acc.x * cl - this.acc.z * sl) * 0.011, -0.13, 0.13)
    this.lean = damp(this.lean, (0.045 + this.style.lean + aim * 0.05 + lerp(0.03, 0.13, run) * mv * F * (1 - G) + G * lerp(0.235, 0.255, fast) * (1 - 0.35 * aim) + accF) * (1 - 0.3 * c), 10, dt); this.side = damp(this.side, -(S * lerp(0.02, 0.07, run) * mv + accS), 10, dt)
    const cl2 = lerp(0.30, 0.46, mv) * c - this.slide * 0.42, lean = this.lean + cl2, legsToAim = wrap(this.yaw - this.legYaw), pit = this.pitch * (1 - sp * 0.7)
    ypr(R[B.hips], this.legYaw + twist + legsToAim * 0.12, -lean * lerp(0.55, 0.85, G) + fx * 0.25 - two * 0.02, this.side * 0.6 + slow * 0.02 + tilt - Math.cos(mid) * 0.035 * (1 - G) * mv * (1 - run * 0.4) + fz * 0.3)
    const chestYaw = this.yaw - blade * lerp(0.75, 1, aim) * (1 - sp * 0.75) - twist * 0.55 * (1 - G) + shoulders * lerp(0.13, 0.20, fast) + fy
    ypr(R[B.chest], chestYaw, -lean * lerp(1.1, 1.0, G) + pit * 0.28 + fx + breath * 0.008 + rec * 0.6 - two * 0.03, this.side + fz + aim * -0.03 + slow * -0.012 + Math.cos(ph - 1.57) * 0.096 * G * mv)
    R[B.spine].copy(R[B.hips]).slerp(R[B.chest], 0.5)
    const look = this.yaw + jolt * 0.1
    ypr(R[B.head], look, pit * 0.92 - 0.05 * aim - sp * 0.02 + hx + fx * 0.3 - rec * 0.35 + (1 - aim) * breath * 0.006, -aim * (rifle ? 0.13 : 0.03) + hz + this.side * 0.3)
    R[B.neck].copy(R[B.chest]).slerp(R[B.head], 0.5)

    P[B.hips].set(0, 0, 0)
    P[B.spine].copy(OFF.spine).applyQuaternion(R[B.hips]); P[B.chest].copy(OFF.chest).applyQuaternion(R[B.spine]).add(P[B.spine]); P[B.neck].copy(OFF.neck).applyQuaternion(R[B.chest]).add(P[B.chest])
    P[B.head].copy(OFF.head).applyQuaternion(R[B.neck]).add(P[B.neck]); headC.copy(OFF.headC).applyQuaternion(R[B.head]).add(P[B.head])
    // Head over the feet at the height the hit volume expects: the hips move instead.
    const s0 = Math.sin(this.yaw), c0 = Math.cos(this.yaw), ahead = 0.015 + 0.025 * run * F * mv + sp * 0.015
    let hy = lerp(lerp(0.955 - run * 0.02 * mv - mv * 0.030 - 0.012 * aim, lerp(0.920, 0.902, fast) - Math.max(this.hill * 0.2, -this.hill * 0.04), G), clamp(1.115 - this.slide * 0.06 - headC.y, 0.40, 0.62), c)
    hy += bob - dip * 0.12 * (1 - c * 0.5) + breath * 0.002 - this.air * 0.02
    const hipX = -headC.x * 0.98 - s0 * ahead + cl * (sway + slow * 0.018) + px, hipZ = -headC.z * 0.98 - c0 * ahead - sl * (sway + slow * 0.018) + pz
    let hipY = this.root.y + hy; this.hipX = hipX; this.hipZ = hipZ

    // ---------- feet: planted ones hold the hips down so the legs can reach ----------
    let need = 0
    for (const f of this.feet) {
      this.poseFoot(f, a, c, mv)
      const off = f.side < 0 ? OFF.thighL : OFF.thighR
      t1.copy(off).applyQuaternion(R[B.hips]); t1.x += this.root.x + hipX; t1.y += hipY; t1.z += this.root.z + hipZ
      if (!f.swing && this.air < 0.5) {
        const dx = f.ankle.x - t1.x, dz = f.ankle.z - t1.z, m = (LEN.thigh + LEN.shin) * 0.993, h2 = m * m - dx * dx - dz * dz, top = f.ankle.y + Math.sqrt(Math.max(h2, 0.04))
        // running, the leg is straight behind and out of reach: that is the push-off, so the foot leaves now. holding it would drag the toe or pull the hips down.
        // steeply down, the body sinks past the foot: let go before the knee ends up on the step
        if (G > 0.5 && this.moving && (f.stance > 0.6 && t1.y - top > 0.003 || this.hill < -0.2 && f.stance > 0.4 && t1.y - f.ankle.y < 0.62)) { t1.subVectors(f.ankle, t1); f.at.copy(t1.multiplyScalar(Math.min(1, m / t1.length()))); this.lift(f, 0.05 + 0.05 * run) }
        else need = Math.max(need, t1.y - top)
      }
    }
    this.reachDrop = damp(this.reachDrop, Math.min(need, 0.22), need > this.reachDrop ? 40 : 12, dt); hipY -= Math.max(this.reachDrop, Math.min(need, 0.22) * 0.8)
    t2.set(this.root.x + hipX, hipY, this.root.z + hipZ)
    for (const i of [B.hips, B.spine, B.chest, B.neck, B.head]) P[i].add(t2); headC.add(t2)

    // ---------- gun ----------
    ypr(qAim, this.yaw + jolt * 0.35, pit, 0); fwd.set(0, 0, -1).applyQuaternion(qAim); this.ahead.copy(fwd)
    eye.set(rifle ? 0.030 : 0.012, 0.085, -0.088).applyQuaternion(R[B.head]).add(P[B.head])
    pocket.set(0.118, 0.165, -0.150).applyQuaternion(R[B.chest]).add(P[B.chest])
    // aiming: sights under the eye, butt in the shoulder
    pGun.set(0, -spec.sight, 0).applyQuaternion(qAim).add(eye)
    pGun.addScaledVector(fwd, rifle ? clamp(t1.subVectors(pocket, pGun).dot(fwd) + spec.butt, 0.16, 0.48) - spec.far * 0.3 : 0.45 - Math.abs(pit) * 0.06)
    qGun.copy(qAim)
    // low ready: same grip, muzzle down and a little across
    if (aim < 0.999) {
      const w = 1 - aim, down = rifle ? 1 : 1.2
      ypr(q1, this.yaw + 0.30 * down, pit * 0.75 - 0.52 * down, 0.10)
      t1.set(rifle ? 0.075 : 0.05, rifle ? -0.135 : -0.25, (rifle ? -0.13 - spec.butt * 0.72 : -0.32)); ypr(q2, this.yaw, pit * 0.45, 0); t1.applyQuaternion(q2).add(P[B.neck])
      pGun.lerp(t1, w); qGun.slerp(q1, w)
    }
    if (G > 0.001 && sp < 0.999) { // at an easier pace, ready to shoot: stock below the shoulder, muzzle low and a little across, moving with the chest
      const k = G * (1 - aim) * (1 - rl)
      if (rifle) { t1.set(0.135 - 0.026 * swing, -0.275 - 0.012 * two, -0.225 - 0.008 * two).applyQuaternion(R[B.chest]).add(P[B.neck]); ypr(q1, 0.62 + 0.07 * swing, -0.17 - 0.035 * two, -0.10 + 0.05 * swing); q1.premultiply(R[B.chest]); pGun.lerp(t1, k); qGun.slerp(q1, k) }
      else { t1.set(-0.018 * swing, -0.010 * two, -0.008 * two).applyQuaternion(R[B.chest]).multiplyScalar(k); pGun.add(t1) }
    }
    if (sp > 0.001) { // running: two hands, close to the chest. The gun turns with the shoulders and sinks a moment after each step
      const k = CARRY[spec.id] || CARRY.ar
      t1.set(k[0] - 0.036 * swing, k[1] - 0.018 * two + 0.010 * swing, k[2] - 0.008 * two).applyQuaternion(R[B.chest]).add(P[B.neck]); ypr(q1, k[3] + 0.09 * swing, k[4] - 0.05 * two + 0.05 * swing, k[5] + 0.08 * swing); q1.premultiply(R[B.chest])
      pGun.lerp(t1, sp); qGun.slerp(q1, sp)
    }
    if (rl > 0.001) { // gun up into the work space, tilted so the magazine well faces the left hand
      const k = this.reloadT, jig = Math.sin(k * 9) * 0.012 * (1 - this.move)
      ypr(q1, this.yaw + 0.28, pit * 0.3 + 0.30 + jig, 0.42)
      t1.set(0.10, -0.185 + jig, rifle ? -0.12 - spec.butt * 0.72 : -0.30); ypr(q2, this.yaw, pit * 0.25 - lean * 0.4, 0); t1.applyQuaternion(q2).add(P[B.neck])
      pGun.lerp(t1, rl); qGun.slerp(q1, rl)
    }
    // recoil, breathing and the bounce of each step
    pGun.addScaledVector(fwd, -rec * 0.85 * (1 - sp)); ypr(q1, 0, rise * 0.9 + breath * 0.004 + Math.cos(2 * mid + 0.7) * 0.014 * mv * (1 - G), 0); qGun.multiply(q1)
    pGun.y += Math.cos(2 * mid + 0.9) * -0.007 * mv * (1 - G) + breath * 0.0025
    this.gunPos.copy(pGun); this.gunQuat.copy(qGun)

    // ---------- arms ----------
    // left shoulder rolls forward to reach the fore-end
    const reach = rifle ? (1 + spec.far * 5) * (1 - rl * 0.6) : 0.6
    ypr(q1, -0.26 * reach * (1 - sp * 0.4) + swing * 0.09, 0, 0.03 + breath * 0.008 + pit * 0.05); R[B.clavL].copy(R[B.chest]).multiply(q1)
    ypr(q1, 0.12 * aim + sp * 0.06 + swing * 0.09 - rec * 0.8, 0, -0.03 - breath * 0.008 + 0.05 * aim); R[B.clavR].copy(R[B.chest]).multiply(q1)
    for (const s of ['L', 'R']) { P[B['clav' + s]].copy(OFF['clav' + s]).applyQuaternion(R[B.chest]).add(P[B.chest]); P[B['arm' + s]].copy(OFF['arm' + s]).applyQuaternion(R[B['clav' + s]]).add(P[B['clav' + s]]) }
    // right hand never leaves the grip
    t3.copy(spec.right).add(GRIP.R.wrist).applyQuaternion(qGun).add(pGun)
    ypr(q2, chestYaw, 0, 0)
    pole.set(lerp(0.62, 0.55, aim), lerp(-0.62, -0.80, aim) + pit * 0.2, lerp(0.55, 0.22, aim)); if (sp > 0) pole.lerp(t1.set(0.62, -0.62, 0.50 - 0.10 * swing), sp); pole.applyQuaternion(q2)
    limb(sk, B.armR, B.foreR, B.handR, LIMB.armR, t3, pole)
    R[B.handR].copy(qGun).multiply(GRIP.R.fromBind); this.wrist('R')
    // left hand: on the fore-end, sliding back if it is too far away, or busy with the magazine
    lh.copy(spec.left); qLh.copy(qGun)
    const max = (LEN.upper + LEN.fore) * 0.985
    for (let i = 0; i < 4; i++) { t3.copy(lh).add(GRIP.L.wrist).applyQuaternion(qGun).add(pGun); const over = t3.distanceTo(P[B.armL]) - max; if (over <= 0) break; lh.z += over * 1.25 + 0.004 }
    this.leftSlide = lh.z - spec.left.z
    if (rl > 0.01) this.reloadHand(spec, t3, qLh, chestYaw, lean)
    ypr(q2, chestYaw, 0, 0) // wrist() above used q2
    pole.set(lerp(-0.62, -0.42, aim), -0.86, 0.12 + 0.2 * (1 - aim)); if (sp > 0) pole.lerp(t1.set(-0.74, -0.62, 0.30 + 0.10 * swing), sp); pole.applyQuaternion(q2)
    limb(sk, B.armL, B.foreL, B.handL, LIMB.armL, t3, pole)
    R[B.handL].copy(qLh).multiply(GRIP.L.fromBind)
    this.wrist('L')

    // ---------- legs ----------
    for (const f of this.feet) {
      const s = f.side < 0 ? 'L' : 'R', th = B['thigh' + s], ft = B['foot' + s], toe = B['toe' + s]
      P[th].copy(OFF['thigh' + s]).applyQuaternion(R[B.hips]).add(P[B.hips])
      t3.copy(f.ankle)
      f.at.subVectors(f.ankle, P[th]) // where this ankle is from the hip joint: the next swing starts here
      if (f.swing && G > 0.001) { this.swingRun(f, P[th], t3, bob, mid, duty, mv); f.ankle.copy(t3) }
      if (this.air > 0.01) { // tucked legs in the air
        ypr(q1, this.legYaw, 0, 0); t1.set(f.side * 0.11, -0.68 + (f.side < 0 ? 0.10 : 0), f.side < 0 ? -0.18 : 0.20).applyQuaternion(q1).add(P[B.hips]); t3.lerp(t1, this.air)
      }
      const ky = lerp(this.legYaw, f.yaw + wrap(this.legYaw - f.yaw) * 0.5, 0.8) - f.side * lerp(0.10, 0.02, mv) - f.side * c * (1 - mv) * (f.side < 0 ? 0.12 : 0.05)
      pole.set(-Math.sin(ky), lerp(0.12, -0.2, G), -Math.cos(ky))
      limb(sk, th, B['shin' + s], ft, LIMB['leg' + s], t3, pole)
      const pitch = lerp(f.pitch, 0.6, this.air)
      ypr(q1, f.yaw, -pitch, 0); R[ft].copy(f.slope).multiply(q1)
      P[toe].copy(TOE); P[toe].x = 0.004 * f.side; P[toe].applyQuaternion(R[ft]).add(P[ft])
      f.bend = lerp(clamp(pitch, 0, 0.95) * (f.swing ? 0.55 : 1), f.swing ? damp(f.bend, 0.12, 22, dt) : clamp(pitch, 0, 1.1), G); ypr(q1, f.yaw, -pitch + f.bend * (1 - this.air), 0); R[toe].copy(f.slope).multiply(q1)
    }
    this.speed = speed; this.finish(a, spec, dt)
  }
  finish(a, spec, dt) {
    if (this.mix > 0) { this.mix = Math.max(0, this.mix - dt / this.mixT); if (this.mix > 0) this.blend(ss(0, 1, this.mix)) }
    // muzzle, kept relative to the actor so it stays right between updates
    t1.copy(spec.muzzle).applyQuaternion(this.gunQuat).add(this.gunPos).sub(a.position); const s2 = Math.sin(a.yaw), c2 = Math.cos(a.yaw)
    this.muzzleLocal.set(t1.x * c2 - t1.z * s2, t1.y, t1.x * s2 + t1.z * c2)
    this.sk.dirty = true; this.fresh = false
  }

  // ---------- climbing: edges, ladders, ziplines ----------
  /** Remember this pose, seen from the actor's position. */
  keep() { const S = this.snap, P = this.sk.pos, R = this.sk.quat; for (let i = 0; i < P.length; i++) { S.P[i].subVectors(P[i], this.last); S.R[i].copy(R[i]) } S.gp.subVectors(this.gunPos, this.last); S.gq.copy(this.gunQuat) }
  /** Mix k of the remembered pose into the one just made. The trunk is mixed joint by joint, arms and legs are solved again so that no bone changes its length. */
  blend(k) {
    const S = this.snap, P = this.sk.pos, R = this.sk.quat, at = this.last
    const old = (i, out) => out.copy(S.P[i]).add(at), ends = this.ends ||= Object.fromEntries(['armL', 'armR', 'legL', 'legR'].map((n) => [n, { tip: V(), bend: V() }]))
    const take = (e, a, b, c) => { e.tip.copy(P[c]).lerp(old(c, t1), k); e.bend.subVectors(P[b], P[a]).normalize().lerp(t2.subVectors(S.P[b], S.P[a]).normalize(), k); t3.subVectors(e.tip, P[a]).normalize(); e.bend.addScaledVector(t3, 1e-4) }
    for (const [s] of ARMS) { take(ends['arm' + s], B['arm' + s], B['fore' + s], B['hand' + s]); take(ends['leg' + s], B['thigh' + s], B['shin' + s], B['foot' + s]) }
    for (const i of KEEP) R[i].slerp(S.R[i], k)
    P[B.hips].lerp(old(B.hips, t1), k); this.chain()
    for (const [s] of ARMS) {
      const h = B['hand' + s], ft = B['foot' + s], toe = B['toe' + s], th = B['thigh' + s], arm = B['arm' + s]
      limb(this.sk, arm, B['fore' + s], h, LIMB['arm' + s], ends['arm' + s].tip, ends['arm' + s].bend); R[h].slerp(S.R[h], k); this.wrist(s)
      limb(this.sk, th, B['shin' + s], ft, LIMB['leg' + s], ends['leg' + s].tip, ends['leg' + s].bend); R[ft].slerp(S.R[ft], k); R[toe].slerp(S.R[toe], k); this.toe(s)
    }
    this.gunPos.lerp(t1.copy(S.gp).add(at), k); this.gunQuat.slerp(S.gq, k)
    if (this.swap) { t1.set(1, 0.12, 0).applyQuaternion(R[B.chest]); this.gunPos.addScaledVector(t1, 0.27 * Math.sin(Math.PI * k)) } // round the right side of the body, not through it
  }
  toe(s) { const P = this.sk.pos, R = this.sk.quat, t = B['toe' + s]; P[t].copy(TOE); P[t].x = s === 'L' ? -0.004 : 0.004; P[t].applyQuaternion(R[B['foot' + s]]).add(P[B['foot' + s]]) }
  /** Joints of the trunk, shoulders and hips from the place of the hips and the turn of each part. */
  chain() {
    const P = this.sk.pos, R = this.sk.quat
    P[B.spine].copy(OFF.spine).applyQuaternion(R[B.hips]).add(P[B.hips]); P[B.chest].copy(OFF.chest).applyQuaternion(R[B.spine]).add(P[B.spine]); P[B.neck].copy(OFF.neck).applyQuaternion(R[B.chest]).add(P[B.chest]); P[B.head].copy(OFF.head).applyQuaternion(R[B.neck]).add(P[B.neck])
    for (const [s] of ARMS) { P[B['clav' + s]].copy(OFF['clav' + s]).applyQuaternion(R[B.chest]).add(P[B.chest]); P[B['arm' + s]].copy(OFF['arm' + s]).applyQuaternion(R[B['clav' + s]]).add(P[B['clav' + s]]); P[B['thigh' + s]].copy(OFF['thigh' + s]).applyQuaternion(R[B.hips]).add(P[B.hips]) }
  }
  /** Back to walking: the feet stay where they stood last, or hang in the air. */
  stepOff(a, c) {
    const P = this.sk.pos, up = a.grounded
    for (const f of this.feet) { const p = P[f.side < 0 ? B.footL : B.footR]; f.pos.set(p.x, a.position.y, p.z); f.swing = false; f.yaw = c.yaw; f.pitch = f.lp = 0; f.prev = 0; f.slope.identity() }
    this.legYaw = this.yaw; this.root.copy(a.position); this.last.copy(a.position); this.vel.copy(a.velocity).setY(0); this.lastVel.copy(this.vel); this.acc.set(0, 0, 0); this.vy = 0; this.moving = this.backing = this.turning = false; this.reachDrop = 0
    this.air = up ? 0 : 1; this.airTime = up ? 0 : 0.2; this.airWas = !up; this.crouch = 0; this.sprint = 0; this.move = Math.hypot(this.vel.x, this.vel.z) > 0.35 ? 1 : 0; this.runW = 0; this.slide = 0; this.aim = 0.12
    if (up && c.kind === 'mantle') this.dip.v += 0.9
  }
  /** Up from the ground: the feet stay where they are, everything else is carried on by the ordinary walk. */
  getOff(a) {
    const P = this.sk.pos; this.pitch = clamp(this.pitch, -1.35, 1.35); this.climb = null
    for (const f of this.feet) { const p = P[f.side < 0 ? B.footL : B.footR]; f.pos.set(p.x, a.position.y, p.z); f.swing = false; f.yaw = a.yaw; f.pitch = f.lp = 0; f.prev = 0; f.slope.identity() }
    this.legYaw = this.yaw = a.yaw; this.root.copy(a.position); this.last.copy(a.position); this.vel.copy(a.velocity).setY(0); this.lastVel.copy(this.vel); this.acc.set(0, 0, 0); this.vy = 0; this.moving = this.backing = this.turning = false; this.reachDrop = 0
    this.air = 0; this.airTime = 0; this.airWas = false; this.crouch = a.crouching ? 1 : 0; this.sprint = 0; this.move = Math.hypot(this.vel.x, this.vel.z) > 0.35 ? 1 : 0; this.runW = 0; this.slide = 0
  }
  /** The whole pose of somebody who climbs. a.climb.grip says where hands and feet hold: they stay there, the body moves between them. */
  climbing(a, c, dt, spec, phys) {
    const sk = this.sk, P = sk.pos, R = sk.quat, G = c.grip, now = this.t
    this.last.copy(a.position); this.root.copy(a.position); this.vel.set(a.velocity.x, 0, a.velocity.z); this.shotAge += dt; this.pitch = damp(this.pitch, clamp(a.pitch, -1.35, 1.35), 12, dt); this.reload = 0; this.reloadT = 0
    this.yaw = dampA(this.yaw, c.yaw, 16, dt); this.legYaw = this.yaw; this.yawRate = 0
    this.rise.step(dt); this.recoil.step(dt); this.jolt.step(dt); this.dip.step(dt); const fx = this.fx.step(dt), fz = this.fz.step(dt), fy = this.fy.step(dt), hx = this.hx.step(dt), hz = this.hz.step(dt); this.px.step(dt); this.pz.step(dt)
    const yaw = this.yaw, sy = Math.sin(yaw), cy = Math.cos(yaw), out = (r, u, f, v) => v.set(r * cy - f * sy, u, -r * sy - f * cy) // right, up, forward of the body -> world
    const M = this.body ||= { up: 0, fwd: 0, side: 0, lean: 0, roll: 0, twist: 0, hipLean: 0, hipRoll: 0, hipTwist: 0, look: 0, free: 1 }, own = Math.sin(this.seed * 7.3)
    const F = this.hang ||= { L: V(), R: V() }, pl = this.elbows ||= { L: V(), R: V() }, kn = this.knees ||= { L: V(), R: V() }, toes = this.toes ||= { L: 0, R: 0 }
    M.look = 0.05; M.hipTwist = 0; M.free = 1
    const back = c.enter === 'top', t = back ? Math.max(0, c.dur - c.t) : c.t
    if (c.kind === 'ladder' && !back) {
      const w = c.y / (2 * c.ladder.rung) * Math.PI * 2, high = Math.cos(w - 0.35) // 1: right hand and left foot are up, -1: the other pair
      M.up = 0.845; M.fwd = -0.015 - 0.012 * Math.cos(2 * w); M.side = 0.032 * high; M.lean = 0.07; M.roll = 0.115 * high; M.twist = 0.13 * high; M.hipLean = 0.10; M.hipRoll = -0.10 * high; M.hipTwist = -0.05 * high; M.look = 0.16
      for (const [s, d] of ARMS) { pl[s].set(d * 0.62, -0.85, -0.35); kn[s].set(d * 0.95, 0.15, 0.55); toes[s] = 0.10; F[s].set(d * 0.12, -0.80, 0.02) }
    } else if (c.kind === 'zip') {
      const pull = ss(0, c.catch + 0.25, c.t), th = c.th, land = c.prep, sw = Math.sin(now * 2.3 + this.seed) * 0.05 * (1 - land)
      M.up = lerp(0.95, 0.80, pull); M.fwd = -0.17 * pull; M.side = 0; M.lean = -0.10 * pull + th * 0.35 + 0.16 * land; M.roll = c.ph * 0.5; M.twist = 0.10 * own; M.hipLean = 0.16 + th * 0.9 - 0.42 * land; M.hipRoll = c.ph + 0.05 * own; M.hipTwist = 0.12 * own; M.look = 0.08 - 0.25 * land
      for (const [s, d] of ARMS) {
        pl[s].set(d * 0.85, -0.55, -0.45); kn[s].set(d * 0.25, 0, 1); toes[s] = -0.55 + 0.6 * land; const l = s === 'L' ? 1 : 0
        F[s].set(d * 0.085, lerp(l ? -0.60 : -0.71, l ? -0.62 : -0.72, land), lerp((l ? -0.36 : -0.20) - th * 0.7 + sw * (l ? 1 : -0.6), l ? 0.44 : 0.20, land)).multiplyScalar(1); F[s].x += c.ph * 0.6
        F[s].lerp(t1.set(d * 0.11, -0.86, d * 0.06), 1 - pull)
      }
    } else if (c.kind === 'vault') {
      const u = c.k.over, s0 = Math.sin(Math.PI * clamp(u * 1.08 - 0.04, 0, 1)), side = c.side, kick = ss(0.12, 0.5, u) * (1 - ss(0.6, 0.95, u)), land = ss(0.62, 1, u)
      M.up = 0.93 - 0.06 * s0; M.fwd = 0.02; M.side = -side * 0.10 * kick; M.lean = 0.16 + 0.42 * s0; M.roll = -side * 0.42 * kick; M.twist = side * 0.30 * kick; M.hipLean = 0.10 + 0.05 * s0; M.hipRoll = -side * 0.85 * kick; M.hipTwist = -side * 0.25 * kick; M.look = -0.05
      for (const [s, d] of ARMS) {
        const near = d === side; pl[s].set(d * 0.7, -0.5, -0.8); kn[s].set(d * 0.2 - side * 0.3 * kick, 0.1, 1); toes[s] = -0.35 * (1 - land)
        F[s].set(d * 0.11, near ? -0.74 : -0.80, near ? -0.42 : 0.30).lerp(t1.set(d * 0.09 - side * (near ? 0.42 : 0.56), near ? -0.34 : -0.42, near ? 0.10 : 0.24), kick).lerp(t2.set(d * 0.10, near ? -0.78 : -0.86, near ? -0.30 : 0.26), land)
      }
    } else { // up over an edge
      const { reach, pull, over: o } = this.edgeTime(c, t), side = c.side, wave = Math.sin(Math.PI * clamp(o * 1.02, 0, 1)), press = ss(0.3, 1, pull), rise = ss(0.55, 1, o), tall = c.hang > 0.05 ? 1 : 0
      M.up = lerp(lerp(0.95, 0.93, reach), 0.955, rise) - 0.13 * wave; M.fwd = lerp(-0.03 * reach, -0.05, press) * (1 - o) - 0.17 * wave; M.side = side * 0.03 * wave
      M.lean = lerp(lerp(0.04, -0.07 * tall, reach) + 0.42 * press, 0.10, rise) + 0.42 * wave; M.hipLean = lerp(0.05 + 0.28 * press, 0.05, rise) + 0.40 * wave; const lift = Math.sin(Math.PI * clamp(o * 1.5, 0, 1))
      M.roll = side * (0.06 * Math.sin(Math.PI * pull) - 0.10 * lift); M.twist = side * (0.05 * Math.sin(Math.PI * pull) + 0.12 * lift); M.hipRoll = side * 0.20 * lift; M.hipTwist = -side * 0.16 * lift
      M.look = lerp(lerp(0.05, 0.42 * tall + 0.05, reach) - 0.45 * press, 0, rise) - 0.1 * wave
      for (const [s, d] of ARMS) {
        pl[s].set(d * lerp(0.85, 0.55, press), lerp(-0.6, 0.15, press), lerp(-0.25, -1, press)); kn[s].set(d * lerp(0.55, 0.30, rise), 0.2 * wave, 1); toes[s] = 0
        F[s].set(d * 0.10, lerp(-0.84, -0.78, pull) , lerp(-0.10, -0.24, pull) * (d === side ? 0.4 : 1))
      }
    }
    // ---------- trunk ----------
    const turn = clamp(wrap(a.yaw - yaw), -1.25, 1.25) * M.free, pit = clamp(this.pitch * 0.8 + M.look, -1.0, 0.95)
    ypr(R[B.hips], yaw + M.hipTwist, -M.hipLean + fx * 0.25, M.hipRoll + fz * 0.3); ypr(R[B.chest], yaw + M.twist + turn * 0.16 + fy, -M.lean + fx + Math.sin(now * 3.1) * 0.01, M.roll + fz); R[B.spine].copy(R[B.hips]).slerp(R[B.chest], 0.5)
    ypr(R[B.head], yaw + turn, pit - M.lean * 0.25 + hx, M.roll * 0.4 + hz); R[B.neck].copy(R[B.chest]).slerp(R[B.head], 0.5)
    P[B.hips].copy(a.position).add(out(M.side, M.up - this.sunk, M.fwd, t1)); R[B.clavL].copy(R[B.chest]); R[B.clavR].copy(R[B.chest]); this.chain()
    // ---------- hands: where they hold is fixed. Shoulders go up towards them, then the body follows if an arm is too short ----------
    const T = this.tips ||= { L: V(), R: V() }, qH = this.turns ||= { L: Q(), R: Q() }, max = (LEN.upper + LEN.fore) * 0.992
    for (const [s, d] of ARMS) {
      const g = d < 0 ? G.hL : G.hR, free = t4.set(d * 0.19, -0.36, -0.27).applyQuaternion(R[B.chest]).add(P[B.neck]); ypr(q3, yaw + d * 0.45, 0.25, d * -0.3)
      if (g.on > 0) { basisQuat(g.f, t5.copy(g.b).negate(), q1).multiply(HOLD[s]); T[s].copy(GRIP[s].wrist).applyQuaternion(q1).add(g.p); if (!g.bar) T[s].y += 0.012; T[s].lerp(free, 1 - g.on); qH[s].copy(q1).slerp(q3, 1 - g.on) } else { T[s].copy(free); qH[s].copy(q3) }
      const lift = clamp((T[s].y - P[B['arm' + s]].y) / 0.45, -0.25, 1), ahead = clamp(-(T[s].x - P[B['arm' + s]].x) * sy - (T[s].z - P[B['arm' + s]].z) * cy, 0, 0.5)
      ypr(q2, d * ahead * 0.7, 0, d * lift * (0.42 + 0.33 * Math.max(0, lift))); R[B['clav' + s]].copy(R[B.chest]).multiply(q2)
    }
    this.chain(); t4.set(0, 0, 0)
    for (let i = 0; i < 3; i++) for (const [s, d] of ARMS) { const g = d < 0 ? G.hL : G.hR; if (g.w < 0.7) continue; t1.subVectors(T[s], P[B['arm' + s]]).sub(t4); const len = t1.length(); if (len > max) t4.addScaledVector(t1, (len - max) / len * (g.w > 0.9 ? 1 : (g.w - 0.7) * 5)) }
    this.pullX = damp(this.pullX || 0, t4.x, 60, dt); this.pullY = damp(this.pullY || 0, t4.y, 60, dt); this.pullZ = damp(this.pullZ || 0, t4.z, 60, dt); P[B.hips].x += this.pullX; P[B.hips].y += this.pullY; P[B.hips].z += this.pullZ; this.chain()
    for (const [s, d] of ARMS) {
      const g = d < 0 ? G.hL : G.hR, p = pl[s]; pole.copy(out(p.x, p.y, p.z, t1)); limb(sk, B['arm' + s], B['fore' + s], B['hand' + s], LIMB['arm' + s], T[s], pole); R[B['hand' + s]].copy(qH[s]).multiply(GRIP[s].fromBind); this.wrist(s)
      this.slip[d < 0 ? 'hL' : 'hR'] = g.w > 0.95 ? P[B['hand' + s]].distanceTo(T[s]) : 0
    }
    // ---------- feet ----------
    let need = -1 // a planted foot out of reach holds the hips down
    for (const [s, d] of ARMS) { const g = d < 0 ? G.fL : G.fR; if (g.w < 0.6 || c.kind === 'zip') continue; ypr(q1, yaw, lerp(0, 0.85, g.wall), 0); t3.copy(g.p).sub(t2.copy(SOLE).applyQuaternion(q1)); const p = P[B['thigh' + s]], m = (LEN.thigh + LEN.shin) * 0.985, dx = t3.x - p.x, dz = t3.z - p.z; need = Math.max(need, (p.y - t3.y - Math.sqrt(Math.max(0.04, m * m - dx * dx - dz * dz))) * ss(0.6, 0.95, g.w)) }
    const floor = c.kind === 'zip' ? phys.groundAt(a.position.x + sy * 0.45, a.position.z + cy * 0.45, a.position.y + 0.5, 0.9) || phys.groundAt(a.position.x, a.position.z, a.position.y + 0.5, 0.9) : null // still above the platform: the legs are drawn up
    this.sunk = damp(this.sunk, clamp(need + this.sunk, 0, 0.2), 50, dt)
    for (const [s, d] of ARMS) {
      const g = d < 0 ? G.fL : G.fR, th = B['thigh' + s], ft = B['foot' + s], f = this.feet[d < 0 ? 0 : 1]
      const splay = d * (c.kind === 'ladder' && !back ? -0.34 : -0.12); ypr(q1, yaw + splay, lerp(c.kind === 'ladder' && !back ? toes[s] : 0, 0.85, g.wall), 0) // toes up against a wall, flat on a rung or an edge
      ypr(q2, yaw + splay * 0.5, toes[s], 0); q3.copy(q2).slerp(q1, g.w)
      t3.copy(g.p); t2.copy(SOLE).applyQuaternion(q1); t3.sub(t2); if (g.wall > 0) t3.addScaledVector(c.n, 0.03 * g.wall)
      out(F[s].x, F[s].y, F[s].z, t1).add(P[B.hips]); t3.lerp(t1, 1 - ss(0, 1, g.w))
      if (floor) { const low = floor.y + ANKLE + 0.09; if (t3.y < low) { t3.y = low; q3.slerp(ypr(q2, yaw, 0, 0), 0.7) } }
      const far = t3.distanceTo(P[th]) - (LEN.thigh + LEN.shin) * 0.985 // the body has gone on: the heel comes up, the ball of the foot stays
      if (far > 0 && g.w > 0.5 && !g.wall && c.kind !== 'ladder') { ypr(q2, 0, -Math.min(1, far * 9) * g.w, 0); q3.multiply(q2); t3.copy(g.p).sub(t2.copy(SOLE).applyQuaternion(q3)) }
      const k = kn[s]; pole.copy(out(k.x, k.y, k.z, t1)); limb(sk, th, B['shin' + s], ft, LIMB['leg' + s], t3, pole)
      R[ft].copy(q3); this.toe(s); ypr(q2, 0, -0.12 * (1 - g.w), 0); R[B['toe' + s]].copy(q3).multiply(q2)
      this.slip[d < 0 ? 'fL' : 'fR'] = g.w > 0.95 ? P[ft].distanceTo(t3) : 0; f.pos.set(P[ft].x, a.position.y, P[ft].z); f.ankle.copy(P[ft])
    }
    // ---------- the gun hangs on the back, a pistol sits at the hip ----------
    const [at, r] = spec.pistol ? SLUNG.pistol : SLUNG.rifle, bone = spec.pistol ? B.hips : B.chest
    ypr(q1, r[0], r[1], r[2]); this.gunQuat.copy(R[bone]).multiply(q1); this.gunPos.set(at[0], at[1] + (spec.pistol ? 0.22 : 0), at[2]).applyQuaternion(R[bone]).add(P[bone]); this.fist = G.hL.bar > 0 && G.hL.w > 0.5
    this.speed = a.velocity.length(); this.aim = this.sprint = 0; this.air = 1
  }
  edgeTime(c, t) { const e = this.when ||= { reach: 0, pull: 0, over: 0 }; e.reach = ss(0, c.ta, t); e.pull = clamp((t - c.ta) / (c.tb - c.ta), 0, 1); e.over = clamp((t - c.tb) / (c.dur - c.tb), 0, 1); return e }

  /** A running leg in the air. The key poses say how it moves under the hip; the ends are bent to the real push-off and to the place it will land on. */
  swingRun(f, hip, out, bob, mid, duty, mv) {
    const G = this.runW, w = (f.rw = Math.min(f.w, f.rw + 6 * this.dt)), s = Math.sin(this.legYaw), c = Math.cos(this.legYaw), from = 1 - ss(0, 0.5, w), to = ss(0.4, 1, w)
    swingLeg(this.fast, 0); let x0 = f.from0.x - leg.x, y0 = f.from0.y - leg.y; const z0 = f.from0.z
    swingLeg(this.fast, 1); const left = f.left // seconds until it lands
    ypr(q1, f.toYaw, 0, 0); t1.set(0, ANKLE * Math.cos(STRIKE) - HEEL * Math.sin(STRIKE), HEEL - HEEL * Math.cos(STRIKE) - ANKLE * Math.sin(STRIKE)).applyQuaternion(q1).add(f.to).sub(hip) // ankle at the landing, from the hip joint as it is now
    t1.x -= this.vel.x * left; t1.y -= this.vy * left; t1.z -= this.vel.z * left
    const fall = -lerp(0.041, 0.038, this.fast) * Math.cos(duty * 2 * Math.PI) * mv - bob; t1.y -= fall * (1 - w) // the hip will be at another height by then
    const x1 = -t1.x * s - t1.z * c - leg.x, y1 = t1.y - leg.y, z1 = t1.x * c - t1.z * s
    swingLeg(this.fast, w)
    const x = leg.x + x0 * from + x1 * to, y = leg.y + y0 * lerp(from, 1 - ss(0, 0.32, w), Math.min(1, Math.abs(this.hill) * 3)) + y1 * to, z = lerp(z0, z1, ss(0, 1, w)), p = f.pitch
    t2.set(-x * s + z * c, y, -x * c - z * s)
    if (w < 0.2) { const far = (LEN.thigh + LEN.shin) * (0.9985 - lerp(0.4, 3.6, this.fast) * w * w), len = t2.length(); if (len > far) t2.multiplyScalar(far / len) } // the knee starts to fold as soon as the toe has left
    t2.add(hip)
    // the ball of the foot stays above the ground between the two places, a little early on the way up (stairs)
    const gx = f.to.x - f.from.x, gz = f.to.z - f.from.z, rise = f.to.y - f.from.y, way = clamp(((t2.x - f.from.x) * gx + (t2.z - f.from.z) * gz) / Math.max(gx * gx + gz * gz, 0.04), 0, 1)
    const low = f.from.y + rise * (rise > 0 ? Math.min(1, way * 1.4) : way) + ss(0.25, 0.5, Math.abs(this.hill)) * 0.08 * Math.sin(Math.PI * way) + ANKLE * Math.cos(p) + (p > 0 ? -BALL : HEEL) * Math.abs(Math.sin(p)); if (t2.y < low) t2.y = low
    out.lerp(t2, G)
  }

  /** Spread the roll of the hand along the forearm so the sleeve does not wring. */
  wrist(s) {
    const R = this.sk.quat, P = this.sk.pos, fore = B['fore' + s], tw = B['twist' + s], ax = FORE_AXIS[s]
    q1.copy(R[fore]).invert().multiply(R[B['hand' + s]]); const d = q1.x * ax.x + q1.y * ax.y + q1.z * ax.z
    let ang = 2 * Math.atan2(d, q1.w); ang = wrap(ang) * 0.6
    q2.setFromAxisAngle(ax, ang); R[tw].copy(R[fore]).multiply(q2); P[tw].lerpVectors(P[fore], P[B['hand' + s]], 0.12 / LEN.fore)
  }

  /** Left hand during a reload: magazine out, down to the pouch, back in, slap the bolt, fore-end. t3 in and out. */
  reloadHand(spec, target, q, chestYaw, lean) {
    const T = spec.reloadTime || 2.1, per = spec.perShell, k = per ? (this.reloadT % T) / T : clamp(this.reloadT / T, 0, 1)
    const qGun = this.gunQuat, pGun = this.gunPos, at = (x, y, z, out) => out.set(x, y, z).add(GRIP.L.wrist).applyQuaternion(qGun).add(pGun)
    const well = at(per ? 0 : 0.0, -0.10, -0.075, t1), pouch = t2.set(-0.10, -0.24, -0.255); ypr(q2, chestYaw, -lean * 0.6, 0); pouch.applyQuaternion(q2).add(this.sk.pos[B.neck])
    pouch.y -= 0.02; if (this.kind === 'lie') pouch.copy(this.pouch)
    const bolt = at(-0.035, 0.035, 0.02, t4)
    ypr(q3, chestYaw + 0.5, 0.5, -0.9)
    let w
    if (per) { // one shell at a time: pouch <-> loading port
      w = 0.5 - 0.5 * Math.cos(k * Math.PI * 2); pB.lerpVectors(pouch, well, w); qB.copy(q3).slerp(qGun, w)
    } else {
      pB.copy(target); qB.copy(q)
      const seg = (a, b) => ss(a, b, k)
      pB.lerp(well, seg(0.04, 0.16)); w = seg(0.20, 0.36); pB.lerp(pouch, w); qB.slerp(q3, w)
      w = seg(0.42, 0.60); pB.lerp(well, w); qB.slerp(qGun, w); pB.y += Math.sin(seg(0.60, 0.68) * Math.PI) * 0.025
      pB.lerp(bolt, seg(0.70, 0.80)); pB.addScaledVector(this.ahead, -0.05 * Math.sin(seg(0.80, 0.88) * Math.PI)); pB.lerp(target, seg(0.88, 1))
    }
    target.lerp(pB, this.reload); q.slerp(qB, this.reload)
  }

  /** Advances the step cycle. A foot is either locked to a world point or on its way to the next one. */
  gait(dt, speed, duty, rate, phys, F, run) {
    const [l, r] = this.feet, grounded = this.airTime < 0.09, going = speed > 0.35 && grounded
    if (!grounded || this.slide > 0.5) { this.moving = false; return }
    if (going && !this.moving) { // start on the foot that is furthest behind
      const back = (l.pos.x - r.pos.x) * this.vel.x + (l.pos.z - r.pos.z) * this.vel.z < 0 ? 0 : 1
      this.phase = duty - back * 0.5 - 0.002; this.moving = true
      this.feet.forEach((f, i) => { f.prev = (this.phase + i * 0.5 + 1) % 1 })
    }
    if (!going) this.moving = false
    if (this.moving) this.phase = (this.phase + rate * dt + 1) % 1
    if (this.moving && speed > 1) { // turned round: whichever foot is now in front takes the weight, the other one steps
      const ux = this.vel.x / speed, uz = this.vel.z / speed
      if (ux * this.goX + uz * this.goZ < -0.2) {
        const i = l.pos.x * ux + l.pos.z * uz > r.pos.x * ux + r.pos.z * uz ? 0 : 1, front = this.feet[i], rear = this.feet[1 - i]
        this.phase = (1.01 - i * 0.5) % 1; front.prev = 0.005; if (front.swing) front.w = Math.max(front.w, 0.75)
        if (!rear.swing) rear.prev = Math.min(duty - 0.001, 0.505)
      }
      this.goX = ux; this.goZ = uz
    }
    const G = this.runW, near = Math.max(G, run * clamp(F, 0, 1)), front = lerp(0.20, 0.275, this.fast) + this.hill * 0.32, bx = this.hipX * near, bz = this.hipZ * near
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], other = this.feet[1 - i]
      if (this.moving) {
        const p = (this.phase + i * 0.5) % 1
        if (!f.swing && f.prev < duty && p >= duty) this.lift(f, 0.05 + 0.05 * run)
        f.prev = p; f.stance = p > 0.75 ? 0 : clamp(p / duty, 0, 1) // above 0.75: just landed, a moment early
        // overstretched, for example after a sudden change of direction: step early
        const dy = Math.max(0, f.pos.y - this.root.y), dx = f.pos.x - this.root.x - bx, dz = f.pos.z - this.root.z - bz, far2 = dx * dx + dz * dz + dy * dy // dy: running down steep stairs
        if (!f.swing && !other.swing && far2 > 0.40 + 0.14 * G) { this.lift(f, 0.06); this.phase = (duty + 0.01 - i * 0.5 + 1) % 1; this.feet.forEach((q, j) => { q.prev = (this.phase + j * 0.5) % 1 }) }
        else if (!f.swing && far2 > 0.40 + 0.14 * G) this.lift(f, 0.08) // left behind while the other foot is still in the air
        if (f.swing) {
          // land when the cycle says so, however early or late this step began
          const quick = (1 - f.w) * 0.16, due = f.w > 0.5 && p < duty * 0.5 ? quick : Math.max((1 - p) / Math.max(rate, 0.4), quick)
          f.w += (1 - f.w) * dt / Math.max(due, dt); if (f.w > 0.995) f.w = 1
          const left = Math.max(0, due - dt), st = duty / Math.max(rate, 0.4), lead = left + lerp(st * (0.46 + 0.04 * F - 0.08 * near), front / Math.max(speed, 1), G); f.left = left
          const w = f.side * lerp(lerp(0.105, 0.06, run), 0.055, G) * lerp(1, 1.1, this.crouch), s = Math.sin(this.legYaw), c = Math.cos(this.legYaw)
          f.to.x = this.root.x + bx + this.vel.x * lead + w * c; f.to.z = this.root.z + bz + this.vel.z * lead - w * s
        }
      } else {
        f.stance = 0.3
        this.ideal(f, t1); const e = Math.hypot(t1.x - f.pos.x, t1.z - f.pos.z), y = Math.abs(wrap(this.footYaw(f) - f.yaw))
        if (!f.swing && !other.swing && (e > 0.10 || y > 0.5) && e + y * 0.2 >= Math.hypot(this.ideal(other, t2).x - other.pos.x, t2.z - other.pos.z) + Math.abs(wrap(this.footYaw(other) - other.yaw)) * 0.2 - 0.02) this.lift(f, 0.035 + Math.min(e, 0.5) * 0.09)
        if (f.swing) { f.w += dt / 0.27; f.to.x = t1.x; f.to.z = t1.z; f.left = Math.max(0, 1 - f.w) * 0.27 }
      }
      if (f.swing) {
        if (!f.probed || (f.probed < 2 && f.w > (G > 0.5 ? 0.4 : 0.6)) || (f.probed < 3 && f.w > (G > 0.5 ? 0.75 : 0.85))) { // look for the ground a few times per step, not every frame
          // follow the ground out there in short pieces: from here alone the search would start under a slope that rises ahead
          const ex = f.to.x - this.root.x, ez = f.to.z - this.root.z, n = Math.min(4, 1 + Math.floor(Math.hypot(ex, ez) / 0.7)); let y = this.root.y, g = null
          for (let j = 1; j <= n; j++) { g = phys.groundAt(this.root.x + ex * j / n, this.root.z + ez * j / n, y + 0.55, 1.5); if (g) y = g.y }
          f.to.y = g ? g.y : this.root.y + this.vy * (f.left || 0); f.probed++
          if (g && g.normal.y < 0.999) f.slope2 ? f.slope2.setFromUnitVectors(UP, g.normal) : (f.slope2 = Q().setFromUnitVectors(UP, g.normal)); else f.slope2?.identity()
          if (f.probed === 1 && f.w > 0.6) f.probed = f.w > 0.85 ? 3 : 2
        }
        f.toYaw = this.footYaw(f)
        const w = Math.min(f.w, 1), s = w * w * (3 - 2 * w)
        // cover the same share of what is left each frame, so a target that moves never makes the foot jump
        const k = s >= 1 ? 1 : clamp((s - f.done) / (1 - f.done), 0, 1); f.done = Math.min(s, 0.99)
        let mx = (f.to.x - f.pos.x) * k, mz = (f.to.z - f.pos.z) * k; const m = Math.hypot(mx, mz), top = Math.max(6, 2.6 * speed) * dt
        if (m > top) { mx *= top / m; mz *= top / m }
        f.pos.x += mx; f.pos.z += mz
        // never further from the body than the leg can reach
        const rx = f.pos.x - this.root.x - bx, rz = f.pos.z - this.root.z - bz, far = Math.hypot(rx, rz), reach = 0.60 + 0.06 * run
        if (far > reach) { f.pos.x = this.root.x + bx + rx * reach / far; f.pos.z = this.root.z + bz + rz * reach / far }
        const off = Math.hypot(f.to.x - f.pos.x, f.to.z - f.pos.z)
        if (f.w >= 1 && off > 0.04) { if (m > top && far <= reach) f.w = 0.97 } // still on its way
        if (f.w >= 1) { const g = phys.groundAt(f.pos.x, f.pos.z, this.root.y + 0.55, 1.5); f.to.y = g ? g.y : this.root.y } // the ground exactly where it lands: stairs, ledges
        f.lift = Math.sin(Math.PI * Math.min(1, w ** lerp(0.85, 0.72, this.sprint))) * f.arc * (this.moving ? 1 + run * (1.6 + 0.7 * this.sprint) * clamp(F, 0, 1) : 1)
        f.pos.y = lerp(f.from.y, f.to.y, s) + f.lift; f.yaw = f.fromYaw + wrap(f.toYaw - f.fromYaw) * s
        if (f.slope2) f.slope.slerp(f.slope2, s)
        if (f.w >= 1) { f.pos.x = lerp(f.pos.x, f.to.x, G); f.pos.z = lerp(f.pos.z, f.to.z, G); f.swing = false; f.lift = 0; f.pos.y = f.to.y }
      }
      // heel and toe
      const fw = ss(-0.35, 0.35, F), amt = this.moving ? 0.35 + 0.65 * Math.abs(F) : 0, q = f.stance
      const strike = lerp(0.30, lerp(-0.26, -0.06, run), fw) * amt, off = lerp(-0.12, lerp(0.62, 0.85, run), fw) * amt, peak = lerp(0.25, lerp(0.75, 1.25, run), fw) * amt
      let want
      if (f.swing) { const w = Math.min(f.w, 1); want = lerp(lerp(f.fromPitch, peak, ss(0, 0.28, w)), strike, ss(0.32, 0.95, w)) } else want = strike * (1 - ss(0, 0.16, q)) + off * ss(0.52, 1, q)
      if (!this.moving && f.side > 0) want += this.crouch * 1.05 // kneeling on the right knee
      f.lp = damp(f.lp, want, f.swing ? 40 : this.moving ? 34 : 14, dt); f.pitch = f.lp
      if (G > 0.001) { // running: the foot follows the shin, lands nearly flat, and rolls over the ball until the leg is straight behind
        let p
        if (f.swing) { const w = f.rw; p = f.fromPitch - swingLeg(this.fast, 0).pitch; const e = STRIKE - swingLeg(this.fast, 1).pitch; p = swingLeg(this.fast, w).pitch + p * (1 - ss(0, 0.4, w)) + e * ss(0.5, 1, w) }
        else p = STRIKE * (1 - ss(0, 0.2, q)) + lerp(1.0, 1.17, this.fast) * Math.pow(clamp((q - 0.4) / 0.6, 0, 1), 1.6)
        f.pitch = lerp(f.lp, p, G)
      }
    }
  }
  lift(f, arc) { const s = Math.sin(this.legYaw), c = Math.cos(this.legYaw); f.from0.set(-f.at.x * s - f.at.z * c, f.at.y, f.at.x * c - f.at.z * s); f.swing = true; f.rw = 0; f.w = 0; f.done = 0; f.probed = 0; f.from.copy(f.pos); f.fromYaw = f.yaw; f.fromPitch = f.pitch; f.arc = arc; f.to.copy(f.pos) }

  /** Ankle position for a foot root on the ground with the heel raised (pitch > 0) or the toes raised (< 0). */
  poseFoot(f, a) {
    if (this.air > 0.5) { // follow the body; touch down where the legs are
      const s = Math.sin(this.legYaw), c = Math.cos(this.legYaw), x = f.side * 0.11, z = f.side < 0 ? -0.18 : 0.2
      f.pos.set(this.root.x + x * c + z * s, a.position.y, this.root.z - x * s + z * c); f.swing = false; f.yaw = this.footYaw(f); f.slope.identity(); f.pitch = f.lp = 0.4
    }
    else if (this.slide > 0.5) { // sliding: left leg out in front, right leg folded under
      const s = Math.sin(this.legYaw), c = Math.cos(this.legYaw), x = f.side * 0.12, z = f.side < 0 ? -0.66 : 0.10, k = 1 - Math.exp(-18 * this.dt)
      f.pos.x += this.vel.x * this.dt; f.pos.z += this.vel.z * this.dt
      f.pos.x += (this.root.x + x * c + z * s - f.pos.x) * k; f.pos.z += (this.root.z - x * s + z * c - f.pos.z) * k; f.pos.y += (this.root.y - f.pos.y) * k
      f.swing = false; f.yaw = this.footYaw(f); f.pitch += ((f.side < 0 ? -0.45 : 1.0) - f.pitch) * k
    }
    const p = f.pitch, piv = p > 0 ? BALL : HEEL, c = Math.cos(p), s = Math.sin(p), y = ANKLE, z = -piv
    // rotate the ankle about the ball or the heel. raising the heel tips it up and forward
    t1.set(0, y * c + z * s, piv + z * c - y * s); if (p <= 0) t1.set(0, y * c + z * s, piv + z * c - y * s)
    ypr(q1, f.yaw, 0, 0); t1.applyQuaternion(q1).applyQuaternion(f.slope); f.ankle.copy(f.pos).add(t1)
  }
}
