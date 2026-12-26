import { surf, DARK } from '../kit.js'
import { PATTERN as P } from '../materials.js'

/** Candy-cane lacquer: stripes of the given colour wound round the barrel axis. pitch: metres from stripe to stripe; starts: stripes side by side. */
export const candy = (hex, pitch, starts) => surf(hex, 0.13, starts / 10, pitch * 10, P.candy)

// Shared surfaces. Base colours are lifted a little from real life so shapes stay readable against a dark world.
export const S = {
  black: surf(0x474a4f, 0.44, 0.62, 0.75, P.metal),
  graphite: surf(0x585c61, 0.4, 0.7, 0.8, P.metal),
  blued: surf(0x3c434c, 0.3, 0.82, 0.8, P.metal),
  steel: surf(0xa7a5a0, 0.3, 1, 0.35, P.steel),
  darkSteel: surf(0x67666a, 0.34, 0.95, 0.4, P.steel),
  poly: surf(0x2f3133, 0.62, 0, 0.55, P.polymer),
  polyGrey: surf(0x4b4f52, 0.6, 0, 0.55, P.polymer),
  grip: surf(0x2b2d2f, 0.7, 0, 0.3, P.grip),
  rubber: surf(0x232425, 0.86, 0, 0, P.rubber),
  tan: surf(0x82745c, 0.55, 0.05, 0.7, P.paint),
  tanPoly: surf(0x7b6d55, 0.62, 0, 0.5, P.polymer),
  olive: surf(0x5a5f45, 0.58, 0.05, 0.7, P.paint),
  olivePoly: surf(0x4c513c, 0.64, 0, 0.5, P.polymer),
  wood: surf(0x71452a, 0.5, 0, 0.6, P.wood),
  brass: surf(0xc29a55, 0.3, 1, 0.1, P.steel),
  copper: surf(0xb06c42, 0.3, 1, 0.1, P.steel),
  yellow: surf(0xd9a01c, 0.5, 0, 0.6, P.paint),
  red: surf(0xb03020, 0.5, 0, 0.3, P.paint),
  white: surf(0xd8d8d0, 0.6, 0, 0, P.plain),
  // Christmas finishes
  sight: surf(0x3c3f43, 0.55, 0.45, 0.35, P.metal),
  gold: surf(0xd9ac5e, 0.24, 1, 0.05, P.steel),
  candy: candy(0xa8241f, 0.025, 5),
  candyBarrel: candy(0xa8241f, 0.044, 2),
  candyRed: surf(0x9c2320, 0.2, 0, 0.3, P.lacquer),
  cream: surf(0xd8ccb4, 0.24, 0, 0.3, P.lacquer),
  pine: surf(0x34552f, 0.24, 0, 0.35, P.wood),
  birch: surf(0x7c5b38, 0.3, 0, 0.4, P.wood),
  pinePoly: surf(0x2f4c2f, 0.36, 0, 0.55, P.lacquer),
  pineGrip: surf(0x26392a, 0.66, 0, 0.3, P.grip),
  cranberry: surf(0x761b1e, 0.2, 0, 0.35, P.lacquer),
  jewel: surf(0xb0101c, 0.08, 0, 0, P.lacquer),
  ginger: surf(0x6b4a33, 0.5, 0, 0.45, P.polymer),
  gingerGrip: surf(0x57402f, 0.62, 0, 0.35, P.stipple),
  ribbon: surf(0x96161d, 0.40, 0, 0, P.satin),
  nordic: surf(0xa8141e, 0.92, 0, 0, P.nordic),
  hullRed: surf(0xa52a26, 0.42, 0, 0.1, P.hull),
  hullGreen: surf(0x2b6244, 0.42, 0, 0.1, P.hull),
  bead: surf(0xff8c30, 0.35, 0, 0, P.glow),
  glowRed: surf(0xff2412, 0.35, 0, 0, P.glow),
  glowBlue: surf(0x2c6eff, 0.35, 0, 0, P.glow),
  cable: surf(0x24501f, 0.45, 0, 0, P.plain),
  glowGreen: surf(0x1fd24e, 0.35, 0, 0, P.glow),
  // grenade and knife
  bauble: surf(0xc8141f, 0.13, 0.86, 0.12, P.plain),
  caneRed: surf(0x9c1a1c, 0.13, 0, 0, P.sugar),
  caneWhite: surf(0xd8ccb6, 0.15, 0, 0, P.sugar),
  sugar: surf(0xf4ece4, 0.22, 0, 0, P.plain),
  icing: surf(0xe4dcc8, 0.4, 0, 0.1, P.plain),
  horn: surf(0xb3a58c, 0.46, 0, 0.35, P.plain),
  nickel: surf(0x8f8b85, 0.24, 1, 0.2, P.steel),
  // the snowball launcher: enamel like an old kitchen stove, a basket, packed snow
  frost: surf(0x7fa9b6, 0.3, 0, 0.6, P.plain),
  wicker: surf(0x8f6636, 0.52, 0, 0.4, P.plain),
  snowy: surf(0xe2e9f0, 0.78, 0, 0, P.plain),
  // the firework launcher: a night sky, printed paper
  dial: surf(0xe4dac2, 0.3, 0, 0, P.plain),
  midnight: surf(0x16294f, 0.24, 0, 0.45, P.plain),
  paperRed: surf(0xa3161c, 0.5, 0, 0, P.plain),
  paperWhite: surf(0xe2d6bc, 0.62, 0, 0, P.plain),
  blade: surf(0xa51a1c, 0.1, 0, 1, P.sugar),
  wrap: surf(0x2c4a2a, 0.55, 0, 0, P.satin),
  slide: surf(0x676a6c, 0.34, 0.85, 0.65, P.metal),
  dark: DARK,
}

