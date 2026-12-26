import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import LAYOUT from './nutcracker-bones.json'

// The Nutcracker King of the mode The Long Night: the nutcracker's own body with a crown instead of the hat, a gold chain with a star on the chest and
// gold embroidery on the red cloth. Everything is made here in code and lies in the same mesh, so he costs exactly as many draws as any nutcracker.
// The crown hangs on the bone of the hat and falls off as the hat does. What a piece is made of stands in skinIndex.y, which moves nothing (its weight is 0):
const GOLD = 1, VELVET = 2, ERMINE = 3, RUBY = 4, EMERALD = 5
const I = Object.fromEntries(LAYOUT.bones.map((b, i) => [b[0], i])), TAU = Math.PI * 2

/** The crown: a ring of ermine, a band set with stones, eight points, a velvet cap and four hoops that carry a star. */
function crown(fine) {
  const out = [], n = fine ? 1 : 0.45, seg = (v) => Math.max(3, Math.round(v * n)), put = (g, kind) => out.push([g, I.hat, kind])
  const lathe = (p, s) => new THREE.LatheGeometry(p.map(([y, r]) => new THREE.Vector2(r, y)), seg(s))
  put(lathe([[1.822, 0.172], [1.826, 0.196], [1.838, 0.211], [1.856, 0.215], [1.872, 0.208], [1.88, 0.19]], fine ? 32 : 14), ERMINE)
  put(lathe([[1.868, 0.186], [1.87, 0.203], [1.876, 0.207], [1.882, 0.203], [1.886, 0.2], [1.93, 0.206], [1.934, 0.21], [1.94, 0.213], [1.946, 0.209], [1.948, 0.2], [1.944, 0.194], [1.88, 0.188]], fine ? 36 : 14), GOLD)
  put(lathe([[1.9, 0.19], [1.96, 0.192], [2.02, 0.181], [2.07, 0.15], [2.095, 0.1], [2.092, 0.05], [2.075, 0.0]], fine ? 24 : 12), VELVET)
  const lily = new THREE.Shape(); lily.moveTo(-0.034, 0); lily.bezierCurveTo(-0.02, 0.016, -0.016, 0.026, -0.018, 0.034); lily.bezierCurveTo(-0.05, 0.028, -0.054, 0.066, -0.03, 0.068); lily.bezierCurveTo(-0.034, 0.056, -0.022, 0.05, -0.014, 0.056)
  lily.bezierCurveTo(-0.022, 0.078, -0.008, 0.094, 0, 0.112); lily.bezierCurveTo(0.008, 0.094, 0.022, 0.078, 0.014, 0.056); lily.bezierCurveTo(0.022, 0.05, 0.034, 0.056, 0.03, 0.068); lily.bezierCurveTo(0.054, 0.066, 0.05, 0.028, 0.018, 0.034); lily.bezierCurveTo(0.016, 0.026, 0.02, 0.016, 0.034, 0)
  const spike = new THREE.Shape(); spike.moveTo(-0.03, 0); spike.quadraticCurveTo(-0.006, 0.012, -0.005, 0.05); spike.lineTo(0.005, 0.05); spike.quadraticCurveTo(0.006, 0.012, 0.03, 0)
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU, tall = k % 2 === 0, g = new THREE.ExtrudeGeometry(tall ? lily : spike, { depth: 0.006, bevelEnabled: fine, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 1, curveSegments: fine ? 3 : 1 }), p = g.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = 0.2 + p.getZ(i) + y * 0.16, t = a + x / 0.2; p.setXYZ(i, Math.sin(t) * r, 1.943 + y, -Math.cos(t) * r) } // bent round the head and leaning outwards
    g.scale(1, 1, -1); g.scale(1, 1, -1); g.computeVertexNormals(); put(g, GOLD)
    const at = (geo, r, y, kind, tilt = 0) => { geo.rotateX(tilt); geo.rotateY(-a); geo.translate(Math.sin(a) * r, y, -Math.cos(a) * r); put(geo, kind) }
    if (!tall) at(new THREE.SphereGeometry(0.0115, seg(12), seg(9)), 0.212, 2.0, GOLD)
    const stone = new THREE.SphereGeometry(1, seg(12), seg(8)); stone.scale(tall ? 0.017 : 0.012, tall ? 0.013 : 0.012, 0.009); at(stone, 0.207, 1.909, tall ? RUBY : EMERALD)
    if (fine) { const rim = new THREE.TorusGeometry(1, 0.17, 4, 12); rim.scale(tall ? 0.0185 : 0.0135, tall ? 0.0145 : 0.0135, 0.014); at(rim, 0.205, 1.909, GOLD) }
    if (tall) { const s = new THREE.SphereGeometry(0.0072, seg(8), seg(6)); at(s, 0.215, 1.99, RUBY) }
  }
  for (let k = 0; k < 4; k++) { // the hoops
    const a = k / 4 * TAU + TAU / 8, c = new THREE.CatmullRomCurve3([[0.203, 1.945], [0.226, 2.03], [0.205, 2.105], [0.13, 2.142], [0.05, 2.128], [0.0, 2.135]].map(([r, y]) => new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r))); const g = new THREE.TubeGeometry(c, fine ? 12 : 6, 0.0085, fine ? 6 : 3); put(g, GOLD)
    if (fine) for (let i = 1; i < 6; i++) { const p = c.getPoint(i / 7), b = new THREE.SphereGeometry(0.009, 6, 4); b.translate(p.x + Math.sin(a) * 0.006, p.y + 0.007, p.z - Math.cos(a) * 0.006); put(b, ERMINE + 10) } // small pearls
  }
  const orb = new THREE.SphereGeometry(0.026, seg(16), seg(12)); orb.translate(0, 2.155, 0); put(orb, GOLD); const st = star(0.055, 0.022, 5, 0.012, fine); st.translate(0, 2.226, -0.006); put(st, GOLD)
  return fine ? out : out.filter(([g]) => g.index?.count !== 0)
}
function star(R, r, n, depth, fine) { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, l = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * l, Math.cos(a) * l) } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: fine, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 1 }) }

