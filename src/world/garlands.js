import * as THREE from 'three'
import { firMaterial } from './firs.js'
import { bulbLight, ballGeometry, ballMaterial } from './trees.js'
import { MIRROR_LAYER } from './mirror.js'
import { Blocks } from './blocks.js'
import { createRng } from '../core/rng.js'

// Garlands and wreaths from real fir twigs (the long strip and the single tips in the twig sheet, blender/xmas_fir_twigs.py).
// Round a rope: folded strips that cross each other, single tips standing out on all sides, cushions of snow on top. Needles keep their real size.

const PX = 0.00045, H = 2048, STRIP = { len: 2048 * PX, y0: 1600, y1: 2048 }, TIPS = [0, 1, 2, 3].map((i) => [i * 512, 1400, 512, 200])

class Bag {
  constructor() { this.p = []; this.n = []; this.uv = []; this.s = []; this.f = []; this.i = [] }
  vert(p, n, u, v, s, a, b, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.s.push(s); this.f.push(a, b, c); return this.s.length - 1 }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d) }
  geometry(glow) {
    const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.uv, 2); set('aS', this.s, 1); set('aF', this.f, 3)
    g.setAttribute('aG', new THREE.BufferAttribute(glow ? glow(this.p) : new Float32Array(this.p.length), 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g
  }
}

/** One garland. o: { pts: Vector3[], r, snow, closed }. lite: two strips and nothing else, for shadows and reflections. */
function build(bag, { pts, r, snow = 1, seed, closed }, lite) {
  const rng = createRng(seed), cv = new THREE.CatmullRomCurve3(pts, closed), len = cv.getLength(), k = Math.max(0.75, r / 0.155), tile = STRIP.len * k, n = Math.max(closed ? 14 : 3, Math.round(len / (lite ? 0.42 : 0.22) / k)), q = cv.getSpacedPoints(n), V = () => new THREE.Vector3(), t = V(), a = V(), b = V(), p = V(), m = V(), d = V(), up = new THREE.Vector3(0.03, 1, 0.02).normalize()
  const rows = q.map((c, i) => { // a frame at every step: a sideways, b up
    if (closed) t.copy(q[(i + 1) % n]).sub(q[(i - 1 + n) % n]); else t.copy(q[Math.min(n, i + 1)]).sub(q[Math.max(0, i - 1)]); t.normalize(); a.crossVectors(t, up); if (a.lengthSq() < 0.03) a.set(1, 0, 0).addScaledVector(t, -t.x); a.normalize(); b.crossVectors(a, t).normalize(); return { c, t: t.clone(), a: a.clone(), b: b.clone(), s: i / n * len }
  })
  const dir = (w, ang) => d.copy(w.a).multiplyScalar(Math.cos(ang)).addScaledVector(w.b, Math.sin(ang)), turns = closed ? Math.max(1, Math.round(len / tile)) * tile / len : 1
  const angs = lite ? [0.5, 2.2] : [0.15, 1.05, 2.1, 2.75]
  angs.forEach((g0, j) => { // u stays below 0: from 4 on the material draws bark
    const off = rng() - Math.ceil(len * turns / tile) - 1, tw = rng.range(-0.5, 0.5), fold = lite ? 0 : 0.30, ids = rows.map((w, i) => {
      const u = off + (j % 2 ? -1 : 1) * w.s * turns / tile, wob = tw * Math.sin(w.s * 2.3 + j * 2) * (closed ? 0.4 : 1), y0 = 1 - STRIP.y0 / H, y1 = 1 - STRIP.y1 / H, half = r * (0.93 + 0.12 * Math.sin(w.s * 3.7 + j)), row = []
      for (const e of [-1, 0, 1]) { dir(w, g0 + wob + (e < 0 ? Math.PI - fold : fold)); if (e) p.copy(w.c).addScaledVector(d, half); else { dir(w, g0 + wob + Math.PI / 2); p.copy(w.c).addScaledVector(d, r * 0.10) } m.copy(d).addScaledVector(up, 0.35).normalize(); row.push(bag.vert(p, m, u, y0 + (y1 - y0) * (0.5 + e * 0.5), 0, e ? 1 : 0.42, e ? 1 : 0.1, snow * (0.55 + 0.45 * Math.max(0, m.y)))) } return row
    })
    for (let i = 0; i < n; i++) for (const e of [0, 1]) bag.quad(ids[i][e], ids[i][e + 1], ids[i + 1][e + 1], ids[i + 1][e])
  })
  if (lite) return
  const at = (f) => { const x = Math.min(n - 1e-4, Math.max(0, f * n)), i = Math.floor(x), h = x - i, A = rows[i], B = rows[Math.min(n, i + 1)]; return { c: A.c.clone().lerp(B.c, h), t: A.t, a: A.a, b: A.b } }
  // single tips that break the outline
  const N = Math.round(len * 17 / k); for (let i = 0; i < N; i++) {
    const w = at((i + rng()) / N), ang = rng() * 6.283, [x, y, tw, th] = TIPS[i % 4], l = tw * PX * k * rng.range(0.62, 0.95), wd = th * PX * k * rng.range(0.40, 0.55), out = V().copy(w.a).multiplyScalar(Math.cos(ang)).addScaledVector(w.b, Math.sin(ang)), go = V().copy(out).multiplyScalar(rng.range(0.7, 1.15)).addScaledVector(w.t, rng.range(0.35, 0.9) * (rng() < 0.75 ? 1 : -1)).normalize(), side = V().crossVectors(go, out).normalize(), ro = rng.range(-0.8, 0.8); side.multiplyScalar(Math.cos(ro)).addScaledVector(V().crossVectors(side, go), Math.sin(ro))
    const ids = []; for (const f of [0, 0.55, 1]) { p.copy(w.c).addScaledVector(out, r * 0.12).addScaledVector(go, l * f); p.y -= f * f * l * 0.16; m.copy(out).lerp(go, 0.3).addScaledVector(up, 0.3).normalize(); for (const e of [-1, 1]) ids.push(bag.vert(V().copy(p).addScaledVector(side, wd * e), m, (x + 4 + (tw - 8) * f) / H, 1 - (y + th * (0.5 - e * 0.48)) / H, 0, 0.35 + 0.65 * f, 0.2 + 0.8 * f, snow * (0.35 + 0.65 * Math.max(0, m.y)))) }
    bag.quad(ids[0], ids[1], ids[3], ids[2]); bag.quad(ids[2], ids[3], ids[5], ids[4])
  }
  // cushions of snow lie along the top
  const M = Math.round(len * 3.1 / k * snow); for (let i = 0; i < M; i++) {
    const w = at((i + rng.range(0.1, 0.9)) / M); if (rng() < 0.18 || Math.abs(w.t.y) > 0.8) continue; const l = rng.range(0.06, 0.15) * k, wd = rng.range(0.035, 0.062) * k * (1 - 0.4 * Math.abs(w.t.y)), hi = rng.range(0.018, 0.034) * k, flat = V().set(w.t.x, 0, w.t.z).normalize(), s = V().set(-flat.z, 0, flat.x), ox = rng.range(-0.4, 0.4) * r, ids = [], C = V().copy(w.c).addScaledVector(s, ox); C.y += r * (0.50 - Math.abs(ox / r) * 0.35)
    for (let j = 0; j <= 4; j++) for (let e = 0; e <= 4; e++) { const u = j / 2 - 1, v = e / 2 - 1, rr = Math.max(Math.abs(u), Math.abs(v)), h = 1 - rr * rr, z = rr / Math.max(1e-6, Math.hypot(u, v)); p.copy(C).addScaledVector(flat, u * z * l).addScaledVector(s, v * z * wd); p.y += hi * h * rng.range(0.85, 1.15) - rr * rr * 0.022 * k + u * l * w.t.y; m.set(0, 0.5 + h, 0).addScaledVector(flat, u * 0.6).addScaledVector(s, v * 0.9).normalize(); ids.push(bag.vert(p, m, 0, 0, 0.95, 1, h * 0.95 + 0.05, 1)) }
    for (let j = 0; j < 4; j++) for (let e = 0; e < 4; e++) { const o = j * 5 + e; bag.quad(ids[o], ids[o + 1], ids[o + 6], ids[o + 5]) }
  }
}

