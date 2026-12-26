import * as THREE from 'three'
import { L } from './geo.js'
import { WRAP } from './xmas.js'
import { grow, plan, WOODS as KINDS, firMaterial } from './firs.js'
import { ARENA, WOODS, VILLAGE, TOWN } from './const.js'
import { createRng } from '../core/rng.js'
import { boulder, log, roots, branch, limb, noise3 } from './stone.js'

// The strip of woods north of the port. The ground is flat at y 0; the sunken path is made by the banks round it:
// a ridge in the south with passages through it, a snowy rise in the north that goes on as a hill nobody reaches.
//
//   z -53  hill ..................................   edge of the playable strip
//          rise, 1.15 m
//          sunken path, y 0, winding round z -47
//          ridge, 1.15 m, passages at x +-10, +-23.5 and past +-37
//          open wood: rocks, fallen trunks, banks
//   z -33  fence: gate at x 0, gaps at x +-32
//
// Both halves are mirror images in what stops bodies and bullets, so neither team has the better wood.

const RISE = 1.15, IN = 1.4, TOP0 = 3.1, TOP1 = 4.0, OUT = 5.8, END = 1.7 // the ridge, measured from the middle of the path
const MID = VILLAGE ? 8.3 : 8.5 // with 8.5 the points of the bots' grid lie on the steep corner of the eastern end: they got caught there, up to 5 s
const RUNS = [[-MID, MID], [11.5, 22], [25, 37], [-22, -11.5], [-37, -25]]
/** Middle of the sunken path. */
export const pathZ = (x) => -47 + 1.7 * Math.cos(x * 0.17)
const LIFT = 1.9 // this much bare trunk under every crown, so you see soldiers between the trees

