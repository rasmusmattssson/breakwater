// Can you still hear them coming? An enemy runs in the snow at 8, 12 and 16 m while the last-minute music plays at full intensity, through the real mixer,
// with the music making room (as events.js does) and without. Compares the 100 ms after each step in the band where footsteps are recognised (1.5 to 6 kHz).
//   node tools/shot.mjs --port 5221 --query "only=fx,audio&auto=1&manual=1&god=1&bots=0" --script tools/xmas/sound-mask.mjs
export default async ({ page }) => {
  const rows = await page.evaluate(async () => {
    const g = window.__game, { createMixer } = await import('/src/audio/mixer.js'), { createWiring } = await import('/src/audio/events.js'), { order, render } = await import('/src/audio/library.js'), made = order().filter(([n]) => /^(rush|step\.|gear|port|wind|water|hum)/.test(n)).map(([n, v]) => render(n, v))
    const V = g.THREE.Vector3, me = g.player.actor, sr = 48000, sec = 6, one = async (parts, dist, snow, tuck) => {
      const oc = new OfflineAudioContext(2, sr * sec, sr), M = createMixer(oc); M.offline = true; for (const s of made) if (parts.some((p) => s.name.startsWith(p)) || s.name === 'port') M.add({ ...s, ch: s.ch.map((c) => c.slice()) })
      const old = g.world.snowAt; g.world.snowAt = () => snow; const W = createWiring(g); g.match.state = 'playing'; g.match.scoreLimit = 1e9; g.match.timeLeft = 9; g.events.emit('match:state', { state: 'playing' }); W.start(M)
      const foe = { id: 9, team: 'red', isPlayer: false, isBot: true, alive: true, groundSurface: 'concrete', velocity: new V(), position: me.position.clone().add(new V(dist * 0.7, 0, -dist * 0.714)), eye(o) { return o.copy(this.position) } }, dt = 1 / 60; let next = 2.5, t = 0
      const frame = () => { g.match.timeLeft = 9 - t; if (t >= next) { next += 0.34; if (tuck || parts.includes('step')) g.events.emit('footstep', { actor: foe, surface: 'concrete', sprinting: true }) } g.step(dt, dt); W.update(dt); t += dt }
      frame(); for (let i = 1; i < sec * 60 - 1; i++) oc.suspend(i / 60).then(() => { frame(); oc.resume() }); const b = await oc.startRendering(); g.world.snowAt = old; W.stop?.()
      const band = new OfflineAudioContext(1, sr * sec, sr), s = band.createBufferSource(), h = band.createBiquadFilter(), l = band.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 1500; l.type = 'lowpass'; l.frequency.value = 6000; s.buffer = b; s.connect(h).connect(l).connect(band.destination); s.start(); const x = (await band.startRendering()).getChannelData(0), out = []
      for (let q = 2.5; q < 5.6; q += 0.34) { let m = 0; for (let w = 0; w < 5; w++) { let e = 0; for (let i = 0; i < 960; i++) { const v = x[Math.round(q * sr) + w * 960 + i]; e += v * v } m = Math.max(m, e / 960) } out.push(10 * Math.log10(m + 1e-12)) } return out.reduce((a, c) => a + c, 0) / out.length
    }
    const res = []; for (const [d, snow] of [[8, 1], [12, 1], [16, 1], [8, 0], [16, 0]]) { const steps = await one(['step', 'gear'], d, snow, 1), music = await one(['rush'], d, snow, 1), loud = await one(['rush'], d, snow, 0); res.push({ d, snow, steps, music, loud }) } return res
  })
  for (const r of rows) console.log(`run ${String(r.d).padStart(2)} m ${r.snow ? 'snow    ' : 'concrete'}  step ${r.steps.toFixed(1)} dB   music ${r.music.toFixed(1)} (without making room ${r.loud.toFixed(1)})   step over music ${(r.steps - r.music).toFixed(1)} dB`)
}
