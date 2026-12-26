import { createRng } from '../core/rng.js'
import * as THREE from 'three'
import { VILLAGE } from './const.js'

// All lettering in the port, drawn with a small stroke font defined here (no font files, no system fonts).
// Every name is invented.
const l = 0.5, r = 3.5, t = 0.5, b = 5.5, m = 3
const O = [[1.4, t], [2.6, t], [r, 1.4], [r, 4.6], [2.6, b], [1.4, b], [l, 4.6], [l, 1.4], [1.4, t], [2.6, t]]
const F = {
  A: [[[l, b + 0.5], [l, 1.4], [1.4, t], [2.6, t], [r, 1.4], [r, b + 0.5]], [[l, 3.6], [r, 3.6]]], B: [[[l, b], [l, t], [2.8, t], [r, 1.2], [r, 2.3], [2.8, m], [l, m]], [[2.6, m], [2.8, m], [r, 3.7], [r, 4.8], [2.8, b], [0, b]]],
  C: [[[r, 2], [r, 1.4], [2.6, t], [1.4, t], [l, 1.4], [l, 4.6], [1.4, b], [2.6, b], [r, 4.6], [r, 4]]], D: [[[l, b], [l, t], [2.5, t], [r, 1.5], [r, 4.5], [2.5, b], [0, b]]], E: [[[4, t], [l, t], [l, b], [4, b]], [[l, m], [3.2, m]]], F: [[[4, t], [l, t], [l, 6]], [[l, m], [3.2, m]]],
  G: [[[r, 2], [r, 1.4], [2.6, t], [1.4, t], [l, 1.4], [l, 4.6], [1.4, b], [2.6, b], [r, 4.6], [r, 3.2], [2, 3.2]]], H: [[[l, 0], [l, 6]], [[r, 0], [r, 6]], [[l, m], [r, m]]], I: [[[2, 0], [2, 6]]], J: [[[r, 0], [r, 4.6], [2.6, b], [1.4, b], [l, 4.6], [l, 4]]],
  K: [[[l, 0], [l, 6]], [[3.7, 0], [0.8, 3.5]], [[1.7, 2.6], [3.7, 6]]], L: [[[l, 0], [l, b], [4, b]]], M: [[[l, 6], [l, 0.6], [2, 3.4], [r, 0.6], [r, 6]]], N: [[[l, 6], [l, 0.6], [r, 5.4], [r, 0]]], O: [O], P: [[[l, 6], [l, t], [2.7, t], [r, 1.3], [r, 2.6], [2.7, 3.4], [l, 3.4]]],
  Q: [O, [[2.2, 4], [3.9, 6]]], R: [[[l, 6], [l, t], [2.7, t], [r, 1.3], [r, 2.6], [2.7, 3.4], [l, 3.4]], [[2, 3.4], [3.6, 6]]], S: [[[r, 1.8], [r, 1.4], [2.6, t], [1.4, t], [l, 1.4], [l, 2.2], [1.3, m], [2.7, m], [r, 3.8], [r, 4.6], [2.6, b], [1.4, b], [l, 4.6], [l, 4.2]]],
  T: [[[0, t], [4, t]], [[2, t], [2, 6]]], U: [[[l, 0], [l, 4.6], [1.4, b], [2.6, b], [r, 4.6], [r, 0]]], V: [[[0.4, 0], [2, 5.4], [3.6, 0]]], W: [[[0.3, 0], [1.1, 5.3], [2, 1.6], [2.9, 5.3], [3.7, 0]]], X: [[[0.4, 0], [3.6, 6]], [[3.6, 0], [0.4, 6]]], Y: [[[0.4, 0], [2, 3.2], [3.6, 0]], [[2, 3], [2, 6]]], Z: [[[0, t], [3.4, t], [0.6, b], [4, b]]],
  0: [O], 1: [[[1, 1.4], [2, t], [2, 6]]], 2: [[[l, 1.8], [l, 1.4], [1.4, t], [2.6, t], [r, 1.4], [r, 2.4], [0.6, b], [4, b]]], 3: [[[l, 1.4], [1.4, t], [2.6, t], [r, 1.4], [r, 2.2], [2.7, m], [1.5, m]], [[2.6, m], [r, 3.8], [r, 4.6], [2.6, b], [1.4, b], [l, 4.6]]], 4: [[[2.8, 6], [2.8, 0.5], [0.5, 4.2], [4, 4.2]]],
  5: [[[3.8, t], [l, t], [l, 2.7], [2.6, 2.7], [r, 3.6], [r, 4.6], [2.6, b], [1.4, b], [l, 4.6]]], 6: [[[r, 1.5], [2.6, t], [1.4, t], [l, 1.4], [l, 4.6], [1.4, b], [2.6, b], [r, 4.6], [r, 3.6], [2.6, 2.8], [l, 2.8]]], 7: [[[0, t], [3.4, t], [1.6, 6]]], 8: [[[1.4, t], [2.6, t], [r, 1.3], [r, 2.3], [2.6, m], [1.4, m], [l, 2.3], [l, 1.3], [1.4, t]], [[1.4, m], [2.6, m], [r, 3.8], [r, 4.7], [2.6, b], [1.4, b], [l, 4.7], [l, 3.8], [1.4, m]]],
  9: [[[l, 4.5], [1.4, b], [2.6, b], [r, 4.6], [r, 1.4], [2.6, t], [1.4, t], [l, 1.4], [l, 2.4], [1.4, 3.2], [r, 3.2]]], '-': [[[0.8, m], [3.2, m]]], "'": [[[2, 0], [2, 1.8]]], '!': [[[2, 0], [2, 4]], [[1.5, 5.5], [2.5, 5.5]]], '.': [[[1.5, 5.5], [2.5, 5.5]]], '/': [[[0.4, 6], [3.6, 0]]], ':': [[[1.5, 1.8], [2.5, 1.8]], [[1.5, 4.6], [2.5, 4.6]]], '&': [[[3.6, 6], [0.8, 1.8], [1.4, 0.5], [2.4, 0.5], [2.8, 1.6], [0.5, 4], [1.2, 5.5], [2.4, 5.5], [3.6, 3.4]]],
}

