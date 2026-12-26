// How far is the visible surface from the collider, looking straight at it? Head-on rays along x and z. Positive: the collider lies behind what you see.
export default async ({ run }) => {
  const r = await run(() => {
    const g = window.__game, T = g.THREE, ph = g.physics, V = T.Vector3, rc = new T.Raycaster(), meshes = [], skip = /halo|gull|beam|glass|water|sky|shadow|reflection/i
    g.world.root.updateMatrixWorld(true); g.world.root.traverse((o) => { if (o.isMesh && o.visible && !skip.test(o.name) && o.layers.isEnabled(0)) meshes.push(o) })
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, nodes = g.nav.nodes, o = new V(), d = new V(), m = new Map(), hist = {}; const t0 = performance.now(); let n = 0
    while (performance.now() - t0 < 25000) {
      const q = nodes[Math.floor(rnd() * nodes.length)].p, k = Math.floor(rnd() * 4); o.set(q.x + rnd() * 0.5, q.y + 0.3 + rnd() * 1.5, q.z + rnd() * 0.5); d.set([1, -1, 0, 0][k], 0, [0, 0, 1, -1][k])
      const h = ph.raycast(o, d, 14, 'blocksBullets'); if (!h) continue; rc.set(o, d); rc.far = h.distance + 1.2; const v = rc.intersectObjects(meshes, false)[0]; if (!v) continue; n++
      const e = h.distance - v.distance, b = e > 0.6 ? '>.6' : e < -0.3 ? '<-.3' : (Math.round(e * 20) / 20).toFixed(2); hist[b] = (hist[b] || 0) + 1
      if (e > 0.09 || e < -0.09) { const c = h.collider, id = `${c.surface} c(${c.center.toArray().map((x) => x.toFixed(1))}) s(${c.half.toArray().map((x) => (x * 2).toFixed(1))}) dir ${d.x},${d.z}`, w = m.get(id) || { n: 0, e: [], at: '' }; w.n++; w.e.push(e); w.at = `${v.point.toArray().map((x) => x.toFixed(2))} ${v.object.name}`; m.set(id, w) }
    }
    return [`${n} rays`, JSON.stringify(Object.fromEntries(Object.entries(hist).sort((a, b) => parseFloat(a[0]) - parseFloat(b[0])))), ...[...m].sort((a, b) => b[1].n - a[1].n).slice(0, 34).map(([k, w]) => `${w.n}x ${k}  offset ${Math.min(...w.e).toFixed(2)}..${Math.max(...w.e).toFixed(2)}  at ${w.at}`)]
  })
  console.log(r.join('\n'))
}
