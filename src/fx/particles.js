import * as THREE from 'three'
import { FIRE_FRAMES } from './atlas.js'
import { STORM, uStorm } from '../world/storm.js'

// One pool for smoke, fire, dust, sparks, flashes and tracers. The CPU moves them, one instanced draw shows them.
// Premultiplied alpha lets glowing and covering particles share the draw and sort correctly against each other.
export const VOLUME = 0, FIRE = 1, GLOW = 2, LIT = 3           // kind: cloud, explosion film, light only, lit flat speck
export const FACE = 0, ALONG = 1, PLANE = 2                    // mode: faces the camera, stretched along its velocity, lies in a plane
const FIELDS = ['px', 'py', 'pz', 'vx', 'vy', 'vz', 'age', 'life', 's0', 's1', 'ease', 'r', 'g', 'b', 'a', 'fadeIn', 'fadeOut', 'rot', 'spin', 'kind', 'tile', 'mode',
  'drag', 'grav', 'wind', 'turb', 'ax', 'ay', 'az', 'stretch', 'heat', 'cool', 'sun', 'soft', 'floor', 'bounce', 'seed', 'erode']
export const F = Object.fromEntries(FIELDS.map((f, i) => [f, i]))
const S = FIELDS.length, OUT = 20, BUCKETS = 512

