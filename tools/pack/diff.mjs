// Compares pictures of the same view and shows the place where they differ most, enlarged, before | after.
//   node tools/pack/diff.mjs out.png before1.png after1.png [before2.png after2.png ...]
import { execFileSync } from 'node:child_process'
const [out, ...f] = process.argv.slice(2), raw = (p) => { const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p]).toString().trim().split(',').map(Number); return { p, w, h, d: execFileSync('ffmpeg', ['-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e9 }) } }
const rows = []; for (let i = 0; i < f.length; i += 2) {
  const a = raw(f[i]), b = raw(f[i + 1]), { w, h } = a, N = 20, gw = Math.floor(w / N), gh = Math.floor(h / N), g = new Float64Array(gw * gh); let sum = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 3, d = (Math.abs(a.d[k] - b.d[k]) + Math.abs(a.d[k + 1] - b.d[k + 1]) + Math.abs(a.d[k + 2] - b.d[k + 2])) / 3; sum += d; const X = Math.floor(x / N), Y = Math.floor(y / N); if (X < gw && Y < gh) g[Y * gw + X] += d / N / N }
  let m = 0; for (let k = 0; k < g.length; k++) if (g[k] > g[m]) m = k; const cw = 320, ch = 200, x = Math.min(Math.max((m % gw) * N - cw / 2, 0), w - cw), y = Math.min(Math.max(Math.floor(m / gw) * N - ch / 2, 0), h - ch)
  console.log(`${f[i + 1].split('/').pop()}: mean difference ${(sum / w / h).toFixed(2)} of 255, the worst patch ${g[m].toFixed(1)} at ${(m % gw) * N},${Math.floor(m / gw) * N}`); rows.push([a.p, b.p, x, y, cw, ch])
}
const args = rows.flatMap(([a, b]) => ['-i', a, '-i', b]), fl = rows.map(([, , x, y, w, h], i) => `[${i * 2}]crop=${w}:${h}:${x}:${y},scale=${w * 3}:-1:flags=lanczos[a${i}];[${i * 2 + 1}]crop=${w}:${h}:${x}:${y},scale=${w * 3}:-1:flags=lanczos[b${i}];[a${i}][b${i}]hstack[r${i}]`).join(';')
execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, '-filter_complex', fl + ';' + rows.map((_, i) => `[r${i}]`).join('') + (rows.length > 1 ? `vstack=inputs=${rows.length}[o]` : 'null[o]'), '-map', '[o]', '-frames:v', '1', out])
