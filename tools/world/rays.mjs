// Does what you see match what stops bullets? Random rays from standing places against the visible meshes and the colliders.
export default async ({ run }) => {
  const r = await run((N) => {
    const g = window.__game, T = g.THREE, ph = g.physics, V = T.Vector3, rc = new T.Raycaster(), meshes = [], skip = /halo|gull|beam|glass|water|sky|shadow|reflection/i
    g.world.root.updateMatrixWorld(true); g.world.root.traverse((o) => { if (o.isMesh && o.visible && !skip.test(o.name) && o.layers.isEnabled(0)) meshes.push(o) })
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, nodes = g.nav.nodes, soft = new Map(), hard = new Map(), o = new V(), d = new V(); let n = 0, ns = 0, nh = 0; const t0 = performance.now()
    const note = (m, p, k) => { const id = `${k} @${[p.x, p.y, p.z].map((v) => v.toFixed(1)).join()}`, c = `${Math.round(p.x / 2)},${Math.round(p.y)},${Math.round(p.z / 2)}`; const e = m.get(c); if (e) e.n++; else m.set(c, { id, n: 1 }) }
    // only count it when nothing is close by: grazing rays along ribbed walls and rays past an edge are fine
    const L = new V(), iq = new T.Quaternion(), nearSolid = (p) => ph.colliders.some((c) => { if (!c.blocksBullets) return false; L.copy(p).sub(c.center).applyQuaternion(iq.copy(c.quat).invert()); return Math.abs(L.x) < c.half.x + 0.13 && Math.abs(L.y) < c.half.y + 0.13 && Math.abs(L.z) < c.half.z + 0.13 })
    const o2 = new V(), d2 = new V(), nearSeen = (h, hd) => { for (const [x, y, z] of [[0.14, 0, 0], [-0.14, 0, 0], [0, 0.14, 0], [0, -0.14, 0], [0, 0, 0.14], [0, 0, -0.14]]) { d2.set(h.point.x + x, h.point.y + y, h.point.z + z).sub(o); const l = d2.length(); rc.set(o, d2.divideScalar(l)); rc.far = l + 0.4; if (rc.intersectObjects(meshes, false).length) return true } return false }
    while (n < N && performance.now() - t0 < 40000) {
      const q = nodes[Math.floor(rnd() * nodes.length)].p; o.set(q.x, q.y + 0.4 + rnd() * 1.3, q.z); const a = rnd() * 6.283, e = (rnd() - 0.45) * 0.7; d.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); n++
      const h = ph.raycast(o, d, 45, 'blocksBullets'); rc.set(o, d); rc.far = 45; const v = rc.intersectObjects(meshes, false)[0], hd = h ? h.distance : 45, vd = v ? v.distance : 45
      const inside = (p) => Math.abs(p.x) < 34.6 && p.z > -24.6 && p.z < 27 && p.y < 5.5
      if (vd < hd - 0.4 && inside(v.point) && !nearSolid(v.point)) { ns++; note(soft, v.point, v.object.name) } else if (hd < vd - 0.4 && inside(h.point) && !nearSeen(h, hd)) { nh++; note(hard, h.point, h.surface) }
    }
    const top = (m) => [...m.values()].sort((a, b) => b.n - a.n).slice(0, 22).map((e) => `${e.n}x ${e.id}`).join(' | ')
    return [`${n} rays, ${meshes.length} meshes, ${((performance.now() - t0) / 1000).toFixed(0)} s`, `seen but not solid: ${(100 * ns / n).toFixed(1)}%  ${top(soft)}`, `solid but not seen: ${(100 * nh / n).toFixed(1)}%  ${top(hard)}`]
  }, 4000)
  console.log(r.join('\n'))
}
