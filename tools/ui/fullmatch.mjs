// A whole match with fighting bots, checked against the events.  END=win|loss|draw|time  [LIMIT=50]
//   END=win node tools/shot.mjs --port 5222 --query "only=ui,match&manual=1" --script tools/ui/fullmatch.mjs
const END = process.env.END || 'loss', LIMIT = Number(process.env.LIMIT || 50)
export default async ({ page, run, step }) => {
  let bad = 0
  page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('ERROR IN PAGE', m.text()) } })
  const ok = (name, v, extra = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', name, extra) }
  const nodes = await run(() => document.querySelectorAll('*').length)
  await run(({ END, LIMIT }) => {
    const g = window.__game, L = window.L = { k: new Map(), d: new Map(), as: new Map(), pts: new Map(), team: { blue: 0, red: 0 }, best: new Map(), run: new Map(), uav: 0, words: {}, over: false, respawn: [] }
    const add = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v)
    g.events.on('kill', (e) => { if (L.over) return; if (L.last) L.over = true; // the match ends inside its deciding kill, which still counts
      add(L.d, e.victim); L.run.set(e.victim, 0); if (e.attacker) { add(L.k, e.attacker); L.team[e.attacker.team]++; if (e.attacker.alive) { add(L.run, e.attacker); L.best.set(e.attacker, Math.max(L.best.get(e.attacker) || 0, L.run.get(e.attacker))) } } e.assists.forEach((a) => add(L.as, a)) })
    for (const n of ['match:points', 'match:medal']) g.events.on(n, (e) => add(L.pts, e.actor, e.points))
    g.events.on('spawn', ({ actor }) => { if (actor.diedAt > 0) L.respawn.push(g.time.now - actor.diedAt) }); g.events.on('announce', (a) => { L.words[a.text] = (L.words[a.text] || 0) + 1 }); g.events.on('streak:used', () => L.uav++)
    g.events.on('match:state', ({ state }) => { if (state === 'ended') { if (g.match.endReason === 'score') L.last = true; else L.over = true } })
    g.match.start({ mode: 'tdm', difficulty: 'regular', scoreLimit: END === 'time' || END === 'draw' ? 500 : LIMIT, timeLimit: END === 'time' || END === 'draw' ? 150 : 1500 })
    // tilt the fight one way; combat reads damageScale at every hit
    if (END !== 'draw') for (const a of g.actors.list) if (a.isBot) a.damageScale = (a.team === 'blue') === (END === 'win') ? 1.4 : 0.35
  }, { END, LIMIT })
  let t = 0
  const state = () => run(() => { const m = window.__game.match; return { s: m.state, left: m.timeLeft } })
  for (let s = await state(); s.s !== 'ended' && t < 1600; s = await state()) {
    if (END === 'draw' && s.left < 12 && s.left > 1) { // level the score with real kills in the last seconds
      await run(() => { const g = window.__game, m = g.match; g.ai.update = () => {}; for (const p of g.actors.list) p.velocity.set(0, 0, 0); for (let i = 0; i < 80 && m.scores.blue !== m.scores.red; i++) { const low = m.scores.blue < m.scores.red ? 'blue' : 'red', by = g.actors.list.find((a) => a.team === low), v = g.actors.list.find((a) => a.team !== low && a.alive); if (!v) return; v.protectedUntil = 0; g.combat.damage(v, 500, { attacker: by, weaponId: 'ar', distance: 9 }) } })
      await step(1); t++
    } else { const n = END === 'draw' ? Math.min(20, Math.max(1, s.left - 11)) : 20; await step(n); t += n }
  }
  await step(4)
  const r = await run(() => {
    const g = window.__game, m = g.match, L = window.L, of = (id) => g.actors.list.find((a) => a.id === id)
    return { state: m.state, winner: m.winner, reason: m.endReason, scores: m.scores, left: +m.timeLeft.toFixed(1), word: document.querySelector('.end .word').textContent, screen: g.ui.screen, uav: L.uav, words: L.words,
      agree: m.finalTable.every((r) => { const a = of(r.id); return r.kills === (L.k.get(a) || 0) && r.deaths === (L.d.get(a) || 0) && r.assists === (L.as.get(a) || 0) && r.score === (L.pts.get(a) || 0) && r.bestStreak === (L.best.get(a) || 0) }), teams: m.scores.blue === L.team.blue && m.scores.red === L.team.red,
      sum: m.finalTable.reduce((s, r) => s + r.kills, 0), rows: document.querySelectorAll('.end tbody tr').length, wait: [Math.min(...L.respawn).toFixed(2), Math.max(...L.respawn).toFixed(2)], nodes: document.querySelectorAll('*').length, top: m.finalTable[0], medals: [...L.pts.values()].reduce((a, b) => a + b, 0) }
  })
  const want = { win: ['blue', 'score', 'Victory'], loss: ['red', 'score', 'Defeat'], draw: [null, 'time', 'Draw'], time: ['red', 'time', 'Defeat'] }[END]
  ok(`${END}: ends as it should`, r.state === 'ended' && r.winner === want[0] && r.reason === want[1] && r.word === want[2] && r.screen === 'end', JSON.stringify({ scores: r.scores, winner: r.winner, reason: r.reason, word: r.word, simulated: Math.round(t) + ' s' }))
  ok('table, best streaks and team scores agree with the events', r.agree && r.teams && r.sum === r.scores.blue + r.scores.red, `${r.sum} kills`)
  ok('respawns after 3 to 4 s', +r.wait[0] >= 2.99 && +r.wait[1] <= 4.1, r.wait.join(' to '))
  ok('end table has 16 rows, page does not grow', r.rows === 16 && r.nodes < nodes + 1200, `${nodes} to ${r.nodes} elements`)
  console.log('INFO', JSON.stringify({ uavs: r.uav, announced: r.words, best: r.top.name + ' ' + r.top.kills + '/' + r.top.deaths }))
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
