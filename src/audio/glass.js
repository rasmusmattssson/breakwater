import { createChimes } from './chimes.js'

// Window panes: the crack, what falls out of the frame, and what comes down on the ground a moment later. And bullets that come out of a wall near you.
/** A pane goes. size 1: one between the bars of a window; 1.8: a roof light. */
export function paneBreak(d, k, size = 1) {
  const c = createChimes(d, k), { R } = d, x = d.buf(0.7 + size * 0.5)
  k.burst(x, 0.001, { f: [['hp', 3800 / size]], a: 0.0001, tau: 0.004, g: 0.9 }); d.drop(x, 0.001, 420 / size, 190 / size, 0.008, 0.45, 0.0006, 0.016); d.modes(x, 0.001, [[R(520, 640) / size, 0.4, 0.02], [R(1150, 1400) / size, 0.3, 0.014]], 0.6) // the pane gives way
  c.shatter(x, 0.004, { size: 1.1 * size, g: 0.95, dur: 0.32 + 0.25 * size, n: Math.round(46 * size) }); c.shatter(x, R(0.05, 0.09), { size: 0.8 * size, g: 0.32, dur: 0.4, n: 24 })
  return d.fade(x, 0.0002, 0.25)
}
/** Shards come down on something hard. */
export function paneLand(d, k) {
  const c = createChimes(d, k), { R } = d, x = d.buf(1.1)
  for (let i = 0; i < 6; i++) c.shatter(x, 0.004 + R(0, 0.34) * (i / 6 + 0.2), { size: R(0.6, 1.1), g: R(0.25, 0.7) * (1 - i * 0.08), dur: R(0.12, 0.3), n: 12 })
  return d.fade(x, 0.0004, 0.3)
}

/** Puts the sounds to what happens. Called once by events.js, which lends its tools. */
export function wireGlass(ctx, on, { desk, shift, at, ear, air, wall, snowy, SOUND }) {
  const p = new ctx.THREE.Vector3()
  let last = -9, n = 0, cameOut = -9
  on('glass:break', ({ pane, point, force = 1 }) => {
    const t = ctx.time.now, M = desk(), d = point.distanceTo(ear), h = [pane.half.x, pane.half.y, pane.half.z].sort((a, b) => b - a), area = 4 * h[0] * h[1], big = area > 1.2
    if (t - last > 0.06) { last = t; n = 0 } if (++n > 3) return // a whole window at once: three are enough, the blast does the rest
    const o = at(shift(M.order(big ? 'pane.big' : 'pane', d < 9 ? 'near' : 'wide', 4.2), 0.06, 1.5), point); o.rate *= Math.min(1.15, Math.max(0.85, (0.5 / area) ** 0.12)); o.ref = big ? 6.5 : 5; o.roll = 0.95; o.gain *= (n === 1 ? 1 : 0.6) * Math.min(1.25, 0.75 + force * 0.25); o.delay = d / SOUND + (n - 1) * 0.02; o.lp = air(d * 1.2); o.send = 0.5; wall(o, p.copy(point), 1500, 0.6); M.play()
    if (n > 2 || d > 34) return
    const g = ctx.physics.groundAt(point.x + (point.x > pane.center.x ? 0.4 : -0.4), point.z, point.y - 0.2, 20), fall = g ? point.y - g.y : 2; if (g) p.set(point.x, g.y + 0.05, point.z); else p.copy(point)
    const soft = g && snowy(p), l = at(shift(M.order('pane.land', 'wide', 2), 0.08, 2), p); l.ref = 3; l.roll = 1; l.delay = d / SOUND + Math.sqrt(2 * Math.max(0.1, fall) / 13); l.lp = soft ? 2600 : air(d * 1.3); if (soft) l.gain *= 0.3; l.send = 0.35; wall(l, p, 1100, 0.5); M.play()
  })
  // a bullet comes out of the thing beside you: what splinters there, quieter than where it went in
  on('impact:out', ({ point, surface, shooter }) => {
    const t = ctx.time.now, d = point.distanceTo(ear); if (d > 16 || t - cameOut < 0.05) return; cameOut = t
    const M = desk(), name = `hit.${surface}`, o = at(shift(M.order(M.sounds.has(name) ? name : 'hit.wood', d < 7 && !shooter?.isPlayer ? 'near' : 'wide', 2), 0.08, 2), point); o.rate *= 1.18; o.ref = 2.2; o.roll = 1.1; o.gain *= 0.55; o.delay = d / SOUND; o.lp = air(d * 1.3); o.send = 0.3; M.play()
  })
}
