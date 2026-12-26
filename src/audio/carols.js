import { createChimes } from './chimes.js'
import { menuNotes, menuTime, MENU_LENGTH, rushNotes, rushDrums, RUSH, JOY, LOST } from './score.js'

// The music, played from score.js. Long pieces are generators: without a worker they are made in small bites between two frames.
const pair = (d, s) => [d.buf(s), d.buf(s)]
/** What rings on past the end is laid over the beginning, so the loop has no seam. */
const fold = (d, x, s) => { const n = Math.round(s * d.sr), out = x.slice(0, n); for (let i = n; i < x.length; i++) out[(i - n) % n] += x[i]; return out }

/** Menu: Silent Night. A music box and a harp alone in the snow, then the strings come in under it. solo: only these players, for the tests. */
export function* menu(d, k, solo = null) {
  const c = createChimes(d, k), { R } = d, s = MENU_LENGTH + 5.5, dry = pair(d, s), wet = pair(d, s), notes = menuNotes(), lines = [[], [], [], [], []]; let n = 0
  for (const e of notes) {
    if (e.by.startsWith('line')) { lines[+e.by[4]].push(e); continue } if (solo && !solo.includes(e.by)) continue
    const at = Math.max(0, e.t + 0.012 + R(-0.007, 0.007)), v = e.v * R(0.94, 1.04), up = (e.n - 74) / 14, x = d.buf({ box: 3.4, glock: 3.2, harp: 3.4, bell: 5 }[e.by])
    if (e.by === 'box') { c.box(x, 0, e.n, v); c.celesta(x, 0.004, e.n, v * 0.8); c.place(x, at, -0.12 + up * 0.22, dry, wet, 0.52, 0.42) }
    if (e.by === 'glock') { c.glock(x, 0, e.n, v); c.place(x, at, 0.34, dry, wet, 0.42, 0.75) }
    if (e.by === 'harp') { c.harp(x, 0, e.n, v); c.place(x, at, 0.3 + (e.n - 55) / 90, dry, wet, 0.27, 0.42) }
    if (e.by === 'bell') { c.tubular(x, 0, e.n, v, 1.15); c.place(x, at, -0.45, dry, wet, 0.26, 0.95) }
    if (++n % 12 === 0) yield
  }
  if (!solo || solo.includes('dust')) for (const [t0, up] of [[menuTime(13, 3.6), 1], [menuTime(21, 3.6), 1], [menuTime(25, 1), 0]]) for (let i = 0; i < 15; i++) { // stardust: a handful of glass at the turn of a verse
    const x = d.buf(1.2), step = up ? i : 14 - i; c.glass(x, 0, 440 * 2 ** (([82, 84, 86, 89, 91][step % 5] + 12 * Math.floor(step / 5) - 69) / 12), 0.12 + 0.1 * Math.sin(i / 14 * Math.PI), 0.3); c.place(x, t0 + i * 0.075 + R(-0.012, 0.012), -0.7 + i * 0.1, dry, wet, 0.12, 1.4)
  } yield
  const plays = (n) => !solo || solo.includes(n), str = pair(d, s), desk = [[0.3, 0.42, 900], [0.36, 0.34, 1300], [-0.06, 0.32, 1500], [-0.34, 0.3, 1700], [-0.24, 0.92, 2300]]
  for (const [i, [pan, g, cut]] of desk.entries()) if (plays(i === 4 ? 'tune' : 'strings')) yield* c.line(str, lines[i], { pan, g, cut, players: i === 4 ? 7 : 5, detune: i === 0 ? 4 : 7, vibrato: i === 4 ? 13 : i === 0 ? 5 : 9, attack: i === 4 ? 0.16 : 0.42, width: 0.45 })
  if (plays('strings')) yield* c.line(str, lines[0].filter((e) => e.n > 34).map((e) => ({ ...e, n: e.n - 12 })), { pan: 0.2, g: 0.2, cut: 420, players: 2, detune: 3, vibrato: 0, attack: 0.5, width: 0.2 })
  c.wood(str); yield
  const second = (e) => e.t > MENU_LENGTH * 0.49 && e.t < MENU_LENGTH * 0.93                                                 // the choir only hums in the second verse
  if (plays('choir')) for (const [i, pan] of [[1, 0.5], [2, -0.5], [3, 0.1]]) yield* c.line(str, lines[i].filter(second).map((e) => ({ ...e, v: e.v * 0.9, n: e.n + (i === 1 ? 12 : 0) })), { pan, g: 0.36, players: 4, detune: 9, vibrato: 12, attack: 0.6, width: 0.5, choir: true, end: 1.2 })
  for (const i of [0, 1]) { d.mix(dry[i], str[i], 0, 0.8); d.mix(wet[i], str[i], 0, 0.5) } yield
  yield* c.hall(wet, { t60: 3.1, damp: 3800, pre: 0.03 })
  const out = []; for (const i of [0, 1]) { d.mix(dry[i], wet[i], 0, 0.95); yield; d.eq(dry[i], 'hs', 5200, 0.7, 1.5); d.eq(dry[i], 'hp', 42); yield; out.push(fold(d, d.fade(dry[i], 0, 1.5), MENU_LENGTH)); yield }
  if (solo) return out; d.norm(out, 1); for (const x of out) d.drive(x, 1.15); return out
}

