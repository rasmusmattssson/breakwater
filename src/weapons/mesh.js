import * as THREE from 'three'
import { Kit } from './kit.js'
import { uberMaterial, buildVolume, buildDecals, glassMaterial, reticleMaterial, tubeMaterial, scopeHole } from './materials.js'
import { dress, without } from './fit.js'
import ar from './guns/ar.js'
import smg from './guns/smg.js'
import shotgun from './guns/shotgun.js'
import sniper from './guns/sniper.js'
import pistol from './guns/pistol.js'
import arBlender from './guns/ar-blender.js'
import smgBlender from './guns/smg-blender.js'
import pistolBlender from './guns/pistol-blender.js'
import shotgunBlender from './guns/shotgun-blender.js'
import sniperBlender from './guns/sniper-blender.js'
import dmrBlender from './guns/dmr-blender.js'
import lmgBlender from './guns/lmg-blender.js'
import revolverBlender from './guns/revolver-blender.js'
import snowballBlender from './guns/snowball-blender.js'
import fireworkBlender from './guns/firework-blender.js'
import { S } from './guns/common.js'
import { MODELS, assemble } from '../shared/models.js'

export const RECIPES = { ar, smg, shotgun, sniper, pistol }
const cache = { view: new Map(), world: new Map() }
let worldMat = null
const STAND_IN = { revolver: 'pistol', snowball: 'ar', firework: 'sniper' } // what is shown for a gun until its own model is there

/** Gives a Blender piece the per-vertex values of its surface, looked up by material name. */
const plain = (a) => { const k = a.itemSize, o = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) o[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(o, k) }
const paint = (full, info, m) => (g, name) => {
  for (const [k, a] of Object.entries(g.attributes)) if (a.normalized || a.isInterleavedBufferAttribute) g.setAttribute(k, plain(a)) // compact files store small whole numbers
  if (!S[name]) console.warn(`[weapons] unknown surface "${name}"`)
  const s = S[name] || S.black, n = g.attributes.position.count, axis = info.axis?.[name] ?? info.bore, C = new Float32Array(n * 3), M = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { C.set(s.c, i * 3); M.set([s.r, s.m, s.w, s.p], i * 4) }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3))
  if (full) { g.setAttribute('aMat', new THREE.BufferAttribute(M, 4)); g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(n).fill(s.p > 12 ? axis : 0), 1)) } else for (const k of m?.liteColor ? ['color', 'tangent'] : ['uv', 'tangent']) g.deleteAttribute(k)
}
/** Parts of a model that is not a gun, ready for uberMaterial({ baked }): { part name: geometry }. */
export const modelParts = (m) => Object.fromEntries(Object.entries(m.view).map(([name, pieces]) => [name, assemble(pieces, paint(true, { bore: 0 }))]))
const BLENDER = { ar: arBlender, smg: smgBlender, pistol: pistolBlender, shotgun: shotgunBlender, sniper: sniperBlender, dmr: dmrBlender, lmg: lmgBlender, revolver: revolverBlender, snowball: snowballBlender, firework: fireworkBlender }
/** The same result as bake(), with the shapes taken from a model made in Blender. */
function fromBlender(id, lo) {
  const m = MODELS[id], info = BLENDER[id]
  if (lo) return { info, geo: assemble(Object.values(m.lite).flat(), paint(false, info, m)), material: m.liteColor && new THREE.MeshStandardMaterial({ map: m.liteColor, roughnessMap: m.liteOrm, metalnessMap: m.liteOrm, aoMap: m.liteOrm, normalMap: m.liteNormal, roughness: 1, metalness: 1 }) }
  const parts = Object.entries(m.view).map(([name, pieces]) => { const geo = assemble(pieces, paint(true, info)); return { name, geo, pivot: new THREE.Vector3(...(info.pivots?.[name] || [0, 0, 0])), decals: (name === 'body' ? info.decals : info.markings?.[name]) || [] } })
  const volume = buildVolume(parts.filter((p) => p.name !== 'round' && p.name !== 'case' && p.name !== 'loader' && p.name !== info.rack?.part && !(info.single && p.name === 'mag')).map(({ geo }) => ({ geo, matrix: new THREE.Matrix4() })))
  for (const p of parts) { p.geo.translate(-p.pivot.x, -p.pivot.y, -p.pivot.z); p.decals = p.decals.map((d) => ({ ...d, m: d.m.clone().premultiply(new THREE.Matrix4().makeTranslation(-p.pivot.x, -p.pivot.y, -p.pivot.z)) })) }
  return { info, parts, volume, material: uberMaterial({ volume, baked: m }) }
}

