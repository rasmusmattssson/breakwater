// Dry, cold snow. It does not splash or thud, it breaks: thousands of tiny bonds between the grains give way under the boot,
// and where the boot slides against packed snow it sticks and slips fast enough to squeak.
import { gear } from './foley.js'

/** One foot pressing in. press: 0..1 over time, how quickly the snow gives way. */
function crush(d, k, x, at, dur, { g = 1, n = 150, lo = 1500, hi = 5700, press = (u) => Math.sin(Math.PI * u ** 0.6) ** 1.5, low = 1 }) {
  const { R, rng, sr } = d
  // the grains: every break is a tiny click with a short ring, louder where the foot is moving fastest
  for (let i = 0; i < n; i++) { let u = rng(), tries = 0; while (rng() > press(u) && tries++ < 12) u = rng(); const f = lo * (hi / lo) ** rng() ** 0.85, big = rng() ** 3; d.modes(x, at + u * dur, [[f, 1, R(0.00035, 0.0013) + big * 0.0012], [f * R(1.5, 2.2), 0.45, R(0.0002, 0.0006)]], g * press(u) * (0.13 + 0.5 * big) * (rng() < 0.5 ? -1 : 1)) }
  // the mass of small ones between them: rough noise that comes in crumbs
  const hiss = d.noise(dur + 0.03), body = d.noise(dur + 0.03); d.eq(hiss, 'bp', 2700, 0.6); d.eq(body, 'bp', 520, 0.5); d.norm(hiss, 1); d.norm(body, 1); let crumb = 1, lump = 1
  for (let i = 0; i < hiss.length; i++) { const t = i / sr, u = Math.min(1, t / dur), p = press(u); if (i % 70 === 0) crumb = 0.25 + 1.5 * rng() ** 3; if (i % 260 === 0) lump = 0.4 + 0.9 * rng(); hiss[i] *= p * crumb * 0.62; body[i] *= p * (0.6 * lump + 0.3 * crumb) * 0.62 * low }
  d.eq(hiss, 'hp', 900); d.mix(x, hiss, at, g); d.mix(x, body, at, g); return x
}
/** Boot against packed snow: a small, quick creak that rises. */
function squeak(d, k, x, at, dur, g, f0 = 210) {
  const { R } = d, a = R(1150, 1500), b = R(2100, 2700), rise = R(1.15, 1.5); let t = 0
  while (t < dur) { const u = t / dur, e = Math.sin(Math.PI * u) ** 0.8; d.modes(x, at + t, [[a * (1 + 0.16 * u), 0.7, 0.0026], [b * (1 + 0.12 * u), 0.5, 0.0018], [620, 0.35, 0.004]], g * e * R(0.55, 1.1)); t += R(0.86, 1.16) / (f0 * (1 + (rise - 1) * u)) }
  return x
}
const thump = (d, k, x, at, g, f = 118) => { d.drop(x, at, f, f * 0.55, 0.022, 0.26 * g, 0.004, 0.024); return k.burst(x, at, { f: [['bp', 270, 0.6]], a: 0.004, tau: 0.024, g: 0.42 * g }) }

