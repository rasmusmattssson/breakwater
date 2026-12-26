// Snowballs and rockets seen from where the player stands. Pictures: shots/weapons/bu-<gun>-<on>-<n>.png
//   GUN=firework|snowball ON=ground|wall|man DIST=8 T=0.05,0.3,1 N=2 node tools/shot.mjs --port 5223 --size 1280x720 --query "only=weapons,world,fx,soldiers&auto=1&manual=1&bots=0&god=1" --script tools/weapons/bursts.mjs
export default async ({ page, run }) => {
  const E = process.env, id = E.GUN || 'snowball', on = E.ON || 'wall', dist = Number(E.DIST || 8), T = (E.T || '0.03,0.1,0.3,0.8,3').split(',').map(Number)
  console.log(JSON.stringify(await run(({ id, on, dist }) => {
    const g = window.__game, V = g.THREE.Vector3, me = g.player.actor, A = new V(), C = new V(); g.ai.update = () => {}; g.match.timeLeft = 9999
    let best = null // the freest spot on the ground; for a wall one that faces a tall, dark, upright side at `dist`
    for (let z = -30; z <= 34; z += 2) for (let x = -40; x < 24; x += 2) {
      const gr = g.physics.groundAt(x, z, 3, 5); if (!gr || gr.y > 0.5) continue; A.set(x, gr.y + 1.6, z)
      for (let a = 0; a < 8; a++) {
        const yaw = a * Math.PI / 4, dx = -Math.sin(yaw), dz = -Math.cos(yaw); let n = 0
        if (on === 'wall') { const h = [-0.12, 0, 0.12].map((w) => g.physics.raycast(A, C.set(dx + dz * w, 0, dz - dx * w).normalize(), 30)); if (h.some((k) => !k || k.surface !== 'metal' || Math.abs(k.distance - dist) > 1.2 || Math.abs(k.normal.y) > 0.1)) continue; n = 100 - Math.abs(h[1].distance - dist) * 10 - Math.abs(h[0].distance - h[2].distance) * 20 }
        else if (![0, 2].every((e) => { const q = g.physics.groundAt(x + dx * (dist + e), z + dz * (dist + e), 3, 5); return q && q.surface !== 'water' && Math.abs(q.y - gr.y) < 0.3 })) continue
        else for (let d = 3; d <= dist + 8; d += 1.5) for (const w of [-0.3, -0.15, 0, 0.15, 0.3]) for (const y of [0.4, 2, 5]) { C.set(x + dx * d + dz * w * d, gr.y + y, z + dz * d - dx * w * d); if (g.physics.lineClear(A, C, 'blocksSight')) n++ }
        if (!best || n > best.n) best = { x, z, y: gr.y, yaw, n }
      }
    }
    g.actors.spawn(me, { position: new V(best.x, best.y, best.z), yaw: best.yaw }); me.protectedUntil = 0; g.weapons.giveSpecial(id)
    if (on === 'man') { const foe = window.__foe = g.actors.create({ name: 'Foe', team: 'red', isBot: true }); g.actors.spawn(foe, { position: new V(best.x - Math.sin(best.yaw) * dist, best.y, best.z - Math.cos(best.yaw) * dist), yaw: best.yaw + Math.PI * 0.85 }); foe.protectedUntil = 0; foe.maxHealth = foe.health = 9999 }
    for (let i = 0; i < 150; i++) g.step(1 / 60, 1 / 60)
    window.__put = best; return best
  }, { id, on, dist })))
  let k = 0
  for (let j = 0; j < Number(E.N || 1); j++) {
    await run(({ id, on, dist, j }) => {
      const g = window.__game, V = g.THREE.Vector3, P = window.__put, me = g.player.actor, eye = me.eye(new V()), to = new V(P.x - Math.sin(P.yaw) * dist, on === 'ground' ? P.y + 0.02 : P.y + 1.35 + (j % 2) * 0.35, P.z - Math.cos(P.yaw) * dist), dir = new V(); let hit = false
      to.x += Math.cos(P.yaw) * (on === 'man' ? 0 : -0.5 + j * 0.5); to.z -= Math.sin(P.yaw) * (on === 'man' ? 0 : -0.5 + j * 0.5)
      if (on === 'man') { to.copy(window.__foe.position); to.y += 1.25 } g.weapons.arc(id, eye, to, dir); g.events.on('launch:burst', () => { hit = true }); g.weapons.launch({ shooter: me, weaponId: id, origin: eye, dir }); for (let i = 0; i < 400 && !hit; i++) g.step(1 / 120, 1 / 120)
    }, { id, on, dist, j })
    let t = 0; for (const at of T) { await run((s) => window.__game.step(s, 1 / 60), at - t); t = at; await page.screenshot({ path: `shots/weapons/bu-${id}-${on}-${++k}.png` }) }
  }
  console.log('pictures', k)
}
