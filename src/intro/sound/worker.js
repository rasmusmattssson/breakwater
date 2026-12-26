import { track } from './track.js'
// Makes the soundtrack away from the main thread and hands it over second by second.
self.onmessage = () => { try { for (const p of track(48000)) self.postMessage(p, [p.l.buffer, p.r.buffer]); self.postMessage({ done: true }) } catch (e) { self.postMessage({ error: String(e?.stack || e) }) } }
