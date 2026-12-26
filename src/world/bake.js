import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { NOISE } from './glsl.js'

// Paints the surface textures on the graphics card at load, and adds the ones that come from Blender (blender/port_surfaces.py).

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
export const bakeMaterial = (frag, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT.replace('varying', 'out'), fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra })

export function drawTo(renderer, material, target, layer = 0) {
  const q = drawTo.q ||= new FullScreenQuad(), old = renderer.getRenderTarget(), ac = renderer.autoClear
  q.material = material; renderer.autoClear = false
  renderer.setRenderTarget(target, layer); q.render(renderer)
  renderer.setRenderTarget(old); renderer.autoClear = ac
}

// Size in metres of one repeat of each layer (see L in geo.js); 9 is asphalt, 10 is a slab of wet dirt and moss
// From 11 on they come from Blender: painted, boards, plate, cast, rock, litter, ballast, bark, end (layer in the picture = L - 2)
export const TILE = [2, 2, 1.5, 4, 1.2, 0.8, 1, 3, 1.5, 2.6, 3, 1.6, 1.6, 2, 2.4, 2, 2, 1.4, 1, 1]
const LAYERS = TILE.length, OURS = 11, INSTEAD = [7, 4, 0, 3, 3, 10, 9, 4, 4] // what stands in when the pictures are missing (?models=code)

