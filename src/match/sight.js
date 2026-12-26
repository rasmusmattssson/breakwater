// How far anybody sees in the blizzard. The picture (world/storm.js), the bots (ai/senses.js) and the marks on the screen (ui/) all use these numbers, so a bot never
// sees more than you do. No three.js in here: the bots' matches in plain Node read it as well.
/** Rooms without driving snow: corners low and high. The mist counts only the metres of a line that lie outside of them. */
export const ROOMS = [
  [[-12.6, -0.3, -7.6], [12.6, 6.4, 7.6]],     // the warehouse
  [[-11.8, 2.0, 23.4], [11.8, 7.3, 29.6]],     // the three rooms of the ship
  [[-39.3, -0.3, -9.3], [-33.7, 6.0, 0.3]],   // the harbour office
]
export const POWER = 1.35, THICK = 0.0864      // exp(-(metres * thick)^power): a third is left at 12 m, a twentieth at 25 m, nothing at 40 m
/** The mist gathers slowly at first: the sky goes, then the far shore, the other end of the port, and last what is near. */
export const thickness = (storm) => THICK * Math.pow(storm, 1.7)

/** Metres of the line a..b that lie under the open sky. */
export function outside(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz); let inside = 0
  for (const [lo, hi] of ROOMS) {
    let t0 = 0, t1 = 1
    for (let k = 0; k < 3; k++) { const a = k === 0 ? ax : k === 1 ? ay : az, d = k === 0 ? dx : k === 1 ? dy : dz; if (Math.abs(d) < 1e-6) { if (a < lo[k] || a > hi[k]) t1 = -1; continue } const p = (lo[k] - a) / d, q = (hi[k] - a) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)) }
    if (t1 > t0) inside += t1 - t0
  }
  return len * (1 - Math.min(1, inside))
}
/** How much of something still comes through the snow, 1 = clear. from, to: anything with x, y, z. */
export function through(storm, from, to) {
  if (!(storm > 0.01)) return 1
  return Math.exp(-Math.pow(outside(from.x, from.y, from.z, to.x, to.y, to.z) * thickness(storm), POWER))
}
/** Less than this and nobody can tell that somebody stands there. */
export const LOST = 0.22 // 16 m at full strength, taken from pictures of soldiers at 8 to 26 m
export const canSee = (storm, from, to) => through(storm, from, to) > LOST
