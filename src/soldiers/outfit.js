import * as THREE from 'three'
import { Builder, smooth, mix, noise3, ridge } from './builder.js'
import { B, BONES, BIND, ARM_U, ARM_F, LEN, GRIP } from './rig.js'

// The soldier himself: body, clothes and kit, merged into one geometry of about ten thousand triangles.
// Built standing in the bind pose, facing -Z, +X is his right.

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const SWAP = BONES.map((n) => B[n.endsWith('R') ? n.slice(0, -1) + 'L' : n.endsWith('L') ? n.slice(0, -1) + 'R' : n])
// detail texture layers, see textures.js
export const L = { cloth: 0, web: 1, knit: 2, rubber: 3, nylon: 4 }

// The Christmas teams. Blue = the North Pole Guard, red = the Naughty List.
//   cloth  jacket and sleeves      legs  trousers      fur  white trim on cuffs, hood, hem, hats      knit / knit2  wool and its pattern
//   mark   bright team colour (arm bands, patches, scarf)      glove, strap, gear  gloves, webbing and kit
export const PALETTE = {
  blue: {
    cloth: '#28609f', legs: '#2f4d72', fur: '#eef3f7', knit: '#1d5596', knit2: '#eaf1f6', gear: '#276872', gear2: '#20515f', helmet: '#3c79b4', glove: '#22424f', boot: '#5b4a3c', toe: '#46392f', sole: '#24282c', pad: '#2f4a5c',
    mask: '#2b6f86', skin: '#c08f76', mark: '#1fd6c6', mark2: '#13a79f', metal: '#3a4248', lens: '#16242c', strap: '#24505c', mag: '#2e343a', gold: '#d9a441',
    parka: '#2a66a8', hat: '#2263ad', bauble1: '#d9a441', bauble2: '#1fb9b0', bauble3: '#c9d6e2', cane1: '#c8202a', cane2: '#f4f1ec',
  },
  red: {
    cloth: '#ab2127', legs: '#4e4a53', fur: '#f4efe8', knit: '#a81d25', knit2: '#f3ece2', gear: '#4d4a52', gear2: '#3d3a41', helmet: '#8d2428', glove: '#35323a', boot: '#3f3532', toe: '#2f2826', sole: '#221f1f', pad: '#3a373d',
    mask: '#6e2a2d', skin: '#b98a70', mark: '#f23a28', mark2: '#c02a1e', metal: '#38363a', lens: '#2a1412', strap: '#433f47', mag: '#2f2d32', gold: '#d9a441',
    parka: '#b01c24', hat: '#b8141f', bauble1: '#d9a441', bauble2: '#d42a22', bauble3: '#2f8a4a', cane1: '#c8202a', cane2: '#f4f1ec',
  },
}

/** The marksman in white: the same for both teams, but for the wool over the nose and the bands round the arms. */
const SNOW = { cloth: '#dfe4e8', legs: '#cdd3d8', fur: '#e9edf0', gear: '#a9b0b5', gear2: '#8f979d', glove: '#9aa1a6', boot: '#8b857c', toe: '#746e66', sole: '#2a2c2e', pad: '#8d959b', metal: '#4a5054', strap: '#8c8678', mag: '#3a4045', parka: '#dde2e6', cape: '#ffffff', strip: '#ffffff' }
export const WHITE = { blue: { ...PALETTE.blue, ...SNOW, wrap: '#2f6fae', tie: '#19c2d6' }, red: { ...PALETTE.red, ...SNOW, wrap: '#b3262c', tie: '#f0342a' } }

// --- skin weights ---
const wTorso = (x, y, z) => {
  const s = smooth(1.0, 1.12, y), c = smooth(1.14, 1.27, y), n = smooth(1.455, 1.5, y), r = Math.abs(x)
  const cl = 0.65 * smooth(0.1, 0.18, r) * smooth(1.3, 1.42, y) * (1 - n)
  return [[B.hips, (1 - s)], [B.spine, s * (1 - c)], [B.chest, s * c * (1 - n) * (1 - cl)], [n > 0.01 ? B.neck : x > 0 ? B.clavR : B.clavL, n > 0.01 ? n : s * c * cl]]
}
const wVest = (x, y) => { const c = smooth(1.08, 1.2, y); return [[B.spine, 1 - c], [B.chest, c]] }
const along = (x, y, z, from, dir) => (x - from.x) * dir.x + (y - from.y) * dir.y + (z - from.z) * dir.z
const wSleeve = (x, y, z) => {
  const s = along(x, y, z, BIND[B.armR], ARM_U), e = along(x, y, z, BIND[B.foreR], ARM_F)
  const a = smooth(-0.035, 0.065, s), f = smooth(-0.045, 0.045, (e + s - LEN.upper) / 2), t = smooth(0.05, 0.2, e)
  return [[B.clavR, 1 - a], [B.armR, a * (1 - f)], [B.foreR, a * f * (1 - t)], [B.twistR, a * f * t]]
}
const wLeg = (x, y) => { const t = 1 - smooth(0.83, 0.97, y), k = 1 - smooth(0.435, 0.56, y); return [[B.hips, 1 - t], [B.thighR, t * (1 - k)], [B.shinR, t * k]] }
const wSeat = (x, y) => { const t = (1 - smooth(0.82, 0.95, y)) * 0.75, sp = smooth(1.01, 1.12, y); const r = smooth(-0.05, 0.05, x); return [[B.hips, (1 - t) * (1 - sp)], [B.spine, sp], [B.thighR, t * r], [B.thighL, t * (1 - r)]] }
const wBoot = (x, y, z) => { const f = 1 - smooth(0.085, 0.175, y), t = smooth(-0.075, -0.135, z); return [[B.shinR, 1 - f], [B.footR, f * (1 - t)], [B.toeR, f * t]] }
const wPad = () => [[B.thighR, 0.42], [B.shinR, 0.58]]

// --- torso surface, shared by the jacket and everything strapped to it ---
const TORSO = [ // y, side, front, back, centre z, power
  [1.0, 0.160, 0.110, 0.108, 0.004, 2.3], [1.06, 0.153, 0.110, 0.100, 0.004, 2.3], [1.13, 0.153, 0.112, 0.098, 0.004, 2.3], [1.2, 0.163, 0.120, 0.106, 0.004, 2.4],
  [1.28, 0.175, 0.127, 0.117, 0.005, 2.5], [1.345, 0.180, 0.126, 0.124, 0.006, 2.5], [1.4, 0.176, 0.114, 0.122, 0.008, 2.4], [1.44, 0.158, 0.095, 0.110, 0.010, 2.2],
  [1.47, 0.120, 0.078, 0.092, 0.012, 2.0], [1.497, 0.075, 0.068, 0.076, 0.012, 2.0],
]
function torsoAt(y) {
  let i = 0; while (i < TORSO.length - 2 && y > TORSO[i + 1][0]) i++
  const a = TORSO[i], b = TORSO[i + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), u = t * t * (3 - 2 * t) * 0.5 + t * 0.5
  return a.map((v, k) => mix(v, b[k], u))
}
/** Point on the torso at height y and angle a (0 front, + towards the soldier's right), pushed out by off. */
function onTorso(y, a, off = 0, power) {
  const [, s, f, b, cz, p] = torsoAt(y), e = 2 / (power || p), sn = Math.sin(a), cs = Math.cos(a)
  const x = Math.sign(sn) * Math.abs(sn) ** e * (s + off), z = -Math.sign(cs) * Math.abs(cs) ** e * ((cs > 0 ? f : b) + off) + cz
  return V(x, y, z)
}
/** Matrix for a box sitting on the torso: local +Z points out, +Y up. */
function seat(y, a, off = 0, tilt = 0) {
  const p = onTorso(y, a, off), q = onTorso(y, a + 0.05, off), r = onTorso(y, a - 0.05, off), t = q.sub(r).setY(0).normalize()
  const out = V(-t.z, 0, t.x); if (out.dot(V(p.x, 0, p.z)) < 0) out.negate()
  const up = V(0, 1, 0), x = up.clone().cross(out)
  return new THREE.Matrix4().makeBasis(x, up, out).setPosition(p).multiply(new THREE.Matrix4().makeRotationX(tilt))
}
const HELMET = { c: [0, 1.652, 0.008], side: 0.124, front: 0.146, back: 0.143, h: 0.16 }
function onHelmet(y, a, off = 0) {
  const { c, side, front, back, h } = HELMET, t = (y - c[1]) / (h + off)
  const k = t > 0 ? Math.max(0, 1 - Math.abs(t) ** 2.35) ** (1 / 2.35) : 1 + 0.1 * -t * 0.5
  return V(Math.sin(a) * (side + off) * k, y, -Math.cos(a) * ((Math.cos(a) > 0 ? front : back) + off) * k + c[2])
}

