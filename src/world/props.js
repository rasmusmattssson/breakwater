import * as THREE from 'three'
import { L } from './geo.js'
import { SIGN, SIGN_ASPECT } from './signs.js'
import { ribs } from './containers.js'
import { ARENA, WH } from './const.js'
import { HIT, standing, round, pipe, wood, steel } from './hits.js'
import { installWarehouse } from './warehouse.js'
import { installPort } from './port.js'
import { installXmas, PAPER } from './xmas.js'

// Everything that can be placed by hand. Each function adds the collider, the visible
// geometry and a simple shape for the shadow map together.
//   V  visible and casts shadows    D  visible only (small detail)    S  casts shadows only

export const SODIUM = [1, 0.52, 0.17], WARM = [1, 0.78, 0.52], COOL = [0.75, 0.9, 1]
export const flatBox = { noBevel: true, bevel: 0 }

export function installProps(K) {
  const { rng } = K, V = K.g.solid, D = K.g.detail, S = K.g.shadow, P = {}
  const LOOK = { wood: { layer: L.wood, color: 0x9a8258 }, concrete: { layer: L.concrete, color: 0xaaa498 }, dirt: { color: 0x9a907a, layer: L.card }, metal: { color: 0x5c6b70 } } // stand-ins also show up in puddles
  /** Collider plus matching shadow. */
  const block = (cx, cy, cz, w, h, d, surf, o) => { K.col(cx, cy, cz, w, h, d, surf, o); S.box(cx, cy - 0.025, cz, w - 0.12, h - 0.05, d - 0.12, { ...flatBox, ...LOOK[surf] }) }
  /** Tops that snow piles up on; dress.js puts the caps on once everything stands. */
  const pile = (h, w, d) => { const p = K.world(0, 0, 0); if (Math.abs(p.x) > WH.x || Math.abs(p.z) > WH.z) K.piles.push({ x: p.x, y: p.y, z: p.z, h, w, d, yaw: K.yaw() }) }
  const vary = (hex, k = 0.12) => new THREE.Color(hex).multiplyScalar(1 + rng.range(-k, k)).getHex()
  /** Lettering or a board. x,y,z is the centre; faces local +z of the given yaw. */
  const GLOWING = { shop1: 0.95, shop2: 0.95, win: 0.85, room: 0.60, cocoa: 1.1, ginger: 1.1, lancet: 0.85 }
  const sign = (b, name, x, y, z, w, yaw = 0, color = 0xffffff, h) => { const r = SIGN[name], a = h || w / SIGN_ASPECT[name] / 1.5; /* the old signs were all placed by eye with this height */ b.at(x, y, z, yaw, (q) => q.quad([-w / 2, -a / 2, 0], [w, 0, 0], [0, a, 0], { layer: L.sign, color, rect: r, noEdge: true, metal: GLOWING[name] || 0 })) }
  Object.assign(P, { block, vary, sign, V, D, S })

  P.container = ({ x, y = 0, z, yaw = 0, len = 40, open = false, tint, company, gift }) => {
    const l = len === 40 ? 12.19 : 6.06, w = 2.44, h = 2.59, p = K.world(x, y, z)
    K.containers.push({ x: p.x, y: p.y, z: p.z, yaw: K.yaw() + yaw, len: l, open, seed: rng(), tint, company, gift })
    if (gift !== undefined && P.x.tarp) P.x.tarp(x, y, z, yaw, gift, tint); else if (gift !== undefined) P.x.bow(p.x, p.y + 2.6 + 0.07, p.z, 1.9, K.yaw() + yaw + 0.5, tint === 0x9e1f28 ? 0xc79232 : 0xa3202a)
    K.at(x, y, z, yaw, () => {
      const alb = { data: { albedo: [0.2, 0.17, 0.15] } }
      if (!open) return K.col(0, h / 2, 0, l - 0.044, h, w - 0.044, 'metal', alb) // the steel sits a little inside the corner posts
      for (const q of len === 40 ? [-3.2, 3.2] : [0]) { D.box(q, h - 0.135, 0, 0.66, 0.05, 0.1, { color: 0x3a3d3f, bevel: 0.01 }); D.box(q, h - 0.17, 0, 0.6, 0.03, 0.06, { layer: L.glow, color: 0xffe2b8, glow: 5, ...flatBox }); K.lamp(q, h - 0.4, 0, WARM, 8, { down: 0.6, size: 0.5, halo: 0.35 }) }
      K.col(0, 0.07, 0, l, 0.14, w, 'wood', { minimap: false, hit: wood(12), data: { albedo: [0.26, 0.21, 0.15] } }); K.col(0, h - 0.05, 0, l, 0.1, w, 'metal', { minimap: false, hit: HIT.sheet, ...alb })
      for (const s of [-1, 1]) K.col(0, h / 2, s * (w / 2 - 0.06), l, h, 0.075, 'metal', { hit: HIT.sheet, data: { albedo: [0.28, 0.27, 0.26] } })
    })
  }

  // --- wood ------------------------------------------------------------------
  const boards = (b, p, u, v, n, o) => { // n boards side by side along v
    for (let i = 0; i < n; i++) { const a = i / n, g = 0.004; b.off = [rng() * 5, rng() * 5]; b.quad([p[0] + v[0] * a, p[1] + v[1] * a, p[2] + v[2] * a], u, [v[0] / n * (1 - g), v[1] / n * (1 - g), v[2] / n * (1 - g)], { ...o, layer: L.wood, color: vary(o.color, 0.16) }) }
  }
  const crateShape = (w, h, d, color, stencil) => {
    const i = 0.028, X = w / 2 - i, Z = d / 2 - i, t = 0.09, n = Math.max(4, Math.round(h / 0.19)), o = { color }
    for (const s of [-1, 1]) { boards(D, [-s * X, 0, s * Z], [s * 2 * X, 0, 0], [0, h, 0], n, o); boards(D, [s * X, 0, s * Z], [0, 0, -s * 2 * Z], [0, h, 0], n, o) }
    boards(D, [-X, h - i, Z], [2 * X, 0, 0], [0, 0, -2 * Z], 6, o)
    const f = { layer: L.wood, grain: true, ...flatBox }, bat = (...a) => D.box(...a, { ...f, color: vary(color, 0.14) })
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { bat(sx * (w / 2 - t / 2), h / 2, sz * (d / 2 - 0.014), t, h, 0.03); bat(sx * (w / 2 - 0.014), h / 2, sz * (d / 2 - t / 2 - 0.028), 0.03, h, t) }
    for (const y of [t / 2, h - t / 2]) for (const s of [-1, 1]) { bat(0, y, s * (d / 2 - 0.014), w - 2 * t, t, 0.03); bat(s * (w / 2 - 0.014), y, 0, 0.03, t, d - 2 * t - 0.05) }
    for (const s of [-1, 1]) { bat(0, h - 0.014, s * (d / 2 - t / 2), w, 0.03, t); D.beam([-w / 2 + t, t, s * (d / 2 - 0.012)], [w / 2 - t, h - t, s * (d / 2 - 0.012)], t * 0.9, 0.024, { ...f, color: vary(color, 0.14) }) }
    if (stencil) { sign(D, 'fragile', 0, h * 0.62, d / 2 + 0.004, w * 0.55, 0, 0x2a2622); sign(D, 'up', w / 2 + 0.004, h * 0.45, 0.02, 0.26, Math.PI / 2, 0x2a2622); sign(D, 'lot', 0, h * 0.35, -d / 2 - 0.004, w * 0.55, Math.PI, 0x2a2622) }
  }
  const WOOD = [0xa89878, 0x9a8462, 0x94866e, 0xa68a62]
  P.crate = (x, z, s = 1.1, yaw = 0, y = 0, dry = false) => K.at(x, y, z, yaw, () => { block(0, s / 2, 0, s, s, s, 'wood', { hit: HIT.crate }); crateShape(s, s, s, rng.pick(WOOD), true); if (!dry) pile(s, s, s) })
  P.crateStack = (x, z, yaw = 0, y = 0) => K.at(x, y, z, yaw, () => { // head-high stack with a waist-high crate beside it
    block(0, 1, 0, 1.3, 2, 1.3, 'wood', { hit: HIT.crate }); crateShape(1.3, 1, 1.3, rng.pick(WOOD), true); K.at(0.02, 1, -0.01, 0.03, () => { crateShape(1.24, 1, 1.24, rng.pick(WOOD), true); pile(1, 1.24, 1.24) })
    block(1.2, 0.5, 0.1, 1, 1, 1, 'wood', { hit: HIT.crate }); K.at(1.2, 0, 0.1, 0, () => { crateShape(1, 1, 1, rng.pick(WOOD), false); pile(1, 1, 1) })
  })
  P.pallet = (b = D) => { const o = () => ({ layer: L.wood, color: vary(0xb8a68a, 0.2), grain: true, ...flatBox }); for (let i = 0; i < 7; i++) b.box(0, 0.133, -0.45 + i * 0.15, 1.2, 0.022, 0.1 + rng() * 0.03, o()); for (const x of [-0.55, 0, 0.55]) { for (const z of [-0.43, 0, 0.43]) b.box(x, 0.066, z, 0.1, 0.09, 0.12, o()); b.box(x, 0.012, 0, 0.1, 0.02, 1, o()) } }
  P.pallets = (x, z, n = 6, yaw = 0) => K.at(x, 0, z, yaw, () => { block(0, n * 0.072, 0, 1.2, n * 0.144, 1, 'wood', { hit: HIT.pallet }); for (let i = 0; i < n; i++) K.at(rng.range(-0.03, 0.03), i * 0.144, rng.range(-0.03, 0.03), rng.range(-0.04, 0.04), () => P.pallet()) })
  /** Something on a pallet: cartons, sacks or a sheeted load. */
  P.palletGoods = (x, z, yaw = 0, h = 1.05, y = 0, kind = rng.int(0, 3)) => K.at(x, y, z, yaw, () => { block(0, h / 2, 0, 1.2, h, 1.0, kind === 1 ? 'dirt' : 'wood', { hit: kind === 1 ? null : kind === 2 ? HIT.sheeted : HIT.cartons }); P.load(h, kind) })
  P.load = (h, kind, plain = false) => { // plain: sharp edges, for places nobody gets close to
    P.pallet(); const y0 = 0.146, H = h - y0
    if (kind === 0 || kind === 3) { // cartons, some shrink-wrapped
      const nx = 3, nz = 2, ny = Math.max(1, Math.round(H / 0.3)), c = kind === 0 ? 0xb08a5c : 0xa9a7a0
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const g = kind === 3 || rng() < 0.4; D.box((i - 1) * 0.39, y0 + (j + 0.5) * H / ny, (k - 0.5) * 0.48, 0.382, H / ny - 0.006, 0.472, g ? { layer: L.wrap, rust: rng.int(0, 5), color: rng.pick(PAPER), bevel: 0.008, noBevel: plain } : { layer: L.card, color: vary(c, 0.12), bevel: 0.008, noBevel: plain }) }
      sign(D, 'label', 0.39, y0 + H * 0.6, 0.48, 0.2); sign(D, 'glass', -0.39, y0 + H * 0.5, 0.48, 0.17, 0, 0x2b2622); sign(D, 'care', 0, y0 + H * 0.45, -0.48, 0.3, Math.PI, 0x2b2622)
      for (const x of [-0.2, 0.22]) { for (const s of [-1, 1]) D.quad([x - 0.012 * s, y0, s * 0.483], [0.024 * s, 0, 0], [0, H, 0], { layer: L.rubber, color: 0x3a5a8a, rough: -0.3 }); D.quad([x - 0.012, h + 0.002, 0.483], [0.024, 0, 0], [0, 0, -0.966], { layer: L.rubber, color: 0x3a5a8a, rough: -0.3 }) }
    } else if (kind === 1) { // sacks
      const g = P.sack ||= sackGeometry(), ny = Math.max(1, Math.round(H / 0.17)), c = 0x9d9074
      for (let j = 0; j < ny; j++) for (let i = 0; i < 4; i++) { const a = j % 2; D.at((a ? 0.3 * (i < 2 ? -1 : 1) : 0.29 * (i % 2 ? 1 : -1)) + rng.range(-0.02, 0.02), y0 + (j + 0.5) * H / ny, (a ? 0.24 * (i % 2 ? 1 : -1) : 0.25 * (i < 2 ? -1 : 1)), rng.range(-0.06, 0.06), (q) => { q.push(new THREE.Matrix4().makeScale(0.31, H / ny * 0.62, 0.25)); q.geom(g, { layer: L.card, color: vary(c, 0.1), uv: 0.6 }); q.pop() }) }
    } else P.sheet(1.18, H, 0.98, y0, rng.pick([0x2f5a48, 0x3a5672, 0x4e5048]))
  }
  /** Tarpaulin pulled over a load, with folds at the corners and rope. */
  P.sheet = (w, h, d, y0, color) => {
    const g = new THREE.BoxGeometry(w, h, d, 9, 5, 8), q = g.attributes.position, v = new THREE.Vector3(), s1 = rng() * 9
    for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const t = (h / 2 - v.y) / h, ax = Math.abs(v.x) / (w / 2), az = Math.abs(v.z) / (d / 2), fold = Math.sin(v.x * 9 + s1) * Math.sin(v.z * 8 + s1 * 2) * 0.02 + Math.sin((v.x + v.z) * 21 + s1) * 0.012 * t; const rnd = 1 - 0.07 * Math.max(0, ax * az - 0.6) * (1 - t); v.x = v.x * rnd + (ax > 0.99 ? Math.sign(v.x) * (fold + 0.02 * t) : 0); v.z = v.z * rnd + (az > 0.99 ? Math.sign(v.z) * (fold + 0.02 * t) : 0); if (t < 0.01) v.y += fold * 1.3 - 0.04 * ax ** 6 - 0.04 * az ** 6; q.setXYZ(i, v.x, v.y, v.z) }
    g.computeVertexNormals(); const U = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < q.count; i++) { const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)); if (ny > 0.6) U.setXY(i, q.getX(i), q.getZ(i)); else if (nx > 0.6) U.setXY(i, q.getZ(i), q.getY(i)); else U.setXY(i, q.getX(i), q.getY(i)) }
    D.at(0, y0 + h / 2, 0, 0, (b) => b.geom(g, { layer: L.cloth, color, rough: 0.05 }))
    for (const y of [0.3, 0.68]) D.path([[-w / 2 - 0.03, y0 + h * y, -d / 2 - 0.03], [w / 2 + 0.03, y0 + h * y + 0.02, -d / 2 - 0.03], [w / 2 + 0.03, y0 + h * y, d / 2 + 0.03], [-w / 2 - 0.03, y0 + h * y - 0.02, d / 2 + 0.03], [-w / 2 - 0.03, y0 + h * y, -d / 2 - 0.03]], 0.009, 5, { layer: L.card, color: 0xc8bfa8 })
  }

  // --- metal and rubber -----------------------------------------------------------
  P.barrel = (color, b = D) => { const R = 0.285; b.lathe(0, 0, 0, [[0, 0.02], [R - 0.02, 0.02], [R, 0], [R + 0.006, 0.02], [R, 0.04], [R, 0.27], [R + 0.014, 0.29], [R + 0.014, 0.305], [R, 0.325], [R, 0.555], [R + 0.014, 0.575], [R + 0.014, 0.59], [R, 0.61], [R, 0.84], [R + 0.006, 0.86], [R, 0.88], [R - 0.02, 0.88], [R - 0.025, 0.855], [0, 0.855]], 24, { color, rust: 0.75, rough: -0.05 }); b.cyl(0.16, 0.855, 0.06, 0.035, 0.018, 10, { layer: L.metal, color: 0x999999 }); b.cyl(-0.17, 0.855, -0.05, 0.02, 0.014, 8, { layer: L.metal, color: 0x999999 }) }
  P.barrels = (x, z, n = 3, y = 0) => {
    const at = [[0, 0], [0.64, 0.12], [0.2, 0.62], [0.86, 0.74]], base = rng.int(0, 3), col = [0x2d5f94, 0xa83a26, 0x3d6b4a, 0xc08a28]
    for (let i = 0; i < n; i++) K.at(x + at[i][0], y, z + at[i][1], rng() * 6, () => { K.col(0, 0.44, 0, 0.5, 0.88, 0.5, 'metal', { hit: standing(0.88, round(0.28, 0, 0.88, HIT.barrel)) }); S.cyl(0, 0, 0, 0.28, 0.87, 8, { bevel: 0 }); P.barrel(vary(col[(base + (i === 2 ? 1 : 0)) % 4])); if (i === 0) sign(D, 'warn', 0, 0.46, 0.29, 0.2); const p = K.world(0, 0, 0); if (Math.abs(p.x) > WH.x || Math.abs(p.z) > WH.z) P.x.mound(0, 0.872, 0, 0.282, rng.range(0.09, 0.16) * 0.8) })
  }
  P.drum = (x, z, yaw = 0, y = 0) => K.at(x, y, z, yaw, () => { // cable drum on its rims
    K.col(0, 0.85, 0, 1.05, 1.7, 1.0, 'wood'); K.col(0, 0.85, 0, 1.05, 0.95, 1.66, 'wood', { minimap: false })
    const cable = rng.pick([0x1c1c1e, 0x9a4a1c, 0x24303c]), turn = new THREE.Matrix4().makeRotationZ(Math.PI / 2)
    S.push(turn); S.cyl(0, -0.52, 0, 0.84, 1.04, 14, { bevel: 0 }); S.pop()
    D.at(0, 0.85, 0, 0, (b) => {
      b.push(turn)
      const flange = (y, up) => { // boards laid side by side, cut to a circle
        for (let i = 0; i < 9; i++) { const x0 = -0.85 + i * 1.7 / 9 + 0.004, x1 = x0 + 1.7 / 9 - 0.008, st = b.tint(b.style({ layer: L.wood, color: vary(0x9c865f, 0.13) })), pts = []; for (let k = 0; k <= 4; k++) { const x = x0 + (x1 - x0) * k / 4; pts.push([x, Math.sqrt(Math.max(0, 0.7225 - x * x))]) }
          const v = pts.flatMap(([x, z]) => [b.vert(x, y, z, 0, up, 0, z + i * 0.37, x + i, st, 9, 9, 9, x - x0 + 0.004), b.vert(x, y, -z, 0, up, 0, -z + i * 0.37, x + i, st, 9, 9, 9, x1 - x + 0.004)]); for (let k = 0; k < 4; k++) b.outQuad(v[k * 2], v[k * 2 + 1], v[k * 2 + 3], v[k * 2 + 2], 0, up, 0) } }
      for (const s of [-1, 1]) { flange(s * 0.525, s); flange(s * 0.455, -s); b.lathe(0, s * 0.49, 0, [[0.85, -0.035], [0.85, 0.035]], 28, { layer: L.wood, color: 0x8a744e }); b.lathe(0, s * 0.527 - 0.006, 0, [[0, 0], [0.15, 0], [0.15, 0.012], [0, 0.012]], 14, { layer: L.metal, color: 0x888888, rust: 0.9 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.box(Math.cos(a) * 0.48, s * 0.532, Math.sin(a) * 0.48, 0.05, 0.02, 0.05, { layer: L.metal, color: 0x777777, rust: 0.9, ...flatBox }) } }
      const prof = []; for (let i = 0; i <= 14; i++) { const yy = -0.455 + i * 0.065; prof.push([0.655 - (i % 2 ? 0 : 0.016), yy]) } b.lathe(0, 0, 0, prof, 22, { layer: L.rubber, color: cable, rough: -0.2 })
      b.pop()
    })
    sign(D, 'lot', 0.531, 1.2, 0, 0.55, Math.PI / 2, 0x1c1a18); D.path([[0.35, 0.3, 0.6], [0.3, 0.1, 0.8], [0.1, 0.03, 1.0], [-0.3, 0.025, 1.05]], 0.018, 6, { layer: L.rubber, color: cable })
  })
  P.jersey = (x, z, yaw = 0, len = 3) => K.at(x, 0, z, yaw, () => {
    block(0, 0.43, 0, len, 0.86, 0.4, 'concrete')
    D.at(0, 0, 0, Math.PI / 2, (b) => b.extrude([[-0.3, 0], [0.3, 0], [0.3, 0.09], [0.17, 0.32], [0.1, 0.84], [0.075, 0.865], [-0.075, 0.865], [-0.1, 0.84], [-0.17, 0.32], [-0.3, 0.09]].map(([a, c]) => [a, c]), -len / 2, len / 2, { layer: L.concrete, color: vary(0xc9c4b8, 0.06) }))
    const s = 0.195; for (const k of [-1, 1]) { const n = 0.52 / Math.hypot(0.52, 0.07); D.quad([-k * (len / 2 - 0.1), 0.36, k * 0.17], [k * (len - 0.2), 0, 0], [0, 0.42, -k * 0.057], { layer: L.sign, rect: SIGN.redwhite, noEdge: true, color: 0xe8e8e8 }) }
    for (const x1 of [-len / 2 + 0.35, len / 2 - 0.35]) D.path([[x1 - 0.12, 0.86, 0], [x1 - 0.1, 0.92, 0], [x1 + 0.1, 0.92, 0], [x1 + 0.12, 0.86, 0]], 0.012, 6, { layer: L.metal, color: 0x777777, rust: 1 })
  })
  const tyreProfile = [[0.27, 0.02], [0.3, 0], [0.4, 0.005], [0.43, 0.03], [0.445, 0.05], [0.445, 0.2], [0.43, 0.22], [0.4, 0.245], [0.3, 0.25], [0.27, 0.23], [0.255, 0.2], [0.33, 0.17], [0.34, 0.08], [0.255, 0.05], [0.27, 0.02]]
  P.tyre = (b, r = 1, w = 1, hub) => { b.lathe(0, 0, 0, tyreProfile.map(([a, y]) => [a * r / 0.445, y * w / 0.25]), 22, { layer: L.rubber, color: 0x34332f }); const n = 26; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.at(Math.cos(a) * r, 0.125 * w / 0.25, Math.sin(a) * r, -a, (q) => q.box(0, 0, 0, 0.018, w * 0.62, r * 0.12, { layer: L.rubber, color: 0x2c2b28, ...flatBox })) } if (hub) b.lathe(0, 0, 0, [[0, w * 0.72], [r * 0.2, w * 0.72], [r * 0.24, w * 0.6], [r * 0.45, w * 0.55], [r * 0.6, w * 0.82], [r * 0.6, w * 0.2]], 16, { color: hub, rust: 0.7 }) }
  P.tyres = (x, z, n = 4) => K.at(x, 0, z, 0, () => { K.col(0, n * 0.125, 0, 0.78, n * 0.25, 0.78, 'dirt', { hit: standing(n * 0.25, round(0.43, 0, n * 0.25, HIT.rubber)) }); S.cyl(0, 0, 0, 0.42, n * 0.25, 10, { bevel: 0 }); for (let i = 0; i < n; i++) D.at(rng.range(-0.04, 0.04), i * 0.25, rng.range(-0.04, 0.04), rng() * 6, (b) => P.tyre(b, 0.44, 0.25)) })
  P.cone = (x, z, y = 0) => K.at(x, y, z, rng() * 6, () => { D.box(0, 0.02, 0, 0.36, 0.04, 0.36, { layer: L.rubber, color: 0x1f1e1c }); D.lathe(0, 0.04, 0, [[0.13, 0], [0.095, 0.2]], 12, { layer: L.rubber, color: 0xd8581c, rough: -0.2 }); D.lathe(0, 0.04, 0, [[0.095, 0.2], [0.066, 0.36]], 12, { layer: L.rubber, color: 0xd9d6cc, rough: -0.2 }); D.lathe(0, 0.04, 0, [[0.066, 0.36], [0.03, 0.62], [0, 0.63]], 12, { layer: L.rubber, color: 0xd8581c, rough: -0.2 }) })

  /** Floodlight head pointing along local +z, tilted down. */
  P.flood = (x, y, z, yaw, tilt = 0.6, color = SODIUM, glow = 9) => {
    V.at(x, y, z, yaw, (b) => { b.box(0, 0, 0, 0.5, 0.36, 0.2, { color: 0x4a4d50, bevel: 0.03 }); b.box(0, 0, -0.13, 0.3, 0.24, 0.1, { color: 0x3c3f42 }); b.quad([-0.21, -0.14, 0.104], [0.42, 0, 0], [0, 0.28, 0], { layer: L.glow, color: new THREE.Color(...color).getHex(), glow }) }, tilt)
  }
  P.lightMast = (x, z, h = 11.5) => K.at(x, 0, z, 0, () => {
    block(0, 0.4, 0, 0.7, 0.8, 0.7, 'concrete'); K.col(0, 5, 0, 0.24, 9, 0.24, 'metal', { minimap: false })
    D.lathe(0, 0, 0, [[0.48, 0], [0.48, 0.7], [0.42, 0.78], [0, 0.78]], 4, { layer: L.concrete, color: 0xc4beb0, from: Math.PI / 4, to: Math.PI * 2.25 })
    V.lathe(0, 0.78, 0, [[0.14, 0], [0.13, 0.03], [0.06, h - 1.2]], 12, { layer: L.metal, color: 0xa8aaaa, rust: 0.6 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; D.cyl(Math.cos(a) * 0.2, 0.78, Math.sin(a) * 0.2, 0.018, 0.07, 6, { layer: L.metal, rust: 1 }) } D.cyl(0, 0.78, 0, 0.26, 0.025, 14, { layer: L.metal, color: 0x999999, rust: 0.9 })
    V.box(0, h - 0.4, 0, 1.9, 0.08, 0.08, { layer: L.metal, color: 0x999999 }); V.box(0, h - 0.4, 0, 0.08, 0.08, 1.9, { layer: L.metal, color: 0x999999 }); D.box(0.13, 1.7, 0, 0.12, 0.4, 0.22, { color: 0x8a8d8e })
    for (const [a, b, yaw] of [[0.85, 0, Math.PI / 2], [-0.85, 0, -Math.PI / 2], [0, 0.85, 0], [0, -0.85, Math.PI]]) P.flood(a, h - 0.55, b, yaw, 0.75)
    K.lamp(0, h - 0.9, 0, SODIUM, 170, { halo: 1, size: 3.2 })
  })
  P.wallLamp = (x, y, z, yaw, color = SODIUM, power = 16) => K.at(x, y, z, yaw, () => { D.box(0, 0, 0.03, 0.16, 0.2, 0.06, { color: 0x4c4f50 }); D.path([[0, 0.02, 0.05], [0, 0.1, 0.2], [0, 0.06, 0.34]], 0.018, 6, { color: 0x4c4f50 }); D.lathe(0, -0.06, 0.36, [[0.06, 0], [0.1, 0.0], [0.17, 0.04], [0.1, 0.14], [0, 0.15]], 14, { color: 0x3e5a52, rust: 0.6 }); D.lathe(0, -0.11, 0.36, [[0, 0], [0.06, 0.02], [0.075, 0.07]], 10, { layer: L.glow, color: new THREE.Color(...color).getHex(), glow: 10 }); K.lamp(0, -0.25, 0.42, color, power, { size: 1.1 }) })

  P.pipes = (x, z, yaw) => K.at(x, 0, z, yaw, () => { // stacked steel pipe between posts
    // bodies are stopped by the whole stack, bullets only by the pipes
    K.ghost(0, 0.55, 0, 2.1, 1.1, 6.2, { minimap: true }); const r = 0.29, at = [[-0.6, r], [0, r], [0.6, r], [-0.3, r + 0.51], [0.3, r + 0.51]]
    K.col(0, 0.33, 0, 1.74, 0.6, 6.1, 'metal', { blocksMove: false, minimap: false, hit: standing(0.66, at.slice(0, 3).flatMap(([px, py]) => pipe(px, py + 0.06, r, 6.1, HIT.pipe))) }); K.col(0, 0.86, 0, 1.12, 0.54, 6.1, 'metal', { blocksMove: false, minimap: false, hit: standing(1.72, at.slice(3).flatMap(([px, py]) => pipe(px, py + 0.06, r, 6.1, HIT.pipe))) }) // one looks and shoots through them lengthwise
    for (const [px, py] of at) { S.at(px, py + 0.06, -3, 0, (b) => b.tube([0, 0, 0], [0, 0, 6], r, 8)); const len = 6.1 + rng.range(-0.15, 0.1), c = vary(0x7a6a5c, 0.15); D.at(px, py + 0.06, -len / 2, 0, (b) => { b.tube([0, 0, 0], [0, 0, len], r, 18, { layer: L.plate, color: new THREE.Color(c).lerp(new THREE.Color(0x8a9490), 0.65).getHex(), rust: 0.85, seam: 1.25 }); b.push(new THREE.Matrix4().makeRotationX(Math.PI / 2)); b.lathe(0, 0, 0, [[r, 0], [r - 0.025, 0]], 18, { layer: L.metal }); b.lathe(0, 0, 0, [[r - 0.025, 0.0], [r - 0.025, 1.6]].reverse(), 18, { layer: L.rust, color: 0x3a2c24 }); b.lathe(0, len, 0, [[r - 0.025, 0], [r, 0]], 18, { layer: L.metal }); b.lathe(0, len - 1.6, 0, [[r - 0.025, 0], [r - 0.025, 1.6]].reverse(), 18, { layer: L.rust, color: 0x3a2c24 }); b.pop() }) }
    for (const q of [-2.3, 0, 2.3]) { D.box(0, 0.03, q, 2.3, 0.07, 0.14, { layer: L.boards, color: 0xa08c70, rust: 0, grain: 'x' }); for (const s of [-1, 1]) D.box(s * 1.0, 0.55, q, 0.08, 1.1, 0.08, { layer: L.plate, color: 0x9a3a30, rust: 0.6 }) }
  })

  P.forklift = (x, z, yaw) => K.at(x, 0, z, yaw, () => { // faces local -z
    const hit = { blocksMove: false, minimap: false }; K.ghost(0, 0.6, 0.2, 1.12, 1.2, 2.0, { minimap: true }); K.ghost(0, 1.05, -0.95, 1.0, 2.1, 0.22); K.col(0, 0.6, 0.31, 1.06, 0.86, 1.55, 'metal', hit); K.col(0, 0.33, -0.55, 1.0, 0.62, 0.56, 'metal', hit); for (const s of [-1, 1]) K.col(s * 0.3, 1.1, -0.97, 0.18, 2.1, 0.16, 'metal', hit); K.col(0, 1.65, 0.3, 0.9, 1.0, 1.1, 'metal', { minimap: false, blocksBullets: false }); K.col(0, 0.1, -1.6, 0.75, 0.1, 1.1, 'metal', { minimap: false })
    S.box(0, 0.6, 0.2, 1.1, 1.1, 1.95, flatBox); const Y = 0xd29a18, dk = { color: 0x2a2b2c, rust: 0.4 }, y = { color: Y, rust: 0.5, bevel: 0.05 }
    D.box(0, 0.62, 0.78, 1.08, 0.86, 0.62, { ...y, bevel: 0.09 }); D.box(0, 0.5, 0.05, 1.0, 0.42, 1.2, y); D.box(0, 0.86, 0.55, 0.9, 0.16, 0.8, dk); D.box(0, 1.0, 0.42, 0.5, 0.12, 0.46, { layer: L.rubber, color: 0x222222, bevel: 0.03 }); D.box(0, 1.25, 0.66, 0.48, 0.5, 0.1, { layer: L.rubber, color: 0x222222, bevel: 0.04 }); D.box(0, 0.85, -0.42, 0.95, 0.5, 0.16, y)
    for (const s of [-1, 1]) { V.beam([s * 0.46, 0.95, -0.44], [s * 0.42, 2.05, -0.2], 0.07, 0.07, dk); V.beam([s * 0.46, 1.0, 0.95], [s * 0.42, 2.05, 0.78], 0.07, 0.07, dk); V.box(s * 0.42, 2.08, 0.3, 0.07, 0.06, 1.1, dk); V.box(s * 0.33, 1.12, -0.98, 0.09, 2.1, 0.14, dk); V.box(s * 0.24, 1.12, -0.95, 0.06, 2.0, 0.1, { color: 0x55585a }); V.box(s * 0.26, 0.09, -1.62, 0.12, 0.045, 1.1, { layer: L.metal, color: 0x777777 }); V.box(s * 0.26, 0.4, -1.1, 0.12, 0.64, 0.05, { layer: L.metal, color: 0x777777 }) }
    for (const q of [-0.1, 0.12, 0.34, 0.56]) V.box(0, 2.09, q, 0.8, 0.035, 0.04, dk); for (const h of [0.3, 0.62, 1.2, 2.12]) V.box(0, h, -1.05, 0.86, 0.09, 0.06, dk); D.tube([0, 0.2, -0.94], [0, 1.9, -0.94], 0.035, 8, { layer: L.metal, color: 0xaaaaaa }); D.tube([0, 1.05, -0.3], [0, 1.28, -0.12], 0.02, 6, dk)
    D.at(0, 1.29, -0.11, 0, (b) => b.geom(new THREE.TorusGeometry(0.16, 0.016, 6, 18), { layer: L.rubber, color: 0x1c1c1c }), -0.6)
    const wh = (sx, wz, r) => D.at(sx * 0.42, r, wz, 0, (b) => { b.push(new THREE.Matrix4().makeRotationZ(-sx * Math.PI / 2)); P.tyre(b, r, 0.2, 0xc8c2b0); b.pop() }); for (const s of [-1, 1]) { wh(s, -0.55, 0.32); wh(s, 0.75, 0.27) }
    sign(D, 'hazard', 0, 0.36, 1.1, 0.9, 0, 0xffffff); sign(D, 'fork', 0.545, 0.62, 0.7, 0.26, Math.PI / 2); D.lathe(0.36, 2.12, 0.7, [[0.05, 0], [0.045, 0.08], [0, 0.1]], 10, { layer: L.glow, color: 0xff7a10, glow: 3 }); for (const s of [-1, 1]) D.quad([s * 0.36 - 0.05, 0.98, 1.02 + 0.075], [0.1, 0, 0], [0, 0.06, 0], { layer: L.glow, color: 0xc01808, glow: 1.2 })
  })

  P.trailer = (x, z, yaw) => K.at(x, 0, z, yaw, () => { // container chassis with a box on the back half
    K.col(0, 1.18, 0, 2.4, 0.32, 12.4, 'metal', { hit: standing(2.36, [...[-1, 1].flatMap((s) => [{ at: [s * 0.46, 1.08, 0], size: [0.16, 0.38, 12.3] }, { at: [s * 1.14, 1.2, 0], size: [0.1, 0.18, 12.3], hit: steel(6) }]), ...Array.from({ length: 9 }, (_, i) => ({ at: [0, 1.22, -5.8 + i * 1.45], size: [2.3, 0.14, 0.12], hit: steel(6) }))]) })
    K.col(0, 0.5, 4.3, 2.35, 1, 2.9, 'dirt', { hit: standing(1, [3.1, 4.35, 5.6].flatMap((q) => [...[-1, 1].map((s) => ({ at: [s * 0.905, 0.52, q - 4.3], size: [0.55, 0.9, 0.9] })), { at: [0, 0.52, q - 4.3], size: [2.1, 0.14, 0.14], surface: 'metal' }])) })
    K.col(0, 0.5, -3.6, 1.9, 1, 0.3, 'metal', { minimap: false, hit: standing(1, [-1, 1].map((s) => ({ at: [s * 0.75, 0.52, 0], size: [0.13, 1, 0.13] }))) })
    const f = { color: 0x3a4148, rust: 0.7 }, r = { color: 0x8a2f22, rust: 0.6 }
    for (const s of [-1, 1]) { V.box(s * 0.46, 1.08, 0, 0.16, 0.38, 12.3, f); V.box(s * 1.14, 1.2, 0, 0.1, 0.18, 12.3, r); V.box(s * 0.75, 0.52, -3.6, 0.13, 1.0, 0.13, f); V.box(s * 0.75, 0.05, -3.6, 0.32, 0.06, 0.32, f); D.beam([s * 0.75, 0.3, -3.6], [s * 0.46, 0.95, -2.9], 0.06, 0.06, f) }
    for (let i = 0; i < 9; i++) V.box(0, 1.22, -5.8 + i * 1.45, 2.3, 0.14, 0.12, r)
    D.tube([-0.75, 0.75, -3.6], [0.75, 0.75, -3.6], 0.03, 8, f)
    for (const q of [3.1, 4.35, 5.6]) { V.tube([-1.05, 0.52, q], [1.05, 0.52, q], 0.07, 8, f); for (const s of [-1, 1]) for (const k of [0, 1]) D.at(s * (0.76 + k * 0.29), 0.52, q, 0, (b) => { b.push(new THREE.Matrix4().makeRotationZ(-s * Math.PI / 2)); P.tyre(b, 0.51, 0.26, k ? 0xb9b5a8 : 0); b.pop() }); S.box(0, 0.5, q, 2.3, 0.95, 0.9, flatBox) }
    for (const s of [-1, 1]) D.box(s * 1.05, 1.05, 4.35, 0.55, 0.03, 3.9, { layer: L.rubber, color: 0x222222 })
    V.box(0, 0.62, 6.2, 2.3, 0.14, 0.1, f); sign(D, 'redwhite', 0, 0.62, 6.256, 2.2, 0, 0xffffff, 0.12); for (const s of [-1, 1]) D.quad([s * 0.95 - 0.1, 1.03, 6.17], [0.2, 0, 0], [0, 0.09, 0], { layer: L.glow, color: 0xa01208, glow: 1 })
    P.container({ x: 0, y: 1.36, z: 3.1, yaw: Math.PI / 2, len: 20, gift: 0, tint: 0x1d3d6e })
  })

  P.substation = (x, z) => K.at(x, 0, z, 0, () => {
    block(0, 1.15, 0, 5, 2.3, 2.3, 'metal'); const c = { color: 0x51695c, rust: 0.45 }
    D.box(0, 0.08, 0, 5.1, 0.16, 2.4, { layer: L.concrete, color: 0xbab4a6 }); D.box(0, 1.16, 0, 4.9, 2.0, 2.2, { ...c, bevel: 0.03 }); D.box(0, 2.22, 0, 5.05, 0.1, 2.36, { ...c, bevel: 0.03 })
    for (let i = 0; i < 4; i++) { const px = -1.83 + i * 1.22; D.box(px, 1.15, 1.115, 1.12, 1.86, 0.05, { ...c, color: vary(0x587263, 0.05) }); for (let k = 0; k < 9; k++) if (i % 2) D.beam([px - 0.42, 0.42 + k * 0.075, 1.15], [px + 0.42, 0.42 + k * 0.075, 1.15], 0.05, 0.02, c); D.box(px + 0.42, 1.2, 1.155, 0.05, 0.24, 0.04, { layer: L.metal, color: 0x888888 }); for (const q of [0.45, 1.85]) D.box(px - 0.55, q, 1.15, 0.05, 0.14, 0.04, c) }
    sign(D, 'danger', -1.83, 1.5, 1.145, 0.62); sign(D, 'warn', 0.6, 1.55, 1.145, 0.34); sign(D, 'danger', -2.455, 1.4, 0, 0.7, -Math.PI / 2); sign(D, 'warn', 2.455, 1.5, 0.2, 0.4, Math.PI / 2)
    for (const s of [-1, 1]) for (let k = 0; k < 12; k++) D.box(s * 2.47, 0.5 + k * 0.08, -0.6, 0.03, 0.05, 0.7, c)
    D.path([[1.9, 2.3, -0.5], [1.9, 2.9, -0.5], [1.9, 2.95, -1.4]], 0.06, 8, { layer: L.metal, color: 0x999999 }); D.path([[1.6, 2.3, -0.5], [1.6, 2.75, -0.5], [1.6, 2.8, -1.4]], 0.06, 8, { layer: L.metal, color: 0x999999 })
    P.wallLamp(0, 2.05, 1.15, 0, SODIUM, 11)
  })

  P.hut = (x, z, yaw) => K.at(x, 0, z, yaw, () => { // guard hut, front towards the arena (+x)
    block(0, 1.45, 0, 3, 2.9, 5.4, 'metal'); const w = { layer: L.clad, color: 0xb8b09c, rust: 0.4 }, tr = { color: 0x35505c, rust: 0.4 }
    D.box(0, 0.15, 0, 3.0, 0.3, 5.4, { layer: L.concrete, color: 0xa8a296 }); for (const q of [-1, 1]) { ribs(D, [q * 1.49, q * 2.67], [0, -q], [q, 0], 5.34, 0.3, 2.84, w, { pitch: 0.17, depth: 0.018 }); ribs(D, [-q * 1.47, q * 2.69], [q, 0], [0, q], 2.94, 0.3, 2.84, w, { pitch: 0.17, depth: 0.018 }); for (const r of [-1, 1]) D.box(q * 1.47, 1.57, r * 2.67, 0.12, 2.54, 0.12, { ...tr, bevel: 0.015 }) }
    D.box(0, 0.33, 0, 3.03, 0.06, 5.43, tr); D.box(-1.6, 1.25, -1.1, 0.24, 0.9, 0.62, { color: 0x8d9692, rust: 0.5, bevel: 0.02 }); D.box(-1.73, 1.25, -1.1, 0.02, 0.8, 0.52, { color: 0x99a19c, rust: 0.4 }); sign(D, 'warn', -1.745, 1.42, -1.1, 0.24, -Math.PI / 2); for (const q of [-1.25, -0.95]) D.path([[-1.56, 1.7, q], [-1.56, 2.84, q]], 0.022, 6, { layer: L.metal, color: 0x999999 }); D.box(-1.56, 1.3, -2.15, 0.16, 0.62, 0.5, { color: 0x8c2a20, rust: 0.35, bevel: 0.02 }); D.box(-1.645, 1.3, -2.15, 0.02, 0.5, 0.38, { color: 0x10181c, rough: -0.3, metal: 0.4, rust: 0 }); sign(D, 'hats', -1.515, 1.95, 2.1, 0.62, -Math.PI / 2); sign(D, 'bay2', -1.515, 2.5, -1.7, 0.9, -Math.PI / 2, 0x35505c)
    K.col(-1.85, 0.205, 1.0, 0.44, 0.41, 1.7, 'wood', { minimap: false, hit: standing(0.41, [{ at: [0, 0.392, 0], size: [0.40, 0.035, 1.7], hit: wood(3.5) }, ...[-0.65, 0.65].map((z) => ({ at: [0, 0.187, z], size: [0.36, 0.374, 0.06], hit: wood(6) }))]) }); for (const q of [-0.12, 0.02, 0.16]) D.box(-1.85 + q, 0.392, 1.0, 0.12, 0.035, 1.7, { layer: L.wood, color: 0x8a7552, grain: true, bevel: 0.006 }); for (const q of [0.35, 1.65]) D.box(-1.85, 0.187, q, 0.36, 0.374, 0.06, tr)
    V.box(0, 2.92, 0, 3.5, 0.16, 5.9, { ...tr, bevel: 0.03 }); D.box(0, 3.02, 0, 3.3, 0.06, 5.7, { layer: L.rubber, color: 0x3a3a38 })
    const win = (cx, cy, cz, ww, hh, yw) => D.at(cx, cy, cz, yw, (b) => { sign(b, 'room', 0, 0, 0.03, ww, 0, 0xffffff, hh); K.lamp(cx + Math.sin(yw) * 0.4, cy, cz + Math.cos(yw) * 0.4, WARM, 2.2, { halo: 0 }); for (const s of [-1, 1]) { b.box(s * ww / 2, 0, 0.03, 0.07, hh + 0.07, 0.07, tr); b.box(0, s * hh / 2, 0.03, ww + 0.07, 0.07, 0.07, tr) } b.box(0, 0, 0.035, 0.04, hh, 0.045, tr); b.box(0, -hh / 2 - 0.05, 0.05, ww + 0.2, 0.04, 0.12, { layer: L.metal, color: 0xaaaaaa }) })
    win(1.475, 1.75, 1.2, 2.1, 1.0, Math.PI / 2); win(0, 1.75, 2.675, 1.7, 1.0, 0); win(0, 1.75, -2.675, 1.7, 1.0, Math.PI); win(-1.475, 1.8, 0.8, 1.6, 0.8, -Math.PI / 2)
    D.box(1.48, 1.22, -1.35, 0.06, 2.06, 0.96, { ...tr, color: 0x3f6170 }); D.quad([1.516, 1.55, -1.08], [0, 0, -0.54], [0, 0.5, 0], { color: 0x10181c, rough: -0.36, metal: 0.55, rust: 0 }); D.box(1.53, 1.2, -1.72, 0.05, 0.04, 0.14, { layer: L.metal }); D.box(1.62, 0.09, -1.35, 0.5, 0.18, 1.2, { layer: L.concrete, color: 0xb0aa9c })
    D.box(1.525, 2.55, 0.9, 0.03, 0.44, 2.0, { layer: L.painted, color: 0x2c4a3a, rust: 0.3, grain: 'z', bevel: 0.008 }); sign(D, 'gate', 1.545, 2.55, 0.9, 1.9, Math.PI / 2); sign(D, 'hats', 1.53, 1.0, 0.2, 0.5, Math.PI / 2); sign(D, 'speed', 1.53, 1.7, -2.25, 0.5, Math.PI / 2)
    D.box(-0.6, 3.3, 1.4, 0.9, 0.55, 0.7, { color: 0xb9b8b0, rust: 0.5, bevel: 0.03 }); D.lathe(-0.6, 3.575, 1.4, [[0.26, 0], [0.25, 0.015], [0, 0.015]], 16, { color: 0x222222 }); D.path([[-0.3, 3.05, -1.5], [-0.3, 4.6, -1.5]], 0.02, 6, { layer: L.metal }); for (const h of [0.5, 0.9, 1.3]) D.tube([-0.6, 3.05 + h, -1.5], [0, 3.05 + h, -1.5], 0.01, 5, { layer: L.metal })
    P.wallLamp(1.48, 2.62, -1.35, Math.PI / 2, WARM, 9); for (const s of [-1, 1]) D.path([[1.5, 2.8, s * 2.6], [1.5, 0.1, s * 2.6]], 0.04, 8, { layer: L.metal, color: 0x999999 })
  })

  P.rack = (x, z, yaw, bays) => K.at(x, 0, z, yaw, () => { // pallet racking, mostly full of presents
    const stock = () => rng.pick([3, 3, 3, 0, 1, 2])
    const w = 2.7, d = 1.05, top = 4.0, up = { color: 0x1f5a40, rust: 0.3, ...flatBox }, be = { color: 0xb5832a, rust: 0.3, bevel: 0.008 }
    for (let i = 0; i < bays; i++) {
      const cx = (i - (bays - 1) / 2) * w
      K.col(cx, 0.6, 0, w - 0.15, 1.2, d, 'wood', { hit: [-1, 1].map((s) => ({ at: [s * 0.63, 0, 0], size: [1.18, 1.2, 0.98], hit: HIT.cartons })) }); for (const y of [1.55, 3.0]) K.col(cx, y, 0, w, 0.12, d + 0.04, 'metal', { minimap: false, hit: [{ at: [0, 0, 0], size: [w, 0.12, d + 0.04], hit: wood(4), surface: 'wood' }] })
      for (const y of [1.55, 3.0]) for (const s of [-1, 1]) V.box(cx, y, s * (d / 2 - 0.02), w - 0.08, 0.12, 0.045, be)
      for (const y of [1.56, 3.01]) V.box(cx, y + 0.045, 0, w - 0.1, 0.02, d - 0.12, { layer: L.wood, color: 0x9c8c70, ...flatBox })
      for (const s of [-1, 1]) K.at(cx + s * 0.63, 0, 0, rng.range(-0.02, 0.02), () => { P.load(1.2, stock(), true); S.box(0, 0.6, 0, 1.18, 1.18, 0.98, flatBox) })
      const put = (px, y, h) => { K.col(px, y + h / 2, 0, 1.18, h, 0.98, 'wood', { minimap: false, hit: HIT.cartons }); K.at(px, y, 0, rng.range(-0.02, 0.02), () => { P.load(h, stock(), true); S.box(0, h / 2, 0, 1.16, h, 0.96, flatBox) }) }
      if (i !== 1) put(cx - 0.63, 1.62, 1.05); if (i !== 0) put(cx + 0.63, 1.62, 0.95); put(cx + (i % 2 ? 0.6 : -0.6), 3.07, 0.9)
    }
    for (let i = 0; i <= bays; i++) { const px = (i - bays / 2) * w; for (const s of [-1, 1]) { K.col(px, top / 2, s * (d / 2 - 0.05), 0.09, top, 0.09, 'metal', { minimap: false }); V.box(px, top / 2, s * (d / 2 - 0.05), 0.09, top, 0.08, up); D.box(px, 0.2, s * (d / 2 + 0.03), 0.16, 0.4, 0.1, { color: 0xd2a018, bevel: 0.015 }) } for (let k = 0; k < 5; k++) V.beam([px, 0.25 + k * 0.75, (k % 2 ? 1 : -1) * 0.42], [px, 1.0 + k * 0.75, (k % 2 ? -1 : 1) * 0.42], 0.035, 0.03, up) }
    for (let i = 0; i < bays; i++) sign(D, 'label', (i - (bays - 1) / 2) * w - 0.9, 1.55, d / 2 + 0.005, 0.16)
  })

  installXmas(K, P); installWarehouse(K, P); installPort(K, P); P.x.__count?.(P)
  return P
}

function sackGeometry() {
  const g = new THREE.SphereGeometry(1, 12, 8), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = (a, k) => Math.sign(a) * Math.abs(a) ** k; p.setXYZ(i, f(v.x, 0.45), f(v.y, 0.6), f(v.z, 0.45)) }
  g.computeVertexNormals(); return g
}
export { ribs, WH, ARENA }
