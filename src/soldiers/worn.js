import * as THREE from 'three'

// The clothes of the soldiers made in Blender. Everything they are made of comes from pictures (blender/soldier_paint.py, soldier_detail.py):
//   color   fading, dirt, mud, frost, worn edges. Cloth is painted in greys around one half and takes the team's colour here
//   orm     red: open to the sky, green: roughness, blue: 0 team colour .. 0.5 own colour (leather, snow, mud) .. 1 own colour, metal
//   normal  folds, seams, stitches
//   detail  eight small tiles for the view from close by: wool, canvas, knitting, leather, paint, webbing, velvet, fur
// Per vertex:  color  the team's colour    aA  size of a tile in metres, how strong it shows, camouflage, least light in deep folds
//              aB     tile, its relief, kind (KIND), height of this layer of fur 0..1
export const TILE = { wool: 0, canvas: 1, knit: 2, leather: 3, paint: 4, web: 5, velvet: 6, fur: 7 }
export const KIND = { plain: 0, sweater: 1, fur: 2, knit: 3, glass: 4 }
export const OWN = 8 // added to the kind: this piece reads the pictures of the white cape (createWornMaterial's `cape`, #define SCOUT) in place of the soldier's

/** The tiles lie above one another in one picture; the graphics card wants them as layers. */
function layers(picture) {
  const im = picture.image, n = im.width, k = Math.round(im.height / n), c = document.createElement('canvas'); c.width = n; c.height = n * k
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, n, n * k).data
  const t = new THREE.DataArrayTexture(new Uint8Array(d.buffer), n, n, k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  picture.dispose(); return t
}
const VERT = `#include <common>
  attribute vec4 aA, aB; varying vec4 vA, vB; varying vec2 vM, vK; uniform float uGirth;`
const FRAG = `#include <common>
  precision highp sampler2DArray;
  uniform sampler2DArray tTiles; uniform sampler2D tColor, tOrm, tCamo; uniform vec2 uCamoOff; uniform float uTint, uFade; uniform vec3 uRim;
  varying vec4 vA, vB; varying vec2 vM, vK;
  #ifdef SCOUT
  uniform sampler2DArray tCape;
  #endif
  // the sweater's pattern: 1 where the second colour is knitted in. c: column and row
  float flake(vec2 c){ float x = mod(c.x, 16.) - 8., y = c.y - 6., ax = abs(x), ay = abs(y), b = mod(c.x + 8., 16.) - 8.; return step(ay, 6.) * max(max(max(step(abs(ax - ay), .1) * step(ax, 5.1), step(ax, .1) * step(ay, 6.1)), max(step(ay, .1) * step(ax, 6.1), step(abs(ax + ay - 6.), .1) * step(2.1, min(ax, ay)))), step(abs(b) + ay, 2.1)); }
  float zig(vec2 c){ return step(0., c.y) * step(c.y, 4.) * step(abs(abs(mod(c.x, 8.) - 4.) - c.y), .1); }
  float line(float r, float at){ return step(abs(r - at), .1); }
  float rows(vec2 c){ return max(max(max(line(c.y, 0.), line(c.y, 22.)), max(line(c.y, 1.) * step(mod(c.x, 2.), .5), line(c.y, 21.) * step(mod(c.x, 2.), .5))), flake(c - vec2(0., 5.))); }
  float pattern(vec2 q){
    vec2 f = fract(q) - .5; float s = f.x < 0. ? -1. : 1., side = s * (f.x - s * .235); // the edge between two colours follows the yarn
    vec2 c = vec2(floor(q.x) + 3., floor(q.y + side * 1.55 + .07)); bool sleeve = vM.x < 2.5; float top = step(4.2, vM.x), r = floor((sleeve ? .075 : 1.215) / .0060), z = floor((sleeve ? .43 : 1.075) / .0060);
    float k = max(rows(c - vec2(0., r)), zig(c - vec2(0., z))); k = max(k, max(line(c.y, z - 2.), line(c.y, z + 6.)));
    k = max(k * (1. - top), step(mod(c.x + 2. * mod(floor(c.y / 4.), 2.), 4.), .5) * step(mod(c.y, 4.), .5) * max(top, step(c.y, z - 5.)));
    float fine = smoothstep(.55, 1.3, length(fwidth(q))), y1 = q.y - r, y2 = q.y - z; // too far to see stitches: as light as the pattern is on average at this height
    return mix(k, max(.035, max(smoothstep(-1., 1., y1) * smoothstep(24., 22., y1) * .10, smoothstep(-3., -1., y2) * smoothstep(8., 6., y2) * .18) * (1. - top)), fine);
  }
  mat3 frameFor(vec3 eye, vec3 N, vec2 uv){
    vec3 q0 = dFdx(eye), q1 = dFdy(eye); vec2 a = dFdx(uv), b = dFdy(uv);
    vec3 p1 = cross(q1, N), p0 = cross(N, q0), T = p1 * a.x + p0 * b.x, B = p1 * a.y + p0 * b.y;
    float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d); return mat3(T * k, B * k, N);
  }`
