import { hz } from './score.js'
import { createChimes } from './chimes.js'

// The mode The Long Night. All in E like the other bells of the interface, each with a shape of its own: what comes marches in low, what is won climbs,
// whoever goes down falls two notes, whoever gets up climbs three. While you lie there yourself you hear your heart.
/** A wave begins: two strokes on a great drum and a low bell under them. The church bell in the village answers by itself. */
export function wave(d, k) {
  const c = createChimes(d, k), x = d.buf(2.6); for (const [t, g] of [[0, 0.7], [0.34, 0.8], [0.68, 1]]) { d.drop(x, t + 0.001, 118, 44, 0.05, g, 0.001, 0.3, 0.02, 1.8); k.burst(x, t + 0.001, { f: [['lp', 520, 0.7]], tau: 0.05, g: g * 0.35 }) }
  for (const [t, n, g] of [[0.68, 52, 0.8], [0.7, 59, 0.45], [0.72, 64, 0.35]]) c.tubular(x, t, n, g, 0.9); return d.fade(x, 0.0004, 0.9)
}
/** It is beaten: a run upwards on the glockenspiel over a soft drum, and sleigh bells. */
export function beaten(d, k) {
  const c = createChimes(d, k), x = d.buf(2.2); d.drop(x, 0.001, 140, 60, 0.03, 0.5, 0.001, 0.16, 0.01, 1.4); for (const [t, n, g] of [[0, 71, 0.5], [0.1, 76, 0.55], [0.2, 80, 0.6], [0.3, 83, 0.62], [0.44, 88, 0.7]]) { c.chime(x, t, n, g, 0.3); c.glock(x, t, n + 12, g * 0.32, 0.5) } c.shake(x, 0.44, 0.4, { n: 16 }); return d.fade(x, 0.0004, 0.7)
}
/** A friend is down: two notes that fall, and a body on the floor. */
export function down(d, k) { const c = createChimes(d, k), x = d.buf(1.1); d.drop(x, 0.001, 160, 58, 0.02, 0.7, 0.001, 0.12, 0.01, 1.5); for (const [t, n, g] of [[0, 76, 0.7], [0.15, 70, 0.85]]) { c.chime(x, t, n, g, 0.24); c.tubular(x, t, n - 12, g * 0.5, 0.35) } return d.fade(x, 0.0004, 0.35) }
/** You are down: the same, slower and deeper, as if from under water. */
export function fell(d, k) { const c = createChimes(d, k), x = d.buf(2); d.drop(x, 0.001, 150, 38, 0.05, 1, 0.001, 0.34, 0.01, 1.8); k.burst(x, 0.001, { f: [['lp', 420, 0.7]], tau: 0.09, g: 0.5 }); for (const [t, n, g] of [[0.05, 64, 0.7], [0.3, 58, 0.8], [0.62, 52, 0.7]]) c.tubular(x, t, n, g, 0.7); return d.fade(x, 0.0004, 0.8) }
/** Up again: three warm notes. */
export function up(d, k) { const c = createChimes(d, k), x = d.buf(1.3); for (const [t, n, g] of [[0, 71, 0.55], [0.1, 76, 0.62], [0.2, 83, 0.7]]) { c.chime(x, t, n, g, 0.28); c.box(x, t, n + 12, g * 0.35) } k.burst(x, 0.001, { f: [['bp', 900, 0.8]], tau: 0.05, g: 0.14 }); return d.fade(x, 0.0004, 0.45) }
/** One pull at a sleeve or a strap, while somebody is being helped up. */
export function pull(d, k) { const x = d.buf(0.5); for (const [t, g, f] of [[0.001, 1, 1100], [0.09, 0.7, 1700], [0.17, 0.5, 800]]) k.burst(x, t, { f: [['bp', f, 0.9], ['hp', 240, 0.7]], tau: 0.045, g: 0.5 * g }); k.clack(x, 0.1, 1900, 0.14, { tau: 0.004 }); return d.fade(x, 0.001, 0.2) }
/** One beat of your heart. */
export function beat(d) { const x = d.buf(0.7); d.drop(x, 0.001, 78, 40, 0.025, 1, 0.004, 0.075, 0, 1.2); d.drop(x, 0.2, 64, 36, 0.02, 0.62, 0.004, 0.07, 0, 1.2); return d.fade(x, 0.002, 0.2) }
/** Hands on the presents: a hand bell rung in haste. */
export function thieves(d, k) { const c = createChimes(d, k), x = d.buf(1.4); for (let i = 0; i < 7; i++) { const t = i * 0.095, g = 0.5 + 0.5 * (i % 2); c.chime(x, t, i % 2 ? 83 : 82, g * 0.6, 0.1); d.modes(x, t + 0.001, [[hz(95), 0.22 * g, 0.06], [hz(95) * 2.7, 0.1 * g, 0.03]], 1) } return d.fade(x, 0.0004, 0.4) }
/** One is gone. */
export function stolen(d, k) { const c = createChimes(d, k), x = d.buf(2.2); d.drop(x, 0.001, 130, 42, 0.04, 0.9, 0.001, 0.26, 0.01, 1.6); for (const [t, n, g] of [[0, 71, 0.7], [0.2, 67, 0.7], [0.4, 64, 0.75], [0.62, 59, 0.8]]) { c.tubular(x, t, n, g, 0.55); c.chime(x, t, n, g * 0.35, 0.2) } return d.fade(x, 0.0004, 0.8) }
/** The King walks in: a slow march of low bells over the drum. */
export function king(d, k) {
  const c = createChimes(d, k), x = d.buf(4.2); for (const [t, g] of [[0, 1], [0.62, 0.6], [0.93, 0.6], [1.24, 1], [1.86, 0.7], [2.17, 0.7], [2.48, 1]]) { d.drop(x, t + 0.001, 104, 38, 0.06, g, 0.001, 0.32, 0.02, 1.9); k.clack(x, t + 0.001, 620, 0.3 * g, { tau: 0.012 }) }
  for (const [t, n, g] of [[0, 52, 0.9], [0.62, 55, 0.7], [1.24, 58, 0.85], [1.86, 57, 0.7], [2.48, 52, 1]]) { c.tubular(x, t, n, g, 1); c.tubular(x, t, n - 12, g * 0.6, 1) } return d.fade(x, 0.0004, 1.2)
}
/** The last seconds of the pause. */
export function tick(d, k) { const x = d.buf(0.25); k.clack(x, 0.0005, 1250, 0.6, { tau: 0.006 }); d.modes(x, 0.0005, [[hz(88), 0.12, 0.03]], 1); return d.fade(x, 0.0003, 0.1) }

