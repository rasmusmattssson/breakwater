// The automatic resolution in the real game, with PASS and FAIL. Load is made on purpose: every picture is drawn twice.
//   PART=load   goes down, does not swing, comes up again (about a minute; needs a quiet computer, run it alone)     --query "auto=1&q=auto&bots=15&god=1&seed=7"
//   PART=rest   a pause, a stall, the menu and the film change nothing (alone too)                                             --query "q=auto&intro=0&seed=7&god=1"
//   PART=saved  the standard, saved choices, q= and manual=1, the buttons in the settings                            --query "intro=0&seed=7"
//   PART=... node tools/shot.mjs --port 5228 --size 1512x900 --dpr 2 --query "..." --script tools/speed/auto.mjs
const part = process.env.PART || 'load', sleep = (s) => new Promise((r) => setTimeout(r, s * 1000))
export default async ({ page, run }) => {
  const ok = (n, v, x = '') => { if (!v) process.exitCode = 1; console.log(v ? 'PASS' : 'FAIL', n, x) }
  const setup = () => run(() => { // stands still in the yard, logs every change of size and the time between pictures
    const g = window.__game, c = g.camera, L = window.L = { times: 1, log: [], gaps: [] }, set = g.post.setScale; let last = 0
    g.match.timeLeft = 9999; g.match.scoreLimit = 1e9; g.ai.update = () => {}; const upd = g.player.update; g.player.update = (d) => { if (L.free) return upd(d); c.position.set(-43, 1.6, 8.6); c.rotation.set(0, Math.PI * 1.5, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld() }
    g.post.setScale = (k) => { L.log.push([Math.round(performance.now()), +k.toFixed(3)]); set(k) }
    const hook = () => { const draw = g.post.render; g.post.render = (dt) => { const n = performance.now(); L.gaps.push(n - last); last = n; for (let i = 0; i < L.times; i++) draw(i ? 0 : dt) } }; hook() })
  const state = () => run(() => { const g = window.__game, L = window.L, s = L.gaps.slice(-120), T = g.post.targets.main; return { scale: +g.post.scale.toFixed(3), fps: +(1000 / (s.reduce((a, b) => a + b, 0) / s.length)).toFixed(1), log: L.log.map((l) => l[1]), size: `${T.width}x${T.height}`, canvas: g.renderer.domElement.width } })
  const load = (n) => run((n) => { window.L.times = n; window.L.log.length = 0 }, n), text = (s) => JSON.stringify(s)
  if (part === 'load') {
    await setup(); await sleep(6); let s = await state(); ok('no load: full size and 60 pictures a second', s.scale === 1 && s.fps > 58.5, text(s)); const canvas = s.canvas
    await load(2); await sleep(4); s = await state(); ok('drawn twice: smaller within four seconds', s.scale < 1, text(s))
    await sleep(6); s = await state(); ok('  and fast enough again', s.fps > 57.5, text(s)); ok('  the canvas (and so the film and the words) keeps its size', s.canvas === canvas)
    await sleep(18); s = await state(); ok('  does not swing', s.log.length <= 9, text(s)); const n = s.log.length
    await load(1); let t = 0; for (; t < 75 && (await state()).scale < 1; t++) await sleep(1); s = await state(); ok('load gone: back to full size', s.scale === 1, `after ${t} s ${text(s)}`)
    await load(1); await sleep(4); s = await state(); ok('  and stays there', !s.log.length && s.fps > 58.5, text(s))
  }
  if (part === 'rest') {
    await run(() => { window.__game.input.virtual = true; window.__game.match.start({}) }); await sleep(1); await setup(); await sleep(2)
    await run(() => { window.__game.paused = true }); await load(4); await sleep(6); let s = await state(); ok('(really paused)', await run(() => window.__game.paused)); ok('a pause with slow pictures changes nothing', !s.log.length, text(s))
    await load(1); await run(() => { window.__game.paused = false }); await sleep(1); await run(() => { for (const t = performance.now(); performance.now() - t < 1800;); }); await sleep(3); s = await state(); ok('a stall of two seconds (as when coming back to the tab) changes nothing', !s.log.length, text(s))
    ok('(really running)', await run(() => !window.__game.paused && window.__game.match.state === 'playing')); await load(3); await sleep(4); s = await state(); ok('(load in the match: smaller)', s.scale < 1, text(s)); const k = s.scale
    await run(() => window.__game.match.toMenu()); await sleep(0.3); await load(3); await sleep(4); s = await state(); ok('in the menu nothing changes', !s.log.length, text(s))
    const mine = await run(() => { window.__mine = window.__game.post.render; window.__game.intro.play(); return true }); for (let i = 0; i < 60 && !(await run(() => window.__game.intro.playing && window.__game.intro.film.time > 1)); i++) await sleep(0.5)
    const f = await run(() => { const g = window.__game, T = g.intro.film.post.targets.main; return { playing: g.intro.playing, film: `${T.width}x${T.height}`, wide: g.renderer.domElement.width, scale: g.post.scale } }); ok('the film plays at full size, whatever the game had', f.playing && Math.abs(+f.film.split('x')[0] - f.wide) < 4, text(f)); await page.screenshot({ path: 'shots/speed/film.png' })
    await sleep(3); s = await state(); ok('  nothing changes while it plays', !s.log.length, text(s)); await run(() => window.__game.intro.skip()); await sleep(0.5)
    const b = await run(() => { const g = window.__game; return { same: g.post.render === window.__mine, playing: g.intro.playing, scale: +g.post.scale.toFixed(3), wipe: g.renderer.autoClear, shadows: g.renderer.shadowMap.autoUpdate } }); ok('  and gives everything back', b.same && !b.playing && b.scale === k && !b.wipe && b.shadows, text(b))
    await load(1); await run(() => window.__game.match.start({})); await sleep(12); s = await state(); ok('the next match goes up again', s.scale > k, text(s)); await page.screenshot({ path: 'shots/speed/after-film.png' })
  }
  if (part === 'saved') {
    const url = page.url().split('?')[0], open = async (q, save) => { await page.evaluate((v) => { localStorage.clear(); if (v) localStorage.setItem('breakwater.v1', JSON.stringify(v)) }, save || null); await page.goto(`${url}?${q}`, { waitUntil: 'load' }); await page.waitForFunction('window.__ready || window.__error', { timeout: 90000 }); return run(() => { const g = window.__game; return { quality: g.settings.quality, canvas: g.renderer.domElement.width, points: g.post.targets.main.width, smooth: g.post.targets.main.samples, ao: g.post.aoEnabled } }) }
    let s = await open('intro=0'); ok('nothing saved: Automatic, at full size', s.quality === 'auto' && s.canvas === Math.floor(innerW * 1.6) && s.points === s.canvas, text(s))
    s = await open('intro=0', { quality: 'high', volume: 0.5 }); ok('High saved: stays High', s.quality === 'high' && s.canvas === Math.floor(innerW * 1.6), text(s))
    s = await open('intro=0', { quality: 'medium' }); ok('Medium saved: stays Medium', s.quality === 'medium' && s.canvas === Math.floor(innerW * 1.25), text(s))
    s = await open('intro=0&q=high', { quality: 'low' }); ok('q= in the address wins over the saved one', s.quality === 'high', text(s))
    s = await open('intro=0', { quality: 'low' }); ok('Low saved: stays Low, and is light', s.quality === 'low' && s.canvas === innerW && s.smooth === 2 && !s.ao, text(s))
    const click = (t) => run((t) => { const b = [...document.querySelectorAll('.ui button, #ui button')].find((b) => b.offsetParent && b.textContent.trim() === t); b?.click(); return !!b }, t)
    await sleep(1); await click('Settings'); await sleep(0.4); ok('the settings have the button Automatic', await click('Automatic')); await sleep(0.4); await page.screenshot({ path: 'shots/speed/settings.png' })
    s = await run(() => { const g = window.__game; return { quality: g.settings.quality, saved: JSON.parse(localStorage.getItem('breakwater.v1') || '{}').quality, points: g.post.targets.main.width, canvas: g.renderer.domElement.width, smooth: g.post.targets.main.samples, ao: g.post.aoEnabled } }); ok('  it works at once and is remembered', s.quality === 'auto' && s.saved === 'auto' && s.canvas === Math.floor(innerW * 1.6) && s.smooth === 4 && s.ao, text(s))
    s = await open('auto=1&manual=1', { quality: 'auto' }); const fixed = await run(async () => { const g = window.__game, k = []; for (let i = 0; i < 30; i++) { g.step(0.1); await new Promise((r) => setTimeout(r, 60)) } return g.post.scale }); ok('tests (manual=1) are fixed at full size, also when Automatic is saved', fixed === 1 && s.points === s.canvas, text(s))
  }
}
const innerW = 1512