export function installWoods(K, P) {
  const { V, D, S } = P, { rng } = K, FN = ARENA.fence, snowy = { layer: L.wrap, rust: WRAP.snow, color: 0xffffff }, alb = { data: { albedo: [0.5, 0.55, 0.62] } }
  let rocks = 0, trunks = 0; K.lie = { path: pathZ, ground: (x, z) => Math.max(0, heightAt(x, z)), boxes: [], banks: [] }; const lie = (a, b, h, stone = 0) => { const p = K.world(0, 0, 0); K.lie.boxes.push({ x: p.x, z: p.z, a, b, yaw: K.yaw(), h, stone }) } // snow drifts against these (floor.js)
  const both = (list, fn) => { for (const [x, ...r] of list) { fn(x, 1, ...r); if (x) fn(-x, -1, ...r) } }
  const wob = (x, z) => 0.5 * Math.sin(x * 1.3 + z * 0.7) + 0.3 * Math.sin(x * 2.9 - z * 1.9 + 1) + 0.2 * Math.sin(x * 0.6 + z * 3.7 + 2)
  // --- banks along the path ---------------------------------------------------------------------------
  const along = (xa, xb, fn) => { const a = [xa, pathZ(xa)], b = [xb, pathZ(xb)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); K.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(a[1] - b[1], b[0] - a[0]), () => fn(l + 0.35)) }
  const cuts = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n) }
  P.ridge = () => {
    for (const [a, b] of RUNS) {
      const c = cuts(a + END, b - END, 5)
      for (let i = 0; i < c.length - 1; i++) along(c[i], c[i + 1], (l) => {
        K.ramp([0, 0, IN], [0, RISE, TOP0], l, 0.3, 'dirt'); K.ramp([0, 0, OUT], [0, RISE, TOP1], l, 0.3, 'dirt')
        K.col(0, RISE / 2, (TOP0 + TOP1) / 2, l, RISE, TOP1 - TOP0, 'dirt', alb)
      })
      for (const [e, s] of [[a, 1], [b, -1]]) { const x = e + s * END, z = (pathZ(e) + pathZ(x)) / 2 + (TOP0 + TOP1) / 2; K.ramp([e, 0, z], [x + s * 0.1, RISE, z], 2.0, 0.3, 'dirt')
        for (const [lo, hi] of [[IN, TOP0], [OUT, TOP1]]) K.ramp([e + s * 0.35, 0, pathZ(e + s * 0.35) + lo + Math.sign(hi - lo) * 0.35], [x + s * 0.1, RISE, pathZ(x) + hi], 1.7, 0.3, 'dirt') } // the corners slope too
    }
    // the rise in the north and the hill behind it
    if (VILLAGE) return pass()
    const c = cuts(-45.6, 45.6, 6)
    for (let i = 0; i < c.length - 1; i++) along(c[i], c[i + 1], (l) => { K.ramp([0, 0, -IN], [0, RISE, -TOP0], l, 0.3, 'dirt'); const far = 54.5 + Math.min(pathZ(c[i]), pathZ(c[i + 1])); K.col(0, RISE / 2, -(TOP0 + far) / 2, l, RISE, far - TOP0, 'dirt', { ...alb, minimap: false }) })
  }

  /** With the village the rise ends at a wall, and three flat ways lead through it. */
  const pass = () => {
    const [g0, , g1] = TOWN.gates, e = TOWN.half + TOWN.slope, end = TOWN.wall - 0.1
    for (const [a, b] of [[-45.6, g0 - e], [g0 + e, -e], [e, g1 - e], [g1 + e, 45.6]]) {
      const c = cuts(a, b, 6); for (let i = 0; i < c.length - 1; i++) along(c[i], c[i + 1], (l) => { K.ramp([0, 0, -IN], [0, RISE, -TOP0], l, 0.3, 'dirt'); const far = 1 - end + Math.min(pathZ(c[i]), pathZ(c[i + 1])); K.col(0, RISE / 2, -(TOP0 + far) / 2, l, RISE, far - TOP0, 'dirt', { ...alb, minimap: false }) })
      for (const [x, s] of [[a, -1], [b, 1]]) { const z0 = pathZ(x) - TOP0 - 0.45; K.col(x - s * 1.05, RISE / 2, (z0 + end) / 2, 2, RISE, z0 - end, 'dirt', { ...alb, minimap: false }) } // the turned pieces leave a wedge open here
      for (const [x, s] of [[a, -1], [b, 1]]) if (Math.abs(x) < 45) { const z0 = pathZ(x) - IN, n = 4, run = z0 - end; K.ramp([x + s * TOWN.slope, 0, (z0 - 0.9 + end) / 2], [x - s * 0.1, RISE, (z0 - 0.9 + end) / 2], run - 0.9, 0.3, 'dirt') }
    }
  }

  // --- single pieces of cover ---------------------------------------------------------------------------
  /** Snow bank, chest high: hides a crouched soldier. */
  P.bank = (x, z, yaw, len = 4, h = 1.0, y = 0) => K.at(x, y, z, yaw, () => {
    K.col(0, h / 2, 0, len, h, 0.9, 'dirt', alb); S.box(0, h / 2, 0, len - 0.3, h - 0.1, 0.7, { noBevel: true, bevel: 0, layer: L.concrete, color: 0xc8d2e0 })
    rng(); const p = K.world(0, 0, 0); K.lie.banks.push({ x: p.x, z: p.z, yaw: K.yaw(), len, h })
  })
  /** Boulder. The shape fills its box closely, so what you see stops what you shoot; its round underside lies in the ground. */
  P.rock = (x, z, w, h, d, yaw = 0, y = 0) => K.at(x, y, z, yaw, () => {
    K.col(0, h / 2, 0, w * 0.92, h, d * 0.92, 'concrete'); lie(w * 0.46, d * 0.46, 0.22, 1); rng(); const seed = 700 + rocks++, s = boulder(w * 1.02, h * 1.03, d * 1.02, seed), o = { layer: L.rock, color: P.vary(0xbcbcbc, 0.10), rust: 0 }
    D.lod(17, (b) => b.geom(s.make(11), o), (b) => b.geom(s.make(4), o)); S.box(0, h / 2, 0, w * 0.86, h * 0.95, d * 0.86, { noBevel: true, bevel: 0, layer: L.concrete, color: 0x9aa2ad })
  })
  /** Fallen trunk lying on the ground: jump over it, or crouch behind it. */
  P.trunk = (x, z, yaw, len = 6.5, r = 0.4) => K.at(x, 0, z, yaw, () => {
    K.col(0, r, 0, len, r * 2, r * 1.8, 'wood'); lie(len / 2, r * 0.8, 0.17); for (let i = 0; i < 25; i++) rng(); // as many numbers as the first version took, so nothing after it moves
    const id = trunks++, R = createRng(1300 + id), torn = id % 4 < 2, o = { len, r, seed: 1400 + id, root: torn, snapped: id % 4 !== 2, tone: P.vary(0xbcbcbc, 0.08) }, dead = { layer: L.bark, color: 0x9a8f84, rust: 0 }
    D.lod(20, (b) => log(b, L, { ...o, snow: snowy }), (b) => log(b, L, { ...o, seg: 8, step: 1.4, snow: snowy })); S.box(0, r, 0, len, r * 1.7, r * 1.5, { noBevel: true, bevel: 0, layer: L.wood, color: 0x5a4a3c })
    D.lod(16, (b) => { if (torn) roots(b, L, { len, r, seed: o.seed }); for (let i = 0; i < 9; i++) { const u = -len * 0.18 + len * 0.62 * (i + R() * 0.7) / 9, a = R.range(-1.9, 1.9), c = Math.cos(a), q = Math.sin(a); if (c < -0.1 && Math.abs(q) < 0.8) continue; branch(b, [u, r + c * r * 0.86, q * r * 0.86], [0.55 + R() * 0.4, c * 0.9, q], R() < 0.45 ? 0.16 + R() * 0.14 : 0.45 + R() * 0.55, 0.018 + R() * 0.018, R, dead, R() < 0.3 ? 2 : 6) } })
  })

  /** Lanterns on poles, the same on both sides: they show the way and light up whoever passes. */
  const post = { layer: L.boards, color: 0x9c8a76, rust: 0, grain: true }, iron = { layer: L.metal, color: 0x2c2e31, rust: 0.55 }, amber = new THREE.Color(0xffb45c)
  const lantern = () => {
    V.box(0, 1.32, 0, 0.115, 2.75, 0.115, { ...post, bevel: 0.012 }); D.lathe(0, 2.69, 0, [[0.092, 0], [0.012, 0.075], [0, 0.078]], 4, { ...post, grain: false }); D.box(0, 0.42, 0, 0.128, 0.05, 0.128, iron)
    V.beam([-0.16, 2.52, 0], [0.54, 2.60, 0], 0.075, 0.085, post); D.beam([0.045, 2.10, 0], [0.36, 2.55, 0], 0.055, 0.06, post); for (const [x, y] of [[0.062, 2.17], [0.31, 2.50], [0, 2.54]]) for (const s of [-1, 1]) D.at(x, y, s * 0.046, 0, (b) => { b.push(new THREE.Matrix4().makeRotationX(s * Math.PI / 2)); b.cyl(0, 0, 0, 0.013, 0.01, 6, iron); b.pop() })
    D.at(0.42, 0, 0, 0, (b) => { // the lantern: iron frame, a pointed roof, four panes with the flame behind them
      limb(b, [[0, 2.555, 0], [0.018, 2.53, 0], [0, 2.505, 0], [-0.018, 2.53, 0], [0, 2.555, 0]], 0.004, 0.004, 4, iron); const w = 0.078, y0 = 2.215, y1 = 2.415
      b.lathe(0, y1, 0, [[0.155, -0.012], [0.158, 0], [0.050, 0.062], [0.044, 0.082], [0.020, 0.094], [0, 0.096]], 4, { ...iron, from: Math.PI / 4, to: Math.PI * 2.25 }); b.box(0, y0 - 0.012, 0, 0.20, 0.022, 0.20, iron); b.box(0, y0 - 0.030, 0, 0.13, 0.016, 0.13, iron)
      for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(s * w, (y0 + y1) / 2, t * w, 0.016, y1 - y0, 0.016, iron)
      for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, (c) => { c.box(0, y0 + 0.125, w, 0.15, 0.008, 0.010, iron); c.box(0, (y0 + y1) / 2, w, 0.008, y1 - y0, 0.010, iron); const st = c.style({ layer: L.glow, color: amber.getHex() }), first = c.count, vert = (x, y, g) => c.vert(x, y, w - 0.004, 0, 0, 1, 0, 0, Object.assign(c.tint(st), { glow: g })), m = vert(0, y0 + 0.075, 9); for (const [x, y, g] of [[-1, 0, 2.2], [0, 0, 4], [1, 0, 2.2], [1, 0.5, 2.6], [1, 1, 1.0], [0, 1, 1.8], [-1, 1, 1.0], [-1, 0.5, 2.6]]) vert(x * w, y0 + y * (y1 - y0), g); for (let i = 0; i < 8; i++) c.tri(m, first + 1 + i, first + 1 + (i + 1) % 8); c.sized(first) })
    })
  }
  P.lanterns = (list) => both(list, (x, s, z) => K.at(x, Math.max(0, heightAt(x, z)), z, 0, () => {
    K.col(0, 1.4, 0, 0.12, 2.8, 0.12, 'wood', { minimap: false, blocksBullets: false, data: { dark: true } }); lantern(); K.lamp(0.42, 2.45, 0, [1, 0.72, 0.42], 34, { down: 0.2, size: 1.5 })
  }))
  P.woods = () => {
    const X = ARENA.x, N = WOODS.n
    P.ridge()
    if (!VILLAGE) K.ghost(0, 7, N - 0.2, X * 2 + 2, 14, 0.4, { climb: false }); for (const s of [-1, 1]) K.ghost(s * (X + 0.2), 7, (N + FN) / 2, 0.4, 14, FN - N + 1, { climb: false })
    both([[4.4, -38.9, 2.2, 1.25, 1.5, 0.2], [14.6, -37.9, 2.6, 2.1, 1.9, -0.15], [20.2, -36.2, 1.9, 2.1, 1.8, 0.1], [28, -39.9, 2.4, 2.1, 1.8, 0.1], [40.2, -41.4, 2.4, 1.75, 1.9, 0.6], [41.6, -36.2, 1.8, 2.1, 1.6, 0.1], [4.7, -47.9, 2.2, 2.3, 2.1, 0.1], [15.5, -46.3, 2.4, 2.4, 1.8, -0.1]], (x, s, z, w, h, d, yaw) => P.rock(x, z, w, h, d, s * yaw))
    both([[13.2, -51.4, 1.8, 1.4, 1.3, 0.3], [18.4, -52.3, 2.4, 2.3, 1.5, 0.1], [30.5, -51.2, 2.4, 2.2, 1.8, -0.2], [27.6, -43.6, 2.4, 1.6, 1.7, 0.15], [18.6, -45.15, 2.2, 1.6, 1.4, 0], [0, -41.75, 2.8, 1.7, 1.8, 0]], (x, s, z, w, h, d, yaw) => P.rock(x, z, w, h, d, s * yaw, RISE))
    both([[9.6, -36.4, 0.35, 5.5], [24.4, -40.4, -0.5, 6.4], [36.2, -38.4, 1.15, 6.2], [40.6, -46.6, 1.45, 4.6]], (x, s, z, yaw, len) => P.trunk(x, z, s * yaw, len, 0.40))
    both([[17.6, -41.4, 0.15, 4.2], [32.4, -39.4, -0.12, 3.6], [5.8, -51.2, 0.1, 3.6]], (x, s, z, yaw, len) => P.bank(x, z, s * yaw, len, 1.0, z < -50 ? RISE : 0))
    // --- trees ---------------------------------------------------------------------------------------------
    const R = createRng(5150), list = [], free = (x, z, gap) => {
      const d = z - pathZ(x); if (Math.abs(d) < 1.95) return false; if (Math.abs(x) < 6.2 && z > -40.2) return false // the path; the open ground before the gate
      for (const g of WOODS.gaps) if (Math.abs(x - g) < 2.6 && z > -38.5) return false
      if (z > FN - 1.4 || z < N + 0.6 || Math.abs(x) > X - 0.8) return false; for (const p of [10, 23.5]) if (Math.abs(Math.abs(x) - p) < 1.9 && d > 0 && d < 7) return false
      if (K.woods.some((t) => ((t.was?.[0] ?? t.x) - x) ** 2 + ((t.was?.[1] ?? t.z) - z) ** 2 < gap * gap)) return false
      return !K.colliders.some((c) => c.center.z < FN + 1 && c.half.y < 1.2 && c.half.x < 4 && c.center.y - c.half.y >= -0.01 && c.surface !== 'dirt' && Math.hypot(c.center.x - x, c.center.z - z) < Math.max(c.half.x, c.half.z) + 0.7)
    }
    // one tree left a gap to the boulder beside it that is as wide as a soldier, and bots got caught there: with the village it stands close to the stone (tested against the others where it was, so none of them moves)
    const put = (x0, z0) => { const near = VILLAGE && Math.hypot(Math.abs(x0) - 20.31, z0 + 46.26) < 0.1, x = near ? Math.sign(x0) * 18.9 : x0, z = near ? -46.0 : z0, y = Math.max(0, heightAt(x, z)) - 0.05, s = R.range(1.15, 1.5); K.woods.push({ x, y, z, s, was: near ? [x0, z0] : null, yaw: R() * 6.28, v: R() < 0.5 ? 0 : 1, tilt: R.range(-0.03, 0.03), slim: Math.hypot(Math.abs(x) - 20.2, z + 31.35) < 5 ? 0.42 : 1 }) // beside the watchtowers: narrow, or the branches stand in the cab
      K.col(x, y + 2.6, z, 0.42, 5.3, 0.42, 'wood', { data: { dark: true } }); K.col(x, y + (LIFT + 4.4) * s, z, 2.5, 6.2 * s, 2.5, 'wood', { blocksMove: false, blocksBullets: false, minimap: false }) // the crown: nobody sees through it
      S.lathe(x, y + (LIFT + 0.9) * s, z, [[2.1 * s, 0], [1.2 * s, 3.6 * s], [0, 7.6 * s]], 7, { layer: L.cloth, color: 0x31443c }) }
    for (let i = 0; i < 4000 && K.woods.length < WOODS.trees; i++) { const x = R.range(1.5, X - 1), z = R.range(N + 0.7, FN - 1.5); if (free(x, z, 5.3) && (x > 2.7)) { put(x, z); put(-x, z) } }
    K.trunks = K.woods.length
    P.under()
    // behind the edge: a wall of trees, thinner with distance
    if (VILLAGE) beyond(); else for (let i = 0, n = 0; i < 5000 && n < 190; i++) { const x = R.range(-92, 92), side = Math.abs(x) > X + 3.5, z = side ? R.range(-88, -34) : R.range(-88, N - 1.6), gap = z > N - 10 || (side && Math.abs(x) < 60) ? 3.4 : 5.2; if (K.woods.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < gap * gap)) continue; n++; const back = Math.max(0, -47 - z - 7); K.woods.push({ x, z, y: side && z > -47 ? 0.6 : 1.0 + back * 0.17 - 0.3, s: R.range(1.2, 1.9), yaw: R() * 6.28, v: R() < 0.5 ? 0 : 1, tilt: 0, back: true }) }
  }
  /** The same wall of trees, round the village as well. */
  const open = (x) => Math.max(0, Math.min(1, Math.min(...TOWN.gates.map((g) => (Math.abs(x - g) - TOWN.half) / TOWN.slope))))
  const beyond = () => {
    const R = createRng(5151), X = ARENA.x, N = ARENA.n
    for (let i = 0, n = 0; i < 9000 && n < 250; i++) { const x = R.range(-92, 92), side = Math.abs(x) > X + 3.5, z = side ? R.range(-120, -34) : R.range(-120, N - 1.8), gap = z > N - 10 || (side && Math.abs(x) < 60) ? 3.4 : 5.2; if (K.woods.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < gap * gap)) continue; n++; const back = Math.max(0, N - 1 - z); K.woods.push({ x, z, y: side && z > N ? 0.6 : 0.2 + Math.min(1, back) * 0.6 + back * 0.17 - 0.3, s: R.range(1.2, 1.9), yaw: R() * 6.28, v: R() < 0.5 ? 0 : 1, tilt: 0, back: true }) }
  }
  /** What grows and lies on the ground: stumps, dead twigs, grass that sticks up through the snow, young firs beside the stones and beyond the edge. Nothing here stops anybody, so it is low or stands against something that does. */
  P.under = () => {
    const R = createRng(6161), FNX = FN - 0.5, trees = K.woods.slice(), stones = K.lie.boxes, taken = [], y = (x, z) => Math.max(0, heightAt(x, z)) + 0.04, near = (l, x, z, d) => l.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < d * d), way = (x, z) => Math.abs(z - pathZ(x)) < 1.6 || (Math.abs(x) < 5 && z > -38.6) || WOODS.gaps.some((g) => Math.abs(x - g) < 2.2 && z > -38), inside = (x, z) => z < FNX && z > WOODS.n && Math.abs(x) < ARENA.x - 0.4
    const spot = (x, z, gap = 0.7) => { if (!inside(x, z) || way(x, z) || near(trees, x, z, 0.62) || near(taken, x, z, gap) || stones.some((o) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c - dz * s) < o.a + 0.12 && Math.abs(dx * s + dz * c) < o.b + 0.12 })) return false; taken.push({ x, z }); return true }
    const round = (o, d) => { const a = R() * 6.283, r = d[0] + R() * (d[1] - d[0]); return [o.x + Math.cos(a) * r, o.z + Math.sin(a) * r] }, pick = (l) => l[Math.floor(R() * l.length)], twig = { layer: L.bark, color: 0x8a7f74, rust: 0 }, all = [...trees, ...stones]
    for (let i = 0, n = 0; i < 400 && n < 22; i++) { const [x, z] = round(pick(stones), [1.0, 2.0]); if (!spot(x, z, 1.6)) continue; n++; const r = R.range(0.17, 0.27), h = R.range(0.20, 0.36), q = noise3(8000 + n), rad = (a) => 1 + 0.07 * q(Math.cos(a) * 2, 1, Math.sin(a) * 2)
      D.at(x, y(x, z) - 0.10, z, R() * 6, (b) => b.lod(18, (c) => { const st = c.tint(c.style({ layer: L.bark, color: 0xb4aca0, rust: 0 })), f = c.count, m = 14; for (const [k, e] of [[0, 1.75], [0.10, 1.32], [0.22, 1.08], [h + 0.1, 1]]) for (let j = 0; j <= m; j++) { const a = j / m * 6.2832, g = e * rad(a) * (1 + (e - 1) * 0.5 * Math.sin(a * 5 + n)); c.vert(Math.cos(a) * r * g, k, Math.sin(a) * r * g, Math.cos(a), 0.25 * (e > 1.05), Math.sin(a), a * r, k, st) } for (let i = 0; i < 3; i++) for (let j = 0; j < m; j++) { const a = f + i * (m + 1) + j; c.quadI(a, a + m + 1, a + m + 2, a + 1) } c.sized(f); c.disc(0, h + 0.1, 0, r, m, { color: 0xb8a890, seam: n % 3 ? 1 : 0 }, rad) }, (c) => c.cyl(0, 0, 0, r, h + 0.1, 7, { layer: L.bark, color: 0xb4aca0, bevel: 0 }), 0.4), R.range(-0.08, 0.08), R.range(-0.08, 0.08)) }
    for (let i = 0, n = 0; i < 900 && n < 64; i++) { const [x, z] = round(pick(trees), [0.6, 2.6]); if (!spot(x, z, 0.6)) continue; n++; D.at(x, y(x, z) + 0.02, z, 0, (b) => b.lod(15, (c) => { const a = R() * 6.28; branch(c, [0, 0, 0], [Math.cos(a), 0.10 * R(), Math.sin(a)], R.range(0.3, 0.95), R.range(0.007, 0.016), R, twig, 5) }, null, 0.4)) }
    for (let i = 0, n = 0; i < 2400 && n < 210; i++) { const o = pick(all), [x, z] = round(o, o.h ? [0.7, 1.9] : [0.5, 1.7]); if (!spot(x, z, 0.34)) continue; n++; const tall = R.range(0.16, 0.36), tone = [0xa08a5c, 0x8c7448, 0x7a5a48][n % 3] // dry grass and heather
      D.at(x, y(x, z), z, 0, (b) => b.lod(17, (c) => { const st = c.tint(c.style({ layer: L.card, color: tone, rust: 0 })), f = c.count, m = 9 + Math.floor(R() * 9); for (let k = 0; k < m; k++) { const a = R() * 6.28, l = R.range(0.25, 0.8), h = tall * R.range(0.6, 1.15), px = (R() - 0.5) * 0.16, pz = (R() - 0.5) * 0.16, dx = Math.cos(a), dz = Math.sin(a), w = 0.0045, u = c.vert(px - dz * w, -0.03, pz + dx * w, dx, 0.6, dz, 0, 0, st), v = c.vert(px + dz * w, -0.03, pz - dx * w, dx, 0.6, dz, 0, 0, st), q = c.vert(px + dx * l * h * 0.45 + dz * w, h * 0.7, pz + dz * l * h * 0.45 - dx * w, dx, 0.6, dz, 0, 0, st), p = c.vert(px + dx * l * h * 0.45 - dz * w, h * 0.7, pz + dz * l * h * 0.45 + dx * w, dx, 0.6, dz, 0, 0, st), t = c.vert(px + dx * l * h, h * (1 - l * 0.3), pz + dz * l * h, dx, 0.6, dz, 0, 0, st); c.quadI(u, v, q, p); c.tri(p, q, t); c.quadI(u, p, q, v); c.tri(p, t, q) } c.sized(f) }, null, 0.4)) }
    // young firs: the same on both sides, for they can hide somebody
    K.sprigs = []; const fir = (x, z, s) => { for (const k of x ? [1, -1] : [1]) K.sprigs.push({ x: k * x, y: y(x, z) - 0.05, z, s, yaw: R() * 6.28, v: R() < 0.6 ? 0 : 1, tilt: R.range(-0.05, 0.05) }) }
    for (const o of stones.filter((o) => o.x > 0.5 && o.a > 0.75 && o.a < 1.6 && Math.abs(o.x) > 6)) if (R() < 0.75) { const s = R() < 0.5 ? -1 : 1, c = Math.cos(o.yaw), q = Math.sin(o.yaw), u = s * (o.a + 0.32), v = R.range(-0.4, 0.2) * o.b, x = o.x + u * c + v * q, z = o.z - u * q + v * c; if (!way(x, z)) fir(x, z, R.range(0.55, 0.8)) }
    for (let x = 9; x < 44; x += R.range(2.6, 5.2)) if (Math.abs(x - 32) > 3.4) fir(x, FN - 0.62, R.range(0.6, 0.95)) // along the fence
    if (!VILLAGE) for (let i = 0, n = 0; i < 300 && n < 34; i++) { const x = R.range(1, 45), z = WOODS.n - R.range(0.5, 7); if (near(K.sprigs, x, z, 1.4) || near(trees, x, z, 1)) continue; n++; K.sprigs.push({ x, y: 1.05 + Math.max(0, -47 - z - 7) * 0.17, z, s: R.range(0.8, 1.7), yaw: R() * 6.28, v: n % 2, tilt: 0 }); K.sprigs.push({ x: -x, y: 1.05 + Math.max(0, -47 - z - 7) * 0.17, z, s: R.range(0.8, 1.7), yaw: R() * 6.28, v: (n + 1) % 2, tilt: 0 }) }
  }
  const heightAt = (x, z) => { const d = z - pathZ(x); if (VILLAGE && z < TOWN.wall - 0.3) return 0; if (d < -IN) return RISE * Math.min(1, (-d - IN) / (TOP0 - IN)) * (VILLAGE ? open(x) : 1); for (const [a, b] of RUNS) if (x > a && x < b && d > IN && d < OUT) return RISE * Math.max(0, Math.min(d < TOP0 ? (d - IN) / (TOP0 - IN) : d > TOP1 ? (OUT - d) / (OUT - TOP1) : 1, (x - a) / END, (b - x) / END)); return 0 }
}

