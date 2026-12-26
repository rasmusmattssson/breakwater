import * as THREE from 'three'
import { Builder, L } from './geo.js'
import { SIGN } from './signs.js'
import { inView } from './blocks.js'

// Shipping containers with real corrugated walls, corner castings, door gear and lashing rails.
// Every container of one kind is a copy of one shape; colour, name, rust and code differ per copy.
const H = 2.59, W = 2.44
const PAINT = { color: 0xbcbcbc, layer: L.paint } // tinted per container

/** Wall of trapezoid ribs. p: lower left corner, u: direction along the wall, n: outward normal, ribs run vertically. */
export function ribs(b, p, u, n, len, y0, y1, o, { pitch = 0.278, depth = 0.036, land = 0.26, slope = 0.24 } = {}) {
  const top = typeof y1 === 'function' ? y1 : () => y1, count = Math.max(1, Math.round(len / pitch)), w = len / count, st = b.tint(b.style(o)), prof = []
  for (let i = 0; i < count; i++) { const s = i * w; prof.push([s, 0], [s + w * land, 0], [s + w * (land + slope), -depth], [s + w * (land * 1 + slope + (1 - land - 2 * slope)), -depth]) }
  prof.push([len, 0])
  const [ox, oy] = b.off
  for (let i = 0; i < prof.length - 1; i++) {
    const [s0, d0] = prof[i], [s1, d1] = prof[i + 1], ds = s1 - s0, dd = d1 - d0, l = Math.hypot(ds, dd), nu = -dd / l, nn = ds / l
    const N = [u[0] * nu + n[0] * nn, 0, u[1] * nu + n[1] * nn], P = (s, d, y) => [p[0] + u[0] * s + n[0] * d, y, p[1] + u[1] * s + n[1] * d]
    // the recessed face collects grime: pretend it is close to an edge
    const e = 9, a = b.vert(...P(s0, d0, y0), ...N, s0 + ox, y0 + oy, st, e, e, e, e), c = b.vert(...P(s1, d1, y0), ...N, s1 + ox, y0 + oy, st, e, e, e, e), d = b.vert(...P(s1, d1, top(s1)), ...N, s1 + ox, top(s1) + oy, st, e, e, e, e), f = b.vert(...P(s0, d0, top(s0)), ...N, s0 + ox, top(s0) + oy, st, e, e, e, e)
    b.outQuad(a, c, d, f, ...N)
  }
}

