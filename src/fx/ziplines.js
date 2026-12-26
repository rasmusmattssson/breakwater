import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ZIP } from '../core/climb.js'

// The cables of the ziplines and the handles that run on them. One mesh for all cables, one for all handles.
// core/climb.js decides where each handle is; the posts at both ends belong to the map.
const V3 = THREE.Vector3, TAU = Math.PI * 2

/** A picture and its bumps from a height function h(x, y) and a colour function c(x, y, h), both 0..1 and repeating. */
function pictures(w, h, height, colour, bump) {
  const at = new Float32Array(w * h), col = new Uint8Array(w * h * 4), nor = new Uint8Array(w * h * 4), orm = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) at[y * w + x] = height(x / w, y / h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, dx = at[y * w + (x + 1) % w] - at[y * w + (x + w - 1) % w], dy = at[((y + 1) % h) * w + x] - at[((y + h - 1) % h) * w + x], n = new V3(-dx * bump, -dy * bump, 1).normalize(), [r, g, b, rough, metal] = colour(x / w, y / h, at[i])
    col.set([r * 255, g * 255, b * 255, 255], i * 4); nor.set([n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255], i * 4); orm.set([255, rough * 255, metal * 255, 255], i * 4)
  }
  const tex = (data, srgb) => { const t = new THREE.DataTexture(data, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }
  const o = tex(orm); return { map: tex(col, true), normalMap: tex(nor), roughnessMap: o, metalnessMap: o }
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x, y, n) { x *= n; y *= n; const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = (t) => t * t * (3 - 2 * t), w = (k) => ((k % n) + n) % n; const a = hash(w(i), w(j)), b = hash(w(i + 1), w(j)), c = hash(w(i), w(j + 1)), d = hash(w(i + 1), w(j + 1)); return (a + (b - a) * s(u)) * (1 - s(v)) + (c + (d - c) * s(u)) * s(v) }

/** Six strands of steel wire twisted round each other, each of finer wires. */
const rope = () => pictures(128, 128, (x, y) => { const a = (x + y) * 3, f = Math.abs(((a % 1) + 1) % 1 - 0.5) * 2, fine = 0.5 + 0.5 * Math.cos((x * 6 - y * 12) * TAU); return Math.sqrt(1 - f * f) * 0.85 + fine * 0.15 }, (x, y, h) => { const g = 0.16 + 0.36 * h ** 1.5 + 0.06 * noise(x, y, 9), rust = Math.max(0, noise(x, y, 5) - 0.62) * (1 - h) * 1.6; return [g + rust * 0.25, g + rust * 0.08, g * 1.02, 0.5 + 0.35 * (1 - h), 0.85 - rust] }, 3)
/** Painted and bare metal with scratches, dents and dirt. The colour of each part is multiplied onto it. */
const worn = () => { const cuts = Array.from({ length: 46 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), a: hash(i, 3) * TAU, l: 0.04 + hash(i, 4) * 0.16, w: 0.0025 + hash(i, 5) * 0.004 }))
  const cut = (x, y) => { let k = 0; for (const c of cuts) { let dx = x - c.x, dy = y - c.y; dx -= Math.round(dx); dy -= Math.round(dy); const u = dx * Math.cos(c.a) + dy * Math.sin(c.a), v = -dx * Math.sin(c.a) + dy * Math.cos(c.a); if (Math.abs(u) < c.l) k = Math.max(k, 1 - Math.abs(v) / (c.w * (1 - Math.abs(u) / c.l) + 1e-4)) } return Math.max(0, k) }
  return pictures(256, 256, (x, y) => 0.6 + 0.12 * noise(x, y, 7) + 0.08 * noise(x, y, 31) - 0.35 * cut(x, y), (x, y, h) => { const k = cut(x, y), dirt = Math.max(0, noise(x, y, 6) * 0.6 + noise(x, y, 17) * 0.4 - 0.45), g = 0.92 - dirt * 0.75 + k * 0.1; return [g, g * 0.985, g * 0.96, 0.42 + dirt * 0.7 - k * 0.15, 1] }, 5) }

