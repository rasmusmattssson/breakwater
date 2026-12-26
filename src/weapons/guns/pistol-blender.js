import { Kit } from '../kit.js'
import { text, snow, INLAY, GOLD, SILVER } from './common.js'

// TERN 9, gingerbread edition, with its shape from Blender (blender/gun_pistol.py). Same numbers as pistol.js wherever an animation depends on them.
const BY = 0.0345, sy = 0.0545
const k = new Kit(), s = new Kit()
s.decal(-0.01302, 0.0312, 0.0345, 0.034, 0.0082, '-x', text('TERN 9', { stencil: true, color: GOLD, alpha: 1 }), INLAY)
s.decal(-0.01302, 0.0312, 0.072, 0.036, 0.0128, '-x', snow([[0.5, 0.5, 0.46, 1], [0.2, 0.52, 0.27, 0], [0.8, 0.52, 0.27, 2], [0.36, 0.2, 0.1, 3], [0.64, 0.82, 0.1, 3], [0.05, 0.3, 0.09, 3], [0.95, 0.74, 0.09, 3]], { color: SILVER }), INLAY)
s.decal(0.01302, 0.0312, 0.073, 0.034, 0.0128, 'x', snow([[0.5, 0.5, 0.46, 1], [0.2, 0.52, 0.27, 2], [0.8, 0.52, 0.27, 0], [0.36, 0.2, 0.1, 3], [0.64, 0.82, 0.1, 3]], { color: SILVER }), INLAY)
s.decal(0.01302, 0.0262, 0.0, 0.03, 0.0036, 'x', text('P11-2412', { alpha: 0.7, align: 'center' }))
s.decal(0, 0.0302, -0.0504, 0.0115, 0.0115, 'back', snow([[0.5, 0.5, 0.46, 1]]), INLAY)
k.decal(-0.01165, 0.0165, 0.098, 0.034, 0.0032, '-x', text('NORTH QUAY BAKERY', { alpha: 0.75, align: 'center' }))

export default {
  length: 0.205, bore: BY, decals: k.decals, markings: { slide: s.decals },
  pivots: { trigger: [0, 0.004, -0.034] },
  nodes: { muzzle: [0, BY, 0.14], eject: [0.008, 0.05, 0.036], sight: [0, sy, -0.038], front: [0, sy, 0.123], leftHand: [-0.004, -0.05, -0.015], rightHand: [0, -0.045, -0.03] },
}