const COLOR = `
  { float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (uFade > 0. ? h < uFade : uFade < 0. && h >= 1. + uFade) discard; } // below 0: coming in, the same dots the other version leaves open
  vec3 own = texture2D(tColor, vK).rgb, orm = texture2D(tOrm, vK).rgb;
  #ifdef SCOUT
  bool cape = vB.z > 7.5; { vec3 c0 = texture(tCape, vec3(vK, 0.)).rgb, c1 = texture(tCape, vec3(vK, 1.)).rgb; if (cape) { own = pow(c0, vec3(2.2)); orm = c1; } }
  #endif
  float tinted = 1. - clamp(orm.b * 2., 0., 1.), metal = clamp(orm.b * 2. - 1., 0., 1.), sky = mix(vA.w, 1., orm.r);
  int tile = int(vB.x + .5), kind = int(vB.z + .5);
  #ifdef SCOUT
  if (cape) kind -= 8;
  #endif
  bool soft = tile < 3 || tile > 4; vec2 duv = vM / vA.x; float cover = 1.;
  vec3 team = vColor.rgb * mix(vec3(1.), texture2D(tCamo, vM * 1.25 + uCamoOff).rgb * 1.25, vA.z);
  if (kind == 1) { vec2 q = vec2(vM.x, 1. - vM.y) / vec2(.00761, .0060); vec3 e0 = dFdx(vViewPosition), e1 = dFdy(vViewPosition); vec2 m0 = dFdx(vM), m1 = dFdy(vM); float grow = length(cross(e0, e1)) / max(1e-12, abs(m0.x * m1.y - m0.y * m1.x)); // in the armpit the knit stretches: no pattern there, it would smear
    team = mix(team, vec3(.72, .73, .72), pattern(q) * smoothstep(3.0, 1.9, grow)); duv = q / vec2(8., 10.); }
  else if (kind == 3) duv.y = -duv.y;
  else if (kind == 2) duv += max(vB.w, 0.) * vec2(.05, -.17) + .02 * sin(duv.yx * 11. + vB.w * 2.); // the tips lean down
  vec3 det = texture(tTiles, vec3(duv, float(tile))).rgb; float hold = soft ? mix(.25, 1., tinted) : 1.; // mud and snow fill the weave
  #ifdef SCOUT
  if (cape) hold = 1.;
  #endif
  if (soft && kind != 2) { // frost lies on the threads and thins out between them, however small the picture is
    float snow = (1. - tinted) * step(orm.b, .72), s = smoothstep(.30, .62, snow + (det.b - .5) * (tile == 1 ? .6 : 1.5)) * smoothstep(.10, .30, snow); tinted = mix(1. - s, tinted, step(.95, snow)); }
  // worn and faded cloth loses colour before it loses anything else, and wool is never one pure colour
  float light = dot(own, vec3(.333)) * 2.; team = mix(team, vec3(dot(team, vec3(.30, .55, .15))) * 1.15 + .012, clamp(.10 + (light - 1.) * .55 + (soft ? (det.b - .5) * .35 : 0.), 0., .55));
  vec3 base = own * mix(vec3(1.), team * uTint * 2., tinted);
  if (kind == 2) { // fur: thin layers above the skin, each shows only the hairs that reach that high
    float t = vB.w < 0. ? .55 : vB.w; if (vB.w > .01) { cover = smoothstep(t - .16, t + .12, det.r * 1.25); if (cover < .02) discard; }
    base *= mix(.50, 1.16, t) * (.72 + .60 * det.g) * (.78 + .50 * det.b); orm.g = 1.;
  } else base *= mix(1., det.b * 2., vA.y * hold);
  diffuseColor.rgb = base; diffuseColor.a = cover;`

