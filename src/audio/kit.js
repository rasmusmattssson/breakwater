// Building blocks shared by the recipes: noise bursts, clacks, grains, voices, a small synth and the sound of the port.
export function createKit(d) {
  const { R, rng, sr } = d
  const k = {
    /** Filtered noise with an envelope. g is the real peak, whatever the filter takes away. f: [[type, frequency, q], ...] */
    burst(dst, at, { f = [], a = 0.0004, tau = 0.01, hold = 0, g = 1, s = 0, pink = false, sweep = null }) {
      const n = s || a + hold + tau * 7, pre = 0.02
      let x = (pink ? d.pink : d.noise)(n + pre)
      for (const [t, fr, q = 0.7] of f) d.eq(x, t, fr, q)
      if (sweep) d.sweepFilter(x, sweep[0], (t) => sweep[1](t - pre), sweep[2] || 0.9)
      x = d.norm(x.slice(d.len(pre)), 1)
      return d.mix(dst, d.env(x, a, tau, hold), at, g)
    },
    /** Noise with a drawn envelope: scrapes, cloth, splashes, swells. */
    swish(dst, at, pts, { f = [], g = 1, pink = false, sweep = null }) {
      const n = pts[pts.length - 1][0], pre = 0.02
      let x = (pink ? d.pink : d.noise)(n + pre)
      for (const [t, fr, q = 0.7] of f) d.eq(x, t, fr, q)
      if (sweep) d.sweepFilter(x, sweep[0], (t) => sweep[1](Math.max(0, t - pre)), sweep[2] || 0.9)
      x = d.norm(x.slice(d.len(pre)), 1)
      return d.mix(dst, d.shape(x, pts), at, g)
    },
    /** Many tiny noises: gravel, sparks, falling chips. */
    grains(dst, at, dur, n, { f = [1500, 4500], q = 1.4, tau = [0.001, 0.004], g = 0.4, early = 1.6 }) {
      for (let i = 0; i < n; i++) { const u = Math.pow(rng(), early); k.burst(dst, at + u * dur, { f: [['bp', R(f[0], f[1]), q]], a: 0.0003, tau: R(tau[0], tau[1]), g: g * R(0.25, 1) * (1 - u * 0.75) }) }
      return dst
    },
    /** Metal or plastic parts meeting: a tick of noise and a few short resonances around f. */
    clack(dst, at, f, g = 1, { tau = 0.006, ring = 1, tick = 0.7, body = 0.4, spread = 0.05 } = {}) {
      const j = () => 1 + R(-spread, spread)
      k.burst(dst, at, { f: [['bp', f * 1.6 * j(), 0.6]], a: 0.0002, tau: 0.0022, g: g * tick })
      d.modes(dst, at, [[f * j(), 0.6, tau * ring], [f * 1.62 * j(), 0.45, tau * 0.8 * ring], [f * 2.41 * j(), 0.35, tau * 0.6 * ring], [f * 3.37 * j(), 0.22, tau * 0.45 * ring], [f * 0.41 * j(), body, tau * 1.1]], g)
      return dst
    },
    /** A bubble: short sine that rises. */
    bubble(dst, at, f, g, tau = 0.012) { return d.drop(dst, at, f, f * R(1.25, 1.8), tau * 1.6, g, 0.001, tau) },
    /** A human grunt: buzzing throat through three moving formants. f0, formants: functions of 0..1. */
    voice(dst, at, dur, { f0, form, env, breath = 0.25, g = 1, rough = 0.06 }) {
      const n = d.len(dur), src = new Float32Array(n), tilt = new Float32Array(n); let ph = 0, jit = 0
      for (let i = 0; i < n; i++) { jit += (R(-1, 1) - jit) * 0.004; const u = i / n; ph += f0(u) * (1 + jit * rough * 12) / sr; if (ph >= 1) ph -= 1; tilt[i] = ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) ** 2 : -0.35 * Math.sin(Math.PI * (ph - 0.6) / 0.4) }
      for (let i = 1; i < n; i++) src[i] = (tilt[i] - tilt[i - 1] * 0.93) * 6 + R(-1, 1) * breath * (0.5 + 0.5 * tilt[i])
      const out = new Float32Array(n), w = [1, 0.62, 0.3, 0.12]
      for (let b = 0; b < 4; b++) { const x = d.sweepFilter(Float32Array.from(src), 'bp', (t) => form(Math.min(1, t / dur), b), b === 0 ? 5 : 8); d.mix(out, x, 0, w[b]) }
      d.shape(out, env.map(([t, v]) => [t * dur, v])); d.norm(out, 1); d.drive(out, 1.6)
      return d.mix(dst, out, at, g)
    },
    /** One note: detuned saws through a filter that opens and closes. */
    note(dst, at, freq, dur, { g = 0.3, voices = 3, detune = 0.006, cut = [300, 1600, 500], a = 0.03, rel = 0.4, q = 0.8, sub = 0, wrap = false }) {
      const s = dur + rel, x = d.buf(s)
      for (let v = 0; v < voices; v++) d.mix(x, d.saw(s, freq * (1 + (voices > 1 ? (v / (voices - 1) - 0.5) * 2 : 0) * detune)), 0, 1 / voices)
      if (sub) d.drop(x, 0, freq / 2, freq / 2, 1, sub, 0.01, s)
      d.sweepFilter(x, 'lp', (t) => t < a * 2 ? cut[0] + (cut[1] - cut[0]) * t / (a * 2) : cut[2] + (cut[1] - cut[2]) * Math.exp(-(t - a * 2) / (dur * 0.6)), q)
      d.shape(x, [[0, 0], [a, 1], [Math.max(a + 0.01, dur), 0.72], [s, 0]])
      if (!wrap) return d.mix(dst, x, at, g)
      const o = Math.round(at * sr); for (let i = 0; i < x.length; i++) dst[(o + i) % dst.length] += x[i] * g
      return dst
    },
    /** Big drum. */
    drum(dst, at, g = 1, f = 62) { d.drop(dst, at, f * 2.3, f, 0.03, g, 0.001, 0.34, 0.02, 1.6); k.burst(dst, at, { f: [['lp', 900, 0.7]], tau: 0.03, g: g * 0.5 }); k.burst(dst, at, { f: [['bp', 2600, 0.7]], tau: 0.006, g: g * 0.18 }); return dst },
    /** What the port answers: slaps from container walls, then a dull wash between the stacks. x mono -> [left, right]. */
    port(x, seconds, { t60 = 1.3, bright = 2800, wash = 0.6, slap = 1, size = 2.1, pre = 0.018 }) {
      const b = bright / 2800, src = d.eq(Float32Array.from(x), 'lp', bright * 1.3)
      const e = d.echoes(src, seconds, [[0.041, 0.42, 3000 * b, 0.35], [0.067, 0.5, 2500 * b, -0.75], [0.103, 0.44, 2100 * b, 0.8], [0.158, 0.33, 1700 * b, -0.35], [0.241, 0.24, 1250 * b, 0.62], [0.372, 0.15, 950 * b, -0.8], [0.555, 0.09, 700 * b, 0.3]].map(([t, g, f, p]) => [t, g * slap, f, p]))
      const r = d.space(src, { t60, size, damp: bright * 0.75, pre, tail: Math.max(0.1, seconds - x.length / sr), lowcut: 70 })
      for (const c of [0, 1]) d.mix(e[c], r[c], 0, wash)
      return e.map((c) => d.fade(c, 0.0005, seconds * 0.3))
    },
  }
  return k
}
