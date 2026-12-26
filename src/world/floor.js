import * as THREE from 'three'
import { L } from './geo.js'
import { noise3 } from './stone.js'
import { VILLAGE, TOWN, ARENA } from './const.js'

// The snow on the ground of the woods: one unbroken surface over the ridge, the rise, the banks and the hill behind them.
// It lies a few centimetres over what feet stand on, drifts up against stones, trunks and the fence, and turns blue in the hollows.
const { smoothstep: ss, clamp } = THREE.MathUtils
export const TRACKS = { x: -46, z: -54.2, w: 92, d: 21.2 } // the picture from blender/wood_tracks.py covers this
const EDGE = -33.16

/** K.lie: { ground(x, z), path(x), boxes: [{ x, z, a, b, yaw, h }], banks: [{ x, z, yaw, len, h }] } collected by woods.js; K.woods: the trees. */
export function buildFloor(K, b) {
  const { ground, path, boxes, banks } = K.lie, n1 = noise3(31), n2 = noise3(32), trees = K.woods.filter((t) => !t.back), st = b.tint(b.style({ layer: L.wrap, rust: 9, color: 0xffffff }))
  const out = (o, x, z) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), dx = x - o.x, dz = z - o.z, u = Math.max(0, Math.abs(dx * c - dz * s) - o.a), v = Math.max(0, Math.abs(dx * s + dz * c) - o.b); return Math.hypot(u, v) }
  const open = (x) => Math.min(ss(Math.abs(x), 3.2, 4.4), ss(Math.abs(Math.abs(x) - 32), 1.7, 2.6)) // 0 at the gate and the gaps
  // the village: trodden streets, nothing where a house or the ice lies (K.lie.inside: [x0, x1, z0, z1, height]), and the hill begins behind it
  const inside = K.lie.inside || [], town = (x, z) => {
    const ax = Math.abs(x), far = Math.max(0, ax - 47), back = Math.max(0, ARENA.n - 0.6 - z); let h = back * 0.17 + Math.min(1, back) * 0.5 + (back ? 0.9 * Math.sin(x * 0.07 + 1) * Math.min(1, back / 14) + 0.5 * Math.sin(x * 0.19 + z * 0.2) * Math.min(1, back / 8) : 0); h = Math.max(h, 1.1 * ss(ax, 45.3, 47.6) + Math.min(6, far * 0.06))
    h += 0.05 + 0.030 * n1(x * 0.7, 3, z * 0.7) + 0.035 * n2(x * 0.25, 1, z * 0.25); if (ax < 47) for (const o of boxes) { if (Math.abs(x - o.x) > 6 || Math.abs(z - o.z) > 6) continue; const d = out(o, x, z); if (d < 2) h += o.h * Math.exp(-((d / 0.62) ** 1.5)) * (0.85 + 0.45 * n1(x * 1.1, 9, z * 1.1)) }
    { const i = TOWN.ice, d = Math.hypot(Math.max(0, ax - i.x), Math.max(0, i.z0 - z, z - i.z1)); if (d < 2) h += 0.17 * Math.exp(-(((d - 0.5) / 0.38) ** 2)) * (0.75 + 0.6 * n1(x * 0.9, 5, z * 0.9)) } // shovelled off the ice
    for (const [x0, x1, z0, z1, y] of inside) if (x > x0 && x < x1 && z > z0 && z < z1) return y; return h
  }
  const H = (x, z) => {
    if (VILLAGE && z < TOWN.wall - 0.3) return town(x, z)
    const ax = Math.abs(x), q = z + 47, far = Math.max(0, ax - 47), r = 0.34; let h = (ground(x, z) * 2 + ground(x + r, z) + ground(x - r, z) + ground(x, z + r) + ground(x, z - r)) / 6
    const back = VILLAGE ? 0 : Math.max(0, -q - 7); h += back * 0.17 + (back ? 0.9 * Math.sin(x * 0.07 + 1) * Math.min(1, back / 14) + 0.5 * Math.sin(x * 0.19 + q * 0.2) * Math.min(1, back / 8) : 0); h = Math.max(h, 1.1 * ss(ax, 45.3, 47.6) + Math.min(6, far * 0.06))
    const way = ss(Math.abs(z - path(x)), 1.5, 0.5); h += 0.055 + (0.030 * n1(x * 0.7, 3, z * 0.7) + 0.040 * n2(x * 0.25, 1, z * 0.25)) * (1 - way * 0.7) - 0.015 * way
    if (z > -56 && ax < 47) {
      for (const o of boxes) { if (Math.abs(x - o.x) > 6 || Math.abs(z - o.z) > 6) continue; const d = out(o, x, z); if (d < 2) h += o.h * Math.exp(-((d / 0.62) ** 1.5)) * (0.85 + 0.45 * n1(x * 1.1, 9, z * 1.1)) }
      for (const t of trees) { const d = Math.hypot(x - t.x, z - t.z); if (d < 2) h += 0.09 * Math.exp(-(((d - 0.45) / 0.42) ** 2)) }
      const f = EDGE - z; if (f < 2.4) { const o = open(x); h = h * (1 - ss(f, 0.9, 0) * (1 - o)) + o * (0.24 + 0.08 * n1(x * 0.6, 5, 0)) * Math.exp(-f / 0.5) - 0.03 * ss(f, 0.4, 0) * (1 - o) }
    }
    return h
  }
  const litter = (x, z) => { let k = 0; for (const t of trees) { const d = Math.hypot(x - t.x, z - t.z); if (d < 4) k = Math.max(k, Math.exp(-((d / (1.35 * t.s)) ** 2))) } return Math.min(1, k * 0.95 + 0.10 + 0.16 * n1(x * 0.35, 7, z * 0.35)) }
  // the grid: half a metre where people walk, wide steps behind
  const X = [], Z = []; for (let x = -114; x < -47; x += 4.2) X.push(x); for (let x = -47; x <= 47.01; x += 0.5) X.push(x); for (let x = 51; x < 115; x += 4.2) X.push(x); if (VILLAGE) { Z.push(-125, -115, -107, -101, -96, -92, -89.4, -87.6); for (let z = -86.5; z < -54.8; z += 0.5) Z.push(z) } else Z.push(-93, -83, -75, -69, -64, -60, -57.4, -55.6); for (let z = -54.4; z < EDGE - 0.1; z += 0.5) Z.push(z); Z.push(EDGE)
  const nx = X.length, nz = Z.length, h = new Float32Array(nx * nz), at = (i, j) => h[clamp(i, 0, nx - 1) * nz + clamp(j, 0, nz - 1)]; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) h[i * nz + j] = H(X[i], Z[j])
  const deep = new Float32Array(nx * nz), X0 = X.indexOf(-47), Z0 = Z.findIndex((z) => z > (VILLAGE ? -86.51 : -54.41)), blue = (x, z) => { const u = clamp((x - X[X0]) * 2, 0, 187), v = clamp((z - Z[Z0]) * 2, 0, nz - Z0 - 3), i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, g = (a, c) => deep[(X0 + a) * nz + Z0 + c]; return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q } // how blue the floor is at a point
  const N = new THREE.Vector3(), put = (x, y, z, e, hollow, lit) => { const k = clamp(hollow, -0.35, 1), v = k > 0 ? k : 0; st._r = 1 - 0.46 * v - Math.min(0, k) * 0; st._g = 1 - 0.34 * v; st._b = 1 - 0.12 * v; return b.vert(x, y, z, N.x, N.y, N.z, x, z, st, 9, lit, 9, 9) }
  const ids = X.map((x, i) => Z.map((z, j) => {
    const sx = (at(i + 1, j) - at(i - 1, j)) / (X[Math.min(nx - 1, i + 1)] - X[Math.max(0, i - 1)]), sz = (at(i, j + 1) - at(i, j - 1)) / (Z[Math.min(nz - 1, j + 1)] - Z[Math.max(0, j - 1)]); N.set(-sx, 1, -sz).normalize()
    let ring = 0; for (const [a, c] of [[2, 0], [-2, 0], [0, 2], [0, -2], [4, 1], [-4, -1], [1, 4], [-1, -4]]) ring += at(i + a, j + c) / 8; return put(x, at(i, j), z, 0, deep[i * nz + j] = Math.abs(x) < 47 && z > (VILLAGE ? -87 : -55) ? (ring - at(i, j)) * 2.6 : 0, Math.abs(x) < 48 ? litter(x, z) : 0.1)
  }))
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) b.quadI(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j])
  // snow banks: they rise out of the floor without a fold
  for (const o of banks) {
    const c = Math.cos(o.yaw), s = Math.sin(o.yaw), A = o.len / 2 + 0.85, B = 1.35, n = Math.round(A * 2 / 0.28), m = 11, sd = o.x * 3.1, k = (u, v) => { const t = Math.abs(u) ** 5 + Math.abs(v) ** 2.3; return t >= 1 ? 0 : Math.pow(1 - t, 1.7) }
    const Y = (u, v) => { const x = o.x + u * A * c + v * B * s, z = o.z - u * A * s + v * B * c, f = k(u, v * (1 + 0.12 * n1(u * 2.4 + sd, 0, 4))); return [x, H(x, z) - 0.03 + f * o.h * (1.06 + 0.10 * n1(u * 3 + sd, v, 2)) + 0.03 * Math.min(1, f * 4) * (1 + n1(x * 2.6, 0, z * 2.6)), z, f] }
    const id = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => { const u = i / n * 2 - 1, v = j / m * 2 - 1, p = Y(u, v), a = Y(u + 0.02, v), e = Y(u, v + 0.03), U = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], W = [e[0] - p[0], e[1] - p[1], e[2] - p[2]]; N.set(U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]); if (N.y < 0) N.negate(); N.normalize(); return put(p[0], p[1], p[2], 0, 0.35 * (1 - p[3]) * p[3] * 4 - 0.1, 0.10) }))
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b.outQuad(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1], 0, 1, 0)
  }
  // a collar of drifted snow round every stone: steep where it touches, long on the side away from the wind
  for (const o of boxes) {
    if (!o.stone) continue; const n = Math.max(20, Math.round((o.a + o.b) * 11)), m = 5, c = Math.cos(o.yaw), s = Math.sin(o.yaw), sd = o.x * 2.7 + o.z
    const Y = (i, t) => { const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), g = Math.pow(Math.abs(ca) ** 4 + Math.abs(sa) ** 4, -0.25), lee = 0.5 + 0.5 * (Math.cos(a - o.yaw) * 0.6 + Math.sin(a - o.yaw) * 0.8), k = 0.5 + 0.5 * n1(ca * 1.6 + sd, 4, sa * 1.6), wide = 0.35 + 0.55 * lee * lee + 0.30 * k, r = -0.16 + t * (wide + 0.16)
      const u = ca * (o.a * g + r), v = sa * (o.b * g + r), x = o.x + u * c + v * s, z = o.z - u * s + v * c, w = Math.max(0, 1 - Math.max(0, r) / wide); return [x, H(x, z) + (0.05 + 0.13 * k + 0.17 * lee * lee) * w * w - 0.03 * t ** 4, z] }
    const id = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => { const t = (j / m) ** 1.3, p = Y(i, t), a = Y(i + 0.05, t), e = Y(i, t + 0.03), U = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], W = [e[0] - p[0], e[1] - p[1], e[2] - p[2]]; N.set(U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]); if (N.y < 0) N.negate(); N.normalize(); return put(p[0], p[1], p[2], 0, blue(p[0], p[2]) * (0.35 + 0.65 * Math.min(1, t * 1.3)), litter(p[0], p[2]) * Math.min(1, t * 1.2)) }))
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) b.outQuad(id[i][j], id[i + 1][j], id[i + 1][j + 1], id[i][j + 1], 0, 1, 0)
  }
  K.floorAt = H; return b
}

