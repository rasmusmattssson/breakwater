// How long a bot needs to notice somebody who stands, crouches or lies, at several distances, for both teams and for the player. Plain Node:  node tools/crawl/seen.mjs
import { tally } from '../climb/lib.mjs'
globalThis.location ??= { search: '' }
const { createGame } = await import('../ai/boot.mjs'), { createSenses, resetContact } = await import('../../src/ai/senses.js'), THREE = await import('three')
const g = await createGame({ map: new URL('../hold/map.json', import.meta.url).pathname, seed: 4, mode: 'bots', game: 'tdm', difficulty: 'regular', own: true, rules: true }), S = createSenses(g, g.ai.tac, g.ai.squads, g.ai.brains), T = tally(), tac = g.ai.tac
const V = THREE.Vector3, blue = g.actors.list.find((a) => a.team === 'blue' && !a.kind), red = g.actors.list.find((a) => a.team === 'red' && !a.kind)
// pairs of places on open ground that see each other down to the snow
const pairs = {}; for (const D of [8, 20, 35, 50, 71]) pairs[D] = []
let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
for (let i = 0; i < 4000000 && Object.values(pairs).some((l) => l.length < 30); i++) { const a = Math.floor(rnd() * tac.N), b = Math.floor(rnd() * tac.N), d = Math.hypot(tac.X[a] - tac.X[b], tac.Z[a] - tac.Z[b]); for (const D in pairs) if (Math.abs(d - D) < (D > 60 ? 9 : 1.5) && pairs[D].length < 30 && Math.abs(tac.Y[a] - tac.Y[b]) < 0.3 && g.physics.lineClear(new V(tac.X[a], tac.Y[a] + 1.64, tac.Z[a]), new V(tac.X[b], tac.Y[b] + 0.15, tac.Z[b]), 'blocksSight')) pairs[D].push([a, b]) }
function time(watcher, target, pose, [n, m], shot = false) {
  const b = g.ai.brains.get(watcher), P = (q) => new V(tac.X[q], tac.Y[q], tac.Z[q]), at = P(n), to = P(m), yaw = Math.atan2(at.x - to.x, at.z - to.z)
  g.actors.spawn(watcher, { position: at, yaw }); g.actors.spawn(target, { position: to, yaw: yaw + Math.PI }); watcher.eyeHeight = 1.64; target.protectedUntil = 0; target.lastShotAt = -99
  watcher.pitch = -Math.atan2(1.2, at.distanceTo(to)); if (pose === 'lies') { target.lying = true; target.lieT = 1; target.prone.goal = target.prone.s = 1; target.prone.yaw = target.yaw } target.crouching = pose === 'crouches'
  const c = b.map.get(target); for (const o of b.contacts) resetContact(o); c.nextLook = 0; c.lookedAt = g.time.now; b.look.c = null; const t0 = g.time.now, all = b.contacts; b.contacts = [c]
  while (!c.noticed && g.time.now - t0 < 12) { g.time.now += 0.05; if (shot) target.lastShotAt = g.time.now; S.perceive(b, g.time.now) } b.contacts = all; g.time.now += 1; return g.time.now - 1 - t0
}
const mid = (l) => [...l].sort((x, y) => x - y)[l.length >> 1], R = {}
for (const D in pairs) { const row = (R[D] = {}); for (const pose of ['stands', 'crouches', 'lies']) row[pose] = [mid(pairs[D].map((p) => time(blue, red, pose, p))), mid(pairs[D].map((p) => time(red, blue, pose, p)))]; row.fires = mid(pairs[D].map((p) => time(blue, red, 'lies', p, true))); console.log(`${D} m (${pairs[D].length} places): stands ${row.stands.map((v) => v.toFixed(2))} s, crouches ${row.crouches.map((v) => v.toFixed(2))}, lies ${row.lies.map((v) => (v > 11.9 ? 'not at all' : v.toFixed(2)))}, lies and fires ${row.fires.toFixed(2)}   (seen by blue, seen by red)`) }
T.check(Object.values(pairs).every((l) => l.length >= 10), 'enough places at every distance', Object.values(pairs).map((l) => l.length).join(' ')); T.check([20, 35, 50].every((D) => R[D].lies[0] > R[D].stands[0] * 1.4 && R[D].lies[1] > R[D].stands[1] * 1.4), 'whoever lies is noticed later'); T.check(R[71].lies.every((v) => v > 11.9) && R[71].stands.every((v) => v < 11.9), 'and beyond 60 m not at all, unless he fires', `${R[71].fires.toFixed(2)} s when he does`)
T.check(Object.values(R).every((r) => Math.abs(r.lies[0] - r.lies[1]) <= 0.35 + 0.15 * r.lies[0]), 'the same for both teams')
{ // the player is a body like any other: nothing in the eyes of a bot asks who sits behind it. No player in plain Node, so a soldier takes that place
  red.isPlayer = true; red.isBot = false; const a = mid(pairs[35].map((p) => time(blue, red, 'lies', p))), o = R[35].lies[0]; red.isPlayer = false; red.isBot = true; T.check(Math.abs(a - o) < 0.35 + 0.15 * o, 'and for the player', `${a.toFixed(2)} against ${o.toFixed(2)} s at 35 m`)
}
// a pair of legs right in front of the boots is noticed at once, even from the wrong side
T.check(R[8].lies.every((v) => v < 1.6), 'close by there is no hiding', `${R[8].lies.map((v) => v.toFixed(2))} s at 8 m`); T.done(); process.exit(0)
