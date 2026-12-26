// The real change between full and light version: the camera backs away from 10 to 14 m past an aiming soldier, one picture every 0.04 s.
//   I=5 node tools/shot.mjs --port 5213 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/soldiers/swap.mjs     -> shots/soldiers/swap.png
import fs from 'node:fs'
import { setup } from './lib.mjs'
export default async (t) => {
  await setup(t)
  const r = await t.run((bots) => {
    const g = window.__game, H = window.__h, S = g.soldiers, src = g.renderer.domElement, w = 300, h = 560, N = 9, c = document.createElement('canvas'), x = c.getContext('2d'), log = []; c.width = N * w; c.height = bots.length * h; H.bare(true)
    bots.forEach((i, row) => {
      H.clear(); H.cam([0, 1.4, 3], [0, 1, 13], 70); g.step(0.1); const a = H.place(i, { x: 0, z: 13, y: 0, yaw: 0.5, ads: true }); g.step(1.2); const b = S.live.get(a).body
      for (let k = 0; k < N; k++) { const d = k < 1 ? 10 : 11.7 + k * 0.12; H.cam([0, 1.4, 13 - d], [0, 1.0, 13], 70); g.step(0.04, 0.04); const s = src.height / 1.9 / (2 * d * Math.tan(70 * Math.PI / 360)) * 1.9, px = src.height / (2 * d * Math.tan(70 * Math.PI / 360)), sh = 2.1 * px, sw = sh * w / h; x.drawImage(src, src.width / 2 - sw / 2, src.height / 2 - sh / 2, sw, sh, k * w, row * h, w, h); log.push(`${d.toFixed(2)} m: ${Math.round(b.lite.x * 100)}% light`) }
    })
    return { url: c.toDataURL('image/png'), log }
  }, (process.env.I || '0,5').split(',').map(Number))
  console.log(r.log.join(', ')); fs.writeFileSync('shots/soldiers/swap.png', Buffer.from(r.url.split(',')[1], 'base64')); console.log('saved shots/soldiers/swap.png')
}
