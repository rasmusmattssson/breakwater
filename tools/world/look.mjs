// Pictures from eye height all over the map. LOOK=a,b picks some of them; TAG adds a suffix.
import { helpers } from './lib.mjs'
const E = 1.64
export const SPOTS = {
  spawnB: [[-33, E, -2], [-20, 1.5, 2]], spawnR: [[33, E, 3], [20, 1.5, -2]],
  yardMain: [[-26, E, -18], [0, 1.6, -18.2]], yardMainR: [[26, E, -17], [0, 1.6, -18]], yardNorth: [[-27, E, -23.8], [-5, 1.5, -23.4]], tunnel: [[-28.6, E, -21.4], [0, 1.5, -21.3]], cross: [[0.2, E, -18.6], [0, 1.4, -8]], yardSouth: [[-15, E, -10.5], [6, 1.8, -10]],
  connW: [[-25, E, 3.5], [-13, 2.2, 0]], connE: [[26, E, -1], [12, 2.4, 2]],
  whFloor: [[-11.6, E, 3.6], [6, 2, -1]], whFloor2: [[11.5, E, 0.8], [-8, 2.2, 2]], whDeck: [[-9, 3.3 + E, -6.4], [8, 2.4, 2]], whCat: [[11.8, 3.3 + E, 5], [-6, 1.4, -3]],
  quayW: [[-30, E, 15.6], [10, 1.6, 15.4]], quayE: [[30, E, 15.6], [-10, 2.2, 16]], quayMid: [[2, E, 17], [-20, 2.5, 13]], quaySea: [[-6, E, 16.4], [-26, 2, 32]], barge: [[-15.6, 0.9 + E, 22], [6, 2, 24.6]], bargeE: [[12, 0.9 + E, 25.4], [-10, 2.4, 20]],
  water: [[-32, 2.2, 18.2], [-60, 3, 60]], ship: [[16, E, 17], [45, 6, 24]], top: [[0, 62, 1.2], [0, 0, 1]], iso: [[-38, 26, 42], [0, 0, 0]], isoE: [[44, 20, 40], [0, 2, 0]],
}
export default async (t) => {
  const { view } = helpers(t), pick = process.env.LOOK?.split(',') || Object.keys(SPOTS), tag = process.env.TAG || ''
  for (const n of pick) console.log(n, JSON.stringify(await view(n + tag, ...SPOTS[n])))
}
