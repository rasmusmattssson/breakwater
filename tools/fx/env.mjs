// Envelope of the shots in time windows (dB rms), whole band and above 1 kHz.
import { render, LIBRARY } from '../../src/audio/library.js'
import { createDsp } from '../../src/audio/dsp.js'
const W = [[0, 3], [3, 10], [10, 25], [25, 50], [50, 90], [90, 160], [160, 300]]
for (const n of process.argv.slice(2).length ? process.argv.slice(2) : ['gun.ar', 'gun.smg', 'gun.shotgun', 'gun.sniper', 'gun.pistol', 'explosion', 'blast', 'crack']) {
  const s = render(n, 0), d = createDsp(s.rate), h = d.eq(Float32Array.from(s.ch[0]), 'hp', 1000)
  const e = (x) => W.map(([a, b]) => { let q = 0, c = 0; for (let i = Math.round(a * s.rate / 1000); i < b * s.rate / 1000 && i < x.length; i++) { q += x[i] * x[i]; c++ } return c ? (10 * Math.log10(q / c + 1e-9)).toFixed(0).padStart(4) : '   -' }).join('')
  console.log(n.padEnd(12), 'all', e(s.ch[0]), '  >1k', e(h))
}
