import { WEAPONS } from '../shared/weaponData.js'
import { SKILL, rand, chance } from './config.js'
import { profileOf } from './senses.js'

// What everybody wants in the mode The Long Night (match/night.js has the rules). It stands in for orders.js as long as that mode is played.
//   Ours    guard the warehouse from posts that look towards the side the wave comes from, run for the presents when they are being taken, and help
//           each other and the player up unless too many enemies stand over them. For the last few enemies they come out.
//   Theirs  gather at a way in, then go inside and stay. Marksmen lie in the woods until they run out of patience, guards walk with the King.
// Both get their goals as an errand, { n: where to, fresh, ... }, which brain.js follows before anything else.
const WAY = { west: [-1, 0], east: [1, 0], woods: [0, -1], village: [0, -1], ship: [0, 1] }
const CRAWL = 0.62 // how much of the ordinary crawl is left with a hole in you

/** A soldier between two of the three settings of the other modes: 0 easy, 1 normal, 2 hard. */
function between(k) {
  const A = k < 1 ? SKILL.recruit : SKILL.regular, B = k < 1 ? SKILL.regular : SKILL.veteran, t = k < 1 ? k : k - 1, S = {}, m = (p, q) => (typeof p === 'number' ? p + (q - p) * t : Array.isArray(p) ? p.map((x, i) => m(x, q[i])) : p)
  for (const i in A) S[i] = m(A[i], B[i]); return S
}

