// How each gun is held while its owner crawls. Used by view.js, blended in and out with the hip pose just like the carry of a run (sprint.js).
//
// Both forearms are on the ground and the gun lies across them, close under the chin: grip at the right elbow, muzzle up and to the left, clear of the snow.
// Only its front end shows, low in the picture. It is not aimed and it does not float: it goes where the elbows go, one pull after another.
//   gun      [right, up, forward] of the trigger grip in metres, [pitch up, yaw left, roll left] in radians, as seen from the eye. Where the gun IS, not an offset.
//   elbowR, elbowL   where the forearms come from: wide and low, because the elbows are on the ground
//   move     how large the movement of a pull is (1 = PULL)
const long = { elbowR: [0.36, -0.33, 0.02], elbowL: [-0.42, -0.25, -0.02], move: 1 }
export const CRAWL = {
  ar: { ...long, gun: [0.120, -0.232, 0.205, 0.10, 0.86, 0.62] },
  smg: { ...long, gun: [0.100, -0.215, 0.235, 0.10, 0.94, 0.58] },
  shotgun: { ...long, gun: [0.125, -0.234, 0.195, 0.09, 0.86, 0.56] },
  sniper: { ...long, gun: [0.135, -0.262, 0.200, 0.09, 0.88, 0.46], move: 0.9 },
  dmr: { ...long, gun: [0.125, -0.242, 0.205, 0.09, 0.86, 0.56], move: 0.95 },
  lmg: { ...long, gun: [0.140, -0.262, 0.200, 0.07, 0.84, 0.46], move: 0.85 },
  pistol: { elbowR: [0.30, -0.33, 0.04], elbowL: [-0.34, -0.29, 0.04], move: 1.1, gun: [0.050, -0.178, 0.270, 0.14, 0.56, 0.18] },
}
CRAWL.revolver = { ...CRAWL.pistol }; CRAWL.snowball = { ...CRAWL.dmr }; CRAWL.firework = { ...CRAWL.lmg }
export const crawlOf = (id) => CRAWL[id] || CRAWL.ar

/** Half the size of the movement of one pull: [right, up, forward] in metres, [pitch, yaw, roll] in radians. */
const PULL = [0.015, 0.009, 0.013, 0.020, 0.050, 0.075]
/** Where the arms are after n pulls (posture.js counts them). The right elbow and the left take turns; both lift the gun a little on the way forward and sink with the weight. */
export function pull(out, n, size) {
  const a = n * Math.PI
  out[0] = PULL[0] * Math.cos(a - 0.7) * size; out[1] = -PULL[1] * Math.cos(2 * a - 0.4) * size; out[2] = PULL[2] * Math.sin(2 * a - 0.5) * size
  out[3] = PULL[3] * Math.sin(2 * a - 0.9) * size; out[4] = -PULL[4] * Math.cos(a - 0.5) * size; out[5] = -PULL[5] * Math.cos(a - 1.0) * size
  return out
}
