import * as THREE from 'three'
import { createRng } from '../core/rng.js'
import { bakeMaterial, drawTo, TILE } from './bake.js'
import { NOISE, SKY } from './glsl.js'
import { HAZE } from './surface.js'
import { SIGN } from './signs.js'
import { SNOW } from './snow.js'
import { ARENA, WH } from './const.js'

// The ground: asphalt in the yard, concrete slabs on the quay, a sealed floor in the warehouse.
// Two maps cover the arena once, so nothing repeats: one with paint, cracks and tyre marks,
// one with puddles, oil, repairs and grime round everything that stands on the ground.
const X0 = -46, Z0 = -34, W = 92, D = 53
const QZ = 5.5 // where asphalt ends and quay concrete begins

// centre x, z, radius, stretch along x
const PUDDLES = [
  [-25.5, 12.4, 2.2, 1.5], [-12.6, 11.2, 1.7, 1.5], [3.4, 16.4, 2.0, 1.9], [20.4, 11.6, 2.2, 1.3], [28.6, 16.2, 1.6, 1.6], [-31.5, 15.4, 1.3, 1.4], [12.2, 14.9, 1.2, 1.7], [-4.6, 17.2, 1.2, 2.2], [-17.6, 16.0, 1.5, 1.7],
  [-24.5, -17.6, 1.8, 1.8], [-12, -18.6, 2.0, 2.0], [2.6, -17.4, 1.7, 1.6], [12.8, -17.6, 1.9, 1.9], [26.2, -16.0, 1.5, 1.3], [-27.5, -23.9, 1.0, 2.6], [5, -24.0, 0.9, 1.6],
  [-22.6, -1.6, 2.1, 1.1], [-17.0, 1.8, 1.4, 1.2], [-31.6, -7.0, 1.4, 0.8], [-18.6, 6.6, 1.1, 1.5], [15.9, 0.6, 1.4, 0.9], [25.2, 1.9, 1.8, 0.9], [31.2, 6.4, 1.3, 0.8], [21.2, -8.2, 1.7, 1.6], [-9.6, -10.2, 1.8, 2.1], [8.6, -9.9, 1.3, 1.6], [-26.2, -9.2, 1.3, 1.3], [31.5, -20.0, 1.5, 0.8], [-31.6, -19.4, 1.3, 0.8],
  [-41.6, -8.2, 1.5, 0.8], [42.4, -20.6, 1.4, 0.8], [-37.6, 9.4, 1.4, 1.5], [36.4, 1.6, 1.3, 1.4], [40.6, 10.4, 1.4, 1.0], [-6.4, -30.6, 1.3, 1.6], [33.6, -26, 1.4, 1.5], [-32.6, -7.4, 1.0, 0.7],
]

