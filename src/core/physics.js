import * as THREE from 'three'

// All solid geometry is oriented boxes. One list serves bullets, movement,
// line of sight, the nav grid and the minimap.
// A box can be bigger or simpler than the thing you see: a ramp under open steps, one block for a table. Bodies need that, bullets and looks do not.
// So a box may carry `hit`, which says what a bullet and a look meet there (src/world/hits.js has the words for it):
//   nothing given       the box itself, and it stops every bullet
//   { s, p }            the box itself, but bullets get through: s = skin, the cost of going through at all, p = cost for each metre of the way inside.
//                       Costs are centimetres of solid wood, the same unit as `pierce` of a gun. Without p it is a plate: the cost grows with a slanting way. m = the most it can cost, however flat the shot.
//   [ part, ... ]       other, tighter boxes in place of this one, in its own space: { at: [x,y,z], size: [w,h,d], rot?, hit?, surface?, bullets?, sight? }
//                       bullets / sight: false = that part does not stop them. An empty list = nothing there at all.

const CELL = 4
const STEP = 0.45          // ledges up to this height are walked over
const LOW = 0.28           // and crawled over, by a body lower than a metre
const _v = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3()
const _n = new THREE.Vector3(), _p = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0)
const HOLDS = 22           // what an assault rifle does not get through counts as real cover

/**
 * box({ center:[x,y,z], size:[w,h,d], rot:[rx,ry,rz], surface, blocksMove, blocksBullets, blocksSight, minimap, climb, hit })
 * surface: 'concrete' | 'metal' | 'wood' | 'dirt' | 'water' | 'glass' | 'sandbag'
 * climb: false means nobody pulls themselves up on this box or steps over it.
 * Worked out from these: blocksThrow (thrown things fly through glass, which breaks), holds (real cover: the bullets of an assault rifle stay in it).
 */
export function makeBox(o) {
  const center = new THREE.Vector3(...o.center)
  const half = new THREE.Vector3(...o.size).multiplyScalar(0.5)
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]), 'YXZ'))
  const inv = quat.clone().invert()
  const aabb = new THREE.Box3()
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z)
    aabb.expandByPoint(_v.applyQuaternion(quat).add(center))
  }
  const m = new THREE.Matrix4().makeRotationFromQuaternion(inv).elements, hit = o.hit || null
  const c = {
    center, half, quat, inv, aabb,
    surface: o.surface || 'concrete',
    blocksMove: o.blocksMove !== false,
    blocksBullets: o.blocksBullets !== false,
    blocksSight: o.blocksSight !== undefined ? o.blocksSight : o.blocksBullets !== false,
    minimap: o.minimap !== false,
    climb: o.climb !== false,
    data: o.data,
    hit,
    // for rays: turned or not, and the turn from the world into the box as nine plain numbers
    flat: Math.abs(m[1]) + Math.abs(m[2]) + Math.abs(m[4]) + Math.abs(m[6]) + Math.abs(m[8]) + Math.abs(m[9]) < 1e-9 && m[0] > 0 && m[5] > 0, m0: m[0], m1: m[1], m2: m[2], m4: m[4], m5: m[5], m6: m[6], m8: m[8], m9: m[9], m10: m[10],
    stops: true, skin: 0, per: 0, most: Infinity, thin: Math.min(half.x, half.y, half.z) * 2, holds: false, blocksThrow: true, parts: null, owner: null, reach: aabb,
    _stamp: 0,
  }
  c.owner = c; c.blocksThrow = c.blocksMove && c.surface !== 'glass'
  if (Array.isArray(hit)) {
    c.parts = hit.map((h) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(h.rot || [0, 0, 0]), 'YXZ')).premultiply(quat), e = new THREE.Euler().setFromQuaternion(q, 'YXZ')
      const p = makeBox({ center: _v.set(...h.at).applyQuaternion(quat).add(center).toArray(), size: h.size, rot: [e.x, e.y, e.z], surface: h.surface || c.surface, hit: h.hit, blocksMove: false, blocksBullets: c.blocksBullets && h.bullets !== false, blocksSight: c.blocksSight && h.sight !== false })
      p.owner = c; return p
    })
    c.reach = c.parts.reduce((b, p) => b.union(p.aabb), new THREE.Box3())
  } else if (hit) { c.stops = false; c.skin = hit.s; c.per = hit.p || 0; c.most = hit.m || Infinity }
  c.holds = c.blocksBullets && (c.stops || c.skin + c.per * 2 * Math.min(half.x, half.z) >= HOLDS)
  return c
}

