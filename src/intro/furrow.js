import * as THREE from 'three'
import { START, PULL, SINK, ELBOW, FOOT, right, travel } from './crawl.js'

// What the crawl leaves behind: a furrow pressed by belly and thighs, beside it the prints of forearms, knees and boots exactly where crawl.js puts them,
// snow squeezed out to the sides and pushed back behind every elbow and boot, all of it crumbling at the edges.
const { clamp, lerp } = THREE.MathUtils, { exp, abs, max, min, hypot } = Math
const ss = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1 }
/** Distance to the line a-b and the place along it 0..1. */
const line = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return [hypot(x - ax - dx * t, y - ay - dy * t), t] }

// f runs forward from where the hips were at the start; at: how far the hips had come when the mark was made
const LIST = []
for (let i = -9; i <= 23; i++) {
  const m = right(i) ? 1 : -1, arm = (i + travel(0.52)) * PULL, leg = (i + travel(0.60)) * PULL, f = (i + 1) * PULL, j = (k) => hash(i * 3.7, k) - 0.5
  const ex = m * ELBOW.x, ef = f + ELBOW.f; LIST.push({ f: ef + 0.1, r: 0.055, deep: SINK.arm + 0.020, a: [ex, ef - 0.02], b: [ex - m * 0.115 + j(1) * 0.02, ef + 0.23], at: arm, push: 0.030, lip: 1.5, back: [ex + m * 0.01, ef - 0.10] })
  LIST.push({ f: ef + 0.28, r: 0.050, deep: SINK.arm * 0.75, a: [ex - m * 0.12, ef + 0.24], b: [ex - m * 0.15, ef + 0.30], at: arm, push: 0.008, back: [ex - m * 0.15, ef + 0.38] })
  const kx = -m * 0.50, kf = f - 0.17 + j(2) * 0.03; LIST.push({ f: kf, r: 0.070, deep: SINK.leg * 0.72, a: [kx, kf], b: [-m * 0.27, kf + 0.04], at: leg, push: 0.022, back: [kx - m * 0.09, kf - 0.02] })
  const bx = -m * FOOT.wide, bf = f + FOOT.near; LIST.push({ f: bf, r: 0.050, deep: SINK.leg * 0.85, a: [bx + m * 0.02, bf + 0.03], b: [bx - m * 0.12, bf - 0.12], at: leg, push: 0.034, back: [bx - m * 0.02, bf - 0.15] })
}

/** The snow at x beside the lane's middle and at world z: how much it moves (metres), how far the hips have come when it does (as a z), how much of the wave in front of the chest passes here. */
export function furrow(d, z, out = {}) {
  const f = START - z, chest = f - 0.50, rag = vn(d * 21, f * 21) * 0.5 + vn(d * 47 + 3, f * 47) * 0.32, slow = vn(f * 2.1, 4.2), half = 0.262 + 0.022 * slow + 0.020 * rag
  // belly and thighs; the floor is smoothed by the cloth, with long scratches of buttons and buckles
  let y = -SINK.belly * exp(-((abs(d) / half) ** 6)) * (1 + 0.05 * vn(d * 4, f * 3)), worn = 0.35, best = abs(y), at = chest
  y += exp(-((d / 0.2) ** 4)) * 0.004 * vn(d * 70, f * 2.2)
  // the arms press the shoulders of the furrow down, beyond them the snow is squeezed up and breaks into crumbs
  const wide = 0.52 + 0.05 * slow + 0.03 * rag, shelf = ss(abs(d), half - 0.02, half + 0.05) * (1 - ss(abs(d), wide - 0.08, wide + 0.02)); y -= 0.030 * shelf * (1 + 0.6 * vn(d * 9, f * 9))
  const bank = exp(-(((abs(d) - wide - 0.05) / 0.075) ** 2)) * (0.55 + 0.75 * max(0, vn(f * 3.3, d > 0 ? 1.7 : 8.3) + 0.35)); y += bank * (0.034 + 0.026 * rag); if (shelf + bank > 0.3) best = max(best, 0.02)
  let prints = 0
  for (const o of LIST) {
    if (abs(f - o.f) > 0.45) continue
    const [q, t] = line(d, f, ...o.a, ...o.b), e = q / o.r + rag * 0.22, hole = o.deep * exp(-(e ** 4)) * lerp(1, 0.75, t), pile = o.push * exp(-(((d - o.back[0]) ** 2 + (f - o.back[1]) ** 2) / 0.0036)) * (1 + 0.8 * rag), rim = o.push * 0.45 * (o.lip || 1) * exp(-(((e - 1.35) / 0.3) ** 2)) * (1 + rag), k = -hole + pile + rim
    if (abs(k) < 0.0008) continue; prints = max(prints, hole / o.deep); y = hole > 0.01 ? min(y * 0.6, 0) - hole : y + k; if (abs(k) > best * 0.8) { best = abs(k); at = o.at }
  }
  const torn = clamp(abs(y) * 22, 0, 1); y += torn * (0.0045 * vn(d * 33, f * 33) + 0.0030 * vn(d * 71, f * 71)) * (1 - 0.6 * exp(-((d / 0.18) ** 4)))
  out.y = y; out.at = START - at; out.wave = exp(-((abs(d) / 0.30) ** 4)); out.worn = worn; return out
}
