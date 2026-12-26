// Deaths by the ship's shells, with real salvos: the feed, the warning, and the death screen for the enemy's shell and for your own.
//   node tools/shot.mjs --port 5235 --query "auto=1&manual=1&mode=hold&seed=4" --script tools/hold/shells.mjs
export default async ({ step, run, shot }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  await step(4)
  await run(() => { const g = window.__game, V = g.THREE.Vector3; g.ai.update = () => {}; window.L = []; g.events.on('kill', (k) => L.push([k.victim.name, k.attacker?.name, k.weaponId, g.match.blast])); let i = 0; window.put = (a, x, y, z) => { g.actors.spawn(a, { position: new V(x, y, z), yaw: 0 }); a.velocity.set(0, 0, 0); a.protectedUntil = 0 }; for (const a of g.actors.list) if (a.isBot) put(a, a.team === 'blue' ? -40 + (i++ % 8) * 0.8 : 40 - (i++ % 8) * 0.8, 0, 16)
    window.salvo = (team, x, z) => { const p = g.match.hold.places[0], u = g.match.guns, c = u.console, s = team === 'me' ? g.player.actor : g.actors.list.find((a) => a.isBot && a.team === team); p.owner = s.team; p.level = s.team === 'blue' ? 1 : -1; g.time.now += u.wait + 0.1; put(s, c.x, c.y, c.z + 0.5); g.step(1 / 60); return u.order(s, x, z) } })
  const text = (s) => run((s) => document.querySelector('.ui ' + s)?.textContent || '', s)
  ok('the enemy orders a salvo', await run(() => { const g = window.__game, r = salvo('red', 0, -24); put(g.player.actor, 0, 0, -21.5); return r })); ok('everybody is told', /firing at us/i.test(await text('.call') || '') || (await step(0.1), /firing at us/i.test(await text('.call'))), await text('.call'))
  await step(3.4); const w = await run(() => [...document.querySelectorAll('.nade')].filter((e) => e.offsetParent && !e.classList.contains('off')).length); ok('a warning points at the shell on its way', w > 0); await shot('hold/shell-warning')
  await step(1.9); ok('killed by the shell', await run(() => !window.__game.player.actor.alive), JSON.stringify(await run(() => L))); await step(0.5); ok("the death screen names the ship's guns", /ship's guns/i.test(await text('.death')), await text('.death .by')); await shot('hold/shell-death')
  await step(6); ok('the player orders one', await run(() => { const g = window.__game, r = salvo('me', 0, -24), f = g.actors.list.find((a) => a.isBot && a.team === 'red'); put(f, 0, 0, -21.5); put(g.player.actor, -13, 0, -20); g.player.actor.protectedUntil = 1e9; return r })); await step(5.1); ok('the feed shows the kill with the turret', await run(() => document.querySelector('.feed').innerHTML.includes('big')), JSON.stringify(await run(() => L.at(-1)))); await shot('hold/shell-feed')
  await step(3); await run(() => { const g = window.__game; salvo('me', 0, -24); put(g.player.actor, 0, 0, -21.5) }); await step(5.6); ok('your own shell', /your own shell/i.test(await text('.death')), await text('.death .by'))
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
