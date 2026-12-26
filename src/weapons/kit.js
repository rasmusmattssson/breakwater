import * as THREE from 'three'

// Small geometry kit for hard-surface parts. Everything is emitted straight into flat arrays,
// with rounded edges (smooth normals over a narrow chamfer) and per-vertex material values.
// Gun space: metres, +x right, +y up, -z towards the muzzle. "f" below means forward = -z.

const V2 = THREE.Vector2, V3 = THREE.Vector3
const _v = new V3(), _n = new V3(), _m3 = new THREE.Matrix3(), _w0 = new V3(), _wx = new V3(), _wy = new V3(), _wz = new V3()

/** Surface description. p = pattern number in the shader (see materials.js), w = how easily edges wear to bare metal. */
export const surf = (hex, r, m, w = 0.5, p = 0) => { const c = new THREE.Color(hex); return { c: [c.r, c.g, c.b], r, m, w, p } }

/**
 * Turns points [u, v, radius?] into nodes with rounded corners. Each node carries the incoming and outgoing
 * normal, the position inset by `bevel`, and whether the edge leaving it is a rounded corner.
 */
function trace(pts, closed, { fillet = 0, bevel = 0, crease = 0.45, lo = false, arc = 0.006 }) {
  const n = pts.length, out = []
  const dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l, l] }
  for (let i = 0; i < n; i++) {
    const P = pts[i], end = !closed && (i === 0 || i === n - 1)
    const d0 = end && i === 0 ? dir(P, pts[1]) : dir(pts[(i - 1 + n) % n], P)
    const d1 = end && i === n - 1 ? d0 : dir(P, pts[(i + 1) % n])
    const n0 = [d0[1], -d0[0]], n1 = [d1[1], -d1[0]]
    const cr = d0[0] * d1[1] - d0[1] * d1[0], dt = THREE.MathUtils.clamp(d0[0] * d1[0] + d0[1] * d1[1], -1, 1), th = Math.acos(dt)
    const k = bevel / Math.max(0.25, 1 + n0[0] * n1[0] + n0[1] * n1[1])
    const mi = [P[0] - (n0[0] + n1[0]) * k, P[1] - (n0[1] + n1[1]) * k]
    if (end || th < 1e-4) { out.push({ u: P[0], v: P[1], a: n0, b: end && i === 0 ? n1 : n1, iu: P[0] - n0[0] * bevel, iv: P[1] - n0[1] * bevel, e: 0 }); continue }
    if (th < crease) {
      const x = n0[0] + n1[0], y = n0[1] + n1[1], l = Math.hypot(x, y), s = [x / l, y / l]
      out.push({ u: P[0], v: P[1], a: s, b: s, iu: mi[0], iv: mi[1], e: 0 }); continue
    }
    let r = P[2] ?? fillet
    if (P[2] !== 0) r = Math.max(r, bevel)
    if (lo && r < 0.012) r = 0
    if (r <= 0) { out.push({ u: P[0], v: P[1], a: n0, b: n1, iu: mi[0], iv: mi[1], e: 0 }); continue }
    const tan = Math.tan(th / 2), t = Math.min(r * tan, 0.48 * d0[2], 0.48 * d1[2])
    r = t / tan
    const convex = cr > 0, s = convex ? -1 : 1
    const cx = P[0] - d0[0] * t + n0[0] * r * s, cy = P[1] - d0[1] * t + n0[1] * r * s
    const seg = lo ? Math.max(1, Math.round(th / 0.8)) : r < 0.0022 ? 1 : Math.max(2, Math.min(9, Math.ceil(th * Math.sqrt(r / arc) * 2.4)))
    const a0 = Math.atan2(n0[1], n0[0]); let da = Math.atan2(n1[1], n1[0]) - a0
    if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2
    const e = r < 0.0045 ? 1 : 0.35
    for (let j = 0; j <= seg; j++) {
      const q = a0 + da * j / seg, nn = [Math.cos(q), Math.sin(q)]
      const u = cx - nn[0] * r * s, v = cy - nn[1] * r * s
      const flip = convex && r < bevel - 1e-7
      out.push({ u, v, a: nn, b: nn, iu: flip ? mi[0] : u - nn[0] * bevel, iv: flip ? mi[1] : v - nn[1] * bevel, e: j < seg ? e : 0 })
    }
  }
  return out
}

