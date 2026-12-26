// Renders sounds by name (library) or by recipe (file:function) and draws them side by side.   node tools/xmas/sound-look.mjs out.png name#v ... | snow:snowStep ...
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'
import { kit, drain, wav, picture, bands, mono, OUT } from './sound-lib.mjs'
const [out, ...names] = process.argv.slice(2), COLS = Number(process.env.COLS || 3), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'look-')), files = []
for (const [i, n] of names.entries()) {
  let r, sr = 48000; if (n.includes(':')) { const [f, fn, ...a] = n.split(':'), [d, k] = kit(sr, 5 + i), M = await import(`../../src/audio/${f}.js`); r = drain(M[fn](d, k, ...a.map((v) => JSON.parse(v)))); if (!Array.isArray(r)) r = [r]; const pk = d.peak(r); d.norm(r, 0.95); console.log(n.padEnd(26), `${(r[0].length / sr).toFixed(2)} s raw ${pk.toFixed(2)}`, bands(mono(r), sr)) }
  else { const { render } = await import('../../src/audio/library.js'), [nm, v = 0] = n.split('#'), s = render(nm, +v); r = s.ch; sr = s.rate; console.log(n.padEnd(26), `${(r[0].length / sr).toFixed(2)} s`, bands(mono(r), sr)) }
  if (process.env.WAV) wav(n.replace(/[:#"]/g, '-'), r, sr); files.push(picture(`look-${i}`, r, sr, { w: Number(process.env.W || 600), h: 300, lo: 40, hi: 16000, win: Number(process.env.WIN || 1024) }))
}
const rows = Math.ceil(files.length / COLS); files.forEach((f, i) => fs.renameSync(f, `${tmp}/${String(i).padStart(3, '0')}.png`)); spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', `${tmp}/*.png`, '-filter_complex', `pad=iw+6:ih+6:3:3:0x303030,tile=${COLS}x${rows}`, '-frames:v', '1', out], { stdio: 'inherit' }); fs.rmSync(tmp, { recursive: true }); console.log('saved', out)