const SURFACES = /* glsl */`
struct S { vec3 c; float m; float h; float r; }; // colour, mask, height in mm, roughness
S surf(int L, vec2 u){
  S s; s.c = vec3(.5); s.m = .5; s.h = 0.; s.r = .5;
  float T = TILE[L];
  if (L == 0) { // painted steel: flat colour with fine scratches, chalking and orange peel
    float big = fbm(u*4., vec2(4.), 5, 1), fine = fbm(u*48., vec2(48.), 4, 9);
    float scr = 0.; for (int i=0;i<3;i++){ vec2 q = mat2(1.,float(i)-1.,-(float(i)-1.),1.)*u; float l = gn(q*vec2(6.,220.), vec2(6.,220.), 20+i); scr += smoothstep(.42,.6,l)*smoothstep(-.1,.35,gn(u*7.,vec2(7.),40+i)); }
    s.c = vec3(.5)*(1.+big*.28+fine*.12) + scr*.05; s.m = clamp(.5+fbm(u*5.,vec2(5.),7,3)*.95+fine*.25,0.,1.);
    s.h = fine*.05 + fbm(u*2.,vec2(2.),3,5)*2.2 - scr*.03; s.r = .42+big*.25+fine*.12+scr*.12;
  } else if (L == 1) { // rust
    float a = fbm(u*6.,vec2(6.),7,11), b = fbm(u*30.,vec2(30.),5,12), c = cells(u*46.+a*2.,vec2(46.),13,1.).x;
    s.c = mix(vec3(.17,.065,.028), vec3(.40,.165,.052), smoothstep(-.3,.35,a+b*.5)); s.c = mix(s.c, vec3(.075,.04,.03), smoothstep(.05,.4,b-a*.4)); s.c = mix(s.c, vec3(.52,.27,.10), smoothstep(.22,.5,b)*.5);
    s.m = clamp(.5+a,0.,1.); s.h = b*.9+a*1.2-c*.35; s.r = .86+b*.12;
  } else if (L == 2) { // galvanised steel
    vec3 v = cells(u*34.,vec2(34.),21,1.); float a = fbm(u*5.,vec2(5.),6,22), sc = smoothstep(.3,.6,gn(u*vec2(5.,300.),vec2(5.,300.),23));
    s.c = vec3(.47,.49,.51)*(.90+v.z*.15+a*.3)-sc*.05; s.m = clamp(.5+a*.9,0.,1.); s.h = a*.5+sc*.05; s.r = .42+v.z*.08+a*.25;
  } else if (L == 3) { // cast concrete: pores, form marks, stains
    float a = fbm(u*3.,vec2(3.),7,31), b = fbm(u*24.,vec2(24.),5,32), st = fbm(u*vec2(14.,2.),vec2(14.,2.),5,33);
    vec3 p = cells(u*70.,vec2(70.),34,1.); float pore = smoothstep(.20,.06,p.x)*step(.86,p.z)*smoothstep(-.1,.3,gn(u*5.,vec2(5.),37));
    float crack = smoothstep(.012,.0,cells(u*3.+vec2(a,b)*.5,vec2(3.),35,1.).y)*smoothstep(0.,.25,gn(u*2.,vec2(2.),36));
    s.c = vec3(.42,.40,.37)*(1.+a*.45+b*.22+st*.25); s.c *= 1.-pore*.4-crack*.5; s.m = clamp(.5+a+st*.4,0.,1.);
    s.h = b*.5+a*1.6-pore*2.-crack*3.; s.r = .82+b*.12-a*.1;
  } else if (L == 4) { // sawn timber, grain along u
    float w = gn(u*vec2(2.,5.),vec2(2.,5.),41)*.8, g = fbm(vec2(u.x*3.,u.y*38.+w*3.),vec2(3.,38.),6,42), f = fbm(u*vec2(12.,190.),vec2(12.,190.),3,43);
    vec3 k = cells(u*vec2(2.,4.),vec2(2.,4.),44,1.); float ring = sin(k.x*60.+g*5.)*smoothstep(.22,.0,k.x)*step(.55,k.z), knot = smoothstep(.07,.03,k.x)*step(.55,k.z);
    s.c = mix(vec3(.30,.195,.105),vec3(.50,.36,.215),smoothstep(-.35,.35,g+f*.5)); s.c = mix(s.c, vec3(dot(s.c,vec3(.33)))*vec3(1.02,1.,.96), .30+gn(u*3.,vec2(3.),45)*.3); s.c *= 1.+ring*.12-knot*.6;
    float split = smoothstep(.36,.5,gn(vec2(u.x*3.,u.y*60.),vec2(3.,60.),46)); s.c *= 1.-split*.45; s.m = clamp(.5+g*.8,0.,1.); s.h = g*.6+f*.35-split*1.4; s.r = .78+f*.15;
  } else if (L == 5) { // rubber and dark plastic
    float a = fbm(u*8.,vec2(8.),6,51), b = fbm(u*90.,vec2(90.),2,52); s.c = vec3(.5)*(1.+a*.5+b*.15); s.m = clamp(.5+a,0.,1.); s.h = b*.18+a*.4; s.r = .72+a*.25;
  } else if (L == 6) { // tarpaulin: woven, creased
    vec2 q = u*180.; float wv = sin(q.x*3.14159)*sin(q.y*3.14159), cr = ridge(u*4.,vec2(4.),4,61), a = fbm(u*5.,vec2(5.),6,62);
    s.c = vec3(.5)*(1.+a*.4+wv*.05+(cr-.5)*.2); s.m = clamp(.5+a,0.,1.); s.h = cr*7.+a*3.+wv*.06; s.r = .58+a*.3;
  } else if (L == 7) { // chalky cladding paint with run marks
    float a = fbm(u*3.,vec2(3.),6,71), run = fbm(u*vec2(60.,2.),vec2(60.,2.),5,72), f = fbm(u*50.,vec2(50.),4,73);
    s.c = vec3(.5)*(1.+a*.3+run*.42+f*.12); s.m = clamp(.5+a*.75+run*.45+f*.3,0.,1.); s.h = f*.12+a*.8; s.r = .60+run*.25+a*.15;
  } else if (L == 8) { // cardboard and sacking
    float a = fbm(u*5.,vec2(5.),6,81), fl = sin(u.y*T*2400.)*.5, f = fbm(u*vec2(30.,120.),vec2(30.,120.),3,82); s.c = vec3(.5)*(1.+a*.35+f*.18); s.m = clamp(.5+a,0.,1.); s.h = a*1.2+f*.15+fl*.02; s.r = .85+f*.08;
  } else if (L == 9) { // asphalt: stones in worn binder
    vec3 v = cells(u*150.,vec2(150.),91,1.), v2 = cells(u*70.,vec2(70.),92,1.); float a = fbm(u*4.,vec2(4.),6,93), f = fbm(u*60.,vec2(60.),3,94);
    float st = smoothstep(.02,.16,v.y), st2 = smoothstep(.05,.2,v2.y)*step(.62,v2.z);
    float stone = max(st*step(.35,v.z), st2); s.c = mix(vec3(.10,.10,.105), mix(vec3(.21,.205,.20),vec3(.36,.345,.32),v.z*v.z), stone*(.55+a*.6)); s.c *= 1.+a*.35;
    s.m = clamp(.5+a*.8+f*.3,0.,1.); s.h = stone*1.5*(.6+v.z*.6)+a*2.5+f*.5; s.r = .80-stone*.12+f*.1;
  } else { // dirt and grit
    float a = fbm(u*5.,vec2(5.),7,101), f = fbm(u*60.,vec2(60.),4,102); vec3 v = cells(u*60.,vec2(60.),103,1.); float p = smoothstep(.3,.1,v.x)*step(.7,v.z);
    s.c = mix(vec3(.17,.135,.10),vec3(.29,.245,.19),smoothstep(-.3,.3,a+f*.4)); s.c = mix(s.c,vec3(.35,.33,.30)*(.6+v.z*.5),p*.7); s.m = clamp(.5+a,0.,1.); s.h = a*4.+f*1.+p*3.; s.r = .9;
  }
  return s;
}
`

