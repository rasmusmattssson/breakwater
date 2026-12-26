import { WEAPONS } from '../shared/weaponData.js'
import { SLEIGH } from '../fx/flight.js'
import { RUSH } from './score.js'
import { GIFTS_LAND } from './sleigh.js'
import { wireClimbing } from './climbing.js'
import { wireCrawl } from './crawl.js'
import { wireShipGuns } from './shipguns.js'
import { wireHold } from './hold.js'
import { wireNight } from './night.js'
import { wireGlass } from './glass.js'
import { wireLaunchers } from './launchers.js'
import { wireNutcracker } from './nutcracker.js'
import { wireWeather } from './weather.js'
import { wireVillage } from './village.js'

// What happened -> what you hear. Distances in metres; SOUND is how far sound gets in a second.
const SOUND = 343, ROUND = RUSH.bars * RUSH.bar, LAYERS = ['bells', 'strings', 'calm', 'high', 'wild']
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const FLOOR = { concrete: 'concrete', metal: 'metal', wood: 'wood', dirt: 'dirt', water: 'water', glass: 'concrete', sandbag: 'dirt' }
const CASE = { ar: 'case.rifle', smg: 'case.small', pistol: 'case.small', sniper: 'case.big', shotgun: 'case.shell', dmr: 'case.big', lmg: 'case.big', revolver: 'case.big' }

