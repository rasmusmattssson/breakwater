// Helpers for looking at the map from anywhere.
import fs from 'node:fs'
import path from 'node:path'
export const helpers = ({ page, run, step }) => ({
  /** Picture from pos towards target. Hides the player's gun and the HUD. */
  async view(name, pos, target, fov = 62) {
    await run(([p, t, f]) => {
      const g = window.__game, c = g.camera
      g.step(1 / 60)
      c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...t); c.fov = f; c.updateProjectionMatrix(); c.updateMatrixWorld()
      g.uiRoot.style.display = 'none'; g.world.update(1 / 60); g.viewScene.visible = false; g.renderer.info.reset(); g.post.render(1 / 60)
      window.__calls = { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }
    }, [pos, target, fov])
    const f = `shots/world/${name}.png`; fs.mkdirSync(path.dirname(f), { recursive: true }); await page.screenshot({ path: f })
    return run(() => window.__calls)
  },
})
