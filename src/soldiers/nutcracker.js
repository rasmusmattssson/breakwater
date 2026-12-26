import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MODELS } from '../shared/models.js'
import { NUT } from '../match/kinds.js'
import LAYOUT from './nutcracker-bones.json'

// The nutcracker: 25 stiff wooden parts in one mesh, one bone per part. Alive it is moved by its legs (every foot stands where it was put down),
// a part that breaks off and all of them at the end are loose bodies of their own, so nothing extra is ever drawn.
//   one draw for the figure, one for its shadow (the light version, layer 2). Up close 40,000 triangles, from LITE metres 8,000.
// What it reads on the actor (src/ai/nutcracker.js): march, spin, hot. Events out: 'nutcracker:clatter' { position, k } a loose part hits something, 'nutcracker:clack' { actor, k } the jaw.
const LITE = 14, FULL = 12.6, SWAP = 0.25, LIE = 9, FADE = 1.1
const NAMES = LAYOUT.bones.map((b) => b[0]), N = NAMES.length, I = Object.fromEntries(NAMES.map((n, i) => [n, i])), PARENT = LAYOUT.bones.map((b) => (b[1] ? I[b[1]] : -1))
const BIND = LAYOUT.bones.map((b) => new THREE.Vector3(b[2], b[3], b[4])), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion()
const REL = BIND.map((p, i) => (PARENT[i] < 0 ? p.clone() : p.clone().sub(BIND[PARENT[i]])))
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep, rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const THIGH = BIND[I.thighL].y - BIND[I.shinL].y, SHIN = BIND[I.shinL].y - BIND[I.footL].y, LEG = THIGH + SHIN, ANKLE = BIND[I.footL].y, WIDE = BIND[I.footR].x
const UPPER = BIND[I.armL].distanceTo(BIND[I.foreL]), FORE = LAYOUT.forearm, GUN = BIND[I.gun], PIVOT = V(...LAYOUT.shoulder), MUZZLE = V(...LAYOUT.muzzle)
// what comes off together with a part
const WITH = { hat: ['hat', 'plume'], foreL: ['foreL', 'handL'] }

const e1 = new THREE.Euler(0, 0, 0, 'YXZ'), q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), ax = V(), ay = V(), az = V(), m4 = new THREE.Matrix4(), UP = V(0, 1, 0)
const turn = (out, yaw, pitch, roll) => out.setFromEuler(e1.set(pitch, yaw, roll, 'YXZ'))

