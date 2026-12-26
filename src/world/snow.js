import * as THREE from 'three'
import { OPEN, SKY } from './glsl.js'
import { TOP } from './const.js'
import { STORM } from './storm.js'
import { createRng } from '../core/rng.js'

const MORE = 9000 // flakes that join in at the height of the blizzard

// Snow. One picture of the map from straight above says how high the highest thing is at every
// spot. The materials use it to know where snow can lie, the falling flakes to stay out from under
// roofs, and the footsteps to know whether to crunch.

/** Shader code for snow on a surface. Needs SKY before it and `uniform sampler2D uTop` is declared here. */
export const SNOW = /* glsl */`
uniform sampler2D uTop; ${OPEN(TOP)}
vec3 snowTone(float broad, float fine){ return vec3(.700,.755,.830)*(.86+.20*broad+.10*fine); }
// single crystals that catch the moon for a moment as you move
float crystals(vec3 p, vec3 n, vec3 cam){
  vec3 v = cam-p; float l = length(v); if (l > 15.) return 0.; v /= l;
  vec2 g = (abs(n.y) > .5 ? p.xz : p.xy+p.zz)*62., id = floor(g), h = fract(sin(vec2(dot(id,vec2(127.1,311.7)), dot(id,vec2(269.5,183.3))))*43758.5453);
  if (fract(h.x*17.3+h.y*9.1) > .30) return 0.; float s = max(dot(normalize(vec3(h.x-.5,.62,h.y-.5)), normalize(v+SUN)), 0.); s *= s; s *= s; s *= s; s *= s; s *= s; s *= s;
  return s*s*smoothstep(.34,.08,length(fract(g)-.5))*smoothstep(15.,4.,l);
}
`

export function createTop(renderer, colliders, extra = []) {
  const list = colliders.filter((c) => c.blocksBullets && c.surface !== 'water' && c.aabb.min.y < TOP.cut - 0.5 && c.aabb.max.y > 0.1 && Math.max(c.half.x, c.half.z) > 0.36), n = list.length + extra.length
  const mat = new THREE.ShaderMaterial({ vertexShader: 'varying float vY; void main(){ vec4 p = modelMatrix*instanceMatrix*vec4(position,1.); vY = p.y; gl_Position = projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY,0.,0.,1.); }', side: THREE.DoubleSide, toneMapped: false })
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n), m = new THREE.Matrix4(), s = new THREE.Vector3(); mesh.frustumCulled = false
  list.forEach((c, i) => mesh.setMatrixAt(i, m.compose(c.center, c.quat, s.copy(c.half).multiplyScalar(2))))
  extra.forEach((e, i) => mesh.setMatrixAt(list.length + i, m.compose(new THREE.Vector3(...e.at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.yaw || 0), new THREE.Vector3(...e.size))))
  const scene = new THREE.Scene(); scene.add(mesh); scene.background = null
  const cam = new THREE.OrthographicCamera(-TOP.w / 2, TOP.w / 2, TOP.d / 2, -TOP.d / 2, 0, TOP.cut + 3); cam.up.set(0, 0, -1); cam.position.set(TOP.x + TOP.w / 2, TOP.cut, TOP.z + TOP.d / 2); cam.lookAt(cam.position.x, 0, cam.position.z); cam.updateMatrixWorld()
  // the picture is stored with z growing upwards, as the shaders look it up
  cam.projectionMatrix.elements[5] *= -1; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, rt = new THREE.WebGLRenderTarget(TOP.w * 20, TOP.d * 20, { ...opt, type: THREE.HalfFloatType, ...(TOP.slim ? { format: THREE.RedFormat } : {}) }), small = new THREE.WebGLRenderTarget(TOP.w * 5, TOP.d * 5, { ...opt, type: THREE.FloatType })
  const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), ac = renderer.autoClear; renderer.autoClear = true; renderer.setClearColor(0x000000, 1)
  for (const t of [rt, small]) { renderer.setRenderTarget(t); renderer.render(scene, cam) }
  const W = small.width, D = small.height, buf = new Float32Array(W * D * 4); renderer.readRenderTargetPixels(small, 0, 0, W, D, buf)
  renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.autoClear = ac; small.dispose(); mesh.geometry.dispose(); mat.dispose(); mesh.dispose()
  const height = (x, z) => { const i = Math.floor((x - TOP.x) / TOP.w * W), j = Math.floor((z - TOP.z) / TOP.d * D); return i < 0 || j < 0 || i >= W || j >= D ? -9 : buf[(j * W + i) * 4] }
  /** 1 where a foot would stand in snow, 0 under a roof, in a tunnel or on the water. */
  const snowAt = (p) => (p.y < -1 ? 0 : p.y > TOP.cut - 0.3 || p.y > height(p.x, p.z) - 0.3 ? 1 : 0)
  return { texture: rt.texture, height, snowAt }
}

