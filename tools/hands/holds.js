// Where each hand should hold each gun, before fitting. Positions [x right, y up, f forward] in metres, in the gun's space (thing.* : in the hand's own space).
// fit.mjs closes the fingers and prints the numbers for tuning.js and hands.js.
const f = (a, b, c, s = 0) => [a, b, c, s]
const grip = { fingers: [f(24, 30, 18, 4), f(60, 70, 44, 0), f(64, 70, 44, 0), f(66, 70, 44, -2)], thumb: [-20, 30, 14, 18, 0] }
const wrap = { fingers: [f(40, 46, 30, 3), f(44, 50, 32, 1), f(46, 52, 34, -2), f(48, 52, 34, -5)], thumb: [0, 0, 8, 10, 0] }
const mag = { fingers: [f(40, 50, 34, 2), f(44, 54, 36, 0), f(46, 56, 36, -1), f(48, 56, 38, -3)], thumb: [-20, 30, 12, 16, 0] }
const soft = { fingers: [f(30, 40, 26, 2), f(34, 44, 28, 0), f(38, 46, 30, -1), f(42, 48, 32, -3)], thumb: [-10, 14, 14, 16, 0] }
const pinch = { fingers: [f(52, 44, 24, 2), f(58, 48, 26, 0), f(70, 62, 34, 0), f(76, 66, 38, -2)], thumb: [-22, 36, 16, 18, 0] }
const fist = { fingers: [f(70, 84, 48, 1), f(72, 86, 50, 0), f(74, 86, 50, 0), f(74, 82, 48, 0)], thumb: [-24, 44, 24, 30, 0] }
const ball = { fingers: [f(80, 50, 38, 6), f(46, 54, 40, 2), f(34, 54, 42, -5), f(56, 34, 24, -6)], thumb: [-22, 20, 18, 20, 0] }

