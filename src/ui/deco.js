// Places the painted pieces (draw.js) on the page and paints them again when the window changes.
// They never take the mouse, lie outside the layout, and stand still except for lights that change opacity.
import { h } from './dom.js'

export function createDeco() {
  const items = []
  let u = 0, timer = 0, size = -1
  function paint(i) {
    if (!i.dirty || !u) return
    i.dirty = false
    const d = Math.min(2, devicePixelRatio || 1), out = i.make(u * d), { base, lit = [] } = out.base ? out : { base: out }
    i.el.textContent = ''
    for (const [n, c] of [base, ...lit].entries()) { c.style.width = c.width / d + 'px'; c.style.height = c.height / d + 'px'; if (n) c.className = 'lit l' + n; i.el.append(c) }
    if (out.pad !== undefined) { i.el.style.setProperty('--tw', out.textW); i.el.style.setProperty('--th', out.up) } // lettering: the box is the word itself, the picture reaches beyond it
  }
  const deco = {
    /** make(s) paints for s pixels per u. x and y are the top left corner in u, inside `parent`. lazy: paint when first shown. */
    add(parent, cls, make, x = 0, y = 0, lazy = false) {
      const el = h(null, 'deco ' + cls); el.style.left = `calc(${x} * var(--u))`; el.style.top = `calc(${y} * var(--u))`
      parent.prepend(el)
      const i = { el, make, dirty: true, lazy }
      items.push(i); if (!lazy) paint(i)
      return { el, show() { paint(i) }, redo() { i.dirty = true; paint(i) } }
    },
    /** Dragging a window edge sends many sizes: paint once it rests. */
    resize(unit) {
      const width = innerWidth <= 1100 ? 0 : innerWidth <= 1420 ? 1 : 2 // the menu panel has three widths (style.js)
      const first = !u, same = unit === u && width === size
      u = unit; size = width
      if (same) return
      for (const i of items) i.dirty = true
      const all = () => { for (const i of items) if (!i.lazy || i.el.offsetParent) paint(i) }
      clearTimeout(timer); if (first) all(); else timer = setTimeout(all, 120)
    },
  }
  return deco
}
