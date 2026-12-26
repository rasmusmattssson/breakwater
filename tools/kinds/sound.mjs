// What a player hears of a nutcracker, rendered offline and exactly while the real game runs frame by frame, then measured: it walks up (0-5 s), winds up and
// fires (5-9), cools and is hit, first on the coat, then on the key (9-13), and falls apart (13-17). Writes shots/kinds/nut.wav and says how loud each second is.
//   node tools/shot.mjs --port 5227 --query "only=soldiers,world,fx,audio&auto=1&manual=1&seed=7" --script tools/kinds/sound.mjs      BARE=1: the same seconds without it
import fs from 'node:fs'
import { stage } from './lib.mjs'
export default async (t) => {
  await stage(t); const sec = 17
  const r = await t.run(async ([sec, bare]) => {
    const g = window.__game, H = window.__h, V = g.THREE.Vector3, { createMixer } = await import('/src/audio/mixer.js'), { createWiring } = await import('/src/audio/events.js'), { order, render, loudness } = await import('/src/audio/library.js'), { createDsp } = await import('/src/audio/dsp.js')
    const sr = 48000, oc = new OfflineAudioContext(2, sr * sec, sr), M = createMixer(oc); M.offline = true; for (const [n, v] of order()) M.add(render(n, v))
    const W = createWiring(g); W.start(M); g.match.state = 'playing'; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6; g.events.emit('match:state', { state: 'playing' })
    const X = -24, Z = -2.5, o = { x: X, z: Z - 14, yaw: Math.PI, walk: 1 }, a = bare ? null : H.nut(6, o), log = {}, err = []; const emit = g.events.emit.bind(g.events); g.events.emit = (n, d) => { log[n] = (log[n] || 0) + 1; emit(n, d) }
    if (a) g.player.actor.team = a.team === 'red' ? 'blue' : 'red'
    H.cam([X + 0.5, 1.62, Z + 5], [X, 1.4, Z - 10], 70); let time = 0; const did = new Set(), once = (n, at, fn) => { if (!did.has(n) && time >= at) { did.add(n); fn() } }, W0 = () => g.player.actor
    const shoot = (y, dz = 0) => { const from = new V(X + 0.5, 1.55, Z + 5), to = new V(a.position.x, a.position.y + y, a.position.z + dz), d = to.sub(from).normalize(); g.combat.fire({ shooter: W0(), weaponId: 'ar', origin: from, dirs: [d], muzzle: from.clone() }) }
    const frame = () => {
      if (a) {
        once('stop', 5, () => { o.walk = 0; g.events.emit('crank:spin', { actor: a, on: true }); o.fire = true }); once('cool', 9, () => { o.fire = false; a.hot = 1; g.events.emit('crank:spin', { actor: a, on: false }); a.reloading = true; g.events.emit('reload', { actor: a, weaponId: 'crank', phase: 'start' }) })
        for (let i = 0; i < 6; i++) once('hit' + i, 10 + i * 0.12, () => shoot(1.3)); once('turn', 11.2, () => { a.yaw = 0 }); for (let i = 0; i < 4; i++) once('key' + i, 11.8 + i * 0.25, () => shoot(1.3, 0.42)); once('die', 13, () => { a.reloading = false; H.hurt(6, 5000) })
      }
      g.step(1 / 60, 1 / 60); W.update(1 / 60); time += 1 / 60
    }
    frame(); for (let i = 1; i < sec * 60 - 1; i++) oc.suspend(i / 60).then(() => { try { frame() } catch (e) { if (err.length < 3) err.push(String(e.stack || e).slice(0, 400)) } oc.resume() })
    const out = await oc.startRendering(), L = out.getChannelData(0), R = out.getChannelData(1), d = createDsp(sr), secs = []; let pk = 0, bad = 0; for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (!Number.isFinite(v)) bad++; if (v > pk) pk = v }
    for (let s = 0; s < sec; s++) secs.push(Math.round(loudness(d, [L.slice(s * sr, s * sr + sr), R.slice(s * sr, s * sr + sr)])))
    const pcm = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { pcm[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767 } let b = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode.apply(null, u.subarray(i, i + 32768))
    return { b64: btoa(b), info: { peak: +pk.toFixed(3), bad, loudestPerSecond: secs.join(' '), stats: M.stats, log: Object.fromEntries(Object.entries(log).filter(([k]) => /nut|crank|shot|foot|reload|damage|kill/.test(k))), err, loops: M.loops?.length } }
  }, [sec, !!process.env.BARE])
  const pcm = Buffer.from(r.b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  const f = `shots/kinds/${process.env.BARE ? 'bare' : 'nut'}.wav`; fs.writeFileSync(f, Buffer.concat([h, pcm])); console.log(f, JSON.stringify(r.info))
}
