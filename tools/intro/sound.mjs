// Makes the soundtrack of the opening film in Node, with the same code the game uses, and measures it.
//   node tools/intro/sound.mjs [out.wav]        ONLY=1 skips the picture
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { track, TOTAL } from '../../src/intro/sound/track.js'
const out = process.argv[2] || 'shots/intro/opening-film.wav', sr = 48000, t0 = performance.now(), lv = [], parts = [...track(sr, 1, (t, v, g, c) => lv.push(v.map((x) => x.toFixed(0).padStart(4)).join('') + ` c${c.toFixed(2)}`))], n = parts.reduce((s, p) => s + p.l.length, 0), b = Buffer.alloc(44 + n * 4)
b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40)
let o = 44, bad = 0, peak = 0; const rows = []
for (const p of parts) { let e = 0, k = 0; for (let i = 0; i < p.l.length; i++) for (const c of [p.l, p.r]) { const v = c[i]; if (!Number.isFinite(v)) bad++; e += v * v; k = Math.max(k, Math.abs(v)); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767) || 0, o); o += 2 } peak = Math.max(peak, k); rows.push(`${p.from.toFixed(0).padStart(2)}s ${(10 * Math.log10(e / p.l.length / 2 + 1e-12)).toFixed(0)} dB, peak ${k.toFixed(2)}  [music noise inner${lv[rows.length]}]`) }
fs.mkdirSync('shots/intro', { recursive: true }); fs.writeFileSync(out, b); console.log('made in', ((performance.now() - t0) / 1000).toFixed(1), 's; length', TOTAL, 's; peak', peak.toFixed(3), 'bad samples', bad); console.log(rows.reduce((s, r, i) => s + r + (i % 2 ? '\n' : '  |  '), ''))
if (!process.env.ONLY) execFileSync('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', '-i', out, '-lavfi', 'showspectrumpic=s=1800x700:legend=0:scale=log:fscale=log:start=30:stop=16000,format=rgb24', out.replace('.wav', '-spectrum.png')])
