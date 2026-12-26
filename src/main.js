import * as THREE from 'three'
import { createEvents } from './core/events.js'
import { createRng } from './core/rng.js'
import { createInput } from './core/input.js'
import { createPhysics } from './core/physics.js'
import { createNav } from './core/nav.js'
import { createActors } from './core/actors.js'
import { createCombat } from './core/combat.js'
import { createPlayer } from './core/player.js'
import { createPost } from './core/post.js'
import { createSharpness, createCardClock } from './core/sharpness.js'
import { loadModels, sendLater, usePictures, pictures, squeezeBaked } from './shared/models.js'
import { fixCompile, standIns, ahead, countLamps, rehearse } from './shared/rehearse.js'
import { createStart } from './core/start.js'

const real = import.meta.glob('./{world,weapons,soldiers,ai,fx,audio,ui,match,intro}/index.js')
const stub = import.meta.glob('./stubs/*.js')
const MODULES = ['world', 'weapons', 'soldiers', 'ai', 'fx', 'audio', 'ui', 'match', 'intro']

// Start: loading, "Press any key", the opening film, the lobby (core/start.js).   ?intro=0 straight to the lobby   ?intro=1 the film at once
// ?only=weapons,fx  use placeholders for everything else   ?stub=ai  placeholder for these
// ?auto=1 start a match at once   ?god=1   ?bots=0   ?seed=7   ?q=low|medium|high|auto   ?manual=1 no loop, use __game.step()
// Resolution: "Automatic" is the standard and lowers and raises it by itself while a match runs (core/sharpness.js). So that tests can be repeated it is FIXED, as in "High",
// with manual=1, with auto=1 and with any q= in the address: a saved "Automatic" counts as High there. Only q=auto asks for the automatic one out loud, also together with auto=1.
const qs = new URLSearchParams(location.search)
const only = qs.get('only')?.split(','), stubbed = qs.get('stub')?.split(',') || []

function warn(text) {
  const d = document.createElement('div'); d.textContent = text
  d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;padding:8px 14px;background:#b3261e;color:#fff;font:14px system-ui'
  document.body.append(d)
}

async function load(name, ...args) {
  const useStub = (only && !only.includes(name)) || stubbed.includes(name) || !real[`./${name}/index.js`]
  if (!useStub) {
    try { return await (await real[`./${name}/index.js`]()).default(...args) }
    catch (e) { console.error(`[module ${name}] failed, using the placeholder`, e); warn(`The ${name} part failed to load. You are seeing its placeholder.`) }
  }
  return (await stub[`./stubs/${name}.js`]()).default(...args)
}

const start = !qs.has('auto') && !qs.has('manual') ? createStart() : null

