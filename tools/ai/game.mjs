// Starts the real game core in plain Node, without a browser or any drawing, so whole matches run
// in seconds. World, match and weapons are the placeholders, or a map saved by dumpmap.mjs.
import * as THREE from 'three'
import fs from 'node:fs'
import { registerHooks } from 'node:module'
import { createEvents } from '../../src/core/events.js'
import { createRng } from '../../src/core/rng.js'
import { createPhysics, makeBox } from '../../src/core/physics.js'
import { createNav } from '../../src/core/nav.js'
import { createActors } from '../../src/core/actors.js'
import { createCombat } from '../../src/core/combat.js'
import { createPlayer } from '../../src/core/player.js'
import { WEAPONS } from '../../src/shared/weaponData.js'
import stubWorld from '../../src/stubs/world.js'
import stubWeapons from '../../src/stubs/weapons.js'
import stubMatch from '../../src/stubs/match.js'
import stubAI from '../../src/stubs/ai.js'
import { fakeGrenades } from './grenades.mjs'

export function fakeInput() {
  const held = new Set(), pressed = new Set(), released = new Set()
  return {
    lookX: 0, lookY: 0, wheel: 0, virtual: true, active: true,
    down: (a) => held.has(a), pressed: (a) => pressed.has(a), released: (a) => released.has(a),
    set(a, on) { if (on) { if (!held.has(a)) pressed.add(a); held.add(a) } else if (held.delete(a)) released.add(a) },
    clear() { held.clear(); pressed.clear(); released.clear() }, lock() {}, unlock() {},
    endFrame() { pressed.clear(); released.clear(); this.lookX = this.lookY = this.wheel = 0 },
  }
}

export function loadMap(file) {
  const d = JSON.parse(fs.readFileSync(file, 'utf8'))
  const v = (a) => new THREE.Vector3(...a)
  const e = new THREE.Euler()
  const colliders = d.colliders.map((c) => {
    e.setFromQuaternion(new THREE.Quaternion(...c.quat), 'YXZ')
    return makeBox({ ...c, size: c.half.map((h) => h * 2), rot: [e.x, e.y, e.z] })
  })
  const sp = (l) => l.map((s) => ({ position: v(s.position), yaw: s.yaw }))
  const g = d.shipGuns
  return {
    root: new THREE.Group(), colliders, bounds: new THREE.Box3(v(d.bounds.min), v(d.bounds.max)), spawns: { blue: sp(d.spawns.blue), red: sp(d.spawns.red) }, update() {},
    zones: (d.zones || []).map((z) => ({ ...z, box: new THREE.Box3(v(z.box.min), v(z.box.max)), ...(z.other ? { other: { ...z.other, box: new THREE.Box3(v(z.other.box.min), v(z.other.box.max)) } } : {}) })), ladders: (d.ladders || []).map((l) => ({ ...l, bottom: v(l.bottom), top: v(l.top) })),
    ziplines: (d.ziplines || []).map((z) => ({ from: v(z.from), to: v(z.to) })), drops: (d.drops || []).map(v), shipGuns: g ? { muzzle: v(g.muzzle), muzzles: g.muzzles.map(v), console: v(g.console) } : null,
  }
}

