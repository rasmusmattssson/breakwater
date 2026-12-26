import * as THREE from 'three'

// What a winter night does to the people of the film, laid over the soldiers' own materials (soldiers/worn.js, soldiers/head.js), which stay as they are:
//   clothes  snow caked where he has leaned on the ground, damp and darker cloth around it, wet boots, loose fibres standing off the wool
//   faces    nose, cheeks and ears red from the cold, wet patches, pores close by, frost in brows, lashes and beard
//   key      a light that touches people only, as a gaffer would hang it just outside the picture. The snow around them stays as dark as the night makes it
// Everything is measured on the soldier standing at rest (metres, facing -z), so it follows the body whatever it does.
const NOISE = /* glsl */`
  float wh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float wn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(wh(i), wh(i + vec3(1,0,0)), f.x), mix(wh(i + vec3(0,1,0)), wh(i + vec3(1,1,0)), f.x), f.y), mix(mix(wh(i + vec3(0,0,1)), wh(i + vec3(1,0,1)), f.x), mix(wh(i + vec3(0,1,1)), wh(i + 1.), f.x), f.y), f.z); }`
const BUMP = /* glsl */`
  vec3 raised(vec3 N, float h){ vec3 a = dFdx(vViewPosition), b = dFdy(vViewPosition), r1 = cross(b, N), r2 = cross(N, a); float det = dot(a, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N + g); }`
const KEY = (k = 1) => /* glsl */`#include <lights_fragment_begin>
  for (int i = 0; i < 2; i++) if (uKeyC[i].r + uKeyC[i].b > 0.) { IncidentLight k; k.color = uKeyC[i] * ${k.toFixed(2)}; k.direction = normalize((viewMatrix * vec4(uKeyD[i], 0.)).xyz); k.visible = true; RE_Direct(k, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }`

/** Lamps that light people only. set(0 | 1, direction towards the lamp, colour, strength). */
export function createKey() {
  const u = { uKeyD: { value: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)] }, uKeyC: { value: [new THREE.Color(0), new THREE.Color(0)] } }
  return { u, set(i, x, y, z, color = 0xffffff, power = 0) { u.uKeyD.value[i].set(x, y, z).normalize(); u.uKeyC.value[i].set(color).multiplyScalar(power) }, off() { for (const c of u.uKeyC.value) c.setRGB(0, 0, 0) } }
}
const over = (m, name, u, patch) => { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, u); patch(s) }; m.customProgramCacheKey = () => key + name; m.needsUpdate = true; return m }
/** Any other lit material that should feel the key. */
export const keyed = (m, key) => over(m, '+key', key.u, (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uKeyD[2], uKeyC[2];').replace('#include <lights_fragment_begin>', KEY()) })
/** Santa. kind: 'suit' (matted felt), 'face' (old skin in the cold), 'wool' (fur, beard and hair). */
export function elder(m, kind, key) {
  return over(m, '+' + kind, key.u, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP, vFN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = position; vFN = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFP, vFN; uniform vec3 uKeyD[2], uKeyC[2]; float gUp = 0.; ${NOISE} ${BUMP}`).replace('#include <lights_fragment_begin>', KEY(kind === 'face' ? 1 : kind === 'suit' ? 0.9 : 0.35))
    if (kind === 'suit') s.fragmentShader = s.fragmentShader
      // felt: short hairs pressed together in every direction, worn thin on the folds, with pills and lint. A little frost where it faces the sky
      .replace('#include <alphamap_fragment>', /* glsl */`
        { vec3 p = vFP, q = p * 360. + (vec3(wn(p * 120.), wn(p * 120. + 5.), wn(p * 120. + 9.)) - .5) * 14.; float hair = abs(wn(q) - .5) * 2., mat = wn(p * 48.), pill = smoothstep(.80, .90, wn(p * 230.)); gUp = (1. - hair) * .0009 + mat * .0016 + pill * .0008;
          diffuseColor.rgb *= .74 + .34 * (1. - hair) + .22 * (mat - .5); float grey = dot(diffuseColor.rgb, vec3(.4, .4, .2)), red = smoothstep(1.8, 3., diffuseColor.r / max(diffuseColor.g, .002)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey) * vec3(1.5, 1.1, 1.05), .10 + .16 * pill); gUp *= red;
          float up = normalize(vFN).y, rime = smoothstep(.68, .84, wn(p * 95.) * .40 + wn(p * 330.) * .60 + (up - .6) * .22) * smoothstep(.25, .85, up) * red; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .74, .82), rime * .62); }
        #include <alphamap_fragment>`)
      .replace('#include <emissivemap_fragment>', 'normal = raised(normal, gUp);\n#include <emissivemap_fragment>')
    if (kind === 'face') s.fragmentShader = s.fragmentShader
      .replace('#include <alphamap_fragment>', /* glsl */`
        { vec3 p = vFP; float ax = abs(p.x); vec3 q = (p - vec3(0., .688, -.128)) / vec3(.022, .020, .026); float nose = exp(-dot(q, q)), cheek = exp(-pow((ax - .046) / .026, 2.) - pow((p.y - .690) / .022, 2.)); float red = clamp((nose * .85 + cheek * .60) * (.6 + .6 * wn(p * 95.) + .25 * wn(p * 300.)), 0., 1.);
          diffuseColor.rgb *= mix(vec3(1.), vec3(1.10, .64, .60), red); float vein = smoothstep(.05, .0, abs(wn(p * 170.) - .5)) * red; diffuseColor.rgb *= 1. - vein * vec3(.05, .22, .20); diffuseColor.rgb *= 1. + (wn(p * 160.) - .5) * .12;
          float spot = smoothstep(.78, .86, wn(p * 120. + 31.)); diffuseColor.rgb *= 1. - spot * vec3(.10, .18, .22);
          float crease = pow(1. - abs(wn(vec3(p.x * 40., p.y * 300. + ax * 900., p.z * 40.)) - .5) * 2., 4.) * smoothstep(.035, .060, ax); gUp = -crease * .0005 + wn(p * 1000.) * .00012; diffuseColor.rgb *= 1. - crease * .14; }
        #include <alphamap_fragment>`)
      .replace('#include <emissivemap_fragment>', 'normal = raised(normal, gUp);\n#include <emissivemap_fragment>')
  })
}

