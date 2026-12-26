import { part, cloth } from './foley.js'
import { createChimes } from './chimes.js'
import { snowHit, snowDrop } from './snow.js'
import { explosion } from './blasts.js'

// The revolver being handled, the snowball launcher and the firework launcher: what they say, what they throw and what comes of it.
const trim = (d, x, b = 0.03) => { let e = x.length; while (e > 480 && Math.abs(x[e - 1]) < 2e-3) e--; return d.fade(x.slice(0, e), 0.0003, b) }
/** The one small bell on a cord. */
const bell = (d, x, t, g) => { const { R } = d, f = R(3300, 3650); d.modes(x, t, [[f, 0.5, 0.1], [f * 1.5, 0.3, 0.06], [f * 2.31, 0.16, 0.03]], g); d.modes(x, t + R(0.03, 0.05), [[f * 1.01, 0.4, 0.08], [f * 1.52, 0.2, 0.04]], g * 0.5) }
/** Brass against brass or steel. */
const brass = (d, x, t, g, f = 1) => { const { R } = d; d.modes(x, t, [[R(3300, 3900) * f, 0.5, 0.03], [R(5400, 6300) * f, 0.36, 0.022], [R(8200, 9300) * f, 0.2, 0.012], [R(1500, 1800) * f, 0.2, 0.012]], g) }

// ---- Krampus: heavy, oiled, exact ----
export function revolverPart(d, k, what) {
  const { R } = d, x = d.buf(0.7), slam = (t, g) => { d.drop(x, t, 210, 96, 0.01, 0.6 * g, 0.0008, 0.024); k.burst(x, t, { f: [['bp', 620, 0.6]], tau: 0.012, g: 0.6 * g }); k.clack(x, t, 1500, g, { tau: 0.011, body: 0.7 }) }
  const tick = (t, f, g) => k.clack(x, t, f, g, { tau: 0.0045, body: 0.25 })
  if (what === 'cock') { tick(0.002, 2500, 0.5); tick(0.062, 2900, 0.42); tick(0.11, 2300, 0.55); k.clack(x, 0.166, 1700, 1, { tau: 0.009, body: 0.55 }); tick(0.176, 3600, 0.5); k.swish(x, 0.02, [[0, 0], [0.05, 0.6], [0.14, 1], [0.15, 0]], { g: 0.1, sweep: ['bp', (t) => 1700 + t * 9000, 1.6] }) }
  if (what === 'open') { tick(0.002, 2700, 0.7); k.swish(x, 0.02, [[0, 0], [0.03, 0.8], [0.09, 0.4], [0.1, 0]], { g: 0.2, sweep: ['bp', (t) => 1500 + t * 14000, 1.4] }); slam(0.115, 0.75); for (let i = 0; i < 4; i++) tick(0.15 + i * (0.032 + i * 0.008), 3300 + R(-150, 150), 0.24 - i * 0.045); bell(d, x, 0.12, 0.12) }
  if (what === 'eject') { k.swish(x, 0, [[0, 0], [0.02, 1], [0.05, 0]], { g: 0.25, sweep: ['bp', (t) => 2200 + t * 30000, 1.2] }); k.clack(x, 0.045, 1900, 0.9, { tau: 0.008, body: 0.5 }); for (let i = 0; i < 9; i++) brass(d, x, 0.05 + R(0, 0.11) * (i / 9 + 0.3), R(0.16, 0.42), R(0.82, 1.1)); k.clack(x, 0.21, 2500, 0.32) }
  if (what === 'load') { for (let i = 0; i < 6; i++) brass(d, x, 0.004 + i * R(0.006, 0.011), R(0.14, 0.3), 0.8); k.swish(x, 0.01, [[0, 0], [0.03, 0.8], [0.07, 0]], { g: 0.28, sweep: ['bp', (t) => 2600 - t * 15000, 1.2] }); d.drop(x, 0.078, 240, 120, 0.009, 0.5, 0.0008, 0.018); k.clack(x, 0.078, 1250, 0.85, { tau: 0.008, body: 0.8 }) }
  if (what === 'twist') { for (let i = 0; i < 4; i++) tick(0.002 + i * 0.017, 3000 + i * 160, 0.45); k.clack(x, 0.074, 2100, 0.6, { tau: 0.006 }); d.mix(x, cloth(d, k, 0.24, 950), 0.07, 0.2) }
  if (what === 'close') { k.swish(x, 0, [[0, 0], [0.03, 0.9], [0.05, 0]], { g: 0.2, sweep: ['bp', (t) => 2600 - t * 22000, 1.3] }); slam(0.048, 1.15); k.clack(x, 0.062, 2900, 0.5); tick(0.1, 3400, 0.22); bell(d, x, 0.055, 0.2) }
  if (what === 'dry') { k.clack(x, 0.001, 1700, 1, { tau: 0.007, body: 0.5 }); k.clack(x, 0.006, 3400, 0.6, { tau: 0.004 }) }
  if (what === 'equip') { d.mix(x, part(d, k, 'pistol', 'equip'), 0, 0.8); k.clack(x, 0.13, 1500, 0.5, { tau: 0.009, body: 0.7 }); tick(0.22, 2500, 0.45); bell(d, x, 0.15, 0.26); bell(d, x, 0.29, 0.1) }
  return trim(d, x)
}