const SNAP = new URL('./maps/world.json', import.meta.url).pathname
/** The level that src/world builds right now. Its layout file needs no browser. */
export async function liveMap() {
  // parts of the level that do not exist yet count as empty
  registerHooks({ resolve(name, info, next) {
    try { return next(name, info) } catch (e) {
      if (!/src\/world\//.test(info.parentURL || '') || !name.startsWith('./')) throw e
      const id = name.slice(2, -3); console.error('map part missing:', name)
      return { url: `data:text/javascript,export function install${id[0].toUpperCase() + id.slice(1)}(){}`, shortCircuit: true }
    }
  } })
  // lettering is drawn on a canvas, which Node lacks: any sign gets a dummy picture area here
  const T = await import('../../src/world/signs.js').catch(() => ({}))
  for (const [o, v] of [[T.SIGN, [0, 0, 1, 1]], [T.SIGN_ASPECT, 1]]) if (o) Object.setPrototypeOf(o, new Proxy({}, { get: (_, k) => (typeof k === 'string' ? v : undefined) }))
  const L = (await import('../../src/world/layout.js')).buildLayout(createRng(4242))
  // keep a copy, so that --map world works while that module is being edited
  const r = (v) => v.toArray().map((x) => Math.round(x * 1e5) / 1e5), sp = (l) => l.map((q) => ({ position: r(q.position), yaw: q.yaw }))
  fs.writeFileSync(SNAP + process.pid, JSON.stringify({ colliders: L.colliders.map((c) => ({ center: r(c.center), half: r(c.half), quat: c.quat.toArray(), surface: c.surface, blocksMove: c.blocksMove, blocksBullets: c.blocksBullets, blocksSight: c.blocksSight, minimap: c.minimap })), bounds: { min: r(L.bounds.min), max: r(L.bounds.max) }, spawns: { blue: sp(L.spawns.blue), red: sp(L.spawns.red) } }))
  fs.renameSync(SNAP + process.pid, SNAP)
  return { root: new THREE.Group(), colliders: L.colliders, bounds: L.bounds, spawns: L.spawns, update() {} }
}

/**
 * mode: 'bots' = true 8 v 8 without the player, 'park' = player stands still in god mode, 'sim' = simulated player
 * map: 'arena', 'live' (src/world as it is now), 'world' (last copy of it) or a json file   ai: 'real' | 'stub'   weapons: ids handed out in turn
 * bots: how many   game: 'tdm' | 'hold', which rules to play   rules: true = the mode's own score and time limits (limit: another score limit)
 * own: true = every soldier carries what the match hands out
 */
export async function createGame({ seed = 1, map = 'arena', ai = 'real', mode = 'bots', difficulty = 'regular', damageScale = null, weapons = null, scoreLimit = 1e9, time = 1e9, primary = 'ar', match = 'real', bots = mode === 'bots' ? 16 : 15, game = null, rules = false, own = false, limit = null, turned = null } = {}) {
  const rnd = createRng(seed * 7919 + 13); Math.random = rnd
  const events = createEvents()
  const ctx = {
    weaponData: WEAPONS,
    THREE, events, uiRoot: null, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(62, 16 / 9, 0.08, 900),
    viewScene: new THREE.Scene(), viewCamera: new THREE.PerspectiveCamera(50, 1, 0.01, 20),
    rng: createRng(map === 'arena' ? 7 : seed), time: { now: 0, dt: 0, frame: 0 }, paused: false, timeScale: 1,
    params: { seed, auto: true, god: mode === 'park', bots, manual: true, mode: game, turned },
    settings: { sensitivity: 1, fov: 62, volume: 0, invertY: false, quality: 'low' }, loadout: { primary, secondary: 'pistol' },
    renderer: null, post: { flash: 0, bloom: {} }, input: fakeInput(),
  }
  ctx.world = map === 'arena' ? stubWorld(ctx) : map === 'live' ? await liveMap() : loadMap(map === 'world' ? SNAP : map)
  ctx.rng = createRng(seed)
  ctx.physics = createPhysics(ctx.world.colliders)
  const t0 = performance.now()
  ctx.nav = createNav(ctx.physics, ctx.world.bounds, ctx.rng, [...ctx.world.spawns.blue, ...ctx.world.spawns.red].map((s) => s.position))
  ctx.navMs = performance.now() - t0
  ctx.actors = createActors(ctx)
  ctx.combat = createCombat(ctx)
  ctx.fx = ctx.audio = ctx.soldiers = ctx.ui = { update() {}, play() {} }
  ctx.player = createPlayer(ctx)
  ctx.weapons = stubWeapons(ctx)
  const grenades = fakeGrenades(ctx); ctx.weapons.throwGrenade = grenades.throwGrenade; ctx.weapons.live = grenades.live
  if (process.env.AITUNE) { // try other numbers without editing the config: AITUNE='{"regular":{"aim":0.03}}'
    const C = await import('../../src/ai/config.js')
    for (const [k, v] of Object.entries(JSON.parse(process.env.AITUNE))) Object.assign(C.SKILL[k] || C[k], v)
  }
  const makeAI = ai === 'stub' ? stubAI : (await import('../../src/ai/index.js')).default
  const t1 = performance.now()
  ctx.ai = await makeAI(ctx)
  ctx.aiLoadMs = performance.now() - t1
  globalThis.innerWidth ??= 1600; globalThis.innerHeight ??= 900
  ctx.match = match === 'real' ? (await import('../../src/match/index.js')).default(ctx) : stubMatch(ctx)

  // the placeholder match hands out only two guns and one side split: set our own after start
  const mix = weapons || ['ar', 'smg', 'ar', 'shotgun', 'sniper', 'smg']
  const start = ctx.match.start
  ctx.match.start = (c) => {
    if (rules) start.call(ctx.match, { mode: game || 'tdm', ...(limit ? { scoreLimit: limit } : {}), ...c })
    else { start.call(ctx.match, { ...(game ? { mode: game } : {}), scoreLimit: Math.min(scoreLimit, 1e6), timeLimit: time, ...c }); ctx.match.scoreLimit = scoreLimit; ctx.match.timeLeft = time }
    const n = { blue: 0, red: 0 }
    for (const a of ctx.actors.list) if (a.isBot) { if (match !== 'real' || weapons || (mode === 'bots' && !own)) a.weaponId = mix[n[a.team]++ % mix.length]; if (damageScale) a.damageScale = damageScale; else if (match !== 'real') a.damageScale = 0.5 }
    if (mode === 'bots') { ctx.player.actor.alive = false; ctx.player.actor.diedAt = 1e9; ctx.actors.remove(ctx.player.actor) }
    else if (mode === 'park') ctx.player.actor.position.set(0, -50, 0)
    // spawn again now that weapons are known, like a real match does
    for (const a of ctx.actors.list) ctx.actors.spawn(a, ctx.actors.pickSpawn(a.team, a))
  }
  ctx.tick = (dt) => {
    ctx.time.frame++; ctx.time.dt = dt; ctx.time.now += dt
    ctx.match.update(dt)
    if (mode !== 'bots') { ctx.control?.(dt); ctx.player.update(dt); ctx.camera.updateMatrixWorld(); ctx.weapons.update(dt) }
    grenades.update(dt)
    // processor time of this thread, so that other programs on the machine do not count
    const t = process.threadCpuUsage(); ctx.ai.update(dt); const u = process.threadCpuUsage(t); ctx.aiMs = (u.user + u.system) / 1000
    ctx.combat.update(dt)
    ctx.input.endFrame()
  }
  ctx.grenades = grenades
  ctx.match.start({ difficulty })
  return ctx
}
export { WEAPONS }
