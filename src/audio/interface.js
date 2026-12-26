import { createChimes } from './chimes.js'
import { hz as N } from './score.js'
import { taiko } from './carols.js'

// Feedback for the player and menu clicks. Dry, close and short, so it cuts through the fight. The bells are all in E: the hit you make,
// the count at the start, the streak and the music of the last minute belong together.
export function hitmarker(d, k) {
  const x = d.buf(0.09); k.burst(x, 0.0003, { f: [['bp', 3700, 1]], a: 0.0001, tau: 0.0028, g: 0.9 }); d.modes(x, 0.0003, [[2180, 0.5, 0.0065], [3490, 0.35, 0.005], [5200, 0.2, 0.004]], 0.9); d.drop(x, 0.0003, 620, 380, 0.004, 0.5, 0.0005, 0.007)
  k.burst(x, 0.021, { f: [['bp', 4600, 1.2]], a: 0.0001, tau: 0.002, g: 0.42 }); d.modes(x, 0.021, [[2900, 0.22, 0.005]], 0.9)
  return d.fade(x, 0.0001, 0.02)
}
/** A glass bauble flicked with a fingernail, hard enough to crack. */
export function headshot(d, k) {
  const c = createChimes(d, k), x = d.buf(0.42); d.mix(x, hitmarker(d, k), 0, 0.85); c.glass(x, 0.003, 2637, 0.75, 0.085); c.glass(x, 0.03, 3951, 0.4, 0.05); k.burst(x, 0.003, { f: [['hp', 5200]], a: 0.0001, tau: 0.004, g: 0.35 })
  for (let i = 0; i < 9; i++) d.modes(x, 0.045 + 0.16 * d.rng() ** 1.5, [[d.R(4200, 8800), 0.5, d.R(0.005, 0.02)]], d.R(0.05, 0.16)); return d.fade(x, 0.0001, 0.1)
}
/** The old confirm (E, B over a thump), with a pinch of high bells settling on top. */
export function kill(d, k) {
  const c = createChimes(d, k), x = d.buf(0.8); d.mix(x, hitmarker(d, k), 0, 0.8); d.drop(x, 0.001, 210, 82, 0.014, 0.95, 0.001, 0.045, 0, 1.4); k.burst(x, 0.001, { f: [['bp', 900, 0.7]], tau: 0.01, g: 0.5 })
  for (const [t, f, g] of [[0.052, N(76), 0.42], [0.112, N(83), 0.5]]) { d.modes(x, t, [[f, g, 0.08], [f * 2, g * 0.42, 0.05], [f * 3.01, g * 0.22, 0.03], [f * 5.4, g * 0.1, 0.012]], 1); k.burst(x, t, { f: [['bp', 5200, 1]], tau: 0.0015, g: g * 0.4 }) }
  for (const [t, n, g] of [[0.115, 100, 0.13], [0.165, 104, 0.1], [0.215, 107, 0.09], [0.29, 112, 0.05]]) c.glock(x, t, n, g * 1.6, 0.26); c.shake(x, 0.112, 0.2, { n: 7, spread: 0.05 }); return d.fade(x, 0.0001, 0.25)
}
/** A medal: two tiny bells, far to the back. */
export function medal(d, k) { const c = createChimes(d, k), x = d.buf(0.8); c.glock(x, 0.001, 95, 0.4, 0.4); c.glock(x, 0.085, 100, 0.5, 0.45); return d.fade(x, 0.0005, 0.25) }
/** Pointing at a button: one little bell, held between two fingers. */
export function hover(d, k, v = 0) { const x = d.buf(0.06), f = [2637, 2960, 2349, 2793][v % 4]; d.modes(x, 0.0004, [[f, 0.6, 0.0075], [f * 1.36, 0.22, 0.005], [f * 2.05, 0.16, 0.003]], 1); k.burst(x, 0.0003, { f: [['bp', 4200, 1]], tau: 0.001, g: 0.22 }); return d.fade(x, 0.0008, 0.015) }
/** Pressing it: a wooden toy with a bell inside. */
export function click(d, k, v = 0) { const c = createChimes(d, k), x = d.buf(0.24), n = [88, 91, 86][v % 3]; k.clack(x, 0.0004, 1050, 0.55, { tau: 0.005 }); d.drop(x, 0.0004, 240, 130, 0.006, 0.55, 0.0005, 0.013); d.modes(x, 0.012, [[N(n), 0.3, 0.034], [N(n) * 2.76, 0.09, 0.014]], 1); c.shake(x, 0.012, 0.16, { n: 5, spread: 0.02 }); return d.fade(x, 0.0002, 0.06) }
/** Three, two: a tooth of the music box over a tap on a drum. One: a fourth higher, with all the glitter. */
export function countdown(d, k, last) {
  const c = createChimes(d, k), x = d.buf(last ? 1.3 : 0.6), n = last ? 88 : 83; c.box(x, 0.0005, n, 0.8); c.box(x, 0.0005, n - 12, 0.4); taiko(d, k, x, 84, last ? 0.42 : 0.26); k.clack(x, 0.0005, 2300, 0.12, { tau: 0.004 })
  if (last) { c.glock(x, 0.001, 100, 0.34, 0.5); c.glock(x, 0.03, 95, 0.24, 0.5); c.shake(x, 0.002, 0.5, { n: 12 }) } return d.fade(x, 0.0003, last ? 0.5 : 0.25)
}
/** A streak is ready: somebody shakes the sleigh bells, and a chime climbs the chord. */
export function streak(d, k) {
  const c = createChimes(d, k), s = 2.1, dry = [d.buf(s), d.buf(s)], wet = [d.buf(s), d.buf(s)]
  for (const [t, g] of [[0, 1], [0.12, 0.5], [0.24, 0.75], [0.36, 1], [0.48, 0.45]]) { const x = d.buf(0.7); c.shake(x, 0.001, g, { n: 16, spread: 0.035 }); c.place(x, t, 0.3, dry, wet, 0.34, 0.3) }
  for (const [i, n] of [76, 80, 83, 88].entries()) { const x = d.buf(2); c.chime(x, 0, n, 0.8, 0.4 + i * 0.1); c.glock(x, 0, n + 12, 0.4, 0.6); c.place(x, i * 0.12, -0.3 + i * 0.16, dry, wet, 0.52, 0.5) } { const x = d.buf(0.9); taiko(d, k, x, 82, 0.4); c.place(x, 0.36, 0, dry, wet, 0.5, 0.3) }
  c.room(wet, { t60: 1.2, damp: 5200, pre: 0.012, lowcut: 200 }); return dry.map((x, i) => d.fade(d.mix(x, wet[i], 0, 0.9), 0.0005, 0.6))
}
/** The call goes out: a hand bell, two notes, up for ours and down for theirs. */
export function call(d, k, good) {
  const c = createChimes(d, k), x = d.buf(1); for (const [t, n] of good ? [[0, 83], [0.13, 88]] : [[0, 79], [0.15, 75]]) { c.chime(x, t + 0.002, n - (good ? 0 : 12), 0.7, 0.2); c.shake(x, t, good ? 0.4 : 0.24, { n: 9, dark: good ? 1 : 0.6 }) } return d.fade(x, 0.0005, 0.3)
}
const ensemble = (d, k, s, notes, hits, bells) => { // brass over drums in a big dark hall
  const c = createChimes(d, k), x = d.buf(s); for (const [t, n, len, g = 0.3, bright = 1] of notes) k.note(x, t, N(n), len, { g: g * (n < 44 ? 0.62 : 1.25), voices: 4, detune: 0.007, cut: [300, 2600 * bright, 900 * bright], a: 0.05, rel: 0.7, q: 0.7 })
  for (const [t, g, f] of hits) k.drum(x, t, g * 0.5, (f || 55) * 1.15); for (const [t, n, g] of bells) { c.tubular(x, t, n, g, 0.6); c.shake(x, t, g, { n: 16 }) } d.fade(x, 0, 0.8)
  const [l, r] = k.port(x, s + 1.2, { t60: 2.6, bright: 3000, wash: 1, slap: 0.35, size: 2.4 })
  for (const c of [l, r]) { d.gain(c, 0.4); d.mix(c, x, 0, 1); d.eq(c, 'hp', 32) } d.norm([l, r], 1); return [l, r].map((c) => d.fade(d.drive(c, 1.6), 0.001, 1.1))
}
/** Go: two drums and a rising fifth that lands hard, with a bell on the landing. */
export const start = (d, k) => ensemble(d, k, 2.6, [[0, 40, 0.5, 0.4], [0, 52, 0.5, 0.26], [0.46, 40, 1.5, 0.42, 1.3], [0.46, 47, 1.5, 0.3, 1.3], [0.46, 52, 1.5, 0.3, 1.4], [0.46, 59, 1.5, 0.22, 1.5], [0.46, 66, 1.4, 0.12, 1.7]], [[0, 0.7], [0.23, 0.5], [0.46, 1.1, 48], [0.92, 0.35]], [[0.46, 64, 0.8], [0.46, 76, 0.4]])
