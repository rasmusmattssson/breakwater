import * as THREE from 'three'
import { uberMaterial } from './materials.js'
import { hasModel, modelGeometry, modelMaterial } from './hand-model.js'
import { FIT, FIT_POSES } from './hand-holds.js'

// Gloved hands. One organic mesh is taken from a distance field (round cones for bones and muscles, boxes for the
// guards), then skinned to 17 bones so it can take any grip. Hand space: wrist at the origin, fingers along -Z,
// back of the hand +Y, thumb towards -X (right hand). The left hand is the mirror image.

const V3 = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4
const D = Math.PI / 180, X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1)

// knuckle position, segment lengths, radii at the four joints, sideways splay in degrees
const FINGERS = [
  { at: [-0.0305, 0.001, -0.092], len: [0.045, 0.027, 0.021], r: [0.0118, 0.0106, 0.0098, 0.0082], splay: 5 },
  { at: [-0.0095, 0.003, -0.0965], len: [0.049, 0.031, 0.022], r: [0.012, 0.0108, 0.01, 0.0084], splay: 1.5 },
  { at: [0.0115, 0.002, -0.0925], len: [0.045, 0.029, 0.022], r: [0.0114, 0.0104, 0.0096, 0.0081], splay: -2.5 },
  { at: [0.0305, -0.002, -0.083], len: [0.036, 0.022, 0.019], r: [0.0104, 0.0094, 0.0087, 0.0074], splay: -8 },
]
const THUMB = { at: [-0.0235, -0.009, -0.022], len: [0.045, 0.034, 0.027], r: [0.0165, 0.0135, 0.0122, 0.0098], dir: [-0.62, -0.18, -0.76], up: [-0.35, 0.9, 0.1] }
const REST = { curl: [18, 26, 18], thumb: [0, 0, 8, 12] }

// Poses: fingers = [index, middle, ring, little], each [curl at knuckle, middle joint, tip joint, splay], degrees.
// thumb = [lift from palm, sweep across palm, first joint, last joint, roll].
const f = (a, b, c, s = 0) => [a, b, c, s]
/** The average of the holds fitted to these guns. */
const mean = (hold, guns = ['ar', 'smg', 'shotgun', 'sniper', 'pistol']) => { const p = guns.map((g) => FIT[g][hold][4]), m = (get) => get(p[0]).map((_, k) => Math.round(p.reduce((s, x) => s + get(x)[k], 0) / p.length)); return { fingers: [0, 1, 2, 3].map((i) => m((x) => x.fingers[i])), thumb: m((x) => x.thumb) } }
/** Where the hand sits on something it holds, seen from the hold in view.js: a knife lies diagonally across a trained palm, so the blade carries on the line of the forearm. */
const seat = (palm, fingers, back) => { const q = handQuat([fingers[0], fingers[1], -fingers[2]], [back[0], back[1], -back[2]]); return { q, p: new V3(0, -0.0155, -0.06).applyQuaternion(q).negate().add(new V3(palm[0], palm[1], -palm[2])) } }
/** Adds things to a pose that are not joint angles, hidden from the loops that blend angles. */
export const extra = (pose, more) => { for (const k in more) Object.defineProperty(pose, k, { value: more[k] }); return pose }
export const POSES = {
  open: { fingers: [f(8, 12, 8, 4), f(8, 14, 8, 1), f(10, 16, 10, -2), f(12, 18, 12, -6)], thumb: [0, 0, 8, 10, 0] },
  relaxed: { fingers: [f(22, 32, 20, 2), f(28, 38, 24, 0), f(32, 42, 26, -1), f(36, 44, 28, -3)], thumb: [-6, 12, 14, 18, 0] },
  grip: mean('right'),
  trigger: mean('right'),
  guard: mean('left', ['ar', 'shotgun', 'sniper']),
  mag: mean('mag', ['ar', 'smg', 'sniper']),
  pinch: FIT_POSES.pinch,
  fist: extra({ fingers: FIT_POSES.fist.fingers, thumb: FIT_POSES.fist.thumb }, { at: seat(...FIT_POSES.fist.at) }),
  support: FIT.pistol.left[4],
  ball: FIT_POSES.ball,
}

