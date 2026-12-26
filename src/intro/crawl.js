import * as THREE from 'three'
import { pose } from './pose.js'

// The low crawl. Belly and thighs stay in the snow; the weight is on the forearms.
// A clock counts pulls. In every pull one elbow and the opposite knee are planted and carry him forward, while the other elbow and the other knee are drawn up beside him.
//   reach -> pull -> slide -> a short rest, then the sides change
// Elbows, forearms and feet are planted in the world, so nothing slides; furrow.js uses the same numbers for the marks in the snow.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, { lerp, clamp } = THREE.MathUtils, e = new THREE.Euler(), sin = Math.sin
const ss = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
export const START = 7.65                    // z of the hips when pull 0 begins; he comes from the hole he fell into and goes to -z
export const PULL = 0.30                     // metres in one pull
export const ELBOW = { x: 0.40, f: 0.60 }, FOOT = { near: -0.52, x: 0.13, wide: 0.27 }, FORE = 0.262, FACE = -8
export const SINK = { belly: 0.15, arm: 0.065, leg: 0.10 } // how deep the snow gives way
const LOW = pose({ hips: [0, 0.97, 0.135] })

/** How far he has come after `n` pulls (n may be broken), in pulls. */
export const travel = (n) => { const i = Math.floor(n), u = n - i, x = clamp((u - 0.10) / 0.76, 0, 1); return i + lerp(1 - (1 - x) ** 2.4, x * x * (3 - 2 * x), 0.62) }
export const right = (i) => ((i % 2) + 2) % 2 === 0 // the pull in which the right elbow is drawn forward

const F0 = V(), H = V(), inv = new THREE.Quaternion()
const plan = { L: { elbow: V(), wrist: V() }, R: { elbow: V(), wrist: V() }, head: new THREE.Quaternion(), cradle: { tilt: 0 } }

/**
 * n: pulls since the start. z0: z of the hips at n = 0, he moves towards -z. lane(z): x of his way. height(x, z): the untouched snow.
 * still 0..1: pressed flat, holding his breath. gaze: degrees up (+) or down of the head, turn: to the left (+).
 */
export function crawl(p, n, { z0 = START, lane = () => 0, height = () => 0, still = 0, gaze = 0, turn = 0, breath = 0 } = {}) {
  const i = Math.floor(n), u = n - i, go = travel(n) * PULL, z = z0 - go, x = lane(z), r = right(i) ? 1 : -1, k = 1 - still * 0.35
  // which side is drawn up: -1 left arm and right knee, +1 right arm and left knee
  const w = lerp(-r, r, ss(u, 0, 0.62)) * k, haul = sin(clamp((u - 0.10) / 0.72, 0, 1) * Math.PI) * k, a = p.now; for (const key in LOW) for (let j = 0; j < 3; j++) a[key][j] = LOW[key][j]
  const g = height(x, z), gx = lane(z - 0.5), slope = Math.atan2(height(gx, z - 0.5) - g, 0.5) / D, yaw = Math.atan2(-(gx - x), 0.5) / D
  p.quat.setFromEuler(e.set((-90 + slope) * D, yaw * D, 0, 'YXZ')); H.set(0, 0.97, 0).applyQuaternion(p.quat); p.pos.set(x, g - SINK.belly, z).sub(H)
  // the trunk: hips and shoulders lean and bend against each other, the belly never leaves the snow
  a.hips[0] = -0.018 * w; a.hips[2] += 0.012 * haul - 0.012 * still; a.hipsR[0] = 1 + 2 * haul; a.hipsR[1] = 9 * w; a.hipsR[2] = -8 * w
  a.spine[0] = 3 - still * 2; a.spine[1] = -7 * w; a.spine[2] = 8 * w; a.chest[0] = 8 + 2.5 * haul - still * 5; a.chest[1] = -8 * w; a.chest[2] = 9 * w
  a.clavR[2] = 7 * w; a.clavL[2] = 7 * w; a.clavR[0] = a.clavL[0] = 4
  // the head hangs between the shoulders and stays steady on the way ahead
  plan.head.setFromEuler(e.set((FACE + gaze - still * 16 - 3 * haul) * D, (yaw + turn) * D, (2.5 * w + still * 7) * D, 'YXZ'))
  for (const s of ['R', 'L']) {
    const m = s === 'R' ? 1 : -1, o = plan[s], moves = m === r
    { // elbow and forearm
      const last = (moves ? i - 1 : i) * PULL + ELBOW.f, t = moves ? ss(u, 0.02, 0.60) : 0, lift = moves ? sin(clamp((u - 0.02) / 0.58, 0, 1) * Math.PI) * k : 0, f = last + t * 2 * PULL, ez = z0 - f, ex = lane(ez) + m * (ELBOW.x + 0.035 * lift), eg = height(ex, ez) - SINK.arm + 0.045
      o.elbow.set(ex, eg + 0.040 * lift, ez); o.wrist.set(ex - m * FORE * lerp(0.44, 0.34, lift), eg + 0.030 + 0.045 * lift, ez - FORE * lerp(0.88, 0.93, lift)); a['hand' + s + 'R'][0] = -8 + 18 * lift
    }
    { // knee drawn out to the side along the snow, then the inside of the boot pushes until the leg is nearly straight
      const draws = -m === r, last = (draws ? i - 1 : i) * PULL + FOOT.near, t = draws ? ss(u, 0.0, 0.66) : 0, f = last + t * 2 * PULL, bent = clamp((f - go - (FOOT.near - PULL)) / PULL, 0, 1), fx = m * lerp(FOOT.x, FOOT.wide, ss(bent, 0, 1)), fz = z0 - f
      F0.set(lane(fz) + fx, height(fx, fz) - SINK.leg + 0.055 + (draws ? 0.015 * sin(t * Math.PI) : 0), fz).sub(p.pos).applyQuaternion(inv.copy(p.quat).invert()); F0.toArray(a['foot' + s]); a['knee' + s] = [m * 1, 0.25, -0.10 - 0.05 * bent]
      a['foot' + s + 'R'] = [lerp(-66, -18, bent), -m * lerp(38, 74, bent), 0]
    }
  }
  p.fig.fist = true; p.plan = plan; plan.cradle.tilt = w; p.set(a, null, 'none'); p.plan = null; return z
}
