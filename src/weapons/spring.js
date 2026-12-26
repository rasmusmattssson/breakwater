/** Damped springs on n values, stepped in small slices so the feel is the same at any frame rate. */
export class Spring {
  constructor(n, k = 200, d = 20) { this.x = new Float64Array(n); this.v = new Float64Array(n); this.g = new Float64Array(n); this.k = k; this.d = d }
  /** goal values */
  to(...g) { for (let i = 0; i < g.length; i++) this.g[i] = g[i]; return this }
  hit(i, v) { this.v[i] += v }
  snap() { this.x.set(this.g); this.v.fill(0) }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, { x, v, g, k, d } = this, damp = 1 / (1 + d * h)
    for (let s = 0; s < n; s++) for (let i = 0; i < x.length; i++) { v[i] = (v[i] + (g[i] - x[i]) * k * h) * damp; x[i] += v[i] * h }
  }
}
/** Samples keys [t, ...values, 'in'?] with eased steps. 'in' accelerates into that key (falling things). */
export function sample(keys, t, out, n) {
  if (!keys || !keys.length) { for (let i = 0; i < n; i++) out[i] = 0; return out }
  let i = 0; while (i < keys.length - 1 && keys[i + 1][0] <= t) i++
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)]
  let u = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0
  u = b[n + 1] === 'in' ? u * u : u * u * (3 - 2 * u)
  for (let j = 0; j < n; j++) out[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * u
  return out
}
export const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
export const smoother = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10))
export const ramp = (a, b, t) => smooth((t - a) / (b - a))
