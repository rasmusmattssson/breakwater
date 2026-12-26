// Pictures of the ship from fixed places, with triangles and draw calls of the whole frame, and what the ship's own meshes cost (hidden against shown).
//   ONLY=quay,bridge TAG=after node tools/shot.mjs --port 5224 --query "auto=1&manual=1&god=1&bots=0&seed=7" --script tools/ship/look.mjs      -> shots/ship/<tag>-<name>.png
import fs from 'node:fs'
const E = 1.64, D = 2.2 + E, U = 4.9 + E, B = 7.4 + E
export const VIEWS = {
  // from the port
  quay: [[-38, E, 15.5], [-14, 2.6, 25]], quayMid: [[0.5, E, 17.9], [-9, 3.6, 25]], hull: [[-9.5, E, 18.7], [-7.0, 0.7, 20.5]], hullBow: [[36, E, 18.2], [43.5, 0.9, 22.5]], yard: [[-31, E, -17.8], [-6, 4, 20]], yardGap: [[14, E, 2], [6, 5, 25]], crane: [[-20.6, 5.65 + E, 15.9], [-10, 3.6, 27]], far: [[0, 5.2 + E, -6], [0, 5, 26]],
  // on deck
  deckW: [[-37, D, 22.6], [-12, 3.6, 25.5]], deckE: [[36.5, D, 28.6], [14, 4.2, 25]], deckDown: [[-17, D, 24.5], [-18.6, 2.2, 26.2]], side: [[-13.5, D, 22.0], [2, 3.4, 22.2]], sideSea: [[13.5, D, 31.2], [-4, 3.2, 31.4]], bow: [[29.5, D, 24.6], [40, 2.6, 26.8]], stairs: [[-19.5, D, 27.6], [-12, 4.4, 28.6]],
  wall: [[-9.6, D, 21.9], [-8.2, 3.5, 23.2]], bulwark: [[-16.0, D, 21.9], [-17.0, 2.7, 20.55]],
  // turret from 1 m and from a few steps away
  gunFar: [[-17, D, 23.0], [-24.5, 3.6, 26.5]], gun: [[-21.4, D, 24.0], [-23.2, 3.6, 25.4]], gunFront: [[-28.6, D, 24.2], [-26.0, 3.9, 26.0]], gunE: [[19.0, D, 30.4], [24.5, 3.8, 26.5]], muzzle: [[-29.0, D, 28.6], [-29.4, 4.7, 26.6]], drum: [[-27.3, D + .2, 25.2], [-25.9, 4.3, 26.3]], roofGun: [[-20.6, 6.6, 29.8], [-24.6, 4.6, 26.4]], gunSide: [[-24.0, D, 22.9], [-24.6, 3.7, 24.8]],
  // rooms and bridge, close by
  dinner: [[-7.35, D - .12, 28.75], [-8.75, 3.35, 27.7]], bench: [[7.35, D - .12, 28.7], [8.75, 3.35, 27.7]], shelf: [[7.0, D, 25.3], [7.9, 3.4, 23.8]], stove: [[-8.0, D, 25.2], [-7.3, 3.2, 23.8]], chart: [[0.7, D, 27.0], [0, 3.2, 25.5]], racks: [[-0.9, D, 27.1], [0.1, 3.3, 28.3]], wheelNear: [[0.5, U - .1, 25.9], [-0.1, 5.75, 24.8]], tele: [[-0.7, U, 25.6], [-1.2, 6.2, 24.6]], shells: [[-26.4, D, 22.1], [-27.6, 2.9, 23.4]], snowman: [[-40, D, 25.3], [-42.2, 3.2, 26.5]], wreath: [[-39.6, 2.4, 18.4], [-42.3, 1.0, 22.6]], far21: [[-33.0, 3.84, 26.5], [-12.0, 3.6, 26]], far22: [[33.0, 3.84, 23.5], [12.0, 3.6, 25]], name: [[-24.6, 1.64, 14.2], [-23.6, 1.3, 20.5]], nameEast: [[24.6, 1.64, 14.2], [23.6, 1.3, 20.5]], nameHigh: [[-24, 3.4, 11.5], [-23.6, 1.2, 20.5]], mastFar: [[-7.5, 6.54, 24.6], [0, 12.2, 28.2]], corner: [[-13.4, 3.84, 22.3], [-12.0, 3.4, 23.3]], cornerSea: [[13.4, 3.84, 30.8], [12.0, 3.4, 29.7]], steam: [[-15.5, 7.0, 20.5], [-9.5, 10.2, 26.3]], quayW: [[-22, E, 17.4], [-17, 2.6, 20.5]], mast: [[5.5, U, 23.8], [0, 12, 28]],
  roomA: [[-3.9, D, 28.9], [0.8, 3.1, 25.0]], roomA2: [[3.6, D, 23.9], [-2, 3.0, 28.2]], roomW: [[-5.2, D, 28.9], [-9.6, 3.0, 25.0]], roomW2: [[-11.2, D, 25.0], [-6.2, 2.9, 26.4]], roomE: [[5.2, D, 28.9], [9.6, 3.0, 25.0]], roomE2: [[11.2, D, 25.0], [6.2, 2.9, 26.4]],
  wheel: [[-2.7, U, 28.0], [0.6, 5.9, 24.6]], upper: [[-11, U, 24.6], [0, 6.6, 26]], bridge: [[1.2, B, 27.4], [-0.6, 8.2, 24.4]], bridgeOut: [[0.9, B, 27], [-14, 3, 6]], console: [[0, B, 25.7], [0, 8.4, 24.6]], over: [[-22, 13, 40], [0, 4, 26]],
}
export default async ({ page, run }) => {
  const only = process.env.ONLY?.split(','), tag = process.env.TAG || 'now', rows = []; fs.mkdirSync('shots/ship', { recursive: true })
  if (process.env.AIM) await run((a) => { const g = window.__game, w = g.world; w.shipGuns.aim(g.camera.position.clone().set(...a)); for (let i = 0; i < 200; i++) w.update(1 / 60) }, process.env.AIM.split(',').map(Number)) // AIM=-10,1,0: turrets turned towards that point
  for (const [n, [p, q, f]] of Object.entries(VIEWS)) {
    if (only && !only.some((o) => (o.endsWith('*') ? n.startsWith(o.slice(0, -1)) : n === o))) continue
    const r = await run(([p, t, f]) => {
      const g = window.__game, c = g.camera, i = g.renderer.info, s = g.world.ship?.group, aim = () => { c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...t); c.fov = f; c.updateProjectionMatrix(); c.updateMatrixWorld() }
      const draw = () => { let T = 0, C = 0; for (let k = 0; k < 2; k++) { g.world.update(1 / 60); aim(); i.reset(); g.post.render(1 / 60); T = Math.max(T, i.render.triangles); C = Math.max(C, i.render.calls) } return [T, C] }
      g.step(1 / 60); g.uiRoot.style.display = 'none'; g.viewScene.visible = false; aim()
      let own = null; if (s) { s.visible = false; const o = draw(); s.visible = true; own = o } const all = draw()
      return { all, own: own && [all[0] - own[0], all[1] - own[1]] }
    }, [p, q, f || 62])
    await page.screenshot({ path: `shots/ship/${tag}-${n}.png` })
    rows.push(`${n.padEnd(10)} ${(r.all[0] / 1e6).toFixed(3)}M ${r.all[1]}${r.own ? `   ship ${(r.own[0] / 1e3).toFixed(0)}k ${r.own[1]}` : ''}`)
  }
  console.log(rows.join('\n')); fs.writeFileSync(`shots/ship/${tag}-numbers${process.env.PART || ""}.txt`, rows.join('\n') + '\n')
}
