// Contact sheets of movement and deaths.   V=run,strafe,back,walk,crouchwalk,reload,flinch,death,blast node tools/shot.mjs ... --script tools/soldiers/motion.mjs
import { setup, sheet, P } from './lib.mjs'
export default async (t) => {
  const { run, step } = t; await setup(t); await run(() => window.__h.bare(true))
  const want = (process.env.V || 'run,sprint,walk,strafe,back,crouchwalk,slide,reload,death,blast').split(',')
  const place = (list) => run((l) => { window.__h.clear(); l.forEach(([i, o]) => window.__h.place(i, o)) }, list)
  const go = async (name, i, o, s = {}, warm = 0.8) => { if (!want.includes(name)) return; await place([[i, o]]); await step(warm); await sheet(t, 'seq-' + name, { follow: i, ...s }) }
  const E = -P / 2 // facing +X
  await go('run', 6, { x: -14, z: 16, yaw: E, v: [4.4, 0], ads: false }, { n: 12, dt: 0.05 })
  await go('sprint', 0, { x: -14, z: 16, yaw: E, v: [6.6, 0], ads: false, sprint: true }, { n: 12, dt: 0.05 })
  await go('walk', 1, { x: -8, z: 16, yaw: E, v: [1.8, 0], ads: true }, { n: 12, dt: 0.08 })
  await go('strafe', 0, { x: -10, z: 16, yaw: P, v: [3.2, 0], ads: true }, { n: 12, dt: 0.06 })
  await go('back', 6, { x: 8, z: 16, yaw: E, v: [-3, 0], ads: true }, { n: 12, dt: 0.06 })
  await go('crouchwalk', 7, { x: -6, z: 16, yaw: E, v: [2, 0], ads: true, crouch: true }, { n: 12, dt: 0.07 })
  if (want.includes('reverse')) { // strafing right, then left at once
    await place([[0, { x: 0, z: 16, yaw: P, v: [4, 0], ads: true }]]); await step(0.7); await run(() => { window.__h.script.get(window.__h.actors[0]).v = [-4, 0] }); await sheet(t, 'seq-reverse', { follow: 0, n: 14, cols: 7, dt: 1 / 30 })
  }
  if (want.includes('turn')) { await place([[6, { x: 0, z: 16, yaw: P, ads: true }]]); await step(0.7); await run(() => { window.__h.actors[6].yaw += 2.6 }); await sheet(t, 'seq-turn', { follow: 6, n: 14, cols: 7, dt: 1 / 20 }) }
  if (want.includes('jump')) { await place([[1, { x: -3, z: 16, yaw: E, v: [4, 0], ads: false }]]); await step(0.7); await run(() => { const a = window.__h.actors[1], o = window.__h.script.get(a); o.lift = true; a.velocity.y = 5.6 }); await sheet(t, 'seq-jump', { follow: 1, n: 14, cols: 7, dt: 0.07, w: 280 }) }
  if (want.includes('slide')) { // sprint, slide for 0.75 s, come up running
    await place([[0, { x: -14, z: 16, yaw: E, v: [6.5, 0], ads: false, sprint: true }]]); await step(0.8)
    await run(() => { const o = window.__h.script.get(window.__h.actors[0]), t0 = window.__game.time.now; o.v = (n) => [n - t0 < 0.75 ? 8.6 - (n - t0) * 6 : 4, 0]; o.each = (a) => { const s = window.__game.time.now - t0 < 0.75; a.crouching = s; a.sprinting = false } })
    await sheet(t, 'seq-slide', { follow: 0, n: 10, cols: 5, w: 340, dt: 0.09, dist: 5.6 })
  }
  if (want.includes('reload')) { await place([[5, { x: 0, z: 16, yaw: P * 0.8, ads: true }]]); await step(0.6); await run(() => { window.__h.actors[5].reloading = true }); await sheet(t, 'seq-reload', { follow: 5, n: 12, dt: 0.18, dist: 3.6, look: 1.15, height: 1.3 }) }
  if (want.includes('flinch')) { await place([[5, { x: 0, z: 16, yaw: P * 0.5, ads: true }]]); await step(0.6); await run(() => { const g = window.__game, a = window.__h.actors[5]; g.combat.damage(a, 30, { attacker: window.__h.actors[0], weaponId: 'ar', part: 'torso', dir: new g.THREE.Vector3(1, 0, 0), point: a.eye() }) }); await sheet(t, 'seq-flinch', { follow: 5, n: 12, dt: 1 / 30, dist: 4.5 }) }
  const kill = async (name, i, o, info, s = {}) => {
    if (!want.includes(name)) return
    await place([[i, o]]); await step(o.v ? 0.7 : 0.6)
    await run(([i, f]) => { const g = window.__game, a = window.__h.actors[i], V = g.THREE.Vector3; const p = f.part === 'head' ? a.eye() : new V(a.position.x + (f.off || 0), a.position.y + (f.h || 1.25), a.position.z); g.combat.damage(a, 500, { attacker: null, weaponId: f.w, part: f.part || 'torso', dir: new V(...f.dir).normalize(), point: p }) }, [i, info])
    await sheet(t, 'seq-' + name, { follow: i, n: 14, cols: 7, w: 250, h: 260, dt: 0.1, dist: 6.2, look: 0.7, track: true, ...s })
  }
  await kill('death', 6, { x: 0, z: 16, yaw: E, ads: true }, { w: 'ar', dir: [-1, 0, 0.1] })
  await kill('deathrun', 0, { x: -6, z: 16, yaw: E, v: [5, 0], ads: false }, { w: 'ar', dir: [0, 0, -1], part: 'torso' })
  await kill('headshot', 7, { x: 0, z: 16, yaw: E, ads: true }, { w: 'sniper', dir: [-1, 0, 0], part: 'head' })
  await kill('behind', 5, { x: 0, z: 16, yaw: E, ads: true }, { w: 'shotgun', dir: [1, 0, 0] })
  await kill('blast', 1, { x: 0, z: 16, yaw: E, ads: true, crouch: true }, { w: 'frag', dir: [-0.8, 0.5, 0.2] }, { dist: 7.5, look: 0.9 })
}
