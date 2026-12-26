import * as THREE from 'three'
import { createRng } from '../core/rng.js'

// One shader for guns, gloves, grenades and markings. Colour, roughness, metalness, wear and pattern come from
// vertex attributes, so a whole moving part is one draw call. Detail is procedural in object space (no UVs).
// Each gun also carries a small 3D occupancy texture that the shader walks for ambient occlusion and sun shadow,
// because the view scene has neither.

export const PATTERN = { metal: 0, polymer: 1, rubber: 2, steel: 3, grip: 4, wood: 5, paint: 6, knit: 7, leather: 8, cloth: 9, plain: 10, webbing: 11, glove: 12, candy: 13, lacquer: 14, satin: 15, nordic: 16, glow: 17, stipple: 18, hull: 19, sugar: 20 }

let noise = null
function noiseTexture() {
  if (noise) return noise
  const n = 64, d = new Uint8Array(n * n * n), r = createRng(4711)
  for (let i = 0; i < d.length; i++) d[i] = r() * 256
  noise = new THREE.Data3DTexture(d, n, n, n)
  noise.format = THREE.RedFormat; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter
  noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.generateMipmaps = true; noise.needsUpdate = true
  return noise
}

/** Shared by every material: how much sun reaches the player (0 in shade), set each frame by the view code. */
export const SUN = { value: 1 }

/** Fills a coarse voxel grid from the gun's triangles, closes the inside, and returns uniforms for the shader. */
export function buildVolume(geometries, cell = 0.005) {
  const box = new THREE.Box3()
  for (const { geo, matrix } of geometries) box.union(geo.boundingBox.clone().applyMatrix4(matrix))
  box.expandByScalar(cell * 5)
  const size = box.getSize(new THREE.Vector3()), nx = Math.ceil(size.x / cell), ny = Math.ceil(size.y / cell), nz = Math.ceil(size.z / cell)
  const g = new Uint8Array(nx * ny * nz), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const mn = box.min, id = (x, y, z) => x + nx * (y + ny * z)
  for (const { geo, matrix } of geometries) {
    const P = geo.attributes.position, I = geo.index
    for (let t = 0; t < I.count; t += 3) {
      a.fromBufferAttribute(P, I.getX(t)).applyMatrix4(matrix); b.fromBufferAttribute(P, I.getX(t + 1)).applyMatrix4(matrix); c.fromBufferAttribute(P, I.getX(t + 2)).applyMatrix4(matrix)
      const l = Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)), n = Math.min(400, Math.max(1, Math.ceil(l / (cell * 0.7))))
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const u = i / n, v = j / n, w = 1 - u - v
        g[id(((a.x * w + b.x * u + c.x * v - mn.x) / cell) | 0, ((a.y * w + b.y * u + c.y * v - mn.y) / cell) | 0, ((a.z * w + b.z * u + c.z * v - mn.z) / cell) | 0)] = 255
      }
    }
  }
  // flood the outside; whatever is not reached is solid
  const out = new Uint8Array(g.length), q = new Int32Array(g.length); let head = 0, tail = 0
  q[tail++] = 0; out[0] = 1
  while (head < tail) {
    const i = q[head++], x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0
    const go = (k) => { if (!out[k] && !g[k]) { out[k] = 1; q[tail++] = k } }
    if (x) go(i - 1); if (x < nx - 1) go(i + 1); if (y) go(i - nx); if (y < ny - 1) go(i + nx); if (z) go(i - nx * ny); if (z < nz - 1) go(i + nx * ny)
  }
  for (let i = 0; i < g.length; i++) if (!out[i]) g[i] = 255
  const tex = new THREE.Data3DTexture(g, nx, ny, nz)
  tex.format = THREE.RedFormat; tex.unpackAlignment = 1; tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true
  return { tVol: { value: tex }, uVolMin: { value: mn.clone() }, uVolSize: { value: new THREE.Vector3(nx, ny, nz).multiplyScalar(cell) }, uCell: { value: cell }, uGunInv: { value: new THREE.Matrix4() }, uHands: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, 0.01)) } }
}

