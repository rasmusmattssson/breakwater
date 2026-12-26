// The same places every time, for before and after: every area close by (1 to 1.5 m) and from about 15 m.
//   ONLY=woods,tank OUT=before node tools/shot.mjs --port 5221 --size 1280x800 --query "auto=1&manual=1&god=1&bots=0&seed=7" --script tools/world/places.mjs      saved as shots/world/<OUT>-<name>.png
import { helpers } from './lib.mjs'
export const PLACES = {
  'woods-gate': [[0.6, 1.64, -24.5], [0, 1.9, -36]], 'woods-gate-back': [[2.4, 1.64, -40.4], [-0.6, 1.9, -31]], 'woods-gate-near': [[3.0, 1.6, -31.4], [4.6, 1.5, -33.2]],
  'woods-open': [[7.4, 1.64, -35.0], [22, 1.2, -41]], 'woods-path': [[-17.6, 1.64, -48.6], [-30, 1.2, -46.6]], 'woods-rock': [[12.6, 1.55, -35.4], [14.6, 1.0, -37.9]], 'woods-rock2': [[2.2, 1.55, -45.4], [4.7, 1.1, -47.9]],
  'woods-ground': [[-22.4, 1.64, -38.6], [-24.0, 0.0, -40.4]], 'woods-trunk': [[23.0, 1.5, -38.7], [24.4, 0.4, -40.4]], 'woods-lamp': [[9.2, 1.64, -42.2], [10.3, 2.4, -43.2]], 'woods-long': [[37.5, 1.64, -36.0], [22, 1.6, -41.5]],
  'tank-far': [[32.0, 1.64, 6.6], [36.6, 3.0, -5.3]], 'tank-near': [[32.1, 1.64, -8.2], [34.4, 2.0, -9.8]], 'tank-stair': [[41.8, 1.64, 3.0], [40.8, 2.6, -6]], 'tank-top': [[38.6, 7.84, -8.6], [35.6, 6.6, -1.6]], 'tank-barrels': [[30.4, 1.6, -4.2], [31.4, 0.7, -3]],
  'rail-far': [[-13.5, 1.64, -24.9], [-27, 1.4, -28.6]], 'rail-near': [[-27.3, 1.64, -25.4], [-28.4, 1.4, -27.2]], 'rail-inside': [[-22.4, 2.7, -28.4], [-28, 2.0, -28.4]], 'rail-tank': [[8.2, 1.64, -25.2], [13.6, 1.7, -28.4]], 'rail-buffer': [[38.4, 1.64, -27.0], [41.4, 0.8, -28.4]],
  'office-far': [[-32.0, 1.64, 5.6], [-35.4, 3.0, -4.6]], 'office-near': [[-31.8, 1.64, -4.8], [-33.5, 1.6, -5.8]], 'office-low': [[-34.2, 1.64, -1.4], [-37.2, 1.1, -8.2]], 'office-up': [[-34.3, 4.74, -9.0], [-37.0, 4.0, -1.0]], 'office-roof': [[-34.6, 7.84, -8.8], [-38.6, 6.9, -1]],
  'tower-far': [[-13.2, 1.64, -23.6], [-20.2, 4.4, -31.3]], 'tower-near': [[-17.4, 1.64, -30.2], [-20.2, 3.2, -31.4]], 'tower-top': [[-19.4, 6.84, -30.5], [-20.9, 5.9, -32.0]], 'crane-top': [[-18.0, 7.3, 15.6], [-22.4, 6.4, 17.0]], 'crane-far': [[-12.5, 1.64, 8.6], [-20.6, 4.8, 15.6]],
  'fence-near': [[14.6, 1.64, -31.6], [12.6, 1.9, -33]], 'fence-far': [[26.0, 1.64, -24.6], [36, 2.0, -33]], 'gap': [[30.4, 1.64, -29.8], [32, 1.3, -33.6]],
  'yard': [[3.4, 1.64, -17.2], [-12, 1.6, -17.8]], 'stall': [[-24.6, 1.64, 4.6], [-28.7, 1.5, 0.4]], 'quay': [[-1.6, 1.64, 16.8], [18, 2.6, 13]], 'spawn': [[-42.6, 1.64, 0.2], [-36, 1.6, 9]], 'hut': [[-33.6, 1.64, 8.6], [-36.8, 1.3, 5.4]],
}
// more places: EXTRA="name:x,y,z,tx,ty,tz;..."
for (const v of (process.env.EXTRA || '').split(';').filter(Boolean)) { const [n, r] = v.split(':'), k = r.split(',').map(Number); PLACES['x-' + n] = [k.slice(0, 3), k.slice(3)] }
export default async (t) => { const { view } = helpers(t), only = process.env.ONLY?.split(','), out = process.env.OUT || 'now'
  for (const [n, [p, q]] of Object.entries(PLACES)) if (!only || only.some((o) => n === o || n.startsWith(o + '-'))) { const r = await view(`${out}-${n}`, p, q); console.log(n.padEnd(16), (r.tris / 1e6).toFixed(2) + 'M', r.calls) } }
