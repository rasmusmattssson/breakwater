import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MODELS } from '../shared/models.js'
import { B, BIND } from './rig.js'
import { PALETTE, WHITE } from './outfit.js'
import { TILE, KIND, OWN } from './worn.js'
import { LOOKS, SCOUT, HATS, HAIR } from './looks.js'

// The soldiers made in Blender (/blender/soldier.py). One set of pieces serves both teams: looks.js says who wears what, each
// surface has a name, and the team's colours are given here. The baked pictures use the first texture layout, the close-up tiles
// of weave, stitches and hair the second (metres of cloth).
//   surface: [tile, its size in metres, how strong it shows, relief, least light in deep folds, camouflage, kind]      see worn.js
const { wool, canvas, knit, leather, paint, velvet, fur } = TILE
const LOOK = {
  legs: [canvas, 0.070, 0.8, 0.8, 0.1, 0.55], gear: [canvas, 0.052, 0.8, 0.8, 0.1, 0], gear2: [canvas, 0.052, 0.8, 0.8, 0.1, 0], mark: [canvas, 0.045, 0.7, 0.7, 0.1, 0], mark2: [canvas, 0.045, 0.7, 0.7, 0.1, 0],
  strap: [leather, 0.16, 0.7, 0.8, 0.1, 0], glove: [wool, 0.30, 0.6, 0.8, 0.1, 0], boot: [leather, 0.20, 0.7, 0.8, 0.1, 0], sole: [leather, 0.20, 0.5, 0.6, 0.1, 0], pad: [leather, 0.20, 0.7, 0.8, 0.1, 0],
  helmet: [paint, 0.50, 0.7, 0.6, 0.1, 0], metal: [paint, 0.25, 0.6, 0.5, 0.1, 0], mag: [paint, 0.25, 0.6, 0.5, 0.1, 0],
  parka: [wool, 0.36, 0.9, 1.0, 0.1, 0], hat: [velvet, 0.20, 1.0, 0.9, 0.2, 0], fur: [fur, 0.056, 1, 0, 0.4, 0, KIND.fur], knit: [knit, 0.050, 0.9, 0.9, 0.15, 0, KIND.knit], knit2: [knit, 0.050, 0.9, 0.9, 0.3, 0, KIND.knit],
  cloth: [knit, 0.0609, 0.9, 0.9, 0.1, 0, KIND.knit], sweater: [knit, 0.0609, 0.9, 0.9, 0.1, 0, KIND.sweater],
  bauble1: [paint, 0.30, 0.2, 0, 0.2, 0, KIND.glass], bauble2: [paint, 0.30, 0.2, 0, 0.2, 0, KIND.glass], bauble3: [paint, 0.30, 0.2, 0, 0.2, 0, KIND.glass], cane1: [paint, 0.30, 0.3, 0, 0.2, 0], cane2: [paint, 0.30, 0.3, 0, 0.2, 0],
  // the white cape has pictures of its own: OWN is added to the kind, see SCOUT in worn.js
  x_cape: [canvas, 0.060, 0.55, 0.7, 0.1, 0, OWN], x_strip: [canvas, 0.045, 0.7, 0.9, 0.1, 0, OWN], x_wrap: [knit, 0.0500, 0.9, 1.0, 0.15, 0, OWN + KIND.knit], x_mark: [canvas, 0.045, 0.7, 0.7, 0.1, 0, OWN],
}
const NAMES = { x_cape: 'cape', x_strip: 'strip', x_wrap: 'wrap', x_mark: 'tie' } // in the palette (WHITE, outfit.js)
const LONG = 0.0072 // how long the hairs of the fur are

