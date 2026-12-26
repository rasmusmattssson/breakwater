import * as THREE from 'three'
import { WEAPONS } from './weaponData.js'
import { buildGrenade } from '../weapons/props.js'
import { gunSpec } from '../soldiers/gun.js'

// Everything a match can show is drawn once before anybody looks: a shader, a picture or a shape that is used for the first time makes that picture on the screen wait (up to half a second).
// main.js does it in three steps:
//   1. standIns()   the lamps of the effects are in the scene from the beginning. Their number is part of every shader, so without them all shaders of the world were built twice.
//   2. ahead()      the shaders of what has just been made are ordered, and the graphics driver builds them beside the game while the next module is being made
//   3. rehearse()   behind the start screen: soldiers, guns, grenades, effects ... are drawn into a corner of the real targets, a few per picture, also what is hidden
// Something new that is only added to the scene later (scene.add in the middle of a match) should be there hidden from the beginning, then it is part of this. Check: tools/pack/hiccups.mjs
import { loadModel } from './models.js'
const ROOM = 30, corner = new THREE.Vector4(0, 0, 64, 40)

/** Shaders are made for a kind of target. The game draws into its own targets and never straight onto the screen, so without a target compile() prepared shaders that nobody used. */
export function fixCompile(renderer) {
  const plain = renderer.compile, small = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  renderer.compile = function (...a) { if (renderer.getRenderTarget()) return plain.apply(this, a); renderer.setRenderTarget(small); try { return plain.apply(this, a) } finally { renderer.setRenderTarget(null) } }
}
/** The effects bring three lamps (fx/lights.js). Until they come, three dark ones stand there. Gives back the function that takes them away. */
export function standIns(scene, n = 3) { const all = Array.from({ length: n }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(l); return l }); return () => { for (const l of all) scene.remove(l) } }
/** Orders the shaders of `part` (default: all of the scene). Costs a few ms; the driver does the rest beside the game. */
export function ahead(ctx, scene, camera, part = scene) { try { ctx.renderer.compile(part, camera, scene) } catch (e) { console.warn('[rehearsal] could not order shaders', e) } }