const rad = (a) => a * D
const _e = new THREE.Euler(), _q = new Q(), _q2 = new Q()
/** Local rotation of finger joint j for a pose value. */
function fingerRot(out, i, j, pose) { const p = pose.fingers[i]; return out.setFromEuler(_e.set(-rad(p[j]), j === 0 ? rad(FINGERS[i].splay * 0.4 + p[3]) : 0, 0, 'YXZ')) }
const thumbBase = (() => { const z = new V3(...THUMB.dir).normalize().negate(), x = new V3(...THUMB.up).cross(z).normalize(), y = new V3().crossVectors(z, x); return new Q().setFromRotationMatrix(new M4().makeBasis(x, y, z)) })()
function thumbRot(out, j, pose) {
  const p = pose.thumb
  if (j === 0) return out.copy(thumbBase).multiply(_q2.setFromEuler(_e.set(rad(p[0]), -rad(p[1]), rad(p[4] || 0), 'YXZ')))
  return out.setFromEuler(_e.set(-rad(p[1 + j]), 0, 0))
}
const CODE_REST = { fingers: FINGERS.map((x) => [...REST.curl, x.splay * 0.6]), thumb: [REST.thumb[0], REST.thumb[1], REST.thumb[2], REST.thumb[3], 0] }

/** The Blender hand is modelled half closed, halfway between flat and a fist, so no joint ever bends far from its rest. */
const MODEL_REST = { fingers: FINGERS.map((x) => [36, 46, 28, x.splay * 0.6]), thumb: [-10, 14, 12, 16, 0] }
/** Bones in rest position: [name, parent, local position, local rotation]. 0 forearm, 1 hand, then five chains of three. */
function restBones(RESTPOSE = CODE_REST) {
  const list = [{ parent: -1, p: new V3(), q: new Q() }, { parent: -1, p: new V3(), q: new Q() }]
  for (let i = 0; i < 5; i++) {
    const F = i < 4 ? FINGERS[i] : THUMB
    for (let j = 0; j < 3; j++) list.push({ parent: j ? list.length - 1 : 1, p: j ? new V3(0, 0, -F.len[j - 1]) : new V3(...F.at), q: i < 4 ? fingerRot(new Q(), i, j, RESTPOSE) : thumbRot(new Q(), j, RESTPOSE), len: F.len[j], r0: F.r[j], r1: F.r[j + 1], chain: i, j })
  }
  for (const b of list) { b.w = new M4().compose(b.p, b.q, new V3(1, 1, 1)); if (b.parent >= 0) b.w.premultiply(list[b.parent].w); b.inv = b.w.clone().invert() }
  return list
}

/**
 * Helpers behind the 17 bones: 17..31 turn half as far as finger bones 2..16, 32 sits between forearm and hand,
 * 33 is the upper arm, 34 lies halfway round the elbow. Skin near a joint follows the halfway bone, so it keeps its volume.
 */
const FOREARM = 0.265, ELBOW = 40 * D, UPPER = new V3(0, -Math.sin(ELBOW), Math.cos(ELBOW)), REST_ELBOW = new Q().setFromAxisAngle(X, ELBOW)
function allBones(rest) {
  const b = restBones(rest), add = (parent, p, q) => { const o = { parent, p, q, w: new M4().compose(p, q, new V3(1, 1, 1)) }; if (parent >= 0) o.w.premultiply(b[parent].w); b.push(o) }
  for (let i = 2; i < 17; i++) add(b[i].parent, b[i].p.clone(), b[i].q.clone())
  add(-1, new V3(), new Q()); add(0, new V3(0, 0, FOREARM), REST_ELBOW.clone()); add(0, new V3(0, 0, FOREARM), REST_ELBOW.clone().slerp(new Q(), 0.5))
  return b
}

/** The skeleton as plain numbers, for blender/hands.py (tools/hands/dump.mjs writes it to a file). */
export function skeleton() {
  return { fingers: FINGERS, thumb: THUMB, bones: restBones(MODEL_REST).map((b, i) => ({ i, parent: b.parent, len: b.len || 0, r0: b.r0 || 0, r1: b.r1 || 0, w: b.w.elements.slice() })) }
}

