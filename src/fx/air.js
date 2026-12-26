import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { F, VOLUME, GLOW, ALONG } from './particles.js'
import { GLYPH, TILE } from './atlas.js'
import { SLEIGH } from './flight.js'
import { MODELS, loadModel } from '../shared/models.js'
import { createSleigh } from '../intro/sleigh.js'
import { partsOf } from '../world/baked.js'
import { wrapMaterial, SHEET, BAND } from '../world/wraps.js'
import { PRINT } from '../world/prints.js'

// The three streaks in the sky: Santa's sleigh that drops presents, giant glass baubles from the ship, and the Guiding Star.
const rnd = (a, b) => a + Math.random() * (b - a)
const { speed: SPEED, height: HEIGHT, fall: FALL, lead: LEAD, beside: BESIDE } = SLEIGH
const PAPER = [0xb01a24, 0x14663c, 0xe8dcc4, 0x1f4a94, 0xc98f22, 0xa3202a, 0x1b7a58], GLASS = [0xc0141e, 0xd9971f, 0x1c62b8, 0x1b8a4c, 0xc0141e, 0xb9c4d2]

/** Joins shapes; aBase = 1 marks what is always gold (ribbon, cap), the rest takes the colour of the instance. */
function join(list) {
  const parts = list.map(([g, gold]) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(gold), 1)); return g })
  const g = mergeGeometries(parts); parts.forEach((p) => p.dispose()); return g
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const loop = (s) => new THREE.TorusGeometry(0.17, 0.05, 5, 12).scale(1, 0.72, 1.5).rotateZ(s * 0.5).translate(s * 0.19, 0.62, 0)
const present = () => join([[box(1, 1, 1), 0], [box(0.17, 1.015, 1.015), 1], [box(1.015, 1.015, 0.17), 1], [loop(1), 1], [loop(-1), 1], [new THREE.SphereGeometry(0.08, 8, 6).translate(0, 0.56, 0), 1]])
const bauble = () => join([[new THREE.SphereGeometry(1, 26, 18), 0], [new THREE.CylinderGeometry(0.2, 0.24, 0.26, 14).translate(0, 1.06, 0), 1], [new THREE.TorusGeometry(0.13, 0.035, 6, 14).translate(0, 1.28, 0), 1], [new THREE.TorusGeometry(1.0, 0.035, 5, 30).rotateX(Math.PI / 2), 1]])
/** The presents Santa drops: the wrapped gift with its bow from Blender, one metre wide around its middle, every copy in its own paper. Null without the model or the real map. */
function wrapped(ctx, max) {
  const M = MODELS.gifts, world = ctx.world.firWorld; if (!M?.parts || !world?.prints) return null
  const parts = partsOf(M.parts), box = parts.g5?.clone(), bow = parts.bowlite?.clone(); if (!box || !bow) return null
  bow.computeBoundingBox(); const b = bow.boundingBox, k = 0.72 / (b.max.x - b.min.x), g = mergeGeometries([box.translate(0, -0.55, 0), bow.translate(0, -b.min.y, 0).scale(k, k, k).translate(0, 0.545, 0)]).scale(1 / 1.1, 1 / 1.1, 1 / 1.1)
  const P = PRINT, S = SHEET, B = BAND, looks = [[P.stripes, S.red, B.gold], [P.flakes, S.navy, B.cream], [P.holly, S.cream, B.red], [P.stars, S.green, B.gold], [P.plaid, S.gold, B.green], [P.knit, S.red, B.cream], [P.trees, S.kraft, B.red], [P.baubles, S.silver, B.red], [P.stars, S.navy, B.gold], [P.stripes, S.green, B.red], [P.flakes, S.red, B.gold]]
  const look = new Float32Array(max * 4); for (let i = 0; i < max; i++) look.set([...looks[i % looks.length], i * 0.137 % 1], i * 4); g.setAttribute('iLook', new THREE.InstancedBufferAttribute(look, 4))
  return { geo: g, mat: wrapMaterial({ orm: M.giftsOrm, normal: M.giftsNormal }, world.prints, world, { snow: 0 }) }
}
function twoTone({ glow, ...o }) {
  const m = new THREE.MeshStandardMaterial(o)
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBase;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, vec3(.78, .48, .10), aBase);'); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * ${glow.toFixed(2)};`) }
  m.customProgramCacheKey = () => `fx-two-${glow}`
  return m
}
/** A plain sleigh and four reindeer, for when the model from Blender is missing. Nose along -Z. */
function standIn() {
  const parts = [], put = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) k.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g) }
  put(box(1.7, 0.7, 3.4, 0, 0.9, 0.3), 0x8e1f28); put(box(1.7, 0.9, 0.2, 0, 1.6, 1.8), 0x8e1f28); put(new THREE.SphereGeometry(0.85, 12, 9).translate(0, 1.8, 0.9), 0x6a4a2c); put(new THREE.CapsuleGeometry(0.36, 0.7, 4, 10).translate(0, 1.75, -0.7), 0xb01a24); put(new THREE.SphereGeometry(0.22, 10, 8).translate(0, 2.5, -0.7), 0xe8d8c8)
  for (const s of [-1, 1]) { put(box(0.08, 0.08, 4.6, s * 0.8, 0.1, -0.1), 0xc98f22); for (const z of [-5, -7.6]) { put(new THREE.CapsuleGeometry(0.26, 1.0, 4, 10).rotateX(Math.PI / 2).translate(s * 0.62, 1.05, z), 0x7a5232); put(new THREE.CapsuleGeometry(0.13, 0.6, 3, 8).rotateX(-0.7).translate(s * 0.62, 1.45, z - 0.8), 0x7a5232); for (const q of [-0.5, 0.5]) for (const e of [-1, 1]) put(new THREE.CylinderGeometry(0.05, 0.04, 0.9, 6).rotateX(q * 1.4).translate(s * 0.62 + e * 0.14, 0.5, z + q * 1.3), 0x5a3a22) } }
  const g = mergeGeometries(parts); g.computeVertexNormals(); const group = new THREE.Group(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })); m.frustumCulled = false; group.add(m); return { group, update() {} }
}

