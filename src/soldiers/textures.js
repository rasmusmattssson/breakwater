import * as THREE from 'three'

// Procedural cloth, webbing, knit, rubber and nylon detail in one array texture, plus one camouflage tile per team.
// Everything tiles. RG = normal, B = cavity, A = brightness variation.

const N = 512
/** Tiling value noise with period p. */
function lattice(seed, p) {
  const g = new Float32Array(p * p); let s = (seed * 7919 + 13) % 2147483647
  for (let i = 0; i < g.length; i++) { s = (s * 48271) % 2147483647; g[i] = s / 2147483647 * 2 - 1 }
  return (x, y) => {
    x = ((x % 1) + 1) % 1 * p; y = ((y % 1) + 1) % 1 * p
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
    const i1 = (i + 1) % p, j1 = (j + 1) % p, A = g[j * p + i], C = g[j1 * p + i]
    const r = A + (g[j * p + i1] - A) * a, t = C + (g[j1 * p + i1] - C) * a
    return r + (t - r) * b
  }
}
const wave = (x) => 0.5 + 0.5 * Math.cos(x * Math.PI * 2)
const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

function layers() {
  const n4 = lattice(1, 4), n7 = lattice(2, 7), n14 = lattice(3, 14), n30 = lattice(4, 30), n64 = lattice(5, 64), n128 = lattice(6, 128)
  const fold = (x, y) => { // crumpled cloth: warped ridges at three scales
    const wx = n4(x, y) * 0.09, wy = n4(y + 0.3, x + 0.7) * 0.09
    const r = (f, a, b) => { const v = 1 - Math.sqrt(f(x * 1 + wx + a, y + wy + b) ** 2 + 0.006); return v * v }
    return r(n7, 0, 0) * 0.62 + r(n14, 0.2, 0.4) * 0.30 + r(n30, 0.6, 0.1) * 0.05
  }
  return [
    { scale: 0.50, amp: 4.2, h: (x, y) => fold(x, y) * 0.9 + (wave(x * 150) * wave(y * 150)) * 0.016 + (wave(x * 40) ** 14 + wave(y * 40) ** 14) * 0.010, c: (x, y) => 0.92 + n64(x, y) * 0.05 + n14(x, y) * 0.07 }, // ripstop cloth
    { scale: 0.10, amp: 5, h: (x, y) => { // rows of 25 mm webbing with thin bar tacks
      const r = (y * 2) % 1, on = st(0.03, 0.08, r) * (1 - st(0.50, 0.55, r)), c = (x * 3) % 1, tack = on * (1 - st(0.010, 0.022, Math.abs(c - 0.5))) * wave(y * 90)
      return on * 0.42 - tack * 0.10 + on * wave(y * 44) * 0.05 + (1 - on) * 0.06 * wave(x * 40) * wave(y * 40)
    }, c: (x, y) => { const r = (y * 2) % 1, on = st(0.03, 0.08, r) * (1 - st(0.50, 0.55, r)); return 0.66 + on * 0.28 + n64(x, y) * 0.06 } },
    { scale: 0.05, amp: 4, h: (x, y) => { const v = (x * 16) % 1, w = (y * 20 + Math.abs(v - 0.5) * 0.9) % 1; return Math.sin(v * Math.PI) * 0.35 + Math.sin(w * Math.PI) * 0.2 }, c: (x, y) => 0.86 + 0.12 * Math.sin(((x * 16) % 1) * Math.PI) + n14(x, y) * 0.05 }, // rib knit
    { scale: 0.30, amp: 3.5, h: (x, y) => { const s = 1 - st(0, 0.03, Math.abs(n14(x + n30(x, y) * 0.02, y * 0.5 + 0.2))); return n128(x, y) * 0.05 + n64(x, y) * 0.06 - s * 0.05 }, c: (x, y) => 0.90 + n30(x, y) * 0.07 + n7(x, y) * 0.08 + (n64(x, y) > 0.72 ? 0.12 : 0) }, // moulded rubber, scuffed
    { scale: 0.06, amp: 3.2, h: (x, y) => { const c = Math.floor(x * 32) + Math.floor(y * 32); return c % 2 ? wave(x * 32 * 1 + 0.5) * 0.3 : wave(y * 32 + 0.5) * 0.3 }, c: (x, y) => 0.90 + n30(x, y) * 0.07 + n7(x, y) * 0.05 }, // basket-weave nylon
  ]
}
export const LAYER_SCALE = [0.50, 0.10, 0.05, 0.30, 0.06]

