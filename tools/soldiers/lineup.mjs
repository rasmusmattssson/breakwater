// Poses soldiers and photographs them.   V=aim,run,crouch node tools/shot.mjs --port 5184 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/soldiers/lineup.mjs
import { setup, P } from './lib.mjs'
const Z = 13 // the yard in front of the ramp
export default async (t) => {
  const { run, step, shot } = t; await setup(t)
  const want = (process.env.V || 'lineup,aim,crouch,pitch,run,hitbox,far,dead,weapons').split(',')
  const place = (list) => run((l) => { window.__h.clear(); l.forEach(([i, o]) => window.__h.place(i, o)) }, list)
  const cam = (...a) => run((x) => window.__h.cam(...x), a)
  const snap = (n) => shot('shots/soldiers/' + n + '.png')
  const row = (n, sp, f) => Array.from({ length: n }, (_, k) => [k, { x: (k - (n - 1) / 2) * sp, z: Z, ...f(k) }])
  // bots 0-4 are blue, 5-10 red
  if (want.includes('lineup')) { await place([[0, { x: -3.2, z: Z, yaw: P }], [1, { x: -2.2, z: Z, yaw: P * 0.75, ads: false }], [2, { x: -1.1, z: Z, yaw: P / 2 }], [3, { x: -0.1, z: Z, yaw: 0.3, ads: false }], [5, { x: 0.9, z: Z, yaw: P }], [6, { x: 1.9, z: Z, yaw: P * 1.25, ads: false }], [7, { x: 2.9, z: Z, yaw: -P / 2 }], [8, { x: 3.9, z: Z, yaw: 0.3, ads: false }]]); await step(1.5); await cam([0.4, 1.4, Z + 8.6], [0.4, 0.95, Z], 30); await snap('lineup') }
  if (want.includes('aim')) for (const [n, yaw] of [['front', P], ['side', P / 2], ['quarter', P * 0.78]]) { await place([[0, { x: -0.65, z: Z, yaw }], [6, { x: 0.65, z: Z, yaw, ads: n !== 'quarter' }]]); await step(1.2); await cam([0, 1.45, Z + 3.6], [0, 1.05, Z], 34); await snap('aim-' + n) }
  if (want.includes('crouch')) { await place([[0, { x: -1.6, z: Z, yaw: P, crouch: true }], [1, { x: -0.5, z: Z, yaw: P / 2, crouch: true }], [6, { x: 0.8, z: Z, yaw: P * 0.75, crouch: true, ads: false }], [7, { x: 1.9, z: Z, yaw: -P / 2, crouch: true }]]); await step(1.5); await cam([0.1, 1.1, Z + 5], [0.1, 0.6, Z], 34); await snap('crouch') }
  if (want.includes('pitch')) { await place([-1.0, -0.5, 0, 0.5, 1.0].map((p, k) => [k < 2 ? k : k + 4, { x: (k - 2) * 1.35, z: Z, yaw: P / 2, pitch: p }])); await step(1.2); await cam([0, 1.3, Z + 6.4], [0, 1.0, Z], 34); await snap('pitch') }
  if (want.includes('weapons')) { await place(['ar', 'smg', 'shotgun', 'sniper', 'pistol'].map((w, k) => [k + 5, { x: (k - 2) * 1.3, z: Z, yaw: P * 0.62, weapon: w }])); await step(1.2); await cam([0, 1.45, Z + 5.6], [0, 1.1, Z], 32); await snap('weapons') }
  if (want.includes('hitbox')) { await place([[0, { x: -1.9, z: Z, yaw: P }], [1, { x: -0.7, z: Z, yaw: P / 2 }], [6, { x: 0.6, z: Z, yaw: P, crouch: true }], [7, { x: 1.9, z: Z, yaw: P / 2, crouch: true }]]); await step(1.5); await run(() => window.__h.volumes(true)); await cam([0, 1.1, Z + 6], [0, 0.9, Z], 32); await snap('hitbox'); await run(() => window.__h.volumes(false)) }
  if (want.includes('run')) { // strips across the yard, caught mid-stride
    const kinds = [['walk', 1.8, false], ['jog', 4.2, false], ['sprint', 6.5, true]]
    await place(kinds.map(([, v, s], k) => [k === 1 ? 6 : k, { x: -v * 1.6 - 1.2 + k * 1.9 - 1.0, z: Z + (k - 1) * 0.2, yaw: -P / 2, v: [v, 0], ads: false, sprint: s }])); await step(1.6); await cam([-0.3, 1.2, Z + 6], [-0.3, 0.95, Z], 34); await snap('run-mid')
  }
  if (want.includes('far')) { // 25 m and 40 m with a normal field of view, both teams
    for (const d of [25, 40]) {
      const X = d - 26
      await place([[0, { x: X, z: Z - 0.2, yaw: P * 0.5 }], [1, { x: X, z: Z + 1.0, yaw: P * 0.5, crouch: true }], [2, { x: X, z: Z + 2.2, yaw: P, ads: false }], [5, { x: X, z: Z + 3.8, yaw: P * 0.5 }], [6, { x: X, z: Z + 5.0, yaw: P * 0.5, crouch: true }], [7, { x: X, z: Z + 6.2, yaw: P, ads: false }]]); await step(1.2)
      await run(() => window.__h.bare(true)); await cam([X - d, 1.6, Z + 3], [X, 1.0, Z + 3], 50); await snap('far' + d); await run(() => window.__h.bare(false))
    }
  }
  if (want.includes('close')) { // hands on the gun, cuffs, shoulders, boots
    await place([[0, { x: -0.7, z: Z, yaw: P * 0.5 }], [6, { x: 0.9, z: Z, yaw: P * 0.5 }]]); await step(1.2)
    await run(() => window.__h.bare(true))
    for (const [n, c, l] of [['close-left', [-1.3, 1.55, Z + 1.35], [-1.15, 1.45, Z]], ['close-right', [-1.2, 1.7, Z - 1.3], [-0.95, 1.45, Z]], ['close-top', [-0.2, 2.35, Z + 0.9], [-0.75, 1.45, Z]], ['close-front', [-2.2, 1.55, Z + 0.35], [-0.8, 1.42, Z]], ['close-boots', [-1.4, 0.6, Z + 1.2], [-0.7, 0.15, Z]], ['close-red', [-0.5, 1.7, Z + 1.2], [0.75, 1.45, Z]]]) { await cam(c, l, 34); await snap(n) }
    await run(() => window.__h.bare(false))
  }
  if (want.includes('dead')) {
    await run(() => window.__h.bare(true))
    for (const [i, x, w, dir] of [[0, -3.2, 'ar', [0, 0, -1]], [1, -1, 'shotgun', [0.3, 0, 1]], [6, 1.2, 'ar', [1, 0, 0.2]], [7, 3.4, 'sniper', [0, 0, -1]]]) {
      await run((o) => { window.__h.place(o.i, { x: o.x, z: o.Z, yaw: Math.PI }) }, { i, x, Z }); await step(0.3)
      await run((o) => { const g = window.__game, a = window.__h.actors[o.i], V = g.THREE.Vector3; g.combat.damage(a, 500, { attacker: null, weaponId: o.w, part: 'torso', dir: new V(...o.dir), point: new V(a.position.x, 1.3, a.position.z) }) }, { i, w, dir })
    }
    await step(2.5); await cam([0.2, 2.6, Z + 6.5], [0.2, 0.2, Z - 0.2], 40); await snap('dead'); await run(() => window.__h.bare(false))
  }
}
