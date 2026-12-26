import * as THREE from 'three'
import { L } from './geo.js'
import { SIGN } from './signs.js'
import { FIR } from './fir.js'
import { plan, onBranch } from './firs.js'
import { MODELS } from '../shared/models.js'
import { createRng } from '../core/rng.js'
import { GIFTS, SHEET, BAND } from './wraps.js'
import { STORM } from './storm.js'
import { HIT, standing, round, full, fir as firHit } from './hits.js'

// Everything that makes the port a Christmas port. Like props.js: each function places the collider,
// the visible shape, a simple shadow shape, and (for lamps) light that is baked into the map.
// Things with their own baked pictures (blender/xmas_figures.py, xmas_wraps.py, xmas_bear.py) go into K.things and are drawn by baked.js.
// The simple shapes of the first round (blender/xmas_props.py) are only the fallback when those files are missing.

const flat = { noBevel: true, bevel: 0 }
/** Patterns of the wrapping layer, see wrapping() in surface.js. */
export const WRAP = { foil: 0, stripes: 1, dots: 2, stars: 3, checks: 4, zigzag: 5, candy: 6, ribbon: 7, ice: 8, snow: 9, ball: 10 }
export const PAPER = [0x9e1f28, 0x1b5a3a, 0xd6cab2, 0x1d3d6e, 0xb8862c, 0x6e1f3c]
const RED = 0xa3202a, GOLD = 0xc79232, wrap = (id, color, o) => ({ layer: L.wrap, rust: id, color, ...o })
const SNOW = wrap(WRAP.snow, 0xffffff)
const LOOK = { // surface names in the Blender file
  snow: SNOW, coal: { layer: L.rubber, color: 0x1a1a1e, rough: -0.35 }, carrot: { layer: L.rubber, color: 0xd9621a, rough: -0.1 }, twig: { layer: L.wood, color: 0x5a4430 }, scarf: { layer: L.cloth, color: 0xa3242b, rough: 0.2 }, ivory: { layer: L.cloth, color: 0xe2d8c4, rough: 0.2 },
  hat: { layer: L.cloth, color: 0x22232b }, red: { layer: L.paint, color: 0xa8222a, rust: 0, rough: -0.15 }, berry: wrap(WRAP.ball, 0xb0121c), ribbon: wrap(WRAP.ribbon, RED), deer: { layer: L.wood, color: 0xb98a58 }, antler: { layer: L.wood, color: 0xe0cda8 }, nose: { layer: L.glow, color: 0xff2a1c, glow: 3 },
  green: { layer: L.paint, color: 0x1d5a3c, rust: 0 }, black: { layer: L.paint, color: 0x1a1a20, rust: 0, rough: -0.2 }, gold: wrap(WRAP.ball, 0xc98f30), face: { layer: L.paint, color: 0xd8a582, rust: 0 }, cheek: { layer: L.paint, color: 0xc8604c, rust: 0 }, white: { layer: L.paint, color: 0xe6e2d8, rust: 0 }, teddy: { layer: L.cloth, color: 0x9a6a3e, rough: 0.3 }, cream: { layer: L.cloth, color: 0xd8c09a, rough: 0.3 },
}
const HUES = { warm: [[1, 0.60, 0.24]], gold: [[1, 0.52, 0.14]], cool: [[0.55, 0.78, 1]], multi: [[1, 0.10, 0.05], [0.10, 0.85, 0.20], [1, 0.58, 0.14], [0.16, 0.42, 1], [1, 0.60, 0.24]] }
const LAMP = { warm: [1, 0.66, 0.34], gold: [1, 0.60, 0.26], cool: [0.6, 0.8, 1], multi: [1, 0.60, 0.40] }

