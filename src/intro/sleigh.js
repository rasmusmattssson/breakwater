import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Ropes, strapMaterial } from './ropes.js'
import { MODELS } from '../shared/models.js'
import { surface, lampParts, pictures, values, small } from './surfaces.js'

// Santa's sleigh with its team in full gallop. Works in any lit scene:
//   const gltf = (await loadModel('sleigh')).scene
//   const s = createSleigh(gltf, { pairs: 2 }); scene.add(s.group); each frame: s.update(dt)
// Forward is -Z, the origin is on the ground between the runners. The team reaches about 4 + 2.5 x pairs metres ahead.

const R = THREE.MathUtils.degToRad, { lerp, clamp, damp } = THREE.MathUtils
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** Joins the parts of one glTF object into a single mesh: colour in the vertices, roughness, metal and glow in aM. */
export function unify(group, material) {
  const parts = []; group.traverse((o) => { if (o.isMesh) parts.push(o) })
  const geos = parts.map((o) => {
    const g = o.geometry.clone(), n = g.attributes.position.count, aM = new Float32Array(n * 3), name = o.material.name, glow = name.startsWith('lampRed') ? 5 : name.startsWith('lampWarm') ? 2.6 : 0
    for (let i = 0; i < n; i++) { aM[i * 3] = o.material.roughness; aM[i * 3 + 1] = o.material.metalness; aM[i * 3 + 2] = glow }
    g.setAttribute('aM', new THREE.BufferAttribute(aM, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aM', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k)
    const c = g.attributes.color; if (c && c.itemSize === 4) { const q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { q[i * 3] = c.getX(i); q[i * 3 + 1] = c.getY(i); q[i * 3 + 2] = c.getZ(i) } g.setAttribute('color', new THREE.BufferAttribute(q, 3)) }
    return g
  })
  const geometry = mergeGeometries(geos); geos.forEach((g) => g.dispose()); return { geometry, material, skeleton: parts[0].skeleton, bindMatrix: parts[0].bindMatrix }
}
/** The one material of the film's props: paint, metal, fur and lamps in one draw. glow: uniform to dim the lamps. */
export function propMaterial(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...extra }), u = { uGlow: { value: 1 }, uFuzz: { value: 0.35 } }
  m.userData.u = u
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; varying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; uniform float uGlow, uFuzz;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vM.z * uGlow;')
      // fur, wool and velvet catch light at their edge
      .replace('#include <opaque_fragment>', 'outgoingLight += vColor.rgb * uFuzz * smoothstep(.88, .95, vM.x) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * (reflectedLight.indirectDiffuse * 1.5 + reflectedLight.directDiffuse * .8 + .02) / max(vColor.rgb, vec3(.08));\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'film-prop'; return m
}

/** Turns bones by angles about the model's own axes (x: right, y: up, z: back), on top of the pose they were made in. */
export class Bones {
  constructor(skeleton) {
    this.list = {}; const w = new Map()
    skeleton.bones.forEach((b, i) => w.set(b, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(skeleton.boneInverses[i]).invert())))
    for (const b of skeleton.bones) { const bb = w.get(b), pb = w.get(b.parent) || new THREE.Quaternion(); this.list[b.name.replace(/_\d+$/, '')] = { bone: b, pre: pb.clone().invert(), post: bb.clone(), rest: b.position.clone() } }
  }
  turn(name, x = 0, y = 0, z = 0) { const r = this.list[name]; if (r) r.bone.quaternion.setFromEuler(E.set(x, y, z, 'YXZ')).premultiply(r.pre).multiply(r.post) }
  lift(name, y) { const r = this.list[name]; r.bone.position.copy(r.rest); v.set(0, y, 0).applyQuaternion(r.pre); r.bone.position.add(v) }
}
const E = new THREE.Euler(), v = V()

/** Smooth closed curve through [phase, degrees] keys. */
const cycle = (keys) => { const N = 64, t = new Float32Array(N + 1), n = keys.length
  const at = (i) => { const k = ((i % n) + n) % n; return [keys[k][0] + Math.floor(i / n), keys[k][1]] }
  for (let j = 0; j <= N; j++) { const p = j / N; let i = 0; while (at(i + 1)[0] <= p) i++; if (p < at(i)[0]) i--; const [t0, a] = at(i - 1), [t1, b] = at(i), [t2, c] = at(i + 1), [t3, d] = at(i + 2), h = t2 - t1, u = (p - t1) / h, m1 = (c - a) / (t2 - t0) * h, m2 = (d - b) / (t3 - t1) * h; t[j] = R(((2 * u ** 3 - 3 * u * u + 1) * b) + ((u ** 3 - 2 * u * u + u) * m1) + ((-2 * u ** 3 + 3 * u * u) * c) + ((u ** 3 - u * u) * m2)) }
  return (p) => { p = (p - Math.floor(p)) * N; const i = Math.floor(p); return t[i] + (t[Math.min(N, i + 1)] - t[i]) * (p - i) } }
