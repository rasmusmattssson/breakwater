import { Kit } from '../kit.js'
import { text, snow, INLAY, GOLD } from './common.js'

// Longwatch .338, North Pole edition, with its shape from Blender (blender/gun_sniper.py). Same numbers as sniper.js wherever an animation depends on them.
const BY = 0.062, sy = 0.1235
const k = new Kit(), L = -0.01535, R = 0.01535, low = 0.0146
const field = [[0.5, 0.5, 0.45, 1], [0.33, 0.52, 0.3, 0], [0.67, 0.48, 0.3, 2], [0.19, 0.46, 0.2, 2], [0.81, 0.56, 0.2, 0], [0.41, 0.17, 0.08, 3], [0.6, 0.86, 0.08, 3], [0.26, 0.84, 0.08, 3], [0.74, 0.14, 0.08, 3], [0.1, 0.6, 0.1, 3], [0.9, 0.36, 0.1, 3], [0.04, 0.4, 0.06, 3], [0.96, 0.62, 0.06, 3]]
k.decal(L, 0.0265, 0.094, 0.125, 0.0245, '-x', snow(field), INLAY); k.decal(R, 0.0265, 0.094, 0.125, 0.0245, 'x', snow(field), INLAY)
k.decal(L, 0.0265, 0.005, 0.05, 0.005, '-x', text('WORKSHOP SECTION 24', { color: GOLD, alpha: 1 }), INLAY)
k.decal(-low, -0.0012, 0.104, 0.066, 0.0112, '-x', text('LONGWATCH', { stencil: true, color: GOLD, alpha: 1 }), INLAY); k.decal(low, -0.0012, 0.104, 0.066, 0.0112, 'x', text('LONGWATCH', { stencil: true, color: GOLD, alpha: 1 }), INLAY)
k.decal(-low, -0.0128, 0.104, 0.066, 0.0048, '-x', text('CAL .338 LW   NORTH POLE', { alpha: 0.75 }))
k.decal(-0.0223, sy - 0.0005, -0.0695, 0.03, 0.0052, '-x', text('5-25x56', { alpha: 0.85 }))
k.decal(-0.0164, 0.0425, -0.27, 0.036, 0.0055, '-x', text('NP-4 / 24', { color: GOLD, alpha: 1 }), INLAY)

export default {
  length: 1.19, bore: BY, decals: k.decals, axis: { nordic: 0.0714 },
  pivots: { trigger: [0, 0.006, -0.034], bolt: [0, BY, 0.05] },
  nodes: { muzzle: [0, BY, 0.868], eject: [0.022, 0.064, 0.09], sight: [0, sy, -0.086], leftHand: [0, 0.034, 0.34], rightHand: [0, -0.045, -0.02] },
  lens: [{ round: 0.0278, y: sy, f: 0.2525, dome: 0.35 }, { round: 0.0196, y: sy, f: -0.0835, dome: 0.3 }], glass: { tint: 0x0a1420, coat: 0x3a2a70, opacity: 0.55 },
}