// ---- the last minute: five layers of the same 16 bars, started together and mixed live ----
const LOOP = RUSH.bars * RUSH.bar
function* close(d, c, dry, wet, o, low = 38, length = LOOP) {
  yield* c.hall(wet, o); const out = []
  for (const i of [0, 1]) { d.mix(dry[i], wet[i], 0, 1); out.push(fold(d, d.fade(d.eq(dry[i], 'hp', low), 0, 1.2), length)); yield } return out
}
export function* rush(d, k, part) {
  const c = createChimes(d, k), { R } = d, round = part === 'calm' ? LOOP / 2 : LOOP, s = round + 2.6, dry = pair(d, s), wet = pair(d, s), notes = rushNotes(); let n = 0
  if (part === 'bells' || part === 'high') {
    for (const e of notes) {
      const x = d.buf(1.8), at = e.t + R(0, 0.004), v = e.v * R(0.95, 1.04)
      if (part === 'bells' && e.by === 'chime') { c.chime(x, 0, e.n, v, 0.3); c.box(x, 0, e.n, v * 0.35); c.place(x, at, -0.22 + (e.n - 78) * 0.05, dry, wet, 0.6, 0.4) }
      else if (part === 'high' && e.by === 'high') { c.chime(x, 0, e.n, v, 0.36); c.place(x, at, 0.28, dry, wet, 0.5, 0.45) }
      else if (part === 'high' && e.by === 'spark') { c.glock(x, 0, e.n, v, 0.45); c.place(x, at, 0.05, dry, wet, 0.42, 0.7) } else continue
      if (++n % 16 === 0) yield
    }
    if (part === 'high') for (const [b, m, v] of [[0, 64, 0.8], [4, 64, 0.7], [8, 69, 0.8], [10, 62, 0.6], [12, 64, 0.9], [15, 59, 0.7]]) { const x = d.buf(4); c.tubular(x, 0, m, v, 0.7); c.place(x, b, -0.4, dry, wet, 0.42, 0.8); yield }
    return yield* close(d, c, dry, wet, { t60: 1.9, damp: 4600, pre: 0.018, lowcut: 250 }, 180)
  }
  if (part === 'strings') { // cellos and basses strike the string in eighths, violas hold and tremble above them
    for (const e of notes) if (e.by === 'low') {
      const x = d.buf(0.42), f = 440 * 2 ** ((e.n - 69) / 12)
      for (const [m, g] of [[1, 0.5], [1.004, 0.4], [2.003, 0.34], [0.5, 0.3]]) d.mix(x, d.saw(0.42, f * m), 0, g * 0.5)
      d.sweepFilter(x, 'lp', (t) => 260 + (900 + 1500 * e.v) * Math.exp(-t / 0.045), 1); k.burst(x, 0, { f: [['bp', 1500, 0.7]], a: 0.002, tau: 0.012, g: 0.12 * e.v })
      d.shape(x, [[0, 0], [0.006, 1], [0.07, 0.62], [0.13, 0.3], [0.34, 0]]); c.place(x, e.t + R(0, 0.005), 0.16 + R(-0.05, 0.05), dry, wet, 0.72 * e.v, 0.26); if (++n % 16 === 0) yield
    }
    const str = pair(d, s), mid = notes.filter((e) => e.by === 'mid'); for (let j = 0; j < 3; j++) yield* c.line(str, mid.filter((_, i) => i % 3 === j), { pan: [-0.4, 0, 0.4][j], g: 0.6, cut: 1250, players: 4, detune: 8, vibrato: 7, attack: 0.12, width: 0.5 }); c.wood(str)
    for (const x of str) for (let i = 0; i < x.length; i++) { const u = (i / d.sr * 6) % 1, r = u < 0.1 ? u * u * (30 - 200 * u) * 10 : 1; x[i] *= 0.616 + (0.4 * Math.exp(-u * 3.2) * (1 + 0.2 * Math.exp(-((i / d.sr) % 1) * 9)) - 0.016) * r }     // bows change direction on every eighth, in 16 ms
    for (const i of [0, 1]) { d.mix(dry[i], str[i], 0, 0.8); d.mix(wet[i], str[i], 0, 0.35) }
    return yield* close(d, c, dry, wet, { t60: 1.5, damp: 2600, pre: 0.015 })
  }
  // drums: deep barrel, middle barrel, wooden rim, bells on a strap
  for (const [bar, e, v, kind] of rushDrums()[part === 'calm' ? 'calm' : 'wild']) {
    if (bar >= round) continue                                                          // the heartbeat goes round twice as often
    const x = d.buf(kind === 0 ? 1.1 : 0.7), at = bar + e * RUSH.eighth + R(0, 0.006), j = 1 + R(-0.02, 0.02)
    if (kind < 2) taiko(d, k, x, (kind ? 104 : 58) * j, v)
    if (kind === 2) { k.clack(x, 0.001, 1150 * j, v, { tau: 0.007, tick: 0.5, body: 0.6 }); d.eq(x, 'lp', 3600) }
    if (kind === 3) { c.shake(x, 0.002, v * 0.8, { n: 10, spread: 0.035 }) }
    c.place(x, at, [0, bar % 2 ? 0.4 : -0.4, 0.55, -0.5][kind], dry, wet, [0.95, 0.62, 0.3, 0.42][kind], [0.3, 0.38, 0.4, 0.3][kind]); if (++n % 6 === 0) yield
  }
  return yield* close(d, c, dry, wet, { t60: 1.7, damp: 2400, pre: 0.02, lowcut: 60, size: 1.4 }, 34, round)
}
/** A barrel drum with a loose skin, hit with a thick stick. */
export function taiko(d, k, x, f, v) {
  const deep = f < 80; d.drop(x, 0.001, f * 1.9, f, 0.022, 0.95 * v, 0.0015, deep ? 0.26 : 0.13, 0.01, 1.3); d.modes(x, 0.001, [[f * 1.59, 0.3, 0.12], [f * 2.14, 0.24, 0.09], [f * 2.65, 0.16, 0.07], [f * 3.6, 0.1, 0.04]], v * 0.7)
  k.burst(x, 0.001, { f: [['lp', deep ? 700 : 1200, 0.7]], a: 0.0006, tau: 0.02, g: 0.55 * v }); k.burst(x, 0.001, { f: [['bp', deep ? 1500 : 2300, 0.7]], a: 0.0003, tau: 0.007, g: 0.3 * v * v }); return x
}

