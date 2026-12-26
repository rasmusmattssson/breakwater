// What each part of a picture costs: one thing switched off at a time. The first place also warms the graphics card up: do not trust its row. "plain materials" and "msaa 0" cause harmless warnings.
//   run it like juice.mjs. bloom: only the blur steps are switched off. The rows do not add up: what is drawn in one go (post.js) shares its cost.
export default async ({ run }) => {
  console.log('[cpu]', JSON.stringify(await run(() => { // the game's own code per picture, in a real match
    const g = window.__game, T = {}, n = 600; g.match.scoreLimit = 1e9; g.step(3)
    for (const k of ['match', 'player', 'weapons', 'ai', 'soldiers', 'combat', 'world', 'fx', 'audio', 'ui']) { const o = g[k]; if (!o?.update) continue; const f = o.update; T[k] = 0; o.update = function (...a) { const t = performance.now(); const r = f.apply(this, a); T[k] += performance.now() - t; return r } }
    const pr = g.post.render; T.draw = 0; let d = 0; g.post.render = function (...a) { const t = performance.now(); pr.apply(this, a); T.draw += performance.now() - t; d++ }
    for (let i = 0; i < n; i++) g.step(1 / 60, 1 / 60); g.post.render = pr; const out = {}; for (const k in T) out[k] = +(T[k] / (k === 'draw' ? d : n)).toFixed(3); return out })))
  const rows = await run(async () => {
    const g = window.__game, R = g.renderer, gl = R.getContext(), px = new Uint8Array(4), out = [], c = g.camera, W = innerWidth, H = innerHeight, rts = new Set(), set = R.setRenderTarget
    R.setRenderTarget = function (t, ...a) { if (t && t.samples > 1) rts.add(t); return set.call(this, t, ...a) }; g.post.render(1 / 60); R.setRenderTarget = set
    g.ai.update = () => {}; const sync = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
    const soldiers = []; g.scene.traverse((o) => { if (o.name === 'soldiers') soldiers.push(o) }); const trees = []; g.scene.traverse((o) => { if (['trees', 'woods', 'young'].includes(o.name) && o.isGroup) trees.push(o) })
    const basic = new g.THREE.MeshBasicMaterial({ color: 0x888888 }), mips = g.post.bloom.nMips, vis = (l, v) => l.forEach((o) => { o.visible = v })
    const size = (pr) => g.post.setSize(W, H, pr), ms = (n) => rts.forEach((t) => { t.samples = n; t.dispose() })
    const tests = {
      shadows: [() => { R.shadowMap.autoUpdate = false }, () => { R.shadowMap.autoUpdate = true }], mirrors: ['mirror'], ao: [() => { g.post.aoEnabled = false }, () => { g.post.aoEnabled = true }],
      bloom: [() => { g.post.bloom.nMips = 0 }, () => { g.post.bloom.nMips = mips }], hands: [() => { g.__nohands = 1 }, () => { g.__nohands = 0 }], soldiers: [() => vis(soldiers, false), () => vis(soldiers, true)], trees: [() => vis(trees, false), () => vis(trees, true)],
      'msaa 2': [() => ms(2), () => ms(4)], 'msaa 0': [() => ms(0), () => ms(4)], 'size 1.25': [() => size(1.25), () => size(1.6)], 'size 1.0': [() => size(1), () => size(1.6)], 'plain materials': [() => { g.scene.overrideMaterial = basic }, () => { g.scene.overrideMaterial = null }],
    }
    for (const [name, x, y, z, yaw] of [['deck', -33.4, 3.8, 29.4, 315], ['yard', -43, 1.6, 8.6, 270], ['quay', 4.2, 3.8, 31, 0], ['woods', -10, 2.2, -44, 200], ['warehouse', 0, 1.6, 6, 40]]) {
      const a = yaw * Math.PI / 180, f = [-Math.sin(a), -Math.cos(a)]; let i = 0; for (const b of g.actors.list) if (b.isBot) { const d = 6 + i * 1.6, s = ((i % 5) - 2) * d * 0.16; b.alive = true; b.position.set(x + f[0] * d - f[1] * s, y - 1.62, z + f[1] * d + f[0] * s); i++ }
      for (let q = 0; q < 20; q++) g.soldiers.update(1 / 60)
      const put = () => { c.position.set(x, y, z); c.rotation.set(0, a, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld() }
      const one = (m) => { put(); if (m) g.world.update(1 / 60); g.viewScene.visible = !g.__nohands; R.info.reset(); g.post.render(1 / 60) }
      const time = (m = true, k = 5) => { one(m); one(m); sync(); let best = 1e9; for (let r = 0; r < k; r++) { const t = performance.now(); for (let q = 0; q < 6; q++) one(m); sync(); best = Math.min(best, (performance.now() - t) / 6) } return best }
      const all = time(), row = { place: name, all: +all.toFixed(1), tri: (R.info.render.triangles / 1e6).toFixed(2), calls: R.info.render.calls }; const lone = []; for (let q = 0; q < 12; q++) { sync(); const t = performance.now(); one(true); lone.push(performance.now() - t); sync() } lone.sort((p, q) => p - q); row.cpuSubmit = +lone[6].toFixed(1)
      for (const [k, [on, off]] of Object.entries(tests)) { if (on === 'mirror') row[k] = +(all - time(false)).toFixed(1); else { on(); row[k] = +(all - time()).toFixed(1); off(); } await new Promise((r) => setTimeout(r, 0)) } row.again = +time().toFixed(1)
      out.push(row) }
    return out })
  for (const r of rows) console.log(JSON.stringify(r))
}
