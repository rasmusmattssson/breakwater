// Rules of the mode Hold and of the ship's guns, in plain Node, a few seconds.   node tools/hold/rules.mjs
import * as THREE from 'three'
import { createHold, RULES } from '../../src/match/hold.js'
let bad = 0; const ok = (name, yes, more = '') => { if (!yes) bad++; console.log(`${yes ? 'PASS' : 'FAIL'} ${name}${more !== '' ? ' (' + more + ')' : ''}`) }
const V = (x, y, z) => new THREE.Vector3(x, y, z), near = (a, b, e = 0.1) => Math.abs(a - b) < e
const zone = (id, letter, x) => ({ id, letter, name: id, box: new THREE.Box3(V(x - 5, 0, -5), V(x + 5, 3, 5)) })
const man = (team, x, y = 0) => ({ team, alive: true, position: V(x, y, 0) }), DT = 1 / 60
const run = (h, who, s) => { const all = []; for (let i = 0; i < Math.round(s / DT); i++) for (const e of h.step(DT, who)) all.push({ ...e, by: e.by && [...e.by], t: i * DT }); return all }
const until = (h, who, type, max = 60) => { for (let i = 0; i < max / DT; i++) for (const e of h.step(DT, who)) if (e.type === type) return (i + 1) * DT; return Infinity }
const fresh = () => createHold([zone('a', 'A', 0), zone('b', 'B', 40), zone('c', 'C', 80)])
{
  let h = fresh(); ok('starts with nobody', h.places.every((p) => p.owner === null && p.level === 0))
  ok('feet on the floor count, on the roof not', h.at(V(0, -0.1, 0)) === h.places[0] && h.at(V(0, 3.1, 0)) === null && h.at(V(20, 0, 0)) === null)
  const one = until(h, [man('blue', 0)], 'taken'); ok('one takes an empty place', near(one, RULES.take), one.toFixed(2) + ' s')
  const flip = until(h, [man('red', 0)], 'taken'); ok("the other team's place takes twice that", near(flip, RULES.take * 2), flip.toFixed(2) + ' s')
  h = fresh(); const two = until(h, [man('red', 0), man('red', 1)], 'taken'), h3 = fresh(), four = until(h3, [0, 1, 2, 3].map((x) => man('red', x)), 'taken'), h4 = fresh(), eight = until(h4, [0, 1, 2, 3, 4, -1, -2, -3].map((x) => man('red', x)), 'taken')
  ok('more people are faster, up to four', two < one && four < two && near(four, eight), [one, two, four, eight].map((v) => v.toFixed(1)).join(' '))
}
{
  const h = fresh(), blue = man('blue', 0), red = man('red', 2); run(h, [blue], 3); const at = h.places[0].level, e = run(h, [blue, red], 5)
  ok('both inside: nobody makes progress', h.places[0].level === at && h.places[0].contested && e.filter((x) => x.type === 'contested').length === 1)
  run(h, [blue, red, man('blue', 1), man('blue', 3)], 5); ok('not even three against one', h.places[0].level === at)
  red.alive = false; const c = run(h, [blue, red], 0.1); ok('the dead do not count', c[0]?.type === 'clear' && h.places[0].level > at)
}
{
  const h = fresh(); run(h, [man('blue', 0)], 4); run(h, [], RULES.back); ok('left alone, a half-taken place goes back to nobody', h.places[0].level === 0 && !h.places[0].taking)
  run(h, [man('blue', 0)], 9); const e = run(h, [man('red', 0)], 5); ok('taking is told once', e.filter((x) => x.type === 'taking').length === 1 && h.places[0].owner === 'blue'); run(h, [], RULES.back); ok('and an owned one goes back to its owner', h.places[0].level === 1)
  const l = run(h, [man('red', 0)], RULES.take * 2 + 0.2).map((x) => `${x.type} ${x.team}`); ok('order of events', l.join(', ') === 'taking red, lost blue, taken red', l.join(', '))
}
{
  const h = fresh(); run(h, [man('blue', 0), man('red', 40)], RULES.take + 0.1); const s = { ...h.points }; run(h, [], RULES.tick * 10); ok('a held place gives a point each ' + RULES.tick + ' s', near(h.points.blue - s.blue, 10, 0.05) && near(h.points.red - s.red, 10, 0.05))
  run(h, [man('blue', 80)], RULES.take + 0.1); const t = { ...h.points }; run(h, [], RULES.tick * 10); ok('two places give twice as much', near(h.points.blue - t.blue, 20, 0.05) && near(h.points.red - t.red, 10, 0.05))
  const w = run(fresh(), [man('blue', 0), man('blue', 1), man('red', 40)], 9).find((x) => x.type === 'taken' && x.team === 'blue'); ok('everybody inside gets the credit', w.by.length === 2 && w.by.every((a) => a.team === 'blue'))
  h.reset(); ok('reset', h.points.blue === 0 && h.places.every((p) => p.owner === null && p.level === 0))
}
{ // the two teams are treated alike: the same people on swapped sides give the mirror image
  const a = fresh(), b = fresh(); let same = true; const rnd = (() => { let s = 9; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  for (let k = 0; k < 200; k++) { const who = Array.from({ length: 6 }, () => man(rnd() < 0.5 ? 'blue' : 'red', [0, 40, 80, 20][Math.floor(rnd() * 4)])), swap = who.map((m) => ({ ...m, team: m.team === 'blue' ? 'red' : 'blue' })); for (let i = 0; i < 60; i++) { a.step(DT, who); b.step(DT, swap) } if (a.places.some((p, i) => Math.abs(p.level + b.places[i].level) > 1e-9) || Math.abs(a.points.blue - b.points.red) > 1e-9) same = false }
  ok('no team is favoured by the rules', same)
}
// ---- the ship's guns on the real map ----
const { createGame } = await import('../ai/boot.mjs'), MAP = new URL('./map.json', import.meta.url).pathname
const g = await createGame({ map: MAP, seed: 3, game: 'hold', rules: true, own: true }), G = g.match.guns, { GUNS } = await import('../../src/match/shipguns.js'), b = g.world.bounds, o = {}
{
  let n = 0, near_ = 1e9, ship = 1e9; for (let x = b.min.x; x <= b.max.x; x += 0.5) for (let z = b.min.z; z <= b.max.z; z += 0.5) { if (!G.allowed(x, z)) continue; n++; for (let i = 0; i < GUNS.shells; i++) { G.offset(i, o); for (const s of G.spawns) near_ = Math.min(near_, Math.hypot(x + o.x - s.x, z + o.z - s.z) - GUNS.radius); ship = Math.min(ship, 20.5 - (z + o.z)) } }
  ok('no salvo reaches a place where people arrive, tried ' + n + ' targets against ' + G.spawns.length + ' spawns', near_ > 2, 'nearest blast edge ' + near_.toFixed(1) + ' m away'); ok('and none lands on the ship', ship > 0, ship.toFixed(1) + ' m short of it')
  ok('the forest gate can be fired at', G.allowed(0, -33))
}
{
  const A = g.actors.list.find((a) => a.team === 'blue'), B = g.actors.list.find((a) => a.team === 'red'), P = g.match.hold.places.find((p) => p.id === 'ship'), log = []; g.ai.update = () => {}
  for (const k of ['order', 'fired', 'ready']) g.events.on('shipguns:' + k, (e) => log.push([k, g.time.now, e])); g.events.on('explosion', (e) => log.push(['bang', g.time.now, e, g.match.blast]))
  const desk = () => { A.position.copy(G.console); A.velocity.set(0, 0, 0) }, tick = (s) => { for (let i = 0; i < s * 60; i++) { for (const a of g.actors.list) a.protectedUntil = 1e9; g.tick(1 / 60) } }
  desk(); ok('not while nobody holds the ship', !G.order(A, 0, -33)); P.owner = 'blue'; P.level = 1; ok('not before they are loaded', !G.order(A, 0, -33)); tick(GUNS.first + 6); ok('loaded is told to the holders', log.some((l) => l[0] === 'ready' && l[2].team === 'blue'))
  desk(); B.position.copy(G.console); ok('the other team cannot', !G.order(B, 0, -33)); A.position.set(0, 0, 0); ok('not from far away', !G.order(A, 0, -33)); desk(); const s = G.spawns[0]; ok('not at a spawn', !G.order(A, s.x, s.z))
  const t = g.time.now; ok('the holder at the console can', G.order(A, 0, -33)); ok('once, then they are loaded again', !G.order(A, 0, -33)); tick(GUNS.turn + GUNS.flight + 2)
  const f = log.filter((l) => l[0] === 'fired'), x = log.filter((l) => l[0] === 'bang'); ok('three shots, three blasts', f.length === 3 && x.length === 3 && x.every((l) => l[3] === 'shipguns')); ok('about three seconds to run after each shot', f.every((l, i) => near(x[i][1] - l[1], GUNS.flight, 0.05)), f.map((l, i) => (x[i][1] - l[1]).toFixed(2)).join(' ') + ', first blast ' + (x[0][1] - t).toFixed(1) + ' s after the order')
  ok('both turrets fire', new Set(f.map((l) => l[2].muzzle)).size === 2); P.owner = 'red'; P.level = -1; tick(GUNS.load); B.position.copy(G.console); ok('whoever holds the ship then can use them', G.can(B) && !G.can(A))
}
console.log(bad ? `FAIL ${bad} checks` : 'PASS all rules'); process.exit(bad ? 1 : 0)
