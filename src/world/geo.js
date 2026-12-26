import * as THREE from 'three'

// Collects geometry for the whole map into a few merged meshes. Every vertex carries
// what the surface shader needs, so hundreds of props share one material and one draw call.
//   color  tint            surf  layer, roughness offset, metalness, rust amount
//          wrap: the rust slot holds the pattern (see surface.js); fir: needles cut out of a picture; sign: the metal slot lets it glow
//   edge   distance to the four edges of its face in metres, for worn edges and grime

// 13 and up come from Blender (blender/port_surfaces.py). Their neutral colour is NEUTRAL: painted (rust: how worn), boards, plate (painted steel;
// seam 1 = welded plates, 2 = riveted; rust: how rusty), cast concrete, rock (needs no uv), litter, ballast, bark (along v), end (the sawn end of a log, see `disc`)
export const L = { paint: 0, rust: 1, metal: 2, concrete: 3, wood: 4, rubber: 5, cloth: 6, clad: 7, card: 8, glow: 9, sign: 10, wrap: 11, fir: 12, painted: 13, boards: 14, plate: 15, cast: 16, rock: 17, litter: 18, ballast: 19, bark: 20, end: 21 }
export const NEUTRAL = 0xbcbcbc
const FAR = 9

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _nm = new THREE.Matrix3(), _m = new THREE.Matrix4()

export class Builder {
  constructor() { this.small = []; this.lods = []; this.mark = 0; this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.e = []; this.i = []; this.m = new THREE.Matrix4(); this.stack = []; this.off = [0, 0] }
  get count() { return this.p.length / 3 }
  push(m) { this.stack.push(this.m.clone()); this.m.multiply(m) }
  pop() { this.m.copy(this.stack.pop()) }
  /** Run fn with the origin moved to x,y,z and turned by the given angles. */
  at(x, y, z, yaw, fn, pitch = 0, roll = 0) {
    this.push(_m.compose(_v.set(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1)))
    // a different patch of the texture for every object, so nothing repeats
    const o = this.off; this.off = [((x * 7.13 + z * 3.7) % 5 + 5) % 5, ((z * 5.31 + y * 2.9) % 5 + 5) % 5]
    fn(this); this.pop(); this.off = o
  }
  style(o) { return { layer: o.layer ?? L.paint, color: o.color ?? 0x888888, rough: o.rough ?? 0, metal: o.seam ?? o.metal ?? 0, rust: o.rust ?? 0.3, uv: o.uv ?? 1, glow: o.glow ?? 0 } }
  vert(x, y, z, nx, ny, nz, u, v, st, e0 = FAR, e1 = FAR, e2 = FAR, e3 = FAR) {
    _v.set(x, y, z).applyMatrix4(this.m); this.p.push(_v.x, _v.y, _v.z)
    _n.set(nx, ny, nz).applyMatrix3(_nm.setFromMatrix4(this.m)).normalize(); this.n.push(_n.x, _n.y, _n.z)
    this.u.push(u, v); this.c.push(st._r, st._g, st._b); this.s.push(st.layer, st.rough, st.layer === L.glow ? st.glow : st.metal, st.rust); this.e.push(e0, e1, e2, e3)
    return this.count - 1
  }
  tint(st) { if (st._k !== st.color) { _c.set(st.color); st._r = _c.r; st._g = _c.g; st._b = _c.b; st._k = st.color } return st }
  tri(a, b, c) { this.i.push(a, b, c) }
  quadI(a, b, c, d) { this.i.push(a, b, c, a, c, d) }

