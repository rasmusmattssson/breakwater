// Is the picture still the same? Draws the same frozen moment the old way and the new way and compares every pixel (0..255). Grain and time stand still.
//   node tools/shot.mjs --port 5228 --size 1512x900 --dpr 2 --query "auto=1&manual=1&bots=15&god=1&seed=7" --script tools/speed/same.mjs
export default async ({ run }) => {
  for (const l of await run(async () => {
    const g = window.__game, R = g.renderer, gl = R.getContext(), c = g.camera, post = g.post, out = []; g.step(3); g.ai.update = () => {}; post.uniforms.grain.value = 0
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, grab = () => { const b = new Uint8Array(W * H * 4); R.setRenderTarget(null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b }
    const old = (await import('/tools/speed/post-before.js')).createPost(g); old.setSize(innerWidth, innerHeight, 1.6); old.uniforms.grain.value = 0; post.uniforms.edges.value = 0; let on = post; const all = (v) => { on = v ? post : old } // without the new smoothing of edges: that one is meant to be seen
    for (const [n, x, y, z, yaw, gun = true] of [['quay', 4.2, 3.8, 31, 0], ['yard', -43, 1.6, 8.6, 270], ['deck', -33.4, 3.8, 29.4, 315], ['woods', -10, 2.2, -44, 200], ['warehouse', 0, 1.6, 6, 40], ['quay without gun', 4.2, 3.8, 31, 0, false]]) {
      const one = () => { c.position.set(x, y, z); c.rotation.set(0, yaw * Math.PI / 180, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld(); g.world.update(0); g.world.update(0); g.viewScene.visible = gun; on.render(0) }
      all(0); one(); one(); one(); const a = grab(); one(); const a2 = grab(); all(1); one(); one(); one(); const b = grab(), cmp = (p, q) => { let most = 0, sum = 0, over = 0; for (let i = 0; i < p.length; i++) { const d = Math.abs(p[i] - q[i]); if (d > most) most = d; sum += d; if (d > 2) over++ } return `most ${most}, mean ${(sum / p.length).toFixed(5)}, points off by more than 2: ${over}` }
      out.push(`${n.padEnd(18)} old against old: ${cmp(a, a2)}   |   old against new: ${cmp(a, b)}`); await new Promise((r) => setTimeout(r, 0))
    }
    return out })) console.log(l)
}
