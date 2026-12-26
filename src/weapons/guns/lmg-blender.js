import { Kit } from '../kit.js'
import { text, snow, starfield, INLAY, GOLD } from './common.js'

// Bellringer 100, with its shape from Blender (blender/gun_lmg.py). No sight of its own: fit.js puts one on the cover (rail top 0.088) and the front post on the gas block.
const BY = 0.056
const k = new Kit(), c = new Kit(), m = new Kit(), S = 0.0182
for (const s of [-1, 1]) {
  k.decal(s * S, 0.0572, s < 0 ? 0.014 : 0.018, 0.106, 0.0135, s < 0 ? '-x' : 'x', text('BELLRINGER', { stencil: true, color: GOLD, alpha: 1, align: 'center' }), INLAY)
  k.decal(s * (S + 0.0006), 0.0585, 0.205, 0.05, 0.0056, s < 0 ? '-x' : 'x', text(s < 0 ? 'CAL 6.8x51  BELT' : 'RING THEM ALL IN', { alpha: 0.75, align: 'center' }))
}
k.decal(-S - 0.0006, 0.0505, 0.205, 0.05, 0.0042, '-x', text('SN 100-24-12', { alpha: 0.6, align: 'center' }))
m.decal(-0.0415, -0.0845, 0.09, 0.034, 0.0115, '-x', text('100', { stencil: true, color: GOLD, alpha: 1, align: 'center' }), INLAY)
m.decal(-0.0415, -0.0375, 0.0865, 0.026, 0.02, '-x', snow([[0.5, 0.5, 0.44, 1], [0.12, 0.2, 0.1, 3], [0.88, 0.8, 0.1, 3]]), INLAY); m.decal(-0.0415, -0.08, 0.146, 0.026, 0.02, '-x', snow([[0.5, 0.5, 0.44, 1], [0.12, 0.2, 0.1, 3], [0.88, 0.8, 0.1, 3]]), INLAY)

export default {
  length: 1.05, bore: BY, decals: k.decals, markings: { mag: m.decals, cover: c.decals },
  pivots: { trigger: [0, 0.008, -0.034], cover: [0, 0.074, -0.176] },
  nodes: { muzzle: [0, BY, 0.71], eject: [0.024, 0.046, 0.12], sight: [0, 0.1216, 0.014], leftHand: [0, 0.02, 0.32], rightHand: [0, -0.045, -0.022] },
  // Places along the belt, [x, y] at f: from the round in the feedway down to the tin when it is laid in; and as it hangs out of a new tin, loose end first.
  belt: {
    f: 0.118, pitch: 0.0136, count: 10,
    laid: [[0.002, 0.0705], [-0.012, 0.0705], [-0.0245, 0.0685], [-0.0345, 0.0605], [-0.0395, 0.0485], [-0.041, 0.0345], [-0.0405, 0.0205], [-0.0385, 0.0065], [-0.036, -0.007], [-0.036, -0.022]],
    loose: [[-0.0625, -0.042], [-0.0635, -0.028], [-0.0635, -0.014], [-0.062, -0.001], [-0.0565, 0.0105], [-0.0475, 0.0155], [-0.0395, 0.0105], [-0.0365, 0.0005], [-0.036, -0.012], [-0.036, -0.026]],
  },
}
