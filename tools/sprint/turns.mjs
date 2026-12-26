// Stopping and turning round while running: rows of 14 moments, and per case the worst numbers for three soldiers.   writes shots/sprint/turns<TAG>.jpg
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  await setup(t); const { run } = t
  const out = await run(async () => {
    const g = window.__game, H = window.__h, T = g.THREE, { B } = await import('/src/soldiers/rig.js'), src = g.renderer.domElement, n = 14, w = 160, h = 230, P = Math.PI, l = new T.HemisphereLight(0xffffff, 0x9a9088, 2.2); g.scene.add(l)
    const cases = [
      ['sprint to stop', { yaw: -P / 2, v: [6.5, 0], sprint: true }, (a, s) => { s.v = [0, 0]; a.sprinting = false }],
      ['jog to stop', { yaw: -P / 2, v: [4, 0] }, (a, s) => { s.v = [0, 0] }],
      ['side to side', { yaw: 0, v: [4, 0] }, (a, s) => { s.v = [-4, 0] }],
      ['forward to back', { yaw: -P / 2, v: [4, 0] }, (a, s) => { s.v = [-4, 0] }],
      ['side to backwards', { yaw: 0, v: [-4, 0] }, (a, s) => { s.v = [0, 4] }],
      ['backwards to side', { yaw: 0, v: [0, 4] }, (a, s) => { s.v = [4, 0] }],
      ['back to sprint', { yaw: -P / 2, v: [-4, 0] }, (a, s) => { s.v = [6.5, 0]; a.sprinting = true }],
      ['about-turn', { yaw: -P / 2, v: [6.5, 0], sprint: true }, (a, s) => { s.v = [-6.5, 0]; a.yaw = P / 2 }],
      ['stand to sprint', { yaw: -P / 2, v: [0, 0] }, (a, s) => { s.v = [6.5, 0]; a.sprinting = true }],
    ]
    const c = document.createElement('canvas'); c.width = n * w; c.height = cases.length * h; const x = c.getContext('2d'), k = src.width / src.clientWidth, z = 2.3, log = []
    cases.forEach(([name, o, change], r) => {
      const worst = { move: 0, miss: 0, longest: 0, high: 0, slide: 0 }
      for (const slot of [1, 3, 0]) for (let shift = 0; shift < (slot ? 6 : 1); shift++) { // the last one is filmed
        H.clear(); H.bare(true); const a = H.place(slot, { x: 0, z: 15, ads: false, weapon: 'ar', ...o }); g.step(0.8 + shift * 0.1, 1 / 60); a.position.x = 0
        for (let i = 0; i < 20; i++) g.step(1 / 60, 1 / 60); const b = g.soldiers.live.get(a).body, A = b.anim, pd = b.skel.pos.map((p) => p.clone()), root = a.position.clone(), sw = [0, 0], lk = [null, null]
        for (let i = 0; i < 70; i++) {
          if (i === 3) change(a, H.script.get(a))
          if (!slot && i % 3 === 0 && i / 3 < n) { const p = a.position; H.cam([p.x, 1.1, p.z + 5.4], [p.x, 0.9, p.z], 30); g.soldiers.update(0); g.renderer.render(g.scene, g.camera); g.step(1e-5, 1e-5); x.drawImage(src, (src.width - w * k * z) / 2, (src.height - h * k * z) / 2, w * k * z, h * k * z, i / 3 * w, r * h, w, h); x.fillStyle = '#fff'; x.font = '600 11px sans-serif'; x.fillText(`${name} ${((i - 3) / 60).toFixed(2)}`, i / 3 * w + 4, r * h + 13) }
          g.step(1 / 60, 1 / 60); const mv = a.position.clone().sub(root); root.copy(a.position)
          b.skel.pos.forEach((p, q) => { worst.move = Math.max(worst.move, p.distanceTo(pd[q].add(mv))); pd[q].copy(p) })
          A.feet.forEach((f, q) => { sw[q] = f.swing ? sw[q] + 1 / 60 : 0; worst.longest = Math.max(worst.longest, sw[q]); const an = b.skel.pos[B[q ? 'footR' : 'footL']]; worst.high = Math.max(worst.high, an.y); if (!f.swing) { worst.miss = Math.max(worst.miss, an.distanceTo(f.ankle)); if (lk[q]) worst.slide = Math.max(worst.slide, Math.hypot(f.pos.x - lk[q].x, f.pos.z - lk[q].z)); lk[q] = f.pos.clone() } else lk[q] = null })
        }
      }
      log.push(`${name.padEnd(16)} bone moves at most ${(worst.move * 100).toFixed(1)} cm a frame | leg misses its foot by ${(worst.miss * 100).toFixed(1)} cm | longest step ${worst.longest.toFixed(2)} s | highest ankle ${(worst.high * 100).toFixed(0)} cm | slide ${(worst.slide * 100).toFixed(1)}`)
    })
    return { log, url: c.toDataURL('image/jpeg', 0.9) } })
  console.log(out.log.join('\n')); const f = `shots/sprint/turns${process.env.TAG || ''}.jpg`; fs.writeFileSync(f, Buffer.from(out.url.split(',')[1], 'base64')); console.log('saved', f)
}