/** The handle, hanging from the cable at the origin: two wheels between steel plates, a bent rod and a bar with rubber grips across. */
function handleGeometry() {
  const parts = [], put = (g, colour, metal, m) => { if (m) g.applyMatrix4(m); g = g.index ? g : g.clone(); const n = g.attributes.position.count, c = new THREE.Color(colour), col = new Float32Array(n * 3), mt = new Float32Array(n); for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); mt[i] = metal } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMetal', new THREE.BufferAttribute(mt, 1)); parts.push(g.index ? g.toNonIndexed() : g) }
  const T = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), S = [0x9da2a6, 1], RED = [0xa8181c, 0.15], DARK = [0x17181a, 0]
  const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg)
  // the line runs along Z, the bar across along X
  for (const z of [-0.052, 0.052]) put(lathe([[0.006, -0.012], [0.03, -0.012], [0.032, -0.009], [0.024, -0.002], [0.024, 0.002], [0.032, 0.009], [0.03, 0.012], [0.006, 0.012]], 28), ...S, T(0, 0.024 + 0.012, z, 0, 0, Math.PI / 2)) // grooved wheels on top of the cable
  const plate = new THREE.Shape(); plate.moveTo(-0.095, 0.045); plate.quadraticCurveTo(-0.095, 0.068, -0.07, 0.068); plate.lineTo(0.07, 0.068); plate.quadraticCurveTo(0.095, 0.068, 0.095, 0.045); plate.quadraticCurveTo(0.09, 0.01, 0.03, -0.06); plate.quadraticCurveTo(0, -0.085, -0.03, -0.06); plate.quadraticCurveTo(-0.09, 0.01, -0.095, 0.045)
  const hole = new THREE.Path(); hole.absarc(0, 0.036, 0.016, 0, TAU, true); plate.holes.push(hole)
  for (const x of [-0.021, 0.017]) put(new THREE.ExtrudeGeometry(plate, { depth: 0.004 - 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0016, bevelSegments: 2, curveSegments: 10 }), ...RED, T(x, 0, 0, 0, Math.PI / 2, 0))
  for (const [y, z] of [[0.036, -0.052], [0.036, 0.052], [-0.052, 0]]) { put(new THREE.CylinderGeometry(0.0055, 0.0055, 0.05, 12), ...S, T(0, y, z, 0, 0, Math.PI / 2)); for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.0105, 0.0105, 0.006, 6), ...S, T(s * 0.026, y, z, 0, 0, Math.PI / 2)) }
  const drop = -ZIP.bar, rod = new THREE.CatmullRomCurve3([[-0.235, drop, 0], [-0.238, drop + 0.03, 0], [-0.2, drop + 0.115, 0], [-0.09, drop + 0.24, 0], [-0.018, -0.082, 0], [0, -0.064, 0], [0.018, -0.082, 0], [0.09, drop + 0.24, 0], [0.2, drop + 0.115, 0], [0.238, drop + 0.03, 0], [0.235, drop, 0]].map((p) => new V3(...p)), false, 'catmullrom', 0.35)
  put(new THREE.TubeGeometry(rod, 72, 0.0065, 10), ...S)
  put(new THREE.CylinderGeometry(0.011, 0.011, 0.49, 16), ...S, T(0, drop, 0, 0, 0, Math.PI / 2))
  const ribs = [[0.011, -0.062], [0.0175, -0.062], [0.0185, -0.058]]; for (let i = 0; i < 12; i++) { const y = -0.054 + i * 0.009; ribs.push([0.0172, y], [0.0186, y + 0.0025], [0.0186, y + 0.0055], [0.0172, y + 0.008]) } ribs.push([0.0185, 0.058], [0.0175, 0.062], [0.011, 0.062])
  for (const s of [-1, 1]) { put(lathe(ribs, 20), ...DARK, T(s * 0.15, drop, 0, 0, 0, Math.PI / 2)); put(new THREE.CylinderGeometry(0.0155, 0.0155, 0.014, 6), ...S, T(s * 0.247, drop, 0, 0, 0, Math.PI / 2)) }
  put(new THREE.CylinderGeometry(0.0135, 0.0135, 0.1, 16), ...RED, T(0, drop, 0, 0, 0, Math.PI / 2))
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aMetal'].includes(k)) g.deleteAttribute(k)
  const g = mergeGeometries(parts), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv // one scale of scratches everywhere: 20 cm
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), [u, v] = ax > ay && ax > az ? [p.getZ(i), p.getY(i)] : ay > az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv.setXY(i, u * 5, v * 5) }
  return g
}

export function createZiplines(ctx) {
  const { climb, scene } = ctx, lines = climb.lines; if (!lines.length) return { update() {} }
  // --- the cables: a tube with a little sag, thicker than the real thing by a hair so that it does not flicker far away
  const tubes = lines.map((l) => { const n = Math.max(12, Math.round(l.len / 0.8)), pts = Array.from({ length: n + 1 }, (_, i) => climb.cableAt(l, (i / n) * l.len, new V3())), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.0125, 8), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * l.len / 0.075, uv.getY(i) * 1); return g })
  const cable = new THREE.Mesh(mergeGeometries(tubes), new THREE.MeshStandardMaterial({ ...rope(), roughness: 1, metalness: 1 })); cable.name = 'zipline-cables'; cable.receiveShadow = true; scene.add(cable)
  // --- the handles
  const mat = new THREE.MeshStandardMaterial({ ...worn(), vertexColors: true, roughness: 1, metalness: 1 }); mat.onBeforeCompile = (s) => { s.vertexShader = 'attribute float aMetal; varying float vMetal;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMetal = aMetal;'); s.fragmentShader = 'varying float vMetal;\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vMetal;') }
  const most = lines.length * 5, handles = new THREE.InstancedMesh(handleGeometry(), mat, most); handles.name = 'zipline-handles'; handles.castShadow = handles.receiveShadow = true; handles.frustumCulled = false; scene.add(handles)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new V3(), one = new V3(1, 1, 1)
  function update(dt) {
    let i = 0
    for (const l of lines) for (const c of l.cars) {
      if (i >= most) break
      const ride = c.rider?.climb, held = ride ? THREE.MathUtils.smoothstep(ride.t, 0, 0.3) : 0; c.sway = (c.sway || 0) + (c.swayV || 0) * dt; c.swayV = (c.swayV || 0) + (-60 * c.sway - 1.6 * (c.swayV || 0) + (ride ? 0 : (c.v || 0) * 0.9 * Math.sin(ctx.time.now * 13 + i))) * dt; if (held) { c.sway *= 1 - held; c.swayV *= 1 - held }
      climb.cableAt(l, Math.max(0.35, c.s), p); e.set(c.sway, l.yaw, 0); handles.setMatrixAt(i++, m.compose(p, q.setFromEuler(e), one))
    }
    handles.count = i; handles.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { update, cable, handles }
}
