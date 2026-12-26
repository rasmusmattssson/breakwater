import * as THREE from 'three'
import { F, VOLUME, FIRE, GLOW, ALONG, PLANE } from './particles.js'
import { GLYPH, TILE, DECAL } from './atlas.js'
import { DUST, SNOW } from './impacts.js'

const rnd = (a, b) => a + Math.random() * (b - a)
const up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), col = new THREE.Color()

// flash, fireball, shock ring, sparks, debris with smoke trails, rolling smoke lit by the fire, haze, scorch
export function createExplosions(ctx, P, I, decals, solids, lights, sunAt, party) {
  const D = P.data
  const reach = new Float32Array(16), ray = new THREE.Vector3()
  /** Share of a flight of `far` metres in direction a that fits before the wall. */
  const room = (a, far, half) => { const i = ((Math.round(a / 6.2832 * 16) % 16) + 16) % 16; return Math.min(1, Math.max(0.04, (reach[i] - half) / far)) }
  let glare = 0, last = -9                                // blasts close after each other share their light, or a whole salvo turns the picture white
  const trails = []                                       // debris that drags smoke behind it
  function explode({ position: p, radius, weaponId }) {
    if (weaponId === 'firework') return // launchers.js draws that one
    const big = weaponId === 'airstrike', k = (radius / 6.5) * (big ? 1.32 : 1), sk = Math.sqrt(k)
    const g = ctx.physics.groundAt(p.x, p.z, p.y + 0.5, 6), gy = g ? g.y : p.y, floor = g ? gy : -1e4, onGround = p.y - gy < 1.2
    const surface = g?.surface || 'concrete', wet = surface === 'water', white = !wet && I.snowy(v.set(p.x, gy + 0.05, p.z)), c = white ? SNOW : DUST[surface] || DUST.concrete, sun = sunAt(v.copy(p).setY(p.y + 1.5), up)
    const x = p.x, y = Math.max(p.y, gy) + 0.25, z = p.z, dist = p.distanceTo(ctx.camera.position), lod = dist > 45 ? 0.6 : 1
    I.basis(up)
    // how far the blast can spread in 16 directions: clouds stop at walls and are pushed upwards instead
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, h = ctx.physics.raycast(v.set(x, y + 0.5, z), ray.set(Math.cos(a), 0, Math.sin(a)), 8, 'blocksSight'); reach[i] = h ? h.distance : 99 }

    glare = glare * Math.exp(-(ctx.time.now - last) / 0.55) + 1; last = ctx.time.now; const dim = 1 / glare
    // light: white, then orange, dying with the fire
    lights.flash(x, y + 1.1 * k, z, { color: 0xffe0b0, end: 0xff5a14, power: 210 * k * k * (white ? 0.5 : 0.75) * dim, life: 0.7 * sk, range: 26 * k, curve: 1.9, flicker: 0.35 })
    const seen = ctx.physics.lineClear(v.set(x, y + 0.8, z), ctx.camera.position, 'blocksSight')
    if (seen) ctx.post.flash = Math.max(ctx.post.flash, THREE.MathUtils.clamp(0.42 - dist / (radius * 2.6), 0, 0.32) * dim)

    // flash: two frames of pure light
    let o = I.glow(x, y + 0.4 * k, z, 6.5 * k, 0.085, 9, 5.6, 2.9, 0.6 * dim); D[o + F.fadeOut] = 1.3
    o = P.add(GLOW, GLYPH.star + 3, x, y + 0.5 * k, z, 0, 0, 0, 0.075, 3.4 * k, 6.2 * k); D[o + F.heat] = 1; D[o + F.rot] = rnd(0, 6); D[o + F.a] = 0.9 * Math.sqrt(dim); D[o + F.soft] = 0.3; D[o + F.fadeOut] = 0.5
    o = I.glow(x, y + 0.8 * k, z, 5.5 * k, 0.6 * sk, 0.75, 0.26, 0.06, 0.8 * dim); D[o + F.fadeOut] = 1.6

    // shock front: a thin shell of light and a ring racing over the ground
    o = P.add(GLOW, GLYPH.ring, x, y + 0.4 * k, z, 0, 0, 0, 0.17 * sk, 1.2 * k, 15 * k); D[o + F.r] = 1.2; D[o + F.g] = 1.05; D[o + F.b] = 0.9; D[o + F.a] = 0.14; D[o + F.ease] = 0.8; D[o + F.fadeOut] = 1.5; D[o + F.soft] = 0.4
    if (onGround) {
      o = P.add(GLOW, GLYPH.ring, x, gy + 0.08, z, 0, 0, 0, 0.26 * sk, 1 * k, 17 * k); D[o + F.mode] = PLANE; D[o + F.ay] = 1; D[o + F.r] = 1.3; D[o + F.g] = 1; D[o + F.b] = 0.75; D[o + F.a] = 0.28; D[o + F.ease] = 1; D[o + F.fadeOut] = 1.6; D[o + F.soft] = 0.06
    }

    // fireball
    const balls = Math.round(10 * lod)
    for (let i = 0; i < balls; i++) {
      const a = (i / balls) * 6.28 + rnd(-0.4, 0.4), e = i < 3 ? rnd(0.7, 1) : rnd(0.05, 0.7), s = rnd(3, 7) * k, h = Math.cos(e * 1.45) * room(a, 5 * k / 4.4 + 0.4, 0.9 * k)
      o = P.add(FIRE, rnd(5, 11), x + Math.cos(a) * 0.35 * k * h, y + e * 0.5 * k, z + Math.sin(a) * 0.35 * k * h, Math.cos(a) * h * s, e * s * 1.15 + 1.1, Math.sin(a) * h * s, rnd(0.75, 1.25) * sk, rnd(1, 1.6) * k, rnd(3, 4.4) * k)
      D[o + F.r] = 0.13; D[o + F.g] = 0.115; D[o + F.b] = 0.105; D[o + F.drag] = 4.4; D[o + F.grav] = 2.4; D[o + F.ease] = 4; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-0.7, 0.7); D[o + F.heat] = 0.98; D[o + F.fadeOut] = 0.42; D[o + F.erode] = 0.55; D[o + F.soft] = 0.7 * k; D[o + F.sun] = sun; D[o + F.floor] = floor + 0.35 * k; D[o + F.age] = -i * 0.004
    }
    // rolling smoke, dark from the fire and slowly greyer, with a stem that climbs
    const smokes = Math.round((big ? 15 : 12) * lod)
    for (let i = 0; i < smokes; i++) {
      const a = rnd(0, 6.28), rr = rnd(0.2, 1.1) * k, stem = i % 3 === 0, tone = rnd(0.12, 0.24), w = room(a, 2.2 * k, 1.1 * k)
      o = P.add(VOLUME, TILE.smoke + (i % TILE.smokeN), x + Math.cos(a) * rr, y + rnd(0.2, 1) * k, z + Math.sin(a) * rr, Math.cos(a) * rnd(1, 3.4) * k * w, rnd(1.4, stem ? 6.4 : 3.6) * sk * (1.35 - 0.35 * w), Math.sin(a) * rnd(1, 3.4) * k * w, rnd(2.4, 4.6) * (stem ? 1.15 : 1), rnd(1.1, 1.8) * k, rnd(3.6, 5.8) * k)
      D[o + F.r] = tone * 1.05; D[o + F.g] = tone; D[o + F.b] = tone * 0.96; D[o + F.a] = 0.86; D[o + F.drag] = 2.1; D[o + F.grav] = 0.9; D[o + F.ease] = 3.4; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-0.35, 0.35); D[o + F.fadeIn] = 0.16; D[o + F.fadeOut] = 0.95; D[o + F.erode] = 1; D[o + F.turb] = 0.6; D[o + F.wind] = 1.3
      D[o + F.heat] = 0; D[o + F.soft] = 0.8 * k; D[o + F.sun] = sun; D[o + F.floor] = floor + 0.4 * k; D[o + F.age] = -rnd(0.03, 0.2)
    }
    // dust skirt running outwards along the ground
    if (onGround && !wet) {
      const skirt = Math.round(16 * lod)
      for (let i = 0; i < skirt; i++) {
        const a = (i / skirt) * 6.28 + rnd(-0.2, 0.2), w = room(a, 3.6 * k, 0.7 * k), s = rnd(8, 15) * k * w
        o = P.add(VOLUME, i % 4 ? TILE.dust + (i % TILE.dustN) : TILE.smoke + (i % TILE.smokeN), x + Math.cos(a) * 0.5 * k, gy + 0.25 * k, z + Math.sin(a) * 0.5 * k, Math.cos(a) * s, rnd(0.2, 1.1) + (1 - w) * rnd(1, 5), Math.sin(a) * s, rnd(1.3, 2.6), 0.5 * k, rnd(2, 3.4) * k * (0.7 + 0.3 * w))
        D[o + F.r] = c[0]; D[o + F.g] = c[1]; D[o + F.b] = c[2]; D[o + F.a] = i % 4 ? 0.7 : 0.4; D[o + F.drag] = 3.3; D[o + F.grav] = 0.15; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-0.6, 0.6); D[o + F.fadeIn] = 0.03; D[o + F.fadeOut] = 1.25; D[o + F.erode] = 0.95; D[o + F.wind] = 1; D[o + F.turb] = 0.4; D[o + F.soft] = 0.5; D[o + F.sun] = sun; D[o + F.floor] = floor + 0.2; D[o + F.ease] = 4
      }
      // earth thrown straight up in spikes
      for (let i = 0; i < (big ? 9 : 6); i++) {
        const a = rnd(0, 6.28), t = rnd(0.12, 0.5), s = rnd(9, 17) * sk
        o = P.add(VOLUME, TILE.dust + (i % TILE.dustN), x, gy + 0.3, z, Math.cos(a) * t * s, s, Math.sin(a) * t * s, rnd(0.7, 1.25) * sk, 0.4 * k, rnd(1.1, 1.8) * k)
        D[o + F.mode] = ALONG; D[o + F.stretch] = 0.17; D[o + F.r] = c[0] * 0.6; D[o + F.g] = c[1] * 0.58; D[o + F.b] = c[2] * 0.55; D[o + F.a] = 0.8; D[o + F.drag] = 2.4; D[o + F.grav] = -7; D[o + F.fadeOut] = 1.1; D[o + F.erode] = 0.8; D[o + F.sun] = sun; D[o + F.soft] = 0.4
      }
    }
    if (wet) { I.splash(v.set(x, gy, z), 4.5 * k); for (let i = 0; i < 5; i++) I.splash(v.set(x + rnd(-1.5, 1.5) * k, gy, z + rnd(-1.5, 1.5) * k), 2.6 * k); I.ripple(v.set(x, gy, z), 14 * k, 3, 0.5) }
    // haze that stays
    for (let i = 0; i < 4; i++) {
      const a = rnd(0, 6.28); o = P.add(VOLUME, TILE.dust + (i * 2 % TILE.dustN), x + Math.cos(a) * 1.4 * k, y + rnd(0.5, 1.8) * k, z + Math.sin(a) * 1.4 * k, Math.cos(a) * 0.5, rnd(0.1, 0.4), Math.sin(a) * 0.5, rnd(6, 9), 3.4 * k, rnd(6.5, 9) * k)
      D[o + F.r] = 0.34; D[o + F.g] = 0.32; D[o + F.b] = 0.3; D[o + F.a] = 0.24; D[o + F.drag] = 0.8; D[o + F.fadeIn] = 1.1; D[o + F.fadeOut] = 1.4; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-0.08, 0.08); D[o + F.erode] = 0.7; D[o + F.wind] = 1; D[o + F.soft] = 1.3; D[o + F.sun] = sun; D[o + F.ease] = 1.5
    }
    // sparks and embers
    const sparks = Math.round((big ? 62 : 46) * lod)
    for (let i = 0; i < sparks; i++) {
      const a = rnd(0, 6.28), e = rnd(0.05, 1.2), h = Math.cos(e), s = rnd(7, 25) * sk
      const h3 = i % 3 ? 0 : 1 + (i / 3 | 0) % 3 // every third one red, green or blue, like a rocket
      I.spark(x, y, z, Math.cos(a) * h, Math.sin(e), Math.sin(a) * h, s, rnd(0.35, 1.25), { w: rnd(0.022, 0.05) * sk, grav: -10, drag: 1.5, floor, stretch: 0.03, r: h3 === 2 ? 1.5 : h3 === 3 ? 2 : 14, g: h3 === 1 ? 1.2 : h3 === 2 ? 11 : 6, b: h3 === 1 ? 1 : h3 === 2 ? 3 : h3 === 3 ? 14 : 1.6 })
    }
    for (let i = 0; i < 16 * lod; i++) {
      const a = rnd(0, 6.28), s = rnd(1, 5); o = P.add(GLOW, GLYPH.dot, x + rnd(-1, 1) * k, y + rnd(0, 1.6) * k, z + rnd(-1, 1) * k, Math.cos(a) * s, rnd(1.5, 6), Math.sin(a) * s, rnd(1.4, 3.4), rnd(0.022, 0.045), 0.012)
      D[o + F.r] = 10; D[o + F.g] = 3.2; D[o + F.b] = 0.7; D[o + F.drag] = 1.4; D[o + F.grav] = 0.5; D[o + F.turb] = 5; D[o + F.wind] = 1.5; D[o + F.fadeOut] = 0.8; D[o + F.soft] = 0.03; D[o + F.floor] = floor
    }
    // splinters of baubles, scraps of paper, and gold dust that sinks slowly
    if (dist < 70) {
      party(x, y + 0.3, z, Math.round((big ? 34 : 24) * lod), 11 * sk, 1, floor, big)
      for (let i = 0; i < (big ? 30 : 20) * lod; i++) { const a = rnd(0, 6.28), e = rnd(0.2, 1.4), s = rnd(3, 11) * sk; o = P.add(GLOW, GLYPH.glint, x, y + 0.5, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rnd(0.9, 2.6), rnd(0.2, 0.55), 0.08); D[o + F.r] = 9; D[o + F.g] = i % 4 ? 4.4 : 5.4; D[o + F.b] = i % 4 ? 1.4 : 6; D[o + F.drag] = 2.6; D[o + F.grav] = -1.7; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-5, 5); D[o + F.fadeOut] = 0.7; D[o + F.soft] = 0.05; D[o + F.floor] = floor }
    }
    // debris; the biggest pieces drag smoke
    if (dist < 60) {
      const n = Math.round((big ? 34 : 24) * lod), base = white ? [0.74, 0.79, 0.88] : surface === 'metal' ? [0.12, 0.12, 0.13] : surface === 'wood' ? [0.4, 0.29, 0.18] : c.map((q) => q * 0.62)
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.28), e = rnd(0.35, 1.35), s = rnd(5, 14) * sk, h = Math.cos(e), q = rnd(0.025, 0.1) * (i < 5 ? 1.7 : 1) * sk, l = rnd(0.5, 1.1)
        const it = solids.chips.add(x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3, Math.cos(a) * h * s, Math.sin(e) * s, Math.sin(a) * h * s, q, q * rnd(0.4, 1), q * rnd(0.8, 1.6), col.setRGB(base[0] * l, base[1] * l, base[2] * l), rnd(3, 6), floor)
        it.bounce = 0.3
        if (i < (big ? 7 : 5)) trails.push({ it, t: 0, next: 0, k: sk, sun })
      }
    }
    if (g && onGround && !wet) decals.add(DECAL.scorch + (Math.random() < 0.5 ? 1 : 0), v.set(x, gy + 0.01, z), g.normal, rnd(4.4, 5.2) * k, { big: true })
  }
  function update(dt) {
    for (let i = trails.length; i--;) {
      const t = trails[i]; t.t += dt
      if (!t.it.live || t.it.rest || t.t > 0.95) { trails.splice(i, 1); continue }
      if ((t.next -= dt) > 0) continue
      t.next = 0.022; const q = t.it.p, f = 1 - t.t / 0.95
      let o = P.add(VOLUME, TILE.smoke + (Math.random() * TILE.smokeN | 0), q.x, q.y, q.z, rnd(-0.2, 0.2), rnd(0, 0.4), rnd(-0.2, 0.2), rnd(0.5, 1.1), 0.2 * t.k, rnd(0.45, 0.8) * t.k * (0.5 + f * 0.5))
      { const w = t.it.v; D[o + F.mode] = ALONG; D[o + F.ax] = w.x * 0.045; D[o + F.ay] = w.y * 0.045; D[o + F.az] = w.z * 0.045 }
      D[o + F.r] = D[o + F.g] = D[o + F.b] = 0.2; D[o + F.a] = 0.6 * f; D[o + F.drag] = 2; D[o + F.rot] = rnd(0, 6.28); D[o + F.fadeOut] = 1.3; D[o + F.erode] = 1; D[o + F.wind] = 1; D[o + F.sun] = t.sun; D[o + F.soft] = 0.15
      if (t.t < 0.3) { o = P.add(FIRE, 14, q.x, q.y, q.z, 0, 0.3, 0, 0.22, 0.22 * t.k, 0.34 * t.k); D[o + F.r] = D[o + F.g] = D[o + F.b] = 0.1; D[o + F.heat] = 1; D[o + F.rot] = rnd(0, 6.28); D[o + F.soft] = 0.1 }
    }
  }
  return { explode, update, get trails() { return trails.length } }
}