export function createPhysics(colliders) {
  const grid = new Map()
  let stamp = 0
  const key = (x, z) => (x + 4096) * 8192 + (z + 4096)
  const cellOf = (v) => Math.floor(v / CELL)

  function add(c) {
    const a = c.parts?.length ? c.aabb.clone().union(c.reach) : c.aabb
    for (let x = cellOf(a.min.x); x <= cellOf(a.max.x); x++)
      for (let z = cellOf(a.min.z); z <= cellOf(a.max.z); z++) {
        const k = key(x, z)
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(c)
      }
  }
  colliders.forEach(add)

  // One ray at a time: where it starts and where it points. rayBox and rayAabb read these, and leave the face where it came in and went out.
  let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 0, out = 0, axisIn = -1, signIn = 1, axisOut = -1
  /** Distance to where the ray enters the box, or -1. Starting inside counts as a miss, so nothing gets stuck. Leaves the way out in `out`. */
  function rayBox(c, maxDist) {
    let x = ox - c.center.x, y = oy - c.center.y, z = oz - c.center.z, a = dx, b = dy, d = dz
    if (!c.flat) {
      const px = x, py = y
      x = c.m0 * px + c.m4 * py + c.m8 * z; y = c.m1 * px + c.m5 * py + c.m9 * z; z = c.m2 * px + c.m6 * py + c.m10 * z
      a = c.m0 * dx + c.m4 * dy + c.m8 * dz; b = c.m1 * dx + c.m5 * dy + c.m9 * dz; d = c.m2 * dx + c.m6 * dy + c.m10 * dz
    }
    const h = c.half; let t0 = 0, t1 = maxDist
    axisIn = axisOut = -1; out = 1e9
    for (let i = 0; i < 3; i++) {
      const o = i === 0 ? x : i === 1 ? y : z, v = i === 0 ? a : i === 1 ? b : d, w = i === 0 ? h.x : i === 1 ? h.y : h.z
      if (v < 1e-8 && v > -1e-8) { if (o < -w || o > w) return -1; continue }
      let near = (-w - o) / v, far = (w - o) / v, s = -1
      if (near > far) { const t = near; near = far; far = t; s = 1 }
      if (near > t0) { t0 = near; axisIn = i; signIn = s }
      if (far < out) { out = far; axisOut = i }
      if (far < t1) t1 = far
      if (t0 > t1) return -1
    }
    return axisIn < 0 ? -1 : t0
  }
  /** Does the ray come near the parts of this box at all? */
  function rayAabb(b, maxDist) {
    let t0 = 0, t1 = maxDist
    for (let i = 0; i < 3; i++) {
      const o = i === 0 ? ox : i === 1 ? oy : oz, v = i === 0 ? dx : i === 1 ? dy : dz, lo = i === 0 ? b.min.x : i === 1 ? b.min.y : b.min.z, hi = i === 0 ? b.max.x : i === 1 ? b.max.y : b.max.z
      if (v < 1e-8 && v > -1e-8) { if (o < lo || o > hi) return false; continue }
      let near = (lo - o) / v, far = (hi - o) / v; if (near > far) { const t = near; near = far; far = t }
      if (near > t0) t0 = near; if (far < t1) t1 = far
      if (t0 > t1) return false
    }
    return true
  }
  const face = (c, axis, sign, n) => n.set(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0).applyQuaternion(c.quat)

  // walking the grid along the ray
  let cx = 0, cz = 0, tx = 0, tz = 0, stepX = 1, stepZ = 1, perX = 0, perZ = 0
  function aim(origin, dir) {
    stamp++
    ox = origin.x; oy = origin.y; oz = origin.z; dx = dir.x; dy = dir.y; dz = dir.z
    cx = cellOf(ox); cz = cellOf(oz); stepX = dx > 0 ? 1 : -1; stepZ = dz > 0 ? 1 : -1
    perX = Math.abs(dx) > 1e-8 ? CELL / Math.abs(dx) : Infinity; perZ = Math.abs(dz) > 1e-8 ? CELL / Math.abs(dz) : Infinity
    tx = perX === Infinity ? Infinity : (dx > 0 ? (cx + 1) * CELL - ox : ox - cx * CELL) / Math.abs(dx)
    tz = perZ === Infinity ? Infinity : (dz > 0 ? (cz + 1) * CELL - oz : oz - cz * CELL) / Math.abs(dz)
  }
  function nextCell() { let t; if (tx < tz) { t = tx; tx += perX; cx += stepX } else { t = tz; tz += perZ; cz += stepZ } return t }
  const solid = (flag) => flag === 'blocksMove' || flag === 'blocksThrow' // bodies and thrown things meet the box itself, bullets and looks its parts

  let hitBox = null, hitAxis = 0, hitSign = 1
  /** Distance to the nearest thing, or -1. any: stop at the first one found, whichever it is. Leaves box and face in hitBox, hitAxis, hitSign. */
  function trace(origin, dir, maxDist, flag, any) {
    aim(origin, dir); hitBox = null
    const whole = solid(flag); let best = maxDist, t = 0
    for (let guard = 0; guard < 400 && t <= best; guard++) {
      const list = grid.get(key(cx, cz))
      if (list) for (let i = 0; i < list.length; i++) {
        const c = list[i]
        if (c._stamp === stamp) continue
        if (c.parts !== null && !whole) {
          c._stamp = stamp
          if (c.parts.length === 0 || !rayAabb(c.reach, best)) continue
          for (let k = 0; k < c.parts.length; k++) { const p = c.parts[k]; if (!p[flag]) continue; const h = rayBox(p, best); if (h >= 0 && h < best) { best = h; hitBox = p; hitAxis = axisIn; hitSign = signIn; if (any) return best } }
          continue
        }
        if (!c[flag]) continue
        c._stamp = stamp
        const h = rayBox(c, best)
        if (h >= 0 && h < best) { best = h; hitBox = c; hitAxis = axisIn; hitSign = signIn; if (any) return best }
      }
      t = nextCell()
      if (t === Infinity) break
    }
    return hitBox ? best : -1
  }

  /** Nearest hit against the level, or null. flag: 'blocksBullets' | 'blocksSight' | 'blocksMove' | 'blocksThrow' | 'holds' (real cover) */
  function raycast(origin, dir, maxDist = 200, flag = 'blocksBullets') {
    const distance = trace(origin, dir, maxDist, flag, false)
    if (distance < 0) return null
    return { distance, point: new THREE.Vector3().copy(origin).addScaledVector(dir, distance), normal: face(hitBox, hitAxis, hitSign, new THREE.Vector3()), surface: hitBox.surface, collider: hitBox.owner, box: hitBox }
  }

  const _l = new THREE.Vector3()
  function lineClear(a, b, flag = 'blocksSight') {
    const len = _l.subVectors(b, a).length()
    if (len < 1e-4) return true
    return trace(a, _l.divideScalar(len), len - 0.02, flag, true) < 0
  }

  // --- bullets go through things ---
  const layers = [], way = { n: 0, end: 0, box: null, normal: new THREE.Vector3(), layers, keep: 1, spent: 0 }
  /**
   * The way of a bullet that gets through `power` centimetres of solid wood. Returns one shared object, true until the next call:
   *   end, box, normal   where it stops for good and in what (box null: it flew maxDist)
   *   layers[0..n-1]     what it went through before that, in order: { from, to, box, keep, axis, sign, axisOut }; keep = share of the damage left after it
   */
  function bullet(origin, dir, maxDist, power) {
    aim(origin, dir); way.n = 0; way.box = null; way.keep = 1; way.spent = 0
    let best = maxDist, t = 0, n = 0, axis = 0, sign = 1
    const look = (c) => {
      const h = rayBox(c, best); if (h < 0 || h >= best) return
      if (c.stops) { best = h; way.box = c; axis = axisIn; sign = signIn; return }
      const l = layers[n] ||= { from: 0, to: 0, box: null, keep: 1, axis: 0, sign: 1, axisOut: 0 }; n++
      l.from = h; l.to = out; l.box = c; l.axis = axisIn; l.sign = signIn; l.axisOut = axisOut
    }
    for (let guard = 0; guard < 400 && t <= best; guard++) {
      const list = grid.get(key(cx, cz))
      if (list) for (let i = 0; i < list.length; i++) {
        const c = list[i]; if (c._stamp === stamp) continue; c._stamp = stamp
        if (c.parts !== null) { if (c.parts.length && rayAabb(c.reach, best)) for (let k = 0; k < c.parts.length; k++) if (c.parts[k].blocksBullets) look(c.parts[k]) } else if (c.blocksBullets) look(c)
      }
      t = nextCell()
      if (t === Infinity) break
    }
    for (let i = 1; i < n; i++) { const l = layers[i]; let k = i - 1; while (k >= 0 && layers[k].from > l.from) { layers[k + 1] = layers[k]; k-- } layers[k + 1] = l }
    let things = 0, last = null, till = 0
    for (let i = 0; i < n; i++) {
      const l = layers[i], c = l.box; if (l.from >= best) break
      // parts of one thing that lie in each other count once
      const same = last === c.owner && l.from <= till + 0.01, path = Math.max(0, Math.min(l.to, best) - (same ? Math.max(till, l.from) : l.from))
      const cost = c.per ? (same ? 0 : c.skin) + c.per * path : Math.min(c.most, c.skin * Math.max(1, (l.to - l.from) / c.thin))
      if (c.skin > 1 && !same) things++
      if (way.spent + cost > power || things > 4) { best = l.from; way.box = c; axis = l.axis; sign = l.sign; break }
      way.spent += cost; l.keep = way.keep = (1 - 0.7 * way.spent / power) * Math.pow(0.94, things)
      last = c.owner; till = Math.max(same ? till : 0, l.to); way.n = i + 1
    }
    way.end = best; if (way.box) face(way.box, axis, sign, way.normal)
    return way
  }
  /** Outward side of the face where a bullet left a layer (goes into v). */
  const exitFace = (l, dir, v) => { face(l.box, l.axisOut, 1, v); return v.dot(dir) < 0 ? v.negate() : v }
  const entryFace = (l, v) => face(l.box, l.axis, l.sign, v)

  /** Highest walkable ground under (x,z), looking down from `fromY`. */
  function groundAt(x, z, fromY, maxDrop = 100) {
    _p.set(x, fromY, z)
    const h = raycast(_p, _down, maxDrop, 'blocksMove')
    return h && h.normal.y > 0.6 ? { y: h.point.y, normal: h.normal, surface: h.surface } : null
  }

  /** Push a sphere out of the level. Returns true if it touched anything; adds the push to `center`. */
  function resolveSphere(center, r, vel) {
    if (!(Math.abs(center.x) < 1e4 && Math.abs(center.z) < 1e4)) return false // far outside the world, or not a number: the loop below would never end
    let touched = false
    const x0 = cellOf(center.x - r), x1 = cellOf(center.x + r), z0 = cellOf(center.z - r), z1 = cellOf(center.z + r)
    stamp++
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const list = grid.get(key(x, z))
      if (!list) continue
      for (const c of list) {
        if (c._stamp === stamp || !(r < 0.1 ? c.blocksThrow : c.blocksMove)) continue
        c._stamp = stamp
        _o.copy(center).sub(c.center).applyQuaternion(c.inv)
        const qx = THREE.MathUtils.clamp(_o.x, -c.half.x, c.half.x)
        const qy = THREE.MathUtils.clamp(_o.y, -c.half.y, c.half.y)
        const qz = THREE.MathUtils.clamp(_o.z, -c.half.z, c.half.z)
        _n.set(_o.x - qx, _o.y - qy, _o.z - qz)
        let d2 = _n.lengthSq(), depth
        if (d2 > r * r) continue
        if (d2 > 1e-10) { const d = Math.sqrt(d2); _n.divideScalar(d); depth = r - d }
        else { // centre is inside: leave by the nearest face
          const ex = c.half.x - Math.abs(_o.x), ey = c.half.y - Math.abs(_o.y), ez = c.half.z - Math.abs(_o.z)
          if (ex <= ey && ex <= ez) { _n.set(Math.sign(_o.x) || 1, 0, 0); depth = ex + r }
          else if (ez <= ey) { _n.set(0, 0, Math.sign(_o.z) || 1); depth = ez + r }
          else { _n.set(0, Math.sign(_o.y) || 1, 0); depth = ey + r }
        }
        _n.applyQuaternion(c.quat)
        center.addScaledVector(_n, depth)
        if (vel) { const vn = vel.dot(_n); if (vn < 0) vel.addScaledVector(_n, -vn) }
        touched = true
      }
    }
    return touched
  }

  /** True if a standing (or crouched) body fits at feet position p. */
  function bodyFits(p, height = 1.8, r = 0.35) {
    for (let y = STEP + r; ; y += r * 1.5) {
      const yy = Math.min(y, height - r)
      _p.set(p.x, p.y + yy, p.z)
      if (resolveSphere(_p, r - 0.02)) return false
      if (yy >= height - r) return true
    }
  }

  const _s = new THREE.Vector3()
  /**
   * Move a body { position (feet), velocity, radius, height, grounded } with sliding,
   * step-up and ground snap. Gravity is applied here.
   */
  function moveBody(b, dt, gravity = 15) {
    const wasGrounded = b.grounded, step = b.height < 1 ? LOW : STEP, wide = Math.min(b.radius, (b.height - step) / 2)
    const speed = b.velocity.length() * dt
    const n = Math.max(1, Math.ceil(speed / (b.radius * 0.6)))
    const h = dt / n
    b.hitWall = false
    for (let i = 0; i < n; i++) {
      if (!b.grounded) b.velocity.y -= gravity * h
      b.position.addScaledVector(b.velocity, h)
      for (let pass = 0; pass < 2; pass++) {
        const lo = step + wide, hi = Math.max(lo, b.height - wide)
        for (const y of [lo, (lo + hi) / 2, hi]) {
          _s.set(b.position.x, b.position.y + y, b.position.z)
          const ox = _s.x, oy = _s.y, oz = _s.z
          if (resolveSphere(_s, wide, b.velocity)) {
            b.hitWall = true
            b.position.x += _s.x - ox; b.position.z += _s.z - oz
            const up = _s.y - oy
            if (up < 0 || !wasGrounded) b.position.y += up
          }
        }
      }
      // ground: highest of five probes under the feet
      let g = null
      const k = wide * 0.6
      for (const [px, pz] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]]) {
        const q = groundAt(b.position.x + px, b.position.z + pz, b.position.y + step + 0.05, step + 0.6)
        if (q && (!g || q.y > g.y)) g = q
      }
      const snap = b.grounded ? 0.35 : 0.02
      if (g && b.velocity.y <= 0.01 && b.position.y <= g.y + snap) {
        if (!b.grounded) b.landSpeed = -b.velocity.y
        b.position.y = g.y; b.velocity.y = 0; b.grounded = true; b.groundSurface = g.surface; b.groundNormal = g.normal
      } else b.grounded = false
    }
    b.landed = b.grounded && !wasGrounded
  }

  return { colliders, add: (c) => { colliders.push(c); add(c) }, raycast, lineClear, bullet, entryFace, exitFace, groundAt, resolveSphere, bodyFits, moveBody, STEP }
}

