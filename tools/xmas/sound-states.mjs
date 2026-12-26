// Does the right music play at the right time? Real time, real page, real buttons of the match, measured on the buses.
//   node tools/shot.mjs --port 5221 --query "only=fx,audio" --script tools/xmas/sound-states.mjs      (the menu is open, nothing has been clicked yet)
export default async ({ page }) => {
  let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok   ' : 'WRONG', t) }, wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
  const film = (on) => page.evaluate((on) => { const g = window.__game; g.events.emit(on ? 'intro:start' : 'intro:end', {}) }, on)
  const look = () => page.evaluate(async () => { const g = window.__game, M = g.audio.mixer; if (!M) return { none: true }; if (!M.probe) { M.probe = {}; for (const k of ['music', 'score', 'master', 'volume']) if (M.bus[k] || M[k]) { const a = M.ac.createAnalyser(); a.fftSize = 8192; (M.bus[k] || M[k]).connect(a); M.probe[k] = a } await new Promise((r) => setTimeout(r, 250)) } const b = new Float32Array(8192), out = { loops: g.audio.stats().loops, state: g.match.state, left: +g.match.timeLeft?.toFixed(1) }; for (const [k, a] of Object.entries(M.probe)) { a.getFloatTimeDomainData(b); let e = 0; for (const v of b) e += v * v; out[k] = Math.round(10 * Math.log10(e / 8192 + 1e-12)) } return out })
  const over = async (t) => { let m = -120, r; for (let i = 0; i < t * 5; i++) { r = await look(); m = Math.max(m, r.music) ; await wait(0.2) } r.top = m; return r }
  const set = (f, ...a) => page.evaluate(f, ...a), show = (r) => JSON.stringify(r)

  await film(true); await set(() => window.__game.audio.unlock()); await page.waitForFunction(() => window.__game.audio.stats().done, { timeout: 60000 }); console.log('all sounds after', await set(() => Math.round(performance.now())), 'ms of page life', show(await set(() => { const s = window.__game.audio.stats(); return { sounds: s.sounds, mb: s.mb, failed: s.failed } })))
  let r = await over(1.5); ok(r.music < -100 && r.top < -100, 'film started by the very first click: no menu music ' + show(r)); const beds = r.loops
  await film(false); await wait(4); r = await look(); ok(r.loops === beds + 1 && r.music > -60, 'film over: the theme comes in ' + show(r))
  await film(true); await wait(0.75); r = await look(); ok(r.music < -60, 'film again: silent within 0.75 s ' + show(r)); await film(false); await wait(4); r = await look(); ok(r.loops === beds + 1 && r.music > -60, 'and back ' + show(r))
  await set(() => { const g = window.__game; g.player.actor.god = true; g.match.start?.() }); await wait(2.2); r = await look(); ok(r.loops === beds && r.music < -70, 'match begins: theme gone ' + show(r))
  await page.waitForFunction(() => window.__game.match.state === 'playing', { timeout: 20000 }); await set(() => { const m = window.__game.match; m.scoreLimit = 1e9; m.timeLeft = 61.5 }); await wait(1); r = await look(); ok(r.loops === beds && r.score < -100, '60.5 s left: nothing yet ' + show(r))
  const rise = []; for (let i = 0; i < 9; i++) { await wait(0.4); rise.push((await look()).score) } r = await look(); ok(r.loops === beds + 5 && r.score > -60, 'under 60 s: five layers, rising ' + rise.join(' ') + ' ' + show(r))
  await set(() => { window.__game.match.timeLeft = 20 }); await wait(2.5); r = await look(); const mid = r.score; ok(r.loops === beds + 5, '17 s left ' + show(r))
  await set(() => { window.__game.paused = true }); await wait(0.6); r = await look(); ok((r.master ?? r.volume) < -100, 'paused: silent ' + show(r)); await wait(1.3)
  await set(() => { window.__game.paused = false }); await wait(2.4); r = await look(); ok(r.loops === beds + 5 && r.score > mid - 9, 'resumed: music again ' + show(r))
  await set(() => { window.__game.match.timeLeft = 0.4 }); await page.waitForFunction(() => window.__game.match.state === 'ended', { timeout: 5000 }); await wait(1.4); r = await look(); ok(r.loops === beds && r.score < -80, 'time is up: music gone ' + show(r))
  await set(() => { window.__game.match.start() }); await page.waitForFunction(() => window.__game.match.state === 'playing', { timeout: 20000 }); await wait(1); r = await look(); ok(r.loops === beds && r.score < -100, 'next match: quiet ' + show(r))
  await set(() => { const m = window.__game.match; m.scoreLimit = 75; m.scores.red = 71 }); await wait(3); r = await look(); ok(r.loops === beds + 5 && r.score > -60, 'red has 71 of 75: music though there is time left ' + show(r))
  await set(() => window.__game.match.toMenu()); await wait(5); r = await look(); ok(r.loops === beds + 1 && r.score < -100 && r.music > -60, 'back to the menu: theme, no last minute ' + show(r))
  console.log(bad ? `${bad} WRONG` : 'all good')
}
