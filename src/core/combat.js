import * as THREE from 'three'
import { WEAPONS, OTHER_WEAPONS } from '../shared/weaponData.js'
import { raycastActors, bodyPoint } from './physics.js'

const REGEN_DELAY = 4.5, REGEN_RATE = 55
const REACH = 220, BLAST = 5 // how far a bullet flies; centimetres of wood that splinters of a blast get through

export function createCombat(ctx) {
  const { events } = ctx
  const e = new THREE.Vector3(), q = new THREE.Vector3(), ray = new THREE.Vector3(), near = new THREE.Vector3()

  // ---- glass: a pane is a box with surface 'glass', or each part of one (the panes between the bars of a window). It breaks once and is whole again when a match starts ----
  const panes = ctx.physics.colliders.filter((c) => c.surface === 'glass').flatMap((c) => c.parts || [c])
  let broken = 0
  /**
   * One pane goes to pieces. point: where it was hit, dir: which way the pieces fly, force: 0.3 (a knife) to 3 (a blast).
   * Emits 'glass:break' { pane, index, point, dir, force, shooter, weaponId }. A window still stops bodies, for its bars stay; a roof light carries nobody any more.
   */
  function shatter(pane, point, dir, force, { shooter = null, weaponId = null } = {}) {
    if (pane.broken) return
    pane.broken = true; pane.blocksBullets = false; broken++
    if (Math.abs(q.set(0, 1, 0).applyQuaternion(pane.quat).y) > 0.8 && pane.half.y < 0.2) pane.owner.blocksMove = false
    events.emit('glass:break', { pane, index: panes.indexOf(pane), point: point.clone(), dir: dir.clone(), force, shooter, weaponId })
  }
  function mend() {
    if (!broken) return
    for (const p of panes) { p.broken = false; p.blocksBullets = true; p.owner.blocksMove = true }
    broken = 0; events.emit('glass:mend', {})
  }
  events.on('match:state', ({ state }) => { if (state !== 'ended') mend() })
  /** The point of a pane nearest to p, into out. */
  function nearestOn(pane, p, out) { out.copy(p).sub(pane.center).applyQuaternion(pane.inv); out.x = THREE.MathUtils.clamp(out.x, -pane.half.x, pane.half.x); out.y = THREE.MathUtils.clamp(out.y, -pane.half.y, pane.half.y); out.z = THREE.MathUtils.clamp(out.z, -pane.half.z, pane.half.z); return out.applyQuaternion(pane.quat).add(pane.center) }
  /** A burst or a blast: every pane within radius breaks, through walls too, for it is the pressure that does it. Returns how many. */
  function breakGlass(point, radius, info = {}) {
    let n = 0
    for (const p of panes) {
      if (p.broken || nearestOn(p, point, near).distanceTo(point) > radius) continue
      const d = near.distanceTo(point); ray.copy(near).sub(point); if (d < 0.05) ray.copy(info.dir || ray.set(0, 0, 1)); shatter(p, near, ray.normalize(), 0.8 + 2.2 * (1 - d / radius), info); n++
    }
    return n
  }
  /** Something flies or stabs from one point to another: every pane on the way breaks. Returns how many. */
  function breakGlassAlong(from, to, info = {}) {
    let n = 0; const len = ray.copy(to).sub(from).length(); if (len < 1e-4) return 0
    ray.divideScalar(len)
    for (const p of panes) {
      if (p.broken) continue
      // both ends in the space of the pane: it is crossed if the line gets through its thin side within its size
      e.copy(from).sub(p.center).applyQuaternion(p.inv); q.copy(ray).applyQuaternion(p.inv)
      let t0 = 0, t1 = len
      for (const k of ['x', 'y', 'z']) { if (Math.abs(q[k]) < 1e-8) { if (Math.abs(e[k]) > p.half[k]) { t1 = -1; break } continue } const a = (-p.half[k] - e[k]) / q[k], b = (p.half[k] - e[k]) / q[k]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)) }
      if (t0 > t1) continue
      shatter(p, near.copy(from).addScaledVector(ray, t0), ray, info.weaponId === 'knife' ? 0.3 : 0.6, info); n++
    }
    return n
  }

  const faceOf = (c, axis) => 2 * Math.min(axis === 0 ? 1e9 : c.half.x, axis === 1 ? 1e9 : c.half.y, axis === 2 ? 1e9 : c.half.z)
  /**
   * One trigger pull. dirs holds one unit direction per pellet, spread already applied.
   * Hits, damage, impacts and events are all handled here for player and bots alike.
   * A bullet goes through thin things (physics.bullet) and does less damage behind each. On the way: 'impact' with through: true where it goes in (face: how wide the narrow side of that face is, in metres),
   * 'impact:out' { point, normal, surface, dir, weaponId, shooter, keep } where it comes out. A trace ends where the bullet really stopped.
   */
  function fire({ shooter, weaponId, origin, dirs, muzzle }) {
    const w = WEAPONS[weaponId]
    const traces = []
    const player = ctx.actors.player
    shooter.lastShotAt = ctx.time.now
    shooter.protectedUntil = 0
    for (const dir of dirs) {
      const way = ctx.physics.bullet(origin, dir, REACH, w.pierce ?? 6), wall = way.box, max = way.end
      const hit = raycastActors(ctx.actors.list, origin, dir, max, shooter)
      const dist = hit ? hit.distance : max
      const end = new THREE.Vector3().copy(origin).addScaledVector(dir, dist), normal = hit || !wall ? null : way.normal.clone()
      let keep = 1, through = 0; while (through < way.n && way.layers[through].from < dist) keep = way.layers[through++].keep
      traces.push({ end, dir: dir.clone(), distance: dist, actor: hit?.actor || null, part: hit?.part || null, surface: hit ? null : wall?.surface || null, normal, through, keep })
      // what it went through: the list is shared, so everything is read before anybody hears of it
      if (through) {
        const went = []
        for (let i = 0; i < through; i++) { const l = way.layers[i]; went.push({ box: l.box, axis: l.axis, axisOut: l.axisOut, keep: l.keep, at: new THREE.Vector3().copy(origin).addScaledVector(dir, l.from), n: ctx.physics.entryFace(l, new THREE.Vector3()), out: l.to < dist ? new THREE.Vector3().copy(origin).addScaledVector(dir, l.to) : null, m: ctx.physics.exitFace(l, dir, new THREE.Vector3()) }) }
        for (const l of went) {
          if (l.box.surface === 'glass') { shatter(l.box, l.at, dir, 1, { shooter, weaponId }); continue }
          events.emit('impact', { point: l.at, normal: l.n, surface: l.box.surface, dir: dir.clone(), weaponId, shooter, through: true, face: faceOf(l.box, l.axis) })
          if (l.out) events.emit('impact:out', { point: l.out, normal: l.m, surface: l.box.surface, dir: dir.clone(), weaponId, shooter, keep: l.keep, face: faceOf(l.box, l.axisOut) })
        }
      }
      if (hit) {
        if (hit.actor.team !== shooter.team) {
          const k = THREE.MathUtils.smoothstep(dist, w.range[0], w.range[1])
          let amount = THREE.MathUtils.lerp(w.damage[0], w.damage[1], k) * keep
          amount *= hit.part === 'head' ? w.head : hit.part === 'legs' ? w.legs : 1
          if (shooter.isBot && !hit.actor.armour) amount *= shooter.damageScale ?? 1 // wood takes the same from everybody
          damage(hit.actor, amount, { attacker: shooter, weaponId, part: hit.part, point: hit.point, dir: dir.clone(), distance: dist, keep })
        }
      } else if (wall?.surface === 'glass') shatter(wall, end, dir, 1, { shooter, weaponId }) // its last strength
      else if (wall) events.emit('impact', { point: end.clone(), normal: normal.clone(), surface: wall.surface, dir: dir.clone(), weaponId, shooter })
      if (player && player.alive && shooter.team !== player.team && hit?.actor !== player) {
        player.eye(e); q.copy(e).sub(origin)
        const t = q.dot(dir)
        if (t > 3 && t < dist) { q.copy(origin).addScaledVector(dir, t); const miss = q.distanceTo(e); if (miss < 1.6) events.emit('nearmiss', { point: q.clone(), dir: dir.clone(), miss, shooter }) }
      }
    }
    events.emit('shot', { shooter, weaponId, origin: origin.clone(), muzzle: (muzzle || shooter.muzzle()).clone(), traces })
    return traces
  }

  function damage(victim, amount, info = {}) {
    if (!victim.alive || amount <= 0) return
    if (ctx.time.now < victim.protectedUntil && info.attacker !== victim) return
    if (victim.isPlayer && ctx.params.god) amount = 0
    const A = victim.armour; if (A) amount *= A.part[info.part] ?? A.by[info.weaponId] ?? A.all
    const attacker = info.attacker || null
    victim.health -= amount
    victim.lastHurtAt = ctx.time.now
    if (attacker && attacker !== victim) victim.damagedBy.set(attacker, (victim.damagedBy.get(attacker) || 0) + amount)
    const killed = victim.health <= 0 && !ctx.match?.catches?.(victim, attacker, info) // The Long Night: down, not dead
    events.emit('damage', { victim, attacker, amount, killed, weaponId: info.weaponId, part: info.part || 'torso', point: info.point || victim.eye(), dir: info.dir || new THREE.Vector3(0, 0, 1), distance: info.distance || 0 })
    if (killed) kill(victim, attacker, info)
  }

  function kill(victim, attacker, info) {
    victim.alive = false; victim.health = 0; victim.deaths++; victim.streak = 0; victim.diedAt = ctx.time.now
    const suicide = !attacker || attacker === victim
    if (!suicide) { attacker.kills++; attacker.streak++; attacker.score += victim.worth || 100 }
    const assists = []
    for (const [a, d] of victim.damagedBy) if (a !== attacker && d >= 30) { a.assists++; a.score += 40; assists.push(a) }
    events.emit('kill', { victim, attacker: suicide ? null : attacker, assists, weaponId: info.weaponId, headshot: info.part === 'head', part: info.part || 'torso', point: info.point || victim.eye(), dir: info.dir || new THREE.Vector3(0, 0, 1), distance: info.distance || 0 })
  }

  /** What is left of a blast at a point: splinters get through glass, cardboard and a thin plank, through nothing else. 0 = nothing. */
  function blastAt(from, to) {
    const d = ray.copy(to).sub(from).length(); if (d < 0.02) return 1
    const way = ctx.physics.bullet(from, ray.divideScalar(d), d - 0.02, BLAST); return way.box ? 0 : way.keep
  }
  /** Blast damage with line of sight. Team mates are safe; you can hurt yourself. Glass within reach breaks first, so it shields nobody. */
  function explode({ position, attacker, weaponId = 'frag', radius, maxDamage }) {
    const w = OTHER_WEAPONS[weaponId] || OTHER_WEAPONS.frag
    radius ??= w.radius; maxDamage ??= w.damage
    const from = position.clone().setY(position.y + 0.25)
    events.emit('explosion', { position: position.clone(), radius, weaponId, attacker })
    breakGlass(from, radius, { shooter: attacker, weaponId })
    for (const a of [...ctx.actors.list]) {
      if (!a.alive || (attacker && a.team === attacker.team && a !== attacker)) continue
      bodyPoint(a, from, q); const flat = a.lying && a.lieT > 0.62
      const d = q.distanceTo(from); if (d > radius) continue
      const keep = blastAt(from, q) || blastAt(from, near.copy(q).setY(flat ? q.y + 0.15 : a.position.y + 0.4)); if (!keep) continue // the body, or the legs under a wagon and between steps
      const dir = q.clone().sub(from).normalize()
      damage(a, maxDamage * Math.pow(1 - d / radius, 0.8) * keep * (flat && d > 1.2 ? 0.75 : 1), { // most splinters fly over whoever lies down
         attacker, weaponId, part: 'torso', point: q.clone(), dir, distance: d })
    }
  }

  /** dir rotated by a random angle up to `angle` radians (new vector). */
  function spread(dir, angle, rand = Math.random) {
    const r = Math.sqrt(rand()) * Math.tan(angle), t = rand() * Math.PI * 2
    const up = Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
    const x = new THREE.Vector3().crossVectors(dir, up).normalize(), y = new THREE.Vector3().crossVectors(x, dir)
    return dir.clone().addScaledVector(x, Math.cos(t) * r).addScaledVector(y, Math.sin(t) * r).normalize()
  }

  function update(dt) {
    for (const a of ctx.actors.list) {
      if (!a.alive) continue
      if (a.health < a.maxHealth && !a.armour && ctx.time.now - a.lastHurtAt > REGEN_DELAY) {
        a.health = Math.min(a.maxHealth, a.health + REGEN_RATE * dt)
        if (a.health === a.maxHealth) a.damagedBy.clear()
      }
      if (a.position.y < ctx.world.bounds.min.y - 5) damage(a, 999, { weaponId: 'fall' })
    }
  }
  const raycastActorsFrom = (origin, dir, dist, ignore) => raycastActors(ctx.actors.list, origin, dir, dist, ignore)
  return { fire, damage, explode, spread, update, raycastActors: raycastActorsFrom, panes, breakGlass, breakGlassAlong, mendGlass: mend }
}
