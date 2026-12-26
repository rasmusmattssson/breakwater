// The notes, and nothing but the notes. The synthesiser (carols.js), the piano rolls and the pitch tests all read them from here.
// Three old tunes, all free to use: "Stille Nacht" (F. X. Gruber, 1818), "Shchedryk" (M. Leontovych, 1916, on a much older chant)
// and "Antioch", known as Joy to the World (L. Mason, 1839). The harmony, the inner voices and the arrangements are our own.
export const hz = (n) => 440 * 2 ** ((n - 69) / 12)

// ---- Stille Nacht: menu and defeat. 6/8, per bar [eighth, semitones above the tonic, length in eighths] ----
const night = [[0, 7, 1.5], [1.5, 9, 0.5], [2, 7, 1], [3, 4, 3]], yon = [[0, 9, 2], [2, 9, 1], [3, 12, 1.5], [4.5, 11, 0.5], [5, 9, 1]]
export const STILLE = [night, night, [[0, 14, 2], [2, 14, 1], [3, 11, 3]], [[0, 12, 2], [2, 12, 1], [3, 7, 3]], yon, night, yon, night,
  [[0, 14, 2], [2, 14, 1], [3, 17, 1.5], [4.5, 14, 0.5], [5, 11, 1]], [[0, 12, 3], [3, 16, 3]], [[0, 12, 1], [1, 7, 1], [2, 4, 1], [3, 7, 1.5], [4.5, 5, 0.5], [5, 2, 1]], [[0, 0, 6]]]
