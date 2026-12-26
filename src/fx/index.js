import * as THREE from 'three'
import { createRng } from '../core/rng.js'
import { bakeAtlases, DECAL } from './atlas.js'
import { measureSky } from './sky.js'
import { createParticles, F } from './particles.js'
import { createDecals } from './decals.js'
import { createSolids, chunkGeometry, casingGeometry, casingMaterial, leafGeometry, confettiMaterial } from './debris.js'
import { createLights } from './lights.js'
import { createMotes } from './motes.js'
import { createMuzzle } from './muzzle.js'
import { createImpacts, DUST, SNOW } from './impacts.js'
import { createExplosions } from './explosions.js'
import { createAir } from './air.js'
import { createShipGunFx } from './shipguns.js'
import { createGlassFx } from './glass.js'
import { createLauncherFx } from './launchers.js'
import { createDropFx } from './drops.js'
import { createNutFx } from './nutcracker.js'

// Effects. Everything is pooled and answers to events; nothing is created while the game runs.
//   world: particles 1 draw, decals 1, boot prints 1, chips 1, confetti 1, casings 1, dust motes 1
//   while it falls or lies there: the present out of the sky 1, its parachute with ropes 1
//   while they fly: the sleigh 9, its presents 1, glass baubles 1, shards of window panes 1
//   hands: particles 1, casings 1
const rnd = (a, b) => a + Math.random() * (b - a)

