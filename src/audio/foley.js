// Hands, feet, hits and falling things.
export const SURFACES = ['concrete', 'metal', 'wood', 'dirt', 'water']
const plate = (R, m = 1) => [[172, 0.5, 0.05], [297, 0.45, 0.06], [468, 0.4, 0.05], [811, 0.3, 0.04], [1290, 0.2, 0.03], [2140, 0.12, 0.018]].map(([f, g, t]) => [f * R(0.94, 1.07) * m, g * R(0.6, 1.1), t * R(0.8, 1.3)])
const board = (R, m = 1) => [[132, 0.6, 0.026], [214, 0.5, 0.022], [388, 0.35, 0.016], [655, 0.22, 0.01]].map(([f, g, t]) => [f * R(0.92, 1.1) * m, g * R(0.6, 1.1), t])

export function step(d, k, surface) {
  const { R } = d, x = d.buf(surface === 'water' ? 0.42 : 0.3), toe = R(0.055, 0.085)
  const contact = (t, g) => {
    if (surface === 'concrete') { d.drop(x, t, 150, 92, 0.01, g * 0.34, 0.001, 0.012); k.burst(x, t, { f: [['bp', R(420, 620), 0.5]], tau: 0.012, g: g * 0.85 }); k.burst(x, t + 0.001, { f: [['bp', R(1900, 2900), 0.6]], tau: 0.006, g: g * 0.55 }) }
    if (surface === 'metal') { d.modes(x, t, plate(R), g * 0.5); k.burst(x, t, { f: [['lp', 900]], tau: 0.008, g: g * 0.6 }); k.burst(x, t, { f: [['bp', R(2600, 3400), 0.8]], tau: 0.003, g: g * 0.4 }) }
    if (surface === 'wood') { d.modes(x, t, board(R), g * 0.75); k.burst(x, t, { f: [['lp', 1200]], tau: 0.007, g: g * 0.55 }) }
    if (surface === 'dirt') { d.drop(x, t, 125, 80, 0.012, g * 0.3, 0.002, 0.016); k.burst(x, t, { f: [['bp', 330, 0.5]], a: 0.003, tau: 0.018, g: g * 0.8 }); k.grains(x, t + 0.004, 0.09, 22, { f: [1200, 4200], g: g * 0.8 }) }
    if (surface === 'water') { k.swish(x, t, [[0, 0], [0.012, 1], [0.05, 0.45], [0.19, 0]], { g, sweep: ['bp', (s) => 700 + 2600 * Math.min(1, s / 0.07), 0.6] }); d.drop(x, t, 120, 70, 0.02, g * 0.5, 0.004, 0.03); for (let i = 0; i < 5; i++) k.bubble(x, t + R(0.03, 0.16), R(480, 1300), g * R(0.1, 0.24)) }
  }
  contact(0.001, 1); contact(toe, 0.34)
  if (surface !== 'water') k.swish(x, toe * 0.4, [[0, 0], [0.03, 1], [0.09, 0]], { f: [['bp', surface === 'dirt' ? 1900 : 3300, 0.7]], g: surface === 'dirt' ? 0.22 : 0.1 })
  return d.fade(x, 0.0005, 0.06)
}
/** Straps, pouches and magazines on a running soldier. */
export function gear(d, k) {
  const { R } = d, x = d.buf(0.26)
  k.swish(x, 0, [[0, 0], [R(0.03, 0.05), 1], [0.11, 0.3], [0.16, 0.6], [0.25, 0]], { f: [['bp', R(900, 1500), 0.6]], g: 0.7, pink: true })
  for (let i = 0; i < 4; i++) k.clack(x, R(0.02, 0.17), R(2100, 4600), R(0.08, 0.22), { tau: 0.005, body: 0.1 })
  return d.fade(x, 0.002, 0.05)
}
export function land(d, k, surface) {
  const x = d.buf(0.5); d.drop(x, 0.001, 130, 58, 0.025, 0.6, 0.001, 0.04); k.burst(x, 0.001, { f: [['bp', 480, 0.4]], tau: 0.028, g: 0.8 })
  d.mix(x, step(d, k, surface), 0, 1); d.mix(x, step(d, k, surface), 0.026, 0.8); d.mix(x, gear(d, k), 0.02, 0.4)
  return d.fade(x, 0.0005, 0.12)
}
export function cloth(d, k, s = 0.3, f = 1100) { const x = d.buf(s), { R } = d; k.swish(x, 0, [[0, 0], [s * R(0.2, 0.35), 1], [s * 0.55, 0.4], [s * 0.7, 0.65], [s, 0]], { f: [['bp', f, 0.5]], pink: true, g: 1 }); return x }
export function slide(d, k, metal) {
  const x = d.buf(0.95), { R } = d
  k.swish(x, 0, [[0, 0], [0.04, 1], [0.35, 0.75], [0.7, 0.35], [0.94, 0]], { g: 0.9, sweep: ['bp', (t) => 1500 - 900 * t, 0.5] })
  k.swish(x, 0, [[0, 0], [0.05, 1], [0.5, 0.5], [0.9, 0]], { f: [['lp', 260]], g: 0.7 }); k.grains(x, 0.02, 0.75, 46, { f: [1400, 5200], g: 0.4 }); d.mix(x, gear(d, k), 0, 0.5)
  if (metal) for (let i = 0; i < 5; i++) d.modes(x, i * 0.13 + R(0, 0.05), plate(R, 0.9), 0.16 * (1 - i * 0.15))
  return d.fade(x, 0.002, 0.2)
}

