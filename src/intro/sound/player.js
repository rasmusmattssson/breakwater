import TrackWorker from './worker.js?worker&inline'        // inline: the built game is one single file
import { LENGTH } from '../timing.js'
import { TOTAL } from './track.js'

// Plays the finished soundtrack beside the film. Once it runs, the sound leads and the picture follows its clock (index.js), because a skipped picture is hardly seen
// but a hiccup in the music is heard at once. Only after a long stop (a hidden tab) does the sound jump back to the picture.
export function createSound(ctx) {
  const RATE = 48000, N = Math.ceil(TOTAL * RATE); let l = null, r = null, ready = 0, worker = null, dead = false, whole = null
  let live = null // { ac, gain, nodes, t0: context time of film time 0, upto }
  /** Starts the work, once. */
  function make() {
    if (worker || dead || ready >= N) return; l = new Float32Array(N); r = new Float32Array(N)
    try { worker = new TrackWorker(); worker.onmessage = ({ data: p }) => { if (p.done || p.error) { if (p.error) { dead = true; console.warn('[intro] sound', p.error) } worker.terminate(); worker = null; return } const o = Math.round(p.from * RATE); l.set(p.l, o); r.set(p.r, o); ready = o + p.l.length }; worker.onerror = (e) => { dead = true; console.warn('[intro] no sound', e.message || ''); worker?.terminate(); worker = null }; worker.postMessage(0) } catch { dead = true }
  }
  const slice = (ac, a, b) => { const buf = ac.createBuffer(2, b - a, RATE); buf.copyToChannel(l.subarray(a, b), 0); buf.copyToChannel(r.subarray(a, b), 1); return buf }
  /** Plays what is ready from sample `a` on; the rest follows as it arrives. */
  function feed() {
    const { ac, gain, t0 } = live; if (ready <= live.upto || (ready < N && ready - live.upto < RATE)) return
    let buf, off = 0; const a = live.upto; if (ready >= N) { whole ||= slice(ac, 0, N); buf = whole; off = a / RATE } else buf = slice(ac, a, ready)
    const s = ac.createBufferSource(); s.buffer = buf; s.connect(gain); const when = t0 + a / RATE, late = Math.max(0, ac.currentTime + 0.005 - when); if (off + late < buf.duration) { s.start(when + late, off + late); live.nodes.push(s) } live.upto = ready
  }
  const quiet = () => { for (const s of live.nodes) { try { s.stop() } catch { /* not started */ } s.disconnect() } live.nodes.length = 0 }
  const hush = () => { if (live && document.hidden) { quiet(); live.t0 = -1e6 } } // nobody watches: silence until the picture moves again
  const lag = (ac) => Math.min(0.4, ac.outputLatency || 0)                      // wireless headphones are late; the picture waits for them
  function begin(time) {
    const m = ctx.audio.mixer; if (!m || dead || !l) return; const ac = m.ac; if (ac.state !== 'running') return
    if (!live) { const gain = ac.createGain(); gain.gain.value = 0.92; gain.connect(m.volume); live = { ac, m, gain, nodes: [], t0: 0, upto: 0 }; document.addEventListener('visibilitychange', hush); for (const b of ['beds']) m.bus[b]?.gain.setTargetAtTime(0, ac.currentTime, 0.08) }
    quiet(); live.t0 = ac.currentTime + 0.03 - time - lag(ac); live.upto = Math.min(ready, Math.max(0, Math.round((time - 0.01) * RATE))); feed()
  }
  return {
    make, get ready() { return ready / N }, get live() { return !!live }, 
    /** The moment of the film that is being heard now, or null while there is no sound. */
    get time() { return live && live.upto > 0 ? live.ac.currentTime - live.t0 - lag(live.ac) : null },
    /** Called every frame with the film's time. */
    update(time) { if (!live) { if (time < LENGTH - 1) begin(time); return } if (Math.abs(this.time - time) > 0.8 && time < LENGTH - 0.5) begin(time); else feed() },
    /** ring: let the last chord die away; otherwise a quick fade. */
    stop(ring = false) {
      if (!live) return; const { ac, m, gain, nodes } = live, t = ac.currentTime, end = ring ? 1.8 : 0.3; live = null; document.removeEventListener('visibilitychange', hush)
      gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + end); m.bus.beds?.gain.setTargetAtTime(1, t + end * 0.5, 0.3)
      setTimeout(() => { for (const s of nodes) { try { s.stop() } catch { /* over already */ } s.disconnect() } gain.disconnect(); whole = null }, end * 1000 + 80)
    },
  }
}
