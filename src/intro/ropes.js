import * as THREE from 'three'

// Reins, harness lines, parachute lines: one instanced draw of thin round bars, laid out anew every frame.
const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), m = new THREE.Matrix4(), mid = new THREE.Vector3(), col = new THREE.Color()
/** Straps and cords with a surface of their own: grain, a rubbed middle, dark edges and two rows of stitches (flat ones), or twisted strands (round ones). */
export function strapMaterial(twist = 0) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.72 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRope, vCell;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 ropeSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vRope = position * ropeSize; vCell = vec3(position.x, ropeSize.z, position.z);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRope, vCell; float rh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rh(i), rh(i + vec2(1,0)), f.x), mix(rh(i + vec2(0,1)), rh(i + 1.), f.x), f.y); } float ropeR;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float g1 = rn(vRope.yz * 38.), g2 = rn(vRope.yz * 260. + 9.), across = abs(vCell.z); ropeR = .62 + g1 * .2;
      ${twist ? 'float tw = sin(vRope.y * 520. + atan(vCell.x, vCell.z) * 3.); diffuseColor.rgb *= (.62 + .45 * smoothstep(-.7, .6, tw)) * (.8 + .4 * g2); ropeR = .9;' : `diffuseColor.rgb *= .55 + .75 * g1 * (.6 + .6 * g2); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .19, .10), .35 * smoothstep(.55, .85, g1)); diffuseColor.rgb *= 1. - .55 * smoothstep(.80, 1., across);
      float st = smoothstep(.0022 / vCell.y, .0010 / vCell.y, abs(across - .68)) * step(.30, fract(vRope.y * 95.)) * step(.009, vCell.y) * smoothstep(.6, .15, fwidth(vRope.y * 95.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .42, .25), st); ropeR = mix(ropeR, .85, st);`}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = ropeR;')
  }
  m.customProgramCacheKey = () => 'film-strap' + twist; return m
}
export class Ropes {
  constructor(max = 256, material, sides = 5) {
    const g = new THREE.CylinderGeometry(1, 1, 1, sides, 1, true)
    this.mesh = new THREE.InstancedMesh(g, material || new THREE.MeshStandardMaterial({ roughness: 0.75 }), max); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.name = 'ropes'
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.max = max; this.n = 0; for (let i = 0; i < max; i++) this.mesh.setColorAt(i, col.set(0x6e1015))
  }
  begin() { this.n = 0 }
  bar(p, r, w, c, thick = 1) {
    if (this.n >= this.max) return
    d.subVectors(r, p); const l = d.length(); if (l < 1e-5) return
    m.compose(mid.addVectors(p, r).multiplyScalar(0.5), q.setFromUnitVectors(Y, d.divideScalar(l)), s.set(w * thick, l * 1.02, w)); this.mesh.setMatrixAt(this.n, m); this.mesh.setColorAt(this.n++, col.set(c))
  }
  /** A hanging line from p to r. thick: 1 a round cord, 0.25 a flat strap. sag in metres, sway sideways in metres. */
  line(p, r, { sag = 0, n = 6, w = 0.012, color = 0x6e1015, sway = 0, thick = 1 } = {}) {
    a.copy(p)
    for (let i = 1; i <= n; i++) { const t = i / n, k = 4 * t * (1 - t); b.lerpVectors(p, r, t); b.y -= sag * k; b.x += sway * k; this.bar(a, b, w, color, thick); a.copy(b) }
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true }
  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose() }
}
