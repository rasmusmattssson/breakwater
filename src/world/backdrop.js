import { STORM, uStorm } from './storm.js'
import * as THREE from 'three'
import { L } from './geo.js'
import { SIGN, SIGN_ASPECT } from './signs.js'
import { ARENA } from './const.js'
import { ROOMS } from '../match/sight.js'
import { MIRROR_LAYER } from './mirror.js'

// Everything you see but never reach: the ship, more cranes and stacks, the town, the breakwater.
const flat = { noBevel: true, bevel: 0 }

export function buildBackdrop(K, P) {
  const F = K.g.far, { rng } = K, Q = ARENA.quay, stack = (x, z, yaw, tiers, len = 12.19, y = 0) => { for (let i = 0; i < tiers; i++) K.containers.push({ x: x + rng.range(-0.06, 0.06), y: y + i * 2.6, z: z + rng.range(-0.06, 0.06), yaw: yaw + (rng() < 0.5 ? Math.PI : 0), len, open: false, seed: rng(), far: true }) }
  const sign = (name, x, y, z, w, yaw, color = 0xe8e4d8) => { const r = SIGN[name], h = w / SIGN_ASPECT[name] / 1.5; F.at(x, y, z, yaw, (b) => b.quad([-w / 2, -h / 2, 0], [w, 0, 0], [0, h, 0], { layer: L.sign, color, rect: r, noEdge: true })) }

  // --- stacks behind the side walls; north of the port there are only woods -------------------
  const wave = (i, k) => 0.5 + 0.5 * Math.sin(i * 1.7 + k)
  for (let i = 0; i < 3; i++) { stack(-54 - i * 5.6, -18.5 + i, Math.PI / 2, 2); stack(54, -19 + i * 13.1, Math.PI / 2, i === 2 ? 2 : 3 + i); stack(60, -17 + i * 13.1, Math.PI / 2, 4 - (i % 2)) } stack(-54, -4.8, Math.PI / 2, 1); stack(-60, 8, Math.PI / 2, 1, 6.06); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) stack(s * (67 + i * 6), -22 + i * 3, Math.PI / 2, 2 + Math.round(wave(i, s) * 2.4))
  // yard gantries straddling the stacks
  const rtg = (x, z, h, w, d, yaw, color) => F.at(x, 0, z, yaw, (b) => { const c = { color, rust: 0.5, ...flat }; for (const sx of [-1, 1]) { for (const sz of [-1, 1]) { b.box(sx * w / 2, h / 2 + 0.7, sz * d / 2, 0.7, h - 1.4, 0.6, c); b.box(sx * w / 2, 0.7, sz * d / 2, 1.0, 1.4, 1.4, { color: 0x222222, layer: L.rubber, ...flat }) } b.box(sx * w / 2, 1.8, 0, 0.6, 0.7, d, c); b.beam([sx * w / 2, 2.2, -d / 2], [sx * w / 2, h - 1, d / 2], 0.3, 0.3, c) } for (const sz of [-1, 1]) b.box(0, h, sz * d / 2 * 0.7, w + 1.5, 1.3, 0.8, c); b.box(w * 0.18, h + 1.1, 0, 3.4, 1.6, d * 0.8, { color: 0xb9b6a6, layer: L.clad, ...flat }); b.box(w * 0.18 + 1, h - 1.9, 0, 1.6, 1.9, 1.6, { color: 0x222c33, rough: -0.3, ...flat }); b.box(-w * 0.2, h - 6, 0, 0.6, 0.4, 6, c); for (const s of [-1, 1]) b.beam([-w * 0.2, h - 0.6, s * 2], [-w * 0.2, h - 6, s * 2], 0.06, 0.06, { color: 0x333333, ...flat }) })
  rtg(68, -8, 19, 11, 8, 0, 0xc4901c); rtg(-76, -12, 17, 24, 9, 0, 0xb84a20)

  // --- cranes along the quay ------------------------------------------------------------------------
  P.sts(F, 74, -4, 17.4, { fine: false, label: 'qc2', s: 1.55, out: 21, color: 0x2a5a9a }); P.sts(F, 108, -4, 17.4, { fine: false, label: 'qc2', s: 1.55, out: 22, color: 0x2a5a9a })
  P.sts(F, -66, -4, 17.4, { fine: false, label: 'qc1', s: 1.45, raised: true, out: 21, color: 0x9a3a22 }); P.sts(F, -98, -4, 17.4, { fine: false, label: 'qc1', s: 1.45, raised: true, out: 21, color: 0x9a3a22 })

  // --- the ship ----------------------------------------------------------------------------------------
  P.shipAt = 62
  { const xb = P.shipAt, len = 128, cz = 31.5, hb = 10.6, deck = (t) => 9.6 + 3.8 * Math.max(0, 1 - t / 0.12) ** 1.5, sm = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v) }
    const hull = (t, y) => { const v = Math.min(1, Math.max(0, (y + 1.7) / 13)), a = Math.min(1, t / 0.17) ** 0.62, w = sm((t - 0.028) / 0.26); return hb * (w + (a - w) * Math.min(1, v * 1.15) ** 1.2) * (1 - 0.3 * sm((t - 0.9) / 0.1) * (1 - v)) }
    const levels = [-3.2, -0.9, -0.55, 3, 6.4, 8.8, 9.6], T = []; for (let i = 0; i <= 34; i++) T.push(Math.pow(i / 34, 1.8))
    const col = (y) => (y < -0.7 ? { color: 0x6e2a20, rust: 0.7, uv: 0.35 } : y < 0 ? { color: 0xb9b4a4, rust: 0.6, uv: 0.35 } : (y > 9.1 ? { color: 0xb0ab9c, rust: 0.6, uv: 0.35 } : { color: 0x1c3346, rust: 0.62, uv: 0.35, rough: 0.42 }))
    const pt = (t, k, s) => { const top = deck(t), y = k === levels.length - 1 ? top : levels[k] > 5 ? levels[k] + (top - 9.6) * (levels[k] - 5) / 4.6 : levels[k]; return [xb + t * len + Math.max(0, 1 - (y + 1.7) / 12) * 3.2 * Math.max(0, 1 - t * 9), y, cz + s * hull(t, y)] }
    for (const s of [-1, 1]) for (let i = 0; i < T.length - 1; i++) for (let k = 0; k < levels.length - 1; k++) {
      const a = pt(T[i], k, s), b = pt(T[i + 1], k, s), c = pt(T[i + 1], k + 1, s), d = pt(T[i], k + 1, s), st = F.tint(F.style({ ...col((levels[k] + levels[k + 1]) / 2), layer: L.paint }))
      const nrm = (t, y) => { const e = 0.004, dz = (hull(t + e, y) - hull(Math.max(0, t - e), y)) / (len * (t - e < 0 ? t + e : 2 * e)), dy = (hull(t, y + 0.3) - hull(t, y - 0.3)) / 0.6; const v = new THREE.Vector3(-dz, -dy, 1).normalize(); return [v.x, v.y, s * v.z] }
      const q = [[a, T[i]], [b, T[i + 1]], [c, T[i + 1]], [d, T[i]]].map(([p, t]) => F.vert(...p, ...nrm(t, p[1]), p[0] * 0.35, p[1] * 0.35, st)); F.outQuad(q[0], q[1], q[2], q[3], 0, 0, s)
    }
    for (let i = 0; i < T.length - 1; i++) { const a = pt(T[i], 6, -1), b = pt(T[i + 1], 6, -1), c = pt(T[i + 1], 6, 1), d = pt(T[i], 6, 1), st = F.tint(F.style({ color: 0x5a3a30, rust: 0.8 })), q = [a, b, c, d].map((p) => F.vert(p[0], p[1] - 0.9, p[2], 0, 1, 0, p[0], p[2], st)); F.outQuad(q[0], q[1], q[2], q[3], 0, 1, 0) }
    F.box(xb + len, 3, cz, 0.5, 12.6, hb * 1.9, { color: 0x1c3346, ...flat })
    // name on the bow, following the plating roughly
    const decal = (name, s, x0, x1, y, color) => { const r = SIGN[name], hgt = (x1 - x0) / ((r[2] - r[0]) / (r[3] - r[1])), n = 20, st = F.tint(F.style({ layer: L.sign, color })); for (let i = 0; i < n; i++) { const q = []; for (const [a, v] of [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]]) { const x = x0 + (x1 - x0) * a / n, t = (x - xb) / len, yy = y + (v - 0.5) * hgt, uu = s < 0 ? 1 - a / n : a / n; q.push(F.vert(x, yy, cz + s * (hull(t, yy) + 0.09), -0.3, 0, s, r[0] + (r[2] - r[0]) * uu, r[1] + (r[3] - r[1]) * v, st)) } F.outQuad(q[0], q[1], q[2], q[3], 0, 0, s) } }
    for (const s of [-1, 1]) { decal('ship', s, xb + 9.5, xb + 23, 7.9, 0xd8d2c2); decal('logo2', s, xb + 44, xb + 74, 4.6, 0xb8b4a8)
      const ax = xb + 7.2, y = 6.2, z = cz + s * (hull((ax - xb) / len, y) + 0.12); F.at(ax, y, z, 0, (b) => { const o = { color: 0x1a1d20, rust: 1.1, bevel: 0.05 }; b.box(0, 0.5, 0, 0.34, 2.2, 0.34, o); b.beam([0, -0.6, 0], [-1.05, 0.25, s * 0.1], 0.3, 0.4, o); b.beam([0, -0.6, 0], [1.05, 0.25, s * 0.1], 0.3, 0.4, o); b.box(0, 1.6, -s * 0.1, 1.0, 0.7, 0.5, { color: 0x0c0e10, rust: 0.4 }) }) }
    // foremast with radar platform, forecastle gear
    F.tube([xb + 10, 11, cz], [xb + 10, 19.5, cz], 0.26, 8, { color: 0xb9b5a6 }); F.tube([xb + 10, 19.5, cz], [xb + 10, 23.5, cz], 0.09, 6, { color: 0xb9b5a6 }); for (const k of [-1, 1]) F.beam([xb + 10, 18.4, cz], [xb + 13, 11, cz + k * 2.4], 0.16, 0.16, { color: 0xb9b5a6, ...flat }); F.box(xb + 10, 17.2, cz, 1.5, 0.12, 2.2, { color: 0xb9b5a6 }); F.box(xb + 9.6, 17.9, cz, 0.3, 0.25, 1.7, { color: 0xd8d4c8 }); F.box(xb + 10, 19.6, cz, 0.12, 0.12, 2.6, { color: 0xb9b5a6 })
    F.box(xb + 10, 19.9, cz, 0.35, 0.35, 0.35, { layer: L.glow, color: 0xfff0d0, glow: 5, ...flat }); K.glows.push({ pos: [xb + 10, 19.9, cz], color: [1, 0.9, 0.7], size: 2.5 })
    for (const q of [-4, -2, 2, 4]) F.cyl(xb + 7 + Math.abs(q) * 0.6, 10.6, cz + q, 0.5, 1.4, 8, { color: 0x3a4248 })
    // containers on deck: only the outside of the block is drawn
    const bays = 5, across = 7; for (let b = 0; b < bays; b++) { const x = xb + 19.5 + b * 13.3; for (let a = 0; a < across; a++) { const h = 3 + ((b * 5 + a * 3) % 3), z = cz + (a - 3) * 2.55; for (let k = 0; k < h; k++) if (b === 0 || a === 0 || k >= h - 2) K.containers.push({ x, y: 9.7 + k * 2.6, z, yaw: b === 0 ? Math.PI : 0, len: 12.19, seed: rng(), far: true }) } F.box(x + 6.65, 14, cz, 0.7, 9, 18.5, { color: 0x8a4a2a, rust: 0.6, ...flat }) }
    // bridge and funnel
    const sx = xb + 100, wh = { color: 0xd6d2c6, rust: 0.45, ...flat }, gl = { color: 0x121a20, rough: -0.35, metal: 0.4, rust: 0, ...flat }; F.box(sx, 19.5, cz, 11, 20, 18, wh); for (let i = 0; i < 6; i++) { F.box(sx - 5.52, 12 + i * 2.9, cz, 0.1, 0.9, 15, gl); F.box(sx, 12 + i * 2.9, cz - 9.02, 9, 0.9, 0.1, gl); F.box(sx, 13.3 + i * 2.9, cz, 12.2, 0.14, 19.2, wh) } F.box(sx - 0.8, 31, cz, 9.6, 3.2, 24, wh); F.box(sx - 5.7, 31.3, cz, 0.1, 1.5, 23, gl); F.box(sx - 1, 31.3, cz - 12.05, 8, 1.4, 0.1, gl); F.box(sx + 14, 24, cz, 7, 12, 7, { color: 0x1c3346, ...flat }); F.box(sx + 14, 27, cz, 7.2, 2.4, 7.2, { color: 0xc4901c, ...flat }); F.tube([sx, 32.6, cz], [sx, 42, cz], 0.3, 7, wh); F.box(sx, 38, cz, 0.4, 0.4, 7, wh); F.box(sx, 42, cz, 0.6, 0.6, 0.6, { layer: L.glow, color: 0xfff0d0, glow: 5, ...flat })
    for (let i = 0; i < 9; i++) F.box(sx - 5.6, 12.1 + (i % 6) * 2.9, cz - 6 + i * 1.4, 0.1, 0.8, 0.9, { layer: L.glow, color: 0xffd9a0, glow: 1.5, ...flat })
    // mooring lines to the quay
    for (const [a, b] of [[71, 59.5], [75, 66.5], [82, 93]]) F.tube([a, 8.6, cz - hull((a - xb) / len, 8.6)], [b, 0.5, Q - 0.8], 0.05, 5, { layer: L.card, color: 0xb9ab8c }) }

  // --- port buildings, silos, masts ---------------------------------------------------------------------
  const shed = (x, z, w, h, d, color) => { F.box(x, h / 2, z, w, h, d, { layer: L.clad, color, rust: 0.5, uv: 0.4, ...flat }); F.at(x, h, z, Math.PI / 2, (b) => b.extrude([[-d / 2 - 0.5, 0], [d / 2 + 0.5, 0], [0, d * 0.12]], -w / 2 - 0.5, w / 2 + 0.5, { layer: L.clad, color: 0x5a6664, uv: 0.4 })); for (let i = 0; i < Math.floor(w / 9); i++) F.box(x - w / 2 + 5 + i * 9, 2.6, z + d / 2 + 0.05, 4.4, 5.2, 0.12, { color: 0x3a4a50, ...flat }) }
  shed(126, -46, 44, 14, 24, 0x8c9aa0); shed(-132, -40, 40, 12, 22, 0xa0937e)
  for (let i = 0; i < 5; i++) { F.cyl(84 + i * 12.4, 0, -118, 5.8, 34, 20, { layer: L.concrete, color: 0xb8b2a4, uv: 0.4 }); if (i < 4) F.box(90 + i * 12.4, 35, -118, 13, 2.6, 4, { layer: L.clad, color: 0x8a9490, ...flat }) }
  for (const [x, h] of [[-8, 58], [6, 46]]) { F.lathe(x, 0, -150, [[2.6, 0], [1.7, h]], 14, { layer: L.concrete, color: 0xb8aca0, uv: 0.3 }); F.lathe(x, h * 0.86, -150, [[1.98, 0], [1.9, h * 0.06]], 14, { color: 0x9a3022 }); K.glows.push({ pos: [x, h + 0.5, -150], color: [1, 0.12, 0.04], size: 5 }) }
  for (const [x, z, h] of [[-56, -25.6, 26], [58, -26, 26], [-57, 14.5, 24], [55, 4, 24]]) { F.lathe(x, 0, z, [[0.4, 0], [0.16, h]], 8, { layer: L.metal, color: 0x9a9c98 }); F.lathe(x, h - 0.3, z, [[1.5, 0], [1.5, 0.25]], 10, { layer: L.metal, color: 0x777777 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; F.at(x + Math.cos(a) * 1.5, h - 0.5, z + Math.sin(a) * 1.5, Math.PI / 2 - a, (b) => { b.box(0, 0, 0, 0.7, 0.5, 0.3, { color: 0x44484a, ...flat }); b.quad([-0.3, -0.2, 0.16], [0.6, 0, 0], [0, 0.4, 0], { layer: L.glow, color: 0xffb060, glow: 7 }) }, 0.6) } K.glows.push({ pos: [x, h - 0.5, z], color: [1, 0.55, 0.2], size: 6 }) }

  // --- town and hills, mostly haze -------------------------------------------------------------------------
  for (let i = 0; i < 74; i++) { const a = -2.75 + i / 73 * 2.9 + rng.range(-0.02, 0.02), r = rng.range(215, 275), h = 12 + 46 * rng() ** 2.6 + 20 * Math.exp(-(((a + 0.95) / 0.32) ** 2)) * (0.5 + rng() * 0.9), w = rng.range(8, 20), x = Math.cos(a) * r, z = Math.sin(a) * r, y = -a + rng.range(-0.3, 0.3); F.at(x, 0, z, y, (b) => { b.box(0, h / 2, 0, w, h, w * rng.range(0.6, 1.1), { layer: L.concrete, color: rng.pick([0x8a8894, 0x9a8f8a, 0x7c8494]), uv: 0.2, ...flat }); if (h > 34) b.box(0, h + 2, 0, w * 0.4, 4, w * 0.4, { layer: L.concrete, color: 0x8a8894, uv: 0.2, ...flat }) }) }
  const st = F.tint(F.style({ layer: L.cloth, color: 0x4a5a4c, uv: 0.02 })), ridge = (r, h0, h1, a0, a1, n, seed) => { const id = []; for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + (a1 - a0) * t, h = (h0 + (h1 - h0) * (0.5 + 0.25 * Math.sin(t * 9 + seed) + 0.15 * Math.sin(t * 23 + seed * 2) + 0.1 * Math.sin(t * 51 + seed))) * Math.min(1, t * 9, (1 - t) * 9), x = Math.cos(a) * r, z = Math.sin(a) * r; id.push([F.vert(x, -4, z, -Math.cos(a), 0.5, -Math.sin(a), i, 0, st), F.vert(x * 1.12, h, z * 1.12, -Math.cos(a) * 0.5, 0.8, -Math.sin(a) * 0.5, i, 1, st)]) } for (let i = 0; i < n; i++) F.outQuad(id[i][0], id[i + 1][0], id[i + 1][1], id[i][1], -Math.cos((a0 + a1) / 2), 0, -Math.sin((a0 + a1) / 2)) }
  ridge(300, 14, 52, -3.35, 0.32, 90, 1.3); ridge(330, 6, 26, 0.95, 1.75, 40, 4.1); ridge(300, 8, 30, 2.62, 3.1, 30, 2.2)

  // --- breakwater and lighthouse against the sun ---------------------------------------------------------------
  { const A = [-210, 128], C = [-62, 176], n = 190; for (let i = 0; i < n; i++) { const t = i / (n - 1), s = rng.range(1.6, 3.6), o = rng.range(-1, 1); F.at(A[0] + (C[0] - A[0]) * t + o * 1.6, -1.6 + rng.range(0, 1.6) * (1 - Math.abs(o)), A[1] + (C[1] - A[1]) * t + o * 4, rng() * 6, (b) => b.box(0, 0, 0, s * 1.5, s, s, { layer: L.concrete, color: P.vary(0x7a7468, 0.2), bevel: 0.3, uv: 0.5 }), rng.range(-0.5, 0.5), rng.range(-0.4, 0.4)) }
    F.beam([A[0], 0.9, A[1]], [C[0], 0.9, C[1]], 3, 1.4, { layer: L.concrete, color: 0xa39c8e, uv: 0.4, ...flat }); const [x, z] = C; F.lathe(x, 1.2, z, [[2.4, 0], [2.4, 2], [1.7, 2.2], [1.25, 13], [2, 13.2], [2, 13.6], [1.1, 13.7]], 16, { color: 0xd8d2c4, rust: 0.4 }); F.lathe(x, 5.6, z, [[1.62, 0], [1.42, 3.4]], 16, { color: 0xa83424, rust: 0.4 }); F.lathe(x, 14.9, z, [[1.05, 0], [1.05, 1.9]], 12, { layer: L.glow, color: 0xffe2a8, glow: 3 }); F.lathe(x, 16.8, z, [[1.5, 0], [0.9, 1], [0, 1.6]], 14, { color: 0xa83424 }); K.glows.push({ pos: [x, 15.8, z], color: [1.6, 1.2, 0.7], size: 9, blink: 1 }) }
  // two ships on the horizon, buoys
  for (const [x, z, s, yaw] of [[-40, 262, 1, 0.1], [120, 236, 0.8, -0.2]]) F.at(x, -1.7, z, yaw, (b) => { const o = { color: 0x3a2a28, ...flat }; b.extrude([[-34 * s, 0], [30 * s, 0], [37 * s, 6 * s], [-35 * s, 5 * s]], -4, 4, o); b.box(-25 * s, 11 * s, 0, 9 * s, 12 * s, 7, { color: 0xc9c5b8, ...flat }); for (let i = 0; i < 4; i++) b.box((-10 + i * 11) * s, 8 * s, 0, 9.5 * s, 5.4 * s, 7, { color: rng.pick([0x9c3f2c, 0x2b4a78, 0x8d8f8c, 0x355f3f]), ...flat }) })
  for (const [x, z, c] of [[-46, 74, 0xb02a1a], [30, 96, 0x2a7a3a]]) { F.lathe(x, -2, z, [[1.1, 0], [1.1, 0.9], [0.5, 1.1], [0.35, 3.2], [0, 3.3]], 12, { color: c, rust: 0.6 }); K.glows.push({ pos: [x, 1.6, z], color: c === 0xb02a1a ? [1.4, 0.15, 0.05] : [0.2, 1.3, 0.3], size: 2.4, blink: 1 }) }
}

