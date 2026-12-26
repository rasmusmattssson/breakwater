import * as THREE from 'three'
import { L } from './geo.js'
import { ARENA, SHIP } from './const.js'
import { MODELS } from '../shared/models.js'
import { installPlainShip } from './ship-plain.js'
import { S, GREY } from './ship-skin.js'
import { hull as plates, bulwark, mainDeck, sheetWall, doorFrame, deckPlate, PAINT } from './ship-shape.js'
import { createLook } from './ship-look.js'
import { HIT, SHIP_HIT as SH, steps } from './hits.js'

// The warship along the quay. West and east are mirror images in what stops you, so both teams have the same ship.
//   main deck  y 2.2   x -40..40, z 20.5..32.5, narrower towards both ends from x +-31
//   turrets            at x +-24.5, guns pointing outwards, high enough to walk under the barrels
//   deckhouse          x -12..12, z 23.2..29.8: three rooms in a row, the middle one is hold place A
//   upper deck y 4.9   its roof. Stairs at both ends (z 28.0..29.7), ladders on the quay side at x +-10.8
//   bridge     y 7.4   on top of the wheelhouse x -3.5..3.5, stairs from both sides, the gun console stands here
// This file has everything that stops people and bullets (final: tools/ship/colliders.mjs compares it) and says what is drawn there.
// ship-shape.js hull, decks, walls   ship-skin.js material   ship-look.js meshes, what is drawn when   ship-plain.js the first plain version, ?ship=plain
const flat = { noBevel: true, bevel: 0 }, pick = new URLSearchParams(globalThis.location?.search || '').get('ship')