function buildField(bones) {
  const cones = [], boxes = []
  const cone = (a, b, ra, rb, group, bone) => { const d = new V3().subVectors(b, a); cones.push({ ax: a.x, ay: a.y, az: a.z, dx: d.x, dy: d.y, dz: d.z, k: 1 / d.lengthSq(), ra, rb, group, bone }) }
  const v = (x, y, z) => new V3(x, y, z)
  // palm: metacarpals, thumb and little-finger muscle pads, wrist
  FINGERS.forEach((F, i) => cone(v([-0.016, -0.006, 0.006, 0.016][i], 0, -0.006), v(...F.at), 0.0175, [0.0142, 0.0148, 0.0142, 0.013][i], 0, 1))
  cone(v(-0.019, -0.008, -0.014), v(-0.043, -0.012, -0.052), 0.018, 0.0135, 0, 1); cone(v(0.0195, -0.008, -0.01), v(0.029, -0.0075, -0.062), 0.0165, 0.0135, 0, 1)
  cone(v(-0.0105, 0, 0.04), v(-0.0105, 0, -0.004), 0.0205, 0.0195, 0, 1); cone(v(0.0105, 0, 0.04), v(0.0105, 0, -0.004), 0.0205, 0.0195, 0, 1)
  bones.forEach((b, i) => {
    if (i < 2) return
    const a = v(0, 0, 0).applyMatrix4(b.w), e = v(0, 0, -b.len).applyMatrix4(b.w)
    cone(a, e, b.r0, b.r1, 1 + b.chain, i)
    const box = (x, y, z, hx, hy, hz, r, plate) => boxes.push({ inv: new M4().makeTranslation(-x, -y, -z).multiply(b.inv).elements, hx: hx - r, hy: hy - r, hz: hz - r, r, plate, bone: i })
    if (b.chain < 4) { if (b.j === 0) box(0, b.r0 + 0.0018, -b.len * 0.56, 0.0062, 0.003, 0.0105, 0.002, 1); if (b.j === 1) box(0, b.r0 - 0.0002, -b.len * 0.5, 0.0054, 0.0026, 0.0075, 0.0018, 1) } else if (b.j === 1) box(0, b.r0 + 0.0004, -b.len * 0.5, 0.0066, 0.003, 0.0105, 0.002, 1)
  })
  // knuckle guard and strap tab on the back of the hand
  FINGERS.forEach((F, i) => boxes.push({ inv: new M4().makeTranslation(-F.at[0], -(F.at[1] + 0.0138), -(F.at[2] + 0.0035)).elements, hx: 0.0072, hy: 0.0014, hz: 0.0115 - (i === 3 ? 0.002 : 0), r: 0.0034, plate: 1, bone: 1 }))
  boxes.push({ inv: new M4().makeTranslation(-0.004, -0.0202, -0.006).elements, hx: 0.0165, hy: 0.0008, hz: 0.0072, r: 0.002, plate: 2, bone: 1 })
  const res = { d: 0, bone: 1, plate: 0, pd: 1 }
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
  const g = new Float64Array(6)
  /** Distance to the glove. full: also reports the nearest plate. */
  function dist(x, y, z, full) {
    g.fill(1)
    for (const c of cones) {
      const px = x - c.ax, py = y - c.ay, pz = z - c.az, h = Math.min(1, Math.max(0, (px * c.dx + py * c.dy + pz * c.dz) * c.k))
      const qx = px - c.dx * h, qy = py - c.dy * h, qz = pz - c.dz * h, d = Math.sqrt(qx * qx + qy * qy + qz * qz) - (c.ra + (c.rb - c.ra) * h)
      g[c.group] = c.group === 0 ? smin(g[0], d, 0.013) : smin(g[c.group], d, 0.004)
    }
    let d = g[0]; const f = Math.min(g[1], g[2], g[3], g[4]); d = smin(d, f, 0.009); d = smin(d, g[5], 0.012)
    if (full) { res.pd = 1; res.plate = 0 }
    for (const b of boxes) {
      const e = b.inv, X1 = e[0] * x + e[4] * y + e[8] * z + e[12], Y1 = e[1] * x + e[5] * y + e[9] * z + e[13], Z1 = e[2] * x + e[6] * y + e[10] * z + e[14]
      const ax = Math.max(Math.abs(X1) - b.hx, 0), ay = Math.max(Math.abs(Y1) - b.hy, 0), az = Math.max(Math.abs(Z1) - b.hz, 0), q = Math.sqrt(ax * ax + ay * ay + az * az) - b.r
      if (full && q < res.pd) { res.pd = q; res.plate = b.plate }
      d = smin(d, q, 0.0016)
    }
    return (res.d = d)
  }
  return { dist, res, cones }
}