/** Soft halo round every lamp: one instanced quad per lamp. */
export function createHalos(glows, shared) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); const n = glows.length
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap((l) => [...l.pos, l.size])), 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(glows.flatMap((l) => [...l.color, l.blink || 0])), 4)); g.instanceCount = n
  const inside = ([x, y, z]) => ROOMS.some(([a, b]) => x > a[0] && x < b[0] && y > a[1] && y < b[1] && z > a[2] && z < b[2]); g.setAttribute('iOut', new THREE.InstancedBufferAttribute(new Float32Array(glows.map((l) => (inside(l.pos) ? 0 : 1))), 1))
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared }, vertexShader: `attribute vec4 iPos, iCol; attribute float iOut; varying vec2 vU; varying vec3 vC; uniform float uTime; ${STORM}
    void main(){ vU = position.xy; vec4 p = viewMatrix*vec4(iPos.xyz,1.); float d = -p.z, s = uStorm.x, near = min(.35,.35*iPos.w); p.xyz *= 1.-near/max(d,.5); p.xy += position.xy*iPos.w*(1.+1.5*s*smoothstep(3.,14.,d)); // in driving snow the light hangs in the air round each lamp, and leads the way when the lamp itself is gone
      p.xyz *= 1.-iOut*s*clamp(d-16.,0.,14.)/max(d,1.); // it hangs in front of the lamp as well: drawn where sight ends, or somebody far away would stand out dark against it
      float glow = s < .002 ? 1. : pow(stormLeft(iPos.xyz, cameraPosition), .42)*(1.+s*mix(-.35,1.3,smoothstep(3.,14.,d)))*(1.-.30*s*(.5+.5*sin(uTime*11.+iPos.x*3.)*sin(uTime*6.3+iPos.z*2.)));
       vC = iCol.rgb*mix(1., pow(max(0.,sin(uTime*1.6+iPos.x)),6.)*1.6, iCol.a)*smoothstep(.6,2.5,d)*exp(-d*.0035)*glow; gl_Position = projectionMatrix*p; }`, fragmentShader: 'varying vec2 vU; varying vec3 vC; void main(){ float r = length(vU); if (r > 1.) discard; float f = 1.-r; gl_FragColor = vec4(vC*(f*f*f*.16+pow(f,9.)*.5), 1.); }' }))
  m.frustumCulled = false; m.renderOrder = 8; m.name = 'halos'; return m
}

