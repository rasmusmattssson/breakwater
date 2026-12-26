// Both teams in the real port, at 6 m and down the longest clear lane, in sun and in shade.   --query "auto=1&manual=1&seed=7&god=1&worldnew"
import { setup, P } from './lib.mjs'
export default async (t) => {
  const { run, step, shot } = t; await setup(t)
  const lanes = await run(() => { // longest clear lines on the ground, sorted into sun and shade
    const g = window.__game, V = g.THREE.Vector3, ph = g.physics, sunObj = g.world.sun, sd = sunObj?.isVector3 ? sunObj.clone().normalize() : sunObj?.position ? sunObj.position.clone().sub(sunObj.target?.position || new V()).normalize() : new V(-0.6, 0.5, 0.35).normalize(), b = g.world.bounds, best = { sun: null, shade: null }
    const lit = (x, y, z) => !ph.raycast(new V(x, y + 1.2, z), sd, 120)
    for (let x = b.min.x + 4; x < b.max.x - 4; x += 3) for (let z = b.min.z + 4; z < b.max.z - 4; z += 3) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, d = new V(Math.sin(a), 0, Math.cos(a)), q = ph.groundAt(x, z, 1, 3); if (!q || Math.abs(q.y) > 0.3) continue
      const side = new V(d.z, 0, -d.x); let L = 44; for (const s of [-2.2, 0, 2.2]) { const h = ph.raycast(new V(x + side.x * s, 1.0, z + side.z * s), d, 44); if (h) L = Math.min(L, h.distance) }
      const D = Math.min(40, Math.floor(L - 2)); if (D < 14) continue
      let ground = true; for (let m = 2; m <= D; m += 3) { const q2 = ph.groundAt(x + d.x * m, z + d.z * m, 1, 2); if (!q2 || Math.abs(q2.y) > 0.25) ground = false } if (!ground) continue
      const e = [x + d.x * D, z + d.z * D], n = [-1.6, 0, 1.6].filter((s) => lit(e[0] + side.x * s, 0, e[1] + side.z * s)).length, kind = n === 3 ? 'sun' : n === 0 ? 'shade' : null
      if (kind && (!best[kind] || D > best[kind].D)) best[kind] = { x, z, dx: d.x, dz: d.z, D }
    }
    return best
  })
  console.log(JSON.stringify(lanes)); await run(() => { const g = window.__game; for (const o of g.viewScene.children) if (!o.isLight) o.visible = false })
  for (const [kind, l] of Object.entries(lanes)) { if (!l) continue
    const end = [l.x + l.dx * l.D, l.z + l.dz * l.D], sx = l.dz, sz = -l.dx, face = Math.atan2(l.dx, l.dz) // facing the camera
    await run((L) => { window.__h.clear(); L.forEach(([i, o]) => window.__h.place(i, o)) }, [[0, -1.9, 0, 1], [1, -1.1, 0.5, 0], [2, -0.4, 1.3, 1], [5, 0.4, 0, 1], [6, 1.1, 0.5, 0], [7, 1.9, 1.3, 1]].map(([i, s, turn, ads]) => [i, { x: end[0] + sx * s, z: end[1] + sz * s, y: 0, yaw: face + turn, ads: !!ads, crouch: i === 1 || i === 6 }]))
    await step(1.4)
    for (const [d, fov] of [[6, 45], [l.D, 45]]) { await run(([c, k, f]) => window.__h.cam(c, k, f), [[end[0] - l.dx * d, 1.6, end[1] - l.dz * d], [end[0], 1.0, end[1]], fov]); await shot(`shots/soldiers/port-${kind}-${d}.png`) }
  }
}
