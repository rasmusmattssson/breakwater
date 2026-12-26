import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { grow, firMaterial } from './firs.js'
import { MIRROR_LAYER } from './mirror.js'
import { createRng } from '../core/rng.js'
import { SKY } from './glsl.js'

// The firs of the port, with their glass balls. Fine close up, light far away; the lightest version throws the shadow and stands in the reflections.

/** Light that the small bulbs throw on the needles round them. bulbs: [x, y, z, size, r, g, b, phase] in the tree's own space. */
export function bulbLight(bulbs, reach = 0.62, power = 0.030) {
  const cell = new Map(), key = (x, y, z) => (x + 64) * 65536 + (y + 64) * 256 + z + 64, f = (v) => Math.floor(v / reach)
  for (const b of bulbs) { const k = key(f(b[0]), f(b[1]), f(b[2])); cell.has(k) ? cell.get(k).push(b) : cell.set(k, [b]) }
  return (p) => {
    const out = new Float32Array(p.length); let last = null, lk = NaN
    for (let i = 0; i < p.length; i += 3) {
      const x = f(p[i]), y = f(p[i + 1]), z = f(p[i + 2]), k = key(x, y, z)
      if (k !== lk) { lk = k; last = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const l = cell.get(key(x + a, y + b, z + c)); if (l) last.push(...l) } }
      for (const b of last) { const dx = b[0] - p[i], dy = b[1] - p[i + 1], dz = b[2] - p[i + 2], d = dx * dx + dy * dy + dz * dz; if (d > reach * reach) continue; const w = 1 - Math.sqrt(d) / reach, s = power * b[3] * 26 * w * w / (d + 0.012); out[i] += b[4] * s; out[i + 1] += b[5] * s; out[i + 2] += b[6] * s }
    }
    return out
  }
}

