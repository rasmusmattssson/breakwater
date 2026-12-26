// Prints what one bot does, second by second, to judge whether it reads like a person.
//   node tools/ai/story.mjs [seed] [map] [bot name] [from] [to] [difficulty]
import { createGame } from './boot.mjs'
const [seed = 1, map = 'live', name = 'Holly', from = 0, to = 60, difficulty = 'regular'] = process.argv.slice(2)
const g = await createGame({ seed: Number(seed), map, difficulty })
const a = g.actors.list.find((x) => x.name === name), T = g.ai.tac
let mode = '', tgt = null, vis = false, shots = 0, spr = false, last = 0
const say = (m) => { if (g.time.now >= from) console.log(`${g.time.now.toFixed(2).padStart(6)} hp${String(Math.round(a.health)).padStart(4)} mag${String(g.ai.brains.get(a).mag).padStart(3)} (${a.position.x.toFixed(0)},${a.position.y.toFixed(0)},${a.position.z.toFixed(0)}) ${m}`) }
g.events.on('kill', ({ victim, attacker, weaponId, distance, headshot }) => { if (victim === a) say(`DIED to ${attacker?.name} ${weaponId} ${distance.toFixed(0)}m`); if (attacker === a) say(`KILLED ${victim.name} ${weaponId} ${distance.toFixed(0)}m${headshot ? ' HEAD' : ''}`) })
g.events.on('spawn', ({ actor }) => { if (actor === a) say('spawn ' + a.weaponId) })
g.events.on('damage', ({ victim, attacker, amount }) => { if (victim === a) say(`   hit by ${attacker?.name} -${amount.toFixed(0)}`) })
g.events.on('shot', ({ shooter, traces }) => { if (shooter === a) { shots++; last = g.time.now; if (traces.some((t) => t.actor)) g.hits = (g.hits || 0) + 1 } })
g.events.on('reload', ({ actor, phase }) => { if (actor === a) say(`   reload ${phase}`) })
g.events.on('grenade:throw', ({ actor }) => { if (actor === a) say('   FRAG out') })
while (g.time.now < to) {
  g.tick(1 / 60); const b = g.ai.brains.get(a); if (!a.alive) { mode = 'dead'; continue }
  if (shots && g.time.now - last > 0.35) { say(`   fired ${shots}, hit ${g.hits || 0}`); shots = 0; g.hits = 0 }
  if (b.mode !== mode) { mode = b.mode; const k = b.from || b.target; say(`${mode.toUpperCase()}${b.goalKind && mode === 'go' ? ' ' + b.goalKind + ' -> ' + (b.goal >= 0 ? `${T.X[b.goal].toFixed(0)},${T.Z[b.goal].toFixed(0)}` : '?') + ' lane ' + b.lane : k ? ` (${k.e.name} ${k.pos.distanceTo(a.position).toFixed(0)}m)` : ''}`) }
  const t = b.target?.e || null, v = !!b.target?.vis
  if (t !== tgt || v !== vis) { if (t) say(`   ${v ? 'sees' : 'lost sight of'} ${t.name} ${t.position.distanceTo(a.position).toFixed(0)}m`); tgt = t; vis = v }
}
