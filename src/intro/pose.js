import * as THREE from 'three'
import { B, BIND, LIMB, GRIP, basisQuat } from '../soldiers/rig.js'

// Poses for the game's soldiers, written straight into their skeleton. A pose is a plain object of small arrays (degrees and metres),
// so poses can be blended, delayed and shaken like any other number. Hands and feet are reached for with two-bone IK.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), D = Math.PI / 180
const X = V(), n = V(), o = V(), h = V(), u = V(), l = V(), d = V(), e = new THREE.Euler(), qa = Q(), qb = Q(), qr = Q()
const basis = new THREE.Matrix4()
const parent = {}; for (const [c, p] of [['spine', 'hips'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck'], ['clavL', 'chest'], ['clavR', 'chest'], ['armL', 'clavL'], ['armR', 'clavR'], ['thighL', 'hips'], ['thighR', 'hips']]) parent[c] = p
const off = {}; for (const c in parent) off[c] = BIND[B[c]].clone().sub(BIND[B[parent[c]]])
const TOE = { L: BIND[B.toeL].clone().sub(BIND[B.footL]), R: BIND[B.toeR].clone().sub(BIND[B.footR]) }

/** Everything about a body. r: rotation in degrees [pitch, yaw, roll] about its own right, up and back axes. Hands and feet: place in the body's frame, poles: the way knee and elbow point. */
export const REST = {
  hips: [0, 0.97, 0], hipsR: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  handL: [-0.32, 0.92, -0.18], handR: [0.32, 0.92, -0.18], handLR: [0, 0, 0], handRR: [0, 0, 0], poleL: [-0.5, -0.3, 0.8], poleR: [0.5, -0.3, 0.8],
  footL: [-0.12, 0.095, 0.02], footR: [0.12, 0.095, 0.02], footLR: [0, 8, 0], footRR: [0, -8, 0], kneeL: [-0.12, 0, -1], kneeR: [0.12, 0, -1], clavL: [0, 0, 0], clavR: [0, 0, 0],
}
export const pose = (over = {}, base = REST) => { const p = {}; for (const k in REST) p[k] = [...(over[k] || base[k])]; return p }
export function mix(a, b, t, out = {}) { for (const k in REST) { const x = a[k], y = b[k], z = out[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) z[i] = x[i] + (y[i] - x[i]) * t } return out }
export function add(p, k, x, y, z) { p[k][0] += x; p[k][1] += y; p[k][2] += z; return p }
export function mirrorPose(p) { const q = {}, f = { pos: (v) => [-v[0], v[1], v[2]], rot: (v) => [v[0], -v[1], -v[2]] }; for (const k in REST) { const s = k.replace(/^(hand|foot|pole|knee|clav)(L|R)/, (_, a, b) => a + (b === 'L' ? 'R' : 'L')); q[k] = (/R$/.test(k) && /^(hipsR|hand.R|foot.R)$/.test(k)) || ['spine', 'chest', 'neck', 'head', 'clavL', 'clavR'].includes(k) ? f.rot(p[s]) : f.pos(p[s]) } return q }
const keyTime = (keys, t) => { let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++; return i }
/** keys: [[time, pose, ease?], ...] */
export function play(keys, t, out) { const i = keyTime(keys, t), [a, p, ez] = keys[i], [b, q] = keys[Math.min(keys.length - 1, i + 1)]; let k = THREE.MathUtils.clamp((t - a) / Math.max(1e-6, b - a), 0, 1); k = ez ? ez(k) : k * k * (3 - 2 * k); return mix(p, q, k, out) }

export function reach(sk, a, b, c, def, target, pole) {
  const P = sk.pos, R = sk.quat; X.subVectors(target, P[a]); let dist = X.length(); const max = def.l1 + def.l2 - 0.004, min = Math.abs(def.l1 - def.l2) + 0.02; n.copy(X).divideScalar(dist || 1); dist = Math.min(max, Math.max(min, dist))
  o.copy(pole).addScaledVector(n, -pole.dot(n)); if (o.lengthSq() < 1e-8) o.set(n.y, -n.x, 0); o.normalize(); h.crossVectors(o, n)
  const ca = (def.l1 * def.l1 + dist * dist - def.l2 * def.l2) / (2 * def.l1 * dist), sa = Math.sqrt(Math.max(0, 1 - ca * ca))
  P[b].copy(P[a]).addScaledVector(n, ca * def.l1).addScaledVector(o, sa * def.l1); P[c].copy(P[a]).addScaledVector(n, dist)
  u.subVectors(P[b], P[a]); l.subVectors(P[c], P[b]); R[a].copy(basisQuat(u, h, qa)).multiply(def.upper); R[b].copy(basisQuat(l, h, qa)).multiply(def.lower)
}
const twist = (q, axis, amount, out) => { d.set(q.x, q.y, q.z); const k = d.dot(axis); return out.set(axis.x * k, axis.y * k, axis.z * k, q.w).normalize() }
const foreAxis = { L: BIND[B.handL].clone().sub(BIND[B.foreL]).normalize(), R: BIND[B.handR].clone().sub(BIND[B.foreR]).normalize() }

/** One actor of the film: a soldier of the game with a place, a pose and maybe a gun. */
export class Puppet {
  constructor(fig) { this.fig = fig; this.sk = fig.skel; this.pos = V(); this.quat = Q(); this.t = [V(), V(), V(), V()]; this.gunPos = V(); this.gunQuat = Q(); this.held = 0; this.actor = { position: V(), velocity: V(), yaw: 0, pitch: 0, crouching: false, sprinting: false, ads: 0, reloading: false, grounded: true, alive: true, weaponId: fig.spec?.id || 'ar' }; this.now = pose(); this.scale = 1 }
  show(on) { this.fig.mesh.visible = on; this.fig.gun.visible = on && this.held !== null }
  /** Body-frame point to world. */
  world(a, out) { return out.set(a[0], a[1], a[2]).applyQuaternion(this.quat).add(this.pos) }
  /** Writes pose p. gun: { pos:[...], rot:[...] } in the body frame puts the rifle there; grip 'both' | 'R' | 'L' takes the hands to it. */
  set(p, gun, grip = 'both') {
    const plan = this.plan, { pos: P, quat: R } = this.sk, rot = (i, par, a) => R[i].copy(par).multiply(qa.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ')))
    this.world(p.hips, P[B.hips]); rot(B.hips, this.quat, p.hipsR)
    for (const c of ['spine', 'chest', 'neck', 'head', 'clavL', 'clavR', 'armL', 'armR', 'thighL', 'thighR']) { const i = B[c], j = B[parent[c]]; P[i].copy(off[c]).applyQuaternion(R[j]).add(P[j]); if (p[c]) rot(i, R[j], p[c]); else R[i].copy(R[j]); if (plan && c === 'neck') R[i].copy(R[j]).slerp(plan.head, 0.46); if (plan && c === 'head') R[i].copy(plan.head) }
    if (gun) { this.world(gun.pos, this.gunPos); this.gunQuat.copy(this.quat).multiply(qa.setFromEuler(e.set(gun.rot[0] * D, gun.rot[1] * D, gun.rot[2] * D, 'YXZ'))) }
    const spec = this.fig.spec
    for (const s of ['L', 'R']) {
      const hand = B['hand' + s], on = gun && spec && (grip === 'both' || grip === s), t = this.t[0]
      if (on) { t.copy(s === 'R' ? spec.right : spec.left).add(GRIP[s].wrist).applyQuaternion(this.gunQuat).add(this.gunPos); qr.copy(this.gunQuat).multiply(GRIP[s].fromBind) }
      else this.world(p['hand' + s], t)
      n.set(...p['pole' + s]).applyQuaternion(this.quat); this.t[1].copy(n)
      if (plan) this.lean(s, plan[s]); else reach(this.sk, B['arm' + s], B['fore' + s], hand, LIMB['arm' + s], t, this.t[1])
      if (on) R[hand].copy(qr); else rot(hand, R[B['fore' + s]], p['hand' + s + 'R'])
      this.forearm(s)
      const foot = B['foot' + s], toe = B['toe' + s]; this.world(p['foot' + s], t); this.t[1].set(...p['knee' + s]).applyQuaternion(this.quat); reach(this.sk, B['thigh' + s], B['shin' + s], foot, LIMB['leg' + s], t, this.t[1])
      const a = p['foot' + s + 'R']; R[foot].copy(this.quat).multiply(qa.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ'))); P[toe].copy(TOE[s]).applyQuaternion(R[foot]).add(P[foot]); R[toe].copy(R[foot])
    }
    if (plan?.cradle && spec) this.cradle(plan.cradle); this.sk.dirty = true; if (gun || plan?.cradle) this.gun()
  }
  /** The forearm twists half way with the hand. */
  forearm(s) { const { pos: P, quat: R } = this.sk, f = B['fore' + s], tw = B['twist' + s]; qb.copy(R[f]).invert().multiply(R[B['hand' + s]]); twist(qb, foreAxis[s], 1, qr); qa.identity().slerp(qr, 0.5); R[tw].copy(R[f]).multiply(qa); P[tw].copy(BIND[tw]).sub(BIND[f]).applyQuaternion(R[f]).add(P[f]) }
  /** An arm that rests on its elbow: o.elbow and o.wrist are places in the world. The shoulder gives way a little, so that the elbow stays where it was put. */
  lean(s, o) {
    const P = this.sk.pos, R = this.sk.quat, a = B['arm' + s], b = B['fore' + s], c = B['hand' + s], def = LIMB['arm' + s]; u.subVectors(o.elbow, P[a]); const far = u.length(), give = THREE.MathUtils.clamp(far - def.l1, -0.06, 0.06); u.divideScalar(far); P[a].addScaledVector(u, give); P[B['clav' + s]].addScaledVector(u, give * 0.5)
    P[b].copy(P[a]).addScaledVector(u, def.l1); this.slip = Math.max(this.slip || 0, Math.abs(far - give - def.l1)); l.subVectors(o.wrist, P[b]).normalize(); P[c].copy(P[b]).addScaledVector(l, def.l2)
    n.subVectors(P[c], P[a]).normalize(); X.subVectors(P[b], P[a]); X.addScaledVector(n, -X.dot(n)).normalize(); h.crossVectors(X, n); R[a].copy(basisQuat(u, h, qa)).multiply(def.upper); R[b].copy(basisQuat(l, h, qa)).multiply(def.lower)
  }
  /** The rifle lies on its side across both forearms, muzzle to the left. */
  cradle({ tilt = 0, along = 0.02, up = 0.024, roll = -72, nose = 4 }) {
    const P = this.sk.pos, r = this.t[2].lerpVectors(P[B.foreR], P[B.handR], 0.42 - 0.24 * tilt), g = this.t[3].lerpVectors(P[B.foreL], P[B.handL], 0.42 + 0.24 * tilt); r.y += up; g.y += up
    // -Z runs from the right arm to the left one
    X.subVectors(g, r).normalize(); X.y += Math.sin(nose * Math.PI / 180); X.normalize(); d.set(0, 1, 0); basis.lookAt(o.set(0, 0, 0), X, d); this.gunQuat.setFromRotationMatrix(basis).multiply(qa.setFromEuler(e.set(0, 0, roll * D))); this.gunPos.lerpVectors(r, g, 0.5).addScaledVector(X, -0.10 - along)
  }
  gun() { this.fig.gun.position.copy(this.gunPos); this.fig.gun.quaternion.copy(this.gunQuat) }
  /** The game's own walking, running and aiming. */
  walk(dt, phys) { const f = this.fig; f.anim.update(this.actor, dt, f.spec, phys); this.gunPos.copy(f.anim.gunPos); this.gunQuat.copy(f.anim.gunQuat); this.gun() }
  startWalk(x, y, z, yaw, more = {}) { const a = this.actor; a.position.set(x, y, z); a.velocity.set(0, 0, 0); a.yaw = yaw; a.pitch = 0; Object.assign(a, { crouching: false, sprinting: false, ads: 0, grounded: true, alive: true }, more); this.fig.anim.reset(a) }
  /** Falls, driven by the game's ragdoll. */
  drop(info) { const f = this.fig; f.rag.start(f.anim, this.actor, f.spec, info) }
  fall(dt, phys) { const f = this.fig; f.rag.update(dt, phys, -1e4); this.gunPos.copy(f.rag.gunPos); this.gunQuat.copy(f.rag.gunQuat); this.gun() }
  /** World place of a bone. */
  at(name, out = V()) { return out.copy(this.sk.pos[B[name]]) }
}
export { B }
