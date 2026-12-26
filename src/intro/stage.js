import * as THREE from 'three'
import { bakeAtlases } from '../fx/atlas.js'
import { createRng } from '../core/rng.js'
import { createParticles } from './particles.js'

// The film's own scene: sky, moon, four lamps, one searchlight, the camera with its weight and shake, and the numbers every shot may set.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, damp } = THREE.MathUtils
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
export const ease = { in: (t) => { t = clamp(t, 0, 1); return t * t }, out: (t) => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t) }, out3: (t) => 1 - (1 - clamp(t, 0, 1)) ** 3, in3: (t) => clamp(t, 0, 1) ** 3, io: smooth, back: (t) => { t = clamp(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t } }
/** 0 before a, 1 after b, smooth between. */
export const ramp = (t, a, b) => smooth((t - a) / (b - a))

const SKY = /* glsl */`
precision highp sampler3D;
varying vec3 vD; uniform vec3 moonDir, zenith, haze, warm; uniform float moonSize, moonGlow, stars, veil, warmth, time; uniform sampler3D tN;
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main(){
  vec3 d = normalize(vD); float y = d.y, m = dot(d, moonDir), ang = acos(clamp(m, -1., 1.));
  vec3 c = mix(haze, zenith, 1. - exp(-max(y, 0.) * 3.6)); c = mix(c, haze * .7, smoothstep(0., -.25, y));
  c += warm * warmth * exp(-abs(y + .01) * 13.) * (.35 + .65 * smoothstep(-.4, 1., d.z * -.8 + d.x * .3));
  // stars, thinner towards the horizon
  vec3 q = d * 190., id = floor(q); float r = h3(id); if (r > .9915) { vec3 f = fract(q) - .5; float s = exp(-dot(f, f) * 26.) * smoothstep(.02, .4, y) * stars * (.5 + 3.5 * pow(h3(id + 7.), 5.)); c += s * mix(vec3(1., .82, .66), vec3(.7, .84, 1.), h3(id + 3.)); }
  // thin high cloud with the moon behind it
  float n = 0.; if (veil > 0. && y > .01) { vec2 p = d.xz / (y + .16); n = texture(tN, vec3(p * .16, .2 + time * .002)).r * .6 + texture(tN, vec3(p * .43, .7)).r * .4; n = smoothstep(.38, .78, n) * veil * smoothstep(.0, .16, y); }
  c += vec3(.62, .74, 1.) * moonGlow * (.055 * exp(-ang * 5.) + .28 * exp(-ang * 24.)); c = mix(c, vec3(.05, .075, .13) + vec3(.6, .72, 1.) * moonGlow * .55 * exp(-ang * 5.5), n * .75);
  float disk = smoothstep(moonSize, moonSize * .93, ang); if (disk > 0.) { vec3 u = normalize(cross(moonDir, vec3(0., 1., 0.))), w = cross(u, moonDir); vec2 p = vec2(dot(d, u), dot(d, w)) / moonSize; float sea = texture(tN, vec3(p * .21 + .3, .4)).r * .65 + texture(tN, vec3(p * .6, .1)).r * .35;
    c = mix(c, vec3(1., .97, .9) * (2.1 - 1.5 * smoothstep(.42, .64, sea)) * (.62 + .38 * sqrt(max(0., 1. - dot(p, p)))) * moonGlow, disk * (1. - n * .55)); }
  gl_FragColor = vec4(c, 1.);
}`

