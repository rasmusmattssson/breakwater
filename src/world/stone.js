import * as THREE from 'three'
import { createRng } from '../core/rng.js'

// Shapes for the woods that no box or tube can stand in for: boulders, bark, roots and lying snow.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

/** Soft noise in space, about -1..1. */
export function noise3(seed) {
  const r = createRng(seed), T = Float32Array.from({ length: 4096 }, () => r() * 2 - 1), h = (x, y, z) => T[((x * 73 + y * 179 + z * 283) % 4096 + 4096) % 4096], f = (t) => t * t * (3 - 2 * t), m = (a, b, k) => a + (b - a) * k
  return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = f(x - i), b = f(y - j), c = f(z - k); return m(m(m(h(i, j, k), h(i + 1, j, k), a), m(h(i, j + 1, k), h(i + 1, j + 1, k), a), b), m(m(h(i, j, k + 1), h(i + 1, j, k + 1), a), m(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), a), b), c) }
}
const spheres = new Map(), sphere = (n) => { if (!spheres.has(n)) { const g = new THREE.IcosahedronGeometry(1, n), P = g.attributes.position, ids = new Map(), v = [], idx = []; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((q) => q.toFixed(4)).join(); let j = ids.get(k); if (j === undefined) { ids.set(k, j = v.length); v.push(V().fromBufferAttribute(P, i)) } idx.push(j) } spheres.set(n, { v, idx }) } return spheres.get(n) }

/**
 * A boulder of w x h x d metres standing on y 0 and reaching down into the ground: split along a few flat faces, weathered round at the edges,
 * with ledges. It fills its box as far as such a stone can, because the box is what stops the bullets.
 */
export function boulder(w, h, d, seed) {
  const r = createRng(seed), n1 = noise3(seed + 1), H = V(w / 2, (h + 0.5) / 2, d / 2), planes = [], put = (x, y, z, k) => { const n = V(x, y, z).normalize(); planes.push([n, k]) }
  for (const s of [-1, 1]) { put(s, r.range(-0.16, 0.10), r.range(-0.14, 0.14), r.range(0.96, 1.02)); put(r.range(-0.14, 0.14), r.range(-0.16, 0.10), s, r.range(0.96, 1.02)) } put(r.range(-0.20, 0.20), 1, r.range(-0.2, 0.2), 1); put(0, -1, 0, 1)
  for (let i = 0; i < 15; i++) { const a = i * 2.4 + r() * 0.8, y = r.range(-0.35, 0.95); put(Math.cos(a), y, Math.sin(a), y > 0.5 ? r.range(1.18, 1.38) : r.range(1.10, 1.34)) }
  const split = planes.map(([n, k]) => [n, k, r() * 9]), dip = V(r.range(-0.35, 0.35), 1, r.range(-0.35, 0.35)).normalize(), step = r.range(0.30, 0.46)
  const at = (u) => { // u: direction in the unit ball
    let m = 0; for (const [n, k] of split) { const q = u.dot(n) / k; if (q > 0) m += Math.pow(q, 22) } let t = Math.pow(m, -1 / 22); const p = u.clone().multiplyScalar(t).multiply(H)
    const e = n1(p.x * 1.3 + 7, p.y * 1.3, p.z * 1.3) * 0.055 + n1(p.x * 3.4, p.y * 3.4 + 3, p.z * 3.4) * 0.028 + n1(p.x * 8, p.y * 8, p.z * 8 + 5) * 0.010, l = p.dot(dip) / step + n1(p.x * 0.9, 2, p.z * 0.9) * 0.5, f = l - Math.floor(l); return p.addScaledVector(u, e * Math.min(1, h) - (Math.abs(u.y) < 0.75 ? 0.055 * Math.max(0, 1 - Math.abs(f - 0.12) / 0.12) : 0)) // the layers of the stone show as ledges
  }
  const make = (n) => { const s = sphere(n), P = new Float32Array(s.v.length * 3), g = new THREE.BufferGeometry(); s.v.forEach((u, i) => { const p = at(u); P[i * 3] = p.x; P[i * 3 + 1] = p.y + (h - 0.5) / 2; P[i * 3 + 2] = p.z }); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(s.v.length * 2).map((_, i) => (i % 2 ? seed * 0.613 : seed * 0.377) % 7 + 0.01), 2)); g.setIndex(s.idx); g.computeVertexNormals(); return g } // uv: where in the picture this stone begins
  return { make }
}

