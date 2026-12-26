import * as THREE from 'three'
import { ICE } from './physics.js'
export { floorAlong } from './physics.js'

// Lying down, crawling and getting up: one set of rules for the player and for everybody else.
//
//   actor.lying    true from the moment the body starts to go down until it is up again. A lying actor is never `crouching`.
//   actor.lieT     0..1, how far down the body is
//   actor.pinned   true: it stays down, whatever keys or bots want (see pin)
//   actor.prone    the rest of it: which way the body points, where in a pull it is, how the ground lies under it
//
// The eyes stay above actor.position. The body lies behind it, along prone.yaw: hips 0.7 m back, toes 1.5 m back.
// The look turns freely some way to either side; after that the whole body has to be dragged round, and that is slow.
//
//   posture.down(actor)          lie down, if there is room. from: 'stand' | 'crouch' | 'run' | 'fall'
//   posture.rise(actor, to)      get up to 'stand' or 'crouch', if there is room
//   posture.pin(actor)           put it on the ground, wherever it is, and keep it there. It can still crawl, look and shoot
//   posture.release(actor, to)   may get up again, and does so if `to` is given
//   posture.clear(actor)         upright at once, no movement (a new life, a ladder)
export const LIE = {
  speed: 0.98, back: 0.62, side: 0.56,  // m/s on average: forwards, and the share of it that is left backwards and sideways
  aim: 0.62,                            // share of the speed that is left with the gun at the eye
  pull: 0.46,                           // metres for each pull of one elbow and the other knee. Backwards, sideways and while aiming the arms reach less far: shorter pulls, not slower ones
  height: 0.7, step: 0.28, r: 0.21,     // room it needs, the highest edge it gets over, half the width of the body
  eye: 0.37, up: 0.55, down: -0.85,     // eyes above the ground, how far the look goes up and down (radians)
  turn: 1.9, free: 0.42, most: 0.95,    // dragging the body round (radians a second), look without moving the body, look at the very most
  time: { stand: 0.84, crouch: 0.6, run: 0.74, fall: 0.55 }, rise: { crouch: 0.66, stand: 0.98 },
}
const ALONG = [-0.1, 0.16, 0.42, 0.7, 0.95, 1.2, 1.42]  // where the body is checked against walls, metres behind the eyes: close enough together that no corner fits in between
const HIPS = 0.7, TOES = 1.42
const { clamp, damp, lerp } = THREE.MathUtils
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** How far the body has come after n pulls. Each one: reach out, haul hard, glide, a breath of rest. */
export function travel(n) {
  const i = Math.floor(n), x = clamp((n - i - 0.08) / 0.8, 0, 1)
  return i + 0.6 * (1 - (1 - x) ** 2.4) + 0.4 * x * x * (3 - 2 * x)
}

// the height of the eyes on the way: [part of the time, metres], smooth in between
const WAY = {
  stand: [[0, 1.64], [0.16, 1.46], [0.42, 0.80], [0.56, 0.60], [0.76, 0.32], [0.88, 0.345], [1, LIE.eye]],
  crouch: [[0, 1.02], [0.22, 0.84], [0.46, 0.60], [0.72, 0.315], [0.86, 0.345], [1, LIE.eye]],
  run: [[0, 1.62], [0.14, 1.44], [0.40, 0.46], [0.50, 0.29], [0.66, 0.33], [1, LIE.eye]],
  fall: [[0, 1.5], [0.3, 1.0], [0.6, 0.30], [0.76, 0.28], [1, LIE.eye]],
  upcrouch: [[0, LIE.eye], [0.16, 0.40], [0.5, 0.70], [0.8, 0.95], [1, 1.02]],
  upstand: [[0, LIE.eye], [0.14, 0.40], [0.40, 0.72], [0.55, 0.92], [0.82, 1.52], [1, 1.64]],
}
export function along(keys, u) {
  let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], x = clamp((u - a[0]) / h, 0, 1), p = keys[i - 1] || a, n = keys[i + 2] || b
  const m0 = (b[1] - p[1]) / (b[0] - p[0]) * (i ? 1 : 0), m1 = i + 2 < keys.length ? (n[1] - a[1]) / (n[0] - a[0]) : 0, x2 = x * x, x3 = x2 * x
  return a[1] * (2 * x3 - 3 * x2 + 1) + b[1] * (3 * x2 - 2 * x3) + (m0 * (x3 - 2 * x2 + x) + m1 * (x3 - x2)) * h
}

