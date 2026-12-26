import { Kit } from '../kit.js'
import { text, snow, starfield, INLAY, GOLD } from './common.js'

// Flurry, the snowball launcher, with its shape from Blender (blender/gun_snowball.py).
const BY = 0.056
const k = new Kit(), R = 0.0304, WHITE = '#f3f6f8', DEEP = '#22404e'
for (const s of [-1, 1]) {
  const a = s < 0 ? '-x' : 'x'
  k.decal(s * R, 0.062, 0.2805, 0.112, 0.0225, a, text('FLURRY', { stencil: true, color: DEEP, alpha: 0.95, align: 'center' }))
  k.decal(s * (R + 0.0002), 0.0445, 0.2805, 0.1, 0.0056, a, text(s < 0 ? 'SNOWBALL WORKS  NORTH QUAY' : 'KEEP COLD  DO NOT LICK', { color: DEEP, alpha: 0.85, align: 'center' }))
}
k.decal(0.0299, 0.046, -0.007, 0.036, 0.036, 'x', snow([[0.5, 0.5, 0.47, 1]]), { r: 0.45 })
k.decal(0.0312, 0.079, 0.15, 0.056, 0.005, 'x', text('AIR 12 BAR  60 MM', { color: DEEP, alpha: 0.8, align: 'center' }))
k.decal(0.0312, 0.024, 0.155, 0.044, 0.0042, 'x', text('SN 24-12-0007', { color: DEEP, alpha: 0.7, align: 'center' }))

export default {
  length: 0.80, bore: BY, decals: k.decals,
  pivots: { trigger: [0, 0.01, -0.034], needle: [0, 0.097, 0.034] },
  nodes: { muzzle: [0, BY, 0.49], eject: [0.03, 0.056, 0.07], sight: [0, 0.138, 0.005], front: [0, 0.138, 0.443], leftHand: [0, 0.01, 0.286], rightHand: [0, -0.045, -0.022] },
  // The snowballs in the basket [x, y, f], in the order they are used up from the end.
  rack: { part: 'ball', in: 'mag', at: [[-0.0595, 0.0495, 0.047], [-0.0612, 0.0488, 0.0945], [-0.059, 0.0495, 0.142], [-0.0608, 0.049, 0.1895], [-0.0625, 0.0925, 0.19], [-0.0585, 0.0935, 0.143], [-0.0618, 0.0925, 0.0955], [-0.059, 0.093, 0.048]] },
  gauge: { axis: [0, Math.sin(38 * Math.PI / 180), Math.cos(38 * Math.PI / 180)], from: 2.1, to: -2.1 },
}
