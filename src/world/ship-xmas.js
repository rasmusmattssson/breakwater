import { uStorm } from './storm.js'
import * as THREE from 'three'
import { SHIP } from './const.js'
import { S } from './ship-skin.js'
import { halfDeck } from './ship-shape.js'
import { onHull, TRIM } from './ship-fit.js'
import { BAND } from './wraps.js'
import { createRng } from '../core/rng.js'

// Christmas on board. Bulbs, wreaths and the snowmen are drawn by the map's own Christmas things (K.bulbs, K.garlands, K.things), so they cost no draw calls of their own.
// They get their own random numbers: the map's must stay in the same order.
const { x: SX, z0, z1, y: Y, up: Y2, bridge: Y3 } = SHIP, CZ = (z0 + z1) / 2, H = Math.PI / 2, WARM = [[1, 0.60, 0.24]], MULTI = [[1, 0.10, 0.05], [0.10, 0.85, 0.20], [1, 0.58, 0.14], [0.16, 0.42, 1], [1, 0.60, 0.24]]

export function dressShip({ K, zone, fine, put, gangs }) {
  const rng = createRng(2424), b_ = K.bulbs, wire = { layer: S.steel, color: 0x2a332c, rust: 0, metal: 0 }; let n = 0
  /** String of bulbs hanging between hooks. */
  const lights = (pts, { sag = 0.10, gap = 0.4, hue = WARM, size = 0.032 } = {}) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1], l = Math.hypot(...p.map((c, j) => q[j] - c)), m = Math.max(2, Math.round(l / gap)), at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t], b = zone((p[0] + q[0]) / 2), k = Math.min(6, Math.max(2, Math.round(l / 0.7)))
      for (let j = 0; j < k; j++) b.tube(at(j / k), at((j + 1) / k), 0.007, 3, wire); for (let j = 0; j < m; j++) { const v = at((j + 0.5) / m), c = hue[n % hue.length]; b_?.push([v[0], v[1] - 0.035, v[2], size, ...c, hue === MULTI ? 1 + (n % hue.length) / hue.length : rng()]); n++ }
    }
  }
  const row = (x0, x1, step, y, z) => { const m = Math.max(1, Math.round((x1 - x0) / step)); return Array.from({ length: m + 1 }, (_, i) => [x0 + (x1 - x0) * i / m, y, z]) }
  // along the bulwark towards the quay, between the gangways; along the upper deck and the bridge; from the yard down to the bridge
  const stops = [-31, ...gangs, 31]; for (let i = 0; i < stops.length - 1; i++) { const a = stops[i] + (i ? 1.15 : 0), c = stops[i + 1] - (i < stops.length - 2 ? 1.15 : 0); if (c - a > 1) for (const [u, v] of a < -13.2 && c > 13.2 ? [] : c > -13.1 && a < 13.1 ? [[a, -13.2], [13.2, c]] : [[a, c]]) if (v - u > 1) lights(row(u, v, 2.4, Y + 0.99, z0 - 0.11), { sag: 0.13, gap: 0.46 }) }
  lights(row(-10.2, 10.2, 1.7, Y2 + 0.90, 23.2 - 0.05), { sag: 0.16, gap: 0.34 }); lights(row(-10.2, 10.2, 2.55, Y2 + 0.90, 29.8 + 0.05), { sag: 0.16, gap: 0.5 }); lights(row(-3.4, 3.4, 1.7, Y3 + 0.96, 24 - 0.05), { sag: 0.14, gap: 0.30, hue: MULTI })
  for (const s of [-1, 1]) { lights([[0, Y3 + 9.3, 28.2], [s * 2.62, Y3 + 4.80, 28.2]], { sag: 0.12, gap: 0.42 }); lights([[s * 2.62, Y3 + 4.80, 28.2], [s * 9.5, Y2 + 3.95, 26.3]], { sag: 0.55, gap: 0.45 }) }
  // inside: one string across each room, close to the ceiling and out of the way of heads
  for (const [a, c, w] of [[-11.7, -4.7, 0], [-4.3, 4.3, 1], [4.7, 11.7, 0]]) lights(row(a, c, (c - a) / 3, Y2 - 0.24, 24.6 + w * 0.3), { sag: 0.10, gap: 0.42, hue: w ? WARM : MULTI, size: 0.028 })

  // a wreath on each bow, towards the port and towards the sea, with a big red bow
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const R = 0.92, [p, m] = onHull(s * 42.0, 0.98, k, 0.10), N = new THREE.Vector3(...m), T = new THREE.Vector3(0, 1, 0).cross(N).normalize(), U = new THREE.Vector3().crossVectors(N, T), P = new THREE.Vector3(...p), at = (a, r, out) => P.clone().addScaledVector(T, Math.cos(a) * r).addScaledVector(U, Math.sin(a) * r).addScaledVector(N, out)
    K.garlands?.push({ pts: Array.from({ length: 12 }, (_, i) => at(i / 12 * Math.PI * 2, R, 0.06)), r: R * 0.30, snow: 0.9, closed: true })
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + 0.3, v = at(a, R, 0.09 + R * 0.16), u = at(a + 0.35, R * 1.06, 0.09 + R * 0.16); K.garlandBalls?.push([v.x, v.y, v.z, R * rng.range(0.07, 0.095), i % 3 ? 0xa80f1c : 0xc8902c, i % 4, false]); b_?.push([u.x, u.y, u.z, 0.028, ...WARM[0], rng()]) }
    const v = at(-H, R * 0.96, 0.06 + R * 0.26), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(N.x, N.z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), H * 0.94)); K.things?.push({ kind: 'bow', at: new THREE.Matrix4().compose(v, q, new THREE.Vector3(1, 1, 1).multiplyScalar(R * 1.2 / 0.36)), look: [0, 0, BAND.red, rng()] })
  }
  // on watch: a snowman at either end, out of reach, with a spyglass on a stand. One keeps an eye on the sea, the other on the port
  for (const [s, turn] of [[-1, 0.30], [1, -0.62]]) {
    const x = s * 42.0, yaw = s * H + turn * s, dx = Math.sin(yaw), dz = Math.cos(yaw), b = fine(x), e = [x + dx * 0.52, Y + 1.62, CZ + dz * 0.52]
    K.things?.push({ kind: 'snowman', at: new THREE.Matrix4().makeRotationY(yaw + Math.PI).setPosition(x, Y, CZ) }); put(b, 'spyglass', e[0], e[1], e[2], yaw + Math.PI, 1.25)
    for (let i = 0; i < 3; i++) { const a = yaw + i * 2.094 + 0.5; b.bar([e[0], e[1] - 0.05, e[2]], [e[0] + Math.sin(a) * 0.30, Y, e[2] + Math.cos(a) * 0.30], 0.014, 5, TRIM) } b.lathe(e[0], e[1] - 0.09, e[2], [[0.03, 0], [0.036, 0.02], [0.036, 0.05], [0.02, 0.06]], 8, { layer: S.steel, color: 0xb98a3a, rust: 0, metal: 0 })
  }
}