// Four voices per chord [bass, tenor, alto, soprano], written in C and played a whole tone lower. Two chords in a bar: the second enters on the fourth eighth.
const FIRST = [[[48, 55, 60, 64]], [[48, 55, 62, 64], [48, 55, 60, 64]], [[43, 55, 59, 62]], [[48, 55, 60, 64], [48, 55, 58, 64]], [[41, 53, 57, 60]], [[40, 55, 60, 64]], [[50, 57, 60, 65]], [[43, 55, 60, 64]], [[43, 59, 62, 65]], [[48, 55, 60, 64], [40, 55, 60, 64]], [[43, 55, 60, 64], [43, 53, 59, 62]], [[48, 55, 60, 65], [48, 55, 60, 64]]]
const SECOND = [[[48, 55, 60, 64]], [[45, 55, 60, 64]], [[50, 57, 60, 65], [43, 55, 59, 65]], [[48, 55, 60, 64], [52, 58, 60, 67]], [[53, 57, 60, 65]], [[52, 55, 60, 67]], [[50, 57, 60, 65]], [[52, 55, 60, 64]], [[53, 57, 60, 62], [43, 55, 59, 65]], [[45, 52, 60, 64], [41, 57, 60, 64]], [[43, 55, 60, 64], [43, 53, 59, 62]], [[48, 55, 60, 64]]]
const INTRO = [[[48, 55, 62, 64]], [[45, 55, 60, 64], [43, 55, 60, 65]]], OUTRO = [[[48, 57, 60, 65], [48, 56, 60, 65]], [[48, 55, 60, 64], [43, 55, 60, 65]]]
export const MENU = { tonic: 70, shift: -2, eighth: 60 / 45 / 3, bars: 28, chords: [...INTRO, ...FIRST, ...SECOND, ...OUTRO] }
/** Seconds at a place in the piece. The tempo breathes: a little forward inside a phrase, back at its end. */
export const menuTime = (() => {
  const at = [0], N = MENU.bars * 12; for (let i = 0; i < N; i++) { const bar = i / 12, v = bar < 2 ? -1 : (bar - 2) % 12, last = bar >= 26 || bar < 2 ? 1.05 : v % 4 > 3.4 ? 1.1 : v % 4 > 2.9 ? 1.035 : v % 4 < 1.5 ? 1 : 0.975; at.push(at[i] + MENU.eighth / 2 * last) }
  return (bar, eighth = 0) => { const x = (bar * 6 + eighth) * 2, i = Math.min(N - 1, Math.floor(x)); return at[i] + (at[i + 1] - at[i]) * (x - i) }
})()
/** Everything the menu plays: { t, dur, n, v, by } with by = box (music box and celesta), glock, harp, bell, or line0..4 (strings: bass, tenor, alto, soprano, tune). */
export function menuNotes() {
  const out = [], T = menuTime, put = (bar, e, len, n, v, by) => out.push({ t: T(bar, e), dur: T(bar, e + len) - T(bar, e), n, v, by })
  MENU.chords.forEach((list, bar) => {
    const second = bar >= 14 && bar < 26, soft = bar < 2 ? 0.4 : bar < 14 ? 0.42 + 0.1 * Math.sin((bar - 2) / 12 * Math.PI) : bar < 26 ? 0.62 + 0.2 * Math.sin((bar - 14) / 12 * Math.PI) : 0.5
    list.forEach((c, i) => { const at = i * 3, len = list.length > 1 ? 3 : 6; c.forEach((n, j) => put(bar, at, len, n + MENU.shift, soft * [0.95, 0.8, 0.8, 0.75][j], `line${j}`)) })
    // the harp: up and down through the chord, in eighths
    const h = list.length > 1 ? [[0, list[0][0]], [1, list[0][1]], [2, list[0][3]], [3, list[1][0]], [4, list[1][2]], [5, list[1][3]]] : [0, 1, 2, 3, 2, 1].map((j, e) => [e, list[0][j]])
    for (const [e, n] of h) put(bar, e, 3, n + MENU.shift, (e === 0 ? 0.62 : e === 3 ? 0.5 : 0.38) * (second ? 1.05 : 0.95), 'harp')
    if (second && list.length < 2) for (const [e, j] of [[1.5, 2], [2.5, 3], [4.5, 3]]) put(bar, e, 2, list[0][j] + 12 + MENU.shift, 0.2, 'harp')
  })
  for (const [first, by, gain] of [[2, 'box', 0.72], [14, 'box', 0.57]]) STILLE.forEach((bar, i) => {
    for (const [e, s, len] of bar) {
      const phrase = 0.86 + 0.14 * Math.sin((i % 4 + e / 6) / 4 * Math.PI), beat = e === 0 ? 1 : e === 3 ? 0.95 : 0.8
      put(first + i, e, len, MENU.tonic + s, gain * phrase * beat, by)
      if (first === 2 && i >= 4 && i < 8) put(first + i, e, len, MENU.tonic + { 12: 9, 11: 7, 9: 5, 7: 4, 4: 0 }[s], gain * phrase * beat * 0.5, by)    // the second singer, a third below
      if (first === 14) { put(first + i, e, len, MENU.tonic - 12 + s, 0.8 * phrase, 'line4'); if (e === 0 || e === 3) put(first + i, e, len, MENU.tonic + 12 + s, 0.3 * phrase, 'glock') }
    }
    const c = MENU.chords[first + i], last = bar[bar.length - 1], top = c[c.length - 1]                                                                // small answers while the tune holds its breath
    if (last[2] >= 3 && last[0] >= 3 && first === 14) for (const [e, j, v] of [[4, 1, 0.3], [4.5, 2, 0.26], [5, 3, 0.24]]) put(first + i, e, 1, top[j] + 24 + MENU.shift, v, 'box')
    else if (last[2] >= 3 && last[0] >= 3 && i % 2) put(first + i, 5, 1, top[1] + 24 + MENU.shift, 0.22, 'box')
  })
  for (const [bar, e, n, v] of [[0, 0, 62, 0.24], [0, 3, 67, 0.3], [0, 4.5, 72, 0.26], [1, 0, 76, 0.34], [1, 2, 72, 0.26], [1, 3, 74, 0.26], [26, 0, 72, 0.4], [26, 1.5, 77, 0.32], [26, 3, 72, 0.34], [26, 4.5, 68, 0.3], [27, 0, 67, 0.36], [27, 2, 72, 0.26], [27, 4, 79, 0.22]]) put(bar, e, 2, n + 12 + MENU.shift, v * 1.35, 'box')
  for (const [bar, e, n, v] of [[2, 0, 60, 0.36], [14, 0, 60, 0.62], [18, 0, 65, 0.5], [22, 3, 67, 0.5], [25, 0, 60, 0.6], [27, 0, 60, 0.3]]) put(bar, e, 6, n + MENU.shift, v, 'bell')
  return out.sort((a, b) => a.t - b.t)
}
export const MENU_LENGTH = menuTime(MENU.bars - 1, 6)

