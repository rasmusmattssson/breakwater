// Measures what pictures cannot: foot slide, hands on the gun, head in its volume, muzzle, jump and landing.
import { setup, P } from './lib.mjs'
export default async (t) => {
  const { run } = t; await setup(t)
  const out = await run(async () => {
    const g = window.__game, H = window.__h, V = g.THREE.Vector3, { HITBOX } = await import('/src/core/physics.js'), rig = await import('/src/soldiers/rig.js'), B = rig.B, GRIP = rig.GRIP
    const body = (a) => g.soldiers.live.get(a).body, DT = 1 / 60, tick = () => { g.ai.update(DT); g.time.now += DT; g.time.frame++; g.soldiers.update(DT) }
    g.camera.position.set(0, 1.5, 24); g.camera.lookAt(0, 1, 16); g.camera.updateMatrixWorld() // full update rate
    const hv = new V(), head = (a, b, cr) => { const box = HITBOX[cr ? 'crouch' : 'stand'].head; hv.set(0, 0.095, 0).applyQuaternion(b.skel.quat[B.head]).add(b.skel.pos[B.head]).sub(a.position); return Math.hypot(hv.x, hv.z, hv.y - Math.min(Math.max(hv.y, box[0]), box[1])) }
    const feet = [], tmp = new V()
    for (const crouch of [false, true]) for (const sp of crouch ? [1, 2, 2.6] : [1, 2, 3, 4, 5, 6.5]) for (const [name, ang] of [['fwd', 0], ['diag', P4()], ['side', Math.PI / 2], ['backdiag', 3 * P4()], ['back', Math.PI]]) {
      if (sp > 5 && ang > 1) continue
      H.clear(); const yaw = -Math.PI / 2 - ang, v = [sp, 0], a = H.place(0, { x: -sp * 1.6, z: 16, yaw, v, crouch, ads: sp < 4, sprint: sp > 6 }), b = body(a), s = b.skel.pos
      const A = b.anim; let slide = 0, n = 0, sunk = 0, up = 0, air = 0, steps = 0, stretch = 0, was = [false, false], last = [null, null], miss = 0, hy = [9, -9], hd = 0, sum = 0
      for (let i = 0; i < 40; i++) tick()
      for (let i = 0; i < 150; i++) {
        tick(); let down = 0
        for (let k = 0; k < 2; k++) { const f = A.feet[k], ft = s[k ? B.footR : B.footL], toe = s[k ? B.toeR : B.toeL]
          if (!f.swing) miss = Math.max(miss, ft.distanceTo(f.ankle)) // a planted foot the leg could not reach
          if (!f.swing) { down++; if (last[k]) { const e = Math.hypot(toe.x - last[k].x, toe.z - last[k].z); slide = Math.max(slide, e); n++ } last[k] = toe.clone(); sunk = Math.min(sunk, toe.y - a.position.y - rig.BIND[B.toeR].y); up = Math.max(up, toe.y - a.position.y - rig.BIND[B.toeR].y); if (was[k]) steps++ } else last[k] = null
          was[k] = f.swing }
        { const e = head(a, b, crouch); hd = Math.max(hd, e); sum += e } if (!down) air++; hy[0] = Math.min(hy[0], s[B.hips].y); hy[1] = Math.max(hy[1], s[B.hips].y)
      }
      feet.push({ m: (crouch ? 'crouch ' : '') + name, sp, slideCm: +(slide * 100).toFixed(2), toeLowCm: +(sunk * 100).toFixed(1), toeHighCm: +(up * 100).toFixed(1), missCm: +(miss * 100).toFixed(1), stepsPerS: +(steps / 2.5).toFixed(2), airPct: Math.round(air / 1.5), hipsCm: +((hy[1] - hy[0]) * 100).toFixed(1), headMaxCm: +(hd * 100).toFixed(1), headAvgCm: +(sum / 1.5).toFixed(1) })
    }
    function P4() { return Math.PI / 4 }
    const hands = [], specs = {}
    for (const w of ['ar', 'smg', 'shotgun', 'sniper', 'pistol']) for (const crouch of [false, true]) for (const pitch of [-1.05, 0, 1.05]) {
      H.clear(); const a = H.place(1, { x: 0, z: 16, yaw: 0.6, weapon: w, pitch, crouch, ads: true }); for (let i = 0; i < 90; i++) tick()
      const b = body(a), s = b.skel, sp = b.spec; specs[w] = [sp.butt, sp.left.z, sp.far].map((x) => +x.toFixed(3)); const at = (l, wr) => tmp.copy(l).add(wr).applyQuaternion(b.gun.quaternion).add(b.gun.position)
      const L = s.pos[B.handL].distanceTo(at(sp.left, GRIP.L.wrist)), R = s.pos[B.handR].distanceTo(at(sp.right, GRIP.R.wrist))
      const box = HITBOX[crouch ? 'crouch' : 'stand'], hc = new V(0, 0.095, 0).applyQuaternion(s.quat[B.head]).add(s.pos[B.head]).sub(a.position), hyc = Math.min(Math.max(hc.y, box.head[0]), box.head[1]), off = Math.hypot(hc.x, hc.z, hc.y - hyc)
      const mz = a.muzzle(new V()), tru = sp.muzzle.clone().applyQuaternion(b.gun.quaternion).add(b.gun.position), dirY = new V(0, 0, -1).applyQuaternion(b.gun.quaternion), aim = new V(-Math.sin(a.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(a.yaw) * Math.cos(pitch))
      hands.push({ w, crouch, pitch, leftCm: +(L * 100).toFixed(1), rightCm: +(R * 100).toFixed(1), headOffCm: +(off * 100).toFixed(1), headY: +hc.y.toFixed(3), muzzleErrMm: +(mz.distanceTo(tru) * 1000).toFixed(1), aimErrDeg: +(dirY.angleTo(aim) * 57.3).toFixed(1) })
    }
    // jump: feet off the ground, then a dip on landing
    H.clear(); const o = { x: 0, z: 16, yaw: 0.6 }, a = H.place(2, o); for (let i = 0; i < 40; i++) tick(); o.lift = true; a.velocity.y = 5.6; a.grounded = false; const js = [], b = body(a)
    for (let i = 0; i < 70; i++) { tick(); if (i % 5 === 0) js.push([+a.position.y.toFixed(2), +(Math.min(b.skel.pos[B.toeL].y, b.skel.pos[B.toeR].y)).toFixed(2), +b.skel.pos[B.hips].y.toFixed(2)]) }
    // slide: head against the crouched volume
    H.clear(); const sa = H.place(1, { x: -8, z: 16, yaw: -Math.PI / 2, v: [6.5, 0], sprint: true, ads: false }), so = H.script.get(sa), sb = body(sa), slide = []; for (let i = 0; i < 40; i++) tick(); so.v = [7, 0]; sa.crouching = true; sa.sprinting = false; for (let i = 0; i < 45; i++) { tick(); if (i % 6 === 5) slide.push(+(head(sa, sb, true) * 100).toFixed(1)) }
    // turning on the spot and abrupt reversals
    H.clear(); const c = H.place(3, { x: 0, z: 16, yaw: 0 }), cb = body(c); let jerk = 0, turnSlide = 0, prev = null, lt = [null, null]; const prevB = cb.skel.pos.map((p) => p.clone())
    for (let i = 0; i < 360; i++) { if (i % 60 === 30) c.yaw += [1.2, -2.6, 3.1][Math.floor(i / 60) % 3]; tick(); cb.skel.pos.forEach((p, k) => { jerk = Math.max(jerk, p.distanceTo(prevB[k])); prevB[k].copy(p) }); cb.anim.feet.forEach((f, k) => { const toe = cb.skel.pos[k ? B.toeR : B.toeL]; if (!f.swing && lt[k]) turnSlide = Math.max(turnSlide, Math.hypot(toe.x - lt[k].x, toe.z - lt[k].z)); lt[k] = f.swing ? null : toe.clone() }) }
    H.clear(); const oz = { x: 0, z: 16, yaw: 0, v: [4, 0] }, d = H.place(4, oz), db = body(d); let revJerk = 0, revMiss = 0, high = 0, longest = 0; const sw = [0, 0]; const pd = db.skel.pos.map((p) => p.clone()), root = d.position.clone()
    for (let i = 0; i < 400; i++) { if (i % 50 === 0) { const s = (i / 50) % 4; oz.v = [[4, 0], [-4, 0], [0, 4], [0, 0]][s] } tick(); const mv = d.position.clone().sub(root); root.copy(d.position); db.skel.pos.forEach((p, k) => { revJerk = Math.max(revJerk, p.distanceTo(pd[k].add(mv))); pd[k].copy(p) }) ; db.anim.feet.forEach((f, k) => { const ft = db.skel.pos[k ? B.footR : B.footL]; revMiss = Math.max(revMiss, ft.distanceTo(f.ankle)); high = Math.max(high, ft.y - d.position.y); sw[k] = f.swing ? sw[k] + 1 : 0; longest = Math.max(longest, sw[k]) }) }
    js.push(H.toeRest = +B.toeL && +rig.BIND[B.toeL].y.toFixed(3))
    return { slide, specs, feet, hands, js, turn: { maxBoneMoveCm: +(jerk * 100).toFixed(1), slideCm: +(turnSlide * 100).toFixed(2) }, reverse: { maxBoneMoveCm: +(revJerk * 100).toFixed(1), missCm: +(revMiss * 100).toFixed(1), highestAnkleCm: +(high * 100).toFixed(0), longestStepS: +(longest / 60).toFixed(2) } }
  })
  const table = (rows) => { const k = Object.keys(rows[0]); console.log(k.join('\t')); for (const r of rows) console.log(k.map((c) => r[c]).join('\t')) }
  table(out.feet); table(out.hands); console.log('butt, left hand z, far', JSON.stringify(out.specs)); console.log('jump [actor y, lowest toe, hips]', JSON.stringify(out.js)); console.log('slide, head off by cm every 0.1 s', JSON.stringify(out.slide)); console.log('turning', JSON.stringify(out.turn), 'reversing', JSON.stringify(out.reverse))
}
