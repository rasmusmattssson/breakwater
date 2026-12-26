// The village from sixteen places at eye height, and every surface from 1.5 m. Saved as shots/village/<name>.png, in the blizzard <name>-storm.png.
//   node tools/shot.mjs --port 5231 --size 1280x800 --query "auto=1&manual=1&god=1&bots=0&seed=7&village=1" --script tools/village/pictures.mjs      STORM=1, ONLY=square,close, BOTS=1 lets the soldiers of the match stay
import fs from 'node:fs'
const E = 1.64, PLACES = {
  '01-square': [[0, E, -56.2], [0, 3.6, -70]], '02-main-street-west': [[-22.6, E, -62.0], [-8, 2.6, -64.6]], '03-main-street-east': [[33.6, E, -64.2], [14, 2.4, -66.2]], '04-gate-in-the-woods': [[-24.4, E, -47.4], [-24.2, 2.2, -62]],
  '05-church-inside': [[1.2, E, -78.4], [-0.3, 2.3, -84]], '06-gallery': [[-2.6, 4.64, -76.2], [1.2, 1.4, -84]], '07-bell': [[1.4, 7.84, -73.3], [-0.5, 8.0, -69]], '08-big-house-below': [[-18.9, E, -74.2], [-14.6, 1.1, -69.4]], '09-big-house-above': [[13.1, 4.54, -68.5], [18, 3.7, -73.8]],
  '10-back-street': [[-23.4, E, -76.9], [-9, 1.8, -77.6]], '11-low-house': [[31.8, E, -69.2], [28.2, 1.3, -73.6]], '12-tractor': [[19.2, E, -62.8], [23, 1.0, -65.4]],
  '13-church-side': [[-6.2, E, -65.8], [-1, 3.3, -72]], '14-long-wall-east': [[24.6, E, -67.2], [20.4, 2.7, -72.4]], '15-long-wall-west': [[-24.6, E, -67.2], [-20.4, 2.7, -72.4]], '16-nave': [[9.2, E, -77.8], [4, 2.5, -80.2]],
  'close-glass': [[4.0, 1.6, -71.9], [2.2, 1.75, -72]], 'close-shingles': [[3.9, 3.6, -70.6], [2.2, 4.0, -71.2]], 'close-firewood-wall': [[22.3, 1.5, -69.0], [20.6, 0.8, -69.6]],
  'close-logs': [[-16.0, 1.5, -65.9], [-15.6, 1.4, -67.4]], 'close-boards': [[15.9, 1.5, -65.9], [16.4, 1.4, -67.4]], 'close-ice': [[3.4, 1.5, -65.4], [2.2, 0, -66.3]], 'close-fountain': [[1.5, 1.6, -61.4], [0, 1.1, -63.1]], 'close-church': [[1.9, 1.5, -68.3], [1.3, 1.3, -69.8]], 'close-door': [[-13.0, 1.5, -65.7], [-13.4, 1.3, -67.4]],
  'close-wagon': [[-20.6, 1.5, -62.9], [-21.4, 1.1, -64.2]], 'close-tractor': [[22.8, 1.5, -62.6], [23.0, 0.9, -64.2]], 'close-stones': [[-5.7, 1.5, -78.0], [-5.6, 0.5, -79.6]], 'close-stone-wall': [[-8.0, 1.6, -52.6], [-8.6, 1.2, -54.2]], 'close-firewood': [[-9.0, 1.5, -76.4], [-10.4, 1.1, -76.6]], 'close-roof': [[2.0, 7.84, -71.2], [9.0, 5.4, -73.0]], 'close-window': [[-15.6, 1.5, -65.9], [-16.4, 1.45, -67.4]],
}
export default async ({ page, run }) => {
  const storm = !!process.env.STORM, only = process.env.ONLY?.split(','); fs.mkdirSync('shots/village', { recursive: true })
  await run((storm) => { const g = window.__game; g.step(4); if (storm) { let v = 1; Object.defineProperty(g.weather, 'storm', { get: () => v, set: () => {}, configurable: true }) } for (let i = 0; i < 240; i++) { g.world.update(1 / 60); g.fx.update(1 / 60) } }, storm)
  for (const [n, [p, q]] of Object.entries(PLACES)) { if (only && !only.some((o) => n.includes(o))) continue; if (storm && n.startsWith('close')) continue
    const r = await run(([p, t]) => { const g = window.__game, c = g.camera, put = () => { c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...t); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld() }; g.uiRoot.style.display = 'none'; g.viewScene.visible = false
      for (let i = 0; i < 20; i++) { put(); g.world.update(1 / 60); g.fx.update(1 / 60) } put(); g.renderer.info.reset(); g.post.render(1 / 60); return [g.renderer.info.render.triangles, g.renderer.info.render.calls] }, [p, q])
    await page.screenshot({ path: `shots/village/${n}${storm ? '-storm' : ''}.png` }); console.log(n.padEnd(24), (r[0] / 1e6).toFixed(2) + 'M', r[1]) }
}
