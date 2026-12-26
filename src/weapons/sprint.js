import { POSES } from './hands.js'

// How each gun is carried while its owner runs. Used by view.js.
//
// Every gun stays in both hands and close to the chest: stock at the right ribs, muzzle up to the left, so that only its front end shows and the way
// ahead is free. It moves as one weight with the shoulders, in a small lying figure of eight, a little behind the steps. view.js blends the whole thing in and out with the hip pose.
//   gun     [right, up, forward] of the trigger grip in metres, [pitch up, yaw left, roll left] of the barrel in radians,
//           both as seen from the eye. Where the gun IS, not an offset, so the hip pose may change without spoiling this.
//   elbowR, elbowL   where the forearms come from
//   in, out the way round on the way into and out of the carry: added halfway, nothing at both ends
//   heavy   how much the gun trails behind turns and steps
//   move    how large the movement of the stride is (1 = STRIDE). This close to the eye it has to be smaller to look the same.
export const CARRY = {
  ar: {
    heavy: 1, move: 0.70, gun: [0.135, -0.257, 0.180, 0.19, 0.76, 0.44],
    elbowR: [0.32, -0.38, -0.02], elbowL: [-0.46, -0.23, 0.10], in: [0, -0.012, 0.0, -0.05, 0, 0.05], out: [0.004, 0.006, 0, 0.03, 0, -0.04],
  },
  smg: {
    heavy: 0.8, move: 0.77, gun: [0.110, -0.238, 0.225, 0.18, 0.88, 0.44],
    elbowR: [0.32, -0.38, -0.02], elbowL: [-0.50, -0.20, 0.10], in: [0, -0.012, 0.0, -0.05, 0, 0.05], out: [0.004, 0.006, 0, 0.03, 0, -0.04],
  },
  shotgun: {
    heavy: 1.15, move: 0.70, gun: [0.140, -0.258, 0.170, 0.17, 0.76, 0.38],
    elbowR: [0.32, -0.39, -0.02], elbowL: [-0.42, -0.26, 0.10], in: [0, -0.012, 0.0, -0.05, 0, 0.05], out: [0.004, 0.006, 0, 0.03, 0, -0.04],
  },
  sniper: {
    heavy: 1.35, move: 0.63, gun: [0.150, -0.292, 0.175, 0.16, 0.78, 0.30],
    elbowR: [0.32, -0.40, -0.02], elbowL: [-0.42, -0.27, 0.10], in: [0, -0.012, 0.0, -0.05, 0, 0.05], out: [0.004, 0.006, 0, 0.03, 0, -0.04],
  },
  dmr: {
    heavy: 1.2, move: 0.66, gun: [0.140, -0.270, 0.180, 0.17, 0.76, 0.40],
    elbowR: [0.32, -0.40, -0.02], elbowL: [-0.43, -0.26, 0.10], in: [0, -0.012, 0.0, -0.05, 0, 0.05], out: [0.004, 0.006, 0, 0.03, 0, -0.04],
  },
  // the heaviest: lowest of them all, the tin against the hip
  lmg: {
    heavy: 1.42, move: 0.59, gun: [0.150, -0.290, 0.175, 0.13, 0.74, 0.32],
    elbowR: [0.32, -0.42, -0.02], elbowL: [-0.42, -0.30, 0.12], in: [0, -0.016, 0.0, -0.06, 0, 0.06], out: [0.004, 0.006, 0, 0.04, 0, -0.05],
  },
  // both hands round the grip, close to the chest, muzzle ahead and up
  pistol: {
    heavy: 0.6, move: 0.84, gun: [0.055, -0.190, 0.265, 0.24, 0.52, 0.12],
    elbowR: [0.27, -0.40, 0.0], elbowL: [-0.33, -0.32, 0.05], in: [0, -0.01, 0, -0.04, 0, 0.03], out: [0, 0.004, 0, 0.02, 0, 0],
  },
}
CARRY.revolver = { ...CARRY.pistol, heavy: 0.8, move: 0.77 }; CARRY.snowball = { ...CARRY.dmr }; CARRY.firework = { ...CARRY.lmg }

/** Half the size of the movement of one stride: [right, up, forward] in metres, [pitch, yaw, roll] in radians. */
const STRIDE = [0.0125, 0.0078, 0.0050, 0.016, 0.040, 0.050]
/** The shoulders' movement at place u in the stride (0 = lowest, over the right foot, 0.5 = lowest, over the left). Two dips and one swing from side to side. */
export function stride(out, u, size) {
  const a = u * 2 * Math.PI
  out[0] = STRIDE[0] * Math.cos(a - 0.6) * size; out[1] = -STRIDE[1] * Math.cos(2 * a) * size; out[2] = STRIDE[2] * Math.cos(2 * a - 0.9) * size
  out[3] = -STRIDE[3] * Math.cos(2 * a - 0.8) * size; out[4] = -STRIDE[4] * Math.cos(a - 0.35) * size; out[5] = -STRIDE[5] * Math.cos(a - 0.8) * size
  return out
}

/** The firing hand while running: as on the grip, but the finger lies along the frame, off the trigger. */
export function offTrigger(pose) {
  const p = structuredClone(pose || POSES.trigger); if (p.fingers?.[0]?.length >= 3) { p.fingers[0][0] = 4; p.fingers[0][1] = 12; p.fingers[0][2] = 8 } return p
}
/** Blends two finger poses, whatever numbers they are made of. */
export function mixPose(out, a, b, t) {
  for (const k in a) { const x = a[k]; if (typeof x === 'number') out[k] = x + (b[k] - x) * t; else mixPose(out[k], x, b[k], t) }
  return out
}
