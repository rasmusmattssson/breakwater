import * as THREE from 'three'
import { createRng } from '../core/rng.js'
import { plan, grow, WOODS, firMaterial } from '../world/firs.js'

// The woods of the film: the game's own firs in five levels of detail, young ones between them, and what lies on the ground: broken branches, a fallen trunk.
// Everything bends in wind and in a shock wave, and lets go of its snow branch by branch.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { lerp, clamp } = THREE.MathUtils, M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), Y = V(0, 1, 0), p0 = V(), s0 = V()
const HEAD = 'attribute float aGone; uniform vec4 uShock; uniform float uT, uWind;'
const MAIN = /* glsl */`
  { vec4 tr = instanceMatrix * vec4(0., 0., 0., 1.); float hh = clamp(position.y / 9., 0., 1.3), reach = length(position.xz), drop = aGone, turn = atan(position.z, position.x + 1e-4); vec3 away = vec3(0.);
    transformed.x += (sin(uT * 1.1 + tr.x) + .5 * sin(uT * 2.9 + tr.z)) * uWind * hh * hh * .22; transformed.z += cos(uT * 1.3 + tr.z) * uWind * hh * hh * .16;
    transformed.y += sin(uT * 1.9 + tr.x + position.y * 1.7 + turn * 2.) * uWind * .016 * reach;
    if (uShock.w > 0.) { vec2 dv = tr.xz - uShock.xy; float ds = length(dv), ta = uT - uShock.z - ds / 120.; if (ta > 0.) { float k = uShock.w * exp(-ds / 90.), b = k * exp(-ta * 1.5) * sin(min(ta * 7., 60.)) * 1.2; vec2 dir = dv / max(ds, .1); away = vec3(dir.x, 0., dir.y) * b * hh * hh; transformed.y += k * exp(-ta * 2.6) * sin(ta * 17. + turn * 3. + position.y * 2.) * .07 * reach; drop = max(drop, smoothstep(0., .30, ta) * min(1., k * 1.7)); } }
    float own = fract(sin(dot(floor(vec3(turn * 2.2, position.y * 1.6, reach * .7)), vec3(12.98, 78.23, 37.71))) * 43758.55); snowKeep = 1. - smoothstep(own * .75, own * .75 + .22, drop); transformed.y += (1. - snowKeep) * reach * .045;
    transformed += transpose(mat3(instanceMatrix)) * away / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz); }`