/** Writes one matrix per part into the bone texture: turned and moved about its own point, and made smaller where it sinks away. */
class Joints extends THREE.Skeleton {
  constructor() {
    super(NAMES.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.copy(BIND[i]); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; b.updateMatrix(); b.matrixWorld.copy(b.matrix); return b }))
    this.pos = BIND.map((v) => v.clone()); this.quat = BIND.map(Q); this.size = new Float32Array(N).fill(1); this.dirty = true; this.computeBoneTexture()
  }
  update() {
    if (!this.dirty) return; this.dirty = false; const m = this.boneMatrices
    for (let i = 0; i < N; i++) { const s = this.size[i]; v1.copy(BIND[i]).multiplyScalar(-s).applyQuaternion(this.quat[i]).add(this.pos[i]); m4.compose(v1, this.quat[i], v2.setScalar(s)); m4.toArray(m, i * 16) }
    this.boneTexture.needsUpdate = true
  }
}
class Spring { constructor(w, z) { this.w = w; this.z = z; this.x = this.v = 0 } step(dt, to = 0) { const n = Math.max(1, Math.ceil(dt / 0.02 - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.w * this.w * (to - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h } return this.x } hit(v) { this.v += v } clear() { this.x = this.v = 0 } }

// ---------- shapes ----------
/** Plain turned wood in flat colours: what is shown until the model from Blender is there, or if it cannot be loaded. */
function rough() {
  const out = [], C = { coat: 0xa01820, black: 0x17171b, ivory: 0xd8ccb0, gold: 0xb98a3a, wood: 0xa87f52, white: 0xe6e0d0, skin: 0xd8a884, steel: 0x50555c }
  const put = (bone, color, g, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => { g = g.index ? g.toNonIndexed() : g; g.scale(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z); g.deleteAttribute('uv'); const n = g.attributes.position.count, c = new THREE.Color(C[color]), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.userData.bone = I[bone]; out.push(g) }
  const T = (bone, color, prof, x = 0, z = 0, sz = 1) => put(bone, color, new THREE.LatheGeometry(prof.map(([y, r]) => new THREE.Vector2(r, y)), 20), x, 0, z, 1, 1, sz)
  const B = (bone, color, x, y, z, w, h, d) => put(bone, color, new THREE.BoxGeometry(w, h, d), x, y, z)
  T('hips', 'coat', [[0.72, 0], [0.72, 0.30], [0.86, 0.28], [1.0, 0.25], [1.02, 0]], 0, 0, 0.85); T('torso', 'black', [[1.0, 0], [1.0, 0.27], [1.08, 0.27], [1.08, 0]], 0, 0, 0.85); T('torso', 'coat', [[1.06, 0], [1.08, 0.25], [1.3, 0.31], [1.42, 0.31], [1.5, 0.2], [1.54, 0]], 0, 0, 0.85)
  for (const y of [1.16, 1.26, 1.36]) B('torso', 'gold', 0, y, -0.262, 0.3, 0.02, 0.02)
  T('head', 'skin', [[1.62, 0], [1.62, 0.155], [1.86, 0.16], [1.87, 0]]); T('head', 'skin', [[1.5, 0], [1.5, 0.11], [1.64, 0.13], [1.64, 0]], 0, 0.03); B('jaw', 'skin', 0, 1.585, -0.1, 0.2, 0.11, 0.13); B('jaw', 'white', 0, 1.65, -0.155, 0.13, 0.03, 0.02); B('head', 'white', 0, 1.675, -0.16, 0.13, 0.03, 0.02)
  put('beard', 'white', new THREE.ConeGeometry(0.13, 0.3, 10), 0, 1.44, -0.19, 1, 1, 0.5, Math.PI); for (const s of [-1, 1]) { B('head', 'black', s * 0.06, 1.77, -0.158, 0.035, 0.035, 0.02); B('head', 'white', s * 0.07, 1.815, -0.158, 0.09, 0.02, 0.03); B('head', 'white', s * 0.06, 1.7, -0.17, 0.11, 0.03, 0.03) }
  T('hat', 'black', [[1.82, 0], [1.82, 0.18], [2.17, 0.2], [2.19, 0]]); T('hat', 'gold', [[2.14, 0.19], [2.14, 0.21], [2.18, 0.21], [2.18, 0.19]]); B('hat', 'gold', 0, 2.0, -0.18, 0.1, 0.12, 0.03); put('plume', 'white', new THREE.SphereGeometry(0.05, 8, 6), 0, 2.19, -0.17, 1, 1.9, 1)
  put('key', 'gold', new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), 0, 1.3, 0.33, 1, 1, 1, 0); out.at(-1).translate(0, -1.3, -0.33).rotateX(Math.PI / 2).translate(0, 1.3, 0.33); for (const s of [-1, 1]) put('key', 'gold', new THREE.TorusGeometry(0.065, 0.022, 6, 14), s * 0.075, 1.3, 0.42)
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    const x = s * 0.375; T('epaulet' + n, 'gold', [[1.43, 0], [1.43, 0.12], [1.5, 0.12], [1.53, 0]], x); T('arm' + n, 'coat', [[1.12, 0], [1.12, 0.075], [1.45, 0.085], [1.47, 0]], x); T('fore' + n, 'coat', [[0.83, 0], [0.83, 0.07], [1.12, 0.075], [1.13, 0]], s * 0.385); T('fore' + n, 'gold', [[0.84, 0.07], [0.84, 0.085], [0.9, 0.085], [0.9, 0.07]], s * 0.385)
    const w = LAYOUT.wrist[n]; B('hand' + n, 'white', w[0], w[1], w[2] - 0.05, 0.09, 0.1, 0.12)
    T('thigh' + n, 'ivory', [[0.45, 0], [0.45, 0.095], [0.86, 0.11], [0.88, 0]], s * 0.135); T('shin' + n, 'black', [[0.08, 0], [0.08, 0.09], [0.4, 0.105], [0.47, 0.115], [0.49, 0]], s * 0.135); T('shin' + n, 'gold', [[0.42, 0.11], [0.42, 0.125], [0.46, 0.125], [0.46, 0.11]], s * 0.135); B('foot' + n, 'black', s * 0.135, 0.06, -0.06, 0.18, 0.12, 0.36)
  }
  const cyl = (bone, color, r, x, y, z0, z1) => { const g = new THREE.CylinderGeometry(r, r, z0 - z1, 14); g.rotateX(Math.PI / 2); put(bone, color, g, x, y, (z0 + z1) / 2) }
  cyl('gun', 'wood', 0.1, GUN.x, GUN.y, -0.2, -0.48); cyl('gun', 'gold', 0.106, GUN.x, GUN.y, -0.24, -0.27); cyl('gun', 'gold', 0.106, GUN.x, GUN.y, -0.41, -0.44); put('gun', 'gold', new THREE.CylinderGeometry(0.12, 0.05, 0.12, 12), GUN.x, GUN.y + 0.15, -0.34)
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cyl('barrels', 'steel', 0.018, GUN.x + Math.cos(a) * 0.05, GUN.y + Math.sin(a) * 0.05, -0.48, -1.14) } for (const z of [-0.6, -1.0]) cyl('barrels', 'gold', 0.08, GUN.x, GUN.y, z, z - 0.03); B('crank', 'steel', 0.25, GUN.y + 0.04, -0.34, 0.02, 0.12, 0.02); B('crank', 'wood', 0.28, GUN.y + 0.1, -0.34, 0.07, 0.03, 0.03)
  return tie(out)
}
/** Many pieces, each stiff on one bone, as one skinned shape. */
function tie(list) {
  for (const g of list) { const n = g.attributes.position.count, s = new Uint8Array(n * 4), w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { s[i * 4] = g.userData.bone; w[i * 4] = 255 } g.setAttribute('skinIndex', new THREE.BufferAttribute(s, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); g.morphAttributes = {} }
  const g = mergeGeometries(list); if (g.index) { g.setIndex([...g.index.array]) } return g
}
/** The parts of a model from Blender: every object is named after its bone, with 'lite' behind it in the light version. */
function parts(scene) {
  const fine = [], lite = []; scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    if (!o.isMesh) return; const full = (o.parent?.type === 'Group' && o.parent.parent && I[o.parent.name.replace(/lite$/, '')] !== undefined ? o.parent.name : o.name).replace(/_\d+$/, ''), name = full.replace(/lite$/, ''); if (I[name] === undefined) return console.warn('[nutcracker] no such part', full)
    const g = new THREE.BufferGeometry(), src = o.geometry, n = src.attributes.position.count, p = new Float32Array(n * 3), r = new Float32Array(n * 3), u = new Float32Array(n * 2), k = new THREE.Matrix3().getNormalMatrix(o.matrixWorld)
    for (let i = 0; i < n; i++) { v1.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(p, i * 3); v1.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(k).normalize().toArray(r, i * 3); u[i * 2] = src.attributes.uv.getX(i); u[i * 2 + 1] = src.attributes.uv.getY(i) }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(src.index.clone()); g.userData.bone = I[name]; (full === name ? fine : lite).push(g)
  })
  return fine.length ? { fine: tie(fine), lite: lite.length ? tie(lite) : null } : null
}
function material(maps, team, u) {
  const m = new THREE.MeshStandardMaterial(maps ? { map: maps[team], normalMap: maps.normal, roughnessMap: maps.orm, metalnessMap: maps.orm, aoMap: maps.orm, roughness: 1, metalness: 1 } : { vertexColors: true, roughness: 0.6, color: team === 'blue' ? 0xb8c8ff : 0xffffff })
  m.customProgramCacheKey = () => 'nutcracker' + !!maps
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n varying float vHot;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vHot = skinIndex.x == ${I.barrels}. ? smoothstep(-.52, -.80, position.z) * smoothstep(-1.17, -1.0, position.z) : 0.;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform float uFade, uHot; varying float vHot;')
      .replace('#include <map_fragment>', `{ float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (uFade > 0. ? h < uFade : uFade < 0. && h >= 1. + uFade) discard; }\n#include <map_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float k = vHot * uHot; totalEmissiveRadiance += vec3(3.2, .42, .05) * k * k * k + vec3(.25, .02, 0.) * k * k; }`)
  }
  return m
}

