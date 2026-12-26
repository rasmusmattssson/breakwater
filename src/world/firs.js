import * as THREE from 'three'
import { createRng } from '../core/rng.js'
import { SKY } from './glsl.js'

// Real firs. Blender makes branches with sprays of twigs and lumps of snow (blender/xmas_fir*.py, key `fir`);
// here whole trees grow from them: branches in uneven rings, heavy ones hanging, young ones reaching up,
// gaps, broken and bare ones low down. Everything keeps its real size, so needles are as big on a small tree as on a tall one.
//
// Geometry has: position, normal (rounded over the crown, so the tree is lit as one body), uv,
//   aS   0 = no snow, above 0 = lump of snow (its shade)
//   aF   shade towards the trunk, how thin and see-through the tips are (on snow: 0 at its rim .. 1 inside), how much snow dust sticks to the needles
//   aG   light of the small bulbs nearby (only when asked for)
// Bark has 8 added to uv.x: that is how the material knows it.

const { lerp, clamp } = THREE.MathUtils, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0)
const KIT = [['a', 2.35, 3], ['b', 1.6, 3], ['c', 1.05, 3], ['d', 0.66, 3], ['e', 0.4, 2]], LEVEL = { near: '', mid: 'M', low: 'L' }

/** Attribute lists that grow; turned into one geometry at the end. */
class Sink {
  constructor() { this.p = []; this.n = []; this.uv = []; this.s = []; this.f = []; this.i = []; this.count = 0 }
  vert(p, n, u, v, s, a, b, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.s.push(s); this.f.push(a, b, c); return this.count++ }
  geometry(glow) {
    const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n)), n8 = (a, m) => { const o = new Int8Array(this.count * 4); for (let i = 0; i < this.count; i++) for (let j = 0; j < 3; j++) o[i * 4 + j] = Math.round(clamp(a[i * 3 + j], -1, 1) * m); return o }
    set('position', new Float32Array(this.p), 3); g.setAttribute('normal', new THREE.BufferAttribute(n8(this.n, 127), 4, true)); set('uv', new Float32Array(this.uv), 2); set('aS', new Float32Array(this.s), 1)
    const f = new Uint8Array(this.count * 4); for (let i = 0; i < this.count; i++) for (let j = 0; j < 3; j++) f[i * 4 + j] = Math.round(clamp(this.f[i * 3 + j], 0, 1) * 255); g.setAttribute('aF', new THREE.BufferAttribute(f, 4, true))
    if (glow) set('aG', glow, 3)
    g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g
  }
}

/** Smooth random hills round the tree: angle and height in, about -1..1 out. */
const hills = (rng) => { const w = Array.from({ length: 7 }, (_, i) => [rng.range(0.5, 1) / (1 + i * 0.35), 1 + (i % 4), rng.range(0.5, 2.6) * (i % 2 ? 1 : -1), rng() * TAU]), s = w.reduce((a, q) => a + q[0], 0) * 0.55; return (a, y) => w.reduce((t, q) => t + q[0] * Math.sin(a * q[1] + y * q[2] + q[3]), 0) / s }

/**
 * Where the branches of one tree are. h: height, r: length of the longest branches, foot: height of the lowest living ones.
 * heavy 0..1: how far they hang. gaps 0..1: missing branches. shape: below 1 a full round crown, above 1 a narrow one. inner: branches start this far from the trunk.
 */