export function createAir(ctx, P, sunAt, I) {
  const D = P.data, zero = new THREE.Matrix4().makeScale(0, 0, 0), color = new THREE.Color()
  const pool = (geo, mat, max, name, colors) => { const m = new THREE.InstancedMesh(geo, mat, max); m.name = name; m.frustumCulled = false; for (let i = 0; i < max; i++) { m.setMatrixAt(i, zero); if (colors) m.setColorAt(i, color.set(colors[i % colors.length])) } m.userData = { n: 0, drawn: false }; m.onAfterRender = () => { m.userData.drawn = true }; ctx.scene.add(m); return m }
  const real = wrapped(ctx, 16), gifts = real ? pool(real.geo, real.mat, 16, 'fx-presents') : pool(present(), twoTone({ roughness: 0.38, metalness: 0.15, glow: 0.35 }), 16, 'fx-presents', PAPER), glass = pool(bauble(), twoTone({ roughness: 0.12, metalness: 0.55, glow: 0.28 }), 6, 'fx-baubles', GLASS)
  // The sleigh is loaded while the menu is on the screen and drawn once, tiny, so its shader is ready long before it is needed.
  let team = null, asked = false, drawn = false
  function load() {
    asked = true
    const ready = (t) => { team = t; t.group.name = 'fx-sleigh'; t.group.scale.setScalar(1e-4); t.group.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.onAfterRender = () => { drawn = true } } }); ctx.scene.add(t.group) }
    loadModel('sleigh').then((m) => ready(m?.scene ? createSleigh(m.scene, { pairs: 2, shadows: false }) : standIn())).catch((e) => { console.error('[fx] no sleigh, a plain one flies instead', e); ready(standIn()) })
  }
  const runs = [], shells = [], p = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), v = new THREE.Vector3(), size = new THREE.Vector3(), look = new THREE.Matrix4(), O = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), w = new THREE.Vector3(), axis = new THREE.Vector3()
  const star = { blue: 0, red: 0 }

  function incoming(e) {
    const dir = e.direction ? e.direction.clone().setY(0).normalize() : new THREE.Vector3(1, 0, 0)
    if (dir.lengthSq() < 0.5) dir.set(1, 0, 0)
    if (e.kind === 'shell') { shells.push({ to: e.position.clone(), from: dir, t: 0, delay: e.delay ?? 1.1, hue: shells.hue = ((shells.hue ?? -1) + 1) % 6 }); return }
    const count = Math.min(16, e.count ?? 7), gap = e.gap ?? 4.5
    const start = e.position.clone().addScaledVector(dir, -gap * (count - 1) / 2), side = new THREE.Vector3(-dir.z, 0, dir.x), cam = ctx.camera.position
    side.multiplyScalar((e.position.x - cam.x) * side.x + (e.position.z - cam.z) * side.z < 0 ? -BESIDE : BESIDE)
    runs.push({ start, side, high: clear(start, side, dir, gap * (count - 1)), dir, count, gap, step: e.interval ?? 0.13, delay: e.delay ?? 3.4, t: 0, puff: 0 })
  }
  /** Height of the flight above the targets: low, but over roofs, stacked containers and the big tree. */
  function clear(start, side, dir, len) {
    let top = 0; const tree = ctx.world.star
    for (let s = -12; s <= len + 14; s += 3) {
      const x = start.x + side.x + dir.x * s, z = start.z + side.z + dir.z * s, h = ctx.physics.raycast(v.set(x, 19, z), w.set(0, -1, 0), 20, 'blocksBullets')
      if (h) top = Math.max(top, h.point.y); if (tree && Math.hypot(tree.x - x, tree.z - z) < 5) top = Math.max(top, tree.y - 1)
    }
    return Math.max(HEIGHT, top + 3.5 - start.y)
  }
  /** Where the sleigh is, t seconds after the call: it swoops down out of the sky, is lowest over the target and climbs away. */
  function sleighAt(run, t, out) { const s = -LEAD + SPEED * (t - (run.delay - FALL)), k = s + 6; return out.copy(run.start).add(run.side).addScaledVector(run.dir, s).setY(run.start.y + run.high + k * k * 0.0034) }
  const twinkle = (x, y, z, vx, vy, vz, life, s, r, g, b, grav = -1.2) => { const o = P.add(GLOW, GLYPH.glint, x, y, z, vx, vy, vz, life, s, s * 0.3); D[o + F.r] = r; D[o + F.g] = g; D[o + F.b] = b; D[o + F.grav] = grav; D[o + F.drag] = 1.4; D[o + F.rot] = rnd(0, 6.28); D[o + F.spin] = rnd(-3, 3); D[o + F.fadeOut] = 0.8; D[o + F.soft] = 0.05; return o }
  const lamp = (x, y, z, s, r, g, b) => { const o = P.add(GLOW, GLYPH.glow, x, y, z, 0, 0, 0, 1e-4, s, s); D[o + F.fadeOut] = 0; D[o + F.r] = r; D[o + F.g] = g; D[o + F.b] = b; D[o + F.soft] = 0.2 }

  function update(dt) {
    if (!asked) load()
    let n = 0, b0 = 0, show = false
    for (let i = runs.length; i--;) {
      const r = runs[i]; r.t += dt
      if (r.t > r.delay - FALL + 4.4) { runs.splice(i, 1); continue }
      if (!show && team) {
        show = true; const g = team.group; sleighAt(r, r.t, g.position); sleighAt(r, r.t + 0.12, v)
        look.lookAt(g.position, v, Y); g.quaternion.setFromRotationMatrix(look); g.rotateZ(Math.sin(r.t * 1.9) * 0.09); g.scale.setScalar(1.5); team.speed = 1; team.whip = r.t > r.delay - FALL + 0.9 && r.t < r.delay - FALL + 1.4 ? Math.sin((r.t - r.delay + FALL - 0.9) / 0.5 * Math.PI) : 0; team.update(dt)
        const at = (x, y, z) => v.set(x, y, z).multiplyScalar(1.5).applyQuaternion(g.quaternion).add(g.position)
        at(0, 1.55, -2.35); lamp(v.x, v.y, v.z, 3.6, 3.4, 1.9, 0.7); at(0.62, 1.62, -9.0); lamp(v.x, v.y, v.z, 1.5, 6, 0.5, 0.25); at(0, 1.5, 0.6); lamp(v.x, v.y, v.z, 9, 0.30, 0.17, 0.06)
        // gold dust from the runners, and a soft veil that hangs after it
        for (r.puff += dt; r.puff > 0; r.puff -= 0.0065) {
          const back = Math.random() * dt * SPEED, s = Math.random() < 0.5 ? -1 : 1; at(s * rnd(0.6, 0.95), rnd(0, 0.4), rnd(0.5, 3)); v.addScaledVector(r.dir, -back); const c = Math.random()
          twinkle(v.x, v.y, v.z, r.dir.x * rnd(2, 9) + rnd(-0.9, 0.9), rnd(-0.8, 0.5), r.dir.z * rnd(2, 9) + rnd(-0.9, 0.9), rnd(1, 2.8), rnd(0.35, 1.0), c < 0.75 ? 11 : 5, c < 0.75 ? 6.4 : 6, c < 0.75 ? 1.8 : 7.5)
          if (Math.random() < 0.22) { const o = P.add(VOLUME, TILE.dust + (Math.random() * TILE.dustN | 0), v.x, v.y, v.z, rnd(-0.4, 0.4), rnd(-0.5, 0), rnd(-0.4, 0.4), rnd(1.2, 2.2), 0.5, 2.4); D[o + F.r] = 1; D[o + F.g] = 0.86; D[o + F.b] = 0.6; D[o + F.a] = 0.12; D[o + F.rot] = rnd(0, 6.28); D[o + F.fadeOut] = 1.5; D[o + F.erode] = 0.6; D[o + F.sun] = 1 }
        }
      }
      for (let b = 0; b < r.count && n < 16; b++) { // presents: let go one after the other, tumbling down to their places
        const hit = r.delay + b * r.step, let_ = r.delay - FALL + b * r.gap / SPEED
        if (r.t < let_ || r.t >= hit) continue
        const T = hit - let_, left = hit - r.t, u = T - left, gr = 16
        p.copy(r.start).addScaledVector(r.dir, b * r.gap); sleighAt(r, let_, v); const vh = ((p.x - v.x) * r.dir.x + (p.z - v.z) * r.dir.z) / T, vy = (v.y + 0.8 - p.y - 0.5 * gr * T * T) / T
        p.addScaledVector(r.dir, -vh * left).addScaledVector(r.side, left / T).setY(v.y + 0.8 - vy * u - 0.5 * gr * u * u)
        q.setFromAxisAngle(axis.set(Math.sin(b * 2.4), 0.5, Math.cos(b * 1.7)).normalize(), u * (4.5 + b % 3) + b); gifts.setMatrixAt(n++, m.compose(p, q, size.setScalar(1.15 + (b * 0.37 % 1) * 0.5)))
        lamp(p.x, p.y, p.z, 2.6, 0.55, 0.32, 0.12); if (Math.random() < dt * 60) twinkle(p.x + rnd(-0.5, 0.5), p.y + rnd(-0.3, 0.6), p.z + rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-1, 1), rnd(-0.5, 0.5), rnd(0.3, 0.8), rnd(0.2, 0.4), 7, 4.4, 1.6)
      }
    }
    for (let i = shells.length; i--;) { // a glass bauble as big as a barrel, from the ship out at sea
      const s = shells[i]; s.t += dt; const left = s.delay - s.t
      if (left <= 0) { shells.splice(i, 1); continue }
      if (left > 1.05 || b0 >= 6) continue
      w.copy(s.from).multiplyScalar(52).setY(58 + left * 6); p.copy(s.to).addScaledVector(w, left); w.normalize()
      q.setFromAxisAngle(axis.set(s.from.z, 0.25, -s.from.x).normalize(), s.t * 6 + s.hue); glass.setColorAt(b0, color.set(GLASS[s.hue])); glass.instanceColor.needsUpdate = true; glass.setMatrixAt(b0++, m.compose(p, q, size.setScalar(1.25)))
      color.set(GLASS[s.hue]); lamp(p.x, p.y, p.z, 4.2, 0.35 + color.r * 1.6, 0.25 + color.g * 1.6, 0.15 + color.b * 1.6)
      let o = P.add(GLOW, GLYPH.tracer, p.x + w.x * 5, p.y + w.y * 5, p.z + w.z * 5, 0, 0, 0, 1e-4, 1.2, 1.2); D[o + F.fadeOut] = 0; D[o + F.mode] = ALONG; D[o + F.ax] = -w.x * 9; D[o + F.ay] = -w.y * 9; D[o + F.az] = -w.z * 9; D[o + F.r] = 1.5 + color.r * 3; D[o + F.g] = 1.1 + color.g * 3; D[o + F.b] = 0.8 + color.b * 3; D[o + F.a] = 0.55
      for (let k = 0; k < 3; k++) { const f = Math.random() * dt * 80; twinkle(p.x + w.x * f + rnd(-0.6, 0.6), p.y + w.y * f + rnd(-0.6, 0.6), p.z + w.z * f + rnd(-0.6, 0.6), w.x * 4, w.y * 4, w.z * 4, rnd(0.4, 1.3), rnd(0.18, 0.45), 6, 4.6, 2.6) }
      if (Math.random() < 0.6) { o = P.add(VOLUME, TILE.dust + (Math.random() * TILE.dustN | 0), p.x, p.y, p.z, 0, 0, 0, rnd(0.7, 1.2), 0.5, 1.5); D[o + F.r] = 0.86; D[o + F.g] = 0.9; D[o + F.b] = 0.96; D[o + F.a] = 0.3; D[o + F.rot] = rnd(0, 6.28); D[o + F.erode] = 0.8; D[o + F.wind] = 1; D[o + F.fadeOut] = 1.3 }
    }
    // Guiding Star: it rises from the big tree while a team can see its enemies. Gold and white for us, red for them.
    const top = ctx.world.star, until = ctx.match?.uavUntil, mine = ctx.player?.actor.team
    if (top && until) for (const team_ in star) {
      const on = until[team_] > ctx.time.now, a = star[team_] = THREE.MathUtils.clamp(star[team_] + (on ? dt / 1.6 : -dt / 1.2), 0, 1); if (a <= 0) continue
      const k = a * a * (3 - 2 * a), us = team_ === mine, x = top.x + (us ? 0 : 7), y = top.y + 1 + k * (us ? 9 : 6), z = top.z, beat = 1 + 0.14 * Math.sin(ctx.time.now * 3.1), R = us ? 5 : 6, G = us ? 3.6 : 0.55, B = us ? 1.9 : 0.35
      let o = P.add(GLOW, GLYPH.glint, x, y, z, 0, 0, 0, 1e-4, 9 * k * beat, 9 * k * beat); D[o + F.fadeOut] = 0; D[o + F.r] = R; D[o + F.g] = G; D[o + F.b] = B
      o = P.add(GLOW, GLYPH.glint, x, y, z, 0, 0, 0, 1e-4, 5 * k, 5 * k); D[o + F.fadeOut] = 0; D[o + F.rot] = 0.785; D[o + F.r] = R; D[o + F.g] = G; D[o + F.b] = B
      lamp(x, y, z, 11 * k * beat, R * 0.5, G * 0.5, B * 0.5)
      o = P.add(GLOW, GLYPH.tracer, x, (y + top.y) / 2, z, 0, 0, 0, 1e-4, 0.55, 0.55); D[o + F.fadeOut] = 0; D[o + F.mode] = ALONG; D[o + F.ay] = (y - top.y) / 2; D[o + F.r] = R * 0.4; D[o + F.g] = G * 0.4; D[o + F.b] = B * 0.4; D[o + F.a] = 0.6
      if (Math.random() < dt * 26) twinkle(x + rnd(-1, 1), y + rnd(-1, 1), z + rnd(-1, 1), rnd(-1, 1), rnd(-2, 0), rnd(-1, 1), rnd(1, 2.4), rnd(0.2, 0.5), R, G, B)
    }
    if (team) { if (!show) team.group.scale.setScalar(1e-4); team.group.visible = show || !drawn }
    for (const [mesh, c] of [[gifts, n], [glass, b0]]) {
      const u = mesh.userData; if (c || u.n) { for (let i = c; i < u.n; i++) mesh.setMatrixAt(i, zero); u.n = c; mesh.instanceMatrix.needsUpdate = true }
      if (c) mesh.count = c // only those that fly are drawn
      mesh.visible = c > 0 || !u.drawn
    }
  }
  return { incoming, update, clear() { runs.length = shells.length = 0; star.blue = star.red = 0 }, get sleigh() { return team } }
}
