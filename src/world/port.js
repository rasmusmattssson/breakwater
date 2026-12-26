import * as THREE from 'three'
import { L } from './geo.js'
import { SIGN } from './signs.js'
import { ribs } from './containers.js'
import { ARENA, SHIP } from './const.js'
import { HIT, full, steel } from './hits.js'

// The edges of the port: boundary wall and gates, the quay with its bollards and gangways, and the ship-to-shore cranes.
// The fence towards the woods is in industry.js, the warship in ship.js.
const flat = { noBevel: true, bevel: 0 }, SOD = [1, 0.52, 0.17], WARM = [1, 0.78, 0.52]

export function installPort(K, P) {
  const { V, D, S, sign, block, vary } = P, { rng } = K
  const { x: X, fence: N, quay: Q } = ARENA, B = SHIP
  const ROPE = { layer: L.card, color: 0x8d8064 }, CHAIN = { layer: L.metal, color: 0x6a6460, rust: 1.2 }
  /** Slack rope between two points. */
  const rope = (a, c, sag, r = 0.03, o = ROPE, n = 9) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t]) } D.path(pts, r, 6, o) }

  // --- boundary: precast panels between posts, steel fence on top --------------------------
  /** Runs along local +x from 0 to len; the arena is on local +z. */
  const wallRun = (x, z, yaw, len, gate) => K.at(x, 0, z, yaw, () => {
    const n = Math.round(len / 3), w = len / n
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * w, g = gate && Math.abs(cx - gate) < 2.9
      if (g) { // sliding steel gate
        D.box(cx, 1.45, -0.02, w - 0.1, 2.7, 0.08, { color: 0x4a5c5e, rust: 0.8 }); for (let k = 0; k < 9; k++) D.box(cx - w / 2 + 0.2 + k * (w - 0.4) / 8, 1.45, 0.05, 0.05, 2.6, 0.06, { color: 0x54686a, rust: 0.7, ...flat }); for (const y of [0.18, 1.45, 2.74]) D.box(cx, y, 0.06, w - 0.02, 0.12, 0.1, { color: 0x4a5c5e, rust: 0.8 })
        continue
      }
      for (let k = 0; k < 3; k++) rng(); P.rooms.slabs(cx, w - 0.24) // as many numbers as the first version took
    }
    for (let i = 0; i <= n; i++) { D.box(i * w, 1.56, 0.03, 0.26, 3.12, 0.32, { layer: L.cast, color: vary(0xaaa396, 0.05), bevel: 0.03 }); D.box(i * w, 3.13, 0.03, 0.32, 0.07, 0.38, { layer: L.cast, color: 0xb8b2a6, bevel: 0.02 }) }
    S.box(len / 2, 1.5, 0, len, 3, 0.1, flat)
    // palisade fence
    for (const y of [3.35, 4.25]) D.box(len / 2, y, -0.04, len, 0.05, 0.05, { layer: L.metal, color: 0x8f9592, rust: 0.7, ...flat })
    const m = Math.round(len / 0.19); for (let i = 0; i <= m; i++) { const px = i * len / m; D.box(px, 3.8, 0, 0.066, 1.28, 0.012, { layer: L.metal, color: 0x969c98, rust: 0.6, ...flat }) }
    for (let i = 0; i <= n; i++) { D.box(i * w, 3.8, -0.09, 0.07, 1.4, 0.07, { layer: L.metal, color: 0x858b88, rust: 0.7, ...flat }); D.beam([i * w, 4.45, -0.09], [i * w, 4.85, 0.22], 0.04, 0.04, { layer: L.metal, color: 0x858b88, rust: 0.8, ...flat }) }
    P.rooms.wire(len)
  })
  P.wallRun = wallRun
  P.perimeter = () => {
    const top = 14, dz = Q - N
    for (const s of [-1, 1]) K.col(s * (X + 0.4), 1.5, (N + Q) / 2, 0.4, 3, dz + 1, 'concrete', { climb: false })
    for (const s of [-1, 1]) K.ghost(s * (X + 0.2), top / 2, (N + Q) / 2, 0.4, top, dz + 1, { climb: false })
    wallRun(-X - 0.3, Q, Math.PI / 2, dz + 0.3, 20.6); wallRun(X + 0.3, N - 0.3, -Math.PI / 2, dz + 0.3, 24)
    for (const [s, z] of [[-1, -15], [-1, 7.4], [1, -15], [1, 8.6]]) P.wallLamp(s * (X + 0.14), 2.75, z, -s * Math.PI / 2, SOD, 13)
    sign(D, 'speed', -X - 0.06, 1.9, 3.4, 0.6, Math.PI / 2); sign(D, 'gate', X + 0.06, 2.2, 3.6, 1.5, -Math.PI / 2); sign(D, 'hats', X + 0.06, 1.7, -5, 0.8, -Math.PI / 2); sign(D, 'noentry', -14.5, 1.8, N + 0.09, 0.8); sign(D, 'hats', 14.6, 1.8, N + 0.09, 0.8); sign(D, 'danger', -X - 0.06, 1.8, -6.2, 0.7, Math.PI / 2)
    // pipe rack along the north wall
    for (const [y, r, c] of [[2.35, 0.085, 0x8a8f8c], [2.1, 0.055, 0x7c2f24], [1.95, 0.035, 0x9a9c98]]) D.path([[-34.6, y, N - 0.05], [-3.2, y, N - 0.05]], r, 8, { color: c, rust: 0.7 })
    for (let x = -34; x < -3; x += 3) D.box(x, 2.15, N - 0.1, 0.06, 0.6, 0.2, { color: 0x50585a, rust: 0.6, ...flat })
  }

  // --- quay edge --------------------------------------------------------------------------------
  P.bollard = () => { // mooring bollard, 0.72 m high
    D.lathe(0, 0, 0, [[0.34, 0], [0.34, 0.03], [0.31, 0.05], [0.21, 0.08], [0.17, 0.16], [0.155, 0.36], [0.18, 0.5], [0.255, 0.58], [0.28, 0.64], [0.25, 0.7], [0.15, 0.72], [0, 0.725]], 20, { color: 0x33363a, rust: 0.9 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; D.cyl(Math.cos(a) * 0.28, 0.03, Math.sin(a) * 0.28, 0.025, 0.035, 6, { layer: L.metal, rust: 1.2 }) }
    D.lathe(0, 0.38, 0, [[0.157, 0], [0.163, 0.02], [0.186, 0.11]], 20, { color: 0xb02630, rust: 0.9 }); S.cyl(0, 0, 0, 0.24, 0.7, 8, { bevel: 0 })
  }
  P.gangs = [-30, -14, 14, 30]
  P.quayEdge = () => {
    const w = 1.9, cuts = [-X, ...P.gangs.flatMap((g) => [g - w / 2, g + w / 2]), X], foot = 15.9, end = B.z0 + 0.4
    for (let i = 0; i < cuts.length; i += 2) {
      const a = cuts[i], b = cuts[i + 1], len = b - a, n = Math.max(1, Math.round(len / 4))
      K.col((a + b) / 2, 0.16, Q - 0.2, len, 0.32, 0.4, 'concrete', { minimap: false }); P.ghostGap(a, b, Q - 0.1, 13); S.box((a + b) / 2, 0.16, Q - 0.2, len, 0.3, 0.38, flat)
      for (let k = 0; k < n; k++) { const cx = a + (k + 0.5) * len / n; D.box(cx, 0.155, Q - 0.2, len / n - 0.02, 0.31, 0.4, { layer: L.concrete, color: vary(0xc0b9aa, 0.06), bevel: 0.035 }); for (let q = 0; q < 4; q++) if ((q + k) % 2 === 0) { const u = cx - len / n / 2 + (q + 0.5) * len / n / 4; D.box(u, 0.159, Q - 0.2, len / n / 4 - 0.02, 0.312, 0.404, { color: 0xa3202a, rust: 0.25, rough: 0.2, bevel: 0.035 }) } }
    }
    for (const s of [-1, 1]) D.box(s * (X + 160.5), 0.155, Q - 0.2, 320, 0.31, 0.4, { layer: L.concrete, color: 0xc0b9aa, bevel: 0.035 })
    // face of the quay: stained concrete, fender tubes and ladders
    V.box(0, -1.6, Q - 0.35, 700, 3.19, 0.62, { layer: L.concrete, color: 0x9a9486, uv: 0.6, bevel: 0 }); V.box(0, -0.13, Q - 0.03, 700, 0.26, 0.1, { layer: L.concrete, color: 0xb5ae9f, bevel: 0.02 })
    for (let x = -42.9; x < 44; x += 6.6) D.at(x, -0.72, Q + 0.2, 0, (b) => { b.push(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); b.lathe(0, -0.7, 0, [[0.1, 0], [0.24, 0], [0.24, 1.4], [0.1, 1.4]], 12, { layer: L.rubber, color: 0x2c2b29 }); b.pop(); for (const s of [-0.75, 0.75]) b.path([[s, 0, 0], [s * 1.05, 0.5, -0.12]], 0.02, 5, CHAIN) })
    for (const x of [-25.5, 21.5, 4.2]) for (const s of [-0.22, 0.22]) { D.tube([x + s, 0.02, Q + 0.09], [x + s, -2, Q + 0.09], 0.024, 6, { color: 0xa3202a, rust: 1 }); if (s > 0) for (let y = -1.8; y < 0; y += 0.3) D.tube([x - 0.22, y, Q + 0.09], [x + 0.22, y, Q + 0.09], 0.014, 5, { color: 0xa3202a, rust: 1.1 }) }
    // bollards and mooring lines
    for (let x = -37.5; x <= 37.5; x += 7.5) if (Math.min(...P.gangs.map((g) => Math.abs(g - x))) > 1.6) K.at(x, 0, Q - 0.9, rng() * 6, () => { K.col(0, 0.36, 0, 0.5, 0.72, 0.5, 'metal'); P.bollard() })
    const bow = [[-37.5, -34, 21.7], [37.5, 34, 21.7], [-22.5, -26.5, B.z0], [22.5, 26.5, B.z0], [-7.5, -3.5, B.z0], [7.5, 3.5, B.z0]]
    for (const [bx, tx, tz] of bow) { rope([bx, 0.5, Q - 0.7], [bx + Math.sign(tx - bx) * 0.15, 0.34, Q], 0.02, 0.028, ROPE, 2); rope([bx + Math.sign(tx - bx) * 0.15, 0.34, Q], [tx, B.y + 0.12, tz], 0.12); D.at(bx, 0.36, Q - 0.9, 0, (b) => { for (const y of [0, 0.055, 0.11]) b.geom(new THREE.TorusGeometry(0.185, 0.028, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0), ROPE) }) }
    // coils of rope, life buoys
    for (const [x, z] of [[-27.6, 17.6], [11.3, 17.8], [27.4, 17.9]]) K.at(x, 0, z, 0, () => { for (let i = 0; i < 5; i++) D.geom(new THREE.TorusGeometry(0.34 - (i % 2) * 0.05, 0.035, 6, 20).rotateX(Math.PI / 2).translate(rng.range(-0.02, 0.02), 0.035 + i * 0.058, rng.range(-0.02, 0.02)), ROPE); K.col(0, 0.15, 0, 0.6, 0.3, 0.6, 'dirt', { minimap: false, hit: full(2, 60) }) })
    for (const x of [-10.6, 24.6]) K.at(x, 0, Q - 0.75, Math.PI, () => { K.col(0, 0.8, 0, 0.12, 1.6, 0.12, 'metal', { minimap: false }); V.box(0, 0.85, 0, 0.09, 1.7, 0.09, { color: 0xb8b5a8 }); D.box(0, 1.35, 0.06, 0.78, 0.78, 0.05, { color: 0x9a2a1c, rust: 0.2 }); buoy(D, 0, 1.35, 0.12, 0) })
    for (const x of P.gangs) {
      K.ramp([x, 0, foot], [x, B.y + 0.02, end], w, 0.12, 'metal', (on) => [on.along(-0.03, 0, w - 0.06, 0.05, steel(3)), ...[-1, 1].map((s) => on.along(0, s * (w / 2 - 0.03), 0.06, 0.2, HIT.guard))]); const a = [0.02, foot], e = [B.y + 0.03, end], n = 16
      V.beam([x, a[0] - 0.05, a[1]], [x, e[0] - 0.05, e[1]], w - 0.06, 0.05, { layer: L.metal, color: 0xa4a8a6, rust: 0.4 }); for (let i = 1; i < n; i++) { const t = i / n; D.box(x, a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, w - 0.14, 0.03, 0.035, { layer: L.wood, color: 0xa99a7c, ...flat }) }
      for (const s of [-1, 1]) { V.beam([x + s * (w / 2 - 0.03), a[0], a[1]], [x + s * (w / 2 - 0.03), e[0], e[1]], 0.06, 0.2, { layer: L.metal, color: 0x9ea2a0, rust: 0.4, bevel: 0.01 }); P.railing([x + s * (w / 2 - 0.03), a[0] + 0.06, a[1]], [x + s * (w / 2 - 0.03), e[0] + 0.06, e[1]], { kick: false, color: { layer: L.metal, color: 0xb4b8b6, rust: 0.4 } }); K.rail(x + s * (w / 2 + 0.03), 5, 19.1, 0.06, 10, 2.9) }
      D.tube([x - w / 2, 0.06, foot - 0.02], [x + w / 2, 0.06, foot - 0.02], 0.05, 8, { layer: L.rubber, color: 0x222222 })
    }
  }
  const buoy = (b, x, y, z, yaw) => b.at(x, y, z, yaw, (q) => { q.geom(new THREE.TorusGeometry(0.27, 0.065, 8, 22), { layer: L.rubber, color: 0xe0541c, rough: -0.2 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; q.push(new THREE.Matrix4().makeRotationZ(a)); q.geom(new THREE.TorusGeometry(0.27, 0.068, 8, 4, 0.4), { layer: L.rubber, color: 0xe4e0d4, rough: -0.2 }); q.pop() } })

  P.lampPole = (x, z, y, h) => K.at(x, y, z, 0, () => { K.col(0, h / 2, 0, 0.12, h, 0.12, 'metal', { minimap: false }); V.tube([0, 0, 0], [0, h, 0], 0.05, 8, { layer: L.metal, color: 0x9a9c98, rust: 0.8 }); P.flood(0.2, h, 0, Math.PI / 2, 0.8, SOD, 8); K.lamp(0.3, h - 0.3, 0, SOD, 40, { size: 2 }) })

  // --- ship-to-shore crane --------------------------------------------------------------------------
  /** Portal crane standing on z0..z1 with a boom over the water. b: builder; fine: near enough to see bolts. */
  P.sts = (b, cx, z0, z1, { color = 0x2a5a9a, label = 'qc1', raised = false, fine = true, out = 34, s = 1, side = -1 } = {}) => {
    const c = { color, rust: 0.55, bevel: fine ? 0.03 : 0, noBevel: !fine }, dk = { color: 0x3a4248, rust: 0.6, ...(fine ? {} : flat) }, thin = { color, rust: 0.5, ...flat }, w = 4.2 * s, T = 17 * s, d = z1 - z0
    const legs = [[-w, z0], [w, z0], [-w, z1], [w, z1]].map(([x, z]) => [cx + x, z])
    for (const [x, z] of legs) {
      b.box(x, (T + 1.2) / 2, z, 0.88 * s, T - 1.2, 0.68 * s, c)
      if (fine) { // wheel trucks on the rail
        D.box(x, 0.98, z, 1.9, 0.44, 0.7, { color: 0xc9981c, rust: 0.7, bevel: 0.06 }); for (const k of [-0.5, 0.5]) { D.box(x + k, 0.56, z, 0.86, 0.5, 0.86, { color: 0xc9981c, rust: 0.8, bevel: 0.08 }); D.at(x + k, 0.26, z, 0, (q) => { q.push(new THREE.Matrix4().makeRotationX(Math.PI / 2)); q.cyl(0, -0.4, 0, 0.26, 0.8, 16, { layer: L.metal, color: 0x6a6866, rust: 0.8 }); q.pop() }) } for (const k of [-1, 1]) { D.box(x + k * 0.99, 0.62, z, 0.12, 0.3, 0.4, { layer: L.rubber, color: 0x222222 }); sign(D, 'hazard', x, 0.98, z + k * 0.352, 1.7, k > 0 ? 0 : Math.PI, 0xe0e0e0, 0.24) }
        S.box(x, 0.6, z, 1.85, 1.15, 0.8, flat)
      }
    }
    const beam = (a, e, bw, bh, o = c) => b.beam(a, e, bw, bh, o)
    for (const z of [z0, z1]) { beam([cx - w, 5.2 * s, z], [cx + w, 5.2 * s, z], 0.6, 0.9 * s); beam([cx - w, T - 0.6, z], [cx + w, T - 0.6, z], 0.7, 1.2 * s) }
    for (const k of [-1, 1]) { const x = cx + k * w; beam([x, 5.2 * s, z0], [x, 5.2 * s, z1], 0.5, 0.8 * s); beam([x, 5.6 * s, z0], [x, T - 1.2, z1], 0.34, 0.34); beam([x, T - 0.5, z0], [x, T - 0.5, z1], 0.5, 1 * s) }
    // boom girders
    const gy = T + 0.9 * s, back = z0 - 9 * s, hinge = z1 + 1.5, tip = z1 + out * s, ax = T + 10 * s, girder = [cx - 1.5 * s, cx + 1.5 * s], ang = raised ? 1.2 : 0, end = (l) => [hinge + (l - 0) * Math.cos(ang), gy + l * Math.sin(ang)], L2 = tip - hinge
    for (const x of girder) {
      beam([x, gy, back], [x, gy, hinge], 0.55 * s, 1.25 * s); const [ez, ey] = end(L2); beam([x, gy, hinge], [x, ey, ez], 0.5 * s, 1.1 * s)
      // A-frame and stays
      beam([x + (x < cx ? -1.2 : 1.2) * s, T, z1], [x, ax, z1 - 1], 0.4 * s, 0.4 * s); beam([x, ax, z1 - 1], [x, gy + 0.6, z0 - 1], 0.3 * s, 0.3 * s)
      for (const l of raised ? [] : [0.42, 0.94]) { const [sz, sy] = end(L2 * l); beam([x, ax, z1 - 1], [x, sy + 0.6, sz], 0.12 * s, 0.12 * s, thin) }
      if (raised) { const [sz, sy] = end(L2 * 0.6); beam([x, ax, z1 - 1], [x, sy, sz], 0.12 * s, 0.12 * s, thin) }
      beam([x, ax, z1 - 1], [x, gy + 0.6, back + 1], 0.14 * s, 0.14 * s, thin)
    }
    beam([girder[0], ax, z1 - 1], [girder[1], ax, z1 - 1], 0.4, 0.5); const nb = 9; for (let i = 0; i <= nb; i++) { const [ez, ey] = end(L2 * i / nb); beam([girder[0], ey, ez], [girder[1], ey, ez], 0.3 * s, 0.4 * s) } for (let z = back; z < hinge; z += 4) beam([girder[0], gy, z], [girder[1], gy, z], 0.3 * s, 0.4 * s)
    // machinery house
    b.box(cx, gy + 2.2 * s, z0 - 3.4 * s, 5.4 * s, 3 * s, 6.4 * s, { layer: L.clad, color: 0xb9b6a6, rust: 0.5, uv: 0.8, bevel: fine ? 0.05 : 0, noBevel: !fine }); b.box(cx, gy + 3.8 * s, z0 - 3.4 * s, 5.8 * s, 0.16, 6.8 * s, dk)
    for (const k of [-1, 1]) sign(fine ? D : b, label, cx + k * 2.72 * s, gy + 2.3 * s, z0 - 3.4 * s, 3.6 * s, k * Math.PI / 2, 0x20303c); sign(fine ? D : b, label, cx, 5.2 * s, z0 - 0.32, 1.7 * s, Math.PI, 0xe4e0d0); sign(fine ? D : b, label, cx, 5.2 * s, z1 + 0.32, 1.7 * s, 0, 0xe4e0d0)
    // walkway along the boom
    if (!raised) { const wx = cx + 2.3 * s; beam([wx, gy + 0.2, back], [wx, gy + 0.2, tip], 0.8, 0.06, dk); for (const h of [0.6, 1.1]) beam([wx + 0.4, gy + 0.2 + h, back], [wx + 0.4, gy + 0.2 + h, tip], 0.04, 0.04, { ...thin, color: 0xa3202a }); for (let z = back; z < tip; z += 2) beam([wx + 0.4, gy + 0.2, z], [wx + 0.4, gy + 1.3, z], 0.04, 0.04, { ...thin, color: 0xa3202a }) }
    // stair tower up one leg
    const sx = cx + side * (w + 0.95 * s); for (let i = 0; i < 6; i++) { const y0 = 1.2 + i * 2.6 * s, a = i % 2; beam([sx, y0, z1 - (a ? 0.4 : 3.6)], [sx, y0 + 2.6 * s, z1 - (a ? 3.6 : 0.4)], 0.7, 0.08, dk); for (const k of [-0.36, 0.36]) beam([sx + k, y0 + 1, z1 - (a ? 0.4 : 3.6)], [sx + k, y0 + 2.6 * s + 1, z1 - (a ? 3.6 : 0.4)], 0.04, 0.04, { ...thin, color: 0xa3202a }); b.box(sx, y0 + 2.6 * s, z1 - (a ? 3.9 : 0.1), 0.9, 0.06, 0.9, { ...dk, ...flat }) } for (const q of [z1 - 0.1, z1 - 3.9]) beam([sx - 0.42, 1.2, q], [sx - 0.42, T, q], 0.1, 0.1, thin); if (fine) { K.col(sx, 0.6, z1 - 2, 0.8, 1.2, 4.4, 'metal'); D.box(sx, 0.6, z1 - 2, 0.8, 1.18, 4.4, { ...c, color: 0x6d7478, bevel: 0.03 }); S.box(sx, 0.6, z1 - 2, 0.8, 1.18, 4.4, flat); sign(D, 'noentry', sx + side * 0.41, 0.75, z1 - 2, 0.6, side * Math.PI / 2) }
    // trolley, cab, ropes and spreader
    if (!raised) {
      const tz = z1 + out * 0.24 * s, py = gy - 0.8 * s; b.box(cx, py, tz, 3.8 * s, 0.4, 3.2 * s, dk); b.box(cx + 1.7 * s, py - 1.5 * s, tz - 2.6 * s, 1.5 * s, 2.0 * s, 1.9 * s, { color: 0xd6d2c4, rust: 0.4, bevel: fine ? 0.08 : 0, noBevel: !fine }); b.box(cx + 1.7 * s, py - 1.5 * s, tz - 2.55 * s, 1.54 * s, 1.0 * s, 1.94 * s, { color: 0x141c22, rough: -0.35, metal: 0.5, rust: 0, bevel: 0.03 })
      const hy = 8.4 * s; for (const kx of [-1, 1]) for (const kz of [-1, 1]) b.tube([cx + kx * 1.1, py, tz + kz * 0.7], [cx + kx * 0.8, hy + 1.2, tz + kz * 0.6], 0.022, 4, { layer: L.metal, color: 0x555555 })
      b.box(cx, hy + 1.1, tz, 2.4, 0.35, 1.5, { color: 0xc9981c, rust: 0.5 }); b.box(cx, hy + 0.7, tz, 6.0, 0.28, 0.9, { color: 0xc9981c, rust: 0.5 }); for (const kx of [-1, 1]) b.box(cx + kx * 2.95, hy + 0.66, tz, 0.2, 0.26, 2.4, { color: 0xc9981c, rust: 0.5 })
      K.containers.push({ x: cx, y: hy - 2.07, z: tz, yaw: 0, len: 6.06, open: false, seed: rng(), far: !fine }); P.hang = [cx, hy - 2.07, tz]
    }
    // lights
    const lamp = (x, y, z, col, g, size) => { b.box(x, y, z, 0.22, 0.22, 0.22, { layer: L.glow, color: col, glow: g, ...flat }); K.lamp(x, y, z, new THREE.Color(col).toArray(), 0, { size }) }
    lamp(cx, ax + 0.6, z1 - 1, 0xff1c08, 6, 2.2); const [lz, ly] = end(L2); lamp(cx, ly + 0.9, lz, 0xff1c08, 6, 2); for (const x of girder) for (const z of [z0 + 2, z1 - 2]) lamp(x, gy - 0.8, z, 0xffb060, 9, 2.6)
  }
  P.craneQuay = (cx, { z0, z1, ...look }) => {
    for (const x of [cx - 4.2, cx + 4.2]) for (const z of [z0, z1]) { K.col(x, 0.6, z, 1.9, 1.2, 0.9, 'metal'); K.col(x, 7, z, 0.9, 12, 0.7, 'metal', { minimap: false }) }
    for (const z of [z0, z1]) K.col(cx, 5.2, z, 8.4, 0.9, 0.6, 'metal', { minimap: false })
    P.sts(V, cx, z0, z1, look); K.lamp(cx, 15.6, (z0 + z1) / 2, SOD, 260, { halo: 0 })
  }
}
