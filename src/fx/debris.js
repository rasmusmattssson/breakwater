import * as THREE from 'three'

// Small solid things that fly, bounce and come to rest: chips, splinters, glass, clods, casings.
// Each knows the height of the ground under it, so a bounce costs nothing.
export function createSolids(ctx, { scene, geometry, material, max, name, shadow = false }) {
  const mesh = new THREE.InstancedMesh(geometry, material, max)
  mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = shadow
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
  // tag 1: flutters down and stays where it lands; tag 2: bounces, then lies flat
  const items = Array.from({ length: max }, () => ({ live: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), floor: 0, life: 0, age: 0, r: 0.01, rest: false, bounce: 0.35, drag: 0, hits: 0, onHit: null, tag: 0 }))
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(), dq = new THREE.Quaternion(), sc = new THREE.Vector3()
  for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero)
  scene.add(mesh)
  let next = 0, live = 0, drawn = false; mesh.onAfterRender = () => { drawn = true }   // drawn once with nothing in it, so the shader is ready before it is needed
  function add(x, y, z, vx, vy, vz, sx, sy, sz, color, life, floor) {
    const it = items[next], i = next; next = (next + 1) % max
    if (!it.live) live++
    it.live = true; it.rest = false; it.age = 0; it.life = life; it.floor = floor; it.hits = 0; it.onHit = null; it.bounce = 0.35; it.drag = 0.15; it.tag = 0
    it.p.set(x, y, z); it.v.set(vx, vy, vz); it.s.set(sx, sy, sz); it.r = Math.min(sx, sy, sz) * 0.5
    it.q.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
    it.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(36)
    mesh.setColorAt(i, color); mesh.instanceColor.needsUpdate = true
    return it
  }
  function update(dt, gravity = -13) {
    if (!live) { mesh.visible = !drawn; return }
    mesh.visible = true
    for (let i = 0; i < max; i++) {
      const it = items[i]
      if (!it.live) continue
      it.age += dt
      if (it.age >= it.life) { it.live = false; live--; mesh.setMatrixAt(i, zero); continue }
      if (!it.rest) {
        it.v.y += gravity * dt; const k = Math.exp(-it.drag * dt); it.v.multiplyScalar(k)
        it.p.addScaledVector(it.v, dt)
        const a = it.w.length() * dt
        if (a > 1e-5) { dq.setFromAxisAngle(sc.copy(it.w).normalize(), a); it.q.premultiply(dq) }
        if (it.p.y < it.floor + it.r) {
          it.p.y = it.floor + it.r
          const speed = -it.v.y
          if (it.onHit && it.hits < 3 && speed > 0.6) it.onHit(it, speed)
          it.hits++
          if (speed < 0.7 || it.tag === 1) { it.rest = true; it.v.set(0, 0, 0); if (it.tag > 0) { it.q.setFromAxisAngle(sc.set(0, 1, 0), Math.random() * 6.28); it.p.y = it.floor + 0.012 } else if (it.s.y > it.s.x * 1.5 || it.s.z > it.s.x * 1.5) { it.q.setFromAxisAngle(sc.set(0, 1, 0), Math.random() * 6.28); if (it.s.y > it.s.x * 1.5) it.q.multiply(dq.setFromAxisAngle(sc.set(1, 0, 0), Math.PI / 2)) } }
          else { it.v.y = speed * it.bounce; it.v.x *= 0.6; it.v.z *= 0.6; it.w.multiplyScalar(0.6).add(sc.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14)) }
        }
      }
      const f = Math.min(1, (it.life - it.age) * 2.5)                 // shrink away at the end
      mesh.setMatrixAt(i, m.compose(it.p, it.q, sc.copy(it.s).multiplyScalar(f)))
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, items, add, update, get live() { return live } }
}

/** A broken stone: unit size, flat shaded. */
export function chunkGeometry(rng) {
  const g = new THREE.IcosahedronGeometry(0.62, 0), p = g.attributes.position, seen = new Map(), v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = v.toArray().map((n) => n.toFixed(2)).join()
    if (!seen.has(k)) seen.set(k, [rng.range(0.6, 1.15), rng.range(0.6, 1.15), rng.range(0.6, 1.15)])
    const s = seen.get(k); p.setXYZ(i, v.x * s[0], v.y * s[1], v.z * s[2])
  }
  g.computeVertexNormals(); return g
}
/** Confetti and splinters of thin glass: a small bent leaf, seen from both sides. */
export function leafGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 2, 1).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getX(i)) * 0.42 - 0.1); g.computeVertexNormals(); return g
}
/** Shiny paper that never goes quite dark, so it reads at night. */
export function confettiMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.35, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * .35;') }
  m.customProgramCacheKey = () => 'fx-confetti'; return m
}
/** A spent casing, unit length along y. Vertex colour 1 marks brass, 0 marks the body (takes the instance colour). */
export function casingGeometry() {
  const prof = [[0, -0.5], [0.15, -0.5], [0.15, -0.455], [0.125, -0.44], [0.125, -0.41], [0.15, -0.39], [0.146, 0.2], [0.118, 0.29], [0.115, 0.5], [0.095, 0.5], [0.095, 0.3], [0, 0.28]]
  const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 10), p = g.attributes.position, c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) c.fill(p.getY(i) < -0.2 ? 1 : 0, i * 3, i * 3 + 3)
  g.setAttribute('aBase', new THREE.BufferAttribute(c, 3)); return g
}
export function casingMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.92, roughness: 0.3, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aBase;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, vec3(.83, .56, .2), aBase.x);')
  }
  return m
}
