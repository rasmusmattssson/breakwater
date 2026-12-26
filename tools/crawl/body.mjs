// Soldiers on the ground as others see them, in strips at real speed.
//   node tools/shot.mjs --port 5229 --query "only=world,soldiers,weapons,fx&auto=1&manual=1&bots=7&god=1&seed=7" --size 960x540 --script tools/crawl/body.mjs
// CASE=down,crawl,up,dive,still,turn,shoot,reload,back,hit,die   GUN=ar   VIEW=side|front|three|top   AT=x,y,z,yaw   DT=0.08   N=12
import { setup } from '../soldiers/lib.mjs'
import { sheet } from './lib.mjs'
const env = process.env, CASES = (env.CASE || 'crawl').split(','), GUN = env.GUN || 'ar', VIEWS = (env.VIEW || 'side').split(','), AT = (env.AT || '-30,0,-13,0').split(',').map(Number), OUT = env.OUT || 'shots/crawl/body', LIGHT = env.LIGHT !== '0'
const CUT = { side: [[2.9, 0.75, 0.15], 0.32, 0.55, 30], front: [[0.5, 0.6, -3.2], 0.3, 0.3, 30], three: [[2.0, 1.15, -2.3], 0.25, 0.45, 32], top: [[0.3, 3.4, 0.7], 0, 0.7, 32], close: [[1.5, 0.45, -1.1], 0.2, 0.15, 32], low: [[2.4, 0.14, 0.6], 0.16, 0.62, 30], back: [[1.6, 0.9, 3.2], 0.2, 0.8, 32] }
export default async (t) => {
  const { run } = t; await setup(t)
  await run((light) => {
    const g = window.__game, H = window.__h, T = g.THREE; H.posture = g.posture
    if (light) { const l = new T.DirectionalLight(0xfff2e0, 1.0); l.position.set(20, 30, -10); g.scene.add(l); g.scene.add(new T.HemisphereLight(0xcfe0ff, 0x8090a0, 0.35)) }
    g.ai.update = (dt) => { // the way the bots do it: posture, then the body in the world
      for (const [a, s] of H.script) {
        if (!a.alive) continue
        const L = g.posture; s.each?.(a, dt, s)
        const x0 = a.position.x, z0 = a.position.z
        if (a.lying) L.move(a, s.go?.[0] || 0, s.go?.[1] || 0, a.ads ? 0.62 : 1, dt); else { a.velocity.x = s.v?.[0] || 0; a.velocity.z = s.v?.[1] || 0; a.height = a.crouching ? 1.25 : 1.8 }
        g.physics.moveBody(a, dt); if (a.lying) L.after(a, dt, x0, z0)
      }
    }
  }, LIGHT)
  for (const name of CASES) for (const view of VIEWS) {
    const N = +(env.N || 12), dt = +(env.DT || 0.08), sh = await sheet(t, 4, Math.ceil(N / 4), 480, 300)
    await run(([name, GUN, AT]) => {
      const g = window.__game, H = window.__h; H.clear(); g.step(0.05, 1 / 60)
      const yaw = AT[3], f = [-Math.sin(yaw), -Math.cos(yaw)], run = name === 'dive', x = AT[0] - f[0] * (run ? 3 : 0), z = AT[2] - f[1] * (run ? 3 : 0)
      const a = (H.a = H.place(0, { x, y: AT[1], z, yaw, weapon: GUN, ads: ['shoot', 'still', 'aimcrawl'].includes(name) })), s = H.script.get(a), L = g.posture; H.f = f; H.name = name; H.home = null
      const settle = (t) => g.step(t, 1 / 60)
      if (run) { a.sprinting = true; s.v = [f[0] * 6, f[1] * 6]; settle(0.5) } else settle(0.6)
      if (['crawl', 'aimcrawl', 'back', 'left', 'turn', 'still', 'shoot', 'reload', 'up', 'crouchup', 'hit', 'die', 'diecrawl', 'idle'].includes(name)) { L.down(a); settle(1.3) }
      if (['crawl', 'aimcrawl', 'diecrawl'].includes(name)) { s.go = f; settle(1.0) }
      if (name === 'back') { s.go = [-f[0], -f[1]]; settle(1) } if (name === 'left') { s.go = [f[1], -f[0]]; settle(1) }
      if (name === 'down' || name === 'dive') L.down(a); if (name === 'crouchwalk') { a.crouching = true; s.v = [f[0] * 1.75, f[1] * 1.75]; settle(1) } if (name === 'crouch') { a.crouching = true; settle(0.6); L.down(a) }
      if (name === 'up') L.rise(a, 'stand'); if (name === 'crouchup') L.rise(a, 'crouch')
      if (name === 'turn') s.each = (a, dt) => { a.yaw += 1.6 * dt }
      if (name === 'reload') a.reloading = true
      if (name === 'shoot') s.each = (a, dt) => { s.n = (s.n || 0) + dt; if (s.n > 0.11) { s.n = 0; g.events.emit('shot', { shooter: a, weaponId: GUN, origin: a.eye(), muzzle: a.muzzle(), traces: [{ end: a.position.clone().add({ x: f[0] * 20, y: 0.4, z: f[1] * 20 }), dir: a.position.clone().set(f[0], 0, f[1]), distance: 20, actor: null, part: null, surface: null, normal: null }], end: a.position.clone().add({ x: f[0] * 20, y: 0.4, z: f[1] * 20 }), dir: a.position.clone().set(f[0], 0, f[1]) }) } }
      if (name === 'die' || name === 'diecrawl') { const p = a.position.clone(); p.y += 0.3; g.combat.damage(a, 500, { attacker: null, weaponId: 'ar', part: 'head', dir: p.clone().set(-f[0], -0.1, -f[1]), point: p }) }
      if (name === 'hit') { const p = a.position.clone(); p.y += 0.3; g.combat.damage(a, 20, { attacker: null, weaponId: 'ar', part: 'torso', dir: p.clone().set(-f[0], -0.1, -f[1]), point: p }) }
    }, [name, GUN, AT])
    for (let i = 0; i < N; i++) {
      await run(([dt, view]) => { const g = window.__game, H = window.__h, a = H.a, p = a.position; g.step(dt - 1 / 60, 1 / 60)
        const [o, ly, back, fov] = view, f = H.f, X = -f[1], Z = f[0], lp = H.home && H.name.startsWith('die') ? H.home : (H.home = p.clone()); H.cam([lp.x + X * o[0] - f[0] * o[2], lp.y + o[1], lp.z + Z * o[0] - f[1] * o[2]], [lp.x - f[0] * back, lp.y + ly, lp.z - f[1] * back], fov) }, [dt, CUT[view]])
      await sh.add(`${name} ${((i + 1) * dt).toFixed(2)} s`)
    }
    if (env.DUMP) console.log(name, await run(() => { const g = window.__game, H = window.__h, a = H.a, b = g.soldiers.live.get(a)?.body; return JSON.stringify({ at: a.position.toArray(), lying: a.lying, alive: a.alive, vis: b?.mesh.visible, mask: [b?.mesh.layers.mask, b?.head?.layers.mask], bones: b?.skel.pos.map((p) => p.toArray().map((v) => +v.toFixed(2)).join()), cam: g.camera.position.toArray(), cm: g.camera.layers.mask, sphere: b?.mesh.boundingSphere }) }))
    await sh.save(`${OUT}-${name}-${view}${GUN === 'ar' ? '' : '-' + GUN}.jpg`)
  }
}
