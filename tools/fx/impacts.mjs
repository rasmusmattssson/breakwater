// One close hit on every surface.
import { seq, stage, range } from './lib.mjs'
export default async ({ page }) => {
  await range(page)
  const S = ['concrete', 'metal', 'wood', 'dirt', 'sandbag', 'glass', 'water']
  for (const [i, s] of S.entries()) {
    if (process.env.SURF && !process.env.SURF.split(',').includes(s)) continue
    const x = 200 + i * 4 - 12, water = s === 'water'
    await page.evaluate(() => { const g = window.__game; g.viewScene.scale.setScalar(0.0001); g.viewScene.updateMatrixWorld(true) })
    await stage(page, water ? [x, 0.07, -3] : [x + 0.5, 0, -5.3], water ? [x, 0, -6] : [x, 1.3, -7.8])
    await seq(page, `impact-${s}`, ([x, water, s]) => { const g = window.__game, V = g.THREE.Vector3; g.events.emit('impact', { point: water ? new V(x, 0.07, -6) : new V(x, 1.35, -7.8), normal: water ? new V(0, 1, 0) : new V(0, 0, 1), surface: s, dir: new V(-0.3, water ? -0.4 : -0.1, -0.9).normalize(), weaponId: 'ar', shooter: g.player.actor }) }, [x, water, s], { times: [0, 30, 80, 200, 500, 1500], scale: 800 })
  }
}
