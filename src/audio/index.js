import { createMixer } from './mixer.js'
import { createWiring } from './events.js'
import { order, steps, LANES } from './library.js'
import SoundWorker from './worker.js?worker&inline'       // inline: the built game is one single file

// Sound. Everything is computed: a worker makes the buffers while the game loads, playing them is then cheap.
// Nothing here runs before unlock(), and a sound that is not ready yet is simply skipped.
const UI = { 'ui.hover': 0, 'ui.click': 1, hitmarker: 3, headshot: 4, kill: 5, countdown: 4, 'countdown.last': 5, streak: 4, victory: 9, defeat: 9 }

export default function createAudio(ctx) {
  const ready = []; let mix = null, wiring = null, unlockedAt = -99, left = LANES, hidden = false, failed = 0, last = {}
  const take = (s) => { if (s.error) { failed++; console.warn('[audio]', s.name, s.error) } else if (mix) mix.add(s); else ready.push(s) }
  /** No worker: make them on this thread, a few milliseconds at a time. */
  function here(list) {
    let i = 0, job = null; const go = () => {
      const until = performance.now() + 8
      while (performance.now() < until) { if (i >= list.length) { left--; return } try { job ||= steps(...list[i]); const r = job.next(); if (r.done) { take(r.value); job = null; i++ } } catch (e) { take({ name: list[i][0], error: String(e) }); job = null; i++ } } setTimeout(go, 4) }
    go()
  }
  // workers side by side: one for all the short sounds, one for the menu music, one for the rest of the music
  for (let lane = 0; lane < LANES; lane++) {
    const list = order(lane), got = new Set()
    try {
      const w = new SoundWorker()
      w.onmessage = ({ data }) => { if (data.done) { left--; w.terminate() } else { got.add(`${data.name}#${data.v}`); take(data) } }
      w.onerror = (e) => { console.warn('[audio] worker stopped, continuing without it', e.message || ''); w.terminate(); here(list.filter(([n, v]) => !got.has(`${n}#${v}`))) }
      w.postMessage(list)
    } catch { here(list) }
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return
    mix = createMixer(new AC({ latencyHint: 'interactive' })); for (const s of ready) mix.add(s); ready.length = 0
    mix.volume.gain.value = level(); wiring.start(mix)
  }
  const level = () => (hidden ? 0 : Math.min(1, Math.max(0, ctx.settings.volume)) ** 1.7)
  const retune = () => { if (mix) mix.volume.gain.setTargetAtTime(level(), mix.ac.currentTime, 0.03) }
  ctx.events.on('settings', retune)
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; retune() })
  wiring = createWiring(ctx)

  const api = {
    /** Call from a click. Safe to call again and again. */
    unlock() {
      try { if (!mix) build(); if (mix && mix.ac.state !== 'running') { unlockedAt = performance.now(); mix.ac.resume?.().catch(() => {}) } } catch (e) { console.warn('[audio] no sound:', e.message) }
    },
    /** A sound of the interface: ui.hover ui.click hitmarker headshot kill streak countdown victory defeat. options: gain, rate. */
    play(name, options) {
      if (!mix || !(mix.ac.state === 'running' || performance.now() - unlockedAt < 400)) return
      if (name === 'countdown' && ctx.match?.countdown <= 1.02) name = 'countdown.last'
      const now = mix.ac.currentTime; if (now - (last[name] ?? -9) < 0.03) return; last[name] = now
      const o = mix.order(name, 'ui', UI[name] ?? 2); o.gain = options?.gain ?? 1; o.rate = (options?.rate ?? 1) * (name === 'hitmarker' ? 0.97 + Math.random() * 0.06 : 1)
      if (name === 'victory' || name === 'defeat') wiring.quiet(name)
      mix.play()
    },
    update(dt) { if (mix && mix.ac.state === 'running') wiring.update(dt) },
    get mixer() { return mix },
    stats: () => ({ unlocked: !!mix, state: mix?.ac.state, sounds: mix ? [...mix.sounds.values()].reduce((n, s) => n + s.length, 0) : ready.length, mb: mix ? +([...mix.sounds.values()].flat().reduce((n, s) => n + s.buffer.length * s.buffer.numberOfChannels * 4, 0) / 1e6).toFixed(1) : 0, loops: mix?.loops.size ?? 0, done: !left, failed, live: mix?.live() ?? 0, ...(mix?.stats || {}) }),
  }
  return api
}
