// The real film, the real countdown, real kills and streaks: which sounds do they set off? Real time, all modules, nothing emitted by hand.
//   node tools/shot.mjs --port 5221 --query "intro=0" --script tools/xmas/sound-real.mjs
export default async ({ page }) => {
  let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? 'ok   ' : 'WRONG', t) }, wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), run = (f, ...a) => page.evaluate(f, ...a)
  const play = async (s) => { const t = await run(() => window.__game.time.now); for (let i = 0; i < 2000 && (await run(() => window.__game.time.now)) < t + s; i++) await wait(0.03) }                    // seconds of the game's own clock: a busy Mac runs it slower
  await run(() => window.__game.audio.unlock()); await page.waitForFunction(() => window.__game.audio.stats().done, { timeout: 90000 })
  await run(() => { const g = window.__game, M = g.audio.mixer, play = M.play, order = M.order; window.S = []; window.miss = {}; let last = ''; M.order = (n, ...a) => { last = n; return order(n, ...a) }; M.play = () => { const n = last, b = M.stats.missing, v = play(); if (M.stats.missing > b) window.miss[n] = (window.miss[n] || 0) + 1; window.S.push([n, +g.time.now.toFixed(2), !!v]); return v }
    const a = (window.an = M.ac.createAnalyser()); a.fftSize = 8192; M.bus.music.connect(a); window.lev = () => { const b = new Float32Array(8192); a.getFloatTimeDomainData(b); let e = 0; for (const v of b) e += v * v; return Math.round(10 * Math.log10(e / 8192 + 1e-12)) }; window.take = () => { const s = window.S; window.S = []; return s } })
  const names = async () => { const c = {}; for (const [n, , played] of await run(() => window.take())) c[n + (played ? '' : ' (not played)')] = (c[n + (played ? '' : ' (not played)')] || 0) + 1; return c }, show = (c) => Object.entries(c).map(([k, v]) => `${k} ${v}`).join(', ')

  await wait(3); ok(await run(() => window.lev()) > -60, 'menu: theme plays, ' + await run(() => window.lev()) + ' dB')
  if (await run(() => window.__game.intro?.available)) {
    await run(() => { window.over = false; window.__game.intro.play().then(() => { window.over = true }) }); await wait(1); const on = await run(() => [window.__game.intro.playing, window.lev()]); ok(on[0] && on[1] < -60, `film runs, music bus after 1 s ${on[1]} dB`); await names()
    let top = -120; for (let i = 0; i < 40; i++) { top = Math.max(top, await run(() => window.lev())); await wait(0.25) } const c = await names(); ok(await run(() => window.__game.intro.playing), 'film still runs after 11 s'); ok(top < -90 && !c.sleighs && !c.church && !c.clink, `nothing of ours sings under it (top ${top} dB; played: ${show(c) || 'nothing'})`)
    await run(() => window.__game.intro.skip()); await wait(0.3); ok(await run(() => window.over), 'skipped'); await wait(3.5); ok(await run(() => window.lev()) > -60, 'still in the menu: theme is back, ' + await run(() => window.lev()) + ' dB')
  } else console.log('no film in this build')

  await names(); await run(() => { const g = window.__game; g.params.god = false; g.input.virtual = true; g.paused = false; g.match.start({ difficulty: 'recruit' }) }); await page.waitForFunction(() => window.__game.match.state === 'playing', { timeout: 120000 }); await play(0.4)
  let raw = await run(() => window.take()), n = (k) => raw.filter((x) => x[0] === k); ok(n('countdown').length === 2 && n('countdown.last').length === 1 && n('start').length === 1, `countdown: ${raw.filter((x) => /countdown|start/.test(x[0])).map((x) => `${x[0]} at ${x[1]}`).join(', ')}`)
  await run(() => { const g = window.__game; g.ai.update = () => {}; g.match.scoreLimit = 1e9; window.hit = (part = 'torso') => { const me = g.player.actor; me.health = 100; const e = g.actors.list.find((a) => a.team !== me.team && a.alive); if (!e) return false; e.protectedUntil = 0; g.combat.damage(e, 500, { attacker: me, weaponId: 'ar', part, distance: 12, point: e.position.clone(), dir: new g.THREE.Vector3(0, 0, -1) }); return true } })
  const kill = async (part) => { for (let i = 0; i < 40; i++) { if (await run((p) => window.hit(p), part)) return true; await play(0.25) } return false }
  await play(1); await kill('torso'); await play(0.7); let c = await names(); ok(c.kill >= 1 && c.medal >= 1, 'a kill: ' + show(c)); await kill('head'); await play(0.7); c = await names(); ok(c.headshot >= 1, 'a head: ' + show(c))
  for (let i = 0; i < 5; i++) { await kill('torso'); await play(1.6) } c = await names(); ok(c.streak >= 3, `seven kills, streaks ready ${await run(() => window.__game.match.streaks.map((s) => s.ready).join())}: ` + show(c))
  const press = async (a) => { await run((a) => window.__game.input.set(a, true), a); await play(0.12); await run((a) => window.__game.input.set(a, false), a) }
  await press('streak1'); await play(1); c = await names(); ok(c['star.good'] === 1, 'Guiding Star: ' + show(c))
  await press('streak2'); await play(0.5); ok(await run(() => !!window.__game.match.targeting), 'the map is open'); await run(() => { const g = window.__game, t = g.match.targeting, p = g.player.actor.position; if (t) { t.x = p.x; t.z = p.z - 24 } }); await press('fire'); await play(6.2); c = await names()
  ok(['sleigh.bells', 'sleigh.wake', 'sleigh.santa', 'sleigh.dust', 'gifts'].every((k) => c[k] === 1) && c.confetti === 7 && !c.glassburst, "Santa's sleigh: " + show(c))
  for (let i = 0; i < 6; i++) if (!(await run(() => window.__game.actors.list.some((a) => a.team !== window.__game.player.actor.team && a.alive)))) await play(1)
  await press('streak3'); await play(8); c = await names(); ok(c.glassfall >= 1 && c.glassburst === c.glassfall && c.shipgun >= 1 && !c.confetti, 'Bauble Barrage: ' + show(c))
  const miss = await run(() => window.miss); ok(!Object.keys(miss).length, 'sounds asked for that do not exist: ' + (show(miss) || 'none')); console.log(bad ? `${bad} WRONG` : 'all good')
}
