import * as THREE from 'three'
import { OTHER_WEAPONS } from '../shared/weaponData.js'
import { buildGrenade } from './props.js'

const V3 = THREE.Vector3, R = 0.045, G = 14, STEP = 1 / 60
const dir = new V3(), n = new V3(), tmp = new V3(), keep = new V3()

/** Thrown frags: one fixed-step integrator serves both the flying grenades and the arc preview, so the arc never lies. */
export function createGrenades(ctx) {
  const { events, scene } = ctx, live = [], pool = []

  /** Advances { position, velocity, rest } by STEP. Returns the impact speed when it bounced, else 0. */
  function advance(g) {
    if (g.rest) return 0
    g.velocity.y -= G * STEP
    let left = STEP, hitSpeed = 0
    for (let i = 0; i < 3 && left > 1e-5; i++) {
      const sp = g.velocity.length(); if (sp < 1e-4) break
      dir.copy(g.velocity).divideScalar(sp)
      const h = ctx.physics.raycast(g.position, dir, sp * left + R * 1.5, 'blocksThrow')
      const gap = h ? Math.max(0, h.distance - R / Math.max(0.3, -dir.dot(h.normal))) : Infinity
      if (!h || gap >= sp * left) { g.position.addScaledVector(g.velocity, left); break }
      g.position.addScaledVector(dir, gap); left -= gap / sp
      n.copy(h.normal); const vn = g.velocity.dot(n)
      if (vn >= 0) break
      const soft = h.surface === 'dirt' || h.surface === 'sandbag' ? 0.7 : 1
      hitSpeed = Math.max(hitSpeed, -vn); g.surface = h.surface; g.normal.copy(n)
      g.velocity.addScaledVector(n, -vn * (1 + (-vn > 0.9 ? 0.42 * soft : 0)))
      tmp.copy(n).multiplyScalar(g.velocity.dot(n)); g.velocity.sub(tmp).multiplyScalar(-vn > 0.9 ? 0.74 : 1 - 2.6 * STEP).add(tmp)
      if (n.y > 0.75 && -vn < 0.9 && g.velocity.lengthSq() < 0.03) { g.rest = true; g.velocity.set(0, 0, 0); break }
    }
    // squeezed out of a corner: accept only small, sensible pushes, never one that goes down through a floor
    keep.copy(g.position); if (ctx.physics.resolveSphere(g.position, R * 0.8, null) && (g.position.y < keep.y - 0.02 || g.position.distanceToSquared(keep) > 0.04)) { g.position.copy(keep); g.velocity.multiplyScalar(0.5) }
    return hitSpeed
  }

  /** Throws a live frag into the world. fuse: seconds left (cooking shortens it). */
  function throwGrenade({ owner, origin, velocity, fuse = OTHER_WEAPONS.frag.fuse }) {
    const g = pool.pop() || { position: new V3(), velocity: new V3(), normal: new V3(), spin: new V3(), mesh: buildGrenade(), acc: 0 }
    // a hand pushed through a wall must not put the grenade behind it
    if (owner && owner.position.distanceTo(origin) < 4) { owner.eye(tmp); dir.copy(origin).sub(tmp); const d = dir.length(); if (d > 0.01) { const h = ctx.physics.raycast(tmp, dir.divideScalar(d), d + R, 'blocksThrow'); if (h) origin = tmp.addScaledVector(dir, Math.max(0, h.distance - R * 1.5)).clone() } }
    g.owner = owner; g.position.copy(origin); g.velocity.copy(velocity); g.fuse = fuse; g.rest = false; g.acc = 0; g.last = -1; g.done = false
    g.spin.set(6 + Math.random() * 6, Math.random() * 6 - 3, Math.random() * 8 - 4)
    g.mesh.children[2].visible = false; g.mesh.quaternion.random(); g.mesh.position.copy(origin); scene.add(g.mesh); live.push(g)
    events.emit('grenade:throw', { actor: owner, position: origin.clone(), velocity: velocity.clone() })
    return g
  }
  function drop(i) { const g = live[i]; scene.remove(g.mesh); live.splice(i, 1); pool.push(g) }
  function clear() { while (live.length) drop(live.length - 1) }

  function update(dt) {
    for (let i = live.length; i--;) {
      const g = live[i]; if (!g) continue
      g.fuse -= dt; g.acc += dt
      while (g.acc >= STEP) {
        g.acc -= STEP
        // bodies stop a grenade dead
        const sp = g.velocity.length()
        if (sp > 3) { dir.copy(g.velocity).divideScalar(sp); ctx.combat.breakGlassAlong(g.position, tmp.copy(g.position).addScaledVector(dir, sp * STEP + R * 1.6), { shooter: g.owner, weaponId: 'frag' }); const hit = ctx.combat.raycastActors(g.position, dir, sp * STEP + 0.05, g.owner); if (hit) g.velocity.multiplyScalar(-0.18) }
        const s = advance(g)
        if (s > 1 && ctx.time.now - g.last > 0.06) { g.last = ctx.time.now; events.emit('grenade:bounce', { position: g.position.clone(), speed: s, surface: g.surface }); g.spin.multiplyScalar(-0.6).addScalar(Math.random() * 3) }
      }
      const slow = g.rest ? 0 : Math.min(1, g.velocity.length() / 4)
      g.mesh.position.copy(g.position).addScaledVector(g.velocity, g.acc); g.mesh.rotateX(g.spin.x * slow * dt); g.mesh.rotateZ(g.spin.z * slow * dt)
      if (g.fuse <= 0) { const p = g.position.clone(), owner = g.owner; drop(i); ctx.combat.explode({ position: p, attacker: owner, weaponId: 'frag' }) }
    }
  }

  // --- arc preview: a dashed ribbon and a ring where it first lands
  const N = 96, pos = new Float32Array(N * 6), along = new Float32Array(N * 2), idx = []
  for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('along', new THREE.BufferAttribute(along, 1).setUsage(THREE.DynamicDrawUsage)); geo.setIndex(idx)
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, heat: { value: 0 }, end: { value: 1 } },
    vertexShader: 'attribute float along; varying float a; void main(){ a = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float a; uniform float t, heat, end; void main(){ float d = smoothstep(.32, .38, abs(fract(a * 1.7 - t * 1.6) - .5)); float k = smoothstep(.4, 2.2, a) * (1. - smoothstep(end - .1, end + .1, a) * .65); if (k * d < .01) discard; gl_FragColor = vec4(mix(vec3(1.7, 1.8, 1.6), vec3(2.4, .4, .12), heat), k * d * .95); }',
  })
  const arc = new THREE.Mesh(geo, mat), ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.225, 36), new THREE.MeshBasicMaterial({ color: 0xe9ede6, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }))
  arc.frustumCulled = false; arc.visible = ring.visible = false; scene.add(arc, ring)
  const sim = { position: new V3(), velocity: new V3(), normal: new V3(), rest: false }, prev = new V3(), side = new V3(), view = new V3()
  /** Shows where a throw from here would go. heat 0..1 turns it red as the fuse burns down. */
  function preview(origin, velocity, heat) {
    sim.position.copy(origin); sim.velocity.copy(velocity); sim.rest = false; prev.copy(origin)
    let len = 0, landed = 0, k = 0, end = 99
    for (let i = 0; i < N; i++) {
      const p = sim.position; len += p.distanceTo(prev); view.copy(p).sub(ctx.camera.position); side.copy(sim.velocity).cross(view).normalize().multiplyScalar(0.008 + view.length() * 0.0036); prev.copy(p)
      if (sim.rest && i) { side.set(0, 0, 0) }
      pos[k] = p.x + side.x; pos[k + 1] = p.y + side.y; pos[k + 2] = p.z + side.z; pos[k + 3] = p.x - side.x; pos[k + 4] = p.y - side.y; pos[k + 5] = p.z - side.z; k += 6; along[i * 2] = along[i * 2 + 1] = len
      if (landed < 2) { if (advance(sim) > 1 && ++landed === 1) { end = len; ring.position.copy(sim.position).addScaledVector(sim.normal, 0.012 - R); ring.quaternion.setFromUnitVectors(FWD, sim.normal) } } else sim.velocity.set(0, 0, 0)
    }
    geo.attributes.position.needsUpdate = geo.attributes.along.needsUpdate = true
    mat.uniforms.t.value = ctx.time.now; mat.uniforms.heat.value = heat; mat.uniforms.end.value = end; arc.visible = true; ring.visible = landed > 0; ring.material.color.setRGB(0.91, 0.93 - heat * 0.6, 0.9 - heat * 0.75)
  }
  const FWD = new V3(0, 0, 1)
  return { live, gravity: G, throwGrenade, update, clear, preview, hidePreview() { arc.visible = ring.visible = false }, advance }
}