// ---- Flurry: compressed air, a tin tube, wet snow ----
export function snowShot(d, k) {
  const { R } = d, x = d.buf(0.5), j = R(0.94, 1.07)
  k.clack(x, 0.0006, 1900 * j, 0.4, { tau: 0.004 })                                                    // the valve
  d.drop(x, 0.002, 330 * j, 84 * j, 0.021, 1, 0.003, 0.05, 0.004); d.drop(x, 0.002, 660 * j, 170 * j, 0.018, 0.34, 0.002, 0.03) // the tube says "thoomp"
  k.burst(x, 0.001, { f: [['bp', 780 * j, 0.6]], a: 0.0016, tau: 0.024, g: 0.75 }); k.burst(x, 0.002, { f: [['bp', 2600, 0.5]], a: 0.001, tau: 0.014, g: 0.42 })
  k.swish(x, 0.004, [[0, 0], [0.012, 1], [0.07, 0.4], [0.3, 0]], { g: 0.42, sweep: ['bp', (t) => 5200 * Math.exp(-t * 7) + 700, 0.7] }) // air after the ball
  d.modes(x, 0.002, [[412 * j, 0.22, 0.05], [1130 * j, 0.12, 0.034], [1890 * j, 0.07, 0.022]], 0.8); k.clack(x, R(0.1, 0.115), 2300, 0.2, { tau: 0.005 }) // the tin rings, the next ball drops in
  d.norm(x, 1); d.drive(x, 1.5); return d.fade(x, 0.0002, 0.12)
}
export const snowShotTail = (d, k) => k.port(d.eq(snowShot(d, k), 'lp', 2600), 0.9, { t60: 0.7, bright: 2300 })
export const snowShotFar = (d, k) => { const x = d.eq(d.eq(snowShot(d, k), 'lp', 900, 0.8), 'hp', 90); d.shape(x, [[0, 0.2], [0.015, 1], [0.4, 0.6]]); return d.fade(x, 0.002, 0.2) }
/** A snowball bursts: a slap, the crunch of packed snow giving way, crumbs coming down. */
export function snowBurst(d, k) {
  const { R } = d, x = d.buf(0.8); d.drop(x, 0.0008, R(210, 250), 74, 0.016, 0.8, 0.0012, 0.034); k.burst(x, 0.0008, { f: [['bp', R(900, 1150), 0.5]], a: 0.0008, tau: 0.017, g: 1 }); k.burst(x, 0.001, { f: [['hp', 3200]], a: 0.0004, tau: 0.009, g: 0.5 })
  d.mix(x, snowHit(d, k), 0, 0.8); d.mix(x, snowDrop(d, k), 0.004, 0.7); k.swish(x, 0.004, [[0, 0], [0.014, 1], [0.09, 0.45], [0.42, 0]], { g: 0.4, sweep: ['bp', (t) => 4200 * Math.exp(-t * 5) + 900, 0.6] })
  k.grains(x, 0.05, 0.6, 46, { f: [1900, 6400], tau: [0.0006, 0.0024], g: 0.2 }); return d.fade(d.drive(x, 1.3), 0.0002, 0.2)
}
/** One in your own face: the same, heard from inside a hood. */
export function snowFace(d, k) { const { R } = d, x = d.buf(0.75), y = snowBurst(d, k); d.eq(y, 'lp', 1500, 0.7); d.mix(x, y, 0, 1); d.drop(x, 0.001, 150, 55, 0.02, 0.9, 0.0015, 0.05); k.grains(x, 0.08, 0.5, 30, { f: [700, 2400], tau: [0.001, 0.004], g: 0.2 }); k.swish(x, 0.02, [[0, 0], [0.05, 1], [0.3, 0.3], [0.7, 0]], { f: [['bp', R(600, 760), 0.6]], g: 0.2 }); return d.fade(x, 0.0004, 0.2) }
export function snowPart(d, k, what) {
  const { R } = d, x = d.buf(0.85), wicker = (t, s, n, g) => { for (let i = 0; i < n; i++) k.clack(x, t + R(0, s), R(900, 1900), g * R(0.4, 1), { tau: 0.0035, body: 0.2, ring: 0.6 }) }
  if (what === 'magout') { k.clack(x, 0.002, 2100, 0.75, { tau: 0.006 }); wicker(0.02, 0.12, 9, 0.35); k.swish(x, 0.02, [[0, 0], [0.04, 1], [0.13, 0]], { f: [['bp', 1500, 0.8]], g: 0.28 }); d.mix(x, cloth(d, k, 0.28, 900), 0.1, 0.25) }
  if (what === 'magin') { wicker(0, 0.07, 7, 0.35); k.clack(x, 0.075, 1100, 0.95, { tau: 0.011, body: 0.8 }); d.drop(x, 0.075, 190, 92, 0.012, 0.6, 0.0008, 0.024); for (const t of [0.1, 0.135, 0.18]) { d.drop(x, t + R(0, 0.012), 230, 120, 0.01, 0.28, 0.001, 0.016); k.burst(x, t, { f: [['bp', 1300, 0.6]], tau: 0.008, g: 0.24 }) } } // the balls settle
  if (what === 'bolt') { k.clack(x, 0.002, 1500, 0.6, { tau: 0.008 }); for (let i = 0; i < 2; i++) { const t = 0.03 + i * 0.17; k.swish(x, t, [[0, 0], [0.05, 0.8], [0.11, 1], [0.125, 0]], { g: 0.4, sweep: ['bp', (u) => 900 + u * 16000, 1.3] }); k.clack(x, t + 0.125, 1300 + i * 250, 0.7, { tau: 0.008, body: 0.7 }) } k.swish(x, 0.34, [[0, 0], [0.01, 1], [0.05, 0.3], [0.2, 0]], { f: [['hp', 4200]], g: 0.24 }) } // two strokes of the pump and a sigh from the valve
  if (what === 'dry') { k.clack(x, 0.001, 1900, 0.8, { tau: 0.005 }); k.swish(x, 0.004, [[0, 0], [0.008, 1], [0.05, 0.4], [0.16, 0]], { f: [['bp', 3300, 0.6]], g: 0.5 }) }
  if (what === 'equip') { d.mix(x, part(d, k, 'shotgun', 'equip'), 0, 0.85); wicker(0.1, 0.16, 7, 0.22); k.clack(x, 0.2, 1200, 0.5, { tau: 0.012, body: 0.8 }) }
  return trim(d, x)
}

