import * as THREE from 'three'

// Climbing for everyone, the player and the bots alike: pulling yourself up on an edge, stepping over something low and
// narrow, ladders and ziplines. While somebody climbs, `actor.climb` holds what they are doing and nothing else moves them.
//   actor.climb = { kind: 'mantle' | 'vault' | 'ladder' | 'zip', t, yaw (where the body faces), grip, ... }
// `grip` says where hands and feet hold on in the world at this very moment. The player's own arms (weapons/climb.js), the
// soldiers seen from outside (soldiers/anim.js) and the sounds (audio/climbing.js) all read the same places.
//   grip.hL, hR: { p, f, b, w, on, bar }  p where the palm holds, f where the fingers point, b where the back of the hand faces, w 0..1 how firmly, on 0..1 how far it has got there from hanging free, bar 1 round a bar, 0 on an edge
//   grip.fL, fR: { p, w, wall }       p under the ball of the foot, wall 1 toes against a wall
// Events: 'climb' and 'zipline' { actor, phase: 'start' | 'end', kind }, and 'climb:touch' { actor, limb, surface, kind, speed } each time a hand or foot takes hold.

const V = THREE.Vector3, { clamp, lerp } = THREE.MathUtils
const DOWN = new V(0, -1, 0), UP = new V(0, 1, 0)
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }
const span = (t, a, b) => ease((t - a) / Math.max(1e-4, b - a))
/** Smooth curve from a to b in the time T with the speeds va and vb at its ends. */
const curve = (t, T, a, b, va, vb) => { const u = clamp(t / T, 0, 1), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * T * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * T * vb }

export const MAX_UP = 2.75     // no edge higher than this above the ground you started from
const MIN_UP = 0.75            // lower than this is a normal jump
const VAULT = { up: 1.32, deep: 0.85 }
const REACH = 1.93             // from the feet to the hands with straight arms
const PRESS = 0.95             // how far the feet still are below the edge when the arms are straight down on it
const BODY = 0.36              // from the wall to the middle of the body
export const RUNG = 0.3        // between two rungs
const LADDER = { up: 1.65, fast: 2.2, down: 2.0, off: 1.45 }
const SWING = 0.36             // share of a step on the ladder that a hand is on its way
export const ZIP = { hang: 2.18, bar: 0.42, start: 1.6, gain: 5.2, top: 11, near: 1.7 }

const handSpot = () => ({ p: new V(), f: new V(), b: new V(), w: 0, on: 0, bar: 0, flat: 0 })
const footSpot = () => ({ p: new V(), w: 0, wall: 0 })
const newGrip = () => ({ hL: handSpot(), hR: handSpot(), fL: footSpot(), fR: footSpot() })

