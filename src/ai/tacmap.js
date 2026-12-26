import * as THREE from 'three'
import { createRng } from '../core/rng.js'
import { WOODS, TOWN } from '../world/const.js'

// What the bots know about the level: a compact copy of the nav graph in typed arrays, a path search
// that is spread over frames, cover and peek lookups, sight lines in 16 directions, a coarse
// grid (4 m) for team knowledge, and the main lanes between the two bases.

export const CELL = 4
export const DIRS = 16
const LOOK = 60 // sight lines are measured up to this far

export function createTacMap(ctx) {
  const { nav, physics, world } = ctx, rng = createRng(4711)
  const src = nav.nodes, N = src.length, S = nav.size, min = world.bounds.min, max = world.bounds.max
  const NX = Math.ceil((max.x - min.x) / S) + 2, NZ = Math.ceil((max.z - min.z) / S) + 2
  const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N)
  const head = new Int32Array(NX * NZ).fill(-1), next = new Int32Array(N).fill(-1)
  const cover = new Uint8Array(N), tight = new Uint8Array(N), blockT = new Float32Array(N)
  let top = 0; for (const n of src) if (n.i > top) top = n.i
  const compact = new Int32Array(top + 1).fill(-1)
  src.forEach((n, i) => { compact[n.i] = i })
  const start = new Int32Array(N + 1), to = [], cost = [], hands = []
  src.forEach((n, i) => {
    X[i] = n.p.x; Y[i] = n.p.y; Z[i] = n.p.z
    // nav marks everything that stops a bullet ray; as cover a bot only trusts what an assault rifle does not get through
    for (let k = 0; k < 4; k++) if (n.cover >> k & 1 && physics.raycast(_a.set(X[i], Y[i] + 0.8, Z[i]), _b.set(k === 0 ? 1 : k === 1 ? -1 : 0, 0, k === 2 ? 1 : k === 3 ? -1 : 0), 1.1, 'holds')) cover[i] |= 1 << k
    const k = n.iz * NX + n.ix; next[i] = head[k]; head[k] = i
    let l = 0
    for (const e of n.links) { const j = compact[e.n.i]; if (j >= 0) { to.push(j); cost.push(e.c); hands.push(e.kind ? 1 : 0); if (!e.kind) l++ } } // only walking links: a spot beside a crate is not open ground because one can climb up there
    tight[i] = l < 8 ? 1 : 0
    start[i + 1] = to.length
  })
  const linkTo = Int32Array.from(to), linkCost = Float32Array.from(cost), linkHands = Uint8Array.from(hands) // hands: a ladder, a ledge, a zipline or a drop

  // --- lookups ---------------------------------------------------------------
  /** Node under a position, or -1. */
  function nodeAt(x, y, z, dy = 0.9) {
    const ix = Math.round((x - min.x) / S), iz = Math.round((z - min.z) / S)
    if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ) return -1
    let best = -1, bd = dy
    for (let n = head[iz * NX + ix]; n >= 0; n = next[n]) { const d = Math.abs(Y[n] - y); if (d < bd) { bd = d; best = n } }
    return best
  }
  /** Closest node to a position, searching outwards. */
  function nearest(x, y, z) {
    const ix = Math.round((x - min.x) / S), iz = Math.round((z - min.z) / S)
    let best = -1, bd = Infinity
    for (let r = 0; r <= 14; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx += Math.abs(dz) === r ? 1 : Math.max(1, 2 * r)) {
        const cx = ix + dx, cz = iz + dz
        if (cx < 0 || cz < 0 || cx >= NX || cz >= NZ) continue
        for (let n = head[cz * NX + cx]; n >= 0; n = next[n]) {
          const h = Math.abs(Y[n] - y), d = (X[n] - x) ** 2 + (Z[n] - z) ** 2 + (h > 0.9 ? 40 + 20 * h : 6 * h * h)
          if (d < bd) { bd = d; best = n }
        }
      }
      // a spot on another level (above a ramp, say) only counts if there is nothing on ours close by
      if (best >= 0 && r >= 1 && bd < Math.max(40, (r * S) ** 2)) return best
    }
    if (best >= 0) return best
    const n = nav.nearest(_a.set(x, y, z)); return n ? compact[n.i] : -1
  }
  const linked = (a, b) => { for (let l = start[a]; l < start[a + 1]; l++) if (linkTo[l] === b) return true; return false }
  /** Can a body walk straight from a point over (dx, dz)? Follows the graph's links, so thin walls count. narrow = false keeps away from walls and corners. */
  function open(x0, y0, z0, dx, dz, narrow) {
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.4)
    let at = nodeAt(x0, y0, z0, 0.7)
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, m = nodeAt(x0 + dx * t, at >= 0 ? Y[at] : y0, z0 + dz * t, 0.62)
      if (m < 0 || (!narrow && tight[m] && i < steps)) return -1
      if (at >= 0 && m !== at && !linked(at, m)) return -1
      at = m
    }
    return at
  }
  const straight = (x0, y0, z0, n, narrow) => open(x0, y0, z0, X[n] - x0, Z[n] - z0, narrow) === n

  // --- coarse grid -------------------------------------------------------------
  const GX = Math.ceil((max.x - min.x) / CELL), GZ = Math.ceil((max.z - min.z) / CELL), G = GX * GZ
  const cellAt = (x, z) => { const cx = Math.floor((x - min.x) / CELL), cz = Math.floor((z - min.z) / CELL); return cx < 0 || cz < 0 || cx >= GX || cz >= GZ ? -1 : cz * GX + cx }
  const cellOf = new Int32Array(N), cellNode = new Int32Array(G).fill(-1), cellCount = new Uint16Array(G)
  const cellX = new Float32Array(G), cellZ = new Float32Array(G), flow = new Float32Array(G * 4) // flow: how open the way to +x -x +z -z is
  {
    const bd = new Float32Array(G).fill(1e9)
    for (let c = 0; c < G; c++) { cellX[c] = min.x + ((c % GX) + 0.5) * CELL; cellZ[c] = min.z + (Math.floor(c / GX) + 0.5) * CELL }
    for (let i = 0; i < N; i++) {
      const c = Math.max(0, cellAt(X[i], Z[i])); cellOf[i] = c; cellCount[c]++
      const d = Math.hypot(X[i] - cellX[c], Z[i] - cellZ[c]) + (tight[i] ? 1.5 : 0) + Math.max(0, Y[i]) * 0.3
      if (d < bd[c]) { bd[c] = d; cellNode[c] = i }
    }
    for (let i = 0; i < N; i++) for (let l = start[i]; l < start[i + 1]; l++) {
      const a = cellOf[i], b = cellOf[linkTo[l]]
      if (a !== b) { const k = b === a + 1 ? 0 : b === a - 1 ? 1 : b === a + GX ? 2 : b === a - GX ? 3 : -1; if (k >= 0) flow[a * 4 + k] += 0.1 }
    }
    for (let i = 0; i < flow.length; i++) flow[i] = Math.min(1, flow[i])
  }

  // --- sight lines from a sparse set of points -------------------------------
  const DX = new Float32Array(DIRS), DZ = new Float32Array(DIRS)
  for (let i = 0; i < DIRS; i++) { const y = (i / DIRS) * Math.PI * 2; DX[i] = -Math.sin(y); DZ[i] = -Math.cos(y) }
  const spots = [], spotGrid = new Int32Array(Math.ceil(NX / 3) * Math.ceil(NZ / 3)).fill(-1), SG = Math.ceil(NX / 3)
  {
    const best = new Map()
    for (let i = 0; i < N; i++) { const k = Math.floor(src[i].iz / 3) * SG + Math.floor(src[i].ix / 3); if (!best.has(k) || (tight[best.get(k)] && !tight[i])) best.set(k, i) }
    for (const [k, i] of best) { spotGrid[k] = spots.length; spots.push(i) }
  }
  const sight = new Float32Array(spots.length * DIRS), spotMax = new Float32Array(spots.length)
  spots.forEach((n, s) => {
    _a.set(X[n], Y[n] + 1.5, Z[n])
    for (let d = 0; d < DIRS; d++) { const h = physics.raycast(_a, _b.set(DX[d], 0, DZ[d]), LOOK, 'blocksSight'); const v = h ? h.distance : LOOK; sight[s * DIRS + d] = v; if (v > spotMax[s]) spotMax[s] = v }
  })
  const spotAt = (x, z) => { const gx = Math.floor(Math.round((x - min.x) / S) / 3), gz = Math.floor(Math.round((z - min.z) / S) / 3); const k = gz * SG + gx; return k >= 0 && k < spotGrid.length ? spotGrid[k] : -1 }

  // --- path search, spread over frames ----------------------------------------
  const g = new Float32Array(N), f = new Float32Array(N), from = new Int32Array(N), mark = new Int32Array(N), closed = new Int32Array(N), hpos = new Int32Array(N), heap = new Int32Array(N + 1)
  let hn = 0, run = 0, cur = null
  const queue = [], pull = [] // pull: how strongly a lane keeps the soldiers who took it
  const up = (i, n) => { const fn = f[n]; while (i > 0) { const q = (i - 1) >> 1, m = heap[q]; if (f[m] <= fn) break; heap[i] = m; hpos[m] = i; i = q } heap[i] = n; hpos[n] = i }
  const popMin = () => {
    const r = heap[0], n = heap[--hn]
    if (hn) { let i = 0; const fn = f[n]; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; const m = heap[c]; if (f[m] >= fn) break; heap[i] = m; hpos[m] = i; i = c } heap[i] = n; hpos[n] = i }
    return r
  }
  const heur = (n, e) => { const dx = Math.abs(X[n] - X[e]), dz = Math.abs(Z[n] - Z[e]); return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * 1.08 }
  /**
   * Request object: { from, to, cells: Float32Array|null (extra cost per coarse cell), lane, laneCost,
   * ax, az, ar, aw (a circle to avoid and its cost), only: Uint8Array|null (links that may be used, src/ai/heavy.js), path: [] (result), state }.
   * state: 'idle' | 'queued' | 'active' | 'done' | 'failed'
   */
  function request(r) { if (r.state === 'active') cur = null; if (r.state !== 'queued') queue.push(r); r.state = 'queued' }
  function cancel(r) { if (cur === r) cur = null; r.state = 'idle' }
  function begin(r) {
    cur = r; r.state = 'active'; run++; hn = 0
    const s = r.from; g[s] = 0; f[s] = heur(s, r.to); from[s] = -1; mark[s] = run; heap[hn++] = s; hpos[s] = 0
  }
  function pump(budget, now) {
    while (budget > 0) {
      if (!cur) { const r = queue.shift(); if (!r) return; if (r.state !== 'queued') continue; if (r.from < 0 || r.to < 0) { r.state = 'failed'; continue } begin(r) }
      const r = cur, e = r.to
      while (budget-- > 0) {
        if (!hn) { r.state = 'failed'; cur = null; break }
        const n = popMin(); closed[n] = run
        if (n === e) {
          const p = r.path; p.length = 0
          for (let q = e; q >= 0; q = from[q]) p.push(q)
          p.reverse(); r.state = 'done'; cur = null; break
        }
        const gn = g[n]
        for (let l = start[n], end = start[n + 1]; l < end; l++) {
          const m = linkTo[l]
          if (closed[m] === run || (r.only && !r.only[l])) continue
          let k = 1 + (tight[m] ? 0.5 : 0)
          const c = cellOf[m]
          if (r.cells) k += r.cells[c]
          if (r.lane >= 0 && laneOf[c] !== r.lane) k += r.laneCost * (pull[r.lane] || 1)
          if (r.aw) { const dx = X[m] - r.ax, dz = Z[m] - r.az; if (dx * dx + dz * dz < r.ar * r.ar) k += r.aw }
          if (blockT[m] > now) k += 12
          const ng = gn + linkCost[l] * k
          if (mark[m] !== run) { mark[m] = run; g[m] = ng; f[m] = ng + heur(m, e); from[m] = n; up(hn++, m) }
          else if (ng < g[m]) { g[m] = ng; f[m] = ng + heur(m, e); from[m] = n; up(hpos[m], m) }
        }
      }
    }
  }
  const newRequest = () => ({ from: -1, to: -1, cells: null, lane: -1, laneCost: 0, ax: 0, az: 0, ar: 0, aw: 0, only: null, path: [], state: 'idle' })

  // --- short range flood fill: cover, peeks and escapes -----------------------
  const bMark = new Int32Array(N), bFrom = new Int32Array(N), bDist = new Float32Array(N), bq = new Int32Array(N)
  let bRun = 0
  function flood(s, limit, maxDist, visit) {
    bRun++; let h = 0, t = 0; bq[t++] = s; bMark[s] = bRun; bFrom[s] = -1; bDist[s] = 0
    while (h < t && h < limit) {
      const n = bq[h++]
      if (visit(n, bDist[n])) return n
      for (let l = start[n]; l < start[n + 1]; l++) { const m = linkTo[l]; if (bMark[m] !== bRun) { const d = bDist[n] + linkCost[l]; if (d > maxDist) continue; bMark[m] = bRun; bFrom[m] = n; bDist[m] = d; bq[t++] = m } }
    }
    return -1
  }
  function trace(n, out) { out.length = 0; for (let q = n; q >= 0; q = bFrom[q]) out.push(q); out.reverse(); return out }
  const clearTo = (n, h, eye, flag = 'blocksBullets') => physics.lineClear(_a.set(X[n], Y[n] + h, Z[n]), eye, flag)
  const TOP = 9, cand = new Int32Array(TOP), candS = new Float32Array(TOP)
  let candN = 0
  const offer = (n, s) => { if (candN === TOP && s >= candS[TOP - 1]) return; let i = Math.min(candN, TOP - 1); while (i > 0 && candS[i - 1] > s) { cand[i] = cand[i - 1]; candS[i] = candS[i - 1]; i-- } cand[i] = n; candS[i] = s; if (candN < TOP) candN++ }
  /**
   * Nearest useful spot that hides a crouched body from `eye`. extra(n) may add cost.
   * Fills `out` with the way there. Returns { node, stand } (stand: hidden standing up too) or null.
   */
  function findCover(s, eye, maxDist, extra, out) {
    if (s < 0) return null
    candN = 0
    flood(s, maxDist > 15 ? 2200 : 700, maxDist, (n, d) => {
      const dx = eye.x - X[n], dz = eye.z - Z[n], l = Math.hypot(dx, dz) || 1
      const bit = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 2) : (dz > 0 ? 4 : 8)
      let sc = d + (cover[n] & bit ? 0 : cover[n] ? 2 : 3.5) + Math.max(0, 8 - l) * 1.5
      // do not run at the enemy to hide from them
      const gain = Math.hypot(eye.x - X[s], eye.z - Z[s]) - l; if (gain > 1) sc += gain * 0.9
      offer(n, sc + (extra ? extra(n) : 0) + rng() * 1.2)
      return false
    })
    for (let i = 0; i < candN; i++) {
      const n = cand[i]
      if (clearTo(n, 1.0, eye, 'holds')) continue
      trace(n, out); _r.node = n; _r.stand = !clearTo(n, 1.55, eye, 'holds'); return _r
    }
    return null
  }
  /** Closest node from which a standing body can see `point`. */
  function findPeek(s, point, maxDist, out) {
    if (s < 0) return -1
    let rays = 0
    // look at every second node only: spots next to each other see nearly the same
    const n = flood(s, 260, maxDist, (m, d) => d > 0.7 && rays < 26 && ((src[m].ix + src[m].iz) & 1) === 0 && (rays++, clearTo(m, 1.6, point, 'blocksSight')))
    if (n >= 0) trace(n, out)
    return n
  }
  /** Way out of a blast: far enough from (x,z), or behind something solid. */
  function findEscape(s, p, radius, out) {
    if (s < 0) return -1
    let rays = 0
    const n = flood(s, 900, 16, (m) => {
      const d = Math.hypot(X[m] - p.x, Z[m] - p.z)
      return d > radius || (d > 2 && cover[m] && rays < 10 && (rays++, !clearTo(m, 1, p)))
    })
    if (n >= 0) trace(n, out)
    return n
  }

  // --- lanes -------------------------------------------------------------------
  const laneOf = new Int8Array(G).fill(0), lanes = []
  {
    const mid = (l) => l.reduce((v, p) => v.add(p.position), new THREE.Vector3()).divideScalar(l.length)
    const port = (l) => { const o = l.filter((p) => p.position.z > TOWN.wall); return o.length ? o : l }, A = mid(port(world.spawns.blue)), B = mid(port(world.spawns.red)), extra = new Float32Array(G), r = newRequest()
    r.from = nearest(A.x, A.y, A.z); r.to = nearest(B.x, B.y, B.z); r.cells = extra
    const span = A.distanceTo(B), home = r.from, away = r.to
    const path = (a, b) => { r.from = a; r.to = b; request(r); pump(1e7, 0); return r.state === 'done' ? r.path.slice() : null }
    // The places worth holding each get a lane of their own, so every match uses the whole map: ship, warehouse, woods.
    // Places at the edge of the map are approached from the outside, along the deck and between the trees, and not over the middle.
    const depth = max.z - Math.max(min.z, WOODS.n), near = (c) => Math.min(1, Math.min(Math.hypot(cellX[c] - A.x, cellZ[c] - A.z), Math.hypot(cellX[c] - B.x, cellZ[c] - B.z)) / (span * 0.25))
    const via = (world.zones || []).map((z) => {
      const c = z.box.getCenter(new THREE.Vector3()), off = (c.z - (A.z + B.z) / 2) / depth, side = Math.abs(off) > 0.2 ? Math.sign(off) : 0; let n = -1, bd = 1e9
      for (let i = 0; i < N; i++) { if (tight[i] || !z.box.containsPoint(_a.set(X[i], Y[i] + 0.2, Z[i]))) continue; const d = (X[i] - c.x) ** 2 + (Z[i] - c.z - side * 3) ** 2; if (d < bd) { bd = d; n = i } }
      return { n, side, z: c.z }
    }).filter((v) => v.n >= 0)
    for (let k = 0; k < 4 + via.length && lanes.length < 5 && home >= 0 && away >= 0; k++) {
      const v = via[k], push = (s) => { if (v?.side) for (let c = 0; c < G; c++) if ((cellZ[c] - v.z) * v.side < 0) extra[c] += s * 2 * near(c) }
      push(1); const one = path(home, v ? v.n : away), two = !v ? [] : one && path(v.n, away); push(-1)
      if (!one || !two) { if (!v) break; continue }
      const way = one.concat(two.slice(1))
      // a new lane must run well apart from the ones we have
      let apart = 0, len = 0
      for (const n of way) { if (Math.hypot(X[n] - A.x, Z[n] - A.z) < span * 0.25 || Math.hypot(X[n] - B.x, Z[n] - B.z) < span * 0.25) continue; len++; let d = 1e9; for (const L of lanes) for (const m of L) d = Math.min(d, Math.hypot(X[n] - X[m], Z[n] - Z[m])); if (d > 5) apart++ }
      if (!lanes.length || v || apart > len * 0.35) { lanes.push(way); pull.push(v?.side ? 7 : 1) }
      for (let c = 0; c < G; c++) { let d = 1e9; for (const n of way) d = Math.min(d, Math.hypot(cellX[c] - X[n], cellZ[c] - Z[n])); if (d < 9) extra[c] += 2.2 * (1 - d / 9) * near(c) }
    }
    // with the village there are two more ways across: from the bases over the square, and by the back street through the church.
    // Those two hold their people, the wood lets go of them (everybody on the way to the village passes it anyway), yard and quay hold on a little more
    if (min.z < TOWN.back) {
      lanes.forEach((l, i) => { if (Z[l[l.length >> 1]] < WOODS.n + 23) pull[i] = 1; else if (i > 2) pull[i] = 3 })
      const home2 = world.spawns.blue.find((p) => p.position.z < TOWN.wall), away2 = world.spawns.red.find((p) => p.position.z < TOWN.wall), q = (p) => nearest(p.x, p.y, p.z)
      for (const z of [(TOWN.ice.z0 + TOWN.ice.z1) / 2 + 3, -78]) { const c = nearest(0, 0, z); if (!home2 || !away2 || c < 0) continue; extra.fill(0); const a = path(q(home2.position), c), b = a && path(c, q(away2.position)); if (a && b) { lanes.push(a.concat(b.slice(1))); pull.push(7) } }
    }
    for (let c = 0; c < G; c++) { let bd = 1e9; lanes.forEach((L, k) => { for (const n of L) { const d = Math.hypot(cellX[c] - X[n], cellZ[c] - Z[n]); if (d < bd) { bd = d; laneOf[c] = k } } }) }
  }

  return {
    N, X, Y, Z, start, linkTo, linkHands, cover, tight, blockT, nodeAt, nearest, straight, open, size: S,
    GX, GZ, G, cellAt, cellOf, cellNode, cellCount, cellX, cellZ, flow,
    DX, DZ, spots, sight, spotMax, spotAt, lanes, laneOf,
    request, cancel, pump, newRequest, findCover, findPeek, findEscape, clearTo,
    get waiting() { return queue.length + (cur ? 1 : 0) },
  }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _r = { node: -1, stand: false }