const lerp = THREE.MathUtils.lerp
/** Branch, root or bent bar along points [[x, y, z], ...]: r0 thick at the first, r1 at the last. */
export function limb(b, pts, r0, r1, seg, o = {}) {
  const st = b.tint(b.style(o)), first = b.count, n = pts.length, P = pts.map((p) => V(...p)), t = V(), side = V(), up = V(), d = V(); let run = 0
  for (let i = 0; i < n; i++) {
    t.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); if (!i) side.set(Math.abs(t.y) > 0.8 ? 1 : 0, Math.abs(t.y) > 0.8 ? 0 : 1, 0); side.addScaledVector(t, -side.dot(t)).normalize(); up.crossVectors(t, side); const r = lerp(r0, r1, i / (n - 1)); if (i) run += P[i].distanceTo(P[i - 1])
    for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; d.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); b.vert(P[i].x + d.x * r, P[i].y + d.y * r, P[i].z + d.z * r, d.x, d.y, d.z, a * r0, run, st) }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = first + i * (seg + 1) + j; b.quadI(a, a + 1, a + seg + 2, a + seg + 1) }
  if (r1 > 0.012) { const q = P[n - 1], e = first + (n - 1) * (seg + 1), c = b.vert(q.x, q.y, q.z, t.x, t.y, t.z, 0, run, st); for (let j = 0; j < seg; j++) b.tri(c, e + j, e + j + 1) }
  return b.sized(first)
}
/** Dead branch with its twigs. a: where it begins, dir: where it points, len in metres. */
export function branch(b, a, dir, len, r, rnd, o, twigs = 6) {
  const D = V(...dir).normalize(), S = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(D).normalize(), at = (t) => { const k = Math.sin(t * 2.6) * 0.09 * len; return [a[0] + D.x * len * t + S.x * k, a[1] + D.y * len * t + S.y * k - 0.10 * len * t * t, a[2] + D.z * len * t + S.z * k] }
  limb(b, [0, 0.3, 0.65, 1].map(at), r, r * 0.35, 5, o); for (let i = 0; i < twigs; i++) { const t = 0.25 + 0.72 * (i + rnd() * 0.6) / twigs, p = at(t), q = V(rnd() - 0.5, rnd() - 0.4, rnd() - 0.5).normalize().multiplyScalar(0.75).add(D).normalize(), l = len * (0.16 + 0.30 * rnd()) * (1.15 - t * 0.6); limb(b, [p, [p[0] + q.x * l * 0.5, p[1] + q.y * l * 0.5, p[2] + q.z * l * 0.5], [p[0] + q.x * l, p[1] + (q.y - 0.12) * l, p[2] + q.z * l]], r * 0.36, 0.0025, 3, o) }
}
/**
 * Fallen tree along x, middle at (0, r, 0): bark, one end torn out with its roots or sawn, the other sawn or snapped, snow along the top. L: the layers of geo.js.
 */