function shape(len, { open = false, simple = false, foot = false }) {
  const b = new Builder(), X = len / 2, Z = W / 2, P = PAINT, inner = { color: 0x8f938f, layer: L.paint, rust: 0.35 }, dark = { color: 0x1a1a1a, layer: L.rubber }
  const rail = { ...P, rust: 0.62, bevel: 0.008 }
  if (foot) { // the rest hides under the tarpaulin (wraps.js): only what shows below its hem
    for (const s of [-1, 1]) { b.box(0, 0.085, s * (Z - 0.03), len - 0.3, 0.15, 0.06, rail); b.box(0, 0.30, s * (Z - 0.05), len - 0.3, 0.3, 0.03, rail); b.box(s * (X - 0.04), 0.2, 0, 0.08, 0.36, W - 0.3, rail) }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(x * (X - 0.085), 0.06, z * (Z - 0.08), 0.18, 0.12, 0.165, { ...rail, rust: 0.85, bevel: 0.012 }); b.box(x * (X - 0.075), 0.25, z * (Z - 0.075), 0.15, 0.3, 0.15, rail) }
    b.box(0, 0.06, 0, len - 0.4, 0.05, W - 0.2, { color: 0x3a3a3a, noBevel: true }); return b.build()
  }
  // side walls
  for (const s of [-1, 1]) {
    ribs(b, [-s * (X - 0.12), s * (Z - 0.02)], [s, 0], [0, s], len - 0.24, 0.16, H - 0.1, { ...P, rust: 0.34 }, simple ? { pitch: 1.0, depth: 0.06 } : {})
    if (open) ribs(b, [s * (X - 0.12), s * (Z - 0.075)], [-s, 0], [0, -s], len - 0.24, 0.1, H - 0.1, inner)
    b.box(0, H - 0.05, s * (Z - 0.03), len - 0.3, 0.1, 0.06, { ...rail, noBevel: simple }) // top rail
    b.box(0, 0.085, s * (Z - 0.03), len - 0.3, 0.15, 0.06, { ...rail, noBevel: simple }) // bottom rail
    if (!simple) for (const x of [-1.03, 1.03]) b.quad([x * 1 - 0.17 * s, 0.03, s * (Z + 0.002)], [0.34 * s, 0, 0], [0, 0.11, 0], dark) // fork pockets
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.box(x * (X - 0.075), H / 2, z * (Z - 0.075), 0.15, H - 0.2, 0.15, { ...rail, noBevel: simple })
    if (simple) continue
    for (const y of [0.06, H - 0.06]) { // corner castings with their oval holes
      b.box(x * (X - 0.085), y, z * (Z - 0.08), 0.18, 0.12, 0.165, { ...rail, rust: 0.85, bevel: 0.012 })
      b.quad([x * (X - 0.085) - 0.045 * z, y - 0.03, z * (Z + 0.0045)], [0.09 * z, 0, 0], [0, 0.06, 0], dark); b.quad([x * (X + 0.006), y - 0.03, z * (Z - 0.08) + 0.035 * x], [0, 0, -0.07 * x], [0, 0.06, 0], dark)
    }
  }
  // roof: shallow cross ribs
  const n = Math.round(len / (simple ? 4 : 0.42)), st = { ...P, rust: 0.5 }
  for (let i = 0; i < n; i++) { const x0 = -X + 0.1 + (len - 0.2) * i / n, w = (len - 0.2) / n; b.quad([x0, H - 0.012, Z - 0.05], [w * 0.62, 0, 0], [0, 0, -(W - 0.1)], { ...st, noEdge: true }); b.quad([x0 + w * 0.62, H - 0.012, Z - 0.05], [w * 0.19, -0.018, 0], [0, 0, -(W - 0.1)], { ...st, noEdge: true }); b.quad([x0 + w * 0.81, H - 0.03, Z - 0.05], [w * 0.19, 0.018, 0], [0, 0, -(W - 0.1)], { ...st, noEdge: true }) }
  if (open) {
    b.quad([-X + 0.02, H - 0.1, -Z + 0.05], [len - 0.04, 0, 0], [0, 0, W - 0.1], inner)
    b.quad([-X, 0.14, Z - 0.075], [len, 0, 0], [0, 0, -(W - 0.15)], { color: 0x8a7a66, layer: L.wood, rust: 0 }) // plywood floor
    for (const x of [-1, 1]) { b.box(x * (X - 0.05), 0.07, 0, 0.1, 0.14, W - 0.3, rail); b.box(x * (X - 0.05), H - 0.06, 0, 0.1, 0.12, W - 0.3, rail) }
  } else if (simple) { for (const x of [-1, 1]) ribs(b, [x * (X - 0.03), x * (Z - 0.14)], [0, -x], [x, 0], W - 0.28, 0.1, H - 0.08, P, { pitch: 1.0, depth: 0.06 }); return b.build() }
  else { b.box(0, 0.06, 0, len - 0.4, 0.05, W - 0.2, { color: 0x3a3a3a, noBevel: true }) }
  // doors. Closed at +x, or folded back along the sides on open containers.
  const door = (w) => { // panel in local space: lies in the xy plane, faces +z, hinge at x = 0
    const h = H - 0.36
    b.box(w / 2, 0, -0.02, w, h, 0.05, { ...P, rust: 0.4 })
    for (const y of [-0.72, 0, 0.72]) for (const k of [-0.24, 0, 0.24]) b.box(w / 2, y + k, 0.012, w - 0.16, 0.1, 0.022, { ...P, rust: 0.35, bevel: 0.01 })
    for (const x of [w * 0.30, w * 0.74]) {
      b.tube([x, -h / 2 - 0.05, 0.05], [x, h / 2 + 0.05, 0.05], 0.017, 7, { layer: L.metal, color: 0x999999, rust: 0.8 })
      for (const y of [-h / 2 + 0.08, -0.55, 0.4, h / 2 - 0.08]) b.box(x, y, 0.04, 0.11, 0.05, 0.05, { ...P, rust: 0.7, bevel: 0.006 })
      b.beam([x, -0.28, 0.075], [x + (x < w / 2 ? 0.26 : -0.26), -0.31, 0.075], 0.03, 0.016, { layer: L.metal, color: 0x999999, rust: 0.8 })
      for (const s of [-1, 1]) b.box(x, s * (h / 2 + 0.045), 0.045, 0.09, 0.07, 0.07, { ...P, rust: 0.8, bevel: 0.008 })
    }
    for (const y of [-0.9, -0.3, 0.3, 0.9]) b.box(0.02, y, 0.02, 0.09, 0.13, 0.05, { ...P, rust: 0.7, bevel: 0.006 })
  }
  const leaf = (W - 0.3) / 2
  if (open) for (const x of [-1, 1]) for (const z of [-1, 1]) { // folded back against the outside, so the plain inner face shows
    const cx = x * (X - 0.08 - leaf / 2), cz = z * (Z + 0.035), h = H - 0.36
    b.box(cx, H / 2, cz, leaf, h, 0.05, { ...inner, rust: 0.55 }); for (const y of [-0.62, 0.62]) b.box(cx, H / 2 + y, cz + z * 0.028, leaf - 0.12, 0.09, 0.02, { ...inner, rust: 0.4 })
    for (const s of [-1, 1]) { b.box(cx + s * (leaf / 2 - 0.02), H / 2, cz + z * 0.03, 0.03, h, 0.02, dark); b.box(cx, H / 2 + s * (h / 2 - 0.02), cz + z * 0.03, leaf, 0.03, 0.02, dark) }
    for (const y of [-0.9, -0.3, 0.3, 0.9]) b.tube([x * (X - 0.03), H / 2 + y - 0.07, cz], [x * (X - 0.03), H / 2 + y + 0.07, cz], 0.028, 7, { ...P, rust: 0.8, caps: true })
  }
  else {
    b.at(X - 0.03, H / 2, Z - 0.15, Math.PI / 2, () => door(leaf - 0.005)); b.at(X - 0.03, H / 2, -(Z - 0.15), Math.PI / 2, (q) => { q.push(new THREE.Matrix4().makeRotationZ(Math.PI)); door(leaf - 0.005); q.pop() })
    b.box(X - 0.05, 0.08, 0, 0.1, 0.15, W - 0.3, rail); b.box(X - 0.05, H - 0.06, 0, 0.1, 0.12, W - 0.3, rail)
    ribs(b, [-X + 0.03, -(Z - 0.14)], [0, 1], [-1, 0], W - 0.28, 0.16, H - 0.1, { ...P, rust: 0.4 }); b.box(-X + 0.04, 0.085, 0, 0.08, 0.15, W - 0.3, rail); b.box(-X + 0.04, H - 0.05, 0, 0.08, 0.1, W - 0.3, rail)
  }
  return b.build()
}

