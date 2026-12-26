// Runs a match in the real page and prints the same numbers as the Node simulation, plus errors and AI time.
//   node tools/shot.mjs --port 5185 --query "only=ai&auto=1&manual=1" --script tools/ai/browser.mjs
//   SECS=300 PLAYER=sim|park node tools/shot.mjs ...
export default async ({ run, page }) => {
  const secs = Number(process.env.SECS || 60), who = process.env.PLAYER || 'sim', errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await run(async ([who, diff]) => {
    const g = window.__game
    const { createStats } = await import('/tools/ai/stats.mjs'), { createSimPlayer } = await import('/tools/ai/simplayer.mjs')
    g.weaponData = (await import('/src/shared/weaponData.js')).WEAPONS
    g.match.start({ difficulty: diff }); g.match.scoreLimit = 1e6; g.match.timeLeft = 1e6
    const u = g.ai.update; g.ai.update = (dt) => { const t = performance.now(); u(dt); g.aiMs = performance.now() - t }
    const s = (window.__stats = createStats(g))
    const control = who === 'sim' ? createSimPlayer(g) : () => {}
    if (who !== 'sim') g.params.god = true
    const m = g.match.update; g.match.update = (d) => { m(d); control(d) }
    const c = g.combat.update; g.combat.update = (d) => { c(d); s.sample(d) }
    // where our frags were meant to land and where they went off
    window.__frag = []; g.ai.grenades.log = []
    g.events.on('explosion', ({ position, weaponId, attacker }) => { if (weaponId !== 'frag') return; const i = g.ai.grenades.log.findIndex((q) => q.owner === attacker); if (i >= 0) { const q = g.ai.grenades.log.splice(i, 1)[0]; window.__frag.push(Math.hypot(q.aim.x - position.x, q.aim.z - position.z)) } })
  }, [who, process.env.DIFF || 'regular'])
  for (let t = 0; t < secs; t += 10) await run(() => window.__game.step(10))
  const r = await run(() => { const g = window.__game, r = window.__stats.result(); r.frag = window.__frag.map((v) => +v.toFixed(1)); r.scores = g.match.scores; r.lanes = g.ai.stats; r.nodes = g.nav.nodes.length; return r })
  const me = r.per.find((p) => p.you), { per, trans, ...rest } = r
  console.log(JSON.stringify(rest))
  if (me) console.log('PLAYER', JSON.stringify(me))
  console.log('errors', errors.length, [...new Set(errors)].slice(0, 5).join('\n'))
}
