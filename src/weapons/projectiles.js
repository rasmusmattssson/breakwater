import * as THREE from 'three'
import { createRng } from '../core/rng.js'

// What flies: a snowball pressed by hand and a paper rocket. The rocket takes over the look of the one in the launcher when its model is there.

/** Speckled normals and roughness for packed snow, 128 x 128, made once. */
export function snowSkin() {
  if (snowSkin.made) return snowSkin.made
  const n = 128, rng = createRng(77), h = new Float32Array(n * n)
  for (let o = 0, cells = 6, amp = 1; o < 5; o++, cells *= 2, amp *= 0.62) {
    const g = Float32Array.from({ length: cells * cells }, () => rng.range(-1, 1)), at = (x, y) => g[((y + cells) % cells) * cells + (x + cells) % cells]
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * cells, v = y / n * cells, i = Math.floor(u), j = Math.floor(v), s = (t) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j); h[y * n + x] += amp * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b) }
  }
  const nor = new Uint8Array(n * n * 4), col = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x], l = Math.hypot(dx, dy, 0.55), c = Math.max(0, Math.min(1, 0.5 + h[i] * 0.34))
    nor.set([127.5 - dx / l * 127, 127.5 - dy / l * 127, 127.5 + 0.55 / l * 127, 255], i * 4); col.set([206 + 40 * c, 216 + 33 * c, 234 + 18 * c, 255], i * 4) // hollows are bluer
  }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }
  return (snowSkin.made = { map: tex(col, true), normalMap: tex(nor) })
}
export const snowMaterial = (more = {}) => new THREE.MeshStandardMaterial({ ...snowSkin(), roughness: 0.82, metalness: 0, normalScale: new THREE.Vector2(0.9, 0.9), ...more })

/** Pressed by two hands: dents, a flat side, a few crumbs that stick out. About 9 cm. */
export function snowballShape() {
  const rng = createRng(12), g = new THREE.IcosahedronGeometry(0.045, 3), p = g.attributes.position, v = new THREE.Vector3(), dents = Array.from({ length: 9 }, () => [new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(), rng.range(0.5, 0.9), rng.range(-0.16, 0.09)])
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = v.clone().normalize(); let k = 1; for (const [c, w, a] of dents) { const t = Math.max(0, 1 - Math.acos(Math.min(1, Math.max(-1, d.dot(c)))) / w); k += a * t * t * (3 - 2 * t) } k += 0.03 * Math.sin(d.x * 17 + d.y * 9) * Math.cos(d.z * 15 - d.y * 7); p.setXYZ(i, v.x * k, v.y * k * 0.95, v.z * k) }
  g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i)); return { geometry: smooth(g), material: snowMaterial() }
}
/** Icosahedrons come in loose triangles: average the normals of points in the same place. */
function smooth(g) {
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = (i) => `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) || sum.set(k, new THREE.Vector3()).get(k); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i) }
  for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)), l = s.length() || 1; n.setXYZ(i, s.x / l, s.y / l, s.z / l) }
  return g
}
/** The rocket of the launcher, made light: crimped paper tail, striped body with a cream label and two gold bands, gold cone with a bead. Same sizes as `mag` in blender/gun_firework.py. Nose along -Z, the origin at its middle. */
export function rocketShape() {
  // f in mm along the barrel (100 the tail, 333 the nose), radius, depth of the eight folds
  const R = [[104, 0, 0], [100, 19, 4], [108, 15, 2.6], [113, 12.4, 1.6], [122, 20, 1.6], [130, 27, 0], [247, 27, 0], [250, 28.8, 0], [256, 27.8, 0], [274, 22.6, 0], [292, 15.6, 0], [310, 7.8, 0], [320, 3.6, 0], [327, 4.8, 0], [333, 0, 0]]
  const N = 16, P = [], U = [], I = [], W = 128, H = 128, rng = createRng(5), col = new Uint8Array(W * H * 4), orm = new Uint8Array(W * H * 4), span = 233
  for (const [j, [f, r, w]] of R.entries()) for (let i = 0; i <= N; i++) { const a = i / N * 6.28319, q = (r + w * Math.cos(8 * a)) / 1000; P.push(Math.sin(a) * q, Math.cos(a) * q, (216 - f) / 1000); U.push(i / N, Math.max(0.004, Math.min(0.996, (f - 100) / span))); if (j && i < N) { const b = j * (N + 1) + i, c = b - N - 1; I.push(c, b, c + 1, c + 1, b, b + 1) } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = 100 + (y + 0.5) / H * span, u = (x + 0.5) / W, gold = f > 247.5 || Math.abs(f - 170) < 1.6 || Math.abs(f - 214) < 1.6, label = f > 171 && f < 213, red = ((u * 2 + f / 62) % 1) < 0.5, grain = rng.range(0.9, 1.05), soot = Math.min(1, 0.35 + (f - 100) / 45)
    let c = gold ? [226, 168, 74] : label ? [232, 218, 184] : f < 130 ? [226, 218, 200] : red ? [168, 22, 28] : [232, 224, 208]
    if (label) { const s = Math.abs(((u * 2) % 1) - 0.5) * 72, v = Math.abs(f - 192); if (Math.max(s / 26, v / 17) > 0.93 && Math.max(s / 26, v / 17) < 1.03) c = [150, 24, 28]; else if (s < 20 && v < 9 && (Math.floor(v / 3) % 2 === 0) && rng.range(0, 1) < 0.8) c = [40, 44, 74] } // a frame and lines of print
    col.set([c[0] * grain * soot, c[1] * grain * soot, c[2] * grain * soot, 255], (y * W + x) * 4); orm.set([255, gold ? 70 + 40 * grain : 175, gold ? 255 : 0, 255], (y * W + x) * 4)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals()
  const n = g.attributes.normal; for (let j = 0; j < R.length; j++) { const a = j * (N + 1), b = a + N; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l) } // no seam
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, W, H); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }, rm = tex(orm)
  return { geometry: g, material: new THREE.MeshStandardMaterial({ map: tex(col, true), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 }) }
}
