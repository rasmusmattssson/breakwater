import { Kit } from '../kit.js'
import { text, snow, holly, INLAY, GOLD, SILVER } from './common.js'

// Krampus .44, with its shape from Blender (blender/gun_revolver.py). The cylinder and all that belongs to it swing about `drum.hinge`; view.js moves them.
const BY = 0.042, CY = 0.0286, sy = 0.066
const k = new Kit()
for (const s of [-1, 1]) {
  const d = s < 0 ? '-x' : 'x'
  k.decal(s * 0.0117, BY, 0.155, 0.056, 0.0062, d, text(s < 0 ? 'KRAMPUS .44' : 'NAUGHTY LIST', { stencil: true, color: GOLD, alpha: 1, align: 'center' }), INLAY)
  k.decal(s * 0.0121, BY, 0.0995, 0.034, 0.0084, d, holly({ n: 5 }), INLAY)
  k.decal(s * 0.0089, 0.0195, -0.0265, 0.021, 0.0125, d, snow([[0.5, 0.5, 0.46, 1], [0.14, 0.26, 0.13, 3], [0.86, 0.74, 0.13, 3], [0.16, 0.8, 0.1, 3], [0.85, 0.2, 0.1, 3]], { color: GOLD }), INLAY)
}
k.decal(-0.0074, 0.0012, 0.071, 0.017, 0.0036, '-x', text('24-12-44', { alpha: 0.75, align: 'center' }))

export default {
  length: 0.285, bore: BY, decals: k.decals, markings: {},
  pivots: { trigger: [0, 0.002, -0.033], hammer: [0, 0.0155, 0.014], bell: [0, 0.0144, -0.1212], crane: [-0.004, 0.003, 0], cylinder: [0, CY, 0], rod: [0, CY, 0], loader: [0, CY, 0], round: [0, CY, 0], case: [0, CY, 0] },
  nodes: { muzzle: [0, BY, 0.202], eject: [-0.03, 0.002, 0.005], sight: [0, sy, -0.007], front: [0, sy, 0.19], leftHand: [-0.004, -0.05, -0.015], rightHand: [0, -0.045, -0.03] },
  drum: { hinge: [-0.004, 0.003], axis: CY, ring: 0.0134, open: 102 * Math.PI / 180, count: 6, parts: ['crane', 'cylinder', 'rod', 'loader'] },
}
