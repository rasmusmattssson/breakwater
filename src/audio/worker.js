import { render } from './library.js'
// Makes sounds away from the main thread and hands them over one at a time.
self.onmessage = ({ data: list }) => {
  for (const [name, v] of list) { try { const s = render(name, v); self.postMessage(s, s.ch.map((c) => c.buffer)) } catch (e) { self.postMessage({ name, v, error: String(e?.stack || e) }) } }
  self.postMessage({ done: true })
}
