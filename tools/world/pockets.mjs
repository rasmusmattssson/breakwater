// Pockets: places where a body fits, but from where nobody can walk or drop back to a walkable point (climbing does not count). Bots get stuck there. Below 0.11 m2 (MIN=5 cells) it is only a sharp corner.
//   BROKEN=1 breaks every pane first (a broken roof light carries nobody).
//   node tools/shot.mjs --port 5221 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/world/pockets.mjs
export default async ({ run }) => {
  if (process.env.BROKEN) console.log('broken panes:', await run(() => { const g = window.__game; g.combat.breakGlass(new g.THREE.Vector3(0, 4, 0), 99); return g.combat.panes.filter((p) => p.broken).length }))
  const r = await run(() => {
    const g = window.__game, ph = g.physics, V = g.THREE.Vector3, b = g.world.bounds, S = 0.15, R = 0.34, p = new V(), cells = new Map(), key = (i, k) => i * 4096 + k, t0 = performance.now()
    const NX = Math.floor((b.max.x - b.min.x) / S), NZ = Math.floor((b.max.z - b.min.z) / S), at = (i, k) => [b.min.x + (i + 0.5) * S, b.min.z + (k + 0.5) * S]
    for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) { const [x, z] = at(i, k), l = []
      for (const top of [0.6, 1.4, 2.7, 3.8, 5.4, 6.8, 8.2]) { const h = ph.groundAt(x, z, top, top + 0.4); if (!h || h.y < -0.25 || l.some((q) => Math.abs(q.y - h.y) < 0.05)) continue; if (ph.bodyFits(p.set(x, h.y + 0.02, z), 1.8, R)) l.push({ i, k, y: h.y, ok: false }) }
      if (l.length) cells.set(key(i, k), l) }
    const q = []; for (const n of g.nav.nodes) { const i = Math.floor((n.p.x - b.min.x) / S), k = Math.floor((n.p.z - b.min.z) / S); for (const c of cells.get(key(i, k)) || []) if (!c.ok && Math.abs(c.y - n.p.y) < 0.4) { c.ok = true; q.push(c) } }
    // backwards from the walkable points: who can step or drop from its place to a place that is fine already?
    while (q.length) { const c = q.pop(); for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) if (di || dk) for (const o of cells.get(key(c.i + di, c.k + dk)) || []) if (!o.ok && Math.abs(c.y - o.y) < 0.44) { o.ok = true; q.push(o) }
      // a drop: up to 0.75 m out over the edge, with free air above the place where the feet land
      const [X, Z] = at(c.i, c.k); for (let di = -5; di <= 5; di++) for (let dk = -5; dk <= 5; dk++) if (di * di + dk * dk < 26) for (const o of cells.get(key(c.i + di, c.k + dk)) || []) if (!o.ok && o.y - c.y > 0.2 && ph.bodyFits(p.set(X, o.y + 0.02, Z), 1.8, R)) { o.ok = true; q.push(o) } }
    const seen = new Set(), out = []; let n = 0
    for (const l of cells.values()) for (const c of l) { n++; if (c.ok || seen.has(c)) continue; const s = [c], m = [0, 0, 0]; seen.add(c); let a = 0
      while (s.length) { const e = s.pop(), [x, z] = at(e.i, e.k); m[0] += x; m[1] += e.y; m[2] += z; a++; for (let di = -2; di <= 2; di++) for (let dk = -2; dk <= 2; dk++) for (const o of cells.get(key(e.i + di, e.k + dk)) || []) if (!o.ok && !seen.has(o) && Math.abs(o.y - e.y) < 0.44) { seen.add(o); s.push(o) } }
      out.push({ at: m.map((v) => +(v / a).toFixed(1)), n: a }) }
    return { n, ms: Math.round(performance.now() - t0), out: out.sort((a, b) => b.n - a.n) }
  })
  // The grid is coarse: what it calls a pocket is only one if the player cannot run out of it in any of 16 directions either.
  const min = Number(process.env.MIN || 5), big = []
  for (const o of r.out.filter((o) => o.n >= min)) {
    const far = await run((at) => { const g = window.__game, me = g.actors.player; let far = 0
      for (let k = 0; k < 16; k++) { g.input.clear(); g.actors.spawn(me, { position: new g.THREE.Vector3(at[0], at[1] + 0.05, at[2]), yaw: k / 16 * 6.283 }); g.step(0.3); const from = me.position.clone(); g.input.set('forward', true); g.step(1.2); far = Math.max(far, me.position.distanceTo(from)) }
      g.input.clear(); return far }, o.at)
    if (far < 1.2) big.push(o); else console.log(`   ${o.at.join(', ')}: the player runs ${far.toFixed(1)} m out of it, no pocket`)
  }
  console.log(`${r.n} standing places looked at in ${r.ms} ms`); for (const o of big.slice(0, 40)) console.log(`   pocket at ${o.at.join(', ')}  (${(o.n * 0.0225).toFixed(2)} m2)`)
  console.log(`${big.length ? 'FAIL' : 'PASS'} no pockets without a way out ${big.length}`)
}