/** Snow close up: ripples and crust of the film's snow at three sizes, everybody's tracks, and what the trees have dropped on it. */
export function floorMaterial(surf, set) {
  const flat = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t }, u = { uTracks: { value: set?.tracks || flat() }, uFresh: { value: set?.fresh || flat() }, uWorn: { value: set?.worn || flat() } }
  return surf.make({ key: 'floor', uniforms: u, fragHead: 'uniform sampler2D uTracks, uFresh, uWorn;', first: /* glsl */`
    vec2 p = vWP.xz; vec4 big = texture(uNoise, p*.11+.37), mid = texture(uNoise, p*.43), fine = texture(uNoise, p*2.9);
    ${VILLAGE ? `float vz = p.y > -54.2 ? p.y : p.y > -72.2 ? p.y+18. : p.y+30.4, vf = p.y > -54.2 ? 1. : smoothstep(0.,1.6,abs(p.y+72.2))*smoothstep(-86.,-83.,p.y);` : ''}vec2 tu = (${VILLAGE ? 'vec2(p.x,vz)' : 'p'}-vec2(${TRACKS.x.toFixed(1)},${TRACKS.z.toFixed(1)}))/vec2(${TRACKS.w.toFixed(1)},${TRACKS.d.toFixed(1)}); vec4 tr = texture(uTracks, tu); vec2 e = step(vec2(0.),tu)*step(tu,vec2(1.)); float on = e.x*e.y${VILLAGE ? '*vf' : ''}, worn = tr.b*on; vec2 ts = (tr.xy*2.-1.)*on; if (abs(ts.x)+abs(ts.y) < .02) ts = vec2(0.);
    const mat2 T1 = mat2(.80,.60,-.60,.80), T2 = mat2(.28,.96,-.96,.28); vec4 f1 = texture(uFresh, p/4.7), f2 = texture(uFresh, T1*p/1.7+.3), f3 = texture(uFresh, T2*p/.53+.6), w1 = texture(uWorn, p/.83), w2 = texture(uWorn, T1*p/2.3+.4);
    vec2 s1 = f1.xy*2.-1., s2 = (f2.xy*2.-1.)*T1, s3 = (f3.xy*2.-1.)*T2, c1 = w1.xy*2.-1., c2 = (w2.xy*2.-1.)*T1; float wind = smoothstep(.35,.65,big.g);
    vec2 slope = mix(s1*(.30+.45*wind)+s2*.34+s3*.20, c1*.55+c2*.45, clamp(worn*1.2,0.,1.))+ts*1.15;
    float cav = mix(1., .70+.45*w1.b*.6+.45*w2.b*.4, worn); cav *= mix(1., .90+.10*f1.b*2., .8);
    vec3 c = snowTone(big.r, fine.a)*tint*cav*(1.-.20*worn)*mix(vec3(1.), vec3(.93,.96,1.), wind); c = mix(c, c*vec3(.90,.87,.83), worn*.45); float r = .93;
    float need = vEdge.y; vec4 A = texture(uAlb, vec3(p/2., 16.)), A2 = texture(uAlb, vec3(T1*p/2.+.43, 16.)); float d1 = smoothstep(.62-need*.72, .92-need*.72, mid.r*.55+big.r*.45), d2 = smoothstep(.80-need*.60, 1.05-need*.60, mid.g*.55+big.g*.45); d1 *= smoothstep(.10,.25,need); d2 *= smoothstep(.2,.45,need);
    float m1 = A.a*d1, m2 = A2.a*d2*(1.-m1); vec3 brown = vec3(.105,.082,.060)*(.7+.6*mid.a); c = mix(c, c*.62+brown*.35, smoothstep(.55,1.05,need+(mid.r-.5)*.8+(fine.r-.5)*.3)*.75); c = mix(c, A.rgb*1.15, m1); c = mix(c, A2.rgb*1.15, m2);
    { vec2 sp = p-vec2(0.,-33.4); float sc = smoothstep(7.8,1.6, length(sp*vec2(.72,1.))+(big.r-.5)*6.5+(mid.r-.5)*3.); sc *= .45+.8*fine.r; c = mix(c, vec3(.075,.068,.064)*(.55+.9*fine.a), clamp(sc,0.,.78)); }
    gCol = c; gRough = r; gMetal = 0.; gBump = vec2(0.); vec4 Nn = texture(uNrm, vec3(p/2., 16.)); slope = mix(slope, (Nn.xy*2.-1.), m1); gLean = vec3(slope.x, 0., slope.y)*.85*smoothstep(60., 12., length(vWP-cameraPosition)); gGlow = SUN_E*crystals(vWP, wn, cameraPosition)*(1.-worn*.7)*(1.-m1)*1.6; return;` })
}
