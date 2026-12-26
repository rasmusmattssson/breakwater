import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MODELS } from '../shared/models.js'
import { B } from './rig.js'

// Heads made in Blender (/blender/head.py): skin, wet eyes that look around, lids that blink, a brow that frowns, and hair,
// beards, brows and lashes made of small strips with drawn strands. All faces share the same pictures and one shader. What a face does is four numbers per soldier (class Face).
const KIND = { skin: 0, eye: 1, lash: 2, hair: 3, bun: 4 } // bun: solid, not cut out
const EYE_Y = 1.640, EYE_Z = -0.0688 // centre of the eyeballs, blender/head_shape.py
/** Who they are, in the order of blender/head_people.py. iris: colour of the eyes. */
export const PEOPLE = [{ name: 'Nils', iris: '#5f87a0' }, { name: 'Amina', iris: '#5a3823' }, { name: 'Gunnar', iris: '#6d8ea1' }, { name: 'Freja', iris: '#6c8757' }, { name: 'Kenji', iris: '#4a3020' }, { name: 'Malik', iris: '#452b18' }]

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** { heads, lite: [geometry per person], color, normal } or null when the model is not there. */
export function blenderHeads({ bare = false } = {}) {
  const src = MODELS.head; if (!src?.full || !src.lite || !src.color || !src.normal || !src.hair) return null
  const flat = (a, k) => { const f = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) f[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(f, k) } // the file stores them packed
  const make = (pieces) => {
    const g = mergeGeometries(pieces.map(({ geometry, surface }) => {
      const a = geometry.attributes, n = a.position.count, out = new THREE.BufferGeometry(), E = new Float32Array(n * 4), F = new Float32Array(n * 4), idx = new Uint8Array(n * 4), w = new Float32Array(n * 4), k = KIND[surface] ?? 0
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < 4; j++) F[i * 4 + j] = a._face ? a._face.getComponent(i, j) : 0
        E.set([a._eye ? a._eye.getX(i) : 0, a._eye ? a._eye.getY(i) : 0, a._eye ? a._eye.getZ(i) : 0, k], i * 4)
        const y = a.position.getY(i), z = a.position.getZ(i), chin = k >= 3 ? +(z < -0.03 || k === 4) : ss(-0.03, -0.055, z) * ss(1.515, 1.535, y), h = Math.max(ss(1.49, 1.565, y), chin), c = 1 - ss(1.44, 1.49, y)
        idx.set([B.head, B.neck, B.chest, 0], i * 4); w.set([h, (1 - h) * (1 - c), (1 - h) * c, 0], i * 4)
      }
      for (const [name, k] of [['position', 3], ['normal', 3], ['tangent', 4], ['uv', 2]]) out.setAttribute(name, flat(a[name], k))
      out.setAttribute('aE', new THREE.BufferAttribute(E, 4)); out.setAttribute('aF', new THREE.BufferAttribute(F, 4)); out.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); out.setIndex(geometry.index.clone()); return out
    }))
    if (!bare) { const ix = g.index.array, p = g.attributes.position, E = g.attributes.aE, keep = []; for (let i = 0; i < ix.length; i += 3) { const y = [ix[i], ix[i + 1], ix[i + 2]].map((v) => p.getY(v)); if (E.getW(ix[i]) === 3 ? Math.max(...y) < 1.692 : Math.min(...y) < 1.722) keep.push(ix[i], ix[i + 1], ix[i + 2]) } g.setIndex(keep) } // the top of the head is under the hat
    const all = g.index.array, W = g.attributes.aE, skin = [], rest = []; for (let i = 0; i < all.length; i += 3) (W.getW(all[i]) < 0.5 ? skin : rest).push(all[i], all[i + 1], all[i + 2])
    g.setIndex(skin.concat(rest)); g.userData.skin = skin.length // skin first: only that casts a shadow from close by
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3); return g
  }
  const heads = [], lite = []; for (let i = 0; src.full['f' + i]; i++) { heads.push(make(src.full['f' + i])); lite.push(make(src.lite['f' + i])) }
  return heads.length ? { heads, lite, color: src.color, normal: src.normal, hair: src.hair } : null
}