export const VARIANTS = {
  blue: [
    { head: 'highcut', eyes: 'glasses', headset: true, pouches: 'triple', pack: 'hydro', radio: 'L', pads: true, bulk: 1.0, sleeves: 'full' },
    { head: 'highcut', eyes: 'goggles', headset: true, pouches: 'double', pack: 'none', radio: 'back', pads: true, bulk: 1.05, sleeves: 'full' },
    { head: 'highcut', eyes: 'glasses', up: 'goggles', headset: false, pouches: 'triple', pack: 'assault', radio: 'L', pads: true, bulk: 0.96, sleeves: 'full' },
    { head: 'cap', eyes: 'glasses', headset: true, pouches: 'double', pack: 'hydro', radio: 'back', pads: true, bulk: 1.0, sleeves: 'full' },
  ],
  red: [
    { head: 'covered', eyes: 'goggles', scarf: true, pouches: 'triple', pack: 'none', radio: 'R', pads: true, bulk: 1.04, sleeves: 'full' },
    { head: 'covered', eyes: 'glasses', up: 'goggles', scarf: true, pouches: 'chest', pack: 'assault', radio: 'L', pads: true, bulk: 1.0, sleeves: 'full' },
    { head: 'boonie', eyes: 'glasses', scarf: true, pouches: 'chest', pack: 'roll', radio: 'R', pads: false, bulk: 0.98, sleeves: 'full' },
    { head: 'beanie', eyes: 'goggles', scarf: false, headset: true, pouches: 'double', pack: 'hydro', radio: 'L', pads: true, bulk: 1.06, sleeves: 'full' },
  ],
}

