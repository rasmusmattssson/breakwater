// The real match with every module: photographs soldiers where they happen to be.
export default async ({ run, step, shot }) => {
  await run(() => { document.getElementById('ui').style.display = 'none' })
  const N = Number(process.env.N || 6)
  for (let k = 0; k < N; k++) {
    await step(k ? 3 : 14)
    const ok = await run((k) => {
      const g = window.__game, T = g.THREE, list = g.actors.list.filter((a) => a.isBot && a.alive); g.player.actor.health = 100; g.player.actor.lastHurtAt = -99; g.post && 'hurt' in g.post && (g.post.hurt = 0)
      for (let i = 0; i < list.length; i++) { const a = list[(k * 3 + i) % list.length], e = new T.Vector3(a.position.x, a.position.y + 1.3, a.position.z)
        for (const d of [[4.2, 0.4], [4.2, -0.5], [4.2, 1.2], [3.4, 2.4], [3, 3.1]]) { const y = a.yaw + d[1], c = new T.Vector3(e.x - Math.sin(y) * d[0], e.y + 0.25, e.z - Math.cos(y) * d[0]), dir = c.clone().sub(e), L = dir.length(); const h = g.physics.raycast(e, dir.normalize(), L); if (!h) { window.__view = [c.toArray(), e.toArray()]; return a.team + ' ' + a.name + ' ' + a.position.toArray().map((x) => x.toFixed(1)) } } }
      return null
    }, k)
    if (!ok) { console.log('no clear view'); continue }
    await run(() => { const g = window.__game, c = g.camera, u = g.weapons.update; const set = () => { c.position.set(...window.__view[0]); c.lookAt(window.__view[1][0], window.__view[1][1] - 0.25, window.__view[1][2]); c.fov = 50; c.updateProjectionMatrix(); c.updateMatrixWorld() }; g.weapons.update = (dt) => { set() }; set(); for (const o of g.viewScene.children) if (!o.isLight) o.visible = false; g.step(1 / 60, 1 / 60); g.weapons.update = u })
    await shot(`shots/soldiers/${process.env.NAME || 'ingame'}-${k}.png`); console.log(ok)
  }
}
