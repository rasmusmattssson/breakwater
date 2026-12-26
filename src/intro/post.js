import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// The film's own picture chain, only alive while the film runs:
//   scene (multisampled, with depth) -> clouds or mist (half size, ray marched) -> together -> beams and particles
//   -> lens (depth of field, half size) -> camera blur -> hands on top -> bloom (the game's pass) -> grade, bars, fades
export const RATIO = 2.39
const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
const Z = /* glsl */`uniform vec2 nf; float lin(float d){ return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }`
const RAY = /* glsl */`
precision highp sampler3D;
varying vec2 vUv; uniform sampler2D tDepth; uniform sampler3D tN; uniform mat4 camM; uniform vec2 tanF; uniform float time; uniform vec3 cam;
uniform vec3 moonDir, moonCol, skyUp, hazeCol; uniform vec3 lPos[4], lCol[4]; uniform float lSize[4];
${Z}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 ray(){ vec2 n = vUv * 2. - 1.; return mat3(camM) * vec3(n * tanF, -1.); }
vec3 lamps(vec3 p){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 d = lPos[i] - p; c += lCol[i] / (dot(d, d) + lSize[i] * lSize[i]); } return c; }`

const CLOUDS = /* glsl */`${RAY}
uniform vec3 scroll; uniform float base, top, thick, cover; uniform vec4 bulge, hole; uniform vec3 wakeA, wakeB; uniform float wake;
// height of the cloud surface above p, first the big shape, then the billows
float body(vec3 p){
  vec3 q = p + scroll; float a = texture(tN, vec3(q.x, 40., q.z) / 940.).r, b = texture(tN, vec3(q.x, 90., q.z) / 330.).g;
  float t = base + (top - base) * (smoothstep(.22, .78, a) * .8 + b * .55 + cover);
  vec2 d = p.xz - bulge.xy; float bk = exp(-dot(d, d) / (bulge.z * bulge.z)); t = bulge.w > 200. ? mix(t, bulge.w, min(1., bk * 1.5)) : t + bulge.w * bk; // more than 200: the height itself
  t -= hole.w * smoothstep(hole.z, hole.z * .45, distance(p.xz, hole.xy));
  return t - p.y;
}
float dens(vec3 p, float h, float far){
  vec3 q = p + scroll; float c = texture(tN, q / 118.).g; h += (c - .42) * 30.;
  if (far < 900.) { float e = texture(tN, q / 37.).g; h += (e - .42) * 10. * (1. - far / 900.); if (far < 160.) h += (texture(tN, q / 11.).r - .5) * 3.4 * (1. - far / 160.); }
  // the furrow the sleigh ploughs
  if (wake > 0.) { vec3 ab = wakeB - wakeA; float t = clamp(dot(p - wakeA, ab) / max(dot(ab, ab), .01), 0., 1.); float d = length(p - wakeA - ab * t); h -= wake * smoothstep(9., 2., d) * 14.; }
  return clamp(h / 9., 0., 1.) * smoothstep(0., 16., p.y - base);
}
void main(){
  vec3 rd = ray(); float L = length(rd); rd /= L; float end = min(lin(texture2D(tDepth, vUv).x) * L, 5200.);
  float hi = top + 34. + (bulge.w > 200. ? 0. : max(0., bulge.w)), t = 0.05, far = end;
  // only the slab between base and top matters
  if (cam.y > hi) { if (rd.y >= -1e-4) { gl_FragColor = vec4(0.); return; } t = (hi - cam.y) / rd.y; } else if (cam.y < base) { if (rd.y <= 1e-4) { gl_FragColor = vec4(0.); return; } t = (base - cam.y) / rd.y; }
  if (rd.y < -1e-4) far = min(far, (base - cam.y) / rd.y); else if (rd.y > 1e-4) far = min(far, (hi - cam.y) / rd.y);
  float mu = dot(rd, moonDir), phase = .55 + 1.5 * pow(max(mu, 0.), 6.) + 2.2 * pow(max(mu, 0.), 40.);
  float T = 1., j = ign(gl_FragCoord.xy + fract(time * 7.) * 61.); vec3 C = vec3(0.); bool fine = false; float rest = 0.; t += j * 1.2;
  for (int i = 0; i < 88; i++) {
    if (t >= far || T < .02) break;
    vec3 p = cam + rd * t; float h = body(p), step = max(.7 + t * .011, 0.);
    if (h < -34.) { t += max(step, -(h + 30.) * .55); continue; }
    float d = dens(p, h, t);
    if (d > 0.) {
      float s = step * (.8 + .5 * T), a = 1. - exp(-d * thick * s);
      float o = 0.; vec3 q = p + moonDir * 5.; o += dens(q, body(q), 999.) * 6.; q = p + moonDir * 16.; o += dens(q, body(q), 999.) * 13.; q = p + moonDir * 40.; o += clamp(body(q) / 9., 0., 1.) * 30.;
      float sun = max(exp(-o * thick * .55), .3 * exp(-o * thick * .12)), deep = clamp(h / 34., 0., 1.);
      vec3 c = moonCol * phase * sun * (.45 + .55 * (1. - exp(-d * 3.))) + skyUp * mix(1., .28, deep) + lamps(p);
      float haze = exp(-t / 1500.); c = mix(hazeCol, c, haze); C += T * a * c; T *= 1. - a; t += s;
    } else t += step * 1.5;
  }
  gl_FragColor = vec4(C, 1. - T);
}`

