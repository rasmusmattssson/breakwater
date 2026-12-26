import * as THREE from 'three'
import { extra, handQuat, POSES } from './hands.js'
import { FIT } from './hand-holds.js'

// Everything about how each gun sits, kicks and is reloaded. Positions are [x right, y up, f forward] in metres,
// rotations [pitch up, yaw left, roll left] in radians. Reload tracks run over 0..1 of the reload time.

const V3 = THREE.Vector3
/** A hand hold: where the palm touches, where the fingers point, where the back of the hand faces. on: the part it follows. */
const hold = (on, palm, fingers, back, pose, side = 1) => {
  const quat = handQuat([fingers[0], fingers[1], -fingers[2]], [back[0], back[1], -back[2]])
  const pos = new V3(0, -0.0155, -0.06).applyQuaternion(quat).negate().add(new V3(palm[0], palm[1], -palm[2]))
  return { on, pos, quat, pose: typeof pose === 'string' ? POSES[pose] : pose, palm: new V3(palm[0], palm[1], -palm[2]) }
}
/** The holds of one gun, fitted to its real shape (hand-holds.js). */
const FITTED = Object.fromEntries(Object.entries(FIT).map(([id, h]) => [id, Object.fromEntries(Object.entries(h).map(([n, x]) => [n, hold(...x)]))]))
const mix = (a, b, u) => ({ fingers: a.fingers.map((f, i) => f.map((x, k) => x + (b.fingers[i][k] - x) * u)), thumb: a.thumb.map((x, k) => x + (b.thumb[k] - x) * u) })
/** The same hold moved [x, y, f] metres in the gun's space and opened up, for the way there and the way off. */
const near = (h, d, open = 0.6, on = 'body') => { const v = new V3(d[0], d[1], -d[2]); return { on, quat: h.quat, pos: h.pos.clone().add(v), palm: h.palm.clone().add(v), pose: mix(h.pose, POSES.relaxed, open) } }
{
  const { ar, smg, sniper, pistol } = FITTED
  ar.catchOut = near(ar.catch, [-0.045, 0.006, -0.012], 0.7) // drawn back, about to slap the bolt catch
  // first stops on the way out of a hold, found with tools/hands/path.mjs: the shortest way that takes no finger through the gun
  ar.magOff = near(ar.mag, [-0.055, 0.004, -0.004], 0.9); ar.leftOff = near(ar.left, [-0.028, -0.029, 0.013], 0.3)
  smg.magOff = near(smg.mag, [-0.040, -0.034, 0.020], 0.9); smg.leftOff = near(smg.left, [-0.014, -0.046, 0.013], 0.3)
  pistol.magOff = near(pistol.mag, [-0.024, -0.030, 0.016], 0.6); pistol.leftOff = near(pistol.left, [0, -0.029, 0.027], 0.4); smg.let = near(smg.catch, [-0.034, 0.012, -0.075], 0.8) // the hand flies off the charging handle
  smg.leftOut = near(smg.left, [-0.090, -0.050, -0.010], 0.9); smg.catchIn = near(smg.catch, [-0.055, 0.012, 0.010], 0.6); pistol.leftOut = near(pistol.left, [-0.085, 0.006, 0.030], 0.9) // round the side of the gun, not across it
  const { dmr } = FITTED
  dmr.magOff = near(dmr.mag, [-0.050, 0.002, 0.004], 0.9); dmr.leftOff = near(dmr.left, [-0.018, -0.046, 0.020], 0.4)
  dmr.let = near(dmr.catch, [-0.034, 0.012, -0.075], 0.8); dmr.leftOut = near(dmr.left, [-0.090, -0.050, -0.030], 0.9); dmr.catchIn = near(dmr.catch, [-0.055, 0.012, 0.010], 0.6)
  const { lmg } = FITTED
  if (lmg) {
    lmg.magOff = near(lmg.mag, [-0.030, -0.050, 0.004], 0.7); lmg.leftOff = near(lmg.left, [-0.018, -0.046, 0.020], 0.4); lmg.leftOut = near(lmg.left, [-0.100, -0.030, -0.040], 0.9)
    lmg.coverOff = near(lmg.cover, [-0.040, 0.028, -0.020], 0.8); lmg.beltOff = near(lmg.belt, [-0.045, 0.030, -0.010], 0.6); lmg.let = near(lmg.catch, [-0.034, 0.012, -0.060], 0.8); lmg.catchIn = near(lmg.catch, [-0.055, 0.012, 0.010], 0.6)
  }
  sniper.gripOff = near(sniper.right, [0.045, -0.052, -0.010], 0.9); sniper.boltOff = near(sniper.bolt, [0.070, -0.055, 0.013], 0.9); sniper.leftOff = near(sniper.left, [-0.014, -0.063, 0.027], 0.4) // the fingers clear the grip on the way to the bolt
  pistol.slideUp = hold('body', [-0.100, -0.024, -0.032], [0.50, 0.30, 0.81], [-0.84, 0.42, 0.33], mix(pistol.slide.pose, POSES.relaxed, 0.6)) // up along the left side, then over the top; pistol.let = near(pistol.slide, [0, 0.012, -0.052], 0.5)
}
/**
 * The knife attack, built from the arm outwards as a trained soldier moves: wrist and elbow [right, up, forward] in view, how far the forearm is rolled
 * (0 = palm down, 90 = back of the hand to the left) and how far the wrist tips the blade forward, in degrees. The blade follows from the grip.
 * view.js moves through A to E and hits between B and C: cocked at the left, down across the middle, rolled over to the right, out.
 */
