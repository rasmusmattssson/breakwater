import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { squeeze, able, warmSqueeze } from './squeeze.js'
import { openPacked } from './glb-open.js'

// Models made in Blender (see /blender). Each has a small description next to its files, src/models/<key>.model.js:
//   export default {
//     key: 'ar',                                         // the result is MODELS.ar = { view, lite, mask, normal }
//     shapes: { view: 'ar.glb', lite: 'ar-lite.glb' },   // -> { part name: [{ geometry, surface, bones }] }, surface = Blender material name
//     scenes: { scene: 'sleigh.glb' },                   // -> the whole glTF result (scene, animations), materials included
//     textures: { mask: 'ar-mask.jpg', color: { file: 'x.jpg', srgb: true, repeat: true } },
//     lazy: true,                                        // only when someone calls loadModel('key'); otherwise before the game starts
//     later: true,                                       // nobody sees it before a match or the film: its pictures go to the graphics card after the start screen is up
//   }
// Every part is optional. A model that fails to load is reported and simply missing from MODELS, so always have a fallback.
//   ?models=code      play with the shapes from the code-only game      ?models=ar,soldier   only these      ?squeeze=0   pictures lie on the card at full size, as before
//
// PICTURES are squeezed by the graphics card to a quarter of their memory (squeeze.js). What a picture is, is read from its description:
//   srgb: true -> 'color'      'normal' in the file name -> 'normal': only x and y are kept, three works out z (not in a lazy model)      everything else -> 'data'
//   kind: 'data'   for a normal map whose blue is read by a shader of your own
//   raw: true      somebody reads its dots with the processor or paints it into a stack: it stays an ordinary <img>
// Sizes must be multiples of 4, or the picture stays unsqueezed.
const files = import.meta.glob('../models/*.{glb,jpg,png,webp}', { query: '?url', import: 'default', eager: true })
const list = Object.values(import.meta.glob('../models/*.model.js', { import: 'default', eager: true }))
const url = (name) => files[`../models/${name}`], params = new URLSearchParams(location.search)
const pick = params.get('models')
const wanted = (key) => !pick || (pick !== 'code' && pick.split(',').includes(key))
export const MODELS = {}

