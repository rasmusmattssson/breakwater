import * as THREE from 'three'
import { B, BIND, LIMB, LEN, ARM_F, basisQuat, mirror } from './rig.js'

// Ragdoll made of fifteen verlet points and distance limits, colliding as spheres with the level.
// Bones are written back as rotations from the pelvis outwards, so the skin never stretches.

const V = () => new THREE.Vector3()
const { clamp, lerp } = THREE.MathUtils
const HL = 0, HR = 1, SL = 2, SR = 3, HD = 4, EL = 5, ER = 6, WL = 7, WR = 8, KL = 9, KR = 10, AL = 11, AR = 12, TL = 13, TR = 14, N = 15
const RAD = [0.125, 0.125, 0.13, 0.13, 0.145, 0.055, 0.055, 0.045, 0.045, 0.078, 0.078, 0.062, 0.062, 0.036, 0.036]
const MASS = [3, 3, 3, 3, 1.4, 0.8, 0.8, 0.5, 0.5, 1.5, 1.5, 0.8, 0.8, 0.3, 0.3], IM = MASS.map((m) => 1 / m)
const bone = [B.thighL, B.thighR, B.armL, B.armR, -1, B.foreL, B.foreR, B.handL, B.handR, B.shinL, B.shinR, B.footL, B.footR, B.toeL, B.toeR]
const headBind = BIND[B.head].clone().add(new THREE.Vector3(0, 0.095, 0))
const rest = (a, b) => (a === HD ? headBind : BIND[bone[a]]).distanceTo(b === HD ? headBind : BIND[bone[b]])
// [a, b, min, max]
const LINKS = []
const link = (a, b, lo = 1, hi = lo) => { const d = rest(a, b); LINKS.push([a, b, d * lo, d * hi]) }
link(HL, HR); link(SL, SR); link(HL, SL, 0.9, 1.02); link(HR, SR, 0.9, 1.02); link(HL, SR, 0.92, 1.02); link(HR, SL, 0.92, 1.02)
link(HD, SL, 0.96, 1.04); link(HD, SR, 0.96, 1.04)
link(SL, EL); link(SR, ER); link(EL, WL); link(ER, WR); link(HL, KL); link(HR, KR); link(KL, AL); link(KR, AR); link(AL, TL); link(AR, TR); link(KL, TL, 0.92, 1.12); link(KR, TR, 0.92, 1.12)
const apart = (a, b, d) => LINKS.push([a, b, d, 99])
apart(HD, HL, 0.58); apart(HD, HR, 0.58); apart(HL, AL, 0.30); apart(HR, AR, 0.30); apart(SL, WL, 0.20); apart(SR, WR, 0.20)
apart(KL, KR, 0.17); apart(AL, AR, 0.13); apart(KL, AR, 0.15); apart(KR, AL, 0.15); apart(KL, SL, 0.42); apart(KR, SR, 0.42); apart(KL, SR, 0.45); apart(KR, SL, 0.45)
apart(EL, HL, 0.17); apart(ER, HR, 0.17); apart(EL, SR, 0.34); apart(ER, SL, 0.34); apart(WL, HL, 0.16); apart(WR, HR, 0.16); apart(WL, HR, 0.18); apart(WR, HL, 0.18); apart(WL, HD, 0.2); apart(WR, HD, 0.2); apart(WL, WR, 0.09); apart(EL, HD, 0.24); apart(ER, HD, 0.24)