// joint angles over one stride; phase 0 is the moment the foot would touch the ground
const FORE = [cycle([[0, 24], [0.22, -18], [0.36, -40], [0.55, -12], [0.78, 38], [0.9, 40]]), cycle([[0, 6], [0.22, 0], [0.36, 6], [0.52, 62], [0.7, 48], [0.86, 8]]), cycle([[0, 0], [0.25, 0], [0.38, -24], [0.53, -104], [0.68, -84], [0.84, -8], [0.93, 2]]), cycle([[0, 12], [0.15, 32], [0.32, -8], [0.46, -58], [0.66, -46], [0.86, 6]])]
const HIND = [cycle([[0, 34], [0.24, -10], [0.4, -36], [0.58, -4], [0.78, 44], [0.92, 44]]), cycle([[0, -4], [0.26, 10], [0.4, 22], [0.56, -42], [0.74, -40], [0.92, -8]]), cycle([[0, 0], [0.26, -8], [0.4, -24], [0.56, 54], [0.74, 46], [0.92, 2]]), cycle([[0, 10], [0.15, 30], [0.36, -14], [0.52, -54], [0.7, -40], [0.9, 4]])]
const LEGS = [['FL', FORE, 0.44], ['FR', FORE, 0.54], ['HL', HIND, 0.02], ['HR', HIND, 0.12]]