// ---- Midnight: black powder in paper ----
/** The rocket leaves: a cough of powder in the tube, then the hiss of the motor going away with its whistle. */
export function rocketShot(d, k) {
  const { R } = d, s = 1.25, x = d.buf(s), y = d.buf(s), f0 = R(1050, 1200)
  d.drop(y, 0.001, 175, 52, 0.02, 1, 0.0016, 0.07, 0.006); k.burst(y, 0.001, { f: [['bp', 360, 0.5]], a: 0.001, tau: 0.045, g: 0.95 }); k.burst(x, 0.0008, { f: [['bp', 1500, 0.45]], a: 0.0006, tau: 0.024, g: 0.85 }); k.burst(x, 0.0008, { f: [['hp', 4000]], a: 0.0004, tau: 0.012, g: 0.45 })
  k.swish(x, 0.012, [[0, 0], [0.04, 1], [0.2, 0.62], [0.55, 0.22], [1.15, 0]], { g: 0.95, sweep: ['bp', (t) => 3600 * Math.exp(-t * 1.6) + 500, 0.5] }) // the motor
  const rough = d.eq(d.noise(s), 'lp', 60); d.norm(rough, 1); for (let i = 0; i < x.length; i++) x[i] *= 1 + 0.45 * rough[i]
  const w = d.tone(1.0, (t) => (f0 + 900 * Math.min(1, t / 0.25) - 520 * t) * (1 + 0.012 * Math.sin(t * 210)), [1, 0.3, 0.12]); d.shape(w, [[0, 0], [0.07, 0.7], [0.3, 0.5], [0.98, 0]]); d.mix(x, w, 0.03, 0.17)
  d.norm(y, 1); d.drive(y, 2); d.norm(x, 1); for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.8 + y[i] * 0.62; k.grains(x, 0.05, 0.8, 34, { f: [2500, 8000], tau: [0.0004, 0.0018], g: 0.22 }); return d.fade(d.drive(x, 1.3), 0.0002, 0.35)
}
export const rocketShotTail = (d, k) => k.port(d.eq(rocketShot(d, k), 'lp', 3000), 2.2, { t60: 1.5, bright: 2600 })
export const rocketShotFar = (d, k) => { const x = d.eq(d.eq(rocketShot(d, k), 'lp', 1300, 0.8), 'hp', 70); return d.fade(x, 0.002, 0.4) }
/** The motor as it flies: heard only by the others. */
export function rocketFly(d, k) {
  const { R } = d, s = 2.2, x = d.buf(s), rough = d.eq(d.noise(s), 'lp', 45); d.norm(rough, 1); k.swish(x, 0, [[0, 0], [0.05, 1], [1.7, 0.85], [2.15, 0]], { g: 0.9, sweep: ['bp', (t) => 2500 + 400 * Math.sin(t * 9), 0.45] }); for (let i = 0; i < x.length; i++) x[i] *= 1 + 0.5 * rough[i]
  const f = R(1650, 1800), w = d.tone(s, (t) => f * (1 + 0.02 * Math.sin(t * 190) + 0.06 * t), [1, 0.25]); d.mix(x, d.shape(w, [[0, 0], [0.1, 1], [1.8, 0.7], [s, 0]]), 0, 0.16); k.grains(x, 0, 2, 90, { f: [2500, 8500], tau: [0.0004, 0.0016], g: 0.26, early: 1 }); return d.fade(x, 0.002, 0.2)
}
/** What the stars add to the blast: they rush out, and half a second later each one goes off by itself. */
export function stars(d, k) {
  const c = createChimes(d, k), { R, rng } = d, x = d.buf(2.6)
  k.burst(x, 0.001, { f: [['bp', 2300, 0.4]], a: 0.0006, tau: 0.03, g: 0.8 }); k.swish(x, 0.004, [[0, 0], [0.03, 1], [0.3, 0.42], [1.1, 0]], { g: 0.55, sweep: ['bp', (t) => 6400 * Math.exp(-t * 2) + 1300, 0.5] })
  for (let i = 0; i < 125; i++) { const u = (rng() + rng() + rng()) / 3, t = 0.24 + u * 1.75, a = R(0.12, 0.6) * (1 - u * 0.45), f = R(1500, 4200); k.burst(x, t, { f: [['bp', f, 0.7]], a: 0.0001, tau: R(0.0012, 0.0045), g: a }); if (rng() < 0.3) d.drop(x, t, 700, 260, 0.004, a * 0.5, 0.0004, 0.007) }
  for (let i = 0; i < 6; i++) { const t = 0.12 + i * R(0.09, 0.15), f = R(2300, 3500), w = d.tone(0.34, (u) => f * (1 - 0.8 * u) * (1 + 0.02 * Math.sin(u * 300)), [1, 0.2]); d.mix(x, d.shape(w, [[0, 0], [0.03, 1], [0.34, 0]]), t, 0.07) } // a few whistle
  c.shake(x, 0.5, 0.22, { n: 12, spread: 0.3 }); return d.fade(x, 0.0003, 0.6)
}
export function rocketPart(d, k, what) {
  const { R } = d, x = d.buf(0.9), paper = (t, s, g) => k.swish(x, t, [[0, 0], [s * 0.2, 0.7], [s * 0.85, 1], [s, 0]], { g, sweep: ['bp', (u) => 1500 + 1100 * u / s, 0.9] })
  if (what === 'magout') { k.clack(x, 0.002, 1600, 0.6, { tau: 0.007 }); k.swish(x, 0.01, [[0, 0], [0.03, 1], [0.2, 0.3], [0.45, 0]], { f: [['bp', 1900, 0.5]], g: 0.3 }) } // smoke is blown out
  if (what === 'magin') { paper(0, 0.27, 0.42); for (let i = 0; i < 5; i++) k.burst(x, 0.02 + i * 0.05, { f: [['bp', R(2600, 4000), 0.8]], tau: 0.004, g: 0.2 }); d.drop(x, 0.275, 165, 84, 0.012, 0.8, 0.0008, 0.03); k.burst(x, 0.275, { f: [['bp', 520, 0.6]], tau: 0.018, g: 0.8 }); k.clack(x, 0.279, 1150, 0.5, { tau: 0.008, body: 0.8 }) }
  if (what === 'bolt') { k.clack(x, 0.002, 1900, 0.5, { tau: 0.006 }); k.clack(x, 0.07, 1300, 1, { tau: 0.011, body: 0.7 }); k.swish(x, 0.1, [[0, 0], [0.006, 1], [0.05, 0.5], [0.3, 0]], { f: [['hp', 3600]], g: 0.3 }); k.grains(x, 0.1, 0.3, 16, { f: [3000, 8000], tau: [0.0004, 0.0014], g: 0.3 }) } // the striker is set, the fuse spits
  if (what === 'dry') { k.clack(x, 0.001, 1500, 1, { tau: 0.009, body: 0.6 }) }
  if (what === 'equip') { d.mix(x, part(d, k, 'sniper', 'equip'), 0, 0.85); paper(0.08, 0.12, 0.16); k.clack(x, 0.2, 900, 0.6, { tau: 0.014, body: 0.9 }) }
  return trim(d, x)
}

