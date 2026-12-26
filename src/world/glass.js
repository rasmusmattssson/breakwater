import * as THREE from 'three'
import { createRng } from '../core/rng.js'

// The panes of the map, one mesh. core/combat.js decides when one breaks ('glass:break') and when all are whole again ('glass:mend').
// A whole pane is clear in the middle with frost along the bars. A broken one leaves a jagged rim in the frame, its teeth pointing to where it was hit.
// All corners have their place from the start: breaking a pane moves the corners of its rim and lists other triangles, nothing is created.
const PARTS = 44, VERTS = 8 + PARTS * 8, TRIS = PARTS * 4 // whole: an outer and an inner rectangle; broken: a rim of pieces, each a strip of glass from the frame to the broken edge and a bright line along that edge
const CLEAR = [0.16, 0.23, 0.215, 0.2], FROST = [0.5, 0.58, 0.68, 0.34], TIP = [0.24, 0.33, 0.33, 0.3], EDGE = [0.66, 0.92, 0.95]

/** colliders: boxes with surface 'glass', or their parts. */
export function createGlass(colliders) {
  const panes = colliders.filter((c) => c.surface === 'glass').flatMap((c) => c.parts || [c]), N = panes.length, rng = createRng(6161)
  const pos = new Float32Array(N * VERTS * 3), nor = new Float32Array(N * VERTS * 3), col = new Float32Array(N * VERTS * 4), index = new Uint32Array(N * TRIS * 3)
  const v = new THREE.Vector3(), rnd = (a, b) => a + Math.random() * (b - a)
  // each pane lies in a plane: its middle, two directions in it (V points up in a wall) and the side it faces
  const list = panes.map((c, i) => {
    const h = [c.half.x, c.half.y, c.half.z], thin = h.indexOf(Math.min(...h)), ax = [0, 1, 2].filter((k) => k !== thin).map((k) => ({ d: new THREE.Vector3().setComponent(k, 1).applyQuaternion(c.quat), s: h[k] }))
    if (Math.abs(ax[0].d.y) > Math.abs(ax[1].d.y)) ax.reverse()
    if (ax[1].d.y < 0) ax[1].d.negate()
    // only what shows between frame and bars counts: the frame covers more than a bar does
    const own = c.owner || c, o = v.copy(c.center).sub(own.center), whole = [own.half.x, own.half.y, own.half.z], mid = c.center.clone()
    for (const a of ax) { const at = o.dot(a.d), end = whole.find((_, k) => Math.abs(new THREE.Vector3().setComponent(k, 1).applyQuaternion(own.quat).dot(a.d)) > 0.9), lo = at - a.s < -end + 0.01 ? 0.055 : 0.02, hi = at + a.s > end - 0.01 ? 0.055 : 0.02; mid.addScaledVector(a.d, (lo - hi) / 2); a.s -= (lo + hi) / 2 }
    return { c: mid, U: ax[0].d, V: ax[1].d, n: new THREE.Vector3().setComponent(thin, 1).applyQuaternion(c.quat), W: ax[0].s, H: ax[1].s, broken: false, parts: 0, first: i * VERTS }
  })
  const place = (p, i, u, w) => { const o = (p.first + i) * 3; pos[o] = p.c.x + p.U.x * u + p.V.x * w; pos[o + 1] = p.c.y + p.U.y * u + p.V.y * w; pos[o + 2] = p.c.z + p.U.z * u + p.V.z * w }
  const paint = (p, i, c) => col.set(c, (p.first + i) * 4), face = (p, i, n) => nor.set([n.x, n.y, n.z], (p.first + i) * 3)
  for (const p of list) {
    const f = 0.1
    ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => { place(p, k, a * p.W, b * p.H); place(p, k + 4, a * (p.W - f), b * (p.H - f)); paint(p, k, FROST); paint(p, k + 4, CLEAR); face(p, k, p.n); face(p, k + 4, p.n) })
    for (let t = 0; t < PARTS; t++) { // no two pieces sit quite straight, so each catches the light on its own
      v.copy(p.n).addScaledVector(p.U, rng.range(-0.14, 0.14)).addScaledVector(p.V, rng.range(-0.14, 0.14)).normalize()
      const shine = rng.range(0.12, 0.8), other = Math.min(0.85, shine * rng.range(0.5, 1.6)) // the broken edge gleams here and there
      for (let k = 0; k < 8; k++) { face(p, 8 + t * 8 + k, v); paint(p, 8 + t * 8 + k, k < 2 ? FROST : k < 4 ? TIP : [EDGE[0], EDGE[1], EDGE[2], k === 5 || k === 6 ? other : shine]) }
    }
  }
  const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3), I = new THREE.BufferAttribute(index, 1)
  geo.setAttribute('position', P); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(I)
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.06, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }))
  mesh.name = 'glass'; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true

  /** Lists the triangles there are now. */
  function relist() {
    let n = 0
    const tri = (o, a, b, c) => { index[n++] = o + a; index[n++] = o + b; index[n++] = o + c }
    for (const p of list) {
      if (!p.broken) { tri(p.first, 4, 5, 6); tri(p.first, 4, 6, 7); for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; tri(p.first, k, l, l + 4); tri(p.first, k, l + 4, k + 4) } continue }
      for (let t = 0; t < p.parts; t++) { const o = p.first + 8 + t * 8; for (const k of [0, 4]) { tri(o, k, k + 1, k + 2); tri(o, k, k + 2, k + 3) } }
    }
    geo.setDrawRange(0, n); I.needsUpdate = true
  }
  /** One piece of the rim: from a to b along the frame, and inwards from a to c and from b to d; c-d is where it broke. */
  function piece(p, ax, ay, bx, by, cx, cy, dx, dy) {
    if (p.parts >= PARTS) return
    const o = 8 + p.parts++ * 8, l = Math.hypot(dx - cx, dy - cy) || 1, w = 0.0042; let nx = -(dy - cy) / l * w, ny = (dx - cx) / l * w; if (nx * (ax - cx) + ny * (ay - cy) < 0) { nx = -nx; ny = -ny }
    place(p, o, ax, ay); place(p, o + 1, bx, by); place(p, o + 2, dx, dy); place(p, o + 3, cx, cy)
    place(p, o + 4, cx, cy); place(p, o + 5, dx, dy); place(p, o + 6, dx + nx, dy + ny); place(p, o + 7, cx + nx, cy + ny)
  }
  /** The pane breaks at `point`; the harder the hit, the less stays in the frame. */
  function crack({ pane, point, force = 1 }) {
    const p = list[panes.indexOf(pane)]; if (!p || p.broken) return
    p.broken = true; p.parts = 0; v.copy(point).sub(p.c)
    const { W, H } = p, hx = THREE.MathUtils.clamp(v.dot(p.U), -W * 0.75, W * 0.75), hy = THREE.MathUtils.clamp(v.dot(p.V), -H * 0.75, H * 0.75), k = Math.min(1.5, 1.3 / (0.8 + force * 0.4)), size = Math.min(1.7, Math.sqrt(W * H) / 0.35)
    // round the frame: the foot of the broken edge, then up a tooth and down again. Cracks run away from the hole, so teeth are steep on one side and lean towards it.
    const sides = [[-W, -H, W, -H, 1.25], [W, -H, W, H, 1], [W, H, -W, H, 0.75], [-W, H, -W, -H, 1]], step = 4 * (W + H) / (PARTS - 5) * 2 // bottom, right, top, left: what stands at the bottom stays, what hangs comes down
    let px = 0, py = 0, pu = 0, pw = 0, fx = 0, fy = 0, first = true
    const to = (u, w, depth) => { // next corner of the broken edge: above the place (u, w) of the frame, `depth` metres towards the hole
      const l = Math.hypot(hx - u, hy - w) || 1, t = Math.min(depth, l * 0.8) / l, x = u + (hx - u) * t, y = w + (hy - w) * t
      if (first) { first = false; fx = x; fy = y } else piece(p, pu, pw, u, w, px, py, x, y)
      px = x; py = y; pu = u; pw = w
    }
    for (const [x0, y0, x1, y1, more] of sides) {
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.floor(L / step)), at = (t, depth) => to(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, depth)
      at(0, rnd(0.05, 0.16) * k * size) // corners hold on best
      for (let i = 0; i < n; i++) {
        const a = (i + rnd(0.12, 0.4)) / n, b = (i + rnd(0.55, 0.92)) / n, big = Math.random() < 0.3
        at(a, rnd(0.006, 0.035) * size); at(b, (big ? rnd(0.12, 0.26) : rnd(0.03, 0.12)) * k * more * size)
      }
    }
    if (p.parts < PARTS) piece(p, pu, pw, -W, -H, px, py, fx, fy)
    P.addUpdateRange(p.first * 3, VERTS * 3); P.needsUpdate = true; relist()
  }
  function mend() { for (const p of list) p.broken = false; relist() }
  relist(); geo.computeBoundingSphere()
  return { mesh, crack, mend }
}
