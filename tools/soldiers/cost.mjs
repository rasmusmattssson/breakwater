// Draw calls, triangles and animation time with all eleven soldiers in view, plus corpses.
import { setup, P } from './lib.mjs'
export default async (t) => {
  await setup(t)
  console.log(JSON.stringify(await t.run(() => {
    const g = window.__game, H = window.__h, info = g.renderer.info, W = ['ar', 'smg', 'shotgun', 'sniper', 'pistol'], D = 1 / 60, out = {}
    for (let i = 0; i < 11; i++) H.place(i, { x: -7.5 + i * 1.5, z: 16, yaw: Math.PI, weapon: W[i % 5], v: i % 2 ? [0, 0] : [0.01, 0], ads: i % 3 > 0 })
    H.cam([0, 2, 30], [0, 1, 16], 60); info.autoReset = false
    const frame = (vis) => { g.soldiers.root.visible = vis; info.reset(); g.step(D, D); return [info.render.calls, info.render.triangles] }
    frame(true); const a = frame(true), b = frame(false); g.soldiers.root.visible = true
    out.calls = a[0] - b[0]; out.triangles = a[1] - b[1]; out.perSoldier = [(a[0] - b[0]) / 11, Math.round((a[1] - b[1]) / 11)]; info.autoReset = true
    const time = (n) => { const q = performance.now(); let u = 0; for (let i = 0; i < n; i++) { g.time.now += D; g.time.frame++; g.ai.update(D); g.soldiers.update(D); u += g.soldiers.stats.updates } return { msPerFrame: +((performance.now() - q) / n).toFixed(4), poses: u / n } }
    { const bs = [...g.soldiers.live.values()].filter((r) => r.body).map((r) => r.body.skel), q = performance.now(); for (let i = 0; i < 3000; i++) for (const s of bs) { s.dirty = true; s.update() } out.boneMatricesMsPerFrame = +((performance.now() - q) / 3000).toFixed(4) }
    time(300); out.standing = time(3000); for (const [a, s] of H.script) { s.v = (n) => [Math.sin(n * 0.9 + a.position.z) * 4, 0]; a.ads = false } out.running = time(3000)
    for (let i = 0; i < 7; i++) g.combat.damage(H.actors[i], 500, { attacker: null, weaponId: 'ar', part: 'torso', dir: new g.THREE.Vector3(1, 0, 0) }); out.sevenRagdolls = time(60)
    return out
  })))
}
