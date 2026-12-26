// Which part of the AI causes the slowest frames? node tools/ai/spikes.mjs [seed] [map]
import { createGame } from './boot.mjs'
import { performance, PerformanceObserver } from 'node:perf_hooks'
const gcs = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) gcs.push([e.startTime, e.duration]) }).observe({ entryTypes: ['gc'] })
const [seed = 1, map = 'live'] = process.argv.slice(2)
const g = await createGame({ seed: Number(seed), map })
const t = [], at = []
for (let i = 0; i < 60 * 600; i++) { g.tick(1 / 60); t.push(g.aiMs); at.push(performance.now()); if (i % 600 === 0) await new Promise((r) => setTimeout(r)) }
await new Promise((r) => setTimeout(r, 50))
const idx = t.map((v, i) => i).sort((a, b) => t[b] - t[a]).slice(0, 14)
for (const i of idx) { const end = at[i], gc = gcs.filter(([s, d]) => s < end && s + d > end - t[i] - 0.3).reduce((x, q) => x + q[1], 0); console.log(`frame ${i} (${(i / 60).toFixed(1)} s) ${t[i].toFixed(2)} ms, garbage collection ${gc.toFixed(2)} ms`) }
const s = [...t].sort((a, b) => a - b); console.log('avg', (t.reduce((a, b) => a + b) / t.length).toFixed(3), 'p99', s[Math.floor(s.length * 0.99)].toFixed(3), 'p99.9', s[Math.floor(s.length * 0.999)].toFixed(3), 'over 2 ms:', t.filter((v) => v > 2).length, 'after 10 s:', t.slice(600).filter((v) => v > 2).length)
