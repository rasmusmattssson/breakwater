// How bots use the two new guns, until these lines stand in src/ai/config.js. For the match simulator:
//   node --import ./tools/weapons/bot-lines.mjs tools/ai/run.mjs --map world --weapons ar,smg,lmg,dmr,sniper,shotgun --n 8
import { registerHooks } from 'node:module'
import { PROFILE } from '../../src/ai/config.js'
// the list of model files is made by Vite; the simulator has no models
globalThis.location ??= { search: '?models=code' }
registerHooks({ load(url, info, next) { const r = next(url, info)
  // like tools/world/bots.mjs: 16 soldiers, and the ladders, ziplines and places to hold of a map saved by tools/world/dump.mjs (--map tools/world/map.json)
  if (url.endsWith('/tools/ai/boot.mjs') && process.argv.includes('tools/world/map.json')) return { ...r, source: Buffer.from(r.source).toString().replace("bots: mode === 'bots' ? 12 : 11", 'bots: 16').replace('red: sp(d.spawns.red) }, update() {} }', 'red: sp(d.spawns.red) }, zones: d.zones.map((z) => ({ ...z, box: new THREE.Box3(v(z.box.min), v(z.box.max)) })), ladders: d.ladders.map((l) => ({ ...l, bottom: v(l.bottom), top: v(l.top) })), ziplines: d.ziplines.map((z) => ({ from: v(z.from), to: v(z.to) })), update() {} }') }
  if (!url.endsWith('/src/shared/models.js')) return r; return { ...r, source: Buffer.from(r.source).toString().replace(/import\.meta\.glob\([^{]*\{[^\n]*?\}\)/g, '({})') } } })
export const LINES = {
  dmr: { role: 'over', near: 14, far: 60, fire: 120, ads: 0, push: 0.2, still: 0.55, loud: 70, bursts: [[20, 3, 5, 0.12, 0.3], [50, 2, 3, 0.25, 0.5], [99, 1, 2, 0.35, 0.8]] },
  lmg: { role: 'flex', near: 9, far: 34, fire: 80, ads: 9, push: 0.25, still: 0.5, loud: 65, bursts: [[12, 60, 60, 0, 0], [30, 12, 24, 0.12, 0.3], [99, 6, 10, 0.25, 0.5]] },
}
for (const k in LINES) PROFILE[k] ??= { ...LINES[k], ...JSON.parse(process.env.TRY || '{}')[k] } // TRY='{"lmg":{"still":0.3}}' to try other values