/** Their sounds in the library; `add` is its own. */
export function addLaunchers(add) {
  for (const [p, level, n] of [['cock', -25, 3], ['open', -21, 2], ['eject', -20, 2], ['load', -20, 2], ['twist', -25, 2], ['close', -19, 2], ['dry', -24, 2], ['equip', -25, 2]]) add(`${p}.revolver`, level, n, (d, k) => revolverPart(d, k, p))
  const late = { late: true }
  add('gun.snowball', -13, 4, snowShot, late); add('gun.snowball.tail', -24, 1, snowShotTail, { rate: 24000, late: true }); add('gun.snowball.far', -21, 2, snowShotFar, { rate: 24000, late: true })
  add('gun.firework', -8.5, 2, rocketShot, late); add('gun.firework.tail', -18, 1, rocketShotTail, { rate: 32000, late: true }); add('gun.firework.far', -17, 1, rocketShotFar, { rate: 24000, late: true })
  for (const [id, make] of [['snowball', snowPart], ['firework', rocketPart]]) for (const [p, level] of [['magout', -24], ['magin', -20], ['bolt', -21], ['dry', -24], ['equip', -24]]) add(`${p}.${id}`, level, p === 'dry' ? 2 : 1, (d, k) => make(d, k, p), late)
  add('burst.snow', -15, 4, snowBurst, late); add('burst.snow.face', -14, 2, snowFace, late); add('burst.stars', -13.5, 2, stars, { rate: 32000, late: true }); add('rocket.fly', -17, 1, rocketFly, { rate: 32000, late: true })
}