export function plan(seed, { h = 9, r = 2.2, foot = 0.9, heavy = 0.5, gaps = 0.12, shape = 0.85, ring = 0.50, full = 1, bent = 0.02, uneven = 0.17, dead = 4, inner = 0, top = 1, load = 1 } = {}) {
  const rng = createRng(seed), wob = hills(rng), L = [], lean = rng() * TAU, bow = (y) => { const t = y / h; return V(Math.cos(lean) * bent * h * Math.sin(t * 2.6) * 0.6 + 0.012 * h * Math.sin(t * 9 + lean) * t * 0.35, y, Math.sin(lean) * bent * h * Math.sin(t * 2.6) * 0.6) }
  const crown = (y, a = 0) => { const u = clamp((y - foot) / (h - foot), 0, 1); return (r * Math.pow(1 - u, shape) * (0.86 + 0.14 * Math.min(1, u * 7)) + 0.16) * (1 + uneven * wob(a, y * 1.5)) }
  const add = (y, a, l, pitch, kind, o = {}) => {
    const b = { y, a, l, pitch, roll: rng.range(-0.22, 0.22), kind, v: rng.int(0, 5), k: rng(), from: inner, ...o }; L.push(b)
    if (l > 2.6 && kind === 'g') { b.l = 2.45 * l / (l + 0.2); b.from = l - b.l; b.y += Math.sin(pitch) * b.from * 0.8; if (rng() < 0.6) L.push({ ...b, y: y + rng.range(-0.1, 0.1), a: a + rng.range(-0.2, 0.2), l: Math.min(2.2, b.from + 0.7), from: 0, v: rng.int(0, 5), k: rng(), load: 0 }) } // very long ones: the fan sits further out, a second one fills the inside
  }
  let y = foot, n = 0
  while (y < h - 0.42 * Math.min(1, h / 3)) {
    const u = (y - foot) / (h - foot), R0 = crown(y), m = Math.max(4, Math.round((3.7 + 1.25 * Math.min(R0, 2.6) + 3.4 * Math.max(0, R0 - 2.6)) * full * rng.range(0.85, 1.15))), a0 = rng() * TAU
    for (let i = 0; i < m; i++) {
      const a = a0 + (i + rng.range(-0.30, 0.30)) / m * TAU; if (rng() < gaps * (1.2 - u)) { if (rng() < 0.4 && u < 0.5) add(y, a, crown(y, a) * rng.range(0.2, 0.45), -0.1, 'x'); continue }
      const l = crown(y, a) * rng.range(0.84, 1.12), up = lerp(-0.34 * heavy, 0.95, Math.pow(u, 1.5 + heavy * 0.6)) + rng.range(-0.13, 0.13); add(y + rng.range(-0.06, 0.06), a, l, up, 'g', { load: load * (u > 0.85 ? 0.6 : 1) })
    }
    // shorter ones between the rings
    const f = Math.round(m * lerp(0.30, 0.85, u)); for (let i = 0; i < f; i++) { const yy = y + ring * rng.range(0.3, 0.75), a = rng() * TAU; if (yy < h - 0.4) add(yy, a, crown(yy, a) * rng.range(0.42, 0.78), lerp(-0.2 * heavy, 0.85, u * u) + rng.range(-0.2, 0.2), 'g', { load }) }
    y += ring * lerp(1.10, 0.50, u) * rng.range(0.8, 1.2) * clamp(0.55 + h / 14, 0.62, 1.1); n++
  }
  for (let i = 0; i < dead; i++) add(rng.range(0.25, 1) * foot, rng() * TAU, r * rng.range(0.2, 0.5), rng.range(-0.35, 0.05), 'x') // bare and broken, under the living ones
  return { seed, h, r, foot, crown, bow, list: L, top }
}

/** Point on a planned branch, t: 0 at the trunk .. 1 at the tip. */
export function onBranch(p, b, t) {
  const f = b.l * t * (1 - 0.1 * t), z = b.l * (0.11 * t - 0.30 * t * t + 0.11 * t ** 4), c = p.bow(b.y), d = b.from + f * Math.cos(b.pitch) - z * Math.sin(b.pitch)
  return [c.x + Math.cos(b.a) * d, b.y + f * Math.sin(b.pitch) + z * Math.cos(b.pitch), c.z + Math.sin(b.a) * d]
}

