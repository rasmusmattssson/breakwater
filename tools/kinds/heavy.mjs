// The heaviest views on the map (found by tools/world/flight.mjs) with all 15 in front of the camera, two of them nutcrackers and two scouts, against 15 ordinary soldiers.
//   node tools/shot.mjs --port 5227 --query "auto=1&manual=1&seed=7&god=1&bots=15&kinds=scout" --script tools/kinds/heavy.mjs
export default async ({ run }) => {
  const views = [[-33.4, 3.8, 29.4, 315], [4.2, 3.8, 31, 0], [-39, 1.6, 7, 270], [25.8, 3.8, 23.8, 45], [32.2, 1.6, -32.2, 135], [-43, 1.6, 8.6, 270]]
  const r = await run(async (views) => {
    const g = window.__game, T = g.THREE, c = g.camera, i = g.renderer.info, bots = g.actors.list.filter((a) => a.isBot), out = []; g.step(6); g.ai.update = () => {}; if (!g.match.kinds) { const { createKinds } = await import('/src/match/kinds.js'); g.match.kinds = createKinds(g, g.match) }
    const teams = (t) => bots.filter((a) => a.team === t), nut = new Set([teams('blue')[0], teams('red')[0]]), scout = new Set([teams('blue')[1], teams('red')[1]]), order = [...nut, ...scout, ...bots.filter((a) => !nut.has(a) && !scout.has(a))]
    for (const kinds of [false, true]) for (const [x, y, z, deg] of views) {
      const yaw = deg * Math.PI / 180, f = [-Math.sin(yaw), -Math.cos(yaw)]; let n = 0
      for (const a of order) { const d = 5 + n * 1.5, s = ((n % 5) - 2) * d * 0.16; if (kinds && nut.has(a)) g.match.kinds.next.add(a); a.weaponId = kinds && scout.has(a) ? 'sniper' : 'ar'; g.actors.spawn(a, { position: new T.Vector3(x + f[0] * d - f[1] * s, y - 1.64, z + f[1] * d + f[0] * s), yaw: yaw + Math.PI }); a.velocity.set(0, 0, 0); n++ }
      const look = () => { c.position.set(x, y, z); c.rotation.set(0, yaw, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld() }; look(); g.viewScene.visible = true; for (let k = 0; k < 60; k++) g.soldiers.update(1 / 60)
      const m = [0, 0]; for (let k = 0; k < 2; k++) { g.world.update(1 / 60); g.soldiers.update(1 / 60); look(); i.reset(); g.post.render(1 / 60); m[0] = Math.max(m[0], i.render.triangles); m[1] = Math.max(m[1], i.render.calls) } out.push({ kinds, at: [x, y, z, deg].join(), tris: m[0], calls: m[1], is: bots.filter((a) => a.kind === 'nutcracker').length })
    } return out
  }, views)
  const old = r.filter((o) => !o.kinds), now = r.filter((o) => o.kinds); now.forEach((o, k) => console.log(`${o.at.padEnd(22)} ${(old[k].tris / 1e6).toFixed(2)}M ${old[k].calls}  ->  ${(o.tris / 1e6).toFixed(2)}M ${o.calls}   (${o.is} nutcrackers)`))
  const T = Math.max(...now.map((o) => o.tris)), C = Math.max(...now.map((o) => o.calls)); console.log(`${T < 2.3e6 && C < 320 && now.every((o) => o.is === 2) ? 'PASS' : 'FAIL'} under 2.3 million triangles and 320 calls with everybody in front: ${(T / 1e6).toFixed(2)}M ${C}`)
}
