// The mode "The Long Night": you and three friends keep the warehouse with Santa's presents until the sun comes up. Ten waves, a pause after each one.
// Rules only: no drawing, no sound, nothing of three.js, so plain Node can play hundreds of nights (tools/night/nights.mjs).
//
//   Down, not dead    One of the four who is hit to zero lies down, crawls and has a pistol for NIGHT.down seconds. Nobody can hurt them there, and enemies
//                     leave them alone. A friend who holds X beside them gets them up again. Otherwise they are out until the wave is over.
//   Lost              when none of the four is on their feet, or when the last present has been carried off.
//   Presents          enough enemies inside the warehouse with none of us on their feet in there carry one off after a while.
//
// ctx.match.night is this object while the mode is played, otherwise null. Where people start, and what bots want, is worked out in src/ai/night.js.
//   night:calm { wave }   night:wave { wave name sides }   night:call { line }   night:down { actor by }   night:helping { actor by }   night:up { actor by }
//   night:side { side }   some of them come from another side than was told, because you stand in plain sight of where they would have started
//   night:out { actor }   night:thieves { on }   night:stolen { left }   night:last { left }   night:king { actor }   night:dawn {}
import { WH } from '../world/const.js'

export const NIGHT = {
  friends: ['ar', 'lmg', 'smg', 'ar'],      // what ours carry; the last one is only there in tests, in the player's place
  waves: 10, calm: 20, first: 14,          // how many; seconds of rest between two, and before the first
  cap: 12,                                 // enemies alive at once, wooden ones included
  down: 25, help: 3, half: 50, reach: 1.9, // seconds on the ground, seconds to help somebody up, health after it, metres
  presents: 3, steal: 20, thieves: 3, wood: 2, back: 2, // presents, seconds to carry one off, how many it takes, what a wooden one counts for, how much faster it slides back
  tail: 3, late: 70, end: 150,             // that few left, or that long into a wave: they come running and are seen on the map. After `end` whoever nobody sees has run off
  far: 21,                                 // nobody starts nearer to one of us than this
  king: 1.5,                               // his life, counted in ordinary nutcrackers
}
/**
 * What the three settings change: how many come, how hard they hit, how good they are (0 like the easy soldiers of the other modes, 1 the normal, 2 the hard
 * ones, anything in between), how long they gather at the door before they push in (seconds), their life.
 */
export const LEVELS = {
  recruit: { count: 0.75, damage: 0.36, skill: 0, gather: [5, 10], life: 85 },
  regular: { count: 0.95, damage: 0.37, skill: 0.13, gather: [2, 6], life: 90 },
  veteran: { count: 1.05, damage: 0.4, skill: 0.31, gather: [0.5, 2.5], life: 95 },
}
const MIXED = ['ar', 'smg', 'ar', 'shotgun', 'lmg', 'ar', 'dmr', 'smg']
/**
 * n: how many soldiers (normal). sides: how many sides they come from, or which. squad, gap: so many at a time, seconds between two squads.
 * scouts: marksmen among them. nuts: nutcrackers. guards: that many stay with the King.
 */
