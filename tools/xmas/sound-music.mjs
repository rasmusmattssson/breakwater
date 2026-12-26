// Makes the music in Node, measures it, draws it and writes WAV files.   node tools/xmas/sound-music.mjs [menu|rush|victory|defeat ...]
import * as C from '../../src/audio/carols.js'
import { menuNotes, MENU_LENGTH, rushNotes } from '../../src/audio/score.js'
import { kit, drain, wav, lufs, picture, bands, mono } from './sound-lib.mjs'
const want = process.argv.slice(2), on = (n) => !want.length || want.includes(n)
const make = (name, sr, f) => { const [d, k] = kit(sr, 77), t = performance.now(); let slowest = 0, last = t; const g = f(d, k); let r; if (g.next) { while (!(r = g.next()).done) { const n = performance.now(); slowest = Math.max(slowest, n - last); last = n } r = r.value } else r = g; const pk = d.peak(r); d.norm(r, 0.95); console.log(name.padEnd(12), `${(r[0].length / sr).toFixed(2)} s  made in ${Math.round(performance.now() - t)} ms, longest bite ${Math.round(slowest)} ms, ${(r[0].length * r.length * 4 / 1e6).toFixed(1)} MB, raw peak ${pk.toFixed(2)}`, JSON.stringify(lufs(r, sr)), 'bands', bands(mono(r), sr)); return r }
if (on('menu')) { const r = make('menu', 32000, C.menu), by = { box: [90, 255, 160], glock: [255, 255, 120], harp: [120, 180, 255], bell: [255, 140, 255], line4: [255, 170, 90] }; wav('menu-theme', r, 32000); picture('menu-theme', r, 32000, { w: 2000, lo: 45, hi: 8000, notes: menuNotes().map((e) => ({ ...e, c: by[e.by] || [150, 150, 150] })) }); picture('menu-verse2', r, 32000, { from: menuTimeOf(14), to: menuTimeOf(20), lo: 45, hi: 12000, notes: menuNotes().map((e) => ({ ...e, c: by[e.by] || [150, 150, 150] })) }); console.log('length', MENU_LENGTH.toFixed(2)) }
function menuTimeOf(bar) { return MENU_LENGTH * bar / 28 }
if (on('rush')) {
  const parts = {}; for (const [p, sr] of [['bells', 32000], ['high', 32000], ['strings', 24000], ['calm', 24000], ['wild', 24000]]) { parts[p] = make(`rush.${p}`, sr, (d, k) => C.rush(d, k, p)); wav(`rush-${p}`, parts[p], sr) }
  const by = { chime: [90, 255, 160], high: [255, 255, 120], spark: [255, 140, 255], low: [120, 180, 255], mid: [150, 150, 150] }, N = (f) => rushNotes().filter((e) => f.includes(e.by)).map((e) => ({ ...e, c: by[e.by] }))
  picture('rush-bells', parts.bells, 32000, { lo: 200, hi: 9000, notes: N(['chime']) }); picture('rush-high', parts.high, 32000, { lo: 200, hi: 9000, notes: N(['high', 'spark']) }); picture('rush-strings', parts.strings, 24000, { lo: 35, hi: 5000, win: 4096, notes: N(['low', 'mid']) }); picture('rush-calm', parts.calm, 24000, { lo: 35, hi: 9000, win: 2048, to: 8 }); picture('rush-wild', parts.wild, 24000, { lo: 35, hi: 9000, win: 2048, from: 8 })
}
if (on('victory')) { const r = make('victory', 32000, C.victory); wav('victory', r, 32000); picture('victory', r, 32000, { lo: 45, hi: 12000 }) }
if (on('defeat')) { const r = make('defeat', 32000, C.defeat); wav('defeat', r, 32000); picture('defeat', r, 32000, { lo: 45, hi: 9000 }) }
