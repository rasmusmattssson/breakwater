// The built game opened as a plain file: are all sounds made with a worker, without one, and with one that dies at once?
//   npx vite build --outDir <dir> && node tools/fx/file.mjs <dir>/index.html
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url'
const file = pathToFileURL(path.resolve(process.argv[2])).href; let bad = 0
const test = async (kind) => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'breakwater-'))
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run'] })
  try {
    const page = await browser.newPage(), log = []; page.on('console', (m) => { if (['warn', 'error', 'warning'].includes(m.type())) log.push(m.text()) }); page.on('pageerror', (e) => log.push('CRASH ' + e.message))
    if (kind === 'none') await page.evaluateOnNewDocument(() => { window.Worker = undefined })
    if (kind === 'dies') await page.evaluateOnNewDocument(() => { const W = window.Worker; window.Worker = class extends W { constructor() { super(URL.createObjectURL(new Blob(['throw new Error("dead")'], { type: 'text/javascript' }))) } } })
    await page.goto(`${file}?only=fx,audio&auto=1&manual=1&god=1`, { waitUntil: 'load' }); await page.waitForFunction('window.__ready || window.__error', { timeout: 60000 })
    const t = Date.now(); await page.evaluate(() => window.__game.audio.unlock()); await page.waitForFunction(() => window.__game.audio.stats().done, { timeout: 60000 })
    const s = await page.evaluate(() => window.__game.audio.stats()); if (s.sounds < 333 || s.failed) bad = 1
    console.log(kind.padEnd(7), 'error:', await page.evaluate('window.__error || "none"'), 'sounds', s.sounds, 'failed', s.failed, 'state', s.state, `${Date.now() - t} ms after start`, log.slice(0, 3).join(' | ').slice(0, 300))
  } catch (e) { bad = 1; console.log(kind, 'FAILED', e.message) } finally { await browser.close(); fs.rmSync(profile, { recursive: true, force: true }) }
}
await Promise.all(['worker', 'none', 'dies'].map(test)); process.exit(bad)