// The film adds to this shader (src/intro/winter.js): tell it before renaming vE, vH, uFace or dropping <alphamap_fragment> or <lights_fragment_begin>.
export function createHeadMaterial({ color, normal, hair }, shared) {
  // alphaToCoverage: hair covers a part of each dot, without sorting and in the same draw as the skin
  const m = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughness: 1, metalness: 0, side: THREE.DoubleSide, alphaToCoverage: true })
  const u = { uFade: shared.uFade, uRim: shared.uRim, tHair: { value: hair }, uFace: { value: new THREE.Vector4() }, uGaze: { value: new THREE.Vector2() }, uIris: { value: new THREE.Color('#6b8a9c') }, uHat: { value: new URLSearchParams(location.search).has('bare') ? 9 : 1.690 } }
  m.userData.u = u; m.customProgramCacheKey = () => 'soldierHead2'
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aE, aF; varying vec4 vE; varying vec3 vP, vH; uniform vec4 uFace; uniform vec2 uGaze;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      // lids slide over the eyeball: a turn about the line through both eyes
      bool ball = aE.w > .5 && aE.w < 1.5; vec4 face = ball ? vec4(0.) : aE.w > 2.5 ? vec4(0., 0., aF.zw) : aF; // hair keeps its place along the strip (0 root .. 1 tip) in aF.x
      float lid = face.x * clamp(uFace.x - uGaze.y * .55, -.25, 1.) - face.y * max(uFace.x, uFace.y), lc = cos(lid), ls = sin(lid);
      if (lid != 0.) objectNormal.yz = vec2(objectNormal.y * lc + objectNormal.z * ls, objectNormal.z * lc - objectNormal.y * ls);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (aE.w > .5 && aE.w < 1.5) { vec4 back = projectionMatrix * (mvPosition - vec4(0., 0., .0013, 0.)); gl_Position.z = back.z / back.w * gl_Position.w; } // a lid of few triangles must not let the eyeball through`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      if (lid != 0.) { vec2 q = transformed.yz - vec2(${EYE_Y}, ${EYE_Z.toFixed(4)}); transformed.yz = vec2(${EYE_Y}, ${EYE_Z.toFixed(4)}) + vec2(q.x * lc + q.y * ls, q.y * lc - q.x * ls); }
      float side = sign(position.x); transformed += face.z * uFace.z * vec3(-side * .0020, -.0034, -.0008); transformed.x += side * face.w * uFace.w * .0020;
      vE = aE; vP = ball ? vec3(aF.xy, side) : position; vH = vec3(uv, aE.w > 2.5 && aE.w < 3.5 ? aF.x : 1.);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vE; varying vec3 vP, vH; uniform sampler2D tHair; uniform float uFade, uHat; uniform vec3 uRim, uIris; uniform vec4 uFace; uniform vec2 uGaze; float gSkin, gCatch, gThin, gHair, gShift; vec3 gStrand;
      float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
      float n1(float x){ float i = floor(x), f = fract(x); return mix(h11(i), h11(i + 1.), f * f * (3. - 2. * f)); }
      // edges of the upper and lower lid at side angle a, as margins() in blender/head_shape.py, then moved by the person's own lids, blinking and looking
      vec2 lidEdges(float a){
        float t = (a + 1.0821) / 2.2515 * 2. - 1., k = 1. - t * t, mid = .0873 * clamp(t, -1.3, 1.2) - .0209, tu = clamp(t + .16 * k, -1., 1.), tl = clamp(t - .22 * k, -1., 1.);
        float up = mid + .3054 * (1. - pow(abs(tu), 2.1)), lo = mid - .3752 * (1. - pow(abs(tl), 2.5)), gap = up - lo, g = clamp(gap / .698, 0., 1.);
        return vec2(up + vP.x * g - gap * .84 * clamp(uFace.x - uGaze.y * .55, -.25, 1.), lo + vP.y * g + gap * .16 * max(uFace.x, uFace.y));
      }`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment
        .replace('vec3 irradiance = dotNL * directLight.color;', `
          if (gHair > 0.) { // light runs along a hair: one clear shine and a wider one in the hair's own colour, broken up strand by strand
            float th = dot(gStrand, normalize(directLight.direction + geometryViewDir)), a = th + .07 + gShift, b = th - .11 + gShift * 1.5, s1 = pow(max(1e-4, 1. - a * a), 85.), s2 = pow(max(1e-4, 1. - b * b), 16.), w = saturate(dot(geometryNormal, directLight.direction) * .62 + .38);
            reflectedLight.directDiffuse += directLight.color * w * w * BRDF_Lambert(material.diffuseColor); reflectedLight.directSpecular += directLight.color * w * w * gHair * (s1 * .040 + material.diffuseColor * s2 * .42);
            reflectedLight.directDiffuse += directLight.color * material.diffuseColor * .16 * pow(saturate(dot(geometryViewDir, -directLight.direction)), 4.); return;
          }
          vec3 irradiance = dotNL * directLight.color; float ndl = dot(geometryNormal, directLight.direction);
          // light goes a little way into skin: the edge of the shadow turns soft and red. Ears and nose let some through
          vec3 wrapW = vec3(.30, .15, .10) * gSkin, soft = max((vec3(ndl) + wrapW) / (1. + wrapW), 0.) * directLight.color;
          soft += gThin * min(directLight.color, vec3(4.)) * vec3(.62, .15, .07) * (saturate(-ndl) * .55 + .9 * pow(saturate(dot(geometryViewDir, -normalize(directLight.direction + geometryNormal * .3))), 3.));`)
        .replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF', 'reflectedLight.directDiffuse += soft * diffuseBRDF'))
      .replace('#include <map_fragment>', `
        float dots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (uFade > 0.) { if (dots < uFade) discard; } else if (uFade < 0. && dots >= 1. + uFade) discard;
        bool isEye = vE.w > .5 && vE.w < 1.5, isLash = vE.w > 1.5 && vE.w < 2.5, isHair = vE.w > 1.5; gSkin = isEye || isHair ? 0. : 1.; gThin = gSkin * vE.x; gHair = 0.; gShift = 0.; gCatch = 0.;
        vec3 nt = texture2D(normalMap, vNormalMapUv).xyz, dir = vec3(0.); float shadeE = 1., wet = 0.; diffuseColor.a = 1.;
        if (isEye) {
          dir = normalize(vE.xyz); float cy = cos(uGaze.x), sy = sin(uGaze.x), cx = cos(uGaze.y), sx = sin(uGaze.y);
          vec3 e = vec3(dir.x * cy - dir.z * sy, dir.y, dir.z * cy + dir.x * sy); e = vec3(e.x, e.y * cx + e.z * sx, e.z * cx - e.y * sx); // seen from the pupil
          float r = acos(clamp(-e.z, -1., 1.)) / .452, a = atan(e.y, e.x), fw = fwidth(r) + .02, sideA = atan(dir.x * vP.z, -dir.z), high = asin(clamp(dir.y, -1., 1.)); vec2 lids = lidEdges(sideA);
          float corner = smoothstep(.45, 1.0, abs(sideA + .03)), red = smoothstep(.70, 1.12, -sideA); vec3 white = mix(vec3(.50, .455, .415), vec3(.40, .285, .245), corner * .75); white = mix(white, vec3(.36, .12, .10), red * .8);
          float vein = smoothstep(.055, .0, abs(n1(high * 26. + n1(sideA * 14. + 3.) * 2.6 + vP.z * 7.) - .5)) * smoothstep(.45, .9, abs(sideA)); white *= 1. - vec3(.05, .30, .28) * vein;
          float fib = n1(a * 13. + 40.) * .5 + n1(a * 31. + 9.) * .3 + n1(a * 67.) * .2, ring = smoothstep(.36, .56, r); vec3 iris = mix(uIris, vec3(dot(uIris, vec3(.333))), .30) * (.30 + .95 * fib) * mix(1.25, .85, ring) * (1. - .80 * smoothstep(.70, 1.02, r)); iris = mix(iris, iris * vec3(1.35, 1.02, .62), (1. - ring) * .7);
          vec3 c = mix(iris * .75, vec3(.004), smoothstep(.37 + fw, .37 - fw, r)); c = mix(c, white, smoothstep(1. - fw - .07, 1. + fw + .07, r)); diffuseColor.rgb = c;
          // the lids throw their shade on the ball; a line of tears lies along the lower one
          float under = lids.x - high, over = high - lids.y; shadeE = mix(.13, 1., smoothstep(-.03, .33, under)) * mix(.55, 1., smoothstep(-.01, .13, over)) * mix(1., .58, corner); wet = exp(-pow((over - .030) / .026, 2.)); diffuseColor.rgb *= shadeE;
          gCatch = (1. - smoothstep(.95, 1.25, r)) * smoothstep(.02, .10, under);
        } else if (isHair) {
          vec3 h = texture2D(tHair, vH.xy).rgb; vec2 q = vH.xy * vec2(textureSize(tHair, 0)); float lod = .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))) + 1e-8);
          if (vE.w < 3.5) { // near: sharp hairs. Far: each dot holds many hairs, so their share of it
            float a = mix(clamp((h.r - .45) / max(fwidth(h.r), .06) + .5, 0., 1.), clamp(h.r * (1.12 + .12 * max(lod, 0.)), 0., 1.), smoothstep(-.4, 1.2, lod)); a *= smoothstep(-.02, .22, vH.z + (h.b - .5) * .22); a = clamp(a + (fract(dots + vE.x * 91.7 + vH.x * 8.) - .5) * .24 * step(.02, a) * step(a, .98), 0., 1.); if (a < .11) discard; diffuseColor.a = a;
          }
          diffuseColor.rgb = isLash ? vec3(.014, .010, .008) : vE.rgb * (.26 + 1.28 * h.g); gHair = isLash ? .01 : .55 + h.g; gShift = (h.b - .5) * .30;
        } else diffuseColor.rgb = texture2D(map, vMapUv).rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = isEye ? .06 : isHair ? .58 : nt.b;')
      .replace('#include <normal_fragment_maps>', `
        if (isHair) { normal = normalize(vNormal); gStrand = normalize(vBitangent); }
        else if (isEye) normal = normalize(normal + wet * .55 * normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz));
        else { vec2 q = nt.xy * 2. - 1.; normal = normalize(tbn * vec3(q, sqrt(max(.05, 1. - dot(q, q))))); }`)
      .replace('#include <aomap_fragment>', `
        float aside = smoothstep(-.095, -.030, vP.z), hem = uHat - .030 * aside, under = isEye ? 1. : mix(1., .26, smoothstep(hem - mix(.030, .015, aside), hem + mix(.004, -.003, aside), vP.y)); // the hat's own shade: the brim hangs lower at the sides, and its shadow only starts a little below it
        reflectedLight.indirectDiffuse *= under; reflectedLight.directDiffuse *= mix(mix(1., under, .6), (under - .22) / .78, aside); reflectedLight.indirectSpecular *= isEye ? mix(.12, 1., shadeE) : under * (isHair ? .45 : .75);
        if (isEye) { reflectedLight.directSpecular = min(reflectedLight.directSpecular * .4, vec3(.9)); // the sun's dot, never so bright that its glow clouds the eye. And
          // a small window of light, so the eyes are alive when there is nothing bright to mirror
          vec3 rv = reflect(-normalize(vViewPosition), normal); float k = smoothstep(.9885, .9945, dot(rv, normalize(vec3(-.36, .60, .71)))) * gCatch;
          totalEmissiveRadiance += k * min(.42, .05 + .5 * dot(reflectedLight.indirectDiffuse + reflectedLight.directDiffuse * .3, vec3(.333)) / max(.05, dot(diffuseColor.rgb, vec3(.333))) * .5);
        } else {
          float rimF = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); totalEmissiveRadiance += uRim * rimF * (.012 + .10 * dot(reflectedLight.indirectDiffuse, vec3(.333))) * (isLash ? 0. : isHair ? .5 : 1.); if (isLash) reflectedLight.indirectSpecular *= .1;
        }`)
  }
  return m
}

