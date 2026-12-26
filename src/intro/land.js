import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRng } from '../core/rng.js'
import { createWoods } from './woods.js'
import { snowMaterial, snowLumps } from './ground.js'
import { furrow } from './furrow.js'
import { slab, lattice, yardMaterial, yardMesh, KIND } from './yard.js'

// The ground of the film: snow, the woods, the gate in its wall and the lit port behind it, the sea. The glade is at the origin, the gate at z = -62.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: ss } = THREE.MathUtils, C = new THREE.Color(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = V(0, 1, 0)
export const GATE = V(0, 0, -62)
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1 }
export const lane = (z) => Math.sin(z * 0.42) * 0.16
const drifts = (x, z) => { const a = (x * 0.42 + z * 0.91) * 1.15 + vn(x * 0.7, z * 0.7) * 0.9, f = a - Math.floor(a), s = f < 0.76 ? ss(f, 0, 0.76) : 1 - ss(f, 0.76, 1); return (s - 0.5) * 0.075 * (0.55 + 0.45 * vn(x * 0.9 + 4, z * 0.9)) + vn(x * 2.3, z * 2.3) * 0.012 }
/** Height of the snow. */
export function height(x, z) {
  let h = vn(x * 0.021, z * 0.021) * 2.6 + vn(x * 0.09 + 5, z * 0.09) * 0.55 + vn(x * 0.33, z * 0.33 + 9) * 0.12
  const open = ss(-z, 14, 34), wood = 1 - open; h = h * wood + (vn(x * 0.05, z * 0.05) * 0.35) * open
  h *= 1 - Math.exp(-(x * x + (z - 4) * (z - 4)) / 90) * 0.7                                                    // a calm floor for the glade
  { const m = ss(z, -3.6, -2) * (1 - ss(z, 11, 12.6)) * (1 - ss(Math.abs(x), 2.2, 2.9)) * ss(Math.abs(x - lane(z)), 0.45, 0.95); if (m > 0) h += m * drifts(x, z) }                                    // small drifts in the glade, long on the windward side
  h += Math.exp(-((z + 13) ** 2) / 14) * 0.5 * ss(Math.abs(x + 1), 0, 3)                                        // a low bank where the woods end
  h -= ss(-z, 215, 240) * 9                                                                                    // the quay, then water
  return h
}
/** What the ragdolls need to know of the world. */
export const phys = {
  groundAt(x, z, y = 1e4, d = 1e5) { const h = height(x, z); return y - h <= d ? { y: h, surface: 'dirt', normal: Y } : null },
  resolveSphere(p, r) { const h = height(p.x, p.z) - 0.05; if (p.y - r >= h) return false; p.y = h + r; return true },
}
const colored = (g, col, rough = 0.9, metal = 0, glow = 0, snow = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new Float32Array(n * 3), m = new Float32Array(n * 3), s = new Float32Array(n); C.set(col); for (let i = 0; i < n; i++) { c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; m[i * 3] = rough; m[i * 3 + 1] = metal; m[i * 3 + 2] = glow; s[i] = snow } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aM', new THREE.BufferAttribute(m, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1)); g.deleteAttribute('uv'); return g }
const box = (w, h, d, x, y, z, col, rough, metal, glow) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col, rough, metal, glow)