// --- actor hit volumes -------------------------------------------------------

/** Ray vs capsule (a,b,r). Returns distance or -1. */
function rayCapsule(o, d, a, b, r) {
  const ba = new THREE.Vector3().subVectors(b, a), oa = new THREE.Vector3().subVectors(o, a)
  const baba = ba.dot(ba), bard = ba.dot(d), baoa = ba.dot(oa), rdoa = d.dot(oa), oaoa = oa.dot(oa)
  const A = baba - bard * bard
  let B = baba * rdoa - baoa * bard, C = baba * oaoa - baoa * baoa - r * r * baba
  let H = B * B - A * C
  if (H >= 0 && A > 1e-9) {
    const t = (-B - Math.sqrt(H)) / A, y = baoa + t * bard
    if (y > 0 && y < baba) return t
  }
  const oc = (baoa + (A > 1e-9 ? (-B - Math.sqrt(Math.max(H, 0))) / A : 0) * bard) <= 0 ? oa : new THREE.Vector3().subVectors(o, b)
  B = d.dot(oc); C = oc.dot(oc) - r * r; H = B * B - C
  return H > 0 ? -B - Math.sqrt(H) : -1
}

/** Ice: how fast the feet get their way, instead of 13 to 16 on firm ground. Players and bots alike. */
export const ICE = { go: 1.9, stop: 0.75 }

