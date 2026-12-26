import * as THREE from 'three'
import { createRng } from '../core/rng.js'

// What is printed on wrapping paper. Eight patterns, 42 cm wide, that repeat without a seam.
// Red = first ink, green = second ink, blue = foil. The colours are chosen per present in wraps.js.
export const PRINT = { stripes: 0, holly: 1, flakes: 2, stars: 3, plaid: 4, knit: 5, trees: 6, baubles: 7 }
const N = 512, A = '#f00', B = '#0f0', F = '#0ff'        // F: second ink in foil

export function createPrints() {
  const c = document.createElement('canvas'); c.width = N; c.height = N * 8; const g = c.getContext('2d', { willReadFrequently: true }), rng = createRng(825); g.fillStyle = '#000'; g.fillRect(0, 0, N, N * 8); g.lineCap = 'round'; g.lineJoin = 'round'
  /** Draws fn at x, y and again on the other side of every border it crosses. */
  const put = (l, x, y, r, a, s, fn) => { g.save(); g.beginPath(); g.rect(0, l * N, N, N); g.clip(); for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx < -r * 1.6 || x + dx > N + r * 1.6 || y + dy < -r * 1.6 || y + dy > N + r * 1.6) continue; g.save(); g.translate(x + dx, l * N + y + dy); g.rotate(a); g.scale(s, s); fn(); g.restore() } g.restore() }
  /** Places spread evenly but not in rows. */
  const spread = (n, gap) => { const out = []; for (let t = 0; t < 4000 && out.length < n; t++) { const p = [rng() * N, rng() * N]; if (out.every((q) => { const dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); return Math.hypot(Math.min(dx, N - dx), Math.min(dy, N - dy)) > gap })) out.push(p) } return out }
  const dot = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
  const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke() }
  const star = (r, k, n, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q) } g.fill() }
  // 0 diagonal stripes, a broad one between two hair lines
  g.save(); g.beginPath(); g.rect(0, 0, N, N); g.clip(); for (let i = -8; i < 16; i++) { const x = i * 128; const bar = (o, w, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + o, 0); g.lineTo(x + o + w, 0); g.lineTo(x + o + w - N, N); g.lineTo(x + o - N, N); g.fill() }; bar(0, 52, A); bar(66, 7, F); bar(107, 7, F) } g.restore()
  // 1 holly
  const leaf = () => { g.fillStyle = A; g.beginPath(); g.moveTo(0, 0); for (const s of [1, -1]) { const q = s > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]; for (const i of q) { const y0 = -8 - i * 17, y1 = -8 - (i + 1) * 17, a = s > 0 ? y0 : y1, b = s > 0 ? y1 : y0, w = [15, 20, 17, 9][i] * s; g.quadraticCurveTo(w * 0.5, (a + b) / 2, w * 1.25, b) } if (s > 0) g.lineTo(0, -88) } g.closePath(); g.fill(); line([[0, -6], [0, -78]], 2.4, '#000'); for (let i = 1; i < 5; i++) for (const s of [-1, 1]) line([[0, -10 - i * 14], [s * 9, -18 - i * 14]], 1.6, '#000') }
  for (const [x, y] of spread(13, 118)) put(1, x, y, 90, rng() * 6.28, rng.range(0.62, 0.86), () => { for (const a of [-0.95, 0.15, 1.2]) { g.save(); g.rotate(a); leaf(); g.restore() } for (const [u, v] of [[-9, 8], [10, 7], [1, -6]]) { dot(u, v, 10.5, '#000'); dot(u, v, 9, B); dot(u - 3, v - 3, 2.2, '#000') } })
  for (const [x, y] of spread(60, 42)) put(1, x, y, 6, 0, 1, () => dot(0, 0, 2.4, B))
  // 2 snowflakes
  const flake = (k) => { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); line([[0, 0], [0, -46]], 4.2, A); for (const [y, l] of k) for (const s of [-1, 1]) line([[0, -y], [s * l * 0.80, -y - l * 0.62]], 3.2, A); g.restore() } star(9, 0.6, 6, A) }
  const KINDS = [[[18, 15], [31, 13]], [[14, 9], [24, 17], [37, 8]], [[22, 20], [36, 11]]]; spread(15, 104).forEach(([x, y], i) => put(2, x, y, 60, rng() * 6, [1.15, 0.72, 0.48][i % 3], () => flake(KINDS[i % 3]))); for (const [x, y] of spread(90, 34)) put(2, x, y, 5, 0, 1, () => dot(0, 0, rng.range(1.5, 3.6), rng() < 0.3 ? F : A))
  // 3 stars in foil
  spread(26, 74).forEach(([x, y], i) => put(3, x, y, 40, rng() * 6, [1, 0.62, 0.4][i % 3], () => { star(32, 0.40, 5, F); star(20, 0.40, 5, '#033'); star(17, 0.4, 5, F) })); for (const [x, y] of spread(110, 30)) put(3, x, y, 4, 0, 1, () => dot(0, 0, 2.0, A))
  // 4 plaid: two layers of threads
  { const im = g.getImageData(0, 4 * N, N, N), d = im.data, band = (u) => { u = u % 256; return [u < 84 ? 1 : u > 150 && u < 176 ? 0.8 : 0, (u > 112 && u < 118) || (u > 208 && u < 214) ? 1 : 0] }; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = band(x), b = band(y), t = ((x + y) >> 1) % 4 < 2 ? 1 : 0, i = (y * N + x) * 4; d[i] = 255 * (a[0] * 0.5 + b[0] * 0.5) * (a[0] && b[0] ? 1 : 0.72 + 0.28 * t); d[i + 1] = 255 * Math.max(a[1] * (t ? 1 : 0.55), b[1] * (t ? 0.55 : 1)); d[i + 3] = 255 } g.putImageData(im, 0, 4 * N) }
  // 5 knitted pattern in squares of 8
  { const Q = 8, sq = (x, y, col) => { g.fillStyle = col; const X = ((x % 64) + 64) % 64, Y = ((y % 64) + 64) % 64; g.fillRect(X * Q + 0.6, 5 * N + Y * Q + 0.6, Q - 1.2, Q - 1.2) }, art = (rows, x0, y0, col) => rows.forEach((r, y) => [...r].forEach((q, x) => q === '#' && sq(x0 + x, y0 + y, col)))
    const DEER = ['#.#...........', '#.#.#.........', '.###..........', '..##..........', '.####.........', '...###........', '...#########..', '....########.#', '....########..', '....########..', '....##...##...', '....#.....#...', '....#.....#...', '...##....##...'], TREE = ['....#....', '...###...', '..#####..', '...###...', '..#####..', '.#######.', '...###...', '.#######.', '#########', '....#....', '....#....']
    for (let i = 0; i < 4; i++) { art(DEER, i * 16 + 1, 4, A); art(TREE, i * 16 + 3, 38, A) } for (let x = 0; x < 64; x++) { const z = Math.abs((x % 8) - 4); for (const y of [22, 23]) sq(x, y + z, B); sq(x, 31, x % 2 ? A : B); sq(x, 52 + (x % 2), A); sq(x, 55, B); sq(x, 58 + Math.abs((x % 4) - 2), A); sq(x, 0, x % 2 ? A : '#000'); if (x % 8 === 0) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) sq(x + a, 34 + b, B) } }
  // 6 small trees, drawn with a brush
  spread(22, 82).forEach(([x, y]) => put(6, x, y, 50, rng.range(-0.12, 0.12), rng.range(0.7, 1), () => { for (let i = 0; i < 5; i++) { const w = 9 + i * 6.5, yy = -34 + i * 14; line([[-w, yy + 9 + rng() * 2], [0, yy - 3], [w, yy + 9 + rng() * 2]], 5, A) } line([[0, -40], [0, 44]], 3, A); g.save(); g.translate(0, -43); star(9, 0.42, 5, F); g.restore() })); for (const [x, y] of spread(80, 34)) put(6, x, y, 4, 0, 1, () => dot(0, 0, 2.2, B))
  // 7 baubles on threads
  spread(15, 108).forEach(([x, y], i) => put(7, x, y, 90, 0, rng.range(0.75, 1.05), () => { line([[0, -90], [0, -38]], 1.6, F); dot(0, 0, 32, A); g.fillStyle = F; g.fillRect(-7, -40, 14, 9); g.save(); g.beginPath(); g.arc(0, 0, 32, 0, 7); g.clip(); if (i % 3 === 0) for (const v of [-11, 11]) { g.fillStyle = '#000'; g.fillRect(-40, v - 4, 80, 8); g.fillStyle = B; g.fillRect(-40, v - 2.5, 80, 5) } else if (i % 3 === 1) { line(Array.from({ length: 9 }, (_, k) => [-36 + k * 9, k % 2 ? -8 : 8]), 6, B) } else { g.save(); star(19, 0.42, 6, F); g.restore() } g.restore() })); for (const [x, y] of spread(50, 44)) put(7, x, y, 8, 0, 1, () => star(5, 0.35, 4, F))
  const im = g.getImageData(0, 0, N, N * 8), t = new THREE.DataArrayTexture(new Uint8Array(im.data.buffer), N, N, 8); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t
}
