import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The gun a soldier holds: one shared mesh per weapon id, plus where the hands, butt, sights and muzzle are.
let build = null
export async function loadWeapons() {
  try { build = (await import('../weapons/index.js')).buildWeaponMesh } catch (e) { console.warn('[soldiers] weapons module not available, using simple guns', e?.message) }
}

const LEN = { ar: 0.84, smg: 0.62, shotgun: 0.98, sniper: 1.16, pistol: 0.2 }
function fallback(id) {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x2b2e31, roughness: 0.5, metalness: 0.5 }), L = LEN[id] || 0.8, pistol = id === 'pistol'
  const box = (w, h, l, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat); m.position.set(x, y, z); m.rotation.x = rx; g.add(m) }
  const front = pistol ? 0.15 : L - 0.27
  box(0.034, 0.10, 0.042, 0, -0.06, 0.012, 0.3)
  if (pistol) box(0.028, 0.034, 0.19, 0, 0.015, -0.06)
  else {
    box(0.044, 0.075, 0.24, 0, 0.012, -0.06); box(0.046, 0.052, front * 0.55, 0, 0.018, -0.18 - front * 0.27); box(0.016, 0.016, front * 0.4, 0, 0.026, -front + front * 0.2)
    box(0.034, 0.05, 0.16, 0, 0.004, 0.13); box(0.036, 0.12, 0.03, 0, -0.018, 0.245); box(0.03, 0.04, 0.06, 0, 0.072, -0.06); box(0.026, 0.15, 0.055, 0, -0.10, -0.11, -0.15)
  }
  const mark = (name, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); g.add(o) }
  mark('muzzle', 0, 0.026, -front); mark('rightHand', 0, -0.05, 0.012); mark('leftHand', 0, pistol ? -0.06 : -0.008, pistol ? 0 : -0.30)
  return g
}

const cache = new Map()
/** { meshes: [{geometry, material}], muzzle, left, right, butt, sight, pistol } for a weapon id. */
export function gunSpec(id) {
  if (cache.has(id)) return cache.get(id)
  let g = null
  try { g = build?.(id, { detail: 'world' }) } catch (e) { console.warn('[soldiers] could not build', id, e?.message) }
  if (!g?.isObject3D) g = fallback(id)
  g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true)
  const parts = []; g.traverse((o) => { if (o.isMesh) parts.push(o) })
  let meshes = parts.map((o) => { const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); return { geometry: geo, material: o.material } })
  if (meshes.length > 1 && meshes.every((m) => m.material === meshes[0].material)) {
    const one = mergeGeometries(meshes.map((m) => m.geometry)); if (one) { meshes.forEach((m) => m.geometry.dispose()); meshes = [{ geometry: one, material: meshes[0].material }] }
  }
  const bb = new THREE.Box3(); for (const m of meshes) { m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); bb.union(m.geometry.boundingBox) }
  const at = (n) => { const o = g.getObjectByName(n); return o && o.getWorldPosition(new THREE.Vector3()) }
  const pistol = bb.max.z < 0.13
  const spec = {
    id, meshes, pistol, butt: bb.max.z, length: bb.max.z - bb.min.z, box: bb,
    muzzle: at('muzzle') || new THREE.Vector3(0, 0.02, bb.min.z), right: at('rightHand') || new THREE.Vector3(0, -0.055, 0.012),
    left: at('leftHand') || (pistol ? new THREE.Vector3(0, -0.06, 0) : new THREE.Vector3(0, -0.01, Math.max(-0.32, bb.min.z * 0.55))),
    sight: THREE.MathUtils.clamp(at('sight')?.y ?? bb.max.y - 0.012, 0.03, 0.14), kick: { ar: 1, smg: 0.7, shotgun: 2.3, sniper: 2.5, dmr: 1.6, lmg: 0.9, pistol: 1.4, revolver: 2.2, snowball: 1.2, firework: 2.6 }[id] || 1,
  }
  spec.far = pistol ? 0 : THREE.MathUtils.clamp(spec.butt - spec.left.z - 0.60, 0, 0.2) // extra reach a long gun asks of the left arm
  cache.set(id, spec)
  return spec
}