// ---- handling the gun. m: pitch of the metal, w: weight ----
const SIZE = { ar: [1, 1], smg: [1.22, 0.8], shotgun: [0.8, 1.15], sniper: [0.82, 1.25], dmr: [0.9, 1.1], pistol: [1.4, 0.65], revolver: [1.1, 0.85], snowball: [0.95, 1.1], firework: [0.85, 1.2] }
export function part(d, k, id, what) {
  const { R } = d, [m, w] = SIZE[id] || SIZE.ar, x = d.buf(0.55), thunk = (t, g) => { d.drop(x, t, 210 * m, 105 * m, 0.01, 0.55 * w * g, 0.0008, 0.018); k.burst(x, t, { f: [['bp', 650 * m, 0.6]], tau: 0.01, g: 0.55 * g }) }
  const scrape = (t, s, f0, f1, g) => k.swish(x, t, [[0, 0], [s * 0.3, 0.7], [s * 0.85, 1], [s, 0]], { g, sweep: ['bp', (u) => (f0 + (f1 - f0) * u / s) * m, 1.1] })
  if (what === 'magout') { k.clack(x, 0.002, 2500 * m, 0.7); scrape(0.02, 0.1, 1500, 2600, 0.32); k.clack(x, 0.115, 1500 * m, 0.4, { body: 0.6 }); d.mix(x, cloth(d, k, 0.28, 900), 0.1, 0.22) }
  if (what === 'magin') { scrape(0, 0.085, 2400, 1300, 0.34); thunk(0.088, 1); k.clack(x, 0.089, 1350 * m, 0.7, { body: 0.6, tau: 0.008 }); k.clack(x, 0.112, 3000 * m, 0.5) }
  if (what === 'bolt') {
    if (id === 'sniper') { k.clack(x, 0.002, 2100 * m, 0.5); scrape(0.03, 0.09, 1200, 2300, 0.4); k.clack(x, 0.125, 1500 * m, 0.75, { tau: 0.009 }); thunk(0.125, 0.6); scrape(0.19, 0.08, 2300, 1300, 0.42); k.clack(x, 0.272, 1700 * m, 0.9, { tau: 0.009 }); thunk(0.272, 0.9); k.clack(x, 0.33, 2700 * m, 0.5) }
    else { scrape(0, 0.05, 1500, 2700, 0.4); k.clack(x, 0.052, 1900 * m, 0.6, { tau: 0.007 }); k.clack(x, 0.118, 1450 * m, 1, { tau: 0.009 }); thunk(0.118, 0.85); k.clack(x, 0.131, 3300 * m, 0.35) }
  }
  if (what === 'shell') { scrape(0, 0.05, 1700, 1100, 0.4); k.clack(x, 0.05, 980, 0.8, { tau: 0.006, ring: 0.7, body: 0.7 }); k.burst(x, 0.052, { f: [['bp', 420, 0.7]], tau: 0.013, g: 0.55 }); k.clack(x, 0.086, 2600, 0.42) }
  if (what === 'open') { scrape(0, 0.075, 900, 2100, 0.75); k.clack(x, 0.074, 1250, 1, { tau: 0.009 }); thunk(0.074, 1); if (id === 'sniper') k.clack(x, 0.004, 2300, 0.5) }
  if (what === 'close') { scrape(0, 0.07, 2000, 950, 0.7); k.clack(x, 0.069, 1520, 1, { tau: 0.01 }); thunk(0.069, 1.15); k.clack(x, 0.082, 2900, 0.4); if (id === 'sniper') k.clack(x, 0.13, 2500, 0.5) }
  if (what === 'dry') { k.clack(x, 0.001, 2900 * m, 0.9, { tau: 0.004, body: 0.25 }); k.clack(x, 0.021, 1800 * m, 0.25, { tau: 0.004 }) }
  if (what === 'equip') { d.mix(x, cloth(d, k, 0.3, 1000), 0, 0.5); k.clack(x, 0.1, 1700 * m, 0.45, { tau: 0.007 }); k.clack(x, 0.19, 2500 * m, 0.55); thunk(0.185, 0.5) }
  // no silence at the end: cut where the sound is gone
  let e = x.length; while (e > 480 && Math.abs(x[e - 1]) < 2e-3) e--
  return d.fade(x.slice(0, e), 0.0003, 0.02)
}
export function casing(d, k, kind) {
  const { R } = d, x = d.buf(kind === 'shell' ? 0.4 : 0.55); let t = 0.001, g = 1, gap = R(0.1, 0.14)
  const m = kind === 'small' ? 1.25 : kind === 'big' ? 0.68 : 1, c = R(0.94, 1.07)
  for (let i = 0; i < 6; i++) {
    if (kind === 'shell') { d.modes(x, t, [[760 * c, 0.6, 0.008], [1330 * c, 0.5, 0.007], [2450 * c, 0.3, 0.005]], g); k.burst(x, t, { f: [['bp', 2000, 0.6]], tau: 0.003, g: g * 0.5 }) }
    else { d.modes(x, t, [[4150, 0.5, 0.036], [6730, 0.45, 0.03], [9120, 0.3, 0.02], [12400, 0.16, 0.012], [2280, 0.18, 0.018]].map(([f, a, u]) => [f * c * m * R(0.985, 1.015), a * R(0.5, 1), u / Math.sqrt(m)]), g); k.burst(x, t, { f: [['hp', 5000]], tau: 0.0012, g: g * 0.35 }) }
    t += gap; g *= R(0.42, 0.62); gap *= R(0.48, 0.7); if (gap < 0.012) gap = 0.012
  }
  return d.fade(x, 0.0002, 0.1)
}

