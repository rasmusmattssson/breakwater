// A soldier running up and down the real stairs in the warehouse, from the side, close.   --query "only=soldiers,world&auto=1&manual=1&seed=7"   TAG= SP=5.5   writes shots/sprint/stairs<TAG>.jpg
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  await setup(t); const { run } = t
  const [url, log] = await run((SP) => {
    const g = window.__game, H = window.__h, src = g.renderer.domElement, n = 10, w = 210, h = 300, P = Math.PI, log = [], T = g.THREE
    const l = new T.HemisphereLight(0xffffff, 0xb0a8a0, 2.5); g.scene.add(l)
    const c = document.createElement('canvas'); c.width = n * w; c.height = 2 * h; const x = c.getContext('2d'), k = src.width / src.clientWidth, z = 2.0
    for (const [r, up] of [[0, 1], [1, 0]]) {
      H.clear(); const a = H.place(0, { x: up ? -7 : 6, y: up ? 0 : 3.2, z: 6.93, yaw: up ? -P / 2 : P / 2, v: [up ? SP : -SP, 0], sprint: true, ads: false, weapon: 'ar' })
      for (let i = 0; i < 400 && (up ? a.position.x < -2.7 : a.position.x > 1.5); i++) g.step(1 / 60, 1 / 60)
      for (let i = 0; i < n; i++) {
        const p = a.position; g.camera.near = 3.1; H.cam([p.x, p.y + 0.95, p.z - 3.9], [p.x, p.y + 0.62, p.z], 36); // near: cuts away the tree in front g.step(1e-5, 1e-5)
        x.drawImage(src, (src.width - w * k * z) / 2, (src.height - h * k * z) / 2, w * k * z, h * k * z, i * w, r * h, w, h); x.fillStyle = '#fff'; x.font = '600 13px sans-serif'; x.fillText(`${up ? 'up' : 'down'} ${a.position.y.toFixed(2)} m`, i * w + 5, r * h + 15)
        g.step(3 / 60, 1 / 60)
      }
      log.push([up ? 'up' : 'down', a.position.x.toFixed(2), a.position.y.toFixed(2)])
    }
    g.camera.near = 0.05; const q = g.physics.groundAt(-0.7, 6.93, 3, 4); log.push(['ground at x -0.7', q && +q.y.toFixed(3)]); return [c.toDataURL('image/jpeg', 0.92), log] }, +(process.env.SP || 5.5))
  const f = `shots/sprint/stairs${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f, JSON.stringify(log))
}
