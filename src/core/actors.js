import * as THREE from 'three'
import { bodyOf } from './physics.js'
import { newProne } from './posture.js'

// Everyone who can be shot: the player and every bot. forward(yaw 0) = -Z.
// kind: undefined = a soldier, 'nutcracker' or 'scout' (src/match/kinds.js decides it just before a spawn; it stays through death). armour, stealth, worth: set there too.
export function createActors(ctx) {
  const list = []
  let next = 1
  function create({ name, team, isPlayer = false, weaponId = 'ar' }) {
    const a = {
      id: next++, name, team, isPlayer, isBot: !isPlayer,
      position: new THREE.Vector3(0, -50, 0), velocity: new THREE.Vector3(), radius: 0.35, height: 1.8,
      grounded: false, landed: false, groundSurface: 'concrete',
      yaw: 0, pitch: 0, crouching: false, sprinting: false, ads: false, reloading: false,
      lying: false, lieT: 0, pinned: false, prone: newProne(), // on the ground: posture.js. Lying is never crouching
      health: 100, maxHealth: 100, alive: false, weaponId, kind: undefined, armour: null, stealth: 1,
      spawnedAt: -99, lastShotAt: -99, lastHurtAt: -99, diedAt: -99, protectedUntil: 0,
      kills: 0, deaths: 0, assists: 0, score: 0, streak: 0, damagedBy: new Map(),
      eye(out = new THREE.Vector3()) { return out.copy(a.position).setY(a.position.y + (a.eyeHeight ?? (a.lying ? 0.37 : a.crouching ? 1.1 : 1.64))) },
      forward(out = new THREE.Vector3()) { const c = Math.cos(a.pitch); return out.set(-Math.sin(a.yaw) * c, Math.sin(a.pitch), -Math.cos(a.yaw) * c) },
      /** World position of the gun's muzzle. The soldiers and weapons modules replace this. */
      muzzle(out = new THREE.Vector3()) { a.eye(out); out.y -= 0.12; const f = a.forward(); return out.addScaledVector(f, 0.7) },
    }
    list.push(a)
    ctx.events.emit('actor:add', { actor: a })
    return a
  }
  function remove(a) {
    const i = list.indexOf(a)
    if (i >= 0) { list.splice(i, 1); ctx.events.emit('actor:remove', { actor: a }) }
  }
  function spawn(a, point) {
    ctx.match?.kinds?.dress(a) // who comes back as what: before anybody hears of it
    const body = bodyOf(a)
    a.position.copy(point.position); a.velocity.set(0, 0, 0)
    a.yaw = point.yaw; a.pitch = 0; a.health = a.maxHealth; a.alive = true; a.crouching = a.sprinting = a.ads = a.reloading = a.lying = a.pinned = false; Object.assign(a.prone, newProne()).yaw = a.yaw; a.lieT = 0
    a.radius = body.radius; a.height = body.stand.height; a.grounded = false; a.streak = 0; a.damagedBy.clear()
    a.spawnedAt = ctx.time.now; a.protectedUntil = ctx.time.now + 1.5
    ctx.events.emit('spawn', { actor: a, point })
  }
  /** Spawn point for a team: far from enemies, near friends, out of sight and not occupied. */
  function pickSpawn(team, forActor) {
    const all = [...ctx.world.spawns.blue.map((s) => ({ s, t: 'blue' })), ...ctx.world.spawns.red.map((s) => ({ s, t: 'red' }))]
    let best = all[0].s, bs = -Infinity
    const e = new THREE.Vector3(), q = new THREE.Vector3()
    for (const { s, t } of all) {
      let score = (t === team ? 25 : 0) + ctx.rng() * 6, nearest = 60
      for (const o of list) {
        if (!o.alive || o === forActor) continue
        const d = o.position.distanceTo(s.position)
        if (d < 1.5) score -= 200
        if (o.team !== team) {
          nearest = Math.min(nearest, d)
          if (d < 45 && ctx.physics.lineClear(o.eye(e), q.copy(s.position).setY(s.position.y + 1.5))) score -= 35
        }
      }
      score += Math.min(nearest, 45)
      if (forActor?.kind === 'scout') score -= Math.abs(s.position.z + 28.4) * 0.5 // close to the woods, or half of its life goes by on the way there
      if (nearest < 14) score -= 60
      if (score > bs) { bs = score; best = s }
    }
    return best
  }
  return {
    list, create, remove, spawn, pickSpawn,
    get player() { return list.find((a) => a.isPlayer) },
    enemiesOf: (a) => list.filter((o) => o.team !== a.team),
  }
}
