import * as THREE from 'three'
import { SKY } from './glsl.js'
import { MIRROR_LAYER } from './mirror.js'
import { thin } from './blocks.js'

// Things with their own baked pictures (blender/xmas_*.py), placed many times: snowmen, nutcrackers, presents, bows.
// Close by the full shape is drawn, further away a light one; the light one also throws the shadow and stands in the puddles.

const HEAD = (world) => /* glsl */`varying vec3 vWP; varying vec4 vI; uniform sampler2D uNoise; uniform float uHaze, uFine; ${SKY(world.sun)} ${world.haze}
  vec4 gFine; vec2 gFb;`
/** Adds what every baked thing in the port shares: haze, fine marks for close by, and rough places that do not glare at a low moon. */
export function inPort(m, world, { fine = 1, per = 6, fuzz = 0, key = '', edit } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, world.shared, { uNoise: { value: world.noise }, uFine: { value: per } }, m.userData.u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec4 vI;\n#ifdef USE_INSTANCING\nattribute vec4 iLook;\n#endif').replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
      { vec4 q = vec4(transformed, 1.); vI = vec4(0.);
      #ifdef USE_INSTANCING
        q = instanceMatrix*q; vI = iLook;
      #endif
      vWP = (modelMatrix*q).xyz; }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD(world)}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\ngFine = texture2D(uNoise, vMapUv*uFine); { vec4 f2 = texture2D(uNoise, vMapUv*uFine*3.7+.31); gFb = ((gFine.rg-.5)+(f2.rg-.5)*.8)*${fine.toFixed(2)}; diffuseColor.rgb *= 1.+((gFine.a-.5)*.22+(f2.a-.5)*.16)*${fine.toFixed(2)}; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor+(gFine.b-.5)*.16*${fine.toFixed(2)}, .06, 1.);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy = mapN.xy*normalScale+gFb*.22; mapN = normalize(mapN);'))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= mix(1., .35, smoothstep(.5,.85,roughnessFactor));')
      .replace('#include <opaque_fragment>', fuzz ? `outgoingLight += diffuseColor.rgb*${fuzz.toFixed(2)}*pow(1.-saturate(dot(normal, normalize(vViewPosition))), 2.5)*(reflectedLight.indirectDiffuse*1.4+reflectedLight.directDiffuse*.8);\n#include <opaque_fragment>` : '#include <opaque_fragment>')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb, vWP, cameraPosition);')
    edit?.(s)
  }
  m.customProgramCacheKey = () => `port-${key}-${fine}-${per}-${fuzz}`; return m
}
/** A baked set { color, orm, normal } as a material. */
export const bakedMaterial = (set, world, o = {}) => inPort(new THREE.MeshStandardMaterial({ map: set.color, roughnessMap: set.orm, metalnessMap: set.orm, aoMap: set.orm, normalMap: set.normal, roughness: 1, metalness: 1, ...o.params }), world, { key: 'baked', ...o })
export const pictures = (model, name) => ({ color: model[name + 'Color'], orm: model[name + 'Orm'], normal: model[name + 'Normal'] })

