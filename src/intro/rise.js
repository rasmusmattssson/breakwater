import * as THREE from 'three'
import { B, BIND, LIMB, GRIP } from '../soldiers/rig.js'
import { reach } from './pose.js'
import rec from '../models/intro-rise.json'

// Getting up from the snow. The movement is a recording of a real person (blender/intro_rise.py); only the rifle and the hand that holds it are ours:
// it lies in the right fist while both arms push, comes along with the right hand, and the left hand takes the fore-end when he stands.
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), { lerp, clamp, smoothstep: ss } = THREE.MathUtils, D = Math.PI / 180
const p = {}, q = {}, e = new THREE.Euler(), base = Q(), v = V(), w = V(), pole = V(), g = V(), g2 = V(), gq = Q(), gq2 = Q(), half = new THREE.Quaternion(0, 1, 0, 0) // the recorded person faces +z, the film's hero -z
for (const k in rec.pos) p[k] = V(); for (const k in rec.turn) q[k] = Q()
const off = (c, d) => BIND[B[c]].clone().sub(BIND[B[d]]), OFF = { spine: ['hips', off('spine', 'hips')], chest: ['spine', off('chest', 'spine')], neck: ['chest', off('neck', 'chest')], head: ['neck', off('head', 'neck')] }
const SIDE = {}; for (const s of ['L', 'R']) SIDE[s] = { clav: off('clav' + s, 'chest'), arm: off('arm' + s, 'clav' + s), thigh: off('thigh' + s, 'hips'), toe: off('toe' + s, 'foot' + s) }
const turnKeys = [[0, -5, 34, 78], [0.30, -8, 30, 62], [0.62, -34, 16, 24], [0.86, -30, 24, 10], [1, -16, 26, 6]] // [share of the way, muzzle up, to the left, on its side]
export const FROM = 2.42, TO = 4.72 // seconds of the recording: from pushing up on both arms to standing

/** Puts puppet a into the recording at `time`; x, z, yaw: where he stands at the end. height(x, z): the snow. */
export function rise(a, time, { x = 0, z = 0, yaw = 0, height = () => 0, sink = 0.05 } = {}) {
  const f = clamp((time - rec.start) * rec.rate, 0, rec.pos.hips.length - 1.001), i = Math.floor(f), k = f - i, u = clamp((time - FROM) / (TO - FROM), 0, 1), P = a.sk.pos, R = a.sk.quat; base.setFromEuler(e.set(0, yaw, 0)).multiply(half)
  for (const n in rec.pos) { const l = rec.pos[n][i], m = rec.pos[n][i + 1]; p[n].set(lerp(l[0], m[0], k), lerp(l[1], m[1], k), lerp(l[2], m[2], k)); const y = p[n].y; p[n].y = 0; p[n].applyQuaternion(base); p[n].x += x; p[n].z += z; p[n].y = y + height(p[n].x, p[n].z) - sink }
  for (const n in rec.turn) q[n].fromArray(rec.turn[n][i]).slerp(gq.fromArray(rec.turn[n][i + 1]), k).premultiply(base)
  P[B.hips].copy(p.hips); R[B.hips].copy(q.hips); for (const n in OFF) { const [d, o] = OFF[n]; P[B[n]].copy(o).applyQuaternion(R[B[d]]).add(P[B[d]]); R[B[n]].copy(q[n]) }
  // the rifle: from the right fist to the front of the chest
  let j = 0; while (j < turnKeys.length - 2 && u >= turnKeys[j + 1][0]) j++; const [t0, ...r0] = turnKeys[j], [t1, ...r1] = turnKeys[j + 1], h = ss(u, t0, t1); gq.setFromEuler(e.set(lerp(r0[0], r1[0], h) * D, yaw + lerp(r0[1], r1[1], h) * D, lerp(r0[2], r1[2], h) * D, 'YXZ'))
  const spec = a.fig.spec, grip = v.copy(spec.right).add(GRIP.R.wrist).applyQuaternion(gq); g.copy(p.handR).sub(grip); const low = height(g.x, g.z) + 0.045; if (g.y < low) g.y = low
  g2.set(0.15, -0.28, -0.33).applyQuaternion(gq2.setFromEuler(e.set(0, yaw, 0))).add(P[B.neck]); g.lerp(g2, ss(u, 0.52, 0.92)); a.gunPos.copy(g); a.gunQuat.copy(gq)
  for (const s of ['L', 'R']) {
    const S = SIDE[s], m = s === 'R' ? 1 : -1, hand = B['hand' + s], fore = B['fore' + s]; R[B['clav' + s]].copy(q.chest); P[B['clav' + s]].copy(S.clav).applyQuaternion(q.chest).add(P[B.chest]); P[B['arm' + s]].copy(S.arm).applyQuaternion(q.chest).add(P[B['clav' + s]])
    const hold = s === 'R' ? 1 : ss(u, 0.66, 0.90); w.copy(s === 'R' ? spec.right : spec.left).add(GRIP[s].wrist).applyQuaternion(gq).add(g); v.copy(p['hand' + s]); const ground = height(v.x, v.z) + 0.045; if (v.y < ground) v.y = ground; v.lerp(w, hold)
    pole.copy(p['fore' + s]).sub(p['arm' + s]).lerp(w.set(m * 0.5, -0.9, 0.35).applyQuaternion(gq2), hold * ss(u, 0.5, 0.9)); reach(a.sk, B['arm' + s], fore, hand, LIMB['arm' + s], v, pole)
    // a flat palm on the snow, a fist round the rifle
    gq2.setFromEuler(e.set(-1.25, yaw + m * 0.35, 0, 'YXZ')); R[hand].copy(gq2).slerp(base.clone().copy(gq).multiply(GRIP[s].fromBind), hold); base.setFromEuler(e.set(0, yaw, 0)).multiply(half); gq2.setFromEuler(e.set(0, yaw, 0))
    a.forearm(s)
    P[B['thigh' + s]].copy(S.thigh).applyQuaternion(q.hips).add(P[B.hips]); pole.copy(p['shin' + s]).sub(p['foot' + s]).add(w.copy(p['shin' + s]).sub(p.hips)); v.copy(p['foot' + s]); reach(a.sk, B['thigh' + s], B['shin' + s], B['foot' + s], LIMB['leg' + s], v, pole)
    w.copy(p['toe' + s]).sub(p['foot' + s]).normalize(); const F = B['foot' + s]; R[F].copy(aim(S.toe, w, m, yaw)); P[B['toe' + s]].copy(S.toe).applyQuaternion(R[F]).add(P[F]); R[B['toe' + s]].copy(R[F])
  }
  a.sk.dirty = true; a.gun()
}
const fq = Q(), tq = Q(), n0 = V()
/** The foot as it stands, turned so that its own way to the toes becomes `dir`. */
function aim(own, dir, m, yaw) { fq.setFromEuler(e.set(0, yaw, 0)); n0.copy(own).normalize().applyQuaternion(fq); return tq.setFromUnitVectors(n0, dir).multiply(fq) }
