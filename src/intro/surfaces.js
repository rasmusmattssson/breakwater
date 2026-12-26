import * as THREE from 'three'
import { createRng } from '../core/rng.js'
import { sendPicture } from '../shared/models.js'

// Real surfaces for the film's hero objects. Every set has three pictures baked in Blender (blender/intro_bake.py):
//   color, orm (red: open to the sky, green: roughness, blue: metal), normal.
// On top comes one small picture of fine scratches, dust and pores that repeats every ~12 cm, so a surface also holds from half a metre away.

let detail
/** Fine marks: r, g = slope, b = roughness, a = colour. Made once, 512 pixels, repeats without a seam. */
function fineMarks() {
  if (detail) return detail
  const N = 512, h = new Float32Array(N * N), r = new Float32Array(N * N).fill(0.5), c = new Float32Array(N * N).fill(0.5), rng = createRng(41), id = (x, y) => ((y % N + N) % N) * N + ((x % N + N) % N)
  for (let o = 0; o < 4; o++) { // soft pores in four sizes
    const s = 8 << o, g = new Float32Array(s * s); for (let i = 0; i < g.length; i++) g[i] = rng()
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * s, v = y / N * s, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), G = (m, n) => g[((j + n) % s) * s + ((i + m) % s)], k = (G(0, 0) * (1 - p) + G(1, 0) * p) * (1 - q) + (G(0, 1) * (1 - p) + G(1, 1) * p) * q; h[y * N + x] += (k - 0.5) * [0.5, 0.45, 0.5, 0.45][o]; r[y * N + x] += (k - 0.5) * [0.35, 0.25, 0.15, 0.1][o]; c[y * N + x] += (k - 0.5) * [0.3, 0.2, 0.15, 0.1][o] }
  }
  for (let i = 0; i < 260; i++) { // hair-thin scratches, most of them short
    let x = rng() * N, y = rng() * N, a = rng() * 6.283; const L = 14 + rng() ** 3 * 240, k = 0.12 + rng() * 0.4, bend = (rng() - 0.5) * 0.012
    for (let j = 0; j < L; j++) { a += bend; x += Math.cos(a); y += Math.sin(a); const f = Math.sin((j / L) * Math.PI) * k, q = id(Math.round(x), Math.round(y)); h[q] -= f; r[q] += f * 0.35; c[q] += f * 0.25 }
  }
  for (let i = 0; i < 900; i++) { const q = id(Math.floor(rng() * N), Math.floor(rng() * N)), k = rng(); h[q] -= k * 0.8; c[q] -= k * 0.3; r[q] += k * 0.2 } // pin holes and dust
  const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = 128 + Math.max(-127, Math.min(127, (h[id(x - 1, y)] - h[id(x + 1, y)]) * 150)); d[i + 1] = 128 + Math.max(-127, Math.min(127, (h[id(x, y - 1)] - h[id(x, y + 1)]) * 150)); d[i + 2] = Math.max(0, Math.min(255, r[y * N + x] * 255)); d[i + 3] = Math.max(0, Math.min(255, c[y * N + x] * 255)) }
  detail = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.generateMipmaps = true; detail.minFilter = THREE.LinearMipmapLinearFilter; detail.magFilter = THREE.LinearFilter; detail.anisotropy = 8; detail.needsUpdate = true; return detail
}
/** Numbers shared by all surfaces: uGlow = lamps, uSoot = 0 whole .. 1 burnt around uHit (metres, in the object's own space), uTime. */
export const values = () => ({ uGlow: { value: 1 }, uSoot: { value: 0 }, uHit: { value: new THREE.Vector4(0, 1, 2, 1.2) }, uHeat: { value: 0 } })

