import { createChimes } from './chimes.js'

// The harbour on Christmas Eve when nobody shoots. The two beds are loops; everything else is thrown in now and then from a direction.
const slow = (d, s, n, lo, hi) => { const p = Array.from({ length: n }, () => d.rng()); return (t) => { const u = (((t / s) % 1) + 1) % 1 * n, i = Math.floor(u), f = u - i, w = f * f * (3 - 2 * f); return lo + (hi - lo) * (p[i % n] + (p[(i + 1) % n] - p[i % n]) * w) } }
export function wind(d) {
  const s = 16, c = 2, out = []; const gust = slow(d, s, 6, 0.35, 1)
  for (let ch = 0; ch < 2; ch++) {
    const f = slow(d, s, 7, 210, 470), g = slow(d, s, 9, 0.6, 1), a = d.sweepFilter(d.pink(s + c), 'bp', (t) => f(t) * (0.75 + 0.4 * gust(t)), 0.55), low = d.eq(d.pink(s + c), 'lp', 110), w = slow(d, s, 7, 780, 1340), h = d.sweepFilter(d.noise(s + c), 'bp', (t) => w(t) * (ch ? 1.004 : 1), 34), hush = d.eq(d.eq(d.noise(s + c), 'hp', 2600, 0.5), 'lp', 7000, 0.5); for (const y of [a, low, h, hush]) d.norm(y, 1)
    for (let i = 0; i < a.length; i++) { const t = i / d.sr, q = gust(t); a[i] = a[i] * q * g(t) * 0.9 + low[i] * 0.34 * q + h[i] * 0.075 * q ** 4 + hush[i] * 0.03 * (0.5 + 0.5 * g(t)) }   // h: the wind finds a wire; hush: snow settling on snow
    out.push(d.loop(a, c))
  }
  return out
}
/** Black water with a skin of ice: a slow swell, few slaps, thin plates that knock and tick against each other. */
export function water(d, k) {
  const s = 13, c = 1.5, { R } = d, out = [d.buf(s + c), d.buf(s + c)], ch = createChimes(d, k)
  for (const x of out) { const b = d.eq(d.pink(s + c), 'bp', 340, 0.5); d.norm(b, 0.15); d.mix(x, b, 0, 1) }
  for (let i = 0; i < 15; i++) {
    const t = R(0, s + c - 1.4), p = R(0.15, 0.85), g = R(0.25, 0.8), x = d.buf(1.4), a = R(0.1, 0.24), f = R(300, 700)
    k.swish(x, 0, [[0, 0], [a, 1], [a + 0.16, 0.45], [R(0.9, 1.35), 0]], { g: 0.7, sweep: ['bp', (u) => f * (0.6 + 1.1 * Math.exp(-(((u - a) / 0.16) ** 2))), 0.6] })
    for (let j = 0; j < 4; j++) k.bubble(x, a + R(0, 0.55), R(220, 800), R(0.04, 0.14), R(0.014, 0.03))
    for (let j = 0; j < R(0, 4); j++) { const u = a + R(0, 0.8), m = R(0.8, 1.3); d.modes(x, u, [[420 * m, 0.3, 0.02], [1130 * m, 0.4, 0.03], [2260 * m, 0.24, 0.022]], R(0.1, 0.34)); if (d.rng() < 0.5) ch.glass(x, u + 0.01, R(2300, 4200), R(0.03, 0.1), 0.05) }
    d.mix(out[0], x, t, g * Math.sqrt(1 - p)); d.mix(out[1], x, t, g * Math.sqrt(p))
  }
  return out.map((x) => d.loop(x, c))
}
export function hum(d) { // the port itself: transformers and a ship's generator far off
  const s = 8, x = d.buf(s); for (const [f, g] of [[50, 0.5], [100, 0.6], [150, 0.22], [200, 0.25], [37.5, 0.5], [75, 0.35], [112.5, 0.2], [300, 0.08]]) { const m = 1 + Math.floor(d.R(1, 5)), p = d.R(0, 6.28); for (let i = 0; i < x.length; i++) { const t = i / d.sr; x[i] += Math.sin(6.283185307 * f * t + p) * g * (0.75 + 0.25 * Math.sin(6.283185307 * m * t / s)) } } return x
}
export function horn(d, k, v) {
  const s = v ? 2.2 : 4.2, f = v ? 116.5 : 87.3, x = d.buf(s + 0.4), h = Array.from({ length: 16 }, (_, i) => 1 / (1 + ((i - 2) / 3.2) ** 2))
  for (const [m, g] of [[1, 1], [1.4983, 0.6], [1.004, 0.4]]) d.mix(x, d.tone(s, (t) => f * m * (1 - 0.03 * Math.exp(-t / 0.12)), h), 0, g)
  d.shape(x, [[0, 0], [0.28, 0.85], [0.6, 1], [s - 0.35, 0.95], [s, 0], [s + 0.4, 0]]); d.norm(x, 1); d.drive(x, 1.8); d.eq(x, 'lp', 620); d.eq(x, 'lp', 1100)
  const e = d.echoes(x, s + 5, [[0, 1, 900, 0], [0.62, 0.4, 480, -0.7], [1.15, 0.28, 380, 0.7], [1.9, 0.16, 300, -0.3]]), r = d.space(x, { t60: 4, size: 3, damp: 700, tail: 4.6, lowcut: 45 }); return [0, 1].map((c) => d.fade(d.mix(e[c], r[c], 0, 0.7), 0.01, 2))
}
/** Frozen rope and ice under load: it sticks, slips and sticks, and now and then the ice lets go with a small ping. */
export function creak(d, k, v) {
  const { R } = d, s = R(0.9, 1.9), x = d.buf(s + 0.7), r0 = R(26, 44), r1 = R(70, 150), p = R(0.95, 1.6), rope = v % 2; let t = 0.02
  const list = (rope ? [[240, 0.5, 0.012], [610, 0.6, 0.01], [1180, 0.5, 0.008], [2050, 0.3, 0.006]] : [[331, 0.4, 0.04], [874, 0.5, 0.034], [1620, 0.4, 0.026], [2730, 0.24, 0.018], [4100, 0.12, 0.01]]).map(([f, g, u]) => [f * p, g, u])
  while (t < s) { const u = t / s, a = Math.sin(Math.PI * u) ** 0.7 * R(0.35, 1); d.modes(x, t, list.map(([f, g, q]) => [f * (1 + 0.12 * u), g * R(0.4, 1), q]), a * 0.35); t += R(0.75, 1.3) / (r0 + (r1 - r0) * Math.sin(Math.PI * (rope ? u : 1 - u * 0.8)) ** 2) }
  if (!rope) for (const [f, g] of [[1900, 0.5], [2870, 0.3]]) d.drop(x, s * 0.9, f * 1.5 * p, f * p, 0.012, g * 0.5, 0.0006, 0.05)
  const [l, q] = k.port(x, s + 1.4, { t60: 1.3, bright: 2400, wash: 0.8 }), o = d.buf(s + 1.4); d.mix(o, x, 0, 1); for (let i = 0; i < o.length; i++) o[i] += (l[i] + q[i]) * 0.26; return d.fade(o, 0.004, 0.5)
}
/** A bauble or a bulb on a wire, moved by the wind against its neighbour. */
export function clink(d, k) { const c = createChimes(d, k), x = d.buf(1.1), { R } = d, f = R(1900, 3100); let t = 0.002; for (let i = 0; i < 2 + R(0, 3); i++) { c.glass(x, t, f * (i % 2 ? 1.19 : 1) * R(0.997, 1.003), R(0.2, 0.7), 0.08); t += R(0.08, 0.3) } return d.fade(x, 0.0005, 0.3) }
/** Somewhere behind the town a sleigh goes by: bells at a trot, coming and going. */
export function sleighs(d, k) {
  const c = createChimes(d, k), { R } = d, s = 6.4, x = d.buf(s); for (let t = 0.05, i = 0; t < s - 1; t += 0.29 + R(-0.008, 0.008), i++) c.shake(x, t, (i % 2 ? 0.55 : 1) * Math.sin(Math.PI * t / (s - 0.9)) ** 1.5, { n: 9, spread: 0.04 })
  d.eq(x, 'lp', 4200, 0.6); const [l, r] = d.space(x, { t60: 1.7, size: 2, damp: 2200, tail: 0.1 }); for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.6 + (l[i] + r[i]) * 0.3; return d.fade(x, 0.02, 0.8)
}
/** The church in the old town, over water and roofs: a few slow strokes. */
export function church(d, k) {
  const c = createChimes(d, k), x = d.buf(12.5); for (const [t, g] of [[0.05, 0.9], [2.55, 0.8], [5.1, 0.86], [7.6, 0.7]]) c.church(x, t, 220, g, 0.75); for (const [t, g] of [[1.3, 0.3], [3.85, 0.26], [6.35, 0.24]]) c.church(x, t, 261.6, g, 0.6)
  d.eq(x, 'lp', 1500, 0.6); const [l, r] = d.space(x, { t60: 3.4, size: 3, damp: 1100, tail: 0.1, lowcut: 90 }); for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.55 + (l[i] + r[i]) * 0.35; return d.fade(x, 0.01, 2.4)
}
