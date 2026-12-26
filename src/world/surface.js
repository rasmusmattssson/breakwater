import { VILLAGE } from './const.js' // in the village snow is laid on wood and stone by hand (village-look.js, DRY)
import * as THREE from 'three'
import { TILE } from './bake.js'
import { SKY } from './glsl.js'
import { SNOW } from './snow.js'
import { WH } from './const.js'
import { STORM } from './storm.js'

// One material for everything solid. It reads what kind of surface a vertex belongs to and then
// weathers it: chipped edges, rust, run marks, splashed dirt at the foot, dust on top.

export const UP_IN = /* glsl */`
// 1 under the warehouse roof, 0 outside
float indoor(vec3 p){ vec2 q = abs(p.xz) - vec2(${WH.x.toFixed(1)}, ${WH.z.toFixed(1)}); return smoothstep(.15,-.15,max(q.x,q.y))*step(p.y, ${(WH.ridge).toFixed(1)}); }
`
export const TANGENT = /* glsl */`
vec3 bump(vec3 n, vec3 p, vec2 uv, vec2 t){
  vec3 q0 = dFdx(p), q1 = dFdy(p); vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 q1p = cross(q1, n), q0p = cross(n, q0), T = q1p*s0.x + q0p*s1.x, B = q1p*s0.y + q0p*s1.y;
  float det = max(dot(T,T), dot(B,B)), sc = det == 0. ? 0. : inversesqrt(det);
  return normalize(T*sc*t.x + B*sc*t.y + n);
}
`
/** Haze that takes the colour of the sky behind it, so the far shore melts into the horizon. */
export const HAZE = /* glsl */`
${STORM}
vec3 haze(vec3 col, vec3 wp, vec3 cam){
  vec3 d = wp - cam; float l = length(d); d /= max(l, 1e-4);
  float low = exp(-max(wp.y,0.)*.012), f = 1. - exp(-pow(l*uHaze*low, 1.35));
  vec3 h = skyBase(normalize(vec3(d.x, max(d.y,0.)*.6+.015, d.z)))*.86;
  return stormed(mix(col, h, f), wp, cam);
}
`