const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1] } return s / 2 }

export class Kit {
  /** lo: low detail for guns seen in soldiers' hands. */
  constructor({ lo = false } = {}) {
    this.lo = lo
    this.P = []; this.N = []; this.C = []; this.M = []; this.E = []; this.I = []
    this.decals = []
    this.s = surf(0x333333, 0.5, 0.5)
    this.mtx = new THREE.Matrix4(); this.stack = []; this.warp = null
  }
  get tris() { return this.I.length / 3 }
  use(s) { this.s = s; return this }
  /** Runs fn with a moved and rotated frame. f is forward (so z = -f). */
  at(x, y, f, rx, ry, rz, fn) {
    this.stack.push(this.mtx.clone())
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); m.setPosition(x, y, -f)
    this.mtx.multiply(m); this.nm = null; fn(this); this.mtx = this.stack.pop(); this.nm = null; return this
  }
  scaled(x, y, z, fn) { this.stack.push(this.mtx.clone()); this.mtx.multiply(new THREE.Matrix4().makeScale(x, y, z)); this.nm = null; fn(this); this.mtx = this.stack.pop(); this.nm = null; return this }
  vert(x, y, z, nx, ny, nz, e) {
    _v.set(x, y, z); _n.set(nx, ny, nz)
    if (this.warp) {
      const h = 1e-4, w = this.warp
      w(_w0.set(x, y, z)); w(_wx.set(x + h, y, z)); w(_wy.set(x, y + h, z)); w(_wz.set(x, y, z + h))
      _wx.sub(_w0).divideScalar(h); _wy.sub(_w0).divideScalar(h); _wz.sub(_w0).divideScalar(h)
      _m3.set(_wx.x, _wy.x, _wz.x, _wx.y, _wy.y, _wz.y, _wx.z, _wy.z, _wz.z).invert().transpose()
      _n.applyMatrix3(_m3).normalize(); _v.copy(_w0)
    }
    if (!this.nm) { this.nm = new THREE.Matrix3().setFromMatrix4(this.mtx).invert().transpose(); this.neg = this.mtx.determinant() < 0 }
    _v.applyMatrix4(this.mtx); _n.applyMatrix3(this.nm).normalize()
    const s = this.s
    this.P.push(_v.x, _v.y, _v.z); this.N.push(_n.x, _n.y, _n.z); this.C.push(...s.c); this.M.push(s.r, s.m, s.w, s.p); this.E.push(e)
    return this.P.length / 3 - 1
  }
  tri(a, b, c) {
    const P = this.P, d = (i, j) => Math.abs(P[i * 3] - P[j * 3]) + Math.abs(P[i * 3 + 1] - P[j * 3 + 1]) + Math.abs(P[i * 3 + 2] - P[j * 3 + 2])
    if (d(a, b) < 1e-6 || d(b, c) < 1e-6 || d(a, c) < 1e-6) return
    if (this.neg) this.I.push(a, c, b); else this.I.push(a, b, c)
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d) }

  /**
   * Extrudes a closed outline. axis 'x': outline is the side view [f, y] and `depth` is the width.
   * axis 'z': outline is the front view [x, y], depth runs along f (at = forward position). axis 'y': outline is the top view [x, f].
   * at: centre position along the extrusion axis. Points may be [u, v, radius].
   */
  prism(pts, depth, { axis = 'x', at = 0, bevel = 0.0008, fillet, holes = [], bevelSeg = 1, crease, caps = 3, wear = 1 } = {}) {
    const lo = this.lo; if (lo && bevel < 0.006) bevel = 0
    if (lo) { bevelSeg = 1; holes = holes.filter((h) => Math.abs(area(h)) > 0.0009) }
    bevel = Math.min(bevel, depth * 0.49)
    fillet ??= bevel
    const put = axis === 'x' ? (u, v, d, nu, nv, nd, e) => this.vert(d, v, -u, nd, nv, -nu, e)
      : axis === 'z' ? (u, v, d, nu, nv, nd, e) => this.vert(u, v, -at * 2 + d, nu, nv, nd, e)
        : (u, v, d, nu, nv, nd, e) => this.vert(u, d, -v, nu, nd, -nv, e)
    const loops = [area(pts) < 0 ? [...pts].reverse() : pts, ...holes.map((h) => (area(h) > 0 ? [...h].reverse() : h))]
      .map((l) => trace(l, true, { fillet, bevel, lo, crease }))
    const h0 = at - depth / 2, h1 = at + depth / 2
    const rings = []
    for (let k = 0; k <= bevelSeg; k++) { const a = bevel > 0 ? k / bevelSeg * Math.PI / 2 : Math.PI / 2; rings.push([1 - Math.cos(a), Math.sin(a), Math.cos(a)]) }
    for (const L of loops) {
      const n = L.length
      for (let i = 0; i < n; i++) {
        const A = L[i], B = L[(i + 1) % n]
        if (Math.abs(A.u - B.u) + Math.abs(A.v - B.v) > 1e-7) {
          const e = A.e * wear
          this.quad(put(A.u, A.v, h0 + bevel, ...A.b, 0, e), put(B.u, B.v, h0 + bevel, ...B.a, 0, e), put(B.u, B.v, h1 - bevel, ...B.a, 0, e), put(A.u, A.v, h1 - bevel, ...A.b, 0, e))
        }
        if (bevel <= 0) continue
        for (let k = 0; k < bevelSeg; k++) {
          const [q0, s0, c0] = rings[k], [q1, s1, c1] = rings[k + 1], e = (bevel < 0.0045 ? 1 : 0.3) * wear
          const at4 = (N, nn, q, s, c, side) => put(N.u + (N.iu - N.u) * q, N.v + (N.iv - N.v) * q, side > 0 ? h1 - bevel + bevel * s : h0 + bevel - bevel * s, nn[0] * c, nn[1] * c, s * side, e)
          if (caps & 1) this.quad(at4(A, A.b, q0, s0, c0, 1), at4(B, B.a, q0, s0, c0, 1), at4(B, B.a, q1, s1, c1, 1), at4(A, A.b, q1, s1, c1, 1))
          if (caps & 2) this.quad(at4(B, B.a, q0, s0, c0, -1), at4(A, A.b, q0, s0, c0, -1), at4(A, A.b, q1, s1, c1, -1), at4(B, B.a, q1, s1, c1, -1))
        }
      }
    }
    // caps
    const clean = loops.map((L) => { const o = []; for (const q of L) { const p = new V2(q.iu, q.iv), l = o[o.length - 1]; if (!l || l.distanceToSquared(p) > 1e-12) o.push(p) } if (o.length > 1 && o[0].distanceToSquared(o[o.length - 1]) < 1e-12) o.pop(); return o })
    const faces = THREE.ShapeUtils.triangulateShape(clean[0], clean.slice(1)), all = clean.flat()
    for (const side of [1, -1]) {
      if (!(caps & (side > 0 ? 1 : 2))) continue
      const d = side > 0 ? h1 : h0, id = all.map((p) => put(p.x, p.y, d, 0, 0, side, 0))
      for (const [a, b, c] of faces) {
        const s = (all[b].x - all[a].x) * (all[c].y - all[a].y) - (all[c].x - all[a].x) * (all[b].y - all[a].y)
        if (Math.abs(s) < 1e-13) continue
        if (s > 0 === side > 0) this.tri(id[a], id[b], id[c]); else this.tri(id[a], id[c], id[b])
      }
    }
    return this
  }

  /** Box centred at x, y and forward position f. */
  box(x, y, f, w, h, l, bevel = 0.0008, opt = {}) {
    const a = w / 2, b = h / 2
    // extrude along the longest axis for the cleanest edges
    return this.prism([[f - l / 2, y - b], [f + l / 2, y - b], [f + l / 2, y + b], [f - l / 2, y + b]], a * 2, { at: x, bevel, ...opt })
  }

  /** Round part along f. pts: [f, radius, fillet?] from rear to front on the outside, then back to front on the inside of bores. */
  lathe(pts, { seg = 24, fillet = 0.0006, x = 0, y = 0, crease = 0.3, wear = 1, a0 = 0, a1 = Math.PI * 2 } = {}) {
    if (this.lo) seg = Math.max(5, Math.min(7, Math.round(seg / 4)))
    const L = trace(pts.map(([f, r, k]) => (k === undefined ? [r, f] : [r, f, k])), false, { fillet, lo: this.lo, crease })
    for (let i = 0; i < L.length - 1; i++) {
      const A = L[i], B = L[i + 1]
      if (Math.abs(A.u - B.u) + Math.abs(A.v - B.v) < 1e-7) continue
      const row = []
      for (let k = 0; k <= seg; k++) {
        const t = a0 + (a1 - a0) * k / seg, c = Math.cos(t), s = Math.sin(t)
        row.push([this.vert(x + c * A.u, y + s * A.u, -A.v, c * A.b[0], s * A.b[0], -A.b[1], A.e * wear), this.vert(x + c * B.u, y + s * B.u, -B.v, c * B.a[0], s * B.a[0], -B.a[1], A.e * wear)])
      }
      for (let k = 0; k < seg; k++) this.quad(row[k][0], row[k][1], row[k + 1][1], row[k + 1][0])
    }
    return this
  }
  /** Solid rod along f between f0 and f1. */
  rod(x, y, f0, f1, r, { seg = 16, bevel = 0.0006, r1 = r } = {}) { return this.lathe([[f0, 0], [f0, r, bevel], [f1, r1, bevel], [f1, 0]], { seg, x, y, fillet: bevel }) }
  /** Tube with a bore, along f. */
  tube(x, y, f0, f1, r, ri, { seg = 20, bevel = 0.0006, deep = 0 } = {}) {
    const back = deep ? Math.max(f0, f1 - deep) : f0
    return this.lathe([[f0, deep ? 0 : ri], [f0, r, bevel], [f1, r, bevel], [f1, ri, bevel * 0.6], [back, ri], ...(deep ? [[back, 0]] : [])], { seg, x, y, fillet: bevel })
  }
  /** Rod along x (pins, screws). */
  pin(x, y, f, r, len, { seg = 12, bevel = 0.0004 } = {}) { return this.at(x, y, f, 0, -Math.PI / 2, 0, () => this.rod(0, 0, -len / 2, len / 2, r, { seg, bevel })) }

  /** Screw head with a dark hex socket. dir: 'x' | '-x' | 'y' | '-y'. */
  screw(x, y, f, dir = 'x', r = 0.003, h = 0.0014) {
    if (this.lo) return this
    const rot = { x: [0, -Math.PI / 2, 0], '-x': [0, Math.PI / 2, 0], y: [Math.PI / 2, 0, 0], '-y': [-Math.PI / 2, 0, 0], f: [0, 0, 0], '-f': [0, Math.PI, 0] }[dir]
    return this.at(x, y, f, ...rot, () => {
      this.lathe([[-0.001, r], [h, r, 0.0005], [h, r * 0.56, 0.0002], [h * 0.25, r * 0.5]], { seg: 14 })
      const s = this.s; this.use(DARK)
      this.lathe([[h * 0.3, r * 0.54], [h * 0.3, 0]], { seg: 6 }); this.use(s)
    })
  }

  /** Accessory rail along f: a dovetail base with cross slots. up: which way the teeth point (rotation about f). */
  rail(f0, f1, x, y, { w = 0.0208, h = 0.0085, rot = 0, pitch = 0.01, skip = null } = {}) {
    return this.at(x, y, 0, 0, 0, rot, () => {
      const a = w / 2, b = w * 0.36
      if (this.lo) return this.box(0, h * 0.42, (f0 + f1) / 2, w, h * 0.84, f1 - f0, 0)
      this.prism([[-b, 0], [b, 0], [b, h * 0.42], [-b, h * 0.42]], f1 - f0, { axis: 'z', at: (f0 + f1) / 2, bevel: 0.0004 })
      const n = Math.floor((f1 - f0) / pitch), t = pitch * 0.52
      for (let i = 0; i < n; i++) {
        const f = f0 + (f1 - f0 - (n - 1) * pitch - t) / 2 + i * pitch + t / 2
        if (skip && f > skip[0] && f < skip[1]) continue
        this.prism([[-b, h * 0.3], [b, h * 0.3], [b, h * 0.42], [a, h * 0.66], [a, h * 0.78], [a * 0.82, h], [-a * 0.82, h], [-a, h * 0.78], [-a, h * 0.66], [-b, h * 0.42]], t, { axis: 'z', at: f, bevel: 0.0005, fillet: 0.0004 })
      }
    })
  }

  /** Round wire or bar bent along 3D points [x, y, f]. */
  wire(points, r, { seg = 8, samples = 24, flat = 1, closed = false, smooth = true } = {}) {
    const vs = points.map(([x, y, f]) => new V3(x, y, -f))
    const curve = smooth ? new THREE.CatmullRomCurve3(vs, closed, 'centripetal') : null
    const n = this.lo ? Math.max(3, Math.round(samples / 5)) : samples
    if (this.lo) seg = 4
    const P = curve ? curve.getPoints(n) : vs, m = P.length
    const T = P.map((p, i) => new V3().subVectors(P[Math.min(m - 1, i + 1)], P[Math.max(0, i - 1)]).normalize())
    let U = Math.abs(T[0].x) < 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0)
    const rows = []
    for (let i = 0; i < m; i++) {
      U = U.clone().addScaledVector(T[i], -U.dot(T[i])).normalize(); const W = new V3().crossVectors(T[i], U), row = []
      for (let k = 0; k <= seg; k++) {
        const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nx = U.clone().multiplyScalar(c).addScaledVector(W, s / flat).normalize()
        row.push(this.vert(P[i].x + (U.x * c + W.x * s * flat) * r, P[i].y + (U.y * c + W.y * s * flat) * r, P[i].z + (U.z * c + W.z * s * flat) * r, nx.x, nx.y, nx.z, 0.25))
      }
      rows.push(row)
    }
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < seg; k++) this.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k])
    return this
  }

  /** Stencilled marking: draw(ctx2d, w, h) paints white-on-clear in pixels; placed on a plane w x h metres facing `dir`. */
  decal(x, y, f, w, h, dir, draw, { rx = 0, ry = 0, rz = 0, mat } = {}) {
    if (this.lo) return this
    const rot = { x: Math.PI / 2, '-x': -Math.PI / 2 }[dir]
    const m = new THREE.Matrix4()
    if (dir === 'y') m.makeRotationX(-Math.PI / 2); else if (dir === 'back') m.identity(); else m.makeRotationY(rot)
    const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)); m.multiply(e); m.setPosition(x, y, -f)
    this.decals.push({ m: this.mtx.clone().multiply(m), w, h, draw, mat }); return this
  }

  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3))
    if (!this.lo) {
      g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.M, 4))
      g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.E, 1))
    }
    g.setIndex(this.P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1))
    g.computeBoundingSphere(); g.computeBoundingBox()
    return g
  }
}
export const DARK = surf(0x050505, 0.9, 0.1, 0, 0)

// outline helpers, all counter-clockwise
export const rect = (u0, v0, u1, v1, r) => [[u0, v0, r], [u1, v0, r], [u1, v1, r], [u0, v1, r]]
export const slot = (u0, u1, v, h) => rect(u0, v - h / 2, u1, v + h / 2, h / 2)
export const ngon = (u, v, r, n = 12, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [u + Math.cos(a) * r, v + Math.sin(a) * r, 0] })
/** Samples a smooth curve through points, for organic outlines. */
export const smooth = (pts, n = 6) => { const c = new THREE.SplineCurve(pts.map((p) => new V2(...p))); return c.getPoints((pts.length - 1) * n).map((p) => [p.x, p.y]) }
