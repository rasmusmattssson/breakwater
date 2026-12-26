import * as THREE from 'three'
import { B, BIND, LIMB, GRIP, LEN, basisQuat } from './rig.js'
import { limb, ypr } from './anim.js'
import { LIE, along, eyeOf, travel, floorAlong } from '../core/posture.js'

// A soldier on the ground: going down, lying still with the gun at the shoulder, crawling, turning, getting up.
// The eyes stay above the actor's place, the body lies behind them along actor.prone.yaw. One rule makes the trunk for all of it: the height of the eyes
// and the height of the hips are given, and the back bends until both are right. That way there is no jump between upright and lying.
// Crawling: elbows and feet are planted in the world and stay there while the body is hauled past them. Pull i draws the right elbow and the left knee
// forward if i is even, the other two if it is odd. The clock (prone.phase) is the one that also moves the body, the sound and the track.
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), { lerp, clamp, damp } = THREE.MathUtils, D = Math.PI / 180, FLAT = -Math.PI / 2
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const a1 = V(), a2 = V(), a3 = V(), eye = V(), n = V(), u = V(), v = V(), pole = V(), gA = V(), gB = V(), fw = V(), up = new THREE.Vector3(0, 1, 0)
const q0 = Q(), qh = Q(), qt = Q(), qA = Q(), qB = Q(), look = Q()
const E = { L: V(), R: V() }, W = { L: V(), R: V() }, SIDES = [['L', -1], ['R', 1]], ARM = LEN.upper + LEN.fore, LEG = LEN.thigh + LEN.shin

/** Height of the hips on the way down and up: [part of the time, metres]. Goes with the height of the eyes in core/posture.js. */
const HIPS = {
  stand: [[0, 0.95], [0.16, 0.80], [0.42, 0.47], [0.56, 0.37], [0.74, 0.12], [0.86, 0.108], [1, 0.108]],
  crouch: [[0, 0.52], [0.22, 0.47], [0.46, 0.40], [0.70, 0.13], [0.84, 0.108], [1, 0.108]],
  run: [[0, 0.90], [0.14, 0.86], [0.40, 0.46], [0.54, 0.15], [0.66, 0.10], [1, 0.108]],
  fall: [[0, 0.90], [0.3, 0.52], [0.6, 0.18], [0.76, 0.10], [1, 0.108]],
  upcrouch: [[0, 0.108], [0.16, 0.18], [0.5, 0.47], [0.8, 0.49], [1, 0.51]],
  upstand: [[0, 0.108], [0.14, 0.18], [0.40, 0.45], [0.55, 0.50], [0.82, 0.86], [1, 0.95]],
}
/** Where the feet go meanwhile: [from, to] parts of the time, then sideways and metres behind the eyes, and how high the foot is carried. */
const STEPS = {
  stand: { R: [[0.05, 0.30, 0.15, 0.66, 0.06], [0.50, 0.78, 0.21, 1.40, 0.05]], L: [[0.34, 0.68, -0.20, 1.44, 0.10]] },
  crouch: { R: [[0.42, 0.72, 0.21, 1.40, 0.05]], L: [[0.14, 0.46, -0.20, 1.44, 0.10]] },
  run: { R: [[0.02, 0.52, 0.17, 1.42, 0.42]], L: [[0.08, 0.62, -0.17, 1.46, 0.50]] },
  fall: { R: [[0.08, 0.34, 0.15, 0.62, 0.05], [0.44, 0.80, 0.21, 1.38, 0.04]], L: [[0.16, 0.42, -0.14, 0.60, 0.05], [0.50, 0.84, -0.20, 1.42, 0.04]] },
  upcrouch: { L: [[0.10, 0.50, -0.13, -0.02, 0.07]], R: [[0.14, 0.46, 0.14, 0.86, 0.04], [0.60, 0.86, 0.13, 0.46, 0.04]] },
  upstand: { L: [[0.08, 0.42, -0.13, 0.10, 0.07]], R: [[0.12, 0.42, 0.14, 0.88, 0.04], [0.54, 0.82, 0.13, 0.14, 0.08]] },
}
const SOLE = 0.045                                     // the ankle of somebody who stands is this much higher than that of a foot lying down
const AHEAD = 0.265                                    // an elbow or a foot is put down this far ahead of the middle of its way
const REST = { elbow: [0.30, -0.19], foot: [0.20, -1.17], still: [0.23, -1.475], drawn: [0.26, -1.34] } // sideways and forward of the eyes. At rest one leg is straight and the other a little drawn up
const GROUND = { elbow: 0.036, wrist: 0.050, ankle: 0.054, toe: 0.024, knee: 0.062 }      // joints above the ground: cloth and snow give a little
const CRADLE = 62                                      // how far a rifle is turned on its side in the crawl, degrees
const WIN = { elbow: [0.02, 0.60], foot: [0, 0.66] }   // the part of a pull in which it is drawn forward
const COME = { elbow: travel(WIN.elbow[1]), foot: travel(WIN.foot[1]) }

