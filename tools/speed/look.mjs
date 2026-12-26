// The same moment in every quality, whole pictures: shots/speed/look-<name>.png    run with --dpr 2 and "auto=1&manual=1&bots=15&god=1&seed=7"
//   high = full size, mid and small = High as Automatic draws it at 0.81 and at its lowest 0.625, low = Low
export default async ({ run, page }) => {
  for (const [n, q, k] of [['high', 'high', 1], ['small', 'high', 0.625], ['mid', 'high', 0.81], ['low', 'low', 1]]) {
    await run(([q, k]) => { const g = window.__game, V = g.THREE.Vector3, a = -Math.PI / 2; if (!window.__set) { window.__set = 1; g.ai.update = () => {}; g.uiRoot.style.display = 'none'; g.actors.spawn(g.player.actor, { position: new V(-21, 0, 17), yaw: 215 * Math.PI / 180 }); g.step(1.5) } g.settings.quality = q; g.events.emit('settings'); g.post.setScale(k); g.post.uniforms.grain.value = 0; for (let i = 0; i < 4; i++) { g.world.update(0); g.post.render(0) } }, [q, k])
    await page.screenshot({ path: `shots/speed/look-${n}.png` }); console.log(n, await run(() => { const g = window.__game, T = g.post.targets.main; return `${T.width}x${T.height}, ${T.samples}x, canvas ${g.renderer.domElement.width}x${g.renderer.domElement.height}` }))
  }
}
