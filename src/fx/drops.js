import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { chuteMaterial } from '../intro/cloth.js'
import { MODELS } from '../shared/models.js'
import { partsOf } from '../world/baked.js'
import { wrapMaterial, SHEET, BAND } from '../world/wraps.js'
import { PRINT } from '../world/prints.js'
import { F, VOLUME, GLOW } from './particles.js'
import { GLYPH, TILE } from './atlas.js'
import { SNOW } from './impacts.js'

// A supply drop (match/drops.js): the present, and the parachute it hangs under. The cloth is sewn once; how it streams, opens, breathes, tips over and
// lies down in the snow is worked out in the vertex shader, so a present costs nothing on the processor. Cloth and ropes are one draw, the present another.
const rnd = (a, b) => a + Math.random() * (b - a), ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
const G = 16, K = 6, M = 13, R = 2.55, LONG = 3.05        // gores, corners across one, corners from the top to the rim, radius of the open canopy, length of a gore along the cloth
const SIZE = 1.24, TOP = SIZE * 0.97, LINE = 5.0           // the present, and how high above the ground the rim stands
const LOOK = { firework: [PRINT.stars, SHEET.navy, BAND.gold, 0.31], snowball: [PRINT.flakes, SHEET.red, BAND.green, 0.77] } // whoever has seen both knows from the paper what is inside

const CLOTH = /* glsl */`
uniform vec4 uOpen; uniform vec4 uLie; uniform float uClock; // uOpen: how full, how much it lies, trapped air, how much is sunk in the snow   uLie: which way it falls (x, z), slope of the ground there, 1 = the present is gone and the cords drop
float hs(float n){ return fract(sin(n*127.1)*43758.5453); }
/** A point of the canopy: a round the axis, u from the top to the rim, m 0 at the seams .. 1 in the middle of a gore. */
vec3 cloth(float a, float u, float m){
  float f = uOpen.x, t = uClock, r0 = mix(.30, ${R.toFixed(2)}, pow(f, 1.3))*(1.+.022*sin(t*3.1)*f), h = mix(3.0, 1.62, f), th = mix(.05, 1.42, u);
  float w = (1.-f)*(sin(a*5.+u*7.+t*26.)*.28+sin(a*22.-u*9.+t*17.)*.10)+.012*sin(a*48.+u*5.)*u+.02*u*u*sin(a*3.+t*2.3)*f;
  float r = mix(u*.4+.1, sin(th)*1.02, min(1., f*1.2))*r0*(1.+m*.085*f)*(1.+w), y = ${LINE.toFixed(1)}+mix((1.-u)*h, cos(th)*h-h*.15, f)-m*u*.20*f+(1.-f)*sin(t*31.+u*9.)*.2;
  vec3 p = vec3(cos(a)*r+sin(t*2.1+a)*.05*r0*u, y, sin(a)*r);
  if (uOpen.y > .0) { // it tips over with the wind and lies down: the side away from the present first, the rest pulled after it
    vec2 d = uLie.xy, e = vec2(-d.y, d.x); float along = cos(a)*d.x+sin(a)*d.y, across = cos(a)*e.x+sin(a)*e.y, k = clamp(uOpen.y*1.55-.55*(.5-.5*along*u), 0., 1.); k = k*k*(3.-2.*k);
    float q = u*${(R * 0.98).toFixed(2)}*(1.+.16*sin(a*3.+1.7)+.07*sin(a*7.)), x = 3.35+along*q*1.12, z = across*q*.80;
    float f1 = sin(x*4.1+sin(z*2.3)*1.6+a*.7), f2 = sin(z*6.3-x*2.2+2.*f1), f3 = sin(a*16.+u*3.), fold = .5+.5*f1; fold = fold*fold*.15+.055*(.5+.5*f2)+.022*f3*u; // long folds across the wind, small ones over them
    float air = uOpen.z*(1.-u*u)*(.62+.10*sin(t*4.3+a*2.)), lift = uOpen.z*.10*u*max(0., sin(a*2.+t*7.))*step(.2, u);
    vec3 l = vec3(d.x*x+e.x*z, .035+fold*smoothstep(1.02,.86,u)+air+lift-uOpen.w*.24+uLie.z*x, d.y*x+e.y*z);
    float s = sin(k*3.1416); p = mix(p, l, vec3(k, k*k*(3.-2.*k), k)); p.xz += d*s*.7; p.y += s*.12*sin(a*5.+t*9.);
  }
  return p;
}`
const PLACE = /* glsl */`
  vec3 gP, gQ; float wide = 1.;
  if (aRope.x < .5) {
    float i = floor(aC.x), c = aC.x-i, a = aC.x*${(Math.PI * 2 / G).toFixed(6)}, m = pow(max(sin(c*3.14159), 1e-4), .8), e = c > .96 ? -.03 : .03; gP = cloth(a, aC.y, m);
    vec3 da = cloth(a+e*${(Math.PI * 2 / G).toFixed(6)}, aC.y, pow(max(sin((c+e)*3.14159), 1e-4), .8))-gP; float v = aC.y > .97 ? -.03 : .03; vec3 du = cloth(a, aC.y+v, m)-gP; gQ = normalize(cross(du, da)*sign(e)*sign(v)+vec3(0., 1e-6, 0.)); wide = length(da)/.03;
  } else { // a cord from a corner of the present to the end of a seam
    float a = aC.x*${(Math.PI * 2 / G).toFixed(6)}, t = aC.y; vec3 to = cloth(a, 1., 0.), at = vec3(cos(a) < 0. ? -${(SIZE * 0.43).toFixed(3)} : ${(SIZE * 0.43).toFixed(3)}, ${TOP.toFixed(3)}, sin(a) < 0. ? -${(SIZE * 0.43).toFixed(3)} : ${(SIZE * 0.43).toFixed(3)}), d = to-at;
    { vec3 low = vec3(at.x*(1.+uLie.w), .02, at.z*(1.+uLie.w)); at = mix(at, low, uLie.w); d = to-at; } vec3 n = normalize(d), s = normalize(cross(n, vec3(.31,.2,.93))), b = cross(n, s); gQ = s*cos(aRope.y)+b*sin(aRope.y); gP = at+d*t; float slack = max(uOpen.y, 1.-uOpen.x);
    gP.y -= 4.*t*(1.-t)*slack*(1.1+.5*hs(aC.x)); gP += vec3(sin(t*7.+aC.x*3.), 0., cos(t*6.+aC.x*5.))*4.*t*(1.-t)*slack*.22; gP.y = max(gP.y, mix(-9., .02+.02*hs(aC.x), step(.2, uOpen.y)));
    gP += gQ*max(.0075, length((modelMatrix*vec4(gP, 1.)).xyz-cameraPosition)*.00055);
  }`

