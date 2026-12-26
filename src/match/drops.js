import { Vector3 } from 'three'
import { WEAPONS } from '../shared/weaponData.js'
import { surfaceY } from './ground.js'

// Supply drops. A present is announced to both teams, floats down under a parachute and lies there until somebody opens it: that takes a moment, and only
// one gets what is inside. Nobody owns it, enemies can shoot whoever kneels beside it.
//   drop:coming { drop }   drop:chute { drop } the parachute opens   drop:landed { drop }   drop:opening { drop actor }   drop:taken { drop actor weaponId rounds }   drop:gone { drop }
export const DROPS = {
  at: [0.14, 0.36, 0.60, 0.82],      // when, as shares of the match (m.progress): the clock or the score, whichever is further
  gap: 40,                           // seconds at least from one that is gone to the next
  notice: 4, fall: 13, free: 1.5,    // seconds: announced, then in the air, of which it drops freely before the parachute opens
  height: 38,                        // metres above the ground where it is first seen
  open: 2.4, reach: 2.1,             // seconds to open it, metres from its middle
  life: 70,                          // seconds it lies there
}
const GUNS = ['firework', 'snowball'], NAMES = { firework: 'firework launcher', snowball: 'snowball launcher' }, ROUNDS = { firework: 'rockets', snowball: 'snowballs' }
// the booms of the two quay cranes are only drawn, nothing can collide with them so high up
const HIGH = [-20.6, 20.6].map((x) => ({ x, half: 2.3, y0: 16.5, y1: 22.5, z0: -5, z1: 52 }))
const CANOPY = 2.7                   // metres from the middle to the rim: nothing solid may be nearer than this on the way down