const exact = (r, o, c, sc, g, depth) => { depth.needsUpdate = true } // three uses one shadow material for nearly everything and keeps its last shader when it can: here each object asks for its own
const drawable = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite
/** Draws these objects of a scene once, whatever hides them, into a corner of the target. */
function drawOnce(ctx, scene, camera, target, list) {
  const r = ctx.renderer, kept = [], shade = [], all = new Set(list), was = [r.getRenderTarget(), r.autoClear, r.shadowMap.autoUpdate, camera.layers.mask, target.viewport.clone(), target.scissor.clone(), target.scissorTest]
  scene.traverse((o) => {
    kept.push([o, o.visible, o.layers.mask, o.frustumCulled, o.count, o.castShadow, Object.hasOwn(o, 'onBeforeShadow') ? o.onBeforeShadow : null])
    if (o.isLight) { if (o.visible) o.layers.enable(ROOM); if (o.castShadow) { shade.push([o.shadow.camera, o.shadow.camera.layers.mask]); o.shadow.camera.layers.set(ROOM) } return }
    o.visible = true; if (!drawable(o)) return
    const on = all.has(o); o.layers.mask = on ? 1 << ROOM | 0 : 0; if (on) { o.frustumCulled = false; o.onBeforeShadow = exact; if (o.isSkinnedMesh) o.castShadow = true; /* which of a soldier's two bodies casts the shadow changes with the distance */ if (o.isInstancedMesh) o.count = Math.max(1, o.count) }
  })
  try { camera.layers.set(ROOM); target.viewport.copy(corner); target.scissor.copy(corner); target.scissorTest = true; r.autoClear = true; r.shadowMap.autoUpdate = true; r.setRenderTarget(target); r.render(scene, camera) }
  finally {
    for (const [c, mask] of shade) c.layers.mask = mask
    for (const [o, v, l, f, c, s, b] of kept) { if (b) o.onBeforeShadow = b; else delete o.onBeforeShadow; o.visible = v; o.layers.mask = l; o.frustumCulled = f; o.castShadow = s; if (o.isInstancedMesh) o.count = c }
    camera.layers.mask = was[3]; target.viewport.copy(was[4]); target.scissor.copy(was[5]); target.scissorTest = was[6]; r.setRenderTarget(was[0]); r.autoClear = was[1]; r.shadowMap.autoUpdate = was[2]
  }
}
const allTextures = (s) => { const all = new Set(); s.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && v.userData.url === undefined && v.image && !v.isRenderTargetTexture) all.add(v) }); return all }
/** Before the first picture: a scene remembers how many lamps it had the last time, and its shadow shaders are made for that number. */
export function countLamps(ctx) { const t = new THREE.WebGLRenderTarget(64, 40, { type: THREE.HalfFloatType }); drawOnce(ctx, ctx.scene, ctx.camera, t, []); drawOnce(ctx, ctx.viewScene, ctx.viewCamera, t, []); t.dispose() }
const frame = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r() }) })
/** pause(): awaited between two pieces, so the film or a key press can go first. The world draws itself once (world.js warm). Resolves when everything there is has been drawn; what is loaded later follows by itself. */
export async function rehearse(ctx, { pause = frame, pieces = 10, guests = false } = {}) {
  const t0 = performance.now(), { renderer, scene, viewScene, camera, viewCamera, post, world } = ctx, seen = renderer.info.programs.length, done = new WeakSet(); let long = 0, n = 0
  for (const id of Object.keys(WEAPONS)) { ctx.weapons.view?.gunOf?.(id); await pause() } // every gun as the player holds it
  const props = new THREE.Group(); props.add(buildGrenade()) // what hangs in the world only while somebody throws or carries it
  for (const id of Object.keys(WEAPONS)) for (const m of gunSpec(id)?.meshes || []) { const o = new THREE.Mesh(m.geometry, m.material); o.castShadow = o.receiveShadow = true; props.add(o) }
  scene.add(props)
  const ofWorld = (o) => { for (let p = o; p; p = p.parent) if (p === world.root) return true; return false }
  const round = async (s, c, target, skipWorld) => {
    const list = []; s.traverse((o) => { if (drawable(o) && !done.has(o)) { done.add(o); if (!skipWorld || !ofWorld(o)) list.push(o) } }); if (!list.length) return
    renderer.setRenderTarget(target); const ready = renderer.compileAsync(s, c); renderer.setRenderTarget(null); await ready; await pause()
    for (let i = 0; i < list.length; i += pieces) { const t = performance.now(); drawOnce(ctx, s, c, target, list.slice(i, i + pieces)); n++; long = Math.max(long, performance.now() - t); await pause() }
  }
  await round(viewScene, viewCamera, post.targets.comp); await round(scene, camera, post.targets.main, true); scene.remove(props)
  console.info(`[rehearsal] ${renderer.info.programs.length - seen} more shaders, ${n} pieces in ${Math.round(performance.now() - t0)} ms, the longest ${Math.round(long)} ms`)
  if (guests) { // the sleigh and the deer in the woods come by themselves while the menu is up; a match waits for them, but never for ever
    const there = () => { const deer = scene.getObjectByName('reindeer'); return !!scene.getObjectByName('fx-sleigh') && (!deer || (deer.children.length > 0 && deer.visible)) }, t1 = performance.now()
    await Promise.race([Promise.allSettled([loadModel('sleigh'), loadModel('reindeer')]), new Promise((r) => setTimeout(r, 30000))]); const t2 = performance.now()
    while (!there() && performance.now() - t2 < 4000) await pause()
    await round(viewScene, viewCamera, post.targets.comp); await round(scene, camera, post.targets.main); console.info(`[rehearsal] sleigh and deer ${there() ? 'there' : 'NOT there'} after ${Math.round(performance.now() - t1)} ms more`)
  }
  let left = 90; const late = async () => { if (!left--) return; try { if (!ctx.intro?.playing) { await round(viewScene, viewCamera, post.targets.comp); await round(scene, camera, post.targets.main) } } catch (e) { console.warn('[rehearsal]', e) } setTimeout(late, 1000) } // the sleigh and the reindeer come when they are loaded
  setTimeout(late, 1000)
}
