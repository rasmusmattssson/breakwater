import * as THREE from 'three'
import { fitOf, isStandard } from './parts.js'

// How parts sit on the guns: which piece of the gun comes off, which part goes where, and where the eye and the muzzle are afterwards.
// The shapes are in blender/prop_parts.py. Metres, x right, y up, f forward from the top of the grip, as everywhere in the guns.

const AXIS = 0.0336 // every rail sight looks this high above the rail

/** Glass and mark of each sight, seen from its own foot. eye: how far behind its middle the back glass is (only for a scope you look through). */
const SIGHTS = {
  holo: { lens: [{ w: 0.0374, h: 0.0308, y: AXIS, f: 0.017 }, { w: 0.0374, h: 0.0308, y: AXIS, f: -0.016 }], reticle: { w: 0.0374, h: 0.0308, y: AXIS, f: 0, kind: 1 } },
  dot: { lens: [{ round: 0.0147, y: AXIS, f: 0.0275, dome: 0.2 }, { round: 0.0147, y: AXIS, f: -0.0265, dome: 0.12 }], reticle: { round: 0.0146, y: AXIS, f: 0.026, kind: 0, color: [2.2, 0, 0.05] }, glass: { tint: 0x9fb0c8, coat: 0xa8563a, opacity: 0.05 } },
  reflex: { axis: 0.015, lens: [{ w: 0.0247, h: 0.0159, y: 0.0135, f: 0.0052 }], reticle: { w: 0.0247, h: 0.0159, y: 0.0135, f: 0.005, kind: 0, color: [2.2, 0, 0.05] }, glass: { tint: 0x9fb0c8, coat: 0x5a78c8, opacity: 0.05 } },
  scope4: { lens: [{ round: 0.0206, y: AXIS, f: 0.0598, dome: 0.35 }], glass: { tint: 0x0a1420, coat: 0x6a3a20, opacity: 0.6 }, tube: { r: 0.0201, y: AXIS, f: -0.0652 } },
}
// boxes round the pieces of a gun that can come off: [x0, y0, f0, x1, y1, f1], see tools/weapons/pieces.mjs
/**
 * rail: height of its top. own: the box of the sight the gun has from the start. sights: where the middle of each sight goes.
 * irons: [rear, front] places and the box of the folded ones they replace. near: how much closer to the eye the gun comes with this sight.
 */
export const MOUNTS = {
  ar: { rail: 0.0879, own: [-0.034, 0.08, 0.021, 0.028, 0.145, 0.107], at: { dot: 0.05, scope4: 0.042 }, irons: { rear: -0.035, front: 0.397, off: [[-0.016, 0.085, -0.048, 0.017, 0.098, -0.021], [-0.0135, 0.085, 0.379, 0.0135, 0.099, 0.412]] },
    near: { iron: -0.045 }, can: ['silencer', 0.447], mag: 'magAr' },
  smg: { rail: 0.085, own: [-0.026, 0.0785, 0.02, 0.027, 0.131, 0.07], at: { holo: 0.05 }, irons: { rear: -0.045, front: 0.235 }, near: { iron: -0.04 }, can: ['silencerS', 0.272], mag: 'magSmg' },
  shotgun: { rail: 0.0784, own: [-0.017, 0.076, -0.03, 0.017, 0.105, -0.002], at: { dot: 0.03, holo: 0.045 } },
  sniper: { rail: 0.0862, own: [-0.04, 0.0795, -0.09, 0.04, 0.17, 0.264], at: { scope4: 0 }, near: { scope4: 0.026 }, brake: [-0.02, 0.04, 0.76, 0.02, 0.085, 0.87], can: ['silencer', 0.763], mag: 'magSniper' },
  // the two below come without any sight: the standard one is put on from here too
  dmr: { bare: true, rail: 0.085, eyeAt: 0.074, at: { scope4: 0.042, holo: 0.058, dot: 0.046 }, irons: { rear: -0.026, front: 0.46 }, near: { iron: -0.04 }, brake: [-0.02, 0.03, 0.695, 0.02, 0.08, 0.78], can: ['silencer', 0.703], mag: 'magDmr' },
  lmg: { bare: true, rail: 0.088, eyeAt: 0.074, on: 'cover', at: { holo: 0.066, dot: 0.056, scope4: 0.052 }, irons: { rear: 0.022, front: 0.478 }, near: { iron: -0.04 } },
  pistol: { rail: 0.0472, own: null, at: { dot: -0.01 }, as: { dot: 'reflex' }, on: 'slide', can: ['silencerS', 0.1405], mag: 'magPistol' },
}

