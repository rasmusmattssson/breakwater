// Do the barrels point at the target when they fire? Works with the plain ship too: then the real gun mechanism (src/world/ship-guns.js) is put in its place.
//   node tools/shot.mjs --port 5235 --size 640x360 --query "auto=1&manual=1&mode=hold&seed=4" --script tools/hold/turrets.mjs
export default async ({ step, run }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  await step(2)
  const own = await run(async () => { const g = window.__game, V = g.THREE.Vector3, G = g.world.shipGuns; if (G.aim) return true
    const { createGuns } = await import('/src/world/ship-guns.js'), n = createGuns({ centres: [new V(-24.5, 2.2, 26.5), new V(24.5, 2.2, 26.5)], consoleAt: G.console }), was = g.ui.update.bind(g.ui); g.world.shipGuns = n; g.ui.update = (dt) => { n.update(dt, g.camera); was(dt) }; return false })
  console.log(own ? 'the ship brings its own turrets' : 'plain ship: real mechanism put in')
  for (const [x, z] of [[-10, -10], [20, 6], [0, -34], [-20, -22]]) {
    const r = await run(({ x, z }) => { const g = window.__game, V = g.THREE.Vector3; g.ai.update = () => {}; window.F = []; window.T = new V(x, 0, z); if (!window.on1) { window.on1 = true; g.events.on('shipguns:fired', (e) => { const G = g.world.shipGuns, d = G.directions[e.muzzle], to = new V().copy(e.position).sub(e.from), mid = window.T.clone().sub(e.from); F.push({ off: Math.abs(Math.atan2(d.x * to.z - d.z * to.x, d.x * to.x + d.z * to.z)) * 57.3, miss: Math.abs(d.x * mid.z - d.z * mid.x) / Math.hypot(d.x, d.z), end: Math.abs(G.turrets[e.muzzle].turn - G.turrets[e.muzzle].goal) * 57.3, at: e.from.distanceTo(G.muzzles[e.muzzle]) }) }) }
      const p = g.match.hold.places[0], u = g.match.guns, c = u.console, s = g.player.actor; p.owner = 'blue'; p.level = 1; s.protectedUntil = 1e9; g.time.now += u.wait + 0.1; s.position.set(c.x, c.y, c.z + 0.5); g.step(1 / 60); return u.order(s, x, z) }, { x, z })
    await step(6); const F = await run(() => F)
    ok(`target ${x}, ${z}: ordered, three shells, the turrets had stopped turning`, r && F.length === 3 && F.every((f) => f.end < 2), F.map((f) => `off by ${f.off.toFixed(1)} degrees, ${f.end.toFixed(1)} left to turn`).join(' | ')); ok('  the barrel points at where the shell goes', F.length && F.every((f) => f.off < 45 && f.miss < 4), F.map((f) => `${f.miss.toFixed(1)} m beside the middle of the salvo`).join(', ')) // the three shells are spread on purpose, and a turret stops at 155 degrees
  }
  ok('afterwards they go back to rest', await run(() => window.__game.world.shipGuns.turrets.every((t) => t.goal === 0 && Math.abs(t.turn) < 0.05)))
  // from rest to targets all over the map: is everything still when the first shot leaves?
  const all = await run(() => { const g = window.__game, V = g.THREE.Vector3, G = g.world.shipGuns, u = g.match.guns, out = []; for (let x = -42; x <= 42; x += 6) for (let z = -50; z <= 14; z += 6) if (u.allowed(x, z)) { G.aim(null); for (let i = 0; i < 180; i++) G.update(1 / 60, g.camera); G.aim(new V(x, 0, z)); let t = 0; while (t < 4) { G.update(1 / 60, g.camera); t += 1 / 60; if (G.turrets.every((q) => Math.abs(q.turn - q.goal) < 0.0175)) break } out.push([t, x, z]) } G.aim(null); return out.sort((a, b) => b[0] - a[0]) })
  const T = await run(async () => (await import('/src/match/shipguns.js')).GUNS.turn); ok(`${all.length} targets: both turrets have arrived when the first shot leaves`, all[0][0] <= T, `slowest ${all[0][0].toFixed(2)} s (${all[0].slice(1)}), the shot comes after ${T} s`)
  ok('a place where the enemy arrives is refused', await run(() => { const g = window.__game, u = g.match.guns, s = g.player.actor, c = u.console, e = g.world.spawns.red[2].position; g.match.hold.places[0].owner = 'blue'; g.time.now += u.wait + 0.1; s.position.set(c.x, c.y, c.z + 0.5); g.step(1 / 60); return !u.order(s, e.x, e.z) && !u.order(s, -34, -20) && !!u.order(s, 0, -10) }))
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