export function buildSoldier(team, index = 0) {
  const o = VARIANTS[team][index % 4], C = PALETTE[team], b = new Builder(), seed = index * 7.3 + (team === 'red' ? 40 : 0)
  const cloth = { camo: 1, rough: 0.93, layer: L.cloth, bump: 1 }, gear = { rough: 0.86, layer: L.nylon, bump: 0.8 }, web = { rough: 0.86, layer: L.web, bump: 1 }
  const plastic = { rough: 0.55, layer: L.rubber, bump: 0.35 }, rubber = { rough: 0.72, layer: L.rubber, bump: 0.6 }
  const K = o.bulk

  // ---------- legs, right then mirrored ----------
  let m = b.mark()
  b.style(C.legs, cloth).skin(wLeg); b.uvo = [seed, 0]
  const legFold = (t, a, p) => {
    const knee = Math.exp(-(((p.y - 0.5) / 0.09) ** 2)), low = smooth(0.42, 0.28, p.y), top = smooth(0.74, 0.92, p.y)
    const drape = ridge(p.x * 11 + seed, p.y * 4.5, p.z * 11) - 0.55, pinch = ridge(p.x * 7, p.y * 21 + seed, p.z * 7) - 0.55
    return 1 + drape * 0.05 + pinch * (0.05 + knee * 0.07 * (Math.cos(a) < 0.3 ? 1 : 0.4) + low * 0.10 + top * 0.03)
  }
  const k = (r) => r * K
  b.tube([
    [0.080, 0.965, 0.008, k(0.080), 0.090, 0.100], [0.090, 0.90, 0.006, k(0.092), 0.102, 0.112], [0.096, 0.82, 0.003, k(0.091), 0.101, 0.106], [0.100, 0.74, 0.0, k(0.084), 0.094, 0.095],
    [0.102, 0.66, -0.002, k(0.077), 0.085, 0.084], [0.104, 0.58, -0.004, k(0.071), 0.078, 0.075], [0.106, 0.52, -0.004, k(0.068), 0.074, 0.068], [0.107, 0.46, -0.002, k(0.066), 0.068, 0.068],
    [0.109, 0.39, 0.004, k(0.068), 0.063, 0.077], [0.111, 0.32, 0.011, k(0.071), 0.065, 0.082], [0.112, 0.27, 0.016, k(0.072), 0.068, 0.078], [0.113, 0.245, 0.018, 0.060, 0.058, 0.066], [0.113, 0.236, 0.018, 0.045, 0.045, 0.05],
  ], { rings: 24, seg: 14, radial: legFold })
  // cargo pocket
  b.style(C.legs, { ...cloth, bump: 0.8 }).skin(B.thighR)
  b.box([0.115, 0.16, 0.034], { at: [0.182 * K, 0.72, 0.004], rot: [0, Math.PI / 2, -0.06], bevel: 0.014 }).box([0.12, 0.045, 0.036], { at: [0.186 * K, 0.79, 0.004], rot: [0, Math.PI / 2, -0.06], bevel: 0.01 })

  // boots
  b.style(C.boot, { rough: 0.8, layer: L.rubber, bump: 0.8 }).skin(wBoot)
  b.tube([[0.113, 0.275, 0.018, 0.053, 0.053, 0.058], [0.113, 0.22, 0.019, 0.050, 0.050, 0.056], [0.114, 0.16, 0.021, 0.045, 0.049, 0.052], [0.115, 0.115, 0.021, 0.043, 0.056, 0.052], [0.115, 0.07, 0.018, 0.042, 0.06, 0.056]], { rings: 6, seg: 12, radial: (t, a, p) => 1 + 0.05 * (ridge(p.x * 8, p.y * 26, p.z * 8) - 0.5) * smooth(0.26, 0.2, p.y) })
  b.tube([
    [0.114, 0.056, 0.080, 0.026, 0.036, 0.03], [0.114, 0.055, 0.066, 0.037, 0.058, 0.03], [0.115, 0.055, 0.03, 0.041, 0.075, 0.03], [0.116, 0.052, -0.02, 0.042, 0.066, 0.03], [0.118, 0.048, -0.07, 0.046, 0.046, 0.028],
    [0.120, 0.042, -0.115, 0.050, 0.034, 0.022], [0.120, 0.038, -0.155, 0.047, 0.029, 0.018], [0.118, 0.035, -0.185, 0.036, 0.022, 0.015], [0.117, 0.033, -0.2, 0.018, 0.012, 0.01],
  ], { rings: 10, seg: 12, front: [0, 1, 0], cap0: 0.006, cap1: 0.004, paint: (t, a, p) => (p.z < -0.140 || (p.z > 0.052 && p.y < 0.09) ? C.toe : null) })
  // toe cap, laces, sole
  b.style(C.sole, rubber)
  const half = [[0.0, 0.092], [0.026, 0.084], [0.041, 0.055], [0.043, 0.02], [0.041, -0.03], [0.047, -0.075], [0.053, -0.115], [0.050, -0.155], [0.036, -0.19], [0.014, -0.209]]
  b.sole([...half, ...[[-0.012, -0.207], [-0.032, -0.188], [-0.044, -0.152], [-0.046, -0.112], [-0.042, -0.07], [-0.038, -0.025], [-0.041, 0.02], [-0.039, 0.055], [-0.025, 0.084]]].map(([x, z]) => [x + 0.116, z]), 0, 0.032)
  b.style(C.strap, gear)
  for (let i = 0; i < 5; i++) { // laces lie on the shaft
    const y = 0.112 + i * 0.027, t = Math.max(0, (y - 0.115) / 0.105), rs = mix(0.044, 0.050, t), rf = mix(0.058, 0.0505, t)
    b.strap([-0.75, -0.3, 0.3, 0.75].map((q) => { const n = V(Math.sin(q), i ? 0.05 : 0.5, -Math.cos(q)).normalize(); return [0.1145 + Math.sin(q) * (rs + 0.001), y + q * (i % 2 ? 0.010 : -0.010), 0.020 - Math.cos(q) * (rf + 0.001) - (i ? 0 : 0.006), n.x, n.y, n.z] }), 0.008, 0.004)
  }

  // knee pads
  if (o.pads) {
    b.skin(wPad).style(C.pad, plastic)
    b.panel((u, v, off) => { const a = (u - 0.5) * 2.15, y = mix(0.435, 0.572, v), r = 0.077 * K; return V(0.106 + Math.sin(a) * (r + off), y, -0.002 - Math.cos(a) * (r + 0.004 + off)) }, { nu: 5, nv: 4, off: 0.020, dome: 0.010, round: 0.8, size: [0.16, 0.14] })
    b.style(C.strap, gear).skin(wLeg)
    for (const y of [0.462, 0.545]) b.tube([[0.106, y - 0.011, -0.003, 0.075 * K, 0.080 * K, 0.076 * K], [0.106, y + 0.011, -0.003, 0.075 * K, 0.080 * K, 0.076 * K]], { rings: 2, seg: 12 })
  }

  // ---------- right sleeve ----------
  b.style(C.cloth, cloth).skin(wSleeve); b.uvo = [seed + 0.4, 0.3]
  const S = BIND[B.armR], E = BIND[B.foreR], armKeys = []
  const ring = (s, r, r2) => { const p = s <= LEN.upper ? S.clone().addScaledVector(ARM_U, s) : E.clone().addScaledVector(ARM_F, s - LEN.upper); armKeys.push([p.x, p.y, p.z, r * K, r2 * K, r2 * K]) }
  armKeys.push([0.105, 1.432, 0.012, 0.060, 0.066, 0.070], [0.150, 1.424, 0.013, 0.066 * K, 0.070, 0.072])
  for (const [s, r, r2] of [[0.012, 0.070, 0.073], [0.06, 0.068, 0.071], [0.11, 0.062, 0.065], [0.17, 0.057, 0.060], [0.23, 0.054, 0.056], [0.285, 0.053, 0.054], [0.335, 0.053, 0.055], [0.39, 0.050, 0.052], [0.45, 0.045, 0.046], [0.50, 0.040, 0.041], [0.525, 0.038, 0.039]]) ring(s, r, r2)
  const sleeveFold = (t, a, p) => {
    const e = Math.exp(-(((t - 0.52) / 0.13) ** 2)), cuff = smooth(0.8, 0.95, t)
    return 1 + (ridge(p.x * 13 + seed, p.y * 9, p.z * 13) - 0.55) * 0.07 + (ridge(p.x * 9 + p.z * 14, p.y * 22, seed) - 0.55) * (0.05 + e * 0.12 + cuff * 0.06)
  }
  b.tube(armKeys, { rings: 22, seg: 13, front: [0.55, 0.62, -0.5], radial: sleeveFold })
  // team band: the main thing you read at distance
  const armTube = (s0, s1, r0, r1, n = 2, seg = 13) => { const q = []; for (let i = 0; i < n; i++) { const s = mix(s0, s1, i / (n - 1)), r = mix(r0, r1, i / (n - 1)), p = s <= LEN.upper ? S.clone().addScaledVector(ARM_U, s) : E.clone().addScaledVector(ARM_F, s - LEN.upper); q.push([p.x, p.y, p.z, r, r * 1.04, r * 1.04]) } b.tube(q, { seg, front: [0.55, 0.62, -0.5] }) }
  b.style(C.mark, { rough: 0.8, layer: L.nylon, bump: 0.7 }); armTube(0.066, 0.158, 0.0735 * K, 0.0655 * K, 3)
  b.style(C.mark2, { rough: 0.8, layer: L.nylon, bump: 0.7 }); armTube(0.062, 0.071, 0.0745 * K, 0.0742 * K); armTube(0.153, 0.162, 0.0672 * K, 0.0665 * K)
  // elbow pad
  b.style(C.pad, plastic).skin(wSleeve)
  { const out = V(0.6, -0.25, 0.75), ax = ARM_U.clone().add(ARM_F).normalize(); out.addScaledVector(ax, -out.dot(ax)).normalize(); const sd = V().crossVectors(ax, out)
    b.panel((u, v, off) => { const a = (u - 0.5) * 2.0, h = (v - 0.5) * 0.105, w = Math.cos(a), p = E.clone().addScaledVector(h < 0 ? ARM_U : ARM_F, h); return p.addScaledVector(out, w * (0.054 * K + off)).addScaledVector(sd, Math.sin(a) * (0.054 * K + off)) }, { nu: 5, nv: 4, off: 0.012, dome: 0.005, round: 0.8, size: [0.10, 0.10] }) }
  b.mirrorSince(m, SWAP); b.uvo = [0, 0]

  // ---------- seat, jacket, belt ----------
  b.style(C.legs, cloth).skin(wSeat); b.uvo = [seed + 0.7, 0.1]
  b.tube([[0, 0.800, 0.006, 0.03, 0.045, 0.05], [0, 0.812, 0.006, 0.075, 0.070, 0.078], [0, 0.845, 0.006, 0.135 * K, 0.094, 0.112, 2.3], [0, 0.90, 0.006, 0.170 * K, 0.108, 0.130, 2.4], [0, 0.96, 0.005, 0.172 * K, 0.112, 0.128, 2.4], [0, 1.01, 0.004, 0.164 * K, 0.112, 0.114, 2.3], [0, 1.05, 0.004, 0.157 * K, 0.112, 0.104, 2.3]],
    { rings: 9, seg: 22, cap0: 0.004, radial: (t, a, p) => 1 + (ridge(p.x * 8 + seed, p.y * 16, p.z * 8) - 0.55) * 0.05 })
  b.skin(wTorso); b.uvo = [seed + 0.2, 0.6]
  b.tube(TORSO.map(([y, s, f, bk, cz, p]) => [0, y, cz, s, f, bk, p]), { rings: 13, seg: 20, radial: (t, a, p) => 1 + (ridge(p.x * 9 + seed, p.y * 13, p.z * 9) - 0.55) * 0.045 * (1 - smooth(0.7, 0.95, t)) })
  b.uvo = [0, 0]
  b.style(C.strap, web).skin(B.hips)
  const belt = 0.170 * K
  b.tube([[0, 1.005, 0.004, belt, 0.124, 0.128, 2.4], [0, 1.012, 0.004, belt + 0.006, 0.129, 0.132, 2.4], [0, 1.044, 0.004, belt + 0.004, 0.128, 0.127, 2.4], [0, 1.051, 0.004, belt - 0.004, 0.122, 0.121, 2.4]], { seg: 24 })
  b.style(C.metal, { rough: 0.45, metal: 0.4, layer: L.rubber, bump: 0.3 }); b.box([0.05, 0.036, 0.014], { at: [0, 1.028, -0.132], bevel: 0.004 })

  // ---------- plate carrier ----------
  const plate = (y, a, off, front) => { // flattened torso section: plates are flat
    const p = onTorso(y, a, off, 3.2); const zf = front ? -(front + off) : 0
    if (front) p.z = mix(p.z, zf, 0.55); return p
  }
  b.skin(wVest).style(C.gear, web)
  const vt = 1.405, vb = 1.105
  b.panel((u, v, off) => { const a = (u - 0.5) * 2 * mix(0.98, 0.66, smooth(0.6, 1, v)), y = mix(vb, vt, v); const p = onTorso(y, a, 0.004 + off, 3.4); p.z = mix(p.z, -0.128 - off, 0.6 * (1 - Math.abs(u - 0.5))); return p }, { nu: 7, nv: 6, off: 0.030, size: [0.29, 0.31], round: 0.25 })
  b.panel((u, v, off) => { const a = Math.PI + (u - 0.5) * 2 * mix(0.98, 0.68, smooth(0.6, 1, v)), y = mix(vb, vt + 0.025, v); const p = onTorso(y, a, 0.004 + off, 3.4); p.z = mix(p.z, 0.128 + off, 0.6 * (1 - Math.abs(u - 0.5))); return p }, { nu: 7, nv: 6, off: 0.032, size: [0.29, 0.33], round: 0.25 })
  // cummerbund
  for (const s of [1, -1]) b.panel((u, v, off) => onTorso(mix(1.112, 1.262, v), s * mix(0.80, 2.34, u), 0.004 + off, 2.8), { nu: 6, nv: 2, off: 0.018, size: [0.3, 0.15] })
  // shoulder straps with pads
  b.style(C.gear2, gear).skin((x, y, z) => { const c = 0.25 * smooth(1.42, 1.47, y); return [[B.chest, 1 - c], [x > 0 ? B.clavR : B.clavL, c]] })
  for (const s of [1, -1]) b.strap([
    [s * 0.088, 1.375, -0.156, 0, 0, -1], [s * 0.092, 1.410, -0.136, 0, 0.35, -1], [s * 0.100, 1.443, -0.094, 0, 0.8, -0.6], [s * 0.106, 1.468, -0.044, s * 0.25, 1, -0.2], [s * 0.108, 1.474, 0.012, s * 0.25, 1, 0.1], [s * 0.105, 1.463, 0.066, s * 0.2, 0.8, 0.6], [s * 0.098, 1.435, 0.116, 0, 0.45, 1], [s * 0.092, 1.40, 0.148, 0, 0.1, 1],
  ], 0.066, 0.017)

  // ---------- pouches ----------
  b.skin(wVest)
  const boxOn = (y, a, off, size, opt = {}) => b.box(size, { matrix: seat(y, a, off, opt.tilt || 0), bevel: 0.008, ...opt, at: opt.at || [0, 0, size[2] / 2] })
  const front = (x, y, z, size, opt = {}) => b.box(size, { at: [x, y, z - size[2] / 2], bevel: 0.008, ...opt })
  const zf = -0.158
  const mag = (x, y, z) => { b.style(C.mag, plastic); front(x, y, z, [0.054, 0.07, 0.022], { bevel: 0.004, rot: [0.05, 0, 0] }) }
  if (o.pouches === 'triple') for (const x of [-0.084, 0, 0.084]) {
    mag(x, 1.262, zf - 0.008); b.style(C.gear, web); front(x, 1.182, zf, [0.077, 0.135, 0.036], { taper: [1.04, 0.95], bevel: 0.009 })
    b.style(C.gear2, gear); front(x, 1.236, zf - 0.004, [0.03, 0.055, 0.038], { bevel: 0.004 })
  }
  if (o.pouches === 'double') {
    for (const x of [-0.045, 0.045]) { mag(x, 1.258, zf - 0.010); b.style(C.gear, web); front(x, 1.178, zf, [0.082, 0.135, 0.046], { bevel: 0.01 }); b.style(C.gear2, gear); front(x, 1.232, zf - 0.006, [0.03, 0.055, 0.044], { bevel: 0.004 }) }
    b.style(C.gear2, gear); front(-0.122, 1.18, zf + 0.022, [0.05, 0.12, 0.034]); front(0.122, 1.19, zf + 0.022, [0.048, 0.1, 0.034])
  }
  if (o.pouches === 'chest') { // low chest rig with flaps
    for (const x of [-0.105, -0.035, 0.035, 0.105]) { b.style(C.gear, gear); front(x, 1.17, zf + (Math.abs(x) > 0.1 ? 0.012 : 0), [0.066, 0.165, 0.048], { bevel: 0.012 }); b.style(C.gear2, gear); front(x, 1.235, zf + (Math.abs(x) > 0.1 ? 0.010 : -0.002), [0.069, 0.052, 0.054], { bevel: 0.009 }) }
  }
  // admin pouch, name tape in team colour, chest rail
  b.style(C.gear2, web); front(0.03, 1.328, zf, [0.13, 0.062, 0.022])
  b.style(C.mark, { rough: 0.8, layer: L.nylon, bump: 0.7 }); front(0.03, 1.338, zf - 0.020, [0.10, 0.032, 0.006], { bevel: 0.002 })
  b.style(C.metal, plastic); front(-0.078, 1.335, zf, [0.034, 0.05, 0.03], { bevel: 0.006 }) // push-to-talk
  // back: team panel
  if (o.pack === 'none' || o.pack === 'hydro') { b.style(C.mark, { rough: 0.8, layer: L.nylon, bump: 0.7 }); b.box([0.20, 0.062, 0.008], { at: [0, o.pack === 'none' ? 1.36 : 1.385, o.pack === 'none' ? 0.168 : 0.168], bevel: 0.003 }) }
  // radio
  const radio = (y, a, tall) => {
    b.style(C.gear2, web); boxOn(y, a, 0.02, [0.066, 0.13, 0.042])
    b.style(C.metal, plastic); boxOn(y + 0.085, a, 0.022, [0.054, 0.05, 0.032], { bevel: 0.005 })
    const p = onTorso(y + 0.1, a, 0.036), t = tall
    b.style(C.sole, rubber); b.tube([[p.x, p.y, p.z, 0.006], [p.x * 1.02, p.y + t * 0.3, p.z + 0.004, 0.0045], [p.x * 1.04, p.y + t, p.z + 0.02, 0.003]], { seg: 5, cap1: 0.003 })
  }
  if (o.radio === 'L') radio(1.18, -1.35, 0.22); else if (o.radio === 'R') radio(1.18, 1.75, 0.24); else radio(1.2, -2.35, 0.30)
  // side pouches and trauma kit
  b.style(C.gear, web); boxOn(1.185, o.radio === 'R' ? -1.5 : 1.55, 0.02, [0.085, 0.12, 0.048], { bevel: 0.012 })
  b.style(C.gear2, gear).skin(B.hips); const onBelt = (a, size, y = 1.0, off = 0.01) => { const M = seat(1.02, a, 0.018 + off); b.box(size, { matrix: M, at: [0, y - 1.02, size[2] / 2], bevel: 0.011 }) }
  onBelt(-1.9, [0.095, 0.10, 0.055], 0.995); onBelt(2.55, [0.12, 0.085, 0.06], 0.99); onBelt(-1.05, [0.06, 0.085, 0.034], 0.985); onBelt(-2.7, [0.09, 0.12, 0.04], 0.965)
  b.style(C.mark2, { rough: 0.8, layer: L.nylon, bump: 0.7 }); { const M = seat(1.02, -1.9, 0.028); b.box([0.032, 0.032, 0.004], { matrix: M, at: [0, -0.02, 0.056], bevel: 0.001 }) }
  // holster on the right thigh
  b.style(C.pad, plastic).skin((x, y) => { const t = 1 - smooth(0.9, 1.0, y); return [[B.hips, 1 - t], [B.thighR, t]] })
  b.box([0.036, 0.155, 0.062], { at: [0.205 * K, 0.865, 0.012], rot: [0.08, 0, 0.04], bevel: 0.009, taper: [1, 1.25] }); b.box([0.012, 0.13, 0.05], { at: [0.186 * K, 0.96, 0.012], bevel: 0.004 })
  b.style(C.metal, { rough: 0.5, metal: 0.3, layer: L.rubber, bump: 0.4 }); b.box([0.026, 0.085, 0.036], { at: [0.206 * K, 0.972, 0.044], rot: [-0.3, 0, 0], bevel: 0.006 }); b.box([0.026, 0.03, 0.10], { at: [0.206 * K, 0.945, 0.0], bevel: 0.005 })
  b.style(C.strap, gear); b.tube([[0.094, 0.808, 0.002, 0.099 * K, 0.108, 0.111], [0.095, 0.838, 0.003, 0.100 * K, 0.109, 0.112]], { rings: 2, seg: 14 })

  // ---------- packs ----------
  b.skin(B.chest)
  if (o.pack === 'hydro') {
    b.style(C.gear, web); b.box([0.17, 0.27, 0.052], { at: [0, 1.235, 0.188], bevel: 0.02, taper: [0.85, 0.8] })
    b.style(C.strap, gear); for (const y of [1.16, 1.28]) b.box([0.176, 0.018, 0.057], { at: [0, y, 0.188], bevel: 0.004 })
  } else if (o.pack === 'assault') {
    b.style(C.gear, gear); b.box([0.25, 0.35, 0.115], { at: [0, 1.245, 0.216], bevel: 0.034, taper: [0.88, 0.78] })
    b.style(C.gear2, web); b.box([0.20, 0.17, 0.05], { at: [0, 1.165, 0.288], bevel: 0.018 })
    b.style(C.strap, gear); for (const x of [-0.078, 0.078]) b.box([0.022, 0.355, 0.128], { at: [x, 1.245, 0.216], bevel: 0.006, taper: [1, 0.8] })
    b.style(C.mark, { rough: 0.8, layer: L.nylon, bump: 0.7 }); b.box([0.15, 0.05, 0.012], { at: [0, 1.345, 0.262], rot: [-0.1, 0, 0], bevel: 0.003 })
  } else if (o.pack === 'roll') { // bedroll over a flat bag
    b.style(C.gear, gear); b.box([0.22, 0.24, 0.075], { at: [0, 1.20, 0.196], bevel: 0.024 })
    b.style(C.cloth, cloth); b.tube([[-0.17, 1.365, 0.198, 0.052], [-0.09, 1.365, 0.2, 0.056], [0, 1.365, 0.2, 0.055], [0.09, 1.365, 0.2, 0.056], [0.17, 1.365, 0.198, 0.052]].map((q) => [q[0], q[1], q[2], q[3]]), { rings: 7, seg: 10, front: [0, 1, 0], cap0: 0.008, cap1: 0.008 })
    b.style(C.mark, gear); for (const x of [-0.095, 0.095]) b.tube([[x - 0.014, 1.365, 0.2, 0.060], [x + 0.014, 1.365, 0.2, 0.060]], { rings: 2, seg: 10, front: [0, 1, 0] })
  }

  head(b, o, C, seed, { plastic, rubber, gear, web, cloth })
  hands(b, C, { plastic, rubber, gear })
  b.bakeAO()
  return b.geometry()
}