/** Runs a recipe and turns its parts into geometry. */
function bake(id, lo) {
  if (BLENDER[id] && MODELS[id]?.[lo ? 'lite' : 'view']) return fromBlender(id, lo)
  const kits = new Map(), one = lo ? new Kit({ lo }) : null
  const part = (name, pivot = [0, 0, 0]) => {
    if (lo) return one
    if (!kits.has(name)) kits.set(name, { kit: new Kit(), pivot })
    return kits.get(name).kit
  }
  const info = (RECIPES[id] || RECIPES.ar)({ part, hi: !lo })
  if (lo) { const geo = one.geometry(); geo.name = `gun-${id}`; return { info, geo } }
  const parts = [], vol = []
  for (const [name, { kit, pivot }] of kits) {
    const geo = kit.geometry(), p = new THREE.Vector3(pivot[0], pivot[1], -pivot[2])
    vol.push({ geo, matrix: new THREE.Matrix4() })
    parts.push({ name, geo, pivot: p, decals: kit.decals })
  }
  const volume = buildVolume(vol)
  for (const p of parts) { p.geo.translate(-p.pivot.x, -p.pivot.y, -p.pivot.z); for (const d of p.decals) d.m.premultiply(new THREE.Matrix4().makeTranslation(-p.pivot.x, -p.pivot.y, -p.pivot.z)) }
  return { info, parts, volume }
}

const node = (g, name, [x, y, f]) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, -f); g.add(o); return o }

/**
 * A gun pointing along -Z with the origin at the top of the trigger grip.
 * detail 'view': separate moving parts (mag, bolt, handle, trigger, slide, pump), markings, lenses. One per id, shared: do not dispose.
 * detail 'world': one merged mesh under 2.5 k triangles with its own small texture set (vertex colours for the code shapes); geometry and material are shared between copies.
 * Children: muzzle, leftHand, rightHand, eject, sight.
 * parts: { sight, muzzle, mag } from parts.js, only for detail 'view'. Without them it is the gun as it comes.
 */
