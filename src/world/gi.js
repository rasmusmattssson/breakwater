import * as THREE from 'three'
import { bakeMaterial, drawTo } from './bake.js'
import { SKY, OPEN } from './glsl.js'
import { TOP } from './const.js'

// Ambient light that knows about the map. At load the graphics card traces rays from a grid of
// points against the solid boxes: how much sky each point sees, sunlight bounced off walls and
// ground, and the lamps. three's light probe grid then applies it to every lit material in the
// scene, soldiers included, so alleys are dim, doorways glow and lamps warm what is under them.

const HF = THREE.DataUtils.toHalfFloat

/** With a probe grid, sky light comes from the grid and reflections fade where the sky is hidden. */
function patchShaders() {
  const C = THREE.ShaderChunk, k = 'lights_fragment_maps'
  if (C[k].includes('skySeen')) return
  C[k] = C[k].replace('irradiance += getIBLIrradiance( geometryNormal );', /* glsl */`
    #if NUM_LIGHT_PROBE_GRIDS > 0 && defined( STANDARD )
      vec3 openSky = getIBLIrradiance( geometryNormal );
      vec3 skySeen = probeGrid < 0 ? vec3( 1. ) : clamp( irradiance / max( openSky, vec3( 1e-3 ) ), 0., 1.25 );
      if ( probeGrid < 0 ) irradiance += openSky;
    #else
      irradiance += getIBLIrradiance( geometryNormal );
    #endif`).replace('radiance += iblRadiance;', /* glsl */`
    #if NUM_LIGHT_PROBE_GRIDS > 0 && defined( STANDARD ) && defined( ENVMAP_TYPE_PMREM )
      iblRadiance *= skySeen;
    #endif
    radiance += iblRadiance;`)
}

/** Works in rounds, one per bounce. The first is handed to the graphics card at once; every `grid.next()` fetches a finished round and hands over the following one.
 *  Do other work in between: the card reckons meanwhile, and nobody waits for it. The light is ready after `bounces` calls. */