const LANES = (x, z) => (Math.abs(x) < 2.5 + ss(z, 2, 14) * 1.2 && z > -16 && z < 15) || (z > -0.8 && z < 4.6 && Math.abs(x) < 24) || (z > -15 && z < -8.5 && Math.abs(x) < 4.7) || (z < -13 + Math.abs(x) * 0.02 && z > -236 && Math.abs(x) < 150)
/** Where every tree of the woods stands. */
export function plantTrees() {
  const rng = createRng(78), R = (a, b) => a + rng() * (b - a), trees = [], lanes = LANES
  const put = (x, z, s) => trees.push({ x, z, y: height(x, z) - 0.15, s, r: R(0, 6.28), tx: R(-0.05, 0.05), tz: R(-0.05, 0.05), v: (rng() * 8) | 0, gone: 0 })
  for (const [x, z, s] of [[-4.5, 6.6, 1.05], [4.9, 8.4, 1.15], [-4.8, -1.8, 1.2], [5.0, -2.4, 0.95], [-3.4, -7.4, 0.9], [5.1, -9.0, 1.1], [-6.2, 10.4, 1.3], [6.2, 12.5, 1.2], [-2.5, 13.2, 1.05], [2.4, 15.9, 1.0], [-1.7, 19.4, 1.2], [-5.4, -17, 1.0], [6.4, -18.5, 1.15], [-9, -15.5, 1.2]]) put(x, z, s)
  let guard = 0; while (trees.length < 620 && guard++ < 9000) { const x = R(-75, 75), z = R(-15, 95); if (lanes(x, z)) continue; if (trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 7.5)) continue; put(x, z, R(0.7, 1.45)) }
  guard = 0; while (trees.length < 4200 && guard++ < 20000) { const a = R(0, 6.28), r = 60 + 640 * Math.sqrt(rng()), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9 + 60; if (z < -240 || lanes(x, z) || (Math.abs(x) < 75 && z > -15 && z < 95)) continue; if (vn(x * 0.008, z * 0.008) < -0.35) continue; put(x, z, R(0.8, 1.6)) }
  put(-34, -96, 2.7) // the port's own Christmas tree
  return trees
}

