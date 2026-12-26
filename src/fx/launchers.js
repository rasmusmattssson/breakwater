import * as THREE from 'three'
import { F, VOLUME, FIRE, GLOW, FACE, ALONG } from './particles.js'
import { GLYPH, TILE, DECAL } from './atlas.js'
import { SNOW } from './impacts.js'
import { createRng } from '../core/rng.js'
import { isLow, onBack } from '../core/physics.js'
import { snowMaterial } from '../weapons/projectiles.js'

// What snowballs and rockets do to the eye: tails while they fly (read from ctx.weapons.flying), snow that bursts and stays on walls and coats,
// and fireworks. Uses the pools of index.js. Its own: one instanced draw for the snow that sticks.
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0]
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), BACK = new V3(0, 0, 1), WHITE = new THREE.Color(0.8, 0.85, 0.94)
// one rocket, one set: the big shell, the heart inside it, the glitter at the end. Light: what it throws on the snow around.
// Deep colours: anything brighter is turned white by the tone mapping and the glow around it.
const RED = [6.5, 0.16, 0.1], GOLD = [6.4, 2.5, 0.28], GREEN = [0.16, 5.2, 0.5], BLUE = [0.16, 0.9, 8.5], WARM = [7, 5.4, 3.2], ROSE = [6.2, 0.2, 2.6]
const SETS = [{ big: RED, heart: GOLD, end: GOLD, light: 0xff2810 }, { big: GREEN, heart: RED, end: WARM, light: 0x1cff48 }, { big: BLUE, heart: GOLD, end: WARM, light: 0x2450ff }, { big: GOLD, heart: BLUE, end: GOLD, light: 0xff9420 }, { big: ROSE, heart: GREEN, end: ROSE, light: 0xff2090 }]
const STUCK = 72, STAY = 42, ON_COAT = 7

