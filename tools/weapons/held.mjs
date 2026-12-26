// Soldiers with the two new guns next to the rifle: aiming, running, crouched and far away, in the light version they carry.
//   node tools/shot.mjs --port 5223 --size 1600x900 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/weapons/held.mjs
import { setup, P } from '../soldiers/lib.mjs'
const Z = 13, IDS = (process.env.IDS || 'ar,dmr,lmg,sniper').split(',')
export default async (t) => {
  const { run, step, shot } = t; await setup(t)
  const place = (list) => run((l) => { window.__h.clear(); l.forEach(([i, o]) => window.__h.place(i, o)) }, list), cam = (...a) => run((x) => window.__h.cam(...x), a)
  await place(IDS.map((weapon, k) => [k + 5, { x: (k - 1.5) * 1.5, z: Z, yaw: P * 0.62, weapon }])); await step(1.2); await cam([0, 1.45, Z + 5.4], [0, 1.1, Z], 32); await shot('weapons/held-aim')
  await cam([0.75, 1.75, Z + 1.7], [0.7, 1.35, Z], 46); await shot('weapons/held-close')
  await place(IDS.map((weapon, k) => [k + 5, { x: (k - 1.5) * 1.6 - 9, z: Z, yaw: -P / 2, weapon, v: [6.5, 0], ads: false, sprint: true }])); await step(1.5); await cam([0, 1.3, Z + 6], [0, 0.95, Z], 40); await shot('weapons/held-run')
}
