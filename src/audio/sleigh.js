import { createChimes } from './chimes.js'
import { hz } from './score.js'

// Santa's sleigh and what falls out of it, the glass baubles of the ship, and the guiding star. The sleigh is recorded standing still:
// where it is, how far and how fast is added live (events.js), so the pass is right from every place on the map.
const TAU = Math.PI * 2
/** Straps of bells on galloping reindeer. Steady: long short-short, long short-short. */
export function gallop(d, k, seconds = 7.6) {
  const c = createChimes(d, k), { R } = d, x = d.buf(seconds), beat = 0.42; const takes = Array.from({ length: 6 }, (_, i) => { const y = d.buf(0.6); c.shake(y, 0.004, i < 2 ? 1 : 0.7, { n: i < 2 ? 22 : 13, spread: i < 2 ? 0.045 : 0.03 }); return y })
  for (let t = 0, i = 0; t < seconds - 0.4; t += beat, i++) for (const [u, g, lo] of [[0, 1, 1], [0.36, 0.5, 0], [0.68, 0.72, 0]]) { d.mix(x, takes[lo ? i % 2 : 2 + Math.floor(R(0, 3.99))], t + u * beat + R(0, 0.009), g * R(0.85, 1.05)); if (lo) d.drop(x, t + 0.004, 95, 62, 0.02, 0.1, 0.004, 0.03) }
  for (let t = 0.1; t < seconds - 1; t += beat * 2) c.ring(x, t, 1318.5, [[1, 0.5, 0.2], [2.01, 0.3, 0.14], [3.02, 0.24, 0.08]], 0.05, 0.001)                    // one deeper bell on the collar
  return d.fade(x, 0.01, 0.5)
}
/** The air behind the runners: rushing, with a thread of falling chimes in it. */
export function wake(d, k, seconds = 7) {
  const c = createChimes(d, k), { R } = d, x = d.noise(seconds), low = d.pink(seconds), g = d.eq(d.noise(seconds), 'lp', 7); d.eq(x, 'bp', 1400, 0.45); d.eq(low, 'bp', 260, 0.6); d.norm(x, 1); d.norm(low, 1); d.norm(g, 1)
  for (let i = 0; i < x.length; i++) x[i] = (x[i] * 0.5 + low[i] * 0.6) * (0.7 + 0.45 * g[i]); return d.fade(x, 0.3, 0.8)
}
/** Magic dust: a chime tree brushed from top to bottom, over and over, thinner each time. */
export function dust(d, k) {
  const c = createChimes(d, k), { R } = d, x = d.buf(4.2), scale = [0, 2, 4, 7, 9]
  for (let run = 0; run < 3; run++) for (let i = 0; i < 22; i++) { const s = 21 - i, n = 88 + scale[s % 5] + 12 * Math.floor(s / 5); c.glass(x, run * 0.62 + i * 0.05 + R(0, 0.014), Math.min(11000, hz(n > 122 ? n - 12 : n)), 0.3 * (1 - run * 0.28) * (0.4 + 0.6 * Math.sin((i + 1) / 23 * Math.PI)), 0.24) }
  return d.fade(x, 0.002, 1)
}

