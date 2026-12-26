import * as THREE from 'three'
import { LAYER_SCALE } from './textures.js'

// The material of the soldiers built in code (outfit.js), shown only when the Blender models are missing; those use worn.js.
// One physically based material for the whole soldier. Per-vertex attributes pick cloth, webbing, rubber or lens.
//   color          paint colour (or a tint on top of the camouflage)
//   aA             roughness, metalness, camouflage amount, baked occlusion
//   aB             detail layer, detail strength
export function createSoldierMaterial({ detail, camo, team, seed = 0, tint = 1 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 })
  const u = {
    tDetail: { value: detail }, tCamo: { value: camo }, uCamoOff: { value: new THREE.Vector2(seed * 0.37 % 1, seed * 0.73 % 1) }, uTint: { value: tint },
    uFade: { value: 0 }, uGirth: { value: 0 }, uRim: { value: new THREE.Color(team === 'blue' ? 0x7fc4e8 : 0xf0a090) },
  }
  m.userData.u = u
  m.customProgramCacheKey = () => 'soldier'
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aA; attribute vec2 aB; varying vec4 vA; varying vec2 vB; varying vec2 vM; varying vec3 vBindP;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = aA; vB = aB; vM = uv; vBindP = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      uniform sampler2DArray tDetail; uniform sampler2D tCamo; uniform vec2 uCamoOff; uniform float uTint, uFade; uniform vec3 uRim;
      varying vec4 vA; varying vec2 vB; varying vec2 vM; varying vec3 vBindP;
      const float LS[5] = float[5](${LAYER_SCALE.map((v) => (1 / v).toFixed(4)).join(',')});
      mat3 frameFor(vec3 eye, vec3 N, vec2 uv){
        vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 a = dFdx(uv), b = dFdy(uv);
        vec3 p1 = cross(q1, N), p0 = cross(N, q0), T = p1 * a.x + p0 * b.x, B = p1 * a.y + p0 * b.y;
        float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d); return mat3(T * k, B * k, N);
      }`)
      .replace('#include <color_fragment>', `
        if (uFade > 0.) { float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (h < uFade) discard; }
        int layer = int(vB.x + .5); vec2 duv = vM * LS[layer];
        vec4 det = texture(tDetail, vec3(duv, float(layer)));
        vec3 pat = texture2D(tCamo, vM * 1.25 + uCamoOff).rgb;
        vec3 base = mix(vec3(1.), pat, vA.z) * vColor.rgb * uTint;
        // dust from the ground up, and worn, lighter ridges
        float grime = texture(tDetail, vec3(vM * 2.3, 0.)).b;
        float dust = smoothstep(.60, .02, vBindP.y + grime * .22) * .34 + .05 * grime;
        base = mix(base, vec3(.30, .255, .20), dust * (1. - step(.5, 1. - vA.x) * .8));
        base *= .62 + .42 * det.a; base *= mix(1., .72 + .56 * det.b, vB.y * .7);
        base *= mix(1., vA.w, .55);
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vA.x + (.5 - det.b) * .16 * vB.y, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vA.y;')
      .replace('#include <normal_fragment_maps>', `
        if (vB.y > 0.) {
          float fw = max(length(dFdx(vM)), length(dFdy(vM))); // fade fine detail with distance
          vec2 nxy = (det.xy * 2. - 1.) * vB.y * mix(1., .35, smoothstep(.0012, .006, fw));
          normal = normalize(frameFor(-vViewPosition, normal, vM) * vec3(nxy, 1.));
        }`)
      .replace('#include <aomap_fragment>', `
        reflectedLight.indirectDiffuse *= vA.w; reflectedLight.indirectSpecular *= vA.w * vA.w; reflectedLight.directDiffuse *= mix(1., vA.w, .35);
        float rimF = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
        totalEmissiveRadiance += uRim * rimF * vA.w * (.012 + .16 * dot(reflectedLight.indirectDiffuse, vec3(.333)));`)
  }
  return m
}
