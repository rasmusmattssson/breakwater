import * as THREE from 'three'
import { SKY } from './glsl.js'
import { STORM, uStorm } from './storm.js'

// Sky dome at blue hour: thin clouds edged by the moon, the moon itself, stars, a faint aurora in the
// north, and the reflection map made from it.
export function createSky(renderer, sun, noise) {
  const uniforms = { uNoise: { value: noise }, uTime: { value: 0 }, uEnv: { value: 0 }, uStorm }
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms, toneMapped: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position, 1.); gl_Position = p.xyww; gl_Position.z *= .999999; }',
    fragmentShader: /* glsl */`
      varying vec3 vD; uniform sampler2D uNoise; uniform float uTime, uEnv; ${SKY(sun)} ${STORM}
      float dens(vec2 p){
        vec2 q = mat2(.88,.47,-.47,.88)*p; vec2 w = texture2D(uNoise, q*.21).rg - .5; q += w*.35;
        float a = texture2D(uNoise, q*vec2(.30,.52)).r, b = texture2D(uNoise, q*vec2(.9,1.9)+.3).g, c = texture2D(uNoise, q*vec2(2.6,5.2)+.7).a, e = texture2D(uNoise, q*vec2(7.,12.)).a;
        return a*.60+b*.28+c*.13+e*.06;
      }
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      // stars: one per cell at most, on a cube map so they keep their size
      vec3 stars(vec3 d){
        vec3 a = abs(d); vec2 u = a.x > a.y && a.x > a.z ? d.yz/a.x+vec2(3.,sign(d.x)*7.) : a.y > a.z ? d.xz/a.y+vec2(11.,1.) : d.xy/a.z+vec2(17.,sign(d.z)*5.);
        vec3 s = vec3(0.); for (int k=0;k<2;k++){ float n = k == 0 ? 46. : 105.; vec2 g = u*n, id = floor(g), f = fract(g)-.5; float h = hash(id+float(k)*31.), on = step(k == 0 ? .86 : .80, h);
          vec2 o = (vec2(hash(id+3.1), hash(id+7.7))-.5)*.6; float r = length(f-o)*105./n, tw = .72+.28*sin(uTime*(1.2+h*3.)+h*90.); float br = pow(hash(id+9.2),4.);
          s += on*tw*(.10+br*1.5)*smoothstep(.115+br*.07,.0,r)*mix(vec3(.72,.84,1.), vec3(1.,.86,.70), hash(id+1.7)); }
        return s;
      }
      void main(){
        vec3 d = normalize(vD); float veil = uEnv > .5 || uStorm.x < .002 ? 0. : 1.-exp(-pow(90.*uStorm.y, 1.35)); vec3 snow = veil > 0. ? stormTone(d, gusts(cameraPosition+d*7.)*.62+gusts(cameraPosition+d*19.+vec3(9.,0.,4.))*.38) : vec3(0.);
        if (veil > .996) { gl_FragColor = vec4(snow, 1.); return; } // nothing of the sky comes through: do not work it out
        vec3 c = skyBase(d); float mu = max(dot(d,SUN),0.);
        if (d.y > .004) {
          vec2 f = normalize(d.xz); float az = dot(f, DUSK)*.5+.5;
          // aurora: slow curtains over the town, never brighter than the moonlit clouds
          float nn = smoothstep(.15,.75,-f.y+.10*f.x), x = atan(f.x,-f.y); vec2 w = texture2D(uNoise, vec2(x*.23+uTime*.0016,.31)).rg-.5;
          float base = .20+w.x*.22+.03*sin(x*5.+uTime*.05), ray = texture2D(uNoise, vec2(x*1.9+w.y*.7+uTime*.0035,.12+d.y*.05)).b, up = (d.y-base);
          float cur = smoothstep(-.012,.02,up)*exp(-max(up,0.)*(5.2+ray*3.))*(.25+1.1*smoothstep(.38,.72,ray))*smoothstep(.30,.62,texture2D(uNoise, vec2(x*.31-uTime*.0012,.77)).g);
          vec3 aur = mix(vec3(.05,.50,.30), vec3(.16,.22,.55), smoothstep(.0,.30,up))*cur*nn*.62;
          vec2 p = d.xz/(d.y+.14)*.34 + uTime*vec2(.0011,.0005); vec2 sd = normalize(SUN.xz);
          float a = dens(p), b = dens(p + sd*.05), cov = smoothstep(.525,.72,a), rim = clamp((a-b)*5.+.45,0.,1.);
          float hz = smoothstep(.0,.13,d.y);
          c += (stars(d)*smoothstep(.10,.38,d.y)*(1.-cov)*(1.-uEnv) + aur)*(1.-cov*.85);
          vec3 lit = mix(vec3(.105,.155,.275), vec3(.44,.58,.86), pow(mu,3.)), shd = mix(vec3(.036,.066,.140), vec3(.10,.15,.27), pow(mu,3.));
          lit = mix(lit, vec3(.52,.25,.22), pow(az,5.)*smoothstep(.55,.05,d.y)*.85); shd = mix(shd, vec3(.17,.10,.16), pow(az,5.)*smoothstep(.55,.05,d.y)*.8);
          c = mix(c, mix(shd, lit, rim), cov*hz*.82);
          float v = texture2D(uNoise, p*vec2(.12,.75)+.11).b; c = mix(c, vec3(.13,.19,.32)*(.7+.9*mu), smoothstep(.52,.86,v)*.26*hz);
          // the moon, a day or two before full
          vec3 X = normalize(cross(vec3(0.,1.,0.), SUN)), Y = cross(SUN, X); vec2 m = vec2(dot(d,X), dot(d,Y))/.0205; float r = length(m);
          if (r < 1.25 && mu > .9) { float edge = smoothstep(1.,.955,r); vec2 q = m*.21+.37; float mar = texture2D(uNoise, q).r*.7+texture2D(uNoise, q*2.7).g*.3; float z = sqrt(max(0.,1.-r*r)), l = smoothstep(-.05,.42,dot(vec3(m,z), normalize(vec3(-.62,.18,.78))));
            c = mix(c, vec3(1.75,1.80,1.86)*mix(.50,1.12,smoothstep(.40,.60,mar))*(.05+.95*l), edge*(1.-uEnv)*(1.-cov*.35)); }
          c += (1.-uEnv)*(1.-cov*.5)*vec3(.42,.56,.80)*(pow(mu,1800.)*.55+pow(mu,420.)*.16);
        }
        // what lies below the horizon, for reflections and distant haze: snow and dark water
        vec3 low = mix(vec3(.070,.105,.175), skyBase(normalize(vec3(d.x,.02,d.z)))*.60, smoothstep(-.35,-.0,d.y));
        c = mix(low, c, smoothstep(-.02,.004,d.y));
        gl_FragColor = vec4(mix(c*mix(.80, 1., uEnv), snow, veil), 1.); // the eye sees the sky a little darker than it lights the snow
      }`,
  })
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); dome.frustumCulled = false; dome.renderOrder = 5
  // reflection map: the same sky without the moon's disc, which the moonlight already provides
  const s = new THREE.Scene(), d2 = new THREE.Mesh(dome.geometry, mat); d2.frustumCulled = false; s.add(d2)
  uniforms.uEnv.value = 1
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(s, 0, 0.1, 10).texture; pm.dispose()
  uniforms.uEnv.value = 0
  return { dome, env, uniforms }
}

