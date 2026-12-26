// The real match with everything loaded: other soldiers caught in the middle of a run, from the side, 3 to 6 m away.   writes shots/sprint/ingame-soldiers.jpg
import fs from 'node:fs'
export default async (t) => {
  await t.step(6)
  const url = await t.run(() => { const g = window.__game, V = g.THREE.Vector3, src = g.renderer.domElement, w = 480, h = 400, c = document.createElement('canvas'); c.width = 4 * w; c.height = 2 * h; const x = c.getContext('2d'), k = src.width / src.clientWidth; document.getElementById('ui').style.display = 'none'; Object.defineProperty(g.viewScene, 'visible', { get: () => false, set() {} })
    let n = 0; const last = new Map(), p = new V(), q = new V()
    for (let i = 0; i < 900 && n < 8; i++) { g.step(1 / 30, 1 / 60); for (const a of g.actors.list) { if (n >= 8 || !a.isBot || !a.alive || !a.sprinting || a.crouching || !a.grounded || i - (last.get(a) ?? -99) < 60 || Math.hypot(a.velocity.x, a.velocity.z) < 6) continue
      const s = n % 2 ? 1 : -1, f = Math.atan2(-a.velocity.x, -a.velocity.z) + s * (n % 3 ? 1.35 : 0.6); q.set(a.position.x, a.position.y + 0.95, a.position.z); p.set(q.x - Math.sin(f) * 4.4, q.y + 0.35, q.z - Math.cos(f) * 4.4); if (!g.physics.lineClear(p, q)) continue
      last.set(a, i); const C = g.camera, o = [C.position.clone(), C.quaternion.clone(), C.fov], up = g.player.update; g.player.update = () => {}; C.fov = 32; C.updateProjectionMatrix(); C.position.copy(p); C.lookAt(q); C.updateMatrixWorld(); g.step(1e-4, 1e-4)
      const z = 2.0; x.drawImage(src, (src.width - w * k * z) / 2, (src.height - h * k * z) / 2, w * k * z, h * k * z, (n % 4) * w, Math.floor(n / 4) * h, w, h); x.fillStyle = '#fff'; x.font = '600 14px sans-serif'; x.fillText(a.weaponId, (n % 4) * w + 8, Math.floor(n / 4) * h + 18); n++
      g.player.update = up; C.position.copy(o[0]); C.quaternion.copy(o[1]); C.fov = o[2]; C.updateProjectionMatrix() } }
    return c.toDataURL('image/jpeg', 0.92) })
  fs.writeFileSync('shots/sprint/ingame-soldiers.jpg', Buffer.from(url.split(',')[1], 'base64')); console.log('saved shots/sprint/ingame-soldiers.jpg')
}