/** A little steam from the funnels: soft puffs that rise, grow and thin out. One draw call for both. */
export function createSteam(at) {
  const each = 9, count = at.length * each, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), o = new Float32Array(count * 4), rng = createRng(77); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.instanceCount = count
  at.forEach((p, i) => { for (let j = 0; j < each; j++) o.set([...p, (j + rng() * 0.5) / each + i * 7], (i * each + j) * 4) }); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(o, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, at[0][1] + 3, at[0][2]), 18)
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uStorm },
    vertexShader: /* glsl */`attribute vec4 aAt; uniform float uT; varying vec2 vU; varying float vK, vS; void main() {
      float t = fract(aAt.w + uT * .085), s = floor(aAt.w * 9.); vS = s; vec3 p = aAt.xyz + vec3(t * t * 2.6 + sin(s * 2.1 + t * 4.) * .22 * t, t * 4.6 - t * t * 1.2, t * .7 + cos(s * 1.7 + t * 3.) * .25 * t); vK = smoothstep(0., .10, t) * pow(1. - t, 1.6); vU = uv * 2. - 1.;
      vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * (.75 + t * 3.1); gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */`varying vec2 vU; varying float vK, vS; uniform vec4 uStorm; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() { float r = length(vU), k = n(vU * 2.2 + vS * 3.7) * .6 + n(vU * 5. + vS) * .4, a = smoothstep(1., .15, r + (k - .5) * .9) * vK * .30 * max(0., 1. - 1.6 * uStorm.x); if (a < .004) discard; vec3 c = mix(vec3(.17, .18, .25), vec3(.42, .33, .34), clamp(.5 + vU.x * .35 - vU.y * .15 + (k - .5) * .5, 0., 1.)); gl_FragColor = vec4(c, a);
      }` })
  const mesh = new THREE.Mesh(g, m); mesh.name = 'ship steam'; mesh.renderOrder = 3; mesh.matrixAutoUpdate = false; mesh.userData.update = (dt) => { m.uniforms.uT.value += dt }; return mesh
}
