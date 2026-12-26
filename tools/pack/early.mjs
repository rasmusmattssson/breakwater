// Play pressed the moment the menu can be pressed, before the last pictures and the rehearsal are finished: a loading bar, then the countdown with the mouse taken.
//   LATE=6000   the sleigh and the reindeer arrive that many ms late, as on a slow line
//   node tools/shot.mjs --port 5230 --size 1280x720 --query "seed=7&intro=0" --script tools/pack/early.mjs
export default async ({ page, run }) => {
  const g = (f) => page.evaluate(`(() => { const g = window.__game, m = g.match; return ${f} })()`), ok = (n, y, x = '') => console.log(y ? 'PASS' : 'FAIL', n, x), wait = (ms) => new Promise((r) => setTimeout(r, ms))
  if (process.env.LATE) { await page.setRequestInterception(true); page.on('request', (r) => { if (/sleigh/.test(r.url()) && /\.(glb|webp|jpg|bin)/.test(r.url())) setTimeout(() => r.continue().catch(() => {}), Number(process.env.LATE)); else r.continue().catch(() => {}) }); page.on('console', (m) => { if (/sleigh and deer/.test(m.text())) console.log('   ', m.text()) }); await page.evaluate('window.__game = null'); await page.reload({ waitUntil: 'domcontentloaded' }) }
  await page.waitForFunction('window.__game?.match?.state === "menu"', { timeout: 60000 })
  console.log('when Play is pressed: pictures', await g('g.pictures.ready'), 'left', await g('g.pictures.left'), 'rehearsal over', await g('!!g.rehearsed?.over'))
  await page.evaluate(() => { const gl = window.__game.renderer.getContext(), o = gl.linkProgram; window.__links = 0; gl.linkProgram = function () { window.__links++; return o.apply(this, arguments) } })
  const t = Date.now(); await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Play' && b.offsetWidth); window.__b = b?.textContent; const r = b?.getBoundingClientRect(); window.__at = r && [r.x + r.width / 2, r.y + r.height / 2] })
  const at = await page.evaluate('window.__at'); if (!at) return ok('a Play button', false); await page.mouse.click(...at)
  let bar = false; while (Date.now() - t < 25000 && await g('m.state') === 'menu') { bar ||= await page.evaluate('document.body.classList.contains("starting")'); await wait(30) }
  ok('the match begins', await g('m.state') !== 'menu', `${Date.now() - t} ms after Play, loading bar ${bar ? 'shown' : 'not needed'}`); const links = await page.evaluate('window.__links'); await wait(300)
  ok('the mouse is taken', await g('g.input.locked')); ok('not paused', !(await g('g.paused'))); ok('the loading bar is gone', !(await page.evaluate('document.body.classList.contains("starting")')))
  ok('everything is ready', await g('g.pictures.ready && !!g.rehearsed?.over'))
  await wait(20000); ok('no new shader in the first 20 seconds of the match', await page.evaluate('window.__links') === links, `${await page.evaluate('window.__links') - links}, state ${await g('m.state')}`)
}
