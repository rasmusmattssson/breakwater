// The orchestra of the film. Every instrument is computed: strings and brass from detuned sawteeth, bells from struck partials, drums from falling sines.
// A voice returns a stereo pair [left, right] or one channel; track.js places it in time.
const TAU = Math.PI * 2
export const hz = (n) => 440 * 2 ** ((n - 69) / 12)
export function createVoices(d) {
  const { R, rng, sr, len } = d, cache = new Map(), keep = (k, make) => { let v = cache.get(k); if (!v) cache.set(k, v = make()); return v }
  /** Several players on one note, spread from left to right. Returns the raw sound with no filter. */
  function saws(L, Rr, f, { n = 5, cents = 9, vib = 10, delay = 0.25, pan = 0, wide = 0.5, bend = null }) {
    for (let v = 0; v < n; v++) {
      const u = n > 1 ? v / (n - 1) * 2 - 1 : 0, det = 2 ** ((u * cents + R(-2, 2)) / 1200), rate = R(4.6, 6.1), p0 = R(0, TAU), depth = vib * R(0.6, 1.2) / 1200 * Math.LN2, a = (Math.max(-1, Math.min(1, pan + u * wide)) + 1) * Math.PI / 4, gl = Math.cos(a) / Math.sqrt(n), gr = Math.sin(a) / Math.sqrt(n)
      let ph = rng(), dt = 0
      for (let i = 0; i < L.length; i++) {
        if ((i & 31) === 0) { const t = i / sr; dt = f * det * (1 + depth * Math.min(1, t / delay) * Math.sin(p0 + t * rate * TAU)) * (bend ? bend(t) : 1) / sr }
        ph += dt; if (ph >= 1) ph -= 1; let s = 2 * ph - 1
        if (ph < dt) { const q = ph / dt; s -= q + q - q * q - 1 } else if (ph > 1 - dt) { const q = (ph - 1) / dt; s -= q * q + q + q + 1 }
        L[i] += s * gl; Rr[i] += s * gr
      }
    }
  }
  const both = (p, f) => { f(p[0]); f(p[1]); return p }
  const swell = (x, dur, a, rel, sus = 0.85) => { const A = a * sr, D = dur * sr, E = rel * sr; for (let i = 0; i < x.length; i++) { const g = i < A ? Math.sin(i / A * Math.PI / 2) : i < D ? 1 + (sus - 1) * Math.min(1, (i - A) / (D - A)) : sus * Math.exp(-(i - D) / E * 4.2); x[i] *= g } return x }
  const V = {
    /** Held strings: a chord or one line. */
    strings(notes, dur, { a = 0.12, rel = 0.45, cut = 2400, open = 1, cents = 10, vib = 9, n = 5, trem = 0, pan = null, bend = null, sus = 0.85 } = {}) {
      const s = dur + rel * 1.1, p = [d.buf(s), d.buf(s)]
      for (const m of notes) saws(p[0], p[1], hz(m), { n, cents, vib, pan: pan ?? (m < 50 ? 0.35 : m < 62 ? 0.12 : -0.3), wide: 0.45, bend })
      return both(p, (x) => { d.sweepFilter(x, 'lp', (t) => cut * (0.45 + 0.55 * Math.min(1, t / (a * 1.5))) * (1 + (open - 1) * Math.min(1, t / dur)), 0.6); d.eq(x, 'hp', 60); d.eq(x, 'peak', 420, 1.1, 2.5); d.eq(x, 'peak', 2900, 1.2, 3); swell(x, dur, a, rel, sus); if (trem) for (let i = 0; i < x.length; i++) x[i] *= 1 - trem * (0.5 + 0.5 * Math.sin(i / sr * TAU * 13 + Math.sin(i / sr * 7))) })
    },
    /** One short bow stroke. */
    spic(m, hard = 0.5) { const h = hard > 0.6 ? 2 : hard > 0.35 ? 1 : 0, k = `s${m}.${h}.${(rng() * 3) | 0}`; return keep(k, () => { const s = 0.34, p = [d.buf(s), d.buf(s)]; saws(p[0], p[1], hz(m), { n: 5, cents: 11, vib: 0, pan: m < 50 ? 0.3 : m < 62 ? 0.05 : -0.3, wide: 0.4 }); return both(p, (x) => { d.sweepFilter(x, 'lp', (t) => 500 + [1500, 2800, 4600][h] * Math.exp(-t / 0.07), 0.8); d.eq(x, 'peak', 380, 1, 3); const b = d.eq(d.eq(d.noise(s), 'bp', 2600, 0.6), 'lp', 5000); d.env(b, 0.002, 0.012); d.mix(x, b, 0, 0.35); d.eq(x, 'hp', 70); swell(x, 0.075, 0.006, 0.2, 0.8) }) }) },
    /** Horns and trombones: the louder, the brighter. */
    brass(notes, dur, { power = 0.6, a = 0.06, rel = 0.3, pan = null, swellTo = 1, n = 4 } = {}) {
      const s = dur + rel, p = [d.buf(s), d.buf(s)]
      for (const m of notes) saws(p[0], p[1], hz(m), { n, cents: 7, vib: 6, delay: 0.5, pan: pan ?? (m < 50 ? 0.25 : -0.15), wide: 0.3, bend: (t) => 1 - 0.022 * Math.exp(-t / 0.035) })
      const env = (t) => (t < a ? t / a : t < dur ? 1 + (swellTo - 1) * (t - a) / Math.max(0.01, dur - a) - 0.18 * (1 - Math.exp(-(t - a) / 0.2)) : 0)
      return both(p, (x) => { d.sweepFilter(x, 'lp', (t) => 260 + 3800 * power * Math.max(0, env(t)) ** 1.6 + (t < 0.12 ? 900 * power * (1 - t / 0.12) : 0), 0.9); d.eq(x, 'peak', 520, 1, 4); d.eq(x, 'peak', 1250, 1.2, 3 * power); d.eq(x, 'hp', 55); const D = dur * sr; for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] = Math.tanh(x[i] * 1.5 * (i < D ? env(t) : env(dur - 0.001) * Math.exp(-(t - dur) / rel * 4.5))) * 0.75 } })
    },
    /** Men and women on "ah" (or "oo"). */
    choir(notes, dur, { a = 0.35, rel = 0.7, oo = 0, n = 6, sus = 0.9 } = {}) {
      const s = dur + rel, p = [d.buf(s), d.buf(s)], F = oo ? [[350, 5, 1], [700, 7, 0.35], [2500, 9, 0.06]] : [[660, 5, 1], [1120, 7, 0.62], [2750, 9, 0.24], [3500, 9, 0.12]]
      for (const m of notes) saws(p[0], p[1], hz(m), { n, cents: 15, vib: 26, delay: 0.5, wide: 0.9 })
      return both(p, (x) => { const br = d.noise(s); d.mix(x, br, 0, 0.12); const o = new Float32Array(x.length); for (const [f, q, g] of F) d.mix(o, d.eq(Float32Array.from(x), 'bp', f * R(0.97, 1.03), q), 0, g * 1.9); d.mix(o, d.eq(Float32Array.from(x), 'lp', 420), 0, 0.28); o.forEach((v, i) => { x[i] = v }); swell(x, dur, a, rel, sus) })
    },
    /** A small music box, a little out of tune, as if it had been through a war. */
    box(m, g = 1, worn = 0) { const f = hz(m) * 2 ** (R(-1, 1) * worn / 1200), x = d.buf(2.4); d.modes(x, 0, [[f, 1, 0.75], [f * 2.003, 0.16, 0.4], [f * 3.98, 0.11, 0.16], [f * 6.27, 0.13, 0.07], [f * 10.1, 0.05, 0.03]], g, 2e-4); const k = d.eq(d.noise(0.02), 'bp', 5200, 1); d.env(k, 0.0003, 0.003); d.mix(x, k, 0, 0.16 * g); return d.fade(x, 0.0004, 0.4) },
    glock(m, g = 1) { const f = hz(m), x = d.buf(2.6); d.modes(x, 0, [[f, 1, 0.9], [f * 2.756, 0.42, 0.34], [f * 5.404, 0.2, 0.12], [f * 8.93, 0.09, 0.05]], g, 2e-4); return d.fade(x, 0.0003, 0.4) },
    /** A church bell. The minor third inside it is why bells sound solemn. */
    bell(m, g = 1, s = 6) { const f = hz(m), x = d.buf(s); d.modes(x, 0, [[f * 0.5, 0.5, 3.4], [f * 1.001, 0.7, 2.2], [f * 1.193, 0.62, 1.7], [f * 1.506, 0.3, 1.2], [f * 2.0, 0.85, 1.4], [f * 2.006, 0.4, 1.3], [f * 2.51, 0.26, 0.7], [f * 2.67, 0.2, 0.6], [f * 3.01, 0.34, 0.6], [f * 4.17, 0.24, 0.34], [f * 5.43, 0.15, 0.2], [f * 6.8, 0.1, 0.12]], g * 0.5, 2e-4); const k = d.eq(d.noise(0.05), 'bp', 2400, 0.7); d.env(k, 0.0005, 0.008); d.mix(x, k, 0, 0.3 * g); return d.fade(x, 0.0005, 1) },
    /** One shake of a harness full of small bells. */
    jingle(hard = 0) { return keep(`j${hard}.${(rng() * 7) | 0}`, () => { const x = d.buf(0.62), n = hard ? 26 : 17; for (let i = 0; i < n; i++) { const f = R(2500, 5600), t = Math.abs(R(-1, 1) * R(0, 1)) * (hard ? 0.085 : 0.06); d.modes(x, t, [[f, 1, R(0.05, 0.13)], [f * 1.48, 0.6, R(0.04, 0.09)], [f * 2.09, 0.4, 0.05], [f * 2.63, 0.25, 0.03]], R(0.15, 0.6) / Math.sqrt(n), 1e-4) } const k = d.eq(d.noise(0.1), 'hp', 6500); d.env(k, 0.002, 0.022); d.mix(x, k, 0, 0.05); return d.fade(d.norm(x, 0.7), 0.0005, 0.1) }) },
    /** Skin drums: f is the note they settle on. */
    drum(f = 62, g = 1, long = 0.34) { const k = `d${f}.${long}.${(rng() * 2) | 0}`; return keep(k, () => { const x = d.buf(long * 5); d.drop(x, 0, f * 2.2 * R(0.96, 1.04), f, 0.032, 1, 0.001, long, 0.02, 1.7); d.modes(x, 0, [[f * 1.59, 0.26, long * 0.4], [f * 2.14, 0.18, long * 0.28], [f * 2.65, 0.12, long * 0.2]], 1); const b = d.eq(d.noise(0.3), 'lp', 1100); d.env(b, 0.0005, 0.028); d.mix(x, b, 0, 0.9); const s = d.eq(d.noise(0.08), 'bp', 3000, 0.6); d.env(s, 0.0003, 0.006); d.mix(x, s, 0, 0.5); return d.fade(d.norm(x, 0.95), 0.0002, 0.1) }) },
    snare(g = 1) { return keep(`sn${(rng() * 4) | 0}`, () => { const x = d.buf(0.42), w = d.eq(d.eq(d.noise(0.42), 'hp', 1400), 'peak', 4200, 0.8, 4); d.env(w, 0.0006, 0.075); d.mix(x, w, 0, 0.5); d.drop(x, 0, 330, 188, 0.012, 0.9, 0.0006, 0.055); return d.fade(d.norm(x, 0.8), 0.0002, 0.05) }) },
    /** Cymbal; swell > 0 lets it grow for that many seconds before the crash. */
    cymbal(g = 1, long = 1.5, grow = 0) { const s = grow + long * 2.6, p = [d.buf(s), d.buf(s)]; for (const x of p) { const m = d.buf(long * 2.6); for (let i = 0; i < 34; i++) { const f = R(2300, 11500); d.modes(m, 0, [[f, R(0.3, 1), long * R(0.3, 1) * Math.min(1.2, 4000 / f)]], 0.06, 2e-4) } const w = d.eq(d.eq(d.noise(long * 2.6), 'hp', 3400), 'peak', 7600, 0.7, 4); d.env(w, 0.002, long * 0.42); d.mix(m, w, 0, 0.34); d.mix(x, m, grow, 1); if (grow) { const r = d.eq(d.eq(d.noise(grow), 'hp', 2600), 'lp', 11000); for (let i = 0; i < r.length; i++) r[i] *= (i / r.length) ** 3; d.mix(x, r, 0, 0.4) } d.fade(x, 0.001, 0.3) } return p },
  }
  return V
}