const knife = (wrist, elbow, roll, tip) => {
  const D = Math.PI / 180, w = new V3(wrist[0], wrist[1], -wrist[2]), e = new V3(elbow[0], elbow[1], -elbow[2]), F = w.clone().sub(e).normalize(), up = new V3(0, 1, 0).addScaledVector(F, -F.y).normalize(), left = new V3().crossVectors(up, F)
  const back = up.multiplyScalar(Math.cos(roll * D)).addScaledVector(left, Math.sin(roll * D)), thumb = new V3().crossVectors(F, back), dir = F.multiplyScalar(Math.cos(tip * D)).addScaledVector(thumb, -Math.sin(tip * D))
  const { at } = POSES.fist, quat = handQuat(dir.toArray(), back.toArray()).multiply(at.q.clone().invert())
  return { on: 'view', quat, pos: w.sub(at.p.clone().applyQuaternion(quat)), pose: extra({ fingers: POSES.fist.fingers, thumb: POSES.fist.thumb }, { at, elbow: e }) }
}
const KNIFE = {
  knifeA: knife([-0.22, -0.10, 0.33], [-0.30, -0.40, 0.04], 24, 8),
  knifeB: knife([-0.15, -0.05, 0.40], [-0.28, -0.37, 0.05], 20, 22),
  knifeC: knife([0.00, -0.095, 0.47], [-0.20, -0.38, 0.08], 4, 34),
  knifeD: knife([-0.015, -0.21, 0.41], [-0.19, -0.46, 0.04], -4, 40),
  knifeE: knife([-0.08, -0.50, 0.27], [-0.20, -0.75, 0.00], 0, 30),
}
const holds = (id) => { const { right, left, ...rest } = FITTED[id]; return { right, left, holds: { ...rest, ...KNIFE } } }

export const TUNE = {
  ar: {
    hip: { pos: [0.112, -0.152, 0.285], rot: [0.012, 0.028, -0.02] }, eye: 0.165,
    ...holds('ar'),
    elbowR: [0.3, -0.42, -0.06], elbowL: [-0.17, -0.47, 0.06],
    kick: { z: 0.026, y: 0.0035, pitch: 0.022, yaw: 0.008, roll: 0.018, ads: 0.42, k: 260, d: 19 },
    pattern: [[0.75, 0], [0.95, 0.1], [1.1, 0.25], [1.15, 0.45], [1.1, 0.6], [1, 0.55], [0.95, 0.2], [0.9, -0.3], [0.85, -0.7], [0.85, -0.9], [0.85, -0.8], [0.8, -0.35], [0.8, 0.2], [0.8, 0.65], [0.8, 0.85], [0.8, 0.6], [0.75, 0.1], [0.75, -0.4]],
    boltBack: 0.056, cyc: 0.062, equip: 0.46, holster: 0.22, first: 0.75, shell: [2.2, 1.5, 0.5], shake: 0.045,
  },
  smg: {
    hip: { pos: [0.108, -0.145, 0.26], rot: [0.01, 0.035, -0.025] }, eye: 0.16,
    ...holds('smg'),
    elbowR: [0.3, -0.42, -0.06], elbowL: [-0.17, -0.47, 0.06],
    kick: { z: 0.017, y: 0.0025, pitch: 0.015, yaw: 0.011, roll: 0.024, ads: 0.42, k: 330, d: 21 },
    pattern: [[0.8, 0], [0.9, -0.2], [1, -0.4], [1, -0.2], [0.95, 0.3], [0.9, 0.7], [0.9, 0.8], [0.85, 0.3], [0.85, -0.4], [0.8, -0.9], [0.8, -0.9], [0.8, -0.3], [0.8, 0.5], [0.75, 0.9], [0.75, 0.7], [0.75, 0]],
    boltBack: 0.04, handleBack: 0.072, cyc: 0.05, equip: 0.38, holster: 0.18, first: 0.65, shell: [2.4, 1.4, 0.3], shake: 0.032,
  },
  shotgun: {
    hip: { pos: [0.112, -0.142, 0.27], rot: [0.014, 0.024, -0.02] }, eye: 0.13,
    ...holds('shotgun'),
    elbowR: [0.3, -0.42, -0.04], elbowL: [-0.17, -0.47, 0.08],
    kick: { z: 0.075, y: 0.012, pitch: 0.085, yaw: 0.014, roll: 0.035, ads: 0.5, k: 120, d: 13 },
    pattern: [[1, 0.2], [1, -0.4], [1, 0.5], [1, -0.2]],
    boltBack: 0.068, pumpBack: 0.088, cyc: 0, equip: 0.55, holster: 0.24, first: 0.85, shell: [1.5, 1.3, -0.2], shake: 0.2,
  },
  sniper: {
    hip: { pos: [0.118, -0.165, 0.29], rot: [0.012, 0.03, -0.02] }, eye: 0.075,
    ...holds('sniper'),
    elbowR: [0.32, -0.42, -0.06], elbowL: [-0.17, -0.47, 0.08],
    kick: { z: 0.085, y: 0.014, pitch: 0.075, yaw: 0.012, roll: 0.03, ads: 0.7, k: 95, d: 12 },
    pattern: [[1, 0.3], [1, -0.3]],
    boltBack: 0.092, cyc: 0, equip: 0.72, holster: 0.3, first: 0.95, shell: [1.9, 1.5, -0.5], shake: 0.26,
  },
  dmr: {
    hip: { pos: [0.114, -0.158, 0.285], rot: [0.012, 0.029, -0.02] }, eye: 0.165,
    ...holds('dmr'),
    elbowR: [0.32, -0.42, -0.06], elbowL: [-0.17, -0.47, 0.08],
    kick: { z: 0.05, y: 0.008, pitch: 0.046, yaw: 0.010, roll: 0.024, ads: 0.5, k: 170, d: 16 },
    pattern: [[1, 0.2], [1.05, -0.3], [1.05, 0.35], [1.1, -0.15], [1.1, 0.25]],
    boltBack: 0.056, handleBack: 0.072, cyc: 0.085, equip: 0.55, holster: 0.25, first: 0.85, shell: [2.1, 1.7, -0.1], shake: 0.12,
  },
  lmg: {
    hip: { pos: [0.118, -0.172, 0.272], rot: [0.014, 0.030, -0.025] }, eye: 0.165,
    ...holds('lmg'),
    elbowR: [0.32, -0.42, -0.06], elbowL: [-0.18, -0.48, 0.10],
    kick: { z: 0.030, y: 0.004, pitch: 0.020, yaw: 0.010, roll: 0.020, ads: 0.45, k: 210, d: 17 },
    pattern: [[1.25, 0], [1.2, 0.25], [1.15, -0.2], [1.1, 0.35], [1, 0.6], [1, 0.3], [0.95, -0.3], [0.95, -0.7], [0.95, -0.5], [0.9, 0.1], [0.9, 0.6], [0.9, 0.8], [0.9, 0.3], [0.9, -0.4], [0.9, -0.8], [0.9, -0.3]],
    boltBack: 0.052, handleBack: 0.056, coverOpen: 1.12, cyc: 0.07, equip: 0.78, holster: 0.34, first: 1.0, shell: [1.7, 0.2, 0.2], shake: 0.05,
  },
  pistol: {
    hip: { pos: [0.088, -0.128, 0.33], rot: [0.02, 0.03, -0.015] }, eye: 0.34,
    ...holds('pistol'),
    elbowR: [0.26, -0.42, -0.02], elbowL: [-0.24, -0.42, 0],
    kick: { z: 0.028, y: 0.007, pitch: 0.085, yaw: 0.012, roll: 0.02, ads: 0.45, k: 300, d: 19 },
    pattern: [[1, 0.15], [1.05, -0.35], [1.05, 0.4], [1.1, -0.2], [1.1, 0.3]],
    boltBack: 0.043, cyc: 0.075, equip: 0.3, holster: 0.14, first: 0.5, shell: [1.4, 1.9, -0.3], shake: 0.06, wrist: 0.05,
  },
}

