// Everything festive that is painted: settled snow, icicles, fir branches, light bulbs and the lettering.
// All of it is painted once per window size. What twinkles is a ready picture whose opacity changes.
// `s` is always pixels per `u` (the UI's size unit times the pixel ratio).
import { createRng } from '../core/rng.js'

export const FONT = '"Avenir Next Condensed","Bahnschrift","Roboto Condensed","Arial Narrow","Helvetica Neue",system-ui,sans-serif'
export function sheet(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c }
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (k) => k * k * (3 - 2 * k)

/** Soft random curve, 0..1. `step` = how far apart its bumps are. */
function noise(rng, step) {
  const v = []
  const at = (i) => v[i] ?? (v[i] = rng())
  return (x) => { const q = Math.max(0, x / step), i = Math.floor(q); let a = 0; for (let j = v.length; j <= i + 1; j++) a = at(j); return at(i) + (at(i + 1) - at(i)) * smooth(q - i) }
}
/** The shape of `src` in one colour or gradient. */
function tint(src, fill) {
  const c = sheet(src.width, src.height), g = c.getContext('2d')
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height)
  return c
}

// --- snow ---------------------------------------------------------------------------
/** Turns a flat white shape into snow: cold blue on the underside, bright on top, a few glints. */
function shadeSnow(flat, s, rng, warm) {
  const c = sheet(flat.width, flat.height), g = c.getContext('2d')
  g.drawImage(tint(flat, '#7f9cc9'), 0, 0)
  g.globalCompositeOperation = 'source-atop'
  for (const [up, color] of [[0.5, '#9db7dc'], [1.05, '#b9cfec'], [1.7, '#d3e2f6'], [2.5, '#e8f1fc'], [3.5, '#fafdff']]) g.drawImage(tint(flat, color), 0, -up * s)
  if (warm) for (const [x, y, r] of warm) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,196,110,.4)'); q.addColorStop(1, 'rgba(255,190,96,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
  g.fillStyle = '#fff'
  for (let i = (c.width * c.height) / (260 * s * s); i > 0; i--) { g.globalAlpha = 0.4 + rng() * 0.6; g.fillRect(rng() * c.width, rng() * c.height, 0.7 * s, 0.7 * s) }
  return c
}
/** A bank of snow over columns x0..x1 whose ground is y(x). */
function bank(g, x0, x1, y, depth, s, rng, hang = 1) {
  const w = x1 - x0; if (w < 2) return
  const n1 = noise(rng, 26 * s), n2 = noise(rng, 9 * s), n3 = noise(rng, 7 * s), n4 = noise(rng, 19 * s), R = Math.min(w / 2, depth * 1.6 + 2 * s)
  const taper = (x) => { const d = Math.min(x - x0, x1 - x); return d >= R ? 1 : Math.sqrt(Math.max(0, 1 - ((R - d) / R) ** 2)) }
  const px = Math.max(1, s * 0.6)
  g.beginPath()
  for (let x = x0; ; x = Math.min(x1, x + px)) { const t = depth * (0.52 + 0.34 * n1(x - x0) + 0.14 * n2(x - x0)) * taper(x); x === x0 ? g.moveTo(x, y(x) - t) : g.lineTo(x, y(x) - t); if (x >= x1) break }
  for (let x = x1; ; x = Math.max(x0, x - px)) { const k = n3(x - x0) * n4(x - x0); g.lineTo(x, y(x) + (0.5 * s + depth * hang * k * 1.05) * taper(x)); if (x <= x0) break }
  g.closePath(); g.fill()
}
/** Snow settled on a straight edge, for plates and buttons. The edge lies at `y` from the top of the picture. */
export function snowCap(w, h, y, s, { seed = 1, depth = 7, hang = 0.8, from = 0, to = w, gaps = 0 } = {}) {
  const c = sheet(w * s, h * s), g = c.getContext('2d'), rng = createRng(seed)
  g.fillStyle = '#fff'
  let x = from
  if (!gaps) bank(g, from * s, to * s, () => y * s, depth * s, s, rng, hang)
  else while (x < to - 8) { const len = Math.min(to - x, 34 + rng() * 120); bank(g, x * s, (x + len) * s, () => y * s, depth * (0.65 + 0.35 * rng()) * s, s, rng, hang); x += len + rng() * gaps }
  return shadeSnow(c, s, rng)
}

