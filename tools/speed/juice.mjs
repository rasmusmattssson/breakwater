// What one picture costs with other smoothing and resolution, at five heavy places. Times mean something only when nothing else runs.
//   node tools/shot.mjs --port 5228 --size 1512x900 --dpr 2 --query "auto=1&manual=1&bots=15&god=1&seed=7" --script tools/speed/juice.mjs
export default async ({ run }) => {
  const r = await run(async () => {
    const g = window.__game, R = g.renderer, gl = R.getContext(), px = new Uint8Array(4), out = [], c = g.camera, W = innerWidth, H = innerHeight, rts = [], set = R.setRenderTarget; g.step(3)
    R.setRenderTarget = function (t, ...a) { if (t && t.samples > 1 && !rts.includes(t)) rts.push(t); return set.call(this, t, ...a) }; g.post.render(1 / 60); R.setRenderTarget = set
    g.ai.update = () => {}; const sync = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
    const size = (pr) => g.post.setSize(W, H, pr), ms = (i, n) => { if (rts[i].samples !== n) { rts[i].samples = n; rts[i].dispose() } }, soldiers = []; g.scene.traverse((o) => { if (o.name === 'soldiers') soldiers.push(o) }); const info = {}
    const set_ = (main, comp, pr) => () => { ms(0, main); ms(1, comp); size(pr) }
    const tests = { now: set_(4, 4, 1.6), 'gun layer x1': set_(4, 1, 1.6), 'main x2, gun layer x1': set_(2, 1, 1.6), 'both x1': set_(1, 1, 1.6), 'main x2, gun x1, size 1.35': set_(2, 1, 1.35), 'main x2, gun x1, size 1.0': set_(2, 1, 1), 'medium today': set_(4, 4, 1.25), 'low today': set_(4, 4, 1) }
    const places = [['quay', 4.2, 3.8, 31, 0], ['yard', -43, 1.6, 8.6, 270], ['deck', -33.4, 3.8, 29.4, 315], ['woods', -10, 2.2, -44, 200], ['warehouse', 0, 1.6, 6, 40]], sum = {}
    const go = ([, x, y, z, yaw]) => { const a = yaw * Math.PI / 180, f = [-Math.sin(a), -Math.cos(a)]; let i = 0; for (const b of g.actors.list) if (b.isBot) { const d = 6 + i * 1.6, s = ((i % 5) - 2) * d * 0.16; b.alive = true; b.position.set(x + f[0] * d - f[1] * s, y - 1.62, z + f[1] * d + f[0] * s); i++ } for (let q = 0; q < 20; q++) g.soldiers.update(1 / 60)
      return () => { c.position.set(x, y, z); c.rotation.set(0, a, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld(); g.world.update(1 / 60); g.viewScene.visible = true; R.info.reset(); g.post.render(1 / 60) } }
    const time = (one, k = 5) => { one(); one(); sync(); let best = 1e9; for (let r = 0; r < k; r++) { const t = performance.now(); for (let q = 0; q < 6; q++) one(); sync(); best = Math.min(best, (performance.now() - t) / 6) } return best }
    { const one = go(places[0]); for (let q = 0; q < 160; q++) one(); sync() } // warm the graphics card up
    for (const p of places) { const one = go(p), row = { place: p[0] }; for (const [k, f] of Object.entries(tests)) { f(); row[k] = +time(one).toFixed(1); (sum[k] ||= []).push(row[k]); await new Promise((r) => setTimeout(r, 0)) } tests.now(); row.again = +time(one).toFixed(1); one(); const t0 = R.info.render.triangles; soldiers.forEach((o) => { o.visible = false }); one(); row.soldierTris = t0 - R.info.render.triangles; soldiers.forEach((o) => { o.visible = true }); out.push(row) }
    // pictures in the graphics memory
    const seen = new Set(); let bytes = 0; const list = []; const add = (t) => { if (!t?.isTexture || seen.has(t.source)) return; seen.add(t.source); const im = t.image, d = Array.isArray(im) ? im[0] : im; if (!d?.width) return; const per = t.type === g.THREE.HalfFloatType ? 8 : t.type === g.THREE.FloatType ? 16 : t.format === g.THREE.RedFormat ? 1 : 4, b = d.width * d.height * (d.depth || (Array.isArray(im) ? im.length : 1)) * per * (t.generateMipmaps ? 1.33 : 1); bytes += b; list.push([Math.round(b / 1e6), d.width + 'x' + d.height + (d.depth ? 'x' + d.depth : '')]) }
    for (const s of [g.scene, g.viewScene]) s.traverse((o) => { for (const m of [o.material].flat()) if (m) { for (const k in m) add(m[k]); const u = m.userData?.u || m.uniforms; for (const k in u || {}) add(u[k]?.value) } })
    list.sort((a, b) => b[0] - a[0]); return { out, mean: Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, +(v.reduce((a, b) => a + b) / v.length).toFixed(1)])), rts: rts.map((t) => t.width + 'x' + t.height), MB: Math.round(bytes / 1e6), n: list.length, top: list.slice(0, 8) } })
  for (const o of r.out) console.log(JSON.stringify(o)); delete r.out; console.log(JSON.stringify(r))
}
