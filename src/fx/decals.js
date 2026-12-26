import * as THREE from 'three'

// Bullet holes and scorch marks: lit, shadowed quads that hug the surface. One instanced draw.
export function createDecals(ctx, atlas, { holes = 180, scorches = 20 } = {}) {
  const max = holes + scorches
  const geo = new THREE.PlaneGeometry(1, 1), info = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2)
  geo.setAttribute('aInfo', info); info.setUsage(THREE.DynamicDrawUsage)
  const mat = new THREE.MeshStandardMaterial({ map: atlas.decalColor, normalMap: atlas.decalNormal, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 1, metalness: 1 })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aInfo; varying float vFade; varying vec2 vRaw;')
      .replace('#include <uv_vertex>', 'vFade = aInfo.y; vRaw = uv; vec2 dUv = (vec2(mod(aInfo.x, 4.), floor(aInfo.x / 4.)) + clamp(uv, .01, .99)) / 4.; vMapUv = dUv; vNormalMapUv = dUv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; varying vec2 vRaw;')
      .replace('#include <map_fragment>', 'vec4 dc = texture2D(map, vMapUv); diffuseColor.rgb *= dc.rgb * dc.rgb; diffuseColor.a *= dc.a * vFade; if (diffuseColor.a < .004) discard; vec4 dn = texture2D(normalMap, vNormalMapUv);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dn.z;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = dn.w;')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(dn.xy * 2. - 1., 0.); mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);')
  }
  const mesh = new THREE.InstancedMesh(geo, mat, max)
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 5; mesh.name = 'fx-decals'
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const zero = new THREE.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero)
  ctx.scene.add(mesh)
  const fade = new Float32Array(max), target = new Float32Array(max), born = new Float32Array(max).fill(-1e3), base = new Float32Array(max)
  let hole = 0, scorch = 0, used = 0
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), m = new THREE.Matrix4()
  /** big: scorch marks use their own ring of slots. along: optional direction for the grain of the mark. */
  function add(tile, point, normal, size, { big = false, alpha = 1, along = null, stretch = 1 } = {}) {
    let i
    if (big) { i = holes + scorch; scorch = (scorch + 1) % scorches; target[holes + (scorch + 2) % scorches] = 0 }
    else { i = hole; hole = (hole + 1) % holes; target[(hole + 12) % holes] = 0 }            // the next ones to be reused fade out first
    z.copy(normal).normalize()
    if (along) x.copy(along).addScaledVector(z, -along.dot(z)); else x.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(z)
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0).cross(z)
    if (x.lengthSq() < 1e-6) x.set(0, 0, 1)
    x.normalize(); y.crossVectors(z, x)
    m.makeBasis(x.multiplyScalar(size * stretch), y.multiplyScalar(size), z).setPosition(point.x + normal.x * 0.004, point.y + normal.y * 0.004, point.z + normal.z * 0.004)
    mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true
    info.setXY(i, tile, alpha); info.needsUpdate = true
    fade[i] = target[i] = 1; base[i] = alpha; born[i] = ctx.time.now; used = Math.min(max, used + 1)
  }
  function update(dt) {
    let dirty = false
    for (let i = 0; i < max; i++) {
      if (fade[i] <= 0) continue
      if (target[i] > 0 && ctx.time.now - born[i] > (i < holes ? 45 : 75)) target[i] = 0
      if (target[i] < fade[i]) { fade[i] = Math.max(0, fade[i] - dt * 0.8); info.setY(i, fade[i] * base[i]); dirty = true; if (fade[i] === 0) { mesh.setMatrixAt(i, zero); mesh.instanceMatrix.needsUpdate = true } }
    }
    if (dirty) info.needsUpdate = true
  }
  return { add, update, mesh, get live() { let n = 0; for (let i = 0; i < max; i++) if (fade[i] > 0) n++; return n } }
}
