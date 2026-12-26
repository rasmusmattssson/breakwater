import * as THREE from 'three'
import { F, VOLUME, FIRE, GLOW, ALONG, PLANE } from './particles.js'
import { GLYPH, TILE } from './atlas.js'

// The warship's guns: the flash, the cloud and the shock at the barrel, a shell that climbs into the dark, and the same shell coming down.
// Uses the pool, the lights and the helpers of index.js: no draw calls and no lights of its own. The blast on the ground is explosions.js.
const rnd = (a, b) => a + Math.random() * (b - a)
const FALL = 1.15 // seconds before it lands a shell can be seen again

export function createShipGunFx(ctx, P, I, lights, sunAt) {
  const D = P.data, dir = new THREE.Vector3(), v = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), shells = []
  const add = (kind, tile, x, y, z, vx, vy, vz, life, s0, s1, set) => { const o = P.add(kind, tile, x, y, z, vx, vy, vz, life, s0, s1); for (const k in set) D[o + F[k]] = set[k]; return o }

  /** One barrel fires. from: the mouth of the barrel, position: where the shell comes down. */
  function fired({ from, position, landAt, muzzle }) {
    const g = ctx.world.shipGuns, d = g?.directions?.[muzzle], x = from.x, y = from.y, z = from.z, dist = from.distanceTo(ctx.camera.position), lod = dist > 55 ? 0.65 : 1
    if (d && d.lengthSq() > 0.5) dir.copy(d).normalize(); else dir.copy(position).sub(from).setY(0).normalize().multiplyScalar(0.8).setY(0.6)
    side.crossVectors(dir, up).normalize(); v.crossVectors(side, dir)
    const sun = sunAt(from, null), out = (k, w) => [dir.x * k + (side.x * w[0] + v.x * w[1]) * k, dir.y * k + (side.y * w[0] + v.y * w[1]) * k, dir.z * k + (side.z * w[0] + v.z * w[1]) * k], cone = (s) => [rnd(-s, s), rnd(-s, s)]
    const at = (m) => [x + dir.x * m, y + dir.y * m, z + dir.z * m]
    lights.flash(...at(2.2), { color: 0xffd9a0, end: 0xff6a1c, power: 420, life: 0.42, range: 46, curve: 2.2, flicker: 0.2 })
    if (dist < 70) ctx.player?.shake?.(Math.max(0, 0.75 * (1 - dist / 70)))
    if (dist < 16 && ctx.post) ctx.post.flash = Math.max(ctx.post.flash, 0.16 * (1 - dist / 16))
    // two frames of white light, a star, and a glow that dies with the fire
    let o = I.glow(...at(1.6), 11, 0.09, 10, 6.4, 3.2, 0.7); D[o + F.fadeOut] = 1.2
    add(GLOW, GLYPH.star + 1, ...at(1.8), 0, 0, 0, 0.08, 6, 10, { heat: 1, rot: rnd(0, 6), a: 0.9, soft: 0.4, fadeOut: 0.5 })
    o = I.glow(...at(4), 9, 0.5, 1, 0.36, 0.08, 0.9); D[o + F.fadeOut] = 1.6
    add(GLOW, GLYPH.ring, ...at(1), 0, 0, 0, 0.3, 1.5, 22, { mode: PLANE, ax: dir.x, ay: dir.y, az: dir.z, r: 1.3, g: 1.1, b: 0.9, a: 0.24, ease: 0.9, fadeOut: 1.5, soft: 0.5 })
    // the tongue of fire
    for (let i = 0; i < 12; i++) { const k = rnd(9, 34), [a, b, c] = out(k, cone(0.17)); add(FIRE, rnd(4, 9), ...at(0.4 + i * 0.12), a, b, c, rnd(0.3, 0.62), rnd(0.7, 1.2), rnd(2.2, 3.8), { r: 0.14, g: 0.12, b: 0.1, drag: 5, grav: 1.5, ease: 4, rot: rnd(0, 6.28), spin: rnd(-1, 1), heat: 1, fadeOut: 0.5, erode: 0.6, soft: 0.7, sun }) }
    // the cloud: thrown out ahead, stopped by the air, then drifting off over the water
    const n = Math.round(24 * lod)
    for (let i = 0; i < n; i++) {
      const far = i / n, k = 5 + 30 * far * far, [a, b, c] = out(k, cone(0.24)), tone = rnd(0.42, 0.6)
      add(VOLUME, TILE.smoke + (i % TILE.smokeN), ...at(0.3 + far * 1.2), a, b + 0.4, c, rnd(2.6, 5.4), rnd(0.6, 1.1), rnd(3.4, 6.2), { r: tone, g: tone * 0.96, b: tone * 0.9, a: 0.72, drag: 3.6, grav: 0.35, ease: 3.2, rot: rnd(0, 6.28), spin: rnd(-0.4, 0.4), fadeIn: 0.05, fadeOut: 1.1, erode: 0.95, wind: 1.4, turb: 0.7, soft: 0.9, sun, age: -rnd(0, 0.07) })
    }
    for (let i = 0; i < 26 * lod; i++) { const [a, b, c] = out(1, cone(0.3)); I.spark(...at(0.5), a, b, c, rnd(18, 55), rnd(0.25, 0.8), { w: rnd(0.02, 0.045), grav: -7, drag: 2.2, stretch: 0.03, r: 14, g: 6.5, b: 1.8 }) }
    // the shock shakes the snow off the deck underneath
    const deck = ctx.physics.groundAt(x, z, y, 14)
    if (deck) for (let i = 0; i < 12 * lod; i++) { const a = i / 12 * 6.283 + rnd(-0.2, 0.2), s = rnd(5, 11); add(VOLUME, TILE.dust + (i % TILE.dustN), x + Math.cos(a), deck.y + 0.25, z + Math.sin(a), Math.cos(a) * s, rnd(0.3, 1.6), Math.sin(a) * s, rnd(1, 2), 0.5, rnd(1.8, 3), { r: 0.86, g: 0.9, b: 0.97, a: 0.5, drag: 3.4, rot: rnd(0, 6.28), fadeOut: 1.3, erode: 0.9, wind: 1, soft: 0.5, sun, floor: deck.y + 0.1 }) }
    // the shell leaves: a bright line that climbs away
    { const [a, b, c] = [dir.x * 150, Math.max(dir.y, 0.35) * 150, dir.z * 150]; add(GLOW, GLYPH.tracer, ...at(3), a, b, c, 0.55, 0.7, 0.3, { mode: ALONG, stretch: 0.045, r: 9, g: 5, b: 2.2, grav: -20, fadeOut: 1.2, soft: 0.2 }) }
    if (shells.length < 9) shells.push({ x: position.x, y: position.y, z: position.z, fx: (position.x - x) * 0.16, fz: (position.z - z) * 0.16, land: landAt, n: 0 })
  }
  function update(dt) {
    for (let i = shells.length; i--;) {
      const s = shells[i], left = s.land - ctx.time.now; if (left <= 0) { shells.splice(i, 1); continue } if (left > FALL) continue
      // steep and fast: 62 metres up when it comes into sight
      const h = left * 54, x = s.x - s.fx * left, y = s.y + h, z = s.z - s.fz * left, l = Math.hypot(s.fx, 54, s.fz), ax = s.fx / l, ay = -54 / l, az = s.fz / l
      add(GLOW, GLYPH.tracer, x - ax * 4, y - ay * 4, z - az * 4, 0, 0, 0, 1e-4, 1, 1, { fadeOut: 0, mode: ALONG, ax: ax * 7, ay: ay * 7, az: az * 7, r: 7, g: 3.6, b: 1.4, soft: 0.2 })
      add(GLOW, GLYPH.glow, x, y, z, 0, 0, 0, 1e-4, 3.4, 3.4, { fadeOut: 0, r: 1.6, g: 0.8, b: 0.32, soft: 0.2 })
      // its light on the ground grows, which is the last chance to see where it comes down
      const k = 1 - left / FALL; add(GLOW, GLYPH.glow, s.x, s.y + 0.06, s.z, 0, 0, 0, 1e-4, 2 + 6 * k, 2 + 6 * k, { mode: PLANE, ay: 1, fadeOut: 0, r: 0.5 * k, g: 0.2 * k, b: 0.06 * k, soft: 0.05 })
      for (let t = Math.random() * dt * 60; t < dt * 60; t += 1) { const b = t / 60 * 54; add(VOLUME, TILE.smoke + (s.n++ % TILE.smokeN), x - ax * b, y - ay * b, z - az * b, 0, 0, 0, rnd(0.7, 1.3), 0.35, rnd(0.9, 1.5), { r: 0.36, g: 0.34, b: 0.32, a: 0.5, rot: rnd(0, 6.28), fadeOut: 1.3, erode: 0.9, wind: 1, soft: 0.2, sun: 0.4 }) }
    }
  }
  return { fired, update, clear() { shells.length = 0 }, get flying() { return shells.length } }
}
