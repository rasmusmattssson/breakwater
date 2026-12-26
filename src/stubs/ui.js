// Placeholder UI: plain text HUD, click to start, click to resume.
export default function createUI(ctx) {
  const el = document.createElement('div'); ctx.uiRoot.append(el)
  el.style.cssText = 'position:absolute;inset:0;padding:16px;white-space:pre;text-shadow:0 1px 2px #000'
  const dot = document.createElement('div'); dot.style.cssText = 'position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#fff;border-radius:2px'; ctx.uiRoot.append(dot)
  addEventListener('click', () => {
    if (ctx.input.virtual) return
    if (ctx.match.state === 'menu' || ctx.match.state === 'ended') { ctx.audio.unlock(); ctx.input.lock(); ctx.match.start({}) } else if (!ctx.input.active) ctx.input.lock()
  })
  ctx.events.on('input:unlock', () => { if (ctx.match.state === 'playing') ctx.paused = true })
  ctx.events.on('input:lock', () => { ctx.paused = false })
  return {
    update() {
      const m = ctx.match, a = ctx.player.actor, w = ctx.weapons.current
      el.textContent = m.state === 'menu' ? 'BREAKWATER (placeholder UI)\nClick to play' : ctx.paused ? 'Paused. Click to resume' :
        `${m.state} ${m.scores.blue} : ${m.scores.red}   ${Math.ceil(m.timeLeft)}s   ${Math.round(ctx.fps)} fps\nHealth ${Math.round(a.health)}   ${w.mag} / ${w.reserve}${w.reloading ? ' reloading' : ''}   K ${a.kills} D ${a.deaths}`
      dot.hidden = m.state === 'menu'
    },
  }
}
