// Close look at the arms and the gun while running: one row per weapon, front, front-left, front-right at three moments.   GUN=pistol,shotgun TAG=   writes shots/sprint/arms<TAG>.jpg
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  await setup(t); const { run } = t, guns = (process.env.GUN || 'ar,smg,shotgun,sniper,pistol').split(',')
  const url = await run((guns) => {
    const g = window.__game, H = window.__h, T = g.THREE, src = g.renderer.domElement, w = 240, h = 260, l = new T.HemisphereLight(0xffffff, 0x9a9088, 2.2); g.scene.add(l)
    const c = document.createElement('canvas'); c.width = 9 * w; c.height = guns.length * h; const x = c.getContext('2d'), k = src.width / src.clientWidth
    guns.forEach((gun, r) => { H.clear(); H.bare(true); const a = H.place(0, { x: -8, z: 15, yaw: -Math.PI / 2, v: [6.5, 0], sprint: true, ads: false, weapon: gun }); g.step(0.8, 1 / 60)
      for (let i = 0; i < 9; i++) { const p = a.position, an = [0, 0.75, -0.75][i % 3], e = 2.6; H.cam([p.x + Math.cos(an) * e, p.y + 1.35, p.z - Math.sin(an) * e], [p.x, p.y + 1.2, p.z], 30); g.step(1e-5, 1e-5)
        x.drawImage(src, (src.width - w * k * 2.2) / 2, (src.height - h * k * 2.2) / 2, w * k * 2.2, h * k * 2.2, i * w, r * h, w, h); x.fillStyle = '#fff'; x.font = '600 12px sans-serif'; x.fillText(`${gun} ${['front', 'his left', 'his right'][i % 3]}`, i * w + 5, r * h + 14); if (i % 3 === 2) g.step(0.1, 1 / 60) } })
    return c.toDataURL('image/jpeg', 0.9) }, guns)
  const f = `shots/sprint/arms${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
