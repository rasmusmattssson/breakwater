// Draw calls, triangles and frame time at 2560 x 1600 from the heaviest views.
import { SPOTS } from './look.mjs'
export default async ({ page, run }) => {
  const r = await run(async (spots) => {
    const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), out = []; g.renderer.setPixelRatio(1); g.renderer.setSize(2560, 1600, false); g.post.setSize(2560, 1600, 1); g.camera.aspect = 1.6; g.uiRoot.style.display = 'none'
    const one = () => { g.world.update(1 / 60); g.renderer.info.reset(); g.post.render(1 / 60) }, sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    for (const [n, [p, t]] of Object.entries(spots)) {
      g.step(1 / 60); const c = g.camera; c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...t); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld()
      for (let i = 0; i < 3; i++) one(); sync(); const t0 = performance.now(); for (let i = 0; i < 12; i++) one(); sync(); const ms = (performance.now() - t0) / 12
      out.push([n, g.renderer.info.render.calls, g.renderer.info.render.triangles, +ms.toFixed(2)])
    }
    g.world.root.visible = false; g.step(1 / 60); const one0 = () => { g.renderer.info.reset(); g.post.render(1 / 60) }; for (let i = 0; i < 3; i++) one0(); sync(); const t1 = performance.now(); for (let i = 0; i < 20; i++) one0(); sync(); out.push(['(world hidden)', g.renderer.info.render.calls, g.renderer.info.render.triangles, +((performance.now() - t1) / 20).toFixed(2)])
    return out
  }, SPOTS)
  r.sort((a, b) => b[3] - a[3]); for (const x of r) console.log(x.join('  '))
}