const MIST = /* glsl */`${RAY}
precision highp sampler2DShadow;
uniform sampler2DShadow tSpot; uniform mat4 spotM; uniform vec3 spotPos, spotDir, spotCol; uniform vec2 spotCone; uniform float spotOn;
uniform float mist, mistH, mistY, reach; uniform vec3 wind;
void main(){
  vec3 rd = ray(); float L = length(rd); rd /= L; float end = min(lin(texture2D(tDepth, vUv).x) * L, reach);
  float j = ign(gl_FragCoord.xy + fract(time * 7.) * 61.), T = 1., t0 = 0.; vec3 C = vec3(0.); const int N = 30;
  for (int i = 0; i < N; i++) {
    float u = (float(i) + j) / float(N), t = end * u * u * .75 + end * u * .25, dt = end * (1.5 * u + .25) / float(N); vec3 p = cam + rd * t;
    float n = texture(tN, (p + wind * time) / 17.).r, d = mist * exp(-max(0., p.y - mistY) / mistH) * (.35 + 1.3 * n * n * 1.6);
    vec3 c = skyUp * .5 + moonCol * .10 * (1. + 3. * pow(max(dot(rd, moonDir), 0.), 5.));
    if (spotOn > .5) {
      vec3 v = p - spotPos; float r = length(v); v /= r; float k = smoothstep(spotCone.x, spotCone.y, dot(v, spotDir));
      if (k > 0.) { vec4 q = spotM * vec4(p, 1.); q.xyz /= q.w; k *= texture(tSpot, vec3(q.xy, q.z - .0006)); c += spotCol * k / max(r, 4.) * (.35 + 1.6 * pow(max(0., dot(v, -rd)), 5.)); }
    }
    c += lamps(p); float a = 1. - exp(-d * dt); C += T * a * c; T *= 1. - a;
  }
  gl_FragColor = vec4(C, 1. - T);
}`

