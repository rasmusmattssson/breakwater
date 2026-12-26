// How loud is each player in the menu music, bar by bar?   node tools/xmas/sound-balance.mjs
import { menu } from '../../src/audio/carols.js'
import { menuTime } from '../../src/audio/score.js'
import { kit, drain, lufs } from './sound-lib.mjs'
const rows = [[0, 2], [2, 8], [8, 14], [14, 20], [20, 26], [26, 28]]; console.log('player'.padEnd(10), rows.map((r) => `bar ${r[0]}-${r[1]}`.padStart(10)).join(''))
for (const who of ['box', 'glock', 'harp', 'bell', 'strings', 'tune', 'choir', 'dust']) { const [d, k] = kit(32000, 77), r = drain(menu(d, k, [who])); console.log(who.padEnd(10), rows.map(([a, b]) => String(lufs(r.map((x) => x.slice(menuTime(a) * 32000, menuTime(b - 1, 6) * 32000)), 32000).integrated).padStart(10)).join('')) }