const d = V(), v = V(), nr = V(), right = V(), up = V(), fw = V(), mid = V(), tmp = V(), o = V(), n = V(), hinge = V(), side = V()
const m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ONE = new THREE.Quaternion()
const FOOT0 = { L: basisQuat(BIND[B.toeL].clone().sub(BIND[B.footL]), new THREE.Vector3(1, 0, 0), new THREE.Quaternion()).invert(), R: basisQuat(BIND[B.toeR].clone().sub(BIND[B.footR]), new THREE.Vector3(1, 0, 0), new THREE.Quaternion()).invert() }
const AX = { L: mirror(ARM_F), R: ARM_F }
const OFF = (a, b) => BIND[a].clone().sub(BIND[b])
const O = { spine: OFF(B.spine, B.hips), chest: OFF(B.chest, B.spine), neck: OFF(B.neck, B.chest), head: OFF(B.head, B.neck), hipMid: new THREE.Vector3().addVectors(BIND[B.thighL], BIND[B.thighR]).multiplyScalar(0.5).sub(BIND[B.hips]) }
for (const s of ['L', 'R']) { O['clav' + s] = OFF(B['clav' + s], B.chest); O['arm' + s] = OFF(B['arm' + s], B['clav' + s]); O['thigh' + s] = OFF(B['thigh' + s], B.hips); O['toe' + s] = OFF(B['toe' + s], B['foot' + s]) }
const PUSH = { ar: 1.5, smg: 1.25, shotgun: 3.0, sniper: 2.7, dmr: 2.1, lmg: 1.6, crank: 1.7, pistol: 1.2, revolver: 1.9, knife: 1.5, snowball: 1.4, frag: 5.6, firework: 6.8, airstrike: 7.4 }
const STEP = 1 / 120, STICK = (0.09 * STEP) ** 2

export class Ragdoll {
  constructor(skel) {
    this.sk = skel; this.p = Array.from({ length: N }, V); this.q = Array.from({ length: N }, V); this.asleep = true
    this.relL = new THREE.Quaternion(); this.relR = new THREE.Quaternion(); this.center = V()
    this.g = [V(), V(), V()]; this.h = [V(), V(), V()]; this.gunPos = V(); this.gunQuat = new THREE.Quaternion(); this.gunLocal = [V(), V(), V()]; this.gd = [0, 0, 0]; this.gr = [0, 0]; this.back = 0.18; this.was = Array.from({ length: N }, V)
  }

  /** Take over from the animated pose. info is the combat `kill` event. */
  start(anim, actor, spec, info) {
    const { pos: P, quat: R } = this.sk, p = this.p
    for (let i = 0; i < N; i++) if (bone[i] >= 0) p[i].copy(P[bone[i]])
    p[HD].set(0, 0.095, 0).applyQuaternion(R[B.head]).add(P[B.head])
    for (const s of ['L', 'R']) this['rel' + s].copy(R[B['fore' + s]]).invert().multiply(R[B['hand' + s]])
    this.age = 0; this.acc = 0; this.touch = this.gunTouch = 0; this.quiet = 0; this.asleep = this.lost = this.hang = false; this.rest = 0
    const blast = info.weaponId === 'frag' || info.weaponId === 'airstrike' || info.weaponId === 'firework', low = !blast && actor.lying && actor.lieT > 0.55, F = (PUSH[info.weaponId] || 0) * (low ? 0.5 : 1), dir = tmp.copy(info.dir || ONE).normalize()
    const vel = d.copy(actor.velocity); if (actor.grounded) vel.y = 0
    fw.set(-Math.sin(anim.legYaw), 0, -Math.cos(anim.legYaw))
    const spin = (Math.random() - 0.5) * 1.6, hit = info.point, away = v.copy(dir); if (blast) { away.y = Math.max(away.y, 0.55); away.normalize() } else away.y *= 0.4
    this.tone = blast || low || !actor.grounded ? 0 : 0.62 // muscles still carry part of the weight for a moment
    this.low = low; if (low) { vel.multiplyScalar(0.3); away.y = 0; away.addScaledVector(fw, -0.85 * away.dot(fw)) } // on the ground already: a push along the body would only fold it up. He goes limp, the face sinks into the snow
    this.grip = blast ? 0.05 : 0.16 + Math.random() * 0.3 // how long the right hand keeps the gun
    // explosions also turn the body over, and every limb gets its own share
    const roll = blast ? 1.5 + Math.random() * 2.6 : 0, C = this.center.addVectors(p[HL], p[SR]).multiplyScalar(0.5); hinge.set(-dir.z, 0, dir.x).normalize(); up.set(0, 1, 0)
    for (let i = 0; i < N; i++) {
      const near = hit && !blast ? Math.exp(-((p[i].distanceTo(hit) / 0.36) ** 2)) : 1, upper = i <= WR ? 1 : 0.35
      o.copy(vel).multiplyScalar(0.95).addScaledVector(away, F * (blast ? 0.75 + 0.5 * Math.random() : near + 0.42 * upper))
      if (roll) { nr.subVectors(p[i], C); o.addScaledVector(right.crossVectors(hinge, nr), -roll).addScaledVector(up, Math.random() * 0.8); if (i > HD) o.add(nr.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(4)) }
      if (low && i <= WR) o.y -= i === HD ? 1.1 : 0.4
      if (F && !blast && !low) { // legs give way: knees forward, and the torso turns a little with the hit
        if (i === KL || i === KR) o.addScaledVector(fw, 0.7 + Math.random() * 0.7)
        if (i === SL || i === EL) o.addScaledVector(fw, spin); if (i === SR || i === ER) o.addScaledVector(fw, -spin)
        if (info.headshot && i === HD) o.addScaledVector(dir, 2.4)
      }
      this.q[i].copy(p[i]).addScaledVector(o, -STEP)
    }
    // the gun: muzzle, butt and a point below, thrown from the hands
    const gl = this.gunLocal, y = spec.muzzle.y
    gl[0].set(0, y, spec.box.min.z + 0.02); gl[1].set(0, y - 0.01, spec.box.max.z - 0.02); gl[2].set(0, Math.max(spec.box.min.y, -0.16) + 0.02, -0.03)
    for (let i = 0; i < 3; i++) {
      this.g[i].copy(gl[i]).applyQuaternion(anim.gunQuat).add(anim.gunPos)
      o.copy(vel).addScaledVector(away, F * 0.35); o.x += (Math.random() - 0.5) * 1.6; o.y += Math.random() * 0.5; o.z += (Math.random() - 0.5) * 1.6
      this.h[i].copy(this.g[i]).addScaledVector(o, -STEP); this.gd[i] = gl[i].distanceTo(gl[(i + 1) % 3])
    }
    for (let i = 1; i < 3; i++) this.gr[i - 1] = this.g[i].distanceTo(p[WR]) + 0.015
    for (let i = 0; i < N; i++) this.was[i].copy(p[i])
    this.gunPos.copy(anim.gunPos); this.gunQuat.copy(anim.gunQuat); this.gunMid = gl[0].clone().add(gl[1]).add(gl[2]).divideScalar(3)
    basisQuat(tmp.subVectors(gl[0], gl[1]), nr.subVectors(gl[2], gl[1]), q1); this.gunFix = q1.clone().invert()
  }