function head(b, o, C, seed, { plastic, rubber, gear, web, cloth }) {
  const wHead = (x, y) => { const h = smooth(1.49, 1.56, y); return [[B.neck, 1 - h], [B.head, h]] }
  b.skin(wHead).style(C.mask, { rough: 0.95, layer: L.knit, bump: 1 })
  b.tube([
    [0, 1.455, 0.014, 0.066, 0.062, 0.070], [0, 1.49, 0.010, 0.061, 0.060, 0.068], [0, 1.52, 0.004, 0.062, 0.070, 0.072], [0, 1.538, -0.001, 0.061, 0.088, 0.078], [0, 1.555, -0.002, 0.063, 0.095, 0.082], [0, 1.58, -0.001, 0.068, 0.095, 0.088],
    [0, 1.605, 0, 0.072, 0.094, 0.095], [0, 1.64, 0.002, 0.076, 0.090, 0.101], [0, 1.668, 0.003, 0.078, 0.096, 0.103], [0, 1.70, 0.004, 0.078, 0.092, 0.101], [0, 1.73, 0.006, 0.069, 0.078, 0.088], [0, 1.752, 0.008, 0.046, 0.05, 0.058], [0, 1.761, 0.009, 0.012, 0.012, 0.014],
  ], {
    rings: 20, seg: 18, cap1: 0.001,
    paint: o.eyes === 'glasses' ? (t, a, p) => (p && Math.abs(a) < 1.3 && p.y > 1.604 && p.y < 1.70 ? C.skin : null) : undefined,
    radial: (t, a, p) => {
      const nose = Math.exp(-((a / 0.17) ** 2)) * (smooth(1.588, 1.603, p.y) * (1 - smooth(1.612, 1.662, p.y))) * 0.022
      const eye = Math.exp(-(((Math.abs(a) - 0.4) / 0.2) ** 2)) * Math.exp(-(((p.y - 1.642) / 0.016) ** 2)) * -0.010
      const mouth = Math.exp(-((a / 0.4) ** 2)) * Math.exp(-(((p.y - 1.572) / 0.012) ** 2)) * 0.003
      const cheek = Math.exp(-(((Math.abs(a) - 0.7) / 0.25) ** 2)) * Math.exp(-(((p.y - 1.61) / 0.02) ** 2)) * 0.004
      return 1 + (nose + eye + mouth + cheek) / 0.09 + (noise3(p.x * 30 + seed, p.y * 60, p.z * 30)) * 0.012 * smooth(1.56, 1.5, p.y)
    },
  })
  b.skin(B.head)
  const onFace = (y, a, off) => { const t = (y - 1.60) / 0.1; return V(Math.sin(a) * (0.077 + off), y, -Math.cos(a) * (0.094 + off) + 0.001 + t * 0.002) }

  // eyewear
  if (o.eyes === 'glasses') {
    b.style(C.lens, { rough: 0.12, layer: L.rubber, bump: 0 })
    b.panel((u, v, off) => { const a = (u - 0.5) * 2.1, lo = 1.617 + 0.012 * Math.exp(-(((a) / 0.16) ** 2)) + 0.010 * smooth(0.6, 1.05, Math.abs(a)); return onFace(mix(lo, 1.664, v), a, 0.004 + off + 0.006 * Math.cos(a)) }, { nu: 9, nv: 2, off: 0.010, size: [0.16, 0.045] })
    b.style(C.metal, plastic)
    b.strap([-1.75, -1.3, -0.9, -0.45, 0, 0.45, 0.9, 1.3, 1.75].map((a) => { const p = onFace(1.664, a, 0.011 + 0.006 * Math.max(0, Math.cos(a))); return [p.x, p.y, p.z, Math.sin(a), 0, -Math.cos(a)] }), 0.010, 0.006)
  } else {
    b.style(C.pad, rubber)
    const gog = (lo, hi, w, off) => (u, v, f) => { const a = (u - 0.5) * 2 * w, l = lo + 0.014 * Math.exp(-((a / 0.2) ** 2)); return onFace(mix(l, hi, v), a, off + f - 0.006 * a * a) }
    b.panel(gog(1.602, 1.684, 0.98, 0.0), { nu: 8, nv: 3, off: 0.030, size: [0.17, 0.08], round: 0.5 })
    b.style(C.lens, { rough: 0.08, layer: L.rubber, bump: 0 })
    b.panel(gog(1.612, 1.675, 0.82, 0.029), { nu: 8, nv: 2, off: 0.005, size: [0.15, 0.06], round: 0.5, dome: 0.002 })
  }

  // headgear
  const H = o.head
  const wrapStrap = (y0, y1, w, off, from = -Math.PI, to = Math.PI, n = 17, surf = onHelmet) => b.strap(Array.from({ length: n }, (_, i) => { const a = mix(from, to, i / (n - 1)), y = mix(y0, y1, (1 - Math.cos(a)) / 2), p = surf(y, a, off); return [p.x, p.y, p.z, Math.sin(a), 0.25, -Math.cos(a)] }), w, 0.004, { closed: to - from > 6.2 })
  if (H === 'highcut' || H === 'covered') {
    const covered = H === 'covered'
    const edge = (a) => { const t = Math.abs(a); return covered ? mix(mix(1.690, 1.618, smooth(0.65, 1.25, t)), 1.600, smooth(1.9, 2.6, t)) : mix(mix(1.692, 1.712, smooth(0.6, 1.2, t)), 1.604, smooth(1.95, 2.55, t)) }
    b.style(covered ? '#ffffff' : C.helmet, covered ? { ...cloth, bump: 0.8 } : { rough: 0.72, layer: L.rubber, bump: 0.7, camo: 0.35 }); b.uvo = [seed, 0.8]
    const seg = 24, rows = 9, top = HELMET.c[1] + HELMET.h, P = []
    const at = (i) => -Math.PI + (i / seg) * Math.PI * 2
    P.push(Array.from({ length: seg + 1 }, (_, i) => { const a = at(i), p = onHelmet(edge(a) + 0.02, a, -0.016); return p }))
    P.push(Array.from({ length: seg + 1 }, (_, i) => { const a = at(i); return onHelmet(edge(a) + 0.001, a, -0.010) }))
    P.push(Array.from({ length: seg + 1 }, (_, i) => { const a = at(i), p = onHelmet(edge(a) - 0.002, a, -0.002 + (covered ? 0.006 : 0.002)); return p }))
    for (let j = 0; j < rows; j++) P.push(Array.from({ length: seg + 1 }, (_, i) => {
      const a = at(i), t = j / (rows - 1), e = edge(a) + 0.005, y = e + (top - e) * Math.sin(t * Math.PI / 2), brim = covered ? 0.010 * Math.exp(-t * 14) * (0.4 + Math.max(0, Math.cos(a))) : 0.002 * Math.exp(-t * 14)
      const p = onHelmet(Math.min(y, top - 1e-5), a, brim)
      if (covered) { const f = (ridge(p.x * 22 + seed, p.y * 22, p.z * 22) - 0.6) * 0.005 * (1 - t * 0.6); p.x += Math.sin(a) * f; p.z -= Math.cos(a) * f }
      if (j === rows - 1) p.set(0, top, HELMET.c[2]); return p
    }))
    b.grid(P, { wrap: true, inside: (i, j) => (j < 1 ? onHelmet(edge(at(i)) + 0.02, at(i), 0.03) : V(0, 1.66, 0.008)), flip: undefined, uvs: (i, j) => [at(i) * 0.12, j * 0.026] })
    b.uvo = [0, 0]
    // chin strap
    b.style(C.strap, gear)
    const jaw = (y, a, off = 0.004) => { const w = y > 1.58 ? 0.072 : 0.066, f = y > 1.56 ? 0.092 : 0.09; return V(Math.sin(a) * (w + off), y, -Math.cos(a) * (f + off)) }
    for (const s of [1, -1]) {
      const run = (list, w) => b.strap(list.map(([y, a, off]) => { const p = jaw(y, a, off); return [s * p.x, p.y, p.z, s * Math.sin(a), y < 1.545 ? -0.6 : 0, -Math.cos(a)] }), w, 0.004)
      run([[1.705, 1.35, 0.022], [1.655, 1.32, 0.010], [1.605, 1.22, 0.006], [1.565, 0.95, 0.005], [1.545, 0.55, 0.004], [1.536, 0, 0.004]], 0.016)
      run([[1.67, 2.2, 0.020], [1.62, 1.75, 0.010], [1.585, 1.15, 0.007]], 0.014)
    }
    if (!covered) {
      // side rails, front shroud, velcro and team panels
      b.style(C.metal, plastic)
      for (const s of [1, -1]) {
        b.strap([0.95, 1.2, 1.45, 1.7, 1.95, 2.2].map((a) => { const p = onHelmet(1.727, a, 0.001); return [s * p.x, p.y, p.z, s * Math.sin(a), 0.3, -Math.cos(a)] }), 0.024, 0.010)
        b.strap([1.05, 1.3].map((a) => { const p = onHelmet(1.726, a, 0.010); return [s * p.x, p.y, p.z, s * Math.sin(a), 0.3, -Math.cos(a)] }), 0.015, 0.007)
      }
      b.box([0.046, 0.046, 0.014], { at: [0, 1.735, -0.136], rot: [0.36, 0, 0], bevel: 0.005 }); b.box([0.026, 0.020, 0.018], { at: [0, 1.742, -0.142], rot: [0.36, 0, 0], bevel: 0.004 })
      b.style(C.gear2, web); b.box([0.075, 0.058, 0.034], { at: [0, 1.695, 0.158], rot: [-0.12, 0, 0], bevel: 0.010 })
      b.style(C.mark, { rough: 0.8, layer: L.nylon, bump: 0.7 })
      for (const s of [1, -1]) b.panel((u, v, off) => onHelmet(mix(1.748, 1.782, v), s * mix(1.05, 2.05, u), off), { nu: 4, nv: 2, off: 0.004, size: [0.1, 0.04] })
      b.box([0.06, 0.03, 0.006], { at: [0, 1.70, 0.177], rot: [-0.12, 0, 0], bevel: 0.002 })
    } else {
      b.style(C.mark, { rough: 0.85, layer: L.nylon, bump: 0.7 }); wrapStrap(1.716, 1.690, 0.026, 0.004)
      b.style(C.gear2, gear); b.box([0.05, 0.035, 0.016], { at: [0, 1.738, -0.136], rot: [0.36, 0, 0], bevel: 0.006 })
    }
    if (o.up === 'goggles') {
      b.style(C.strap, gear); wrapStrap(covered ? 1.752 : 1.732, covered ? 1.735 : 1.72, 0.026, 0.008, 0.75, Math.PI * 2 - 0.75, 15)
      const up = (lo, hi, w, off) => (u, v, f) => onHelmet(mix(lo, hi, v), (u - 0.5) * 2 * w, off + f)
      b.style(C.pad, rubber); b.panel(up(1.708, 1.776, 0.72, 0.002), { nu: 7, nv: 3, off: 0.030, size: [0.17, 0.07], round: 0.5 })
      b.style(C.lens, { rough: 0.08, layer: L.rubber, bump: 0 }); b.panel(up(1.717, 1.767, 0.6, 0.030), { nu: 7, nv: 2, off: 0.006, size: [0.15, 0.05], round: 0.5 })
    } else if (o.eyes === 'goggles') { b.style(C.strap, gear); wrapStrap(1.660, 1.672, 0.026, covered ? 0.010 : 0.004, 1.02, Math.PI * 2 - 1.02, 13, covered ? onHelmet : (y, a, off) => { const p = onHelmet(y, a, off), k = mix(0.72, 1, smooth(1.6, 2.4, Math.abs(a > Math.PI ? a - 2 * Math.PI : a))); p.x *= k; return p }) }
  } else if (H === 'cap') {
    b.style('#ffffff', { ...cloth, bump: 0.7 })
    const cap = (y, a, off = 0) => { const t = Math.max(0, (y - 1.675) / (0.108 + off)), k = Math.max(0, 1 - t ** 2.6) ** (1 / 2.6); return V(Math.sin(a) * (0.088 + off) * k, y, -Math.cos(a) * (0.108 + off) * k + 0.006) }
    b.tube([[0, 1.668, 0.006, 0.087, 0.107, 0.110], [0, 1.69, 0.006, 0.089, 0.109, 0.111], [0, 1.72, 0.006, 0.087, 0.105, 0.107], [0, 1.75, 0.006, 0.076, 0.089, 0.092], [0, 1.772, 0.006, 0.054, 0.061, 0.064], [0, 1.783, 0.006, 0.022, 0.025, 0.026]], { rings: 8, seg: 20, cap1: 0.002 })
    b.grid([[0, 0], [0.4, 0.01], [1, 0.008]].map(([k]) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 1.9, r = 0.112 + k * 0.075 * Math.cos(a * 0.82) ** 0.7; return V(Math.sin(a) * mix(0.092, r * 0.78, k), 1.683 - k * 0.012 - Math.abs(Math.sin(a)) ** 2 * 0.018, -Math.cos(a) * r + 0.004) })), { flip: undefined, inside: V(0, 1.5, 0), uvs: (i, j) => [i * 0.02, j * 0.03] })
    b.grid([[0], [0.4], [1]].map(([k]) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * 1.9, r = 0.112 + k * 0.075 * Math.cos(a * 0.82) ** 0.7; return V(Math.sin(a) * mix(0.092, r * 0.78, k), 1.677 - k * 0.012 - Math.abs(Math.sin(a)) ** 2 * 0.018, -Math.cos(a) * r + 0.004) })), { inside: V(0, 1.9, 0), uvs: (i, j) => [i * 0.02, j * 0.03] })
    b.style(C.mark, { rough: 0.8, layer: L.nylon, bump: 0.7 }); b.box([0.055, 0.032, 0.006], { at: [0, 1.718, -0.104], rot: [0.12, 0, 0], bevel: 0.002 })
    b.panel((u, v, off) => { const p = cap(mix(1.692, 1.735, v), Math.PI + (u - 0.5) * 1.6, off); return p }, { nu: 4, nv: 2, off: 0.004, size: [0.12, 0.04] })
  } else if (H === 'boonie') {
    b.style('#ffffff', { ...cloth, bump: 0.8 }); b.uvo = [seed, 0.8]
    b.tube([[0, 1.682, 0.006, 0.094, 0.114, 0.116], [0, 1.715, 0.006, 0.093, 0.112, 0.114], [0, 1.752, 0.006, 0.088, 0.105, 0.107], [0, 1.778, 0.006, 0.080, 0.095, 0.097], [0, 1.792, 0.006, 0.058, 0.07, 0.072], [0, 1.797, 0.006, 0.02, 0.024, 0.024]], { rings: 9, seg: 22, cap1: 0.001, radial: (t, a, p) => 1 + (ridge(p.x * 14 + seed, p.y * 14, p.z * 14) - 0.5) * 0.05 })
    const brim = (k, dy) => Array.from({ length: 25 }, (_, i) => { const a = -Math.PI + i / 24 * Math.PI * 2, w = 0.058 * k; return V(Math.sin(a) * (0.092 + w), 1.688 - k * (0.012 + 0.012 * Math.abs(Math.sin(a)) - 0.004 * Math.cos(a * 3 + 1)) + dy, -Math.cos(a) * (0.112 + w) + 0.006) })
    b.grid([brim(0, 0.004), brim(0.5, 0.004), brim(0.96, 0.003), brim(1, 0), brim(0.96, -0.004), brim(0.5, -0.004), brim(0, -0.004)], { wrap: true, inside: (i, j) => { const p = brim(j === 3 ? 0.6 : j < 3 ? [0, 0.5, 0.96][j] : [0.96, 0.5, 0][j - 4], 0)[i]; if (j !== 3) p.y += j < 3 ? -0.03 : 0.03; return p }, uvs: (i, j) => [i * 0.035, j * 0.025] }); b.uvo = [0, 0]
    b.style(C.mark, { rough: 0.85, layer: L.nylon, bump: 0.7 })
    b.tube([[0, 1.692, 0.006, 0.0965, 0.1165, 0.1185], [0, 1.722, 0.006, 0.0955, 0.1145, 0.1165]], { rings: 2, seg: 22 })
  } else if (H === 'beanie') {
    b.style(C.gear2, { rough: 0.95, layer: L.knit, bump: 1.2 })
    b.tube([[0, 1.662, 0.006, 0.084, 0.101, 0.110], [0, 1.690, 0.006, 0.087, 0.104, 0.111], [0, 1.72, 0.008, 0.083, 0.099, 0.108], [0, 1.748, 0.012, 0.072, 0.083, 0.095], [0, 1.770, 0.018, 0.050, 0.055, 0.066], [0, 1.781, 0.022, 0.02, 0.022, 0.026]], { rings: 9, seg: 20, cap1: 0.002, radial: (t, a) => 1 + 0.008 * Math.cos(a * 20) })
    b.style(C.mark, { rough: 0.95, layer: L.knit, bump: 1.2 }); b.tube([[0, 1.660, 0.006, 0.086, 0.103, 0.112], [0, 1.665, 0.006, 0.091, 0.108, 0.116], [0, 1.697, 0.006, 0.091, 0.108, 0.116], [0, 1.702, 0.006, 0.086, 0.103, 0.111]], { seg: 20 })
  }

  if (o.headset) {
    const band = H === 'highcut' ? 0 : 1
    b.style(C.pad, plastic)
    for (const s of [1, -1]) b.tube([[s * 0.070, 1.628, 0.012, 0.030, 0.038, 0.038, 2.6], [s * 0.088, 1.628, 0.012, 0.035, 0.044, 0.042, 2.6], [s * 0.104, 1.630, 0.012, 0.033, 0.041, 0.040, 2.8], [s * 0.112, 1.630, 0.012, 0.026, 0.033, 0.032, 2.8]], { seg: 12, front: [0, 1, 0], cap1: 0.002 })
    b.style(C.sole, rubber); b.tube([[-0.100, 1.612, -0.018, 0.004], [-0.092, 1.590, -0.060, 0.0035], [-0.066, 1.576, -0.098, 0.0035], [-0.036, 1.572, -0.112, 0.004]], { rings: 7, seg: 5 }); b.box([0.026, 0.016, 0.014], { at: [-0.030, 1.572, -0.113], bevel: 0.005 })
    if (band) { b.style(C.strap, gear); b.strap([-1, -0.75, -0.45, 0, 0.45, 0.75, 1].map((t) => { const a = t * 1.5; return [Math.sin(a) * 0.103, 1.655 + Math.cos(a) * 0.136, 0.014, Math.sin(a), Math.cos(a), 0] }), 0.024, 0.005) }
  }
  // cloth round the neck: a full wrap for red, a low collar for blue
  b.skin((x, y) => { const n = smooth(1.44, 1.5, y); return [[B.chest, 1 - n], [B.neck, n]] })
  if (o.scarf) {
    b.style('#ffffff', { ...cloth, bump: 1.2 }); b.uvo = [seed + 0.5, 0.2]
    const f = (t, a, p) => 1 + (ridge(p.x * 9 + seed, p.y * 34 + a * 1.2, p.z * 9) - 0.5) * 0.20
    b.tube([[0, 1.425, -0.004, 0.105, 0.112, 0.098], [0, 1.445, -0.004, 0.118, 0.126, 0.110], [0, 1.475, -0.002, 0.112, 0.121, 0.107], [0, 1.505, 0.0, 0.100, 0.112, 0.100], [0, 1.530, 0.0, 0.088, 0.106, 0.092], [0, 1.545, 0.0, 0.074, 0.098, 0.082]], { rings: 11, seg: 20, radial: f })
    b.uvo = [0, 0]
  } else {
    b.style(C.cloth, cloth)
    b.tube([[0, 1.455, 0.006, 0.092, 0.092, 0.098], [0, 1.48, 0.006, 0.082, 0.086, 0.092], [0, 1.512, 0.006, 0.075, 0.080, 0.084], [0, 1.518, 0.006, 0.066, 0.070, 0.074]], { rings: 6, seg: 16, radial: (t, a, p) => 1 + (ridge(p.x * 10, p.y * 26 + seed, p.z * 10) - 0.5) * 0.06 })
  }
}