export const WAVES = [
  { name: 'A knock at the door', line: 'A few of them. Stay close to the presents', n: 6, sides: 1, guns: ['ar', 'smg', 'ar', 'shotgun'], squad: 3, gap: 8 },
  { name: 'Two doors', line: 'They come from two sides', n: 8, sides: 2, guns: MIXED, squad: 4, gap: 9 },
  { name: 'Runners', line: 'Fast ones with light guns. Do not let them in', n: 10, sides: 2, guns: ['smg'], squad: 5, gap: 10 },
  { name: 'Eyes in the woods', line: 'Marksmen among the trees. Look for the glint', n: 6, sides: ['woods', 1], guns: MIXED, squad: 3, gap: 10, scouts: 3 },
  { name: 'Whiteout', line: 'They come with the blizzard. You will not see them far', n: 9, sides: 2, guns: MIXED, squad: 3, gap: 7, storm: true },
  { name: 'The wooden giant', line: 'A nutcracker. The key in its back is its weak spot', n: 7, sides: 2, guns: MIXED, squad: 4, gap: 12, nuts: 1 },
  { name: 'From every side', line: 'All doors at once', n: 13, sides: ['west', 'east', 'village', 'ship'], guns: MIXED, squad: 7, gap: 14 },
  { name: 'Two of a kind', line: 'Two nutcrackers, one from each side', n: 5, sides: ['west', 'east'], guns: MIXED, squad: 3, gap: 12, nuts: 2 },
  { name: 'Blind night', line: 'Marksmen, and the blizzard is back', n: 11, sides: ['woods', 2], guns: MIXED, squad: 4, gap: 10, scouts: 3, storm: true },
  { name: 'The Nutcracker King', line: 'Bring him down, and the sun comes up', n: 8, sides: 2, guns: MIXED, squad: 3, gap: 11, king: true, guards: 3 },
]
export const SIDES = { west: 'the west', east: 'the east', woods: 'the woods', village: 'the village', ship: 'the ship' }
const BELL = [0, 8.6, -70.8]