export function createSun(sun, box) {
  const light = new THREE.DirectionalLight(new THREE.Color(...sun.color), sun.intensity), dir = new THREE.Vector3(...sun.dir)
  const cam = light.shadow.camera, target = box.getCenter(new THREE.Vector3())
  light.position.copy(target).addScaledVector(dir, 150); light.target.position.copy(target); light.castShadow = true
  light.updateMatrixWorld(); light.target.updateMatrixWorld()
  // fit the shadow box tightly round the playable space, as the moon sees it
  const m = new THREE.Matrix4().lookAt(light.position, light.target.position, new THREE.Vector3(0, 1, 0)).setPosition(light.position).invert(), b = new THREE.Box3(), v = new THREE.Vector3()
  for (let i = 0; i < 8; i++) b.expandByPoint(v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(m))
  Object.assign(cam, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: 1, far: -b.min.z + 5 }); cam.updateProjectionMatrix()
  light.shadow.mapSize.set(4096, 2048); light.shadow.bias = -0.0002; light.shadow.normalBias = 0.035; light.shadow.radius = 1.6
  cam.layers.enable(2) // layer 2: simple shapes that only cast shadows
  // the box keeps its size and moves with whoever looks, in whole steps of the shadow picture, so edges stand still
  const right = new THREE.Vector3().setFromMatrixColumn(light.matrixWorld, 0), up = new THREE.Vector3(), at = new THREE.Vector3(), ahead = new THREE.Vector3(), look = new THREE.Matrix4().lookAt(light.position, target, new THREE.Vector3(0, 1, 0))
  right.setFromMatrixColumn(look, 0); up.setFromMatrixColumn(look, 1); const sx = (cam.right - cam.left) / 4096, sy = (cam.top - cam.bottom) / 2048, size = box.getSize(new THREE.Vector3()).multiplyScalar(0.5), { clamp } = THREE.MathUtils
  light.follow = (camera, area) => {
    camera.getWorldDirection(ahead); const h = Math.hypot(ahead.x, ahead.z) || 1, side = (p, a, b, s) => (b - a <= s * 2 ? (a + b) / 2 : clamp(p, a + s, b - s))
    at.set(side(camera.position.x + ahead.x / h * 20, area.min.x, area.max.x, size.x), target.y, side(camera.position.z + ahead.z / h * 14, area.min.z, area.max.z, size.z))
    const r = at.dot(right), u = at.dot(up); at.addScaledVector(right, Math.round(r / sx) * sx - r).addScaledVector(up, Math.round(u / sy) * sy - u)
    light.target.position.copy(at); light.position.copy(at).addScaledVector(dir, 150); light.updateMatrixWorld(); light.target.updateMatrixWorld()
  }
  return light
}
