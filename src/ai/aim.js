import * as THREE from 'three'
import { WEAPONS, OTHER_WEAPONS } from '../shared/weaponData.js'
import { rand, chance, clamp, wrap, gauss } from './config.js'
import { active, profileOf } from './senses.js'
import { bodyPoint } from '../core/physics.js'
import { LIE } from '../core/posture.js'

// The bot's hands: a view that turns with limited speed and overshoots a little, an aim error that
// wanders and settles, recoil, bursts, magazines, reloads and the knife. Every bullet leaves from
// actor.eye() along actor.forward(); the target only decides where the view is pulled.

const Q = new THREE.Vector3(), E = new THREE.Vector3(), F = new THREE.Vector3(), AT = new THREE.Vector3(), DIR = new THREE.Vector3(), LAG = 0.17
const SAFE = 10.5 // metres: nearer than this nobody fires a rocket, at a person or at a wall (it reaches 7.5 m)

export function createAim(ctx) {
  const { events, physics } = ctx

  function updateView(b, dt, now) {
    const a = b.a, S = b.S, c = b.target
    let yaw = b.look.yaw, pitch = b.look.pitch, rate = 0, pull = b.look.fast ? 0.9 : 0.55, top = b.look.fast ? 0.9 : 0.6
    b.aimed = false
    if (b.nade) { yaw = b.nade.yaw; pitch = b.nade.pitch; pull = 0.9; top = 0.9 }
    else if (c && active(c, now) && !b.backTurned) {
      if (b.aimAt !== c.e) { b.aimAt = c.e; b.onT = now; b.goHead = chance(S.head); b.steady = 0; b.ex = gauss(); b.ey = gauss() }
      a.eye(E)
      const age = Math.min(now - c.t, 0.3), k = age - LAG * (1 - S.track)
      const up = c.headOnly || b.goHead, far = c.lie ? (up ? 0.09 : 0.42) : 0, x = c.pos.x + c.vel.x * k + c.sx * far, z = c.pos.z + c.vel.z * k + c.cz * far // whoever lies: his back is behind his head
      const h = c.lie ? (up ? 0.38 : 0.2 + c.rise) : c.crouch ? (c.headOnly || b.goHead ? 1.08 : 0.74) : (c.headOnly || b.goHead ? 1.6 : 1.17)
      const dx = x - E.x, dz = z - E.z, dy = c.pos.y + h - E.y, flat = Math.hypot(dx, dz) || 0.01, d = Math.hypot(flat, dy)
      yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(dy, flat)
      if (b.w.launch) { // it flies: aim where they will be by then, and as much higher as it drops. A rocket goes for the ground at their feet
        const low = b.w.launch.blast ? 0.25 : Math.min(h, 1.15); let t = ctx.weapons.arc(a.weaponId, E, AT.set(x, c.pos.y + low, z), DIR)
        if (t) { const lead = Math.min(1.1, t) * (0.35 + 0.65 * S.track); t = ctx.weapons.arc(a.weaponId, E, AT.set(x + c.vel.x * lead, c.pos.y + low, z + c.vel.z * lead), DIR) }
        if (t) { yaw = Math.atan2(-DIR.x, -DIR.z); pitch = Math.asin(clamp(DIR.y, -1, 1)) }
      }
      const rx = c.vel.x * S.track - a.velocity.x, rz = c.vel.z * S.track - a.velocity.z
      rate = clamp((dz * rx - dx * rz) / (flat * flat), -4, 4)
      const spin = Math.abs((dz * c.vel.x - dx * c.vel.z) / (flat * flat)), speed = Math.hypot(a.velocity.x, a.velocity.z)
      // aim error: a wandering offset whose size depends on the situation
      let s = S.aim + S.aim0 * Math.exp(-(now - b.onT) / S.settle)
      s *= (1 + 0.45 * Math.min(1.3, speed / 4.6) + (a.grounded ? 0 : 0.8)) * (1 + Math.min(1.2, spin * (1.5 - S.track))) * (1 + 0.8 * b.flinch + 0.35 * b.suppress)
      s *= 1.3 - 0.3 * b.adsT
      s *= b.hand * (b.soft ? 2.1 : 1) * (a.lying ? 0.76 : a.crouching ? 0.88 : 1) * (1 + Math.min(0.6, d / 110))
      if (c.e.isPlayer && now - b.onT < S.mercy) s += 0.05 * (1 - (now - b.onT) / S.mercy)
      if (b.w.scope) s *= 0.72 - 0.2 * b.adsT // a scope and a held breath
      const t = 0.24, q = Math.sqrt(2 * dt / t)
      b.ex += -b.ex * dt / t + q * gauss(); b.ey += -b.ey * dt / t + q * gauss()
      b.sigma = s; b.aimD = d
      // how far the view is from where the bot means to aim, in metres at the target
      b.offX = Math.abs(wrap(a.yaw - yaw)) * d; b.offY = Math.abs(a.pitch - pitch) * d
      yaw += b.ex * s; pitch += b.ey * s * 0.62
      b.aimed = true; pull = top = 1
    } else b.aimAt = null
    const n = Math.ceil(dt / 0.009), h = dt / n, G = S.gain * pull, T = S.turn * top, D = Math.min(1, h * S.damp)
    for (let i = 0; i < n; i++) {
      b.vy += (clamp(wrap(yaw - a.yaw) * G + rate, -T, T) - b.vy) * D
      b.vp += (clamp((pitch - a.pitch) * G, -T, T) - b.vp) * D
      a.yaw += b.vy * h; a.pitch = clamp(a.pitch + b.vp * h, -1.45, 1.45)
    }
    if (a.lying) a.pitch = clamp(a.pitch, LIE.down, LIE.up) // from the ground nobody looks straight up
    b.flinch *= Math.exp(-dt * 4); b.suppress *= Math.exp(-dt * 0.9)
  }

  function startReload(b) {
    const a = b.a, w = b.w
    if (b.reloadT > 0 || b.mag >= w.mag || b.nade || (special(b) && b.kit.spare <= 0)) return
    b.empty = b.mag === 0; b.reloadT = b.empty ? w.reloadEmpty : w.reload; a.reloading = true; b.burst = 0
    events.emit('reload', { actor: a, weaponId: a.weaponId, phase: 'start', empty: b.empty })
  }
  /** Is the gun out of the present in the hands (orders.js: arm)? */
  const special = (b) => !!b.kit && b.a.weaponId === b.kit.id
  /** A full magazine. For the gun out of a present only as long as there is something left. */
  const fill = (b) => { if (!special(b)) return b.w.mag; const n = Math.min(b.w.mag - b.mag, b.kit.spare); b.kit.spare -= n; return b.mag + n }
  function swap(b, id, now) {
    const k = b.kit; if (b.reloadT > 0) endReload(b)
    if (b.a.weaponId === k.id) { k.mag = b.mag; b.mag = k.ownMag } else { k.ownMag = b.mag; b.mag = k.mag }
    b.a.weaponId = id; b.w = WEAPONS[id]; b.prof = profileOf(id); b.adsT = 0; b.burst = b.steady = 0; b.a.ads = false; b.pauseT = now + 0.75; b.swapAt = now + 1.4
  }
  /** Which of the two guns: the special one, unless somebody is too near for a rocket or too far for a snowball. Empty: it is dropped and the own one stays. */
  function hands(b, now) {
    const k = b.kit, c = b.target, has = special(b), left = has ? b.mag + k.spare : k.mag + k.spare
    if (left <= 0) { if (b.cool <= 0) { if (has) swap(b, k.own, now); b.a.ownGun = null; b.kit = null; b.emptied = now } return }
    if (now < (b.swapAt || 0) || b.nade || b.meleeT > 0) return
    const d = c && active(c, now) ? Math.hypot(c.pos.x - b.a.position.x, c.pos.z - b.a.position.z) : -1, rocket = k.id === 'firework', far = profileOf(k.id).fire
    if (has && d >= 0 && (rocket ? d < SAFE : d > far + 4)) return swap(b, k.own, now)
    if (!has && (d < 0 ? now - (b.aimedAt || -9) > 1.5 : rocket ? d > SAFE + 4 && d < far : d < far - 3)) return swap(b, k.id, now)
  }
  function endReload(b) { b.reloadT = 0; b.a.reloading = false; events.emit('reload', { actor: b.a, weaponId: b.a.weaponId, phase: 'end', empty: b.empty }) }

  /**
   * Somebody just went behind something thin. For the moment a bot still remembers them (active() in senses.js, 0.7 s) it may fire on at the place where it
   * LAST SAW them, if its gun gets through what is in between. Decided once each time somebody goes out of sight. The aim runs on for up to 0.3 s with the speed it saw (updateView). What it only heard or was told does not count.
   */
  function fireOn(b, c, now) {
    if (c.src !== 3 || c.t === b.onAt) return c.src === 3 && b.on
    b.onAt = c.t; b.on = false
    if (!chance(0.2 + b.S.tactics * 0.55)) return false
    b.a.eye(E); F.set(c.pos.x, c.pos.y + (c.lie ? 0.25 : c.crouch ? 0.74 : 1.17), c.pos.z).sub(E); const d = F.length(), way = physics.bullet(E, F.divideScalar(d), d, b.w.pierce ?? 6)
    if (way.box || way.keep < 0.35) return false
    for (let i = 0; i < way.n; i++) if (way.layers[i].box.skin > 1) b.on = true // nothing in between: they are simply gone
    return b.on
  }

  function updateGun(b, dt, now) {
    if (b.kit) { if (b.aimed) b.aimedAt = now; hands(b, now) }
    const a = b.a, w = b.w, p = b.prof, S = b.S, c = b.target, d = b.aimD
    b.cool = Math.max(b.cool - dt, -dt)
    b.sprintOut = a.sprinting ? 0.2 : Math.max(0, b.sprintOut - dt)
    const sees = c && c.vis && b.aimed && active(c, now), live = sees || (c && b.aimed && active(c, now) && !w.launch && fireOn(b, c, now))
    if (b.reloadT > 0) {
      b.reloadT -= dt
      if (w.perShell && sees && b.mag > 1 && d < p.fire) endReload(b) // stop loading shells when someone shows up
      else if (b.reloadT <= 0) {
        if (w.perShell) { b.mag++; if (b.mag < w.mag) b.reloadT += w.reload; else endReload(b) } else { b.mag = fill(b); endReload(b) }
      }
    }
    const ready = b.reloadT <= 0 && !b.nade && b.meleeT <= 0 && !a.sprinting && !(a.lying && a.prone.busy) // on the way down or up the hands hold the body
    const wantAds = ready && b.slideT <= 0 && ((b.aimed && d > p.ads) || (!b.aimed && b.preAim) || (w.scope && b.aimed && d > 6))
    b.adsT = clamp(b.adsT + (wantAds ? dt : -dt) / w.adsTime, 0, 1); a.ads = b.adsT > 0.6

    // knife
    b.meleeCool -= dt
    if (b.meleeT > 0) { b.meleeT -= dt; if (b.meleeT <= 0) strike(b, c) ; return }
    if (sees && !a.lying && b.meleeCool <= 0 && reach(a, c.e) < 1.75 && b.offX < 0.7 && now - b.onT > 0.15) { b.meleeT = S.melee * rand(0.85, 1.2); b.meleeCool = 1.3; if (b.reloadT > 0) endReload(b); return }

    if (b.mag <= 0) { startReload(b); return }
    if (!live || !ready || b.sprintOut > 0 || d > p.fire || now < b.pauseT) { if (!live) b.burst = 0; b.steady = 0; return }
    if (unfair(c.e, a, now)) return
    // is the view about on target? Sloppier hands shoot earlier.
    const slack = w.scope ? 0.16 + d * S.sloppy * 0.22 : 0.26 + d * S.sloppy + (w.launch ? (w.launch.blast ? 0.7 : 0.15) : 0)
    if (w.launch?.blast && d < SAFE) return
    const on = b.offX < slack + (w.pellets > 1 ? 0.25 : 0) && b.offY < 0.45 + d * S.sloppy
    if (w.scope) { if (d > 7 && b.adsT < 1) return; b.steady = on ? b.steady + dt : Math.max(0, b.steady - dt * 2); if (b.steady < b.hold && d > 7) return }
    else if (!on && !(b.burst > 0 && b.offX < slack * 2.2)) return
    if (b.cool > 0) return
    if (b.burst <= 0) {
      const r = p.bursts.find((q) => d < q[0]) || p.bursts[p.bursts.length - 1]
      b.burst = Math.round(rand(r[1], r[2])); b.gap = rand(r[3], r[4]) * S.pause * (b.soft ? 2.2 : 1)
    }
    for (let k = 0; b.cool <= 0 && b.mag > 0 && k < 3; k++) if (!shoot(b, now, d)) return
  }

  /** Nobody gets shot from behind the moment they come back. */
  function unfair(e, a, now) {
    if (now - e.spawnedAt > 3.2 || now - e.lastShotAt < 1) return false
    e.forward(F); const dx = a.position.x - e.position.x, dz = a.position.z - e.position.z
    return F.x * dx + F.z * dz < 0.7 * Math.hypot(dx, dz)
  }

  function shoot(b, now, d) {
    const a = b.a, w = b.w, S = b.S
    a.eye(E); a.forward(F)
    if (w.launch) return launch(b, now)
    const m = ctx.combat.raycastActors(E, F, d + 3, a)
    if (m && m.actor.team === a.team) { b.friendAt = now; b.pauseT = now + 0.08; return false }
    const near = physics.bullet(E, F, 2.2, w.pierce ?? 6)
    if (near.box && near.end < d - 0.6) { b.wallAt = now; b.pauseT = now + 0.06; return false }
    const spread = (w.spreadHip + (w.spreadAds - w.spreadHip) * b.adsT) * (1 + Math.min(1, Math.hypot(a.velocity.x, a.velocity.z) / 6.7) * 0.25)
    const dirs = []
    for (let i = 0; i < w.pellets; i++) dirs.push(ctx.combat.spread(F, spread))
    b.mag--; b.burst--; b.shots++; b.cool += w.auto ? 60 / w.rpm : Math.max(60 / w.rpm, 0.17); b.steady = 0; b.hold = rand(0.1, 0.34) * S.pause
    ctx.combat.fire({ shooter: a, weaponId: a.weaponId, origin: a.eye(), dirs, muzzle: a.muzzle() })
    const k = (1 - S.recoil) * rand(0.8, 1.2) * (a.lying ? 0.64 : 1); a.pitch = clamp(a.pitch + w.recoil[0] * k, -1.45, 1.45); a.yaw += (Math.random() - 0.5) * 2 * w.recoil[1] * k
    if (b.burst <= 0) b.pauseT = now + b.gap
    return true
  }

  /** A snowball or a rocket (weapons/launchers.js). They fly past one's own people, but not through walls. */
  function launch(b, now) {
    const a = b.a, w = b.w, S = b.S, dir = ctx.combat.spread(F, w.spreadHip * 0.5 + (w.spreadAds - w.spreadHip * 0.5) * b.adsT)
    if (physics.raycast(E, dir, w.launch.blast ? SAFE : 2.2, 'blocksBullets')) { b.wallAt = now; b.pauseT = now + 0.12; return false }
    if (w.launch.blast) for (const e of ctx.actors.list) { // nobody of the others may be on the way either, or run into it: it would burst too near
      if (!e.alive || e.team === a.team) continue
      const x = e.position.x - E.x, y = e.position.y + (e.lying ? 0.3 : 1) - E.y, z = e.position.z - E.z, t = x * dir.x + y * dir.y + z * dir.z
      if (t > 0 && t < SAFE + 1.5 && Math.hypot(x - dir.x * t, y - dir.y * t, z - dir.z * t) < 2) { b.pauseT = now + 0.15; return false }
    }
    b.mag--; b.burst--; b.shots++; b.cool += Math.max(60 / w.rpm, 0.17); if (b.kit) b.kit.fired++
    ctx.weapons.launch({ shooter: a, weaponId: a.weaponId, origin: a.eye(), dir, muzzle: a.muzzle() })
    const k = (1 - S.recoil) * rand(0.8, 1.2); a.pitch = clamp(a.pitch + w.recoil[0] * k, -1.45, 1.45); a.yaw += (Math.random() - 0.5) * 2 * w.recoil[1] * k
    if (b.burst <= 0) b.pauseT = now + b.gap
    return true
  }

  /** How far the knife has to reach: to the nearest part of whoever lies. */
  const reach = (a, e) => (e.lying ? Math.hypot(bodyPoint(e, a.position, Q).x - a.position.x, Q.z - a.position.z, e.position.y - a.position.y) : a.position.distanceTo(e.position))
  function strike(b, c) {
    const a = b.a, K = OTHER_WEAPONS.knife
    let hit = false
    if (c && c.e.alive && !a.lying && reach(a, c.e) < K.range + 0.15) {
      a.forward(F); bodyPoint(c.e, a.position, Q); const dx = Q.x - a.position.x, dz = Q.z - a.position.z, l = Math.hypot(dx, dz) || 1
      if ((F.x * dx + F.z * dz) / l > 0.6 * Math.hypot(F.x, F.z)) {
        hit = true
        ctx.combat.damage(c.e, K.damage, { attacker: a, weaponId: 'knife', part: 'torso', point: c.e.lying ? Q.clone() : c.e.eye().setY(c.e.position.y + 1.2), dir: new THREE.Vector3(dx / l, 0, dz / l), distance: l })
      }
    }
    events.emit('melee', { actor: a, hit })
  }
  return { updateView, updateGun, startReload }
}
