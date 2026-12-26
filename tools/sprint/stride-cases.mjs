// Running in places that are not flat and straight: rows of 12 moments.   writes shots/sprint/stride-cases<TAG>.jpg
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  await setup(t); const { run } = t
  const url = await run(() => {
    const g = window.__game, H = window.__h, T = g.THREE, src = g.renderer.domElement, n = 12, w = 185, h = 260, P = Math.PI, l = new T.HemisphereLight(0xffffff, 0x9a9088, 2.2); g.scene.add(l)
    const rows = [
      ['ramp up', { x: 0, z: 15.5, yaw: 0, v: [0, -6.2], sprint: true }, 0.55, 0.05, 1], ['ramp down', { x: 0, y: 3, z: 1, yaw: P, v: [0, 6.2], sprint: true }, 0.42, 0.05, 1],
      ['strafe', { x: -12, z: 15, yaw: 0, v: [4.6, 0] }, 1, 0.05, 0], ['diagonal', { x: -12, z: 15, yaw: -P / 4, v: [4.6, 0] }, 1, 0.05, 0], ['backwards', { x: 12, z: 15, yaw: -P / 2, v: [-4.6, 0] }, 1, 0.05, 0],
      ['curve', { x: -8, z: 17, yaw: -P / 2, v: [6.5, 0], sprint: true, each: (a, dt) => { a.yaw += 2.2 * dt; const s = H.script.get(a); s.v = [-Math.sin(a.yaw) * 6.5, -Math.cos(a.yaw) * 6.5] } }, 0.6, 0.05, 0],
      ['walk to run', { x: -10, z: 15, yaw: -P / 2, v: [1.5, 0], sprint: false, each: (a, dt) => { const s = H.script.get(a); s.v = [Math.min(6.5, s.v[0] + 5 * dt), 0]; a.sprinting = s.v[0] > 4.6 } }, 0.05, 0.09, 0],
    ]
    const c = document.createElement('canvas'); c.width = n * w; c.height = rows.length * h; const x = c.getContext('2d'), k = src.width / src.clientWidth, z = 2.3
    rows.forEach(([name, o, warm, dt, side], r) => {
      H.clear(); H.bare(!side); const a = H.place(0, { ads: false, weapon: 'ar', ...o }); if (o.y) a.position.y = o.y; g.step(warm, 1 / 60)
      for (let i = 0; i < n; i++) {
        const p = a.position; if (side) H.cam([p.x + 5.4, p.y + 1.1, p.z], [p.x, p.y + 0.9, p.z], 30); else H.cam([p.x, p.y + 1.1, p.z + 5.4], [p.x, p.y + 0.9, p.z], 30); g.step(1e-5, 1e-5)
        x.drawImage(src, (src.width - w * k * z) / 2, (src.height - h * k * z) / 2, w * k * z, h * k * z, i * w, r * h, w, h); x.fillStyle = '#fff'; x.font = '600 12px sans-serif'; x.fillText(`${name} ${Math.hypot(a.velocity.x, a.velocity.z).toFixed(1)} m/s`, i * w + 5, r * h + 14); g.step(dt, 1 / 60) }
    })
    return c.toDataURL('image/jpeg', 0.9) })
  const f = `shots/sprint/stride-cases${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
