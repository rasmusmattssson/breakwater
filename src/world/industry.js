import * as THREE from 'three'
import { L } from './geo.js'
import { ARENA, VILLAGE } from './const.js'
import { MODELS } from '../shared/models.js'
import { shard, limb, log } from './stone.js'
import { createRng } from '../core/rng.js'
import { installWorks, FRAME, BOARD } from './works.js'
import { installRooms } from './rooms.js'
import { HIT, wood, desk, wagon } from './hits.js'

// What came with the bigger map: ladders, ziplines, the fence with the blown-open gate, the rail siding, watchtowers,
// the harbour office (west), the tank farm (east), log and pipe piles, and the platforms on the quay cranes.
const flat = { noBevel: true, bevel: 0 }, H = Math.PI / 2, WARM = [1, 0.78, 0.52], SOD = [1, 0.52, 0.17]

export function installIndustry(K, P) {
  const { V, D, S, block, sign, vary } = P, { rng } = K, STEEL = { color: 0x5a6468, rust: 0.5 }, YEL = { color: 0xc9981c, rust: 0.4 }, PLATE = { color: 0x6c7476, rust: 0.8, layer: L.metal }
  const both = (fn) => { fn(-1); fn(1) }, film = !!MODELS.portGate?.scene, vary2 = (R, hex, k = 0.08) => new THREE.Color(hex).multiplyScalar(1 + R.range(-k, k)).getHex(); let lumps = 0, piles = 0, huts = 0; const W = P.works = installWorks(K, P), M = P.rooms = installRooms(K, P), burn = (n) => { for (let i = 0; i < n; i++) rng() } // the first version took so many numbers here

  // --- ways up and down ------------------------------------------------------------------------------------
  /** Ladder on a wall. x, y, z: middle of the wall at the foot; yaw: the way you face while climbing; h: up to the floor above. */
  P.ladder = (x, y, z, yaw, h) => {
    const f = [-Math.sin(yaw), -Math.cos(yaw)], at = (d, dy) => new THREE.Vector3(x + f[0] * d, y + dy, z + f[1] * d); K.hooks.ladders.push({ bottom: at(-0.55, 0), top: at(0.62, h), yaw })
    K.at(x, y, z, yaw, () => { // local -z is towards the wall
      K.col(0, (h - 0.03) / 2, 0.06, 0.5, h - 0.03, 0.05, 'metal', { blocksBullets: false, blocksSight: false, minimap: false, climb: false })
      for (const s of [-1, 1]) { V.tube([s * 0.24, 0, 0.085], [s * 0.24, h + 1, 0.085], 0.024, 6, YEL); D.tube([s * 0.24, h + 1, 0.085], [s * 0.24, h + 1, -0.45], 0.022, 6, YEL); D.tube([s * 0.24, h + 1, -0.45], [s * 0.24, h, -0.45], 0.022, 6, YEL) }
      for (let r = 0.3; r < h + 0.05; r += 0.3) D.tube([-0.24, r, 0.085], [0.24, r, 0.085], 0.015, 5, { layer: L.metal, color: 0xa8adb0, rust: 0.5 })
    })
  }
  /** Zipline between two points, about 2.2 m above the floor at both ends; fa, fb: height of the floor there. Only the posts: src/fx/ziplines.js draws cable and handles. */
  P.zipline = (a, b, fa, fb) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), dir = to.clone().sub(from).setY(0).normalize(); K.hooks.ziplines.push({ from, to })
    for (const [p, f, s] of [[from, fa, -0.5], [to, fb, 0.5]]) { const x = p.x + dir.x * s, z = p.z + dir.z * s; K.col(x, f + 1.2, z, 0.14, 2.4, 0.14, 'metal', { minimap: false }); V.box(x, f + 1.2, z, 0.12, 2.4, 0.12, { layer: L.plate, color: 0xb88a1c, rust: 0.9, bevel: 0.01 }); V.tube([p.x, p.y, p.z], [x, p.y + 0.08, z], 0.018, 5, { layer: L.metal, color: 0x3a3d40 }); V.beam([x, f + 1.2, z], [x + dir.x * s * 1.6, f, z + dir.z * s * 1.6], 0.07, 0.07, { layer: L.plate, color: 0xb88a1c, rust: 0.9 }) }
  }
  /** Invisible wall along x from a to b at depth z, with a window above 4 m where a zipline goes through. */
  P.ghostGap = (a, b, z, top) => {
    const holes = P.zips.filter(([p, q]) => (p[2] - z) * (q[2] - z) < 0).map(([p, q]) => p[0] + (q[0] - p[0]) * (z - p[2]) / (q[2] - p[2])).map((x) => [Math.max(a, x - 1.3), Math.min(b, x + 1.3)]).filter(([p, q]) => q > p).sort((p, q) => p[0] - q[0])
    const put = (p, q, y0) => { if (q - p > 0.02) K.ghost((p + q) / 2, (y0 + top) / 2, z, q - p, top - y0, 0.2, { climb: false }) }
    let x = a; for (const [p, q] of holes) { put(x, p, -1); K.ghost((p + q) / 2, 1.5, z, q - p, 5, 0.2, { climb: false }); x = q } put(x, b, -1)
  }
  P.zips = [-1, 1].map((s) => [[s * 20.6, 7.85, 17], [s * 18.5, 4.4, 26]])
  const rail = (a, c, y, h = 1.05, look) => { K.rail((a[0] + c[0]) / 2, y + h / 2, (a[1] + c[1]) / 2, Math.max(0.06, Math.abs(c[0] - a[0])), h, Math.max(0.06, Math.abs(c[1] - a[1]))); P.railing([a[0], y, a[1]], [c[0], y, c[1]], { kick: false, gap: 1.6, ...(look ? { color: look } : {}) }) }
  const floor = (x0, x1, z0, z1, y, t = 0.2, look = PLATE, surf = 'metal') => { K.col((x0 + x1) / 2, y - t / 2, (z0 + z1) / 2, x1 - x0, t, z1 - z0, surf, { minimap: false, hit: surf === 'metal' ? HIT.walk : surf === 'wood' ? wood(8) : null }); V.box((x0 + x1) / 2, y - t / 2, (z0 + z1) / 2, x1 - x0, t, z1 - z0, { ...look, bevel: 0.01 }) }
  const panel = (axis, at, from, to, y0, h, openings = [], look = STEEL, t = 0.1, surf = 'metal') => K.wall({ axis, at, from, to, y0, h, t, openings, surf, hit: surf === 'metal' ? HIT.guard : surf === 'wood' ? wood(4.2) : null, minimap: y0 < 1, piece: typeof look === 'function' ? look : (a, b, lo, hi) => { if (!look) return; const m = (a + b) / 2, y = (lo + hi) / 2; V.box(...(axis === 'x' ? [m, y, at, b - a, hi - lo, t] : [at, y, m, t, hi - lo, b - a]), { ...look, bevel: 0.01 }) } })

  // --- platform on the portal of a quay crane, with the zipline to the ship ------------------------------------
  P.cranePlatform = (cx, s) => {
    const y = 5.65, a = 15.2, b = 17.12, w = 3.4
    floor(cx - w, cx + w, a, b, y, 0.16, { layer: L.plate, color: 0x6f7d84, rust: 0.95, seam: 2.5 }); for (const k of [-1, 1]) V.beam([cx + k * 2.6, y - 0.16, a + 0.1], [cx + k * 2.6, y - 1.0, 17.2], 0.12, 0.16, STEEL)
    for (const k of [-1, 1]) { panel('x', a + 0.05, k > 0 ? cx + 0.45 : cx - w, k > 0 ? cx + w : cx - 0.45, y, 1.0, [], null); K.at(cx + k * (0.45 + w) / 2, y, a + 0.05, 0, () => W.guard(w - 0.45)); panel('z', cx + k * (w - 0.05), a + 0.1, 17.6, y, 1.0, [], null); K.at(cx + k * (w - 0.05), y, (a + 17.7) / 2, H, () => W.guard(17.5 - a, 0x7c8688, -k)); rail([cx + (k > 0 ? 0.7 : -w), 17.62], [cx + (k > 0 ? w : -0.7), 17.62], y) }
    P.ladder(cx, 0, a, Math.PI, y); const z = P.zips[s < 0 ? 0 : 1]; P.zipline(z[0], z[1], y, 2.2)
  }

  // --- the fence towards the woods, with the gate that was blown open in the film ----------------------------------
  P.fence = () => {
    const F = ARENA.fence, X = ARENA.x, G = 4.5, runs = [[-X - 0.3, -33.6], [-30.4, -8.4], [8.4, 30.4], [33.6, X + 0.3]]
    for (const [a, b] of runs) { K.col((a + b) / 2, 1.55, F, b - a, 3.1, 0.3, 'concrete', { climb: false }); K.rail((a + b) / 2, 4, F, b - a, 1.9, 0.12, { climb: false }); P.wallRun(a, F, 0, b - a) }
    both((s) => {
      block(s * 6.45, 2.5, F, 4, 5, 1.1, 'concrete'); if (film && s > 0) K.things.push({ kind: 'gate', at: new THREE.Matrix4() }); if (!film) { D.box(s * 6.45, 2.5, F, 3.98, 5, 1.08, { layer: L.cast, color: 0xaaa396, bevel: 0.06 }); D.box(s * 6.45, 5.08, F, 4.3, 0.22, 1.4, { layer: L.cast, color: 0x8e887c, bevel: 0.04 }) } sign(D, 'hazard', s * (G + 0.55), 1.4, F + 0.56, 1.1, 0, 0xe0e0e0); P.wallLamp(s * 6.4, 3.6, F + 0.57, 0, SOD, 20); P.wallLamp(s * 6.4, 3.6, F - 0.57, Math.PI, SOD, 20)
      // torn steel leaves of the gate: one leans on its pillar, one lies in the way
      const leaf = film ? S : V; leaf.at(s * (G + 0.2), 1.75, F + s * 1.3, s * 0.5, (b) => b.box(0, 0, 0, 0.12, 3.4, 2.1, { color: 0x4a5c5e, rust: 1 }), 0, s * 0.2); K.at(s * (G + 0.2), 0, F + s * 1.3, s * 0.5, () => K.col(0, 1.7, 0, 0.5, 3.4, 2.1, 'metal', { hit: [{ at: [0, 0.05, 0], size: [0.12, 3.4, 2.1], rot: [0, 0, s * 0.2], hit: HIT.leaf }] }))
      P.rubble(s * 2.7, F + s * (VILLAGE ? 0 : 0.4), 1.5, 0.9, 1.1, s * 0.4); P.rubble(s * 5.6, -29.9, 1.7, 1.25, 1.3, -s * 0.3, 0); P.rubble(s * 3.5, -36.9, 1.4, 0.85, 1.2, s * 0.7)
      // broken panels lie beside the two small gaps
      for (const k of [-1, 1]) block(s * 32 + k * 1.75, 1.4, F, 0.34, 2.8, 0.42, 'concrete'), D.box(s * 32 + k * 1.75, 1.4, F, 0.34, 2.8, 0.44, { layer: L.cast, color: 0xaaa396, bevel: 0.05 })
      P.rubble(s * 29.3, -34.4, 1.6, 0.7, 1.0, 0.5); P.rubble(s * 34.6, -31.6, 1.5, 0.95, 1.1, -0.4)
      for (const x of [13, 26, 40]) P.wallLamp(s * x, 2.75, F + 0.17, 0, SOD, 15)
    })
  }
  /** Lump of broken concrete with bent bars. */
  P.rubble = (x, z, w, h, d, yaw = 0, bars = 5) => K.at(x, 0, z, yaw, () => {
    block(0, h / 2, 0, w, h, d, 'concrete'); for (let i = 0; i < 28; i++) rng() // as many numbers as the first version took
    const id = lumps++, R = createRng(2200 + id), a = shard(w * 1.04, h * 1.04, d * 1.04, 2300 + id * 7), o = { layer: L.cast, color: vary2(R, 0xbcb8b0), rust: 0, seam: 1 }, bar = { layer: L.metal, color: 0x6a4630, rust: 1.2 }
    D.lod(15, (b) => b.geom(a.make(6), o), (b) => b.geom(a.make(2), o))
    for (let i = 0; i < 7; i++) { const c = shard(R.range(0.16, 0.46), R.range(0.12, 0.30), R.range(0.14, 0.40), 2900 + id * 9 + i), q = R() * 6.28, m = R.range(0.55, 0.85); D.at(Math.cos(q) * w * m, -0.03, Math.sin(q) * d * m, R() * 6, (b) => b.lod(13, (e) => e.geom(c.make(2), { ...o, color: vary2(R, 0xb0aca4) }), (e) => e.geom(c.make(1), o), 0.4), R.range(-0.4, 0.4), R.range(-0.4, 0.4)) }
    for (let i = 0; i < bars; i++) { const u = R.range(-0.4, 0.4) * w, v = R.range(-0.3, 0.3) * d, l = R.range(0.3, 0.6), k = R.range(-0.35, 0.35), e = R.range(-0.35, 0.35); limb(D, [[u, h * 0.7, v], [u + k * 0.15, h + l * 0.4, v + e * 0.15], [u + k * 0.6, h + l * 0.8, v + e * 0.6], [u + k * 1.3, h + l * 0.95, v + e * 1.3]], 0.011, 0.011, 6, bar) }
  })

  // --- rail siding ----------------------------------------------------------------------------------------------------
  const RZ = -28.4
  P.track = () => {
    burn(55); W.track(ARENA.x, RZ)
  }
  const under = W.under; let wagons = 0
  /** Covered wagon with both doors open: walk up the ramps and through it. */
  P.boxcar = (x, color) => K.at(x, 0, RZ, 0, () => {
    const len = 10.4, w = 2.9, y = 1.05, h = 2.55, X = len / 2, Z = w / 2, dr = 1.15, id = wagons++; under(len)
    K.col(0, y / 2, 0, len, y, w, 'wood', { data: { floor: true }, hit: wagon(len, y, w) }); V.box(0, y - 0.03, 0, len, 0.08, w - 0.06, { layer: L.boards, color: 0x9a8568, rust: 0, grain: 'x', bevel: 0.01 }); K.col(0, y + h + 0.06, 0, len + 0.2, 0.14, w + 0.2, 'metal', { minimap: false, hit: wood(9) }); W.boxcar.roof(len, w, y + h + 0.06)
    for (const s of [-1, 1]) { K.wall({ axis: 'x', at: s * (Z - 0.06), from: -X, to: X, y0: y, h, t: 0.12, openings: [{ from: -dr, to: dr, y0: y, y1: y + h }], surf: 'wood', hit: wood(11.6), piece: (a, b) => W.boxcar.side(a, b, s, Z, y, h, color) }); K.wall({ axis: 'z', at: s * (X - 0.06), from: -Z + 0.12, to: Z - 0.12, y0: y, h, t: 0.12, surf: 'wood', hit: wood(11.6), piece: () => W.boxcar.end(s, X, Z, y, h, color) })
      W.boxcar.door(s, Z, y, h, vary(color, 0.2)); K.ramp([0, 0, s * (Z + 1.75)], [0, y, s * (Z - 0.02)], 1.9, 0.16, 'wood', (on) => [on.along(-0.0275, 0, 1.9, 0.055, wood(5.5)), ...[-1, 1].map((k) => on.along(-0.10, k * 0.7, 0.12, 0.10, wood(12)))]); W.boxcar.ramp(s, Z, y)
      const f = s > 0 ? 0 : Math.PI, ink = 0xd8d2c0; W.sign(D, id ? 'wagB' : 'wagA', -s * 3.15, y + 1.62, s * (Z + 0.062), 1.55, f, ink); W.sign(D, 'load', -s * 2.15, y + 0.75, s * (Z + 0.062), 0.62, f, ink); W.sign(D, 'npr', -s * 4.5, y + 1.55, s * (Z + 0.062), 0.62, f, ink); D.box(-s * 4.35, y + 0.78, s * (Z + 0.06), 0.30, 0.22, 0.012, { ...FRAME, ...flat }); sign(D, 'label', -s * 4.35, y + 0.78, s * (Z + 0.068), 0.26, f) }
    P.crate(-3.9, 0.2, 1.1, 0.1, y, true); P.crate(3.9, -0.2, 1.1, -0.1, y, true); P.tubeLamp(0, y + h - 0.10, 0, 'x', 8)
    // goods behind and on the crates, where nobody can stand; lights along the roof
    const R = createRng(4100 + id), G = [0x1b5a3a, 0xb8862c, 0x1d3d6e, 0xd6cab2]; for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) W.sack(D, s * (4.72 + (i % 2) * 0.12), y + (i > 2 ? 0.5 : 0), -0.98 + (i > 2 ? 0.45 : i * 0.86), 1.05, 10 + id * 8 + (s > 0 ? 4 : 0) + i, 0); P.x.gift(D, s * 3.95, y + 1.1, s * -0.02, 0.55, 0.36, 0.42, 0.3 * s, { color: G[(id * 2 + (s > 0 ? 1 : 0)) % 4] }); P.x.gift(D, s * 4.78, y + 0.52, -0.98, 0.34, 0.26, 0.34, 0.7, { color: G[(id + 2) % 4] }); P.x.string([-X + 0.2, y + h - 0.14, s * (Z - 0.2)], [X - 0.2, y + h - 0.14, s * (Z - 0.2)], { sag: 0.06, gap: 0.5, power: 0, size: 0.024 }) }
    for (const s of [-1, 1]) for (const x of [-3.4, -1.9, 1.9, 3.4]) { const q = s * (Z - 0.14); D.box(x, y + 1.05, q, 0.14, 0.05, 0.02, { ...FRAME, ...flat }); D.geom(new THREE.TorusGeometry(0.045, 0.007, 4, 12).translate(x, y + 0.99, q - s * 0.02), { layer: L.metal, color: 0x9a9c9a, rust: 0.8 }) } // rings to lash the load to
  })
  P.flatWagon = (x, tint) => { K.at(x, 0, RZ, 0, () => { under(9.6); K.col(0, 0.52, 0, 9.6, 1.04, 2.6, 'metal', { hit: wagon(9.6, 1.04, 2.6) }); V.box(0, 1.01, 0, 9.6, 0.06, 2.52, { layer: L.boards, color: 0x9a8568, rust: 0, grain: 'z', bevel: 0.01 }); for (const s of [-1, 1]) { D.box(0, 0.98, s * 1.27, 9.6, 0.12, 0.05, { ...FRAME, bevel: 0.006 }); for (let i = 0; i < 9; i++) { const u = -4.5 + i * 1.125; D.box(u, 1.12, s * 1.30, 0.07, 0.42, 0.05, { ...FRAME, color: 0x5a6266, bevel: 0.008 }); D.box(u, 0.95, s * 1.30, 0.13, 0.14, 0.07, { ...FRAME, bevel: 0.008 }) } W.sign(D, 'wagC', 2.6 * s, 0.90, s * 1.245, 1.1, s > 0 ? 0 : Math.PI, 0xd8d2c0) } }); P.container({ x: x - 1.6, y: 1.05, z: RZ, len: 20, tint }); K.at(x + 3.2, 1.05, RZ, 0, () => { block(0, 0.5, 0, 2.2, 1.0, 1.6, 'wood', { hit: HIT.sheeted })
    const c = shard(2.24, 1.03, 1.64, 5201); D.geom(c.make(9), { layer: L.cloth, color: 0x5c6a4c, rust: 0 }); for (const u of [-0.7, 0, 0.7]) limb(D, [[u, 0.0, -0.86], [u, 0.55, -0.85], [u + 0.02, 0.98, -0.66], [u, 1.05, 0], [u - 0.02, 0.98, 0.66], [u, 0.55, 0.85], [u, 0.0, 0.86]], 0.013, 0.013, 5, { layer: L.card, color: 0xc8b48a, rust: 0 }); for (const v of [-0.4, 0.4]) limb(D, [[-1.15, 0, v], [-1.14, 0.6, v], [-0.92, 0.99, v], [0, 1.06, v], [0.92, 0.99, v], [1.14, 0.6, v], [1.15, 0, v]], 0.013, 0.013, 5, { layer: L.card, color: 0xc8b48a, rust: 0 }) }) }
  P.tankWagon = (x) => K.at(x, 0, RZ, 0, () => { const len = 9.6; under(len); K.col(0, 0.52, 0, len, 1.04, 2.6, 'metal', { hit: wagon(len, 1.04, 2.6) }); K.col(0, 2.2, 0, 8.6, 2.3, 1.8, 'metal'); K.col(0, 2.2, 0, 8.4, 1.6, 2.4, 'metal', { minimap: false })
    W.tankCar(len, 0xc6c2b0); for (const s of [-1, 1]) { const f = s > 0 ? 0 : Math.PI; W.sign(D, 'fuelbig', -s * 2.4, 2.45, s * 1.232, 2.0, f, 0x33383a); W.sign(D, 'wagC', s * 2.35, 2.55, s * 1.230, 1.5, f, 0x33383a); W.sign(D, 'load', s * 2.35, 2.08, s * 1.225, 0.55, f, 0x33383a); W.sign(D, 'fuel', s * 0.75, 2.25, s * 1.238, 0.46, f) } })
  P.buffer = (x, s) => { K.at(x, 0, RZ, 0, () => { block(0, 0.65, 0, 0.7, 1.3, 2.3, 'metal'); W.buffer(s) }); W.signal(x + s * 0.12, RZ + 1.0, s) }

  // --- watchtower: sees both the yard and the woods, and is seen from both -------------------------------------------------
  P.watchtower = (x, z, s) => {
    const y = 5.2, r = 1.35; for (const a of [-1, 1]) for (const b of [-1, 1]) K.col(x + a * (r - 0.1), y / 2, z + b * (r - 0.1), 0.2, y, 0.2, 'wood', { minimap: false, hit: HIT.timber })
    K.col(x, y - 0.08, z, 2 * r, 0.16, 2 * r, 'wood', { minimap: false, hit: wood(9) }); panel('x', z - r + 0.05, x - r, x + r, y, 1, [], null, 0.1, 'wood'); panel('x', z + r - 0.05, x - r, x + r, y, 1, [], null, 0.1, 'wood'); panel('z', x - s * (r - 0.05), z - r + 0.1, z + r - 0.1, y, 1, [], null, 0.1, 'wood'); panel('z', x + s * (r - 0.05), z - r + 0.1, z + r - 0.1, y, 1, [{ from: z - 0.45, to: z + 0.45, y0: y, y1: y + 1 }], null, 0.1, 'wood')
    K.col(x, y + 2.42, z, 3.1, 0.16, 3.1, 'wood', { minimap: false, hit: wood(5) }); M.tower(x, z, s, y, r); P.ladder(x + s * r, 0, z, s * H, y); P.flood(x - s * 0.4, y + 2.15, z + r + 0.1, 0, 0.7); K.lamp(x, y + 2.0, z + r + 0.4, SOD, 60, { size: 2 })
  }

  // --- harbour office: two floors and a roof you can fight from ----------------------------------------------------------------
  P.office = () => {
    const x0 = -39.5, x1 = -33.5, z0 = -9.5, z1 = 0.5, F = 3.1, R = 6.2, IN = { layer: L.boards, color: 0x9a8262, rust: 0, grain: 'z' }, TOP = { layer: L.cast, color: 0xb0aa9e }, t = 0.2
    const door = (a, b) => ({ from: a, to: b, y0: 0, y1: 2.35 }), win = (a, b, y) => ({ from: a, to: b, y0: y + 1.0, y1: y + 2.0 }), wall = (axis, at, a, b, y, h, o) => { const out = at > (axis === 'x' ? -4.5 : -36.5) ? 1 : -1; panel(axis, at, a, b, y, h, o, M.wall(axis, at, out, t, y, y + h), t, 'concrete'); for (const q of o) if (q.y0 > y) M.window(axis, at, out, t, q.from, q.to, q.y0, q.y1, { gift: y ? (wins++ % 2 ? 'candles' : 'star') : wins++ % 2 ? 'candles' : '', drape: y ? 0x8a6a48 : 0xb9a67e }) }; let wins = 0
    for (const [y, h] of [[0, F], [F, R - F]]) {
      const low = y === 0
      wall('z', x1 - t / 2, z0, z1, y, h, low ? [door(-2.7, -0.9), win(-6.6, -4.6, y)] : [win(-6.4, -4.6, y), win(-2.8, -1.0, y)]); wall('z', x0 + t / 2, z0, z1, y, h, low ? [door(-8.7, -6.9)] : [win(-8.4, -6.8, y)])
      wall('x', z0 + t / 2, x0 + t, x1 - t, y, h, low ? [win(-37.4, -35.6, y)] : [win(-38.4, -36.8, y)]); wall('x', z1 - t / 2, x0 + t, x1 - t, y, h, low ? [win(-36.4, -34.6, y)] : [win(-37, -35, y)])
    }
    const xa = x0 + t, xb = x1 - t, za = z0 + t, zb = z1 - t, fl = (...a) => floor(...a, 0.2, IN, 'wood') // both floors have a hole where the stairs come up
    fl(-37.6, xb, za, zb, F); fl(xa, -37.6, za, -5.2, F); fl(xa, -37.6, -1.2, zb, F); floor(x0, -35.5, z0, z1, R, 0.2, TOP, 'concrete'); floor(-35.5, x1, z0, -7.0, R, 0.2, TOP, 'concrete'); floor(-35.5, x1, -3.0, z1, R, 0.2, TOP, 'concrete')
    P.stairs([-38.45, 0, -0.3], [-38.45, F, -5.2], 1.65, { rails: [0, 1] }); K.rail(-37.6, 1.5, -3.6, 0.06, 3, 3.2); rail([-37.6, -5.2], [-37.6, -1.2], F); rail([xa, -1.22], [-37.6, -1.22], F)
    P.stairs([-34.55, F, -7.9], [-34.55, R, -3.0], 1.65, { rails: [1, 0] }); K.rail(-35.44, F + 1.5, -4.7, 0.06, 3, 3.2); rail([-35.5, -7.0], [-35.5, -3.0], R); rail([-35.5, -7.02], [x1 - 0.2, -7.02], R)
    for (const [a, b, c, d] of [['x', z0 + 0.1, x0, x1], ['x', z1 - 0.1, x0, x1]]) panel(a, b, c, d, R, 0.95, [], TOP, t, 'concrete'); panel('z', x0 + 0.1, z0 + t, z1 - t, R, 0.95, [], TOP, t, 'concrete'); panel('z', x1 - 0.1, z0 + t, z1 - t, R, 0.95, [{ from: -8.35, to: -7.45, y0: R, y1: R + 0.95 }], TOP, t, 'concrete')
    P.ladder(x1, 0, -7.9, H, R)
    block(-36.4, 0.5, -8.6, 1.8, 1.0, 0.8, 'wood', { hit: desk(1.8, 0.8) }); block(-35.6, F + 0.5, -0.6, 2.2, 1.0, 0.7, 'wood', { hit: desk(2.2, 0.7) }); K.at(-38.5, R, -2.2, 0, () => { block(0, 0.6, 0, 1.6, 1.2, 1.3, 'metal'); W.unit(1.6, 1.2, 1.3, 0x9aa49c) }); K.at(-38.2, R, -7.6, 0, () => { block(0, 0.6, 0, 1.3, 1.2, 1.3, 'metal'); W.unit(1.3, 1.2, 1.3, 0xa8a48e) })
    M.office(x0, x1, z0, z1, F); P.wallLamp(x1 + 0.04, 2.7, -3.35, H, SOD, 18); P.wallLamp(x0 - 0.04, 2.7, -6.4, -H, SOD, 14); W.sign(D, 'dock2', x1 + 0.02, 5.2, -7.4, 1.6, H, 0x35505c)
  }

  // --- tank farm: two tanks with a walkway between their tops -----------------------------------------------------------------------
  P.tankFarm = () => {
    const x = 36.6, r = 3.2, h = 6.2, za = -9.4, zb = -1.2, a = za + r - 0.15, b = zb - r + 0.15
    for (const z of [za, zb]) {
      for (let k = 0; k < 4; k++) K.at(x, 0, z, k * Math.PI / 4, () => K.col(0, h / 2, 0, 2 * r * 0.924, h, 2 * r * 0.383, 'metal', { data: { albedo: [0.3, 0.31, 0.3] } }))
      S.cyl(x, 0, z, r - 0.1, h - 0.1, 14, { bevel: 0, color: 0x9a9d96 }); W.tank(x, z, r, h, z === za ? 0xc2c2b4 : 0x8fa5a2, z === za ? 't24' : 't25', Math.PI, z === za ? -0.62 : 1.1)
      // plates round the top: whoever lies there is hidden, whoever stands is not
      for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4, ex = Math.sin(an), ez = Math.cos(an), inner = z === za ? 1 : -1; if (Math.round(ez * 10) === inner * 10) continue; if (k === 2 && z === za) continue; const lad = k === 6; K.at(x + ex * (r * 0.924 - 0.1), h, z + ez * (r * 0.924 - 0.1), an, () => { for (const [u, w] of lad && z === zb ? [[-0.9, 0.7], [0.9, 0.7]] : [[0, 2.5]]) { K.col(u, 0.5, 0, w, 1, 0.08, 'metal', { minimap: false, hit: HIT.guard }); K.at(u, 0, 0, 0, () => W.guard(w)) } }) }
    }
    floor(x - 1.1, x + 1.1, a, b, h, 0.18); panel('z', x - 1.05, a, b, h, 1.0, [], null); K.at(x - 1.05, h, (a + b) / 2, H, () => W.guard(b - a)); rail([x + 1.07, a + 0.9], [x + 1.07, b], h)
    block(x - 0.4, h + 0.5, za - 0.3, 1.2, 1.0, 1.2, 'metal'); K.at(x - 0.4, h, za - 0.3, 0.0, () => W.unit(1.2, 1.0, 1.2, 0x8e9a94)); block(x - 0.3, h + 0.5, zb + 0.5, 1.2, 1.0, 1.2, 'metal'); K.at(x - 0.3, h, zb + 0.5, 0, () => W.unit(1.2, 1.0, 1.2, 0xa8a48e))
    // stairs on the red side
    const sx = 41, top = [sx, h, za + 0.4], low = [sx, 0, za + 0.4 + 9.7]; P.stairs(low, top, 1.5, { open: true }); floor(x + r * 0.9, sx + 0.8, za - 1.1, za + 0.42, h, 0.18); rail([x + r - 0.1, za - 1.08], [sx + 0.78, za - 1.08], h); rail([sx + 0.78, za - 1.08], [sx + 0.78, za + 0.42], h); rail([x + 2.95, za + 0.44], [x + 2.95, za + 1.2], h); for (const k of [-1, 1]) { K.rail(sx + k * 0.8, 5.35, -6.5, 0.06, 4.9, 4.7); K.rail(sx + k * 0.8, 2.5, -2.7, 0.06, 5, 2.9) }
    for (const z of [za - 1, za + 0.3, -6.3, -2]) V.box(sx + 0.7, (h - 0.2) / 2 * (z < -8 ? 1 : 1 - (z - top[2]) / 9.7), z, 0.12, (h - 0.2) * (z < -8 ? 1 : 1 - (z - top[2]) / 9.7), 0.12, STEEL); K.col(sx, 1.4, -7.7, 1.3, 2.8, 2.6, 'metal'); K.at(sx, 0, -7.7, H, () => { W.unit(2.6, 2.8, 1.3, 0x6c8a94, { fan: false }); for (const s of [-1, 1]) sign(D, 'warn', -1.05, 1.5, s * 0.66, 0.3, s > 0 ? 0 : Math.PI) })
    P.ladder(x - r * 0.924, 0, zb, -H, h)
    // low wall towards the lane, with three ways through
    K.wall({ axis: 'z', at: 32.6, from: -13.2, to: 2.6, h: 0.95, t: 0.35, surf: 'concrete', openings: [[-10.4, -8.4], [-6.2, -4.4], [-2.1, -0.3]].map(([p, q]) => ({ from: p, to: q, y0: 0, y1: 1 })), piece: (p, q) => { D.box(32.6, 0.42, (p + q) / 2, 0.31, 0.86, q - p, { layer: L.cast, color: vary(0xb6afa2, 0.06), bevel: 0.02 }); D.box(32.6, 0.90, (p + q) / 2, 0.38, 0.10, q - p + 0.03, { layer: L.cast, color: 0xc4beb2, bevel: 0.02 }); S.box(32.6, 0.47, (p + q) / 2, 0.3, 0.9, q - p - 0.05, flat) } })
    const PIPE = { layer: L.plate, color: 0xb0862c, rust: 0.55 }; D.at(0, 0, 0, 0, (b) => { W.pipe(b, [[x, 0.5, za + r - 0.05], [x, 0.5, za + r + 0.5], [33.7, 0.5, za + r + 0.5], [33.7, 0.5, -12.4], [33.7, -0.1, -12.4]], 0.11, PIPE); W.valve(b, 34.9, 0.5, za + r + 0.5, 0.11, PIPE); W.dial(b, 34.3, 0.78, za + r + 0.5); for (const z of [-7.2, -9.4, -11.4]) { b.box(33.7, 0.19, z, 0.16, 0.38, 0.12, FRAME); b.box(33.7, 0.03, z, 0.34, 0.06, 0.3, { layer: L.cast, color: 0xb0aca0 }) } }); P.x.strings([0, 1, 2, 3, 4, 5].map((i) => { const q = -2.2 + i * 0.62; return [x - Math.cos(q + H) * 0 + Math.cos(Math.PI + (i - 2.5) * 0.42) * (r + 0.06), 4.15, za + Math.sin(Math.PI + (i - 2.5) * 0.42) * (r + 0.06)] }), { sag: 0.10, gap: 0.34, power: 1.6, every: 9 }); P.x.strings([0, 1, 2, 3, 4, 5].map((i) => [x + Math.cos(Math.PI + (i - 2.5) * 0.42) * (r + 0.06), 4.15, zb + Math.sin(Math.PI + (i - 2.5) * 0.42) * (r + 0.06)]), { sag: 0.10, gap: 0.34, power: 1.6, every: 9 })
    P.wallLamp(x - r - 0.02, 3.2, za, -H, SOD, 18); P.wallLamp(x + r + 0.02, 3.2, zb, H, SOD, 14); K.lamp(x, h + 2.4, -5.3, SOD, 40, { size: 1.6 }); V.tube([x + 1.05, h, -5.3], [x + 1.05, h + 2.5, -5.3], 0.04, 6, STEEL); P.flood(x + 0.8, h + 2.5, -5.3, -H, 0.8)
  }

  /** Little technical house, taller than a man: cuts a long view. brick = wooden relay hut by the rails, else a steel power cabinet. */
  P.relay = (x, z, yaw, w = 2.2, d = 2.0, h = 2.3, brick = true) => K.at(x, 0, z, yaw, () => {
    block(0, h / 2, 0, w, h, d, brick ? 'wood' : 'metal'); burn(brick ? 1 : 0); M.relay(w, d, h, brick, huts++)
  })

  // --- piles of logs and pipes --------------------------------------------------------------------------------------------------------
  P.logs = (x, z, yaw = 0) => K.at(x, 0, z, yaw, () => {
    block(0, 0.6, 0, 6.1, 1.2, 2.1, 'wood'); const r = 0.235; burn(18); const R = createRng(6400 + ++piles) // felled this winter: bark on, sawn ends, snow on what lies on top
    for (const [n, y] of [[4, 0], [3, 0.405], [2, 0.81]]) for (let i = 0; i < n; i++) K.at(R.range(-0.14, 0.14), y, (i - (n - 1) / 2) * 0.5, R() < 0.5 ? 0 : Math.PI, () => log(V, L, { len: 6 + R.range(-0.2, 0.2), r: r * R.range(0.93, 1.06), seed: 640 + piles * 20 + n * 4 + i, seg: 11, step: 0.8, tone: vary2(R, 0xc4b8a8, 0.14), snow: n < 3 || i === 0 || i === 3 ? P.x.SNOW : undefined }))
    for (const k of [-2.2, 2.2]) for (const s of [-1, 1]) V.box(k, 0.7, s * 1.08, 0.1, 1.4, 0.1, STEEL)
    for (const k of [-2.2, 2.2]) limb(D, [[k + 0.02, 0.05, -1.05], [k, 0.5, -1.02], [k, 1.02, -0.62], [k, 1.30, -0.2], [k, 1.30, 0.2], [k, 1.02, 0.62], [k, 0.5, 1.02], [k + 0.02, 0.05, 1.05]], 0.012, 0.012, 5, { layer: L.metal, color: 0x8a8c8a, rust: 0.6 })
  })
}
