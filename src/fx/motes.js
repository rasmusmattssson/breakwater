import * as THREE from 'three'

// Dust drifting in the sunlight around the camera. A few motes per frame are tested against the sun, so they only shine where it reaches.
export function createMotes(ctx, sky, count = 260) {
  const R = 7, pos = new Float32Array(count * 3), vel = new Float32Array(count * 3), info = new Float32Array(count * 2), goal = new Float32Array(count)
  const geo = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(pos, 3), ia = new THREE.BufferAttribute(info, 2)
  pa.setUsage(THREE.DynamicDrawUsage); ia.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', pa); geo.setAttribute('aInfo', ia)
  const u = { col: { value: sky.sun }, px: { value: 900 }, dir: { value: sky.dir } }
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec2 aInfo; uniform float px; uniform vec3 dir; varying float vA; varying float vBig;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z; float s = aInfo.y * px / max(d, .1); vBig = clamp((s - 5.) / 12., 0., 1.); gl_PointSize = clamp(s, 1.6, 22.);
        float f = max(0., dot(normalize(position - cameraPosition), dir)); vA = aInfo.x * smoothstep(${R.toFixed(1)}, 3.5, d) * smoothstep(.25, .8, d) * min(1., s / 1.6) * (.16 + 1.1 * pow(f, 5.)); }`,
    fragmentShader: /* glsl */`uniform vec3 col; varying float vA; varying float vBig; void main(){ float r = length(gl_PointCoord * 2. - 1.); float a = mix(smoothstep(1., .1, r), smoothstep(1., .75, r) * .3, vBig); gl_FragColor = vec4(col * a * vA, 1.); }`,
  })
  const mesh = new THREE.Points(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 60; mesh.name = 'fx-motes'; ctx.scene.add(mesh)
  for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = (Math.random() - 0.5) * 2 * R; vel[i * 3 + k] = (Math.random() - 0.5) * 0.09 } info[i * 2 + 1] = 0.0022 + Math.random() ** 3 * 0.0075 }
  let turn = 0
  const o = new THREE.Vector3()
  return {
    mesh,
    update(dt) {
      const c = ctx.camera.position, t = ctx.time.now
      u.px.value = ctx.renderer.domElement.height * ctx.camera.projectionMatrix.elements[5] * 0.5
      for (let i = 0; i < count; i++) {
        const j = i * 3
        pos[j] += (vel[j] + sky.wind.x * 0.14 + Math.sin(t * 0.5 + i) * 0.05) * dt; pos[j + 1] += (vel[j + 1] + Math.sin(t * 0.37 + i * 1.7) * 0.05) * dt; pos[j + 2] += (vel[j + 2] + sky.wind.z * 0.14 + Math.cos(t * 0.43 + i) * 0.05) * dt
        for (let k = 0; k < 3; k++) { const d = pos[j + k] - (k === 0 ? c.x : k === 1 ? c.y : c.z); if (d > R || d < -R) { pos[j + k] -= Math.sign(d) * 2 * R * Math.ceil((Math.abs(d) - R) / (2 * R)); info[i * 2] = 0; goal[i] = 0 } }
        info[i * 2] += (goal[i] - info[i * 2]) * Math.min(1, dt * 4)
      }
      for (let n = 0; n < 5; n++) { const i = turn = (turn + 1) % count; o.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); goal[i] = ctx.physics.raycast(o, sky.dir, 70, 'blocksSight') ? 0 : 1 }
      pa.needsUpdate = ia.needsUpdate = true
    },
  }
}
