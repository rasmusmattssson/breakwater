import * as THREE from 'three'
import { OTHER_WEAPONS } from '../shared/weaponData.js'
import { GRENADE_GRAVITY, GRENADE_SPEED, rand, chance, clamp, gauss, wrap } from './config.js'

// Throwing frags over cover with a checked flight path, and knowing where live ones lie.

const E = new THREE.Vector3(), V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3()

export function createGrenades(ctx, tac, brains) {
  const live = [], ANGLES = [0.3, 0.48, 0.68, 0.9, 1.08]
  const thrown = new THREE.Vector3(); let thrower = null // the bot throwing right now: the event itself has no velocity
  let seen = null, seenVy = 0, seenAt = 0, prevVy = 0, learned = 0, roll = 0.4 // roll: metres rolled per m/s of ground speed, learned too
  const gravity = () => ctx.weapons?.grenadeGravity ?? (learned || GRENADE_GRAVITY)
  /** Once per frame: follow the real grenades if the weapons module shows them, and learn how fast they fall. */
  function watch() {
    const L = ctx.weapons?.live; if (!Array.isArray(L)) return
    // speed gained over 0.3 s of free flight; frame by frame would mislead, as grenades may move in fixed steps
    const q = L[0] || null, vy = q?.velocity ? q.velocity.y : 0, now = ctx.time.now
    if (q !== seen || vy > prevVy + 0.01) { seen = q; seenVy = vy; seenAt = now }
    else if (q && now - seenAt > 0.3) { const k = (seenVy - vy) / (now - seenAt); if (k > 5 && k < 40) learned = learned ? learned + (k - learned) * 0.3 : k; seenVy = vy; seenAt = now }
    prevVy = vy
    for (const g of live) { // pair our entries with the real ones by owner and place
      if (!g.actor || g.r) continue // r: an air strike, not a frag
      if (!g.real || !L.includes(g.real)) { g.real = null; let bd = 9; for (const r of L) if (r.owner === g.actor && r.position && !live.some((o) => o.real === r)) { const d = r.position.distanceTo(g.p); if (d < bd) { bd = d; g.real = r } } }
      if (g.real) { g.p.copy(g.real.position); if (g.real.fuse > 0) g.end = ctx.time.now + g.real.fuse }
    }
  }
  const fuse = () => OTHER_WEAPONS.frag.fuse

  ctx.events.on('grenade:throw', ({ actor, position, velocity }) => { const v = velocity || (actor === thrower ? thrown : null); live.push({ actor, vx: v?.x || 0, vz: v?.z || 0, touch: null, p: position.clone(), born: ctx.time.now, end: ctx.time.now + fuse(), down: false }) })
  ctx.events.on('grenade:bounce', ({ position }) => {
    let best = null, bd = 30
    for (const g of live) { if (g.r) continue; const d = g.p.distanceTo(position) * (g.down ? 1.6 : 1); if (d < bd) { bd = d; best = g } }
    if (best) { best.p.copy(position); best.down = true; best.touch ||= position.clone() }
  })
  ctx.events.on('explosion', ({ position, weaponId }) => {
    if (weaponId !== 'frag') return
    let bi = -1, bd = 1e9; live.forEach((g, i) => { if (g.r) return; const d = g.p.distanceTo(position) + Math.abs(g.end - ctx.time.now) * 3; if (d < bd) { bd = d; bi = i } })
    if (bi < 0) return
    const g = live[bi], vh = Math.hypot(g.vx, g.vz)
    if (g.touch && vh > 3) roll += (clamp(((position.x - g.touch.x) * g.vx + (position.z - g.touch.z) * g.vz) / vh / vh, 0, 0.9) - roll) * 0.2
    live.splice(bi, 1)
  })
  ctx.events.on('airstrike:incoming', ({ position, direction, delay = 2, attacker = null, kind, count = 5, gap = 5 }) => {
    // a bombing run is a line of blasts, a naval shell a single one
    const half = kind === 'shell' ? 0 : ((count - 1) * gap) / 2
    for (let k = -half; k <= half + 0.1; k += 7) live.push({ actor: attacker, p: position.clone().addScaledVector(direction || D.set(0, 0, 0), k), born: ctx.time.now, end: ctx.time.now + delay + (half ? 1.2 : 0.2), down: true, r: 9.5 })
  })

  // a salvo of the warship: everybody hears the shots, and the first one shows where they will come down
  ctx.events.on('shipguns:fired', ({ i, attacker, landAt }) => { const s = i === 0 && ctx.match.guns?.last; if (s) live.push({ actor: attacker, p: s.position.clone(), born: ctx.time.now, end: landAt + 0.8, down: true, r: 12.5 }) })

  /** The live blast nearest to this bot that it should run from, or null. */
  function threat(b, now) {
    const p = b.a.position
    let best = null, bd = 1e9
    for (let i = live.length - 1; i >= 0; i--) {
      const g = live[i]
      if (now > g.end + 0.6) { live.splice(i, 1); continue }
      if (g.actor && g.actor.team === b.team && g.actor !== b.a) continue // team mates' frags do no harm
      if (!g.down && now - g.born < 0.9) continue
      const d = g.p.distanceTo(p), r = g.r || OTHER_WEAPONS.frag.radius + 0.7
      if (d < r && d < bd) { bd = d; best = g }
    }
    return best
  }

  /** Try one angle: fills `out` if it reaches the point without touching anything on the way. */
  function arc(from, x, y, z, th, out) {
    const g = gravity(), dx = x - from.x, dz = z - from.z, L = Math.hypot(dx, dz), h = y - from.y
    const den = 2 * Math.cos(th) ** 2 * (L * Math.tan(th) - h); if (den <= 0 || L < 3) return false
    const v = Math.sqrt(g * L * L / den); if (v > GRENADE_SPEED || v < 5) return false
    const vh = v * Math.cos(th), vy = v * Math.sin(th), T = L / vh, n = 9
    if (T > fuse() - 0.35) return false
    A.copy(from)
    for (let i = 1; i <= n; i++) {
      const t = T * i / n * 0.97
      B.set(from.x + dx / L * vh * t, from.y + vy * t - 0.5 * g * t * t, from.z + dz / L * vh * t)
      if (!ctx.physics.lineClear(A, B, 'blocksThrow')) return false
      A.copy(B)
    }
    out.set(dx / L * vh, vy, dz / L * vh); return true
  }
  /** Throw that comes to rest at `to`: lands short and rolls on, or drops steeply behind cover. Returns the angle or -1. */
  function solve(from, to, out) {
    const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 1
    for (const th of ANGLES) {
      if (!arc(from, to.x, to.y, to.z, th, out)) continue
      const s = Math.min(L * 0.4, roll * Math.hypot(out.x, out.z)), x = to.x - dx / L * s, z = to.z - dz / L * s
      if (!ctx.physics.lineClear(A.set(x, to.y + 0.15, z), B.set(to.x, to.y + 0.15, to.z), 'blocksThrow')) continue
      const q = ctx.physics.groundAt(x, z, to.y + 1, 3); if (!q || Math.abs(q.y - to.y + 0.15) > 0.5) continue // rolls on level ground only
      if (arc(from, x, to.y, z, th, out)) return th
    }
    for (let i = ANGLES.length - 1; i >= 0; i--) if (arc(from, to.x, to.y, to.z, ANGLES[i], out)) return ANGLES[i]
    return -1
  }

  /** Decide on a frag against a contact that hides. Starts the throw and returns true if one is possible. */
  function tryThrow(b, c, now) {
    if (b.nades <= 0 || now < b.nadeAt || now < b.sq.nadeAt || b.reloadT > 0 || b.nade || b.a.lying || !ctx.weapons?.throwGrenade) return false
    const a = b.a, d = a.position.distanceTo(c.pos), age = now - c.t
    if (d < 9.5 || d > 27 || age > 5 || c.err > 3 || c.src < 1) return false
    b.nadeAt = now + rand(1.5, 3)
    if (!chance(0.35 + b.S.tactics * 0.4)) return false
    for (const o of b.sq.bots) if (o !== b && o.a.alive && o.nade) return false
    a.eye(E)
    const m = 0.6 + b.S.aim * 25 // a human guess, not a surveyed point
    V.set(c.pos.x + gauss() * m, c.pos.y + 0.15, c.pos.z + gauss() * m)
    const vel = new THREE.Vector3(), th = solve(E, V, vel)
    if (th < 0) return false
    b.nade = { vel, t: rand(0.4, 0.6), yaw: Math.atan2(-vel.x, -vel.z), pitch: th * 0.6, aim: V.clone() }
    b.sq.nadeAt = now + b.S.nadeGap * rand(0.8, 1.3)
    return true
  }
  function update(b, dt) {
    const n = b.nade; if (!n) return
    n.t -= dt
    if (n.t > 0) return
    if (Math.abs(wrap(b.a.yaw - n.yaw)) > 0.35 && n.t > -0.6) return // not facing there yet
    // the bot has moved since it decided: work out the throw again from here
    const o = b.a.eye(E); o.y += 0.05
    if (solve(o, n.aim, n.vel) < 0) { b.nade = null; b.nadeAt = ctx.time.now + rand(1, 2); return }
    b.nade = null; b.nades--; b.pauseT = ctx.time.now + 0.35; b.threw = ctx.time.now
    thrower = b.a; thrown.copy(n.vel)
    ctx.weapons.throwGrenade({ owner: b.a, origin: o.clone(), velocity: n.vel })
    api.log?.push({ owner: b.a, aim: n.aim, at: ctx.time.now })
  }
  const api = { threat, tryThrow, update, watch, solve, live, log: null, get gravity() { return gravity() }, get roll() { return roll }, clear() { live.length = 0 } }
  return api
}
