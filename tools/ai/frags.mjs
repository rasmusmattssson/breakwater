// Where do bots' frags land compared with where they were meant to, and what do they do?  GRAV=9.8 tries other physics.
import { createGame } from './boot.mjs'
const miss = [], first = [], hit = [], open = new Map(); let throws = 0, flee = 0, own = 0
for (let s = 1; s <= 4; s++) {
  const g = await createGame({ seed: s, map: process.argv[2] || 'arena', difficulty: 'veteran' }); const log = (g.ai.grenades.log = [])
  g.events.on('grenade:throw', ({ actor }) => { throws++; open.set(actor, 1) })
  g.events.on('grenade:bounce', ({ position }) => { // first touch, for the thrower whose aim fits best
    let b = null, bd = 1e9; for (const q of log) if (open.get(q.owner)) { const d = Math.hypot(q.aim.x - position.x, q.aim.z - position.z); if (d < bd) { bd = d; b = q } }
    if (b) { first.push(bd); open.delete(b.owner) } })
  g.events.on('explosion', ({ position, attacker, weaponId }) => { if (weaponId !== 'frag') return; const i = log.findIndex((q) => q.owner === attacker); if (i < 0) return; const q = log.splice(i, 1)[0]; miss.push(Math.hypot(q.aim.x - position.x, q.aim.z - position.z)) })
  g.events.on('damage', ({ victim, attacker, amount, weaponId }) => { if (weaponId === 'frag') { if (victim === attacker) own++; else hit.push(amount) } })
  const was = new Map(); for (let i = 0; i < 200 * 60; i++) { g.tick(1 / 60); for (const [a, b] of g.ai.brains) { if (b.mode === 'evade' && was.get(a) !== 'evade') flee++; was.set(a, b.mode) } }
  if (s === 4) console.log('gravity in use', g.ai.grenades.gravity.toFixed(2), 'roll', g.ai.grenades.roll.toFixed(2))
}
for (const l of [miss, first]) l.sort((a, b) => a - b); console.log('first touch error p50', first[first.length >> 1]?.toFixed(1), 'p90', first[Math.floor(first.length * 0.9)]?.toFixed(1)); console.log('throws', throws, 'landing error p50', miss[miss.length >> 1]?.toFixed(1), 'p90', miss[Math.floor(miss.length * 0.9)]?.toFixed(1), 'm | hits on enemies', hit.length, 'average damage', (hit.reduce((a, b) => a + b, 0) / (hit.length || 1)).toFixed(0), '| own damage', own, '| bots that ran', flee)
