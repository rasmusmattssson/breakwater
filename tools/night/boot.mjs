// Whole nights of bots in plain Node: starts the game core as tools/ai/boot.mjs does and puts everybody in place for The Long Night.
import { registerHooks } from 'node:module'
globalThis.location ??= { search: '' }
export const LINE = ['    const killed = victim.health <= 0\n', '    const killed = victim.health <= 0 && !ctx.match?.catches?.(victim, attacker, info)\n']
// the one line in combat.js that asks the match before somebody dies; as long as it is missing there it is put in here
registerHooks({ load(url, info, next) { const r = next(url, info); if (url.endsWith('/src/core/combat.js') && r.source) r.source = String(r.source).replace(LINE[0], LINE[1]); return r } })
const { createGame } = await import('../ai/boot.mjs')
if (process.env.TUNE) { // try other numbers without editing the rules: TUNE='{"NIGHT":{"half":60},"LEVELS":{"regular":{"skill":0.5}}}'
  const R = await import('../../src/match/night.js'); for (const [k, v] of Object.entries(JSON.parse(process.env.TUNE))) for (const [i, w] of Object.entries(v)) if (typeof w === 'object' && !Array.isArray(w)) Object.assign(R[k][i], w); else R[k][i] = w
}
export async function createNight({ seed = 1, difficulty = 'regular', map = new URL('../hold/map.json', import.meta.url).pathname, mode = 'bots' } = {}) {
  const g = await createGame({ map, seed, mode, game: 'night', difficulty, own: true, rules: true, turned: seed % 2 === 1 })
  g.match.night.reset(); g.match.night.begin(difficulty); return g // createGame gives everybody a new life after the start: put them back
}