/** Walking: the heel goes in, the weight rolls over with a creak, the toe pushes off. */
export function snowStep(d, k) {
  const { R } = d, x = d.buf(0.42), toe = R(0.13, 0.17)
  thump(d, k, x, 0.001, 0.95, R(108, 126)); crush(d, k, x, 0, R(0.1, 0.13), { g: 1, n: 120, press: (u) => (u < 0.12 ? u / 0.12 : (1 - u) ** 0.8) })
  squeak(d, k, x, R(0.05, 0.07), R(0.07, 0.11), R(0.1, 0.2), R(170, 250)); crush(d, k, x, toe - 0.03, R(0.12, 0.16), { g: 0.62, n: 95, lo: 1900, hi: 6800 }); thump(d, k, x, toe, 0.3, 140)
  return d.fade(x, 0.0004, 0.08)
}
/** Running: one hard bite, then powder thrown backwards. */
export function snowRun(d, k) {
  const { R } = d, x = d.buf(0.36); thump(d, k, x, 0.001, 1.25, R(112, 134)); crush(d, k, x, 0, R(0.085, 0.105), { g: 1.15, n: 150, lo: 1400, press: (u) => (u < 0.07 ? u / 0.07 : (1 - u) ** 0.9) })
  squeak(d, k, x, R(0.03, 0.045), R(0.035, 0.055), R(0.08, 0.16), R(240, 330)); crush(d, k, x, R(0.075, 0.095), 0.12, { g: 0.55, n: 70, lo: 2200, hi: 7200 })
  k.swish(x, 0.08, [[0, 0], [0.03, 1], [0.1, 0.35], [0.25, 0]], { f: [['bp', 4300, 0.6]], g: 0.1 }); return d.fade(x, 0.0004, 0.08)
}
export function snowLand(d, k) {
  const { R } = d, x = d.buf(0.62); d.drop(x, 0.001, 122, 48, 0.035, 0.62, 0.004, 0.065, 0.01, 1.3); k.burst(x, 0.001, { f: [['lp', 480, 0.7]], a: 0.005, tau: 0.05, g: 0.8 })
  crush(d, k, x, 0, 0.17, { g: 1.35, n: 230, lo: 1200, press: (u) => (u < 0.1 ? u / 0.1 : (1 - u) ** 1.1) }); crush(d, k, x, R(0.03, 0.05), 0.24, { g: 0.85, n: 130 }); squeak(d, k, x, 0.09, 0.1, 0.14, 160)
  k.swish(x, 0.03, [[0, 0], [0.05, 1], [0.2, 0.4], [0.5, 0]], { f: [['bp', 3800, 0.5]], g: 0.13 }); d.mix(x, gear(d, k), 0.02, 0.34); return d.fade(x, 0.0005, 0.16)
}
/** Sliding: a plough. The snow hisses along the leg, grumbles underneath and piles up in front until it stops. */
export function snowSlide(d, k) {
  const { R } = d, s = 1.15, x = d.buf(s)
  k.swish(x, 0, [[0, 0], [0.05, 1], [0.4, 0.8], [0.8, 0.4], [1.12, 0]], { g: 0.75, sweep: ['bp', (t) => 3600 - 1900 * t, 0.5] }); k.swish(x, 0, [[0, 0], [0.05, 1], [0.5, 0.65], [0.95, 0.2], [1.12, 0]], { g: 0.6, pink: true, sweep: ['bp', (t) => 560 - 240 * t, 0.6] })
  crush(d, k, x, 0, 0.95, { g: 0.8, n: 330, lo: 1300, press: (u) => (u < 0.05 ? u / 0.05 : 1 - 0.75 * u), low: 0.7 }); crush(d, k, x, 0.82, 0.24, { g: 0.6, n: 80, lo: 1100, hi: 4200 }); d.mix(x, gear(d, k), 0, 0.4); return d.fade(x, 0.002, 0.14)
}
export function snowFall(d, k) { const x = d.buf(0.85), { R } = d; for (const [t, g] of [[0.002, 0.8], [R(0.1, 0.15), 1], [R(0.26, 0.34), 0.45]]) { d.drop(x, t, 105, 50, 0.028, g * 0.42, 0.005, 0.045); k.burst(x, t, { f: [['lp', 420, 0.7]], a: 0.005, tau: 0.045, g: g * 0.8 }); crush(d, k, x, t, 0.15, { g: g * 1.05, n: 130, lo: 1200 }) } d.mix(x, gear(d, k), 0.1, 0.35); k.swish(x, 0.05, [[0, 0], [0.08, 1], [0.6, 0]], { f: [['bp', 3600, 0.5]], g: 0.1 }); return d.fade(x, 0.001, 0.2) }
/** A bullet into deep snow: no crack, only "fft" and a little powder coming down. */
export function snowHit(d, k) {
  const { R } = d, x = d.buf(0.42); k.burst(x, 0.0006, { f: [['bp', R(1500, 2100), 0.5]], a: 0.0012, tau: 0.016, g: 0.85 }); k.swish(x, 0.001, [[0, 0], [0.008, 1], [0.05, 0.42], [0.2, 0]], { g: 0.7, sweep: ['bp', (t) => 3600 - 9000 * Math.min(0.2, t), 0.6] })
  k.burst(x, 0.0006, { f: [['lp', 360]], a: 0.002, tau: 0.02, g: 0.6 }); k.grains(x, 0.06, 0.3, 26, { f: [2600, 7000], tau: [0.0006, 0.002], g: 0.13 }); return d.fade(x, 0.0002, 0.12)
}
/** Something heavy dropped into snow. */
export function snowDrop(d, k) { const x = d.buf(0.3), { R } = d; thump(d, k, x, 0.0008, 1.1, R(150, 180)); crush(d, k, x, 0, 0.1, { g: 0.9, n: 90, lo: 1400, press: (u) => (u < 0.06 ? u / 0.06 : (1 - u) ** 1.2) }); d.modes(x, 0.001, [[1480, 0.2, 0.012], [2690, 0.14, 0.01]], 0.8); return d.fade(x, 0.0003, 0.08) }
