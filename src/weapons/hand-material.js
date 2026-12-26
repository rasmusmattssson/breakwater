import * as THREE from 'three'
import { createRng } from '../core/rng.js'
import { SUN } from './materials.js'
import { PALETTE } from '../soldiers/outfit.js'

// The paint of the player's arms. Blender bakes shape only (hands-mask: shade, stitches, ridges; hands-normal; hands-zone: leather,
// padding, knit); colours, wool, weave, leather grain and fur are made here. The whole arm is one draw call: each point
// knows which surface it belongs to (SURF) and, for fur, how far out on the hair it sits.

export const SURF = { glove: 0, sleeve: 1, strap: 2, brass: 3, fur: 4, cap: 5 }
// The North Pole Guard's own colours, so the player's arms always match the soldiers. Leather, pads and thread are only on the glove.
const C = (h) => new THREE.Color(h), TEAM = PALETTE.blue
const PAINT = {
  uCloth: C(TEAM.glove), uLeather: C('#352d28'), uPad: C('#2a3a45'), uKnit: C(TEAM.knit), uKnit2: C(TEAM.knit2), uThread: C('#d8c7a0'),
  uStrap: C(TEAM.strap), uGold: C(TEAM.gold), uSleeve: C(TEAM.cloth), uBand: C(TEAM.mark), uFur: C(TEAM.fur),
}

let noise = null, plain = null
/** Stands in when the picture of the real materials is missing. */
const plainSurface = () => { if (!plain) { plain = new THREE.DataTexture(new Uint8Array([128, 170, 255, 255]), 1, 1); plain.needsUpdate = true } return plain }
function noiseTexture() {
  if (noise) return noise
  const n = 32, d = new Uint8Array(n * n * n), r = createRng(1224); for (let i = 0; i < d.length; i++) d[i] = r() * 256
  noise = new THREE.Data3DTexture(d, n, n, n); noise.format = THREE.RedFormat; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter
  noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.generateMipmaps = true; noise.needsUpdate = true; return noise
}

