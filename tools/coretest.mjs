// For the placeholder arena: --query "stub=world,ai&auto=1&manual=1". On the real map run tools/world/play.mjs.
// Checks movement, stance, slide, jump, ramps, damage, respawn, restart and pause with real inputs.
export default async ({ run, step, set }) => {
  const ok = (name, v) => console.log(v ? 'PASS' : 'FAIL', name)
  const g = (expr) => run((e) => eval(`(()=>{const g=window.__game,a=g.player.actor;return ${e}})()`), expr)
  await step(0.5)
  await run(() => { const g = window.__game; g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(0, 0, 14), yaw: 0 }); g.player.actor.protectedUntil = 1e9 }) // the placeholder bots must not shoot the player before the damage part; spawn() takes the protection away, so it is set after it
  await step(0.2); ok('stands on ground', await g('a.grounded && Math.abs(a.position.y)<0.02'))
  await set('forward', true); await step(2.6); ok('walks up the ramp onto the platform', (await g('a.position.y')) > 2.9)
  await set('forward', false); await step(0.3)
  await set('jump', true); await step(0.25); ok('jumps', (await g('a.position.y')) > 3.5); await set('jump', false); await step(1)
  ok('lands', await g('a.grounded'))
  await run(() => { const g = window.__game; g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(-29, 0, 21), yaw: -Math.PI / 2 }); g.player.actor.protectedUntil = 1e9 })
  await set('forward', true); await set('sprint', true); await step(1); ok('sprints', (await g('g.player.speed')) > 6)
  await set('crouch', true); await step(0.1); ok('slides', (await g('g.player.slide')) > 0.5); await set('crouch', false)
  await set('sprint', false); await set('forward', false); await step(1); ok('stays crouched after slide', await g('a.crouching'))
  await set('crouch', true); await step(0.05); await set('crouch', false); await step(0.5); ok('stands up', await g('!a.crouching && a.eyeHeight>1.6'))
  await set('back', true); await step(4); ok('blocked by the wall', (await g('Math.abs(a.position.x)')) < 31.3); await set('back', false)
  await run(() => { const g = window.__game, a = g.player.actor; a.protectedUntil = 0; g.combat.damage(a, 60, {}) }); await step(0.1)
  ok('takes damage', (await g('a.health')) < 60)
  await run(() => { const g = window.__game; g.combat.damage(g.player.actor, 500, {}) }); await step(0.2); ok('dies', !(await g('a.alive')))
  await step(4); ok('respawns', await g('a.alive && a.health===100'))
  await run(() => { window.__game.match.start({}) }); await step(1); ok('restarts', (await g('g.actors.list.length')) === 16 && (await g('g.match.timeLeft')) > 598)
  await run(() => { window.__game.paused = true }); const t = await g('g.time.now'); await step(1); ok('pauses', t === await g('g.time.now'))
}
