import { Kit } from '../kit.js'
import { text, starfield, bethlehem, INLAY, GOLD } from './common.js'

// Lodestar 14, with its shape from Blender (blender/gun_dmr.py). It has no sight of its own: fit.js puts one on the rail (its top is 0.085),
// so nodes.sight only says where the standard scope looks from.
const BY = 0.056
const k = new Kit(), L = -0.0151, R = 0.0151
k.decal(L, 0.0285, 0.105, 0.078, 0.0118, '-x', text('LODESTAR', { stencil: true, color: GOLD, alpha: 1 }), INLAY); k.decal(R, 0.0285, 0.105, 0.078, 0.0118, 'x', text('LODESTAR', { stencil: true, color: GOLD, alpha: 1 }), INLAY)
k.decal(L, 0.0165, 0.105, 0.078, 0.0052, '-x', text('14   CAL 7.62x51', { alpha: 0.75 })); k.decal(R, 0.0165, 0.105, 0.078, 0.0052, 'x', text('FOLLOW THE STAR', { alpha: 0.65 }))
k.decal(-0.0159, 0.0525, 0.022, 0.066, 0.0165, '-x', starfield(24, 7), INLAY)
for (const s of [-1, 1]) { // let into the wood of the stock
  k.decal(s * 0.01735, -0.018, -0.308, 0.032, 0.074, s < 0 ? '-x' : 'x', bethlehem, INLAY); k.decal(s * 0.0167, 0.036, -0.092, 0.05, 0.013, s < 0 ? '-x' : 'x', starfield(9, 11), INLAY)
}

export default {
  length: 1.12, bore: BY, decals: k.decals,
  pivots: { trigger: [0, 0.008, -0.034] },
  nodes: { muzzle: [0, BY, 0.772], eject: [0.022, 0.058, 0.085], sight: [0, 0.1186, -0.0202], leftHand: [0, 0.03, 0.3], rightHand: [0, -0.045, -0.022] },
}
