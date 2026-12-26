// Finds bots that keep walking without getting anywhere, with the modes and turns they went through.
//   node tools/ai/jitter.mjs [seed] [map] [seconds]
import { createGame } from './boot.mjs'
const [seed = 1, map = 'live', secs = 300] = process.argv.slice(2)
const g = await createGame({ seed: Number(seed), map }), st = new Map(), T = g.ai.tac
for (let i = 0; i < secs * 60; i++) {
  g.tick(1 / 60)
  for (const [a, b] of g.ai.brains) {
    if (!a.alive) { st.delete(a); continue }
    let s = st.get(a); if (!s) st.set(a, (s = { x: a.position.x, z: a.position.z, t: 0, want: 0, run: 0, lx: a.position.x, lz: a.position.z, log: [], m: '' }))
    s.t += 1 / 60; s.want += b.wish / 60; s.run += Math.hypot(a.position.x - s.lx, a.position.z - s.lz); s.lx = a.position.x; s.lz = a.position.z
    const m = `${b.mode}/${b.legs}${a.crouching ? '/cr' : ''}${b.soft ? '/soft' : ''}${b.stuckN ? '/N' + b.stuckN : ''}`; if (m !== s.m) { s.m = m; s.log.push(`${s.t.toFixed(2)} ${m}`) }
    const net = Math.hypot(a.position.x - s.x, a.position.z - s.z)
    if ((b.strafing ? s.run > 0.5 : net > 0.6) || (s.want / s.t < 0.6 && s.t > 0.5)) {
      if (s.t > 1.4 && s.want / s.t > 1) { const n = b.path[b.pt]; console.log(`t=${g.time.now.toFixed(1)} ${a.name} ${s.t.toFixed(2)}s at ${s.x.toFixed(1)},${a.position.y.toFixed(1)},${s.z.toFixed(1)} run ${s.run.toFixed(2)} net ${net.toFixed(2)} want ${(s.want / s.t).toFixed(1)} pt ${n >= 0 ? T.X[n].toFixed(1) + ',' + T.Y[n].toFixed(1) + ',' + T.Z[n].toFixed(1) : '-'} | ${s.log.join(' > ')}`) }
      st.delete(a)
    }
  }
}
