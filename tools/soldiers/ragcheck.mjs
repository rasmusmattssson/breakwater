// Numbers for many deaths: do bodies settle, stay down, rest on the ground?   node tools/shot.mjs ... --script tools/soldiers/ragcheck.mjs
import { setup, P } from './lib.mjs'
export default async (t) => {
  const { run, step } = t; await setup(t)
  const out = await run(async (N) => {
    const g = window.__game, H = window.__h, V = g.THREE.Vector3, res = [], W = ['ar', 'smg', 'shotgun', 'sniper', 'pistol', 'frag', 'airstrike', 'knife']
    for (let k = 0; k < N; k++) {
      H.clear(); const w = W[k % W.length], an = k * 2.4, sp = k % 3 === 0 ? 5 : 0, i = k % 11
      const a = H.place(i, { x: 0, z: 16, yaw: k * 1.7, v: [Math.sin(k) * sp, Math.cos(k) * sp], ads: !sp, crouch: k % 5 === 4 }); g.step(0.4, 1 / 60)
      const blast = w === 'frag' || w === 'airstrike'
      g.combat.damage(a, 500, { attacker: null, weaponId: w, part: k % 4 ? 'torso' : 'head', dir: new V(Math.sin(an), blast ? 0.5 : 0, Math.cos(an)).normalize(), point: k % 4 ? new V(a.position.x, a.position.y + 1.2, a.position.z) : a.eye() })
      const b = g.soldiers.corpses.at(-1), r = b.rag, p0 = a.position.clone(); let low = 9, rise = 0, riseAt = 0, vmax = 0, sleep = 0, down = 0, peak = 0
      const c = new V()
      for (let f = 0; f < 420; f++) {
        g.soldiers.update(1 / 60); c.set(0, 0, 0); for (const q of r.p) c.add(q); c.divideScalar(15); peak = Math.max(peak, c.y)
        if (c.y < low) low = c.y; if (!down && c.y < 0.32) { down = f / 60; low = c.y } else if (down && c.y - low > rise) { rise = c.y - low; riseAt = f / 60 }
        if (!sleep && r.asleep) sleep = f / 60
      }
      let gap = 9; const RAD = [0.125, 0.125, 0.13, 0.13, 0.12, 0.055, 0.055, 0.045, 0.045, 0.078, 0.078, 0.062, 0.062, 0.036, 0.036]
      r.p.forEach((q, n) => { const s = g.physics.groundAt(q.x, q.z, q.y + 0.3, 3); if (s) gap = Math.min(gap, q.y - RAD[n] - s.y) })
      res.push({ k, w, down: +down.toFixed(2), sleep: +sleep.toFixed(2), rise: +rise.toFixed(3), riseAt: +riseAt.toFixed(2), gap: +gap.toFixed(3), far: +Math.hypot(c.x - p0.x, c.z - p0.z).toFixed(2), peak: +peak.toFixed(2), end: +c.y.toFixed(2) })
    }
    return res
  }, Number(process.env.N || 48))
  for (const r of out) console.log(JSON.stringify(r))
  const m = (f) => Math.max(...out.map(f)); console.log('max rise', m((r) => r.rise), 'max sleep', m((r) => r.sleep), 'never slept', out.filter((r) => !r.sleep).length, 'gap', Math.min(...out.map((r) => r.gap)), m((r) => r.gap))
}
