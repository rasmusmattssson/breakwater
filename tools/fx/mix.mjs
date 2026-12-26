// Renders what a player would hear, offline and exactly, while the real game runs frame by frame. Then it measures the result.
//   SCENE=storm (blizzard, full after 16 s, indoors for the last quarter) and SCENE=drop (a present lands at 17 s, is opened after) need the whole game: leave out only=…
//   SEC=20 SCENE=match|last|worst|walk SNOW=1 node tools/shot.mjs --port 5186 --query "only=fx,audio&auto=1&manual=1&god=1" --script tools/fx/mix.mjs
import fs from 'node:fs'
import os from 'node:os'
export default async ({ page }) => {
  const scene = process.env.SCENE || 'match', sec = Number(process.env.SEC || 20)
  const r = await page.evaluate(async ([scene, sec, snow]) => {
    const g = window.__game, { createMixer } = await import('/src/audio/mixer.js'), { createWiring } = await import('/src/audio/events.js'), { order, render } = await import('/src/audio/library.js')
    const t0 = performance.now(), sr = 48000, oc = new OfflineAudioContext(2, sr * sec, sr), M = createMixer(oc); M.offline = true
    for (const [n, v] of order()) M.add(render(n, v)); const made = performance.now() - t0
    const W = createWiring(g); W.start(M); g.match.scoreLimit = 1e9; g.match.timeLeft = scene === 'last' ? sec + 0.5 : scene === 'worst' ? sec + 6 : 1e6; if (snow) g.world.snowAt = () => 1; g.events.emit('match:state', { state: 'playing' })
    const V = g.THREE.Vector3, p = g.player, a = p.actor, log = { live: 0, near: 0, near_: [], events: {} }, emit = g.events.emit.bind(g.events); g.events.emit = (n, d) => { log.events[n] = (log.events[n] || 0) + 1; emit(n, d) }
    const dt = 1 / 60; let time = 0
    if (scene === 'storm') g.match.storm.begin()
    if (scene === 'drop') { const d = g.match.drops.begin({ at: 0, weaponId: 'firework' }); a.position.set(d.ground.x + 1.5, d.ground.y, d.ground.z); a.velocity.set(0, 0, 0) }
    const frame = () => {
      if (scene === 'storm' && Math.abs(time - sec * 0.75) < dt / 2) { a.position.set(0, 0, 6); a.velocity.set(0, 0, 0) }
      if (scene === 'drop') { const d = g.match.drops.live; if (d?.state === 'landed') g.match.drops.open(a); g.input.set('interact', time > 17.4) }
      if (scene === 'match' || scene === 'last') { g.input.set('fire', time % 3 < 0.9 && time > 1); g.input.set('forward', time % 5 < 3); g.input.set('sprint', time % 5 < 1.6); a.yaw += 0.01 }
      if (scene === 'walk') { g.input.set('forward', time > 1); g.input.set('sprint', time > sec / 2); a.yaw = Math.sin(time * 0.3) * 2 }
      if (scene === 'worst') { // everything at once around the player
        g.input.set('fire', true)
        const f = Math.round(time * 60); if (f % 9 === 0) { const s = g.actors.list.find((x) => x.isBot && x.alive); for (let i = 0; i < 4; i++) { const m = a.position.clone().add(new V(Math.cos(f + i) * 6, 1.5, Math.sin(f * 1.3 + i) * 6)); if (s) emit('shot', { shooter: s, weaponId: ['ar', 'sniper', 'shotgun', 'smg'][i], origin: m, muzzle: m, traces: [] }); emit('impact', { point: m, normal: new V(0, 1, 0), surface: 'metal', dir: new V(1, 0, 0), weaponId: 'ar', shooter: s }) } }
        if (f % 40 === 20) emit('explosion', { position: a.position.clone().add(new V(4, 0, 2)), radius: 8, weaponId: 'airstrike' }); if (f % 60 === 5) emit('airstrike:incoming', { position: a.position.clone(), direction: new V(1, 0, 0), delay: 3.4, count: 7, gap: 4.5, interval: 0.13, kind: 'line' }); if (f % 51 === 11) emit('airstrike:incoming', { position: a.position.clone().add(new V(9, 0, -7)), direction: new V(0.6, 0, -0.8), delay: 1.1, kind: 'shell' })
        g.player.actor.health = 100
      }
      g.step(dt, dt); W.update(dt); time += dt; const n = M.live(); log.live = Math.max(log.live, n); log.near = Math.max(log.near, M.voices.filter((v) => v.kind === 'near' && v.until > oc.currentTime).length)
    }
    frame()
    for (let i = 1; i < sec * 60 - 1; i++) oc.suspend(i / 60).then(() => { try { frame() } catch (e) { log.error = String(e.stack || e) } oc.resume() })
    const t1 = performance.now(), out = await oc.startRendering(), took = performance.now() - t1, L = out.getChannelData(0), R = out.getChannelData(1)
    const { loudness } = await import('/src/audio/library.js'), { createDsp } = await import('/src/audio/dsp.js'), d = createDsp(sr); let pk = 0, bad = 0, over = 0, sum = 0
    for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (!Number.isFinite(v)) bad++; if (v > pk) pk = v; if (v > 0.9) over++; sum += L[i] * L[i] + R[i] * R[i] }
    const secs = []; for (let s = 0; s < sec; s++) secs.push(Math.round(loudness(d, [L.slice(s * sr, s * sr + sr), R.slice(s * sr, s * sr + sr)])))
    const pcm = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { pcm[i * 2] = L[i]; pcm[i * 2 + 1] = R[i] } let b = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode.apply(null, u.subarray(i, i + 32768))
    return { b64: btoa(b), info: { scene, madeMs: Math.round(made), renderMs: Math.round(took), peak: +pk.toFixed(3), bad, over90: +(over / L.length * 100).toFixed(3) + ' %', rmsDb: +(10 * Math.log10(sum / L.length / 2)).toFixed(1), loudest100msPerSecond: secs.join(' '), stats: M.stats, log } }
  }, [scene, sec, !!process.env.SNOW])
  fs.mkdirSync(`${os.tmpdir()}/breakwater-pcm`, { recursive: true }); fs.writeFileSync(`${os.tmpdir()}/breakwater-pcm/mix.${scene}#0@48000x2.f32`, Buffer.from(r.b64, 'base64')); console.log(JSON.stringify(r.info, null, 1))
}
