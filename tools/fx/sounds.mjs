// Makes every sound in Node and measures it.   node tools/fx/sounds.mjs [filter]
import { render, order, LIBRARY, loudness } from '../../src/audio/library.js'
import { createDsp } from '../../src/audio/dsp.js'
import fs from 'node:fs'
import os from 'node:os'
const want = process.argv[2] ? new RegExp(process.argv[2]) : null, pcm = `${os.tmpdir()}/breakwater-pcm`; fs.mkdirSync(pcm, { recursive: true })
const rows = []; let total = 0, bytes = 0
for (const [name, v] of order()) {
  if (want && !want.test(name)) continue
  const t0 = performance.now(); let s; try { s = render(name, v) } catch (e) { console.log('FAILED', name, v, e.message); process.exitCode = 1; continue } const ms = performance.now() - t0; total += ms
  const c = s.ch[0], sr = s.rate, d = createDsp(sr); let bad = 0, dc = 0, pk = 0, at = 0; for (const x of s.ch) { bytes += x.length * 4; for (let i = 0; i < x.length; i++) { if (!Number.isFinite(x[i])) bad++; dc += x[i]; if (Math.abs(x[i]) > pk) { pk = Math.abs(x[i]); at = i } } }
  // when 90 % of the energy has passed, and how the energy splits over the bands
  let e = 0; for (const x of c) e += x * x; let a = 0, t90 = 0; for (let i = 0; i < c.length; i++) { a += c[i] * c[i]; if (a > e * 0.9) { t90 = i / sr; break } }
  const band = (lo, hi) => { const y = d.eq(d.eq(Float32Array.from(c), 'hp', lo), 'lp', hi); let q = 0; for (const x of y) q += x * x; return q }, bands = [[20, 120], [120, 400], [400, 1200], [1200, 4000], [4000, 16000]].filter(([lo]) => lo < sr * 0.45).map(([lo, hi]) => band(lo, hi)), bs = bands.reduce((p, q) => p + q, 0)
  let cen = 0, tot = 0; { const n = 4096, o = Math.max(0, Math.min(at - 200, c.length - n)), re = []; for (let b = 1; b < 120; b++) { const f = 30 * 2 ** (b / 12.5); if (f > sr * 0.45) break; let x = 0, y = 0; for (let i = 0; i < n && o + i < c.length; i++) { const w = 6.2832 * f * i / sr; x += c[o + i] * Math.cos(w); y += c[o + i] * Math.sin(w) } const p = (x * x + y * y) * f; cen += p * Math.log2(f); tot += p } }
  rows.push({ name: `${name}#${v}`, sec: +(c.length / sr).toFixed(2), ch: s.ch.length, ms: Math.round(ms), peak: +pk.toFixed(2), play: +(20 * Math.log10(s.gain * pk)).toFixed(1), level: LIBRARY[name].level, dc: +(dc / c.length).toFixed(4), end: +Math.abs(c[c.length - 1]).toFixed(4), t90: Math.round(t90 * 1000), centre: Math.round(2 ** (cen / tot)), bands: bands.map((b) => Math.round(b / bs * 100)).join('/'), bad })
  if (v === 0 || want) fs.writeFileSync(`${pcm}/${name}#${v}@${sr}x${s.ch.length}.f32`, Buffer.from(s.ch.length === 1 ? c.buffer : (() => { const o = new Float32Array(c.length * 2); for (let i = 0; i < c.length; i++) { o[i * 2] = c[i]; o[i * 2 + 1] = s.ch[1][i] } return o })().buffer))
}
console.log('name                 sec  ch  ms   playPeak level  dc      end     t90ms centreHz  <120/400/1.2k/4k/16k %')
for (const r of rows) console.log(r.name.padEnd(20), String(r.sec).padEnd(5), r.ch, String(r.ms).padStart(4), String(r.play).padStart(7), String(r.level).padStart(6), String(r.dc).padStart(8), String(r.end).padStart(7), String(r.t90).padStart(6), String(r.centre).padStart(6), ' ', r.bands, r.bad ? `BAD ${r.bad}` : '')
console.log(`${rows.length} buffers, ${Math.round(total)} ms, ${(bytes / 1e6).toFixed(1)} MB`)
