// The built game opened as a plain file: are all sounds made with workers, without any, and with workers that die at once? And how soon?
//   npx vite build --outDir <dir> && node tools/xmas/sound-file.mjs <dir>/index.html
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url'
import { order } from '../../src/audio/library.js'
const file = pathToFileURL(path.resolve(process.argv[2])).href, want = order().length - 1; let bad = 0      // -1: the room of the reverb is not counted as a sound
const test = async (kind) => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'breakwater-')), browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run'] })
  try {
    const page = await browser.newPage(), log = []; page.on('console', (m) => { if (['warn', 'error', 'warning'].includes(m.type()) && !/bounding/.test(m.text())) log.push(m.text()) }); page.on('pageerror', (e) => log.push('CRASH ' + e.message))
    if (kind === 'none') await page.evaluateOnNewDocument(() => { window.Worker = undefined })
    if (kind === 'dies') await page.evaluateOnNewDocument(() => { const W = window.Worker; window.Worker = class extends W { constructor() { super(URL.createObjectURL(new Blob(['throw new Error("dead")'], { type: 'text/javascript' }))) } } })
    await page.goto(`${file}?only=fx,audio&auto=1&manual=1&god=1`, { waitUntil: 'load' }); await page.waitForFunction('window.__ready || window.__error', { timeout: 60000 })
    const r = await page.evaluate(async () => { const g = window.__game, t0 = performance.now(), at = {}; let long = 0, last = t0; g.audio.unlock(); while (!g.audio.stats().done && performance.now() - t0 < 90000) { await new Promise((f) => setTimeout(f, 10)); const t = performance.now(), S = g.audio.mixer.sounds; long = Math.max(long, t - last); last = t; for (const [k, n] of [['click', 'ui.click'], ['gun', 'gun.ar'], ['snow', 'step.snow.run'], ['theme', 'theme'], ['last minute', 'rush.wild'], ['victory', 'victory']]) if (!at[k] && [...S.keys()].some((q) => q.startsWith(n))) at[k] = Math.round(t - t0) } return { at, all: Math.round(performance.now() - t0), longestPause: Math.round(long), ...g.audio.stats() } })
    if (r.sounds !== want || r.failed || !r.done) bad = 1
    console.log(kind.padEnd(7), 'error:', await page.evaluate('window.__error || "none"'), `sounds ${r.sounds} of ${want}, failed ${r.failed}, ${r.mb} MB, ready after ms:`, JSON.stringify(r.at), 'all', r.all, 'longest pause of the page', r.longestPause, 'ms', log.slice(0, 3).join(' | ').slice(0, 300))
  } catch (e) { bad = 1; console.log(kind, 'FAILED', e.message) } finally { await browser.close(); fs.rmSync(profile, { recursive: true, force: true }) }
}
for (const k of ['worker', 'none', 'dies']) await test(k); process.exit(bad)