/** A chain over the shoulders with a star on it. It lies on the chest: how far out that is is read from the body itself. */
function chain(base, fine) {
  const out = [], P = base.attributes.position, S = base.attributes.skinIndex, front = (x, y) => { let z = -0.2; for (let i = 0; i < P.count; i++) if (S.getX(i) === I.torso && Math.abs(P.getX(i) - x) < 0.03 && Math.abs(P.getY(i) - y) < 0.03) z = Math.min(z, P.getZ(i)); return z }
  const N = fine ? 15 : 7, at = []; for (let i = 0; i < N; i++) { const t = i / (N - 1) * 2 - 1, x = t * 0.2, y = 1.235 + 0.225 * Math.abs(t) ** 1.7; at.push(new THREE.Vector3(x, y, front(x, y) - 0.012)) }
  at.forEach((p, i) => { const q = at[Math.min(N - 1, i + 1)], o = at[Math.max(0, i - 1)], roll = Math.atan2(q.y - o.y, q.x - o.x), g = i % 2 ? new THREE.TorusGeometry(0.0125, 0.0042, fine ? 5 : 3, fine ? 11 : 5) : new THREE.SphereGeometry(0.0125, fine ? 8 : 5, fine ? 6 : 3); if (!(i % 2)) g.scale(1.25, 0.8, 0.6); g.rotateZ(roll); g.translate(p.x, p.y, p.z); out.push([g, I.torso, GOLD]) })
  const c = at[(N - 1) / 2 | 0], m = star(0.058, 0.03, 8, 0.008, fine); m.rotateY(Math.PI); m.translate(c.x, c.y - 0.062, c.z + 0.002); out.push([m, I.torso, GOLD]); const r = new THREE.SphereGeometry(0.019, fine ? 12 : 6, fine ? 8 : 4); r.scale(1, 1, 0.6); r.translate(c.x, c.y - 0.062, c.z - 0.008); out.push([r, I.torso, RUBY]); return out
}
/** The nutcracker without its hat, with all this. */
function dress(base, fine) {
  const S = base.attributes.skinIndex, src = base.index ? base.index.array : Array.from({ length: S.count }, (_, i) => i), keep = []; for (let i = 0; i < src.length; i += 3) { const b = S.getX(src[i]); if (b !== I.hat && b !== I.plume) keep.push(src[i], src[i + 1], src[i + 2]) }
  const body = new THREE.BufferGeometry(); for (const k in base.attributes) body.setAttribute(k, base.attributes[k]); body.setIndex(keep); const list = [body]
  for (const [g0, bone, kind] of [...crown(fine), ...chain(base, fine)]) {
    const g = g0, n = g.attributes.position.count, r = new THREE.BufferGeometry(); for (const k in base.attributes) { const like = base.attributes[k], own = k === 'position' || k === 'normal' ? g.attributes[k].array : new like.array.constructor(n * like.itemSize).fill(k === 'color' ? 1 : 0); if (k === 'skinIndex') for (let i = 0; i < n; i++) { own[i * 4] = bone; own[i * 4 + 1] = kind } if (k === 'skinWeight') for (let i = 0; i < n; i++) own[i * 4] = like.array instanceof Uint8Array ? 255 : 1; r.setAttribute(k, new THREE.BufferAttribute(own, like.itemSize, like.normalized)) }
    r.setIndex(g.index ? [...g.index.array] : Array.from({ length: n }, (_, i) => i)); list.push(r)
  }
  const g = mergeGeometries(list), used = new Map(), idx = g.index.array, names = Object.keys(g.attributes), to = []; for (const i of idx) { let j = used.get(i); if (j === undefined) used.set(i, (j = used.size)); to.push(j) } // the hat's corners go as well
  const o = new THREE.BufferGeometry(); for (const k of names) { const a = g.attributes[k], v = new a.array.constructor(used.size * a.itemSize); for (const [i, j] of used) for (let c = 0; c < a.itemSize; c++) v[j * a.itemSize + c] = a.array[i * a.itemSize + c]; o.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize, a.normalized)) } o.setIndex(to); return o
}