export function createDrops(ctx, m) {
  const { events, input } = ctx, player = ctx.player.actor, off = new URLSearchParams(globalThis.location?.search || '').get('drops') === '0'
  const places = (ctx.world.drops || []).map((p) => p.position || p), asked = new Map()
  let n = 0, nextAt = 0, side = 1, first = 0, serial = 0, used = [], sleighUntil = 0, slants = null
  const g = {
    live: null, rules: DROPS, names: NAMES, words: ROUNDS, count: { blue: 0, red: 0 },
    reset, stop, update, begin, near, open,
    /** Something of ours is in the sky or about to be: the sleigh waits. */
    get flying() { return !!g.live && (g.live.state === 'coming' || g.live.state === 'air') },
    get wait() { return g.flying ? Math.max(0, g.live.landAt - ctx.time.now) : 0 },
  }
  events.on('airstrike:incoming', (e) => { if (e.kind === 'line') sleighUntil = ctx.time.now + e.delay + 5 })

  function reset() { stop(); n = 0; nextAt = 0; used = []; sleighUntil = 0; first = Math.random() < 0.5 ? 0 : 1; side = Math.random() < 0.5 ? 1 : -1; g.count.blue = g.count.red = 0 }
  function stop() { asked.clear(); if (g.live) { const d = g.live; g.live = null; d.state = 'gone'; events.emit('drop:gone', { drop: d, quiet: true }) } }

  // ---- where ----
  /** A way down on which the canopy touches nothing: straight, or leaning out from under a crane. Worked out once for each place. */
  function slantOf(i) {
    if (!slants) slants = places.map((p) => {
      const y = surfaceY(ctx, p.x, p.z), a = new Vector3(), dir = new Vector3(), up = new Vector3(0, 1, 0); let best = null
      for (const tilt of [0, 0.12, 0.22, 0.32, 0.45, 0.6]) for (let k = 0; k < (tilt ? 12 : 1); k++) {
        const w = k * Math.PI / 6, sx = Math.cos(w) * tilt, sz = Math.sin(w) * tilt; let free = 1e9
        for (const s of [0, 0.9, 1.8, CANOPY]) for (let r = 0; r < (s ? 18 : 1); r++) { // the middle, and three rings of lines up to the rim of the canopy: a beam must not slip through between them
          const q = (r / 18) * Math.PI * 2; a.set(p.x + Math.cos(q) * s, y + (s > 1 ? 4.6 : 1.4), p.z + Math.sin(q) * s); a.x += sx * (a.y - y); a.z += sz * (a.y - y)
          const h = ctx.physics.raycast(a, dir.set(sx, 1, sz).normalize(), 46, 'blocksMove'); free = Math.min(free, h ? h.distance : 46)
        }
        for (const c of HIGH) for (let h = c.y0 - 6.6; h < c.y1 - 4.5; h += 0.5) if (Math.abs(p.x + sx * h - c.x) < c.half + CANOPY && p.z + sz * h > c.z0 - CANOPY && p.z + sz * h < c.z1 + CANOPY) { free = Math.min(free, h); break }
        if (!best || free > best.free + 0.5) best = { x: sx, z: sz, free }
        if (best.free >= 45.5) return best
      }
      return best
    })
    return slants[i]
  }
  /** Each team gets as many on its own half as the other: one side by lot, then the other one. No place twice in a match. */
  function choose() {
    const open = places.map((p, i) => i).filter((i) => !used.includes(i) && (Math.sign(places[i].x) || side) === side); side = -side
    const i = open.length ? open[Math.floor(Math.random() * open.length)] : Math.floor(Math.random() * places.length); used.push(i); return i
  }

  /** Sends one on its way. For tests: at = number of the place, weaponId = what is in it. */
  function begin({ at, weaponId } = {}) {
    if (!places.length) return null
    const now = ctx.time.now, i = at ?? choose(), p = places[i], ground = new Vector3(p.x, surfaceY(ctx, p.x, p.z), p.z), id = weaponId || GUNS[(first + n) % GUNS.length], W = WEAPONS[id]
    const d = g.live = { serial: ++serial, place: i, ground, position: ground.clone(), slant: slantOf(i), state: 'coming', weaponId: id, name: NAMES[id], rounds: W.mag + W.reserve, unit: ROUNDS[id], startAt: now + DROPS.notice, chuteAt: now + DROPS.notice + DROPS.free, landAt: now + DROPS.notice + DROPS.fall, goneAt: 0, height: DROPS.height, speed: 0, opener: null, progress: 0 }
    d.position.y += DROPS.height; n++; asked.clear()
    m.announce('A present is coming down', 'info'); events.emit('drop:coming', { drop: d }); return d
  }

  /** Height over the ground t seconds after it left the sky: it falls freely, the canopy catches it within half a second, then it sinks evenly. */
  const FELL = 4.2 * DROPS.free ** 2, QUICK = 8.4 * DROPS.free, CATCH = 0.45, LONG = DROPS.fall - DROPS.free, SINK = (DROPS.height - FELL - QUICK * CATCH) / (LONG - CATCH)
  const heightAt = (t) => (t <= DROPS.free ? DROPS.height - 4.2 * t * t : Math.max(0, DROPS.height - FELL - SINK * (t - DROPS.free) - (QUICK - SINK) * CATCH * (1 - Math.exp(-(t - DROPS.free) / CATCH))))

  // ---- opening it ----
  function near(a) { const d = g.live; return !!d && d.state === 'landed' && a.alive && Math.hypot(a.position.x - d.ground.x, a.position.z - d.ground.z) < DROPS.reach && Math.abs(a.position.y - d.ground.y) < 1.3 }
  /** Said again and again by whoever is opening it, the player at every picture and bots at every thought. True while it is they who open it. */
  function open(a) { if (!near(a) || a.climb || a.down) return false; asked.set(a, ctx.time.now); return !g.live.opener || g.live.opener === a }
  const holds = (a) => asked.has(a) && ctx.time.now - asked.get(a) < (a.isPlayer ? 0.12 : 0.6) && near(a)

  function hands(dt) {
    const d = g.live, now = ctx.time.now
    if (near(player) && !player.climb && !player.down && !m.targeting && !m.night?.near(player)) { // The Long Night: not from the ground, and a friend who lies there comes first
      const other = d.opener && d.opener !== player
      if (!m.guns?.near(player)) {
        if (other) ctx.ui.prompt?.('', d.opener.team === player.team ? `${d.opener.name} is opening it` : 'They are opening it')
        else if (d.opener !== player) ctx.ui.prompt?.('X', 'Hold to open the present')
        if (!other && input.active && input.down('interact') && !input.down('fire')) { open(player); ctx.player.handsBusy = Math.max(ctx.player.handsBusy, 0.92) }
      }
    }
    if (d.opener && !holds(d.opener)) d.opener = null
    if (!d.opener) { for (const a of asked.keys()) if (holds(a)) { d.opener = a; if (d.progress < 0.02) d.progress = 0; events.emit('drop:opening', { drop: d, actor: a }); break } else asked.delete(a) }
    if (!d.opener) { d.progress = Math.max(0, d.progress - dt / DROPS.open * 1.5); return }
    d.progress += dt / DROPS.open; if (d.progress >= 1) take(d.opener)
  }
  function take(a) {
    const d = g.live, us = a.team === player.team; d.progress = 1; d.state = 'taken'; d.goneAt = ctx.time.now; g.live = null; asked.clear(); nextAt = ctx.time.now + DROPS.gap; g.count[a.team]++
    if (a.isPlayer) ctx.weapons.giveSpecial?.(d.weaponId)
    m.announce(a.isPlayer ? `You have the ${d.name}` : us ? `${a.name} has the ${d.name}` : `They have the ${d.name}`, us ? 'good' : 'bad')
    events.emit('drop:taken', { drop: d, actor: a, weaponId: d.weaponId, rounds: d.rounds })
  }

  function update(dt) {
    const now = ctx.time.now, d = g.live
    if (!d) {
      if (off || !places.length || n >= DROPS.at.length || now < nextAt || now < sleighUntil || m.targeting || m.storm?.busy) return
      if (m.progress >= DROPS.at[n]) begin()
      return
    }
    if (d.state === 'coming' && now >= d.startAt) d.state = 'air'
    if (d.state === 'air') {
      if (!d.caught && now >= d.chuteAt) { d.caught = true; events.emit('drop:chute', { drop: d }) }
      const h = heightAt(now - d.startAt); d.speed = (d.height - h) / Math.max(1e-3, dt); d.height = h; d.position.set(d.ground.x + d.slant.x * h, d.ground.y + h, d.ground.z + d.slant.z * h)
      if (now >= d.landAt) { d.state = 'landed'; d.height = d.speed = 0; d.position.copy(d.ground); d.goneAt = now + DROPS.life; events.emit('drop:landed', { drop: d }) }
    } else if (d.state === 'landed') {
      if (now > d.goneAt && !d.opener) { d.state = 'gone'; g.live = null; nextAt = now + DROPS.gap; m.announce('Nobody took the present', 'info'); events.emit('drop:gone', { drop: d }); return }
      hands(dt)
    }
  }
  return g
}