/** Height of the eyes above the feet right now. */
export function eyeOf(a) {
  const P = a.prone; if (!a.lying) return a.crouching ? 1.02 : 1.64
  if (!P.busy) return LIE.eye
  return P.goal === 1 ? along(WAY[P.from], P.s) + P.eye0 * (1 - Math.min(1, P.s * 3)) : along(WAY[P.to === 'crouch' ? 'upcrouch' : 'upstand'], P.s)
}
export const newProne = () => ({
  s: 0, goal: 0, busy: false, from: 'stand', to: 'stand', time: 1, eye0: 0, // s: 0..1 on the way to goal (1 = down, 0 = up)
  yaw: 0, turned: 0, stuck: false,            // where the body points, how far it has been dragged round (radians, only ever grows)
  phase: 0, beat: 0, go: 0, dx: 0, dz: -1, pace: 0, // pulls so far, moving or not, the way it goes in the world
  hips: 0, toes: 0, hips1: 0, toes1: 0, downAt: -99, // ground under hips and toes, counted from the feet of the actor: smooth, and as it is
  len: LIE.pull, sx: 0, sz: 0, left: 0, air: 0, block: false, pull: 0,
  legs: new Float32Array(18), seen: 0,        // hip, knee and ankle, left then right, as the soldier is drawn: right, up, behind from actor.position. seen: seconds they still count (hit shapes)
})