const right = (o = {}) => ({ side: 'right', on: 'body', palm: [0.0150, -0.038, -0.045], fingers: [0.10, -0.16, 0.98], back: [0.97, 0.06, -0.12], pose: grip, aim: { 0: [0.003, -0.012, 0.0400] }, roam: [12, 16], starts: [[0, 0, 0], [0, 0, -0.008], [0, -0.006, 0.006]], ...o })
const under = (palm, top, o = {}) => ({ on: 'body', palm, fingers: [0.72, -0.12, 0.68], back: [-0.55, -0.82, 0.1], pose: wrap, roam: [9, 12], top, starts: [[0, 0, 0], [0, 0, 0.006], [0, 0, -0.006], [-0.004, 0.004, 0]], ...o })
// The trained soldier's hold on the fore-end (as in the big first-person shooters): palm on the left side, back of the hand towards the player, thumb pressed
// forward along the top edge, fingers wrapped under and up the far side, wrist in line with the forearm, hand far out.
const clampPose = { fingers: [f(52, 62, 40, 3), f(56, 66, 42, 1), f(58, 68, 44, -1), f(58, 66, 44, -4)], thumb: [-8, 6, 6, 8, 0] }
const clamp = (palm, thumb, top, o = {}) => ({ on: 'body', palm, fingers: [0.50, -0.33, 0.80], back: [-0.86, -0.27, 0.42], pose: clampPose, roam: [12, 10], top, aim: { 4: thumb }, starts: [[0, 0, 0], [-0.006, 0, 0], [0, -0.008, 0], [0, 0.008, 0]], ...o })
const magHold = (palm, o = {}) => ({ on: 'mag', palm, fingers: [0.22, 0.06, 0.97], back: [-0.97, -0.1, 0.2], pose: mag, roam: [10, 14], ...o })
const own = { palm: [0, -0.0155, 0.06], fingers: [0, 0, 1], back: [0, 1, 0], palmFree: true }
export const HOLDS = {
  ar: {
    right: right(), left: clamp([-0.026, 0.026, 0.226], [-0.024, 0.066, 0.282], 0.081, { fingers: [0.45, 0.12, 0.88], back: [-0.70, -0.62, 0.44] }), mag: magHold([-0.014, -0.110, 0.112]),
    catch: { on: 'body', palm: [-0.042, 0.010, 0.060], fingers: [0.30, 0.10, 0.94], back: [-0.93, -0.25, 0.25], pose: soft, aim: { 4: [-0.0195, 0.034, 0.074] }, loose: [0, 1, 2, 3], palmFree: true, roam: [14, 16] },
  },
  smg: {
    right: right(), left: clamp([-0.026, -0.008, 0.136], [-0.024, 0.040, 0.196], 0.074, { fingers: [0.66, 0.04, 0.75], back: [-0.60, -0.58, 0.55] }), mag: magHold([-0.012, -0.115, 0.088]),
    catch: { on: 'handle', palm: [-0.060, 0.038, 0.083], fingers: [0.20, 0.06, 0.98], back: [-0.96, 0.10, 0.2], pose: { fingers: [f(20, 84, 40, 0), f(56, 84, 40, 0), f(66, 88, 44, 0), f(70, 88, 44, -2)], thumb: [-4, 24, 14, 14, 0] }, aim: { 0: [-0.027, 0.065, 0.1465], 4: [-0.028, 0.066, 0.1330] }, loose: [1, 2, 3], palmFree: true, roam: [16, 18] },
  },
  shotgun: {
right: right({ palm: [0.0340, -0.034, -0.056], fingers: [0.05, -0.26, 0.96], back: [0.94, -0.30, -0.05], aim: { 0: [0.003, -0.013, 0.0400] }, pose: { fingers: grip.fingers, thumb: [10, 4, 8, 10, 0] }, starts: [[0, 0, 0], [0, 0, 0.010], [0, 0, -0.008], [0, -0.008, 0.006]], roam: [16, 22] }),
    left: clamp([-0.026, -0.006, 0.290], [-0.022, 0.034, 0.346], 0.062, { on: 'pump', touch: ['pump', 'body'], fingers: [0.50, 0.06, 0.86], back: [-0.68, -0.60, 0.43] }),
    port: { on: 'body', palm: [-0.020, -0.048, 0.050], fingers: [0.30, 0.45, 0.84], back: [-0.55, -0.80, 0.25], pose: pinch, aim: { 4: [-0.004, -0.001, 0.080], 0: [0.006, -0.002, 0.112], 1: [0.008, -0.002, 0.094] }, loose: [2, 3], palmFree: true, roam: [16, 18] },
  },
  sniper: {
    right: right(), left: clamp([-0.026, 0.024, 0.322], [-0.024, 0.064, 0.378], 0.084, { fingers: [0.50, 0.06, 0.86], back: [-0.68, -0.60, 0.43] }),
    mag: magHold([-0.013, -0.056, 0.100], { fingers: [0.25, 0.10, 0.96], back: [-0.90, -0.40, 0.1] }),
// the handle turns 60 degrees and the hand keeps its angle (view.js), so it is fitted to the lifted handle, the one you see, palm down and straight behind the knob
    bolt: { side: 'right', on: 'bolt', turn: 1.05, palm: [0.0692, 0.1016, -0.1264], fingers: [0.0000, 0.0797, 0.9968], back: [0.6012, 0.7965, -0.0637], pose: { fingers: [f(48, 66, 42, 3), f(50, 68, 44, 0), f(56, 70, 46, 0), f(60, 70, 48, -2)], thumb: [-14, 36, 18, 22, 0] }, loose: [2, 3], roam: [8, 8], palmFree: true },
  },
  dmr: {
    right: right(), left: { on: 'body', roam: [8, 8], palm: [-0.0243, 0.0090, 0.262], fingers: [0.65, 0.028, 0.76], back: [-0.537, -0.691, 0.484], pose: { fingers: [[-12, 29, 16, -9], [33, 64, 60, -5], [91, 90, 65, -1], [92, 32, 24, -4]], thumb: [16, 9, 28, -8, 18] }, top: 0.077, aim: { 4: [-0.0245, 0.058, 0.318] } }, // starts from the sniper's fitted hold
    mag: magHold([-0.013, -0.066, 0.104]),
    catch: { on: 'handle', palm: [-0.060, 0.035, 0.083], fingers: [0.20, 0.06, 0.98], back: [-0.96, 0.10, 0.2], pose: { fingers: [f(20, 84, 40, 0), f(56, 84, 40, 0), f(66, 88, 44, 0), f(70, 88, 44, -2)], thumb: [-4, 24, 14, 14, 0] }, aim: { 0: [-0.027, 0.062, 0.1465], 4: [-0.028, 0.063, 0.1330] }, loose: [1, 2, 3], palmFree: true, roam: [16, 18] },
  },
  lmg: {
    right: right(), left: clamp([-0.029, 0.018, 0.330], [-0.0235, 0.060, 0.386], 0.079, { fingers: [0.50, 0.06, 0.86], back: [-0.68, -0.60, 0.43] }),
    catch: { on: 'handle', palm: [-0.063, 0.007, 0.175], fingers: [0.20, 0.06, 0.98], back: [-0.96, 0.10, 0.2], pose: { fingers: [f(20, 84, 40, 0), f(56, 84, 40, 0), f(66, 88, 44, 0), f(70, 88, 44, -2)], thumb: [-4, 24, 14, 14, 0] }, aim: { 0: [-0.030, 0.034, 0.2385], 4: [-0.031, 0.035, 0.2250] }, loose: [1, 2, 3], palmFree: true, roam: [16, 18] },
    // the tin is carried from below; the cover is lifted by its two latch buttons, behind the sight; the belt between thumb and two fingers
    mag: { on: 'mag', solid: ['mag'], palm: [-0.014, -0.107, 0.112], fingers: [0.80, 0.10, 0.60], back: [0.10, -0.99, 0.02], pose: { fingers: [f(24, 40, 26, 4), f(26, 44, 28, 1), f(28, 46, 28, -2), f(30, 46, 30, -5)], thumb: [0, 0, 10, 12, 0] }, roam: [10, 12] },
    cover: { on: 'cover', touch: ['cover', 'body'], solid: ['cover', 'body'], palm: [-0.044, 0.094, -0.014], fingers: [0.95, -0.12, 0.28], back: [0.10, 0.98, -0.10], pose: { fingers: [f(34, 40, 24, 3), f(36, 40, 26, 0), f(40, 44, 28, -1), f(44, 46, 30, -3)], thumb: [-10, 10, 14, 16, 0] }, aim: { 0: [0.0215, 0.0746, 0.008], 4: [-0.0225, 0.0746, 0.014] }, loose: [2, 3], palmFree: true, roam: [14, 16] },
    belt: { on: 'beltEnd', touch: ['round'], solid: ['round'], palm: [-0.076, 0.098, 0.082], fingers: [0.80, -0.22, 0.56], back: [-0.30, 0.94, 0.10], pose: pinch, aim: { 0: [-0.0235, 0.0750, 0.128], 1: [-0.0225, 0.0750, 0.108], 4: [-0.0345, 0.0640, 0.116] }, loose: [2, 3], palmFree: true, roam: [16, 18] },
  },
  pistol: {
    right: right({ palm: [-0.005, -0.048, -0.071], fingers: [0.34, -0.06, 0.94], back: [0.94, 0.08, -0.34], pose: { ...grip, thumb: [-14, -1, 28, -8, 34] }, aim: { 0: [0.003, -0.010, 0.0385], 4: [-0.018, -0.012, -0.012] }, roam: [5, 5] }),
    left: { on: 'body', touch: ['body', 'other'], with: 'right', palm: [-0.030, -0.052, -0.018], fingers: [0.42, -0.30, 0.86], back: [-0.88, -0.30, 0.33], pose: { ...wrap, thumb: [0, 10, 8, 8, 0] }, aim: { 4: [-0.019, -0.008, 0.042] }, roam: [12, 12], top: 0.018 },
    mag: { on: 'mag', palm: [-0.004, -0.120, -0.040], fingers: [0.50, 0.30, 0.81], back: [-0.45, -0.85, 0.1], pose: soft, roam: [9, 12], loose: [3] },
    grab: { on: 'mag', solid: ['mag'], palm: [-0.016, -0.070, -0.040], fingers: [0.25, 0.10, 0.96], back: [-0.95, -0.2, 0.2], pose: mag, roam: [10, 14] },
    slide: { on: 'slide', touch: ['slide', 'body'], flat: true, palm: [-0.008, 0.058, -0.012], fingers: [0.96, -0.06, 0.28], back: [0.02, 0.99, 0.05], pose: { fingers: [f(84, 14, 8, 2), f(86, 12, 8, 0), f(86, 12, 8, -1), f(84, 14, 8, -3)], thumb: [-4, 40, 30, 30, 0] }, roam: [10, 14], with: 'right', aim: { 4: [-0.0135, 0.034, -0.030] } },
  },
  revolver: {
    right: right({ palm: [0.0072, -0.0500, -0.0740], fingers: [0.356, -0.005, 0.934], back: [0.932, 0.077, -0.355], pose: { ...grip, thumb: [-28, 10, -4, -8, 34] }, aim: { 0: [0.004, -0.014, 0.0370], 4: [-0.0125, 0.002, -0.010] }, roam: [6, 7] }),
    // the thumb on the spur of the hammer: the hand shifts a little to reach it. Then the same with the spur pulled back
    cock: right({ palm: [0.0072, -0.0440, -0.0740], fingers: [0.32, -0.10, 0.94], back: [0.94, 0.10, -0.33], pose: { ...grip, thumb: [10, -6, 6, 10, 20] }, aim: { 0: [0.004, -0.014, 0.0370], 4: [-0.002, 0.0565, -0.036] }, roam: [10, 14], starts: undefined }),
    cocked: right({ palm: [0.0072, -0.0460, -0.0740], fingers: [0.34, -0.06, 0.94], back: [0.94, 0.09, -0.34], pose: { ...grip, thumb: [0, 0, 14, 20, 20] }, aim: { 0: [0.004, -0.014, 0.0370], 4: [-0.002, 0.0385, -0.058] }, roam: [10, 14], starts: undefined }),
    left: { on: 'body', touch: ['body', 'other'], with: 'right', palm: [-0.0270, -0.0560, -0.0200], fingers: [0.441, -0.254, 0.861], back: [-0.884, -0.285, 0.37], pose: { ...wrap, thumb: [0, 10, 8, 8, 0] }, aim: { 4: [-0.0125, -0.006, 0.040] }, roam: [12, 12], top: 0.010 },
    // cups the cylinder from the left; it stays there while that swings out, and lies under it then
    drum: { on: 'crane', touch: ['cylinder'], palm: [-0.030, 0.010, 0.030], fingers: [0.30, 0.10, 0.95], back: [-0.88, -0.44, 0.15], pose: soft, aim: { 4: [-0.017, 0.045, 0.040] }, loose: [2, 3], palmFree: true, roam: [14, 16] },
    rod: { on: 'crane', touch: ['cylinder', 'crane', 'rod'], solid: ['cylinder', 'crane', 'rod'], palm: [-0.034, 0.000, 0.058], fingers: [0.45, -0.25, 0.86], back: [-0.60, -0.78, 0.15], pose: { ...soft, thumb: [-10, 6, 20, 24, 0] }, aim: { 4: [0.000, 0.0286, 0.114] }, loose: [1, 2, 3], palmFree: true, roam: [18, 24] },
    rodIn: { on: 'crane', touch: ['cylinder', 'crane'], solid: ['cylinder', 'crane'], palm: [-0.034, 0.000, 0.048], fingers: [0.45, -0.25, 0.86], back: [-0.60, -0.78, 0.15], pose: { ...soft, thumb: [-10, 6, 26, 34, 0] }, aim: { 4: [0.000, 0.0286, 0.090] }, loose: [1, 2, 3], palmFree: true, roam: [18, 24] },
    // the loader by its rim, between thumb and two fingers, from behind
    loader: { on: 'loader', touch: ['loader'], solid: ['loader'], palm: [-0.0283, 0.0592, -0.042], fingers: [0.4266, -0.397, 0.81], back: [0.606, 0.689, 0.02], pose: { ...pinch, fingers: [f(40, 40, 24, 2), f(44, 44, 26, 0), f(66, 78, 50, 0), f(72, 80, 52, -2)] }, aim: { 0: [0.0145, 0.0153, 0.010], 1: [-0.0040, 0.0100, 0.010], 4: [0.0040, 0.0474, 0.010] }, loose: [2, 3], palmFree: true, roam: [18, 26] }, // written for the open cylinder, turned back by its 102 degrees
  },
  snowball: {
    right: right(), left: { on: 'pump', touch: ['pump'], roam: [12, 10], palm: [-0.0190, -0.0060, 0.276], fingers: [0.65, 0.028, 0.76], back: [-0.537, -0.691, 0.484], pose: { fingers: [[-6, 40, 30, -4], [10, 52, 40, -2], [24, 60, 44, -1], [30, 56, 40, -4]], thumb: [10, 9, 22, 0, 10] }, top: 0.036, aim: { 4: [-0.0235, 0.018, 0.326] }, starts: [[0, 0, 0], [-0.006, -0.004, 0], [0, -0.010, 0], [-0.004, 0, 0.012]] },
    // the basket from its outer side: the palm on the wicker, the fingers along it, the thumb over the rim
    mag: { on: 'mag', touch: ['mag'], solid: ['mag'], palm: [-0.0915, 0.0640, 0.092], fingers: [0.16, -0.20, 0.97], back: [-0.97, 0.12, 0.18], pose: { fingers: [f(4, 22, 18, 4), f(8, 26, 20, 1), f(12, 30, 22, -2), f(16, 34, 24, -5)], thumb: [-14, 20, 20, 24, 0] }, aim: { 4: [-0.074, 0.1000, 0.128] }, palmFree: true, roam: [12, 14] },
  },
  firework: {
    right: right(), left: { on: 'tube', touch: ['tube'], roam: [12, 10], palm: [-0.0280, 0.0140, 0.252], fingers: [0.65, 0.028, 0.76], back: [-0.60, -0.62, 0.484], pose: { fingers: [[-6, 34, 24, -4], [4, 38, 28, -2], [10, 42, 30, -1], [14, 42, 30, -4]], thumb: [10, 9, 18, 0, 10] }, top: 0.066, aim: { 4: [-0.0460, 0.050, 0.300] } },
    // the rocket round its paper body near the tail, like a bottle; then the flat of the fingers behind it
    mag: { on: 'mag', touch: ['mag'], solid: ['mag'], palm: [-0.0250, 0.0430, 0.137], fingers: [0.72, -0.24, 0.65], back: [-0.60, -0.70, 0.38], pose: { fingers: [f(24, 44, 28, 4), f(30, 48, 30, 1), f(34, 50, 32, -2), f(38, 52, 34, -5)], thumb: [-6, 22, 12, 12, 0] }, aim: { 4: [-0.0200, 0.0820, 0.166] }, palmFree: true, roam: [14, 18] },
    push: { on: 'mag', touch: ['mag'], solid: ['mag'], palm: [0.0020, 0.0580, 0.0880], fingers: [0.92, 0.30, 0.24], back: [0.20, 0.16, -0.97], pose: { fingers: [f(4, 10, 8, 4), f(4, 10, 8, 1), f(6, 12, 8, -2), f(8, 14, 10, -5)], thumb: [-10, 0, 6, 6, 0] }, loose: [0, 1, 2, 3, 4], roam: [6, 8] },
  },
  // in the hand's own space: the poses in POSES
  thing: {
    ball: { gun: 'grenade', on: 'body', ...own, pose: ball, mcp: [30, 80], pip: [25, 72], solid: ['body'] },
    fist: { gun: 'knife', on: 'body', palm: [-0.003, -0.0209, 0.058], fingers: [0.55, 0, 0.83], back: [0, 1, 0], pose: { ...fist, thumb: [0, 10, 10, 10, 0] }, roam: [10, 12], aim: { 4: [0.054, -0.028, 0.070] }, starts: [[0, 0, 0], [0, 0, -0.008], [-0.008, 0, 0], [0, 0.003, -0.004]] }, // saber grip: the thumb lies along the handle up to the guard
    pinch: { gun: 'round', on: 'body', ...own, pose: { fingers: [f(34, 26, 14, 1), f(40, 30, 16, 0), f(66, 62, 34, 0), f(74, 66, 38, -2)], thumb: [-22, 30, 10, 12, 0] }, grab: 'round', loose: [2, 3] },
  },
}
