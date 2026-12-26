// All tuning in one place. Difficulty changes reaction, aim and tactics, never damage.
// Angles in radians, times in seconds, distances in metres.

export const SKILL = {
  recruit: {
    fov: 0.82,            // half angle of attention
    notice: 0.5,          // time in view at 15 m before an enemy registers
    react: [0.3, 0.52],   // from noticing to acting
    aim: 0.042, aim0: 0.075, settle: 0.75,  // steady error, extra error at first, how fast that fades
    track: 0.45,          // how well a moving target is led and followed
    turn: 6, gain: 9, damp: 15,  // view: top speed, pull, damping (gain/damp decide the overshoot)
    recoil: 0.35, sloppy: 0.034, head: 0.04, pause: 1.6, melee: 0.5,
    tactics: 0.25, flank: 0.1, share: 1.6, nadeGap: 30, dodge: 0.8, crouch: 0.12, strafe: 0.55, focus: 1, mercy: 0.9,
    heed: 0.62,           // Hold: how many follow the team's plan and do not just look for a fight
    orders: 4.5,          // Hold: seconds between two looks at the three places
    ways: 0.15,           // Hold: how often one goes round to another way in
  },
  regular: {
    fov: 0.95, notice: 0.3, react: [0.2, 0.38],
    aim: 0.029, aim0: 0.06, settle: 0.5,
    track: 0.68, turn: 8.5, gain: 12, damp: 19,
    recoil: 0.55, sloppy: 0.024, head: 0.1, pause: 1.15, melee: 0.34,
    tactics: 0.6, flank: 0.25, share: 0.9, nadeGap: 16, dodge: 0.5, crouch: 0.22, strafe: 0.8, focus: 2, mercy: 0.45, heed: 0.84, orders: 2, ways: 0.5,
  },
  veteran: {
    fov: 1.05, notice: 0.18, react: [0.12, 0.24],
    aim: 0.022, aim0: 0.05, settle: 0.38,
    track: 0.85, turn: 11, gain: 15, damp: 26,
    recoil: 0.75, sloppy: 0.016, head: 0.2, pause: 0.85, melee: 0.26,
    tactics: 0.95, flank: 0.4, share: 0.5, nadeGap: 10, dodge: 0.3, crouch: 0.3, strafe: 1, focus: 3, mercy: 0.15, heed: 0.95, orders: 1, ways: 0.75,
  },
}

// How each gun wants to be used. near/far: comfortable fighting distance. fire: do not shoot beyond this.
// bursts: [max distance, shots lo, shots hi, pause lo, pause hi], first row that fits.
export const PROFILE = {
  ar: { role: 'flex', near: 7, far: 26, fire: 75, ads: 7, push: 0.5, still: 0.22, loud: 55, bursts: [[9, 30, 30, 0, 0], [20, 6, 12, 0.1, 0.26], [35, 4, 7, 0.18, 0.36], [99, 2, 4, 0.28, 0.55]] },
  smg: { role: 'rush', near: 2.5, far: 13, fire: 42, ads: 8, push: 0.85, still: 0.06, loud: 45, bursts: [[12, 32, 32, 0, 0], [22, 6, 11, 0.1, 0.24], [99, 3, 6, 0.2, 0.4]] },
  shotgun: { role: 'rush', near: 1.5, far: 6.5, fire: 15, ads: 99, push: 1, still: 0, loud: 55, bursts: [[99, 7, 7, 0, 0]] },
  sniper: { role: 'over', near: 18, far: 75, fire: 140, ads: 0, push: 0.08, still: 0.75, loud: 80, bursts: [[99, 1, 1, 0.25, 0.8]] },
  dmr: { role: 'over', near: 14, far: 60, fire: 120, ads: 0, push: 0.2, still: 0.55, loud: 70, bursts: [[20, 3, 5, 0.12, 0.3], [50, 2, 3, 0.25, 0.5], [99, 1, 2, 0.35, 0.8]] },
  lmg: { role: 'flex', near: 9, far: 34, fire: 80, ads: 9, push: 0.25, still: 0.5, loud: 65, bursts: [[12, 60, 60, 0, 0], [30, 12, 24, 0.12, 0.3], [99, 6, 10, 0.25, 0.5]] },
  crank: { role: 'flex', near: 6, far: 30, fire: 60, ads: 99, push: 0, still: 1, loud: 70, bursts: [[99, 75, 75, 0, 0]] },
  pistol: { role: 'flex', near: 4, far: 16, fire: 45, ads: 6, push: 0.5, still: 0.15, loud: 40, bursts: [[10, 13, 13, 0, 0], [99, 3, 5, 0.2, 0.45]] },
}

// Shared temper of all bots. coverHp: health at which they break off [least, extra for careful ones].
export const TEMPER = { coverHp: [30, 34], hold: 1.4, linger: 0.6 }

export const SPEED = { walk: 4.6, sprint: 6.7, crouch: 2.5, slide: 8.6, jump: 5.4 }
export const GRENADE_GRAVITY = 14   // used when the weapons module does not tell us otherwise
export const GRENADE_SPEED = 17

export const rand = (lo, hi) => lo + (hi - lo) * Math.random()
export const chance = (p) => Math.random() < p
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const wrap = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a }
export function gauss() { let u = Math.random(); if (u < 1e-6) u = 1e-6; return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * Math.random()) }