/** Grows a planned tree. level: near, mid, low, far. snow 0..1: how many branches carry lumps. dust 0..1. */
export function grow(kit, p, level = 'near', { snow = 1, dust = 1, trunk = true, glow, lean = false, upto = 1e9 } = {}) { // upto: the finest twigs only below this height, the rest one step simpler
  const out = new Sink(), rng = createRng(p.seed + 77), parts = kit.parts, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), at = V(), nn = V(), o = V(), far = level === 'far', sfx = LEVEL[level] ?? 'L'
  const put = (pieces, m, { dusty = 1, wood = true, y0 = 0, tone = 1 } = {}) => {
    N.getNormalMatrix(m)
    for (const { geometry: g, surface } of pieces) {
      if (surface === 'bark' && !wood) continue
      const P = g.attributes.position, G = g.attributes.normal, U = g.attributes.uv, X = g.attributes.uv1, base = out.count, sn = surface === 'snow', bk = surface === 'bark'
      for (let i = 0; i < P.count; i++) {
        at.fromBufferAttribute(P, i).applyMatrix4(m); nn.fromBufferAttribute(G, i).applyMatrix3(N).normalize(); const c = p.bow(clamp(at.y, 0, p.h)), dx = at.x - c.x, dz = at.z - c.z, d = Math.hypot(dx, dz), R = p.crown(clamp(at.y, p.foot, p.h), Math.atan2(dz, dx)), rel = clamp(d / (R * 0.92), 0, 1), tip = X.getX(i), z = 1 - X.getY(i) // the exporter counts v from the other side
        if (!(nn.lengthSq() > 0.5)) nn.copy(UP)
        const shade = lerp(sn ? 0.50 : 0.24, 1, Math.pow(rel, 1.15)) * tone
        if (!sn && !bk) { o.set(dx / R, 0.42 + 0.5 * (1 - rel), dz / R).normalize(); if (nn.dot(o) < 0) nn.negate(); nn.lerp(o, p.round ?? 0.68).normalize() }
        out.vert(at, nn, U.getX(i) + (bk ? 8 : 0), U.getY(i), sn ? Math.max(0.05, shade * lerp(0.62, 1, z)) : 0, shade, sn ? z : bk ? 0 : tip * lerp(0.25, 1, rel), (bk ? 0.5 : z) * dusty * dust)
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) out.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) out.i.push(base + i)
    }
  }
  for (const b of p.list) {
    if (far) break
    // lean: fine branches only low down, where a camera on the ground is; the rest one step lighter
    const lv = !lean ? (level === 'near' && b.y > upto ? 'mid' : level) : level === 'near' ? (b.y < Math.min(2.2, p.foot + 1.0) && b.k < 0.55 ? 'near' : 'mid') : level === 'mid' ? (b.k < 0.26 ? 'mid' : 'low') : level, sfx = LEVEL[lv]
    if (level === 'low' && (b.kind === 'x' || b.k > (lean ? 0.23 : 0.36)) || lean && level === 'mid' && (b.k > 0.62 || lv === 'low' && b.kind === 'x')) continue
    if ((level === 'mid' || lean && lv === 'mid') && b.k > 0.80) continue
    let name, size; if (b.name) { name = b.name; size = 1 } else if (b.kind === 'x') { const i = b.v % 3; name = 'x' + i; size = clamp(b.l / [1.2, 0.8, 1.6][i], 0.45, 1.1) } else { const [k, len, n] = KIT.reduce((s, c) => (Math.abs(Math.log(c[1] / b.l)) < Math.abs(Math.log(s[1] / b.l)) ? c : s)); name = k + (b.v % n); size = b.l / len }
    const c = p.bow(b.y); M.compose(at.set(c.x + Math.cos(b.a) * b.from, b.y, c.z + Math.sin(b.a) * b.from), q.setFromEuler(e.set(b.pitch, -b.a - Math.PI / 2, b.roll, 'YXZ')), o.set(size, size, size)); if (lv === 'low') M.scale(o.set(1.35, 1, 1.03)); else if (lv === 'mid') M.scale(o.set(lean ? 1.22 : 1.1, 1, 1))
    put(parts[name + sfx] || [], M, { dusty: b.load ?? 0.6 }); if (b.k * (lv === 'low' ? 2.7 : lv === 'mid' ? 1.25 : 1) < snow * (b.load ?? 1)) put(parts[name + sfx + '_snow'] || [], M)
  }
  if (far) for (let i = 0, n = 17; i < n; i++) { // a few wide sprays in a spiral
    const u = Math.pow(i / n, 0.86), y = lerp(p.foot, p.h * 0.93, u), a = i * 2.4 + p.seed, l = p.crown(y, a) * rng.range(0.85, 1.12), c = p.bow(y); M.compose(at.set(c.x, y, c.z), q.setFromEuler(e.set(lerp(-0.42, 0.7, u * u), -a - Math.PI / 2, 0, 'YXZ')), o.set(l / 0.66 * 2.0, l / 0.66, l / 0.66)); put(parts['d' + (i % 3) + 'L'], M, { dusty: 1 })
  }
  if (p.top && !far) for (const t of p.top === 2 ? [-0.2, 0.24] : [0]) { const c = p.bow(p.h - 0.62); M.compose(at.copy(c), q.setFromEuler(e.set(t, p.seed, t)), o.setScalar(1)); put(parts['top' + sfx] || [], M, { dusty: 0.7 }) }
  if (trunk) { // bark runs up the trunk at its real size; the foot spreads into roots
    const near = level === 'near', sides = far ? 3 : level === 'low' ? 4 : level === 'mid' ? 6 : 24, R0 = 0.030 + p.h * 0.0145, wob = hills(rng), top = p.h - 0.35, ys = near ? [0, 0.05, 0.12, 0.21, 0.33, 0.48, 0.68, 0.94, 1.25, 1.6].filter((y) => y < top * 0.6) : [0], more = far ? 1 : level === 'low' ? 2 : level === 'mid' ? 5 : 9, y1 = ys[ys.length - 1], base = out.count
    for (let i = 1; i <= more; i++) ys.push(lerp(y1, top, Math.pow(i / more, near ? 1.15 : 1.4))); const n = ys.length - 1
    // radius at height y: thinner upwards, uneven, and at the ground five or so roots run out
    const root = (a) => Math.pow(0.5 + 0.5 * Math.sin(a * 5 + p.seed + 0.9 * Math.sin(a * 2 + p.seed)), 2.2), rad = (a, y) => R0 * ((Math.pow(Math.max(0, 1 - y / top), 0.8) + 0.05) * (1 + 0.06 * wob(a, y * 2) + (near ? 0.025 * Math.sin(a * 9 + y * 1.7 + p.seed) : 0)) + 0.20 * Math.exp(-y * 3) + 1.45 * root(a) * Math.exp(-Math.max(0, y) * 6.5))
    for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) {
      const y = ys[i], c = p.bow(y), a = j / sides * TAU, r = rad(a, y), da = (rad(a + 0.02, y) - rad(a - 0.02, y)) / 0.04 / r, dy = (rad(a, y + 0.02) - rad(a, y - 0.02)) / 0.04, ca = Math.cos(a), sa = Math.sin(a)
      at.set(c.x + ca * r, y - (i ? 0 : 0.12), c.z + sa * r); nn.set(ca + sa * da, -dy, sa - ca * da).normalize(); out.vert(at, nn, 8 + j / sides * Math.max(1, Math.round(R0 * TAU * 1.6)), y * 1.1, 0, y < p.foot ? 0.7 : 0.35, 0, 0.45 * dust)
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + sides + 1; out.i.push(a, b, a + 1, a + 1, b, b + 1) }
  }
  return out.geometry(glow && glow(out.p))
}

