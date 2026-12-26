// Do the loops run into themselves? Compares the jump at the seam with the normal steps inside the sound.
import { render } from '../../src/audio/library.js'
for (const n of ['wind', 'water', 'hum', 'theme']) { const s = render(n, 0); for (const [c, x] of s.ch.entries()) { let m = 0, sum = 0; for (let i = 1; i < x.length; i++) { const d = Math.abs(x[i] - x[i - 1]); m = Math.max(m, d); sum += d } console.log(n, 'channel', c, 'seam', Math.abs(x[0] - x[x.length - 1]).toFixed(5), 'mean step', (sum / x.length).toFixed(5), 'largest step', m.toFixed(5)) } }
