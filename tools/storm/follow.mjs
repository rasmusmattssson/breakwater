// a soldier runs across at 10 m in the storm, as the player sees it: four pictures, a quarter of a second apart, and the warehouse from outside
export default async ({ run, step, shot }) => {
  await step(1)
  await run(() => { const g = window.__game; g.ai.update = () => {}; g.match.storm.update = () => { g.weather.storm = 1 }
    const b = g.actors.list.find((a) => a.isBot && a.team !== g.player.actor.team) || g.actors.list.find((a) => a.isBot), me = g.player.actor; for (const o of g.actors.list) if (o.isBot && o !== b) { o.alive = false; o.position.set(0, -50, 0) }
    window.__at = (t) => { me.position.set(-42.2, 0, -11.4); me.velocity.set(0, 0, 0); me.yaw = Math.PI; me.pitch = -0.02; b.alive = true; b.health = 100; b.position.set(-42.2 + 3 - t * 5, 0, -1.4); b.velocity.set(-5, 0, 0); b.yaw = Math.PI / 2 }
    window.__go = (n) => { for (let i = 0; i < n; i++) { window.__t = (window.__t || 0) + 1 / 60; window.__at(window.__t); g.step(1 / 60, 1 / 60) } } })
  await run(() => { window.__go(60); window.__t = 0.2 })
  for (let k = 0; k < 4; k++) { await run(() => window.__go(15)); await shot(`storm/follow-${k}`) }
  await run(() => { const g = window.__game, me = g.player.actor; for (const o of g.actors.list) if (o.isBot) o.position.set(0, -50, 0); for (let i = 0; i < 60; i++) { me.position.set(-20, 0, -20); me.velocity.set(0, 0, 0); me.yaw = Math.atan2(20 * -1, -20) ; g.step(1 / 60, 1 / 60) } }); await shot('storm/outside')
}