/** The four trees of the woods, nine metres tall, in four levels: near, mid, low, far. The same number is the same tree in every level. */
export const WOODS = [
  [101, { h: 9, r: 2.75, foot: 0.75, heavy: 0.70, gaps: 0.08, shape: 0.90 }],
  [102, { h: 9, r: 2.05, foot: 1.25, heavy: 1.0, gaps: 0.16, shape: 0.80, bent: 0.03, uneven: 0.24, dead: 7 }],
  [103, { h: 9, r: 2.80, foot: 1.10, heavy: 0.55, gaps: 0.27, shape: 0.95, bent: 0.045, uneven: 0.30, top: 2, dead: 8 }],
  [104, { h: 9, r: 3.05, foot: 0.45, heavy: 0.90, gaps: 0.12, shape: 1.05, uneven: 0.20, dead: 2 }],
]
/** lean: fewer triangles, for a whole wood. The result also has hero: three single branches of 1.5 m for right in front of the camera, foot at the origin, growing along -Z. */
export function forest(kit, opts = {}) { // opts may also be just the list of levels
  const { levels = ['near', 'mid', 'low', 'far', 'hero'], lean = false } = Array.isArray(opts) ? { levels: opts } : opts
  const p = WOODS.map(([s, o]) => plan(s, o)), one = (i) => ({ seed: 300 + i, h: 1, r: 1.5, foot: 0, round: 0.30, top: 0, crown: () => 1.5, bow: (y) => V(0, y, 0), list: [{ name: 'hero' + i, y: 0, a: -Math.PI / 2, l: 1.5, from: 0, pitch: 0, roll: 0, kind: 'g', k: 0 }] })
  return Object.fromEntries(levels.map((l) => [l, l === 'hero' ? (kit.parts.hero0 ? [0, 1, 2].map((i) => grow(kit, one(i), 'near', { trunk: false })) : []) : p.map((t) => grow(kit, t, l, { snow: 0.92, lean }))]))
}

