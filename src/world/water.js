import * as THREE from 'three'
import { bakeMaterial, drawTo } from './bake.js'
import { NOISE, SKY } from './glsl.js'
import { HAZE } from './surface.js'
import { ARENA, SHIP } from './const.js'

// Harbour water: moving ripples over a mirror, a path of moon glitter, and ice: packed along the walls, single floes further out.
export function createWater(renderer, tex, sun, shared, mirror) {
  const wave = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 })
  const bake = bakeMaterial(`precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${NOISE}
    float h(vec2 u){ float a = 0., k = 1.; vec2 f = vec2(4.); for (int i=0;i<5;i++){ vec2 w = vec2(gn(u*f,f,401+i), gn(u*f,f,411+i))*.35; float n = gn(u*f+w,f,421+i); a += (1.-abs(n)*1.9)*k; k *= .52; f *= 2.; } return a; }
    void main(){ float e = 1./512.; float c = h(vUv); vec2 g = vec2(h(vUv+vec2(e,0.))-c, h(vUv+vec2(0.,e))-c)/e; vec2 w = vec2(gn(vUv*8.,vec2(8.),431), gn(vUv*8.,vec2(8.),432)); vec3 f = cells(vUv*7.+w*.22,vec2(7.),433,.9); o = vec4(clamp(.5-g*.022,0.,1.), clamp(f.z,0.,1.), clamp(f.y*2.2,0.,1.)); }`)
  drawTo(renderer, bake, wave); bake.dispose()
  const Y = ARENA.water, B = SHIP, Q = ARENA.quay
  const mat = new THREE.ShaderMaterial({
    uniforms: { uWave: { value: wave.texture }, uNoise: { value: tex.noise }, ...mirror.uniforms, ...shared },
    vertexShader: 'varying vec3 vWP; void main(){ vWP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWP,1.); }',
    fragmentShader: /* glsl */`
      varying vec3 vWP; uniform sampler2D uWave, uNoise, uMir; uniform mat4 uMirM; uniform float uHaze, uTime; ${SKY(sun)} ${HAZE}
      vec2 slope(vec2 p, float t, float far){
        vec2 a = texture2D(uWave, p/11.+t*vec2(.011,.006)).xy-.5, b = texture2D(uWave, mat2(.8,.6,-.6,.8)*p/4.3+t*vec2(-.021,.017)).xy-.5, c = texture2D(uWave, mat2(.6,-.8,.8,.6)*p/1.7+t*vec2(.043,.031)).xy-.5;
        return a*1.0+b*.75*far+c*.5*far*far;
      }
      void main(){
        vec2 p = vWP.xz; vec3 v = cameraPosition-vWP; float dist = length(v); v /= dist; float far = 1./(1.+dist*.012);
        // the pocket between quay and ship is calmer
        float calm = smoothstep(${(B.x + 6).toFixed(1)},${(B.x + 1).toFixed(1)},abs(p.x))*step(p.y,${(B.z0 + 0.2).toFixed(2)}); vec2 s = slope(p, uTime, far)*mix(.42,.20,calm);
        vec3 n = normalize(vec3(s.x,1.,s.y)); float nv = max(dot(n,v),.02), F = .02+.98*pow(1.-nv,5.)*mix(.92,.72,smoothstep(20.,300.,dist));
        vec4 mp = uMirM*vec4(vWP,1.); vec2 mu = mp.xy/mp.w + s*vec2(.16,.30)*(.25+.75*far); vec3 mir = min(textureLod(uMir, mu, mix(.6,2.4,1.-far)).rgb, vec3(10.));
        // sun glitter: many small facets, wider with distance
        vec3 h = normalize(v+SUN); float nh = max(dot(n,h),0.), a = mix(.055,.20,1.-far); a *= a; float dn = nh*nh*(a*a-1.)+1.; float spec = a*a/(3.1416*dn*dn)*.25/max(nv*.5+.12,.1);
        float vh = max(dot(v,h),0.), glint = spec*(.02+.98*pow(1.-vh,5.))*(1.-calm);
        float up = max(dot(v.xz,-normalize(SUN.xz)),0.);
        vec3 deep = vec3(.004,.011,.020)+vec3(.006,.015,.024)*(.5+s.x+s.y)*.8 + vec3(.006,.012,.018)*up;
        vec3 c = mix(deep, mir, F) + min(SUN_E*glint*1.5, vec3(3.6,4.3,5.2));
        // ice: plates with snow on them, close together along the walls and thinner with distance
        float wall = p.y-${Q.toFixed(2)}, bx = max(abs(p.x)-${(B.x + 1).toFixed(1)}, max(${B.z0.toFixed(1)}-p.y, p.y-${B.z1.toFixed(1)})), edge = min(max(wall,0.), max(bx,0.));
        vec2 q = p/24.+vec2(uTime*.00022, sin(uTime*.11)*.0006); vec4 f = texture2D(uWave, q), f2 = texture2D(uWave, q*2.9+.37); vec4 nz = texture2D(uNoise, p*.23), nb = texture2D(uNoise, p*.013+.2);
        float pack = .78*exp(-edge*.10)+smoothstep(.45,.75,nb.r)*.55*exp(-dist*.004), gap = mix(.62,.10,clamp(pack,0.,1.))+(nz.a-.5)*.10, one = smoothstep(gap,gap+.05,f.a)*step(1.-pack*1.25,fract(f.b*7.3+.21)); float gap2 = gap+.12, two = smoothstep(gap2,gap2+.07,f2.a)*step(1.-pack*.9,fract(f2.b*5.1+.4))*(1.-one);
        float ice = max(one,two*.9), rim = one*smoothstep(gap+.16,gap+.04,f.a), snow = ice*smoothstep(.30,.52,nz.r+.22*(1.-rim));
        vec3 day = SUN_E*SUN.y*.3183+skyBase(vec3(.2,.8,.2))*.9+vec3(.012,.016,.024); vec3 sheet = mix(vec3(.16,.24,.29), vec3(.70,.75,.82)*(.8+.3*nz.g), snow)*day; sheet += rim*vec3(.10,.17,.20)*day;
        c = mix(c, sheet, ice*.96); c *= 1.-.55*(1.-ice)*smoothstep(gap-.10,gap,f.a)*step(1.-pack*1.25,fract(f.b*7.3+.21));
        gl_FragColor = vec4(haze(c, vWP, cameraPosition), 1.);
      }`,
  })
  const g = new THREE.PlaneGeometry(2400, 1200, 24, 12).rotateX(-Math.PI / 2).translate(0, Y, Q - 0.3 + 600), mesh = new THREE.Mesh(g, mat); mesh.name = 'water'
  mesh.onBeforeRender = (r, s, camera) => mirror.render(camera)
  return mesh
}
