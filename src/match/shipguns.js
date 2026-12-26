import { Vector3 } from 'three'
import { surfaceY } from './ground.js'

// The warship's guns, in the mode Hold. Whoever holds the ship can order a salvo from the console on the open bridge, soldiers and bots alike:
// the turrets turn, three heavy shells leave one after the other, and about three seconds later they come down. Then the guns are loaded again for
// a long time, whoever holds the ship by then. No shell may come near a place where people arrive, and none falls on the ship itself.
//   shipguns:order { actor team position fireAt landAt }   shipguns:fired { i muzzle position from landAt }   shipguns:ready { team }
export const GUNS = {
  shells: 3, spread: 4.2, radius: 7.5, damage: 200,
  turn: 1.5, gap: 0.32, flight: 3,   // seconds: the turrets turn (at 1.3 some still did when the first shot left), between two shots, a shell is in the air
  load: 70, first: 40,               // seconds until the next salvo, and until the first one of the match
  reach: 1.8,                        // metres from the console
  clear: 4,                          // metres between the edge of the last blast and anybody who arrives
}
const SHIP = 19.5 // the quay ends here: no shell comes down nearer to the ship than this

export function createShipGuns(ctx, m) {
  const { events } = ctx, place = ctx.world.shipGuns
  if (!place?.console || !ctx.world.zones?.some((z) => z.id === 'ship')) return null
  const spawns = [...ctx.world.spawns.blue, ...ctx.world.spawns.red].map((s) => s.position), shells = []
  const far = GUNS.spread + GUNS.radius + GUNS.clear
  let readyAt = 0, told = false, cells = null, last = null, restAt = 0
  const near = (a) => Math.hypot(a.position.x - place.console.x, a.position.z - place.console.z) < GUNS.reach && Math.abs(a.position.y - place.console.y) < 1.2
  const loaded = (team) => !!m.hold && m.state === 'playing' && ctx.time.now >= readyAt && g.owner === team
  const can = (a) => a.alive && loaded(a.team)
  const g = {
    console: place.console, shells, far, spawns, radius: GUNS.radius, quay: SHIP - GUNS.spread, // what the targeting map draws
    reset, stop, update, near, can, loaded, order, allowed, open, offset,
    get wait() { return Math.max(0, readyAt - ctx.time.now) }, get last() { return last },
    get owner() { return m.hold?.places.find((q) => q.id === 'ship')?.owner || null },
  }
  function reset() { stop(); readyAt = ctx.time.now + GUNS.first; told = false; last = null }
  function stop() { shells.length = 0; rest() }
  /** The turrets go back to rest: from there they reach any target in time. */
  function rest() { restAt = 0; ctx.world.shipGuns.aim?.(null) }
  /** May this point be fired at? Every shell of the salvo then stays well away from all sixteen places where people arrive. */
  function allowed(x, z) {
    const b = ctx.world.bounds; if (z > SHIP - GUNS.spread || x < b.min.x || x > b.max.x || z < b.min.z) return false
    for (const s of spawns) if (Math.hypot(s.x - x, s.z - z) < far) return false
    return true
  }
  /** Where shell i comes down, seen from the point that was aimed at: a triangle, so that there is no way out straight through. */
  function offset(i, out) { const a = i * Math.PI * 2 / 3 + 0.5; out.x = Math.cos(a) * GUNS.spread; out.z = Math.sin(a) * GUNS.spread; return out }
  /** Cells of the bots' picture under open sky that may be fired at. Worked out once. */
  function open(tac) {
    if (cells) return cells
    cells = []; for (let c = 0; c < tac.G; c++) { const n = tac.cellNode[c]; if (n >= 0 && allowed(tac.cellX[c], tac.cellZ[c]) && surfaceY(ctx, tac.X[n], tac.Z[n]) < tac.Y[n] + 1.2) cells.push(c) }
    return cells
  }
  const o = {}
  function order(a, x, z) {
    if (!can(a) || !near(a) || !allowed(x, z)) return false
    const now = ctx.time.now, at = new Vector3(x, surfaceY(ctx, x, z), z); readyAt = now + GUNS.load; told = false; last = { actor: a, team: a.team, position: at, at: now }
    for (let i = 0; i < GUNS.shells; i++) { offset(i, o); const sx = x + o.x, sz = z + o.z, f = now + GUNS.turn + i * GUNS.gap; shells.push({ i, x: sx, y: surfaceY(ctx, sx, sz), z: sz, fireAt: f, at: f + GUNS.flight, fired: false, radius: GUNS.radius, attacker: a }) }
    ctx.world.shipGuns.aim?.(at); restAt = now + GUNS.turn + GUNS.shells * GUNS.gap + 1.5
    events.emit('shipguns:order', { actor: a, team: a.team, position: at.clone(), fireAt: now + GUNS.turn, landAt: now + GUNS.turn + GUNS.flight })
    const us = a.team === ctx.player.actor.team
    m.announce(us ? (a.isPlayer ? "The ship's guns are turning" : `${a.name} fires the ship's guns`) : "The ship's guns are firing at us", us ? 'good' : 'bad')
    return true
  }
  function update() {
    const now = ctx.time.now; if (restAt && now >= restAt) rest()
    if (!told && now >= readyAt && m.hold) { told = true; const t = g.owner; if (t) { events.emit('shipguns:ready', { team: t }); if (t === ctx.player.actor.team) m.announce("The ship's guns are loaded", 'good') } }
    for (let k = 0; k < shells.length; k++) {
      const s = shells[k]
      if (!s.fired && now >= s.fireAt) {
        s.fired = true; const M = ctx.world.shipGuns.muzzles || [ctx.world.shipGuns.muzzle], from = M[s.i % M.length].clone() // where the barrel is at this moment, before the next one takes its turn
        ctx.world.shipGuns.fired?.(s.i % M.length)
        events.emit('shipguns:fired', { i: s.i, muzzle: s.i % M.length, from, position: new Vector3(s.x, s.y, s.z), landAt: s.at, attacker: s.attacker })
      }
      if (now < s.at) continue
      shells.splice(k--, 1)
      m.blast = 'shipguns'
      ctx.combat.explode({ position: new Vector3(s.x, s.y, s.z), attacker: s.attacker, weaponId: 'airstrike', radius: GUNS.radius, maxDamage: GUNS.damage })
      m.blast = null
      if (m.state !== 'playing') return
    }
  }
  return g
}