/** Surface nets over a sparse grid. */
function polygonise(dist, min, max, h) {
  const nx = Math.ceil((max.x - min.x) / h) + 1, ny = Math.ceil((max.y - min.y) / h) + 1, nz = Math.ceil((max.z - min.z) / h) + 1
  const val = new Float32Array(nx * ny * nz).fill(1), B = 4, reach = h * B * 0.9
  for (let z = 0; z < nz; z += B) for (let y = 0; y < ny; y += B) for (let x = 0; x < nx; x += B) {
    if (Math.abs(dist(min.x + (x + B / 2) * h, min.y + (y + B / 2) * h, min.z + (z + B / 2) * h)) > reach + 0.004) { const s = dist(min.x + (x + B / 2) * h, min.y + (y + B / 2) * h, min.z + (z + B / 2) * h) < 0 ? -1 : 1; if (s < 0) for (let c = z; c < Math.min(nz, z + B); c++) for (let b = y; b < Math.min(ny, y + B); b++) for (let a = x; a < Math.min(nx, x + B); a++) val[a + nx * (b + ny * c)] = -1; continue }
    for (let c = z; c < Math.min(nz, z + B); c++) for (let b = y; b < Math.min(ny, y + B); b++) for (let a = x; a < Math.min(nx, x + B); a++) val[a + nx * (b + ny * c)] = dist(min.x + a * h, min.y + b * h, min.z + c * h)
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], sy = nx, sz = nx * ny
  const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1]
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = x + sy * y + sz * z; let mask = 0
    for (let c = 0; c < 8; c++) if (val[i + corner[c]] < 0) mask |= 1 << c
    if (mask === 0 || mask === 255) continue
    let n = 0, sx = 0, sY = 0, sZ = 0
    for (const [a, b] of E) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue
      const va = val[i + corner[a]], vb = val[i + corner[b]], t = va / (va - vb)
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sY += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sZ += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++
    }
    id[i] = P.length / 3; P.push(min.x + (x + sx / n) * h, min.y + (y + sY / n) * h, min.z + (z + sZ / n) * h)
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = x + sy * y + sz * z, s = val[i] < 0
    const quad = (a, b, c, d, flip) => { const A = id[a], B2 = id[b], C = id[c], D2 = id[d]; if (A < 0 || B2 < 0 || C < 0 || D2 < 0) return; if (flip) I.push(A, C, B2, A, D2, C); else I.push(A, B2, C, A, C, D2) }
    if (s !== val[i + 1] < 0) quad(i - sy - sz, i - sz, i, i - sy, !s)
    if (s !== val[i + sy] < 0) quad(i - 1 - sz, i - 1, i, i - sz, !s)
    if (s !== val[i + sz] < 0) quad(i - 1 - sy, i - sy, i, i - 1, !s)
  }
  return { P, I }
}

/** The material of both arms. volume: the gun they hold, which shades them. One per gun. */
export const handMaterial = ({ volume }) => (hasModel() ? modelMaterial({ volume }) : uberMaterial({ volume }))

const PALETTE = { plate: new THREE.Color(0x2a2e31), tab: new THREE.Color(0x1f8f8a), sleeve: new THREE.Color(0x46525c), band: new THREE.Color(0x1d6f6c) }
let cache = null
/** Builds the right-hand geometry once and mirrors it for the left. */
export function handGeometry(side) {
  if (!cache) cache = { right: hasModel() ? modelGeometry() : buildHand() }
  if (side === 'right') return cache.right
  if (!cache.left) {
    const g = cache.right.clone(), P = g.attributes.position, N = g.attributes.normal, I = g.index
    for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); N.setX(i, -N.getX(i)) }
    const T = g.attributes.tangent; if (T) for (let i = 0; i < T.count; i++) { T.setX(i, -T.getX(i)); T.setW(i, -T.getW(i)) }
    for (let i = 0; i < I.count; i += 3) { const a = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, a) }
    cache.left = g
  }
  return cache.left
}

