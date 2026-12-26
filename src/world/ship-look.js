import * as THREE from 'three'
import { SHIP } from './const.js'
import { MODELS } from '../shared/models.js'
import { S, GREY, ShipBuilder, createSkin, deckMap } from './ship-skin.js'
import { PAINT, halfDeck, plating } from './ship-shape.js'
import { panel, strip, run, porthole, pipe, handwheel, lifebuoy, icicles, cageLamp, onHull, onPlating, TRIM, PIPE } from './ship-fit.js'
import { createRng } from '../core/rng.js'
import { createGuns, bakedParts, stamp } from './ship-guns.js'
import { createRooms } from './ship-rooms.js'
import { dressShip, createSteam } from './ship-xmas.js'

// What the ship looks like: collects its shapes into a few meshes and shows only those that matter from where you stand.
//   zones     west, middle, east: hull, decks, walls. Always drawn when in view
//   fine      small things, drawn within NEAR metres: the same three, and what hangs on the hull towards the quay
//   small     what lies on the tables in W and E: within 16 metres
//   rooms     what stands in W, A, E and the wheelhouse B (ship-rooms.js): drawn when you are inside or can see in
const { x: SX, z0, z1, y: Y, up: Y2, bridge: Y3 } = SHIP, CZ = (z0 + z1) / 2, H = Math.PI / 2, NEAR = 21, SPLIT = 12.6
const DARKS = { color: 0x4c555c, rust: 0.6 }