const VERT = /* glsl */`
attribute vec4 iA, iB, iC, iD, iE;
uniform mat4 reproj; uniform vec3 sunV, upV; uniform vec3 lPos[3]; uniform vec3 lCol[3]; uniform vec3 sunCol;
varying vec2 vUv; varying vec4 vCol; flat varying vec4 vK; varying vec4 vPrev; flat varying vec3 vSp, vSn, vUp, vDp, vDn, vDyn, vSun; varying float vNear, vFogZ; flat varying float vSoft, vErode; varying vec4 vSnow;
${STORM}
void main(){
  vUv = uv; vCol = iB; vK = vec4(iE.z, iC.y, iD.w, iE.w); vErode = iC.w; vSoft = iE.y;
  vec4 c = modelViewMatrix * vec4(iA.xyz, 1.);
  float cs = cos(iC.x), sn = sin(iC.x); vec3 X, Y, Z; vec2 q = position.xy; vec4 mv = c;
  if (iC.z < .5) { X = vec3(cs, sn, 0.); Y = vec3(-sn, cs, 0.); Z = vec3(0., 0., 1.); mv.xyz += (X * q.x + Y * q.y) * iA.w; }
  else if (iC.z < 1.5) {
    vec3 A = mat3(modelViewMatrix) * iD.xyz; float L = length(A); X = L > 1e-5 ? A / L : vec3(1., 0., 0.);
    vec3 toEye = normalize(-c.xyz); Y = cross(toEye, X); float yl = length(Y); Y = yl > 1e-4 ? Y / yl : vec3(0., 1., 0.); Z = cross(X, Y);
    mv.xyz += X * q.x * max(L, iA.w) + Y * q.y * iA.w; }
  else { Z = normalize(mat3(modelViewMatrix) * iD.xyz); vec3 t = abs(Z.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.); vec3 a = normalize(cross(t, Z)), b = cross(Z, a); X = a * cs + b * sn; Y = b * cs - a * sn; mv.xyz += (X * q.x + Y * q.y) * iA.w; }
  gl_Position = projectionMatrix * mv; vPrev = reproj * mv; vFogZ = -mv.z;
  vSnow = vec4(0., 0., 0., 1.); if (uStorm.x > .002) { vec3 at = cameraPosition + mv.xyz * mat3(viewMatrix); vSnow = vec4(stormTone(normalize(at - cameraPosition), 0.), stormLeft(at, cameraPosition)); }
  vNear = smoothstep(0., 1., (-c.z - .12) / clamp(iA.w * .55, .02, 1.4));       // thin out clouds the camera walks into
  vec3 l = vec3(dot(sunV, X), dot(sunV, Y), dot(sunV, Z)); vSp = max(l, 0.); vSn = max(-l, 0.); vSp *= vSp; vSn *= vSn;
  float fw = max(0., dot(normalize(c.xyz), sunV)); vSun = sunCol * iE.x * (1. + 1.6 * fw * fw * fw * fw);   // smoke against the sun glows
  vUp = vec3(dot(upV, X), dot(upV, Y), dot(upV, Z));
  vec3 dir = vec3(0.), col = vec3(0.); float w = 1e-4;
  for (int i = 0; i < 3; i++) { vec3 d = lPos[i] - c.xyz; float r2 = dot(d, d); float at = 1. / (r2 + .25 + iA.w * iA.w * .3); vec3 k = lCol[i] * at; col += k; float m = k.x + k.y; dir += d / sqrt(r2 + 1e-3) * m; w += m; }
  dir /= w; vec3 dl = vec3(dot(dir, X), dot(dir, Y), dot(dir, Z)); vDp = max(dl, 0.); vDn = max(-dl, 0.); vDp = vDp * vDp + .12; vDn = vDn * vDn + .12; vDyn = col;
}`
const FRAG = /* glsl */`
precision highp sampler3D;
uniform sampler2D tA, tB, tG, tDepth; uniform sampler3D tN; uniform vec2 nf; uniform float softOn; uniform vec3 sky, ground, fogCol; uniform vec3 fogP;
varying vec2 vUv; varying vec4 vCol; flat varying vec4 vK; varying vec4 vPrev; flat varying vec3 vSp, vSn, vUp, vDp, vDn, vDyn, vSun; varying float vNear, vFogZ; flat varying float vSoft, vErode; varying vec4 vSnow;
vec2 cell(float i, float n, vec2 uv){ return (vec2(mod(i, n), floor(i / n)) + clamp(uv, .004, .996)) / n; }
void main(){
  float soft = 1.;
  if (softOn > .5) { vec2 uv = vPrev.xy / vPrev.w * .5 + .5; if (uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) { float d = texture2D(tDepth, uv).x; float z = nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); soft = clamp((z - vPrev.w) / vSoft, 0., 1.); } }
  vec3 rgb; float al = 0.; float fade = soft * vNear;
  if (vK.x > 1.5) {
    float v = texture2D(tG, cell(vK.y, 4., vUv)).r; v *= v;
    if (vK.x < 2.5) { v *= vCol.a; vec3 hot = vec3(8.5, 4.3, 1.7) * pow(vec3(v), vec3(1.25, 1.65, 2.9)); rgb = mix(vCol.rgb * v, vCol.rgb * hot, vK.z) * fade; }
    else { al = v * vCol.a * fade; vec3 amb = sky * (.5 + .5 * vUp.y) + ground * .4; rgb = vCol.rgb * (amb + vSun * .7 + vDyn * .3) * al; }
  } else {
    vec3 n3 = vec3(vUv * 1.3 + vK.w * 17., vK.w * 5. + vErode * .9); float n = texture(tN, n3 * .5).r;
    vec2 uv = vUv + (vec2(n, texture(tN, n3 * .5 + .37).r) - .5) * .13 * vErode;
    vec4 a, b;
    if (vK.x < .5) { vec2 u = cell(vK.y, 8., uv); a = texture2D(tA, u); b = texture2D(tB, u); }
    else { float f = clamp(vK.y, 0., ${FIRE_FRAMES - 1}.), i = floor(f), k = f - i; vec2 u = cell(i, 8., uv), w = cell(min(i + 1., ${FIRE_FRAMES - 1}.), 8., uv); a = mix(texture2D(tA, u), texture2D(tA, w), k); b = mix(texture2D(tB, u), texture2D(tB, w), k); }
    // old smoke tears into wisps instead of fading as one flat disc
    float fine = texture(tN, vec3(vUv * 3.1 + vK.w * 9., vErode)).r, e = vErode * 1.15;
    float er = smoothstep(e - .42, e + .1, a.a * (.45 + n * .55 + fine * .35));
    al = a.a * er * vCol.a * fade;
    vec3 P = vec3(a.x, a.z, b.y), N = vec3(a.y, b.x, b.z);   // P: right, above, front   N: left, below, behind
    float sun = dot(P * P, vSp) + dot(N * N, vSn); sun *= 1.35; vec3 up = vUp * .5 + .5; float sk = dot(P, up) + dot(N, 1. - up), all = dot(P + N, vec3(1.));
    vec3 light = vSun * sun + (sky * sk + ground * (all - sk)) * .4 + vDyn * (dot(P, vDp) + dot(N, vDn));
    rgb = vCol.rgb * light * al;
    float h = b.a * vK.z; rgb += vec3(5.6, 1.85, .37) * pow(vec3(clamp(h, 0., 1.4)), vec3(1.3, 2., 3.4)) * er * fade * vCol.a;
  }
  float fog = fogP.z > 0. ? 1. - exp(-fogP.z * fogP.z * vFogZ * vFogZ) : fogP.y > 0. ? smoothstep(fogP.x, fogP.y, vFogZ) : 0.;
  rgb = mix(rgb, fogCol * al, fog); rgb = mix(vSnow.rgb * al, rgb, vSnow.a);
  gl_FragColor = vec4(rgb, al);
}`