// ---- the laugh ----
/** A big man's voice: pulses of the throat, softened by breath, through five resonances in a row (the way a vocal tract works). */
export function sing(d, dur, { f0, form, voiced, breath, width = [75, 70, 120, 200, 300], rough = 0.012 }) {
  const { sr, rng } = d, over = 2, fs = sr * over, n = Math.ceil(dur * sr), out = new Float32Array(n), y1 = new Float64Array(5), y2 = new Float64Array(5), A = new Float64Array(5), B = new Float64Array(5), C = new Float64Array(5)
  let ph = 0, tilt = 0, last = 0, jit = 1, shim = 1, hp = 0, hx = 0, nz = 0, acc = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr; if (i % 32 === 0) for (let q = 0; q < 5; q++) { const F = form(t, q), bw = width[q], r = Math.exp(-Math.PI * bw / fs); C[q] = -r * r; B[q] = 2 * r * Math.cos(TAU * F / fs); A[q] = 1 - B[q] - C[q] }
    const f = f0(t), av = voiced(t), ah = breath(t)
    for (let o = 0; o < over; o++) {
      ph += f * jit / fs; if (ph >= 1) { ph -= 1; jit = 1 + (rng() * 2 - 1) * rough; shim = 1 + (rng() * 2 - 1) * rough * 6 }
      const op = 0.62, g = ph < op ? (ph / op) ** 2 * (1 - ph / op) * 6.75 : 0                                     // the flow of air through the throat, one opening per pulse
      const flow = g - last; last = g; tilt += (flow * 60 * shim - tilt) * 0.42; nz = nz * 0.55 + (rng() * 2 - 1) * 0.45
      let v = tilt * av + nz * ah * (0.45 + 0.75 * (ph < op ? 1 : 0.25)); for (let q = 0; q < 5; q++) { const y = A[q] * v + B[q] * y1[q] + C[q] * y2[q]; y2[q] = y1[q]; y1[q] = y; v = y } acc = v
    }
    const y = acc - hx + 0.985 * hp; hx = acc; hp = y; out[i] = y + acc * 0.22
  }
  return out
}
const step = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u) }
/** Ho, ho, ho. Each one starts as breath in the shape of an o, opens, and falls; the last is the longest and the lowest. */
export function laugh(d, k) {
  const { R } = d, hos = [[0.02, 0.36, 152, 118, 1], [0.5, 0.34, 142, 112, 0.9], [0.96, 0.62, 134, 88, 1]], s = 1.95, x = d.buf(s)
  for (const [at, len, hi, lo, g] of hos) for (const [size, side, vol] of [[1, 1, 1], [0.98, 1.006, 0.35]]) {                    // a second, slightly larger chest behind the first
    const h = 0.075, F = [[520, 400], [930, 730], [2400, 2250], [3050, 3000], [3700, 3700]], y = sing(d, len + 0.16, {
      f0: (t) => { const u = Math.max(0, t - h) / len; return side * (lo + (hi - lo) * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.32 + u * 0.78))) * (1 - 0.35 * u)) * (1 + 0.022 * Math.sin(TAU * 6.1 * t) * Math.min(1, u * 2)) },
      form: (t, q) => (F[q][0] + (F[q][1] - F[q][0]) * step(t, h + 0.04, len + 0.05)) * 0.95 * size,
      voiced: (t) => step(t, h * 0.62, h + 0.035) * (1 - step(t, len * 0.72, len + 0.1)) * (1 + 0.35 * Math.exp(-(((t - h - 0.05) / 0.05) ** 2))), breath: (t) => 0.5 * step(t, 0, 0.03) * (1 - step(t, h * 0.7, h + 0.05)) + 0.05 * step(t, h, h + 0.05) * (1 - step(t, len * 0.8, len + 0.12)) + 0.1 * step(t, len * 0.75, len) * (1 - step(t, len, len + 0.14)) })
    d.norm(y, 1); d.mix(x, y, at + R(0, 0.004), g * vol)
  }
  d.eq(x, 'ls', 280, 0.7, 8); d.eq(x, 'peak', 820, 1.6, 4); d.eq(x, 'peak', 2600, 0.6, 12); d.eq(x, 'hs', 1500, 0.7, 3); d.eq(x, 'hp', 70); d.norm(x, 1); d.drive(x, 1.7); return d.fade(x, 0.003, 0.08)
}
/** In case the laugh does not convince: two notes on a deep horn. */
export function hornCall(d, k) { const c = createChimes(d, k), x = d.buf(2.1); for (const [t, n, s] of [[0, 45, 0.42], [0.5, 52, 0.42], [1, 57, 0.8]]) { c.brass(x, t, n, s, 0.6, 0.55); c.brass(x, t, n - 12, s, 0.4, 0.45) } return d.fade(d.eq(x, 'lp', 1800), 0.004, 0.2) }

