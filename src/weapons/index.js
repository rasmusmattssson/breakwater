import * as THREE from 'three'
import { WEAPONS, OTHER_WEAPONS } from '../shared/weaponData.js'
import { PROFILE } from '../ai/config.js'
import { statsOf, fitOf } from './parts.js'
import { buildWeaponMesh } from './mesh.js'
import { createView } from './view.js'
import { createGrenades } from './grenades.js'
import { createLaunchers } from './launchers.js'
import { RELOADS, SHELLS, CYCLE, TUNE } from './tuning.js'
import { LIE } from '../core/posture.js'
import { bodyPoint } from '../core/physics.js'

export { buildWeaponMesh }

const V3 = THREE.Vector3, { clamp, lerp, damp } = THREE.MathUtils
const NADE_TIME = { pull: 0.42, throw: 0.62 }, NADE_RELEASE = 0.16
const QUIET = 0.3 // how far a silenced shot is heard, as a part of the normal distance
const KNIFE = { time: 0.66, contact: 0.17, reach: 3.4, cone: 0.75 }

/** The player's weapons: ammunition, firing, recoil, reloads, swaps, grenades and the knife. Drawing is in view.js. */
export default function createWeapons(ctx) {
  const { player, input, events, camera } = ctx, actor = player.actor
  // the numbers of every gun with the parts the player has put on it; weaponData.js holds them for the standard parts
  const stats = {}, ammo = {}
  for (const k in WEAPONS) { stats[k] = statsOf(k); ammo[k] = { mag: stats[k].mag, reserve: stats[k].reserve } }

  // shared with the view
  const st = { id: ctx.loadout.primary, trigger: false, locked: false, equip: 1, holster: 0, reload: null, cycle: -1, melee: 0, nade: null, busy: false, raise: false, lens: stats[ctx.loadout.primary].lens, scoped: false, stats }
  const view = createView(ctx, st), nades = createGrenades(ctx), air = createLaunchers(ctx)
  const cur = { id: st.id, mag: 0, reserve: 0, reloading: false, spread: 0 }

  const prone = () => actor.lying && !actor.prone.busy // down on the elbows
  const settled = (d) => (d.steady ? Math.min(1, Math.max(shots / 16, prone() ? 1 : actor.crouching && player.slide < 0.3 && actor.grounded ? 0.75 : 0)) * d.steady : 0) // a heavy gun lies down: the longer you hold the trigger, or as soon as you crouch
  let cool = 0, held = false, want = 0, heat = 0, shots = 0, sinceShot = 9, emptyWait = 0, dryDone = false, equipRate = 1, next = null, wheelWait = 0, wantReload = 0
  let swayT = 0, swayX = 0, swayY = 0, breath = 1, steady = 0, grenades = OTHER_WEAPONS.frag.count
  let lungeTarget = null, meleeT = 0, meleeDone = true, wasAlive = false

  const fresh = () => { for (const k in stats) { const a = special?.id === k ? special.own.ammo : ammo[k], d = special?.id === k ? special.own.stats : stats[k]; a.mag = d.mag; a.reserve = d.reserve } grenades = OTHER_WEAPONS.frag.count }

  // --- a special weapon out of a supply drop. It takes the first gun's place until it is empty or you die; the menu never knows about it.
  // turn: 'take' while your gun goes down for it, 'back' while the empty one does. If it happens to be a gun you carry, yours waits in `own`.
  let special = null, gift = null, turn = null, spent = 0
  const first = () => special?.id ?? ctx.loadout.primary
  function takeSpecial({ id, mag, reserve }) {
    dropSpecial(); special = { id, own: { stats: stats[id], ammo: ammo[id] } }
    stats[id] = statsOf(id); ammo[id] = { mag: mag ?? stats[id].mag, reserve: reserve ?? stats[id].reserve }; spent = 0
    setGun(id, TUNE[id].equip); events.emit('weapon:special', { actor, weaponId: id })
  }
  /** Puts your own gun's numbers and rounds back in place. Says whether there was anything to put back. */
  function dropSpecial() {
    gift = turn = null; if (!special) return false
    const { id, own } = special; special = null; stats[id] = own.stats; ammo[id] = own.ammo; events.emit('weapon:special', { actor, weaponId: null }); return true
  }

  function setGun(k, time) {
    st.id = k; actor.weaponId = k; st.lens = stats[k].lens; actor.silenced = stats[k].quiet; st.equip = 0; st.holster = 0; equipRate = 1 / time; next = null
    st.cycle = -1; st.locked = ammo[k].mag === 0 && !stats[k].perShell && k !== 'sniper'
    cool = 0; heat = 0; shots = 0; want = 0; cancelReload()
    if (actor.alive) events.emit('weapon:equip', { weaponId: k }) // a class change while dead or in the menu is silent: the spawn that follows announces it
  }
  function cancelReload() { if (st.reload) { st.reload = null; actor.reloading = false; if (ammo[st.id].mag > 0) st.locked = false } } // a loaded gun never keeps its bolt back
  function swapTo(k) { if (!k || k === st.id && !next) return; if (st.nade) return; next = k; cancelReload() }

  // chosen in the menu, needed at the next spawn: everything is built and sent to the graphics card now, so the first frame with it is not slow
  events.on('match:loadout', (l) => { const n = view.built; for (const k of [l.primary, l.secondary]) if (stats[k]) view.prepare(k, fitOf(k, l.parts?.[k])); if (view.built > n) view.warm() })
  events.on('spawn', ({ actor: a }) => { if (a !== actor) return; dropSpecial(); fresh(); st.nade = null; st.melee = 0; meleeDone = true; setGun(ctx.loadout.primary, TUNE[ctx.loadout.primary].first); view.gunOf(ctx.loadout.secondary); wasAlive = true })
  events.on('match:state', ({ state }) => { if (state === 'menu' || state === 'countdown') nades.clear(); if (state === 'menu') gift = null })

  // --- where things are
  const q = new THREE.Quaternion(), v = new V3(), aim = new V3(), org = new V3(), vel = new V3()
  /** Muzzle in the world, matching where the gun appears on screen (the gun is drawn with its own field of view). */
  actor.muzzle = (out = new V3()) => {
    if (st.scoped) return out.set(0, -0.06, -0.9).applyQuaternion(camera.quaternion).add(camera.position)
    view.muzzle(out); const k = Math.tan(camera.fov * Math.PI / 360) / Math.tan(ctx.viewCamera.fov * Math.PI / 360)
    out.x *= k; out.y *= k; return out.applyQuaternion(camera.quaternion).add(camera.position)
  }
  const forward = (out) => out.set(0, 0, -1).applyQuaternion(camera.quaternion)

  // --- accuracy
  function spread() {
    const d = stats[st.id], move = clamp(player.speed / 4.6, 0, 1.5), air = actor.grounded ? 0 : 1, e = player.ads * player.ads * (3 - 2 * player.ads)
    const hip = d.spreadHip * (1 + 0.45 * move + 1.1 * air + 0.75 * heat + 0.35 * player.slide) * (prone() ? 0.6 : actor.crouching && player.slide < 0.3 ? 0.7 : 1)
    const ads = d.spreadAds * (1 + 0.55 * move + 0.9 * heat) * (prone() ? 0.55 : actor.crouching ? 0.75 : 1) + air * 0.012
    return lerp(hip, ads, e) * (1 - settled(d))
  }
  /** Pellet or bullet directions. Pellets are dealt evenly around the cone so no blast is unlucky. */
  function directions(d, f, cone) {
    if (d.pellets === 1) return [cone > 0 ? ctx.combat.spread(f, cone) : f.clone()]
    const up = Math.abs(f.y) > 0.95 ? v.set(1, 0, 0) : v.set(0, 1, 0), x = new V3().crossVectors(f, up).normalize(), y = new V3().crossVectors(x, f), out = [], a0 = Math.random() * 6.283, k = Math.tan(cone)
    for (let i = 0; i < d.pellets; i++) {
      const inner = i < 3, m = inner ? 3 : d.pellets - 3, a = a0 + (inner ? 0.6 : 0) + (i + Math.random() * 0.7) / m * 6.283, r = (inner ? 0.12 + Math.random() * 0.34 : 0.52 + Math.random() * 0.48) * k
      out.push(f.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).normalize())
    }
    return out
  }

  function ejectCase() {
    const s = TUNE[st.id].shell, r = () => 0.85 + Math.random() * 0.3
    const p = view.eject(new V3()), vv = new V3(s[0] * r(), s[1] * r(), -s[2] * r()).applyQuaternion(view.gunQuat)
    events.emit('shell', { position: p, velocity: vv, weaponId: st.id, space: 'view' })
  }

  /** A revolver's six cases, all at once, out of the back of the open cylinder. */
  function spill() {
    const D = view.gun.info.drum; if (!D) return
    for (let i = 0; i < D.count; i++) { const p = view.drum.mouth(i, D, new V3()).applyMatrix4(view.gun.mesh.matrixWorld), r = () => Math.random() - 0.5; events.emit('shell', { position: p, velocity: new V3(r() * 0.35, r() * 0.3, 0.75 + r() * 0.5).applyQuaternion(view.gunQuat), weaponId: st.id, space: 'view' }) }
  }

  /**
   * combat.js and the bots' ears read the shared tables, which hold the standard gun. What parts change is put there for the length of this one call:
   * everything it sets off runs inside it, and nobody else shoots in between.
   */
  function shoot(d, shot) {
    const b = WEAPONS[st.id], ears = PROFILE[st.id], { range, damage } = b, loud = ears?.loud
    b.range = d.range; b.damage = d.damage; if (ears && d.quiet) ears.loud = loud * QUIET
    try { ctx.combat.fire(shot) } finally { b.range = range; b.damage = damage; if (ears) ears.loud = loud }
  }
  function fireOne() {
    const d = stats[st.id], s = ammo[st.id], T = TUNE[st.id]
    s.mag--; sinceShot = 0; dryDone = false; emptyWait = 0
    forward(aim); org.copy(camera.position)
    const dirs = directions(d, aim, spread())
    if (d.launch) { v.set(0, 1, 0).applyQuaternion(camera.quaternion); dirs[0].addScaledVector(v, d.launch.loft).normalize(); air.launch({ shooter: actor, weaponId: st.id, origin: org, dir: dirs[0], muzzle: actor.muzzle(new V3()) }) } // it starts a little above the sights, because it falls
    else shoot(d, { shooter: actor, weaponId: st.id, origin: org, dirs, muzzle: actor.muzzle(new V3()) })
    const P = T.pattern, i = Math.min(P.length - 1, Math.floor(shots)), loop = shots >= P.length ? P[4 + (Math.floor(shots) - 4) % Math.max(1, P.length - 4)] || P[i] : P[i]
    const stance = (prone() ? 0.64 : actor.crouching ? 0.82 : 1) * lerp(1.12, 1, player.ads) * (1 - settled(d)), up = d.recoil[0] * loop[0] * stance * (0.94 + Math.random() * 0.12), side = d.recoil[1] * (loop[1] + (Math.random() - 0.5) * 0.3) * stance
    player.kick(up, -side); player.shake(T.shake * lerp(1, 0.6, player.ads))
    view.shot(loop[0], loop[1])
    shots++; heat = Math.min(1, heat + (d.auto ? 0.16 : 0.5))
    if (CYCLE[st.id]) st.cycle = 0
    else if (T.shell) { ejectCase(); if (s.mag === 0) st.locked = true } // a revolver keeps its cases, a launcher has none
  }

  function startReload() {
    const d = stats[st.id], s = ammo[st.id], empty = s.mag === 0
    st.reload = d.perShell
      ? { shells: true, stage: 'ready', q: 0, dur: SHELLS.ready, empty, first: true, last: false, pump: empty, fed: false, bolted: false }
      : { t: 0, dur: empty ? d.reloadEmpty : d.reload, empty, ev: 0 }
    heat = 0
    events.emit('reload', { actor, weaponId: st.id, phase: 'start', empty })
  }
  const phase = (p) => events.emit('reload', { actor, weaponId: st.id, phase: p, empty: st.reload.empty })
  function endReload() { phase('end'); st.reload = null }

  function runReload(dt) {
    const r = st.reload, d = stats[st.id], s = ammo[st.id]
    if (!r.shells) {
      r.t += dt / r.dur
      const { events: ev, load = 'magin' } = RELOADS[st.id][r.empty ? 'empty' : 'tac'] // load: the moment the rounds count
      while (r.ev < ev.length && r.t >= ev[r.ev][0]) {
        const [, name, k] = ev[r.ev++]; view.thump(...k)
        if (name === load) { const n = Math.min(d.mag - s.mag, s.reserve); s.mag += n; s.reserve -= n; if (!ev.some((e) => e[1] === 'bolt')) st.locked = false }
        if (name === 'bolt') st.locked = false
        if (name === 'eject') spill()
        phase(name)
      }
      if (r.t >= 1) endReload()
      return
    }
    r.q += dt / r.dur
    if (r.stage === 'load') {
      if (!r.fed && r.q >= SHELLS.insertAt) { r.fed = true; s.mag++; s.reserve--; view.thump(0, 0.35, -0.25, 0.5); phase('shell') }
    } else if (r.stage === 'done' && r.pump && !r.bolted && r.q >= 0.34) { r.bolted = true; view.thump(0, 0.3, 0.7, -0.5); phase('bolt') }
    if (r.q < 1) return
    const more = s.mag < d.mag && s.reserve > 0 && !r.stop
    const carry = (r.q - 1) * r.dur
    if (r.stage !== 'done' && more) { r.stage = 'load'; r.dur = r.first && r.empty ? d.reloadEmpty : d.reload; r.first = false; r.fed = false; r.last = s.mag + 1 >= d.mag || s.reserve <= 1; r.q = carry / r.dur } else if (r.stage !== 'done') { r.stage = 'done'; r.dur = r.pump ? SHELLS.pump : SHELLS.done; r.q = carry / r.dur } else endReload()
  }

  // --- grenade in the hand
  function throwFrom(o, vv, power = 1) {
    forward(aim); o.set(-0.09, 0.03, -0.42).applyQuaternion(camera.quaternion)
    const len = o.length(), wall = ctx.physics.raycast(camera.position, v.copy(o).divideScalar(len), len + 0.12, 'blocksMove')
    if (wall) o.multiplyScalar(Math.max(0, wall.distance - 0.12) / len)
    o.add(camera.position); vv.copy(aim).multiplyScalar(17.5 * power); vv.y += 2.6 * power; vv.addScaledVector(actor.velocity, 0.5)
  }
  function runNade(dt, can) {
    const n = st.nade
    if (n.armed) { n.fuse -= dt; if (n.fuse <= 0 && !n.gone) { grenades--; st.nade = null; nades.hidePreview(); forward(aim); ctx.combat.explode({ position: camera.position.clone().addScaledVector(aim, 0.4), attacker: actor, weaponId: 'frag' }); return } }
    if (n.stage === 'pull') {
      n.q += dt / NADE_TIME.pull
      if (!n.armed && n.q > 0.8) { n.armed = true; events.emit('grenade:pin', { actor }); view.thump(0.2, 0.3, 0, 0) }
      if (n.q >= 1) { n.stage = 'hold'; n.q = 0 }
    } else if (n.stage === 'hold') { n.q = Math.min(1, n.q + dt / 0.35); if (!input.down('grenade') || !can) { n.stage = 'throw'; n.q = 0 } } else if (n.stage === 'throw') {
      n.q += dt / NADE_TIME.throw
      if (!n.gone && n.q >= NADE_RELEASE) { n.gone = true; grenades--; throwFrom(org, vel); nades.throwGrenade({ owner: actor, origin: org, velocity: vel, fuse: n.fuse }); player.kick(-0.008, 0) }
      if (n.q >= 1) st.nade = null
    }
    if (st.nade && (n.stage === 'hold' || (n.stage === 'pull' && n.q > 0.7))) { throwFrom(org, vel); nades.preview(org, vel, clamp(1 - n.fuse / OTHER_WEAPONS.frag.fuse, 0, 1) ** 1.5) } else nades.hidePreview()
  }

  // --- knife
  function findVictim(reach, cone) {
    let best = null, bs = 1e9; forward(aim)
    for (const a of ctx.actors.list) {
      if (!a.alive || a.team === actor.team) continue
      bodyPoint(a, actor.position, v).sub(actor.position); const dy = a.position.y - actor.position.y; v.y = 0; const dist = v.length()
      if (dist > (actor.lying ? Math.min(reach, 1.5) : reach) || Math.abs(dy) > 1.6) continue // from the ground there is no lunge
      const yaw = Math.atan2(-v.x, -v.z) - actor.yaw, off = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)))
      if (dist > 0.7 && off > cone) continue
      a.eye(vel); if (!ctx.physics.lineClear(camera.position, vel, 'blocksBullets')) { vel.y -= 0.5; if (!ctx.physics.lineClear(camera.position, vel, 'blocksBullets')) continue }
      const score = dist + off * 2; if (score < bs) { bs = score; best = a }
    }
    return best
  }
  function startMelee() { st.melee = 1; meleeT = 0; meleeDone = false; cancelReload(); lungeTarget = findVictim(KNIFE.reach, KNIFE.cone); events.emit('melee:swing', { actor }) }
  function runMelee(dt) {
    meleeT += dt; st.melee = Math.max(0, 1 - meleeT / KNIFE.time)
    const t = lungeTarget
    if (t && t.alive && meleeT < KNIFE.contact + 0.03) {
      bodyPoint(t, actor.position, v).sub(actor.position); v.y = 0; const dist = v.length()
      if (dist > 0.01) {
        const turn = Math.atan2(-v.x, -v.z) - actor.yaw; actor.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-14 * dt))
        const sp = clamp((dist - 1.05) / Math.max(0.04, KNIFE.contact - meleeT + 0.02), 0, 13); v.multiplyScalar(sp / dist)
        if (sp > 0.5 && !actor.lying) { actor.velocity.x = v.x; actor.velocity.z = v.z }
      }
    }
    if (!meleeDone && meleeT >= KNIFE.contact) {
      meleeDone = true
      const k = OTHER_WEAPONS.knife, a = (t && t.alive && bodyPoint(t, actor.position, v).setY(actor.position.y).distanceTo(actor.position) < k.range + 0.35 && t) || findVictim(k.range, KNIFE.cone)
      if (a) { forward(aim); const point = a.eye(new V3()); point.y -= 0.35; if (a.lying) bodyPoint(a, actor.position, point); ctx.combat.damage(a, k.damage, { attacker: actor, weaponId: 'knife', part: 'torso', point, dir: aim.clone(), distance: a.position.distanceTo(actor.position) }); player.shake(0.18); view.thump(0, 0, 0.8, 0) }
      else { forward(aim); actor.eye(v); const w = ctx.physics.raycast(v, aim, k.range, 'blocksMove'); if (w?.surface === 'glass') ctx.combat.breakGlassAlong(v, w.point.addScaledVector(aim, 0.15), { shooter: actor, weaponId: 'knife' }) }
      events.emit('melee', { actor, hit: !!a })
    }
  }

  // --- each frame
  const w = {
    buildWeaponMesh, live: nades.live, view, grenadeGravity: nades.gravity,
    get grenades() { return grenades }, set grenades(n) { grenades = n },
    get current() { return cur }, get scoped() { return st.scoped }, get breath() { return breath }, get cooking() { return st.nade?.armed ? st.nade.fuse : 0 },
    ammo, state: st,
    /** The numbers of the gun in hand with its parts, and those of every gun. Read these instead of WEAPONS for what the player holds. */
    get stats() { return stats[st.id] }, statsOf: (id) => stats[id],
    setLoadout(l) {
      if (l.primary && WEAPONS[l.primary]) ctx.loadout.primary = l.primary
      if (l.secondary && WEAPONS[l.secondary]) ctx.loadout.secondary = l.secondary
      ctx.loadout.own = !!l.own; ctx.loadout.parts = {}
      const { primary, secondary } = ctx.loadout; let changed = dropSpecial()
      for (const k of [primary, secondary]) {
        const fit = (ctx.loadout.parts[k] = fitOf(k, l.parts?.[k])), old = stats[k].fit
        if (Object.keys(fit).every((p) => fit[p] === old[p])) continue
        stats[k] = statsOf(k, fit); ammo[k].mag = stats[k].mag; ammo[k].reserve = stats[k].reserve; if (st.id === k) changed = true
      }
      view.gunOf(primary); view.gunOf(secondary)
      if (st.id !== primary && st.id !== secondary) { fresh(); setGun(primary, TUNE[primary].equip) } else if (changed) setGun(st.id, TUNE[st.id].equip) // the same gun with other parts
    },
    /**
     * A special weapon from a supply drop: your gun goes down, this one comes up, and it stays until it is empty or you die. Then your own gun comes back
     * with the rounds it had. The other gun can be drawn meanwhile. Any id in WEAPONS will do; mag and reserve are its own unless you say otherwise.
     * With a grenade in the hand or hands on a ladder it waits for them. False when nobody is there to take it. Announced as 'weapon:special'
     * { actor, weaponId }, with weaponId null when it is gone.
     */
    giveSpecial(id, { mag, reserve } = {}) {
      if (!WEAPONS[id] || !actor.alive) return false
      gift = { id, mag, reserve }; const n = view.built; view.prepare(id, fitOf(id)); if (view.built > n) view.warm()
      return true
    },
    /** Id of the special weapon you have, or null. */
    get special() { return special?.id ?? null },
    refill: fresh, throwGrenade: nades.throwGrenade,
    /**
     * Snowballs and rockets, for the player and for bots alike (launchers.js): launch({ shooter, weaponId, origin, dir, muzzle }) fires one, arc(weaponId, from, target, out)
     * gives the direction that lands on a target, slowOf(actor) is the share of speed snow has left somebody (1 = all of it), flying is what is in the air.
     */
    launch: air.launch, arc: air.arc, slowOf: air.slowOf, flying: air.live,
    viewMuzzle: (out = new V3()) => view.muzzle(out),
    update(dt) {
      nades.update(dt); air.update(dt)
      if (!actor.alive) {
        if (wasAlive) { // whatever the hands were doing stops; a cooked grenade falls
          wasAlive = false
          if (st.nade?.armed && !st.nade.gone) { grenades--; forward(aim); nades.throwGrenade({ owner: actor, origin: org.copy(camera.position).addScaledVector(aim, 0.2), velocity: vel.copy(aim).multiplyScalar(1.5), fuse: Math.max(0.3, st.nade.fuse) }) }
          st.nade = null; st.melee = 0; meleeDone = true; next = null; st.holster = 0; cancelReload(); nades.hidePreview(); st.trigger = false; held = false; gift = turn = null
        }
        player.ads = 0; st.scoped = false; sync(); return
      }
      const can = player.canAct && input.active && !(player.handsBusy > 0.05)
      let d = stats[st.id], s = ammo[st.id]
      sinceShot += dt; cool -= dt; if (!held) cool = Math.max(0, cool)
      wheelWait -= dt; wantReload -= dt; if (can && input.pressed('reload')) wantReload = 0.35; want = Math.max(0, want - dt)
      heat = Math.max(0, heat - dt * (sinceShot > 0.12 ? 3.2 : 0.4)); if (sinceShot > 60 / d.rpm + 0.09) shots = Math.max(0, shots - dt * 28)
      st.equip = Math.min(1, st.equip + dt * equipRate)

      // pump or bolt stroke after a shot
      const C = CYCLE[st.id]
      if (C && st.cycle >= 0) {
        const was = st.cycle; st.cycle += dt * d.rpm / 60
        const cross = (k) => was < k && st.cycle >= k
        if (cross(C.open)) events.emit('weapon:cycle', { weaponId: st.id, phase: 'open' })
        if (cross(lerp(C.open, C.back, 0.75))) { ejectCase(); view.thump(0, 0.2, 0.5, -0.3) }
        if (cross(C.hold)) events.emit('weapon:cycle', { weaponId: st.id, phase: 'close' })
        if (cross(C.close)) view.thump(0, 0.1, -0.5, 0.3)
        if (st.cycle >= 1) st.cycle = -1
      }

      // swapping
      if (can && !st.nade && st.melee <= 0 && gift && !turn) { turn = 'take'; next = gift.id; cancelReload() }
      if (special && !turn && !s.mag && !s.reserve && st.id === special.id && st.cycle < 0 && st.melee <= 0 && !st.nade) { if ((spent += dt) > 0.3 && can) { turn = 'back'; next = ctx.loadout.primary } } else spent = 0
      if (special && !turn && !gift && !next && st.id !== special.id && !ammo[special.id].mag && !ammo[special.id].reserve) dropSpecial() // put away empty: your own gun is there when you want it
      if (can && !st.nade && st.melee <= 0 && !turn) {
        const primary = first(), { secondary } = ctx.loadout, now = next || st.id
        if (input.pressed('weapon1')) swapTo(primary); else if (input.pressed('weapon2')) swapTo(secondary)
        else if (input.pressed('swap') || (input.wheel && wheelWait <= 0)) { if (input.wheel) wheelWait = 0.2; swapTo(now === primary ? secondary : primary) }
      }
      if (next) {
        st.holster += dt / TUNE[st.id].holster
        if (st.holster >= 1 && turn) {
          if (turn === 'take') takeSpecial(gift); else { dropSpecial(); setGun(ctx.loadout.primary, TUNE[ctx.loadout.primary].equip) }
          d = stats[st.id]; s = ammo[st.id]
        } else if (st.holster >= 1) { if (next === st.id) { st.holster = 0; next = null } else { setGun(next, TUNE[next].equip); d = stats[st.id]; s = ammo[st.id] } }
      } else st.holster = 0
      const ready = st.equip > 0.72 && !next

      // grenade and knife
      if (can && ready && !st.nade && st.melee <= 0) {
        if (input.pressed('grenade') && grenades > 0) { cancelReload(); st.nade = { stage: 'pull', q: 0, armed: false, gone: false, fuse: OTHER_WEAPONS.frag.fuse } } else if (input.pressed('melee')) startMelee()
      }
      if (st.nade) runNade(dt, can)
      if (st.melee > 0) runMelee(dt)
      const free = ready && !st.nade && st.melee <= 0

      // reload
      if (st.reload?.shells && can && s.mag > 0 && !st.reload.stop && (input.pressed('fire') || input.pressed('ads'))) { // a loaded shell can be fired at any time
        if (input.pressed('fire')) want = 0.8
        if (st.reload.pump && !st.reload.bolted) { st.reload.stop = true; if (st.reload.stage !== 'done') { st.reload.stage = 'done'; st.reload.q = 0; st.reload.dur = SHELLS.pump } } else { endReload(); cool = Math.max(cool, 0.13) }
      }
      if (can && free && !st.reload && st.cycle < 0 && s.reserve > 0 && s.mag < d.mag) {
        emptyWait = s.mag === 0 && cool <= 0 ? emptyWait + dt : 0
        if (wantReload > 0 || emptyWait > 0.16) { wantReload = 0; startReload() }
      }
      if (st.reload) runReload(dt)

      // aim
      const wantAds = can && input.down('ads') && free && !st.reload
      player.ads = clamp(player.ads + (wantAds ? dt / d.adsTime : -dt / (d.adsTime * 0.8)), 0, 1)
      player.adsFov = d.adsFov; player.moveScale = lerp(d.move, actor.lying ? d.move * LIE.aim : d.moveAds, player.ads) * air.slowOf(actor)

      // trigger
      const down = can && input.down('fire')
      if (can && input.pressed('fire')) want = Math.max(want, d.auto ? 0.12 : 0.16)
      const able = can && free && !st.reload && player.sprintAmount < 0.35 && view.tucked < 0.3, pull = d.auto ? down || want > 0 : want > 0
      st.trigger = down
      if (able && pull) {
        if (s.mag > 0) {
          let n = 0
          while (cool <= 0 && s.mag > 0 && n++ < 4) { fireOne(); cool += 60 / d.rpm; want = 0; if (!d.auto) break }
        } else if (cool <= 0 && !dryDone && (input.pressed('fire') || down || want > 0)) { dryDone = true; want = 0; events.emit('weapon:dry', { weaponId: st.id }); view.thump(0, 0, 0.1, -0.12) }
      }
      if (!down) dryDone = false
      held = d.auto && able && down && s.mag > 0
      player.blockSprint = down || want > 0 || (can && input.down('ads')) || !!st.reload || !!st.nade || st.melee > 0
      st.busy = !!st.nade || st.melee > 0
      st.raise = down || want > 0 || (can && input.down('ads')) // the gun is needed at once

      if (can && input.pressed('sprint') && WEAPONS[st.id].scope && !d.scope) input.dropAim() // player.js leaves this to us when the gun's own scope is off
      // scope sway moves the real aim; holding sprint steadies it for a few seconds
      if (d.scope && player.ads > 0.5) {
        const hold = can && input.down('sprint') && breath > 0 && steady >= 0
        if (hold) { breath = Math.max(0, breath - dt / 4.5); if (breath === 0) steady = -1.6 } else { breath = Math.min(1, breath + dt / 3.5); if (steady < 0) steady = Math.min(0, steady + dt) }
        swayT += dt * (hold ? 0.25 : steady < 0 ? 1.7 : 1)
        swayAmp = damp(swayAmp, (hold ? 0.05 : steady < 0 ? 1.8 : 1) * (prone() ? 0.3 : actor.crouching ? 0.6 : 1) * (1 + player.speed * 0.27) * player.ads, 5, dt)
        const st1 = player.bobAmount * player.ads * (hold ? 0.3 : 1), cr = prone() ? actor.prone.go * 0.0011 : 0, n = actor.prone.phase * Math.PI // each step, and each pull of a crawl, is felt in the sight; it calms as soon as you stop
        const x = (Math.sin(swayT * 0.83) + 0.45 * Math.sin(swayT * 1.71 + 1.3)) * 0.0021 * swayAmp + Math.cos(player.bob) * 0.0034 * st1 + Math.cos(n) * cr, y = (Math.sin(swayT * 1.27 + 0.6) + 0.4 * Math.sin(swayT * 0.61)) * 0.0018 * swayAmp + Math.sin(player.bob * 2) * 0.0020 * st1 + Math.sin(2 * n) * cr * 0.7
        actor.yaw += x - swayX; actor.pitch = clamp(actor.pitch + y - swayY, -1.5, 1.5); swayX = x; swayY = y
      } else { breath = Math.min(1, breath + dt / 3.5); swayAmp = 0; if (swayX || swayY) { actor.yaw -= swayX; actor.pitch -= swayY; swayX = swayY = 0 } steady = 0 }

      sync(); view.update(dt)
    },
  }
  let swayAmp = 0
  function sync() { const s = ammo[st.id]; st.rounds = s.mag; st.spare = s.reserve; cur.id = st.id; cur.mag = s.mag; cur.reserve = s.reserve; cur.reloading = actor.reloading = !!st.reload; cur.spread = actor.alive ? spread() : 0 }

  actor.weaponId = st.id; sync(); view.gunOf(ctx.loadout.secondary); view.update(1 / 60); view.warm()
  // build the rest while the menu is up, so changing class never stalls
  const rest = Object.keys(stats); const idle = () => { const k = rest.shift(); if (!k) { view.warm(); return } view.gunOf(k); setTimeout(idle, 60) }
  setTimeout(idle, 400)
  return w
}