// Hit volumes in metres above the feet, [bottom, top, radius]. Soldier models must match these.
export const HITBOX = {
  stand: { head: [1.62, 1.68, 0.15], torso: [1.0, 1.36, 0.25], legs: [0.18, 0.86, 0.2] },
  crouch: { head: [1.08, 1.14, 0.15], torso: [0.6, 0.86, 0.27], legs: [0.2, 0.45, 0.28] },
  hang: { head: [1.48, 1.54, 0.15], torso: [0.88, 1.22, 0.25], legs: [0.12, 0.72, 0.2] }, // under a zipline, arms stretched
  lie: {}, // nothing upright: see `more` below
}
/**
 * One body for each kind of actor (actor.kind, nothing = a soldier) and in it one entry for each posture: height for walking, eye = how high it looks and fires from,
 * hit = upright capsules at the feet, more = capsules that turn with the body, from one point to another: [part, x, y, z, x, y, z, radius], x to its right, z behind it.
 * ground: true = these follow the ground under a lying body. A new posture is a new entry here and a line in postureOf.
 */
export const BODY = {
  soldier: { radius: 0.35, stand: { height: 1.8, eye: 1.64, hit: HITBOX.stand }, crouch: { height: 1.25, eye: 1.09, hit: HITBOX.crouch }, hang: { height: 1.8, eye: 1.64, hit: HITBOX.hang },
    // along the ground behind the eyes, turned with the body (prone.yaw) and following the slope under it
    lie: { height: 0.7, eye: 0.37, ground: true, hit: HITBOX.lie, more: [['head', 0, 0.35, 0.09, 0, 0.42, 0.06, 0.145],
      ['torso', -0.09, 0.20, 0.23, -0.06, 0.135, 0.60, 0.15], ['torso', 0.09, 0.20, 0.23, 0.06, 0.135, 0.60, 0.15]],
      legs: [-0.10, 0.11, 0.66, -0.29, 0.085, 1.06, -0.24, 0.07, 1.47, 0.10, 0.11, 0.66, 0.33, 0.085, 1.01, 0.25, 0.07, 1.42], thigh: 0.105, shin: 0.085 } }, // hip, knee and ankle, left then right. Where a soldier is drawn, his own joints count (prone.legs)
  // the ways through the ship are 2.25 m high: a taller one never gets in (tools/kinds/reach.mjs)
  nutcracker: { radius: 0.45, stand: { height: 2.22, eye: 1.66, hit: { head: [1.68, 1.98, 0.17], torso: [1.02, 1.38, 0.31], legs: [0.2, 0.86, 0.24] },
    more: [['key', -0.10, 1.3, 0.42, 0.10, 1.3, 0.42, 0.13], ['torso', -0.38, 1.44, 0, -0.38, 1.12, -0.02, 0.1], ['torso', 0.38, 1.44, 0, 0.38, 1.12, -0.02, 0.1]] } },
}
export const bodyOf = (a) => BODY[a.kind] || BODY.soldier
export const postureOf = (a) => (a.climb?.kind === 'zip' ? 'hang' : a.lying ? (a.lieT > 0.62 ? 'lie' : a.lieT > 0.22 || (a.prone.goal ? a.prone.from : a.prone.to) === 'crouch' ? 'crouch' : 'stand') : a.crouching ? 'crouch' : 'stand')
const PARTS = ['head', 'torso', 'legs']
/** Ground under a lying body, z metres behind the eyes, counted from the feet of the actor. */
export const floorAlong = (P, z) => (z <= 0 ? 0 : z < 0.7 ? P.hips * z / 0.7 : P.hips + (P.toes - P.hips) * (z - 0.7) / 0.72)