const VERT_HEAD = /* glsl */`
attribute vec4 aMat; attribute float aEdge;
varying vec4 vM; varying float vEdge; varying vec3 vObj;
#ifdef GUN_VOLUME
uniform mat4 uGunInv; varying vec3 vGunP;
#endif
`
const FRAG_HEAD = /* glsl */`
varying vec4 vM; varying float vEdge; varying vec3 vObj;
uniform highp sampler3D tNoise; uniform float uSun;
#ifdef GUN_BAKE
uniform sampler2D tMask;
#endif
#ifdef GUN_SKIN
uniform sampler2D tColor, tOrm;
#endif
float nz(vec3 p, float f){ return texture(tNoise, p * f * .015625).r; }
#ifdef GUN_VOLUME
uniform highp sampler3D tVol; uniform vec3 uVolMin, uVolSize; uniform float uCell; uniform mat4 uGunInv; uniform vec4 uHands[4];
varying vec3 vGunP;
float occ(vec3 p, float lod){ vec3 q = (p - uVolMin) / uVolSize; vec3 e = step(vec3(0.), q) * step(q, vec3(1.)); return textureLod(tVol, q, lod).r * e.x * e.y * e.z; }
vec3 toGun(vec3 v){ return mat3(uGunInv) * (v * mat3(viewMatrix)); }
float handAO(vec3 p, vec3 n){
  float h = 1.;
  for (int i = 0; i < 4; i++) { vec3 d = uHands[i].xyz - p; float l = length(d), r = uHands[i].w; h *= 1. - .75 * clamp(dot(n, d / l) * .8 + .35, 0., 1.) * clamp(r * r / (l * l), 0., 1.); }
  return h;
}
float gunAO(vec3 p, vec3 n){
  float a = 0.;
  a += occ(p + n * uCell * 1.9, 0.) * .42;
  a += (1. - a) * occ(p + n * uCell * 3.6, 1.) * .5;
  a += (1. - a) * occ(p + n * uCell * 7.5, 2.) * .55;
  a += (1. - a) * occ(p + n * uCell * 14., 3.) * .5;
  return (1. - a) * handAO(p, n);
}
float gunShadow(vec3 l){
  vec3 L = toGun(l), p = vGunP + L * uCell * 1.6; float t = 1., s = uCell * 1.2;
  for (int i = 0; i < 11; i++) { p += L * s; t *= 1. - .62 * occ(p, clamp(float(i) * .22, 0., 2.)); s *= 1.24; }
  for (int i = 0; i < 4; i++) { vec3 d = uHands[i].xyz - vGunP; float k = dot(d, L), m = length(d - L * k); t *= 1. - .8 * step(0., k) * (1. - smoothstep(uHands[i].w * .7, uHands[i].w * 1.5, m)); }
  return smoothstep(.03, .85, t);
}
#endif
vec3 bump(vec3 n, float h){
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * faceDirection; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - g);
}
float streak(vec3 p, vec3 a, vec3 b, vec3 c, float along, float across){ return nz(vec3(dot(p, a) * along, dot(p, b) * across, dot(p, c) * across), 1.); }
vec2 flatUV(vec3 p, vec3 n){ vec3 a = abs(n); return a.x > a.y && a.x > a.z ? p.zy : a.y > a.z ? p.xz : p.xy; }
`
// Surfaces baked in Blender (blender/gun_surfaces.py): colour, wear, dirt, scratches, roughness and metal all come from pictures.
// The shader adds what is finer than a texel, and the patterns that must stay sharp however close the eye is.
// What polished parts mirror. The world's sky picture is soft and even, and metal without contrast around it looks like yellow paint, so the
// port itself is added here: dark sheds along the horizon, lit windows, two rows of lamps. Blurred by the roughness, fixed to the world.
const MIRROR = /* glsl */`
  #include <lights_fragment_maps>
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  {
    float r2 = material.roughness * material.roughness, s = .035 + r2 * .55; vec3 d = reflect(-geometryViewDir, geometryNormal);
    float me = smoothstep(-.35 - s, .75 + s, d.z) * smoothstep(.75 + s, -.1 - s, d.y);        // sides turned towards the player mirror the player's own dark jacket
    d = envMapRotation * inverseTransformDirection(normalize(mix(d, geometryNormal, r2)), viewMatrix); float az = atan(d.z, d.x);
    float roof = .30 + .13 * sin(az * 3. + 1.) + .07 * sin(az * 7. + 2.6), shed = smoothstep(roof + s, roof - s, d.y) * smoothstep(-.16 - s, -.16 + s, d.y), open = smoothstep(-.55, .1, sin(az * 2. + 4.) + s);
    vec2 a = vec2((fract(az * 1.2732 + .2) - .5) * .7854, d.y - .34 - .05 * sin(az * 5.)), b = vec2((fract(az * 2.2282) - .5) * .4488, d.y - .10); a.x *= sqrt(max(.05, 1. - d.y * d.y)); float w = s * s * .42 + .0012;
    float lamps = exp(-dot(a, a) / w) * .0115 / w + exp(-dot(b, b) / w) * .0050 / w;
    radiance = mix(radiance, vec3(dot(radiance, vec3(.3, .55, .15))), .55);                     // the sky's blue would turn brass olive: the snow and the lit sheds are nearly white
    radiance *= vec3(1.10, 1., .84) * mix(1.18, .36, shed * mix(1., .55, open)) * mix(1., .34, me) * mix(.40, 1., metalnessFactor);     // lacquer, wood and paint keep their own colour instead of the sky's
    radiance += vec3(1., .60, .27) * mix(abs(vM.w - 5.) < .5 ? min(lamps * 1.3, 3.5) : min(lamps * 5., 26.), min(lamps, 4.), smoothstep(.02, .30, metalnessFactor)) * (1. - me * mix(.30, .8, metalnessFactor)) * envMapIntensity * GLOW;   // lacquer throws back four parts in a hundred, so only the lamps themselves show in it; oiled wood has a softer skin and shows them faintly
  }
  #endif`
