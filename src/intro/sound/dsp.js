import { createRng } from '../../core/rng.js'

// Small offline sound toolbox. Plain arrays in, plain arrays out: runs in a worker, on the page and in Node.
const TAU = Math.PI * 2
export function createDsp(sr = 48000, seed = 1) {
  const rng = createRng(seed), R = (a, b) => a + (b - a) * rng(), len = (s) => Math.max(1, Math.ceil(s * sr))
  const d = {
    sr, rng, R, len,
    buf: (s) => new Float32Array(len(s)),
    noise(s) { const x = d.buf(s); for (let i = 0; i < x.length; i++) x[i] = rng() * 2 - 1; return x },
    pink(s) { const x = d.buf(s); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { const w = rng() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; x[i] = (a + b + c + w * 0.1848) * 0.22 } return x },
    mix(dst, src, at = 0, g = 1) { const o = Math.round(at * sr), n = Math.min(src.length, dst.length - o); for (let i = Math.max(0, -o); i < n; i++) dst[o + i] += src[i] * g; return dst },
    gain(x, g) { for (let i = 0; i < x.length; i++) x[i] *= g; return x },
    /** Attack, hold, then exponential decay with time constant tau. */
    env(x, a, tau, hold = 0) { const A = a * sr, H = hold * sr, k = Math.exp(-1 / (tau * sr)); let e = 1; for (let i = 0; i < x.length; i++) { if (i < A) x[i] *= i / A; else if (i >= A + H) { x[i] *= e; e *= k } } return x },
    /** Breakpoint envelope: [[time, value], ...], smooth between points. */
    shape(x, pts) { let k = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; while (k < pts.length - 2 && t >= pts[k + 1][0]) k++; const [t0, v0] = pts[k], [t1, v1] = pts[k + 1]; let u = Math.min(1, Math.max(0, (t - t0) / Math.max(1e-6, t1 - t0))); u = u * u * (3 - 2 * u); x[i] *= v0 + (v1 - v0) * u } return x },
    fade(x, a = 0.001, b = 0.02) { const A = Math.min(x.length, len(a)), B = Math.min(x.length, len(b)); for (let i = 0; i < A; i++) x[i] *= i / A; for (let i = 0; i < B; i++) x[x.length - 1 - i] *= i / B; return x },
    /** Fixed biquad, in place. */
    eq(x, type, f, q = 0.707, db = 0) {
      const w = TAU * Math.min(f, sr * 0.48) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, db / 40)
      let b0, b1, b2, a0, a1, a2
      if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
      else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
      else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
      else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A }
      else { const r = 2 * Math.sqrt(A) * al, hi = type === 'hs' ? -1 : 1; b0 = A * (A + 1 - hi * (A - 1) * c + r); b1 = hi * 2 * A * (A - 1 - hi * (A + 1) * c); b2 = A * (A + 1 - hi * (A - 1) * c - r); a0 = A + 1 + hi * (A - 1) * c + r; a1 = -hi * 2 * (A - 1 + hi * (A + 1) * c); a2 = A + 1 + hi * (A - 1) * c - r }
      b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0
      for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y }
      return x
    },
    /** Filter whose cutoff moves: fc is a function of time in seconds. */
    sweepFilter(x, type, fc, q = 0.8) {
      let a = 0, b = 0, g = 0, k = 1 / q, h = 0
      for (let i = 0; i < x.length; i++) {
        if ((i & 15) === 0) { g = Math.tan(Math.PI * Math.min(Math.max(fc(i / sr), 10), sr * 0.45) / sr); h = 1 / (1 + g * (g + k)) }
        const hp = (x[i] - a * (g + k) - b) * h, bp = g * hp + a, lp = g * bp + b
        a = g * hp + bp; b = g * bp + lp
        x[i] = type === 'lp' ? lp : type === 'hp' ? hp : bp * k
      }
      return x
    },
    /** Falling (or rising) sine: the thump in anything heavy. */
    drop(dst, at, f0, f1, tauF, amp, a, tau, hold = 0, curve = 0) {
      const o = Math.round(at * sr); let ph = 0
      for (let i = 0; o + i < dst.length; i++) { const t = i / sr, e = t < a ? t / a : t < a + hold ? 1 : Math.exp(-(t - a - hold) / tau); if (e < 1e-4 && t > a) break; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / tauF)) / sr; let v = Math.sin(ph); if (curve) v = Math.tanh(v * curve) / Math.tanh(curve); dst[o + i] += v * e * amp }
      return dst
    },
    /** Struck object: damped resonances [frequency, gain, decay time constant]. floor: stop computing below this level (saves time in long music). */
    modes(dst, at, list, amp = 1, floor = 0) {
      const o = Math.round(at * sr)
      for (const [f, g, tau] of list) {
        if (f > sr * 0.46) continue
        const r = Math.exp(-1 / (tau * sr)), c = 2 * r * Math.cos(TAU * f / sr), r2 = r * r, n = Math.min(dst.length - o, len(tau * (floor ? Math.min(7, Math.max(0.5, Math.log(Math.abs(g * amp) / floor + 1e-9))) : 7)))
        let y1 = 0, y2 = 0, x = Math.sin(TAU * f / sr) * g * amp
        for (let i = 0; i < n; i++) { const y = x + c * y1 - r2 * y2; x = 0; y2 = y1; y1 = y; dst[o + i] += y }
      }
      return dst
    },
    /** Pressure wave of a blast: instant rise, fall below zero, recovery. T = length of the push. */
    blast(dst, at, T, amp) { const o = Math.round(at * sr), n = Math.min(dst.length - o, len(T * 9)); for (let i = 0; i < n; i++) { const t = i / sr / T; dst[o + i] += amp * (1 - t) * Math.exp(-1.1 * t) } return dst },
    /** Lift the first moments over the rest: the difference between a puff and a bang. */
    punch(x, amount, tau) { for (let i = 0; i < x.length; i++) x[i] *= 1 + amount * Math.exp(-i / sr / tau); return x },
    drive(x, k) { const m = 1 / Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) * m; return x },
    peak(x) { let m = 0; for (const c of Array.isArray(x) ? x : [x]) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > m) m = v } return m },
    norm(x, p = 0.95) { const m = d.peak(x), g = m > 0 ? p / m : 1; for (const c of Array.isArray(x) ? x : [x]) d.gain(c, g); return x },
    /** Room or yard: eight delay lines feeding each other. Returns [left, right]. */
    space(x, { t60 = 1.2, size = 1, damp = 3500, pre = 0, tail = t60, lowcut = 90, spread = 1 }) {
      const base = [29.7, 37.1, 41.1, 43.7, 53.3, 61.7, 67.9, 79.3].map((m) => Math.round(m * size * sr / 1000)), L = base.map((n) => new Float32Array(n)), P = new Int32Array(8), S = new Float32Array(8), g = base.map((n) => Math.pow(10, -3 * n / sr / t60)), k = 1 - Math.exp(-TAU * damp / sr)
      const N = x.length + len(tail), l = new Float32Array(N), r = new Float32Array(N), pd = Math.round(pre * sr), o = new Float32Array(8)
      for (let i = 0; i < N; i++) {
        const v = i - pd >= 0 && i - pd < x.length ? x[i - pd] : 0; let sum = 0
        for (let j = 0; j < 8; j++) { S[j] += (L[j][P[j]] - S[j]) * k; o[j] = S[j] * g[j]; sum += o[j] }
        sum *= 0.25
        for (let j = 0; j < 8; j++) { L[j][P[j]] = v * (j & 1 ? -1 : 1) + o[j] - sum; if (++P[j] === base[j]) P[j] = 0 }
        const m = (o[0] + o[3] - o[5] + o[6]) * 0.5, s = (o[1] - o[2] + o[4] - o[7]) * 0.5 * spread
        l[i] = m + s; r[i] = m - s
      }
      d.eq(l, 'hp', lowcut); d.eq(r, 'hp', lowcut)
      return [l, r]
    },
    /** Repeat x with delays: [[time, gain, lowpass, pan], ...] into a stereo pair. */
    echoes(x, seconds, list) {
      const l = d.buf(seconds), r = d.buf(seconds)
      for (const [t, g, lp, pan] of list) { const c = d.eq(Float32Array.from(x), 'lp', lp), a = (pan + 1) * Math.PI / 4; d.mix(l, c, t, g * Math.cos(a) * 1.41); d.mix(r, c, t + Math.abs(pan) * 0.0004, g * Math.sin(a) * 1.41) }
      return [l, r]
    },
    /** Steady tone from a list of harmonics, frequency as a function of time. */
    tone(s, f, harm) { const x = d.buf(s); let ph = 0; for (let i = 0; i < x.length; i++) { ph += (typeof f === 'function' ? f(i / sr) : f) / sr; if (ph > 1) ph -= 1; let v = 0; for (let h = 0; h < harm.length; h++) if (harm[h]) v += Math.sin(TAU * ph * (h + 1)) * harm[h]; x[i] = v } return x },
    saw(s, f, width = 0) { const x = d.buf(s); let ph = rng(); for (let i = 0; i < x.length; i++) { const fr = typeof f === 'function' ? f(i / sr) : f, dt = fr / sr; ph += dt; if (ph >= 1) ph -= 1; let v = 2 * ph - 1; if (ph < dt) { const q = ph / dt; v -= q + q - q * q - 1 } else if (ph > 1 - dt) { const q = (ph - 1) / dt; v -= q * q + q + q + 1 } x[i] = v } return x },
    /** Make the end run into the beginning, for loops. */
    loop(x, cross) { const n = len(cross), out = x.slice(0, x.length - n); for (let i = 0; i < n; i++) { const u = i / n; out[i] = x[i] * Math.sqrt(u) + x[x.length - n + i] * Math.sqrt(1 - u) } return out },
  }
  return d
}
