import * as THREE from 'three'
import { createRng } from '../core/rng.js'

// The snow of the film. One material with
//   fresh  wind ripples, crust and grain, baked in Blender (blender/intro_snow.py), read at four sizes and shuffled so that it never repeats in sight
//   worn   crumbled snow where someone has crawled, walked or driven
//   tracks a map of the glade and the way to the gate: boot prints, ruts, holes under the trees where snow has dropped from the branches
// and loose lumps of snow along the furrow and the paths.
const { lerp, smoothstep: ss } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export const AREA = { x: -14, z: -64, w: 28, l: 82 } // metres covered by the track map

/** Presses shapes into flat snow. Heights in metres; the result is slope (red, green), worn (blue) and shade (alpha). */
function trackMap(seed, W = 2048, H = 4096) {
  const h = new Float32Array(W * H), worn = new Uint8Array(W * H), dirt = new Uint8Array(W * H), T = 64, tw = W / T, dirty = new Uint8Array(tw * (H / T)), sx = W / AREA.w, sz = H / AREA.l, rng = createRng(seed), R = (a, b) => a + rng() * (b - a)
  const N = 256, noise = new Float32Array(N * N); for (let i = 0; i < N * N; i++) noise[i] = rng()
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), n = (a, b) => noise[((b & 255) << 8) | (a & 255)]; return (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v }
  /** Calls f(x, z, index) for every texel within r of (x, z) and marks the tiles. */
  const area = (x, z, r, f) => {
    const x0 = Math.max(1, Math.floor((x - r - AREA.x) * sx)), x1 = Math.min(W - 2, Math.ceil((x + r - AREA.x) * sx)), z0 = Math.max(1, Math.floor((z - r - AREA.z) * sz)), z1 = Math.min(H - 2, Math.ceil((z + r - AREA.z) * sz)); if (x1 < x0 || z1 < z0) return
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) f(AREA.x + (i + 0.5) / sx - x, AREA.z + (j + 0.5) / sz - z, j * W + i)
    for (let j = (z0 - 1) >> 6; j <= (z1 + 1) >> 6; j++) for (let i = (x0 - 1) >> 6; i <= (x1 + 1) >> 6; i++) dirty[j * tw + i] = 1
  }
  const m = {
    /** A boot: heading in radians, deep in metres. The sole leaves its bars, the snow rises around it and is dragged out in front. */
    boot(x, z, a, deep = 0.075, left = 1) {
      const c = Math.cos(a), s = Math.sin(a), k = R(0.88, 1.12), seedy = rng() * 90, old = rng()
      area(x, z, 0.34, (dx, dz, i) => {
        const u = (dx * s + dz * c) * -1, v = (dx * c - dz * s) * left, rag = (vn((dx + x) * 34 + seedy, (dz + z) * 34) - 0.5) * 0.052, waist = 0.047 + 0.011 * Math.sin(u * 14 - 0.6) , q = Math.max(Math.abs(v - 0.006 * Math.sin(u * 9)) - waist, Math.abs(u) - 0.142 * k) + rag
        const inside = 1 - ss(q, -0.050, 0.022); let y = -deep * inside * (0.72 + 0.5 * vn((dx + x) * 17 + seedy, (dz + z) * 17)); if (inside > 0.8 && old > 0.7 && Math.abs(u + 0.028) > 0.018) y += 0.005 * ss(Math.sin(u * 190 + Math.abs(v) * 60), -0.2, 0.5)
        const rim = Math.exp(-((q - 0.034) ** 2) / 0.0013) * Math.max(0, 2.2 * vn((dx + x) * 23 + seedy, (dz + z) * 23) - 0.55); y += rim * 0.017; if (u > 0.14) y -= deep * 0.35 * Math.exp(-((u - 0.14) ** 2) / 0.006 - v * v / 0.002) // where the toe leaves
        h[i] = inside > 0.3 ? Math.min(h[i], 0) * 0.35 + y : h[i] + y; const w = Math.min(1, inside * 0.55 + rim * 0.9); if (w * 255 > worn[i]) worn[i] = w * 255
      })
    },
    /** Someone walks through the points; wander: how far beside the line. */
    walk(points, { step = 0.72, deep = 0.075, wander = 0.05, gait = 0.10 } = {}) {
      let left = 1, rest = R(0, step)
      for (let i = 0; i < points.length - 1; i++) { const [ax, az] = points[i], [bx, bz] = points[i + 1], L = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bx - ax), -(bz - az)); for (let d = rest; d < L; d += step * R(0.92, 1.08), left = -left) { const t = d / L; rest = 0; m.boot(lerp(ax, bx, t) + Math.cos(a) * left * gait + R(-wander, wander), lerp(az, bz, t) - Math.sin(a) * left * gait + R(-wander, wander), a + left * -0.10 + R(-0.08, 0.08), deep * R(0.75, 1.25), left) } }
    },
    /** Trodden flat: many feet, crumbs, soft edge. f(x, z) 0..1 says where. */
    tread(x, z, r, f) { area(x, z, r, (dx, dz, i) => { const k = f(dx + x, dz + z) * (0.75 + 0.5 * vn((dx + x) * 5, (dz + z) * 5)); if (k <= 0) return; const e = Math.min(1, k); h[i] = h[i] * (1 - e * 0.5) - 0.05 * e + 0.030 * e * (vn((dx + x) * 11, (dz + z) * 11) - 0.5) + 0.014 * e * (vn((dx + x) * 31, (dz + z) * 31) - 0.5); if (e * 235 > worn[i]) worn[i] = e * 235 }) },
    /** Two ruts of a tracked wagon along a line x = f(z). */
    ruts(f, z0, z1, gauge = 0.92, w = 0.19) {
      for (let j = Math.max(1, Math.floor((z0 - AREA.z) * sz)); j <= Math.min(H - 2, Math.ceil((z1 - AREA.z) * sz)); j++) {
        const z = AREA.z + (j + 0.5) / sz, cx = f(z); for (const s of [-1, 1]) { const c = cx + s * gauge, i0 = Math.floor((c - 0.5 - AREA.x) * sx), i1 = Math.ceil((c + 0.5 - AREA.x) * sx); for (let i = Math.max(1, i0); i <= Math.min(W - 2, i1); i++) { const x = AREA.x + (i + 0.5) / sx, fill = vn(x * 3.1 + 8, z * 1.3), q = Math.abs(x - c) - w + (vn(x * 9, z * 5) - 0.5) * 0.13 + (vn(x * 27, z * 27) - 0.5) * 0.05, inn = 1 - ss(q, -0.07, 0.04), o = j * W + i, rim = Math.exp(-((q - 0.06) ** 2) / 0.0022); h[o] += -0.085 * inn * (0.55 + 0.6 * fill) + 0.010 * inn * ss(fill, 0.42, 0.75) * ss(Math.sin(z * 58 + Math.abs(x - c) * 26), -0.6, 0.6) + 0.030 * inn * (vn(x * 13, z * 13) - 0.5) + 0.012 * inn * (vn(x * 34, z * 34) - 0.5) + rim * 0.045 * vn(x * 16, z * 16) ; const k = Math.min(1, inn * 0.75 + rim); if (k * 255 > worn[o]) worn[o] = k * 255 } }
        const a = ((z - AREA.z) * sz) >> 6; for (let i = 0; i < tw; i++) dirty[Math.min(H / T - 1, a) * tw + i] = 1
      }
    },
    /** Under a tree: holes from dropping snow and melt, needles and bark on the crust. */
    tree(x, z, s) {
      for (let i = 0; i < 70; i++) { const a = R(0, 6.28), r = s * (0.5 + 1.7 * Math.sqrt(rng())), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, q = 0.018 + 0.075 * rng() ** 3, d = q * R(0.35, 0.8); area(px, pz, q * 2.2, (dx, dz, k) => { const e = Math.hypot(dx, dz) / q + (vn((dx + px) * 40, (dz + pz) * 40) - 0.5) * 0.5; h[k] += -d * Math.exp(-(e ** 4)) + d * 0.28 * Math.exp(-((e - 1.25) ** 2) * 9); const w = 150 * Math.exp(-((e - 1) ** 2) * 2); if (w > worn[k]) worn[k] = w }) }
      for (let i = 0; i < 420; i++) { const a = R(0, 6.28), r = s * 2.2 * rng() ** 0.7, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, b = R(0, 6.28), L = R(0.012, 0.03), cx = Math.cos(b), cz = Math.sin(b); for (let t = 0; t <= 1; t += 0.34) { const I = Math.round((px + cx * L * t - AREA.x) * sx), J = Math.round((pz + cz * L * t - AREA.z) * sz); if (I > 0 && I < W && J > 0 && J < H) { dirt[J * W + I] = Math.min(255, dirt[J * W + I] + R(90, 230)); dirty[(J >> 6) * tw + (I >> 6)] = 1 } } }
    },
    /** A hare has passed: two small prints behind each other, two long ones side by side. */
    hare(points) { for (let i = 0; i < points.length - 1; i++) { const [ax, az] = points[i], [bx, bz] = points[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; for (let d = 0; d < L; d += R(0.7, 1.0)) for (const [f, s, r] of [[0, 0.02, 0.026], [0.13, -0.02, 0.026], [0.30, 0.06, 0.04], [0.31, -0.06, 0.04]]) { const x = ax + ux * (d + f) - uz * s, z = az + uz * (d + f) + ux * s; area(x, z, r * 3, (dx, dz, k) => { const u = (dx * ux + dz * uz) / (r * 1.7), v = (-dx * uz + dz * ux) / r, e = u * u + v * v; h[k] += -0.032 * Math.exp(-e * e) + 0.007 * Math.exp(-((e - 1.6) ** 2) * 3) }) } } },
    done() {
      const d = new Uint8Array(W * H * 4); new Uint32Array(d.buffer).fill(0xff008080)
      for (let b = 0; b < H / T; b++) for (let a = 0; a < tw; a++) { if (!dirty[b * tw + a]) continue
        for (let j = Math.max(1, b * T); j < Math.min(H - 1, b * T + T); j++) for (let i = Math.max(1, a * T); i < Math.min(W - 1, a * T + T); i++) { const o = j * W + i, gx = (h[o - 1] - h[o + 1]) * sx * 0.5, gz = (h[o - W] - h[o + W]) * sz * 0.5, l = 1 / Math.sqrt(gx * gx + gz * gz + 1), q = o * 4; d[q] = 128 + gx * l * 127; d[q + 1] = 128 + gz * l * 127; d[q + 2] = worn[o]; const deep = Math.min(1, Math.max(0, -h[o]) * 5.5); d[q + 3] = 255 * (1 - deep * 0.45) * (1 - dirt[o] / 255 * 0.8) } }
      const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t
    },
  }
  return m
}

