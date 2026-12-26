// Finds moments where a bot wants to move but does not, and prints what it was doing.
//   node tools/ai/trace.mjs [seed] [map] [seconds]
import { createGame } from './boot.mjs'
const [seed = 1, map = 'arena', secs = 300] = process.argv.slice(2)
const g = await createGame({ seed: Number(seed), map })
const st = new Map(); let shown = 0
for (let i = 0; i < Number(secs) * 60 && shown < 8; i++) {
  g.tick(1 / 60)
  for (const [a, b] of g.ai.brains) {
    if (!a.alive) { st.delete(a); continue }
    let s = st.get(a); if (!s || b.wish < 1 || Math.hypot(a.position.x - s.x, a.position.z - s.z) > (b.strafing ? 0.12 : 0.5)) { st.set(a, { x: a.position.x, z: a.position.z, t: g.time.now }); continue }
    if (g.time.now - s.t > 1.2 && !s.done) {
      s.done = true; shown++
      const n = b.path[b.pt], q = b.path[b.pi], T = g.ai.tac
      console.log(`t=${g.time.now.toFixed(1)} ${a.name} mode ${b.mode} legs ${b.legs} cr ${a.crouching} s ${b.sx.toFixed(2)},${b.sz.toFixed(2)} pos ${a.position.toArray().map((v) => v.toFixed(2))} vel ${a.velocity.toArray().map((v) => v.toFixed(2))} grounded ${a.grounded} hitWall ${a.hitWall} pi ${b.pi}/${b.path.length} pt ${b.pt} -> ${n !== undefined ? [T.X[n], T.Y[n], T.Z[n]].map((v) => v.toFixed(2)) : '-'} cur ${q !== undefined ? [T.X[q], T.Y[q], T.Z[q]].map((v) => v.toFixed(2)) : '-'} stuckN ${b.stuckN} pull ${b.pullTo} wish ${b.wish.toFixed(1)} req ${b.req.state}`)
    }
  }
}