export function createParticles(ctx, atlas, sky, { max = 2000, view = false } = {}) {
  const D = new Float32Array(max * S), out = new Float32Array(max * OUT)
  const bucket = new Uint16Array(max), heads = new Int32Array(BUCKETS), next = new Int32Array(max)
  let count = 0
  const buf = new THREE.InstancedInterleavedBuffer(out, OUT); buf.setUsage(THREE.DynamicDrawUsage)
  const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1)
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv)
  ;['iA', 'iB', 'iC', 'iD', 'iE'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)))
  geo.instanceCount = 0
  const u = {
    tA: { value: atlas.volA }, tB: { value: atlas.volB }, tG: { value: atlas.glyph }, tN: { value: atlas.noise }, tDepth: { value: null }, softOn: { value: 0 }, nf: { value: new THREE.Vector2(0.1, 900) },
    reproj: { value: new THREE.Matrix4() }, sunV: { value: new THREE.Vector3() }, upV: { value: new THREE.Vector3() }, sunCol: { value: sky.sun }, sky: { value: sky.up }, ground: { value: sky.down },
    lPos: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, lCol: { value: [0, 1, 2].map(() => new THREE.Color(0)) }, fogCol: { value: new THREE.Color() }, fogP: { value: new THREE.Vector3() }, uStorm,
  }
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false; mesh.renderOrder = 50; mesh.matrixAutoUpdate = false; mesh.name = view ? 'fx-particles-view' : 'fx-particles'
  const prevVP = new THREE.Matrix4(), m4 = new THREE.Matrix4()
  let havePrev = false
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const e = camera.matrixWorldInverse
    u.sunV.value.copy(sky.dir); u.upV.value.set(0, 1, 0)
    // particles in the hands are stored in world space too, so they stay behind when you turn
    const V = view ? ctx.camera.matrixWorldInverse : e
    u.sunV.value.transformDirection(V); u.upV.value.transformDirection(V)
    sky.lights?.forEach((l, i) => { u.lPos.value[i].setFromMatrixPosition(l.matrixWorld).applyMatrix4(V); u.lCol.value[i].copy(l.color).multiplyScalar(l.intensity / Math.PI) })
    // The world target is multisampled: its depth texture holds the last finished frame and is free to read
    // while this one is drawn. Reprojecting with the last camera keeps the soft edges in place when turning.
    const rt = renderer.getRenderTarget(), ok = !view && havePrev && camera === ctx.camera && rt && rt.samples > 0 && rt.depthTexture
    u.softOn.value = ok ? 1 : 0
    if (ok) { u.tDepth.value = rt.depthTexture; u.nf.value.set(camera.near, camera.far); u.reproj.value.multiplyMatrices(prevVP, camera.matrixWorld) }
    const f = ctx.scene.fog
    if (f && !view) { u.fogCol.value.copy(f.color); u.fogP.value.set(f.near || 0, f.far || 0, f.density || 0) } else u.fogP.value.set(0, 0, 0)
    mat.uniformsNeedUpdate = true
  }
  mesh.onAfterRender = (renderer, scene, camera) => { if (camera === ctx.camera) { prevVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); havePrev = true } }

  /** New particle; returns the offset of its record in `data`, or a spare record when the pool is full. Set the rest with F. */
  function add(kind, tile, x, y, z, vx, vy, vz, life, s0, s1) {
    let o
    if (count < max) o = count++ * S
    else { let best = 0, bt = -1; for (let i = 0; i < 24; i++) { const k = (Math.random() * max | 0) * S, t = D[k + 6] / D[k + 7]; if (t > bt) { bt = t; best = k } } o = best }
    D.fill(0, o, o + S)
    D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = vx; D[o + 4] = vy; D[o + 5] = vz
    D[o + F.life] = life; D[o + F.s0] = s0; D[o + F.s1] = s1; D[o + F.kind] = kind; D[o + F.tile] = tile
    D[o + F.r] = D[o + F.g] = D[o + F.b] = D[o + F.a] = 1; D[o + F.fadeOut] = 1; D[o + F.sun] = 1; D[o + F.soft] = 0.3; D[o + F.floor] = -1e4
    D[o + F.seed] = Math.random(); D[o + F.ease] = 3
    return o
  }
  function update(dt) {
    const wx = sky.wind.x, wz = sky.wind.z
    for (let i = 0; i < count; i++) {
      const o = i * S, age = (D[o + 6] += dt)
      if (age >= D[o + 7]) { count--; if (i < count) D.copyWithin(o, count * S, count * S + S); i--; continue }
      if (age < 0) continue
      const drag = D[o + F.drag], w = D[o + F.wind]
      if (drag > 0) { const k = Math.exp(-drag * dt); D[o + 3] = wx * w + (D[o + 3] - wx * w) * k; D[o + 4] *= k; D[o + 5] = wz * w + (D[o + 5] - wz * w) * k }
      D[o + 4] += D[o + F.grav] * dt
      const tb = D[o + F.turb]
      if (tb > 0) { const s = D[o + F.seed] * 40, t = age * 2.2; D[o + 3] += Math.sin(s + t + D[o + 1] * 1.3) * tb * dt; D[o + 4] += Math.sin(s * 1.7 + t * 1.2 + D[o] * 1.1) * tb * 0.6 * dt; D[o + 5] += Math.cos(s * 2.3 + t + D[o + 1]) * tb * dt }
      D[o] += D[o + 3] * dt; D[o + 1] += D[o + 4] * dt; D[o + 2] += D[o + 5] * dt
      D[o + F.rot] += D[o + F.spin] * dt
      if (D[o + 1] < D[o + F.floor]) { D[o + 1] = D[o + F.floor]; const b = D[o + F.bounce]; if (b > 0) { D[o + 4] = Math.abs(D[o + 4]) * b; D[o + 3] *= 0.6; D[o + 5] *= 0.6 } else D[o + 4] = 0 }
    }
  }
  let drawn = false; const after = mesh.onAfterRender; mesh.onAfterRender = (...a) => { drawn = true; after(...a) }
  function flush(camera) {
    // back to front with a bucket sort on distance
    const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], fx = -e[8], fy = -e[9], fz = -e[10]
    heads.fill(-1); let n = 0
    for (let i = 0; i < count; i++) {
      const o = i * S; if (D[o + 6] < 0) continue
      const d = (D[o] - cx) * fx + (D[o + 1] - cy) * fy + (D[o + 2] - cz) * fz
      if (d < -D[o + F.s1] - Math.abs(D[o + F.stretch]) - 4) continue
      const b = Math.min(BUCKETS - 1, Math.max(0, Math.log2(Math.max(d, 0.03) * 32) * 38 | 0))
      next[i] = heads[b]; heads[b] = i
    }
    for (let b = BUCKETS; b--;) for (let i = heads[b]; i >= 0; i = next[i]) {
      const o = i * S, q = n++ * OUT, age = D[o + 6], t = Math.min(1, age / D[o + 7]), k = D[o + F.ease]
      const g = k > 0.01 ? (1 - Math.exp(-k * t)) / (1 - Math.exp(-k)) : t
      const kind = D[o + F.kind], mode = D[o + F.mode], fi = D[o + F.fadeIn]
      out[q] = D[o]; out[q + 1] = D[o + 1]; out[q + 2] = D[o + 2]; out[q + 3] = D[o + F.s0] + (D[o + F.s1] - D[o + F.s0]) * g
      out[q + 4] = D[o + F.r]; out[q + 5] = D[o + F.g]; out[q + 6] = D[o + F.b]
      out[q + 7] = D[o + F.a] * (fi > 0 ? Math.min(1, age / fi) : 1) * (D[o + F.fadeOut] > 0 ? Math.pow(1 - t, D[o + F.fadeOut]) : 1)
      out[q + 8] = D[o + F.rot]; out[q + 9] = kind === FIRE ? D[o + F.tile] + Math.pow(t, 0.62) * (FIRE_FRAMES - 1 - D[o + F.tile]) : D[o + F.tile]
      out[q + 10] = mode; out[q + 11] = D[o + F.erode] * t
      const st = D[o + F.stretch]
      if (mode === ALONG && st > 0) { const vx = D[o + 3], vy = D[o + 4], vz = D[o + 5]; out[q + 12] = vx * st; out[q + 13] = vy * st; out[q + 14] = vz * st } else { out[q + 12] = D[o + F.ax]; out[q + 13] = D[o + F.ay]; out[q + 14] = D[o + F.az] }
      out[q + 15] = D[o + F.heat] * (D[o + F.cool] > 0 ? Math.pow(1 - t, D[o + F.cool]) : 1)
      out[q + 16] = D[o + F.sun]; out[q + 17] = Math.max(0.02, D[o + F.soft]); out[q + 18] = kind; out[q + 19] = D[o + F.seed]
    }
    if (!n && !drawn) { out.fill(0, 0, OUT); n = 1 }                 // one empty particle until the shader has been used once
    geo.instanceCount = n; if (view) mesh.visible = n > 0
    buf.clearUpdateRanges(); if (n) { buf.addUpdateRange(0, n * OUT); buf.needsUpdate = true }
    if (view) { mesh.matrix.copy(camera.matrixWorldInverse); mesh.matrixWorldNeedsUpdate = true }
  }
  ;(view ? ctx.viewScene : ctx.scene).add(mesh)
  return { data: D, add, update, flush, mesh, clear() { count = 0 }, get count() { return count } }
}
