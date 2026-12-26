import { ICE, bodyPoint } from '../core/physics.js'
import { LIE, postureOfGame } from '../core/posture.js'
import { Vector3 } from 'three'
import { SPEED, rand } from './config.js'

// Legs: following a path with a look-ahead, strafing, sprint, crouch, slide and jump with the same
// speeds and acceleration as the player, keeping out of each other's way, and getting unstuck.
// Some links of the grid need hands (kind: 'edge', 'ladder', 'zip') or a fall ('drop'). Such a step is a "hop": walk up to it,
// take hold through ctx.climb exactly as the player does, and carry on along the path on the other side.

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))

export function createMove(ctx, tac) {
  const posture = postureOfGame(ctx), body = new Vector3()
  const { physics, events, climb } = ctx, { X, Y, Z, N } = tac

  // ---------- hops ----------
  const hops = new Map(), known = new Map(), want = { up: 0, fast: false, drop: false }
  { const id = new Map(ctx.nav.nodes.map((n, i) => [n, i])); ctx.nav.nodes.forEach((n, i) => { for (const l of n.links) if (l.kind && id.has(l.n)) hops.set(i * N + id.get(l.n), l) }) }
  events.on('spawn', ({ actor }) => { const b = known.get(actor); if (b) b.hop = null })
  events.on('actor:remove', ({ actor }) => known.delete(actor))
  const nextHop = (b, from) => { if (hops.size) for (let i = Math.max(0, from); i < b.path.length - 1; i++) if (hops.has(b.path[i] * N + b.path[i + 1])) return i; return 1e9 }
  const turnTo = (b, yaw, pitch, now) => { b.look.yaw = yaw; b.look.pitch = pitch; b.look.fast = true; b.look.at = now + 0.2 }
  const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

  /** Nobody may be met on a ladder, and there must be air between two who climb the same way. The player is never made to wait. */
  function taken(l, dir) {
    for (const o of l.on) { const c = o.climb; if (!c) continue; if ((c.kind === 'ladder' ? (c.enter === 'top' ? -1 : c.v > 0.05 ? 1 : c.v < -0.05 ? -1 : 0) : 1) !== dir) return true; const y = o.position.y - l.bottom.y; if (dir > 0 ? y < 2.1 : y > l.H - 3.2) return true }
    return false
  }
  /** One waits, the next one takes another way: no queue at a ladder. */
  function wait(b, l, now) { if (l.waiter && l.waiter !== b && l.waiter.a.alive && now - l.waitAt < 0.3) return false; l.waiter = b; l.waitAt = now; return b.hop.t < 2.6 }
  function giveUp(b, now, time = 12) { const P = b.path, i = b.hop.i; if (P[i + 1] !== undefined) tac.blockT[P[i + 1]] = now + time; b.hop = null; b.repath = true; b.followAt = 0; b.dx = b.dz = 0 }

  /** Walking up to a hop. Leaves the direction in b.dx, b.dz and returns the speed. */
  function approach(b, dt, now) {
    const h = b.hop, e = h.e, a = b.a, p = a.position, l = e.line; h.t += dt; b.dx = b.dz = 0
    const go = (x, z, near) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > near) { b.dx = dx / d; b.dz = dz / d } return d }
    if (e.kind === 'drop') {
      const q = h.to; if (h.air ? a.grounded : p.y < h.y - 0.5 && a.grounded) { done(b, now); return 0 }
      if (!a.grounded) h.air = true; if (h.t > 2.2) { giveUp(b, now); return 0 }
      const d = go(X[q], Z[q], 0.1); return h.air ? Math.min(3.6, d * 3) : 3.4
    }
    if (a.crouching) return 0
    if (e.kind === 'edge') {
      b.dx = e.dir.x; b.dz = e.dir.z; if (h.t > 1.3) { giveUp(b, now, 25); return 0 }
      if (!b.aimed) turnTo(b, Math.atan2(-e.dir.x, -e.dir.z), 0.15, now)
      if (a.grounded && climb.tryLedge(a, e.dir, { far: 0.72 + Math.hypot(a.velocity.x, a.velocity.z) * 0.08 })) begin(b)
      return 4.2
    }
    if (h.t > 6) { giveUp(b, now); return 0 }
    if (e.kind === 'ladder') {
      const up = e.dir > 0, x = up ? l.line.x : l.top.x, z = up ? l.line.z : l.top.z
      if (taken(l, e.dir)) { // a step back, so that whoever comes gets off
        if (!wait(b, l, now)) { giveUp(b, now, 9); return 0 }
        const s = up ? -1 : 1; if (Math.hypot(p.x - x, p.z - z) < 1.1) { const ox = l.f.x * s + l.r.x * 0.6, oz = l.f.z * s + l.r.z * 0.6, k = Math.hypot(ox, oz); if (tac.open(p.x, p.y, p.z, ox / k * 0.8, oz / k * 0.8, true) >= 0) { b.dx = ox / k; b.dz = oz / k } }
        if (!b.aimed) turnTo(b, l.yaw, up ? 0.6 : -0.3, now); return 1.6
      }
      const d = go(x, z, 0.12); if (!b.aimed && d < 2) turnTo(b, l.yaw, up ? 0.5 : -0.5, now)
      if (d < (up ? 0.42 : 0.4) && Math.abs(p.y - (up ? l.bottom.y : l.top.y)) < 0.5) {
        if (!up && off(a.yaw, l.yaw) > 0.9 && !b.aimed && h.t < 4) return 0 // turn round first, then backwards over the edge
        climb.takeLadder(a, l, !up); begin(b); return 0
      }
      return d < 0.8 ? 2 : 3.6
    }
    // a zipline: under the handle, facing the way it goes
    const d = go(l.from.x, l.from.z, 0.25); if (!b.aimed) turnTo(b, l.yaw, -0.1, now)
    if (d < 1.1 && climb.lineNear(a) === l) { if (climb.freeLine(l)) { if (off(a.yaw, l.yaw) < 0.9 || b.aimed || h.t > 2) { climb.takeLine(a, l); begin(b) } return 1.2 } if (!wait(b, l, now)) { giveUp(b, now, 6); return 0 } return d > 0.5 ? 1.5 : 0 }
    return 3.6
  }
  function begin(b) { b.hop.held = true; b.node = b.hop.to; b.stuckN = 0; b.pullTo = b.back = -1; b.slideT = 0 }
  /** On the other side: go on along the path, or ask for a new one if the plan has changed meanwhile. */
  function done(b, now) {
    const h = b.hop; b.hop = null; b.followAt = 0; b.gridAt = 0; b.stT = b.stWish = 0; b.stX = b.a.position.x; b.stZ = b.a.position.z
    if (b.legs !== 'path' || !b.path.length) return
    if (h.same === b.pathN) { b.pi = Math.min(h.i + 1, b.path.length - 1); b.pt = Math.min(h.i + 2, b.path.length - 1); b.hopI = nextHop(b, b.pi) } else b.repath = true
  }
  /** Holding on to something: hands are busy, so no shooting, no knife, no grenade. */
  function hanging(b, dt, now, frozen) {
    const a = b.a, c = a.climb; b.pauseT = Math.max(b.pauseT, now + 0.3); b.meleeCool = Math.max(b.meleeCool, 0.3); b.nade = null; b.burst = 0; b.wish = 0; b.slideT = 0; b.off = false; b.strafing = false
    a.crouching = a.sprinting = false; a.height = 1.8; a.eyeHeight = damp(a.eyeHeight ?? 1.64, 1.64, 12, dt)
    const dir = b.hop?.e.kind === 'ladder' ? b.hop.e.dir : 1
    want.up = frozen && c.kind === 'ladder' ? 0 : dir; want.fast = now - b.hurtAt < 3; want.drop = false
    if (c.kind === 'ladder') for (const o of c.ladder.on) if (o !== a) { const gap = (o.position.y - a.position.y) * dir; if (gap > 0 && gap < 2) want.up = 0 } // not into the boots of the one ahead
    if (!b.aimed) turnTo(b, c.yaw, c.kind === 'ladder' ? 0.5 * dir : c.kind === 'zip' ? -0.15 : 0.1, now)
    climb.step(a, want, dt)
    if (!a.climb) { if (b.hop) done(b, now); else { b.repath = b.legs === 'path'; b.followAt = 0 } }
  }

  function setPath(b, path, own) {
    if (path !== b.path) { b.path.length = 0; for (const n of path) b.path.push(n) }
    b.pathN = (b.pathN || 0) + 1; b.hopI = nextHop(b, 0); if (b.hop && !b.a.climb && !b.hop.air) b.hop = null
    b.pi = 0; b.pt = Math.min(1, b.path.length - 1); b.followAt = 0; b.arrived = false; b.back = -1; b.legs = 'path'
    b.sq.dropTraffic(b.traffic, 1); if (own) b.sq.addTraffic(b.path, 1, b.traffic)
  }
  function stop(b) { if (b.hop && !b.a.climb && !b.hop.air) b.hop = null; b.pathN = (b.pathN || 0) + 1; b.legs = 'stand'; b.back = -1; b.path.length = 0; b.sq.dropTraffic(b.traffic, 1) }

  /** The grid point a body stands on, or one within reach when it cuts a corner past a missing cell. -1: really off the grid. */
  function onGrid(p) {
    const n = tac.nodeAt(p.x, p.y, p.z, 0.6); if (n >= 0) return n
    let best = -1, bd = 0.62 * 0.62
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      const m = tac.nodeAt(p.x + i * 0.8, p.y, p.z + k * 0.8, 0.6); if (m < 0) continue
      const d = (X[m] - p.x) ** 2 + (Z[m] - p.z) ** 2; if (d < bd) { bd = d; best = m }
    }
    return best
  }

  /** Direction along the path into b.dx, b.dz. Sets b.arrived at the end. */
  function steer(b, now) {
    const P = b.path, n = P.length, p = b.a.position
    b.dx = b.dz = 0
    if (!n) { b.arrived = true; return }
    // off the grid (under stairs, behind a pallet): go back to one fixed spot, or the bot could turn round for ever in a gap
    if (b.off && b.back < 0 && b.node >= 0) { if (now - b.backAt < 1.5) b.repath = true; b.back = b.node; b.backAt = now }
    if (b.back >= 0) {
      if (!b.off && now >= b.followAt) { // on the grid again: carry on if the way ahead is really open from here
        b.followAt = now + 0.1; if (tac.straight(p.x, p.y, p.z, P[Math.min(b.pt, n - 1)], true)) b.back = -1
      }
    }
    if (b.back >= 0) {
      const ex = X[b.back] - p.x, ez = Z[b.back] - p.z, e = Math.hypot(ex, ez)
      if (e > 0.2 && now - b.backAt < 1) { b.dx = ex / e; b.dz = ez / e; return }
      if (e > 0.2) b.repath = true
      b.back = -1; b.followAt = 0
    }
    const last = Math.min(n - 1, b.hopI) // no cutting corners past a ladder
    if (now >= b.followAt) {
      b.followAt = now + rand(0.09, 0.14)
      let bi = Math.min(b.pi, last), bd = 1e9
      for (let i = Math.max(0, b.pi - 1); i <= Math.min(last, b.pi + 9); i++) { const q = P[i], d = (X[q] - p.x) ** 2 + (Z[q] - p.z) ** 2 + (Y[q] - p.y) ** 2; if (d <= bd) { bd = d; bi = i } }
      b.pi = bi; b.lost = bd > 6
      let t = Math.min(last, bi + 1)
      if (b.stuckN === 0) {
        for (let k = Math.min(last, bi + 11); k > t; k -= 2) if (tac.straight(p.x, p.y, p.z, P[k], k <= bi + 2)) { t = k; break }
      } else if (b.stuckN >= 2) t = bi
      b.pt = t
    }
    const q = P[Math.min(b.pt, n - 1)], dx = X[q] - p.x, dz = Z[q] - p.z, d = Math.hypot(dx, dz)
    if (b.pt === b.hopI && d < 0.62 && Math.abs(Y[b.path[b.pt]] - p.y) < 0.7) { b.hop = { e: hops.get(P[b.pt] * N + P[b.pt + 1]), i: b.pt, to: P[b.pt + 1], t: 0, y: p.y, held: false, air: false, same: b.pathN }; b.stT = b.stWish = 0; return }
    if (d < 0.42) { if (b.pt >= n - 1) { b.arrived = true; return } b.followAt = 0; b.pi = Math.max(b.pi, b.pt) }
    if (d > 0.02) { b.dx = dx / d; b.dz = dz / d }
  }

  function slide(b, now) {
    const v = b.a.velocity, s = Math.hypot(v.x, v.z)
    if (b.a.lying || s < 5 || !b.a.grounded || b.slideT > 0 || now - b.slideAt < 5) return
    b.slideT = 0.75; b.slideAt = now; b.slX = v.x / s; b.slZ = v.z / s
  }
  function jump(b, now) { const a = b.a; if (!a.grounded || a.crouching || a.lying || b.slideT > 0 || now - b.jumpAt < 0.7) return false; a.velocity.y = SPEED.jump; a.grounded = false; b.jumpAt = now; return true }

  function update(b, dt, now, frozen) {
    const a = b.a, v = a.velocity, w = b.w
    let dx = 0, dz = 0, speed = 0, top = 0
    if (known.get(a) !== b) known.set(a, b)
    if (a.climb) return hanging(b, dt, now, frozen)
    if (b.hop?.held) done(b, now) // it ended somewhere else than planned
    if (b.hop && !b.hop.air && (frozen || a.lying || b.legs !== 'path')) b.hop = null
    b.strafing = false
    if (now >= b.gridAt) { b.gridAt = now + 0.1; const n = onGrid(a.position); b.off = n < 0 && a.grounded; if (n >= 0) b.node = n; else if (b.off && b.pullTo < 0 && b.node >= 0 && Math.abs(Y[b.node] - a.position.y) > 0.6) {
      // fallen off a container or a gangway, tight against its side: the point it stood on is above it now and no way starts there
      let m = tac.nearest(a.position.x, a.position.y, a.position.z); if (m < 0 || m === b.node || Math.abs(Y[m] - a.position.y) >= 0.9) m = clearNode(a.position) // on a crate beside it: down to the free ground
      if (m >= 0 && m !== b.node && Y[m] - a.position.y < 0.9) { b.node = m; b.back = b.pullTo = -1; if (!b.hop) b.repath = true }
    } }
    if (b.hop) { top = approach(b, dt, now); if (a.climb) return; dx = b.dx; dz = b.dz; speed = dx || dz ? 1 : 0; b.crouch = false }
    else if (!frozen && b.legs === 'path' && !b.arrived) { steer(b, now); dx = b.dx; dz = b.dz; speed = 1 }
    else if (!frozen && b.legs === 'strafe') { dx = b.sx; dz = b.sz; b.strafing = true; speed = dx || dz ? b.sp : 0 }
    if (a.lying) return low(b, dt, now, dx, dz, frozen)
    const sin = Math.sin(a.yaw), cos = Math.cos(a.yaw), along = -(dx * sin + dz * cos)

    // stance
    b.slideT -= dt
    if (b.slideT > 0 && tac.open(a.position.x, a.position.y, a.position.z, b.slX * 0.8, b.slZ * 0.8, true) < 0) b.slideT = 0
    let crouch = b.slideT > 0 || (b.crouch && !b.sprint)
    if (!crouch && a.crouching && !physics.bodyFits(a.position, 1.8, 0.35)) crouch = true
    a.crouching = crouch; a.height = crouch ? 1.25 : 1.8
    a.eyeHeight = damp(a.eyeHeight ?? 1.64, crouch ? 1.09 : 1.64, 12, dt)

    const busy = b.reloadT > 0 || b.meleeT > 0 || b.nade || (b.aimed && !b.backTurned) || now - a.lastShotAt < 0.15
    a.sprinting = !!(speed && b.sprint && !b.hop && along > 0.62 && !busy && !crouch && a.grounded && b.slideT <= 0)
    const hopping = top
    top = a.sprinting ? SPEED.sprint : crouch ? SPEED.crouch : SPEED.walk
    top *= w.move + (w.moveAds - w.move) * b.adsT
    top *= ctx.weapons?.slowOf?.(a) ?? 1 // snow slows them down
    if (along < -0.3) top *= 0.85
    if (b.legs === 'path' && !a.sprinting && b.slow) top *= b.slow
    speed *= b.hop ? hopping : top

    // keep out of each other's way
    let ax = 0, az = 0; if (b.pressed > 0) b.pressed -= dt * 0.4 // how long a nutcracker has been in the way
    if (!b.hop) for (const o of ctx.actors.list) {
      if (o === a || !o.alive || o.climb || (b.stuckN > 0 && speed && o.team === a.team)) continue // stuck behind a friend in a gap: squeeze past
      const at = o.lying ? bodyPoint(o, a.position, body) : o.position, ox = a.position.x - at.x, oz = a.position.z - at.z, d2 = ox * ox + oz * oz // whoever lies is in the way from head to foot
      const wide = (o.radius - 0.35) * 3.4 // a nutcracker needs more room, and it does not step aside
      if (d2 > 1.9 + wide * 3 || Math.abs(a.position.y - o.position.y) > 1.6) continue
      const d = Math.sqrt(d2) || 0.01, k = 1 - d / (1.38 + wide), same = d2 < 1e-4 && (ctx.actors.list.indexOf(a) < ctx.actors.list.indexOf(o) ? 1 : -1) // two at the foot of a ladder on the very same spot: one goes each way
      const ux = same || ox / d, uz = same ? 0 : oz / d
      if (o.team !== a.team && d > 0.8 + wide) continue
      if (o.kind === 'nutcracker' && speed && b.legs === 'path') { if (now < b.passAt) continue; if (d < 1.3 && (b.pressed += dt) > 0.45) { b.pressed = 0; b.passAt = now + 2.5 } } // in a narrow way: past it, not back and forth before it
      ax += ux * k * 1.5; az += uz * k * 1.5
      if (speed && -(dx * ux + dz * uz) > 0.35) { ax += -dz * k * 1.8; az += dx * k * 1.8 } // pass on the right
      if (d < 0.7) { ax += ux * 1.2; az += uz * 1.2 }
    }
    if (ax || az) {
      const push = speed ? speed : 2.4
      let nx = dx * (speed ? 1 : 0) + ax, nz = dz * (speed ? 1 : 0) + az; const l = Math.hypot(nx, nz)
      if (l > 0.12) { const m = Math.max(1, l); nx /= m; nz /= m; if (tac.open(a.position.x, a.position.y, a.position.z, nx * 0.7, nz * 0.7, true) >= 0) { dx = nx; dz = nz; speed = push } }
    }
    b.wish = b.hop ? 0 : b.legs === 'path' || b.legs === 'strafe' ? (frozen || b.arrived ? 0 : speed) : 0

    if (b.slideT > 0) {
      const s = SPEED.slide * (0.45 + 0.55 * Math.max(0, b.slideT / 0.75))
      v.x = damp(v.x, b.slX * s, 12, dt); v.z = damp(v.z, b.slZ * s, 12, dt)
    } else {
      const k = !a.grounded ? 2.5 : a.groundSurface === 'ice' ? (speed ? ICE.go : ICE.stop) : speed ? 13 : 15
      v.x = damp(v.x, dx * speed, k, dt); v.z = damp(v.z, dz * speed, k, dt)
    }
    if (b.pullTo >= 0) { // last way out: slide the body onto the nearest walkable spot
      const n = b.pullTo, px = X[n] - a.position.x, pz = Z[n] - a.position.z, d = Math.hypot(px, pz), s = Math.min(1, 4 * dt / (d || 1))
      a.position.x += px * s; a.position.z += pz * s; a.position.y += (Y[n] + 0.02 - a.position.y) * s
      if (d < 0.08) { b.pullTo = -1; b.stuckN = 0; b.followAt = 0 }
    }
    physics.moveBody(a, dt)
    if (!frozen) { unstick(b, dt, now); dither(b, dt, now) }

    const s = Math.hypot(v.x, v.z)
    if (a.grounded && b.slideT <= 0 && s > 0.4) {
      b.stepDist += s * dt
      const stride = a.sprinting ? 2.5 : crouch ? 1.5 : 2
      if (b.stepDist > stride) { b.stepDist -= stride; events.emit('footstep', { actor: a, surface: a.groundSurface, sprinting: a.sprinting, crouching: crouch }) }
    }
  }

  /** On the ground: a pull now and then, or up again as soon as the head wants to go somewhere (b.lie, brain.js). Without room to get up it crawls on along its way. */
  function low(b, dt, now, dx, dz, frozen) {
    const a = b.a, w = b.w, x = a.position.x, z = a.position.z; b.slideT = 0; b.crouch = false; a.crouching = a.sprinting = false
    if (!b.lie && !a.pinned && !a.prone.busy) { if (posture.rise(a, b.aimed ? 'crouch' : 'stand')) b.upWait = 0; else if ((b.upWait = (b.upWait || 0) + dt) > 4 && b.node >= 0) { b.pullTo = b.node; b.upWait = 0 } }
    if (frozen) dx = dz = 0
    posture.move(a, dx, dz, w.move * (1 + (LIE.aim - 1) * b.adsT) * (ctx.weapons?.slowOf?.(a) ?? 1), dt)
    if (b.pullTo >= 0) { const n = b.pullTo, px = X[n] - x, pz = Z[n] - z, d = Math.hypot(px, pz), s = Math.min(1, 1.5 * dt / (d || 1)); a.position.x += px * s; a.position.z += pz * s; if (d < 0.08) b.pullTo = -1 }
    physics.moveBody(a, dt); posture.after(a, dt, x, z)
    a.eyeHeight = a.lying ? posture.eye(a) : a.crouching ? 1.02 : 1.64
    b.wish = 0; b.stT = b.stWish = b.ditT = 0; b.stX = a.position.x; b.stZ = a.position.z; b.stuckN = 0
    if (!a.lying) { b.lie = false; b.lieAgain = now + rand(9, 22); b.followAt = 0; b.crouch = a.crouching }
  }

  /** Out of a gap that no walkable point reaches, between a loading ramp and a fence for example: up over an edge beside it, as a player would. */
  const way = new Vector3()
  function climbOut(b) {
    const a = b.a, p = a.position; if (!a.grounded || a.crouching || onGrid(p) >= 0) return false
    const first = Math.floor(Math.random() * 8)
    for (let i = 0; i < 8; i++) {
      const t = (first + i) * Math.PI / 4, L = climb.findLedge(p, p.y, way.set(Math.sin(t), 0, Math.cos(t)), 1.1, 0.5); if (!L || onGrid(L.to) < 0) continue
      climb.mantle(a, L); b.hop = null; b.stuckN = 0; b.pullTo = b.back = -1; b.slideT = 0; return true
    }
    return false
  }

  /** The closest point of the grid with nothing in between. The one remembered may lie behind a wall: a bot on top of a crate beside the stairs. */
  const eyeA = new Vector3(), eyeB = new Vector3()
  /** Free for a whole body, not only for a thin line: both shoulders are tried. */
  function wideClear(p, x, z) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, sx = -dz / d * 0.28, sz = dx / d * 0.28
    for (let i = -1; i <= 1; i += 2) if (!physics.lineClear(eyeA.set(p.x + sx * i, p.y + 0.9, p.z + sz * i), eyeB.set(x + sx * i, p.y + 0.9, z + sz * i), 'blocksMove')) return false
    return true
  }
  function clearNode(p) {
    let best = -1, bd = 9
    for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) {
      const m = tac.nodeAt(p.x + i * 0.8, p.y - 0.4, p.z + k * 0.8, 1.4); if (m < 0 || Y[m] > p.y + 0.4) continue
      const d = Math.hypot(X[m] - p.x, Z[m] - p.z) + Math.abs(Y[m] - p.y) * 0.5; if (d < bd && wideClear(p, X[m], Z[m])) { bd = d; best = m }
    }
    return best
  }
  /** Walks but gets nowhere: two ways that take turns round a foxhole, a zigzag over its edge. After 1.5 s within 0.9 m the next steps are closed for a while. */
  function dither(b, dt, now) {
    const p = b.a.position; if (b.goal !== b.ditG || !(Math.hypot(p.x - b.ditX, p.z - b.ditZ) < 0.9)) { b.ditG = b.goal; b.ditX = p.x; b.ditZ = p.z; b.ditT = 0; return }
    if (b.legs !== 'path' || b.arrived || b.hop || b.wish < 1 || (b.ditT += dt) < 1.5) return
    b.ditT = 0; jump(b, now); for (let i = b.pi; i < Math.min(b.path.length, b.pi + 4); i++) if (b.path[i] !== b.node) tac.blockT[b.path[i]] = now + 6
    b.repath = true
  }
  function unstick(b, dt, now) {
    const p = b.a.position
    b.stT += dt; b.stWish += b.wish * dt
    if (b.stT < 0.32) return
    const moved = Math.hypot(p.x - b.stX, p.z - b.stZ), bad = b.stWish / b.stT > 1 && moved < b.stWish * 0.22
    b.stT = b.stWish = 0; b.stX = p.x; b.stZ = p.z
    if (!bad) { if (b.stuckN > 0 && b.pullTo < 0) b.stuckN = moved > 0.3 ? 0 : b.stuckN - 1; return }
    if (b.legs === 'strafe') { const again = now - (b.badAt ?? -9) < 0.8; b.strafeT = 0; b.badStrafe = b.badAt = now; b.badX = b.sx; b.badZ = b.sz; if (again) { b.sx = b.sz = 0; b.strafeT = now + 1.2 } // no room, as behind the railing of a lookout: stand and shoot
      b.stuckN = Math.max(0, b.stuckN); if (tac.nodeAt(p.x, p.y, p.z, 0.8) >= 0) return }
    b.stuckN++; b.stuckAll++; b.followAt = 0; let out = -1
    if (b.stuckN === 2 && b.off && clearNode(p) < 0 && climbOut(b)) return // in a slot between two walls: the way back lies behind one of them
    const next = b.path[Math.min(b.pt, b.path.length - 1)]
    if (b.stuckN === 1) { if (next !== undefined && Y[next] - p.y > 0.2) jump(b, now) }
    else if (b.stuckN === 2) {
      jump(b, now)
      for (let i = b.pi + 1; i < Math.min(b.path.length, b.pi + 4); i++) tac.blockT[b.path[i]] = now + 8
      b.repath = true
    } else if (b.stuckN >= 4 && b.stuckN % 2 === 0 && (out = clearNode(p)) >= 0) { b.node = b.pullTo = out; b.back = -1; b.repath = true }
    else if (b.stuckN < 4 || !climbOut(b)) { b.pullTo = b.node >= 0 ? b.node : tac.nearest(p.x, p.y, p.z); b.repath = true }
  }

  return { setPath, stop, update, slide, jump }
}