/**
 * Material for everything grown here. vertHead, vertMain: extra vertex code, vertMain runs right after `vec3 transformed` is set and may lower `snowKeep` (1 = all its snow, 0 = shaken off).
 * world: { sun, shared } adds the haze of the port. glow: geometry has aG. depth: the same cut-out for shadows (MeshDepthMaterial).
 */
export function firMaterial(kit, { vertHead = '', vertMain = '', vertWorld = '', depth = false, world, glow = false, snow = 1, key = '' } = {}) {
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, alphaToCoverage: true })
  const U = m.userData.u = { tFir: { value: kit.color }, tCut: { value: kit.mask }, tNrm: { value: kit.normal }, tBark: { value: kit.bark }, tBarkN: { value: kit.barkNormal }, tSnow: { value: kit.snow }, uSnow: { value: snow }, uGlow: { value: 1 }, ...(world?.shared || {}) }
  const vert = (s) => s.replace('#include <common>', `#include <common>\nattribute float aS; attribute vec3 aF; ${glow ? 'attribute vec3 aG;' : ''} varying vec3 vF, vG, vP; varying vec4 vK; varying vec2 vT; ${vertHead}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat snowKeep = 1.; vT = uv; vP = position; vF = aF; vG = ${glow ? 'aG' : 'vec3(0.)'};\n${vertMain}\nvK = vec4(aS, snowKeep, 0., 0.);`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${vertWorld}`)
  const CUT = /* glsl */`
    uniform sampler2D tCut; varying vec3 vF, vG, vP; varying vec4 vK; varying vec2 vT;
    // needles get thinner than a pixel far away: raise the cover a little with every step down in size, so the tree keeps its body
    float cover(vec4 k){ vec2 d = max(abs(dFdx(vT)), abs(dFdy(vT)))*2048.; float lod = max(0., log2(max(d.x, d.y))); return k.g*(1.+lod*.30); }`
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = vert(s.vertexShader)
    if (depth) { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${CUT}`).replace('#include <map_fragment>', 'if (vK.x < .01 && vT.x < 4.) { if (cover(texture2D(tCut, vT)) < .42) discard; } else if (vK.x > .01 && vK.y < .2) discard;'); return }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      ${CUT} uniform sampler2D tFir, tNrm, tBark, tBarkN, tSnow; uniform float uSnow, uGlow${world ? ', uHaze' : ''}; ${world ? SKY(world.sun) + world.haze : ''}
      float gThin; vec3 gNrm; float gKind, gOcc; vec2 gBump;
      vec3 frame(vec3 n, vec3 p, vec2 uv, vec2 t){ vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, n), b = cross(n, q0), T = a*s0.x + b*s1.x, B = a*s0.y + b*s1.y; float d = max(dot(T,T), dot(B,B)), k = d < 1e-20 ? 0. : inversesqrt(d); return normalize(T*k*t.x + B*k*t.y + n); }`)
      // light falls round thin tips and through them, and a little way into snow
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float raw = dot( geometryNormal, directLight.direction ); float dotNL = gKind < .5 ? saturate( raw*.78+.22 ) : saturate( raw );').replace('reflectedLight.directSpecular += irradiance * specularBRDF', 'reflectedLight.directSpecular += saturate( raw ) * directLight.color * specularBRDF').replace('vec3 irradiance = dotNL * directLight.color;', /* glsl */`vec3 irradiance = dotNL * directLight.color;
        if (gKind > 1.5) reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseContribution) * vec3(.10,.15,.24) * smoothstep(-.7, .3, raw) * (1.-dotNL);
        else if (gThin > 0.) reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseContribution) * vec3(1.25,1.4,.55) * gThin * (.55*saturate(-raw) + 1.8*pow(saturate(dot(-geometryViewDir, directLight.direction)), 5.));`))
      .replace('#include <map_fragment>', /* glsl */`
      { bool snow = vK.x > .01, bark = vT.x > 4.; gKind = snow ? 2. : bark ? 1. : 0.; gThin = 0.; gOcc = 1.; vec3 col; float rough;
        vec3 big = texture2D(tSnow, vP.xz*.21+vP.y*.13).rgb, mid = texture2D(tSnow, vP.zx*.9+vP.y*.6).rgb;
        if (snow) { if (vK.y < .5) discard; // its lower edge crumbles away between the needles
          vec3 e1 = texture2D(tSnow, (vP.xz+vP.y)*2.1).rgb, e2 = texture2D(tSnow, (vP.xz-vP.y)*6.3).rgb; float a = vF.y-.20-(e1.r-.5+e1.b-.8)*1.6-(e2.g-.5+e2.b-.8)*1.0; diffuseColor.a = clamp(a/max(fwidth(a), .01)+.5, 0., 1.); if (diffuseColor.a < .02) discard;
          col = vec3(.735,.785,.850)*(.84+.22*big.b)*mix(.62, 1., vK.x); rough = .88;
        } else {
          vec4 n; float settle, dust = vF.z*uSnow*vK.y;
          if (bark) { col = texture2D(tBark, vT).rgb*.85; n = texture2D(tBarkN, vT); rough = n.b; gBump = (n.rg*2.-1.)*1.3; settle = n.b*.5+mid.b*.35; dust *= .8; }
          else { vec4 k = texture2D(tCut, vT); float a = cover(k), w = max(fwidth(a), .02); a = clamp((a-.42)/w+.5, 0., 1.); if (a <= .02) discard; diffuseColor.a = a;
            n = texture2D(tNrm, vT); col = texture2D(tFir, vT).rgb*(.80+.45*big.b)*mix(vec3(1.), vec3(1.10,1.02,.80), big.r); col *= .92+.25*vF.y; gThin = k.b*vF.y; gOcc = mix(.45, 1., k.r); rough = .50+.22*(1.-k.r); gBump = (n.rg*2.-1.)*vec2(1.,-1.); settle = n.b+(mid.b-.8)*.6; }
          // dust of snow, thickest on what faces the sky; from below it is hidden behind the needles
          float over = smoothstep(-.50, .20, dot(normalize(vViewPosition), normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))), sn = smoothstep(-.03, .20, settle-1.05+dust*.56*mix(.42, 1., over));
          col = mix(col, vec3(.70,.755,.83)*(.8+.25*mid.b), sn*.86); rough = mix(rough, .88, sn); gThin *= 1.-sn*.7; gBump *= 1.-.5*sn;
        }
        diffuseColor.rgb = col; gOcc *= mix(.30, 1., vF.x); if (snow) gOcc = mix(.55, 1., vF.x); diffuseColor.rgb *= mix(.55, 1., vF.x); gRgh = rough; }`)
      .replace('float gThin;', 'float gThin, gRgh;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;')
      // the crown is lit as one round body: normals never flip on the back of a spray
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal + vec3(0., 0., 1e-4)); vec3 nonPerturbedNormal = normal;')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        if (gKind > 1.5) { // relief of the snow from three sides
          vec3 g = normalize(cross(dFdx(vP), dFdy(vP)) + vec3(0., 1e-9, 0.)), w = pow(abs(g), vec3(4.)); w /= w.x+w.y+w.z; vec2 a = texture2D(tSnow, vP.zy*1.5).rg-.5, b = texture2D(tSnow, vP.xz*1.5).rg-.5, c = texture2D(tSnow, vP.xy*1.5).rg-.5; vec2 a2 = texture2D(tSnow, vP.xz*5.3+vP.y).rg-.5;
          vec3 d = vec3(0., a.y, a.x)*w.x + vec3(b.x, 0., b.y)*w.y + vec3(c.x, c.y, 0.)*w.z + vec3(a2.x, 0., a2.y)*.5; normal = normalize(normal + (viewMatrix*vec4(d, 0.)).xyz*1.5);
        } else normal = frame(normal, -vViewPosition, vT, gBump*.85);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gOcc; reflectedLight.indirectSpecular *= gOcc*gOcc;')
      .replace('#include <emissivemap_fragment>', '{ vec3 lamp = vG*uGlow; if (gKind > 1.5) lamp *= .5/(1.+1.1*max(lamp.r,max(lamp.g,lamp.b))); totalEmissiveRadiance += lamp*diffuseColor.rgb*(.6+.4*gOcc); }' /* snow right beside a bulb must not burn out */)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= gKind > .5 ? .35 : .8;')
    if (world) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb, vWP, cameraPosition);').replace('#include <common>', '#include <common>\nvarying vec3 vWP;'), s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wpF = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwpF = instanceMatrix*wpF;\n#endif\nvWP = (modelMatrix*wpF).xyz;')
  }
  m.customProgramCacheKey = () => `fir-${depth}-${!!world}-${glow}-${key}`
  return m
}
