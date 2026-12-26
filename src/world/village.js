import * as THREE from 'three'
import { createKit } from './kit.js'
import { installProps } from './props.js'
import { installIndustry } from './industry.js'
import { installWoods } from './woods.js'
import { ARENA, TOWN } from './const.js'
import { createRng } from '../core/rng.js'
import { HIT, wood, full, panes } from './hits.js'
import { createLook } from './village-look.js'

// The village north of the woods, only there when VILLAGE (const.js) is on. It has a kit and random numbers of its own, so nothing in the port moves.
// Everything that stops bodies and bullets is the same on both sides: u is the distance from the middle line, s = -1 west (blue), 1 east (red).
//
//   z -85 ┌ houses ─ houses ─ houses ┐ churchyard ┌ nave ┐ ...
//   z -79 │ back street              └────────────┤      ├
//   z -75 │ house B      house A                  │      │
//   z -67 │                          stall  tree  └tower ┘
//         │ barn   main street, tractor      THE ICE
//   z -62 │     house      house    stall
//   z -56 ├─ hedge ──── way through (24.5) ─── way through (0) ─── ...
//   z -53   woods
export const A = { u0: 12.5, u1: 20.5, z0: -75, z1: -67.5, up: 2.9, eaves: 5.7 }      // two floors
export const B = { u0: 25.5, u1: 33.5, z0: -74.5, z1: -67.5, eaves: 3.1 }             // one floor, two rooms
export const CLOSED = [[12.5, 19.5, -62.5, -58, 3.3], [29, 35, -62.5, -58, 3.3], [8.5, 15.5, -84.9, -79, 3.3], [19.5, 27, -84.9, -79, 5.6], [31, 38.5, -84.9, -79, 3.3]] // u0, u1, z0, z1, eaves
export const BARN = [37, 40.4, -72.5, -62, 3.4]
export const CHURCH = { tower: 2.2, z1: -69.8, z: -74.2, z0: -84.6, nave: 4.5, eaves: 5, gallery: 3, belfry: 6.2, top: 9.3, t: 0.3, shaft: -72.7 }
const both = (fn) => { fn(1); fn(-1) }