// ---------- loose parts ----------
const STEP = 1 / 90, G = 14, wv = V(), wn = V(), rr = V(), jj = V(), tv = V(), iw = V()
/** A few parts that fly, bounce and come to rest together: eight corners against the floor under them, one ray against walls. */
class Loose {
  constructor() { this.p = V(); this.q = Q(); this.v = V(); this.w = V(); this.list = []; this.at = []; this.turn = []; this.pts = []; this.inv = V(); this.rest = 0; this.floor = 0; this.floorAt = 0; this.asleep = false; this.age = 0; this.sink = 0; this.knock = 0 }
  start(sk, boxes, bones) {
    this.list = bones; this.at.length = this.turn.length = this.pts.length = 0; const lo = v1.set(1e9, 1e9, 1e9).clone(), hi = v1.set(-1e9, -1e9, -1e9).clone(), lead = bones[0]
    this.q.copy(sk.quat[lead]); q1.copy(this.q).invert()
    const local = bones.map((i) => ({ p: sk.pos[i].clone().sub(sk.pos[lead]).applyQuaternion(q1), q: q1.clone().multiply(sk.quat[i]) }))
    bones.forEach((i, k) => { const b = boxes[i]; for (let c = 0; c < 8; c++) { v2.set(c & 1 ? b.max.x : b.min.x, c & 2 ? b.max.y : b.min.y, c & 4 ? b.max.z : b.min.z).sub(BIND[i]).applyQuaternion(local[k].q).add(local[k].p); lo.min(v2); hi.max(v2) } })
    const mid = lo.clone().add(hi).multiplyScalar(0.5), h = hi.clone().sub(lo).multiplyScalar(0.5), m = h.x * h.y * h.z * 8 * 420 + 1.2 // a dense wood: heavy things turn slowly
    this.mass = m; this.inv.set(3 / (m * (h.y * h.y + h.z * h.z) + 0.02), 3 / (m * (h.x * h.x + h.z * h.z) + 0.02), 3 / (m * (h.x * h.x + h.y * h.y) + 0.02))
    local.forEach((l) => { this.at.push(l.p.sub(mid)); this.turn.push(l.q) }); this.p.copy(mid).applyQuaternion(this.q).add(sk.pos[lead]); this.size = h.length()
    const n = [h.x, h.y, h.z], long = n.indexOf(Math.max(...n)), k = 0.78 // turned wood has no corners across: pull them in
    for (let c = 0; c < 8; c++) { const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]; this.pts.push(V(...s.map((x, a) => x * n[a] * (a === long ? 1 : k)))) }
    this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.rest = this.age = this.sink = 0; this.asleep = false; this.floorAt = -1; this.knock = 0
  }
  step(dt, physics, clatter) {
    this.age += dt; if (this.asleep) return
    if (this.age > this.floorAt) { this.floorAt = this.age + 0.06; const g = physics.groundAt(this.p.x, this.p.z, this.p.y + 0.15, 40); this.floor = g ? g.y : -50 }
    const sp = this.v.length(); if (sp > 1) { const r = physics.raycast(this.p, wn.copy(this.v).divideScalar(sp), sp * dt + this.size * 0.45, 'blocksMove'); if (r && Math.abs(r.normal.y) < 0.6) { const d = this.v.dot(r.normal); if (d < 0) { this.v.addScaledVector(r.normal, -1.35 * d); this.v.multiplyScalar(0.75); clatter(this, -d) } } }
    this.v.y -= G * dt; this.p.addScaledVector(this.v, dt); const l = this.w.length(); if (l > 1e-4) this.q.premultiply(q1.setFromAxisAngle(v1.copy(this.w).divideScalar(l), l * dt)).normalize()
    let deep = 0, touching = 0, hard = 0; q2.copy(this.q).invert()
    for (const c of this.pts) {
      rr.copy(c).applyQuaternion(this.q); const y = this.p.y + rr.y - this.floor; if (y > 0) continue
      touching++; deep = Math.max(deep, -y); wv.crossVectors(this.w, rr).add(this.v)
      const push = (n, want) => { jj.crossVectors(rr, n).applyQuaternion(q2).multiply(this.inv).applyQuaternion(this.q); const k = 1 / this.mass + tv.crossVectors(jj, rr).dot(n), j = want / k; this.v.addScaledVector(n, j / this.mass); this.w.addScaledVector(jj, j); return j }
      if (wv.y < 0) { hard = Math.max(hard, -wv.y); push(UP, -wv.y * (wv.y < -0.9 ? 1.28 : 1) * 0.6) }
      wv.crossVectors(this.w, rr).add(this.v); iw.set(-wv.x, 0, -wv.z); const s = iw.length(); if (s > 1e-3) push(iw.divideScalar(s), Math.min(s, 0.05 + G * dt * 2.2) * 0.4)
    }
    if (deep > 0) this.p.y += deep * 0.5
    if (touching) { this.v.multiplyScalar(1 - 1.4 * dt); this.w.multiplyScalar(1 - 3.2 * dt); if (hard > 1.1) clatter(this, hard) }
    this.rest = touching && this.v.lengthSq() < 0.03 && this.w.lengthSq() < 0.25 ? this.rest + dt : 0; if (this.rest > 0.35) this.asleep = true
  }
  write(sk) { this.list.forEach((i, k) => { sk.pos[i].copy(this.at[k]).applyQuaternion(this.q).add(this.p); sk.quat[i].copy(this.q).multiply(this.turn[k]); sk.size[i] = 1 - this.sink; if (this.sink) sk.pos[i].y -= this.sink * 0.1 }) }
}

