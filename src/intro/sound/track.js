import { START, LENGTH, at } from '../timing.js'
import { createDsp } from './dsp.js'
import { createVoices } from './voices.js'
import { createNoises } from './noises.js'

// The whole soundtrack on one timeline: picture, music and noises share the clock in timing.js, so nothing can drift.
// The carol is "God Rest Ye Merry, Gentlemen" (England, before 1760, free to use); harmony and arrangement are our own.
// It is a generator: every step hands over a finished piece, first things first, so playing can begin long before the end is computed.
export const TAIL = 2, TOTAL = LENGTH + TAIL
export function* track(sr = 48000, block = 1, probe = null) {
  const d = createDsp(sr, 77), V = createVoices(d), N = createNoises(d), { R, rng } = d, S = START, n = Math.ceil(TOTAL * sr), F32 = () => new Float32Array(n)
  // three groups: music, noises, and what is heard inside his head (never ducked)
  const M = { l: F32(), r: F32(), s: F32() }, F = { l: F32(), r: F32(), s: F32() }, H = { l: F32(), r: F32(), s: F32() }
  const add = (dst, src, o, g) => { const e = Math.min(src.length, n - o); for (let i = Math.max(0, -o); i < e; i++) dst[o + i] += src[i] * g }
  /** Puts a sound into a group: at time t, gain g, place pan (-1..1), send to the room. */
  const put = (G, x, t, g = 1, pan = 0, send = 0.15) => {
    const o = Math.round(t * sr); if (Array.isArray(x)) { const a = pan > 0 ? 1 - pan : 1, b = pan < 0 ? 1 + pan : 1; add(G.l, x[0], o, g * a); add(G.r, x[1], o, g * b); if (send) { add(G.s, x[0], o, g * send * 0.7 * a); add(G.s, x[1], o, g * send * 0.7 * b) } return }
    const a = (pan + 1) * Math.PI / 4; add(G.l, x, o, g * Math.cos(a) * 1.414); add(G.r, x, o, g * Math.sin(a) * 1.414); if (send) add(G.s, x, o, g * send)
  }
  /** A sound that travels: pan and gain follow the time. */
  const pass = (G, x, t, g, pan, send = 0.2) => { const o = Math.round(t * sr); for (let i = 0; i < x.length && o + i < n; i++) { const u = i / sr, a = (pan(u) + 1) * Math.PI / 4, v = x[i] * g(u); G.l[o + i] += v * Math.cos(a) * 1.414; G.r[o + i] += v * Math.sin(a) * 1.414; G.s[o + i] += v * send } }
  const E = [], ev = (t, f, early = 0) => E.push({ t: Math.max(0, t - early), f: () => f(t) })
  const line = (pts, t) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) { const [a, x] = pts[i - 1], [b, y] = pts[i], u = (t - a) / (b - a); return x + (y - x) * u } return pts[pts.length - 1][1] }
  const human = () => R(-0.006, 0.006)
  const B = 0.5 // one beat

  // =============================== MUSIC ===============================
  const A4 = { E1: 28, B1: 35, C2: 36, D2: 38, E2: 40, Fs2: 42, G2: 43, A2: 45, B2: 47, C3: 48, D3: 50, Ds3: 51, E3: 52, Fs3: 54, G3: 55, A3: 57, B3: 59, C4: 60, D4: 62, Ds4: 63, E4: 64, Fs4: 66, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, Ds5: 75, E5: 76, Fs5: 78, G5: 79, A5: 81, B5: 83, E6: 88 }, m = (s) => s.split(' ').map((x) => A4[x])
  const TUNE = [ // [time, length, note]: every phrase starts on a bar line; bars begin at 0.5 + 2n, and so do most cuts
    [0, 1, 'E4'], [0.5, 1, 'E4'], [1.0, 1, 'B4'], [1.5, 1, 'B4'], [2.0, 1, 'A4'], [2.5, 1, 'G4'], [3.0, 1, 'Fs4'], [3.5, 1, 'E4'], [4.0, 1, 'D4'], [4.5, 1, 'E4'], [5.0, 1, 'Fs4'], [5.5, 1, 'G4'], [6.0, 1, 'A4'], [6.5, 3, 'B4'],
    [8.0, 1, 'E4'], [8.5, 1, 'E4'], [9.0, 1, 'B4'], [9.5, 1, 'B4'], [10.0, 1, 'A4'], [10.5, 1, 'G4'], [11.0, 1, 'Fs4'], [11.5, 1, 'E4'], [12.0, 1, 'D4'], [12.5, 1, 'E4'], [13.0, 1, 'Fs4']]
  const CHORD = [[0, 'E3 G3 B3', 'E2'], [2, 'D3 Fs3 A3', 'D2'], [2.5, 'E3 G3 C4', 'C2'], [3, 'D3 Fs3 A3', 'D2'], [3.5, 'E3 G3 B3', 'E2'], [4, 'D3 Fs3 B3', 'B1'], [4.5, 'E3 G3 B3', 'E2'], [5, 'D3 Fs3 A3', 'D2'], [5.5, 'D3 G3 B3', 'G2'], [6, 'E3 A3 C4', 'A2'], [6.5, 'Ds3 Fs3 B3', 'B1'],
    [8, 'E3 G3 B3', 'E2'], [9.5, 'D3 G3 B3', 'G2'], [10, 'D3 Fs3 A3', 'D2'], [10.5, 'E3 G3 C4', 'C2'], [11, 'D3 Fs3 A3', 'D2'], [11.5, 'E3 G3 B3', 'E2'], [12, 'D3 Fs3 B3', 'B1'], [12.5, 'E3 G3 C4', 'C2'], [13, 'Ds3 Fs3 A3', 'B1'], [13.5, '', '']]
  const chordAt = (t) => { let c = CHORD[0]; for (const x of CHORD) if (x[0] <= t + 1e-3) c = x; return c }
  // --- calm above the clouds: a music box and far strings
  for (const [t, l, nn] of TUNE) if (t < 2.5) ev(t + 0.0, (t) => { put(M, V.box(A4[nn] + 12, 0.9, 6), t + 0.02, 0.21, 0.15, 0.5); put(M, V.box(A4[nn] + 24, 0.5, 9), t + 0.03, 0.07, -0.3, 0.6) })
  ev(0, () => { put(M, V.strings(m('E3 B3 E4'), 2.45, { a: 1.1, cut: 1500, rel: 0.5, n: 6 }), 0, 0.085, 0, 0.5); put(M, V.strings([28, 40], 2.45, { a: 0.9, cut: 600, rel: 0.4 }), 0, 0.12, 0, 0.3); put(M, V.choir(m('E4 G4 B4'), 1.5, { a: 1.2, oo: 1, rel: 0.6 }), 1.0, 0.055, 0, 0.7) })
  ev(0.9, () => { put(M, V.cymbal(1, 1.9, 1.6), 0.9, 0.24, 0, 0.35); put(M, N.riser(1.6, 160, 3600), 0.9, 0.09, 0, 0.3) })
  // --- the team breaks out: full orchestra
  const hitAt = (t, k = 1) => { put(M, V.drum(46, 1, 0.5), t, 0.62 * k, 0, 0.3); put(M, V.drum(68, 1, 0.24), t + 0.004, 0.36 * k, -0.25, 0.3); put(M, V.drum(82, 1, 0.2), t + 0.009, 0.28 * k, 0.3, 0.3) }
  for (const [t, l, nn] of TUNE) if (t >= 2.5) ev(t, (t) => {
    const quiet = t >= 6.5 && t < 8, k = t < 6.5 ? 1 : quiet ? 0.55 : t < 10.5 ? 0.8 : 1.05, p = A4[nn], len = l * B * (l > 1 ? 0.95 : 0.86)
    put(M, V.brass([p - 12], len, { power: 0.62 * k, n: 5, a: 0.04, rel: 0.2 }), t + human(), 0.31 * k, -0.12, 0.3); if (!quiet) put(M, V.brass([p - 24], len, { power: 0.75 * k, n: 4, a: 0.035, rel: 0.18 }), t + human(), 0.24 * k, 0.2, 0.25)
    if (!quiet) put(M, V.strings([p, p + 12], len, { a: 0.05, rel: 0.2, cut: 5200, n: 6, cents: 12 }), t + human(), 0.105 * k, -0.1, 0.35)
    if (t < 4.5 || t >= 10.5) put(M, V.choir([p, p + 12], len, { a: 0.08, rel: 0.3 }), t, 0.10 * k, 0, 0.45); put(M, V.glock(p + 24, 0.8), t + human(), quiet ? 0.05 : 0.08, 0.35, 0.4)
  })
  for (let i = 0; i < CHORD.length - 1; i++) { const [t0, ch, bass] = CHORD[i], t1 = CHORD[i + 1][0]; if (t0 < 2.5) continue; ev(t0, (t) => { const l = t1 - t - 0.05, q = t >= 6.5 && t < 8; put(M, V.strings([A4[bass], A4[bass] - 12].filter((x) => x > 26), l, { a: 0.03, rel: 0.15, cut: 1300, n: 4 }), t, q ? 0.12 : 0.2, 0.2, 0.15); if (!q) put(M, V.brass(m(ch), l, { power: 0.34, a: 0.05, rel: 0.2, n: 3 }), t, 0.095, 0, 0.3) }) }
  for (let t = 2.5; t < 13.49; t += 0.125) ev(t, (t) => { const i = Math.round((t - 2.5) / 0.125), c = m(chordAt(t)[1]), p = [c[0], c[2], c[1], c[2]][i % 4], acc = i % 4 === 0 ? 1 : i % 2 ? 0.5 : 0.66, q = t >= 6.5 && t < 8.5 ? 0.62 : 1, late = t >= 10.5 ? 1.15 : 1; put(M, V.spic(p, acc * q), t + human() * 0.6, 0.30 * acc * q * late, 0, 0.2); if (late > 1 && i % 2 === 0) put(M, V.spic(p + 12, acc), t + human(), 0.18 * acc, -0.2, 0.25) }, 0.01)
  ev(2.5, (t) => { hitAt(t, 1.25); put(M, V.brass([28, 40, 47], 0.9, { power: 0.9, rel: 0.6 }), t, 0.32, 0, 0.35) })
  const beat = (t, k, f) => ev(t, (t) => put(M, V.drum(f), t + human() * 0.5, k, f > 70 ? 0.3 : -0.1, 0.28))
  for (let bar = 2.5; bar < 13; bar += 2) { const q = bar === 6.5 ? 0.5 : bar >= 10.5 ? 1.1 : 0.85; for (const [b, k, f] of [[0, 0.5, 56], [0.75, 0.24, 72], [1, 0.36, 72], [1.75, 0.2, 86], [2, 0.44, 56], [2.5, 0.2, 86], [2.75, 0.24, 86], [3, 0.38, 72], [3.5, 0.26, 86], [3.75, 0.3, 72]]) if (bar + b * B < 13.45) beat(bar + b * B, k * q, f) }
  for (let t = 6.5; t < 8.5; t += 0.125) ev(t, (t) => { const i = Math.round((t - 6.5) / 0.125); if ([0, 2, 3, 4, 6, 8, 10, 11, 12, 13, 14, 15].includes(i)) put(M, V.snare(), t + human() * 0.5, 0.085 * (i % 4 ? 0.6 : 1) * (0.7 + i / 24), 0.1, 0.35) })
  for (const t of [4.5, 10.5]) { ev(t, (t) => { put(M, V.cymbal(1, 1.2), t, 0.17, 0, 0.3); hitAt(t, 0.8) }) } ev(9.5, (t) => put(M, V.cymbal(1, 0.1, 1.0), t, 0.2, 0, 0.3))
  ev(12.4, (t) => { put(M, N.riser(1.1, 300, 7000), t, 0.16, 0, 0.3); for (let i = 0; i < 16; i++) put(M, V.snare(), t + i * 0.0675, 0.03 + 0.012 * i, 0, 0.3) })
  // --- the hit: time stands still. One chord, far away, sung backwards
  ev(S.hit + 0.35, (t) => { put(M, V.choir(m('E4 B4 Fs5'), 2.0, { a: 1.0, oo: 1, rel: 0.3 }), t, 0.10, 0, 0.8); put(M, V.strings([28, 35], 2.1, { a: 0.4, cut: 500, rel: 0.3 }), t, 0.2, 0, 0.4); for (const [k, nn] of [[0.55, 'E5'], [1.05, 'B5'], [1.55, 'B5']]) put(M, V.box(A4[nn], 0.8, 14), t + k, 0.11, R(-0.4, 0.4), 0.9) })
  ev(S.hit + 1.7, (t) => { put(M, V.cymbal(1, 0.9, at('fast') + 0.15 - t), t, 0.3, 0, 0.4); put(M, N.riser(at('fast') + 0.15 - t, 120, 5200), t, 0.2, 0, 0.3) })
  // --- the fall: the same tune, driven
  const FALLS = [[17.0, 'E2', 0.5], [17.5, 'E2', 1], [18.0, 'E2', 0.5], [18.5, 'E2', 1], [19.0, 'B2', 1], [19.5, 'B2', 1], [20.0, 'A2', 1], [20.5, 'G2', 1], [21.0, 'Fs2', 1], [21.5, 'E2', 0.95]]
  FALLS.forEach(([t0, nn, k], i) => ev(t0, (t) => { const p = A4[nn], g = 0.8 + i * 0.035; put(M, V.brass([p, p + 12], 0.46, { power: 0.85, n: 4, a: 0.02, rel: 0.12 }), t, 0.36 * k * g, 0.1, 0.25); put(M, V.strings([p + 24, p + 31 - (i > 6 ? 1 : 0)], 0.45, { a: 0.03, rel: 0.12, cut: 4200, trem: 0.7 }), t, 0.10 * g, -0.15, 0.3); hitAt(t, (i % 2 ? 0.8 : 0.55) * g) }))
  for (let t = 16.95; t < 21.98; t += 0.125) ev(t, (t) => { const i = Math.round((t - 17) / 0.125), up = Math.floor(Math.max(0, t - 18.5) / 1.0), p = [52, 55, 59, 55, 52, 58, 59, 55][((i % 8) + 8) % 8] + up; put(M, V.spic(p, 0.8), t, 0.27, 0.05, 0.2); put(M, V.spic(p + 12, 0.7), t + human(), 0.16, -0.25, 0.25); if (i % 2) put(M, V.drum(86), t, 0.16 + 0.02 * up, 0.3, 0.25) }, 0.01)
  ev(19.6, (t) => { put(M, V.strings([64, 65, 71], 2.36, { a: 1.6, rel: 0.05, cut: 5200, bend: (u) => 2 ** (u * 0.36), trem: 0.8 }), t, 0.11, 0, 0.4); put(M, N.riser(2.36, 180, 6800), t, 0.2, 0, 0.3) })
  // --- the parachute: one breath of quiet
  ev(at('open') + 0.12, (t) => { put(M, V.choir(m('E4 B4 E5 G5'), 0.75, { a: 0.18, rel: 0.55 }), t, 0.13, 0, 0.8); put(M, V.strings(m('E4 B4 E5'), 0.75, { a: 0.2, rel: 0.4, cut: 3000 }), t, 0.06, 0, 0.7); put(M, V.glock(88, 0.7), t + 0.2, 0.07, 0.3, 0.8); put(M, V.glock(83, 0.7), t + 0.5, 0.06, -0.3, 0.8) })
  for (const k of ['tree1', 'tree2', 'tree3']) ev(at(k), (t) => { hitAt(t, 0.7); put(M, V.brass([28 + (k === 'tree3' ? -1 : k === 'tree2' ? 1 : 0) + 12, 47], 0.22, { power: 0.8, rel: 0.15 }), t, 0.26, 0, 0.3) })
  // --- the woods: the music box limps on, half as fast, and stops when they stop
  ev(at('eyes') - 0.1, (t) => put(M, V.strings([28, 40], 7.0, { a: 2.2, rel: 0.6, cut: 520, sus: 1 }), t, 0.15, 0, 0.3))
  for (const [t0, nn] of [[26.0, 'E4'], [27.0, 'E4'], [28.0, 'B4'], [29.0, 'B4'], [30.0, 'A4'], [30.55, 'G4']]) ev(t0, (t) => put(M, V.box(A4[nn] + 12, 0.8, 16), t, 0.12, -0.2, 0.9))
  ev(at('sweep1') - 0.7, (t) => put(M, V.strings([64, 65, 70, 71], 1.5, { a: 0.75, rel: 0.7, cut: 3600, trem: 0.6, bend: (u) => 2 ** (Math.min(1, u) * 0.05) }), t, 0.07, 0, 0.6))
  for (let t = 28.5; t < at('stop') - 0.05; t += 0.25) ev(t, (t) => put(M, V.spic(28 + 12 + (Math.round(t * 4) % 8 === 6 ? 1 : 0), 0.2), t, 0.13 * Math.min(1, (t - 28) / 1.5), 0.1, 0.25))
  ev(at('turn') - 0.1, (t) => put(M, V.strings([76, 77, 82], at('hear') + 0.35 - t, { a: 0.9, rel: 0.25, cut: 4200, trem: 0.75, vib: 4 }), t, 0.055, 0, 0.6))
  // --- it comes back
  ev(at('hear'), (t) => { const e = S.gate - 0.03; put(M, V.brass([28, 40, 47], e - t, { power: 0.75, a: 1.3, rel: 0.08, swellTo: 1.5 }), t, 0.27, 0, 0.25); put(M, V.cymbal(1, 0.2, e - t), t, 0.3, 0, 0.3); for (let k = 0; k * 0.0833 < e - t; k++) put(M, V.drum(k % 2 ? 56 : 50, 1, 0.2), t + k * 0.0833, 0.05 + 0.013 * k, k % 2 ? -0.25 : 0.25, 0.25) })
  for (let t = 33; t < 34.45; t += 0.125) ev(t, (t) => { const i = Math.round((t - 33) / 0.125); put(M, V.spic([52, 55, 59, 55][i % 4] + (t >= 34 ? 1 : 0), 0.7), t, 0.16 + i * 0.014, 0, 0.25); put(M, V.spic([64, 67, 71, 67][i % 4] + (t >= 34 ? 1 : 0), 0.7), t, 0.08 + i * 0.01, -0.2, 0.25) })
  // --- the gate: chords fall like the gifts do
  for (const [t0, ch, k] of [[S.gate, 'E1 E2 B2 E3', 0.8], [at('gate1'), 'E2 G2 B2', 0.7], [at('gate2'), 'C2 G2 E3', 0.8], [at('gate3'), 'B1 Fs2 Ds3', 1.0], [at('gate4'), 'E1 E2 B2 G3', 1.25]]) ev(t0, (t) => { const l = k > 1.2 ? 0.9 : 0.34; put(M, V.brass(m(ch), l, { power: 0.95, a: 0.015, rel: k > 1.2 ? 0.7 : 0.15, n: 4 }), t, 0.30 * k, 0, 0.3); hitAt(t, 0.8 * k) })
  // --- he gets up: "comfort and joy", first alone, then with everybody
  const LAST = [[36.5, 2, 'A4', 'A2 E3 A3 C4'], [37.5, 1, 'G4', 'G2 E3 G3 B3'], [38.0, 1, 'A4', 'D2 D3 A3 Fs3'], [38.5, 1, 'B4', 'G2 D3 G3 B3'], [39.0, 1, 'C5', 'C2 E3 G3 C4'], [39.5, 1, 'D5', 'D2 D3 A3 Fs3'], [40.0, 1, 'E5', 'E2 E3 G3 B3'], [40.5, 1, 'B4', 'G2 D3 G3 B3'], [41.0, 1, 'A4', 'A2 E3 A3 C4'], [41.5, 1, 'G4', 'B1 E3 G3 B3'], [42.0, 1, 'Fs4', 'B1 Ds3 Fs3 B3']]
  LAST.forEach(([t0, l, nn, ch], i) => ev(t0, (t) => {
    const u = i / 10, p = A4[nn], len = l * B * 0.92, c = m(ch), full = t >= 40.4 ? 1 : 0
    put(M, V.brass([p - 12], len, { power: 0.42 + 0.4 * u, n: 5, a: 0.045, rel: 0.2 }), t + human(), 0.27 + 0.07 * u, -0.12, 0.35); if (i > 2) put(M, V.strings([p, p + 12], len, { a: 0.05, rel: 0.2, cut: 3500 + 2200 * u, n: 6, cents: 12 }), t, 0.05 + 0.07 * u, -0.1, 0.35)
    put(M, V.strings([c[0], c[0] - 12].filter((x) => x > 26), len, { a: 0.04, rel: 0.16, cut: 900 + 700 * u }), t, 0.16 + 0.06 * u, 0.2, 0.15); put(M, V.brass(c.slice(1), len, { power: 0.25 + 0.3 * u, n: 3, rel: 0.2 }), t, 0.05 + 0.065 * u, 0, 0.3)
    if (full) { put(M, V.brass([p - 24], len, { power: 0.85, n: 4, a: 0.03 }), t, 0.24, 0.2, 0.25); put(M, V.choir([p, p + 12, c[2]], len, { a: 0.07, rel: 0.3 }), t, 0.13, 0, 0.45); put(M, V.glock(p + 24, 0.8), t, 0.08, 0.3, 0.4); hitAt(t, 0.55) }
  }))
  for (let t = 36.5; t < 42.45; t += 0.125) ev(t, (t) => { const i = Math.round((t - 36.5) / 0.125); let c = LAST[0]; for (const x of LAST) if (x[0] <= t + 1e-3) c = x; const h = m(c[3]).slice(1), u = (t - 36.5) / 6; put(M, V.spic([h[0], h[2], h[1], h[2]][i % 4], (i % 4 ? 0.4 : 0.7) + u * 0.3), t + human() * 0.6, (0.13 + 0.15 * u) * (i % 4 ? 0.7 : 1), 0, 0.2); if (u > 0.5 && i % 2 === 0) put(M, V.spic(h[1] + 12, 0.8), t, 0.14, -0.2, 0.25) })
  for (let t = 38.5; t < 42.4; t += 0.25) ev(t, (t) => { const i = Math.round((t - 38.5) / 0.25); put(M, V.drum([56, 86, 72, 86][i % 4]), t, (0.2 + 0.022 * i) * (i % 2 ? 0.6 : 1), i % 2 ? 0.3 : -0.1, 0.28); if (t >= 39.5) { put(M, V.snare(), t, 0.05 + 0.006 * i, 0.1, 0.35); put(M, V.snare(), t + 0.125, 0.03 + 0.004 * i, 0.1, 0.35) } })
  ev(41.4, (t) => { put(M, V.cymbal(1, 2.6, 1.1), t, 0.36, 0, 0.35); put(M, N.riser(1.1, 220, 6000), t, 0.13, 0, 0.3) })
  // --- the title: everything on the last chord
  ev(at('title'), (t) => {
    const l = 2.35; hitAt(t, 1.35); put(M, V.brass(m('E2 B2 E3 B3 E4'), l, { power: 0.95, a: 0.03, rel: 1.1, n: 4 }), t, 0.29, 0, 0.35); put(M, V.strings(m('E1 E2'), l, { a: 0.03, rel: 1.1, cut: 1500 }), t, 0.2, 0, 0.2); put(M, V.strings(m('E4 G4 B4 E5 B5'), l, { a: 0.06, rel: 1.2, cut: 6000, trem: 0.35 }), t, 0.085, 0, 0.4); put(M, V.choir(m('E4 G4 B4 E5'), l, { a: 0.07, rel: 1.2 }), t, 0.15, 0, 0.55); put(M, V.bell(52, 1, 5), t, 0.42, -0.1, 0.5)
    ;[[0.5, 'B5', 59], [1.0, 'E6', 0], [1.5, 'B5', 59], [2.0, 'E6', 0]].forEach(([k, nn, b]) => { put(M, V.glock(A4[nn], 0.8), t + k, 0.09, 0.35, 0.6); if (b) put(M, V.bell(b, 1, 4), t + k, 0.2, 0.25, 0.5) }); for (const k of [1, 1.5, 1.75]) put(M, V.drum(56), t + k, 0.3, 0, 0.3)
  })

  // =============================== NOISES ===============================
  // wind, all the way: [time, loudness, brightness, whistle]
  const WIND = [[0, 0.10, 420, 0.05], [2.3, 0.14, 600, 0.06], [2.6, 0.30, 1500, 0.1], [4.5, 0.26, 1200, 0.12], [6.5, 0.18, 900, 0.08], [9, 0.24, 1100, 0.12], [13.3, 0.30, 1500, 0.15], [13.55, 0.045, 380, 0.05], [14.6, 0.04, 350, 0.02], [14.75, 0.08, 260, 0], [16.75, 0.10, 300, 0], [17.1, 0.42, 1900, 0.3], [19.0, 0.55, 2400, 0.36], [19.3, 0.36, 800, 0.1], [19.85, 0.38, 900, 0.12], [20.05, 0.66, 3000, 0.4], [21.95, 0.85, 3900, 0.55], [22.1, 0.22, 700, 0.12], [23.0, 0.28, 900, 0.12], [24.2, 0.34, 1200, 0.1], [24.27, 0.0, 200, 0], [25.2, 0.012, 260, 0], [26.5, 0.075, 480, 0.12], [29.5, 0.07, 440, 0.12], [30.9, 0.04, 380, 0.09], [32.4, 0.05, 420, 0.08], [33.7, 0.16, 800, 0.1], [34.05, 0.4, 1600, 0.1], [34.5, 0.10, 500, 0.05], [35.7, 0.16, 700, 0], [36.35, 0.42, 1300, 0.05], [37.2, 0.13, 560, 0.06], [39.5, 0.11, 520, 0.06], [42.5, 0.16, 700, 0.06], [TOTAL, 0.06, 400, 0]]
  ev(0, () => { for (const G of ['l', 'r']) { let a = 0, b = 0, c = 0, lp = 0, lp2 = 0, w1 = 0, w2 = 0, amp = 0, k = 0.1, wh = 0, g1 = 0, r1 = 0, gust = 0; const ph = rng() * 6, x = F[G]
    for (let i = 0; i < n; i++) { if ((i & 255) === 0) { const t = i / sr, h = 0.5 + 0.5 * Math.sin(t * 0.9 + ph) * Math.sin(t * 0.37 + ph * 2); amp = line(WIND.map((p) => [p[0], p[1]]), t) * (0.75 + 0.45 * h); k = 1 - Math.exp(-6.2832 * line(WIND.map((p) => [p[0], p[2]]), t) * (0.8 + 0.5 * h) / sr); wh = line(WIND.map((p) => [p[0], p[3]]), t); const f = 620 + 420 * Math.sin(t * 0.8 + ph) + 260 * h; g1 = 2 * Math.cos(6.2832 * f / sr) * 0.9988; r1 = 0.9988 * 0.9988 }
      const w = rng() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; const p = (a + b + c + w * 0.1848) * 0.3; lp += (p - lp) * k; lp2 += (lp - lp2) * k; const y = w * 0.0024 + g1 * w1 - r1 * w2; w2 = w1; w1 = y; x[i] += (lp2 * 1.5 + y * wh) * amp } } })
  // the harness: first far below the clouds, then all around
  for (let t = 0.75; t < 13.45; t += 0.25) ev(t, (t) => { const i = Math.round(t * 4), g = t < 2.5 ? 0.012 + 0.05 * (t / 2.5) ** 2 : t < 6 ? 0.17 : t < 9 ? 0.085 : 0.12; put(F, V.jingle(i % 2 ? 0 : 1), t + human(), g * (i % 2 ? 0.6 : 1), t < 6 ? 0.25 * Math.sin(t * 2) : -0.2, 0.3) })
  for (let t = 4.5; t < 6; t += 0.125) ev(t, (t) => { const x = d.buf(0.2); N.burst(x, 0, { f: [['lp', 260]], a: 0.002, tau: 0.02, g: 0.6 }); N.clack(x, 0.005, R(500, 900), 0.12, { tau: 0.01 }); put(F, x, t + R(-0.02, 0.02), 0.22, R(-0.5, 0.5), 0.1) })
  ev(at('burst') - 0.45, (t) => { put(F, N.whoosh(1.7, 0.5, 140, 1500), t, 0.5, 0, 0.3); put(F, N.boom(1), t + 0.45, 0.16, 0, 0.3) })
  ev(at('pass') - 0.5, (t) => { const x = N.whoosh(1.2, 0.5, 260, 2300); pass(F, x, t, () => 0.42, (u) => 1.4 * (0.5 - u) * -0.8, 0.2) })
  ev(at('whip'), (t) => { const x = d.buf(0.4); N.swish(x, 0, [[0, 0], [0.09, 1], [0.12, 0]], { sweep: ['bp', (u) => 900 + 16000 * u, 2.5], g: 0.5 }); N.burst(x, 0.115, { f: [['bp', 3200, 0.5]], a: 0.0001, tau: 0.006, g: 1 }); put(F, x, t, 0.3, 0.3, 0.5); put(F, V.jingle(1), t + 0.1, 0.2, 0.3, 0.3) })
  ev(S.santa + 0.05, (t) => put(F, N.gear(), t, 0.1, 0, 0.1))
  // the squad: magazine, bolt, magazine
  ev(S.squad + 0.12, (t) => put(F, N.magazine(), t, 0.32, -0.15, 0.12)); ev(at('rack') - 0.05, (t) => put(F, N.rack(1), t, 0.42, -0.1, 0.12)); ev(S.squad + 0.98, (t) => { put(F, N.gear(), t, 0.16, 0.3, 0.1); put(F, N.magazine(), t + 0.12, 0.24, 0.35, 0.12) }); ev(S.squad + 1.28, (t) => put(F, N.rack(0.7), t, 0.24, -0.4, 0.12))
  ev(at('lookUp') + 0.05, (t) => put(F, N.flak(0.35), t, 0.42, 0.5, 0.4)); ev(at('lookUp') + 0.25, (t) => put(F, N.gear(), t, 0.14, 0, 0.1))
  // the port wakes
  ev(S.shoulder, (t) => { put(F, N.whoosh(1.4, 0.35, 200, 900), t, 0.24, 0, 0.2); put(F, N.siren(6), t + 0.1, 0.045, 0.3, 0.7) }); ev(at('glare') - 0.38, (t) => put(F, N.lampOn(1.2), t, 0.42, 0.2, 0.35)); ev(at('glare') - 0.22, (t) => pass(F, N.whoosh(0.6, 0.24, 300, 2600), t, () => 0.18, (u) => 1.2 - u * 4 > 1 ? 1 : Math.max(-1, 1.2 - u * 4), 0.2))
  ev(at('glare') + 0.1, (t) => put(F, N.guns(S.hush - t), t, 0.30, 0, 0.3))
  for (const [k, g, p, near] of [['flak1', 0.42, -0.5, 0.6], ['flak2', 0.5, 0.4, 0.75], ['flak3', 0.66, -0.2, 1]]) ev(at(k) + 0.03, (t) => { put(F, N.flak(near), t, g, p, 0.35); put(F, N.shards(7), t + 0.05, g * 0.3, -p, 0.2) })
  ev(at('near1'), (t) => { put(F, N.flak(1), t, 0.85, -0.6, 0.35); put(F, N.shards(14), t + 0.03, 0.4, 0.2, 0.2); put(F, N.debris(1.2, 30), t + 0.1, 0.25, -0.2, 0.15); put(F, V.jingle(1), t + 0.08, 0.3, 0, 0.3); put(F, N.tear(0.7), t + 0.1, 0.16, 0.2, 0.2) }); ev(at('near2'), (t) => { put(F, N.flak(1), t, 0.8, 0.6, 0.35); put(F, N.shards(12), t + 0.03, 0.4, -0.3, 0.2) })
  // silence; one shell climbs
  ev(S.hush + 0.02, (t) => { const s = at('boom') - t, x = N.falling(s, 340, 1450); const hold = d.len(0.17), out = d.len(0.02); for (let i = 0; i < x.length; i++) x[i] *= (i / x.length) ** 1.8 * Math.min(1, Math.max(0, (x.length - hold - i) / out)); /* one breath of nothing, then the hit */ put(H, x, t, 0.22, 0.45, 0.06); put(H, N.breath(0.55), t + 0.32, 0.075, 0, 0.05); put(H, V.jingle(0), t + 0.02, 0.05, 0, 0.6) })
  // the hit
  ev(at('boom'), (t) => { const b = N.boom(1.6), sp = at('fast') - t, w = N.warp(b, 3.6, (u) => (u < 0.2 ? 1 : u < sp ? Math.max(0.2, 1 - (u - 0.2) * 5) : Math.min(1, 0.2 + (u - sp) * 2))); put(H, b.slice(0, d.len(0.35)).map((v, i, a) => v * Math.min(1, (a.length - i) / (0.2 * sr))), t, 0.9, 0, 0.5); put(F, w, t, 0.95, 0, 0.35); put(H, N.ringing(2.6), t + 0.16, 0.055, 0, 0) })
  ev(at('tear') - 0.1, (t) => put(F, N.warp(N.tear(1.2), 2.0, () => 0.55), t, 0.36, 0.2, 0.45)); for (const k of [0.95, 1.75]) ev(at('boom') + k, (t) => put(H, N.heart(), t, 0.62, 0, 0)); ev(at('boom') + 0.6, (t) => put(F, N.warp(N.debris(1.6, 60), 2.4, () => 0.5), t, 0.3, -0.2, 0.4))
  ev(at('fast') - 0.35, (t) => put(F, N.whoosh(1.0, 0.45, 100, 2200), t, 0.7, 0, 0.25))
  // falling
  ev(S.thrown, (t) => { const f = N.fire(1.5, 10); pass(F, f, t, (u) => 0.42 * Math.exp(-u * 1.1), (u) => 0.5 - u * 0.4, 0.2); put(F, N.guns(1.7), t, 0.16, 0, 0.35); put(F, N.breath(0.4, true, 0.4), t + 0.05, 0.14, 0, 0.1) }); ev(S.thrown + 0.72, (t) => { put(F, N.flak(0.85), t, 0.55, -0.5, 0.35); put(F, N.shards(8), t + 0.03, 0.2, 0, 0.2) })
  for (let t = S.thrown + 0.3; t < at('open') - 0.3; t += 0.42) ev(t, (t) => { const i = Math.round(t * 10) % 2; pass(F, N.whoosh(0.5, 0.2, 180, R(700, 1500)), t, () => 0.22, (u) => (i ? 1 : -1) * (0.9 - u * 3.4 < -0.9 ? -0.9 : 0.9 - u * 3.4), 0.15) })
  ev(S.dive, (t) => { put(F, N.guns(1.5), t, 0.26, 0, 0.35); put(F, N.siren(3.2), t + 0.1, 0.07, -0.2, 0.7) }); for (const [k, g, p] of [[0.42, 0.5, -0.4], [0.68, 0.68, 0.2], [0.98, 0.4, 0.6]]) ev(S.dive + k, (t) => { put(F, N.flak(0.9), t, g, p, 0.35); put(F, N.shards(8), t, g * 0.3, -p, 0.2) })
  ev(at('handle'), (t) => { const x = d.buf(0.5); N.clack(x, 0.12, 1900, 0.8, { tau: 0.02 }); N.swish(x, 0, [[0, 0], [0.1, 1], [0.2, 0]], { f: [['bp', 1700, 0.6]], g: 0.6 }); put(H, x, t, 0.42, 0.1, 0.1) }); ev(at('open') - 0.26, (t) => put(F, N.chute(), t, 0.95, 0, 0.3))
  ev(at('open') + 0.45, (t) => { put(F, N.breath(0.5, true, 0.3), t, 0.10, 0, 0.1); put(F, N.guns(1.4), t, 0.05, -0.3, 0.6) })
  // through the trees, into the snow, black
  for (const [k, p] of [['tree1', -0.3], ['tree2', 0.3], ['tree3', 0]]) ev(at(k), (t) => { put(F, N.branch(), t, 0.85, p, 0.22); put(F, N.thud(), t, 0.4, p, 0.15); put(F, N.cloth(0.4), t + 0.05, 0.2, -p, 0.1) }); ev(S.crash + 0.85, (t) => pass(F, N.whoosh(0.5, 0.36, 200, 1500), t, () => 0.35, () => 0, 0.1))
  ev(at('ground'), (t) => { put(H, N.thud(), t, 1.0, 0, 0.12); put(H, N.crunch(1.4), t + 0.02, 0.5, 0, 0.05); put(H, N.ringing(2.2), t + 0.05, 0.022, 0, 0) }); for (const [k, g] of [[0.55, 0.5], [1.35, 0.42], [2.15, 0.3]]) ev(S.wake + k, (t) => put(H, N.heart(), t, g, 0, 0))
  ev(at('eyes') - 0.18, (t) => { put(H, N.breath(0.62, false, 0.25), t, 0.30, 0, 0.08); put(H, N.breath(0.8, true, 0.5), t + 0.72, 0.2, 0, 0.08) })
  // crawling: an elbow, a knee, a breath
  const steps = [[26.54, 0.7, 0.2], [26.96, 0.75, 0.2], [27.22, 0.95, -0.2], [28.60, 0.75, -0.2], [28.90, 0.95, 0.2], [29.55, 0.6, -0.2]] /* the moments of shots.crawl: boots push, elbows land */; for (const [t0, g, p] of steps) ev(t0, (t) => { put(H, N.crunch(1.15), t, 0.36 * g, p, 0.08); put(H, N.cloth(0.34), t + 0.05, 0.09, -p, 0.05) }); ev(26.85, (t) => put(H, N.gear(), t, 0.09, 0.3, 0.05))
  for (const [t0, s, out, g] of [[26.7, 0.4, 0, 0.12], [27.15, 0.45, 1, 0.13], [27.6, 0.28, 0, 0.16], [28.85, 0.6, 1, 0.17], [30.0, 0.5, 0, 0.09], [30.55, 0.22, 0, 0.12]]) ev(t0, (t) => put(H, N.breath(s, !!out, out ? 0.35 : 0.15), t, g, 0, 0.06))
  ev(at('sweep1') - 0.75, (t) => { const h = N.hum(1.9); d.shape(h, [[0, 0], [0.75, 1], [1.2, 0.9], [1.9, 0]]); pass(F, h, t, () => 0.14, (u) => 0.9 - u, 0.2) }); ev(26.6, (t) => put(F, N.siren(6.2), t, 0.022, 0.4, 0.9)); for (const [k, g] of [[27.85, 0.5], [28.4, 0.5]]) ev(k, (t) => put(H, N.heart(), t, g, 0, 0))
  // three pairs of boots; then none
  for (let i = 0; i < 3; i++) for (let t = 28.6 + i * 0.13; t < at('stop') + (i ? 0.3 + 0.12 * i : 0); t += 0.405 + i * 0.012) ev(t, (t) => { const near = Math.min(1, Math.max(0, (t - 28.6) / 2.2)); put(F, N.crunch(0.9), t, (0.05 + 0.27 * near * near) * (i ? 0.75 : 1), -0.75 + 0.7 * near - i * 0.16, 0.22 - 0.1 * near); if (rng() < 0.35) put(F, N.gear(), t + 0.05, 0.05 * near, -0.4, 0.15) })
  ev(at('stop') - 0.45, (t) => put(F, N.radio(), t, 0.075, -0.3, 0.25)); for (const [k, g] of [[0.12, 0.62], [0.95, 0.66], [1.75, 0.72]]) ev(at('stop') + 0.2 + k, (t) => put(H, N.heart(), t, g, 0, 0)); ev(at('turn') + 0.1, (t) => { put(F, N.crunch(0.7), t, 0.2, -0.05, 0.15); put(F, N.gear(), t + 0.16, 0.12, -0.05, 0.15) }); ev(at('turn') + 0.62, (t) => { const x = d.buf(0.2); N.clack(x, 0, 2500, 0.6, { tau: 0.006 }); put(F, x, t, 0.2, -0.05, 0.15) })
  // bells far away: he comes back
  for (let t = at('hear') - 0.5; t < S.gate + 0.3; t += 0.125) ev(t, (t) => { const u = t - at('over'), g = 0.35 / (1 + (u * (u < 0 ? 3.4 : 5)) ** 2) + (u < 0 ? 0.05 * Math.min(1, (t - 32) / 0.5) : 0); put(F, V.jingle(1), t + human(), g, Math.max(-0.8, Math.min(0.8, -u * 1.2)), 0.5) })
  ev(at('hear'), (t) => { for (const [k, p] of [[0.02, -0.1], [0.12, -0.35], [0.2, -0.5]]) { put(F, N.gear(), t + k, 0.2, p, 0.15); put(F, N.crunch(0.9), t + k + 0.05, 0.24, p, 0.15) } })
  ev(S.back - 0.3, (t) => { const s = 2.4, x = N.fire(s, 16), y = d.eq(d.eq(d.pink(s), 'lp', 1500), 'hp', 90); d.norm(y, 1); d.mix(x, y, 0, 0.9); const c = at('over') - t; d.sweepFilter(x, 'lp', (u) => 500 + 6500 * Math.exp(-(((u - c) / 0.32) ** 2)), 0.7); d.norm(x, 1); d.drive(x, 1.8); pass(F, x, t, (u) => 0.95 / (1 + ((u - c) * 4.2) ** 2), (u) => Math.max(-0.8, Math.min(0.8, (c - u) * 1.3)), 0.3); put(F, N.whoosh(1.3, 0.62, 120, 1700), at('over') - 0.62, 0.6, 0, 0.3) })
  ev(at('over') - 0.05, (t) => { const x = d.buf(1.4); d.drop(x, 0, 78, 40, 0.3, 1, 0.12, 0.35); put(F, x, t, 0.55, 0, 0.1); put(F, N.debris(1.2, 26), t + 0.15, 0.14, 0, 0.2) })
  // the gate: fifty metres away, so the bangs come a little late
  for (const [k, p] of [[-0.05, -0.4], [0.22, 0.4], [0.5, 0]]) ev(at('gate1') + k - 0.62, (t) => put(F, N.falling(0.66, R(1700, 2200), R(700, 900)), t, 0.07, p, 0.35))
  for (const [k, size, g, p] of [['gate1', 1, 0.66, -0.45], ['gate2', 1.1, 0.74, 0.45], ['gate3', 1.9, 1.0, 0], ['gate4', 2.4, 1.1, -0.1]]) ev(at(k) + 0.10, (t) => { put(F, N.boom(size), t, g, p, 0.4); if (size > 1.5) { put(F, N.debris(2.6, 110), t + 0.35, 0.34, 0.1, 0.25); put(F, N.tear(1.1), t + 0.12, 0.2, 0, 0.3) } })
  ev(at('gate3') + 0.42, (t) => { put(F, N.whoosh(1.4, 0.3, 160, 1300), t, 0.6, 0, 0.2); put(F, N.branch(), t + 0.22, 0.3, 0.5, 0.2) }); ev(at('gate4') + 0.5, (t) => put(F, N.debris(2.2, 60), t, 0.24, -0.2, 0.25))
  ev(S.gate + 1.0, (t) => { for (const p of [-0.35, 0.35]) put(F, d.shape(N.fire(TOTAL - t, 9), [[0, 0], [1.5, 0.6], [6, 1], [LENGTH - t, 0.9], [TOTAL - t, 0]]), t, 0.13, p, 0.25) })
  // up, ready, go
  ev(S.rise + 0.02, (t) => { put(H, N.breath(0.5), t, 0.16, 0, 0.06); put(H, N.cloth(0.6), t + 0.08, 0.16, 0, 0.08); put(H, N.crunch(1.2), t + 0.10, 0.32, 0.15, 0.08); put(H, N.gear(), t + 0.30, 0.14, 0.1, 0.08); put(H, N.crunch(1), t + 0.90, 0.34, 0.15, 0.08); put(H, N.gear(), t + 1.30, 0.18, 0.1, 0.08); put(H, N.breath(0.6, true), t + 1.05, 0.16, 0, 0.06) }, 0.2)
  ev(S.hands + 0.03, (t) => put(H, N.gear(), t, 0.2, 0.1, 0.06)); ev(at('bolt') - 0.245, (t) => put(H, N.rack(1.2), t, 0.85, 0.12, 0.12)); ev(at('bolt') + 0.4, (t) => put(H, N.breath(0.34), t, 0.14, 0, 0.05))
  for (let t = S.run + 0.14, i = 0; t < LENGTH - 0.15; t += 0.2915, i++) { const k = i; ev(t, (t) => { put(H, N.crunch(1), t, 0.27 * Math.exp(-(t - S.run) * 0.28), k % 2 ? -0.2 : 0.2, 0.12); if (k % 2 === 0) put(H, N.gear(), t + 0.06, 0.07, 0, 0.1); if (k % 4 === 0) put(H, N.breath(0.3, true), t + 0.1, 0.11, 0, 0.06) }) }
  for (const [k, size, g, p] of [[0.25, 1, 0.52, -0.5], [0.8, 1.1, 0.6, 0.5], [1.72, 1.8, 0.92, -0.2], [2.9, 1.3, 0.5, 0.4], [3.8, 2.2, 0.95, 0]]) ev(S.run + k + 0.06, (t) => { put(F, N.boom(size), t, g, p, 0.4); put(F, N.debris(1.8, 50), t + 0.3, 0.18, -p, 0.25) })
  ev(S.run + 3.3, (t) => put(F, N.riser(LENGTH - 0.02 - t, 200, 3200), t, 0.16, 0, 0.3))

  // =============================== DESK ===============================
  // loudness and dullness of the groups over time
  const GM = [[0, 0.42], [2.2, 0.62], [2.48, 0.9], [6.45, 0.85], [6.6, 0.8], [8.4, 0.8], [10.5, 0.95], [13.44, 1], [13.52, 0], [14.7, 0], [14.9, 0.7], [16.9, 0.9], [21.95, 0.95], [22.02, 0.25], [22.15, 0.8], [24.2, 0.9], [24.26, 0], [25.1, 0], [25.3, 0.55], [30.78, 0.6], [30.95, 0.25], [31.4, 0.35], [32.4, 0.6], [34.4, 0.95], [35.6, 0.95], [35.75, 0.6], [36.4, 0.6], [38, 0.72], [40.4, 0.92], [LENGTH, 0.95], [TOTAL - 0.1, 0]]
  const GF = [[0, 0.6], [2.2, 0.8], [2.5, 0.95], [6.5, 0.72], [9, 0.72], [10.4, 0.85], [12, 0.95], [13.46, 0.95], [13.54, 0.06], [14.58, 0.05], [14.61, 1], [15.3, 0.7], [16.7, 0.7], [17.1, 0.62], [19.0, 0.5], [21.9, 0.5], [22.0, 0.85], [23, 0.85], [24.22, 0.95], [24.27, 0.0], [25.2, 0.0], [26.0, 0.55], [30.7, 0.62], [32.4, 0.62], [33.4, 0.9], [36.6, 1], [37.8, 0.75], [40.7, 0.8], [LENGTH, 0.9], [TOTAL - 0.1, 0]], GH = [[0, 1], [24.4, 1], [25.0, 0.62], [30.7, 0.55], [32.6, 0.5], [33.5, 0.8], [TOTAL, 0.8]]
  const CM = [[0, 3000], [1.6, 5000], [2.48, 19000], [14.6, 19000], [14.7, 5000], [16.7, 5000], [16.95, 19000], [TOTAL, 19000]], CF = [[0, 19000], [14.62, 19000], [14.85, 1300], [16.6, 700], [16.95, 19000], [24.25, 19000], [25.3, 900], [26.6, 15000], [TOTAL, 19000]]
  const lowpass = () => { const s = [0, 0, 0, 0]; let f; return f = (x, i, k) => { s[i] += (x - s[i]) * k; s[i + 1] += (s[i] - s[i + 1]) * k; return (f.v = s[i + 1]) } }, lm = [lowpass(), lowpass()], lf = [lowpass(), lowpass()]
  /** A hall that keeps ringing from block to block: eight delay lines feeding each other. */
  const hall = (t60, size, damp, cut) => { const base = [29.7, 37.1, 41.1, 43.7, 53.3, 61.7, 67.9, 79.3].map((v) => Math.round(v * size * sr / 1000)), L = base.map((v) => new Float32Array(v)), P = new Int32Array(8), Z = new Float32Array(8), g = base.map((v) => 10 ** (-3 * v / sr / t60)), k = 1 - Math.exp(-6.2832 * damp / sr), hk = 1 - Math.exp(-6.2832 * cut / sr), o = new Float32Array(8), pre = new Float32Array(Math.round(0.018 * sr)); let pp = 0, h0 = 0, h1 = 0
    return (x, out) => { let v = pre[pp]; pre[pp] = x; if (++pp === pre.length) pp = 0; let sum = 0; for (let j = 0; j < 8; j++) { Z[j] += (L[j][P[j]] - Z[j]) * k; o[j] = Z[j] * g[j]; sum += o[j] } sum *= 0.25; for (let j = 0; j < 8; j++) { L[j][P[j]] = v * (j & 1 ? -1 : 1) + o[j] - sum; if (++P[j] === base[j]) P[j] = 0 } const m = (o[0] + o[3] - o[5] + o[6]) * 0.5, s = (o[1] - o[2] + o[4] - o[7]) * 0.5; let a = m + s, b = m - s; h0 += (a - h0) * hk; h1 += (b - h1) * hk; out[0] = a - h0; out[1] = b - h1 } }
  const hm = hall(2.1, 1.35, 4200, 150), hf = hall(1.9, 2.2, 2600, 110), wm = [0, 0], wf = [0, 0]
  const LOOK = Math.round(0.004 * sr), dl = new Float32Array(LOOK), dr = new Float32Array(LOOK); let dp = 0, gain = 1, hold = 0, rms = 0, comp = 1, hx = [0, 0]; const ceil = 0.93, back = 1 - Math.exp(-1 / (0.11 * sr)), rk = 1 - Math.exp(-1 / (0.05 * sr)), DRIVE = 1.12
  const TILT = [[[0, 0], 1 - Math.exp(-6.2832 * 85 / sr), -0.24], [[0, 0], 1 - Math.exp(-6.2832 * 3200 / sr), 0.5]] // a little less floor, a little more air
  E.sort((a, b) => a.t - b.t); let next = 0
  for (let from = 0; from < n;) {
    const lv = [0, 0, 0]
    const to = Math.min(n, from + Math.round(block * sr)); while (next < E.length && E[next].t * sr < to + 4800) E[next++].f()
    const l = new Float32Array(to - from), r = new Float32Array(to - from); let gm = 1, gf = 1, gh = 1, km = 1, kf = 1
    for (let i = from; i < to; i++) {
      if ((i & 63) === 0 || i === from) { const t = i / sr; gm = line(GM, t); gf = line(GF, t); gh = line(GH, t); const c1 = line(CM, t), c2 = line(CF, t); km = c1 > 15000 ? 1 : 1 - Math.exp(-6.2832 * c1 / sr); kf = c2 > 15000 ? 1 : 1 - Math.exp(-6.2832 * c2 / sr) }
      hm(M.s[i], wm); hf(F.s[i] + H.s[i] * 0.5 * gh, wf)
      let a = lm[0]((M.l[i] + wm[0] * 0.5) * gm, 0, km) + lf[0]((F.l[i] + wf[0] * 0.55) * gf, 0, kf) + H.l[i] * gh, b = lm[1]((M.r[i] + wm[1] * 0.5) * gm, 0, km) + lf[1]((F.r[i] + wf[1] * 0.55) * gf, 0, kf) + H.r[i] * gh
      if (probe) { const u = lm[0].v, w = lf[0].v; lv[0] += u * u; lv[1] += w * w; lv[2] += (H.l[i] * gh) ** 2 }
      hx[0] += (a - hx[0]) * 0.0032; hx[1] += (b - hx[1]) * 0.0032; a -= hx[0] * 0.9; b -= hx[1] * 0.9 // below 25 Hz only the loudspeaker suffers
      for (const [q, k, g] of TILT) { q[0] += (a - q[0]) * k; q[1] += (b - q[1]) * k; if (g < 0) { a += q[0] * g; b += q[1] * g } else { a += (a - q[0]) * g; b += (b - q[1]) * g } }
      rms += (Math.max(a * a, b * b) - rms) * rk; const e = Math.sqrt(rms) * DRIVE; const want = e > 0.30 ? (0.30 / e) ** 0.3 : 1; comp += (want - comp) * (want < comp ? 0.0009 : 0.00012); a *= DRIVE * comp; b *= DRIVE * comp
      const pk = Math.max(Math.abs(a), Math.abs(b)), need = pk > ceil ? ceil / pk : 1; if (need < gain) { gain += (need - gain) * 0.035; hold = LOOK * 2; if (need < gain * 0.7) gain += (need - gain) * 0.05 } else if (hold > 0) hold--; else gain += (1 - gain) * back
      const x = dl[dp] * gain, y = dr[dp] * gain; dl[dp] = a; dr[dp] = b; if (++dp === LOOK) dp = 0
      const j = i - from; l[j] = Math.abs(x) < 0.8 ? x : Math.sign(x) * (0.8 + 0.18 * Math.tanh((Math.abs(x) - 0.8) / 0.18)); r[j] = Math.abs(y) < 0.8 ? y : Math.sign(y) * (0.8 + 0.18 * Math.tanh((Math.abs(y) - 0.8) / 0.18))
    }
    probe?.(from / sr, lv.map((v) => 10 * Math.log10(v / (to - from) + 1e-12)), gain, comp)
    yield { from: from / sr, l, r, sr }; from = to
  }
}
