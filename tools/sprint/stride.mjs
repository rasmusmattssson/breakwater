// One full stride of a running soldier from the side, the front and behind, in good light, and the numbers the contract asks for.
//   GUN=ar,smg SP=6.5 N=10 TAG=-x node tools/shot.mjs --port 5212 --query "only=soldiers,weapons&auto=1&manual=1&bots=11&god=1" --script tools/sprint/stride.mjs
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  const { run } = t, E = process.env, tag = E.TAG || '', sp = Number(E.SP || 6.5), sprint = E.RUN !== '1', n = Number(E.N || 10), rows = (E.ROWS || 'side,front,back').split(',')
  await setup(t); await run(() => { window.__h.bare(true); const g = window.__game, T = g.THREE, l = new T.HemisphereLight(0xffffff, 0x9a9088, 2.6); g.scene.add(l) })
  for (const id of (E.GUN || 'ar').split(',')) {
    if (E.PICS !== '0') {
      const url = await run(([id, sp, sprint, n, rows]) => {
        const g = window.__game, H = window.__h, src = g.renderer.domElement, w = 220, h = 300, c = document.createElement('canvas'); c.width = n * w; c.height = rows.length * h; const x = c.getContext('2d'), k = src.width / src.clientWidth, zoom = 2.2, AZ = { side: 0, front: Math.PI / 2, back: -Math.PI / 2, angle: Math.PI / 4, left: Math.PI }
        rows.forEach((name, row) => {
          const az = AZ[name]; H.clear(); const a = H.place(0, { x: -14, z: 16, yaw: -Math.PI / 2, v: [sp, 0], ads: false, sprint, weapon: id }); g.step(1.2, 1 / 60)
          const A = g.soldiers.live.get(a).body.anim, D = 1 / 240; for (let i = 0; i < 400 && !(A.phase < 0.03); i++) g.step(D, D)
          for (let i = 0; i < n; i++) {
            for (let j = 0; j < 200 && i && ((A.phase - i / n + 1.5) % 1) - 0.5 < 0; j++) { a.position.x += 0; g.step(D, D) }
            const p = a.position; H.cam([p.x + Math.sin(az) * 5, 1.1, p.z + Math.cos(az) * 5], [p.x, 0.92, p.z], 30); g.step(1e-5, 1e-5)
            x.drawImage(src, (src.width - w * k * zoom) / 2, (src.height - h * k * zoom) / 2, w * k * zoom, h * k * zoom, i * w, row * h, w, h)
            x.fillStyle = '#fff'; x.font = '600 13px sans-serif'; x.fillText(`${id} ${name} ${A.phase.toFixed(2)}`, i * w + 6, row * h + 16)
          }
        })
        return c.toDataURL('image/jpeg', 0.9)
      }, [id, sp, sprint, n, rows])
      const f = `shots/sprint/stride-${id}${tag}.jpg`; fs.mkdirSync('shots/sprint', { recursive: true }); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
    }
    const r = await run(async ([id, sp, sprint]) => {
      let a = null; const g = window.__game, H = window.__h, V = g.THREE.Vector3, { B } = await import('/src/soldiers/rig.js'), DT = 1 / 120, D = 180 / Math.PI, tick = () => { if (a) { g.camera.position.set(a.position.x, 1.5, 22); g.camera.updateMatrixWorld() } g.ai.update(DT); g.time.now += DT; g.time.frame++; g.soldiers.update(DT) }
      g.camera.position.set(0, 1.5, 24); g.camera.lookAt(0, 1, 16); g.camera.updateMatrixWorld(); H.clear()
      a = H.place(1, { x: -12, z: 16, yaw: -Math.PI / 2, v: [sp, 0], ads: false, sprint, weapon: id }); const b = g.soldiers.live.get(a).body, A = b.anim, s = b.skel; for (let i = 0; i < 130; i++) tick()
      const e = new g.THREE.Euler(), yaw = (q) => e.setFromQuaternion(q, 'YXZ').y * D, pit = (q) => e.setFromQuaternion(q, 'YXZ').x * D, R = (lo = 1e9, hi = -1e9) => ({ lo, hi, add(x) { this.lo = Math.min(this.lo, x); this.hi = Math.max(this.hi, x) } })
      const land = [], off = [], K = R(), TH = R(), HY = R(), PY = R(), CY = R(), HP = R(), HD = R(), ST = R(), tr = []; let air = 0, lean = 0, slide = 0, N = 0, was = A.feet[0].swing, lt = null, x0 = null, x1 = null
      const lg = () => { const h = s.pos[B.thighL], kn = s.pos[B.shinL], f = s.pos[B.footL], u = new V().subVectors(kn, h), l = new V().subVectors(f, kn); return { knee: u.angleTo(l) * D, thigh: Math.atan2(u.x, -u.y) * D, shin: Math.atan2(l.x, -l.y) * D, ahead: f.x - s.pos[B.hips].x, ball: s.pos[B.toeL].x - s.pos[B.hips].x } }
      let prev = lg(); const JO = ['shinL', 'footL', 'handL', 'handR', 'head', 'hips'], pj = JO.map(() => null), vj = JO.map(() => null), jk = JO.map(() => [0, 0])
      for (let i = 0; i < 260; i++) {
        tick(); N++; if (i % 2) JO.forEach((n, j) => { const p = s.pos[B[n]].clone().sub(a.position); if (pj[j]) { const v = p.clone().sub(pj[j]); if (vj[j]) { const d = v.distanceTo(vj[j]) * 100; if (d > jk[j][0]) jk[j] = [d, A.phase] } vj[j] = v } pj[j] = p }); const q = lg(), f = A.feet[0]; if (was && !f.swing) { land.push(q); if (x0 === null) x0 = a.position.x; else if (x1 === null) x1 = a.position.x } if (!was && f.swing) off.push(prev); was = f.swing; prev = q
        if (f.swing) { K.add(q.knee); TH.add(q.thigh) } else ST.add(q.knee); HY.add(s.pos[B.hips].y); PY.add(yaw(s.quat[B.hips])); CY.add(yaw(s.quat[B.chest])); HP.add(pit(s.quat[B.head])); HD.add(s.pos[B.head].y); if (f.swing && A.feet[1].swing) air++
        lean += Math.atan2(s.pos[B.neck].x - s.pos[B.hips].x, s.pos[B.neck].y - s.pos[B.hips].y) * D; if (!f.swing) { const p = s.pos[B.toeL].clone(); if (lt) slide = Math.max(slide, Math.hypot(p.x - lt.x, p.z - lt.z)); lt = p } else lt = null
      }
      const m = (l, k) => (l.reduce((t, q) => t + q[k], 0) / l.length), cm = (x) => Math.round(x * 100), d = (x) => Math.round(x), up = (r) => ((r.hi - r.lo) * 100).toFixed(1)
      return { gun: id, 'LANDS cm ahead': cm(m(land, 'ahead')), knee: d(m(land, 'knee')), shin: d(m(land, 'shin')), '| SUPPORT knee': d(ST.hi), '| LEAVES ball behind': -cm(m(off, 'ball')), 'knee ': d(m(off, 'knee')), 'thigh ': d(m(off, 'thigh')), '| SWING knee': d(K.hi), 'thigh  ': d(TH.hi), '| stride m': (x1 - x0).toFixed(2), 'both feet up %': d(air / N * 100), 'hips up-down cm': up(HY), 'head up-down cm': up(HD), 'lean deg': (lean / N).toFixed(1), 'pelvis turn': d(PY.hi - PY.lo), 'shoulder turn': d(CY.hi - CY.lo), 'head nod': (HP.hi - HP.lo).toFixed(1), 'slide cm': (slide * 100).toFixed(2), '\n    change of speed per frame, cm:': JO.map((n, j) => `${n} ${jk[j][0].toFixed(1)} at ${jk[j][1].toFixed(2)}`).join(', ') }
    }, [id, sp, sprint])
    console.log(Object.entries(r).map(([k, v]) => `${k} ${v}`).join('  '))
  }
}
