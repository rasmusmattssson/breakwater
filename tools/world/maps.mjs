// The two maps on the screen: the round one in the corner at a few places, and the big one for the airstrike.
//   node tools/shot.mjs --port 5221 --size 1600x900 --query "manual=1&bots=15&god=1&intro=0&seed=7" --script tools/world/maps.mjs
export default async ({ run, step, set, shot }) => {
  await run(() => { const g = window.__game; g.match.start({ difficulty: 'regular' }); g.params.god = true }); await step(4)
  for (const [n, x, y, z, yaw] of [['quay', -10, 0, 16.6, -1.5], ['ship', 14, 2.2, 23.4, 0.6], ['woods', 0, 0, -38, 0.4], ['siding', -18, 0, -28.4, -1.57]]) {
    await run(([x, y, z, yaw]) => { const g = window.__game; g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(x, y, z), yaw }) }, [x, y, z, yaw]); await step(0.1); await shot(`world/map_${n}`)
  }
  await run(() => { window.__game.match.streaks[1].ready = true }); await set('streak2', true); await step(0.05); await set('streak2', false); await step(0.15); await shot('world/map_airstrike')
}
