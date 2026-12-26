// What a bullet and a look meet: the third argument of nearly everything solid, given as `hit` (what it may look like: src/core/physics.js).
// A box WITHOUT a rule stops every bullet: concrete, stone, earth, trunks, hull, turrets, containers, huts, tanks, cabinets, machines.
//
// All costs are centimetres of solid wood, the unit of `pierce` in src/shared/weaponData.js:
//   shotgun 5, pistol 7, SMG 10, revolver 11, assault rifle 22, machine gun 34, marksman 40, sniper 60.
// So a thing that costs 15 lets an assault rifle through with about half its damage and keeps an SMG out.
// Use the REAL thickness of what you see, not the thickness of the box.
//
// A new thing on the map: K.col(x, y, z, w, h, d, 'wood', { hit: wood(4) }). Nothing else to do.

/** Steel sheet or plate, thickness in millimetres. A millimetre of steel stops as much as 5 cm of wood. */
export const steel = (mm) => ({ s: mm * 5 })
/** Boards and planks, thickness in centimetres (both sides together, if the thing is hollow). */
export const wood = (cm) => ({ s: cm })
/** Something with things in it: skin = what the sides cost together, per = each metre of the way inside. The way counts, so a corner is weaker than the middle. */
export const full = (skin, per) => ({ s: skin, p: per })

export const HIT = {
  glass: { s: 0.3 },
  sheet: steel(2),            // side of an open container
  clad: steel(1.6),           // two thin sheets with air between: walls and roof of the warehouse
  tread: { ...steel(3), m: 18 }, // a step: from right below 15. Flat into its edge it would be 30 cm of steel, but nobody understands why a thin step stops a rifle, so never more than 18
  beam: steel(8), pipe: steel(8),
  guard: steel(3),            // loose plates round platforms
  walk: steel(6),             // floors of platforms
  leaf: steel(4),             // the torn gate
  bulwark: steel(8), parapet: steel(5), house: steel(4), inner: steel(3), deck: steel(5), // the ship, from thick to thin
  crate: full(5.6, 22),       // boards 2.8 cm on each side, packed with parts
  gift: full(1.2, 9), cartons: full(1.2, 15), sheeted: full(4, 25),
  stall: full(10, 6), timber: full(2, 100), pallet: full(1, 32),
  locker: full(15, 10), drawers: full(12, 18), barrel: full(8, 45), snow: full(1.5, 25), rubber: full(3, 28), hollowPipe: full(20, 1),
}

/**
 * Glass between bars: nu by nv panes, and each breaks for itself (core/combat.js breaks them, world/glass.js draws them). w, h: size of the whole window.
 * lies: 'x' or 'z' = the way a window in a wall runs, 'flat' = in a roof, w along x and h along z.
 */
export const panes = (lies, w, h, nu = 1, nv = 1) => Array.from({ length: nu * nv }, (_, i) => {
  const u = ((i % nu + 0.5) / nu - 0.5) * w, v = ((Math.floor(i / nu) + 0.5) / nv - 0.5) * h, a = w / nu, b = h / nv
  return { ...(lies === 'x' ? { at: [u, v, 0], size: [a, b, 0.03] } : lies === 'z' ? { at: [0, v, u], size: [0.03, b, a] } : { at: [u, 0, v], size: [a, 0.03, b] }), hit: HIT.glass }
})

/** Parts given with y from the foot of a box that is h high. */
export const standing = (h, parts) => parts.map((p) => ({ ...p, at: [p.at[0], p.at[1] - h / 2, p.at[2]] }))
/** Round and upright, radius r, from y0 to y1 over the middle of the box: four crossed boxes that fill it to 92 to 100 %. */
export const round = (r, y0, y1, hit, x = 0, z = 0, o = {}) => [0, 1, 2, 3].map((k) => ({ at: [x, (y0 + y1) / 2, z], size: [2 * r * 0.924, y1 - y0, 2 * r * 0.383], rot: [0, k * Math.PI / 4, 0], ...(hit ? { hit } : {}), ...o }))
/** Pipe lying along z that one can look through: eight strips round the bore. */
export const pipe = (x, y, r, len, hit) => Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return { at: [x + Math.cos(a) * (r - 0.02), y + Math.sin(a) * (r - 0.02), 0], size: [0.04, 2 * r * 0.42, len], rot: [0, 0, a], hit } })

/** Open steps on a ramp (K.ramp gives `on`): n steps of steel and a beam at each side. grating: the steps let everything through. */
export const steps = (on, { n, w, depth, thick = 0.035, drop = 0.05, grating = false }) => [
  ...(grating ? [] : Array.from({ length: n }, (_, i) => on.level((i + 0.5) / n, (i + 1) / n, -drop, w - 0.1, thick, depth, HIT.tread))),
  ...[-1, 1].map((s) => on.along(-0.07, s * (w / 2 - 0.03), 0.05, 0.26, HIT.beam)),
]