const FRAG_SKIN = /* glsl */`
  vec3 baseN = normal, pp = vObj; float pat = floor(vM.w + .5), h = 0., n1 = nz(pp + 7.1, 130.), n2 = nz(pp + 3.3, 480.), n3 = nz(pp, 1700.);
  vec3 col = texture2D(tColor, vNormalMapUv).rgb, orm = texture2D(tOrm, vNormalMapUv).rgb; float ao = orm.r, rough = orm.g, metal = orm.b;
  if (pat < .5) {                                  // blasted and coated metal
    h = n3 * .000022 + n2 * .000008; col *= .88 + .24 * n3; rough += (n2 - .5) * .10;
  } else if (pat < 1.5 || (pat > 5.5 && pat < 6.5) || (pat > 9.5 && pat < 10.5)) { // moulded polymer, ceramic paint
    h = n3 * .00005 + n2 * .00004; col *= .90 + .20 * n3; rough += (n2 - .5) * .08;
  } else if (pat < 2.5) {                          // rubber
    h = n3 * .00011; col *= .86 + .28 * n3;
  } else if (pat < 3.5) {
    if (col.r > col.b * 1.9) {                     // brass and gilding: cast skin, fine pits and a soft lustre
      float pit = smoothstep(.34, .22, nz(pp + 1., 1150.)); h = nz(pp, 700.) * .000022 - pit * .000010; col *= (.92 + .16 * n3) * (1. - pit * .12); rough += (n2 - .5) * .14 + pit * .08;
    } else {                                       // turned or brushed steel
      float br = nz(vec3(pp.xy * 2600., pp.z * 40.), 1.); col *= .88 + .24 * br; rough += (br - .5) * .12; h = br * .000010;
    }
  } else if (pat < 4.5) {                          // moulded grip texture: small pyramids, their tips polished by the hand
    vec2 q = flatUV(pp, vec3(1., 0., 0.)); q = mat2(.7071, -.7071, .7071, .7071) * q / .0021; vec2 f = abs(fract(q) - .5);
    float fade = 1. - smoothstep(.25, .8, max(fwidth(q.x), fwidth(q.y))), k = .5 - max(f.x, f.y);
    h = k * .0011 * fade + n3 * .00004; col *= mix(1., .50 + 1.5 * k, fade) * (.9 + .2 * n3); rough -= smoothstep(.3, .5, k) * .12 * fade;
  } else if (pat < 5.5) {                          // wood: hair-fine fibres and open pores, both running along the gun
    float fi = nz(vec3(pp.xy * 2300., pp.z * 48.), 1.), po = smoothstep(.60, .74, nz(vec3(pp.xy * 1250. + 9., pp.z * 85.), 1.)); col *= (.74 + .52 * fi) * (1. - po * .55); h = fi * .000016 - po * .00006; rough += po * .22 + (fi - .5) * .16;
  } else if (pat > 19.5) {                         // sugar glass: stripes, threads and bubbles lie inside it, so they shift as the eye moves
    vec3 ox = dFdx(vObj), oy = dFdy(vObj), sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), No = normalize(cross(ox, oy)), Vo = normalize(mat3(ox, oy, cross(ox, oy)) * (inverse(mat3(sx, sy, cross(sx, sy))) * vViewPosition));
    No *= sign(dot(No, Vo)); vec3 rf = refract(-Vo, No, .66); float gone = smoothstep(.3, .7, metal), fr = pow(1. - max(0., dot(No, Vo)), 3.), red = 0., glow = 0., bub = 0.;
    for (int i = 0; i < 4; i++) {
      float d = .0004 + float(i) * .0011; vec3 q = pp + rf * d; q += (vec3(nz(q, 60.), nz(q + 3., 60.), nz(q + 5., 60.)) - .5) * .004;
      float u = q.x * 1000. - .95 * q.y * 1000. + 20., t = mod(u, 30.), w = .25 + float(i) * .5 + fwidth(u);
      float r = smoothstep(-w, w, t) * smoothstep(11. + w, 11. - w, t) + smoothstep(30. - w, 30. + w, t) + smoothstep(16. - w, 16. + w, t) * smoothstep(18. + w, 18. - w, t) + smoothstep(21. - w, 21. + w, t) * smoothstep(23. + w, 23. - w, t);
      float k = i == 0 ? .40 : .20; red += r * k; glow += nz(vec3(q.x * 55., q.yz * 420.) + float(i) * 7., 1.) * .25;
      float c = nz(q + float(i) * .013, 4200.); bub += smoothstep(.72, .86, c) * smoothstep(.50, .72, nz(q + float(i) * .031, 170.)) * (1. - float(i) * .2);
    }
    vec3 white = mix(vec3(.60, .53, .43), vec3(.80, .76, .68), smoothstep(.3, .7, glow)), cherry = diffuseColor.rgb * mix(vec3(.35, .5, .6), vec3(1.25, 1.7, 1.6), smoothstep(.28, .72, glow));
    vec3 g = (vM.z > .5 ? mix(white, cherry, clamp(red, 0., 1.)) * min(vec3(1.3), col * 4.67) : col * mix(vec3(.45), vec3(1.25), smoothstep(.28, .72, glow))) + vec3(.11, .095, .085) * clamp(bub, 0., 1.) + fr * vec3(.10, .07, .06);
    col = mix(g, col, gone); metal = 0.; h = nz(pp, 210.) * .00010 * (1. - gone) + n3 * gone * .00005; rough += (n1 - .5) * .10;
  } else if (pat > 18.5) {                         // shell case: fine ribs along it
    float q = pp.z / .00105, f = abs(fract(q) - .5), fade = 1. - smoothstep(.3, .8, fwidth(q)); h = smoothstep(.12, .38, f) * .00010 * fade; col *= mix(1., .80 + .34 * smoothstep(.1, .4, f), fade) * (.92 + .16 * n3); rough += (n2 - .5) * .10;
  } else if (pat > 17.5) {                         // moulded stipple: small sharp pimples, no two alike, polished where the hand sits
    float c = smoothstep(.40, .64, nz(pp, 2500.)), far = smoothstep(.0004, .0014, length(fwidth(pp))); h = c * .00013; col *= mix(.62 + .60 * c, .92, far); rough += .10 - c * .20;
  } else if (pat > 16.5) {                         // lit bulb or sight insert
    col = diffuseColor.rgb; totalEmissiveRadiance += col * .85;
  } else if (pat > 15.5) {                         // knitted wool with a woven-in pattern: stitches counted round the axis at height vEdge
    vec2 q = vec2(pp.z / .0021, atan(pp.x, pp.y - vEdge) * .021 / .0019), c = floor(q), f = fract(q) - .5; float fade = 1. - smoothstep(.3, .9, max(fwidth(q.x), min(fwidth(q.y), 1.)));
    float k = 1. - smoothstep(.05, .5, abs(abs(f.y) - .24 + f.x * .22) * 1.9);
    vec2 m = vec2(mod(c.x, 12.) - 6., mod(c.y, 13.) - 6.), am = abs(m); float on = 0.;
    on = max(on, step(am.x + am.y, 1.)); on = max(on, step(abs(am.x - am.y), .5) * step(am.x, 4.) * step(1.5, am.x)); on = max(on, step(am.x, .5) * step(am.y, 5.)); on = max(on, step(am.y, .5) * step(am.x, 5.)); on = max(on, step(6., am.y) * step(.5, mod(c.x, 2.)));
    col *= 4.67 * mix(diffuseColor.rgb, vec3(.72, .69, .62), on) * mix(.8, .45 + .8 * k, fade) * (.8 + .4 * n3); h = k * .0006 * fade; metal = 0.;
  } else if (pat > 14.5) {                         // satin ribbon: fine ribs and a sheen at grazing angles
    float q = dot(pp, vec3(.41, .33, .85)) / .0006, fade = 1. - smoothstep(.3, .9, fwidth(q)), fr = 1. - abs(dot(normal, normalize(vViewPosition))); h = abs(fract(q) - .5) * .00005 * fade; col += col * fr * fr * 1.2 + vec3(.05, .02, .02) * fr * fr;
  } else if (pat > 13.5) {                         // lacquer: orange peel from the spray gun, dust caught under the last coat
    float bare = smoothstep(.3, .7, metal), peel = nz(pp, 560.) * .75 + nz(pp + 2., 1300.) * .25, nib = smoothstep(.72, .80, nz(pp + 5., 900.)); h = (peel * .000060 + nib * .000020) * (1. - bare) + n3 * .00003 * bare; col *= .93 + .14 * n2; rough += (n2 - .5) * .10 + (n1 - .5) * .06;
  } else if (pat > 12.5) {                         // candy cane: one wide and two thin stripes painted by hand round the axis at height vEdge; metal says where the paint is gone: half primer, whole steel
    float st = floor(vM.y * 10. + .5), pitch = vM.z * .1, a = atan(pp.x, pp.y - vEdge) * .159155, u = pp.z / pitch + a * st, u2 = pp.z / pitch + fract(a) * st;
    float w = max(.005, min(fwidth(u), fwidth(u2)) * .7), fine = 1. - smoothstep(.02, .10, w);
    float br = nz(vec3(u * pitch * 1900., a * 7.5, 3.), 1.), br2 = nz(vec3(u * pitch * 620., a * 4., 8.), 1.);                       // bristles: they follow the stroke
    float f = fract(u + ((nz(pp, 46.) - .5) * .11 + (nz(pp + 3., 240.) - .5) * .030 + (br - .5) * .012) * min(1., .025 / pitch));   // the hand wanders, the brush frays
    float red = smoothstep(.05 - w, .05 + w, f) * (1. - smoothstep(.50 - w, .50 + w, f)) + smoothstep(.62 - w, .62 + w, f) * (1. - smoothstep(.69 - w, .69 + w, f)) + smoothstep(.85 - w, .85 + w, f) * (1. - smoothstep(.92 - w, .92 + w, f));
    float dry = smoothstep(.44, .30, br * .7 + br2 * .3) * smoothstep(.50, .66, nz(pp + 4., 75.)); red = clamp(red, 0., 1.); float cover = red * (1. - dry * .70 * fine);
    vec3 under = vec3(.62, .555, .44) * (.84 + .32 * nz(vec3(pp.xy * 900., pp.z * 34.), 1.)), paint = diffuseColor.rgb * mix(vec3(.60, .55, .55), vec3(1.10, 1.16, 1.12), smoothstep(.25, .75, br * .5 + br2 * .5));
    vec3 stripe = mix(under, paint, mix(cover, .56, smoothstep(.3, .8, w))); float gone = smoothstep(.18, .38, metal);
    col = mix(stripe * min(vec3(1.25), col * 4.67), col, gone); rough += mix(.10, -.02, red) * (1. - gone) + (br - .5) * .20 * (1. - gone) + dry * .10; h = (red * (.000050 + (br - .5) * .000045) * fine + nz(pp, 560.) * .00002) * (1. - gone) + n3 * gone * .00004; metal = smoothstep(.68, .92, metal);
  }
  #ifdef GUN_VOLUME
    vec3 gn = normalize(toGun(normal)); ao *= handAO(vGunP, gn);
  #endif
  diffuseColor.rgb = col; roughnessFactor = clamp(rough, .07, 1.); metalnessFactor = clamp(metal, 0., 1.);
  normal = bump(normal, h);
`
const FRAG_BODY = /* glsl */`
  vec3 baseN = normal; float edgeV = vEdge;
  vec3 pp = vObj; float pat = floor(vM.w + .5); if (pat > 17.5) pat = pat < 18.5 ? 4. : pat < 19.5 ? 1. : 14.; vec3 col = diffuseColor.rgb;
  float rough = vM.x, metal = vM.y, wear = vM.z, h = 0.;
  float n0 = nz(pp, 38.), n1 = nz(pp + 7.1, 130.), n2 = nz(pp + 3.3, 480.), n3 = nz(pp, 1700.);
  float mottled = n0 * .5 + n1 * .32 + n2 * .18;
  float ao = 1.;
  #ifdef GUN_VOLUME
    vec3 gn = normalize(toGun(normal));
  #endif
  #ifdef GUN_BAKE                                  // occlusion, worn edges and dirt baked in Blender; only the hands are added live
    vec3 baked = texture2D(tMask, vNormalMapUv).rgb; edgeV = min(1., baked.g * 1.3); ao = pow(baked.r, 1.6) * mix(.55, 1., baked.b);
    #ifdef GUN_VOLUME
      ao *= handAO(vGunP, gn);
    #endif
  #elif defined(GUN_VOLUME)
    ao = gunAO(vGunP, gn);
  #endif
  if (pat < .5) {                                  // coated metal: fine grain, oily patches, bright worn edges
    col *= .82 + .36 * mottled; rough += (n1 - .5) * .16 + (n0 - .5) * .12; h = n3 * .00002;
    float s1 = streak(pp, normalize(vec3(.2, .5, .85)), normalize(vec3(.1, .85, -.5)), normalize(vec3(.97, -.1, -.2)), 34., 900.);
    float s2 = streak(pp + 5., normalize(vec3(.1, -.8, .6)), normalize(vec3(.1, .6, .8)), normalize(vec3(.99, 0., -.1)), 60., 1100.);
    float sc = smoothstep(.86, .97, s1) * smoothstep(.45, .75, n0) + smoothstep(.9, .98, s2) * smoothstep(.5, .8, nz(pp + 2., 60.));
    float ew = smoothstep(.58, .86, edgeV * (.26 + wear * .34) + (n1 * .55 + n2 * .45 - .5) * 1.25 + (n0 - .5) * .9) * edgeV;
    float bare = clamp(ew * step(.01, wear) + sc * wear * .75, 0., 1.);
    col = mix(col, vec3(.40, .39, .375), bare * .8); metal = mix(metal, 1., bare); rough = mix(rough, .33 + .15 * n2, bare); h -= bare * .00003;
  } else if (pat < 1.5) {                          // moulded polymer: pebbled, scuffed pale on edges
    h = n3 * .00005 + n2 * .00005; col *= .86 + .28 * mottled; rough += (n1 - .5) * .14;
    float ew = smoothstep(.55, .95, edgeV * (.3 + wear * .4) + (n1 * .6 + n2 * .4 - .5) * 1.1 + (n0 - .5) * .6) * edgeV;
    float sc = smoothstep(.88, .98, streak(pp, normalize(vec3(.1, .35, .93)), normalize(vec3(.1, .93, -.35)), vec3(1., 0., 0.), 40., 800.)) * smoothstep(.45, .8, n0);
    col = mix(col, col * 1.9 + .02, clamp(ew * .7 + sc * wear * .5, 0., 1.)); rough = mix(rough, rough * .8, ew);
  } else if (pat < 2.5) {                          // rubber
    h = n3 * .00012; col *= .9 + .2 * mottled + smoothstep(.55, .8, n0) * .12;
  } else if (pat < 3.5) {                          // turned or brushed steel
    float br = nz(vec3(pp.xy * 2600., pp.z * 40.), 1.); col *= .84 + .2 * br + .14 * n0; rough += (br - .5) * .12 + (n1 - .5) * .16; h = br * .000012;
    float st = smoothstep(.6, .9, n0 * .6 + n1 * .4) * .5; col = mix(col, col * vec3(.72, .62, .55), st * wear);
  } else if (pat < 4.5) {                          // moulded grip texture: small pyramids
    vec2 q = flatUV(pp, vec3(1., 0., 0.)); q = mat2(.7071, -.7071, .7071, .7071) * q / .0021; vec2 f = abs(fract(q) - .5);
    float fade = 1. - smoothstep(.25, .8, max(fwidth(q.x), fwidth(q.y)));
    h = (.5 - max(f.x, f.y)) * .0011 * fade; col *= (.72 + .62 * (.5 - max(f.x, f.y)) * fade + .16 * n1); h += n3 * .00004;
  } else if (pat < 5.5) {                          // oiled walnut
    vec3 w = pp; w.xy += (vec2(nz(pp * vec3(1., 1., .16), 26.), nz(pp * vec3(1., 1., .16) + 4., 26.)) - .5) * .022;
    float ring = length(w.xy - vec2(.055, .04)) * 230. + nz(pp * vec3(1., 1., .1), 70.) * 1.6; float g = .5 + .5 * sin(ring * 2.2);
    float pores = smoothstep(.62, .9, nz(vec3(pp.xy * 1500., pp.z * 70.), 1.));
    col = mix(col * vec3(.50, .40, .34), col * 1.22, smoothstep(.1, .95, g * .72 + n0 * .3)); col *= 1. - pores * .45; col *= .85 + .3 * n0;
    h = -pores * .00005 + g * .00001; rough += pores * .2 + (n1 - .5) * .14;
    float ew = smoothstep(.55, .9, edgeV * .6 + (n1 - .5) * .8) * wear; col = mix(col, col * 1.5 + vec3(.03, .02, .01), ew * .6); rough += ew * .15;
    float dent = smoothstep(.83, .95, nz(pp + 9., 90.)); col *= 1. - dent * .4; h -= dent * .0002;
  } else if (pat < 6.5) {                          // sprayed coating: satin, chips down to metal
    h = n3 * .00005; col *= .86 + .28 * mottled; rough += (n1 - .5) * .12;
    float ch = smoothstep(.6, .74, edgeV * (.26 + wear * .32) + (n1 * .5 + n2 * .5 - .5) * 1.35 + (n0 - .5) * .8) * edgeV + smoothstep(.93, .97, n2 * .5 + n1 * .5 + n0 * .12) * wear;
    ch = clamp(ch, 0., 1.); col = mix(col, vec3(.10, .10, .105), ch); metal = mix(metal, .85, ch); rough = mix(rough, .42, ch); h -= ch * .00006;
    float sc = smoothstep(.87, .97, streak(pp, normalize(vec3(.1, .3, .94)), normalize(vec3(.1, .94, -.3)), vec3(1., 0., 0.), 36., 900.)) * smoothstep(.5, .75, n0); col = mix(col, col * .45, sc * wear * .7);
  } else if (pat < 7.5) {                          // knitted glove back
    vec2 q = flatUV(pp, normalize(cross(dFdx(vObj), dFdy(vObj)))) / vec2(.0013, .0016); q.x += .5 * floor(mod(q.y, 2.)); vec2 f = fract(q) - .5;
    float fade = 1. - smoothstep(.3, .9, max(fwidth(q.x), fwidth(q.y))); float k = 1. - smoothstep(.1, .55, length(f * vec2(1.1, .85)));
    h = k * .00035 * fade; col *= mix(.84, .6 + .62 * k, fade) * (.8 + .4 * mottled);
  } else if (pat < 8.5) {                          // glove leather: creases and shine
    float cr = abs(nz(pp, 260.) - .5) + abs(nz(pp + 1.7, 610.) - .5) * .6; h = smoothstep(0., .3, cr) * .00022 + n3 * .00003;
    col *= .7 + .34 * smoothstep(0., .3, cr) + .3 * (n0 - .5); rough += (n1 - .5) * .2;
  } else if (pat < 9.5) {                          // ripstop sleeve
    vec2 q = pp.xz * 1.; q = vec2(atan(pp.x, pp.y) * .052, pp.z) / .0011; vec2 f = abs(fract(q) - .5);
    float fade = 1. - smoothstep(.3, .9, max(fwidth(q.x), fwidth(q.y))); vec2 rs = abs(fract(q / 7.) - .5); float grid = smoothstep(.43, .5, max(rs.x, rs.y));
    h = ((f.x + f.y) * .00005 + grid * .00008) * fade; float b1 = nz(pp * vec3(1., 1., .6), 52.), b2 = nz(pp * vec3(1., 1., .6) + 11., 78.);
    col = mix(col, col * vec3(.55, .57, .6), smoothstep(.52, .56, b1)); col = mix(col, col * vec3(1.35, 1.36, 1.3), smoothstep(.6, .64, b2) * .8);
    col *= (.86 + .2 * n1 + grid * .1 * fade) * (.45 + .55 * edgeV); ao *= .5 + .5 * edgeV;
  } else if (pat < 10.5) {
    col *= .94 + .12 * n1;
  } else if (pat > 12.5) {
    if (pat < 13.5) {                              // candy cane: one wide and two thin stripes on cream lacquer, wound round the axis at height vEdge
      float st = floor(vM.y * 10. + .5), pitch = vM.z * .1, a = atan(pp.x, pp.y - vEdge) * .159155, u = pp.z / pitch + a * st, u2 = pp.z / pitch + fract(a) * st;
      float f = fract(u), w = max(.004, min(fwidth(u), fwidth(u2)) * .7);
      float red = smoothstep(.05 - w, .05 + w, f) * (1. - smoothstep(.50 - w, .50 + w, f)) + smoothstep(.62 - w, .62 + w, f) * (1. - smoothstep(.68 - w, .68 + w, f)) + smoothstep(.86 - w, .86 + w, f) * (1. - smoothstep(.92 - w, .92 + w, f));
      col = mix(vec3(.80, .755, .67), col, mix(clamp(red, 0., 1.), .56, smoothstep(.3, .8, w))); wear = .42; metal = 0.;
    }
    if (pat < 14.5) {                              // clear lacquer: deep and glossy, dulled by hands, chipped to dark primer on the edges
      col *= .9 + .2 * mottled; rough += smoothstep(.45, .75, n0) * .13 + (n1 - .5) * .05; h = n1 * .000012;
      float ch = smoothstep(.62, .76, edgeV * (.2 + wear * .34) + (n1 * .5 + n2 * .5 - .5) * 1.35 + (n0 - .5) * .8) * edgeV; ch = clamp(ch, 0., 1.);
      col = mix(col, vec3(.13, .115, .10), ch * .85); metal = mix(metal, .5, ch); rough = mix(rough, .5, ch); h -= ch * .00005;
      float sc = smoothstep(.89, .97, streak(pp, normalize(vec3(.1, .3, .94)), normalize(vec3(.1, .94, -.3)), vec3(1., 0., 0.), 36., 900.)) * smoothstep(.5, .75, n0); col = mix(col, col * .7 + .03, sc * .5); rough += sc * .15;
    } else if (pat < 15.5) {                       // satin ribbon: fine ribs and a soft sheen at grazing angles
      float q = dot(pp, vec3(.41, .33, .85)) / .0006, fade = 1. - smoothstep(.3, .9, fwidth(q)); h = abs(fract(q) - .5) * .00005 * fade; float fr = 1. - abs(dot(normal, normalize(vViewPosition)));
      col = col * (.72 + .3 * n0 + .9 * fr * fr) + vec3(.06, .02, .02) * fr * fr;
    } else if (pat > 16.5) {                       // glowing sight insert, kept just below what the picture lets bloom
      totalEmissiveRadiance += col * .85; metal = 0.;
    } else {                                       // knitted wool with a woven-in pattern: stitches counted round the axis at height vEdge
      vec2 q = vec2(pp.z / .0021, atan(pp.x, pp.y - vEdge) * .021 / .0019), c = floor(q); vec2 f = fract(q) - .5; float fade = 1. - smoothstep(.3, .9, max(fwidth(q.x), min(fwidth(q.y), 1.)));
      float v = abs(f.x + (abs(f.y) - .25) * .9 * sign(f.x)); float k = 1. - smoothstep(.05, .5, abs(abs(f.y) - .24 + f.x * .22) * 1.9);
      vec2 m = vec2(mod(c.x, 12.) - 6., mod(c.y, 13.) - 6.), am = abs(m); float on = 0.;
      on = max(on, step(am.x + am.y, 1.)); on = max(on, step(abs(am.x - am.y), .5) * step(am.x, 4.) * step(1.5, am.x)); on = max(on, step(am.x, .5) * step(am.y, 5.)); on = max(on, step(am.y, .5) * step(am.x, 5.)); on = max(on, step(6., am.y) * step(.5, mod(c.x, 2.)));
      vec3 wool = mix(col, vec3(.72, .69, .62), on); col = wool * mix(.8, .5 + .7 * k, fade) * (.82 + .36 * mottled); h = k * .0006 * fade; metal = 0.;
    }
  } else if (pat > 11.5) {                         // glove: zones from one smooth value, with stitched seams between them
    float g = edgeV, w = fwidth(g) + 1e-4, le = smoothstep(.25 - w, .25 + w, g), pl = smoothstep(.72 - w, .72 + w, g);
    vec3 fn = normalize(cross(dFdx(vObj), dFdy(vObj))); vec2 q = flatUV(pp, fn) / vec2(.00115, .0014); q.x += .5 * floor(mod(q.y, 2.)); vec2 f = fract(q) - .5;
    float fade = 1. - smoothstep(.3, .9, max(fwidth(q.x), fwidth(q.y))), k = 1. - smoothstep(.1, .55, length(f * vec2(1.1, .85)));
    vec3 knit = vec3(.105, .128, .145) * mix(.84, .62 + .6 * k, fade) * (.75 + .5 * mottled); float hk = k * .0003 * fade;
    float cr = abs(nz(pp, 250.) - .5) + abs(nz(pp + 1.7, 590.) - .5) * .6, cs = smoothstep(0., .26, cr);
    vec3 lea = vec3(.150, .118, .085) * (.86 + .14 * cs + .5 * (n0 - .5)); float hl = cs * .00012 + n3 * .00004;
    vec3 plate = col * (.8 + .4 * mottled); float hp = n3 * .00004; float sc = smoothstep(.55, .85, n1 * .6 + n2 * .4) * .35; plate = mix(plate, plate * 2.2, sc);
    col = mix(mix(knit, lea, le), plate, pl); rough = mix(mix(.92, .58 + (n1 - .5) * .3, le), .5 + n1 * .15, pl); h = mix(mix(hk, hl, le), hp, pl);
    float sd = abs(g - .25), groove = 1. - smoothstep(.0, .016, sd); h -= groove * .0006; col *= 1. - groove * .55;
    float st = (1. - smoothstep(.007, .012, abs(sd - .034))) * step(.38, fract((pp.x * .6 + pp.y * .35 + pp.z) * 300.)) * step(g, .6); col = mix(col, vec3(.30, .27, .21), st * .75 * fade); h += st * .0003;
    float rim = 1. - smoothstep(0., .05, abs(g - .70)); col *= 1. - rim * .45; h -= rim * .0003;
    col *= .35 + .65 * vM.x; ao *= .3 + .7 * vM.x; metal = 0.;
  } else {                                         // nylon webbing
    float q = pp.z / .0016; float f = abs(fract(q) - .5); h = f * .0005 * (1. - smoothstep(.3, .9, fwidth(q))); col *= .75 + .5 * f;
  }
  #ifdef USE_MAP                                   // markings: worn and scratched like the gun under them. Metal is let into a cut groove, paint lies thin on top
    float al = diffuseColor.a, leaf = n1 * .40 + n2 * .38 + n3 * .22, sq = max(streak(pp, normalize(vec3(.1, .35, .93)), normalize(vec3(.1, .93, -.35)), vec3(1., 0., 0.), 36., 1500.), streak(pp + 3., normalize(vec3(.1, -.75, .66)), normalize(vec3(.1, .66, .75)), vec3(1., 0., 0.), 60., 1700.));
    float cutS = smoothstep(.70, .78, sq) * smoothstep(.42, .62, n0);
    if (metal > .5) {
      float shade = texture2D(map, vMapUv + vec2(0., 1.6) / vec2(textureSize(map, 0))).a, lit = texture2D(map, vMapUv - vec2(0., 1.6) / vec2(textureSize(map, 0))).a, lost = smoothstep(.36, .29, leaf);
      col = mix(col * (.62 + .76 * leaf), col * vec3(.34, .27, .20), smoothstep(.56, .70, n1 * .6 + n0 * .4) * .75); col *= mix(.38, 1., shade); col += col * (1. - lit) * .7; rough = rough + (n2 - .5) * .30; h -= al * .00016; diffuseColor.a *= 1. - max(lost * .80, cutS * .7);
    } else { col *= .74 + .5 * leaf; diffuseColor.a *= (1. - smoothstep(.36, .29, leaf) * .7) * (1. - cutS * .7); }
  #endif
  #if defined(GUN_VOLUME) || defined(GUN_BAKE)     // dust and oil settle in the corners
    float grime = smoothstep(.62, .18, ao) * (.35 + .5 * n1); col = mix(col, col * .45 + vec3(.012, .0095, .007), grime * .6); rough = mix(rough, min(1., rough + .25), grime);
  #endif
  diffuseColor.rgb = col; roughnessFactor = clamp(rough, .12, 1.); metalnessFactor = clamp(metal, 0., 1.);
  normal = bump(normal, h);
`
const FRAG_AO = /* glsl */`
  #if defined(GUN_VOLUME) || defined(GUN_BAKE)
    float so = clamp(pow(clamp(dot(baseN, normalize(vViewPosition)), 0., 1.) + ao, exp2(-16. * roughnessFactor - 1.)) - 1. + ao, 0., 1.);
    reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= mix(so, ao, .5);
  #endif
`
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= uSun;
		#ifdef GUN_VOLUME
		directLight.color *= dot(geometryNormal, directLight.direction) > 0. ? gunShadow(directLight.direction) : 0.;
		#endif`)
  .replace('getSunLightInfo( sunLight, directLight );', `getSunLightInfo( sunLight, directLight ); directLight.color *= uSun;
		#ifdef GUN_VOLUME
		directLight.color *= dot(geometryNormal, directLight.direction) > 0. ? gunShadow(directLight.direction) : 0.;
		#endif`)