const VERT_HEAD = /* glsl */`
attribute vec3 aSurf;
varying vec3 vSurf; varying vec3 vObj; varying vec2 vLay;
#ifdef GUN_VOLUME
uniform mat4 uGunInv; varying vec3 vGunP;
#endif
`
const FRAG_HEAD = /* glsl */`
varying vec3 vSurf; varying vec3 vObj; varying vec2 vLay;
uniform highp sampler3D tNoise; uniform sampler2D tMask, tZone, tSurf; uniform float uSun;
uniform vec3 ${Object.keys(PAINT).join(', ')};
float nz(vec3 p, float f){ return texture(tNoise, p * f * .03125).r; }
#ifdef GUN_VOLUME
uniform highp sampler3D tVol; uniform vec3 uVolMin, uVolSize; uniform float uCell; uniform mat4 uGunInv;
varying vec3 vGunP;
float occ(vec3 p, float lod){ vec3 q = (p - uVolMin) / uVolSize; vec3 e = step(vec3(0.), q) * step(q, vec3(1.)); return textureLod(tVol, q, lod).r * e.x * e.y * e.z; }
vec3 toGun(vec3 v){ return mat3(uGunInv) * (v * mat3(viewMatrix)); }
float gunAO(vec3 p, vec3 n){
  float a = occ(p + n * uCell * 1.9, 0.) * .42;
  a += (1. - a) * occ(p + n * uCell * 3.6, 1.) * .5; a += (1. - a) * occ(p + n * uCell * 7.5, 2.) * .55; a += (1. - a) * occ(p + n * uCell * 14., 3.) * .5;
  return 1. - a;
}
float gunShadow(vec3 l){
  vec3 L = toGun(l), p = vGunP + L * uCell * 1.6; float t = 1., s = uCell * 1.2;
  for (int i = 0; i < 11; i++) { p += L * s; t *= 1. - .62 * occ(p, clamp(float(i) * .22, 0., 2.)); s *= 1.24; }
  return smoothstep(.03, .85, t);
}
#endif
vec3 bumped(vec3 n, float h){
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/** One knitted stitch: x across, y along the hand. Returns height 0..1 and which stitch it is. */
float stitchAt(vec2 q, out vec2 cell){
  float ax = abs(fract(q.x) - .5), y = q.y - ax * 1.15; cell = vec2(floor(q.x), floor(y)); float t = fract(y);
  return (1. - pow(abs(ax - .24) / .27, 2.)) * smoothstep(0., .24, t) * smoothstep(1., .72, t);
}
/** The woven-in picture on the back of the hand: an eight-petalled star in a frame. m = stitches from the middle. */
float star(vec2 m){
  vec2 a = abs(m); float u = max(a.x, a.y), v = min(a.x, a.y), d = u - v;
  float on = step(.5, v) * step(v, 3.5) * step(.5, d) * step(d, 4.5);
  on = max(on, step(abs(a.x - 7.) + abs(a.y - 7.), 1.1));
  on = max(on, step(abs(u - 9.), .5) * step(mod(v, 2.), .5));
  return max(on, step(10.5, a.y) * step(a.y, 11.5) * step(.5, mod(m.x + 100., 2.)));
}
`
const FRAG_BODY = /* glsl */`
  int surf = int(vSurf.x + .5); vec3 flatN = nonPerturbedNormal; vec3 mk = texture2D(tMask, vNormalMapUv).rgb, zn = texture2D(tZone, vNormalMapUv).rgb, sf = texture2D(tSurf, vNormalMapUv).rgb; float lum = sf.r * 2., wear = sf.g, fine = sf.b; // light and dark, roughness and small shade of the real material
  float ao = pow(mk.r, 1.25), tone = min(mk.g, .5) * 2., thread = smoothstep(.62, .85, mk.g), ridge = smoothstep(.35, .75, mk.b), crease = 1. - smoothstep(.2, .5, mk.b);
  vec3 pp = vObj; vec2 q = vNormalMapUv * vSurf.z; float n0 = nz(pp, 42.), n1 = nz(pp + 3.1, 140.), n2 = nz(pp + 7.7, 520.), h = 0., rough = .85, metal = 0.; vec3 col = vec3(.5);
  float ndv = clamp(dot(flatN, normalize(vViewPosition)), 0., 1.), rim = (1. - ndv) * (1. - ndv);
  if (surf == 0) {
    float leather = smoothstep(.35, .65, zn.r), pad = smoothstep(.35, .65, zn.g), knit = smoothstep(.35, .65, zn.b);
    // stretch cloth on the back and between the fingers
    vec2 w = q / .00075; float fw = 1. - smoothstep(.25, .8, max(fwidth(w.x), fwidth(w.y))), weave = (.5 - abs(fract(w.x + .5 * floor(w.y)) - .5)) * fw;
    col = uCloth * (.86 + .28 * n0) * pow(lum, .7) * mix(.78, 1., fine) * (.88 + .24 * weave + .12 * (1. - fw)) * (1. + .5 * rim); h = weave * .00010;
    // leather: grain, paler where it is stretched and rubbed, darker in the creases
    vec3 lea = uLeather * pow(lum, .55) * mix(.76, 1.03, fine) * (.80 + .40 * n0); lea = mix(lea, uLeather * (.9 + .8 * lum) + .012, ridge * smoothstep(.35, .8, n1 * .6 + n0 * .5) * .45); lea *= 1. - .35 * crease;
    col = mix(col, lea, leather); rough = mix(.92, clamp(wear * .92 + .06 * n1 - .12 * ridge + .10 * crease, .3, .9), leather); h = mix(h, n2 * .00003, leather);
    // rubber padding and finger grips
    vec3 rub = mix(uPad, uPad * 2.1 + .01, ridge * smoothstep(.4, .75, n1) * .55) * mix(1., lum, .5) * (.8 + .4 * n0) * (1. - .4 * crease); col = mix(col, rub, pad); rough = mix(rough, mix(.50 + .18 * n1, wear, .4), pad); h = mix(h, n2 * .00004, pad);
    if (knit > .01) {
      vec3 wool; float k, fade; vec2 cell;
      if (pp.z < -.008) {                          // back of the hand
        vec2 g = vec2(pp.x - .0015 - .10 * (pp.z + .0445), pp.z + .0445) / vec2(.00248, .00226) + .5; fade = 1. - smoothstep(.35, 1., max(fwidth(g.x), fwidth(g.y))); k = stitchAt(g, cell); wool = mix(uKnit, uKnit2 * .82, star(cell));
      } else {                                     // ribbed cuff with one light stripe
        vec2 g = vec2(atan(pp.x, pp.y + .002) * .0190 / .00200, pp.z / .00185); fade = 1. - smoothstep(.35, 1., max(fwidth(pp.z / .00185), .0)); k = stitchAt(g, cell); wool = mix(uKnit * .8, uKnit2 * .8, step(9.5, cell.y) * step(cell.y, 11.5));
      }
      float fuzz = nz(pp, 1500.); wool *= mix(.80, .42 + .74 * k, fade) * (.80 + .22 * n0 + .22 * fuzz) * (1. + .7 * rim); col = mix(col, wool, knit); rough = mix(rough, .95, knit); h = mix(h, k * .00042 * fade + fuzz * .00004, knit);
    }
    col *= tone; vec3 th = uThread * (.75 + .25 * n2); col = mix(col, th, thread); rough = mix(rough, .75, thread);
  } else if (surf == 1) {                          // padded jacket: tight weave with a soft sheen, light threads, team band
    vec2 w = q / .0008; float fw = 1. - smoothstep(.25, .8, max(fwidth(w.x), fwidth(w.y))); vec2 f = abs(fract(w) - .5); float weave = (f.x + f.y) * fw, band = smoothstep(.35, .65, zn.r);
    col = mix(uSleeve, uBand * vec3(.72, .80, .82), band) * (.80 + .34 * n0 + .10 * n1) * mix(pow(lum, .55), mix(1., lum, .5), band) * mix(.74, 1.03, fine) * (.95 + .10 * weave); col = mix(col, col * 1.55 + .01, ridge * .30); col *= (1. - .30 * crease) * (1. + .9 * rim) * tone;
    rough = mix(mix(.70 + .16 * n1, wear, .5), .52, band); h = weave * .00004 + n2 * .00004; col = mix(col, mix(uSleeve, uKnit2, .30), thread); ao *= mix(.8, 1., ao);
  } else if (surf == 2) {                          // webbing
    float a = atan(pp.x, pp.y + .002) * .0225; vec2 w = vec2(a / .0011, pp.z / .0016); float fw = 1. - smoothstep(.3, .9, max(min(fwidth(w.x), 1.), fwidth(w.y))), k = abs(fract(w.x + .5 * floor(w.y)) - .5) * abs(fract(w.y) - .5) * 4.;
    col = uStrap * mix(1., lum, .6) * (.75 + .3 * n0) * (.75 + .5 * k * fw + .2 * (1. - fw)) * (1. + .5 * rim); h = k * .00016 * fw; rough = .8; col = mix(col, uThread * .9, thread);
  } else if (surf == 3) {                          // brass, brighter where the sleeve rubs it, brown in the corners
    metal = 1.; col = uGold * (.80 + .22 * n0) * mix(1., lum, .25); rough = .20 + .12 * n1 + .22 * (lum - .8) * wear; float dirt = smoothstep(.85, .45, mk.r + .25 * n1); col = mix(col, uGold * vec3(.30, .22, .16), dirt * .8); rough += dirt * .3; col = mix(col, uGold * 1.12, ridge * .6); h = n2 * .000008;
  } else if (surf == 4) {                          // fur: every shell is a slice through the hairs
    float t = vSurf.y; vec2 tuft = vec2(0.), at = vLay / .0062; float near = 9., tr = 0.;   // hairs lean together into tufts, more towards the tips
    for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 c = floor(at) + vec2(float(i), float(j)); c += .5 + .8 * (vec2(hash(c + 3.7), hash(c + 19.1)) - .5); float e = distance(c, at); if (e < near) { near = e; tuft = c; tr = hash(c + 5.3); } }
    tuft *= .0062; vec2 g = tuft + (vLay - tuft) / (1. - .50 * t * t) + (vec2(nz(vec3(vLay * .7, .1), 130.), nz(vec3(vLay * .7, .4), 130.)) - .5) * .0085 * t; g /= .00066; vec2 id = floor(g), f = fract(g) - .5; float r1 = hash(id), r2 = hash(id + 71.3);
    float len = .55 + .45 * r1, clump = nz(vec3(vLay, .2), 95.); len *= (.66 + .34 * clump) * (.80 + .34 * tr) * (1.06 - .30 * near); float d = length(f + (vec2(r2, r1) - .5) * .45), wide = .66 * (1. - .72 * t / len), w = max(fwidth(d), .02);
    float a = t < .01 ? 1. : (1. - smoothstep(wide - w, wide + w, d)) * step(t, len); a = mix(a, t < .01 ? 1. : clamp((len + .12 - t) * 1.3, 0., 1.) * .62, smoothstep(.5, 1.5, max(fwidth(g.x), fwidth(g.y)))); if (a < .12) discard; diffuseColor.a = a;
    col = uFur * mix(.58, 1.04, smoothstep(0., .7, t)) * (.84 + .22 * r2) * (.86 + .20 * tr) * (1.04 - .22 * near * (1. - .5 * t)) * mix(vec3(.93, .95, 1.), vec3(1., .985, .955), t); ao = mix(.46, 1., smoothstep(0., .75, t)); rough = 1.; normal = normalize(flatN + .35 * (hash(id + 9.1) - .5));
  } else { col = uSleeve * .55; ao = .5; }
  if (surf >= 4) { if (surf == 5) normal = flatN; } else normal = bumped(normal, h);
  #ifdef GUN_VOLUME
    float ga = gunAO(vGunP, normalize(toGun(flatN))); ao *= ga; col *= mix(.72, 1., ga);
  #endif
  diffuseColor.rgb = col; roughnessFactor = clamp(rough, .12, 1.); metalnessFactor = metal;
`
const FRAG_AO = /* glsl */`
  float so = clamp(pow(clamp(dot(flatN, normalize(vViewPosition)), 0., 1.) + ao, exp2(-16. * roughnessFactor - 1.)) - 1. + ao, 0., 1.);
  reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(so, ao, .5); reflectedLight.directDiffuse *= mix(1., ao, .45); reflectedLight.directSpecular *= ao;
`
const SHADE = `directLight.color *= uSun;
		#ifdef GUN_VOLUME
		directLight.color *= dot(geometryNormal, directLight.direction) > 0. ? gunShadow(directLight.direction) : 0.;
		#endif`
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); ${SHADE}`)
  .replace('getSunLightInfo( sunLight, directLight );', `getSunLightInfo( sunLight, directLight ); ${SHADE}`)

/** One material per gun: volume is the gun's own shadow grid from buildVolume, or null. maps: { mask, normal, zone }. */
export function armMaterial({ volume = null, maps }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, normalMap: maps.normal, alphaToCoverage: true }); m.name = 'arm'
  if (volume) m.defines = { ...(m.defines || {}), GUN_VOLUME: 1 }
  m.userData.volume = volume
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tNoise: { value: noiseTexture() }, tMask: { value: maps.mask }, tZone: { value: maps.zone }, tSurf: { value: maps.surface || plainSurface() }, uSun: volume ? SUN : { value: 1 } }, volume || {})
    for (const k in PAINT) sh.uniforms[k] = { value: PAINT[k] }
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', `vSurf = aSurf; vObj = position; vLay = uv;
      #ifdef GUN_VOLUME
        vGunP = (uGunInv * (modelMatrix * vec4(transformed, 1.))).xyz;
      #endif
      #include <project_vertex>`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + FRAG_HEAD)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_BODY)
      .replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + FRAG_AO)
  }
  m.customProgramCacheKey = () => `arm${volume ? 'V' : ''}`
  return m
}
