// Pictures of the marksman in white.   V=close,line,far,move node tools/shot.mjs --port 5227 --query "only=soldiers,world,fx&auto=1&manual=1&seed=7" --script tools/kinds/scout.mjs
import { stage, strip, P } from './lib.mjs'
export default async (t) => {
  const { run, step, shot } = t; await stage(t); const want = (process.env.V || 'close,line,far,move').split(','), X = Number(process.env.X || -24), Z = Number(process.env.Z || -2.5)
  const put = (i, o) => run(([i, o]) => { window.__h.place(i, o); const g = window.__game, a = window.__h.actors[i], q = g.physics.groundAt(o.x, o.z, o.y ?? 3, 9); if (q) a.position.y = q.y }, [i, { weapon: 'sniper', ...o }]), clear = () => run(() => window.__h.clear()), cam = (...a) => run((x) => window.__h.cam(...x), a), snap = (n) => shot('shots/kinds/' + n + '.png')
  const seen = async (n, ...c) => { await cam(...c); await step(0.5); await cam(...c); await snap(n) }
  if (want.includes('close')) { // blue from the front and the back, red turned: one metre and a half away
    await put(0, { x: X, z: Z, yaw: P * 0.93, ads: false }); await step(1)
    await seen('scout-face', [X + 0.2, 1.66, Z + 1.15], [X, 1.62, Z], 34); await seen('scout-front', [X + 0.5, 1.45, Z + 2.3], [X, 1.08, Z], 50); await seen('scout-back', [X - 0.9, 1.6, Z - 1.9], [X, 1.2, Z], 50); await clear()
  }
  if (want.includes('line')) { for (const [i, k] of [[0, 0], [1, 1], [2, 2], [5, 3], [6, 4], [7, 5]]) await put(i, { x: X - 2.5 + k, z: Z, yaw: P * [1, 0.75, 0.2, 1.05, 1.3, 0.1][k], ads: k % 2 === 0, weapon: k === 1 || k === 4 ? 'ar' : 'sniper', crouch: k === 2 }); await step(1.2); await cam([X, 1.5, Z + 5.4], [X, 1.0, Z], 48); await snap('scout-line'); await clear() }
  if (want.includes('aim')) { await put(0, { x: X, z: Z, yaw: P * 0.95, ads: true }); await step(1); await seen('scout-aim', [X + 0.9, 1.6, Z + 1.2], [X - 0.05, 1.45, Z + 0.15], 46); await seen('scout-aim2', [X - 1.2, 1.6, Z + 0.9], [X, 1.45, Z + 0.15], 46); await clear() }
  if (want.includes('woods')) { // from the player's eyes, on a free line between the yard and the trees: where they lie in wait, and the light in the scope
    const N = Number(process.env.PLACE || 0), D = (process.env.D || '34,48').split(',').map(Number)
    const v = await run(([N, D]) => { // the page looks for such lines itself
      const g = window.__game, V = g.THREE.Vector3, ph = g.physics, got = []; let s = 7; const r = () => (s = (s * 48271) % 2147483647) / 2147483647
      const floor = (x, z) => { const q = ph.groundAt(x, z, 3, 9); return q && q.y < 1.6 ? q.y : null }
      for (let i = 0; i < 60000 && got.length <= N; i++) {
        const A = new V(-43 + r() * 86, 0, -39 - r() * 13), F = new V(-43 + r() * 86, 0, -32 + r() * 40), d = A.distanceTo(F); if (d < D[0] || d > D[1]) continue
        const ya = floor(A.x, A.z), yf = floor(F.x, F.z); if (ya === null || yf === null) continue; A.y = ya; F.y = yf + 1.62
        if (![0.35, 0.8, 1.15].every((h) => ph.lineClear(F, new V(A.x, A.y + h, A.z), 'blocksSight'))) continue
        if (!ph.groundAt(A.x + 0.4, A.z, 3, 9) || got.some((q) => Math.hypot(q[0][0] - F.x, q[0][2] - F.z) < 12)) continue
        got.push([F.toArray(), A.toArray()])
      } return got[N]
    }, [N, D]); if (!v) return console.log('no free line found'); const [F, A] = v, yaw = Math.atan2(-(F[0] - A[0]), -(F[2] - A[2])), d = Math.hypot(F[0] - A[0], F[2] - A[2]), pitch = Math.atan2(F[1] - A[1] - 1.1, d); console.log('from', F.map((x) => x.toFixed(1)).join(' '), 'to', A.map((x) => x.toFixed(1)).join(' '), d.toFixed(0) + ' m')
    await put(Number(process.env.WHO || 0), { x: A[0], z: A[2], yaw, pitch, crouch: true }); await step(1.2); const look = [A[0], A[1] + 0.9, A[2]], n = N ? '-' + N : ''
    await cam(F, look, 60); await step(0.5); await cam(F, look, 60); await snap('scout-woods' + n); await cam(F, look, 11); await step(0.5); await cam(F, look, 11); await snap('scout-woods-zoom' + n)
    for (const k of [0.6, 1]) { await run(([k, i]) => { window.__h.actors[i].glint = k }, [k, Number(process.env.WHO || 0)]); await cam(F, look, 60); await step(0.05); await cam(F, look, 60); await snap('scout-glint' + (k === 1 ? '' : '-half') + n) } await clear()
  }
  if (want.includes('move')) { await put(6, { x: X, z: Z - 5, yaw: P, ads: false, sprint: true, v: [0, 5.4] }); await step(0.8); await strip(t, 'scout-run', { follow: 6, dist: 4, az: P * 0.7, fov: 40, dt: 0.0667, n: 12, cols: 6, w: 300, h: 420, zoom: 1.6 }); await clear() }
}
