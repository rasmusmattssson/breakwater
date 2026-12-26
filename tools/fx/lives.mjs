// Real time, a whole life of the sound: hurt, dead, back again, match over, menu, second match. Counts what sounds and where the muffling stands.
//   query: only=fx,audio&auto=1&worldnew=1 or the full game; without god and manual
export default async ({ page, run }) => {
  await run(() => { window.LOOPS = 0; const C = AudioContext.prototype, make = C.createBufferSource
    C.createBufferSource = function () { const s = make.call(this), start = s.start.bind(s), stop = s.stop.bind(s); let on = false; s.start = (...a) => { if (s.loop) { on = true; window.LOOPS++ } return start(...a) }; s.addEventListener('ended', () => { if (on) { on = false; window.LOOPS-- } }); return s }
    const g = window.__game; g.audio.unlock(); window.B = {}; g.events.on('match:state', (e) => (window.B[e.state] = (window.B[e.state] || 0) + 1)) })
  await page.waitForFunction(() => window.__game.audio.stats().done, { timeout: 30000 })
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
  const look = async (why) => console.log(why.padEnd(26), JSON.stringify(await run(() => { const g = window.__game, M = g.audio.mixer, t = M.ac.currentTime, names = {}; for (const v of M.voices) if (v.until > t) names[v.name] = (names[v.name] || 0) + 1
    return { state: g.match.state, alive: g.player.actor.alive, health: Math.round(g.player.actor.health), cutHz: Math.round(M.dull.frequency.value), loops: window.LOOPS, live: M.live() } })))
  await wait(3); await look('playing')
  await run(() => { const g = window.__game, a = g.player.actor; a.protectedUntil = 0; g.combat.damage(a, a.health - 12, { weaponId: 'ar' }) }); await wait(1.2); await look('12 health left')
  console.log('heartbeats in 3 s:', await run(() => new Promise((done) => { const g = window.__game, M = g.audio.mixer, starts = new Set(), t0 = performance.now(); const h = setInterval(() => { for (const v of M.voices) if (v.name === 'heartbeat' && v.until > M.ac.currentTime) starts.add(v.from.toFixed(2)); if (performance.now() - t0 > 3000) { clearInterval(h); done(starts.size) } }, 30) })))
  await run(() => { const g = window.__game, a = g.player.actor; a.protectedUntil = 0; g.combat.damage(a, 500, { weaponId: 'ar' }) }); await wait(1); await look('dead')
  await run(() => { const g = window.__game; g.actors.spawn(g.player.actor, g.actors.pickSpawn('blue', g.player.actor)); g.player.actor.protectedUntil = Infinity }); await wait(2); await look('back')
  await run(() => { window.__game.match.timeLeft = 0.05 }); await wait(3); await look('match over'); await run(() => window.__game.match.toMenu()); await wait(9); await look('menu, 9 s')
  await run(() => { window.__game.match.start({}); window.__game.player.actor.protectedUntil = Infinity }); await wait(8); await look('second match'); await run(() => window.__game.match.toMenu()); await wait(9); await look('menu again, 9 s')
}
