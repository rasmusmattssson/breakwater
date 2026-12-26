import * as THREE from 'three'

// Small modelling kit: everything is a grid of points swept over a surface, so normals, texture
// coordinates (in metres) and skin weights all come from the same place.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _p = new THREE.Vector3()
const _keep = new THREE.Color()
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const mix = (a, b, t) => a + (b - a) * t

// --- value noise in three dimensions, for cloth folds ---
const perm = new Uint8Array(512); { let s = 12345; for (let i = 0; i < 256; i++) perm[i] = i; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1), t = perm[i]; perm[i] = perm[j]; perm[j] = t } for (let i = 0; i < 256; i++) perm[256 + i] = perm[i] }
const fade = (t) => t * t * (3 - 2 * t)
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = fade(x - xi), v = fade(y - yi), w = fade(z - zi)
  const h = (i, j, k) => perm[perm[perm[(xi + i) & 255] + ((yi + j) & 255)] + ((zi + k) & 255)] / 127.5 - 1
  const l = (a, b, t) => a + (b - a) * t
  return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w)
}
/** Sharp-crested folds, 0..1. */
export const ridge = (x, y, z) => { const n = 1 - Math.abs(noise3(x, y, z)); return n * n }

/** Catmull-Rom through key rings (arrays of numbers), at t = 0..1 spread by key index. */
function sampleKeys(keys, t) {
  const n = keys.length - 1, f = Math.min(t * n, n - 1e-6), i = Math.floor(f), u = f - i
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n, i + 2)]
  return k1.map((b, j) => { const a = k0[j], c = k2[j], d = k3[j]; return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u) })
}

export class Builder {
  constructor() {
    this.pos = []; this.nor = []; this.uv = []; this.col = []; this.a = []; this.b = []; this.si = []; this.sw = []; this.idx = []
    this.c = new THREE.Color(1, 1, 1); this.st = { rough: 0.9, metal: 0, layer: 0, camo: 0, bump: 1 }
    this.skinFn = () => [[0, 1]]; this.xf = null; this.uvo = [0, 0]
  }
  get triangles() { return this.idx.length / 3 }

  /** Surface look for what follows. color: hex or THREE.Color. layer: detail texture. camo: 0..1. */
  style(color, o = {}) { this.c.set(color); this.st = { rough: 0.9, metal: 0, layer: 0, camo: 0, bump: 1, ...o }; return this }
  /** Bone index, or a function (x, y, z) => [[bone, weight], ...] in bind-pose space. */
  skin(w) { this.skinFn = typeof w === 'function' ? w : () => [[w, 1]]; return this }

  vert(p, n, u, v, shade = 1) {
    const x = this.xf
    _p.copy(p); _n.copy(n); if (x) { _p.applyMatrix4(x); _n.transformDirection(x) }
    this.pos.push(_p.x, _p.y, _p.z); this.nor.push(_n.x, _n.y, _n.z); this.uv.push(u + this.uvo[0], v + this.uvo[1])
    this.col.push(this.c.r * shade, this.c.g * shade, this.c.b * shade)
    const s = this.st; this.a.push(s.rough, s.metal, s.camo, 1); this.b.push(s.layer, s.bump)
    let w = this.skinFn(_p.x, _p.y, _p.z), t = 0
    if (w.length > 4) w = w.sort((i, j) => j[1] - i[1]).slice(0, 4)
    for (const k of w) t += k[1]
    for (let i = 0; i < 4; i++) { this.si.push(w[i] ? w[i][0] : 0); this.sw.push(w[i] ? w[i][1] / t : 0) }
    return this.pos.length / 3 - 1
  }