export function buildVillage() {
  const K = createKit(createRng(9090)), P = installProps(K); installIndustry(K, P); installWoods(K, P)
  const X = ARENA.x, N = ARENA.n, look = createLook(K, P)
  /** Box given by its corners, u counted from the middle line on side s. */
  const solid = (s, u0, u1, y0, y1, z0, z1, surf = 'wood', o = {}) => K.col(s * (u0 + u1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, u1 - u0, y1 - y0, z1 - z0, surf, o)
  const TIMBER = wood(15), T = 0.2, flip = (s, a, b) => (s > 0 ? [a, b] : [-b, -a])
  /** Timber wall with openings [from, to, y0, y1, glass?], along x (u) or z. */
  const wall = (s, axis, at, a, b, y0, h, holes = [], o = {}) => {
    const [from, to] = axis === 'x' ? flip(s, a, b) : [a, b], q = axis === 'x' ? at : s * at, openings = holes.map(([p, r, lo, hi]) => { const [f, t] = axis === 'x' ? flip(s, p, r) : [p, r]; return { from: f, to: t, y0: lo, y1: hi } })
    const d = { axis, at: q, from, to, y0, h, t: o.t || T, openings: openings.map((w, i) => ({ ...w, glass: holes[i][4] })), inner: o.inner, plain: o.plain, bare: o.bare }
    K.wall({ axis, at: q, from, to, y0, h, t: o.t || T, openings, surf: 'wood', hit: o.hit === undefined ? TIMBER : o.hit, minimap: y0 < 1, piece: look.piece(d) }); look.wall(d)
    holes.forEach(([, , , , glass], i) => { if (!glass) return; const w = openings[i], m = (w.from + w.to) / 2, y = (w.y0 + w.y1) / 2, l = w.to - w.from, H = w.y1 - w.y0; K.col(...(axis === 'x' ? [m, y, q, l, H, 0.06] : [q, y, m, 0.06, H, l]), 'glass', { blocksSight: false, minimap: false, hit: panes(axis, l, H, glass, 2) }) })
  }
  /** Saddle roof with its ridge along `run` ('x' or 'z') over a rectangle, solid inside. Returns the height of the ridge. */
  const shell = (s, u0, u1, z0, z1, eaves, run, tan) => { const quiet = look.roof; look.roof = () => 0; roof(s, u0, u1, z0, z1, eaves, run, tan); look.roof = quiet } // the solid part only
  const roof = (s, u0, u1, z0, z1, eaves, run = 'x', tan = 0.9, over = 0.4, base = eaves, o = {}) => {
    const half = (run === 'x' ? z1 - z0 : u1 - u0) / 2, top = eaves + half * tan, m = run === 'x' ? (z0 + z1) / 2 : s * (u0 + u1) / 2, c = run === 'x' ? s * (u0 + u1) / 2 : (z0 + z1) / 2, len = (run === 'x' ? u1 - u0 : z1 - z0) + 0.6, low = eaves - over * tan
    for (const k of [-1, 1]) { const e = m + k * (half + over); if (run === 'x') K.ramp([c, low, e], [c, top, m], len, 0.22, 'wood', wood(9)); else K.ramp([e, low, c], [m, top, c], len, 0.22, 'wood', wood(9)) }
    for (const [f, g] of [[0, 0.34], [0.34, 0.66]]) { const w = half * (1 - g) * 2, lo = base + (f ? (top - eaves) * f : 0), hi = eaves + (top - eaves) * g - 0.12; K.col(...(run === 'x' ? [c, (lo + hi) / 2, m, len - 0.7, hi - lo, w] : [m, (lo + hi) / 2, c, w, hi - lo, len - 0.7]), 'wood', { minimap: false, climb: false }) }
    look.roof({ run, c, m, half, over, eaves, tan, len, base, ...o }); return top
  }
  const rail = (s, u0, u1, z0, z1, y, h = 1.0) => K.rail(s * (u0 + u1) / 2, y + h / 2, (z0 + z1) / 2, Math.max(0.06, u1 - u0), h, Math.max(0.06, z1 - z0))
  const fenced = (s, u0, u1, z0, z1, y) => { rail(s, u0, u1, z0, z1, y); const w = u1 - u0 > z1 - z0; look.railing(w ? [s * u0, y, (z0 + z1) / 2] : [s * (u0 + u1) / 2, y, z0], w ? [s * u1, y, (z0 + z1) / 2] : [s * (u0 + u1) / 2, y, z1]) }
  const slab = (s, u0, u1, z0, z1, y, t = 0.2, o) => { solid(s, u0, u1, y - t, y, z0, z1, 'wood', { minimap: false, hit: wood(10) }); look.slab(s * u0, s * u1, z0, z1, y, t, o) }

  // --- the edges: hedge and wall towards the woods, invisible walls round the rest -------------------------------------------------
  K.ghost(0, 7, N - 0.2, X * 2 + 2, 14, 0.4, { climb: false }); both((s) => K.ghost(s * (X + 0.2), 7, (N - 53) / 2, 0.4, 14, -53 - N + 0.6, { climb: false }))
  const g = TOWN.gates[2], h = TOWN.half
  both((s) => { for (const [a, b] of [[h, g - h], [g + h, X + 0.4]]) { solid(s, a, b, 0, 2.9, TOWN.wall - 0.55, TOWN.wall, 'concrete', { climb: false }); solid(s, a, b, 0, 6.4, TOWN.back + 0.1, TOWN.wall - 0.55, 'wood', { climb: false, minimap: false, hit: [{ at: [0, 0, 0], size: [b - a, 6.4, 0.9], bullets: false }, { at: [0, -2.6, 0], size: [b - a, 1.2, 0.6], hit: wood(20) }] }); look.border(s, a, b, TOWN.wall, TOWN.back, 2.9) } })
  both((s) => { for (const [a, b] of [[4.6, 8.4], [38.6, 45.1]]) look.poles([s * a, N - 0.02], [s * b, N - 0.02]); look.poles([s * (X + 0.02), N], [s * (X + 0.02), -55.8]) })

  // --- houses to fight in ------------------------------------------------------------------------------------------------------------
  both((s) => { // A: two floors. Doors to the main street, the back street and the square, windows that break
    const { u0, u1, z0, z1, up, eaves } = A, F = up, W = (a, b, y, n = 2) => [a, b, y + 0.95, y + 2.05, n], door = (a, b) => [a, b, 0, 2.3]
    look.begin({ x: s * (u0 + u1) / 2, z: (z0 + z1) / 2, ...(s > 0 ? { kind: 'boards', color: 0xb8924e, trim: 0xdcd4be, door: 0x46604a, shut: 0x5a4a34, lap: true } : { kind: 'log', color: 0x8c6c4c, door: 0x3f6a58, trim: 0xd8d0ba }) }); look.ground(s * (u0 + 0.1), s * (u1 - 0.1), z0 + 0.1, z1 - 0.1)
    wall(s, 'x', z1 - T / 2, u0, u1, 0, F, [door(13.6, 15.1), W(16.4, 18.2, 0)]); wall(s, 'x', z0 + T / 2, u0, u1, 0, F, [door(15.6, 17.1), W(13.2, 14.6, 0)])
    wall(s, 'z', u0 + T / 2, z0 + T, z1 - T, 0, F, [door(-71.9, -70.4), W(-74.2, -72.8, 0)]); wall(s, 'z', u1 - T / 2, z0 + T, z1 - T, 0, F, [])
    wall(s, 'x', z1 - T / 2, u0, u1, F, eaves - F, [W(13.4, 15.0, F), W(16.6, 18.2, F)]); wall(s, 'x', z0 + T / 2, u0, u1, F, eaves - F, [W(14.0, 15.6, F)])
    wall(s, 'z', u0 + T / 2, z0 + T, z1 - T, F, eaves - F, [W(-72.6, -70.8, F)]); wall(s, 'z', u1 - T / 2, z0 + T, z1 - T, F, eaves - F, [W(-74.3, -73.2, F, 1)])
    const a = 19.0, b = u1 - T, low = -68.4, high = -72.8 // stairs along the outer wall
    K.ramp([s * (a + b) / 2, 0, low], [s * (a + b) / 2, F, high], b - a, 0.2, 'wood', wood(10)); look.stairs([s * (a + b) / 2, 0, low], [s * (a + b) / 2, F, high], b - a); solid(s, a - 0.1, a, 0, F - 0.2, high, low - 0.55, 'wood', { hit: wood(6), minimap: false }); look.board(s * (a - 0.05), (F - 0.2) / 2, (high + low - 0.55) / 2, 0.1, F - 0.2, low - 0.55 - high); solid(s, a, b, 0, 1.5, high, -71.2, 'wood', { minimap: false })
    slab(s, u0 + T, a, z0 + T, z1 - T, F); slab(s, a, b, z0 + T, high, F); slab(s, a, b, low - 0.65, z1 - T, F)
    fenced(s, a - 0.03, a + 0.03, high + 0.1, z1 - T, F); fenced(s, a, b, low - 0.68, low - 0.62, F)
    slab(s, u0 + T, u1 - T, z0 + T, z1 - T, eaves + 0.1, 0.2); roof(s, u0, u1, z0, z1, eaves, 'x', 0.9, 0.4, eaves + 0.1, { chimney: s * 1.6 })
    solid(s, 14.2, 16.0, 0, 0.8, -71.6, -70.6, 'wood', { hit: full(4, 12), minimap: false }); solid(s, 13.0, 14.2, F, F + 1.0, -74.6, -73.9, 'wood', { hit: HIT.drawers, minimap: false }); solid(s, 16.4, 18.3, F, F + 0.6, -71.4, -70.3, 'wood', { hit: full(3, 20), minimap: false }); solid(s, 18.3, 18.95, F, F + 1.0, -72.6, -71.6, 'wood', { hit: full(4, 16), minimap: false }) // drawers at the head of the stairs: bots cut corners over a thin rail when the floor behind it is less than a step lower
    look.table(s * 15.1, -71.1, 1.8, 1.0); look.drawers(s * 13.6, F, -74.25, 1.2, 0.7, 0); look.bed(s * 17.35, -70.85, 1.9, 1.1, F); look.drawers(s * 18.62, F, -72.1, 1.0, 0.64, -s * Math.PI / 2); look.rug(s * 16.6, 0, -73.2, 2.2, 1.3, [0x3c5a6a, 0xc8bca0, 0x7a8a6a]); look.rug(s * 15.0, F, -72.2, 1.9, 1.2, [0x6a7a5a, 0xc8bca0, 0x8a6a48])
    if (s > 0) look.belts(u0, u1, z0, z1, F, 0xdcd4be); solid(s, u1, u1 + 0.36, 0, 1.3, -70.4, -68.2, 'wood', { climb: false, minimap: false, hit: full(6, 60) }) // the long wall without a door: firewood, skis, a ladder
    look.on('z', s * u1, -69.3, 0, s, () => look.stackAt(2.2, 1.18)); look.on('z', s * u1, -71.3, 0, s, () => look.skis(s > 0 ? 0x3a5a74 : 0x7a8a5a)); look.on('z', s * u1, -73.2, 1.72, s, () => look.ladderOn(2.7)); look.on('z', s * u1, -70.3, 3.86, s, () => look.shutters(1.1, 1.08, s > 0 ? 0x5a4a34 : 0x46604a, s > 0 ? 0xdcd4be : 0xd8d0ba))
    look.lampOver(s * 15.1, 2.05, -71.1, F - 2.3); look.lampOver(s * 15.6, F + 1.95, -72.2, 0.6, 22)
  })
  both((s) => { // B: one floor, two rooms
    const { u0, u1, z0, z1, eaves } = B, W = (a, b, n = 2) => [a, b, 0.95, 2.05, n], door = (a, b) => [a, b, 0, 2.3], m = 29.6
    look.begin({ x: s * (u0 + u1) / 2, z: (z0 + z1) / 2, ...(s > 0 ? { kind: 'log', color: 0x7e6248, door: 0x8a6a34, trim: 0xd8d0ba } : { kind: 'boards', color: 0x76857a, trim: 0xdcd4c4, door: 0x8a6a34, shut: 0x44564c }) }); look.ground(s * (u0 + 0.1), s * (u1 - 0.1), z0 + 0.1, z1 - 0.1)
    wall(s, 'x', z1 - T / 2, u0, u1, 0, eaves, [door(26.6, 28.1), W(30.6, 32.4)]); wall(s, 'x', z0 + T / 2, u0, u1, 0, eaves, [door(30.9, 32.4), W(26.8, 28.6)])
    wall(s, 'z', u0 + T / 2, z0 + T, z1 - T, 0, eaves, [door(-73.2, -71.7), W(-70.6, -68.8)]); wall(s, 'z', u1 - T / 2, z0 + T, z1 - T, 0, eaves, [W(-72.4, -70.8)])
    wall(s, 'z', m, z0 + T, z1 - T, 0, eaves, [door(-71.6, -70.1)], { t: 0.12, hit: wood(6), inner: true })
    slab(s, u0 + T, u1 - T, z0 + T, z1 - T, eaves + 0.1, 0.2); roof(s, u0, u1, z0, z1, eaves, 'x', 0.9, 0.4, eaves + 0.1, { chimney: s * -1.2 })
    solid(s, 27.0, 28.6, 0, 0.8, -74.0, -73.2, 'wood', { hit: full(4, 12), minimap: false }); solid(s, 31.6, 33.2, 0, 1.0, -68.9, -68.1, 'wood', { hit: HIT.drawers, minimap: false })
    look.table(s * 27.8, -73.6, 1.6, 0.8); look.drawers(s * 32.4, 0, -68.5, 1.6, 0.8, 0); look.rug(s * 31.4, 0, -71.2, 2.4, 1.4, [0x4a5a7a, 0xc8bca0, 0x7a8a6a]); look.lampOver(s * 27.6, 2.2, -71.2, eaves - 2.4); look.lampOver(s * 31.5, 2.2, -71.2, eaves - 2.4)
  })
  // --- houses that only make streets ---------------------------------------------------------------------------------------------------
  both((s) => {
    CLOSED.forEach(([u0, u1, z0, z1, e], i) => { solid(s, u0, u1, 0, e, z0, z1, 'wood', { climb: false }); look.closed(s, i, u0, u1, z0, z1, e, z0 < -78 ? 1 : i === 0 ? 1 : -1); roof(s, u0, u1, z0, z1, e, 'x', 0.9, 0.4, e, { chimney: (i % 2 ? 1 : -1) * 1.5, ice: z0 < -78 ? [1] : [-1, 1] }) })
    { const [u0, u1, z0, z1, e] = BARN; solid(s, u0, u1, 0, e, z0, z1, 'wood', { climb: false }); look.barn(s, u0, u1, z0, z1, e); shell(s, u0, u1, z0, z1, e, 'z', 1.0) }
    for (const [a, b] of [[15.5, 19.5], [27, 31]]) { solid(s, a, b, 0, 1.8, -79.7, -79.5, 'wood', { climb: false, hit: wood(3) }); K.ghost(s * (a + b) / 2, 3.4, (N - 79.5) / 2, b - a, 6.8, -79.5 - N, { climb: false }); look.fence(s, a, b, -79.6) } // yards nobody enters
    solid(s, 35, 36.5, 0, 2.5, -58, TOWN.back, 'wood', { climb: false }); look.shed(s, 35, 36.5, -58, TOWN.back) // closes the lane along the hedge, or one would see from end to end
  })

  // --- the church ------------------------------------------------------------------------------------------------------------------------
  {
    const { tower: R, z1, z, z0, nave: Q, eaves: E, gallery: G, belfry: Y, top, t, shaft } = CHURCH, C = { t, hit: wood(20) }, w = R - t / 2, door = (a, b, y = 0, h = 2.5) => [a, b, y, y + h]
    look.begin({ x: 0, z: (z + z1) / 2, kind: 'boards', color: 0xcfc6ae, trim: 0x5c5244, inside: 0xb8a888, door: 0x46604a })
    // tower: four walls, a floor at the height of the gallery, the bell floor
    wall(1, 'x', z1 - t / 2, -R, R, 0, Y, [door(-0.85, 0.85)], C); wall(1, 'x', z + t / 2, -R, R, 0, Y, [door(-0.8, 0.8, 0, 2.4), door(-0.7, 0.7, G, 2.3)], { ...C, inner: true }); both((s) => wall(s, 'z', w, z + t, z1 - t, 0, Y, [], C))
    K.col(0, G - 0.1, (z + z1) / 2, 2 * R - 2 * t, 0.2, z1 - z - 2 * t, 'wood', { minimap: false, hit: wood(10) }); look.slab(-R + t, R - t, z + t, z1 - t, G, 0.2)
    K.col(0, Y - 0.1, (shaft + z1 - t) / 2, 2 * R - 2 * t, 0.2, z1 - t - shaft, 'wood', { minimap: false, hit: wood(10) }); both((s) => solid(s, 0.6, R - t, Y - 0.2, Y, z + t, shaft, 'wood', { minimap: false, hit: wood(10) })); P.ladder(0, G, shaft, Math.PI, Y - G)
    both((s) => { rail(s, 0.57, 0.63, z + t, shaft, Y); wall(s, 'z', w, z, z1, Y, 1.0, [], { t, hit: wood(12), plain: true }); wall(s, 'x', z1 - t / 2, 0.8, R - t, Y, 1.0, [], { t, hit: wood(12), plain: true }); for (const q of [z + 0.25, z1 - 0.25]) solid(s, R - 0.5, R, Y + 1, top, q - 0.25, q + 0.25, 'wood', { minimap: false, hit: HIT.timber }) })
    wall(1, 'x', z + t / 2, -R + t, R - t, Y, 1.0, [], { t, hit: wood(12), plain: true }); K.col(0, top + 0.35, (z + z1) / 2, 2 * R + 0.6, 0.7, z1 - z + 0.6, 'wood', { minimap: false, climb: false }); K.col(0, top + 2.6, (z + z1) / 2, 2.6, 4, 2.6, 'wood', { minimap: false, climb: false })
    look.bell = K.col(0, 8.85, -71.2, 0.8, 0.9, 0.8, 'metal', { blocksMove: false, minimap: false, data: { bell: true } })
    P.zipline([0, 8.4, -70.35], [0, 2.2, -51.2], Y, 0)
    // nave: a door on each side, the gallery at the south end, two stairs along the walls
    const W = (a, b) => [a, b, 2.6, 4.2, 2], q = Q - t / 2
    look.begin({ x: 0, z: (z + z0) / 2, kind: 'boards', color: 0xcfc6ae, trim: 0x5c5244, inside: 0xb8a888, door: 0x46604a })
    both((s) => { wall(s, 'x', z - t / 2, R - 0.05, Q, 0, E, [], C); wall(s, 'z', q, z0 + t, z - t, 0, E, [door(-77.5, -76), W(-83.4, -82.0), W(-80.8, -79.4)], C)
      K.ramp([s * (Q - t - 0.65), 0, -83.5], [s * (Q - t - 0.65), G, -78.5], 1.3, 0.2, 'wood', wood(10)); look.stairs([s * (Q - t - 0.65), 0, -83.5], [s * (Q - t - 0.65), G, -78.5], 1.3); look.railing([s * (Q - t - 1.33), 0.25, -82.6], [s * (Q - t - 1.33), G, -78.5], 0.95); solid(s, Q - t - 1.38, Q - t - 1.3, 0, G - 0.2, -82.9, -78.5, 'wood', { minimap: false, hit: wood(4) }); solid(s, Q - t - 1.3, Q - t, 0, 1.4, -80.9, -78.5, 'wood', { minimap: false })
      rail(s, Q - t - 1.36, Q - t - 1.3, -82, -78.5, G - 1.9, 2.9); rail(s, 0, Q - t - 1.3, -78.53, -78.47, G)
      for (const p of [-79.9, -81.3]) { solid(s, 0.75, 2.45, 0, 0.95, p - 0.22, p + 0.22, 'wood', { hit: wood(8), minimap: false }); look.pew(s * 1.6, p, 1.7) } }) // pews
    wall(1, 'x', z0 + t / 2, -Q, Q, 0, E, [], C); K.col(0, G - 0.1, (-78.5 + z - t) / 2, 2 * (Q - t), 0.2, z - t + 78.5, 'wood', { minimap: false, hit: wood(10) }); K.col(0, 0.5, -83.7, 1.8, 1.0, 0.7, 'wood', { hit: full(8, 40), minimap: false })
    both((s) => { K.ramp([s * (Q + 0.4), E - 0.5, (z + z0) / 2], [0, E + Q * 1.25, (z + z0) / 2], z - z0 + 0.6, 0.25, 'wood', wood(10)) }); for (const e of [z - t / 2, z0 + t / 2]) for (const [a, b] of [[0, 0.34], [0.34, 0.68]]) K.col(0, E + Q * 1.25 * (a + b) / 2, e, 2 * Q * (1 - b), Q * 1.25 * (b - a), t, 'wood', { minimap: false, climb: false })
    look.church(CHURCH)
  }

  // --- the square: ice, a frozen fountain in the middle, two trees, two stalls ------------------------------------------------------------------
  { const i = TOWN.ice; K.col(0, -0.14, (i.z0 + i.z1) / 2, 2 * i.x, 0.3, i.z1 - i.z0, 'ice', { minimap: false }) }
  K.col(0, 0.45, -63.1, 2.2, 0.9, 2.2, 'concrete'); K.col(0, 1.5, -63.1, 0.9, 1.6, 0.9, 'concrete', { minimap: false }); look.fountain(0, -63.1)
  both((s) => {
    solid(s, 9.0, 10.8, 0, 5.2, -67.2, -65.4, 'wood', { climb: false, hit: [{ at: [0, 0, 0], size: [1.8, 5.2, 1.8], bullets: false }, { at: [0, 0, 0], size: [0.34, 5.2, 0.34], hit: wood(34) }, { at: [0, -2.3, 0], size: [0.9, 0.6, 0.9], hit: full(4, 60) }] }); look.bigTree(s * 9.9, -66.3)
    P.x.stall(s * 10.65, -60.6, s > 0 ? Math.PI : 0, s > 0 ? { name: 'ginger', shop: 'shop2', stripe: 0x1d5a3c } : { name: 'cocoa', shop: 'shop1' })
  })

  look.lights([[-2.1, 7.0, -69.7], [-12.6, 5.3, -67.4], [2.1, 7.0, -69.7], [12.6, 5.3, -67.4], [-12.4, 3.5, -62.4], [-13.0, 5.2, -67.3], [12.4, 3.5, -62.4], [13.0, 5.2, -67.3], [-19.0, 3.5, -62.4], [-19.6, 5.2, -67.3], [19.0, 3.5, -62.4], [19.6, 5.2, -67.3], [-29.4, 3.4, -62.4], [-30.0, 3.2, -67.4], [29.4, 3.4, -62.4], [30.0, 3.2, -67.4], [-20.6, 4.9, -74.8], [-23.0, 5.2, -79.0], [20.6, 4.9, -74.8], [23.0, 5.2, -79.0], [-29.8, 3.1, -74.6], [-33.0, 3.2, -79.0], [29.8, 3.1, -74.6], [33.0, 3.2, -79.0]])
  look.lights([[-10.2, 3.5, -58.0], [-2.9, 3.4, -54.6], [10.2, 3.5, -58.0], [2.9, 3.4, -54.6]], { hue: 'multi' }); both((s) => { look.sledge(s * 5.2, -57.0, s * 0.6); look.sledge(s * 26.2, -66.9, s * 1.4) })
  { const i = TOWN.ice; K.lie.inside.push([-i.x + 0.1, i.x - 0.1, i.z0 + 0.1, i.z1 - 0.1, -0.10]) }

  // --- things in the streets ------------------------------------------------------------------------------------------------------------------------
  both((s) => {
    solid(s, 20.8, 25.0, 0, 2.3, -66.1, -64.0, 'metal', { climb: false, hit: full(20, 14) }); (s > 0 ? look.tractor(22.9, -65.05, Math.PI) : look.wagon(-22.9, -65.05, 0)) // east a tractor with a plough, west a hay wagon
    for (const [u, z, l, yaw] of [[27.6, -60.2, 1.9, 0.12], [31.0, -64.2, 2.0, 1.45], [16.6, -64.4, 1.9, 0.2]]) K.at(s * u, 0, z, s * yaw, () => { K.col(0, 0.5, 0, l, 1.0, 0.95, 'wood', { hit: full(6, 60) }); look.logs(l) })
    for (const [u, z, len, yaw] of [[21.6, -58.6, 3.2, 0.5], [35.1, -64.2, 3.4, 1.5], [23.0, -72.0, 3.0, 0.05], [6.6, -71.9, 3.0, 0.35], [34.6, -77.6, 3.2, 0.1]]) P.bank(s * u, z, s * yaw, len, 1.0)
    K.at(s * 21.9, 0, -76.6, s * 0.2, () => { K.col(0, 0.5, 0, 1.9, 1.0, 0.95, 'wood', { hit: full(6, 60) }); look.logs(1.9) })
    solid(s, 9.9, 10.9, 0, 2.2, -77.7, -75.6, 'wood', { climb: false, hit: full(6, 60) }); look.woodpile(s, 9.9, 10.9, -77.7, -75.6) // or one could shoot along the back street from end to end, through both doors of the church
    P.x.giftPile(s * 41.0, -60.2, s * 0.2); P.x.giftPile(s * 28.4, -76.0, s * 0.1); P.x.bigGift(s * 40.9, -74.4, 1.1, s * 0.3); P.x.giftPile(s * 40.2, -79.6, s * 1.4)
    for (const [u, z] of [[6.0, -80.9], [7.3, -83.0], [6.2, -84.0]]) { solid(s, u - 0.35, u + 0.35, 0, 0.95, z - 0.13, z + 0.13, 'concrete', { minimap: false }); look.grave(s * u, z) }
  })
  for (const [u, z] of [[24.5, -60.8], [9.3, -73.7]]) both((s) => K.hooks.drops.push(new THREE.Vector3(s * u, 0, z)))
  K.hooks.zones.length = 0

  // the way they look when they come out: down the longest view
  // Everybody comes back at the start farthest from all enemies. With starts only up here too many of a team came in far from the ship and the quay stood
  // empty, so there are two in the port as well, at the ends of the quay. Not more, neither here nor there: with 4 or 5 up here or 3 on the quay red won Hold.
  const spawns = (s) => [[42.9, -58.6, 0], [42.9, -66, 2.9], [42.9, -71.6, 0.3], [41, 17, 1.57], [34, 17, 1.57]].map(([u, z, yaw]) => ({ position: new THREE.Vector3(s * u, 0, z), yaw: s * yaw }))
  /** The other place for C: the middle of the ice. The match picks one of the two when it begins (places.js, core). */
  const square = { name: 'Village square', box: new THREE.Box3(new THREE.Vector3(-6.5, -0.3, -67.6), new THREE.Vector3(6.5, 3, -58.6)) }
  return { K, P, spawns: { blue: spawns(-1), red: spawns(1) }, square, look }
}
