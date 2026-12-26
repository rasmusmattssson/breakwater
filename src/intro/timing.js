// The film's clock, plain numbers only: the pictures, the soundtrack worker and the export tool all read this.
// 120 beats a minute: cuts sit on beats or half beats, the big moments on bars.
export const SHOTS = [
  ['breach', 4.5],    // calm cloud sea, the team bursts out of it
  ['gallop', 1.5],    // along the running reindeer
  ['santa', 1.0],     // goggles and reins
  ['squad', 2.0],     // red light, rifles checked
  ['shoulder', 1.5],  // over Santa's shoulder: the port, the first beam
  ['flak', 1.5],      // wide: beams, bursts, tracers
  ['near', 1.5],      // a near miss, gifts tumble
  ['hush', 1.0],      // one shell climbs, all sound gone
  ['hit', 3.0],       // direct hit in slow motion
  ['thrown', 1.5],    // away from the burning sleigh
  ['white', 1.25],    // through the cloud layer
  ['dive', 2.75],     // port and woods rush up, the handle, the parachute
  ['crash', 1.25],    // through the firs
  ['wake', 2.25],     // black, breath, eyes open
  ['crawl', 3.0],     // through the snow under the searchlight
  ['patrol', 3.5],    // boots stop
  ['back', 1.5],      // the burning sleigh roars over the trees
  ['gate', 3.25],     // gifts on the gate
  ['rise', 1.75],     // a silhouette gets up against the fire
  ['hands', 1.25],    // the rifle is ready
  ['run', 4.25],      // for the breach, title
]
export const START = {}
let t = 0
for (const [id, d] of SHOTS) { START[id] = t; t += d }
export const LENGTH = t

/** Moments inside the shots, in seconds from the start of the shot. */
export const BEAT = {
  burst: ['breach', 2.5], pass: ['breach', 3.9], whip: ['santa', 0.45], rack: ['squad', 0.42], lookUp: ['squad', 1.5], glare: ['shoulder', 1.0],
  flak1: ['flak', 0.1], flak2: ['flak', 0.62], flak3: ['flak', 1.12], near1: ['near', 0.3], near2: ['near', 1.0], shell: ['hush', 0.0],
  boom: ['hit', 0.12], tear: ['hit', 0.5], fast: ['hit', 2.3], inCloud: ['white', 0.25], outCloud: ['white', 0.95], handle: ['dive', 1.4], open: ['dive', 1.75],
  tree1: ['crash', 0.12], tree2: ['crash', 0.45], tree3: ['crash', 0.78], ground: ['wake', 0.0], eyes: ['wake', 1.15],
  sweep1: ['crawl', 1.3], stop: ['patrol', 1.3], turn: ['patrol', 1.9], hear: ['patrol', 3.0], over: ['back', 1.0],
  gate1: ['gate', 0.35], gate2: ['gate', 0.75], gate3: ['gate', 1.15], gate4: ['gate', 1.6], up: ['rise', 0.3], bolt: ['hands', 0.35], title: ['run', 1.75],
}
/** Film time of a moment. */
export const at = (name) => { const [s, d] = BEAT[name]; return START[s] + d }
/** Time of a moment inside its own shot. */
export const local = (name) => BEAT[name][1]
export const shotAt = (time) => { let i = 0; while (i < SHOTS.length - 1 && time >= START[SHOTS[i + 1][0]] - 1e-6) i++; return i }