/** volume: uniforms from buildVolume (view guns and hands). map: marking atlas. baked: { color, orm, normal } maps from Blender. */
export function uberMaterial({ volume = null, map = null, baked = null, side = THREE.FrontSide } = {}) {
  const skin = baked?.color && baked.orm ? baked : null
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side })
  if (map) Object.assign(m, { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  m.defines = { ...(m.defines || {}), ...(volume ? { GUN_VOLUME: 1 } : {}), ...(baked ? { GUN_BAKE: 1 } : {}), ...(skin ? { GUN_SKIN: 1 } : {}) }
  if (baked) m.normalMap = baked.normal
  m.userData.volume = volume
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tNoise = { value: noiseTexture() }; sh.uniforms.uSun = volume ? SUN : { value: 1 }
    if (skin) { sh.uniforms.tColor = { value: skin.color }; sh.uniforms.tOrm = { value: skin.orm } } else if (baked) sh.uniforms.tMask = { value: baked.mask }
    if (m.userData.volume) Object.assign(sh.uniforms, m.userData.volume)
    sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <project_vertex>', `vM = aMat; vEdge = aEdge; vObj = position;
      #ifdef GUN_VOLUME
        vec4 gunP = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
        gunP = instanceMatrix * gunP;
        #endif
        vGunP = (uGunInv * (modelMatrix * gunP)).xyz;
      #endif
      #include <project_vertex>`)
    let f = sh.fragmentShader
    f = f.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\nfloat faceDirection = 1.;\n' + FRAG_HEAD)
    f = f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection =', 'faceDirection ='))
    f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (skin ? FRAG_SKIN : FRAG_BODY))
    f = f.replace('#include <lights_fragment_begin>', LIGHTS)
    if (skin) f = f.replace('#include <lights_fragment_maps>', MIRROR.replace('GLOW', '.55'))
    f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + FRAG_AO)
    sh.fragmentShader = f
  }
  m.customProgramCacheKey = () => `gun${volume ? 'V' : ''}${map ? 'M' : ''}${baked ? 'B' : ''}${skin ? 'S' : ''}`
  return m
}

