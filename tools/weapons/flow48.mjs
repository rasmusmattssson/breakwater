// The menu and match flow of tools/ui/flow.mjs with the sound held at 48,000 a second, the rate the game's echo is made for:
// on a computer whose sound output runs at 44,100 the echo is refused and the frame then crashes in src/audio/events.js.
import flow from '../ui/flow.mjs'
export default async (t) => {
  await t.page.evaluate(() => { const A = window.AudioContext; window.AudioContext = class extends A { constructor(o) { super({ ...o, sampleRate: 48000 }) } } })
  return flow(t)
}
