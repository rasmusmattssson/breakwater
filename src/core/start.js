import { lettering, FONT } from '../ui/draw.js'

// The start screen: the game's name while everything loads, then "Press any key". That press is also what allows the browser to play
// sound, so the film starts with its music. When the film is over or skipped, the lobby opens.
const CSS = `
.start{--u:min(100vw/1600,100vh/900);position:fixed;inset:0;z-index:20;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none;color:#f8edd0;font-family:${FONT};font-stretch:condensed}
.start .night{position:absolute;inset:0;background:radial-gradient(ellipse 80% 70% at 50% 108%,#5b4a6d,#26345f 45%,#0d1730);transition:opacity 1.1s}
.start .shade{position:absolute;inset:0;background:radial-gradient(ellipse 62% 52% at 50% 50%,rgba(7,13,30,.72),rgba(7,13,30,.38) 60%,rgba(7,13,30,.5))}
.start .black{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .22s}
.start .mid{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center}
.start .logo{position:relative}.start .logo canvas{position:absolute}
.start p{margin:calc(26*var(--u)) 0 0;font:italic 400 calc(27*var(--u))/1.3 "Baskerville","Hoefler Text","Palatino Linotype",Georgia,serif;text-shadow:0 1px 3px rgba(5,11,26,.9)}
.start .say{margin-top:calc(96*var(--u));font-size:calc(31*var(--u));font-weight:800;letter-spacing:.06em;color:#fff;text-shadow:0 1px 3px rgba(5,11,26,.95),0 0 calc(14*var(--u)) rgba(5,11,26,.9)}
.start .bar{margin-top:calc(20*var(--u));width:calc(250*var(--u));height:calc(8*var(--u));border-radius:9px;overflow:hidden;box-shadow:0 0 calc(10*var(--u)) rgba(5,11,26,.6)}
.start .bar i{display:block;width:200%;height:100%;background:repeating-linear-gradient(-58deg,#fbf6ea 0 calc(7*var(--u)),#c8323c calc(7*var(--u)) calc(14*var(--u)));animation:start-bar 14s linear infinite}
.start.ready .night{opacity:0}.start.ready .bar{visibility:hidden}.start.ready .say{animation:start-say 1.9s ease-in-out infinite}
.start.dark .black{opacity:1}
@keyframes start-bar{to{transform:translateX(-50%)}}@keyframes start-say{50%{opacity:.42}}
body.starting #ui{visibility:hidden}
body.film,body.film *{cursor:none!important}`
const NOT = ['Escape', 'Tab', 'CapsLock', 'MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'ShiftLeft', 'ShiftRight'] // these do not let the browser play sound
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export function createStart() {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style)
  const el = document.createElement('div'); el.className = 'start'
  el.innerHTML = '<div class="night"></div><div class="shade"></div><div class="mid"><div class="logo" role="heading" aria-level="1" aria-label="Breakwater"></div><p>Not so silent night</p><div class="say" role="status">Loading</div><div class="bar"><i></i></div></div><div class="black"></div>'
  document.body.append(el); document.body.classList.add('starting')
  const logo = el.querySelector('.logo'), say = el.querySelector('.say')
  function paint() {
    const u = Math.min(innerWidth / 1600, innerHeight / 900), d = Math.min(2, devicePixelRatio || 1), t = lettering('Breakwater', u * d, { face: 'ivory', maxW: 820, size: 176, depth: 14 })
    logo.textContent = ''; logo.style.width = t.textW * u + 'px'; logo.style.height = t.up * u + 'px'
    for (const c of [t.base, ...(t.lit || [])]) { c.style.width = c.width / d + 'px'; c.style.height = c.height / d + 'px'; c.style.left = c.style.top = -t.pad * u + 'px'; logo.append(c) }
  }
  paint(); addEventListener('resize', paint)
  const start = {
    /** Called when the game is loaded. Resolves when the lobby is open. */
    async run(ctx, film) {
      if (film && ctx.intro.available) {
        say.textContent = 'Press any key'; el.classList.add('ready')
        await new Promise((go) => {
          const press = (e) => { if (e.repeat || e.metaKey || NOT.includes(e.code)) return; e.preventDefault(); e.stopPropagation(); removeEventListener('keydown', press, true); removeEventListener('pointerdown', press, true); ctx.audio.unlock(); go() }
          addEventListener('keydown', press, true); addEventListener('pointerdown', press, true)
        })
        try {
          let there = false; ctx.pictures.first.then(() => { there = true }); await wait(0)
          if (!ctx.intro.film?.built || !there) { el.classList.remove('ready'); say.textContent = 'Loading the film'; await Promise.all([ctx.pictures.first, ctx.intro.prepare?.()]) }
          el.classList.add('dark'); await wait(230)
          const over = ctx.intro.play(); el.hidden = true; await over
        } catch (e) { console.error('[start]', e) }
      }
      start.remove(); ctx.ui.lobby?.()
    },
    /** "Play" before everything is ready (somebody who skips the film and hurries through the lobby): the bar stays up until it is, then the match begins. */
    async rest(ctx) {
      if (!el.isConnected) { document.body.append(el); document.body.classList.add('starting'); paint(); addEventListener('resize', paint) }
      el.hidden = false; el.classList.remove('ready', 'dark'); say.textContent = 'Loading'; ctx.resting = true
      try { await ctx.pictures.all(); await ctx.rehearsed } finally { ctx.resting = false; start.remove() }
    },
    remove() { removeEventListener('resize', paint); el.remove(); document.body.classList.remove('starting') },
  }
  return start
}
