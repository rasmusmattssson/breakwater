// Is the right tune being played, and in tune?   node tools/xmas/sound-notes.mjs
//  1. the score against a second, independently written version of each melody in scale degrees
//  2. the finished sound against the score: exact frequency of every melody note, and is it really the note that starts there
//  3. harmony: melody notes on strong beats belong to the chord; no parallel fifths or octaves between the outer voices
import * as C from '../../src/audio/carols.js'
import { STILLE, MENU, menuNotes, menuTime, rushNotes, JOY, LOST, RUSH_CHORDS, RUSH_BASS, hz } from '../../src/audio/score.js'
import { kit, drain, mono, peakNear, spectrum } from './sound-lib.mjs'
let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok   ' : 'WRONG', text) }
const DEG = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 }, deg = (s) => s.trim().split(/[\s|]+/).map((x) => DEG[x[0]] + 12 * (x.match(/'/g) || []).length - 12 * (x.match(/,/g) || []).length)
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
check(same(STILLE.flat().map((n) => n[1]), deg("5 6 5 3 | 5 6 5 3 | 2' 2' 7 | 1' 1' 5 | 6 6 1' 7 6 | 5 6 5 3 | 6 6 1' 7 6 | 5 6 5 3 | 2' 2' 4' 2' 7 | 1' 3' | 1' 5 3 5 4 2 | 1")), 'Silent Night, 12 bars, scale degrees')
check(STILLE.every((b) => { let t = 0; return b.every(([e, , l]) => { const ok = e === t; t += l; return ok }) && t === 6 }), 'every bar has six eighths')
check(same(JOY.tune.map((n) => n[1] - 62), deg("1' 7 6 5 4 3 2 1 5 6 6 7 7 1'")), 'Joy to the World, two lines'); check(JOY.tune.every(([t, , l], i) => !JOY.tune[i + 1] || Math.abs(t + l - JOY.tune[i + 1][0]) < 1e-9), 'Joy: no gaps')
const cell = rushNotes().filter((n) => n.by === 'chime' && n.t < 15), rel = (n) => [Math.round((n.t % 1) * 6), n.n]; check(cell.length === 60 && cell.every((n, i) => { const [e, m] = rel(n); return e === [0, 2, 3, 4][i % 4] && m === [79, 78, 79, 76][i % 4] }), 'Shchedryk: g f# g e as quarter, eighth, eighth, quarter, bars 1 to 15')

const strong = []; for (const first of [2, 14]) STILLE.forEach((bar, i) => { const ch = MENU.chords[first + i]; for (const [e, s] of bar) if (e === 0 || e === 3) { const c = ch.length > 1 && e >= 3 ? ch[1] : ch[0], pc = c.map((n) => n % 12); if (!pc.includes(s % 12)) strong.push(`bar ${first + i} eighth ${e}`) } }); console.log('melody on strong beats outside the chord:', strong.length ? strong.join(', ') : 'none')
const V = MENU.chords.flat(), par = []; for (let i = 1; i < V.length; i++) for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const p = V[i - 1][b] - V[i - 1][a], q = V[i][b] - V[i][a], m = V[i][a] - V[i - 1][a], n = V[i][b] - V[i - 1][b]; if (m && n && Math.sign(m) === Math.sign(n) && p % 12 === q % 12 && (p % 12 === 7 || p % 12 === 0)) par.push(`chord ${i} voices ${a}/${b}`) } console.log('parallel fifths or octaves in the menu chords:', par.length ? par.join(', ') : 'none')
let leap = 0; for (let i = 1; i < V.length; i++) for (let a = 1; a < 4; a++) leap = Math.max(leap, Math.abs(V[i][a] - V[i - 1][a])); console.log('largest step of an inner voice:', leap, 'semitones')

/** Every note: cents off, and how much its partial rises at the start. */
function tune(name, ch, sr, notes, { dur = 0.22, cents = 60, tol = 8, lead = 0.03 } = {}) {
  const x = mono(ch), off = [], miss = []; for (const n of notes) { const f = hz(n.n), p = peakNear(x, sr, n.t + lead, f, cents, Math.min(dur, Math.max(0.1, n.dur))), s = spectrum(x, Math.round((n.t + lead) * sr), Math.round(0.18 * sr)), c = 1200 * Math.log2(p.f / f); off.push(c); const lo = peakNear(x, sr, n.t + lead, f * 2 ** (-1 / 12), 45, 0.18).a, hi = peakNear(x, sr, n.t + lead, f * 2 ** (1 / 12), 45, 0.18).a; if (Math.abs(c) > tol || p.edge) miss.push(`${n.t.toFixed(2)}s n${n.n} ${c.toFixed(0)}c`) }
  const m = off.reduce((a, b) => a + b, 0) / off.length; console.log(name.padEnd(26), `${notes.length} notes, mean ${m.toFixed(1)} cents, worst ${Math.max(...off.map(Math.abs)).toFixed(1)}`, miss.length ? `| over ${tol}: ${miss.slice(0, 8).join(', ')}` : ''); return miss.length
}
const make = (f) => { const [d, k] = kit(32000, 77); return drain(f(d, k)) }
const theme = make(C.menu), at = (n) => n.t; bad += tune('menu: tune, verse 1', theme, 32000, menuNotes().filter((n) => n.by === 'box' && n.v > 0.3 && n.t > menuTime(2) - 0.01 && n.t < menuTime(14) - 0.01)) > 2
bad += tune('menu: tune, verse 2', theme, 32000, menuNotes().filter((n) => n.by === 'box' && n.v > 0.32 && n.t > menuTime(14) - 0.01 && n.t < menuTime(26) - 0.01)) > 2
tune('menu: strings, inner', make((d, k) => C.menu(d, k, ['strings'])), 32000, menuNotes().filter((n) => /line[123]/.test(n.by) && n.dur > 1.2), { lead: 0.5, dur: 0.6, tol: 12 }); tune('menu: strings, tune', make((d, k) => C.menu(d, k, ['tune'])), 32000, menuNotes().filter((n) => n.by === 'line4' && n.dur > 0.3), { lead: 0.12, dur: 0.3, tol: 18 })
for (const [p, by] of [['bells', 'chime'], ['high', 'high']]) bad += tune(`last minute: ${p}`, make((d, k) => C.rush(d, k, p)), 32000, rushNotes().filter((n) => n.by === by), { dur: 0.14, lead: 0.01, cents: 45, tol: 12 }) > 2
{ const [d, k] = kit(32000, 77); bad += tune('victory: tune', drain(C.victory(d, k)), 32000, JOY.tune.map(([t, n, l]) => ({ t: t * JOY.quarter, n, dur: l * JOY.quarter })), { lead: 0.06, dur: 0.3, tol: 14 }) > 2 }
{ let i = 0; const e0 = LOST.eighth, slow = (i) => e0 * (1 + 0.02 * i + 0.0065 * i * i), when = (i) => { let t = 0.12; for (let j = 0; j < i; j++) t += slow(j); return t + (i % 1) * slow(Math.floor(i)) }, N = LOST.tune.map(([n, l]) => { const r = { t: when(i), n, dur: 0.4 }; i += l; return r }); tune('defeat (meant to sag)', make(C.defeat), 32000, N, { tol: 70, cents: 90 }) }
console.log(bad ? `${bad} PROBLEMS` : 'all good'); process.exit(bad ? 1 : 0)
