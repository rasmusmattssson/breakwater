// Pictures of the mode Hold with everything loaded, in states that are hard to reach by hand. PART=hud|guns|end  SIZE is given to shot.mjs.
//   node tools/shot.mjs --port 5225 --query "auto=1&manual=1&mode=hold" --script tools/hold/look.mjs
export default async ({ page, step, run, shot }) => {
  const P = process.env.PART || 'hud', T = process.env.TAG || '', S = (n) => shot(`hold/${n}${T}`)
  await run(() => { const g = window.__game; window.__ai = g.ai.update; window.__still = () => { g.ai.update = () => {}; for (const a of g.actors.list) if (a.isBot) { a.velocity.set(0, 0, 0) } }; window.__put = (x, y, z, lx, ly, lz) => { const a = g.player.actor, V = g.THREE.Vector3; g.actors.spawn(a, { position: new V(x, y, z), yaw: Math.atan2(-(lx - x), -(lz - z)) }); a.pitch = Math.atan2(ly - y - 1.64, Math.hypot(lx - x, lz - z)); a.protectedUntil = g.time.now + 999 }; window.__own = (id, team, level) => { const p = g.match.hold.places.find((q) => q.id === id); p.owner = team; p.level = level; p.taking = null } })
  await step(5)
  if (P.includes('hud')) {
    await run(() => { __still(); __own('ship', 'blue', 1); __own('gate', 'red', -1); __put(-16, 0, 17, -2, 2.5, 3) }); await step(1.2); await S('world')
    await run(() => { __put(0, 0, 1.5, 0, 1.5, -6) }); await step(4); await S('taking')
    await run(() => { const g = window.__game, f = g.actors.list.find((a) => a.team === 'red'); g.actors.spawn(f, { position: new g.THREE.Vector3(3, 0, -3.5), yaw: 0 }) }); await step(0.5); await S('fight')
    await run(() => { window.__game.input.set('scoreboard', true) }); await step(0.5); await S('board'); await run(() => { window.__game.input.set('scoreboard', false) })
  }
  if (P.includes('guns')) { // the console, the map, the shot seen from the deck, and where the shells land
    await run(() => { __still(); __own('ship', 'blue', 1); __own('gate', 'red', -1); const g = window.__game; for (let i = 0; i < 60 * 41; i++) g.step(1 / 60); const c = g.match.guns.console; __put(c.x, c.y, c.z + 0.6, 0, 6, 0); g.step(0.4) }); await S('console')
    const press = (k) => run((k) => { const g = window.__game; g.input.set(k, true); g.step(1 / 60); g.input.set(k, false); g.step(1 / 60) }, k)
    await press('interact'); await step(0.2); await S('map'); await run(() => { const t = window.__game.match.targeting; t.x = -38; t.z = -30 }); await step(0.1); await press('fire'); await S('map-no')
    await run(() => { const t = window.__game.match.targeting; t.x = 1; t.z = -26 }); await press('fire'); console.log('ordered', await run(() => window.__game.match.guns.shells.length))
    const W = process.env.VIEW || 'deck', at = { deck: [17, 2.2, 22.6, 31, 5, 26.5], far: [4, 0, -17, 0, 1, -27], quay: [23.5, 0, 4, 29.5, 7, 25], high: [9, 4.95, 24.2, 24, 4.6, 25.5] }[W]
    await run((a) => { __put(...a) }, at); await step(W === 'far' ? 3.7 : 1.24); for (let i = 0; i < 6; i++) { await S(`guns-${W}-${i}`); await step(W === 'far' ? 0.22 : [0.03, 0.07, 0.2, 0.3, 1.2, 0][i]) }
  }
  if (P.includes('end')) { await run((v) => { window.__all = v }, !!process.env.ALL); await run(() => { const g = window.__game; __still(); const h = g.match.hold; h.points.blue = 199.95; h.points.red = 171; h.places[0].time = { blue: 260, red: 181 }; h.places[1].time = { blue: 201, red: 240 }; h.places[2].time = { blue: 90, red: 320 }; g.player.actor.takes = 4; g.player.actor.guards = 3; __own('ship', 'blue', 1); g.match.stats.medals = window.__all ? Object.fromEntries('first double triple multi headshot long revenge ender comeback take guard clear all'.split(' ').map((k, i) => [k, i * 3 + 1])) : { take: 4, guard: 3, clear: 1, all: 1, double: 2, first: 1 } }); await step(1); await S('win'); await run(() => { const g = window.__game; for (let i = 0; i < 200; i++) g.step(1 / 60) }); await S('end'); console.log(await run(() => { const b = [...document.querySelectorAll('.end .word, .end .btns button, .end .sheet > *')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()), t = Math.min(...b.map((r) => r.top)), u = Math.max(...b.map((r) => r.bottom)); return `${t >= 0 && u <= innerHeight ? 'PASS' : 'FAIL'} the end sheet fits: ${t.toFixed(0)} to ${u.toFixed(0)} of ${innerHeight}` })) }
}