const point = () => ({ pos: V(), from: V(), to: V(), swing: false, w: 0, done: 0, pull: -1, y: 0, arc: 0 })
export const newLow = () => ({ L: { elbow: point(), foot: point() }, R: { elbow: point(), foot: point() }, on: false, w: 0, ready: 1, go: 0, hand: 0, step: { L: -1, R: -1 }, side: 0, slip: 0 })

/** Turn about the body's own axes, on top of q: bend back (+), roll along the spine, bend sideways. */
const bend = (out, q, x, y, z) => out.copy(q).multiply(ypr(qt, y, x, z))

export function lie(an, a, dt, spec, phys) {
  const sk = an.sk, P = sk.pos, R = sk.quat, L = an.low, p = a.prone, pos = a.position, yaw = p.yaw, sy = Math.sin(yaw), cy = Math.cos(yaw)
  const at = (r, f, out) => out.set(pos.x + r * cy - f * sy, 0, pos.z - r * sy - f * cy)
  const floor = (x, z) => { const back = (x - pos.x) * sy + (z - pos.z) * cy; return pos.y + floorAlong(p, back) }
  const probe = (x, z) => { const g = phys.groundAt(x, z, floor(x, z) + 0.45, 0.95); return g ? g.y : floor(x, z) }
  const spot = (k, d) => { const [r, f] = (k === 'L') === (L.side > 0) ? REST.drawn : REST.still; return at(d * r, f, a2) }
  const way = p.busy ? (p.goal ? p.from : p.to === 'crouch' ? 'upcrouch' : 'upstand') : null, s = p.busy ? p.s : 1, flat = way ? (p.goal ? ss(0.45, 0.95, s) : 1 - ss(0.02, 0.4, s)) : 1
  const fresh = !L.on
  if (fresh) { // from the feet and elbows as they are
    L.on = true; L.w = 0; L.ready = 1; L.go = 0; L.hand = 0; L.side = Math.sin(an.seed * 5.1)
    for (const [k] of SIDES) { const l = L[k]; l.elbow.pos.copy(P[B['fore' + k]]); const f = l.foot; f.pos.copy(P[B['foot' + k]]); f.y = f.pos.y; f.pos.y = floor(f.pos.x, f.pos.z); f.y = f.y0 = Math.max(0, f.y - f.pos.y - GROUND.ankle); l.elbow.swing = l.foot.swing = false; l.elbow.pull = l.foot.pull = -1; L.step[k] = -1 }
    if (an.fresh) for (const [k, d] of SIDES) { at(d * REST.elbow[0], REST.elbow[1], L[k].elbow.pos); L[k].foot.pos.copy(spot(k, d)); L[k].foot.pos.y = probe(L[k].foot.pos.x, L[k].foot.pos.z); L[k].elbow.pos.y = pos.y }
  }
  if (L.way !== way + p.goal) { L.way = way + p.goal; L.step.L = L.step.R = -1 }

  // ---------- state ----------
  an.shotAge += dt; an.yaw = a.yaw; an.legYaw = yaw; an.yawRate = 0; an.pitch = damp(an.pitch, clamp(a.pitch, -1, 0.8), an.shotAge < 0.3 ? 30 : 15, dt)
  const shot = an.shotAge < 1.4, sharp = a.ads || shot; an.aim = damp(an.aim, sharp ? 1 : 0.15, an.shotAge < 0.2 ? 34 : 9, dt); an.sprint = 0; an.crouch = 0; an.air = 0
  if (a.reloading) an.reloadT += dt; else if (an.reload < 0.05) an.reloadT = 0
  an.reload = damp(an.reload, a.reloading ? 1 : 0, a.reloading ? 9 : 7, dt)
  const crawling = !p.busy && p.go > 0.25, hold = sharp || a.reloading // gun up while it crawls: only with a target in the sights
  L.go = damp(L.go, crawling ? 1 : 0, 11, dt); L.ready = damp(L.ready, crawling && !hold ? 0 : 1, crawling && !hold ? 9 : 7, dt); if (L.ready > 0.995) L.ready = 1; else if (L.ready < 0.005) L.ready = 0
  const i = Math.floor(p.phase), t = p.phase - i, first = ((i % 2) + 2) % 2 === 0 ? 1 : -1, ready = way ? 1 : L.ready
  L.w = damp(L.w, lerp(-first, first, ss(0, 0.62, t)) * (crawling ? 1 : 0), crawling ? 30 : 9, dt)
  const w = L.w * (1 - 0.45 * ready), haul = Math.sin(clamp((t - 0.08) / 0.74, 0, 1) * Math.PI) * L.go, breath = Math.sin(an.t * 1.7), aim = an.aim, rl = an.reload
  const rec = an.recoil.step(dt), rise = an.rise.step(dt), jolt = an.jolt.step(dt), fx = an.fx.step(dt), fz = an.fz.step(dt), fy = an.fy.step(dt), hx = an.hx.step(dt), hz = an.hz.step(dt), px = an.px.step(dt), pz = an.pz.step(dt), dip = an.dip.step(dt)

  // ---------- trunk ----------
  const off = clamp(wrap(a.yaw - yaw), -1, 1), pit = clamp(an.pitch, -0.8, 0.6), hill = Math.atan2(-p.hips, 0.7), hipY = pos.y + p.hips + (way ? along(HIPS[way], s) : HIPS.stand[6][1]), eyeY = pos.y + eyeOf(a) + breath * 0.0025 - haul * 0.012 * (1 - ready) - Math.min(0.09, Math.abs(fx) * 0.22 + Math.max(0, dip) * 0.10) // a hit: the head goes down, the shoulders jerk
  ypr(look, a.yaw + jolt * 0.08, pit * 0.92 + hx * 1.2 + fx * 0.4 - rec * 0.25 - 0.03, w * 0.05 + hz * 1.3 - 0.05 * aim * ready)
  const shape = (T) => { // T: how far the back is lifted. On the ground the hips stay flat and the back bends, on the way down and up the whole trunk leans
    ypr(q0, yaw + off * 0.10, FLAT + lerp(T, hill, flat), 0); bend(R[B.hips], q0, (1.5 + 2 * haul) * D * flat, 10 * w * D + fz * 0.2, -9 * w * D)
    const arch = T - lerp(T, hill, flat)
    bend(R[B.spine], q0, arch * 0.62 + fx * 0.2, 2 * w * D + fz * 0.4, w * 1 * D + off * 0.22 * flat); bend(R[B.chest], q0, arch * 1.12 + fx * 0.4 + rec * 0.2 + breath * 0.006, -7 * w * D + fz * 1.5 + fy * 0.5, 19 * w * D + (off * 0.45 - 0.10 * aim * ready) * flat + fy * 1.1)
    R[B.head].copy(look); R[B.neck].copy(R[B.chest]).slerp(look, 0.55); P[B.hips].set(0, 0, 0); an.chain()
    return eye.set(0.012, 0.085, -0.088).applyQuaternion(look).add(P[B.head]).y
  }
  let T = fresh ? 0.4 : L.T, h = eyeY - hipY, T0 = T, e0 = shape(T) - h
  for (let k = 0; k < 4 && Math.abs(e0) > 0.001; k++) { const slope = k && Math.abs(T - T0) > 1e-4 ? clamp((e0 - L.e) / (T - T0), 0.15, 0.7) : 0.45; L.e = e0; T0 = T; T = clamp(T - clamp(e0 / slope, -0.35, 0.35), -0.35, 1.52); e0 = shape(T) - h }
  L.T = T; a1.set(pos.x - eye.x + px * 0.8 + cy * w * 0.012, hipY, pos.z - eye.z + pz * 0.8 - sy * w * 0.012); for (const b of [B.hips, B.spine, B.chest, B.neck, B.head]) P[b].add(a1)
  for (const [k, d] of SIDES) bend(R[B['clav' + k]], R[B.chest], 0, (d < 0 ? -0.24 : 0.10) * ready * (1 - rl * 0.5), 8 * w * D)
  an.chain()

  // ---------- where elbows and feet are planted ----------
  L.slip = 0
  for (const [k, d] of SIDES) for (const kind of ['elbow', 'foot']) {
    const q = L[k][kind], isFoot = kind === 'foot', other = L[k === 'L' ? 'R' : 'L'][kind], [t0, t1] = WIN[kind], turn = (isFoot ? -d : d) === first
    if (way) { // the steps of going down and getting up
      if (!isFoot) { q.pos.copy(P[B['arm' + k]]); q.swing = false; continue }
      const list = STEPS[way][k]; let c = -1; for (let j = 0; j < list.length; j++) if (s >= list[j][0]) c = j
      if (c < 0) { if (p.goal) q.y = damp(q.y, SOLE, 12, dt); continue } // on the way down it stands there still, on a flat sole
      const st = list[c]; if (L.step[k] !== c) { L.step[k] = c; q.from.copy(q.pos); q.y0 = q.y; q.swing = true; q.done = 0 }
      const x = clamp((s - st[0]) / (st[1] - st[0]), 0, 1), e = x * x * (3 - 2 * x); if (st[3] > 1.2) q.to.copy(spot(k, d)); else at(st[2], -st[3], q.to); q.to.y = probe(q.to.x, q.to.z)
      share(q, e); q.y = q.y0 * (1 - e) + st[4] * Math.sin(Math.PI * Math.min(1, x ** 0.85)); if (x >= 1) { q.swing = false; q.y = 0 }
      continue
    }
    if (!isFoot) at(d * REST.elbow[0], REST.elbow[1], a2); else if (crawling) at(d * REST.foot[0], REST.foot[1], a2); else spot(k, d)
    if (crawling) {
      if (turn && t >= t0 && t < t1 - 0.12 && q.pull !== i) { q.pull = i; q.swing = true; q.w = 0; q.done = 0; q.from.copy(q.pos); q.timed = false }
      if (q.swing && !q.timed) {
        q.w = q.pull === i ? clamp((t - t0) / (t1 - t0), 0, 1) : 1; const left = (AHEAD / LIE.pull + COME[kind] - travel(Math.min(t, t1))) * p.len
        q.to.copy(a2); q.to.x += p.dx * left; q.to.z += p.dz * left
      } else if (q.swing) q.to.copy(a2)
    } else if (!q.swing) {
      const far = Math.hypot(a2.x - q.pos.x, a2.z - q.pos.z)
      if (isFoot && far > 0.12 && !other.swing) { q.swing = true; q.timed = true; q.w = 0; q.done = 0; q.from.copy(q.pos) }
    }
    if (q.swing && (q.timed || !crawling)) { q.w = Math.min(1, q.w + dt / 0.34); q.to.copy(a2); q.timed = true }
    if (q.swing) {
      if (q.w >= 1 || !q.probed) { q.to.y = probe(q.to.x, q.to.z); q.probed = true } else q.to.y = floor(q.to.x, q.to.z)
      share(q, q.w * q.w * (3 - 2 * q.w)); q.y = Math.sin(Math.PI * q.w) * (isFoot ? 0.018 : 0.045); if (q.w >= 1) { q.swing = q.probed = false; q.y = 0 }
    }
    // turning the body, or an odd way of crawling: what is left too far behind is dragged along
    const far = Math.hypot(q.pos.x - a2.x, q.pos.z - a2.z), most = isFoot ? 0.36 : 0.34
    if (far > most) { const c = 1 - most / far; q.pos.x += (a2.x - q.pos.x) * c; q.pos.z += (a2.z - q.pos.z) * c; q.pos.y = floor(q.pos.x, q.pos.z); if (!q.swing) L.slip = Math.max(L.slip, far - most) }
  }

  // ---------- arms on the ground, and the gun ----------
  for (const [k, d] of SIDES) {
    const q = L[k].elbow, lift = q.y / 0.045, S = P[B['arm' + k]]; E[k].set(q.pos.x, q.pos.y + GROUND.elbow + q.y, q.pos.z)
    if (ready < 1) { // the shoulder gives way a little, so that the elbow stays where it was put
      a1.subVectors(E[k], S); const far = a1.length(), give = clamp(far - LEN.upper, -0.085, 0.085) * (1 - ready) / far; S.addScaledVector(a1, give); P[B['clav' + k]].addScaledVector(a1, give * 0.5)
      a1.subVectors(E[k], S); const l = a1.length(); E[k].copy(S).addScaledVector(a1, LEN.upper / l); L.slip = Math.max(L.slip, ready < 0.1 && !q.swing ? Math.abs(l - LEN.upper) : 0)
    }
    const f = LEN.fore * lerp(0.86, 0.93, lift), r = -d * LEN.fore * lerp(0.48, 0.32, lift); W[k].set(E[k].x + r * cy - f * sy, 0, E[k].z - r * sy - f * cy); W[k].y = floor(W[k].x, W[k].z) + GROUND.wrist + 0.03 + 0.05 * lift
  }
  const G = an.gunPos, rifle = !spec.pistol, GQ = an.gunQuat, low = (g, x, z) => floor(x, z) + g
  // at the shoulder: the sights under the eye, the butt in the shoulder. At rest it sinks a little, turned aside
  const gp = clamp(pit, rifle ? -0.34 : -0.5, 0.55); ypr(qA, a.yaw + jolt * 0.3 + (1 - aim) * 0.10, gp - (1 - aim) * 0.02, (1 - aim) * 0.14 + w * 0.05); fw.set(0, 0, -1).applyQuaternion(qA); an.ahead.copy(fw)
  eye.set(rifle ? 0.030 : 0.012, 0.085, -0.088).applyQuaternion(R[B.head]).add(P[B.head]); gA.set(0, -spec.sight, 0).applyQuaternion(qA).add(eye)
  a1.set(0.125, 0.165, -0.11).applyQuaternion(R[B.chest]).add(P[B.chest]).sub(gA); gA.addScaledVector(fw, rifle ? clamp(a1.dot(fw) + spec.butt, 0.17, 0.46) - spec.far * 0.25 : 0.40)
  gA.y -= (1 - aim) * 0.055; gA.x += (1 - aim) * 0.03 * cy; gA.z -= (1 - aim) * 0.03 * sy
  if (rl > 0.001) { const j = Math.sin(an.reloadT * 9) * 0.008; ypr(qB, a.yaw + 0.26, gp * 0.4 + 0.20 + j, 0.62); a1.set(0.02, -0.055 + j, 0.10).applyQuaternion(ypr(qt, a.yaw, 0, 0)).add(gA); gA.lerp(a1, rl); qA.slerp(qB, rl) }
  G.copy(gA); GQ.copy(qA)
  if (ready < 1) { // crawling: the right hand keeps the gun. A rifle lies on its side in front of the chest and over the left forearm, muzzle to the left
    if (rifle) ypr(qB, yaw + (58 - 9 * w) * D, (7 + 3 * w) * D, CRADLE * D); else ypr(qB, yaw + 0.42, 0.10, -0.75)
    gB.copy(W.R).sub(a1.copy(spec.right).add(GRIP.R.wrist).applyQuaternion(qB))
    const e = ss(0, 1, ready); G.lerpVectors(gB, gA, e); G.y += 0.05 * Math.sin(Math.PI * e); GQ.copy(qB).slerp(qA, e)
  }
  // one hand to the ground on the way down and up, the gun beside the chest in the other
  const one = way ? (p.goal ? ss(0.06, 0.30, s) * (1 - ss(0.74, 1, s)) : ss(0, 0.14, s) * (1 - ss(0.52, 0.9, s))) : 0
  if (one > 0) {
    ypr(qB, a.yaw + (rifle ? 0.42 : 0.15), 0.20 + (way === 'run' ? 0.1 : 0), -0.25); a1.set(0.02, rifle ? -0.17 : -0.20, rifle ? -0.20 : -0.26).applyQuaternion(ypr(qt, yaw, 0, 0)).add(P[B.armR]); G.lerp(a1, one); GQ.slerp(qB, one)
  }
  G.addScaledVector(fw, -rec * 0.7); GQ.multiply(ypr(qt, 0, rise * 0.7 + breath * 0.003, 0))
  // nothing of the gun goes into the ground
  const down = Math.abs(a1.set(0, 1, 0).applyQuaternion(GQ).y); a1.copy(spec.muzzle).applyQuaternion(GQ).add(G); G.y += Math.max(0, low(0.045, a1.x, a1.z) - a1.y, ready > 0.5 ? low(0.012, G.x, G.z) - (G.y + spec.box.min.y * down) : 0)

  // ---------- hands ----------
  const press = way ? (p.goal ? ss(0.14, 0.40, s) * (1 - ss(0.76, 0.98, s)) : ss(0, 0.08, s) * (1 - ss(0.46, 0.74, s))) : 0
  if (press > 0 && (L.hand === 0 || (s < 0.43 && p.goal && (way === 'run' || way === 'fall')))) { // thrown forward the hand flies along and finds its place where he lands
    at(-0.25, p.goal ? (way === 'run' ? 0.36 : 0.10) : -0.02, L.palm ||= V()); L.palm.y = probe(L.palm.x, L.palm.z) } // stays where it was put
  L.hand = press; let slide = 0
  for (const [k, d] of [SIDES[1], SIDES[0]]) {
    const hand = B['hand' + k], S = P[B['arm' + k]], own = k === 'R' ? 1 : ss(0, 1, ready) // how much the hand is on the gun
    a3.copy(k === 'R' ? spec.right : spec.left)
    if (k === 'L') { // the hand slides back on the fore-end until the elbow can rest on the ground
      const reach = lerp(ARM * 0.985, ARM * 0.90, flat * ready)
      for (let j = 0; j < 4; j++) { a2.copy(a3).add(GRIP.L.wrist).applyQuaternion(GQ).add(G); const over = a2.distanceTo(S) - reach; if (over <= 0 || slide > 0.16) break; const m = Math.min(over * 1.3 + 0.004, 0.17 - slide); a3.z += m; slide += m }
    }
    a2.copy(a3).add(GRIP[k].wrist).applyQuaternion(GQ).add(G); qh.copy(GQ)
    if (k === 'L' && rl > 0.01) { an.pouch.set(-0.20, -0.13, 0.10).applyQuaternion(ypr(qt, yaw, 0, 0)).add(P[B.neck]); an.reloadHand(spec, a2, qh, yaw, 0) }
    qh.multiply(GRIP[k].fromBind); if (own < 1) a2.lerpVectors(W[k], a2, own)
    if (k === 'L' && press > 0) { a1.copy(L.palm); a1.y += 0.075; a2.lerp(a1, press); a2.y += 0.06 * Math.sin(Math.PI * press) * (1 - flat); qh.slerp(ypr(qt, yaw + 0.25, -0.35, 0).multiply(GRIP.L.fromBind), press) }
    // the elbow: planted while crawling, otherwise the point of its circle that touches the ground
    n.subVectors(a2, S); const far = clamp(n.length(), 0.08, ARM * 0.998); n.normalize(); u.copy(up).addScaledVector(n, -n.y).normalize(); v.crossVectors(n, u).multiplyScalar(d)
    const c = clamp((LEN.upper ** 2 + far * far - LEN.fore ** 2) / (2 * LEN.upper * far), -1, 1), r = Math.sqrt(1 - c * c) * LEN.upper, hop = (crawling && ready > 0.5 ? 0.03 * Math.max(0, Math.sin(Math.PI * clamp(t / 0.6, 0, 1)) * (d === first ? 1 : 0)) : 0)
    const e = clamp((floor(S.x, S.z) + GROUND.elbow + hop - S.y - n.y * c * LEN.upper) / Math.max(0.01, r * u.y), -0.97, way ? lerp(-0.45, 0.3, flat) : 0.3); pole.copy(u).multiplyScalar(e).addScaledVector(v, Math.sqrt(1 - e * e))
    if (ready < 1) pole.lerp(a1.subVectors(E[k], S).normalize(), 1 - ss(0, 1, ready))
    limb(sk, B['arm' + k], B['fore' + k], hand, LIMB['arm' + k], a2, pole)
    if (own < 1) R[hand].copy(R[B['fore' + k]]).multiply(ypr(qt, 0, (-8 + 18 * L[k].elbow.y / 0.045) * D, 0)).slerp(qh, own); else R[hand].copy(qh)
    an.wrist(k); if (ready > 0.5 && !crawling) L[k].elbow.pos.set(P[B['fore' + k]].x, floor(P[B['fore' + k]].x, P[B['fore' + k]].z), P[B['fore' + k]].z)
  }
  an.leftSlide = slide; an.fist = ready < 0.4 && !rl

  // ---------- legs ----------
  const legs = Math.atan2(p.hips - p.toes, 0.72) // the slope under the legs
  for (const [k, d] of SIDES) {
    const q = L[k].foot, th = B['thigh' + k], ft = B['foot' + k], toe = B['toe' + k], S = P[th]
    a2.set(q.pos.x, q.pos.y + GROUND.ankle + q.y, q.pos.z); const far = a2.distanceTo(S), bent = ss(0.80, 0.42, far), g = floor(q.pos.x, q.pos.z)
    // the turn of the foot: under the body it stands on its ball, behind it lies on its toes, drawn up it lies on its inner edge
    const back = (q.pos.x - pos.x) * sy + (q.pos.z - pos.z) * cy, stand = way ? 1 - ss(0.45, 0.95, back) : 0
    ypr(q0, yaw, FLAT + legs, 0); bend(R[ft], q0, lerp(-58, -20, bent) * D, -d * lerp(34, 72, bent) * D, 0)
    if (stand > 0 || (way && flat < 1)) { ypr(qt, yaw - d * 0.12, -lerp(1.15, 0.12, stand), 0); R[ft].slerp(qt, Math.max(stand, 1 - flat)) }
    an.toe(k); const sink = g + GROUND.toe - (a2.y + P[toe].y - P[ft].y); if (sink > 0) a2.y += sink
    // the knee goes out to the side along the ground, never up in the air. On the way it points forward and down
    ypr(q0, yaw, FLAT + legs, 0); pole.set(d, 0.30, -0.06 - 0.05 * bent).applyQuaternion(q0); if (flat < 1) pole.lerp(a1.set(-sy + d * cy * 0.30, back > 0.5 ? -0.9 : 0.15, -cy - d * sy * 0.30), 1 - flat)
    limb(sk, th, B['shin' + k], ft, LIMB['leg' + k], a2, pole)
    const kn = P[B['shin' + k]], under = floor(kn.x, kn.z) + GROUND.knee - kn.y; if (under > 0) { pole.y += under * 6; limb(sk, th, B['shin' + k], ft, LIMB['leg' + k], a2, pole) }
    an.toe(k); R[toe].copy(R[ft]); const f = an.feet[d < 0 ? 0 : 1]; f.pos.set(P[ft].x, g, P[ft].z); f.ankle.copy(P[ft])
    for (let j = 0; j < 3; j++) { const b = P[j ? j > 1 ? ft : B['shin' + k] : th], x = b.x - pos.x, z = b.z - pos.z, o = (d < 0 ? 0 : 9) + j * 3; p.legs[o] = x * cy - z * sy; p.legs[o + 1] = b.y - pos.y; p.legs[o + 2] = x * sy + z * cy } // for the hit shapes
  }
  an.last.copy(pos); an.root.copy(pos); an.vel.set(a.velocity.x, 0, a.velocity.z); an.speed = p.pace; p.seen = 0.3
}
/** Cover the same share of what is left each frame: a goal that moves never makes a foot jump. */
function share(q, e) { const k = e >= 1 ? 1 : clamp((e - q.done) / (1 - q.done), 0, 1); q.done = Math.min(e, 0.99); q.pos.x += (q.to.x - q.pos.x) * k; q.pos.z += (q.to.z - q.pos.z) * k; q.pos.y += (q.to.y - q.pos.y) * k }