export function bakeSurfaces(renderer, set, size = 1024, maps) {
  const opt = { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 }
  const alb = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, { ...opt, colorSpace: THREE.SRGBColorSpace }), nrm = new THREE.WebGLArrayRenderTarget(size, size, LAYERS, opt)
  const mat = bakeMaterial(/* glsl */`precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform int layer; uniform bool normals; const float TILE[${LAYERS}] = float[](${TILE.map((v) => v.toFixed(2)).join(',')});
    ${NOISE} ${SURFACES}
    void main(){
      S s = surf(layer, vUv);
      if (!normals) { o = vec4(clamp(s.c,0.,1.), s.m); return; }
      float e = 1./${size.toFixed(1)}, k = .001/(TILE[layer]*e);
      vec2 g = vec2(surf(layer, vUv+vec2(e,0.)).h - s.h, surf(layer, vUv+vec2(0.,e)).h - s.h) * k;
      vec3 n = normalize(vec3(-g, 1.));
      o = vec4(n.xy*.5+.5, clamp(s.r,.03,1.), clamp(.5+s.h*.12,0.,1.));
    }`, { layer: { value: 0 }, normals: { value: false } })
  // mipmaps once at the end instead of after every layer
  for (const [t, n] of [[alb, false], [nrm, true]]) {
    mat.uniforms.normals.value = n
    for (let i = 0; i < LAYERS; i++) { t.texture.generateMipmaps = i === LAYERS - 1; mat.uniforms.layer.value = i < OURS ? i : INSTEAD[i - OURS]; drawTo(renderer, mat, t, i) }
  }
  mat.dispose()
  // the pictures from Blender are unpacked beside the main thread and follow a moment later, long before the first picture is shown
  const ready = !set?.color ? Promise.resolve() : Promise.all(['color', 'normal', 'data'].map((k) => maps?.[k] || createImageBitmap(set[k].image, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))).then((got) => {
    const [c, n, d] = got.map((b, i) => { const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.needsUpdate = true; return t })
    const put = bakeMaterial(`precision highp float; out vec4 o; uniform sampler2D c, n, d; uniform int k; uniform bool normals;
      void main(){ ivec2 p = ivec2(gl_FragCoord.xy)+ivec2(0, k*${size}); vec4 D = texelFetch(d, p, 0); o = normals ? vec4(texelFetch(n, p, 0).xy, D.g, D.b) : vec4(texelFetch(c, p, 0).rgb, D.r); }`, { c: { value: c }, n: { value: n }, d: { value: d }, k: { value: 0 }, normals: { value: false } })
    for (const [t, isN] of [[alb, false], [nrm, true]]) for (let i = OURS; i < LAYERS; i++) { t.texture.generateMipmaps = i === LAYERS - 1; put.uniforms.k.value = i - OURS; put.uniforms.normals.value = isN; drawTo(renderer, put, t, i) }
    put.dispose(); for (const t of [c, n, d]) { t.dispose(); t.image.close() }
  }).catch((e) => console.error('[world] the surfaces from Blender are missing', e))
  return { albedo: alb.texture, normal: nrm.texture, ready }
}

/** One small tiling texture of assorted noise: r broad, g broad (other seed), b streaks, a fine. */
export function bakeNoise(renderer, size = 512) {
  const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 })
  const m = bakeMaterial(`precision highp float; precision highp int; in vec2 vUv; out vec4 o; ${NOISE}
    void main(){ o = clamp(.5 + vec4(fbm(vUv*4.,vec2(4.),7,201), fbm(vUv*4.,vec2(4.),7,211), fbm(vUv*vec2(32.,3.),vec2(32.,3.),5,221), fbm(vUv*24.,vec2(24.),4,231))*vec4(1.15,1.15,1.2,1.1), 0., 1.); }`)
  drawTo(renderer, m, t); m.dispose()
  return t.texture
}