/** Falling snow: one draw of small quads that wrap round whoever looks. Lit by the light grid, so flakes turn gold near lamps. */
export function createSnowfall(rng, sun, shared, grid, n = 7600) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n
  const all = n + MORE, a = new Float32Array(all * 4), b = new Float32Array(all * 4), own = createRng(91)
  for (let i = 0; i < n; i++) { a.set([rng(), rng(), rng(), rng()], i * 4); b.set([rng() * 6.283, rng.range(0.7, 1.35), rng(), i < n * 0.6 ? 0 : 1], i * 4) }
  for (let i = n; i < all; i++) { a.set([own(), own(), own(), 0.5], i * 4); b.set([own() * 6.283, own.range(0.7, 1.35), own(), 0], i * 4) }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4))
  const { min, max } = grid.boundingBox, r = grid.resolution
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uGrid: { value: grid.texture }, uMin: { value: min }, uMax: { value: max }, uRes: { value: r }, uAmount: { value: 1 } },
    vertexShader: /* glsl */`precision highp sampler3D; attribute vec4 iA, iB; uniform sampler3D uGrid; uniform sampler2D uTop; uniform vec3 uMin, uMax, uRes; uniform float uTime, uAmount; uniform vec4 uBlow; varying vec2 vU; varying vec4 vC; ${SKY(sun)} ${OPEN(TOP)} ${STORM}
      void main(){
        bool far = iB.w > .5; vec3 S = far ? vec3(64.,26.,64.) : vec3(22.,11.,22.); float t = uTime, sp = iB.y*(far ? 1.15 : .95);
        vec3 p = iA.xyz*S + vec3(t*.55, -t*sp, t*.22) + uBlow.xyz*(.85+.3*iB.z); p.x += sin(t*.9*iB.y+iB.x)*.28+sin(t*.21+iB.x*2.)*.5; p.z += cos(t*.7*iB.y+iB.x*1.7)*.28;
        vec3 c = cameraPosition; if (far) c.y += 6.; p = c + mod(p-c+S*.5, S) - S*.5;
        float seen = step(iA.w, uAmount)*step(-1.7, p.y)*step(.5, openAt(p, .05)); vec3 e = abs(p-c)/(S*.5); seen *= smoothstep(1.,.82,max(e.x,max(e.y,e.z)));
        vec4 v = viewMatrix*vec4(p,1.); float d = -v.z, r = mix(.0065,.0150,iB.z*iB.z)*(far ? 1.5 : 1.), px = d/(projectionMatrix[1][1]*540.), R = max(r, px*.85); float a = min(1., r*r/(R*R)*1.5)*smoothstep(.35,1.3,d)*(far ? smoothstep(6.,12.,d) : 1.);
        vec3 u = clamp((p-uMin)/(uMax-uMin), .5/uRes, 1.-.5/uRes); vec3 light = max(texture(uGrid, vec3(u.xy, (u.z*uRes.z+1.)/(7.*(uRes.z+2.)))).rgb, 0.)*.886;
        vec3 L = light*.30 + SUN_E*.10 + skyBase(vec3(.3,.5,.3))*.25;
        vU = position.xy; vC = vec4(min(L*.95, vec3(1.3)), a*.80*seen); if (uStorm.x < .002) v.xy += position.xy*R; else { // driven sideways: each flake is drawn as long as it flies in a short moment
          vec3 V = mat3(viewMatrix)*vec3(.55+uBlow.w*.93, -sp-uStorm.x*1.6, .22+uBlow.w*.36); vec2 X = V.xy-v.xy*(V.z/min(v.z,-.3)); float l = length(X), L = min(l*.012, .34); X = l > 1e-3 ? X/l : vec2(1.,0.); v.xy += X*position.x*(R+L)+vec2(-X.y,X.x)*position.y*R*(1.+.25*uStorm.x);
          vC.a *= mix(1., R/(R+L*.45), .75)*(1.+.6*uStorm.x); vC.rgb = vC.rgb*(1.+.5*uStorm.x)+stormTone(normalize(p-c), 0.)*.7*uStorm.x; }
        gl_Position = projectionMatrix*v; if (seen < .01 || d < .3) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float r = length(vU); if (r > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a*smoothstep(1.,.25,r)); }' }))
  m.frustumCulled = false; m.renderOrder = 9; m.name = 'snowfall'
  m.onBeforeRender = () => { const s = shared.uStorm.value[0]; g.instanceCount = n + Math.round(MORE * Math.min(1, s * 1.2)) }; return m
}
