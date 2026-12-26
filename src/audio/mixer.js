// The mixing desk: a fixed set of voices, buses, one shared echo, and a limiter that nothing gets past.
//
//   voices 3D ─┬─► dull (low-pass: hurt, deafened, slow motion) ─► game ─► glue compressor ─┐
//   echo ──────┤                                                                            ├─► limiter ─► soft clip ─► volume ─► out
//   beds ──────┤              body (heartbeat, ringing) ────────► game        ui, music ────┘
//   score ─────┘ (music of the last minute: it goes quiet, dull and silent together with the fight)
//
// It takes any audio context, so the offline tests measure exactly what the game plays.
const PRE = 1.25                                                     // level in front of the limiter
const makeup = (threshold, ratio) => 10 ** (-0.6 * -threshold * (1 - 1 / ratio) / 20)   // browsers add gain after compression; take it back
export const POOL = { near: 14, wide: 28, flat: 14, ui: 8, body: 3 }   // near: head-related (costly, precise), wide: plain panning, flat: in your own hands, body: inside your head

export function createMixer(ac, out = ac.destination) {
  const G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g }
  const volume = G(1, out), clip = ac.createWaveShaper(), limiter = ac.createDynamicsCompressor(), glue = ac.createDynamicsCompressor()
  const N = 4097, curve = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 4, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.72 ? a : 0.72 + 0.26 * Math.tanh((a - 0.72) / 0.26)) }
  clip.curve = curve; clip.connect(volume); const intoClip = G(0.25 * makeup(-3, 20), clip)          // the curve covers -4..4
  const set = (c, t, r, k, a, e) => { c.threshold.value = t; c.ratio.value = r; c.knee.value = k; c.attack.value = a; c.release.value = e }
  set(limiter, -3, 20, 0, 0.001, 0.09); set(glue, -11, 2, 0, 0.004, 0.17); limiter.connect(intoClip)
  const master = G(PRE, limiter), afterGlue = G(makeup(-11, 2), master), game = G(1, glue); glue.connect(afterGlue)
  const dull = ac.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 20000; dull.Q.value = 0.4; dull.connect(game)
  const bus = { dull, body: G(1, game), ui: G(1.1, master), music: G(1, master), beds: G(1, dull), send: G(1), game }
  const room = ac.createBiquadFilter(); room.type = 'peaking'; room.frequency.value = 3200; room.Q.value = 0.6; room.gain.value = -8; room.connect(dull); bus.score = G(0, room)   // leaves a gap where footsteps live
  const echo = ac.createConvolver(); bus.send.connect(echo); echo.connect(G(0.9, dull))

  const sounds = new Map(), voices = [], loops = new Set(), stats = { played: 0, stolen: 0, dropped: 0, peak: 0, missing: 0 }
  for (const [kind, n] of Object.entries(POOL)) for (let i = 0; i < n; i++) {
    const v = { kind, src: null, until: 0, from: 0, score: -99, key: 0, level: 0, track: null, filter: ac.createBiquadFilter(), gain: G(0), send: null, pan: null }
    v.filter.type = 'lowpass'; v.filter.Q.value = 0.3; v.filter.connect(v.gain)
    if (kind === 'near' || kind === 'wide') {
      const p = v.pan = ac.createPanner(); p.panningModel = kind === 'near' ? 'HRTF' : 'equalpower'; p.distanceModel = 'exponential'; p.maxDistance = 1e4
      v.gain.connect(p); p.connect(dull); v.send = G(0, bus.send); v.gain.connect(v.send)
    } else if (kind === 'flat') { v.gain.connect(dull); v.send = G(0, bus.send); v.gain.connect(v.send) } else v.gain.connect(bus[kind])
    voices.push(v)
  }

  // ---- what to play: one shared order form, so that a shot does not create garbage ----
  const o = { name: '', kind: 'wide', x: 0, y: 0, z: 0, ref: 4, roll: 1, gain: 1, rate: 1, delay: 0, offset: 0, lp: 20000, prio: 1, send: 0, key: 0, bus: null, fade: 0 }
  const ear = { x: 0, y: 0, z: 0 }
  function order(name, kind = 'wide', prio = 1) { o.name = name; o.kind = kind; o.prio = prio; o.x = o.y = o.z = 0; o.ref = 4; o.roll = 1; o.gain = 1; o.rate = 1; o.delay = 0; o.offset = 0; o.lp = 20000; o.send = 0; o.key = 0; o.fade = 0; return o }
  function silence(v, now, time) {
    if (!v.src || v.until <= now) return
    const g = v.gain.gain; if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now); else { g.cancelScheduledValues(now); g.setValueAtTime(v.level, now) }
    g.linearRampToValueAtTime(0, now + time); try { v.src.stop(now + time + 0.002) } catch { /* already over */ } v.until = Math.min(v.until, now + time + 0.002)
  }
  function pick(kind, score, now) {
    let worst = null, low = score
    for (const v of voices) { if (v.kind !== kind) continue; if (v.until <= now) return v; const s = v.score - 1.5 * Math.max(0, now - v.from) / Math.max(0.05, v.until - v.from); if (s < low) { low = s; worst = v } }
    return worst
  }
  function play() {
    if (!Number.isFinite(o.gain + o.rate + o.delay + o.lp + o.x + o.y + o.z)) { stats.dropped++; return null }   // a bad number here would throw and stop the frame
    const list = sounds.get(o.name); if (!list || !list.length) { stats.missing++; return null }
    const now = ac.currentTime, flat = o.kind !== 'near' && o.kind !== 'wide'; let far = 1
    if (!flat) { const d = Math.hypot(o.x - ear.x, o.y - ear.y, o.z - ear.z); far = d > o.ref ? (d / o.ref) ** -o.roll : 1 }
    let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === list.last) i = (i + 1) % list.length; list.last = i
    const s = list[i], level = s.gain * o.gain, heard = level * s.loud * far
    if (heard < 0.0004) { stats.dropped++; return null }                                                // about 68 dB down: nobody would notice
    const score = o.prio + Math.log10(heard) * 0.8
    let v = pick(o.kind, score, now); if (!v && o.kind === 'near') v = pick('wide', score, now)
    if (!v) { stats.dropped++; return null }
    let t = now
    if (v.until > now) { silence(v, now, 0.005); t = now + 0.008; stats.stolen++ }
    const at = Math.max(t, now + o.delay), src = ac.createBufferSource(); src.buffer = s.buffer; src.playbackRate.value = o.rate; src.connect(v.filter)
    const g = v.gain.gain; if (t === now) g.cancelScheduledValues(0);
    if (o.fade) { g.setValueAtTime(0, t); g.setValueAtTime(0, at); g.linearRampToValueAtTime(level, at + o.fade) } else g.setValueAtTime(level, t)
    v.filter.frequency.setValueAtTime(Math.min(20000, Math.max(120, o.lp)), t); if (v.send) v.send.gain.setValueAtTime(flat ? o.send : o.send * far ** 0.55, t)
    if (v.pan) { const p = v.pan; p.refDistance = o.ref; p.rolloffFactor = o.roll; p.positionX.setValueAtTime(o.x, t); p.positionY.setValueAtTime(o.y, t); p.positionZ.setValueAtTime(o.z, t) }
    src.start(at, o.offset); v.src = src; v.from = at; v.until = at + (s.buffer.duration - o.offset) / o.rate; v.score = score; v.key = o.key; v.level = level; v.track = null; v.name = o.name
    stats.played++; const n = live(); if (n > stats.peak) stats.peak = n
    return v
  }
  const live = () => { const t = ac.currentTime; let n = 0; for (const v of voices) if (v.until > t) n++; return n }

  return {
    ac, bus, dull, volume, voices, loops, stats, ear, sounds, order, play, live,
    add({ name, rate, ch, gain, v = 0, loud }) {
      const buffer = new AudioBuffer({ length: ch[0].length, numberOfChannels: ch.length, sampleRate: rate }); ch.forEach((c, i) => buffer.copyToChannel(c, i))
      if (name === 'port') { echo.buffer = buffer; return }
      if (!sounds.has(name)) sounds.set(name, Object.assign([], { last: -1 })); sounds.get(name).push({ buffer, gain, loud })
    },
    /** Fade out what carries this key (a gun's old tail when it fires again). */
    choke(key, time = 0.1) { const now = ac.currentTime; for (const v of voices) if (v.key === key && v.until > now) silence(v, now, time) },
    /** An endless sound with its own gain; place = true gives it a position. from: where to begin (seconds), otherwise anywhere; at: when. */
    loop(name, to, { place = false, ref = 6, roll = 1, from = null, at = 0 } = {}) {
      const s = sounds.get(name)?.[0]; if (!s) return null
      const src = ac.createBufferSource(), g = G(0); src.buffer = s.buffer; src.loop = true; src.connect(g); let pan = null
      if (place) { pan = ac.createPanner(); pan.panningModel = 'equalpower'; pan.distanceModel = 'exponential'; pan.refDistance = ref; pan.rolloffFactor = roll; g.connect(pan); pan.connect(to) } else g.connect(to)
      src.start(Math.max(at, ac.currentTime), from === null ? Math.random() * s.buffer.duration : from % s.buffer.duration); let last = -1; loops.add(src)
      return { pan, level(v, time = 0.4) { if (Math.abs(v - last) < 0.004) return; last = v; g.gain.setTargetAtTime(v * s.gain, ac.currentTime, time / 3) }, stop(time = 1) { g.gain.setTargetAtTime(0, ac.currentTime, time / 4); src.stop(ac.currentTime + time * 1.5); src.onended = () => { loops.delete(src); g.disconnect(); pan?.disconnect() } } }
    },
    listen(p, fx, fy, fz, ux, uy, uz) {
      if (!Number.isFinite(p.x + p.y + p.z + fx + fy + fz + ux + uy + uz)) return
      const L = ac.listener; ear.x = p.x; ear.y = p.y; ear.z = p.z
      if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = ux; L.upY.value = uy; L.upZ.value = uz }
      else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, ux, uy, uz) }
    },
  }
}