const BODY = [1.6, 0.6, 1.1, 0.2, 1.78], TALL = [1.6, 2.5, 0.9, 2.1, 0.3], WIDE = [0, -0.32, 0.32], FINE = [0, -0.32, 0.32, -0.16, 0.16] // where on a body the eyes are asked, in metres
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1], LEGS = [0.42, 0.7, 0.95, 1.2, 1.42] // how far a falling body is turned to find room (radians), and where its legs are (metres behind the eyes)
const STEPS = (top, k) => Array.from({ length: k }, (_, i) => 0.12 + (top - 0.12) * i / (k - 1)), BODY2 = STEPS(1.8, 9), TALL2 = STEPS(2.55, 12) // and more closely for the player
export function createNight(ctx, m, { spawn, finish, give }) {
  const { events, actors, input } = ctx, player = ctx.player.actor, zone = ctx.world.zones?.find((z) => z.id === 'warehouse')
  const queue = [], downs = new Map(), asked = new Map(), feet = player.position.clone(), from = feet.clone(), to = feet.clone()
  let level = LEVELS.regular, stateAt = 0, lastSide = null, anchor = null, spawnTry = 0, allDown = 0, kept = null, fled = 0
  const n = {
    rules: NIGHT, waves: NIGHT.waves, list: WAVES, state: 'off', wave: 0, startsAt: 0, sides: [], line: '', name: '', presents: NIGHT.presents, steal: 0, thieves: 0, stealing: false,
    king: null, tail: false, left: 0, downs, helps: [], done: 0, reason: null, ran: 0, startedAt: 0, endedAt: 0, watch: null, get level() { return level }, zone,
    get us() { return actors.list.filter((a) => a.team === 'blue') }, get them() { return actors.list.filter((a) => a.team === 'red') },
    /** How exciting it is, 0 to 1, for the music. */ get heat() { return n.king?.alive ? 0.3 + 0.7 * (1 - n.king.health / n.king.maxHealth) : 0 },
    /** How long the night has lasted. */ get time() { return (n.endedAt || ctx.time.now) - n.startedAt },
    /** Seconds since the wave or the pause began. */ get since() { return ctx.time.now - stateAt }, /** Seconds of rest left. */ get rest() { return n.state === 'calm' ? Math.max(0, n.startsAt - ctx.time.now) : 0 },
    begin, reset, update, catches, near, help, inside, up: (a) => a.alive && !a.down, ready: !!zone,
    /** For tests: straight to this wave. */ skip(w) { for (const a of n.them) if (a.alive) bench(a); queue.length = 0; n.wave = w - 1; calm(3) },
  }
  const say = (text, kind = 'info') => m.announce(text, kind), rand = (a, b) => a + Math.random() * (b - a)
  const the = (a) => (a === player ? 'You' : a.name)

  // ---- the course of the night ----
  function reset() {
    for (const [a] of downs) lift(a); downs.clear(); asked.clear(); queue.length = 0; kept = n.again = null
    Object.assign(n, { state: 'off', wave: 0, sides: [], line: '', name: '', presents: NIGHT.presents, steal: 0, thieves: 0, stealing: false, king: null, tail: false, left: 0, helps: [], done: 0, reason: null, ran: 0, endedAt: 0 }); lastSide = anchor = n.round = null; allDown = 0; fled = 0
  }
  /** Everybody is there: ours stand round the presents, theirs wait outside the world. */
  function begin(difficulty) {
    level = LEVELS[difficulty] || LEVELS.regular
    for (const a of n.us) a.damageScale = 1
    for (const a of n.them) { a.damageScale = level.damage; bench(a) }
    n.startedAt = ctx.time.now; calm(NIGHT.first)
  }
  function calm(rest) {
    const now = ctx.time.now; n.state = 'calm'; stateAt = now; n.startsAt = now + rest; n.tail = false; n.king = null; n.steal = 0; n.wave++
    const w = WAVES[n.wave - 1]; n.name = w.name; n.line = w.line; n.sides = choose(w.sides)
    // whoever fell comes back, whoever lies gets up, and all pockets are full again
    for (const [a] of [...downs]) rise(a, null)
    for (const a of n.us) if (!a.alive || n.wave === 1) spawn(a, home(a)); else a.health = a.maxHealth
    ctx.weapons.refill?.()
    if (n.wave > 1) { if (m.drops && !m.drops.live) m.drops.begin({ at: nearest() }); if (w.storm) n.stormAt = n.startsAt - 9 } else n.stormAt = 0
    if (!w.storm) n.stormAt = 0
    events.emit('night:calm', { wave: n.wave })
  }
  /** The supply place that is closest to the warehouse and has not been used last. */
  function nearest() { const L = (ctx.world.drops || []).map((p, i) => { p = p.position || p; return [i, Math.hypot(p.x, p.z) + (i === n.lastDrop ? 99 : 0) + Math.random() * 9] }).sort((a, b) => a[1] - b[1]); return (n.lastDrop = L[0]?.[0]) }
  function choose(sides) {
    const free = ['west', 'east', 'village', 'ship'].filter((s) => s !== lastSide), out = [], any = (k) => { while (k-- > 0 && free.length) out.push(free.splice(Math.floor(Math.random() * free.length), 1)[0]) }
    if (typeof sides === 'number') any(sides); else for (const s of sides) if (typeof s === 'number') any(s); else out.push(s)
    lastSide = out.length === 1 ? out[0] : null; return out
  }
  function wave() {
    const now = ctx.time.now, w = WAVES[n.wave - 1], count = Math.max(3, Math.round(w.n * level.count)), S = n.sides; n.state = 'wave'; n.round = null; stateAt = now; queue.length = 0
    let k = 0, squad = 0; const add = (o) => queue.push({ at: now, ...o })
    if (w.king) add({ king: true, nut: true, gun: 'ar', side: S[0] })
    for (let i = 0; i < (w.nuts || 0); i++) add({ nut: true, gun: 'ar', side: S[i % S.length], at: now + i * 5 })
    const scouts = w.scouts ? Math.max(1, Math.round(w.scouts * level.count)) : 0; for (let i = 0; i < scouts; i++) add({ gun: 'sniper', side: 'woods', at: now + i * 2 })
    const plain = typeof w.sides === 'object' && w.scouts ? S.filter((s) => s !== 'woods') : S
    while (k < count) { for (let i = 0; i < w.squad && k < count; i++, k++) add({ gun: w.guns[k % w.guns.length], side: plain[(w.squad > 5 ? k : squad) % plain.length], squad: squad * 10 + (w.squad > 5 ? k % plain.length : 0), guard: w.guards > k, at: now + squad * w.gap + i * 0.35 }); squad++ }
    queue.sort((a, b) => a.at - b.at); anchor = {}
    events.emit('bell:toll', { position: feet.clone().set(...BELL), strength: 0.9 })
    events.emit('night:wave', { wave: n.wave, name: w.name, sides: S })
  }
  function over() {
    n.done = m.scores.blue = n.wave; events.emit('night:over', { wave: n.wave })
    if (n.wave >= NIGHT.waves) { for (const [a] of [...downs]) rise(a, null); n.state = 'won'; n.reason = 'dawn'; n.endedAt = ctx.time.now; events.emit('night:dawn', {}); return finish('dawn', 'blue') }
    calm(NIGHT.calm)
  }
  function lose(reason) { n.state = 'lost'; n.reason = reason; n.endedAt = ctx.time.now; finish(reason, 'red') }

  // ---- who comes, and from where ----
  /** Off the map until needed again. */
  function bench(a) { if (a.alive) ctx.ai?.orders?.night?.gone?.(a); a.alive = false; a.diedAt = -99; a.position.set(0, -50, 0); a.velocity.set(0, 0, 0); a.king = a.guard = false; a.wave = 0 }
  function home(a) {
    const spots = ctx.ai?.orders?.night?.homes?.() || []; if (!spots.length) return actors.pickSpawn(a.team, a)
    const s = spots[n.us.indexOf(a) % spots.length], own = a === player; return { position: feet.clone().set(s.x, s.y + 0.02, s.z), yaw: own ? ctx.ai.orders.night.look(n.sides[0]) : s.yaw }
  }
  const alive = () => { let k = 0; for (const a of actors.list) if (a.team === 'red' && a.alive) k++; return k }
  /** Can any of us see somebody appear here? The whole body counts, from the boots to the hat and from shoulder to shoulder: a strip of coat between two crates is enough. */
  function seen(x, y, z, tall) {
    for (const a of actors.list) {
      if (a.team !== 'blue' || !a.alive) continue
      if (Math.hypot(a.position.x - x, a.position.z - z) < NIGHT.far) return true
      a.eye(from); const dx = x - from.x, dz = z - from.z, l = Math.hypot(dx, dz) || 1
      const own = a === n.us[0]; for (const h of own ? (tall ? TALL2 : BODY2) : tall ? TALL : BODY) for (const s of own ? FINE : WIDE) if (ctx.physics.lineClear(from, to.set(x - dz / l * s, y + h, z + dx / l * s), 'blocksSight')) return true
    }
    return false
  }
  function start(q) {
    const G = ctx.ai?.orders?.night?.grounds?.(); if (!G) return null
    const wait = ctx.time.now - q.at, side = wait > 5 ? Object.keys(SIDES)[spawnTry % 5] : q.side, list = G[side]?.[q.nut ? 'wood' : 'all']; spawnTry++; if (!list?.length) return null
    const near = !q.nut && anchor[q.squad]
    for (let i = 0; i < 5; i++) {
      const p = list[Math.floor(Math.random() * list.length)]; if (near && i < 4 && Math.hypot(p.x - near.x, p.z - near.z) > 9) continue
      let free = true; for (const a of actors.list) if (a.alive && Math.hypot(a.position.x - p.x, a.position.z - p.z) < 1.5) free = false
      if (free && !seen(p.x, p.y, p.z, q.nut)) { q.side = side; return p }
    }
    return null
  }
  /** At most one a frame, as soon as there is room for them. */
  function feed() {
    const now = ctx.time.now, i = queue.findIndex((q) => q.at <= now); if (i < 0 || alive() >= NIGHT.cap) return
    const q = queue[i], a = n.them.find((o) => !o.alive && now - o.diedAt > 2.5); if (!a) return
    if (q.nut && !(ctx.ai?.nuts?.heavy?.ready ?? true)) return
    const p = start(q); if (!p) return
    if (q.squad !== undefined) anchor[q.squad] = p
    if (!n.sides.includes(q.side) && n.round?.side !== q.side) { n.round = { side: q.side, at: now }; events.emit('night:side', { side: q.side }) }
    queue.splice(i, 1); a.weaponId = a.soldierGun = q.gun; a.ownGun = null; a.king = !!q.king; a.guard = !!q.guard; a.wave = n.wave; a.side = q.side
    if (q.nut) m.kinds.next.add(a)
    a.maxHealth = level.life; const yaw = Math.atan2(p.x, p.z); actors.spawn(a, { position: feet.clone().set(p.x, p.y + 0.02, p.z), yaw })
    if (a.kind !== 'nutcracker') a.maxHealth = a.health = level.life
    if (q.king) { a.maxHealth = a.health = Math.round(a.maxHealth * NIGHT.king); a.worth = 1000; n.king = a; events.emit('night:king', { actor: a }) }
    if (q.nut) events.emit('nutcracker:come', { actors: [a] })
  }
  /** The last ones: nobody should have to look for them. */
  function last() {
    const now = ctx.time.now, few = n.left <= NIGHT.tail && !queue.length && n.since > 8, tail = few || n.since > NIGHT.late
    if (tail && !n.tail) { n.tail = true; if (few && n.left) events.emit('night:last', { left: n.left }) }
    if (n.tail && !((ctx.weather?.storm || 0) > 0.3)) m.uavUntil.blue = Math.max(m.uavUntil.blue, now + 0.6)
    if (n.since > NIGHT.end) for (const a of n.them) if (a.alive && !seen(a.position.x, a.position.y, a.position.z, a.kind === 'nutcracker')) { bench(a); n.ran++ } else if (a.alive && a.kind === 'nutcracker' && now >= (n.unwind || 0)) { n.unwind = now + 1; ctx.combat.damage(a, a.maxHealth * 0.3, { attacker: null, weaponId: 'fall', part: 'torso' }) } // its spring runs down
  }

  // ---- down, not dead ----
  /** Called by combat.js when somebody has no life left. True: they are down, not dead. */
  function catches(a, by, info) {
    if (a.team !== 'blue' || a.position.y < ctx.world.bounds.min.y - 5 || (n.state !== 'wave' && n.state !== 'calm')) return false
    const d = a.down; if (d) { if (d.out) return false; a.health = 1; return true }
    a.health = 1; a.protectedUntil = Infinity; a.downs = (a.downs || 0) + 1
    downs.set(a, (a.down = { actor: a, at: ctx.time.now, left: NIGHT.down, helper: null, help: 0, by: by || null, info: { weaponId: info?.weaponId, part: 'torso' }, fresh: true, out: false })); return true
  }
  /**
   * Down to where the legs have room: a step to the side, or turned, by as little as it takes. With the legs in a wall nobody could crawl.
   * In the air, or where nothing fits, straight down. Gives back how far the body was turned.
   */
  function fall(a) {
    const P = ctx.posture, yaw = a.yaw; if (a.climb) ctx.climb?.letGo(a); let by = 0
    if (a.grounded) for (const t of TURNS) { a.yaw = yaw + t; if (P.down(a, { from: 'fall' })) { by = t; break } }
    if (!by) a.yaw = yaw; P.pin(a); return by
  }
  /** Lying there: is something in the way of the legs? */
  function caught(a) {
    const p = a.position, x = Math.sin(a.prone.yaw), z = Math.cos(a.prone.yaw)
    for (const l of LEGS) { const g = ctx.physics.groundAt(p.x + x * l, p.z + z * l, p.y + 0.34, 1), y = (g ? g.y : p.y) + 0.49; from.set(p.x + x * l, y, p.z + z * l); if (ctx.physics.resolveSphere(from, 0.2) && Math.hypot(from.x - p.x - x * l, from.z - p.z - z * l) > 0.02) return true }
    return false
  }
  /** The look follows a body that had to turn as it fell. */
  const swing = (a, d, by) => { if (by) { if (a === player) { d.turn = { to: a.yaw, by, at: ctx.time.now }; a.yaw -= by } } }
  function turn(a, d) { const t = d.turn, k = Math.min(1, (ctx.time.now - t.at) / 0.35); a.prone.yaw = t.to; a.yaw = t.to - t.by * (1 - k * k * (3 - 2 * k)); if (k >= 1) d.turn = null }
  /** On the ground, with the pistol. Done in the next step, when nobody is in the middle of a shot. */
  function lay(a, d) {
    d.fresh = false; a.streak = 0; d.lies = a.grounded && !a.climb; swing(a, d, fall(a))
    if (a === player) {
      const W = ctx.weapons; kept = { special: n.again || null, grenades: W.grenades }; n.again = null; input.dropAim?.()
      if (W.special && W.special !== 'pistol') { const r = W.ammo[W.special]; kept.special = { id: W.special, mag: r.mag, reserve: r.reserve } }
      W.grenades = 0; m.targeting = null; W.giveSpecial?.('pistol', { reserve: 117 })
    } else ctx.ai?.orders?.night?.pistol?.(a, true)
    events.emit('night:down', { actor: a, by: d.by }); say(a === player ? 'You are down. A friend can help you up' : `${a.name} is down`, 'bad')
  }
  /** Up again as far as the rules go: the marks are gone, the hands have their own gun back. */
  function lift(a) {
    a.down = null; a.pinned = false
    if (a !== player) { ctx.ai?.orders?.night?.pistol?.(a, false); return }
    const W = ctx.weapons; if (!kept) return
    if (W.special === 'pistol' && W.ammo) W.ammo.pistol.mag = W.ammo.pistol.reserve = 0
    W.grenades = kept.grenades; n.again = kept.special; kept = null
  }
  function rise(a, by) {
    const d = downs.get(a); downs.delete(a); asked.delete(a); lift(a); if (!a.alive) return
    ctx.posture.release(a, 'crouch'); a.health = by ? NIGHT.half : a.maxHealth; a.protectedUntil = ctx.time.now + 1.5; a.lastHurtAt = ctx.time.now
    if (by) { n.helps.push({ by, actor: a, wave: n.wave }); by.helped = (by.helped || 0) + 1; give(by, 'help'); say(by === player ? `You helped ${a.name} up` : `${by.name} helped ${a === player ? 'you' : a.name} up`, 'good') }
    if (d) events.emit('night:up', { actor: a, by })
  }
  /** Is this one close enough to help somebody up? Returns who. A lying body counts all along its length. */
  function near(a) {
    if (!a.alive || a.down || a.climb) return null; let best = null, bd = NIGHT.reach
    for (const [o, d] of downs) {
      if (d.fresh || Math.abs(o.position.y - a.position.y) > 1.2) continue
      const s = Math.sin(o.prone.yaw), c = Math.cos(o.prone.yaw), x = a.position.x - o.position.x, z = a.position.z - o.position.z, k = Math.max(0, Math.min(1.3, x * s + z * c)), l = Math.hypot(x - s * k, z - c * k); if (l < bd) { bd = l; best = o }
    }
    return best
  }
  /** Said again and again by whoever helps: the player at every picture, bots at every thought. */
  function help(a, o) { if (!downs.has(o) || near(a) !== o) return false; asked.set(a, { o, t: ctx.time.now }); return true }
  const helps = (a, o) => { const q = asked.get(a); return !!q && q.o === o && ctx.time.now - q.t < (a === player ? 0.12 : 0.6) && n.up(a) && near(a) === o }
  function hands() {
    const o = near(player); if (!o || m.targeting) return
    const other = downs.get(o).helper; if (other && other !== player) return void ctx.ui.prompt?.('', `${other.name} is helping ${o.name} up`)
    const on = input.active && input.down('interact') && !input.down('fire')
    if (!on) ctx.ui.prompt?.('X', `Hold to help ${o.name} up`); else { help(player, o); ctx.player.handsBusy = Math.max(ctx.player.handsBusy, 0.92) }
  }
  function lying(dt) {
    const now = ctx.time.now; if (player.alive && !player.down) hands()
    for (const [a, d] of [...downs]) {
      if (!a.alive) { downs.delete(a); a.down = null; if (a === player) kept = null; continue } // fell out of the world
      if (d.fresh) lay(a, d)
      if (d.turn) turn(a, d)
      if (!d.lies && a.grounded && a.lying && !a.prone.busy) { d.lies = true; if (caught(a)) { ctx.posture.clear(a); a.pinned = false; swing(a, d, fall(a)); a.prone.s = 0.38 } } // came down from somewhere, on to something
      a.protectedUntil = Infinity; a.lastHurtAt = now; a.health = 1; if (a === player) ctx.player.moveScale *= 0.62
      if (a === player && kept && ctx.weapons.grenades < 0) { kept.grenades = Math.max(0, kept.grenades + ctx.weapons.grenades); ctx.weapons.grenades = 0 } // one was in the hand already and is thrown now
      if (d.helper && !helps(d.helper, a)) d.helper = null
      if (!d.helper) for (const [b] of asked) if (helps(b, a)) { d.helper = b; events.emit('night:helping', { actor: a, by: b }); break }
      if (d.helper) { d.help += dt / NIGHT.help; if (d.help >= 1) rise(a, d.helper); continue }
      d.help = Math.max(0, d.help - dt / NIGHT.help); d.left -= dt; if (d.left > 0) continue
      d.out = true; a.protectedUntil = 0; ctx.combat.damage(a, 999, { attacker: d.by, ...d.info }); downs.delete(a); a.down = null; if (a === player) kept = null
      events.emit('night:out', { actor: a }); say(a === player ? 'You are out until the wave is over' : `${a.name} is out until the wave is over`, 'bad')
    }
    if (n.again && player.alive && !player.down && !ctx.weapons.special) { const s = n.again; n.again = null; ctx.weapons.giveSpecial?.(s.id, s) }
  }

  // ---- the presents ----
  /** Is this one inside the warehouse, between its four walls? Both floors count. (The place in the mode Hold is only the middle of it.) */
  function inside(a) { const p = a.position; return Math.abs(p.x) < WH.x && Math.abs(p.z) < WH.z && p.y > -0.5 && p.y < WH.eaves }
  function presents(dt) {
    let us = 0, them = 0; for (const a of actors.list) if (a.alive && inside(a)) { if (a.team === 'red') them += a.kind === 'nutcracker' ? NIGHT.wood : 1; else if (!a.down) us++ }
    n.thieves = them; const on = them >= NIGHT.thieves && us === 0
    if (on !== n.stealing) { n.stealing = on; events.emit('night:thieves', { on }); if (on && ctx.time.now - (n.toldAt ?? -99) > 12) { n.toldAt = ctx.time.now; say('They are taking a present. Get inside', 'bad') } }
    n.steal = Math.max(0, n.steal + (on ? dt : -dt * NIGHT.back)); if (n.steal < NIGHT.steal) return
    n.steal = 0; n.presents--; m.scores.red = NIGHT.presents - n.presents; events.emit('night:stolen', { left: n.presents })
    if (n.presents <= 0) return lose('presents')
    say(n.presents === 1 ? 'They took a present. One left' : `They took a present. ${n.presents} left`, 'bad')
  }

  function update(dt) {
    const now = ctx.time.now; if (n.state !== 'calm' && n.state !== 'wave') return
    if (n.stormAt && now >= n.stormAt) { n.stormAt = 0; m.storm?.begin() }
    lying(dt)
    if (!n.us.some(n.up)) { allDown += dt; if (allDown > 0.9) return lose('fallen') } else allDown = 0
    if (n.state === 'calm') { n.left = 0; if (now >= n.startsAt) wave(); return }
    feed(); n.left = alive() + queue.length; last(); presents(dt); if (n.state !== 'wave') return
    if (!queue.length && !alive()) over()
  }
  return n
}
