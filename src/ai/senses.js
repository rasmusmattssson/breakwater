import * as THREE from 'three'
import { through, LOST } from '../match/sight.js'
import { isLow, onBack, bodyPoint, floorAlong } from '../core/physics.js'
import { PROFILE, rand, chance, clamp, gauss } from './config.js'

// How a bot uses what comes out of a present (match/drops.js). A line with the same name in config.js goes before these.
const GIFTS = {
  snowball: { role: 'rush', near: 4, far: 22, fire: 32, ads: 8, push: 0.7, still: 0.1, loud: 30, bursts: [[10, 8, 8, 0, 0], [24, 2, 4, 0.2, 0.4], [99, 1, 2, 0.4, 0.7]] },
  firework: { role: 'over', near: 14, far: 40, fire: 55, ads: 0, push: 0.25, still: 0.4, loud: 90, bursts: [[99, 1, 1, 0.3, 0.6]] },
}
export const profileOf = (id) => PROFILE[id] || GIFTS[id]

// Seeing, hearing and remembering. A bot never reads an enemy's position unless it sees them:
// everything else comes from a contact, which holds the last believed position and its error.

const E = new THREE.Vector3(), P = new THREE.Vector3(), F = new THREE.Vector3(), D = new THREE.Vector3()

export const newContact = (e) => ({
  e, vis: false, part: 0, aware: 0, noticed: false, reactAt: 0, lookedAt: 0, nextLook: Math.random() * 0.2,
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), crouch: false, lie: false, sx: 0, cz: 0, rise: 0, // lie: on the ground, its body reaching away behind the eyes along (sx, cz), rising by `rise` up to the back
  headOnly: false, t: -99, src: 0, err: 0, // src 1 heard, 2 told by the team, 3 seen
  dealt: 0, dealtAt: -99, hurtMeAt: -99, seenFrom: -99, pendAt: 0, px: 0, py: 0, pz: 0, perr: 0, psrc: 0, bearing: 0,
})
export function resetContact(c) { c.vis = c.noticed = false; c.aware = c.dealt = c.src = c.pendAt = 0; c.t = c.hurtMeAt = c.dealtAt = c.seenFrom = -99 }
/** 0..1: how much a contact is still worth. */
export const trust = (c, now) => (c.src ? Math.exp(-(now - c.t) / (c.src === 3 ? 7 : 4.5)) : 0)
export const active = (c, now) => c.noticed && now >= c.reactAt && (c.vis || now - c.t < 0.7)