export function createSleigh(gltf, { pairs = 4, shadows = true, material = propMaterial() } = {}) {
  const pack = Object.values(MODELS).find((m) => m.scene === gltf) || {}, own = !!pack.deer, packs = own ? [pack] : [pack, MODELS.reindeer, MODELS.santa].filter(Boolean) // the match has everything in one pack, small; the film has three, large
  const from = [gltf, ...(own ? [pack.deer, pack.santa] : pack.hullColor ? [MODELS.reindeer?.scene, MODELS.santa?.scene, pack.cast] : [])].filter(Boolean).map((g) => (g.scene.updateMatrixWorld(true), g.scene)), group = new THREE.Group(), H = {}, mine = []; group.name = 'sleigh-team'
  const find = (n) => { for (const g of from) { const o = g.getObjectByName(n); if (o) return o } }
  const u = Object.assign(material.userData.u ||= {}, { ...values(), ...material.userData.u }) // one set of numbers for everything on the sleigh
  const add = (o, parent) => { o.castShadow = o.receiveShadow = shadows; o.frustumCulled = false; parent.add(o); return o }
  const skins = {}
  /** The surface called name, with its pictures from whichever pack has them. */
  const skin = (name, look) => { if (skins[name]) return skins[name]; const from = packs.find((m) => m[name + 'Color']); if (!from) return null; let set = pictures(from, name); if (own) { set = small(set, 1024); mine.push(set) } const m = surface(set, u, look); m.name = name; mine.push(m); return (skins[name] = m) }
  const LOOK = { coat: { fine: 0.5, per: 30, fuzz: 0.5 }, tack: { fine: 0.8, per: 26, fuzz: 0.1 }, suit: { fine: 0.6, per: 30, fuzz: 0.35 }, wool: { fine: 0.3, per: 30, fuzz: 0.6 }, face: { fine: 0.25, per: 18, fuzz: 0.12 } }
  // sleigh
  const sleigh = new THREE.Group(); group.add(sleigh); const parts = {}
  if (pack.hullColor) { // the carved and lacquered one: pictures baked in Blender, lamps and glass as materials of their own
    const lamps = lampParts(u), mats = { hull: skin('hull', { fine: 1, per: 34 }), fit: skin('fit', { fine: 1, per: 30, fuzz: 0.25 }), ...lamps }; mine.push(...Object.values(lamps))
    for (const n of ['body', 'runnerL', 'runnerR']) { const g = parts[n] = new THREE.Group(), o = find(n).clone(); g.name = n; g.add(o); sleigh.add(g); o.traverse((m) => { if (!m.isMesh) return; const k = m.material.name.replace(/\.\d+$/, ''); m.material = mats[k] || mats.fit; m.castShadow = shadows && k !== 'glass'; m.receiveShadow = shadows; m.frustumCulled = false; if (k === 'glass') m.renderOrder = 5 }) }
  } else for (const n of ['body', 'runnerL', 'runnerR']) { const q = unify(find(n), material); parts[n] = add(new THREE.Mesh(q.geometry, material), sleigh); parts[n].name = n; mine.push(q.geometry) }
  for (const n of ['lampRed', 'lampHead', 'hitchL', 'hitchR', 'seat']) { H[n] = new THREE.Object3D(); H[n].position.copy(find(n).position); sleigh.add(H[n]) }
  /** A skinned copy with bones of its own. far: a light version of the same body, shown at a distance and used for the shadow. */
  const skinned = (name, mesh, far) => {
    const node = find(name), pieces = []; find(mesh).traverse((o) => { if (o.isSkinnedMesh && skin(o.material.name.replace(/\.\d+$/, ''), LOOK[o.material.name.replace(/\.\d+$/, '')])) pieces.push(o) })
    const real = pieces.length > 0, u = H['geo' + name] ||= real ? { skeleton: pieces[0].skeleton } : unify(find(mesh), material), map = new Map(), root = new THREE.Group()
    const copy = (b) => { const c = new THREE.Bone(); c.name = b.name; c.position.copy(b.position); c.quaternion.copy(b.quaternion); map.set(b, c); for (const k of b.children) if (k.isBone) c.add(copy(k)); return c }
    for (const k of node.children) if (k.isBone) root.add(copy(k))
    const inv = u.skeleton.boneInverses.map((m) => m.clone()), sk = new THREE.Skeleton(u.skeleton.bones.map((b) => map.get(b)), inv), dress = (g, mat, k = sk) => { const m = new THREE.SkinnedMesh(g, mat); m.bind(k, new THREE.Matrix4()); m.bindMode = 'attached'; return add(m, root) }
    root.updateMatrixWorld(true); const rest = sk.bones.map((b) => b.matrixWorld.clone().invert()), d = { root, skel: sk, bones: new Bones(sk), rest, near: [], far: [], ghost: [] }
    if (!real) { d.mesh = dress(u.geometry, material); return d }
    for (const o of pieces) d.near.push(dress(o.geometry, skin(o.material.name.replace(/\.\d+$/, ''))))
    d.mesh = d.near[0]
    const g = far && far.scene.getObjectByName(mesh); if (g) { // the light one hangs on the same bones, in the order it knows them
      g.traverse((o) => { if (!o.isSkinnedMesh) return; const k = new THREE.Skeleton(o.skeleton.bones.map((b) => sk.bones.find((q) => q.name === b.name)), o.skeleton.boneInverses.map((m) => m.clone())), mat = skin(o.material.name.replace(/\.\d+$/, '')); (d.skels ||= []).push(k); d.far.push(dress(o.geometry, mat, k)); if (shadows) { const s = dress(o.geometry, ghost, k); s.receiveShadow = false; d.ghost.push(s) } })
      for (const m of d.near) m.castShadow = false
    }
    d.level = (near) => { for (const m of d.near) m.visible = near; for (const m of d.far) m.visible = !near; for (const m of d.ghost) m.visible = near }; if (d.far.length) d.level(true)
    return d
  }
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); mine.push(ghost) // seen only by the moon: the shadow of a fine body is cast by its light version
  const own_ = [], light = []; if (pack.lite && shadows) for (const n of ['body', 'runnerL', 'runnerR']) { // the same for the sleigh, in shots where many things cast shadows
    const o = pack.lite.scene.getObjectByName(n); if (!o || !parts[n]) continue; pack.lite.scene.updateMatrixWorld(true); parts[n].traverse((m) => { if (m.isMesh && m.castShadow) own_.push(m) })
    o.traverse((m) => { if (!m.isMesh || !/^(hull|fit)/.test(m.material.name)) return; const k = new THREE.Mesh(m.geometry, ghost); k.applyMatrix4(m.matrixWorld); k.castShadow = true; k.frustumCulled = k.visible = false; parts[n].add(k); light.push(k) })
  }
  // Santa
  const santa = skinned('santa', 'santaMesh'); H.seat.add(santa.root)
  // the team
  const deer = []
  for (let i = 0; i < pairs * 2; i++) {
    const d = skinned('deer', 'deerMesh', own ? null : MODELS.reindeer?.lite), row = Math.floor(i / 2), side = i % 2 ? 1 : -1; group.add(d.root)
    Object.assign(d, { row, side, home: V(side * 0.62, 0, -5.0 - row * 2.55), phase: (i * 0.37) % 1 * 0.16 + row * 0.12, rate: 1 + ((i * 0.618) % 1 - 0.5) * 0.05, size: 0.97 + ((i * 0.41) % 1) * 0.07, panic: 0, look: 0, pos: V(), hang: 0 }); d.root.scale.setScalar(d.size); deer.push(d)
  }
  const real = !!skins.tack, straps = real ? strapMaterial() : undefined, ropes = new Ropes(pairs * 2 * 26 + 40, straps, real ? 8 : 5); group.add(ropes.mesh)
  const w = { group, sleigh, parts, u, santa, deer, ropes, material, marks: H, gait: 0, speed: 1, stride: 1.9, bend: 0, climb: 0, bob: 1, reins: 1, whip: 0, t: 0, update }
  const p1 = V(), p2 = V(), p3 = V(), hand = { L: V(), R: V() }
  const local = (d, bone, x, y, z, out) => d.bones.list[bone].bone.localToWorld(out.set(x, y, z))
  /** Point on the body of a reindeer, given in its standing pose, carried by a bone. */
  const carried = (d, bone, x, y, z, out) => { const i = d.skel.bones.indexOf(d.bones.list[bone].bone); return out.set(x, y, z).applyMatrix4(d.rest[i]).applyMatrix4(d.bones.list[bone].bone.matrixWorld) }
  const inv = new THREE.Matrix4()

  function gallop(d, dt) {
    const B = d.bones, p = w.gait * d.rate + d.phase, amp = lerp(0.35, 1, clamp(w.speed, 0, 1)), s = Math.sin, t = w.t, P = d.panic, j = d.row * 1.7 + d.side
    const c = p * Math.PI * 2
    const rock = s(c + 0.6) * 0.10 * amp, flex = s(c - 0.5) * 0.16 * amp
    B.turn('spine', rock + P * s(t * 9 + j) * 0.12, P * s(t * 7 + j * 2) * 0.1, P * s(t * 8 + j) * 0.12); B.turn('chest', flex * 0.5); B.turn('hips', -flex)
    B.lift('spine', s(c - 1.1) * 0.075 * amp * w.bob)
    B.turn('neck', -0.10 - rock * 0.9 - flex * 0.3 + P * (0.35 + s(t * 11 + j) * 0.2), d.look * 0.4 + P * s(t * 6 + j) * 0.25); B.turn('neck2', -rock * 0.5 + 0.05 + P * 0.2, d.look * 0.4); B.turn('head', 0.10 + rock * 0.4 + s(c + 2.2) * 0.05 - P * 0.25, d.look * 0.4, P * s(t * 10 + j) * 0.2)
    B.turn('tail', 0.5 + s(c * 2) * 0.35, s(c) * 0.3)
    for (const [n, K, off] of LEGS) {
      const q = p - off, out = (n[1] === 'L' ? -1 : 1), kick = P * s(t * (10 + off * 7) + j * 3 + off * 20)
      for (let i = 0; i < 4; i++) B.turn(n + (i + 1), K[i](q) * amp + kick * [0.6, 0.5, -0.5, -0.3][i] - (i === 0 ? rock * 0.5 : 0), 0, i === 0 ? out * (0.03 + P * 0.15) : 0)
    }
  }
  function pose(dt) { // Santa: hands on the reins, moving with the pull of the team
    const B = santa.bones, s = Math.sin, t = w.t, g = w.gait * 6.283, k = w.whip, r = w.reins
    B.turn('chest', -0.06 + s(g) * 0.025 + w.lean * 0.6, s(t * 0.7) * 0.05, -w.bend * 0.4 + w.roll * 0.6); B.turn('head', 0.05 - s(g) * 0.02 + w.nod, w.turn, s(t * 0.9) * 0.03 - w.roll * 0.4)
    const pull = s(g) * 0.10 * r
    B.turn('armL', 0.15 + pull + w.haul * -0.7, 0, 0.05 - w.haul * 0.25); B.turn('armR', 0.15 + s(g + 0.7) * 0.10 * r + k * 1.7 - w.haul * 0.7, 0, -0.05 - k * 0.25 + w.haul * 0.25)
    B.turn('foreL', 0.18 - pull * 0.6 + w.haul * 0.9); B.turn('foreR', 0.18 - s(g + 0.7) * 0.06 + k * 0.7 + w.haul * 0.9); B.turn('handL', -0.1); B.turn('handR', -0.1 + k * 0.5)
  }
  Object.assign(w, { lean: 0, roll: 0, nod: 0, turn: 0, haul: 0 })
  function update(dt) {
    w.t += dt; w.gait += dt * w.stride * w.speed
    for (const d of deer) {
      const z = -d.home.z, b = w.bend // the line curves: every row follows the one in front
      d.root.position.set(d.home.x + b * z * z * 0.05 + d.pos.x, d.home.y + w.climb * z * z * 0.05 + d.pos.y + Math.sin(w.t * 1.3 + d.row) * 0.05 * w.bob, d.home.z + Math.abs(b) * z * z * 0.012 + d.pos.z)
      d.root.rotation.set(w.climb * z * 0.1, -b * z * 0.1, -b * 0.5 + d.side * 0.02, 'YXZ'); gallop(d, dt)
    }
    pose(dt); group.updateMatrixWorld(true)
    // harness: a trace on both sides of every animal, and the reins
    inv.copy(ropes.mesh.matrixWorld).invert(); ropes.begin()
    const L = (a, b, o) => ropes.line(a.applyMatrix4(inv), b.applyMatrix4(inv), o), strap = 0x7a1218
    for (const d of deer) {
      const back = deer.find((q) => q.row === d.row - 1 && q.side === d.side)
      for (const s of [-1, 1]) {
        carried(d, 'hips', s * 0.2, 0.91, 0.6, p1)
        if (back) carried(back, 'chest', s * 0.2, 0.98, -0.5, p2); else w.marks[s * 0.2 + d.side * 0.62 < 0 ? 'hitchL' : 'hitchR'].getWorldPosition(p2)
        L(p1, p2, real ? { sag: 0.05, n: 4, w: 0.016, thick: 0.25, color: 0x7a3d22 } : { sag: 0.05, n: 4, w: 0.013, color: strap })
      }
    }
    carried(santa, 'handL', -0.185, 0.325, -0.45, hand.L); carried(santa, 'handR', 0.185, 0.325, -0.45, hand.R)
    if (w.reins > 0.01) for (const d of deer) { // each rein runs over the backs to its bit
      const k = d.side < 0 ? 'L' : 'R'; let from = p1.copy(hand[k])
      for (let r = 0; r < d.row; r++) { const q = deer[r * 2 + (d.side < 0 ? 0 : 1)]; carried(q, 'chest', d.side * -0.05 + (d.row - r) * 0.012, 1.25, -0.15, p2); p3.copy(p2); L(from, p2, { sag: r ? 0.04 : 0.16, n: r ? 3 : 7, w: real ? 0.009 : 0.006, thick: real ? 0.3 : 1, color: real ? 0x6b3a22 : 0x2a1a12 }); from = p1.copy(p3) }
      carried(d, 'head', d.side * -0.05, 1.41, -1.15, p2); L(from, p2, { sag: d.row ? 0.05 : 0.18, n: d.row ? 4 : 8, w: real ? 0.009 : 0.006, thick: real ? 0.3 : 1, color: real ? 0x6b3a22 : 0x2a1a12 })
    }
    ropes.end()
  }
  w.dispose = () => { ropes.dispose(); for (const m of mine) m.dispose(); H.geosanta.geometry?.dispose(); H.geodeer?.geometry?.dispose(); straps?.dispose(); material.dispose(); for (const d of [santa, ...deer]) { d.skel.dispose(); for (const k of d.skels || []) k.dispose() } }
  /** true: the light sleigh casts the shadow of the fine one. */
  w.cheap = (on) => { if (!light.length) return; for (const m of own_) m.castShadow = !on; for (const m of light) m.visible = on }
  /** Fine bodies near the eye (a point in the world), light ones further away. */
  w.detail = (eye, near = 9) => { for (const d of deer) if (d.far.length) d.level(p1.setFromMatrixPosition(d.root.matrixWorld).distanceTo(eye) < near) }
  let tri = 0; group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) tri += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3 }); w.triangles = tri; w.ready = Promise.all(mine.map((m) => m.ready))
  update(0); return w
}
