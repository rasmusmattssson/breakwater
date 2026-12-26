import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bakedMaterial, pictures } from './baked.js'
import { thin } from './blocks.js'
import { noise3 } from './stone.js'
import { ARENA } from './const.js'

// The gate towards the woods, as the film left it: the stumps of its two pillars, a torn piece of each leaf, and one whole leaf face down in the snow.
// The shapes are the film's own, made to fill what stops bodies and bullets there (P.fence in industry.js).
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

function read(scene) {
  const out = {}; scene.updateMatrixWorld(true)
  scene.traverse((o) => {
    if (!o.isMesh || !/^gate/.test(o.material.name)) return; let p = o; while (p && !/^(pillarB|door|rubble)([_.]\d+)?$/.test(p.name)) p = p.parent; if (!p) return
    const s = o.geometry.attributes, n = s.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), v = V(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld)
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(s.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3); U[i * 2] = s.uv.getX(i); U[i * 2 + 1] = s.uv.getY(i) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex([...o.geometry.index.array]); out[p.name.replace(/[_.]\d+$/, '')] = g
  }); return out
}
/** Loose pieces of a shape: [{ tris: [first index of each triangle], lo, hi }] */
function pieces(g) {
  const P = g.attributes.position, I = g.index, key = new Map(), id = new Uint32Array(P.count); for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 1000)},${Math.round(P.getY(i) * 1000)},${Math.round(P.getZ(i) * 1000)}`; if (!key.has(k)) key.set(k, key.size); id[i] = key.get(k) }
  const up = Uint32Array.from({ length: key.size }, (_, i) => i), f = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x }, out = new Map(), v = V()
  for (let i = 0; i < I.count; i += 3) { const a = f(id[I.getX(i)]); up[f(id[I.getX(i + 1)])] = a; up[f(id[I.getX(i + 2)])] = f(a) }
  for (let i = 0; i < I.count; i += 3) { const r = f(id[I.getX(i)]); let q = out.get(r); if (!q) out.set(r, q = { tris: [], box: new THREE.Box3() }); q.tris.push(i); for (let c = 0; c < 3; c++) q.box.expandByPoint(v.fromBufferAttribute(P, I.getX(i + c))) } return [...out.values()]
}
const only = (g, tris) => { const o = g.clone(), I = g.index; o.setIndex(tris.flatMap((i) => [I.getX(i), I.getX(i + 1), I.getX(i + 2)])); return o }
const move = (g, f) => { const P = g.attributes.position, p = V(); for (let i = 0; i < P.count; i++) { f(p.fromBufferAttribute(P, i)); P.setXYZ(i, p.x, p.y, p.z) } return g }
/** Leaves out the points no triangle uses. */
const pack = (g) => { const I = g.index.array, to = new Map(), idx = [], list = []; for (const i of I) { if (!to.has(i)) { to.set(i, list.length); list.push(i) } idx.push(to.get(i)) } const o = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], w = a.itemSize, r = new Float32Array(list.length * w); list.forEach((i, j) => { for (let q = 0; q < w; q++) r[j * w + q] = a.array[i * w + q] }); o.setAttribute(k, new THREE.BufferAttribute(r, w)) } o.setIndex(idx); return o }
const placed = (g, x, y, z, yaw = 0, pitch = 0, roll = 0, flip = false) => { g = g.clone(); if (flip) { const I = g.index.array.slice(); for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t } g.setIndex(new THREE.BufferAttribute(I, 1)); g.scale(-1, 1, 1) } return g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')), V(1, 1, 1))) }

export function gateKind(model, world) {
  const G = model?.scene && read(model.scene.scene); if (!G?.pillarB || !G.door) return null
  const F = ARENA.fence, n1 = noise3(77), all = []
  // pillars: four metres deep in the film, 1.1 here. The middle is taken out, the faces keep their size.
  const pillar = move(pack(only(G.pillarB, pieces(G.pillarB).filter((q) => q.box.min.z < 1.5 || q.box.max.y > 1.5).flatMap((q) => q.tris))), (p) => { const s = Math.sign(p.z), a = Math.abs(p.z); p.z = a <= 2 ? s * Math.max(0, a - 1.45) : s * (0.55 + (a - 2) * 0.28); const q = Math.abs(p.x); if (q > 2) p.x = Math.sign(p.x) * (2 + (q - 2) * 0.16); p.y *= 1.1 })
  for (const s of [-1, 1]) all.push(placed(pillar, s * 6.45, 0, F, 0, 0, 0, s > 0))
  // the leaves: planks and steel, without the wreath and the bow
  const parts = pieces(G.door).filter((q) => { const c = q.box.getCenter(V()); return !(q.box.max.z > 0.4 && Math.hypot(c.x + 2.2, c.y - 4.15) < 1.2) }), I = G.door.index, P = G.door.attributes.position, mid = (i) => [0, 1, 2].reduce((v, c) => v.add(V().fromBufferAttribute(P, I.getX(i + c))), V()).divideScalar(3)
  const torn = pack(only(G.door, parts.flatMap((q) => q.tris).filter((i) => { const c = mid(i), k = n1(c.x * 3.2, 1, 4) * 0.35; return c.x < -2.42 + 0.18 * n1(c.y * 2.3, 6, 1) && c.y < 3.35 + k }))); move(torn, (p) => { p.x += 3.44; p.y -= 1.76; p.z += 0.20 * Math.exp(-((p.x - 0.7) ** 2 + (p.y - 0.9) ** 2) / 0.7) + 0.05 * Math.sin(p.x * 3.1 + p.y * 2.2) - 0.08 }); torn.computeVertexNormals()
  for (const s of [-1, 1]) { const g = placed(torn, 0, 0, 0, s * Math.PI / 2, 0, 0, s > 0); all.push(placed(g, s * (4.5 + 0.2), 1.75, F + s * 1.3, s * 0.5, 0, s * 0.2)) }
  const flat = pack(only(G.door, parts.flatMap((q) => q.tris))); move(flat, (p) => { p.x += 2.25; p.y -= 3; p.z += 0.05 * n1(p.x * 0.9, p.y * 0.9, 2) }); all.push(placed(flat, 0.35, 0.055, F - 3.0, 0.42, Math.PI / 2, 0.012))
  // what lies about: only what a boot can step over
  if (G.rubble) { const small = pieces(G.rubble).filter((q) => { const s = q.box.getSize(V()); return Math.max(s.x, s.y, s.z) < 0.85 && q.tris.length > 100 }); small.forEach((q, i) => { const c = q.box.getCenter(V()), g = pack(only(G.rubble, q.tris)); for (let k = 0; k < 4; k++) { const a = i * 2.4 + k * 1.7, r = 2.2 + 3.4 * Math.abs(n1(i * 3.1, k * 2.7, 5)) * 1.6, x = Math.cos(a) * r * 1.2, z = F + Math.sin(a) * r * 0.75, o = placed(g, -c.x, -c.y, -c.z); o.scale(0.42, 0.42, 0.42); if (Math.abs(x) > 4.2 && Math.abs(z - F) < 0.9) continue; { const sz = q.box.getSize(V()), stand = sz.y > Math.min(sz.x, sz.z) * 1.6 ? Math.PI / 2 : 0, w = placed(o, x, 0, z, a * 3, stand * (sz.z < sz.x ? 1 : 0) + 0.2 * Math.sin(a * 5), stand * (sz.z < sz.x ? 0 : 1) + 0.2 * Math.cos(a * 7)); w.computeBoundingBox(); w.translate(0, -w.boundingBox.min.y - 0.025, 0); all.push(w) } /* flat side down, a little sunk in */ } }) }
  const full = mergeGeometries(all.map((g) => { g.deleteAttribute('uv1'); return g })); full.computeBoundingSphere()
  return { full, lite: thin(full, 0.07), near: 24, thin: 0.16, material: bakedMaterial(pictures(model, 'gate'), world, { fine: 0.9, per: 90, key: 'gate', edit: (s) => { s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', 'diffuseColor.rgb = diffuseColor.rgb*1.35+vec3(.090,.083,.076)*(.45+gFine.r*1.1)+vec3(.115,.115,.120)*smoothstep(.50,.12,vWP.y)*smoothstep(.25,.65,gFine.g+gFine.a*.4-.1);\n#include <alphamap_fragment>').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= smoothstep(.15,.55,vWP.y);').replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('* aoMapIntensity + 1.0;', '* aoMapIntensity + 1.0; ambientOcclusion = max(ambientOcclusion, .6*smoothstep(.55,.15,vWP.y)); /* some of this lay buried in the film */')).replace(', .06, 1.);', ', .62, 1.); // soot, but never a black hole; // wet soot would shine like a mirror under the low moon') } }) }
}