/** Everything that has left marks before the film begins. trees: [{ x, z, s }], lane: where he crawls, x of z. */
export async function makeTracks(trees, lane, pause = () => null) {
  const m = trackMap(404), way = (z) => 0.6 + Math.sin(z * 0.11) * 1.1 + Math.sin(z * 0.043 + 1) * 1.4
  for (const t of trees) if (t.x > AREA.x - 3 && t.x < AREA.x + AREA.w + 3 && t.z > AREA.z - 3 && t.z < AREA.z + AREA.l + 3) m.tree(t.x, t.z, t.s); await pause()
  // the patrol's beat across the glade, walked many times
  const beat = (o) => Array.from({ length: 15 }, (_, i) => [-14 + i * 2, 2.1 + o + Math.sin(i * 0.8 + o * 3) * 0.35])
  m.tread(0, 2.1, 14.4, (x, z) => { const c = 2.1 + Math.sin((x + 14) / 2 * 0.8) * 0.35; return (1 - ss(Math.abs(z - c), 0.12, 0.55)) * 0.55 }); await pause()
  m.walk(beat(0)); m.walk(beat(0.42)); m.walk(beat(-0.45).reverse()); m.walk(beat(0.2).reverse()); m.walk(beat(-0.15)); await pause()
  // from the glade to the gate: a wagon and those who walked beside it
  m.ruts(way, -63.5, -9); await pause()
  m.walk(Array.from({ length: 28 }, (_, i) => [way(-8 - i * 2) + 1.7 + Math.sin(i) * 0.2, -8 - i * 2])); m.walk(Array.from({ length: 28 }, (_, i) => [way(-62 + i * 2) - 1.8 + Math.sin(i * 1.7) * 0.25, -62 + i * 2])); m.walk(Array.from({ length: 24 }, (_, i) => [way(-8 - i * 2) + 0.1, -8 - i * 2])); m.walk([[2.6, -9.5], [1.9, -6], [2.3, -2], [1.7, 1.6]]); m.walk([[-1.2, 1.8], [-1.9, -1.5], [-1.5, -5], [-0.4, -9]])
  m.tread(0, -56, 9, (x, z) => ss(-z, 49, 58) * (1 - ss(Math.abs(x), 4, 8)) * 0.8); await pause()
  m.hare([[-9, 12], [-4.2, 9.6], [-2.6, 5.4], [-6, 0.2], [-10, -3]]); m.hare([[3.2, -7], [6.8, -11.6], [11, -13]]); await pause()
  return m.done()
}