// ---- Shchedryk: the last minute. 3/4, one bar is exactly one second, 16 bars that run in a circle. E minor, so that the kill bells (E, B) belong to it. ----
export const RUSH = { bars: 16, bar: 1, eighth: 1 / 6 }
const cell = (top) => [[0, top, 2], [2, top - 1, 1], [3, top, 1], [4, top - 3, 2]]                                     // quarter, eighth, eighth, quarter: the whole piece grows out of this
const third = [[0, 83, 2], [2, 81, 1], [3, 83, 1], [4, 79, 2]]
export const RUSH_BASS = [40, 38, 36, 35, 40, 38, 36, 35, 45, 40, 38, 40, 40, 38, 36, 35]                              // the old falling line e d c b, then a e d e
export const RUSH_CHORDS = [[52, 55, 59], [50, 55, 59], [52, 55, 60], [47, 52, 55], [52, 55, 59], [50, 55, 59], [52, 55, 60], [47, 52, 55], [52, 57, 60], [52, 55, 59], [50, 57, 62], [52, 55, 59], [52, 55, 59], [50, 55, 59], [52, 55, 60], [51, 54, 59]]
const TUNE = [[[0, 88, 2], [2, 88, 1], [3, 86, 1], [4, 84, 2]], [[0, 83, 2], [2, 83, 1], [3, 81, 1], [4, 79, 2]], [[0, 81, 2], [2, 81, 1], [3, 83, 1], [4, 81, 2]], [[0, 76, 2], [2, 79, 2], [4, 83, 2]]]
export function rushNotes() {
  const out = [], put = (bar, e, len, n, v, by) => out.push({ t: bar + e * RUSH.eighth, dur: len * RUSH.eighth, n, v, by })
  for (let b = 0; b < 16; b++) {
    const swell = 0.8 + 0.2 * (b % 4) / 3, c = b === 15 ? [[0, 78, 2], [2, 76, 1], [3, 78, 1], [4, 75, 2]] : cell(79)
    for (const [e, n, len] of c) put(b, e, len, n, swell * (e === 0 ? 1 : e === 4 ? 0.78 : 0.62), 'chime')
    const second = b >= 8 && b < 12 ? TUNE[b - 8] : b === 15 ? [76, 78, 79, 81, 83, 87].map((n, i) => [i, n, 1]) : third
    for (const [e, n, len] of second) put(b, e, len, n, swell * (e === 0 ? 0.9 : 0.62), 'high')
    if (b >= 4) for (const [e, n, len] of b >= 8 && b < 12 ? [second[0]] : [second[0], second[second.length - 1]]) put(b, e, len, n + 12, 0.4 * swell, 'spark')
    for (let e = 0; e < 6; e++) put(b, e, 0.7, RUSH_BASS[b] + (e === 3 && b % 2 ? 12 : 0), [1, 0.5, 0.66, 0.58, 0.74, 0.56][e] * swell, 'low')
    for (const n of RUSH_CHORDS[b]) put(b, 0, 6, n + (b >= 4 ? 12 : 0), (b < 4 ? 0.5 : 0.7) * swell, 'mid')
  }
  return out
}
/** Drums of the last minute: [bar, eighth, strength, kind]; kind 0 deep, 1 middle, 2 rim, 3 bells on a strap. calm = the heartbeat, wild = what comes on top. */
export function rushDrums() {
  const calm = [], wild = []
  for (let b = 0; b < 16; b++) {
    calm.push([b, 0, 1, 0], [b, 1, 0.42, 0]); for (const e of [2, 3, 5]) calm.push([b, e, e === 2 ? 0.34 : 0.24, 2])
    const p = [[[0, 1, 0], [2, 0.5, 1], [3, 0.8, 1], [5, 0.55, 1]], [[0, 0.9, 0], [1, 0.4, 1], [2, 0.75, 1], [4, 0.9, 0], [5, 0.5, 1]], [[0, 1, 0], [2, 0.55, 1], [3, 0.85, 1], [4, 0.5, 1], [5, 0.6, 1]], [[0, 0.9, 0], [2, 0.8, 1], [2.5, 0.5, 1], [3, 0.7, 1], [4, 0.95, 0], [4.5, 0.55, 1], [5, 0.75, 1], [5.5, 0.6, 1]]][b % 4]
    if (b < 15) for (const h of p) wild.push([b, ...h]); else for (let i = 0; i < 12; i++) wild.push([b, i / 2, 0.35 + 0.65 * (i / 11) ** 1.3, i % 4 ? 1 : 0])
    for (const e of [0, 2, 4]) wild.push([b, e, e === 0 ? 0.8 : 0.5, 3])
  }
  return { calm, wild }
}

// ---- Joy to the World: won. 2/4, quarter = 1. [quarter, note, length] in D ----
export const JOY = { quarter: 0.385, tune: [[0, 74, 1], [1, 73, 0.75], [1.75, 71, 0.25], [2, 69, 1.5], [3.5, 67, 0.5], [4, 66, 1], [5, 64, 1], [6, 62, 1.5], [7.5, 69, 0.5], [8, 71, 1.5], [9.5, 71, 0.5], [10, 73, 1.5], [11.5, 73, 0.5], [12, 74, 4]],
  chords: [[0, 2, [38, 57, 62, 66]], [2, 2, [38, 57, 62, 66]], [4, 1, [45, 57, 62, 66]], [5, 1, [45, 55, 61, 64]], [6, 2, [38, 54, 57, 62]], [8, 2, [43, 59, 62, 67]], [10, 2, [45, 57, 64, 67]], [12, 4, [38, 57, 62, 66]]] }
// ---- Lost: the beginning of the menu's tune in minor, on a music box whose spring runs out. [note, length in eighths] ----
export const LOST = { eighth: 0.26, tune: [[77, 1.5], [78, 0.5], [77, 1], [73, 3], [77, 1.5], [78, 0.5], [77, 1], [73, 3], [72, 2], [70, 4]], bass: [[0, 58], [6, 54], [12, 53], [14, 46]] }
