// The real match with everything loaded, sprinting: what the player sees, 4 moments of one stride for each gun.   GUN=ar,smg TAG=   writes shots/sprint/ingame-gun<TAG>.jpg
import fs from 'node:fs'
export default async (t) => {
  const guns = (process.env.GUN || 'ar,smg').split(','); await t.step(2)
  const url = await t.run((guns) => { const g = window.__game, src = g.renderer.domElement, w = 640, h = 360, n = 3, c = document.createElement('canvas'); c.width = n * w; c.height = guns.length * h; const x = c.getContext('2d'), a = g.player.actor
    guns.forEach((id, r) => { g.weapons.setLoadout ? 0 : 0; const st = g.weapons; try { (st.give || st.equip || (() => {}))(id) } catch {}
      if (a.weaponId !== id) { g.input.set('swap', true); g.step(0.05, 1 / 60); g.input.set('swap', false); g.step(1.2, 1 / 60) }
      const o = a.position; let best = 0, by = 0; for (let k = 0; k < 24; k++) { const y = k * Math.PI / 12, d = new g.THREE.Vector3(-Math.sin(y), 0, -Math.cos(y)), q = g.physics.raycast(new g.THREE.Vector3(o.x, o.y + 0.6, o.z), d, 60), l = q ? q.distance ?? q.t ?? 0 : 60; if (l > best) { best = l; by = y } }
      a.yaw = by; a.pitch = -0.03; g.input.set('forward', true); g.input.set('sprint', true); g.step(0.7, 1 / 60)
      for (let i = 0; i < n; i++) { x.drawImage(src, i * w, r * h, w, h); x.fillStyle = '#fff'; x.font = '600 14px sans-serif'; x.fillText(`${a.weaponId} ${g.player.speed?.toFixed(1)} m/s`, i * w + 8, r * h + 18); g.step(0.117, 1 / 60) } g.input.set('forward', false); g.input.set('sprint', false); g.step(0.5, 1 / 60) })
    return c.toDataURL('image/jpeg', 0.92) }, guns)
  const f = `shots/sprint/ingame-gun${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
