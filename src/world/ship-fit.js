import * as THREE from 'three'
import { L } from './geo.js'
import { FIT } from './ship-parts.js'
import { ROOM } from './ship-parts-room.js'
import { S, GREY } from './ship-skin.js'
import { PAINT, plating } from './ship-shape.js'

// Small things that are bolted to a warship. Every function draws into builder b, in the frame that is set there; -z is the wall, +z points at you.
export const TRIM = { color: PAINT.trim, rust: 0.4 }, ICE = { layer: L.wrap, color: 0xffffff, rust: 8 }, PIPE = { layer: S.steel, color: 0xa7b0b5, rust: 0.4, metal: 0 }, BRASS = { layer: S.steel, color: 0xb98a3a, rust: 0, metal: 0, rough: -0.2 }
const quadFit = (b, st, x0, y0, x1, y1, z, u0, v0, u1, v1, n = [0, 0, 1]) => { const v = [[x0, y0, u0, v0], [x1, y0, u1, v0], [x1, y1, u1, v1], [x0, y1, u0, v1]].map(([x, y, u, w]) => b.vert(x, y, z, ...n, u, w, st, x - x0, y - y0, x1 - x, y1 - y)); b.quadI(...v) }
/** Where a part lies: place in the picture, and which picture. What shines in the pictures of the rooms does so by itself. */
const find = (name) => (FIT[name] ? [FIT[name], S.fit, 0] : [ROOM[name], S.room, 1.7])
/**
 * A part from the fittings picture standing on the wall: front with the picture, sides in its edge colour. o: w, h (metres), d how far it stands out,
 * stretch: [[u0, u1], ...] the strips (0..1 of the width) that take up extra width, so that wheels stay round.
 */
