// Same checks as tools/coretest.mjs, with places that exist in this map. Run without god=1.
export default async ({ run, step, set }) => {
  let bad = 0; const ok = (name, v, extra = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', name, extra) }
  const g = (expr) => run((e) => eval(`(()=>{const g=window.__game,a=g.player.actor;return ${e}})()`), expr)
  const put = (x, y, z, yaw) => run(([x, y, z, yaw]) => { const g = window.__game; g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(x, y, z), yaw }); g.player.actor.protectedUntil = 1e9 }, [x, y, z, yaw])
  const walk = async (name, from, secs, test) => { await put(...from); await step(0.2); await set('forward', true); await step(secs); await set('forward', false); const p = (await g('a.position.toArray()')).map((v) => +v.toFixed(2)); ok(name, test(p), p.join(' ')) }
  await step(0.5)
  await put(-28, 0, 16.5, 0); await step(0.2); ok('stands on ground', await g('a.grounded && Math.abs(a.position.y)<0.03'))
  await walk('climbs the west stairs to the deck', [-11.8, 0, 1.6, 0], 2.6, (p) => p[1] > 3.2)
  const y0 = await g('a.position.y'); await set('jump', true); await step(0.25); ok('jumps', (await g('a.position.y')) > y0 + 0.5); await set('jump', false); await step(1); ok('lands', await g('a.grounded'))
  await walk('climbs the south stairs to the catwalk', [-4.4, 0, 6.93, -Math.PI / 2], 2.6, (p) => p[1] > 3.2)
  await walk('climbs the outside stairs', [19.4, 0, -9.05, Math.PI / 2], 2.6, (p) => p[1] > 3.2)
  for (const x of [-30, -14, 14, 30]) await walk(`crosses the gangway at x ${x}`, [x, 0, 15.2, Math.PI], 1.7, (p) => p[1] > 2.1 && p[2] > 20.6)
  await walk('quay edge keeps you out of the water', [0, 0, 17.5, Math.PI], 2.5, (p) => p[1] > -0.1 && p[2] < 19.6)
  await walk('railing keeps you on the ship', [-20, 2.2, 30.6, Math.PI], 2.5, (p) => p[1] > 2.1 && p[2] < 32.6)
  await walk('climbs from the main deck to the upper deck', [-17.2, 2.2, 28.85, -Math.PI / 2], 2.2, (p) => p[1] > 4.8)
  await walk('climbs from the upper deck to the open bridge', [-8.0, 4.9, 24.95, -Math.PI / 2], 2.0, (p) => p[1] > 7.3)
  await walk('walks into the west boxcar and out again', [-25, 0, -25.4, 0], 2.0, (p) => p[1] < 0.2 && p[2] < -31)
  await walk('climbs the stairs in the harbour office', [-38.45, 0, 0.1, 0], 2.2, (p) => p[1] > 3.0)
  await walk('climbs the stairs of the tank farm', [41, 0, 1.2, 0], 3.6, (p) => p[1] > 6.1)
  await walk('runs down into the sunken path', [0, 1.15, -43.4, 0], 0.8, (p) => p[1] < 0.2 && p[2] < -44.6)
  if (await g('g.world.bounds.min.z') < -60) { // with the village
    await walk('walks out of the woods into the village', [1.2, 0, -50.4, 0], 1.4, (p) => p[2] < -55.5)
    await walk('blocked by the wall between the woods and the village', [12, 1.15, -51.4, 0], 2, (p) => p[2] > -54.3)
    await walk('blocked by the edge behind the village', [-7.5, 0, -80, 0], 3, (p) => p[2] > -85 && p[2] < -81)
  } else {
    await walk('climbs the snow bank north of the path', [0, 0, -45.6, 0], 1.2, (p) => p[1] > 1.1)
    await walk('blocked by the edge of the woods', [0, 1.15, -51.4, 0], 2, (p) => p[2] > -53.3)
  }
  await walk('blocked by the west wall', [-41, 0, 16.5, Math.PI / 2], 3, (p) => p[0] > -45 && p[0] < -43)
  await walk('blocked by the east wall', [41, 0, 16.5, -Math.PI / 2], 3, (p) => p[0] < 45 && p[0] > 43)
  await put(-27, 0, -18, -Math.PI / 2); await set('forward', true); await set('sprint', true); await step(1); ok('sprints', (await g('g.player.speed')) > 6, `${(await g('g.player.speed')).toFixed(1)} m/s at ${(await g('a.position.toArray()')).map((v) => v.toFixed(1))}`)
  await set('crouch', true); await step(0.1); ok('slides', (await g('g.player.slide')) > 0.5); await set('crouch', false); await set('sprint', false); await set('forward', false); await step(1); ok('stays crouched after slide', await g('a.crouching'))
  await set('crouch', true); await step(0.05); await set('crouch', false); await step(0.5); ok('stands up', await g('!a.crouching && a.eyeHeight>1.6'))
  await run(() => { const g = window.__game, a = g.player.actor; a.protectedUntil = 0; g.combat.damage(a, 60, {}) }); await step(0.1); ok('takes damage', (await g('a.health')) < 60)
  await run(() => { const g = window.__game; g.combat.damage(g.player.actor, 500, {}) }); await step(0.2); ok('dies', !(await g('a.alive')))
  await step(4); ok('respawns', await g('a.alive && a.health===100'))
  await run(() => { window.__game.match.start({}) }); await step(1); ok('restarts', (await g('g.actors.list.length - (g.params.bots ?? 15)')) === 1)
  console.log(bad ? `${bad} FAILED` : 'ALL PASS')
}