export default function createFx(ctx) {
  const { events } = ctx, up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3()
  const atlas = bakeAtlases(ctx.renderer), sky = measureSky(ctx), lights = createLights(ctx, 3)
  sky.lights = lights.lights
  { // powder snow is lit by the blue sky here, but lies next to snow lit by warm lamps: take most of the blue out and lift it
    const m = [sky.up.r + sky.down.r, sky.up.g + sky.down.g, sky.up.b + sky.down.b], l = (m[0] + m[1] + m[2]) / 3
    for (let i = 0; i < 3; i++) SNOW[i] = [1, 0.97, 1.06][i] * Math.pow(l / Math.max(0.02, m[i]), 0.7) * Math.min(2, Math.max(1, 0.46 / l))
  }
  const world = createParticles(ctx, atlas, sky, { max: 2200 }), view = createParticles(ctx, atlas, sky, { max: 160, view: true })
  const decals = createDecals(ctx, atlas, { holes: 280 }), D = world.data
  const casing = casingGeometry(), brassMat = casingMaterial()
  const solids = {
    chips: createSolids(ctx, { scene: ctx.scene, geometry: chunkGeometry(createRng(5)), material: new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, flatShading: true }), max: 320, name: 'fx-chips', shadow: true }),
    party: createSolids(ctx, { scene: ctx.scene, geometry: leafGeometry(), material: confettiMaterial(), max: 300, name: 'fx-confetti', shadow: true }),
    brass: createSolids(ctx, { scene: ctx.scene, geometry: casing, material: brassMat, max: 72, name: 'fx-brass', shadow: true }),
    hand: createSolids(ctx, { scene: ctx.viewScene, geometry: casing, material: brassMat, max: 10, name: 'fx-brass-hand' }),
  }
  const handMatrix = solids.hand.mesh; handMatrix.matrixAutoUpdate = false
  /** 1 where the sun reaches a point, 0 in shadow. One ray per effect. */
  const sunAt = (p, n) => { v.copy(p); if (n) v.addScaledVector(n, 0.12); return ctx.physics.raycast(v, sky.dir, 90, 'blocksSight') ? 0.06 : 1 }
  const I = createImpacts(ctx, world, decals, solids, sunAt)
  const muzzle = createMuzzle(ctx, world, view, lights, sunAt, solids)
  const PARTY = [0xc8202c, 0xe0a52a, 0x1c8a4e, 0xf0e8d8, 0xe0a52a, 0x2a62b8].map((c) => new THREE.Color(c))
  /** Scraps of shiny paper (and, from a blast, splinters of baubles) that fly up and flutter down. */
  function party(x, y, z, count, speed, spread, floor, big = false) {
    for (let i = 0; i < count; i++) {
      const a = rnd(0, 6.28), e = rnd(0.25, 1.45), s = speed * rnd(0.35, 1.1), h = Math.cos(e) * spread, q = rnd(0.04, 0.085) * (big ? 1.5 : 1)
      const it = solids.party.add(x, y, z, Math.cos(a) * h * s, Math.sin(e) * s, Math.sin(a) * h * s, q, q, q * rnd(0.6, 1.8), PARTY[Math.random() * PARTY.length | 0], rnd(3.5, 7), floor); it.drag = rnd(3.4, 6); it.tag = 1; it.w.multiplyScalar(0.55)
    }
  }
  const boom = createExplosions(ctx, world, I, decals, solids, lights, sunAt, party)
  const prints = createDecals(ctx, atlas, { holes: 130, scorches: 3 }); prints.mesh.name = 'fx-prints'
  const air = createAir(ctx, world, sunAt, I), motes = createMotes(ctx, sky)

  const guns = createShipGunFx(ctx, world, I, lights, sunAt), glass = createGlassFx(ctx, world, I, sunAt)

  // Events arrive in the middle of a frame. They wait here and start after the old particles have moved,
  // so a flash that lives two frames is drawn at full strength in its first one.
  const queue = []
  const later = (fn) => (e) => { if (queue.length < 200) queue.push(fn, e) }
  const thrown = createLauncherFx(ctx, { world, view, I, decals, solids, lights, sunAt, party, later })
  const drops = createDropFx(ctx, { world, I, lights, sunAt, party, later }); createNutFx(ctx, { world, I, solids, sunAt, later })
  events.on('shot', muzzle.shot); events.on('shell', muzzle.shell)
  events.on('impact', later(I.impact)); events.on('impact:out', later(I.exit)); events.on('glass:break', later(glass.burst)); events.on('glass:mend', glass.clear); events.on('damage', later(I.body)); events.on('explosion', later(boom.explode)); events.on('airstrike:incoming', later(air.incoming)); events.on('shipguns:fired', later(guns.fired))

  function footDust(x, y, z, surface, k, count, spread = 0.12, dense = 1, vx = 0, vz = 0) {
    const white = I.snowy(v.set(x, y, z)), c = white ? SNOW : DUST[surface] || DUST.concrete, sun = sunAt(v.set(x, y + 0.15, z), null); I.basis(up)
    for (let i = 0; i < count; i++) { const a = rnd(0, 6.28); const o = I.puff(x + Math.cos(a) * spread, y + 0.05, z + Math.sin(a) * spread, { along: rnd(0.15, 0.5), side: 0.55 * k, s0: 0.1, s1: rnd(0.35, 0.65) * k, life: rnd(0.6, 1.2), a: (white ? 0.6 : surface === 'dirt' || surface === 'sandbag' ? 0.46 : surface === 'metal' ? 0.14 : 0.42) * Math.min(1.2, k) * dense, c, sun, grav: 0.05, drag: 3, soft: 0.18 }); D[o + F.fadeIn] = 0.05; D[o + F.vx] += vx; D[o + F.vz] += vz }
  }
  const at = new THREE.Vector3(), heading = new THREE.Vector3(), side = new WeakMap()
  /** A boot print in the snow, left and right in turn. */
  function print(actor) {
    const p = actor.position, k = side.get(actor) === 1 ? -1 : 1; side.set(actor, k)
    const vx = actor.velocity.x, vz = actor.velocity.z, l = Math.hypot(vx, vz); if (l > 0.6) heading.set(vx / l, 0, vz / l); else heading.set(-Math.sin(actor.yaw), 0, -Math.cos(actor.yaw))
    at.set(p.x - heading.z * 0.13 * k, p.y + 0.012, p.z + heading.x * 0.13 * k); v.set(-heading.z, 0, heading.x); prints.add(DECAL.boot, at, up, 0.36, { along: v, alpha: 0.95 })
  }
  events.on('footstep', later(({ actor, surface, sprinting, crouching }) => {
    const p = actor.position, d = p.distanceTo(ctx.camera.position); if (d > 26) return
    if (surface === 'water') return I.splash(at.copy(p), sprinting ? 0.5 : 0.35)
    const white = I.snowy(p); if (white && d < 20) print(actor)
    if (crouching) return
    if (sprinting) footDust(p.x, p.y, p.z, surface, 0.95, white ? 4 : 3, 0.12, 1, actor.velocity.x * 0.35, actor.velocity.z * 0.35)
    else if (white || surface === 'dirt') footDust(p.x, p.y, p.z, surface, white ? 0.5 : 0.6, 1)
    if (white && sprinting) lumps(p.x, p.y, p.z, 3, 2.2, actor.velocity.x * 0.4, actor.velocity.z * 0.4)
  }))
  // crawling leaves a furrow, one piece for each pull, and pushes the snow aside at the elbow that hauls
  events.on('crawl', later(({ actor: a, side, surface }) => {
    const p = a.position, d = p.distanceTo(ctx.camera.position); if (d > 24) return
    const P = a.prone, sin = Math.sin(P.yaw), cos = Math.cos(P.yaw), white = I.snowy(p); if (!white) { if (surface === 'dirt' || surface === 'sandbag' || surface === 'concrete') footDust(p.x + cos * 0.26 * side, p.y, p.z - sin * 0.26 * side, surface, 0.4, 1, 0.08, 0.6); return }
    furrow(p.x + sin * 0.62, p.y + P.hips * 0.9, p.z + cos * 0.62, P.dx, P.dz, 0.74, 0.9)
    const x = p.x + cos * 0.30 * side + sin * 0.06, z = p.z - sin * 0.30 * side + cos * 0.06; footDust(x, p.y, z, surface, 0.42, 2, 0.07, 0.8, cos * side * 0.5, -sin * side * 0.5); lumps(x, p.y, z, 3, 1.1, cos * side * 0.7, -sin * side * 0.7)
  }))
  function furrow(x, y, z, dx, dz, size, alpha) { const g = ctx.physics.groundAt(x, z, y + 0.3, 0.8); if (!g || !I.snowy(at.set(x, g.y, z))) return; at.y += 0.012; v.set(-dz, 0, dx); prints.add(DECAL.furrow, at, g.normal, size, { along: v, alpha }) }
  events.on('lie', later(({ actor: a, phase, from, surface }) => { // the chest reaches the ground
    if (phase !== 'belly') return; const p = a.position; if (p.distanceTo(ctx.camera.position) > 30) return
    const P = a.prone, sin = Math.sin(P.yaw), cos = Math.cos(P.yaw), white = I.snowy(p), hard = from === 'run' || from === 'fall', vx = a.velocity.x * 0.5, vz = a.velocity.z * 0.5
    footDust(p.x + sin * 0.3, p.y, p.z + cos * 0.3, surface, a.isPlayer ? 0.7 : hard ? 1.25 : 0.7, hard ? 5 : 3, a.isPlayer ? 0.5 : 0.32, hard && !a.isPlayer ? 1.2 : 0.55, vx, vz)
    if (white) { if (a.isPlayer) { for (const s of [-1, 1]) lumps(p.x - sin * 0.8 + cos * s * 0.45, p.y, p.z - cos * 0.8 - sin * s * 0.45, hard ? 5 : 2, 1.2, vx * 1.4 + cos * s * 0.8, vz * 1.4 - sin * s * 0.8) } else lumps(p.x, p.y, p.z, hard ? 12 : 4, hard ? 2.6 : 1.3, vx, vz); // not into the player's own eyes
      furrow(p.x + sin * 0.45, p.y, p.z + cos * 0.45, -sin, -cos, 0.8, 0.8); furrow(p.x + sin * 1.05, p.y + P.hips, p.z + cos * 1.05, -sin, -cos, 0.62, 0.6) }
  }))
  /** Lumps of snow thrown up. */
  const WHITE = new THREE.Color(0.8, 0.85, 0.94)
  function lumps(x, y, z, count, speed, vx = 0, vz = 0) { for (let i = 0; i < count; i++) { const a = rnd(0, 6.28), s = rnd(0.3, 1) * speed, q = rnd(0.012, 0.034); solids.chips.add(x, y + 0.04, z, Math.cos(a) * s * 0.6 + vx, rnd(0.6, 1.2) * speed, Math.sin(a) * s * 0.6 + vz, q, q, q, WHITE, rnd(0.5, 1), y).bounce = 0.1 } }
  events.on('land', later(({ actor, speed = 4, surface }) => {
    const p = actor.position, k = THREE.MathUtils.clamp(speed / 7, 0.5, 1.7)
    if (surface === 'water') return I.splash(at.copy(p), k)
    const n = Math.round(4 + k * 4), white = I.snowy(p), c = white ? SNOW : DUST[surface] || DUST.concrete, sun = sunAt(at.copy(p).setY(p.y + 0.2), null); if (white) lumps(p.x, p.y, p.z, Math.round(6 * k), 2.6 * k)
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + rnd(-0.2, 0.2), s = rnd(1.2, 2.6) * k; I.basis(up); const o = I.puff(p.x + Math.cos(a) * 0.2, p.y + 0.06, p.z + Math.sin(a) * 0.2, { along: 0.2, side: 0, s0: 0.14, s1: rnd(0.5, 0.85) * k, life: rnd(0.7, 1.2), a: white ? 0.55 : 0.32, c, sun, grav: 0.05, drag: 3.4, soft: 0.2 }); D[o + F.vx] = Math.cos(a) * s; D[o + F.vz] = Math.sin(a) * s }
  }))
  events.on('melee', later(({ actor, hit }) => { // the knife reports only yes or no: throw a little dust where it could have landed
    if (!hit || !actor) return
    actor.eye(at); const f = actor.forward(), r = ctx.physics.raycast(at, f, 1.6)
    if (r) { I.basis(r.normal); I.puff(r.point.x, r.point.y, r.point.z, { c: DUST[r.surface] || DUST.concrete, s1: 0.35, life: 0.5, a: 0.4, sun: sunAt(r.point, r.normal) }); if (r.surface === 'metal') for (let i = 0; i < 6; i++) I.spark(r.point.x, r.point.y, r.point.z, r.normal.x + rnd(-0.7, 0.7), r.normal.y + rnd(-0.3, 0.8), r.normal.z + rnd(-0.7, 0.7), rnd(2, 5), rnd(0.12, 0.3)) }
  }))
  events.on('grenade:bounce', later(({ position: p, speed = 3, surface }) => { if (speed > 1.5 && surface !== 'water') footDust(p.x, p.y - 0.05, p.z, surface, 0.5, 1, 0.02); if (surface === 'water') I.splash(p, 0.8) }))
  const falls = []                                        // a body reaches the ground a moment after it is hit
  events.on('kill', ({ victim }) => { if (!victim.isPlayer) falls.push(victim, ctx.time.now + 0.55) })
  events.on('kill', later(({ victim, attacker, headshot, point }) => { // a headshot pops like a cracker
    if (!headshot || victim.isPlayer || point.distanceTo(ctx.camera.position) > 60) return
    const mine = attacker?.isPlayer, g = ctx.physics.groundAt(point.x, point.z, point.y, 6), floor = g ? g.y : victim.position.y
    party(point.x, point.y + 0.1, point.z, mine ? 34 : 14, 5.5, 1, floor)
    for (let i = 0; i < (mine ? 14 : 5); i++) { const a = rnd(0, 6.28), e = rnd(0, 1.4), s = rnd(1.5, 5); I.spark(point.x, point.y, point.z, Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), s, rnd(0.3, 0.7), { w: 0.012, grav: -6, floor, r: 9, g: 6, b: 2 }) }
  }))
  events.on('match:state', ({ state }) => { cheer = state === 'ended' && ctx.match.winner === ctx.player.actor.team ? 2.4 : 0 })
  let slideT = 0, cheer = 0, cheerT = 0
  events.on('slide', () => { slideT = 0 })
  events.on('match:state', ({ state }) => { if (state === 'menu') { air.clear(); guns.clear(); thrown.clear(); world.clear(); view.clear() } })

  // Breath in the cold: every soldier nearby, faster when running, and a faint one of your own.
  const breath = new WeakMap(), mouth = new THREE.Vector3(), ahead = new THREE.Vector3()
  function breathe(dt) {
    const cam = ctx.camera.position
    for (const a of ctx.actors.list) {
      if (!a.alive) continue
      const own = a.isPlayer; if (own ? ctx.player.ads > 0.3 : a.position.distanceToSquared(cam) > 420) continue
      let s = breath.get(a); if (!s) breath.set(a, s = { t: rnd(0, 3), run: 0 })
      const fast = Math.hypot(a.velocity.x, a.velocity.z) > 4.6 ? 1 : 0; s.run += (fast - s.run) * Math.min(1, dt * 0.35)
      if ((s.t -= dt) > 0) continue
      if (s.t < -0.42 + s.run * 0.14) { s.t = 2.9 - s.run * 1.8 + rnd(0, 0.5); continue }
      if (Math.random() > dt * 22) continue
      a.eye(mouth); if (!I.snowy(mouth)) continue
      a.forward(ahead); const k = own ? 0.52 : 0.2; mouth.addScaledVector(ahead, k); mouth.y -= own ? 0.17 : 0.1
      I.basis(ahead); const o = I.puff(mouth.x, mouth.y, mouth.z, { along: rnd(0.7, 1.2), side: 0.12, s0: 0.05, s1: rnd(0.28, 0.42), life: rnd(0.8, 1.3), a: own ? 0.07 + s.run * 0.05 : 0.3, c: SNOW, sun: 0.6, grav: 0.35, drag: 2.2, soft: 0.05 })
      D[o + F.vx] += a.velocity.x * 0.7; D[o + F.vz] += a.velocity.z * 0.7; D[o + F.fadeIn] = 0.18
    }
  }
  /** Confetti over the winners. */
  function celebrate(dt) {
    cheer -= dt; if ((cheerT -= dt) > 0) return
    cheerT = 0.16; const c = ctx.camera.position, a = rnd(0, 6.28), r = rnd(3, 9), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, g = ctx.physics.groundAt(x, z, c.y + 1, 30); party(x, c.y + rnd(0.5, 2.5), z, 12, 6, 1, g ? g.y : -1e4, true)
  }

  function update(dt) {
    { const s = ctx.weather?.storm || 0; sky.wind.set(0.5 + 7 * s, 0, 0.22 + 2.7 * s) } // the blizzard takes the smoke with it
    world.update(dt); view.update(dt); lights.update(dt); decals.update(dt); prints.update(dt)
    solids.chips.update(dt); solids.party.update(dt, -9); solids.brass.update(dt); solids.hand.update(dt); glass.update(dt)
    for (let i = 0; i < queue.length; i += 2) queue[i](queue[i + 1])
    queue.length = 0
    boom.update(dt); air.update(dt); guns.update(dt); thrown.update(dt); drops.update(dt); breathe(dt); if (cheer > 0) celebrate(dt); muzzle.update(dt); motes.update(dt)
    for (let i = 0; i < falls.length; i += 2) if (ctx.time.now > falls[i + 1]) { const p = falls[i].position; footDust(p.x, p.y, p.z, falls[i].groundSurface, 1.3, 5, 0.45); falls.splice(i, 2); i -= 2 }
    const pl = ctx.player, a = pl?.actor
    if (a?.alive && pl.slide > 0.35 && a.grounded && (slideT -= dt) <= 0) { // spray from the boots while sliding
      slideT = 0.028; const s = Math.sin(a.yaw), c = Math.cos(a.yaw)
      if (a.groundSurface === 'water') I.splash(at.set(a.position.x - s * 0.7, a.position.y, a.position.z - c * 0.7), 0.5)
      else footDust(a.position.x - s * 1.2, a.position.y, a.position.z - c * 1.2, a.groundSurface, 1.35, 3, 0.3, 2.1, a.velocity.x * 0.75, a.velocity.z * 0.75)
      const white = I.snowy(a.position); if (white) lumps(a.position.x - s * 0.8, a.position.y, a.position.z - c * 0.8, 2, 2.6, a.velocity.x * 0.6, a.velocity.z * 0.6)
      if (!white && a.groundSurface === 'metal' && Math.random() < 0.4) I.spark(a.position.x - s * 0.7, a.position.y + 0.03, a.position.z - c * 0.7, rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1), rnd(1, 3), 0.2, { w: 0.008 })
    }
    handMatrix.matrix.copy(ctx.camera.matrixWorldInverse); handMatrix.matrixWorldNeedsUpdate = true
    world.flush(ctx.camera); view.flush(ctx.camera)
  }
  return {
    update,
    stats: () => ({ particles: world.count, view: view.count, decals: decals.live, chips: solids.chips.live, confetti: solids.party.live, shards: glass.live, prints: prints.live, sleigh: !!air.sleigh, brass: solids.brass.live, trails: boom.trails, sky: { sun: sky.sun.toArray(), up: sky.up.toArray(), down: sky.down.toArray(), dir: sky.dir.toArray() } }),
  }
}