if (FITTED.revolver) {
  const { revolver } = FITTED; revolver.leftOff = near(revolver.left, [0, -0.029, 0.027], 0.4); revolver.drumOff = near(revolver.drum, [-0.040, -0.012, 0.004], 0.7, 'crane'); revolver.rodOff = near(revolver.rod, [-0.030, -0.020, 0.030], 0.7, 'crane'); revolver.loaderOff = near(revolver.loader, [-0.030, 0.006, -0.030], 0.8, 'loader')
  TUNE.revolver = {
    hip: { pos: [0.088, -0.120, 0.325], rot: [0.02, 0.03, -0.015] }, eye: 0.35,
    ...holds('revolver'),
    elbowR: [0.26, -0.42, -0.02], elbowL: [-0.24, -0.42, 0],
    kick: { z: 0.044, y: 0.016, pitch: 0.21, yaw: 0.02, roll: 0.05, ads: 0.5, k: 210, d: 15 },
    pattern: [[1, 0.25], [1.05, -0.3], [1.05, 0.45], [1.1, -0.15], [1.1, 0.35], [1.1, -0.4]],
    boltBack: 0, cyc: 0.1, equip: 0.42, holster: 0.18, first: 0.65, shell: null, shake: 0.2, wrist: 0.05, hammerBack: 0.74, rodBack: 0.024,
  }
} else TUNE.revolver = { ...TUNE.pistol, shell: null, hammerBack: 0.74, rodBack: 0.024 }
if (FITTED.snowball) {
  const { snowball: s } = FITTED; s.leftOff = near(s.left, [-0.040, -0.034, 0.010], 0.5); s.leftOut = near(s.left, [-0.085, -0.040, -0.030], 0.9); s.magOff = near(s.mag, [-0.055, 0.006, 0], 0.8)
  TUNE.snowball = {
    hip: { pos: [0.118, -0.176, 0.262], rot: [0.014, 0.030, -0.022] }, eye: 0.21,
    ...holds('snowball'),
    elbowR: [0.32, -0.42, -0.06], elbowL: [-0.18, -0.48, 0.10],
    kick: { z: 0.034, y: 0.009, pitch: 0.036, yaw: 0.010, roll: 0.026, ads: 0.5, k: 150, d: 13 }, // a soft shove, slow to settle: air, not powder
    pattern: [[1, 0.2], [1.05, -0.35], [1, 0.4], [1, -0.2], [1, 0.3], [0.95, -0.4], [0.95, 0.2], [0.95, -0.2]],
    boltBack: 0, pumpBack: 0.043, cyc: 0, equip: 0.66, holster: 0.28, first: 0.9, shell: null, shake: 0.09,
  }
} else TUNE.snowball = { ...TUNE.ar, shell: null }
 if (FITTED.firework) {
  const { firework: s } = FITTED; s.leftOff = near(s.left, [-0.030, -0.040, 0.010], 0.5, 'tube'); s.leftOut = near(s.left, [-0.090, -0.050, -0.050], 0.9, 'tube'); s.magOff = near(s.mag, [-0.050, 0.010, -0.010], 0.8, 'mag'); s.pushOff = near(s.push, [-0.050, -0.010, -0.050], 0.6, 'mag')
  TUNE.firework = {
    hip: { pos: [0.120, -0.176, 0.268], rot: [0.016, 0.030, -0.022] }, eye: 0.29,
    ...holds('firework'),
    elbowR: [0.32, -0.42, -0.06], elbowL: [-0.18, -0.48, 0.10],
    kick: { z: 0.105, y: 0.022, pitch: 0.17, yaw: 0.018, roll: 0.05, ads: 0.6, k: 80, d: 11 },
    pattern: [[1, 0.3], [1, -0.3]],
    boltBack: 0, tubeOpen: 0.64, armFall: 0.5, cyc: 0, equip: 0.74, holster: 0.3, first: 0.95, shell: null, shake: 0.34,
  }
} else TUNE.firework = { ...TUNE.sniper, shell: null }

/**
 * Reload tracks. gun: offset from the hip pose [t, x, y, f, pitch, yaw, roll]. mag: offset from its seat [t, x, y, f, pitch].
 * left / right: [from, to, hold] crossfades. bolt: [t, 0..1 back]. events: [t, phase, spring kick].
 */
