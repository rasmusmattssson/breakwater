// How bright and how colourful each team is on screen, soldiers alone against a plain ground (0-255).   Compare with &models=code
import { setup, P } from './lib.mjs'
export default async (t) => {
  const { run, step } = t; await setup(t); const out = {}
  for (const [team, i] of [['blue', 0], ['red', 6]]) for (const [n, yaw] of [['front', P], ['side', P / 2], ['back', 0]]) {
    await run(([i, yaw]) => { window.__h.clear(); window.__h.place(i, { x: 0, z: 13, yaw }) }, [i, yaw]); await step(1.2)
    out[`${team} ${n}`] = await run(() => {
      const g = window.__game, H = window.__h, src = g.renderer.domElement; H.cam([0, 1.3, 18], [0, .95, 13], 26); H.bare(true)
      const grab = () => { g.step(1 / 60, 1 / 60); const c = document.createElement('canvas'); c.width = 400; c.height = 225; const x = c.getContext('2d'); x.drawImage(src, 0, 0, 400, 225); return x.getImageData(0, 0, 400, 225).data }
      const b = [...H.script.keys()][0], a = grab(), body = g.soldiers.live.get(b).body, m = body.mesh, k = m.geometry; body.gun.visible = false; m.visible = false; const off = m.castShadow; m.castShadow = false
      const s0 = g.soldiers.update; g.soldiers.update = () => {}; const e = grab(); g.soldiers.update = s0; m.castShadow = off; m.visible = body.gun.visible = true
      let n = 0, L = 0, S = 0; for (let p = 0; p < a.length; p += 4) { if (Math.floor(p / 4 / 400) > 205) continue; const d = Math.abs(a[p] - e[p]) + Math.abs(a[p + 1] - e[p + 1]) + Math.abs(a[p + 2] - e[p + 2]); if (d < 36) continue; const x = (p / 4) % 400; if (x < 150 || x > 250) continue; n++; L += .3 * a[p] + .59 * a[p + 1] + .11 * a[p + 2]; S += Math.max(a[p], a[p + 1], a[p + 2]) - Math.min(a[p], a[p + 1], a[p + 2]) }
      return { size: n, light: +(L / n).toFixed(1), colour: +(S / n).toFixed(1) }
    })
  }
  for (const k in out) console.log(k.padEnd(12), JSON.stringify(out[k]))
}
