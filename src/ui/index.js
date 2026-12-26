import { h, show } from './dom.js'
import { installStyle } from './style.js'
import { createHud } from './hud.js'
import { createMenus } from './menus.js'
import { createScreens } from './screens.js'
import { createDeco } from './deco.js'
import { loadSettings, saveSettings } from './settings.js'

// After Escape a browser refuses to take the mouse again for about 1.25 s. Asking too early makes the
// core fall back to an unlocked mouse, so the resume button waits that time out instead.
const RELOCK = 1.4
const NOLOCK = 0.8 // seconds a running match may go without the controls before it pauses

export default function createUI(ctx) {
  const { events, input, match } = ctx
  const root = h(ctx.uiRoot, 'ui')
  installStyle(root)
  const choice = loadSettings(ctx)
  const player = ctx.player.actor
  if (!ctx.params.auto && choice.primary !== ctx.loadout.primary) match.setClass?.(choice.primary)

  const deco = createDeco()
  const hud = createHud(ctx, root, deco)
  const screens = createScreens(ctx, root, deco, { onAgain: begin, onMenu: () => match.toMenu(), freeMouse: () => { own = true; input.unlock() }, onClass(id) { choice.primary = id; saveSettings(ctx, choice) }, mix: () => menus.mix })
  const menus = createMenus(ctx, root, deco, {
    choice, onPlay: begin, onFilm: () => { if (!ctx.intro.playing) { ctx.audio.unlock(); film() } }, onResume: () => take(resume),
    onQuit: () => { ctx.paused = false; match.toMenu() },
    onSettings(final) { dirty = final ? 0 : dirty < 0 ? 0.12 : dirty; save = true },
  })
  let dirty = -1, save = false          // a slider moves often, so settings go out in batches
  let own = false                       // we let go of the mouse ourselves: no waiting time
  let freedAt = -99, wanted = null, lostFor = 0, tries = 0, triedAt = 0
  const now = () => performance.now() / 1000

  const go = () => match.start({ mode: choice.mode, difficulty: choice.difficulty, ...choice.limits[choice.mode] })
  // The film runs when the game is launched (core/start.js), so Play goes straight to the match. From the lobby it can be watched again.
  function begin() { if (!ctx.intro?.playing) take(go) }
  async function film() { try { await ctx.intro.play() } catch (e) { console.error('[intro]', e) } lobby() }
  const lobby = () => { if (match.state === 'menu') menus.focus() }
  /** Take the mouse, then go. Waits first if the player has just pressed Escape. */
  function take(then) {
    ctx.audio.unlock()
    if (wanted) return
    wanted = then
    if (now() - freedAt >= RELOCK) grab()
    else menus.waiting(0) // the button answers at once, also when frames are slow
  }
  function grab() {
    const then = wanted
    wanted = null; tries = 0; menus.waiting(null)
    input.lock()
    then()
  }
  function resume() { menus.close(); ctx.paused = false; lostFor = 0 }
  function pause() {
    if (ctx.paused || (match.state !== 'playing' && match.state !== 'countdown')) return
    ctx.paused = true; wanted = null
    menus.waiting(null); menus.open('pause')
  }

  let wasLocked = false
  events.on('input:lock', () => { wasLocked = input.locked; if (ctx.paused && !wanted) resume() })
  events.on('input:unlock', () => {
    if (wasLocked && !own) freedAt = now()
    wasLocked = own = false
    pause()
  })
  events.on('match:state', ({ state }) => {
    if (state === 'menu') { menus.open('menu'); hud.reset() }
    else if (state === 'countdown' || state === 'playing') { menus.close(); lostFor = 0; if (state === 'countdown' || ctx.params.auto) hud.reset() }
    else menus.close()
  })
  // without pointer lock nothing tells the core that the window lost the player
  addEventListener('blur', () => { if (input.loose) pause() })
  document.addEventListener('visibilitychange', () => { if (document.hidden && !input.virtual) pause() })
  // still on the loose mouse? Ask for the real lock again on a click, but do not nag
  addEventListener('mousedown', () => { if (input.loose && !input.virtual && !ctx.paused && match.state === 'playing' && tries < 3 && now() - triedAt > 1.5) { tries++; triedAt = now(); input.lock() } })

  let hovered = null
  root.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button'); if (b && b !== hovered) ctx.audio.play('ui.hover'); hovered = b })
  root.addEventListener('click', (e) => { if (e.target.closest?.('button')) { ctx.audio.unlock(); ctx.audio.play('ui.click') } })
  // the browser keeps us silent until the player does something: any first click or key starts the menu music, not only a button
  const wake = () => { ctx.audio.unlock(); if (ctx.audio.mixer?.ac.state === 'running') for (const n of ['pointerdown', 'keydown']) removeEventListener(n, wake, true) }
  for (const n of ['pointerdown', 'keydown']) addEventListener(n, wake, true)

  function resize() {
    const small = innerWidth < 1200 || innerHeight < 700
    const u = Math.max(small ? 0.62 : 0.86, Math.min(innerHeight / 900, innerWidth / 1600))
    root.style.setProperty('--u', u + 'px')
    // without a condensed font the longest names would not fit their plates: the letters there get smaller
    const probe = h(root, 'probe', 'Bauble Barrage'), w = probe.getBoundingClientRect().width / u
    probe.remove(); root.style.setProperty('--fit', w > 90 ? (90 / w).toFixed(3) : 1)
    hud.resize(u); deco.resize(u); menus.resize(u); screens.resize(u)
  }
  addEventListener('resize', resize); resize()
  events.emit('settings', {})
  if (match.state === 'menu') menus.open('menu')

  return {
    get screen() { return menus.mode || (screens.endOpen ? 'end' : match.state) },
    begin, pause, choice, lobby,
    update(dt) {
      if (wanted) { const p = (now() - freedAt) / RELOCK; if (p >= 1) grab(); else menus.waiting(p) }
      const running = match.state === 'playing' || match.state === 'countdown'
      if (menus.mode === 'pause' && !ctx.paused) menus.close() // resumed by someone else
      lostFor = running && !ctx.paused && !input.active ? lostFor + dt : 0
      if (lostFor > NOLOCK) pause()
      if (dirty >= 0 && (dirty -= dt) <= 0) { dirty = -1; events.emit('settings', {}); if (save) { save = false; saveSettings(ctx, choice) } }
      show(root, !ctx.intro?.playing)
      hud.update(dt); screens.update(dt); menus.update(dt)
    },
  }
}
