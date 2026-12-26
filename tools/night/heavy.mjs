// What the picture costs with the Nutcracker King, eleven others and your three friends in front of you, in the heaviest views of the map (the same as tools/kinds/heavy.mjs), and that nothing new
// has to be made ready when he comes.   node tools/shot.mjs --port 5232 --query "night=1&mode=night&auto=1&manual=1&seed=7&god=1&intro=0" --script tools/night/heavy.mjs
export default async ({ run, shot }) => {
  const views = [[-33.4, 3.8, 29.4, 315], [4.2, 3.8, 31, 0], [-39, 1.6, 7, 270], [25.8, 3.8, 23.8, 45], [32.2, 1.6, -32.2, 135], [-43, 1.6, 8.6, 270], [0, 1.62, 6, 0]]
  const r = await run((views) => {
    const g = window.__game, T = g.THREE, c = g.camera, info = g.renderer.info, n = g.match.night, out = []; g.step(1); n.skip(10); g.step(4); const was = info.programs.length, tex = info.memory.textures
    for (let i = 0; i < 30 && !n.king; i++) g.step(1); const king = n.king; if (!king) return { out, king: null }; g.step(0.5); g.ai.update = () => {}; const fresh = info.programs.length - was, order = [king, ...n.them.filter((a) => a !== king), ...n.us.filter((a) => a.isBot)]
    for (const [x, y, z, deg] of views) {
      const yaw = deg * Math.PI / 180, f = [-Math.sin(yaw), -Math.cos(yaw)]; let k = 0
      for (const a of order) { const d = 5 + k * 1.5, s = ((k % 5) - 2) * d * 0.16, p = new T.Vector3(x + f[0] * d - f[1] * s, y - 1.64, z + f[1] * d + f[0] * s); if (a === king) { a.position.copy(p); a.yaw = yaw + Math.PI } else g.actors.spawn(a, { position: p, yaw: yaw + Math.PI }); a.velocity.set(0, 0, 0); k++ }
      const look = () => { c.position.set(x, y, z); c.rotation.set(0, yaw, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld() }; look(); g.viewScene.visible = true; for (let i = 0; i < 60; i++) g.soldiers.update(1 / 60)
      const m = [0, 0]; for (let i = 0; i < 2; i++) { g.world.update(1 / 60); g.soldiers.update(1 / 60); look(); info.reset(); g.post.render(1 / 60); m[0] = Math.max(m[0], info.render.triangles); m[1] = Math.max(m[1], info.render.calls) } out.push({ at: [x, y, z, deg].join(), tris: m[0], calls: m[1] })
    }
    return { out, fresh, tex: info.memory.textures - tex, king: king.kind, crown: g.soldiers.nuts.all.some((b) => b.king && b.actor === king), alive: g.actors.list.filter((a) => a.alive).length }
  }, views)
  for (const o of r.out) console.log(`${o.at.padEnd(22)} ${(o.tris / 1e6).toFixed(3)}M ${o.calls}`)
  const T = Math.max(...r.out.map((o) => o.tris)), C = Math.max(...r.out.map((o) => o.calls)); console.log(T < 2.3e6 && C <= 320 && r.crown && r.alive === 16 ? 'PASS' : 'FAIL', `under 2.3 million triangles and 320 calls with the King, eleven others and three friends in front: ${(T / 1e6).toFixed(2)}M ${C}, ${r.alive} alive`)
  console.log(r.fresh === 0 ? 'PASS' : 'FAIL', `no new shader when he comes (${r.fresh}), pictures ${r.tex}`)
}
