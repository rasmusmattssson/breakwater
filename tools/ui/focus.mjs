// Shows the keyboard focus on every kind of control, and the longest lines on the lightest background. The player has no mouse.
//   WHITE=1 node tools/shot.mjs --port 5222 --query "manual=1&intro=0" --script tools/ui/focus.mjs
export default async ({ page, run, step, shot }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  const pic = async (n) => { await new Promise((r) => setTimeout(r, 250)); await shot('xmas/ui/' + n) }
  const what = () => run(() => { const e = document.activeElement, s = getComputedStyle(e); return { tag: e.tagName, t: (e.getAttribute('aria-label') || e.textContent || e.type || e.tagName).trim().slice(0, 40), cls: e.className, ring: e.matches(':focus-visible') && (s.outlineStyle !== 'none' || s.boxShadow !== 'none') } })
  const walk = async (name, stops) => { // Tab through a page, look at the ring everywhere
    const seen = []; await run(() => { window.__game.input.virtual = false; document.activeElement?.blur() }) // simulated controls would swallow Tab
    for (let i = 0; i < stops; i++) { await page.keyboard.press('Tab'); const w = await what(); seen.push(w); if (process.env.V) console.log(name, JSON.stringify(w)) }
    const real = seen.filter((w) => w.tag === 'BUTTON' || w.tag === 'INPUT') // the page itself is a stop too, when Tab goes round
    ok(`${name}: every stop shows the focus`, real.length > 1 && real.every((w) => w.ring), [...new Set(real.map((w) => w.t + (w.ring ? '' : ' (NO RING)')))].join(' | '))
    await run(() => { window.__game.input.virtual = true })
  }
  const focus = async (sel) => { await page.keyboard.press('Tab'); await run((s) => { const l = [...document.querySelectorAll(s)].filter((e) => e.offsetParent); l[0].focus() }, sel); return what() }
  await step(1); await walk('match page', 18)
  for (const [n, s] of [['play', '.go'], ['gold', '.panel button.on, .panel [aria-pressed=true], .panel [aria-checked=true]'], ['tag', '.carry']]) { const w = await focus(s); ok(`focus on ${n}`, w.ring, w.t); await pic('focus-' + n) }
  for (const [t, s] of [['Class', '.panel .card, .panel .cls, .panel button'], ['Settings', '.set input']]) { await run((t) => [...document.querySelectorAll('.nav button')].find((b) => b.textContent === t).click(), t); await step(0.2); await walk(t, 16); const w = await focus(s); ok(`focus on ${t}`, w.ring, w.t); await pic('focus-' + t.toLowerCase()) }
  // the longest lines
  if (process.env.WHITE) await run(() => { document.getElementById('game').style.visibility = 'hidden'; document.body.style.background = '#f4f8fe' })
  await run(() => { window.__game.match.start({ difficulty: 'regular' }) }); await step(3.4); await run(() => { window.__game.ai.update = () => {} })
  for (const id of ['multi', 'comeback', 'revenge']) {
    await run((id) => import('/src/match/medals.js').then(({ MEDALS }) => { const g = window.__game, m = MEDALS[id]; g.events.emit('match:medal', { actor: g.player.actor, medal: id, name: m.name, text: m.text, points: m.points }); g.events.emit('announce', { text: 'The North Pole Guard took the lead', tone: 'good' }) }), id)
    await step(0.7); await pic('long-' + id); await step(4)
  }
  await run(() => { const g = window.__game; g.match.scores.blue = 9; g.match.timeLeft = 0.01 }); await step(7); await walk('end sheet', 4); const w = await focus('.end button'); ok('focus on the end sheet', w.ring, w.t); await pic('focus-end')
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
