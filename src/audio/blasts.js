// Explosions, near and far, and what they do to the ears. What falls and who drops it: sleigh.js.
export function explosion(d, k, big) {
  const { R } = d, s = big ? 1.5 : 1.0, x = d.buf(s), b = big ? 1 : 0
  const y = d.buf(s)
  d.blast(x, 0.0006, big ? 0.0022 : 0.0012, 1); k.burst(x, 0.0008, { f: [['hp', 1500]], a: 0.0002, tau: 0.02, g: 0.9 }); k.burst(x, 0.001, { f: [['bp', 1050, 0.4]], a: 0.001, tau: big ? 0.09 : 0.06, g: 0.75 })
  k.burst(x, 0.001, { f: [['bp', 380, 0.4]], a: 0.001, tau: big ? 0.13 : 0.085, g: 1 })
  // the roar rolls: loud noise broken up by turbulence
  const roar = d.eq(d.eq(d.pink(s), 'lp', 2600), 'hp', 130), wob = d.eq(d.noise(s), 'lp', 26); d.norm(wob, 1); d.norm(roar, 1); for (let i = 0; i < roar.length; i++) roar[i] *= 0.65 + 0.6 * wob[i]
  d.mix(x, d.env(roar, 0.006, big ? 0.32 : 0.2), 0.003, 0.95); d.norm(x, 1); d.drive(x, 2.6)
  // the push underneath, kept apart so that it does not swallow the rest
  k.burst(y, 0.002, { f: [['lp', 170, 0.8]], a: 0.004, tau: big ? 0.24 : 0.14, g: 0.8 }); d.drop(y, 0.001, big ? 112 : 128, big ? 30 : 38, big ? 0.09 : 0.06, 1, 0.002, big ? 0.3 : 0.18, 0.03, 1.5); d.norm(y, 1); d.drive(y, 2.4 + b)
  for (let i = 0; i < x.length; i++) x[i] = (x[i] + y[i] * 0.55) * (0.45 + 0.55 * Math.exp(-i / d.sr / (big ? 0.2 : 0.12)))
  d.punch(x, 1.2, 0.008); d.norm(x, 1); d.drive(x, 1.2)
  return d.fade(x, 0.0001, 0.3)
}
export function blastTail(d, k, big) {
  const s = big ? 4.6 : 3.2, x = explosion(d, k, big), out = k.port(d.eq(x, 'lp', 2400), s, { t60: big ? 3.4 : 2.3, bright: big ? 1700 : 2000, wash: 0.9, size: 2.8 })
  for (const c of [0, 1]) { const r = d.eq(d.pink(s), 'lp', 240); d.eq(r, 'hp', 60); d.norm(r, 1); d.shape(r, [[0, 0], [0.12, 1], [s * 0.35, 0.5], [s, 0]]); d.mix(out[c], r, 0, 0.3 * d.peak(out[c])) }
  return out.map((c) => d.fade(c, 0.001, s * 0.4))
}
export function blastFar(d, k, big) {
  const s = big ? 3.6 : 2.6, x = d.buf(s), y = explosion(d, k, big); for (let i = 0; i < 2; i++) d.eq(y, 'lp', big ? 520 : 640, 0.8)
  d.shape(y, [[0, 0.1], [0.02, 1], [2, 1]])
  for (const [t, a] of [[0, 1], [0.03, 0.6], [0.075, 0.5], [0.14, 0.4], [0.26, 0.3], [0.42, 0.18]]) d.mix(x, y, t, a)
  const [l, r] = d.space(y, { t60: s * 0.7, size: 3, damp: 600, tail: Math.max(0.1, s - y.length / d.sr), lowcut: 28 }); for (let i = 0; i < x.length; i++) x[i] += (l[i] + r[i]) * 0.6
  return d.fade(d.eq(x, 'hp', 48), 0.002, s * 0.4)
}
/** Chips and dirt raining down after the blast. */
export function rain(d, k) {
  const x = d.buf(1.9), { R } = d
  for (let i = 0; i < 90; i++) { const t = 0.05 + 1.7 * Math.pow(d.rng(), 1.3), g = R(0.1, 0.6) * (1 - t / 2.1); k.burst(x, t, { f: [['bp', R(600, 5200), 1]], tau: R(0.002, 0.009), g }) ; if (d.rng() < 0.12) k.clack(x, t, R(700, 2600), g * 0.7, { tau: 0.012 }) }
  k.swish(x, 0, [[0, 0], [0.2, 0.7], [0.7, 0.4], [1.8, 0]], { f: [['bp', 2600, 0.4]], g: 0.12, pink: true })
  return d.fade(x, 0.002, 0.4)
}
/** Ears after a blast: two high tones that beat slightly. */
export function ringing(d) {
  const x = d.buf(3.6); let a = 0, b = 0, c = 0
  for (let i = 0; i < x.length; i++) { a += 6.2832 * 4130 / d.sr; b += 6.2832 * 4138.5 / d.sr; c += 6.2832 * 6060 / d.sr; x[i] = Math.sin(a) * 0.5 + Math.sin(b) * 0.35 + Math.sin(c) * 0.16 }
  return d.shape(x, [[0, 0], [0.05, 1], [0.7, 0.62], [1.8, 0.24], [3.6, 0]])
}