// ---- what comes down ----
/** Seven presents on their way down, one after the other: a slide whistle in the wind for each. The first lands 1.15 s after the start, then one every 0.13 s. */
export const GIFTS_LAND = 1.15
export function gifts(d, k) {
  const { R } = d, s = GIFTS_LAND + 0.13 * 6 + 0.1, x = d.buf(s)
  for (let i = 0; i < 7; i++) { const hit = GIFTS_LAND + i * 0.13, from = i * 0.05, n = hit - from, f0 = R(1750, 2350), y = d.tone(n, (t) => f0 * (1 - 0.58 * (t / n) ** 1.7) * (1 + 0.012 * Math.sin(t * (38 + i * 3))), [1, 0.16, 0.07]); d.shape(y, [[0, 0], [n * 0.5, 0.35], [n - 0.03, 1], [n, 0]]); d.mix(x, y, from, 0.2)
    k.swish(x, from, [[0, 0], [n * 0.6, 0.35], [n - 0.02, 1], [n, 0]], { g: 0.24, sweep: ['bp', (t) => f0 * (0.8 - 0.4 * t / n), 1.6] }) }
  return x
}
/** Paper, ribbon and glass: what a burst present adds to the blast. */
export function confetti(d, k) {
  const c = createChimes(d, k), { R } = d, x = d.buf(1.7); c.shatter(x, 0.004, { size: 0.9, g: 0.9, dur: 0.75, n: 60 }); for (let i = 0; i < 3; i++) c.shake(x, 0.06 + i * R(0.09, 0.17), 0.8 - i * 0.2, { n: 14, spread: 0.07 })
  for (let i = 0; i < 5; i++) c.glock(x, R(0.05, 0.6), [88, 91, 95, 100, 103][i], R(0.12, 0.26), 0.35); return d.fade(x, 0.0005, 0.5)
}
/** A glass ball as big as a car: a singing whistle that falls and shivers, one second long. */
export function glassFall(d, k) {
  const s = 1.05, x = d.buf(s), { R } = d, f0 = R(1500, 1850), f = (t) => f0 * (1.12 - 0.62 * t ** 1.3)
  for (const [m, g] of [[1, 0.5], [2.32, 0.2], [4.25, 0.07]]) d.mix(x, d.shape(d.tone(s, (t) => f(t) * m * (1 + 0.008 * Math.sin(t * 60 * m ** 0.3)), [1, 0.08]), [[0, 0], [0.5, 0.4], [0.97, 1], [1.02, 0], [s, 0]]), 0, g)
  k.swish(x, 0, [[0, 0], [0.5, 0.35], [0.97, 1], [1.02, 0]], { g: 0.55, sweep: ['bp', (t) => f(t) * 0.8, 3] }); return x
}
/** ...and the end of it. Laid over a blast, so there is no low end here. */
export function glassBurst(d, k) {
  const c = createChimes(d, k), { R } = d, x = d.buf(2.4); c.shatter(x, 0.001, { size: 2.1, g: 1, dur: 0.9, n: 90 }); c.shatter(x, 0.012, { size: 1.2, g: 0.8, dur: 1.3, n: 110 }); for (let i = 0; i < 4; i++) c.shatter(x, R(0.16, 1.1), { size: R(0.7, 1.3), g: R(0.2, 0.42), dur: 0.35, n: 22 }); return d.fade(d.drive(x, 1.4), 0.0002, 0.7)
}
/** The guiding star: a chord that opens upwards and glitters. Theirs is the same star seen through a storm: lower, minor, falling. */
export function star(d, k, ours) {
  const c = createChimes(d, k), { R } = d, s = 3, dry = [d.buf(s), d.buf(s)], wet = [d.buf(s), d.buf(s)], notes = ours ? [76, 83, 88, 90, 95, 100] : [79, 76, 71, 67, 64, 59]
  notes.forEach((n, i) => { const x = d.buf(2.4); if (ours) c.glock(x, 0, n, 0.55 - i * 0.03); else { c.tubular(x, 0, n - 12, 0.5, 0.6); c.glass(x, 0, hz(n + 12), 0.1, 0.2) } c.place(x, 0.02 + i * (ours ? 0.075 : 0.11), (i / 5 - 0.5) * (ours ? 1.2 : -1), dry, wet, 0.6, 0.7) })
  for (let i = 0; i < (ours ? 34 : 14); i++) { const x = d.buf(0.7), u = i / 34; c.glass(x, 0, hz((ours ? [100, 102, 107, 112, 114] : [91, 94, 98, 103, 106])[Math.floor(R(0, 4.99))]), (ours ? 0.17 : 0.1) * (1 - u * 0.7), 0.13); c.place(x, 0.45 + u * 1.5 + R(0, 0.04), R(-0.9, 0.9), dry, wet, 0.5, 0.9) }
  c.room(wet, { t60: 1.9, damp: ours ? 6500 : 2600, pre: 0.012, lowcut: 200 }); return dry.map((x, i) => d.fade(d.mix(x, wet[i], 0, 0.9), 0.001, 0.9))
}
/** The ship answers: three far guns, muffled by snow and water. */
export function shipGun(d, k) { const x = d.buf(1.6); d.drop(x, 0.002, 96, 38, 0.05, 1, 0.004, 0.2, 0.02, 1.6); k.burst(x, 0.002, { f: [['lp', 420, 0.7]], a: 0.004, tau: 0.09, g: 0.8 }); const [l, r] = d.space(x, { t60: 1.4, size: 3, damp: 500, tail: 0.4, lowcut: 35 }); for (let i = 0; i < x.length; i++) x[i] += (l[i] + r[i]) * 0.4; return d.fade(x, 0.001, 0.5) }
