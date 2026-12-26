// Compares ways of drawing, one place at a time, in turns (A B C A B C ...), so that a warm or busy computer hurts all of them alike.
// Prints the median cost of each and how much it saves against the first one.   Times mean something only when nothing else runs.
//   SET=old|quality|low|smooth|edges|scale  node tools/shot.mjs --port 5228 --size 1512x900 --dpr 2 --query "auto=1&manual=1&bots=15&god=1&seed=7" --script tools/speed/ab.mjs
export default async ({ run }) => {
  const r = await run(async (which) => {
    const g = window.__game, R = g.renderer, gl = R.getContext(), px = new Uint8Array(4), c = g.camera, W = innerWidth, H = innerHeight, post = g.post, T = post.targets; g.step(3); g.ai.update = () => {}
    const sync = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
    const old = (await import('/tools/speed/post-before.js')).createPost(g), now = post; let on = now; old.setSize(W, H, 1.6) // the pipeline as it was, in the same page
    let nomir = false, hide = false, coarse = 1; g.scene.traverse((o) => { if (o.pick) { const p = o.pick; o.pick = function (cam, k, ...r) { return p.call(this, cam, k * coarse, ...r) } } }); const basic = new g.THREE.MeshBasicMaterial({ color: 0x888888 })
    const msaa = (m, k) => () => { for (const [t, n] of [[T.main, m], [T.comp, k]]) if (t.samples !== n) { t.samples = n; t.dispose() } }
    const fixed = (o, pr, light) => () => { on = o; if (o === old) { if (old.pr !== pr) old.setSize(W, H, old.pr = pr); old.aoEnabled = !light } else { if (now.pr !== pr) now.setSize(W, H, now.pr = pr); now.setLight(light); now.aoEnabled = !light } } // the canvas keeps 1.6 here: the last pass costs a little more than in the game
    const SETS = {
      old: { 'before: high': fixed(old, 1.6, false), 'now: high': fixed(now, 1.6, false) },
      quality: { 'before: medium': fixed(old, 1.25, false), 'now: medium': fixed(now, 1.25, false), 'before: low': fixed(old, 1, true), 'now: low': fixed(now, 1, true) },
      low: (() => { // Low, with one thing at a time switched off
        const bright = now.bloom.nMips, sun = g.world.sun, W0 = fixed(now, 1, true), back = () => { W0(); now.bloom.nMips = bright; nomir = false; g.scene.overrideMaterial = null; c.layers.enable(0); hide = false; coarse = 1; sun.shadow.autoUpdate = true }
        return { low: back, 'no glow': () => { back(); now.bloom.nMips = 0 }, 'no reflections': () => { back(); nomir = true }, 'no gun': () => { back(); hide = true }, 'shadows stand still': () => { back(); sun.shadow.autoUpdate = false }, 'half the points': () => { back(); now.setSize(W, H, now.pr = 0.707) }, 'coarser shapes sooner': () => { back(); coarse = 0.55 }, 'plain materials': () => { back(); g.scene.overrideMaterial = basic } } })(),
      smooth: { '4 4': msaa(4, 4), '4 2': msaa(4, 2), '2 4': msaa(2, 4), '2 2': msaa(2, 2), '2 0': msaa(2, 0) },
      edges: { without: () => { now.uniforms.edges.value = 0 }, with: () => { now.uniforms.edges.value = 1 } },
      scale: Object.fromEntries([1, 0.9, 0.81, 0.73, 0.625].map((k) => ['x ' + k, () => now.setScale(k)])),
    }
    const tests = SETS[which], names = Object.keys(tests), places = [['quay', 4.2, 3.8, 31, 0], ['yard', -43, 1.6, 8.6, 270], ['deck', -33.4, 3.8, 29.4, 315], ['woods', -10, 2.2, -44, 200], ['warehouse', 0, 1.6, 6, 40]], out = []
    const go = ([, x, y, z, yaw]) => { const a = yaw * Math.PI / 180, f = [-Math.sin(a), -Math.cos(a)]; let i = 0; for (const b of g.actors.list) if (b.isBot) { const d = 6 + i * 1.6, s = ((i % 5) - 2) * d * 0.16; b.alive = true; b.position.set(x + f[0] * d - f[1] * s, y - 1.62, z + f[1] * d + f[0] * s); i++ } for (let q = 0; q < 20; q++) g.soldiers.update(1 / 60)
      return () => { c.position.set(x, y, z); c.rotation.set(0, a, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (!nomir) g.world.update(1 / 60); g.viewScene.visible = !hide; R.info.reset(); on.render(1 / 60) } }
    const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]
    { const one = go(places[0]); for (let q = 0; q < 160; q++) one(); sync() }
    for (const p of places) {
      const one = go(p), t = Object.fromEntries(names.map((n) => [n, []]))
      for (let r = 0, R = names.length < 3 ? 17 : 11; r < R; r++) { for (const n of names) { tests[n](); one(); one(); sync(); const s = performance.now(); for (let q = 0; q < 4; q++) one(); sync(); t[n].push((performance.now() - s) / 4) } await new Promise((r) => setTimeout(r, 0)) }
      out.push([p[0], names.map((n) => mid(t[n]))])
    }
    return { names, out }
  }, process.env.SET || 'old')
  const w = Math.max(...r.names.map((n) => n.length)) + 2, mean = r.names.map((_, i) => r.out.reduce((s, [, v]) => s + v[i], 0) / r.out.length)
  console.log(' '.repeat(w) + r.out.map(([p]) => p.padStart(10)).join('') + '      mean     saves'); r.names.forEach((n, i) => console.log(n.padEnd(w) + r.out.map(([, v]) => v[i].toFixed(2).padStart(10)).join('') + mean[i].toFixed(2).padStart(10) + (mean[0] - mean[i]).toFixed(2).padStart(10)))
}
