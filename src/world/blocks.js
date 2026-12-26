import * as THREE from 'three'
import { MIRROR_LAYER } from './mirror.js'

// The merged shapes of the map, cut into blocks and sizes but still drawn with one call.
// A block out of view costs nothing, and parts are left out where they would be smaller than a pixel or two:
// a bolt goes after some metres, a rail after half the map. Shadows and reflections make do with less.
const SIZES = [0.03, 0.06, 0.1, 0.14, 0.2, 0.3, 1e9] // metres, see Builder.sized
const SIGHT = 330, SHADE = 0.16, MIRROR = 120 // a part of 1 m is drawn up to so many metres; smallest part that throws a shadow; the same as SIGHT for reflections

const M = new THREE.Matrix4(), view = new THREE.Frustum(), eye = new THREE.Vector3()

export class Blocks extends THREE.BatchedMesh {
  /** source: a Builder (knows the size of every part) or a plain geometry. mirrorFar: how far away things still show in reflections. */
  constructor(source, material, { cell = 8, mirrorFar = 60 } = {}) {
    const g = source.build ? source.build() : source, P = g.attributes.position.array, I = g.index.array, small = source.small, zone = new Uint32Array(I.length / 3), keys = new Map()
    for (let t = 0; t < zone.length; t++) {
      const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], mid = (k) => (P[a * 3 + k] + P[b * 3 + k] + P[c * 3 + k]) / 3; const m = small ? small[a] ?? 9 : 9; let s = small ? 0 : SIZES.length - 1; if (small && m > 0) while (m > SIZES[s]) s++
      const k = m < 0 ? m : ((Math.floor(mid(0) / cell) + 512) * 1024 + Math.floor(mid(2) / cell) + 512) * 16 + (mid(1) > 5 ? 8 : 0) + s; let n = keys.get(k); if (n === undefined) keys.set(k, n = keys.size); zone[t] = n
    }
    // same corners, triangles sorted by block: a block is a run in the index
    const n = keys.size, size = new Uint32Array(n + 1), order = new Uint32Array(I.length); for (const z of zone) size[z + 1] += 3; for (let i = 0; i < n; i++) size[i + 1] += size[i]; const at = size.slice(0, n)
    for (let t = 0; t < zone.length; t++) { const j = at[zone[t]]; order[j] = I[t * 3]; order[j + 1] = I[t * 3 + 1]; order[j + 2] = I[t * 3 + 2]; at[zone[t]] += 3 }
    super(n, 3, 3, material); this.geometry.dispose(); this.geometry = g; g.setIndex(new THREE.BufferAttribute(order, 1)); this._geometryInitialized = true
    // one copy without a shape of its own: all blocks stand where they were built
    this._instanceInfo.push({ visible: true, active: true, geometryIndex: 0 }); this._geometryInfo.push({ active: true, start: 0, count: 0 }); this.setMatrixAt(0, M.identity()); this._indirectTexture.needsUpdate = true
    const box = new THREE.Box3(), v = new THREE.Vector3(); const lods = source.lods; this.blocks = [...keys.keys()].map((k, i) => { box.makeEmpty(); for (let j = size[i]; j < size[i + 1]; j++) box.expandByPoint(v.fromArray(P, order[j] * 3)); const l = k < 0 ? lods[(-k - 1) >> 1] : null; return { start: size[i] * 4, count: size[i + 1] - size[i], small: l ? l.size : SIZES[k & 7], ball: box.getBoundingSphere(new THREE.Sphere()), d: 0, near: l ? l.near : 0, fine: k < 0 && k % 2 !== 0, at: l && new THREE.Vector3(...l.at) } })
    g.computeBoundingSphere(); g.computeBoundingBox(); this.boundingSphere = g.boundingSphere.clone(); this.boundingBox = g.boundingBox.clone(); this.seen = []; this.frustumCulled = false; this.matrixAutoUpdate = false; this.mirrorFar = mirrorFar; this.all = false; this.keen = 1; this.north = -1e9; this.south = 1e9 // keen under 1: small parts go sooner. Only blocks between north and south (z) are drawn
  }
  pick(camera, sight, floor, far, zoom = 0) { // zoom 0: a shadow or a reflection, always the coarse version
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); view.setFromProjectionMatrix(M, camera.coordinateSystem, camera.reversedDepth); eye.setFromMatrixPosition(camera.matrixWorld)
    const out = this.seen; out.length = 0; for (const b of this.blocks) { if (!this.all && (b.ball.center.z < this.north || b.ball.center.z > this.south || b.small < floor || !view.intersectsSphere(b.ball))) continue; b.d = eye.distanceTo(b.ball.center) - b.ball.radius; if (!this.all && sight && (b.d > b.small * sight || b.d > far)) continue; if (b.near && !this.all && b.fine !== (eye.distanceTo(b.at) < b.near * zoom)) continue; out.push(b) }
    if (sight) out.sort((a, b) => a.d - b.d) // near ones first: what they hide is not painted
    for (let i = 0; i < out.length; i++) { this._multiDrawStarts[i] = out[i].start; this._multiDrawCounts[i] = out[i].count } this._multiDrawCount = out.length
  }
  onBeforeRender(renderer, scene, camera) { const zoom = camera.isPerspectiveCamera ? camera.projectionMatrix.elements[5] / 1.66 : 1; if (camera.layers.mask === 1 << MIRROR_LAYER) this.pick(camera, MIRROR * zoom, 0.1, this.mirrorFar); else this.pick(camera, SIGHT * zoom * this.keen, 0, 1e9, zoom) }
  onBeforeShadow(renderer, object, camera, shadowCamera) { this.pick(shadowCamera, 0, SHADE, 1e9) }
}

