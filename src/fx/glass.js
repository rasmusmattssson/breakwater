import * as THREE from 'three'
import { F, GLOW } from './particles.js'
import { GLYPH } from './atlas.js'
import { createSolids } from './debris.js'

// What flies when a pane breaks ('glass:break'): shards from all over the pane, pushed along with whatever broke it and falling to the ground,
// where the big ones break again; powder and glints. What stays in the frame is drawn by src/world/glass.js. One draw call while shards fly or lie.
const rnd = (a, b) => a + Math.random() * (b - a)
const POWDER = [0.78, 0.86, 0.88], PALE = [0xbfdcd8, 0xd6e8e6, 0x9fc4c0].map((c) => new THREE.Color(c)), MAX = 340

/** A flat splinter: five corners, none of its sides alike. */
function shardGeometry() {
  const at = [[-0.5, 0.16], [-0.12, -0.42], [0.34, -0.5], [0.5, 0.1], [0.02, 0.5]], g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([x, z]) => [x, 0, z]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap(([x, z]) => [x * 0.3, 1, z * 0.3]), 3)); g.setIndex([0, 4, 3, 0, 3, 2, 0, 2, 1]); return g
}

export function createGlassFx(ctx, P, I, sunAt) {
  const D = P.data, mat = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0, envMapIntensity: 2.4, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false })
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * .05;') } // never quite black at night
  mat.customProgramCacheKey = () => 'fx-glass'
  const shards = createSolids(ctx, { scene: ctx.scene, geometry: shardGeometry(), material: mat, max: MAX, name: 'fx-glass', shadow: true })
  const U = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), q = new THREE.Vector3(), h = new THREE.Vector3(), way = new THREE.Vector3(), floors = [0, 0]
  let frame = -1, spent = 0

  function glint(x, y, z, vx, vy, vz, life, size, sun) { const o = P.add(GLOW, GLYPH.glint, x, y, z, vx, vy, vz, life, size, size * 0.4); D[o + F.r] = 2.6 * sun + 0.9; D[o + F.g] = 2.6 * sun + 1.05; D[o + F.b] = 2.4 * sun + 1.2; D[o + F.grav] = -11; D[o + F.spin] = 9; D[o + F.soft] = 0.02 }
  /** A shard comes down: a big one breaks into smaller ones. */
  function land(it, speed) {
    if (speed < 2.2 || it.s.x < 0.05) return
    it.s.x *= 0.62; it.s.z *= 0.62
    for (let i = 0; i < 2; i++) { const s = it.s.x * rnd(0.3, 0.7), a = rnd(0, 6.28), k = rnd(0.6, 2); shards.add(it.p.x, it.p.y + 0.02, it.p.z, Math.cos(a) * k, rnd(0.5, 1.6), Math.sin(a) * k, s, 0.004, s * rnd(0.6, 1.6), PALE[i], it.life - it.age, it.floor).tag = 2 }
    glint(it.p.x, it.p.y + 0.03, it.p.z, rnd(-0.6, 0.6), rnd(0.6, 1.8), rnd(-0.6, 0.6), 0.3, 0.05, 0.2)
  }
  function burst({ pane: c, point, dir, force = 1 }) {
    if (ctx.time.frame !== frame) { frame = ctx.time.frame; spent = 0 }
    const dist = point.distanceTo(ctx.camera.position); if (dist > 90) return
    const s = [c.half.x, c.half.y, c.half.z], thin = s.indexOf(Math.min(...s)), a = (thin + 1) % 3, b = (thin + 2) % 3
    U.set(0, 0, 0).setComponent(a, 1).applyQuaternion(c.quat); V.set(0, 0, 0).setComponent(b, 1).applyQuaternion(c.quat); N.set(0, 0, 0).setComponent(thin, 1).applyQuaternion(c.quat)
    const side = N.dot(dir) < 0 ? -1 : 1, sun = sunAt(point, N); way.copy(dir)
    // the ground on both sides, where most of it comes down
    for (const k of [0, 1]) { const m = (k ? -0.5 : 0.8) * side, g = ctx.physics.groundAt(c.center.x + N.x * m, c.center.z + N.z * m, c.center.y - 0.1, 30); floors[k] = g ? g.y : -1e4 }
    const n = Math.round(Math.min(60, Math.max(18, 4 * s[a] * s[b] * 96)) * (dist > 45 ? 0.2 : dist > 22 ? 0.5 : 1) * (spent > 130 ? 0.35 : 1)); spent += n
    for (let i = 0; i < n; i++) {
      const u = rnd(-0.94, 0.94) * s[a], w = rnd(-0.94, 0.94) * s[b]; q.copy(c.center).addScaledVector(U, u).addScaledVector(V, w)
      h.copy(q).sub(point); const r = h.length(), back = Math.random() < 0.2, push = force * rnd(1.4, 5.2) / (1 + r * 3.2) * (back ? -0.35 : 1), z = rnd(0.022, 0.06) * (Math.random() < 0.3 ? 2.4 : 1)
      h.multiplyScalar(rnd(0.6, 2.2) * force / (0.3 + r)) // outwards from the hole
      const it = shards.add(q.x, q.y, q.z, way.x * push + h.x + rnd(-0.35, 0.35), way.y * push * 0.6 + h.y * 0.5 + rnd(-0.6, 0.5), way.z * push + h.z + rnd(-0.35, 0.35), z, 0.004, z * rnd(0.7, 2.1), PALE[i % 3], rnd(9, 16), floors[back ? 1 : 0])
      it.tag = 2; it.bounce = 0.22; it.drag = 0.4; it.onHit = land; it.w.multiplyScalar(0.5)
    }
    // powder at the hole and glints all over
    I.basis(way); const x = point.x, y = point.y, z = point.z
    for (let i = 0; i < (dist > 30 ? 1 : 3); i++) I.puff(x, y, z, { along: rnd(0.8, 2.6) * force, side: 0.6, s0: 0.06, s1: rnd(0.35, 0.6), life: rnd(0.4, 0.8), a: 0.32, c: POWDER, sun, grav: -1.2 })
    for (let i = 0, m = Math.round(n * 0.45); i < m; i++) { q.copy(c.center).addScaledVector(U, rnd(-1, 1) * s[a]).addScaledVector(V, rnd(-1, 1) * s[b]); glint(q.x, q.y, q.z, way.x * rnd(0.2, 3) * force + rnd(-0.7, 0.7), rnd(-1, 1), way.z * rnd(0.2, 3) * force + rnd(-0.7, 0.7), rnd(0.25, 0.75), rnd(0.03, 0.075), sun) }
  }
  function clear() { for (const it of shards.items) if (it.live) it.age = it.life }
  return { burst, clear, update: (dt) => shards.update(dt), get live() { return shards.live } }
}
