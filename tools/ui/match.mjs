// Match rules without the UI. Kills go through combat.damage, and every number is checked against the events.
//   node tools/shot.mjs --port 5222 --query "only=match&manual=1" --script tools/ui/match.mjs
export default async ({ page, run, step, set }) => {
  let bad = 0
  page.on('console', (m) => { if (m.type() === 'error') bad++ })
  const ok = (name, v, extra = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', name, extra) }
  const g = (expr) => run((e) => eval(`(()=>{const g=window.__game,m=g.match,a=g.player.actor;return ${e}})()`), expr)
  await run(() => {
    const g = window.__game, L = (window.L = { points: new Map(), kills: new Map(), deaths: new Map(), assists: new Map(), team: { blue: 0, red: 0 }, medals: [], ann: [], streak: [], states: [], strikes: [], boom: 0 })
    const add = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v)
    window.resetLog = () => { for (const k of ['points', 'kills', 'deaths', 'assists']) L[k].clear(); L.team = { blue: 0, red: 0 }; for (const k of ['medals', 'ann', 'streak', 'strikes']) L[k].length = 0; L.boom = 0 }
    g.events.on('kill', (k) => { if (L.ended) return; add(L.deaths, k.victim); if (k.attacker) { add(L.kills, k.attacker); L.team[k.attacker.team]++ } k.assists.forEach((a) => add(L.assists, a)) })
    g.events.on('match:points', (p) => add(L.points, p.actor, p.points)); g.events.on('match:medal', (p) => { add(L.points, p.actor, p.points); if (p.actor.isPlayer) L.medals.push(p.medal) })
    g.events.on('announce', (a) => L.ann.push(a.text)); g.events.on('streak:ready', (s) => L.streak.push('ready ' + s.streak)); g.events.on('streak:used', (s) => L.streak.push('used ' + s.streak + (s.actor.isPlayer ? '' : ' bot')))
    g.events.on('match:state', (s) => { L.states.push(s.state); L.ended = s.state === 'ended' }); g.events.on('airstrike:incoming', (s) => L.strikes.push(s)); g.events.on('explosion', () => L.boom++)
    // kill the n-th living red with the player's gun
    window.hit = (weaponId = 'ar', o = {}) => { const e = (o.victim || g.actors.list.find((a) => a.team === 'red' && a.alive)); e.protectedUntil = 0; g.combat.damage(e, 500, { attacker: o.by || g.player.actor, weaponId, part: o.part || 'torso', distance: o.distance || 10 }); return e }
    window.freeze = () => { g.ai.update = () => {} } // bots stand still
  })
  const audit = async (name) => ok(name, await run(() => { const g = window.__game, L = window.L; return g.actors.list.every((a) => a.kills === (L.kills.get(a) || 0) && a.deaths === (L.deaths.get(a) || 0) && a.assists === (L.assists.get(a) || 0) && a.score === (L.points.get(a) || 0)) && g.match.scores.blue === L.team.blue && g.match.scores.red === L.team.red }), await g('JSON.stringify(m.scores)'))

  ok('real module loaded', await g('typeof m.setClass === "function" && m.state === "menu"'))
  await g('m.start({mode:"tdm",difficulty:"veteran"})')
  ok('countdown', await g('m.state === "countdown" && m.countdown === 3 && g.actors.list.length === 16'))
  ok('7 allies, 8 enemies, veteran damage', await g('g.actors.list.filter(x=>x.isBot&&x.team==="blue").length===7 && g.actors.list.filter(x=>x.team==="red").length===8 && g.actors.list[1].damageScale===0.75'))
  await set('forward', true); const p0 = await g('JSON.stringify(a.position.toArray().map(v=>+v.toFixed(2)))'), b0 = await g('JSON.stringify(g.actors.list.map(x=>[+x.position.x.toFixed(1),+x.position.z.toFixed(1)]))')
  await step(2.8); ok('nobody moves in the countdown', p0 === await g('JSON.stringify(a.position.toArray().map(v=>+v.toFixed(2)))') && b0 === await g('JSON.stringify(g.actors.list.map(x=>[+x.position.x.toFixed(1),+x.position.z.toFixed(1)]))'))
  await set('forward', false); await step(0.3); ok('playing after 3 s', await g('m.state === "playing"'))
  await run(() => { freeze(); window.__game.params.god = false })

  // medals and streaks
  await step(1); await run(() => hit('ar')); ok('first blood', await run(() => L.medals.join() === 'first'))
  await step(5); await run(() => hit('ar', { part: 'head', distance: 60 })); ok('headshot and long shot', await run(() => L.medals.slice(1).join() === 'headshot,long'))
  await run(() => { L.medals.length = 0 }); await step(1); await run(() => hit()); await step(1); await run(() => hit())
  ok('double and triple', await run(() => L.medals.join() === 'double,triple'), await run(() => L.medals.join()))
  await step(0.1); await run(() => hit()); ok('multi kill, UAV and airstrike earned', await run(() => L.medals.join() === 'double,triple,multi' && L.streak.join() === 'ready uav,ready airstrike'))
  ok('damage counts what was left to take, not overkill', await g('Math.abs(m.stats.damage - 100 * a.kills) < 1'), await g('`${m.stats.damage} for ${a.kills} kills`'))
  ok('kill streak counts 5', await g('a.streak === 5 && m.stats.bestStreak === 5 && m.stats.headshots === 1'))
  await set('streak1', true); await step(0.05); await set('streak1', false); ok('UAV runs 15 s', await g('Math.abs(m.uavUntil.blue - g.time.now - 15) < 0.1 && !m.streaks[0].ready'))
  // airstrike: open the map, aim, confirm; the click must not fire the gun or turn the view
  await run(() => { const g = window.__game; window.shots = 0; g.events.on('shot', (s) => { if (s.shooter.isPlayer) window.shots++ }); window.yaw0 = g.player.actor.yaw })
  await set('streak2', true); await step(0.05); await set('streak2', false); ok('targeting opens', await g('!!m.targeting'))
  await run(() => { const g = window.__game, e = g.actors.list.filter((a) => a.team === 'red' && a.alive); const t = g.match.targeting; t.x = e[0].position.x; t.z = e[0].position.z; g.input.lookX = 40; g.input.wheel = 1; window.t0 = [t.x, t.z, t.angle] })
  await step(1 / 60); ok('mouse moves the cursor, wheel turns the line, view stands still', await run(() => { const g = window.__game, t = g.match.targeting; return (t.x !== t0[0] || t.z !== t0[1]) && Math.abs(t.angle - t0[2]) > 0.1 && g.player.actor.yaw === yaw0 }))
  await set('ads', true); await step(1 / 60); await set('ads', false); ok('right click cancels and keeps the streak', await g('!m.targeting && m.streaks[1].ready'))
  await run(() => { window.__game.match.streaks[0].ready = true }); await set('streak1', true); await set('streak2', true); await step(1 / 60); await set('streak1', false); await set('streak2', false)
  ok('3 and 4 in one frame both count', await g('!m.streaks[0].ready && !!m.targeting')); await set('ads', true); await step(1 / 60); await set('ads', false)
  await step(3); await run(() => { const g = window.__game; g.actors.spawn(g.player.actor, { position: g.world.spawns.blue[0].position, yaw: 0 }) })
  await set('streak2', true); await step(0.05); await set('streak2', false)
  await run(() => { const g = window.__game, reds = g.actors.list.filter((a) => a.team === 'red'); reds.forEach((a, i) => { g.actors.spawn(a, { position: new g.THREE.Vector3(0 + i * 1.5 - 4, 0, -14), yaw: 0 }); a.protectedUntil = 0 }); const t = g.match.targeting; t.x = 0; t.z = -14; t.angle = 0; window.k0 = g.player.actor.kills })
  await set('fire', true); await step(1 / 60); await set('fire', false); ok('click calls the strike without firing the gun', await g('!m.targeting && !m.streaks[1].ready && m.bombs.length === 7 && window.shots === 0'))
  await step(4.6); ok('seven blasts, kills counted', await run(() => L.boom === 7 && window.__game.player.actor.kills - k0 >= 3), await run(() => `kills ${window.__game.player.actor.kills - k0}`))
  await audit('table agrees with the events')

  // death, class change, respawn
  const kill = (by) => run((by) => { const g = window.__game, e = g.actors.list.filter((a) => a.team === 'red')[by]; if (!e.alive) g.actors.spawn(e, g.world.spawns.red[by]); g.player.actor.protectedUntil = 0; g.combat.damage(g.player.actor, 40, { attacker: g.actors.list.filter((a) => a.team === 'red')[(by + 1) % 6], weaponId: 'smg' }); g.combat.damage(g.player.actor, 500, { attacker: e, weaponId: 'ar' }) }, by)
  await step(5); await kill(0); await step(1); ok('dead, no early respawn yet', await g('!a.alive && !m.canRespawn && m.respawnIn > 2.5'))
  await g('m.setClass("smg")'); await set('use', true); await step(0.1); ok('use does nothing before 1.5 s', await g('!a.alive')); await set('use', false)
  await step(0.6); await set('use', true); await step(1 / 60); await set('use', false); ok('use respawns after 1.5 s with the new class', await g('a.alive && g.loadout.primary === "smg" && g.weapons.current.id === "smg"'))
  await run(() => { L.medals.length = 0 }); await run(() => hit('smg', { victim: window.__game.actors.list.filter((a) => a.team === 'red')[0] })); ok('revenge', await run(() => L.medals.join() === 'revenge'), await run(() => L.medals.join()))
  await kill(1); await step(3.7); ok('still dead at 3.7 s', await g('!a.alive')); await step(0.2); ok('respawns by itself', await g('a.alive'))
  await kill(2); await step(4); await kill(3); await step(4)
  await run(() => { const g = window.__game, r = g.actors.list.find((a) => a.team === 'red' && a.alive); r.streak = 4; L.medals.length = 0; hit('smg', { victim: r }) }); ok('streak ender and comeback', await run(() => L.medals.includes('ender') && L.medals.includes('comeback')), await run(() => L.medals.join()))
  await audit('table still agrees with the events')
  // bot UAV
  await run(() => { const g = window.__game, r = g.actors.list.find((a) => a.team === 'red' && a.alive); r.streak = 0; for (let i = 0; i < 3; i++) { const v = g.actors.list.filter((a) => a.team === 'blue' && a.isBot)[i]; if (!v.alive) g.actors.spawn(v, g.world.spawns.blue[i]); hit('ar', { by: r, victim: v }) } }); ok('a bot earns a UAV', await run(() => L.streak.includes('used uav bot') && window.__game.match.uavUntil.red > window.__game.time.now))

  // endings
  const finish = async (name, setup, want) => {
    await run(() => { window.__game.match.start({ difficulty: 'regular', scoreLimit: 10, timeLimit: 120 }); resetLog() }); await step(3.2)
    await run(setup); await step(0.5)
    ok(name, await g(want), await g('JSON.stringify({s:m.scores,w:m.winner,r:m.endReason,t:+m.timeLeft.toFixed(1)})'))
    ok('  final table adds up', await g('m.finalTable.filter(r=>r.team==="blue").reduce((s,r)=>s+r.kills,0)===m.scores.blue && m.finalTable.filter(r=>r.team==="red").reduce((s,r)=>s+r.kills,0)===m.scores.red'))
    const s = await g('JSON.stringify([m.scores,m.finalTable])'); await step(6); ok('  nothing counts after the end', s === await g('JSON.stringify([m.scores,m.finalTable])') && await g('g.timeScale === 1 && m.state === "ended"'))
  }
  await run(() => { window.many = (n, by) => { const g = window.__game; for (let i = 0; i < n && g.match.state === 'playing'; i++) { const foe = g.actors.list.filter((a) => a.team !== by.team)[i % 5]; if (!foe.alive) g.actors.spawn(foe, g.world.spawns[foe.team][i % 5]); hit('ar', { by, victim: foe }) } } })
  await finish('win by score', () => many(14, window.__game.player.actor), 'm.state==="ended" && m.winner==="blue" && m.endReason==="score" && m.scores.blue===10')
  await finish('loss by score', () => many(14, window.__game.actors.list.find((a) => a.team === 'red')), 'm.state==="ended" && m.winner==="red" && m.scores.red===10')
  await finish('win on time', () => { many(3, window.__game.player.actor); window.__game.match.timeLeft = 0.2 }, 'm.state==="ended" && m.winner==="blue" && m.endReason==="time" && m.scores.blue===3')
  await finish('draw on time', () => { many(3, window.__game.player.actor); many(3, window.__game.actors.list.find((a) => a.team === 'red')); window.__game.match.timeLeft = 0.2 }, 'm.state==="ended" && m.winner===null && m.endReason==="time" && m.scores.red===3')
  // one blast that would pass the limit
  await run(() => { const g = window.__game; g.match.start({ scoreLimit: 10 }); }); await step(3.2)
  await run(() => { const g = window.__game; many(8, g.player.actor); g.actors.list.filter((a) => a.team === 'red').forEach((a, i) => { g.actors.spawn(a, { position: new g.THREE.Vector3(i - 3, 0, -14), yaw: 0 }); a.protectedUntil = 0 }); g.combat.explode({ position: new g.THREE.Vector3(0, 0, -14), attacker: g.player.actor, weaponId: 'airstrike' }) })
  ok('a blast cannot pass the limit', await g('m.scores.blue===10 && a.kills===10 && m.state==="ended"'), await g('JSON.stringify([m.scores, a.kills])'))
  await g('m.toMenu()'); await step(1); ok('back to menu', await g('m.state==="menu" && g.actors.list.length===1 && !a.alive && g.camera.fov===g.settings.fov && !m.bombs.length'))

  // broadside: fair shells against bots that fight back
  await run(() => { const g = window.__game; g.match.start({ scoreLimit: 500, timeLimit: 3000 }) }); await step(3.2)
  await run(() => { const g = window.__game; g.match.streaks[2].ready = true; g.player.actor.protectedUntil = Infinity; resetLog(); window.k0 = g.player.actor.kills }); await set('streak3', true); await step(0.1); await set('streak3', false)
  ok('broadside starts', await g('!!m.salvo && !m.streaks[2].ready')); await step(12)
  ok('six shells', await run(() => L.strikes.length === 6 && L.strikes.every((s) => s.kind === 'shell') && !window.__game.match.salvo), await run(() => `kills ${window.__game.player.actor.kills - k0}`))
  // the two streaks share one weapon id: the match says which one is going off
  await run(() => { const g = window.__game; window.B = []; g.events.on('explosion', (e) => { if (e.weaponId === 'airstrike') window.B.push(g.match.blast) }); g.match.streaks[2].ready = true }); await set('streak3', true); await step(0.1); await set('streak3', false); await step(4)
  ok('bauble blasts carry their own name', await run(() => window.B.length > 0 && window.B.every((b) => b === 'broadside') && window.__game.match.blast === null), await run(() => window.B.join()))
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
