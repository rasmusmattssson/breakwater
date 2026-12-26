// Every module together: plays for a while, then counts calls and triangles from many views with soldiers in the picture.
import { SPOTS } from './look.mjs'
export default async ({ page, run, step }) => {
  for (let i = 0; i < 6; i++) await step(5)
  await page.screenshot({ path: 'shots/world/full0.png' })
  const r = await run((spots) => {
    const g = window.__game, out = []; g.paused = false
    const at = (n, p, t) => { g.step(1 / 60); const c = g.camera; c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...t); c.updateMatrixWorld(); g.world.update(1 / 60); g.renderer.info.reset(); g.post.render(1 / 60); out.push([n, g.renderer.info.render.calls, g.renderer.info.render.triangles]) }
    for (const [n, [p, t]] of Object.entries(spots)) at(n, p, t)
    for (const s of [...g.world.spawns.blue, ...g.world.spawns.red]) at('spawn ' + s.position.x + ' ' + s.position.z, [s.position.x, 1.64, s.position.z], [0, 1.6, s.position.z * 0.3])
    const worst = (k) => [...out].sort((a, b) => b[k] - a[k]).slice(0, 3).map((x) => x.join(' ')).join(' | ')
    return { calls: worst(1), tris: worst(2), actors: g.actors.list.length, alive: g.actors.list.filter((a) => a.alive).length, fallen: g.actors.list.filter((a) => a.position.y < -0.6).length }
  }, SPOTS)
  console.log(JSON.stringify(r, null, 1)); await step(0.1); await page.screenshot({ path: 'shots/world/full1.png' })
}
