// What the player hears, computed exactly and offline while the real game runs frame by frame. Writes a WAV and a picture and prints levels.
//   SCENE=sleigh|baubles|steps|rush|rushonly|menu|ending|star  SEC=8  SNOW=1 (snow everywhere)  AT=x,z,yaw  node tools/shot.mjs --port 5221 --query "only=fx,audio&auto=1&manual=1&god=1" --script tools/xmas/sound-scene.mjs
import { wav, picture, lufs, bands, mono } from './sound-lib.mjs'
export default async ({ page }) => {
  const scene = process.env.SCENE || 'sleigh', sec = Number(process.env.SEC || { sleigh: 7, baubles: 7, steps: 14, rush: 66, rushonly: 66, menu: 20, ending: 14, star: 6 }[scene]), only = process.env.SOLO || ''
  const r = await page.evaluate(async ([scene, sec, snow, only]) => {
    const g = window.__game, { createMixer } = await import('/src/audio/mixer.js'), { createWiring } = await import('/src/audio/events.js'), { order, render } = await import('/src/audio/library.js')
    const sr = 48000, oc = new OfflineAudioContext(2, sr * sec, sr), M = createMixer(oc); M.offline = true; const re = only && new RegExp(only)
    for (const [n, v] of order()) if (!re || re.test(n) || n === 'port') M.add(render(n, v))
    const W = createWiring(g); if (snow) g.world.snowAt = () => 1
    const V = g.THREE.Vector3, me = g.player.actor, emit = (n, d) => g.events.emit(n, d), m = g.match, log = { names: {}, steps: [] }, sent = new Set(), once = (k, t, at, f) => { if (t >= at && !sent.has(k)) { sent.add(k); f() } }
    m.scoreLimit = 1e9; m.timeLeft = 1e6; emit('match:state', { state: scene === 'menu' ? 'menu' : 'playing' }); if (scene !== 'menu') m.state = 'playing'; else m.state = 'menu'
    W.start(M)
    if (/^rush/.test(scene)) m.timeLeft = 63; if (scene === 'ending') m.timeLeft = 7
    const play = M.play; M.play = () => { const v = play(); if (v) log.names[v.name] = (log.names[v.name] || 0) + 1; return v }
    const dt = 1 / 60; let time = 0, foot = 0
    const frame = () => {
      const p = me.position
      if (scene === 'sleigh') once('a', time, 0.3, () => { const d = new V(1, 0, 0), c = p.clone().add(new V(0, 0, -14)); emit('streak:used', { actor: me, streak: 'airstrike' }); emit('airstrike:incoming', { position: c, direction: d, delay: 3.4, kind: 'line', count: 7, gap: 4.5, interval: 0.13, attacker: me }); for (let i = 0; i < 7; i++) sent[`b${i}`] = [0.3 + 3.4 + i * 0.13, c.clone().addScaledVector(d, (i - 3) * 4.5)] })
      if (scene === 'sleigh') for (let i = 0; i < 7; i++) if (sent[`b${i}`]) once(`B${i}`, time, sent[`b${i}`][0], () => emit('explosion', { position: sent[`b${i}`][1], radius: 8, weaponId: 'airstrike', attacker: me }))
      if (scene === 'baubles') for (let i = 0; i < 6; i++) { const c = p.clone().add(new V([8, -22, 30, -9, 16, 4][i], 0, [-16, -14, 12, -34, 20, -18][i])); once(`c${i}`, time, 0.3 + i * 0.85, () => emit('airstrike:incoming', { position: c, direction: new V(0.62, 0, -0.78), delay: 1.1, kind: 'shell', attacker: me })); once(`d${i}`, time, 1.4 + i * 0.85, () => emit('explosion', { position: c, radius: 6.5, weaponId: 'airstrike', attacker: me })) }
      if (scene === 'star') { once('s', time, 0.3, () => emit('streak:used', { actor: me, streak: 'uav' })); once('t', time, 3.4, () => emit('streak:used', { actor: { team: 'red' }, streak: 'uav' })) }
      if (scene === 'steps') { // you walk, you run, slide and jump; then an enemy walks past and another one runs in
        const act = (at, d, a) => { a.position.copy(p).add(d); a.position.y = p.y; return a }, foe = (x, z) => ({ id: 7, team: 'red', isPlayer: false, isBot: true, alive: true, groundSurface: 'concrete', velocity: new V(6, 0, 0), yaw: 0, position: p.clone().add(new V(x, 0, z)), eye(o) { return o.copy(this.position).setY(this.position.y + 1.6) } })
        if (time > foot) { let gap = 0.5
          if (time < 3) emit('footstep', { actor: me, surface: 'concrete', sprinting: false }); else if (time < 5.5) { emit('footstep', { actor: me, surface: 'concrete', sprinting: true }); gap = 0.32 } else if (time < 7) gap = 0.1
          else if (time < 10) emit('footstep', { actor: foe(-9 + (time - 7) * 6, -4), surface: 'concrete', sprinting: false }); else { gap = 0.32; emit('footstep', { actor: foe(6, -22 + (time - 10) * 6), surface: 'concrete', sprinting: true }) } foot = time + gap }
        once('sl', time, 5.6, () => emit('slide', { actor: me })); once('ld', time, 6.7, () => emit('land', { actor: me, speed: 7, surface: 'concrete' }))
      }
      if (scene === 'rush') { g.input.set('fire', time % 4 < 0.7 && time > 5); g.input.set('forward', time % 5 < 3); g.input.set('sprint', time % 5 < 1.6); me.yaw += 0.008; me.health = 100 }
      if (scene === 'ending') once('v', time, 8.2, () => { M.order('victory', 'ui', 9); M.play(); W.quiet('victory') })
      g.step(dt, dt); W.update(dt); time += dt
    }
    frame(); for (let i = 1; i < sec * 60 - 1; i++) oc.suspend(i / 60).then(() => { try { frame() } catch (e) { log.error = String(e.stack || e) } oc.resume() })
    const out = await oc.startRendering(), L = out.getChannelData(0), R = out.getChannelData(1), pcm = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { pcm[i * 2] = L[i]; pcm[i * 2 + 1] = R[i] }
    let b = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { b64: btoa(b), log, stats: M.stats, state: m.state }
  }, [scene, sec, !!process.env.SNOW, only])
  const buf = Buffer.from(r.b64, 'base64'), f = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)), ch = [0, 1].map((c) => { const x = new Float32Array(f.length / 2); for (let i = 0; i < x.length; i++) x[i] = f[i * 2 + c]; return x }); let pk = 0, bad = 0; for (const v of f) { if (!Number.isFinite(v)) bad++; pk = Math.max(pk, Math.abs(v)) }
  const name = process.env.NAME || `heard-${scene}`; wav(name, ch, 48000); picture(name, ch, 48000, { lo: 40, hi: 16000, win: sec > 20 ? 4096 : 2048, w: 1500, h: 480 }); const per = []; for (let s = 0; s < sec; s += sec > 30 ? 4 : 1) per.push(Math.round(lufs(ch.map((c) => c.slice(s * 48000, (s + (sec > 30 ? 4 : 1)) * 48000)), 48000).integrated))
  console.log(JSON.stringify({ scene, peak: +pk.toFixed(3), bad, ...lufs(ch, 48000), bands: bands(mono(ch), 48000), loudness: per.join(' '), stats: r.stats, error: r.log.error, names: r.log.names }))
}