// --- lights ---------------------------------------------------------------------------
const WARM = [['#fff4d2', '#ffc45c', '255,184,84'], ['#fff0c4', '#ffb545', '255,170,66'], ['#fffbe8', '#ffd98c', '255,205,130']]
/** One small bulb that hangs along angle a (0 = straight down). */
export function bulb(g, x, y, a, r, lit, k = 0) {
  const [core, glass, glow] = WARM[k % WARM.length]
  g.save(); g.translate(x, y); g.rotate(a)
  if (lit) {
    g.globalCompositeOperation = 'lighter'
    for (const [R, al] of [[r * 8.5, 0.2], [r * 3.6, 0.5]]) { const q = g.createRadialGradient(0, r * 1.6, 0, 0, r * 1.6, R); q.addColorStop(0, `rgba(${glow},${al})`); q.addColorStop(0.4, `rgba(${glow},${al * 0.32})`); q.addColorStop(1, `rgba(${glow},0)`); g.fillStyle = q; g.fillRect(-R, r * 1.6 - R, 2 * R, 2 * R) }
    g.globalCompositeOperation = 'source-over'
  }
  g.beginPath(); g.moveTo(-r * 0.62, r * 0.5); g.bezierCurveTo(-r * 1.25, r * 1.5, -r * 0.7, r * 2.5, 0, r * 3.1); g.bezierCurveTo(r * 0.7, r * 2.5, r * 1.25, r * 1.5, r * 0.62, r * 0.5); g.closePath()
  if (lit) { const q = g.createRadialGradient(0, r * 1.5, 0, 0, r * 1.5, r * 1.7); q.addColorStop(0, '#fffdf4'); q.addColorStop(0.45, core); q.addColorStop(1, glass); g.fillStyle = q } else g.fillStyle = '#a8722c'
  g.fill()
  g.fillStyle = '#17241f'; g.fillRect(-r * 0.6, -r * 0.35, r * 1.2, r * 1.05)
  g.restore()
}

// --- fir ---------------------------------------------------------------------------
const GREENS = [['#05110d', '#091c15', '#0b2219'], ['#0d2c20', '#13392a', '#184331'], ['#1d4f3b', '#255e45', '#326f52']]
function twig(g, rng, x, y, a, len, s, tone, frost) {
  const n = Math.round(len / (0.62 * s)), greens = GREENS[tone], c = Math.cos(a), d = Math.sin(a)
  g.lineCap = 'round'; g.strokeStyle = '#1d1710'; g.lineWidth = 1.2 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * len, y + d * len); g.stroke()
  for (let i = 0; i < n; i++) {
    const k = i / n, side = i & 1 ? 1 : -1, na = a + side * (1.0 - 0.6 * k) + (rng() - 0.5) * 0.4, nl = (10.5 - 4.5 * k) * s * (0.65 + rng() * 0.55)
    const px = x + c * len * k, py = y + d * len * k, ex = px + Math.cos(na) * nl, ey = py + Math.sin(na) * nl
    g.strokeStyle = greens[(rng() * 3) | 0]; g.lineWidth = (0.5 + rng() * 0.45) * s
    g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke()
    if (frost && Math.sin(na) < 0.1 && rng() < frost) { g.strokeStyle = rng() < 0.45 ? 'rgba(236,244,255,.9)' : 'rgba(170,196,232,.7)'; g.lineWidth = 0.7 * s; g.beginPath(); g.moveTo(px + (ex - px) * 0.35, py + (ey - py) * 0.35); g.lineTo(ex, ey); g.stroke() }
  }
}
function ball(g, x, y, r, [hi, mid, lo], s) {
  g.fillStyle = 'rgba(3,8,16,.5)'; g.beginPath(); g.arc(x + r * 0.15, y + r * 0.35, r, 0, 6.2832); g.fill()
  const q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); q.addColorStop(0, hi); q.addColorStop(0.45, mid); q.addColorStop(1, lo)
  g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill()
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(x - r * 0.38, y - r * 0.42, r * 0.2, r * 0.13, -0.7, 0, 6.2832); g.fill()
  if (r > 3.4 * s) { g.fillStyle = '#d9a441'; g.fillRect(x - r * 0.26, y - r * 1.22, r * 0.52, r * 0.34) }
}
const RED = ['#ff9a8c', '#c42f36', '#5d0d14'], GOLD = ['#fff0bd', '#e0a743', '#7c4c14']
/**
 * Fir along a line. at(k) → [x, y, direction] for k 0..1, `len` = its length in u.
 * Returns { base, lit: [three pictures with a third of the lights each] }.
 */