export const NIGHT_SOUNDS = { wave: [-15, wave], beaten: [-20, beaten], down: [-18, down], fell: [-15, fell], up: [-20, up], pull: [-27, pull], beat: [-17, beat], thieves: [-19, thieves], stolen: [-17, stolen], king: [-13, king], tick: [-27, tick] }

/** Puts the sounds to what happens. Called once by events.js, which lends its tools. */
export function wireNight(ctx, on, { desk }) {
  const me = () => ctx.player?.actor, ui = (name, prio, gain = 1) => { const o = desk().order('night.' + name, 'ui', prio); o.gain *= gain; desk().play() }; let beatAt = 0, pullAt = 0, second = 0, ringAt = 0
  on('night:wave', () => ui('wave', 6)); on('night:over', () => ui('beaten', 6)); on('night:king', () => ui('king', 8)); on('night:stolen', () => ui('stolen', 7))
  on('night:down', ({ actor }) => { ui(actor === me() ? 'fell' : 'down', 7); beatAt = 0 }); on('night:up', ({ actor, by }) => { if (by) ui('up', 6, actor === me() || by === me() ? 1 : 0.6) })
  return {
    update() {
      const n = ctx.match?.night, now = ctx.time.now, a = me(); if (!n || ctx.match.state !== 'playing' || ctx.paused) return
      const d = a.down; if (d && !d.fresh && now >= beatAt) { beatAt = now + 0.55 + 0.6 * (d.left / n.rules.down); ui('beat', 5, 0.75 + 0.5 * (1 - d.left / n.rules.down)) }
      if (now >= pullAt) for (const [o, q] of n.downs) if (q.helper && (o === a || q.helper === a)) { pullAt = now + 0.62; ui('pull', 4) }
      if (n.stealing && now >= ringAt) { ringAt = now + 3.2; ui('thieves', 6) } else if (!n.stealing) ringAt = Math.min(ringAt, now + 0.6)
      const s = n.state === 'calm' ? Math.ceil(n.rest) : 0; if (s !== second) { second = s; if (s > 0 && s <= 5) ui('tick', 3, 0.6 + 0.1 * (6 - s)) }
    },
  }
}