/** In the single-file build everything is a data: address. Decoding it here needs no network request. */
async function bytes(u) { const b = await plainBytes(u), h = new Uint8Array(b, 0, 4); return h[0] === 0x67 && h[1] === 0x6c && h[2] === 0x54 && h[3] === 0x46 ? b : openPacked(b) } // 'glTF' = as it is; anything else was packed by the build
async function plainBytes(u) {
  if (!u.startsWith('data:')) { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} for ${u}`); return r.arrayBuffer() }
  const b64 = u.slice(u.indexOf(',') + 1); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64).buffer
  const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer
}

// ---- pictures ----
const HOW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, FORMAT = { color: THREE.RGBA_BPTC_Format, data: THREE.RGBA_BPTC_Format, normal: THREE.RED_GREEN_RGTC2_Format }
const texLoader = new THREE.TextureLoader(), frame = () => new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r() }) })
let renderer = null, small = false, plainInit = null
/** Puts an unpacked picture on the card, squeezed if it has a kind. The Texture object stays the same, so materials notice nothing. */
function place(t, map) {
  const kind = small && !(map.width % 4) && !(map.height % 4) ? t.userData.kind : null, was = t.image
  if (!kind) { t.format = THREE.RGBAFormat; t.image = map; t.needsUpdate = true; plainInit(t); t.image = was; return }
  const levels = Math.floor(Math.log2(Math.max(map.width, map.height))) + 1
  t.format = FORMAT[kind]; t.isCompressedTexture = true; t.generateMipmaps = false; t.mipmaps = Array.from({ length: levels }, (_, l) => ({ width: Math.max(1, map.width >> l), height: Math.max(1, map.height >> l), data: null }))
  t.source.dataReady = false; t.image = { width: map.width, height: map.height }; t.needsUpdate = true; plainInit(t) // three makes room for it and keeps the books
  squeeze(renderer.getContext(), map, { kind, to: renderer.properties.get(t).__webglTexture }); renderer.resetState(); t.image = was
  if (!t.userData.heard) { t.userData.heard = true; t.addEventListener('dispose', () => { t.isCompressedTexture = false; t.format = THREE.RGBAFormat; t.generateMipmaps = true; t.mipmaps = []; t.source.dataReady = true; if (t.image instanceof HTMLImageElement) t.needsUpdate = true; else if (t.userData.url) order(t) }) } // comes back when it is used again
}
const ROOM = 2048 * 2048 // dots sent in one picture of the game while somebody looks: one large picture, or four small ones
const waiting = [], state = { hurry: true, unpacking: 0, open: 0, sent: ROOM }; let done = null, turn = Promise.resolve()
/** Unpacks beside the main thread, six at a time; onto the card one after the other, one per picture on the screen once the game is up. */
function order(t) { state.open++; t.userData.sent = new Promise((over) => { waiting.push([t, over]) }); next(); return t.userData.sent }
function next() {
  while (state.unpacking < 6 && waiting.length) {
    const [t, over] = waiting.shift(); state.unpacking++
    const map = fetch(t.userData.url).then((r) => r.blob()).then((b) => createImageBitmap(b, HOW)).catch((e) => { console.error('[models] a picture is missing', t.userData.name, e); return null })
    turn = Promise.all([map, turn]).then(async ([m]) => { if (!state.hurry) { const px = m ? m.width * m.height : 0; if (state.sent + px > ROOM) { await (pictures.rest || frame)(); state.sent = 0 } state.sent += px } try { if (m) { place(t, m); m.close(); t.userData.there = true } } catch (e) { console.error('[models] could not send', t.userData.name, e) } over(); state.unpacking--; state.open--; next(); if (!state.open) { done?.(); done = null } })
  }
}
/** What the game asks about its pictures: `ready` is true when everything a match can show lies on the card; `all()` waits for that; `calm()` = one per frame from now on. */
export const pictures = {
  get ready() { return !state.open }, get left() { return state.open }, calm() { state.hurry = false }, whole: null,
  /** Resolves when the pictures the film shows are there. rest: awaited before each picture while nobody waits (main.js: never during the film). */
  first: Promise.resolve(), rest: null,
  all(hurry = true) { if (hurry) state.hurry = true; if (!state.open) return Promise.resolve(); return (pictures.whole ||= new Promise((r) => { done = r }).then(() => { pictures.whole = null })) },
}
/** For the checks (tools/pack/builds.mjs): what was asked for and is not there, and which big pictures lie on the card at full size although they have a kind. */
pictures.check = () => {
  const out = { models: 0, pictures: 0, missing: [], plain: [] }
  for (const m of list) { if (!running.has(m.key)) continue; const M = MODELS[m.key]; if (!M) { out.missing.push(m.key); continue } out.models++
    for (const [n, f] of Object.entries({ ...m.textures, ...m.shapes, ...m.scenes })) { const v = M[n]; if (!v) { out.missing.push(`${m.key}.${n}`); continue } if (!v.isTexture) continue; out.pictures++; if (v.userData.url && !v.userData.there) out.missing.push(`${m.key}.${n} not sent`); if (small && v.userData.kind && v.userData.url && !v.isCompressedTexture) out.plain.push(`${typeof f === 'string' ? f : f.file}`) } }
  return out
}
/** Called once, before the first model. Whatever is unpacked and handed to renderer.initTexture (the film does that) is squeezed on its way. */
export function usePictures(r) {
  renderer = r; const gl = r.getContext(); small = params.get('squeeze') !== '0' && able(gl); if (small) warmSqueeze(gl); plainInit = r.initTexture.bind(r)
  r.initTexture = (t) => { if (small && t.userData?.kind && !t.userData.url && !t.isCompressedTexture && t.image instanceof ImageBitmap) place(t, t.image); else plainInit(t) }
}
/** Puts a picture that was made here (an ImageBitmap in t.image, its kind in t.userData.kind) on the card now, squeezed. */
export const sendPicture = (t) => { t.needsUpdate = true; if (renderer) renderer.initTexture(t) }
// What the game paints itself while it loads and never changes again: the walls' and the ship's stacks, the ground, signs, clothes. name of the uniform -> kind.
const BAKED = { uAlb: 'color', uNrm: 'data', uShipA: 'data', uShipN: 'data', uA: 'data', uSign: 'color', tCape: 'data', tTiles: 'data' }
/** Squeezes them where they lie; the Texture objects stay the same. One after the other, with pause() between. */
export async function squeezeBaked(ctx, pause) {
  if (!small) return; const gl = renderer.getContext(), found = new Map(), props = renderer.properties; let saved = 0
  for (const s of [ctx.scene, ctx.viewScene]) s.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const from of [m.uniforms, m.userData?.u, props.get(m).uniforms]) for (const n in BAKED) { const t = from?.[n]?.value; if (t?.isTexture && !t.userData.kind && !t.isCompressedTexture) found.set(t, n) } })
  for (const [t, name] of found) {
    const p = props.get(t), im = t.image, old = p.__webglTexture; if (!old || t.userData.squeezed || t.type !== THREE.UnsignedByteType || t.format !== THREE.RGBAFormat || im.width % 4 || im.height % 4 || im.width < 512) continue
    const stack = !!(t.isDataArrayTexture || im.depth > 1), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); if (stack) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, old, 0, 0); else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, old, 0)
    const srgb = gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING) === gl.SRGB; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb)
    const kind = srgb ? 'color' : 'data', out = squeeze(gl, { texture: old, width: im.width, height: im.height, layers: stack ? im.depth : 0, srgb }, { kind, repeat: t.wrapS === THREE.RepeatWrapping, anisotropy: t.anisotropy })
    p.__webglTexture = out.texture; const rt = t.renderTarget && props.get(t.renderTarget); if (rt) { for (const f of [rt.__webglFramebuffer].flat()) if (f) gl.deleteFramebuffer(f); rt.__webglFramebuffer = undefined } gl.deleteTexture(old); renderer.resetState() // a frame buffer that still holds it would keep its memory
    t.userData.squeezed = out.bytes; saved += out.bytes * 3; await pause()
  }
  console.info(`[models] ${found.size} painted pictures squeezed, ${Math.round(saved / 1048576)} MB less`)
}
async function texture(name, { srgb = false, repeat = false, raw = false, kind = null } = {}, m) {
  kind ||= srgb ? 'color' : /normal/i.test(name) && !m.lazy ? 'normal' : 'data' // lazy: the film's own surfaces work with all three channels
  const own = raw || m.lazy || !renderer, t = own ? await texLoader.loadAsync(url(name)) : new THREE.Texture({ width: 4, height: 4 }); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.userData.name = name; if (!raw) t.userData.kind = kind
  if (!own) { if (small) t.format = FORMAT[kind]; t.userData.url = url(name); if (!t.userData.url) throw new Error('no such picture: ' + name) } // the format is set before anybody builds a shader for it
  return t
}
/** { part name: [{ geometry, surface }] } in the game's space; surface is the Blender material name. */
async function shapes(name) {
  const g = await new GLTFLoader().parseAsync(await bytes(url(name)), ''), out = {}
  g.scene.updateMatrixWorld(true)
  g.scene.traverse((o) => {
    if (!o.isMesh) return
    const part = (o.parent?.type === 'Group' && o.parent.parent ? o.parent.name : o.name).replace(/_\d+$/, '')
    const geo = o.geometry; if (!o.isSkinnedMesh) geo.applyMatrix4(o.matrixWorld)
    ;(out[part] ||= []).push({ geometry: geo, surface: o.material.name.replace(/\.\d+$/, ''), bones: o.skeleton?.bones.map((b) => b.name) })
  })
  return out
}
/** Merges the pieces of one part; fill(geometry, surface name) adds the per-vertex values the shader wants. */
export function assemble(pieces, fill) { for (const p of pieces) fill(p.geometry, p.surface, p); const g = pieces.length === 1 ? pieces[0].geometry : mergeGeometries(pieces.map((p) => p.geometry)); g.computeBoundingBox(); g.computeBoundingSphere(); return g }

const running = new Map()
/** Loads one model by key (again and again is free). Gives MODELS[key], or undefined when it is not there. */
export function loadModel(key) {
  const m = list.find((x) => x.key === key); if (!m || !wanted(key)) return Promise.resolve(undefined)
  if (!running.has(key)) running.set(key, (async () => {
    const out = {}, jobs = [], put = (name, p) => jobs.push(p.then((v) => { out[name] = v }))
    for (const [n, f] of Object.entries(m.textures || {})) put(n, (typeof f === 'string' ? texture(f, {}, m) : texture(f.file, f, m)).then((t) => { if (t.userData.url && !m.later) order(t); return t }))
    for (const [n, f] of Object.entries(m.shapes || {})) put(n, shapes(f))
    for (const [n, f] of Object.entries(m.scenes || {})) put(n, (async () => new GLTFLoader().parseAsync(await bytes(url(f)), ''))())
    await Promise.all(jobs); return (MODELS[key] = out)
  })().catch((e) => { console.error(`[models] ${key} is missing, the fallback is used`, e) }))
  return running.get(key)
}
/** Everything the game needs from the start. The pictures of `later` models follow after sendLater(). */
export async function loadModels() {
  const t0 = performance.now(), now = list.filter((m) => !m.lazy); await Promise.all(now.map((m) => loadModel(m.key))); const t1 = performance.now(); await pictures.all()
  console.info(`[models] ${Object.keys(MODELS).join(', ') || 'none'} from Blender in ${Math.round(t1 - t0)} ms, pictures of the map after ${Math.round(performance.now() - t0)} ms`)
}
/** Orders the pictures nobody has seen yet. first: keys that go before the others and that pictures.first waits for (the guns that were chosen, and who and what is in the film). */
export function sendLater(first = []) {
  const rank = (m) => { const i = first.indexOf(m.key); return i < 0 ? 99 : i }, sent = []
  for (const m of list.filter((m) => m.later && !m.lazy && MODELS[m.key]).sort((a, b) => rank(a) - rank(b))) for (const t of Object.values(MODELS[m.key])) if (t?.isTexture && t.userData.url && !t.userData.sent) { const p = order(t); if (rank(m) < 99) sent.push(p) }
  pictures.first = Promise.all(sent)
}