export function snowMaterial({ fresh, worn }, tracks, dig, uShock) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, vertexColors: true })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFront: dig.front, uShock, tFresh: { value: fresh }, tWorn: { value: worn }, tTrack: { value: tracks }, uArea: { value: new THREE.Vector4(AREA.x, AREA.z, 1 / AREA.w, 1 / AREA.l) } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aDig; uniform float uFront; varying vec3 vW, vNW; varying float vDug, vThin;')
      .replace('#include <beginnormal_vertex>', `
        #ifdef USE_INSTANCING
          float dg = 0.; vDug = .55; vThin = .8; vec3 objectNormal = normal;
        #else
          float ahead = aDig.w - uFront, dg = smoothstep(0., .045, ahead); vDug = dg * smoothstep(.004, .035, abs(uv.x)); // aDig.w: where the hips are when this place gives way
          float wv = uv.y * .050 * exp(-(ahead + .085) * (ahead + .085) / .0045) * (1. - dg), wk = wv * -2. * (ahead + .085) / .0045; vDug = max(vDug, wv * 16.); vThin = max(dg * smoothstep(.008, .05, uv.x), wv * 14.); vec3 objectNormal = normalize(mix(normal, aDig.xyz, dg) + vec3(0., 0., -wk));
        #endif`)
      .replace('#include <begin_vertex>', `vec3 transformed = position;
        #ifdef USE_INSTANCING
          transformed *= mix(1., smoothstep(0., .06, aDig.w - uFront), uv.x);
        #else
          transformed.y += uv.x * dg + wv;
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.); vec3 k = objectNormal;
        #ifdef USE_INSTANCING
          q = instanceMatrix * q; k = normalize(mat3(instanceMatrix) * k) + vec3(0., .45, 0.);
        #endif
        vW = (modelMatrix * q).xyz; vNW = mat3(modelMatrix) * k; }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vW, vNW; varying float vDug, vThin; uniform sampler2D tFresh, tWorn, tTrack; uniform vec4 uArea;
        float gh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1,0)), f.x), mix(gh(i + vec2(0,1)), gh(i + 1.), f.x), f.y); }
        // the same picture, moved to another place in every patch, so the eye finds no repeat
        vec3 shuffled(sampler2D t, vec2 p, float size){ vec2 dx = dFdx(p), dy = dFdy(p); float k = gn(p * size) * 8., i = floor(k), f = smoothstep(.25, .75, k - i); vec2 a = sin(vec2(3., 7.) * i), b = sin(vec2(3., 7.) * (i + 1.)); return mix(textureGrad(t, p + a, dx, dy).rgb, textureGrad(t, p + b, dx, dy).rgb, f) * vec3(2., -2., 1.) + vec3(-1., 1., 0.); }
        vec3 snowN; float snowH, snowWorn, snowShade, snowRough;
        // what the wind draws: low waves with a long back and a short steep front, bent and broken off here and there
        float ripple(vec2 p){ vec2 q = p + (vec2(gn(p * 1.1), gn(p * 1.1 + 9.)) - .5) * 1.1 + (vec2(gn(p * 4.7 + 2.), gn(p * 4.7 + 6.)) - .5) * .16; float a = dot(q, vec2(.38, .925)) * 7.4, s = fract(a), h = s < .74 ? smoothstep(0., .74, s) : 1. - smoothstep(.74, 1., s); return h * smoothstep(.18, .75, gn(vec2(floor(a) * 3.7, dot(q, vec2(.925, -.38)) * 2.6))); }`)
      // snow lets light in: it goes on a little way round every edge, and through thin edges it comes out blue on the other side
      .replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
        void RE_Snow(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 E, const in vec3 K, const in PhysicalMaterial M, inout ReflectedLight R){
          RE_Direct_Physical(L, P, N, E, K, M, R); float nl = dot(N, L.direction), w = max(0., (nl + .55) / 1.55) - max(nl, 0.);
          R.directDiffuse += L.color * M.diffuseColor * RECIPROCAL_PI * (w * vec3(.44, .52, .62) + vThin * vec3(.07, .115, .175) * (.2 + pow(saturate(dot(E, -L.direction)), 2.))); }
        #undef RE_Direct
        #define RE_Direct RE_Snow`)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
        { float d = length(vViewPosition); vec2 p = vW.xz, tu = (p - uArea.xy) * uArea.zw, e = smoothstep(vec2(0.), vec2(.02), tu) * smoothstep(vec2(0.), vec2(.02), 1. - tu); float inn = e.x * e.y;
          vec4 tr = texture2D(tTrack, tu); vec2 ts = (tr.rg * 255. - 128.) / 127. * inn; snowWorn = clamp(max(tr.b * inn, vDug), 0., 1.); snowShade = mix(1., tr.a, inn);
          float low2 = 0.; vec3 a = shuffled(tFresh, p / 2.0, .9), b = shuffled(tFresh, p / 9.5 + .31, 1.3), c = shuffled(tFresh, p / 71. + .62, 1.7), g = texture2D(tFresh, p / .47).rgb * vec3(2., -2., 1.) + vec3(-1., 1., 0.), w = shuffled(tWorn, p / 1.25, .8), w2 = shuffled(tWorn, p / .43, 1.1);
          float drift = gn(p * .23) * .7 + gn(p * .71 + 5.) * .3, near = 1. - smoothstep(1.5, 7., d);
          vec2 f = a.xy * (.35 + .95 * smoothstep(.3, .75, drift)) + b.xy * 1.15 + c.xy * .7 * smoothstep(12., 60., d) + g.xy * .55 * near; vec2 k = w.xy * 1.05 + w2.xy * .5 * near + b.xy * .4;
          if (near > 0.) { float o = .006, m = smoothstep(.30, .80, gn(p * .8 + 3.)) * (1. - snowWorn) * near, r0 = ripple(p); f -= vec2(ripple(p + vec2(o, 0.)) - r0, ripple(p + vec2(0., o)) - r0) / o * .0042 * m; low2 = m * (r0 - .5);
            float fine = 1. - smoothstep(.9, 3.2, d); if (fine > 0.) { vec2 u = mat2(.8, .6, -.6, .8) * p; vec3 n1 = texture2D(tFresh, u / .101).rgb * vec3(2., -2., 1.) + vec3(-1., 1., 0.), n2 = texture2D(tWorn, u / .067 + .4).rgb * vec3(2., -2., 1.) + vec3(-1., 1., 0.); f += (n1.xy * .55 + n2.xy * .35) * fine; k += (n1.xy * .3 + n2.xy * .7) * fine; } }
          vec2 sl = mix(f, k, snowWorn) + ts * 1.25; snowN = vec3(sl.x, 0., sl.y); snowH = mix(a.z * .5 + b.z * .5, w.z, snowWorn);
          float low = mix(.94 + .10 * snowH + low2 * .14, .66 + .46 * snowH, snowWorn) * snowShade; diffuseColor.rgb *= mix(vec3(.72, .84, 1.) * low, vec3(low), clamp(low, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .52, .42), clamp(1. - snowShade * 1.2, 0., 1.) * smoothstep(.75, .35, snowShade));
          snowRough = mix(mix(.74, .96, smoothstep(.25, .8, 1. - a.z + (gn(p * 41.) - .5) * .5)), .97, snowWorn); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = snowRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vNW) * 1. + snowN, 0.)).xyz);')
      // light travels a little way inside snow; single crystals glint, always about as large as a grain of the picture
      .replace('#include <opaque_fragment>', /* glsl */`
        { float d = length(vViewPosition), size = 420. / exp2(floor(log2(max(d, .4)) + .5)); vec3 cell = floor(vW * size); float r = fract(sin(dot(cell, vec3(12.98, 78.2, 37.7))) * 43758.5); vec3 v = normalize(vViewPosition); float g = step(mix(.9935, .9972, smoothstep(.8, 4., d)), r) * pow(max(0., fract(r * 917. + dot(v, vec3(3.1, 5.7, 2.3)) * 2.)), 10.) * (1. - smoothstep(7., 22., d)) * (1. - snowWorn * .6);
          outgoingLight += reflectedLight.directDiffuse * g * 14.; outgoingLight += reflectedLight.directDiffuse * vec3(-.05, -.01, .03) * (1. - snowH) + reflectedLight.indirectDiffuse * vec3(-.05, .0, .12); }
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'film-snow'; return m
}

/** Loose lumps of snow. spots: [[x, z, size, dug 0/1, height above the snow, where the hips are when it falls]]. */
export function snowLumps(spots, mat, height, seed = 8) {
  const rng = createRng(seed), R = (a, b) => a + rng() * (b - a), kinds = 3, out = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (let k = 0; k < kinds; k++) for (const dug of [0, 1]) for (const tiny of [0, 1]) {
    const list = spots.filter((s, i) => i % kinds === k && s[3] === dug && (s[2] < 0.012 ? 1 : 0) === tiny); if (!list.length) continue
    const g = new THREE.IcosahedronGeometry(1, tiny ? 1 : 2), p = g.attributes.position, off = R(0, 90), n = (v, f) => Math.sin(v.x * f + off) * Math.sin(v.y * f * 1.3 + off * 2) * Math.sin(v.z * f * 0.9 + off * 3), v = V(), at = new Map()
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = 0.8 + n(v, 2.1) * 0.7 + n(v, 4.7) * 0.55 + n(v, 11) * 0.35; v.multiplyScalar(d); v.y = v.y * 0.62; if (v.y < -0.25) v.y = -0.25 + (v.y + 0.25) * 0.2; p.setXYZ(i, v.x, v.y, v.z) }
    g.computeVertexNormals(); const nr = g.attributes.normal, key = (i) => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; for (let i = 0; i < p.count; i++) { const o = at.get(key(i)) || V(); o.x += nr.getX(i); o.y += nr.getY(i); o.z += nr.getZ(i); at.set(key(i), o) } for (let i = 0; i < p.count; i++) { v.copy(at.get(key(i))).normalize(); nr.setXYZ(i, v.x, v.y, v.z) } // soft where the snow is packed
    const c = new Float32Array(p.count * 3).fill(0.86), uv = new Float32Array(p.count * 2), dg = new Float32Array(list.length * 4); list.forEach((q, i) => { dg[i * 4 + 3] = q[5] ?? 50 }); for (let i = 0; i < p.count; i++) uv[i * 2] = dug; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aDig', new THREE.InstancedBufferAttribute(dg, 4))
    const m = new THREE.InstancedMesh(g, mat, list.length); list.forEach(([x, z, s, , y = 0], i) => { m.setMatrixAt(i, M.compose(V(x, height(x, z) + y + s * 0.12, z), q.setFromEuler(e.set(R(-0.4, 0.4), R(0, 6.28), R(-0.4, 0.4))), V(s * R(0.8, 1.3), s * R(0.7, 1.1), s * R(0.8, 1.3)))) }); m.castShadow = !dug && !tiny; m.receiveShadow = true; m.frustumCulled = false; m.name = 'snow-lumps'; out.push(m)
  }
  return out
}