  /**
   * Grid of points P[j][i] (rows along v, columns along u). wrap joins the first and last column.
   * uvs(i, j) in metres. outward: a point inside the shape, or a direction function, to orient the faces.
   */
  grid(P, { wrap = false, uvs, inside, flip, shade, paint } = {}) {
    const nv = P.length, nu = P[0].length, at = (i, j) => P[Math.max(0, Math.min(nv - 1, j))][wrap ? (i + nu - 1) % (nu - 1) : Math.max(0, Math.min(nu - 1, i))]
    const N = []
    let sum = 0
    for (let j = 0; j < nv; j++) {
      N[j] = []
      for (let i = 0; i < nu; i++) {
        _a.subVectors(at(i + 1, j), at(i - 1, j)); _b.subVectors(at(i, j + 1), at(i, j - 1))
        const n = new THREE.Vector3().crossVectors(_a, _b)
        if (n.lengthSq() < 1e-16) { // collapsed row (a pole): use the neighbouring row
          const k = j === 0 ? 1 : j === nv - 1 ? nv - 2 : j
          _a.subVectors(at(i + 1, k), at(i - 1, k)); _b.subVectors(at(i, j + 1), at(i, j - 1)); n.crossVectors(_a, _b)
        }
        n.normalize(); N[j][i] = n
        if (inside) { const c = typeof inside === 'function' ? inside(i, j) : inside; sum += n.dot(_a.subVectors(P[j][i], c)) }
      }
    }
    const f = flip !== undefined ? flip : sum < 0
    const base = this.pos.length / 3
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (f) N[j][i].negate(); const [u, v] = uvs(i, j); const c = paint && paint(i, j, P[j][i]); if (c) { _keep.copy(this.c); this.c.set(c) } this.vert(P[j][i], N[j][i], u, v, shade ? shade(i, j) : 1); if (c) this.c.copy(_keep) }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = base + j * nu + i, b = a + 1, c = a + nu + 1, d = a + nu
      const tri = (x, y, z) => { if (f) this.idx.push(x, z, y); else this.idx.push(x, y, z) }
      const same = (p, q) => p.distanceToSquared(q) < 1e-12
      if (!same(P[j][i], P[j][i + 1])) tri(a, b, c)
      if (!same(P[j + 1][i], P[j + 1][i + 1])) tri(a, c, d)
    }
    return this
  }

  /**
   * Lofted tube. keys: [x, y, z, side, front, back, power] rings along a path. `front` is the direction the
   * front radius points. radial(ring t 0..1, angle, point) scales the radius (folds). angle 0 = front, + towards side.
   */
  tube(keys, { rings, seg = 12, front = [0, 0, -1], radial, cap0 = 0, cap1 = 0, uScale = 1, shade, paint, arc } = {}) {
    keys = keys.map((k) => [k[0], k[1], k[2], k[3], k[4] ?? k[3], k[5] ?? k[4] ?? k[3], k[6] ?? 2])
    rings ??= keys.length
    const F = new THREE.Vector3(...front), C = [], P = [], len = [0], T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3()
    const ks = []; for (let j = 0; j < rings; j++) ks.push(rings === keys.length ? keys[j] : sampleKeys(keys, j / (rings - 1)))
    const [a0, a1] = arc || [-Math.PI, Math.PI]
    let rm = 0
    for (let j = 0; j < rings; j++) C.push(new THREE.Vector3(ks[j][0], ks[j][1], ks[j][2]))
    for (let j = 0; j < rings; j++) {
      T.subVectors(C[Math.min(rings - 1, j + 1)], C[Math.max(0, j - 1)]).normalize()
      U.copy(F).addScaledVector(T, -F.dot(T)).normalize(); S.crossVectors(U, T).normalize()
      if (T.y > 0 ? S.x < 0 : S.x < 0) { if (Math.abs(S.x) > 0.3) S.negate() }
      const [, , , rs, rf, rb, pw] = ks[j], row = []
      rm += rs / rings
      if (j) len[j] = len[j - 1] + C[j].distanceTo(C[j - 1])
      for (let i = 0; i <= seg; i++) {
        const a = a0 + (a1 - a0) * (i / seg), s = Math.sin(a), c = Math.cos(a), e = 2 / pw
        let x = Math.sign(s) * Math.abs(s) ** e * rs, z = Math.sign(c) * Math.abs(c) ** e * (c > 0 ? rf : rb)
        const p = new THREE.Vector3().copy(C[j]).addScaledVector(S, x).addScaledVector(U, z)
        if (radial) { const k = radial(j / (rings - 1), a, p); p.copy(C[j]).addScaledVector(S, x * k).addScaledVector(U, z * k) }
        row.push(p)
      }
      P.push(row)
    }
    const end = (j, dir, amount) => { // rounded end
      const o = []
      for (const [k, h] of amount === 'flat' ? [[0, 0]] : [[0.72, 0.7], [0, 1]]) {
        const d = amount === 'flat' ? 0 : amount
        o.push(P[j].map((p) => new THREE.Vector3().lerpVectors(C[j], p, k).addScaledVector(dir, d * h)))
      }
      return o
    }
    let pre = 0
    if (cap1) { T.subVectors(C[rings - 1], C[rings - 2]).normalize(); for (const r of end(rings - 1, T, cap1)) { P.push(r); len.push(len[len.length - 1] + 0.01); C.push(C[rings - 1]) } }
    if (cap0) { T.subVectors(C[0], C[1]).normalize(); for (const r of end(0, T, cap0)) { P.unshift(r); len.unshift(len[0] - 0.01); C.unshift(C[0]); pre++ } }
    return this.grid(P, { wrap: !arc, inside: (i, j) => C[j], uvs: (i, j) => [(i / seg) * (a1 - a0) * rm * uScale, len[j]], shade: shade && ((i, j) => shade(clamp01((j - pre) / (rings - 1)), a0 + (a1 - a0) * (i / seg))), paint: paint && ((i, j, p) => paint(0, a0 + (a1 - a0) * (i / seg), p)) })
  }

  /** Box with bevelled edges and face-weighted normals, so it catches light like a real moulded part. taper scales the +Y end. */
  box(size, { at = [0, 0, 0], rot, matrix, bevel = 0.006, taper = [1, 1], faces = 63, shear = 0 } = {}) {
    const old = this.xf
    let m = matrix ? matrix.clone() : new THREE.Matrix4()
    m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]), 'YXZ')), new THREE.Vector3(1, 1, 1)))
    if (old) m.premultiply(old)
    this.xf = m
    const h = size.map((s) => s / 2), bv = Math.min(bevel, h[0] * 0.95, h[1] * 0.95, h[2] * 0.95), id = {}
    const key = (ax, s, u, v) => `${ax}${s}${u}${v}`
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const p = [0, 0, 0]; p[ax] = s * h[ax]; p[u] = su * (h[u] - bv); p[v] = sv * (h[v] - bv)
        const ty = (p[1] / size[1] + 0.5); p[0] *= mix(1, taper[0], ty); p[2] = p[2] * mix(1, taper[1], ty) + shear * ty
        const n = [0, 0, 0]; n[ax] = s
        id[key(ax, s, su, sv)] = this.vert(_a.set(...p).clone(), _b.set(...n).clone(), ax === 0 ? p[2] : p[0], ax === 1 ? p[2] : p[1])
      }
    }
    const tri = (a, b, c) => { // orient by geometry
      const P = this.pos, N = this.nor, g = (i, k) => P[i * 3 + k]
      const e1 = [g(b, 0) - g(a, 0), g(b, 1) - g(a, 1), g(b, 2) - g(a, 2)], e2 = [g(c, 0) - g(a, 0), g(c, 1) - g(a, 1), g(c, 2) - g(a, 2)]
      const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0]
      const d = nx * (N[a * 3] + N[b * 3] + N[c * 3]) + ny * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + nz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2])
      if (d < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c)
    }
    const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d) }
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      if (!(faces & (1 << (ax * 2 + (s > 0 ? 1 : 0))))) continue
      quad(id[key(ax, s, -1, -1)], id[key(ax, s, 1, -1)], id[key(ax, s, 1, 1)], id[key(ax, s, -1, 1)])
    }
    for (let ax = 0; ax < 3; ax++) { // edges along axis ax, between faces u and v
      const u = (ax + 1) % 3, v = (ax + 2) % 3
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        // face u: its own (u+1, u+2) = (v, ax); face v: (ax, u)
        quad(id[key(u, su, sv, -1)], id[key(u, su, sv, 1)], id[key(v, sv, 1, su)], id[key(v, sv, -1, su)])
      }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id[key(0, x, y, z)], id[key(1, y, z, x)], id[key(2, z, x, y)])
    this.xf = old
    return this
  }

  /** Flat strap following points [x,y,z] with outward normals [nx,ny,nz]. */
  strap(pts, width, thick, { closed = false } = {}) {
    const n = pts.length, P = [[], [], [], []], L = [0]
    const T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3(), A = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
    for (let i = 0; i < n; i++) {
      T.subVectors(A[closed ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1)], A[closed ? (i + n - 2) % (n - 1) : Math.max(0, i - 1)]).normalize()
      N.set(pts[i][3], pts[i][4], pts[i][5]).normalize(); S.crossVectors(T, N).normalize(); N.crossVectors(S, T).normalize()
      if (i) L[i] = L[i - 1] + A[i].distanceTo(A[i - 1])
      const w = (pts[i][6] ?? width) / 2, b = Math.min(0.004, w * 0.4)
      P[0].push(new THREE.Vector3().copy(A[i]).addScaledVector(S, -w))
      P[1].push(new THREE.Vector3().copy(A[i]).addScaledVector(S, -w + b).addScaledVector(N, thick))
      P[2].push(new THREE.Vector3().copy(A[i]).addScaledVector(S, w - b).addScaledVector(N, thick))
      P[3].push(new THREE.Vector3().copy(A[i]).addScaledVector(S, w))
    }
    const mid = A.map((a, i) => new THREE.Vector3().copy(a).addScaledVector(N.set(pts[i][3], pts[i][4], pts[i][5]).normalize(), -0.02))
    return this.grid(P, { inside: (i) => mid[i], uvs: (i, j) => [L[i], [-0.5, -0.4, 0.4, 0.5][j] * width] })
  }

  /** Raised panel on a surface S(u, v, off) => Vector3, with a soft rim that meets the surface. */
  panel(S, { nu = 6, nv = 6, off = 0.02, lift = 0, size = [0.2, 0.2], round = 0, dome = 0 } = {}) {
    const us = [0, 0, 0.035], vs = [0, 0, 0.035]
    for (let i = 1; i < nu; i++) us.push(i / nu); us.push(0.965, 1, 1)
    for (let i = 1; i < nv; i++) vs.push(i / nv); vs.push(0.965, 1, 1)
    const P = vs.map((v, j) => us.map((u, i) => {
      const edge = i === 0 || j === 0 || i === us.length - 1 || j === vs.length - 1
      const near = i === 1 || j === 1 || i === us.length - 2 || j === vs.length - 2
      let uu = u, vv = v
      if (round) { // clip the corners
        const cu = Math.abs(u - 0.5) * 2, cv = Math.abs(v - 0.5) * 2, k = Math.max(0, cu + cv - (2 - round)) / 2
        if (k > 0) { uu -= Math.sign(u - 0.5) * k * 0.5; vv -= Math.sign(v - 0.5) * k * 0.5 }
      }
      return S(uu, vv, edge ? lift : lift + (near ? off * 0.72 : off) + dome * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2))
    }))
    return this.grid(P, { inside: (i, j) => S(us[i], vs[j], lift - 0.05), uvs: (i, j) => [us[i] * size[0], vs[j] * size[1]] })
  }

  /** Closed outline [[x, z], ...] between two heights, with a bottom. For boot soles. */
  sole(outline, y0, y1, grow = 0.001) {
    const pts = [...outline, outline[0]], c = new THREE.Vector3(0, (y0 + y1) / 2, 0)
    for (const p of outline) { c.x += p[0] / outline.length; c.z += p[1] / outline.length }
    const row = (y, k) => pts.map((p) => { const dx = p[0] - c.x, dz = p[1] - c.z, l = Math.hypot(dx, dz); return new THREE.Vector3(p[0] + dx / l * k, y, p[1] + dz / l * k) })
    const mid = pts.map(() => new THREE.Vector3(c.x, y0, c.z))
    let L = 0; const u = pts.map((p, i) => (i ? (L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0))
    return this.grid([row(y1, -0.003), row(y1, grow), row(y0 + 0.004, grow), row(y0, 0), mid], { wrap: true, inside: c, uvs: (i, j) => [u[i], j * 0.015] })
  }

  /**
   * Ambient occlusion, baked per vertex against a coarse voxel copy of the whole soldier.
   * Cheap (a few ms) and it is what makes pouches, straps and limbs sit on the body.
   */
  bakeAO({ cell = 0.02, rays = 22, reach = 0.24, strength = 1.15 } = {}) {
    const P = this.pos, N = this.nor, I = this.idx, W = 80, H = 100, D = 64, ox = -0.8, oy = -0.04, oz = -0.7
    const g = new Uint8Array(W * H * D), k = 1 / cell
    const put = (x, y, z) => { const i = ((x - ox) * k) | 0, j = ((y - oy) * k) | 0, l = ((z - oz) * k) | 0; if (i >= 0 && j >= 0 && l >= 0 && i < W && j < H && l < D) g[i + W * (j + H * l)] = 1 }
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3
      const l = Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2])), n = Math.max(1, Math.ceil(l / (cell * 0.8)))
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; put(P[a] * w + P[b] * u + P[c] * v, P[a + 1] * w + P[b + 1] * u + P[c + 1] * v, P[a + 2] * w + P[b + 2] * u + P[c + 2] * v) }
    }
    const dirs = []
    for (let i = 0; i < rays; i++) { const y = 1 - 2 * (i + 0.5) / rays, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]) }
    const steps = [0.035, 0.065, 0.105, 0.16, reach]
    for (let v = 0; v < P.length; v += 3) {
      const nx = N[v], ny = N[v + 1], nz = N[v + 2], px = P[v] + nx * 0.028, py = P[v + 1] + ny * 0.028, pz = P[v + 2] + nz * 0.028
      let occ = 0, tot = 0
      for (const d of dirs) {
        const c = d[0] * nx + d[1] * ny + d[2] * nz; if (c < 0.12) continue
        tot += c
        for (let s = 0; s < steps.length; s++) {
          const r = steps[s], i = ((px + d[0] * r - ox) * k) | 0, j = ((py + d[1] * r - oy) * k) | 0, l = ((pz + d[2] * r - oz) * k) | 0
          if (i >= 0 && j >= 0 && l >= 0 && i < W && j < H && l < D && g[i + W * (j + H * l)]) { occ += c * (1 - s * 0.16); break }
        }
      }
      this.a[(v / 3) * 4 + 3] = clamp01(1 - (occ / Math.max(tot, 0.01)) * strength) * 0.88 + 0.12
    }
    return this
  }

  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s))
    f('position', this.pos, 3); f('normal', this.nor, 3); f('uv', this.uv, 2); f('color', this.col, 3); f('aA', this.a, 4); f('aB', this.b, 2); f('skinWeight', this.sw, 4)
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.si), 4)); g.setIndex(this.pos.length / 3 > 65535 ? this.idx : new THREE.BufferAttribute(new Uint16Array(this.idx), 1))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3)
    return g
  }
}

