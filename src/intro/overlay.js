import { START, LENGTH, at } from './timing.js'

// Title, subtitle and the skip hint. Everything follows the film's clock, so a stepped export shows the same as the live film.
const CSS = `
.film-over{position:fixed;z-index:6;pointer-events:none;color:#fff;font-family:"Avenir Next Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif;font-stretch:condensed;overflow:hidden}
.film-over .t{position:absolute;left:0;right:0;top:50%;text-align:center;will-change:transform,opacity}
.film-over h1{margin:0;font-weight:800;font-size:15.2em;line-height:.86;letter-spacing:.045em;text-indent:.045em;text-transform:uppercase;color:#fff;text-shadow:0 0 .5em rgba(255,150,60,.35),0 .03em .12em rgba(0,0,0,.55)}
.film-over h1.g{position:absolute;left:0;right:0;top:0;color:#fff6e4;text-shadow:0 0 .10em #fff,0 0 .28em rgba(255,190,110,.9);filter:blur(.035em);will-change:opacity}
.film-over .s{will-change:opacity;display:flex;align-items:center;justify-content:center;gap:1.1em;margin-top:1.15em;font-weight:700;font-size:2.7em;letter-spacing:.42em;text-transform:uppercase;text-shadow:0 0 .18em rgba(0,0,0,.9),0 .05em .5em rgba(0,0,0,.9);position:relative}
.film-over .s::before{content:'';position:absolute;z-index:-1;inset:-1.1em 12%;background:radial-gradient(closest-side,rgba(6,8,18,.72),rgba(6,8,18,.45) 55%,transparent)}
.film-over .s i{display:block;height:.3em;width:6.2em;border-radius:.15em;background:repeating-linear-gradient(-55deg,#d3202c 0 .32em,#fff .32em .64em);box-shadow:0 0 .6em rgba(0,0,0,.5)}
.film-over .k{position:absolute;right:2.4em;bottom:1.7em;font-weight:600;font-size:1.45em;letter-spacing:.08em;color:rgba(255,255,255,.62);text-shadow:0 0 .4em #000}`
export function createOverlay() {
  const el = document.createElement('div'); el.className = 'film-over'
  el.innerHTML = '<div class="t"><h1></h1><h1 class="g" aria-hidden="true"></h1><div class="s"><i></i><span></span><i></i></div></div><div class="k">Any key to skip</div>'
  for (const h of el.querySelectorAll('h1')) h.textContent = 'Breakwater'; el.querySelector('span').textContent = 'Not so silent night'
  const style = document.createElement('style'); style.textContent = CSS
  const box = el.querySelector('.t'), glow = el.querySelector('.g'), sub = el.querySelector('.s'), key = el.querySelector('.k'), bars = el.querySelectorAll('i'), cl = (x) => Math.min(1, Math.max(0, x)), sm = (x) => { x = cl(x); return x * x * (3 - 2 * x) }
  let last = '', open = false; const FAINT = 0.002
  return {
    open() { open = true; document.head.append(style); document.body.append(el); last = '' },
    close() { open = false; el.remove(); style.remove() },
    /** Draws the lettering once, too faint to see: the first time costs the browser up to half a second. */
    async warm() { if (el.isConnected) return; const w = innerWidth; document.head.append(style); Object.assign(el.style, { left: 0, top: 0, width: w + 'px', height: innerHeight + 'px', fontSize: w / 160 + 'px' }); last = ''; box.style.opacity = FAINT; glow.style.opacity = sub.style.opacity = 1; key.style.opacity = 0; document.body.append(el); for (let i = 0; i < 6; i++) await new Promise((r) => { const n = setTimeout(r, 300); requestAnimationFrame(() => { clearTimeout(n); r() }) }); if (!open) { el.remove(); style.remove() } },
    /** t: film time, r: the picture's rectangle in the window. */
    update(t, r, skippable = true) {
      const k = `${r.x},${r.y},${r.w},${r.h}`; if (k !== last) { last = k; Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', fontSize: r.w / 160 + 'px' }) }
      const a = t - at('title'), end = 1 - sm((t - (LENGTH - 0.22)) / 0.2); if (a < 0) { box.style.opacity = FAINT; box.style.transform = 'translateY(-54%) scale(1.16)'; glow.style.opacity = 1; sub.style.opacity = 0.02 } // kept ready all along
      if (a >= 0) { const hit = a < 0.09 ? 1 : Math.exp(-(a - 0.09) * 7); box.style.opacity = Math.min(1, a / 0.05) * end; box.style.transform = `translateY(-54%) scale(${1 + hit * 0.16 + a * 0.012})`; glow.style.opacity = hit > 0.01 ? hit : 0; const s = sm((a - 0.5) / 0.45); sub.style.opacity = s; for (const b of bars) b.style.transform = `scaleX(${s})` }
      key.style.opacity = !skippable ? 0 : sm((t - 1.2) / 0.6) * (1 - sm((t - 5.5) / 0.8))
    },
  }
}
