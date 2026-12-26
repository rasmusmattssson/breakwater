import { Vector3 } from 'three'
import { rand } from './config.js'

// The marksman in white. It lies in wait in the woods or somewhere high, looks for a long shot, fires a few times and is gone to another place.
// What makes it fair: before the first shot its scope catches the light for a while (actor.glint 0..1, long enough to step behind something), it never stays
// where it has just fired from, and after it has killed somebody it leaves that one alone for a while unless they come close.
const WOODS = -37                                   // north of this line stand the trees
const GLINT = { recruit: 1.7, regular: 1.25, veteran: 0.9 }, AGAIN = 0.8 // seconds of light before the first shot and before each later one
const CLOSE = 13                                    // closer than this it fights like everybody else
const SPARE = 14                                    // seconds after their return

export function createScouts(ctx, tac, places) {
  const { X, Y, Z } = tac
  // every spot worth lying in wait: long views from between the trees, from roofs, towers and containers. For each the coarse cells one really sees from
  // it, 14 to 85 m away. Worked out in small portions during the first seconds of a match (step), so loading takes no longer.
  const perches = [], E = new Vector3(), P = new Vector3(); let at = 0
  {
    const add = (n, high) => { if (!perches.some((q) => Math.hypot(q.x - X[n], q.z - Z[n]) < 1.7 && Math.abs(q.y - Y[n]) < 1)) perches.push({ n, x: X[n], y: Y[n], z: Z[n], high, woods: Z[n] < WOODS, cells: null }) }
    for (const g of places.lookouts) for (const n of g.best) add(n, true)
    tac.spots.forEach((n) => { if (Z[n] < WOODS ? tac.tight[n] || tac.cover[n] : Y[n] > 3) add(n, Z[n] >= WOODS) })
  }
  function step(count = 4) {
    for (; count > 0 && at < perches.length; count--) {
      const q = perches[at++], list = []; E.set(q.x, q.y + 1.4, q.z)
      for (let c = 0; c < tac.G; c++) { const n = tac.cellNode[c]; if (n < 0) continue; const d = Math.hypot(X[n] - q.x, Z[n] - q.z); if (d > 14 && d < 85 && ctx.physics.lineClear(E, P.set(X[n], Y[n] + 1.2, Z[n]), 'blocksSight')) list.push(c) }
      q.cells = Int16Array.from(list)
    }
    return at >= perches.length
  }

  function reset(b) { b.scout = true; b.gunRest = Infinity; b.free = true; b.perch = null; b.quiet = 0; b.quota = 2 + Math.floor(Math.random() * 3); b.glintAt = 0; b.spare = null; b.a.glint = 0; b.a.stealth = 1 }
  function release(b) { if (!b.scout) return; b.scout = false; b.gunRest = 0; b.spare = null; b.a.glint = 0; b.a.stealth = 1 }

  /** Another place: far enough from the last one, not close to enemies, with a view of where they are believed to be. */
  function pick(b) {
    const sq = b.sq, p = b.a.position, home = ctx.world.spawns[b.team][0].position, away = ctx.world.spawns[b.team === 'blue' ? 'red' : 'blue'][0].position, span = home.distanceTo(away) || 1
    let best = null, bs = -1e9
    for (const q of perches) {
      if (!q.cells || q.cells.length < 8) continue
      const prog = ((q.x - home.x) * (away.x - home.x) + (q.z - home.z) * (away.z - home.z)) / (span * span); if (prog > (q.woods ? 0.5 : 0.3)) continue // its own half: it shoots from far away. Not from the roofs near the middle: those see most, but everybody sees them too, and only blue has them close by
      const d = Math.hypot(q.x - p.x, q.z - p.z); if (b.perch && Math.hypot(q.x - b.perch.x, q.z - b.perch.z) < 11) continue
      let v = 0; for (let i = 0; i < q.cells.length; i++) v += sq.total[q.cells[i]]
      let s = Math.min(1.6, v * 0.8) + (q.woods ? 1.15 : 0.35) + Math.min(60, q.cells.length) * 0.006 - d * 0.03 - Math.max(0, prog) * 0.9 - sq.danger[tac.cellOf[q.n]] * 0.6 - Math.min(2, sq.around(tac.cellOf[q.n])) * 0.8 + Math.random() * 0.9
      for (const o of sq.bots) if (o !== b && o.a.alive && o.goal >= 0 && Math.hypot(X[o.goal] - q.x, Z[o.goal] - q.z) < 5) s -= 1
      if (s > bs) { bs = s; best = q }
    }
    b.perch = best; b.quota = b.shots + 2 + Math.floor(Math.random() * 3); return best ? best.n : -1
  }
  /** The light in the scope, and the trigger that waits for it. Runs before the hands (aim.js). */
  function drive(b, now) {
    const a = b.a, c = b.target, live = !!c && c.vis && b.aimed && b.w.scope
    if (live) {
      const need = GLINT[ctx.match?.config?.difficulty] ?? GLINT.regular; b.glintLast = now
      if (!b.glintAt || b.glintOn !== c.e) { b.glintAt = now; b.glintOn = c.e } else if (a.lastShotAt > b.glintAt) b.glintAt = a.lastShotAt - need + AGAIN
      a.glint = Math.min(1, (now - b.glintAt) / (need * 0.6))
      if (now - b.glintAt < need && Math.hypot(c.pos.x - a.position.x, c.pos.z - a.position.z) > 7) b.pauseT = Math.max(b.pauseT, now + 0.02)
    } else if (b.glintAt && now - b.glintLast > 0.5) { b.glintAt = 0; a.glint = 0 }
    a.stealth = b.legs !== 'path' && now - a.lastShotAt > 2.5 && Math.hypot(a.velocity.x, a.velocity.z) < 0.4 ? 2.1 : 1
  }
  /** Leave alone whoever it has just killed. */
  const spares = (b, c, now) => !!b.spare && b.spare.e === c.e && now < b.spare.until && Math.hypot(c.pos.x - b.a.position.x, c.pos.z - b.a.position.z) > CLOSE + 5 && now - c.hurtMeAt > 4
  ctx.events.on('kill', ({ victim, attacker }) => { const b = attacker && ctx.ai?.brains?.get(attacker); if (b?.scout) { b.spare = { e: victim, until: ctx.time.now + 4 + SPARE }; b.quota = b.shots } })

  return { perches, step, reset, release, pick, drive, spares, CLOSE }
}