/** The sleeve gets thinner inside the glove, or it would show through the cuff when the wrist bends. */
function narrow(pos) {
  const v = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Vector3()
  for (const s of ['L', 'R']) {
    const hand = BIND[B['hand' + s]]; d.copy(hand).sub(BIND[B['fore' + s]]).normalize()
    for (let i = 0; i < pos.length; i += 3) { v.fromArray(pos, i); const far = v.distanceTo(hand); if (far > 0.1) continue; c.copy(hand).addScaledVector(d, v.clone().sub(hand).dot(d)); v.sub(c).multiplyScalar(THREE.MathUtils.lerp(0.62, 1, THREE.MathUtils.smoothstep(far, 0.05, 0.09))).add(c).toArray(pos, i) }
  }
}
function piece({ geometry, surface, bones }, name, C, look, shell, mark = shell) {
  const kind = surface !== 'cloth' ? surface : /^(trousers|cargo)/.test(name) ? 'legs' : look.knit ? 'sweater' : surface, s = LOOK[kind], a = geometry.attributes, n = a.position.count, out = new THREE.BufferGeometry(); if (!s) throw new Error('soldier: unknown surface ' + surface)
  const col = new THREE.Color(kind === 'sweater' ? C.knit : C[NAMES[kind] || kind]), F = (k) => new Float32Array(n * k), pos = F(3), nor = F(3), tan = F(4), uv = F(2), uv1 = F(2), color = F(3), aA = F(4), aB = F(4), w = F(4), idx = new Uint8Array(n * 4), map = bones.map((b) => B[b]), M = a.uv1.array instanceof Int16Array ? 2e-4 : 1
  const up = look.coat && /^cuff/.test(name) ? -0.007 : shell * LONG, sag = shell ** 2 * 0.0028 + (name === 'bobble' ? 0.009 : 0) // shell: height of this layer of fur, 0 skin .. 1 tips. The knitted hat sits lower, over the tips of the fringe
  for (let i = 0; i < n; i++) {
    const nx = a.normal.getX(i), ny = a.normal.getY(i), nz = a.normal.getZ(i); pos.set([a.position.getX(i) + nx * up, a.position.getY(i) + ny * up - sag, a.position.getZ(i) + nz * up], i * 3); nor.set([nx, ny, nz], i * 3)
    tan.set([a.tangent.getX(i), a.tangent.getY(i), a.tangent.getZ(i), Math.sign(a.tangent.getW(i)) || 1], i * 4); uv.set([a.uv1.getX(i) * M, a.uv1.getY(i) * M], i * 2); uv1.set([a.uv.getX(i), a.uv.getY(i)], i * 2)
    color.set([col.r, col.g, col.b], i * 3); aA.set([s[1], s[2], look.print && (kind === 'parka' || kind === 'legs') ? 1 : s[5], s[4]], i * 4); aB.set([s[0], s[3], s[6] || 0, mark], i * 4) // mark below 0: fur without layers, as bright as fur with them
    let sum = 0; for (let k = 0; k < 4; k++) { idx[i * 4 + k] = map[a.skinIndex.getComponent(i, k)] ?? 0; sum += w[i * 4 + k] = a.skinWeight.getComponent(i, k) }
    for (let k = 0; k < 4; k++) w[i * 4 + k] /= sum || 1
  }
  if (name === 'shirt') narrow(pos)
  if (name === 'collar') for (let i = 0; i < pos.length; i += 3) { const x = pos[i], z = pos[i + 2] - 0.013, k = Math.hypot(x, z), a = Math.atan2(x, -z) * 1.032; pos[i] = Math.sin(a) * k; pos[i + 2] = 0.013 - Math.cos(a) * k } // all the way round: its ends left a slot at the back
  for (const [name, arr, k] of [['position', pos, 3], ['normal', nor, 3], ['tangent', tan, 4], ['uv', uv, 2], ['uv1', uv1, 2], ['color', color, 3], ['aA', aA, 4], ['aB', aB, 4], ['skinIndex', idx, 4], ['skinWeight', w, 4]]) out.setAttribute(name, new THREE.BufferAttribute(arr, k))
  out.name = name; return out.setIndex(geometry.index.clone())
}
const HEM = 1.035 // the belt covers the shirt from here down; its edge would show below the belt in some poses
const CUFF = 0.042, cuffed = (p, ix, i) => [B.handL, B.handR].some((h) => [0, 1, 2].some((k) => Math.hypot(p.getX(ix[i + k]) - BIND[h].x, p.getY(ix[i + k]) - BIND[h].y, p.getZ(ix[i + k]) - BIND[h].z) < CUFF)) // the end of the sleeve, inside the glove
/** Trousers under the coat, a helmet under a hat and a shirt behind the belt are never seen. */
function hidden(g, look, name) {
  const legs = look.coat && /^(trousers|cargo|legstrap)/.test(name), dome = name === 'helmet' && look.parts.includes('santahelmet'), hem = name === 'shirt'; if (!legs && !dome && !hem) return g
  const ix = g.index.array, p = g.attributes.position, keep = []; for (let i = 0; i < ix.length; i += 3) { const y = [ix[i], ix[i + 1], ix[i + 2]].map((v) => p.getY(v)); if (hem ? Math.max(...y) > HEM && !cuffed(p, ix, i) : Math.min(...y) < (legs ? 0.80 : 1.742)) keep.push(ix[i], ix[i + 1], ix[i + 2]) }
  return g.setIndex(keep)
}
/** On the ear-flap hat only the roll over the forehead gets long hair: under the flaps it would grow through the cloth. */
function front(g) {
  const ix = g.index.array, p = g.attributes.position, keep = []; for (let i = 0; i < ix.length; i += 3) if (Math.max(p.getZ(ix[i]), p.getZ(ix[i + 1]), p.getZ(ix[i + 2])) < -0.03 && p.getY(ix[i]) > 1.655) keep.push(ix[i], ix[i + 1], ix[i + 2])
  return g.setIndex(keep)
}
/** Shows the left hand as a fist or open. Soldiers share their clothes, so this is set again right before each one is drawn. */
export function closed(g, fist) { const h = g.userData.hands; if (h) fist ? g.setDrawRange(h[0], Infinity) : g.setDrawRange(0, h[1]) }
function dress(full, light, look, C, { bare, fine }) {
  const list = []
  for (const word of (look.parts + (fine && full.fistL ? ' fistL' : '')).split(' ')) {
    const name = word.replace('~', ''), parts = fine && word === name ? full : light, n = fine ? HAIR[name] || 0 : 0
    if (bare && HATS.has(name)) continue; if (!parts[name]) { console.warn('[soldiers] no piece called ' + name); continue }
    for (const p of parts[name]) { list.push(hidden(piece(p, name, C, look, 0, n ? 0 : -1), look, name)); if (p.surface === 'fur') for (let k = 1; k <= n; k++) list.push(name === 'trapper' && k > 1 ? front(piece(p, name, C, look, 0.1 + 0.8 * k / n)) : piece(p, name, C, look, n === 1 ? 0.6 : 0.1 + 0.8 * k / n)) }
  }
  // The left hand comes twice: open round the gun at the very front, closed to a fist at the very end. Which one is drawn: closed() below.
  const count = (name) => list.filter((g) => g.name === name).reduce((n, g) => n + g.index.count, 0), open = count('handL'), fist = count('fistL'); list.sort((a, b) => (b.name === 'handL') - (a.name === 'handL') || (a.name === 'fistL') - (b.name === 'fistL'))
  for (const g of list) if (!(g.index.array instanceof Uint32Array)) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1))
  const g = mergeGeometries(list); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3); if (fist) { g.userData.hands = [open, g.index.count - fist]; closed(g, false) } return g
}
/** { looks, lite, baked }: per team one geometry per look, close up and light; or null when the model is not there. */
export function blenderLooks({ bare = false } = {}) {
  const src = MODELS.soldier; if (!src?.parts?.parka || !src.lite || !src.detail || !src.orm) return null
  const all = (fine) => Object.fromEntries(['blue', 'red'].map((t) => [t, LOOKS[t].map((k) => dress(src.parts, src.lite, k, PALETTE[t], { bare, fine }))]))
  return { looks: all(true), lite: all(false), baked: src }
}
/** { looks: { blue, red }, lite: { blue, red }, maps }: the marksman in white; or null when the model is not there and he dresses like the others. */
export function blenderScout({ bare = false } = {}) {
  const src = MODELS.soldier, own = MODELS.cape; if (!src?.parts?.parka || !own?.parts?.cape || !own.lite || !own.maps) return null
  const full = { ...src.parts, ...own.parts }, light = { ...src.lite, ...own.lite }, all = (fine) => Object.fromEntries(['blue', 'red'].map((t) => [t, dress(full, light, SCOUT, WHITE[t], { bare, fine })]))
  return { looks: all(true), lite: all(false), maps: own }
}