function buildHand() {
  const bones = restBones(), { dist, res, cones } = buildField(bones)
  const { P, I } = polygonise(dist, new V3(-0.115, -0.088, -0.202), new V3(0.062, 0.036, 0.036), 0.004)
  const n = P.length / 3, N = [], C = [], M = [], E = [], SI = [], SW = [], e = 0.0009, v = new V3(), c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]
    let gx = dist(x + e, y, z) - dist(x - e, y, z), gy = dist(x, y + e, z) - dist(x, y - e, z), gz = dist(x, y, z + e) - dist(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1
    gx /= l; gy /= l; gz /= l
    // settle exactly on the surface
    const d0 = dist(x, y, z, true), pd = res.pd, plate = res.plate
    x -= gx * d0; y -= gy * d0; z -= gz * d0; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z
    N.push(gx, gy, gz)
    let ao = 1; for (const s of [0.004, 0.009, 0.018]) ao -= Math.max(0, s - dist(x + gx * s, y + gy * s, z + gz * s)) / s * 0.3
    // weights: nearest finger chain plus palm, by distance to each bone's own surface
    const db = new Float32Array(17).fill(1); let best = 1, chain = -1
    for (const k of cones) {
      const px = x - k.ax, py = y - k.ay, pz = z - k.az, h = Math.min(1, Math.max(0, (px * k.dx + py * k.dy + pz * k.dz) * k.k))
      const d = Math.hypot(px - k.dx * h, py - k.dy * h, pz - k.dz * h) - (k.ra + (k.rb - k.ra) * h)
      db[k.bone] = Math.min(db[k.bone], d); if (k.group && d < best) { best = d; chain = k.group - 1 }
    }
    const w = []
    let dm = Math.min(db[1], best)
    for (let b = 1; b < 17; b++) if (b === 1 || Math.floor((b - 2) / 3) === chain) w.push([b, Math.exp(-(db[b] - dm) / 0.0021)])
    w.sort((a, b) => b[1] - a[1]); w.length = 4; let t = 0; for (const q of w) t += q[1]
    // the cuff end follows the forearm a little
    const fa = THREE.MathUtils.smoothstep(z, -0.01, 0.03) * 0.75
    SI.push(...(fa > 0.01 ? [w[0][0], 0, 0, 0] : w.map((q) => q[0]))); SW.push(...(fa > 0.01 ? [1 - fa, fa, 0, 0] : w.map((q) => q[1] / t)))
    // glove zones in one smooth value: 0 knitted back, 0.25 seam, 0.5 leather, 0.75+ moulded guard
    let hgt, tip = 0
    if (db[1] < best) hgt = (y + 0.002) / 0.0145
    else { let k = 2 + chain * 3; for (let j = 1; j < 3; j++) if (db[2 + chain * 3 + j] < db[k]) k = 2 + chain * 3 + j; v.set(x, y, z).applyMatrix4(bones[k].inv); hgt = v.y / bones[k].r0; if ((k - 2) % 3 === 2) tip = THREE.MathUtils.clamp(-v.z / bones[k].len, 0, 1.4) * 0.55 }
    let g = 0.25 - (hgt + 0.2) * 0.2; g = Math.max(g, tip); if (chain === 4 && db[1] > best) g = Math.max(g, 0.32)
    g = Math.min(g, 0.6)
    const pz2 = THREE.MathUtils.clamp(0.75 - pd / 0.0018 * 0.25, 0, 1); if (pz2 > g && gy > -0.2) g = pz2
    c.copy(plate === 2 ? PALETTE.tab : PALETTE.plate); C.push(c.r, c.g, c.b); M.push(Math.max(0.2, ao), 0, 0, 12); E.push(g)
  }
  sleeve(P, N, C, M, E, SI, SW, I)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
  geo.setAttribute('aMat', new THREE.Float32BufferAttribute(M, 4)); geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 1))
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); geo.setIndex(I)
  return geo
}