/** Grows all shapes, one after the other with a pause between them. */
export async function growWoods(kit, pause = () => null) {
  if (!kit?.parts) return null
  const out = { kit, near: [], fine: [], mid: [], low: [], far: [], young: [], youngFar: [], litter: [], hero: [] }, p = WOODS.map(([s, o]) => plan(s, o))
  for (const t of p) { await pause(); out.near.push(grow(kit, t, 'near', { snow: 0.94 })); await pause(); out.fine.push(grow(kit, t, 'near', { snow: 0.92, lean: true })); out.mid.push(grow(kit, t, 'mid', { snow: 0.92, lean: true })); out.low.push(grow(kit, t, 'low', { snow: 0.92, lean: true })); out.far.push(grow(kit, t, 'far')) }
  await pause(); for (const [s, o] of [[511, { h: 2.3, r: 0.95, foot: 0.10, heavy: 0.35, gaps: 0.10, shape: 0.9, dead: 0, ring: 0.36 }], [512, { h: 1.5, r: 0.70, foot: 0.05, heavy: 0.5, gaps: 0.22, shape: 0.8, uneven: 0.3, dead: 0, ring: 0.32, bent: 0.05 }], [513, { h: 3.4, r: 1.25, foot: 0.25, heavy: 0.6, gaps: 0.16, shape: 0.85, uneven: 0.25, dead: 2, bent: 0.04 }]]) { out.young.push(grow(kit, plan(s, o), 'near', { snow: 0.9, lean: true })); out.youngFar.push(grow(kit, plan(s, o), 'mid', { snow: 0.9 })) }
  // one branch by itself, growing along -Z from the origin
  const one = (name, seed, dust = 1) => grow(kit, { seed, h: 1, r: 1.5, foot: 0, round: 0.3, top: 0, crown: () => 1.5, bow: (y) => V(0, y, 0), list: [{ name, y: 0, a: -Math.PI / 2, l: 1.5, from: 0, pitch: 0, roll: 0, kind: 'g', k: 0, load: dust }] }, 'near', { trunk: false, snow: dust })
  await pause(); out.hero = ['hero0', 'hero1', 'hero2'].filter((k) => kit.parts[k]).map((k, i) => one(k, 300 + i)); out.litter = ['x0', 'x1', 'x2', 'c1', 'd0', 'e1'].filter((k) => kit.parts[k]).map((k, i) => one(k, 400 + i, 0.35)); out.log = trunk(5.2, 0.19); return out
}
/** A fallen trunk along X: bark with ridges, a broken end, snow lying along its back. */
function trunk(L, R) {
  const rng = createRng(88), pos = [], nor = [], uv = [], aS = [], aF = [], idx = [], n = 34, m = 22, r = (u, a) => R * lerp(1.08, 0.62, u) * (1 + 0.07 * Math.sin(a * 3 + u * 9) + 0.045 * Math.sin(a * 7 - u * 23) + 0.03 * Math.sin(u * 61 + a * 2)), at = (u, a) => [(u - 0.5) * L + (u > 0.97 ? (Math.sin(a * 5) * 0.5 + 0.5) * 0.22 : 0), Math.sin(a) * r(u, a) + Math.sin(u * 3.1) * 0.05, Math.cos(a) * r(u, a) + Math.sin(u * 5) * 0.06]
  const skin = (a0, a1, w, off, snow) => { const b = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= w; j++) { const u = i / n, t = j / w, a = lerp(a0, a1, t), P = at(u, a), k = snow ? off * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 2), 0.6) * (0.75 + 0.35 * Math.sin(u * 17) * Math.sin(u * 7 + 1)) * Math.min(1, (1 - u) * 9, u * 14) : 0; pos.push(P[0], P[1] + k, P[2]); const s = [0, Math.sin(a), Math.cos(a)]; if (snow) { s[1] += 0.8; const l = Math.hypot(...s); s[1] /= l; s[2] /= l } nor.push(...s); uv.push(8 + t * 2, u * L * 0.75); aS.push(snow ? 0.9 : 0); const q = snow ? Math.min(1, 2.4 * Math.min(t, 1 - t)) : 0.4; aF.push(snow ? 1 : clamp(0.45 + 0.55 * Math.sin(a), 0.2, 1), q, snow ? 1 : 0.8) } for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { const a = b + i * (w + 1) + j, c = a + w + 1; idx.push(a, a + 1, c, a + 1, c + 1, c) } }
  skin(0, Math.PI * 2, m, 0, false); skin(0.32, Math.PI - 0.28, 10, 0.075, true)
  for (let i = 0; i < 9; i++) { // stubs of broken branches
    const u = rng.range(0.1, 0.9), a = rng.range(-0.4, 3.5), P = at(u, a), l = rng.range(0.08, 0.3), w = rng.range(0.012, 0.024), d = V(rng.range(-0.3, 0.6), Math.sin(a), Math.cos(a)).normalize(), s1 = V().crossVectors(d, Y).normalize(), s2 = V().crossVectors(d, s1), b = pos.length / 3
    for (let k = 0; k <= 1; k++) for (let j = 0; j <= 6; j++) { const f = j / 6 * 6.283, o = V().addScaledVector(s1, Math.cos(f)).addScaledVector(s2, Math.sin(f)), z = w * (k ? 0.7 : 1.3); pos.push(P[0] + d.x * l * k + o.x * z, P[1] + d.y * l * k + o.y * z, P[2] + d.z * l * k + o.z * z); nor.push(o.x, o.y, o.z); uv.push(8 + j / 6 * 0.3, k * l); aS.push(0); aF.push(0.8, 0.4, 0.7) } for (let j = 0; j < 6; j++) idx.push(b + j, b + j + 7, b + j + 1, b + j + 1, b + j + 7, b + j + 8)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 3)); g.setIndex(idx); return g
}

