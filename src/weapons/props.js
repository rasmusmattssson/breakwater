import * as THREE from 'three'
import { Kit, surf } from './kit.js'
import { uberMaterial, PATTERN as P } from './materials.js'
import { S } from './guns/common.js'
import { modelParts } from './mesh.js'
import { MODELS } from '../shared/models.js'

// Things that are not guns: the frag grenade and the knife.
let mat = null
export const propMaterial = () => (mat ??= uberMaterial({}))
const cache = {}
/** The Christmas versions from Blender (blender/prop_frag.py), or null when the shapes in this file are used. */
const model = () => { if (cache.model === undefined) cache.model = MODELS.frag?.view ? { parts: modelParts(MODELS.frag), mat: uberMaterial({ baked: MODELS.frag }) } : null; return cache.model }

/** Frag grenade, 9.5 cm tall, centred on its body. Named parts: pin and lever (hidden once armed). */
export function buildGrenade() {
  const g = new THREE.Group(), made = model(); g.name = 'grenade'
  if (made) cache.nade ??= ['body', 'lever', 'pin'].map((n) => [n, made.parts[n]])
  if (!cache.nade) {
    const body = new Kit(), lever = new Kit(), pin = new Kit(), green = surf(0x4d5636, 0.55, 0.1, 0.8, P.paint)
    const up = (k, fn) => k.at(0, 0, 0, Math.PI / 2, 0, 0, fn)
    up(body, () => {
      body.use(green)
      const pts = [[-0.031, 0]]; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + i / 12 * Math.PI; if (i > 0 && i < 12) pts.push([Math.sin(a) * 0.0325, 0.0045 + Math.cos(a) * 0.0245]) }
      pts.push([0.033, 0.0125, 0.001], [0.036, 0.0125, 0.001], [0.036, 0])
      body.lathe(pts, { seg: 30, crease: 0.7 })
      // segmented shell: raised pads in rows
      for (let r = 0; r < 5; r++) {
        const y = -0.021 + r * 0.0104, rad = 0.0045 + Math.sqrt(Math.max(0, 1 - (y / 0.0325) ** 2)) * 0.0245, tilt = Math.asin(THREE.MathUtils.clamp(y / 0.036, -1, 1))
        for (let i = 0; i < 9; i++) body.at(0, 0, y, 0, 0, i / 9 * Math.PI * 2 + r * 0.0, () => body.at(rad - 0.0005, 0, 0, 0, tilt, 0, () => body.box(0, 0, 0, 0.0052, rad * 0.6, 0.0084, 0.0016)))
      }
      body.use(S.darkSteel).lathe([[0.035, 0], [0.035, 0.0105, 0.0008], [0.047, 0.0105, 0.001], [0.049, 0.0085, 0.001], [0.053, 0.0085, 0.001], [0.053, 0]], { seg: 22 })
      body.use(S.yellow).lathe([[0.0305, 0.0163], [0.0325, 0.0152, 0], [0.034, 0.0128]], { seg: 26 })
    })
    lever.use(S.steel).prism([[0.004, 0.0535, 0.002], [-0.006, 0.0565, 0.003], [-0.016, 0.053, 0.004], [-0.0285, 0.03, 0.01], [-0.0335, 0.004, 0.02], [-0.0325, -0.02, 0.006], [-0.0312, -0.02], [-0.0318, 0.004, 0.02], [-0.0268, 0.0292, 0.01], [-0.015, 0.0508, 0.004], [0.004, 0.0508]], 0.0115, { bevel: 0.0005 })
    const ring = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; ring.push([0.0275 + Math.cos(a) * 0.0115, 0.0435 + Math.sin(a) * 0.0115, 0.001 * Math.sin(a * 2)]) }
    pin.use(S.steel).wire(ring, 0.0011, { seg: 6, samples: 40 }); pin.pin(0.004, 0.0445, 0, 0.0012, 0.028)
    cache.nade = [['body', body.geometry()], ['lever', lever.geometry()], ['pin', pin.geometry()]]
  }
  for (const [n, geo] of cache.nade) { const m = new THREE.Mesh(geo, made ? made.mat : propMaterial()); m.name = n; m.castShadow = n === 'body'; g.add(m) }
  return g
}

/** Fighting knife, blade along +X, handle centred on the origin. One mesh. */
export function buildKnife() {
  const made = model(); if (made) cache.knife = made.parts.knife
  if (!cache.knife) {
    const k = new Kit()
    k.at(0, 0, 0, 0, -Math.PI / 2, 0, () => { // local forward becomes +X
      k.use(S.rubber).prism([[-0.058, -0.0125, 0.004], [-0.03, -0.0105, 0.02], [0, -0.013, 0.02], [0.03, -0.0105, 0.02], [0.052, -0.013, 0.004], [0.052, 0.0115, 0.004], [0, 0.0125, 0.03], [-0.058, 0.0115, 0.004]], 0.021, { bevel: 0.006, bevelSeg: 3 })
      for (let i = 0; i < 7; i++) k.box(0, 0, -0.04 + i * 0.0125, 0.0222, 0.0262, 0.0028, 0.0012)
      k.use(S.black).prism([[0.0525, -0.022, 0.003], [0.059, -0.022, 0.003], [0.059, 0.017, 0.003], [0.0525, 0.017, 0.003]], 0.017, { bevel: 0.0016 }); k.box(0, 0, -0.0605, 0.019, 0.021, 0.006, 0.0018)
      // blade: a dark flat with a bright ground edge
      k.use({ ...S.black, r: 0.36, m: 0.9 }).prism([[0.058, -0.004], [0.176, -0.004], [0.212, 0.0075, 0.004], [0.19, 0.0125, 0.02], [0.15, 0.0125], [0.058, 0.0125]], 0.0042, { bevel: 0.0008 })
      const e = (s) => [[0.064, -0.0145], [0.168, -0.0145], [0.2145, 0.0072], [0.176, -0.0035], [0.064, -0.0035]].map((p) => [p[0], p[1], 0])
      k.use({ ...S.steel, r: 0.2 })
      for (const s of [-1, 1]) { const E = e(), id = E.map(([f, y], i) => k.vert(i < 3 ? 0 : s * 0.0021, y, -f, s * 0.95, -0.3, 0, 0)); if (s > 0) { k.tri(id[0], id[1], id[3]); k.tri(id[0], id[3], id[4]); k.tri(id[1], id[2], id[3]) } else { k.tri(id[0], id[3], id[1]); k.tri(id[0], id[4], id[3]); k.tri(id[1], id[3], id[2]) } }
      for (let i = 0; i < 6; i++) k.use(S.black).box(0, 0.0128, 0.072 + i * 0.006, 0.0046, 0.0022, 0.003, 0.0005)
    })
    cache.knife = k.geometry()
  }
  const m = new THREE.Mesh(cache.knife, made ? made.mat : propMaterial()); m.name = 'knife'; m.frustumCulled = false; return m
}
