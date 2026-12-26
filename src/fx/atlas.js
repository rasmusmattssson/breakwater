import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { createRng } from '../core/rng.js'

// Every sprite is computed on the GPU when the game loads.
//
// volume atlas (8 x 8 tiles): ray-marched clouds with the light from six directions baked per pixel,
//   so a puff is shaded by the real sun, sky and nearby fire instead of looking like a flat picture.
//   tiles 0..47   one explosion ball from white hot to smoke, played as a film
//   tiles 48..55  thick billowing smoke      tiles 56..63  thin dust and wisps
//   A = light from right, left, above, opacity     B = light from below, front, behind, heat
// glyph atlas (4 x 4): flashes, sparks, rings, droplets
// decal atlas (4 x 4): bullet holes and scorch marks, colour + normal
export const FIRE_FRAMES = 48
export const TILE = { smoke: 48, smokeN: 8, dust: 56, dustN: 8 }
export const GLYPH = { glow: 0, spark: 1, star: 2, starN: 4, jet: 6, ring: 7, ripple: 8, spray: 9, dot: 10, tracer: 11, brake: 12, glint: 13, crown: 14, streak: 15 }
export const DECAL = { concrete: 0, metal: 2, wood: 4, dirt: 6, glass: 7, scorch: 8, sandbag: 10, chip: 11, snow: 12, boot: 13, furrow: 14 }

/** Tileable 3D noise: R = smooth, G = billows (round cells). */
function noiseVolume(rng) {
  const N = 64, C = 8, out = new Uint8Array(N * N * N * 2)
  const lat = new Float32Array(C * C * C), pts = new Float32Array(C * C * C * 3)
  for (let i = 0; i < lat.length; i++) { lat[i] = rng(); pts[i * 3] = rng(); pts[i * 3 + 1] = rng(); pts[i * 3 + 2] = rng() }
  const id = (x, y, z) => (x & 7) + (y & 7) * C + (z & 7) * C * C
  const s = (t) => t * t * t * (t * (t * 6 - 15) + 10), S = C / N
  let o = 0
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x * S, fy = y * S, fz = z * S, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz)
    const ux = s(fx - ix), uy = s(fy - iy), uz = s(fz - iz)
    const L = (a, b, t) => a + (b - a) * t
    const v = L(L(L(lat[id(ix, iy, iz)], lat[id(ix + 1, iy, iz)], ux), L(lat[id(ix, iy + 1, iz)], lat[id(ix + 1, iy + 1, iz)], ux), uy),
      L(L(lat[id(ix, iy, iz + 1)], lat[id(ix + 1, iy, iz + 1)], ux), L(lat[id(ix, iy + 1, iz + 1)], lat[id(ix + 1, iy + 1, iz + 1)], ux), uy), uz)
    let m = 9
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const k = id(ix + a, iy + b, iz + c) * 3
      const dx = ix + a + pts[k] - fx, dy = iy + b + pts[k + 1] - fy, dz = iz + c + pts[k + 2] - fz
      const d = dx * dx + dy * dy + dz * dz
      if (d < m) m = d
    }
    out[o++] = v * 255; out[o++] = Math.max(0, 1 - Math.sqrt(m)) * 255
  }
  const t = new THREE.Data3DTexture(out, N, N, N)
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.unpackAlignment = 1; t.needsUpdate = true
  return t
}