const LOD = [['near', 8], ['fine', 28], ['mid', 80], ['low', 460], ['far', 4300]]
/** Plants the shapes in the scene. trees: [{ x, y, z, s, r, tx, tz, v, gone }] */
export function createWoods(W, { group, trees, height, uniforms, lanes }) {
  const none = { dress() {}, frame() {}, reset() {}, dispose() {}, materials: [] }; if (!W) return none
  const rng = createRng(913), R = (a, b) => a + rng() * (b - a), mat = firMaterial(W.kit, { vertHead: HEAD, vertMain: MAIN, key: 'film' }), depth = firMaterial(W.kit, { vertHead: HEAD, vertMain: MAIN, depth: true, key: 'film' }); for (const m of [mat, depth]) Object.assign(m.userData.u, uniforms)
  const inst = [], add = (g, n, k, shadow = true) => { const gone = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aGone', gone); const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = shadow; m.customDepthMaterial = depth; m.count = 0; m.visible = false; m.name = `firs-${k}`; group.add(m); const o = { m, k, n, gone }; inst.push(o); return o }
  const tall = Object.fromEntries(LOD.map(([k, max]) => [k, W[k].map((g) => add(g, Math.ceil(max / W[k].length * 1.3), k, k !== 'far'))]))
  const set = (o, x, y, z, s, rot, gone = 0) => { if (o.m.count >= o.n) return; M.compose(p0.set(x, y, z), rot, s0.setScalar(s)); o.m.setMatrixAt(o.m.count, M); o.gone.array[o.m.count++] = gone }
  // ---------- young firs and what has fallen ----------
  const small = W.young.map((g) => add(g, 14, 'young')), smallFar = W.youngFar.map((g) => add(g, 40, 'youngFar')), lie = W.litter.map((g) => add(g, 40, 'litter')), logs = add(W.log, 4, 'log'), hero = W.hero.map((g) => add(g, 8, 'hero')), bushes = [], bits = []
  let guard = 0; while (bushes.length < 90 && guard++ < 4000) { const x = R(-16, 16), z = R(-15, 24); if (lanes(x, z, 0.75) || trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 1.6) || bushes.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 1.4)) continue; bushes.push({ x, z, y: height(x, z) - 0.05, s: R(0.55, 1.15), r: R(0, 6.28), v: (rng() * 9) | 0 }) }
  for (let i = 0; i < 230; i++) { const x = R(-9, 9), z = R(-14, 18), n = trees.reduce((a, t) => Math.min(a, Math.hypot(t.x - x, t.z - z)), 9); if (n > R(1.2, 4.2) || Math.abs(x) < 0.9 && z > -4 && z < 13) continue; bits.push({ x, z, y: height(x, z) + R(-0.02, 0.03), s: R(0.45, 1.0), r: R(0, 6.28), t: R(-0.12, 0.1), l: R(-0.5, 0.5), v: (rng() * 97) | 0 }) }
  const LOGS = [[-3.9, 2.9, 0.55, 1.0], [4.6, -6.2, -0.8, 1.15], [3.6, 12.2, 2.3, 0.9]]
  let framed = []
  /** Chooses fine, middle and light trees for a camera that stays near these places. shade: who throws a shadow: true = everything but the light trees, 'all', false = only the finest. */
  function dress(places, { near = 3.6, fine = 7, mid = 14, low = 55, far = 300, thin = 0, shade = true, small: under = 17 } = {}) {
    let nr = 0; for (const o of inst) o.m.count = 0; framed = []
    const dist = (t) => { let d = 1e9; for (const p of places) d = Math.min(d, Math.hypot(t.x - p.x, t.z - p.z, (p.y - t.y) * 0.5)); return d }
    for (const t of trees) {
      if (thin && ++nr > 14 && nr < 620 && nr % thin) continue // from high above the wood round the glade must not look denser than the rest
      const d = dist(t); if (d > far) continue
      const c = tall[d < near ? 'near' : d < fine ? 'fine' : d < mid ? 'mid' : d < low ? 'low' : 'far'], o = c[t.v % c.length]
      set(o, t.x, t.y, t.z, t.s, q.setFromAxisAngle(Y, t.r).multiply(q2.setFromEuler(e.set(t.tx, 0, t.tz))), t.gone)
    }
    if (near > 0) {
      for (const t of bushes) { const d = dist(t); if (d < under) set((d < near + 1 ? small : smallFar)[t.v % small.length], t.x, t.y, t.z, t.s, q.setFromAxisAngle(Y, t.r)) }
      for (const t of bits) if (dist(t) < under * 0.8) set(lie[t.v % lie.length], t.x, t.y, t.z, t.s, q.setFromEuler(e.set(t.t, t.r, t.l, 'YXZ')))
      for (const [x, z, r, s] of LOGS) if (dist({ x, z, y: height(x, z) }) < under) set(logs, x, height(x, z) + 0.07 * s, z, s, q.setFromEuler(e.set(0, r, 0.03, 'YXZ')))
    }
    for (const o of inst) { o.m.instanceMatrix.needsUpdate = true; o.gone.needsUpdate = true; o.m.visible = o.m.count > 0; o.m.castShadow = o.k !== 'far' && (shade === 'all' || o.k === 'near' || o.k === 'fine' || (shade && o.k !== 'low')) }
  }
  /** Single branches right in front of the camera: [[x, y, z, turn, pitch, roll, size, which], ...], foot of the branch in world metres. */
  function frame(list) { for (const o of hero) o.m.count = 0; list.forEach(([x, y, z, ry, rx = 0, rz = 0, s = 1, i = 0]) => hero.length && set(hero[i % hero.length], x, y, z, s, q.setFromEuler(e.set(rx, ry, rz, 'YXZ')))); for (const o of hero) { o.m.instanceMatrix.needsUpdate = true; o.gone.needsUpdate = true; o.m.visible = o.m.count > 0 } }
  return { dress, frame, inst, mat, reset() {}, count() { let n = 0; for (const o of inst) if (o.m.visible) n += o.m.count * o.m.geometry.index.count / 3 * (o.m.castShadow ? 2 : 1); return n }, list() { return inst.filter((o) => o.m.visible).map((o) => `${o.k} ${o.m.count}x${Math.round(o.m.geometry.index.count / 3)}`).join(', ') }, dispose() { for (const o of inst) { o.m.geometry.dispose(); o.m.dispose() } mat.dispose(); depth.dispose() } }
}