export function fir(w, h, s, at, len, { seed = 3, size = 1, lights = 34, balls = 95, frost = 0.3, shadow = true } = {}) {
  const rng = createRng(seed), c = sheet(w * s, h * s), g = c.getContext('2d'), lit = [0, 1, 2].map(() => sheet(w * s, h * s)), z = s * size
  const n = Math.round(len / (7.5 * size))
  for (let tone = 0; tone < 3; tone++) for (let i = 0; i <= n; i++) {
    const k = clamp((i + (rng() - 0.5) * 0.9) / n), [x, y, dir] = at(k)
    for (const side of tone === 2 ? [rng() < 0.5 ? 1 : -1] : [1, -1]) {
      const back = i % 2 ? Math.PI : 0 // sprigs run both ways, so the ends look alike
      twig(g, rng, x * s, y * s + (rng() - 0.5) * 5 * z, dir + back + side * (0.3 + rng() * (tone ? 0.55 : 0.75)), (tone ? 15 : 19) * z * (0.75 + rng() * 0.45), z, tone, tone ? frost * (tone === 2 ? 1.5 : 0.7) : 0)
    }
  }
  if (balls) for (let d = balls * 0.4; d < len - balls * 0.2; d += balls * (0.75 + rng() * 0.5)) {
    const [x, y] = at(d / len), gold = rng() < 0.42, r = (gold ? 4.2 : 5.2) * z
    ball(g, x * s, y * s + 3 * z, r, gold ? GOLD : RED, z)
    if (rng() < 0.5) ball(g, x * s + r * 1.7, y * s + 1 * z, r * 0.52, gold ? RED : GOLD, z)
  }
  if (lights) { let i = 0; for (let d = lights * 0.35; d < len; d += lights * (0.82 + rng() * 0.36), i++) {
    const [x, y] = at(d / len), px = x * s, py = y * s + (rng() - 0.35) * 9 * z, a = (rng() - 0.5) * 0.9
    bulb(g, px, py, a, 1.75 * z, false); bulb(lit[i % 3].getContext('2d'), px, py, a, 1.75 * z, true, i)
  } }
  if (!shadow) return { base: c, lit }
  const out = sheet(c.width, c.height), o = out.getContext('2d')
  o.shadowColor = 'rgba(2,6,14,.75)'; o.shadowBlur = 7 * z; o.shadowOffsetY = 4 * z; o.drawImage(c, 0, 0)
  return { base: out, lit }
}
/** A garland that hangs in soft swags. The line starts at y. */
export function garland(w, h, y, s, { swags = 3, sag = 8, ...o } = {}) {
  const f = (x) => y + Math.abs(Math.sin((x / w) * Math.PI * swags)) * sag
  return fir(w, h, s, (k) => { const x = 32 + (w - 64) * k; return [x, f(x), Math.atan2(f(x + 1) - f(x - 1), 2)] }, w - 64, o)
}
export function wreath(d, s, r, o = {}) {
  return fir(d, d, s, (k) => { const a = k * Math.PI * 2 - Math.PI / 2; return [d / 2 + Math.cos(a) * r, d / 2 + Math.sin(a) * r, a + Math.PI / 2] }, 2 * Math.PI * r, o)
}

// --- lettering ---------------------------------------------------------------------------
const FACES = {
  // [rim top, rim bottom, face stops, side of the letter]
  gold: { rim: ['#fff8e2', '#7d5a25'], face: [[0, '#fdf0cb'], [0.4, '#efd592'], [0.66, '#d3a95a'], [1, '#93692f']], side: '#3d2810' },
  ivory: { rim: ['#ffe9b8', '#9c7434'], face: [[0, '#f4ecdb'], [0.5, '#e9dec7'], [1, '#b7a888']], side: '#4b3416' },
  red: { rim: ['#ffe2a0', '#a56a25'], face: [[0, '#d2414a'], [0.5, '#a9252d'], [1, '#6f1119']], side: '#3a080c' },
  coal: { rim: ['#93a0b8', '#2a3242'], face: [[0, '#596377'], [0.5, '#39414f'], [1, '#1d222c']], side: '#0b0e14' },
  ice: { rim: ['#ffffff', '#6d94c4'], face: [[0, '#e9f5ff'], [0.5, '#a9cff0'], [1, '#6f9cce']], side: '#24405f' },
}
/**
 * A word as a solid sign in the snow. Reads the shape of the letters column by column: snow settles where a
 * top edge is flat enough, icicles hang where a bottom edge is free, and a string of lights hangs in front.
 * size = height of the type in u. Returns { base, lit, w, h (in u), pad, textW }.
 */