/** Stencil-style lettering: condensed bold with thin bridges cut out. */
export function text(str, { size = 0.8, align = 'left', stencil = false, color = '#d9d6cc', alpha = 0.85, weight = 700, squeeze = 0.86, track = 0.04 } = {}) {
  return (g, w, h) => {
    const px = h * size
    g.font = `${weight} ${px}px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = color; g.globalAlpha = alpha
    const step = (c) => g.measureText(c).width * squeeze + px * track
    let total = 0; for (const c of str) total += step(c)
    const fit = Math.min(1, (w - 2) / total); let x = align === 'center' ? (w - total * fit) / 2 : 1
    g.save(); g.translate(x, h / 2); g.scale(fit * squeeze, 1); x = 0
    for (const c of str) { g.fillText(c, x, h * 0.04); x += step(c) / squeeze }
    g.restore()
    if (stencil) { g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; for (let i = 0; i < str.length; i++) g.fillRect((align === 'center' ? (w - total * fit) / 2 : 1) + (total * fit) * (i + 0.5) / str.length - px * 0.03, 0, px * 0.06, h); g.globalCompositeOperation = 'source-over' }
    speckle(g, w, h)
  }
}
/** Rubs small holes in a marking so it looks printed on a used surface. */
export function speckle(g, w, h, n = 1) {
  g.globalCompositeOperation = 'destination-out'
  let s = (w * 31 + h * 17) | 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < w * h * 0.004 * n; i++) { g.globalAlpha = 0.3 + r() * 0.6; g.fillRect(r() * w, r() * h, 1 + r() * 2.2, 1 + r() * 1.6) }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
}
/** Hazard stripes, used as unit colour bands. */
export const stripes = (color = '#e0a21a', n = 5) => (g, w, h) => {
  g.fillStyle = color; g.globalAlpha = 0.92
  for (let i = -1; i < n; i++) { const x = i / n * w * 1.2, d = w / n * 0.6; g.beginPath(); g.moveTo(x, h); g.lineTo(x + d, h); g.lineTo(x + d + h * 0.5, 0); g.lineTo(x + h * 0.5, 0); g.fill() }
  speckle(g, w, h, 2)
}

// ---------- engraving and inlay ----------
/** Options for a marking that is metal let into the surface instead of paint. */
export const INLAY = { mat: [0.3, 0.62, 0, P.steel] }
export const GOLD = '#ffc65a', SILVER = '#dfe6ee'
/** Draws one snowflake. kind 0..2: different branches. */
export function flake(g, x, y, r, kind = 0, line = 0.09) {
  g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineWidth = Math.max(1, r * line)
  const B = [[[0.42, 0.3], [0.7, 0.24]], [[0.3, 0.16], [0.52, 0.3], [0.76, 0.18]], [[0.56, 0.34]]][kind]
  for (let i = 0; i < 6; i++) {
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r)
    for (const [h, l] of B) for (const s of [-1, 1]) { g.moveTo(0, -r * h); g.lineTo(s * r * l * 0.87, -r * h - r * l * 0.5) }
    g.stroke()
    if (kind === 1) { g.beginPath(); g.moveTo(0, -r * 0.24); g.lineTo(Math.sin(Math.PI / 3) * r * 0.24, -Math.cos(Math.PI / 3) * r * 0.24); g.stroke() }
    if (kind === 2) { g.beginPath(); g.arc(0, -r, r * 0.09, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, -r * 0.4); g.lineTo(r * 0.13, -r * 0.22); g.lineTo(0, 0); g.lineTo(-r * 0.13, -r * 0.22); g.fill() }
    g.rotate(Math.PI / 3)
  }
  g.restore()
}
/** Four-pointed star. */
const star = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q) } g.closePath(); g.fill() }
/** Marking: a field of snowflakes and stars. list: [x, y, radius, kind], x and y 0..1, radius as part of the height; kind 3 = star. */
export const snow = (list, { color = GOLD, border = 0, line = 0.09 } = {}) => (g, w, h) => {
  g.fillStyle = g.strokeStyle = color
  for (const [x, y, r, k = 0] of list) if (k === 3) star(g, x * w, y * h, r * h); else flake(g, x * w, y * h, r * h, k, line)
  if (border) { g.lineWidth = Math.max(1, border * h); const q = h * 0.07; g.beginPath(); g.roundRect(q, q, w - 2 * q, h - 2 * q, h * 0.12); g.stroke() }
}
/** Marking: winding stem with leaves and berries. */
export const holly = ({ leaf = GOLD, berry = '#d8203a', n = 5 } = {}) => (g, w, h) => {
  const Y = (t) => h * (0.5 + 0.22 * Math.sin(t * Math.PI * 2 * n / 4)), leafAt = (x, y, a, l) => {
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0)
    for (const s of [-1, 1]) { const P = [[0.2, 0.2], [0.34, 0.13], [0.5, 0.25], [0.66, 0.13], [0.8, 0.16], [1, 0]]; const Q = s < 0 ? P : [...P].reverse(); for (const [u, v] of Q) g.lineTo(u * l, s * v * l) }
    g.closePath(); g.fill(); g.restore()
  }
  g.strokeStyle = g.fillStyle = leaf; g.lineCap = 'round'; g.lineWidth = h * 0.05; g.beginPath(); for (let i = 0; i <= 60; i++) g.lineTo(w * (0.03 + 0.94 * i / 60), Y(i / 60)); g.stroke()
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = w * (0.03 + 0.94 * t), s = i % 2 ? 1 : -1; leafAt(x, Y(t), s * 0.7, h * 0.52); leafAt(x, Y(t), s * 2.0, h * 0.42) }
  g.fillStyle = berry; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = w * (0.03 + 0.94 * t); for (const [dx, dy] of [[0, 0], [0.1, 0.06], [-0.02, 0.13]]) { g.beginPath(); g.arc(x + dx * h, Y(t) + dy * h, h * 0.065, 0, 7); g.fill() } }
}
/** Marking: icing piped along an edge, waves with dots above them. */
export const icing = ({ color = '#f3ece0', n = 9, dots = '#d8203a' } = {}) => (g, w, h) => {
  g.strokeStyle = g.fillStyle = color; g.lineWidth = h * 0.17; g.lineCap = g.lineJoin = 'round'; g.beginPath()
  for (let i = 0; i <= n * 12; i++) { const t = i / (n * 12); g.lineTo(h * 0.2 + (w - h * 0.4) * t, h * 0.62 - Math.abs(Math.sin(t * n * Math.PI)) * h * 0.38 + h * 0.18) }
  g.stroke(); for (let i = 0; i <= n; i++) { g.fillStyle = i % 2 ? color : dots; g.beginPath(); g.arc(h * 0.2 + (w - h * 0.4) * i / n, h * 0.24, h * 0.12, 0, 7); g.fill() }
}
/** The star of Bethlehem: four long rays, the lower one longest, and four short ones. */
export const bethlehem = (g, w, h) => {
  const L = [0.42, 0.11, 0.2, 0.11, 0.56, 0.11, 0.2, 0.11]; g.fillStyle = GOLD; g.beginPath()
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = h * (i % 2 ? 0.045 : L[i / 2]); g.lineTo(w / 2 + Math.sin(a) * q, h * 0.43 - Math.cos(a) * q) } g.fill(); speckle(g, w, h)
}
/** A night sky: one large star with a tail to the left and small ones round it. */
export const starfield = (n = 20, seed = 3) => (g, w, h) => {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) r()
  const ray = (x, y, R, k) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 4 === 0 ? R * (i === 8 ? k : 1) : i % 2 === 0 ? R * 0.36 : R * 0.13; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q) } g.fill() }
  g.fillStyle = GOLD; g.globalAlpha = 1; const X = w * 0.72, Y = h * 0.4
  for (let i = 0; i < 7; i++) { g.globalAlpha = 0.9; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - w * (0.34 + i % 3 * 0.12), Y + (i - 3) * h * 0.075 - h * 0.012); g.lineTo(X - w * (0.34 + i % 3 * 0.12), Y + (i - 3) * h * 0.075 + h * 0.012); g.fill() }
  g.globalAlpha = 1; ray(X, Y, h * 0.4, 1.35)
  for (let i = 0; i < n; i++) { const x = r() * w, y = h * (0.08 + r() * 0.84), q = h * (0.035 + r() * r() * 0.11); if (Math.hypot(x - X, y - Y) > h * 0.44) ray(x, y, q, 1) }
  speckle(g, w, h)
}