export function createLook({ K, P }) {
  const B = (n) => Object.assign(new ShipBuilder(), { name: n }), Z = { west: B('west'), mid: B('middle'), east: B('east') }, F = { west: B('west fine'), mid: B('middle fine'), east: B('east fine'), hull: B('hull fine') }, R = { W: B('room west'), A: B('room A'), E: B('room east'), B: B('wheelhouse') }, Q = { W: B('dinner'), E: B('toys') } /* what lies on the tables, for looking at from close by */, side = (x) => (x < -SPLIT ? 'west' : x > SPLIT ? 'east' : 'mid')
  const zone = (x) => Z[side(x)], fine = (x) => F[side(x)], room = () => Z.mid, top = Z.mid, both = (fn) => { fn(-1); fn(1) }, rust = B('rust'), rng = createRng(2412), radar = B('radar')
  const boxes = [] // what stands on the main deck: drifts gather round it
  const stands = (x, y, z, w, d) => { if (y === Y) boxes.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]) }
  const body = (b, x, y, z, w, h, d, o = {}) => b.slab(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, { color: PAINT.house, rust: 1, bevel: 0.025, skip: '-y', ...o })
  const box = (o = {}) => (x, y, z, w, h, d) => { stands(x, y, z, w, d); body(o.b || zone(x), x, y, z, w, h, d, { ...DARKS, ...o }) }
  /** Something flat on the deck, seen from above. x, z: its middle, yaw: turned round. */
  const lying = (b, x, y, z, yaw, fn) => b.at(x, y, z, yaw, () => { b.push(new THREE.Matrix4().makeRotationX(-H)); fn(b); b.pop() })
  /** Runs fn with +z pointing away from a wall. face: 'x' or 'z', s: the way it looks. */
  const on = (b, x, y, z, face, s, fn) => b.at(x, y, z, face === 'x' ? s * H : s > 0 ? 0 : Math.PI, () => fn(b))
  const drip = (x, y, z, face, s, name, w, h, k = 1) => run(rust, name, (dx, dy) => [face === 'x' ? [x + s * 0.004, y + dy, z - s * dx] : [x + s * dx, y + dy, z + s * 0.004], face === 'x' ? [s, 0, 0] : [0, 0, s]], w, h, k)
  const hullRun = (x, y, k, name, w, h, a = 1) => run(rust, name, (dx, dy) => onHull(x + dx, y + dy, k, 0.004), w, h, a, 3)

  /** Guard rail: posts with a foot, three bars, the top one thicker. */
  const railing = (a, c, h = 1.05, { gap = 1.6, foot = true } = {}) => {
    const n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / gap)), at = (t, dy) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + dy, a[2] + (c[2] - a[2]) * t]
    for (let i = 0; i <= n; i++) { const p = at(i / n, 0), b = zone(p[0]); b.bar(p, [p[0], p[1] + h, p[2]], 0.021, 6, TRIM); if (foot) { fine(p[0]).slab(p[0] - 0.055, p[1], p[2] - 0.055, p[0] + 0.055, p[1] + 0.016, p[2] + 0.055, { ...TRIM, sharp: true, bevel: 0 }); fine(p[0]).lathe(p[0], p[1] + h, p[2], [[0.028, -0.02], [0.032, 0], [0.022, 0.024], [0, 0.03]], 7, { layer: S.steel, ...TRIM, metal: 0 }) } }
    for (let i = 0; i < n; i++) for (const [k, r] of [[1, 0.024], [0.66, 0.011], [0.33, 0.011]]) { const p = at(i / n, h * k), q = at((i + 1) / n, h * k), b = zone((p[0] + q[0]) / 2); b.bar(p, q, r, 6, TRIM) }
  }
  /** Flat bar along the top of a wall. */
  const coping = (axis, at, from, to, y, gaps = [], b = Z.mid) => { let a = from; for (const g of [...gaps.map((o) => [o.from, o.to]).sort((p, q) => p[0] - q[0]), [to, to]]) { if (g[0] - a > 0.02) { if (axis === 'x') b.slab(a, y - 0.02, at - 0.08, g[0], y + 0.03, at + 0.08, { ...TRIM, rust: 1 }); else b.slab(at - 0.08, y - 0.02, a, at + 0.08, y + 0.03, g[0], { ...TRIM, rust: 1 }) } a = g[1] } }
  /** Steep ship's stairs: two side plates, treads of lozenge plate with a yellow edge, tube handrails. */
  const stairs = (low, high, w) => {
    const b = zone(low[0]), dx = high[0] - low[0], dy = high[1] - low[1], n = Math.round(dy / 0.2), s = Math.sign(dx), run = Math.abs(dx), z = low[2]
    for (let i = 0; i < n; i++) { const x = low[0] + dx * (i + 0.5) / n, y = low[1] + dy * (i + 1) / n - 0.03, d = run / n / 2 + 0.02; b.slab(x - d, y - 0.04, z - w / 2 + 0.05, x + d, y, z + w / 2 - 0.05, { color: 0x59626a, rust: 0, bevel: 0.004, sharp: true, skip: '+y' }); lying(b, x, y, z, H, (q) => strip(q, 'tread', -w / 2 + 0.05, w / 2 - 0.05, -d, d, 0, { shift: i * 0.37, snow: 0.35 })); fine(x).slab(x - s * d - 0.012, y - 0.042, z - w / 2 + 0.05, x - s * d + 0.026, y + 0.006, z + w / 2 - 0.05, { color: 0xd8b13a, rust: 0.2, bevel: 0, sharp: true }) }
    for (const k of [-1, 1]) { const e = z + k * (w / 2 - 0.025); b.beam([low[0], low[1] + 0.02, e], [high[0], high[1] - 0.06, e], 0.045, 0.27, { layer: S.steel, color: PAINT.house, rust: 0.8, metal: 0 }); railing([low[0], low[1] + 0.06, e], [high[0], high[1] + 0.06, e], 0.95, { gap: 1.1, foot: false }) }
  }

  // --- openings
  /** Steel door leaves, swung open flat against the wall beside the doorway. way: -1 / 1 which side, 0 = one leaf each side. */
  const door = (axis, at, s, o, way) => {
    const face = axis === 'x' ? 'z' : 'x', b = Math.abs(at) < 4 && o.y0 > Y ? Z.mid : axis === 'x' ? Z.mid : zone(at * 0.9), w = o.to - o.from, W = way ? Math.min(w - 0.14, 1.56) : w / 2 - 0.05
    for (const k of way ? [way] : [-1, 1]) { const q = k > 0 ? o.to + 0.1 + W / 2 : o.from - 0.1 - W / 2; on(b, axis === 'x' ? q : at, o.y0 + 0.04, axis === 'x' ? at : q, face, s, () => {
      panel(b, 'door', 0, 1.09, { w: W, h: 2.16, d: 0.085, stretch: [[0.30, 0.34], [0.66, 0.70]] }); const e = (axis === 'x' ? s * k : -s * k) * (W / 2 + 0.03); for (const y of [0.35, 1.8]) { b.bar([-e, y - 0.09, 0.05], [-e, y + 0.09, 0.05], 0.024, 7, TRIM); b.slab(Math.min(-e, -e * 0.86), y - 0.05, 0.03, Math.max(-e, -e * 0.86), y + 0.05, 0.06, { ...TRIM, sharp: true, bevel: 0 }) }
    }); if (axis === 'x') drip(q, o.y0 + 0.05 + 2.1, at + s * 0.09, face, s, 'run1', 0.5, 1.0, 0.8) }
  }
  /** Frame round an open window slot, with the steel flap hinged up above it. */
  const window = (at, s, o) => on(Z.mid, (o.from + o.to) / 2, 0, at + s * 0.07, 'z', s, (b) => { const w = o.to - o.from, h = o.y1 - o.y0, y = o.y0, f = { ...TRIM, rust: 0.8 }; b.slab(-w / 2 - 0.07, y - 0.07, -0.16, w / 2 + 0.07, y + 0.005, 0.045, f); b.slab(-w / 2 - 0.07, y + h - 0.005, -0.16, w / 2 + 0.07, y + h + 0.06, 0.045, f); for (const k of [-1, 1]) b.slab(k > 0 ? w / 2 - 0.005 : -w / 2 - 0.07, y, -0.16, k > 0 ? w / 2 + 0.07 : -w / 2 + 0.005, y + h, 0.045, f)
    const t = o.y0 > Y2 ? 0.36 : 0.58; b.slab(-w / 2 - 0.02, y + h + 0.085, 0.03, w / 2 + 0.02, y + h + 0.085 + t, 0.065, { color: PAINT.house, rust: 0.8 }); for (const x of [-w / 2 + 0.2, 0, w / 2 - 0.2]) { b.bar([x - 0.06, y + h + 0.08, 0.045], [x + 0.06, y + h + 0.08, 0.045], 0.018, 6, TRIM); b.slab(x - 0.02, y + h + 0.1, 0.06, x + 0.02, y + h + 0.05 + t, 0.085, { ...TRIM, bevel: 0.004 }) } })

  // --- lamps
  const lampBox = (b, x, y, z, w, h, d, o) => b.slab(x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2, { bevel: 0, sharp: true, ...o })
  const tubeLamp = (x, y, z, power, r = x < -4.5 ? 'W' : x > 4.5 ? 'E' : 'A') => { const b = Z.mid; lampBox(b, x, y, z, 1.3, 0.06, 0.16, { color: 0xe0ddd0, rust: 0 }); lampBox(b, x, y - 0.045, z, 1.2, 0.03, 0.1, { layer: S.glow, color: 0xffe2b4, metal: 6, rust: 0 }); K.lamp(x, y - 0.35, z, [1, 0.80, 0.56], power, { size: 0.7, halo: 0.4 }) }
  const wallLamp = (x, y, z, yaw, color, power) => { K.at(x, y, z, yaw, () => K.lamp(0, -0.25, 0.42, color, power, { size: 1.1 })); fine(x).at(x, y, z, yaw, () => cageLamp(fine(x), new THREE.Color(...color).getHex())) }

  // --- the hull: portholes, ports for the water, anchors, name and number
  const hullParts = () => {
    const tyres = []; for (let x = -28.5; x < 29; x += 4.75) if (P.gangs.every((g) => Math.abs(g - x) > 1.6)) tyres.push(x)
    for (const k of [-1, 1]) {
      const wall = (b, x, y, off, fn) => { const [p] = onHull(x, y, k, off); b.at(...p, k > 0 ? 0 : Math.PI, () => fn(b)) }
      for (let x = -27; x <= 27.1; x += 2.25) { if (k < 0 && (tyres.some((t) => Math.abs(t - x) < 0.72) || Math.abs(Math.abs(x) - 26) < 1.7)) continue; const lit = rng() < (Math.abs(x) < 13 ? 0.85 : 0.55); wall(zone(x), x, 0.62, 0.004, (b) => porthole(b, 0, 0, lit, { size: 0.52, ring: k < 0, glow: 0.7 + rng() * 0.5 })); hullRun(x, 0.40, k, rng() < 0.5 ? 'run1' : 'run3', 0.42, 0.8 + rng() * 0.7, 0.55 + rng() * 0.45) }
      for (let x = -29; x <= 29.1; x += 3.625) { if (Math.abs(x) < 13.3 || (k < 0 && P.gangs.some((g) => Math.abs(g - x) < 1.3))) continue; wall(zone(x), x, Y + 0.14, 0.006, (b) => panel(b, 'port', 0, 0, { d: 0.006, flat: true, h: 0.22 })); zone(x).at(x, Y + 0.14, CZ + k * (halfDeck(x) - 0.118), k > 0 ? Math.PI : 0, () => panel(zone(x), 'port', 0, 0, { d: 0.006, flat: true, h: 0.22 })); hullRun(x, Y + 0.02, k, 'run2', 0.7, 1.9, 1); if (k < 0) icicles(F.hull, rng, x - 0.17, x + 0.17, Y + 0.07, CZ + k * (halfDeck(x) + 0.03), { per: 26, long: 0.34, thick: 0.016 }) }
      for (const x of [-20.6, -11.2, -3.2, 5.6, 12.1, 19.4]) { const y = -0.35 + 0.3 * Math.sin(x); wall(zone(x), x, y, 0, (b) => { b.lathe(0, 0, 0, [[0.05, 0.02], [0.075, 0.03], [0.10, 0.02], [0.11, 0]].map(([r, h]) => [r, h]), 12, { layer: S.steel, ...TRIM, metal: 0 }) }); hullRun(x, y - 0.02, k, 'run3', 0.5, 1.2, 1) } // outlets
      if (k < 0) for (let x = -40; x < 41; x += 2.9) icicles(F.hull, rng, x, x + 0.9 + rng() * 1.2, 1.64, plating(x + 0.6, k, 1.66)[2] + k * 0.08, { per: 8, long: 0.30, thick: 0.014 })
      both((s) => {
        onPlating(zone(s * 26), 'number', s * 26, 0.45, k, 1.5, { seg: 4 }); onPlating(zone(s * 20), 'name', s * 21.2, 1.18, k, 0.52, { seg: 6 }); onPlating(zone(s * 39), 'marks', s * 40.2, -0.7, k, 1.5, { seg: 1 })
        // anchor in its hawse, with the chain going in
        const ax = s * 37.2, [p, n] = onHull(ax, 0.95, k, 0), yaw = Math.atan2(n[0], n[2]), pitch = -Math.asin(n[1]), b = zone(ax), IRON = { layer: S.steel, color: 0x4a4846, rust: 0.5, metal: 0 }
        b.at(...p, yaw, () => { b.push(new THREE.Matrix4().makeRotationX(H)); b.lathe(0, -0.02, 0, [[0.20, 0], [0.24, 0.10], [0.33, 0.13], [0.40, 0.08], [0.42, 0]], 18, { layer: S.steel, ...TRIM, metal: 0 }); b.lathe(0, 0.03, 0, [[0, 0], [0.24, 0]], 12, { layer: S.steel, color: 0x0c0d0e, rust: 0, metal: 0 }); b.pop(); b.bar([0, 0.02, 0.08], [0, -0.78, 0.17], 0.065, 8, IRON); b.slab(-0.15, -0.95, 0.06, 0.15, -0.72, 0.30, { ...IRON, bevel: 0.03 }); for (const q of [-1, 1]) { b.beam([q * 0.12, -0.84, 0.2], [q * 0.52, -0.40, 0.14], 0.13, 0.10, IRON); b.extrude([[q * 0.36, -0.60], [q * 0.70, -0.40], [q * 0.56, -0.06]].sort((e, f) => 0).reverse(), 0.10, 0.17, IRON) } b.geom(new THREE.TorusGeometry(0.10, 0.025, 6, 12).translate(0, 0.06, 0.12), IRON) }, pitch)
        hullRun(ax, 0.7, k, 'run2', 1.0, 2.2, 1); hullRun(ax + s * 0.3, 0.2, k, 'run1', 0.7, 1.8, 1)
      })
      for (let i = 0; i < 9; i++) { const x = -31 + i * 7.7 + rng() * 2; hullRun(x, 1.62, k, ['run1', 'run2', 'run3'][i % 3], 0.6 + rng() * 0.5, 1.6 + rng() * 1.6, 0.5 + rng() * 0.4) }
    }
    for (const x of tyres) { const b = F.hull; b.at(x, 0.5, z0 - 0.2, 0, () => { b.push(new THREE.Matrix4().makeRotationX(H)); P.tyre(b, 0.5, 0.26); b.pop() }); for (const q of [-0.16, 0.16]) b.bar([x + q, 0.95, z0 - 0.12], [x + q * 1.6, Y - 0.3, z0 - 0.03], 0.014, 5, { color: 0x4a4540, rust: 0 }) }
    // foredeck: chain from the windlass to the hawse, a small mast with a lamp at the very tip
    both((s) => { const b = zone(s * 38); for (const k of [-1, 1]) lying(b, 0, Y + 0.025, 0, 0, (q) => { q.push(new THREE.Matrix4().makeTranslation(s * 36.1, -(CZ + k * 0.45), 0).multiply(new THREE.Matrix4().makeRotationZ(s > 0 ? -k * 0.16 : Math.PI + k * 0.16))); strip(q, 'chain', 0, 3.7, -0.075, 0.075, 0, { snow: 0.25 }); q.pop() })
      for (const [x, k] of [[41.2, 1], [41.2, -1]]) lying(b, 0, Y + 0.03, 0, 0, (q) => { q.push(new THREE.Matrix4().makeTranslation(s * x, -(CZ + k * 0.9), 0)); panel(q, 'hatch', 0, 0, { d: 0.01, h: 0.8, flat: true, snow: 2 }); q.pop() })
      b.bar([s * 44.3, Y, CZ], [s * 44.6, Y + 3.4, CZ], 0.035, 7, TRIM); b.lathe(s * 44.6, Y + 3.4, CZ, [[0.05, 0], [0.06, 0.03], [0.06, 0.12], [0, 0.16]], 8, { layer: S.glow, color: 0xffe2b0, metal: 8, rust: 0 }); K.lamp(s * 44.6, Y + 3.5, CZ, [1, 0.8, 0.55], 0, { size: 1.0 }) })
  }

  // --- what hangs on the deckhouse and lies on the deck
  const outfit = () => {
    const b = Z.mid, f = F.mid, F0 = 23.2, F1 = 29.8
    both((s) => {
      on(b, 0, Y, F0, 'z', -1, () => { const x = (v) => -s * v
        for (const [v, lit] of [[6.15, 1], [7.55, 1], [8.75, 0]]) porthole(b, x(v), 1.62, lit, { size: 0.5, glow: 1.0 }); panel(f, 'fuse', x(9.72), 1.45, { d: 0.12 }); panel(f, 'hose', x(4.68), 1.30, { d: 0.13 }); panel(f, 'plate1', x(9.72), 1.86, { d: 0.012 }); panel(f, 'plate2', x(10.8), 2.34, { d: 0.01, h: 0.11 })
        pipe(f, [[x(12), 2.42, 0.06], [x(0.1), 2.42, 0.06]], 0.032); pipe(f, [[x(12), 2.33, 0.05], [x(5.05), 2.33, 0.05], [x(5.05), 0.03, 0.05]], 0.018, { ...PIPE, color: 0x8f6a4a }); pipe(f, [[x(9.60), 1.70, 0.05], [x(9.60), 2.40, 0.05]], 0.016); pipe(f, [[x(9.84), 1.70, 0.05], [x(9.84), 2.40, 0.05]], 0.016); pipe(f, [[x(11.72), 0.0, 0.07], [x(11.72), 2.42, 0.07]], 0.05); handwheel(f, x(11.72), 1.2, 0.15, 0.085)
        pipe(f, [[x(2.08), 0.0, 0.055], [x(2.08), 2.40, 0.055]], 0.022, { ...PIPE, color: 0x9a3a2c }); handwheel(f, x(2.08), 1.05, 0.12, 0.06) })
      drip(s * 6.15, Y + 1.40, F0, 'z', -1, 'run1', 0.4, 0.9); drip(s * 8.75, Y + 1.40, F0, 'z', -1, 'run3', 0.4, 1.1); drip(s * 9.72, Y + 1.2, F0, 'z', -1, 'run2', 0.5, 1.1); drip(s * 3.1, Y + 1.0, F0, 'z', -1, 'run2', 1.3, 0.95, 0.9); drip(s * 11.0, Y + 2.3, F0, 'z', -1, 'run2', 1.0, 1.9, 0.8)
      icicles(f, rng, s > 0 ? 1.2 : -11.8, s > 0 ? 11.8 : -1.2, Y2 - 0.19, F0 - 0.07, { per: 7, long: 0.20 })
      on(b, 0, Y, F1, 'z', 1, () => { const x = (v) => s * v; panel(f, 'louvre', x(0.86), 0.62, { d: 0.05, h: 0.6 }); panel(f, 'plate4', x(0.86), 1.10, { d: 0.01 }); for (const v of [6.35, 9.75]) porthole(b, x(v), 1.62, v < 8, { size: 0.5 }); lifebuoy(f, x(1.65), 1.45); pipe(f, [[x(12), 2.42, 0.06], [x(0), 2.42, 0.06]], 0.032); pipe(f, [[x(10.5), 0, 0.06], [x(10.5), 2.4, 0.06]], 0.04); handwheel(f, x(10.5), 1.1, 0.14, 0.08); panel(f, 'fuse', x(11.2), 1.35, { d: 0.12 }) })
      drip(s * 0.86, Y + 0.42, F1, 'z', 1, 'run2', 0.7, 0.42); drip(s * 6.35, Y + 1.4, F1, 'z', 1, 'run1', 0.4, 1.0); drip(s * 10.9, Y + 2.3, F1, 'z', 1, 'run2', 0.9, 1.9, 0.9); icicles(f, rng, s > 0 ? 0 : -12, s > 0 ? 12 : 0, Y2 - 0.19, F1 + 0.07, { per: 6, long: 0.22 })
      on(b, s * 12, Y, 0, 'x', s, () => { const x = (z) => -s * z; panel(b, 'plate1', x(23.62), 1.75, { d: 0.012 }); panel(b, 'fuse', x(23.6), 1.32, { d: 0.10, h: 0.42 }); pipe(b, [[x(23.3), 2.42, 0.05], [x(29.7), 2.42, 0.05]], 0.03); pipe(b, [[x(27.75), 0, 0.05], [x(27.75), 2.42, 0.05]], 0.035) }); drip(s * 12, Y + 2.35, 27.0, 'x', s, 'run2', 0.8, 1.6, 0.9); drip(s * 12, Y + 1.1, 23.6, 'x', s, 'run1', 0.4, 1.0)
      // lozenge plate where people step on board and through the doors, hatches and drains in the deck
      const flat = (x, z, w, d, yaw = 0) => lying(zone(x), x, Y + 0.012, z, yaw, (q) => { for (let i = 0; i < Math.round(d / 0.5); i++) strip(q, 'tread', -w / 2, w / 2, -d / 2 + i * 0.5, -d / 2 + (i + 1) * 0.5, 0, { shift: i * 1.3, snow: 2 }) })
      flat(s * 30, 21.4, 1.9, 1.5); flat(s * 14, 21.4, 1.9, 1.5); flat(s * 12.55, 24.85, 1.7, 1, H); flat(s * 3.3, 30.3, 1.8, 1); if (s > 0) flat(0, 22.7, 2, 1)
      for (const [x, z, h] of [[22.2, 22.4, 0.95], [15.6, 25.9, 0.95], [28.9, 24.6, 0.8], [33.4, 27.6, 0.9]]) lying(zone(s * x), s * x, Y + 0.018, z, 0, (q) => panel(q, 'hatch', 0, 0, { h, d: 0.012, snow: 2, flat: true }))
      for (const [x, z] of [[16.2, 20.95], [20.6, 20.95], [28, 20.95], [9.5, 20.95], [4, 20.95], [16.2, 32.0], [22, 32.0], [9, 32], [3, 32]]) lying(zone(s * x), s * x, Y + 0.008, z, 0, (q) => panel(q, 'drain', 0, 0, { h: 0.24, d: 0.004, snow: 2, flat: true }))
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = 2.62; lying(zone(s * 24.5), s * 24.5 + Math.cos(a) * r, Y + 0.010, CZ + Math.sin(a) * r, -a - H, (q) => strip(q, 'hazard', -0.30, 0.30, -0.06, 0.06, 0, { shift: i * 0.587, snow: 2 })) } // keep clear of the turning gun
      // cleats on the bulwark, coils of rope and hoses hung on it
      for (const x of [18.6, 23.0, 27.4]) { const c = fine(s * x), zz = z0 + 0.115; c.at(s * x, Y + 0.62, zz, 0, () => { panel(c, 'eye', 0, 0, { h: 0.2, d: 0.02 }); for (let j = 0; j < 3; j++) c.geom(new THREE.TorusGeometry(0.17 - j * 0.012, 0.018, 6, 18).scale(1, 1.35, 1).translate(0.01 * j, -0.14, 0.045 + j * 0.022), { layer: S.steel, color: 0xc2ad82, rust: 0.6, metal: 0 }) }) }
      for (const x of [16.6, 21.0]) { const c = fine(s * x); c.at(s * x, Y + 0.55, z1 - 0.115, Math.PI, () => lifebuoy(c, 0, 0)) }
    })
  }
  const ceilings = (y) => { for (const [a, b, n] of [[-11.86, -4.56, 'W'], [-4.44, 4.44, 'A'], [4.56, 11.86, 'E']]) { const r = Z.mid, st = r.tint(r.style({ layer: S.steel, color: PAINT.cream, rust: 0, metal: 0 })), v = (x, z) => r.vert(x, y, z, 0, -1, 0, x, z, st); r.outQuad(v(a, 23.34), v(b, 23.34), v(b, 29.66), v(a, 29.66), 0, -1, 0) } }

  // --- things on deck
  const LID = { color: PAINT.trim, rust: 1, bevel: 0.02 }
  const locker = (x, y, z, w, h, d) => { stands(x, y, z, w, d); const b = zone(x), long = w >= d, l = long ? w : d, t = long ? d : w; body(b, x, y, z, w - 0.05, h - 0.045, d - 0.05, { rust: 0.6, bevel: 0.012 }); b.slab(x - w / 2, y + h - 0.06, z - d / 2, x + w / 2, y + h, z + d / 2, LID)
    for (const s of [-1, 1]) on(b, long ? x : x + s * (t / 2 - 0.027), y, long ? z + s * (t / 2 - 0.027) : z, long ? 'z' : 'x', s, () => { const n = Math.max(1, Math.round((l - 0.1) / 0.8)), p = (l - 0.12) / n; for (let i = 0; i < n; i++) panel(b, 'bench', -l / 2 + 0.06 + p * (i + 0.5), (h - 0.05) / 2 + 0.03, { w: p - 0.04, h: h - 0.16, d: 0.022 }) }) }
  const cabinet = (x, y, z, w, h, d) => { stands(x, y, z, w, d); const b = zone(x); body(b, x, y, z, w - 0.05, h - 0.04, d - 0.05, { rust: 0.6, bevel: 0.012 }); b.slab(x - w / 2, y + h - 0.05, z - d / 2, x + w / 2, y + h, z + d / 2, LID); on(b, x, y, z + d / 2 - 0.027, 'z', 1, () => { for (const k of [-1, 1]) panel(b, 'locker', k * (w - 0.08) / 4, h / 2, { w: (w - 0.12) / 2, h: h - 0.14, d: 0.024 }) }) }
