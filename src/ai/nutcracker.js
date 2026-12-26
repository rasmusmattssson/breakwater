import { Vector3 } from 'three'
import { ICE } from '../core/physics.js'
import { NUT } from '../match/kinds.js'
import { rand, clamp, wrap, SPEED } from './config.js'
import { BODY, bodyPoint } from '../core/physics.js'
import { createHeavy } from './heavy.js'

// The nutcracker's head and legs. It never runs, crouches, climbs or hides: it turns its whole body, marches with one stiff step after the other and
// fires a gun that has to wind up first and runs hot. Everything it plans stays on the points a body of its size can reach (heavy.js).
// For whoever draws or sounds it, on the actor:
//   march { t: 0..1 through the step, foot: 1 left, -1 right, len: 0..1 (0 = turning on the spot), n: steps so far, on }   spin 0..1 barrels   hot 0..1
// Events: 'footstep' with heavy: true, 'crank:spin' { actor, on }.
const STEP_T = NUT.step.time, STEP = NUT.step.len
const SLOW_T = NUT.slow.time, SLOW = NUT.slow.len
const WALK_FIRE = 11                      // closer than this it stands still to fire
const HEARD = 20                          // metres at which its steps are heard

export function createNutcrackers(ctx, tac, places, senses, brains) {
  const { physics, events } = ctx, { X, Y, Z } = tac, heavy = createHeavy(ctx, tac, BODY.nutcracker), { HX, HZ } = heavy
  let pickTarget = null, look = null
  const dist = (b, p) => Math.hypot(p.x - b.a.position.x, p.z - b.a.position.z)

  /** The hands of a machine: the skill of the others, but slow to turn and never precise. */
  const skill = (S) => ({ ...S, turn: 1.9, gain: 7, damp: 11, aim: 0.009 + S.aim * 0.45, aim0: 0.05, settle: 0.5, sloppy: 0.05, head: 0, pause: 1 })

  function reset(b) {
    b.big = true; b.nades = 0; b.gunRest = Infinity; b.req.only = heavy.link; b.lane = -1
    b.a.march = { t: 0, foot: 1, len: 0, n: 0, on: false }; b.a.spin = b.a.hot = 0
    b.nut = { goalAt: -99, stay: 0, walk: false, tryAt: 0, sx: b.a.position.x, sz: b.a.position.z, sT: 0, stuck: 0, spinning: false, coolAt: 0, pull: -1, ahead: false, aheadAt: 0, turned: 0, yaw: b.a.yaw }
  }
  /** Back to a soldier's life. */
  function release(b) { if (!b.big) return; b.big = false; b.gunRest = 0; b.req.only = null; b.nut = null; b.a.march = null; b.a.spin = b.a.hot = 0 }

  // ---- where to ----
  function goTo(b, n, now) { const p = b.a.position, r = b.req; b.goal = n; r.from = heavy.nearest(p.x, p.y, p.z); r.to = n; r.cells = null; r.lane = -1; r.aw = 0; b.reqAt = now; b.nut.goalAt = now; b.nut.done = false; tac.request(r) }
  function chooseGoal(b, now) {
    const o = b.order, p = b.a.position, sq = b.sq, fx = -Math.sin(b.a.yaw), fz = -Math.cos(b.a.yaw); let best = -1, bs = -1e9; b.nut.stay = 0
    const ahead = (x, z, d) => ((x - p.x) * fx + (z - p.z) * fz) / (d + 1) * 0.55 // it would rather go on than turn round
    if (o) {
      o.fresh = false
      for (const list of [o.p.nooks, o.p.inside]) { for (let i = 0; i < 14; i++) { const n = list[Math.floor(Math.random() * list.length)]; if (!heavy.ok[n]) continue; const d = Math.hypot(HX[n] - p.x, HZ[n] - p.z), s = -d * 0.02 + ahead(HX[n], HZ[n], d) + Math.random() * 0.6; if (s > bs) { bs = s; best = n } } if (best >= 0) break }
      b.goalKind = 'inside'
    }
    if (best < 0) {
      b.goalKind = 'hunt'
      for (let c = 0; c < tac.G; c++) { const n = tac.cellNode[c]; if (n < 0 || !heavy.ok[n]) continue; const d = Math.hypot(X[n] - p.x, Z[n] - p.z); if (d < 7) continue; const s = Math.min(2.6, sq.around(c) * 2.4) - d * 0.022 + ahead(X[n], Z[n], d) - Math.max(0, Y[n]) * 0.12 + Math.random() * 0.4; if (s > bs) { bs = s; best = n } }
    }
    if (best >= 0) goTo(b, best, now)
  }
  function halt(b) { b.legs = 'stand'; b.path.length = 0; b.arrived = true; b.dx = b.dz = 0 }

  function think(b, now) {
    b.thinkAt = now + rand(0.16, 0.24); b.wake = false; if (b.mode === 'dead') b.mode = 'go'
    pickTarget(b, now); if (!heavy.ready) return
    const c = b.target, n = b.nut
    if (c && c.vis) { b.mode = 'fight'; b.foe = c; n.foeAt = now; n.stay = 0; return }
    if (b.mode === 'fight') { // out of sight: after them, if they are close; it never hurries
      if (now - n.foeAt < 1.6) return
      b.mode = 'go'; const f = b.foe; if (f && f.e.alive && f.src && dist(b, f.pos) < 24 && !b.order) { const m = heavy.nearest(f.pos.x, f.pos.y, f.pos.z); if (m >= 0) { goTo(b, m, now); b.goalKind = 'chase'; return } }
      if (b.goal >= 0 && !n.done && (!b.order || !b.order.fresh)) { goTo(b, b.goal, now); return } // on with what it was doing
      return chooseGoal(b, now)
    }
    b.mode = 'go'
    if (b.req.state === 'failed') { b.req.state = 'idle'; if (now - b.reqAt > 0.8) chooseGoal(b, now); return }
    if (b.order?.fresh && (now - n.goalAt > 9 || b.arrived)) return chooseGoal(b, now)
    if (b.req.state !== 'idle') return
    if (b.legs === 'path' && !b.arrived) { if (now - n.goalAt > 45 || (b.goalKind === 'hunt' && now - n.goalAt > 14 && b.sq.around(tac.cellOf[b.goal]) < 0.12)) chooseGoal(b, now); return }
    if (!n.stay) { n.done = true; n.stay = now + (b.order ? rand(6, 12) : rand(1.2, 3)); halt(b); return }
    if (now > n.stay) chooseGoal(b, now)
  }

  /** Finished path searches, and where the eyes go when nobody is in sight. */
  function ways(b, now) {
    const r = b.req
    if (r.state === 'done') { r.state = 'idle'; b.path.length = 0; for (const q of r.path) b.path.push(q); b.pi = 0; b.pt = 0; b.followAt = 0; b.arrived = false; b.legs = 'path'; b.nut.stuck = 0 }
    if (b.aimed) return
    if (b.legs === 'path' && !b.arrived && (b.dx || b.dz)) { b.look.yaw = Math.atan2(-b.dx, -b.dz); b.look.pitch = 0; b.look.fast = true } else look(b, now)
  }

  /** The barrels: they wind up before the first shot, run on for a moment, and take their time to cool. */
  function gun(b, dt, now) {
    const a = b.a, n = b.nut, c = b.target, w = b.w, want = b.reloadT <= 0 && !!c && (c.vis || now - c.t < 1.4) && b.aimed
    if (want !== n.spinning && (want || a.spin > 0)) { n.spinning = want; events.emit('crank:spin', { actor: a, on: want }) }
    a.spin = clamp(a.spin + (want ? dt / w.spin : -dt / 1.5), 0, 1)
    if (a.spin < 1) { b.pauseT = Math.max(b.pauseT, now + 0.03); b.burst = 0 }
    b.meleeCool = 1; b.crouch = b.sprint = false
    if (b.reloadT > 0) a.hot = clamp(b.reloadT / w.reloadEmpty, 0, 1); else { if (now - a.lastShotAt > 1.6) b.mag = Math.min(w.mag, b.mag + dt * 14); a.hot = 1 - b.mag / w.mag }
  }

  // ---- legs ----
  const low = new Vector3(), way = { d: 0, side: 0, x: 0, z: 0 }
  function steer(b, now) {
    const P = b.path, last = P.length - 1, p = b.a.position; b.dx = b.dz = 0
    if (last < 0) { b.arrived = true; return }
    if (now >= b.followAt) {
      b.followAt = now + 0.2; let bi = b.pi, bd = 1e9
      for (let i = Math.max(0, b.pi - 1); i <= Math.min(last, b.pi + 6); i++) { const q = P[i], d = (HX[q] - p.x) ** 2 + (HZ[q] - p.z) ** 2 + (Y[q] - p.y) ** 2; if (d <= bd) { bd = d; bi = i } }
      b.pi = bi; let t = Math.min(last, bi + 1); if (b.nut.stuck === 0) for (let k = Math.min(last, bi + 7); k > t; k--) if (heavy.clear(p.x, p.y, p.z, HX[P[k]], Y[P[k]], HZ[P[k]])) { t = k; break }
      if (bd > 0.5 && b.nut.stuck) t = bi
      b.pt = t
    }
    const q = P[b.pt], dx = HX[q] - p.x, dz = HZ[q] - p.z, d = Math.hypot(dx, dz)
    if (d < 0.3) { if (b.pt >= last) { b.arrived = true; return } b.pi = b.pt; b.followAt = 0 }
    if (d > 0.02) { b.dx = dx / d; b.dz = dz / d }
  }

  /** The nearest part of anybody lying in front of it within `near` metres, or null. */
  function lies(b, near) {
    const p = b.a.position; let who = null; way.d = near
    for (const o of ctx.actors.list) {
      if (!o.alive || !o.lying || Math.abs(o.position.y - p.y) > 1) continue
      bodyPoint(o, p, low); const x = low.x - p.x, z = low.z - p.z, d = Math.hypot(x, z) || 0.01, w = x * -b.dz + z * b.dx
      if (d < way.d && x * b.dx + z * b.dz > -0.05 && Math.abs(w) < 0.95) { way.d = d; who = o; way.side = w; way.x = x / d; way.z = z / d }
    }
    return who
  }
  /** Somebody lies in the way: round him on the side with room, or a short wait in front of him. Only where there is no other way does it step over him. False: wait. */
  function round(b, dt) {
    const p = b.a.position, n = b.nut, who = lies(b, 2), near = way.d, side = way.side, ux = way.x, uz = way.z
    if (!who) { n.waited = Math.max(0, (n.waited || 0) - dt * 0.5); n.side = 0; return true }
    if (n.waited > 3) return true
    // along the edge of a circle of 0.95 m round the nearest part of him: the closer, the more to the side, too close: away from him
    const c = Math.min(1, 0.95 / near), a = Math.asin(c) + Math.max(0, 0.95 - near) * 0.9, s = n.side || (side > 0 ? -1 : 1), cos = Math.cos(a), sin = Math.sin(a)
    for (const m of [s, -s]) {
      const x = ux * cos - uz * m * sin, z = uz * cos + ux * m * sin
      if (heavy.clear(p.x, p.y, p.z, p.x + x * 0.9, p.y, p.z + z * 0.9)) { n.side = m; b.dx = x; b.dz = z; n.waited = (n.waited || 0) + dt * 0.4; return true }
    }
    if (near > 0.9) return true
    n.waited = (n.waited || 0) + dt; return false
  }

  function move(b, dt, now, frozen) {
    const a = b.a, v = a.velocity, n = b.nut, m = a.march, p = a.position
    if (n.pull >= 0) { const x = HX[n.pull] - p.x, z = HZ[n.pull] - p.z, d = Math.hypot(x, z), s = Math.min(1, 1.6 * dt / (d || 1)); p.x += x * s; p.z += z * s; p.y += (Y[n.pull] + 0.02 - p.y) * s; if (d < 0.06) { n.pull = -1; b.followAt = 0 } } // last way out of a corner
    a.crouching = a.sprinting = false; a.height = BODY.nutcracker.stand.height; a.eyeHeight = BODY.nutcracker.stand.eye
    let go = false, slow = false; const cooling = b.reloadT > 0
    if (!frozen && b.mode === 'fight') { // towards the enemy while it fires, straight ahead and only where there is room
      b.dx = -Math.sin(a.yaw); b.dz = -Math.cos(a.yaw); b.legs = 'stand'; slow = true
      if (now >= n.aheadAt) { n.aheadAt = now + 0.25; const c = b.target; n.ahead = !!c && dist(b, c.pos) > WALK_FIRE && !lies(b, 1.2) && heavy.clear(p.x, p.y, p.z, p.x + b.dx * 1.1, p.y, p.z + b.dz * 1.1) }
      go = n.ahead && !cooling
    } else if (!frozen && b.legs === 'path' && !b.arrived) { steer(b, now); go = !b.arrived && !cooling && round(b, dt) }
    if (go) { const off = Math.abs(wrap(Math.atan2(-b.dx, -b.dz) - a.yaw)); if (off > (m.on ? 0.75 : 0.35)) go = false } // it turns first, then it walks
    n.turned = Math.min(1.2, n.turned + Math.abs(wrap(a.yaw - n.yaw))) * Math.exp(-dt * 0.8); n.yaw = a.yaw
    // a step that has begun is finished; a new one starts only from both feet
    if (!m.on && (go || n.turned > 0.34)) { m.on = true; m.t = 0; m.len = go ? 1 : 0; m.slow = slow; n.turned = 0 }
    let speed = 0
    if (m.on) {
      const T = m.slow ? SLOW_T : STEP_T, L = m.slow ? SLOW : STEP; m.t += dt / T
      if (m.len && !go && m.t < 0.35) m.len = 0 // something is in the way
      if (m.len) { const s = Math.sin(Math.PI * Math.min(1, m.t)); speed = (L / T) * (0.42 + 1.16 * s * s) } // the weight falls forward in the middle of the step and lands on the foot
      if (m.t >= 1) { events.emit('footstep', { actor: a, surface: a.groundSurface, sprinting: false, crouching: false, heavy: true, soft: !m.len }); if (m.len) heard(b, now); m.foot = -m.foot; m.n++; m.t = 0; m.on = go; m.len = go ? 1 : 0; m.slow = slow }
    }
    let mx = b.dx * speed, mz = b.dz * speed
    if (speed && (n.waited || 0) <= 3 && lies(b, 0.75)) { const k = mx * way.x + mz * way.z; if (k > 0) { mx -= k * way.x; mz -= k * way.z } } // the foot comes down beside him, not on him
    b.wish = speed ? speed : 0; b.strafing = false
    if (a.groundSurface === 'ice') { const k = 1 - Math.exp(-(speed ? ICE.go : ICE.stop) * dt); v.x += (mx - v.x) * k; v.z += (mz - v.z) * k } else { v.x = mx; v.z = mz; if (!speed) v.x = v.z = 0 }
    physics.moveBody(a, dt)
    if (go && b.legs === 'path') unstick(b, dt, now); else n.sT = 0
  }
  function heard(b, now) {
    const a = b.a, p = a.position
    for (const o of brains.values()) { if (o.team === b.team || !o.a.alive) continue; const d = o.a.position.distanceTo(p); if (d < HEARD && Math.random() < 0.35) senses.hear(o, a, p.x, p.y, p.z, 0.6 + d * 0.08, rand(0.2, 0.5), 1, now) }
  }
  function unstick(b, dt, now) {
    const n = b.nut, p = b.a.position; n.sT += dt; if (n.sT < 1.1) return
    const moved = Math.hypot(p.x - n.sx, p.z - n.sz); n.sT = 0; n.sx = p.x; n.sz = p.z
    if (moved > 0.35) { n.stuck = 0; return }
    n.stuck++; b.stuckAll++; b.followAt = 0
    if (n.stuck === 1) return
    n.pull = heavy.nearest(p.x, p.y, p.z); for (let i = b.pi + 1; i < Math.min(b.path.length, b.pi + 3); i++) if (b.path[i] !== n.pull) tac.blockT[b.path[i]] = now + 8
    if (b.goal >= 0) goTo(b, b.goal, now)
  }

  return { heavy, skill, reset, release, think, ways, gun, move, link(p, l) { pickTarget = p; look = l } }
}