export function createLauncherFx(ctx, { world: P, view, I, decals, solids, lights, sunAt, party, later }) {
  const D = P.data, v = new V3(), n = new V3(), d = new V3(), side = new V3(), up = new V3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), sc = new V3()
  const put = (kind, tile, x, y, z, vx, vy, vz, life, s0, s1, set) => { const o = P.add(kind, tile, x, y, z, vx, vy, vz, life, s0, s1); for (const k in set) D[o + F[k]] = set[k]; return o }
  let turn = 0

  // ---- snow that sticks: lumpy heaps with a ragged rim, one shape turned and stretched ----
  const slots = Array.from({ length: STUCK }, () => ({ on: false, actor: null, at: new V3(), n: new V3(), size: 0, rot: 0, thick: 1, wide: 1, t: 0, life: 0 }))
  const heap = new THREE.InstancedMesh(heapShape(), snowMaterial({ roughness: 0.9 }), STUCK), NONE = new THREE.Matrix4().makeScale(0, 0, 0)
  heap.name = 'fx-snow-stuck'; heap.frustumCulled = false; heap.receiveShadow = true; heap.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < STUCK; i++) heap.setMatrixAt(i, NONE)
  ctx.scene.add(heap); let next = 0, seen = false, live = 0; heap.onAfterRender = () => { seen = true } // drawn once while empty, so its shader is ready
  function stick(at, normal, size, life, actor = null) {
    const s = slots[next]; next = (next + 1) % STUCK; const soon = slots[(next + 8) % STUCK]; if (soon.on) soon.life = Math.min(soon.life, soon.t + 1.2) // the next ones to be used again melt first
    s.on = true; s.actor = actor; s.at.copy(at); s.n.copy(normal).normalize(); s.size = size; s.rot = rnd(0, 6.28); s.thick = rnd(0.75, 1.15); s.wide = rnd(0.8, 1.15); s.t = 0; s.life = life * rnd(0.85, 1.15); s.moved = true
  }
  function onWall(p, normal, k) {
    stick(p, normal, rnd(0.3, 0.38) * k, STAY); I.basis(normal); const a = I.t1.clone(), b = I.t2.clone()
    for (let i = 0; i < 5; i++) { // drops around it, each on whatever is really there
      const r = rnd(0.17, 0.42) * k, w = i * 1.26 + rnd(-0.4, 0.4); v.copy(p).addScaledVector(a, Math.cos(w) * r).addScaledVector(b, Math.sin(w) * r).addScaledVector(normal, 0.14)
      const h = ctx.physics.raycast(v, d.copy(normal).negate(), 0.3); if (h && h.surface !== 'water') stick(h.point, h.normal, rnd(0.05, 0.13) * k, STAY)
    }
  }
  /** On a soldier: kept in the space of the body, so it goes where they go. */
  function onCoat(a, p, dir) {
    if (isLow(a)) { // along the back, as if he stood: 0 at the feet, 1 at the head
      const s = Math.sin(a.prone.yaw), c = Math.cos(a.prone.yaw), x = p.x - a.position.x, z = p.z - a.position.z, side = Math.max(-0.16, Math.min(0.16, x * c - z * s)), back = Math.max(0.05, Math.min(1.4, x * s + z * c))
      for (let i = 0; i < 7; i++) { v.set(side + (i ? rnd(-0.12, 0.12) : 0), 1 - (back + (i ? rnd(-0.2, 0.2) : 0)) / 1.5, 0.11); d.set(v.x * 3, 0.15, 1); stick(v, d, i ? rnd(0.08, 0.16) : 0.27, ON_COAT, a) }
      return
    }
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), flat = n.set(-dir.x, 0, -dir.z).normalize()
    for (let i = 0; i < 7; i++) {
      const turnBy = i ? rnd(-0.8, 0.8) : 0, x = flat.x * Math.cos(turnBy) - flat.z * Math.sin(turnBy), z = flat.x * Math.sin(turnBy) + flat.z * Math.cos(turnBy), high = p.y - a.position.y + (i ? rnd(-0.22, 0.16) : 0), r = high > 1.45 ? 0.12 : high < 0.8 ? 0.13 : 0.2
      v.set((x * c - z * s) * r, high / (a.height || 1.8), (x * s + z * c) * r); d.set(x * c - z * s, 0.15, x * s + z * c); stick(v, d, i ? rnd(0.08, 0.16) : 0.27, ON_COAT, a)
    }
  }
  function crumble(s, at) { for (let i = 0; i < 2; i++) solids.chips.add(at.x, at.y, at.z, rnd(-0.4, 0.4), rnd(-0.2, 0.4), rnd(-0.4, 0.4), 0.02, 0.016, 0.02, WHITE, rnd(0.8, 1.4), s.actor ? s.actor.position.y : at.y - 1).bounce = 0.05 }
  function stuck(dt) {
    let any = false, dirty = false, last = 0; live = 0
    for (let i = 0; i < STUCK; i++) {
      const s = slots[i]; if (!s.on) continue
      any = true; live++; last = i + 1; s.t += dt; let k = Math.min(1, s.t / 0.05) * Math.min(1, (s.life - s.t) / 1.2); const a = s.actor
      if (k <= 0 || (a && !a.alive)) { if (a) { place(s); crumble(s, v) } s.on = false; heap.setMatrixAt(i, NONE); dirty = true; continue }
      if (!a && !s.moved && k >= 1) continue
      s.moved = k < 1; place(s); if (a?.isPlayer) k = 0
      q.setFromUnitVectors(BACK, n).multiply(q2.setFromAxisAngle(BACK, s.rot)); heap.setMatrixAt(i, m.compose(v, q, sc.set(s.size * s.wide * k, s.size * k, s.size * s.thick * k))); dirty = true
    }
    if (dirty) heap.instanceMatrix.needsUpdate = true
    heap.count = Math.max(1, last); heap.visible = any || !seen
  }
  function place(s) {
    const a = s.actor; if (!a) { v.copy(s.at); n.copy(s.n); return }
    if (isLow(a)) { const y = Math.sin(a.prone.yaw), c = Math.cos(a.prone.yaw), k = (1 - s.at.y) * 1.5; onBack(a, k, 0.17 + s.at.z, v); v.x += s.at.x * c; v.z -= s.at.x * y; n.set(s.n.x * c - s.n.y * y, s.n.z, -s.n.x * y - s.n.y * c).normalize(); return }
    const y = Math.sin(a.yaw), c = Math.cos(a.yaw); v.set(a.position.x + s.at.x * c + s.at.z * y, a.position.y + s.at.y * (a.height || 1.8), a.position.z - s.at.x * y + s.at.z * c); n.set(s.n.x * c + s.n.z * y, s.n.y, -s.n.x * y + s.n.z * c)
  }

  // ---- a snowball bursts ----
  function snow({ point: p, normal, dir, surface, actor }) {
    if (surface === 'water') return I.splash(p, 0.9)
    const dist = p.distanceTo(ctx.camera.position), lod = dist > 40 ? 0.4 : dist > 22 ? 0.7 : 1, sun = sunAt(p, normal), g = ctx.physics.groundAt(p.x, p.z, p.y + 0.1, 8), floor = g ? g.y : -1e4
    I.basis(normal); const x = p.x + normal.x * 0.05, y = p.y + normal.y * 0.05, z = p.z + normal.z * 0.05
    for (let i = 0; i < 2; i++) I.puff(x, y, z, { along: rnd(1.4, 2.6), side: 1.2, s0: 0.2, s1: rnd(0.8, 1.1), life: rnd(0.3, 0.45), a: 0.95, c: SNOW, sun, grav: -2.5, drag: 5, thick: true, soft: 0.05 }) // the ball itself comes apart
    for (let i = 0; i < Math.round(9 * lod); i++) I.puff(x, y, z, { along: rnd(0.3, 3.2), side: 3.4, s0: 0.16, s1: rnd(0.7, 1.35), life: rnd(0.7, 1.5), a: 0.62, c: SNOW, sun, grav: -1.1, drag: 4.2, soft: 0.1 })
    for (let i = 0; i < Math.round(12 * lod); i++) { // jets of powder along the wall
      const a = rnd(0, 6.28), s = rnd(3, 6.5), o = I.puff(x, y, z, { along: rnd(0.4, 1.6), side: 0, s0: 0.05, s1: rnd(0.2, 0.42), life: rnd(0.24, 0.48), a: 0.85, c: SNOW, sun, grav: -5, drag: 4.5, thick: true, soft: 0.04 })
      D[o + F.vx] += (I.t1.x * Math.cos(a) + I.t2.x * Math.sin(a)) * s; D[o + F.vy] += (I.t1.y * Math.cos(a) + I.t2.y * Math.sin(a)) * s; D[o + F.vz] += (I.t1.z * Math.cos(a) + I.t2.z * Math.sin(a)) * s; D[o + F.mode] = ALONG; D[o + F.stretch] = 0.06
    }
    I.chips(x, y, z, Math.round(16 * lod), 0.03, 3.4, [0.8, 0.85, 0.94], 1.5, { floor, spread: 1.4, flat: 0.8 })
    for (let i = 0; i < 6 * lod; i++) put(GLOW, GLYPH.glint, x, y, z, normal.x * 1.5 + rnd(-2, 2), normal.y * 1.5 + rnd(0, 2.4), normal.z * 1.5 + rnd(-2, 2), rnd(0.5, 1.1), 0.06, 0.02, { r: 1.6, g: 2, b: 2.6, grav: -4, drag: 2, spin: 8, soft: 0.02 })
    if (actor) { onCoat(actor, p, dir); if (actor.isPlayer) face() } else if (surface) onWall(p, normal, 1)
  }

  // ---- snow in your own face: lumps on the picture that slide down as the cold wears off ----
  const lumps = Array.from({ length: 9 }, () => ({ x: 0, y: 0, s: 0, t: 9, life: 1, tile: 0, rot: 0, v: 0 }))
  function face() { lumps.forEach((l, i) => { const a = i * 2.4 + rnd(-0.3, 0.3), r = i < 2 ? rnd(0.05, 0.1) : rnd(0.11, 0.2); l.x = Math.cos(a) * r * 1.35; l.y = Math.sin(a) * r * 0.8; l.s = rnd(0.05, 0.12); l.t = 0; l.life = rnd(1.1, 1.9); l.tile = TILE.smoke + (Math.random() * TILE.smokeN | 0); l.rot = rnd(0, 6.28); l.v = rnd(0.02, 0.07) }) }
  function onFace(dt) {
    for (const l of lumps) {
      if (l.t >= l.life) continue
      l.t += dt; l.y -= l.v * dt * (1 + l.t * 2); const k = Math.min(1, l.t / 0.04) * Math.min(1, (l.life - l.t) / 0.5); v.set(l.x, l.y, -0.3).applyMatrix4(ctx.camera.matrixWorld)
      const o = view.add(VOLUME, l.tile, v.x, v.y, v.z, 0, 0, 0, 1e-4, l.s * (1 + l.t * 0.15), l.s * (1 + l.t * 0.15)), E = view.data; E[o + F.r] = 0.9; E[o + F.g] = 0.95; E[o + F.b] = 1; E[o + F.a] = 0.9 * k; E[o + F.fadeOut] = 0; E[o + F.rot] = l.rot; E[o + F.sun] = 0.5; E[o + F.soft] = 0.02
    }
  }

  // ---- a rocket goes off ----
  /** A direction all round, turned away from the wall it burst against. */
  function out(normal, air) { const z = rnd(-1, 1), a = rnd(0, 6.2832), r = Math.sqrt(1 - z * z); d.set(Math.cos(a) * r, z, Math.sin(a) * r); if (!air) { const k = d.dot(normal); if (k < 0.04) d.addScaledVector(normal, -2 * k + 0.04) } return d }
  function star(x, y, z, speed, c, life, w, floor, { drag = 2.7, grav = -2.6, stretch = 0.055, fade = 1.1, delay = 0 } = {}) {
    const o = delay ? 0.5 : 0.9 // they start a little way out: two hundred strokes from one point add up to a white hole
    put(GLOW, GLYPH.spark, x + d.x * o, Math.max(floor + 0.03, y + d.y * o), z + d.z * o, d.x * speed, d.y * speed, d.z * speed, life, w, w * 0.45, { mode: ALONG, stretch, grav, drag, floor, bounce: 0.25, r: c[0], g: c[1], b: c[2], fadeOut: fade, soft: 0.04, ease: 0, age: -delay })
  }
  function bang({ point, normal, air }) {
    const set = SETS[turn++ % SETS.length], x = point.x + normal.x * 0.3, y = point.y + normal.y * 0.3, z = point.z + normal.z * 0.3, dist = point.distanceTo(ctx.camera.position), lod = dist > 60 ? 0.55 : dist > 35 ? 0.8 : 1, k = air ? 1.35 : 1, near = THREE.MathUtils.clamp(dist / 16, 0.3, 1), hue = (c) => c.map((w) => w * Math.sqrt(near)) // near: close by everything is dimmer, or the picture is only white
    const big = hue(set.big), heart = hue(set.heart), gold = hue(GOLD)
    const g = ctx.physics.groundAt(x, z, y + 0.4, 9), floor = g ? g.y + 0.02 : -1e4, high = y - floor, wet = g?.surface === 'water', white = g && !wet && high < 2.5 && I.snowy(v.set(x, g.y + 0.05, z)), lit = sunAt(v.set(x, y, z), null)
    // light first: a white crack that is over at once, then the colour of the shell on everything around it, from high enough not to burn a hole in the snow
    lights.flash(x, y + 2.4, z, { color: new THREE.Color(0xffe0b8).lerp(new THREE.Color(set.light), 0.45), end: set.light, power: 175 * (white ? 0.65 : 1) * (0.35 + 0.65 * near), life: 1.25, range: 34, curve: 1.3, flicker: 0.4 })
    if (ctx.physics.lineClear(v.set(x, y, z), ctx.camera.position, 'blocksSight')) ctx.post.flash = Math.max(ctx.post.flash, THREE.MathUtils.clamp(0.2 - dist / 60, 0, 0.12))
    let o = I.glow(x, y, z, 5 * k * near, 0.08, 6, 4.4, 2.8, 0.5); D[o + F.fadeOut] = 1.1; o = I.glow(x, y + 1, z, 15 * k, 1.1, big[0] * 0.045, big[1] * 0.045, big[2] * 0.045, 0.9); D[o + F.fadeOut] = 1.4
    put(GLOW, GLYPH.star + 1, x, y, z, 0, 0, 0, 0.08, 3 * near, 7 * k * near, { r: 6, g: 5, b: 3.6, rot: rnd(0, 6), a: 0.8, fadeOut: 0.6, soft: 0.4 })
    put(GLOW, GLYPH.ring, x, y, z, 0, 0, 0, 0.32, 1, 14 * k, { mode: FACE, r: set.big[0] * 0.1, g: set.big[1] * 0.1, b: set.big[2] * 0.1, a: 0.4, ease: 0.9, fadeOut: 1.6, soft: 0.5 })
    // the shell: long strokes that all stop at about the same distance, so it reads as a ball, then hang, droop and go out one by one
    for (let i = 0; i < 118 * lod * k; i++) { out(normal, air); star(x, y, z, rnd(20, 23.5) * k, big, rnd(1.1, 1.9), rnd(0.2, 0.3), floor, { stretch: 0.2, drag: 2.7, grav: -2.6, fade: 0.7 }) }
    for (let i = 0; i < 52 * lod; i++) { out(normal, air); star(x, y, z, rnd(9, 12) * k, heart, rnd(0.8, 1.35), 0.2, floor, { delay: 0.05, stretch: 0.17, fade: 0.7 }) }
    // gold rain that hangs on and falls, and glitter that crackles where the shell ended
    for (let i = 0; i < 34 * lod; i++) { out(normal, air); star(x, y, z, rnd(7, 15), gold, rnd(1.6, 2.8), 0.1, floor, { drag: 1.5, grav: -4.6, stretch: 0.13, fade: 0.7 }) }
    for (let i = 0; i < 64 * lod; i++) { out(normal, air); const r = rnd(4.5, 7.6) * k, s = rnd(0.3, 0.62), c = i % 3 ? set.end : set.big; put(GLOW, GLYPH.star + (Math.random() * GLYPH.starN | 0), x + d.x * r, Math.max(floor + 0.1, y + d.y * r - 0.8), z + d.z * r, 0, -0.6, 0, rnd(0.07, 0.17), s, s * 0.5, { r: c[0], g: c[1], b: c[2], rot: rnd(0, 6.28), age: -rnd(0.5, 1.9), soft: 0.05, fadeOut: 0.5 }) }
    // powder: a short ball of fire and smoke that takes the colour
    for (let i = 0; i < 5; i++) { out(normal, air); put(FIRE, rnd(4, 9), x + d.x * 0.4, y + d.y * 0.4, z + d.z * 0.4, d.x * 5, d.y * 5 + 1, d.z * 5, rnd(0.28, 0.45), rnd(0.8, 1.2), rnd(2.2, 3.2), { r: 0.16, g: 0.13, b: 0.11, drag: 5, grav: 1.4, ease: 4, heat: 1, cool: 1.2, rot: rnd(0, 6.28), fadeOut: 1.1, soft: 0.4 }) }
    for (let i = 0; i < 9 * lod; i++) { out(normal, air); const tint = 0.3; put(VOLUME, TILE.smoke + (Math.random() * TILE.smokeN | 0), x + d.x * 0.8, y + d.y * 0.8, z + d.z * 0.8, d.x * rnd(2, 6), d.y * rnd(2, 5) + 0.5, d.z * rnd(2, 6), rnd(1.6, 3), 1, rnd(3, 4.6) * k, { r: 0.34 + Math.min(1, set.big[0] / 6) * tint, g: 0.34 + Math.min(1, set.big[1] / 6) * tint, b: 0.36 + Math.min(1, set.big[2] / 6) * tint, a: 0.34, drag: 3.2, grav: 0.35, wind: 0.9, turb: 0.7, erode: 0.95, rot: rnd(0, 6.28), spin: rnd(-0.5, 0.5), fadeIn: 0.05, fadeOut: 1.5, sun: lit, soft: 0.8 }) }
    if (air) { party(x, y, z, 14, 7, 1, floor); return }
    // what it hit: a scorch mark, thrown snow, paper of the rocket everywhere
    if (!wet) decals.add(DECAL.scorch, point, normal, rnd(2.2, 2.7), { big: true, alpha: 0.85 })
    if (wet && high < 1.5) I.splash(v.set(x, g.y, z), 2.2)
    if (white) { I.basis(UP); for (let i = 0; i < 8 * lod; i++) { const a = rnd(0, 6.28), s = rnd(3, 8), p = I.puff(x + Math.cos(a) * 0.5, g.y + 0.15, z + Math.sin(a) * 0.5, { along: rnd(1, 5), side: 0.4, s0: 0.4, s1: rnd(1.3, 2.4), life: rnd(0.8, 1.7), a: 0.75, c: SNOW, sun: lit, grav: -2.6, drag: 3.4, thick: i % 3 === 0, soft: 0.2 }); D[p + F.vx] += Math.cos(a) * s; D[p + F.vz] += Math.sin(a) * s } I.chips(x, g.y + 0.1, z, Math.round(18 * lod), 0.05, 5.5, [0.8, 0.85, 0.94], 2, { floor, spread: 1 }) }
    party(x, y, z, Math.round(30 * lod), 9, 1, floor)
  }

  // ---- in the air ----
  const ball = (x, y, z, size, r, g, b) => { const o = P.add(GLOW, GLYPH.glow, x, y, z, 0, 0, 0, 1e-4, size, size); D[o + F.r] = r; D[o + F.g] = g; D[o + F.b] = b; D[o + F.fadeOut] = 0; D[o + F.soft] = 0.05 }
  function tails(dt) {
    const all = ctx.weapons?.flying; if (!all) return
    for (const p of all) {
      const f = p.fx ||= { serial: -1, was: new V3(), a: 0, b: 0 }; if (f.serial !== p.serial) { f.serial = p.serial; f.was.copy(p.at); f.a = f.b = 0; continue }
      side.subVectors(p.at, f.was); const len = side.length(); if (len < 1e-4) continue; side.divideScalar(len)
      const dist = p.at.distanceTo(ctx.camera.position), lod = dist > 45 ? 2 : 1, rocket = p.id === 'firework', stepA = (rocket ? 0.16 : 0.7) * lod, stepB = (rocket ? 0.85 : 1.6) * lod, back = rocket ? 0.13 : 0
      const sun = rocket ? 0.4 : sunAt(p.at, null)
      for (f.a += len; f.a > stepA; f.a -= stepA) {
        const t = rnd(0, len) + back, x = p.at.x - side.x * t, y = p.at.y - side.y * t, z = p.at.z - side.z * t
        if (rocket) { const s = rnd(1, 6), c = Math.random() < 0.3 ? WARM : GOLD; put(GLOW, GLYPH.spark, x, y, z, -side.x * s + rnd(-1.6, 1.6), -side.y * s + rnd(-1.4, 1.6), -side.z * s + rnd(-1.6, 1.6), rnd(0.25, 0.8), rnd(0.02, 0.045), 0.01, { mode: ALONG, stretch: 0.045, grav: -5, drag: 2, r: c[0], g: c[1], b: c[2], fadeOut: 0.8, soft: 0.03, ease: 0 }) }
        else put(GLOW, GLYPH.glint, x + rnd(-0.03, 0.03), y, z + rnd(-0.03, 0.03), rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.2, 0.4), 0.05, 0.02, { r: 1, g: 1.3, b: 1.7, grav: -3, spin: 8, soft: 0.02 })
      }
      for (f.b += len; f.b > stepB; f.b -= stepB) {
        const t = rnd(0, len) + back, x = p.at.x - side.x * t, y = p.at.y - side.y * t, z = p.at.z - side.z * t
        put(VOLUME, TILE.dust + (Math.random() * TILE.dustN | 0), x, y, z, rnd(-0.3, 0.3), rnd(-0.1, 0.3), rnd(-0.3, 0.3), rocket ? rnd(0.8, 1.5) : rnd(0.3, 0.55), rocket ? 0.14 : 0.07, rocket ? rnd(0.5, 0.85) : 0.24, { r: rocket ? 0.6 : SNOW[0], g: rocket ? 0.57 : SNOW[1], b: rocket ? 0.55 : SNOW[2], a: rocket ? 0.4 : 0.42, drag: 2, wind: 0.8, turb: 0.5, erode: 0.9, rot: rnd(0, 6.28), fadeOut: 1.4, sun, soft: 0.15 })
      }
      if (rocket) { const x = p.at.x - side.x * back, y = p.at.y - side.y * back, z = p.at.z - side.z * back, w = rnd(0.8, 1.2); ball(x, y, z, 0.42 * w, 9, 6, 2.6); ball(x, y, z, 1.7 * w, 0.9, 0.42, 0.13); lights.flash(x, y, z, { color: 0xffb060, power: 22 * w, life: 0.1, range: 11, key: `rocket${p.serial}` }) }
      f.was.copy(p.at)
    }
  }

  ctx.events.on('launch:burst', later((e) => { if (e.weaponId === 'firework') bang(e); else snow(e) }))
  return {
    update(dt) { tails(dt); stuck(dt); onFace(dt) },
    clear() { for (let i = 0; i < STUCK; i++) { slots[i].on = false; heap.setMatrixAt(i, NONE) } heap.instanceMatrix.needsUpdate = true; for (const l of lumps) l.t = l.life },
    get stuck() { return live },
  }
}