export function createPosture(ctx) {
  const { physics, events } = ctx, s = new THREE.Vector3(), at = new THREE.Vector3(), was = new THREE.Vector3()
  const ground = (x, z, y, drop = 1.2) => physics.groundAt(x, z, y + LIE.step + 0.06, LIE.step + 0.06 + drop)

  /** Pushes a body lying at `pos` along `yaw` clear of walls and back from edges. False if there is no room within `most` metres. */
  function settle(pos, yaw, most) {
    const bx = Math.sin(yaw), bz = Math.cos(yaw), x0 = pos.x, z0 = pos.z
    for (let pass = 0; pass < 7; pass++) {
      let moved = false, y = pos.y
      for (let i = 0; i < ALONG.length; i++) {
        const d = ALONG[i], x = pos.x + bx * d, z = pos.z + bz * d, g = ground(x, z, y, 0.7), gap = g ? g.y - y : -9
        if (g && gap > -0.5) y = g.y
        else if (d === HIPS) { pos.x -= bx * 0.045; pos.z -= bz * 0.045; moved = true; break } // the hips need something to lie on: forward a little
        s.set(x, y + LIE.step + LIE.r, z)
        if (physics.resolveSphere(s, LIE.r)) {
          const px = s.x - x, pz = s.z - z
          if (px * px + pz * pz < 1e-8) { if (s.y < y + LIE.step + LIE.r - 0.02) return false; continue } // pressed down: the roof is too low
          pos.x += px * 1.02; pos.z += pz * 1.02; moved = true
        }
      }
      if (!moved) return Math.hypot(pos.x - x0, pos.z - z0) <= most
    }
    return false
  }
  /** The ground under the body: the slope it lies on. Hanging over an edge the legs go on in the line of the back. */
  function lay(a) {
    const P = a.prone, bx = Math.sin(P.yaw), bz = Math.cos(P.yaw), p = a.position
    // from one place to the next, as the body does: a steep bank of snow is hollow underneath, and one long step would look below it
    const k = ground(p.x + bx * 0.35, p.z + bz * 0.35, p.y, 0.7), h = ground(p.x + bx * HIPS, p.z + bz * HIPS, k ? k.y : p.y, 0.7), hips = h ? h.y - p.y : 0
    const m = ground(p.x + bx * 1.06, p.z + bz * 1.06, p.y + hips, 0.7), t = ground(p.x + bx * TOES, p.z + bz * TOES, m ? m.y : p.y + hips, 0.8); P.toes1 = t ? t.y - p.y : hips * 2; P.hips1 = hips
    if (P.toes1 < hips - 0.5) P.toes1 = hips * 1.6 - 0.05
  }
  const steep = (P) => Math.abs(P.hips1) > 0.52 || Math.abs(P.toes1) > 1.0

  const can = (a) => a.alive && !a.climb && a.kind !== 'nutcracker'
  /** Is there room to lie down right here? Leaves the place in `at`. */
  function room(a, yaw, most = 0.75) {
    at.copy(a.position); if (a.groundSurface === 'water' || !settle(at, yaw, most)) return false
    const g = ground(at.x, at.z, at.y, 0.6); if (!g) return false
    const P = a.prone, x = a.position.x, y = a.position.y, z = a.position.z, old = P.yaw; a.position.set(at.x, g.y, at.z); P.yaw = yaw; lay(a); a.position.set(x, y, z); P.yaw = old
    return !steep(P)
  }

  function down(a, { from, force = false } = {}) {
    const P = a.prone; if (!can(a)) return false
    if (a.lying && P.goal === 1) return true
    if (P.busy && !force) return false
    if (!force && (!a.grounded || !room(a, a.yaw, 1.3))) return false // with a wall behind him he steps forward as he goes down
    const v = Math.hypot(a.velocity.x, a.velocity.z); from ??= force ? 'fall' : v > 4.9 ? 'run' : a.crouching ? 'crouch' : 'stand'
    P.from = from; P.goal = 1; P.s = 0; P.busy = true; P.time = LIE.time[from]; P.yaw = a.yaw; P.stuck = false; P.phase = Math.round(P.phase); P.go = 0; P.pace = P.pull = 0; P.block = false
    P.sx = force ? 0 : at.x - a.position.x; P.sz = force ? 0 : at.z - a.position.z; P.left = 1; lay(a); P.hips = P.toes = 0
    const l = v || 1; P.dx = v > 0.5 ? a.velocity.x / l : -Math.sin(a.yaw); P.dz = v > 0.5 ? a.velocity.z / l : -Math.cos(a.yaw)
    P.eye0 = (a.eyeHeight ?? WAY[from][0][1]) - WAY[from][0][1]
    a.lying = true; a.lieT = 0; a.crouching = a.sprinting = false
    events.emit('lie', { actor: a, phase: 'down', from, surface: a.groundSurface }); return true
  }
  const BACK = [0, 0.08, 0.16, 0.26, 0.38, 0.5, 0.64]
  /** Lying the head may be close to a wall, closer than anybody can stand: then he pushes himself back a little as he gets up. Leaves the place in `at`. */
  function space(a, height) {
    const p = a.position, bx = Math.sin(a.prone.yaw), bz = Math.cos(a.prone.yaw)
    for (const d of BACK) for (let side = 0; side < (d ? 3 : 1); side++) { // straight back first, then slanting to either side
      const w = side ? (side === 1 ? 0.6 : -0.6) * d : 0, x = p.x + bx * d + bz * w, z = p.z + bz * d - bx * w, g = d ? ground(x, z, p.y, 0.35) : null; if (d && !g) continue
      at.set(x, d ? g.y : p.y, z); if (physics.bodyFits(at, height, 0.35)) return true
    }
    return false
  }
  function rise(a, to = 'stand') {
    const P = a.prone; if (!a.lying || P.busy || a.pinned) return false
    if (to === 'stand' && !space(a, 1.8)) to = 'crouch'
    if (to === 'crouch' && !space(a, 1.25)) return false
    P.sx = at.x - a.position.x; P.sz = at.z - a.position.z; P.left = 1
    P.to = to; P.goal = 0; P.s = 0; P.busy = true; P.time = LIE.rise[to]; P.go = 0; P.eye0 = 0
    events.emit('lie', { actor: a, phase: 'up', to, surface: a.groundSurface }); return true
  }
  function pin(a) { if (a.climb) ctx.climb?.letGo(a); if (!can(a)) return false; a.pinned = true; if (!a.lying || a.prone.goal === 0) down(a, { force: true }); return true }
  function release(a, to) { a.pinned = false; return to ? rise(a, to) : true }
  function clear(a) { const P = a.prone; a.lying = false; a.lieT = 0; P.s = P.goal = P.go = P.pace = 0; P.busy = P.stuck = false }

  /** No ground within reach of the elbows on that side: the body stops at an edge, with the gun over it, instead of falling head first. */
  function edge(a, x, z) { const l = Math.hypot(x, z); if (l < 0.02 || !a.grounded) return false; const p = a.position; return !ground(p.x + x / l * 0.3, p.z + z / l * 0.3, p.y, 0.55) }
  function guard(a) {
    const v = a.velocity; if (!edge(a, v.x, v.z)) return
    const x = v.x, z = v.z; v.x = edge(a, x, 0) ? 0 : x; v.z = edge(a, 0, z) ? 0 : z
  }

  /** Is there really no way further in this direction? Then the arms do not crawl on the spot. */
  function blocked(a, dx, dz) {
    const p = a.position; if (edge(a, dx, dz) && (Math.abs(dx) < 0.25 || edge(a, dx, 0)) && (Math.abs(dz) < 0.25 || edge(a, 0, dz))) return true
    at.set(p.x + dx * 0.09, p.y, p.z + dz * 0.09); return !settle(at, a.prone.yaw, 0.3) || (at.x - p.x) * dx + (at.z - p.z) * dz < 0.02
  }

  /**
   * One step of whoever lies: call it instead of the ordinary walking, then physics.moveBody, then after().
   * wx, wz: the way it wants to go in the world (length up to 1). scale: how much gun and aiming leave of the speed.
   */
  function move(a, wx, wz, scale, dt) {
    const P = a.prone, v = a.velocity
    if (P.busy) {
      P.s = Math.min(1, P.s + dt / P.time); const u = P.s, ice = a.groundSurface === 'ice'
      if (P.goal === 1) {
        a.lieT = THREE.MathUtils.smoothstep(u, 0.1, 0.78); a.height = u > 0.4 ? LIE.height : 1.25
        const landed = P.from === 'run' ? 0.46 : P.from === 'fall' ? 0.56 : 0.72, prev = u - dt / P.time
        if (prev < 0.4 && u >= 0.4 && P.from !== 'run') events.emit('lie', { actor: a, phase: 'hands', from: P.from, surface: a.groundSurface })
        if (prev < landed && u >= landed) { P.downAt = ctx.time.now; events.emit('lie', { actor: a, phase: 'belly', from: P.from, speed: Math.hypot(v.x, v.z), surface: a.groundSurface }) }
        // thrown forward out of a run the body flies, lands and ploughs on for a moment; on ice a little longer. Otherwise it only shifts to where there is room for it.
        const k = P.from === 'run' ? (u < landed ? 1.1 : ice ? ICE.stop * 2.6 : 5.5) : ice ? 4 : 11
        v.x = damp(v.x, 0, k, dt); v.z = damp(v.z, 0, k, dt)
        if (P.left > 0) { const q = Math.min(P.left, dt / (0.6 * P.time)); a.position.x += P.sx * q; a.position.z += P.sz * q; P.left -= q }
      } else {
        a.lieT = 1 - THREE.MathUtils.smoothstep(u, 0.12, 0.8); a.height = u < 0.35 ? LIE.height : 1.25
        if (P.left > 0) { const q = Math.min(P.left, dt / (0.45 * P.time)); a.position.x += P.sx * q; a.position.z += P.sz * q; P.left -= q }
        const q = u > 0.6 ? 1.6 : 0, k = 9; v.x = damp(v.x, wx * q, k, dt); v.z = damp(v.z, wz * q, k, dt) // the first step out of it
      }
      if (P.s >= 1) {
        P.busy = false
        if (P.goal === 0) { clear(a); a.crouching = P.to === 'crouch'; a.height = a.crouching ? 1.25 : 1.8; events.emit('lie', { actor: a, phase: 'done', to: P.to }) } else { a.lieT = 1; if (P.stuck && !a.pinned) rise(a, 'crouch') } // thrown into a place where the legs do not fit
      }
      if (a.lying) guard(a)
      return
    }
    a.height = LIE.height
    const len = Math.hypot(wx, wz); if (P.block && len > 0.05) P.block = blocked(a, wx / len, wz / len)
    const on = len > 0.05 && a.grounded && !P.block, slip = a.groundSurface === 'ice'
    P.go = damp(P.go, on ? 1 : 0, on ? 8 : 10, dt); if (P.go < 0.01) P.go = 0
    if (on && P.dx * wx + P.dz * wz < -0.17 * len) { P.dx = wx / len; P.dz = wz / len; P.go *= 0.25 } // the other way round: stop, and begin again
    if (on) { P.dx = damp(P.dx, wx / len, 14, dt); P.dz = damp(P.dz, wz / len, 14, dt); const l = Math.hypot(P.dx, P.dz) || 1; P.dx /= l; P.dz /= l }
    const f = -(P.dx * Math.sin(P.yaw) + P.dz * Math.cos(P.yaw)), share = f > 0 ? lerp(LIE.side, 1, f * f) : lerp(LIE.side, LIE.back, f * f), top = LIE.speed * scale * share, n = P.phase
    P.len = damp(P.len, LIE.pull * share * Math.min(1, Math.max(0.75, Math.sqrt(scale))), 10, dt)
    P.phase += top / P.len * P.go * Math.min(1, len || 1) * dt
    const go = (travel(P.phase) - travel(n)) * P.len / Math.max(dt, 1e-4), k = P.go > 0.02 ? (slip ? 7 : 26) : slip ? ICE.stop * 2.6 : 8
    v.x = damp(v.x, P.dx * go, k, dt); v.z = damp(v.z, P.dz * go, k, dt)
    P.pull = go
    const b = Math.floor(P.phase + 0.8); if (b !== P.beat) { P.beat = b; if (P.go > 0.05) events.emit('crawl', { actor: a, side: b % 2 ? 1 : -1, surface: a.groundSurface }) }
    guard(a)
  }

  /** After physics.moveBody: turns the body after the look, keeps legs out of walls and lays it on the ground. Limits actor.yaw. */
  function after(a, dt, x0 = a.position.x, z0 = a.position.z) {
    if (!a.lying) return
    const P = a.prone, p = a.position; P.pace = Math.hypot(a.velocity.x, a.velocity.z)
    if (!a.grounded) { P.air = (P.air || 0) + dt; if (P.air > 0.16 && !a.pinned && P.from !== 'run' && P.goal === 1) { const y = a.velocity.y; clear(a); a.crouching = true; a.height = 1.25; a.velocity.y = y; events.emit('lie', { actor: a, phase: 'fell' }); return } } else P.air = 0
    if (P.goal === 0) { P.yaw += turnTo(P.yaw, a.yaw) * Math.min(1, dt * 5); return }
    if (P.s < 0.35 && P.busy) P.yaw += turnTo(P.yaw, a.yaw) * Math.min(1, dt * 8)
    const off = turnTo(P.yaw, a.yaw), want = P.go > 0.3 ? off : Math.abs(off) > LIE.free ? off - Math.sign(off) * LIE.free : 0, d = clamp(want, -LIE.turn * dt, LIE.turn * dt)
    was.copy(p); P.stuck = false
    if (Math.abs(d) > 1e-5 && !P.busy) { if (settle(p, P.yaw + d, 0.1)) { P.yaw += d; P.turned += Math.abs(d) } else { p.copy(was); P.stuck = true } }
    if (P.busy) { // the legs come down: out of the wall behind, but not with a jump
      if (P.s > 0.6) { P.stuck = !settle(p, P.yaw, 0.7); const x = p.x - was.x, z = p.z - was.z, l = Math.hypot(x, z), q = P.stuck ? 0 : Math.min(1, 3 * dt / Math.max(l, 1e-6)); p.x = was.x + x * q; p.z = was.z + z * q }
    } else if ((Math.abs(d) <= 1e-5 || P.stuck) && P.pace > 0.02 && !settle(p, P.yaw, 0.25)) { p.copy(was); p.x = x0; p.z = z0; a.velocity.x = a.velocity.z = 0 } // the legs caught: no further this way
    if (P.go > 0.5 && P.pull > 0.4 && Math.hypot(p.x - x0, p.z - z0) < P.pull * dt * 0.2) P.block = true
    const over = turnTo(P.yaw, a.yaw); if (Math.abs(over) > LIE.most) a.yaw = P.yaw + Math.sign(over) * LIE.most
    if (P.seen > 0) P.seen -= dt
    lay(a); P.hips = damp(P.hips, P.hips1, 16, dt); P.toes = damp(P.toes, P.toes1, 16, dt)
  }

  return { down, rise, pin, release, clear, room: (a, yaw = a.yaw) => room(a, yaw), move, after, eye: eyeOf }
}
/** The one set of rules of this game, whoever asks first. */
export const postureOfGame = (ctx) => (ctx.posture ||= createPosture(ctx))
