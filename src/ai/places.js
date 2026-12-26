import * as THREE from 'three'

// What the bots know about the ground that matters: every high place worth climbing to, with what one sees from it, and for each place to hold
// the way there from anywhere, the ways in, where to stand inside, where to stand guard and which lookouts watch its doors.
// All of it is measured once at load, from the same grid the bots walk on.

export function createPlaces(ctx, tac) {
  const { nav, physics, world } = ctx, { X, Y, Z, N, tight, cover } = tac
  const a = new THREE.Vector3(), b = new THREE.Vector3(), nodes = nav.nodes, id = new Map(nodes.map((n, i) => [n, i]))
  // links the other way round: distances are measured towards a place, and a drop only goes down
  const back = Array.from({ length: N }, () => []); nodes.forEach((n, i) => { for (const l of n.links) { const j = id.get(l.n); if (j !== undefined) back[j].push(i, l.c * (l.kind ? 1.3 : 1)) } })
  function walk(from) {
    const d = new Float32Array(N).fill(1e9), heap = [], put = (n, v) => { let i = heap.length; heap.push(n); while (i > 0) { const q = (i - 1) >> 1; if (d[heap[q]] <= v) break; heap[i] = heap[q]; i = q } heap[i] = n }
    d[from] = 0; put(from, 0); const done = new Uint8Array(N)
    while (heap.length) {
      const n = heap[0], last = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && d[heap[c + 1]] < d[heap[c]]) c++; if (d[heap[c]] >= d[last]) break; heap[i] = heap[c]; i = c } heap[i] = last }
      if (done[n]) continue; done[n] = 1; const L = back[n]
      for (let k = 0; k < L.length; k += 2) { const m = L[k], v = d[n] + L[k + 1]; if (v < d[m]) { d[m] = v; put(m, v) } }
    }
    return d
  }
  /** How far one sees from a point, on average over eight directions, slightly downwards. */
  function view(n, out) { let s = 0; a.set(X[n], Y[n] + 1.5, Z[n]); for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4, h = physics.raycast(a, b.set(Math.sin(t) * 0.995, -0.1, Math.cos(t) * 0.995), 45, 'blocksSight'); const d = h ? h.distance : 45; if (out) out[k] = d; s += d } return s / 8 }

  /** A passage only one or two people wide: whoever stops there is in everybody's way. */
  function narrow(n) {
    const run = (dx, dz) => { let k = 0; for (const s of [1, -1]) for (let i = 1; i <= 3; i++) { if (tac.nodeAt(X[n] + dx * s * i * tac.size, Y[n], Z[n] + dz * s * i * tac.size, 0.6) < 0) break; k++ } return k }
    return Math.min(run(1, 0), run(0, 1)) < 2
  }

  // ---- lookouts: the tops of containers and ladders, one entry each, with its best spots first ----
  const lookouts = []
  {
    const groups = new Map(); nodes.forEach((n, i) => { if (!n.high) return; let g = groups.get(n.area); if (!g) groups.set(n.area, (g = { list: [], ladder: false, x: 0, y: 0, z: 0 })); g.list.push(i); g.x += X[i]; g.y += Y[i]; g.z += Z[i]; if (n.links.some((l) => l.kind === 'ladder')) g.ladder = true })
    for (const g of groups.values()) {
      const n = g.list.length; g.x /= n; g.y /= n; g.z /= n
      const some = []; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 9))) some.push([g.list[i], view(g.list[i])])
      some.sort((p, q) => q[1] - p[1]); g.view = some[0][1]; g.best = some.slice(0, 4).map((s) => s[0]); g.guests = n > 60 ? 2 : 1; g.sight = new Float32Array(8); view(g.best[0], g.sight)
      if (g.y > 0.9) lookouts.push(g)
    }
  }

  // ---- places to hold ----
  const place = (zone, i) => {
    const c = zone.box.getCenter(new THREE.Vector3()), inside = []
    for (let n = 0; n < N; n++) if (zone.box.containsPoint(a.set(X[n], Y[n] + 0.2, Z[n]))) inside.push(n)
    if (!inside.length) return null
    let mid = inside[0], bd = 1e9; for (const n of inside) { const d = Math.hypot(X[n] - c.x, Z[n] - c.z) + (tight[n] ? 1 : 0); if (d < bd) { bd = d; mid = n } }
    const far = walk(mid), p = { i, id: zone.id, zone, x: c.x, y: Y[mid], z: c.z, mid, far, inside, gates: [], posts: [], watch: [] }
    // ways in: points about 13 m of walking away, each well apart from the others
    const ring = []; for (let n = 0; n < N; n++) if (far[n] > 12 && far[n] < 16 && !tight[n]) ring.push(n)
    while (p.gates.length < 7) { let best = -1, bs = 6.5; for (const n of ring) { let d = 30; for (const g of p.gates) d = Math.min(d, Math.hypot(X[n] - X[g], Z[n] - Z[g]) + Math.abs(Y[n] - Y[g]) * 2.5); if (d > bs) { bs = d; best = n } } if (best < 0) break; p.gates.push(best) }
    // a zipline that ends close by is a way in as well, and the one that nobody expects
    p.lines = []; nodes.forEach((n, i) => { for (const l of n.links) if (l.kind === 'zip' && id.has(l.n) && far[id.get(l.n)] < 32) { p.gates.push(i); p.lines.push(i) } })
    // where to stand: inside with something at one's back, and close outside where one sees the way in
    p.nooks = inside.filter((n) => cover[n] && !narrow(n)); if (p.nooks.length < 6) p.nooks = inside
    for (let n = 0; n < N; n++) if (far[n] > 3 && far[n] < 13 && cover[n] && (nodes[n].ix + nodes[n].iz) % 2 === 0 && !narrow(n)) p.posts.push(n)
    // lookouts and open ground from which one sees the middle or at least two of the ways in
    const seen = [p.mid, ...p.gates].map((n) => new THREE.Vector3(X[n], Y[n] + 1.2, Z[n]))
    const sees = (n) => { let k = 0; seen.forEach((v, j) => { const d = Math.hypot(v.x - X[n], v.z - Z[n]); if (d > 8 && d < 48 && tac.clearTo(n, 1.5, v, 'blocksSight')) k += j ? 1 : 2.5 }); return k }
    for (const g of lookouts) for (const n of g.best.slice(0, 3)) { if (far[n] > 60) continue; const k = sees(n); if (k >= 2) p.watch.push({ n, k: k + 1, g }) }
    tac.spots.forEach((n, s) => { if (far[n] < 14 || far[n] > 40 || !cover[n] || tac.spotMax[s] < 18 || nodes[n].high) return; const k = sees(n); if (k >= 2) p.watch.push({ n, k, g: null }) })
    p.watch.sort((q, r) => r.k - q.k); p.watch.length = Math.min(p.watch.length, 40)
    // cells of the team's picture that belong to it
    p.cells = []; for (let k = 0; k < tac.G; k++) if (tac.cellNode[k] >= 0 && far[tac.cellNode[k]] < 17) p.cells.push(k)
    return p
  }
  const list = (world.zones || []).map(place).filter(Boolean), byId = new Map(list.map((p) => [p.id, p]))
  // a place that can lie in one of two spots (zone.other): both are measured now, and the match says which one it plays
  const pairs = list.flatMap((p, k) => { const o = p.zone.other && place({ ...p.zone, ...p.zone.other }, p.i); return o ? [[k, p, o]] : [] })
  if (pairs.length) ctx.events.on('hold:moved', ({ there }) => { for (const [k, p, o] of pairs) { list[k] = there ? o : p; byId.set(p.id, list[k]) } })

  // the console of the ship's guns, and the way to it
  const con = world.shipGuns?.console, desk = con ? tac.nearest(con.x, con.y, con.z) : -1
  const guns = desk >= 0 && Math.abs(Y[desk] - con.y) < 1 ? { n: desk, far: walk(desk), at: con } : null
  return { list, byId, lookouts, guns, walk }
}