/** What a face does by itself: blinks, small jumps of the eyes, narrowed eyes and a hard brow while shooting, closed eyes when dead. */
export class Face {
  constructor(material, seed = 0) { this.u = material.userData.u; this.next = 1 + (seed * 1.7) % 3; this.t = 0; this.blink = 0; this.tense = 0; this.squint = 0; this.gx = this.gy = this.tx = this.ty = 0; this.hold = 0; this.dead = 0 }
  /** aim 0..1, tense 0..1 (shooting), alive. look: optional [yaw, pitch] in radians relative to the head, + = to his left, + = up. */
  update(dt, { aim = 0, tense = 0, alive = true, look = null } = {}) {
    const k = (r) => 1 - Math.exp(-r * dt); this.t += dt
    this.dead += ((alive ? 0 : 1) - this.dead) * k(5)
    if (this.t > this.next) { this.t = 0; this.next = aim > 0.6 ? 2.5 + Math.random() * 4 : 1.4 + Math.random() * 3.6; if (Math.random() < 0.15) this.next = 0.32 }
    const q = this.t < 0.075 ? this.t / 0.075 : Math.max(0, 1 - (this.t - 0.095) / 0.13); this.blink = Math.min(1, q)
    this.hold -= dt; if (this.hold <= 0) { this.hold = 0.35 + Math.random() * (aim > 0.5 ? 2.2 : 1.6); const w = aim > 0.5 ? 0.04 : 0.24; this.tx = (Math.random() - 0.5) * 2 * w; this.ty = (Math.random() - 0.6) * w * 0.7 }
    this.gx += ((look ? look[0] : this.tx) - this.gx) * k(38); this.gy += ((look ? look[1] : this.ty) - this.gy) * k(38)
    this.tense += (Math.max(tense, aim * 0.55) - this.tense) * k(9); this.squint += (Math.max(tense * 0.9, aim * 0.6) - this.squint) * k(9)
    this.u.uFace.value.set(Math.max(this.blink, this.dead * 0.86, this.tense * 0.16), this.squint * (1 - this.dead), this.tense * (1 - this.dead), Math.max(tense, this.tense * 0.6) * (1 - this.dead)); this.u.uGaze.value.set(this.gx * (1 - this.dead), this.gy * (1 - this.dead))
  }
}
