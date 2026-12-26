import { hz } from './score.js'
import { createChimes } from './chimes.js'

// The mode Hold: a place is taken, lost, attacked, fought over. Short, all in E like the bells of the interface, and each with its own shape,
// so that you know what happened without looking: ours climbs, theirs falls, an attack knocks twice, a fight over a place rubs two notes.
/** We took it: two bells climb over a drum. */
export function taken(d, k) {
  const c = createChimes(d, k), x = d.buf(1.7); d.drop(x, 0.001, 150, 62, 0.03, 0.6, 0.001, 0.16, 0.01, 1.4)
  for (const [t, n, g] of [[0, 76, 0.6], [0.12, 83, 0.68], [0.24, 88, 0.6]]) { c.chime(x, t, n, g, 0.3); c.glock(x, t, n + 12, g * 0.4, 0.5) } c.shake(x, 0.24, 0.35, { n: 12 }); return d.fade(x, 0.0004, 0.5)
}
/** They took one: the same drum, and two low bells that fall. */
export function theirs(d, k) {
  const c = createChimes(d, k), x = d.buf(1.8); d.drop(x, 0.001, 130, 48, 0.04, 0.8, 0.001, 0.22, 0.01, 1.6); k.burst(x, 0.001, { f: [['lp', 700, 0.7]], tau: 0.03, g: 0.35 })
  for (const [t, n, g] of [[0.02, 67, 0.62], [0.2, 64, 0.72]]) { c.tubular(x, t, n, g, 0.5); c.chime(x, t, n, g * 0.4, 0.2) } return d.fade(x, 0.0004, 0.6)
}
/** One of ours is being taken: two knocks and one dark bell, like somebody at the door. */
export function attacked(d, k) {
  const c = createChimes(d, k), x = d.buf(0.9); for (const [t, g] of [[0, 0.8], [0.13, 1]]) { d.drop(x, t + 0.001, 210, 92, 0.012, g * 0.8, 0.001, 0.05, 0, 1.4); k.clack(x, t + 0.001, 520, g * 0.35, { tau: 0.008 }) } c.tubular(x, 0.13, 71, 0.34, 0.35); return d.fade(x, 0.0004, 0.3)
}
/** Both teams inside: two notes that rub against each other, very short. */
export function clash(d, k) { const x = d.buf(0.5); for (const [t, g] of [[0, 1], [0.16, 0.7]]) for (const n of [71, 72]) d.modes(x, t + 0.001, [[hz(n), 0.4 * g, 0.05], [hz(n) * 2.01, 0.2 * g, 0.03], [hz(n) * 3.9, 0.08 * g, 0.012]], 1); k.burst(x, 0.001, { f: [['bp', 1900, 1]], tau: 0.003, g: 0.2 }); return d.fade(x, 0.0003, 0.2) }
/** While you take a place: a tooth of a music box for every eighth of the way, a little higher each time. The pitch comes from the player. */
export function step(d, k) { const c = createChimes(d, k), x = d.buf(0.5); c.box(x, 0.0005, 76, 0.7); k.clack(x, 0.0005, 1700, 0.1, { tau: 0.003 }); return d.fade(x, 0.0003, 0.2) }

/** Puts the sounds to what happens. Called once by events.js, which lends its tools. */
export function wireHold(ctx, on, { desk }) {
  const me = () => ctx.player?.actor, last = {}; let eighth = -1, where = null
  const ui = (name, prio, gain, gap = 0) => { const t = ctx.time.now; if (t - (last[name] ?? -99) < gap) return; last[name] = t; const o = desk().order(name, 'ui', prio); o.gain *= gain; desk().play() }
  const here = (p) => me()?.alive && ctx.match.hold?.at(me().position) === p
  ctx.events.on('match:state', () => { for (const k in last) delete last[k]; eighth = -1; where = null })
  on('hold:taken', ({ place, team }) => ui(team === me()?.team ? 'hold.taken' : 'hold.theirs', 6, here(place) ? 1 : 0.7))
  on('hold:taking', ({ place, team }) => { if (place.owner && place.owner === me()?.team && team !== place.owner) ui('hold.attacked', 4, here(place) ? 1 : 0.62, 5) })
  on('hold:contested', ({ place }) => { if (here(place)) ui('hold.clash', 4, 1, 3) })
  return {
    /** The way to a taken place, told by ear while you stand in it. */
    update() {
      const a = me(), h = ctx.match?.hold, p = h && ctx.match.state === 'playing' && a?.alive ? h.at(a.position) : null; if (!p || p.taking !== a.team || p.contested) { where = null; return }
      const mine = a.team === 'blue' ? p.level : -p.level, way = p.owner && p.owner !== a.team ? (mine + 1) / 2 : mine < 0 ? 0 : mine, n = Math.floor(way * 8 + 1e-4)
      if (where !== p) { where = p; eighth = n; return } if (n <= eighth) { eighth = n; return } eighth = n; if (n >= 8) return
      const o = desk().order('hold.step', 'ui', 2); o.rate = 2 ** ([0, 2, 3, 5, 7, 8, 10, 12][n] / 12); desk().play()
    },
  }
}
