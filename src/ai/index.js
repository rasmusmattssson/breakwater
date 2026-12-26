import { WEAPONS } from '../shared/weaponData.js'
import { SKILL, PROFILE, TEMPER, rand } from './config.js'
import { createTacMap } from './tacmap.js'
import { createSquad } from './squad.js'
import { createSenses, newContact, resetContact, active } from './senses.js'
import { createAim } from './aim.js'
import { createMove } from './move.js'
import { createGrenades } from './grenades.js'
import { createDecisions } from './brain.js'
import { createPlaces } from './places.js'
import { createOrders } from './orders.js'
import { createNutcrackers } from './nutcracker.js'
import { createScouts } from './scout.js'
import { bodyOf } from '../core/physics.js'

// Drives every bot. Per frame and bot: senses (staggered), decisions (a few per second),
// then view, trigger and legs. Path searches run in small slices shared by all bots.
const PATH_BUDGET = 420 // graph nodes opened per frame, over all bots
const MAX_THINKS = 3

export default function createAI(ctx) {
  const tac = createTacMap(ctx)
  const squads = { blue: createSquad(ctx, tac, 'blue'), red: createSquad(ctx, tac, 'red') }
  const brains = new Map()
  const senses = createSenses(ctx, tac, squads, brains)
  const aim = createAim(ctx), move = createMove(ctx, tac), grenades = createGrenades(ctx, tac, brains)
  const places = createPlaces(ctx, tac), orders = createOrders(ctx, tac, places, squads)
  const nuts = createNutcrackers(ctx, tac, places, senses, brains), scouts = createScouts(ctx, tac, places)
  const decide = createDecisions(ctx, tac, brains, move, aim, grenades, places, orders, scouts); nuts.link(decide.pickTarget, decide.look)
  const skill = () => SKILL[ctx.match?.config?.difficulty] || SKILL.regular
  const skillOf = (a) => (a.kind === 'nutcracker' ? nuts.skill(skill()) : skill())
  let turn = 0, order = []

  function add(a) {
    const enemy = a.team === 'blue' ? squads.red : squads.blue
    if (a.alive) enemy.respawned(a); else enemy.died(a)
    for (const b of brains.values()) if (b.team !== a.team && !b.contactOf(a)) { const c = newContact(a); b.contacts.push(c); b.map.set(a, c) }
    if (!a.isBot || brains.has(a)) return
    const map = new Map()
    const b = {
      a, team: a.team, sq: squads[a.team], S: skill(), w: WEAPONS[a.weaponId], prof: PROFILE[a.weaponId], map, contacts: [], contactOf: (e) => map.get(e),
      look: { yaw: 0, pitch: 0, fast: false, at: 0, c: null }, path: [], req: tac.newRequest(), traffic: [],
      // temper: differs from bot to bot and stays for the whole match
      aggr: rand(0.15, 1), patience: rand(0.1, 0.9), reflex: rand(0.85, 1.2), hand: rand(0.86, 1.18), side: 1, edge: 1, lane: 0, stuckAll: 0, shots: 0,
    }
    for (const e of ctx.actors.list) if (e.team !== a.team) { const c = newContact(e); b.contacts.push(c); map.set(e, c) }
    brains.set(a, b); b.sq.bots.push(b); reset(b)
  }
  function remove(a) {
    const b = brains.get(a)
    if (b) { b.sq.dropTraffic(b.traffic, 1); tac.cancel(b.req); b.sq.bots.splice(b.sq.bots.indexOf(b), 1); brains.delete(a) }
    for (const o of brains.values()) if (o.map.delete(a)) o.contacts = o.contacts.filter((c) => c.e !== a)
    squads.blue.forget(a); squads.red.forget(a)
  }
  /** Fresh start at every spawn. The match has set the weapon by now. */
  function reset(b) {
    const a = b.a, now = ctx.time.now
    Object.assign(b, {
      S: skillOf(a), w: WEAPONS[a.weaponId] || WEAPONS.ar, prof: PROFILE[a.weaponId] || PROFILE.ar,
      target: null, seen: 0, soft: false, mode: 'go', until: 0, from: null, spot: -1, stand: false, goal: -1, goalKind: 'hunt', goalAt: -99, goalFor: 10, reqAt: -99,
      vy: 0, vp: 0, ex: 0, ey: 0, flinch: 0, suppress: 0, aimed: false, aimAt: null, aimWas: null, onT: 0, goHead: false, aimD: 99, offX: 9, offY: 9, sigma: 0,
      reloadT: 0, cool: 0, burst: 0, gap: 0, pauseT: 0, adsT: 0, sprintOut: 0, steady: 0, hold: 0.2, meleeT: 0, meleeCool: 0, empty: false, shotsAt: 0,
      legs: 'stand', pi: 0, pt: 0, followAt: 0, arrived: true, lost: false, repath: false, dx: 0, dz: 0, sx: 0, sz: 0, sp: 1, strafeT: 0, strafing: false, wish: 0,
      sprint: false, slow: 1, crouch: false, lie: false, mayLie: 0, lieAgain: 0, lieSince: 0, lieFor: 0, upWait: 0, creep: false, preAim: false, backTurned: false, slideT: 0, slideAt: -99, slX: 0, slZ: 0, jumpAt: -99, stepDist: 0, pullTo: -1, back: -1, backAt: -9, node: tac.nearest(a.position.x, a.position.y, a.position.z), off: false, gridAt: 0,
      stT: 0, stWish: 0, stX: a.position.x, stZ: a.position.z, stuckN: 0, pressed: 0, passAt: 0, wallAt: -99, friendAt: -99, hurtAt: -99, shotAt: -99, heardAt: -99,
      thinkAt: now + rand(0, 0.25), wake: false, shareAt: now + rand(0, 0.5), sweepAt: now + rand(0, 0.1), scanAt: 0, glanceAt: now + rand(1, 3), glanceT: 0,
      fightAt: 0, peekFor: 99, onAt: -1, on: false, coverTry: 0, hideMin: 0, nade: null, nades: 1, nadeAt: now + rand(3, 8), fled: null, noticeG: null, noticeAt: 0,
    })
    b.mag = b.w.mag; b.coverHp = (TEMPER.coverHp[0] + TEMPER.coverHp[1] * (1 - b.aggr)) * (0.5 + b.S.tactics * 0.6); b.healTo = 62 + b.patience * 30
    b.look.yaw = a.yaw; b.look.pitch = 0; b.look.c = null; b.look.at = 0
    b.path.length = 0; b.sq.dropTraffic(b.traffic, 1); tac.cancel(b.req)
    for (const c of b.contacts) resetContact(c)
    b.lane = b.sq.pickLane(b); orders.enlist(b); const { eye, height } = bodyOf(a).stand; a.eyeHeight = eye; a.height = height
    if (a.kind === 'nutcracker') nuts.reset(b); else nuts.release(b)
    if (a.kind === 'scout') scouts.reset(b); else scouts.release(b)
  }

  ctx.events.on('actor:add', ({ actor }) => add(actor))
  ctx.events.on('actor:remove', ({ actor }) => remove(actor))
  ctx.events.on('spawn', ({ actor }) => {
    if (actor.isBot && !brains.has(actor)) add(actor)
    ;(actor.team === 'blue' ? squads.red : squads.blue).respawned(actor)
    const b = brains.get(actor); if (b) reset(b)
  })
  ctx.events.on('kill', ({ victim, attacker }) => {
    ;(victim.team === 'blue' ? squads.red : squads.blue).died(victim)
    const sq = squads[victim.team]; sq.casualty(victim.position.x, victim.position.z, 0.8); if (attacker && attacker !== victim) sq.casualty(attacker.position.x, attacker.position.z, 0.8)
    const b = brains.get(victim); if (b) { sq.dropTraffic(b.traffic, 1); tac.cancel(b.req); b.goal = b.spot = -1; b.reloadT = 0; victim.reloading = victim.ads = victim.sprinting = false; b.nade = null; b.mode = 'dead'; b.target = null }
  })
  ctx.events.on('match:state', ({ state }) => {
    grenades.clear()
    if (state !== 'playing') return
    for (const s of Object.values(squads)) { s.danger.fill(0); s.nadeAt = ctx.time.now + 12 }
    for (const b of brains.values()) { b.S = skillOf(b.a); b.thinkAt = ctx.time.now + rand(0, 0.35) }
  })
  for (const a of ctx.actors.list) add(a)

  function uav(now) {
    for (const [team, s] of Object.entries(squads)) {
      if (!((ctx.match.uavUntil?.[team] || 0) > now) || now < (s.uavAt || 0)) continue
      s.uavAt = now + 2
      for (const e of ctx.actors.list) if (e.team !== team && e.alive) s.report(e, e.position.x + rand(-1, 1), e.position.y, e.position.z + rand(-1, 1), 0, 0, 1.5, now, null)
    }
  }

  function update(dt) {
    if (!brains.size || dt <= 0) return
    const now = ctx.time.now, playing = ctx.match.state === 'playing'
    if (playing) {
      grenades.watch(); uav(now); squads.blue.update(dt, now); squads.red.update(dt, now); orders.update(now)
      if (ctx.match.kinds?.ON.nutcracker) nuts.heavy.step(60)
      if (ctx.match.kinds?.ON.scout) scouts.step(4)
      tac.pump(PATH_BUDGET, now)
      for (const s of Object.values(squads)) { s.engaged.clear(); for (const b of s.bots) if (b.a.alive && b.target?.vis) s.engaged.set(b.target.e, (s.engaged.get(b.target.e) || 0) + 1) }
    }
    decide.load.floods = 0
    // start with a different bot every frame, so that neither team always shoots first
    if (order.length !== brains.size) order = [...brains.values()]
    let i = turn++ % order.length, thinks = 0
    for (let k = 0; k < order.length; k++, i = (i + 1) % order.length) {
      const b = order[i], a = b.a
      if (!brains.has(a)) { order.length = 0; break }
      if (!a.alive) continue
      if (playing) {
        senses.perceive(b, now)
        if (b.target && !(b.target.e.alive && active(b.target, now))) { if (b.target.e.alive) b.aimWas = b.target.e; b.target = null; b.wake = true }
        if ((now >= b.thinkAt || (b.wake && now > b.thinkAt - 0.17)) && thinks < MAX_THINKS) { thinks++; if (b.big) nuts.think(b, now); else { if (b.mode === 'dead' || (b.mode === 'go' && b.goal < 0)) decide.advance(b, now); decide.think(b, now) } }
        if (!a.alive) continue
        if (b.big) nuts.ways(b, now); else { decide.paths(b, now); decide.look(b, now) }
        aim.updateView(b, dt, now); if (b.big) nuts.gun(b, dt, now); else if (b.scout) scouts.drive(b, now)
        aim.updateGun(b, dt, now); grenades.update(b, dt)
        if (!a.alive) continue
      } else { b.target = null; b.aimed = false; b.nade = null; aim.updateView(b, dt, now); a.ads = false }
      if (b.big) nuts.move(b, dt, now, !playing); else move.update(b, dt, now, !playing)
    }
  }

  return { update, brains, squads, tac, grenades, places, orders, nuts, scouts, stats: tac.lanes.length + ' lanes, ' + tac.spots.length + ' spots, ' + tac.G + ' cells' }
}
