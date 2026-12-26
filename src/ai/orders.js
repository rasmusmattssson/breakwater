import { Vector3 } from 'three'
import { WEAPONS } from '../shared/weaponData.js'
import { rand, chance } from './config.js'
import { profileOf } from './senses.js'
import { createNightOrders } from './night.js'

// Who goes where in the mode Hold. Every other second each team looks at the three places the way a player does on the screen (whose they are, who is
// being pushed out) and at its own picture of where enemies probably are, and shares its soldiers out: enough to take a place, one or two to guard a
// quiet one, everybody near to one that is being lost. Where a soldier then stands, and which way they take, is decided in brain.js.

export function createOrders(ctx, tac, places, squads) {
  const P = places.list, { Y } = tac, player = () => ctx.actors.player
  const active = () => ctx.match.hold || null, night = createNightOrders(ctx, tac, places, squads) // The Long Night has orders of its own
  const heat = (sq, p) => { let s = 0; for (const c of p.cells) s += sq.total[c]; return s }
  const reach = (b, p) => p.far[b.node >= 0 ? b.node : tac.nearest(b.a.position.x, b.a.position.y, b.a.position.z)] || 0

  /** How many we want at a place, and how much the next one is worth. */
  function plan(sq, team, now) {
    const h = active(), S = sq.bots[0]?.S || { tactics: 0.5 }; let mine = 0; for (const q of h.places) if (q.owner === team) mine++
    return P.map((p) => {
      const q = h.places.find((o) => o.id === p.id), foe = team === 'blue' ? q.red : q.blue, own = q.owner === team, hot = heat(sq, p)
      const lost = own && (foe > 0 || q.contested || Math.abs(q.level) < 0.97)
      const w = { p, q, own, lost, hot, need: own ? (lost ? 3 + (S.tactics > 0.8 ? 1 : 0) : hot > 1.2 ? 2 : 1) : hot > 2 ? 4 : 3, worth: own ? (lost ? 1.05 + 0.75 * S.tactics : 0.6 + 0.4 * S.tactics) : q.owner ? 1 : 1.12, have: 0 }
      if (mine === h.places.length && !lost) w.need = 3                                       // all three are ours: keep them
      if (mine === 0) w.worth *= 1.15
      const y = player(); if (y && y.alive && y.team === team) { const n = tac.nodeAt(y.position.x, y.position.y, y.position.z); if (n >= 0 && p.far[n] < 14) w.have += 1 }
      return w
    })
  }
  const value = (w) => (w.have < w.need ? w.worth * (1 - 0.13 * w.have) : w.have === w.need ? w.worth * 0.3 : -0.4)

  function share(sq, now) {
    const team = sq.team, W = plan(sq, team, now), todo = []
    for (const b of sq.bots) {
      if (!b.a.alive) { b.order = null; continue }
      if (b.free || b.errand) { b.order = null; continue }
      todo.push(b)
    }
    while (todo.length) {
      let bi = -1, bw = null, bs = -1e9
      for (let i = 0; i < todo.length; i++) {
        const b = todo[i]
        for (const w of W) {
          const d = Math.min(120, reach(b, w.p)), s = value(w) - d * (w.lost ? 0.016 : 0.011) + (b.order?.p === w.p ? 0.24 : 0) + (b.fancy[w.p.i] || 0) * (0.3 - 0.2 * b.S.tactics)
          if (s > bs) { bs = s; bi = i; bw = w }
        }
      }
      const b = todo[bi]; todo.splice(bi, 1); bw.have++
      const job = bw.own && !bw.lost ? 'guard' : 'take'
      if (b.order?.p !== bw.p) b.order = { p: bw.p, q: bw.q, job, lost: bw.lost, gate: -1, at: now, fresh: true }
      else { const o = b.order; if ((o.job !== job && job === 'take') || (bw.lost && !o.lost)) o.fresh = true; o.job = job; o.lost = bw.lost; o.q = bw.q }
    }
    gunner(sq, now)
  }

  // ---- the ship's guns ----
  // One of those who hold the ship climbs to the bridge when the guns are loaded and there is something worth firing at.
  function gunner(sq, now) {
    const G = ctx.match.guns, D = places.guns; if (!G || !D) return
    const was = sq.bots.find((b) => b.gun && b.a.alive); if (was && (!G.can(was.a) || now - was.gun.at > 32)) { was.gun = null; was.gunRest = now + 12 }
    if (!G.loaded(sq.team) || sq.bots.some((b) => b.gun && b.a.alive) || now < (sq.gunAt || 0)) return
    if (!target(sq)) return
    let best = null, bd = 58; for (const b of sq.bots) if (b.a.alive && !b.target && now > (b.gunRest || 0) && (b.order?.p.id === 'ship' || b.free)) { const d = D.far[b.node >= 0 ? b.node : 0] + (b.prof.role === 'over' ? -8 : 0); if (d < bd) { bd = d; best = b } }
    if (best && chance(0.25 + 0.7 * best.S.tactics)) best.gun = { at: now, n: D.n, wait: 0, fresh: true }; else sq.gunAt = now + rand(3, 7)
  }
  const _t = { x: 0, z: 0, s: 0 }
  /** Best thing to fire at: where the team believes enemies stand under open sky, first of all in a place they hold or fight over. */
  function target(sq) {
    const G = ctx.match.guns, h = active(); let best = null
    for (const c of G.open(tac)) {
      let s = sq.around(c); if (s < 0.5) continue
      const n = tac.cellNode[c]; for (const p of P) if (p.far[n] < 9) { const q = h.places.find((o) => o.id === p.id); s *= q.owner !== sq.team ? 1.8 : q.contested ? 1.5 : 1 }
      if (!best || s > best.s) { best = _t; _t.x = tac.cellX[c]; _t.z = tac.cellZ[c]; _t.s = s }
    }
    return best && best.s > 0.8 ? best : null
  }

  function update(now) {
    if (ctx.match.night) return night.update(now)
    if (sky) { runners(squads.blue, now); if (sky) runners(squads.red, now) }
    if (!active() || !P.length) return
    for (const sq of Object.values(squads)) { if (now < (sq.orderAt || 0)) continue; const S = sq.bots[0]?.S; sq.orderAt = now + rand(0.85, 1.15) * (S ? S.orders : 2); share(sq, now) }
  }
  /** At every spawn: does this one follow orders this time, and which place do they fancy? */
  function enlist(b) { b.order = b.gun = b.errand = b.kit = b.wants = null; b.home = false; b.free = !chance(b.S.heed); b.fancy ??= [rand(-1, 1), rand(-1, 1), rand(-1, 1)]; if (active()) b.sq.orderAt = Math.min(b.sq.orderAt || 0, ctx.time.now + 0.05); if (ctx.match?.night) night.enlist(b) }
  // ---- presents from the sky (match/drops.js) ----
  // A few of each team drop what they are doing and run for it. The first one there opens it, the others watch over them, and when that one falls the next takes over.
  // An errand is { d: the present, n: where to stand, first: the one who opens it, since, fresh }.
  const RUN = { least: 2, most: 3, far: 85, notice: [0.8, 2.6] }
  const ways = (ctx.world.drops || []).map((p) => { p = p.position || p; const n = tac.nearest(p.x, p.y, p.z); return n < 0 ? null : { n, far: places.walk(n) } })
  let sky = null // the present the two teams know about: { d, n, far, teams: { blue: { at, posts }, red } }
  const { events } = ctx, drops = () => ctx.match.drops
  events.on('drop:coming', ({ drop: d }) => {
    const way = ways[d.place]; if (!way || ctx.match.night) { sky = null; return } // in the Long Night a present is for the player
    const now = ctx.time.now, t = () => ({ at: now + rand(...RUN.notice), n: Math.round(rand(RUN.least, RUN.most)) }); sky = { d, n: way.n, far: way.far, posts: null, blue: t(), red: t() }
  })
  const over = () => { sky = null; if (ctx.match.night) return; for (const sq of Object.values(squads)) for (const b of sq.bots) if (b.errand) { b.errand = null; b.home = true } }
  events.on('drop:gone', over); events.on('drop:taken', ({ actor, weaponId, drop }) => { const b = squads[actor.team].bots.find((o) => o.a === actor); over(); if (b) arm(b, weaponId, drop.rounds) })
  /** Where to wait and to stand guard: a few steps from it, with something at one's back, and with the present in sight. */
  function posts() {
    const eye = { x: sky.d.ground.x, y: sky.d.ground.y + 0.9, z: sky.d.ground.z }, out = []
    for (let n = 0; n < tac.N; n++) if (sky.far[n] > 3.5 && sky.far[n] < 11 && !tac.tight[n] && Math.abs(Y[n] - sky.d.ground.y) < 2.5 && Math.hypot(tac.X[n] - eye.x, tac.Z[n] - eye.z) > 3) out.push(n)
    const good = []; for (let i = 0; i < 60 && out.length && good.length < 14; i++) { const n = out.splice(Math.floor(Math.random() * out.length), 1)[0]; if (tac.clearTo(n, 1.4, _eye.copy(eye), 'blocksSight')) good.push(n) }
    good.sort((a, b) => (tac.cover[b] ? 1 : 0) - (tac.cover[a] ? 1 : 0)); return good.length ? good : [sky.n]
  }
  const _eye = new Vector3()
  const fit = (b) => b.a.alive && !b.big && !b.scout && !b.gun && !b.kit && b.a.kind === undefined
  /** Who runs: the nearest ones who are not in the middle of a fight. */
  function runners(sq, now) {
    const T = sky[sq.team]; if (now < T.at) return; T.at = now + rand(0.7, 1.2)
    const d = sky.d; if (d.state === 'taken' || d.state === 'gone') return
    sky.posts ||= posts(); let have = 0; for (const b of sq.bots) if (b.errand) { if (fit(b)) have++; else b.errand = null }
    while (have < T.n) {
      let best = null, bd = RUN.far; for (const b of sq.bots) if (fit(b) && !b.errand && !(b.target && b.target.vis)) { const k = sky.far[b.node >= 0 ? b.node : 0] + (b.prof.role === 'over' ? 18 : b.prof.role === 'rush' ? -8 : 0) + (b.a.health < 50 ? 15 : 0); if (k < bd) { bd = k; best = b } }
      if (!best) return
      best.errand = { d, n: post(sq, best), first: false, since: now, fresh: true }; have++
    }
  }
  function post(sq, b) { let best = sky.n, bs = -1e9; for (const n of sky.posts) { let s = -Math.hypot(tac.X[n] - b.a.position.x, tac.Z[n] - b.a.position.z) * 0.06 + (tac.cover[n] ? 0.6 : 0) + Math.random() * 0.5; for (const o of sq.bots) if (o !== b && o.errand && Math.hypot(tac.X[o.errand.n] - tac.X[n], tac.Z[o.errand.n] - tac.Z[n]) < 3) s -= 2; if (s > bs) { bs = s; best = n } } return best }
  /** The player is on the way there, or about to open it: their own people leave it to them for a while. */
  const yours = (b, now) => { const y = player(), d = sky.d; return !!y && y.alive && y.team === b.team && (d.opener === y || (now - d.landAt < 9 && Math.hypot(y.position.x - d.ground.x, y.position.z - d.ground.z) < 24)) }

  /** Does this one have a present to fetch? Then nobody lures it away. */
  const busy = (b) => !!b.errand
  /** Asked at every thought with nobody in sight. 0: go on as usual, 1: stand still here, 2: the errand has begun, moved or ended, choose a goal. */
  function work(b, now) {
    if (ctx.match.night) return night.work(b, now)
    if (b.home) { b.home = false; return 2 }
    const e = b.errand; if (!e) return 0
    if (!sky || e.d !== sky.d || !fit(b)) { b.errand = null; return 2 }
    const d = e.d
    if (e.fresh) return 2
    if (d.state !== 'landed') return 0 // on the way there, or waiting beside the place
    if (drops().near(b.a)) { // here it is
      if (yours(b, now) || (d.opener && d.opener !== b.a && d.opener.team === b.team)) { if (e.first) { e.first = false; e.n = post(b.sq, b); return 2 } return 0 }
      if (b.climb || b.a.climb) return 0
      if (!drops().open(b.a) && d.opener?.team === b.team) return 0
      b.look.c = null; e.first = true; return 1
    }
    // the nearest one of the team goes to it
    let best = null, bd = 1e9; for (const o of b.sq.bots) if (o.errand && o.a.alive) { const k = sky.far[o.node >= 0 ? o.node : 0] - (o.errand.first ? 4 : 0); if (k < bd) { bd = k; best = o } }
    if (best === b && !yours(b, now)) { if (!e.first || e.n !== sky.n) { e.first = true; e.n = sky.n; return 2 } return b.mode === 'hold' ? 2 : 0 }
    if (e.first) { e.first = false; e.n = post(b.sq, b); return 2 }
    return 0
  }

  // ---- the gun out of the present ----
  // It hangs beside the bot's own one: b.kit = { id, mag, spare, own, ownMag }. aim.js decides which of the two is in the hands.
  function arm(b, id, rounds) {
    const w = WEAPONS[id]; if (!w || !profileOf(id) || !b.a.alive) return
    b.a.ownGun = b.a.weaponId; b.kit = { id, mag: Math.min(w.mag, rounds), spare: Math.max(0, rounds - w.mag), own: b.a.weaponId, ownMag: b.mag, at: ctx.time.now, fired: 0 }; b.wants = id
  }
  return { update, enlist, target, reach, active, heat, busy, work, arm, night, get sky() { return sky } }
}