// Gloved hands, closed around a grip (right) and a fore-end (left). Modelled in gun space, then moved to the bind pose.
function hands(b, C, { plastic, rubber, gear }) {
  const place = (side) => { const g = GRIP[side], w = BIND[B['hand' + side]]; return new THREE.Matrix4().makeTranslation(w.x, w.y, w.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(g.toBind)).multiply(new THREE.Matrix4().makeTranslation(-g.wrist.x, -g.wrist.y, -g.wrist.z)) }
  const finger = (pts, r0, r1, front) => b.tube(pts.map((p, i) => [...p, mix(r0, r1, i / (pts.length - 1)) * (i % 2 ? 1.05 : 1)]), { rings: pts.length + 2, seg: 6, front, cap1: 0.006 })
  const glove = { rough: 0.85, layer: L.knit, bump: 0.7 }

  b.skin(B.handR).style(C.glove, glove); b.xf = place('R')
  b.tube([[0.014, 0.004, 0.106, 0.026, 0.030, 0.030, 2.2], [0.016, 0.004, 0.078, 0.023, 0.037, 0.035, 2.4], [0.021, 0.004, 0.046, 0.020, 0.043, 0.041, 2.6], [0.027, 0.002, 0.018, 0.016, 0.044, 0.042, 2.6], [0.030, 0.0, -0.004, 0.012, 0.040, 0.040, 2.6]], { rings: 7, seg: 12, front: [0, 1, 0], cap1: 0.006 })
  finger([[0.029, 0.030, 0.002], [0.033, 0.034, -0.028], [0.027, 0.034, -0.054], [0.012, 0.031, -0.068]], 0.0125, 0.0095, [0, 1, 0])
  finger([[0.029, 0.011, 0.002], [0.033, 0.009, -0.026], [0.016, 0.006, -0.043], [-0.012, 0.004, -0.039], [-0.024, 0.004, -0.016]], 0.0125, 0.0095, [0, 1, 0])
  finger([[0.029, -0.010, 0.002], [0.032, -0.012, -0.022], [0.016, -0.014, -0.038], [-0.011, -0.016, -0.034], [-0.023, -0.016, -0.013]], 0.012, 0.0092, [0, 1, 0])
  finger([[0.029, -0.029, 0.002], [0.030, -0.032, -0.017], [0.015, -0.034, -0.031], [-0.009, -0.036, -0.028], [-0.021, -0.036, -0.010]], 0.0112, 0.0085, [0, 1, 0])
  finger([[0.010, 0.030, 0.056], [-0.012, 0.042, 0.034], [-0.026, 0.038, 0.008], [-0.028, 0.034, -0.020]], 0.0155, 0.0105, [0, 1, 0])
  b.style(C.pad, plastic); b.box([0.012, 0.074, 0.026], { at: [0.043, 0.0, 0.004], bevel: 0.005 })

  b.skin(B.handL).style(C.glove, glove); b.xf = place('L')
  b.tube([[-0.057, -0.050, 0.079, 0.030, 0.026, 0.026, 2.2], [-0.042, -0.041, 0.056, 0.036, 0.019, 0.021, 2.4], [-0.018, -0.029, 0.026, 0.042, 0.016, 0.019, 2.6], [0.002, -0.020, 0.002, 0.043, 0.014, 0.016, 2.6], [0.018, -0.014, -0.018, 0.040, 0.012, 0.013, 2.6]], { rings: 7, seg: 12, front: [0, 1, 0], cap1: 0.005 })
  const w = V(0.76, 0, 0.62)
  for (const [k, r] of [[-0.033, 0.012], [-0.011, 0.012], [0.011, 0.0115], [0.032, 0.0105]]) {
    const x = 0.012 + w.x * k, z = -0.012 + w.z * k, reach = 0.041 + Math.max(0, x - 0.022) * 0.6
    finger([[x, -0.014, z], [mix(x, reach, 0.55), -0.010, z - 0.013], [reach, 0.010, z - 0.024], [reach - 0.001, 0.034, z - 0.028]], r * 1.06, r * 0.9, [0.7, 0, 0.7])
  }
  finger([[-0.030, -0.030, 0.026], [-0.042, -0.010, -0.002], [-0.039, 0.006, -0.030], [-0.034, 0.014, -0.056]], 0.0165, 0.0120, [1, 0, 0])
  b.style(C.pad, plastic); b.box([0.070, 0.010, 0.026], { at: [0.006, -0.036, -0.006], rot: [0.15, -0.69, 0.1], bevel: 0.004 })
  b.xf = null

  // cuffs hide the wrist joint
  for (const s of ['R', 'L']) {
    const sg = s === 'R' ? 1 : -1, W = BIND[B['hand' + s]], F = V(ARM_F.x * sg, ARM_F.y, ARM_F.z)
    b.style(C.glove, gear).skin((x, y, z) => { const t = smooth(-0.045, 0.01, along(x, y, z, W, F)); return [[B['twist' + s], 1 - t * 0.7], [B['hand' + s], t * 0.7]] })
    const q = [[-0.066, 0.039], [-0.063, 0.045], [-0.030, 0.0425], [0.004, 0.035], [0.022, 0.030]].map(([d, r]) => { const p = W.clone().addScaledVector(F, d); return [p.x, p.y, p.z, r] })
    b.tube(q, { seg: 11, front: [0.55 * sg, 0.62, -0.5] })
    b.style(C.strap, gear); const q2 = [[-0.036, 0.0455], [-0.018, 0.0425]].map(([d, r]) => { const p = W.clone().addScaledVector(F, d); return [p.x, p.y, p.z, r] }); b.tube(q2, { seg: 11, front: [0.55 * sg, 0.62, -0.5] })
  }
}