async function boot() {
  for (const n of MODULES) if (!(only && !only.includes(n)) && !stubbed.includes(n)) real[`./${n}/index.js`]?.().catch(() => {}) // the code of every part comes at once, beside the models; load() reports what is wrong with it
  const canvas = document.getElementById('game')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.autoClear = false
  renderer.info.autoReset = false
  const events = createEvents()
  const seed = Number(qs.get('seed') || 7)
  const ctx = {
    THREE, renderer, events, uiRoot: document.getElementById('ui'),
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(62, 1, 0.08, 900),
    viewScene: new THREE.Scene(), viewCamera: new THREE.PerspectiveCamera(50, 1, 0.01, 20),
    rng: createRng(seed), time: { now: 0, dt: 0, frame: 0 }, paused: false, timeScale: 1,
    params: { seed, auto: qs.has('auto'), god: qs.has('god'), bots: qs.has('bots') ? Number(qs.get('bots')) : null, manual: qs.has('manual'), turned: qs.has('turned') ? qs.get('turned') !== '0' : null },
    settings: { sensitivity: 1, fov: 62, volume: 0.8, invertY: false, quality: qs.get('q') || (qs.has('auto') || qs.has('manual') ? 'high' : 'auto') },
    loadout: { primary: 'ar', secondary: 'pistol' },
    weather: { storm: 0 }, // 0 clear .. 1 blizzard
  }
  ctx.input = createInput(canvas, events)
  if (ctx.params.auto || ctx.params.manual) ctx.input.virtual = true
  usePictures(renderer); ctx.pictures = pictures
  fixCompile(renderer); const lampsGone = standIns(ctx.scene)
  await loadModels()
  const p1 = performance.now()
  ctx.world = await load('world', ctx)
  ctx.scene.add(ctx.world.root); ahead(ctx, ctx.scene, ctx.camera)
  ctx.physics = createPhysics(ctx.world.colliders)
  ctx.nav = createNav(ctx.physics, ctx.world.bounds, ctx.rng, [...ctx.world.spawns.blue, ...ctx.world.spawns.red].map((s) => s.position))
  ctx.actors = createActors(ctx)
  ctx.combat = createCombat(ctx)
  // the gun is lit by the same sky and sun as the world
  ctx.viewScene.environment = ctx.scene.environment
  ctx.viewScene.environmentIntensity = ctx.scene.environmentIntensity
  ctx.post = createPost(ctx)
  lampsGone(); ctx.fx = await load('fx', ctx)
  ctx.audio = await load('audio', ctx)
  ctx.soldiers = await load('soldiers', ctx)
  ahead(ctx, ctx.scene, ctx.camera)
  ctx.player = createPlayer(ctx)
  ctx.weapons = await load('weapons', ctx)
  ctx.ai = await load('ai', ctx)
  ctx.match = await load('match', ctx)
  ctx.ui = await load('ui', ctx)
  ctx.intro = await load('intro', ctx)
  sendLater(['hands', 'soldier', 'head', 'cape', 'parts', 'ar', 'smg', 'shotgun', 'sniper', ctx.loadout.primary, ctx.loadout.secondary]) // the pictures nobody has seen yet; the lobby opens when the last one lies on the card, so nothing in a match waits for one
  ctx.rehearse = (o) => { if (!ctx.rehearsed) { const p = ctx.rehearsed = rehearse(ctx, o).then(() => squeezeBaked(ctx, o.pause)).catch((e) => console.error('[rehearsal]', e)).then(() => { p.over = true }) } return ctx.rehearsed }
  if (start) pictures.calm(); else await pictures.all()
  console.info(`[boot] ${Math.round(performance.now() - p1)} ms, nav`, ctx.nav.stats, 'colliders', ctx.physics.colliders.length)

  const sharp = createSharpness(), clock = createCardClock(renderer.getContext()), fixed = ctx.params.manual || (qs.has('q') ? qs.get('q') !== 'auto' : ctx.params.auto)
  const automatic = () => !fixed && ctx.settings.quality === 'auto'
  ctx.sharpness = sharp
  let was = ''
  function resize() {
    const w = innerWidth, h = innerHeight, low = ctx.settings.quality === 'low'
    const cap = { low: 1, medium: 1.25 }[ctx.settings.quality] || 1.6
    const pr = Math.min(devicePixelRatio, cap), key = `${w} ${h} ${pr} ${ctx.settings.quality}`
    ctx.camera.aspect = ctx.viewCamera.aspect = w / h
    ctx.camera.updateProjectionMatrix(); ctx.viewCamera.updateProjectionMatrix()
    if (key === was) return // every change in the settings comes by here, the volume too
    was = key; renderer.setPixelRatio(pr); renderer.setSize(w, h, false)
    sharp.limit(Math.max(0.625, 600 / (h * pr))); if (automatic()) sharp.rest(); else sharp.reset()
    ctx.post.setLight(low); ctx.post.aoEnabled = !low
    ctx.post.setScale(automatic() ? sharp.scale : low ? Math.min(1, Math.sqrt(1.5e6 / (w * h * pr * pr))) : 1) // Low: never more than 1.5 million points, also where the screen has no finer ones to leave out
    ctx.post.setSize(w, h, pr)
  }
  addEventListener('resize', resize)
  events.on('settings', resize)
  resize()

  let filming = false
  function tick(dt) {
    ctx.time.frame++
    if (filming !== !!ctx.intro.playing) document.body.classList.toggle('film', filming = !!ctx.intro.playing) // no mouse pointer in the film
    ctx.input.beginFrame(dt)
    if (ctx.intro.playing) { // the film has the stage: it moves whatever it needs (fx, world) by itself
      ctx.time.dt = dt; ctx.time.now += dt; ctx.intro.update(dt)
      ctx.audio.update(dt); ctx.ui.update(dt); ctx.input.endFrame(); return
    }
    if (!ctx.paused) {
      const d = dt * ctx.timeScale
      ctx.time.dt = d; ctx.time.now += d
      ctx.match.update(d)
      ctx.player.update(d)
      if (ctx.match.state === 'menu') menuCamera()
      ctx.camera.updateMatrixWorld()
      ctx.weapons.update(d); ctx.ai.update(d); ctx.soldiers.update(d); ctx.combat.update(d)
      ctx.world.update?.(d); ctx.fx.update(d)
    }
    ctx.audio.update(dt); ctx.ui.update(dt)
    ctx.input.endFrame()
  }
  function menuCamera() {
    if (ctx.world.menuCamera) return ctx.world.menuCamera(ctx.time.now, ctx.camera)
    const t = ctx.time.now * 0.05
    ctx.camera.position.set(Math.sin(t) * 34, 13, Math.cos(t) * 34); ctx.camera.lookAt(0, 2, 0)
  }
  function render(dt) { renderer.info.reset(); ctx.viewScene.visible = ctx.intro.playing ? !!ctx.intro.showHands : ctx.match.state !== 'menu' && ctx.player.actor.alive; ctx.post.render(dt) }

  // test hooks, used by tools/shot.mjs and by hand in the console
  Object.assign(window, { __game: ctx })
  ctx.step = (seconds = 1 / 60, dt = 1 / 60) => { for (let t = 0; t < seconds - 1e-6; t += dt) tick(dt); render(dt) }
  ctx.fps = 0
  countLamps(ctx)
  { const film = ctx.intro.play; if (film) ctx.intro.play = () => ctx.pictures.first.then(film) } // nobody in it without a face
  const next = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r() }) }), pause = async () => { do await (ctx.resting ? new Promise((r) => setTimeout(r)) : next()); while (ctx.intro.playing) } // never while the film runs; without rests while somebody waits behind the bar
  pictures.rest = pause
  if (!start) await ctx.rehearse({ pause: async () => {} })
  else { const begin = ctx.match.start; let asked = false; ctx.match.start = (...a) => { if (ctx.pictures.ready && ctx.rehearsed?.over) return begin(...a); if (!asked) { asked = true; start.rest(ctx).then(() => { asked = false; begin(...a) }) } } } // a match never begins before everything it shows lies on the card
  if (ctx.params.auto) ctx.match.start({})
  else if (Number(qs.get('intro'))) { start?.remove(); ctx.intro.play(); ctx.rehearse({ pause, guests: true }) }
  else { start?.run(ctx, qs.get('intro') !== '0'); if (start) ctx.rehearse({ pause, guests: true }) }
  let last = performance.now(), acc = 0, frames = 0
  if (ctx.params.manual) ctx.step()
  else renderer.setAnimationLoop((now) => {
    const gap = now - last, dt = Math.min(0.05, Math.max(0.001, gap / 1000)); last = now
    acc += dt; frames++; if (acc > 0.5) { ctx.fps = frames / acc; acc = frames = 0 }
    const watch = automatic() && !ctx.paused && !ctx.intro.playing && ctx.match.state !== 'menu'
    if (!watch) sharp.rest(); else if (sharp.feed(gap, clock ? clock.read() : null)) ctx.post.setScale(sharp.scale)
    tick(dt); if (ctx.resting) return; if (watch) clock?.begin(); render(dt); clock?.end() // resting: the loading bar covers everything
  })
  window.__ready = true
}
boot().catch((e) => { start?.remove(); console.error(e); warn('The game could not start: ' + (e?.message || e)); window.__error = String(e?.stack || e) })
