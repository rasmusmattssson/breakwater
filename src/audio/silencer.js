// A shot through a silencer: the crack is gone, what is left is a soft cough of gas, a low push and the gun's own moving parts, which you
// suddenly hear. Made from the numbers of the gun's normal shot in guns.js, so every gun keeps its own voice.
export function quietShot(d, k, g) {
  const { R } = d, j = (v, a = 0.06) => v * (1 + R(-a, a)), len = Math.min(0.34, g.len), x = d.buf(len), y = d.buf(len)
  // gas leaving the can through its chambers: three soft puffs right behind each other
  for (const [t, a] of [[0.0006, 1], [0.0052, 0.55], [0.0118, 0.3]]) k.burst(x, j(t, 0.1), { f: [['bp', j(g.mid[0] * 0.85), 0.6]], a: 0.0014, tau: j(g.mid[1] * 0.8, 0.12), g: 0.8 * a })
  k.burst(x, 0.0008, { f: [['bp', j(g.grit[0] * 1.3), 0.5]], a: 0.0022, tau: j(g.grit[1] * 0.75, 0.15), g: 0.34 })
  k.burst(x, 0.002, { f: [['hp', 5200]], a: 0.006, tau: j(0.02, 0.2), g: 0.07 })
  d.eq(x, 'lp', 3400, 0.7)
  d.drop(y, 0.0006, j(g.thump[0] * 0.92), j(g.thump[1], 0.05), g.thump[2], 0.75, 0.002, j(g.thump[4] * 0.6, 0.1)); d.norm(y, 1); d.drive(y, 1.3)
  d.norm(x, 1); for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.78 + y[i] * 0.5
  d.norm(x, 1); d.drive(x, 1.25)
  // bolt or slide going back and home again; a bolt-action gun has only its firing pin
  const mech = g.mech.length ? g.mech : [[0.0012, 0.12, 3100]]
  for (const [t, a, f] of mech) { k.clack(x, j(t, 0.05), j(f, 0.05), Math.min(0.5, a * 1.9) * R(0.85, 1.15), { tau: 0.009 }); k.burst(x, j(t), { f: [['bp', f * 1.8, 0.8]], a: 0.003, tau: 0.009, g: a * 0.6 }) }
  return d.fade(x, 0.0004, 0.08)
}
/** What little comes back from the walls. */
export const quietTail = (d, k, g) => { const x = quietShot(d, k, { ...g, mech: [] }); d.eq(x, 'lp', 1500, 0.7); return k.port(x, Math.min(1.1, g.tail.s * 0.55), { t60: g.tail.t60 * 0.5, bright: 1500 }) }