/** Won: the first lines of Joy to the World. Brass in four parts, bells on top, a strap of jingles and a drum to walk on. */
export function* victory(d, k) {
  const c = createChimes(d, k), { R } = d, q = JOY.quarter, s = 16 * q + 2.6, dry = pair(d, s), wet = pair(d, s), put = (x, at, pan, g, send) => c.place(x, at, pan, dry, wet, g, send)
  for (const [t, n, len] of JOY.tune) {
    const at = t * q + 0.01, long = len * q, end = t >= 12; let x = d.buf(long + 0.5); c.brass(x, 0, n, long * 0.94, 0.9, end ? 1.25 : 1.1); c.brass(x, 0.004, n - 12, long * 0.94, 0.4, 0.9); put(x, at, -0.1, 0.4, 0.3)
    x = d.buf(3); c.glock(x, 0, n + 12, 0.62); c.chime(x, 0, n, 0.6, 0.6); put(x, at, 0.3, 0.42, 0.5); yield
  }
  for (const [t, len, chord] of JOY.chords) { for (const [i, n] of chord.entries()) { const x = d.buf(len * q + 0.5); c.brass(x, R(0, 0.006), n, len * q * 0.95, i ? 0.55 : 0.8, i ? 0.8 : 0.7); put(x, t * q + 0.01, [0.1, 0.45, -0.45, 0.25][i], 0.27, 0.32) } yield }
  for (const [t, n, v] of [[0, 62, 0.9], [2, 69, 0.6], [6, 62, 0.8], [8, 67, 0.7], [10, 69, 0.8], [12, 62, 1], [12, 74, 0.7], [13, 81, 0.5], [14, 78, 0.5]]) { const x = d.buf(5); c.tubular(x, 0, n, v, 0.9); put(x, t * q + 0.01, -0.4, 0.36, 0.6); yield }
  for (let i = 0; i < 24; i++) { const x = d.buf(0.7); c.shake(x, 0.001, i % 2 ? 0.45 : 0.85, { n: 12 }); put(x, i * q / 2 + 0.008, 0.5, 0.3, 0.25); if (i % 6 === 0) yield }
  for (let i = 0; i < 9; i++) { const x = d.buf(2); c.glock(x, 0, [86, 90, 93, 98, 102, 105, 98, 102, 110][i], 0.34 - i * 0.015, 0.7); put(x, 12 * q + 0.09 + i * 0.062, -0.5 + i * 0.12, 0.34, 0.8) }                       // and up it goes, like sparks
  for (const [t, v, f] of [[0, 0.9, 73], [2, 0.5, 55], [4, 0.7, 73], [6, 0.8, 73], [8, 0.7, 49], [10, 0.7, 55], [11, 0.4, 55], [11.5, 0.6, 55], [12, 1.1, 73]]) { const x = d.buf(1.2); taiko(d, k, x, f, v); put(x, t * q + 0.006, 0, 0.44, 0.3) } yield
  yield* c.hall(wet, { t60: 2.3, damp: 4800, pre: 0.02 }); for (const i of [0, 1]) { d.mix(dry[i], wet[i], 0, 1); d.eq(dry[i], 'hp', 36) }
  d.norm(dry, 1); return dry.map((x) => d.fade(d.drive(x, 1.35), 0.001, 1.6))
}