const TINTS = [0x2f6f86, 0x9c3f2c, 0x355f3f, 0xb77a2a, 0x2b4a78, 0x8d8f8c, 0x7c2b2f, 0x4e7c78, 0xa85a2c, 0x5a6472, 0xc2b79c, 0x3f5b46]

// the enemy wears red: a red wall at eye level would hide them, so near the ground the reds become teal, stone and grey green
const CALM = { 1: 7, 6: 10, 8: 9 }

export function createContainers(list, surface, rng, wrapped = false) {
  const group = new THREE.Group(), kinds = new Map(), c = new THREE.Color()
  let last = -1
  for (const it of list) { const k = `${it.len > 8 ? 40 : 20}${it.open ? 'o' : ''}${wrapped && it.gift !== undefined && !it.far && it.len < 8 ? 'g' : ''}${it.far ? 'f' + (Math.abs(it.x) > Math.abs(it.z) * 1.3 ? (it.x < 0 ? 0 : 1) : (it.z < 0 ? 2 : 3)) : ''}`; if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(it) }
  const R = (n) => `vec4(${SIGN[n].map((v) => v.toFixed(5)).join(',')})`
  const mat = surface.make({
    key: 'container', ribs: true,
    vertHead: 'attribute vec4 iTint, iInfo; varying vec3 vOP; varying vec3 vON; flat varying vec4 vInfo;',
    // iInfo: company, code, seed, half length
    vertMain: 'vTint *= iTint.rgb; vSurf.w *= iTint.a; vOP = position; vON = normal; vInfo = iInfo; vSUv += iInfo.z*vec2(7.3,3.1);',
    fragHead: `varying vec3 vOP; varying vec3 vON; flat varying vec4 vInfo;
      const vec4 LOGO[6] = vec4[](${[0, 1, 2, 3, 4, 5].map((i) => R('logo' + i)).join(',')}); const vec4 CODE[8] = vec4[](${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => R('code' + i)).join(',')});
      const vec4 PLATE = ${R('plate')};
      float stamp(vec4 r, vec2 p, vec2 c, vec2 s){ vec2 q = (p-c)/s+.5; float a = texture(uSign, mix(r.xy, r.zw, q)).a; vec2 k = step(0.,q)*step(q,vec2(1.)); return a*k.x*k.y; }`,
    pre: `if (vInfo.x > 9.5) { // a container wrapped as a present: paper on the ribs, a broad ribbon over the top and round the middle
      vec3 an = abs(vON); vec2 q = an.y > .6 ? vOP.xz : an.z > .3 ? vOP.xy : vOP.zy; vec4 md = texture(uNoise, vWP.xz*.43+vWP.y*.2), bg = texture(uNoise, vWP.xz*.11+.37);
      wrapping(vInfo.x-10., q*.42, tint, md); float hl = vInfo.w, rb = an.y > .6 ? min(abs(vOP.x), abs(vOP.z)*1.15) : an.z > .3 ? abs(vOP.x) : abs(vOP.z)*1.15, on = smoothstep(.31,.30,rb), ed = smoothstep(.045,.03,abs(rb-.255));
      vec3 rc = dot(tint,vec3(.3,.6,.1)) > .22 || tint.r < tint.g ? vec3(.46,.020,.030) : vec3(.66,.44,.12); gCol = mix(gCol, mix(rc, rc*1.5+.03, ed)*(.8+.4*md.r), on); gRough = mix(gRough, .30, on); gMetal = mix(gMetal, .12, on); gCol *= .62+.38*smoothstep(-.04,.0,abs(vOP.z)-1.19+step(.5,an.x)+step(.5,an.y));
      snowOn(wn, bg, md, 1.); return;
    }
    {
      float a = 0., hl = vInfo.w; vec2 p;
      if (abs(vOP.z) > 1.1 && abs(vON.z) > .3 && vOP.y > .2 && vOP.y < 2.48) {
        float sg = sign(vON.z) ; p = vec2(vOP.x*sg, vOP.y); int co = int(vInfo.x);
        if (co < 6 && sg*vOP.z > 0.) a = max(a, stamp(LOGO[co], p, vec2(hl > 4. ? -.6 : -.25, 1.36), hl > 4. ? vec2(6.4,1.6) : vec2(3.9,.98)));
        if (sg*vOP.z > 0.) a = max(a, stamp(CODE[int(vInfo.y)], p, vec2(hl-1.0, 2.24), vec2(1.36,.34)));
      } else if (vOP.x > hl-.12 && vON.x > .6) { p = vec2(-vOP.z, vOP.y); a = max(stamp(CODE[int(vInfo.y)], p, vec2(.56,2.14), vec2(.86,.215)), stamp(PLATE, p, vec2(.60,1.62), vec2(.42,.42))); }
      else if (vOP.x < -hl+.12 && vON.x < -.6) { p = vec2(vOP.z, vOP.y); a = stamp(CODE[int(vInfo.y)], p, vec2(.35,2.18), vec2(1.1,.275)); }
      { vec4 q = texture(uNoise, vOP.xy*.33+vOP.z*.3+vInfo.z); a *= mix(1., smoothstep(.30,.42,q.a*.6+q.r*.45), .75)*(.80+q.g*.35); }
      tint = mix(tint, dot(tint, vec3(.3,.6,.1)) > .2 ? vec3(.022,.045,.075) : vec3(.40,.39,.37), a*.88);
    }`,
  })
  // the shadow shape stays behind the deepest rib, or lit ribs would shadow themselves
  const colliderInset = 0.09, shadow = new Builder(), culls = [], view = new THREE.Frustum(), M = new THREE.Matrix4()
  for (const [k, items] of kinds) {
    const len = k.startsWith('40') ? 12.19 : 6.06, g = shape(len, { open: k.includes('o'), simple: k.includes('f'), foot: k.includes('g') }), n = items.length
    const tint = new Float32Array(n * 4), info = new Float32Array(n * 4), mesh = new THREE.InstancedMesh(g, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    items.forEach((it, i) => {
      let co = it.gift !== undefined ? 10 + it.gift : it.company ?? rng.int(0, 7), t = it.tint; if (t === undefined) { do t = rng.int(0, TINTS.length - 1); while (t === last); last = t; if (!it.far && it.y < 2) t = CALM[t] ?? t }
      c.set(typeof t === 'number' && t < 100 ? TINTS[t] : t); const v = rng.range(0.85, 1.1), pale = rng.range(0, 0.18), y = (c.r + c.g + c.b) / 3
      tint.set([(c.r + (y - c.r) * pale) * v * 2, (c.g + (y - c.g) * pale) * v * 2, (c.b + (y - c.b) * pale) * v * 2, rng.range(0.6, 1.45) * (it.gift !== undefined ? 0 : 1)], i * 4); info.set([co, rng.int(0, 7), it.seed, len / 2], i * 4)
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(it.x, it.y, it.z), q.setFromEuler(e.set(0, it.yaw, 0)), new THREE.Vector3(1, 1, 1)))
      if (!it.far) shadow.at(it.x, it.y, it.z, it.yaw, (b) => { const s = colliderInset, o = { noBevel: true, bevel: 0, color: c.clone().multiplyScalar(v).getHex(), rust: 0.5 }; if (it.open) { b.box(0, H - 0.07, 0, len - 0.04, 0.05, W - 0.06, o); for (const z of [-1, 1]) b.box(0, H / 2, z * (W / 2 - 0.04), len - 0.04, H - 0.02, 0.012, o) } else b.box(0, H / 2 - s / 2, 0, len - 2 * s, H - s, W - 2 * s, o) })
    })
    g.setAttribute('iTint', new THREE.InstancedBufferAttribute(tint, 4)); g.setAttribute('iInfo', new THREE.InstancedBufferAttribute(info, 4))
    mesh.receiveShadow = !k.includes('f'); mesh.computeBoundingSphere(); mesh.name = 'containers ' + k; group.add(mesh)
    if (k.includes('f')) { // in puddles and in the sea a plain box with the same paint is enough
      const b = new Builder(); b.box(0, H / 2, 0, len, H, W, { ...PAINT, rust: 0.4, noBevel: true, bevel: 0 }); const f = b.build(); f.setAttribute('iTint', g.attributes.iTint.clone()); f.setAttribute('iInfo', g.attributes.iInfo.clone())
      const flat = new THREE.InstancedMesh(f, mat, n); flat.instanceMatrix = mesh.instanceMatrix.clone(); flat.layers.set(3); flat.computeBoundingSphere(); flat.name = 'containers in reflections ' + k; group.add(flat)
    }
    culls.push(inView(mesh))
  }
  return { group, shadow, update(camera) { camera.updateMatrixWorld(); view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const f of culls) f(view, camera.position) } }
}
