import { L } from './geo.js'

// What breaks up the large walls of the village, so none is one surface from the ground to the roof: a ledge between the floors, boards that lie
// instead of stand above it, shingles, pointed windows, buttresses and crosses of timber, firewood, a ladder, skis. Nothing here stops a body or a bullet.
// Every piece is drawn in the frame of its wall: x along the wall, y up, z out of it, the origin on the face of the wall.
export function installTrim(look, { K, V, D, S, X, far, PAINT, PLANK, STONE, IRON, WARM, flat, both, tone, R, H, DRY, block, sign }) {
  const TAR = 0x4c4036
  /** Runs fn in the frame of a wall. axis 'x': the wall lies along x at z = at; out = 1 or -1, the way out of it. */
  look.on = (axis, at, u, y, out, fn) => K.at(...(axis === 'x' ? [u, y, at] : [at, y, u]), axis === 'x' ? (out < 0 ? Math.PI : 0) : out * H, fn)

  /** Ledge along a wall: a board, a drip edge with snow on it, and the ends of the beams below it. */
  look.belt = (w, color, { ends = 0.62, snow = true, depth = 0.07 } = {}) => {
    const F = PAINT(color, 0.36, 'x'); D.box(0, 0, depth / 2, w, 0.20, depth, { ...F, bevel: 0.010 }); D.box(0, 0.118, depth * 0.95, w + 0.05, 0.036, depth * 1.9, { ...F, bevel: 0.008 }); if (snow) X.cap(0, 0.134, depth * 0.95, w - 0.02, depth * 1.7, 0, 0.055)
    if (ends) { const n = Math.max(2, Math.round(w / ends)); for (let i = 0; i < n; i++) D.box(-w / 2 + (i + 0.5) * w / n, -0.155, depth * 0.62, 0.10, 0.11, depth * 1.24, { ...PLANK(tone(0x5c4632), 'z'), bevel: 0.012 }) }
  }
  /** The same ledge round a whole house, a..b along x and z0..z1. */
  look.belts = (a, b, z0, z1, y, color) => { for (const [z, o] of [[z1, 1], [z0, -1]]) look.on('x', z, (a + b) / 2, y, o, () => look.belt(b - a + 0.14, color)); for (const [x, o] of [[a, -1], [b, 1]]) look.on('z', x, (z0 + z1) / 2, y, o, () => look.belt(z1 - z0, color)) }
  /** Lying boards that overlap, from y = lo to hi. The frame's origin is at the middle of the piece, on the ground. */
  look.lap = (w, lo, hi, color, y0) => {
    const c = 0.192, rows = []; for (let y = y0; y < hi - 0.01; y += c) { const a = Math.max(lo, y), b = Math.min(hi, y + c); if (b - a > 0.02) rows.push([a, b, tone(color, 0.07)]) }
    D.at(0, (lo + hi) / 2, 0, 0, () => D.lod(26, (b) => { for (const [p, q, hue] of rows) b.at(0, (p + q) / 2 - (lo + hi) / 2, 0.018, 0, () => b.box(0, 0, 0, w, q - p + 0.012, 0.020, { ...PAINT(hue, 0.34, 'x'), bevel: 0.004 }), -0.105) }, (b) => { for (const [p, q, hue] of rows) b.box(0, (p + q) / 2 - (lo + hi) / 2, 0.012, w, q - p - 0.008, 0.024, { ...PAINT(hue, 0.34, 'x'), ...flat }) }))
  }
  /** Split shingles in courses from y = lo to hi; holes are rectangles [u0, u1, y0, y1] left free. */
  look.shingles = (w, lo, hi, holes = [], color = TAR) => {
    const n = Math.round((hi - lo) / 0.168), c = (hi - lo) / n, m = (lo + hi) / 2
    /** What is left of a course between a and b beside the holes. */
    const left = (a, b, y) => { let l = [[a, b]]; for (const [p, q, r, s] of holes) if (r < y + c / 2 && s > y + c / 2) l = l.flatMap(([e, f]) => [[e, Math.min(f, p)], [Math.max(e, q), f]].filter(([g, h]) => h - g > 0.015)); return l }
    D.box(0, m, 0.017, w, hi - lo, 0.034, { ...PLANK(0x1e1812, 'x'), ...flat }) // dark behind the gaps
    D.at(0, m, 0, 0, () => D.lod(24, (b) => {
      for (let i = 0; i < n; i++) { const y = lo + i * c; b.at(0, y + c / 2 - m, 0.050, 0, () => { for (let u = -w / 2; u < w / 2 - 0.01;) { let l = R.range(0.095, 0.205); if (w / 2 - u - l < 0.07) l = w / 2 - u; const drop = R.range(-0.014, 0.010), hue = R() < 0.10 ? 0x8b929c : R() < 0.22 ? 0x6d5c4a : tone(color, 0.30); for (const [p, q] of left(u, u + l, y)) b.box((p + q) / 2, drop - 0.012, R.range(0, 0.005), q - p - 0.007, c + 0.045, 0.018, { ...PLANK(hue, 'y'), ...flat }); u += l } }, -0.125) }
    }, (b) => { for (let i = 0; i < n; i++) for (const [p, q] of left(-w / 2, w / 2, lo + i * c)) b.box((p + q) / 2, lo + (i + 0.5) * c - m, 0.044 + (i % 2) * 0.006, q - p, c - 0.006, 0.03, { ...PLANK(tone(color, 0.14), 'x'), ...flat }) }))
  }
  /** The frame of a pointed opening, w wide, h high at the tip, the origin at the middle of its sill. */
  const arch = (w, h, color) => {
    const h1 = h - w * 0.95, F = PAINT(color, 0.36), sl = Math.hypot(w / 2, h - h1), an = Math.atan2(w / 2, h - h1)
    for (const s of both) { D.box(s * (w / 2 + 0.045), h1 / 2, 0.065, 0.11, h1 + 0.02, 0.13, { ...F, bevel: 0.010 }); D.at(s * (w / 4 + 0.03), (h1 + h) / 2 + 0.02, 0.065, 0, (b) => { b.box(0, 0, 0, 0.11, sl + 0.13, 0.13, { ...F, bevel: 0.010 }); b.box(s * 0.075, 0, 0.012, 0.035, sl + 0.17, 0.17, { ...F, bevel: 0.006 }) }, 0, s * an) }
    D.box(0, -0.045, 0.09, w + 0.36, 0.08, 0.20, { ...PAINT(color, 0.36, 'x'), bevel: 0.012 }); X.cap(0, -0.008, 0.10, w + 0.28, 0.16, 0, 0.075); return { h1, top: (u) => h1 + (h - h1) * (1 - Math.abs(u) / (w / 2)) }
  }
  /** Pointed church window, lit from inside: the picture 'lancet' (signs.js) behind three iron bars. h must be 2.325 times w. */
  look.lancet = (w, h, color) => {
    const { h1 } = arch(w, h, color); for (const b of [D, far]) sign(b, 'lancet', 0, h / 2, b === D ? 0.040 : 0.070, w, 0, 0xffffff, h)
    for (let j = 1; j < 4; j++) D.box(0, j * h1 / 3, 0.062, w, 0.020, 0.020, { ...IRON, ...flat }); K.lamp(0, h * 0.5, 0.55, WARM, 6, { down: 0.2, halo: 0 })
  }
  /** Window behind two closed shutters. The frame's origin is at the middle of its sill. */
  look.shutters = (w, h, color, trim) => {
    const F = PAINT(trim, 0.36), G = PAINT(trim, 0.36, 'x'); for (const s of both) { D.box(s * (w / 2 + 0.05), h / 2, 0.045, 0.12, h + 0.16, 0.09, { ...F, bevel: 0.008 }); D.box(0, s > 0 ? h + 0.05 : -0.03, 0.045, w + 0.2, 0.12, 0.09, { ...G, bevel: 0.008 }) }
    for (let i = 0; i < 6; i++) D.box(-w / 2 + (i + 0.5) * w / 6, h / 2, 0.040, w / 6 - (i === 2 || i === 3 ? 0.012 : 0.006), h, 0.045, { ...PAINT(tone(color, 0.08), 0.42), bevel: 0.006 }); for (const s of both) { for (const y of [0.18, 0.82]) D.box(s * w / 4, h * y, 0.074, w / 2 - 0.06, 0.10, 0.024, { ...PAINT(color, 0.45, 'x'), bevel: 0.006 }); D.beam([s * 0.06, h * 0.24, 0.072], [s * (w / 2 - 0.06), h * 0.76, 0.072], 0.09, 0.020, { ...PAINT(color, 0.45, 'z'), bevel: 0.005 }) }
    D.box(0, h * 0.5, 0.098, w * 0.42, 0.055, 0.030, { ...PLANK(0x5a4430, 'x'), bevel: 0.008 }); D.box(0, -0.09, 0.10, w + 0.34, 0.05, 0.2, { ...G, bevel: 0.01 }); X.cap(0, -0.065, 0.105, w + 0.28, 0.17, 0, 0.09); D.box(0, h + 0.13, 0.085, w + 0.36, 0.035, 0.18, { ...G, bevel: 0.006 }); X.cap(0, h + 0.145, 0.085, w + 0.32, 0.16, 0, 0.08)
  }
  /** Pointed opening with slanting slats, where the sound of the bell comes out. */
  look.louver = (w, h, color) => {
    const { top } = arch(w, h, color); D.box(0, h * 0.42, 0.030, w, h * 0.84, 0.016, { layer: L.rubber, color: 0x14100c, ...flat })
    for (let y = 0.05; y < h - 0.10; y += 0.125) { let l = w; if (top(w / 2) < y + 0.06) l = w * Math.max(0, (h - y - 0.06) / (h - top(w / 2))); if (l > 0.08) D.at(0, y + 0.05, 0.072, 0, (b) => b.box(0, 0, 0, l, 0.125, 0.018, { ...PAINT(tone(color, 0.08), 0.45, 'x'), bevel: 0.005 }), -0.62) }
  }
  /** Stepped buttress of timber with snow on its shoulder. */
  look.buttress = (h, color) => {
    const F = PAINT(color, 0.38); D.box(0, 0.86, 0.105, 0.30, 1.72, 0.21, { ...F, bevel: 0.016 }); D.box(0, (1.72 + h) / 2, 0.055, 0.21, h - 1.72, 0.11, { ...F, bevel: 0.012 }); D.at(0, 1.76, 0.15, 0, (b) => { b.box(0, 0, 0, 0.37, 0.05, 0.24, { ...PAINT(color, 0.38, 'x'), bevel: 0.008 }); X.cap(0, 0.02, 0, 0.36, 0.23, 0, 0.09) }, 0.42)
    D.box(0, 0.22, 0.14, 0.40, 0.46, 0.27, { ...STONE(tone(0x8c8a86, 0.1)), bevel: 0.03 }); S.box(0, h / 2, 0.06, 0.26, h, 0.12, flat)
  }
  /** Timber cross in a bay w wide between y = lo and hi, with a sill and a head. */
  look.cross = (w, lo, hi, color) => {
    const F = { ...PAINT(color, 0.38, 'z'), bevel: 0.010 }, x = w / 2 - 0.02; for (const y of [lo + 0.06, hi - 0.06]) D.box(0, y, 0.044, w, 0.13, 0.055, { ...PAINT(color, 0.38, 'x'), bevel: 0.010 })
    D.beam([-x, lo + 0.12, 0.040], [x, hi - 0.12, 0.040], 0.13, 0.05, F); D.beam([-x, hi - 0.12, 0.056], [x, lo + 0.12, 0.056], 0.13, 0.05, F); D.box(0, (lo + hi) / 2, 0.066, 0.24, 0.24, 0.045, { ...PAINT(color, 0.38), bevel: 0.014 })
  }
  /** Firewood stacked against a wall under a little roof: l long, h high, 0.36 deep. */
  look.stackAt = (l, h) => {
    K.at(0, 0, 0.18, H, () => D.lod(16, (b) => {
      b.box(0, h / 2, 0, 0.24, h - 0.08, l - 0.14, { layer: L.rubber, color: 0x1a140e, ...flat })
      for (let y = 0.05; y < h - 0.10;) { const t = R.range(0.115, 0.150); for (let q = -l / 2 + 0.05; q < l / 2 - 0.12;) { const w = Math.min(R.range(0.115, 0.20), l / 2 - 0.05 - q); block(b, R.range(-0.022, 0.022), y, q, 0.32, w, t * R.range(0.95, 1.06)); q += w * 0.985 } y += t * 0.95 }
    }, (b) => b.box(0, h / 2, 0, 0.32, h - 0.10, l - 0.1, { layer: L.bark, color: 0xd0c0a4, rust: 0, ...flat })))
    for (const s of both) D.box(s * (l / 2), h / 2 + 0.04, 0.33, 0.07, h + 0.08, 0.07, { ...PLANK(0x6a543c, 'y'), bevel: 0.010 }); D.at(0, h + 0.10, 0.22, 0, (b) => { b.box(0, 0, 0, l + 0.24, 0.035, 0.50, { ...PLANK(0x5a4430, 'x'), bevel: 0.006 }); X.cap(0, 0.015, 0, l + 0.22, 0.48, 0, 0.15) }, 0.16); S.box(0, h / 2, 0.18, l, h, 0.36, flat)
  }
  /** Ladder that hangs lengthwise on two iron hooks, snow along its upper rail. */
  look.ladderOn = (l) => {
    const w = 0.36, n = Math.round(l / 0.31); for (const s of both) D.box(0, s * w / 2, 0.115, l, 0.072, 0.036, { ...PLANK(tone(0x9a7a52), 'x'), bevel: 0.008 }); for (let i = 0; i < n; i++) { const u = -l / 2 + (i + 0.5) * l / n; D.tube([u, -w / 2, 0.115], [u, w / 2, 0.115], 0.015, 7, PLANK(0x86683f, 'y')) }
    for (const s of both) D.path([[s * l * 0.33, w / 2 - 0.10, 0.02], [s * l * 0.33, w / 2 - 0.10, 0.165], [s * l * 0.33, w / 2 + 0.03, 0.165]], 0.013, 6, IRON); X.cap(0, w / 2 + 0.036, 0.115, l - 0.05, 0.034, 0, 0.045); S.box(0, w / 2, 0.11, l, 0.07, 0.04, flat); S.box(0, -w / 2, 0.11, l, 0.07, 0.04, flat)
  }
  /** Two skis and two poles that lean against a wall. */
  look.skis = (color) => {
    for (const s of both) D.at(s * 0.10, 0, 0.32, 0, (b) => { b.box(0, 0.94, 0, 0.082, 1.80, 0.020, { ...PAINT(tone(color, 0.06), 0.34), bevel: 0.007 }); b.beam([0, 1.83, 0], [0, 1.98, 0.052], 0.076, 0.016, { ...PAINT(color, 0.34), bevel: 0.005 }); b.beam([0, 1.97, 0.050], [0, 2.05, 0.115], 0.060, 0.014, { ...PAINT(color, 0.34), bevel: 0.005 }); b.box(0, 0.92, 0.022, 0.092, 0.17, 0.030, { layer: L.rubber, color: 0x241c16, bevel: 0.006 }) }, -0.150, s * 0.03)
    for (const s of both) D.at(s * 0.27, 0, 0.27, 0, (b) => { b.tube([0, 0.02, 0], [0, 1.34, 0], 0.011, 6, PLANK(0xb89a68, 'y')); b.cyl(0, 0.15, 0, 0.062, 0.010, 12, { layer: L.rubber, color: 0x2a2018, bevel: 0 }); b.box(0, 1.30, 0, 0.034, 0.13, 0.034, { layer: L.rubber, color: 0x3a2a1e, bevel: 0.008 }) }, -0.175, s * -0.05)
  }

  /** The church: a white foot, a ledge, dark shingles above it, coloured windows, a panel for the clock, buttresses and crosses along the nave. */
  look.churchWalls = ({ tower: Q, z1, z, z0, nave: N, eaves: E, belfry: Y }) => {
    const zc = (z + z1) / 2, w = z1 - z, T = 0x5c5244, B = 3.24, up = B + 0.13
    for (const s of both) {
      look.on('z', s * Q, zc, 0, s, () => {
        K.at(0, B, 0, 0, () => look.belt(w, T)); look.shingles(w, up, Y - 0.06, [[-0.50, 0.50, 3.86, 4.86], [-0.42, 0.42, 4.86, 5.06], [-0.30, 0.30, 5.06, 5.26], [-0.18, 0.18, 5.26, 5.50]]); K.at(0, Y, 0, 0, () => look.belt(w + 0.14, T, { ends: 0 }))
        K.at(0, 0.98, 0, 0, () => look.lancet(0.80, 1.86, T)); K.at(0, 3.98, 0, 0, () => look.louver(0.78, 1.62, T))
      })
      look.on('x', z, s * (Q + (N - Q) / 2 + 0.02), 0, 1, () => { const l = N - Q - 0.02; K.at(0, B, 0, 0, () => look.belt(l, T)); look.shingles(l, up, E - 0.02); K.at(0, 1.10, 0, 0, () => look.lancet(0.68, 1.581, T)) })
      look.on('z', s * N, -81.6, 0, s, () => { K.at(0, 2.32, 0, 0, () => look.belt(6.0, T, { ends: 0 })) })
      for (const q of [-78.72, -81.4, -84.38]) look.on('z', s * N, q, 0, s, () => look.buttress(E - 0.42, T)); for (const [a, b] of [[-81.24, -78.88], [-84.22, -81.56]]) look.on('z', s * N, (a + b) / 2, 0, s, () => look.cross(b - a, 0.36, 2.21, T))
      far.box(s * (Q + 0.03), (up + Y) / 2, zc, 0.06, Y - up, w, { ...PLANK(TAR, 'y'), ...flat }); far.box(s * (Q + (N - Q) / 2), (up + E) / 2, z + 0.03, N - Q, E - up, 0.06, { ...PLANK(TAR, 'y'), ...flat })
    }
    look.on('x', z1, 0, 0, 1, () => {
      K.at(0, B, 0, 0, () => look.belt(w + 0.14, T)); K.at(0, Y, 0, 0, () => look.belt(w + 0.14, T, { ends: 0 })); look.shingles(w, up, Y - 0.06, [[-1.02, 1.02, 3.73, 5.77]])
      for (let i = 0; i < 9; i++) D.box((i - 4) * 0.222, 4.75, 0.026, 0.216, 1.98, 0.052, { ...PAINT(tone(0xcfc6ae, 0.05), 0.32), bevel: 0.005 }); for (const s of both) { D.box(s * 1.02, 4.75, 0.055, 0.12, 2.16, 0.11, { ...PAINT(T, 0.36), bevel: 0.010 }); D.box(0, 4.75 + s * 1.02, 0.055, 2.16, 0.12, 0.11, { ...PAINT(T, 0.36, 'x'), bevel: 0.010 }) } X.cap(0, 5.83, 0.055, 2.14, 0.10, 0, 0.06)
    })
    far.box(0, (up + Y) / 2, z1 + 0.02, w, Y - up, 0.04, { ...PLANK(TAR, 'y'), ...flat })
  }
}