/** Packs marking drawings into one canvas atlas and returns { texture, geometry }. */
export function buildDecals(list, px = 6500) {
  const W = 1024, pad = 6
  let x = pad, y = pad, row = 0
  const items = [...list].map((d) => ({ d, w: Math.min(W - 2 * pad, Math.ceil(d.w * px)), h: Math.ceil(d.h * px) })).sort((a, b) => b.h - a.h)
  for (const i of items) { if (x + i.w + pad > W) { x = pad; y += row + pad; row = 0 } i.x = x; i.y = y; x += i.w + pad; row = Math.max(row, i.h) }
  const H = THREE.MathUtils.ceilPowerOfTwo(y + row + pad), c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d'), P = [], N = [], U = [], C = [], M = [], I = [], E = [], v = new THREE.Vector3()
  g.clearRect(0, 0, W, H)
  for (const i of items) {
    g.save(); g.beginPath(); g.rect(i.x, i.y, i.w, i.h); g.clip(); g.translate(i.x, i.y); g.fillStyle = g.strokeStyle = '#fff'; g.textBaseline = 'middle'; i.d.draw(g, i.w, i.h); g.restore()
    const b = P.length / 3, nn = new THREE.Vector3(0, 0, 1).transformDirection(i.d.m)
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(sx * i.d.w / 2, sy * i.d.h / 2, 0.00012).applyMatrix4(i.d.m); P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z)
      U.push((i.x + (sx + 1) / 2 * i.w) / W, 1 - (i.y + (1 - sy) / 2 * i.h) / H); C.push(1, 1, 1); M.push(...(i.d.mat || [0.7, 0, 0, 10])); E.push(0)
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8
  const geometry = new THREE.BufferGeometry()
  for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3], ['aMat', M, 4], ['aEdge', E, 1]]) geometry.setAttribute(k, new THREE.Float32BufferAttribute(a, s))
  geometry.setIndex(I)
  return { texture, geometry }
}

