// Feet and small things in open sunlit ground, gun hidden: landing, sprinting, grenade bounce.   PART=land|run|bounce  SURFACE=concrete|dirt|metal
import { seq } from './lib.mjs'
const P = process.env.PART || 'land', S = process.env.SURFACE || 'concrete'
export default async ({ page, run }) => {
  console.log(await run((S) => { const g = window.__game, V = g.THREE.Vector3; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6; let s = 4321; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; let ok = null
    let sun = null; g.scene.traverse((o) => { if (o.isDirectionalLight && !sun) sun = o.position.clone().sub(o.target.position).normalize() })
    for (let i = 0; i < 20000 && !ok; i++) { const p = new V(R() * 60 - 30, 0, R() * 40 - 22); if (!g.physics.bodyFits(p.clone().setY(0.02), 1.8, 0.35)) continue; const yaw = R() * 6.283, d = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), q = p.clone().addScaledVector(d, 4), gr = g.physics.groundAt(q.x, q.z, 2), e = p.clone().setY(1.6)
      if (!gr || Math.abs(gr.y) > 0.05 || gr.surface === 'water') continue; const up = q.clone().setY(gr.y + 0.1); if (!g.physics.lineClear(e, up) || (sun && g.physics.raycast(up, sun, 80)) || !g.physics.bodyFits(q.clone().setY(gr.y + 0.02), 1.8, 0.8)) continue; ok = [p, yaw, d, q.setY(gr.y), gr.surface] }
    g.actors.spawn(g.player.actor, { position: ok[0], yaw: ok[1] }); g.player.actor.pitch = -0.36; g.viewScene.visible = false; g.step(1)
    g.T = { q: ok[3], d: ok[2], S, a: { position: ok[3], isPlayer: false, groundSurface: S, eye: (o) => o.copy(ok[3]).setY(1.6), team: 'red', id: 3 } }; return ok[4] }, S))
  const o = { times: [30, 150, 450], cols: 3 }
  if (P === 'land') await seq(page, `ground-land-${S}`, () => { const g = window.__game; g.events.emit('land', { actor: g.T.a, speed: 9, surface: g.T.S }) }, null, o)
  if (P === 'run') await seq(page, `ground-run-${S}`, () => { const g = window.__game; g.T.q.x += g.T.d.z * 1.6; g.T.q.z -= g.T.d.x * 1.6; for (let i = 0; i < 4; i++) { g.T.q.x -= g.T.d.z * 0.8; g.T.q.z += g.T.d.x * 0.8; g.events.emit('footstep', { actor: g.T.a, surface: g.T.S, sprinting: true }); g.step(0.12) } }, null, o)
  if (P === 'bounce') await seq(page, `ground-bounce-${S}`, () => { const g = window.__game; g.events.emit('grenade:bounce', { position: g.T.q.clone().setY(g.T.q.y + 0.05), speed: 6, surface: g.T.S }) }, null, o)
}