export function createClimb(ctx) {
  const { physics, events } = ctx, world = ctx.world, bounds = world.bounds
  const o = new V(), d = new V(), e = new V(), q = new V(), prev = new V(), LIMBS = ['hL', 'hR', 'fL', 'fR']

  // --- what the map offers
  const ladders = (world.ladders || []).map((l, i) => {
    const f = new V(-Math.sin(l.yaw), 0, -Math.cos(l.yaw)), r = new V(-f.z, 0, f.x), rung = l.rung || RUNG
    const hit = physics.raycast(o.copy(l.bottom).setY(l.bottom.y + 1.05), f, 1, 'blocksMove') || physics.raycast(o.setY(l.bottom.y + 1.65), f, 1, 'blocksMove')
    const gap = hit ? clamp(hit.distance, 0.3, 0.7) : 0.42, H = l.top.y - l.bottom.y
    return { i, bottom: l.bottom, top: l.top, yaw: l.yaw, f, r, rung, H, rungs: Math.floor(H / rung + 0.02), gap, line: new V().copy(l.bottom).addScaledVector(f, gap - 0.38), surface: hit?.surface || 'metal', on: [] }
  })
  const lines = (world.ziplines || []).map((z, i) => {
    const flat = new V(z.to.x - z.from.x, 0, z.to.z - z.from.z), len = z.from.distanceTo(z.to); flat.normalize()
    return { i, from: z.from, to: z.to, len, sag: len * 0.02, f: flat, r: new V(-flat.z, 0, flat.x), yaw: Math.atan2(-flat.x, -flat.z), cars: [{ s: 0, rider: null, back: false }] }
  })
  /** A point on the cable, s metres from its start. */
  function cableAt(l, s, out) { const u = clamp(s / l.len, 0, 1); out.copy(l.from).lerp(l.to, u).y -= 4 * l.sag * u * (1 - u); return out }

  // --- edges
  const E = { edge: new V(), n: new V(), r: new V(), to: new V(), h: 0, depth: 0, kind: 'mantle', surface: 'metal', dist: 0, lat: 0 }
  const HEIGHTS = [0.42, 0.68, 1.05, 1.5, 2.0, 2.45]
  const inside = (p) => p.x > bounds.min.x + 0.5 && p.x < bounds.max.x - 0.5 && p.z > bounds.min.z + 0.5 && p.z < bounds.max.z - 0.5 && p.y < bounds.max.y
  const flatAt = (x, z, top, tol) => { const h = physics.raycast(q.set(x, top + 0.45, z), DOWN, 0.9, 'blocksMove'); return !!h && h.normal.y > 0.7 && Math.abs(h.point.y - top) < tol && h.collider.climb !== false }
  /**
   * The edge somebody at `pos` can get up on when they push in the direction `dir` (flat, length 1), or null.
   * base: height of the ground they started from, far: how far away the wall may be, min: lower edges are left alone.
   */
  function findLedge(pos, base, dir, far, min = MIN_UP) {
    const most = base + MAX_UP, least = pos.y + min; let seen = null, seenTop = 0
    if (most <= least) return null
    for (const hy of HEIGHTS) {
      if (hy < min - 0.1) continue; if (pos.y + hy > most) break
      const wall = physics.raycast(o.set(pos.x, pos.y + hy, pos.z), dir, far, 'blocksMove')
      if (!wall || Math.abs(wall.normal.y) > 0.35 || wall.collider.climb === false) continue
      E.n.copy(wall.normal).setY(0).normalize(); if (-E.n.dot(dir) < 0.62) continue
      const top = physics.raycast(o.set(wall.point.x - E.n.x * 0.05, most + 0.04, wall.point.z - E.n.z * 0.05), DOWN, most + 0.04 - least, 'blocksMove')
      if (!top || top.normal.y < 0.7 || top.surface === 'water' || top.collider.climb === false) continue
      if (seen === wall.collider && Math.abs(seenTop - top.point.y) < 0.02) continue
      seen = wall.collider; seenTop = top.point.y
      if (fits(pos, wall, top)) return E
    }
    return null
  }
  /** Room for both hands on the edge, for the body on the way up and for standing (or landing) on the other side? */
  function fits(pos, wall, top) {
    const y = top.point.y, n = E.n, r = E.r.set(n.z, 0, -n.x) // to the right of somebody who faces the wall
    const dist = (pos.x - wall.point.x) * n.x + (pos.z - wall.point.z) * n.z, aside = (wall.point.x - pos.x) * r.x + (wall.point.z - pos.z) * r.z
    let ok = false
    for (const lat of [0, aside * 0.5, aside, 0.22, -0.22, aside + 0.22, aside - 0.22]) {
      e.set(pos.x - n.x * dist + r.x * lat, y, pos.z - n.z * dist + r.z * lat)
      if (Math.abs(lat) < 0.95 && [-0.24, 0.24].every((s) => flatAt(e.x - n.x * 0.05 + r.x * s, e.z - n.z * 0.05 + r.z * s, y, 0.1))) { E.lat = lat; ok = true; break }
    }
    if (!ok) return false
    E.edge.copy(e); E.dist = dist; E.h = y - pos.y; E.surface = top.surface
    // nothing above the edge or above the climber
    for (const up of [0.22, 0.7]) if (physics.raycast(o.set(e.x + n.x * 0.3, y + up, e.z + n.z * 0.3), d.copy(n).negate(), 0.62, 'blocksMove')) return false
    for (let h = pos.y + 1.3; h < y + 1.15; h += 0.4) if (physics.resolveSphere(o.set(e.x + n.x * BODY, h, e.z + n.z * BODY), 0.25)) return false
    let deep = 0.08; for (const s of [0.18, 0.32, 0.46, 0.6, 0.74, 0.88]) { if (!flatAt(e.x - n.x * s, e.z - n.z * s, y, 0.14)) break; deep = s + 0.06 }
    E.depth = deep
    if (E.h <= VAULT.up && deep < VAULT.deep) { // over it: the ground on the far side must be close
      E.to.set(e.x - n.x * (deep + 0.52), y, e.z - n.z * (deep + 0.52)); const g = physics.groundAt(E.to.x, E.to.z, y + 0.1, E.h + 0.75)
      if (g && g.y < y - 0.35 && g.surface !== 'water' && inside(E.to.setY(g.y)) && physics.bodyFits(E.to, 1.8, 0.35)) { E.kind = 'vault'; return true }
    }
    if (deep < 0.3) return false
    const s = Math.min(0.42, deep / 2); E.to.set(e.x - n.x * s, y, e.z - n.z * s)
    if (!inside(E.to) || !physics.bodyFits(E.to, 1.8, 0.34)) return false
    E.kind = 'mantle'; return true
  }

  // --- starting
  const base = (actor, kind, yaw) => ({ kind, t: 0, yaw, grip: newGrip(), held: {}, side: actor.id % 2 ? 1 : -1, k: { reach: 0, pull: 0, over: 0 }, surface: 'metal', from: actor.position.clone() })
  function begin(actor, c) {
    actor.climb = c; actor.grounded = false; actor.crouching = false; actor.sprinting = false; actor.height = 1.8; if (actor.lying) ctx.posture?.clear(actor)
    events.emit(c.kind === 'zip' ? 'zipline' : 'climb', { actor, phase: 'start', kind: c.kind, surface: c.surface }); return c
  }
  function end(actor, keep = true) {
    const c = actor.climb; if (!c) return; actor.climb = null
    if (c.ladder) c.ladder.on = c.ladder.on.filter((a) => a !== actor)
    if (c.car) { c.car.rider = null; c.car.wait = 0.6 }
    if (!keep) actor.velocity.set(0, 0, 0)
    actor.climbedAt = ctx.time.now
    events.emit(c.kind === 'zip' ? 'zipline' : 'climb', { actor, phase: 'end', kind: c.kind, surface: c.surface })
  }

  /** Times and heights for getting up on an edge `h` above the feet, starting `dist` away from the wall. */
  function plan(c, h, dist, speed) {
    c.h = h; c.low = 1 - span(h, 1.15, 1.65); c.hang = Math.max(0, h - REACH); c.press = Math.max(c.hang, h - PRESS)
    c.ta = Math.max(0.1 + c.hang * 0.24, (dist - c.wall) / Math.max(speed, 3.4))
    c.tb = c.ta + 0.03 + (c.press - c.hang) / 1.95
    c.dur = c.tb + clamp(0.28 + h * 0.075, 0.33, 0.46)
    c.va = c.hang > 0 ? 0.7 : 0.35; c.vb = clamp(0.9 * (h - c.press) / (c.dur - c.tb), 1.2, 2.6)
  }
  /** Get up on the edge found by findLedge. */
  function mantle(actor, L) {
    const c = base(actor, L.kind, Math.atan2(L.n.x, L.n.z)), v = actor.velocity
    c.edge = L.edge.clone(); c.n = L.n.clone(); c.r = L.r.clone(); c.to = L.to.clone(); c.surface = L.surface; c.depth = L.depth; c.wall = BODY
    c.d0 = L.dist; c.lat0 = -L.lat; c.vy = clamp(v.y, -1.5, 4.5); c.vd = v.dot(c.n); c.run = Math.hypot(v.x, v.z)
    if (c.kind === 'vault') {
      const far = c.d0 + (c.edge.x - c.to.x) * c.n.x + (c.edge.z - c.to.z) * c.n.z, pace = clamp(c.run, 3.9, 6.7); c.h = L.h
      c.pace = far / clamp(far / pace, 0.42, 0.68); c.dur = far / c.pace; c.far = far; c.peak = Math.max(0.3, L.h - 0.52); c.land = c.to.y - actor.position.y
      c.tUp = clamp((c.d0 + 0.05) / c.pace, 0.12, c.dur * 0.55)
    } else plan(c, L.h, L.dist, c.run)
    return begin(actor, c)
  }
  /** Space towards an edge. dir: the way they push. Returns true when they got hold of it. */
  function tryLedge(actor, dir, { from = actor.position.y, far = 1, plain = false } = {}) {
    if (actor.climb) return false
    const L = findLedge(actor.position, from, dir, far, actor.grounded ? MIN_UP : 0.5); if (!L) return false // in a jump that falls short the edge may be at the hip already
    const v = actor.velocity.y, apex = actor.position.y + (actor.grounded ? 0 : Math.max(0, v) ** 2 / 30)
    if (!actor.grounded && apex > L.edge.y - 0.4) return false            // this jump will do
    if (plain && actor.grounded && L.h < 1.35) return false                // both hands are on the gun, and a jump gets up there as well
    mantle(actor, L); return true
  }

  // --- ladders
  const onTo = new V()
  /** Walking into a ladder, at the bottom, halfway or from the platform above. wish: flat direction they walk in. */
  function ladderAt(actor, wish) {
    if (!ladders.length || actor.climb || wish.lengthSq() < 0.2) return null
    const p = actor.position
    for (const l of ladders) {
      const dx = p.x - l.line.x, dz = p.z - l.line.z; if (dx * dx + dz * dz > 6) continue
      const along = dx * l.f.x + dz * l.f.z, aside = dx * l.r.x + dz * l.r.z, into = (wish.x * l.f.x + wish.z * l.f.z) / wish.length(), up = p.y - l.bottom.y
      if (Math.abs(aside) < 0.42 && along > -0.16 && along < 0.4 && into > 0.6 && up > -0.3 && up < l.H - LADDER.off + 0.2) return { l, top: false }
      const reach = (l.top.x - l.line.x) * l.f.x + (l.top.z - l.line.z) * l.f.z
      if (Math.abs(aside) < 0.55 && Math.abs(up - l.H) < 0.4 && along > l.gap * 0.5 && along < reach + 0.15 && into < -0.55 && actor.grounded) return { l, top: true }
    }
    return null
  }
  function takeLadder(actor, l, fromTop) {
    const c = base(actor, 'ladder', l.yaw); c.ladder = l; c.surface = l.surface; c.n = l.f.clone().negate(); c.r = l.r.clone(); c.v = 0; c.wall = 0.38
    c.y = clamp(actor.position.y - l.bottom.y, 0, l.H - LADDER.off); c.settle = 0
    if (fromTop) { edgeOf(c, l); c.enter = 'top'; c.y = l.H - LADDER.off; c.dur *= 1.15; c.off = actor.position.clone().sub(c.to) } else { c.enter = 'in'; c.dur = 0.24; c.off = actor.position.clone().sub(spotOn(l, c.y, onTo)) }
    l.on.push(actor); return begin(actor, c)
  }
  const spotOn = (l, y, out) => out.copy(l.line).setY(l.bottom.y + y)
  function edgeOf(c, l) { // the last part, up onto the platform, is the same movement as on any other edge
    c.edge = l.line.clone().addScaledVector(l.f, 0.38).setY(l.top.y); c.to = l.top.clone(); c.d0 = c.wall; c.lat0 = 0; c.vy = 0; c.vd = 0; c.run = 0; plan(c, LADDER.off, c.wall, 3.4); c.ta = 0.1
  }
  const settleTo = (y, dir, rung) => { const s = 2 * rung, a = 0.1, u = y / s - a, k = dir > 0 ? Math.ceil(u * 2 - 0.02) : dir < 0 ? Math.floor(u * 2 + 0.02) : Math.round(u * 2); return Math.max(0, (k / 2 + a) * s) }

  // --- ziplines
  /** The zipline whose upper end is within reach, or null. */
  function lineNear(actor) {
    if (actor.climb || !actor.alive) return null
    let best = null, bd = ZIP.near
    for (const l of lines) { const p = actor.position, dd = Math.hypot(p.x - l.from.x, p.z - l.from.z); if (dd < bd && Math.abs(p.y - (l.from.y - ZIP.hang)) < 1.1) { bd = dd; best = l } }
    return best
  }
  const freeLine = (l) => !l.cars.some((c) => c.rider && c.s < 3)
  function takeLine(actor, l) {
    if (!freeLine(l)) return null
    let car = l.cars.find((c) => !c.rider && c.s < 0.4); if (!car) { car = l.cars.find((c) => !c.rider && c.back) || l.cars[l.cars.push({ s: 0, rider: null, back: false }) - 1]; car.s = 0 }
    const c = base(actor, 'zip', l.yaw); c.line = l; c.car = car; car.rider = actor; car.back = false; car.v = 0
    const p = actor.position, s = (p.x - l.from.x) * l.f.x + (p.z - l.from.z) * l.f.z
    c.s = clamp(s + 0.25, 0.45, 1.6); c.v = 0; c.n = l.f.clone().negate(); c.r = l.r.clone(); c.th = 0; c.thv = 0; c.ph = 0; c.phv = (actor.id % 3 - 1) * 0.25; c.car.s0 = car.s; c.catch = 0.24; c.bar = new V(); c.prep = 0
    return begin(actor, c)
  }

  /** Let go. push: jump away from a ladder instead of just dropping. */
  function letGo(actor, push = false) {
    const c = actor.climb; if (!c) return
    if (c.kind === 'ladder') { actor.velocity.set(0, c.v < 0 ? c.v * 0.5 : 0, 0); if (push) { actor.velocity.addScaledVector(c.n, 1.9); actor.velocity.y = 0.8 } actor.offLadder = c.ladder }
    else if (c.kind === 'zip') { const l = c.line; actor.velocity.copy(l.to).sub(l.from).multiplyScalar(Math.min(c.v, 8.5) / l.len) }
    end(actor)
  }

  // --- each frame, for one climber. want: { up: 1 | 0 | -1, fast, drop }
  function step(actor, want, dt) {
    const c = actor.climb; if (!c) return
    prev.copy(actor.position); c.t += dt
    if (c.kind === 'mantle') stepMantle(actor, c, want); else if (c.kind === 'vault') stepVault(actor, c); else if (c.kind === 'ladder') stepLadder(actor, c, want, dt); else stepZip(actor, c, want, dt)
    if (actor.climb !== c) return
    if (dt > 0) actor.velocity.copy(actor.position).sub(prev).divideScalar(dt)
    actor.grounded = false; actor.landed = false; actor.hitWall = false
    grip(actor, c)
  }
  /** Where the body is `t` seconds into getting up on an edge. */
  function mantleAt(c, t, out) {
    const { ta, tb, dur, wall } = c, inn = (c.edge.x - c.to.x) * c.n.x + (c.edge.z - c.to.z) * c.n.z, go = tb - 0.06
    const y = t < ta ? curve(t, ta, 0, c.hang, c.vy, c.va) : t < tb ? curve(t - ta, tb - ta, c.hang, c.press, c.va, c.vb) : curve(t - tb, dur - tb, c.press, c.h, c.vb, 0)
    const off = t < ta ? curve(t, ta, c.d0, wall, clamp(c.vd, -6.7, 0), 0) : t < go ? wall : curve(t - go, dur - go, wall, -inn, 0, c.stop ? 0 : -1.6)
    const lat = c.lat0 * (1 - span(t, 0, ta))
    c.k.reach = span(t, 0, ta); c.k.pull = clamp((t - ta) / (tb - ta), 0, 1); c.k.over = clamp((t - tb) / (dur - tb), 0, 1)
    return out.set(c.edge.x + c.n.x * off + c.r.x * lat, c.edge.y - c.h + y, c.edge.z + c.n.z * off + c.r.z * lat)
  }
  function stepMantle(actor, c, want) {
    if (want.drop && c.t < c.tb * 0.85 && !c.ladderEnd) { actor.velocity.set(c.n.x * 0.8, 0, c.n.z * 0.8); return end(actor) }
    mantleAt(c, Math.min(c.t, c.dur), actor.position)
    if (c.t < c.dur) return
    actor.position.copy(c.to); const go = want.up > 0 && !c.stop ? clamp(c.run * 0.75, 2.2, 4.2) : 0
    actor.velocity.copy(c.n).multiplyScalar(-go); actor.grounded = true; actor.groundSurface = c.surface; end(actor)
  }
  function stepVault(actor, c) {
    const t = Math.min(c.t, c.dur), u = t / c.dur, up = c.tUp / c.dur, off = c.d0 - c.pace * t, top = 0.5 * (up + 0.6)
    const y = t < c.dur * top ? curve(t, c.dur * top, 0, c.peak, Math.max(1.5, c.vy), 0) : curve(t - c.dur * top, c.dur * (1 - top), c.peak, c.land, 0, -3.4)
    const lat = c.lat0 * (1 - ease(u * 2)); c.k.reach = span(t, 0, c.tUp); c.k.over = u
    actor.position.set(c.edge.x + c.n.x * off + c.r.x * lat, c.edge.y - c.h + y, c.edge.z + c.n.z * off + c.r.z * lat)
    if (c.t < c.dur) return
    actor.velocity.copy(c.n).multiplyScalar(-c.pace).setY(-2.2); end(actor)
  }
  function stepLadder(actor, c, want, dt) {
    const l = c.ladder
    if (want.drop) return letGo(actor, true)
    if (c.enter === 'top') { // backwards over the edge, down to the first rungs
      const t = c.dur - c.t; mantleAt(c, Math.max(0, t), actor.position); actor.position.addScaledVector(c.off, 1 - span(c.t, 0, c.dur * 0.4))
      if (t > 0) return
      c.enter = null; c.t = 0; c.v = -0.6
    }
    let up = want.up; const most = l.H - LADDER.off
    if (up) { const v = up > 0 ? (want.fast ? LADDER.fast : LADDER.up) : -(want.fast ? LADDER.fast * 1.15 : LADDER.down); c.v += clamp(v - c.v, -9 * dt, 9 * dt); c.settle = up; c.y += c.v * dt } else { // finish the step that has begun, so that both hands hold
      const y = Math.min(most, settleTo(c.y, c.settle, l.rung)), gap = y - c.y; c.v = clamp(gap * 9, -1.4, 1.4); c.y += Math.abs(gap) < 0.002 ? gap : c.v * dt; if (Math.abs(gap) < 0.002) { c.v = 0; c.settle = 0 }
    }
    if (c.y >= most && up > 0) { // up onto the platform
      c.y = most; c.kind = 'mantle'; c.enter = null; c.t = 0; c.stop = false; c.ladderEnd = true; edgeOf(c, l); spotOn(l, c.y, actor.position); return
    }
    c.y = Math.min(c.y, most); spotOn(l, Math.max(0, c.y), actor.position)
    if (c.enter === 'in') { actor.position.addScaledVector(c.off, 1 - span(c.t, 0, c.dur)); if (c.t > c.dur) c.enter = null }
    if (c.y <= 0 && up < 0) { actor.velocity.set(0, 0, 0); actor.position.y = l.bottom.y; actor.grounded = true; actor.offLadder = l; end(actor) } else c.y = Math.max(0, c.y)
  }
  const rideP = new V()
  function stepZip(actor, c, want, dt) {
    const l = c.line, hold = c.t - c.catch
    if (want.drop && hold > 0) return letGo(actor)
    let gain = 0
    if (hold > 0) {
      const drop = (l.from.y - l.to.y) / l.len; gain = (ZIP.gain * (0.6 + 2.2 * clamp(drop, 0, 0.35))) * (1 - (c.v / ZIP.top) ** 3)
      if (c.v < ZIP.start) c.v = Math.min(ZIP.start, c.v + 9 * dt); c.v = Math.min(ZIP.top, c.v + gain * dt); c.s += c.v * dt
      for (const o of l.cars) if (o.rider && o.rider !== actor && o.s > c.s && o.s - c.s < 2.4) c.v = Math.min(c.v, 0.9 * (o.rider.climb?.v || 3))
    }
    c.car.s = c.t < c.catch ? lerp(c.car.s0, c.s, ease(c.t / c.catch)) : c.s; c.car.v = c.v
    // the body swings under the handle: back when it picks up speed, forward when it slows down
    const L = 1.5; c.thv += (-(9.8 / L) * Math.sin(c.th) + (gain * 0.9) / L * Math.cos(c.th) - 1.7 * c.thv) * dt; c.th += c.thv * dt
    c.phv += (-(9.8 / L) * Math.sin(c.ph) - 1.1 * c.phv) * dt; c.ph += c.phv * dt
    const left = l.len - c.s; c.prep = clamp(1 - (left - 1) / Math.max(1.5, c.v * 0.42), 0, 1)
    cableAt(l, c.s, c.bar).y -= ZIP.bar; const arm = ZIP.hang - ZIP.bar, back = Math.sin(c.th) * arm * 0.3, side = Math.sin(c.ph) * arm * 0.4 // the body turns round its shoulders: anim.js swings the legs
    rideP.set(c.bar.x - l.f.x * back + l.r.x * side, c.bar.y - arm, c.bar.z - l.f.z * back + l.r.z * side)
    const g = physics.groundAt(rideP.x, rideP.z, rideP.y + 0.8, 0.8); if (g) rideP.y = Math.max(rideP.y, g.y + 0.02)
    actor.position.copy(c.from).lerp(rideP, ease(c.t / (c.catch + 0.1)))
    if (left < 1 || (hold > 0.4 && physics.raycast(q.copy(actor.position).setY(actor.position.y + 0.95), l.f, 0.55, 'blocksMove'))) { const v = Math.min(c.v, 7.4); end(actor); actor.velocity.copy(l.f).multiplyScalar(left < 1 ? v : 0).setY(-0.6) }
  }

  // --- where hands and feet hold on
  function handOn(g, x, y, z, w, bar) { g.p.set(x, y, z); g.w = g.on = w; g.bar = bar }
  function grip(actor, c) {
    const G = c.grip, { n, r } = c
    if (c.kind === 'zip') {
      const w = c.t < 0.03 ? 0 : ease(c.t / (c.catch * 0.95)); for (const [g, s] of [[G.hL, -1], [G.hR, 1]]) { handOn(g, c.bar.x + r.x * 0.15 * s, c.bar.y, c.bar.z + r.z * 0.15 * s, w, 1); barFrame(g, n) }
      G.fL.w = G.fR.w = 0
    } else if (c.kind === 'ladder' && c.enter !== 'top') onRungs(actor, c)
    else if (c.kind === 'vault') onVault(c)
    else onEdge(actor, c, c.enter === 'top' ? Math.max(0, c.dur - c.t) : c.t)
    for (const k of LIMBS) { const now = G[k].w > 0.92; if (now && !c.held[k] && !(c.kind === 'zip' && k === 'hL')) touch(actor, k[0] === 'h' ? 'hand' : 'foot', c.surface, c, c.v || 1); c.held[k] = now }
  }
  function touch(actor, limb, surface, c, speed) { events.emit('climb:touch', { actor, limb, surface, kind: c.kind, speed }) }
  /** A hand round a bar across the way the climber faces; n points from the bar to the climber. */
  function barFrame(g, n) { g.f.copy(UP).multiplyScalar(0.86).addScaledVector(n, -0.5).normalize(); g.b.copy(n).multiplyScalar(0.86).addScaledVector(UP, 0.5).normalize() }
  /** One hand or foot on the rungs when the climber is y above the bottom: it takes every second rung and stays there until its next step. */
  function rungSpot(c, y0, g, ph, first, side, foot, max, inW = 1) {
    const l = c.ladder, cyc = 2 * l.rung, { n, r } = c
    const u = y0 / cyc + ph, k = Math.floor(u), f = u - k, go = ease((f - (1 - SWING)) / SWING), a = Math.min(max, 2 * k + first), b = Math.min(max, 2 * k + 2 + first), y = lerp(a, b, go) * l.rung, out = Math.sin(Math.PI * go) * (foot ? 0.1 : 0.075) * (a === b ? 0 : 1)
    g.w = (go > 0 && go < 1 && a !== b ? 1 - 0.35 * Math.sin(Math.PI * go) : 1) * inW
    g.p.copy(l.line).addScaledVector(l.f, 0.38 + (foot ? 0.05 : 0.012)).addScaledVector(r, side).addScaledVector(n, out); g.p.y = l.bottom.y + Math.max(foot ? 0 : 0.6, y) + (foot ? 0.016 : 0)
    if (foot) { g.wall = 0; if (y < 0.05) g.p.addScaledVector(n, 0.16) } else { g.bar = 1; g.on = inW; barFrame(g, n) }
  }
  const footRung = (c, y, g, s, w) => rungSpot(c, y, g, s < 0 ? -0.06 : 0.44, s < 0 ? 1 : 0, s * 0.12, true, 99, w)
  function onRungs(actor, c) {
    const l = c.ladder, G = c.grip, w = c.enter === 'in' ? ease(c.t / c.dur) : 1, low = Math.round(1.8 / l.rung / 2) * 2
    rungSpot(c, c.y, G.hR, 0, low, 0.17, false, l.rungs, w); rungSpot(c, c.y, G.hL, 0.5, low - 1, -0.17, false, l.rungs, w); footRung(c, c.y, G.fL, -1, w); footRung(c, c.y, G.fR, 1, w)
  }
  function onEdge(actor, c, t) {
    const G = c.grip, { ta, tb, dur, n, r, side } = c, T = dur - tb, y = c.edge.y, x0 = c.edge.x, z0 = c.edge.z, flat = span(t, tb - 0.22, tb + 0.06), px = c.enter === 'top' || c.ladderEnd ? 1 : 0, inn = 0.045 + Math.min(0.2, Math.max(0, (c.depth || 0) - 0.3)) * c.low * (1 - px) // on a low crate the hands go further onto the lid, where they are seen; the end of a ladder has no depth
    for (const [g, s] of [[G.hL, -1], [G.hR, 1]]) {
      const lead = s === side, off = tb + T * (lead ? 0.42 : 0.46), w = (px && t < ta ? 1 : span(t, ta * 0.15, ta * 0.95)) * (1 - span(t, off, off + 0.16))
      handOn(g, x0 + r.x * 0.21 * s - n.x * inn, y, z0 + r.z * 0.21 * s - n.z * inn, w, 0); g.flat = flat
      g.f.copy(n).multiplyScalar(-1).addScaledVector(UP, 0.75 * (1 - flat)).addScaledVector(r, -0.16 * s).normalize(); g.b.copy(UP).addScaledVector(n, 0.75 * (1 - flat)).normalize()
    }
    // feet: against the wall while the arms pull, then one up on the edge and the other after it
    const body = c.edge.y - c.h + (t < tb ? curveY(c, t) : c.press), cyc = 0.62, wallOn = c.press - c.hang > 0.25 || px ? 1 : 0
    for (const [g, s] of [[G.fL, -1], [G.fR, 1]]) {
      const lead = s === side, u = (body - (c.edge.y - c.h)) / cyc + (lead ? 0.55 : 0.05), k = Math.floor(u), go = ease((u - k - 0.5) / 0.5), wy = c.edge.y - c.h + (k + go - (lead ? 0.55 : 0.05)) * cyc + 0.34, onW = wallOn * span(t, ta * 0.6, ta * 1.15)
      const a = lead ? tb - 0.08 : tb + T * (px ? 0.18 : 0.32), b = lead ? tb + T * 0.42 : dur - 0.02, up = clamp((t - a) / (b - a), 0, 1), e2 = ease(up), inn = lead ? 0.17 : Math.max(0.3, (x0 - c.to.x) * n.x + (z0 - c.to.z) * n.z + 0.06), out = 0.03 + Math.sin(Math.PI * go) * 0.07 * wallOn
      let from = Math.min(wy, y - 0.3), begin = out
      if (px) { // on a ladder the feet stay on the rungs until each one steps up
        footRung(c, (t < a ? body : c.edge.y - c.h + (a < tb ? curveY(c, a) : c.press)) - c.ladder.bottom.y, g, s); if (up <= 0) continue
        from = g.p.y; begin = (g.p.x - x0) * n.x + (g.p.z - z0) * n.z
      }
      const hy = lerp(from, y, Math.min(1, e2 * 1.35)) + Math.sin(Math.PI * up) * 0.1, dd = lerp(begin, -inn, span(up, 0.45, 1)) + Math.sin(Math.PI * Math.min(1, up * 1.4)) * 0.1 * (up < 0.71 ? 1 : 0)
      g.p.set(x0 + n.x * dd + r.x * 0.13 * s, hy, z0 + n.z * dd + r.z * 0.13 * s); g.wall = px ? 0 : 1 - span(up, 0.2, 0.7); g.w = up > 0 ? (up >= 1 ? 1 : Math.max(0.75, onW * 0.9)) : onW * (go > 0 && go < 1 ? 0.8 : 1)
    }
  }
  const curveY = (c, t) => t < c.ta ? curve(t, c.ta, 0, c.hang, c.vy, c.va) : curve(t - c.ta, c.tb - c.ta, c.hang, c.press, c.va, c.vb)
  function onVault(c) {
    const G = c.grip, { n, r, side } = c, t = c.t, a = c.tUp, b = c.dur * 0.72, y = c.edge.y, x = c.edge.x, z = c.edge.z, inn = Math.min(0.22, c.depth * 0.5)
    for (const [g, s] of [[G.hL, -1], [G.hR, 1]]) {
      const lead = s === side; handOn(g, x - n.x * inn + r.x * 0.24 * s, y, z - n.z * inn + r.z * 0.24 * s, lead ? span(t, a * 0.25, a * 0.9) * (1 - span(t, b - 0.1, b + 0.05)) : 0, 0); g.flat = 1
      g.f.copy(n).multiplyScalar(-0.75).addScaledVector(r, s * 0.6).normalize(); g.b.copy(UP)
    }
    G.fL.w = G.fR.w = 0
  }

  // --- the player's view while climbing: small movements with weight, never against the hand on the trackpad
  const view = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, busy: 0 }
  function look(actor) {
    const c = actor.climb; view.x = view.y = view.z = view.pitch = view.roll = 0; view.busy = c ? 1 : 0; if (!c) return view
    if (c.kind === 'zip') { const k = ease((c.t - c.catch) / 0.5), back = ease(c.t / 0.24) * (0.52 - 0.25 * ease((c.t - 0.3) / 0.8)); view.y = -0.05 * k; // the head stays behind the handle from the first moment: the arms are stretched forward before the body swings in under it
      view.roll = -c.ph * 0.35; view.pitch = 0.04 * k * (1 - c.prep) - 0.05 * c.prep; view.x = -c.line.f.x * back; view.z = -c.line.f.z * back; return view }
    if (c.kind === 'vault') { const u = c.k.over, s = Math.sin(Math.PI * clamp(u, 0, 1)); view.roll = c.side * 0.055 * s; view.pitch = -0.05 * s; return view }
    if (c.kind === 'ladder' && c.enter !== 'top') { const s = Math.sin(c.y / (2 * c.ladder.rung) * 2 * Math.PI); view.roll = s * 0.007; view.y = -Math.abs(s) * 0.018; view.x = c.r.x * s * 0.02; view.z = c.r.z * s * 0.02; return view }
    const t = c.enter === 'top' ? c.dur - c.t : c.t, load = Math.sin(Math.PI * span(t, c.ta * 0.7, c.ta + 0.3)), o = c.k.over, over = Math.sin(Math.PI * clamp(o * 1.05, 0, 1)), k = clamp(c.h / 2, 0.4, 1.2)
    const nod = c.low * Math.sin(Math.PI * span(t, -0.12, c.tb + 0.22)) // over a low crate the head goes down towards the hands at once
    view.y = -0.05 * load * k - 0.13 * nod; view.pitch = (c.hang > 0.1 ? 0.19 : 0.04) * load - 0.19 * nod - 0.15 * over * k * (1 - 0.6 * c.low); view.roll = c.side * (0.02 * Math.sin(Math.PI * c.k.pull) - 0.028 * over) * k
    view.x = -c.n.x * 0.1 * over; view.z = -c.n.z * 0.1 * over
    return view
  }

  /** Handles roll to the end when somebody lets go, wait there and are drawn back up. */
  function update(dt) {
    for (const l of lines) for (const c of l.cars) {
      if (c.rider) { if (!c.rider.alive || c.rider.climb?.car !== c) { c.rider = null; c.wait = 0.6 } continue }
      if (c.s > 0 && !c.back) { c.v = Math.max(0, (c.v || 0) - 2.5 * dt); c.s = Math.min(l.len - 0.7, c.s + c.v * dt); if (c.v < 0.3 || c.s >= l.len - 0.71) { c.wait = (c.wait ?? 0.6) - dt; if (c.wait <= 0) { c.back = true; c.v = 0 } } }
      else if (c.back) { c.v = Math.min(9, (c.v || 0) + 6 * dt); c.s -= Math.min(c.v, 1 + c.s * 2.2) * dt; if (c.s <= 0.02) { c.s = 0; c.v = 0; c.back = false } }
    }
  }
  events.on('spawn', ({ actor }) => { if (actor.climb) end(actor, false); actor.offLadder = null })
  // whoever dies up there falls with the speed they had, a little away from the wall
  events.on('damage', ({ victim, killed }) => { const c = victim.climb; if (!c || !killed) return; victim.grounded = false; if (c.kind === 'ladder' || c.kind === 'mantle') { victim.velocity.addScaledVector(c.n, 0.9); victim.velocity.y = Math.min(victim.velocity.y, 0) } })
  events.on('kill', ({ victim }) => { if (victim.climb) end(victim) })
  events.on('actor:remove', ({ actor }) => { if (actor?.climb) end(actor, false) })
  return { ladders, lines, cableAt, findLedge, tryLedge, mantle, ladderAt, takeLadder, lineNear, freeLine, takeLine, letGo, step, look, update, LADDER }
}
