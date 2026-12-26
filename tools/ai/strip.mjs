// Top-down film strip of a match, to judge spreading, flanking and fights.
//   node tools/ai/strip.mjs out.png [seed] [map] [from] [gap between pictures] [difficulty]
// Dot = bot (ring when in cover or holding), short line = view, thin line = last seconds of walking,
// bright line = shooting at someone, cross = death.
import { createGame } from './boot.mjs'
import { writePng } from './png.mjs'
import * as THREE from 'three'
const [out = 'shots/ai/strip.png', seed = 1, map = 'live', from = 0, gap = 3, difficulty = 'regular'] = process.argv.slice(2)
const g = await createGame({ seed: Number(seed), map, difficulty }), b = g.world.bounds, S = 7, COLS = 3, ROWS = 4
const w = Math.ceil((b.max.x - b.min.x) * S), h = Math.ceil((b.max.z - b.min.z) * S), W = w * COLS + 6 * (COLS - 1), H = h * ROWS + 6 * (ROWS - 1)
const img = Buffer.alloc(W * H * 3, 0), base = Buffer.alloc(w * h * 3), v = new THREE.Vector3()
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  let top = 0; const X = b.min.x + x / S, Z = b.min.z + y / S
  for (const c of g.physics.colliders) { if (!c.blocksMove || c.aabb.max.y < 0.3 || c.aabb.min.y > 2.2 || X < c.aabb.min.x || X > c.aabb.max.x || Z < c.aabb.min.z || Z > c.aabb.max.z) continue; v.set(X, THREE.MathUtils.clamp(c.center.y, c.aabb.min.y, c.aabb.max.y), Z).sub(c.center).applyQuaternion(c.inv); if (Math.abs(v.x) <= c.half.x && Math.abs(v.z) <= c.half.z) top = Math.max(top, c.aabb.max.y) }
  const k = 22 + (top > 0 ? 34 + Math.min(40, top * 14) : 0); base.fill(k, (y * w + x) * 3, (y * w + x) * 3 + 3)
}
let ox = 0, oy = 0
const px = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const o = ((y + oy) * W + x + ox) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2] }
const P = (x, z) => [Math.round((x - b.min.x) * S), Math.round((z - b.min.z) * S)]
const line = (x0, z0, x1, z1, c) => { const a = P(x0, z0), q = P(x1, z1), n = Math.max(Math.abs(q[0] - a[0]), Math.abs(q[1] - a[1]), 1); for (let i = 0; i <= n; i++) px(Math.round(a[0] + (q[0] - a[0]) * i / n), Math.round(a[1] + (q[1] - a[1]) * i / n), c) }
const disc = (x, z, r, c, ring) => { const p = P(x, z); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d <= r && (!ring || d > r - 1.6)) px(p[0] + i, p[1] + j, c) } }
const trail = new Map(), shots = [], dead = []
g.events.on('shot', ({ shooter, traces }) => shots.push([g.time.now, shooter.position.x, shooter.position.z, traces[0].end.x, traces[0].end.z, shooter.team]))
g.events.on('kill', ({ victim }) => dead.push([g.time.now, victim.position.x, victim.position.z, victim.team]))
const col = { blue: [90, 170, 255], red: [255, 110, 70] }, dim = { blue: [40, 90, 150], red: [150, 60, 35] }
for (let k = 0; k < COLS * ROWS; k++) {
  const until = Number(from) + gap * (k + 1)
  while (g.time.now < until) { g.tick(1 / 60); if (g.time.frame % 6 === 0) for (const a of g.actors.list) { let t = trail.get(a); if (!t) trail.set(a, (t = [])); t.push([g.time.now, a.position.x, a.position.z, a.alive]) } }
  ox = (k % COLS) * (w + 6); oy = Math.floor(k / COLS) * (h + 6)
  for (let y = 0; y < h; y++) base.copy(img, ((y + oy) * W + ox) * 3, y * w * 3, (y + 1) * w * 3)
  for (const s of shots) if (s[0] > until - 0.6) line(s[1], s[2], s[3], s[4], s[5] === 'blue' ? [150, 215, 255] : [255, 190, 130])
  for (const a of g.actors.list) { const t = trail.get(a).filter((q) => q[0] > until - gap); for (let i = 1; i < t.length; i++) if (t[i][3] && t[i - 1][3] && Math.hypot(t[i][1] - t[i - 1][1], t[i][2] - t[i - 1][2]) < 2) line(t[i - 1][1], t[i - 1][2], t[i][1], t[i][2], dim[a.team]) }
  for (const d of dead) if (d[0] > until - gap) { const p = P(d[1], d[2]); for (let i = -4; i <= 4; i++) { px(p[0] + i, p[1] + i, [255, 255, 255]); px(p[0] + i, p[1] - i, [255, 255, 255]) } }
  for (const a of g.actors.list) if (a.alive) { const br = g.ai.brains.get(a), x = a.position.x, z = a.position.z; line(x, z, x - Math.sin(a.yaw) * 2.6, z - Math.cos(a.yaw) * 2.6, [255, 255, 200]); disc(x, z, 4, col[a.team], br && ['hide', 'hold', 'peek'].includes(br.mode)) }
}
writePng(out, W, H, img); console.log(out, W, H, 'score', JSON.stringify(g.match.scores), 'at', g.time.now.toFixed(1))
