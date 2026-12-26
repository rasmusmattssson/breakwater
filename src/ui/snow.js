// What falls in front of the menu and behind the result: snow, gold confetti, or a little ash.
// One canvas at screen resolution. Nothing runs while it is hidden. With "reduce motion" on it stands still.
import { h, setStyle } from './dom.js'

const still = matchMedia('(prefers-reduced-motion: reduce)')
const PAPER = ['#f0c05a', '#ffe3a0', '#f7f2e6', '#c8323c', '#2f7355', '#d99f38']
const KINDS = { // how many per 1600 x 900: far, middle, near and out of focus, confetti
  snow: { n: [80, 42, 7, 0], color: '255,255,255', fall: 1 },
  gold: { n: [46, 22, 4, 120], color: '255,246,224', fall: 0.9 },
  ash: { n: [70, 34, 3, 0], color: '150,164,188', fall: 0.55 },
}
function dot(color, soft) {
  const c = document.createElement('canvas'); c.width = c.height = 32
  const g = c.getContext('2d'), q = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  q.addColorStop(0, `rgba(${color},1)`); q.addColorStop(soft ? 0.1 : 0.5, `rgba(${color},${soft ? 0.7 : 0.9})`); q.addColorStop(1, `rgba(${color},0)`)
  g.fillStyle = q; g.fillRect(0, 0, 32, 32); return c
}
export function createFall(parent, cls = '') {
  const c = h(parent, 'fall ' + cls, '', 'canvas'), g = c.getContext('2d')
  let list = [], kind = '', W = 0, H = 0, u = 1, t = 0, crisp = null, blur = null, drawn = false
  const R = Math.random
  function fill() {
    const k = KINDS[kind], area = (W * H) / (1440000 * u * u); list = []
    crisp = dot(k.color, false); blur = dot(k.color, true)
    k.n.forEach((n, z) => { for (let i = Math.round(n * area); i > 0; i--) list.push({
      z, x: R() * W, y: R() * H, r: [0.9 + R() * 0.8, 1.6 + R() * 1.5, 7 + R() * 8, 2.6 + R() * 2.4][z] * u,
      v: [16 + R() * 14, 30 + R() * 24, 62 + R() * 34, 58 + R() * 60][z] * u * k.fall, a: [0.35 + R() * 0.3, 0.55 + R() * 0.35, 0.1 + R() * 0.08, 1][z],
      p: R() * 6.28, w: 0.4 + R() * 0.7, s: [5, 11, 22, 26][z] * u, turn: R() * 6.28, spin: (R() - 0.5) * 5, flip: 2 + R() * 5, color: PAPER[(R() * PAPER.length) | 0],
    }) })
    drawn = false
  }
  return {
    el: c,
    resize(unit) { u = unit; W = innerWidth; H = innerHeight; c.width = W; c.height = H; if (kind) fill() },
    set(k) { if (k !== kind) { kind = k; fill() } },
    alpha(v) { setStyle(c, 'opacity', v.toFixed(2)) },
    update(dt) {
      if (!kind || !W || (still.matches && drawn)) return
      if (still.matches) dt = 0
      drawn = true; t += dt
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H)
      for (const f of list) {
        f.y += f.v * dt; f.x += 7 * u * dt * (1 + f.z)
        if (f.y > H + f.r * 2) { f.y = -f.r * 2; f.x = R() * W } if (f.x > W + 20 * u) f.x = -20 * u
        const x = f.x + Math.sin(t * f.w + f.p) * f.s
        g.globalAlpha = f.a
        if (f.z < 3) g.drawImage(f.z === 2 ? blur : crisp, x - f.r, f.y - f.r, f.r * 2, f.r * 2)
        else { // a strip of paper that turns over as it falls
          const a = f.turn + f.spin * t, k = Math.cos(f.p + t * f.flip)
          g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a) * k, Math.cos(a) * k, x, f.y); g.fillStyle = f.color; g.globalAlpha = 0.62 + 0.38 * Math.abs(k); g.fillRect(-f.r, -f.r * 1.7, f.r * 2, f.r * 3.4); g.setTransform(1, 0, 0, 1, 0, 0)
        }
      }
    },
  }
}
