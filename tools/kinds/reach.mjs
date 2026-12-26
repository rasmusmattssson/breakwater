// Where can a body of a given size walk? Plain Node.   node tools/kinds/reach.mjs [--map tools/hold/map.json] [--sizes 2.3x0.45,2.1x0.42]
// Counts nodes of the ordinary walking graph that a big body reaches from every spawn and back, without ladders, ledges, ziplines or drops.
import * as THREE from 'three'
import path from 'node:path'
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true
const { loadMap } = await import('../ai/boot.mjs')
const { createPhysics } = await import('../../src/core/physics.js'), { createNav } = await import('../../src/core/nav.js'), { createRng } = await import('../../src/core/rng.js')
const w = loadMap(path.resolve(a.map || 'tools/hold/map.json')), ph = createPhysics(w.colliders), nav = createNav(ph, w.bounds, createRng(1), [...w.spawns.blue, ...w.spawns.red].map((s) => s.position))
const N = nav.nodes, idx = new Map(N.map((n, i) => [n, i])), V = THREE.Vector3, _s = new V(), STEP = ph.STEP
function settle(p, h, r) { // moves the feet sideways until the body fits; false when it never does within 0.45 m
  const x = p.x, z = p.z
  for (let it = 0; it < 14; it++) {
    let hit = false
    for (let y = STEP + r; ; y += r) { const yy = Math.min(y, h - r); _s.set(p.x, p.y + yy, p.z); const ox = _s.x, oy = _s.y, oz = _s.z
      if (ph.resolveSphere(_s, r)) { const dx = _s.x - ox, dz = _s.z - oz; if (Math.hypot(dx, dz) > 0.004) { hit = true; p.x += dx * 1.02; p.z += dz * 1.02 } else if (Math.abs(_s.y - oy) > 0.02) return false }
      if (yy >= h - r) break }
    if (Math.hypot(p.x - x, p.z - z) > 0.45) return false
    if (!hit) return true
  }
  return ph.bodyFits(p, h, r)
}
for (const s of (a.sizes || '1.8x0.38,2.0x0.45,2.1x0.45,2.2x0.45,2.3x0.42,2.3x0.45,2.3x0.5,2.4x0.45').split(',')) {
  const [h, r] = s.split('x').map(Number), P = N.map((n) => { const p = n.p.clone(); return settle(p, h, r) ? p : null })
  const L = N.map((n, i) => { if (!P[i]) return []; const out = []; for (const l of n.links) { if (l.kind) continue; const j = idx.get(l.n); if (j === undefined || !P[j]) continue
    let ok = true; for (const t of [0.25, 0.5, 0.75]) { const q = P[i].clone().lerp(P[j], t); const g = ph.groundAt(q.x, q.z, q.y + 0.5, 1.1); if (!g) { ok = false; break } q.y = g.y; if (!ph.bodyFits(q, h, r - 0.02) ) { ok = false; break } } if (ok) out.push(j) } return out })
  const B = N.map(() => []); L.forEach((l, i) => l.forEach((j) => B[j].push(i)))
  const near = (p) => { let b = -1, d = 9; N.forEach((n, i) => { if (P[i]) { const k = n.p.distanceTo(p); if (k < d) { d = k; b = i } } }); return b }
  const flood = (G, s) => { const seen = new Uint8Array(N.length), st = [s]; seen[s] = 1; while (st.length) { const i = st.pop(); for (const j of G[i]) if (!seen[j]) { seen[j] = 1; st.push(j) } } return seen }
  const sp = [...w.spawns.blue, ...w.spawns.red].map((q) => near(q.position)), f = flood(L, sp[0]), b = flood(B, sp[0]), ok = N.map((_, i) => f[i] && b[i])
  const count = (fn) => N.reduce((x, n, i) => x + (fn(n.p) ? 1 : 0), 0), got = (fn) => N.reduce((x, n, i) => x + (ok[i] && fn(n.p) ? 1 : 0), 0)
  const line = w.zones.map((z) => { const c = z.box, q = (p) => c.containsPoint(_s.set(p.x, p.y + 0.2, p.z)); return `${z.id} ${got(q)}/${count(q)}` }), woods = (p) => p.z < -38, deck = (p) => p.z > 20 && p.y > 1.2
  console.log(`${h} x ${r}: ${got(() => true)}/${N.length} nodes, spawns ${sp.filter((i) => i >= 0 && ok[i]).length}/${sp.length} | ${line.join(', ')} | woods ${got(woods)}/${count(woods)} deck ${got(deck)}/${count(deck)}`)
  if (a.show) { const miss = {}; N.forEach((n, i) => { if (!ok[i]) { const k = [Math.round(n.p.x / 4) * 4, Math.round(n.p.y / 2) * 2, Math.round(n.p.z / 4) * 4].join(' '); miss[k] = (miss[k] || 0) + 1 } }); console.log(Object.entries(miss).sort((x, y) => y[1] - x[1]).slice(0, 40).map(([k, c]) => `${k}: ${c}`).join(' | ')) }
}