/** Draws the wood: two kinds of fir in three levels of detail, one draw each, sorted by distance and only what is in view. */
/** Young firs at their real size (metres tall: 1.5 and 1.2, times s). */
export const YOUNG = { kinds: [[311, { h: 1.9, r: 0.80, foot: 0.06, heavy: 0.80, gaps: 0.04, shape: 0.95, dead: 0, ring: 0.17, full: 1.4 }], [312, { h: 1.4, r: 0.72, foot: 0.05, heavy: 0.95, gaps: 0.08, shape: 1.05, dead: 0, ring: 0.15, full: 1.4 }]], lift: 0, near: [7, 20], tall: 0.75, ball: 1.1, name: 'young fir', key: 'young' }
export function createWoodTrees(list, kit, world, { kinds: which = [KINDS[1], KINDS[2]], lift = LIFT, near: NEAR = [15, 48], tall = 5, ball: size = 6.6, name = 'wood', key = 'woods' } = {}) {
  const group = new THREE.Group(); group.name = key; if (!kit || !list.length) return { group, update() {} }
  const LEVELS = ['mid', 'low', 'far'], view = new THREE.Frustum(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), mat = firMaterial(kit, { world, key: 'woods' })
  const kinds = which.map(([seed, o]) => plan(seed, o)), n = list.length
  const mesh = kinds.map((k) => LEVELS.map((l) => {
    const g = grow(kit, k, l, { snow: 0.92, lean: true }), P = g.attributes.position, U = g.attributes.uv
    if (lift) for (let i = 0; i < P.count; i++) if (U.getX(i) >= 7.9) { const y = P.getY(i); if (y > 0.5) continue; const r = Math.hypot(P.getX(i), P.getZ(i)) || 1, w = (y < 0.01 ? 0.19 : 0.17) / r; P.setXYZ(i, P.getX(i) * Math.min(1, w), y < 0.01 ? -LIFT - 0.1 : y, P.getZ(i) * Math.min(1, w)) } // the foot of the trunk goes down to the ground under the lifted crown
    g.computeBoundingSphere(); const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.receiveShadow = l !== 'far'; m.name = `${name} ${l}`; group.add(m); return m
  }))
  const at = list.map((t) => new THREE.Matrix4().compose(p.set(t.x, t.y + lift * t.s, t.z), q.setFromEuler(e.set(t.tilt, t.yaw, t.tilt)), s.set(t.s * (t.slim ?? 1), t.s, t.s * (t.slim ?? 1)))), ball = list.map((t) => new THREE.Sphere(new THREE.Vector3(t.x, t.y + tall * t.s, t.z), size * t.s)), state = new Int8Array(n).fill(-2)
  return {
    group,
    update(camera) {
      const zoom = camera.fov / 62; camera.updateMatrixWorld(); view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let change = false
      for (let i = 0; i < n; i++) { const b = ball[i], d = Math.hypot(b.center.x - camera.position.x, b.center.z - camera.position.z) * zoom, k = !view.intersectsSphere(b) ? -1 : d < NEAR[0] * (state[i] === 0 ? 1.1 : 1) ? 0 : d < NEAR[1] * (state[i] === 1 ? 1.06 : 1) ? 1 : 2; if (k !== state[i]) { state[i] = k; change = true } }
      if (!change) return; for (const k of mesh) for (const m of k) m.count = 0
      for (let i = 0; i < n; i++) if (state[i] >= 0) { const m = mesh[list[i].v][state[i]]; m.setMatrixAt(m.count++, at[i]) }
      for (const k of mesh) for (const m of k) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true }
    },
  }
}