const shift = (q, y, f) => ({ ...q, y: q.y + y, f: q.f + f })
/**
 * What has to change on a gun for these parts, or null when it is the standard gun.
 *   off    boxes of pieces that come off        add   [{ part, y, f, on }]        mag   part that takes the magazine's place
 *   info   the gun's own description with the new sight, muzzle, glass and mark. eyeAt: the point the aiming distance is measured from.
 *          ring: a ring right before the eye, which the kick must not throw off the post in front.
 */
export function dress(id, parts, info) {
  const M = MOUNTS[id]; if (!M || (!M.bare && (!parts || isStandard(id, parts)))) return null
  const fit = fitOf(id, parts), std = fitOf(id), off = [], add = [], nodes = { ...info.nodes }, out = { ...info, nodes, eyeAt: M.eyeAt ?? info.nodes.sight[2] }
  if (M.bare || fit.sight !== std.sight) {
    if (M.own) off.push(M.own)
    out.lens = out.reticle = out.tube = null; out.eyeAt += M.near?.[fit.sight] || 0
    if (fit.sight === 'iron') {
      off.push(...(M.irons.off || [])); out.ring = true; add.push({ part: 'ironRear', y: M.rail, f: M.irons.rear, on: M.on }, { part: 'ironFront', y: M.rail, f: M.irons.front })
      nodes.sight = [0, M.rail + AXIS, M.irons.rear - 0.006]; nodes.front = [0, M.rail + AXIS, M.irons.front + 0.0067]
    } else {
      const part = M.as?.[fit.sight] || fit.sight, s = SIGHTS[part], f = M.at[fit.sight]
      add.push({ part, y: M.rail, f, on: M.on }); delete nodes.front
      nodes.sight = [0, M.rail + (s.axis ?? AXIS), f + (s.tube ? s.tube.f : 0)]
      out.lens = s.lens.map((q) => shift(q, M.rail, f)); out.glass = s.glass; out.glassOn = M.on
      if (s.reticle) out.reticle = shift(s.reticle, M.rail, f)
      if (s.tube) out.tube = shift(s.tube, M.rail, f)
    }
  }
  if (fit.muzzle === 'silencer') {
    if (M.brake) off.push(M.brake)
    const [part, f] = M.can, y = info.nodes.muzzle[1]; add.push({ part, y, f }); nodes.muzzle = [0, y, f + (part === 'silencer' ? 0.19 : 0.138)]
  }
  return { key: `${fit.sight}-${fit.muzzle}-${fit.mag}`, off, add, mag: fit.mag === 'big' ? M.mag : null, info: out }
}

const labels = new WeakMap()
/** The connected pieces of a geometry: piece number of every corner, and the box of every piece. About 10 ms for a rifle, once. */
function pieces(geo) {
  if (labels.has(geo)) return labels.get(geo)
  const P = geo.attributes.position, I = geo.index, n = P.count, par = new Int32Array(n), same = new Map(), find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i }
  for (let i = 0; i < n; i++) par[i] = i
  for (let i = 0; i < n; i++) { const k = (Math.round(P.getX(i) * 5e4) + 2e5) * 4e5 * 4e5 + (Math.round(P.getY(i) * 5e4) + 2e5) * 4e5 + Math.round(P.getZ(i) * 5e4) + 2e5, j = same.get(k); if (j === undefined) same.set(k, i); else par[find(i)] = find(j) }
  for (let i = 0; i < I.count; i += 3) { const a = find(I.getX(i)); par[find(I.getX(i + 1))] = a; par[find(I.getX(i + 2))] = a }
  const of = new Int32Array(n), box = new Map()
  for (let i = 0; i < n; i++) {
    const f = (of[i] = find(i)), x = P.getX(i), y = P.getY(i), z = -P.getZ(i); let b = box.get(f); if (!b) box.set(f, (b = [x, y, z, x, y, z]))
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z)
  }
  const r = { of, box }; labels.set(geo, r); return r
}
/** The same geometry without the pieces that lie completely inside one of the boxes. Shares everything but the list of triangles. */
export function without(geo, boxes) {
  if (!boxes.length) return geo
  const { of, box } = pieces(geo), gone = new Set(), I = geo.index, keep = []
  for (const [k, b] of box) if (boxes.some((o) => b[0] >= o[0] && b[1] >= o[1] && b[2] >= o[2] && b[3] <= o[3] && b[4] <= o[4] && b[5] <= o[5])) gone.add(k)
  for (let i = 0; i < I.count; i += 3) if (!gone.has(of[I.getX(i)])) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2))
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a)
  g.setIndex(new THREE.BufferAttribute(geo.attributes.position.count > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1)); g.boundingSphere = geo.boundingSphere; g.name = geo.name
  return g
}
