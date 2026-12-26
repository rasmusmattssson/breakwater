import * as THREE from 'three'
import { Builder, L } from './geo.js'
import { TOWN } from './const.js'
import { createRng } from '../core/rng.js'

// What moves and shines in the village: the bell that swings and tolls when it is hit, the ice with everybody's skate marks, smoke from the chimneys.
// The bell tells the rest of the game with the event 'bell:toll' { position, strength 0 to 1 }; src/audio/village.js makes the sound.

/** Skate marks (red), cracks (green) and trodden snow (blue) as one picture of the rink. */
function marks(w, d) {
  const R = createRng(515), c = document.createElement('canvas'), k = 128; c.width = w * k; c.height = d * k; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'
  const arc = (x, y, r, a, b, col, l) => { g.strokeStyle = col; g.lineWidth = l; g.beginPath(); g.arc(x, y, r, a, b); g.stroke() }
  for (let i = 0; i < 520; i++) { // long strokes that follow the way round the fountain, pushes that curl off to the side
    const q = Math.pow(R(), 0.8), rx = (0.20 + 0.27 * q) * c.width, ry = (0.20 + 0.27 * q) * c.height, t = R() * 6.283, x = c.width / 2 + Math.cos(t) * rx, y = c.height / 2 + Math.sin(t) * ry, way = Math.atan2(Math.cos(t) * ry, -Math.sin(t) * rx) + R.range(-0.45, 0.45), r = R.range(1.2, 9) * k, s = R() < 0.5 ? 1 : -1, len = R.range(0.5, 2.6) * k / r, a0 = way - s * Math.PI / 2
    const v = Math.round(R.range(40, 190)); arc(x - Math.cos(a0) * r, y - Math.sin(a0) * r, r, s > 0 ? a0 : a0 - len, s > 0 ? a0 + len : a0, `rgb(${v},0,0)`, R.range(1.4, 2.3))
  }
  for (let i = 0; i < 26; i++) { const x = R() * c.width, y = R() * c.height, a = R() * 6.283; for (let j = 0; j < 14; j++) arc(x + R.range(-9, 9), y + R.range(-9, 9), R.range(12, 52), a + R.range(-0.5, 0.5), a + R.range(0.6, 1.9), `rgb(${Math.round(R.range(30, 110))},0,0)`, 1.8) } // somebody turned on the spot
  const crack = (x, y, a, l, wd, deep) => { g.strokeStyle = `rgb(0,${Math.round(230 * Math.min(1, wd / 2.6))},0)`; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < l; q += 16) { a += R.range(-0.30, 0.30); x += Math.cos(a) * 24; y += Math.sin(a) * 24; g.lineTo(x, y); if (deep && R() < 0.10) { g.stroke(); crack(x, y, a + (R() < 0.5 ? 1 : -1) * R.range(0.5, 1.1), l * R.range(0.15, 0.45), wd * 0.65, deep - 1); g.strokeStyle = `rgb(0,${Math.round(230 * Math.min(1, wd / 2.6))},0)`; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y) } } g.stroke() }
  for (const [x, y, a, l] of [[0.02, 0.3, 0.2, 1100], [0.95, 0.12, 2.6, 900], [0.6, 0.98, -1.9, 620], [0.44, 0.56, 3.5, 520], [0.58, 0.44, 0.4, 480], [0.2, 0.95, -0.9, 500]]) crack(x * c.width, y * c.height, a, l, 2.1, 2)
  const from = g.getImageData(0, 0, c.width, c.height).data, two = new Uint8Array(c.width * c.height * 2); for (let i = 0, n = two.length / 2; i < n; i++) { two[i * 2] = from[i * 4]; two[i * 2 + 1] = from[i * 4 + 1] } const t = new THREE.DataTexture(two, c.width, c.height, THREE.RGFormat); t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.flipY = false; return t
}
const ICE_LOOK = (i) => /* glsl */`
  vec2 p = vWP.xz; vec4 big = texture(uNoise, p*.11+.37), mid = texture(uNoise, p*.43), fine = texture(uNoise, p*2.9), air = texture(uNoise, p*1.3+.2); vec2 mu = (p-vec2(${(-i.x).toFixed(1)},${i.z0.toFixed(1)}))/vec2(${(2 * i.x).toFixed(1)},${(i.z1 - i.z0).toFixed(1)}); vec4 mk = texture(uMarks, mu);
  // looked at through the surface: cracks go down into it, white bubbles hang at two depths
  vec3 eye = normalize(vWP-cameraPosition); vec2 in_ = eye.xz/max(.25,-eye.y); vec4 mk2 = texture(uMarks, mu+in_*.035/vec2(${(2 * i.x).toFixed(1)},${(i.z1 - i.z0).toFixed(1)})); vec4 bub = texture(uNoise, (p+in_*.05)*4.1), bub2 = texture(uNoise, (p+in_*.12)*2.3+.5);
  float cloud = smoothstep(.36,.70, big.r*.55+mid.g*.50); vec3 c = mix(vec3(.030,.062,.080), vec3(.150,.225,.265), cloud); c += vec3(.16,.20,.22)*smoothstep(.62,.80,bub.r*.6+bub.g*.45)*(.4+.6*cloud)+vec3(.07,.10,.11)*smoothstep(.60,.78,bub2.g*.6+bub2.r*.45);
  c = mix(c, vec3(.42,.52,.58), clamp(mk.g*.85+mk2.g*.40,0.,1.)); float cut = mk.r*(.6+.8*air.a); c = mix(c, vec3(.56,.63,.68), clamp(cut*.80,0.,.85));
  float e = min(min(vEdge.x,vEdge.z),min(vEdge.y,vEdge.w)), dust = smoothstep(.70,.10, e*.8+(mid.r-.5)*1.5+(fine.g-.5)*.35); dust = max(dust, smoothstep(.60,.74, big.g*.55+mid.b*.35+(fine.r-.5)*.22)*.62); dust *= 1.-.45*mk.r;
  c = mix(c, snowTone(big.r, fine.a), dust*.9); gCol = c; gRough = mix(.055+.10*mid.b+.09*fine.b+.40*clamp(cut,0.,1.), .92, dust); gMetal = 0.; gBump = vec2(0.);
  gLean = vec3((mid.r-.5)*.045+(fine.r-.5)*.03+(air.r-.5)*.03, 0., (mid.g-.5)*.045+(fine.g-.5)*.03+(air.g-.5)*.03)*(1.+dust*6.); gGlow = SUN_E*crystals(vWP, wn, cameraPosition)*dust*1.4; return;`

