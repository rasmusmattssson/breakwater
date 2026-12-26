// Seeded random numbers: same seed, same world, same screenshots.
export function createRng(seed = 1) {
  let a = seed >>> 0
  const r = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  r.range = (lo, hi) => lo + (hi - lo) * r()
  r.int = (lo, hi) => Math.floor(r.range(lo, hi + 1))
  r.pick = (arr) => arr[Math.floor(r() * arr.length)]
  return r
}