export function createSurface(tex, sun, shared) {
  const U = { uAlb: { value: tex.albedo }, uNrm: { value: tex.normal }, uNoise: { value: tex.noise }, uSign: { value: tex.signs }, uFir: { value: tex.fir }, uPrint: { value: tex.prints }, ...shared }
  const make = (o = {}) => {
    const m = new THREE.MeshStandardMaterial({ ...(o.params || {}) })
    m.defines = { ...m.defines, ...(o.defines || {}) }
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, o.uniforms || {})
      sh.vertexShader = sh.vertexShader.replace('#include <common>', /* glsl */`#include <common>
        attribute vec4 aTint, aSurf, aEdge; varying vec3 vTint; flat varying vec4 vSurf; varying vec4 vEdge; varying vec3 vWP, vWN; varying vec2 vSUv;
        ${o.vertHead || ''}`)
        .replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
        vTint = aTint.rgb*aTint.rgb; vSurf = aSurf; vEdge = aEdge; vSUv = uv;
        #ifdef USE_INSTANCING
          vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
        #else
          vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * normal;
        #endif
        ${o.vertMain || ''}`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
        precision highp sampler2DArray; uniform sampler2DArray uAlb, uNrm, uPrint; uniform sampler2D uNoise, uSign, uFir; uniform float uHaze;
        varying vec3 vTint; flat varying vec4 vSurf; varying vec4 vEdge; varying vec3 vWP, vWN; varying vec2 vSUv;
        const float TILE[${TILE.length}] = float[](${TILE.map((v) => v.toFixed(2)).join(',')});
        ${SKY(sun)} ${SNOW} ${UP_IN} ${TANGENT} ${HAZE} ${o.fragHead || ''}
        vec3 gCol, gGlow, gLean; vec2 gBump; float gRough, gMetal, gFold; vec3 gFace;
        // Snow has a height here (gLie, metres): the normal is taken from it, so it ends in a thick soft rim instead of a painted line.
        // It covers what faces the open sky, hangs over top edges, fills the corner at the foot of walls and packs against the windy side of ledges.
        float gLie; vec3 raised(vec3 n, vec3 p, float h){ vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 g = sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }
        void snowOn(vec3 wn, vec4 big, vec4 mid, float k){
          float h = -1., thick = .03, rim = .045; vec2 qs = vec2(vWP.x+vWP.z, vWP.y); float flat_ = smoothstep(.45,.75,abs(wn.y)); // h over 0: snow. In metres near the rim
          vec4 soft = mix(texture(uNoise, qs*.43), texture(uNoise, vWP.xz*.43), flat_); float heap = .5+.20*sin(qs.x*1.7)+.17*sin(qs.x*3.1+1.3)+.10*sin(qs.x*6.7+.6)+.05*sin(qs.x*14.3);
          vec4 f = mix(texture(uNoise, qs*1.7), texture(uNoise, vWP.xz*1.7), flat_), g = mix(texture(uNoise, qs*6.3), texture(uNoise, vWP.xz*6.3), flat_); float lump = (f.r-.5)*.75+(g.g-.5)*.30;
          if (k > 5.) { h = 1.; lump = lump*.8+(big.r-.5)*.8; } // a heap that is snow all through
          else if (wn.y > .12) { h = ((wn.y-.34)*1.5+(soft.r-.5)*.9+lump*.35)*.075; float e = min(min(vEdge.x,vEdge.z),min(vEdge.y,vEdge.w)), wide = min(vEdge.x+vEdge.z, vEdge.y+vEdge.w); h = min(h, e*.8+.004+.012*lump+step(8.5,e)); h -= .10*(1.-openAt(vWP, .16)*k); thick = mix(.014, .034, smoothstep(.04,.4,wide)); }
          else if (wn.y > -.2) {
            float low = vEdge.x < 8.5 ? vEdge.w : 9., ty = vWP.y+low;
            if (low < .20 && vEdge.x+vEdge.z > .10 && vEdge.y+vEdge.w > .10) { // the lip: long tongues where much lies on top
              float q0 = qs.x+ty*3.7, t = .5+.22*sin(q0*4.3)+.16*sin(q0*7.9+1.)+.10*sin(q0*13.7+2.), u = .5+.24*sin(q0*23.+.4)+.18*sin(q0*41.)+.08*sin(q0*71.); float l = .008+.11*smoothstep(.45,1.0,t)*(.5+u*.6)+.036*u+.008*lump-low-.05*(1.-smoothstep(.10,.45,vEdge.x+vEdge.z));
              if (l > -.05) { l -= ty > 8.6 ? 0. : .2*(1.-smoothstep(.16,.05, textureLod(uTop, topUv(vWP.xz-wn.xz*.10), 0.).r-ty)); if (l > h) { h = l; thick = .030; } }
            }
            float ft = .025+.20*smoothstep(.35,1.0,heap)+.05*heap+.014*lump-vWP.y; if (ft > -.05 && vWP.y > -.3) { ft -= .3*(1.-openAt(vec3(vWP.x+wn.x*.4, .05, vWP.z+wn.z*.4), .12)); if (ft > h) { h = ft; thick = .045; } }
float wind = dot(wn.xz, vec2(-.93,-.37)); if (wind > .2) { float ed = min(min(vEdge.x,vEdge.z),min(vEdge.y,vEdge.w)), st = (soft.r*.50+big.r*.30+lump*.10-.86+.08*smoothstep(.2,.9,wind)+.44*exp(-ed*9.)*smoothstep(.05,.22,min(vEdge.x+vEdge.z, vEdge.y+vEdge.w)))*.20; // blown against edges and into corners, never loose in the middle of a wall
 if (st > -.02 && st > h) { st -= .1*(1.-openAt(vec3(vWP.x+wn.x*.5, vWP.y, vWP.z+wn.z*.5), .1)); if (st > h) { h = st; thick = .012; rim = .006; } } }
          }
          float sn = smoothstep(-.001,.005,h);
          gCol *= 1.-.34*smoothstep(-rim,-.002,h)*(1.-sn); gLie = 0.; // the shadow in the corner under the rim
          if (sn > .003) { float up = smoothstep(.0, 1., clamp(h/(thick*1.5),0.,1.)); gLie = sn*thick*(up+.30*lump); gCol = mix(gCol, snowTone(big.r, f.a)*mix(.80,1.,up), sn); gRough = mix(gRough, .92, sn); gMetal *= 1.-sn; gBump = mix(gBump, (g.rg-.5)*.35, sn); gGlow += SUN_E*crystals(vWP, wn, cameraPosition)*sn*1.6; }
        }
        // wrapping paper, ribbon and sweets. id: 0 plain foil, 1 stripes, 2 dots, 3 stars, 4 checks, 5 zigzag, 6 candy cane, 7 satin ribbon, 8 ice, 9 snow, 10 polished ball
        void wrapping(float id, vec2 uv, vec3 tint, vec4 mid){
          vec3 c = tint; float r = .42, met = 0., m = 0.; vec2 b = vec2(0.);
          float w = max(fwidth(uv.x), fwidth(uv.y))*1.2; gGlow = vec3(0.); gFold = 0.;
          if (id < 5.5) { // printed paper (prints.js): fold lines, edges rubbed white, a strip of tape
            float pr = id < .5 ? 2. : id < 1.5 ? 0. : id < 2.5 ? 7. : id < 3.5 ? 3. : id < 4.5 ? 4. : 5.; bool light = dot(tint,vec3(.3,.6,.1)) > .30; bool box = vEdge.x < 8.5, end = box && abs(gFace.x) > .5; float dog = box ? min(vEdge.x,vEdge.z)-min(vEdge.y,vEdge.w)*(.90+.2*texture(uNoise, uv*.33+.11).g) : 1., seam = box ? (vEdge.y-vEdge.w)*.5 : 9.; bool flap = end && dog < 0.; // the ends: two side flaps under a top and a bottom flap, so the print turns there
            vec2 pu = uv/.42, px = dFdx(pu), py = dFdy(pu); vec4 k = flap ? textureGrad(uPrint, vec3(pu.yx, pr), px.yx, py.yx) : textureGrad(uPrint, vec3(pu, pr), px, py), f = texture(uNoise, uv*3.1), g = texture(uNoise, uv*.9+.3);
            float e = min(min(vEdge.x,vEdge.z),min(vEdge.y,vEdge.w)), rub = smoothstep(.016,.001,e-.020*(f.a-.35)*g.r)*.8+smoothstep(.72,.80,f.r*.6+g.g*.45)*.6; rub = clamp(rub,0.,1.);
            c *= .84+.32*f.g; c = mix(c, light ? vec3(.36,.030,.040) : vec3(.58,.53,.42), k.r*(1.-rub)); c = mix(c, light ? vec3(.03,.115,.06) : vec3(.62,.42,.14), k.g*(1.-rub)); float foil = k.b*step(.01,k.g)*(1.-rub); met = foil*.9; r = mix(.40+.16*(f.b-.5), .20+.1*f.b, foil); c = mix(c, vec3(.58,.56,.52)*(.8+.3*f.r), rub*.7); r = mix(r,.8,rub);
            vec2 cr = abs(fract(uv*vec2(2.3,1.9)+(g.rg-.5)*.18)-.5), dc = smoothstep(.018+w, 0., cr); b = (f.rg-.5)*.24+(g.rg-.5)*.30+dc*(f.ba-.3)*.7; c *= 1.-.16*max(dc.x,dc.y)*g.b;
            if (vEdge.x < 8.5) { // the shape of a wrapped box: round edges, folded ends, dents, paper that is not quite tight. In metres
              float R = .016, q = max(0., R-e); gFold = -(R-sqrt(max(0.,R*R-q*q))); vec4 lo = texture(uNoise, uv*.33+.11); gFold += (lo.r-.5)*.022*smoothstep(0.,.10,e)+(g.b-.5)*.007*smoothstep(0.,.05,e)-.0016*max(dc.x,dc.y)*g.b;
              if (end) { float up = smoothstep(-.0025-w,.0025+w,dog), mid2 = step(0.,dog); gFold += .0045*up+.0022*smoothstep(-w-.002,w+.002,seam)*mid2; c *= 1.-.42*exp(min(dog,0.)*110.)*(1.-mid2)-.10*(1.-up)-.38*exp(-abs(seam)*230.)*mid2; }
              c *= mix(.62, 1., smoothstep(.0,.030,e)); }
            float tape = smoothstep(.026,.024,abs(vEdge.x-(vEdge.x+vEdge.z)*.5))*(end ? step(abs(seam),.045)*step(0.,dog) : step(vEdge.y,.085)); if (tape > .0) { c = mix(c, c*.6+vec3(.22,.20,.16), .55*tape); r = mix(r,.18,tape); b *= 1.-.6*tape; } }
          else if (id < 6.5) { // pulled sugar: one broad stripe and two thin ones, threads along them, colour bled into the white, worn and chipped places
            float g0 = uv.x*2.7*vSurf.z+uv.y*2.7; vec4 th = texture(uNoise, vec2(g0*2.1, uv.x*.6-uv.y*.12)), f = texture(uNoise, uv*4.3), c2 = texture(uNoise, uv*1.3+.4); float d = fract(g0+(mid.g-.5)*.05+(f.r-.5)*.012), e = .012+w*2.7;
            m = smoothstep(.0,e,d)*smoothstep(.44+e,.44,d); float pin = max(smoothstep(.026+e,.026,abs(d-.60)), smoothstep(.016+e,.016,abs(d-.80))), red = max(m, pin), near = smoothstep(.10,.0,min(abs(d-.0),min(abs(d-.44),min(abs(d-.60),abs(d-1.)))));
            vec3 white = mix(vec3(.60,.55,.47), vec3(.66,.63,.58), th.g)*mix(vec3(1.), vec3(1.,.74,.70), near*.55), ruby = mix(vec3(.30,.006,.012), vec3(.50,.022,.030), th.r); c = mix(white, ruby, red)*(.84+.30*th.a);
            float chip = smoothstep(.75,.80, f.a*.55+c2.g*.55), dull = smoothstep(.48,.74, c2.r+(f.g-.5)*.35); c = mix(c, vec3(.60,.57,.54)*(.8+.4*f.r), chip*.8); r = mix(.15+.10*th.b, .46, dull); r = mix(r, .82, chip); b = (th.rg-.5)*vec2(.34,.10)+(f.rg-.5)*(.10+chip*.8); m = 0.; }
          else if (id < 7.5) { r = .34; b = vec2(sin(uv.x*90.)*.05,0.); c *= .85+.3*mid.r; }
          else if (id < 8.5) { // ice: clear and dark in the middle, white bubbles in runs, bright at the rim where the light goes through
            vec4 ic = texture(uNoise, vec2((vWP.x+vWP.z)*2.6, vWP.y*.9)), f = texture(uNoise, vec2((vWP.x-vWP.z)*7., vWP.y*3.1)); float rim = pow(1.-abs(dot(normalize(vWN), normalize(cameraPosition-vWP))), 1.6);
            c = mix(vec3(.10,.17,.22), vec3(.58,.68,.76), clamp(smoothstep(.50,.78,ic.r+(f.g-.5)*.3)+rim*.45,0.,1.)); r = .07+.14*f.a; gGlow = vec3(.030,.050,.068)*rim*(.6+.8*ic.g); b = (ic.rg-.5)*.55+(f.rg-.5)*.35; }
          else if (id < 9.5) { c = snowTone(mid.r, mid.a); r = .92; b = vec2(0.); }
          else { r = .13; met = .72; }
                    gCol = max(c, vec3(.004)); gRough = clamp(r,.08,1.); gMetal = met; gBump = b;
        }
        // --- the surfaces from Blender (see L in geo.js) ---
        void ported(float layer, vec2 uv, vec3 wn, vec3 tint){
          float at = layer-2., T = TILE[int(at+.5)], ay = abs(wn.y), side = 1.-smoothstep(.3,.7,ay), up = smoothstep(.55,.9,wn.y), inn = indoor(vWP), rust = vSurf.w; bool round_ = min(vEdge.x,vEdge.z) > 8.5, plate = layer > 14.5 && layer < 15.5, rock = layer > 16.5 && layer < 17.5;
          vec2 wall = round_ && !rock ? uv : vec2(dot(vWP.xz, normalize(vec2(-wn.z, wn.x)+1e-4)), vWP.y), q = mix(wall, vWP.xz, step(.7,ay)); vec4 big = texture(uNoise, q*.11+.37), mid = texture(uNoise, q*.43), fine = texture(uNoise, q*2.9);
          float edge = max(min(min(vEdge.x,vEdge.y),min(vEdge.z,vEdge.w)),0.), thin = min(vEdge.x+vEdge.z,vEdge.y+vEdge.w), met = 0., high = 0.; vec4 A, N; vec2 b; vec3 c;
          if (rock) { // from three sides, so it needs no unwrapping
            vec3 w = pow(abs(wn), vec3(5.)); w /= w.x+w.y+w.z; vec3 s = vWP/T*(.86+.30*fract(uv.x*3.7)); vec3 sg = vec3(fract(uv.y*5.3) > .5 ? -1. : 1., fract(uv.x*7.1) > .5 ? -1. : 1., fract(uv.y*9.7) > .5 ? -1. : 1.); s = s*sg+vec3(uv, uv.x+uv.y); vec4 ax = texture(uAlb, vec3(s.zy, at)), ay2 = texture(uAlb, vec3(s.xz+.37, at)), az = texture(uAlb, vec3(s.xy+.71, at)), nx = texture(uNrm, vec3(s.zy, at)), ny = texture(uNrm, vec3(s.xz+.37, at)), nz = texture(uNrm, vec3(s.xy+.71, at));
            A = ax*w.x+ay2*w.y+az*w.z; N = nx*w.x+ny*w.y+nz*w.z; gLean = (vec3(0., nx.y-.5, nx.x-.5)*w.x+vec3(ny.x-.5, 0., ny.y-.5)*w.y+vec3(nz.xy-.5, 0.)*w.z)*2.6*sg; b = vec2(0.);
            c = A.rgb*tint*2.*(.62+.55*big.r+.25*mid.g); c = mix(c, c*vec3(.62,.66,.60), smoothstep(.50,.72,big.g+(mid.r-.5)*.4)*(1.-A.a)*.8); // damp and green in broad patches
            c *= mix(.55, 1., smoothstep(-.1,.75,wn.y+.45+(mid.r-.5)*.3));
          } else if (layer > 20.5) { A = textureGrad(uAlb, vec3(uv, at), dFdx(uv), dFdy(uv)); if (A.a < .4) discard; N = texture(uNrm, vec3(uv, at)); c = A.rgb*tint*2.; b = N.xy*2.-1.; }
          else {
            bool lying = plate && vSurf.z > 1.1 && vSurf.z < 1.4; if (lying) uv = uv.yx; vec2 t = uv/T; A = texture(uAlb, vec3(t, at)); N = texture(uNrm, vec3(t, at)); b = N.xy*2.-1.; c = A.rgb;
            if (layer < 13.5) { // paint on boards; where it is worn off the same boards show without it
              vec3 bare = texture(uAlb, vec3(t, at+1.)).rgb*.85; float lose = smoothstep(.02,.14, rust*1.15-.42+(mid.a-.5)*.9+(big.g-.5)*.9+(fine.a-.5)*.25+.35*exp(-edge*22.)*rust+(N.w-.5)*-.4); float p = A.a*(1.-lose);
              c = mix(mix(A.rgb, bare, lose), A.rgb*tint*2., p); c *= .80+.40*big.r;
            } ${VILLAGE ? 'else if (layer < 14.5 && vSurf.z > .7 && vSurf.z < .9) { vec3 far_ = texture(uAlb, vec3(.5,.5,at), 12.).rgb, near_ = texture(uAlb, vec3(t,at), 5.).rgb; c *= mix(vec3(1.), far_/max(near_,vec3(.03)), .80); c *= tint*2.*(.88+.24*mid.r)*(1.-.35*exp(-edge*55.)); } ' : ''}else if (layer < 14.5) { c *= tint*2.*(.74+.52*mid.r)*(1.-.35*exp(-edge*55.)); }
            else if (plate) {
              float seam = 0., run = 0., wet = side*step(.5,openAt(vec3(vWP.x+wn.x*.5, vWP.y+.1, vWP.z+wn.z*.5), .2));
              if (lying) wet = 0.; if (vSurf.z > .5) { // made of plates: welded together (1) or lapped and riveted (2)
                vec2 ps = vSurf.z > 1.5 ? vec2(1.5,1.1) : lying ? vec2(1.9,2.6) : vec2(2.6,1.25); float row = floor(uv.y/ps.y), px = uv.x/ps.x+.5*mod(row,2.); vec2 f = vec2(fract(px), fract(uv.y/ps.y)), d = (.5-abs(f-.5))*ps, w = fwidth(uv)*.7+1e-4; float id = fract(sin(dot(vec2(floor(px),row),vec2(12.9,78.2)))*437.5), nr = min(d.x,d.y);
                c *= .90+.20*id; high += .010*(texture(uNoise, uv*.23+id).r-.5)*smoothstep(0.,.25,nr); // every plate from its own sheet, and never quite flat
                if (vSurf.z < 1.5) { float wo = (fine.a-.5)*.006, k = max(exp(-pow((d.x+wo)/(.007+w.x),2.))*.007/(.007+w.x), exp(-pow((d.y+wo)/(.007+w.y),2.))*.007/(.007+w.y)); high += k*.0045*(.75+.25*sin((d.x < d.y ? uv.y : uv.x)*430.)); seam = k; b *= 1.-k*.6; }
                else { float lap = smoothstep(.002+w.y,-.002-w.y,f.y < .5 ? f.y*ps.y-.06 : 1.), lx = smoothstep(.002+w.x,-.002-w.x,f.x < .5 ? f.x*ps.x-.06 : 1.); float on = max(lap,lx); high += .004*on; seam = max(exp(-abs(f.y*ps.y-.06)/(.006+w.y))*step(f.y,.5), exp(-abs(f.x*ps.x-.06)/(.006+w.x))*step(f.x,.5))*.8;
                  vec2 r1 = vec2(mod(uv.x,.085)-.0425, f.y*ps.y-.032), r2 = vec2(f.x*ps.x-.032, mod(uv.y,.085)-.0425); float rr = min(length(r1), length(r2)), dome = sqrt(max(0.,1.-pow(rr/.013,2.))); high += .006*dome; c *= 1.-.35*smoothstep(.021,.014,rr)*(1.-step(.02,dome)); seam = max(seam, smoothstep(.022,.012,rr)*.5); }
                float below = (1.-f.y)*ps.y, col = texture(uNoise, vec2(uv.x*.55, row*.37+uv.y*.02)).b*.7+texture(uNoise, vec2(uv.x*2.1, row*.71+.2)).b*.3; run = smoothstep(.56,.74,col+(rust-.5)*.25)*exp(-below*(4.6-2.4*rust))*wet*smoothstep(.40,.62,mid.r*.5+big.g*.5); // it runs down from the seams
              }
              float lose = rust*(.34+.42*smoothstep(.45,.8,big.g))+.20*exp(-edge*34.)*(.4+mid.r)*smoothstep(.02,.3,thin)+seam*(.12+.30*rust)*(.4+1.2*mid.g)+run*.10, hole = smoothstep(.98,1.03, lose+mid.a*.40+fine.a*.24+(1.-A.a)*.7), halo = smoothstep(.84,1.0, lose+mid.a*.40+fine.a*.24);
              vec4 R = texture(uAlb, vec3(t*1.6+.2, 1.)); vec3 paint = c*tint*2.*(.78+.44*big.r); paint = mix(paint, paint*vec3(.72,.50,.34)+vec3(.030,.011,.003), clamp(run*.95+halo*.50+seam*.30*rust,0.,.9)); paint *= 1.-.30*seam;
              float dk = smoothstep(.55,.75, texture(uNoise, vec2(uv.x*.24, uv.y*.07)).b)*wet*.18; paint *= 1.-dk; // soot washed down by rain, broad and faint
              c = mix(mix(A.rgb, paint, A.a), R.rgb*vec3(.86,.78,.76)*(.6+mid.g*.7), hole); N.z = mix(N.z+.10*halo, .9, hole); b *= .8; high -= hole*.0007;
            } else if (layer < 16.5) { c *= tint*2.*(.70+.36*big.r+.26*mid.r); float ch = smoothstep(.45,.70, exp(-edge*26.)*(.35+mid.a*1.0+fine.a*.3)); c = mix(c, c*1.22+.02, ch*.8); high -= ch*.004*(.5+fine.r); N.z += .05*ch; }
            else if (layer < 18.5) { vec3 sn = snowTone(big.r, mid.a); c = mix(sn, A.rgb*tint*2., A.a); N.z = mix(.92, N.z, A.a); b = mix((fine.rg-.5)*.3, b, A.a); }
            else if (layer < 19.5) { c *= tint*2.*(.75+.5*big.r); }
            else { c *= tint*2.8*(.70+.6*mid.r); c += vec3(.020,.024,.018)*smoothstep(.45,.75,big.g+(fine.r-.5)*.4); high += (N.w-.5)*.006; }
          }
          float r = N.z+vSurf.y, foot = side*(1.-smoothstep(.0,.55+mid.g*.7,vWP.y))*step(-.2,vWP.y)*(1.-inn*.6)*(rock ? .35 : 1.);
          c = mix(c, vec3(.105,.088,.070)*(.6+mid.r*.9), foot*(.28+.40*mid.a)); r = mix(r,.85,foot*.5); float dust = up*smoothstep(.35,.7,mid.r)*(rock || layer > 17.5 ? 0. : 1.); c = mix(c, vec3(.27,.245,.21)*(.6+big.r*.5), dust*mix(.16,.30,inn)); r = mix(r,.8,dust*.4);
          c *= 1.-.28*smoothstep(.28,.75,dot(c,vec3(.3,.6,.1))); if (layer > 17.5 && layer < 18.5) c /= 1.-.28*smoothstep(.28,.75,dot(c,vec3(.3,.6,.1)));
          gCol = max(c,vec3(.004)); gRough = clamp(r,.08,1.); gMetal = met; gBump = b; float own = high;
          ${VILLAGE ? 'if (vSurf.z > .7 && vSurf.z < .9 && (layer > 12.5 && layer < 14.5 || layer > 15.5 && layer < 16.5)) gLie = 0.; else ' : ''}if (layer < 17.5 || layer > 19.5) snowOn(layer > 15.5 && layer < 16.5 && vSurf.z > .5 ? normalize(wn+(vec3(mid.r,mid.g,mid.a)+vec3(fine.a,fine.r,fine.g)*.5-.75)*1.1) : wn, big, mid, vSurf.z > .5 && (layer > 20.5 || layer < 14.5) || plate && vSurf.z > 2.2 ? .30 : 1.); else if (layer > 18.5) { float sn = smoothstep(.10,.32, smoothstep(1.15,1.85,abs(uv.y))*1.3+.62+(big.r-.5)*1.5+(mid.r-.5)*.9-N.w*.75-(1.-openAt(vWP,.2))); gCol = mix(gCol, snowTone(big.r, fine.a), sn); gRough = mix(gRough,.92,sn); gBump *= 1.-sn*.7; }
          float open = 1.-smoothstep(0.,.004,gLie); gLean *= open; gLie += own*open;
        }
        void surface(){
          float layer = vSurf.x, rust = vSurf.w; vec3 wn = normalize(vWN), tint = vTint; vec2 uv = vSUv; gGlow = vec3(0.); gLie = 0.; gLean = vec3(0.);
          ${o.first ? `{ ${o.first} }` : ''}
          if (layer > 12.5) { ported(layer, uv, wn, tint); ${o.post || ''} return; }
          if (layer > 11.5) { // fir: needles cut out of a picture; darker towards the stem, white where snow can lie
            vec4 f = texture(uFir, uv); float a = f.a*(1.+max(0., log2(max(fwidth(uv.x), fwidth(uv.y))*1024.))*.22); if (a < .42) discard;
            vec4 mid = texture(uNoise, vWP.xz*.43+vWP.y*.31), big = texture(uNoise, vWP.xz*.11+vWP.y*.07); float over = dot(cameraPosition-vWP, wn) > 0. ? 1. : .12; // from below: no snow
            gCol = f.rgb/max(f.a,.3)*tint*(.65+.7*mid.r)*mix(.62,1.,over); gRough = .72; gMetal = 0.; gBump = vec2(0.);
            float sn = vSurf.w*over*smoothstep(.57,.76, mid.r*.62+mid.a*.32+wn.y*.36-.10)*openAt(vWP, .1); gCol = mix(gCol, snowTone(big.r, mid.a), sn*.92); gRough = mix(gRough,.92,sn); return;
          }
          if (layer > 10.5) { vec4 mid = texture(uNoise, vec2(vWP.x+vWP.z,vWP.y)*.43+vWP.zx*.2), big = texture(uNoise, vWP.xz*.11+.37); gFace = wn; wrapping(vSurf.w, uv, tint, mid); if (abs(vSurf.w-6.) > .1 || wn.y > .5) snowOn(wn, big, mid, abs(vSurf.w-9.) < .1 ? 9. : vSurf.w > 9.5 ? .5 : 1.); gLie += gFold*(1.-smoothstep(0.,.004,gLie)); return; }
          if (layer > 9.5) { // signs: one shared sheet of lettering
            vec4 s = texture(uSign, uv); vec4 w = texture(uNoise, vWP.xy*.9+vWP.z*.7);
            if (s.a*(.55+w.a) < .5) discard;
            gCol = s.rgb*tint*(.50+w.r*.36)*(1.-min(vSurf.z,1.)*.8); gGlow = s.rgb*tint*vSurf.z; gRough = .55+w.g*.2; gMetal = 0.; gBump = vec2(0.); return;
          }
          if (layer > 8.5) { gCol = vec3(0.); gGlow = tint*vSurf.z; gRough = .4; gMetal = 0.; gBump = vec2(0.); return; }
          ${o.pre || ''}
          float T = TILE[int(layer+.5)]; vec2 t = uv/T;
          vec4 A = texture(uAlb, vec3(t, layer)), N = texture(uNrm, vec3(t, layer));
          bool painted = layer < .5 || layer > 6.5 && layer < 7.5;
          float up = smoothstep(.55,.9,wn.y), side = 1.-smoothstep(.3,.7,abs(wn.y)), inn = indoor(vWP);
          vec2 wall = vec2(${o.ribs ? 'vWP.x+vWP.z' : 'layer > 6.5 && layer < 7.5 ? vWP.x+vWP.z : dot(vWP.xz, normalize(vec2(-wn.z, wn.x)+1e-4))'}, vWP.y); // ribs: one measure for all their faces, or the rust jumps from face to face
          vec4 big = texture(uNoise, mix(wall, vWP.xz, step(.7,abs(wn.y)))*.11+.37), mid = texture(uNoise, mix(wall, vWP.xz, step(.7,abs(wn.y)))*.43);
          if (min(vEdge.x,vEdge.z) > 8.5) wall = vec2(uv.x, vWP.y); // round things: metres round them
          float streak = 0.; if (side > .01) { float below = vEdge.w < 8.5 ? vEdge.w : 1.2, out_ = openAt(vec3(vWP.x+wn.x*.5, vWP.y+.1, vWP.z+wn.z*.5), .2); streak = .45+(texture(uNoise, wall*vec2(.31,.045)+big.rg*.05).b*.62+texture(uNoise, wall*vec2(1.3,.09)).b*.38-.45)*out_*(.35+.65*exp(-below*.55))*smoothstep(.30,.62,big.g*.6+mid.g*.4+.12); } // rain draws them: from an upper edge down, here and there, never under a roof
          vec3 c = A.rgb*tint*2.; if (layer > .5 && layer < 6.5 && layer != 5. && layer != 6.) c = A.rgb*mix(vec3(1.), tint*2., layer < 1.5 ? .3 : 1.);
          c *= .82+big.r*.36;
          float r = N.z + vSurf.y, met = layer > 1.5 && layer < 2.5 ? .85 : vSurf.z; vec2 b = (N.xy*2.-1.);
          float edge = max(min(min(vEdge.x,vEdge.y),min(vEdge.z,vEdge.w)),0.), wide = smoothstep(.03,.7,min(vEdge.x+vEdge.z,vEdge.y+vEdge.w))*.75+.25; // thin parts chip less, or they would be all rust
          if (painted) {
            // paint goes at the edges and where the noise says so
            float wear = rust*(.30+.50*smoothstep(.5,.85,big.g)) + (.14+rust*.42)*wide*exp(-edge*30.)*(.3+mid.r*1.3);
            float th = 1.02-wear, chip = smoothstep(th-.02, th+.03, A.a*.8+mid.a*.28), halo = smoothstep(th-.16, th, A.a*.8+mid.a*.28);
            vec4 R = texture(uAlb, vec3(t*1.3+.2, 1.)), RN = texture(uNrm, vec3(t*1.3+.2, 1.));
            float run = side*rust*smoothstep(.50,.78,streak+big.g*.18)*.75;
            c = mix(c, c*vec3(.80,.60,.44)+vec3(.035,.014,.004), clamp(halo*.55+run,0.,.85));
            c = mix(c, R.rgb*vec3(.80,.74,.74)*(.65+mid.g*.55), chip); r = mix(r+halo*.12, .88, chip); met = mix(met, .1, chip); b = mix(b, RN.xy*2.-1., chip) - vec2(dFdx(chip),dFdy(chip))*0.;
          } else if (layer > 2.5 && layer < 3.5) { // concrete: worn, darker damp foot, runs from the top edge
            c *= 1.-.32*side*smoothstep(.45,.75,streak)-.25*smoothstep(.55,.8,big.g); c += .05*exp(-edge*30.)*mid.r;
          } else if (layer > 3.5 && layer < 4.5) { c *= .72+.5*mid.r; c = mix(c, vec3(dot(c,vec3(.3,.6,.1)))*vec3(.98,1.,1.03), .35*big.g); c *= 1.-.35*exp(-edge*60.); }
          else if (layer > 1.5 && layer < 2.5) { float o2 = rust*smoothstep(.62,.8,mid.r*.6+streak*.5); c = mix(c, texture(uAlb, vec3(t, 1.)).rgb, o2); met = mix(met,.1,o2); r = mix(r,.85,o2); }
          // splashed dirt near the ground, dust and damp on top
          float foot = side*(1.-smoothstep(.0,.55+mid.g*.7,vWP.y))*step(-.2,vWP.y)*(1.-inn*.6);
          c = mix(c, vec3(.105,.088,.070)*(.6+mid.r*.9), foot*(.32+.42*mid.a)); r = mix(r,.85,foot*.5);
          float dust = up*smoothstep(.35,.7,mid.r); c = mix(c, vec3(.27,.245,.21)*(.6+big.r*.5), dust*mix(.22,.35,inn)); r = mix(r, mix(.32,.8,inn), up*smoothstep(.45,.65,big.r)*.55); 
          met *= 1.-dust*.5;
          c *= 1.-.28*smoothstep(.28,.75,dot(c,vec3(.3,.6,.1))); // no paint in a port is bright white: only the snow is
          gCol = max(c,vec3(.004)); gRough = clamp(r,.08,1.); gMetal = met; gBump = b*(layer > 5.5 && layer < 6.5 ? 1.2 : .9);
          ${VILLAGE ? 'if (layer < 4.5 || layer > 5.5 || vSurf.w < .9) ' : ''}snowOn(wn, big, mid, 1.);
          ${o.post || ''}
        }`)
        .replace('#include <map_fragment>', 'surface(); diffuseColor.rgb = gCol;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
        .replace('#include <normal_fragment_maps>', 'if (gLean != vec3(0.)) normal = normalize(normal+mat3(viewMatrix)*gLean); else normal = bump(normal, -vViewPosition, vSUv, gBump); if (gLie != 0.) normal = mix(normal, raised(normal, -vViewPosition, gLie), smoothstep(26., 12., length(vViewPosition)));')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          reflectedLight.directSpecular *= mix(1., .3, smoothstep(.5,.85,gRough)); // rough things would glare at a low sun`)
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb, vWP, cameraPosition);')
    }
    m.customProgramCacheKey = () => 'world-' + (o.key || 'solid')
    return m
  }
  return { make, uniforms: U }
}