export function mountVillage({ root, surf, shared, noise, ctx, look }) {
  const group = new THREE.Group(); group.name = 'village life'; root.add(group)
  // --- ice ---
  const i = TOWN.ice, b = new Builder(); b.quad([-i.x, 0.013, i.z1], [2 * i.x, 0, 0], [0, 0, i.z0 - i.z1], { layer: L.wrap, rust: 8, color: 0xffffff }, [16, 9])
  const ice = new THREE.Mesh(b.build(), surf.make({ key: 'ice', uniforms: { uMarks: { value: marks(2 * i.x, i.z1 - i.z0) } }, fragHead: 'uniform sampler2D uMarks;', first: ICE_LOOK(i) })); ice.name = 'ice'; ice.receiveShadow = true; ice.matrixAutoUpdate = false; group.add(ice)

  // --- bell: hangs from a beam, swings the way it was hit, the clapper strikes once more each time it swings far enough ---
  const PIVOT = 9.16, bell = new THREE.Group(); bell.position.set(0, PIVOT, -71.2)
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8a5f2a, metalness: 0.94, roughness: 0.34, roughnessMap: null, envMapIntensity: 1.25 }), iron = new THREE.MeshStandardMaterial({ color: 0x38383a, metalness: 0.7, roughness: 0.6 }), oak = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.85 })
  bronze.onBeforeCompile = (sh) => { sh.uniforms.uNoise = { value: noise }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB; uniform sampler2D uNoise;').replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
    float ang = atan(vB.z, vB.x)*.6; vec4 n1 = texture2D(uNoise, vec2(ang, vB.y*.9)), n2 = texture2D(uNoise, vec2(ang*3., vB.y*4.)); vec4 run = texture2D(uNoise, vec2(ang*2.2, vB.y*.16+.3)); float green = smoothstep(.44,.80, run.r*.75+n2.g*.22+.10*smoothstep(-.3,-.05,vB.y)); diffuseColor.rgb = mix(diffuseColor.rgb*(.55+.6*n1.r), vec3(.10,.15,.12), green*.55); roughnessFactor = mix(roughnessFactor+.22*(n2.b-.3), .70, green);`).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.-.8*green;') }
  const prof = [[0.36, -0.72], [0.40, -0.76], [0.425, -0.74], [0.405, -0.66], [0.352, -0.55], [0.352, -0.53], [0.362, -0.52], [0.352, -0.51], [0.300, -0.38], [0.265, -0.24], [0.262, -0.23], [0.272, -0.22], [0.262, -0.21], [0.245, -0.15], [0.205, -0.10], [0.12, -0.08], [0, -0.075]].map(([x, y]) => new THREE.Vector2(x, y)), inner = [[0, -0.12], [0.18, -0.15], [0.24, -0.30], [0.32, -0.55], [0.36, -0.72]].map(([x, y]) => new THREE.Vector2(x, y))
  const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), bronze), lining = new THREE.Mesh(new THREE.LatheGeometry(inner, 28), bronze); bronze.side = THREE.DoubleSide; const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.15, 0.15), oak); yoke.position.y = 0.0
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.17), iron); m.position.set(s * 0.11, -0.03, 0); bell.add(m) }
  const clapper = new THREE.Group(), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.56, 8), iron), ball = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 10), iron); rod.position.y = -0.28; ball.position.y = -0.58; ball.scale.y = 1.25; clapper.position.y = -0.12; clapper.add(rod, ball); bell.add(shell, lining, yoke, clapper); group.add(bell); shell.castShadow = true
  const sw = { x: 0, z: 0, vx: 0, vz: 0, tongue: 0, tongueZ: 0, at: -9, soft: 0, side: 0 }, where = new THREE.Vector3(0, 8.7, -71.2), now = () => ctx.time.now
  const toll = (strength) => { if (now() - sw.at < 0.16) return; sw.at = now(); ctx.events.emit('bell:toll', { position: where, strength }) }
  /** Something hit it at this point, going this way. */
  function strike(point, dir, force) { if (Math.abs(point.x) > 0.6 || Math.abs(point.z + 71.2) > 0.6 || point.y < 8.25 || point.y > 9.45) return; const f = force * (0.6 + 0.4 * Math.min(1, (PIVOT - point.y) / 0.7)); sw.vx += dir.z * -f; sw.vz += dir.x * f; const v = Math.hypot(sw.vx, sw.vz); if (v > 3.2) { sw.vx *= 3.2 / v; sw.vz *= 3.2 / v } toll(Math.min(1, 0.6 + force * 0.25)) }
  ctx.events.on('impact', ({ point, dir, surface, weaponId, through }) => { if (surface === 'metal' && !through && point.y > 8.2 && point.z < -69) strike(point, dir, weaponId === 'sniper' || weaponId === 'shotgun' || weaponId === 'revolver' ? 2.2 : 1.25) })
  function swing(dt) {
    if (!sw.vx && !sw.vz && !sw.x && !sw.z) return
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); sw.vx += (-15 * Math.sin(sw.x) - 0.34 * sw.vx) * h; sw.vz += (-15 * Math.sin(sw.z) - 0.34 * sw.vz) * h; sw.x += sw.vx * h; sw.z += sw.vz * h }
    const big = Math.hypot(sw.x, sw.z), side = Math.sign(Math.abs(sw.x) > Math.abs(sw.z) ? sw.vx : sw.vz); if (side !== sw.side) { if (big > 0.24) toll(Math.min(0.8, big * 1.3)); sw.side = side } // the clapper reaches the rim where the bell turns back
    if (big < 0.004 && Math.hypot(sw.vx, sw.vz) < 0.01) sw.x = sw.z = sw.vx = sw.vz = 0
    bell.rotation.set(sw.x, 0, sw.z); clapper.rotation.set(-sw.x * 0.75, 0, -sw.z * 0.75)
  }

  // --- smoke: soft puffs that climb out of every chimney, lean with the wind and thin out ---
  const N = 13, C = look.chimneys, geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.instanceCount = C.length * N
  const a = new Float32Array(C.length * N * 4), R = createRng(77); C.forEach((c, k) => { const t0 = R(); for (let j = 0; j < N; j++) a.set([c[0], c[1], c[2], (j + R() * 0.5) / N + t0], (k * N + j) * 4) }); geo.setAttribute('iAt', new THREE.InstancedBufferAttribute(a, 4))
  const smoke = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uNoise: { value: noise }, uStorm: { value: 0 } }, vertexShader: /* glsl */`
    attribute vec4 iAt; uniform float uTime, uStorm; varying vec2 vQ; varying float vA, vS; varying vec3 vW;
    void main(){ float id = fract(iAt.w*7.31), age = fract(iAt.w+uTime*.075); vec3 p = iAt.xyz; float up = age*(5.4-3.6*uStorm), lean = age*age*(2.6+11.*uStorm); p.y += up; p.x += lean*.92+sin(uTime*.5+iAt.w*19.+age*5.)*.22*age; p.z += lean*.38+cos(uTime*.37+iAt.w*23.+age*4.)*.22*age;
      float size = .16+age*1.25, turn = id*6.28+uTime*.12*(id-.5); vec2 c = position.xy; vQ = c; c = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*c*size; vec4 v = viewMatrix*vec4(p,1.); v.xy += c; vA = smoothstep(0.,.08,age)*pow(1.-age,1.5)*(.62-.3*uStorm); vS = id; vW = p; gl_Position = projectionMatrix*v; }`, fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform float uTime; varying vec2 vQ; varying float vA, vS; varying vec3 vW;
    void main(){ float d = length(vQ); if (d > 1.) discard; vec4 n = texture2D(uNoise, vQ*.21+vS*3.7+vec2(0.,-uTime*.012)), f = texture2D(uNoise, vQ*.62+vS*5.1); float a = smoothstep(1.,.15, d+(n.r-.5)*.9+(f.g-.5)*.45)*vA; vec3 c = mix(vec3(.20,.24,.34), vec3(.50,.56,.68), clamp(.5+.6*vQ.y*.5+(n.g-.5)*.9,0.,1.)); gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); smoke.name = 'smoke'; smoke.frustumCulled = false; smoke.renderOrder = 3; if (C.length) group.add(smoke)
  return { group, bell, strike, update(dt) { swing(dt); smoke.material.uniforms.uStorm.value = ctx.weather?.storm || 0 } }
}
