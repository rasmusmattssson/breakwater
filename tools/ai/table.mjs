// K/D of the simulated player for all three difficulties, run side by side:
//   node tools/ai/table.mjs [n] [map] [time] [gun] [jobs per difficulty]
import { execFile } from 'node:child_process'
const [n = 16, map = 'live', time = 300, gun = 'ar', jobs = 2] = process.argv.slice(2)
const out = await Promise.all(['recruit', 'regular', 'veteran'].map((d) => new Promise((ok) => execFile('node', [new URL('./run.mjs', import.meta.url).pathname, '--mode', 'sim', '--n', n, '--map', map, '--time', time, '--primary', gun, '--jobs', jobs, '--difficulty', d], { maxBuffer: 1e8 }, (e, o) => ok(String(o))))))
for (const o of out) console.log(o.split('\n').filter((l) => /^sim|^PLAYER|^acc|ERR|^stuck/.test(l)).join('\n'))
