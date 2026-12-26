// Bind-pose turntable straight from outfit.js, no game logic. Quick way to judge the modelling.
//   node tools/shot.mjs --port 5184 --query "only=none&auto=1&manual=1&bots=0" --script tools/soldiers/static.mjs
export default async ({ run, shot, page }) => {
  await run(async () => {
    const g = window.__game, T = g.THREE
    document.getElementById('ui').style.display = 'none'
    for (const k of ['ai', 'player', 'match', 'weapons']) g[k].update = () => {}
    g.player.actor.alive = false; g.player.actor.health = 100
    const { buildSoldier } = await import('/src/soldiers/outfit.js'), { createDetailTexture, createCamoTexture } = await import('/src/soldiers/textures.js')
    const { createSoldierMaterial } = await import('/src/soldiers/material.js')
    const t0 = performance.now(), detail = createDetailTexture(), camo = { blue: createCamoTexture('blue'), red: createCamoTexture('red') }, t1 = performance.now()
    const W = (window.__w = { list: [], detail })
    for (const team of ['blue', 'red']) for (let i = 0; i < 4; i++) {
      const geo = buildSoldier(team, i), m = new T.Mesh(geo, createSoldierMaterial({ detail, camo: camo[team], team, seed: i }))
      m.castShadow = m.receiveShadow = true; m.userData = { team, i }; g.scene.add(m); W.list.push(m)
      console.log(team, i, 'triangles', geo.index.count / 3, 'vertices', geo.attributes.position.count)
    }
    console.log('textures ms', (t1 - t0) | 0, 'geometry ms', (performance.now() - t1) | 0)
    g.scene.fog = null
    W.view = (items, spacing, cam, look, fov = 30) => { // items: [index, yaw]
      W.list.forEach((m) => { m.visible = false })
      items.forEach(([k, yaw], n) => { const m = W.list[k].visible ? W.list[k].clone() : W.list[k]; if (m !== W.list[k]) { g.scene.add(m); (W.extra ||= []).push(m) } m.visible = true; m.position.set((n - (items.length - 1) / 2) * spacing, 0, 12); m.rotation.y = yaw })
      g.camera.fov = fov; g.camera.updateProjectionMatrix(); g.camera.position.set(...cam); g.camera.lookAt(...look); g.camera.updateMatrixWorld()
    }
    W.clear = () => { for (const m of W.extra || []) g.scene.remove(m); W.extra = [] }
    // camera looks along -Z from +Z side: turn the soldiers so they face it. The sun comes from -X +Z.
  })
  const P = Math.PI
  const view = async (name, ...a) => { await run((x) => window.__w.view(...x), a); await shot('shots/soldiers/' + name + '.png'); await run(() => window.__w.clear()) }
  const sets = {
    'static-blue': [[[0, P], [0, P * 0.6], [0, 0], [0, -P / 2], [1, P * 0.85]], 1.05, [0, 1.15, 20.2], [0, 0.92, 12], 28],
    'static-red': [[[4, P], [4, P * 0.6], [4, 0], [4, -P / 2], [5, P * 0.85]], 1.05, [0, 1.15, 20.2], [0, 0.92, 12], 28],
    'static-all': [[[0, P * 0.9], [1, P * 0.9], [2, P * 0.9], [3, P * 0.9], [4, P * 1.1], [5, P * 1.1], [6, P * 1.1], [7, P * 1.1]], 0.95, [0, 1.3, 24], [0, 0.92, 12], 24],
    'static-back': [[[0, 0.2], [1, 0.2], [2, 0.2], [3, 0.2], [4, 0.2], [5, 0.2], [6, 0.2], [7, 0.2]], 0.95, [0, 1.3, 22], [0, 0.95, 12], 24],
    'static-heads-blue': [[[0, P * 0.88], [1, P * 0.88], [2, P * 0.88], [3, P * 0.88]], 0.5, [0, 1.62, 16], [0, 1.58, 12], 14],
    'static-heads-red': [[[4, P * 0.88], [5, P * 0.88], [6, P * 0.88], [7, P * 0.88]], 0.5, [0, 1.62, 16], [0, 1.58, 12], 14],
    'static-torso': [[[0, P * 0.95], [4, P * 0.95]], 0.95, [0, 1.3, 15.4], [0, 1.2, 12], 24],
    'static-legs': [[[0, P * 0.9], [4, P * 0.6], [0, 0.4]], 0.7, [0, 0.7, 15.4], [0, 0.48, 12], 24],
    'static-hands': [[[0, P * 0.95]], 0.9, [0, 1.25, 14.2], [0, 1.02, 12], 26],
  }
  const want = (process.env.V || Object.keys(sets).join()).split(',')
  for (const n of want) await view(n, ...sets[n])
}
