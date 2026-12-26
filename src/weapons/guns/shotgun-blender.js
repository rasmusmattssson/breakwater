import { Kit } from '../kit.js'
import { text, snow, holly, INLAY, GOLD, SILVER } from './common.js'

// Dockhand 12, Christmas-market edition, with its shape from Blender (blender/gun_shotgun.py). Same numbers as shotgun.js wherever an animation depends on them.
const BY = 0.054, sy = 0.0935
const k = new Kit(), L = -0.0173, R = 0.0173
k.decal(L, 0.0605, 0.0135, 0.058, 0.0078, '-x', text('DOCKHAND 12', { stencil: true, color: GOLD, alpha: 1 }), INLAY)
k.decal(L, 0.0445, 0.0105, 0.066, 0.0175, '-x', holly({ n: 5 }), INLAY)
k.decal(L, 0.0298, 0.017, 0.044, 0.0038, '-x', text('12 GA  2 3/4 IN  GOOD CHILDREN ONLY', { alpha: 0.6 }))
k.decal(L, 0.0205, 0.02, 0.036, 0.0105, '-x', snow([[0.5, 0.5, 0.46, 1], [0.2, 0.5, 0.28, 0], [0.8, 0.5, 0.28, 2], [0.04, 0.5, 0.12, 3], [0.96, 0.5, 0.12, 3]], { color: SILVER }), INLAY)
k.decal(R, 0.0252, 0.099, 0.084, 0.0165, 'x', holly({ n: 7 }), INLAY)
k.decal(R, 0.0555, 0.018, 0.056, 0.0076, 'x', text('DOCKHAND 12', { stencil: true, color: GOLD, alpha: 1, align: 'center' }), INLAY)
k.decal(R, 0.0395, 0.018, 0.058, 0.0165, 'x', snow([[0.5, 0.5, 0.47, 1], [0.21, 0.5, 0.3, 0], [0.79, 0.5, 0.3, 2], [0.36, 0.16, 0.1, 3], [0.64, 0.84, 0.1, 3], [0.05, 0.4, 0.1, 3], [0.95, 0.6, 0.1, 3]], { color: SILVER }), INLAY)
k.decal(R, 0.0215, 0.022, 0.046, 0.0038, 'x', text('PIER 9 STORES  No. 24', { alpha: 0.6 }))

export default {
  length: 1.01, bore: BY, decals: k.decals,
  pivots: { trigger: [0, 0.004, -0.036] },
  nodes: { muzzle: [0, BY, 0.628], eject: [0.024, 0.052, 0.1], sight: [0, sy, -0.016], front: [0, sy, 0.603], leftHand: [0, 0.0, 0.31], rightHand: [0, -0.03, -0.045] },
}
