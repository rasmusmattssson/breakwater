// The same soldiers, light and camera with the code-only and the Blender models.
//   OUT=code node tools/shot.mjs --query "only=world,soldiers,effects&auto=1&manual=1&seed=7&models=code" --script tools/compare.mjs     (OUT=blender without models=code)
import { setup, P } from './soldiers/lib.mjs'
export default async (t) => {
  const { run, step, page } = t, out = process.env.OUT || 'blender', want = (process.env.V || 'portrait,near,mid,far,squad').split(','); await setup(t, {})
  // open, sunlit places on the map: x, z, direction
  const PLACES = { portrait: [-32, -18, 5.5], near: [-32, -18, 5.5], squad: [2, 18, 5.24], mid: [6, 18, 4.97], far: [-32, 4, 0] }
  let cx, cz, look, f, r, face
  const go = (w) => { [cx, cz, look] = process.env.AT ? process.env.AT.split(',').map(Number) : PLACES[w]; f = [-Math.sin(look), -Math.cos(look)]; r = [Math.cos(look), -Math.sin(look)]; face = look + P } // face: looking back at the camera
  const at = (d, s) => ({ x: cx + f[0] * d + r[0] * s, z: cz + f[1] * d + r[1] * s })
  const pic = async (n, list, [d, h], [ld, lh], fov, wait = 1.3, side = 0) => {
    await run((l) => { window.__h.clear(); l.forEach(([i, o]) => window.__h.place(i, o)) }, list); await step(wait)
    const a = at(d, side), b = at(ld, 0); await run((x) => window.__h.cam(...x), [[a.x, h, a.z], [b.x, lh, b.z], fov]); await step(1 / 60); await page.screenshot({ path: `${process.env.DIR || 'shots/compare'}/${out}-${n}.png` }); console.log('saved', out, n)
  }
  for (const w of want) {
    go(w)
    if (w === 'portrait') await pic(w, [[0, { ...at(2.2, 0.05), yaw: face - 0.55, ads: false }]], [0, 1.6], [2.2, 1.36], 34)
    if (w === 'near') await pic(w, [[0, { ...at(3.5, -0.6), yaw: face - 0.5, ads: false }], [6, { ...at(3.5, 0.75), yaw: face + 0.7 }]], [0, 1.62], [3.5, 1.0], 38)
    if (w === 'mid') await pic(w, [[0, { ...at(12, -1.6), yaw: face - 0.4 }], [1, { ...at(10.6, 0.1), yaw: face + 0.6, crouch: true }], [6, { ...at(12, 1.6), yaw: face + 0.3, ads: false }]], [0, 1.62], [12, 1.0], 38)
    if (w === 'far') await pic(w, [[0, { ...at(28, -2.4), yaw: face - 0.4 }], [6, { ...at(28, 0), yaw: face + 0.6 }], [7, { ...at(28, 2.2), yaw: face + 0.3, ads: false }]], [0, 1.62], [28, 1.0], 38)
    if (w === 'squad') await pic(w, [[5, { ...at(4.2, -1.5), yaw: face - 0.25 }], [6, { ...at(5.4, -0.1), yaw: face + 0.15, ads: false }], [7, { ...at(4.4, 1.35), yaw: face + 0.35, crouch: true }], [8, { ...at(7.5, 1.4), yaw: face - 0.2, ads: false }]], [0, 1.5], [4.6, 0.98], 44)
  }
}
