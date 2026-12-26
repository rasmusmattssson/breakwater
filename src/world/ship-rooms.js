import * as THREE from 'three'
import { SHIP } from './const.js'
import { S, GREY } from './ship-skin.js'
import { PAINT } from './ship-shape.js'
import { panel, strip, pipe, handwheel, lifebuoy, TRIM, PIPE } from './ship-fit.js'

// What stands and hangs inside the ship. West the galley with Christmas dinner laid, in the middle the control room (hold place A), east the toyshop,
// above them the wheelhouse and on its roof the console that fires the big guns. Everything solid is a box from ship.js; what hangs on the walls is flat.
// R: builders of the furnishings, drawn only when you can see in. Shapes baked in Blender (blender/ship_props.py) are put in with put() once they are loaded.
const { y: Y, up: Y2, bridge: Y3 } = SHIP, H = Math.PI / 2, F0 = 23.34, F1 = 29.66
const COUNTER = { color: 0x7f8f88, rust: 0, bevel: 0.012 }, STEEL = { color: 0xb9c0c2, rust: 0, bevel: 0.006, rough: -0.15 }, WOOD = { color: 0x8a5a34, rust: 0, bevel: 0.01 }, DARK = { color: 0x3a4348, rust: 0 }, CONSOLE = { color: 0x7c8d84, rust: 0, bevel: 0.015 }

