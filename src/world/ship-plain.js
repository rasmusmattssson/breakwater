import * as THREE from 'three'
import { L } from './geo.js'
import { ARENA, SHIP } from './const.js'

// The first, plain version of the warship (?ship=plain, and whenever the ship's pictures are missing). ship.js has the real one, with the same colliders.
// The warship along the quay. West and east are mirror images, so both teams have the same ship.
//   main deck  y 2.2   x -40..40, z 20.5..32.5, narrower towards both ends from x +-31
//   turrets            at x +-24.5, guns pointing outwards, high enough to walk under the barrels
//   deckhouse          x -12..12, z 23.2..29.8: three rooms in a row, the middle one is hold place A
//   upper deck y 4.9   its roof. Stairs at both ends (z 28.0..29.7), ladders on the quay side at x +-10.8
//   bridge     y 7.4   on top of the wheelhouse x -3.5..3.5, stairs from both sides, the gun console stands here
// The shapes that stop people and bullets are final. What you see is plain: walls and decks are single boxes.
const flat = { noBevel: true, bevel: 0 }

export function installPlainShip(K, P) {
  const { V, D, S, block, sign } = P, { z0, z1, y: Y, up: Y2, bridge: Y3, x: SX, taper: TX, tip } = SHIP, CZ = (z0 + z1) / 2, HW = (z1 - z0) / 2, H = Math.PI / 2, W0 = 23.2, W1 = 29.8, X1 = 12
  const GREY = { color: 0x75828f, rust: 0.35 }, DARK = { color: 0x39434d, rust: 0.5 }, DECK = { color: 0x4d5a62, rust: 0.6, rough: 0.1 }, LIGHT = { color: 0xa9b3ba, rust: 0.3 }, steel = { data: { albedo: [0.2, 0.22, 0.24] } }
  const WARM = [1, 0.78, 0.52], SOD = [1, 0.52, 0.17], both = (fn) => { fn(-1); fn(1) }
  const half = (x) => HW - Math.max(0, Math.abs(x) - TX) / (SX - TX) * (HW - tip)
  /** Steel wall with openings, drawn as plates of the same size as what stops you. */
  const wall = (axis, at, from, to, y0, h, openings = [], look = GREY, t = 0.14) => K.wall({ axis, at, from, to, y0, h, t, openings, minimap: y0 < Y + 1, piece: (a, b, lo, hi) => { const m = (a + b) / 2, y = (lo + hi) / 2; V.box(...(axis === 'x' ? [m, y, at, b - a, hi - lo, t] : [at, y, m, t, hi - lo, b - a]), { ...look, bevel: 0.01 }) } })
  /** Railing that stops bodies but not bullets. */
  const rail = (a, c, y, h = 1.05) => { K.rail((a[0] + c[0]) / 2, y + h / 2, (a[1] + c[1]) / 2, Math.max(0.06, Math.abs(c[0] - a[0])), h, Math.max(0.06, Math.abs(c[1] - a[1]))); P.railing([a[0], y, a[1]], [c[0], y, c[1]], { color: LIGHT, kick: false, gap: 1.8 }) }
  const thing = (x, y, z, w, h, d, look = DARK, surf = 'metal') => { K.col(x, y + h / 2, z, w, h, d, surf, { minimap: y < Y + 0.1 }); V.box(x, y + h / 2, z, w, h, d, { ...look, bevel: 0.04 }) }

  const hull = () => {
    const cuts = [[-TX, TX]]; for (let i = 0; i < 3; i++) { const a = TX + (SX - TX) * i / 3, b = TX + (SX - TX) * (i + 1) / 3; cuts.push([a, b], [-b, -a]) }
    for (const [a, b] of cuts) { const w = 2 * Math.min(HW, half((a + b) / 2) + 0.1); K.col((a + b) / 2, Y / 2 - 1.2, CZ, b - a, Y + 2.4, w, 'metal', { data: { albedo: [0.12, 0.13, 0.14], floor: true } }); S.box((a + b) / 2, Y / 2 - 1.2, CZ, b - a, Y + 2.3, w, { ...DARK, ...flat }) }
    // plating: straight in the middle, drawn in towards a sharp nose beyond the walkable deck
    const nose = SX + 5, at = (x, k) => [x, Y + 0.02, CZ + k * (Math.abs(x) <= SX ? half(x) : tip * (nose - Math.abs(x)) / (nose - SX))], xs = [-nose, -SX, -TX, TX, SX, nose], st = D.tint(D.style({ ...DECK, uv: 0.5 }))
    for (let i = 0; i < 5; i++) {
      const [a, b] = [xs[i], xs[i + 1]], q = [at(a, -1), at(b, -1), at(b, 1), at(a, 1)].map((p) => D.vert(...p, 0, 1, 0, p[0] * 0.5, p[2] * 0.5, st)); D.outQuad(...q, 0, 1, 0)
      for (const k of [-1, 1]) for (const [y0, y1, c] of [[-2.6, -1.1, { color: 0x4b2a26, rust: 0.6 }], [-1.1, Y + 0.02, { ...GREY, color: 0x66727e }]]) { const s2 = V.tint(V.style({ ...c, uv: 0.5 })), p = at(a, k), r = at(b, k), n = [p[2] - r[2], 0, r[0] - p[0]].map((v) => v * k); if (n[2] * k < 0) n[0] = -n[0], n[2] = -n[2]; const v = [[p[0], y0, p[2]], [r[0], y0, r[2]], [r[0], y1, r[2]], [p[0], y1, p[2]]].map((o) => V.vert(...o, ...n, o[0] * 0.5, o[1] * 0.5, s2)); V.outQuad(...v, ...n) }
    }
    both((s) => { sign(D, 'barge', s * 28, 0.9, z0 - 0.03, 3.4, Math.PI, 0xd8dde0) })
    for (let x = -28.5; x < 29; x += 4.75) if (P.gangs.every((g) => Math.abs(g - x) > 1.6)) D.at(x, 0.5, z0 - 0.2, 0, (b) => { b.push(new THREE.Matrix4().makeRotationX(H)); P.tyre(b, 0.5, 0.26); b.pop() })
  }

  /** The edge of the main deck: bulwark or railing you see, and a wall you do not see above it. */
  const edge = () => {
    const gaps = P.gangs.map((x) => ({ from: x - 0.95, to: x + 0.95, y0: Y, y1: Y + 1 })), open = { from: -13.05, to: 13.05, y0: Y, y1: Y + 1 }
    wall('x', z0 + 0.06, -TX, TX, Y, 1, [...gaps, open], GREY, 0.1); wall('x', z1 - 0.06, -TX, TX, Y, 1, [open], GREY, 0.1); rail([-13.05, z0 + 0.06], [13.05, z0 + 0.06], Y); rail([-13.05, z1 - 0.06], [13.05, z1 - 0.06], Y)
    both((s) => {
      wall('z', s * (SX - 0.06), CZ - tip, CZ + tip, Y, 1, [], GREY, 0.1); K.ghost(s * SX, 6.5, CZ, 0.2, 13, tip * 2, { climb: false })
      both((k) => { const dx = s * (SX - TX), dz = k * (tip - HW), l = Math.hypot(dx, dz); K.at(s * (TX + SX) / 2, 0, CZ + k * (HW + tip) / 2, Math.atan2(-dz, dx), () => { K.col(0, Y + 0.5, 0, l, 1, 0.1, 'metal'); V.box(0, Y + 0.5, 0, l, 1, 0.1, { ...GREY, bevel: 0.01 }); K.ghost(0, 6.5, 0, l, 13, 0.2, { climb: false }) }) })
    })
    K.ghost(0, 6.5, z1, TX * 2, 13, 0.2, { climb: false })
    // towards the quay: open at the gangways, and high up where the ziplines come in
    const cuts = [-TX, ...P.gangs.flatMap((x) => [x - 0.95, x + 0.95]), TX]
    for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > 0.02) P.ghostGap(cuts[i], cuts[i + 1], z0, 13, z0)
  }

  const deckhouse = () => {
    const door = (a, b, y = Y) => ({ from: a, to: b, y0: y, y1: y + 2.25 }), slot = (a, b, y) => ({ from: a, to: b, y0: y + 1.05, y1: y + 1.75 }), h = Y2 - 0.2 - Y
    both((s) => { wall('z', s * (X1 - 0.07), W0, W1, Y, h, [door(24, 25.7)]); wall('z', s * 4.5, W0 + 0.14, W1 - 0.14, Y, h, [door(27.8, 29.5)], LIGHT, 0.12) })
    wall('x', W0 + 0.07, -X1 + 0.14, X1 - 0.14, Y, h, [door(-0.95, 0.95), slot(-4, -2.2, Y), slot(2.2, 4, Y)]); wall('x', W1 - 0.07, -X1 + 0.14, X1 - 0.14, Y, h, [door(-4.2, -2.4), door(2.4, 4.2)])
    K.col(0, Y2 - 0.1, (W0 + W1) / 2, X1 * 2, 0.2, W1 - W0, 'metal', { minimap: false, ...steel }); V.box(0, Y2 - 0.1, (W0 + W1) / 2, X1 * 2 + 0.16, 0.2, W1 - W0 + 0.16, { ...DECK, bevel: 0.02 })
    // rooms: chart table in the middle one, lockers and engine room boxes in the outer ones
    thing(0, Y, 25.65, 2.4, 1.0, 1.2, { color: 0x4a5a50, rust: 0.2 }); D.box(0, Y + 1.02, 25.65, 2.1, 0.03, 0.95, { layer: L.glow, color: 0x9fd0c0, glow: 0.7, ...flat }); thing(0, Y, 28.95, 1.5, 2.0, 1.3, { color: 0x5d6b77, rust: 0.3 }) // the tall locker keeps you from seeing through all three rooms
    both((s) => { thing(s * 8.6, Y, 27.8, 1.8, 1.1, 1.3, { color: 0x6b6a3e, rust: 0.6 }); thing(s * 7.4, Y, 23.75, 2.6, 1.95, 0.7, { color: 0x4a5a66, rust: 0.4 }); thing(s * 5.6, Y, 24.2, 0.9, 1.1, 1.7, { color: 0x8a744e }, 'wood') /* reaches back to the wall: no pocket behind it */ })
    for (const x of [-8.4, 0, 8.4]) P.tubeLamp(x, Y2 - 0.26, 26.5, 'x', 13)
    both((s) => { P.wallLamp(s * (X1 + 0.04), Y + 2.45, 26.4, s * H, WARM, 12); P.wallLamp(s * 5.4, Y + 2.35, W0 - 0.02, Math.PI, SOD, 9) })
    // side decks: low lockers towards the quay, tall ones towards the sea
    both((s) => { thing(s * 7, Y, 22.85, 2.4, 1.1, 0.66, DARK); thing(s * 8, Y, 30.15, 2.2, 1.95, 0.68, { color: 0x5d6b77, rust: 0.4 }) })

    // --- upper deck
    const step = (s) => ({ from: 28, to: 29.7, y0: Y2, y1: Y2 + 1 }), lad = (s) => ({ from: s * 10.8 - 0.45, to: s * 10.8 + 0.45, y0: Y2, y1: Y2 + 1 })
    both((s) => {
      wall('z', s * (X1 - 0.05), W0, W1, Y2, 1, [step(s)], GREY, 0.1); P.stairs([s * 16.4, Y, 28.85], [s * 12.1, Y2, 28.85], 1.7); for (const z of [27.95, 29.75]) K.rail(s * 14.2, Y + 2, z, 4.3, 4, 0.06)
      thing(s * 13.2, Y, 28.85, 2.1, 1.25, 1.55, DARK) // no dead corner under the stairs
      P.ladder(s * 10.8, Y, W0, Math.PI, Y2 - Y)
      K.col(s * 9.5, Y2 + 1.3, 26.3, 1.7, 2.6, 1.9, 'metal', { minimap: false }); V.lathe(s * 9.5, Y2, 26.3, [[1.02, 0], [0.98, 0.25], [0.9, 0.3], [0.82, 3.6], [0.88, 3.65], [0.88, 3.9], [0.74, 3.9], [0.7, 3.2]], 16, GREY); V.lathe(s * 9.5, Y2 + 3.0, 26.3, [[0.85, 0], [0.84, 0.5]], 16, { color: 0x202428, rust: 0.3 })
    })
    wall('x', W0 + 0.05, -X1 + 0.1, X1 - 0.1, Y2, 1, [lad(-1), lad(1)], GREY, 0.1); wall('x', W1 - 0.05, -X1 + 0.1, X1 - 0.1, Y2, 1, [], GREY, 0.1)

    // --- wheelhouse with the open bridge on its roof
    const hw = Y3 - 0.2 - Y2; both((s) => wall('z', s * 3.43, 24, 29, Y2, hw, [door(26.9, 28.6, Y2)], LIGHT)); wall('x', 24.07, -3.36, 3.36, Y2, hw, [slot(-2.9, -0.2, Y2), slot(0.2, 2.9, Y2)], LIGHT); wall('x', 28.93, -3.36, 3.36, Y2, hw, [], LIGHT)
    K.col(0, Y3 - 0.1, 26.5, 7.1, 0.2, 5.1, 'metal', { minimap: false, ...steel }); V.box(0, Y3 - 0.1, 26.5, 7.3, 0.2, 5.3, { ...DECK, bevel: 0.02 })
    thing(0, Y2, 27.75, 0.5, 2.15, 1.9, { color: 0x4a5a66, rust: 0.3 }); thing(0, Y2, 24.6, 3.0, 0.95, 0.6, { color: 0x3d4a44, rust: 0.2 }); P.tubeLamp(0, Y3 - 0.26, 25.9, 'x', 5)
    both((s) => { P.stairs([s * 7.4, Y2, 24.95], [s * 3.6, Y3, 24.95], 1.6); for (const z of [24.1, 25.8]) K.rail(s * 5.3, Y2 + 2, z, 3.4, 4, 0.06) /* ends 1.65 m from the funnel, so that people pass */; thing(s * 4.6, Y2, 24.95, 1.6, 1.2, 1.45, DARK); wall('z', s * 3.45, 24, 29, Y3, 1.05, [{ from: 24.12, to: 25.8, y0: Y3, y1: Y3 + 1.05 }], GREY, 0.1) })
    wall('x', 24.05, -3.4, 3.4, Y3, 1.05, [], GREY, 0.1); wall('x', 28.95, -3.4, 3.4, Y3, 1.05, [], GREY, 0.1)
    thing(0, Y3, 24.62, 1.7, 1.02, 0.6, { color: 0x3d4a44, rust: 0.2 }); D.at(0, Y3 + 1.04, 24.62, 0, (b) => b.box(0, 0, 0, 1.4, 0.03, 0.42, { layer: L.glow, color: 0x7fd0a0, glow: 1.2, ...flat }), 0.12)
    // mast with radar, behind the bridge
    K.col(0, Y3 + 4, 28.2, 0.7, 8, 0.7, 'metal', { minimap: false }); V.lathe(0, Y3, 28.2, [[0.42, 0], [0.34, 1.4], [0.16, 9.5]], 10, GREY); for (const [y, w] of [[3.4, 3.2], [5.6, 4.6], [7.6, 2.4]]) V.box(0, Y3 + y, 28.2, w, 0.09, 0.09, GREY); V.box(0, Y3 + 6.4, 27.8, 2.6, 0.7, 0.14, LIGHT); V.cyl(0, Y3 + 4.2, 28.2, 0.75, 0.1, 12, DARK)
    D.lathe(0, Y3 + 9.5, 28.2, [[0.05, 0], [0.07, 0.03], [0.07, 0.15], [0, 0.2]], 8, { layer: L.glow, color: 0xffe8c0, glow: 5 }); K.lamp(0, Y3 + 9.6, 28.2, WARM, 0, { size: 1.8 })
  }

  const turret = (s) => K.at(s * 24.5, Y, CZ, 0, () => {
    K.col(0, 1.4, 0, 4.1, 2.8, 3.9, 'metal'); V.cyl(0, 0, 0, 2.35, 0.42, 20, { ...DARK, bevel: 0.05 })
    const shape = [[-2.05, 0.4], [2.1, 0.4], [2.1, 1.55], [1.25, 2.75], [-1.6, 2.75], [-2.05, 2.1]].map(([x, y]) => [x * s, y]); V.extrude(s > 0 ? shape : shape.reverse(), -1.95, 1.95, { ...GREY, color: 0x6d7a87 })
    for (const z of [-0.75, 0.75]) { V.tube([s * 1.4, 2.12, z], [s * 7.1, 2.72, z], 0.15, 10, { ...DARK, caps: true }); V.tube([s * 1.4, 2.12, z], [s * 3.1, 2.3, z], 0.24, 10, { ...GREY, caps: true }) }
  })

  /** What stands on the open deck: something to hide behind every six to ten metres. */
  const cover = () => both((s) => {
    const r = s > 0 ? 0 : Math.PI
    P.crateStack(s * 17.5, 21.7, r, Y); P.crateStack(s * 19.0, 31.3, r, Y); thing(s * 27.6, Y, 23.4, 1.5, 1.05, 1.1, { color: 0x56633f, rust: 0.4 }); thing(s * 25.4, Y, 30.9, 2.4, 1.1, 1.0, DARK); thing(s * 30.9, Y, 29.4, 1.9, 1.05, 1.7, { ...DECK, color: 0x5d6b77 })
    thing(s * 35.2, Y, CZ, 1.9, 1.2, 1.8, DARK); D.at(s * 35.2, Y + 1.2, CZ, 0, (b) => b.lathe(0, 0, 0, [[0.6, 0], [0.42, 0.12], [0.4, 0.4], [0.6, 0.52], [0, 0.55]], 16, GREY)); thing(s * 33, Y, 23.7, 0.9, 1.3, 0.9, LIGHT); thing(s * 37.9, Y, 28.0, 0.7, 0.8, 0.7, DARK)
    P.lampPole(s * 28.6, 31.9, Y, 4.6)
  })

  P.ship = () => {
    hull(); edge(); deckhouse(); both(turret); cover()
    const { hooks } = K, top = [0, Y3 + 9.3, 28.2]
    hooks.zones.push({ id: 'ship', letter: 'A', name: 'Warship', box: new THREE.Box3(new THREE.Vector3(-4.5, Y - 0.3, W0), new THREE.Vector3(4.5, Y2 - 0.2, W1)) })
    const muzzles = [-1, 1].map((s) => new THREE.Vector3(s * 31.7, Y + 2.75, CZ)); hooks.shipGuns = { muzzle: muzzles[1], muzzles, console: new THREE.Vector3(0, Y3, 25.35) }
    both((s) => P.x.string(top, [s * (SX + 3.6), Y + 1.6, CZ], { hue: 'multi', sag: 1.2, gap: 0.8, size: 0.06, power: 0 }))
  }
}
