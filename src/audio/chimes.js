import { hz } from './score.js'

// Instruments of the season: things that are struck, plucked, shaken, bowed and blown, and the hall they stand in.
const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export function createChimes(d, k) {
  const { R, rng, sr } = d
  const c = {
    /** Struck metal: partials [ratio, gain, decay], with an attack that is not quite instant (a = seconds). */
    ring(dst, at, f, list, amp, a = 0) {
      const all = []; for (const [r, g, t] of list) { all.push([f * r, g, t]); if (a) all.push([f * r, -g, t * a / (t + a)]) }
      return d.modes(dst, at, all, amp, 3e-4)
    },
    /** Music box: a steel tooth, plucked. Pure, with a faint wiry start. */
    box(dst, at, n, v = 0.7) {
      const f = hz(n), T = 0.95 * (900 / f) ** 0.55, b = 0.6 + 0.6 * v
      c.ring(dst, at, f, [[1, 0.62, T], [1.0011, 0.3, T * 0.8], [2.003, 0.1 * b, T * 0.42], [3.01, 0.05 * b, T * 0.25], [6.27, 0.13 * b, 0.055], [11.2, 0.05 * b, 0.02]], v * 0.62, 0.0006)
      return k.burst(dst, at, { f: [['bp', 3200, 0.8]], a: 0.0002, tau: 0.0016, g: 0.05 * v })
    },
    /** Celesta: felt on steel over a wooden box. Rounder than the music box. */
    celesta(dst, at, n, v = 0.7) {
      const f = hz(n), T = 1.25 * (600 / f) ** 0.5
      c.ring(dst, at, f, [[1, 0.8, T], [0.9992, 0.24, T * 0.7], [2, 0.05, T * 0.5], [3.98, 0.13 * v, 0.11], [9.4, 0.03 * v, 0.02]], v * 0.6, 0.0016)
      return k.burst(dst, at, { f: [['bp', 520, 0.8]], a: 0.001, tau: 0.009, g: 0.05 * v })
    },
    glock(dst, at, n, v = 0.6, long = 1) {
      const f = hz(n), T = 1.5 * long * (1500 / f) ** 0.6
      return c.ring(dst, at, f, [[1, 0.7, T], [1.0007, 0.25, T * 0.85], [2.756, 0.24 * (0.5 + v), 0.3 * long], [5.404, 0.12 * (0.4 + v), 0.1], [8.93, 0.05 * v, 0.035]], v * 0.6, 0.0004)
    },
    /** Tubular bell. n is the note you hear; the strongest partials sit an octave and a twelfth above it. */
    tubular(dst, at, n, v = 0.6, long = 1) {
      const f = hz(n), T = 2.1 * long * (260 / f) ** 0.4
      c.ring(dst, at, f, [[1, 0.42, T * 0.8], [2, 0.8, T], [2.0014, 0.25, T * 0.9], [2.997, 0.5, T * 0.72], [4.07, 0.3 * (0.5 + v), T * 0.42], [5.33, 0.18 * (0.4 + v), T * 0.27], [6.8, 0.1 * v, T * 0.16], [9.1, 0.05 * v, 0.1]], v * 0.42, 0.0009)
      return k.burst(dst, at, { f: [['bp', 1500, 0.8]], a: 0.0003, tau: 0.004, g: 0.08 * v })
    },
    /** Church bell with its minor third, hum below and nominal above. */
    church(dst, at, f, v = 0.6, long = 1) {
      const T = 2.6 * long; c.ring(dst, at, f, [[0.5, 0.5, T * 1.4], [0.5009, 0.2, T], [1, 0.62, T * 0.8], [1.19, 0.5, T * 0.7], [1.193, 0.2, T * 0.6], [1.5, 0.22, T * 0.4], [2, 0.75, T * 0.5], [2.005, 0.25, T * 0.4], [2.52, 0.24, T * 0.25], [3.01, 0.28, T * 0.2], [4.05, 0.16, T * 0.13], [5.4, 0.08, T * 0.08]], v * 0.3, 0.002)
      return k.burst(dst, at, { f: [['bp', f * 3, 0.7]], a: 0.0006, tau: 0.012, g: 0.1 * v })
    },
    /** Handbell, short: crisp enough for fast notes. */
    chime(dst, at, n, v = 0.7, T = 0.34) {
      const f = hz(n)
      c.ring(dst, at, f, [[1, 0.62, T], [1.0012, 0.2, T], [2.0, 0.3, T * 0.6], [3.0, 0.36 * (0.35 + 0.65 * v), T * 0.5], [4.2, 0.18 * v, 0.09], [5.43, 0.12 * v, 0.05], [8.1, 0.05 * v, 0.02]], v * 0.6, 0.0007)
      return k.burst(dst, at, { f: [['bp', 2300, 0.8]], a: 0.0002, tau: 0.0022, g: 0.09 * v })
    },
    /** Glass: thin, high and uneven. size 1 = a bauble on the tree. */
    glass(dst, at, f, v = 0.5, T = 0.12) {
      return c.ring(dst, at, f, [[1, 0.6, T], [1.004, 0.25, T * 0.8], [2.32, 0.4, T * 0.6], [4.25, 0.24, T * 0.35], [6.63, 0.12, T * 0.2], [9.38, 0.06, T * 0.12]], v)
    },
    /** A bauble that breaks: the crack, the shell falling apart, shards skipping over the ground. */
    shatter(dst, at, { size = 1, g = 1, dur = 0.7, n = 60 }) {
      const s = 1 / size; k.burst(dst, at, { f: [['hp', 2600 * s]], a: 0.0002, tau: 0.007, g: 0.55 * g }); k.burst(dst, at, { f: [['bp', 5200 * Math.min(1.2, s), 0.6]], a: 0.0003, tau: 0.03, g: 0.3 * g })
      for (let i = 0; i < 5; i++) c.glass(dst, at + R(0, 0.004), R(1500, 3600) * s, 0.24 * g, R(0.03, 0.1) * size)
      for (let i = 0; i < n; i++) { const u = rng() ** 1.9, t = at + 0.004 + u * dur; c.ring(dst, t, R(2400, 7800) * s ** 0.5, [[1, 0.6, R(0.006, 0.05)], [R(1.7, 2.6), 0.3, R(0.004, 0.02)]], R(0.04, 0.3) * g * (1 - u * 0.8)) }
      return dst
    },
    /** A hand on a strap of jingle bells: some twenty little bells, each with a pellet that bounces. g = how hard. */
    shake(dst, at, g = 1, { n = 14, spread = 0.05, dark = 1 } = {}) {
      for (let i = 0; i < n; i++) {
        const b = c.strap[Math.floor(rng() * c.strap.length)], late = Math.abs(rng() + rng() - 1); let t = at + late * spread, v = g * R(0.25, 1) * (1 - late * 0.5)
        for (let j = 0; j < 3; j++) { d.modes(dst, t, b.map(([f, a, T]) => [f * dark * (1 + R(-0.002, 0.002)), a * R(0.6, 1), T]), v * 0.17); t += R(0.006, 0.02); v *= R(0.3, 0.6) }
      }
      return k.burst(dst, at, { f: [['bp', 6500 * dark, 0.7]], a: 0.002, tau: 0.02 * (0.6 + g), g: 0.06 * g })
    },
    strap: Array.from({ length: 18 }, () => { const f = R(2150, 3900), T = R(0.03, 0.075); return [[f, 0.7, T], [f * R(1.31, 1.42), 0.45, T * 0.8], [f * R(1.9, 2.15), 0.42, T * 0.6], [f * R(2.6, 2.95), 0.22, T * 0.4]] }),
    /** Harp string: a plucked row of overtones, the higher ones gone first. */
    harp(dst, at, n, v = 0.5) {
      const f = hz(n), T = 1.15 * (220 / f) ** 0.45, list = []; for (let h = 1; h < 13; h++) { const fr = f * h * Math.sqrt(1 + 0.00012 * h * h); if (fr > 7000) break; list.push([fr / f, Math.abs(Math.sin(h * Math.PI * 0.31)) / h ** (1.45 - 0.35 * v), T / (1 + 0.5 * (h - 1))]) }
      c.ring(dst, at, f, list, v * 0.75, 0.0012); return k.burst(dst, at, { f: [['bp', 900, 0.7]], a: 0.0006, tau: 0.006, g: 0.045 * v })
    },
    /** Bright brass: buzzing lips, opening with the breath. Three players who never quite agree. */
    brass(dst, at, n, len, g = 0.3, bright = 1) {
      const f = hz(n), s = len + 0.22, x = d.buf(s), a = 0.035
      for (let v = 0; v < 3; v++) { const w = R(4.6, 5.6), q = R(0, 6), e = (v - 1) * 0.0022 + R(-0.0008, 0.0008); d.mix(x, d.saw(s, (t) => f * (1 + e - 0.018 * Math.exp(-t / 0.022) + 0.0032 * Math.min(1, Math.max(0, t - 0.25) * 4) * Math.sin(w * TAU * t + q))), 0, 0.34) }
      const top = Math.min(6200, (1500 + f * 2.6) * bright); d.sweepFilter(x, 'lp', (t) => (t < a * 1.6 ? 300 + (top - 300) * (t / (a * 1.6)) : t < len ? top * (0.62 + 0.38 * Math.exp(-(t - a) / 0.16)) : top * 0.5), 0.9)
      d.eq(x, 'peak', 1250, 1.1, 4); d.eq(x, 'hp', f * 0.7); d.shape(x, [[0, 0], [a, 1], [0.16, 0.8], [Math.max(0.17, len), 0.74], [s, 0]]); return d.mix(dst, x, at, g)
    },

    /** Bowed strings (or a humming choir): one unbroken line of notes for a desk of players.
     *  notes: [{ t, dur, n, v }] in order. Written into the pair [left, right]. A generator: it hands back control now and then. */
    * line(out, notes, { players = 5, detune = 6, vibrato = 9, cut = 1700, pan = 0, width = 0.7, g = 1, attack = 0.3, choir = false, end = 0.7 }) {
      const N = out[0].length, B = 64, M = Math.ceil(N / B) + 1, dt = B / sr, pitch = new Float32Array(M), level = new Float32Array(M), wide = new Float32Array(M); let i = 0, p = notes[0].n, lv = 0
      for (let m = 0; m < M; m++) {
        const t = m * dt; while (i < notes.length - 1 && t >= notes[i + 1].t) i++
        const o = notes[i], prev = notes[i - 1], u = t - o.t; if (u < 0) { pitch[m] = o.n; continue }
        const tied = prev && prev.n === o.n && o.t - prev.t - prev.dur < 0.05, slur = prev && o.t - prev.t - prev.dur < 0.05, next = notes[i + 1], open = !next || next.t - o.t - o.dur > 0.05
        p = slur ? p + (o.n - p) * (1 - Math.exp(-dt / 0.028)) : o.n; pitch[m] = p
        const from = tied ? 1 : slur ? 0.62 : 0, a = slur ? Math.min(attack, o.dur * 0.5) : attack, rise = u < a ? from + (1 - from) * (0.5 - 0.5 * Math.cos(Math.PI * u / a)) : 1, tail = open && u > o.dur ? Math.max(0, 1 - (u - o.dur) / end) ** 2 : 1
        const goal = o.v * rise * tail * (0.92 + 0.14 * Math.sin(Math.PI * clamp(u / o.dur, 0, 1))); lv += (goal - lv) * (1 - Math.exp(-dt / 0.05)); level[m] = lv; wide[m] = clamp((u - (tied ? 0 : 0.18)) / 0.6, tied ? 0.8 : 0, 1)
      }
      const L = new Float32Array(N), Q = new Float32Array(N)
      for (let v = 0; v < players; v++) {
        const s = players > 1 ? v / (players - 1) * 2 - 1 : 0, w = R(4.7, 5.9), ph0 = R(0, TAU), a = (clamp(pan + s * width, -1, 1) + 1) * Math.PI / 4, gl = Math.cos(a) * g / players, gr = Math.sin(a) * g / players, lag = Math.round(R(0, 0.03) / dt), side = s * detune + R(-1.5, 1.5); let ph = rng(), drift = 0, aim = 0
        for (let m = 0; m < M - 1; m++) {
          const j = Math.max(0, m - lag), e0 = level[Math.max(0, j - 1)], e1 = level[j]; if ((m & 127) === 0) aim = R(-4, 4); drift += (aim - drift) * 0.012; if (e0 < 1e-4 && e1 < 1e-4) continue
          const inc = hz(pitch[j] + (side + drift + vibrato * wide[j] * Math.sin(ph0 + TAU * w * m * dt)) / 100) / sr, o = m * B, to = Math.min(N, o + B)
          for (let q = o; q < to; q++) {
            ph += inc; if (ph >= 1) ph -= 1; let y = 2 * ph - 1; if (ph < inc) { const z = ph / inc; y -= z + z - z * z - 1 } else if (ph > 1 - inc) { const z = (ph - 1) / inc; y -= z * z + z + z + 1 }
            y *= e0 + (e1 - e0) * (q - o) / B; L[q] += y * gl; Q[q] += y * gr
          }
          if ((m & 4095) === 4095) yield
        }
      }
      for (const [x, dst] of [[L, out[0]], [Q, out[1]]]) {
        let hush = 0; for (let q = 0; q < N; q++) { hush = hush * 0.6 + (rng() - 0.5) * 0.03; x[q] += hush * level[q >> 6] * g }                              // bow hair, breath
        if (choir) { const a = d.eq(Float32Array.from(x), 'bp', 360, 2.2), b = d.eq(Float32Array.from(x), 'bp', 780, 3.2), e = d.eq(x, 'bp', 2650, 4); for (let q = 0; q < N; q++) dst[q] += a[q] * 1.6 + b[q] * 0.9 + e[q] * 0.13 }
        else { d.eq(x, 'lp', cut, 0.6); d.eq(x, 'lp', cut * 2.4, 0.7); for (let q = 0; q < N; q++) dst[q] += x[q] }
        yield
      }
    },

    /** The wooden bodies of the instruments: once for the whole orchestra. */
    wood(pair) { for (const x of pair) { d.eq(x, 'peak', 290, 1.1, 3); d.eq(x, 'peak', 480, 1.4, 2); d.eq(x, 'peak', 1150, 1.2, -2); d.eq(x, 'hp', 60) } return pair },
    /** A hall: four diffusers on each side, then eight lines that feed each other and drift a little. In place of [left, right] comes the echo alone. */
    * hall([l, r], { t60 = 2.8, damp = 4200, pre = 0.025, lowcut = 130, size = 1.25 }) {
      const N = l.length, ms = [41.3, 47.9, 53.7, 59.3, 67.1, 73.9, 83.3, 91.7], len = ms.map((m) => Math.round(m * size * sr / 1000)), G = len.map((n) => 10 ** (-3 * n / sr / t60)), lines = len.map((n) => new Float32Array(n + 40)), size8 = lines.map((x) => x.length), P = new Int32Array(8), S = new Float64Array(8), x = new Float64Array(8), kd = 1 - Math.exp(-TAU * damp / sr)
      const ap = [[4.77, 0.72], [3.59, 0.72], [12.73, 0.62], [9.31, 0.62]].map(([m, g]) => [0, 1].map((s) => ({ b: new Float32Array(Math.round((m + s * 0.41) * sr / 1000)), i: 0, g }))), pd = Math.round(pre * sr), hl = d.eq(Float32Array.from(l), 'hp', lowcut), hr = d.eq(Float32Array.from(r), 'hp', lowcut)
      for (let i = 0; i < N; i++) {
        let a = i >= pd ? hl[i - pd] : 0, b = i >= pd ? hr[i - pd] : 0
        for (const [p, q] of ap) { let z = p.b[p.i], y = z - p.g * a; p.b[p.i] = a + p.g * y; if (++p.i === p.b.length) p.i = 0; a = y; z = q.b[q.i]; y = z - q.g * b; q.b[q.i] = b + q.g * y; if (++q.i === q.b.length) q.i = 0; b = y }
        const wob = i / sr * TAU
        for (let j = 0; j < 8; j++) {
          const n = size8[j], m = j < 4 ? 12 + 9 * Math.sin(wob * (0.31 + j * 0.13) + j * 1.7) : 0, back = len[j] - m, w = Math.floor(back), fr = back - w; let q = P[j] - w; if (q < 0) q += n; let q2 = q - 1; if (q2 < 0) q2 += n
          const y = lines[j][q] * (1 - fr) + lines[j][q2] * fr; S[j] += (y - S[j]) * kd; x[j] = S[j] * G[j]
        }
        l[i] = (x[0] - x[2] + x[4] - x[6] + 0.5 * (x[1] + x[5])) * 0.42; r[i] = (x[1] - x[3] + x[5] - x[7] + 0.5 * (x[0] + x[4])) * 0.42
        for (let h = 1; h < 8; h <<= 1) for (let j = 0; j < 8; j++) if (!(j & h)) { const u = x[j], v = x[j | h]; x[j] = u + v; x[j | h] = u - v }
        for (let j = 0; j < 8; j++) { lines[j][P[j]] = x[j] * 0.35355339 + (j & 1 ? b : a) * (j & 2 ? -1 : 1); if (++P[j] === size8[j]) P[j] = 0 }
        if ((i & 32767) === 32767) yield
      }
      return [l, r]
    },
    /** Finish an all-at-once hall for short sounds. */
    room(pair, o) { const g = c.hall(pair, o); while (!g.next().done); return pair },
    /** Put a mono sound on the stage: into the dry pair and into the pair that goes to the hall. */
    place(x, at, pan, dry, wet, g = 1, send = 0.3) {
      d.fade(x, 0, Math.min(0.4, x.length / sr * 0.22))                               // a note that still rings when its buffer ends must not be cut off with a click
      const a = (clamp(pan, -1, 1) + 1) * Math.PI / 4, l = Math.cos(a) * 1.41 * g, r = Math.sin(a) * 1.41 * g
      if (dry) { d.mix(dry[0], x, at, l); d.mix(dry[1], x, at, r) } if (wet) { d.mix(wet[0], x, at, l * send); d.mix(wet[1], x, at, r * send) }
    },
  }
  return c
}
