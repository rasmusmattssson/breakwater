// The way into the game for scripts in plain Node. Everything lives in game.mjs; this file first teaches Node what only Vite knows.
import { registerHooks } from 'node:module'
// Vite's import.meta.glob and the address bar do not exist in Node: files that use them see an empty list of models and no parameters
globalThis.location ??= { search: '' }
registerHooks({ load(url, info, next) {
  const r = next(url, info); if (/\/src\/.*\.js$/.test(url) && r.source && String(r.source).includes('import.meta.glob')) r.source = String(r.source).replace(/import\.meta\.glob\([^)]*\)/g, '({})')
  return r
} })
// must come after the hook, so it cannot be an ordinary import
export const { createGame, loadMap, liveMap, fakeInput, WEAPONS } = await import('./game.mjs')