export function createSenses(ctx, tac, squads, brains) {
  const { physics, events } = ctx

  /** How far a sound carries in the howling wind, as a share of a calm night. */
  const calm = () => 1 - 0.5 * (ctx.weather?.storm || 0)

  /** Can bot b see enemy c.e right now? Checks head, chest and one shoulder. */
  function look(b, c, now) {
    const e = c.e, a = b.a, S = b.S, dt = Math.min(0.35, now - c.lookedAt); c.lookedAt = now
    a.eye(E)
    const low = isLow(e); if (low) bodyPoint(e, E, P); else P.set(e.position.x, e.position.y + 1, e.position.z) // of a lying body the nearest part: nobody steps over a pair of legs without noticing
    const dx = P.x - E.x, dz = P.z - E.z, dy = P.y - E.y, d = Math.hypot(dx, dy, dz)
    let angle = 0, hits = 0, chest = false, head = false
    const clear = through(ctx.weather?.storm || 0, E, P.set(e.position.x, e.position.y + (low ? 0.3 : 1.2), e.position.z)) // in the blizzard nobody sees farther than you do on the screen
    if (d < 110 && clear > LOST && !(now < e.protectedUntil)) {
      a.forward(F); angle = Math.acos(clamp((F.x * dx + F.y * dy + F.z * dz) / (d || 1), -1, 1))
      if (angle < (c.vis ? S.fov + 0.35 : S.fov) || d < 1.8) {
        const h = low ? 0.4 : e.crouching ? 1.09 : 1.63, m = low ? 0.2 : e.crouching ? 0.72 : 1.18
        if (physics.lineClear(E, low ? onBack(e, 0.09, h, P) : P.set(e.position.x, e.position.y + h, e.position.z), 'blocksSight')) { hits++; head = true }
        if (physics.lineClear(E, low ? onBack(e, 0.45, m, P) : P.set(e.position.x, e.position.y + m, e.position.z), 'blocksSight')) { hits++; chest = true }
        const s = (chance(0.5) ? 0.2 : -0.2) / (d || 1)
        if (hits < 2 && physics.lineClear(E, P.set(e.position.x - dz * s, e.position.y + m, e.position.z + dx * s), 'blocksSight')) hits++
      }
    }
    if (!hits) {
      c.vis = false
      if (now - c.t > 1.1 || !c.noticed) { c.noticed = false; c.aware = Math.max(0, Math.min(c.aware, now - c.t < 6 ? 0.55 : 1) - dt * 0.5) }
      return
    }
    if (!c.noticed) {
      const v = Math.hypot(e.velocity.x, e.velocity.z)
      let T = S.notice * (0.35 + (d / 26) ** 1.4 * 0.65) * (1 + (angle / S.fov) ** 2 * 1.8)
      T *= v > 3 ? 0.75 : v < 0.5 ? 1.3 : 1
      if (e.crouching) T *= 1.2
      // flat on the ground there is little to see, and less the farther away: twice as long at 25 m, and beyond 60 m only a shot gives it away. The same for everybody
      const flat = low ? 1.5 + Math.min(1.6, d / 50) : 1; if (low && d > 60 && now - e.lastShotAt > 1.5) return
      T *= Math.max(e.stealth || 1, flat)
      if (clear < 1) T *= 1 + 1.6 * (1 - clear)
      if (hits === 1) T *= 1.4
      if (now - e.lastShotAt < 0.6) T *= 0.35
      if (now - c.t < 6 && c.src) T *= 0.5                      // knew someone was about
      if (b.look.c === c) T *= 0.6
      if (now - c.hurtMeAt < 1.5) T *= 0.3
      c.aware += dt / T
      c.vis = false
      if (c.aware < 1) return
      c.noticed = true
      c.reactAt = now + rand(S.react[0], S.react[1]) * b.reflex * (angle < 0.2 ? 0.75 : 1) * (now - c.t < 3 ? 0.75 : 1)
      c.vel.copy(e.velocity); c.firstAt = now
      if (now - c.seenFrom > 4) c.seenFrom = now
    }
    if (!c.vis) c.visAt = now
    c.vis = true; c.part = hits; c.headOnly = head && !chest
    c.pos.copy(e.position); c.vel.lerp(e.velocity, 1 - Math.exp(-dt / 0.13)); c.crouch = e.crouching; c.lie = low; if (low) { c.sx = Math.sin(e.prone.yaw); c.cz = Math.cos(e.prone.yaw); c.rise = floorAlong(e.prone, 0.4) }
    c.t = now; c.src = 3; c.err = 0
    if (now >= (c.tellAt || 0)) { c.tellAt = now + 0.4; b.sq.report(e, e.position.x, e.position.y, e.position.z, e.velocity.x, e.velocity.z, 0, now, b) }
  }

  function perceive(b, now) {
    for (const c of b.contacts) {
      if (!c.e.alive) { if (c.src) resetContact(c); continue }
      if (c.pendAt && now >= c.pendAt) {
        c.pendAt = 0
        if (!c.vis && (c.src < 3 || now - c.t > 0.6)) { c.pos.set(c.px, c.py, c.pz); c.vel.set(0, 0, 0); c.err = c.perr; c.src = c.psrc; c.t = now; b.heardAt = now; if (c.err > 1) b.sq.report(c.e, c.px, c.py, c.pz, 0, 0, c.err, now, b) }
      }
      if (now >= c.nextLook) {
        look(b, c, now)
        c.nextLook = now + (c.vis ? (c === b.target ? 0.045 : 0.09) : now - c.t < 2 ? 0.08 : 0.13) * rand(0.85, 1.15)
      }
    }
    // things the team knows reach everybody after a while
    if (now >= b.shareAt) {
      b.shareAt = now + rand(0.35, 0.6)
      for (const c of b.contacts) {
        const k = b.sq.enemies.get(c.e)
        if (!k || !c.e.alive || k.by === b || k.err > 6 || c.vis) continue
        const age = now - k.t
        if (age > b.S.share && age < 6 && k.t > c.t + 0.5) { c.pos.set(k.x, k.y, k.z); c.vel.set(0, 0, 0); c.err = 1 + age * 1.2 + k.err; c.t = k.t; c.src = 2 }
      }
    }
    // sweep the view over the coarse grid: what we can see and is empty needs no more searching
    if (now >= b.sweepAt) {
      b.sweepAt = now + 0.11
      const y = b.a.yaw + rand(-0.75, 0.75); b.a.eye(E); D.set(-Math.sin(y), 0, -Math.cos(y))
      const h = physics.raycast(E, D, 36, 'blocksSight'), storm = ctx.weather?.storm || 0; let L = h ? h.distance : 36
      while (L > 2.5 && storm > 0.01 && through(storm, E, P.set(E.x + D.x * L, E.y, E.z + D.z * L)) < LOST) L -= 2.5
      for (let t = 0; t < L; t += 2.5) { const c = tac.cellAt(E.x + D.x * t, E.z + D.z * t); if (c >= 0) b.sq.seen[c] = now }
    }
  }

  function hear(b, e, x, y, z, err, delay, src, now) {
    const c = b.contactOf(e); if (!c || c.vis) return
    if (c.pendAt || (c.src === 3 && now - c.t < 0.6)) return
    c.pendAt = now + delay * b.reflex; c.px = x + gauss() * err * 0.6; c.py = y; c.pz = z + gauss() * err * 0.6; c.perr = err; c.psrc = src
  }

  events.on('shot', ({ shooter, weaponId, origin, traces }) => {
    const now = ctx.time.now, loud = (profileOf(weaponId)?.loud ?? 45) * calm()
    for (const b of brains.values()) {
      if (b.team === shooter.team || !b.a.alive) continue
      const p = b.a.position, d = Math.hypot(origin.x - p.x, origin.z - p.z)
      let near = false
      for (let i = 0; i < traces.length && !near; i += 3) {
        const q = traces[i], vx = p.x - origin.x, vy = p.y + (b.a.lying ? 0.3 : 1.2) - origin.y, vz = p.z - origin.z, t = clamp(vx * q.dir.x + vy * q.dir.y + vz * q.dir.z, 0, q.distance)
        near = (vx - q.dir.x * t) ** 2 + (vy - q.dir.y * t) ** 2 + (vz - q.dir.z * t) ** 2 < 2.6
      }
      if (near) { b.suppress = Math.min(1, b.suppress + 0.14); b.shotAt = now; hear(b, shooter, origin.x, origin.y - 1.5, origin.z, 0.5 + d * 0.06, rand(0.12, 0.3), 1, now) }
      else if (d < loud) hear(b, shooter, origin.x, origin.y - 1.5, origin.z, 0.8 + d * 0.11, rand(0.25, 0.6), 1, now)
    }
  })
  events.on('footstep', ({ actor, sprinting, crouching }) => {
    const r = (sprinting ? 13 : crouching ? 2 : 6.5) * calm(), now = ctx.time.now
    for (const b of brains.values()) {
      if (b.team === actor.team || !b.a.alive) continue
      const d = b.a.position.distanceTo(actor.position)
      if (d < r && chance(0.6 * b.S.tactics + 0.25)) hear(b, actor, actor.position.x, actor.position.y, actor.position.z, 0.6 + d * 0.16, rand(0.2, 0.5), 1, now)
    }
  })
  // somebody crawls: cloth in the snow. Only who is almost on top of it hears that, on planks and steel a little farther
  events.on('crawl', ({ actor, surface }) => {
    const r = (surface === 'wood' || surface === 'metal' ? 3 : 1.8) * calm(), now = ctx.time.now
    for (const b of brains.values()) {
      if (b.team === actor.team || !b.a.alive) continue
      const d = bodyPoint(actor, b.a.position, P).distanceTo(b.a.position); if (d < r && chance(0.6 * b.S.tactics + 0.25)) hear(b, actor, actor.position.x, actor.position.y, actor.position.z, 0.6 + d * 0.16, rand(0.2, 0.5), 1, now)
    }
  })
  events.on('damage', ({ victim, attacker, amount, weaponId }) => {
    const now = ctx.time.now
    if (attacker && attacker !== victim) {
      const m = brains.get(attacker); if (m) { const c = m.contactOf(victim); if (c) { if (now - c.dealtAt > 5) c.dealt = 0; c.dealt += amount; c.dealtAt = now } }
      // a team mate under fire tells the others where it came from
      const d = victim.position.distanceTo(attacker.position)
      if (weaponId !== 'frag' && weaponId !== 'airstrike') squads[victim.team]?.report(attacker, attacker.position.x + gauss() * d * 0.05, attacker.position.y, attacker.position.z + gauss() * d * 0.05, 0, 0, 1 + d * 0.08, now, brains.get(victim) || null)
    }
    const b = brains.get(victim); if (!b) return
    b.hurtAt = now; b.flinch = Math.min(1.6, b.flinch + amount / 45); b.wake = true
    if (!attacker || attacker === victim || weaponId === 'frag' || weaponId === 'airstrike') return
    const c = b.contactOf(attacker); if (!c) return
    c.hurtMeAt = now
    const d = victim.position.distanceTo(attacker.position)
    if (!c.vis) { if (c.pendAt) c.pendAt = 0; hear(b, attacker, attacker.position.x, attacker.position.y, attacker.position.z, 0.3 + d * 0.05, rand(b.S.react[0], b.S.react[1]) * 0.8, 1, now) }
  })
  events.on('explosion', ({ position }) => {
    for (const b of brains.values()) if (b.a.alive) { const d = b.a.position.distanceTo(position); if (d < 14) { b.flinch = Math.min(1.6, b.flinch + 1 - d / 14); b.suppress = Math.min(1, b.suppress + 0.4) } }
  })
  // Breaking glass. A shot already tells where it came from (above); a knife, a thrown grenade or a shot from very far away gives away the window.
  events.on('glass:break', ({ point, shooter, weaponId }) => {
    const now = ctx.time.now, loud = profileOf(weaponId)?.loud ?? 0
    for (const b of brains.values()) {
      if (!b.a.alive) continue
      const d = b.a.position.distanceTo(point)
      if (d < 6) { b.flinch = Math.min(1.6, b.flinch + 0.5 * (1 - d / 6)); b.suppress = Math.min(1, b.suppress + 0.1) }
      if (!shooter || shooter.team === b.team || d > 24 || shooter.position.distanceTo(b.a.position) < loud) continue
      hear(b, shooter, point.x, b.a.position.y, point.z, 2 + d * 0.12, rand(0.25, 0.6), 1, now)
    }
  })

  return { perceive, hear }
}