export function buildWeaponMesh(id, { detail = 'view', parts = null } = {}) {
  if (STAND_IN[id] && !(BLENDER[id] && MODELS[id]?.view)) { id = STAND_IN[id]; parts = null }
  const lo = detail === 'world', store = lo ? cache.world : cache.view
  if (!store.has(id)) store.set(id, bake(id, lo))
  const b = store.get(id), group = new THREE.Group(); group.name = `weapon-${id}`
  const fit = !lo && b.material && MODELS.parts?.view ? dress(id, parts, b.info) : null, look = fit ? fitted(b, fit) : b, info = look.info
  group.userData = { id, info, parts: {}, textures: lo || !b.material ? [] : ['color', 'orm', 'normal'].map((k) => MODELS[id]?.[k]).filter(Boolean) } // textures: for renderer.initTexture, so the first frame with a gun is not slow
  if (lo) {
    worldMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.35 })
    const m = new THREE.Mesh(b.geo, b.material || worldMat); m.castShadow = true; m.name = 'gun'; group.add(m)
  } else {
    const mat = (b.material ??= uberMaterial({ volume: b.volume }))
    if (fit) group.userData.textures.push(...['color', 'orm', 'normal'].map((k) => MODELS.parts[k]))
    for (const p of look.parts) {
      const belt = (p.name === 'round' && info.belt) || ((p.name === 'round' || p.name === 'case') && info.drum) // the belt (or what sits in a revolver's cylinder): copies of one round, placed by the view. Its own material, so the shader is not switched back and forth
      const m = belt ? new THREE.InstancedMesh(p.geo, (b.beltMat ??= uberMaterial({ volume: b.volume, baked: MODELS[id] })), belt.count) : new THREE.Mesh(p.geo, p.extra ? b.partsMat : mat); m.name = p.name; m.position.copy(p.pivot); m.userData.rest = p.pivot.clone(); m.frustumCulled = false
      group.add(m); group.userData.parts[p.name] = m; if (p.name === 'shell' || p.name === 'loader') m.visible = false
      if (belt && info.drum) { for (let i = 0; i < belt.count; i++) { const a = i / belt.count * Math.PI * 2; m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.sin(a) * belt.ring, Math.cos(a) * belt.ring, 0)) } if (p.name === 'case') m.count = 0 }
      else if (belt) for (let i = 0; i < belt.count; i++) { const [x, y] = belt.laid[i], [u, v] = belt.laid[Math.max(0, i - 1)], [s, t] = belt.laid[Math.min(belt.count - 1, i + 1)]; m.setMatrixAt(i, new THREE.Matrix4().makeRotationZ(Math.atan2(v - t, u - s)).setPosition(x, y, -belt.f)) }
      if (p.decals.length) {
        p.decal ??= buildDecals(p.decals); p.decalMat ??= uberMaterial({ volume: b.volume, map: p.decal.texture })
        const d = new THREE.Mesh(p.decal.geometry, p.decalMat); d.renderOrder = 1; d.frustumCulled = false; m.add(d)
      }
    }
    for (const [name, on] of Object.entries(info.within || {})) { const p = group.userData.parts[name], h = group.userData.parts[on]; p.position.sub(h.userData.rest); p.userData.seat = p.position.clone(); h.add(p) } // a part that lies in another one and moves with it
    if (info.rack) { // copies of one thing that lie in another part: the snowballs in the basket. The view shows as many as there are shots left
      const r = info.rack, one = group.userData.parts[r.part], holder = group.userData.parts[r.in], many = new THREE.InstancedMesh(one.geometry, (b.rackMat ??= uberMaterial({ volume: b.volume, baked: MODELS[id] })), r.at.length)
      many.name = r.part; many.frustumCulled = false; many.userData.rest = new THREE.Vector3(); group.remove(one); holder.add(many); group.userData.parts[r.part] = many
      for (let i = 0; i < r.at.length; i++) { const [x, y, f] = r.at[i]; many.setMatrixAt(i, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i * 2.1, i * 1.3 + 0.4, i * 2.9)).setPosition(x - holder.userData.rest.x, y - holder.userData.rest.y, -f - holder.userData.rest.z)) }
    }
    if (info.belt) { const e = new THREE.Object3D(), [x, y] = info.belt.laid[2]; e.name = 'beltEnd'; e.position.set(x, y, -info.belt.f); e.userData.rest = e.position.clone(); group.add(e); group.userData.parts.beltEnd = e } // what the hand holds when it lays the belt in
    const put = (o, on) => { const h = group.userData.parts[on]; if (h) o.position.sub(h.userData.rest); (h || group).add(o) } // everything is given in the gun's own space
    for (const a of look.add || []) { const m = new THREE.Mesh(a.geo, b.partsMat); m.name = a.part; m.position.set(0, a.y, -a.f); m.frustumCulled = false; put(m, a.on) }
    const inv = b.volume.uGunInv.value
    group.userData.parts.body.onBeforeRender = () => inv.copy(group.matrixWorld).invert()
    group.userData.volume = b.volume
    if (info.lens) {
      look.lensGeo ??= mergeQuads(info.lens); look.lensMat ??= glassMaterial(info.glass)
      const l = new THREE.Mesh(look.lensGeo, look.lensMat); l.renderOrder = 3; l.name = 'lens'; l.frustumCulled = false; put(l, info.glassOn)
    }
    if (info.reticle) {
      const r = info.reticle; look.retGeo ??= mergeQuads([r]); look.retMat ??= reticleMaterial(r.kind || 0, r.color)
      const q = new THREE.Mesh(look.retGeo, look.retMat); q.renderOrder = 4; q.name = 'reticle'; q.frustumCulled = false; put(q, info.glassOn); group.userData.reticle = look.retMat
    }
    if (info.tube) {
      const t = info.tube; look.tubeGeo ??= mergeQuads([{ round: t.r, y: t.y, f: t.f }]); look.holeGeo ??= mergeQuads([{ round: t.r, y: t.y, f: t.f + 0.0003 }])
      look.tubeMat ??= tubeMaterial(new THREE.Vector3(0, t.y, -t.f)); look.tubeMat.uniforms.uR.value = t.r; look.holeMat ??= scopeHole()
      const q = new THREE.Mesh(look.tubeGeo, look.tubeMat), h = new THREE.Mesh(look.holeGeo, look.holeMat); q.renderOrder = 5; h.renderOrder = -10; q.frustumCulled = h.frustumCulled = false; h.visible = false; q.name = 'ocular'; h.name = 'hole'; group.add(h, q)
      group.userData.tube = { mat: look.tubeMat, hole: h }
    }
  }
  for (const [name, p] of Object.entries(info.nodes)) node(group, name, p)
  return group
}