const VERT = /* glsl */`out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
const HEAD = /* glsl */`precision highp float; precision highp sampler3D; in vec2 vUv;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
uniform sampler3D tN; uniform float tile;
float sm(vec3 p){ return texture(tN, p / 8.).r; }   // about one feature per unit
float bl(vec3 p){ return texture(tN, p / 8.).g; }
float fbm(vec3 p){ return sm(p) * .5 + sm(p * 2.03 + 3.1) * .27 + sm(p * 4.1 + 7.7) * .15 + sm(p * 8.3 + 1.3) * .08; }
float billow(vec3 p){ return bl(p) * .55 + bl(p * 2.1 + 5.2) * .29 + bl(p * 4.3 + 1.7) * .16; }
float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
`
const VOLUME = HEAD + /* glsl */`
vec3 seed; float tau, kind;            // kind 0 = explosion, 1 = smoke, 2 = dust
float R, amp, freq, gain;
float dens(vec3 p, bool fine){
  float r = length(p * vec3(1., kind == 2. ? 1.15 : 1., 1.));
  if (r > .97) return 0.;
  vec3 q = p * freq; float n;
  if (kind == 0.) { q = p / R * freq * .62; q.y -= tau * 1.5; q -= normalize(p + 1e-4) * tau * .9; n = fine ? billow(q + seed) * .75 + fbm(q * 1.3 + seed) * .35 : bl(q + seed) * .8 + .12; }
  else if (kind == 1.) n = fine ? billow(q + seed) * .8 + fbm(q * .8 + seed) * .3 : bl(q + seed) * .8 + .14;
  else { vec3 w = vec3(sm(q * .7 + seed), sm(q * .7 + seed + 4.), sm(q * .7 + seed + 9.)) - .5; n = fine ? fbm(q + seed + w * 2.2) * 1.15 : sm(q + seed + w * 2.2); }
  if (kind < 2.) n += (sm(p * 1.9 + seed * 1.7) - .5) * (kind == 0. ? .55 * smoothstep(.05, .5, tau) : .5);
  float d = (R - r) + (n - .5) * amp;
  float edge = smoothstep(.97, .78, r);
  return clamp(d * gain, 0., 1.) * edge;
}
float shade(vec3 p, vec3 d, float k){ float s = 0.; for (int i = 1; i <= 5; i++) s += dens(p + d * .085 * float(i), i < 3); return exp(-s * k); }
void main(){
  vec2 uv = vUv * 2. - 1.;
  float s = tile; seed = vec3(hash(s), hash(s + 9.), hash(s + 21.)) * 8.;
  float sigma, kl;
  if (tile < ${FIRE_FRAMES}.) { kind = 0.; tau = tile / ${FIRE_FRAMES - 1}.; seed = vec3(2.3, 5.1, 1.7); R = mix(.3, .64, 1. - exp(-tau * 5.)) ; amp = mix(.35, .75, tau); freq = 3.4; gain = mix(9., 3.2, tau); sigma = mix(20., 9., tau); kl = .95; }
  else if (tile < ${TILE.dust}.) { kind = 1.; R = .5; amp = .8; freq = 3. + hash(s + 3.) * 1.1; gain = 4.; sigma = 13.; kl = .95; }
  else { kind = 2.; R = .36; amp = 1.45; freq = 2.1 + hash(s + 3.) * 1.3; gain = 1.5; sigma = 4.; kl = .6; }
  if (dot(uv, uv) > .97) { o0 = vec4(0.); o1 = vec4(0.); return; }
  const int N = 44; float dz = 1.9 / float(N);
  float T = 1.; vec3 a = vec3(0.), b = vec3(0.); float heat = 0.;
  float jit = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
  for (int i = 0; i < N; i++) {
    vec3 p = vec3(uv, .95 - (float(i) + jit) * dz);
    float d = dens(p, true);
    if (d < .004) continue;
    float al = 1. - exp(-d * sigma * dz), w = T * al;
    a += w * vec3(shade(p, vec3(1,0,0), kl), shade(p, vec3(-1,0,0), kl), shade(p, vec3(0,1,0), kl));
    b += w * vec3(shade(p, vec3(0,-1,0), kl), shade(p, vec3(0,0,1), kl), shade(p, vec3(0,0,-1), kl));
    if (kind == 0.) {
      // the inside is hot, cracks between the billows show it; everything cools with time
      vec3 q = p / R * 2.2 + seed.zxy; q.y -= tau * 1.7;
      float core = 1. - length(p) / (R * 1.15), v = fbm(q * 1.5);
      float h = clamp(1.55 - tau * 2.3 + core * .75 + (v - .5) * mix(.7, 2.3, smoothstep(0., .4, tau)) - (1. - d) * .15, 0., 1.);
      heat += w * h * h;
    }
    T *= 1. - al; if (T < .01) break;
  }
  float A = 1. - T;
  o0 = vec4(a / max(A, 1e-3), A); o1 = vec4(b / max(A, 1e-3), heat);
}`

const GLYPHS = HEAD + /* glsl */`
#define PI 3.14159265
float line(vec2 p, float w, float l){ return exp(-p.y * p.y / (w * w)) * smoothstep(l, l * .55, abs(p.x)); }
void main(){
  vec2 p = vUv * 2. - 1.; float r = length(p), a = atan(p.y, p.x), v = 0., e = smoothstep(1., .82, r), s = tile * 3.7;
  if (tile < .5) v = (exp(-r * r * 26.) * .55 + .045 / (r * r * 5. + .06) * .55) * smoothstep(1., .25, r);                  // glow
  else if (tile < 1.5) { float x = p.x * .5 + .5; v = exp(-p.y * p.y / (.012 + .05 * x)) * smoothstep(0., .75, x) * smoothstep(1., .9, x); v *= .35 + .65 * x; }  // spark, bright head at +x
  else if (tile < 5.5) {                                                                                               // muzzle flash from behind or in front
    float n = 4. + floor(hash(s) * 3.), m = 0.;
    for (float i = 0.; i < 8.; i++) { if (i > n + 1.) break; float th = (i + hash(s + i) * .75) / (n + 2.) * 2. * PI, d = cos(a - th), len = .42 + .56 * pow(hash(s + i * 2.3 + 1.), .8);
      float wd = .07 + .13 * hash(s + i * 5.1); float x = dot(p, vec2(cos(th), sin(th))), y = dot(p, vec2(-sin(th), cos(th)));
      float wob = (fbm(vec3(p * 5. + i, s)) - .5) * .22; y += wob * x * 1.4;
      m = max(m, exp(-y * y / pow(wd * (1. - x / len * .85) + .012, 2.)) * smoothstep(len, len * .15, x + wob) * step(0., x)); }
    float core = exp(-r * r * 34.) + .22 * exp(-r * r * 9.); float t = fbm(vec3(p * 4.5, s + 2.));
    v = clamp(max(m * (.55 + t * .7), core * 1.1) , 0., 1.) * e; }
  else if (tile < 6.5) { float x = p.x * .5 + .5, t = fbm(vec3(x * 3.2, p.y * 3., 3.)); float w = (.1 + .34 * smoothstep(0., .4, x)) * (1. - x * .72); float y = p.y + (t - .5) * .5 * x;   // flame along +x
    v = exp(-y * y / (w * w)) * smoothstep(1., .25, x + (t - .5) * .5) * smoothstep(0., .06, x) * (.65 + t * .6); }
  else if (tile < 7.5) { float n = fbm(vec3(cos(a) * 2.2, sin(a) * 2.2, 5.)); float q = r - .86 - (n - .5) * .05; v = exp(-q * q * 1700.) + .32 * smoothstep(.35, .86, r) * smoothstep(.9, .84, r) * (.6 + n); v *= smoothstep(1., .95, r); }   // shock front
  else if (tile < 8.5) { for (float i = 0.; i < 3.; i++) { float q = r - .9 + i * .24; v += exp(-q * q * (700. - i * 120.)) * (1. - i * .3); } v *= .6 + .6 * fbm(vec3(cos(a) * 2., sin(a) * 2., 1.)); v *= e * 1.2; }   // ripples
  else if (tile < 9.5) { for (float i = 0.; i < 46.; i++) { vec2 c = vec2(hash(i + 1.) - .5, hash(i + 77.)) * vec2(1.1, 1.75) - vec2(0., .88); c.x *= .35 + (c.y + .9) * .55; float z = .012 + .034 * hash(i * 3.); vec2 q = (p - c) * vec2(1., .55); v = max(v, smoothstep(z, z * .4, length(q)) * (.4 + .6 * hash(i * 7.))); }
    v = max(v, .5 * smoothstep(.5, 0., abs(p.x) / (.4 + p.y * .3)) * smoothstep(-1., -.7, p.y) * smoothstep(.5, -.6, p.y) * fbm(vec3(p * vec2(9., 4.), 2.)) * 1.6); }   // droplets thrown upwards
  else if (tile < 10.5) v = smoothstep(.95, .1, r);
  else if (tile < 11.5) { float x = p.x * .5 + .5; v = (exp(-p.y * p.y * 90.) + .22 * exp(-p.y * p.y * 9.)) * pow(x, 1.6) * smoothstep(1., .955, x); }   // tracer, head at +x
  else if (tile < 12.5) { float t = fbm(vec3(p * 3.4, 8.)); float x = abs(p.x); float y = p.y + (t - .5) * .32 * x + x * x * .18; float w = .05 + .3 * x * (1. - x); v = exp(-y * y / (w * w)) * smoothstep(1., .2, x) * (.6 + t * .7); v = max(v, exp(-r * r * 16.)); }   // side blasts of a muzzle brake
  else if (tile < 13.5) v = clamp(exp(-abs(p.x) * 7.) * exp(-abs(p.y) * 46.) + exp(-abs(p.y) * 7.) * exp(-abs(p.x) * 46.) + exp(-r * r * 60.), 0., 1.) * e;   // glint
  else if (tile < 14.5) { float n = fbm(vec3(a * 5., 1., 4.)); float q = r - .62 - n * .25; v = smoothstep(.16, 0., abs(q)) * (.4 + n) * e; for (float i = 0.; i < 26.; i++) { float th = hash(i) * 6.28, d = .7 + .25 * hash(i + 40.); v = max(v, smoothstep(.04, .01, length(p - d * vec2(cos(th), sin(th))))); } }   // splash crown from above
  else { float x = p.x * .5 + .5; float n = fbm(vec3(x * 9., p.y * 1.4, 2.)); float y = p.y + (n - .5) * .7; v = exp(-y * y * 9.) * smoothstep(0., .1, x) * smoothstep(1., .8, x) * (.35 + n); }   // thin smoke line
  o0 = vec4(sqrt(clamp(v, 0., 1.))); o1 = vec4(0.);   // stored as a root: no banding in the soft tails
}`

const DECALS = HEAD + /* glsl */`
#define PI 3.14159265
vec4 col; float H; float rough, metal;
// height and colour of one mark; height is differentiated below to get the normal
float mark(vec2 p, bool shadeIt){
  float r = length(p), a = atan(p.y, p.x), s = tile * 5.3; vec2 ca = vec2(cos(a), sin(a));
  float brk = fbm(vec3(p * 3.6, s + 4.)) - .5 + (bl(vec3(p * 7., s + 8.)) - .45) * .22, n = fbm(vec3(p * 5., s)), ang = fbm(vec3(ca * 1.9, s + 2.)), ang2 = fbm(vec3(ca * 6., s + 5.)), h = 0.;
  col = vec4(0.); rough = .95; metal = 0.;
  if (tile < 1.5) {                                                   // concrete: broken crater, pale fresh material, dark hole
    float R = .36 + (ang - .5) * .3, rr = (r + brk * .42) / R;
    h = -smoothstep(1.05, .2, rr) * .9 + (billow(vec3(p * 4., s)) - .4) * .35 * smoothstep(1.1, .7, rr) - smoothstep(.3, .12, r / .34) * .7;
    float cr = 0.; for (float i = 0.; i < 4.; i++) { float th = (i + hash(s + i)) * 1.57, w = fbm(vec3(r * 4., i, s)) - .5; float d = abs(sin(a - th - w * .8)) * r; cr = max(cr, smoothstep(.014, .004, d) * step(0., cos(a - th)) * smoothstep(.85, .4, r)); }
    float hole = smoothstep(.17, .1, r + (n - .5) * .08);
    vec3 fresh = mix(vec3(.42, .4, .37), vec3(.66, .63, .58), billow(vec3(p * 7., s)));
    col.rgb = mix(fresh, vec3(.012), hole); col.rgb = mix(col.rgb, col.rgb * .55, smoothstep(.55, .2, rr) * (1. - hole));
    float in_ = smoothstep(1.06, .96, rr); float dust = smoothstep(1., .3, r) * .4 * (n + .3);
    col.a = max(in_, max(cr * .8, hole)); if (in_ < .5) col.rgb = mix(col.rgb, cr > .3 ? vec3(.05) : vec3(.55, .52, .47), 1. - in_); col.a = max(col.a, dust * smoothstep(1., .6, r));
  } else if (tile < 3.5) {                                            // metal: punched hole, bare rim, burnt halo
    float R = .2 + (ang2 - .5) * .05; float rim = smoothstep(.13, .03, abs(r - R - .045));
    h = rim * .9 - smoothstep(R + .02, R - .05, r) * 1.4 + smoothstep(.75, .25, r) * -.25;
    float chip = smoothstep(.44 + (ang - .5) * .5, .36 + (ang - .5) * .5, r); float hole = smoothstep(R, R - .035, r);
    col.rgb = mix(vec3(.05, .045, .04), vec3(.62, .6, .57), chip); col.rgb = mix(col.rgb, vec3(.9, .86, .8), rim * .6); col.rgb = mix(col.rgb, vec3(.004), hole);
    col.a = max(max(chip, hole), smoothstep(.95, .3, r) * .5 * (.4 + n)); metal = chip * (1. - hole) * .85; rough = mix(.9, .34, chip * (1. - hole)); 
  } else if (tile < 5.5) {                                            // wood: hole with fibres torn along the grain (x)
    vec2 q = p * vec2(.62, 1.7); float g = fbm(vec3(p.x * 2., p.y * 16., s)); float R = .3 + (ang2 - .5) * .3 + (g - .5) * .5; float rr = length(q) / max(R, .1);
    float hole = smoothstep(.2, .13, length(p * vec2(.85, 1.15)) + (g - .5) * .09);
    h = -smoothstep(1., .2, rr) * .7 + (g - .5) * 1.1 * smoothstep(1.1, .8, rr) - hole;
    col.rgb = mix(mix(vec3(.34, .21, .11), vec3(.72, .53, .33), g), vec3(.012, .008, .005), hole); col.rgb *= mix(1., .55, smoothstep(.7, .2, rr)); col.a = max(smoothstep(1.05, .92, rr), hole);
  } else if (tile < 6.5) {                                            // dirt: small pit
    float R = .55 + (ang - .5) * .3, rr = (r + brk * .4) / R; h = -smoothstep(.9, 0., rr) * 1.1 + smoothstep(.35, 0., abs(rr - .95)) * .5 + (n - .5) * .5;
    col.rgb = mix(vec3(.075, .055, .038), vec3(.2, .155, .11), smoothstep(.3, 1., rr) * n * 1.7); col.a = smoothstep(1.15, .75, rr) * .9;
  } else if (tile < 7.5) {                                            // glass: star of cracks and a frosted centre
    float c = 0.; for (float i = 0.; i < 13.; i++) { float th = (i + hash(i + 3.) * .8) / 13. * 2. * PI, len = .35 + .62 * hash(i + 9.), w = (fbm(vec3(r * 3., i * 3., 1.)) - .5) * .5; float d = abs(sin(a - th - w)) * r; c = max(c, smoothstep(.013, .002, d) * step(0., cos(a - th)) * smoothstep(len, len * .6, r)); }
    for (float i = 1.; i < 4.; i++) { float R = i * .19 + (fbm(vec3(floor(a * 13. / 6.283) , i, 3.)) - .5) * .12; c = max(c, smoothstep(.014, .003, abs(r - R)) * step(.45, hash(floor(a * 13. / 6.283) + i * 17.))); }
    float hole = smoothstep(.075, .055, r + (ang2 - .5) * .05), fr = smoothstep(.24, .06, r) * .75;
    h = c; col.rgb = mix(vec3(.82, .9, .93), vec3(.02), hole); col.a = max(max(c * .85, fr * (.4 + n)), hole); rough = .25;
  } else if (tile < 9.5) {                                            // scorch: soot thrown outwards
    float ray = fbm(vec3(ca * 1.7, s)), ray2 = fbm(vec3(ca * 5., s + 3. + r * .5)), ash = fbm(vec3(p * 9., s)), lump = fbm(vec3(p * 3.2, s + 6.)), wide = fbm(vec3(p * 1.9, s + 9.));
    float rr = r + (lump - .5) * .34 + (wide - .5) * .4 - (ray - .5) * .34 - (ray2 - .5) * .22 * smoothstep(.1, .5, r);   // blotchy cloud of soot, only slightly thrown outwards
    float pit = smoothstep(.25, .08, r + (lump - .5) * .2);
    h = -pit * 1.3 + (billow(vec3(p * 6., s)) - .4) * .5 * smoothstep(.5, .15, r) + (n - .5) * .3;
    col.rgb = mix(vec3(.013, .012, .011), vec3(.07, .06, .05), smoothstep(.12, .75, rr) * (.4 + ash)); col.rgb = mix(col.rgb, vec3(.14, .13, .115) * (ash + .35), pit * smoothstep(.42, .6, lump));
    float soot = smoothstep(.62, .16, rr), halo = smoothstep(.98, .3, rr) * .34;                                          // dense heart, thin veil around it
    col.a = min(max(soot * (.62 + ash * .6), halo * (.35 + ash * 1.1)), .95) * smoothstep(1., .72, r);
  } else if (tile < 10.5) {                                           // sandbag: torn cloth, spilled sand
    float R = .3 + (ang - .5) * .2, rr = (r + brk * .35) / R; h = -smoothstep(1., .2, rr) + (n - .5) * .6; col.rgb = mix(vec3(.62, .5, .33), vec3(.03, .022, .014), smoothstep(.75, .3, rr)); col.a = max(smoothstep(1.1, .9, rr), smoothstep(.9, .3, r) * .4 * n);
  } else if (tile > 11.5 && tile < 12.5) {                            // snow: soft pit with a raised rim and blue shade inside
    float R = .52 + (ang - .5) * .3, rr = (r + brk * .3) / R; h = -smoothstep(.95, 0., rr) * 1.5 + smoothstep(.4, 0., abs(rr - 1.05)) * .5 + (n - .5) * .3;
    col.rgb = mix(vec3(.17, .21, .30), vec3(.62, .68, .78), smoothstep(.1, 1., rr)); col.a = smoothstep(1.35, .8, rr) * .85;
  } else if (tile > 13.5) {                                           // a piece of the track of somebody who crawls, along +y: a shallow trough with the snow pushed out to both sides, longer pieces laid over each other
    float x = p.x + (fbm(vec3(p.y * 1.3, s, 2.)) - .5) * .22, d = abs(x) + brk * .10, in_ = smoothstep(.60, .44, d), rim = smoothstep(.17, 0., abs(d - .68)), drag = fbm(vec3(p.x * 8., p.y * 1.1, s + 3.)), end = smoothstep(1., .45, abs(p.y));
    h = (-in_ * (.75 + drag * .5) + rim * (.45 + n * .5)) * end; col.rgb = mix(vec3(.62, .68, .78), mix(vec3(.27, .32, .42), vec3(.47, .53, .64), drag), in_); col.a = max(in_ * .74, rim * .42 * (.5 + n)) * end;
  } else if (tile > 12.5) {                                           // boot print, toe along +y: sole, gap, heel, with ribs
    vec2 q = p; q.x += q.y * .06; float sole = length(vec2(q.x * 2.35, (q.y - .30) * 1.42)) - .78 + (brk) * .10, heel = length(vec2(q.x * 2.7, (q.y + .62) * 2.7)) - .72 + brk * .10, d = min(sole, heel), in_ = smoothstep(.05, -.05, d), rib = smoothstep(.3, .7, abs(fract(q.y * 4.6) - .5) * 2.);
    h = -in_ * (.9 + rib * .5) + smoothstep(.2, 0., abs(d - .1)) * .35; col.rgb = mix(vec3(.60, .66, .76), mix(vec3(.16, .20, .28), vec3(.27, .32, .41), rib), in_); col.a = max(in_ * .82, smoothstep(.2, .04, d) * .3);
  } else {                                                            // small chip
    float R = .42 + (ang - .5) * .3, rr = (r + brk * .5) / R; h = -smoothstep(1., .2, rr); col.rgb = vec3(.55, .52, .48) * (.6 + n * .6); col.a = smoothstep(1.02, .9, rr) * .8; }
  col.a *= smoothstep(1., .9, r);
  return h;
}
void main(){
  vec2 p = (vUv * 2. - 1.) * 1.02; const float e = .012;
  float hx = mark(p + vec2(e, 0.), false), hy = mark(p + vec2(0., e), false), h = mark(p, true);
  vec3 n = normalize(vec3(-(hx - h) / e * .13, -(hy - h) / e * .13, 1.));
  o0 = vec4(sqrt(clamp(col.rgb, 0., 1.)), col.a); o1 = vec4(n.xy * .5 + .5, rough, metal);
}`

export function bakeAtlases(renderer) {
  const noise = noiseVolume(createRng(1234))
  const old = renderer.getRenderTarget(), oldClear = renderer.getClearAlpha(), oldColor = renderer.getClearColor(new THREE.Color())
  const bake = (fragmentShader, grid, px, count, opts = {}) => {
    const rt = new THREE.WebGLRenderTarget(grid * px, grid * px, { count, depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: opts.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: !!opts.mip, anisotropy: opts.mip ? 8 : 1 })
    const frag = count === 1 ? fragmentShader.replace('layout(location = 1) out vec4 o1;', 'vec4 o1;') : fragmentShader
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms: { tN: { value: noise }, tile: { value: 0 } }, depthTest: false, depthWrite: false })
    const quad = new FullScreenQuad(mat)
    renderer.setClearColor(0, 0); rt.scissorTest = true
    for (let i = 0; i < grid * grid; i++) {
      const x = (i % grid) * px, y = Math.floor(i / grid) * px
      rt.viewport.set(x, y, px, px); rt.scissor.set(x, y, px, px)
      mat.uniforms.tile.value = i
      renderer.setRenderTarget(rt); renderer.clear(); quad.render(renderer)
    }
    mat.dispose(); quad.dispose()
    return rt
  }
  const volume = bake(VOLUME, 8, 192, 2), glyph = bake(GLYPHS, 4, 256, 1), decal = bake(DECALS, 4, 256, 2, { mip: true })
  renderer.setRenderTarget(old); renderer.setClearColor(oldColor, oldClear)
  return { noise, volA: volume.textures[0], volB: volume.textures[1], glyph: glyph.texture, decalColor: decal.textures[0], decalNormal: decal.textures[1], targets: { volume, glyph, decal } }
}