export function log(b, L, { len, r, seed, root = false, snapped = false, seg = 14, step = 0.42, tone = 0xbcbcbc, snow }) {
  const rnd = createRng(seed), n1 = noise3(seed + 5), hx = len / 2, n = Math.max(2, Math.round(len / step)), rad = (x, a) => r * (1 - 0.10 * (x + hx) / len) * (1 + 0.055 * n1(x * 1.1, Math.cos(a) * 1.6, Math.sin(a) * 1.6) + 0.02 * n1(x * 5, a * 2, 1)) * (root ? 1 + 0.38 * Math.exp(-(x + hx) / 0.30) * (0.7 + 0.5 * Math.sin(a * 4 + seed)) : 1)
  const st = b.tint(b.style({ layer: L.bark, color: tone, rust: 0 })), first = b.count, jag = Array.from({ length: seg }, () => rnd()), end = (j) => (snapped ? hx - 0.42 * Math.pow(jag[j % seg], 1.6) : hx), P = (x, a) => { const q = rad(x, a); return [x, r - Math.cos(a) * q, Math.sin(a) * q] }, A = (j) => j / seg * Math.PI * 2
  for (let i = 0; i <= n; i++) for (let j = 0; j <= seg; j++) { const a = A(j), x = i === n ? end(j) : Math.min(-hx + len * i / n, end(j)), p = P(x, a), e = (rad(x, a + 0.05) - rad(x, a - 0.05)) / 0.1 / r; b.vert(p[0], p[1], p[2], 0, -Math.cos(a) - Math.sin(a) * e, Math.sin(a) - Math.cos(a) * e, a * r, x + hx, st) }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = first + i * (seg + 1) + j; b.quadI(a, a + seg + 1, a + seg + 2, a + 1) } b.sized(first)
  const face = (s) => { b.push(new THREE.Matrix4().makeRotationZ(-s * Math.PI / 2).setPosition(s * hx, r, 0)); b.disc(0, s > 0 ? 0 : 0, 0, r * (s > 0 ? 0.9 : 1), seg, { color: 0xc4b8a4 }, (a) => rad(s * hx, s > 0 ? a : Math.PI - a) / r / (s > 0 ? 0.9 : 1)); b.pop() }
  if (!root) face(-1); if (!snapped) face(1); else { // splinters: long pale teeth round a hollow
    const w = b.tint(b.style({ layer: L.boards, color: 0xe0c49a, rust: 0 })), f0 = b.count, ring = (k, back, m) => Array.from({ length: seg + 1 }, (_, j) => { const a = A(j), p = P(hx - 0.2, a), x = m ? hx - back - 0.34 * rnd() : end(j); return b.vert(x, r + (p[1] - r) * k, p[2] * k, 0.8, (p[1] - r) * 1.2, p[2] * 1.2, x, a * r * k, w) }), a0 = ring(0.985, 0, 0), a1 = ring(0.62, 0.10, 1), a2 = ring(0.26, -0.06, 1), c = b.vert(hx - 0.22, r, 0, 1, 0, 0, hx, 0, w)
    for (let j = 0; j < seg; j++) { b.outQuad(a0[j], a0[j + 1], a1[j + 1], a1[j], 1, 0, 0); b.outQuad(a1[j], a1[j + 1], a2[j + 1], a2[j], 1, 0, 0); b.outTri(a2[j], a2[j + 1], c, 1, 0, 0) } b.sized(f0)
  }
  if (snow) { // lies in a soft uneven ridge and has slid off here and there
    const w = b.tint(b.style(snow)), f0 = b.count, m = seg > 9 ? 7 : 3, nn = seg > 9 ? Math.round(len / 0.2) : n, x0 = -hx + (root ? 0.25 : 0.05), x1 = hx - (snapped ? 0.45 : 0.05)
    for (let i = 0; i <= nn; i++) for (let j = 0; j <= m; j++) { const x = lerp(x0, x1, i / nn), k = j / m * 2 - 1, wide = 0.98 + 0.30 * n1(x * 1.4, 3, 8), a = Math.PI + k * wide, top = (0.085 + 0.075 * n1(x * 0.9, 8, 2) + 0.03 * n1(x * 4, k * 2, 5)) * Math.pow(Math.max(0, 1 - k * k), 0.55) * Math.min(1, Math.min(i, nn - i) / 2 + 0.1) - 0.018, q = rad(x, a) + top; b.vert(x, r - Math.cos(a) * q, Math.sin(a) * q, 0.2 * n1(x * 3, k, 9), 1 - 0.55 * k * k, k * 0.95, x, k * wide * r, w) }
    for (let i = 0; i < nn; i++) for (let j = 0; j < m; j++) { const a = f0 + i * (m + 1) + j; b.outQuad(a, a + m + 1, a + m + 2, a + 1, 0, 1, (j + 0.5) / m * 2 - 1) } b.sized(f0)
  }
}
/** The roots of a fallen tree at its thick end (-x), with the soil they tore up. */
export function roots(b, L, { len, r, seed, n = 13, tone = 0xa89c90 }) {
  const rnd = createRng(seed + 40), o = { layer: L.bark, color: tone, rust: 0 }, x0 = -len / 2 + 0.05, s = boulder(0.55, 1.05, 1.15, seed + 3); b.push(new THREE.Matrix4().makeTranslation(x0 - 0.12, -0.05, 0)); b.geom(s.make(4), { layer: L.bark, color: 0xa08c74, rust: 0 }); b.pop()
  for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.7) / n * Math.PI * 2, l = 0.42 + 0.42 * rnd(), c = Math.cos(a), q = Math.sin(a), t = 0.028 + 0.04 * rnd(), p = (k, out, w) => [x0 - 0.10 - out, r + c * k + w * q, q * k - w * c], w = (rnd() - 0.5) * 0.3; if (c < -0.55) continue
    limb(b, [p(r * 0.7, -0.08, 0), p(r * 1.05, 0.04, 0), p(r * 1.0 + l * 0.45, 0.14 + rnd() * 0.12, w * 0.5), p(r * 1.0 + l * 0.85, 0.10 + rnd() * 0.3, w), p(r + l, 0.22 + rnd() * 0.4, w * 1.6)], t, 0.006, 5, o); if (i % 2) limb(b, [p(r * 1.0 + l * 0.4, 0.14, w * 0.5), p(r + l * 0.7, 0.35, w - 0.12), p(r + l * 0.8, 0.5, w - 0.25)], t * 0.45, 0.003, 4, o) }
}
/** Lump of broken cast concrete filling w x h x d: hard faces, sharp corners broken off. Every triangle has its own flat face and its own place in the picture. */
export function shard(w, h, d, seed) {
  const r = createRng(seed), n1 = noise3(seed + 1), H = V(w / 2, h / 2, d / 2), pl = []; const put = (x, y, z, k) => pl.push([V(x, y, z).normalize(), k])
  for (const s of [-1, 1]) { put(s, r.range(-0.12, 0.12), r.range(-0.12, 0.12), 0.98); put(r.range(-0.10, 0.10), s, r.range(-0.10, 0.10), 0.98); put(r.range(-0.12, 0.12), r.range(-0.12, 0.12), s, 0.98) } for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(); put(Math.cos(a), r.range(-0.7, 0.9), Math.sin(a), r.range(1.14, 1.42)) }
  const at = (u) => { let m = 0; for (const [n, k] of pl) { const q = u.dot(n) / k; if (q > 0) m = Math.max(m, q) } const p = u.clone().multiplyScalar(1 / m).multiply(H); return p.addScaledVector(u, 0.05 * n1(p.x * 3.1, p.y * 3.1, p.z * 3.1) + 0.025 * n1(p.x * 9, p.y * 9 + 4, p.z * 9)) }
  return { make(n) {
    const s = sphere(n), q = s.v.map(at), P = [], N = [], U = [], a = V(), b = V(), c = V(), soft = q.map(() => V()); for (let i = 0; i < s.idx.length; i += 3) { const t = [0, 1, 2].map((e) => s.idx[i + e]); c.crossVectors(a.copy(q[t[1]]).sub(q[t[0]]), b.copy(q[t[2]]).sub(q[t[0]])); for (const e of t) soft[e].add(c) } for (const m of soft) m.normalize().multiplyScalar(1.4) // edges a little worn
    for (let i = 0; i < s.idx.length; i += 3) { const t = [q[s.idx[i]], q[s.idx[i + 1]], q[s.idx[i + 2]]]; c.crossVectors(a.copy(t[1]).sub(t[0]), b.copy(t[2]).sub(t[0])).normalize(); const X = Math.abs(c.x), Y = Math.abs(c.y), Z = Math.abs(c.z); for (const [e, p] of t.entries()) { const m = soft[s.idx[i + e]]; P.push(p.x, p.y + h / 2, p.z); N.push(c.x + m.x, c.y + m.y, c.z + m.z); U.push(...(Y > X && Y > Z ? [p.x, p.z] : X > Z ? [p.z, p.y] : [p.x, p.y]).map((v) => v + seed * 0.37)) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g
  } }
}