const SIZE = 2048, TALL = VILLAGE ? 4224 : 3584 // width and height of the sheet
export const SIGN = {} // name -> [u0, v0, u1, v1]
export const SIGN_ASPECT = {}
export const LINES = ['FROSTHAVEN', 'GINGERLINE', 'NOELSEA', 'YULEVIK', 'TINSELCO', 'SLEIGHMARK']

export function drawText(c, text, x, y, h, { width = 1, gap = 1.1, weight = 1, stencil = false } = {}) {
  const k = h / 6; let cx = x
  c.lineJoin = 'miter'; c.miterLimit = 3; c.lineCap = 'butt'; c.lineWidth = k * weight
  for (const ch of text) {
    if (ch === ' ') { cx += k * 2.6 * width; continue }
    const g = F[ch]; if (!g) continue
    const w = k * width, adv = ch === 'I' ? 2.1 : 4; if (ch === 'I') cx -= 0.95 * w; c.beginPath()
    for (const s of g) s.forEach(([px, py], i) => (i ? c.lineTo(cx + px * w, y + py * k) : c.moveTo(cx + px * w, y + py * k)))
    c.stroke()
    if (stencil && 'ABDOPQR0689C'.includes(ch)) { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillRect(cx + 1.82 * w, y - k, 0.36 * w, k * 8); c.restore() }
    cx += (adv + gap + (ch === 'I' ? 0.95 : 0)) * w
  }
  return cx - x
}
export const textWidth = (text, h, o = {}) => [...text].reduce((s, ch) => s + (ch === ' ' ? 2.6 : (ch === 'I' ? 2.1 : 4) + (o.gap ?? 1.1)), 0) * (h / 6) * (o.width ?? 1)