/** Glass ball with its metal cap and loop, radius 1, hanging from (0, 1.32, 0). fine: how round. */
function ballShape(seg, rings) {
  const pts = []; for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + i / rings * (Math.PI * 0.93); pts.push(new THREE.Vector2(Math.cos(a), Math.sin(a) * 1.03)) }
  const g = [new THREE.LatheGeometry(pts, seg)], cap = [[0.21, 0.96], [0.23, 1.0], [0.21, 1.17], [0.05, 1.2], [0.05, 1.32]].map(([x, y]) => new THREE.Vector2(x, y)); if (seg > 7) g.push(new THREE.LatheGeometry(cap, Math.max(6, seg >> 1)))
  g.forEach((q, k) => { q.deleteAttribute('uv'); q.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(k), 1)) }); return mergeGeometries(g)
}
/** Balls merged into one geometry. balls: [x, y, z, radius, colour, kind] kind 0 clear glass, 1 frosted, 2 silver stripes, 3 glitter. y is the middle of the ball. */
export function ballGeometry(balls, seg, rings, tinsel, fine) {
  const shape = ballShape(seg, rings), n = shape.attributes.position.count, N = balls.length * n, pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), col = new Uint8Array(N * 4), at = new Float32Array(N * 4), idx = [], P = shape.attributes.position, M = shape.attributes.normal, C = shape.attributes.aC, c = new THREE.Color()
  balls.forEach(([x, y, z, r, color, kind], b) => {
    c.set(color); const o = b * n, tilt = ((b * 7919) % 100 / 100 - 0.5) * 0.5
    for (let i = 0; i < n; i++) {
      const j = o + i, px = P.getX(i), py = P.getY(i), pz = P.getZ(i), ct = Math.cos(tilt), st = Math.sin(tilt); pos.set([x + (px * ct - py * st) * r, y + (px * st + py * ct) * r, z + pz * r], j * 3)
      nor.set([(M.getX(i) * ct - M.getY(i) * st) * 127, (M.getX(i) * st + M.getY(i) * ct) * 127, M.getZ(i) * 127, 0], j * 4); const cap = C.getX(i); col.set(cap ? [168, 142, 84, 255] : [c.r * 255, c.g * 255, c.b * 255, 255], j * 4); at.set([px, py, pz, cap ? 9 : kind + b * 0.0001], j * 4)
    }
    for (let i = 0; i < shape.index.count; i++) idx.push(o + shape.index.getX(i))
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); const foil = tinsel && tinselGeometry(tinsel, fine); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(at, 4)); g.setIndex(idx); const out = foil ? mergeGeometries([g, foil]) : g; out.computeBoundingSphere(); return out
}
/** Tinsel: thin strips of foil standing out from a thread on all sides. line: { pts: [[x, y, z]], color, size }. */
function tinselGeometry({ pts, color, size }, fine) {
  const rng = createRng(77), c = new THREE.Color(color), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3(), P = [], N = [], C = [], A = [], I = [], per = fine ? 380 : 90, wide = size * (fine ? 0.042 : 0.15)
  for (let i = 0; i < pts.length - 1; i++) {
    a.set(...pts[i]); b.set(...pts[i + 1]); t.subVectors(b, a); const l = t.length(), m = Math.max(1, Math.round(l * per)); t.divideScalar(l || 1); u.set(0, 1, 0).cross(t).normalize(); v.crossVectors(t, u)
    for (let k = 0; k < m; k++) {
      const f = (k + rng()) / m, q = rng() * Math.PI * 2, len = size * rng.range(0.35, 0.75), lean = rng.range(-0.5, 0.5), x = a.x + t.x * l * f, y = a.y + t.y * l * f, z = a.z + t.z * l * f, cu = Math.cos(q), su = Math.sin(q), dx = (u.x * cu + v.x * su + t.x * lean) * len, dy = (u.y * cu + v.y * su + t.y * lean) * len - size * 0.18, dz = (u.z * cu + v.z * su + t.z * lean) * len, o = P.length / 3, w = wide / 2
      n.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(); const s = rng.range(0.7, 1.1)
      P.push(x - t.x * w, y - t.y * w, z - t.z * w, x + t.x * w, y + t.y * w, z + t.z * w, x + dx, y + dy, z + dz); for (let e = 0; e < 3; e++) { N.push(n.x * 127, n.y * 127, n.z * 127, 0); C.push(Math.min(255, c.r * s * 255), Math.min(255, c.g * s * 255), Math.min(255, c.b * s * 255), 255); A.push(0, -1, 0, 5) } I.push(o, o + 1, o + 2)
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(C), 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(A), 4)); g.setIndex(I); return g
}
/** Glass balls: silvered inside, so they mirror the lights of the port; dust and fingerprints on some, snow on top. env: picture of the surroundings. */
export function ballMaterial(world, snowTile) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, metalness: 0.92, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }), U = m.userData.u = { tSnow: { value: snowTile }, uBallSnow: { value: 1 }, ...world.shared }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; varying vec4 vB; varying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvB = aB; vWP = (modelMatrix*vec4(transformed, 1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vB; varying vec3 vWP; uniform sampler2D tSnow; uniform float uHaze, uBallSnow; float gR, gM, gC; ${SKY(world.sun)} ${world.haze}`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        { vec3 q = normalize(vB.xyz); float a = atan(q.z, q.x), k = floor(vB.w+.5), id = fract(vB.w*1e4*.137); vec3 n = texture2D(tSnow, vec2(a*.32, q.y*.5)+id).rgb, f = texture2D(tSnow, vec2(a*1.3, q.y*2.)+id).rgb; gM = .92; gC = 1.; gR = .07+.22*smoothstep(.72,.9,n.b)*.6;
          if (k > 8.) { gR = .34; gM = 1.; gC = 0.; diffuseColor.rgb *= .7+.3*step(0., sin(a*14.)); }
          else if (k > 4.5) { gR = .13; gM = 1.; gC = 0.; diffuseColor.rgb *= 1.25; } // foil of the tinsel
          else if (k > 2.5) { gR = .62; gC = .1; gM = .5; float lit = 0.; // glitter: round flakes of three sizes, each turned its own way
            for (float i = 0.; i < 3.; i++) { vec2 g = vec2(a*(15.+i*9.), q.y*(17.+i*10.))+i*3.7, c = floor(g), h = fract(sin(vec2(dot(c, vec2(127.1,311.7)), dot(c, vec2(269.5,183.3)))+i)*43758.5); float e = length(g-c-.3-.4*h)/(.20+.12*h.x), s = smoothstep(1., .8, e); lit = mix(lit, h.x*h.y*3.2+.25, s); gR = mix(gR, .16+.3*h.y, s); gM = mix(gM, 1., s); }
            diffuseColor.rgb *= .45+lit; }
          else if (k > 1.5) { float s = smoothstep(.02,.0, abs(abs(q.y+.05*sin(a*6.))-.24)-.055); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.79,.74), s); gR = mix(gR, .40, s); gC = 1.-.8*s; }
          else if (k > .5) { gR = .42; gC = .15; diffuseColor.rgb *= 1.08; }
          diffuseColor.rgb *= .82+.3*n.b*f.b;
          float sn = uBallSnow*smoothstep(.66,.80, q.y+(f.b-.8)*1.3+(n.r-.5)*1.2)*step(k, 8.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.77,.85), sn); gR = mix(gR, .9, sn); gM *= 1.-sn; gC *= 1.-sn; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= gC;')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb, vWP, cameraPosition);')
  }
  m.customProgramCacheKey = () => 'balls'; return m
}

/**
 * specs: { pos: [x, y, z], yaw, plan, snow, dust, bulbs, balls, big }, bulbs and balls in the tree's own space.
 * Returns { group, update(camera) }. One tree is one or two draws; shadows and reflections one draw each for all trees together.
 */
export function createTrees(specs, kit, world) {
  const group = new THREE.Group(); group.name = 'trees'; if (!specs.length || !kit?.parts) return { group, update() {}, triangles: 0 }
  const sway = { vertHead: 'uniform float uTime;', vertMain: 'if (aS < .01) { float w = aF.y*.012+transformed.y*transformed.y*.00006; transformed.x += sin(uTime*1.3+position.y*1.7+position.z*2.)*w; transformed.z += cos(uTime*1.1+position.x*2.3)*w; }' }
  const mat = firMaterial(kit, { world, glow: true, ...sway }), ball = ballMaterial(world, kit.snow), ballIn = ballMaterial(world, kit.snow); ballIn.userData.u.uBallSnow = { value: 0 }
  const list = [], low = []
  for (const s of specs) {
    const o = new THREE.Group(), lit = bulbLight(s.bulbs || []), lv = {}; o.position.set(...s.pos); o.rotation.y = s.yaw || 0; o.updateMatrixWorld(true); group.add(o)
    const add = (name, seg, rings) => { const g = grow(kit, s.plan, name, { snow: s.snow ?? 1, dust: s.dust ?? 1, glow: lit, upto: s.big ? s.plan.h * 0.28 : 1e9 }), h = new THREE.Group(); h.add(new THREE.Mesh(g, mat)); if (s.balls?.length) h.add(new THREE.Mesh(ballGeometry(s.balls, seg, rings, s.tinsel, name === 'near'), s.snow === 0 ? ballIn : ball)); for (const m of h.children) { m.receiveShadow = true; m.name = `fir ${name}` } h.visible = false; o.add(h); return h }
    lv.near = add('near', 16, 11); lv.mid = add('mid', 9, 6); if (!s.big) lv.low = add('low', 5, 4)
    const g = grow(kit, s.plan, 'low', { snow: s.snow ?? 1, dust: s.dust ?? 1, glow: bulbLight([]) }); g.applyMatrix4(o.matrixWorld); low.push(g)
    list.push({ o, lv, at: new THREE.Vector3(...s.pos).add(new THREE.Vector3(0, s.big ? 1.5 : s.plan.h * 0.4, 0)), near: s.big ? 5 : 7.5, mid: s.big ? 1e9 : 20, now: '' })
  }
  if (low[0].index.array.constructor !== Uint32Array) for (const g of low) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1))
  const all = mergeGeometries(low), sh = new THREE.Mesh(all, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), mir = new THREE.Mesh(all, mat); sh.customDepthMaterial = firMaterial(kit, { depth: true, glow: true }); sh.castShadow = true; sh.layers.set(2); sh.name = 'trees casting shadows'; mir.layers.set(MIRROR_LAYER); mir.name = 'trees in reflections'; group.add(sh, mir); low.forEach((g) => g.dispose())
  const show = (t, k) => { if (t.now === k) return; for (const n in t.lv) t.lv[n].visible = n === k; t.now = k }; list.forEach((t) => show(t, t.lv.low ? 'low' : 'mid'))
  return {
    group, balls: [ball, ballIn], list,
    /** Picks the level for each tree; it changes back a little later than it changed, so nothing flickers at the border. */
    update(camera) { for (const t of list) { const d = t.at.distanceTo(camera.position) * (camera.fov / 62), k = d < t.near * (t.now === 'near' ? 1.12 : 1) ? 'near' : d < t.mid * (t.now === 'mid' ? 1.12 : 1) || !t.lv.low ? 'mid' : 'low'; show(t, k) } },
  }
}
