// Is it an "o"? Compares the laugh's vowel with vowels of the Mac's own speech voices (for measuring only, nothing of it is used).
//   for each word: say -v Daniel -o x.aiff "Ho! Ho! Ho!"; ffmpeg to 16 kHz mono WAV named Ho-Daniel.wav; then  node tools/xmas/sound-laugh.mjs <folder>
import fs from 'node:fs'
import { laugh } from '../../src/audio/sleigh.js'
import { kit } from './sound-lib.mjs'
const dir = process.argv[2], sr = 16000
const readWav = (f) => { const b = fs.readFileSync(f), o = b.indexOf('data') + 8, x = new Float32Array((b.length - o) >> 1); for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(o + i * 2) / 32768; return x }
/** Resonances of the vocal tract by linear prediction: average over the loud frames. Returns formants and an envelope in 24 mel bands. */
function vowel(x) {
  const W = 512, P = 18, frames = []; let top = 0; for (let i = 0; i + W < x.length; i += 160) { let e = 0; for (let j = 0; j < W; j++) e += x[i + j] ** 2; frames.push([i, e]); top = Math.max(top, e) }
  const env = new Float64Array(24), F = [[], []]; let n = 0
  for (const [i, e] of frames) { if (e < top * 0.12) continue
    const w = Array.from({ length: W }, (_, j) => ((x[i + j] || 0) - 0.94 * (x[i + j - 1] || 0)) * (0.54 - 0.46 * Math.cos(2 * Math.PI * j / W))), r = Array.from({ length: P + 1 }, (_, l) => { let s = 0; for (let j = l; j < W; j++) s += w[j] * w[j - l]; return s }); r[0] *= 1.0005
    let a = [1], E = r[0]; for (let m = 1; m <= P; m++) { let k = 0; for (let j = 0; j < m; j++) k -= a[j] * r[m - j]; k /= E; const b = [...a, 0]; for (let j = 1; j <= m; j++) b[j] = (a[j] || 0) + k * (a[m - j] || 0); a = b; E *= 1 - k * k }
    const H = (f) => { let re = 0, im = 0; for (let j = 0; j <= P; j++) { re += a[j] * Math.cos(2 * Math.PI * f * j / sr); im -= a[j] * Math.sin(2 * Math.PI * f * j / sr) } return -10 * Math.log10(re * re + im * im) }
    const pk = []; for (let f = 220; f < 3400; f += 10) { const h = H(f); if (h > H(f - 10) && h >= H(f + 10)) pk.push(f) } if (pk.length > 1) { F[0].push(pk[0]); F[1].push(pk[1]) }
    for (let q = 0; q < 24; q++) env[q] += H(700 * (10 ** ((180 + q * 78) / 2595) - 1)); n++ }
  const med = (v) => v.sort((p, q) => p - q)[v.length >> 1]; let m = 0; for (let q = 0; q < 24; q++) { env[q] /= n; m += env[q] / 24 } for (let q = 0; q < 24; q++) env[q] -= m; return { f1: med(F[0]), f2: med(F[1]), env, n }
}
const [d, k] = kit(sr, Number(process.argv[3] || 5)), mine = vowel(laugh(d, k)); console.log('laugh'.padEnd(14), 'F1', mine.f1, 'F2', mine.f2)
const by = {}; for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.wav')).sort()) { const v = vowel(readWav(`${dir}/${f}`)); let s = 0; for (let q = 0; q < 24; q++) s += (v.env[q] - mine.env[q]) ** 2; const dist = Math.sqrt(s / 24); console.log(f.replace('.wav', '').padEnd(14), 'F1', v.f1, 'F2', v.f2, ' distance', dist.toFixed(1), 'dB'); (by[f.split('-')[0]] ||= []).push(dist) }
if (process.env.BANDS) { const ref = fs.readdirSync(dir).filter((f) => /^Ho-.*wav$/.test(f)).map((f) => vowel(readWav(`${dir}/${f}`)).env); console.log('Hz   ', mine.env.reduce((o, _, q) => o + String(Math.round(700 * (10 ** ((180 + q * 78) / 2595) - 1))).padStart(6), '')); for (const [n, e] of [['laugh', mine.env], ...ref.map((r, i) => ['Ho ' + i, r])]) console.log(n.padEnd(5), [...e].map((v) => v.toFixed(0).padStart(6)).join('')) }
console.log('mean distance:', Object.entries(by).map(([w, a]) => `${w} ${(a.reduce((p, q) => p + q, 0) / a.length).toFixed(1)}`).join('  '))
