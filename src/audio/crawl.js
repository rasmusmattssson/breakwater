import { cloth, gear } from './foley.js'
import { snowLand } from './snow.js'

// On the ground: a jacket and two legs dragged along, one pull after another, and a body that lies down and gets up again.
const SKIN = { // what the ground does under the drag: noise from .. to (Hz), grains between, and how much of them
  concrete: { a: 1500, b: 820, grit: [1700, 6200], n: 34, g: 0.30, low: 0.5 }, wood: { a: 1050, b: 620, grit: [900, 3200], n: 12, g: 0.16, low: 0.9 },
  metal: { a: 1900, b: 1150, grit: [2400, 6800], n: 10, g: 0.14, low: 0.4 }, dirt: { a: 900, b: 480, grit: [900, 3600], n: 30, g: 0.24, low: 0.8 },
}
/** One pull. The elbow comes down, the weight goes over it, the body is hauled after and comes to rest. */
export function drag(d, k, ground) {
  const { R } = d, s = 0.62, x = d.buf(s), snow = ground === 'snow', S = SKIN[ground] || SKIN.concrete
  d.drop(x, 0.002, R(120, 145), 72, 0.014, 0.42, 0.002, 0.026); k.burst(x, 0.002, { f: [['bp', snow ? 420 : 620, 0.6]], a: 0.002, tau: 0.014, g: 0.5 })
  const env = [[0, 0], [0.05, 0.25], [R(0.13, 0.17), 1], [0.32, 0.6], [0.46, 0.18], [s - 0.02, 0]]
  if (snow) { // powder pushed aside, packed snow under the chest that creaks as it gives
    k.swish(x, 0.02, env.map(([t, g]) => [t * 0.95, g]), { g: 0.55, sweep: ['bp', (t) => 3300 - 1900 * t, 0.55] }); k.swish(x, 0.02, env.map(([t, g]) => [t * 0.95, g]), { g: 0.5, pink: true, sweep: ['bp', (t) => 620 - 260 * t, 0.6] })
    k.grains(x, 0.05, 0.42, 90, { f: [1500, 5600], tau: [0.0005, 0.0018], g: 0.34 })
    let t = R(0.1, 0.14); const f = R(150, 200); while (t < 0.34) { const u = (t - 0.1) / 0.24; d.modes(x, t, [[R(1150, 1400), 0.6, 0.0026], [620, 0.4, 0.004]], 0.10 * Math.sin(Math.PI * Math.max(0, Math.min(1, u))) * R(0.5, 1.1)); t += R(0.86, 1.18) / f }
  } else {
    k.swish(x, 0.01, env, { g: 0.6, sweep: ['bp', (t) => S.a + (S.b - S.a) * t / s, 0.6] }); k.swish(x, 0.01, env, { g: 0.45 * S.low, pink: true, f: [['lp', 420]] }); k.grains(x, 0.06, 0.4, S.n, { f: S.grit, g: S.g })
    if (ground === 'metal') d.modes(x, R(0.004, 0.02), [[92, 0.4, 0.10], [171, 0.4, 0.09], [268, 0.3, 0.06], [612, 0.14, 0.03]].map(([f, g, t]) => [f * R(0.94, 1.06), g, t]), 0.42)
    if (ground === 'wood' && R(0, 1) > 0.4) d.modes(x, R(0.1, 0.2), [[R(310, 380), 0.3, 0.02], [R(640, 760), 0.2, 0.014]], 0.3) // a board gives
  }
  d.mix(x, cloth(d, k, 0.44, 1250), 0.03, 0.55); d.mix(x, gear(d, k), R(0.14, 0.24), 0.26); return d.fade(x, 0.0006, 0.1)
}
/** Lying down: jacket and straps, the hands, and the chest last. */
export function belly(d, k, snow) {
  const { R } = d, x = d.buf(0.7); if (snow) d.mix(x, snowLand(d, k), 0, 0.7)
  d.drop(x, 0.002, 112, 58, 0.024, 0.55, 0.004, 0.05); k.burst(x, 0.002, { f: [['lp', 460, 0.7]], a: 0.004, tau: 0.04, g: 0.7 }); k.burst(x, R(0.06, 0.09), { f: [['bp', 380, 0.5]], a: 0.003, tau: 0.03, g: 0.4 })
  d.mix(x, cloth(d, k, 0.4, 1000), 0.02, 0.6); d.mix(x, gear(d, k), 0.03, 0.55); return d.fade(x, 0.0006, 0.14)
}
/** The jacket and everything that hangs on it, on the way down or up. */
export function rustle(d, k) { const { R } = d, x = d.buf(0.75); d.mix(x, cloth(d, k, 0.5, 1150), 0, 0.8); d.mix(x, cloth(d, k, 0.36, 1500), R(0.24, 0.34), 0.6); d.mix(x, gear(d, k), R(0.05, 0.12), 0.7); d.mix(x, gear(d, k), R(0.34, 0.42), 0.4); return d.fade(x, 0.002, 0.12) }

export function addCrawl(add) {
  add('crawl.snow', -23, 5, (d, k) => drag(d, k, 'snow')); for (const s of Object.keys(SKIN)) add(`crawl.${s}`, -25, 4, (d, k) => drag(d, k, s))
  add('lie.snow', -20, 2, (d, k) => belly(d, k, true)); add('lie', -21, 2, (d, k) => belly(d, k, false)); add('lie.rustle', -28, 3, rustle)
}
/** Puts the sounds to what happens. Called once by events.js, which lends its tools. */
export function wireCrawl(ctx, on, { desk, shift, at, ear, snowy, floor, wall, body }) {
  const p = new ctx.THREE.Vector3(), skin = (a, s) => (snowy(a.position) ? 'snow' : SKIN[floor(s)] ? floor(s) : 'concrete')
  on('crawl', ({ actor, surface }) => {
    const M = desk(), me = ctx.player?.actor, foe = actor.team !== me?.team, name = `crawl.${skin(actor, surface)}`
    if (actor.isPlayer) { const o = shift(M.order(name, 'flat', 2.5), 0.07, 1.2); o.gain *= 0.62; M.play(); return }
    p.copy(actor.position); const d = p.distanceTo(ear); if (d > (foe ? 11 : 7)) return // hardly anybody hears this
    const o = at(shift(M.order(name, foe ? 'near' : 'wide', 2), 0.07, 1.2), p); o.ref = 1.8; o.roll = 1.3; o.gain *= foe ? 0.8 : 0.4; wall(o, p.setY(p.y + 0.4), 900, 0.6); M.play()
  })
  on('lie', ({ actor, phase, from, surface }) => {
    if (phase === 'down' || phase === 'up') body(actor, 'lie.rustle', from === 'run' ? 1 : 0.8, 2)
    else if (phase === 'hands') { const s = snowy(actor.position); body(actor, s ? 'step.snow' : `step.${floor(surface)}`, 0.24, 2) }
    else if (phase === 'belly') { const s = snowy(actor.position), hard = from === 'run' || from === 'fall'; body(actor, s ? 'lie.snow' : 'lie', hard ? 1 : 0.55, 4); if (from === 'run') { const v = body(actor, s ? 'slide.snow' : surface === 'metal' ? 'slide.metal' : 'slide', 0.4, 3); if (v) v.key = -2 } }
  })
}
