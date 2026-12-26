// From the film into the lobby and the match, as a player does it: a real key on the start screen, the film ends in different ways, Play, a shot and a reload.
//   PART=hands|end|black|escape|twice|plain node tools/shot.mjs --port 5216 --query "seed=7" --script tools/intro/handover.mjs      plain: no film, to compare (--query "seed=7&intro=0")
const part = process.env.PART || 'hands', sleep = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (n, g, m = '') => { if (!g) process.exitCode = 1; console.log(g ? 'PASS' : 'FAIL', n, m) }
export default async ({ page, run }) => {
  const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await run(fn)) return Date.now() - t0; await sleep(60) } return null }
  const click = async (re) => { const p = await run((s) => { const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && new RegExp(s, 'i').test(x.textContent.trim())); if (!b) return null; const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }, re); if (p) await page.mouse.click(...p); return !!p }
  const gun = () => run(() => { const g = window.__game, s = g.weapons.state, i = g.renderer.info; return { film: g.intro.playing, match: g.match.state, active: g.input.active, id: s.id, held: s.locked, reload: !!s.reload, mag: g.weapons.current.mag, view: g.viewScene.visible, exposure: g.renderer.toneMappingExposure, fov: g.camera.fov, overlay: !!document.querySelector('.film-over'), pictures: i.memory.textures, shapes: i.memory.geometries } })
  const runs = () => until(() => window.__game.intro.playing && window.__game.intro.film.time > 0, 30000), over = () => until(() => !window.__game.intro.playing), lobby = () => until(() => window.__game.match.state === 'menu' && !document.querySelector('.start') && !!document.querySelector('.shell:not(.off) .go')?.offsetParent, 4000), pics = () => run(() => window.__game.renderer.info.memory.textures)
  if (part !== 'plain') {
    if (part !== 'black') { await until(() => window.__game.intro.film?.built, 40000); await sleep(1500) }
    await page.keyboard.press('Space')
    if (part === 'black') { await until(() => window.__game.intro.playing, 30000); await sleep(330); await page.keyboard.press('Space') }
    else {
      ok('the film runs', (await runs()) !== null); await run((t) => window.__game.intro.film.seek(t), part === 'end' ? 43.4 : part === 'hands' ? 40.0 : 28); await sleep(450)
      if (part === 'hands') ok('hands are in the picture', await run(() => window.__game.intro.showHands))
      if (part !== 'end') await page.keyboard.press(part === 'escape' ? 'Escape' : 'Space')
    }
    ok('the film is over', (await over()) !== null); ok('the lobby is open', (await lobby()) !== null); await sleep(500); let p1 = 0
    if (part === 'twice') for (let i = 0; i < 2; i++) { ok('the film again', await click('^watch')); ok('it runs', (await runs()) !== null); await run(() => window.__game.intro.film.seek(5)); await sleep(700); const during = await pics(); await page.screenshot({ path: `shots/intro/again-${i}.png` }); await page.keyboard.press('Space'); await over(); await lobby(); await sleep(500); const p2 = await pics(); ok('its pictures are freed again', p2 < during - 15 && (!p1 || p2 <= p1 + 2), `${during} in the film, ${p2} after, ${p1 || '-'} after the time before`); p1 = p2 }
  }
  ok('Play is there', await click('^play$')); const w = await until(() => window.__game.match.state === 'playing'); ok('the match is running', w !== null, w + ' ms')
  await run(() => { window.__game.player.actor.god = true }); await sleep(900); const a = await gun(); await page.screenshot({ path: `shots/intro/match-${part}.png` })
  const mag = () => run(() => window.__game.weapons.current.mag), m0 = await mag()
  await page.keyboard.down('KeyF'); await sleep(700); await page.keyboard.up('KeyF'); await sleep(200); const m1 = await mag(); await page.keyboard.press('KeyR'); const rel = await until(() => !!window.__game.weapons.state.reload, 1500), back = rel === null ? null : await until(() => !window.__game.weapons.state.reload, 8000), m2 = await mag()
  console.log(JSON.stringify(a)); ok('the gun fires', m1 < m0, `${m0} -> ${m1} rounds`); ok('and reloads', back !== null && m2 === m0, `${m2} rounds after ${back} ms`)
}