export function lettering(text, s, { size = 124, face = 'gold', lights = true, icicles = 1, depth = 10, spacing = -0.02, seed = 5, maxW = 0, sag = 1 } = {}) {
  const rng = createRng(seed), look = FACES[face], pad = 46
  const probe = sheet(1, 1).getContext('2d'), setFont = (g, px) => { g.font = `800 ${px}px ${FONT}`; if ('letterSpacing' in g) g.letterSpacing = `${spacing * px}px` }
  setFont(probe, size); let textW = probe.measureText(text).width
  if (maxW && textW > maxW) { size *= maxW / textW; textW = maxW }
  const m = (setFont(probe, size), probe.measureText(text)), up = m.actualBoundingBoxAscent, w = textW + pad * 2, h = up + pad * 2, X = pad, Y = pad + up
  const mask = sheet(w * s, h * s), mg = mask.getContext('2d', { willReadFrequently: true })
  setFont(mg, size * s); mg.fillText(text, X * s, Y * s)
  const W = mask.width, H = mask.height, D = mg.getImageData(0, 0, W, H).data, solid = (x, y) => D[(y * W + x) * 4 + 3] > 127

  // 1. edges, column by column, joined into ledges
  const ledges = [], unders = []
  let open = [], openU = []
  const join = (list, all, x, y, room) => {
    let best = null; for (const l of list) if (l.x1 === x - 1 && Math.abs(l.ys[l.ys.length - 1] - y) <= Math.max(2, s * 1.6)) { best = l; break }
    if (!best) { best = { x0: x, x1: x, ys: [], room: Infinity }; all.push(best); list.push(best) }
    best.ys.push(y); best.x1 = x; best.room = Math.min(best.room, room)
  }
  for (let x = 0; x < W; x++) {
    let was = false, end = -1e9
    for (let y = 0; y < H; y++) { const is = solid(x, y); if (is && !was) join(open, ledges, x, y, y - end); if (!is && was) { end = y; join(openU, unders, x, y, 0) } was = is }
    open = open.filter((l) => l.x1 >= x); openU = openU.filter((l) => l.x1 >= x)
  }

  // 2. the string of lights: from letter top to letter top, sagging in between
  const wire = [], bulbs = [], spans = Math.max(1, Math.round(textW / 150)), top = Y - up * 0.86
  const wy = (x) => { const q = ((x - X + 6) / (textW + 12)) * spans, f = q - Math.floor(q); return top + (6 + Math.sin(Math.min(spans - 0.001, q) * 2.3) * 5) + Math.sin(f * Math.PI) * up * 0.4 * sag }
  if (lights) {
    for (let x = X - 6; x <= X + textW + 6; x += 2) wire.push([x, wy(x)])
    const gap = Math.max(20, size * 0.235); let run = gap * 0.6
    for (let i = 1; i < wire.length; i++) { run += Math.hypot(wire[i][0] - wire[i - 1][0], wire[i][1] - wire[i - 1][1]); if (run >= gap) { run -= gap; bulbs.push([wire[i][0], wire[i][1], (rng() - 0.5) * 0.7]) } }
  }

  // 3. snow and ice
  const flat = sheet(W, H), fg = flat.getContext('2d'); fg.fillStyle = '#fff'
  for (const l of ledges) {
    const wide = l.x1 - l.x0; if (wide < 3.2 * s) continue
    const inside = l.room < size * 0.6 * s, k = Math.max(3, Math.round(2.5 * s))
    const slope = (i) => { const a = clamp(i - k, 0, l.ys.length - 1), b = clamp(i + k, 0, l.ys.length - 1); return Math.abs((l.ys[b] - l.ys[a]) / Math.max(1, b - a)) }
    // cut the ledge where it is too steep for snow
    let from = -1
    const ys = l.ys.map((_, i) => { let a = 0, n = 0; for (let j = Math.max(0, i - k); j <= Math.min(l.ys.length - 1, i + k); j++) { a += l.ys[j]; n++ } return a / n })
    const end = (to) => { if (from >= 0 && to - from > 3.2 * s) { const wd = (to - from) / s, x0 = l.x0 + from; bank(fg, x0, l.x0 + to, (x) => ys[clamp(Math.round(x - l.x0), 0, ys.length - 1)] + 0.6 * s, Math.min(depth, 2.2 + wd * 0.26) * s * (inside ? 0.62 : 1), s, rng, inside ? 0.3 : 0.62) } from = -1 }
    for (let i = 0; i < l.ys.length; i++) { if (slope(i) < (inside ? 0.3 : 0.85)) { if (from < 0) from = i } else end(i) }
    end(l.ys.length - 1)
  }
  const ice = sheet(W, H), ig = ice.getContext('2d')
  if (icicles) for (const l of unders) {
    if (l.x1 - l.x0 < 4 * s) continue
    const crowd = noise(rng, 17 * s) // they grow in groups, with free edge in between
    for (let x = l.x0 + (2 + rng() * 4) * s; x < l.x1 - 2 * s; x += (2.6 + rng() * 4.5) * s) {
      const much = crowd(x - l.x0) * (0.55 + rng() * 0.45); if (much < 0.38) continue
      const y = l.ys[Math.round(x - l.x0)] - 0.8 * s, wd = (0.8 + much * 1.5) * s, len = (much - 0.3) ** 1.5 * 44 * icicles * s * (size / 124)
      const q = ig.createLinearGradient(0, y, 0, y + len); q.addColorStop(0, 'rgba(236,246,255,.96)'); q.addColorStop(0.5, 'rgba(182,214,248,.82)'); q.addColorStop(1, 'rgba(214,236,255,.6)')
      ig.fillStyle = q; ig.beginPath(); ig.moveTo(x - wd, y); ig.quadraticCurveTo(x - wd * 0.35, y + len * 0.45, x, y + len); ig.quadraticCurveTo(x + wd * 0.35, y + len * 0.45, x + wd, y); ig.closePath(); ig.fill()
      ig.fillStyle = 'rgba(255,255,255,.75)'; ig.fillRect(x - wd * 0.45, y + 1 * s, Math.max(0.5, 0.35 * s), len * 0.55)
    }
  }

  // 4. put it together: shadow, sides, rim, face, ice, snow, wire
  const vertical = (stops, a = Y - up, b = Y) => { const q = mg.createLinearGradient(0, a * s, 0, b * s); for (const [k, c] of stops) q.addColorStop(k, c); return q }
  const side = tint(mask, look.side), rim = tint(mask, vertical([[0, look.rim[0]], [1, look.rim[1]]]))
  const inner = sheet(W, H), n = inner.getContext('2d'), e = Math.max(1, 1.15 * s)
  n.drawImage(mask, e, e); n.globalCompositeOperation = 'source-in'; n.drawImage(mask, -e, -e); n.drawImage(mask, e, -e); n.drawImage(mask, -e, e)
  const core = tint(inner, vertical(look.face)), cg = core.getContext('2d')
  cg.globalCompositeOperation = 'source-atop' // light falls from the upper left, bulbs warm the metal around them
  const sheen = cg.createLinearGradient(X * s, (Y - up) * s, (X + textW) * s, Y * s); for (const [k, al] of [[0, 0.2], [0.22, 0], [0.38, 0.24], [0.46, 0], [0.74, 0.16], [0.86, 0], [1, 0.1]]) sheen.addColorStop(k, `rgba(255,255,255,${al})`)
  cg.fillStyle = sheen; cg.fillRect(0, 0, W, H)
  if (lights) for (const [x, y] of bulbs) { const r = 26 * s, q = cg.createRadialGradient(x * s, y * s, 0, x * s, y * s, r); q.addColorStop(0, 'rgba(255,226,150,.5)'); q.addColorStop(1, 'rgba(255,200,110,0)'); cg.fillStyle = q; cg.fillRect(x * s - r, y * s - r, 2 * r, 2 * r) }

  const base = sheet(W, H), g = base.getContext('2d')
  g.shadowColor = 'rgba(3,8,20,.85)'; g.shadowBlur = 18 * s; g.shadowOffsetY = 5 * s; g.drawImage(side, 2.4 * s, 3 * s); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0
  for (let i = 5; i > 0; i--) g.drawImage(side, i * 0.5 * s, i * 0.65 * s)
  g.drawImage(rim, 0, 0); g.drawImage(core, 0, 0); g.drawImage(ice, 0, 0)
  g.drawImage(shadeSnow(flat, s, rng, bulbs.map(([x, y]) => [x * s, y * s, 17 * s])), 0, 0)
  const lit = lights ? [0, 1, 2].map(() => sheet(W, H)) : []
  if (lights) {
    g.lineJoin = 'round'; g.lineCap = 'round'
    for (const [c, wd, dy] of [['rgba(4,8,18,.4)', 1.7, 2.2], ['#10261e', 1.15, 0], ['rgba(140,190,160,.45)', 0.35, -0.35]]) { g.strokeStyle = c; g.lineWidth = wd * s; g.beginPath(); wire.forEach(([x, y], i) => (i ? g.lineTo(x * s, (y + dy) * s) : g.moveTo(x * s, (y + dy) * s))); g.stroke() }
    const r = Math.max(2.1, size * 0.0245) * s
    bulbs.forEach(([x, y, a], i) => { bulb(g, x * s, y * s, a, r, false); bulb(lit[i % 3].getContext('2d'), x * s, y * s, a, r, true, i) })
  }
  return { base, lit, w, h, pad, textW, up }
}
