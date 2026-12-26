import { Kit } from '../kit.js'
import { text, snow, INLAY, GOLD } from './common.js'

// KV-7, Christmas Eve watch edition, with its shape from Blender (blender/gun_ar.py). Holds what is not shape: where hands, sight and muzzle are,
// the glass, and the markings. Same numbers as ar.js wherever an animation depends on them.
const BY = 0.056, wy = 0.1215, wf = 0.074
const k = new Kit(), L = -0.0146, R = 0.0146
k.decal(L, 0.0035, 0.1035, 0.043, 0.0085, '-x', text('KV-7', { stencil: true, size: 0.95, color: GOLD, alpha: 1 }), INLAY)
k.decal(L, -0.0075, 0.1035, 0.043, 0.0045, '-x', text('CAL 5.6x43  MOD 2', { alpha: 0.7 }))
k.decal(L, -0.0135, 0.1035, 0.043, 0.004, '-x', text('No. 2412', { alpha: 0.6 }))
k.decal(-0.0121, 0.0232, 0.004, 0.01, 0.0032, '-x', text('SAFE', { align: 'center' })); k.decal(-0.0121, 0.0078, 0.0085, 0.01, 0.0032, '-x', text('AUTO', { align: 'center', color: '#d8573c', alpha: 1 })); k.decal(-0.0121, 0.0175, 0.0245, 0.01, 0.0032, '-x', text('SEMI', { align: 'center' }))
k.decal(R, 0.002, 0.1035, 0.042, 0.007, 'x', text('KV-7', { stencil: true, color: GOLD, alpha: 1 }), INLAY)
k.decal(R, -0.009, 0.1035, 0.042, 0.004, 'x', text('CHRISTMAS EVE WATCH', { alpha: 0.65 }))
k.decal(-0.0196, 0.0545, 0.02, 0.056, 0.0125, '-x', snow([[0.5, 0.5, 0.46, 1], [0.24, 0.5, 0.3, 0], [0.76, 0.5, 0.3, 2], [0.37, 0.2, 0.1, 3], [0.63, 0.8, 0.1, 3], [0.07, 0.36, 0.12, 3], [0.93, 0.64, 0.12, 3]]), INLAY)

export default {
  length: 0.79, bore: BY, decals: k.decals,
  pivots: { trigger: [0, 0.006, -0.036] },
  nodes: { muzzle: [0, BY, 0.52], eject: [0.022, 0.0575, 0.06], sight: [0, wy, wf], leftHand: [0, 0.03, 0.305], rightHand: [0, -0.045, -0.022] },
  lens: [{ w: 0.0374, h: 0.0308, y: wy, f: wf + 0.017 }, { w: 0.0374, h: 0.0308, y: wy, f: wf - 0.016 }],
  reticle: { w: 0.0374, h: 0.0308, y: wy, f: wf, kind: 1 },
}