const CAKE = /* glsl */`
  // where the ground has touched him: front of the body, forearms, knees, boots; a dusting on back and hat. p, n: standing at rest
  float touched(vec3 p, vec3 n){
    float ax = abs(p.x), arm = smoothstep(.165, .20, ax) * smoothstep(1.24, 1.12, p.y), leg = 1. - smoothstep(.86, .95, p.y), front = smoothstep(.15, -.45, n.z), body = (1. - arm) * smoothstep(.86, .95, p.y) * smoothstep(1.47, 1.38, p.y);
    float knee = exp(-pow((p.y - .49) / .085, 2.)), under = smoothstep(-.35, .45, n.z + .7 * sign(p.x) * n.x);
    float k = body * front * .74 + arm * step(.5, p.y) * mix(.16, .74, under) * mix(.72, 1., smoothstep(1.02, 1.12, p.y)); k = max(k, leg * (1. - arm) * mix(.12, .62, front)); k = max(k, leg * (1. - arm) * knee * mix(.3, .92, front)); k = max(k, (1. - smoothstep(.10, .34, p.y)) * .58);
    return max(k, smoothstep(.2, .8, n.z) * .26 + smoothstep(1.68, 1.80, p.y) * .22);
  }`
function dress(m, u) {
  return over(m, '+winter', u, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vFP, vFN; uniform float uSnow; ${NOISE} ${CAKE}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = position; vFN = normal; if (uSnow > 0.) transformed += normal * uSnow * .011 * smoothstep(.45, .95, touched(position, normal) + (wn(position * 34.) - .5) * .9);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFP, vFN; uniform float uSnow, uDamp; uniform vec3 uKeyD[2], uKeyC[2]; float gCake = 0., gWet = 0., gRise = 0.; ${NOISE} ${CAKE} ${BUMP}`)
      .replace('#include <alphamap_fragment>', /* glsl */`
        { float w = touched(vFP, normalize(vFN)), a = wn(vFP * 23.), b = wn(vFP * 62. + 7.), c = wn(vFP * 170. + 3.), e = wn(vFP * 420.), clump = a * .42 + b * .33 + c * .17 + e * .08;
          float at = w * uSnow + (clump - .5) * 1.9; gCake = smoothstep(.56, .66, at) * step(.001, uSnow); float crumbs = smoothstep(.60, .70, c * .55 + e * .45 + (w * uSnow - .55) * .22) * smoothstep(.12, .5, w * uSnow); gCake = max(gCake, crumbs * .9);
          gWet = clamp(smoothstep(.16, .52, w + (a - .5) * .55) * uDamp, 0., 1.) * (1. - gCake); gRise = gCake * (.0030 + .0045 * smoothstep(.55, 1., at)) + gCake * (c * .0016 + e * .0009);
          float grey = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(grey), diffuseColor.rgb, 1.18) * .46, gWet); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .86, .94) * (.72 + .22 * b + .18 * c), gCake); }
        #include <alphamap_fragment>`)
      .replace('#include <normal_fragment_begin>', 'metalnessFactor *= 1. - gCake; roughnessFactor = mix(mix(roughnessFactor, roughnessFactor * (vFP.y < .30 ? .34 : .62), gWet), .93, gCake);\n#include <normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', `if (gCake > 0.) normal = raised(normalize(mix(normal, normalize(vNormal), gCake * .8)), gRise);\n#include <emissivemap_fragment>`)
      .replace('#include <lights_fragment_begin>', KEY(0.5))
  })
}
function face(m, u) {
  return over(m, '+winter', u, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFP = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFP; uniform float uCold, uFrost; uniform vec3 uKeyD[2], uKeyC[2]; float gRed = 0., gDew = 0.; ${NOISE} ${BUMP}`)
      .replace('#include <alphamap_fragment>', /* glsl */`
        { vec3 p = vFP; float ax = abs(p.x);
          if (vE.w < .5) {
            vec3 q = (p - vec3(0., 1.604, -.112)) / vec3(.017, .017, .024); float nose = exp(-dot(q, q)), cheek = exp(-pow((ax - .048) / .029, 2.) - pow((p.y - 1.604 - (ax - .048) * .35) / .024, 2.)) * smoothstep(-.04, -.07, p.z), ear = smoothstep(.072, .080, ax) * smoothstep(1.585, 1.61, p.y), chin = exp(-pow((p.y - 1.543) / .014, 2.) - pow(p.x / .022, 2.)) * smoothstep(-.04, -.07, p.z), lip = exp(-pow((p.y - 1.588) / .006, 2.) - pow(p.x / .012, 2.));
            float blot = .55 + .55 * wn(p * 95.) + .30 * wn(p * 260.); gRed = clamp((nose * .42 + cheek * .10 + ear * .22 + chin * .10) * blot, 0., 1.) * uCold; float pale = uCold * .30 * (1. - gRed);
            float l = dot(diffuseColor.rgb, vec3(.35, .5, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.02, .99, .98), pale * .6); diffuseColor.rgb *= mix(vec3(1.), vec3(1.12, .66, .62), gRed); diffuseColor.rgb *= 1. + (wn(p * 140.) - .5) * .10;
            gDew = clamp((nose * .8 + lip * .9 + cheek * .5 * wn(p * 60.)) * uCold, 0., 1.); // the nose runs, snow melts on the cheeks
            float grit = wn(p * 900.), jaw = smoothstep(1.60, 1.575, p.y) * smoothstep(1.50, 1.53, p.y) * smoothstep(-.02, -.05, p.z); // rime on the stubble, single grains of snow on the skin
            float mouth = exp(-pow((p.y - 1.583) / .010, 4.) - pow(p.x / .031, 4.)); float rime = smoothstep(.70, .86, grit + (wn(p * 75.) - .5) * .5) * (1. - mouth) * (jaw * .42 + .20 * smoothstep(1.655, 1.665, p.y)) * uFrost; vec3 cell = floor(p * 260.); rime = max(rime, step(.988, wh(cell)) * smoothstep(.55, .25, length(fract(p * 260.) - .5)) * uFrost * .9); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .80, .88), rime); gDew *= 1. - rime;
          } else if (vE.w > 1.5) { // hair and lashes: rime sits on the outer half of the strands, in lumps
            float front = smoothstep(-.02, -.05, p.z), tip = vE.w < 2.5 ? .45 : clamp(vH.z, 0., 1.), f = smoothstep(.42, .68, wn(p * 170.) * .7 + wn(p * 60.) * .35 + tip * .28 - .14) * front * uFrost; bool brow = p.y > 1.635; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .84, .92) * (.65 + .5 * wn(p * 700.)), f * (vE.w < 2.5 ? .06 : brow ? .50 : .85));
          } }
        #include <alphamap_fragment>`)
      .replace('#include <normal_fragment_begin>', 'roughnessFactor = mix(roughnessFactor, .24, gDew);\n#include <normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', /* glsl */`if (vE.w < .5) { float close = 1. - smoothstep(.25, .8, length(fwidth(vFP * 1100.))); if (close > 0.) normal = raised(normal, (wn(vFP * 1100.) * .00009 + wn(vFP * vec3(500., 1500., 500.)) * .00007) * close); }\n#include <emissivemap_fragment>`)
      .replace('#include <lights_fragment_begin>', KEY())
  })
}
/** Loose fibres: the wool once more, a little larger and full of holes, in `n` thin layers. Only where knitting and wool are. */
function fuzz(fig, u, n = 3) {
  const src = fig.mesh.material, out = []
  for (let i = 1; i <= n; i++) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, normalMap: src.normalMap, alphaToCoverage: true }), lay = { value: i / n }; m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; m.userData.u = src.userData.u
    over(m, '+fuzz', { uLay: lay }, (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLay;').replace('vFP = position;', 'vFP = position; bool wool = aB.x < .5 || (aB.x > 1.5 && aB.x < 2.5); transformed += normal * uLay * .0048;').replace('#include <project_vertex>', '#include <project_vertex>\nif (!wool) gl_Position = vec4(0., 0., 2., 1.);')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLay;').replace('gCake = max(gCake, crumbs * .9);', 'gCake = max(gCake, crumbs * .9); if (gCake > .4) discard; { vec3 q = vFP * 520. + (vec3(wn(vFP * 210.), wn(vFP * 190. + 5.), wn(vFP * 230. + 9.)) - .5) * 9.; float hair = abs(wn(q) - .5) + abs(wn(q * .61 + 11.) - .5) * .6; diffuseColor.a = (1. - smoothstep(.10, .17, hair)) * mix(.85, .30, uLay); if (diffuseColor.a < .06) discard; diffuseColor.rgb *= 1.15 + .5 * uLay; }')
    })
    const k = new THREE.SkinnedMesh(fig.mesh.geometry, m); k.bind(fig.mesh.skeleton, fig.mesh.bindMatrix); k.matrixAutoUpdate = false; k.frustumCulled = false; k.castShadow = false; k.receiveShadow = true; k.visible = false; k.name = 'fuzz'; fig.mesh.add(k); out.push(k)
  }
  return { show(on) { for (const k of out) { k.visible = on; k.geometry = fig.mesh.geometry } }, dispose() { for (const k of out) { k.removeFromParent(); k.material.dispose() } } }
}

/** Gives a film soldier its winter. Returns what a shot may set: snow (caked) 0..1, damp 0..1, cold 0..1, frost 0..1, wool(on). */
export function winter(fig, key) {
  const u = { ...key.u, uSnow: { value: 0 }, uDamp: { value: 0 }, uCold: { value: 0.85 }, uFrost: { value: 0.35 } }, heads = []; fig.mesh.traverse((c) => { if (c !== fig.mesh && c.geometry?.attributes.aE && c.material.userData.u?.uFace) heads.push(c) })
  dress(fig.mesh.material, u); for (const h of new Set(heads.map((h) => h.material))) face(h, u); const shells = fuzz(fig, u)
  return { set(o = {}) { u.uSnow.value = o.snow ?? 0; u.uDamp.value = o.damp ?? 0; u.uCold.value = o.cold ?? 0.85; u.uFrost.value = o.frost ?? 0.35; shells.show(!!o.wool) }, dispose: shells.dispose }
}