// Magazines come from a pouch on the left hip, are lined up, and then driven home: 'in' speeds up into the moment the sound plays.
const T = {
  ar: {
    tac: {
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.026, 0.04, -0.014, 0.12, 0.1, -0.46], [0.2, -0.026, 0.044, -0.014, 0.15, 0.11, -0.5], [0.245, -0.028, 0.03, -0.012, 0.1, 0.12, -0.52], [0.36, -0.026, 0.038, -0.012, 0.15, 0.13, -0.47], [0.56, -0.032, 0.054, -0.014, 0.22, 0.15, -0.5], [0.635, -0.03, 0.044, -0.015, 0.2, 0.15, -0.5], [0.68, -0.028, 0.06, -0.01, 0.24, 0.14, -0.45], [0.76, -0.02, 0.03, -0.012, 0.11, 0.09, -0.32], [0.89, 0.002, -0.005, 0.003, -0.016, -0.004, 0.035], [0.98, 0, 0, 0, 0, 0, 0]],
      mag: [[0.2, 0, 0, 0, 0], [0.222, 0, -0.01, 0.001, 0], [0.262, -0.002, -0.055, 0.005, 0.03], [0.385, -0.2, -0.3, -0.1, -0.15, 'in'], [0.42, -0.22, -0.31, -0.11, 0.22], [0.555, -0.008, -0.1, 0.016, 0.17], [0.615, 0, -0.044, 0.004, 0.015], [0.655, 0, 0, 0, 0, 'in']],
      left: [[0.01, 0.055, 'leftOff'], [0.055, 0.17, 'mag'], [0.725, 0.85, 'leftOff'], [0.85, 0.925, 'left']], bolt: [], events: [[0.21, 'magout', [0, 0.3, 0, -0.6]], [0.655, 'magin', [0, 1.1, 0, 1.4]]],
    },
    empty: {
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.1, -0.022, 0.04, -0.012, 0.16, 0.1, -0.44], [0.145, -0.018, 0.03, -0.01, 0.1, 0.1, -0.68], [0.26, -0.022, 0.036, -0.012, 0.15, 0.13, -0.58], [0.45, -0.032, 0.054, -0.014, 0.23, 0.15, -0.52], [0.51, -0.03, 0.043, -0.015, 0.2, 0.15, -0.51], [0.56, -0.028, 0.06, -0.01, 0.25, 0.14, -0.46], [0.66, -0.02, 0.028, -0.012, 0.11, 0.06, -0.24], [0.725, -0.018, 0.024, -0.012, 0.09, 0.05, -0.18], [0.765, -0.006, 0.02, -0.018, 0.07, -0.02, -0.06], [0.9, 0.002, -0.005, 0.003, -0.016, -0.004, 0.035], [0.985, 0, 0, 0, 0, 0, 0]],
      mag: [[0.13, 0, 0, 0, 0], [0.16, 0, -0.03, 0.002, 0, 'in'], [0.27, 0.02, -0.5, 0.05, -0.5, 'in'], [0.275, -0.24, -0.32, -0.13, 0.25], [0.31, -0.24, -0.32, -0.13, 0.25], [0.45, -0.008, -0.1, 0.016, 0.17], [0.5, 0, -0.044, 0.004, 0.015], [0.535, 0, 0, 0, 0, 'in']],
      left: [[0.01, 0.045, 'leftOff'], [0.045, 0.18, 'pouch'], [0.25, 0.305, 'mag'], [0.55, 0.59, 'magOff'], [0.59, 0.685, 'catchOut'], [0.7, 0.735, 'catch'], [0.755, 0.795, 'catchOut'], [0.795, 0.89, 'leftOff'], [0.89, 0.96, 'left']], bolt: [[0.735, 1], [0.75, 0]], events: [[0.13, 'magout', [0, 0.5, 0, -0.4]], [0.535, 'magin', [0, 1.2, 0, 1.4]], [0.735, 'bolt', [0.5, 0.2, 0.9, -0.5]]],
    },
  },
  sniper: {
    tac: {
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.13, -0.018, 0.036, -0.02, 0.11, 0.06, -0.42], [0.2, -0.018, 0.04, -0.02, 0.13, 0.07, -0.45], [0.245, -0.018, 0.028, -0.018, 0.09, 0.07, -0.46], [0.38, -0.017, 0.034, -0.02, 0.12, 0.08, -0.42], [0.57, -0.02, 0.046, -0.02, 0.17, 0.09, -0.45], [0.65, -0.02, 0.038, -0.021, 0.155, 0.09, -0.45], [0.7, -0.018, 0.05, -0.017, 0.18, 0.08, -0.4], [0.79, -0.012, 0.024, -0.016, 0.08, 0.04, -0.26], [0.91, 0.001, -0.005, 0.003, -0.012, -0.002, 0.025], [0.985, 0, 0, 0, 0, 0, 0]],
      mag: [[0.2, 0, 0, 0, 0], [0.222, 0, -0.008, 0, 0], [0.265, -0.002, -0.05, 0.002, 0.02], [0.385, -0.2, -0.28, -0.12, -0.15, 'in'], [0.42, -0.22, -0.29, -0.13, 0.22], [0.57, -0.008, -0.095, 0.014, 0.15], [0.635, 0, -0.04, 0.004, 0.012], [0.68, 0, 0, 0, 0, 'in']],
      left: [[0.01, 0.06, 'leftOff'], [0.06, 0.18, 'mag'], [0.745, 0.87, 'leftOff'], [0.87, 0.94, 'left']], bolt: [], events: [[0.21, 'magout', [0, 0.3, 0, -0.5]], [0.68, 'magin', [0, 1, 0, 1.2]]],
    },
    empty: {
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.11, -0.018, 0.036, -0.02, 0.11, 0.06, -0.42], [0.16, -0.018, 0.04, -0.02, 0.13, 0.07, -0.45], [0.2, -0.018, 0.028, -0.018, 0.09, 0.07, -0.46], [0.31, -0.017, 0.034, -0.02, 0.12, 0.08, -0.42], [0.46, -0.02, 0.046, -0.02, 0.17, 0.09, -0.45], [0.525, -0.02, 0.038, -0.021, 0.155, 0.09, -0.45], [0.565, -0.02, 0.048, -0.015, 0.17, 0.08, -0.36], [0.65, -0.03, 0.0, 0.032, 0.06, 0.04, 0.1], [0.735, -0.034, -0.01, 0.045, 0.075, 0.06, 0.22], [0.84, -0.03, -0.004, 0.055, 0.025, 0.04, 0.14], [0.98, 0, 0, 0, 0, 0, 0]],
      mag: [[0.16, 0, 0, 0, 0], [0.18, 0, -0.008, 0, 0], [0.215, -0.002, -0.05, 0.002, 0.02], [0.31, -0.2, -0.28, -0.12, -0.15, 'in'], [0.34, -0.22, -0.29, -0.13, 0.22], [0.46, -0.008, -0.095, 0.014, 0.15], [0.512, 0, -0.04, 0.004, 0.012], [0.55, 0, 0, 0, 0, 'in']],
      left: [[0.01, 0.05, 'leftOff'], [0.05, 0.15, 'mag'], [0.595, 0.71, 'leftOff'], [0.71, 0.78, 'left']], right: [[0.54, 0.592, 'gripOff'], [0.592, 0.655, 'bolt'], [0.845, 0.887, 'boltOff'], [0.887, 0.935, 'gripOff'], [0.935, 0.985, 'right']],
      bolt: [[0.665, 0], [0.735, 1], [0.76, 1], [0.835, 0]], events: [[0.17, 'magout', [0, 0.3, 0, -0.5]], [0.55, 'magin', [0, 1, 0, 1.2]], [0.7, 'bolt', [0, 0.2, -0.6, 0.2]]],
    },
  },
  // The pistol's magazine is lined up between thumb and fingers, then knocked home with the heel of the hand.
  pistol: {
    tac: {
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.09, -0.006, 0.03, -0.04, 0.22, 0.12, -0.3], [0.14, -0.004, 0.022, -0.035, 0.16, 0.12, -0.52], [0.3, -0.02, 0.066, -0.03, 0.26, 0.14, -0.46], [0.54, -0.034, 0.094, -0.03, 0.34, 0.17, -0.52], [0.62, -0.033, 0.082, -0.03, 0.31, 0.17, -0.52], [0.68, -0.028, 0.1, -0.03, 0.37, 0.15, -0.44], [0.78, -0.007, 0.022, -0.03, 0.13, 0.08, -0.2], [0.9, 0.001, -0.004, 0.003, -0.02, -0.002, 0.03], [0.98, 0, 0, 0, 0, 0, 0]],
      mag: [[0.12, 0, 0, 0, 0], [0.3, 0, -0.42, -0.12, 0.3, 'in'], [0.305, -0.2, -0.3, -0.12, 0.25], [0.335, -0.2, -0.3, -0.12, 0.25], [0.52, -0.004, -0.112, -0.033, 0.07], [0.575, 0, -0.06, -0.0175, 0], [0.61, 0, -0.056, -0.0163, 0], [0.65, 0, 0, 0, 0, 'in']],
      left: [[0, 0.05, 'leftOff'], [0.05, 0.21, 'pouch'], [0.26, 0.33, 'grab'], [0.555, 0.61, 'mag'], [0.71, 0.775, 'magOff'], [0.775, 0.92, 'left']], bolt: [], events: [[0.12, 'magout', [0, 0.5, 0, -0.5]], [0.65, 'magin', [0, 1.4, 0, 2]]],
    },
    empty: {
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.075, -0.006, 0.03, -0.04, 0.22, 0.12, -0.3], [0.12, -0.004, 0.022, -0.035, 0.16, 0.12, -0.52], [0.25, -0.02, 0.066, -0.03, 0.26, 0.14, -0.46], [0.435, -0.034, 0.094, -0.03, 0.34, 0.17, -0.52], [0.5, -0.033, 0.082, -0.03, 0.31, 0.17, -0.52], [0.55, -0.026, 0.09, -0.03, 0.34, 0.16, -0.38], [0.68, 0, 0.006, 0.028, 0.06, 0.2, 0.28], [0.765, 0.002, 0.004, 0.046, 0.1, 0.22, 0.34], [0.81, 0, 0.004, 0.018, 0, 0.14, 0.2], [0.92, 0, -0.004, 0.003, -0.02, 0, -0.02], [0.985, 0, 0, 0, 0, 0, 0]],
      mag: [[0.1, 0, 0, 0, 0], [0.25, 0, -0.42, -0.12, 0.3, 'in'], [0.255, -0.2, -0.3, -0.12, 0.25], [0.28, -0.2, -0.3, -0.12, 0.25], [0.425, -0.004, -0.112, -0.033, 0.07], [0.465, 0, -0.06, -0.0175, 0], [0.492, 0, -0.056, -0.0163, 0], [0.525, 0, 0, 0, 0, 'in']],
      left: [[0, 0.045, 'leftOff'], [0.045, 0.18, 'pouch'], [0.215, 0.275, 'grab'], [0.45, 0.492, 'mag'], [0.535, 0.61, 'slideUp'], [0.61, 0.692, 'slide'], [0.758, 0.782, 'let'], [0.79, 0.84, 'leftOut'], [0.84, 0.885, 'leftOff'], [0.885, 0.96, 'left']], bolt: [[0.7, 0.86], [0.755, 1], [0.775, 1], [0.795, 0]], events: [[0.1, 'magout', [0, 0.5, 0, -0.5]], [0.525, 'magin', [0, 1.4, 0, 2]], [0.775, 'bolt', [0, 0.3, 1.2, -1]]],
    },
  },
}
T.smg = { tac: { ...T.ar.tac, left: [[0.01, 0.055, 'leftOff'], [0.055, 0.17, 'mag'], [0.725, 0.85, 'leftOff'], [0.85, 0.925, 'left']] }, empty: { ...T.ar.empty, left: [[0.01, 0.05, 'leftOff'], [0.05, 0.19, 'pouch'], [0.25, 0.305, 'mag'], [0.55, 0.592, 'magOff'], [0.592, 0.652, 'catchIn'], [0.652, 0.688, 'catch'], [0.748, 0.772, 'let'], [0.78, 0.862, 'leftOut'], [0.862, 0.912, 'leftOff'], [0.912, 0.975, 'left']], bolt: [[0.69, 0.92], [0.735, 1], [0.76, 1], [0.785, 0]], events: [[0.13, 'magout', [0, 0.5, 0, -0.4]], [0.535, 'magin', [0, 1.2, 0, 1.4]], [0.765, 'bolt', [0.4, 0.2, 1, -0.6]]] } }
// The Lodestar's magazine rocks in: its front edge hooks behind the well, then the back swings up until it clicks. rock: turned this far about that edge.
{
  const rock = (p, y = 0, f = 0.139) => [0, y - (y * Math.cos(p) + f * Math.sin(p)), f - (f * Math.cos(p) - y * Math.sin(p)), p]
  const seat = (a, b, c) => [[a, -0.002, -0.085, 0.004, 0.34], [b, ...rock(0.27)], [c, 0, 0, 0, 0, 'in']]
  T.dmr = {
    tac: { ...T.sniper.tac, left: T.ar.tac.left, mag: [[0.2, 0, 0, 0, 0], [0.24, ...rock(0.24)], [0.275, -0.006, -0.10, 0.0, 0.2], [0.385, -0.2, -0.3, -0.12, -0.15, 'in'], [0.42, -0.22, -0.31, -0.13, 0.22], ...seat(0.56, 0.625, 0.68)] },
    empty: { ...T.smg.empty, mag: [[0.12, 0, 0, 0, 0], [0.15, ...rock(0.28)], [0.28, 0.02, -0.5, 0.0, -0.4, 'in'], [0.285, -0.24, -0.32, -0.13, 0.25], [0.31, -0.24, -0.32, -0.13, 0.25], ...seat(0.44, 0.495, 0.535)] },
  }
}
// The Bellringer is loaded with the left hand alone: cover up, the old belt out, the tin off, a new one on, its belt over the side and in, cover down.
// Written in seconds. cover: 0..1 open. lay: the belt, 1 = in the gun, 0 = hanging out of the tin. swap: from here on it is the new tin. An empty gun ends with a pull on the handle.
{
  const seconds = (total, k, keys) => keys.map(([t, ...v]) => [t * k / total, ...v]), spans = (total, k, keys) => keys.map(([a, b, n]) => [a * k / total, b * k / total, n])
  const build = (total, k, end) => ({
    gun: seconds(total, k, [[0, 0, 0, 0, 0, 0, 0], [0.42, -0.030, 0.030, -0.006, -0.05, 0.08, 0.10], [0.62, -0.032, 0.022, -0.006, -0.08, 0.09, 0.08], [0.95, -0.030, 0.046, -0.010, -0.02, 0.10, 0.12], [1.4, -0.030, 0.060, -0.012, 0.03, 0.12, 0.02], [1.85, -0.022, 0.095, -0.012, 0.15, 0.14, -0.34], [2.05, -0.022, 0.082, -0.012, 0.12, 0.14, -0.37], [2.7, -0.024, 0.105, -0.012, 0.17, 0.15, -0.34], [3.02, -0.024, 0.092, -0.014, 0.15, 0.15, -0.36], [3.16, -0.022, 0.108, -0.010, 0.18, 0.14, -0.33], [3.6, -0.030, 0.070, -0.012, 0.04, 0.12, 0.00], [4.0, -0.032, 0.050, -0.010, -0.03, 0.10, 0.12], [4.42, -0.032, 0.050, -0.010, -0.02, 0.10, 0.13], [4.55, -0.030, 0.026, -0.008, -0.07, 0.09, 0.09], [4.75, -0.024, 0.034, -0.008, 0.0, 0.07, 0.02]]).concat(end.gun),
    mag: seconds(total, k, [[1.78, 0, 0, 0, 0], [1.86, 0, -0.012, 0, 0.03], [2.22, -0.17, -0.34, -0.10, -0.12, 'in'], [2.3, -0.20, -0.36, -0.12, 0.16], [2.78, -0.012, -0.085, 0.010, 0.10], [2.98, 0, -0.022, 0.002, 0.02], [3.08, 0, 0, 0, 0, 'in']]),
    left: spans(total, k, [[0.03, 0.2, 'leftOff'], [0.14, 0.42, 'coverOff'], [0.36, 0.56, 'cover'], [0.94, 1.1, 'coverOff'], [1.04, 1.22, 'belt'], [1.44, 1.58, 'magOff'], [1.54, 1.76, 'mag'], [3.16, 3.3, 'magOff'], [3.28, 3.52, 'belt'], [4.04, 4.18, 'beltOff'], [4.16, 4.36, 'cover']].concat(end.left)),
    cover: seconds(total, k, [[0.6, 0], [0.92, 1], [4.38, 1], [4.56, 0, 'in']]), lay: seconds(total, k, [[1.22, 1], [1.5, 0], [3.5, 0], [4.04, 1]]), swap: 2.26 * k / total,
    bolt: seconds(total, k, end.bolt), handle: seconds(total, k, end.handle), load: 'close',
    events: seconds(total, k, [[0.62, 'open', [0, 0.3, -0.2, 0.4]], [1.24, 'beltout', [0, 0.1, 0, 0]], [1.82, 'magout', [0, 0.4, 0, -0.5]], [3.08, 'magin', [0, 1.2, 0, 1.1]], [3.98, 'belt', [0, -0.3, 0, -0.3]], [4.56, 'close', [0, -1.3, 0, -1.4]]].concat(end.events)),
  })
  T.lmg = {
    tac: build(5.4, 1, { gun: [[5.1, 0.002, -0.006, 0.003, -0.012, -0.004, 0.03], [5.38, 0, 0, 0, 0, 0, 0]], left: [[4.62, 4.8, 'coverOff'], [4.76, 5.02, 'leftOut'], [4.98, 5.3, 'left']], bolt: [], handle: [], events: [] }),
    empty: build(6.3, 1, {
      gun: [[5.15, -0.020, 0.034, -0.008, 0.02, 0.06, -0.06], [5.36, -0.022, 0.030, -0.022, 0.05, 0.05, -0.04], [5.5, -0.014, 0.024, 0.004, 0.0, 0.03, -0.02], [6.0, 0.002, -0.006, 0.003, -0.012, -0.004, 0.03], [6.26, 0, 0, 0, 0, 0, 0]],
      left: [[4.62, 4.78, 'coverOff'], [4.74, 4.98, 'catchIn'], [4.94, 5.12, 'catch'], [5.42, 5.54, 'let'], [5.52, 5.8, 'leftOut'], [5.76, 6.14, 'left']],
      bolt: [[5.14, 0.86], [5.36, 1], [5.42, 1], [5.47, 0]], handle: [[5.14, 0], [5.36, 1], [5.42, 1], [5.47, 0, 'in']], events: [[5.36, 'bolt', [0, 0.3, 1.0, -0.6]]],
    }),
  }
}
// The Krampus: cylinder out to the left, muzzle up and a push on the rod, muzzle down and six new ones at once, cylinder shut. In seconds of 2.9.
// drum: 0..1 swung out. push: 0..1 of the ejector rod. dump: the cases fall. loader: [t, x, y, f, pitch, turn] from its place behind the cylinder. fill: from here on the rounds are in the gun.
{
  const N = 2.9, s = (k) => k.map(([t, ...v]) => [t / N, ...v]), h = (k) => k.map(([a, b, n]) => [a / N, b / N, n])
  T.revolver = { tac: {
    gun: s([[0, 0, 0, 0, 0, 0, 0], [0.22, -0.030, 0.036, -0.030, 0.12, 0.06, -0.26], [0.36, -0.040, 0.050, -0.030, 0.10, 0.08, -0.30], [0.50, -0.050, 0.050, -0.030, 0.20, 0.06, -0.08], [0.70, -0.052, -0.012, -0.020, 0.74, 0.05, -0.02], [0.77, -0.052, -0.030, -0.024, 0.80, 0.05, -0.01], [0.90, -0.052, -0.012, -0.020, 0.72, 0.05, -0.04], [1.20, -0.060, 0.062, 0.014, 0.02, 0.05, -0.08], [1.62, -0.062, 0.086, 0.022, -0.10, 0.05, -0.10], [1.97, -0.062, 0.082, 0.036, -0.11, 0.05, -0.10], [2.02, -0.062, 0.072, 0.046, -0.14, 0.06, -0.08], [2.20, -0.060, 0.078, 0.026, -0.05, 0.06, -0.12], [2.38, -0.050, 0.066, 0.004, 0.05, 0.08, -0.22], [2.47, -0.036, 0.066, -0.026, 0.06, 0.04, 0.04], [2.68, 0.000, -0.002, 0.002, -0.02, 0, 0.03], [2.88, 0, 0, 0, 0, 0, 0]]),
    drum: s([[0.36, 0], [0.50, 1], [2.34, 1], [2.46, 0, 'in']]), push: s([[0.70, 0], [0.77, 1, 'in'], [0.83, 1], [0.93, 0]]), dump: 0.765 / N, fill: 2.075 / N,
    loader: s([[1.16, -0.16, -0.30, -0.14, 0.5, 0], [1.24, -0.16, -0.30, -0.14, 0.5, 0], [1.66, -0.004, 0.003, -0.062, 0.08, 0.12], [1.78, 0, 0, -0.046, 0, 0], [1.99, 0, 0, 0, 0, 0, 'in'], [2.01, 0, 0, 0, 0, 0], [2.07, 0, 0, 0, 0, 0.42], [2.15, 0, -0.002, -0.014, 0, 0.42], [2.46, -0.05, -0.55, -0.07, -1.6, 1.2, 'in']]),
    left: h([[0.02, 0.12, 'leftOff'], [0.12, 0.32, 'drum'], [0.50, 0.62, 'drumOff'], [0.60, 0.70, 'rod'], [0.70, 0.77, 'rodIn'], [0.85, 0.93, 'rodOff'], [0.92, 1.18, 'pouch'], [1.16, 1.24, 'loader'], [2.08, 2.18, 'loaderOff'], [2.17, 2.33, 'drum'], [2.49, 2.60, 'leftOff'], [2.60, 2.80, 'left']]), right: h([[0.10, 0.30, 'cocked'], [2.50, 2.72, 'right']]), // the thumb keeps out of the way of the cylinder
    bolt: [], load: 'twist', events: s([[0.37, 'open', [-0.5, -0.1, 0, 0.3]], [0.765, 'eject', [0, 0.6, 0.5, 0.8]], [1.99, 'load', [0, 0, 1.0, -0.6]], [2.05, 'twist', [0.1, 0, -0.1, 0]], [2.455, 'close', [0.9, 0.3, 0, 0.3]]]),
  } }; T.revolver.empty = T.revolver.tac
}
// The Flurry: a full basket on for the empty one, then the pump until the needle stands high again. In seconds of 2.9, or 2.6 with balls still in it.
// stroke: 0..1 of the pump. air: the share of full pressure. swap: from here on it is the new basket.
{
  const build = (N, k, strokes) => {
    const s = (l) => l.map(([t, ...v]) => [t * k / N, ...v]), h = (l) => l.map(([a, b, n]) => [a * k / N, b * k / N, n]), P = 1.62, D = 0.30, end = P + strokes * D, st = [[P, 0]], air = [[0, 1], [0.9, 0.45], [P, 0.45]], up = []
    for (let i = 0; i < strokes; i++) { const a = P + i * D; st.push([a + 0.12, 1], [a + 0.15, 1], [a + 0.27, 0, 'in']); air.push([a + 0.15, 0.45 + 0.55 * i / strokes], [a + 0.27, 0.45 + 0.55 * (i + 1) / strokes]); up.push([a + 0.12, -0.010, 0.010, -0.020, 0.045, 0.06, -0.11], [a + 0.27, -0.006, 0.008, 0.012, 0.010, 0.05, -0.10]) }
    return {
      gun: s([[0, 0, 0, 0, 0, 0, 0], [0.26, -0.014, 0.030, -0.012, 0.05, 0.08, 0.10], [0.42, -0.018, 0.040, -0.012, 0.04, 0.10, 0.16], [0.52, -0.030, 0.030, -0.010, 0.05, 0.11, 0.22], [0.80, -0.020, 0.044, -0.010, 0.03, 0.12, 0.12], [1.12, -0.026, 0.056, -0.012, 0.05, 0.13, 0.18], [1.26, -0.010, 0.050, -0.012, 0.05, 0.10, 0.06], [1.36, -0.016, 0.044, -0.012, 0.04, 0.09, 0.08], [P, -0.006, 0.014, 0.004, 0.02, 0.06, -0.08], ...up, [end + 0.16, 0.002, -0.006, 0.003, -0.014, -0.004, 0.02], [end + 0.34, 0, 0, 0, 0, 0, 0]]),
      mag: s([[0.42, 0, 0, 0, 0], [0.50, -0.030, 0.012, 0, 0], [0.78, -0.26, -0.34, -0.08, -0.25, 'in'], [0.80, -0.30, -0.36, -0.10, 0.15], [1.08, -0.075, 0.030, -0.006, 0.05], [1.18, -0.034, 0.016, 0, 0.01], [1.27, 0, 0, 0, 0, 'in']]),
      left: h([[0.02, 0.14, 'leftOff'], [0.10, 0.26, 'leftOut'], [0.22, 0.40, 'mag'], [1.33, 1.43, 'magOff'], [1.40, 1.52, 'leftOff'], [1.48, P - 0.01, 'left']]), bolt: [], stroke: s(st), air: s(air), swap: 0.79 * k / N,
      events: s([[0.44, 'magout', [-0.4, 0.2, 0, -0.3]], [1.27, 'magin', [1.0, -0.2, 0, 0.3]], [P + 0.02, 'bolt', [0, 0.1, -0.2, 0.2]]]),
    }
  }
  T.snowball = { tac: build(2.6, 1, 2), empty: build(2.9, 1, 3) }
}
// Midnight: broken open with the muzzle down, a rocket pushed in from behind, shut again. In seconds of 2.7.
// open: 0..1 of the tube. mag: the rocket, in the tube's own space, so it follows the tube. wind: how far the clock is from twelve. cock: 0..1 of the arm with the match.
{
  const N = 2.7, s = (l) => l.map(([t, ...v]) => [t / N, ...v]), h = (l) => l.map(([a, b, n]) => [a / N, b / N, n])
  T.firework = { tac: {
    gun: s([[0, 0, 0, 0, 0, 0, 0], [0.20, -0.012, 0.020, -0.010, 0.06, 0.04, -0.06], [0.30, -0.016, 0.026, -0.010, 0.10, 0.05, -0.08], [0.52, -0.030, -0.004, 0.060, 0.44, 0.08, -0.08], [0.60, -0.030, -0.014, 0.076, 0.41, 0.08, -0.08], [1.02, -0.026, -0.010, 0.120, 0.44, 0.10, -0.10], [1.34, -0.026, -0.014, 0.124, 0.43, 0.10, -0.10], [1.56, -0.026, -0.012, 0.120, 0.44, 0.10, -0.10], [1.66, -0.026, -0.020, 0.142, 0.40, 0.10, -0.10], [1.76, -0.026, -0.010, 0.120, 0.43, 0.10, -0.10], [1.98, -0.024, 0.000, 0.056, 0.36, 0.08, -0.08], [2.14, -0.014, 0.026, 0.000, 0.08, 0.04, -0.03], [2.20, -0.010, 0.010, 0.004, 0.02, 0.03, -0.02], [2.44, 0.001, -0.005, 0.003, -0.014, -0.002, 0.02], [2.66, 0, 0, 0, 0, 0, 0]]),
    open: s([[0.30, 0], [0.50, 1, 'in'], [0.56, 0.95], [0.64, 1], [1.96, 1], [2.13, 0, 'in']]),
    mag: s([[0.84, -0.20, -0.36, -0.10, 0.30], [0.90, -0.20, -0.34, -0.10, 0.30], [1.14, -0.050, -0.040, -0.212, 0.16], [1.25, -0.006, -0.004, -0.196, 0.02], [1.30, 0, 0, -0.182, 0], [1.42, 0, 0, -0.092, 0], [1.56, 0, 0, -0.086, 0], [1.66, 0, 0, 0, 0, 'in']]),
left: h([[0.62, 0.72, 'leftOff'], [0.68, 0.88, 'leftOut'], [0.80, 0.90, 'mag'], [1.42, 1.50, 'magOff'], [1.47, 1.57, 'push'], [1.68, 1.76, 'pushOff'], [1.73, 1.88, 'leftOut'], [1.84, 1.98, 'left']]), bolt: [],
    wind: s([[0.5, 1], [2.0, 0.10], [2.13, 0]]), cock: s([[0.32, 0], [0.50, 1]]), swap: 0.85 / N,
    events: s([[0.32, 'magout', [0, 0.3, 0.2, 0.5]], [1.66, 'magin', [0, 0, 1.0, -0.4]], [2.13, 'bolt', [0, 0.9, 0, 1.0]]]),
  } }; T.firework.empty = T.firework.tac
}
export const RELOADS = T

/** Shell-by-shell loading: getting ready, one cycle per shell, and getting back. Seconds. */
export const SHELLS = {
  ready: 0.36, done: 0.3, pump: 0.5, insertAt: 0.74,
  gun: [-0.014, 0.048, -0.012, 0.16, 0.12, -0.62],
}
/** Pump and bolt strokes after a shot, as parts of the time between shots. */
export const CYCLE = {
  shotgun: { open: 0.3, back: 0.47, hold: 0.52, close: 0.7 },
  sniper: { open: 0.34, back: 0.53, hold: 0.58, close: 0.78, reach: [0.12, 0.3], leave: [0.82, 0.96] },
}
