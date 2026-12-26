import * as THREE from 'three'
import { through } from '../match/sight.js'

// The light in a sniper's scope (actor.glint 0..1, set by src/ai/scout.js): the warning before the shot. A small cold star on the front glass, seen by those
// it points at and hardly by anybody else. It never gets smaller than a few pixels, or it would warn nobody at 60 m. One draw call for all, none while no scope shines.
const MOST = 4, WIDE = Math.cos(0.75), STRAIGHT = Math.cos(0.05)
const VERT = `attribute vec4 aAt; attribute vec2 aHow; varying vec2 vP; varying vec2 vHow;
  void main(){ vP = position.xy * 2.; vHow = aHow; vec4 e = viewMatrix * vec4(aAt.xyz, 1.); e.xyz *= 1. - .25 / max(.6, length(e.xyz)); e.xy += position.xy * aAt.w; gl_Position = projectionMatrix * e; }`
const FRAG = `varying vec2 vP; varying vec2 vHow;
  void main(){ float r = length(vP), a = vHow.y, c = cos(a), s = sin(a); vec2 q = abs(mat2(c, -s, s, c) * vP), d = abs(mat2(.7071, -.7071, .7071, .7071) * mat2(c, -s, s, c) * vP); float edge = smoothstep(1., .55, r);
    float star = exp(-q.x * 5.) * exp(-q.y * 60.) + exp(-q.y * 5.) * exp(-q.x * 60.) + .35 * (exp(-d.x * 11.) * exp(-d.y * 70.) + exp(-d.y * 11.) * exp(-d.x * 70.));
    vec3 col = vec3(.80, .92, 1.15) * (star * 5. + exp(-r * r * 220.) * 9. + exp(-r * r * 14.) * .22); gl_FragColor = vec4(col * edge * vHow.x, 0.); }`

/** The middle of the front glass of a gun's scope, in the gun's own space (gunSpec), or null. */
function glass(spec) {
  if (spec.glass !== undefined) return spec.glass
  let z = 0; const v = new THREE.Vector3(); for (const m of spec.meshes) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (Math.abs(v.y - spec.sight) < 0.03 && Math.abs(v.x) < 0.03 && v.y > spec.sight + 0.008) z = Math.min(z, v.z) } }
  return (spec.glass = z < 0 ? new THREE.Vector3(0, spec.sight, z - 0.004) : null)
}
export function createGlints(ctx, root) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), how = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2); at.setUsage(THREE.DynamicDrawUsage); how.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAt', at); g.setAttribute('aHow', how)
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false }))
  mesh.frustumCulled = false; mesh.visible = false; mesh.name = 'scope glints'; mesh.renderOrder = 6; root.add(mesh)
  const p = new THREE.Vector3(), f = new THREE.Vector3(), c = new THREE.Vector3()
  return {
    mesh,
    /** Once a frame, after the bodies are posed. */
    update(live, cam, now) {
      let n = 0
      for (const rec of live.values()) {
        const a = rec.actor, b = rec.body; if (!(a.glint > 0.02) || !a.alive || !b || n === MOST) continue
        const at0 = glass(b.spec); if (!at0) continue
        p.copy(at0).applyQuaternion(b.gun.quaternion).add(b.gun.position); f.set(0, 0, -1).applyQuaternion(b.gun.quaternion); c.setFromMatrixPosition(cam.matrixWorld).sub(p); const d = c.length(), look = f.dot(c) / d, storm = ctx.weather?.storm || 0
        const seen = THREE.MathUtils.smoothstep(look, WIDE, STRAIGHT), k = a.glint * a.glint * (0.12 * +(look > 0.3) + 0.88 * seen) * (0.80 + 0.20 * Math.sin(now * 23 + rec.id * 2) * Math.sin(now * 9.1)) * (storm > 0.002 ? through(storm, cam.position, p) : 1); if (k < 0.01) continue
        const px = 2 * d * Math.tan(cam.fov * Math.PI / 360) / 900 // metres one line of the picture covers there
        at.setXYZW(n, p.x, p.y, p.z, Math.max(0.45, 78 * px) * (0.45 + 0.55 * k)); how.setXY(n, k, 0.12 + now * 0.35 + rec.id); n++
      }
      mesh.visible = n > 0; g.instanceCount = n; if (n) at.needsUpdate = how.needsUpdate = true
    },
  }
}
