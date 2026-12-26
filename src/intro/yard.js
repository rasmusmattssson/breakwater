import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The port behind the gate, seen from 50 to 400 metres: containers with corrugated sides, doors and rust, halls of steel sheets, cranes, a ship, snow on every roof.
// Each face knows its own size in metres (aF = place across, place up, width, height) and what it is (aK = kind, chance, rough, glow); the surface is drawn in the shader.
export const KIND = { box: 0, sheet: 1, steel: 2, snow: 3, glow: 4 }
const C = new THREE.Color()
export function slab(w, h, d, x, y, z, color, kind = KIND.steel, rnd = 0.5, glow = 0) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), n = g.attributes.position.count, uv = g.attributes.uv, f = new Float32Array(n * 4), k = new Float32Array(n * 4), c = new Float32Array(n * 3), S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; C.set(color)
  for (let i = 0; i < n; i++) { const [a, b] = S[(i / 6) | 0]; f.set([uv.getX(i) * a, uv.getY(i) * b, a, b], i * 4); k.set([kind, rnd, 0.6, glow], i * 4); c.set([C.r, C.g, C.b], i * 3) }
  g.deleteAttribute('uv'); g.setAttribute('aF', new THREE.BufferAttribute(f, 4)); g.setAttribute('aK', new THREE.BufferAttribute(k, 4)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.translate(x, y, z)
}
/** A lattice beam from a to b: four edges, crossed braces. */
export function lattice(ax, ay, az, bx, by, bz, size, step, color) {
  const out = [], a = new THREE.Vector3(ax, ay, az), d = new THREE.Vector3(bx - ax, by - ay, bz - az), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()), t = size * 0.16, h = size / 2, M = new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1))
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(slab(t, t, L, i * h, j * h, L / 2, color, KIND.steel, 0.3))
  const n = Math.max(1, Math.round(L / step)), s = L / n, len = Math.hypot(s, size), ang = Math.atan2(size, s)
  for (let i = 0; i < n; i++) for (const side of [-1, 1]) { const f = (i % 2 ? 1 : -1) * ang; out.push(slab(t * 0.6, t * 0.6, len, 0, 0, 0, color, KIND.steel, 0.6).rotateX(f).translate(side * h, 0, (i + 0.5) * s), slab(t * 0.6, t * 0.6, len, 0, 0, 0, color, KIND.steel, 0.6).rotateY(f).translate(0, side * h, (i + 0.5) * s)) }
  return out.map((g) => g.applyMatrix4(M))
}
export function yardMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), u = { uGlow: { value: 1 } }; m.userData.u = u
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF, aK; varying vec4 vF, vK; varying vec3 vN0, vW0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF; vK = aK; vN0 = normal; vW0 = (modelMatrix * vec4(position, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec4 vF, vK; varying vec3 vN0, vW0; uniform float uGlow; float yR, yM, yH, yE;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
      float fb(vec2 p){ return vn(p) * .5 + vn(p * 2.1 + 5.) * .27 + vn(p * 4.3 + 9.) * .15 + vn(p * 8.7) * .08; }
      float soft(float f){ return 1. - smoothstep(.3, .9, f); }`)
      .replace('#include <color_fragment>', /* glsl */`
        vec2 p = vF.xy, sz = vF.zw, own = vec2(vK.y * 91., vK.y * 37.); float kind = floor(vK.x + .5), top = smoothstep(.6, .8, vN0.y), e = min(min(p.x, sz.x - p.x), min(p.y, sz.y - p.y));
        float n1 = fb(p * .55 + own), n2 = fb(p * 2.6 + own), n3 = fb(p * 11. + own); vec3 c = vColor.rgb; yR = .62; yM = .1; yH = 0.; yE = 0.;
        float streak = fb(vec2(p.x * 3.4, p.y * .22) + own), run = smoothstep(.52, .78, streak) * smoothstep(0., .9, sz.y - p.y + .4);
        if (kind < .5) { // container: posts and rails, folded sides, two doors at the ends
          float frame = 1. - smoothstep(.10, .13, e); bool door = sz.x < 3.; float per = door ? 1.22 : .278, w = p.x / per, fw = fwidth(w), fold = smoothstep(.08, .24, abs(fract(w) - .5)) ; if (door) fold = smoothstep(.0, .03, abs(p.x - sz.x * .5) - .012);
          yH = mix((fold - .5) * (door ? .012 : .036), .012, frame) * soft(fw * 1.2); c *= mix(mix(1., .80 + .30 * fold, soft(fw)), .82, frame);
          if (door) { float rod = min(abs(abs(p.x - sz.x * .5) - .30), abs(abs(p.x - sz.x * .5) - .82)); c = mix(c, vec3(.23, .23, .22), (1. - smoothstep(.018, .03, rod)) * (1. - frame) * .9); }
          else { vec2 q = (p - vec2(sz.x * .14, sz.y * .62)) / vec2(sz.x * .46, .52); float ink = step(.12, vK.y) * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); float cell = floor(q.x * 7.), cx = fract(q.x * 7.); float let_ = step(.14, cx) * step(cx, .86) * step(.22, h21(vec2(cell, own.x + floor(q.y * 3.)))) * step(cell, 3. + vK.y * 4.); c = mix(c, vec3(.62, .60, .55), ink * let_ * .72 * smoothstep(.30, .46, n2)); }
          c = mix(c, c * 1.45 + .03, smoothstep(.50, .75, n1) * .4); }
        else if (kind < 1.5) { float w = p.x / .30; float fold = abs(fract(w) - .5) * 2., seam = 1. - smoothstep(.02, .05, abs(fract(p.x / 1.2) - .5) * 1.2 - .57), lap = 1. - smoothstep(.0, .05, abs(fract(p.y / 3.1) - .5) * 3.1); yH = fold * .022 * soft(fwidth(w) * 1.2); c *= mix(1., .78 + .36 * fold, soft(fwidth(w))); c *= .80 + .4 * h21(floor(vec2(p.x / 1.2, p.y / 3.1)) + own); c *= 1. - .35 * lap; }
        else if (kind < 2.5) { float joint = abs(fract((sz.y > sz.x ? p.y : p.x) / 2.4) - .5) * 2.4; c *= 1. - .4 * (1. - smoothstep(.03, .06, joint)); yM = .25; }
        if (kind < 2.5) { // what weather and work do to all of it
          float rust = smoothstep(.50, .64, n2 * .55 + n1 * .5 + (1. - smoothstep(0., .22, e)) * .16 + (1. - smoothstep(0., .6, p.y)) * .10); vec3 rc = mix(vec3(.17, .066, .026), vec3(.30, .125, .045), n3); c = mix(c, rc, rust * .88); c = mix(c, rc * .7, run * .55 * (1. - rust)); c *= .72 + .5 * n1; c *= 1. - .45 * smoothstep(.7, .0, p.y) * (1. - top); c *= .86 + .28 * n3; yR = mix(.46 + .28 * n2, .92, rust); yM *= 1. - rust;
          float fr = (smoothstep(.50, .72, n2 + .10 * (1. - smoothstep(0., .15, e))) * .35 + smoothstep(.45, .6, n3) * smoothstep(.35, .0, sz.y - p.y) * .8) * (1. - top); c = mix(c, vec3(.55, .62, .70), fr * .6); yR = mix(yR, .9, fr); }
        if (kind > 2.5 && kind < 3.5 || (top > .5 && kind < 3.5)) { float dr = fb(vW0.xz * .7), gr = fb(vW0.xz * 3.7), wind = vn(vec2(vW0.x * 2.2 + vW0.z * .6, vW0.z * .45)); vec3 sn = mix(vec3(.62, .70, .80), vec3(.86, .90, .95), dr * .6 + wind * .4); sn *= .90 + .18 * gr; float bare = kind < 2.5 ? smoothstep(.56, .66, fb(vW0.xz * 1.1 + 31.) + .12 * (1. - smoothstep(0., .3, e))) : smoothstep(.70, .80, fb(vW0.xz * .5 + 31.)); c = mix(sn, c * .8, bare * (kind < 2.5 ? 1. : .35)); yR = mix(.86, yR, bare); yM = 0.; yH = dr * .10 + wind * .05 + gr * .02; if (vN0.y < .5) { float rag = p.y - sz.y * (.15 + .75 * fb(vec2(p.x * 1.3, 2.) + own)); c *= .84; if (rag < 0.) c = vColor.rgb * .30; } }
        if (kind > 3.5) { vec2 g = abs(fract(p / vec2(sz.x / 3., sz.y / 2.)) - .5); float bar = max(smoothstep(.43, .46, g.x), smoothstep(.42, .45, g.y)); yE = vK.w * (1. - bar) * (.55 + .7 * n1) * (.7 + .5 * step(.4, h21(floor(p / vec2(sz.x / 3., sz.y / 2.)) + own))); c *= .6 * (1. - bar); yR = .3; }
        vec3 lampC = vColor.rgb; diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(yR, .2, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = yM;')
      .replace('#include <normal_fragment_maps>', '{ vec3 P = -vViewPosition, dx = dFdx(P), dy = dFdy(P), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(yH) * r1 + dFdy(yH) * r2); normal = normalize(abs(det) * normal - g); }')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lampC * yE * uGlow;')
  }
  m.customProgramCacheKey = () => 'film-yard'; return m
}
export function yardMesh(parts, mat) { const m = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g))), mat); parts.forEach((g) => g.dispose()); m.frustumCulled = false; m.receiveShadow = true; m.name = 'port'; return m }
