// A test browser of its own for pages that tools/shot.mjs cannot open (built files, the trial page). It takes one of the shared places, by the same rule as shot.mjs.
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execSync } from 'node:child_process'
const places = path.join(os.tmpdir(), 'breakwater-chrome'); fs.mkdirSync(places, { recursive: true })
const alive = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }, sh = (c) => { try { return execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
function room() {
  if (process.env.PLACES) return Number(process.env.PLACES)
  const swap = Number((sh('sysctl -n vm.swapusage').match(/used = (\d+)/) || [])[1] || 0), free = Number(sh('sysctl -n kern.memorystatus_level') || 0)
  if (sh('sysctl -n kern.memorystatus_vm_pressure_level') !== '1' || swap > 14000 || (swap > 7000 && free < 50)) return 2
  return sh('pgrep -f "Blender.app/Contents/MacOS/Blender.*(-b|--background)"') ? 3 : 5
}
export async function chrome({ width = 1512, height = 900, dpr = 1, args = [] } = {}) {
  let place = null
  for (let said = false; !place;) {
    const used = fs.readdirSync(places).filter((f) => { if (alive(Number(f.split('.')[1]))) return true; fs.rmSync(path.join(places, f), { force: true }); return false }), n = room(), mine = `${Date.now()}.${process.pid}`
    if (used.length < n) { fs.writeFileSync(path.join(places, mine), ''); if (fs.readdirSync(places).sort().indexOf(mine) < n) { place = path.join(places, mine); break } fs.rmSync(path.join(places, mine), { force: true }) }
    if (!said) { said = true; console.log(`waiting for a free place, ${used.length} tests are running`) } await new Promise((r) => setTimeout(r, 400 + Math.random() * 500))
  }
  process.on('exit', () => fs.rmSync(place, { force: true })); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130))
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'breakwater-'))
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, userDataDir: profile, args: ['--no-proxy-server', /* a fresh browser looks for a proxy for five seconds before its first request */ '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', ...args] })
  const page = await browser.newPage(); await page.setViewport({ width, height, deviceScaleFactor: dpr })
  return { browser, page, async close() { await browser.close(); fs.rmSync(profile, { recursive: true, force: true }); fs.rmSync(place, { force: true }) } }
}