// ---- bullets arriving ----
export function impact(d, k, s) {
  const { R } = d, x = d.buf(s === 'metal' ? 0.5 : s === 'glass' ? 0.6 : 0.36), tick = (f, g) => { d.blast(x, 0.0003, 0.00016, 0.55 * g); k.burst(x, 0.0003, { f: [['hp', f]], a: 0.0001, tau: 0.0022, g }) }
  if (s === 'concrete') { tick(2200, 0.9); k.burst(x, 0.0008, { f: [['bp', R(1300, 1900), 0.5]], tau: 0.012, g: 0.9 }); k.burst(x, 0.0008, { f: [['lp', 420]], tau: 0.02, g: 0.7 }); k.grains(x, 0.03, 0.27, 24, { f: [2200, 7000], g: 0.26 }) }
  if (s === 'metal') { const p = R(0.82, 1.3); tick(2600, 0.9); d.modes(x, 0.0005, [[318, 0.4, 0.06], [742, 0.5, 0.075], [1217, 0.5, 0.065], [1893, 0.45, 0.055], [2676, 0.4, 0.045], [3955, 0.3, 0.032], [5270, 0.22, 0.022], [7480, 0.12, 0.014]].map(([f, g, t]) => [f * p * R(0.97, 1.03), g * R(0.5, 1.1), t * R(0.7, 1.4)]), 0.62); k.burst(x, 0.0006, { f: [['bp', 900, 0.6]], tau: 0.009, g: 0.7 }) }
  if (s === 'wood') { tick(1500, 0.6); d.modes(x, 0.0005, [[236, 0.6, 0.022], [468, 0.55, 0.018], [890, 0.4, 0.012], [1540, 0.25, 0.008]].map(([f, g, t]) => [f * R(0.85, 1.2), g, t]), 0.9); k.burst(x, 0.0006, { f: [['bp', 1250, 0.6]], tau: 0.009, g: 0.75 }); k.grains(x, 0.012, 0.16, 13, { f: [1600, 4600], q: 2, g: 0.34 }) }
  if (s === 'dirt') { k.burst(x, 0.0004, { f: [['bp', 420, 0.4]], a: 0.0008, tau: 0.024, g: 1 }); d.drop(x, 0.0005, 160, 82, 0.012, 0.4, 0.001, 0.02); k.burst(x, 0.002, { f: [['bp', 2100, 0.5]], tau: 0.013, g: 0.5 }); k.grains(x, 0.05, 0.26, 26, { f: [900, 3600], g: 0.2 }) }
  if (s === 'sandbag') { k.burst(x, 0.0004, { f: [['bp', 300, 0.45]], a: 0.0008, tau: 0.03, g: 1 }); d.drop(x, 0.0005, 140, 78, 0.012, 0.45, 0.001, 0.026); k.swish(x, 0.01, [[0, 0], [0.02, 0.7], [0.12, 0.35], [0.33, 0]], { f: [['bp', 3600, 0.6]], g: 0.3 }) }
  if (s === 'water') { k.burst(x, 0.0004, { f: [['bp', 1500, 0.4]], tau: 0.01, g: 0.7 }); k.swish(x, 0.004, [[0, 0], [0.02, 1], [0.08, 0.5], [0.3, 0]], { g: 0.8, sweep: ['bp', (t) => 900 + 2400 * Math.min(1, t / 0.12), 0.7] }); d.drop(x, 0.002, 210, 480, 0.03, 0.6, 0.002, 0.026); for (let i = 0; i < 6; i++) k.bubble(x, R(0.04, 0.24), R(500, 1700), R(0.08, 0.22)) }
  if (s === 'glass') { tick(3200, 1); for (let i = 0; i < 26; i++) { const t = 0.001 + 0.42 * Math.pow(d.rng(), 2.2), f = R(2600, 9800); d.modes(x, t, [[f, 0.4, R(0.008, 0.035)], [f * 1.53, 0.2, R(0.005, 0.02)]], R(0.25, 0.8) * (1 - t)) } k.burst(x, 0.0006, { f: [['hp', 3500]], tau: 0.02, g: 0.55 }) }
  return d.fade(x, 0.0001, 0.12)
}
/** A bullet that tumbles away: a falling whine that flutters. */
export function ricochet(d, k) {
  const { R } = d, s = R(0.42, 0.7), x = d.buf(s), f0 = R(2700, 4300), f1 = f0 * R(0.32, 0.5), fl = R(34, 72), c = R(0.12, 0.25), f = (t) => f1 + (f0 - f1) * Math.exp(-t / c); let p = 0
  const n = d.sweepFilter(d.noise(s), 'bp', (t) => f(t), 14); d.norm(n, 0.8)
  for (let i = 0; i < x.length; i++) { const t = i / d.sr, w = 1 + 0.012 * Math.sin(6.283 * fl * t); p += 6.283 * f(t) * w / d.sr; x[i] = (Math.sin(p) * 0.5 + Math.sin(p * 2.01) * 0.12 + n[i] * 0.75) * (0.62 + 0.38 * Math.sin(6.283 * fl * t * (1 - t * 0.35))) }
  d.shape(x, [[0, 0], [0.012, 1], [s * 0.3, 0.6], [s, 0]])
  return x
}
export function whizz(d, k) {
  const { R } = d, x = d.buf(0.26), a = R(0.03, 0.05), hi = R(2600, 3600), lo = R(700, 1000)
  k.swish(x, 0, [[0, 0], [a, 1], [a + 0.05, 0.4], [0.25, 0]], { g: 1, sweep: ['bp', (t) => lo + (hi - lo) / (1 + Math.exp((t - a) / 0.012)), 1.6] })
  k.swish(x, 0, [[0, 0], [a, 1], [a + 0.03, 0.25], [0.2, 0]], { f: [['hp', 4200]], g: 0.3 })
  return x
}
/** A rifle bullet passing close: the small sonic boom, then the rush of air behind it. */
export function crack(d, k) {
  const { R } = d, x = d.buf(0.24); d.blast(x, 0.0004, R(0.00018, 0.00026), 1); d.blast(x, R(0.0022, 0.0032), 0.00022, -0.6)
  k.burst(x, 0.0005, { f: [['hp', 2400]], a: 0.0001, tau: 0.0032, g: 0.85 }); k.burst(x, 0.002, { f: [['bp', 1900, 0.6]], tau: 0.016, g: 0.3 }); d.mix(x, whizz(d, k), -0.028, 0.2)
  return d.fade(d.drive(x, 1.5), 0.0001, 0.06)
}
export function flesh(d, k) { const x = d.buf(0.2), { R } = d; d.drop(x, 0.0006, R(170, 215), 78, 0.01, 0.9, 0.001, 0.02); k.burst(x, 0.0006, { f: [['lp', 900]], a: 0.0006, tau: 0.011, g: 0.85 }); k.burst(x, 0.004, { f: [['bp', R(1500, 2300), 0.9]], a: 0.002, tau: 0.009, g: 0.35 }); k.burst(x, 0.001, { f: [['hp', 3000]], tau: 0.002, g: 0.25 }); return d.fade(x, 0.0003, 0.05) }
export function bodyfall(d, k) { const x = d.buf(0.7), { R } = d; for (const [t, g] of [[0.002, 0.8], [R(0.09, 0.14), 1], [R(0.24, 0.32), 0.4]]) { d.drop(x, t, 120, 66, 0.02, g * 0.5, 0.003, 0.034); k.burst(x, t, { f: [['bp', 340, 0.4]], a: 0.003, tau: 0.03, g: g * 0.85 }); d.mix(x, gear(d, k), t, g * 0.7) } k.clack(x, R(0.12, 0.2), 1500, 0.4, { tau: 0.01 }); k.clack(x, R(0.26, 0.36), 2100, 0.2); return d.fade(x, 0.001, 0.15) }
export function knife(d, k, hit) {
  const x = d.buf(0.34), { R } = d
  if (!hit) { k.swish(x, 0, [[0, 0], [0.075, 1], [0.13, 0.25], [0.24, 0]], { g: 1, sweep: ['bp', (t) => 700 + 2200 * Math.exp(-(((t - 0.075) / 0.05) ** 2)), 1.2] }); d.mix(x, cloth(d, k, 0.22, 800), 0, 0.25); return d.fade(x, 0.002, 0.05) }
  d.mix(x, flesh(d, k), 0, 1); k.swish(x, 0, [[0, 0], [0.012, 1], [0.05, 0.3], [0.16, 0]], { f: [['bp', 2600, 0.9]], g: 0.4 }); d.modes(x, 0.002, [[3400, 0.12, 0.05], [5150, 0.1, 0.04]], R(0.7, 1)); return d.fade(x, 0.0003, 0.05)
}
export function pin(d, k) { const x = d.buf(0.4); k.clack(x, 0.002, 3600, 0.8, { tau: 0.012, body: 0.1 }); k.swish(x, 0.01, [[0, 0], [0.03, 1], [0.06, 0]], { f: [['bp', 5200, 1.2]], g: 0.35 }); k.clack(x, 0.07, 5200, 0.5, { tau: 0.03, body: 0 }); k.clack(x, 0.19, 2300, 0.6, { tau: 0.012 }); return d.fade(x, 0.0003, 0.06) }
export function toss(d, k) { const x = d.buf(0.3); d.mix(x, cloth(d, k, 0.28, 850), 0, 0.8); k.swish(x, 0.03, [[0, 0], [0.07, 1], [0.2, 0]], { g: 0.6, sweep: ['bp', () => 900, 0.8] }); return x }
export function bounce(d, k, metal) { const x = d.buf(0.3), { R } = d, c = R(0.92, 1.08); d.modes(x, 0.0006, [[610 * c, 0.5, 0.016], [1480 * c, 0.5, 0.022], [2690 * c, 0.35, 0.018], [4310 * c, 0.2, 0.012]], 0.8); k.burst(x, 0.0006, { f: [['lp', 900]], tau: 0.009, g: 0.8 }); if (metal) d.modes(x, 0.001, plate(R, 1.2), 0.5); return d.fade(x, 0.0003, 0.08) }