  /** Notes how small the part is that begins at vertex `from`: parts() hides it when it would be a speck. */
  sized(from) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], P = this.p; for (let i = from * 3; i < P.length; i += 3) for (let k = 0; k < 3; k++) { const v = P[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v }
    const d = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]].sort((a, b) => b - a), m = Math.sqrt(d[0] * Math.max(d[1], 1e-3)); while (this.small.length < from) this.small.push(this.mark || FAR); while (this.small.length < this.count) this.small.push(this.mark || m); return this
  }
  /** One thing in two versions: fine(b) up to `near` metres away, coarse(b) further off, in shadows and in reflections. Leave coarse out and it is only there close by. */
  lod(near, fine, coarse, size = 1.5) {
    if (this.mark) { fine(this); return this } // inside another one: its own versions count
    _v.set(0, 0, 0).applyMatrix4(this.m); const id = this.lods.push({ at: _v.toArray(), near, size }) - 1
    for (const [fn, k] of [[fine, 1], [coarse, 2]]) { if (!fn) continue; while (this.small.length < this.count) this.small.push(FAR); this.mark = -(id * 2 + k); fn(this); while (this.small.length < this.count) this.small.push(this.mark); this.mark = 0 }
    return this
  }
  /** Round flat plate with the picture of a sawn log on it (L.end), facing local +y. */
  disc(cx, cy, cz, r, seg, o = {}, wob = null) {
    const st = this.tint(this.style({ layer: L.end, ...o })), first = this.count; this.vert(cx, cy, cz, 0, 1, 0, 0.5, 0.5, st); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, k = r * (wob ? wob(a) : 1); this.vert(cx + Math.cos(a) * k, cy, cz + Math.sin(a) * k, 0, 1, 0, 0.5 + Math.cos(a) * 0.452, 0.5 + Math.sin(a) * 0.452, st) }
    for (let i = 0; i < seg; i++) this.tri(first, first + i + 2, first + i + 1); return this.sized(first)
  }
  /** Box with bevelled edges. The bevel shares the face normals, which gives soft lit edges for almost no triangles. */
  box(cx, cy, cz, w, h, d, o = {}) {
    const first = this.count
    const st = this.tint(this.style(o)), b = Math.min(o.bevel ?? 0.015, w * 0.45, h * 0.45, d * 0.45), k = st.uv
    const X = w / 2, Y = h / 2, Z = d / 2, skip = o.skip || '', long = o.grain
    const id = {}
    // faces: axis, sign, u axis, v axis
    const F = [['x', 1, [0, 0, -1], [0, 1, 0], d, h], ['x', -1, [0, 0, 1], [0, 1, 0], d, h], ['y', 1, [1, 0, 0], [0, 0, -1], w, d], ['y', -1, [1, 0, 0], [0, 0, 1], w, d], ['z', 1, [1, 0, 0], [0, 1, 0], w, h], ['z', -1, [-1, 0, 0], [0, 1, 0], w, h]]
    const [ox, oy] = this.off
    for (const [ax, sg, U, V, fu, fv] of F) {
      const name = (sg > 0 ? '+' : '-') + ax
      const N = [ax === 'x' ? sg : 0, ax === 'y' ? sg : 0, ax === 'z' ? sg : 0]
      const half = [X, Y, Z], q = []
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const px = N[0] * X + U[0] * su * (fu / 2 - b) + V[0] * sv * (fv / 2 - b)
        const py = N[1] * Y + U[1] * su * (fu / 2 - b) + V[1] * sv * (fv / 2 - b)
        const pz = N[2] * Z + U[2] * su * (fu / 2 - b) + V[2] * sv * (fv / 2 - b)
        let u = (su * 0.5 + 0.5) * fu * k + ox + cx * 0.37, v = (sv * 0.5 + 0.5) * fv * k + oy + cz * 0.31
        const swap = typeof long === 'string' ? V[long === 'x' ? 0 : long === 'y' ? 1 : 2] !== 0 : long ? (fv > fu) : false // grain: true = along the longer side of each face, or 'x', 'y', 'z'
        if (swap) { const t = u; u = v; v = t }
        const eu = (su * 0.5 + 0.5) * fu, ev = (sv * 0.5 + 0.5) * fv
        const i = this.vert(cx + px, cy + py, cz + pz, N[0], N[1], N[2], u, v, st, eu, ev, fu - eu, fv - ev)
        q.push(i)
        id[name + [px, py, pz].map((c, j) => (N[j] ? '0' : c > 0 ? '+' : '-')).join('')] = i
      }
      if (!skip.includes(name)) this.quadI(q[0], q[1], q[2], q[3])
    }
    if (b <= 0 || o.noBevel) return this.sized(first)
    const sgn = [1, -1], S = (s) => (s > 0 ? '+' : '-')
    // edges between two faces, wound so they face outwards
    const edge = (a, b1, c, d1, nx, ny, nz) => this.outQuad(a, b1, c, d1, nx, ny, nz)
    for (const s of sgn) for (const t of sgn) {
      edge(id[`${S(s)}x0${S(t)}-`], id[`${S(s)}x0${S(t)}+`], id[`${S(t)}y${S(s)}0+`], id[`${S(t)}y${S(s)}0-`], s, t, 0)
      edge(id[`${S(s)}x0-${S(t)}`], id[`${S(s)}x0+${S(t)}`], id[`${S(t)}z${S(s)}+0`], id[`${S(t)}z${S(s)}-0`], s, 0, t)
      edge(id[`${S(s)}y-0${S(t)}`], id[`${S(s)}y+0${S(t)}`], id[`${S(t)}z+${S(s)}0`], id[`${S(t)}z-${S(s)}0`], 0, s, t)
      for (const r of sgn) this.outTri(id[`${S(s)}x0${S(t)}${S(r)}`], id[`${S(t)}y${S(s)}0${S(r)}`], id[`${S(r)}z${S(s)}${S(t)}0`], s, t, r)
    }
    return this.sized(first)
  }
  /** Add a triangle or quad with the winding that faces the local direction n. */
  outTri(a, b, c, nx, ny, nz) {
    _n.set(nx, ny, nz).applyMatrix3(_nm.setFromMatrix4(this.m))
    const P = this.p, ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2]
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az
    const f = (uy * vz - uz * vy) * _n.x + (uz * vx - ux * vz) * _n.y + (ux * vy - uy * vx) * _n.z
    if (f >= 0) this.tri(a, b, c); else this.tri(a, c, b)
  }
  outQuad(a, b, c, d, nx, ny, nz) { this.outTri(a, b, c, nx, ny, nz); this.outTri(a, c, d, nx, ny, nz) }

  /** Flat quad from a corner and two side vectors. The normal is u x v. */
  quad(p, u, v, o = {}, seg = [1, 1]) {
    const st = this.tint(this.style(o)), lu = Math.hypot(...u), lv = Math.hypot(...v), k = st.uv, [ox, oy] = this.off
    _n.set(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]).normalize()
    const n = _n.clone(), uvr = o.rect, base = this.count
    for (let j = 0; j <= seg[1]; j++) for (let i = 0; i <= seg[0]; i++) {
      const a = i / seg[0], b = j / seg[1], eu = a * lu, ev = b * lv
      const uu = uvr ? uvr[0] + (uvr[2] - uvr[0]) * a : eu * k + ox, vv = uvr ? uvr[1] + (uvr[3] - uvr[1]) * b : ev * k + oy
      const e = o.noEdge ? [FAR, FAR, FAR, FAR] : [eu, ev, lu - eu, lv - ev]
      this.vert(p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b, p[2] + u[2] * a + v[2] * b, n.x, n.y, n.z, uu, vv, st, ...e)
    }
    for (let j = 0; j < seg[1]; j++) for (let i = 0; i < seg[0]; i++) { const a = base + j * (seg[0] + 1) + i; this.quadI(a, a + 1, a + seg[0] + 2, a + seg[0] + 1) }
    return this.sized(base)
  }

  /**
   * Shape swept around the local Y axis. profile = [[radius, y], ...] bottom to top.
   * Corners sharper than about 30 degrees get hard edges.
   */
  lathe(cx, cy, cz, profile, seg, o = {}) {
    const st = this.tint(this.style(o)), k = st.uv, [ox, oy] = this.off
    const a0 = o.from ?? 0, a1 = o.to ?? Math.PI * 2
    let run = 0; const first = this.count
    for (let s = 0; s < profile.length - 1; s++) {
      const [r0, y0] = profile[s], [r1, y1] = profile[s + 1], len = Math.hypot(r1 - r0, y1 - y0)
      if (len < 1e-6) continue
      const nr = (y1 - y0) / len, ny = -(r1 - r0) / len
      const soft = (q) => { // average with the neighbour when the corner is gentle
        const a = profile[q], b = profile[q + 1]; if (!a || !b) return null
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / l, y = -(b[0] - a[0]) / l
        return x * nr + y * ny > 0.8 ? [x, y] : null
      }
      const pa = soft(s - 1), pb = soft(s + 1), n0 = pa ? [nr + pa[0], ny + pa[1]] : [nr, ny], n1 = pb ? [nr + pb[0], ny + pb[1]] : [nr, ny]
      const base = this.count, rm = Math.max(r0, r1, 0.05), lid = Math.abs(y1 - y0) < 0.25 * Math.abs(r1 - r0) // a lid or a face: the picture lies flat on it instead of running to the middle
      for (let i = 0; i <= seg; i++) {
        const t = a0 + (a1 - a0) * (i / seg), c = Math.cos(t), sn = Math.sin(t), arc = (a1 - a0) * (i / seg) * rm
        this.vert(cx + r0 * c, cy + y0, cz + r0 * sn, n0[0] * c, n0[1], n0[0] * sn, lid ? c * r0 * k + ox : arc * k + ox, lid ? sn * r0 * k + oy : run * k + oy, st, FAR, 0, FAR, len)
        this.vert(cx + r1 * c, cy + y1, cz + r1 * sn, n1[0] * c, n1[1], n1[0] * sn, lid ? c * r1 * k + ox : arc * k + ox, lid ? sn * r1 * k + oy : (run + len) * k + oy, st, FAR, len, FAR, 0)
      }
      for (let i = 0; i < seg; i++) { const a = base + i * 2; if (r1 > 1e-5) this.tri(a, a + 1, a + 3); if (r0 > 1e-5) this.tri(a, a + 3, a + 2) }
      run += len
    }
    return this.sized(first)
  }
  /** Closed cylinder standing on y = cy. */
  cyl(cx, cy, cz, r, h, seg, o = {}) {
    const b = Math.min(o.bevel ?? 0.01, r * 0.4, h * 0.4), p = []
    if (!o.open) p.push([0, 0])
    if (b > 0 && !o.open) p.push([r - b, 0], [r, b], [r, h - b], [r - b, h], [0, h]); else { p.push([r, 0], [r, h]); if (!o.open) p.push([0, h]) }
    return this.lathe(cx, cy, cz, p, seg, o)
  }
  /** Round bar or pipe between two points. */
  tube(a, b, r, seg, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz)
    if (len < 1e-5) return this
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len))
    this.push(new THREE.Matrix4().compose(new THREE.Vector3(...a), q, new THREE.Vector3(1, 1, 1)))
    if (o.caps) this.cyl(0, 0, 0, r, len, seg, { ...o, bevel: 0 }); else this.lathe(0, 0, 0, [[r, 0], [r, len]], seg, o)
    this.pop(); return this
  }
  /** Square beam between two points. */
  beam(a, b, w, h, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz)
    const yaw = Math.atan2(dx, dz), pitch = -Math.asin(dy / len)
    this.push(new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)))
    this.box(0, 0, 0, w, h, len, o); this.pop(); return this
  }
  /** Pipe along a list of points, with straight joints. */
  path(pts, r, seg, o) { for (let i = 0; i < pts.length - 1; i++) this.tube(pts[i], pts[i + 1], r, seg, o); return this }
  /** Outline [[x,y],...] (counter-clockwise) pushed along z from z0 to z1. Hard edges. */
  extrude(poly, z0, z1, o = {}) {
    const st = this.tint(this.style(o)), k = st.uv, [ox, oy] = this.off, len = z1 - z0
    let run = 0; const first = this.count
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6
      const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, base = this.count
      this.vert(a[0], a[1], z0, nx, ny, 0, z0 * k + ox, run * k + oy, st, 0, 0, len, l); this.vert(b[0], b[1], z0, nx, ny, 0, z0 * k + ox, (run + l) * k + oy, st, 0, l, len, 0)
      this.vert(b[0], b[1], z1, nx, ny, 0, z1 * k + ox, (run + l) * k + oy, st, len, l, 0, 0); this.vert(a[0], a[1], z1, nx, ny, 0, z1 * k + ox, run * k + oy, st, len, 0, 0, l)
      this.outQuad(base, base + 1, base + 2, base + 3, nx, ny, 0); run += l
    }
    if (!o.open) {
      const pts = poly.map((p) => new THREE.Vector2(p[0], p[1])), tris = THREE.ShapeUtils.triangulateShape(pts, [])
      for (const [z, s] of [[z0, -1], [z1, 1]]) {
        const base = this.count
        for (const p of poly) this.vert(p[0], p[1], z, 0, 0, s, p[0] * k + ox, p[1] * k + oy, st)
        for (const [a, b, c] of tris) this.outTri(base + a, base + b, base + c, 0, 0, s)
      }
    }
    return this.sized(first)
  }
  /** Copy any three.js geometry in. */
  geom(g, o = {}) {
    const st = this.tint(this.style(o)), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, k = st.uv, base = this.count
    for (let i = 0; i < P.count; i++) this.vert(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), (U ? U.getX(i) : 0) * k, (U ? U.getY(i) : 0) * k, st)
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i)
    return this.sized(base)
  }
  /** Several smaller meshes instead of one, so parts out of view can be skipped. zone(x, z, y, small) gives the number of the part. */
  split(zone, n) {
    const out = Array.from({ length: n }, () => new Builder()), P = this.p, map = new Map()
    for (let t = 0; t < this.i.length; t += 3) {
      const [a, b, c] = [this.i[t], this.i[t + 1], this.i[t + 2]], k = zone((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, this.small[a] ?? 9), o = out[k]
      for (const v of [a, b, c]) { const key = v * n + k; let j = map.get(key); if (j === undefined) { j = o.count; map.set(key, j); for (let q = 0; q < 3; q++) { o.p.push(P[v * 3 + q]); o.n.push(this.n[v * 3 + q]); o.c.push(this.c[v * 3 + q]) } o.u.push(this.u[v * 2], this.u[v * 2 + 1]); for (let q = 0; q < 4; q++) { o.s.push(this.s[v * 4 + q]); o.e.push(this.e[v * 4 + q]) } } o.i.push(j) }
    }
    return out.filter((b) => b.count)
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3))
    const n = new Int8Array(this.n.length / 3 * 4); for (let i = 0, j = 0; i < this.n.length; i += 3, j += 4) { n[j] = this.n[i] * 127; n[j + 1] = this.n[i + 1] * 127; n[j + 2] = this.n[i + 2] * 127 }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2))
    g.setAttribute('aTint', new THREE.BufferAttribute(new Uint8Array(this.c.length / 3 * 4).map((_, i) => (i % 4 === 3 ? 255 : Math.round(Math.sqrt(this.c[(i >> 2) * 3 + (i % 4)]) * 255))), 4, true))
    g.setAttribute('aSurf', new THREE.BufferAttribute(new Float32Array(this.s), 4))
    g.setAttribute('aEdge', new THREE.BufferAttribute(new Float32Array(this.e), 4))
    g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1))
    g.computeBoundingSphere(); g.computeBoundingBox()
    return g
  }
  get triangles() { return this.i.length / 3 }
}
