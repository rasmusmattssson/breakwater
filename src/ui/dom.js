// Small DOM helpers. The setters remember the last value, so calling them every frame costs nothing.
export function h(parent, cls = '', html = '', tag = 'div') {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (html) e.innerHTML = html
  parent?.append(e)
  return e
}
const memo = new WeakMap()
function changed(el, key, v) {
  let m = memo.get(el)
  if (!m) memo.set(el, (m = Object.create(null)))
  if (m[key] === v) return false
  m[key] = v
  return true
}
export const setText = (el, v) => { if (changed(el, 'text', v)) el.textContent = v }
export const setHTML = (el, v) => { if (changed(el, 'html', v)) el.innerHTML = v }
export const setOn = (el, cls, on) => { if (changed(el, cls, !!on)) el.classList.toggle(cls, !!on) }
export const setStyle = (el, prop, v) => { if (changed(el, prop, v)) el.style.setProperty(prop, v) }
export const show = (el, on) => setOn(el, 'off', !on)
/** How full a bar is, 0..1. The filling slides, so stripes on it keep their shape. */
export const bar = (el, p) => setStyle(el, 'transform', `translateX(${((Math.min(1, Math.max(0, p)) - 1) * 100).toFixed(1)}%)`)
export const clock = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/** Animations run on the game's own clock, so they pause with it and look the same in every test picture. */
export function createTweens() {
  const live = new Map()
  return {
    run(key, dur, draw, done) { live.set(key, { t: 0, dur, draw, done }); draw(0) },
    stop(key) { live.delete(key) },
    has: (key) => live.has(key),
    clear() { live.clear() },
    update(dt) {
      for (const [k, x] of live) {
        x.t += dt
        const p = Math.min(1, x.t / x.dur)
        x.draw(p)
        if (p >= 1 && live.get(k) === x) { live.delete(k); x.done?.() }
      }
    },
  }
}
/** Quick rise, long hold, soft end. */
export const envelope = (p, rise = 0.08, fall = 0.25) => p < rise ? p / rise : p > 1 - fall ? (1 - p) / fall : 1
export const easeOut = (p) => 1 - (1 - p) ** 3
