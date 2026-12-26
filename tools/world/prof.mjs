// What does each part cost? Frame time with one thing switched off at a time.
import { SPOTS } from './look.mjs'
export default async ({ run }) => {
  const r = await run(async (spots) => {
    const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4), out = []; g.renderer.setPixelRatio(1); g.renderer.setSize(2560, 1600, false); g.post.setSize(2560, 1600, 1); g.camera.aspect = 1.6; g.uiRoot.style.display = 'none'
    const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), one = (m) => { if (m !== false) g.world.update(1 / 60); g.renderer.info.reset(); g.post.render(1 / 60) }
    const time = (m) => { for (let i = 0; i < 2; i++) one(m); sync(); let best = 1e9; for (let k = 0; k < 4; k++) { const t0 = performance.now(); for (let i = 0; i < 6; i++) one(m); sync(); best = Math.min(best, (performance.now() - t0) / 6) } return +best.toFixed(2) }
    const root = g.world.root, get = (n) => root.children.filter((o) => o.name === n), kids = {}; root.traverse((o) => { if (o.isMesh) kids[o.name] = Math.round((o.geometry.index?.count || o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1) })
    out.push(JSON.stringify(kids))
    for (const n of ['whFloor', 'yardMain', 'quayE']) {
      const [p, t] = spots[n]; g.step(1 / 60); const c = g.camera; c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...t); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld()
      const row = { all: time(), noMirrors: time(false) }
      g.post.aoEnabled = false; row.noAO = time(); g.post.aoEnabled = true
      g.renderer.shadowMap.autoUpdate = false; row.noShadowPass = time(); g.renderer.shadowMap.autoUpdate = true
      for (const k of ['detail', 'solid', 'far', 'sunbeams', 'halos', 'ground', 'water']) { const o = get(k); o.forEach((x) => (x.visible = false)); row['-' + k] = time(); o.forEach((x) => (x.visible = true)) }
      const cg = root.children.find((o) => o.isGroup); cg.visible = false; row['-containers'] = time(); cg.visible = true
      const vis = root.visible; root.visible = false; row.empty = time(false); root.visible = vis
      out.push(n + ' ' + JSON.stringify(row))
    }
    return out
  }, SPOTS)
  console.log(r.join('\n'))
}
