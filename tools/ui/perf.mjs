// What the UI and the match cost per frame, in a busy match. Run it alone.
//   node tools/shot.mjs --port 5222 --query "only=ui,match&auto=1&manual=1" --script tools/ui/perf.mjs
export default async ({ run, step, set }) => {
  await step(1)
  const out = await run(async () => {
    const g = window.__game, P = g.player.actor
    const time = { ui: [], layout: [], match: [], mini: [], names: [] }
    const wrap = (o, k, into, flush) => { const f = o[k]; o[k] = (dt) => { const t = performance.now(); f.call(o, dt); const m = performance.now(); into.push(m - t); if (flush) { document.body.offsetHeight; flush.push(performance.now() - m) } } }
    wrap(g.ui, 'update', time.ui, time.layout); wrap(g.match, 'update', time.match)
    let writes = 0; const mo = new MutationObserver((l) => { writes += l.length }); mo.observe(document.querySelector('.ui'), { subtree: true, childList: true, characterData: true, attributes: true })
    P.protectedUntil = 1e9
    for (let i = 0; i < 1800; i++) { // 30 s of play: look around, shoot, UAV up half of the time
      P.yaw += 0.012; if (i % 400 === 0) g.input.set('fire', true); if (i % 400 === 60) g.input.set('fire', false); if (i === 900) g.match.uavUntil.blue = g.time.now + 15
      if (i === 5) P.protectedUntil = g.time.now + 1e9
      g.step(1 / 60); if (i % 60 === 0) await new Promise((r) => setTimeout(r))
    }
    await new Promise((r) => setTimeout(r, 50))
    const q = (a) => { a.sort((x, y) => x - y); return { mean: +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(3), p95: +a[Math.floor(a.length * 0.95)].toFixed(3), p99: +a[Math.floor(a.length * 0.99)].toFixed(3), max: +a[a.length - 1].toFixed(2) } }
    return { ui: q(time.ui), layout: q(time.layout), match: q(time.match), domWritesPerFrame: +(writes / 1800).toFixed(1), kills: g.match.scores }
  })
  for (const k in out) console.log(k, JSON.stringify(out[k]))
}