/** Lost: the menu's music box, in minor, and nobody winds it up again. */
export function* defeat(d, k) {
  const c = createChimes(d, k), { R } = d, e0 = LOST.eighth, s = 8.8, dry = pair(d, s), wet = pair(d, s), slow = (i) => e0 * (1 + 0.02 * i + 0.0065 * i * i), when = (i) => { let t = 0.12; for (let j = 0; j < i; j++) t += slow(j); return t + (i - Math.floor(i)) * slow(Math.floor(i)) }
  let i = 0; const spots = []; for (const [n, len] of LOST.tune) { spots.push([i, n]); i += len }
  for (const [at, n] of spots) { const t = when(at), u = at / 15, x = d.buf(3), sag = 0.55 * u * u; c.box(x, 0, n - sag, 0.8 - 0.3 * u); c.place(x, t, -0.1 + R(-0.05, 0.05), dry, wet, 0.7, 0.5); yield }
  for (const [at, n] of LOST.bass) { const x = d.buf(3.2), u = at / 15; c.box(x, 0, n + 12 - 0.5 * u * u, 0.4); c.harp(x, 0.01, n, 0.5); c.place(x, when(at), 0.25, dry, wet, 0.6, 0.6); yield }
  for (let j = 0; j < 17; j++) { const x = d.buf(0.05); k.clack(x, 0.0005, 3100 + R(-200, 200), 0.05, { tau: 0.003, body: 0.1 }); c.place(x, when(j) - 0.03, 0.05, dry, wet, 0.55, 0.15) }                                          // the little cylinder turning, slower and slower
  const str = pair(d, s), end = when(16); yield* c.line(str, [{ t: 0.1, dur: when(6) - 0.1, n: 53, v: 0.3 }, { t: when(6), dur: when(12) - when(6), n: 54, v: 0.4 }, { t: when(12), dur: end - when(12), n: 53, v: 0.4 }], { g: 0.5, cut: 700, attack: 0.7, end: 1.6 }); yield* c.line(str, [{ t: when(6), dur: end - when(6), n: 46, v: 0.42 }], { g: 0.6, cut: 480, attack: 0.9, pan: 0.2, end: 1.8 }); c.wood(str)
  for (const j of [0, 1]) { d.mix(dry[j], str[j], 0, 0.7); d.mix(wet[j], str[j], 0, 0.5) }
  { const x = d.buf(5); c.tubular(x, 0, 46, 0.5, 1.2); c.place(x, when(14), -0.3, dry, wet, 0.16, 1.1) }
  yield* c.hall(wet, { t60: 2.6, damp: 2400, pre: 0.03 }); for (const j of [0, 1]) { d.mix(dry[j], wet[j], 0, 1); d.eq(dry[j], 'lp', 5200); d.eq(dry[j], 'hp', 45) } return dry.map((x) => d.fade(x, 0.002, 1.8))
}
