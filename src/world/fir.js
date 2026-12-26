import * as THREE from 'three'
import { createRng } from '../core/rng.js'

// Fir twigs, drawn once at load. Upper half of the sheet: one branch from its foot (left) to its tip.
// Lower half: a bushy garland that repeats along its length.
export const FIR = { branch: [0.004, 0.504, 0.996, 0.996], garland: [0, 0.01, 1, 0.49] }

export function createFir() {
  const W = 1024, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const c = cv.getContext('2d'), rng = createRng(1224), G = ['#12301f', '#173b26', '#1d4a2f', '#245a38', '#2c6a43', '#3b7d52']
  c.lineCap = 'round'
  const needle = (x, y, a, l, k) => { c.strokeStyle = G[Math.min(5, Math.max(0, Math.round(k + rng.range(-1, 1))))]; c.lineWidth = rng.range(2.2, 3.6); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, x + Math.cos(a - 0.12) * l, y + Math.sin(a - 0.12) * l); c.stroke() }
  /** Twig with needles on both sides. */
  const twig = (x, y, a, len, nl, lite = 0) => {
    const n = Math.round(len / 3.4); let px = x, py = y; c.strokeStyle = '#3a2718'; c.lineWidth = Math.max(2, len / 60)
    for (let i = 0; i < n; i++) { const t = i / n, q = a + Math.sin(t * 2.4) * 0.1; const nx = px + Math.cos(q) * len / n, ny = py + Math.sin(q) * len / n; c.strokeStyle = '#3a2718'; c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke(); for (const s of [-1, 1]) needle(nx, ny, q + s * rng.range(0.45, 0.95), nl * (1 - t * 0.45) * rng.range(0.75, 1.15), 1 + t * 2.2 + lite + (s < 0 ? 0.6 : 0)); px = nx; py = ny }
    needle(px, py, a, nl * 0.7, 4 + lite)
  }
  // branch: twigs first, then the stem on top
  const Y = H / 4
  for (let i = 0; i < 26; i++) { const t = i / 26, x = 10 + t * 930; for (const s of [-1, 1]) twig(x + rng.range(-8, 8), Y, s * rng.range(0.62, 0.86) * (1 - t * 0.35), Math.min(236, 40 + 330 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.80)), 0.8) * (1 - t * 0.55)) * rng.range(0.85, 1.05), 27) }
  twig(4, Y, 0, 985, 30, 1)
  // garland: twigs both ways, drawn three times so the left and right edge fit together
  for (let i = 0; i < 74; i++) { const x = rng() * W, s = i % 2 ? 1 : -1, a = s * rng.range(0.35, 1.25), l = rng.range(120, 225), k = rng() * 1.5, seed = rng.int ? rng.int(1, 9999) : 1; for (const o of [-W, 0, W]) { if (x + o < -260 || x + o > W + 260) continue; c.save(); c.beginPath(); c.rect(0, H / 2, W, H / 2); c.clip(); twig(x + o, H * 0.75 + rng.range(-6, 6) * 0, a, l, 27, k); c.restore() } void seed }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true
  return t
}
