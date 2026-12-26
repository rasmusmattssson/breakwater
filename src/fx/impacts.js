import * as THREE from 'three'
import { F, VOLUME, GLOW, LIT, ALONG, PLANE } from './particles.js'
import { GLYPH, TILE, DECAL } from './atlas.js'

const rnd = (a, b) => a + Math.random() * (b - a)
const FORCE = { ar: 1, smg: 0.8, shotgun: 0.62, sniper: 1.7, dmr: 1.35, lmg: 1.1, pistol: 0.85, revolver: 1.2 }
const n = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), grain = new THREE.Vector3(), col = new THREE.Color()
export const DUST = { concrete: [0.68, 0.63, 0.56], dirt: [0.29, 0.215, 0.145], sandbag: [0.62, 0.5, 0.34], wood: [0.66, 0.5, 0.34], metal: [0.32, 0.31, 0.3], glass: [0.6, 0.64, 0.66], water: [0.62, 0.67, 0.7] }
export const SNOW = [0.86, 0.9, 0.97]

export function createImpacts(ctx, P, decals, solids, sunAt) {
  const D = P.data
  const basis = (normal) => { n.copy(normal).normalize(); t1.crossVectors(Math.abs(n.y) > 0.9 ? r.set(1, 0, 0) : up, n).normalize(); t2.crossVectors(n, t1) }
  /** Cloud of dust thrown along the normal. */
  function puff(x, y, z, { along = 1.6, side = 0.7, s0 = 0.08, s1 = 0.6, life = 0.8, a = 0.5, c, sun = 1, grav = -0.4, thick = false, delay = 0, drag = 5, soft = 0.25 }) {
    const o = P.add(VOLUME, thick ? TILE.smoke + (Math.random() * TILE.smokeN | 0) : TILE.dust + (Math.random() * TILE.dustN | 0), x, y, z,
      n.x * along + t1.x * rnd(-side, side) + t2.x * rnd(-side, side), n.y * along + t1.y * rnd(-side, side) + t2.y * rnd(-side, side), n.z * along + t1.z * rnd(-side, side) + t2.z * rnd(-side, side), life, s0, s1)
    D[o + F.r] = c[0]; D[o + F.g] = c[1]; D[o + F.b] = c[2]; D[o + F.a] = a; D[o + F.drag] = drag; D[o + F.grav] = grav; D[o + F.fadeOut] = 1.4; D[o + F.fadeIn] = 0.012; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-1, 1)
    D[o + F.erode] = 0.85; D[o + F.wind] = 0.7; D[o + F.turb] = 0.5; D[o + F.sun] = sun; D[o + F.soft] = soft; D[o + F.age] = -delay
    return o
  }
  function spark(x, y, z, dx, dy, dz, speed, life, { w = 0.014, grav = -11, drag = 1.2, floor = -1e4, r: cr = 14, g = 7, b = 2.2, stretch = 0.022 } = {}) {
    const o = P.add(GLOW, GLYPH.spark, x, y, z, dx * speed, dy * speed, dz * speed, life, w, w * 0.4)
    D[o + F.mode] = ALONG; D[o + F.stretch] = stretch; D[o + F.grav] = grav; D[o + F.drag] = drag; D[o + F.floor] = floor; D[o + F.bounce] = 0.4; D[o + F.r] = cr; D[o + F.g] = g; D[o + F.b] = b; D[o + F.fadeOut] = 0.7; D[o + F.soft] = 0.03; D[o + F.ease] = 0
    return o
  }
  const glow = (x, y, z, size, life, cr, g, b, soft = 0.1) => { const o = P.add(GLOW, GLYPH.glow, x, y, z, 0, 0, 0, life, size, size * 0.7); D[o + F.r] = cr; D[o + F.g] = g; D[o + F.b] = b; D[o + F.fadeOut] = 2; D[o + F.soft] = soft; return o }
  function chips(x, y, z, count, size, speed, color, life, { flat = 1, long = 1, floor, spread = 0.9, vary = 0.35, drag = 0.15 }) {
    for (let i = 0; i < count; i++) {
      const s = size * rnd(0.4, 1.25), k = speed * rnd(0.35, 1.2), a = rnd(-spread, spread), b = rnd(-spread, spread), l = 1 - vary / 2 + Math.random() * vary
      const it = solids.chips.add(x, y, z, (n.x + t1.x * a + t2.x * b) * k, (n.y + t1.y * a + t2.y * b) * k + rnd(0.2, 1.4), (n.z + t1.z * a + t2.z * b) * k, s, s * flat, s * long, col.setRGB(color[0] * l, color[1] * l, color[2] * l), life * rnd(0.7, 1.3), floor)
      it.drag = drag
    }
  }

  /** True where snow lies: under the open sky, not indoors or in a tunnel. */
  const snowy = (p) => (ctx.world.snowAt ? ctx.world.snowAt(p) > 0.5 : false)
  /** Bullet or blast into lying snow: a white jet, a cloud of powder and a few lumps. */
  function snowHit(x, y, z, f, lod, sun, floor, far) {
    for (let i = 0; i < (far ? 1 : 2); i++) { const o = puff(x, y, z, { along: rnd(3.8, 6.8), side: 0.9, s0: 0.10, s1: rnd(0.6, 0.9) * f, life: rnd(0.36, 0.6), a: 0.95, c: SNOW, sun, grav: -5, drag: 5.5, thick: true, soft: 0.03 }); D[o + F.mode] = ALONG; D[o + F.stretch] = 0.10 }
    for (let i = 0; i < Math.max(1, Math.round(5 * lod)); i++) puff(x + n.x * 0.05 * i, y + n.y * 0.05 * i, z + n.z * 0.05 * i, { along: rnd(0.7, 3.4), side: 1, s0: 0.18, s1: rnd(0.9, 1.6) * (0.5 + f * 0.5), life: rnd(0.8, 1.8), a: 0.72, c: SNOW, sun, grav: -0.9, thick: i === 0, soft: 0.08 })
    if (!far) chips(x, y, z, Math.round(9 * lod), 0.026, 3.8, [0.8, 0.85, 0.93], 1.5, { floor, spread: 0.7 })
    for (let i = 0; i < 3 * lod; i++) { const o = P.add(GLOW, GLYPH.glint, x, y, z, rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(0.4, 0.9), 0.06, 0.02); D[o + F.r] = 1.6; D[o + F.g] = 2; D[o + F.b] = 2.6; D[o + F.grav] = -4; D[o + F.drag] = 2; D[o + F.spin] = 8; D[o + F.soft] = 0.02 }
  }

  let budget = 0, lastFrame = -1
  /** Marks are no wider than the face they sit on (the edge of a step, a rail): what would hang in the air is left out. */
  const fits = (size, face) => (face ? Math.min(size, face * 1.5) : size)
  function impact({ point: p, normal, surface, dir, weaponId, face = 0 }) {
    if (ctx.time.frame !== lastFrame) { lastFrame = ctx.time.frame; budget = 0 }
    budget++
    const cam = ctx.camera.position, dist = p.distanceTo(cam), f = FORCE[weaponId] ?? 1
    basis(normal)
    const far = dist > 38, lod = (dist > 22 ? 0.5 : 1) * (budget > 6 ? 0.45 : 1), c = DUST[surface] || DUST.concrete
    if (surface !== 'water' && normal.y > 0.55 && snowy(p)) {
      decals.add(DECAL.snow, p, n, 0.26 * (0.7 + f * 0.3) * rnd(0.85, 1.25)); const fl = ctx.physics.groundAt(p.x, p.z, p.y + 0.1, 3)
      return snowHit(p.x, p.y + 0.03, p.z, f, lod, sunAt(p, n), fl ? fl.y : p.y, far)
    }
    // decals first: they are what stays
    if (surface !== 'water') {
      const two = Math.random() < 0.5 ? 1 : 0
      if (surface === 'metal') decals.add(DECAL.metal + two, p, n, fits(0.115 * (0.75 + f * 0.3) * rnd(0.85, 1.15), face))
      else if (surface === 'wood') { grain.copy(Math.abs(n.y) > 0.8 ? t1 : up).cross(n); decals.add(DECAL.wood + two, p, n, fits(0.15 * (0.75 + f * 0.3) * rnd(0.85, 1.2), face), { along: grain }) }
      else if (surface === 'glass') { /* a pane breaks (glass.js): no mark can stay on it */ }
      else if (surface === 'dirt') decals.add(DECAL.dirt, p, n, 0.2 * (0.7 + f * 0.3) * rnd(0.8, 1.3))
      else if (surface === 'sandbag') decals.add(DECAL.sandbag, p, n, 0.14 * rnd(0.8, 1.2))
      else decals.add(DECAL.concrete + two, p, n, 0.17 * (0.7 + f * 0.35) * rnd(0.8, 1.25))
    }
    const x = p.x + n.x * 0.02, y = p.y + n.y * 0.02, z = p.z + n.z * 0.02
    const sun = sunAt(p, n)
    const fl = ctx.physics.groundAt(x + n.x * 0.35, z + n.z * 0.35, y + 0.06, 14), floor = fl ? fl.y : -1e4
    r.copy(dir).addScaledVector(n, -2 * dir.dot(n)).normalize()                    // the way a bullet glances off
    if (dist < 24 && budget < 5 && Math.abs(normal.y) < 0.5 && snowy(r.copy(p).addScaledVector(n, 0.35))) for (let i = 0; i < 2; i++) puff(x, y, z, { along: rnd(0.3, 1.1), side: 0.5, s0: 0.1, s1: rnd(0.35, 0.6), life: rnd(0.7, 1.2), a: 0.34, c: SNOW, sun, grav: -1.6 }) // powder shaken off the wall
    r.copy(dir).addScaledVector(n, -2 * dir.dot(n)).normalize()
    if (surface === 'metal') {
      glow(x, y, z, 0.5 * f, 0.07, 9, 5, 2.2); glow(x, y, z, 0.07, 0.55, 5, 1.6, 0.4, 0.02)
      const c2 = Math.round(rnd(16, 26) * lod * (0.6 + f * 0.4))
      for (let i = 0; i < c2; i++) { const k = rnd(0.2, 1), dx = r.x * k + n.x * 0.5 + rnd(-0.6, 0.6), dy = r.y * k + n.y * 0.5 + rnd(-0.45, 0.75), dz = r.z * k + n.z * 0.5 + rnd(-0.6, 0.6); spark(x, y, z, dx, dy, dz, rnd(2, 12), rnd(0.14, 0.62) , { floor, w: rnd(0.006, 0.016) }) }
      puff(x, y, z, { along: 1.1, s0: 0.05, s1: 0.32 * f + 0.08, life: 0.55, a: 0.3, c, sun, grav: 0.3 })
      return
    }
    if (surface === 'water') return splash(p, 1.5 * f)
    if (surface === 'glass') {
      glow(x, y, z, 0.2, 0.05, 3, 3.6, 4); puff(x, y, z, { along: 0.9, s0: 0.05, s1: 0.4, life: 0.5, a: 0.3, c, sun })
      if (!far) chips(x, y, z, Math.round(15 * lod), 0.026, 3, [0.55, 0.68, 0.7], 2.6, { flat: 0.12, floor, spread: 1 })
      for (let i = 0; i < 4 * lod; i++) { const o = P.add(GLOW, GLYPH.glint, x, y, z, n.x * rnd(0.5, 2.5) + rnd(-1, 1), rnd(-0.2, 1.6), n.z * rnd(0.5, 2.5) + rnd(-1, 1), rnd(0.25, 0.6), 0.07, 0.03); D[o + F.r] = 3 * sun + 0.6; D[o + F.g] = 2.7 * sun + 0.7; D[o + F.b] = 2.2 * sun + 0.8; D[o + F.grav] = -11; D[o + F.spin] = 9; D[o + F.soft] = 0.02 }
      return
    }
    const soil = surface === 'dirt', bag = surface === 'sandbag', wood = surface === 'wood'
    if (!wood && !bag) glow(x, y, z, 0.16 * f, 0.035, 4, 2.4, 1.2)
    // a fast narrow jet, then a cloud that hangs
    for (let i = 0; i < (far ? 1 : 2); i++) { const o = puff(x, y, z, { along: rnd(3.5, 6.5) * (soil ? 1.15 : 1), side: 0.9, s0: 0.07, s1: rnd(0.4, 0.62) * f, life: rnd(0.3, 0.5), a: 0.9, c, sun, grav: soil ? -4 : -1.5, drag: 7, thick: soil }); D[o + F.mode] = ALONG; D[o + F.stretch] = 0.09 }
    const clouds = Math.max(1, Math.round((soil || bag ? 5 : wood ? 3 : 4) * lod))
    for (let i = 0; i < clouds; i++) puff(x + n.x * 0.05 * i, y + n.y * 0.05 * i, z + n.z * 0.05 * i, { along: rnd(0.8, 4.2), side: 1, s0: 0.12, s1: rnd(0.65, 1.15) * (0.5 + f * 0.5) * (wood ? 0.7 : 1), life: rnd(0.7, 1.7), a: soil ? 0.75 : wood ? 0.55 : 0.7, c, sun, grav: soil ? -1.2 : -0.35, thick: i === 0 && !wood })
    if (far) return
    if (wood) chips(x, y, z, Math.round(rnd(9, 15) * lod * (0.6 + f * 0.4)), 0.012, 4.6, [0.62, 0.45, 0.27], 3.2, { flat: 0.6, long: rnd(4, 7), floor, spread: 0.85, drag: 0.6 })
    else if (soil) chips(x, y, z, Math.round(8 * lod), 0.026, 3.6, [0.15, 0.11, 0.075], 1.8, { floor, spread: 0.6 })
    else if (bag) chips(x, y, z, Math.round(5 * lod), 0.012, 1.6, [0.5, 0.4, 0.26], 1.3, { floor })
    else { chips(x, y, z, Math.round(rnd(9, 14) * lod * (0.6 + f * 0.4)), 0.02, 4.4, [0.5, 0.47, 0.42], 3, { flat: 0.6, floor }); if (Math.random() < 0.4) for (let i = 0; i < 3; i++) spark(x, y, z, r.x + n.x * 0.4 + rnd(-0.5, 0.5), r.y + n.y * 0.4 + rnd(-0.3, 0.6), r.z + n.z * 0.4 + rnd(-0.5, 0.5), rnd(3, 7), rnd(0.1, 0.25), { floor, w: 0.008 }) }
  }
  /**
   * The other side of a thing a bullet went through: a hole with its edges bent out, splinters thrown on along the way of the bullet, a short light.
   * keep: how much of the bullet is left. The harder the thing was, the more it tears out.
   */
  let outs = 0, outFrame = -1
  function exit({ point: p, normal, surface, dir, weaponId, keep = 0.7, face = 0 }) {
    if (ctx.time.frame !== outFrame) { outFrame = ctx.time.frame; outs = 0 }
    const dist = p.distanceTo(ctx.camera.position), f = FORCE[weaponId] ?? 1, wood = surface !== 'metal', c = DUST[surface] || DUST.wood
    basis(normal); if (++outs > 8 || dist > 70) return
    const two = Math.random() < 0.5 ? 1 : 0
    if (wood) { grain.copy(Math.abs(n.y) > 0.8 ? t1 : up).cross(n); decals.add(DECAL.wood + two, p, n, fits(0.19 * (0.75 + f * 0.3) * rnd(0.9, 1.25), face), { along: grain }) } else decals.add(DECAL.metal + two, p, n, fits(0.13 * (0.75 + f * 0.3) * rnd(0.9, 1.2), face))
    const x = p.x + n.x * 0.02, y = p.y + n.y * 0.02, z = p.z + n.z * 0.02, sun = sunAt(p, n), lod = (dist > 22 ? 0.5 : 1) * (outs > 3 ? 0.5 : 1)
    const fl = ctx.physics.groundAt(x + dir.x * 0.8, z + dir.z * 0.8, y + 0.06, 14), floor = fl ? fl.y : -1e4
    // everything flies on the way the bullet flew, not straight off the wall
    basis(r.copy(normal).multiplyScalar(0.35).add(dir))
    for (let i = 0; i < (dist > 30 ? 1 : 2); i++) { const o = puff(x, y, z, { along: rnd(3, 7.5), side: 0.8, s0: 0.05, s1: rnd(0.3, 0.5) * f, life: rnd(0.22, 0.42), a: wood ? 0.8 : 0.4, c, sun, grav: -1, drag: 6 }); D[o + F.mode] = ALONG; D[o + F.stretch] = 0.1 }
    if (wood) {
      puff(x, y, z, { along: rnd(0.8, 2.2), side: 0.8, s0: 0.1, s1: rnd(0.45, 0.8), life: rnd(0.6, 1.1), a: 0.42, c, sun, grav: -0.3 }); glow(x, y, z, 0.12 * f, 0.03, 2.4, 1.6, 0.8)
      if (dist < 38) chips(x, y, z, Math.round(rnd(8, 14) * lod * (0.6 + f * 0.4)), 0.013, 6, [0.66, 0.48, 0.29], 3.4, { flat: 0.5, long: rnd(5, 9), floor, spread: 0.5, drag: 0.7 })
    } else {
      glow(x, y, z, 0.55 * f, 0.07, 8, 4.6, 2); glow(x, y, z, 0.07, 0.5, 5, 1.6, 0.4, 0.02)
      for (let i = 0, m = Math.round(rnd(16, 26) * lod * (0.6 + f * 0.4)); i < m; i++) spark(x, y, z, n.x + t1.x * rnd(-0.45, 0.45) + t2.x * rnd(-0.45, 0.45), n.y + t1.y * rnd(-0.45, 0.45) + t2.y * rnd(-0.45, 0.45), n.z + t1.z * rnd(-0.45, 0.45) + t2.z * rnd(-0.45, 0.45), rnd(3, 13) * (0.5 + keep * 0.6), rnd(0.12, 0.45), { floor, w: rnd(0.006, 0.014) })
    }
  }
  function ripple(p, size, life, a = 0.5, delay = 0) { const o = P.add(LIT, GLYPH.ripple, p.x, p.y + 0.02, p.z, 0, 0, 0, life, size * 0.12, size); D[o + F.mode] = PLANE; D[o + F.ay] = 1; D[o + F.r] = 0.75; D[o + F.g] = 0.8; D[o + F.b] = 0.85; D[o + F.a] = a; D[o + F.fadeOut] = 1.6; D[o + F.soft] = 0.02; D[o + F.age] = -delay; D[o + F.rot] = rnd(0, 6.28) }
  function splash(p, k = 1) {
    n.set(0, 1, 0); t1.set(1, 0, 0); t2.set(0, 0, 1); const sun = sunAt(p, n)
    for (let i = 0; i < 3; i++) { const o = P.add(LIT, GLYPH.spray, p.x + rnd(-0.05, 0.05), p.y + 0.12 * k, p.z + rnd(-0.05, 0.05), rnd(-0.4, 0.4), rnd(1.5, 3.4) * Math.sqrt(k), rnd(-0.4, 0.4), rnd(0.38, 0.62), 0.16 * k, rnd(0.55, 0.95) * k); D[o + F.r] = 0.8; D[o + F.g] = 0.86; D[o + F.b] = 0.9; D[o + F.a] = 0.9; D[o + F.grav] = -8; D[o + F.rot] = rnd(-0.25, 0.25); D[o + F.fadeOut] = 0.9; D[o + F.sun] = sun; D[o + F.soft] = 0.05 }
    const o = P.add(LIT, GLYPH.crown, p.x, p.y + 0.04, p.z, 0, 0.3, 0, 0.35, 0.1 * k, 0.75 * k); D[o + F.mode] = PLANE; D[o + F.ay] = 1; D[o + F.r] = 0.85; D[o + F.g] = 0.9; D[o + F.b] = 0.93; D[o + F.a] = 0.8; D[o + F.sun] = sun; D[o + F.soft] = 0.02; D[o + F.rot] = rnd(0, 6)
    puff(p.x, p.y + 0.05, p.z, { along: 1.6 * k, side: 0.4, s0: 0.1 * k, s1: 0.7 * k, life: 0.6, a: 0.3, c: DUST.water, sun, grav: -2 })
    ripple(p, 1.1 * k, 1.1, 0.32); ripple(p, 1.9 * k, 1.9, 0.2, 0.12)
  }
  /** A hit on a body: snow and a little red fluff knocked out of the coat. */
  function body({ victim, point: p, dir, part, amount, killed, weaponId }) {
    if (victim?.kind === 'nutcracker') return // wood: nutcracker.js
    if (victim.isPlayer || weaponId === 'frag' || weaponId === 'airstrike' || weaponId === 'fall' || weaponId === 'firework' || weaponId === 'snowball') return // launchers.js draws the snow
    n.copy(dir).multiplyScalar(-1).normalize(); if (n.lengthSq() < 0.5) n.set(0, 0, 1); basis(r.copy(n))
    const k = Math.min(1.5, 0.7 + amount / 80), sun = sunAt(p, n), x = p.x + n.x * 0.16, y = p.y + n.y * 0.16, z = p.z + n.z * 0.16
    for (let i = 0; i < 3; i++) puff(x, y, z, { along: rnd(0.4, 2.2), side: 0.7, s0: 0.1, s1: rnd(0.32, 0.5) * k, life: rnd(0.26, 0.45), a: 0.85, c: i ? SNOW : [0.34, 0.05, 0.055], sun, grav: -1.4, soft: 0.05 })
    puff(x, y, z, { along: 0.8, side: 0.6, s0: 0.12, s1: 0.6 * k, life: 0.65, a: 0.4, c: SNOW, sun, soft: 0.05 })
    if (part === 'head' || killed) { const o = puff(p.x + dir.x * 0.15, p.y + dir.y * 0.15, p.z + dir.z * 0.15, { along: -2.2, side: 0.4, s0: 0.07, s1: 0.42, life: 0.36, a: 0.5, c: [0.42, 0.07, 0.075], sun, soft: 0.08 }); D[o + F.mode] = ALONG; D[o + F.stretch] = 0.07 }
  }
  return { impact, exit, snowy, snowHit, splash, ripple, body, puff, spark, glow, chips, basis, n, t1, t2 }
}