/** The middle of an actor's body, as a blast or a knife at p meets it. Whoever lies is as long as he is tall: the nearest place along the back counts, not the head. */
export function bodyPoint(a, p, out) {
  const o = a.position; if (!a.lying || a.lieT <= 0.62) return out.set(o.x, o.y + (a.crouching || a.lying && a.lieT > 0.22 ? 0.6 : 1), o.z)
  const sin = Math.sin(a.prone.yaw), cos = Math.cos(a.prone.yaw), z = THREE.MathUtils.clamp((p.x - o.x) * sin + (p.z - o.z) * cos, 0.1, 1.3)
  return out.set(o.x + sin * z, o.y + floorAlong(a.prone, z) + 0.2, o.z + cos * z)
}

/** Whoever is down on the ground, not only on the way there. */
export const isLow = (a) => a.lying && a.lieT > 0.62
/** A place on a lying body: z metres behind the eyes, h above the ground under it. Head: 0.09, 0.37. Back: 0.4, 0.2. */
export function onBack(a, z, h, out) { const P = a.prone, o = a.position; return out.set(o.x + Math.sin(P.yaw) * z, o.y + floorAlong(P, z) + h, o.z + Math.cos(P.yaw) * z) }

/** Nearest living actor hit by the ray: { actor, part, distance, point } or null. */
export function raycastActors(actors, origin, dir, maxDist, ignore) {
  let best = null
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  for (const actor of actors) {
    if (!actor.alive || actor === ignore) continue
    _v.copy(actor.position).sub(origin)
    const along = _v.dot(dir)
    if (along < -2 || along > maxDist + 2 || _v.lengthSq() - along * along > 9) continue
    const body = bodyOf(actor), pose = body[postureOf(actor)] || body.stand
    for (const part of PARTS) {
      if (!pose.hit[part]) continue
      const [lo, hi, r] = pose.hit[part]
      a.copy(actor.position).y += lo; b.copy(actor.position).y += hi
      const t = rayCapsule(origin, dir, a, b, r)
      if (t > 0 && t < maxDist && (!best || t < best.distance)) best = { actor, part, distance: t }
    }
    if (pose.more) for (const [part, x0, y0, z0, x1, y1, z1, r] of pose.more) { // these turn with the body
      const yaw = pose.ground ? actor.prone.yaw : actor.yaw, sin = Math.sin(yaw), cos = Math.cos(yaw), p = actor.position
      a.set(p.x + cos * x0 + sin * z0, p.y + y0, p.z - sin * x0 + cos * z0); b.set(p.x + cos * x1 + sin * z1, p.y + y1, p.z - sin * x1 + cos * z1)
      if (pose.ground) { a.y += floorAlong(actor.prone, z0); b.y += floorAlong(actor.prone, z1) }
      const t = rayCapsule(origin, dir, a, b, r)
      if (t > 0 && t < maxDist && (!best || t < best.distance)) best = { actor, part, distance: t }
    }
    if (pose.legs) { // thigh and shin of whoever lies: a knee drawn out to the side is there to be hit
      const P = actor.prone, own = P.seen > 0, J = own ? P.legs : pose.legs, sin = Math.sin(P.yaw), cos = Math.cos(P.yaw), p = actor.position
      for (let j = 0; j < 4; j++) {
        const i = (j >> 1) * 9 + (j & 1) * 3, at = (o, i) => o.set(p.x + cos * J[i] + sin * J[i + 2], p.y + J[i + 1] + (own ? 0 : floorAlong(P, J[i + 2])), p.z - sin * J[i] + cos * J[i + 2]), t = rayCapsule(origin, dir, at(a, i), at(b, i + 3), j & 1 ? pose.shin : pose.thigh)
        if (t > 0 && t < maxDist && (!best || t < best.distance)) best = { actor, part: 'legs', distance: t }
      }
    }
  }
  if (best) best.point = new THREE.Vector3().copy(origin).addScaledVector(dir, best.distance)
  return best
}
