import { cloth, gear } from './foley.js'

// Climbing: gloves and boots on steel rungs, hands slapping onto an edge, the pull with cloth and straps, and the zipline.
const TAU = Math.PI * 2
/** A steel rung, held at both ends: a short clear note with a duller one under it. m: pitch, t: how long it rings. */
const bar = (R, m, t) => [[214, 0.35, 0.03], [563, 0.6, 0.075], [1104, 0.42, 0.055], [1822, 0.3, 0.036], [2960, 0.2, 0.022], [4410, 0.1, 0.012]].map(([f, g, u]) => [f * m * R(0.97, 1.03), g * R(0.6, 1.1), u * t * R(0.8, 1.25)])

/** A glove closing round a rung: a soft slap, the note cut short by the hand, leather creaking. */
export function rung(d, k) {
  const { R } = d, x = d.buf(0.3)
  k.burst(x, 0.001, { f: [['bp', R(700, 1000), 0.6]], a: 0.0012, tau: 0.011, g: 0.8 }); d.drop(x, 0.001, 190, 120, 0.012, 0.4, 0.001, 0.016)
  d.modes(x, 0.002, bar(R, R(0.94, 1.06), 0.55), 0.42); k.burst(x, 0.012, { f: [['bp', R(2300, 3200), 0.8]], a: 0.003, tau: 0.012, g: 0.22 })
  k.swish(x, 0.03, [[0, 0], [0.03, 1], [0.08, 0.3], [0.13, 0]], { f: [['bp', R(1500, 2100), 1.4]], pink: true, g: 0.16 })
  return d.fade(x, 0.0004, 0.08)
}
/** A boot set down on a rung: heavier, and the rung rings on. */
export function boot(d, k) {
  const { R } = d, x = d.buf(0.42)
  d.drop(x, 0.001, 165, 88, 0.013, 0.6, 0.0008, 0.022); k.burst(x, 0.001, { f: [['bp', R(480, 720), 0.6]], a: 0.0006, tau: 0.01, g: 0.75 }); d.modes(x, 0.0015, bar(R, R(0.86, 0.96), 1), 0.6)
  k.clack(x, 0.001, R(2400, 3100), 0.24, { tau: 0.005 }); k.burst(x, R(0.03, 0.05), { f: [['bp', 1700, 0.8]], a: 0.002, tau: 0.012, g: 0.2 })
  return d.fade(x, 0.0004, 0.12)
}
/** Both hands on an edge. metal: the side of a container booms under them. */
export function grab(d, k, metal) {
  const { R } = d, x = d.buf(metal ? 0.6 : 0.34)
  for (const [t, g] of [[0.001, 1], [R(0.016, 0.034), 0.75]]) { k.burst(x, t, { f: [['bp', R(560, 900), 0.55]], a: 0.0008, tau: 0.013, g: 0.85 * g }); k.burst(x, t, { f: [['bp', R(2200, 3000), 0.7]], a: 0.0006, tau: 0.005, g: 0.35 * g }); d.drop(x, t, 175, 96, 0.012, 0.5 * g, 0.001, 0.02) }
  if (metal) d.modes(x, 0.002, [[74, 0.7, 0.13], [118, 0.6, 0.11], [187, 0.45, 0.08], [291, 0.3, 0.05], [447, 0.2, 0.035], [798, 0.1, 0.02]].map(([f, g, t]) => [f * R(0.95, 1.06), g, t]), 0.55); else k.grains(x, 0.03, 0.12, 9, { f: [1800, 5200], g: 0.16 })
  return d.fade(x, 0.0004, 0.12)
}
/** The pull: the jacket drags over the edge, straps tighten, a breath is pressed out. */
export function haul(d, k) {
  const { R } = d, x = d.buf(0.8)
  k.swish(x, 0, [[0, 0], [0.12, 0.7], [0.3, 0.45], [0.5, 1], [0.66, 0.4], [0.79, 0]], { pink: true, g: 0.7, sweep: ['bp', (t) => 800 + 700 * Math.sin(Math.PI * Math.min(1, t / 0.7)), 0.55] })
  for (let i = 0; i < 9; i++) { const t = 0.06 + i * R(0.055, 0.075); d.modes(x, t, [[R(320, 420), 0.3, 0.012], [R(720, 900), 0.2, 0.008]], 0.13 * Math.sin((i + 1) / 10 * Math.PI)) } // leather creaking under the load
  d.mix(x, gear(d, k), 0.4, 0.5); d.mix(x, cloth(d, k, 0.3, 1300), 0.44, 0.35)
  const s = R(0.95, 1.05); k.voice(x, 0.1, 0.42, { f0: (u) => (118 - 20 * u) * s, form: (u, b) => [430, 1010, 2350, 3200][b] * s, env: [[0, 0], [0.12, 0.7], [0.5, 1], [0.8, 0.5], [1, 0]], breath: 1.3, g: 0.2, rough: 0.05 })
  return d.fade(x, 0.003, 0.12)
}
/** Two wheels running on twisted wire. Recorded at full speed; the game plays it slower or faster. Its end runs into its beginning. */
export function whine(d, k, seconds = 3) {
  const { sr } = d, over = 0.3, n = seconds + over, x = d.noise(n), low = d.pink(n), wob = d.eq(d.noise(n), 'lp', 9); d.eq(x, 'bp', 2900, 0.7); d.eq(low, 'bp', 330, 0.7); d.norm(x, 1); d.norm(low, 1); d.norm(wob, 1); let a = 0, b = 0, c = 0
  for (let i = 0; i < x.length; i++) {
    const w = 1 + 0.006 * wob[i]; a += 938 * w / sr; b += 1407 * w / sr; c += 41 / sr // strands under the wheels sing, each turn of a wheel throbs
    const throb = 0.72 + 0.28 * Math.sin(TAU * c), sing = Math.sin(TAU * a) * 0.42 + Math.sin(TAU * a * 2.003) * 0.2 + Math.sin(TAU * a * 3.01) * 0.1 + Math.sin(TAU * b) * 0.16
    x[i] = Math.tanh((sing * (0.8 + 0.35 * wob[i]) + x[i] * 0.42) * throb * 1.3 + low[i] * 0.5)
  }
  return d.loop(d.eq(x, 'hp', 110), over)
}
/** Hands on the handle, the wheels jump, and the long cable answers. off: letting go, lighter, with the empty handle rattling. */
export function clank(d, k, off) {
  const { R } = d, x = d.buf(off ? 0.75 : 0.9)
  k.clack(x, 0.001, R(1500, 1800), 0.85, { tau: 0.012 }); k.clack(x, R(0.03, 0.045), R(2300, 2700), 0.5, { tau: 0.01 }); if (off) for (let i = 0; i < 4; i++) k.clack(x, 0.08 + i * R(0.05, 0.08), R(1700, 2600), 0.35 * 0.65 ** i, { tau: 0.008 }); else { k.burst(x, 0.002, { f: [['bp', 640, 0.6]], a: 0.001, tau: 0.014, g: 0.7 }); d.drop(x, 0.002, 180, 90, 0.015, 0.5, 0.001, 0.025) }
  d.modes(x, 0.004, [[61, 0.5, 0.2], [97, 0.6, 0.24], [146, 0.5, 0.2], [233, 0.36, 0.16], [371, 0.26, 0.11], [604, 0.16, 0.08], [1180, 0.08, 0.05]].map(([f, g, t]) => [f * R(0.98, 1.02), g, t]), off ? 0.35 : 0.6)
  return d.fade(x, 0.0004, 0.25)
}