/** Copies of one shape: only those in view are drawn. Call the result once per frame with the camera. */
export function inView(mesh, slack = 0.3) {
  const n = mesh.count, g = mesh.geometry, sets = [mesh.instanceMatrix, ...Object.values(g.attributes).filter((a) => a.isInstancedBufferAttribute)].map((a) => ({ a, from: a.array.slice(), w: a.itemSize })), shown = new Uint8Array(n).fill(9), m = new THREE.Matrix4()
  g.computeBoundingSphere(); const balls = Array.from({ length: n }, (_, i) => g.boundingSphere.clone().applyMatrix4(m.fromArray(sets[0].from, i * 16))); mesh.frustumCulled = false
  return (frustum, at) => {
    let change = false; for (let i = 0; i < n; i++) { const b = balls[i], r = b.radius; b.radius = r + slack + b.center.distanceTo(at) * 0.06; const k = frustum.intersectsSphere(b) ? 1 : 0; b.radius = r; if (k !== shown[i]) { shown[i] = k; change = true } }
    if (!change) return; let j = 0; for (let i = 0; i < n; i++) if (shown[i]) { for (const s of sets) s.a.array.set(s.from.subarray(i * s.w, i * s.w + s.w), j * s.w); j++ }
    mesh.count = j; mesh.visible = j > 0; for (const s of sets) s.a.needsUpdate = true
  }
}

/** A coarser copy for reflections and shadows: corners closer together than `cell` metres become one. */
export function thin(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, I = g.index, ids = new Map(), to = new Uint32Array(P.count), keep = [], sum = []
  for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v / cell)).join() + (N ? ',' + (N.getY(i) > 0.5 ? 1 : N.getY(i) < -0.5 ? 2 : 0) : ''); let j = ids.get(k); if (j === undefined) { ids.set(k, j = keep.length); keep.push(i); sum.push([0, 0, 0, 0]) } to[i] = j; const s = sum[j]; s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3]++ }
  const idx = [], seen = new Set(); for (let t = 0; t < I.count; t += 3) { const a = to[I.getX(t)], b = to[I.getX(t + 1)], c = to[I.getX(t + 2)]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); idx.push(a, b, c) }
  const out = new THREE.BufferGeometry(); for (const name in g.attributes) { const a = g.attributes[name], w = a.itemSize, arr = new Float32Array(keep.length * w); keep.forEach((i, j) => { for (let q = 0; q < w; q++) arr[j * w + q] = name === 'position' ? sum[j][q] / sum[j][3] : a.getComponent(i, q) }); out.setAttribute(name, new THREE.BufferAttribute(arr, w)) }
  out.setIndex(idx); out.computeBoundingSphere(); return out
}