let loose = null // the shapes of all parts, once
/** The pieces of a gun with other parts on it: the body without what came off, the new magazine and the things to add. Kept per gun and set of parts. */
function fitted(b, fit) {
  b.fits ??= new Map(); if (b.fits.has(fit.key)) return b.fits.get(fit.key)
  loose ??= modelParts(MODELS.parts); b.partsMat ??= uberMaterial({ volume: b.volume, baked: MODELS.parts })
  const gone = (d) => { const [x, y, z] = d.m.elements.slice(12, 15); return fit.off.some((o) => x >= o[0] && y >= o[1] && -z >= o[2] && x <= o[3] && y <= o[4] && -z <= o[5]) } // markings painted on what came off
  for (const p of b.parts) if (p.decals.length) p.decal ??= buildDecals(p.decals) // shared by all fits that keep every marking
  const body = (p) => { const left = p.decals.filter((d) => !gone(d)); return { ...p, geo: without(p.geo, fit.off), ...(left.length < p.decals.length && { decals: left, decal: null, decalMat: null }) } }
  const parts = b.parts.map((p) => p.name === 'body' && fit.off.length ? body(p) : p.name === 'mag' && fit.mag ? { ...p, geo: loose[fit.mag], extra: true } : p)
  const look = { info: fit.info, parts, add: fit.add.map((a) => ({ ...a, geo: loose[a.part] })) }
  if (fit.info.lens === b.info.lens) { look.lensGeo = b.lensGeo; look.lensMat = b.lensMat }
  b.fits.set(fit.key, look); return look
}

/** Lens panes facing the shooter. round: a disc instead of a rectangle. */
function mergeQuads(list) {
  const P = [], N = [], I = []
  for (const q of list) {
    const b = P.length / 3
    if (q.round) {
      P.push(q.x || 0, q.y, -q.f); N.push(0, 0, 1)
      for (let i = 0; i <= 32; i++) { const a = i / 32 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push((q.x || 0) + c * q.round, q.y + s * q.round, -q.f); const k = q.dome || 0; N.push(c * k, s * k, Math.sqrt(1 - k * k)) }
      for (let i = 1; i <= 32; i++) I.push(b, b + i, b + i + 1)
    } else {
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(sx * q.w / 2, q.y + sy * q.h / 2, -q.f + (q.tilt || 0) * sy); N.push(sx * 0.12, sy * 0.12, 0.985) }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3)
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g
}