export function installXmas(K, P) {
  const rng = createRng(2412), { V, D, S, sign } = P, bulbs = K.bulbs = [], X = {}
  const parts = MODELS.xmas?.props || {}

  // --- things with baked pictures ------------------------------------------------------------------
  K.deer = []; const list = K.things = [], turnY = new THREE.Vector3(0, 1, 0), baked = { figures: !!MODELS.figures?.parts, bear: !!MODELS.bear?.parts, gifts: !!MODELS.gifts?.parts }
  /** One copy at the current place. look: four numbers for its material, see wraps.js. */
  const thing = (kind, x, y, z, yaw = 0, look = null, sx = 1, sy = sx, sz = sx) => K.at(x, y, z, yaw, () => { list.push({ kind, look, at: new THREE.Matrix4().compose(K.world(0, 0, 0), new THREE.Quaternion().setFromAxisAngle(turnY, K.yaw()), new THREE.Vector3(sx, sy, sz)) }) })
  const SHEETS = new Map([[PAPER[0], SHEET.red], [PAPER[1], SHEET.green], [PAPER[2], SHEET.cream], [PAPER[3], SHEET.navy], [PAPER[4], SHEET.gold], [PAPER[5], SHEET.silver]]), bandFor = (sheet) => (sheet === SHEET.red ? BAND.gold : sheet === SHEET.gold ? BAND.green : sheet === SHEET.navy ? rng.pick([BAND.cream, BAND.red]) : sheet === SHEET.green ? rng.pick([BAND.red, BAND.cream]) : BAND.red)
  /** The baked present that needs the least stretching for this size; it may stand turned by a quarter. */
  const fit = (w, h, d) => { let best = [9]; GIFTS.forEach((g, i) => { if ((i === 5) !== (Math.max(w, h, d) > 0.98 && w > 0.9)) return; for (const t of [0, 1]) { const r = t ? [d / g[0], h / g[1], w / g[2]] : [w / g[0], h / g[1], d / g[2]], m = Math.log(r[0] * r[1] * r[2]) / 3, e = r.reduce((q, v) => q + Math.abs(Math.log(v) - m), 0) + Math.abs(m) * 0.25; if (e < best[0]) best = [e, `g${i}`, r, t] } }); return best }

  // --- shapes ------------------------------------------------------------------------------------
  /** A Blender part at the current place. recolor: { surface: style }. */
  const model = (b, name, s = 1, recolor = {}) => {
    for (const p of parts[name] || []) {
      const g = p.geometry
      if (!g.attributes.uv) { const q = g.attributes.position, n = g.attributes.normal, u = new Float32Array(q.count * 2); for (let i = 0; i < q.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i)); u[i * 2] = nx > ny && nx > nz ? q.getZ(i) : q.getX(i); u[i * 2 + 1] = ny > nx && ny > nz ? q.getZ(i) : q.getY(i) } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)) }
      b.push(new THREE.Matrix4().makeScale(s, s, s)); b.geom(g, { ...(recolor[p.surface] || LOOK[p.surface] || {}), uv: s }); b.pop()
    }
  }
  /** Tube along points with a pattern that runs on without seams. turns: how often the stripe goes round per 0.37 m. */
  const sweep = (b, pts, r, seg, o, n = 0) => {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = n || Math.max(2, Math.round(cv.getLength() / 0.12)), q = cv.getSpacedPoints(N), up = new THREE.Vector3(0.21, 0.13, 0.97).normalize(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), st = b.tint(b.style({ ...o, metal: o.rust === WRAP.candy ? 1 / (2.7 * 2 * Math.PI * r) : o.metal })), id = []; let s = 0
    for (let i = 0; i <= N; i++) { t.copy(q[Math.min(N, i + 1)]).sub(q[Math.max(0, i - 1)]).normalize(); u.copy(up).addScaledVector(t, -up.dot(t)).normalize(); up.copy(u); v.crossVectors(t, u); if (i) s += q[i].distanceTo(q[i - 1]); const row = []; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), nx = u.x * c + v.x * d, ny = u.y * c + v.y * d, nz = u.z * c + v.z * d; row.push(b.vert(q[i].x + nx * r, q[i].y + ny * r, q[i].z + nz * r, nx, ny, nz, j / seg * 2 * Math.PI * r, s, st)) } id.push(row) }
    for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) { b.tri(id[i][j], id[i][j + 1], id[i + 1][j + 1]); b.tri(id[i][j], id[i + 1][j + 1], id[i + 1][j]) }
  }
  const slack = (a, c, sag, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t] })
  const len3 = (a, c) => Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])

  // --- lights ------------------------------------------------------------------------------------
  let phase = 0
  const bulb = (x, y, z, hue = 'warm', size = 0.034, k = 1) => { const h = HUES[hue], c = h[phase % h.length], p = K.world(x, y, z); bulbs.push([p.x, p.y, p.z, size, c[0] * k, c[1] * k, c[2] * k, hue === 'multi' ? 1 + (phase % h.length) / h.length : rng()]); phase++ }
  /** String of bulbs from a to c. Its light is baked: one lamp for every few metres. */
  X.string = (a, c, { sag = 0.22, gap = 0.36, hue = 'warm', size = 0.034, power = 3.2, every = 3.4, wire = true, k = 1 } = {}) => {
    const l = len3(a, c), n = Math.max(2, Math.round(l / gap)), pts = slack(a, c, sag, n)
    if (wire) D.path(slack(a, c, sag, Math.max(2, Math.min(10, Math.round(l / 0.9)))), 0.008, 3, { layer: L.rubber, color: 0x16241c })
    for (let i = 0; i <= n; i++) bulb(pts[i][0], pts[i][1] - 0.035, pts[i][2], hue, size, k)
    if (power) { const m = Math.max(1, Math.round(l / every)); for (let i = 0; i < m; i++) { const q = pts[Math.round((i + 0.5) / m * n)]; K.lamp(q[0], q[1] - 0.12, q[2], LAMP[hue], power, { down: 0.35, halo: 0 }) } }
  }
  X.strings = (list, o) => { for (let i = 0; i < list.length - 1; i++) X.string(list[i], list[i + 1], o) }

  // --- fir ------------------------------------------------------------------------------------------
  /** Real twigs round a rope (garlands.js draws them); without the models the flat strips below. */
  K.garlands = []; K.garlandBalls = []; const twigs = !!MODELS.fir?.parts, GLOSS = [0xa80f1c, 0xc8902c, 0xb9c2cc, 0x12603a]
  const rope = (pts, r, snow, closed) => K.garlands.push({ pts: pts.map((p) => K.world(...p).clone()), r, snow, closed }), hangBall = (x, y, z, r, c, roof = false) => { const p = K.world(x, y, z); K.garlandBalls.push([p.x, p.y, p.z, r, c, rng.pick([0, 0, 0, 1, 2, 3]), roof]) }
  /** Bow of ribbon against something upright; it looks towards local +z of yaw. s: how wide, in metres. */
  const wallBow = (x, y, z, yaw, s, band = BAND.red) => { K.at(x, y, z, yaw, () => { const m = new THREE.Matrix4().compose(K.world(0, 0, 0), new THREE.Quaternion().setFromAxisAngle(turnY, K.yaw()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 * 0.94)), new THREE.Vector3(1, 1, 1).multiplyScalar(s / 0.36)); list.push({ kind: 'bow', at: m, look: [0, 0, band, rng()] }) }) }
  /** Bushy garland along points, as two crossed strips of needles. */
  const garland = (pts, r = 0.17, { snow = 1, color = 0xffffff } = {}) => {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), l = cv.getLength(), n = Math.max(2, Math.round(l / 0.42)), q = cv.getSpacedPoints(n), t = new THREE.Vector3(), a = new THREE.Vector3(), b2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0.02).normalize(), st = D.tint(D.style({ layer: L.fir, color, rust: snow })), off = rng()
    for (const k of [0.78, -0.78]) { let s = 0; const id = []; for (let i = 0; i <= n; i++) { t.copy(q[Math.min(n, i + 1)]).sub(q[Math.max(0, i - 1)]).normalize(); a.crossVectors(t, up); if (a.lengthSq() < 0.02) a.set(1, 0, 0); a.normalize(); b2.crossVectors(a, t); if (i) s += q[i].distanceTo(q[i - 1]); const dx = a.x * Math.cos(k) + b2.x * Math.sin(k), dy = a.y * Math.cos(k) + b2.y * Math.sin(k), dz = a.z * Math.cos(k) + b2.z * Math.sin(k), row = []; for (const e of [-1, 1]) row.push(D.vert(q[i].x + dx * r * e, q[i].y + dy * r * e, q[i].z + dz * r * e, dx * e * 0.5, 0.7, dz * e * 0.5 + 0.2, s / (r * 4) + off + k, FIR.garland[e < 0 ? 1 : 3], st)); id.push(row) } for (let i = 0; i < n; i++) for (const w of [0, 1]) { const [A, B, C, E] = [id[i][0], id[i][1], id[i + 1][1], id[i + 1][0]]; w ? D.quadI(A, E, C, B) : D.quadI(A, B, C, E) } }
    return q
  }
  /** Garland that hangs in bows between points, with bulbs, baubles and ribbon where it is tied up. */
  X.garland = (list, { sag = 0.16, r = 0.16, bows = true, light = 2.2, hue = 'warm', balls = true, snow = 1, face = 1 } = {}) => {
    if (twigs) rope(list.slice(1).reduce((o, q, i) => [...o, ...slack(list[i], q, sag, 6).slice(1)], [list[0]]), r, snow)
    for (let i = 0; i < list.length - 1; i++) {
      const pts = slack(list[i], list[i + 1], sag, 6), l = len3(list[i], list[i + 1]), n = Math.round(l / 0.34); if (!twigs) garland(pts, r, { snow })
      for (let k = 0; k <= n; k++) { const t = k / n, u = Math.min(5, Math.floor(t * 6)), f = t * 6 - u, p = [0, 1, 2].map((j) => pts[u][j] + (pts[u + 1][j] - pts[u][j]) * f), a = rng() * 6.28; bulb(p[0] + Math.cos(a) * r * 0.55, p[1] + Math.sin(a) * r * 0.5, p[2] + Math.cos(a * 2) * r * 0.55, hue, 0.026) ; if (balls && k % 3 === 1) { if (twigs) hangBall(p[0] + Math.cos(a) * r * 0.5, p[1] - r * 0.62, p[2] + Math.sin(a) * r * 0.5, rng.range(0.034, 0.052), rng.pick(GLOSS), snow === 0); else ball(D, p[0], p[1] - r * 0.55, p[2], 0.05, rng.pick([RED, GOLD, 0xcfd6de])) } }
      if (light) { const m = Math.max(1, Math.round(l / 3.6)); for (let k = 0; k < m; k++) { const q = pts[Math.round((k + 0.5) / m * 6)]; K.lamp(q[0], q[1] - 0.15, q[2], LAMP[hue], light, { down: 0.3, halo: 0 }) } }
    }
    if (bows && baked.gifts) { // tied on where the garland hangs, on the side people see
      const A = list[list.length > 3 ? 1 : 0], B = list[list.length > 3 ? list.length - 2 : list.length - 1], M = list[list.length >> 1]; let nx = B[2] - A[2], nz = A[0] - B[0]; const q = Math.hypot(nx, nz) || 1; if ((nx * M[0] + nz * M[2]) * face < 0) { nx = -nx; nz = -nz }
      for (const p of list) wallBow(p[0] + nx / q * r * 0.75, p[1] - 0.02, p[2] + nz / q * r * 0.75, Math.atan2(nx, nz), rng.range(0.30, 0.38))
    } else if (bows) for (const p of list) D.at(p[0], p[1] - 0.04, p[2], 0, (b) => { b.push(new THREE.Matrix4().makeRotationX(Math.PI / 2 * 0.86)); model(b, 'bowlite', 0.36); b.pop() })
  }
  const ballGeo = new THREE.SphereGeometry(1, 8, 5), beadGeo = new THREE.SphereGeometry(1, 6, 4), ball = (b, x, y, z, r, color) => { b.push(new THREE.Matrix4().makeScale(r, r, r).setPosition(x, y, z)); b.geom(r > 0.08 ? ballGeo : beadGeo, wrap(WRAP.ball, color)); b.pop() }
  X.ball = ball
  /** Wreath on a wall, facing local +z of the yaw. */
  X.wreath = (x, y, z, yaw, R = 0.42, light = 0) => { K.at(x, y, z, yaw, () => { const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([Math.cos(a) * R, Math.sin(a) * R, 0.06]) } if (twigs) rope(pts.slice(0, 12), Math.max(0.15, R * 0.30), 0.9, true); else garland(pts, R * 0.36); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3; twigs ? hangBall(Math.cos(a) * R, Math.sin(a) * R, 0.09 + R * 0.16, R * rng.range(0.07, 0.095), i % 3 ? 0xa80f1c : 0xc8902c) : ball(D, Math.cos(a) * R, Math.sin(a) * R, 0.10 + R * 0.14, R * 0.085, i % 3 ? 0xb0121c : GOLD); bulb(Math.cos(a + 0.35) * R * 1.06, Math.sin(a + 0.35) * R * 1.06, 0.09 + R * 0.16, 'warm', 0.026) } if (baked.gifts) wallBow(0, -R * 0.95, 0.06 + R * 0.24, 0, R * 1.15); else { D.push(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -R * 0.98, R * 0.24)); model(D, R > 0.6 ? 'bow' : 'bowlite', R * 1.15); D.pop() } if (light) K.lamp(0, 0, 0.5, LAMP.warm, light, { down: 0, halo: 0 }) }) }

  /** Fir tree standing at the current place: h metres high, r wide at the foot; the lowest branches start at y0. */
  const fir = (h, r, y0, { tiers, snow = 1, core = true, dense = 1 } = {}) => {
    const n = tiers || Math.round((h - y0) / 0.46), st = D.tint(D.style({ layer: L.fir, color: 0xf4fff6, rust: snow })), U = FIR.branch
    D.lathe(0, 0, 0, [[r * 0.075 + 0.05, 0], [r * 0.055 + 0.03, y0 + 0.4], [0.01, h * 0.92]], 8, { layer: L.wood, color: 0x4a3626 })
    if (core) D.lathe(0, 0, 0, [[0, y0 + r * 0.62], [r * 0.42, y0 + r * 0.42], [r * 0.03, h * 0.95]], 12, { layer: L.cloth, color: 0x10281a })
    S.lathe(0, 0, 0, [[0, y0 + 0.1], [r * 0.86, y0 + 0.12], [0.03, h]], 9, { layer: L.cloth, color: 0x1c4028 }); S.cyl(0, 0, 0, r * 0.06 + 0.04, y0 + 0.4, 5, { bevel: 0 })
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), R = r * Math.pow(1 - t, 0.86) * rng.range(0.94, 1.05) + 0.10 * r / 4 + 0.06, y = y0 + (h - y0) * (0.985 * t) + R * 0.20, m = Math.max(5, Math.round((6 + 15 * Math.pow(1 - t, 0.8) * Math.min(1, r / 2.6 + 0.25)) * dense))
      for (let k = 0; k < m; k++) {
        const a = (k + (i % 2) * 0.5) / m * Math.PI * 2 + rng.range(-0.08, 0.08), l = R * rng.range(0.90, 1.10), w = Math.max(l * (0.40 + 0.10 / dense), 0.12) * rng.range(0.9, 1.15), c = Math.cos(a), s = Math.sin(a), rise = rng.range(-0.02, 0.10) + t * 0.5, drop = 0.40 - t * 0.22, id = [], yy = y + rng.range(-0.1, 0.1) * R * 0.3, segs = r > 2 ? 3 : 2
        for (let q = 0; q <= segs; q++) { const f = q / segs, d = l * (0.12 + 0.88 * f), py = yy + l * (rise * f - drop * f * f), row = []; for (const e of [-1, 0, 1]) row.push(D.vert(c * d - s * w * e, py - Math.abs(e) * w * 0.34 * (0.4 + f * 0.6), s * d + c * w * e, c * (0.45 + f * 0.35) - s * e * 0.4, 0.75 - f * 0.1, s * (0.45 + f * 0.35) + c * e * 0.4, U[0] + (U[2] - U[0]) * f, U[1] + (U[3] - U[1]) * (e * 0.5 + 0.5), st)); id.push(row) }
        for (let q = 0; q < segs; q++) for (const e of [0, 1]) { const [A, B, C, E] = [id[q][e], id[q][e + 1], id[q + 1][e + 1], id[q + 1][e]]; D.quadI(A, B, C, E); D.quadI(A, E, C, B) }
      }
    }
    return (t) => r * Math.pow(1 - t, 0.86) + 0.10 // how wide it is at t (0 foot, 1 top)
  }
  /** Real fir from the Blender branches (firs.js), dressed: bulbs lie on the branches, glass balls hang from them. trees.js draws it. */
  K.firs = []; const kit = MODELS.fir?.parts, GLASS = [0xa80f1c, 0xa80f1c, 0xc8902c, 0xc8902c, 0xb9c2cc, 0x17458f, 0x12603a]
  const realFir = (o, { snow = 1, dust = 1, big = false, bulbs: nb = 60, balls: ng = 20, hue = 'warm', size = 0.026, ball: br = [0.028, 0.045] } = {}) => {
    const p = plan(o.seed ?? rng.int(1, 9999), o), live = p.list.filter((b) => b.kind === 'g' && b.load !== 0), lit = [], glass = []
    for (let i = 0; i < nb; i++) { const b = live[Math.floor((i + rng()) / nb * live.length) % live.length], q = onBranch(p, b, rng.range(0.42, 0.98)), n0 = bulbs.length; bulb(q[0], q[1] + 0.035, q[2], typeof hue === 'function' ? hue(i) : hue, size); const w = bulbs[n0]; lit.push([q[0], q[1] + 0.035, q[2], w[3], w[4], w[5], w[6]]) }
    for (let i = 0, miss = 0; i < ng; i++) { const b = live[Math.floor((i + rng()) / ng * live.length) % live.length], q = onBranch(p, b, rng.range(0.62, 0.97)), r = rng.range(...br) * (1.1 - 0.4 * q[1] / p.h); if (miss < 200 && glass.some((g) => Math.hypot(g[0] - q[0], g[1] - q[1] + r, g[2] - q[2]) < (g[3] + r) * 1.6)) { miss++; i--; continue } glass.push([q[0], q[1] - r * 1.35 - 0.015, q[2], r, rng.pick(GLASS), rng.pick([0, 0, 0, 1, 2, 3])]) }
    // tinsel winds down the tree: it rests on the branches and hangs between them
    const turns = big ? 9 : 5, line = [], y0 = o.foot + (o.h - o.foot) * 0.05, N = turns * 40, phase = rng() * 6; for (let i = 0; i <= N; i++) { const f = i / N, a = phase + f * turns * Math.PI * 2, y = y0 + (o.h - y0) * 0.94 * (1 - Math.pow(1 - f, 0.75)), R = p.crown(y, a) * (0.80 + 0.05 * Math.sin(a * 5.3)), c = p.bow(y); line.push([c.x + Math.cos(a) * R, y - R * 0.14 - (big ? 0.10 : 0.03) * (0.5 + 0.5 * Math.sin(a * 5.3 + 1)), c.z + Math.sin(a) * R]) }
    K.firs.push({ pos: K.world(0, 0, 0).toArray(), yaw: K.yaw(), plan: p, snow, dust, big, bulbs: lit, balls: glass, tinsel: { pts: line, color: big ? 0xe0b75e : rng.pick([0xe0b75e, 0xc4ccd6]), size: big ? 0.075 : 0.038 } }); return p
  }
  const star = (b, y, R, glow = 2.6) => b.at(0, y, 0, 0.3, (q) => { for (const z of [-1, 1]) for (let i = 0; i < 10; i++) { const p = (k) => { const a = k * Math.PI / 5, r = k % 2 ? R * 0.42 : R; return [Math.sin(a) * r, Math.cos(a) * r, 0] }, A = p(i), B = p(i + 1), st = q.tint(q.style({ layer: L.glow, color: i % 2 ? 0xffc45a : 0xffdf9a, glow })); q.outTri(q.vert(...A, 0, 0, z, 0, 0, st), q.vert(...B, 0, 0, z, 0, 0, st), q.vert(0, 0, z * R * 0.28, 0, 0, z, 0, 0, st), 0, 0, z) } })
  /** The big tree. Stands on whatever is at height y; its light falls on the ground around it. */
  X.grandTree = (x, y, z, h, r, y0) => K.at(x, y, z, 0, () => {
    const real = kit && realFir({ seed: 24, h, r, foot: y0, heavy: 0.55, gaps: 0.05, shape: 0.92, ring: 0.60, uneven: 0.13, bent: 0.006, dead: 0, load: 0.85 }, { big: true, bulbs: 560, balls: 150, size: 0.042, ball: [0.07, 0.15], hue: (i) => (i % 4 === 3 ? 'multi' : 'warm'), dust: 0.8 })
    const wide = real ? (t) => real.crown(y0 + (h - y0) * t) : fir(h, r, y0), at = (t, a, out = 1.0) => { const R = wide(t) * out; return [Math.cos(a) * R, y0 + (h - y0) * t * 0.985 - R * 0.10, Math.sin(a) * R] }
    if (!real) { const turns = 10, n = 520; for (let i = 0; i < n; i++) { const f = i / n, t = 1 - Math.pow(1 - f, 0.62), a = f * turns * Math.PI * 2 * (1 + 0.0) ; const p = at(t * 0.97, a, rng.range(0.90, 1.02)); bulb(p[0], p[1] + rng.range(-0.1, 0.1), p[2], i % 4 === 3 ? 'multi' : 'warm', 0.042) }
    for (let i = 0; i < 128; i++) { const f = (i + 0.5) / 128, t = 1 - Math.pow(1 - f, 0.60), p = at(t * 0.93, i * 2.39996, rng.range(0.84, 0.97)); ball(D, p[0], p[1] - 0.12, p[2], rng.range(0.10, 0.17) * (1 - t * 0.35), rng.pick([0xb0121c, 0xb0121c, GOLD, GOLD, 0xd4dbe4, 0x1f4f9a])) } }
    star(D, h + 0.62, 0.85); K.glows.push({ pos: K.world(0, h + 0.6, 0).toArray(), color: [1.5, 0.95, 0.42], size: 3.4 })
    for (const [t, m, p] of [[0.02, 6, 9], [0.22, 4, 8], [0.45, 3, 8]]) for (let i = 0; i < m; i++) { const q = at(t, i / m * 6.283 + t * 3, 1.0); K.lamp(q[0] * 1.12, q[1] - 0.15, q[2] * 1.12, LAMP.warm, p, { down: 0.2, halo: 0 }) }
    for (let i = 0; i < 9; i++) { const p = at(0.05 + i * 0.09, i * 2.39996 + 1, 0.7); K.glows.push({ pos: K.world(...p).toArray(), color: [0.34, 0.2, 0.08], size: 2.2 }) }
  })
  /** Tree of up to four metres on a red pot, with collider. air: stands out of reach (on a container), no collider. */
  const TURN = {'-1.4,4.6': 5.4719222, '-44,-32': 5.2462195, '44,-32': 4.1529356, '-44,17.8': 1.0220101, '44,17.8': 3.7819553} // trees that stop a body keep the turn they got in wave 1, whatever is drawn before them
  X.tree = (x, z, h = 2.8, { y = 0, air = false, hue = 'warm', light = 7, snow = 1 } = {}) => K.at(x, y, z, TURN[x + ',' + z] ?? rng() * 6, () => {
    const r = h * 0.36; if (!air) K.col(0, h * 0.42, 0, r * 1.15, h * 0.84, r * 1.15, 'wood', { hit: firHit(r * 1.15, h * 0.84) })
    D.lathe(0, 0, 0, [[0, 0], [0.24, 0], [0.30, 0.34], [0.33, 0.35], [0.33, 0.40], [0, 0.40]], 14, { layer: L.paint, color: RED, rust: 0 }); if (kit) realFir({ h, r: r * 1.05, foot: 0.42, heavy: 0.4, gaps: 0.05, shape: 0.88, ring: 0.42, uneven: 0.15, bent: 0.02, dead: 1, load: 0.9 }, { snow, dust: snow, bulbs: Math.round(h * 24), balls: Math.round(h * 7), hue })
    else { const wide = fir(h, r, 0.42, { snow, tiers: Math.round(h * 3.1), dense: 0.78 }), m = Math.round(h * 24)
    for (let i = 0; i < m; i++) { const f = i / m, t = 1 - Math.pow(1 - f, 0.62), R = wide(t) * 0.94, a = f * 5.5 * 6.283; bulb(Math.cos(a) * R, 0.45 + (h - 0.45) * t * 0.97 - R * 0.10, Math.sin(a) * R, hue, 0.026) } for (let i = 0; i < h * 7; i++) { const f = i / (h * 7), t = 1 - Math.pow(1 - f, 0.6), R = wide(t * 0.92) * 0.9, a = i * 2.4; ball(D, Math.cos(a) * R, 0.38 + (h - 0.45) * t * 0.90 - R * 0.1, Math.sin(a) * R, 0.055, rng.pick([0xb0121c, GOLD, 0xd4dbe4])) } }
    star(D, h + 0.14, 0.2, 2.2); if (light) { K.lamp(r * 1.2, h * 0.4, 0, LAMP.warm, light * 0.5, { down: 0, halo: 0 }); K.lamp(-r * 1.2, h * 0.4, 0, LAMP.warm, light * 0.5, { down: 0, halo: 0 }) } K.glows.push({ pos: K.world(0, h * 0.5, 0).toArray(), color: [0.3, 0.18, 0.07], size: h * 0.6 })
  })

  // --- presents ---------------------------------------------------------------------------------------
  let paper = 0, big = 0
  /** One present; x,y,z is the middle of its foot. */
  const gift = (b, x, y, z, w, h, d, yaw = 0, { tie = true, id, color } = {}) => (baked.gifts ? realGift(x, y, z, w, h, d, yaw, tie, color ?? PAPER[paper++ % PAPER.length]) : b.at(x, y, z, yaw, () => {
    const c = color ?? PAPER[paper++ % PAPER.length], pat = id ?? rng.pick([0, 1, 2, 3, 4, 5]), rib = c === PAPER[0] || c === PAPER[5] ? GOLD : c === PAPER[4] ? 0x1b5a3a : RED, rw = Math.min(0.09, Math.min(w, d) * 0.16), R = { ...wrap(WRAP.ribbon, rib), ...flat }, e = 0.008
    b.box(0, h / 2, 0, w, h, d, { ...wrap(pat, c), bevel: 0.012 }); b.box(0, h / 2, 0, rw, h + e, d + e, R); b.box(0, h / 2, 0, w + e, h + e, rw, R)
    if (tie) b.at(0, h + e, 0, 0.6, () => model(b, 'bowlite', Math.min(0.62, Math.min(w, d) * 0.62), { ribbon: wrap(WRAP.ribbon, rib) }))
  }))
  const realGift = (x, y, z, w, h, d, yaw, tie, color) => {
    const small = Math.max(w, h, d) < 0.3 ? ' small' : ''
    let sheet = SHEETS.get(color) ?? SHEET.green; if (sheet === SHEET.gold && rng() < 0.45) sheet = SHEET.kraft; const band = bandFor(sheet), [, kind, r, turn] = fit(w, h, d), print = sheet === SHEET.kraft ? rng.pick([1, 2, 6, 5]) : rng.int(0, 7), seed = rng()
    thing(kind + small, x, y, z, yaw + turn * Math.PI / 2, [print, sheet, band, seed], ...r); if (tie) thing('bow' + small, x, y + h + 0.004, z, yaw + rng.range(-0.5, 0.9), [0, sheet, band, seed], Math.min(1.5, Math.min(w, d) * 1.75))
  }
  X.gift = gift
  /** Waist-high heap of presents: same size and cover as a pallet of goods. */
  X.giftPile = (x, z, yaw = 0, h = 1.05, y = 0, teddy = rng() < 0.4) => K.at(x, y, z, yaw, () => {
    P.block(0, h / 2, 0, 1.2, h, 1.0, 'wood', { hit: HIT.gift }); const h1 = h * rng.range(0.50, 0.58), h2 = h - h1, s = rng() < 0.5 ? 1 : -1
    gift(D, s * -0.27, 0, -0.0, 0.62, h1, 0.96, 0, { tie: false }); gift(D, s * 0.33, 0, -0.22, 0.52, h1 * 0.94, 0.52, 0.02, { tie: false }); gift(D, s * 0.32, 0, 0.27, 0.50, h1 * 1.0, 0.42, -0.03, { tie: false })
    gift(D, s * -0.20, h1, 0.02, 0.70, h2 * 0.92, 0.70, 0.06); if (teddy) { gift(D, s * 0.36, h1, 0.12, 0.38, h2 * 0.45, 0.42, 0.2, { tie: false }); K.at(s * 0.37, h1 + h2 * 0.45, 0.14, s * 0.5, () => (baked.bear ? thing('teddy', 0, 0, 0, Math.PI, null, 0.92) : model(D, 'teddy', 0.82))) } else gift(D, s * 0.36, h1, 0.05, 0.40, h2 * 0.72, 0.50, -0.12)
  })
  X.bigGift = (x, z, s = 1.1, yaw = 0, y = 0, color) => K.at(x, y, z, yaw, () => { P.block(0, s / 2, 0, s, s, s, 'wood', { hit: HIT.gift }); gift(D, 0, 0, 0, s, s, s, 0, { color: color ?? PAPER[1 + big++ % 4] }) }) // big enough to hide behind, so never in the red of the enemy
  /** Bow on top of something: s metres wide. */
  X.tarp = baked.gifts && ((x, y, z, yaw, id, tint) => { const sheet = SHEETS.get(tint) ?? SHEET.navy, seed = rng(), low = K.world(x, y, z).y < 1.5, band = low ? { [SHEET.green]: BAND.gold, [SHEET.navy]: BAND.cream, [SHEET.cream]: BAND.green, [SHEET.gold]: BAND.green }[sheet] ?? BAND.cream : bandFor(sheet); K.at(x, y, z, yaw, () => { thing('tarp', 0, 0, 0, rng() < 0.5 ? 0 : Math.PI, [[0, 0, 7, 3, 4, 5][id], sheet, band, seed]); thing('bigbow', 0, 2.69, 0, 0.5, [0, sheet, band, seed]) }) })
  X.bow = (x, y, z, s, yaw = 0, color = RED) => baked.gifts ? thing('bigbow', x, y, z, yaw, [0, 0, color === RED ? BAND.red : BAND.gold, rng()], s / 1.9) : D.at(x, y, z, yaw, (b) => model(b, 'bow', s, { ribbon: wrap(WRAP.ribbon, color) }))

  // --- figures ------------------------------------------------------------------------------------------
  X.snowman = (x, z, yaw = 0, y = 0, s = 1) => K.at(x, y, z, yaw, () => { K.col(0, 0.62 * s, 0, 0.92 * s, 1.24 * s, 0.86 * s, 'dirt', { hit: standing(1.24 * s, [...round(0.46 * s, 0, 0.72 * s, HIT.snow), ...round(0.36 * s, 0.72 * s, 1.24 * s, HIT.snow)]) }); K.col(0, 1.55 * s, 0, 0.5 * s, 0.72 * s, 0.5 * s, 'dirt', { minimap: false, hit: standing(0.72 * s, round(0.24 * s, 0, 0.72 * s, HIT.snow)) }); if (baked.figures) return thing('snowman', 0, 0, 0, Math.PI, null, s * rng.range(0.94, 1.05)); D.at(0, 0, 0, Math.PI, (b) => model(b, 'snowman', s)); S.lathe(0, 0, 0, [[0.4 * s, 0], [0.5 * s, 0.4 * s], [0.34 * s, 1.05 * s], [0.25 * s, 1.5 * s], [0.18 * s, 2.0 * s], [0, 2.0 * s]], 8, { ...SNOW }) })
  X.nutcracker = (x, z, yaw = 0, y = 0) => K.at(x, y, z, yaw, () => { K.col(0, 1.18, 0, 0.62, 2.36, 0.6, 'wood', { hit: standing(2.36, round(0.28, 0, 2.36, full(2, 80))) }); if (baked.figures) return thing('nutcracker', 0, 0, 0, Math.PI); D.at(0, 0, 0, Math.PI, (b) => model(b, 'nutcracker')); S.cyl(0, 0, 0, 0.26, 2.3, 7, { bevel: 0, color: RED }) })
  /** Reindeer covered in little lamps. They stand where nobody can walk. */
  X.deer = (x, y, z, yaw = 0, graze = false, s = 1.0) => K.at(x, y, z, yaw, () => { K.deer.push({ graze, at: new THREE.Matrix4().compose(K.world(0, 0, 0), new THREE.Quaternion().setFromAxisAngle(turnY, K.yaw() + Math.PI), new THREE.Vector3(s, s, s)) }); S.lathe(0, 0.72 * s, 0, [[0, 0], [0.19 * s, 0.10 * s], [0.20 * s, 0.34 * s], [0, 0.46 * s]], 6, { ...SNOW }); K.lamp(0, 1.1 * s, 0.8, LAMP.warm, 5, { down: 0, halo: 0 }) })
  X.candyCane = (x, z, yaw = 0, h = 2.6, r = 0.085, y = 0, { col = true } = {}) => K.at(x, y, z, yaw, () => { const R = h * 0.15, pts = [[0, 0, 0], [0, h * 0.42, 0], [0, h - R, 0]]; for (let i = 1; i <= 7; i++) { const a = i / 7 * Math.PI * 1.08; pts.push([R - Math.cos(a) * R, h - R + Math.sin(a) * R, 0]) } sweep(D, pts, r, 12, wrap(WRAP.candy, 0xffffff)); if (r > 0.05) { X.mound(0, -0.02, 0, r * 2.7, 0.13); if (baked.gifts) wallBow(0, h * 0.60, r * 1.1, 0, 0.40, BAND.green) } S.box(0, h / 2, 0, r * 1.8, h, r * 1.8, flat); if (col) K.col(0, h / 2, 0, r * 2.2, h, r * 2.2, 'wood', { minimap: false, hit: HIT.timber }) })

  // --- ice and lying snow ---------------------------------------------------------------------------------
  // Ice grows in bunches: a few long ones, many short ones between them, each with swellings and a wide root.
  X.icicles = (a, c, { per = 3.4, len = 0.34, r = 0.018 } = {}) => {
    const l = len3(a, c), n = Math.round(l * per * 1.25), s0 = rng() * 20, st = wrap(WRAP.ice, 0xffffff)
    for (let i = 0; i < n; i++) {
      const t = (i + rng()) / n, bunch = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * l * 2.3 + s0) * Math.sin(t * l * 0.9 + s0 * 2), 1.4), q = len * Math.pow(rng(), 1.5) * bunch * 1.25 + 0.035, k = r * (0.55 + q * 0.9) * rng.range(0.8, 1.2), w = [rng.range(0.8, 1.25), rng.range(0.8, 1.25)], big = q > 0.16
      D.lathe(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - q + 0.012, a[2] + (c[2] - a[2]) * t, big ? [[0, 0], [k * 0.30 * w[0], q * 0.10], [k * 0.42 * w[1], q * 0.38], [k * 0.72 * w[0], q * 0.66], [k * 0.95, q * 0.88], [k * 1.9, q + 0.012]] : [[0, 0], [k * 0.45, q * 0.4], [k * 1.6, q + 0.012]], big ? 6 : 5, st)
    }
  }
  /** Snow lying on a flat top, w by d: a lumpy pillow with a round shoulder that bulges over the edge. */
  X.cap = (x, y, z, w, d, yaw = 0, h = 0.10) => D.at(x, y, z, yaw, (b) => {
    const st = b.tint(b.style(SNOW)), s0 = rng() * 50, small = Math.min(w, d) < 1.6, step = small ? 0.24 : 0.5
    const wob = (u, k) => Math.sin(u * 2.1 * k + s0) * 0.5 + Math.sin(u * 4.7 * k + s0 * 1.7) * 0.32 + Math.sin(u * 9.3 * k + s0 * 2.9) * 0.18
    const line = (len) => { const n = Math.max(1, Math.round((len - 0.24) / step)), o = [[-len / 2, 0], [-len / 2, 1], [-len / 2 + 0.03, 2]]; for (let i = 0; i <= n; i++) o.push([-len / 2 + 0.12 + (len - 0.24) * i / n, 3]); o.push([len / 2 - 0.03, 2], [len / 2, 1], [len / 2, 0]); return o }
    const U = line(w), V = line(d), pts = V.map(([v, rv], j) => U.map(([u, ru], i) => {
      const lvl = Math.min(ru, rv), along = ru < rv ? v : u, side = (ru < rv ? (u < 0 ? 0 : 7) : (v < 0 ? 13 : 19)), wv = wob(along + side, 1), e = 0.030 + 0.022 * wv, both = ru < 3 && rv < 3 ? 0.055 * (3 - Math.max(ru, rv)) / 3 + 0.02 : 0
      const lump = 0.86 + 0.20 * wob(u * 0.8 + v * 0.31, 1) * wob(v * 0.9 - u * 0.27 + 3, 1) + 0.13 * wob(u * 1.3 - v * 0.8 + 9, 1), out = lvl === 0 ? e * 0.35 : lvl === 1 ? e : lvl === 2 ? e * 0.3 : 0
      return [u + Math.sign(u) * ((ru < 3 && ru <= rv ? out : 0) - (ru < 3 ? both : 0)), lvl === 0 ? -0.018 - 0.045 * Math.max(0, wv + 0.25) : lvl === 1 ? h * (0.24 + 0.10 * wv) : lvl === 2 ? h * 0.80 * lump : h * lump, v + Math.sign(v) * ((rv < 3 && rv <= ru ? out : 0) - (rv < 3 ? both : 0))]
    }))
    const nu = U.length - 1, nv = V.length - 1, P0 = (i, j) => pts[Math.min(nv, Math.max(0, j))][Math.min(nu, Math.max(0, i))], id = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = P0(i - 1, j), c = P0(i + 1, j), e = P0(i, j - 1), f = P0(i, j + 1), p = pts[j][i], A = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], B = [f[0] - e[0], f[1] - e[1], f[2] - e[2]]; let n = [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]]; const l = Math.hypot(...n); if (l < 1e-5) n = [Math.sign(p[0]), 0.4, Math.sign(p[2])]; id.push(b.vert(...p, ...n, p[0], p[2], st)) }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, sx = U[i][1] < 2 && U[i + 1][1] < 3 ? Math.sign(U[i][0]) : 0, sz = V[j][1] < 2 && V[j + 1][1] < 3 ? Math.sign(V[j][0]) : 0; b.outQuad(id[k], id[k + 1], id[k + nu + 2], id[k + nu + 1], sx, 0.6, sz) }
  })
  /** The same on something round (a barrel, a post): a leaning, lumpy bun. */
  X.SNOW = SNOW; X.mound = (x, y, z, r, h) => D.at(x, y, z, rng() * 6, (b) => {
    const st = b.tint(b.style(SNOW)), n = r > 0.2 ? 22 : 12, s0 = rng() * 30, lean = rng.range(0.05, 0.16) * r
    if (r > 0.2) { // blown: deep on one side, almost bare on the other, never the shape of the lid under it
      const Q = [0, 0.26, 0.5, 0.7, 0.85, 0.95, 1], m = 26, first = b.count, N = (u, v) => Math.sin(u * 1.7 + s0) * Math.sin(v * 2.1 + s0 * 1.3) * 0.5 + Math.sin(u * 4.3 + v * 3.1 + s0 * 2) * 0.28 + Math.sin(v * 7.9 - u * 5.3 + s0) * 0.16
      const pos = (q, a) => { const c = Math.cos(a), s = Math.sin(a), e = 0.90 + 0.10 * c + 0.07 * Math.sin(a * 3 + s0) + 0.05 * Math.sin(a * 7 + s0 * 3) + 0.03 * Math.sin(a * 13 + s0), u = c * q * e, v = s * q * e, deep = 0.50 + 0.42 * u + 0.26 * N(u * 2.2, v * 2.2), f = Math.pow(Math.max(0, 1 - Math.pow(q, 3.4)), 0.62); return [u * r, h * 1.25 * Math.max(0.12, deep) * f - (q > 0.99 ? 0.012 + 0.05 * h * Math.max(0, N(a, 2)) + (e > 1 ? 0.012 : 0) : 0), v * r] }
      for (const q of Q) for (let i = 0; i <= m; i++) { const a = i / m * Math.PI * 2, p = pos(q, a), dx = pos(Math.min(1, q + 0.02), a), d0 = pos(Math.max(0, q - 0.02), a), ea = pos(Math.max(q, 0.03), a + 0.08), e0 = pos(Math.max(q, 0.03), a - 0.08), A = [dx[0] - d0[0], dx[1] - d0[1], dx[2] - d0[2]], B = [ea[0] - e0[0], ea[1] - e0[1], ea[2] - e0[2]]; let nn = q < 0.01 ? [0, 1, 0] : [B[1] * A[2] - B[2] * A[1], B[2] * A[0] - B[0] * A[2], B[0] * A[1] - B[1] * A[0]]; b.vert(...p, ...nn, p[0], p[2], st) }
      for (let k = 0; k < Q.length - 1; k++) for (let i = 0; i < m; i++) { const o = first + k * (m + 1) + i, a = (i + 0.5) / m * Math.PI * 2; if (k) b.outQuad(o, o + 1, o + m + 2, o + m + 1, Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3); else b.outTri(o, o + m + 2, o + m + 1, 0, 1, 0) }
      return
    }
    const ring = [[1.02, -0.10], [1.10, 0.26], [0.99, 0.66], [0.74, 0.94], [0.38, 1.05]], id = []
    const at = (k, a) => { const [q, u] = ring[k], w = Math.sin(a * 2 + s0) * 0.5 + Math.sin(a * 5 + s0 * 2) * 0.3 + Math.sin(a * 9 + s0 * 3) * 0.2, R = r * q * (1 + 0.06 * w), t = u < 0 ? u * h * (1 + 1.6 * Math.max(0, w)) : u * h * (1 + 0.16 * w * (k > 1 ? 1 : 0.4) + 0.10 * Math.sin(a + s0)); return [Math.cos(a) * R + (k > 1 ? lean * u : 0), t, Math.sin(a) * R] }
    ring.forEach((_, k) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, p = at(k, a), q0 = at(Math.max(0, k - 1), a), q1 = at(Math.min(4, k + 1), a), c = Math.cos(a), s = Math.sin(a), dr = Math.hypot(q1[0], q1[2]) - Math.hypot(q0[0], q0[2]), dy = q1[1] - q0[1]; id.push(b.vert(...p, c * dy, Math.max(0.02, -dr), s * dy, p[0], p[2], st)) } })
    for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2, o = k * (n + 1) + i; b.outQuad(id[o], id[o + 1], id[o + n + 2], id[o + n + 1], Math.cos(a) * (k < 2 ? 1 : 0.2), k < 2 ? 0.1 : 1, Math.sin(a) * (k < 2 ? 1 : 0.2)) }
    const top = b.vert(lean, h * 1.07, 0, 0, 1, 0, 0, 0, st); for (let i = 0; i < n; i++) b.tri(top, id[4 * (n + 1) + i + 1], id[4 * (n + 1) + i])
  })
  /** Snow blown up against a wall that runs from a to c ([x, z]); it slopes out on the left side of the way from a to c. */
  X.drift = (a, c, h = 0.4, w = 0.95, y = 0) => {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(2, Math.round(l / 0.7)), ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l, ox = uz, oz = -ux, st = D.tint(D.style(SNOW)), id = [], s0 = rng() * 40, prof = [[0, 1], [0.16, 0.84], [0.40, 0.42], [0.72, 0.12], [1, -0.03]]
    for (let i = 0; i <= n; i++) { const s = i / n * l, f = Math.min(1, i / 1.5, (n - i) / 1.5), k = (0.62 + 0.38 * Math.sin(s * 0.9 + s0) * Math.sin(s * 0.37 + s0 * 2)) * (0.25 + 0.75 * f); id.push(prof.map(([d, q], j) => { const b = prof[Math.max(0, j - 1)], e = prof[Math.min(4, j + 1)], sl = -(e[1] - b[1]) * h * k / ((e[0] - b[0]) * w * (0.6 + 0.4 * k)); return D.vert(a[0] + ux * s + ox * d * w * (0.6 + 0.4 * k), y + q * h * k, a[1] + uz * s + oz * d * w * (0.6 + 0.4 * k), ox * sl, 1, oz * sl, s, d, st) })) }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) D.outQuad(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1], ox * 0.3, 1, oz * 0.3)
  }
  /** Rounded roll of snow along an edge. */
  X.roll = (a, c, r = 0.1) => { const l = len3(a, c), n = Math.max(3, Math.round(l / 0.8)), s = rng() * 9; let last = 0; for (let i = 1; i <= n; i++) { if (i < n && rng() < 0.12) continue; const P0 = (t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + Math.sin(t * l * 1.3 + s) * r * 0.25, a[2] + (c[2] - a[2]) * t]; if (i === n || i - last > 3) { sweep(D, [P0(last / n), P0((last + i) / 2 / n), P0(i / n)], r * rng.range(0.8, 1.15), 6, SNOW, i - last); last = i } } }

  // --- goods for the stalls ----------------------------------------------------------------------------------
  const dough = () => ({ layer: L.card, color: P.vary(0x8a4a1e, 0.16), rust: 0, rough: 0.1 }), icing = { layer: L.card, color: 0xeee4d6, rust: 0, rough: -0.1 }, enamel = (color) => ({ layer: L.paint, color, rust: 0.35, rough: -0.28 })
  const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n * Math.PI * 2, i)), oval = (cx, cy, rx, ry, a = 0) => ring(9, (t) => [cx + Math.cos(t) * rx * Math.cos(a) - Math.sin(t) * ry * Math.sin(a), cy + Math.cos(t) * rx * Math.sin(a) + Math.sin(t) * ry * Math.cos(a)])
  /** Gingerbread with icing, standing on its edge and looking towards local +z. kind: 0 man, 1 heart, 2 star, 3 tree. */
  const cookie = (x, y, z, yaw, r, kind, lean = -0.12) => D.at(x, y, z, yaw, (b) => {
    const c = dough(), t = 0.008, line = (pts) => b.path(pts.map(([u, v]) => [u * r, v * r, t + 0.001]), 0.0022 + r * 0.012, 4, icing)
    if (kind === 0) { for (const o of [oval(0, 1.62, 0.36, 0.36), oval(0, 0.92, 0.34, 0.46), oval(-0.42, 1.08, 0.38, 0.14, 0.32), oval(0.42, 1.08, 0.38, 0.14, -0.32), oval(-0.22, 0.32, 0.16, 0.38, -0.22), oval(0.22, 0.32, 0.16, 0.38, 0.22)]) b.extrude(o.map(([u, v]) => [u * r, v * r]), -t, t * rng.range(0.9, 1.1), c); line([[-0.16, 1.54], [0, 1.46], [0.16, 1.54]]); line([[-0.70, 1.10], [-0.60, 0.92]]); line([[0.70, 1.10], [0.60, 0.92]]); line([[-0.36, 0.14], [-0.14, 0.10]]); line([[0.36, 0.14], [0.14, 0.10]]); for (const [u, v] of [[-0.12, 1.70], [0.12, 1.70], [0, 1.12], [0, 0.92], [0, 0.72]]) b.at(u * r, v * r, t, 0, (q) => q.cyl(0, 0, 0, r * 0.05 + 0.002, 0.004, 5, { layer: L.paint, color: v > 1.5 ? 0x2a1810 : 0xb0121c, rust: 0, rough: -0.3 }), Math.PI / 2) }
    else { const o = kind === 1 ? ring(18, (q) => [0.92 * Math.pow(Math.sin(q), 3) * -1, 1.0 + 0.78 * Math.cos(q) - 0.30 * Math.cos(2 * q) - 0.12 * Math.cos(3 * q) - 0.05 * Math.cos(4 * q)]) : kind === 2 ? ring(10, (q, i) => [-Math.sin(q) * (i % 2 ? 0.48 : 1), 0.86 + Math.cos(q) * (i % 2 ? 0.48 : 1)]) : [[0.12, 0], [0.12, 0.28], [0.72, 0.28], [0.36, 0.78], [0.56, 0.78], [0.26, 1.24], [0.40, 1.24], [0, 1.86], [-0.40, 1.24], [-0.26, 1.24], [-0.56, 0.78], [-0.36, 0.78], [-0.72, 0.28], [-0.12, 0.28], [-0.12, 0]], my = kind === 3 ? 0.8 : 0.9; b.extrude(o.map(([u, v]) => [u * r, v * r]), -t, t, c); const inn = o.map(([u, v]) => [u * 0.80, my + (v - my) * 0.82]); line([...inn, inn[0]]); if (kind < 3) for (let i = 0; i < 3; i++) b.at((i - 1) * r * 0.26, my * r, t, 0, (q) => q.cyl(0, 0, 0, r * 0.055, 0.004, 6, { layer: L.paint, color: [0xb0121c, 0xeee4d6, 0x1b5a3a][i], rust: 0, rough: -0.3 }), Math.PI / 2) }
  }, lean)
  const mug = (x, y, z, yaw, color, full) => D.at(x, y, z, yaw, (b) => { b.lathe(0, 0, 0, [[0, 0], [0.036, 0], [0.041, 0.006], [0.042, 0.088], [0.0445, 0.092], [0.039, 0.092], [0.038, 0.010], [0, 0.008]], 11, enamel(color)); b.lathe(0, 0.0885, 0, [[0.0425, 0], [0.0452, 0.002], [0.0425, 0.005], [0.038, 0.0045]], 11, enamel(0x18202c)); b.path([[0.040, 0.074, 0], [0.062, 0.076, 0], [0.074, 0.058, 0], [0.070, 0.036, 0], [0.041, 0.020, 0]], 0.0052, 6, enamel(color)); if (full) { b.cyl(0, 0.070, 0, 0.038, 0.004, 14, { layer: L.wrap, rust: WRAP.ball, color: 0x2a1208 }); for (let i = 0; i < 4; i++) b.box(rng.range(-0.018, 0.018), 0.077, rng.range(-0.018, 0.018), 0.014, 0.012, 0.014, { ...icing, bevel: 0.004 }) } })
  const jar = (x, y, z, h, r, color, lid) => D.at(x, y, z, rng() * 6, (b) => { b.lathe(0, 0, 0, [[0, 0], [r * 0.94, 0], [r, r * 0.12], [r * 1.02, h * 0.5], [r * 0.98, h * 0.82], [r * 0.80, h * 0.92], [r * 0.78, h], [0, h]], 12, { layer: L.paint, color, rust: 0.12, rough: -0.34 }); b.lathe(0, h * 0.52, 0, [[r * 1.015, -h * 0.24], [r * 1.03, -h * 0.23], [r * 1.03, h * 0.16], [r * 1.015, h * 0.17]], 11, { layer: L.card, color: 0xd9c8a0, rust: 0 }); b.lathe(0, h * 0.94, 0, [[r * 0.98, -0.012 - r * 0.2], [r * 0.90, 0.006], [r * 0.84, 0.020], [0, 0.026]], 12, { layer: L.cloth, color: lid, rust: 0 }); b.lathe(0, h * 0.955, 0, [[r * 0.86, -0.004], [r * 0.90, 0], [r * 0.86, 0.004]], 11, { layer: L.card, color: 0xb59a68 }) })
  const bottle = (x, y, z, h, color) => D.at(x, y, z, rng() * 6, (b) => { const r = h * 0.135; b.lathe(0, 0, 0, [[0, 0], [r * 0.9, 0], [r, h * 0.03], [r, h * 0.55], [r * 0.80, h * 0.66], [r * 0.36, h * 0.76], [r * 0.34, h * 0.93], [r * 0.42, h * 0.935], [r * 0.42, h * 0.965], [r * 0.3, h * 0.97], [0, h * 0.97]], 11, wrap(WRAP.ball, color)); b.lathe(0, h * 0.30, 0, [[r * 1.005, -h * 0.15], [r * 1.02, -h * 0.145], [r * 1.02, h * 0.145], [r * 1.005, h * 0.15]], 11, { layer: L.card, color: 0xd8c9a4, rust: 0 }); b.cyl(0, h * 0.965, 0, r * 0.28, h * 0.05, 8, { layer: L.card, color: 0xb08a5c }) })
  const tin = (x, y, z, r, h, color, id) => D.at(x, y, z, rng() * 6, (b) => { b.lathe(0, 0, 0, [[0, 0], [r, 0], [r, h * 0.74], [0, h * 0.74]], 15, wrap(id, color)); b.lathe(0, h * 0.72, 0, [[r * 1.03, 0], [r * 1.03, h * 0.24], [r * 0.97, h * 0.28], [0, h * 0.28]], 15, wrap(id, color)); b.lathe(0, h * 0.72, 0, [[r * 1.03, -0.002], [r * 1.045, 0.001], [r * 1.03, 0.004]], 15, { layer: L.metal, color: 0xb89a5a }) })
  const candle = (x, y, z, h, color) => D.at(x, y, z, rng() * 6, (b) => { b.lathe(0, 0, 0, [[0, 0], [0.030, 0], [0.028, h * 0.3], [0.029, h * 0.9], [0.024, h], [0.016, h - 0.006], [0, h - 0.008]], 12, { layer: L.concrete, color, rust: 0, rough: -0.35 }); for (let i = 0; i < 4; i++) { const a = i * 1.7 + rng(), l = h * rng.range(0.15, 0.5); b.tube([Math.cos(a) * 0.028, h * 0.97, Math.sin(a) * 0.028], [Math.cos(a) * 0.031, h - l, Math.sin(a) * 0.031], 0.005, 5, { layer: L.concrete, color, rust: 0, rough: -0.35 }) } b.cyl(0, h - 0.008, 0, 0.0016, 0.018, 4, { layer: L.rubber, color: 0x181410 }) })
  /** One row of goods on a shelf from z = a to c, looking towards +x. */
  const shelfRow = (x, y, a, c, room, set) => { let z = a, k = rng.int(0, 5); while (z < c - 0.08) {
    const what = set[k++ % set.length], q = rng.range(-0.02, 0.02); let w = 0.12
    if (what === 'cookies') { w = 0.42; const n = rng.int(3, 4), kind = rng.int(0, 3); for (let i = 0; i < n; i++) cookie(x + 0.02 - i * 0.022 + q, y, z + 0.09 + i * 0.105, Math.PI / 2 + rng.range(-0.12, 0.12), Math.min(0.085, room * 0.24), kind, -0.20) }
    else if (what === 'jar') { w = 0.17; jar(x + q, y, z + w / 2, Math.min(0.21, room * 0.62), 0.066, rng.pick([0x8a3a16, 0xb8772a, 0x5a1a20, 0xc9b48a]), rng.pick([RED, 0x1b5a3a, 0xd8cfbc])) }
    else if (what === 'jars') { w = 0.36; for (let i = 0; i < 3; i++) jar(x + (i % 2 ? -0.07 : 0.03), y, z + 0.06 + i * 0.115, 0.12 + 0.02 * (i % 2), 0.046, rng.pick([0x8a3a16, 0xb8772a, 0x5a1a20]), rng.pick([RED, 0x1b5a3a])) }
    else if (what === 'bottle') { w = 0.27; const h = Math.min(0.30, room * 0.88), col = rng.pick([0x1c3a24, 0x4a2410, 0x3a0f18]); for (let i = 0; i < 3; i++) bottle(x + (i % 2 ? -0.05 : 0.03), y, z + 0.05 + i * 0.08, h, col) }
    else if (what === 'tin') { const r = rng.range(0.075, 0.10), id = rng.int(1, 5), col = rng.pick(PAPER); w = r * 2 + 0.05; tin(x, y, z + w / 2, r, 0.11, col, id); if (room > 0.27) tin(x + 0.01, y + 0.113, z + w / 2, r * 0.82, 0.09, rng.pick(PAPER), rng.int(1, 5)) }
    else if (what === 'candle') { w = 0.28; const col = rng.pick([0x9a1c22, 0xe0d4b8, 0x1b5a3a]); for (let i = 0; i < 4; i++) candle(x + (i % 2 ? -0.05 : 0.04), y, z + 0.045 + i * 0.062, rng.range(0.10, 0.17), col) }
    else if (what === 'mugs') { w = 0.32; const col = rng.pick([RED, 0x1b5a3a, 0xe2d8c4, 0x274a78]); for (let i = 0; i < 3; i++) mug(x + 0.02, y, z + 0.055 + i * 0.105, rng.range(-1.2, 1.2), col, false) }
    else if (what === 'gift') { const s0 = Math.min(0.24, room * 0.8); w = s0 + 0.07; gift(D, x - 0.02, y, z + w / 2, s0, s0 * rng.range(0.55, 0.85), s0 * 0.9, rng.range(-0.2, 0.2)) }
    else if (what === 'bear' && baked.bear) { w = 0.25; thing('teddy small', x - 0.01, y, z + w / 2, -Math.PI / 2 + rng.range(-0.3, 0.3), null, Math.min(0.55, room * 1.7)) }
    else if (what === 'nutcracker' && baked.figures) { w = 0.32; for (let i = 0; i < 2; i++) { const f = Math.min(0.30, room * 0.94) / 2.35; thing('nutcracker small', x, y, z + 0.08 + i * 0.15, -Math.PI / 2 + rng.range(-0.15, 0.15), null, f) } }
    z += w + rng.range(0.015, 0.05) } }

  // --- market stall: takes the place of a guard hut, same size -----------------------------------------------
  X.stall = (x, z, yaw, { name = 'cocoa', shop = 'shop1', stripe = RED } = {}) => K.at(x, 0, z, yaw, () => { // serves towards local +x
    for (const [cx, cy, cz, w, h, d] of [[0, 0.51, 0, 3, 1.02, 5.4], [0, 2.55, 0, 3, 0.70, 5.4], [-0.325, 1.61, 0, 2.35, 1.18, 5.4], [1.175, 1.61, 2.4, 0.65, 1.18, 0.6], [1.175, 1.61, -2.4, 0.65, 1.18, 0.6]]) P.block(cx, cy, cz, w, h, d, 'wood', { hit: HIT.stall })
    const wood = (c) => ({ layer: L.wood, color: P.vary(c, 0.14), grain: true, ...flat }), T = { layer: L.wood, color: 0x5c4026, grain: true, bevel: 0.015 }, W0 = 0x9a6a3e
    D.box(0, 0.12, 0, 3.02, 0.24, 5.42, { layer: L.wood, color: 0x4a3524 })
    const side = (at, along, ln, holes) => { const n = Math.round(ln / 0.2), w = ln / n; for (let i = 0; i < n; i++) { const u = -ln / 2 + (i + 0.5) * w, cuts = [0.24, 2.84], h = holes.filter((o) => u > o[0] && u < o[1]); const put = (lo, hi) => { if (hi - lo > 0.02) D.box(...(along === 'z' ? [at, (lo + hi) / 2, u, 0.05, hi - lo, w - 0.008] : [u, (lo + hi) / 2, at, w - 0.008, hi - lo, 0.05]), wood(W0)) }; let y = cuts[0]; for (const o of h) { put(y, o[2]); y = o[3] } put(y, cuts[1]) } }
    side(1.47, 'z', 5.34, [[-2.1, 2.1, 1.02, 2.20]]); side(-1.47, 'z', 5.34, [[-0.55, 1.15, 1.2, 2.15]]); side(2.67, 'x', 2.9, [[-0.8, 0.8, 1.2, 2.15]]); side(-2.67, 'x', 2.9, [[-0.8, 0.8, 1.2, 2.15]])
    for (const q of [-1, 1]) for (const r of [-1, 1]) D.box(q * 1.46, 1.5, r * 2.66, 0.14, 2.8, 0.14, T)
    // the lit inside: shelves full of things, and the counter in front of them
    const IN = { ...wood(0xb98a56) }, BX = 0.90; { const nb = 21, bw = 4.2 / nb; for (let i = 0; i < nb; i++) D.box(BX, 1.61, -2.1 + (i + 0.5) * bw, 0.03, 1.20, bw - 0.005, wood(0xa87a4a)) } // the room behind the counter: boards, two shelves, goods, a string of bulbs under the lintel
    for (const s of [-1, 1]) D.box(1.18, 1.61, s * 2.11, 0.56, 1.2, 0.03, IN); D.box(1.18, 2.215, 0, 0.56, 0.03, 4.24, IN); D.box(1.18, 1.005, 0, 0.60, 0.04, 4.24, IN); for (const y of [1.40, 1.80]) { D.box(1.06, y, 0, 0.30, 0.026, 4.2, wood(0x8a6238)); for (const s of [-1.05, 0, 1.05]) D.box(1.00, y - 0.05, s, 0.17, 0.07, 0.03, T) } for (const s of [-1.05, 1.05]) D.box(1.05, 1.61, s, 0.26, 1.18, 0.022, wood(0x8a6238))
    const SET = shop === 'shop1' ? ['tin', 'mugs', 'bottle', 'jars', 'nutcracker', 'cookies', 'jar', 'bear'] : ['cookies', 'jar', 'cookies', 'candle', 'gift', 'tin', 'bear', 'jars']; for (const [i, y, room] of [[0, 1.025, 0.33], [1, 1.413, 0.36], [2, 1.813, 0.38]]) for (const [a, c] of [[-2.06, -1.08], [-1.02, 1.02], [1.08, 2.06]]) shelfRow(1.09, y, a, c, room, i % 2 ? [...SET].reverse() : SET)
    for (let i = 0; i < 11; i++) { const z0 = -1.95 + i * 0.39 + rng.range(-0.06, 0.06), l = rng.range(0.05, 0.15), r = rng.range(0.030, 0.044); D.tube([1.36, 2.20, z0], [1.36, 2.20 - l, z0], 0.0015, 3, { layer: L.card, color: 0xb59a68 }); if (twigs) hangBall(1.36, 2.20 - l - r * 1.3, z0, r, rng.pick(GLOSS), true); else ball(D, 1.36, 2.20 - l - r, z0, r, RED) }
    X.string([1.42, 2.20, -2.05], [1.42, 2.20, 2.05], { sag: 0.02, gap: 0.22, size: 0.022, power: 0, k: 0.8 }); for (const s of [-1.5, 0, 1.5]) K.lamp(1.36, 2.02, s, LAMP.warm, 9, { down: 0.2, halo: 0 })
    D.box(1.62, 0.99, 0, 0.52, 0.06, 4.5, { layer: L.wood, color: 0xb08a5c, grain: true, bevel: 0.01 }); for (const s of [-1, 1]) D.box(1.47, 1.61, s * 2.13, 0.10, 1.3, 0.09, T); D.box(1.47, 2.24, 0, 0.10, 0.09, 4.36, T); for (const s of [-1.6, 0, 1.6]) D.beam([1.5, 0.62, s], [1.84, 0.95, s], 0.05, 0.05, T)
    for (const [wx, wy, wz, yw, ww] of [[-1.44, 1.68, 0.3, -Math.PI / 2, 1.7], [0, 1.68, 2.64, 0, 1.6], [0, 1.68, -2.64, Math.PI, 1.6]]) { sign(D, 'room', wx, wy, wz, ww, yw, 0xffffff, 0.95); D.at(wx, wy, wz, yw, (b) => { for (const s of [-1, 1]) { b.box(s * ww / 2, 0, 0.05, 0.08, 1.03, 0.08, T); b.box(0, s * 0.49, 0.05, ww + 0.08, 0.08, 0.08, T) } b.box(0, 0, 0.05, 0.04, 0.95, 0.05, T); b.box(0, 0, 0.05, ww, 0.04, 0.05, T); b.box(0, -0.56, 0.12, ww + 0.16, 0.05, 0.2, T) }); K.at(wx, wy, wz, yw, () => { X.garland([[-ww / 2 - 0.05, 0.56, 0.12], [ww / 2 + 0.05, 0.56, 0.12]], { sag: 0.05, r: 0.13, light: 0, bows: false }); K.lamp(0, 0, 0.4, LAMP.warm, 7, { down: 0, halo: 0 }) }) }
    // things to buy on the counter
    for (let i = 0; i < 7; i++) { const q = -1.9 + i * 0.63 + rng.range(-0.08, 0.08); if (i % 3 === 0) gift(D, 1.66, 1.02, q, 0.26, 0.2, 0.24, rng() * 2); else if (i % 3 === 1) { mug(1.70, 1.02, q, rng() * 6, rng.pick([RED, 0x1b5a3a, 0xe2d8c4]), true); mug(1.62, 1.02, q + 0.15, rng() * 6, 0xe2d8c4, true) } else if (shop === 'shop1') jar(1.64, 1.02, q, 0.23, 0.085, 0xb8772a, RED); else { D.lathe(1.66, 1.02, q, [[0, 0], [0.11, 0], [0.15, 0.018], [0.148, 0.022], [0.105, 0.008], [0, 0.007]], 20, enamel(0xe2d8c4)); for (let k = 0; k < 4; k++) D.at(1.66 + rng.range(-0.03, 0.03), 1.034 + k * 0.014, q + rng.range(-0.03, 0.03), rng() * 6, () => cookie(0, 0, 0.06, 0, 0.066, k % 4, -Math.PI / 2)) } }
    // striped awning, roof with snow
    // awning: sewn strips that sag between the arms and pull into folds, a hem that hangs loose, snow lying in the sag
    const n = 18, aw = 5.6 / n, s0 = rng() * 9, sag = (q, v) => -0.055 * Math.sin(Math.PI * v) * (0.75 + 0.45 * Math.sin(q * 2.3 + s0) ** 2) - 0.010 * Math.sin(q * 19 + v * 3 + s0) * v - 0.006 * Math.sin(q * 41 + s0), at = (q, v) => [1.42 + 1.02 * v, 2.86 - 0.42 * v + sag(q, v), q]
    for (let i = 0; i < n; i++) {
      const c = { layer: L.cloth, color: P.vary(i % 2 ? 0xd8cfbc : stripe, 0.10), rough: 0.12 }, st = D.tint(D.style(c)), q0 = -2.8 + i * aw
      for (const up of [1, -1]) { const id = []; for (let j = 0; j <= 5; j++) for (let k = 0; k <= 2; k++) { const q = q0 + aw * k / 2, v = j / 5, p = at(q, v), e = 0.01, dv = (at(q, v + e)[1] - at(q, v - e)[1]) / (2 * e * 1.02), dq = (at(q + e, v)[1] - at(q - e, v)[1]) / (2 * e); id.push(D.vert(p[0], p[1] - (up < 0 ? 0.004 : 0), p[2], -dv * up, up, -dq * up, q, v * 1.1, st)) } for (let j = 0; j < 5; j++) for (let k = 0; k < 2; k++) { const o = j * 3 + k; D.outQuad(id[o], id[o + 1], id[o + 4], id[o + 3], 0, up, 0) } }
      const sw = rng.range(-0.05, 0.05); for (const f of [0, 1]) { const y = at(q0 + aw / 2, 1)[1] + 0.005, v = [[0, 0], [1, 0], [1, 0.12], [0.86, 0.165], [0.5, 0.2], [0.14, 0.165], [0, 0.12]].map(([u, h]) => D.vert(2.44 + (f ? 0.004 : 0) + h * sw * 2 + 0.05 * h * Math.sin(u * 6.28 + i), at(q0 + aw * u, 1)[1] - h, q0 + aw * u, f ? 1 : -1, 0.1, 0.25 * Math.cos(u * 6.28 + i), q0 + aw * u, y - h, st)); for (let k = 1; k < 6; k++) D.outTri(v[0], v[k], v[k + 1], f ? 1 : -1, 0, 0) }
    }
    for (const [q, l] of [[-1.55, 2.3], [1.35, 2.6]]) D.at(1.86, 2.625, q, 0, () => X.cap(0, 0, 0, 0.72, l, 0, 0.075), 0, -0.391)
    for (const s of [-2.7, 2.7]) D.tube([1.45, 2.05, s], [2.42, 2.45, s], 0.018, 6, { layer: L.metal, color: 0x999999 })
    D.at(0, 2.88, 0, 0, (b) => b.extrude([[-1.85, 0], [1.75, 0], [1.75, 0.09], [0, 0.86], [-1.85, 0.09]], -2.95, 2.95, { layer: L.wood, color: 0x6a4a2c })); for (const [xx, w, r] of [[0.89, 1.90, -0.4145], [-0.94, 2.0, 0.3945]]) D.at(xx, 2.88 + 0.475, 0, 0, () => X.cap(0, 0, 0, w, 5.94, 0, 0.15), 0, r); S.box(0, 3.0, 0, 3.5, 0.2, 5.9, flat); S.box(1.95, 2.62, 0, 1.0, 0.05, 5.5, flat); K.covers.push({ at: K.world(1.9, 2.6, 0).toArray(), size: [1.05, 0.1, 5.6], yaw: K.yaw() }, { at: K.world(0, 2.9, 0).toArray(), size: [3.6, 0.3, 5.9], yaw: K.yaw() })
    X.icicles([2.46, 2.42, -2.75], [2.46, 2.42, 2.75], { len: 0.22 }); X.icicles([-1.85, 2.92, -2.9], [-1.85, 2.92, 2.9], { len: 0.42 }); X.icicles([-1.7, 2.9, 2.95], [1.6, 2.9, 2.95], { len: 0.3 })
    D.box(1.62, 3.24, 0, 0.08, 0.62, 3.5, { layer: L.wood, color: 0x4a3222, grain: true, bevel: 0.02 }); sign(D, name, 1.665, 3.24, 0, 3.3, Math.PI / 2, 0xffb45e, 0.5); X.garland([[1.72, 3.6, -1.78], [1.72, 3.6, 0], [1.72, 3.6, 1.78]], { sag: 0.1, r: 0.13, light: 1.5 })
    X.string([2.46, 2.46, -2.8], [2.46, 2.46, 2.8], { sag: 0.05, gap: 0.24, hue: 'multi', power: 2, every: 2.6 }); K.lamp(2.0, 2.0, -1.1, LAMP.warm, 13, { down: 0.5, halo: 0.2, size: 1.2 }); K.lamp(2.0, 2.0, 1.1, LAMP.warm, 13, { down: 0.5, halo: 0.2, size: 1.2 })
    D.lathe(-0.9, 3.0, -1.6, [[0.12, 0], [0.12, 1.1], [0.17, 1.12], [0.17, 1.2], [0, 1.2]], 10, { color: 0x3a3e42 })
  })
  if (typeof location !== 'undefined' && location.search.includes('count')) { const st = (window.__count = {}); let deep = 0; const wrap_ = (X) => { for (const k of Object.keys(X)) { const f = X[k]; if (typeof f !== 'function') continue; X[k] = (...a) => { const n = D.i.length; deep++; const r = f(...a); deep--; if (!deep) { const m = (D.i.length) - n; (st[k] ||= [0, 0])[0]++; st[k][1] += m / 3 } return r } } }; wrap_(X); X.__count = wrap_ }
  Object.assign(P, { x: X }); return X
}

