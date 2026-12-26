// Headless test driver: opens the game in its own Chrome (temporary profile), runs a script, saves pictures.
//   node tools/shot.mjs --port 5181 --query "auto=1&manual=1&only=weapons" --script tools/x.mjs --out shots/name.png
//   node tools/shot.mjs --query "auto=1&manual=1" --eval "step(2)" --out shots/a.png [--size 1600x900] [--dpr 1]
// Without --script/--eval it takes one picture. A script exports default async ({ page, step, run, shot, set }) => {}.
//   step(s)      advance the game s seconds (60 steps per second) and draw once
//   run(fn, arg) run fn in the page; the game is window.__game
//   shot(name)   save shots/<name>.png     set(action, on)  hold or release an input action
import puppeteer from 'puppeteer-core'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { execSync } from 'node:child_process'

const arg = Object.fromEntries(process.argv.slice(2).join('\u0001').split('\u0001--').map((s) => { const [k, ...v] = s.replace(/^--/, '').split('\u0001'); return [k, v.join(' ') || true] }))
const port = arg.port || process.env.PORT || 5204
const [width, height] = (arg.size || '1600x900').split('x').map(Number)

// One test takes about 1.2 GB of memory, so all sessions together share a few places: 5, or 3 while Blender works, or 2 when memory is short.
const places = path.join(os.tmpdir(), 'breakwater-chrome'); fs.mkdirSync(places, { recursive: true })
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
const sh = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
function room() {
  if (process.env.PLACES) return Number(process.env.PLACES)
  const swap = Number((sh('sysctl -n vm.swapusage').match(/used = (\d+)/) || [])[1] || 0), free = Number(sh('sysctl -n kern.memorystatus_level') || 0) // the same rule as in turn.sh
  if (sh('sysctl -n kern.memorystatus_vm_pressure_level') !== '1' || swap > 14000 || (swap > 7000 && free < 50)) return 2
  return sh('pgrep -f "Blender.app/Contents/MacOS/Blender.*(-b|--background)"') ? 3 : 5
}
let place = null
for (let said = false, n = room(), t = 0; !place; t++) {
  if (t % 10 === 9) n = room()
  const used = fs.readdirSync(places).filter((f) => { if (alive(Number(f.split('.')[1]))) return true; fs.rmSync(path.join(places, f), { force: true }); return false })
  const mine = `${Date.now()}.${process.pid}`
  if (used.length < n) { // take a place, then look again: of two that came at the same moment, the later one gives it back
    fs.writeFileSync(path.join(places, mine), ''); const order = fs.readdirSync(places).sort()
    if (order.indexOf(mine) < n) { place = path.join(places, mine); break }
    fs.rmSync(path.join(places, mine), { force: true })
  }
  if (!said) { said = true; console.log('[page info] waiting for a free place, ' + used.length + ' tests are running') }
  await new Promise((r) => setTimeout(r, 400 + Math.random() * 500))
}
process.on('exit', () => fs.rmSync(place, { force: true })); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130))

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'breakwater-'))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run'],
})
let code = 0
try {
  const page = await browser.newPage()
  const snap = page.screenshot.bind(page); page.screenshot = (o = {}) => { if (o.path) fs.mkdirSync(path.dirname(o.path), { recursive: true }); return snap(o) }
  await page.setViewport({ width, height, deviceScaleFactor: Number(arg.dpr || 1) })
  page.on('console', (m) => { const t = m.type(); if (t === 'error') code = 1; if (t !== 'debug') console.log(`[page ${t}]`, m.text()) })
  page.on('pageerror', (e) => { code = 1; console.log('[page crash]', e.message) })
  await page.goto(`http://localhost:${port}/?${arg.query === true ? '' : arg.query || 'auto=1&manual=1'}`, { waitUntil: 'load', timeout: 60000 })
  await page.waitForFunction('window.__ready || window.__error', { timeout: 90000 })
  const err = await page.evaluate('window.__error'); if (err) throw new Error(err)
  const run = (fn, a) => page.evaluate(fn, a)
  const step = (s = 1 / 60) => page.evaluate((x) => { window.__game.step(x) }, s)
  const set = (action, on) => page.evaluate(([a, o]) => window.__game.input.set(a, o), [action, on])
  const shot = async (name) => { const f = name.endsWith('.png') ? name : `shots/${name}.png`; fs.mkdirSync(path.dirname(f), { recursive: true }); await step(1 / 60); await page.screenshot({ path: f }); console.log('saved', f) }
  if (arg.script) await (await import(pathToFileURL(path.resolve(arg.script)))).default({ page, step, run, shot, set, browser })
  else { if (arg.eval) console.log(await page.evaluate(`(()=>{const g=window.__game,step=g.step;return ${arg.eval}})()`)); if (arg.out !== undefined || !arg.eval) await shot(arg.out || 'shot') }
} catch (e) { code = 1; console.log('FAILED', e.message) } finally { await browser.close(); fs.rmSync(profile, { recursive: true, force: true }) }
process.exit(code)
