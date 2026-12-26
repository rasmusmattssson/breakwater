import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { loadModel } from '../shared/models.js'
import { surface, pictures, lampParts, values } from './surfaces.js'

// The film's gate and presents (blender/intro_things.py) put together: the gate from pillars, leaves, a beam and lengths of wall, whole and blown up, the watchtowers beside it, four different presents.
// Every part comes with a place in its own texture set. If a file is missing the set keeps its simple shapes.
const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S3 = new THREE.Vector3()
const at = (g, x, y, z, ry = 0, { rx = 0, rz = 0, s = 1, flip = false } = {}) => {
  g = g.clone(); if (flip) { g.scale(-1, 1, 1); const a = g.index.array.slice(); for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t } g.setIndex(new THREE.BufferAttribute(a, 1)) }
  return g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S3.set(s, s, s)))
}
/** The file stores small whole numbers; moving parts about needs real ones. */
const floats = (a) => { const n = a.count, k = a.itemSize, o = new Float32Array(n * k), get = ['getX', 'getY', 'getZ']; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) o[i * k + j] = a[get[j]](i); return new THREE.BufferAttribute(o, k) }
/** { part: { surface name: geometry } } */
function partsOf(scene) {
  const out = {}; scene.updateMatrixWorld(true); scene.traverse((o) => { if (!o.isMesh) return; let p = o; while (p && !/^(pillarB?|door|lintel|wall|tower|rubble|gift\d(Far)?|bit\d)(_\d+|\.\d+)?$/.test(p.name)) p = p.parent; const k = (p?.name || '').replace(/[_.]\d+$/, ''); if (!k) return; const g = new THREE.BufferGeometry(); g.setIndex(o.geometry.index.clone()); for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, floats(o.geometry.attributes[n])); g.applyMatrix4(o.matrixWorld); (out[k] ||= {})[o.material.name.replace(/\.\d+$/, '')] = g }); return out
}
/** Bends a leaf of the gate as if it had been hit in the middle. */
function buckle(g, k) {
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 2.2, y = p.getY(i) - 2.6, r = Math.hypot(x, y); p.setZ(i, p.getZ(i) + k * (0.95 * Math.exp(-((r / 1.9) ** 2)) + 0.10 * Math.sin(x * 3.1 + y * 1.7) * Math.exp(-((r / 3.4) ** 2)))); p.setX(i, p.getX(i) + 0.10 * Math.sin(y * 1.9) * k) } g.computeVertexNormals(); return g
}

export async function loadProps() {
  const [gm, wm] = await Promise.all([loadModel('filmGate'), loadModel('filmGifts')]), out = {}
  if (gm?.scene) {
    const G = partsOf(gm.scene.scene), u = values(), mats = { gate: surface(pictures(gm, 'gate'), u, { fine: 1.1, per: 110, normal: 1.25 }), ...lampParts(u) }
    G.doorB = {}; for (const k in G.door) G.doorB[k] = k === 'gate' ? buckle(G.door[k].clone(), 1) : null
    const put = (list) => { // one mesh for each surface of many placed parts
      const by = {}; for (const [part, ...a] of list) for (const n in G[part]) if (G[part][n]) (by[n] ||= []).push(at(G[part][n], ...a))
      const o = new THREE.Group(); for (const n in by) { const m = new THREE.Mesh(mergeGeometries(by[n]), mats[n] || mats.gate); by[n].forEach((g) => g.dispose()); m.castShadow = m.receiveShadow = n === 'gate'; m.frustumCulled = false; o.add(m) } return o
    }
    const w = [['pillar', -6.5, 0, 0], ['pillar', 6.5, 0, 0, 0, { flip: true }], ['door', 0, 0, 0], ['door', 0, 0, 0, 0, { flip: true }], ['lintel', 0, 0, 0]], b = [['pillarB', -6.5, 0, 0], ['pillarB', 6.5, 0, 0, 0, { flip: true, s: 0.94 }], ['rubble', 0, 0, 1], ['rubble', -3.5, 0, 3.2, 2.2, { s: 0.7 }], ['rubble', 5.2, 0, 2.6, 4.1, { s: 0.85 }], ['doorB', 4.4, 0.55, 5.4, 0.5, { rx: 1.38, rz: 0.1 }], ['doorB', -4.2, 0, 0.6, -1.0, { flip: true, rz: -0.10 }], ['lintel', -1.4, -5.6, 1.4, 0.24, { rz: 0.27 }]]
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const x = s * (11.5 + i * 6), q = ['wall', x, 0, 0, 0, { flip: i % 2 === 1 }]; w.push(q); b.push(i > 0 ? q : ['wall', x + s * 0.6, -0.5, 0.9, s * 0.25, { rx: 0.5, rz: s * -0.12 }]) }
    out.gate = { whole: put(w), broken: put(b), tower: () => put([['tower', 0, 0, 0]]), u, mats }
  }
  if (wm?.scene) {
    const G = partsOf(wm.scene.scene), u = values(), mat = surface(pictures(wm, 'gifts'), u, { fine: 0.5, per: 14 })
    out.gifts = [0, 1, 2, 3].map((i) => ({ near: Object.values(G['gift' + i])[0], far: Object.values(G[`gift${i}Far`] || G['gift' + i])[0], mat })); if (G.bit0) out.bits = [0, 1, 2, 3].map((i) => ({ geo: Object.values(G['bit' + i])[0], long: [0.46, 0.42, 0.5, 0.3][i], mat }))
  }
  return out
}