export function createStage(ctx, atlas) {
  const { renderer } = ctx, scene = new THREE.Scene(), fxScene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 2.39, 0.1, 6000); scene.name = 'film'; fxScene.name = 'film-fx'
  const world = {
    mode: 'clouds', moonDir: V(-0.5, 0.35, -0.8).normalize(), moonCol: V(0.62, 0.76, 1.05), skyUp: V(0.05, 0.085, 0.17), haze: V(0.05, 0.075, 0.14),
    base: 290, top: 352, thick: 0.13, cover: 0, scroll: V(), bulge: new THREE.Vector4(0, 0, 20, 0), hole: new THREE.Vector4(0, 0, 100, 0), wakeA: V(), wakeB: V(), wake: 0,
    mist: 0.02, mistH: 4, mistY: 0, reach: 90, spotAir: 1,
  }
  // ---------- light ----------
  const moon = new THREE.DirectionalLight(0xbfd2ff, 2.2), hemi = new THREE.HemisphereLight(0x7f9cd8, 0x26303f, 0.8), spot = new THREE.SpotLight(0xfff1d6, 0, 0, 0.12, 0.35, 1.2)
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.normalBias = 0.03; moon.shadow.bias = -0.0004; spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.02; spot.shadow.camera.near = 3
  const fill = new THREE.DirectionalLight(0xa9c2ff, 0) // moonlight thrown back by cloud and snow: comes from beside the camera, on the moon's side, and rakes over whatever the shot is about
  scene.add(moon, moon.target, hemi, spot, spot.target, fill, fill.target)
  const points = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff8a30, 0, 0, 2); l.position.set(0, -500, 0); scene.add(l); return l })
  // ---------- sky ----------
  const skyU = { moonDir: { value: world.moonDir }, zenith: { value: V(0.006, 0.012, 0.035) }, haze: { value: world.haze }, warm: { value: V(0.42, 0.17, 0.05) }, moonSize: { value: 0.028 }, moonGlow: { value: 1 }, stars: { value: 1 }, veil: { value: 0 }, warmth: { value: 1 }, time: { value: 0 }, tN: { value: atlas.noise } }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, fragmentShader: SKY, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position * 10., 1.); gl_Position = p.xyww; gl_Position.z *= .999999; }' }))
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome)
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), ed = new THREE.Mesh(dome.geometry, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...skyU, moonSize: { value: 0.09 }, stars: { value: 0 } }, fragmentShader: SKY, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 10., 1.); }' })); es.add(ed)
  const env = pm.fromScene(es, 0.02); scene.environment = env.texture; pm.dispose(); ed.material.dispose()

  const wind = V(), sky = { up: new THREE.Color(0.05, 0.085, 0.17), down: new THREE.Color(0.03, 0.045, 0.08), sun: new THREE.Color(0.5, 0.62, 0.9), dir: world.moonDir, wind, lights: points, fog: new THREE.Color(), fogDensity: 0, depth: null }
  const P = createParticles(fxScene, atlas, sky, { max: 3600 })
  let rng = createRng(1)
  const S = {
    ctx, THREE, scene, fxScene, camera, atlas, world, sky, skyU, moon, hemi, spot, fill, rake: V(0.86, 0.22, 0.42), points, env, P, D: P.data, wind, clock: 0, hands: false, show: {},
    look: {}, rnd: (a = 1, b) => (b === undefined ? rng() * a : a + rng() * (b - a)), pick: (a) => a[(rng() * a.length) | 0], onUpdate: [],
    /** Everything a shot may touch goes back to a known state. Called at every cut. */
    reset(seed) {
      rng = createRng(seed); Object.assign(S.look, { focus: 10, aperture: 0, shutter: 0.40, carryZ: 0, fade: 1, flash: 0, vignette: 0.42, grain: 0.05, warmth: 1, sat: 1.08, exposure: 1, lids: 1, chroma: 0, bloom: 0.5, dof: S.quality !== 'low' }); S.look.tint = (S.look.tint || V()).set(1, 1, 1); S.look.carry = (S.look.carry || V()).set(0, 0, 0); S.look.lift = (S.look.lift || V()).set(0, 0, 0); S.look.rip = { x: 0.5, y: 0.5, r: 0, w: 0.1, a: 0 }
      for (const l of points) { l.intensity = 0; l.position.set(0, -500, 0); l.color.set(0xff8a30); l.userData.air = 0.08; l.userData.size = 4 }
      flashes.length = 0; shakes.length = 0; S.hands = false; P.clear(); wind.set(0, 0, 0); S.onUpdate.length = 0
      Object.assign(world, { wake: 0, thick: 0.13, cover: 0, spotAir: 1, reach: 90 }); world.bulge.set(0, 0, 20, 0); world.hole.set(0, 0, 100, 0); world.scroll.set(0, 0, 0)
      spot.intensity = 0; spot.position.set(0, -400, 0); spot.target.position.set(0, -500, 0); moon.intensity = 2.2; fill.intensity = 0; fill.color.set(0xa9c2ff); S.rake.set(0.86, 0.22, 0.42); hemi.intensity = 0.8; hemi.groundColor.set(0x26303f); scene.environmentIntensity = 0.7; moon.shadow.needsUpdate = true
      skyU.veil.value = 0; skyU.stars.value = 1; skyU.moonGlow.value = 1; skyU.moonSize.value = 0.028; skyU.warmth.value = 1
      cam.roll = 0; cam.wob = 0.25; cam.rate = 1; cam.last = null; camera.near = 0.1; camera.far = 6000; camera.up.set(0, 1, 0); for (const k in S.show) S.show[k](false)
    },
    /** Where the moon stands for this shot, and which part of the set its shadow covers. */
    moonAt(x, y, z, center, span = 12) { world.moonDir.set(x, y, z).normalize(); moon.target.position.copy(center); moon.position.copy(center).addScaledVector(world.moonDir, 60); const c = moon.shadow.camera; Object.assign(c, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 130 }); c.updateProjectionMatrix() },
  }
  // ---------- camera: a path, a hand that holds it, and blows that shake it ----------
  const v = V(), w = V()
  const cam = S.cam = { roll: 0, wob: 0.25, rate: 1, pos: V(), look: V(), last: null, fov: 40 }
  const shakes = [], e = new THREE.Euler(), q = new THREE.Quaternion(), n = (t, s) => Math.sin(t * 1.27 + s) * 0.5 + Math.sin(t * 2.71 + s * 2.3) * 0.3 + Math.sin(t * 5.13 + s * 4.1) * 0.2
  /** A blow to the camera: a is about degrees, d how fast it dies. */
  S.shake = (a, d = 3.5, delay = 0, freq = 1) => shakes.push({ a, d, t: -delay, f: freq, s: shakes.length * 3.7 })
  S.aim = (pos, look, fov = cam.fov, roll = cam.roll) => { cam.pos.copy(pos); cam.look.copy(look); cam.fov = fov; cam.roll = roll }
  function moveCamera(dt) {
    let p = 0, y = 0, r = 0
    for (let i = shakes.length; i--;) { const s = shakes[i]; s.t += dt; if (s.t < 0) continue; const k = s.a * Math.exp(-s.d * s.t); if (k < 0.01) { shakes.splice(i, 1); continue } const t = s.t * 38 * s.f; p += k * (Math.sin(t + s.s) * 0.7 + Math.sin(t * 1.83 + s.s * 2) * 0.5); y += k * (Math.sin(t * 1.21 + s.s * 3) * 0.6 + Math.sin(t * 2.13 + s.s) * 0.4); r += k * Math.sin(t * 0.77 + s.s * 5) * 0.7 }
    const t = S.clock * cam.rate, w = cam.wob
    camera.position.copy(cam.pos); camera.lookAt(cam.look)
    q.setFromEuler(e.set((n(t, 1) * w + p) * 0.01745, (n(t, 5) * w + y) * 0.01745, (n(t * 0.7, 9) * w * 0.6 + r) * 0.01745 + cam.roll, 'YXZ')); camera.quaternion.multiply(q)
    camera.position.x += n(t, 13) * w * 0.012; camera.position.y += n(t, 17) * w * 0.012; if (camera.fov !== cam.fov) camera.fov = cam.fov
    camera.updateMatrixWorld()
  }
  // ---------- light that flares and dies ----------
  const flashes = []
  /** A flash from one of the lamps. Lamps are shared: the weakest one is taken. */
  S.flash = (x, y, z, { power = 400, life = 0.6, color = 0xffd8a0, end = 0xff5a14, air, size, delay = 0, curve = 2 } = {}) => flashes.push({ x, y, z, power, life, t: -delay, a: new THREE.Color(color), b: new THREE.Color(end), air, size, curve })
  S.lamp = (i, x, y, z, power, color, air = 0.08, size = 4) => { const l = points[i]; l.position.set(x, y, z); l.intensity = power; if (color !== undefined) l.color.set(color); l.userData.air = air; l.userData.size = size; l.userData.held = true }
  function burn(dt) {
    for (const l of points) if (!l.userData.held) l.intensity = 0
    for (let i = flashes.length; i--;) { const f = flashes[i]; f.t += dt; if (f.t > f.life) flashes.splice(i, 1) }
    const live = flashes.filter((f) => f.t >= 0).map((f) => { const u = f.t / f.life; f.now = f.power * Math.pow(1 - u, f.curve) * (0.85 + 0.15 * Math.sin(f.t * 60 + f.x)); return f }).sort((a, b) => b.now - a.now)
    let k = 0; for (const l of points) { if (l.userData.held) { l.userData.held = false; continue } const f = live[k++]; if (!f) continue; l.position.set(f.x, f.y, f.z); l.intensity = f.now; l.color.copy(f.a).lerp(f.b, Math.min(1, f.t / f.life * 1.6)); l.userData.air = f.air ?? 0.08; l.userData.size = f.size ?? 4 }
  }
  S.beginFrame = (dt) => { for (const l of points) l.userData.held = false; }
  S.endFrame = (dt, real = dt) => { burn(dt); P.update(dt); moveCamera(real); if (fill.intensity) { v.set(1, 0, 0).applyQuaternion(camera.quaternion); w.copy(S.rake); if (v.dot(world.moonDir) < 0) w.x *= -1; fill.target.position.copy(cam.look); fill.position.copy(w.applyQuaternion(camera.quaternion)).multiplyScalar(50).add(cam.look); fill.target.updateMatrixWorld() } P.flush(camera); skyU.time.value = S.clock; for (const f of S.onUpdate) f(dt) }
  S.dispose = () => { env.dispose(); dome.geometry.dispose(); dome.material.dispose(); P.dispose(); moon.shadow.dispose?.(); spot.shadow.dispose?.() }
  S.reset(1); return S
}
export { bakeAtlases, V, clamp, lerp, damp }