// ---- voices ----
const VOWEL = { uh: [620, 1080, 2450, 3400], ah: [760, 1240, 2550, 3500], oo: [430, 900, 2300, 3300], eh: [560, 1650, 2500, 3500] }
export function grunt(d, k, kind, who = 0) {
  const { R } = d, base = [112, 128, 101, 139, 120][who % 5] * R(0.95, 1.06), size = [1, 1.05, 0.95, 1.08, 1][who % 5], dead = kind === 'death', s = dead ? R(0.6, 0.85) : R(0.18, 0.3), x = d.buf(s + 0.05)
  const [a, b] = dead ? [VOWEL.ah, VOWEL.oo] : [[VOWEL.uh, VOWEL.eh], [VOWEL.ah, VOWEL.uh], [VOWEL.eh, VOWEL.uh]][who % 3], up = R(1.35, 1.75)
  k.voice(x, 0, s, { f0: (u) => base * (dead ? up * (1 - u * 0.5) : 1 + (up - 1) * Math.exp(-(((u - 0.18) / 0.28) ** 2))), form: (u, i) => (a[i] + (b[i] - a[i]) * u) * size, env: dead ? [[0, 0], [0.05, 1], [0.35, 0.7], [0.75, 0.25], [1, 0]] : [[0, 0], [0.08, 1], [0.4, 0.6], [1, 0]], breath: dead ? 0.55 : 0.4, rough: 0.09 })
  k.swish(x, 0, [[0, 0], [0.02, 0.7], [s * 0.5, 0.35], [s, 0]], { f: [['bp', 1700, 0.5]], g: 0.1 })
  return d.fade(d.eq(x, 'hp', 110), 0.003, 0.05)
}
export function heartbeat(d, k) { const x = d.buf(0.5); for (const [t, g] of [[0.004, 1], [0.17, 0.62]]) { d.drop(x, t, 118, 56, 0.02, g, 0.006, 0.045, 0.01, 2.2); k.burst(x, t, { f: [['lp', 190]], a: 0.006, tau: 0.028, g: g * 0.4 }) } return d.fade(x, 0.001, 0.12) }