/** Lens glass: faint tint, coating colour that shifts with angle, and a sky reflection. */
export function glassMaterial({ tint = 0x9fb8c0, coat = 0xc87a4a, opacity = 0.05 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.04, metalness: 0, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCoat = { value: new THREE.Color(coat) }
    sh.fragmentShader = 'uniform vec3 uCoat;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5);
      outgoingLight = min(outgoingLight, vec3(.9)) + uCoat * (.03 + fr * .5) * .6; diffuseColor.a = clamp(diffuseColor.a + fr * .5, 0., .85);
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'gunglass'
  return m
}

/**
 * Collimated sight picture on the lens: the mark sits at infinity, so it always shows where the bullet goes
 * (uAim, a view-space direction) no matter how the housing moves in front of the eye.
 */
export function reticleMaterial(kind = 0, color = [2, 0, 0.05]) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
    uniforms: { uAim: { value: new THREE.Vector3(0, 0, -1) }, uCol: { value: new THREE.Vector3(...color) }, uOn: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */`
      varying vec3 vP; uniform vec3 uAim, uCol; uniform float uOn;
      void main(){
        vec3 d = normalize(vP), x = normalize(cross(uAim, vec3(0., 1., 0.))), y = cross(x, uAim);
        vec2 p = vec2(dot(d, x), dot(d, y)) / max(.2, dot(d, uAim)); float r = length(p), w = fwidth(r) * .8 + 1e-5;
        float a = 1. - smoothstep(${kind === 1 ? '.003' : '.0042'} - w, ${kind === 1 ? '.003' : '.0042'} + w, r);
        a += .05 * exp(-r * 300.);
        ${kind === 1 ? `float ring = 1. - smoothstep(.0013, .0013 + w * 1.2, abs(r - .0265)); vec2 q = abs(p);
        float gap = smoothstep(.0045, .006, min(q.x, q.y)); a = max(a, ring * mix(.75, 1., gap));
        float tick = (1. - smoothstep(.0012, .0012 + w * 1.2, min(q.x, q.y))) * step(.0265, r) * step(r, .0325); a = max(a, tick);` : ''}
        gl_FragColor = vec4(uCol * min(a, 1.) * uOn, min(1., a) * uOn);
      }`,
  })
}