/** Jacket sleeve: a folded cloth tube with a strapped cuff. */
function sleeve(P, N, C, M, E, SI, SW, I) {
  const nu = 32, nv = 44, z0 = 0.004, z1 = 0.34, S = THREE.MathUtils.smoothstep
  const R = (a, z) => {
    const q = Math.max(0, (z - z0) / (z1 - z0)), base = 0.0302 + 0.022 * Math.pow(q, 0.8)
    const crease = (p) => 1 - 2 * Math.pow(Math.abs(Math.sin(p)), 0.75) // rounded ridges with pinched valleys between them
    const loose = S(z, 0.034, 0.06) * (0.65 + 0.35 * Math.sin(z * 23 + a)), fold = -crease(z * 52 + 1.5 * Math.sin(a + 0.8) + 0.8 * Math.sin(2 * a + 2)) * 0.0021 - crease(z * 37 - 1.9 * Math.sin(a - 1.1) + 1) * 0.0018 + Math.sin(z * 160 + a * 2 + 2 * Math.sin(a)) * 0.0004
    const bunch = Math.exp(-(((z - 0.056) / 0.013) ** 2)) * 0.0052 * (0.8 + 0.2 * Math.sin(a * 5))
    const cuff = S(z, 0.004, 0.0075) * (1 - S(z, 0.031, 0.0345)) * 0.0018, strap = S(z, 0.0125, 0.0135) * (1 - S(z, 0.0245, 0.0255)) * 0.0014
    const seam = -0.0012 * Math.exp(-(((a - 4.2) / 0.05) ** 2)) * loose
    return base + fold * loose + bunch + cuff + strap + seam
  }
  const at = (a, z, o) => { const r = R(a, z); return o.set(Math.cos(a) * r * 1.08, Math.sin(a) * r * 0.94, z) }
  const p = new V3(), a1 = new V3(), a2 = new V3(), b1 = new V3(), b2 = new V3(), first = P.length / 3
  for (let j = 0; j <= nv; j++) {
    const z = j < 2 ? z0 + j * 0.0015 : z0 + 0.0015 + (z1 - z0) * Math.pow((j - 1) / (nv - 1), 1.35)
    for (let i = 0; i <= nu; i++) {
      const a = i / nu * Math.PI * 2; at(a, z, p); if (j === 0) p.x *= 0.86, p.y *= 0.86, p.z += 0.002
      at(a + 0.01, z, a1); at(a - 0.01, z, a2); at(a, z + 0.0006, b1); at(a, z - 0.0006, b2); a1.sub(a2).cross(b1.sub(b2)).normalize(); if (j === 0) a1.lerp(new V3(0, 0, -1), 0.6).normalize()
      P.push(p.x, p.y, p.z); N.push(a1.x, a1.y, a1.z)
      const k = z > 0.0125 && z < 0.0255 ? PALETTE.plate : z > 0.112 && z < 0.124 ? PALETTE.band : PALETTE.sleeve
      const dip = THREE.MathUtils.clamp((R(a, z + 0.006) + R(a, z - 0.006)) / 2 - R(a, z), 0, 0.004) / 0.004
      C.push(k.r, k.g, k.b); M.push(0.86, 0, 0, 9); E.push(1 - dip * 0.7)
      const h = (1 - S(z, 0.012, 0.075)) * 0.55; SI.push(0, 1, 0, 0); SW.push(1 - h, h, 0, 0)
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, b, d, a, d, c) }
}

