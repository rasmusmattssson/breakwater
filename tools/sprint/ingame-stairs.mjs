// The real match with everything loaded: soldiers on stairs and slopes, followed for half a second from the side.   TAG=   writes shots/sprint/ingame-stairs<TAG>.jpg
import fs from 'node:fs'
export default async (t) => {
  await t.step(4)
  const r = await t.run(() => { const g = window.__game, V = g.THREE.Vector3, src = g.renderer.domElement, w = 230, h = 300, N = 9, c = document.createElement('canvas'); c.width = N * w; c.height = 4 * h; const x = c.getContext('2d'), k = src.width / src.clientWidth; document.getElementById('ui').style.display = 'none'
    const C = g.camera, p = new V(), q = new V(), Y = new Map(), used = new Map(); let row = 0; g.player.update = () => {}; const log = []
    const see = (a, an) => { const f = Math.atan2(-a.velocity.x, -a.velocity.z) + an; q.set(a.position.x, a.position.y + 0.85, a.position.z); p.set(q.x - Math.sin(f) * 4.4, q.y + 0.4, q.z - Math.cos(f) * 4.4); return g.physics.lineClear(p, q) }
    const climb = (a) => { const y = Y.get(a) || [a.position.y, 0]; const d = a.position.y - y[0]; Y.set(a, [a.position.y, y[1] * 0.8 + d * 0.2]); return Y.get(a)[1] }
    for (let i = 0; i < 6000 && row < 4; i++) { g.step(1 / 30, 1 / 60); let hit = null, an = 0
      for (const a of g.actors.list) { if (!a.isBot || !a.alive) { Y.delete(a); continue } const v = climb(a); if (!hit && a.grounded && Math.abs(v) > 0.03 && Math.abs(v) < 0.2 && Math.hypot(a.velocity.x, a.velocity.z) > 3.5 && i - (used.get(a) ?? -999) > 200) for (const s of [1.4, -1.4]) if (see(a, s)) { hit = a; an = s; log.push(`${a.weaponId} ${v > 0 ? 'up' : 'down'} ${Math.hypot(a.velocity.x, a.velocity.z).toFixed(1)} m/s`); break } }
      if (!hit) continue; used.set(hit, i); const fov = C.fov; C.fov = 34; C.updateProjectionMatrix(); let n = 0
      for (; n < N && hit.alive && see(hit, an); n++) { C.position.copy(p); C.lookAt(q); C.updateMatrixWorld(); g.step(1e-4, 1e-4); const z = 2.0; x.drawImage(src, (src.width - w * k * z) / 2, (src.height - h * k * z) / 2, w * k * z, h * k * z, n * w, row * h, w, h); x.fillStyle = '#fff'; x.font = '600 13px sans-serif'; x.fillText(log[log.length - 1], n * w + 6, row * h + 16); g.step(1 / 20, 1 / 60) }
      C.fov = fov; C.updateProjectionMatrix(); if (n >= 7) row++ }
    return [c.toDataURL('image/jpeg', 0.92), row, log] })
  const f = `shots/sprint/ingame-stairs${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(r[0].split(',')[1], 'base64')); console.log('saved', f, r[1], r[2].join(' | '))
}