/** Painted lines, lettering and tyre marks as flat shapes, drawn into the map. */
function paint(rng) {
  const p = [], c = [], u = [], idx = [], Y = [0, 1, 0, 0], Wt = [1, 0, 0, 0]
  const quad = (a, b, d, e, ch, uv = [0, 0, 1, 1], kind = 0) => { const n = p.length / 3; for (const [x, z] of [a, b, d, e]) p.push(x, z, kind); for (let i = 0; i < 4; i++) c.push(...ch); u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); idx.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  const seg = (x0, z0, x1, z1, w = 0.11, ch = Y) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l * w / 2, nz = (x1 - x0) / l * w / 2; quad([x0 - nx, z0 - nz], [x1 - nx, z1 - nz], [x1 + nx, z1 + nz], [x0 + nx, z0 + nz], ch) }
  const dash = (x0, z0, x1, z1, on = 1.6, off = 1.4, w = 0.13, ch = Wt) => { const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l; for (let t = 0; t < l; t += on + off) { const e = Math.min(l, t + on); seg(x0 + dx * t, z0 + dz * t, x0 + dx * e, z0 + dz * e, w, ch) } }
  const box = (x0, z0, x1, z1, w = 0.1, ch = Y) => { seg(x0 - w / 2, z0, x1 + w / 2, z0, w, ch); seg(x0 - w / 2, z1, x1 + w / 2, z1, w, ch); seg(x0, z0, x0, z1, w, ch); seg(x1, z0, x1, z1, w, ch) }
  const hatch = (x0, z0, x1, z1, ch = Y, s = 0.62, w = 0.17) => { const d = z1 - z0; for (let x = x0; x + d <= x1 + 0.01; x += s) quad([x, z0], [x + w * 1.4, z0], [x + d + w * 1.4, z1], [x + d, z1], ch); box(x0 - 0.02, z0, x1 + w * 1.5, z1, 0.09, ch) }
  const text = (name, x, z, w, yaw = 0, ch = Wt) => { const r = SIGN[name], h = w / ((r[2] - r[0]) / (r[3] - r[1])), cs = Math.cos(yaw), sn = Math.sin(yaw), P = (a, b) => [x + a * cs + b * sn, z - a * sn + b * cs]; quad(P(-w / 2, h / 2), P(w / 2, h / 2), P(w / 2, -h / 2), P(-w / 2, -h / 2), ch, r, 1) }
  const arrow = (x, z, yaw, s = 1) => { const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (a, b) => [x + (a * cs + b * sn) * s, z + (-a * sn + b * cs) * s]; quad(P(-0.13, 1.2), P(0.13, 1.2), P(0.13, -0.4), P(-0.13, -0.4), Wt); quad(P(-0.42, -0.35), P(0.42, -0.35), P(0, -1.35), P(0, -1.35), Wt) }
  const track = (pts, w = 0.24, a = 0.5) => { const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.max(6, Math.round(cv.getLength() / 0.8)), q = cv.getSpacedPoints(n); for (let i = 0; i < n; i++) { const A = q[i], B = q[i + 1], l = A.distanceTo(B), P0 = q[Math.max(0, i - 1)], P2 = q[Math.min(n, i + 2)], na = new THREE.Vector3(-(B.z - P0.z), 0, B.x - P0.x).setLength(w / 2), nb = new THREE.Vector3(-(P2.z - A.z), 0, P2.x - A.x).setLength(w / 2), f = Math.min(1, i / 3, (n - i) / 3) * a; quad([A.x - na.x, A.z - na.z], [B.x - nb.x, B.z - nb.z], [B.x + nb.x, B.z + nb.z], [A.x + na.x, A.z + na.z], [0, 0, 0, f], [i * 0.8, 0, (i + 1) * 0.8, 1], 2) } }
  const tracks = (pts, gap = 0.95, w, a) => { for (const s of [-1, 1]) track(pts.map(([x, z], i) => { const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]); return [x - (B[1] - A[1]) / l * s * gap, z + (B[0] - A[0]) / l * s * gap] }), w, a) }

  // yard: a road down the middle and marked bays for the containers
  dash(-26, -17.95, 26.5, -17.75); seg(-26.4, -20.02, 26.6, -20.02 + 0.2, 0.1); seg(-15.6, -15.95, 15.5, -15.85, 0.1)
  for (const [a, b] of [[-28.2, -14.9], [-14, -7.2], [-3.6, 3.6], [6.1, 12.9], [14.5, 27.5]]) box(a, -22.95, b, -20.02, 0.09)
  for (const [a, b] of [[-26, -19], [-17.3, -4.4], [4, 10.8], [12.6, 25.6]]) box(a, -15.9, b, -12.1, 0.09)
  text('bay1', -15.9, -19.3, 1.7, 0, Y); text('bay2', 4.9, -19.3, 1.7, 0, Y); text('bay3', -17.6, -11.2, 1.7, 0, Y); text('bay4', 11.6, -11.3, 1.7, 0, Y); text('slow', 13.4, -18.9, 1.9, Math.PI / 2); text('slow', -20.4, -16.9, 1.9, -Math.PI / 2)
  arrow(-9.5, -16.9, -Math.PI / 2); arrow(9.8, -18.9, Math.PI / 2)
  seg(-25, -8.6, -13.6, -8.6); seg(13.6, -8.6, 26, -8.6); hatch(-7.2, -10.2, -4.2, -8.7); hatch(4.8, -10.2, 7.8, -8.7); dash(-26, -10.9, 26, -10.7, 0.9, 1.1, 0.1, Y)
  // connectors west and east
  dash(-24.4, -7.6, -24.4, 4.8); dash(24.2, -7, 24.4, 4.6); arrow(-23.1, 3.6, 0); arrow(22.9, -5.4, Math.PI); for (let i = 0; i < 7; i++) { quad([-26.6, -0.9 + i * 0.62], [-23.6, -0.9 + i * 0.62], [-23.6, -0.58 + i * 0.62], [-26.6, -0.58 + i * 0.62], Wt); quad([23.6, -1.5 + i * 0.62], [26.6, -1.5 + i * 0.62], [26.6, -1.18 + i * 0.62], [23.6, -1.18 + i * 0.62], Wt) }
  hatch(-15.8, 1.7, -13.4, 5.5); hatch(13.4, -1.3, 15.8, 2.5); text('slow', -20.6, 0.2, 1.9, Math.PI); seg(-33.5, 5.1, -13.3, 5.1); seg(13.3, 5.1, 33.5, 5.1)
  // quay: truck lanes, warning line along the edge, keep-clear areas at the gangways
  seg(-44.6, 16.35, 44.6, 16.35, 0.14); dash(-44, 11.9, 44, 11.9, 2.4, 1.8); seg(-44.6, 8.3, 44.6, 8.3, 0.1); for (const x of [-30, -14, 14, 30]) { hatch(x - 2.4, 14.3, x + 2.2, 15.75); text('clear', x, 13.5, 3.6, 0, Y) } text('clear', -25.6, 17.95, 3, 0, Y); text('slow', 24.6, 13.2, 2.1, Math.PI / 2); text('dock2', -8, 9.35, 2.6); text('dock3', 24.5, 9.6, 2.2); arrow(-21, 13.4, -Math.PI / 2, 1.15); arrow(2.6, 14.4, Math.PI / 2, 1.15)
  // the bigger port: stop lines and warning fields at the rails, tracks from the gate, trodden ways to the gaps in the fence
  for (const s of [-1, 1]) { hatch(s * 6 - 1.5, -26.7, s * 6 + 1.2, -25.6); tracks([[s * 2, -33.5], [s * 1.5, -29], [s * 5, -24.8], [s * 10, -25.6], [s * 30, -25.2], [s * 37, -21.6], [s * 40.4, -14]], 0.95, 0.26, 0.45); tracks([[s * 31.5, -20], [s * 31.8, -8], [s * 31.6, 3], [s * 33, 9]], 0.95, 0.26, 0.4) }
  // warehouse: walkways and rack bays
  for (const [a, b, d, e] of [[-8.3, 0.2, 0.2, 1.9], [0.7, -2.4, 9.3, -0.8]]) box(a, b, d, e, 0.09); seg(-12.6, -4.5, 10.6, -4.5, 0.09); seg(-12.6, -3.3, 4, -3.3, 0.09); seg(-8, 5.7, 12.6, 5.7, 0.09); hatch(-9.4, 6.4, -5.5, 7.7); hatch(11.2, -1.2, 12.7, 2.4); hatch(-12.7, 1.8, -11.4, 5.4); text('w4', 5.4, 0.9, 1.6, Math.PI / 2, Y); text('clear', -5, -5.4, 2.4, 0, Y)

  // tyre marks
  tracks([[-33, -17.4], [-20, -18], [-8, -17.7], [6, -18.1], [20, -17.6], [32, -18.4]], 0.95, 0.26, 0.42); tracks([[31, -6], [27, -12], [22, -17.2], [10, -18]], 0.95, 0.26, 0.5); tracks([[-31, -2], [-27.5, -8], [-25, -14], [-19, -18]], 0.95, 0.26, 0.45)
  tracks([[-34, 13.4], [-18, 14.2], [-3, 14.6], [12, 14], [34, 13.2]], 0.98, 0.27, 0.42); tracks([[33, 10], [22, 10.2], [8, 9.9], [-10, 10.4], [-33, 9.6]], 0.98, 0.27, 0.36); tracks([[-7.4, 6], [-7.4, 9], [-10, 12.6], [-18, 14]], 0.5, 0.17, 0.75); tracks([[-7, 2.4], [-7.4, 5], [-7.3, 9.5], [-3, 13]], 0.5, 0.17, 0.7)
  tracks([[-11, 3.6], [-6, 3.6], [2, 2.6], [8, 1.2], [14, 0.6], [20, 0.4]], 0.5, 0.17, 0.75); tracks([[-5.7, -3], [-5.8, -7], [-5.6, -10], [-9, -11.4]], 0.5, 0.17, 0.7); tracks([[6.3, -4], [6.4, -9], [3, -11.2]], 0.5, 0.17, 0.7); tracks([[-12, 3.6], [-17, 3.4], [-22, 0], [-23, -6]], 0.5, 0.17, 0.6); tracks([[18, 0.8], [23, -2], [25, -8], [28, -12]], 0.95, 0.26, 0.45); tracks([[7, 1.6], [4, 0.6], [3.4, 3.2], [6, 4.4]], 0.5, 0.17, 0.8)
  // trodden paths: a soft pressed strip with boot prints on both sides of the middle
  const path = (pts, w = 0.9, a = 0.34, prints = 1) => { const n0 = p.length / 3; track(pts, w, a); for (let i = n0; i < p.length / 3; i++) p[i * 3 + 2] = 3
    const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), L = cv.getLength()
    for (let r = 0; r < prints; r++) { const o = rng.range(-0.28, 0.28) * w, back = rng() < 0.5; for (let s = rng() * 0.5, k = 0; s < L; s += rng.range(0.66, 0.8), k++) { const t = s / L, q = cv.getPointAt(t), d = cv.getTangentAt(t), sd = (k % 2 ? 1 : -1) * rng.range(0.09, 0.15) + o, nx = -d.z, nz = d.x, tw = rng.range(-0.18, 0.18), cs = Math.cos(tw), sn = Math.sin(tw), dx = (d.x * cs - d.z * sn) * (back ? -1 : 1), dz = (d.x * sn + d.z * cs) * (back ? -1 : 1), cx = q.x + nx * sd, cz = q.z + nz * sd, hl = 0.16, hw = 0.062, P = (u, v) => [cx + dx * u - dz * v, cz + dz * u + dx * v]; quad(P(-hl, -hw), P(hl, -hw), P(hl, hw), P(-hl, hw), [0, 0, 0, rng.range(0.75, 1)], [0, 0, 1, 1], 4) } } }
  for (const s of [-1, 1]) { path([[s * 33, -20], [s * 30, -17.6], [s * 25, -10], [s * 24.6, -3], [s * 24.2, 4], [s * 26, 11]], 1.1, 0.34, 3); path([[s * 33, 2], [s * 25, 3.2 - s], [s * 18, 2.6 - s], [s * 13, 2.2 - s * 1.5]], 1.0, 0.36, 3); path([[s * 34, 8], [s * 26, 7.2], [s * 16, 8.8], [s * 9, 10], [s * 4.6, 11]], 0.9, 0.3, 2); path([[s * 34, 15], [s * 22, 15.6], [s * 14.4, 16.6], [s * 14, 18.9]], 1.0, 0.32, 2) }
  path([[-7.4, 7.6], [-7, 9.6], [-4.6, 11], [-4.2, 13.8], [0, 15], [6, 15.2], [14, 16.6]], 1.0, 0.36, 3); path([[4.9, 7.6], [5, 9.4], [3.6, 12], [2.6, 15.2]], 0.8, 0.32, 2); path([[-5.7, -7.8], [-5.8, -10], [-4.6, -12], [-4.4, -16.4], [-3.8, -18]], 0.9, 0.34, 3); path([[6.3, -7.8], [6.2, -10], [3.4, -11.4], [2.9, -16.6]], 0.9, 0.34, 2); path([[-32, -18.6], [-20, -17], [-8, -18.4], [4, -17], [16, -18.6], [32, -17.4]], 0.9, 0.28, 3); path([[-22, -11.2], [-12, -10.8], [0, -11.2], [12, -10.6], [22, -11.2]], 0.9, 0.32, 3); path([[17, -9], [15, -11], [11.6, -10.6]], 0.8, 0.32, 1)
  for (const s of [-1, 1]) { path([[s * 43, -28], [s * 38, -28], [s * 33, -30], [s * 32, -33.9]], 1.0, 0.34, 3); path([[s * 43, -20], [s * 40, -13], [s * 34, -11.5], [s * 25, -10.6]], 1.0, 0.34, 3); path([[s * 43, 1.8], [s * 36, 1.6], [s * 31, 4], [s * 25, 5]], 1.0, 0.34, 3); path([[s * 43, 9], [s * 36, 9.3], [s * 31, 12], [s * 30, 15.8]], 1.0, 0.36, 3); path([[s * 4, -20], [s * 6, -24.5], [s * 3.4, -28], [s * 1, -33.9]], 1.0, 0.36, 3) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('ch', new THREE.Float32BufferAttribute(c, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g
}

function bakeMaps(renderer, tex, colliders) {
  const opt = { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }, A = new THREE.WebGLRenderTarget(5120, 2944, opt), B = new THREE.WebGLRenderTarget(1280, 736, opt)
  A.texture.generateMipmaps = B.texture.generateMipmaps = false
  const POS = `vec2 P = vUv*vec2(${W}.,${D}.)+vec2(${X0}.,${Z0}.); vec2 q = P+80.;`, WH_IN = `(abs(P.x)<${WH.x}. && abs(P.y)<${WH.z}.)`
  const cracks = bakeMaterial(`precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${NOISE}
    void main(){ ${POS} const vec2 F = vec2(512.); bool inn = ${WH_IN}, quay = P.y > ${QZ} && !inn; float c = 0.;
      vec2 wp = vec2(fbm(q*.7,F,5,301), fbm(q*.7,F,5,302)), wf = vec2(fbm(q*5.,F,3,303), fbm(q*5.,F,3,304));
      if (inn) { vec2 j = abs(fract((P+vec2(13.,8.))/vec2(4.333,4.))-.5)*vec2(4.333,4.); j = vec2(2.1665,2.)-j; c = smoothstep(.022,.008,min(j.x,j.y))*.8; float b = cells(q*.16+wp*.9+wf*.05,F,305,1.).y/.16; c = max(c, smoothstep(.016,.0,b)*smoothstep(.12,.3,gn(q*.13,F,306))*.7); }
      else if (quay) { vec2 j = vec2(P.x/5., (P.y-${QZ})/4.5); j = abs(fract(j)-.5)*vec2(5.,4.5); j = vec2(2.5,2.25)-j; float w = .5+wf.x; c = smoothstep(.045+.02*w,.02,min(j.x,j.y)); c = max(c, .5*smoothstep(.13,.02,min(j.x,j.y))*smoothstep(-.1,.3,wf.y+wp.x*.5)); float b = cells(q*.12+wp*.7+wf*.06,F,307,1.).y/.12; c = max(c, smoothstep(.024,.0,b)*smoothstep(.0,.22,gn(q*.11,F,308))*.85);
        for (int k=0;k<2;k++) { float z = abs(P.y - (k==0 ? 6.9 : 17.4)); c = max(c, smoothstep(.115,.095,z)); } }
      else { float b = cells(q*.22+wp*.9+wf*.07,F,309,1.).y/.22, m = smoothstep(-.08,.2,gn(q*.16,F,310)); c = smoothstep(.030,.004,b)*m*.95; float al = cells(q*2.6+wf*.8,F,311,1.).y/2.6, am = smoothstep(.22,.42,fbm(q*.21,F,3,312)); c = max(c, smoothstep(.022,.004,al)*am*.75); float s = abs(P.y+18.+wf.x*.25+wp.x*.5+gn(vec2(q.x*.3,1.),F,313)*.6); c = max(c, smoothstep(.03,.005,s)*smoothstep(-.1,.1,gn(q*.2,F,314))); }
      o = vec4(0.,0.,c,0.); }`)
  drawTo(renderer, cracks, A); cracks.dispose()
  const cam = new THREE.OrthographicCamera(X0, X0 + W, Z0 + D, Z0, -10, 10), sc = new THREE.Scene()
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false, uniforms: { uSign: { value: tex.signs } },
    vertexShader: `in vec4 ch; out vec4 vC; out vec2 vU; flat out float k; void main(){ vC = ch; vU = uv; k = position.z; gl_Position = vec4((position.x-(${X0}.))/${W}.*2.-1., (position.y-(${Z0}.))/${D}.*2.-1., 0., 1.); }`,
    fragmentShader: `precision highp float; in vec4 vC; in vec2 vU; flat in float k; uniform sampler2D uSign; out vec4 o; void main(){ float a = 1.; if (k > 3.5) { vec2 q = vU*2.-1.; float s = length((q-vec2(.36,0.))/vec2(.62,.96)), h = length((q+vec2(.66,0.))/vec2(.32,.78)); a = smoothstep(1.,.78,min(s,h))*(.80+.20*step(.45,fract(q.x*5.))); } else if (k > 2.5) { float e = 1.-abs(vU.y*2.-1.); a = smoothstep(0.,.9,e); } else if (k > 1.5) { float e = 1.-abs(vU.y*2.-1.); a = smoothstep(0.,.35,e)*(.88+.12*sin(vU.x*70.)*step(.3,e)); } else if (k > .5) a = texture(uSign, vU).a; o = vC*a; }` })
  const m = new THREE.Mesh(paint(createRng(1224)), mat); m.frustumCulled = false; sc.add(m)
  const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; A.texture.generateMipmaps = true; renderer.setRenderTarget(A); renderer.render(sc, cam)

  const pud = bakeMaterial(`precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform vec4 pd[${PUDDLES.length}]; ${NOISE}
    void main(){ ${POS} const vec2 F = vec2(512.); float n = fbm(q*.55,F,6,321), n2 = fbm(q*1.7,F,4,322), w = 0.; bool inn = ${WH_IN};
      for (int i=0;i<${PUDDLES.length};i++){ vec2 d = (P-pd[i].xy)/vec2(pd[i].w,1.)/pd[i].z; w = max(w, 1.-length(d)*.62); }
      w += n*.62+n2*.16; w = inn ? 0. : clamp(w,0.,1.);
      vec3 c = cells(q*.34+vec2(n,n2)*.5,F,323,1.); float oil = smoothstep(.34,.05,c.x+n2*.35)*step(.66,c.z); vec3 c2 = cells(q*2.2,F,324,1.); oil = max(oil, smoothstep(.22,.1,c2.x+n2*.1)*step(.88,c2.z)*.8);
      vec2 g = q/vec2(4.7,3.1); vec2 id = floor(g); float r = h1(ivec2(id),325), pt = r > .84 && P.y < ${QZ}-.3 && !inn ? 1. : 0.; vec2 f = fract(g), e = min(f,1.-f)*vec2(4.7,3.1)-vec2(.35+r*.3); pt *= smoothstep(.0,.05,min(e.x,e.y));
      o = vec4(w, oil, pt, 0.); }`, { pd: { value: PUDDLES.map((p) => new THREE.Vector4(...p)) } })
  drawTo(renderer, pud, B); pud.dispose()
  // grime round the foot of everything
  const p = [], u = [], s2 = [], id = [], v = new THREE.Vector3(), R = 0.7
  for (const c of colliders) { if (!c.blocksBullets || c.aabb.min.y > 0.1 || c.aabb.max.y < 0.15 || c.half.x > 40 || c.half.z > 40) continue; const n = p.length / 3, hx = c.half.x + R, hz = c.half.z + R; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a * hx, 0, b * hz).applyQuaternion(c.quat); p.push(c.center.x + v.x, c.center.z + v.z, 0); u.push(a * hx, b * hz); s2.push(c.half.x, c.half.z) } id.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('hs', new THREE.Float32BufferAttribute(s2, 2)); g.setIndex(id)
  m.geometry.dispose(); m.geometry = g; m.material = mat.clone(); m.material.vertexShader = mat.vertexShader.replace('in vec4 ch; out vec4 vC;', 'in vec2 hs; out vec2 vH;').replace('vC = ch;', 'vH = hs;')
  m.material.fragmentShader = `precision highp float; in vec2 vH; in vec2 vU; flat in float k; out vec4 o; void main(){ vec2 d = max(abs(vU)-vH, 0.); float e = 1.-clamp(length(d)/${R.toFixed(2)},0.,1.); o = vec4(0.,0.,0.,e*e); }`
  B.texture.generateMipmaps = true; renderer.setRenderTarget(B); renderer.render(sc, cam); renderer.setRenderTarget(old); renderer.autoClear = ac
  g.dispose(); mat.dispose(); m.material.dispose()
  return [A.texture, B.texture]
}