export function bakeLight(renderer, sun, colliders, lamps, top, { min, max, cells, rays = 96, bounces = 2, floor = 0.1 }) {
  patchShaders()
  const [nx, ny, nz] = cells, box = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))
  const list = colliders.filter((c) => c.blocksBullets && c.surface !== 'water' && c.surface !== 'glass' && c.half.x * c.half.y * c.half.z * 8 > 0.25 && c.aabb.min.y < 14 && !c.data?.dark)
  const flat = (c) => { const e = new THREE.Euler().setFromQuaternion(c.quat, 'YXZ'); const t = Math.abs(e.y) % (Math.PI / 2); return Math.abs(e.x) < 0.02 && Math.abs(e.z) < 0.02 && (t < 0.06 || t > Math.PI / 2 - 0.06) }
  const aa = list.filter(flat), rot = list.filter((c) => !flat(c)), N = aa.length + rot.length
  const data = new Float32Array(N * 3 * 4), ALB = { concrete: [0.30, 0.28, 0.26], metal: [0.22, 0.20, 0.19], wood: [0.34, 0.25, 0.16], dirt: [0.05, 0.05, 0.05], sandbag: [0.3, 0.25, 0.18] }
  const tBox = new THREE.DataTexture(data, 3, N, THREE.RGBAFormat, THREE.FloatType), M = Math.max(1, lamps.length), lampData = new Float32Array(M * 2 * 4), tLamp = new THREE.DataTexture(lampData, 2, M, THREE.RGBAFormat, THREE.FloatType) // pictures, not uniforms: there is no room for hundreds of lamps among those
  /** Fills both with what lies within `far` metres of a strip in z, and returns how many. A whole map of boxes for every ray would take twice as long. */
  const near = (z0, z1, far) => {
    const by = (c) => c.aabb.max.z > z0 - far && c.aabb.min.z < z1 + far, a = aa.filter(by), b = rot.filter(by), l = lamps.filter((q) => q.pos[2] > z0 - far && q.pos[2] < z1 + far)
    a.concat(b).forEach((c, i) => {
      const o = i * 12, k = c.data?.albedo || ALB[c.surface] || ALB.metal
      if (i < a.length) { const s = c.aabb.getSize(new THREE.Vector3()).multiplyScalar(0.5); data.set([c.center.x, c.center.y, c.center.z, k[0], s.x, s.y, s.z, k[1], 0, 0, 0, k[2]], o) }
      else data.set([c.center.x, c.center.y, c.center.z, k[0], c.half.x, c.half.y, c.half.z, k[1], c.quat.x, c.quat.y, c.quat.z, k[2]], o)
    })
    l.forEach((q, i) => lampData.set([...q.pos, q.down ?? 1, ...q.power, 0], i * 8)); tBox.needsUpdate = tLamp.needsUpdate = true
    return { AA: a.length, NB: a.length + b.length, NL: l.length }
  }
  const rt = new THREE.WebGLRenderTarget(nx * nz, ny, { count: 7, type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  const grid = new THREE.Light(0xffffff, 1); grid.isLightProbeGrid = true; grid.type = 'LightProbeGrid'; grid.priority = 0; grid.boundingBox = box; grid.resolution = new THREE.Vector3(nx, ny, nz); grid.texture = null
  const P = nz + 2, atlas = new Uint16Array(nx * ny * 7 * P * 4)
  const tex = new THREE.Data3DTexture(atlas, nx, ny, 7 * P); Object.assign(tex, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, wrapR: THREE.ClampToEdgeWrapping })
  tex.needsUpdate = true
  const mat = bakeMaterial(/* glsl */`precision highp float; precision highp int; precision highp sampler3D;
    layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; layout(location=4) out vec4 o4; layout(location=5) out vec4 o5; layout(location=6) out vec4 o6;
    uniform sampler2D tBox; uniform sampler3D tPrev; uniform int pass; uniform vec3 gMin, gMax; uniform sampler2D tLamp;
    uniform sampler2D uTop; ${SKY(sun)} ${OPEN(TOP)}
    const int NX = ${nx}, NZ = ${nz}; uniform int AA, NB, NL; // how many boxes (the first AA stand square) and lamps lie near the strip being worked out
    vec3 qr(vec3 q, float w, vec3 v){ return v + 2.*cross(q, cross(q,v)+w*v); }
    float slab(vec3 o, vec3 d, vec3 h, out vec3 n){
      vec3 inv = 1./d, a = (-h-o)*inv, b = (h-o)*inv, lo = min(a,b), hi = max(a,b); float t0 = max(max(lo.x,lo.y),lo.z), t1 = min(min(hi.x,hi.y),hi.z);
      n = -sign(d)*step(lo.yzx,lo.xyz)*step(lo.zxy,lo.xyz); return t1 < t0 || t0 < 1e-3 ? 1e9 : t0;
    }
    bool blocked(vec3 o, vec3 d, float far){
      vec3 n; for (int i=0;i<NB;i++){ vec3 c = texelFetch(tBox,ivec2(0,i),0).xyz, h = texelFetch(tBox,ivec2(1,i),0).xyz, p = o-c, r = d; if (i >= AA){ vec3 q = texelFetch(tBox,ivec2(2,i),0).xyz; float w = sqrt(max(0.,1.-dot(q,q))); p = qr(-q,w,p); r = qr(-q,w,r); } if (slab(p,r,h,n) < far) return true; } return false; }
    vec3 field(vec3 p, vec3 n){ // light arriving at p on a surface facing n, from the previous pass
      vec3 res = vec3(${nx}.,${ny}.,${nz}.), uvw = clamp((p-gMin)/(gMax-gMin), .5/res, 1.-.5/res); float z = uvw.z*res.z+1., D = 7.*(res.z+2.), s = res.z+2.;
      vec4 a = texture(tPrev, vec3(uvw.xy, z/D)), b = texture(tPrev, vec3(uvw.xy,(z+s)/D)), c = texture(tPrev, vec3(uvw.xy,(z+2.*s)/D));
      return max(a.xyz*.886227 + 1.0233*(vec3(a.w,b.xy)*n.y + vec3(b.zw,c.x)*n.z + c.yzw*n.x), 0.); }
    void main(){
      ivec2 px = ivec2(gl_FragCoord.xy); vec3 g = vec3(px.x % NX, px.y, px.x / NX), P = gMin + (g+.5)*(gMax-gMin)/vec3(${nx}.,${ny}.,${nz}.);
      vec3 c[9]; for (int i=0;i<9;i++) c[i] = vec3(0.); float ok = P.y < 0. && P.z < 19. ? 0. : 1.;
      for (int i=0;i<NB;i++){ vec3 ctr = texelFetch(tBox,ivec2(0,i),0).xyz, h = texelFetch(tBox,ivec2(1,i),0).xyz, p = P-ctr; if (i>=AA){ vec3 q = texelFetch(tBox,ivec2(2,i),0).xyz; p = qr(-q,sqrt(max(0.,1.-dot(q,q))),p); } if (all(lessThan(abs(p),h))) ok = 0.; }
      if (ok > 0.) {
        #define ADD(L,d) { vec3 q_ = d, l_ = L; c[0]+=l_*.282095; c[1]+=l_*.488603*q_.y; c[2]+=l_*.488603*q_.z; c[3]+=l_*.488603*q_.x; c[4]+=l_*1.092548*q_.x*q_.y; c[5]+=l_*1.092548*q_.y*q_.z; c[6]+=l_*.315392*(3.*q_.z*q_.z-1.); c[7]+=l_*1.092548*q_.x*q_.z; c[8]+=l_*.546274*(q_.x*q_.x-q_.y*q_.y); }
        for (int r=0;r<${rays};r++){
          float z = 1.-2.*(float(r)+.5)/${rays}., ph = float(r)*2.399963, sq = sqrt(1.-z*z); vec3 d = normalize(vec3(cos(ph)*sq, z, sin(ph)*sq)+1e-4), L;
          float best = 1e9; vec3 bn = vec3(0.), alb = vec3(0.); int id = -1;
          for (int i=0;i<NB;i++){ vec4 a = texelFetch(tBox,ivec2(0,i),0), h = texelFetch(tBox,ivec2(1,i),0); vec3 p = P-a.xyz, e = d, n, q = vec3(0.); float w = 1.; if (i>=AA){ q = texelFetch(tBox,ivec2(2,i),0).xyz; w = sqrt(max(0.,1.-dot(q,q))); p = qr(-q,w,p); e = qr(-q,w,e); }
            float t = slab(p,e,h.xyz,n); if (t < best){ best = t; bn = i>=AA ? qr(q,w,n) : n; id = i; alb = vec3(a.w,h.w,texelFetch(tBox,ivec2(2,i),0).w); } }
          if (id < 0) { float t = d.y < 0. ? (-1.7-P.y)/d.y : 0.; L = d.y > 0. ? skyBase(d)*1.06 : skyBase(vec3(d.x,-d.y,d.z))*(.08+.4*pow(1.+d.y,4.)); }
          else {
            vec3 H = P+d*best+bn*.02;
if (H.y < .05 && bn.y > .5) alb = abs(H.x)<13. && abs(H.z)<8. ? vec3(.26,.25,.235) : vec3(.11,.11,.11);
            if (bn.y > .5) alb = mix(alb, vec3(.52,.565,.63), openAt(H, .15)); // snow throws light back up
            vec3 E = vec3(0.); float nl = dot(bn,SUN); if (nl > 0. && !blocked(H,SUN,400.)) E += SUN_E*nl;
            if (pass > 0) E += field(H+bn*.5, bn);
            for (int k=0;k<NL;k++){ vec3 v = texelFetch(tLamp,ivec2(0,k),0).xyz-H; float q = dot(v,v), cs = dot(normalize(v),bn); if (cs > 0. && q < 90.) E += texelFetch(tLamp,ivec2(1,k),0).rgb*cs/(q+.3)*(pass>0?1.:0.)*.7; }
            L = alb*E*.3183;
          }
          ADD(L*(12.56637/${rays}.), d)
        }
        for (int k=0;k<NL;k++){ vec4 lp = texelFetch(tLamp,ivec2(0,k),0); vec3 v = lp.xyz-P; float q = dot(v,v); if (q > 260.) continue; vec3 lc = texelFetch(tLamp,ivec2(1,k),0).rgb; if (max(lc.r, lc.g) < q*.004) continue; float l = sqrt(q); vec3 d = v/l; float cone = mix(1., smoothstep(-.1,.75,d.y), lp.w); if (cone > 0. && !blocked(P,d,l-.45)) ADD(lc*cone/(q+.8), d) }
        c[0] += vec3(${floor.toFixed(3)})*vec3(.95,1.,1.1)/.886227; // never quite dark
      }
      o0 = vec4(c[0],c[1].x); o1 = vec4(c[1].yz,c[2].xy); o2 = vec4(c[2].z,c[3]); o3 = vec4(c[4],c[5].x); o4 = vec4(c[5].yz,c[6].xy); o5 = vec4(c[6].z,c[7]); o6 = vec4(c[8],ok);
    }`, { uTop: { value: top }, tBox: { value: tBox }, tPrev: { value: tex }, pass: { value: 0 }, gMin: { value: box.min }, gMax: { value: box.max }, tLamp: { value: tLamp }, AA: { value: 0 }, NB: { value: 0 }, NL: { value: 0 } })

  const W = nx * nz, buf = Array.from({ length: 7 }, () => new Float32Array(W * ny * 4)), n = W * ny
  const hand = (pass) => {
    mat.uniforms.pass.value = pass
    rt.scissorTest = true
    const rows = 6, dz = (max[2] - min[2]) / nz; for (let z = 0; z < nz; z += rows) { const q = near(min[2] + z * dz, min[2] + (z + rows) * dz, 20); for (const k in q) mat.uniforms[k].value = q[k]; rt.scissor.set(z * nx, 0, rows * nx, ny); drawTo(renderer, mat, rt) }
    renderer.getContext().flush()
  }
  const fetch = () => {
    for (let t = 0; t < 7; t++) renderer.readRenderTargetPixels(rt, 0, 0, W, ny, buf[t], undefined, t)
    // points inside solids take the average of their free neighbours, so light does not leak dark at the walls
    const idx = (x, y, z) => y * W + z * nx + x, ok = new Uint8Array(n); for (let i = 0; i < n; i++) ok[i] = buf[6][i * 4 + 3] > 0.5 ? 1 : 0
    for (let it = 0; it < 4; it++) {
      const add = []
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
        const i = idx(x, y, z); if (ok[i]) continue
        const near = []; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const j = idx(X, Y, Z); if (ok[j]) near.push(j) }
        if (!near.length) continue
        for (let t = 0; t < 7; t++) for (let c = 0; c < 4; c++) { if (t === 6 && c === 3) continue; let s = 0; for (const j of near) s += buf[t][j * 4 + c]; buf[t][i * 4 + c] = s / near.length }
        add.push(i)
      }
      for (const i of add) ok[i] = 1
    }
    for (let t = 0; t < 7; t++) for (let z = -1; z <= nz; z++) { const sz = Math.min(nz - 1, Math.max(0, z)), oz = (t * P + z + 1) * nx * ny; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = idx(x, y, sz) * 4, b = (oz + y * nx + x) * 4; for (let c = 0; c < 4; c++) atlas[b + c] = HF(buf[t][a + c]) } }
    tex.needsUpdate = true
  }
  let round = 0; hand(0)
  grid.next = () => { fetch(); if (++round < bounces) return hand(round); grid.texture = tex; rt.dispose(); mat.dispose(); tBox.dispose(); tLamp.dispose() }
  const s = box.getSize(new THREE.Vector3())
  /** Average light arriving at a point, as [r,g,b]. For things that are not lit by the grid, such as the gun in your hands. */
  grid.lightAt = (p, out = [0, 0, 0]) => {
    const f = (v, a, w, k) => Math.min(k - 1, Math.max(0, Math.floor((v - a) / w * k)))
    const i = (f(p.y, box.min.y, s.y, ny) * W + f(p.z, box.min.z, s.z, nz) * nx + f(p.x, box.min.x, s.x, nx)) * 4
    for (let c = 0; c < 3; c++) out[c] = buf[0][i + c] * 0.886227
    return out
  }
  return grid
}
