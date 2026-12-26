// The real match with everything loaded: three soldiers followed through one stride, from the side, from ahead and from behind.   TAG=   writes shots/sprint/ingame-strip<TAG>.jpg
import fs from 'node:fs'
export default async (t) => {
  await t.step(6)
  const url = await t.run(() => { const g = window.__game, V = g.THREE.Vector3, src = g.renderer.domElement, w = 230, h = 300, N = 9, c = document.createElement('canvas'); c.width = N * w; c.height = 3 * h; const x = c.getContext('2d'), k = src.width / src.clientWidth; document.getElementById('ui').style.display = 'none'
    const C = g.camera, up = g.player.update, p = new V(), q = new V(), A = [1.4, 0.35, 2.8]; let row = 0; g.player.update = () => {}
    const see = (a, an) => { const f = Math.atan2(-a.velocity.x, -a.velocity.z) + an; q.set(a.position.x, a.position.y + 0.92, a.position.z); p.set(q.x - Math.sin(f) * 4.6, q.y + 0.3, q.z - Math.cos(f) * 4.6); return g.physics.lineClear(p, q) }
    const ok = (a) => a.isBot && a.alive && a.sprinting && !a.crouching && a.grounded && Math.hypot(a.velocity.x, a.velocity.z) > 6
    for (let i = 0; i < 1500 && row < 3; i++) { g.step(1 / 30, 1 / 60)
      const a = g.actors.list.find((b) => ok(b) && see(b, A[row])); if (!a) continue
      const shots = []; let n = 0; const fov = C.fov; C.fov = 34; C.updateProjectionMatrix()
      for (; n < N && ok(a) && see(a, A[row]); n++) { C.position.copy(p); C.lookAt(q); C.updateMatrixWorld(); g.step(1e-4, 1e-4); const z = 2.0; x.drawImage(src, (src.width - w * k * z) / 2, (src.height - h * k * z) / 2, w * k * z, h * k * z, n * w, row * h, w, h); x.fillStyle = '#fff'; x.font = '600 13px sans-serif'; x.fillText(a.weaponId, n * w + 6, row * h + 16); g.step(1 / 15, 1 / 60) }
      C.fov = fov; C.updateProjectionMatrix(); if (n === N) row++ }
    return c.toDataURL('image/jpeg', 0.92) })
  const f = `shots/sprint/ingame-strip${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
}