/** list: [{ pts: [Vector3] in the world, r, snow, closed }], balls: [x, y, z, radius, colour, kind], bulbs as in trees.js. Drawn in blocks (blocks.js), so what lies behind you costs nothing. */
export function createGarlands(list, balls, bulbs, kit, world) {
  const group = new THREE.Group(); group.name = 'garlands'; if (!kit?.parts || !list.length) return { group, triangles: 0 }
  const glow = bulbLight(bulbs, 0.62, 0.024), mat = firMaterial(kit, { world, glow: true }), glass = ballMaterial(world, kit.snow), dry = ballMaterial(world, kit.snow), part = () => 0, bags = [new Bag()], glassBy = [[]], lite = new Bag(); let triangles = 0
  list.forEach((g, i) => { g.seed = 500 + i; const c = g.pts[g.pts.length >> 1]; build(bags[part(c.x, c.z)], g); build(lite, g, true) }); dry.userData.u.uBallSnow = { value: 0 }; const inside = balls.filter((b) => b[6]); for (const b of balls) if (!b[6]) glassBy[part(b[0], b[2])].push(b)
  const put = (g, m, name) => { const o = new Blocks(g, m, { cell: 9 }); o.name = name; o.receiveShadow = true; triangles += g.index.count / 3; group.add(o); return o }
  bags.forEach((b) => b.i.length && put(b.geometry(glow), mat, 'garlands')); glassBy.forEach((b) => b.length && put(ballGeometry(b, 8, 6), glass, 'garland balls')); if (inside.length) put(ballGeometry(inside, 8, 6), dry, 'balls under a roof')
  const g = lite.geometry(), sh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), mir = new THREE.Mesh(g, mat); sh.customDepthMaterial = firMaterial(kit, { depth: true, glow: true }); sh.castShadow = true; sh.layers.set(2); mir.layers.set(MIRROR_LAYER); sh.name = 'garlands casting shadows'; mir.name = 'garlands in reflections'; group.add(sh, mir)
  return { group, triangles, balls: [glass, dry] }
}
