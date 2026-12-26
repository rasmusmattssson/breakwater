import * as THREE from 'three'
import { L } from './geo.js'
import { SIGN } from './signs.js'
import { ribs } from './containers.js'
import { HIT, panes, steps, wood, steel } from './hits.js'

// The warehouse: steel frame, ribbed cladding on a concrete plinth, roof lights,
// an upper deck with catwalks, two inner stairs and one outside.
export function installWarehouse(K, P) {
  const SOD = [1, 0.52, 0.17]
  const { V, D, S, sign, block, vary } = P, flat = { noBevel: true, bevel: 0 }
  const OUT = { layer: L.clad, color: 0x7f978f, rust: 0.55 }, IN = { layer: L.clad, color: 0xb4b3a8, rust: 0.3 }, STEEL = { color: 0x5c6b70, rust: 0.4, bevel: 0.006 }, YEL = { color: 0xb02630, rust: 0.25 }, TRIM = { color: 0x1f4f3a, rust: 0.45, bevel: 0.01 }
  const PL = 1.0, T = 0.3
  /** I-beam between two points; w flange width, h depth. */
  const ibeam = (b, a, c, w, h, o = STEEL) => { const y = (dy) => [[a[0], a[1] + dy, a[2]], [c[0], c[1] + dy, c[2]]]; const f = 0.018; b.beam(...y(h / 2 - f / 2), w, f, { ...o, ...flat }); b.beam(...y(-h / 2 + f / 2), w, f, { ...o, ...flat }); b.beam(a, c, 0.014, h, { ...o, ...flat }) }
  const post = (b, x, z, y0, y1, w, d, o = STEEL) => { b.box(x, (y0 + y1) / 2, z - d / 2 + 0.01, w, y1 - y0, 0.02, { ...o, ...flat }); b.box(x, (y0 + y1) / 2, z + d / 2 - 0.01, w, y1 - y0, 0.02, { ...o, ...flat }); b.box(x, (y0 + y1) / 2, z, 0.014, y1 - y0, d, { ...o, ...flat }) }

  /** Railing with posts, two rails and a kick plate, from a to c (sloped allowed). */
  P.railing = (a, c, { h = 1.05, color = YEL, kick = true, mid = 2, gap = 1.3 } = {}) => {
    const n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / gap)), at = (t, dy) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + dy, a[2] + (c[2] - a[2]) * t]
    for (let i = 0; i <= n; i++) { const p = at(i / n, 0); V.tube(p, [p[0], p[1] + h, p[2]], 0.02, 6, color); D.box(p[0], p[1] + 0.012, p[2], 0.1, 0.024, 0.1, { ...color, ...flat }) }
    for (let i = 0; i < mid; i++) V.tube(at(0, h * (1 - i * 0.48)), at(1, h * (1 - i * 0.48)), i ? 0.016 : 0.023, 7, color)
    if (kick) V.beam(at(0, 0.06), at(1, 0.06), 0.008, 0.1, { ...color, ...flat })
  }
  /** Open steel stairs. low, high: [x,y,z] on the walking line; collider is a ramp under the treads. */
  P.stairs = (low, high, w, { rails = [1, 1], open = false } = {}) => { // open: treads of steel grating
    K.ramp(low, high, w, 0.2, 'metal', (on) => { const n = Math.round((high[1] - low[1]) / 0.2); return steps(on, { n, w, depth: Math.hypot(high[0] - low[0], high[2] - low[2]) / n + 0.03, grating: open }) }) // bodies walk on the slab, bullets and looks go between the steps
    const dx = high[0] - low[0], dy = high[1] - low[1], dz = high[2] - low[2], run = Math.hypot(dx, dz), n = Math.round(dy / 0.2), sx = -dz / run, sz = dx / run, yaw = Math.atan2(dx, dz)
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = low[0] + dx * t, y = low[1] + dy * (i + 1) / n - 0.05, z = low[2] + dz * t; if (open) { const g = { layer: L.metal, color: 0x969c9a, rust: 0.75, ...flat }, td = run / n + 0.02; D.at(x, y, z, yaw, (b) => b.lod(9, (c) => { for (const q of [-1, 1]) { c.box(0, 0, q * td / 2, w - 0.1, 0.036, 0.012, g); c.box(q * (w / 2 - 0.056), 0, 0, 0.012, 0.05, td, g) } for (let q = -w / 2 + 0.11; q < w / 2 - 0.08; q += 0.052) c.box(q, 0.002, 0, 0.006, 0.030, td, g); for (const q of [-0.25, 0, 0.25]) c.box(0, 0.010, q * td, w - 0.1, 0.012, 0.006, g) }, (c) => { for (const q of [-0.36, -0.12, 0.12, 0.36]) c.box(0, 0, q * td, w - 0.1, 0.03, td * 0.15, g) }, 1.2)); S.at(x, y, z, yaw, (b) => b.box(0, 0, 0, w - 0.1, 0.03, td * 0.6, flat)) } else V.at(x, y, z, yaw, (b) => { b.box(0, 0, 0, w - 0.1, 0.035, run / n + 0.03, { layer: L.metal, color: 0x8f9494, rust: 0.7, bevel: 0.006 }); }); D.at(x, y, z, yaw, (b) => b.box(0, 0.012, -run / n / 2 - 0.004, w - 0.12, 0.03, 0.03, { ...YEL, ...flat })) }
    for (const s of [-1, 1]) {
      const o = [sx * s * (w / 2 - 0.03), sz * s * (w / 2 - 0.03)], a = [low[0] + o[0], low[1] - 0.02, low[2] + o[1]], c = [high[0] + o[0], high[1] - 0.1, high[2] + o[1]]
      V.beam([a[0], a[1] - 0.02, a[2]], [c[0], c[1] - 0.0, c[2]], 0.05, 0.26, { ...STEEL, bevel: 0.006 })
      if (rails[s > 0 ? 1 : 0]) P.railing([a[0], a[1] + 0.05, a[2]], [c[0], c[1] + 0.12, c[2]], { kick: false, h: 0.98 })
    }
  }
  /** High-bay lamp on a chain. */
  P.bay = (x, y, z, drop, power = 34) => { D.tube([x, y, z], [x, y + drop, z], 0.008, 5, { layer: L.metal }); D.lathe(x, y - 0.3, z, [[0.25, 0], [0.24, 0.02], [0.13, 0.2], [0.08, 0.3], [0, 0.31]], 16, { color: 0x55605e, rust: 0.4 }); D.lathe(x, y - 0.29, z, [[0, 0.005], [0.2, 0.005], [0.2, 0.05]], 14, { layer: L.glow, color: 0xffd9a0, glow: 7 }); S.box(x, y - 0.27, z, 0.4, 0.04, 0.4, { layer: L.glow, color: 0xffd9a0, glow: 7, ...flat }); K.lamp(x, y - 0.5, z, [1, 0.78, 0.5], power, { size: 1.5, halo: 0.6 }) }
  P.tubeLamp = (x, y, z, along, power = 7) => { const w = along === 'x' ? [1.3, 0.12] : [0.12, 1.3]; D.box(x, y, z, w[0], 0.06, w[1], { color: 0xc8c8c0, bevel: 0.01 }); D.box(x, y - 0.045, z, w[0] * 0.94, 0.03, w[1] * 0.4, { layer: L.glow, color: 0xffe9c8, glow: 6, ...flat }); S.box(x, y - 0.03, z, w[0] * 0.9, 0.04, w[1] * 0.9, { layer: L.glow, color: 0xffe9c8, glow: 6, ...flat }); K.lamp(x, y - 0.35, z, [1, 0.86, 0.66], power, { size: 0.7, halo: 0.4 }) }

  P.warehouse = ({ x: X, z: Z, eaves: E, ridge: R, floor2: F }) => {
    const slope = Math.atan2(R - E, Z), roofAt = (z) => E + (R - E) * (1 - Math.abs(z) / Z)
    // --- walls -----------------------------------------------------------------
    const skin = (axis, at, a, b, lo, hi) => { // cladding on both faces of a piece of wall, concrete below 1 m
      const s = Math.sign(at), put = (y0, y1) => {
        if (axis === 'x') { ribs(D, [s > 0 ? a : b, at + s * T / 2], [s, 0], [0, s], b - a, y0, y1, OUT, { pitch: 0.2, depth: 0.03 }); ribs(D, [s > 0 ? b : a, at - s * T / 2 + s * 0.03], [-s, 0], [0, -s], b - a, y0, y1, IN, { pitch: 0.2, depth: 0.03 }) }
        else { ribs(D, [at + s * T / 2, s > 0 ? b : a], [0, -s], [s, 0], b - a, y0, y1, OUT, { pitch: 0.2, depth: 0.03 }); ribs(D, [at - s * T / 2 + s * 0.03, s > 0 ? a : b], [0, s], [-s, 0], b - a, y0, y1, IN, { pitch: 0.2, depth: 0.03 }) }
      }
      const c = (y0, y1, t, o) => D.box(...(axis === 'x' ? [(a + b) / 2, (y0 + y1) / 2, at, b - a, y1 - y0, t] : [at, (y0 + y1) / 2, (a + b) / 2, t, y1 - y0, b - a]), { ...o, ...flat })
      if (lo < PL) { c(lo, Math.min(hi, PL), T + 0.06, { layer: L.concrete, color: 0xb9b3a6 }); if (hi > PL) { c(PL, PL + 0.05, T + 0.1, TRIM); put(PL + 0.05, hi) } } else put(lo, hi)
      if (hi < E - 0.01 || lo > 0.01) c(lo > 0.01 ? lo : hi - 0.01, lo > 0.01 ? lo + 0.01 : hi, T, TRIM)
      S.box(...(axis === 'x' ? [(a + b) / 2, (lo + hi) / 2, at, b - a, hi - lo, 0.16] : [at, (lo + hi) / 2, (a + b) / 2, 0.16, hi - lo, b - a]), { ...OUT, ...flat })
    }
    const frame = (axis, at, o, d = 0.42) => { // steel trim round an opening
      const w = o.to - o.from, h = o.y1 - o.y0, m = (o.from + o.to) / 2, t = 0.08, put = (u, y, wu, hy) => D.box(...(axis === 'x' ? [u, y, at, wu, hy, d] : [at, y, u, d, hy, wu]), TRIM)
      put(o.from + t / 2 - 0.02, o.y0 + h / 2, t, h); put(o.to - t / 2 + 0.02, o.y0 + h / 2, t, h); put(m, o.y1 - t / 2 + 0.02, w, t); if (o.y0 > 0.1 && !o.door) put(m, o.y0 + t / 2 - 0.02, w, t)
    }
    // concrete up to PL, two thin sheets above it
    const walls = (lo, hi, w, d) => (hi <= PL + 0.01 ? [{ at: [0, 0, 0], size: [w, hi - lo, d], surface: 'concrete' }] : lo >= PL - 0.01 ? HIT.clad : [{ at: [0, (PL - hi) / 2, 0], size: [w, PL - lo, d], surface: 'concrete' }, { at: [0, (PL - lo) / 2, 0], size: [w, hi - PL, d], hit: HIT.clad }])
    const wall = (axis, at, from, to, openings) => { K.wall({ axis, at, from, to, h: E, t: T, openings, surf: 'metal', hit: walls, piece: (a, b, lo, hi) => skin(axis, at, a, b, lo, hi) }); openings.forEach((o) => { frame(axis, at, o); if (o.glass) glass(axis, at, o); if (o.roll) roller(axis, at, o) }) }
    const glass = (axis, at, o) => {
      const w = o.to - o.from, h = o.y1 - o.y0, m = (o.from + o.to) / 2, y = (o.y0 + o.y1) / 2, n = Math.round(w / 0.85)
      K.col(...(axis === 'x' ? [m, y, at, w, h, 0.06] : [at, y, m, 0.06, h, w]), 'glass', { blocksSight: false, minimap: false, hit: panes(axis, w, h, n, 2) }) // glass.js draws a pane between every two bars
      for (let i = 1; i < n; i++) { const u = o.from + w * i / n; V.box(...(axis === 'x' ? [u, y, at, 0.045, h, 0.06] : [at, y, u, 0.06, h, 0.045]), { ...TRIM, ...flat }) } V.box(...(axis === 'x' ? [m, y, at, w, 0.045, 0.06] : [at, y, m, 0.06, 0.045, w]), { ...TRIM, ...flat })
    }
    const roller = (axis, at, o) => { // rolled-up shutter: housing, guides, bottom slat, painted jambs
      const s = Math.sign(at), w = o.to - o.from, m = (o.from + o.to) / 2, inn = at - s * 0.38
      const bx = (u, y, wu, hy, a2, d, st) => D.box(...(axis === 'x' ? [u, y, a2, wu, hy, d] : [a2, y, u, d, hy, wu]), st)
      bx(m, o.y1 + 0.22, w + 0.3, 0.46, inn, 0.46, { color: 0x6d777a, rust: 0.4, bevel: 0.03 }); for (let i = 0; i < 5; i++) bx(m, o.y1 - 0.02 - i * 0.075, w - 0.06, 0.066, at - s * 0.1, 0.03, { layer: L.metal, color: 0xb4b8b6, rust: 0.5, bevel: 0.012 }); bx(m, o.y1 - 0.42, w - 0.05, 0.08, at - s * 0.1, 0.05, { ...YEL, bevel: 0.01 })
      for (const q of [o.from + 0.1, o.to - 0.1]) { bx(q, o.y1 / 2, 0.09, o.y1, at - s * 0.2, 0.07, STEEL); bx(q + (q < m ? -0.24 : 0.24), 0.45, 0.14, 0.9, at + s * 0.3, 0.14, { ...YEL, bevel: 0.03 }) }
      for (const q of [o.from - 0.17, o.to + 0.17]) { const u = axis === 'x' ? [q, 1.35, at + s * (T / 2 + 0.05)] : [at + s * (T / 2 + 0.05), 1.35, q]; D.at(...u, axis === 'x' ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2, (b) => { b.push(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); b.quad([-1.2, -0.11, 0], [2.4, 0, 0], [0, 0.22, 0], { layer: L.sign, rect: SIGN.hazard, noEdge: true, color: 0xdddddd }); b.pop() }) }
    }
    const west = [{ from: 1.6, to: 5.6, y0: 0, y1: 2.9, roll: true }, { from: -4.2, to: 0.6, y0: 3.7, y1: 4.9, glass: true }, { from: 1.8, to: 5.4, y0: 3.75, y1: 4.9, glass: true }]
    const east = [{ from: -1.4, to: 2.6, y0: 0, y1: 2.85, roll: true }, { from: -4.4, to: -1.8, y0: 4.3, y1: 5.3, glass: true }]
    const north = [{ from: -7, to: -4.4, y0: 0, y1: 2.75, roll: true }, { from: 5, to: 7.6, y0: 0, y1: 2.75, roll: true }, { from: -2.4, to: 0.2, y0: F + 0.95, y1: F + 1.95 }, { from: 9.7, to: 11.5, y0: F, y1: F + 2.1, door: true }]
    const south = [{ from: -9.4, to: -5.4, y0: 0, y1: 3.1, roll: true }, { from: 4, to: 5.8, y0: 0, y1: 2.4 }, { from: 3.6, to: 5.8, y0: F + 0.95, y1: F + 1.95 }, { from: 7.8, to: 10, y0: F + 0.95, y1: F + 1.95 }, { from: -11.6, to: -4.6, y0: 4.05, y1: 5.2, glass: true }]
    wall('z', -X, -Z, Z, west); wall('z', X, -Z, Z, east); wall('x', -Z, -X, X, north); wall('x', Z, -X, X, south)
    for (const s of [-1, 1]) { // gables
      ribs(D, [s * (X + T / 2), s * Z], [0, -s], [s, 0], 2 * Z, E, (q) => roofAt(Z - q), OUT, { pitch: 0.2, depth: 0.03 }); ribs(D, [s * (X - T / 2 + 0.03), -s * Z], [0, s], [-s, 0], 2 * Z, E, (q) => roofAt(Z - q), IN, { pitch: 0.2, depth: 0.03 })
      for (const [y, w] of [[E + 0.28, 11.4], [E + 0.84, 6.4], [E + 1.35, 2.4]]) { K.col(s * X, y, 0, T, 0.56, w, 'metal', { minimap: false, hit: HIT.clad }); S.box(s * X, y, 0, 0.16, 0.56, w + 2, { ...OUT, ...flat }) }
      D.box(s * (X + 0.2), E - 0.02, 0, 0.06, 0.14, 2 * Z + 0.3, TRIM)
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) D.box(sx * (X + 0.02), E / 2 + 0.5, sz * (Z + 0.02), T + 0.08, E - 1, T + 0.08, TRIM)

    // --- roof ----------------------------------------------------------------------
    const over = 0.45, len = Z / Math.cos(slope) + over, xr = X + 0.45, lights = [-8.6, -3, 3, 8.6], lw = 1.7, l0 = 2.2, l1 = 5.4 // roof light: from l0 to l1 below the ridge
    for (const s of [-1, 1]) {
      // local frame: x along the ridge, z down the slope from the ridge
      const inRoof = (fn) => { for (const b of [V, D, S]) b.push(new THREE.Matrix4().makeTranslation(0, R, 0)); const rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(slope, s > 0 ? 0 : Math.PI, 0, 'YXZ')); for (const b of [V, D, S]) b.push(rot); fn(); for (const b of [V, D, S]) { b.pop(); b.pop() } }
      const m4 = new THREE.Matrix4().makeTranslation(0, R, 0).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(slope, s > 0 ? 0 : Math.PI, 0, 'YXZ')))
      const slab = (x0, x1, z0, z1, surf = 'metal', o = {}) => { const c = new THREE.Vector3((x0 + x1) / 2, 0.02, (z0 + z1) / 2).applyMatrix4(m4); K.col(c.x, c.y, c.z, x1 - x0, 0.1, z1 - z0, surf, { pitch: slope, yaw: s > 0 ? 0 : Math.PI, minimap: false, climb: false, hit: surf === 'glass' ? panes('flat', x1 - x0, z1 - z0, 1, 2) : HIT.clad, ...o }) }
      const cuts = [-xr, ...lights.flatMap((q) => [q - lw / 2, q + lw / 2]), xr]
      const sheet = (x0, x1, z0, z1) => { // ribs run down the slope: reuse the wall ribs, laid flat
        for (const [n, st, y] of [[1, { layer: L.clad, color: 0x6f7d7b, rust: 0.7 }, 0.07], [-1, IN, -0.02]]) D.push(new THREE.Matrix4().makeRotationX(Math.PI / 2 * n).setPosition(0, y, 0)), ribs(D, [x0, 0], [1, 0], [0, -1], x1 - x0, n > 0 ? z0 : -z1, n > 0 ? z1 : -z0, st, { pitch: 0.25, depth: 0.03 }), D.pop()
        S.box((x0 + x1) / 2, 0.02, (z0 + z1) / 2, x1 - x0 + 0.02, 0.06, z1 - z0 + 0.02, { ...IN, ...flat })
      }
      inRoof(() => {
        for (let i = 0; i < cuts.length - 1; i++) {
          const a = cuts[i], b = cuts[i + 1]
          if (i % 2 === 0) { sheet(a, b, 0, len); slab(a, b, 0, len) } else {
            sheet(a, b, 0, l0); slab(a, b, 0, l0); sheet(a, b, l1, len); slab(a, b, l1, len); slab(a, b, l0, l1, 'glass', { blocksSight: false }) // real panes: the sky shows through (glass.js)
            for (const q of [a, b]) D.box(q, 0.05, (l0 + l1) / 2, 0.08, 0.16, l1 - l0 + 0.1, TRIM); for (const q of [l0, (l0 + l1) / 2, l1]) V.box((a + b) / 2, 0.03, q, lw, 0.06, 0.06, TRIM)
          }
        }
        for (let q = 0.5; q < len - 0.4; q += 1.35) D.box(0, -0.13, q, 2 * X - 0.3, 0.16, 0.06, { ...STEEL, ...flat }) // purlins
        D.box(0, 0.02, len - 0.02, 2 * xr, 0.14, 0.05, TRIM); for (const q of [-xr, xr]) D.box(q, 0.02, len / 2, 0.06, 0.16, len, TRIM)
      })
    }
    D.at(0, R + 0.07, 0, 0, (b) => b.extrude([[-0.45, -0.1], [0.45, -0.1], [0.4, 0.02], [0.12, 0.13], [-0.12, 0.13], [-0.4, 0.02]], -xr, xr, { layer: L.clad, color: 0x6f7d7b, rust: 0.6 }))
    // sunbeams: the roof lights on the sunny side and the south and west openings
    P.beams = []; for (const q of lights) { const y = (d) => R - Math.sin(slope) * d - 0.12, z = (d) => Math.cos(slope) * d; P.beams.push([[q - lw / 2, y(l0), z(l0)], [lw, 0, 0], [0, y(l1) - y(l0), z(l1) - z(l0)], 1]) }
    for (const o of south) P.beams.push([[o.from, Math.max(0.02, o.y0), Z - 0.2], [o.to - o.from, 0, 0], [0, o.y1 - Math.max(0.02, o.y0), 0], 0.8]); for (const o of west) P.beams.push([[-X + 0.2, Math.max(0.02, o.y0), o.from], [0, 0, o.to - o.from], [0, o.y1 - Math.max(0.02, o.y0), 0], 0.8])
    // frames
    for (const x of [-X + 0.4, -7.8, -2.6, 2.6, 7.8, X - 0.4]) {
      for (const s of [-1, 1]) { K.col(x, E / 2, s * (Z - 0.38), 0.2, E, 0.32, 'metal', { minimap: false }); post(D, x, s * (Z - 0.38), 0, E - 0.1, 0.2, 0.32); D.box(x, 0.02, s * (Z - 0.38), 0.34, 0.04, 0.46, STEEL); ibeam(D, [x, E - 0.32, s * (Z - 0.2)], [x, R - 0.42, 0], 0.18, 0.32); D.beam([x, E - 0.78, s * (Z - 0.42)], [x, E - 0.17, s * (Z - 1.3)], 0.09, 0.09, { ...STEEL, bevel: 0.01 }) }
      D.tube([x, E - 0.2, -Z + 0.5], [x, E - 0.2, Z - 0.5], 0.014, 5, STEEL)
    }
    for (const s of [-1, 1]) { for (const y of [2.3, 3.6, 4.9]) D.box(0, y, s * (Z - 0.21), 2 * X - 0.4, 0.12, 0.05, { ...STEEL, ...flat }) }
    // gutters and downpipes
    for (const s of [-1, 1]) { const gz = s * (Z + 0.52), gy = E - 0.17; D.box(0, gy, gz, 2 * xr, 0.12, 0.14, { layer: L.metal, color: 0x9a9c98, rust: 0.8 }); for (const x of [-X - 0.05, X + 0.05, -2.9]) { D.path([[x, gy, gz], [x, gy - 0.3, s * (Z + 0.24)], [x, 0.12, s * (Z + 0.24)], [x, 0.05, s * (Z + 0.4)]], 0.05, 8, { layer: L.metal, color: 0x9a9c98, rust: 0.7 }); for (const y of [1.2, 3, 4.8]) D.box(x, y, s * (Z + 0.21), 0.16, 0.05, 0.12, { layer: L.metal }) } }

    // --- upper deck and catwalks ----------------------------------------------------------
    const xi = X - T / 2, zi = Z - T / 2, plate = { layer: L.metal, color: 0x8d9290, rust: 0.6, uv: 1, bevel: 0.01 }
    const deck = (x0, x1, z0, z1, beams = 'z') => {
      K.col((x0 + x1) / 2, F - 0.12, (z0 + z1) / 2, x1 - x0, 0.24, z1 - z0, 'wood', { minimap: false, hit: wood(4), data: { albedo: [0.2, 0.17, 0.13] } }); S.box((x0 + x1) / 2, F - 0.05, (z0 + z1) / 2, x1 - x0, 0.08, z1 - z0, flat)
      { const along = beams === 'z', L0 = along ? x1 - x0 : z1 - z0, n = Math.round(L0 / 0.24), w = L0 / n; for (let i = 0; i < n; i++) { const u = (along ? x0 : z0) + (i + 0.5) * w, o = { layer: L.wood, color: vary(0x86765a, 0.16), grain: true, noBevel: true, bevel: 0.003 }; if (along) D.box(u, F - 0.021 + K.rng.range(-0.002, 0.002), (z0 + z1) / 2, w - 0.007, 0.04, z1 - z0, o); else D.box((x0 + x1) / 2, F - 0.021 + K.rng.range(-0.002, 0.002), u, x1 - x0, 0.04, w - 0.007, o) } }
      const lx = x1 - x0, lz = z1 - z0; for (const q of [z0 + 0.06, z1 - 0.06]) D.box((x0 + x1) / 2, F - 0.14, q, lx, 0.2, 0.08, STEEL); for (const q of [x0 + 0.06, x1 - 0.06]) D.box(q, F - 0.14, (z0 + z1) / 2, 0.08, 0.2, lz, STEEL)
      const n = Math.round((beams === 'z' ? lx : lz) / 1.3); for (let i = 1; i < n; i++) beams === 'z' ? D.box(x0 + lx * i / n, F - 0.12, (z0 + z1) / 2, 0.06, 0.16, lz - 0.1, { ...STEEL, ...flat }) : D.box((x0 + x1) / 2, F - 0.12, z0 + lz * i / n, lx - 0.1, 0.16, 0.06, { ...STEEL, ...flat })
    }
    deck(-xi, xi, -zi, -4.7); deck(10.8, xi, -4.7, zi, 'x'); deck(2, 10.8, 6, zi)
    const rail = (a, c, h = 1.1) => { const w = Math.max(0.06, Math.abs(c[0] - a[0])), d = Math.max(0.06, Math.abs(c[1] - a[1])); K.rail((a[0] + c[0]) / 2, F + h / 2, (a[1] + c[1]) / 2, w, h, d); P.railing([a[0], F, a[1]], [c[0], F, c[1]]) }
    rail([-10.75, -4.72], [10.8, -4.72]); rail([10.82, -4.72], [10.82, 6]); rail([2.05, 6.02], [10.82, 6.02])
    for (const [x, z] of [[-7.8, -4.85], [-2.6, -4.85], [2.6, -4.85], [7.8, -4.85], [10.95, 6.15], [6.6, 6.15]]) { K.col(x, F / 2, z, 0.2, F, 0.2, 'metal', { minimap: false }); post(V, x, z, 0, F - 0.22, 0.18, 0.2); D.box(x, 0.02, z, 0.34, 0.04, 0.34, STEEL); D.box(x, 0.55, z, 0.23, 1.1, 0.24, { ...YEL, bevel: 0.02 }) }
    P.stairs([-11.8, 0, 0.6], [-11.8, F, -4.72], 1.86, { rails: [1, 1] }); K.rail(-10.85, 1.2, -2.1, 0.06, 5, 5.2)
    P.stairs([-3.4, 0, 6.93], [2.03, F, 6.93], 1.8); K.rail(-0.7, 1.2, 6, 5.4, 5, 0.06)
    // under the stairs: a place for junk, and no dead corner to get stuck in
    block(-11.9, 0.55, -3.4, 1.5, 1.1, 1.6, 'wood', { hit: [{ at: [0, 0, 0], size: [1.0, 1.1, 1.2], hit: HIT.cartons }] }); K.at(-11.9, 0, -3.4, Math.PI / 2, () => P.load(1.1, 0)); block(0.6, 0.6, 7.1, 1.8, 1.2, 1.2, 'metal'); D.box(0.6, 0.62, 7.1, 1.78, 1.16, 1.18, { color: 0x4d6a78, rust: 0.6, bevel: 0.03 }); sign(D, 'warn', 0.6, 0.75, 6.505, 0.34, Math.PI)
    // outside platform and stairs, north-east corner
    K.col(11.4, F - 0.12, -9.05, 3.4, 0.24, 1.8, 'metal', { minimap: false, hit: steel(5) }); V.box(11.4, F - 0.02, -9.05, 3.4, 0.04, 1.8, plate); for (const q of [-9.9, -8.2]) V.box(11.4, F - 0.14, q, 3.4, 0.2, 0.08, STEEL); for (const q of [9.76, 13.05]) V.box(q, F - 0.14, -9.05, 0.08, 0.2, 1.8, STEEL)
    K.rail(11.4, F + 0.55, -9.98, 3.4, 1.1, 0.06); K.rail(9.7, F + 0.55, -9.05, 0.06, 1.1, 1.8); P.railing([9.74, F, -9.93], [13.05, F, -9.93]); P.railing([9.74, F, -9.93], [9.74, F, -8.25]); P.stairs([18.4, 0, -9.05], [13.05, F, -9.05], 1.8); K.rail(15.7, 1.7, -9.98, 5.3, 5.6, 0.06); K.rail(15.7, 1.7, -8.12, 5.3, 5.6, 0.06)
    for (const [x, z] of [[9.9, -9.85], [13, -9.85]]) { K.col(x, F / 2, z, 0.14, F, 0.14, 'metal', { minimap: false }); V.box(x, F / 2 - 0.1, z, 0.12, F - 0.2, 0.12, STEEL); V.beam([x, 1.9, z], [x, F - 0.2, z + 1.4], 0.07, 0.07, STEEL) }

    // --- lamps -----------------------------------------------------------------------------
    for (const [x, z] of [[-8.4, 1.6], [-8.4, -2.4], [0, 0.4], [0, 4.4], [8.2, 1.4], [8, -2.6]]) P.bay(x, 4.75, z, 1.2)
    for (const x of [-9.4, -3.2, 3.4, 9]) P.tubeLamp(x, F - 0.27, -6.3, 'x', 6); P.tubeLamp(7.4, F - 0.27, 6.9, 'x', 5); for (const x of [-8, 0, 8]) P.tubeLamp(x, 5.35, -7.3, 'x', 6)
    P.wallLamp(-7.4, 3.75, Z + 0.17, 0, SOD, 22); P.wallLamp(6.9, 2.85, Z + 0.17, 0, SOD, 12); P.wallLamp(-X - 0.17, 3.4, 3.6, -Math.PI / 2, SOD, 18); P.wallLamp(X + 0.17, 3.4, 0.6, Math.PI / 2, SOD, 22); P.wallLamp(-5.7, 3.4, -Z - 0.17, Math.PI, SOD, 22); P.wallLamp(6.3, 3.4, -Z - 0.17, Math.PI, SOD, 22); P.wallLamp(12.2, F + 2.3, -Z - 0.17, Math.PI, SOD, 9); P.wallLamp(-12, 4.4, -Z - 0.17, Math.PI, SOD, 18)

    // --- signs and services -------------------------------------------------------------------
    sign(D, 'breakwater', 3.4, E - 0.5, Z + T / 2 + 0.012, 11, 0, 0xd8d4c4); sign(D, 'w4', -X - T / 2 - 0.012, 5.35, 6.3, 1.5, -Math.PI / 2, 0xd8d4c4); sign(D, 'w4', X + T / 2 + 0.012, 4.6, 5.2, 2.2, Math.PI / 2, 0xd8d4c4)
    sign(D, 'dock2', -7.4, 3.42, Z + T / 2 + 0.012, 1.5, 0, 0xd8d4c4); sign(D, 'dock3', -5.7, 3.05, -Z - T / 2 - 0.012, 1.4, Math.PI, 0xd8d4c4); sign(D, 'noentry', 3.3, 1.7, Z + T / 2 + 0.012, 0.6); sign(D, 'fork', -3.45, 1.8, Z + T / 2 + 0.012, 0.7); sign(D, 'hats', -X - T / 2 - 0.012, 1.8, 0.9, 0.7, -Math.PI / 2); sign(D, 'fork', X + T / 2 + 0.012, 1.8, 3.4, 0.7, Math.PI / 2); sign(D, 'hats', 8.4, 1.8, -Z - T / 2 - 0.012, 0.7, Math.PI)
    sign(D, 'danger', -3.2, 1.9, -Z + 0.2, 0.62); sign(D, 'noentry', 9.2, 1.9, -Z + 0.2, 0.62); sign(D, 'w5', 0, 4.8, Z - 0.2, 1.5, Math.PI, 0x4a5a5a)
    // pipe runs, cable tray, electrics, extinguishers, vents
    const pipe = (pts, r, o = { color: 0x7c2f24, rust: 0.4 }) => { D.path(pts, r, 8, o) }
    pipe([[-X + 0.45, 5.3, -Z + 0.42], [X - 0.45, 5.3, -Z + 0.42]], 0.055); pipe([[X - 0.36, 5.3, -Z + 0.45], [X - 0.36, 5.3, Z - 0.45], [X - 0.36, 0, Z - 0.45]], 0.055); pipe([[-X + 0.3, 2.9, 7.3], [-X + 0.3, 2.9, 5.9], [-X + 0.3, 0, 5.9]], 0.03, { layer: L.metal, color: 0xaaaaaa })
    for (const [x, z, yaw] of [[-3.8, -Z + 0.2, 0], [3.2, Z - 0.2, Math.PI], [12.8, 3.4, -Math.PI / 2], [-12.8, 6.4, Math.PI / 2]]) K.at(x, 0, z, yaw, () => { D.lathe(0, 0.85, 0.12, [[0.07, 0], [0.075, 0.02], [0.075, 0.42], [0.03, 0.5], [0.02, 0.56]], 12, { color: 0xa3221a, rust: 0.2 }); D.path([[0, 1.4, 0.12], [0.08, 1.38, 0.14], [0.1, 1.0, 0.14]], 0.012, 6, { layer: L.rubber, color: 0x222222 }) })
    for (const [x, z, yaw] of [[-1.4, -Z + 0.16, 0], [2.2, -Z + 0.16, 0]]) K.at(x, 0, z, yaw, () => { K.col(0, 1.2, 0.14, 0.9, 1.7, 0.28, 'metal', { minimap: false }); D.box(0, 1.2, 0.14, 0.9, 1.7, 0.26, { color: 0x8d9692, rust: 0.4, bevel: 0.02 }); D.box(0, 1.2, 0.275, 0.82, 1.6, 0.02, { color: 0x99a19c, rust: 0.3 }); sign(D, 'warn', 0, 1.6, 0.29, 0.3); D.box(0.32, 1.15, 0.3, 0.04, 0.16, 0.03, { layer: L.metal }); D.path([[-0.2, 2.05, 0.14], [-0.2, 3.0, 0.14]], 0.03, 7, { layer: L.metal }); D.path([[0.1, 2.05, 0.14], [0.1, 3.0, 0.14]], 0.03, 7, { layer: L.metal }) })
    for (const [x, y, z, yaw] of [[-X - T / 2, 4.6, -6.6, -Math.PI / 2], [X + T / 2, 4.7, -6.5, Math.PI / 2], [1.6, 4.6, -Z - T / 2, Math.PI]]) K.at(x, y, z, yaw, () => { D.box(0, 0, 0.06, 1.1, 0.9, 0.12, { ...TRIM }); for (let i = 0; i < 8; i++) D.beam([-0.48, -0.36 + i * 0.1, 0.13], [0.48, -0.36 + i * 0.1, 0.13], 0.07, 0.015, { layer: L.metal, color: 0x999999, rust: 0.6 }) })
    for (const [x, z, yaw] of [[-2.2, Z + T / 2, 0], [9.6, Z + T / 2, 0], [-1, -Z - T / 2, Math.PI]]) K.at(x, 0, z, yaw, () => { D.box(0, 1.9, 0.2, 0.95, 0.72, 0.38, { color: 0xb8b7ae, rust: 0.5, bevel: 0.03 }); D.push(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-0.14, 1.9, 0.392)); D.lathe(0, 0, 0, [[0.29, 0], [0.28, 0.012], [0, 0.012]], 18, { color: 0x202224 }); D.pop(); D.path([[0.38, 1.6, 0.2], [0.38, 0.1, 0.2]], 0.025, 6, { layer: L.rubber, color: 0x333333 }); for (const s of [-0.4, 0.4]) D.beam([s, 1.5, 0], [s, 1.5, 0.38], 0.04, 0.05, STEEL) })
    D.box(0, 5.55, -5.4, 2 * X - 1, 0.05, 0.3, { layer: L.metal, color: 0x8a8d8d, rust: 0.4 }); for (const q of [-0.13, -0.05, 0.04, 0.12]) D.tube([-X + 0.6, 5.6, -5.4 + q], [X - 0.6, 5.6, -5.4 + q], 0.022, 5, { layer: L.rubber, color: 0x202020 })
  }
}
