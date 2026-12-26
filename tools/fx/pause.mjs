// Real time: is the output silent while paused and with the volume at zero, and does it come back?  (query: only=fx,audio&auto=1&god=1)
export default async ({ page, run }) => {
  await run(() => { const g = window.__game; g.audio.unlock() }); await page.waitForFunction(() => window.__game.audio.stats().done, { timeout: 30000 })
  const r = await run(async () => { const g = window.__game, M = g.audio.mixer, an = M.ac.createAnalyser(); an.fftSize = 8192; M.volume.connect(an); const b = new Float32Array(8192), wait = (s) => new Promise((f) => setTimeout(f, s * 1000))
    const peak = async (s) => { let p = 0; for (let t = 0; t < s; t += 0.1) { await wait(0.1); an.getFloatTimeDomainData(b); for (const x of b) p = Math.max(p, Math.abs(x)) } return +p.toFixed(4) }
    const noise = setInterval(() => { const a = g.player.actor; g.events.emit('explosion', { position: a.position.clone().add(new g.THREE.Vector3(6, 0, 6)), radius: 6.5, weaponId: 'frag', attacker: a }) }, 500), out = {}
    out.playing = await peak(2); g.paused = true; await wait(0.4); out.paused = await peak(1.5); g.paused = false; await wait(0.2); out.again = await peak(1.5)
    const v = g.settings.volume; g.settings.volume = 0; g.events.emit('settings', g.settings); await wait(0.4); out.volume0 = await peak(1); g.settings.volume = v; g.events.emit('settings', g.settings); await wait(0.3); out.volumeBack = await peak(1); clearInterval(noise); return out })
  console.log(JSON.stringify(r))
}