/** Puts the sounds to what happens. Called once by events.js, which lends its tools. */
export function wireClimbing(ctx, on, { desk, body, shift, at, ear, floor }) {
  const rides = new Map(), p = new ctx.THREE.Vector3() // whoever is on a zipline: the voice that whines for them
  const metal = (s) => s === 'metal'
  on('climb', ({ actor, phase, kind }) => { if (phase !== 'start') return; if (kind === 'mantle') body(actor, 'climb.haul', 0.9, 3); else body(actor, 'gear', 0.7, 2) })
  on('climb:touch', ({ actor, limb, surface, kind }) => {
    if (kind === 'zip') return void body(actor, 'zip.on', 0.8, 5)
    if (kind === 'ladder') return void body(actor, limb === 'hand' ? 'climb.rung' : 'climb.boot', limb === 'hand' ? 0.6 : 0.5, 3)
    if (limb === 'hand') { if (actor.isPlayer || actor.climb?.held.hL !== actor.climb?.held.hR) body(actor, metal(surface) ? 'climb.grab.metal' : 'climb.grab', 0.6, 4) } else body(actor, `step.${floor(surface)}`, 0.24, 2)
  })
  on('zipline', ({ actor, phase }) => {
    if (phase === 'end') { body(actor, 'zip.off', 0.6, 4); const v = rides.get(actor); rides.delete(actor); if (v) desk().choke(v.key, 0.12); return }
    const M = desk(), o = shift(M.order('zip.run', actor.isPlayer ? 'flat' : 'near', 6), 0.01, 0); o.key = 5000 + actor.id; o.gain = 1; o.fade = 0.05; o.send = 0.2; if (!actor.isPlayer) { at(o, actor.eye(p)); o.ref = 5; o.roll = 1 }
    const v = M.play(); if (v) { v.src.loop = true; rides.set(actor, v) }
  })
  return {
    /** Pitch, level and place follow the ride. */
    update(slow) {
      if (!rides.size) return
      const now = desk().ac.currentTime
      for (const [a, v] of rides) {
        const c = a.climb; if (!c || c.kind !== 'zip' || v.key !== 5000 + a.id) { rides.delete(a); if (v.key === 5000 + a.id) desk().choke(v.key, 0.12); continue }
        const u = Math.min(1.1, c.v / 11); v.until = now + 1; v.src.playbackRate.setTargetAtTime((0.42 + 0.62 * u) * slow, now, 0.05); v.gain.gain.cancelScheduledValues(now); v.gain.gain.setTargetAtTime(v.level * u ** 0.8 * (a.isPlayer ? 0.75 : 1), now, 0.05)
        if (v.pan) { a.eye(p); v.pan.positionX.setTargetAtTime(p.x, now, 0.03); v.pan.positionY.setTargetAtTime(p.y, now, 0.03); v.pan.positionZ.setTargetAtTime(p.z, now, 0.03) }
      }
    },
  }
}
