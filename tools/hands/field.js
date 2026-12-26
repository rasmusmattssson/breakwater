// Runs in the page (served by the dev server): how far a point is from a gun part, negative inside; and the skin points of a posed hand.
import * as THREE from 'three'

/** Signed distance to a set of triangles on a grid. geos: [{ geo, matrix }]. box limits the work. */
export class Field {
  constructor(geos, cell = 0.0014, box = null, hollow = null) {
    const b = new THREE.Box3(); for (const { geo, matrix } of geos) { geo.computeBoundingBox(); b.union(geo.boundingBox.clone().applyMatrix4(matrix)) }
    if (box) b.intersect(box); b.expandByScalar(0.02); this.min = b.min; this.c = cell
    const s = b.getSize(new THREE.Vector3()), nx = (this.nx = Math.ceil(s.x / cell) + 1), ny = (this.ny = Math.ceil(s.y / cell) + 1), nz = (this.nz = Math.ceil(s.z / cell) + 1), n = nx * ny * nz
    const D = new Float32Array(n).fill(1), Px = new Float32Array(n), Py = new Float32Array(n), Pz = new Float32Array(n), solid = new Uint8Array(n), a = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), p = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), m = b.min
    const put = (x, y, z) => {
      const fx = (x - m.x) / cell, fy = (y - m.y) / cell, fz = (z - m.z) / cell; if (fx < 0 || fy < 0 || fz < 0 || fx > nx - 1 || fy > ny - 1 || fz > nz - 1) return
      solid[Math.round(fx) + nx * (Math.round(fy) + ny * Math.round(fz))] = 1
      for (let k = Math.floor(fz); k <= Math.min(nz - 1, Math.floor(fz) + 1); k++) for (let j = Math.floor(fy); j <= Math.min(ny - 1, Math.floor(fy) + 1); j++) for (let i = Math.floor(fx); i <= Math.min(nx - 1, Math.floor(fx) + 1); i++) { const o = i + nx * (j + ny * k), d = Math.hypot(m.x + i * cell - x, m.y + j * cell - y, m.z + k * cell - z); if (d < D[o]) { D[o] = d; Px[o] = x; Py[o] = y; Pz[o] = z } }
    }
    for (const { geo, matrix } of geos) {
      const P = geo.attributes.position, I = geo.index
      for (let t = 0; t < I.count; t += 3) {
        a.fromBufferAttribute(P, I.getX(t)).applyMatrix4(matrix); v1.fromBufferAttribute(P, I.getX(t + 1)).applyMatrix4(matrix); v2.fromBufferAttribute(P, I.getX(t + 2)).applyMatrix4(matrix)
        if (Math.min(a.x, v1.x, v2.x) > b.max.x || Math.max(a.x, v1.x, v2.x) < m.x || Math.min(a.y, v1.y, v2.y) > b.max.y || Math.max(a.y, v1.y, v2.y) < m.y || Math.min(a.z, v1.z, v2.z) > b.max.z || Math.max(a.z, v1.z, v2.z) < m.z) continue
        e1.subVectors(v1, a); e2.subVectors(v2, a); const N = Math.min(300, Math.max(1, Math.ceil(Math.max(e1.length(), e2.length(), v1.distanceTo(v2)) / (cell * 0.6))))
        for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { p.copy(a).addScaledVector(e1, i / N).addScaledVector(e2, j / N); put(p.x, p.y, p.z) }
      }
    }
    // a slotted tube counts as solid: everything enclosed by its outline over the whole length [from, to] forward
    if (hollow) {
      const k0 = Math.max(0, Math.round((-hollow[1] - m.z) / cell)), k1 = Math.min(nz - 1, Math.round((-hollow[0] - m.z) / cell)), w = new Uint8Array(nx * ny), o2 = new Uint8Array(nx * ny), q2 = [0]; let from = k0
      const fill = (a, b) => { w.fill(0); o2.fill(0); for (let k = a; k <= b; k++) for (let i = 0; i < nx * ny; i++) if (solid[i + nx * ny * k]) w[i] = 1; q2.length = 0; q2.push(0); o2[0] = 1; while (q2.length) { const i = q2.pop(), x = i % nx, y = (i / nx) | 0; for (const [r, ok] of [[i - 1, x > 0], [i + 1, x < nx - 1], [i - nx, y > 0], [i + nx, y < ny - 1]]) if (ok && !o2[r] && !w[r]) { o2[r] = 1; q2.push(r) } } }
      const N = Math.round(0.034 / cell), keep = []
      for (let k = k0; k <= k1; k += 4) { fill(Math.max(k0, k - N / 2 | 0), Math.min(k1, k + N / 2 | 0)); keep.push([k, o2.slice()]) }
      for (const [k, o] of keep) for (let e = k; e < Math.min(k + 4, k1 + 1); e++) for (let i = 0; i < nx * ny; i++) if (!o[i] && !solid[i + nx * ny * e]) solid[i + nx * ny * e] = 2
    }
    // outside = everything reached from the corner without crossing a wall
    const out = new Uint8Array(n), q = new Int32Array(n); let h = 0, t = 0; q[t++] = 0; out[0] = 1
    while (h < t) { const i = q[h++], x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0, go = (k) => { if (!out[k] && !solid[k]) { out[k] = 1; q[t++] = k } }; if (x) go(i - 1); if (x < nx - 1) go(i + 1); if (y) go(i - nx); if (y < ny - 1) go(i + nx); if (z) go(i - nx * ny); if (z < nz - 1) go(i + nx * ny) }
    // nearest wall point handed from cell to cell
    for (let pass = 0; pass < 2; pass++) for (const dir of [1, -1]) for (let kk = 0; kk < nz; kk++) { const k = dir > 0 ? kk : nz - 1 - kk; for (let jj = 0; jj < ny; jj++) { const j = dir > 0 ? jj : ny - 1 - jj; for (let ii = 0; ii < nx; ii++) { const i = dir > 0 ? ii : nx - 1 - ii, o = i + nx * (j + ny * k), x = m.x + i * cell, y = m.y + j * cell, z = m.z + k * cell
      const look = (r) => { if (D[r] >= 1) return; const d = Math.hypot(x - Px[r], y - Py[r], z - Pz[r]); if (d < D[o]) { D[o] = d; Px[o] = Px[r]; Py[o] = Py[r]; Pz[o] = Pz[r] } }
      if (dir > 0) { if (i) look(o - 1); if (j) look(o - nx); if (k) look(o - nx * ny); if (i && j) look(o - 1 - nx) } else { if (i < nx - 1) look(o + 1); if (j < ny - 1) look(o + nx); if (k < nz - 1) look(o + nx * ny); if (i < nx - 1 && j < ny - 1) look(o + 1 + nx) } } } }
    // walls themselves: the side is unclear within a cell, so shells count as outside surface
    for (let i = 0; i < n; i++) if (solid[i] === 2 || (!out[i] && !solid[i])) D[i] = -D[i]; else if (solid[i]) { const x = i % nx, y = ((i / nx) | 0) % ny, z = (i / (nx * ny)) | 0; let o = 0, s = 0; for (const [r, ok] of [[i - 1, x > 0], [i + 1, x < nx - 1], [i - nx, y > 0], [i + nx, y < ny - 1], [i - nx * ny, z > 0], [i + nx * ny, z < nz - 1]]) if (ok) { if (out[r]) o++; else if (solid[r] !== 1) s++ } if (s > o) D[i] = -D[i] }
    this.D = D
  }
  at(p) {
    const { min: m, c, nx, ny, nz, D } = this, x = (p.x - m.x) / c, y = (p.y - m.y) / c, z = (p.z - m.z) / c; if (x < 0 || y < 0 || z < 0 || x >= nx - 1 || y >= ny - 1 || z >= nz - 1) return 0.05
    const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, o = i + nx * (j + ny * k), L = (a, b, t) => a + (b - a) * t, r = nx * ny
    return L(L(L(D[o], D[o + 1], u), L(D[o + nx], D[o + nx + 1], u), v), L(L(D[o + r], D[o + r + 1], u), L(D[o + r + nx], D[o + r + nx + 1], u), v), w)
  }
}

