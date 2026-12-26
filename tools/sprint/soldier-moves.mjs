// The other soldiers going into and out of a run: 10 moments each, one row per movement, and the largest one-frame jump of any joint.
//   GUN=smg node tools/shot.mjs --port 5212 --query "only=soldiers,weapons&auto=1&manual=1&bots=11&god=1" --script tools/sprint/soldier-moves.mjs
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  await setup(t); await t.run(() => window.__h.bare(true)); const id = process.env.GUN || 'smg'
  const r = await t.run((id) => { const g = window.__game, H = window.__h, V = g.THREE.Vector3, src = g.renderer.domElement, n = 10, w = 190, h = 250, c = document.createElement('canvas'), x = c.getContext('2d'), k = src.width / src.clientWidth, zoom = 2.6, E = -Math.PI / 2, D = 1 / 60, notes = []
    const run = { x: -12, z: 16, yaw: E, v: [6.5, 0], ads: false, sprint: true, weapon: id }, still = { x: -4, z: 16, yaw: E, v: [0, 0], ads: false, weapon: id }
    const M = [
      ['to aim', run, 0.045, (a, o) => { a.sprinting = false; a.ads = true; o.v = [3, 0] }],
      ['start', still, 0.06, (a, o) => { a.sprinting = true; o.v = [6.5, 0] }],
      ['stop', run, 0.05, (a, o) => { a.sprinting = false; o.v = [0, 0] }],
      ['reload', run, 0.2, (a) => { a.reloading = true }],
      ['turn', run, 0.05, (a, o) => { o.v = [0, -6.5]; a.yaw = 0 }],
      ['dies', run, 0.09, (a) => { g.combat.damage(a, 500, { attacker: null, weaponId: 'ar', part: 'torso', dir: new V(-1, 0, 0.2).normalize(), point: new V(a.position.x, 1.25, a.position.z) }) }],
    ]
    c.width = n * w; c.height = M.length * h; x.font = '600 13px sans-serif'
    M.forEach(([name, o0, dt, go], row) => { const o = { ...o0 }; H.clear(); const a = H.place(2, o); g.step(0.9, D); const b = g.soldiers.live.get(a).body; go(a, o); let worst = 0, prev = null, at = 0, T = 0
      for (let i = 0; i < n; i++) { const q = g.soldiers.corpses.length && !a.alive ? g.soldiers.corpses.at(-1).rag.center : a.position; H.cam([q.x + 0.9, 1.3, q.z + 5.2], [q.x, 0.88, q.z], 30); g.step(1e-4, 1e-4); x.drawImage(src, (src.width - w * k * zoom) / 2, (src.height - h * k * zoom) / 2, w * k * zoom, h * k * zoom, i * w, row * h, w, h); x.fillStyle = '#fff'; x.fillText(`${name} ${T.toFixed(2)}`, i * w + 5, row * h + 15)
        let s = 0; while (s < dt - 1e-6) { const d = Math.min(D, dt - s); g.step(d, d); s += d; T += d; if (a.alive && d > 0.9 * D) { const p = b.skel.pos.map((v) => v.clone().sub(a.position)); if (prev) p.forEach((v, j) => { const m = v.distanceTo(prev[j]); if (m > worst) { worst = m; at = `${b.skel.bones[j].name} ${T.toFixed(2)}` } }); prev = p } else prev = null } }
      notes.push(`${name}: largest joint move ${(worst * 100).toFixed(1)} cm (${at})`) })
    return { url: c.toDataURL('image/jpeg', 0.92), notes } }, id)
  const f = `shots/sprint/soldier-moves-${id}${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(r.url.split(',')[1], 'base64')); console.log('saved', f); console.log(r.notes.join('\n'))
}
