import { WH, ARENA } from './const.js'
import { WRAP } from './xmas.js'
import { L } from './geo.js'

const CANDY = { layer: L.wrap, rust: WRAP.candy, metal: 1, color: 0xffffff }

// Dressing the port for Christmas Eve: where the lights, garlands, wreaths, figures and drifts go.
// Runs after layout.js has placed everything that people walk round.
export function dress(K, P) {
  const X = P.x, F = WH.floor2, H = Math.PI / 2, top = 2.62, top2 = 5.22

  // --- container yard: a canopy of warm lights over the main lane, coloured ones along the boxes -------------
  const zig = [[-27, 5.5, -19.9], [-20.6, 5.35, -15.7], [-13.4, 5.3, -20.2], [-5.0, 5.35, -15.7], [2.8, 2.9, -20.1], [10.2, 2.85, -15.0], [20.7, 5.35, -18.75], [25.0, 5.3, -14.9]]
  X.strings(zig, { sag: 0.55, gap: 0.42, power: 5, every: 3.6, size: 0.04 })
  const box = (x, z, l, y, s, o) => X.string([x - l / 2, y, z + s * 1.25], [x + l / 2, y, z + s * 1.25], { sag: 0.10, ...o }) // along the long side of a container
  for (const [x, z, l, y, s, o] of [[-21.5, -21.4, 12, top, 1, {}], [0, -21.4, 6, top, 1, { hue: 'multi' }], [21, -20, 12, top, 1, {}], [-10.8, -14.4, 12, top, -1, { hue: 'multi' }], [19.1, -13.6, 12, top, -1, {}], [-22.4, -14.4, 6, top2, -1, {}], [-10.8, -14.4, 12, top, 1, {}], [19.1, -13.6, 12, top, 1, { hue: 'multi' }], [21.6, 3.4, 6, top, 1, {}]]) box(x, z, l, y, s, o)
  X.string([-27.75, top, -17.6], [-27.75, top, -5.6], {}); X.string([27.75, top, -16.2], [27.75, top, -4.2], { hue: 'multi' }); X.string([-27.35, top, 6.2], [-27.35, top, 12.2], { hue: 'multi' }); X.string([27.35, top, 7.1], [27.35, top, 13.1], {})
  // arches of garland at both ends of the tunnels
  for (const [x, z, yaw, l] of [[-21.5, -21.4, 0, 12.19], [21, -20, 0, 12.19], [0, -21.4, 0, 6.06], [0, -14.4, H, 6.06]]) K.at(x, 0, z, yaw, () => { for (const s of [-1, 1]) K.at(s * (l / 2 + 0.06), 0, 0, s * H, () => X.garland([[-1.1, 0.7, 0], [-1.08, 2.42, 0], [0, 2.5, 0], [1.08, 2.42, 0], [1.1, 0.7, 0]], { sag: 0.03, r: 0.14, light: 1.6, bows: false })) })

  // inside the tunnels: a string along both top corners
  for (const [x, z, yaw, l, hue] of [[-21.5, -21.4, 0, 12.19, 'warm'], [21, -20, 0, 12.19, 'multi'], [0, -21.4, 0, 6.06, 'warm'], [0, -14.4, H, 6.06, 'multi']]) K.at(x, 0, z, yaw, () => { for (const s of [-1, 1]) X.string([-l / 2 + 0.15, 2.36, s * 1.08], [l / 2 - 0.15, 2.36, s * 1.08], { sag: 0.02, gap: 0.30, hue, power: 2.6, every: 3 }) })

  // --- warehouse: Santa's workshop -----------------------------------------------------------------------------
  const wx = WH.x + 0.5, wz = WH.z + 0.62, ey = WH.eaves - 0.30
  for (const s of [-1, 1]) {
    X.strings([[-wx, ey, s * wz], [-6.5, ey, s * wz], [0, ey, s * wz], [6.5, ey, s * wz], [wx, ey, s * wz]], { sag: 0.12, gap: 0.32, power: 4.2, every: 3.2, size: 0.042 })
    X.strings([[s * wx, ey, -wz], [s * wx, WH.ridge - 0.12, 0], [s * wx, ey, wz]], { sag: 0.06, gap: 0.32, power: 3.4, size: 0.042 })
    X.icicles([-wx, ey + 0.05, s * (wz + 0.02)], [wx, ey + 0.05, s * (wz + 0.02)], { per: 4.2, len: 0.55, r: 0.024 }); X.roll([-wx, ey + 0.30, s * (wz - 0.12)], [wx, ey + 0.30, s * (wz - 0.12)], 0.10)
  }
  X.wreath(WH.x + 0.20, 3.75, 0.6, H, 0.62, 3); X.wreath(-WH.x - 0.20, 3.75, 3.6, -H, 0.62, 3); X.wreath(-7.4, 4.35, WH.z + 0.20, 0, 0.55, 3); X.wreath(-5.7, 3.9, -WH.z - 0.20, Math.PI, 0.5, 3); X.wreath(6.3, 3.9, -WH.z - 0.20, Math.PI, 0.5, 3)
  const door = (axis, at, a, b, y) => { const s = Math.sign(at), p = (u, h) => (axis === 'x' ? [u, h, at + s * 0.26] : [at + s * 0.26, h, u]); X.garland([p(a - 0.05, 1.0), p(a - 0.02, y + 0.1), p((a + b) / 2, y + 0.16), p(b + 0.02, y + 0.1), p(b + 0.05, 1.0)], { sag: 0.08, r: 0.2, light: 2.4 }) }
  door('x', WH.z, -9.4, -5.4, 3.1); door('x', WH.z, 4, 5.8, 2.4); door('z', WH.x, -1.4, 2.6, 2.85); door('z', -WH.x, 1.6, 5.6, 2.9); door('x', -WH.z, -7, -4.4, 2.75); door('x', -WH.z, 5, 7.6, 2.75)
  // inside: garlands on the railings, lights in the roof
  const rail = F + 1.06, bay = (a, b, n, z) => Array.from({ length: n + 1 }, (_, i) => [a + (b - a) * i / n, rail, z])
  X.garland(bay(-10.7, 10.7, 9, -4.66), { face: -1, sag: 0.24, r: 0.15, snow: 0, light: 2.6 }); X.garland(bay(2.1, 10.7, 4, 6.0), { face: -1, sag: 0.22, r: 0.15, snow: 0, light: 2.6 }); X.garland([[10.76, rail, -4.6], [10.76, rail, -1], [10.76, rail, 2.5], [10.76, rail, 5.9]], { face: -1, sag: 0.22, r: 0.15, snow: 0, light: 2.6 })
  for (const x of [-7.8, -2.6, 2.6, 7.8]) X.strings([[x, WH.eaves - 0.62, -7.5], [x, WH.ridge - 0.72, 0], [x, WH.eaves - 0.62, 7.5]], { sag: 0.10, gap: 0.42, power: 3, every: 4, hue: x < 0 === (Math.abs(x) > 5) ? 'multi' : 'warm' })
  for (const [x, z] of [[-7.8, -4.85], [-2.6, -4.85], [2.6, -4.85], [7.8, -4.85], [10.95, 6.15], [6.6, 6.15]]) { P.D.box(x, 0.62, z, 0.245, 1.24, 0.255, { ...CANDY, noBevel: true, bevel: 0 }); X.garland([[x - 0.16, 2.1, z - 0.13], [x + 0.17, 2.1, z - 0.13], [x + 0.16, 2.1, z + 0.14], [x - 0.17, 2.1, z + 0.14], [x - 0.16, 2.1, z - 0.13]], { sag: 0, r: 0.11, snow: 0, light: 0, bows: false, balls: false }) }
  X.tree(-1.4, 4.6, 3.5, { snow: 0, hue: 'multi', light: 9 })

  // --- the quay: the big tree on its present, and everything round it ---------------------------------------------
  X.grandTree(-0.35, 2.59, 12.12, 14.6, 4.1, 0.75)
  K.col(-0.35, 3.75, 12.12, 5.4, 2.3, 2.4, 'wood', { minimap: false, hit: [{ at: [0, 0, 0], size: [5.4, 2.3, 2.4], bullets: false }, { at: [0, 0, 0], size: [0.36, 2.3, 0.36] }] }) // the heart of the tree: nobody sees through it, bullets stop at the trunk only
  for (const [a, b] of [[[-4.6, 2.9, 11.2], [-12.2, 5.35, 8.7]], [[3.9, 2.9, 11.2], [9.9, 5.35, 8.7]]]) X.string([a[0], 5.6, a[2]], [b[0], b[1], b[2]], { sag: 0.7, gap: 0.42, power: 5, size: 0.04 })
  X.nutcracker(-10.35, 8.72, 0); X.nutcracker(-4.45, 8.72, 0); X.nutcracker(13.72, -2.1, H); X.nutcracker(13.72, 3.3, H)
  for (const [x, z, y, h] of P.gangs.flatMap((g) => [[g - 1.2, 15.7, 0, 2.5], [g + 1.2, 15.7, 0, 2.5]])) X.candyCane(x, z, P.gangs.includes(x + 1.2) ? 0 : Math.PI, h, 0.075, y)
  for (const [a, b] of [[-43, -32.4], [-27.6, -16.4], [-11.6, 11.6], [16.4, 27.6], [32.4, 43]]) X.string([a, 1.16, ARENA.quay - 0.22], [b, 1.16, ARENA.quay - 0.22], { sag: 0.16, gap: 0.4, power: 3, every: 3.6 }), Array.from({ length: Math.round((b - a) / 3.6) + 1 }, (_, i) => P.V.tube([a + (b - a) * i / Math.round((b - a) / 3.6), 0.3, ARENA.quay - 0.22], [a + (b - a) * i / Math.round((b - a) / 3.6), 1.2, ARENA.quay - 0.22], 0.022, 6, CANDY))
  // --- the crane as a landmark: big bulbs along legs, portal and boom ------------------------------------------------
  for (const cx of [-20.6, 20.6]) { const w = 4.2, z0 = 6.9, z1 = 17.4, T = 17, big = { sag: 0, gap: 0.95, size: 0.085, power: 0, wire: false }, gy = T + 1.7, tip = z1 + 34, ax = T + 10.6
    for (const x of [cx - w, cx + w]) for (const z of [z0, z1]) X.string([x + Math.sign(x - cx) * 0.5, 2.2, z], [x + Math.sign(x - cx) * 0.5, T, z], big)
    for (const x of [cx - 1.5, cx + 1.5]) { X.string([x, gy, z0 - 9], [x, gy, tip], big); X.string([x, ax, z1 - 1], [x, gy + 0.6, z1 + 32], { ...big, hue: 'gold' }); X.string([x, ax, z1 - 1], [x, gy + 0.6, z0 - 8], { ...big, hue: 'gold' }) }
    for (const z of [z0, z1]) X.string([cx - w, 5.75, z + (z > 12 ? 0.35 : -0.35)], [cx + w, 5.75, z + (z > 12 ? 0.35 : -0.35)], { ...big, gap: 0.5, size: 0.05, power: 4 })
    X.wreath(cx, 5.3, z1 + 0.42, 0, 0.95, 5); X.wreath(cx, 5.3, z0 - 0.42, Math.PI, 0.95, 5) }
  // far away: the ship dressed over all, lights on the other cranes, a tree in the town
  { const far = { sag: 0, gap: 2.4, size: 0.15, power: 0, wire: false }; const o = P.shipAt - 27, z = 31.5; X.string([o + 28, 13.5, z], [o + 37, 23, z], { ...far, hue: 'multi', gap: 1.4 }); X.string([o + 37, 23, z], [o + 127, 43, z], { ...far, hue: 'multi', sag: 5 }); X.string([o + 127, 43, z], [o + 152, 14, z], { ...far, hue: 'multi' }); for (const s of [-1, 1]) X.string([o + 33, 13.2, z + s * 7], [o + 150, 10.2, z + s * 10.7], { ...far, gap: 3 })
    for (const cx of [74, 108]) for (const x of [cx - 2.3, cx + 2.3]) X.string([x, 29, -18], [x, 29, 44], { ...far, gap: 3, size: 0.17 }) }

  // --- figures on the roofs, trees in the corners -----------------------------------------------------------------------
  X.deer(7.25, 2.72, -20.1, 0.5); X.deer(11.75, 2.72, -19.8, -0.6, true); X.deer(19.4, 2.72, 3.4, 0.5); X.deer(-28.6, 2.72, 11.4, 1.5)
  for (const [x, y, z, h] of [[-12.4, 5.26, -21.5, 2.6], [23.9, 5.26, -13.5, 2.6], [-24.0, 5.26, -14.4, 2.4], [29.05, 5.26, -5.3, 2.8], [-29.05, 5.26, -16.4, 2.8], [28.6, 2.66, 11.8, 2.4]]) X.tree(x, z, h, { y, air: true })
  for (const [x, z, h] of [[-44, -32, 3.6], [44, -32, 3.6], [-44, 17.8, 3.4], [44, 17.8, 3.4]]) X.tree(x, z, h)
  X.snowman(-30.4, 5.1, 1.9); X.snowman(30.8, 5.6, -1.9); X.snowman(-15, -10.2, 0.5);

  // --- snow that lies thick: caps on the boxes, drifts along the walls, ice on edges --------------------------------------
  const boxes = K.containers.filter((c) => !c.far), under = (c) => boxes.some((o) => o !== c && o.y > c.y + 1 && o.y < c.y + 4 && Math.hypot(o.x - c.x, o.z - c.z) < 4)
  for (const c of boxes) { if (c.y > 5) continue; if (!under(c)) X.cap(c.x, c.y + (c.gift !== undefined && X.tarp ? 2.60 : 2.585), c.z, c.len - 0.04, 2.40, c.yaw, 0.13); else { const o = boxes.find((q) => q !== c && q.y > c.y + 1 && Math.hypot(q.x - c.x, q.z - c.z) < 4); if (c.len > 8 && o) { const along = Math.abs(Math.cos(c.yaw)) > 0.7, a = along ? c.x - 6 : c.z - 6, b = along ? c.x + 6 : c.z + 6, m = along ? o.x : o.z, lo = m - 3.05 - a, hi = b - m - 3.05; for (const [q, l] of [[a + lo / 2, lo], [b - hi / 2, hi]]) if (l > 0.8) X.cap(along ? q : c.x, c.y + 2.585, along ? c.z : q, l, 2.40, along ? 0 : H, 0.12) } }
    if (c.y < 3 && c.len < 14) K.at(c.x, c.y, c.z, c.yaw, () => X.icicles([-c.len / 2 + 0.2, 2.50, 1.235], [c.len / 2 - 0.2, 2.50, 1.235], { per: 1.5, len: 0.26 })) }
  for (const c of K.piles) X.cap(c.x, c.y + c.h - 0.006, c.z, c.w, c.d, c.yaw, 0.095)
  const Z = ARENA.fence, E = ARENA.x + 0.25; for (const [a, b] of [[34, 44.8], [8.6, 30], [-30, -8.6], [-44.8, -34]]) { X.drift([b, Z + 0.1], [a, Z + 0.1], 0.46, 1.1); X.drift([a, Z - 0.1], [b, Z - 0.1], 0.5, 1.2) } X.drift([-E, 18], [-E, Z + 0.4], 0.42, 1.0); X.drift([E, Z + 0.4], [E, 18], 0.42, 1.0)
  for (const [a, b] of [[[-13.1, 8.25], [-10.9, 8.25]], [[-4.0, 8.25], [3.6, 8.25]], [[6.3, 8.25], [13.1, 8.25]]]) X.drift(b, a, 0.34, 0.8)
  for (const [a, b] of [[[-13.1, -8.25], [-7.5, -8.25]], [[-3.9, -8.25], [4.6, -8.25]]]) X.drift(a, b, 0.38, 0.85); for (const [a, b] of [[[-13.25, -8], [-13.25, 1.1]], [[13.25, 3.9], [13.25, 8]]]) X.drift(a[0] < 0 ? b : a, a[0] < 0 ? a : b, 0.34, 0.8)
}