const JOIN = /* glsl */`
varying vec2 vUv; uniform sampler2D tMain, tVol, tDepth; uniform vec2 px; uniform float useVol; ${Z}
void main(){
  vec3 c = min(texture2D(tMain, vUv).rgb, vec3(80.));
  if (useVol > .5) {
    float z = lin(texture2D(tDepth, vUv).x), w = 1e-4; vec4 v = vec4(0.);
    for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) { vec2 o = vUv + vec2(x, y) * px; float k = exp(-abs(lin(texture2D(tDepth, o).x) - z) * 6. / (1. + z)) * (x == 0 && y == 0 ? 1. : .72); v += texture2D(tVol, o) * k; w += k; }
    v /= w; c = c * (1. - v.a) + v.rgb;
  }
  gl_FragColor = vec4(c, 1.);
}`
// one spiral of samples; a sample counts when its own blur disc reaches this pixel
const LENS = /* glsl */`
varying vec2 vUv; uniform sampler2D t, tDepth; uniform vec2 px; uniform float focus, aperture, maxR; ${Z}
float coc(vec2 uv, out float z){ z = lin(texture2D(tDepth, uv).x); return clamp(abs(1. / focus - 1. / z) * aperture, 0., maxR); }
void main(){
  float z0, c0 = coc(vUv, z0), tot = 1., r = .8, reach = 0.; vec3 col = min(texture2D(t, vUv).rgb, vec3(14.));
  for (int i = 0; i < 44; i++) {
    float a = float(i) * 2.39996; vec2 uv = vUv + vec2(cos(a), sin(a)) * px * r; float z, c = coc(uv, z); vec3 s = min(texture2D(t, uv).rgb, vec3(14.));
    if (z > z0) c = min(c, c0 * 2.); float m = smoothstep(r - .7, r + .7, c); col += mix(col / tot, s, m); tot += 1.; reach += m; r += maxR * maxR / 88. / r; if (r > maxR) break;
  }
  gl_FragColor = vec4(col / tot, clamp(max(c0 - .5, reach / tot * 1.6 - .1), 0., 1.));
}`
const MOVE = /* glsl */`
varying vec2 vUv; uniform sampler2D t, tLens, tDepth; uniform vec2 px; uniform mat4 back; uniform vec2 tanF; uniform float shutter, useLens, carryZ; uniform vec4 carry; uniform vec3 rip; uniform vec2 ripA; uniform float aspect; ${Z}
vec3 pick(vec2 uv){ vec3 c = texture2D(t, uv).rgb; if (useLens > .5) { vec4 l = texture2D(tLens, uv); c = mix(c, l.rgb, l.a); } return c; }
void main(){
  vec2 uv = vUv;
  // a shock front bends the light it passes through
  if (ripA.y > 0.) { vec2 d = (uv - rip.xy) * vec2(aspect, 1.); float r = length(d), k = (r - rip.z) / ripA.x; uv -= normalize(d + 1e-5) / vec2(aspect, 1.) * ripA.y * exp(-k * k) * -k * 1.6; }
  float z = lin(texture2D(tDepth, uv).x); vec3 v = vec3((uv * 2. - 1.) * tanF * z, -z); vec4 q = back * vec4(v, 1.); if (z < carryZ) q -= carry; // what flies along with the camera stays sharp
  vec2 d = q.w > 0. ? (uv - (q.xy / q.w * .5 + .5)) * shutter : vec2(0.); float l = length(d / px); if (l > 46.) d *= 46. / l;
  vec3 c = pick(uv);
  if (l > 1.) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; for (int i = 0; i < 9; i++) c += pick(uv + d * ((float(i) + j) / 9. - .5 + .055)); c /= 10.; }
  gl_FragColor = vec4(c, 1.);
}`
const LAY = /* glsl */`varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, vUv); }`
const FINAL = /* glsl */`
varying vec2 vUv; uniform sampler2D t; uniform float time, aspect, fade, flash, vignette, grain, warmth, sat, exposure, lids, chroma; uniform vec3 tint, lift;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
void main(){
  vec2 c = vUv - .5; float r2 = dot(c * vec2(1.25, 1.), c * vec2(1.25, 1.)); vec2 o = c * r2 * (.004 + chroma);
  vec3 col = vec3(texture2D(t, vUv + o).r, texture2D(t, vUv).g, texture2D(t, vUv - o).b) * exposure;
  float l = dot(col, vec3(.2126, .7152, .0722));
  col = mix(vec3(l), col, sat); col = mix(col, col * mix(vec3(.86, .97, 1.14), vec3(1.07, 1., .9), smoothstep(.03, .8, l)), warmth); col = col * tint + lift;
  col *= 1. - smoothstep(.10, .62, r2) * vignette; col += flash * vec3(1.6, 1.4, 1.15);
  // eyelids
  if (lids < 1.) { float y = abs(c.y + .02) * 2., edge = lids * (1.25 - 1.1 * c.x * c.x * 4. * .35); col *= smoothstep(edge + .10, edge - .10, y) * smoothstep(0., .05, lids); }
  gl_FragColor = vec4(col * fade, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (h(vUv * 917.) - .5) * grain * (.35 + .65 * fade);
}`

