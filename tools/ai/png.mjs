// Small PNG writer and top-down heat map painter, without packages.
import zlib from 'node:zlib'
import fs from 'node:fs'
import path from 'node:path'
import * as THREE from 'three'
const crcT = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
export function writePng(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w * 3; x++) raw[y * (w * 3 + 1) + 1 + x] = rgb[y * w * 3 + x] }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), 4 + b.length); return o }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}
/** Blue and red presence as colour, deaths as crosses, kill lines optional, solid boxes in grey (lighter is taller). */
export function heatMap(file, ctx, stats, { scale = 12, lines = false, points = [], paths = [] } = {}) {
  const b = ctx.world.bounds, w = Math.ceil((b.max.x - b.min.x) * scale), h = Math.ceil((b.max.z - b.min.z) * scale)
  const img = new Float32Array(w * h * 3), v = new THREE.Vector3()
  const floor = new Float32Array(w * h).fill(-1)
  for (const c of ctx.physics.colliders) {
    if (!c.blocksMove || c.aabb.max.y < 0.3 || c.aabb.min.y > 2.2) continue
    const x0 = Math.max(0, Math.floor((c.aabb.min.x - b.min.x) * scale)), x1 = Math.min(w - 1, Math.ceil((c.aabb.max.x - b.min.x) * scale)), z0 = Math.max(0, Math.floor((c.aabb.min.z - b.min.z) * scale)), z1 = Math.min(h - 1, Math.ceil((c.aabb.max.z - b.min.z) * scale))
    for (let y = z0; y <= z1; y++) for (let x = x0; x <= x1; x++) {
      v.set(b.min.x + x / scale, THREE.MathUtils.clamp(c.center.y, c.aabb.min.y, c.aabb.max.y), b.min.z + y / scale).sub(c.center).applyQuaternion(c.inv)
      if (Math.abs(v.x) <= c.half.x && Math.abs(v.z) <= c.half.z) floor[y * w + x] = Math.max(floor[y * w + x], c.aabb.max.y)
    }
  }
  const top = Math.max(0.5, ...[...stats.heat.blue].sort((x, y) => y - x).slice(Math.floor(stats.W * stats.H * 0.01), Math.floor(stats.W * stats.H * 0.01) + 1))
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 3, f = floor[y * w + x], g = f < 0 ? 14 : 45 + Math.min(60, f * 15)
    const i = Math.min(stats.H - 1, Math.floor(y / scale / stats.CELL)) * stats.W + Math.min(stats.W - 1, Math.floor(x / scale / stats.CELL))
    const B = Math.sqrt(Math.min(1, stats.heat.blue[i] / top)), R = Math.sqrt(Math.min(1, stats.heat.red[i] / top))
    img[o] = g + R * 215; img[o + 1] = g + (R + B) * 55; img[o + 2] = g + B * 215
  }
  const dot = (x, z, r, c) => { const px = Math.round((x - b.min.x) * scale), pz = Math.round((z - b.min.z) * scale); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = px + i, Y = pz + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { const o = (Y * w + X) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2] } } }
  const line = (x0, z0, x1, z1, c) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) * scale); for (let i = 0; i <= n; i++) dot(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, 0, c) }
  if (lines) for (const [ax, az, vx, vz, t] of stats.killLines) line(ax, az, vx, vz, t === 'blue' ? [110, 190, 255] : [255, 150, 110])
  for (const [x, z, t] of stats.deathsAt) dot(x, z, 2, t === 'blue' ? [180, 225, 255] : [255, 205, 170])
  for (const p of paths) for (let i = 1; i < p.pts.length; i++) line(p.pts[i - 1][0], p.pts[i - 1][1], p.pts[i][0], p.pts[i][1], p.c)
  for (const p of points) dot(p[0], p[1], 3, p[2])
  const out = Buffer.alloc(w * h * 3); for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, img[i]))
  writePng(file, w, h, out)
}
