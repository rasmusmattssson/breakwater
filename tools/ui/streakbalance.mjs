// How many kills does a broadside give against bots that fight and move? 10 salvos per run, one every 22 s.
export default async ({ run, step }) => {
  await run(() => { const g = window.__game; g.match.start({ mode: 'tdm', scoreLimit: 9999, timeLimit: 9999, difficulty: 'regular' }); window.S = []; window.cur = null; g.events.on('kill', (k) => { if (window.cur && k.attacker?.isPlayer && k.weaponId === 'airstrike') window.cur.kills++; if (window.cur && k.victim.isPlayer && !k.attacker) window.cur.self++ }) })
  await step(8)
  for (let i = 0; i < 10; i++) {
    await run(() => { const g = window.__game; g.player.actor.protectedUntil = Infinity; window.S.push(window.cur = { kills: 0, self: 0 }); if (!g.player.actor.alive) g.actors.spawn(g.player.actor, g.world.spawns.blue[0]); g.match.streaks[2].ready = true; g.input.set('streak3', true) })
    await step(0.1); await run(() => window.__game.input.set('streak3', false)); await step(16); await run(() => { window.cur = null }); await step(6)
  }
  console.log('KILLS', await run(() => JSON.stringify(window.S.map((s) => s.kills)) + ' self ' + window.S.reduce((a, s) => a + s.self, 0)))
}
