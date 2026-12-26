import * as THREE from 'three'
import { F, FIRE, VOLUME, GLOW, FACE, ALONG } from './particles.js'
import { GLYPH, TILE } from './atlas.js'

// size and jet in metres, power = light, tracer = one bullet in n shows
const GUNS = {
  ar: { size: 0.27, jet: 0.42, power: 15, life: 0.05, smoke: 0.5, brake: 0.55, tracer: 3, ball: 0.15, case: [0.011, 0.045, 0xc89a4a] },
  smg: { size: 0.19, jet: 0.24, power: 10, life: 0.04, smoke: 0.35, brake: 0, tracer: 4, ball: 0.12, case: [0.0095, 0.02, 0xc89a4a] },
  shotgun: { glare: 0.45, size: 0.4, jet: 0.75, power: 28, life: 0.07, smoke: 1.6, brake: 0, tracer: 4, ball: 0.3, case: [0.021, 0.066, 0x9c1f14] },
  sniper: { glare: 0.4, size: 0.36, jet: 0.62, power: 27, life: 0.075, smoke: 1.5, brake: 0.9, tracer: 1, ball: 0.26, case: [0.0145, 0.07, 0xc89a4a] },
  dmr: { glare: 0.55, size: 0.3, jet: 0.5, power: 19, life: 0.055, smoke: 0.8, brake: 0, tracer: 1, ball: 0.19, case: [0.0125, 0.052, 0xc89a4a] },
  lmg: { glare: 0.75, size: 0.3, jet: 0.46, power: 16, life: 0.05, smoke: 0.7, brake: 0, tracer: 3, ball: 0.17, case: [0.0125, 0.051, 0xc89a4a] },
  // keeps: no case flies out when a bot fires it. air: pushed out by air, so powder snow instead of fire. fuse: sparks from a rocket's tail.
  revolver: { glare: 0.7, size: 0.31, jet: 0.44, power: 18, life: 0.06, smoke: 1.1, brake: 0, tracer: 0, ball: 0.19, case: [0.0125, 0.033, 0xc89a4a], keeps: true },
  snowball: { air: true, smoke: 1, tracer: 0, case: [0.01, 0.01, 0xffffff], keeps: true },
  firework: { glare: 0.5, size: 0.3, jet: 0.3, power: 17, life: 0.09, smoke: 2, brake: 0, tracer: 0, ball: 0.24, case: [0.01, 0.01, 0xffffff], keeps: true, fuse: true },
  pistol: { size: 0.17, jet: 0.2, power: 9, life: 0.045, smoke: 0.4, brake: 0, tracer: 0, ball: 0.1, case: [0.0098, 0.021, 0xc89a4a] },
}
const v = new THREE.Vector3(), v2 = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Color()
const rnd = (a, b) => a + Math.random() * (b - a)