const _p = new V3(), _s = new V3(), _d = new V3(), _u = new V3(), _m = new M4(), _x = new V3(), _hz = new V3()
/** The Blender hand bends a little behind the strap, where the fur covers it, and never further than a wrist can. */
const WRIST = 0.018, MAX_BEND = 54 * D
/** One arm: skinned mesh plus the bones that pose it. */
const _tq = new Q(), _tq2 = new Q(), _tp = new V3(), _te = new V3()
export class Arm {
  constructor(side, material) {
    this.side = side; this.sign = side === 'left' ? -1 : 1
    const rest = allBones(hasModel() ? MODEL_REST : CODE_REST), bones = rest.map((r) => { const b = new THREE.Bone(); b.position.copy(r.p); b.quaternion.copy(r.q); this.mirror(b); return b })
    rest.forEach((r, i) => { if (r.parent >= 0) bones[r.parent].add(bones[i]) })
    this.bones = bones; this.forearm = bones[0]; this.hand = bones[1]; this.wrist = bones[32]; this.upper = bones[33]; this.elbow = bones[34]; this.rest = bones.map((b) => b.quaternion.clone())
    this.mesh = new THREE.SkinnedMesh(handGeometry(side), material); this.mesh.frustumCulled = false; this.mesh.name = `${side}-arm`
    this.group = new THREE.Group(); this.group.add(this.mesh, ...bones.filter((b) => !b.parent)); this.group.updateMatrixWorld(true)
    this.mesh.bind(new THREE.Skeleton(bones), new M4())
    this.pose = { fingers: FINGERS.map(() => [0, 0, 0, 0]), thumb: [0, 0, 0, 0, 0] }
    this.setPose(POSES.relaxed, POSES.relaxed, 0)
  }
  mirror(o) { if (this.sign < 0) { o.position.x *= -1; o.quaternion.y *= -1; o.quaternion.z *= -1 } return o }
  /** Blends two poses. squeeze: extra curl on the index finger, for the trigger. */
  setPose(a, b, t, squeeze = 0) {
    const P = this.pose
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) P.fingers[i][j] = a.fingers[i][j] + (b.fingers[i][j] - a.fingers[i][j]) * t
    for (let j = 0; j < 5; j++) P.thumb[j] = a.thumb[j] + (b.thumb[j] - a.thumb[j]) * t
    this.a = a; this.b = b; this.t = t
    if (squeeze) { P.fingers[0][1] += 13 * squeeze; P.fingers[0][2] += 9 * squeeze }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      const b1 = this.bones[2 + i * 3 + j]
      if (i < 4) fingerRot(b1.quaternion, i, j, P); else thumbRot(b1.quaternion, j, P)
      if (this.sign < 0) { b1.quaternion.y *= -1; b1.quaternion.z *= -1 }
      this.bones[17 + i * 3 + j].quaternion.slerpQuaternions(this.rest[2 + i * 3 + j], b1.quaternion, 0.5)
    }
  }
  /** Places the wrist and swings the forearm towards an elbow point (both in view space). */
  place(pos, quat, elbow) {
    const { a, b, t } = this
    if (a.at || b.at) { // left hand only: the knife
      _tq.identity(); _tp.set(0, 0, 0); if (a.at) { _tq.copy(a.at.q); _tp.copy(a.at.p) } if (b.at) { _tq.slerp(b.at.q, t); _tp.lerp(b.at.p, t) } else { _tq.slerp(_tq2.identity(), t); _tp.multiplyScalar(1 - t) }
      pos = _tp.applyQuaternion(quat).add(pos); quat = _tq.premultiply(quat)
    }
    if (a.elbow || b.elbow) { _te.copy(a.elbow || elbow).lerp(b.elbow || elbow, t); elbow = _te }
    this.hand.position.copy(pos); this.hand.quaternion.copy(quat)
    _d.subVectors(elbow, pos).normalize()                       // forearm +Z runs to the elbow
    _u.copy(Y).applyQuaternion(quat); _hz.copy(Z).applyQuaternion(quat)
    _d.lerp(_hz, 0.12).normalize(); const bend = _d.angleTo(_hz), model = hasModel(); if (model && bend > MAX_BEND) _d.lerpVectors(_hz, _d, Math.sin(MAX_BEND) / (Math.sin(MAX_BEND) + Math.sin(bend - MAX_BEND))).normalize()
    _x.crossVectors(_u, _d).normalize(); _u.crossVectors(_d, _x)
    this.forearm.position.copy(pos); this.forearm.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _u, _d))
    this.wrist.position.copy(pos); this.wrist.quaternion.slerpQuaternions(this.forearm.quaternion, quat, 0.5)
    if (model) { _hz.multiplyScalar(WRIST); this.forearm.position.add(_hz).addScaledVector(_d, -WRIST); this.wrist.position.add(_hz).sub(_s.set(0, 0, WRIST).applyQuaternion(this.wrist.quaternion)) }
    // the upper arm runs from the elbow to a shoulder beside and below the eye
    _p.copy(_d).multiplyScalar(-FOREARM).sub(pos).add(_s.set(this.sign * 0.2, -0.22, 0.1)).normalize().applyQuaternion(_q.copy(this.forearm.quaternion).invert())
    this.upper.quaternion.setFromUnitVectors(UPPER, _p).multiply(REST_ELBOW); this.elbow.quaternion.identity().slerp(this.upper.quaternion, 0.5)
  }
}

/** Rotation from the direction the fingers point and the direction the back of the hand faces. */
export function handQuat(fingers, back) {
  const z = new V3(...fingers).normalize().negate(), x = new V3(...back).cross(z).normalize(), y = new V3().crossVectors(z, x)
  return new Q().setFromRotationMatrix(new M4().makeBasis(x, y, z))
}