// The film adds to this shader (src/intro/winter.js): tell it before renaming aB or dropping <alphamap_fragment> or <lights_fragment_begin>.
/** cape: the pictures of the white cape (MODELS.cape), only for the marksman who wears it. */
export function createWornMaterial({ baked, camo, team, seed = 0, tint = 1, cape = null }) {
  baked.tiles ||= layers(baked.detail)
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, normalMap: baked.normal, alphaToCoverage: true }); baked.normal.channel = 1
  const u = m.userData.u = {
    tTiles: { value: baked.tiles }, tColor: { value: baked.color }, tOrm: { value: baked.orm }, tCamo: { value: camo }, uCamoOff: { value: new THREE.Vector2(seed * 0.37 % 1, seed * 0.73 % 1) }, uTint: { value: tint },
    uFade: { value: 0 }, uGirth: { value: 0 }, uRim: { value: new THREE.Color(team === 'blue' ? 0x7fc4e8 : 0xf0a090) },
  }
  if (cape) { cape.layers ||= layers(cape.maps); u.tCape = { value: cape.layers }; m.defines = { ...m.defines, SCOUT: '' } }
  m.customProgramCacheKey = () => cape ? 'soldierScout' : 'soldierWorn'
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = aA; vB = aB; vM = uv; vK = uv1; transformed += normal * uGirth * smoothstep(.93, 1.08, position.y) * smoothstep(1.45, 1.33, position.y);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG).replace('#include <color_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(orm.g + (.5 - det.b) * .35 * vA.y * hold, .06, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = kind == 4 ? .55 * tinted : metal;')
      .replace('#include <normal_fragment_maps>', `
        { vec3 nb = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; nb.xy *= 1.25;
        #ifdef SCOUT
        vec3 nc = texture(tCape, vec3(vK, 2.)).xyz * 2. - 1.; if (cape) nb = nc;
        #endif
        normal = normalize(tbn * nb); }
        if (vB.y > 0.) normal = normalize(frameFor(-vViewPosition, normal, duv) * vec3((det.xy * 2. - 1.) * vB.y * hold, 1.));`)
      .replace('#include <aomap_fragment>', `
        float graze = 1. - saturate(dot(normal, normalize(vViewPosition))), fuzz = soft ? graze * graze * hold : 0.; // loose fibres catch the light round the edge
        reflectedLight.indirectDiffuse *= sky * (1. + 1.1 * fuzz); reflectedLight.indirectSpecular *= sky * sky * (soft ? .5 : 1.); reflectedLight.directDiffuse *= mix(1., sky, .30) * (1. + .5 * fuzz); if (soft) reflectedLight.directSpecular *= .5;
        totalEmissiveRadiance += uRim * graze * graze * graze * sky * (.012 + .16 * dot(reflectedLight.indirectDiffuse, vec3(.333)));`)
  }
  return m
}
