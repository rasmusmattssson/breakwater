import { Kit } from '../kit.js'
import { text, snow, INLAY, GOLD } from './common.js'

// Wasp 9, candy-cane edition, with its shape from Blender (blender/gun_smg.py). Same numbers as smg.js wherever an animation depends on them.
const BY = 0.054, wy = 0.112, wf = 0.046
const k = new Kit(), L = -0.017, R = 0.017
k.decal(L, 0.0467, 0.1, 0.07, 0.019, '-x', snow([[0.5, 0.5, 0.42, 1], [0.24, 0.5, 0.25, 0], [0.76, 0.5, 0.25, 2], [0.37, 0.24, 0.09, 3], [0.63, 0.76, 0.09, 3], [0.1, 0.36, 0.1, 3], [0.9, 0.64, 0.1, 3], [0.09, 0.74, 0.06, 3], [0.91, 0.26, 0.06, 3]]), INLAY)
k.decal(L, 0.0458, 0.015, 0.05, 0.0084, '-x', text('WASP 9', { stencil: true, color: GOLD, alpha: 1 }), INLAY)
k.decal(L, 0.0388, 0.015, 0.05, 0.0038, '-x', text('CAL 9x19  CHRISTMAS WATCH', { alpha: 0.75 }))
k.decal(R, 0.0435, 0.007, 0.05, 0.0084, 'x', text('WASP 9', { stencil: true, color: GOLD, alpha: 1, align: 'center' }), INLAY)
k.decal(R, 0.0513, 0.119, 0.032, 0.026, 'x', snow([[0.5, 0.5, 0.42, 1], [0.12, 0.2, 0.09, 3], [0.88, 0.8, 0.09, 3], [0.88, 0.16, 0.06, 3], [0.1, 0.8, 0.06, 3]]), INLAY)
k.decal(-0.01535, 0.0165, 0.091, 0.036, 0.0045, '-x', text('SN W9-24-12', { alpha: 0.65 }))
k.decal(-0.01365, 0.0228, 0.0175, 0.0095, 0.0032, '-x', text('SAFE', { align: 'center' })); k.decal(-0.0131, 0.0085, 0.01, 0.0095, 0.0032, '-x', text('FULL', { align: 'center', color: '#ff7a5c', alpha: 1 }))
k.decal(0, 0.0901, 0.02285, 0.024, 0.0095, 'back', snow([[0.5, 0.5, 0.46, 1], [0.2, 0.5, 0.2, 3], [0.8, 0.5, 0.2, 3]]), INLAY)

export default {
  length: 0.555, bore: BY, decals: k.decals, axis: { candy: 0.052 },
  pivots: { trigger: [0, 0.006, -0.036] },
  nodes: { muzzle: [0, BY, 0.316], eject: [0.022, 0.057, 0.07], sight: [0, wy, wf], leftHand: [0, 0.03, 0.2], rightHand: [0, -0.045, -0.02] },
  lens: [{ w: 0.0302, h: 0.0268, y: 0.1119, f: wf + 0.012, tilt: 0.0012 }], glass: { tint: 0x9fb0c8, coat: 0x5a78c8, opacity: 0.05 },
  reticle: { w: 0.0302, h: 0.0268, y: 0.1119, f: wf + 0.0118, kind: 0, color: [2.2, 0, 0.05] },
}
