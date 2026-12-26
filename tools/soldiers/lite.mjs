// Full and light version of the same soldier side by side, in the same pose and light, at the distance where they change (and closer, to see what differs).
//   DIST=14,5 I=0,5 WHO=0,1 node tools/shot.mjs --port 5213 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/soldiers/lite.mjs     -> shots/soldiers/lite.png
import fs from 'node:fs'
import { setup } from './lib.mjs'
const E = process.env
export default async (t) => {
  const { run } = t; await setup(t)
  const r = await run(async (o) => {
    const g = window.__game, H = window.__h, S = g.soldiers, src = g.renderer.domElement, w = 360, h = 640, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = o.dist.length * 3 * w; c.height = o.bots.length * h; const info = []
    H.bare(true)
    for (let i = 0; i < o.bots.length; i++) for (let k = 0; k < o.dist.length; k++) {
      H.clear(); const d = o.dist[k]; H.cam([0, 1.3, 13 - d], [0, 1.0, 13], 2 * Math.atan(1.1 / d) * 180 / Math.PI); g.step(0.05); const a = H.place(o.bots[i], { x: 0, z: 13, y: 0, yaw: Math.PI * 0 + 0.5, ads: k % 2 === 0, weapon: 'ar' }); g.step(1.2)
      const b = S.live.get(a).body, set = (far) => { b.mesh.layers.mask = b.head.layers.mask = far ? 0 : 1; b.lite.body.layers.mask = b.lite.head.layers.mask = far ? 5 : 4; b.mesh.material.userData.u.uFade.value = 0; b.lite.fade.value = 0 }
      const shots = []; for (const far of [false, true]) { set(far); g.renderer.render(g.scene, g.camera); const s = Math.min(src.width / w, src.height / h), p = document.createElement('canvas'); p.width = w; p.height = h; const q = p.getContext('2d'); q.drawImage(src, (src.width - w * s) / 2, (src.height - h * s) / 2, w * s, h * s, 0, 0, w, h); shots.push(q); x.drawImage(p, (k * 3 + (far ? 1 : 0)) * w, i * h) }
      const [p, q] = shots.map((s) => s.getImageData(0, 0, w, h)), out = x.createImageData(w, h); let sum = 0, n = 0; for (let j = 0; j < p.data.length; j += 4) { let e = 0; for (let m = 0; m < 3; m++) e += Math.abs(p.data[j + m] - q.data[j + m]); if (e > 6) { n++; sum += e / 3 } out.data[j] = out.data[j + 1] = out.data[j + 2] = Math.min(255, e); out.data[j + 3] = 255 }
      x.putImageData(out, (k * 3 + 2) * w, i * h); info.push(`soldier ${o.bots[i]} at ${d} m: average change ${(sum / Math.max(1, n)).toFixed(1)} of 255 on ${n} changed pixels`)
    }
    const tri = (m) => m.geometry.index.count / 3, all = ['blue', 'red'].flatMap((team) => S.looks[team].map((l, i) => `${team} ${i}: ${l.index.count / 3} full`)); const heads = S.bodies.map((b) => [b.head, b.lite.head].map(tri).join('/')).slice(0, 6), light = S.lite && ['blue', 'red'].map((team) => S.lite[team].map((l) => l.index.count / 3).join(' '))
    const g0 = S.looks.blue[0], fist = g0.userData.hands ? (g0.index.count - g0.userData.hands[1]) / 3 : 0 // the left hand is there twice, one of them is drawn
    const top = (list, k) => Math.max(...['blue', 'red'].flatMap((team) => list[team].map((l) => l.index.count / 3))) + Math.max(...S.bodies.map((b) => tri(k ? b.lite.head : b.head)))
    return { most: `${top(S.looks, 0) - fist} full (limit 18000), ${top(S.lite, 1)} light (limit 5000)`, url: c.toDataURL('image/png'), info, all: [...all, '\nheads', ...heads, '\nlight', ...(light || [])] }
  }, { dist: (E.DIST || '14,5').split(',').map(Number), bots: (E.I || '0,5').split(',').map(Number) })
  console.log('most triangles with the head: ' + r.most); console.log(r.info.join('\n')); console.log(r.all.join('   ')); fs.writeFileSync('shots/soldiers/lite.png', Buffer.from(r.url.split(',')[1], 'base64')); console.log('saved shots/soldiers/lite.png')
}