/** Gulls circling on the wind. Wings beat in the vertex shader. */
export function createGulls(rng, sharedTime, n = 16) {
  const p = [], c = [], w = [], id = [], tri = (...v) => { const b = p.length / 3; for (const [x, y, z, k, f] of v) { p.push(x, y, z); w.push(f); c.push(k) } id.push(b, b + 1, b + 2) }
  for (const s of [-1, 1]) { tri([0, 0, -0.16, 0.85, 0], [s * 0.34, 0, -0.10, 0.8, 0.5 * s], [0, 0, 0.14, 0.8, 0]); tri([s * 0.34, 0, -0.10, 0.8, 0.5 * s], [s * 0.34, 0, 0.12, 0.7, 0.5 * s], [0, 0, 0.14, 0.8, 0]); tri([s * 0.34, 0, -0.10, 0.75, 0.5 * s], [s * 0.78, 0, 0.12, 0.12, 1 * s], [s * 0.34, 0, 0.12, 0.6, 0.5 * s]) }
  tri([-0.055, 0, 0], [0, 0.05, -0.34], [0.055, 0, 0]); tri([-0.055, 0, 0], [0.055, 0, 0], [0, 0.03, 0.36]); tri([-0.055, -0.04, 0], [0.055, -0.04, 0], [0, 0, -0.34]); tri([-0.08, 0, 0.42], [0.08, 0, 0.42], [0, 0.02, 0.2]); for (let i = 0; i < c.length; i++) { c[i] ??= 0.85; w[i] ??= 0 }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('shade', new THREE.Float32BufferAttribute(c, 1)); g.setAttribute('wing', new THREE.Float32BufferAttribute(w, 1)); g.setIndex(id)
  const a = [], b = []; for (let i = 0; i < n; i++) { a.push(rng.range(-46, 40), rng.range(9, 24), rng.range(14, 58), rng.range(6, 20)); b.push(rng() * 6.28, rng.range(0.22, 0.4) * (rng() < 0.5 ? -1 : 1), rng.range(0.9, 1.4), rng() * 9) }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(b), 4)); g.instanceCount = n
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uStorm, ...sharedTime }, vertexShader: `attribute float shade, wing; attribute vec4 iA, iB; uniform float uTime; uniform vec4 uStorm; varying float vS; varying vec3 vP;
    void main(){ float t = uTime*iB.y+iB.x, sg = sign(iB.y), e = .12*sin(t*2.3+iB.w); vec3 c = iA.xyz+vec3(cos(t)*iA.w, sin(t*.7+iB.w)*2., sin(t)*iA.w*.8);
      vec3 f = normalize(vec3(-sin(t)*sg, .08*cos(t*.7+iB.w), cos(t)*.8*sg)), r = normalize(cross(f, vec3(0.,1.,0.))); vec3 u = cross(r,f); r = normalize(r + u*sg*.45); u = cross(r,f);
      float glide = smoothstep(-.2,.5,sin(uTime*.5+iB.w*3.)), beat = sin(uTime*9.+iB.w*7.)*(1.-glide)*.55+.12; vec3 p = position*iB.z; p.y += abs(wing)*(beat*(abs(wing) > .7 ? 1.15 : .75))*.6*iB.z; vS = shade; vP = c + r*p.x + u*p.y - f*p.z; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); if (uStorm.x > .25) gl_Position = vec4(2.,2.,2.,1.); }`, // they sit the blizzard out
    fragmentShader: 'varying float vS; varying vec3 vP; void main(){ vec3 n = normalize(cross(dFdx(vP),dFdy(vP))); float l = abs(n.y); gl_FragColor = vec4(mix(vec3(.30,.27,.27), vec3(.95,.72,.50), .35+.5*l)*vS, 1.); }' }))
  m.frustumCulled = false; m.name = 'gulls'; return m
}