const HEAD = `
 varying vec3 vBind; varying vec2 vMade;
 float kHash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
 float kNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(kHash(i), kHash(i + vec3(1,0,0)), f.x), mix(kHash(i + vec3(0,1,0)), kHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(kHash(i + vec3(0,0,1)), kHash(i + vec3(1,0,1)), f.x), mix(kHash(i + vec3(0,1,1)), kHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
 // a vine with leaves, in metres on the cloth: below 0 is thread
 float kVine(vec2 p) {
  float c = .098, i = floor(p.x / c + .5); p.x -= i * c; p.y += i * .037; float w = .0165 * sin(p.y * 57.12), d = abs(p.x - w) * .8 - .0028, k = floor(p.y / .055 + .5), s = mod(k, 2.) * 2. - 1.;
  for (int j = 0; j < 2; j++) { float m = j == 0 ? s : -s; vec2 q = p - vec2(.0165 * sin((k * .055 + (j == 0 ? .0 : .021)) * 57.12), k * .055 + (j == 0 ? .0 : .021)); q = mat2(.80, .60, -.60, .80) * vec2(q.x * m, q.y); d = min(d, (length((q - vec2(.0155, 0.)) * vec2(1., 2.5)) - .0135) * .5); d = min(d, length(q - vec2(.004, .017)) - .0034); }
  return d; }
 vec3 kBump(vec3 n, float h) { vec3 e = -vViewPosition, sx = dFdx(e), sy = dFdy(e), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }
 float kOn = 0., kRough = 1., kMetal = 0., kHigh = 0.; vec3 kGlow = vec3(0.);
`
const COLOR = `#include <color_fragment>
 { int made = int(vMade.y + .5), bone = int(vMade.x + .5); vec3 p = vBind; float grain = kNoise(p * 260.), far = fwidth(p.y) + fwidth(p.x) * .5;
  if (made == ${GOLD}) { // beaten gold: small dents, darker in the hollows, brighter where it is rubbed
   float dent = kNoise(p * 95.) * .6 + kNoise(p * 190.) * .4, wear = kNoise(p * 22.); kOn = 1.; kMetal = 1.; float beat = smoothstep(.25, .75, kNoise(p * 62.)), old = smoothstep(.55, .28, dent) * smoothstep(.35, .7, kNoise(p * 31. + 7.)); kRough = .16 + .2 * wear * grain + .3 * old; kHigh = beat * .0021 + dent * .0009; diffuseColor.rgb = mix(vec3(1., .58, .17), vec3(1., .72, .30), beat * wear); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26, .115, .028), old * .8); kGlow = vec3(.105, .043, .007) * (1. - .75 * old) * (.55 + .45 * beat);
   if (p.y > 1.887 && p.y < 1.93) { float a = atan(p.x, -p.z), e = sin(a * 48. + sin(p.y * 260.) * 1.2) * sin(p.y * 300.); float line = smoothstep(.55, .8, abs(e)); kHigh -= line * .0012; diffuseColor.rgb *= 1. - .45 * line; }
  } else if (made == ${VELVET}) { float pile = kNoise(p * vec3(420., 90., 420.)); kOn = 1.; kRough = .95; diffuseColor.rgb = vec3(.30, .008, .022) * (.6 + .8 * pile); kHigh = pile * .0009; kGlow = vec3(.10, .004, .01) * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5);
  } else if (made == ${ERMINE}) { float hair = kNoise(p * vec3(330., 120., 330.)), a = atan(p.x, -p.z) * 9.; float row = step(1.853, p.y), t = fract(a / 1.5708 + row * .5) - .5; float tail = smoothstep(.13, .06, length(vec2(t * 1.1, (p.y - (row > .5 ? 1.866 : 1.842)) * 30.))); kOn = 1.; kRough = 1.; diffuseColor.rgb = mix(vec3(.86, .82, .74) * (.72 + .4 * hair), vec3(.03, .025, .025), tail); kHigh = hair * .0016;
  } else if (made == ${ERMINE + 10}) { kOn = 1.; kRough = .22; diffuseColor.rgb = vec3(.90, .86, .80);
  } else if (made == ${RUBY} || made == ${EMERALD}) { float deep = kNoise(p * 160.); kOn = 1.; kRough = .06; diffuseColor.rgb = made == ${RUBY} ? vec3(.52, .008, .03) : vec3(.01, .30, .10); diffuseColor.rgb *= .5 + deep; kGlow = diffuseColor.rgb * (.35 + .5 * deep);
  } else if ((bone == ${I.torso} || bone == ${I.hips} || bone == ${I.armL} || bone == ${I.armR} || bone == ${I.foreL} || bone == ${I.foreR})) { // gold thread on whatever is red cloth
   vec3 c = diffuseColor.rgb; float red = smoothstep(1.9, 3.2, c.r / max(.004, c.g)) * smoothstep(.015, .05, c.r); if (red > .01) {
    bool sleeve = bone != ${I.torso} && bone != ${I.hips}; float side = sleeve ? (p.x < 0. ? -.382 : .382) : 0.; vec2 q = vec2(atan(p.x - side, -p.z) * (sleeve ? .0828 : .2808), p.y);
    float d = kVine(q), thread = smoothstep(far * .7 + .0004, -far * .7 - .0002, d); thread = mix(thread, .30, smoothstep(.012, .03, far)); float twist = .5 + .5 * sin((q.x + q.y) * 2600.) * smoothstep(.0014, .0005, far);
    kOn = thread * red; kMetal = .92; kRough = .34 + .12 * twist; vec3 g = mix(vec3(.70, .40, .10), vec3(1., .74, .32), twist); diffuseColor.rgb = mix(c * (1. - .22 * smoothstep(.006, .0, d) * red), g, kOn); kHigh = kOn * .0014 + twist * kOn * .0003; } } }`

