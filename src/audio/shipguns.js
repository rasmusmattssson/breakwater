import { hz } from './score.js'
import { createChimes } from './chimes.js'

// The warship's guns: motors that turn the turrets, the shot from near and far, a heavy shell coming down, the horn that warns everybody
// and the bell that says they are loaded. All computed, like everything else here. The blast on the ground is blasts.js.
const TURN = 1.5, FALL = 1.5

/** A long barrel fires: the crack of the shock, a wall of low pressure, and the steel of the ship that answers. */
export function cannon(d, k) {
  const { R } = d, s = 2.2, x = d.buf(s), y = d.buf(s)
  d.blast(x, 0.0006, 0.004, 1); k.burst(x, 0.0008, { f: [['hp', 1200]], a: 0.0002, tau: 0.03, g: 0.85 }); k.burst(x, 0.001, { f: [['bp', 720, 0.4]], a: 0.001, tau: 0.12, g: 1 }); k.burst(x, 0.001, { f: [['bp', 260, 0.4]], a: 0.002, tau: 0.2, g: 1 })
  const roar = d.eq(d.eq(d.pink(s), 'lp', 1500), 'hp', 90), wob = d.eq(d.noise(s), 'lp', 17); d.norm(wob, 1); d.norm(roar, 1); for (let i = 0; i < roar.length; i++) roar[i] *= 0.6 + 0.7 * wob[i]
  d.mix(x, d.env(roar, 0.01, 0.46), 0.004, 0.9); d.norm(x, 1); d.drive(x, 3)
  k.burst(y, 0.002, { f: [['lp', 130, 0.8]], a: 0.005, tau: 0.36, g: 0.8 }); d.drop(y, 0.001, 92, 27, 0.12, 1, 0.003, 0.46, 0.05, 1.6); d.norm(y, 1); d.drive(y, 3)
  for (let i = 0; i < x.length; i++) x[i] = (x[i] + y[i] * 0.7) * (0.4 + 0.6 * Math.exp(-i / d.sr / 0.3))
  d.modes(x, 0.01, [[71, 0.5, 0.5], [118, 0.35, 0.42], [203, 0.24, 0.3], [347, 0.14, 0.22], [589, 0.07, 0.15]].map(([f, g, t]) => [f * R(0.98, 1.02), g, t]), 0.3)
  d.punch(x, 1.3, 0.012); d.norm(x, 1); d.drive(x, 1.3); return d.fade(x, 0.0001, 0.5)
}
/** Thunder that rolls over the water and comes back from the town. */
export function cannonTail(d, k) {
  const s = 5.4, x = d.eq(cannon(d, k), 'lp', 900), out = k.port(x, s, { t60: 4.2, bright: 1200, wash: 1, slap: 0.8, size: 3.2, pre: 0.05 })
  for (const c of [0, 1]) { const r = d.eq(d.eq(d.pink(s), 'lp', 170), 'hp', 42), w = d.eq(d.noise(s), 'lp', 5); d.norm(r, 1); d.norm(w, 1); for (let i = 0; i < r.length; i++) r[i] *= 0.6 + 0.5 * w[i]; d.shape(r, [[0, 0], [0.25, 1], [1.4, 0.6], [2.6, 0.45], [s, 0]]); d.mix(out[c], r, 0, 0.5 * d.peak(out[c])) }
  return out.map((c) => d.fade(c, 0.002, s * 0.4))
}
/** A heavy shell comes down: a freight train under a whistle that falls. Ends when it lands. */
export function shellFall(d, k, v = 0) {
  const s = FALL + 0.06, x = d.buf(s), f0 = [1480, 1290, 1390][v % 3], f = (t) => f0 * (1.18 - 0.6 * (t / FALL) ** 1.5), up = [[0, 0], [FALL * 0.4, 0.16], [FALL * 0.8, 0.55], [FALL, 1], [FALL + 0.03, 0], [s, 0]]
  d.mix(x, d.shape(d.tone(s, (t) => f(t) * (1 + 0.012 * Math.sin(t * 71)), [1, 0.24, 0.1]), up), 0, 0.42)
  k.swish(x, 0, up, { g: 0.62, sweep: ['bp', (t) => f(t) * 0.95, 2.2] }); k.swish(x, 0, up, { f: [['lp', 420, 0.7], ['hp', 60]], g: 0.95, pink: true })
  const flutter = d.eq(d.noise(s), 'lp', 32); d.norm(flutter, 1); for (let i = 0; i < x.length; i++) x[i] *= 0.8 + 0.35 * flutter[i]; return x
}
/** The turrets turn: a motor that gets up to speed, gears underneath, and the clank with which it stops. */
export function turret(d, k) {
  const { R } = d, s = TURN + 0.8, x = d.buf(s), rise = (t) => Math.min(1, t / 0.28) * (t > TURN - 0.16 ? Math.max(0, 1 - (t - TURN + 0.16) / 0.2) : 1), env = [[0, 0], [0.1, 0.8], [0.3, 1], [TURN - 0.15, 0.9], [TURN + 0.06, 0], [s, 0]]
  for (const [m, g, w] of [[1, 0.5, 0.3], [2.02, 0.26, 0.2], [5.9, 0.12, 0.1]]) d.mix(x, d.shape(d.saw(s, (t) => (34 + 52 * rise(t)) * m, w), env), 0, g)
  d.eq(x, 'lp', 1500); k.swish(x, 0, env, { f: [['bp', 480, 0.8]], g: 0.3, pink: true }); for (let t = 0.12; t < TURN - 0.1; t += R(0.05, 0.062)) k.clack(x, t, R(620, 760), 0.13, { tau: 0.006, tick: 0.4 })
  k.clack(x, TURN, 420, 0.9, { tau: 0.02 }); d.modes(x, TURN + 0.004, [[83, 0.6, 0.18], [139, 0.5, 0.2], [264, 0.3, 0.14], [521, 0.16, 0.08]], 0.7); return d.fade(x, 0.002, 0.2)
}
/** The ship's horn, twice and short: everybody on the map knows that something is coming. */
export function warning(d, k) {
  const s = 1.5, x = d.buf(s); for (const [t, n] of [[0, 0.34], [0.5, 0.62]]) for (const [f, g] of [[hz(40), 0.5], [hz(47), 0.36], [hz(52), 0.2]]) k.note(x, t, f, n, { g, voices: 3, detune: 0.004, cut: [240, 1500, 1100], a: 0.05, rel: 0.12, q: 0.9 })
  d.norm(x, 1); d.drive(x, 1.8); return k.port(x, s + 1.2, { t60: 2, bright: 1900, wash: 0.8, slap: 0.7, size: 2.6 }).map((c) => d.fade(c, 0.002, 0.6))
}
/** Loaded: the breech falls shut, and the ship's bell strikes twice. */
export function loaded(d, k) {
  const c = createChimes(d, k), x = d.buf(2.2); k.clack(x, 0.001, 700, 0.55, { tau: 0.014 }); d.modes(x, 0.003, [[96, 0.5, 0.11], [171, 0.4, 0.09], [333, 0.2, 0.06]], 0.5)
  for (const t of [0.24, 0.46]) { c.tubular(x, t, 76, 0.55, 0.7); c.chime(x, t, 88, 0.4, 0.3) } return d.fade(x, 0.0005, 0.7)
}