/** Sunbeams through openings of the warehouse. openings: [corner, side u, side v] in world space. */
export function createShafts(openings, sun, shared, noise) {
  const n = openings.length, box = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), g = new THREE.InstancedBufferGeometry(); g.index = box.index; g.setAttribute('position', box.attributes.position); g.instanceCount = n
  const A = [], U = [], V = [], D = [], S = new THREE.Vector3(...sun.dir); for (const [p, u, v, k = 1] of openings) { const l = (p[1] + Math.max(u[1], v[1], 0) - 0.02) / S.y; A.push(...p, k); U.push(...u); V.push(...v); D.push(-S.x * l, -S.y * l, -S.z * l) }
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iU', new THREE.InstancedBufferAttribute(new Float32Array(U), 3)); g.setAttribute('iV', new THREE.InstancedBufferAttribute(new Float32Array(V), 3)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(D), 3))
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uNoise: { value: noise }, ...shared }, vertexShader: 'attribute vec4 iP; attribute vec3 iU, iV, iD; varying vec3 vL, vC, vW; varying float vK; void main(){ mat3 M = mat3(iU,iV,iD); vW = iP.xyz + M*position; vL = position; vC = inverse(M)*(cameraPosition-iP.xyz); vK = iP.w; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `varying vec3 vL, vC, vW; varying float vK; uniform sampler2D uNoise; uniform float uTime; uniform vec4 uStorm;
      void main(){ vec3 d = vL-vC, inv = 1./(d+sign(d)*1e-5), a = -vC*inv, b = (1.-vC)*inv, lo = min(a,b), hi = max(a,b); float t0 = max(max(lo.x,lo.y),lo.z), t1 = min(min(hi.x,hi.y),hi.z); bool inside = t0 < 0.;
        if (gl_FrontFacing == inside) discard; // nearest face outside, farthest face inside
        t0 = max(t0,0.); if (t1 <= t0) discard; float len = (t1-t0)*length(vW-cameraPosition); vec3 m = vC+d*(t0+t1)*.5; vec2 e = smoothstep(0.,.16,m.xy)*smoothstep(1.,.84,m.xy);
        float n = texture2D(uNoise, vec2(m.x*.6+m.y*.3, m.z*.35)+uTime*vec2(.004,-.006)).r; float k = (1.-exp(-len*.16))*e.x*e.y*(1.-m.z*.55)*(.45+n*1.1)*smoothstep(0.,.8,len);
        gl_FragColor = vec4(vec3(1.,.72,.45)*k*vK*.17*(1.-.85*uStorm.x), 1.); }` }))
  m.frustumCulled = false; m.renderOrder = 7; m.name = 'sunbeams'; return m
}
