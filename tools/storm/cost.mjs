// What the blizzard and a present in the air cost: the same five views with and without, in turns, in the same page. Medians in milliseconds.
//   node tools/shot.mjs --port 5226 --size 1512x900 --dpr 2 --query "auto=1&manual=1&bots=15&god=1&seed=7&drops=0&storm=0" --script tools/storm/cost.mjs     Times mean something only when little else runs.
// AT=woods,yard only some places.  N=9 rounds (about a minute).  SET=storm (default): clear, half, full   SET=parts: the storm with one thing at a time switched off   SET=present: without, with
export default async ({ run }) => {
  const r = await run(async ([which, which_n, only]) => {
    const g = window.__game, R = g.renderer, gl = R.getContext(), px = new Uint8Array(4), c = g.camera, W = innerWidth, H = innerHeight, post = g.post; g.step(3); g.ai.update = () => {}; post.setSize(W, H, 1.6)
    const sync = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }, find = (n) => { let o = null; g.scene.traverse((q) => { if (q.name === n) o = q }); return o }, flakes = find('snowfall'), halos = find('halos')
    const storm = (s) => () => { g.weather.storm = s; flakes.visible = halos.visible = true }
    const SETS = {
      storm: { clear: storm(0), half: storm(0.5), full: storm(1) },
      parts: { full: storm(1), 'no flakes': () => { storm(1)(); flakes.visible = false }, 'no halos': () => { storm(1)(); halos.visible = false }, clear: storm(0), 'clear, no flakes': () => { storm(0)(); flakes.visible = false } },
      present: { without: () => { if (g.match.drops.live) g.match.drops.stop() }, with: () => { if (!g.match.drops.live) { const d = g.match.drops.begin({ at: 0, weaponId: 'firework' }); d.state = 'air'; d.caught = true } } },
    }
    const tests = SETS[which], names = Object.keys(tests), places = [['quay', 4.2, 3.8, 31, 0], ['yard', -43, 1.6, 8.6, 270], ['deck', -33.4, 3.8, 29.4, 315], ['woods', -10, 2.2, -44, 200], ['warehouse', 0, 1.6, 6, 40]].filter((p) => !only || only.split(',').includes(p[0])), out = [], count = []
    const go = ([, x, y, z, yaw]) => { const a = yaw * Math.PI / 180, f = [-Math.sin(a), -Math.cos(a)]; let i = 0; for (const b of g.actors.list) if (b.isBot) { const d = 6 + i * 1.6, s = ((i % 5) - 2) * d * 0.16; b.alive = true; b.position.set(x + f[0] * d - f[1] * s, y - 1.6, z + f[1] * d + f[0] * s); b.velocity.set(0, 0, 0); i++ }
      g.soldiers.update(1 / 60)
      return () => { c.position.set(x, y, z); c.rotation.set(0, a, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld(); const d = g.match.drops.live; if (d) { d.height = 9; d.position.set(x + f[0] * 16, y + 8, z + f[1] * 16) } g.time.now += 1 / 60; g.fx.update(1 / 60); g.world.update(1 / 60); R.info.reset(); post.render(1 / 60) } }
    const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]
    { const one = go(places[0]); for (const n of names) { tests[n](); for (let q = 0; q < 40; q++) one() } sync() }
    for (const p of places) {
      const one = go(p), t = Object.fromEntries(names.map((n) => [n, []])), k = {}
      for (let q = 0; q < Number(which_n); q++) { for (const n of names) { tests[n](); one(); one(); sync(); const s = performance.now(); for (let i = 0; i < 4; i++) one(); sync(); t[n].push((performance.now() - s) / 4); k[n] = [R.info.render.triangles, R.info.render.calls] } await new Promise((ok) => setTimeout(ok, 0)) }
      out.push([p[0], names.map((n) => mid(t[n]))]); count.push(names.map((n) => k[n]))
    }
    return { names, out, count }
  }, [process.env.SET || 'storm', process.env.N || 9, process.env.AT || ''])
  const w = Math.max(...r.names.map((n) => n.length)) + 2, mean = r.names.map((_, i) => r.out.reduce((s, [, v]) => s + v[i], 0) / r.out.length)
  console.log(' '.repeat(w) + r.out.map(([p]) => p.padStart(10)).join('') + '      mean     against the first')
  r.names.forEach((n, i) => console.log(n.padEnd(w) + r.out.map(([, v]) => v[i].toFixed(2).padStart(10)).join('') + mean[i].toFixed(2).padStart(10) + (mean[i] - mean[0]).toFixed(2).padStart(10) + '   ' + r.count.map((c) => (c[i][0] / 1e6).toFixed(2) + ' M/' + c[i][1]).join('  ')))
}
