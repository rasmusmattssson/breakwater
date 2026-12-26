import { part } from './foley.js'

// The Bellringer being handled: heavy pressed steel, a belt of brass, and the sleigh bells on its side that answer every knock.
/** The strap of bells, knocked once. g: how hard. */
function jingle(d, x, t, g, n = 9) {
  const { R } = d
  for (let i = 0; i < n; i++) { const f = 2900 * 2 ** (R(0, 11) / 12), at = t + R(0, 0.012) + 0.07 * (i / n) ** 1.6, a = g * R(0.35, 1) * (1 - 0.5 * i / n); d.modes(x, at, [[f, 0.5, 0.055], [f * 1.51, 0.32, 0.036], [f * 2.03, 0.2, 0.022]], a) }
}
/** Rounds and links running over an edge, one after the other. */
function run(d, k, x, t, s, n, g) {
  const { R } = d
  for (let i = 0; i < n; i++) { const at = t + s * (i + R(-0.25, 0.25)) / n, a = g * R(0.5, 1); k.clack(x, Math.max(0, at), R(3300, 4400), a * 0.6, { tau: 0.003, ring: 0.5, body: 0.3 }); d.modes(x, Math.max(0, at + 0.001), [[R(4100, 5300), 0.4, 0.012], [R(6400, 7600), 0.2, 0.008]], a * 0.5) }
}
export function lmgPart(d, k, what) {
  const { R } = d, x = d.buf(0.75), mix = (id, w, t, g) => d.mix(x, part(d, k, id, w), t, g)
  const slam = (t, g) => { d.drop(x, t, 170, 78, 0.012, 0.8 * g, 0.0008, 0.03); k.burst(x, t, { f: [['bp', 460, 0.6]], tau: 0.014, g: 0.7 * g }); k.clack(x, t, 1150, g, { tau: 0.011, body: 0.7 }); k.clack(x, t + 0.013, 2300, 0.45 * g) }
  if (what === 'open') { k.clack(x, 0.002, 2400, 0.75, { tau: 0.005 }); k.clack(x, 0.03, 1700, 0.5); k.swish(x, 0.05, [[0, 0], [0.05, 0.5], [0.15, 0.7], [0.18, 0]], { g: 0.22, sweep: ['bp', (u) => 900 + u * 5200, 1.4] }); k.clack(x, 0.225, 1300, 0.55, { tau: 0.009 }); jingle(d, x, 0.03, 0.10) }
  if (what === 'close') { slam(0.002, 1); k.clack(x, 0.05, 2700, 0.4); jingle(d, x, 0.006, 0.26, 14) }
  if (what === 'beltout') { run(d, k, x, 0, 0.26, 9, 0.5) }
  if (what === 'belt') { run(d, k, x, 0, 0.17, 7, 0.6); k.clack(x, 0.18, 1900, 0.75, { tau: 0.007 }); k.clack(x, 0.205, 3000, 0.4) }
  if (what === 'magout') { mix('sniper', 'magout', 0, 0.8); k.clack(x, 0.09, 900, 0.5, { tau: 0.012, body: 0.9 }); run(d, k, x, 0.1, 0.2, 5, 0.22); jingle(d, x, 0.02, 0.08) }
  if (what === 'magin') { slam(0.05, 0.8); k.clack(x, 0.12, 1900, 0.55); run(d, k, x, 0.07, 0.16, 5, 0.25); jingle(d, x, 0.055, 0.16) }
  if (what === 'bolt') { mix('sniper', 'bolt', 0, 1); jingle(d, x, 0.12, 0.08) }
  if (what === 'dry') { mix('ar', 'dry', 0, 1); k.clack(x, 0.002, 1400, 0.5, { tau: 0.008 }) }
  if (what === 'equip') { mix('sniper', 'equip', 0, 0.9); run(d, k, x, 0.12, 0.22, 6, 0.25); jingle(d, x, 0.09, 0.22, 12); jingle(d, x, 0.24 + R(-0.02, 0.02), 0.1, 7) }
  let e = x.length; while (e > 480 && Math.abs(x[e - 1]) < 2e-3) e--
  return d.fade(x.slice(0, e), 0.0003, 0.03)
}
