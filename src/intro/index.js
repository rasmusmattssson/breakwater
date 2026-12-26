import { createFilm } from './film.js'
import { createOverlay } from './overlay.js'
import { createSound } from './sound/player.js'

// The opening film. It lives in a scene of its own and borrows the camera, the picture chain and the loudspeakers of the game;
// finish() gives everything back, whether the film ran out or was skipped.
export default function createIntro(ctx) {
  const film = createFilm(ctx), over = createOverlay(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), able = !!ctx.soldiers.figure
  let done = null, saved = null, preparing = null, since = 0, black = false, hurry = false, warm = false; const sound = createSound(ctx)
  // in the menu the work is done in small pieces with rests between them; during a match it waits; once somebody presses Play it runs through
  const rest = async () => { do { if (hurry) return; await wait(90) } while (!hurry && ctx.match?.state !== 'menu') }
  const intro = {
    available: able, playing: false, showHands: false, film, over, sound,
    /** Resolves when the film is built. Called by itself a moment after the menu is up. */
    prepare(gentle = false) { sound.make(); if (!gentle) hurry = true; return preparing ||= (async () => { await film.build(rest); if (!hurry) await film.warm(async () => { await rest(); return !hurry }); if (!hurry) { warm = true; await over.warm() } return film })() },
    /** Plays the film once; the promise resolves when it is over or was skipped. */
    play() {
      if (!able) return Promise.resolve(); if (done) return done.promise
      let ok; const promise = new Promise((r) => { ok = r }); done = { promise, ok }; since = performance.now()
      intro.playing = true; black = true; borrow()
      // pressed at once: the shaders are built during the first quiet shot
      intro.prepare().then(() => { if (!intro.playing) return; film.start(); black = false; if (!warm) { warm = true; intro.fit(); film.post.open(); film.compile().catch(() => {}); film.send(() => new Promise((r) => requestAnimationFrame(() => r(intro.playing)))).catch(() => {}) } }).catch((e) => { console.error('[intro]', e); finish() })
      return promise
    },
    skip() { if (intro.playing) finish() },
    update(dt) { if (!intro.playing || black) return
      const heard = sound.time, off = heard === null ? 0 : heard - film.time - dt; if (Math.abs(off) < 0.8) dt = Math.max(dt * 0.6, Math.min(0.3, dt + off * 0.4)) // keep step with the sound
      const end = film.update(dt); intro.showHands = film.S.hands; over.update(film.time, film.post.rect); if (end) finish(true); else sound.update(film.time) },
  }
  const young = () => performance.now() - since < 300 // the press that started the film must not end it
  const key = (e) => { if (e.repeat || young() || e.metaKey || (e.type === 'keydown' && ['MetaLeft', 'MetaRight', 'ControlLeft', 'AltLeft', 'AltRight', 'ShiftLeft', 'ShiftRight', 'CapsLock'].includes(e.code))) return; e.preventDefault?.(); e.stopPropagation?.(); intro.skip() }
  const lost = () => { if (!young()) intro.skip() } // Escape frees the mouse and reaches us only like this
  ctx.events.on('input:unlock', () => { if (intro.playing) lost() })

  function borrow() {
    const { camera: c, renderer: r, post: p } = ctx, u = {}; for (const k in p.uniforms) if (typeof p.uniforms[k].value === 'number') u[k] = p.uniforms[k].value
    saved = { pos: c.position.clone(), quat: c.quaternion.clone(), up: c.up.clone(), fov: c.fov, near: c.near, far: c.far, exposure: r.toneMappingExposure, render: p.render, size: p.setSize, bloom: [p.bloom.strength, p.bloom.radius, p.bloom.threshold], ao: p.aoEnabled, u, clear: r.getClearColor(new ctx.THREE.Color()), alpha: r.getClearAlpha(), view: ctx.viewScene.visible, viewAspect: ctx.viewCamera.aspect, auto: r.shadowMap.autoUpdate }
    r.toneMappingExposure = 1; r.shadowMap.autoUpdate = true
    p.render = (dt) => { if (black || !film.built) { r.setRenderTarget(null); r.setClearColor(0, 1); r.clear(); return } film.post.render(dt) }
    p.setSize = (w, h, pr) => { saved.size(w, h, pr); film.post?.setSize(w, h, pr) }
    const pr = r.getPixelRatio(); intro.fit = () => film.post.setSize(innerWidth, innerHeight, pr); intro.prepare().then(() => intro.playing && intro.fit())
    addEventListener('keydown', key, true); addEventListener('pointerdown', key, true); over.open(); if (film.post) over.update(0, film.post.rect)
  }
  function finish(ran = false) {
    if (!done) return; const { ok } = done, s = saved, { camera: c, renderer: r, post: p } = ctx; done = saved = null
    removeEventListener('keydown', key, true); removeEventListener('pointerdown', key, true); over.close(); sound.stop(ran)
    if (film.built) { film.S.fp.stop(); film.rest() }
    c.position.copy(s.pos); c.quaternion.copy(s.quat); c.up.copy(s.up); c.fov = s.fov; c.near = s.near; c.far = s.far; c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); c.updateMatrixWorld(); ctx.viewCamera.aspect = c.aspect; ctx.viewCamera.updateProjectionMatrix()
    r.toneMappingExposure = s.exposure; r.shadowMap.autoUpdate = s.auto; r.setClearColor(s.clear, s.alpha); r.setRenderTarget(null); r.setViewport(0, 0, innerWidth, innerHeight)
    p.render = s.render; p.setSize = s.size; [p.bloom.strength, p.bloom.radius, p.bloom.threshold] = s.bloom; p.aoEnabled = s.ao; for (const k in s.u) p.uniforms[k].value = s.u[k]; p.flash = p.hurt = 0; p.film()
    ctx.viewScene.visible = s.view; intro.showHands = false; intro.playing = false; ctx.input.clear(); ok()
  }
  // everything is made ready while the menu is up
  const q = ctx.params || {}; if (able && !q.auto && !q.manual && new URLSearchParams(location.search).get('intro') !== '0') setTimeout(() => intro.prepare(true).catch((e) => { console.error('[intro]', e); intro.available = false }), 1200)
  ctx.events.on('match:state', ({ state }) => { if (state === 'playing' && !intro.playing && film.built) film.rest() })
  return intro
}