const HEAD = /* glsl */`
varying vec3 vOwn; uniform sampler2D tFine; uniform float uFine, uFineK, uSoot, uHeat, uGlow, uFuzz; uniform vec4 uHit;
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y), mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float burn, ember;`
/** One textured surface. set: { color, orm, normal }. fine: strength of the small marks, per: how often they repeat over the picture. fuzz: light caught by wool and fur at the edge. */
export function surface(set, u, { fine = 1, per = 40, fuzz = 0, normal = 1, skinned = false, ...more } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: set.color, roughnessMap: set.orm, metalnessMap: set.orm, aoMap: set.orm, normalMap: set.normal, roughness: 1, metalness: 1, normalScale: new THREE.Vector2(normal, normal), ...more })
  m.userData.u = u
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { tFine: { value: fineMarks() }, uFine: { value: per }, uFineK: { value: fine }, uFuzz: { value: fuzz } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position * length(modelMatrix[0].xyz);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
        vec4 fine = texture2D(tFine, vMapUv * uFine); diffuseColor.rgb *= 1. + (fine.a - .5) * .5 * uFineK; burn = 0.; ember = 0.;
        if (uSoot > 0.) { float q = distance(vOwn, uHit.xyz) / uHit.w, n = n3(vOwn * 9.) * .55 + n3(vOwn * 31.) * .3 + n3(vOwn * 90.) * .15; float k = (1. - q) * 1.15 + (n - .5) * 1.1; if (k * uSoot > .62) discard; burn = smoothstep(-.35, .42, k) * uSoot; ember = smoothstep(.50, .61, k * uSoot); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .010, .009) * (.6 + n), burn * .97); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (fine.b - .5) * .34 * uFineK, .06, 1.); roughnessFactor = mix(roughnessFactor, .92, burn);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - burn * .9;')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy = mapN.xy * normalScale + (fine.xy * 2. - 1.) * .30 * uFineK; mapN = normalize(mapN);'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(5., 1.1, .12) * ember * uHeat * (.4 + .6 * n3(vOwn * 60.));')
    if (fuzz) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uFuzz * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.5) * (reflectedLight.indirectDiffuse * 1.4 + reflectedLight.directDiffuse * .9) / max(diffuseColor.rgb, vec3(.06));\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'film-surface' + (fuzz ? 1 : 0); return m
}
/** Glass and lamps that go with the sets. */
export function lampParts(u) {
  const glow = (color, k, name) => { const m = new THREE.MeshStandardMaterial({ color: 0x120804, roughness: 0.3, emissive: color }); m.userData.u = u; m.onBeforeCompile = (s) => { s.uniforms.uGlow = u.uGlow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= uGlow * ${k.toFixed(2)} * (.55 + .45 * saturate(dot(normal, normalize(vViewPosition))));`) }; m.customProgramCacheKey = () => 'film-lamp' + k; m.name = name; return m }
  return { glass: new THREE.MeshPhysicalMaterial({ color: 0x8fa09c, transparent: true, opacity: 0.10, roughness: 0.035, metalness: 0, envMapIntensity: 1.1, depthWrite: false, specularIntensity: 1 }), lampRed: glow(0xff2410, 6, 'lampRed'), lampWarm: glow(0xffa040, 7, 'lampWarm'), flame: glow(0xffb250, 14, 'flame') }
}
/** All pictures with a common beginning: { hullColor, hullOrm, hullNormal } -> { color, orm, normal }. */
export const pictures = (model, name) => ({ color: model[name + 'Color'], orm: model[name + 'Orm'], normal: model[name + 'Normal'] })
/** Sends the pictures to the graphics card one at a time; they are unpacked beside the running picture first, so no frame waits for them. */
export async function upload(renderer, model, pause = () => null) {
  for (const t of Object.values(model)) if (t?.isTexture && t.image) {
    const img = t.image; let b = null; if (!t.isDataTexture) try { b = await createImageBitmap(img, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) } catch { /* the renderer unpacks it itself */ }
    if (await pause() === false) { b?.close(); return }
    if (b) t.image = b; renderer.initTexture(t); if (b) { t.image = img; b.close() }
  }
}
/** The same pictures in a smaller size, for objects that are far away in the match. Made beside the running picture; until they are there the surface has its middle colour. */
export function small(set, size = 1024) {
  const out = {}, flat = { color: [96, 70, 58, 255], orm: [230, 170, 0, 255], normal: [128, 128, 255, 255] }, bits = []
  for (const k in set) { const from = set[k]; if (!from) continue; const t = out[k] = new THREE.Texture(new ImageData(new Uint8ClampedArray(flat[k]), 1, 1)); t.flipY = false; t.colorSpace = from.colorSpace; t.anisotropy = 4; t.needsUpdate = true; bits.push([t, from, k === 'orm' ? size / 2 : size]) }
  out.ready = (async () => { for (const [t, from, n] of bits) { try { const b = await createImageBitmap(from.image, { resizeWidth: n, resizeHeight: n, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (t.userData.gone) { b.close(); continue } t.dispose(); t.image = b; t.userData.kind = from.colorSpace === THREE.SRGBColorSpace ? 'color' : 'data'; sendPicture(t) } catch (e) { console.warn('[film] a picture could not be made smaller', e) } } })()
  out.dispose = () => { for (const [t] of bits) { t.userData.gone = true; t.dispose(); t.image?.close?.() } }; return out
}
export function release(model) { for (const t of Object.values(model)) if (t?.isTexture) t.dispose() }
