// One moment at full size.  POS=x,z YAW=..  (default: a fixed place beside the container tunnel)
import { advance } from './lib.mjs'
export default async ({ page, run, shot }) => {
  await run(() => { const g = window.__game, V = g.THREE.Vector3; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6; let s = 12345; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; let ok = null
    for (let i = 0; i < 6000 && !ok; i++) { const p = new V(R() * 60 - 30, 0, R() * 40 - 22); if (!g.physics.bodyFits(p.clone().setY(0.02), 1.8, 0.35)) continue; const yaw = R() * 6.283, d = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), e = p.clone().setY(1.6), h = g.physics.raycast(e, d, 60); if (h && h.distance > 14 && h.distance < 30) ok = [p, yaw, d] }
    g.actors.spawn(g.player.actor, { position: ok[0], yaw: ok[1] }); g.player.actor.pitch = -0.08; g.step(1); const p = ok[0].clone().addScaledVector(ok[2], 8); p.y = 0.05; g.events.emit('explosion', { position: p, radius: 6.5, weaponId: 'frag', attacker: g.player.actor }); g.step(0.004, 0.004) })
  let t = 0; for (const ms of (process.env.MS || '300,600').split(',').map(Number)) { await advance(page, (ms - t) / 1000); t = ms; await page.screenshot({ path: `shots/fx/zoom-${ms}.png` }) } console.log('ok')
}
