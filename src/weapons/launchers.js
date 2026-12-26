import * as THREE from 'three'
import { WEAPONS } from '../shared/weaponData.js'
import { bodyPoint } from '../core/physics.js'
import { snowballShape, rocketShape } from './projectiles.js'

const V3 = THREE.Vector3, STEP = 1 / 60, MAX = 24
const dir = new V3(), tmp = new V3(), to = new V3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), one = new V3(), AHEAD = new V3(0, 0, -1), NONE = new THREE.Matrix4().makeScale(0, 0, 0)

/**
 * Snowballs and rockets in the air, for any shooter. `launch` is the one way to fire them; everything they do comes from `launch` in weaponData.js:
 *   speed, gravity   the path (m/s, m/s2)      life   seconds until it goes off by itself
 *   radius, splash   how far the burst reaches and the most it hurts beside a direct hit (blast: true sends it through combat.explode instead)
 *   push, slow, chill   m/s away from the burst, the share of speed that is lost, and for how many seconds
 * They fly from the eye, so they never start behind a wall, and are drawn from the muzzle for the first moments.
 */
export function createLaunchers(ctx) {
  const { events } = ctx, live = [], pool = [], chilled = new Map()
  let shapes = null, serial = 0, counting = null // counting: the burst that is hurting people right now

  // ---- slowed by snow ----
  /** 1 normally, less for somebody who was hit by snow. The one who moves the actor multiplies the speed with it. */
  const slowOf = (a) => { const c = chilled.get(a); return c ? 1 - c.k * Math.min(1, c.left / 0.6) : 1 }
  function chill(a, k, time) { const c = chilled.get(a); if (c) { c.k = Math.max(c.k * Math.min(1, c.left / 0.6), k); c.left = Math.max(c.left, time) } else chilled.set(a, { k, left: time }) }
  /** A shove along `d` (flat) with a small hop, or the feet would stop it at once. Not on a ladder, and never for a body that is already in the air twice over. */
  function shove(a, d, speed) {
    if (a.climb || speed <= 0) return
    const l = Math.hypot(d.x, d.z); if (l < 1e-3) return
    a.velocity.x += d.x / l * speed; a.velocity.z += d.z / l * speed
    if (a.grounded) { a.velocity.y = Math.max(a.velocity.y, 0.42 * speed); a.grounded = false }
  }
  events.on('damage', ({ victim, attacker, weaponId }) => { const c = counting; if (c && attacker === c.shooter && weaponId === c.weaponId && victim !== attacker) c.hits++ })
  events.on('spawn', ({ actor }) => chilled.delete(actor)); events.on('kill', ({ victim }) => chilled.delete(victim))
  events.on('match:state', ({ state }) => { if (state === 'menu' || state === 'countdown') clear() })

  // ---- in the air ----
  /**
   * Fires one snowball or rocket. origin: the eye, dir: where to (not changed for the drop, see `arc`), muzzle: where it is seen to leave the gun.
   * The caller counts the rounds and the time between shots.
   */
  function launch({ shooter, weaponId, origin, dir: d, muzzle }) {
    const L = WEAPONS[weaponId]?.launch; if (!L) return null
    if (live.length >= MAX) drop(0)
    const p = pool.pop() || { pos: new V3(), vel: new V3(), off: new V3(), at: new V3(), was: new V3() }
    const from = muzzle || shooter.muzzle(new V3())
    p.id = weaponId; p.L = L; p.shooter = shooter; p.serial = ++serial; p.gone = false; p.age = p.acc = 0; p.spin = Math.random() * 6.283; p.turn = (Math.random() - 0.5) * 14
    p.pos.copy(origin); p.vel.copy(d).normalize().multiplyScalar(L.speed); p.off.subVectors(from, origin); p.at.copy(from); p.was.copy(from); live.push(p)
    shooter.lastShotAt = ctx.time.now; shooter.protectedUntil = 0
    // the same event as for a bullet, so bots hear it, the map shows it and the body recoils. One straight line stands in for the path.
    const h = ctx.physics.raycast(origin, tmp.copy(d).normalize(), 30), far = h ? h.distance : 30
    events.emit('shot', { shooter, weaponId, origin: origin.clone(), muzzle: from.clone(), traces: [{ end: tmp.clone().multiplyScalar(far).add(origin), dir: tmp.clone(), distance: far, actor: null, part: null, surface: null, normal: null }] })
    events.emit('launch', { shooter, weaponId, position: from.clone(), velocity: p.vel.clone(), projectile: p })
    return p
  }
  function drop(i) { const p = live[i]; live.splice(i, 1); p.gone = true; pool.push(p); return p }
  function clear() { while (live.length) drop(live.length - 1); chilled.clear() }


  function burst(p, hit, wall) {
    const { L, shooter, id } = p, d = dir.copy(p.vel).normalize().clone(), point = (hit?.point || wall?.point || p.pos).clone(), normal = wall ? wall.normal.clone() : hit ? d.clone().negate() : new V3(0, 1, 0)
    drop(live.indexOf(p))
    const safe = point.clone().addScaledVector(normal, hit || wall ? 0.3 : 0) // out of the wall: a blast looks for its victims from here
    const e = { shooter, weaponId: id, point, normal, dir: d, surface: wall?.surface || null, actor: hit?.actor || null, part: hit?.part || null, air: !hit && !wall, hits: 0 }
    counting = e
    if (L.blast) ctx.combat.explode({ position: safe, attacker: shooter, weaponId: id, radius: L.radius, maxDamage: L.splash })
    else {
      ctx.combat.breakGlass(safe, L.glass, { shooter, weaponId: id, dir: d }) // a blast breaks its own
      const w = WEAPONS[id], scale = shooter.isBot ? shooter.damageScale ?? 1 : 1, dist = shooter.position.distanceTo(point)
      for (const a of [...ctx.actors.list]) {
        if (!a.alive || a.team === shooter.team) continue
        const direct = a === hit?.actor; let k = 1
        if (!direct) {
          bodyPoint(a, safe, to); const r = Math.max(0, to.distanceTo(safe) - 0.3); if (r > L.radius || !ctx.physics.lineClear(safe, to, 'blocksBullets')) continue
          k = 1 - r / L.radius * 0.7
        }
        const push = direct ? d : tmp.subVectors(a.position, safe).setY(0).normalize(), amount = direct ? w.damage[0] * (hit.part === 'head' ? w.head : hit.part === 'legs' ? w.legs : 1) : L.splash * k
        shove(a, push, L.push * k); chill(a, L.slow * k, L.chill * (0.5 + 0.5 * k))
        ctx.combat.damage(a, amount * scale, { attacker: shooter, weaponId: id, part: direct ? hit.part : 'torso', point: direct ? point.clone() : to.clone(), dir: direct ? d.clone() : push.clone(), distance: dist })
      }
    }
    counting = null
    events.emit('launch:burst', e)
  }

  function step(p) {
    const L = p.L; p.age += STEP; p.vel.y -= L.gravity * STEP
    const sp = p.vel.length(), d = sp * STEP; dir.copy(p.vel).divideScalar(sp)
    const wall = ctx.physics.raycast(p.pos, dir, d + L.size, 'blocksBullets'), max = wall ? wall.distance : d + L.size
    let hit = ctx.combat.raycastActors(p.pos, dir, max, p.shooter); if (hit && hit.actor.team === p.shooter.team) hit = null // past your own people, or a friend who steps in front of you would blow you up
    if (hit || wall) return burst(p, hit, wall)
    p.pos.addScaledVector(dir, d)
    if (p.pos.y < ctx.world.bounds.min.y - 3) drop(live.indexOf(p)); else if (p.age > L.life) burst(p, null, null)
  }

  /**
   * The direction to fire in to land on `target` from `from`, with the drop. Returns the seconds it will take, or 0 when it is out of reach.
   * To lead somebody who runs: ask once, move the target by velocity * time, ask again.
   */
  function arc(weaponId, from, target, out) {
    const { speed: v, gravity: g } = WEAPONS[weaponId].launch; out.subVectors(target, from); const x = Math.hypot(out.x, out.z), y = out.y, k = v * v, root = k * k - g * (g * x * x + 2 * y * k)
    if (x < 0.5) { const l = out.length(); out.normalize(); return l / v } if (root < 0) return 0
    const tan = (k - Math.sqrt(root)) / (g * x), c = 1 / Math.sqrt(1 + tan * tan); out.set(out.x / x * c, tan * c, out.z / x * c); return x / (c * v)
  }

  // ---- drawing: one call for all snowballs, one for all rockets ----
  function build() {
    const make = (id, { geometry, material }) => { const o = new THREE.InstancedMesh(geometry, material, MAX); o.name = 'fly-' + id; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 1; o.setMatrixAt(0, NONE); let drawn = false; o.onAfterRender = () => { drawn = true }; ctx.scene.add(o); return { o, get idle() { return drawn } } }
    shapes = { snowball: make('snowball', snowballShape(ctx)), firework: make('firework', rocketShape(ctx)) }
  }
  function draw() {
    for (const id in shapes) {
      const { o, idle } = shapes[id]; let n = 0
      for (const p of live) {
        if (p.id !== id) continue
        // from the muzzle over to the real path during the first moments
        const k = Math.max(0, 1 - p.age / 0.22); p.was.copy(p.at); p.at.copy(p.pos).addScaledVector(p.vel, p.acc).addScaledVector(p.off, k * k)
        q.setFromUnitVectors(AHEAD, dir.copy(p.vel).normalize()); q2.setFromAxisAngle(AHEAD, p.spin + p.age * p.turn); q.multiply(q2)
        if (id === 'snowball') q.multiply(q2.setFromAxisAngle(one.set(1, 0, 0), p.age * p.turn))
        o.setMatrixAt(n++, m4.compose(p.at, q, one.setScalar(1)))
      }
      if (n) { o.count = n; o.instanceMatrix.needsUpdate = true } else if (o.count && !idle) { o.count = 1; o.setMatrixAt(0, NONE); o.instanceMatrix.needsUpdate = true }
      o.visible = n > 0 || !idle // seen once with nothing in it, so the shader is ready before the first shot
    }
  }

  function update(dt) {
    if (!shapes) build()
    for (const [a, c] of chilled) if ((c.left -= dt) <= 0) chilled.delete(a)
    for (let i = live.length; i--;) { const p = live[i]; if (!p) continue; p.acc += dt; while (p.acc >= STEP && !p.gone) { p.acc -= STEP; step(p) } }
    draw()
  }
  return { live, launch, arc, slowOf, chill, shove, update, clear }
}
