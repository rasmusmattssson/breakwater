import * as THREE from 'three'
import { F, VOLUME, FIRE, GLOW, LIT, ALONG, PLANE } from './particles.js'
import { GLYPH, TILE } from '../fx/atlas.js'
import { height } from './land.js'

// Everything that burns, flies or falls: explosions in several layers, flak, tracers, powder snow, falling flakes, light beams, debris and gifts.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp } = THREE.MathUtils, TAU = 6.2832
const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler(), s0 = V(), c0 = new THREE.Color(), v0 = V()

export function createEffects(S, prop, models = {}) {
  const { P, D, rnd } = S, set = (o, k) => { for (const n in k) D[o + F[n]] = k[n]; return o }
  const col = (o, c, a = 1) => { D[o + F.r] = c[0]; D[o + F.g] = c[1]; D[o + F.b] = c[2]; D[o + F.a] = a; return o }
  const E = { timers: [] }
  E.later = (t, fn) => E.timers.push({ t, fn })
  E.glow = (x, y, z, s, life, r, g, b, k = {}) => set(col(P.add(GLOW, GLYPH.glow, x, y, z, 0, 0, 0, life, s, s), [r, g, b]), { soft: 1, ...k })
  E.spark = (x, y, z, vx, vy, vz, life, w, k = {}) => set(col(P.add(GLOW, GLYPH.streak, x, y, z, vx, vy, vz, life, w, w * 0.5), [15, 6.4, 1.6]), { mode: ALONG, stretch: 0.035, drag: 1.2, grav: -9.8, fadeOut: 0.7, soft: 0.05, ...k })
  E.smoke = (x, y, z, vx, vy, vz, life, a, b, tone = 0.16, k = {}) => set(col(P.add(VOLUME, TILE.smoke + (rnd(8) | 0), x, y, z, vx, vy, vz, life, a, b), [tone * 1.05, tone, tone * 0.97], 0.85), { drag: 2, rot: rnd(TAU), spin: rnd(-0.4, 0.4), fadeIn: 0.05, fadeOut: 1, erode: 1, wind: 1, turb: 0.6, soft: 0.5 * a + 0.1, ease: 3.2, ...k })
  E.fire = (x, y, z, vx, vy, vz, life, a, b, k = {}) => set(col(P.add(FIRE, rnd(4, 11), x, y, z, vx, vy, vz, life, a, b), [0.13, 0.115, 0.105]), { drag: 3.6, grav: 2, rot: rnd(TAU), spin: rnd(-0.8, 0.8), heat: 1, fadeOut: 0.45, erode: 0.55, ease: 4, wind: 1, soft: 0.4 * a, ...k })
  /** A small lick of flame. */
  E.flame = (x, y, z, s, k = {}) => set(col(P.add(FIRE, rnd(8, 16), x, y, z, rnd(-0.5, 0.5), rnd(0.6, 1.8), rnd(-0.5, 0.5), rnd(0.25, 0.55), s * 0.6, s * 1.25), [0.1, 0.1, 0.1]), { heat: 1, rot: rnd(TAU), spin: rnd(-1, 1), wind: 1, drag: 1.6, soft: 0.15, fadeOut: 0.5, ...k })
  E.powder = (x, y, z, vx, vy, vz, life, a, b, alpha = 0.6, k = {}) => set(col(P.add(VOLUME, TILE.dust + (rnd(8) | 0), x, y, z, vx, vy, vz, life, a, b), [0.86, 0.91, 1.0], alpha), { drag: 2.2, grav: -1.3, rot: rnd(TAU), spin: rnd(-0.7, 0.7), fadeIn: 0.03, fadeOut: 1.2, erode: 0.9, wind: 1, turb: 0.8, soft: 0.25 * a + 0.05, ease: 3.4, ...k })
  E.fleck = (x, y, z, vx, vy, vz, life, s, c = [0.8, 0.86, 0.97], k = {}) => set(col(P.add(LIT, GLYPH.dot, x, y, z, vx, vy, vz, life, s, s * 0.7), c), { drag: 0.9, grav: -7, wind: 0.8, fadeOut: 0.5, soft: 0.02, ...k })

  /** Snow thrown up or off a tree. k: size, n: amount, (dx, dy, dz): push. */
  E.snow = (x, y, z, k = 1, n = 10, dx = 0, dy = 1.5, dz = 0, spread = 1.4, floor = -1e4) => {
    for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(spread); E.powder(x + Math.cos(a) * 0.25 * k, y + rnd(-0.2, 0.2) * k, z + Math.sin(a) * 0.25 * k, dx * rnd(0.4, 1.1) + Math.cos(a) * s, dy * rnd(0.3, 1.1) + rnd(-0.3, 0.6), dz * rnd(0.4, 1.1) + Math.sin(a) * s, rnd(0.9, 2.2) * Math.sqrt(k), rnd(0.2, 0.45) * k, rnd(0.8, 1.7) * k, rnd(0.35, 0.75), { floor }) }
    for (let i = 0; i < n * 2.4; i++) { const a = rnd(TAU), s = rnd(0.5, 2.6) * spread * 0.7; E.fleck(x, y, z, dx * rnd(0.5, 1.4) + Math.cos(a) * s, dy * rnd(0.4, 1.7) + rnd(1), dz * rnd(0.5, 1.4) + Math.sin(a) * s, rnd(0.5, 1.5), rnd(0.012, 0.05) * k, undefined, { floor }) }
  }
  /** The big one. ground: height of the snow below, or null in the air. */
  E.boom = (x, y, z, k = 1, { ground = null, smoke = 1, power = 1500, sparks = 60, chunks = 14, slow = 1, tone = 0.17, gifts = 0, air = 0.012, push = null, late = 0, ring = 1, kinds = ground !== null ? [1, 2, 3, 1, 2] : [0, 1, 0] } = {}) => {
    const sk = Math.sqrt(k), L = slow, up = ground !== null, px = push ? push[0] : 0, py = push ? push[1] : 0, pz = push ? push[2] : 0
    S.flash(x, y + 0.6 * k, z, { power: power * k * k, life: 0.9 * sk * L, air, size: 2.5 * k, curve: 3 })
    // flash
    set(E.glow(x, y, z, 17 * k, 0.11 * L, 13, 9, 5.5), { fadeOut: 1.2, soft: 3 * k }); set(col(P.add(GLOW, GLYPH.star + 3, x, y, z, 0, 0, 0, 0.12 * L, 7 * k, 17 * k), [1, 1, 1]), { heat: 1, rot: rnd(TAU), fadeOut: 0.6, soft: k }); set(E.glow(x, y, z, 12 * k, 0.9 * sk * L, 1.1, 0.4, 0.09), { fadeOut: 1.6, soft: 3 * k })
    // shock front: a bubble in the air, a ring over the snow
    set(col(P.add(GLOW, GLYPH.ring, x, y, z, 0, 0, 0, 0.36 * sk * L, 1.5 * k, 34 * k), [1.1, 1.0, 0.95], 0.08), { ease: 0.7, fadeOut: 1.6, soft: k })
    // the ball itself, from the middle outwards
    for (let i = 0; i < 20; i++) { const a = rnd(TAU), el = up ? rnd(0.0, 1.4) : rnd(-1.4, 1.4), h = Math.cos(el), s = rnd(4, 12) * k * (i < 7 ? 0.45 : 1); E.fire(x + Math.cos(a) * h * 0.4 * k, y + Math.sin(el) * 0.4 * k, z + Math.sin(a) * h * 0.4 * k, Math.cos(a) * h * s + px, Math.sin(el) * s + py + (up ? 2.2 * sk : 0), Math.sin(a) * h * s + pz, rnd(0.8, 1.6) * sk, rnd(1.2, 2.0) * k, rnd(3.6, 5.6) * k, { soft: 0.9 * k, floor: up ? ground + 0.4 * k : -1e4, age: -i * 0.003 }) }
    // rolling smoke lit from inside, a stem that climbs, long arms
    for (let i = 0; i < 20 * smoke; i++) { const a = rnd(TAU), el = up ? rnd(0.1, 1.45) : rnd(-1.2, 1.4), h = Math.cos(el), s = rnd(2, 7) * k, stem = up && i % 3 === 0; E.smoke(x + Math.cos(a) * h * 0.7 * k, y + rnd(0.2, 1) * k, z + Math.sin(a) * h * 0.7 * k, Math.cos(a) * h * s * (stem ? 0.3 : 1) + px * 0.7, (stem ? rnd(5, 9) * sk : Math.sin(el) * s) + py * 0.7, Math.sin(a) * h * s * (stem ? 0.3 : 1) + pz * 0.7, rnd(2.6, 5), rnd(1.4, 2.2) * k, rnd(4.4, 7.4) * k, tone * rnd(0.7, 1.25), { fadeIn: 0.22, grav: 1.1, soft: k, age: -rnd(0.02, 0.16), floor: up ? ground + 0.5 * k : -1e4, sun: 0.6 }) }
    // sparks, long streaks first
    for (let i = 0; i < sparks; i++) { const a = rnd(TAU), el = up ? rnd(0.05, 1.4) : rnd(-1.4, 1.5), h = Math.cos(el), s = rnd(8, 38) * sk; E.spark(x, y, z, Math.cos(a) * h * s + px, Math.sin(el) * s + py, Math.sin(a) * h * s + pz, rnd(0.5, 1.9), rnd(0.03, 0.08) * sk, { floor: up ? ground + 0.02 : -1e4, bounce: 0.3 }) }
    for (let i = 0; i < 34; i++) { const a = rnd(TAU), s = rnd(1, 6); set(col(P.add(GLOW, GLYPH.dot, x + rnd(-1, 1) * k, y + rnd(0, 2) * k, z + rnd(-1, 1) * k, Math.cos(a) * s + px, rnd(1, 8) + py, Math.sin(a) * s + pz, rnd(1.6, 4), rnd(0.03, 0.07), 0.015), [11, 3.6, 0.8]), { drag: 1.2, grav: 0.4, turb: 6, wind: 1.4, fadeOut: 0.8, soft: 0.05 }) }
    if (up) { // snow skirt, spikes, haze
      if (ring) set(col(P.add(GLOW, GLYPH.ring, x, ground + 0.3, z, 0, 0, 0, 0.55 * sk, 2 * k, 46 * k), [1.6, 1.2, 0.9], 0.3), { mode: PLANE, ay: 1, ease: 1, fadeOut: 1.7, soft: 0.2 })
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rnd(-0.1, 0.1), s = rnd(14, 26) * k; E.powder(x + Math.cos(a) * k, ground + 0.4 * k, z + Math.sin(a) * k, Math.cos(a) * s, rnd(0.5, 2.6), Math.sin(a) * s, rnd(1.6, 3.4), 0.8 * k, rnd(3, 5) * k, 0.75, { drag: 2.6, grav: 0.1, soft: 0.6 * k, floor: ground + 0.3 }) }
      for (let i = 0; i < 12; i++) { const a = rnd(TAU), t = rnd(0.1, 0.6), s = rnd(12, 24) * sk; E.powder(x, ground + 0.4, z, Math.cos(a) * t * s, s, Math.sin(a) * t * s, rnd(0.9, 1.7) * sk, 0.6 * k, rnd(1.6, 2.6) * k, 0.8, { mode: ALONG, stretch: 0.16, grav: -8, drag: 1.7, soft: 0.5 }) }
    }
    for (let i = 0; i < chunks; i++) { const a = rnd(TAU), el = up ? rnd(0.4, 1.35) : rnd(-0.9, 1.3), s = rnd(7, 20) * sk, h = Math.cos(el), q = rnd(0.08, 0.34) * sk; E.chunk(x, y, z, Math.cos(a) * h * s + px, Math.sin(el) * s + py, Math.sin(a) * h * s + pz, q, q * rnd(0.3, 0.9), q * rnd(0.8, 2.4), kinds[i % kinds.length], i < chunks * 0.55 ? rnd(0.7, 1.8) : 0) }
    for (let i = 0; i < gifts; i++) { const a = rnd(TAU), el = rnd(0.2, 1.3), s = rnd(6, 15) * sk; E.gift(x, y, z, Math.cos(a) * Math.cos(el) * s + px, Math.sin(el) * s + py, Math.sin(a) * Math.cos(el) * s + pz, rnd(0.6, 1.1), rnd(1) < 0.6 ? 2.5 : 0) }
  }
  /** A flak shell: hard flash, black ball. */
  E.flak = (x, y, z, k = 1, power = 260) => {
    S.flash(x, y, z, { power: power * k * k, life: 0.34, air: 0.03, size: 3 }); set(E.glow(x, y, z, 8 * k, 0.07, 10, 7, 4), { fadeOut: 1.1 }); set(col(P.add(GLOW, GLYPH.star + (rnd(4) | 0), x, y, z, 0, 0, 0, 0.08, 3 * k, 8 * k), [1, 1, 1]), { heat: 1, rot: rnd(TAU), fadeOut: 0.5 }); set(E.glow(x, y, z, 7 * k, 0.4, 0.9, 0.36, 0.1), { fadeOut: 1.4 })
    for (let i = 0; i < 6; i++) { const a = rnd(TAU), b = rnd(-1.4, 1.4), s = rnd(2, 6) * k; E.fire(x, y, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s, Math.sin(a) * Math.cos(b) * s, rnd(0.35, 0.65), 0.8 * k, rnd(2, 3) * k, { soft: 0.6 * k }) }
    for (let i = 0; i < 8; i++) { const a = rnd(TAU), b = rnd(-1.4, 1.4), s = rnd(1.5, 5) * k; E.smoke(x, y, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s, Math.sin(a) * Math.cos(b) * s, rnd(1.8, 3.4), 0.9 * k, rnd(2.6, 4.2) * k, rnd(0.05, 0.1), { soft: 0.8 * k, fadeIn: 0.08, wind: 0.9, drag: 3 }) }
    for (let i = 0; i < 22; i++) { const a = rnd(TAU), b = rnd(-1.5, 1.5), s = rnd(14, 44) * Math.sqrt(k); E.spark(x, y, z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s, Math.sin(a) * Math.cos(b) * s, rnd(0.2, 0.7), rnd(0.03, 0.07), { drag: 2.4 }) }
  }
  E.tracer = (x, y, z, vx, vy, vz, life, w = 0.16, c = [16, 5.5, 1.4], len = 0.05) => set(col(P.add(GLOW, GLYPH.tracer, x, y, z, vx, vy, vz, life, w, w), c), { mode: ALONG, stretch: len, fadeOut: 0.15, soft: 0.5 })
  /** Burning thing: call every frame with the size of the fire. */
  E.burn = (p, dt, { rate = 40, s = 0.8, spread = 0.4, smoke = 0.7, vx = 0, vy = 0, vz = 0, tone = 0.09, embers = 0.5, grow = 3.4 } = {}, acc = E) => {
    acc.owed = (acc.owed || 0) + dt * rate; while (acc.owed > 1) { acc.owed--; const x = p.x + rnd(-spread, spread), y = p.y + rnd(-spread, spread) * 0.6, z = p.z + rnd(-spread, spread); const i = E.flame(x, y, z, s * rnd(0.7, 1.4)); D[i + 3] += vx; D[i + 4] += vy; D[i + 5] += vz
      if (rnd(1) < smoke) E.smoke(x, y + 0.2 * s, z, rnd(-0.5, 0.5) + vx * 0.7, rnd(0.8, 2) + vy * 0.7, rnd(-0.5, 0.5) + vz * 0.7, rnd(1.4, 3), s * 0.7, s * rnd(0.7, 1.2) * grow, tone * rnd(0.7, 1.4), { fadeIn: 0.12, drag: 1.2, sun: 0.5 })
      if (rnd(1) < embers) set(col(P.add(GLOW, GLYPH.dot, x, y, z, rnd(-2, 2) + vx, rnd(1, 4) + vy, rnd(-2, 2) + vz, rnd(0.7, 2.2), rnd(0.02, 0.045), 0.012), [11, 3.6, 0.8]), { drag: 1, grav: 0.4, turb: 7, wind: 1.3, fadeOut: 0.8, soft: 0.05 }) }
  }
  // ---------- debris and gifts: small instanced pools with simple flight ----------
  const makePool = (kinds, max) => { // kinds: list of { near, far, mat, many }; far copies are light and may be many
    const meshes = kinds.map((k) => [[k.near, k.close], [k.far, max]].map(([g, n]) => { if (!g) return null; const m = new THREE.InstancedMesh(g, k.mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = 'film-thrown'; m.count = 0; for (let i = 0; i < n; i++) m.setColorAt(i, c0.set(0xffffff)); S.scene.add(m); return m })); return { meshes, max, items: [] } }
  const plainBox = (w, h, d) => new THREE.BoxGeometry(w, h, d), bare = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
  const BITS = models.bits?.map((b) => ({ near: null, far: b.geo, mat: b.mat, long: b.long })) || [0x4a1512, 0x241c18, 0x33291f, 0x5b5954].map((c) => ({ near: null, far: plainBox(0.08, 0.03, 0.4), mat: bare(c), long: 0.4 }))
  const chunkPool = makePool(BITS, 90), giftPool = makePool(models.gifts?.map((g) => ({ ...g, close: 4 })) || [0xa3161c, 0x14532d].map((c) => ({ near: null, far: plainBox(0.46, 0.36, 0.46), mat: bare(c) })), 40)
  const fly = (pool, it) => { if (pool.items.length >= pool.max) pool.items.shift(); pool.items.push(it); it.rx = rnd(-1, 1); it.ry = rnd(-1, 1); it.rz = rnd(-1, 1); it.w ??= rnd(3, 14); it.a = rnd(TAU); it.age = 0; it.owed = 0; it.life ??= 9; it.tone = rnd(0.72, 1.1); return it }
  /** A thrown piece as long as its longest side. kind: 0 red board, 1 charred board, 2 branch, 3 concrete. */
  E.chunk = (x, y, z, vx, vy, vz, w, h, d, kind = 1, burn = 0, more = {}) => { const s = Math.max(w, h, d) / BITS[kind].long, k = clamp(Math.min(w, h, d) * 6 / Math.max(w, h, d), 0.7, 1.5); return fly(chunkPool, { x, y, z, vx, vy, vz, sx: s * k, sy: s * k, sz: s, r: Math.min(w, h, d) * 0.5, size: Math.min(1, w), kind, burn, floor: E.floor, bounce: 0.25, ...more }) }
  let nextGift = 0
  E.gift = (x, y, z, vx, vy, vz, k = 1, burn = 0, more = {}, s = k * 1.6) => fly(giftPool, { x, y, z, vx, vy, vz, sx: s * rnd(0.85, 1.15), sy: s * rnd(0.85, 1.1), sz: s * rnd(0.85, 1.15), r: 0.17 * s, size: s, kind: nextGift++ % giftPool.meshes.length, burn, floor: E.floor, bounce: 0.3, ...more })
  E.floor = null; E.gravity = 9.8; E.dragAir = 0.12; E.lift = 0
  const step = (pool, dt) => {
    const { meshes, items } = pool, eye = S.camera.position
    for (let i = items.length; i--;) {
      const p = items[i]; p.age += dt; if (p.age > p.life) { items.splice(i, 1); continue }
      if (!p.still) { const k = Math.exp(-E.dragAir * (p.k ?? 1) * dt); p.vx = S.wind.x * (1 - k) * 1 + p.vx * k; p.vz = S.wind.z * (1 - k) + p.vz * k; p.vy = p.vy * k - E.gravity * (p.g ?? 1) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt
        if (p.floor) { const h = p.floor(p.x, p.z) + p.r; if (p.y < h) { p.y = h; if (Math.abs(p.vy) < 1.6) { p.still = true } else { E.snow(p.x, h, p.z, 0.35 + p.size, 2, 0, 1.6, 0, 0.8); p.vy *= -p.bounce; p.vx *= 0.5; p.vz *= 0.5; p.w *= 0.5 } } }
        if (p.age < p.burn) { p.owed += dt * 55; while (p.owed > 1) { p.owed--; const b = rnd(1), X = p.x - p.vx * dt * b, Y = p.y - p.vy * dt * b, Z = p.z - p.vz * dt * b, f = 1 - p.age / p.burn, s = 0.25 + p.size * 0.9; if (rnd(1) < 0.75) E.flame(X, Y, Z, s * (0.5 + 0.6 * f), { drag: 2, wind: 0.6 }); if (rnd(1) < 0.55) E.smoke(X, Y, Z, 0, 0.4, 0, rnd(0.8, 1.9), s * 0.4, s * rnd(1.2, 2.1), 0.12, { drag: 1.4, wind: 0.8, fadeOut: 1.3, sun: 0.7 }) } } }
    }
    for (const k of meshes) for (const m of k) if (m) m.count = 0
    for (const p of items) { // the closest ones are drawn with every fold, the rest with their light copy
      p.d = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2; const [near, far] = meshes[p.kind], m = near && p.d < 20 && near.count < near.instanceMatrix.count ? near : far; if (m.count >= m.instanceMatrix.count) continue
      q0.setFromAxisAngle(v0.set(p.rx, p.ry, p.rz).normalize(), p.a); m4.compose(v0.set(p.x, p.y, p.z), q0, s0.set(p.sx, p.sy, p.sz)); m.setMatrixAt(m.count, m4); const k = p.tone * (p.burn ? 1 - 0.6 * Math.min(1, p.age / Math.min(1.5, p.burn)) : 1); m.setColorAt(m.count++, c0.setRGB(k, k, k))
    }
    for (const k of meshes) for (const m of k) if (m) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true }
  }
  // ---------- falling snow: a box of flakes that follows the camera; they stretch when the camera races past them ----------
  const FL = 1500, fg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); fg.index = pl.index; fg.setAttribute('position', pl.attributes.position); const fb = new Float32Array(FL * 4); for (let i = 0; i < FL * 4; i++) fb[i] = Math.abs(Math.sin(i * 91.17 + 1.3) * 43758.5453) % 1; fg.setAttribute('iR', new THREE.InstancedBufferAttribute(fb, 4))
  const fu = { uOff: { value: V() }, uBox: { value: V(16, 10, 16) }, uVel: { value: V() }, uSize: { value: 0.012 }, uCol: { value: V(0.35, 0.42, 0.6) }, uAmt: { value: 1 }, lPos: { value: S.points.map(() => V()) }, lCol: { value: S.points.map(() => V()) } }
  const flakes = new THREE.Mesh(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { ...fu, tDepth: { value: null }, nf: { value: new THREE.Vector2() } }, vertexShader: /* glsl */`
    attribute vec4 iR; uniform vec3 uOff, uBox, uVel; uniform float uSize, uAmt; uniform vec3 lPos[4], lCol[4]; varying vec2 vP; varying float vA; varying vec4 vC; varying vec3 vL;
    void main(){ vec3 p = mod(iR.xyz * uBox + uOff * (.75 + .5 * iR.w) - cameraPosition, uBox) - uBox * .5; vec3 w = p + cameraPosition; vec4 c = viewMatrix * vec4(w, 1.); vec3 v = mat3(viewMatrix) * uVel * (.75 + .5 * iR.w); float s = uSize * (.5 + iR.w * 1.3), L = length(v.xy);
      vec2 a = L > 1e-4 ? v.xy / L : vec2(1., 0.); float len = max(s, L); c.xy += a * position.x * len + vec2(-a.y, a.x) * position.y * s; vP = position.xy * 2.; vA = uAmt * smoothstep(.15, .9, -c.z) * (1. - smoothstep(uBox.x * .35, uBox.x * .5, length(p.xz))) * clamp(s / len * 3., .15, 1.) * step(iR.x * .999, .999); vL = vec3(0.); for (int i = 0; i < 4; i++) { vec3 d = lPos[i] - w; vL += lCol[i] / (dot(d, d) + 1.); } gl_Position = projectionMatrix * c; vC = gl_Position; }`,
  fragmentShader: 'varying vec2 vP; varying float vA; varying vec4 vC; varying vec3 vL; uniform vec3 uCol; uniform sampler2D tDepth; uniform vec2 nf; void main(){ float d = texture2D(tDepth, vC.xy / vC.w * .5 + .5).x, z = nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); if (z < vC.w) discard; float r = dot(vP, vP); float a = max(0., 1. - r); gl_FragColor = vec4(uCol + vL, a * a * vA); }' }))
  flakes.frustumCulled = false; flakes.renderOrder = 60; S.fxScene.add(flakes); const fd = flakes.material.uniforms
  flakes.onBeforeRender = (r, s, cam) => { fd.tDepth.value = S.sky.depth; fd.nf.value.set(cam.near, cam.far); S.points.forEach((l, i) => { fu.lPos.value[i].setFromMatrixPosition(l.matrixWorld); fu.lCol.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * 0.12) }) }
  /** velocity: how the flakes move through the picture, metres a second. */
  E.flakes = { on: false, vel: V(0.4, -1.1, 0.2), streak: 1 / 60, mesh: flakes, u: fu }
  // ---------- beams of light in the air ----------
  const BM = 9, bg = new THREE.InstancedBufferGeometry(), bq = new THREE.PlaneGeometry(1, 1, 1, 8); bg.index = bq.index; bg.setAttribute('position', bq.attributes.position); bg.setAttribute('uv', bq.attributes.uv)
  const bA = ['iP', 'iD', 'iC'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(BM * 4), 4); bg.setAttribute(n, a); return a }); bg.instanceCount = 0
  const beams = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { tDepth: fd.tDepth, nf: fd.nf, uTop: { value: 0 } }, vertexShader: /* glsl */`
    attribute vec4 iP, iD, iC; varying vec2 vU; varying vec4 vC, vS; varying float vY; void main(){ vU = uv; vec3 a = (viewMatrix * vec4(iP.xyz, 1.)).xyz, d = mat3(viewMatrix) * iD.xyz; vec3 p = a + d * uv.y; vec3 s = normalize(cross(d, -p)); float w = mix(iP.w, iD.w, uv.y); p += s * (uv.x - .5) * 2. * w; vY = iP.y + iD.y * uv.y; vC = iC; gl_Position = projectionMatrix * vec4(p, 1.); vS = gl_Position; }`,
  fragmentShader: /* glsl */`varying vec2 vU; varying vec4 vC, vS; varying float vY; uniform sampler2D tDepth; uniform vec2 nf; uniform float uTop; void main(){ float d = texture2D(tDepth, vS.xy / vS.w * .5 + .5).x, z = nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); float x = (vU.x - .5) * 2.; float k = exp(-x * x * 5.) - .0067; float a = k * pow(1. - vU.y, 1.3) * smoothstep(0., .015, vU.y) * clamp((z - vS.w) / 12., 0., 1.); if (uTop > 0.) a *= mix(.05, 1., smoothstep(uTop - 45., uTop + 6., vY)); gl_FragColor = vec4(vC.rgb * a, 1.); }` }))
  beams.frustumCulled = false; beams.renderOrder = 40; S.fxScene.add(beams); let nb = 0
  /** A searchlight beam from p along d (unit), len metres long, w0..w1 half width. */
  E.beam = (px, py, pz, dx, dy, dz, len, w0, w1, r, g, b) => { if (nb >= BM) return; bA[0].setXYZW(nb, px, py, pz, w0); bA[1].setXYZW(nb, dx * len, dy * len, dz * len, w1); bA[2].setXYZW(nb++, r, g, b, 1) }
  E.beamTop = (y) => { beams.material.uniforms.uTop.value = y }
  /** A shock front as a bend in the light: start at a place, grow over time. */
  E.ripple = (x, y, z, { speed = 0.9, life = 0.6, a = 0.02, w = 0.05, r0 = 0.02 } = {}) => { let t = 0; const f = (dt) => { t += dt; const L = S.look.rip; v0.set(x, y, z).project(S.camera); L.x = v0.x * 0.5 + 0.5; L.y = v0.y * 0.5 + 0.5; L.r = r0 + t * speed; L.w = w * (1 + t * 2); L.a = t < life && v0.z < 1 ? a * (1 - t / life) : 0 }; S.onUpdate.push(f) }
  E.begin = () => { nb = 0 }
  E.update = (dt) => {
    for (let i = E.timers.length; i--;) { const t = E.timers[i]; t.t -= dt; if (t.t <= 0) { E.timers.splice(i, 1); t.fn() } }
    step(chunkPool, dt); step(giftPool, dt); fu.uOff.value.addScaledVector(E.flakes.vel, dt); fu.uVel.value.copy(E.flakes.vel).multiplyScalar(E.flakes.streak); flakes.visible = E.flakes.on; bg.instanceCount = nb; beams.visible = nb > 0; bA.forEach((a) => (a.needsUpdate = true))
  }
  E.reset = () => { E.timers.length = 0; chunkPool.items.length = giftPool.items.length = 0; nb = 0; E.floor = null; E.gravity = 9.8; E.dragAir = 0.12; E.owed = 0; E.beamTop(0); E.flakes.on = false; E.flakes.vel.set(0.4, -1.1, 0.2); E.flakes.streak = 1 / 60; fu.uSize.value = 0.012; fu.uAmt.value = 1; fu.uBox.value.set(16, 10, 16) }
  E.land = height; E.pools = { chunkPool, giftPool }
  E.dispose = () => { for (const p of [chunkPool, giftPool]) for (const k of p.meshes) for (const m of k) if (m) { m.geometry.dispose(); m.material.dispose(); m.dispose() } fg.dispose(); flakes.material.dispose(); bg.dispose(); beams.material.dispose() }
  S.show.fx = (on) => { if (!on) E.reset() }
  return E
}