/** A heap of wet snow thrown against something: thin ragged edge, uneven middle. Flat side at z = 0, one unit across. */
function heapShape() {
  const rng = createRng(31), N = 18, rings = [0.3, 0.6, 0.85, 1], P = [0, 0, 0.3], U = [0.5, 0.5], I = [], rim = Array.from({ length: N }, (_, i) => { const a = i / N * 6.2832; return 0.41 + 0.05 * Math.sin(a * 2 + 1) + 0.035 * Math.sin(a * 5 + 0.4) + 0.03 * Math.sin(a * 9 + 2) + rng.range(-0.025, 0.045) })
  for (const [j, r] of rings.entries()) for (let i = 0; i < N; i++) { const a = (i + (j % 2) * 0.5) / N * 6.2832, R = r * (rim[i] * (1 - (j % 2) * 0.5) + rim[(i + 1) % N] * (j % 2) * 0.5), h = j === rings.length - 1 ? 0 : 0.3 * Math.sqrt(1 - r * r) * rng.range(0.62, 1.25); P.push(Math.cos(a) * R, Math.sin(a) * R, h); U.push(0.5 + Math.cos(a) * R, 0.5 + Math.sin(a) * R) }
  for (let i = 0; i < N; i++) I.push(0, 1 + i, 1 + (i + 1) % N)
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < N; i++) { const a = 1 + j * N + i, b = 1 + j * N + (i + 1) % N, c = a + N, e = b + N; if (j % 2) I.push(a, c, b, b, c, e); else I.push(a, c, e, a, e, b) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g
}
