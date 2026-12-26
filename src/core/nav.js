import * as THREE from 'three'

// Walkable grid built automatically from the level's colliders. The map author
// does not place any navigation data by hand.

const SIZE = 0.8
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

export function createNav(physics, bounds, rng, seedPoints = []) {
  const nodes = [], cells = new Map()
  const nx = Math.ceil((bounds.max.x - bounds.min.x) / SIZE), nz = Math.ceil((bounds.max.z - bounds.min.z) / SIZE)
  const p = new THREE.Vector3()

  for (let iz = 0; iz <= nz; iz++) for (let ix = 0; ix <= nx; ix++) {
    const x = bounds.min.x + ix * SIZE, z = bounds.min.z + iz * SIZE
    let y = bounds.max.y
    const list = []
    for (let level = 0; level < 6; level++) {
      const h = physics.raycast(p.set(x, y, z), DOWN, y - bounds.min.y + 1, 'blocksMove')
      if (!h) break
      if (h.normal.y > 0.7 && h.surface !== 'water' && physics.bodyFits(h.point, 1.8, 0.38)) {
        const n = { i: nodes.length, ix, iz, p: h.point.clone(), links: [], cover: 0, area: -1, g: 0, f: 0, from: null, run: 0, closed: 0, heap: -1 }
        nodes.push(n); list.push(n)
      }
      y = h.point.y - 0.05
      // step below this solid: continue from under its lower face
      y = Math.min(y, h.collider.aabb.min.y - 0.01)
      if (y < bounds.min.y) break
    }
    if (list.length) cells.set(iz * 4096 + ix, list)
  }
  const at = (ix, iz) => cells.get(iz * 4096 + ix) || []
  const near = (n, dx, dz) => at(n.ix + dx, n.iz + dz).find((m) => Math.abs(m.p.y - n.p.y) <= 0.62)
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  for (const n of nodes) for (const [dx, dz] of N8) {
    const m = near(n, dx, dz)
    if (!m) continue
    if (dx && dz && !(near(n, dx, 0) && near(n, 0, dz))) continue
    const rise = Math.abs(m.p.y - n.p.y)
    if (rise > physics.STEP) { // a slope passes through the middle height, a ledge does not
      const mid = physics.groundAt((n.p.x + m.p.x) / 2, (n.p.z + m.p.z) / 2, Math.max(n.p.y, m.p.y) + 0.1, rise + 0.3)
      if (!mid || Math.abs(mid.y - (n.p.y + m.p.y) / 2) > rise * 0.3) continue
    }
    if (!physics.lineClear(a.copy(n.p).setY(n.p.y + 0.85), b.copy(m.p).setY(m.p.y + 0.85), 'blocksMove')) continue
    n.links.push({ n: m, c: Math.hypot(dx, dz) * SIZE + Math.abs(m.p.y - n.p.y) })
  }
  // connected areas: only the largest one is used for random points and lookups
  let areas = 0; const sizes = []
  for (const s of nodes) if (s.area < 0) {
    const stack = [s]; s.area = areas; let c = 0
    while (stack.length) { const n = stack.pop(); c++; for (const l of n.links) if (l.n.area < 0) { l.n.area = areas; stack.push(l.n) } }
    sizes[areas++] = c
  }
  let main = sizes.indexOf(Math.max(...sizes))
  const seeded = seedPoints.map((s) => nearestRaw(s)).filter(Boolean)
  if (seeded.length) main = seeded[0].area
  const mainNodes = nodes.filter((n) => n.area === main)
  // cover: bit per direction (4) that is blocked at crouch height within 1.1 m
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => new THREE.Vector3(x, 0, z))
  for (const n of mainNodes) D4.forEach((d, i) => {
    if (physics.raycast(a.copy(n.p).setY(n.p.y + 0.8), d, 1.1, 'blocksBullets')) n.cover |= 1 << i
  })

  function nearestRaw(pos, area = -1) {
    const ix = Math.round((pos.x - bounds.min.x) / SIZE), iz = Math.round((pos.z - bounds.min.z) / SIZE)
    let best = null, bd = Infinity
    for (let r = 0; r <= 8; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
        for (const n of at(ix + dx, iz + dz)) {
          if (area >= 0 && n.area !== area) continue
          const d = (n.p.x - pos.x) ** 2 + (n.p.z - pos.z) ** 2 + 6 * (n.p.y - pos.y) ** 2
          if (d < bd) { bd = d; best = n }
        }
      }
      if (best && r >= 1) break
    }
    return best
  }
  const nearest = (pos) => nearestRaw(pos, main)

  let run = 0
  /** A* path as an array of Vector3 (smoothed), or null. costFn(node) may add extra cost, e.g. danger. */
  function findPath(from, to, costFn) {
    const s = nearest(from), e = nearest(to)
    if (!s || !e) return null
    run++
    const heap = [], h = (n) => n.p.distanceTo(e.p)
    const push = (n) => { let i = n.heap; if (i < 0) { i = heap.length; heap.push(n) } while (i > 0) { const q = (i - 1) >> 1; if (heap[q].f <= n.f) break; heap[i] = heap[q]; heap[i].heap = i; i = q } heap[i] = n; n.heap = i }
    const pop = () => { const top = heap[0], n = heap.pop(); top.heap = -1; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; heap[i].heap = i; i = c } heap[i] = n; n.heap = i } return top }
    s.g = 0; s.f = h(s); s.from = null; s.run = run; s.heap = -1; push(s)
    while (heap.length) {
      const n = pop(); n.closed = run
      if (n === e) {
        const raw = []; for (let q = e; q; q = q.from) raw.push(q)
        return smooth(raw.reverse(), to)
      }
      for (const { n: m, c, kind } of n.links) {
        if (kind || m.closed === run) continue // on foot only: this path may be for somebody who does not know how to climb
        const g = n.g + c + (costFn ? costFn(m) * c : 0)
        if (m.run !== run) { m.run = run; m.heap = -1 } else if (g >= m.g) continue
        m.g = g; m.f = g + h(m); m.from = n; push(m)
      }
    }
    return null
  }
  /** Can a body walk straight from a to b over connected cells? */
  function walkable(pa, pb) {
    const d = Math.hypot(pb.x - pa.x, pb.z - pa.z), steps = Math.ceil(d / (SIZE * 0.5))
    let y = pa.y, was = null
    for (let i = 0; i <= steps; i++) {
      const t = i / (steps || 1), x = pa.x + (pb.x - pa.x) * t, z = pa.z + (pb.z - pa.z) * t
      const n = at(Math.round((x - bounds.min.x) / SIZE), Math.round((z - bounds.min.z) / SIZE)).find((m) => Math.abs(m.p.y - y) < 0.62)
      if (!n || (was && n !== was && !was.links.some((l) => l.n === n))) return false // no way between the two: a thin rail, a wall
      y = n.p.y; was = n
    }
    return Math.abs(y - pb.y) < 0.62 // else it ends under or over the place, on another floor
  }
  function smooth(raw, to) {
    const out = []; let i = 0
    while (i < raw.length - 1) {
      let j = Math.min(raw.length - 1, i + 24)
      while (j > i + 1 && !walkable(raw[i].p, raw[j].p)) j--
      out.push(raw[j].p.clone()); i = j
    }
    if (!out.length) out.push(raw[0].p.clone())
    return out
  }
  // ---------- ways that need hands: edges, low walls, ladders, ziplines, and places to jump down ----------
  const onFoot = mainNodes.length, stats = { total: nodes.length, main: onFoot, areas }
  /**
   * Called once by the player module, before the bots read the grid. Adds links { n, c, kind, dir, line } to nodes[i].links:
   *   kind 'edge'    push towards dir and pull up, or step over a low wall      'drop'  walk on towards dir and fall, at most 3.2 m
   *   kind 'ladder'  line = the ladder, dir = 1 up, -1 down                     'zip'   line = the zipline
   * and appends the places on top of things to `nodes` (field `high`), but only those from which one can get back.
   * Costs are metres of running that take as long, and a bit more because nobody can shoot meanwhile.
   */
  function connect(climb) {
    const hops = nodes.map(() => null), walks = (n, dx, dz) => n.links.some((l) => l.n.ix === n.ix + dx && l.n.iz === n.iz + dz)
    const hop = (n, m, c, kind, dir, line) => { const list = (hops[n.i] ||= []); if (kind === 'edge' && (list.some((h) => h.kind === 'edge') || n.links.length >= 7)) return; list.push({ n: m, c, kind, dir, line }) } // one edge per spot: more would make a spot at a wall look like open floor
    const worth = (m) => m.area === main || sizes[m.area] >= 8 // a single crate leads nowhere
    const spot = (x, y, z, r, tol) => { // the closest cell to a point that belongs to something bigger
      const ix = Math.round((x - bounds.min.x) / SIZE), iz = Math.round((z - bounds.min.z) / SIZE), k = Math.ceil(r / SIZE); let best = null, bd = r
      for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) for (const n of at(ix + i, iz + j)) { if (Math.abs(n.p.y - y) > tol || !n.links.length) continue; const d = Math.hypot(n.p.x - x, n.p.z - z); if (d < bd) { bd = d; best = n } }
      return best
    }
    for (const n of nodes) {
      if (!worth(n)) continue
      for (let i = 0; i < 4; i++) {
        const [dx, dz] = N8[i], lane = (dx ? n.iz : n.ix); if (walks(n, dx, dz)) continue
        const dir = DIR[i]
        let m = null; for (let k = 1; k <= 2 && !m; k++) m = at(n.ix + dx * k, n.iz + dz * k).find((q) => q.p.y - n.p.y > 0.7 && q.p.y - n.p.y < 2.72 && worth(q))
        if (m) {
          const h = m.p.y - n.p.y; if (lane % (h > 1.35 ? 3 : 2)) continue
          const L = climb.findLedge(n.p, n.p.y, dir, SIZE * 1.6)
          if (L && L.kind === 'mantle' && Math.abs(L.edge.y - m.p.y) < 0.12) hop(n, m, 1.2 + h * 2.1, 'edge', dir)
          continue
        }
        if (lane % 2 === 0) {
          m = at(n.ix + dx * 2, n.iz + dz * 2).find((q) => Math.abs(q.p.y - n.p.y) < 0.5 && worth(q))
          const L = m && climb.findLedge(n.p, n.p.y, dir, SIZE * 1.5)
          if (L && L.kind === 'vault' && Math.hypot(L.to.x - m.p.x, L.to.z - m.p.z) < 0.9) { hop(n, m, 2.8, 'edge', dir); continue }
        }
        if (lane % 3 === 1) for (let k = 1; k <= 2; k++) { // over the edge: nothing in the way, and nothing but air above the landing
          m = at(n.ix + dx * k, n.iz + dz * k).find((q) => n.p.y - q.p.y > 0.62 && n.p.y - q.p.y < 3.2 && worth(q)); if (!m) continue
          const out = SIZE * k, clear = [0.25, 0.9, 1.6].every((h) => physics.lineClear(a.copy(n.p).setY(n.p.y + h), b.set(m.p.x, n.p.y + h, m.p.z), 'blocksMove')) && physics.lineClear(a.set(m.p.x, n.p.y + 0.3, m.p.z), b.copy(m.p).setY(m.p.y + 0.1), 'blocksMove')
          if (clear) { hop(n, m, 0.8 + out * 0.8 + (n.p.y - m.p.y) * 0.6, 'drop', dir); break }
        }
      }
    }
    let ladders = 0, zips = 0
    for (const l of climb.ladders) {
      const n = spot(l.bottom.x, l.bottom.y, l.bottom.z, 1.7, 0.5), m = spot(l.top.x, l.top.y, l.top.z, 1.7, 0.5); if (!n || !m) continue
      ladders++; hop(n, m, l.H * 3 + 3, 'ladder', 1, l); hop(m, n, l.H * 2.5 + 3, 'ladder', -1, l)
    }
    for (const l of climb.lines) {
      const n = spot(l.from.x, l.from.y - 2.18, l.from.z, 1.6, 1), m = spot(l.to.x - l.f.x * 0.6, l.to.y - 2.2, l.to.z - l.f.z * 0.6, 2.6, 1.3); if (!n || !m) continue
      zips++; hop(n, m, l.len * 0.62 + 4, 'zip', 1, l)
    }
    // keep what can be reached and left again
    const reach = (next) => { const seen = new Uint8Array(nodes.length), stack = mainNodes.slice(0, onFoot); for (const n of stack) seen[n.i] = 1; while (stack.length) { const n = stack.pop(); next(n, (m) => { if (!seen[m.i]) { seen[m.i] = 1; stack.push(m) } }) } return seen }
    const back = nodes.map(() => null); hops.forEach((list, i) => { if (list) for (const h of list) (back[h.n.i] ||= []).push(nodes[i]) })
    const there = reach((n, go) => { for (const l of n.links) go(l.n); if (hops[n.i]) for (const h of hops[n.i]) go(h.n) })
    const home = reach((n, go) => { for (const l of n.links) go(l.n); if (back[n.i]) for (const m of back[n.i]) go(m) })
    for (const n of nodes) if (n.area !== main && there[n.i] && home[n.i]) {
      n.high = true; mainNodes.push(n)
      D4.forEach((d, i) => { if (physics.raycast(a.copy(n.p).setY(n.p.y + 0.8), d, 1.1, 'blocksBullets')) n.cover |= 1 << i })
    }
    const kept = new Uint8Array(nodes.length); for (const n of mainNodes) kept[n.i] = 1
    stats.high = mainNodes.length - onFoot; stats.edges = stats.drops = 0; stats.ladders = ladders; stats.zips = zips
    for (const n of mainNodes) if (hops[n.i]) for (const h of hops[n.i]) if (kept[h.n.i]) { n.links.push(h); if (h.kind === 'edge') stats.edges++; if (h.kind === 'drop') stats.drops++ }
  }

  // random points, cover and lookups stay where everybody can walk
  const walkNodes = mainNodes.slice()
  const randomPoint = () => walkNodes[Math.floor(rng() * walkNodes.length)].p.clone()
  function randomNear(pos, radius) {
    const list = walkNodes.filter((n) => n.p.distanceTo(pos) < radius)
    return list.length ? list[Math.floor(rng() * list.length)].p.clone() : null
  }
  /** Best spot within maxDist that hides a crouched body from `threat` (eye position). */
  function findCover(pos, threat, maxDist = 14) {
    let best = null, score = Infinity
    for (const n of walkNodes) {
      if (!n.cover) continue
      const d = n.p.distanceTo(pos)
      if (d > maxDist) continue
      const s = d + Math.max(0, 9 - n.p.distanceTo(threat)) * 2 + rng() * 2
      if (s >= score) continue
      if (physics.lineClear(a.copy(n.p).setY(n.p.y + 0.9), threat, 'blocksBullets')) continue
      best = n; score = s
    }
    return best ? best.p.clone() : null
  }
  return { nodes: mainNodes, size: SIZE, nearest, findPath, walkable, randomPoint, randomNear, findCover, connect, stats }
}
const DOWN = new THREE.Vector3(0, -1, 0), DIR = N8.slice(0, 4).map(([x, z]) => new THREE.Vector3(x, 0, z))