/** Puts the sounds to what happens. Called once by events.js, which lends its tools. */
export function wireShipGuns(ctx, on, { desk, shift, at, ear, wall, air, SOUND, duck }) {
  const p = new ctx.THREE.Vector3(), me = () => ctx.player?.actor
  on('shipguns:order', () => {
    const M = desk(), g = ctx.world.shipGuns; for (const m of g.muzzles || [g.muzzle]) { const o = at(shift(M.order('guns.turn', 'wide', 5), 0.02, 0.5), m); o.ref = 7; o.roll = 0.9; o.send = 0.3; M.play() }
    const o = at(M.order('guns.horn', 'wide', 8), p.copy(g.console).setY(g.console.y + 6)); o.ref = 46; o.roll = 0.6; o.lp = Math.max(2600, air(p.distanceTo(ear))); M.play()
  })
  on('shipguns:fired', ({ from, position, landAt }) => {
    const M = desk(), d = from.distanceTo(ear), wait = d / SOUND; p.copy(from)
    let o = at(shift(M.order('guns.shot', 'wide', 9), 0.04, 0.6), p); o.ref = 16; o.roll = 0.8; o.delay = wait; o.lp = air(d * 0.8); o.send = 0.4; wall(o, p, 900, 0.72); M.play()
    M.choke(-9, 0.5); o = shift(M.order('guns.thunder', 'flat', 7), 0.03); o.key = -9; o.gain *= Math.min(1, Math.max(0.42, 34 / (d + 12))); o.delay = wait + 0.02; M.play(); duck(Math.min(1.2, 26 / (d + 8)))
    // the whistle starts so that it ends with the blast
    const left = landAt - ctx.time.now, near = position.distanceTo(ear); if (near < 75) { o = at(shift(M.order('guns.fall', 'near', 8), 0.03, 0), p.copy(position).setY(position.y + 7)); o.ref = 13; o.roll = 0.85; o.delay = Math.max(0, left - FALL); o.offset = Math.max(0, FALL - left); M.play() }
  })
  on('shipguns:ready', ({ team }) => { if (team === me()?.team) { desk().order('guns.loaded', 'ui', 3); desk().play() } })
}
