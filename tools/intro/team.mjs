// The sleigh and its team, still pictures and a gallop sheet.   node tools/shot.mjs --port 5216 --query "only=intro&manual=1&intro=0" --script tools/intro/team.mjs
import { sheet } from './sheet.mjs'
export default async ({ run, page }) => {
  await run(async () => {
    const { loadModel } = await import('/src/shared/models.js'), { createSleigh } = await import('/src/intro/sleigh.js'), g = window.__game, T = g.THREE, m = await loadModel('sleigh'), s = window.__studio = new T.Scene()
    document.getElementById('ui').style.display = 'none'; s.background = new T.Color(0x5b6470)
    const sun = new T.DirectionalLight(0xfff0dd, 4); sun.position.set(8, 12, -10); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 60 }); sun.shadow.normalBias = 0.03; sun.shadow.mapSize.set(4096, 4096); s.add(sun, new T.HemisphereLight(0xbfd4ff, 0x54483c, 1.6)); s.environment = g.scene.environment; s.environmentIntensity = 0.6
    const w = window.__w = createSleigh(m.scene, { pairs: 4 }); s.add(w.group); console.log('triangles', w.triangles)
    const floor = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({ color: 0x8a919a, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor)
    window.__view = (p, l, f, dt) => { w.update(dt); const c = new T.PerspectiveCamera(f, innerWidth / innerHeight, 0.05, 200); c.position.set(...p); c.lookAt(...l); c.updateMatrixWorld(); g.viewScene.visible = false; g.post.film(s, c); g.renderer.info.reset(); g.post.render(1 / 60); return g.renderer.info.render.calls }
  })
  for (const [n, p, l, f] of [['wide', [14, 6, -16], [0, 1, -5], 38], ['front', [2.5, 1.2, -17], [0, 1.1, -5], 40], ['santa', [1.5, 2.5, -4.2], [0, 1.75, -1], 30], ['traces', [4.5, 2.6, -3.5], [0, 1.2, -5.5], 45]]) { console.log(n, await run(([p, l, f]) => window.__view(p, l, f, 1 / 60), [p, l, f])); await page.screenshot({ path: `shots/intro/team-${n}.png` }) }
  await sheet(page, 'shots/intro/team-gallop.png', 12, 4, async () => run(() => window.__view([9, 1.4, -8.6], [0, 1.0, -8.6], 32, 1 / 22)))
}
