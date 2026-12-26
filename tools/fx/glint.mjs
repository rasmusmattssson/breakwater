// Is the round spot on a wall during a burst the mirror highlight of the muzzle light?  Same shot with the light on and off.
import { execFileSync } from 'node:child_process'
const seeded = () => { let s = 90210; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647 }
export default async ({ page, run }) => {
  const files = []
  for (const off of [false, true]) {
    await run(seeded)
    await run((off) => { const g = window.__game, V = g.THREE.Vector3, a = g.player.actor; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6
      if (!window.SPOT) for (let i = 0; i < 20000 && !window.SPOT; i++) { const p = g.nav.randomPoint(); if (!p || p.y > 1) continue; const yaw = Math.random() * 6.283, d = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), e = p.clone(); e.y += 1.6; const h = g.physics.raycast(e, d, 60); if (h && h.surface === 'metal' && h.distance > 4 && h.distance < 6 && Math.abs(h.normal.y) < 0.1 && h.normal.dot(d) > -0.9 && h.normal.dot(d) < -0.75) window.SPOT = [p, yaw] }
      const L = g.scene.children.filter((o) => o.isPointLight && !o.castShadow); window.L = L.length
      if (off) for (const l of L) Object.defineProperty(l, 'intensity', { get: () => 0, set() {} })
      g.actors.spawn(a, { position: window.SPOT[0], yaw: window.SPOT[1] }); a.pitch = 0; g.step(1.5); g.input.set('ads', true); g.step(0.4); g.input.set('fire', true); g.step(0.35, 1 / 120); g.input.set('fire', false); g.step(0.004, 0.004) }, off)
    const f = `/tmp/glint-${process.pid}-${off}.png`; await page.screenshot({ path: f }); files.push(f)
    if (!off) console.log('lights', await run(() => window.L))
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', files[0], '-i', files[1], '-filter_complex', '[0]scale=900:-1[a];[1]scale=900:-1[b];[a][b]hstack', '-frames:v', '1', 'shots/fx/glint.png'])
}
