// The picture pipeline as it was before "Faster pictures" (25 December). Only for comparing: tools/speed/ab.mjs and same.mjs draw old and new in the same page.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

// world -> ambient occlusion -> gun on top -> bloom -> tone map and grade
export function createPost(ctx) {
  const { renderer, viewScene, viewCamera } = ctx
  let { scene, camera } = ctx
  const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
  const main = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4 })
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
  const comp = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4 })
  const aoA = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
  const aoB = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.6, 1.0)
  const mat = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra })

  const ao = mat(/* glsl */`
    varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 invP; uniform vec2 px; uniform float projY;
    vec3 pos(vec2 uv){ vec2 q = vec2(textureSize(tDepth, 0)); uv = (floor(uv * q + .25) + .5) / q; /* the middle of a depth pixel, or flat snow gets stripes */ float d = texture2D(tDepth, uv).x; vec4 p = invP * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
    void main(){
      vec3 p = pos(vUv);
      float fade = 1. - smoothstep(28., 60., -p.z);
      if (fade <= 0.) { gl_FragColor = vec4(1., 1., 1., 1.); return; }
      vec3 r = pos(vUv + vec2(px.x, 0.)) - p, l = p - pos(vUv - vec2(px.x, 0.));
      vec3 u = pos(vUv + vec2(0., px.y)) - p, b = p - pos(vUv - vec2(0., px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
      float rad = .75, scr = clamp(rad * projY / -p.z, 3. * px.y, .18);
      float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832;
      float occ = 0.;
      for (int i = 0; i < 14; i++) {
        float f = (float(i) + .5) / 14., a = a0 + float(i) * 2.39996;
        vec2 o = vec2(cos(a) * px.x / px.y, sin(a)) * scr * f;
        vec3 v = pos(vUv + o) - p; float d2 = dot(v, v);
        occ += max(0., dot(v, n) / sqrt(d2 + 1e-5) - .12) * smoothstep(rad * rad * 1.6, 0., d2);
      }
      gl_FragColor = vec4(vec3(1. - clamp(occ / 14. * 2.6, 0., .85) * fade), 1.);
    }`, { tDepth: { value: main.depthTexture }, invP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, projY: { value: 1 } })
  const blur = mat(/* glsl */`
    varying vec2 vUv; uniform sampler2D tAO, tDepth; uniform vec2 px; uniform vec2 nf;
    float z(vec2 uv){ float d = texture2D(tDepth, uv).x; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
    void main(){ float zc = z(vUv), s = 0., w = 0.;
      for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 uv = vUv + (vec2(x, y) + .5) * px; float k = exp(-abs(z(uv) - zc) * 12. / (1. + zc * .15)); s += texture2D(tAO, uv).x * k; w += k; }
      gl_FragColor = vec4(vec3(w > 0. ? s / w : 1.), 1.); }`, { tAO: { value: aoA.texture }, tDepth: { value: main.depthTexture }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.1, 500) } })
  const combine = mat(/* glsl */`
    varying vec2 vUv; uniform sampler2D tMain, tAO; uniform float useAO;
    void main(){ vec3 c = texture2D(tMain, vUv).rgb; c *= mix(1., texture2D(tAO, vUv).x, useAO); gl_FragColor = vec4(min(c, 60.), 1.); }`,
  { tMain: { value: main.texture }, tAO: { value: aoB.texture }, useAO: { value: 1 } })
  const u = {
    t: { value: comp.texture }, time: { value: 0 }, hurt: { value: 0 }, low: { value: 0 }, flash: { value: 0 },
    warmth: { value: 1 }, vignette: { value: 0.32 }, grain: { value: 0.035 }, aspect: { value: 1.7 },
  }
  const final = mat(/* glsl */`
    varying vec2 vUv; uniform sampler2D t; uniform float time, hurt, low, flash, warmth, vignette, grain, aspect;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c * vec2(aspect / 1.6, 1.), c * vec2(aspect / 1.6, 1.));
      vec2 o = c * r2 * (.006 + hurt * .03 + flash * .02);
      vec3 col = vec3(texture2D(t, vUv + o).r, texture2D(t, vUv).g, texture2D(t, vUv - o).b);
      float l = dot(col, vec3(.2126, .7152, .0722));
      col = mix(col, col * mix(vec3(.93, .99, 1.08), vec3(1.05, 1., .93), smoothstep(.02, .7, l)), warmth);
      col = mix(col, vec3(l) * vec3(1.08, .96, .94), low * .7);
      col *= 1. - smoothstep(.08, .62, r2) * (vignette + low * .5);
      col = mix(col, vec3(l * .5 + .12, .0, .0), smoothstep(.12, .5, r2) * clamp(hurt + low * .35, 0., .85));
      col += flash * vec3(1.2, 1.12, .95);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (h(vUv * 900.) - .5) * grain;
    }`, u, { toneMapped: true })
  const quad = new FullScreenQuad(ao)
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); quad.render(renderer) }

  const post = {
    bloom, uniforms: u, aoEnabled: true, hurt: 0, flash: 0,
    /** Films another scene. Without arguments: back to the game. */
    film(s = ctx.scene, c = ctx.camera) { scene = s; camera = c },
    setSize(w, h, pr) {
      const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr))
      main.setSize(W, H); comp.setSize(W, H); aoA.setSize(W >> 1, H >> 1); aoB.setSize(W >> 1, H >> 1); bloom.setSize(W >> 1, H >> 1)
      ao.uniforms.px.value.set(2 / W, 2 / H); blur.uniforms.px.value.set(2 / W, 2 / H); u.aspect.value = W / H
    },
    render(dt) {
      const player = ctx.actors.player
      post.hurt = THREE.MathUtils.damp(post.hurt, 0, 4, dt); post.flash = THREE.MathUtils.damp(post.flash, 0, 6, dt)
      u.time.value = ctx.time.now % 10; u.hurt.value = post.hurt; u.flash.value = post.flash
      const low = player && ctx.match?.state === 'playing' ? THREE.MathUtils.clamp(1 - player.health / 55, 0, 1) : 0
      u.low.value = THREE.MathUtils.damp(u.low.value, low, 6, dt)
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera)
      if (post.aoEnabled) {
        ao.uniforms.invP.value.copy(camera.projectionMatrixInverse); ao.uniforms.projY.value = camera.projectionMatrix.elements[5] * 0.5
        blur.uniforms.nf.value.set(camera.near, camera.far)
        draw(ao, aoA); draw(blur, aoB)
      }
      combine.uniforms.useAO.value = post.aoEnabled ? 1 : 0
      renderer.setRenderTarget(comp); renderer.clear(); draw(combine, comp)
      if (viewScene.visible) { renderer.setRenderTarget(comp); renderer.render(viewScene, viewCamera) }
      bloom.render(renderer, null, comp, dt, false)
      draw(final, null)
    },
  }
  ctx.events.on('damage', ({ victim, amount }) => { if (victim.isPlayer) post.hurt = Math.min(0.9, post.hurt + amount / 70) })
  return post
}