export function panel(b, name, x, y, o = {}) {
  let [[u0, v0, u1, v1, W, HH], layer, glow] = find(name); if (o.crop) { const [a, c, e, g] = o.crop, U = u1 - u0, V = v1 - v0; [u0, v0, u1, v1, W, HH] = [u0 + U * a, v0 + V * c, u0 + U * e, v0 + V * g, W * (e - a), HH * (g - c)] } // crop: only this piece of it
  const h = o.h || HH, k = h / HH, w = o.w || W * k, d = o.d ?? 0.02, z = (o.z || 0) + d, st = b.tint(b.style({ layer, color: o.color ?? GREY, rust: o.snow ?? 0, metal: o.glow ?? glow, rough: o.rough ?? 0 })), X0 = x - w / 2, Y0 = y - h / 2, first = b.count
  const cuts = [0, 1], extra = w - W * k; for (const [p, q] of o.stretch || []) cuts.push(p, q); cuts.sort((p, q) => p - q); const n = (o.stretch || []).length; let at = X0
  for (let i = 0; i < cuts.length - 1; i++) { const [p, q] = [cuts[i], cuts[i + 1]], wide = n ? (q - p) * W * k + ((o.stretch || []).some((s) => s[0] === p) ? extra / n : 0) : w; quadFit(b, st, at, Y0, at + wide, Y0 + h, z, u0 + (u1 - u0) * p, v0, u0 + (u1 - u0) * q, v1); at += wide }
  if (d > 0.012 && !o.flat) { const e = 0.012 / 4, s = (p, q, n, t) => { const v = [[p, z, 0], [q, z, 1], [q, z - d, 1], [p, z - d, 0]].map(([c, zz, i]) => b.vert(c[0], c[1], zz, ...n, t ? u0 + e + zz * 0.02 : u0 + (u1 - u0) * i, t ? v0 + (v1 - v0) * i : v0 + e + zz * 0.02, st)); b.outQuad(...v, ...n) }; s([X0, Y0], [X0, Y0 + h], [-1, 0, 0], 1); s([X0 + w, Y0], [X0 + w, Y0 + h], [1, 0, 0], 1); s([X0, Y0], [X0 + w, Y0], [0, -1, 0], 0); s([X0, Y0 + h], [X0 + w, Y0 + h], [0, 1, 0], 0) }
  return b.sized ? b.sized(first) : b
}
/** Strip that repeats along x (tread plate, cables, hazard, rope, chain): from x0 to x1, y0 to y1. */
export function strip(b, name, x0, x1, y0, y1, z, o = {}) {
  const [[u0, v1_, u1, v1, W, H0], layer] = find(name), cut = o.cut ?? 1, v0 = v1 - (v1 - v1_) * cut, HH = H0 * cut, k = (y1 - y0) / HH, len = W * k, st = b.tint(b.style({ layer, color: o.color ?? GREY, rust: o.snow ?? 0, metal: 0 })); let x = x0, off = (o.shift || 0) % len
  while (x < x1 - 1e-4) { const w = Math.min(len - off, x1 - x), a = u0 + (u1 - u0) * off / len, c = u0 + (u1 - u0) * (off + w) / len; quadFit(b, st, x, y0, x + w, y1, z, a, v0, c, v1); x += w; off = 0 }
}
/** Rust running down the plating: goes to the builder R of the pictures that are laid over by multiplying. at(dx, dy) gives [x, y, z]. */
export function run(R, name, at, w, h, k = 1, rows = 1) { const [u0, v0, u1, v1] = FIT[name], st = R.tint(R.style({ layer: S.fit, color: GREY, metal: k })), e = 0.002; for (let i = 0; i < rows; i++) { const t0 = i / rows, t1 = (i + 1) / rows, v = [[-0.5, t1], [0.5, t1], [0.5, t0], [-0.5, t0]].map(([s, t]) => { const [p, n] = at(s * w, -t * h); return R.vert(...p, ...n, s < 0 ? u0 + e : u1 - e, v1 - e - (v1 - v0 - 2 * e) * t, st) }), n = at(0, -h / 2)[1]; R.outQuad(...v, ...n) } }
/** Porthole with a real ring round it. */
export function porthole(b, x, y, lit, o = {}) {
  panel(b, lit ? 'portlit' : 'portdark', x, y, { h: o.size || 0.5, d: 0.006, flat: true, glow: lit ? o.glow ?? 1 : 0 })
  if (o.ring !== false) { const k = (o.size || 0.5) / 0.5; b.at(x, y, 0.004, 0, () => { b.lathe(0, 0, 0, [[0.152 * k, 0.028], [0.170 * k, 0.034], [0.204 * k, 0.030], [0.212 * k, 0]], 18, { layer: S.steel, ...TRIM, metal: 0 }) }, Math.PI / 2) }
}
/** Pipe along points with a clamp every so often and round corners. */
export function pipe(b, pts, r = 0.03, o = PIPE, seg = 8) { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); b.bar(p, q, r, seg, o); if (i) b.geom(new THREE.SphereGeometry(r * 1.12, seg, 5).translate(...p), { ...o, uv: r * 6 }); const n = Math.floor(l / 1.1); for (let k = 1; k <= n; k++) { const t = (k - 0.5) / n, m = p.map((c, j) => c + (q[j] - c) * t), e = p.map((c, j) => (q[j] - c) / l * 0.018); b.bar(m.map((c, j) => c - e[j]), m.map((c, j) => c + e[j]), r * 1.35, seg, { ...o, color: 0x6d777d }) } } }
/** Hand wheel, standing on +z. */
export function handwheel(b, x, y, z, r = 0.1, o = { color: 0x8c3226 }) { b.at(x, y, z, 0, () => { b.geom(new THREE.TorusGeometry(r, r * 0.13, 6, 18), { layer: S.steel, rust: 0, metal: 0, ...o, uv: 0.4 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; b.bar([0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], r * 0.08, 4, { rust: 0, ...o }) } b.bar([0, 0, -0.08], [0, 0, 0.015], r * 0.16, 6, PIPE) }) }
/** Life buoy with rope round it, flat on the wall. */
export function lifebuoy(b, x, y, z = 0.05) { b.at(x, y, z, 0, () => { b.geom(new THREE.TorusGeometry(0.29, 0.062, 8, 28), { layer: S.steel, color: 0xd8642c, rust: 0.5, metal: 0, uv: 0.7 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4 - 0.17; b.push(new THREE.Matrix4().makeRotationZ(a)); b.geom(new THREE.TorusGeometry(0.29, 0.065, 8, 5, 0.34), { layer: S.steel, color: 0xe8e6dd, rust: 0, metal: 0, uv: 0.7 }); b.pop(); const p = (t, r) => [Math.cos(t) * r, Math.sin(t) * r, 0.02], A = a + 0.17; for (let j = 0; j < 4; j++) b.tube(p(A + j * Math.PI / 8, 0.355 + 0.03 * Math.sin(j * Math.PI / 4)), p(A + (j + 1) * Math.PI / 8, 0.355 + 0.03 * Math.sin((j + 1) * Math.PI / 4)), 0.009, 5, { layer: S.steel, color: 0xc9b98e, rust: 0, metal: 0 }) } }) }
/** Icicles along x from x0 to x1, hanging from y. */
export function icicles(b, rng, x0, x1, y, z, { per = 9, long = 0.22, thick = 0.011 } = {}) { const n = Math.round((x1 - x0) * per); for (let i = 0; i < n; i++) { const x = x0 + (i + rng()) / n * (x1 - x0), t = 0.5 + 0.5 * Math.sin(x * 3.1 + y) * Math.sin(x * 1.3 + 2), l = long * (0.15 + 0.85 * rng() * rng() + 0.5 * t * rng()), r = thick * (0.5 + 0.7 * rng()) * (0.6 + l / long * 0.5); b.lathe(x, y - l, z + (rng() - 0.5) * 0.02, [[0.0008, 0], [r * 0.55, l * 0.5], [r, l * 0.9], [r * 1.5, l]], 5, ICE) } }
/** Bulkhead lamp behind a wire cage: glow only; the light itself comes from K.lamp. */
export function cageLamp(b, color, glow = 9) {
  const g = { layer: S.glow, color, metal: glow, rust: 0 }; b.slab(-0.10, -0.15, 0, 0.10, 0.11, 0.035, TRIM); b.lathe(0, -0.10, 0.095, [[0, 0], [0.035, 0.004], [0.058, 0.03], [0.060, 0.12]], 10, g); b.lathe(0, 0.02, 0.095, [[0.078, 0], [0.078, 0.035], [0.05, 0.06], [0, 0.065]], 10, { layer: S.steel, ...TRIM, metal: 0 })
  b.bar([0, 0.055, 0.02], [0, 0.055, 0.095], 0.022, 6, TRIM); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, c = Math.cos(a) * 0.074, d = Math.sin(a) * 0.074; b.bar([c, 0.02, 0.095 + d], [c, -0.09, 0.095 + d], 0.0045, 4, TRIM); b.bar([c, -0.09, 0.095 + d], [c * 0.2, -0.122, 0.095 + d * 0.2], 0.0045, 4, TRIM) } for (const y of [-0.02, -0.07]) for (let i = 0; i < 8; i++) { const p = (j) => [Math.cos(j * Math.PI / 4) * 0.074, y, 0.095 + Math.sin(j * Math.PI / 4) * 0.074]; b.bar(p(i), p(i + 1), 0.0038, 4, TRIM) }
}
/** Point on the plating and its outward direction, for things laid on the hull. k: side, off: how far out. */
export function onHull(x, y, k, off = 0.008) { const p = plating(x, k, y), a = plating(x + 0.1, k, y), c = plating(x, k, y - 0.1), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [c[0] - p[0], c[1] - p[1], c[2] - p[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l); if (n[2] * k < 0) n = n.map((q) => -q); return [p.map((q, i) => q + n[i] * off), n] }
/** A picture bent round the plating (name, number, marks). */
export function onPlating(b, name, x, y, k, h, o = {}) {
  const [u0, v0, u1, v1, W, HH] = FIT[name], w = h * W / HH, nx = o.seg || 6, st = b.tint(b.style({ layer: S.fit, color: o.color ?? GREY, rust: 0, metal: 0 })), at = (i, j) => { const t = i / nx, [p, n] = onHull(x - k * -1 * w * (t - 0.5), y + (j / 2 - 0.5) * h, k, 0.01); return b.vert(...p, ...n, u0 + (u1 - u0) * t, v0 + (v1 - v0) * j / 2, st) }
  for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) b.outQuad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), ...onHull(x, y, k)[1])
}