export function installShip(K, P) {
  if (pick === 'plain' || !MODELS.ship?.steelColor) return installPlainShip(K, P)
  const { S: Sh } = P, { z0, z1, y: Y, up: Y2, bridge: Y3, x: SX, taper: TX, tip } = SHIP, CZ = (z0 + z1) / 2, HW = (z1 - z0) / 2, H = Math.PI / 2, W0 = 23.2, W1 = 29.8, X1 = 12
  const WARM = [1, 0.78, 0.52], SOD = [1, 0.52, 0.17], both = (fn) => { fn(-1); fn(1) }, look = createLook({ K, P }), { zone, fine, room, top: T } = look, SHADE = { color: 0x5d676f, rust: 0.2, ...flat }
  const half = (x) => HW - Math.max(0, Math.abs(x) - TX) / (SX - TX) * (HW - tip)
  /** Steel wall with openings: what stops you, a simple shape for shadow and reflection, and the two sheets you see. */
  const wall = (axis, at, from, to, y0, h, openings = [], plus, minus, t = 0.14, view = {}) => {
    K.wall({ axis, at, from, to, y0, h, t, openings, minimap: y0 < Y + 1, hit: t === 0.12 ? HIT.inner : t > 0.12 ? HIT.house : y0 === Y ? HIT.bulwark : HIT.parapet, piece: (a, b, lo, hi) => { const m = (a + b) / 2, y = (lo + hi) / 2, q = Math.max(0.02, t - 0.05); Sh.box(...(axis === 'x' ? [m, y, at, b - a, hi - lo, q] : [at, y, m, q, hi - lo, b - a]), SHADE) } })
    if (plus || minus) sheetWall({ axis, at, from: from + (view.from || 0), to: to + (view.to || 0), y0, h, t, openings, plus, minus, ends: view.ends })
  }
  /** Railing that stops bodies but not bullets. */
  const rail = (a, c, y, h = 1.05) => { K.rail((a[0] + c[0]) / 2, y + h / 2, (a[1] + c[1]) / 2, Math.max(0.06, Math.abs(c[0] - a[0])), h, Math.max(0.06, Math.abs(c[1] - a[1]))); look.railing([a[0], y, a[1]], [c[0], y, c[1]], h) }
  /** Something solid. draw(builder, x, y, z, w, h, d) or a plain steel box. */
  const thing = (x, y, z, w, h, d, draw, surf = 'metal', hit = null) => { K.col(x, y + h / 2, z, w, h, d, surf, { minimap: y < Y + 0.1, hit: hit && hit(w, h, d, x) }); if (!draw?.inside) Sh.box(x, y + h / 2, z, w - 0.04, h, d - 0.04, SHADE); (draw || look.box)(x, y, z, w, h, d) }
  const stairs = (low, high, w) => { K.ramp(low, high, w, 0.2, 'metal', (on) => { const n = Math.round((high[1] - low[1]) / 0.2); return steps(on, { n, w, depth: Math.abs(high[0] - low[0]) / n + 0.04, thick: 0.04 }) }); look.stairs(low, high, w) }

  const hull = () => {
    const cuts = [[-TX, TX]]; for (let i = 0; i < 3; i++) { const a = TX + (SX - TX) * i / 3, b = TX + (SX - TX) * (i + 1) / 3; cuts.push([a, b], [-b, -a]) }
    for (const [a, b] of cuts) { const w = 2 * Math.min(HW, half((a + b) / 2) + 0.1); K.col((a + b) / 2, Y / 2 - 1.2, CZ, b - a, Y + 2.4, w, 'metal', { data: { albedo: [0.12, 0.13, 0.14], floor: true } }); Sh.box((a + b) / 2, Y / 2 - 1.2, CZ, b - a, Y + 2.3, w - 0.1, SHADE) }
    plates(zone); mainDeck(zone); look.hull()
  }

  /** The edge of the main deck: bulwark or railing you see, and a wall you do not see above it. */
  const edge = () => {
    const gaps = P.gangs.map((x) => ({ from: x - 0.95, to: x + 0.95, y0: Y, y1: Y + 1 })), open = { from: -13.05, to: 13.05, y0: Y, y1: Y + 1 }, G = (l) => l.map((o) => [o.from, o.to])
    wall('x', z0 + 0.06, -TX, TX, Y, 1, [...gaps, open], null, null, 0.1); wall('x', z1 - 0.06, -TX, TX, Y, 1, [open], null, null, 0.1); rail([-13.05, z0 + 0.06], [13.05, z0 + 0.06], Y); rail([-13.05, z1 - 0.06], [13.05, z1 - 0.06], Y)
    bulwark(zone, fine, G([...gaps, open]), G([open]))
    both((s) => {
      wall('z', s * (SX - 0.06), CZ - tip, CZ + tip, Y, 1, [], { b: zone(s * SX), color: PAINT.hull }, { b: zone(s * SX), color: PAINT.hull }, 0.1); K.ghost(s * SX, 6.5, CZ, 0.2, 13, tip * 2, { climb: false })
      both((k) => { const dx = s * (SX - TX), dz = k * (tip - HW), l = Math.hypot(dx, dz); K.at(s * (TX + SX) / 2, 0, CZ + k * (HW + tip) / 2, Math.atan2(-dz, dx), () => { K.col(0, Y + 0.5, 0, l, 1, 0.1, 'metal', { hit: HIT.bulwark }); Sh.box(0, Y + 0.5, 0, l, 1, 0.05, SHADE); K.ghost(0, 6.5, 0, l, 13, 0.2, { climb: false }) }) })
    })
    K.ghost(0, 6.5, z1, TX * 2, 13, 0.2, { climb: false })
    // towards the quay: open at the gangways, and high up where the ziplines come in
    const cuts = [-TX, ...P.gangs.flatMap((x) => [x - 0.95, x + 0.95]), TX]
    for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.02) P.ghostGap(cuts[i], cuts[i + 1], z0, 13, z0)
  }

  const deckhouse = () => {
    const door = (a, b, y = Y) => ({ from: a, to: b, y0: y, y1: y + 2.25 }), slot = (a, b, y) => ({ from: a, to: b, y0: y + 1.05, y1: y + 1.75 }), h = Y2 - 0.2 - Y, OUT = { color: PAINT.house, shift: 0.7 }, IN = { color: PAINT.cream, rust: 0 }, GRN = { color: PAINT.green, rust: 0 }
    const rm = (x) => room(x < -4.5 ? 'W' : x > 4.5 ? 'E' : 'A'), M = zone(0)
    both((s) => {
      const o = door(24, 25.7), q = door(27.8, 29.5), outer = { b: M, ...OUT }, inner = { b: rm(s * 8), ...IN }; wall('z', s * (X1 - 0.07), W0, W1, Y, h, [o], s > 0 ? outer : inner, s > 0 ? inner : outer, 0.14, { ends: false }); doorFrame(M, 'z', s * (X1 - 0.07), o); look.door('z', s * X1, s, o, 1)
      const a = { b: rm(0), ...GRN }, c = { b: rm(s * 8), ...IN }; wall('z', s * 4.5, W0 + 0.14, W1 - 0.14, Y, h, [q], s > 0 ? c : a, s > 0 ? a : c, 0.12, { ends: false }); doorFrame(rm(0), 'z', s * 4.5, q, { color: PAINT.cream })
    })
    const front = [door(-0.95, 0.95), slot(-4, -2.2, Y), slot(2.2, 4, Y)], back = [door(-4.2, -2.4), door(2.4, 4.2)]
    for (const [at, k, ops] of [[W0 + 0.07, -1, front], [W1 - 0.07, 1, back]]) {
      wall('x', at, -X1 + 0.14, X1 - 0.14, Y, h, ops); const cut = (a, b) => ops.filter((o) => o.from >= a && o.to <= b)
      sheetWall({ axis: 'x', at, from: -X1, to: X1, y0: Y, h, ends: false, openings: ops, [k > 0 ? 'plus' : 'minus']: { b: M, ...OUT } }); for (const [a, b, L] of [[-X1 + 0.14, -4.5, IN], [-4.5, 4.5, GRN], [4.5, X1 - 0.14, IN]]) sheetWall({ axis: 'x', at, from: a, to: b, y0: Y, h, ends: false, openings: cut(a, b), [k > 0 ? 'minus' : 'plus']: { b: rm((a + b) / 2), ...L } })
      for (const o of ops) if (o.y0 === Y) { doorFrame(M, 'x', at, o); look.door('x', at + k * 0.07, k, o, o.from < -1 ? -1 : o.from < 0 ? 0 : 1) } else look.window(at, k, o)
    }
    K.col(0, Y2 - 0.1, (W0 + W1) / 2, X1 * 2, 0.2, W1 - W0, 'metal', { minimap: false, hit: HIT.deck, data: { albedo: [0.2, 0.22, 0.24] } }); Sh.box(0, Y2 - 0.1, (W0 + W1) / 2, X1 * 2, 0.16, W1 - W0, SHADE)
    deckPlate(M, -X1 - 0.08, X1 + 0.08, W0 - 0.08, W1 + 0.08, Y2, 0.2, { rim: [11.86, 23.34, 29.66] }); look.ceilings(Y2 - 0.2)
    // rooms: chart table in the middle one, lockers and engine room boxes in the outer ones
    thing(0, Y, 25.65, 2.4, 1.0, 1.2, look.chartTable); thing(0, Y, 28.95, 1.5, 2.0, 1.3, look.rack) // the tall locker keeps you from seeing through all three rooms
    both((s) => { thing(s * 8.6, Y, 27.8, 1.8, 1.1, 1.3, look.roomTable, 'metal', s > 0 ? SH.bench : SH.dinner); thing(s * 7.4, Y, 23.75, 2.6, 1.95, 0.7, look.roomTall, 'metal', SH.counter); thing(s * 5.6, Y, 24.2, 0.9, 1.1, 1.7, look.roomLow, 'wood', SH.chest) /* reaches back to the wall: no pocket behind it */ })
    for (const x of [-10, -6.7, -2.2, 2.2, 6.7, 10]) look.tubeLamp(x, Y2 - 0.26, 26.5, 22)
    both((s) => { look.wallLamp(s * (X1 + 0.0), Y + 2.45, 26.4, s * H, WARM, 12); look.wallLamp(s * 5.4, Y + 2.35, W0, Math.PI, SOD, 9) })
    // side decks: low lockers towards the quay, tall ones towards the sea
    both((s) => { thing(s * 7, Y, 22.85, 2.4, 1.1, 0.66, look.locker, 'metal', SH.locker); thing(s * 8, Y, 30.15, 2.2, 1.95, 0.68, look.cabinet, 'metal', SH.locker) })

    // --- upper deck
    const step = (s) => ({ from: 28, to: 29.7, y0: Y2, y1: Y2 + 1 }), lad = (s) => ({ from: s * 10.8 - 0.45, to: s * 10.8 + 0.45, y0: Y2, y1: Y2 + 1 }), PAR = { b: M, color: PAINT.house, shift: 0.7, up: 2.7 }
    both((s) => {
      wall('z', s * (X1 - 0.05), W0, W1, Y2, 1, [step(s)], PAR, PAR, 0.1); look.coping('z', s * (X1 - 0.05), W0, W1, Y2 + 1, [step(s)]); stairs([s * 16.4, Y, 28.85], [s * 12.1, Y2, 28.85], 1.7); for (const z of [27.95, 29.75]) K.rail(s * 14.2, Y + 2, z, 4.3, 4, 0.06)
      thing(s * 13.2, Y, 28.85, 2.1, 1.25, 1.55, look.locker, 'metal', SH.locker) // no dead corner under the stairs
      P.ladder(s * 10.8, Y, W0, Math.PI, Y2 - Y)
      K.col(s * 9.5, Y2 + 1.3, 26.3, 1.7, 2.6, 1.9, 'metal', { minimap: false, hit: SH.funnel() }); Sh.cyl(s * 9.5, Y2, 26.3, 0.82, 3.9, 10, { ...SHADE }); look.funnel(s * 9.5, Y2, 26.3)
    })
    wall('x', W0 + 0.05, -X1 + 0.1, X1 - 0.1, Y2, 1, [lad(-1), lad(1)], PAR, PAR, 0.1); wall('x', W1 - 0.05, -X1 + 0.1, X1 - 0.1, Y2, 1, [], PAR, PAR, 0.1); look.coping('x', W0 + 0.05, -X1, X1, Y2 + 1, [lad(-1), lad(1)]); look.coping('x', W1 - 0.05, -X1, X1, Y2 + 1, [])

    // --- wheelhouse with the open bridge on its roof
    const hw = Y3 - 0.2 - Y2, WH = { b: T, color: PAINT.house, shift: 2.3 }, WI = { b: room('B'), ...IN }
    both((s) => { const o = door(26.9, 28.6, Y2); wall('z', s * 3.43, 24, 29, Y2, hw, [o], s > 0 ? WH : WI, s > 0 ? WI : WH, 0.14, { ends: false }); doorFrame(T, 'z', s * 3.43, o); look.door('z', s * 3.5, s, o, -1) })
    const fr = [slot(-2.9, -0.2, Y2), slot(0.2, 2.9, Y2)]; wall('x', 24.07, -3.36, 3.36, Y2, hw, fr, WI, WH, 0.14, { from: -0.14, to: 0.14, ends: false }); for (const o of fr) look.window(24.07, -1, o); wall('x', 28.93, -3.36, 3.36, Y2, hw, [], WH, WI, 0.14, { from: -0.14, to: 0.14, ends: false })
    K.col(0, Y3 - 0.1, 26.5, 7.1, 0.2, 5.1, 'metal', { minimap: false, hit: HIT.deck, data: { albedo: [0.2, 0.22, 0.24] } }); Sh.box(0, Y3 - 0.1, 26.5, 7.1, 0.16, 5.1, SHADE); deckPlate(T, -3.65, 3.65, 23.85, 29.15, Y3, 0.2, { b: room('B') })
    thing(0, Y2, 27.75, 0.5, 2.15, 1.9, look.radioRack); thing(0, Y2, 24.6, 3.0, 0.95, 0.6, look.helm); both((s) => look.tubeLamp(s * 1.7, Y3 - 0.26, 26.0, 12, 'B'))
    const PB = { b: T, color: PAINT.house, shift: 2.3, up: 2.5 }
    both((s) => { stairs([s * 7.4, Y2, 24.95], [s * 3.6, Y3, 24.95], 1.6); for (const z of [24.1, 25.8]) K.rail(s * 5.3, Y2 + 2, z, 3.4, 4, 0.06) /* ends 1.65 m from the funnel, so that people pass */; thing(s * 4.6, Y2, 24.95, 1.6, 1.2, 1.45, look.locker, 'metal', SH.locker); const o = { from: 24.12, to: 25.8, y0: Y3, y1: Y3 + 1.05 }; wall('z', s * 3.45, 24, 29, Y3, 1.05, [o], PB, PB, 0.1); look.coping('z', s * 3.45, 24, 29, Y3 + 1.05, [o], T) })
    wall('x', 24.05, -3.4, 3.4, Y3, 1.05, [], PB, PB, 0.1); wall('x', 28.95, -3.4, 3.4, Y3, 1.05, [], PB, PB, 0.1); look.coping('x', 24.05, -3.5, 3.5, Y3 + 1.05, [], T); look.coping('x', 28.95, -3.5, 3.5, Y3 + 1.05, [], T)
    thing(0, Y3, 24.62, 1.7, 1.02, 0.6, look.console)
    // mast with radar, behind the bridge
    K.col(0, Y3 + 4, 28.2, 0.7, 8, 0.7, 'metal', { minimap: false, hit: [{ at: [0, 0, 0], size: [0.5, 8, 0.5] }] }); Sh.lathe(0, Y3, 28.2, [[0.4, 0], [0.32, 1.4], [0.15, 9.5]], 6, SHADE); look.mast(0, Y3, 28.2); K.lamp(0, Y3 + 9.6, 28.2, WARM, 0, { size: 1.8 })
  }

  const turret = (s) => K.at(s * 24.5, Y, CZ, 0, () => { K.col(0, 1.4, 0, 4.1, 2.8, 3.9, 'metal'); Sh.box(0, 1.5, 0, 3.6, 2.4, 3.6, SHADE); look.turret(s) })

  /** What stands on the open deck: something to hide behind every six to ten metres. */
  const cover = () => both((s) => {
    const r = s > 0 ? 0 : Math.PI
    P.crateStack(s * 17.5, 21.7, r, Y); P.crateStack(s * 19.0, 31.3, r, Y); thing(s * 27.6, Y, 23.4, 1.5, 1.05, 1.1, look.ammo); thing(s * 25.4, Y, 30.9, 2.4, 1.1, 1.0, look.locker, 'metal', SH.locker); thing(s * 30.9, Y, 29.4, 1.9, 1.05, 1.7, look.hatch)
    thing(s * 35.2, Y, CZ, 1.9, 1.2, 1.8, look.capstan, 'metal', SH.capstan); thing(s * 33, Y, 23.7, 0.9, 1.3, 0.9, look.vent, 'metal', SH.vent); thing(s * 37.9, Y, 28.0, 0.7, 0.8, 0.7, look.bollards, 'metal', SH.bollards)
    P.lampPole(s * 28.6, 31.9, Y, 4.6)
  })

  P.ship = () => {
    hull(); edge(); deckhouse(); both(turret); cover()
    const { hooks } = K, top = [0, Y3 + 9.3, 28.2]
    hooks.zones.push({ id: 'ship', letter: 'A', name: 'Warship', box: new THREE.Box3(new THREE.Vector3(-4.5, Y - 0.3, W0), new THREE.Vector3(4.5, Y2 - 0.2, W1)) })
    hooks.shipGuns = look.guns(new THREE.Vector3(0, Y3, 25.35)); hooks.ship = look.hook; look.christmas()
    both((s) => P.x.string(top, [s * (SX + 3.6), Y + 1.6, CZ], { hue: 'multi', sag: 1.2, gap: 0.8, size: 0.06, power: 0 }))
  }
}