export function createRooms({ R, on, lying, put, mid, K }) {
  const we = (x) => (x < 0 ? R.W : R.E), box = (b, x0, y0, z0, x1, y1, z1, o) => b.slab(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), o)
  /** Flat picture lying on a table, seen from +z. */
  const flat = (b, name, x, y, z, yaw, o) => lying(b, x, y, z, yaw, (q) => panel(q, name, 0, 0, { d: 0.004, flat: true, ...o }))
  const flame = (b, x, y, z) => b.lathe(x, y, z, [[0, 0], [0.0055, 0.006], [0.007, 0.014], [0.004, 0.028], [0, 0.042]], 7, { layer: S.glow, color: 0xffb04a, metal: 7, rust: 0 })
  /** Floor of pictures that repeat every w x d metres. */
  const floor = (b, name, x0, z0, x1, z1, y, w, d) => { for (let z = z0; z < z1 - 0.01; z += d) lying(b, 0, y, z, 0, (q) => strip(q, name, x0, x1, -Math.min(d, z1 - z), 0, 0, { cut: Math.min(d, z1 - z) / d })) }

  // --- place A: control room
  const chartTable = (x, y, z, w, h, d) => {
    const b = R.A; box(b, x - w / 2 + 0.06, y, z - d / 2 + 0.08, x + w / 2 - 0.06, y + 0.08, z + d / 2 - 0.08, DARK); box(b, x - w / 2 + 0.03, y + 0.08, z - d / 2 + 0.04, x + w / 2 - 0.03, y + h - 0.05, z + d / 2 - 0.04, COUNTER); box(b, x - w / 2, y + h - 0.05, z - d / 2, x + w / 2, y + h, z + d / 2, WOOD)
    for (const s of [-1, 1]) { on(b, x, y, z + s * (d / 2 - 0.04), 'z', s, () => { for (const k of [-1, 0, 1]) panel(b, 'drawers', k * 0.77, 0.51, { w: 0.74, h: 0.82, d: 0.02 }) }); on(b, x + s * (w / 2 - 0.03), y, z, 'x', s, () => panel(b, 'meters', 0, 0.62, { w: 1.0, h: 0.34, d: 0.03 })) }
    flat(b, 'chart', x - 0.08, y + h + 0.003, z, 0, { h: 1.06, w: 2.12 }); put(b, 'glasses', x + 0.72, y + h + 0.006, z + 0.30, 0.7); put(b, 'mug', x - 0.98, y + h + 0.004, z - 0.36, 2.2); put(b, 'mug', x + 1.08, y + h + 0.002, z - 0.42, 0.4)
    b.bar([x - 0.45, y + h + 0.012, z + 0.10], [x + 0.16, y + h + 0.012, z - 0.12], 0.009, 5, { color: 0xd0a84a, rust: 0 }); b.bar([x + 0.20, y + h + 0.008, z + 0.36], [x + 0.38, y + h + 0.008, z + 0.30], 0.005, 5, { color: 0xa8322a, rust: 0 })
  }
  const rack = (x, y, z, w, h, d) => {
    const b = R.A; box(b, x - w / 2 + 0.02, y, z - d / 2 + 0.02, x + w / 2 - 0.02, y + h - 0.03, z + d / 2 - 0.02, CONSOLE); box(b, x - w / 2, y + h - 0.05, z - d / 2, x + w / 2, y + h, z + d / 2, COUNTER)
    for (const s of [-1, 1]) { on(b, x, y, z + s * (d / 2 - 0.02), 'z', s, () => { for (const k of [-1, 1]) panel(b, 'rack', k * 0.365, 0.985, { w: 0.72, h: 1.86, d: 0.02 }) }); on(b, x + s * (w / 2 - 0.02), y, z, 'x', s, () => { panel(b, 'plot', 0, 1.40, { w: 1.2, h: 0.90, d: 0.02 }); panel(b, 'console', 0, 0.50, { w: 1.2, h: 0.72, d: 0.02 }) }) }
  }
  const control = () => {
    const b = R.A, X = 4.44; floor(b, 'lino', -X, F0, X, F1, Y + 0.010, 0.5, 0.5)
    // towards the quay: switches beside the door, instruments under the slots
    on(b, 0, Y, F0, 'z', 1, () => { for (const s of [-1, 1]) { panel(b, 'switch', s * 1.58, 1.42, { d: 0.07, w: 0.84, h: 1.12 }); pipe(b, [[s * 1.36, 2.0, 0.035], [s * 1.36, 2.44, 0.035]], 0.02); pipe(b, [[s * 1.72, 2.0, 0.035], [s * 1.72, 2.44, 0.035]], 0.02, { ...PIPE, color: 0x8f6a4a }); panel(b, 'console', s * 3.1, 0.55, { w: 1.5, h: 0.82, d: 0.12 }); panel(b, 'plate2', s * 0.62, 2.36, { d: 0.01, h: 0.10 }) } strip(b, 'cables', -4.4, 4.4, 2.24, 2.40, 0.06) })
    // west wall: the port from above, big; east wall: radar and the watch list
    on(b, -X, Y, 25.6, 'x', 1, () => { panel(b, 'plot', 0, 1.42, { w: 1.72, h: 1.26, d: 0.10 }); panel(b, 'screen', 1.33, 1.66, { h: 0.74, d: 0.09 }); panel(b, 'sonar', -1.33, 1.66, { h: 0.74, d: 0.09 }); for (const k of [-1, 1]) panel(b, 'meters', k * 1.34, 1.08, { h: 0.27, d: 0.06 }); panel(b, 'console', 0, 0.40, { w: 1.5, h: 0.66, d: 0.13 }); strip(b, 'cables', -2.1, 2.1, 2.18, 2.34, 0.05) })
    on(b, X, Y, 25.6, 'x', -1, () => { panel(b, 'radar', -0.9, 1.42, { h: 1.16, d: 0.10 }); panel(b, 'notice', 0.62, 1.52, { h: 0.92, d: 0.03 }); panel(b, 'console', -0.9, 0.40, { w: 1.4, h: 0.66, d: 0.13 }); panel(b, 'hose', 1.72, 1.2, { d: 0.12 }); strip(b, 'cables', -2.1, 2.1, 2.18, 2.34, 0.05) })
    on(b, 0, Y, F1, 'z', -1, () => { panel(b, 'clock', 0, 2.22, { h: 0.40, d: 0.05, flat: true }); for (const s of [-1, 1]) { panel(b, 'switch', s * 1.52, 1.35, { d: 0.07 }); panel(b, 'fuse', s * 2.08, 1.0, { d: 0.10, h: 0.42 }) } pipe(b, [[-4.4, 2.44, 0.05], [4.4, 2.44, 0.05]], 0.035) })
    for (const s of [-1, 1]) on(b, s * X, Y, 28.65, 'x', -s, () => panel(b, s < 0 ? 'signW' : 'signE', 0, 2.37, { h: 0.17, d: 0.012 }))
  }

  // --- the outer rooms. Same boxes in both, dressed differently
  /** Long unit against the front wall: a counter with doors below, shelves above. */
  const roomTall = (x, y, z, w, h, d) => {
    const b = we(x), z0 = z - d / 2, z1 = z + d / 2, galley = x < 0, L = x - w / 2; box(b, L + 0.03, y, z0, x + w / 2 - 0.03, y + 0.08, z1 - 0.07, DARK); box(b, L + 0.01, y + 0.08, z0, x + w / 2 - 0.01, y + 0.90, z1 - 0.022, COUNTER); box(b, L, y + 0.90, z0, x + w / 2, y + 0.94, z1, galley ? STEEL : WOOD)
    on(b, x, y, z1 - 0.022, 'z', 1, () => { for (const [k, n] of galley ? [[-0.85, 'drawers'], [0, 'stove'], [0.85, 'drawers']] : [[-0.85, 'drawers'], [0, 'drawers'], [0.85, 'drawers']]) panel(b, n, k, 0.49, { w: 0.82, h: 0.80, d: 0.02 }) })
    // shelf unit above, two shelves deep enough for tins and toys
    const s0 = y + 1.36, top = y + h; for (const q of [-1, 1]) box(b, x + q * (w / 2 - 0.025) - 0.02, y + 0.94, z0, x + q * (w / 2 - 0.025) + 0.02, top, z0 + 0.36, WOOD); box(b, L, top - 0.03, z0, x + w / 2, top, z0 + 0.38, WOOD); box(b, L + 0.04, s0 - 0.03, z0, x + w / 2 - 0.04, s0, z0 + 0.36, WOOD)
    on(b, x, 0, z0 + 0.03, 'z', 1, () => {
      if (galley) { for (const k of [-0.82, 0, 0.82]) panel(b, 'tins', k, s0 + 0.275, { w: 0.80, h: 0.52, d: 0.22 }); strip(b, 'cloth', -1.24, 1.24, y + 0.94, s0 - 0.03, 0.004, { color: 0xd8d8d8 }) } else { panel(b, 'tools', 0, y + 1.145, { w: 2.46, h: 0.40, d: 0.02, crop: [0, 0.22, 1, 0.80] }); panel(b, 'books', -0.62, s0 + 0.13, { w: 1.2, h: 0.25, d: 0.16 }) }
    })
    if (galley) { for (const [k, r, hh] of [[-0.16, 0.13, 0.17], [0.20, 0.10, 0.12]]) { b.lathe(x + k, y + 0.94, z + 0.08, [[0, 0.002], [r, 0.002], [r, hh], [r + 0.008, hh + 0.004], [r * 0.9, hh + 0.012], [0.02, hh + 0.03], [0.018, hh + 0.05], [0, hh + 0.055]], 18, { layer: S.steel, ...STEEL, metal: 0 }); b.bar([x + k + r, y + 0.94 + hh * 0.7, z + 0.08], [x + k + r + 0.13, y + 0.96 + hh * 0.7, z + 0.13], 0.010, 6, DARK) } put(b, 'mug', x + 0.62, y + 0.94, z + 0.16, 0.5); put(b, 'mug', x + 0.76, y + 0.94, z + 0.06, 1.8); put(b, 'bottle', x - 0.72, y + 0.94, z + 0.02, 0); put(b, 'pudding', x - 1.02, y + 0.94, z + 0.10, 0.6)
    } else { for (const [k, a] of [[0.30, 0.35], [0.62, 0.35], [0.94, 0.35]]) put(b, 'train', x + k, s0, z0 + 0.20, a + H); put(b, 'glue', x + 0.95, y + 0.94, z + 0.14, 0.3); put(b, 'train', x - 0.55, y + 0.94, z + 0.12, 1.1) }
  }
  /** Wooden chest in the corner, with the wireless on it or a vice and paint. */
  const roomLow = (x, y, z, w, h, d) => {
    const b = we(x), s = x < 0 ? 1 : -1 /* the free side looks into the room, away from the middle */; box(b, x - w / 2 + 0.02, y + 0.05, z - d / 2, x + w / 2 - 0.02, y + h - 0.06, z + d / 2 - 0.02, WOOD); box(b, x - w / 2, y + h - 0.06, z - d / 2, x + w / 2, y + h, z + d / 2, WOOD); box(b, x - w / 2 + 0.05, y, z - d / 2, x + w / 2 - 0.05, y + 0.05, z + d / 2 - 0.06, DARK)
    on(b, x - s * (w / 2 - 0.02), y, z, 'x', -s, () => { for (const k of [-1, 1]) panel(b, 'planks', k * 0.41, 0.545, { w: 0.78, h: 0.90, d: 0.025 }) }); on(b, x, y, z + d / 2 - 0.02, 'z', 1, () => panel(b, 'planks', 0, 0.545, { w: 0.80, h: 0.90, d: 0.018 }))
    if (x < 0) { b.at(x + 0.10, y + h, z - 0.1, -H * 0.86, () => { b.slab(-0.42, 0, -0.17, 0.42, 0.55, 0.15, { ...DARK, bevel: 0.02 }); b.at(0, 0, 0.15, 0, () => panel(b, 'radio', 0, 0.275, { w: 0.80, h: 0.52, d: 0.012 })) }); put(b, 'mug', x - 0.10, y + h, z + 0.58, 1) } else { put(b, 'vise', x - 0.18, y + h, z + 0.50, -H); put(b, 'glue', x + 0.18, y + h, z + 0.05, 0); put(b, 'train', x + 0.0, y + h, z - 0.42, 2.0) }
  }
  const roomTable = (x, y, z, w, h, d) => {
    const b = we(x), T = y + h; for (const i of [-1, 1]) for (const k of [-1, 1]) box(b, x + i * (w / 2 - 0.13) - 0.05, y, z + k * (d / 2 - 0.13) - 0.05, x + i * (w / 2 - 0.13) + 0.05, T - 0.05, z + k * (d / 2 - 0.13) + 0.05, WOOD); box(b, x - w / 2 + 0.12, y + 0.22, z - 0.04, x + w / 2 - 0.12, y + 0.30, z + 0.04, WOOD); for (const i of [-1, 1]) box(b, x + i * (w / 2 - 0.13) - 0.035, y + 0.21, z - d / 2 + 0.14, x + i * (w / 2 - 0.13) + 0.035, y + 0.31, z + d / 2 - 0.14, WOOD)
    if (x > 0) { // workbench: thick top, drawers, a half finished train between shavings and paint
      box(b, x - w / 2, T - 0.09, z - d / 2, x + w / 2, T, z + d / 2, WOOD); flat(b, 'planks', x, T + 0.001, z, 0, { w: w - 0.03, h: d - 0.03 }); for (const s of [-1, 1]) on(b, x, y, z + s * (d / 2 - 0.10), 'z', s, () => { b.slab(-w / 2 + 0.18, h - 0.42, -0.2, w / 2 - 0.18, h - 0.09, 0, WOOD); for (const k of [-1, 1]) panel(b, 'drawers', k * 0.36, h - 0.255, { w: 0.68, h: 0.30, d: 0.02, crop: [0, 0.5, 1, 1] }) })
      put(b, 'vise', x + 0.62, T, z - 0.36, Math.PI); put(b, 'train', x - 0.18, T, z + 0.20, 1.25); put(b, 'train', x + 0.42, T, z + 0.34, 1.9); put(b, 'glue', x - 0.62, T, z + 0.36, 0.8); put(b, 'glue', x - 0.70, T, z - 0.18, 2.1); put(b, 'mug', x + 0.08, T, z - 0.44, 0.2); K.things?.push({ kind: 'teddy small', at: new THREE.Matrix4().makeRotationY(Math.PI * 0.86).scale(new THREE.Vector3(0.62, 0.62, 0.62)).setPosition(x - 0.36, T, z - 0.26) }); return }
    box(b, x - w / 2, T - 0.04, z - d / 2, x + w / 2, T - 0.003, z + d / 2, WOOD); const cloth = { color: GREY }, e = 0.004 // red and white cloth, hanging down all round
    for (let i = 0; i < 3; i++) lying(b, x, T + 0.001, z, 0, (q) => strip(q, 'cloth', -w / 2 - e, w / 2 + e, -d / 2 - e + i * (d + 2 * e) / 3, -d / 2 - e + (i + 1) * (d + 2 * e) / 3, 0, cloth)); for (const s of [-1, 1]) { on(b, x, T, z + s * (d / 2 + e), 'z', s, () => strip(b, 'cloth', -w / 2 - e, w / 2 + e, -0.30, 0.001, 0, cloth)); on(b, x + s * (w / 2 + e), T, z, 'x', s, () => strip(b, 'cloth', -d / 2 - e, d / 2 + e, -0.30, 0.001, 0, cloth)) }
    for (const s of [-1, 1]) for (const k of [-0.60, 0, 0.60]) { put(b, 'plate', x + k, T, z + s * 0.46, s > 0 ? 0 : Math.PI); put(b, 'mug', x + k + 0.22, T, z + s * 0.30, k * 5 + s) }
    put(b, 'ginger', x - 0.62, T, z, 0.25); put(b, 'ham', x - 0.08, T, z + 0.02, -0.3); put(b, 'candles', x + 0.29, T, z, H * 0.92); put(b, 'pudding', x + 0.55, T, z + 0.02, 0); put(b, 'bottle', x + 0.79, T, z - 0.05, 0.5)
    const a = H * 0.92; for (const [i, q] of [-0.21, -0.07, 0.07, 0.21].entries()) flame(b, x + 0.29 + Math.cos(a) * q, T + (Math.abs(q) > 0.1 ? 0.16 : 0.132) + 0.026 + [0.15, 0.115, 0.135, 0.165][i], z - Math.sin(a) * q)
  }
  const outer = () => {
    for (const s of [-1, 1]) {
      const b = we(s), x0 = s < 0 ? -11.86 : 4.56, x1 = s < 0 ? -4.56 : 11.86, g = s < 0; floor(b, g ? 'lino' : 'planks', x0, F0, x1, F1, Y + 0.010, g ? 0.5 : 1.25, g ? 0.5 : 0.5625)
      on(b, 0, Y, F1, 'z', -1, () => { const X = (v) => -s * v; for (const v of [6.35, 9.75]) panel(b, 'portdark', X(v), 1.62, { h: 0.5, d: 0.006, flat: true }); if (g) { panel(b, 'menu', X(8.05), 1.52, { h: 0.86, d: 0.04 }); panel(b, 'notice', X(11.0), 1.55, { h: 0.74, d: 0.03 }); lifebuoy(b, X(5.35), 1.5) } else { panel(b, 'tools', X(8.05), 1.55, { h: 0.92, d: 0.04 }); panel(b, 'notice', X(11.0), 1.55, { h: 0.74, d: 0.03 }); panel(b, 'fuse', X(5.3), 1.4, { d: 0.10 }) } pipe(b, [[X(11.8), 2.42, 0.05], [X(4.6), 2.42, 0.05]], 0.035); strip(b, 'cables', Math.min(X(4.6), X(11.8)), Math.max(X(4.6), X(11.8)), 2.16, 2.30, 0.05) })
      on(b, s * 11.86, Y, 27.7, 'x', -s, () => { panel(b, 'switch', s * 1.35, 1.35, { d: 0.07 }); panel(b, g ? 'tins' : 'books', -s * 0.35, 1.70, { w: 1.5, h: 0.42, d: 0.13 }); panel(b, g ? 'tins' : 'tools', -s * 0.35, 1.12, { w: 1.5, h: g ? 0.42 : 0.66, d: g ? 0.13 : 0.04 }); pipe(b, [[s * 1.86, 0, 0.05], [s * 1.86, 2.42, 0.05]], 0.04); handwheel(b, s * 1.86, 1.15, 0.13, 0.08) })
      on(b, s * 4.56, Y, 26.4, 'x', s, () => { panel(b, 'clock', 0, 2.05, { h: 0.40, d: 0.05, flat: true }); panel(b, 'locker', -0.42, 0.82, { w: 0.80, h: 1.56, d: 0.13 }); panel(b, 'locker', 0.42, 0.82, { w: 0.80, h: 1.56, d: 0.13 }) }); on(b, s * 4.56, Y, 28.65, 'x', s, () => panel(b, 'signA', 0, 2.37, { h: 0.17, d: 0.012 }))
      on(b, s * 10.4, Y, F0, 'z', 1, () => { panel(b, 'hose', 0.6 * s, 1.25, { d: 0.12 }); panel(b, 'portdark', -0.75 * s, 1.62, { h: 0.5, d: 0.006, flat: true }); pipe(b, [[-1.4, 2.42, 0.05], [1.4, 2.42, 0.05]], 0.035) })
    }
  }

  // --- wheelhouse
  const helm = (x, y, z, w, h, d) => {
    const b = R.B, z1 = z + d / 2; box(b, x - w / 2 + 0.04, y, z - d / 2, x + w / 2 - 0.04, y + 0.08, z1 - 0.06, DARK); box(b, x - w / 2, y + 0.08, z - d / 2, x + w / 2, y + h - 0.03, z1 - 0.024, CONSOLE); box(b, x - w / 2 - 0.005, y + h - 0.03, z - d / 2, x + w / 2 + 0.005, y + h, z1, WOOD)
    on(b, x, y, z1 - 0.024, 'z', 1, () => { for (const k of [-1, 1]) panel(b, 'console', k * 0.92, 0.505, { w: 1.08, h: 0.80, d: 0.02 }) }); for (const k of [-1, 1]) flat(b, 'meters', x + k * 0.55, y + h + 0.002, z, 0, { h: 0.24, w: 0.66 })
    put(b, 'wheel', x, y + 0.86, z1 + 0.055, 0); b.bar([x, y + 0.86, z1 - 0.03], [x, y + 0.86, z1 + 0.03], 0.05, 10, { color: 0xb98a3a, rust: 0, rough: -0.2 })
    for (const s of [-1, 1]) { put(b, 'telegraph', x + s * 1.18, y + h, z + 0.05, 0); b.at(x + s * 1.18, y + h + 0.50, z + 0.05 + 0.077, 0, () => panel(b, 'teleg', 0, 0, { h: 0.31, d: 0.001, flat: true })) }
  }
  const radioRack = (x, y, z, w, h, d) => {
    const b = R.B; box(b, x - w / 2 + 0.02, y, z - d / 2 + 0.02, x + w / 2 - 0.02, y + h - 0.03, z + d / 2 - 0.02, CONSOLE); box(b, x - w / 2, y + h - 0.05, z - d / 2, x + w / 2, y + h, z + d / 2, COUNTER)
    for (const s of [-1, 1]) { on(b, x + s * (w / 2 - 0.02), y, z, 'x', s, () => { for (const k of [-1, 1]) panel(b, 'rack', k * 0.465, 1.06, { w: 0.90, h: 2.02, d: 0.02 }) }) } on(b, x, y, z - d / 2 + 0.02, 'z', -1, () => { panel(b, 'signG', 0, 1.86, { w: 0.44, h: 0.22, d: 0.015 }); panel(b, 'menu', 0, 1.36, { w: 0.44, h: 0.56, d: 0.02 }); panel(b, 'fuse', 0, 0.66, { w: 0.40, h: 0.46, d: 0.02 }) })
  }
  const wheelhouse = () => {
    const b = R.B; floor(b, 'lino', -3.36, 24.14, 3.36, 28.86, Y2 + 0.010, 0.5, 0.5); on(b, 0, Y2, 28.86, 'z', -1, () => { panel(b, 'notice', -1.7, 1.5, { h: 0.80, d: 0.03 }); panel(b, 'books', 1.7, 1.72, { w: 1.5, h: 0.30, d: 0.13 }); panel(b, 'tins', 1.7, 1.24, { w: 1.5, h: 0.40, d: 0.13 }); panel(b, 'clock', -2.75, 1.75, { h: 0.40, d: 0.05, flat: true }) })
    for (const s of [-1, 1]) on(b, s * 3.36, Y2, 25.6, 'x', -s, () => { panel(b, 'radar', s * 0.55, 1.45, { h: 0.86, d: 0.08 }); panel(b, 'switch', -s * 0.42, 1.36, { d: 0.07 }); strip(b, 'cables', -1.4, 1.2, 1.98, 2.12, 0.05) })
    on(b, 0, Y2, 24.14, 'z', 1, () => { strip(b, 'cables', -3.3, 3.3, 1.92, 2.04, 0.05); for (const s of [-1, 1]) panel(b, 'fuse', s * 3.12, 1.40, { h: 0.38, d: 0.08 }) })
  }

  // --- the console for the big guns, on the open bridge: striped front, lit desk, two handles, two yellow lamps
  const gunConsole = (x, y, z, w, h, d) => {
    const b = mid, z0 = z - d / 2, z1 = z + d / 2, W = w / 2, o = { color: 0x8a9a90, rust: 0.4, bevel: 0.012 }; box(b, x - W + 0.05, y, z0 + 0.03, x + W - 0.05, y + 0.07, z1 - 0.05, DARK); box(b, x - W + 0.01, y + 0.07, z0 + 0.01, x + W - 0.01, y + 0.80, z1 - 0.024, o); on(b, x, y, z1 - 0.024, 'z', 1, () => panel(b, 'gunfront', 0, 0.435, { w: w - 0.06, h: 0.71, d: 0.02 }))
    const p = [x, y + 0.80, z1 - 0.01], a = Math.atan2(0.26, 0.50), len = Math.hypot(0.26, 0.50) // sloping desk with cheeks and a hood against the snow
    for (const s of [-1, 1]) b.at(x + s * (W - 0.02), y, z, 0, () => { b.push(new THREE.Matrix4().makeRotationY(-H)); b.extrude([[-d / 2 + 0.02, 0.78], [d / 2 - 0.0, 0.78], [d / 2 - 0.0, 0.87], [-d / 2 + 0.08, 1.13], [-d / 2 + 0.02, 1.13]].map(([u, v]) => [u, v]), -0.022, 0.022, { layer: S.steel, color: 0x8a9a90, rust: 0.4, metal: 0 }); b.pop() })
    b.at(x, p[1] + 0.02, p[2], 0, () => { b.push(new THREE.Matrix4().makeRotationX(-H + a)); panel(b, 'gunpan', 0, len / 2, { w: w - 0.08, h: len, d: 0.004, flat: true, glow: 2.2 }); b.pop() }); box(b, x - W + 0.02, y + 0.78, z0 + 0.02, x + W - 0.02, y + 1.08, z0 + 0.07, o); box(b, x - W - 0.01, y + 1.09, z0 - 0.01, x + W + 0.01, y + 1.13, z0 + 0.17, { ...o, color: PAINT.trim, rust: 1 })
    for (const s of [-1, 1]) { put(b, 'grip', x + s * 0.30, y + 0.83, z1 - 0.06, 0); b.at(x + s * (W - 0.06), y + 1.13, z0 + 0.08, 0, () => { b.lathe(0, 0, 0, [[0.045, 0], [0.045, 0.02], [0.034, 0.03]], 12, TRIM); b.lathe(0, 0.02, 0, [[0.032, 0], [0.036, 0.05], [0.028, 0.085], [0, 0.095]], 12, { layer: S.glow, color: 0xffa820, metal: 7, rust: 0 }) }) }
  }
  return { chartTable, rack, roomTable, roomTall, roomLow, radioRack, helm, console: gunConsole, dress: () => { control(); outer(); wheelhouse() } }
}
