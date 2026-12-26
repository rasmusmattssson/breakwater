import { S, GREY } from './ship-skin.js'
import { SHIP } from './const.js'

// Hull, decks and walls of the warship as you see them. What stops people and bullets is in ship.js; everything here lies on it or out of reach.
const { x: SX, z0, z1, y: Y, up: Y2, bridge: Y3, taper: TX, tip } = SHIP, CZ = (z0 + z1) / 2, HW = (z1 - z0) / 2, NOSE = SX + 5, LOW = -2.7, SEA = -1.7
const { min, max, abs, sign, hypot } = Math, mix = (a, b, t) => a + (b - a) * t
export const PAINT = { hull: 0x98a4ad, house: 0xa3aeb6, low: 0x8f3b30, black: 0x2c3034, trim: 0xb4bcc2, deck: GREY, cream: 0xf4ead2, green: 0xcfdcc8 }

/** Half the width of the deck at x, bow and stern alike, out to the nose. */
export const halfDeck = (x) => { const a = abs(x); return a <= TX ? HW : a <= SX ? mix(HW, tip, (a - TX) / (SX - TX)) : tip * Math.sqrt(max(0, (NOSE - a) / (NOSE - SX))) }
/** A point of the plating. x as on deck, k = side (-1 quay, 1 sea), y height: the bow leans forward and gets narrower towards the water. */
export function plating(x, k, y) {
  const a = abs(x), down = max(0, (Y - y) / (Y - SEA)), t = max(0, a - TX + 6) / (NOSE - TX + 6), lean = t * t * 2.6 * down, w = halfDeck(x), flare = min(0.94, 0.62 * t ** 1.4 * down ** 0.8)
  return [sign(x) * (a - lean), y, CZ + k * (w * (1 - flare) - 0.05 * down)]
}
/** Outward direction there. */
function facing(x, k, y) {
  const p = plating(x - 0.05, k, y), q = plating(x + 0.05, k, y), r = plating(x, k, y - 0.05), s = plating(x, k, y + 0.05), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - r[0], s[1] - r[1], s[2] - r[2]]
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...n) || 1; n = n.map((c) => c / l); return n[2] * k < 0 ? n.map((c) => -c) : n
}
const STATIONS = (() => { const o = []; for (let x = -44; x <= 44; x += abs(x) >= 38 ? 0.75 : abs(x) >= 26 ? 1.5 : 4) o.push(x); return [-NOSE + 0.02, ...o.filter((x) => abs(x) < NOSE - 0.3), NOSE - 0.02].sort((a, b) => a - b) })()