/** Golden-hour surroundings for reflections when the level supplies none. */
/**
 * The back glass of a scope you look through. uA 0: dark coated glass. uA 1: the picture of the world behind it, with a thin cross, a glowing dot
 * and the dark edge that slides in when the eye is not quite behind it. Goes with scopeHole(), which keeps the inside of the gun out of the picture.
 */
export function tubeMaterial(centre) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uAim: { value: new THREE.Vector3(0, 0, -1) }, uA: { value: 0 }, uC: { value: centre }, uR: { value: 1 } },
    vertexShader: 'varying vec3 vP; varying vec2 vQ; varying vec2 vOff; uniform vec3 uC; uniform float uR; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.), c = modelViewMatrix * vec4(uC, 1.); vP = p.xyz; vQ = (position.xy - uC.xy) / uR; vOff = c.xy / -c.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: /* glsl */`
      varying vec3 vP; varying vec2 vQ, vOff; uniform vec3 uAim; uniform float uA;
      float line(float d, float w){ float a = fwidth(d) * .8; return 1. - smoothstep(w - a, w + a, abs(d)); }
      void main(){
        vec3 d = normalize(vP), x = normalize(cross(uAim, vec3(0., 1., 0.))), y = cross(x, uAim);
        vec2 p = vec2(dot(d, x), dot(d, y)) / max(.2, dot(d, uAim)), a = abs(p); float r = length(p), q = length(vQ);
        float ink = max(line(p.y, .0008) * step(.016, a.x), line(p.x, .0008) * step(.016, a.y) * step(p.y, 0.));
        ink = max(ink, line(p.y, .0032) * step(.125, a.x)); ink = max(ink, line(p.x, .0032) * step(.125, -p.y));
        for (float i = 1.; i < 4.; i++) ink = max(ink, line(p.y + i * .03, .0008) * step(a.x, .016 - i * .003));
        float w = fwidth(r), dot1 = 1. - smoothstep(.0034 - w, .0034 + w, r), glow = .06 * exp(-r * 220.);
        // the picture is a round spot that moves the other way when the eye is off its line
        float s = length(vQ * 1. + vOff * 5.), edge = smoothstep(.80, 1.02, s), rim = smoothstep(.93, 1., q);
        float dark = max(edge * edge, rim), al = max(dark, ink * .94);
        vec3 col = vec3(.0025, .003, .004) * al + vec3(.05, .06, .08) * rim * (1. - rim) * 1.2;
        float red = min(1., dot1 + glow) * (1. - dark); col = col * (1. - dot1) + vec3(3.2, .12, .08) * red; al = max(al, red);
        vec2 h = vQ - vec2(-.35, .4); vec3 glass = vec3(.006, .010, .016) + vec3(.10, .035, .05) * pow(q, 3.) + vec3(.09, .11, .15) * smoothstep(.55, .0, length(h * vec2(1., 1.7)));
        gl_FragColor = mix(vec4(glass, .97), vec4(col, al), uA);
      }`,
  })
}
/** Written first and only into the depth: whatever of the gun lies behind this disc is not drawn, so the world shows through. */
export const scopeHole = () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true })
export function buildEnvironment(renderer, sunDir) {
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 48, 32)
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { sun: { value: sunDir.clone().normalize() } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      varying vec3 d; uniform vec3 sun;
      void main(){
        vec3 v = normalize(d); float y = v.y, s = max(0., dot(v, sun)), az = max(0., dot(normalize(v.xz + 1e-5), normalize(sun.xz + 1e-5)));
        vec3 sky = mix(mix(vec3(.62, .55, .52), vec3(1.35, .98, .66), pow(az, 2.)), vec3(.26, .32, .41), smoothstep(-.02, .55, y));
        sky += vec3(2.6, 1.5, .7) * pow(s, 24.) + vec3(28., 17., 8.) * pow(s, 700.);
        float blocks = step(fract(sin(floor(atan(v.z, v.x) * 7.) * 91.7) * 437.5) * .22, y + .02);
        vec3 col = mix(vec3(.07, .065, .07) + vec3(.10, .06, .03) * az, sky, max(blocks, step(.2, y)));
        col = mix(vec3(.13, .115, .10) * (.6 + .7 * az), col, smoothstep(-.03, .0, y));
        gl_FragColor = vec4(col, 1.);
      }`,
  })
  s.add(new THREE.Mesh(geo, m))
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.01, 0.1, 50).texture
  geo.dispose(); m.dispose(); p.dispose()
  return t
}
