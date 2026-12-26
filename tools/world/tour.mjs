// Pictures of the new areas from eye height and from above, in one run.   ONLY=top,gate picks some.   shots/world/tour_<name>.png
//   node tools/shot.mjs --port 5221 --query "auto=1&manual=1&god=1&bots=0&seed=7" --script tools/world/tour.mjs --size 1280x720
import { helpers } from './lib.mjs'
const E = 1.64, D = 2.2
export const TOUR = {
  top: [[0, 96, -9.5], [0, 0, -10], 55], iso: [[-62, 46, 58], [0, 0, -8], 50],
  gate: [[6, E, -20.5], [-1, 2, -34]], gateWoods: [[-5, E, -42], [2, 1.6, -30]], woodsW: [[-34, E, -39], [-16, 1.2, -45]], path: [[-24, E, -47.2], [-6, 1.2, -46]], ridge: [[16, 1.15 + E, -42.6], [30, 1, -44]],
  siding: [[-44, E, -26.5], [-20, 2, -28]], office: [[-31.2, E, 4.4], [-37, 3.2, -3]], officeRoof: [[-37, 6.2 + E, -4], [0, 3, 0]], tanks: [[31.2, E, 4.6], [37.5, 3.0, -5]], tankTop: [[36.6, 6.2 + E, -5.3], [10, 2, -10]],
  quay: [[-39.6, E, 17.3], [-14, 3, 21]], shipDeck: [[-37, D + E, 22.6], [-12, 3.6, 25.5]], shipDeckE: [[36.5, D + E, 28.6], [14, 4.2, 25]], shipMid: [[-3.2, D + E, 24.4], [2.4, 3.2, 28.4]], woodsE: [[31, E, -34.6], [12, 1.4, -42]], yard: [[-31, E, -17.8], [0, 1.6, -18]], conn: [[31, E, 4.4], [14, 1.8, 0]], shipIn: [[-11, D + E, 28.6], [4, 3.2, 26]], shipUp: [[-11, 4.9 + E, 24.6], [0, 6.6, 26]], bridge: [[1.2, 7.4 + E, 27], [-14, 3, 6]], crane: [[-20.6, 5.65 + E, 15.9], [-17, 3, 27]],
  spawnB: [[-42.9, E, -5], [-30, 1.5, -4]], spawnR: [[42.9, E, 1.8], [30, 1.5, 2]],
}
export default async (t) => {
  const { view } = helpers(t), only = process.env.ONLY?.split(','), out = []
  for (const [n, [p, q, f]] of Object.entries(TOUR)) { if (only && !only.includes(n)) continue; const r = await view('tour_' + n, p, q, f || 62); out.push(`${n} ${(r.tris / 1e6).toFixed(2)}M ${r.calls}`) }
  console.log(out.join('  '))
}
