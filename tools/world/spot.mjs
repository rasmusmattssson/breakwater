// How well does a red soldier stand out? N places per distance, picked from the walkable ground, only where head, chest and knees are really in view.
// One picture with the soldier and one without: only pixels that differ count, so a crate in front can never be measured by mistake.
// "differs" = share of the soldier's box that changes at all; "colour" = mean colour distance (CIELAB) to exactly what is behind. Pictures of the worst ones: shots/world/spot_<metres>_<n>.png
// Query: auto=1&manual=1&god=1   N=20 DIST=5,15,40 WORST=3
const N = +(process.env.N || 20), DIST = (process.env.DIST || '5,15,40').split(',').map(Number), WORST = +(process.env.WORST || 3)
export default async ({ page, run, step }) => {
  await step(1)
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3; g.uiRoot.style.display = 'none'; g.ai.update = () => {}; g.player.actor.god = true; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6
    const bots = g.actors.list.filter((x) => x.isBot), foe = bots.find((x) => x.team === 'red'); let i = 0; for (const x of bots) if (x !== foe) g.actors.spawn(x, { position: new V(-12 + i++ * 1.2, 3.3, -7.2), yaw: 0 })
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, nodes = g.nav.nodes
    window.__pick = (d) => { for (let k = 0; k < 40000; k++) {
      const a = nodes[Math.floor(rnd() * nodes.length)].p, b = nodes[Math.floor(rnd() * nodes.length)].p, L = Math.hypot(b.x - a.x, b.z - a.z); if (Math.abs(L - d) > d * .06 || Math.abs(a.y - b.y) > 1 || a.y > 2) continue
      const E = new V(a.x, a.y + 1.62, a.z), sx = -(b.z - a.z) / L * .22, sz = (b.x - a.x) / L * .22
      if (![[1.6, 0], [1.2, 1], [1.2, -1], [.55, 1], [.55, -1]].every(([y, o]) => g.physics.lineClear(E, new V(b.x + sx * o, b.y + y, b.z + sz * o), 'blocksSight') && g.physics.lineClear(E, new V(b.x + sx * o, b.y + y, b.z + sz * o), 'blocksBullets'))) continue
      const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); g.actors.spawn(g.player.actor, { position: a.clone(), yaw }); g.actors.spawn(foe, { position: b.clone(), yaw: yaw + Math.PI + (rnd() - .5) * 2 }); return [a, b].map((p) => [p.x, p.z].map((v) => +v.toFixed(1))) } return null }
    const lab = (r, g, b) => { [r, g, b] = [r, g, b].map((v) => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92 }); const f = (t) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)] }
    window.__spot = () => {
      const src = g.renderer.domElement, W = src.width, H = src.height, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true })
      const P = (dy) => { const v = foe.position.clone(); v.y += dy; v.project(g.camera); return [(v.x * .5 + .5) * W, (.5 - v.y * .5) * H] }, [px, t] = P(1.7), [, b] = P(.1), h = b - t, w = Math.max(2, h * .13), box = [Math.round(px - w), Math.max(0, Math.round(t)), Math.max(2, Math.round(2 * w)), Math.max(2, Math.min(H, Math.round(b)) - Math.max(0, Math.round(t)))]
      const shot = (on) => { g.soldiers.root.visible = on; g.post.render(0); x.drawImage(src, 0, 0); return x.getImageData(...box).data }
      g.viewScene.visible = false; const A = shot(true), B = shot(false); g.soldiers.root.visible = g.viewScene.visible = true; let n = 0, E = 0
      for (let i = 0; i < A.length; i += 4) { if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) < 20) continue; const p = lab(A[i], A[i + 1], A[i + 2]), q = lab(B[i], B[i + 1], B[i + 2]); n++; E += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }
      return { differs: Math.round(400 * n / A.length), colour: Math.round(E / Math.max(1, n)), high: Math.round(h), box } }
  })
  for (const d of DIST) {
    const all = []; for (let k = 0; k < N; k++) { const at = await run((d) => window.__pick(d), d); if (!at) break; await step(.5); const shot = await page.screenshot({ type: 'png' }), r = await run(() => window.__spot()); all.push({ ...r, at, shot }) /* the picture first: measuring leaves the soldier hidden */ }
    const { writeFileSync } = await import('node:fs'), s = [...all].sort((a, b) => a.colour * a.differs - b.colour * b.differs); s.slice(0, WORST).forEach((o, i) => writeFileSync(`shots/world/spot_${d}_${i}.png`, o.shot))
    const col = all.map((o) => o.colour).sort((a, b) => a - b); console.log(`${d} m: ${all.length} places, colour distance lowest ${col[0]}, middle ${col[col.length >> 1]}, highest ${col.at(-1)}; soldier ${all[0]?.high} pixels high`); for (const o of s.slice(0, WORST)) console.log('   worst', JSON.stringify({ differs: o.differs, colour: o.colour, from: o.at[0], to: o.at[1], box: o.box }))
  }
}
