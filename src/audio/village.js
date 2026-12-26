import { createChimes } from './chimes.js'

// The bell in the church tower. It is hit (world/village-live.js says 'bell:toll' with a strength, 0 to 1) and is heard over the whole map.

/** A bronze bell as wide as a chest: the hard clank, the strike note, and a hum an octave below that hangs in the air for seconds. */
export function toll(d, k, v = 0) {
  const s = 9, x = d.buf(s), f = [349.2, 350.4][v % 2], c = createChimes(d, k)
  c.church(x, 0.004, f, 1, 1.05)
  d.modes(x, 0.004, [[f * 2.66, 0.10, 0.5], [f * 3.36, 0.09, 0.30], [f * 4.62, 0.07, 0.20], [f * 6.27, 0.06, 0.12], [f * 7.9, 0.05, 0.07], [f * 9.4, 0.035, 0.05]], 0.5)
  k.burst(x, 0.002, { f: [['bp', 2600, 0.6]], a: 0.0002, tau: 0.006, g: 0.34 }); d.drop(x, 0.002, 190, 120, 0.02, 0.18, 0.001, 0.05)
  const [l, r] = d.space(x, { t60: 2.6, size: 2.4, damp: 2100, tail: 0.6, lowcut: 90 }); for (let i = 0; i < x.length; i++) x[i] = x[i] * 0.8 + (l[i] + r[i]) * 0.22
  return d.fade(x, 0.0005, 2.6)
}

export function addVillage(add) { add('bell.toll', -8, 2, toll, { rate: 32000, late: true }) }

export function wireVillage(ctx, on, { desk, at, ear, wall, SOUND }) {
  const p = new ctx.THREE.Vector3()
  on('bell:toll', ({ position, strength = 1 }) => {
    const M = desk(), d = p.copy(position).distanceTo(ear), o = at(M.order('bell.toll', 'wide', 6), p)
    o.ref = 26; o.roll = 0.55; o.gain *= 0.25 + 0.75 * strength; o.delay = d / SOUND; o.lp = 900 + 17000 * Math.exp(-d / 60) * (0.35 + 0.65 * strength); o.send = 0.3; if (d > 6) wall(o, p, 2600, 0.8); M.play() // a tower carries: rolled off far less than a shot
  })
}
