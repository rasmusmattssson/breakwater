import * as THREE from 'three'
import { DIRS, CELL } from './tacmap.js'
import { TEMPER, rand, chance, clamp, wrap, gauss } from './config.js'
import { active, trust } from './senses.js'
import { postureOfGame } from '../core/posture.js'

// Decisions. A bot is always in one mode:
//   go      travel to a goal picked from the team's picture of where enemies are, or to the place the team wants to hold (orders.js)
//   fight   an enemy is in sight: strafe, close in, back off, duck
//   cover   run to a hiding place      hide   heal or reload there      peek   step out again
//   hold    stand and watch an angle   chase  go after someone who got away
//   flank   take another way round     evade  run from a grenade
// Thinking happens a few times per second per bot; legs, view and trigger run every frame.

const E = new THREE.Vector3(), T = new THREE.Vector3(), Dv = new THREE.Vector3()
const _path = []

const CLIMBS = { over: 0.5, flex: 0.16, rush: 0.07 } // how often a new goal is the top of a container or a ladder

export function createDecisions(ctx, tac, brains, move, aim, grenades, places, orders, scouts) {
  const { X, Y, Z } = tac, { physics } = ctx
  const load = { floods: 0 } // heavy searches this frame
  const dist = (b, p) => Math.hypot(p.x - b.a.position.x, p.z - b.a.position.z)
  const here = (b) => { const p = b.a.position; const n = tac.nodeAt(p.x, p.y, p.z, 0.6); return n >= 0 ? n : b.node >= 0 ? b.node : tac.nearest(p.x, p.y, p.z) }

  function setMode(b, m, dur = 99, now = ctx.time.now) { tac.cancel(b.req); b.mode = m; b.modeAt = now; b.until = now + dur; b.crouch = b.lie = false; b.mayLie = 0; b.preAim = false; b.backTurned = false; b.sprint = false; b.slow = 1 }

  // --- lying down ----------------------------------------------------------------
  // As a person would: with a long view and nobody near. A marksman in his place, somebody who guards one, somebody caught in the open by a shot from far away.
  const posture = postureOfGame(ctx), NEAR = 17, L1 = new THREE.Vector3(), L2 = new THREE.Vector3()
  /** Somebody could come through right here, or the walls stand close: no place to lie. */
  function doorway(p) {
    for (let i = 0; i < 4; i++) { // four lines through the spot: a wall close by on both ends of one of them
      const x = Math.sin(i * Math.PI / 4), z = Math.cos(i * Math.PI / 4); L1.set(p.x, p.y + 0.9, p.z)
      if (physics.raycast(L1, L2.set(x, 0, z), 1.25, 'blocksMove') && physics.raycast(L1, L2.set(-x, 0, -z), 1.25, 'blocksMove')) return true
    }
    return false
  }
  function lieDown(b, now, c = null) {
    const a = b.a, p = a.position
    if (a.lying) { if (a.prone.goal) b.lie = true; return b.lie }
    if (now < b.lieAgain || !a.grounded || b.hop || a.climb || b.nade || b.meleeT > 0 || a.sprinting || a.crouching && b.slideT > 0 || now - b.a.spawnedAt < 4) return false
    b.lieAgain = now + 0.7
    for (const k of b.contacts) if (k.e.alive && k.src && now - k.t < 6 && dist(b, k.pos) < NEAR) return false
    let low = 0; for (const o of b.sq.bots) if (o.a.lying) low++; if (low > 1) return false
    if (doorway(p)) return false
    E.set(p.x, p.y + 0.37, p.z)
    if (c) { if (Math.abs(wrap(Math.atan2(p.x - c.pos.x, p.z - c.pos.z) - a.yaw)) > 0.5 || !physics.lineClear(E, T.copy(c.pos).setY(c.pos.y + (c.lie ? 0.35 : c.crouch ? 0.9 : 1.3)), 'blocksSight')) return false }
    else if (physics.raycast(E, Dv.set(-Math.sin(a.yaw), 0.02, -Math.cos(a.yaw)), 14, 'blocksSight')) return false // nothing to be seen from down there
    if (!posture.down(a)) return false
    b.lie = true; b.lieSince = now; b.lieFor = rand(9, 19); b.crouch = false; return true
  }
  /** Called with every thought. Time to get up: long enough, somebody comes near, or there is a way to go. */
  function lying(b, c, vis, now) {
    const a = b.a, th = vis ? c : threatOf(b, now, 4), d = th ? dist(b, th.pos) : 99
    if (b.mayLie > 0 && !a.lying && b.mode === 'hold' && now - b.modeAt > 0.45 && now >= b.lieAgain) { b.mayLie--; if (lieDown(b, now, vis ? c : null)) b.mayLie = 0 }
    if (!b.lie || a.prone.busy) return
    if (vis ? d < 9 && (b.mag === 0 || b.offX > 2) : d < 12 || now - b.lieSince > b.lieFor) b.lie = false
    if (b.legs === 'path' && !b.arrived && (!b.creep || b.path.length - b.pi > 7)) b.lie = false
  }

  // --- target ------------------------------------------------------------------
  function pickTarget(b, now) {
    const a = b.a, S = b.S
    let best = null, bs = -99, soft = false, seen = 0
    for (const c of b.contacts) {
      if (!c.e.alive || !active(c, now) || (b.scout && scouts.spares(b, c, now))) continue
      if (c.vis) seen++
      const d = dist(b, c.pos)
      let s = 3 - d / 18 + (c.vis ? 1.5 : 0) + (c === b.target ? 0.9 : 0) + (d < 6 ? 1.5 : 0) + Math.min(1, c.dealt / 100) * 1.2
      if (now - c.hurtMeAt < 1.5) s += 1
      const n = (b.sq.engaged.get(c.e) || 0) - (c === b.target && c.vis ? 1 : 0)
      s -= n * (c.e.isPlayer ? 1.3 : 0.8)
      if (c.e.kind === 'nutcracker') s -= d > 16 ? 1.2 : 0.4 // whoever shoots back sooner comes first
      if (s > bs) { bs = s; best = c; soft = c.e.isPlayer && n >= S.focus && d > 7 && now - c.hurtMeAt > 1.5 }
    }
    b.seen = seen; b.soft = soft
    if (best !== b.target) { b.target = best; b.steady = 0; b.burst = 0; if (best && !best.vis) b.burst = 0 }
  }
  /** The best remembered threat that is not in sight. */
  function threatOf(b, now, maxAge = 7) {
    let best = null, bs = 0
    for (const c of b.contacts) { if (!c.e.alive || !c.src || now - c.t > maxAge) continue; const s = trust(c, now) / (8 + dist(b, c.pos)) * (now - c.hurtMeAt < 3 ? 2.5 : 1); if (s > bs) { bs = s; best = c } }
    return best
  }

  // --- moves ---------------------------------------------------------------------
  function goTo(b, node, opt = {}) {
    const r = b.req; r.from = here(b); r.to = node; r.cells = b.sq.cost; r.lane = opt.lane ?? -1; r.laneCost = 0.7
    if (opt.avoid) { r.ax = opt.avoid.x; r.az = opt.avoid.z; r.ar = opt.avoid.r; r.aw = opt.avoid.w } else r.aw = 0
    b.reqAt = ctx.time.now; tac.request(r)
  }
  function tryCover(b, c, now, reach = 12) {
    if (load.floods >= 3) { b.wake = true; return false }
    load.floods++
    b.coverTry = now + 0.9
    T.copy(c.pos).setY(c.pos.y + (c.lie ? 0.45 : c.crouch ? 1.1 : 1.6))
    const r = tac.findCover(here(b), T, reach, (n) => { let s = 0; for (const o of b.sq.bots) if (o !== b && o.a.alive && o.spot >= 0 && Math.abs(X[o.spot] - X[n]) + Math.abs(Z[o.spot] - Z[n]) < 1.7) s += 6; return s }, _path)
    if (!r) return false
    let len = 0; for (let i = 1; i < _path.length; i++) len += Math.hypot(X[_path[i]] - X[_path[i - 1]], Z[_path[i]] - Z[_path[i - 1]])
    setMode(b, 'cover', 4, now); b.spot = r.node; b.stand = r.stand; b.from = c
    move.setPath(b, _path, false)
    b.sprint = len > 3.5; b.backTurned = b.sprint && (b.reloadT > 0 || b.mag < 3 || len > 5)
    b.coverLen = len
    return true
  }
  function hide(b, now) {
    const c = b.from
    setMode(b, 'hide', rand(5, 8), now); move.stop(b)
    b.crouch = !b.stand; b.hideMin = now + rand(0.35, 1.1) * (1.3 - b.aggr * 0.5)
    if (b.mag < b.w.mag * 0.75) aim.startReload(b)
    b.look.at = 0; b.look.c = c
  }
  function peek(b, c, now) {
    if (load.floods >= 2) { b.wake = true; return false }
    load.floods++
    T.copy(c.pos).setY(c.pos.y + (c.lie ? 0.4 : 1.3))
    if (tac.findPeek(here(b), T, 5, _path) < 0) return false
    setMode(b, 'peek', 3.5, now); move.setPath(b, _path, false); b.preAim = true; b.look.c = c; b.from = c; b.slow = 0.9
    return true
  }
  /** Holding a place means staying there: whoever runs too far from it is let go. */
  function tied(b, c) {
    if (b.gun) return true
    const o = b.order; if (!o) return false
    const n = tac.nearest(c.pos.x, c.pos.y, c.pos.z), me = o.p.far[here(b)], it = n >= 0 ? o.p.far[n] : 99
    return me < 20 ? it > (o.job === 'guard' ? 13 : 11) + b.aggr * 7 : it > me && dist(b, c.pos) > 9 + b.aggr * 6 // on the way there: only what stands in the way
  }
  function stay(b, c, now) { hold(b, rand(0.5, 1.5), now); b.look.c = c; b.preAim = true }
  function chase(b, c, now) {
    if (tied(b, c)) return stay(b, c, now)
    const n = tac.nearest(c.pos.x + c.vel.x * 0.8, c.pos.y, c.pos.z + c.vel.z * 0.8); if (n < 0) return
    setMode(b, 'chase', 6.5, now); b.from = c; goTo(b, n)
  }
  function flank(b, c, now) {
    if (tied(b, c)) return stay(b, c, now)
    const n = tac.nearest(c.pos.x, c.pos.y, c.pos.z), p = b.a.position, d = dist(b, c.pos); if (n < 0) return
    setMode(b, 'flank', 10, now); b.from = c
    goTo(b, n, { avoid: { x: p.x + (c.pos.x - p.x) * 0.52, z: p.z + (c.pos.z - p.z) * 0.52, r: Math.min(16, d * 0.44), w: 4 } })
  }
  function hold(b, dur, now) {
    const low = b.lie && b.a.lying, over = b.prof.role === 'over'; setMode(b, 'hold', dur, now); move.stop(b); b.lie = low; b.creep = false
    if (!low && dur > 2.4 && !b.gun && chance(b.scout ? 0.65 : over && b.goalKind === 'held' ? 0.5 : b.order?.job === 'guard' ? 0.2 : over ? 0.15 : 0.05)) b.mayLie = 3 // three looks at the place, then never mind
     b.crouch = chance(b.prof.role === 'over' ? 0.6 : 0.25); b.preAim = b.prof.role === 'over' || chance(0.5); b.look.at = 0 }

  // --- goals ---------------------------------------------------------------------
  const claimed = (b, n, r) => { let k = 0; for (const o of b.sq.bots) if (o !== b && o.a.alive && o.goal >= 0 && Math.abs(Y[o.goal] - Y[n]) < 2) { const d = Math.hypot(X[o.goal] - X[n], Z[o.goal] - Z[n]); if (d < r) k += 1 - d / r } return k }
  function set(b, n, kind, dur, now, opt) { b.goal = n; b.goalKind = kind; b.goalAt = now; b.goalFor = dur; goTo(b, n, opt); return true }
  /** The best of a few points taken from a list. */
  function some(list, tries, score) { let best = -1, bs = -1e9; for (let i = 0; i < tries && list.length; i++) { const n = list[Math.floor(Math.random() * list.length)], v = score(n) + Math.random() * 0.4; if (v > bs) { bs = v; best = n } } return best }

  /** A place with several ways in: one that costs no great detour, that no team mate has chosen and where nobody is believed to wait. */
  function wayIn(b, p, me) {
    const d = p.far[me], at = b.a.position; let best = -2, bs = -1e9
    for (const g of p.gates) {
      const round = Math.hypot(X[g] - at.x, Z[g] - at.z) + Math.abs(Y[g] - at.y) * 1.5 + p.far[g] - d; if (round > 14 + 8 * b.S.tactics) continue
      let mates = 0; for (const o of b.sq.bots) if (o !== b && o.a.alive && o.order?.gate === g) mates++
      const v = -round * 0.035 - mates * 0.6 - b.sq.around(tac.cellOf[g]) * 0.5 - b.sq.danger[tac.cellOf[g]] * 0.4 + (p.lines.includes(g) ? 0.45 : 0) + Math.random() * 0.6; if (v > bs) { bs = v; best = g }
    }
    return best
  }
  /** Goals of a bot with an order: to the way in, inside, a guard's post or a lookout over the place. */
  function orderGoal(b, now) {
    const o = b.order, p = o.p, me = here(b), over = b.prof.role === 'over', far = p.far[me], within = ctx.match.hold.at(b.a.position)?.id === p.id
    o.fresh = false; b.lane = tac.laneOf[tac.cellOf[p.mid]]
    const watch = () => some(p.watch, 12, (n) => n.k * 0.35 - Math.hypot(X[n.n] - b.a.position.x, Z[n.n] - b.a.position.z) * 0.02 - claimed(b, n.n, 7) * 2)
    if (o.job === 'take') {
      if (!within) {
        if (o.lost) o.gate = -2 // we are losing it: straight in
        else if (o.gate === -1) o.gate = far > 20 && chance(b.S.ways) ? wayIn(b, p, me) : -2
        if (o.gate >= 0) { if (Math.hypot(X[o.gate] - b.a.position.x, Z[o.gate] - b.a.position.z) > 3.5) return set(b, o.gate, 'gate', 25, now); o.gate = -2 }
        if (over && !o.lost && chance(0.45)) { const w = watch(); if (w !== -1) return set(b, w.n, 'vantage', 25, now) }
      }
      return set(b, some(p.nooks, 7, (n) => -claimed(b, n, 4) * 2 - (within ? 0 : p.far[n] * 0.05)), 'inside', 25, now)
    }
    const r = Math.random()
    if (r < (over ? 0.7 : 0.2)) { const w = watch(); if (w !== -1) return set(b, w.n, 'vantage', 25, now) }
    if (r < 0.62 && p.posts.length) return set(b, some(p.posts, 10, (n) => -claimed(b, n, 8) * 2 - p.far[n] * 0.02), 'post', 25, now)
    return set(b, some(p.nooks, 7, (n) => -claimed(b, n, 5) * 2), 'inside', 25, now)
  }
  /** A high place near the way, from which one sees where enemies are believed to be. */
  function lookout(b, now) {
    const p = b.a.position; let best = null, bs = 0.2
    for (const g of places.lookouts) {
      const d = Math.hypot(g.x - p.x, g.z - p.z); if (d > 30) continue
      let guests = 0; for (const o of b.sq.bots) if (o !== b && o.a.alive && o.goal >= 0 && Math.hypot(X[o.goal] - g.x, Z[o.goal] - g.z) < 5 && Math.abs(Y[o.goal] - g.y) < 1.5) guests++
      if (guests >= g.guests) continue
      let v = 0; for (let k = 0; k < 8; k++) for (let t = 8; t < g.sight[k]; t += CELL) { const c = tac.cellAt(g.x + Math.sin(k * Math.PI / 4) * t, g.z + Math.cos(k * Math.PI / 4) * t); if (c >= 0) v += b.sq.total[c] }
      const s = Math.min(1.5, v) + g.view * 0.02 - d * 0.03 + (g.ladder ? 0.25 : 0) + Math.random() * 0.7; if (s > bs) { bs = s; best = g }
    }
    if (!best) return false
    b.perchAt = now + rand(14, 26); return set(b, best.best[Math.floor(Math.random() * best.best.length)], 'vantage', 30, now)
  }

  function chooseGoal(b, now) {
    const sq = b.sq, a = b.a, p = a.position, over = b.prof.role === 'over', rush = b.prof.role === 'rush'
    if (b.gun) { b.gun.fresh = false; if (b.order) b.order.fresh = false; return set(b, b.gun.n, 'gun', 30, now) }
    if (b.errand) { b.errand.fresh = false; return set(b, b.errand.n, 'errand', 30, now) }
    if (b.order && orders.active()) return orderGoal(b, now)
    if (b.scout) { const n = scouts.pick(b); if (n >= 0) return set(b, n, 'vantage', 40, now) }
    if (now > (b.perchAt || 0)) { b.perchAt = now + rand(5, 9); if (chance(CLIMBS[b.prof.role] ?? 0.1) && lookout(b, now)) return }
    let bestN = -1, bs = -99, kind = 'hunt'
    const claims = (x, z, r) => { let k = 0; for (const o of sq.bots) if (o !== b && o.a.alive && o.goal >= 0) { const d = Math.hypot(X[o.goal] - x, Z[o.goal] - z); if (d < r) k += 1 - d / r } return k }
    if (over) {
      kind = 'vantage'
      const home = ctx.world.spawns[b.team][0].position, away = ctx.world.spawns[b.team === 'blue' ? 'red' : 'blue'][0].position, span = home.distanceTo(away) || 1
      for (let i = 0; i < 40; i++) {
        const s = Math.floor(Math.random() * tac.spots.length), n = tac.spots[s], d = Math.hypot(X[n] - p.x, Z[n] - p.z)
        const prog = ((X[n] - home.x) * (away.x - home.x) + (Z[n] - home.z) * (away.z - home.z)) / (span * span)
        if (prog > 0.66 || d < 4 || tac.spotMax[s] < 16) continue
        let v = 0
        for (let k = 0; k < DIRS; k += 1) { const L = tac.sight[s * DIRS + k]; if (L < 12) continue; for (let t = 10; t < L; t += CELL) { const c = tac.cellAt(X[n] + tac.DX[k] * t, Z[n] + tac.DZ[k] * t); if (c >= 0) v += sq.total[c] } }
        const sc = Math.min(3, v * 1.3) + tac.spotMax[s] * 0.012 + (tac.cover[n] ? 0.4 : 0) - d * 0.022 - claims(X[n], Z[n], 9) * 1.2 - sq.danger[tac.cellOf[n]] * 0.5 + Math.random() * 0.5
        if (sc > bs) { bs = sc; bestN = n }
      }
    }
    if (bestN < 0) {
      kind = 'hunt'
      const you = ctx.actors.player, pal = you && you.alive && you.team === b.team && sq.bots.find((o) => o.a.alive && o.prof.role !== 'over') === b ? you : null
      let friends = 0; for (const o of ctx.actors.list) if (o !== a && o.alive && o.team === a.team && o.position.distanceTo(p) < 22) friends++
      for (let c = 0; c < tac.G; c++) {
        const n = tac.cellNode[c]; if (n < 0) continue
        const v = sq.around(c), d = Math.hypot(X[n] - p.x, Z[n] - p.z)
        if (d < 6 && v < 0.5) continue
        let s = Math.min(2.6, v * 2.4) - (v < 0.08 ? 1.3 - v * 16 : 0) - d * (rush ? 0.018 : 0.024) - (tac.laneOf[c] !== b.lane ? 0.4 : 0) - sq.danger[c] * 0.25 * b.S.tactics + Math.random() * 0.45
        if (s <= bs) continue
        s -= claims(X[n], Z[n], 11) * 0.75
        if (pal) { const q = Math.hypot(X[n] - pal.position.x, Z[n] - pal.position.z); if (q < 18) s += 0.55 }
        if (!friends && b.S.tactics > 0.4) { let near = 99; for (const o of sq.bots) if (o !== b && o.a.alive) near = Math.min(near, Math.hypot(X[n] - o.a.position.x, Z[n] - o.a.position.z)); if (near < 20) s += 0.35 }
        if (s > bs) { bs = s; bestN = n }
      }
    }
    if (bestN < 0) bestN = tac.nearest(...ctx.nav.randomPoint().toArray())
    b.goal = bestN; b.goalKind = kind; b.goalAt = now; b.goalFor = rand(9, 15)
    goTo(b, bestN, { lane: b.lane })
  }
  function advance(b, now) { setMode(b, 'go', 99, now); b.spot = -1; chooseGoal(b, now); b.sprint = true }

  // --- fights --------------------------------------------------------------------
  function enterFight(b, c, now) {
    const a = b.a, d = dist(b, c.pos), S = b.S, was = a.sprinting
    b.fightAt = now; b.strafeT = 0; b.peekFor = b.mode === 'peek' ? rand(1, 2.6) : 99
    const smart = 0.3 + S.tactics * 0.65
    const want = a.health < b.coverHp || b.reloadT > 0.6 || (b.mag < 4 && b.w.mag > 8) || (b.seen > 1 && chance(0.5 * S.tactics)) || (d > b.prof.fire && chance(0.6))
    if (want && d > 4 && now >= b.coverTry && chance(smart) && tryCover(b, c, now)) return
    const low = b.lie && a.lying && d > 9
    setMode(b, 'fight', 99, now); b.legs = 'strafe'; b.sx = b.sz = 0; b.lie = low
    if (was && d < 15 && d > 4 && chance(0.12 + 0.2 * b.aggr * S.strafe)) move.slide(b, now)
  }
  function strafe(b, c, now) {
    const a = b.a, S = b.S, p = b.prof, d = dist(b, c.pos), under = d < 0.05 // straight above or below, on the same ladder: no direction to it, so the way the soldier faces
    const tx = under ? -Math.sin(a.yaw) : (c.pos.x - a.position.x) / d, tz = under ? -Math.cos(a.yaw) : (c.pos.z - a.position.z) / d
    b.strafeT = now + rand(0.28, 0.95) * (1.45 - 0.45 * S.strafe)
    if (a.lying) { // flat on the ground: it stays and shoots, and now and then it pulls itself a little to the side
      b.strafeT = now + rand(0.6, 1.4); const l = chance(0.22) ? (chance(0.5) ? 1 : -1) : 0; b.crouch = false; b.sp = 1; b.sx = -tz * l; b.sz = tx * l; return
    }
    let r = d > p.far ? 1 : d < p.near ? -0.8 : chance(p.push * (0.35 + b.aggr * 0.4)) ? 0.7 : 0
    if (b.reloadT > 0 || b.mag === 0) r = d < 4 ? 0.6 : -0.7
    if (c.dealt > 60 && d > 5) r = Math.max(r, 0.6)
    let l = chance(p.still * (d > 14 ? 1.4 : 0.6)) || chance((1 - S.strafe) * 0.6) ? 0 : chance(0.68) ? -b.side : b.side
    if (now - b.wallAt < 0.4 || now - b.friendAt < 0.4) l = l || (chance(0.5) ? 1 : -1)
    if (b.reloadT > 0 || a.health < 35) l = l || b.side // never stand still with an empty gun
    b.crouch = d > 8 && b.reloadT <= 0 && now - b.wallAt > 1 && chance(l === 0 && r === 0 ? S.crouch * 2.2 : S.crouch * 0.3)
    b.sx = b.sz = 0; b.sp = 1
    const tries = [[l, r], [-l, r], [l, 0], [-l, 0], [0, r], [l, -r], [-l, -r], [0, -r]]
    for (const [q, s] of tries) {
      if (!q && !s) continue
      let x = -tz * q + tx * s, z = tx * q + tz * s; const m = Math.hypot(x, z); x /= m; z /= m
      if (now - (b.badAt || -9) < 3 && x * b.badX + z * b.badZ > 0.4) continue // tried a moment ago: something the grid does not know is in the way
      if (tac.open(a.position.x, a.position.y, a.position.z, x * 1.7, z * 1.7, true) < 0) continue
      b.sx = x; b.sz = z; if (q) b.side = q; break
    }
    if (d < 9 && !b.crouch && (b.sx || b.sz) && chance(0.05 * S.strafe * (0.5 + b.aggr))) move.jump(b, now)
  }
  function fight(b, c, now) {
    const a = b.a, S = b.S, d = dist(b, c.pos), left = 100 - c.dealt * (now - c.dealtAt < 5 ? 1 : 0)
    if (now >= b.coverTry) {
      const hurt = (a.health < b.coverHp && (left > 30 || a.health < 22)) || (a.health < 70 && d > b.prof.far * 1.15 && now - b.hurtAt < 1)
      const dry = (b.reloadT > 0.7 || b.mag === 0) && d > 5
      if ((hurt || dry || now - b.fightAt > b.peekFor) && d > 3.5) {
        b.coverTry = now + 0.9
        if (chance(0.3 + S.tactics * 0.65) && (tryCover(b, c, now) || ((hurt || dry) && tryCover(b, c, now, 26)))) return
        if (hurt && d > 22 && b.prof.role !== 'rush' && b.prof.fire > d && !a.lying && chance(0.6) && lieDown(b, now, c)) { b.sx = b.sz = 0; b.strafeT = now + 1; return } // in the open and nothing to get behind: down
      }
    }
    if (d > b.prof.fire && now - b.fightAt > 0.4) { b.fightAt = now; return chance(0.5) ? flank(b, c, now) : chase(b, c, now) }
    if (b.soft && now - b.fightAt > 2 && chance(0.12)) return flank(b, c, now)
    if (c.part === 1 && d > 11 && now - b.fightAt > 1.2 && chance(0.12) && grenades.tryThrow(b, c, now)) return
    if (c.e.kind === 'nutcracker' && d > 8 && d < 24 && chance(0.12 + 0.2 * S.tactics) && grenades.tryThrow(b, c, now)) return // a blast splits wood
    if (now >= b.strafeT) strafe(b, c, now)
  }
  function lost(b, c, now) {
    const a = b.a, S = b.S, d = dist(b, c.pos), wounded = c.dealt > 32 && now - c.dealtAt < 5
    b.fightAt = now
    if (b.mag < b.w.mag * 0.4) aim.startReload(b)
    if (a.health < b.coverHp + 8 && chance(0.4 + S.tactics * 0.5) && tryCover(b, c, now, 14)) return
    if (grenades.tryThrow(b, c, now)) { setMode(b, 'hold', rand(1.2, 2), now); move.stop(b); return }
    const go = b.prof.push * 0.4 + b.aggr * 0.35 + (wounded ? 0.45 : 0) - (a.health < 60 ? 0.35 : 0) - d / 70 - (b.reloadT > 0 ? 0.2 : 0) + rand(0, 0.35)
    const wait = 0.22 + b.patience * 0.3 + b.prof.still * 0.5 + rand(0, 0.35)
    const round = d > 9 ? S.flank * (1.1 - b.prof.still) + (b.soft ? 0.25 : 0) + rand(0, 0.35) : 0
    if (go >= wait && go >= round) return chase(b, c, now)
    if (round > wait) return flank(b, c, now)
    hold(b, rand(1.2, 3.2) * (0.7 + b.patience * 0.8) * TEMPER.hold, now); b.look.c = c; b.preAim = true
  }

  /** At the console of the ship's guns. Looks at the map for a moment, then fires at what the team believes by then. */
  function console_(b, now) {
    const G = ctx.match.guns, near = G?.near(b.a); if (!G?.can(b.a) || !near) { b.gun = null; b.gunRest = now + 10; return advance(b, now) }
    if (!b.gun.wait) { b.gun.wait = now + rand(0.8, 1.6) * (1.6 - b.S.tactics * 0.6); hold(b, 4, now); b.crouch = false; return }
    if (now < b.gun.wait) return
    const t = orders.target(b.sq), miss = 5 - 3.5 * b.S.tactics; if (t) { const x = t.x + gauss() * miss, z = t.z + gauss() * miss; if (!G.order(b.a, x, z)) G.order(b.a, t.x, t.z) }
    b.gun = null; b.gunRest = now + 12; advance(b, now)
  }

  // --- the scout ---------------------------------------------------------------------
  /** Off to another place: a few shots, a hit, or a kill, and the snow is empty. For the first moments it only runs. */
  function slip(b, now) { advance(b, now); b.quiet = now + rand(2.2, 3.2); b.sprint = b.backTurned = true }
  /** The scout's own way of thinking. True: decided. */
  function scoutThink(b, c, vis, now) {
    const a = b.a, d = c ? dist(b, c.pos) : 99, wait = b.mode === 'hold' || b.mode === 'peek'
    if (vis && d < scouts.CLOSE) { b.quiet = 0; b.backTurned = false; return false }
    if (b.mode === 'cover' || b.mode === 'hide') return false
    if (now < b.quiet) { b.sprint = b.backTurned = b.mode === 'go' && !b.arrived; if (b.sprint) return b.req.state !== 'failed' }
    b.backTurned = false
    if (wait && b.shots >= b.quota) { slip(b, now); return true }
    if (now - b.hurtAt < 0.4 && b.mode !== 'go') { slip(b, now); return true }
    if (!vis) { if (b.mode === 'fight') { hold(b, rand(2, 4), now); b.look.c = c; return true } return false }
    if (b.mode === 'go' && now - b.hurtAt > 1.2 && b.goalKind === 'vantage' && !b.arrived) { b.sprint = !a.lying; return true } // not here, in the open: first to the place it has chosen
    if (!wait) { hold(b, rand(5, 9), now); b.crouch = tac.clearTo(here(b), 1.05, T.copy(c.pos).setY(c.pos.y + 1.2), 'blocksSight'); b.look.c = c; b.goalKind = 'held' }
    return true // stays on the scope
  }

  // --- the clock -----------------------------------------------------------------
  function think(b, now) {
    const a = b.a, S = b.S
    b.thinkAt = now + rand(0.16, 0.26); b.wake = false
    pickTarget(b, now)
    const c = b.target, vis = c && c.vis
    lying(b, c, vis, now)

    // grenades first
    const g = grenades.threat(b, now)
    if (g && b.fled !== g) {
      if (!b.noticeG || b.noticeG !== g) { b.noticeG = g; b.noticeAt = now + rand(0.5, 1.2) * S.dodge }
      if (now >= b.noticeAt) {
        b.fled = g
        if (!a.pinned && tac.findEscape(here(b), g.p, (g.r || 6.5) + 1.5, _path) >= 0) { setMode(b, 'evade', Math.min(3.2, Math.max(0.6, g.end - now + 0.2)), now); b.nade = null; move.setPath(b, _path, false); b.sprint = true; b.backTurned = true; return }
      } else b.thinkAt = Math.min(b.thinkAt, b.noticeAt)
    }
    if (b.mode === 'evade') { if (now < b.until && !b.arrived) return; if (now < b.until && b.fled && now < b.fled.end) { move.stop(b); b.crouch = true; b.backTurned = false; return } advance(b, now) }

    if (b.scout && scoutThink(b, c, vis, now)) return
    // at the console the salvo comes first, unless somebody is close
    if (b.gun && ctx.match.guns?.near(a) && b.mode !== 'cover' && (!vis || dist(b, c.pos) > 9)) return console_(b, now)
    if (vis) {
      if (b.mode === 'cover') {
        if (b.arrived) return b.stand ? enterFight(b, c, now) : hide(b, now) // low cover only works lying low
        if (now < b.until) return
      }
      if (b.mode === 'hide') { if (now - b.modeAt < 0.45) return; b.coverTry = Math.max(b.coverTry, now + 2) } // they still see me here: fight
      if (b.mode === 'fight') return fight(b, c, now)
      if (b.mode === 'hold' && b.prof.role === 'over' && dist(b, c.pos) > 14 && a.health > b.coverHp && now < b.until) return // stay on the scope
      return enterFight(b, c, now)
    }
    // hit by someone out of sight: get out of the line of fire, or turn and look (see look())
    if (now - b.hurtAt < 0.5 && now >= b.coverTry && b.mode !== 'cover' && b.mode !== 'hide') {
      b.coverTry = now + 0.8
      const by = b.contacts.find((k) => k.e.alive && now - k.hurtMeAt < 0.6 && k.src)
      if (by && dist(b, by.pos) > 6 && chance((a.health < 60 ? 0.25 : 0) + S.tactics * 0.4) && tryCover(b, by, now)) return
    }
    // reload whenever it is quiet
    const th = threatOf(b, now), quiet = !c && (!th || now - th.t > 1.6 || dist(b, th.pos) > 25)
    if (b.reloadT <= 0 && ((b.mag < b.w.mag * 0.4 && !c) || (quiet && b.mag < b.w.mag * 0.75 && now - a.lastShotAt > 1.2))) aim.startReload(b)

    // a present to fetch (orders.js)
    if (b.mode !== 'cover' && b.mode !== 'hide' && b.mode !== 'peek') { const job = orders.work(b, now); if (job === 2) return advance(b, now); if (job === 1) { if (b.mode !== 'hold') hold(b, 2, now); else b.until = Math.max(b.until, now + 0.6); return } }
    if ((b.order?.fresh || b.gun?.fresh) && (b.mode === 'go' || b.mode === 'hold') && orders.active()) return advance(b, now)
    switch (b.mode) {
      case 'fight': {
        const last = c || b.contacts.find((k) => k.e === b.aimWas && k.e.alive && k.src === 3 && now - k.t < 3)
        if (c) { if (now >= b.strafeT) strafe(b, c, now); return } // just out of sight: stay on it
        if (last) return lost(b, last, now)
        if (a.health < 45 && th && tryCover(b, th, now)) return
        return hold(b, rand(0.25, 0.9), now)
      }
      case 'cover':
        if (b.arrived) return hide(b, now)
        if (now > b.until || b.lost) return advance(b, now)
        if (b.sprint && b.coverLen > 6 && b.path.length - b.pi < 5 && chance(0.3 * S.strafe)) move.slide(b, now)
        return
      case 'hide': {
        const k = b.from, age = k && k.e.alive ? now - k.t : 99, well = a.health > b.healTo && b.reloadT <= 0
        if (k && k.e.alive && age > 0.6 && grenades.tryThrow(b, k, now)) return
        if (now < b.hideMin || (!well && now < b.until && age < 9)) return
        if (age < 7) { const r = Math.random(); if (r < 0.55 && peek(b, k, now)) return; if (r > 1 - S.flank && dist(b, k.pos) > 8) return flank(b, k, now); if (r < 0.75 && b.aggr > 0.4) return chase(b, k, now) }
        return advance(b, now)
      }
      case 'peek':
        if (b.arrived || now > b.until) { const k = b.from; if (k && k.e.alive && chance(0.5 * b.aggr + 0.2)) return chase(b, k, now); hold(b, rand(0.6, 2), now); b.look.c = k; b.preAim = true }
        return
      case 'hold':
        if (a.health < 40 && th && dist(b, th.pos) < 25 && now >= b.coverTry && tryCover(b, th, now)) return
        if (b.nade) return
        if (th && now - th.t < 4 && chance(0.2) && grenades.tryThrow(b, th, now)) return
        if (now > b.until || (b.goalKind === 'vantage' && !b.scout && b.shots > b.shotsAt + 3)) return advance(b, now)
        return
      case 'chase': case 'flank': {
        const k = b.from
        if (!k || !k.e.alive || now > b.until) return advance(b, now)
        if (b.arrived && b.req.state === 'idle') { if (!k.vis) { k.src = 0 } return hold(b, rand(0.4, 1.1), now) }
        const d = dist(b, k.pos), age = now - k.t
        b.sprint = b.reloadT <= 0 && (b.mode === 'flank' ? d > 9 : d > (b.prof.role === 'rush' ? 7 : 12) || (age > 2.5 && d > 7)); b.preAim = !b.sprint && d < 14
        if (a.health < 30 && now >= b.coverTry && tryCover(b, k, now)) return
        return
      }
      default: { // go
        if (a.health < 42 && th && now - th.t < 5 && dist(b, th.pos) < 30 && now >= b.coverTry && chance(0.4 + S.tactics * 0.5) && tryCover(b, th, now, 14)) return
        if (b.req.state === 'failed') { b.req.state = 'idle'; return chooseGoal(b, now) }
        const moving = b.req.state !== 'idle' || (b.path.length && !b.arrived)
        if (!moving) {
          if (b.goalKind === 'gun') return b.gun ? console_(b, now) : chooseGoal(b, now)
          if (b.goalKind === 'gate') { if (b.order) b.order.gate = -2; return chooseGoal(b, now) }
          if (b.goalKind === 'errand') return hold(b, rand(1.2, 3), now)
          if (b.goalKind === 'inside' || b.goalKind === 'post') return hold(b, b.order?.job === 'guard' ? rand(4, 10) : rand(1.6, 4), now)
          if (b.goalKind === 'vantage' && b.goal >= 0) { b.shotsAt = b.shots; b.goalKind = 'held'; const n = b.goal; hold(b, b.scout ? rand(14, 24) : rand(6, 13), now); b.goalKind = 'vantage'; b.goal = n; return }
          if (chance(0.25 + b.patience * TEMPER.linger)) return hold(b, rand(0.5, 2.6) * (0.6 + b.patience) * TEMPER.hold, now)
          return chooseGoal(b, now)
        }
        // new information: go where the action is, or listen for a moment
        if (th && b.heardAt > b.goalAt + 1.5 && now - th.t < 1.5) {
          const d = dist(b, th.pos)
          if (d < 32 && !orders.busy(b) && chance(0.4 + b.aggr * 0.3) && !tied(b, th)) { b.goalAt = now; if (d > 12 && chance(S.flank)) return flank(b, th, now); return chase(b, th, now) }
          if (d < 20 && !b.gun && !orders.busy(b) && chance(b.patience * (b.order ? 0.15 : 0.35))) { hold(b, rand(0.8, 2.4), now); b.look.c = th; return }
          b.goalAt = now - 1
        }
        if (now - b.goalAt > b.goalFor || (b.goalKind === 'hunt' && now - b.goalAt > 2.5 && b.sq.around(tac.cellOf[b.goal]) < 0.12)) return chooseGoal(b, now)
        const near = th && now - th.t < 5 ? dist(b, th.pos) : 99
        b.sprint = b.reloadT <= 0 && near > (b.prof.role === 'rush' ? 10 : 15); b.preAim = near < 18 && !b.sprint
        // the last few metres to his place the marksman crawls
        if (b.scout && b.goalKind === 'vantage') { const left = b.path.length - b.pi; if (left < 9 && left > 3) { b.sprint = false; if (left < 6 && near > 30 && b.creep !== b.goal) { b.creep = b.goal; if (chance(0.7)) lieDown(b, now) } } if (a.lying) b.sprint = false }
      }
    }
  }

  // --- where to look when nobody is in sight ---------------------------------------
  function lookAt(b, x, y, z, fast) { b.a.eye(E); const dx = x - E.x, dz = z - E.z; b.look.yaw = Math.atan2(-dx, -dz); b.look.pitch = clamp(Math.atan2(y - E.y, Math.hypot(dx, dz) || 0.1), -0.7, 0.7); b.look.fast = fast }
  /** Look at the edge from which a hidden enemy would step out. */
  function lookForHidden(b, c, fast) {
    b.a.eye(E); T.copy(c.pos).setY(c.pos.y + 1.35)
    const dx = T.x - E.x, dz = T.z - E.z, d = Math.hypot(dx, dz) || 0.1, base = Math.atan2(-dx, -dz), pitch = clamp(Math.atan2(T.y - E.y, d), -0.6, 0.6)
    b.look.pitch = pitch; b.look.fast = fast
    const far = (yaw) => { const h = physics.raycast(E, Dv.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), d, 'blocksSight'); return h ? h.distance : d }
    const d0 = far(base); b.look.yaw = base
    if (d0 >= d - 0.6) return
    for (let k = 1; k <= 6; k++) for (const s of [b.edge, -b.edge]) if (far(base + s * k * 0.13) > Math.min(d - 1.5, d0 + 3)) { b.edge = s; b.look.yaw = base + s * k * 0.13; return }
  }
  function bestDirection(b, exclude, width) {
    const p = b.a.position, s = tac.spotAt(p.x, p.z); if (s < 0) return b.a.yaw
    let best = b.a.yaw, bs = -1
    for (let k = 0; k < DIRS; k++) {
      const yaw = k / DIRS * Math.PI * 2, L = tac.sight[s * DIRS + k]
      if (exclude !== null && (Math.abs(wrap(yaw - exclude)) < 0.5 || Math.abs(wrap(yaw - exclude)) > width)) continue
      let v = Math.min(L, 30) * 0.006 + Math.random() * 0.12
      for (let t = 3; t < L; t += CELL) { const c = tac.cellAt(p.x + tac.DX[k] * t, p.z + tac.DZ[k] * t); if (c >= 0) v += b.sq.total[c] }
      if (v > bs) { bs = v; best = yaw }
    }
    return best + rand(-0.12, 0.12)
  }
  function look(b, now) {
    if (now < b.look.at || b.aimed) return
    const a = b.a, k = b.look
    k.at = now + rand(0.16, 0.28)
    // whoever is shooting me
    for (const c of b.contacts) if (c.e.alive && !c.vis && now - c.hurtMeAt < 2.2 && c.src && now - c.t < 2.2) { k.c = c; k.at = now + 0.3; if (!b.backTurned) return lookForHidden(b, c, true) }
    const still = b.legs !== 'path' || b.arrived
    let c = k.c && k.c.e.alive && k.c.src && now - k.c.t < 8 ? k.c : null
    if (!c || now - c.t > 2.5) { const th = threatOf(b, now); if (th && (still || dist(b, th.pos) < 16)) c = th }
    k.c = c
    if (c && !b.backTurned && !(b.sprint && b.legs === 'path') && (still || dist(b, c.pos) < 20 || now - c.t < 2)) { k.at = now + rand(0.3, 0.45); return lookForHidden(b, c, now - c.t < 1.5) }
    if (still) {
      if (a.lying) { if (now > b.scanAt) { b.scanAt = now + rand(1.2, 3); k.yaw = a.prone.yaw + rand(-0.4, 0.4); k.pitch = rand(-0.02, 0.04); k.fast = false } return } // the head turns, the body stays
      if (now > b.scanAt) { b.scanAt = now + rand(1, 2.6); k.yaw = bestDirection(b, null, 0); k.pitch = rand(-0.04, 0.03); k.fast = false }
      return
    }
    // moving: look where the path leads, as far ahead as can be seen, with a glance to the side now and then
    if (now < b.glanceT) return
    if (!b.sprint && now > b.glanceAt) { b.glanceAt = now + rand(1.6, 4); b.glanceT = now + rand(0.35, 0.6); k.yaw = bestDirection(b, Math.atan2(-b.dx, -b.dz), 1.9); k.pitch = 0; k.fast = true; return }
    const P = b.path; a.eye(E)
    let t = Math.min(P.length - 1, b.pt)
    if (!P.length) return
    for (let i = Math.min(P.length - 1, b.pi + (b.sprint ? 9 : 16)); i > b.pt; i -= 3) if (tac.clearTo(P[i], 1.4, E, 'blocksSight')) { t = i; break }
    const n = P[t], close = Math.hypot(X[n] - E.x, Z[n] - E.z)
    if (close > 1.2) lookAt(b, X[n], Y[n] + (close < 5 ? 1.55 : 1.4), Z[n], close < 6)
    else if (b.dx || b.dz) { k.yaw = Math.atan2(-b.dx, -b.dz); k.pitch = 0; k.fast = true }
  }

  /** Collect finished path searches and repair broken paths. */
  function paths(b, now) {
    const r = b.req
    if (r.state === 'done') { r.state = 'idle'; move.setPath(b, r.path, true) }
    else if (r.state === 'failed' && b.mode !== 'go') { r.state = 'idle'; b.arrived = true }
    if ((b.repath || b.lost) && r.state === 'idle' && b.legs === 'path' && b.path.length && now - b.reqAt > 0.5) {
      const end = b.path[b.path.length - 1]; b.repath = b.lost = false; b.pi = 0
      goTo(b, end)
    }
  }
  return { think, look, paths, advance, load, setMode, pickTarget }
}