function sew() {
  const C = [], Q = [], I = [], P = []
  for (let i = 0; i < G; i++) for (let k = 0; k < K; k++) for (let j = 0; j < M; j++) { C.push(i + Math.min(0.9999, k / (K - 1)), j / (M - 1), 1, 0); Q.push(0, 0) }
  for (let i = 0; i < G; i++) for (let k = 0; k < K - 1; k++) for (let j = 0; j < M - 1; j++) { const a = (i * K + k) * M + j, b = a + M; I.push(a, a + 1, b, b, a + 1, b + 1) }
  const N = 9, S = 3; for (let i = 0; i < G; i++) { const o = C.length / 4; for (let j = 0; j <= N; j++) for (let s = 0; s < S; s++) { C.push(i, j / N, 1, 0); Q.push(1, s / S * Math.PI * 2) } for (let j = 0; j < N; j++) for (let s = 0; s < S; s++) { const a = o + j * S + s, b = o + j * S + (s + 1) % S; I.push(a, b, a + S, b, b + S, a + S) } }
  for (let i = 0; i < C.length / 4; i++) P.push(0, 0, 0)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aRope', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); return g
}
function clothMaterials(U) {
  const mat = chuteMaterial(LONG), own = mat.onBeforeCompile
  mat.onBeforeCompile = (s) => {
    own(s); Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aRope; varying float vCord;\n${CLOTH}`).replace('#include <beginnormal_vertex>', `${PLACE}\nvec3 objectNormal = gQ;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = gP; vCord = aRope.x;').replace('vC = aC;', 'vC = aC; vC.z = wide; vC.w = max(1.-uOpen.x, uOpen.y*.8);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCord; uniform vec4 uOpen;')
      // in the end it is snowed over: from the hollows, then everywhere
      .replace('diffuseColor.rgb = col;', `if (vCord > .5) { float tw = .5+.5*sin(vC.y*900.); col = vec3(.50,.47,.40)*(.7+.4*tw*fadeAt(fwidth(vC.y*900.))); cThin = 0.; cH = 0.; }
        float bury = smoothstep(.0, .22, uOpen.w*1.25-cf(q*1.7+3.)*.9+cf(q*9.)*.12-.02); col = mix(col, vec3(.72,.77,.85), bury); cThin *= 1.-bury; cH *= 1.-bury; diffuseColor.rgb = col;`)
  }
  mat.customProgramCacheKey = () => 'fx-chute'
  const deep = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); deep.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC; attribute vec2 aRope;\n${CLOTH}`).replace('#include <begin_vertex>', `${PLACE}\nvec3 transformed = gP;`) }; deep.customProgramCacheKey = () => 'fx-chute-deep'
  return [mat, deep]
}
/** The wrapped gift of the port, bigger and with its best bow. Without the models a plain red box. */
function gift(ctx) {
  const A = MODELS.gifts, world = ctx.world.firWorld, look = new THREE.InstancedBufferAttribute(new Float32Array(4), 4); let geo = null, mat = null
  if (A?.parts && world?.prints) {
    const parts = partsOf(A.parts), box = parts.g5?.clone(), bow = (parts.bow || parts.bowlite)?.clone()
    if (box && bow) { bow.computeBoundingBox(); const b = bow.boundingBox, k = 0.74 / (b.max.x - b.min.x); geo = mergeGeometries([box, bow.translate(0, -b.min.y, 0).rotateY(0.68).scale(k, k, k).translate(0, 1.095, 0)]).scale(SIZE / 1.1, SIZE / 1.1, SIZE / 1.1); mat = wrapMaterial({ orm: A.giftsOrm, normal: A.giftsNormal }, world.prints, world, { snow: 0 }) }
  }
  if (!geo) { geo = new THREE.BoxGeometry(SIZE, SIZE, SIZE).translate(0, SIZE / 2, 0); mat = new THREE.MeshStandardMaterial({ color: 0xa3202a, roughness: 0.5 }) }
  geo.setAttribute('iLook', look); return { geo, mat, look }
}

export function createDropFx(ctx, { world: P, I, lights, sunAt, party, later }) {
  const D = P.data, U = { uOpen: { value: new THREE.Vector4(0, 0, 0, 0) }, uLie: { value: new THREE.Vector4(1, 0, 0, 0) }, uClock: { value: 0 } }, O = U.uOpen.value, up = new THREE.Vector3(0, 1, 0)
  const [cmat, deep] = clothMaterials(U), chute = new THREE.Mesh(sew(), cmat); chute.name = 'fx-chute'; chute.customDepthMaterial = deep; chute.castShadow = chute.receiveShadow = true; chute.frustumCulled = false
  const box = gift(ctx), present = new THREE.InstancedMesh(box.geo, box.mat, 1); present.name = 'fx-present'; present.castShadow = present.receiveShadow = true; present.frustumCulled = false; const none = new THREE.Matrix4().makeScale(0, 0, 0); present.setMatrixAt(0, none)
  let warm = 0; chute.onAfterRender = () => { warm |= 1 }; present.onAfterRender = () => { warm |= 2 }; ctx.scene.add(chute, present); chute.scale.setScalar(1e-4)
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4(), axis = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3()
  const turn = new THREE.Quaternion()
  let drop = null, state = 'off', t = 0, fallen = 0, ends = 0, yaw = 0, bump = 0, glitter = 0, wob = 0

  const spark = (x, y, z, vx, vy, vz, life, size, r, g, b) => { const o = P.add(GLOW, GLYPH.glint, x, y, z, vx, vy, vz, life, size, size * 0.3); D[o + F.r] = r; D[o + F.g] = g; D[o + F.b] = b; D[o + F.grav] = -0.5; D[o + F.drag] = 1.2; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-2, 2); D[o + F.fadeOut] = 0.9; D[o + F.fadeIn] = 0.1; D[o + F.soft] = 0.05 }
  /** Which way the canopy falls over: with the wind, unless something stands there. */
  function side(g) {
    let best = 0, bs = -1; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = Math.cos(a), z = Math.sin(a); let free = 7; for (const w of [-1.6, 0, 1.6]) for (const y of [0.45, 1.5]) { const h = ctx.physics.raycast(v.set(g.x - z * w, g.y + y, g.z + x * w), axis.set(x, 0, z), 7, 'blocksMove'); if (h) free = Math.min(free, h.distance) }
      const k = Math.min(free, 6) + (x * 0.9 + z * 0.4) * 0.8; if (k > bs) { bs = k; best = a } }
    U.uLie.value.set(Math.cos(best), Math.sin(best), 0, 0)
  }
  function coming(d) { drop = d; state = 'coming'; t = 0; fallen = ends = 0; O.set(0, 0, 0, 0); yaw = d.serial * 2.4; bump = 0; box.look.array.set(LOOK[d.weaponId] || LOOK.firework); box.look.needsUpdate = true; side(d.ground) }
  function landed(d) {
    if (d !== drop) return; state = 'landed'; t = 0; bump = 1
    const g = d.ground, sun = sunAt(v.copy(g).setY(g.y + 0.4), null); I.basis(up)
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + rnd(-0.12, 0.12), r = SIZE * 0.55, k = rnd(1.6, 3.4), o = I.puff(g.x + Math.cos(a) * r, g.y + 0.08, g.z + Math.sin(a) * r, { along: rnd(0.5, 1.7), side: 0.2, s0: 0.22, s1: rnd(0.9, 1.7), life: rnd(1.1, 2.3), a: 0.62, c: SNOW, sun, grav: -0.9, drag: 2.6, soft: 0.3 }); D[o + F.vx] += Math.cos(a) * k; D[o + F.vz] += Math.sin(a) * k }
    // a wall of powder that rolls outwards and hangs in the air for a while, and what it throws straight up
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283 + rnd(-0.15, 0.15), k = rnd(3.8, 6.4), o = I.puff(g.x + Math.cos(a) * 0.9, g.y + 0.22, g.z + Math.sin(a) * 0.9, { along: rnd(0.35, 0.95), side: 0.3, s0: 0.5, s1: rnd(2.1, 3.3), life: rnd(2.2, 4), a: rnd(0.3, 0.46), c: SNOW, sun, grav: -0.12, drag: 1.9, soft: 0.5 }); D[o + F.vx] += Math.cos(a) * k; D[o + F.vz] += Math.sin(a) * k }
    for (let i = 0; i < 8; i++) { const a = rnd(0, 6.28); I.puff(g.x + Math.cos(a) * 0.75, g.y + 0.3, g.z + Math.sin(a) * 0.75, { along: rnd(2.2, 4.4), side: 0.5, s0: 0.3, s1: rnd(1.1, 1.9), life: rnd(1, 1.9), a: 0.5, c: SNOW, sun, grav: -3, drag: 1.7, soft: 0.3 }) }
    for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), o = I.puff(g.x + Math.cos(a) * 1.05, g.y + 0.1, g.z + Math.sin(a) * 1.05, { along: rnd(2.4, 4.6), side: 0.5, s0: 0.1, s1: rnd(0.2, 0.36), life: rnd(0.5, 0.9), a: 0.8, c: SNOW, sun, grav: -6, drag: 2.2, thick: true, soft: 0.05 }); D[o + F.vx] += Math.cos(a) * 2.6; D[o + F.vz] += Math.sin(a) * 2.6 }
  }
  function taken(d) {
    if (d !== drop) return; state = 'open'; t = 0; const g = d.ground
    party(g.x, g.y + 0.9, g.z, 46, 9, 0.8, g.y + 0.03); I.basis(up); lights.flash(g.x, g.y + 1.3, g.z, { color: 0xffc070, power: 26, range: 8, life: 0.7, curve: 1.6 })
    for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), k = rnd(0.6, 3); spark(g.x, g.y + 0.9, g.z, Math.cos(a) * k, rnd(1.5, 5), Math.sin(a) * k, rnd(0.7, 1.7), rnd(0.2, 0.55), 9, 5.6, 1.9) }
    for (let i = 0; i < 7; i++) I.puff(g.x + rnd(-0.4, 0.4), g.y + 0.3, g.z + rnd(-0.4, 0.4), { along: rnd(0.6, 1.8), side: 0.9, s0: 0.3, s1: rnd(0.8, 1.3), life: rnd(0.6, 1.2), a: 0.4, c: SNOW, sun: 0.6, grav: -0.6, drag: 3 })
  }
  function gone(d, quiet) { if (d !== drop) return; if (quiet) { state = 'off'; drop = null } else { taken(d) } }
  ctx.events.on('drop:coming', ({ drop: d }) => coming(d)); ctx.events.on('drop:landed', later(({ drop: d }) => landed(d))); ctx.events.on('drop:taken', later(({ drop: d }) => taken(d))); ctx.events.on('drop:gone', ({ drop: d, quiet }) => gone(d, quiet))
  ctx.events.on('match:state', ({ state: s_ }) => { if (s_ === 'menu' || s_ === 'countdown') { state = 'off'; drop = null } })

  function update(dt) {
    const on = !!drop && state !== 'off' && state !== 'coming'
    if (state === 'coming' && drop.state !== 'coming') state = 'air'
    chute.visible = on || !(warm & 1); present.visible = (on && state !== 'open') || !(warm & 2)
    if (!on) return
    t += dt; U.uClock.value += dt; const now = ctx.time.now, d = drop, g = d.ground
    if (state === 'air') {
      const k = (now - d.chuteAt) / 0.9; O.x = k < 0 ? 0.02 : Math.min(1.12, ease(k) * (1 + 0.12 * Math.sin(Math.min(1, k * 0.7) * Math.PI))); if (k > 1) O.x += (1 - O.x) * Math.min(1, (k - 1) * 0.8)
      wob = Math.sin(now * 1.25 + yaw) * 0.115 * Math.min(1, Math.max(0, d.height / 5)) + (k < 0.6 ? Math.sin(now * 9) * 0.05 * Math.max(0, 1 - k) : 0); p.copy(d.position)
      for (glitter += dt * 26; glitter > 1; glitter--) spark(p.x + rnd(-0.7, 0.7), p.y + rnd(-0.2, 1.4), p.z + rnd(-0.7, 0.7), rnd(-0.3, 0.3), rnd(-0.6, 0.4), rnd(-0.3, 0.3), rnd(1.2, 2.8), rnd(0.14, 0.42), 8, 5, 1.8)
      if (d.height < 1.6 && Math.random() < dt * 40) { I.basis(up); const a = rnd(0, 6.28); const o = I.puff(g.x + Math.cos(a), g.y + 0.05, g.z + Math.sin(a), { along: 0.2, side: 0.2, s0: 0.2, s1: 0.8, life: 0.9, a: 0.3, c: SNOW, sun: 0.6, grav: -0.2 }); D[o + F.vx] += Math.cos(a) * 2; D[o + F.vz] += Math.sin(a) * 2 }
    } else {
      wob *= Math.exp(-dt * 5); p.copy(g); O.x = Math.max(0.55, 1 - Math.max(0, t - 0.15) * 0.3); if (state === 'landed') { fallen = Math.min(1, fallen + dt / 1.6); if (Math.random() < dt * 5) spark(p.x + rnd(-0.8, 0.8), p.y + rnd(0.1, 1.5), p.z + rnd(-0.8, 0.8), 0, rnd(0.2, 0.6), 0, rnd(1.2, 2.4), rnd(0.12, 0.3), 7, 4.4, 1.6) }
      else fallen = Math.min(1, fallen + dt / 1.6)
      O.y = fallen; O.z = fallen < 1 ? 1 : O.z * Math.exp(-dt * 0.55)
      if (state === 'open') { ends += dt; U.uLie.value.w = Math.min(1, ends * ends * 6); O.w = ease((ends - 7) / 9); if (ends > 16.5) { state = 'off'; drop = null; return } }
    }
    // the whole of it swings about the middle of the canopy
    axis.set(Math.sin(yaw * 1.7), 0, Math.cos(yaw * 1.7)); q.setFromAxisAngle(axis, wob); c.set(0, LINE + 0.4, 0); v.copy(c).applyQuaternion(q).negate().add(c).add(p)
    chute.position.copy(v); chute.quaternion.copy(q); chute.scale.setScalar(1); U.uLie.value.z = 0; if (state !== 'open') U.uLie.value.w = 0
    // the present: turns a little on its cords, gives a little when it lands, shakes while somebody opens it, and swells before it bursts
    bump *= Math.exp(-dt * 7); const work = state === 'landed' ? d.progress : 0, sh = work * work * 0.05, sq = 1 - bump * 0.16 * Math.cos(t * 17) + sh * Math.sin(now * 47) * 0.5
    if (state !== 'open') { p.copy(v); s.set(1 / Math.sqrt(sq) + work * 0.03, sq + work * 0.05, 1 / Math.sqrt(sq) + work * 0.03); axis.set(0, 1, 0); m.makeRotationAxis(axis, sh * Math.sin(now * 39)); q.multiply(turn.setFromRotationMatrix(m)); present.setMatrixAt(0, m.compose(p, q, s)); present.instanceMatrix.needsUpdate = true }
  }
    return { update, chute, present, clear() { state = 'off'; drop = null } }
}