/** Plating from the keel to the deck edge. zone(x) gives the builder for that part of the ship. */
export function hull(zone) {
  const rows = [LOW, SEA, -1.12, -1.0, -0.2, 0.6, 1.4, Y]
  for (const k of [-1, 1]) for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < STATIONS.length - 1; i++) {
    const [y0, y1, a, c] = [rows[j], rows[j + 1], STATIONS[i], STATIONS[i + 1]], b = zone((a + c) / 2), st = b.tint(b.style({ layer: S.steel, color: y1 <= -1.1 ? PAINT.low : y1 <= -0.99 ? PAINT.black : PAINT.hull, rust: y0 > 1 ? 1 : 0.6, metal: 0 })), m = facing((a + c) / 2, k, (y0 + y1) / 2)
    const v = [[a, y0], [c, y0], [c, y1], [a, y1]].map(([x, y]) => { const p = plating(x, k, y), n = facing(x, k, y); return b.vert(...p, ...n, x + (k > 0 ? 1.37 : 0), y - Y, st, 9, 9, 9, Y - y < 0.01 ? 0 : 9) }); b.outQuad(...v, ...m)
  }
}
/** Bulwark round the ship: plate, flat bar on top, knees behind it. gaps: [[from, to]] along the straight sides. */
export function bulwark(zone, fine, gapsQuay, gapsSea) {
  const H = 1, T = 0.05, tall = (x) => H + max(0, abs(x) - SX) * 0.07
  for (const k of [-1, 1]) {
    const gaps = k < 0 ? gapsQuay : gapsSea, cuts = [...new Set([...STATIONS, ...gaps.flat()])].sort((a, b) => a - b), inside = (x) => gaps.some(([p, q]) => x > p && x < q)
    for (let i = 0; i < cuts.length - 1; i++) {
      const [a, c] = [cuts[i], cuts[i + 1]], m = (a + c) / 2; if (inside(m) || c - a < 0.01) continue
      const b = zone(m), st = b.tint(b.style({ layer: S.steel, color: PAINT.hull, rust: 1, metal: 0 })), out = (x) => CZ + k * (halfDeck(x) + 0.0), inn = (x) => CZ + k * max(0, halfDeck(x) - 0.11), n = [abs(m) > TX ? sign(m) * 0.7 : 0, 0, k], l = hypot(...n), N = n.map((v) => v / l)
      const at = (x, y, z, q, f) => b.vert(x, y, z, N[0] * f, 0, N[2] * f, x + (k > 0 ? 1.37 : 0) + (f < 0 ? 2.1 : 0), y - Y, st, x - a < 0.01 && gaps.flat().includes(a) ? 0 : 9, q ? H : 0, c - x < 0.01 && gaps.flat().includes(c) ? 0 : 9, q ? 0 : H)
      b.outQuad(at(a, Y, out(a), 0, 1), at(c, Y, out(c), 0, 1), at(c, Y + tall(c), out(c), 1, 1), at(a, Y + tall(a), out(a), 1, 1), ...N); b.outQuad(at(a, Y, inn(a), 0, -1), at(c, Y, inn(c), 0, -1), at(c, Y + tall(c), inn(c), 1, -1), at(a, Y + tall(a), inn(a), 1, -1), ...N.map((v) => -v))
      // the bar on top, wide enough to lean on
      const w = 0.085, mid = (x) => CZ + k * max(0, halfDeck(x) - 0.055), top = b.tint(b.style({ layer: S.steel, color: PAINT.trim, rust: 1, metal: 0, rough: -0.05 })), e = (x, dz, dy, nx, ny, nz) => b.vert(x, Y + tall(x) + dy, mid(x) + dz, nx, ny, nz, x, dz * 2 + dy, top, 9, dz < 0 ? 0 : w * 2, 9, dz < 0 ? w * 2 : 0)
      b.outQuad(e(a, -w, 0.03, 0, 1, 0), e(c, -w, 0.03, 0, 1, 0), e(c, w, 0.03, 0, 1, 0), e(a, w, 0.03, 0, 1, 0), 0, 1, 0); for (const s of [-1, 1]) b.outQuad(e(a, s * w, 0.03, 0, 0, s), e(c, s * w, 0.03, 0, 0, s), e(c, s * w, -0.025, 0, 0, s), e(a, s * w, -0.025, 0, 0, s), 0, 0, s); b.outQuad(e(a, -w, -0.025, 0, -1, 0), e(c, -w, -0.025, 0, -1, 0), e(c, w, -0.025, 0, -1, 0), e(a, w, -0.025, 0, -1, 0), 0, -1, 0)
    }
    for (const g of gaps) for (const x of g) if (abs(x) < TX) { const b = zone(x), z = CZ + k * (HW - 0.055); b.slab(x - 0.03, Y, z - 0.07, x + 0.03, Y + H + 0.03, z + 0.07, { color: PAINT.trim, rust: 0.6, skip: '-y' }) } // the ends at an opening
    for (let x = -TX + 0.6; x < TX; x += 1.2) if (!gaps.some(([p, q]) => x > p - 0.12 && x < q + 0.12)) { // knees
      const b = fine(x), z = CZ + k * (HW - 0.11), st = b.tint(b.style({ layer: S.steel, color: PAINT.hull, rust: 0.5, metal: 0 })); for (const s of [-1, 1]) { const v = [[0, 0], [-0.17, 0], [-0.17, 0.06], [-0.03, H - 0.05], [0, H - 0.05]].map(([d, y]) => b.vert(x + s * 0.006, Y + y, z + k * d, s, 0, 0, d + x, y, st)); b.outTri(v[0], v[1], v[2], s, 0, 0); b.outTri(v[0], v[2], v[3], s, 0, 0); b.outTri(v[0], v[3], v[4], s, 0, 0) }
      const f = b.vert(x - 0.03, Y + 0.06, z - k * 0.17, 0, 0.2, -k, 0, 0, st), g = b.vert(x + 0.03, Y + 0.06, z - k * 0.17, 0, 0.2, -k, 0.06, 0, st), h = b.vert(x + 0.03, Y + H - 0.05, z - k * 0.03, 0, 0.2, -k, 0.06, 0.9, st), i = b.vert(x - 0.03, Y + H - 0.05, z - k * 0.03, 0, 0.2, -k, 0, 0.9, st); b.outQuad(f, g, h, i, 0, 0.2, -k); const o = b.vert(x - 0.03, Y, z - k * 0.17, 0, 0, -k, 0, 0, st), p = b.vert(x + 0.03, Y, z - k * 0.17, 0, 0, -k, 0.06, 0, st); b.outQuad(o, p, g, f, 0, 0, -k)
    }
    // rubbing strake: a half-round bar along the side
    for (let i = 0; i < STATIONS.length - 1; i++) { const [a, c] = [STATIONS[i], STATIONS[i + 1]]; if (abs(a) > 42 || abs(c) > 42) continue; const b = zone((a + c) / 2), st = b.tint(b.style({ layer: S.steel, color: 0x59626a, rust: 0.8, metal: 0 })), R = 0.1, y = 1.72, P = plating(a, k, y), Q = plating(c, k, y); for (let j = 0; j < 4; j++) { const t0 = -Math.PI / 2 + j * Math.PI / 4, t1 = t0 + Math.PI / 4, w = (p, t, x) => b.vert(p[0], y + Math.sin(t) * R, p[2] + k * Math.cos(t) * R, 0, Math.sin(t), k * Math.cos(t), x, t * R, st), tm = (t0 + t1) / 2; b.outQuad(w(P, t0, a), w(Q, t0, c), w(Q, t1, c), w(P, t1, a), 0, Math.sin(tm), k * Math.cos(tm)) } }
  }
}
/** The main deck, from nose to nose. */
export function mainDeck(zone) {
  for (let i = 0; i < STATIONS.length - 1; i++) {
    const [a, c] = [STATIONS[i], STATIONS[i + 1]], b = zone((a + c) / 2), st = b.tint(b.style({ layer: S.deck, color: PAINT.deck, rust: 1, metal: 0 })), v = [[a, -1], [c, -1], [c, 1], [a, 1]].map(([x, k]) => { const z = CZ + k * halfDeck(x); return b.vert(x, Y, z, 0, 1, 0, x, z, st) }); b.outQuad(...v, 0, 1, 0)
  }
}
/**
 * Straight wall seen from both sides, with real openings. axis 'x': the wall runs along x and stands at z = at. t: thickness (as the collider).
 * plus, minus: { b: builder, ...look } for the side towards + and -. The pieces are cut as K.wall cuts them, but drawn as two sheets, so no joints show.
 */
