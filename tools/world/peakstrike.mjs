// The heaviest moment there is: every bot alive, Santa's sleigh in the picture, seven presents going off, from the busiest places on the map.
//   node tools/shot.mjs --port 5211 --query "auto=1&manual=1&seed=7&god=1&bots=12" --script tools/world/peakstrike.mjs
export default async ({ page, run }) => {
  await page.waitForFunction(() => window.__game.fx.stats().sleigh, { timeout: 20000 }); await run(() => { const g = window.__game; g.match.scoreLimit = 1e9; g.step(1) })
  const out = []
  for (const [x, z, yaw] of [[-30, 15, -1.57], [31, 15.6, 1.57], [-30, -18, -1.8], [28, -17.6, 1.3], [-24, 14, -0.9], [24, -20, 2.4], [-12, 3.4, -1.7], [0, 20, 0]]) out.push(await run(([x, z, yaw]) => {
    const g = window.__game, V = g.THREE.Vector3, a = g.player.actor, I = g.renderer.info.render, f = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), p = new V(x, 0, z).addScaledVector(f, 26); let t = 0, c = 0, base = 0
    const look = () => { a.position.set(x, 0.05, z); a.yaw = yaw; if (g.player.yaw !== undefined) g.player.yaw = yaw }
    for (let i = 0; i < 4; i++) { look(); g.step(1 / 60); base = Math.max(base, I.triangles) }
    g.events.emit('airstrike:incoming', { position: p.setY(0), direction: new V(-f.z, 0, f.x), delay: 3.4, kind: 'line', count: 7, gap: 4.5, interval: 0.13 })
    for (let s = 0; s < 4.4; s += 0.2) { look(); g.step(0.2, 1 / 30); t = Math.max(t, I.triangles); c = Math.max(c, I.calls); if (s > 3.3 && s < 3.7) for (let k = 0; k < 7; k++) g.events.emit('explosion', { position: p.clone().add(new V(k * 2 - 6, 0, 0)), radius: 8, weaponId: 'airstrike' }) }
    g.step(1, 1 / 20); return [x, z, base, t, c]
  }, [x, z, yaw]))
  for (const o of out) console.log('at', o[0], o[1], 'without', o[2], 'with the sleigh', o[3], 'calls', o[4])
  const T = Math.max(...out.map((o) => o[3])), C = Math.max(...out.map((o) => o[4])); console.log(T <= 2.0e6 && C < 450 ? 'PASS' : 'FAIL', 'worst moment', T, 'triangles', C, 'calls')
}