/** list: [{ kind, at: Matrix4, look: [4 numbers] }]   kinds: { name: { full: geometry, lite: geometry, material, near: metres, shade: a simpler geometry for the shadow } } */
export function createThings(list, kinds) {
  const group = new THREE.Group(), view = new THREE.Frustum(), M = new THREE.Matrix4(), sets = [], none = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); group.name = 'things'
  for (const [name, k] of Object.entries(kinds)) {
    const its = list.filter((t) => t.kind === name), n = its.length; if (!n || !k.full) continue
    const make = (g0, label, mat, layer) => { // each has its own order of copies, so the per-copy values cannot be shared
      const g = new THREE.BufferGeometry(); g.index = g0.index; for (const a in g0.attributes) g.setAttribute(a, g0.attributes[a]); const look = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('iLook', look)
      const m = new THREE.InstancedMesh(g, mat, n); its.forEach((t, i) => { m.setMatrixAt(i, t.at); if (t.look) look.array.set(t.look, i * 4) }); m.computeBoundingSphere(); m.name = `${name} ${label}`; m.receiveShadow = layer === undefined; if (layer !== undefined) m.layers.set(layer); group.add(m); return m
    }
    const small = k.thin ? thin(k.lite || k.full, k.thin) : k.lite || k.full, full = make(k.full, 'near', k.material), lite = make(k.lite || k.full, 'far', k.material); if (k.shadow !== false) make(k.shade || small, 'casting shadows', none, 2).castShadow = true; const glass = k.mirror === false ? null : make(small, 'in reflections', k.material, MIRROR_LAYER)
    k.full.computeBoundingSphere(); const c = k.full.boundingSphere; sets.push({ its, full, lite, glass, shown: new Uint8Array(n).fill(9), near: k.near || 12, far: k.far || 1e9, state: new Uint8Array(n).fill(9), ball: its.map((t) => c.clone().applyMatrix4(t.at)) }); full.frustumCulled = lite.frustumCulled = false; if (glass) glass.frustumCulled = false
  }
  return {
    group, count: list.length,
    /** Sorts the copies into near, far and not in view; only touches the lists when one of them changes. */
    update(camera, north = -1e9, south = 1e9) { // only what stands between these two lines (z)
      const zoom = camera.fov / 62; camera.updateMatrixWorld(); view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (const s of sets) {
        if (s.glass) { // in the puddles and the sea a thing stands upside down below the surface: is that place in view?
          let change = false; for (let i = 0; i < s.its.length; i++) { const b = s.ball[i], y = b.center.y, r = b.radius, d = b.center.distanceTo(camera.position); b.center.y = -1 - y; b.radius = r + 1.6 + d * 0.06; const k = d < 46 && view.intersectsSphere(b) ? 1 : 0; b.center.y = y; b.radius = r; if (k !== s.shown[i]) { s.shown[i] = k; change = true } }
          if (change) { const m = s.glass; let j = 0; for (let i = 0; i < s.its.length; i++) if (s.shown[i]) { m.setMatrixAt(j, s.its[i].at); if (s.its[i].look) m.geometry.attributes.iLook.array.set(s.its[i].look, j * 4); j++ } m.count = j; m.visible = j > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iLook.needsUpdate = true }
        }
        let change = false; for (let i = 0; i < s.its.length; i++) { const b = s.ball[i], d = b.center.distanceTo(camera.position) * zoom, r = b.radius; b.radius = r + 0.3 + d * 0.06; const seen = d < s.far && b.center.z > north && b.center.z < south && view.intersectsSphere(b); b.radius = r; const k = !seen ? 2 : d < s.near * (s.state[i] === 1 ? 1.12 : 1) ? 1 : 0; if (k !== s.state[i]) { s.state[i] = k; change = true } }
        if (!change) continue; let a = 0, b = 0
        for (let i = 0; i < s.its.length; i++) { if (s.state[i] === 2) continue; const m = s.state[i] ? s.full : s.lite, j = s.state[i] ? a++ : b++; m.setMatrixAt(j, s.its[i].at); if (s.its[i].look) m.geometry.attributes.iLook.array.set(s.its[i].look, j * 4) }
        for (const [m, c] of [[s.full, a], [s.lite, b]]) { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iLook.needsUpdate = true }
      }
    },
  }
}

/** The parts of a packed .glb (blender/intro_bake.py, pack_glb) as plain geometries: { part name: geometry }. Places come in 16 bits with their size on the node. */
export function partsOf(gltf) {
  const out = {}; gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    const g = new THREE.BufferGeometry(), src = o.geometry, p = src.attributes.position, P = new Float32Array(p.count * 3), v = new THREE.Vector3(); g.index = src.index
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3)
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (const k of ['normal', 'uv', '_print']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k])
    g.computeBoundingSphere(); g.computeBoundingBox(); out[(o.parent?.isGroup && o.parent.parent?.parent ? o.parent.name : o.name).replace(/_\d+$/, '')] = g
  })
  return out
}