export function sheetWall({ axis, at, from, to, y0, h, t = 0.14, openings = [], plus, minus, edges = true, ends = true }) {
  const X = axis === 'x', y1 = y0 + h, cuts = [...new Set([from, to, ...openings.flatMap((o) => [o.from, o.to])])].filter((v) => v >= from && v <= to).sort((a, b) => a - b)
  for (const [s, side] of [[1, plus], [-1, minus]]) {
    if (!side) continue; const { b, ...look } = side, st = b.tint(b.style({ layer: S.steel, color: GREY, rust: 1, metal: 0, ...look })), d = at + s * t / 2, n = X ? [0, 0, s] : [s, 0, 0], off = look.shift || 0
    const v = (q, y) => b.vert(...(X ? [q, y, d] : [d, y, q]), ...n, q + off + (s > 0 ? 0 : 1.9), y - y0 + (look.up || 0), st, 9, y - y0, 9, edges ? y1 - y : 9)
    for (let i = 0; i < cuts.length - 1; i++) {
      const [a, c] = [cuts[i], cuts[i + 1]], m = (a + c) / 2, os = openings.filter((o) => o.from <= m && o.to >= m).sort((p, r) => p.y0 - r.y0); let y = y0
      for (const o of [...os, { y0: y1, y1 }]) { if (o.y0 - y > 0.01) b.outQuad(v(a, y), v(c, y), v(c, o.y0), v(a, o.y0), ...n); y = o.y1 }
    }
  }
  const { b, ...look } = plus || minus, st = b.tint(b.style({ layer: S.steel, color: GREY, rust: 0.8, metal: 0, ...look })), lo = at - t / 2, hi = at + t / 2, put = (q, y, d, n) => b.vert(...(X ? [q, y, d] : [d, y, q]), ...(X ? n : [n[2], n[1], n[0]]), d, X ? q + y : y + q, st), strip = (p, q, n) => b.outQuad(put(...p, lo, n), put(...q, lo, n), put(...q, hi, n), put(...p, hi, n), ...(X ? n : [n[2], n[1], n[0]]))
  for (const o of openings) { const top = min(o.y1, y1); strip([o.from, o.y0], [o.from, top], [1, 0, 0]); strip([o.to, o.y0], [o.to, top], [-1, 0, 0]); if (o.y1 < y1) strip([o.from, o.y1], [o.to, o.y1], [0, -1, 0]); if (o.y0 > y0) strip([o.from, o.y0], [o.to, o.y0], [0, 1, 0]) }
  if (ends) { strip([from, y1], [to, y1], [0, 1, 0]); strip([from, y0], [from, y1], [-1, 0, 0]); strip([to, y0], [to, y1], [1, 0, 0]) } // not where walls meet under a roof: the end would lie in the face of the next wall
}
/** Steel frame round a doorway, standing out on both sides, its upper corners rounded off. */
export function doorFrame(b, axis, at, o, look = {}) {
  const X = axis === 'x', w = 0.075, d = 0.115, L = { color: PAINT.trim, rust: 0.4, ...look }, box = (a, c, y0, y1) => (X ? b.slab(a, y0, at - d, c, y1, at + d, L) : b.slab(at - d, y0, a, at + d, y1, c, L))
  box(o.from - w, o.from + 0.012, o.y0, o.y1 + w); box(o.to - 0.012, o.to + w, o.y0, o.y1 + w); box(o.from + 0.012, o.to - 0.012, o.y1 - 0.012, o.y1 + w)
  const st = b.tint(b.style({ layer: S.steel, color: PAINT.trim, rust: 0, metal: 0, ...look })), R = 0.2, n = 5
  for (const [q, s] of [[o.from + 0.012, 1], [o.to - 0.012, -1]]) for (let i = 0; i < n; i++) {
    const p = (j) => { const a = j / n * Math.PI / 2; return [q + s * R * (1 - Math.cos(a)), o.y1 - 0.012 - R * (1 - Math.sin(a))] }, [a, c] = [p(i), p(i + 1)], put = (u, y, e, nn) => b.vert(...(X ? [u, y, at + e] : [at + e, y, u]), ...(X ? nn : [nn[2], nn[1], nn[0]]), u, y, st), y = o.y1 - 0.012
    for (const e of [-1, 1]) { const N = [0, 0, e]; b.outQuad(put(a[0], a[1], e * (d - 0.004), N), put(c[0], c[1], e * (d - 0.004), N), put(c[0], y, e * (d - 0.004), N), put(a[0], y, e * (d - 0.004), N), ...(X ? N : [e, 0, 0])) }
    const N = [s * Math.cos((i + 0.5) / n * Math.PI / 2), -Math.sin((i + 0.5) / n * Math.PI / 2), 0]; b.outQuad(put(...a, -d + 0.004, N), put(...c, -d + 0.004, N), put(...c, d - 0.004, N), put(...a, d - 0.004, N), ...(X ? N : [0, N[1], N[0]]))
  }
}
/** Flat floor or roof with deck paint on top: x0..x1, z0..z1, top at y. */
export function deckPlate(b, x0, x1, za, zb, y, t = 0.2, under = null) {
  b.slab(x0, y - t, za, x1, y, zb, { layer: S.steel, color: PAINT.hull, skip: '+y' + (under ? '-y' : ''), bevel: 0.0 }); const st = b.tint(b.style({ layer: S.deck, color: PAINT.deck, rust: 1, metal: 0 })), lx = x1 - x0, lz = zb - za
  const nx = Math.ceil(lx / 3), nz = Math.ceil(lz / 3), v = (i, j) => { const x = x0 + lx * i / nx, z = za + lz * j / nz; return b.vert(x, y, z, 0, 1, 0, x, z, st, x - x0, z - za, x1 - x, zb - z) }; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.outQuad(v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1), 0, 1, 0)
  if (under?.rim) { const [rx, ra, rb] = under.rim, u = b.tint(b.style({ layer: S.steel, color: PAINT.hull, metal: 0 })), w = (x, z) => b.vert(x, y - t, z, 0, -1, 0, x, z, u); for (const [a, c, d, e] of [[x0, x1, za, ra], [x0, x1, rb, zb], [x0, -rx, ra, rb], [rx, x1, ra, rb]]) b.outQuad(w(a, d), w(c, d), w(c, e), w(a, e), 0, -1, 0) } // the rooms have a ceiling of their own at this very height
  else if (under) { const u = under.b.tint(under.b.style({ layer: S.steel, color: PAINT.cream, rust: 0, metal: 0, ...under })), w = (x, z) => under.b.vert(x, y - t, z, 0, -1, 0, x, z, u); under.b.outQuad(w(x0, za), w(x1, za), w(x1, zb), w(x0, zb), 0, -1, 0) }
}