/** Copies everything built since `mark` to the other side of the body. swapBone maps right bones to left ones. */
Builder.prototype.mark = function () { return [this.pos.length / 3, this.idx.length] }
Builder.prototype.mirrorSince = function ([v0, i0], swapBone, uvShift = 0.37) {
  const v1 = this.pos.length / 3, i1 = this.idx.length, d = v1 - v0
  for (let v = v0; v < v1; v++) {
    this.pos.push(-this.pos[v * 3], this.pos[v * 3 + 1], this.pos[v * 3 + 2]); this.nor.push(-this.nor[v * 3], this.nor[v * 3 + 1], this.nor[v * 3 + 2])
    this.uv.push(this.uv[v * 2] + uvShift, this.uv[v * 2 + 1] + uvShift * 0.6)
    for (let k = 0; k < 3; k++) this.col.push(this.col[v * 3 + k])
    for (let k = 0; k < 4; k++) { this.a.push(this.a[v * 4 + k]); this.si.push(swapBone[this.si[v * 4 + k]]); this.sw.push(this.sw[v * 4 + k]) }
    this.b.push(this.b[v * 2], this.b[v * 2 + 1])
  }
  for (let i = i0; i < i1; i += 3) this.idx.push(this.idx[i] + d, this.idx[i + 2] + d, this.idx[i + 1] + d)
  return this
}
