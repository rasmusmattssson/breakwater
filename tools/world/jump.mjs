// Can you get out of the map? Sprints, jumps and climbs outwards from every edge, from the ship, from the quay towards the ship and from the high places.
// The places come from the bots' map, so they follow the layout by themselves.   PART=0/3 1/3 2/3 share the work.
//   BROKEN=1 breaks every pane first.
//   PART=0/3 node tools/shot.mjs --port 5221 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/world/jump.mjs
export default async ({ run, step, set }) => {
  if (process.env.BROKEN) console.log('broken panes:', await run(() => { const g = window.__game; g.combat.breakGlass(new g.THREE.Vector3(0, 4, 0), 99); return g.combat.panes.filter((p) => p.broken).length }))
  const [part, parts] = (process.env.PART || '0/1').split('/').map(Number)
  const pts = await run(() => {
    const g = window.__game, out = [], seen = new Set(), W = Math.PI / 2, E = -W, N = 0, Z = Math.PI, b = g.world.bounds
    const add = (n, yaw, why, grid) => { const k = `${why},${Math.round(n.p.x / grid)},${Math.round(n.p.z / grid)},${Math.round(n.p.y)},${yaw.toFixed(1)}`; if (seen.has(k)) return; seen.add(k); out.push({ p: [n.p.x, n.p.y + 0.02, n.p.z], yaw, why }) }
    for (const n of g.nav.nodes) { const { x, y, z } = n.p, ship = z > 20.4 && y > 1.8
      if (x < b.min.x + 2.4) add(n, W, 'west edge', 4); if (x > b.max.x - 2.4) add(n, E, 'east edge', 4); if (z < b.min.z + 2.6) add(n, N, 'back of the woods', 4)
      if (ship) { const d = Math.atan2(-Math.sign(x), -1); if (z > 28) add(n, Z, 'ship sea side', 4); if (z < 23) add(n, N, 'ship quay side', 4); if (Math.abs(x) > 26) for (const q of [x < 0 ? W : E, Z + (x < 0 ? -0.6 : 0.6)]) add(n, q, 'ship ends', 3) }
      else if (z > 17) add(n, Z, 'quay edge', 3)
      if ((n.high || y > 2.4) && !ship) for (const q of [W, E, N, Z]) add(n, q, 'high place', 7)
      if (ship && y > 4) for (const q of [W, E, N, Z]) add(n, q, 'upper decks', 5) }
    return out
  })
  const b = await run(() => { const b = window.__game.world.bounds; return [b.min.x, b.max.x, b.min.z, b.max.z] }), mine = pts.filter((_, i) => i % parts === part), t0 = Date.now(), by = {}; let bad = 0, n = 0
  for (const q of mine) {
    if (Date.now() - t0 > 75000) break
    await run((q) => { const g = window.__game, a = g.player.actor; g.actors.spawn(a, { position: new g.THREE.Vector3(...q.p), yaw: q.yaw }); a.protectedUntil = 1e9 }, q); await step(0.05)
    await set('forward', true); await set('sprint', true); await step(0.2); await set('jump', true); await step(0.15); await set('jump', false); await step(0.75); await set('jump', true); await step(0.15); await set('jump', false); await step(1.1)
    await set('forward', false); await set('sprint', false); const p = (await run(() => window.__game.player.actor.position.toArray())).map((v) => +v.toFixed(2)); n++; by[q.why] = (by[q.why] || 0) + 1
    if (p[0] < b[0] - 0.05 || p[0] > b[1] + 0.05 || p[2] < b[2] - 0.05 || p[2] > b[3] + 0.05 || p[1] < -0.3) { bad++; if (bad < 14) console.log('OUT', q.why, 'from', q.p.map((v) => v.toFixed(1)).join(), 'yaw', q.yaw.toFixed(2), 'ended', p.join()) }
  }
  console.log(`${bad || n < mine.length ? 'FAIL' : 'PASS'} nobody gets out: ${n} of ${mine.length} jumps tried, ${bad} got out ${JSON.stringify(by)}`)
}
