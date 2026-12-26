// Standing, aiming, aiming up, crouched, walking and reloading, one row per weapon.   GUN=ar,pistol TAG=   writes shots/sprint/poses<TAG>.jpg
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  await setup(t); const { run } = t, guns = (process.env.GUN || 'ar,smg,shotgun,sniper,pistol').split(',')
  const url = await run((guns) => {
    const g = window.__game, H = window.__h, T = g.THREE, src = g.renderer.domElement, w = 240, h = 260, l = new T.HemisphereLight(0xffffff, 0x9a9088, 2.2); g.scene.add(l)
    const P = [['stands', { ads: false }], ['aims', { ads: true }], ['aims up', { ads: true, pitch: 0.6 }], ['crouch aims', { ads: true, crouch: true }], ['walks', { ads: false, v: [2, 0] }], ['walks, aims', { ads: true, v: [2, 0] }], ['jogs', { ads: false, v: [4.6, 0] }], ['reloads', { ads: false, reload: true }]]
    const c = document.createElement('canvas'); c.width = P.length * w; c.height = guns.length * h; const x = c.getContext('2d'), k = src.width / src.clientWidth, e = 4.0
    guns.forEach((gun, r) => P.forEach(([name, o], i) => { H.clear(); H.bare(true); const a = H.place(0, { x: -3, z: 15, yaw: -Math.PI / 2, ...o, weapon: gun }); if (o.crouch) a.crouching = true; if (o.reload) a.reloading = true; g.step(0.7, 1 / 60)
      const p = a.position, y = o.crouch ? 0.8 : 1.15; H.cam([p.x + 0.75 * e, p.y + 1.35, p.z - 0.66 * e], [p.x + 0.15, p.y + y, p.z], 30); g.step(1e-5, 1e-5)
      x.drawImage(src, (src.width - w * k * 2.2) / 2, (src.height - h * k * 2.2) / 2, w * k * 2.2, h * k * 2.2, i * w, r * h, w, h); x.fillStyle = '#fff'; x.font = '600 12px sans-serif'; x.fillText(`${gun} ${name}`, i * w + 5, r * h + 14) }))
    return c.toDataURL('image/jpeg', 0.9) }, guns)
  const f = `shots/sprint/poses${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
