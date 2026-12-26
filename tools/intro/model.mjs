// Looks at one of the film's models in the game's renderer, day-light studio.
//   KEY=sleigh VIEWS="side:6,1.5,0:0,1,0;..." node tools/shot.mjs --port 5216 --query "only=intro&manual=1&intro=0" --script tools/intro/model.mjs
export default async ({ run, page }) => {
  const key = process.env.KEY || 'sleigh', views = (process.env.VIEWS || 'q:4.5,2.6,-5.5:0,1.1,0').split(';').map((s) => { const [n, p, l, f] = s.split(':'); return [n, p.split(',').map(Number), l.split(',').map(Number), Number(f || 35)] })
  await run(async (key) => {
    const { loadModel } = await import('/src/shared/models.js'), g = window.__game, T = g.THREE, m = await loadModel(key), s = window.__studio = new T.Scene()
    document.getElementById('ui').style.display = 'none'
    s.background = new T.Color(0x5b6470); const sun = new T.DirectionalLight(0xfff0dd, 4); sun.position.set(5, 9, -6); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 40 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.shadow.camera.updateProjectionMatrix(); s.add(sun, new T.HemisphereLight(0xbfd4ff, 0x54483c, 1.6)); const rim = new T.DirectionalLight(0xa8c8ff, 2); rim.position.set(-6, 4, 7); s.add(rim)
    s.environment = g.scene.environment; s.environmentIntensity = 0.6
    const o = m.scene.scene; o.traverse((q) => { if (q.isMesh) { q.castShadow = q.receiveShadow = true; q.frustumCulled = false } }); s.add(o)
    const names = []; o.traverse((q) => names.push(q.name + ':' + q.type)); console.log(names.join(' '))
    const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.MeshStandardMaterial({ color: 0x8a919a, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor)
  }, key)
  for (const [n, p, l, f] of views) {
    await run(([p, l, f]) => { const g = window.__game, c = new g.THREE.PerspectiveCamera(f, 16 / 9, 0.05, 200); c.position.set(...p); c.lookAt(...l); c.updateMatrixWorld(); g.viewScene.visible = false; g.post.film(window.__studio, c); g.post.render(1 / 60) }, [p, l, f])
    await page.screenshot({ path: `shots/intro/model-${key}-${n}.png` }); console.log(`shots/intro/model-${key}-${n}.png`)
  }
}