/** Skin points of an arm, sorted by what moves them: palm, then per finger and joint. Only the glove. */
export class Skin {
  constructor(arm, step = 1) {
    this.arm = arm; const g = arm.mesh.geometry, A = g.attributes, n = A.position.count; this.parts = { palm: [], f: [0, 1, 2, 3, 4].map(() => [[], [], []]) }
    for (let i = 0; i < n; i += step) {
      if (A.aSurf && A.aSurf.getX(i) > 0.5) continue; if (A.position.getZ(i) > -0.004) continue
      let best = 0, bone = 0; const w = {}; for (let k = 0; k < 4; k++) { const b = A.skinIndex.getComponent(i, k), x = A.skinWeight.getComponent(i, k), r = b >= 17 && b < 32 ? b - 15 : b; w[r] = (w[r] || 0) + x; if (w[r] > best) { best = w[r]; bone = r } }
      if (bone === 1) this.parts.palm.push(i); else if (bone >= 2 && bone < 17) this.parts.f[((bone - 2) / 3) | 0][(bone - 2) % 3].push(i)
    }
    this.v = new THREE.Vector3()
  }
  /** Point i of the posed skin in the scene. */
  point(i, out = this.v) { const m = this.arm.mesh; out.fromBufferAttribute(m.geometry.attributes.position, i); m.applyBoneTransform(i, out); return out.applyMatrix4(m.matrixWorld) }
  /** Smallest distance of these points to the gun, and how many are nearer than touch. dist(p) -> metres. */
  near(list, dist, touch = 0.0012) { let d = 1, c = 0, at = -1; for (const i of list) { const x = dist(this.point(i)); if (x < d) { d = x; at = i } if (x < touch) c++ } return { d, c, at } }
}
