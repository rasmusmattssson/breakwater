// Tools for looking at sound: WAV files, loudness, spectra, pitch, and pictures (spectrogram with the intended notes drawn on top).
import fs from 'node:fs'
import path from 'node:path'
import { writePng } from '../ai/png.mjs'
import { createDsp } from '../../src/audio/dsp.js'
import { createKit } from '../../src/audio/kit.js'
export const OUT = 'shots/xmas/sound', db = (x) => 20 * Math.log10(Math.max(1e-9, x)), hz = (n) => 440 * 2 ** ((n - 69) / 12)
export const kit = (sr = 48000, seed = 1) => { const d = createDsp(sr, seed); return [d, createKit(d)] }
export const drain = (g) => { if (typeof g?.next !== 'function') return g; let r; while (!(r = g.next()).done); return r.value }
export const mono = (ch) => { if (ch.length === 1) return ch[0]; const o = new Float32Array(ch[0].length); for (let i = 0; i < o.length; i++) o[i] = (ch[0][i] + ch[1][i]) / 2; return o }
/** 16-bit WAV; peak = null keeps the level. */
export function wav(name, ch, sr, peak = null) {
  let g = 1; if (peak) { let m = 0; for (const c of ch) for (const v of c) m = Math.max(m, Math.abs(v)); g = peak / m }
  const n = ch[0].length, C = ch.length, b = Buffer.alloc(44 + n * C * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * C * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(C, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * C * 2, 28); b.writeUInt16LE(C * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * C * 2, 40)
  let o = 44; for (let i = 0; i < n; i++) for (const c of ch) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, c[i] * g)) * 32767), o); o += 2 }
  const f = name.includes('/') ? name : `${OUT}/${name}.wav`; fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, b); return f
}
/** Integrated loudness after ITU-R BS.1770 (K weighting, 400 ms blocks, two gates), loudest 3 s, and the range between quiet and loud. */
export function lufs(ch, sr) {
  const d = createDsp(sr), y = ch.map((c) => d.eq(d.eq(Float32Array.from(c), 'hs', 1700, 0.707, 4), 'hp', 38, 0.5)), W = Math.round(sr * 0.4), H = Math.round(sr * 0.1), e = []
  for (let i = 0; i + W <= y[0].length; i += H) { let s = 0; for (const c of y) for (let j = i; j < i + W; j++) s += c[j] * c[j]; e.push(s / W * (ch.length === 1 ? 2 : 1)) }
  const L = (p) => -0.691 + 10 * Math.log10(p + 1e-12), mean = (a) => a.reduce((p, q) => p + q, 0) / Math.max(1, a.length), a = e.filter((x) => L(x) > -70), g = L(mean(a)) - 10, b = a.filter((x) => L(x) > g), sorted = [...b].sort((p, q) => p - q)
  let short = 0; for (let i = 0; i + 27 < e.length; i++) short = Math.max(short, mean(e.slice(i, i + 27)))
  return { integrated: +L(mean(b)).toFixed(1), loudest3s: +L(short || Math.max(...e, 0)).toFixed(1), range: +(L(sorted[Math.floor(sorted.length * 0.95)] || 0) - L(sorted[Math.floor(sorted.length * 0.1)] || 0)).toFixed(1) }
}
export function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t } } }
}
/** Magnitude spectrum of n samples from i on, Hann window, zero padded to m. */
export function spectrum(x, i, n, m = n) { const re = new Float64Array(m), im = new Float64Array(m); for (let j = 0; j < n; j++) re[j] = (x[i + j] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / n)); fft(re, im); const o = new Float64Array(m / 2); for (let j = 0; j < m / 2; j++) o[j] = Math.hypot(re[j], im[j]) * 4 / n; return o }
/** Exact frequency and strength of the strongest peak near f (within cents). */
export function peakNear(x, sr, at, f, cents = 80, dur = 0.25) {
  const n = Math.round(dur * sr), m = 1 << Math.ceil(Math.log2(n * 4)), s = spectrum(x, Math.round(at * sr), n, m), lo = Math.floor(f * 2 ** (-cents / 1200) * m / sr), hi = Math.ceil(f * 2 ** (cents / 1200) * m / sr); let b = lo; for (let i = lo; i <= hi; i++) if (s[i] > s[b]) b = i
  const [p, q, r] = [s[b - 1], s[b], s[b + 1]].map((v) => Math.log(v + 1e-12)), o = b === lo || b === hi ? 0 : 0.5 * (p - r) / (p - 2 * q + r); return { f: (b + o) * sr / m, a: s[b], edge: b === lo || b === hi }
}
/** Share of the energy per band, in percent. */
export function bands(x, sr, edges = [20, 120, 400, 1200, 4000, 16000]) { const d = createDsp(sr), e = edges.slice(1).map((hi, i) => { if (edges[i] > sr * 0.45) return 0; const y = d.eq(d.eq(d.eq(Float32Array.from(x), 'hp', edges[i]), 'lp', hi), 'lp', hi); let s = 0; for (const v of y) s += v * v; return s }), t = e.reduce((a, b) => a + b, 0) || 1; return e.map((v) => Math.round(v / t * 100)).join('/') }
const FONT = { 0: '757575757', 1: 0 }, DIGIT = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111']
const text = (px, w, h, str, x, y, c = [200, 200, 200]) => { for (const s of String(str)) { if (s === '.') px(x, y + 4, c); else if (s === '-') { px(x, y + 2, c); px(x + 1, y + 2, c); px(x + 2, y + 2, c) } else { const g = DIGIT[+s]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') px(x + i % 3, y + Math.floor(i / 3), c) } x += s === '.' ? 2 : 4 } }
const heat = (v) => { const S = [[4, 5, 16], [40, 20, 90], [130, 30, 120], [220, 70, 80], [250, 160, 60], [255, 250, 200]], u = Math.max(0, Math.min(0.9999, v)) * 5, i = Math.floor(u), f = u - i; return [0, 1, 2].map((k) => S[i][k] + (S[i + 1][k] - S[i][k]) * f) }
/** Waveform over a spectrogram with a logarithmic pitch axis. notes: [{ t, dur, n, c }] are drawn as thin outlines, like a piano roll. */
export function picture(name, ch, sr, { w = 1500, h = 620, lo = 40, hi = 14000, range = 75, notes = [], win = 4096, from = 0, to = null, vlines = [] } = {}) {
  const x = mono(ch), a = Math.round(from * sr), b = Math.min(x.length, Math.round((to ?? x.length / sr) * sr)), W = w, WH = 90, H = h + WH, img = Buffer.alloc(W * H * 3), px = (X, Y, c) => { X = Math.round(X); Y = Math.round(Y); if (X < 0 || Y < 0 || X >= W || Y >= H) return; const o = (Y * W + X) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2] }
  const L = Math.log2(hi / lo), y = (f) => WH + h - 1 - Math.log2(f / lo) / L * h, cols = [], X = (t) => (t - from) * sr / (b - a) * W; let top = 1e-9
  for (let c = 0; c < W; c++) { const s = spectrum(x, Math.round(a + (c + 0.5) / W * (b - a) - win / 2), win), v = new Float64Array(h); for (let r = 0; r < h; r++) { const f0 = lo * 2 ** ((h - r - 1) / h * L), f1 = lo * 2 ** ((h - r) / h * L), i0 = Math.max(1, Math.floor(f0 / sr * win)), i1 = Math.max(i0, Math.ceil(f1 / sr * win)); for (let i = i0; i <= i1 && i < s.length; i++) v[r] = Math.max(v[r], s[i]); if (v[r] > top) top = v[r] } cols.push(v) }
  cols.forEach((v, c) => { for (let r = 0; r < h; r++) px(c, WH + r, heat(1 + 20 * Math.log10(v[r] / top + 1e-9) / range)) })
  for (let c = 0; c < W; c++) { let mn = 0, mx = 0; for (let i = Math.floor(a + c / W * (b - a)); i < a + (c + 1) / W * (b - a); i++) { mn = Math.min(mn, x[i] || 0); mx = Math.max(mx, x[i] || 0) } for (let r = Math.round((1 - mx) * WH / 2); r <= (1 - mn) * WH / 2; r++) px(c, r, [120, 200, 255]) }
  for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) if (f > lo && f < hi) { for (let c = 0; c < W; c += 6) px(c, y(f), [110, 110, 120]); text(px, W, H, f, 2, y(f) - 6) }
  const span = (b - a) / sr, st = span > 40 ? 10 : span > 12 ? 2 : span > 4 ? 1 : span > 1 ? 0.2 : 0.05; for (let t = Math.ceil(from / st) * st; t < from + span; t += st) { for (let r = H - 6; r < H; r++) px(X(t), r, [255, 255, 255]); text(px, W, H, +t.toFixed(2), X(t) + 2, H - 7, [255, 255, 255]) }
  for (const t of vlines) for (let r = 0; r < H; r += 3) px(X(t), r, [90, 255, 140])
  for (const e of notes) { const Y = y(hz(e.n)), c = e.c || [80, 255, 160]; for (let q = X(e.t); q < X(e.t + e.dur); q++) { px(q, Y - 3, c); px(q, Y + 3, c) } for (let r = -3; r <= 3; r++) px(X(e.t), Y + r, c) }
  const f = `${OUT}/${name}.png`; writePng(f, W, H, img); return f
}
