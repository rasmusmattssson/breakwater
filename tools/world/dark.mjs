// Can you see an enemy in the dark places? Every module; a red soldier stands 9 to 13 m ahead in shade.
export default async ({ page, run, step }) => {
  const list = [['warmup', [-26, 0, -18], [-14, 0, -18.6]], ['tunnel', [-25, 0.14, -21.4], [-17.5, 0.14, -21.2]], ['underdeck', [-6.4, 0, -6.2], [1, 0, -5.9]], ['floor', [-11, 0, 4.4], [1.5, 0, 6.2]], ['yardshade', [-26, 0, -18], [-14, 0, -18.6]]]
  await step(1)
  for (const [n, a, b] of list) {
    await run(([a, b]) => { const g = window.__game, V = g.THREE.Vector3, p = new V(...a), q = new V(...b), y = Math.atan2(p.x - q.x, p.z - q.z), foe = g.actors.list.find((x) => x.isBot && x.team === 'red'); g.ai.update = () => {}; let i = 0; for (const x of g.actors.list) if (x.isBot && x !== foe) g.actors.spawn(x, { position: new V(-30 + i++ * 2, 0, 14.5), yaw: 0 }); g.actors.spawn(foe, { position: q, yaw: y + Math.PI + 0.5 }); g.actors.spawn(g.player.actor, { position: p, yaw: y }) }, [a, b])
    await step(1.2); await page.screenshot({ path: `shots/world/dk_${n}.png` })
  }
}