/** Puts the King's things on a body from createNutcrackerBodies when he comes, and takes them off when somebody else gets that body. */
export function createKing(ctx) {
  const all = ctx.soldiers?.nuts?.all; if (!all?.length) return null
  const base = [all[0].mesh.geometry, all[0].lite.geometry], shape = [dress(base[0], true), dress(base[1], false)], clothes = new Map()
  function coat(m) {
    const c = m.clone(), was = m.onBeforeCompile, key = m.customProgramCacheKey; c.customProgramCacheKey = () => key() + ' king'
    c.onBeforeCompile = (s, r) => { was(s, r)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vBind; varying vec2 vMade;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = position; vMade = skinIndex.xy;')
      s.fragmentShader = s.fragmentShader.replace('void main() {', HEAD + 'void main() {').replace('#include <color_fragment>', COLOR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, kRough, kOn);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, kMetal, kOn);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (vMade.y > .5) normal = normalize(vNormal) * faceDirection; normal = kBump(normal, kHigh);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += kGlow;').replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('float ambientOcclusion =', 'float ambientOcclusion = vMade.y > .5 ? 1. :')) } // the new pieces have no place on the body's pictures
    return c
  }
  const own = (b) => { let c = clothes.get(b); if (!c) clothes.set(b, (c = [coat(b.mat.red), coat(b.far.red)])); return c }
  function wear(b) { const c = own(b); b.mesh.geometry = shape[0]; b.lite.geometry = shape[1]; b.mesh.material = c[0]; b.lite.material = c[1]; b.king = true }
  function off(b) { b.mesh.geometry = base[0]; b.lite.geometry = base[1]; b.king = false; if (b.actor) { b.mesh.material = b.mat[b.actor.team]; b.lite.material = b.far[b.actor.team] } }
  for (const b of all) own(b)
  // hidden from the beginning: the rehearsal (shared/rehearse.js) draws everything in the scene once, so his shape and shader are ready long before he comes
  const parent = all[0].mesh.parent, warm = [0, 1].map((i) => { const like = i ? all[0].lite : all[0].mesh, o = new THREE.SkinnedMesh(shape[i], clothes.get(all[0])[i]); o.name = 'nutcracker king'; o.bind(all[0].sk, new THREE.Matrix4()); o.matrixAutoUpdate = false; o.receiveShadow = true; o.castShadow = !!i; o.layers.mask = like.layers.mask; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -60, 0), 0.1); o.visible = false; parent.add(o); return o })
  ctx.events.on('night:king', ({ actor }) => { const b = all.find((x) => x.actor === actor); if (b) wear(b) })
  ctx.events.on('spawn', ({ actor }) => { for (const b of all) if (b.king && (b.actor === actor || !b.actor) && !actor.king) off(b) })
  ctx.events.on('match:state', ({ state }) => { if (state === 'countdown') for (const b of all) if (b.king) off(b) })
  return { wear, off, shape, warm, triangles: shape.map((g) => g.index.count / 3), before: base.map((g) => (g.index ? g.index.count : g.attributes.position.count) / 3) }
}
