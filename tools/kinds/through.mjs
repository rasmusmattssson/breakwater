// How often a soldier stands or walks inside a nutcracker, in whole matches of bots. In plain Node.   node tools/kinds/through.mjs [matches] [seed]
import { fork } from 'node:child_process'
const N = Number(process.argv[2] || 12), S0 = Number(process.argv[3] || 5001), MAP = new URL('../hold/map.json', import.meta.url).pathname
if (process.send) {
  const { createGame } = await import('../ai/boot.mjs'), { createLaunchers } = await import('../../src/weapons/launchers.js')
  process.on('message', async (seed) => {
    const g = await createGame({ map: MAP, seed, mode: 'bots', game: 'tdm', difficulty: 'regular', own: true, rules: true }), fly = createLaunchers(g); g.weapons.arc = fly.arc; g.weapons.launch = fly.launch; g.scene.add ??= () => {}
    let nut = 0, near = 0, inside = 0, deep = 0, n = 0, longest = 0; const on = new Map()
    for (let i = 0; i < 60 * 1500 && g.match.state === 'playing'; i++) { g.tick(1 / 60); fly.update(1 / 60); if (i % 3) continue
      for (const q of g.actors.list) { if (q.kind !== 'nutcracker' || !q.alive) continue; nut += 0.05
        for (const o of g.actors.list) { if (o === q || !o.alive || Math.abs(o.position.y - q.position.y) > 1.5) continue; const d = Math.hypot(o.position.x - q.position.x, o.position.z - q.position.z); if (d < 1.5) near += 0.05
          if (d < 0.5) { inside += 0.05; const t = (on.get(o) || 0) + 0.05; if (t === 0.05) n++; on.set(o, t); longest = Math.max(longest, t) } else on.delete(o); if (d < 0.25) deep += 0.05 } } }
    process.send({ nut, near, inside, deep, n, longest, T: g.time.now })
  })
} else {
  const r = []; let k = S0, left = N; await Promise.all([0, 1, 2].map(() => new Promise((ok) => { const w = fork(process.argv[1], process.argv.slice(2), { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }); const go = () => { if (left-- > 0) w.send(k++); else { w.kill(); ok() } }; w.on('message', (m) => { r.push(m); go() }); go() })))
  const s = (f) => (r.reduce((a, b) => a + b[f], 0) / r.length).toFixed(2); console.log(`${r.length} matches: a nutcracker walks ${s('nut')} s a match; somebody within 1.5 m ${s('near')} s, bodies overlapping (< 0.5 m) ${s('inside')} s in ${s('n')} meetings, right through (< 0.25 m) ${s('deep')} s, longest ${Math.max(...r.map((q) => q.longest)).toFixed(2)} s`)
}