export function createWiring(ctx) {
  const { events, THREE } = ctx, ear = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), f = new THREE.Vector3(), up = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), I = { v: null }
  let M = null, slow = 1, deaf = 0, quietT = 0, duck = 0, covered = 0, coverT = 0, beat = 0, state = 'menu', paused = false, waters = null, swungAt = -9, hurtAt = -9, own = 0, theme = null, rush = null, film = false, rest = 0, tuck = 0, medalT = -9, wind = null, water = null, hum = null
  let steps = 0, impactT = -9, impactN = 0, missT = -9, caseT = -9, painT = -9
  const balls = [] // glass balls on their way: { x, z, t }
  const jobs = []                                                                   // things that sound a little later, in game time
  const later = (t, fn, a, b) => { if (jobs.length < 80) jobs.push({ t: ctx.time.now + t, fn, a, b }) }
  const on = (name, fn) => events.on(name, (e) => { if (M && (M.offline || M.ac.state === 'running')) fn(e) })
  const me = () => ctx.player?.actor
  const at = (o, v) => { o.x = v.x; o.y = v.y; o.z = v.z; return o }
  const shift = (o, pitch = 0.03, db = 1) => { o.rate = slow * (1 + rnd(-pitch, pitch)); o.gain *= 10 ** (rnd(-db, db) / 20); return o }
  /** A wall in between takes the edge off and some of the level. One ray. */
  function wall(o, v, high = 850, loss = 0.5) { q.set(v.x, v.y, v.z); if (ctx.physics.lineClear(ear, q, 'blocksSight')) return false; o.lp = Math.min(o.lp, high); o.gain *= loss; return true }
  /** Is there snow under this point? The world knows; without an answer there is none. */
  const snowy = (v) => { try { return (ctx.world?.snowAt?.(v) ?? 0) > 0.4 } catch { return false } }
  const air = (d) => 1200 + 18800 * Math.exp(-d / 38)                                // air swallows the treble first

  // ---- guns ----
  on('shot', ({ shooter, weaponId, muzzle }) => {
    if (!WEAPONS[weaponId]) return; const quiet = shooter.silenced && M.sounds.has(`gun.${weaponId}.quiet`), g = `gun.${weaponId}${quiet ? '.quiet' : ''}`
    if (shooter.isPlayer) {
      let o = shift(M.order(g, 'flat', 8), 0.022, 0.8); o.send = 0.1; M.play()
      M.choke(-1, 0.11); o = shift(M.order(`${g}.tail`, 'flat', 6), 0.015, 0.6); o.key = -1; o.gain *= covered ? 1.25 : 1; M.play()
      duck = Math.min(1, duck + (quiet ? 0.12 : 0.5))
      const w = ctx.weapons?.current, mag = w && w.id === weaponId ? w.mag : 99, full = ctx.weapons?.statsOf?.(weaponId)?.mag ?? WEAPONS[weaponId].mag, low = full * 0.25   // the last rounds ring thinner
      if (mag <= low && full > 7) { o = M.order(`dry.${weaponId}`, 'flat', 3); o.gain = 1.1 - mag / low * 0.6; o.rate = slow * (1.5 - 0.25 * mag / low); o.delay = 0.012; M.play() }
      return
    }
    const d = muzzle.distanceTo(ear), foe = shooter.team !== me()?.team, side = foe ? 1 : 0.62, far = smooth(16, 58, d), wait = d / SOUND
    p.copy(muzzle)
    if (far < 0.97) {
      const o = at(shift(M.order(g, foe || d < 9 ? 'near' : 'wide', foe ? 6 : 4)), p); o.ref = 5.5; o.roll = 0.95; o.gain *= side * Math.sqrt(1 - far); o.lp = air(d); o.delay = wait; o.send = 0.5; wall(o, p, 1100, 0.55); M.play()
    }
    if (far > 0.03 || d > 9) {
      M.choke(1000 + shooter.id * 2, 0.3); const o = at(shift(M.order(`${g}.far`, 'wide', foe ? 4 : 2.6), 0.04, 1.5), p)
      o.key = 1000 + shooter.id * 2; o.ref = 26; o.roll = 0.75; o.gain *= side * Math.max(Math.sqrt(far), 0.4); o.delay = wait + 0.004; o.lp = d > 60 ? 1500 : 6000; wall(o, p, 700, 0.8); M.play()
    }
  })
  on('weapon:cycle', ({ weaponId, phase }) => { const o = shift(M.order(`${phase}.${weaponId}`, 'flat', 5), 0.02); o.send = 0.12; M.play() })
  on('weapon:dry', ({ weaponId }) => { shift(M.order(`dry.${weaponId}`, 'flat', 5), 0.02); M.play() })
  on('weapon:equip', ({ weaponId }) => { shift(M.order(WEAPONS[weaponId] ? `equip.${weaponId}` : 'cloth', 'flat', 4), 0.03); M.play() })
  function handling(actor, what, weaponId) {
    if (!actor.alive) return
    let name = `${what}.${weaponId}`; if (!M.sounds.has(name)) name = weaponId === 'shotgun' ? 'shell.shotgun' : null; if (!name) return
    if (actor.isPlayer) { const o = shift(M.order(name, 'flat', 5), 0.025, 0.6); o.send = 0.08; M.play(); return }
    actor.eye(p); const d = p.distanceTo(ear); if (d > 22) return
    const foe = actor.team !== me()?.team, o = at(shift(M.order(name, foe ? 'near' : 'wide', 2)), p); o.ref = 2; o.roll = 1.2; o.gain *= foe ? 1.1 : 0.5; o.send = 0.3; wall(o, p, 900, 0.5); M.play()
  }
  on('reload', ({ actor, weaponId, phase, empty }) => {
    if (actor.isPlayer) { if (phase === 'start') { const o = shift(M.order('cloth', 'flat', 3)); o.gain *= 1.2; M.play() } else if (phase !== 'end') handling(actor, phase, weaponId); return }
    if (phase !== 'start') return                                                   // bots report only start and end: fill in what lies between
    const w = WEAPONS[weaponId], t = w ? (empty ? w.reloadEmpty : w.reload) : 2
    if (w?.perShell) { for (let i = 0; i < 4; i++) later(0.2 + i * t, handling, actor, ['shell', weaponId]) } else { later(t * 0.2, handling, actor, ['magout', weaponId]); later(t * 0.62, handling, actor, ['magin', weaponId]); if (empty) later(t * 0.85, handling, actor, ['bolt', weaponId]) }
  })
  on('shell', ({ weaponId, space, position }) => {
    const t = ctx.time.now; if (t - caseT < 0.105) return; caseT = t; const a = me(), floor = FLOOR[a?.groundSurface] || 'concrete'; if (floor === 'water' || snowy(space === 'world' ? position : a.position)) return   // brass falls into snow without a sound
    const o = shift(M.order(CASE[weaponId] || 'case.rifle', 'flat', 0.5), 0.08, 3); o.delay = rnd(0.36, 0.5) / slow; if (floor === 'dirt') { o.gain *= 0.35; o.lp = 3000 } else if (floor === 'wood') o.lp = 7000
    if (space === 'world') { o.kind = 'wide'; at(o, position); o.ref = 2 } M.play()
  })

  // ---- bullets arriving ----
  on('impact', ({ point, normal, surface, dir, shooter }) => {
    const d = point.distanceTo(ear), t = ctx.time.now; if (d > 46) return
    if (t - impactT > 0.045) { impactT = t; impactN = 0 } if (++impactN > 3) return
    const soft = normal.y > 0.7 && snowy(point), name = soft ? 'hit.snow' : `hit.${surface}`, o = at(shift(M.order(M.sounds.has(name) ? name : 'hit.concrete', d < 7 && !shooter?.isPlayer ? 'near' : 'wide', 2.2), 0.08, 2), point); o.ref = 2.6; o.roll = 1.05; o.gain *= impactN === 1 ? 1 : 0.6; o.delay = d / SOUND; o.lp = air(d * 1.3); o.send = 0.42; if (d > 5) wall(o, p.copy(point).addScaledVector(normal, 0.1), 1000, 0.5); const lp = o.lp, gain = o.gain; M.play()
    if (soft) return
    const graze = 1 + dir.dot(normal), chance = surface === 'metal' ? 0.1 + 0.4 * graze : surface === 'concrete' ? 0.04 + 0.3 * graze : 0   // a flat angle sends it on its way
    if (Math.random() < chance) { const r = at(shift(M.order('ricochet', d < 14 ? 'near' : 'wide', 2.4), 0.12, 2), point); r.ref = 3.5; r.roll = 0.85; r.gain *= Math.min(1, gain * 1.3); r.lp = Math.max(1500, lp); r.delay = d / SOUND + 0.004; r.send = 0.5; M.play() }
  })
  on('nearmiss', ({ point, miss, shooter }) => {
    const t = ctx.time.now; if (t - missT < 0.055) return; missT = t; const id = shooter?.weaponId, fast = id === 'ar' || id === 'sniper' || id === 'dmr' || id === 'lmg', k = 1 - clamp(miss / 1.6, 0, 1) * 0.55
    if (fast) { const o = at(shift(M.order('crack', 'near', 6), 0.08, 1.5), point); o.ref = 2; o.roll = 0.6; o.gain *= k * (id === 'sniper' ? 2 : 1.4); o.send = 0.3; M.play() }
    const o = at(shift(M.order('whizz', 'near', 5.5), 0.14, 1.5), point); o.ref = 1.5; o.roll = 0.7; o.gain *= k * (fast ? 0.9 : 1.5); M.play()
  })
  const voiceOf = (a) => (typeof a.id === 'number' ? a.id : 0) % 5
  on('damage', ({ victim, attacker, weaponId, point, killed, amount }) => {
    if (victim.kind === 'nutcracker') return                                        // wood: nutcracker.js
    if (weaponId === 'fall' || weaponId === 'airstrike' || weaponId === 'frag') { if (!victim.isPlayer) return } else if (!victim.isPlayer) {
      const d = point.distanceTo(ear); if (d > 34) return
      const mine = attacker?.isPlayer, o = at(shift(M.order(weaponId === 'knife' ? 'knife.hit' : 'flesh', mine || d < 8 ? 'near' : 'wide', mine ? 3.4 : 2), 0.07, 1.5), point); o.ref = mine ? 5 : 2.6; o.gain *= mine ? 1.15 : 0.8; o.delay = d / SOUND; o.send = 0.2; o.lp = air(d); M.play()
      if (!killed && Math.random() < 0.3 && ctx.time.now - painT > 0.6 && d < 26) { painT = ctx.time.now; victim.eye(p); const v = at(shift(M.order(`hurt.${voiceOf(victim)}`, 'near', 2.5), 0.05), p); v.ref = 3; v.gain *= 0.7; v.send = 0.3; v.delay = 0.03; wall(v, p); M.play() }
      return
    }
    if (weaponId !== 'fall') { const o = shift(M.order(weaponId === 'knife' ? 'knife.hit' : 'flesh', 'flat', 7), 0.06); o.gain *= 1.3; M.play() }
    if (!killed && ctx.time.now - hurtAt > 0.38) { hurtAt = ctx.time.now; const o = shift(M.order('hurt.0', 'flat', 6), 0.04); o.gain *= 0.62 + Math.min(0.5, amount / 90); M.play() }
  })
  function fall(a) { p.copy(a.position); const d = p.distanceTo(ear), name = snowy(p) ? 'bodyfall.snow' : 'bodyfall'; if (d > 26 && !a.isPlayer) return; const o = a.isPlayer ? shift(M.order(name, 'flat', 5)) : at(shift(M.order(name, 'wide', 2)), p); o.ref = 2.6; o.send = 0.3; if (!a.isPlayer) wall(o, p.setY(p.y + 0.3)); M.play() }
  on('kill', ({ victim, headshot }) => {
    if (victim.kind === 'nutcracker') return
    later(0.5, fall, victim)
    if (victim.isPlayer) { const o = shift(M.order('death.0', 'flat', 7), 0.03); o.gain *= 0.8; M.play(); return }
    if (headshot) return                                                            // no time to cry out
    victim.eye(p); const d = p.distanceTo(ear); if (d > 34) return
    const o = at(shift(M.order(`death.${voiceOf(victim)}`, 'near', 3), 0.05), p); o.ref = 3.4; o.gain *= 0.8; o.send = 0.35; o.lp = air(d); wall(o, p); M.play()
  })

  // ---- feet ----
  on('footstep', ({ actor, surface, sprinting, crouching, heavy }) => {
    if (heavy) return                                                               // nutcracker.js
    const snow = snowy(actor.position), name = snow ? (sprinting ? 'step.snow.run' : 'step.snow') : `step.${FLOOR[surface] || 'concrete'}`, gait = sprinting ? 1 : crouching ? 0.2 : 0.56; steps++
    if (actor.isPlayer) {
      const o = shift(M.order(name, 'flat', 2.5), 0.06, 1.2); o.gain *= gait * (snow ? 0.39 : 0.36); o.rate *= snow ? 1 : sprinting ? 0.95 : 1.02; o.lp = crouching ? (snow ? 3400 : 2200) : 12000; o.send = 0.06; M.play()
      if (sprinting || steps % 3 === 0) { const g = shift(M.order('gear', 'flat', 1.2), 0.08, 2); g.gain *= sprinting ? 0.62 : 0.26; g.delay = 0.03; M.play() } return
    }
    p.copy(actor.position); p.y += 0.1; const d = p.distanceTo(ear), foe = actor.team !== me()?.team; if (d > (foe ? 27 : 14)) return
    if (foe && d < 20) tuck = Math.max(tuck, 1)                                      // the music makes room for them
    const o = at(shift(M.order(name, foe ? 'near' : 'wide', foe ? 4.4 : 1.4), 0.07, 1.2), p); o.ref = 2.4; o.roll = foe ? 1 : 1.25; o.gain *= gait * (foe ? 1.05 : 0.42); o.rate *= sprinting && !snow ? 0.94 : 1; o.send = snow ? 0.16 : 0.28; if (crouching) o.lp = snow ? 3400 : 2200; wall(o, p.setY(p.y + 0.5), snow ? 2000 : 750, snow ? 0.88 : 0.6); M.play()
    if (sprinting && d < 14) { const g = at(shift(M.order('gear', 'wide', 1), 0.08, 2), p); g.ref = 2; g.roll = 1.3; g.gain *= foe ? 1 : 0.5; g.delay = 0.03; M.play() }
  })
  const body = (actor, name, gain, prio = 3) => { const o = shift(M.order(name, actor.isPlayer ? 'flat' : 'wide', prio), 0.05); o.gain *= gain; if (!actor.isPlayer) { at(o, actor.position); o.ref = 2.4; o.roll = 1.1; if (actor.position.distanceTo(ear) > 26) return null } return M.play() }
  on('jump', ({ actor }) => { body(actor, 'gear', 0.8, 2); body(actor, snowy(actor.position) ? 'step.snow.run' : `step.${FLOOR[actor.groundSurface] || 'concrete'}`, 0.3, 2) })
  on('land', ({ actor, speed = 4, surface }) => { const k = clamp(speed / 9, 0.25, 1.4); body(actor, snowy(actor.position) ? 'land.snow' : `land.${FLOOR[surface] || 'concrete'}`, k * 0.62, 4); if (actor.isPlayer && speed > 12) body(actor, 'hurt.0', 0.5, 5) })
  on('slide', ({ actor }) => { M.choke(-2, 0.05); const v = body(actor, snowy(actor.position) ? 'slide.snow' : actor.groundSurface === 'metal' ? 'slide.metal' : 'slide', 0.6, 4); if (v) v.key = -2 })
  wireCrawl(ctx, on, { desk: () => M, shift, at, ear, snowy, wall, body, floor: (s) => FLOOR[s] || 'concrete' })
  const climbing = wireClimbing(ctx, on, { desk: () => M, body, shift, at, ear, floor: (s) => FLOOR[s] || 'concrete' })

  wireGlass(ctx, on, { desk: () => M, shift, at, ear, air, wall, snowy, SOUND })
  const wooden = wireNutcracker(ctx, on, { desk: () => M, shift, at, ear, air, wall, SOUND })
  const flying = wireLaunchers(ctx, on, { desk: () => M, shift, at, ear, air, wall, SOUND }), weather = wireWeather(ctx, on, { desk: () => M, shift, at, ear, air, wall, SOUND })
  wireVillage(ctx, on, { desk: () => M, at, ear, wall, SOUND })
  const holding = wireHold(ctx, on, { desk: () => M }), nightly = wireNight(ctx, on, { desk: () => M }); wireShipGuns(ctx, on, { desk: () => M, shift, at, ear, wall, air, SOUND, duck: (k) => { duck = Math.min(1.6, duck + k) } })

  // ---- knife and grenades ----
  const swing = (actor) => { if (actor.isPlayer) swungAt = ctx.time.now; body(actor, 'knife', 1, 4) }
  on('melee:swing', ({ actor }) => swing(actor))
  on('melee', ({ actor }) => { if (!actor.isPlayer || ctx.time.now - swungAt > 0.7) swing(actor) })      // the hit itself comes as damage
  on('grenade:pin', ({ actor }) => body(actor, 'pin', actor.isPlayer ? 1 : 1.4, 4))
  on('grenade:throw', ({ actor }) => { if (actor) body(actor, 'toss', 1, 3) })
  on('grenade:bounce', ({ position, speed = 3, surface }) => {
    const snow = snowy(position), o = at(shift(M.order(surface === 'water' ? 'hit.water' : snow ? 'bounce.snow' : surface === 'metal' ? 'bounce.metal' : 'bounce', 'near', 5), 0.06), position); o.ref = 3; o.roll = 0.9; o.gain *= clamp(speed / 7, 0.18, 1.2); o.send = 0.3; if (!snow && (surface === 'dirt' || surface === 'sandbag')) { o.lp = 1300; o.gain *= 0.7 } wall(o, p.copy(position).setY(position.y + 0.15), 1200, 0.7); M.play()
  })

  // ---- blasts ----
  on('explosion', ({ position, radius = 6.5, weaponId }) => {
    const big = weaponId === 'airstrike', n = big ? 'blast' : 'explosion', d = position.distanceTo(ear), wait = d / SOUND, far = smooth(big ? 26 : 14, big ? 95 : 64, d); p.copy(position).setY(position.y + 0.6)
    const o = at(shift(M.order(n, 'wide', 9), 0.05), p); o.ref = big ? 11 : 8; o.roll = 0.85; o.gain *= Math.sqrt(1 - far); o.delay = wait; o.lp = air(d * 0.8); o.send = 0.35; const hid = wall(o, p, 1300, 0.7); if (far < 0.98) M.play()
    if (far < 0.98) { const t = shift(M.order(`${n}.tail`, 'flat', 7), 0.04); t.gain *= Math.sqrt(1 - far) * clamp(14 / (d + 4), 0.25, 1); t.delay = wait + 0.01; M.play() }
    if (far > 0.04) { const t = at(shift(M.order(`${n}.far`, 'wide', 7), 0.05), p); t.ref = 34; t.roll = 0.7; t.gain *= Math.sqrt(far); t.delay = wait; M.play() }
    if (d < 34) { const r = at(shift(M.order('rain', 'wide', 1.5), 0.1), p); r.ref = 6; r.delay = wait + 0.25; r.gain *= big ? 1.3 : 0.9; M.play() }
    if (big && d < 110 && ctx.match?.blast !== 'shipguns') { // glass on top: a ball from the ship breaks as one, a present as paper, bells and small baubles
      const b = balls.findIndex((q) => Math.abs(ctx.time.now - q.t) < 0.4 && Math.hypot(q.x - position.x, q.z - position.z) < 3), ball = b >= 0; if (ball) balls.splice(b, 1)
      const g = at(shift(M.order(ball ? 'glassburst' : 'confetti', 'wide', ball ? 8 : 4), 0.06, 1.5), p); g.ref = ball ? 13 : 11; g.roll = 0.9; g.delay = wait + 0.03; g.send = 0.3; g.lp = air(d * 0.6); if (hid) { g.lp = Math.min(g.lp, 3200); g.gain *= 0.75 } M.play()
    }
    duck = Math.min(1.6, duck + clamp(30 / (d + 6), 0, 1.4))
    const near = 1 - clamp(d / (radius * 1.75), 0, 1)
    if (near > 0.05 && me()?.alive && (!hid || d < radius * 0.7)) { // the ears give up for a moment
      deaf = Math.max(deaf, Math.min(1, near * 1.5)); M.choke(-3, 0.3); const r = M.order('ringing', 'body', 6); r.gain = Math.min(1.1, near * 1.6); r.key = -3; r.delay = wait + 0.03; M.play()
    }
  })
  // Santa. The bells and the wind are steady sounds; where the sleigh is, how it bends in pitch and how far off it sounds is worked out live, below.
  const track = (v, run) => { if (v) { v.track = run; v.rate = 1; place(v, true) } }
  function place(v, first) {
    const r = v.track, x = (t) => SLEIGH.speed * (t - r.let) - SLEIGH.lead, now = ctx.time.now; let s = x(now), dx, dy = r.y - ear.y, dz, d = 0
    for (let i = 0; i < 2; i++) { dx = r.x + r.ux * s - ear.x; dz = r.z + r.uz * s - ear.z; d = Math.hypot(dx, dy, dz); s = x(now - d / SOUND) }                       // you hear it where it was a moment ago
    const away = (dx * r.ux + dz * r.uz) / d * SLEIGH.speed, rate = slow * SOUND / (SOUND + away), T = M.ac.currentTime, P = v.pan
    P.positionX.value = r.x + r.ux * s; P.positionY.value = r.y; P.positionZ.value = r.z + r.uz * s; const cut = Math.min(19000, r.bright * (0.12 + 0.88 * Math.exp(-Math.max(0, d - 18) / 60)))
    if (first) { v.src.playbackRate.value = rate; v.filter.frequency.setValueAtTime(cut, T) } else { v.src.playbackRate.setTargetAtTime(rate, T, 0.03); v.filter.frequency.setTargetAtTime(cut, T, 0.05) }
  }
  on('airstrike:incoming', ({ position, direction, delay = 2, kind, count = 7, gap = 4.5 }) => {
    p.copy(position)
    if (kind === 'shell') { // six glass balls: a far thump at sea, a singing fall, and (with the blast) the end of it
      const now = ctx.time.now; for (let i = balls.length; i--;) if (now > balls[i].t + 1) balls.splice(i, 1); balls.push({ x: p.x, z: p.z, t: now + delay })
      const g = at(shift(M.order('shipgun', 'wide', 3), 0.05), p); g.x += (direction?.x ?? 0.6) * 170; g.z += (direction?.z ?? -0.8) * 170; g.ref = 170; g.delay = 0.05; g.send = 0.3; M.play()
      const o = at(shift(M.order('glassfall', 'near', 7), 0.05, 0), p); o.rate = slow; o.y += 9; o.ref = 16; o.roll = 0.7; o.delay = Math.max(0, delay - 1.0); o.offset = Math.max(0, 1.0 - delay); M.play(); return
    }
    const dx = direction?.x ?? 1, dz = direction?.z ?? 0, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, half = gap * (count - 1) / 2
    const run = { x: p.x - ux * half, y: p.y + SLEIGH.height, z: p.z - uz * half, ux, uz, let: ctx.time.now + delay - SLEIGH.fall, bright: 19000 }
    let o = at(M.order('sleigh.bells', 'wide', 9), run); o.ref = 22; o.roll = 0.85; o.fade = 0.4; o.send = 0.35; track(M.play(), run)
    o = at(M.order('sleigh.wake', 'wide', 6), run); o.ref = 16; o.roll = 1.3; o.fade = 0.4; o.send = 0.2; track(M.play(), { ...run, bright: 9000 })
    o = at(M.order('sleigh.santa', 'wide', 9), run); o.ref = 30; o.roll = 0.6; o.delay = Math.max(0, delay - SLEIGH.fall - 0.95); o.send = 0.45; track(M.play(), run)
    o = at(M.order('sleigh.dust', 'wide', 5), run); o.ref = 24; o.roll = 0.7; o.delay = Math.max(0, delay - SLEIGH.fall + 0.25); o.send = 0.4; track(M.play(), run)
    const b = at(M.order('gifts', 'wide', 6), p); b.y += 12; b.ref = 22; b.roll = 0.8; b.delay = Math.max(0, delay - GIFTS_LAND); b.offset = Math.max(0, GIFTS_LAND - delay); M.play()
  })

  // ---- match ----
  on('streak:used', ({ actor, streak }) => {
    const ours = actor.team === me()?.team; if (streak === 'uav') { M.order(ours ? 'star.good' : 'star.bad', 'ui', 4).delay = 0.1; M.play(); return }
    M.order(ours ? 'call.good' : 'call.bad', 'ui', 3).delay = 0.1; M.play()
  })
  on('match:medal', ({ actor }) => { if (actor !== me() || ctx.time.now - medalT < 1.2) return; medalT = ctx.time.now; const o = M.order('medal', 'ui', 1.5); o.delay = 0.34; M.play() })   // one tiny bell, after the kill has rung
  on('spawn', ({ actor }) => { if (actor.isPlayer) { deaf = 0; if (state === 'playing') { M.order('cloth', 'flat', 3).gain = 1.4; M.play() } } })
  events.on('intro:start', () => { film = true }); events.on('intro:end', () => { film = false; rest = 0.6 })                       // the film brings its own music
  events.on('match:state', (e) => { state = e.state; jobs.length = balls.length = 0; if (!M) return; if (state === 'playing') { M.order('start', 'ui', 8); M.play() } if (state === 'menu' || state === 'countdown') { deaf = 0; M.choke(-3, 0.2) } })

  // ---- the harbour ----
  const thrown = { creak: [rnd(4, 12), 11, 28], clink: [rnd(3, 9), 9, 24], sleighs: [rnd(25, 60), 70, 150], church: [rnd(35, 80), 110, 220], horn: [rnd(60, 120), 130, 260] }
  const MUSICAL = { sleighs: 1, church: 1, clink: 1 }                                // these keep quiet while music plays: they are in other keys
  function ambient(name) {
    const a = Math.random() * 6.283, o = M.order(name, 'wide', name === 'horn' || name === 'church' ? 2 : 0.8); let r = 12, h = 3
    if (name === 'horn') { r = 300; h = 10; o.ref = 300 } else if (name === 'church') { r = 260; h = 25; o.ref = 260 } else if (name === 'sleighs') { r = 140; h = 4; o.ref = 140 } else if (name === 'creak') { r = rnd(9, 24); h = rnd(2, 7); o.ref = 12 } else { r = rnd(8, 22); h = rnd(3, 8); o.ref = 12 }
    let z = Math.sin(a), side = name === 'horn' ? 1 : name === 'church' ? -1 : 0; if (waters?.length && side) { p.set(ear.x, 0, ear.z); toWater(p); const wx = p.x - ear.x, wz = p.z - ear.z, L = Math.hypot(wx, wz) || 1; o.x = ear.x + (side * wx / L + Math.cos(a) * 0.6) * r; o.z = ear.z + (side * wz / L + z * 0.6) * r } else { o.x = ear.x + Math.cos(a) * r; o.z = ear.z + z * r }   // the ship lies at sea, the church stands inland
    o.y = h; o.rate = name === 'church' ? 1 : 1 + rnd(-0.07, 0.07); o.gain = rnd(0.6, 1.05) * (covered ? 0.5 : 1); if (name === 'horn') o.lp = 800; else if (covered) o.lp = 1800; M.play()
  }
  function toWater(v) { let best = 1e9, bx = v.x, by = v.y, bz = v.z; for (const c of waters) { const x = clamp(v.x, c.min.x, c.max.x), z = clamp(v.z, c.min.z, c.max.z), d = (x - v.x) ** 2 + (z - v.z) ** 2; if (d < best) { best = d; bx = x; by = c.max.y; bz = z } } v.set(bx, by, bz) }

  // ---- music ----
  const inFilm = () => film || !!ctx.intro?.playing                                  // the event or the flag, whichever comes
  /** Decided anew every frame from what is going on, so no event can be missed. */
  function music(dt, now) {
    const filming = inFilm(), m = ctx.match; if (filming) rest = 0.6; else if (rest > 0) rest -= dt
    if (state === 'menu' && !filming && rest <= 0) { if (!theme && (theme = M.loop('theme', M.bus.music, { from: 0 }))) theme.level(1, 2.4) } else if (theme) { theme.stop(filming ? 0.4 : 1.4); theme = null }
    // the last minute, or either side within five kills of the end
    const t = m?.timeLeft ?? 1e9, limit = m?.scoreLimit ?? 1e9, need = m?.scores ? limit - Math.max(m.scores.blue || 0, m.scores.red || 0) : 1e9, late = t <= 60, last = m?.lastPoints ?? 5, close = limit > 10 && need <= last // in Hold the points come faster: the match says how many are the last ones
    const fever = m?.night?.heat || 0 // The Long Night: while the King stands, more the weaker he gets
    if (state === 'playing' && !filming && (late || close || fever) && t > 0) {
      if (!rush && LAYERS.every((n) => M.sounds.has(`rush.${n}`))) {                   // all five start on the same sample; when the clock decides, the round ends exactly with the match
        const at0 = now + 0.08, from = late ? (((ROUND - (t - 0.08)) % ROUND) + ROUND) % ROUND : 0; rush = { at: at0 - from, bar: -1, gain: -1, layers: LAYERS.map((n) => M.loop(`rush.${n}`, M.bus.score, { from, at: at0 })) }; M.bus.score.gain.cancelScheduledValues(0); M.bus.score.gain.setValueAtTime(0, now)
      }
      if (rush) {
        const bar = Math.floor((now + 0.05 - rush.at) / RUSH.bar), heat = fever || Math.min(1, Math.max(late ? (60 - t) / 52 : 0, close ? (last - need) / last + 0.12 : 0))
        if (bar !== rush.bar) { rush.bar = bar; const [bells, strings, calm, high, wild] = rush.layers, k = rush.bar < 0 ? 0.05 : 0.7; bells.level(0.8 + 0.2 * heat, k); calm.level(1 - 0.25 * smooth(0.5, 0.7, heat), k); strings.level(0.35 + 0.65 * smooth(0.02, 0.4, heat), k); high.level(smooth(0.22, 0.42, heat), k); wild.level(smooth(0.42, 0.62, heat) * (0.72 + 0.28 * heat), k) }
        tuck = Math.max(0, tuck - dt * 1.2); const g = (1 - 0.5 * Math.min(1, duck)) * (1 - 0.5 * Math.min(1, tuck * 1.6)); if (Math.abs(g - rush.gain) > 0.02) { M.bus.score.gain.setTargetAtTime(g, now, rush.gain < 0 || now - rush.at0 < 2 ? 0.7 : 0.06); if (rush.gain < 0) rush.at0 = now; rush.gain = g }
      }
    } else if (rush) { for (const l of rush.layers) l.stop(0.7); rush = null }
  }

  function update(dt) {
    const cam = ctx.camera, a = me(); if (!a) return
    if (!Number.isFinite(cam.matrixWorld.elements[12] + cam.matrixWorld.elements[0])) return
    ear.setFromMatrixPosition(cam.matrixWorld); const e = cam.matrixWorld.elements; f.set(-e[8], -e[9], -e[10]); up.set(e[4], e[5], e[6]); M.listen(ear, f.x, f.y, f.z, up.x, up.y, up.z)
    const now = M.ac.currentTime
    if (paused !== !!ctx.paused) { paused = !!ctx.paused; if (!paused && rush) { for (const l of rush.layers) l.stop(0.03); rush = null }                                                                      // the clock stood still, the music did not: come in again at the right bar
      M.bus.game.gain.setTargetAtTime(paused ? 0 : 1, now, 0.025) }
    music(dt, now)
    if (quietT > 0) quietT -= dt
    if (paused) return
    slow = 0.55 + 0.45 * clamp(ctx.timeScale, 0, 1)
    for (let i = jobs.length; i--;) if (ctx.time.now >= jobs[i].t) { const j = jobs[i]; jobs.splice(i, 1); if (Array.isArray(j.b)) j.fn(j.a, j.b[0], j.b[1]); else j.fn(j.a, j.b) }
    // beds
    if (!waters) waters = ctx.physics.colliders.filter((c) => c.surface === 'water' && c.aabb).map((c) => c.aabb)
    wind ||= M.loop('wind', M.bus.beds); hum ||= M.loop('hum', M.bus.beds); if (waters.length) water ||= M.loop('water', M.bus.beds, { place: true, ref: 7, roll: 1.1 })
    if ((coverT -= dt) <= 0) { coverT = 0.4; covered = ctx.physics.raycast(ear, UP, 14, 'blocksSight') ? 1 : 0 }
    duck = Math.max(0, duck - dt * 1.6); const bed = (state === 'menu' ? 0.55 : 1) * (1 - 0.55 * Math.min(1, duck)) * (quietT > 0 ? 0.4 : 1)
    wind?.level(bed * (covered ? 0.45 : 1) * (1 + clamp((ear.y - 3) / 14, 0, 0.7)), 0.5); hum?.level(bed, 0.8)
    if (water) { water.level(bed * (covered ? 0.8 : 1), 0.5); p.copy(ear); toWater(p); const P = water.pan; if (Math.abs(p.x - ear.x) + Math.abs(p.z - ear.z) < 0.5) p.z += 0.5; P.positionX.value = p.x; P.positionY.value = Math.min(p.y, ear.y - 0.4); P.positionZ.value = p.z }
    for (const n in thrown) { const t = thrown[n]; if ((t[0] -= dt) < 0) { t[0] = rnd(t[1], t[2]); if (quietT <= 0 && !(MUSICAL[n] && (theme || rush || rest > 0 || inFilm()))) ambient(n) } }
    climbing.update(slow); holding.update(); nightly.update(); flying.update(); wooden.update(); weather.update(dt, { bed, covered })
    // your own body: blood in the ears, a heart that will not slow down
    const life = a.alive ? a.health / a.maxHealth : 1, weak = a.alive && state === 'playing' ? smooth(0.42, 0.08, life) : 0; deaf = Math.max(0, deaf - dt / 2.6)
    if (weak > 0.05 && (beat -= dt) <= 0) { beat = 1.02 - 0.38 * weak; M.order('heartbeat', 'body', 6).gain = 0.35 + 0.65 * weak; M.play() } else if (weak <= 0.05) beat = 0
    const shut = Math.max(weak * 0.72, deaf, weather.shut(), slow < 0.95 ? 0.55 : 0, a.alive || state !== 'playing' ? 0 : 0.6), cut = 20000 * (0.026 ** shut); if (Math.abs(cut - own) > 40) { own = cut; M.dull.frequency.setTargetAtTime(cut, now, deaf > 0.5 ? 0.02 : 0.12) }
    for (const v of M.voices) if (v.track && v.until > now) place(v)                   // the sleigh moves
  }
  return { update, quiet() { quietT = 8 }, start(mixer) { M = mixer; paused = false; own = 0 } }
}
