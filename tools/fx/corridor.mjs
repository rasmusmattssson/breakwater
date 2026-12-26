// A grenade in a narrow gap between containers: do clouds show straight edges where they meet walls?
import { advance } from './lib.mjs'
export default async ({ page, run }) => {
  await run(() => { const g = window.__game, V = g.THREE.Vector3; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6; let s = 777; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; let ok = null
    for (let i = 0; i < 20000 && !ok; i++) { const p = new V(R() * 60 - 30, 0, R() * 40 - 22); if (!g.physics.bodyFits(p.clone().setY(0.02), 1.8, 0.35)) continue; const yaw = R() * 6.283, d = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), e = p.clone().setY(1), r = new V(-d.z, 0, d.x); const h = g.physics.raycast(e, d, 60); if (!h || h.distance < 14) continue
      const q = e.clone().addScaledVector(d, 7), a = g.physics.raycast(q, r, 9), b = g.physics.raycast(q, r.clone().negate(), 9); if (a && b && a.distance + b.distance < 3.4 && a.distance > 0.8 && b.distance > 0.8) ok = [p, yaw, d] }
    if (!ok) throw new Error('no corridor'); g.actors.spawn(g.player.actor, { position: ok[0], yaw: ok[1] }); g.player.actor.pitch = -0.08; g.step(1); const p = ok[0].clone().addScaledVector(ok[2], 7); p.y = 0.05; g.events.emit('explosion', { position: p, radius: 6.5, weaponId: 'frag', attacker: g.player.actor }); g.step(0.004, 0.004) })
  let t = 0; for (const ms of [250, 600]) { await advance(page, (ms - t) / 1000); t = ms; await page.screenshot({ path: `shots/fx/corridor-${ms}.png` }) } console.log('ok')
}