/** Everything below the floor of a wagon, y from the ground: planks, frame, eight wheels with their boxes, brake gear. Between them one shoots and looks through. */
export const wagon = (len, top, w) => standing(top, [
  { at: [0, top - 0.04, 0], size: [len, 0.08, w], hit: wood(8), surface: 'wood' },
  { at: [0, 0.88, 0], size: [len, 0.24, 2.3], surface: 'metal' },
  ...[-1, 1].flatMap((k) => [-0.9, 0.9].flatMap((q) => [-1, 1].flatMap((s) => { const x = k * (len / 2 - 1.9) + q; return [
    { at: [x, 0.565, s * 0.755], size: [0.80, 0.80, 0.13], surface: 'metal' }, { at: [x, 0.60, s * 1.02], size: [0.24, 0.32, 0.22], surface: 'metal' }] }))),
  { at: [1.1, 0.60, -0.35], size: [1.1, 0.30, 0.30], surface: 'metal', hit: HIT.barrel }, { at: [-0.5, 0.62, 0.5], size: [0.70, 0.26, 0.36], surface: 'metal', hit: HIT.locker },
])
/** Desk of the harbour office: a top on a drawer unit at each end. */
export const desk = (w, d) => standing(1, [
  { at: [0, 0.978, 0], size: [w, 0.044, d], hit: wood(4.4) }, { at: [0, 0.55, 0], size: [w - 1, 0.78, 0.03], hit: wood(3) },
  ...[-1, 1].map((s) => ({ at: [s * (w / 2 - 0.26), 0.48, 0], size: [0.48, 0.95, d - 0.06], hit: full(5, 15) })),
])
/** Fir of up to four metres: nobody looks through the branches, but only the trunk and the pot stop a bullet. */
export const fir = (r, h) => standing(h, [{ at: [0, h / 2, 0], size: [r, h, r], bullets: false }, { at: [0, h / 2, 0], size: [0.12, h, 0.12], hit: wood(10) }, { at: [0, 0.2, 0], size: [0.5, 0.4, 0.5], hit: full(4, 60) }])

// ---- the ship's rooms and deck: w, h, d as in thing(...) -----------------------------------------------------------------------------
const legs = (w, h, d, a) => [-1, 1].flatMap((i) => [-1, 1].map((k) => ({ at: [i * (w / 2 - a), h / 2, k * (d / 2 - a)], size: [0.1, h, 0.1], hit: wood(10), surface: 'wood' })))
export const SHIP_HIT = {
  dinner: (w, h, d) => standing(h, [{ at: [0, h - 0.02, 0], size: [w, 0.04, d], hit: wood(4), surface: 'wood' }, { at: [0, h - 0.17, 0], size: [w, 0.30, d], bullets: false }, ...legs(w, h, d, 0.13)]),
  bench: (w, h, d) => standing(h, [{ at: [0, h - 0.045, 0], size: [w, 0.09, d], hit: wood(9), surface: 'wood' }, ...[-1, 1].map((s) => ({ at: [0, h - 0.255, s * (d / 2 - 0.2)], size: [w - 0.36, 0.33, 0.2], hit: full(4, 20), surface: 'wood' })), ...legs(w, h, d, 0.13)]),
  counter: (w, h, d) => standing(h, [{ at: [0, 0.47, 0], size: [w, 0.94, d], hit: HIT.drawers }, ...[1.345, h - 0.015].map((y) => ({ at: [0, y, -d / 2 + 0.18], size: [w, 0.03, 0.36], hit: wood(3), surface: 'wood' })), ...[-1, 1].map((s) => ({ at: [s * (w / 2 - 0.02), (0.94 + h) / 2, -d / 2 + 0.18], size: [0.04, h - 0.94, 0.36], hit: wood(4), surface: 'wood' })), { at: [0, 1.62, -d / 2 + 0.14], size: [w - 0.1, 0.5, 0.22], hit: full(1, 20) }]),
  chest: () => full(8, 14),
  locker: () => HIT.locker,
  capstan: (w, h, d, x) => standing(h, [{ at: [0, 0.17, 0], size: [w, 0.34, d] }, ...[-1, 1].flatMap((s) => round(0.29, 0.34, 1.19, null, 0, s * 0.48)), { at: [-Math.sign(x) * 0.62, 0.60, 0], size: [0.5, 0.52, 0.66] }]),
  vent: (w, h) => standing(h, [...round(0.32, 0, 0.93, HIT.hollowPipe), ...round(0.44, 0.93, 1.24, HIT.hollowPipe)]),
  bollards: (w, h, d) => standing(h, [{ at: [0, 0.03, 0], size: [w, 0.06, d] }, ...[-1, 1].map((s) => ({ at: [s * 0.18, 0.4, 0], size: [0.26, 0.78, 0.26] }))]),
  funnel: () => standing(2.6, round(0.87, 0, 3.9, HIT.hollowPipe)),
}
