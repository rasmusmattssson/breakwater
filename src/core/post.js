import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { drawMirrors, sizeMirrors } from '../world/mirror.js'

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

// reflections -> world -> ambient occlusion -> gun on top -> bloom -> edges, tone map and grade
//
// What costs time here is pixels, and most of all putting a smoothed (4x) buffer away and fetching it again. So:
//   - each of the two smoothed buffers is drawn to in one go, and copied once: three.js copies after every render() call
//   - they are wiped as the first thing of that drawing (autoClear), not in a step of their own before the shadows
//   - reflections are drawn before the world, not in the middle of it (mirror.js)
//   - the glow is added in the last pass, not painted back onto the picture
// That took a picture from 17.2 to 12.7 ms and changed nothing you can see (tools/speed/same.mjs). 4x stays: with 2x the fur, the firs and the cables show it (tools/speed/smooth.mjs).
//
// The canvas keeps its size. setScale draws world and gun with fewer points and the last pass stretches them; what is as large as the canvas (glow, reflections, film, words) does not change.
export function createPost(ctx) {
  const { renderer, viewScene, viewCamera } = ctx
  let { scene, camera } = ctx
  const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
  const main = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4 })
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
  const comp = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4, resolveDepthBuffer: false }) // nobody reads how deep the gun lies
  const aoA = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
  const aoB = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.6, 1.0)
  const mat = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra })

  const ao = mat(/* glsl */`
    varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 invP; uniform vec2 px, reach; uniform float projY;
    vec3 pos(vec2 uv){ vec2 q = vec2(textureSize(tDepth, 0)); uv = (floor(uv * q + .25) + .5) / q; /* the middle of a depth pixel, or flat snow gets stripes */ float d = texture2D(tDepth, uv).x; vec4 p = invP * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
    void main(){
      vec3 p = pos(vUv);
      float fade = 1. - smoothstep(reach.x, reach.y, -p.z);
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
    }`, { tDepth: { value: main.depthTexture }, invP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, projY: { value: 1 }, reach: { value: new THREE.Vector2(28, 60) } })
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
    t: { value: comp.texture }, tGlow: { value: null }, edges: { value: 1 }, texel: { value: new THREE.Vector2() }, time: { value: 0 }, hurt: { value: 0 }, low: { value: 0 }, flash: { value: 0 },
    warmth: { value: 1 }, vignette: { value: 0.32 }, grain: { value: 0.035 }, aspect: { value: 1.7 },
  }
  const final = mat(/* glsl */`
    varying vec2 vUv; uniform sampler2D t, tGlow; uniform vec2 texel; uniform float edges, time, hurt, low, flash, warmth, vignette, grain, aspect;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    // what 4x leaves over: looks along the edge that runs through this point and evens it out. Brightness as the eye sees it, or a lamp would outweigh everything beside it.
    float eye(vec2 p){ float l = dot(texture2D(t, p).rgb, vec3(.2126, .7152, .0722)) * 1.6; return sqrt(l / (l + 1.)); }
    vec4 fair(vec2 p, vec2 o){ vec3 q = vec3(texture2D(t, p + o).r, texture2D(t, p).g, texture2D(t, p - o).b); float w = 1. / (1. + 1.6 * dot(q, vec3(.2126, .7152, .0722))); return vec4(q * w, w); }
    vec3 even(vec2 p, vec2 o){
      float nw = eye(p + vec2(-.5, -.5) * texel), ne = eye(p + vec2(.5, -.5) * texel), sw = eye(p + vec2(-.5, .5) * texel), se = eye(p + vec2(.5, .5) * texel), m = eye(p);
      float lo = min(m, min(min(nw, ne), min(sw, se))), hi = max(m, max(max(nw, ne), max(sw, se)));
      if (edges < .5 || hi - lo < max(.035, hi * .11)) return vec3(texture2D(t, p + o).r, texture2D(t, p).g, texture2D(t, p - o).b);
      vec2 d = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se)); float k = max((nw + ne + sw + se) * .03, .008);
      d = clamp(d / (min(abs(d.x), abs(d.y)) + k), -8., 8.) * texel;
      vec4 a = .5 * (fair(p - d * .1667, o) + fair(p + d * .1667, o)), b = a * .5 + .25 * (fair(p - d * .5, o) + fair(p + d * .5, o));
      float l = dot(b.rgb / b.a, vec3(.2126, .7152, .0722)) * 1.6; l = sqrt(l / (l + 1.)); return l < lo || l > hi ? a.rgb / a.a : b.rgb / b.a; }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c * vec2(aspect / 1.6, 1.), c * vec2(aspect / 1.6, 1.));
      vec2 o = c * r2 * (.006 + hurt * .03 + flash * .02);
      vec3 col = even(vUv, o);
      col += vec3(texture2D(tGlow, vUv + o).r, texture2D(tGlow, vUv).g, texture2D(tGlow, vUv - o).b);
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
  // The world picture lies behind the gun as the first thing drawn in the gun's own scene: a smoothed buffer is copied after every draw call to it, so it gets one, not two.
  const behind = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), combine); behind.name = 'the world behind the gun'; behind.frustumCulled = false; behind.renderOrder = -1e6; behind.visible = false; behind.matrixAutoUpdate = false; viewScene.add(behind)
  /** The glow of bright things: UnrealBloomPass.render without its last step, which paints the result back onto the picture. The final pass adds it instead. */
  function glow() {
    const { renderTargetBright: bright, renderTargetsHorizontal: H, renderTargetsVertical: V, separableBlurMaterials: B, highPassUniforms: hp, compositeMaterial: mix } = bloom
    hp.tDiffuse.value = comp.texture; hp.luminosityThreshold.value = bloom.threshold; draw(bloom.materialHighPassFilter, bright)
    for (let i = 0, from = bright; i < bloom.nMips; from = V[i++]) {
      const b = B[i].uniforms; b.colorTexture.value = from.texture; b.direction.value = UnrealBloomPass.BlurDirectionX; draw(B[i], H[i])
      b.colorTexture.value = H[i].texture; b.direction.value = UnrealBloomPass.BlurDirectionY; draw(B[i], V[i])
    }
    mix.uniforms.bloomStrength.value = bloom.strength; mix.uniforms.bloomRadius.value = bloom.radius; mix.uniforms.bloomTintColors.value = bloom.bloomTintColors; draw(mix, H[0]); return H[0].texture
  }

  const empty = new THREE.Scene(), size = { w: 2, h: 2 }; let scale = 1, light = false, turn = false
  function fit(renew = false) {
    const W = Math.max(2, Math.floor(size.w * scale)), H = Math.max(2, Math.floor(size.h * scale)), fresh = renew || main.width !== W || main.height !== H
    main.setSize(W, H); comp.setSize(W, H); aoA.setSize(W >> 1, H >> 1); aoB.setSize(W >> 1, H >> 1)
    ao.uniforms.px.value.set(2 / W, 2 / H); blur.uniforms.px.value.set(2 / W, 2 / H); u.texel.value.set(1 / W, 1 / H)
    if (fresh) { const wipe = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(main); renderer.render(empty, camera); renderer.setRenderTarget(null); renderer.autoClear = wipe } // smoke reads the depth of the picture before: an unused one says "a wall right here" and the smoke would be gone for one picture
  }

  const post = {
    bloom, uniforms: u, targets: { main, comp }, aoEnabled: true, aoReach: ao.uniforms.reach.value, /* metres: full shading up to x, none beyond y (world/storm.js pulls it in, or it outlines what the snow hides) */ hurt: 0, flash: 0,
    /** Films another scene. Without arguments: back to the game. */
    film(s = ctx.scene, c = ctx.camera) { scene = s; camera = c },
    setSize(w, h, pr) {
      size.w = Math.max(2, Math.floor(w * pr)); size.h = Math.max(2, Math.floor(h * pr)); u.aspect.value = size.w / size.h
      bloom.setSize(size.w >> 1, size.h >> 1); fit()
    },
    /** 1 = as many points as the canvas has, 0.8 = 80 % along each side. Takes no noticeable time. */
    get scale() { return scale },
    setScale(k) { if (k !== scale) { scale = k; fit() } },
    /** For weak computers: 2x smoothing, half the reflections, shadows in every other picture. */
    get light() { return light },
    setLight(on) { if (on === light) return; light = on; for (const t of [main, comp]) { t.samples = on ? 2 : 4; t.dispose() } sizeMirrors(on ? 0.5 : 1); fit(true) },
    render(dt) {
      const player = ctx.actors.player
      post.hurt = THREE.MathUtils.damp(post.hurt, 0, 4, dt); post.flash = THREE.MathUtils.damp(post.flash, 0, 6, dt)
      u.time.value = ctx.time.now % 10; u.hurt.value = post.hurt; u.flash.value = post.flash
      const low = player && ctx.match?.state === 'playing' && !ctx.match.night?.mate ? THREE.MathUtils.clamp(1 - player.health / 55, 0, 1) : 0
      u.low.value = THREE.MathUtils.damp(u.low.value, low, 6, dt)
      const wipe = renderer.autoClear, game = scene === ctx.scene; renderer.autoClear = true
      if (game) drawMirrors(camera)
      turn = !turn; if (light && game && !turn) renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(main); renderer.render(scene, camera); if (light && game) renderer.shadowMap.autoUpdate = true
      if (post.aoEnabled) {
        ao.uniforms.invP.value.copy(camera.projectionMatrixInverse); ao.uniforms.projY.value = camera.projectionMatrix.elements[5] * 0.5
        blur.uniforms.nf.value.set(camera.near, camera.far)
        draw(ao, aoA); draw(blur, aoB)
      }
      combine.uniforms.useAO.value = post.aoEnabled ? 1 : 0
      if (viewScene.visible) { behind.visible = true; renderer.setRenderTarget(comp); renderer.render(viewScene, viewCamera); behind.visible = false } else draw(combine, comp)
      u.tGlow.value = glow()
      draw(final, null); renderer.autoClear = wipe
    },
  }
  ctx.events.on('damage', ({ victim, amount }) => { if (victim.isPlayer) post.hurt = Math.min(0.9, post.hurt + amount / 70) })
  return post
}