  update(dt, phys, floor) {
    if (this.asleep) return
    this.age += dt; this.acc = Math.min(this.acc + dt, 0.05)
    while (this.acc >= STEP) { this.acc -= STEP; this.step(phys) }
    if (this.p[HL].y < floor) { this.lost = true; this.asleep = true }
    let fast = 0 // how far the body really moved, not what the solver thinks
    this.hang = this.age > 2 && this.over(phys, HL, HR) && this.over(phys, SL, SR)
    const hold = this.touch >= 5 && !this.hang ? THREE.MathUtils.smoothstep(this.age, 3, 4.2) : 0 // everything on the ground comes to rest
    for (let i = 0; i < N; i++) { if (hold) { this.p[i].lerp(this.was[i], hold); this.q[i].lerp(this.p[i], hold) } fast = Math.max(fast, this.p[i].distanceTo(this.was[i])); this.was[i].copy(this.p[i]) }
    this.quiet = this.age > 0.9 && fast < 0.06 * dt ? this.quiet + dt : 0
    if (this.quiet > 0.35 || this.age > (this.hang ? 9 : 6)) this.asleep = true
    this.write(dt)
  }

  /** Nothing within 0.6 m below the middle of two points: that part of the body is out over an edge. */
  over(phys, i, j) { tmp.addVectors(this.p[i], this.p[j]).multiplyScalar(0.5); return !phys.groundAt(tmp.x, tmp.z, tmp.y + 0.1, 0.7) }

