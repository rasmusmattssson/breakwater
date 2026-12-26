// One stride of our soldier next to a recorded person at the same speed: thigh and knee angle through the cycle, from left foot down to left foot down.
//   CLIP=09_01 node tools/shot.mjs --port 5212 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/sprint/versus-real.mjs
import fs from 'node:fs'
import { setup } from '../soldiers/lib.mjs'

const D = 180 / Math.PI, NAMES = ['thigh', 'knee', 'lean', 'side', 'pelvisYaw', 'pelvisRoll', 'shouldYaw', 'headPitch', 'hipsUp cm', 'hipsSide cm']
/** The same ten things for a recorded and for our own body. get(joint): [right, up, forward] from the middle of the hips. */
const measure = (get, h) => {
  const seg = (a, b) => { const p = get(a), q = get(b); return [q[0] - p[0], q[1] - p[1], q[2] - p[2]] }, th = seg('hipL', 'kneeL'), sh = seg('kneeL', 'ankleL'), sp = seg('hips', 'neck'), pe = seg('hipL', 'hipR'), ar = seg('armL', 'armR'), hd = seg('neck', 'head')
  const a = Math.atan2(th[2], -th[1]) * D, b = Math.atan2(sh[2], -sh[1]) * D
  return [a, a - b, Math.atan2(sp[2], sp[1]) * D, Math.atan2(sp[0], sp[1]) * D, Math.atan2(pe[2], pe[0]) * D, Math.atan2(pe[1], pe[0]) * D, Math.atan2(ar[2], ar[0]) * D, Math.atan2(hd[2], hd[1]) * D, h[1] * 100, h[0] * 100]
}
const level = (rows, c) => { const m = rows.reduce((s, r) => s + r[c], 0) / rows.length; for (const r of rows) r[c] -= m }
export default async (t) => {
  const { run } = t, c = JSON.parse(fs.readFileSync(`blender/mocap/cycles/${process.env.CLIP || '09_01'}.json`)), H = c.fromHips, N = c.pictures, SP = +(process.env.SP || c.speed); await setup(t)
  const J = { hips: 'Hips', hipL: 'LeftUpLeg', hipR: 'RightUpLeg', kneeL: 'LeftLeg', ankleL: 'LeftFoot', neck: 'Neck', head: 'Head', armL: 'LeftArm', armR: 'RightArm' }
  const real = Array.from({ length: N }, (_, i) => measure((k) => { const p = H[J[k]][i]; return [p[0], p[1], -p[2]] }, c.hips[i]))
  const raw = await run(async ([sp, sprint]) => {
    const g = window.__game, h = window.__h, { B } = await import('/src/soldiers/rig.js'), o = [], K = { hips: 'hips', hipL: 'thighL', hipR: 'thighR', kneeL: 'shinL', ankleL: 'footL', neck: 'neck', head: 'head', armL: 'armL', armR: 'armR' }
    h.clear(); const a = h.place(0, { x: -12, z: 15, yaw: -Math.PI / 2, v: [sp, 0], sprint, ads: false, weapon: 'ar' }), dt = 1 / 240
    for (let i = 0; i < 1000; i++) { g.camera.position.set(a.position.x, 1.5, 22); g.camera.lookAt(a.position.x, 1, 15); g.camera.updateMatrixWorld(); g.ai.update(dt); g.time.now += dt; g.time.frame++; g.soldiers.update(dt)
      if (i <= 450) continue; const b = g.soldiers.live.get(a).body, r = b.skel.pos[B.hips], q = { air: b.anim.feet[0].swing ? 1 : 0, h: [r.z - 15, r.y], p: {} }; for (const k in K) { const p = b.skel.pos[B[K[k]]]; q.p[k] = [p.z - r.z, p.y - r.y, p.x - r.x] } o.push(q) }
    return o }, [SP, SP > 4.6])
  const s0 = raw.findIndex((r, i) => i && raw[i - 1].air && !r.air), s1 = raw.findIndex((r, i) => i > s0 + 20 && raw[i - 1].air && !r.air), n = s1 - s0, up = raw.slice(s0, s1).findIndex((r) => r.air) / n
  const ours = Array.from({ length: N }, (_, i) => { const r = raw[s0 + Math.round(n * i / N)]; return measure((k) => r.p[k], r.h) })
  for (const c of [8, 9]) { level(real, c); level(ours, c) }
  console.log(`real ${c.speed} m/s, ours ${SP} m/s   seconds per stride: ${c.seconds} / ${(n / 240).toFixed(3)}   foot leaves at: ${c.leftUp} / ${up.toFixed(3)}`)
  console.log('part  ' + NAMES.map((x) => x.padStart(12)).join('')); for (let i = 0; i < N; i += 2) console.log((i / N).toFixed(2).padEnd(6) + real[i].map((v, k) => `${v.toFixed(k > 7 ? 1 : 0)} /${ours[i][k].toFixed(k > 7 ? 1 : 0).padStart(5)}`.padStart(12)).join(''))
  const mean = (R, k) => R.reduce((s, r) => s + r[k], 0) / N, span = (R, k) => Math.max(...R.map((r) => r[k])) - Math.min(...R.map((r) => r[k]))
  console.log('mean  ' + NAMES.map((_, k) => `${mean(real, k).toFixed(0)} /${mean(ours, k).toFixed(0).padStart(5)}`.padStart(12)).join('')); console.log('span  ' + NAMES.map((_, k) => `${span(real, k).toFixed(0)} /${span(ours, k).toFixed(0).padStart(5)}`.padStart(12)).join(''))
  console.log('apart ' + NAMES.map((_, k) => (real.reduce((s, r, i) => s + Math.abs(r[k] - ours[i][k]), 0) / N).toFixed(1).padStart(12)).join(''))
}