export function createMuzzle(ctx, world, view, lights, sunAt, solids) {
  const flashes = Array.from({ length: 14 }, () => ({ on: false, t: 0, gun: null, shooter: null, own: false, tile: 0, rot: 0, k: 1, p: new THREE.Vector3(), d: new THREE.Vector3(), seed: 0 }))
  const tracers = Array.from({ length: 48 }, () => ({ on: false, o: new THREE.Vector3(), d: new THREE.Vector3(), dist: 0, t: 0, speed: 400, len: 5, w: 0.04, r: 1, g: 1, b: 1, a: 1 }))
  const shots = []                              // muzzle and direction are read in update, after the gun has been posed
  for (let i = 0; i < 40; i++) shots.push({ shooter: null, weaponId: '', muzzle: new THREE.Vector3(), quiet: false, n: 0, ends: Array.from({ length: 9 }, () => new THREE.Vector3()), hit: false })
  let queued = 0, count = 0, heat = 0, smokeT = 0, muzzleNode = null
  const own = { p: new THREE.Vector3(), d: new THREE.Vector3(0, 0, -1), view: new THREE.Vector3(), ok: false }

  function shot({ shooter, weaponId, muzzle, traces }) {
    if (queued >= shots.length) return
    const s = shots[queued++]; s.shooter = shooter; s.weaponId = weaponId; s.quiet = !!shooter.silenced; s.muzzle.copy(muzzle); s.n = Math.min(9, traces.length)
    for (let i = 0; i < s.n; i++) s.ends[i].copy(traces[i].end)
  }
  const visible = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true }
  const inScene = (o) => { while (o.parent) o = o.parent; return o === ctx.viewScene }
  /** The muzzle of the gun you are holding: view space in own.view, world space (where it seems to be) in own.p. */
  function readOwn() {
    if (!muzzleNode || !inScene(muzzleNode) || !visible(muzzleNode)) {
      muzzleNode = null
      ctx.viewScene.traverseVisible((o) => { if (o.name === 'muzzle') muzzleNode = o })
    }
    own.ok = !!muzzleNode
    if (muzzleNode) { muzzleNode.updateWorldMatrix(true, false); own.view.setFromMatrixPosition(muzzleNode.matrixWorld); own.d.set(0, 0, -1).transformDirection(muzzleNode.matrixWorld) }
    else { own.view.set(0.1, -0.09, -0.75); own.d.set(0, 0, -1) }
    own.p.copy(own.view).applyMatrix4(ctx.camera.matrixWorld); own.d.transformDirection(ctx.camera.matrixWorld)
  }
  /** Where a point in the hands (drawn with the gun's lens) sits in the world seen through the world's lens. */
  function toWorld(viewPoint, out) {
    const k = Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(ctx.viewCamera.fov / 2))
    return out.set(viewPoint.x * k, viewPoint.y * k, viewPoint.z).applyMatrix4(ctx.camera.matrixWorld)
  }
  function wisp(layer, x, y, z, d, k, sun, up = 0.35) {
    const D = layer.data, o = layer.add(VOLUME, TILE.dust + (Math.random() * TILE.dustN | 0), x, y, z, d.x * rnd(0.5, 2.6) * k + rnd(-0.15, 0.15), d.y * rnd(0.5, 2) * k + rnd(0, 0.2), d.z * rnd(0.5, 2.6) * k + rnd(-0.15, 0.15), rnd(0.45, 0.95), 0.05 * k + 0.03, rnd(0.3, 0.5) * (0.5 + k * 0.5))
    D[o + F.r] = 0.62; D[o + F.g] = 0.6; D[o + F.b] = 0.58; D[o + F.a] = 0.3; D[o + F.drag] = 5; D[o + F.grav] = up; D[o + F.fadeIn] = 0.03; D[o + F.fadeOut] = 1.3; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-1.5, 1.5); D[o + F.erode] = 0.75; D[o + F.turb] = 0.8; D[o + F.wind] = 0.8; D[o + F.sun] = sun; D[o + F.soft] = 0.2
    return o
  }
  const dist2 = (p) => p.distanceToSquared(ctx.camera.position)
  function fireShot(s) {
    const g = GUNS[s.weaponId] || GUNS.ar, mine = s.shooter.isPlayer, layer = mine ? view : world
    let f = flashes[0]; for (const c of flashes) { if (!c.on) { f = c; break } if (c.t > f.t) f = c }
    const ads = mine ? ctx.player.ads : 0
    if (mine) { v.copy(own.p); dir.copy(own.d); heat = Math.min(1.4, heat + (g.smoke > 1 ? 0.6 : 0.11)) }
    else { v.copy(s.muzzle); dir.copy(s.ends[0]).sub(v).normalize() }
    if (s.quiet) { // a silencer: a breath of smoke, no flash, no light, no tracer
      if (dist2(v) < 900 && Math.random() < 0.6 && !(mine && !own.ok)) { const o = wisp(layer, v.x + dir.x * 0.03, v.y + dir.y * 0.03, v.z + dir.z * 0.03, dir, 0.6, sunAt(mine ? ctx.camera.position : v)); layer.data[o + F.a] *= mine ? 0.4 - ads * 0.2 : 0.6 }
      return
    }
    if (g.air) { // compressed air: a ring of powder and a few flakes
      if (dist2(v) > 2200 || (mine && !own.ok)) return
      const sun = sunAt(mine ? ctx.camera.position : v), D = layer.data
      for (let i = 0; i < 6; i++) { const o = wisp(layer, v.x + dir.x * 0.04, v.y + dir.y * 0.04, v.z + dir.z * 0.04, dir, i < 2 ? 2 : 1.1, sun, -0.3); D[o + F.r] = 0.86; D[o + F.g] = 0.9; D[o + F.b] = 0.97; D[o + F.a] = (mine ? 0.42 - ads * 0.24 : 0.6); D[o + F.vx] += rnd(-0.8, 0.8); D[o + F.vy] += rnd(-0.6, 0.8); D[o + F.vz] += rnd(-0.8, 0.8); D[o + F.life] *= 0.7 }
      for (let i = 0; i < 5; i++) { const o = layer.add(GLOW, GLYPH.glint, v.x, v.y, v.z, dir.x * rnd(1, 4) + rnd(-0.8, 0.8), dir.y * rnd(1, 4) + rnd(-0.4, 1), dir.z * rnd(1, 4) + rnd(-0.8, 0.8), rnd(0.25, 0.5), 0.022, 0.008); D[o + F.r] = 1.4; D[o + F.g] = 1.7; D[o + F.b] = 2.2; D[o + F.grav] = -3; D[o + F.drag] = 3; D[o + F.spin] = 8; D[o + F.soft] = 0.02 }
      return
    }
    if (g.fuse && !(mine && !own.ok)) { const D = layer.data; for (let i = 0; i < 16; i++) { const k = rnd(1.5, 7), o = layer.add(GLOW, GLYPH.spark, v.x, v.y, v.z, dir.x * k + rnd(-1.4, 1.4), dir.y * k + rnd(-1, 1.6), dir.z * k + rnd(-1.4, 1.4), rnd(0.15, 0.4), 0.012, 0.004); D[o + F.mode] = ALONG; D[o + F.stretch] = 0.022; D[o + F.grav] = -7; D[o + F.drag] = 2; D[o + F.r] = 12; D[o + F.g] = 6.4; D[o + F.b] = 1.9; D[o + F.soft] = 0.02 } }
    f.on = true; f.t = 0; f.gun = g; f.shooter = s.shooter; f.own = mine; f.tile = GLYPH.star + (Math.random() * GLYPH.starN | 0); f.rot = rnd(0, 6.28); f.k = rnd(0.8, 1.2) * (mine ? 1 - ads * 0.5 : 1.45); f.p.copy(v); f.d.copy(dir); f.seed = Math.random()
    // a scoped rifle hides its own muzzle: only the light and a hint of smoke remain
    const hidden = mine && !own.ok
    const sun = sunAt(mine ? ctx.camera.position : v)
    const dist = v.distanceTo(ctx.camera.position)
    // Light on the surroundings: a little in front of a bot's barrel. Your own sits a metre behind the eye, because glossy walls
    // mirror a point light as a bright ball, and from there the ball falls behind the flash or outside the picture.
    const e = ctx.camera.position, at = mine ? -1 : 0.35, o = mine ? e : v
    lights.flash(o.x + dir.x * at, o.y + dir.y * at + 0.05, o.z + dir.z * at, { color: 0xffc27a, end: 0xff8a38, power: g.power * rnd(0.8, 1.15) * 0.7, life: g.life + (mine ? 0.01 : 0.025), range: 11 + g.power * 0.08, key: mine ? 'own' : null })
    if (mine && own.ok) lights.flashHand(own.view.x, own.view.y + 0.05, own.view.z - 0.05, g.power * 0.055 * (1 - ads * 0.96), 0xffb468)
    if (!hidden && dist < 45) {
      const n = g.smoke > 1 ? 4 : Math.random() < g.smoke + 0.25 ? 1 : 0
      for (let i = 0; i < n; i++) { const o = wisp(layer, v.x + dir.x * 0.06, v.y + dir.y * 0.06, v.z + dir.z * 0.06, dir, g.smoke > 1 ? 1.6 : 1, sun); layer.data[o + F.a] *= mine ? 0.7 - ads * 0.35 : 1 }
    }
    // tracers
    count++
    const from = mine ? toWorld(own.view, v2) : v2.copy(s.muzzle)
    for (let i = 0; i < s.n; i++) {
      const show = s.n > 1 ? i % g.tracer === count % g.tracer : g.tracer > 0 && (count + (mine ? 0 : s.shooter.id)) % g.tracer === 0
      if (!show) continue
      const t = tracers.find((c) => !c.on); if (!t) break
      t.on = true; t.t = 0; t.o.copy(from); t.d.copy(s.ends[i]).sub(from); t.dist = t.d.length(); if (t.dist < 3) { t.on = false; continue }
      t.d.divideScalar(t.dist)
      const pellets = s.n > 1, snipe = s.weaponId === 'sniper'
      t.speed = snipe ? 620 : pellets ? 300 : 420; t.len = snipe ? 11 : pellets ? 2.2 : rnd(4.5, 7); t.w = snipe ? 0.055 : pellets ? 0.022 : 0.04; t.a = pellets ? 0.45 : 1
      if (s.shooter.team === 'red') { t.r = 11; t.g = 3.4; t.b = 1.1 } else { t.r = 10; t.g = 6.6; t.b = 2.7 }
      if (snipe) { // the air behind a heavy bullet shows for a moment
        const D = world.data, o = world.add(VOLUME, TILE.dust, (from.x + s.ends[i].x) / 2, (from.y + s.ends[i].y) / 2, (from.z + s.ends[i].z) / 2, 0, 0.05, 0, 0.55, 0.05, 0.14)
        D[o + F.kind] = 3; D[o + F.tile] = GLYPH.streak; D[o + F.mode] = ALONG; D[o + F.ax] = t.d.x * t.dist; D[o + F.ay] = t.d.y * t.dist; D[o + F.az] = t.d.z * t.dist; D[o + F.r] = 0.75; D[o + F.g] = 0.75; D[o + F.b] = 0.78; D[o + F.a] = 0.16; D[o + F.fadeOut] = 1.5; D[o + F.soft] = 0.05
      }
    }
    // bots throw brass too, when it is close enough to notice
    if (!mine && dist < 16 && !g.keeps && s.weaponId !== 'shotgun' && s.weaponId !== 'sniper') { side.set(-dir.z, 0, dir.x).normalize(); shell({ weaponId: s.weaponId, space: 'world', position: v2.copy(v).addScaledVector(dir, -0.45), velocity: side.multiplyScalar(rnd(1.4, 2.4)).setY(rnd(1.6, 2.6)) }) }
  }
  const pendingShells = Array.from({ length: 16 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), id: '', view: false })); let shells = 0
  function shell({ position, velocity, weaponId, space }) { if (shells < 16) { const s = pendingShells[shells++]; s.p.copy(position); s.v.copy(velocity || v.set(1.5, 1.5, 0)); s.id = weaponId; s.view = space === 'view' } }
  function dropShell(s) {
    const [w, l, c] = (GUNS[s.id] || GUNS.ar).case, W = w / 0.3
    if (s.view) { // starts in the hands, moves over to the world once it is clear of the gun
      s.v.applyQuaternion(ctx.camera.quaternion).add(v.copy(ctx.player.actor.velocity).multiplyScalar(0.9)); s.p.applyMatrix4(ctx.camera.matrixWorld)
      const it = solids.hand.add(s.p.x, s.p.y, s.p.z, s.v.x, s.v.y, s.v.z, W, l, W, col.set(c), 0.42, -1e4); it.tag = l; it.moved = false; it.color = c
    } else {
      const g = ctx.physics.groundAt(s.p.x + s.v.x * 0.4, s.p.z + s.v.z * 0.4, s.p.y + 0.1, 12)
      const it = solids.brass.add(s.p.x, s.p.y, s.p.z, s.v.x, s.v.y, s.v.z, W, l, W, col.set(c), rnd(7, 10), g ? g.y : -1e4); it.bounce = 0.42
    }
  }
  function handOver(dt) {
    for (const it of solids.hand.items) {
      if (!it.live || it.age + dt * 1.5 < it.life) continue
      // same place on the screen, seen through the other lens
      v.copy(it.p).applyMatrix4(ctx.camera.matrixWorldInverse); if (v.z < -0.05) toWorld(v, v2); else v2.copy(it.p)
      const g = ctx.physics.groundAt(v2.x + it.v.x * 0.2, v2.z + it.v.z * 0.2, v2.y + 0.2, 12)
      const n = solids.brass.add(v2.x, v2.y, v2.z, it.v.x, it.v.y, it.v.z, it.s.x, it.s.y, it.s.z, col.set(it.color), rnd(7, 10), g ? g.y : -1e4); n.q.copy(it.q); n.w.copy(it.w); n.bounce = 0.42
      it.age = it.life
    }
  }

  const once = (layer, kind, tile, x, y, z, s) => { const o = layer.add(kind, tile, x, y, z, 0, 0, 0, 1e-4, s, s); layer.data[o + F.fadeOut] = 0; layer.data[o + F.soft] = 0.12; return o }
  function drawFlash(f) {
    const g = f.gun, layer = f.own ? view : world, D = layer.data
    if (f.own) { if (!own.ok) return; f.p.copy(own.p); f.d.copy(own.d) }
    const k = f.t / g.life, I = (k < 0.3 ? 1 : Math.pow(1 - (k - 0.3) / 0.7, 1.6)) * (g.glare || 1), p = f.p, d = f.d, s = g.size * f.k * (0.8 + k * 0.55)
    let o = once(layer, GLOW, f.tile, p.x + d.x * 0.03, p.y + d.y * 0.03, p.z + d.z * 0.03, s * 1.35); D[o + F.heat] = 1; D[o + F.rot] = f.rot; D[o + F.a] = I
    o = once(layer, GLOW, GLYPH.glow, p.x, p.y, p.z, s * 1.9); D[o + F.r] = 1.5; D[o + F.g] = 0.72; D[o + F.b] = 0.26; D[o + F.a] = I * 0.7
    const L = g.jet * f.k * (0.75 + k * 0.6)
    o = once(layer, GLOW, GLYPH.jet, p.x + d.x * L * 0.46, p.y + d.y * L * 0.46, p.z + d.z * L * 0.46, L * 0.62); D[o + F.mode] = ALONG; D[o + F.ax] = d.x * L; D[o + F.ay] = d.y * L; D[o + F.az] = d.z * L; D[o + F.heat] = 1; D[o + F.a] = I * 0.9
    if (g.brake) { o = once(layer, GLOW, GLYPH.brake, p.x - d.x * 0.02, p.y - d.y * 0.02, p.z - d.z * 0.02, s * 1.5 * g.brake); D[o + F.heat] = 1; D[o + F.rot] = (f.seed - 0.5) * 0.35 + (f.own ? 0 : 0); D[o + F.a] = I * 0.8 }
    if (k < 0.75) { o = once(layer, FIRE, 11 + k * 14, p.x + d.x * (0.05 + k * 0.12), p.y + d.y * (0.05 + k * 0.12), p.z + d.z * (0.05 + k * 0.12), g.ball * f.k * (0.8 + k)); D[o + F.heat] = 1; D[o + F.rot] = f.rot * 1.7; D[o + F.a] = 0.85 * I; D[o + F.r] = D[o + F.g] = D[o + F.b] = 0.25; D[o + F.seed] = f.seed }
  }
  function update(dt) {
    readOwn(); handOver(dt)
    for (const f of flashes) if (f.on && (f.t += dt) > f.gun.life) f.on = false
    for (const t of tracers) if (t.on) t.t += dt
    for (let i = 0; i < queued; i++) fireShot(shots[i]); queued = 0
    for (let i = 0; i < shells; i++) dropShell(pendingShells[i]); shells = 0
    for (const f of flashes) if (f.on) drawFlash(f)
    // a hot barrel keeps smoking after a long burst
    heat = Math.max(0, heat - dt * 0.55); smokeT -= dt
    if (own.ok && heat > 0.45 && ctx.time.now - ctx.player.actor.lastShotAt > 0.12 && smokeT <= 0) {
      smokeT = 0.055; dir.set(0, 0.25, 0)
      const o = wisp(view, own.p.x, own.p.y, own.p.z, dir, 0.45, 0.6, 0.7); view.data[o + F.a] = 0.13 * Math.min(1, heat); view.data[o + F.life] = rnd(0.6, 1); view.data[o + F.s0] = 0.012; view.data[o + F.s1] = 0.16
    }
    const D = world.data
    for (const t of tracers) {
      if (!t.on) continue
      const head = Math.min(t.dist, t.t * t.speed + t.speed * dt * 0.8), tail = Math.max(0, t.t * t.speed + t.speed * dt * 0.8 - t.len)
      if (tail >= t.dist) { t.on = false; continue }
      const mid = (head + tail) / 2, L = head - tail, px = t.o.x + t.d.x * mid, py = t.o.y + t.d.y * mid, pz = t.o.z + t.d.z * mid
      const cam = ctx.camera.position, dd = Math.hypot(px - cam.x, py - cam.y, pz - cam.z)
      const o = once(world, GLOW, GLYPH.tracer, px, py, pz, t.w * (1 + dd * 0.035)); D[o + F.mode] = ALONG; D[o + F.ax] = t.d.x * L; D[o + F.ay] = t.d.y * L; D[o + F.az] = t.d.z * L; D[o + F.r] = t.r; D[o + F.g] = t.g; D[o + F.b] = t.b; D[o + F.a] = t.a; D[o + F.soft] = 0.02
    }
  }
  return { shot, shell, update, own }
}