export function createDetailTexture() {
  const L = layers(), data = new Uint8Array(N * N * 4 * L.length), h = new Float32Array(N * N)
  L.forEach((l, k) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = l.h((x + 0.5) / N, (y + 0.5) / N)
    const o = k * N * N * 4, a = l.amp * (k === 0 ? 2.2 : 1)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) * a, dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) * a
      const len = Math.hypot(dx, dy, 1), i = o + (y * N + x) * 4
      data[i] = (-dx / len * 0.5 + 0.5) * 255; data[i + 1] = (-dy / len * 0.5 + 0.5) * 255
      data[i + 2] = Math.min(255, Math.max(0, (0.5 + h[y * N + x] * 0.6) * 255)); data[i + 3] = Math.min(255, Math.max(0, l.c((x + 0.5) / N, (y + 0.5) / N) * 255))
    }
  })
  const t = new THREE.DataArrayTexture(data, N, N, L.length)
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
  return t
}

// Tone on tone: the cloth's own colour (PALETTE) times these shades, so the team colour stays what it is.
const CAMO = {
  blue: ['#e6ebf0', '#c3cedb', '#a9b8cb', '#ffffff', '#8d9fb6'],
  red: ['#eae4e2', '#cbbfbd', '#b0a2a1', '#ffffff', '#978785'],
  snow: ['#f2f5f7', '#d3dae0', '#a3adb6', '#ffffff', '#8a7f72'], // the marksman in white: shadow on snow, and bare twigs
}
export function createCamoTexture(team) {
  const M = 512, data = new Uint8Array(M * M * 4), col = CAMO[team].map((c) => { const k = parseInt(c.slice(1), 16); return [k >> 16, (k >> 8) & 255, k & 255] })
  const s = { blue: 11, red: 31, snow: 53 }[team], a = lattice(s, 6), b = lattice(s + 1, 11), c = lattice(s + 2, 23), d = lattice(s + 3, 48), e = lattice(s + 4, 9), w = lattice(s + 5, 5)
  const px = team === 'blue' ? 96 : 0 // blue: crisp pixel pattern. red: brushed organic shapes
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    let u = (x + 0.5) / M, v = (y + 0.5) / M
    if (px) { u = (Math.floor(u * px) + 0.5) / px; v = (Math.floor(v * px) + 0.5) / px }
    const wx = u + w(u, v) * 0.05, wy = v * (px ? 1 : 1) + w(v, u) * 0.05
    const f = (n, o) => n(wx + o, wy + o * 1.7)
    const n1 = f(a, 0) * 0.6 + f(b, 0.1) * 0.35 + f(c, 0.3) * 0.22 + (px ? f(d, 0.2) * 0.18 : 0), n2 = f(b, 0.45) * 0.55 + f(e, 0.7) * 0.5 + f(c, 0.8) * 0.25 + (px ? f(d, 0.6) * 0.15 : 0), n3 = f(e, 0.2) * 0.6 + f(c, 0.55) * 0.5
    let k = 0
    if (n1 > 0.10) k = 1; if (n2 > 0.20) k = 2; if (n3 > 0.36) k = 3; if (n1 < -0.36 && n2 < 0.1) k = 4
    const j = (y * M + x) * 4, g = 1 + c(u * 1, v) * 0.05
    data[j] = Math.min(255, col[k][0] * g); data[j + 1] = Math.min(255, col[k][1] * g); data[j + 2] = Math.min(255, col[k][2] * g); data[j + 3] = 255
  }
  const t = new THREE.DataTexture(data, M, M); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true
  return t
}
