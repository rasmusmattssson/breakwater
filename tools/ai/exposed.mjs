// How long do bots stand still in the open while hurt or reloading with an enemy in view? (they should not)
import { createGame } from './boot.mjs'
const [n = 4, map = 'live', secs = 200] = process.argv.slice(2).map((v) => isNaN(v) ? v : Number(v))
let still = 0, all = 0; const where = {}
for (let s = 1; s <= n; s++) { const g = await createGame({ seed: s, map }); for (let i = 0; i < secs * 60; i++) { g.tick(1 / 60); for (const [a, b] of g.ai.brains) if (a.alive && b.target?.vis && (b.reloadT > 0.4 || a.health < 35)) { all++; if (Math.hypot(a.velocity.x, a.velocity.z) < 0.6) { still++; where[b.mode] = (where[b.mode] || 0) + 1 } } } }
console.log(map, 'exposed and weak:', (all / 60 / n).toFixed(1), 's per match, standing still', (still / all * 100).toFixed(1) + '%', where)