export function createSigns() {
  const cv = document.createElement('canvas'); cv.width = SIZE; cv.height = TALL
  const c = cv.getContext('2d'); let x = 0, y = 0, row = 0
  const cell = (name, w, h, fn) => {
    if (x + w > SIZE) { x = 0; y += row; row = 0 }
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); fn(w, h); c.restore()
    const p = 1.5; if (y + h > TALL) console.error('[signs] the sheet is full at', name); SIGN[name] = [(x + p) / SIZE, 1 - (y + h - p) / TALL, (x + w - p) / SIZE, 1 - (y + p) / TALL]; SIGN_ASPECT[name] = w / h
    x += w; row = Math.max(row, h)
  }
  const ink = (s) => { c.strokeStyle = c.fillStyle = s }
  const centre = (text, w, yy, h, o) => { const tw = textWidth(text, h, o); drawText(c, text, (w - tw + (o?.gap ?? 1.1) * h / 6 * (o?.width ?? 1)) / 2, yy, h, o) }
  const poly = (...p) => { c.beginPath(); p.forEach(([a, d], i) => (i ? c.lineTo(a, d) : c.moveTo(a, d))); c.closePath(); c.fill() }

  // container sides: a mark and a name, six companies
  const ring = (cx, cy, r0, w) => { c.lineWidth = w; c.beginPath(); c.arc(cx, cy, r0, 0, 7); c.stroke() }, star = (cx, cy, R, k = 0.42) => poly(...Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = i % 2 ? R * k : R; return [cx + Math.sin(a) * q, cy - Math.cos(a) * q] }))
  const heart = (cx, cy, w) => { c.beginPath(); c.moveTo(cx, cy + w * 0.8); c.bezierCurveTo(cx - w * 1.5, cy - w * 0.2, cx - w * 0.7, cy - w * 1.1, cx, cy - w * 0.35); c.bezierCurveTo(cx + w * 0.7, cy - w * 1.1, cx + w * 1.5, cy - w * 0.2, cx, cy + w * 0.8); c.fill() }
  const tree = (cx, cy, h) => { for (const [y0, w, q] of [[0, 0.24, 0.42], [0.22, 0.34, 0.68], [0.46, 0.44, 0.92]]) poly([cx, cy + y0 * h], [cx + w * h, cy + q * h], [cx - w * h, cy + q * h]); c.fillRect(cx - 0.06 * h, cy + 0.9 * h, 0.12 * h, 0.14 * h) }
  const marks = [
    () => { c.lineWidth = 14; for (let i = 0; i < 6; i++) { c.save(); c.translate(115, 128); c.rotate(i * Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -84); c.moveTo(-24, -76); c.lineTo(0, -52); c.lineTo(24, -76); c.moveTo(-18, -44); c.lineTo(0, -26); c.lineTo(18, -44); c.stroke(); c.restore() } }, // snowflake
    () => { c.beginPath(); c.arc(115, 74, 34, 0, 7); c.fill(); c.lineWidth = 40; c.lineCap = 'round'; c.beginPath(); c.moveTo(46, 122); c.lineTo(184, 122); c.moveTo(115, 110); c.lineTo(115, 150); c.moveTo(115, 150); c.lineTo(76, 200); c.moveTo(115, 150); c.lineTo(154, 200); c.stroke(); c.lineCap = 'butt' }, // gingerbread man
    () => { star(115, 128, 86) },
    () => { tree(115, 36, 176) },
    () => { ring(115, 142, 58, 20); c.fillRect(99, 58, 32, 24); c.beginPath(); c.arc(115, 142, 22, 0, 7); c.fill() }, // bauble
    () => { c.lineWidth = 20; c.beginPath(); c.moveTo(20, 196); c.lineTo(170, 196); c.bezierCurveTo(222, 196, 222, 130, 184, 130); c.stroke(); poly([34, 70], [64, 120], [150, 120], [176, 84], [186, 158], [46, 158]); c.fillRect(60, 156, 16, 40); c.fillRect(140, 156, 16, 40) }, // sleigh
  ]
  LINES.forEach((n, i) => cell('logo' + i, 1024, 208, (w) => { ink('#fff'); c.translate(0, -18); marks[i](); const o = { width: 1, gap: 0.9, weight: 1.35 }, h = 130, k = Math.min(1, 740 / textWidth(n, h, o)); drawText(c, n, 250, 62, h, { ...o, width: k }) }))
  const codes = ['FRHU 241224 6', 'GNGU 720951 3', 'NOEU 336718 0', 'YULU 251226 8', 'TINU 157603 2', 'SLMU 641980 7', 'FRHU 280475 1', 'NOEU 519036 4']
  codes.forEach((n, i) => cell('code' + i, 512, 128, () => { ink('#fff'); drawText(c, n, 12, 14, 48, { width: 0.92 }); drawText(c, i % 2 ? '45G1' : '22G1', 12, 78, 36, {}) }))
  const board = (name, w, h, bg, fg, lines, o = {}) => cell(name, w, h, () => { ink(bg); c.fillRect(2, 2, w - 4, h - 4); ink(fg); c.lineWidth = 4; c.strokeRect(9, 9, w - 18, h - 18); const th = o.h || (h - 34) / lines.length * 0.68; lines.forEach((s, i) => centre(s, w, 20 + i * (h - 34) / lines.length + ((h - 34) / lines.length - th) / 2, th, { width: Math.min(1, (w - 50) / textWidth(s, th)) })) })
  const sten = (name, w, h, text, o = {}) => cell(name, w, h, () => { ink('#fff'); const th = h * 0.72; drawText(c, text, 6, h * 0.14, th, { width: Math.min(1, (w - 12) / textWidth(text, th)), stencil: true, weight: 1.1, ...o }) })
  // packed in rows of equal height
  cell('plate', 256, 256, () => { ink('#fff'); ['MAX. GROSS', '30.480 KG', '67.200 LB', 'TARE', '3.750 KG', 'NET', '26.730 KG', 'CU. CAP.', '67.6 CU.M'].forEach((s, i) => drawText(c, s, 14 + (i % 3 ? 20 : 0), 12 + i * 27, 17, { width: 0.85 })) })
  sten('w4', 256, 192, 'W4')
  // railway and tank farm
  cell('office', 768, 112, (w) => { ink('#efe3c2'); centre('HARBOUR OFFICE', w, 14, 52, { width: 0.92, weight: 1.15 }); centre('NORTH POLE PORT AUTHORITY', w, 80, 20, { width: 0.95 }) })
  cell('chart', 512, 352, (w, h) => { ink('#d9cba4'); c.fillRect(0, 0, w, h); ink('#b7c9c4'); c.fillRect(0, h * 0.58, w, h * 0.42); c.lineWidth = 1.5; ink('#8aa39c'); for (let i = 0; i < 7; i++) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, h * (0.64 + i * 0.055) + Math.sin(x * 0.02 + i) * (5 + i * 2)); c.stroke() } ink('#4a3c2a'); c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12); c.lineWidth = 2; for (const [a, b, u, v] of [[40, 120, 46, 58], [426, 120, 46, 58], [200, 126, 112, 58], [96, 70, 52, 18], [170, 70, 52, 18], [290, 70, 52, 18], [364, 70, 52, 18], [96, 96, 52, 18], [364, 96, 52, 18]]) c.strokeRect(a, b, u, v); c.beginPath(); c.moveTo(24, 48); c.lineTo(w - 24, 48); c.moveTo(24, 53); c.lineTo(w - 24, 53); c.stroke(); poly([120, 232], [392, 232], [420, 250], [392, 268], [120, 268], [104, 250]); ink('#a8281e'); c.lineWidth = 3; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(62, 150); c.bezierCurveTo(130, 60, 220, 210, 256, 158); c.bezierCurveTo(300, 120, 330, 210, 262, 250); c.stroke(); c.setLineDash([]); for (const [x, y] of [[62, 150], [256, 158], [262, 250]]) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill() } ink('#4a3c2a'); drawText(c, 'PORT PLAN', 20, 300, 20, { width: 0.9 }); star(466, 306, 24) })
  cell('notes', 448, 320, (w, h) => { ink('#a07a4c'); c.fillRect(0, 0, w, h); const q = createRng(91); for (let i = 0; i < 900; i++) { ink(q() < 0.5 ? '#8a6638' : '#b48c5c'); c.fillRect(q() * w, q() * h, 3, 2) } for (const [x, y, u, v, t, col, a] of [[26, 24, 104, 132, 'NIGHT SHIFT', '#ece4cc', -0.04], [150, 18, 130, 92, 'WISH LIST', '#f2ead6', 0.03], [300, 28, 116, 84, '24 DEC', '#e2c9a0', -0.02], [40, 176, 128, 112, 'SLEIGH 0100', '#ece4cc', 0.05], [190, 130, 96, 128, 'RADIO', '#dfe4dc', -0.05], [306, 134, 116, 150, 'ROUTES', '#f2ead6', 0.02]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(30,18,8,.35)'; c.fillRect(4, 5, u, v); ink(col); c.fillRect(0, 0, u, v); ink('#3a3024'); const s = Math.min(1, (u - 16) / textWidth(t, 12)); drawText(c, t, 8, 16, 12, { width: s }); for (let i = 0; i < (v - 44) / 11; i++) c.fillRect(8, 40 + i * 11, (u - 18) * (0.5 + 0.5 * q()), 2.4); ink('#b3241a'); c.beginPath(); c.arc(u / 2, 6, 5, 0, 7); c.fill(); c.restore() } })
  cell('clock', 128, 128, () => { ink('#efe8d6'); c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); ink('#1c1814'); for (let i = 0; i < 12; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 6); c.fillRect(-2, -56, i % 3 ? 3 : 6, i % 3 ? 8 : 14); c.restore() } for (const [a, l, k] of [[-0.55, 32, 7], [-0.42, 48, 4]]) { c.save(); c.translate(64, 64); c.rotate(a); c.fillRect(-k / 2, -l, k, l + 8); c.restore() } })
  cell('room', 640, 352, (w, h) => { // a warm room behind the glass of a hut: painted small and blown up, so it is soft like something seen through a pane
    const cv2 = document.createElement('canvas'), W = 256, HH = 141; cv2.width = W; cv2.height = HH; const g = cv2.getContext('2d'), q = createRng(505), rect = (col, ...r) => { g.fillStyle = col; g.fillRect(...r) }, spot = (x, y, r, col, a) => { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r) }
    for (let x = 0; x < W; x += 9) { const k = 38 + q() * 16; rect(`rgb(${k + 26},${k * 0.78},${k * 0.42})`, x, 0, 9, HH); rect('rgba(10,5,2,.5)', x, 0, 1, HH) }
    for (const y of [38, 70]) { rect('#2a170a', 128, y, 104, 4); for (let x = 132; x < 224;) { const b = 4 + q() * 7, t = 12 + q() * 12; if (q() < 0.8) rect(['#5c2018', '#23402f', '#6a5428', '#2c3440', '#7c6a48', '#3a2a1c'][Math.floor(q() * 6)], x, y - t, b, t); x += b + (q() < 0.2 ? 7 : 1) } }
    rect('#3a2412', 40, 18, 46, 34); rect('#8a7a56', 43, 21, 40, 28); rect('#5c6a5c', 43, 36, 40, 13) // picture
    g.fillStyle = '#12301e'; for (const [y, r] of [[56, 13], [72, 19], [92, 26]]) { g.beginPath(); g.moveTo(96, y - 22); g.lineTo(96 + r, y + 12); g.lineTo(96 - r, y + 12); g.fill() } for (let i = 0; i < 34; i++) { const y = 42 + q() * 60, r = (y - 32) * 0.34; spot(96 + (q() * 2 - 1) * r, y, 4, ['255,190,90', '255,120,70', '255,225,160'][i % 3], 0.95) }
    rect('#241308', 0, 112, W, 29); rect('#5a3a1c', 0, 110, W, 4); for (const [x, y, b, t, col] of [[30, 98, 11, 13, '#7a2a20'], [150, 100, 10, 11, '#2f5a48'], [176, 92, 24, 19, '#33291c'], [58, 104, 26, 7, '#8a7a56']]) rect(col, x, y, b, t); rect('#1a0e06', 196, 0, 2, 22); g.fillStyle = '#1f3a2c'; g.beginPath(); g.moveTo(184, 32); g.lineTo(197, 20); g.lineTo(210, 32); g.fill(); rect('#ffe6b0', 190, 32, 14, 3)
    spot(197, 36, 120, '255,178,84', 0.62); spot(197, 34, 30, '255,232,180', 0.85); spot(96, 74, 46, '255,170,80', 0.22); for (const [x0, s] of [[0, 1], [W, -1]]) for (let i = 0; i < 26; i++) { const k = 0.62 + 0.20 * Math.sin(i * 0.85) + 0.10 * Math.sin(i * 0.33 + 1); rect(`rgba(${132 * k + 40},${98 * k + 22},${58 * k + 10},.96)`, s > 0 ? x0 + i : x0 - i - 1, 0, 1, HH) }
    c.imageSmoothingQuality = 'high'; c.drawImage(cv2, 0, 0, w, h); for (let i = 0; i < 420; i++) { const a = q() < 0.5 ? Math.pow(q(), 1.8) * w * 0.4 : w - Math.pow(q(), 1.8) * w * 0.4, e = Math.min(a, w - a) / w, y = h - Math.pow(q(), 1.5) * h * Math.max(0.05, 0.40 - e * 1.5), r = 3 + q() * 9, k = c.createRadialGradient(a, y, 0, a, y, r); k.addColorStop(0, 'rgba(206,216,226,.17)'); k.addColorStop(1, 'rgba(206,216,226,0)'); c.fillStyle = k; c.fillRect(a - r, y - r, 2 * r, 2 * r) } }) // frost creeps in from the corners
  sten('wagA', 640, 96, 'NPR 2412 06', { stencil: true }); sten('wagB', 640, 96, 'NPR 1225 08', { stencil: true }); sten('wagC', 640, 96, 'NPR 0106 31', { stencil: true })
  cell('load', 256, 160, () => { ink('#fff'); ['LOAD  24.5 T', 'TARE  11.2 T', 'LEN   10.4 M', 'REV   24.12'].forEach((s, i) => drawText(c, s, 12, 12 + i * 36, 22, { width: 0.95 })); c.lineWidth = 3; c.strokeRect(3, 3, 250, 154) })
  cell('npr', 160, 160, () => { ink('#fff'); ring(80, 80, 66, 8); star(80, 80, 44); })
  sten('fuelbig', 900, 116, 'SLEIGH FUEL', { stencil: true }); sten('t24', 448, 160, 'T 24'); sten('t25', 448, 160, 'T 25')
  cell('fuel', 192, 192, () => { ink('#e8641a'); poly([96, 4], [188, 96], [96, 188], [4, 96]); ink('#17120e'); c.lineWidth = 6; c.beginPath(); c.moveTo(96, 18); c.lineTo(174, 96); c.lineTo(96, 174); c.lineTo(18, 96); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(98, 36); c.bezierCurveTo(108, 66, 138, 80, 130, 112); c.bezierCurveTo(126, 130, 108, 134, 96, 134); c.bezierCurveTo(78, 134, 62, 124, 64, 102); c.bezierCurveTo(66, 88, 76, 84, 78, 68); c.bezierCurveTo(88, 78, 88, 86, 90, 92); c.bezierCurveTo(100, 76, 100, 56, 98, 36); c.fill(); c.fillRect(60, 140, 72, 7) })
  cell('nofire', 192, 192, () => { ink('#e9e4da'); c.fillRect(3, 3, 186, 186); ink('#17120e'); c.save(); c.translate(100, 100); c.rotate(-0.5); c.fillRect(-6, -14, 12, 74); c.beginPath(); c.ellipse(0, -20, 10, 14, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(2, -70); c.bezierCurveTo(18, -46, 22, -36, 14, -22); c.lineTo(-12, -22); c.bezierCurveTo(-22, -38, -6, -46, 2, -70); c.fill(); c.restore(); ink('#b3241a'); ring(96, 96, 78, 15); c.beginPath(); c.moveTo(42, 42); c.lineTo(150, 150); c.stroke() })
  cell('level', 64, 256, (w, h) => { ink('#fff'); for (let i = 0; i < 10; i++) c.fillRect(0, i * h / 10, i === 0 ? 64 : i === 5 ? 46 : 28, i === 0 ? 7 : 4) })
  cell('sigplate', 128, 128, () => { ink('#e9e4d8'); c.fillRect(2, 2, 124, 124); ink('#17150f'); c.lineWidth = 5; c.strokeRect(8, 8, 112, 112); drawText(c, 'N 24', 18, 48, 34, { width: 0.8 }) })
  sten('w5', 256, 192, 'W5')
  board('danger', 320, 192, '#d8a414', '#17150f', ['CAUTION', 'MISTLETOE ABOVE'])
  board('hats', 320, 192, '#1c5238', '#f2ead8', ['SANTA HATS', 'MUST BE WORN'])
  board('noentry', 320, 192, '#e8e4da', '#a3221a', ['NO PEEKING', 'ELVES ONLY'])
  board('speed', 192, 192, '#e8e4da', '#a3221a', ['24', 'DEC.'])
  sten('breakwater', 2048, 176, "SANTA'S WORKSHOP", { stencil: false, weight: 1.25 })
  sten('qc1', 384, 192, 'QC 21', { stencil: false, weight: 1.3 })
  sten('qc2', 384, 192, 'QC 22', { stencil: false, weight: 1.3 })
  board('gate', 512, 160, '#8e1f28', '#f2ead8', ['NORTH POLE', 'WELCOME HOME'])
  board('fork', 320, 192, '#d8a414', '#17150f', ['SLOW DOWN', 'REINDEER'])
  cell('label', 192, 128, () => { ink('#e9e4d8'); c.fillRect(2, 2, 188, 124); ink('#26231f'); let q = 12; for (let i = 0; i < 26; i++) { const w = 2 + (i * 7 % 5); c.fillRect(q, 14, w, 52); q += w + 2 + (i * 3 % 3) } drawText(c, 'SM 57-0921', 12, 78, 15, {}); drawText(c, 'BAY 14', 12, 102, 13, {}) })
  cell('gauge', 128, 128, () => { ink('#e9e4d8'); c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill(); ink('#222'); c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.stroke(); c.beginPath(); c.moveTo(64, 64); c.lineTo(96, 40); c.stroke() })
  sten('ship', 768, 128, 'POLAR EVE', { stencil: false })
  sten('dock2', 512, 128, 'DOCK 24')
  sten('dock3', 512, 128, 'DOCK 25')
  sten('barge', 512, 96, 'JINGLE 3', { stencil: false })
  sten('fragile', 384, 96, 'FRAGILE')
  sten('care', 512, 96, 'NO PEEKING')
  sten('lot', 512, 96, 'TO: SANTA')
  cell('warn', 128, 128, () => { ink('#e8b010'); poly([64, 8], [122, 116], [6, 116]); ink('#15140f'); c.lineWidth = 7; c.beginPath(); c.moveTo(64, 20); c.lineTo(112, 110); c.lineTo(16, 110); c.closePath(); c.stroke(); poly([68, 38], [50, 76], [62, 76], [56, 104], [80, 66], [66, 66]) })
  cell('up', 128, 128, () => { ink('#fff'); for (const q of [0, 58]) { poly([12 + q, 60], [36 + q, 20], [60 + q, 60]); c.fillRect(28 + q, 56, 16, 46) } c.fillRect(8, 108, 112, 9) })
  cell('glass', 128, 128, () => { ink('#fff'); poly([36, 12], [92, 12], [84, 58], [68, 70], [60, 70], [44, 58]); c.fillRect(59, 66, 10, 40); c.fillRect(38, 104, 52, 9) })
  cell('stop', 128, 128, () => { ink('#e9e4da'); c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); ink('#b3241a'); c.lineWidth = 15; c.beginPath(); c.arc(64, 64, 51, 0, 7); c.stroke(); c.beginPath(); c.moveTo(28, 28); c.lineTo(100, 100); c.stroke() })
  cell('hazard', 512, 64, (w, h) => { ink('#ece4d6'); c.fillRect(0, 0, w, h); ink('#a01c26'); for (let i = -1; i < 9; i++) poly([i * 64, h], [i * 64 + 32, h], [i * 64 + 32 + h, 0], [i * 64 + h, 0]) })
  cell('redwhite', 256, 64, (w, h) => { ink('#ece4d6'); c.fillRect(0, 0, w, h); ink('#a01c26'); for (let i = -1; i < 5; i++) poly([i * 64, h], [i * 64 + 32, h], [i * 64 + 32 + h, 0], [i * 64 + h, 0]) })
  sten('slow', 320, 128, 'SLOW'); sten('bay1', 288, 128, 'A 03'); sten('bay2', 288, 128, 'A 07'); sten('bay3', 288, 128, 'B 12'); sten('bay4', 288, 128, 'B 16'); sten('clear', 560, 128, 'SLEIGH ONLY')
  // shop windows, lit from inside. They glow, so the picture is painted as light.
  const room = (w, h, seed) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffcf86'); g.addColorStop(0.55, '#f0a04a'); g.addColorStop(1, '#a8531c'); c.fillStyle = g; c.fillRect(0, 0, w, h)
    let k = seed; const R = () => (k = (k * 16807) % 2147483647) / 2147483647
    for (const [cx, r0] of [[w * 0.24, h * 0.5], [w * 0.76, h * 0.5]]) { const q = c.createRadialGradient(cx, h * 0.08, 4, cx, h * 0.08, r0); q.addColorStop(0, 'rgba(255,244,210,.95)'); q.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h) }
    return R
  }
  const shop = (name, seed) => cell(name, 1024, 290, (w, h) => {
    const R = room(w, h, seed), col = ['#8e1f28', '#1d5a3c', '#5a2a12', '#f4e2bc', '#c9862a', '#7a1a3a']
    for (const y of [104, 196, 286]) { let x = 18; while (x < w - 60) { const q = Math.floor(R() * 6), s = 30 + R() * 26, cl = col[Math.floor(R() * 6)]; ink(cl)
      if (q === 0) { c.fillRect(x, y - s * 1.5, s * 0.9, s * 1.5); ink('#f4e2bc'); c.fillRect(x + s * 0.38, y - s * 1.5, s * 0.14, s * 1.5) } else if (q === 1) { c.beginPath(); c.arc(x + s / 2, y - s / 2, s / 2, 0, 7); c.fill() } else if (q === 2) { heart(x + s / 2, y - s * 0.55, s * 0.6) } else if (q === 3) { star(x + s / 2, y - s * 0.55, s * 0.6) } else if (q === 4) { tree(x + s / 2, y - s * 1.55, s * 1.45) } else { c.fillRect(x + s * 0.2, y - s * 1.2, s * 0.5, s * 1.2); c.fillRect(x + s * 0.34, y - s * 1.6, s * 0.22, s * 0.5) }
      x += s + 14 + R() * 16 } ink('#4a2410'); c.fillRect(0, y, w, 11) }
    ink('#7a4018'); for (let i = 0; i < 9; i++) { const x = 60 + i * 116; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 20 + (i % 3) * 8); c.stroke(); ink(col[i % 2]); c.beginPath(); c.arc(x, 32 + (i % 3) * 8, 13, 0, 7); c.fill(); ink('#7a4018') }
  })
  shop('shop1', 77); shop('shop2', 1234)
  cell('win', 320, 192, (w, h) => { room(w, h, 5); ink('#6a2f12'); c.fillRect(0, h - 22, w, 22); for (const [x, q] of [[70, 58], [104, 82], [232, 66]]) { ink('#f7e6c4'); c.fillRect(x, h - 22 - q, 18, q); ink('#fff6d8'); c.beginPath(); c.ellipse(x + 9, h - 34 - q, 6, 13, 0, 0, 7); c.fill() } ink('#1d5a3c'); tree(168, h - 130, 104); for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { const g = c.createRadialGradient(x, y, 8, x, y, 74); g.addColorStop(0, 'rgba(214,232,250,.95)'); g.addColorStop(1, 'rgba(214,232,250,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h) } })
  const lit = (name, text) => cell(name, 768, 116, (w, h) => { ink('#fff'); const th = 74; centre(text, w, 21, th, { width: Math.min(1, (w - 30) / textWidth(text, th)), weight: 1.25 }) })
  lit('cocoa', 'HOT COCOA'); lit('ginger', 'GINGERBREAD')
  if (VILLAGE) cell('lancet', 256, 595, () => { c.scale(0.8, 0.8); const w = 320, h = 744; // church window: coloured glass in lead, a star over a fir in the snow. What lies outside the point stays clear
    const q = createRng(2412), sh = h * 0.409, LEAD = '#12100e', mix = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map((s) => Math.max(0, Math.min(255, ((n >> s) & 255) * k + (k > 1 ? 10 * (k - 1) : 0)))).join()})` }
    const path = (p) => { c.beginPath(); p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.closePath() }
    /** One piece of glass: thicker and thinner places, a few bubbles, lead round it. */
    const pane = (col, p, lead = 5) => { const X = p.map((v) => v[0]), Y = p.map((v) => v[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = 0.82 + q() * 0.36, a = q() * 6.28, m = [(x0 + x1) / 2, (y0 + y1) / 2], d = Math.hypot(x1 - x0, y1 - y0) / 2, g = c.createLinearGradient(m[0] - Math.cos(a) * d, m[1] - Math.sin(a) * d, m[0] + Math.cos(a) * d, m[1] + Math.sin(a) * d)
      g.addColorStop(0, mix(col, k * 0.72)); g.addColorStop(0.5 + q() * 0.2, mix(col, k * 1.08)); g.addColorStop(1, mix(col, k * 0.84)); c.save(); path(p); c.fillStyle = g; c.fill(); c.clip()
      for (let i = 0; i < d * 0.5; i++) { c.fillStyle = q() < 0.5 ? 'rgba(255,250,230,.10)' : 'rgba(10,8,20,.12)'; const u = x0 + q() * (x1 - x0), v = y0 + q() * (y1 - y0); c.beginPath(); c.ellipse(u, v, 1 + q() * 2.4, 3 + q() * 12, a + 0.3 * q(), 0, 7); c.fill() } c.restore(); c.strokeStyle = LEAD; c.lineWidth = lead; c.lineJoin = 'round'; path(p); c.stroke() }
    path([[0, h], [w, h], [w, sh], [w / 2, 0], [0, sh]]); c.save(); c.clip(); c.fillStyle = LEAD; c.fillRect(0, 0, w, h)
    const a = 46, b = 62; for (let j = -1; j < h / b * 2 + 1; j++) for (let i = -1; i < w / a + 1; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * a + a / 2, y = j * b / 2, low = y > h * 0.80 + Math.sin(x * 0.02) * 14, near = Math.hypot(x - w / 2, y - h * 0.27) < 118; pane(low ? ['#cfdcea', '#b4c8e0', '#e6e2d2'][Math.floor(q() * 3)] : near ? ['#5a78b4', '#7c8cc0', '#4a68a4'][Math.floor(q() * 3)] : ['#26407c', '#1f3468', '#34549a', '#2c4a72'][Math.floor(q() * 4)], [[x, y - b / 2], [x + a / 2, y], [x, y + b / 2], [x - a / 2, y]], 4) }
    const m = w / 2, T = h * 0.40; for (const [y, u, v] of [[0.62, 104, 0.80], [0.52, 84, 0.70], [T / h, 60, 0.585]]) for (const s of [-1, 1]) pane(s < 0 ? '#2f7a48' : '#245f3c', [[m, h * y - 26], [m + s * u, h * v], [m + s * u * 0.45, h * v + 14], [m, h * v]], 6); pane('#7a5430', [[m - 13, h * 0.80], [m + 13, h * 0.80], [m + 13, h * 0.875], [m - 13, h * 0.875]], 5)
    for (const [x, y] of [[-30, 0.555], [22, 0.525], [-52, 0.665], [34, 0.645], [-8, 0.615], [-70, 0.775], [58, 0.765], [6, 0.735], [-30, 0.715]]) { c.fillStyle = LEAD; c.beginPath(); c.arc(m + x, h * y, 10.5, 0, 7); c.fill(); const g = c.createRadialGradient(m + x - 2, h * y - 2, 0, m + x, h * y, 8); g.addColorStop(0, '#fff2c0'); g.addColorStop(1, '#e8952c'); c.fillStyle = g; c.beginPath(); c.arc(m + x, h * y, 7.5, 0, 7); c.fill() }
    const cy = h * 0.27; for (let i = 0; i < 16; i++) { const t = i * Math.PI / 8, R = i % 4 === 0 ? 92 : i % 2 ? 24 : 54, r2 = (i + 1) % 4 === 0 ? 92 : (i + 1) % 2 ? 24 : 54, n = t + Math.PI / 8; pane(i % 2 ? '#ffcf5a' : '#ffe9a4', [[m, cy], [m + Math.sin(t) * R, cy - Math.cos(t) * R], [m + Math.sin(n) * r2, cy - Math.cos(n) * r2]], 4) }
    { const g = c.createRadialGradient(m, cy, 0, m, cy, 17); g.addColorStop(0, '#fffbe6'); g.addColorStop(1, '#ffd878'); c.fillStyle = g; c.strokeStyle = LEAD; c.lineWidth = 4; c.beginPath(); c.arc(m, cy, 16, 0, 7); c.fill(); c.stroke() }
    const e = 24, rim = (p0, p1, n, col) => { for (let i = 0; i < n; i++) { const f = (t) => [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], u = f(i / n), v = f((i + 1) / n), L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = -(p1[1] - p0[1]) / L * e, ny = (p1[0] - p0[0]) / L * e; pane(col[i % col.length], [u, v, [v[0] + nx, v[1] + ny], [u[0] + nx, u[1] + ny]], 5) } }, C = ['#d88a34', '#e8b458', '#b8683a'] // a border of amber, clockwise so the inside lies to the right
    rim([0, sh], [m, 0], 5, C); rim([m, 0], [w, sh], 5, C); rim([w, sh], [w, h], 7, C); rim([w, h], [0, h], 5, ['#b8683a', '#d88a34']); rim([0, h], [0, sh], 7, C)
    { const g = c.createRadialGradient(m, h * 0.55, 20, m, h * 0.55, h * 0.62); g.addColorStop(0, 'rgba(255,196,110,.30)'); g.addColorStop(0.6, 'rgba(255,170,90,.06)'); g.addColorStop(1, 'rgba(8,8,24,.42)'); c.fillStyle = g; c.fillRect(0, 0, w, h) }
    for (let i = 0; i < 360; i++) { const x = q() * w, y = h - Math.pow(q(), 2.2) * h * 0.22, R = 3 + q() * 11, g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(222,232,244,.26)'); g.addColorStop(1, 'rgba(222,232,244,0)'); c.fillStyle = g; c.fillRect(x - R, y - R, 2 * R, 2 * R) } c.restore() })
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter
  return tx
}
