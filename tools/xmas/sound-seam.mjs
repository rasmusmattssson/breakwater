// Do the loops close without a click, a hole or a change of colour?   node tools/xmas/sound-seam.mjs
// Each loop is played twice in a row. The join is compared with 400 random places inside the same loop: sample jump (first and second difference),
// loudness step (50 ms before / after) and a high-passed click detector. "place" = share of ordinary places that are worse than the join (0.05 or less is suspicious).
import { render } from '../../src/audio/library.js'
import { MENU, menuTime } from '../../src/audio/score.js'
let bad = 0
for (const name of ['theme', 'rush.bells', 'rush.strings', 'rush.calm', 'rush.high', 'rush.wild', 'wind', 'water', 'hum']) {
  const s = render(name, 0), row = []
  for (const ch of s.ch) {
    const N = ch.length, at = (i) => ch[((i % N) + N) % N], step = (i) => Math.abs(at(i) - at(i - 1)), bend = (i) => Math.abs(at(i + 1) - 2 * at(i) + at(i - 1)), W = Math.round(s.rate * 0.05)
    const click = (i) => { let m = 0; for (let j = i - 2; j <= i + 2; j++) m = Math.max(m, Math.abs(at(j + 1) - 3 * at(j) + 3 * at(j - 1) - at(j - 2))); let a = 1e-9; for (let j = i - 200; j < i + 200; j++) a += Math.abs(at(j + 1) - 3 * at(j) + 3 * at(j - 1) - at(j - 2)); return m / (a / 400) }
    const lev = (i) => { let e = 1e-12; for (let j = i; j < i + W; j++) e += at(j) ** 2; return 10 * Math.log10(e / W) }, jump = (i) => Math.abs(lev(i) - lev(i - W))
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spots = Array.from({ length: 400 }, () => 300 + Math.floor(rnd() * (N - 600)))
    // music: notes really do start on the seam, so there the loudness step is compared with the other bar lines
    const lines = /rush/.test(name) ? Array.from({ length: Math.round(N / s.rate) - 1 }, (_, i) => Math.round((i + 1) * s.rate)) : name === 'theme' ? Array.from({ length: MENU.bars - 1 }, (_, i) => Math.round(menuTime(i + 1) * s.rate)) : spots, share = (f, list) => list.filter((i) => f(i) >= f(0)).length / list.length
    row.push({ first: share(step, spots), second: share(bend, spots), click: +click(0).toFixed(1), clickP99: +spots.map(click).sort((a, b) => a - b)[395].toFixed(1), level: +jump(0).toFixed(1), levelPlace: share(jump, lines), most: Math.max(...lines.map(jump)) })
  }
  const ok = row.every((r) => r.click < Math.max(8, r.clickP99 * 1.5) && (r.levelPlace > 0.02 || r.level < r.most + 10)); if (!ok) bad++
  console.log(ok ? 'ok   ' : 'LOOK ', name.padEnd(13), `${(s.ch[0].length / s.rate).toFixed(3)} s`, row.map((r) => `step ${r.first.toFixed(2)} bend ${r.second.toFixed(2)} click ${r.click} (99% ${r.clickP99}) level ${r.level} dB (ordinary places up to ${r.most.toFixed(1)})`).join(' | '))
}
// Clicks in the middle: places where one sample jumps far more than its surroundings (third difference against its mean over 400 samples). A struck bell reaches 25.
for (const name of ['theme', 'victory', 'defeat', 'rush.strings', 'rush.bells', 'rush.high', 'sleigh.santa', 'sleigh.wake', 'star.good', 'star.bad', 'glassfall', 'gifts', 'streak', 'kill', 'headshot', 'medal', 'countdown', 'countdown.last', 'call.good', 'call.bad', 'start', 'church', 'sleighs', 'sleigh.bells', 'sleigh.dust', 'confetti', 'glassburst', 'horn', 'clink']) {
  const s = render(name, 0), x = s.ch[0], N = x.length, g = new Float32Array(N), sum = new Float64Array(N + 1); for (let i = 2; i < N - 1; i++) g[i] = Math.abs(x[i + 1] - 3 * x[i] + 3 * x[i - 1] - x[i - 2]); for (let i = 0; i < N; i++) sum[i + 1] = sum[i] + g[i]
  const hits = []; for (let i = 300; i < N - 300; i++) { const r = g[i] / ((sum[i + 200] - sum[i - 200]) / 400 + 2e-5); if (r > 30 && g[i] > 0.004) { if (hits.length && i - hits[hits.length - 1][0] < 800) { if (r > hits[hits.length - 1][1]) hits[hits.length - 1] = [i, r, g[i]] } else hits.push([i, r, g[i]]) } }
  if (hits.length) bad++; console.log(hits.length ? 'LOOK ' : 'ok   ', name.padEnd(13), hits.length, 'sudden places', hits.slice(0, 6).map(([i, r, a]) => `${(i / s.rate).toFixed(2)}s x${r.toFixed(0)} (${a.toFixed(3)})`).join(', '))
}
process.exit(bad ? 1 : 0)
