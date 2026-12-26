// Gunshots. Every shot is layered: pressure wave, crack, body, thump, moving parts. The port's answer is a separate stereo tail,
// and what you hear from across the map is its own dull sound, not a quiet copy.
//        push: length of the pressure wave; snap, hiss, grit, mid, low: [frequency, decay, gain, Q]; thump: [from Hz, to Hz, glide, gain, decay]
//        mix: [lower half, upper half]
//        mech: [time, gain, frequency] bolt or slide; far: [cutoff, thump gain, length]
export const GUNS = {
  ar: { len: 0.42, push: [0.00026, 0.95], snap: [2700, 0.0075, 0.9], hiss: [6800, 0.014, 0.34], grit: [1750, 0.036, 0.34], mid: [640, 0.026, 0.85, 0.6], low: [245, 0.036, 0.8, 0.7], thump: [185, 62, 0.014, 0.75, 0.036], mix: [0.46, 1], drive: 2.4, mech: [[0.031, 0.15, 2350], [0.066, 0.2, 1720]], tail: { s: 1.7, t60: 1.25, bright: 3000 }, far: [1250, 0.45, 1.5] },
  smg: { len: 0.3, push: [0.00016, 0.6], snap: [3500, 0.0046, 0.6], hiss: [7600, 0.008, 0.22], grit: [2500, 0.02, 0.24], mid: [1080, 0.016, 0.95, 0.8], low: [410, 0.022, 0.8, 0.8], thump: [240, 96, 0.011, 0.5, 0.02], mix: [0.44, 0.95], drive: 1.9, mech: [[0.019, 0.26, 2950], [0.043, 0.3, 2150]], tail: { s: 1.1, t60: 0.8, bright: 3400 }, far: [1500, 0.25, 1.0] },
  shotgun: { len: 0.7, push: [0.0008, 1], snap: [1650, 0.013, 0.85], hiss: [5200, 0.034, 0.36], grit: [1150, 0.07, 0.5], mid: [390, 0.05, 1, 0.5], low: [150, 0.075, 0.9, 0.6], thump: [125, 40, 0.03, 0.9, 0.09], mix: [0.55, 1], punch: 1.3, drive: 2.6, mech: [], tail: { s: 2.3, t60: 1.75, bright: 2100 }, far: [820, 0.7, 2.0] },
  sniper: { len: 0.75, push: [0.0004, 1.1], snap: [3300, 0.011, 1], hiss: [7200, 0.032, 0.5], grit: [2100, 0.06, 0.42], mid: [520, 0.04, 0.95, 0.5], low: [185, 0.066, 0.9, 0.6], thump: [155, 46, 0.026, 0.9, 0.08], mix: [0.46, 1], punch: 1.3, drive: 2.4, mech: [], second: 0.0031, tail: { s: 3.2, t60: 2.4, bright: 4200 }, far: [1050, 0.6, 2.6] },
  dmr: { len: 0.55, push: [0.00032, 1.05], snap: [3000, 0.0092, 0.95], hiss: [7000, 0.022, 0.42], grit: [1900, 0.047, 0.38], mid: [570, 0.033, 0.9, 0.55], low: [212, 0.05, 0.85, 0.65], thump: [168, 52, 0.02, 0.82, 0.056], mix: [0.47, 1], punch: 1.2, drive: 2.4, mech: [[0.036, 0.17, 2050], [0.079, 0.22, 1480]], tail: { s: 2.4, t60: 1.8, bright: 3600 }, far: [1150, 0.52, 2.0] },
  lmg: { len: 0.46, push: [0.0003, 1], snap: [2350, 0.0085, 0.85], hiss: [6300, 0.017, 0.34], grit: [1500, 0.042, 0.4], mid: [540, 0.03, 0.9, 0.55], low: [205, 0.044, 0.9, 0.65], thump: [162, 54, 0.017, 0.85, 0.046], mix: [0.5, 1], punch: 1.15, drive: 2.6, mech: [[0.03, 0.24, 1700], [0.052, 0.13, 3600], [0.07, 0.27, 1250]], tail: { s: 1.9, t60: 1.4, bright: 2900 }, far: [980, 0.6, 1.8] },
  revolver: { len: 0.56, push: [0.00036, 1.1], snap: [2500, 0.0088, 0.95], hiss: [6300, 0.024, 0.42], grit: [1420, 0.054, 0.45], mid: [560, 0.038, 1, 0.5], low: [205, 0.056, 0.95, 0.6], thump: [178, 46, 0.022, 0.95, 0.064], mix: [0.52, 1], punch: 1.3, drive: 2.5, mech: [], tail: { s: 2.3, t60: 1.75, bright: 2900 }, far: [1060, 0.6, 1.9] },
  pistol: { len: 0.32, push: [0.0002, 0.8], snap: [3000, 0.0055, 0.85], hiss: [7000, 0.009, 0.27], grit: [2100, 0.024, 0.3], mid: [1250, 0.015, 0.9, 0.7], low: [470, 0.024, 0.85, 0.8], thump: [280, 104, 0.012, 0.6, 0.024], mix: [0.46, 1], drive: 2.2, mech: [[0.026, 0.15, 3300], [0.051, 0.18, 2500]], tail: { s: 1.3, t60: 0.95, bright: 3300 }, far: [1450, 0.3, 1.15] },
}
export function shot(d, k, g) {
  const { R } = d, j = (v, a = 0.06) => v * (1 + R(-a, a)), x = d.buf(g.len), y = d.buf(g.len)
  // upper half: pressure wave, crack, grit and the bark of the barrel
  d.blast(x, 0.0005, j(g.push[0]), g.push[1])
  if (g.second) { d.blast(x, 0.0005 + g.second, g.push[0] * 0.8, g.push[1] * 0.75); k.burst(x, 0.0005 + g.second, { f: [['hp', 2600]], tau: 0.003, g: 0.7 }) }
  k.burst(x, 0.0004, { f: [['hp', j(g.snap[0]) * 0.55], ['peak', j(g.snap[0]), 1, 6]], a: 0.0001, tau: j(g.snap[1], 0.12), g: g.snap[2] })
  k.burst(x, 0.0008, { f: [['hp', g.hiss[0]]], a: 0.0006, tau: j(g.hiss[1], 0.15), g: g.hiss[2] })
  k.burst(x, 0.0008, { f: [['bp', j(g.grit[0]), 0.45]], a: 0.001, tau: j(g.grit[1], 0.12), g: g.grit[2] })
  k.burst(x, 0.0006, { f: [['bp', j(g.mid[0]), g.mid[3]]], a: 0.0004, tau: j(g.mid[1], 0.1), g: g.mid[2] })
  // the ground and the shooter's own body answer within a few milliseconds
  const dry = d.eq(Float32Array.from(x), 'lp', 2600); for (const [t, a] of [[0.0047, 0.34], [0.0109, 0.24], [0.0193, 0.17], [0.0305, 0.11]]) d.mix(x, dry, j(t, 0.1), a)
  d.norm(x, 1); d.drive(x, 1.9)
  // lower half, driven on its own so that it does not swallow the crack
  k.burst(y, 0.0006, { f: [['bp', j(g.low[0]), g.low[3]]], a: 0.0006, tau: j(g.low[1], 0.1), g: g.low[2] })
  d.drop(y, 0.0004, j(g.thump[0]), j(g.thump[1], 0.04), g.thump[2], g.thump[3], 0.0012, j(g.thump[4], 0.08)); d.norm(y, 1); d.drive(y, g.drive)
  for (let i = 0; i < x.length; i++) x[i] = x[i] * g.mix[1] + y[i] * g.mix[0]
  d.punch(x, g.punch || 1.1, g.second ? 0.005 : 0.0036); d.norm(x, 1); d.drive(x, 1.1)
  for (const [t, a, f] of g.mech) { k.clack(x, j(t, 0.05), j(f, 0.05), a * R(0.8, 1.15), { tau: 0.007 }); k.burst(x, j(t), { f: [['bp', f * 1.9, 0.8]], a: 0.004, tau: 0.008, g: a * 0.4 }) }
  return d.fade(x, 0.0001, 0.08)
}
export const tail = (d, k, g) => { const x = shot(d, k, { ...g, mech: [], mix: [g.mix[0] * 0.75, 1] }); return k.port(x, g.tail.s, { t60: g.tail.t60, bright: g.tail.bright }) }
export function far(d, k, g) {
  const { R } = d, [cut, low, s] = g.far, x = d.buf(s), y = shot(d, k, { ...g, mech: [], mix: [0.6, 1] })
  for (let i = 0; i < 2; i++) d.eq(y, 'lp', cut, 0.75)
  d.norm(y, 1); d.drop(y, 0.001, g.thump[0] * 0.8, g.thump[1], 0.03, low * 0.7, 0.004, g.thump[4] * 1.5)
  d.shape(y, [[0, 0.15], [0.006, 1], [g.len, 1]])                     // the edge is gone at a distance
  // the sound arrives over the roofs and around the stacks in a smear, then the far side of the harbour answers
  for (const [t, a] of [[0, 1], [0.013, 0.5], [0.027, 0.42], [0.052, 0.3], [0.081, 0.3], [0.13, 0.2], [0.21, 0.13]]) d.mix(x, y, t * R(0.85, 1.15), a * R(0.8, 1.1))
  const [l, r] = d.space(y, { t60: 0.5 + s * 0.55, size: 2.6, damp: cut * 0.8, pre: 0.02, tail: Math.max(0.1, s - g.len), lowcut: 45 })
  for (let i = 0; i < x.length; i++) x[i] += (l[i] + r[i]) * 0.55
  d.mix(x, d.eq(Float32Array.from(y), 'lp', cut * 0.5), R(0.44, 0.52), 0.14)
  return d.fade(d.eq(x, 'hp', 62), 0.001, s * 0.4)
}