/** All the small bulbs of the port in one draw: a bright core with a soft glow, never smaller than a pixel. */
export function createBulbs(list, shared) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = list.length
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => b.slice(0, 4))), 4)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => b.slice(4, 8))), 4))
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared },
    // iCol.a: below 1 a steady bulb with its own small flicker, above 1 one of the colours that take turns
    vertexShader: /* glsl */`attribute vec4 iPos, iCol; varying vec2 vU; varying vec3 vC; varying float vR; uniform float uTime; ${STORM}
      void main(){ vU = position.xy; float left = 1.; vec3 at = iPos.xyz; if (uStorm.x > .002) { float h = iPos.x*.9+iPos.z*.7; at += uStorm.x*vec3(sin(uTime*7.+h), .45*sin(uTime*9.3+h*1.7), .5*sin(uTime*6.1+h*1.3))*.045; left = stormLeft(at, cameraPosition); } vec4 p = viewMatrix*vec4(at,1.); float d = -p.z, px = d/(abs(projectionMatrix[1][1])*540.); p.xyz *= 1.-.05/max(d,.2);
        float on = iCol.a >= 1. ? .30+.90*smoothstep(-.35,.45,sin(uTime*1.7+iCol.a*6.283)) : .84+.16*sin(uTime*(2.+iCol.a*3.)+iCol.a*60.);
        float R = max(iPos.w*5.5, px*4.2); vR = clamp(iPos.w*1.0/R, .20, .30); p.xy += position.xy*R; float dim = min(1., iPos.w*7./(px*4.2)); vC = iCol.rgb*on*mix(.35,1.,dim)*exp(-d*.0028)*left; gl_Position = projectionMatrix*p; if (d < .15 || left < .002) gl_Position = vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec2 vU; varying vec3 vC; varying float vR; void main(){ float r = length(vU); if (r > 1.) discard; float core = smoothstep(vR, vR*.45, r), f = 1.-r; gl_FragColor = vec4(vC*(core*5.5+f*f*f*.34)+core*vec3(.5), 1.); }' }))
  m.frustumCulled = false; m.renderOrder = 8; m.name = 'bulbs'; return m
}
