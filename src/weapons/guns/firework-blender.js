import { Kit } from '../kit.js'
import { text, starfield, INLAY, GOLD } from './common.js'

// Midnight, the firework launcher, with its shape from Blender (blender/gun_firework.py). It breaks open about `tube`'s pivot; the rocket (`mag`) lies in the tube and moves with it.
const TY = 0.062, HINGE = [0, 0.008, -0.158], INK = '#17130f'
const k = new Kit(), t = new Kit(), m = new Kit(), D = 0.0477
for (const [s, x, y, w] of [['XII', 0, 0.0268, 0.0125], ['III', 0.0262, 0, 0.0095], ['VI', 0, -0.0268, 0.0095], ['IX', -0.0262, 0, 0.0085]]) k.decal(x, TY + y, D, w, 0.0088, 'back', text(s, { color: INK, alpha: 0.95, align: 'center', size: 0.95, squeeze: 0.8 }))
k.decal(0, TY + 0.0125, D, 0.017, 0.0026, 'back', text('NORTH QUAY', { color: INK, alpha: 0.7, align: 'center' }))
for (const s of [-1, 1]) {
  const a = s < 0 ? '-x' : 'x'
  t.decal(s * 0.0452, 0.0505, 0.257, 0.094, 0.0145, a, text('MIDNIGHT', { stencil: true, color: GOLD, alpha: 1, align: 'center' }), { ...INLAY, rx: -0.03 })
  k.decal(s * 0.0168, 0.0095, 0.108, 0.05, 0.0046, a, text(s < 0 ? 'SIGNAL MORTAR 60 MM' : 'LIGHT AND STEP BACK', { alpha: 0.75, align: 'center' }))
  m.decal(s * 0.0278, TY, 0.192, 0.036, 0.0155, a, text(s < 0 ? 'No 12' : 'GOLD', { color: '#7c1218', alpha: 0.95, align: 'center', size: 0.7 }))
}

export default {
  length: 0.71, bore: TY, decals: k.decals, markings: { tube: t.decals, mag: m.decals }, axis: { paperRed: TY, paperWhite: TY },
  pivots: { trigger: [0, 0.006, -0.034], tube: HINGE, mag: HINGE, striker: [0, 0.023, 0.010], minute: [0, TY, -0.045], hour: [0, TY, -0.047] },
  within: { mag: 'tube' }, single: true, // single: the rocket in the tube is the one round there is, gone after the shot
  nodes: { muzzle: [0, TY, 0.40], eject: [0, TY, 0.08], sight: [0, 0.1318, 0.103], front: [0, 0.124, 0.356], leftHand: [0, 0.02, 0.257], rightHand: [0, -0.045, -0.022] },
}
