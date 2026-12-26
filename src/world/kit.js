import * as THREE from 'three'
import { makeBox } from '../core/physics.js'
import { Builder, L } from './geo.js'

// The construction kit: one place that turns "a crate here" into both the solid
// collider and the visible geometry, so what you see is always what you hit.

// Lamps were made for dark asphalt under an evening sun. On snow at night they need far less, and a warmer colour.
const SHINE = 0.42, WARMTH = [1, 0.92, 0.72]

export function createKit(rng) {
  const colliders = [], containers = [], lamps = [], glows = [], covers = [], piles = [], woods = [], hooks = { ladders: [], ziplines: [], zones: [], drops: [], shipGuns: null } // covers: { at, size, yaw } roofs without a collider that keep snow off
  const g = { solid: new Builder(), detail: new Builder(), shadow: new Builder(), far: new Builder() } // solid: big shapes; detail: small parts; shadow: simple shapes that only cast
  const frame = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), e = new THREE.Euler()
  let yawNow = 0
  const K = {
    colliders, containers, lamps, glows, covers, piles, woods, hooks, g, rng, L,
    yaw: () => yawNow,
    world: (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(frame),
    /** Lamp: lights the surroundings (baked) and gets a soft halo. power is light at 1 m; down = 1 shines downwards only. */
    lamp(x, y, z, color, power, { down = 1, halo = 1, size = 1 } = {}) {
      const p = K.world(x, y, z); if (power) lamps.push({ pos: p.toArray(), power: color.map((c, i) => c * power * SHINE * (color[0] > color[2] ? WARMTH[i] : 1)), down })
      if (halo) glows.push({ pos: p.toArray(), color: color.map((c) => c * halo), size })
    },
    /** Work in the local space of an object standing at x,y,z and turned by yaw. */
    at(x, y, z, yaw, fn) {
      const keep = frame.clone(), ky = yawNow
      frame.multiply(new THREE.Matrix4().compose(v.set(x, y, z), q.setFromEuler(e.set(0, yaw, 0, 'YXZ')), one)); yawNow += yaw
      g.solid.at(x, y, z, yaw, () => g.detail.at(x, y, z, yaw, () => g.shadow.at(x, y, z, yaw, () => fn(g.solid, g.detail, g.shadow))))
      frame.copy(keep); yawNow = ky
    },
    /** Solid box in local space. o: surf, rot (local pitch/roll), the collider flags, and hit: what a bullet meets there (hits.js; nothing given = it stops everything). */
    col(cx, cy, cz, w, h, d, surf = 'metal', o = {}) {
      v.set(cx, cy, cz).applyMatrix4(frame)
      const c = makeBox({ ...o, center: [v.x, v.y, v.z], size: [w, h, d], rot: [o.pitch || 0, yawNow + (o.yaw || 0), o.roll || 0], surface: surf })
      colliders.push(c); return c
    },
    /** Wall you cannot see or shoot: keeps players in. */
    ghost: (cx, cy, cz, w, h, d, o = {}) => K.col(cx, cy, cz, w, h, d, 'metal', { blocksBullets: false, blocksSight: false, minimap: false, ...o }),
    /** Railing or fence: stops bodies, not bullets. */
    rail: (cx, cy, cz, w, h, d, o = {}) => K.col(cx, cy, cz, w, h, d, 'metal', { blocksBullets: false, blocksSight: false, minimap: false, ...o }),
    /**
     * Sloped floor whose top runs from a (low) to b (high), `width` wide. hit: what bullets and looks meet, or a function that makes the parts from
     * on.level(t, u, dy, w, h, d, hit): a level box at t of the run and u of the rise, dy above that; on.along(dy, side, w, h, hit): a beam along the slope.
     */
    ramp(a, b, width, thick = 0.2, surf = 'metal', hit = null) {
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], run = Math.hypot(dx, dz), len = Math.hypot(run, dy), ang = Math.atan2(dy, run), yaw = Math.atan2(dx, dz)
      const co = Math.cos(ang), si = Math.sin(ang), on = {
        level: (t, u, dyy, w, h, d, hit, x = 0) => { const z = t * run - run / 2 - si * thick / 2, y = u * dy + dyy - dy / 2 + co * thick / 2; return { at: [x, y * co - z * si, y * si + z * co], size: [w, h, d], rot: [ang, 0, 0], hit } },
        along: (dyy, x, w, h, hit) => ({ at: [x, thick / 2 + dyy, 0], size: [w, h, len], hit }),
      }
      const nx = -Math.sin(ang) * Math.sin(yaw), ny = Math.cos(ang), nz = -Math.sin(ang) * Math.cos(yaw)
      return K.col((a[0] + b[0]) / 2 - nx * thick / 2, (a[1] + b[1]) / 2 - ny * thick / 2, (a[2] + b[2]) / 2 - nz * thick / 2, width, thick, len, surf, { pitch: -ang, yaw, minimap: false, hit: typeof hit === 'function' ? hit(on) : hit })
    },
    /** Straight wall along x or z with openings [{ from, to, y0, y1 }]; calls piece() for every solid part. hit: a rule, or (lo, hi, width, height) => rule for each part. */
    wall({ axis, at, from, to, y0 = 0, h, t, openings = [], surf = 'metal', piece, minimap = true, hit = null }) {
      const cuts = [...new Set([from, to, ...openings.flatMap((o) => [o.from, o.to])])].sort((a, b) => a - b)
      const put = (a, b, lo, hi, low) => {
        if (b - a < 0.01 || hi - lo < 0.01) return
        const c = axis === 'x' ? [(a + b) / 2, (lo + hi) / 2, at, b - a, hi - lo, t] : [at, (lo + hi) / 2, (a + b) / 2, t, hi - lo, b - a]
        K.col(...c, surf, { minimap: minimap && low, hit: typeof hit === 'function' ? hit(lo, hi, c[3], c[5]) : hit }); piece?.(a, b, lo, hi)
      }
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, os = openings.filter((o) => o.from <= m && o.to >= m).sort((p, r) => p.y0 - r.y0)
        let y = y0
        for (const o of os) { put(a, b, y, o.y0, y === y0); y = o.y1 }
        put(a, b, y, y0 + h, y === y0)
      }
    },
  }
  return K
}