/** Puts the sounds to what happens. Called once by events.js, which lends its tools; update moves the sound of a rocket along with it. */
export function wireLaunchers(ctx, on, { desk, shift, at, ear, air, wall, SOUND }) {
  const p = new ctx.THREE.Vector3(), flying = []
  on('launch', ({ shooter, weaponId, position, projectile }) => {
    if (weaponId !== 'firework' || shooter.isPlayer) return
    const o = at(shift(desk().order('rocket.fly', 'near', 5), 0.04), position); o.ref = 6; o.roll = 0.9; o.delay = 0.03; o.send = 0.4; o.fade = 0.03; const v = desk().play(); if (v?.pan) flying.push({ v, projectile, serial: projectile.serial, src: v.src })
  })
  on('launch:burst', ({ weaponId, point, normal, actor, shooter }) => {
    const M = desk(), d = point.distanceTo(ear), delay = d / SOUND
    if (weaponId === 'snowball') {
      if (actor?.isPlayer) { shift(M.order('burst.snow.face', 'flat', 7), 0.05); M.play(); return }
      const o = at(shift(M.order('burst.snow', d < 12 ? 'near' : 'wide', shooter?.isPlayer ? 4 : 3), 0.07, 1.5), point); o.ref = actor && shooter?.isPlayer ? 6 : 4; o.roll = 0.95; o.delay = delay; o.lp = air(d); o.send = 0.3; if (d > 4) wall(o, p.copy(point).addScaledVector(normal, 0.15), 1200, 0.6); M.play()
    } else if (weaponId === 'firework') {
      const o = at(shift(M.order('burst.stars', 'wide', 8), 0.05), point); o.ref = 13; o.roll = 0.8; o.delay = delay + 0.01; o.lp = air(d * 0.6); o.send = 0.45; wall(o, p.copy(point).addScaledVector(normal, 0.4), 2600, 0.7); M.play()
    }
  })
  return {
    update() {
      for (let i = flying.length; i--;) {
        const f = flying[i], { v, projectile: r } = f
        if (v.src !== f.src) { flying.splice(i, 1); continue }                       // the voice has been given to somebody else
        if (r.gone || r.serial !== f.serial) { const g = v.gain.gain, t = v.gain.context.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.015); flying.splice(i, 1); continue }
        v.pan.positionX.value = r.at.x; v.pan.positionY.value = r.at.y; v.pan.positionZ.value = r.at.z
      }
    },
  }
}
