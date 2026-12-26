// Running while aiming and firing, forwards and sideways: rows of 12 moments.   writes shots/sprint/aim-run<TAG>.jpg
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  await setup(t); const { run } = t
  const url = await run(() => { const g = window.__game, H = window.__h, T = g.THREE, src = g.renderer.domElement, n = 12, w = 185, h = 260, P = Math.PI, l = new T.HemisphereLight(0xffffff, 0x9a9088, 2.2); g.scene.add(l)
    const rows = [['aiming', { yaw: -P / 2, v: [3.8, 0], ads: true }, 0], ['firing', { yaw: -P / 2, v: [4.6, 0] }, 1], ['firing sideways', { yaw: 0, v: [4.6, 0] }, 1], ['smg reloading', { yaw: -P / 2, v: [4.6, 0], weapon: 'smg', reloading: true }, 0]], c = document.createElement('canvas'), k = src.width / src.clientWidth, z = 2.3; c.width = n * w; c.height = rows.length * h; const x = c.getContext('2d')
    rows.forEach(([name, o, fire], r) => { H.clear(); H.bare(true); const a = H.place(1, { x: -9, z: 15, ads: false, weapon: 'ar', ...o }); if (o.reloading) a.reloading = true; const b = () => g.soldiers.live.get(a).body
      for (let i = 0; i < 60 + n * 3; i++) { if (fire && i % 6 === 0) { const q = b(); q.anim.shot(q.spec || { kick: 1 }) }
        if (i >= 60 && (i - 60) % 3 === 0) { const p = a.position; H.cam([p.x, 1.1, p.z + 5.4], [p.x, 0.9, p.z], 30); g.step(1e-5, 1e-5); const j = (i - 60) / 3; x.drawImage(src, (src.width - w * k * z) / 2, (src.height - h * k * z) / 2, w * k * z, h * k * z, j * w, r * h, w, h); x.fillStyle = '#fff'; x.font = '600 12px sans-serif'; x.fillText(name, j * w + 5, r * h + 14) } g.step(1 / 60, 1 / 60) } })
    return c.toDataURL('image/jpeg', 0.9) })
  const f = `shots/sprint/aim-run${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