export function createFilmPost(ctx, S) {
  const { renderer } = ctx, bloom = ctx.post.bloom, hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }
  const mat = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra })
  const V = (v) => ({ value: v }), nf = V(new THREE.Vector2(0.1, 1000)), tDepth = V(null), px = V(new THREE.Vector2()), pxH = V(new THREE.Vector2()), tanF = V(new THREE.Vector2()), time = V(0), aspect = V(RATIO)
  const W = S.world // every number the sky, clouds and mist shaders need
  const common = { tDepth, nf, tN: V(S.atlas.noise), camM: V(new THREE.Matrix4()), tanF, time, cam: V(new THREE.Vector3()), moonDir: V(W.moonDir), moonCol: V(W.moonCol), skyUp: V(W.skyUp), hazeCol: V(W.haze), lPos: V(S.points.map(() => new THREE.Vector3())), lCol: V(S.points.map(() => new THREE.Vector3())), lSize: V([4, 4, 4, 4]) }
  const clouds = mat(CLOUDS, { ...common, scroll: V(W.scroll), base: V(0), top: V(0), thick: V(0), cover: V(0), bulge: V(W.bulge), hole: V(W.hole), wakeA: V(W.wakeA), wakeB: V(W.wakeB), wake: V(0) })
  const mist = mat(MIST, { ...common, tSpot: V(null), spotM: V(new THREE.Matrix4()), spotPos: V(new THREE.Vector3()), spotDir: V(new THREE.Vector3()), spotCol: V(new THREE.Vector3()), spotCone: V(new THREE.Vector2()), spotOn: V(0), mist: V(0), mistH: V(3), mistY: V(0), reach: V(90), wind: V(new THREE.Vector3(0.3, 0, 0.15)) })
  const join = mat(JOIN, { tMain: V(null), tVol: V(null), tDepth, nf, px: pxH, useVol: V(1) })
  const lens = mat(LENS, { t: V(null), tDepth, nf, px: pxH, focus: V(5), aperture: V(0), maxR: V(9) })
  const move = mat(MOVE, { t: V(null), tLens: V(null), tDepth, nf, px, back: V(new THREE.Matrix4()), tanF, shutter: V(0), carryZ: V(0), carry: V(new THREE.Vector4()), useLens: V(0), rip: V(new THREE.Vector3()), ripA: V(new THREE.Vector2(0.1, 0)), aspect })
  const lay = mat(LAY, { t: V(null) }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  const fin = mat(FINAL, { t: V(null), time, aspect, fade: V(1), flash: V(0), vignette: V(0.4), grain: V(0.05), warmth: V(1), sat: V(1), exposure: V(1), lids: V(1), chroma: V(0), tint: V(new THREE.Vector3(1, 1, 1)), lift: V(new THREE.Vector3()) }, { toneMapped: true })
  const quad = new FullScreenQuad(fin), rect = { x: 0, y: 0, w: 1, h: 1 }, prev = new THREE.Matrix4(), vp = new THREE.Matrix4(), size = { w: 1, h: 1, pr: 1 }, clearCol = new THREE.Color()
  let T = null, cut = true
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); quad.render(renderer) }

  function layout() { // the wide picture inside the window, black around it
    const { w, h, pr } = size; let a = w, b = w / RATIO; if (b > h) { b = h; a = h * RATIO }
    rect.w = Math.round(a); rect.h = Math.round(b); rect.x = Math.round((w - a) / 2); rect.y = Math.round((h - b) / 2); return [Math.max(2, Math.floor(rect.w * pr / 2) * 2), Math.max(2, Math.floor(rect.h * pr / 2) * 2)]
  }
  const post = {
    lens, move, clouds, mist, fin, join, lay, rect, get targets() { return T },
    setSize(w, h, pr) { size.w = w; size.h = h; size.pr = pr; if (T) post.open() },
    /** Makes the picture buffers. */
    open() {
      const [w, h] = layout()
      if (!T) { const q = (o) => new THREE.WebGLRenderTarget(4, 4, { ...hdr, ...o }); T = { main: q({ samples: 4, depthBuffer: true }), vol: q(), a: q(), b: q(), lens: q() }; T.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }
      T.main.setSize(w, h); T.a.setSize(w, h); T.b.setSize(w, h); T.vol.setSize(w >> 1, h >> 1); T.lens.setSize(w >> 1, h >> 1); px.value.set(1 / w, 1 / h); pxH.value.set(2 / w, 2 / h); aspect.value = w / h
      tDepth.value = T.main.depthTexture; S.sky.depth = T.main.depthTexture; cut = true
    },
    close() { if (T) { T.main.depthTexture.dispose(); for (const k in T) T[k].dispose(); T = null; tDepth.value = S.sky.depth = null } },
    /** The next picture has nothing to do with the last one. */
    cut() { cut = true },
    /** Draws the film into the window, or into `to`. */
    render(dt, to = null) {
      if (!T) post.open()
      const cam = S.camera, L = S.look
      cam.aspect = aspect.value; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); time.value = S.clock % 97
      nf.value.set(cam.near, cam.far); tanF.value.set(1 / cam.projectionMatrix.elements[0], 1 / cam.projectionMatrix.elements[5]); common.camM.value.copy(cam.matrixWorld); common.cam.value.setFromMatrixPosition(cam.matrixWorld)
      S.points.forEach((l, i) => { common.lPos.value[i].setFromMatrixPosition(l.matrixWorld); common.lCol.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * (l.userData.air ?? 0.08)); common.lSize.value[i] = l.userData.size ?? 4 })
      S.fxScene.visible = false; renderer.setRenderTarget(T.main); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(S.scene, cam)
      const mode = W.mode; join.uniforms.useVol.value = mode ? 1 : 0
      if (mode === 'clouds') { const u = clouds.uniforms; u.base.value = W.base; u.top.value = W.top; u.thick.value = W.thick; u.cover.value = W.cover; u.wake.value = W.wake; draw(clouds, T.vol) }
      else if (mode === 'mist') {
        const u = mist.uniforms, s = S.spot, map = s.shadow.map; u.mist.value = W.mist; u.mistH.value = W.mistH; u.mistY.value = W.mistY; u.reach.value = W.reach; u.spotOn.value = map && s.intensity > 0 ? 1 : 0
        if (map) { u.tSpot.value = map.depthTexture; u.spotM.value.copy(s.shadow.matrix); u.spotPos.value.setFromMatrixPosition(s.matrixWorld); u.spotDir.value.setFromMatrixPosition(s.target.matrixWorld).sub(u.spotPos.value).normalize(); u.spotCol.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.intensity * W.spotAir); const a = s.angle; u.spotCone.value.set(Math.cos(a), Math.cos(a * (1 - s.penumbra))) }
        draw(mist, T.vol)
      }
      join.uniforms.tMain.value = T.main.texture; join.uniforms.tVol.value = T.vol.texture; draw(join, T.a)
      S.fxScene.visible = true; renderer.setRenderTarget(T.a); renderer.render(S.fxScene, cam)
      const dof = L.aperture > 0.01 && L.dof !== false
      if (dof) { const u = lens.uniforms; u.t.value = T.a.texture; u.focus.value = L.focus; u.aperture.value = L.aperture * T.lens.height / 4; u.maxR.value = Math.min(16, T.lens.height / 45); draw(lens, T.lens) }
      vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const fresh = cut; if (cut) { prev.copy(vp); cut = false }
      const m = move.uniforms; m.t.value = T.a.texture; m.tLens.value = T.lens.texture; m.useLens.value = dof ? 1 : 0; m.back.value.multiplyMatrices(prev, cam.matrixWorld); m.carryZ.value = fresh ? 0 : L.carryZ; m.carry.value.set(L.carry.x * dt, L.carry.y * dt, L.carry.z * dt, 0).applyMatrix4(prev); m.shutter.value = L.shutter * Math.min(2, (1 / 48) / Math.max(1e-3, dt) * 1); m.rip.value.set(L.rip.x, L.rip.y, L.rip.r); m.ripA.value.set(L.rip.w, L.rip.a); draw(move, T.b); prev.copy(vp)
      if (S.hands) { ctx.viewScene.visible = true; ctx.viewCamera.aspect = aspect.value; ctx.viewCamera.updateProjectionMatrix(); renderer.setRenderTarget(T.main); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(ctx.viewScene, ctx.viewCamera); lay.uniforms.t.value = T.main.texture; draw(lay, T.b) }
      bloom.strength = L.bloom; bloom.radius = 0.75; bloom.threshold = 1.0; bloom.render(renderer, null, T.b, dt, false)
      const f = fin.uniforms; f.t.value = T.b.texture; for (const k of ['fade', 'flash', 'vignette', 'grain', 'warmth', 'sat', 'exposure', 'lids', 'chroma']) f[k].value = L[k]; f.tint.value.copy(L.tint); f.lift.value.copy(L.lift)
      if (to) { draw(fin, to); renderer.setRenderTarget(null); return }
      renderer.setRenderTarget(null); renderer.setViewport(0, 0, size.w, size.h); renderer.setClearColor(0, 1); renderer.clear(); renderer.setViewport(rect.x, rect.y, rect.w, rect.h); quad.material = fin; quad.render(renderer); renderer.setViewport(0, 0, size.w, size.h)
    },
    /** Draws the last step once into one corner pixel of the window; the game paints over it in its next picture. */
    warm() { const a = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.setViewport(0, 0, 1, 1); quad.material = fin; quad.render(renderer); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.autoClear = a },
    dispose() { post.close(); for (const m of [clouds, mist, join, lens, move, lay, fin]) m.dispose(); quad.dispose() },
  }
  return post
}