export function createLand(S, prop, models = {}) {
  const { scene } = S, group = new THREE.Group(), rng = createRng(77), R = (a, b) => a + rng() * (b - a); group.name = 'land'; scene.add(group)
  const uShock = { value: new THREE.Vector4(0, 0, 0, 0) }, uT = { value: 0 }, uWind = { value: 0.25 }, uHeat = { value: 0 }
  // ---------- snow ----------
  const dig = { path: [], front: { value: 1e3 }, front2: { value: 1e3 } }
  const snowMat = snowMaterial(models.snow, models.tracks, dig, uShock)
  const sheet = (xs, zs, col, dug) => {
    const nx = xs.length, nz = zs.length, p = new Float32Array(nx * nz * 3), c = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), dg = new Float32Array(nx * nz * 4), idx = []
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i, x = xs[i], z = zs[j], y = height(x, z); p.set([x, y, z], o * 3); C.set(col(x, z)); c.set([C.r, C.g, C.b], o * 3); if (dug) { const k = dug(x, z); uv[o * 2] = k.y; uv[o * 2 + 1] = k.wave; dg[o * 4 + 3] = k.at } else dg[o * 4 + 3] = -1e4 }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1; idx.push(a, d, b, b, d, e) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
    if (dug) { const was = p.slice(); for (let i = 0; i < nx * nz; i++) p[i * 3 + 1] += uv[i * 2]; const n0 = g.attributes.normal.array.slice(); g.computeVertexNormals(); const n1 = g.attributes.normal.array; for (let i = 0; i < nx * nz; i++) dg.set([n1[i * 3], n1[i * 3 + 1], n1[i * 3 + 2]], i * 4); g.attributes.normal.array.set(n0); p.set(was) }
    g.setAttribute('aDig', new THREE.BufferAttribute(dg, 4)); const m = new THREE.Mesh(g, snowMat); m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m
  }
  const PATCH = { x0: -3.2, x1: 3.2, z0: -4, z1: 13 }, spread = (n, far, k) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 2 - 1; return Math.sign(u) * Math.pow(Math.abs(u), k) * far })
  // seen from the air: dark floor under the trees, trodden snow in the port, soft and ragged edges between them
  const blend = (a, b, k) => { let r = 0; for (const i of [16, 8, 0]) r |= Math.round(lerp((a >> i) & 255, (b >> i) & 255, k)) << i; return r }
  const seen = (x, z) => {
    const rag = vn(x * 0.045, z * 0.045) * 0.10 + vn(x * 0.11 + 7, z * 0.11) * 0.05, wood = ss(vn(x * 0.008, z * 0.008) + rag, -0.47, -0.22) * ss(Math.hypot(x, z) + rag * 90, 70, 112) * ss(z, -246, -226), port = Math.min(ss(-z + rag * 40, 66, 82), 1 - ss(-z, 226, 238), 1 - ss(Math.abs(x) + rag * 60, 158, 186))
    return blend(blend(0xe9f0fb, blend(0x43546b, 0x2c3a4c, ss(vn(x * 0.05, z * 0.05), -0.3, 0.3)), wood), 0x8d97a6, port)
  }
  const wide = sheet(spread(150, 1100, 2.6), spread(170, 1100, 2.6).map((z) => z - 20), seen, null)
  { // cut the fine patch out of the wide sheet
    const g = wide.geometry, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (x > PATCH.x0 + 0.3 && x < PATCH.x1 - 0.3 && z > PATCH.z0 + 0.3 && z < PATCH.z1 - 0.3) p.setY(i, p.getY(i) - 0.9) } }
  const crater = (x, z) => { const r = Math.hypot(x - 0, (z - 10.6) * 0.62); return -0.34 * Math.exp(-((r / 0.72) ** 4)) + 0.17 * Math.exp(-(((r - 1.0) / 0.2) ** 2)) * (1 + vn(x * 5, z * 5) * 0.8) }
  // fine where he crawls past the camera, coarse elsewhere
  const steps = (...parts) => { const o = [parts[0]]; for (let i = 1; i < parts.length; i += 2) { const a = o[o.length - 1], b = parts[i + 1], n = Math.round((b - a) / parts[i]); for (let k = 1; k <= n; k++) o.push(a + (b - a) * k / n) } return o }
  const F = {}, dugAt = (x, z) => { const k = ss(z, 0.2, 0.6) * (1 - ss(z, 10.0, 10.7)), c = crater(x, z); furrow(x - lane(z), z, F); F.y = F.y * k + c; F.wave *= k * (1 - ss(z, 9.2, 9.8)); if (Math.abs(c) > 0.012 || z > 10.2) F.at = 50; return F }
  const patch = sheet(steps(PATCH.x0, 0.08, -0.86, 0.018, 0.86, 0.08, PATCH.x1), steps(PATCH.z0, 0.08, 3.6, 0.020, 8.8, 0.045, PATCH.z1), () => 0xe9f0fb, dugAt)
  { // lumps thrown up along the furrow, the crater, the beat and the ruts
    const L = []; for (let i = 0; i < 1100; i++) { const near = i < 860, z = near ? R(3.8, 9.4) : R(0.6, 10), side = rng() < 0.5 ? -1 : 1, d = side * (rng() < 0.62 ? R(0.44, 0.74) : R(0.05, 0.5)), s = 0.003 + (Math.abs(d) > 0.42 ? 0.026 : 0.010) * rng() ** 3.2, k = furrow(d, z, F); L.push([lane(z) + d, z, s, 1, k.y, k.at]) }
    for (let i = 0; i < 110; i++) { const a = R(0, 6.28), d = 0.8 + R(0, 1) ** 2 * 1.6; L.push([Math.cos(a) * d, 10.6 + Math.sin(a) * d * 1.5, 0.008 + 0.055 * rng() ** 3, 1, d < 1.3 ? 0.08 : 0]) }
    for (let i = 0; i < 150; i++) L.push([R(-9, 9), 2.1 + (rng() < 0.5 ? -1 : 1) * R(0.35, 1.0), 0.01 + 0.035 * rng() ** 2.5, 0])
    for (let i = 0; i < 200; i++) { const z = -9 - 34 * rng() ** 1.5; L.push([0.6 + Math.sin(z * 0.11) * 1.1 + Math.sin(z * 0.043 + 1) * 1.4 + (rng() < 0.5 ? -1 : 1) * R(0.6, 1.35), z, 0.012 + 0.05 * rng() ** 2.5, 0]) }
    for (const m of snowLumps(L, snowMat, height)) group.add(m)
  }
  // ---------- sea ----------
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 4000, 1, 1).rotateX(-Math.PI / 2).translate(0, -4, -2215), new THREE.MeshStandardMaterial({ color: 0x03080f, roughness: 0.62, metalness: 0 })); sea.frustumCulled = false; group.add(sea)
  // ---------- woods ----------
  const trees = models.trees, lanes = LANES
  const woods = createWoods(models.woods, { group, trees, height, uniforms: { uShock, uT, uWind }, lanes: (x, z, r) => lanes(x - r, z) || lanes(x + r, z) || lanes(x, z - r) || lanes(x, z + r) }), dress = woods.dress
  // ---------- the port behind the wall ----------
  const far = [], yard = [], lamps = [], pools = [], PAL = [0x7a1f1a, 0x1f3d5c, 0x2d4a36, 0x8a6a2a, 0x5b6066, 0x7a3a1c]
  const lamp = (x, y, z, c = 0xffb45a, p = 1) => { lamps.push([x, y, z, c, p]); if (y < 30) pools.push([x, z, 5 + y * 0.7, c, p]) }
  for (let i = 0; i < 150; i++) { const x = Math.round(R(-15, 15)) * 10 + R(-1, 1), z = -86 - Math.floor(R(0, 9)) * 14 + R(-1, 1), n = 1 + (rng() * 4 | 0), rot = rng() < 0.75; for (let k = 0; k < n; k++) { yard.push(slab(rot ? 6.1 : 2.44, 2.55, rot ? 2.44 : 6.1, x + R(-0.2, 0.2), height(x, z) + 1.3 + k * 2.6, z + R(-0.12, 0.12), PAL[(rng() * 6) | 0], KIND.box, rng())) } yard.push(slab(rot ? 6.2 : 2.54, 0.24, rot ? 2.54 : 6.2, x, height(x, z) + 0.12 + n * 2.6, z, 0xe6eefb, KIND.snow, rng())) }
  for (const [x, z, w, d, hh] of [[-60, -110, 40, 22, 11], [66, -120, 46, 26, 13], [-110, -170, 36, 30, 10], [18, -176, 50, 20, 9]]) {
    const y = height(x, z); yard.push(slab(w, hh, d, x, y + hh / 2, z, 0x4a5058, KIND.sheet, rng()), slab(w + 0.4, 1.2, d + 0.4, x, y + 0.6, z, 0x35373b, KIND.steel, rng())); yard.push(slab(w + 1, 0.8, d + 1, x, y + hh + 0.3, z, 0xe6eefb, KIND.snow, rng())); for (let i = 0; i < w / 4; i++) if (rng() < 0.75) yard.push(slab(1.6, 1.3, 0.2, x - w / 2 + 2 + i * 4, y + 4.5, z + d / 2 + 0.05, rng() < 0.8 ? 0xffb050 : 0xffd9a0, KIND.glow, rng(), R(1.2, 3))); for (const s of [-0.28, 0.22]) yard.push(slab(4.6, 5.2, 0.25, x + s * w, y + 2.6, z + d / 2 + 0.06, 0x5a2a20, KIND.sheet, rng())); for (let i = 0; i <= w / 5; i++) lamp(x - w / 2 + i * 5, y + hh + 0.4, z + d / 2 + 0.6, [0xff3a2a, 0x3cff6a, 0xffc04a, 0x4a9cff][i % 4], 0.35)
  }
  for (const [x, z] of [[-78, -205], [-20, -208], [46, -206], [112, -204]]) { // cranes over the quay
    const y = height(x, z), c = 0x8a3226; for (const [a, b] of [[-7, -6], [7, -6], [-7, 6], [7, 6]]) yard.push(slab(1.1, 34, 1.1, x + a, y + 17, z + b, c, KIND.steel, rng())); for (const b of [-6, 6]) yard.push(...lattice(x - 7, y + 12, z + b, x + 7, y + 12, z + b, 1.2, 1.6, c)); yard.push(slab(16, 2, 14, x, y + 34, z, c, KIND.steel, rng()), slab(16.2, 0.25, 14.2, x, y + 35.1, z, 0xe6eefb, KIND.snow, rng()), slab(5, 4, 6, x, y + 39, z + 10, 0x9a9384, KIND.sheet, rng()), slab(5.2, 0.3, 6.2, x, y + 41.1, z + 10, 0xe6eefb, KIND.snow, rng())); yard.push(...lattice(x - 1.4, y + 37, z + 23, x - 1.4, y + 37, z - 51, 1.9, 2.4, c), ...lattice(x + 1.4, y + 37, z + 23, x + 1.4, y + 37, z - 51, 1.9, 2.4, c), ...lattice(x, y + 38, z + 6, x, y + 53, z - 2, 1.6, 2, c)); for (const s of [-1, 1]) { const L = Math.hypot(15, 40), g = slab(0.18, 0.18, L, 0, 0, 0, 0x3a3f46, KIND.steel, 0.2); g.rotateX(-Math.atan2(15, 40)).translate(x + s, y + 45.5, z - 22); yard.push(g) }
    lamp(x, y + 53, z, 0xff2a1a, 2.2); for (let i = 0; i < 8; i++) lamp(x, y + 38.5, z - 48 + i * 9, i % 2 ? 0xff4a3a : 0xffe0b0, 0.7)
  }
  for (let i = 0; i < 120; i++) { const x = R(-160, 160), z = R(-225, -72); lamp(x, height(x, z) + 9, z, rng() < 0.86 ? 0xffa646 : 0xd8e6ff, R(0.7, 1.4)) }
  for (let i = -15; i <= 15; i++) lamp(i * 5.5, height(i * 5.5, -61) + 4.9, -61.2, 0xffb45a, 0.4)
  { const x = -34, z = -96, y = height(x, z); for (let i = 0; i < 260; i++) { const u = i / 260, a = i * 2.4, r = (1 - u) * 7.5; lamp(x + Math.cos(a) * r, y + 3 + u * 22, z + Math.sin(a) * r, [0xff3a2a, 0x3cff6a, 0xffc04a, 0x5aa8ff][i % 4], 0.12) } lamp(x, y + 27, z, 0xfff0b0, 1.6) } // the port's Christmas tree
  { const bx = 8, bz = -262; yard.push(slab(150, 11, 24, bx, 0, bz, 0x232a35, KIND.steel, 0.4), slab(20, 18, 18, bx + 56, 14, bz, 0xa9aeb0, KIND.sheet, 0.7), slab(20.4, 0.4, 18.4, bx + 56, 23.1, bz, 0xdde6f2, KIND.snow, 0.2), slab(150.4, 0.6, 24.4, bx, 5.6, bz, 0xdde6f2, KIND.snow, 0.3)); for (let i = 0; i < 20; i++) { const n = 1 + (i * 7) % 4; for (let k = 0; k < n; k++) for (let r = 0; r < 3; r++) yard.push(slab(6.0, 2.5, 2.44 * 2.4, bx - 68 + i * 6.2, 7.2 + k * 2.6, bz - 6.4 + r * 6.4, PAL[(i * 5 + k * 3 + r) % 6], KIND.box, rng())); yard.push(slab(6.1, 0.2, 19, bx - 68 + i * 6.2, 7.2 + n * 2.6 - 1.2, bz, 0xdde6f2, KIND.snow, rng())) } for (let i = 0; i < 24; i++) lamp(bx - 70 + i * 6, 7, bz + 12.4, 0xffc070, 0.5) }
  const yardMat = yardMaterial(); if (prop.userData.u?.uGlow) yardMat.userData.u.uGlow = prop.userData.u.uGlow
  const port = yardMesh(yard, yardMat); if (far.length) { const t = new THREE.Mesh(mergeGeometries(far), prop); far.forEach((g) => g.dispose()); t.frustumCulled = false; port.add(t) } group.add(port)
  // lamps as points with a soft glow, and the light they throw on the snow
  const lg = new THREE.BufferGeometry(), lp = new Float32Array(lamps.length * 3), lc = new Float32Array(lamps.length * 4); lamps.forEach(([x, y, z, c, p], i) => { lp.set([x, y, z], i * 3); C.set(c); lc.set([C.r, C.g, C.b, p], i * 4) }); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('aC', new THREE.BufferAttribute(lc, 4))
  const uLamp = { uPx: { value: 1 }, uFog: { value: 0.0016 }, uOn: { value: 1 }, uT }
  const dots = new THREE.Points(lg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: uLamp, vertexShader: 'attribute vec4 aC; varying vec4 vC; uniform float uPx, uFog, uT; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); float d = -p.z; gl_Position = projectionMatrix * p; float s = uPx * projectionMatrix[1][1] * (1.1 + aC.w * .5) / d; vC = vec4(aC.rgb * aC.w * 5. * exp(-d * uFog) * (.9 + .1 * sin(uT * 3. + position.x * 7.)), 1.); float m = 2.6; if (s < m) { vC.rgb *= max(.16, s * s / (m * m)); s = m; } gl_PointSize = s; }', fragmentShader: 'varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb * (exp(-r * r * 9.) + .06 * max(0., 1. - r)), 1.); }' }))
  dots.frustumCulled = false; group.add(dots)
  const disc = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: uLamp, vertexShader: 'varying vec2 vP; varying vec3 vC; uniform float uFog; void main(){ vP = position.xz; vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vC = instanceColor * exp(-length(p.xyz) * uFog); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 vP; varying vec3 vC; void main(){ float r = dot(vP, vP); gl_FragColor = vec4(vC * pow(max(0., 1. - r), 2.5) * .5, 1.); }' }), pools.length)
  pools.forEach(([x, z, r, c, p], i) => { disc.setMatrixAt(i, M.compose(V(x, height(x, z) + 0.35, z), q.identity(), V(r, 1, r))); disc.setColorAt(i, C.set(c).multiplyScalar(p)) }); disc.frustumCulled = false; group.add(disc)
  // ---------- the gate ----------
  const gate = new THREE.Group(), whole = new THREE.Group(), broken = new THREE.Group(); gate.position.set(GATE.x, height(0, -62), GATE.z); gate.add(whole, broken); group.add(gate)
  if (models.gate) { whole.add(models.gate.whole); broken.add(models.gate.broken) }
  else {
    const w = [], b = []; for (const s of [-1, 1]) { w.push(slab(4, 9, 4, s * 6.5, 4.5, 0, 0x4a5058), slab(4.6, 0.6, 4.6, s * 6.5, 9.2, 0, 0xe6eefb, KIND.snow)); b.push(slab(4, 4, 4, s * 6.5, 2, 0, 0x3a3f46)); w.push(slab(4.4, 6, 0.4, s * 2.25, 3, 0, 0x8c1f1a, KIND.sheet)); for (let i = 0; i < 11; i++) { const x = s * (11.5 + i * 6), p = () => [slab(6, 4.4, 0.7, x, 2.2, 0, 0x5a6068, KIND.steel, i / 11), slab(6.1, 0.3, 1.1, x, 4.5, 0, 0xe6eefb, KIND.snow)]; w.push(...p()); if (i > 0) b.push(...p()) } }
    whole.add(yardMesh(w, yardMat)); broken.add(yardMesh(b, yardMat)); for (const g of [whole, broken]) g.children[0].castShadow = true
  }
  // the searchlight towers stand behind the wall
  const towers = [[-17, -66, 13], [19, -67, 12]].map(([x, z, h]) => { const y = height(x, z), t = models.gate ? models.gate.tower() : new THREE.Group(); if (!models.gate) { const p = [slab(3, 0.2, 3, 0, h, 0, 0x4a4f56), slab(3.2, 0.15, 3.2, 0, h + 2.4, 0, 0xe6eefb, KIND.snow), slab(3, 1, 3, 0, h + 0.5, 0, 0x6d2a22, KIND.sheet)]; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(slab(0.16, h + 2.4, 0.16, a * 1.1, h / 2 + 1.2, b * 1.1, 0x3a3f46)); t.add(yardMesh(p, yardMat)) } if (models.gate) t.scale.y = h / 12; t.position.set(x, y, z); group.add(t); const eye = V(x, y + h + 1.58, z + 1.75); return { x, z, eye, group: t } })
  const land = {
    group, trees, dress, woods, height, phys, gate, whole, broken, towers, sea, port, dots, disc, wide, patch, dig, uShock, uT, uWind, uLamp, lane,
    /** A shock wave starts now at (x, z). */
    shock(x, z, k = 1) { uShock.value.set(x, z, uT.value, k) },
    /** Do the gate and its wall throw shadows? Only worth it when the picture is about them. */
    gateShade(on) { for (const g of [whole, broken]) g.traverse((o) => { if (o.isMesh) { o.userData.casts ??= o.castShadow; o.castShadow = on && o.userData.casts } }) },
    show(on) { group.visible = on }, breach(on) { whole.visible = !on; broken.visible = on },
    reset() { uShock.value.set(0, 0, 0, 0); dig.front.value = 1e3; land.breach(false); land.gateShade(false); uWind.value = 0.25; uLamp.uFog.value = 0.0016 },
    dispose() { woods.dispose(); group.traverse((o) => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); if (o.isInstancedMesh) o.dispose() } }); for (const m of [snowMat, sea.material, dots.material, disc.material]) m.dispose() },
  }
  S.show.land = (on) => { if (!on) { group.visible = false; land.reset() } }
  return land
}