export function createNightOrders(ctx, tac, places, squads) {
  const { X, Y, Z, N, tight } = tac, night = () => ctx.match.night, place = () => places.byId.get('warehouse')
  const FRIEND = SKILL.regular, hands = { ...WEAPONS.pistol, move: WEAPONS.pistol.move * CRAWL }, enemy = {}
  const where = (b) => (b.node >= 0 ? b.node : tac.nearest(b.a.position.x, b.a.position.y, b.a.position.z)), dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
  const to = (b, n) => Math.hypot(X[n] - b.a.position.x, Z[n] - b.a.position.z), pick = (L) => L[Math.floor(Math.random() * L.length)]
  const from = ctx.player.actor.position.clone(), dir = from.clone(); let spots = null, ground = null, wood = false, ahead = null

  // ---- places, worked out once ----
  /** The spot inside with the widest view over the floor: there one understands where one is. */
  function open(p) {
    let best = p.mid, bs = -1, seen = null
    for (const n of p.inside) { if (Y[n] > 1 || tight[n] || p.far[n] > 9) continue; const v = views(n); let sum = 0, least = 99; for (const d of v) { sum += Math.min(14, d); least = Math.min(least, d) } sum += Math.min(least, 3) * 14; if (sum > bs) { bs = sum; best = n; seen = v } }
    ahead = seen; return best
  }
  const views = (n) => Array.from({ length: 16 }, (_, k) => { const t = k * Math.PI / 8; return ctx.physics.raycast(from.set(X[n], Y[n] + 1.5, Z[n]), dir.set(-Math.sin(t), 0, -Math.cos(t)), 40, 'blocksSight')?.distance ?? 40 })
  /** Which way the player looks from there: where one sees far, and rather to where they come from. */
  function look(side) { let best = 0, bs = -1e9; const w = WAY[side] || [0, 0]; (ahead || []).forEach((d, k) => { const t = k * Math.PI / 8, v = Math.min(18, d) - Math.sin(t) * w[0] * 7 - Math.cos(t) * w[1] * 7; if (v > bs) { bs = v; best = t } }); return best }
  /** Where ours stand when a wave is over: inside, well apart, looking out. The first one is the player's. */
  function homes() {
    if (spots) return spots; const p = place(); if (!p) return []
    const list = p.nooks.filter((n) => Y[n] < 1 && !tight[n]), out = [open(p)]
    while (out.length < 4 && list.length) { let best = -1, bs = -1; for (const n of list) { let d = 99; for (const o of out) d = Math.min(d, Math.hypot(X[n] - X[o], Z[n] - Z[o])); if (d > bs) { bs = d; best = n } } out.push(best) }
    return (spots = out.map((n, i) => ({ n, x: X[n], y: Y[n], z: Z[n], yaw: i ? Math.atan2(-(X[n] - p.x), -(Z[n] - p.z)) : Math.PI / 2 })))
  }
  /** Where theirs come into the world, by side: far enough to walk, near enough not to get lost. wood: for a nutcracker, who is slow. */
  function grounds() {
    const H = ctx.ai?.nuts?.heavy, p = place(); if (!p) return null
    if (!ground) {
      ground = {}; for (const s in WAY) ground[s] = { all: [], wood: [] }
      for (let n = 0; n < N; n++) {
        const f = p.far[n], x = X[n], z = Z[n]; if (f < 24 || f > 92 || tight[n] || ctx.nav.nodes[n].high || Y[n] < -0.5) continue
        const s = z < -56 ? 'village' : z < -36 && z > -52 ? 'woods' : z > 14 && Math.abs(x) < 30 ? 'ship' : z > -33 && Math.abs(x) > 26 && f < 60 ? (x < 0 ? 'west' : 'east') : null
        if (s) ground[s].all.push({ n, x, y: Y[n], z, f })
      }
    }
    if (!wood && H?.ready) { wood = true; for (const s in ground) { const L = ground[s].all.filter((g) => H.ok[g.n]).sort((a, b) => a.f - b.f); ground[s].wood = L.filter((g) => g.f < 44); if (ground[s].wood.length < 12) ground[s].wood = L.slice(0, 40); ground[s].wood = ground[s].wood.map((g) => ({ ...g, x: H.HX[g.n], z: H.HZ[g.n] })) } }
    return ground
  }

  // ---- a new life ----
  const order = (p, job) => ({ p, q: null, job, lost: false, gate: -1, at: ctx.time.now, fresh: true })
  function skill(b) {
    if (b.team === 'blue') { b.S = FRIEND; return } if (b.big) return
    const k = night().level.skill; b.S = (enemy[k] ||= between(k))
  }
  function enlist(b) {
    const p = place(), a = b.a, now = ctx.time.now, M = night(); if (!p) return; b.free = false; b.rescue = 0
    if (b.team === 'blue') { b.order = order(p, 'guard'); b.errand = { n: where(b), until: now + rand(1, 4), fresh: true }; skill(b); return }
    squads.blue.report(a, a.position.x, a.position.y, a.position.z, 0, 0, 14, now, null) // it has been called out where they come from
    if (a.kind === 'nutcracker') { b.order = order(p, 'take'); return }
    if (a.kind === 'scout') { b.until2 = now + rand(38, 55); return }
    b.order = order(p, 'take')
    if (a.guard) { b.errand = { n: where(b), king: true, fresh: true }; return }
    // the way in that costs them the least, mostly; now and then another one
    let best = -1, bs = 1e9; for (const g of p.gates) { const s = to(b, g) + rand(0, 16); if (s < bs) { bs = s; best = g } }
    b.errand = best >= 0 ? { n: best, gate: true, since: now, wait: 0, fresh: true } : { n: pick(p.nooks), since: now, fresh: true }
  }
  /** A gun for somebody on the ground, and their own one back. */
  function pistol(a, on) {
    const b = ctx.ai.brains.get(a); if (!b) return
    if (on) { a.ownGun = b.kit?.own || a.ownGun || a.weaponId; b.kit = null; b.wants = null; use(b, 'pistol', hands) } else if (a.ownGun) { const id = a.ownGun; a.ownGun = null; use(b, id, WEAPONS[id]) }
    b.nade = null; b.errand = null; b.wake = true
  }
  function use(b, id, w) { b.reloadT = 0; b.a.reloading = b.a.ads = false; b.a.weaponId = id; b.w = w; b.prof = profileOf(id); b.mag = w.mag; b.adsT = 0; b.burst = b.steady = 0; b.pauseT = ctx.time.now + 0.6 }

  // ---- ours ----
  /** The next post for one of ours: spread out, most of them towards the side it comes from, always somebody inside. */
  function post(b, now, rush) {
    const M = night(), p = place(), i = squads.blue.bots.indexOf(b), you = ctx.actors.player, buddy = i === 0 && you?.alive && !you.down && dist(you.position, p) < 34 ? you : null
    const side = WAY[M.sides[i % Math.max(1, M.sides.length)]] || [0, 0], stay = rush || i === 1 || (ctx.weather?.storm || 0) > 0.3; let best = p.mid, bs = -1e9
    const L = stay ? p.nooks : chance(0.35) ? p.nooks : p.posts.length ? p.posts : p.nooks
    for (let k = 0; k < 16; k++) {
      const n = pick(L), x = X[n] - p.x, z = Z[n] - p.z, l = Math.hypot(x, z) || 1; let s = (x * side[0] + z * side[1]) / l * (stay ? 0.5 : 1.1) - p.far[n] * 0.03 - to(b, n) * (rush ? 0.06 : 0.015) + Math.random() * 0.5
      for (const o of squads.blue.bots) if (o !== b && o.a.alive && o.errand) { const d = Math.hypot(X[o.errand.n] - X[n], Z[o.errand.n] - Z[n]); if (d < 7) s -= (1 - d / 7) * 1.6 }
      if (buddy) { const d = Math.hypot(X[n] - buddy.position.x, Z[n] - buddy.position.z); s -= Math.max(0, d - 7) * 0.12 }
      if (s > bs) { bs = s; best = n }
    }
    b.errand = { n: best, until: now + (rush ? rand(5, 9) : rand(9, 18)), rush, fresh: true }
  }
  /** How many enemies stand over somebody, as far as this one knows. */
  function danger(b, o) { let k = 0; const now = ctx.time.now; for (const c of b.contacts) if (c.e.alive && c.src && now - c.t < 3 && Math.hypot(c.pos.x - o.position.x, c.pos.z - o.position.z) < 11) k += c.e.kind === 'nutcracker' ? 2 : 1; return k }
  function rescues(now) {
    const M = night()
    for (const [o, d] of M.downs) {
      const has = squads.blue.bots.find((b) => b.errand?.help === o && M.up(b.a)); if (has) { if (danger(has, o) > 3 && d.left > 7 && !d.helper) { has.errand = null; has.home = true } continue }
      if (now - d.at < 0.8 || (d.helper && d.helper.isPlayer)) continue
      let best = null, bd = 1e9; for (const b of squads.blue.bots) {
        if (!M.up(b.a) || b.errand?.help) continue; const l = dist(b.a.position, o.position), k = danger(b, o); if (l / 5 > d.left - 2.5 || (k > 2 && d.left > 9) || (b.a.health < 35 && l > 6 && d.left > 9)) continue
        const s = l + k * 6 + (b.target?.vis ? 8 : 0); if (s < bd) { bd = s; best = b }
      }
      if (best) best.errand = { n: tac.nearest(o.position.x, o.position.y, o.position.z), help: o, fresh: true }
    }
  }
  function friend(b, now) {
    const M = night(), a = b.a, e = b.errand
    if (b.home) { b.home = false; post(b, now); return 2 }
    const q = M.near(a); if (q && (e?.help || !M.downs.get(q).helper) && danger(b, q) < 3) { M.help(a, q); b.look.c = null; b.look.yaw = Math.atan2(a.position.x - q.position.x, a.position.z - q.position.z); b.look.pitch = -0.5; b.look.at = now + 0.3; b.look.fast = b.crouch = true; return 1 } // on one knee beside them
    const out = M.tail && M.sides.length && squads.blue.bots.indexOf(b) !== 1 && !M.downs.size
    if (out) { if (!e && !b.order) return 0; b.errand = b.order = null; return 2 } // the last few: go and get them
    b.order ||= order(place(), 'guard')
    if (!e) { post(b, now); return 2 }
    if (e.help) {
      const o = e.help; if (!o.down || !o.alive) { post(b, now); return 2 }
      if (Math.hypot(X[e.n] - o.position.x, Z[e.n] - o.position.z) > 1.6) { e.n = tac.nearest(o.position.x, o.position.y, o.position.z); return 2 }
      return e.fresh || b.mode === 'hold' ? 2 : 0
    }
    if (M.stealing && !e.rush) { post(b, now, true); return 2 }
    if (e.fresh) return 2
    if (now > e.until && (b.mode === 'hold' || b.arrived)) { post(b, now); return 2 }
    return 0
  }

  // ---- theirs ----
  function foe(b, now) {
    const M = night(), p = place(), a = b.a, e = b.errand
    if (b.scout) { if (e) return e.fresh ? 2 : 0; if (now < b.until2 && !M.tail) return 0; b.order = order(p, 'take'); b.errand = { n: pick(p.nooks), since: now, fresh: true }; return 2 }
    if (!e) { b.errand = { n: pick(p.nooks), since: now, fresh: true }; return 2 }
    if (e.king) {
      const k = M.king; if (!k?.alive) { b.errand = { n: pick(p.nooks), since: now, fresh: true }; return 2 }
      if (Math.hypot(X[e.n] - k.position.x, Z[e.n] - k.position.z) > 5) { const s = rand(0, 6.28), r = rand(2, 3.6); e.n = tac.nearest(k.position.x + Math.cos(s) * r, k.position.y, k.position.z + Math.sin(s) * r); return 2 }
      return e.fresh ? 2 : 0
    }
    if (e.fresh) return 2
    if (e.gate) {
      const near = to(b, e.n) < 4.5; if (near && !e.wait) e.wait = now + rand(...M.level.gather)
      if ((e.wait && now > e.wait) || now - e.since > 30 || M.tail) { b.errand = { n: pick(p.nooks), since: now, fresh: true }; return 2 }
      return 0
    }
    if (to(b, e.n) < 2.5 && now > (e.next ||= now + rand(4, 9))) { b.errand = { n: pick(p.nooks), since: now, fresh: true }; return 2 }
    return 0
  }

  /** Asked at every thought with nobody in sight, like orders.work: 0 go on, 1 stand still here, 2 there is a new goal. */
  const work = (b, now) => (b.a.down ? 1 : b.team === 'blue' ? friend(b, now) : foe(b, now))
  let nextAt = 0
  function update(now) { if (now < nextAt && nextAt - now < 1) return; nextAt = now + 0.35; for (const s of [squads.blue, squads.red]) for (const b of s.bots) skill(b); rescues(now) }
  /** Taken off the map without a shot. */
  function gone(a) { squads.blue.died(a); const b = ctx.ai.brains.get(a); if (b) { b.sq.dropTraffic(b.traffic, 1); tac.cancel(b.req); b.goal = b.spot = -1; b.mode = 'dead'; b.target = null } }
  return { homes, look, grounds, enlist, pistol, work, update, gone }
}
