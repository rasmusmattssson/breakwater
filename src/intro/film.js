import * as THREE from 'three'
import { MODELS, loadModel } from '../shared/models.js'
import { SHOTS, START, LENGTH, shotAt } from './timing.js'
import { createStage, bakeAtlases } from './stage.js'
import { createFilmPost } from './post.js'
import { createEffects } from './effects.js'
import { createLand, plantTrees, lane } from './land.js'
import { makeTracks } from './ground.js'
import { createCast } from './cast.js'
import { createShots } from './shots.js'
import { createHands } from './hands.js'
import { loadProps } from './props.js'
import { growWoods } from './woods.js'
import { upload, release } from './surfaces.js'

// Builds the film once, in small pieces, and runs it by its clock.
export function createFilm(ctx) {
  let S, E, land, cast, shots, post, now = -1, time = 0, built = false, models = {}, sleigh
  const film = { get time() { return time }, get built() { return built }, get S() { return S }, get post() { return post }, get parts() { return { S, E, land, cast, shots } }, length: LENGTH }
  /** The work, cut into pieces of a few hundredths of a second each. */
  const jobs = [
    async () => { [sleigh, models] = await Promise.all([loadModel('sleighFilm').then((m) => (m?.scene ? m : loadModel('sleigh'))), loadProps(), loadModel('reindeer'), loadModel('santa')]) },
    async (pause) => { models.woods = await growWoods(await loadModel('fir'), pause) },
    async (pause) => { models.trees = plantTrees(); [models.snow, models.tracks] = await Promise.all([loadModel('filmSnow'), makeTracks(models.trees, lane, pause)]) },
    () => { S = createStage(ctx, bakeAtlases(ctx.renderer)); S.quality = ctx.settings.quality; S.cut = () => post?.cut() },
    () => { cast = createCast(S, sleigh.scene) },
    () => { land = createLand(S, cast.prop, models) },
    () => { E = createEffects(S, cast.prop, models); S.fp = createHands(ctx, S) },
    () => { post = createFilmPost(ctx, S); shots = createShots(S, E, cast, land); S.reset(1); built = true },
  ]
  film.build = async (pause = () => null) => { for (const j of jobs.splice(0)) { await pause(); await j(pause) } }
  function enter(i) { now = i; const id = SHOTS[i][0]; S.quality = ctx.settings.quality; S.reset(1000 + i * 77); E.reset(); S.fp.stop(); post.cut(); shots[id].speed ||= () => 1; for (const k in shots[id]) if (!['enter', 'update', 'speed'].includes(k)) delete shots[id][k]; S.real = 0; shots[id].enter() }
  function run(dt) {
    const id = SHOTS[now][0], shot = shots[id], t = time - START[id], sim = dt * shot.speed(t)
    S.clock += dt; S.real = dt; S.beginFrame(); E.begin(); shot.update(t, sim); if (cast.team.group.visible) cast.team.detail(S.camera.position, cast.team.near); E.update(sim); S.endFrame(sim, dt)
  }
  /** Moves the film on. Long steps are cut up so that nothing jumps. */
  film.update = (dt) => {
    while (dt > 1e-6) {
      const h = Math.min(dt, 1 / 25), i = shotAt(time + h); time = Math.min(LENGTH, time + h); dt -= h
      if (i !== now) enter(i)
      run(h); if (time >= LENGTH) return true
    }
    return false
  }
  film.start = () => { time = 0; S.clock = 0; now = -1; enter(0); run(1e-4) }
  /** Goes to a moment: starts its shot and lets it run up to there. For tests and stills. */
  film.seek = (t) => { const i = shotAt(t); time = START[SHOTS[i][0]]; S.clock = time; enter(i); run(1e-4); while (time < t - 1e-6) { const h = Math.min(1 / 30, t - time); time += h; run(h) } }
  /** The picture sets that belong to the film alone; the firs are shared with the match and stay. */
  const own = () => ['sleighFilm', 'reindeer', 'santa', 'filmSnow', 'filmGifts', 'filmGate'].map((k) => MODELS[k]).filter(Boolean).concat({ tracks: models.tracks })
  /** Sends the film's pictures to the graphics card, one at a time. */
  film.send = async (pause) => { for (const m of own()) { let go = true; await upload(ctx.renderer, m, async () => (go = (await pause()) !== false)); if (!go) return false } return true }
  /** Lets the browser build every shader of the film beside the running picture. Resolves when they are ready. */
  film.compile = () => {
    const r = ctx.renderer, one = (m) => { const q = new THREE.Scene(); q.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return q }, seen = [S.fxScene.visible, ctx.viewScene.visible]; r.setRenderTarget(post.targets.main); S.fxScene.visible = ctx.viewScene.visible = true // a hidden scene would be built without its lights
    const p = [r.compileAsync(ctx.viewScene, ctx.viewCamera), r.compileAsync(S.scene, S.camera), r.compileAsync(S.fxScene, S.camera), ...['clouds', 'mist', 'lens', 'move', 'join', 'lay'].map((k) => r.compileAsync(one(post[k]), S.camera))]; r.setRenderTarget(null); p.push(r.compileAsync(one(post.fin), S.camera)); [S.fxScene.visible, ctx.viewScene.visible] = seen; return Promise.all(p)
  }
  /** Draws every kind of thing once, small and unseen, so that nothing has to be compiled or sent to the graphics card during the film. Leaves the game's own picture alone. */
  film.warm = async (pause = () => null) => {
    const r = ctx.renderer, bloom = ctx.post.bloom, was = [bloom.strength, bloom.radius, bloom.threshold], to = new THREE.WebGLRenderTarget(64, 28), keep = (f) => { const e = [r.toneMappingExposure, r.getClearColor(new THREE.Color()), r.getClearAlpha(), ctx.viewScene.visible]; r.toneMappingExposure = 1; try { f() } finally { r.toneMappingExposure = e[0]; r.setClearColor(e[1], e[2]); ctx.viewScene.visible = e[3]; [bloom.strength, bloom.radius, bloom.threshold] = was; r.setRenderTarget(null) } }
    if (!(await film.send(pause))) { to.dispose(); post.close(); S.reset(1); E.reset(); return }
    for (const id of ['gallop', 'hit', 'dive', 'wake', 'crash', 'patrol', 'gate', 'hands', 'run']) {
      if (await pause() === false) break
      if (id === 'gallop') { // the shaders are built in the background first
        let p; keep(() => { post.setSize(256, 144, 1); post.open(); time = START[id]; enter(shotAt(time)); run(1 / 30); r.setRenderTarget(post.targets.main); S.fxScene.visible = true; p = film.compile() }); await p; if (await pause() === false) break
        keep(() => { S.fxScene.visible = false; r.setRenderTarget(post.targets.main); r.render(S.scene, S.camera) }); if (await pause() === false) break
      }
      keep(() => { time = START[id]; enter(shotAt(time)); run(0.2); S.scene.traverse((o) => { if (o.isMesh && o.visible) o.frustumCulled ? (o.frustumCulled = false, o.userData.cull = 1) : 0 }); post.render(1 / 60, to); if (id === 'gallop') post.warm(); S.fp.stop(); S.scene.traverse((o) => { if (o.userData.cull) { o.frustumCulled = true; delete o.userData.cull } }) })
    }
    to.dispose(); post.setSize(innerWidth, innerHeight, r.getPixelRatio()); post.close(); S.reset(1); E.reset(); S.fp.stop()
  }
  /** Gives back what the graphics card holds only for the film. It comes back by itself when needed. */
  film.rest = () => { S.reset(1); E.reset(); post.close(); const theirs = new Set(); for (const p of cast.people) for (const m of [p.fig.mesh, p.fig.gun]) m.traverse((o) => o.geometry && theirs.add(o.geometry)); S.scene.traverse((o) => { if (o.geometry && !theirs.has(o.geometry)) o.geometry.dispose() }); S.fxScene.traverse((o) => o.geometry?.dispose()); for (const l of [S.moon, S.spot]) { l.shadow.map?.depthTexture?.dispose(); l.shadow.map?.dispose(); l.shadow.map = null } for (const m of own()) release(m) }
  return film
}
export { THREE }
