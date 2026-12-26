import * as THREE from 'three'
import { loadModel } from '../shared/models.js'
import { small } from '../intro/surfaces.js'
import { createThings, bakedMaterial, pictures } from './baked.js'
import { createBulbs } from './xmas.js'

// Santa's reindeer resting on the container roofs. They are the animals from the opening film (src/models/sleigh-deer*),
// in a standing or a grazing pose. They come in after the map is there: nothing waits for them, and without the model the roofs stay empty.

const POSES = { stand: { neck: [-0.10, 0.18], neck2: [-0.08, 0.20], head: [0.10, 0.12] }, graze: { chest: [-0.16, 0], neck: [-1.05, -0.10], neck2: [-0.55, -0.12], head: [0.30, 0] } }

/** One pose of the skinned animal as plain shapes: { coat, tack }. */
function frozen(scene, pose) {
  const out = {}, bones = [], P = new THREE.Vector3(), N = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), I = new THREE.Vector4(), W = new THREE.Vector4(), M3 = new THREE.Matrix3(), turn = new THREE.Quaternion(), e = new THREE.Euler()
  scene.traverse((o) => { const k = o.isBone && pose[o.name]; if (k) { bones.push([o, o.quaternion.clone()]); o.quaternion.multiply(turn.setFromEuler(e.set(k[0], k[1], 0))) } }); scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    if (!o.isSkinnedMesh) return
    const src = o.geometry, a = src.attributes, n = a.position.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), mats = o.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, o.skeleton.boneInverses[i]).multiply(o.bindMatrix)), turns = mats.map((m) => new THREE.Matrix3().setFromMatrix4(m))
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(a.position, i); w.fromBufferAttribute(a.normal, i); I.fromBufferAttribute(a.skinIndex, i); W.fromBufferAttribute(a.skinWeight, i); P.set(0, 0, 0); N.set(0, 0, 0)
      for (let k = 0; k < 4; k++) { const f = W.getComponent(k); if (!f) continue; const j = I.getComponent(k); P.addScaledVector(_a.copy(v).applyMatrix4(mats[j]), f); N.addScaledVector(_a.copy(w).applyMatrix3(turns[j]), f) }
      P.toArray(p, i * 3); N.normalize().toArray(q, i * 3)
    }
    const g = new THREE.BufferGeometry(); g.index = src.index; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', a.uv); g.userData.rest = a.position; out[o.material.name.replace(/\.\d+$/, '')] = g
  })
  for (const [b, was] of bones) b.quaternion.copy(was); scene.updateMatrixWorld(true); return out
}
/** A coarse copy for far away: points that lie in the same small cube (and close together in the picture) become one. */
function coarse(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, at = new Map(), to = new Uint32Array(P.count), keep = [], idx = [], r = Math.round
  for (let i = 0; i < P.count; i++) { const k = `${r(P.getX(i) / cell)},${r(P.getY(i) / cell)},${r(P.getZ(i) / cell)},${r(U.getX(i) * 14)},${r(U.getY(i) * 14)}`; let j = at.get(k); if (j === undefined) { j = keep.length; at.set(k, j); keep.push(i) } to[i] = j }
  for (let i = 0; i < g.index.count; i += 3) { const a = to[g.index.getX(i)], b = to[g.index.getX(i + 1)], c = to[g.index.getX(i + 2)]; if (a !== b && b !== c && a !== c) idx.push(a, b, c) }
  const o = new THREE.BufferGeometry(), p = [], n = [], u = []; for (const i of keep) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); u.push(U.getX(i), U.getY(i)) }
  o.setIndex(idx); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return o
}
const _a = new THREE.Vector3(), breath = () => new Promise((r) => setTimeout(r, 30))

/** places: [{ at: Matrix4, graze }]. Returns { group, update(camera) } at once; the animals follow. */
export function createDeer(places, world, renderer, camera, scene) {
  const group = new THREE.Group(), out = { group, update() {} }; group.name = 'reindeer'; if (!places.length) return out
  loadModel('reindeer').then(async (m) => {
    if (!m?.lite?.scene || !m.coatColor) return
    const kinds = {}, list = [], bulbs = [], mats = {}, p = new THREE.Vector3()
    for (const [n, o] of [['coat', { fine: 0.6, per: 12, fuzz: 0.5 }], ['tack', { fine: 0.8, per: 10, fuzz: 0.1 }]]) { const set = small(pictures(m, n), 1024); await set.ready; mats[n] = bakedMaterial(set, world, { ...o, key: 'baked' }) }
    for (const name of Object.keys(POSES)) {
      const mine = places.filter((q) => !!q.graze === (name === 'graze')); if (!mine.length) continue
      await breath(); const parts = frozen(m.lite.scene, POSES[name]); for (const k in parts) if (mats[k]) { kinds[`${name} ${k}`] = { full: parts[k], lite: coarse(parts[k], k === 'coat' ? 0.045 : 0.034), near: 14, material: mats[k], shadow: false, mirror: false }; for (const q of mine) list.push({ kind: `${name} ${k}`, at: q.at }) }
      // small lamps wound through the antlers and along the harness
      const spots = []; for (const [k, gap, where] of [['tack', 0.14, (y) => y > 1.66], ['coat', 0.15, (y, z) => y > 1.0 && z < -0.42 && z > -0.92], ['tack', 0.19, (y, z) => y > 0.8 && y < 1.5 && z > -0.5]]) { const a = parts[k]?.attributes.position, r = parts[k]?.userData.rest; if (!a) continue; for (let i = 0; i < a.count; i += 3) if (where(r.getY(i), r.getZ(i))) { p.fromBufferAttribute(a, i); if (spots.every((s) => s.distanceToSquared(p) > gap * gap)) spots.push(p.clone()) } }
      for (const q of mine) spots.slice(0, 70).forEach((s, i) => { p.copy(s).applyMatrix4(q.at); bulbs.push([p.x, p.y, p.z, 0.017, 1.0 * 0.62, 0.62 * 0.62, 0.27 * 0.62, (i * 0.37) % 1]) })
    }
    const things = createThings(list, kinds); group.add(things.group); if (bulbs.length) group.add(createBulbs(bulbs, world.shared)); await breath()
    group.visible = false; try { await renderer.compileAsync(group, camera, scene) } catch { /* they are made ready when first seen */ } group.visible = true; out.update = things.update
  }).catch((e) => console.warn('[world] the reindeer stay at home', e))
  return out
}