export function createGround(renderer, tex, sun, shared, mirror, colliders) {
  const [mapA, mapB] = bakeMaps(renderer, tex, colliders)
  const mat = new THREE.MeshStandardMaterial({ metalness: 0 }), Q = ARENA.quay
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uAlb: { value: tex.albedo }, uNrm: { value: tex.normal }, uNoise: { value: tex.noise }, uA: { value: mapA }, uB: { value: mapB }, ...mirror.uniforms, ...shared })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix*vec4(transformed,1.)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      precision highp sampler2DArray; uniform sampler2DArray uAlb, uNrm; uniform sampler2D uNoise, uA, uB, uMir; uniform mat4 uMirM; uniform float uHaze, uTime; varying vec3 vWP;
      ${SKY(sun)} ${HAZE} ${SNOW}
      vec3 gCol, gN, gGlow; float gRough, gWater, gWet; vec2 gRip;
      float hash2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      const mat2 TW = mat2(.6,.8,-.8,.6)*.73; vec2 gX, gY; // the pattern changes to a turned copy of itself in patches, so it never repeats
      vec4 two(sampler2DArray t, float layer, vec2 p, float s, float k){ vec2 a = p/s, x = gX/s, y = gY/s; if (k < .01) return textureGrad(t, vec3(a, layer), x, y); vec4 b = textureGrad(t, vec3(TW*a+.31, layer), TW*x, TW*y); return k > .99 ? b : mix(textureGrad(t, vec3(a, layer), x, y), b, k); }
      void surface(){
        vec2 p = vWP.xz; vec2 uv = (p-vec2(${X0}.,${Z0}.))/vec2(${W}.,${D}.); float inside = step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        vec4 A = texture(uA, uv)*inside, B = texture(uB, uv)*inside;
        vec4 n1 = texture(uNoise, p*.021), n2 = texture(uNoise, p*.097+.3), n3 = texture(uNoise, p*.43+.6);
        float inn = step(abs(p.x),${WH.x}.)*step(abs(p.y),${WH.z}.), quay = step(${QZ.toFixed(2)}, p.y)*(1.-inn), asph = 1.-max(inn,quay), k = smoothstep(.45,.55,n2.g); gX = dFdx(p); gY = dFdy(p);
        vec4 as = vec4(.5), cs = as, nn; if (asph > .5) { as = two(uAlb, 9., p, ${TILE[9].toFixed(2)}, k); nn = two(uNrm, 9., p, ${TILE[9].toFixed(2)}, k); } else { cs = two(uAlb, 3., p, ${TILE[3].toFixed(2)}, k); nn = two(uNrm, 3., p, ${TILE[3].toFixed(2)}, k); }
        // asphalt, with newer repairs
        vec3 c = as.rgb*(.72+n1.r*.35+n2.r*.35)*vec3(1.05,1.,.95); c = mix(c, as.rgb*.42, B.b*.85);
        // quay slabs, each poured on another day
        vec2 sl = floor(vec2(p.x/5., (p.y-${QZ.toFixed(2)})/4.5)); float tone = .82+hash2(sl)*.30; vec3 q = cs.rgb*tone*(.62+n1.g*.40+n2.r*.32)*vec3(1.02,.99,.94); q = mix(q, q*vec3(.62,.56,.50), smoothstep(.52,.75,n2.b*.6+n1.r*.45)*.7);
        // sealed floor
        vec3 f = mix(cs.rgb, vec3(.34,.33,.31), .45)*(.70+n1.r*.35+n2.g*.25); f *= 1.-.30*smoothstep(.55,.8,n2.r);
        c = c*asph + q*quay + f*inn; float wood = smoothstep(-32.4,-33.4,p.y+(n3.r-.5)*.8); if (wood > .01) c = mix(c, two(uAlb, 10., p, 3., 0.).rgb*vec3(.42,.36,.30), wood); // forest floor beyond the fence
        float r = mix(nn.z, mix(.24,.52,n2.g)+n3.a*.07, inn), h = nn.w;
        float crack = A.b; c *= 1.-crack*mix(.72,.6,quay); r = mix(r,.9,crack*.7);
        // steel crane rails set in the quay
        float rail = quay*max(smoothstep(.040,.034,abs(p.y-6.9)), smoothstep(.040,.034,abs(p.y-17.4))); c = mix(c, vec3(.42,.38,.34), rail); r = mix(r,.32,rail);
        // paint, worn by traffic and time
        float wear = n3.a*.55+as.a*.35+n2.r*.35, on = smoothstep(.42,.60,wear)*(1.-crack), wp = A.r*on*.9, yp = A.g*on*.92;
        c = mix(c, vec3(.60,.585,.54)*(.75+n3.r*.4), wp); c = mix(c, vec3(.60,.375,.045)*(.75+n3.r*.4), yp); r = mix(r,.62,max(wp,yp));
        // rubber, oil, grime along the foot of things, windblown dirt
        c *= 1.-A.a*.62*(.5+n3.a*.8); r -= A.a*.10; float oil = B.g*smoothstep(.3,.6,n3.r*.5+n2.a*.6); c = mix(c, c*vec3(.30,.28,.27), oil*.8); r = mix(r,.34,oil*.7);
        float g1 = clamp(B.a*1.2*(.35+n3.r) + smoothstep(.60,.78,n1.g+n3.r*.18)*.5*(1.-inn), 0., 1.); if (g1 > .01) c = mix(c, two(uAlb, 10., p, 3., 0.).rgb*.62, g1*(1.-inn*.55)*.75); r = mix(r,.92,g1*.6);
        // water: damp round the edge, a mirror in the middle
        float pud = B.r + (n3.r-.5)*.10 - (h-.5)*.10, base = (1.-inn)*smoothstep(.40,.70,n1.r)*.45; gWet = clamp(max(smoothstep(.22,.50,pud), base), 0., 1.)*(1.-inn); gWater = smoothstep(.50,.545,pud)*(1.-inn);
        gWater = max(gWater, crack*quay*(1.-rail)*smoothstep(.45,.6,n1.b)*.6);
        c *= mix(1.,.46,gWet); r = mix(r, mix(.42,.24,gWet), gWet); c = mix(c, c*vec3(.62,.60,.56), gWater); r = mix(r,.05,gWater);
        vec2 b = (nn.xy*2.-1.)*mix(1.,.25,inn)*(1.-gWater); gRip = b;
        
        // --- winter. Puddles are ice with frost and scratches in it
        gGlow = vec3(0.); float ice = gWater; vec2 px = vec2(.028,0.);
        if (ice > .01) { float fr = smoothstep(.42,.75,n3.r*.6+n2.g*.4), sc = smoothstep(.60,.72,texture(uNoise, p*vec2(.35,2.9)+n2.rg*.3).b); c = mix(c, mix(vec3(.085,.135,.175), vec3(.42,.50,.58), clamp(fr*.75+sc*.45,0.,1.)), ice); r = mix(r, mix(.07,.42,max(fr*.7,sc*.5)), ice); b *= 1.-ice*.6; gWater *= 1.-fr*.75; }
        // snow: deep along walls, thin in the lanes, pressed flat by tyres and boots (alpha of map A)
        // the edge under roofs is torn by wind: the spot is shifted by noise and the snow runs out in patches
        vec2 ps = p+(n3.rg-.5)*.34+(n2.ba-.5)*.40; float open = .5*(openAt(vec3(ps.x,.02,ps.y), .13)+openAt(vec3(ps.x+.05,.02,ps.y-.04), .33));
        if (open > .004) {
          float lane = max(max(smoothstep(3.2,1.0,abs(p.y+17.9)), smoothstep(3.4,1.2,abs(p.y-13.9)))*smoothstep(47.,43.,abs(p.x)), smoothstep(2.6,.8,abs(abs(p.x)-24.6))*step(abs(p.y),13.));
          lane = max(lane, smoothstep(2.4,.8,abs(abs(p.x)-42.6)))*(1.-wood); float trod = wood*smoothstep(1.35,.35,abs(p.y+47.-1.7*cos(p.x*.17)+(n2.r-.5)*.7)); // the sunken path (woods.js, pathZ)
          float press = max(A.a, trod*(.45+n3.r*.4)), dep = .60+wood*.40+(n1.r-.5)*1.05+(n2.g-.5)*.75+(n3.r-.5)*.30+B.a*.75-lane*.30-press*.62-ice*.62*smoothstep(.30,.55,n3.g+n2.r*.3-.12)-(1.-open)*1.15;
          vec2 dp = vec2(textureLod(uA, uv+px.xy/vec2(${W}.,${D}.), 0.).a-textureLod(uA, uv-px.xy/vec2(${W}.,${D}.), 0.).a, textureLod(uA, uv+px.yx/vec2(${W}.,${D}.), 0.).a-textureLod(uA, uv-px.yx/vec2(${W}.,${D}.), 0.).a)*inside;
          float sn = smoothstep(.06,.30,dep+(n3.a-.5)*.16), frost = smoothstep(-.35,.25,dep)*.42*(.4+n3.a); float tip = smoothstep(.0,.22,open); sn *= tip; frost *= tip;
          vec3 tone = snowTone(n1.g*.6+n3.r*.4, n3.a), slush = mix(vec3(.36,.39,.43), vec3(.25,.24,.235), n2.a)*(.75+n3.a*.5);
          tone = mix(tone, mix(tone*vec3(.70,.74,.80), slush, lane*.75), clamp(press*1.15,0.,1.)); tone *= 1.-.10*lane*n2.r;
          vec4 cl = two(uNrm, 10., p, 2.4, k); vec2 sb = (cl.xy*2.-1.)*(.32+press*.45)+(n3.rg-.5)*.42+(n2.rg-.5)*.22+dp*1.25*smoothstep(26.,9.,length(vWP-cameraPosition));
          c = mix(mix(c, tone, frost), tone, sn); r = mix(r, mix(.93,.62,press*lane), max(sn,frost)); b = mix(b, sb, sn); gWater *= 1.-max(sn,frost*.5); gWet *= 1.-sn;
          gGlow = SUN_E*crystals(vWP, vec3(0.,1.,0.), cameraPosition)*sn*(1.-press*.8)*1.6;
        }
        if (p.y < -24.) { vec2 sp = p-vec2(0.,-33.4); float sc = smoothstep(7.8,1.6, length(sp*vec2(.72,1.))+(n1.r-.5)*6.5+(n2.r-.5)*3.); sc *= .45+.8*n3.r; c = mix(c, vec3(.075,.068,.064)*(.55+.9*n3.a), clamp(sc,0.,.78)); }
        gRip = b; gN = normalize(vec3(b.x, 1., b.y)); gCol = max(c, vec3(.003)); gRough = clamp(r,.05,1.);
      }`)
      .replace('#include <map_fragment>', 'surface(); diffuseColor.rgb = gCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(gRough, .11);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
        reflectedLight.directSpecular *= mix(1., .4, smoothstep(.45,.85,gRough));
        { vec4 mp = uMirM*vec4(vWP,1.); vec2 mu = mp.xy/mp.w; float md = length(vWP-cameraPosition), t = uTime;
          vec2 rp = (texture(uNoise, vWP.xz*.55).rg - texture(uNoise, vWP.xz*.71+.4).gr)*.016*gWater;
          mu += (rp + gRip*.035*(1.-gWater))*min(1., 6./md+.15);
          float lod = gWater > .5 ? 1.+gRough*3. : 1.2+gRough*5.2; vec3 mir = min(textureLod(uMir, mu, lod).rgb, vec3(12.));
          float nv = clamp(dot(geometryNormal, geometryViewDir),0.,1.); reflectedLight.indirectSpecular = mir*EnvironmentBRDF(geometryNormal, geometryViewDir, vec3(mix(.035,.024,gWater)), 1., max(gRough,.06)); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;')
      .replace('#include <fog_fragment>', /* glsl */`
        if (uStorm.x > .05) { // snow snakes: long threads of loose snow that the storm chases over the ground
          vec2 W = vec2(.932,.363), q = vWP.xz-uStorm.zw*1.25; float a = dot(q,W), b = dot(vWP.xz, vec2(-W.y,W.x)); b += sin(a*.21)*.55+sin(a*.067+b*.13)*1.1;
          float t = texture(uNoise, vec2(a*.013, b*.085)).r*.62+texture(uNoise, vec2(a*.037+.31, b*.29)).g*.38;
          float s = smoothstep(.50,.66,t)*openAt(vec3(vWP.x,.05,vWP.z), .3)*uStorm.x; gl_FragColor.rgb += s*(gl_FragColor.rgb*.75+stormTone(normalize(vWP-cameraPosition), 0.)*.45); }
        gl_FragColor.rgb = haze(gl_FragColor.rgb, vWP, cameraPosition);`)
  }
  mat.customProgramCacheKey = () => 'world-ground'
  const g = new THREE.PlaneGeometry(700, 260).rotateX(-Math.PI / 2).translate(0, 0, Q - 0.4 - 130), mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'ground'
  mesh.onBeforeRender = (r, s, camera) => mirror.render(camera)
  return mesh
}