export function createNutcrackerBodies(ctx, root) {
  const { events, physics } = ctx, M = MODELS.nutcracker, made = M?.parts && parts(M.parts.scene), fine = made?.fine || rough(), light = made?.lite || fine
  const maps = made && { red: M.red, blue: M.blue || M.red, orm: M.orm, normal: M.normal }, boxes = BIND.map(() => new THREE.Box3())
  for (let i = 0, p = light.attributes.position, s = light.attributes.skinIndex; i < p.count; i++) boxes[s.getX(i)].expandByPoint(v1.fromBufferAttribute(p, i))
  const all = [], live = new Map(), stats = { ms: 0 }; let warm = 3

  function make() {
    const sk = new Joints(), u = { uFade: { value: 0 }, uHot: { value: 0 } }, w = { uFade: { value: 0 }, uHot: u.uHot }, mat = {}, far = {}
    for (const t of ['blue', 'red']) { mat[t] = material(maps, t, u); far[t] = material(maps, t, w) }
    const mesh = new THREE.SkinnedMesh(fine, mat.blue), lite = new THREE.SkinnedMesh(light, far.blue); mesh.name = 'nutcracker'; lite.name = 'nutcracker lite'
    for (const o of [mesh, lite]) { o.bind(sk, new THREE.Matrix4()); o.matrixAutoUpdate = false; o.boundingSphere = new THREE.Sphere(V(), 1.9); o.receiveShadow = true; o.visible = false }
    lite.castShadow = true; lite.layers.set(2); lite.boundingSphere = mesh.boundingSphere; root.add(mesh, lite)
    const b = { sk, mesh, lite, mat, far, u, w, actor: null, dead: false, x: 0, isFar: false, loose: Array.from({ length: N }, () => new Loose()), used: 0, gone: new Set(), feet: [foot(-1), foot(1)], acc: 0, muzzleLocal: V(),
      hop: new Spring(19, 0.42), sway: new Spring(9, 0.7), nod: new Spring(14, 0.35), jaw: new Spring(34, 0.36), wob: new Spring(17, 0.22), up: 0, spun: 0, wound: 0, n: 0, shotAt: -9, laugh: 0, owed: 0, skip: 0, fall: 0, plan: [], info: null, look: 0, fade: 0 }
    all.push(b); return b
  }
  const foot = (side) => ({ side, p: V(), from: V(), to: V(), yaw: 0, y0: 0, y1: 0, pitch: 0, swing: false, own: 0, t: 0, T: 0.5, lift: 0.1 })
  for (let i = 0; i < 4; i++) make() // two alive, two in pieces

  // ---------- alive ----------
  const ground = (x, z, y) => { const g = physics.groundAt(x, z, y + 0.5, 1.4); return g ? g.y : y }
  function place(b, f, yaw, ahead = 0) { const p = b.actor.position, s = Math.sin(yaw), c = Math.cos(yaw); return f.to.set(p.x + c * f.side * WIDE - s * ahead, 0, p.z - s * f.side * WIDE - c * ahead) }
  function take(a) {
    if (live.has(a)) drop(live.get(a)) // it was still on its feet: a new match
    let b = all.find((x) => !x.actor) || all.filter((x) => x.dead).sort((x, y) => y.age - x.age)[0] || make(); if (b.dead) drop(b)
    b.actor = a; b.dead = false; b.age = b.fade = 0; b.gone.clear(); b.used = 0; b.plan.length = 0; b.sk.size.fill(1); b.up = b.spun = b.wound = b.laugh = b.look = b.acc = b.owed = 0; b.n = a.march?.n || 0; b.shotAt = -9
    for (const s of [b.hop, b.sway, b.nod, b.jaw, b.wob]) s.clear()
    for (const f of b.feet) { place(b, f, a.yaw); f.p.copy(f.to).setY(ground(f.to.x, f.to.z, a.position.y)); f.yaw = a.yaw; f.swing = false; f.pitch = f.own = 0 }
    b.mesh.material = b.mat[a.team]; b.lite.material = b.far[a.team]; b.mesh.visible = b.lite.visible = true; b.lite.castShadow = true; live.set(a, b); pose(b, 1 / 60); detail(b, 0, true); return b
  }
  function drop(b) { b.mesh.visible = b.lite.visible = false; b.actor = null; b.dead = false; b.u.uFade.value = b.w.uFade.value = 0 }

  function legs(b, dt) {
    const a = b.actor, m = a.march, speed = Math.hypot(a.velocity.x, a.velocity.z), p = a.position
    if (m && m.n !== b.n) { // a foot has come down
      b.n = m.n; b.hop.hit(-0.75); b.nod.hit(-0.9); b.jaw.hit(5); b.wob.hit(rnd(1.4, 2.4) * -m.foot); if (p.distanceToSquared(ctx.camera.position) < 500) events.emit('nutcracker:clack', { actor: a, k: 0.35 })
    }
    if (m?.on) {
      const f = b.feet[m.foot === 1 ? 0 : 1], L = m.slow ? NUT.slow.len : NUT.step.len, done = 0.42 * m.t + 1.16 * (m.t / 2 - Math.sin(2 * Math.PI * m.t) / (4 * Math.PI))
      if (!f.swing || f.own) { f.swing = true; f.own = 0; f.from.copy(f.p); f.y0 = f.yaw }
      f.t = m.t; f.T = m.slow ? NUT.slow.time : NUT.step.time; const left = m.len ? L * (1 - done) + L * 0.5 : 0, dir = speed > 0.1 ? Math.atan2(-a.velocity.x, -a.velocity.z) : a.yaw
      place(b, f, a.yaw, 0); if (left) { f.to.x -= Math.sin(dir) * left; f.to.z -= Math.cos(dir) * left } f.to.y = m.t < 0.8 || !f.sure ? ground(f.to.x, f.to.z, p.y) : f.to.y; f.y1 = a.yaw; f.lift = m.len ? 1 : 0.5
      f.sure = m.t > 0.75; const o = b.feet[m.foot === 1 ? 1 : 0]; if (o.swing) land(o)
    } else for (const f of b.feet) {
      if (f.swing && !f.own) land(f) // the end of the last step
      if (!f.swing && !b.feet.some((q) => q.swing)) { place(b, f, a.yaw); if (Math.hypot(f.to.x - f.p.x, f.to.z - f.p.z) > 0.13 || Math.abs(wrap(a.yaw - f.yaw)) > 0.5) { f.swing = true; f.own = 1; f.t = 0; f.T = 0.42; f.lift = 0.45; f.from.copy(f.p); f.y0 = f.yaw; f.to.y = ground(f.to.x, f.to.z, p.y); f.y1 = a.yaw } }
      if (f.own && f.swing) { f.t += dt / f.T; if (f.t >= 1) { land(f); b.hop.hit(-0.35); b.wob.hit(0.8 * f.side) } }
    }
    for (const f of b.feet) if (f.swing) {
      const t = clamp(f.t, 0, 1), k = smooth(t, 0.02, 0.80), y = 0.05 * smooth(t, 0, 0.2) + 0.085 * smooth(t, 0.42, 0.76) - 0.135 * clamp((t - 0.8) / 0.2, 0, 1) ** 1.7 // barely off the ground on the way past, then stretched out in front, then down like a hammer
      f.p.lerpVectors(f.from, f.to, k); f.p.y = lerp(f.from.y, f.to.y, smooth(t, 0.1, 0.7)) + y * f.lift + Math.max(0, f.to.y - f.from.y) * 0.35 * Math.sin(Math.PI * t); f.yaw = f.y0 + wrap(f.y1 - f.y0) * k; f.pitch = (0.34 * smooth(t, 0.42, 0.76) * (1 - smooth(t, 0.86, 1)) - 0.14 * (1 - smooth(t, 0, 0.3)) * smooth(t, 0, 0.05)) * f.lift
    } else f.pitch *= Math.exp(-dt * 30)
  }
  const land = (f) => { f.swing = false; f.own = 0; f.sure = false; f.t = 0; f.p.copy(f.to); f.yaw = f.y1 }

  /** Two stiff rods with a peg between them. Bends towards `pole`; flip: which side of the rods looks along it. */
  function limb(sk, a, c, to, l1, l2, pole, flip) {
    const S = sk.pos[a], d = v1.subVectors(to, S); let l = d.length(); d.divideScalar(l || 1); l = clamp(l, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.9995)
    const k = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1); v2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); ax.crossVectors(d, v2).multiplyScalar(flip)
    v3.copy(S).addScaledVector(d, l1 * k).addScaledVector(v2, l1 * Math.sqrt(1 - k * k)); v4.copy(S).addScaledVector(d, l); sk.pos[c].copy(v3)
    for (const [i, p, q] of [[a, S, v3], [c, v3, v4]]) { ay.subVectors(p, q).normalize(); az.crossVectors(ax, ay).normalize(); sk.quat[i].setFromRotationMatrix(m4.makeBasis(ax, ay, az)) }
    return v4
  }
  const child = (sk, i, q) => { const p = PARENT[i]; sk.pos[i].copy(REL[i]).applyQuaternion(sk.quat[p]).add(sk.pos[p]); sk.quat[i].copy(sk.quat[p]); if (q) sk.quat[i].multiply(q); return i }

  function pose(b, dt) {
    const a = b.actor, sk = b.sk, m = a.march || { t: 0, foot: 1, on: false, len: 0 }, now = ctx.time.now, yaw = a.yaw, spin = a.spin || 0, hot = a.hot || 0
    legs(b, dt); const [L, R] = b.feet
    // the weight lies over the foot that stands: the hips move there, tip, and rise and sink over the stiff leg like a pair of compasses
    const w = m.on ? Math.sin(Math.PI * m.t) * m.foot : 0, side = b.sway.step(dt, w * 0.060), hop = b.hop.step(dt), tipped = side * 1.7, s = Math.sin(yaw), c = Math.cos(yaw)
    const px = a.position.x + c * side, pz = a.position.z - s * side; let hy = 1e9
    for (const f of b.feet) { // as high as the standing legs allow. The heel of the rear one comes up
      const back = -((f.p.x - px) * -s + (f.p.z - pz) * -c), k = f.swing ? 0 : smooth(back, 0.16, 0.42) * 0.5; f.heel = k; f.ankle ||= V(); f.ankle.copy(f.p); f.ankle.y += ANKLE + k * 0.085; f.ankle.x += -Math.sin(f.yaw) * k * 0.05; f.ankle.z += -Math.cos(f.yaw) * k * 0.05
      if (f.swing && m.on) continue; const hx = px + c * f.side * WIDE, hz = pz - s * f.side * WIDE, d2 = (f.ankle.x - hx) ** 2 + (f.ankle.z - hz) ** 2; hy = Math.min(hy, f.ankle.y + Math.sqrt(Math.max(0.2, (LEG * 0.998) ** 2 - d2)))
    }
    const rest = a.position.y + ANKLE + LEG; hy = clamp(hy, rest - 0.17, rest + 0.05); b.hy = b.hyAt === undefined || dt === 0 || Math.abs(hy - b.hy) > 0.5 ? hy : lerp(b.hy, hy, 1 - Math.exp(-dt * 26)); b.hyAt = now
    // shaking: the gun, and the wound-up works when it cools
    const firing = clamp(1 - (now - b.shotAt) / 0.14, 0, 1), sh = firing * 0.006 + (a.reloading || b.cool ? 0.002 : 0), jx = Math.sin(now * 151) * sh, jy = Math.sin(now * 173 + 1) * sh
    sk.pos[I.hips].set(px, b.hy + hop * 0.055 + (BIND[I.hips].y - BIND[I.thighL].y) + jy, pz); turn(sk.quat[I.hips], yaw, 0.004 - b.nod.x * 0.15, -tipped)
    const nod = b.nod.step(dt), wob = b.wob.step(dt), pitch = clamp(a.pitch || 0, -1, 1)
    child(sk, I.torso, turn(q1, w * -0.045, pitch * 0.22 + 0.006 + nod * 0.35 + firing * 0.02 + jx * 2, tipped * 0.45 + wob * 0.012))
    // the head turns in small jerks, like something on a ratchet
    b.look = wrap(b.look) * Math.exp(-dt * 3); child(sk, I.head, turn(q1, b.look + w * 0.03, pitch * 0.5 - nod * 0.5 + jy * 3, tipped * 0.4 - wob * 0.05))
    if (b.laugh > 0) { b.laugh -= dt; const beat = Math.floor(b.laugh / 0.15); if (beat !== b.beat) { b.beat = beat; b.jaw.hit(9); events.emit('nutcracker:clack', { actor: a, k: 1 }) } }
    let open = b.jaw.step(dt); if (open < 0) { open = 0; b.jaw.x = 0; b.jaw.v = Math.abs(b.jaw.v) * 0.25 } open = Math.min(0.42, open + firing * (0.07 + 0.05 * Math.sin(now * 90)))
    child(sk, I.jaw, turn(q1, 0, -open, 0)); child(sk, I.beard, turn(q1, 0, open * 0.35 + nod * 0.6, wob * 0.05)); child(sk, I.hat, turn(q1, 0, nod * 0.45, -wob * 0.085)); child(sk, I.plume, turn(q1, 0, nod * 1.2 + firing * 0.08 * Math.sin(now * 60), -wob * 0.2))
    child(sk, I.epauletL, turn(q1, 0, nod * 0.25, wob * 0.08 + firing * 0.04 * Math.sin(now * 97))); child(sk, I.epauletR, turn(q1, 0, nod * 0.25, wob * 0.08 - firing * 0.05 * Math.sin(now * 89)))
    b.wound += dt * (0.55 + spin * 7); child(sk, I.key, turn(q1, 0, 0, b.wound))
    // the gun: carried low and across, raised when it winds up
    const want = spin > 0.02 || now - b.shotAt < 1.2 ? 1 : 0; b.up = clamp(b.up + (want ? dt / 0.38 : -dt / 0.7), 0, 1); const up = b.up * b.up * (3 - 2 * b.up), lone = b.gone.has('foreL') ? 1 : 0, low = 1 - up
    const kick = firing * (0.008 + 0.010 * Math.abs(Math.sin(now * 69))); turn(sk.quat[I.gun], yaw + low * 0.30 + jx * 0.6, pitch * up - low * (0.36 + lone * 0.36) - lone * up * 0.05 + nod * 0.4 + jy, wob * 0.03 * low - lone * 0.2)
    v5.copy(PIVOT).sub(BIND[I.torso]).applyQuaternion(sk.quat[I.torso]).add(sk.pos[I.torso]); v1.copy(GUN).sub(PIVOT); v1.z += kick - low * 0.08; v1.y += low * 0.09; sk.pos[I.gun].copy(v1).applyQuaternion(sk.quat[I.gun]).add(v5)
    b.spun += dt * spin * spin * 42; child(sk, I.barrels, turn(q1, 0, 0, b.spun)); child(sk, I.crank, turn(q1, 0, b.spun * 0.35, 0))
    for (const [n, k] of [['L', -1], ['R', 1]]) { const h = child(sk, I['hand' + n]); child(sk, I['arm' + n]); v5.set(k * 0.75, -0.25, k > 0 ? 0.8 : 0.15).applyQuaternion(sk.quat[I.torso]).normalize(); if (k < 0 && lone) { limb(sk, I.armL, I.foreL, v4.copy(sk.pos[I.armL]).addScaledVector(UP, -0.5), UPPER, FORE, v5, -1) } else limb(sk, I['arm' + n], I['fore' + n], sk.pos[h], UPPER, FORE, v5, -1) }
    // legs: thigh and boot in one line unless the foot has to come over something
    for (const f of b.feet) {
      const n = f.side < 0 ? 'L' : 'R', t = child(sk, I['thigh' + n]); v5.set(-Math.sin(yaw), 0, -Math.cos(yaw)); const end = limb(sk, t, I['shin' + n], f.ankle, THIGH, SHIN, v5, 1), i = I['foot' + n]
      sk.pos[i].copy(end); turn(sk.quat[i], f.yaw, f.swing ? f.pitch : f.pitch - f.heel * 0.52, 0)
    }
    for (let i = 0; i < b.used; i++) b.loose[i].write(sk)
    v1.copy(MUZZLE).sub(GUN).applyQuaternion(sk.quat[I.gun]).add(sk.pos[I.gun]).sub(a.position); b.muzzleLocal.set(v1.x * c - v1.z * s, v1.y, v1.x * s + v1.z * c)
    if (a.reloading && hot > 0.25 && now > (b.steamAt || 0)) { b.steamAt = now + 0.09; events.emit('nutcracker:steam', { position: (b.steamFrom ||= new THREE.Vector3()).copy(MUZZLE).sub(GUN).applyQuaternion(sk.quat[I.gun]).add(sk.pos[I.gun]), k: Math.min(1, hot * 1.3) }) }
    b.u.uHot.value = clamp((hot - 0.35) / 0.65, 0, 1); b.mesh.boundingSphere.center.copy(a.position); b.mesh.boundingSphere.center.y += 1.1; b.mesh.boundingSphere.radius = 1.9; sk.dirty = true
  }

  // ---------- breaking ----------
  const clatter = (l, k) => { if (l.age < l.knock) return; l.knock = l.age + 0.11; if (l.p.distanceToSquared(ctx.camera.position) < 900) events.emit('nutcracker:clatter', { position: l.p, k: Math.min(1, k / 5), size: l.size }) }
  function release(b, names, push, spin) {
    const l = b.loose[b.used++]; l.start(b.sk, boxes, names.map((n) => I[n])); for (const n of names) b.gone.add(n); if (push) l.v.copy(push); if (spin) l.w.copy(spin); return l
  }
  events.on('nutcracker:part', ({ actor, part }) => {
    const b = live.get(actor); if (!b || b.gone.has(part)) return; const h = b.hit, s = Math.sin(actor.yaw), c = Math.cos(actor.yaw), side = part.endsWith('L') ? -1 : part.endsWith('R') ? 1 : 0
    v5.set(c * side * 1.6 + rnd(-0.6, 0.6), rnd(2.2, 3.2), -s * side * 1.6 + rnd(-0.6, 0.6)); if (h) v5.addScaledVector(h, 1.6)
    release(b, (WITH[part] || [part]).filter((n) => !b.gone.has(n)), v5, v4.set(rnd(-9, 9), rnd(-5, 5), rnd(-9, 9))); b.nod.hit(2.2); b.wob.hit(rnd(-3, 3)); b.jaw.hit(9)
  })
  function die(b, info) {
    if (b.owed) pose(b, b.owed); b.dead = true; b.age = 0; b.info = info; live.delete(b.actor); const blast = ['frag', 'airstrike', 'firework'].includes(info.weaponId), d = b.dir ||= V(); d.copy(info.dir || UP).setY(0); if (d.lengthSq() < 0.01) d.set(Math.sin(b.actor.yaw), 0, Math.cos(b.actor.yaw)); d.normalize(); b.actorYaw = b.actor.yaw
    // when what lets go, and how hard: from the ground up, then the head
    const P = b.plan; P.length = 0; const T = blast ? 0 : 0.62, k = blast ? 1 : 0, first = Math.random() < 0.5 ? 'L' : 'R', other = first === 'L' ? 'R' : 'L'
    const add = (t, names, v, up, w) => P.push({ t: blast ? t * 0.12 : T + t, names, v: v + k * rnd(0.4, 2.0), up: up + k * rnd(2.0, 4.8), w: w + k * 5 })
    add(0, ['shin' + first, 'foot' + first], 0.8, 0.5, 5); add(0.02, ['thigh' + first], 0.5, 0.3, 4); add(0.03, ['gun', 'barrels', 'crank', 'handR', ...(b.gone.has('foreL') ? [] : ['handL'])], 0.5, 1.0, 2.5); add(0.12, ['hips', 'torso', 'head', 'jaw', 'beard', 'hat', 'plume', 'key', 'epauletL', 'epauletR', 'armL', 'foreL', 'armR', 'foreR'], 0.9, 0.2, 1.4); add(0.16, ['shin' + other, 'foot' + other], 0.4, 0.4, 4); add(0.17, ['thigh' + other], 0.4, 0.2, 4)
    // the body comes apart a second time when it reaches the ground
    b.second = [[['head', 'jaw', 'beard', 'hat', 'plume'], 1.2, 2.9, 6], [['armR', 'foreR'], 1.1, 1.4, 6], [['armL', 'foreL'], 1.1, 1.6, 6], [['key'], 0.8, 3.3, 13], [['hips'], 0.6, 0.8, 3], [['epauletL'], 1.4, 2.4, 9], [['epauletR'], 1.4, 2.4, 9]]; b.third = [[['hat', 'plume'], 1.3, 1.6, 7], [['beard'], 0.9, 1.5, 6], [['jaw'], 0.8, 1.2, 8]]; b.big = null; b.head = null; b.blast = blast
    b.jaw.hit(14); events.emit('nutcracker:fall', { actor: b.actor, position: b.actor.position, blast })
  }
  /** Splits some parts off a loose body; they take its movement along. */
  function split(b, from, list) {
    from.write(b.sk)
    for (const [names, out, up, w] of list) { const left = names.filter((n) => from.list.includes(I[n])); if (!left.length) continue; from.list = from.list.filter((i) => !left.some((n) => I[n] === i)); const l = release(b, left); rr.subVectors(l.p, from.p); l.v.copy(from.v).add(tv.crossVectors(from.w, rr)); v5.copy(rr).setY(0).normalize(); l.v.addScaledVector(v5, out * rnd(0.6, 1.3)); l.v.y += up * rnd(0.7, 1.2); l.w.copy(from.w).add(v4.set(rnd(-w, w), rnd(-w, w), rnd(-w, w))); if (names[0] === 'head') b.head = l }
    // what is left gets a body of its own again, with the right corners
    if (from.list.length) { const v = from.v.clone(), w = from.w.clone(), rest = from.list; from.start(b.sk, boxes, rest); from.v.copy(v); from.w.copy(w) }
  }
  function fallApart(b, dt) {
    b.age += dt; const sk = b.sk, a = b.actor, before = b.plan.length
    if (before && !b.blast) { // the spring lets go: it stands there rattling, the key flies round, the jaw hangs open
      const t = Math.min(1, b.age / 0.62), k = 0.012 + t * 0.05; b.wound -= dt * (14 + 26 * t); child(sk, I.torso, turn(q1, Math.sin(b.age * 61) * k, Math.sin(b.age * 47) * k * 0.8 - t * 0.05, Math.sin(b.age * 53) * k)); child(sk, I.head, turn(q1, Math.sin(b.age * 71) * k * 2.4, t * 0.16, Math.sin(b.age * 39) * k * 2 + t * 0.2)); child(sk, I.jaw, turn(q1, 0, -0.30 - 0.14 * Math.sin(b.age * 80), 0)); for (const n of ['beard', 'hat', 'plume', 'epauletL', 'epauletR']) child(sk, I[n], turn(q1, 0, Math.sin(b.age * 67 + I[n]) * k * 1.3, Math.sin(b.age * 59 + I[n]) * k * 1.6)); child(sk, I.key, turn(q1, 0, 0, b.wound))
      for (const n of ['L', 'R']) { if (b.gone.has('fore' + n)) continue; child(sk, I['arm' + n]); v5.set(n === 'L' ? -0.75 : 0.75, -0.25, 0.6).applyQuaternion(sk.quat[I.torso]).normalize(); limb(sk, I['arm' + n], I['fore' + n], sk.pos[I['hand' + n]], UPPER, FORE, v5, -1) }
    }
    while (b.plan.length && b.plan[0].t <= b.age) {
      const o = b.plan.shift(), names = o.names.filter((n) => !b.gone.has(n)); if (!names.length) continue; const l = release(b, names), big = names.length > 5
      v5.subVectors(l.p, a.position).setY(0); if (v5.lengthSq() < 1e-4) v5.set(rnd(-1, 1), 0, rnd(-1, 1)); v5.normalize(); l.v.copy(b.dir).multiplyScalar(o.v * rnd(0.7, 1.2)).addScaledVector(v5, b.blast ? rnd(1.8, 3.4) : 0.6); l.v.y = o.up; l.w.set(b.dir.z * o.w, rnd(-1, 1) * o.w * 0.4, -b.dir.x * o.w).addScaledVector(v4.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), o.w * 0.5)
      if (big) b.big = l
    }
    b.acc = Math.min(0.1, b.acc + dt); while (b.acc >= STEP) { b.acc -= STEP; for (let i = 0; i < b.used; i++) b.loose[i].step(STEP, physics, clatter) }
    if (b.big && b.second && (b.blast ? b.age > 0.08 : b.big.p.y - b.big.floor < 0.62 || b.big.age > 0.8)) { split(b, b.big, b.second); b.second = null; if (b.info) events.emit('nutcracker:burst', { position: b.big.p, dir: b.dir }) }
    if (b.head && b.third && b.head.age > 0.12 && (b.head.p.y - b.head.floor < 0.3 || b.head.age > 0.9)) { split(b, b.head, b.third); b.third = null }
    let r = 1.2; const mid = v5.copy(b.big?.p || a.position); for (let i = 0; i < b.used; i++) { b.loose[i].write(sk); r = Math.max(r, b.loose[i].p.distanceTo(mid) + b.loose[i].size) } b.mesh.boundingSphere.center.copy(mid); b.mesh.boundingSphere.radius = before ? 2.2 : Math.min(9, r); sk.dirty = true; b.u.uHot.value *= Math.exp(-dt * 0.8)
    if (b.age > LIE) { b.fade += dt / FADE; if (b.fade > 0.5) b.lite.castShadow = false; if (b.fade >= 1) return drop(b) }
  }

  /** Full or light version, by how large it is on the screen; the two cross over dot by dot. */
  function detail(b, dt, now = false) {
    const cam = ctx.camera, d = b.mesh.boundingSphere.center.distanceTo(cam.position) * Math.tan(cam.fov * Math.PI / 360) / 0.7; b.isFar = d > (b.isFar ? FULL : LITE); b.x = now ? +b.isFar : clamp(b.x + (b.isFar ? dt : -dt) / SWAP, 0, 1)
    const x = b.x; b.u.uFade.value = b.fade || x; b.w.uFade.value = b.fade || (x > 0 && x < 1 ? x - 1 : 0); b.mesh.layers.mask = x < 1 ? 1 : 0; b.lite.layers.mask = x > 0 ? 5 : 4
  }

  events.on('shot', ({ shooter }) => { const b = live.get(shooter); if (b) b.shotAt = ctx.time.now })
  events.on('damage', ({ victim, dir, amount, part, killed }) => {
    const b = live.get(victim); if (!b || killed) return; (b.hit ||= V()).copy(dir); const k = Math.min(1, amount / 40), local = dir.x * Math.cos(victim.yaw) - dir.z * Math.sin(victim.yaw), ahead = -dir.x * Math.sin(victim.yaw) - dir.z * Math.cos(victim.yaw)
    b.nod.hit(-ahead * k * 0.9); b.wob.hit(local * k * 2.6); if (part === 'head') b.jaw.hit(7 * k + 2); if (part === 'key') { b.wound -= 0.8 * k; b.nod.hit(-1.2) }
  })
  events.on('kill', ({ victim, attacker }) => { const k = attacker && live.get(attacker); if (k) k.laugh = 0.62 }) // clack, clack, clack

  /** For films, menus and tests: is this one drawn here? */
  const has = (a) => live.has(a)
  function update(dt, frustum) {
    const t = performance.now(), cam = ctx.camera
    if (warm && dt) { if (--warm === 2) for (const b of all.slice(0, 2)) { b.mesh.visible = b.lite.visible = true; b.mesh.frustumCulled = b.lite.frustumCulled = false; b.lite.layers.mask = 5; b.mesh.material = b.mat[b === all[0] ? 'blue' : 'red']; b.lite.material = b.far[b === all[0] ? 'blue' : 'red']; b.sk.pos.forEach((p, i) => p.copy(BIND[i]).setY(BIND[i].y - 60)); b.sk.dirty = true } // drawn once out of sight: shader and pictures are on the card before the first one comes
      if (!warm) for (const b of all.slice(0, 2)) { b.mesh.frustumCulled = b.lite.frustumCulled = true; if (!b.actor) b.mesh.visible = b.lite.visible = false } }
    let i = 0
    for (const b of all) {
      if (!b.actor) continue; i++
      if (b.dead) { fallApart(b, dt); if (b.actor) detail(b, dt); continue }
      if (!b.actor.alive || b.actor.kind !== 'nutcracker') { live.delete(b.actor); drop(b); continue }
      const seen = frustum.intersectsSphere(b.mesh.boundingSphere), d = b.mesh.boundingSphere.center.distanceToSquared(cam.position), every = seen ? 1 : d > 625 ? 4 : 2
      b.acc = Math.min(0.1, b.acc + dt); while (b.acc >= STEP) { b.acc -= STEP; for (let k = 0; k < b.used; k++) b.loose[k].step(STEP, physics, clatter) }
      for (let k = 0; k < b.used; k++) { const l = b.loose[k]; if (l.age > 7) l.sink = Math.min(1, l.sink + dt / 1.2) }
      detail(b, dt); b.owed += dt; if ((ctx.time.frame + i) % every) continue; pose(b, Math.min(b.owed, 0.1)); b.owed = 0
    }
    stats.ms = performance.now() - t
  }
  function clear() { for (const b of all) if (b.actor) { live.delete(b.actor); drop(b) } }
  console.info(`[nutcracker] ${made ? 'from Blender' : 'plain shapes'}, ${(fine.index?.count ?? fine.attributes.position.count) / 3} triangles, ${(light.index?.count ?? light.attributes.position.count) / 3} in the light version`)
  return { take, die: (a, info) => { const b = live.get(a); if (b) die(b, info) }, has, update, clear, live, all, stats, NAMES, muzzle: (a) => live.get(a)?.muzzleLocal, parts: NUT.parts }
}
