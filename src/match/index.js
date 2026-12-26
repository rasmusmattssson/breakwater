import { WEAPONS, PRIMARIES, SECONDARIES } from '../shared/weaponData.js'
import { PROFILE } from '../ai/config.js'
import { createMedals } from './medals.js'
import { createStreaks } from './streaks.js'
import { createHold } from './hold.js'
import { createDrops } from './drops.js'
import { createStorm } from './storm.js'
import { createKinds } from './kinds.js'
import { createNight } from './night.js'

// Three modes, Hold, Team Deathmatch and The Long Night: menu -> countdown -> playing -> ended -> menu, or straight into the next match.
// Extra events next to those in CONTRACT.md:
//   match:points { actor points reason('kill'|'assist') victim }   match:medal { actor medal name points }
//   hold:taking { place team }   hold:lost { place team by }   hold:taken { place team by }   hold:contested { place team }   hold:clear { place team }
const NAMES = {
  blue: ['Holly', 'Jingle', 'Frost', 'Noel', 'Ivy', 'Tinsel', 'Juniper', 'Pine'],
  red: ['Humbug', 'Coal', 'Icicle', 'Grump', 'Soot', 'Nettle', 'Switch', 'Bramble', 'Cinder', 'Sleet', 'Murk', 'Thorn'],
}
// what the bots carry. The two newer guns come in as soon as src/ai/config.js says how bots should use them
// The same eight guns in the same order on both sides, counting a rifle for the player. The number of a bot decides where it starts and which place it
// goes to first, so another gun, or the same in another order, moves the share of wins by several per cent (tools/hold/matches.mjs)
const GUNS = ['ar', 'smg', 'lmg', 'sniper', 'shotgun', 'dmr', 'ar', 'ar']
const MIX = PROFILE.dmr && PROFILE.lmg ? { blue: GUNS, red: GUNS }
  : { blue: ['ar', 'smg', 'ar', 'sniper', 'shotgun'], red: ['ar', 'smg', 'ar', 'shotgun', 'smg', 'sniper'] }
// `level` says in plain words what the name means
export const DIFFICULTIES = { recruit: { name: 'Nice', level: 'Easy', damageScale: 0.55 }, regular: { name: 'Naughty', level: 'Normal', damageScale: 0.65 }, veteran: { name: 'Krampus', level: 'Hard', damageScale: 0.75 } }
/** `limits` and `times` are what the lobby offers. The first mode is what a new player gets. */
export const MODES = {
  hold: { id: 'hold', name: 'Hold', scoreLimit: 200, timeLimit: 900, limits: [100, 200, 300], times: [600, 900, 1200], last: 20 },
  tdm: { id: 'tdm', name: 'Team Deathmatch', scoreLimit: 75, timeLimit: 600, limits: [50, 75, 100], times: [300, 600, 900], last: 5 },
  night: { id: 'night', name: 'The Long Night', scoreLimit: 1e9, timeLimit: 1e9, limits: [], times: [], last: 0 }, // ten waves (night.js): neither score nor clock ends it
}
/** What the lobby offers. */
export const OFFERED = Object.keys(MODES)
export const CLASSES = [
  { id: 'ar', name: 'Rifleman', text: 'Good at any range. The safe gift' },
  { id: 'smg', name: 'Runner', text: 'Fast as a reindeer. Best up close' },
  { id: 'shotgun', name: 'Breacher', text: 'Owns doors, corners and chimneys' },
  { id: 'sniper', name: 'Marksman', text: 'Silent night. One round, one kill' },
]
const COUNTDOWN = 3, RESPAWN = 3.8, EARLY_RESPAWN = 1.5
const SLOW = 0.25, SLOW_TIME = 1.3 // slow motion on the last kill