  integrate(p, q, drag, fall = 1) {
    v.subVectors(p, q); const l = v.length(), cap = 0.10; if (l > cap) v.multiplyScalar(cap / l)
    v.multiplyScalar(drag); q.copy(p); p.add(v); p.y -= 9.81 * fall * STEP * STEP
  }
  collide(p, q, phys, r, fric) {
    tmp.copy(p)
    if (!phys.resolveSphere(p, r)) return 0
    nr.subVectors(p, tmp); const l = nr.length(); if (l < 1e-7) return 1; nr.divideScalar(l)
    v.subVectors(tmp, q); const vn = v.dot(nr); v.addScaledVector(nr, -vn).multiplyScalar(1 - fric); if (v.lengthSq() < STICK) v.set(0, 0, 0) // static friction
    q.copy(p).sub(v); if (vn < -0.012) q.addScaledVector(nr, vn * 0.12) // a trace of bounce on hard hits
    return 1
  }

  step(phys) {
    const p = this.p, q = this.q, age = this.age, soft = Math.min(1, 0.25 + age * 4), early = age < 0.2 ? 0.7 : 0
    const fall = 1 - this.tone * (1 - THREE.MathUtils.smoothstep(age, 0.08, 0.62)), lying = this.touch >= 5 && !this.hang, drag = this.low && age > 0.25 && lying ? lerp(0.99, 0.8, THREE.MathUtils.smoothstep(this.rest, 0, 0.5)) : !lying ? 0.9985 : age < 1.6 ? 0.99 : lerp(0.965, 0.75, THREE.MathUtils.smoothstep(age, 2, 3.5))
    this.rest = lying ? this.rest + STEP : 0
    for (let i = 0; i < N; i++) this.integrate(p[i], q[i], drag, i <= HD ? fall : 1)
    for (let it = 0; it < 7; it++) {
      for (const [a, b, lo, hi] of LINKS) {
        d.subVectors(p[b], p[a]); const l = d.length() || 1e-6
        let e = 0; if (l < lo) e = l - lo; else if (l > hi) e = l - hi; else continue
        const w = IM[a] + IM[b], k = (e / l / w) * (hi > 90 ? 0.5 : it < 5 && soft < 1 && LINKS.length ? 0.4 + 0.6 * soft : 1)
        p[a].addScaledVector(d, k * IM[a]); p[b].addScaledVector(d, -k * IM[b])
        const still = hi > 90 ? 0.9 : early; if (still) { q[a].addScaledVector(d, k * IM[a] * still); q[b].addScaledVector(d, -k * IM[b] * still) } // limits move the body without giving it speed
      }
      if (it % 3 === 1) this.joints()
      if (it === 3 || it === 6) { this.touch = 0; for (let i = 0; i < N; i++) this.touch += this.collide(p[i], q[i], phys, RAD[i], 0.22); this.bulk(phys) }
    }
    const g = this.g, h = this.h
    if (this.age < 5) {
      for (let i = 0; i < 3; i++) this.integrate(g[i], h[i], this.gunTouch < 2 ? 0.999 : 0.97)
      for (let it = 0; it < 4; it++) {
        for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; d.subVectors(g[j], g[i]); const l = d.length() || 1e-6, k = (l - this.gd[i]) / l * 0.5; g[i].addScaledVector(d, k); g[j].addScaledVector(d, -k) }
        if (age < this.grip) for (let i = 1; i < 3; i++) { d.subVectors(g[i], p[WR]); const l = d.length() || 1e-6, over = l - this.gr[i - 1]; if (over > 0) g[i].addScaledVector(d, -over / l) } // swings from the hand
        if (it > 1) { this.gunTouch = 0; for (let i = 0; i < 3; i++) this.gunTouch += this.collide(g[i], h[i], phys, 0.028, 0.2) }
      }
    }
  }

  frame() { // body axes from the four torso points
    const p = this.p
    right.subVectors(p[HR], p[HL]).add(tmp.subVectors(p[SR], p[SL])).normalize()
    up.addVectors(p[SL], p[SR]).sub(p[HL]).sub(p[HR]).normalize(); fw.crossVectors(up, right).normalize()
  }
  /** Move point i by k along dir and the points j, l the other way, so the body as a whole goes nowhere. Speeds stay as they were. */
  shift(i, dir, k, j, l = j) {
    const { p, q } = this, wi = IM[i], wj = IM[j] * 0.5, wl = IM[l] * 0.5, g = k / (wi + wj * 0.5 + wl * 0.5)
    p[i].addScaledVector(dir, g * wi); q[i].addScaledVector(dir, g * wi); p[j].addScaledVector(dir, -g * wj); q[j].addScaledVector(dir, -g * wj); p[l].addScaledVector(dir, -g * wl); q[l].addScaledVector(dir, -g * wl)
  }
  /** Point b must lie on the `sign` side of the line a-c, seen along fw. */
  bend(a, b, c, sign, lim, s) {
    const p = this.p; mid.addVectors(p[a], p[c]).multiplyScalar(0.5); const e = d.subVectors(p[b], mid).dot(fw) * sign
    if (e < lim) this.shift(b, fw, Math.min(lim - e, 0.02) * 0.5 * sign * s, a, c)
  }
  /** Knees and elbows only bend one way; hips do not fold backwards. The limits let go once the body lies still. */
  joints() {
    const p = this.p, s = 1 - Math.max(THREE.MathUtils.smoothstep(this.age, 1.4, 2.6), THREE.MathUtils.smoothstep(this.rest, 0.1, 0.5)); if (s <= 0) return
    this.frame()
    const straight = this.low ? -0.07 : 0.012, wide = this.low ? 0.52 : 0.24 // whoever lies on his belly has the ground right in front of his knees, and one of them may be drawn up beside him: pushing them back would lift the hips
    this.bend(HL, KL, AL, 1, straight, s); this.bend(HR, KR, AR, 1, straight, s); this.bend(SL, EL, WL, -1, -0.03, s); this.bend(SR, ER, WR, -1, -0.03, s)
    for (let j = 0; j < 2; j++) {
      const h = j ? HR : HL, k = j ? KR : KL, m = j ? 1 : -1
      d.subVectors(p[k], p[h]); const out = d.dot(right) * m, back = clamp(-d.dot(fw) - 0.11, 0, 0.04), x = clamp(-out - 0.03, 0, 0.04) - clamp(out - wide, 0, 0.04)
      if (back) this.shift(k, fw, back * 0.5 * s, h)
      if (x) this.shift(k, right, x * 0.4 * m * s, h)
    }
    // the head stays roughly over the shoulders
    mid.addVectors(p[SL], p[SR]).multiplyScalar(0.5); d.subVectors(p[HD], mid); const f = d.dot(fw), u = d.dot(up), over = clamp(Math.abs(f) - 0.13, 0, 0.04) * Math.sign(f)
    if (over) this.shift(HD, fw, -over * 0.5 * s, SL, SR)
    if (u < 0.12) this.shift(HD, up, Math.min(0.12 - u, 0.04) * 0.5 * s, SL, SR)
  }
  /** Backpack and chest pouches keep the trunk off the ground. */
  bulk(phys) {
    const p = this.p; this.frame()
    for (let k = 0; k < 2; k++) {
      o.addVectors(p[SL], p[SR]).multiplyScalar(0.29).addScaledVector(p[HL], 0.21).addScaledVector(p[HR], 0.21).addScaledVector(fw, k ? -(this.back - 0.1) : 0.095); n.copy(o)
      if (!phys.resolveSphere(o, 0.1)) continue
      o.sub(n); if (this.low) { const q = this.q; q[SL].addScaledVector(o, 0.9); q[SR].addScaledVector(o, 0.9); q[HL].addScaledVector(o, 0.3); q[HR].addScaledVector(o, 0.3) } // whoever lies there already is only held up, not thrown up
      p[SL].addScaledVector(o, 0.9); p[SR].addScaledVector(o, 0.9); p[HL].addScaledVector(o, 0.3); p[HR].addScaledVector(o, 0.3); this.touch += 2 // mostly the shoulders: hips pushed up look like a dead body arching its back
    }
  }

  write(dt) {
    const { pos: P, quat: R } = this.sk, p = this.p
    const basis = (r, u, out) => { nr.crossVectors(r, u).normalize(); tmp.crossVectors(nr, r).normalize(); m4.makeBasis(r, tmp, nr); out.setFromRotationMatrix(m4) }
    this.frame()
    basis(d.subVectors(p[HR], p[HL]).normalize(), up, R[B.hips]); basis(d.subVectors(p[SR], p[SL]).normalize(), up, R[B.chest]); R[B.spine].copy(R[B.hips]).slerp(R[B.chest], 0.5)
    P[B.hips].addVectors(p[HL], p[HR]).multiplyScalar(0.5).sub(tmp.copy(O.hipMid).applyQuaternion(R[B.hips]))
    const chain = (b, a, off) => P[b].copy(off).applyQuaternion(R[a]).add(P[a])
    chain(B.spine, B.hips, O.spine); chain(B.chest, B.spine, O.chest); chain(B.neck, B.chest, O.neck)
    // head
    side.subVectors(p[SR], p[SL]).normalize(); d.subVectors(p[HD], P[B.neck]).normalize(); basis(tmp.copy(side).addScaledVector(d, -side.dot(d)).normalize().clone(), d, q1)
    R[B.head].slerp(q1, 1 - Math.exp(-14 * dt)); R[B.neck].copy(R[B.chest]).slerp(R[B.head], 0.5); chain(B.head, B.neck, O.head)
    for (const s of ['L', 'R']) {
      const L = s === 'L', lb = (a, b, c, A, Bn, C, def, parent) => {
        n.subVectors(p[c], p[a]).normalize(); o.subVectors(p[b], p[a]); o.addScaledVector(n, -o.dot(n))
        hinge.crossVectors(o, n).multiplyScalar(12).add(tmp.copy(def.hinge).applyQuaternion(R[parent]).multiplyScalar(0.35)).normalize()
        basisQuat(d.subVectors(p[b], p[a]), hinge, R[A]).multiply(def.upper); basisQuat(d.subVectors(p[c], p[b]), hinge, R[Bn]).multiply(def.lower)
        P[Bn].copy(BIND[Bn]).sub(BIND[A]).applyQuaternion(R[A]).add(P[A]); P[C].copy(BIND[C]).sub(BIND[Bn]).applyQuaternion(R[Bn]).add(P[Bn])
      }
      R[B['clav' + s]].copy(R[B.chest]); chain(B['clav' + s], B.chest, O['clav' + s]); chain(B['arm' + s], B['clav' + s], O['arm' + s])
      lb(L ? SL : SR, L ? EL : ER, L ? WL : WR, B['arm' + s], B['fore' + s], B['hand' + s], LIMB['arm' + s], B.chest)
      const rl = this['rel' + s]; rl.slerp(ONE, 1 - Math.exp(-3 * dt)); R[B['hand' + s]].copy(R[B['fore' + s]]).multiply(rl)
      const ax = AX[s], ang = 2 * Math.atan2(rl.x * ax.x + rl.y * ax.y + rl.z * ax.z, rl.w); R[B['twist' + s]].copy(R[B['fore' + s]]).multiply(q2.setFromAxisAngle(ax, (ang > Math.PI ? ang - 2 * Math.PI : ang) * 0.6)); P[B['twist' + s]].lerpVectors(P[B['fore' + s]], P[B['hand' + s]], 0.12 / LEN.fore)
      chain(B['thigh' + s], B.hips, O['thigh' + s])
      lb(L ? HL : HR, L ? KL : KR, L ? AL : AR, B['thigh' + s], B['shin' + s], B['foot' + s], LIMB['leg' + s], B.hips)
      side.set(1, 0, 0).applyQuaternion(R[B['shin' + s]]); basisQuat(d.subVectors(p[L ? TL : TR], p[L ? AL : AR]), side, R[B['foot' + s]]).multiply(FOOT0[s]); R[B['toe' + s]].copy(R[B['foot' + s]]); chain(B['toe' + s], B['foot' + s], O['toe' + s])
    }
    this.center.addVectors(p[HL], p[SR]).multiplyScalar(0.5); this.sk.dirty = true
    const g = this.g
    basisQuat(tmp.subVectors(g[0], g[1]), nr.subVectors(g[2], g[1]), this.gunQuat).multiply(this.gunFix)
    this.gunPos.copy(g[0]).add(g[1]).add(g[2]).divideScalar(3).sub(tmp.copy(this.gunMid).applyQuaternion(this.gunQuat))
  }
}
