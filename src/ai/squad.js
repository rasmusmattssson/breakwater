import { clamp } from './config.js'

// What one team knows together: where each enemy probably is (a probability per 4 m cell that
// spreads out while nobody sees them), where team mates died, which ways are taken, who engages whom.

export function createSquad(ctx, tac, team) {
  const G = tac.G
  const sq = {
    team, bots: [], enemies: new Map(), // actor -> { bel, sum, x, z, t, vel }
    total: new Float32Array(G), danger: new Float32Array(G), traffic: new Float32Array(G), cost: new Float32Array(G), seen: new Float32Array(G).fill(-99),
    engaged: new Map(), nadeAt: 0, laneCount: new Float32Array(Math.max(1, tac.lanes.length)), laneHeat: new Float32Array(Math.max(1, tac.lanes.length)),
  }
  const tmp = new Float32Array(G)
  const home = (enemyTeam) => ctx.world.spawns[enemyTeam]
  let turn = 0

  const track = (e) => { let k = sq.enemies.get(e); if (!k) sq.enemies.set(e, (k = { e, bel: new Float32Array(G), alive: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, t: -99, by: null })); return k }
  function fill(k, fn) { let s = 0; for (let c = 0; c < G; c++) { tmp[c] = tac.cellCount[c] ? fn(c) : 0; s += tmp[c] } for (let c = 0; c < G; c++) { const v = s > 0 ? tmp[c] / s : 0; sq.total[c] += v - k.bel[c]; k.bel[c] = v } }

  /** An enemy came back: they are somewhere around their spawns, most likely the ones far from us. */
  sq.respawned = (e) => {
    const k = track(e), sp = home(e.team); k.alive = true; k.t = -99
    fill(k, (c) => {
      let v = 0
      for (const s of sp) { const d = Math.hypot(tac.cellX[c] - s.position.x, tac.cellZ[c] - s.position.z); if (d < 7) v = Math.max(v, 1 - d / 7) }
      return v
    })
  }
  sq.died = (e) => { const k = track(e); k.alive = false; for (let c = 0; c < G; c++) { sq.total[c] -= k.bel[c]; k.bel[c] = 0 } }
  sq.forget = (e) => { if (sq.enemies.has(e)) { sq.died(e); sq.enemies.delete(e) } }
  /** Someone knows where an enemy is, within `err` metres. */
  sq.report = (e, x, y, z, vx, vz, err, now, by) => {
    const k = track(e); if (!k.alive) return
    if (now - k.t < 0.1 && err > 0.5) return
    const r = 3 + err; k.x = x; k.y = y; k.z = z; k.vx = vx; k.vz = vz; k.t = now; k.err = err; k.by = by
    fill(k, (c) => { const d = Math.hypot(tac.cellX[c] - x, tac.cellZ[c] - z); return d < r ? 1.01 - d / r : 0 })
  }
  sq.casualty = (x, z, w) => { for (let c = 0; c < G; c++) { const d = Math.hypot(tac.cellX[c] - x, tac.cellZ[c] - z); if (d < 7) sq.danger[c] = Math.min(2.5, sq.danger[c] + w * (1 - d / 7)) } }

  /** One small piece of work per frame: spread and clear the picture of one enemy. */
  sq.update = (dt, now) => {
    const list = [...sq.enemies.values()]
    if (list.length) {
      const k = list[turn++ % list.length], step = dt * list.length // seconds since this enemy's last turn
      if (k.alive) {
        const b = k.bel, F = tac.flow, GX = tac.GX, spread = clamp(step * 0.85, 0, 0.6) * 0.25
        let s = 0
        tmp.fill(0)
        for (let c = 0; c < G; c++) {
          const v = b[c]; if (v < 1e-5) continue
          let stay = v
          for (let d = 0; d < 4; d++) { const q = F[c * 4 + d]; if (q > 0) { const m = v * q * spread; stay -= m; tmp[c + (d === 0 ? 1 : d === 1 ? -1 : d === 2 ? GX : -GX)] += m } }
          tmp[c] += stay
        }
        const fresh = now - k.t < 0.6
        for (let c = 0; c < G; c++) { if (tmp[c] && !fresh && now - sq.seen[c] < 0.7) tmp[c] *= 0.25; s += tmp[c] }
        if (s < 1e-3) { sq.total.forEach((_, c) => { sq.total[c] -= b[c]; b[c] = 0 }); fill(k, (c) => (now - sq.seen[c] > 4 ? 1 : 0.02)) }
        else for (let c = 0; c < G; c++) { const v = tmp[c] / s; sq.total[c] += v - b[c]; b[c] = v }
      }
      if (turn % list.length === 0) {
        const fade = Math.exp(-step / 14)
        for (let c = 0; c < G; c++) { sq.danger[c] *= fade; if (sq.total[c] < 0) sq.total[c] = 0; sq.cost[c] = sq.danger[c] * 0.8 + sq.traffic[c] * 0.3 }
        sq.laneHeat.fill(0); for (let c = 0; c < G; c++) sq.laneHeat[tac.laneOf[c]] += sq.total[c]
      }
    }
  }
  /** Belief around a cell, including its neighbours. */
  sq.around = (c) => { const T = sq.total, X = tac.GX; return T[c] + 0.6 * ((T[c - 1] || 0) + (T[c + 1] || 0) + (T[c - X] || 0) + (T[c + X] || 0)) }
  /** Spread the team over the lanes, a little more where the enemies seem to be. */
  sq.pickLane = (bot) => {
    const n = tac.lanes.length; if (n < 2) return 0
    sq.laneCount.fill(0)
    for (const b of sq.bots) if (b !== bot && b.a.alive) sq.laneCount[b.lane]++
    const p = ctx.actors.player; if (p && p.alive && p.team === team) { const c = tac.cellAt(p.position.x, p.position.z); if (c >= 0) sq.laneCount[tac.laneOf[c]] += 0.7 }
    let best = 0, bs = 1e9
    for (let i = 0; i < n; i++) { const s = sq.laneCount[i] - sq.laneHeat[i] * 0.35 + Math.random() * 0.9; if (s < bs) { bs = s; best = i } }
    return best
  }
  sq.addTraffic = (path, w, list) => {
    let last = -1
    for (const n of path) { const c = tac.cellOf[n]; if (c !== last) { sq.traffic[c] += w; list.push(c); last = c } }
  }
  sq.dropTraffic = (list, w) => { for (const c of list) sq.traffic[c] = Math.max(0, sq.traffic[c] - w); list.length = 0 }
  return sq
}