export default function createMatch(ctx) {
  const { events, actors, input } = ctx
  const player = ctx.player.actor
  const m = {
    state: 'menu', modeId: 'tdm', mode: MODES.tdm.name, modes: MODES, hold: null, scores: { blue: 0, red: 0 }, scoreLimit: 75, timeLimit: 600, timeLeft: 600, countdown: 0, get lastPoints() { return MODES[m.modeId].last }, // that many points before the end the music starts
    winner: null, endReason: null, endedFor: 0, finalTable: null, respawnIn: 0, canRespawn: false, uavUntil: { blue: 0, red: 0 },
    night: null, catches: null, // both only in The Long Night: its state, and what combat.js asks before somebody dies
    config: { difficulty: 'regular', mode: 'tdm', scoreLimit: 75, timeLimit: 600 }, stats: null, nextLoadout: null, classes: CLASSES,
    start, toMenu, update, setClass, setMix, table,
    /** 0..1, how much of the match is over: by the clock or by the score, whichever is further. */
    get progress() { return Math.min(1, Math.max(m.timeLimit > 0 && m.timeLimit < 1e8 ? 1 - m.timeLeft / m.timeLimit : 0, m.scoreLimit < 1e5 ? Math.max(m.scores.blue, m.scores.red) / m.scoreLimit : 0)) },
    /** What the player carries, in words: the class, or their own mix. */
    get loadoutName() { return ctx.loadout.own ? 'Your own mix' : CLASSES.find((c) => c.id === ctx.loadout.primary)?.name || WEAPONS[ctx.loadout.primary]?.name || '' },
    announce(text, kind = 'info') { events.emit('announce', { text, kind }) },
  }
  const respawnAt = new Map(), still = new Map()
  const rules = ctx.world.zones?.length ? createHold(ctx.world.zones) : null
  const medals = createMedals(ctx), streaks = createStreaks(ctx, m)
  const drops = m.drops = createDrops(ctx, m), storm = m.storm = createStorm(ctx, m), kinds = m.kinds = createKinds(ctx, m)
  const night = createNight(ctx, m, { spawn, finish, give: medals.give })
  let first = ctx.params.mode ?? new URLSearchParams(globalThis.location?.search || '').get('mode') // ?mode=hold for tests that start a match by themselves
  let leader = null, leadCallAt = -99, called = new Set(), scaleBefore = 1, warnedAt = {}
  freshStats()

  // The teams change ends from match to match, because the east is slightly better ground. Which end comes first is drawn by lot.
  // Tests (?auto, ?manual, plain Node) begin with blue in the west; ?turned=1 or 0 holds it for every match.
  let turned = false, begun = false
  function takeEnds() {
    const p = ctx.params, next = p.turned ?? (begun ? !turned : !(p.auto || p.manual) && Math.random() < 0.5), s = ctx.world.spawns
    begun = true; if (next !== turned) { turned = next; [s.blue, s.red] = [s.red, s.blue] }
  }
  function freshStats() { m.stats = { shots: 0, hits: 0, headshots: 0, bestStreak: 0, longest: 0, damage: 0, medals: {} } }
  function set(state) { m.state = state; events.emit('match:state', { state }) }

  function start(config = {}) {
    let mode = MODES[config.mode ?? first ?? m.config.mode] && rules ? config.mode ?? first ?? m.config.mode : 'tdm'; if (mode === 'night' && !night.ready) mode = 'tdm'
    first = null
    if (mode !== m.config.mode) Object.assign(m.config, { scoreLimit: MODES[mode].scoreLimit, timeLimit: MODES[mode].timeLimit })
    Object.assign(m.config, config, { mode })
    m.modeId = mode; m.mode = MODES[mode].name; m.hold = mode === 'hold' ? rules : null; night.reset(); m.night = mode === 'night' ? night : null; m.catches = m.night ? night.catches : null
    m.scoreLimit = m.config.scoreLimit; m.timeLeft = m.timeLimit = m.config.timeLimit
    clearAll(); takeEnds()
    if (ctx.world.zones?.some((z) => z.other)) { const there = ctx.params.square ?? ctx.rng() < 0.5; rules.move(there); events.emit('hold:moved', { there }) } // place C: at the gate or on the village square
    const n = ctx.params.bots ?? 15, blues = m.night ? Math.max(1, n - night.rules.cap) : Math.floor(n / 2), scale = (DIFFICULTIES[m.config.difficulty] || DIFFICULTIES.regular).damageScale
    for (let i = 0; i < n; i++) {
      const team = i < blues ? 'blue' : 'red', k = i < blues ? i : i - blues
      const a = actors.create({ name: NAMES[team][k % NAMES[team].length], team, weaponId: m.night && team === 'blue' ? night.rules.friends[k % 4] : MIX[team][k % MIX[team].length] })
      a.damageScale = scale
    }
    for (const a of actors.list) Object.assign(a, { kills: 0, deaths: 0, assists: 0, score: 0, streak: 0, bestStreak: 0, takes: 0, guards: 0, helped: 0, downs: 0, alive: false, diedAt: -99 })
    if (m.night) night.begin(m.config.difficulty); else for (const a of actors.list) spawn(a)
    for (const a of actors.list) if (a.isBot && a.alive) still.set(a, a.position.clone())
    if (ctx.params.auto) return play()
    m.countdown = COUNTDOWN
    set('countdown')
  }
  function play() {
    m.countdown = 0; still.clear()
    for (const a of actors.list) a.protectedUntil = ctx.time.now + 1.5
    set('playing')
  }
  function clearAll() {
    night.reset()
    for (const a of [...actors.list]) if (a.isBot) actors.remove(a)
    ctx.paused = false; ctx.timeScale = 1
    respawnAt.clear(); still.clear(); rules?.reset(); warnedAt = {}; medals.reset(); streaks.reset(); drops.reset(); storm.reset(); kinds.reset(); freshStats(); called = new Set(); leader = null; leadCallAt = -99
    m.scores.blue = m.scores.red = 0; m.winner = m.endReason = m.finalTable = null; m.endedFor = 0; m.respawnIn = 0; m.canRespawn = false; m.countdown = 0
  }
  function toMenu() {
    clearAll(); m.night = m.catches = null
    player.alive = false; player.diedAt = -99; player.position.set(0, -50, 0); player.health = player.maxHealth
    ctx.camera.fov = ctx.settings.fov; ctx.camera.updateProjectionMatrix()
    set('menu')
  }

  function spawn(a, at) {
    if (a === player) applyLoadout()
    respawnAt.delete(a)
    if (a.ownGun) { a.weaponId = a.ownGun; a.ownGun = null } // a bot that died with a gun out of a present
    actors.spawn(a, at || actors.pickSpawn(a.team, a))
  }
  function applyLoadout() { if (m.nextLoadout) { ctx.weapons.setLoadout(m.nextLoadout); m.nextLoadout = null } }
  /** Pick a class, with the guns as they come. Takes effect at once in the menu and before the start, otherwise at the next spawn. */
  function setClass(primary) { if (PRIMARIES.includes(primary)) choose({ primary, secondary: 'pistol', parts: {}, own: false }) }
  /** Your own mix: { primary, secondary, parts: { gunId: { sight, muzzle, mag } } }, see weapons/parts.js. Same timing as a class. */
  function setMix({ primary, secondary = 'pistol', parts = {} }) { if (PRIMARIES.includes(primary) && SECONDARIES.includes(secondary)) choose({ primary, secondary, parts, own: true }) }
  function choose(loadout) {
    m.nextLoadout = loadout
    events.emit('match:loadout', loadout)
    if (m.state === 'menu' || m.state === 'ended') applyLoadout()
    else if (m.state === 'countdown') { applyLoadout(); actors.spawn(player, { position: player.position.clone(), yaw: player.yaw }) }
  }
  function table() {
    return actors.list.map((a) => ({ id: a.id, name: a.name, team: a.team, isPlayer: a.isPlayer, alive: a.alive, weaponId: a.weaponId, kills: a.kills, deaths: a.deaths, assists: a.assists, score: a.score, bestStreak: a.bestStreak || 0, takes: a.takes || 0, guards: a.guards || 0, helped: a.helped || 0, downs: a.downs || 0 }))
      .sort((a, b) => b.score - a.score || b.kills - a.kills || a.deaths - b.deaths)
  }

  function finish(reason, winner) {
    const { blue, red } = m.scores
    m.winner = winner ?? (blue === red ? null : blue > red ? 'blue' : 'red')
    m.endReason = reason; m.endedFor = 0; m.finalTable = table()
    for (const a of actors.list) a.protectedUntil = Infinity
    streaks.stop(); drops.stop(); storm.stop()
    scaleBefore = ctx.timeScale; ctx.timeScale = scaleBefore * SLOW
    set('ended')
  }

  events.on('kill', (k) => {
    if (m.state !== 'playing') return
    const { victim, attacker } = k
    if (!m.night) respawnAt.set(victim, ctx.time.now + (victim === player ? RESPAWN : 3 + Math.random())) // in The Long Night whoever is out waits for the wave to end
    if (attacker) {
      if (!m.hold && !m.night) m.scores[attacker.team]++
      if (attacker.alive) attacker.bestStreak = Math.max(attacker.bestStreak || 0, attacker.streak)
    }
    if (attacker === player) {
      const s = m.stats
      if (k.headshot) s.headshots++
      if (player.alive) s.bestStreak = Math.max(s.bestStreak, player.streak)
      if (k.weaponId !== 'airstrike' && k.weaponId !== 'frag' && k.weaponId !== 'firework') s.longest = Math.max(s.longest, k.distance)
    }
    medals.onKill(k)
    if (m.hold && attacker) guard(k)
    streaks.onKill(k)
    if (m.hold || m.night) return
    if (attacker && m.scores[attacker.team] >= m.scoreLimit) finish('score')
    else if (attacker) callScore(attacker.team)
  })
  events.on('match:medal', ({ actor, medal }) => { if (actor === player) m.stats.medals[medal] = (m.stats.medals[medal] || 0) + 1 })
  events.on('damage', ({ victim, attacker, amount }) => { if (attacker === player && victim !== player && m.state === 'playing') m.stats.damage += amount + Math.min(0, victim.health) }) // below zero is overkill
  events.on('shot', ({ shooter, traces }) => {
    if (shooter !== player || m.state !== 'playing') return
    m.stats.shots++
    if (traces.some((t) => t.actor && t.actor.team !== player.team)) m.stats.hits++
  })
  events.on('launch:burst', ({ shooter, hits }) => { if (shooter === player && hits && m.state === 'playing') m.stats.hits++ }) // a snowball or a rocket hits later than it is fired

  events.on('settings', () => { if (m.state === 'menu') { ctx.camera.fov = ctx.settings.fov; ctx.camera.updateProjectionMatrix() } })

  // ---- Hold ----
  const the = (q) => 'the ' + q.name.toLowerCase()
  /** A kill in or at the door of a place: you guarded your own, or cleared theirs. */
  function guard({ victim, attacker }) {
    if (attacker === victim || attacker.team === victim.team) return
    const at = m.hold.at(victim.position), mine = m.hold.at(attacker.position)
    if (mine?.owner === attacker.team || at?.owner === attacker.team) { attacker.guards++; medals.give(attacker, 'guard') }
    else if (at && at.owner === victim.team) medals.give(attacker, 'clear')
  }
  function holdPlaces(dt) {
    const us = player.team
    for (const e of m.hold.step(dt, actors.list)) {
      const { type, place, team } = e, ours = team === us
      if (type === 'taken') {
        for (const a of e.by) { a.takes++; medals.give(a, 'take') }
        if (m.hold.held(team) === m.hold.places.length) { for (const a of e.by) medals.give(a, 'all'); m.announce(ours ? 'We hold all three places' : 'They hold all three places', ours ? 'good' : 'bad') }
        else m.announce(ours ? `We hold ${the(place)}` : `They took ${the(place)}`, ours ? 'good' : 'bad')
      } else if (type === 'taking' && !ours && place.owner === us && ctx.time.now - (warnedAt[place.id] ?? -99) > 14) { warnedAt[place.id] = ctx.time.now; m.announce(`They are taking ${the(place)}`, 'bad') }
      events.emit('hold:' + type, { place, team, by: e.by })
    }
    for (const t of ['blue', 'red']) {
      const s = Math.min(m.scoreLimit, Math.floor(m.hold.points[t] + 1e-9)); if (s === m.scores[t]) continue
      m.scores[t] = s; callScore(t)
    }
    const { blue, red } = m.hold.points
    if (Math.max(blue, red) >= m.scoreLimit && blue !== red) { if (m.scores.blue === m.scores.red) m.scores[blue > red ? 'red' : 'blue']--; finish('score') } // both at the line in the same instant: whoever had a hair more
  }

  const once = (key, fn) => { if (!called.has(key)) { called.add(key); fn() } }
  function callScore(team) {
    const us = team === player.team, left = m.scoreLimit - m.scores[team]
    if (m.hold) { if (left <= 25 && m.scoreLimit > 50) once(team + 25, () => m.announce(us ? '25 points to victory' : 'The Naughty List needs 25 points', us ? 'good' : 'bad')) }
    else if (left === 5 && m.scoreLimit > 10) once(team + 5, () => m.announce(us ? '5 kills to victory' : 'The Naughty List needs 5 kills', us ? 'good' : 'bad'))
    const lead = m.scores.blue === m.scores.red ? leader : m.scores.blue > m.scores.red ? 'blue' : 'red'
    if (lead !== leader) {
      if (m.scores.blue + m.scores.red > (m.hold ? 15 : 4) && ctx.time.now - leadCallAt > (m.hold ? 30 : 12)) { leadCallAt = ctx.time.now; m.announce(lead === player.team ? 'We took the lead' : 'The Naughty List took the lead', lead === player.team ? 'good' : 'bad') }
      leader = lead
    }
  }

  function update(dt) {
    if (m.state === 'countdown') {
      m.countdown = Math.max(0, m.countdown - dt)
      for (const [a, p] of still) if (a.position.distanceToSquared(p) > 0.0004) { a.position.copy(p); a.velocity.set(0, 0, 0) }
      if (m.countdown <= 0) play()
    } else if (m.state === 'playing') {
      m.timeLeft = Math.max(0, m.timeLeft - dt)
      streaks.update()
      if (m.state !== 'playing') return
      drops.update(dt); storm.update()
      if (m.timeLeft <= 60 && m.timeLimit > 60) once('60', () => m.announce('One minute left until midnight', 'info'))
      if (m.hold) { holdPlaces(dt); if (m.state !== 'playing') return }
      if (m.night) return night.update(dt)
      if (m.timeLeft <= 0) return finish('time')
      const since = ctx.time.now - player.diedAt
      m.canRespawn = !player.alive && since >= EARLY_RESPAWN
      if (m.canRespawn && input.active && input.pressed('use')) spawn(player)
      kinds.update() // who comes back as a nutcracker, and who waits a moment for the other team's
      for (const [a, at] of respawnAt) if (ctx.time.now >= at && !kinds.holds(a)) spawn(a)
      m.respawnIn = player.alive ? 0 : Math.max(0, (respawnAt.get(player) ?? 0) - ctx.time.now)
    } else if (m.state === 'ended') {
      m.endedFor += dt / ctx.timeScale; storm.update()
      if (m.endedFor > SLOW_TIME && ctx.timeScale < scaleBefore) ctx.timeScale = scaleBefore
      for (const a of actors.list) a.protectedUntil = Infinity
    }
  }
  return m
}
