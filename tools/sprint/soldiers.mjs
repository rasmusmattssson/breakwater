// How the other soldiers run: one full stride from the side, the front and at an angle, and what pictures cannot show.
//   GUN=ar,smg SP=6.5 TAG=-x PICS=0 bash tools/sprint/soldiers.sh
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'
export default async (t) => {
  const { run } = t, E = process.env, tag = E.TAG || '', sp = Number(E.SP || 6.5), sprint = E.RUN !== '1'
  await setup(t); await run(() => window.__h.bare(true))
  for (const id of (E.GUN || 'ar').split(',')) {
    if (E.PICS !== '0') {
      const url = await run(([id, sp, sprint]) => {
        const g = window.__game, H = window.__h, src = g.renderer.domElement, n = 8, w = 230, h = 300, c = document.createElement('canvas'); c.width = n * w; c.height = 3 * h; const x = c.getContext('2d'), k = src.width / src.clientWidth, zoom = 2.35
        ;[0, Math.PI / 2, Math.PI / 4].forEach((az, row) => {
          H.clear(); const a = H.place(0, { x: -14, z: 16, yaw: -Math.PI / 2, v: [sp, 0], ads: false, sprint, weapon: id }); g.step(0.9, 1 / 60)
          const A = g.soldiers.live.get(a).body.anim; for (let i = 0; i < 60 && !(A.phase < 0.06); i++) g.step(1 / 60, 1 / 60) // from the moment the left foot comes down
          const dt = lerpL(sp) / sp / n
          for (let i = 0; i < n; i++) {
            const p = a.position; H.cam([p.x + Math.sin(az) * 5, 1.15, p.z + Math.cos(az) * 5], [p.x, 0.92, p.z], 30); g.step(1e-4, 1e-4)
            x.drawImage(src, (src.width - w * k * zoom) / 2, (src.height - h * k * zoom) / 2, w * k * zoom, h * k * zoom, i * w, row * h, w, h)
            x.fillStyle = '#fff'; x.font = '600 13px sans-serif'; x.fillText(`${id} ${A.phase.toFixed(2)}`, i * w + 6, row * h + 16); let s = 0; while (s < dt - 1e-6) { const d = Math.min(1 / 60, dt - s); g.step(d, d); s += d }
          }
        })
        function lerpL(v) { return 0.78 + 0.42 * v }
        return c.toDataURL('image/jpeg', 0.92)
      }, [id, sp, sprint])
      const f = `shots/sprint/soldier-${id}${tag}.jpg`; fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
    }
    const r = await run(async ([id, sp, sprint]) => {
      const g = window.__game, H = window.__h, V = g.THREE.Vector3, rig = await import('/src/soldiers/rig.js'), { HITBOX } = await import('/src/core/physics.js'), B = rig.B, G = rig.GRIP, DT = 1 / 60, tick = () => { g.ai.update(DT); g.time.now += DT; g.time.frame++; g.soldiers.update(DT) }
      g.camera.position.set(0, 1.5, 24); g.camera.lookAt(0, 1, 16); g.camera.updateMatrixWorld(); H.clear()
      const a = H.place(1, { x: -12, z: 16, yaw: -Math.PI / 2, v: [sp, 0], ads: false, sprint, weapon: id }), b = g.soldiers.live.get(a).body, A = b.anim, s = b.skel; for (let i = 0; i < 60; i++) tick()
      const o = { left: 0, right: 0, slideOnGun: 0, foot: 0, miss: 0, headUp: 0, headSide: 0, hipLo: 9, hipHi: 0, air: 0, lean: 0, elbow: 0, chest: 9, armL: [9, 0], armR: [9, 0], kick: 0 }, last = [null, null], v = new V(), N = 120; let pg = null, pv = null
      for (let i = 0; i < N; i++) {
        tick(); const at = (l, wr) => v.copy(l).add(wr).applyQuaternion(b.gun.quaternion).add(b.gun.position), sl = b.spec.left.clone(); sl.z += A.leftSlide || 0
        o.left = Math.max(o.left, s.pos[B.handL].distanceTo(at(sl, G.L.wrist))); o.right = Math.max(o.right, s.pos[B.handR].distanceTo(at(b.spec.right, G.R.wrist))); o.slideOnGun = Math.max(o.slideOnGun, A.leftSlide || 0)
        let down = 0; for (let k = 0; k < 2; k++) { const f = A.feet[k], toe = s.pos[k ? B.toeR : B.toeL]; if (!f.swing) { down++; o.miss = Math.max(o.miss, s.pos[k ? B.footR : B.footL].distanceTo(f.ankle)); if (last[k]) o.foot = Math.max(o.foot, Math.hypot(toe.x - last[k].x, toe.z - last[k].z)); last[k] = toe.clone() } else last[k] = null } if (!down) o.air++
        const hb = HITBOX.stand.head; v.set(0, 0.095, 0).applyQuaternion(s.quat[B.head]).add(s.pos[B.head]).sub(a.position); o.headUp = Math.max(o.headUp, Math.abs(v.y - Math.min(Math.max(v.y, hb[0]), hb[1]))); o.headSide = Math.max(o.headSide, Math.hypot(v.x, v.z))
        const y = s.pos[B.hips].y; o.hipLo = Math.min(o.hipLo, y); o.hipHi = Math.max(o.hipHi, y); o.lean += Math.atan2(s.pos[B.neck].x - s.pos[B.hips].x, s.pos[B.neck].y - y) / N * 57.3
        for (const k of ['L', 'R']) { const r = s.pos[B['hand' + k]].x - s.pos[B['arm' + k]].x; o['arm' + k][0] = Math.min(o['arm' + k][0], r); o['arm' + k][1] = Math.max(o['arm' + k][1], r) }
        // the gun against the chest: nearest distance of points along it to the middle line of the trunk
        for (const z of [b.spec.butt, b.spec.butt * 0.5, 0, b.spec.muzzle.z * 0.5]) { v.set(0, 0, z).applyQuaternion(b.gun.quaternion).add(b.gun.position); const p = s.pos[B.spine], q = s.pos[B.neck], u = Math.min(1, Math.max(0, v.clone().sub(p).dot(q.clone().sub(p)) / q.distanceToSquared(p))); o.chest = Math.min(o.chest, v.distanceTo(p.clone().lerp(q, u))) }
        const gp = b.gun.position.clone().sub(a.position); if (pg) { const gv = gp.clone().sub(pg); if (pv && gv.distanceTo(pv) > o.kick) { o.kick = gv.distanceTo(pv); o.kickAt = [i, a.position.x.toFixed(1), A.phase.toFixed(2)].join(' ') } pv = gv } pg = gp
      }
      const c = (x) => +(x * 100).toFixed(1)
      return { gun: id, handL: c(o.left), handR: c(o.right), slideOnGun: c(o.slideOnGun), footSlide: +(o.foot * 100).toFixed(2), miss: c(o.miss), headUpDown: c(o.headUp), headSide: c(o.headSide), hipBounce: c(o.hipHi - o.hipLo), airPct: Math.round(o.air / N * 100), leanDeg: +o.lean.toFixed(1), gunToSpine: c(o.chest), armL: o.armL.map(c).join('..'), armR: o.armR.map(c).join('..'), gunKick: c(o.kick), kickAt: o.kickAt }
    }, [id, sp, sprint])
    console.log(Object.entries(r).map(([k, v]) => `${k} ${v}`).join('  '))
  }
}
