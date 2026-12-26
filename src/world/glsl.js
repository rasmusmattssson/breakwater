// Shader code shared by the texture baker, the surfaces, the sky and the light baker.

export const NOISE = /* glsl */`
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float h1(ivec2 p, int s){ return float(pcg(uint(p.x) + pcg(uint(p.y) + pcg(uint(s))))) / 4294967295.; }
vec2 h2(ivec2 p, int s){ uint a = pcg(uint(p.x) + pcg(uint(p.y) + pcg(uint(s)))); return vec2(a, pcg(a)) / 4294967295.; }
ivec2 wrap(ivec2 p, ivec2 m){ return ((p % m) + m) % m; }
// gradient noise that repeats every 'per' cells, about -0.7..0.7
float gn(vec2 p, vec2 per, int s){
  ivec2 i = ivec2(floor(p)), m = ivec2(per); vec2 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.);
  #define G(ox,oy) dot(h2(wrap(i+ivec2(ox,oy), m), s)*2.-1., f-vec2(ox,oy))
  return mix(mix(G(0,0),G(1,0),u.x), mix(G(0,1),G(1,1),u.x), u.y);
}
float fbm(vec2 p, vec2 per, int oct, int s){ float a = .5, r = 0.; for (int i = 0; i < oct; i++){ r += a*gn(p, per, s+i); p *= 2.; per *= 2.; a *= .5; } return r; }
float ridge(vec2 p, vec2 per, int oct, int s){ float a = .5, r = 0.; for (int i = 0; i < oct; i++){ r += a*(1.-abs(gn(p, per, s+i))*2.); p *= 2.; per *= 2.; a *= .5; } return r; }
// cells: x nearest distance, y distance to the cell border, z cell id
vec3 cells(vec2 p, vec2 per, int s, float jit){
  ivec2 i = ivec2(floor(p)), m = ivec2(per); vec2 f = fract(p), mr = vec2(0.); float md = 9., id = 0.; ivec2 mg = ivec2(0);
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ ivec2 g = ivec2(x,y); vec2 o = mix(vec2(.5), h2(wrap(i+g,m), s), jit), r = vec2(g)+o-f; float d = dot(r,r); if (d<md){ md=d; mr=r; mg=g; id=h1(wrap(i+g,m), s+7); } }
  float b = 9.; for (int y=-2;y<=2;y++) for (int x=-2;x<=2;x++){ ivec2 g = mg+ivec2(x,y); vec2 r = vec2(g)+mix(vec2(.5), h2(wrap(i+g,m), s), jit)-f, d = r-mr; if (dot(d,d)>1e-5) b = min(b, dot(.5*(mr+r), normalize(d))); }
  return vec3(sqrt(md), b, id);
}
`

// Direction to the moon, light amounts and the clear-sky colour. Everything that needs "the sky" uses this one function.
// (SUN is the light that casts shadows: tonight that is the moon.)
export const SKY = (sun) => /* glsl */`
const vec3 SUN = vec3(${sun.dir.map((v) => v.toFixed(5)).join(',')});
const vec3 SUN_E = vec3(${sun.power.map((v) => v.toFixed(4)).join(',')});
const vec2 DUSK = vec2(${sun.dusk.map((v) => v.toFixed(5)).join(',')});
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.), mu = max(dot(d, SUN), 0.);
  vec2 f = normalize(d.xz + 1e-5); float az = dot(f, DUSK)*.5+.5, a2 = az*az, a6 = a2*a2*a2;
  vec3 zen = vec3(.021,.052,.150), mid = mix(vec3(.048,.104,.235), vec3(.095,.128,.235), a2), hor = mix(vec3(.115,.172,.300), vec3(.50,.27,.20), a6);
  vec3 c = mix(hor, mid, smoothstep(.0,.17,y)); c = mix(c, zen, smoothstep(.10,.80,y));
  c += vec3(1.15,.44,.11)*a6*a2*exp(-y*19.)*.80 + vec3(.34,.10,.17)*a6*exp(-pow((y-.13)/.085,2.))*.42;
  c += vec3(.40,.58,.95)*(.055*pow(mu,7.)+.16*pow(mu,70.));
  return c;
}
`

/** Seen from straight above: 1 where snow can lie, 0 under roofs. uTop holds the height of the highest thing at each spot. */
export const OPEN = (top) => /* glsl */`
vec2 topUv(vec2 p){ return (p-vec2(${top.x.toFixed(1)},${top.z.toFixed(1)}))/vec2(${top.w.toFixed(1)},${top.d.toFixed(1)}); }
float openAt(vec3 p, float r){
  if (p.y > ${(top.cut - 0.3).toFixed(1)}) return 1.;
  vec2 u = topUv(p.xz); if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 1.;
  vec2 k = vec2(r)/vec2(${top.w.toFixed(1)},${top.d.toFixed(1)}); vec4 t = vec4(textureLod(uTop, u+k*vec2(.9,.35), 0.).r, textureLod(uTop, u+k*vec2(-.35,.9), 0.).r, textureLod(uTop, u+k*vec2(-.9,-.35), 0.).r, textureLod(uTop, u+k*vec2(.35,-.9), 0.).r);
  return dot(smoothstep(vec4(-.42), vec4(-.12), vec4(p.y)-t), vec4(.25));
}
`