/** Ready rack by the turret: six shells wrapped as presents stand in a steel box, noses and bows sticking out. */
  const ammo = (x, y, z, w, h, d) => {
    stands(x, y, z, w, d); const b = zone(x), f = fine(x), T = y + 0.50, o = { color: 0x7d8a66, rust: 0.6, bevel: 0.015 }; body(b, x, y, z, w - 0.05, 0.50, d - 0.05, o); for (const s of [-1, 1]) { b.slab(x - w / 2, T - 0.06, z + s * (d / 2 - 0.03) - 0.03, x + w / 2, T + 0.012, z + s * (d / 2 - 0.03) + 0.03, { ...o, rust: 1 }); b.slab(x + s * (w / 2 - 0.03) - 0.03, T - 0.06, z - d / 2 + 0.05, x + s * (w / 2 - 0.03) + 0.03, T + 0.012, z + d / 2 - 0.05, { ...o, rust: 1 }) }
    for (const s of [-1, 1]) { on(b, x, y, z + s * (d / 2 - 0.027), 'z', s, () => panel(b, 'case', 0, 0.235, { w: w - 0.08, h: 0.38, d: 0.024 })); on(b, x + s * (w / 2 - 0.027), y, z, 'x', s, () => { b.bar([-0.14, 0.3, 0.05], [0.14, 0.3, 0.05], 0.014, 6, TRIM); for (const k of [-1, 1]) b.bar([k * 0.14, 0.3, 0], [k * 0.14, 0.3, 0.05], 0.014, 6, TRIM) }) }
    for (const [i, k] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]]) { const X = x + i * 0.46, Zz = z + k * 0.25, n = 'ABC'[(i + 1 + (k > 0 ? 2 : 0)) % 3]; b.lathe(X, T, Zz, [[0.185, 0], [0.185, 0.025], [0.165, 0.03]], 14, { layer: S.steel, ...TRIM, metal: 0 }); b.lathe(X, T, Zz, [[0.12, 0], [0.10, 0.22], [0.05, 0.38], [0, 0.40]], 7, { layer: S.steel, color: { A: 0x1c3560, B: 0x3c7a50, C: 0xe2dac4 }[n], rust: 0, metal: 0 }); put(f, 'shell' + n, X, y + 0.055, Zz, (i * 0.5 + (k < 0 ? Math.PI : 0)) * (x < 0 ? 1 : -1)) }
    for (const s of [-1, 1]) { for (const k of [-1, 1]) b.bar([x + s * (w / 2 - 0.04), T, z + k * (d / 2 - 0.04)], [x + s * (w / 2 - 0.04), y + 0.80, z + k * (d / 2 - 0.04)], 0.016, 6, TRIM); b.bar([x - w / 2 + 0.04, y + 0.80, z + s * (d / 2 - 0.04)], [x + w / 2 - 0.04, y + 0.80, z + s * (d / 2 - 0.04)], 0.016, 6, TRIM); b.bar([x + s * (w / 2 - 0.04), y + 0.80, z - d / 2 + 0.04], [x + s * (w / 2 - 0.04), y + 0.80, z + d / 2 - 0.04], 0.016, 6, TRIM) }
  }
  const hatch = (x, y, z, w, h, d) => { stands(x, y, z, w, d); const b = zone(x); body(b, x, y, z, w - 0.08, h - 0.10, d - 0.08, { rust: 0.7, bevel: 0.02 }); b.slab(x - w / 2, y + h - 0.12, z - d / 2, x + w / 2, y + h - 0.02, z + d / 2, LID); lying(b, x, y + h - 0.018, z, 0, (q) => panel(q, 'hatch', 0, 0, { w: w - 0.25, h: d - 0.22, d: 0.018, snow: 1 })); for (const s of [-1, 1]) { on(b, x, y, z + s * (d / 2 - 0.04), 'z', s, () => { for (const k of [-0.62, 0, 0.62]) b.slab(k - 0.02, 0.02, 0, k + 0.02, h - 0.12, 0.04, { ...TRIM, bevel: 0.005 }); panel(b, 'louvre', 0.31, 0.48, { h: 0.36, d: 0.02 }) }); on(b, x + s * (w / 2 - 0.04), y, z, 'x', s, () => { for (const k of [-0.5, 0.5]) b.slab(k - 0.02, 0.02, 0, k + 0.02, h - 0.12, 0.04, { ...TRIM, bevel: 0.005 }); porthole(b, 0, 0.5, true, { size: 0.42 }) }) } }
  const capstan = (x, y, z, w, h, d) => { stands(x, y, z, w, d); const b = zone(x), o = { layer: S.steel, color: PAINT.house, rust: 0.7, metal: 0 }; body(b, x, y, z, w, 0.34, d, { ...DARKS, bevel: 0.04 }); for (const s of [-1, 1]) { b.at(x, y + 0.34, z + s * 0.48, 0, () => { b.lathe(0, 0, 0, [[0.40, 0], [0.38, 0.05], [0.27, 0.12], [0.24, 0.30], [0.25, 0.52], [0.36, 0.64], [0.37, 0.72], [0.30, 0.80], [0.12, 0.84], [0, 0.85]], 22, o); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; b.at(Math.cos(a) * 0.262, 0.32, Math.sin(a) * 0.262, -a, () => b.slab(-0.03, -0.18, -0.022, 0.03, 0.2, 0.022, { ...TRIM, bevel: 0.01 })) } for (let j = 0; j < 4; j++) b.geom(new THREE.TorusGeometry(0.285 + (j % 2) * 0.004, 0.024, 6, 22).rotateX(H).translate(0, 0.17 + j * 0.047, 0), { layer: S.steel, color: 0xb79f72, rust: 0.4, metal: 0 }) }) } body(b, x - Math.sign(x) * 0.62, y + 0.34, z, 0.5, 0.52, 0.66, { color: PAINT.house, bevel: 0.03 }); on(b, x - Math.sign(x) * 0.87, y, z, 'x', -Math.sign(x), () => { panel(b, 'gauge', -0.15, 0.66, { d: 0.03, h: 0.2 }); handwheel(b, 0.16, 0.62, 0.06, 0.09) }) }
  const vent = (x, y, z) => { stands(x, y, z, 0.9, 0.9); zone(x).lathe(x, y, z, [[0.45, 0], [0.45, 0.03], [0.33, 0.05], [0.31, 0.9]], 20, { layer: S.steel, color: PAINT.house, rust: 0.7, metal: 0 }); zone(x).lathe(x, y, z, [[0.29, 0.93], [0.45, 0.93], [0.455, 1.0], [0.42, 1.12], [0.28, 1.25], [0.1, 1.3], [0, 1.3]], 20, { layer: S.steel, color: PAINT.trim, rust: 1, metal: 0 }); for (let i = 0; i < 4; i++) { const a = i * H + 0.4; zone(x).bar([x + Math.cos(a) * 0.325, y + 0.5, z + Math.sin(a) * 0.325], [x + Math.cos(a) * 0.40, y + 0.95, z + Math.sin(a) * 0.40], 0.014, 5, TRIM) } fine(x).at(x, y, z + 0.33, 0, () => handwheel(fine(x), 0, 0.62, 0.09, 0.10)) }
  const bollards = (x, y, z) => { stands(x, y, z, 0.7, 0.7); const b = zone(x), o = { layer: S.steel, color: 0x4a5258, rust: 0.8, metal: 0 }; b.slab(x - 0.35, y, z - 0.33, x + 0.35, y + 0.05, z + 0.33, DARKS); for (const s of [-1, 1]) { b.lathe(x + s * 0.18, y + 0.05, z, [[0.13, 0], [0.12, 0.03], [0.115, 0.6], [0.145, 0.64], [0.145, 0.70], [0.12, 0.74], [0, 0.75]], 16, o); for (let j = 0; j < 4; j++) b.geom(new THREE.TorusGeometry(0.138, 0.022, 6, 16).rotateX(H + (j % 2 ? 0.16 : -0.16) * s).translate(x + s * 0.18, y + 0.20 + j * 0.05, z), { layer: S.steel, color: 0xb79f72, rust: 0.5, metal: 0 }) } }

  // --- funnels and mast
  const funnel = (x, y, z) => {
    const b = Z.mid, o = (c, r = 0.8) => ({ layer: S.steel, color: c, rust: r, metal: 0 }); b.lathe(x, y, z, [[1.02, 0], [0.98, 0.22], [0.90, 0.30], [0.86, 1.9]], 24, o(PAINT.house)); b.lathe(x, y, z, [[0.86, 1.9], [0.845, 2.45]], 24, o(0xb23a2c, 0.4)); b.lathe(x, y, z, [[0.845, 2.45], [0.83, 2.95]], 24, o(PAINT.house, 0.4)); b.lathe(x, y, z, [[0.83, 2.95], [0.82, 3.6], [0.89, 3.65], [0.89, 3.88], [0.85, 3.92], [0.74, 3.9], [0.70, 3.0]], 24, o(0x25292c, 0.6)); b.lathe(x, y, z, [[0.71, 3.35], [0, 3.35]], 16, { layer: S.steel, color: 0x070809, rust: 0, metal: 0 })
    for (const h of [1.88, 2.96]) b.lathe(x, y + h - 0.03, z, [[0.86, 0], [0.885, 0.01], [0.885, 0.05], [0.85, 0.06]], 24, o(PAINT.trim, 0.8)); for (const s of [-1, 1]) { pipe(b, [[x + s * 0.55, y, z + 0.80], [x + s * 0.55, y + 4.15, z + 0.72]], 0.045, { ...PIPE, color: 0x7d858a }); }
    const f = F.mid; f.at(x, y, z - 0.90, Math.PI, () => { panel(f, 'louvre', 0, 0.75, { d: 0.06, h: 0.55 }); for (let i = 0; i < 9; i++) { const h = 1.2 + i * 0.3, d = -0.02 - i * 0.008; f.bar([-0.17, h, 0.08 + d], [0.17, h, 0.08 + d], 0.012, 5, TRIM); for (const k of [-1, 1]) f.bar([k * 0.17, h, d - 0.03], [k * 0.17, h, 0.08 + d], 0.012, 5, TRIM) } })
    for (let i = 0; i < 4; i++) { const a = i * H + 0.7; b.bar([x + Math.cos(a) * 0.87, y + 3.65, z + Math.sin(a) * 0.87], [x + Math.cos(a) * 1.0, y + 3.1, z + Math.sin(a) * 1.0], 0.012, 4, TRIM) }
  }
  const mast = (x, y, z) => { // a stout pole up to head height and beyond, then platforms, yards, lamps and the radar
    const b = Z.mid, o = { layer: S.steel, color: PAINT.house, rust: 0.6, metal: 0 }; b.lathe(x, y, z, [[0.38, 0], [0.38, 0.05], [0.31, 0.10], [0.29, 1.4], [0.24, 4.0], [0.17, 6.6], [0.10, 9.4], [0, 9.45]], 14, o)
    b.at(x, y, z + 0.28, 0, () => { for (let i = 0; i < 22; i++) { const h = 2.4 + i * 0.3, d = -i * 0.0085; b.bar([-0.15, h, 0.06 + d], [0.15, h, 0.06 + d], 0.011, 4, TRIM); for (const k of [-1, 1]) b.bar([k * 0.15, h, d - 0.06], [k * 0.15, h, 0.06 + d], 0.010, 4, TRIM) } })
    for (const [h, r] of [[3.1, 0.85], [6.3, 0.6]]) { b.lathe(x, y + h, z, [[0.2, -0.32], [r, -0.04], [r, 0.02], [0.15, 0.02]], 14, o); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = [x + Math.cos(a) * r * 0.95, y + h, z + Math.sin(a) * r * 0.95], a2 = a + Math.PI / 4, c2 = [x + Math.cos(a2) * r * 0.95, y + h, z + Math.sin(a2) * r * 0.95]; b.bar(c, [c[0], c[1] + 0.7, c[2]], 0.014, 5, TRIM); b.bar([c[0], c[1] + 0.7, c[2]], [c2[0], c2[1] + 0.7, c2[2]], 0.014, 5, TRIM); b.bar([c[0], c[1] + 0.36, c[2]], [c2[0], c2[1] + 0.36, c2[2]], 0.009, 4, TRIM) } }
    for (const [h, w] of [[4.7, 5.4], [7.7, 3.0]]) { b.lathe(x, y + h, z, [[0.24, -0.08], [0.24, 0.08]], 10, o); for (const s of [-1, 1]) { b.bar([x, y + h, z], [x + s * w / 2, y + h + 0.12, z], 0.045, 7, o); b.bar([x + s * w / 4, y + h + 0.05, z], [x, y + h - 0.7, z], 0.022, 5, o); for (const q of [0.45, 0.72, 0.97]) { const X = x + s * w / 2 * q, Yy = y + h + 0.12 * q; b.bar([X, Yy, z], [X, Yy + 0.35, z], 0.016, 5, TRIM); b.lathe(X, Yy + 0.35, z, [[0.03, 0], [0.045, 0.02], [0.045, 0.14], [0.02, 0.18], [0, 0.18]], 7, { layer: S.steel, color: 0xe8e8e2, rust: 0.6, metal: 0 }) } } }
    both((s) => { b.at(x + s * 0.62, y + 3.25, z - 0.62, s * 0.25, () => { b.push(new THREE.Matrix4().makeRotationX(-H + 0.45)); b.lathe(0, 0, 0, [[0.12, -0.2], [0.17, -0.16], [0.19, 0.1]], 14, o); b.lathe(0, 0.08, 0, [[0, 0], [0.18, 0]], 14, { layer: S.glow, color: 0xffe4b8, metal: 5, rust: 0 }); b.pop() }, 0) }) // two searchlights over the bridge
    b.lathe(x, y + 9.45, z, [[0.05, 0], [0.07, 0.03], [0.07, 0.15], [0, 0.2]], 8, { layer: S.glow, color: 0xffe8c0, metal: 5, rust: 0 })
    // radar: turns round its own foot, see update()
    b.lathe(x, y + 6.32, z - 0.36, [[0.16, 0], [0.16, 0.22], [0.10, 0.28], [0, 0.28]], 12, o); const r = radar, D = 2.7; for (const h of [0.10, 0.42, 0.74]) r.bar([-D / 2, h, 0.10 + 0.0], [D / 2, h, 0.10], 0.018, 5, TRIM); for (let i = 0; i <= 14; i++) { const X = -D / 2 + D * i / 14, bow = 0.16 * (1 - (2 * X / D) ** 2); r.bar([X, 0.06, 0.12 - bow * 0.2], [X, 0.78, 0.12 - bow * 0.2], 0.008, 4, TRIM) } r.slab(-D / 2, 0.06, 0.085, D / 2, 0.78, 0.10, { color: 0x8a939a, rust: 0.4, bevel: 0.004 }); r.slab(-0.2, 0, -0.16, 0.2, 0.30, 0.10, { color: PAINT.house, rust: 0.6 }); r.bar([0, 0.3, 0.02], [0, 0.42, 0.62], 0.022, 5, TRIM); r.slab(-0.14, 0.36, 0.56, 0.14, 0.48, 0.68, TRIM)
  }
  /** Baked things are put in when they are loaded: name, place, turned round, size. */
  const later = [], put = (b, name, x, y, z, yaw = 0, k = 1) => later.push([b, name, x, y, z, yaw, k]), rooms = createRooms({ R, on, lying, put, mid: Z.mid, K })
  const GUN = !!MODELS.ship.gun, centres = [-1, 1].map((s) => new THREE.Vector3(s * 24.5, Y, CZ)); let guns_ = null
  /** What stands still round a turret. The turret itself is a mesh of its own: ship-guns.js. */
  const turret = (s) => {
    const X = s * 24.5, b = zone(X); boxes.push([X - 2.3, CZ - 2.3, X + 2.3, CZ + 2.3]); if (!GUN) return b.slab(X - 2.05, Y, CZ - 1.95, X + 2.05, Y + 2.8, CZ + 1.95, { ...DARKS, bevel: 0.05 })
    for (const i of [-1, 1]) for (const k of [-1, 1]) { // in the corners: two vents and two switch posts
      const x = X + i * 1.88, z = CZ + k * 1.78, o = { layer: S.steel, color: 0x8b98a1, rust: 0.8, metal: 0 }
      if (i * s < 0) { b.lathe(x, Y, z, [[0.17, 0], [0.17, 0.02], [0.125, 0.04], [0.12, 1.0], [0.135, 1.01], [0.135, 1.05]], 14, o); b.lathe(x, Y, z, [[0.12, 1.09], [0.185, 1.08], [0.19, 1.13], [0.15, 1.22], [0.05, 1.27], [0, 1.27]], 14, { ...o, rust: 1 }); on(b, x, Y, z + k * 0.115, 'z', k, () => handwheel(b, 0, 0.72, 0.06, 0.07)); continue }
      body(b, x, Y, z, 0.24, 0.05, 0.24, { ...DARKS, bevel: 0.01 }); b.slab(x - 0.055, Y + 0.05, z - 0.055, x + 0.055, Y + 0.78, z + 0.055, { color: 0x8b98a1, rust: 0.5 }); b.slab(x - 0.15, Y + 0.76, z - 0.11, x + 0.15, Y + 1.20, z + 0.11, { color: 0x8b98a1, rust: 1, bevel: 0.02 }); on(b, x, Y, z + k * 0.112, 'z', k, () => panel(b, 'fuse', 0, 0.98, { h: 0.36, w: 0.26, d: 0.035 })); b.bar([x, Y + 0.05, z - k * 0.075], [x, Y + 0.8, z - k * 0.075], 0.018, 6, { color: 0x3c4246, rust: 0 })
    }
  }
  /** Has to run while the map is being laid out: bulbs, wreaths and snowmen are the map's own. */
  const christmas = () => dressShip({ K, zone, fine, put, gangs: P.gangs })
  const guns = (consoleAt) => (guns_ = createGuns({ centres, consoleAt }))

  const hook = {
    group: null,
    mount(w) {
      const t0 = performance.now(), group = new THREE.Group(); group.name = 'ship'; hook.group = group; const marks = [], mark = (n) => marks.push(`${n} ${Math.round(performance.now() - t0)}`); outfit(); rooms.dress(); let parts = null
      if (MODELS.ship.props) { const P_ = bakedParts(MODELS.ship.props, S.props, { snow: 0 }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); for (const [b, n, x, y, z, yaw, k] of later) if (P_[n]) stamp(b === R.W ? Q.W : b === R.E ? Q.E : b, P_[n], m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(k, k, k))) }
      if (GUN) { parts = bakedParts(MODELS.ship.gun, S.gun); both((s) => stamp(zone(s * 24.5), parts.base, new THREE.Matrix4().makeTranslation(s * 24.5, Y, CZ))) } mark('outfit')
      boxes.push([-31, z0 - 1, 31, z0 + 0.12, 1.3], [-31, z1 - 0.12, 31, z1 + 1, 1.0], [-12, 23.2, 12, 29.8, 1.2]); both((s) => boxes.push([Math.min(s * 39.9, s * 41), CZ - 2.5, Math.max(s * 39.9, s * 41), CZ + 2.5]))
      const walks = [[-31, 22.1, 31, 22.1, 0.9], [-31, 31.0, 31, 31.0, 0.8], ...P.gangs.map((x) => [x, 20.4, x, 22.4, 1.0]), [0, 21, 0, 23.4, 1.1]]; both((s) => walks.push([s * 21, 22.3, s * 21, 31, 0.9], [s * 29.2, 22.3, s * 29.2, 31, 0.8], [s * 12.6, 24.85, s * 21, 23.6, 0.9], [s * 16.6, 28.85, s * 21, 28.6, 0.9], [s * 3.3, 29.8, s * 3.3, 31, 0.9], [s * 29, 26.5, s * 38, 26.5, 0.6]))
      const deck = deckMap(boxes, walks); mark('snow'); const skin = createSkin({ renderer: w.renderer, surf: w.surf, model: MODELS.ship, deck }), _ = mark('pictures'), mesh = (b, material = skin.material) => { if (!b.count) return null; const m = new THREE.Mesh(b.build(), material); m.name = 'ship ' + b.name; m.receiveShadow = material === skin.material; m.matrixAutoUpdate = false; group.add(m); return m }
      hook.meshes = { zones: Object.values(Z).map((b) => mesh(b)), fine: Object.values(F).map((b) => mesh(b)), rooms: Object.fromEntries(Object.entries(R).map(([k, b]) => [k, mesh(b)])), small: { W: mesh(Q.W), E: mesh(Q.E) }, rust: mesh(rust, skin.overlay), radar: mesh(radar) }; hook.meshes.rust.renderOrder = 1; const r = hook.meshes.radar; r.position.set(0, Y3 + 6.62, 27.84); r.matrixAutoUpdate = true; if (parts) guns_.mount(parts, skin.material, group); hook.steam = createSteam([[-9.5, Y2 + 3.7, 26.3], [9.5, Y2 + 3.7, 26.3]]); group.add(hook.steam); w.root.add(group); const all = [...hook.meshes.zones, ...hook.meshes.fine, ...Object.values(hook.meshes.rooms), ...Object.values(hook.meshes.small), hook.meshes.rust].filter(Boolean); for (const m of all) m.geometry.computeBoundingBox(); watch(w.scene, all, () => guns_)
      console.info(`[ship] ${Math.round(performance.now() - t0)} ms (${marks.join(', ')}), ${[...Object.values(Z), ...Object.values(F), ...Object.values(R), ...Object.values(Q), rust, radar].map((b) => `${b.name} ${b.triangles}`).join(', ')}`)
    },
    update(dt, camera) {
      const m = hook.meshes; if (!m) return; const show = (o, v) => { if (o) o.visible = o.userData.want = v }; const p = camera.position, dx = (c) => Math.hypot(Math.max(Math.abs(p.x - c) - 12, 0), p.z - CZ, p.y - 3)
      for (let i = 0; i < 3; i++) show(m.fine[i], dx((i - 1) * 25) < NEAR && (i === 1 || p.y > 2.75 /* from the quay you do not see what stands on deck */)); show(m.fine[3], p.z < 21.5 && Math.hypot(Math.max(Math.abs(p.x) - 36, 0), p.z - z0, p.y - 2) < 24); const q = m.rooms, in_ = p.y < Y2 && Math.abs(p.x) < 12.2 && p.z > 22.9 && p.z < 30.1, far = Math.hypot(Math.max(Math.abs(p.x) - 12, 0), Math.max(23.2 - p.z, p.z - 29.8, 0), Math.max(p.y - 6, 0)), deck = p.y > 2.9 /* from the quay you only see the ceilings */, slit = deck && far < 9 && Math.abs(p.x) < 13; show(q.A, in_ || far < 24); show(q.W, in_ || slit || (deck && p.x < -11.8 && far < 24)); show(q.E, in_ || slit || (deck && p.x > 11.8 && far < 24)); show(q.B, far < 20 && p.y > Y2); for (const k of ['W', 'E']) show(m.small[k], q[k].userData.want && far < 16)
      m.radar.rotation.y += dt * 0.55; hook.steam.userData.update(dt); guns_?.update(dt, camera)
    },
  }
  return { zone, fine, room, top, railing, box: box(), stairs, hull: hullParts, door, window, ceilings, coping, tubeLamp, wallLamp, funnel, mast, turret, guns, hook, christmas,
    ...Object.fromEntries(['chartTable', 'rack', 'roomTable', 'roomTall', 'roomLow', 'radioRack', 'helm'].map((n) => [n, Object.assign(rooms[n], { inside: true })])), locker, cabinet, console: rooms.console, ammo, hatch, capstan, vent, bollards }
}

/** Draws only the parts whose box the camera can see. The parts are long, and the ball three.js puts around each of them reaches you even when you look the other way.
 *  Asked for every picture, just before it is drawn, so a cut in the film never shows a hole. A mesh with frustumCulled = false is always drawn (the warm-up of the map). */
function watch(scene, list, guns) {
  const view = new THREE.Frustum(), m = new THREE.Matrix4(), before = scene.onBeforeRender
  scene.onBeforeRender = (renderer, sc, camera, target) => {
    before.call(scene, renderer, sc, camera, target); if (!camera.layers.isEnabled(0)) return // the mirrors: the ship is not in them
    view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    for (const o of list) if (o.frustumCulled) o.visible = o.userData.want !== false && view.intersectsBox(o.geometry.boundingBox)
    guns()?.look(view)
  }
}
