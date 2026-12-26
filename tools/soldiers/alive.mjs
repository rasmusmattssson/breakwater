// What a face does by itself in the game: ready, aiming, just after a shot, mid-blink, and dead. Also counts blinks and gaze jumps over 20 s.
//   node tools/shot.mjs --port 5213 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/soldiers/alive.mjs     -> shots/soldiers/alive.png
import fs from 'node:fs'
import { setup, P } from './lib.mjs'
export default async (t) => {
  const { run } = t; await setup(t)
  const r = await run((o) => {
    const g = window.__game, H = window.__h, S = g.soldiers, T = g.THREE, src = g.renderer.domElement, w = 420, h = 420, c = document.createElement('canvas'), x = c.getContext('2d'), log = []; c.width = 5 * w; c.height = o.bots.length * h
    const draw = (col, row, b, dist = 0.95) => { const hp = b.skel.pos[4], hq = b.skel.quat[4], e = new T.Vector3(0, 0.075, -0.05).applyQuaternion(hq).add(hp), d = new T.Vector3(-0.55, 0.05, -1).applyQuaternion(hq).normalize(); H.cam(e.clone().addScaledVector(d, dist).toArray(), e.toArray(), 22); g.renderer.render(g.scene, g.camera); const s = Math.min(src.width / w, src.height / h); x.drawImage(src, (src.width - w * s) / 2, (src.height - h * s) / 2, w * s, h * s, col * w, row * h, w, h) }
    H.bare(true)
    o.bots.forEach((i, row) => {
      H.clear(); H.cam([0, 1.6, 11], [0, 1.5, 13]); g.step(0.1); const a = H.place(i, { x: 0, z: 13, y: 0, yaw: 0.6, ads: false }); g.step(1); const b = S.live.get(a).body, u = b.face.u; draw(0, row, b)
      a.ads = true; g.step(1); draw(1, row, b); b.anim.shot(b.spec); g.step(0.12, 1 / 60); draw(2, row, b)
      a.ads = false; let blinks = 0, jumps = 0, was = 0, gx = 0, drawn = false, most = 0; for (let k = 0; k < 1200; k++) { g.step(1 / 60, 1 / 60); const v = u.uFace.value.x, q = u.uGaze.value.x; most = Math.max(most, Math.abs(q)); if (v > 0.5 && was <= 0.5) blinks++; if (Math.abs(q - gx) > 0.02) jumps++; if (v > 0.8 && !drawn) { draw(3, row, b); drawn = true } was = v; gx = q }
      log.push(`soldier ${i}: ${blinks} blinks and ${jumps} frames of eye movement in 20 s, eyes turn at most ${(most * 57.3).toFixed(0)} degrees`)
      a.health = 0; a.alive = false; g.events.emit('kill', { victim: a, dir: new T.Vector3(0, 0, 1), part: 'torso', point: a.position.clone().setY(1.2), weaponId: 'ar' }); g.step(2.5); const d = S.corpses.at(-1); if (d) { const hp = d.skel.pos[4], hq = d.skel.quat[4], n = new T.Vector3(0, 0.075, -0.05).applyQuaternion(hq).add(hp), f = new T.Vector3(-0.3, 0.1, -1).applyQuaternion(hq); f.y = Math.max(0.55, f.y); f.normalize(); H.cam(n.clone().addScaledVector(f, 1.1).toArray(), n.toArray(), 26); g.renderer.render(g.scene, g.camera); const s = Math.min(src.width / w, src.height / h); x.drawImage(src, (src.width - w * s) / 2, (src.height - h * s) / 2, w * s, h * s, 4 * w, row * h, w, h); log.push(`   dead: lids ${d.face.u.uFace.value.x.toFixed(2)}`) }
    })
    return { url: c.toDataURL('image/png'), log }
  }, { bots: (process.env.I || '0,6').split(',').map(Number) })
  console.log(r.log.join('\n')); fs.writeFileSync('shots/soldiers/alive.png', Buffer.from(r.url.split(',')[1], 'base64')); console.log('saved shots/soldiers/alive.png')
}
