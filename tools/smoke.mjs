// Quick health check: walks, shoots, lets a match run and prints the numbers.
export default async ({ run, step, set, shot }) => {
  await step(1); await shot('smoke-start')
  await set('forward', true); await set('sprint', true); await step(1.5); await shot('smoke-sprint')
  await set('sprint', false); await set('forward', false)
  await set('ads', true); await step(0.4); await set('fire', true); await step(0.3); await shot('smoke-fire'); await set('fire', false); await set('ads', false)
  await step(60)
  console.log(await run(() => { const g = window.__game; return JSON.stringify({ scores: g.match.scores, you: g.player.actor.position.toArray().map((v) => +v.toFixed(2)), deaths: g.player.actor.deaths, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, nav: g.nav.stats, stuck: g.actors.list.filter((a) => a.alive && a.position.y < -1).length }) }))
  await shot('smoke-late')
  console.log('ms per simulated+drawn frame', await run(() => { const g = window.__game, t = performance.now(); for (let i = 0; i < 120; i++) g.step(1 / 60); const px = new Uint8Array(4); g.renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, px); return ((performance.now() - t) / 120).toFixed(2) }))
}
