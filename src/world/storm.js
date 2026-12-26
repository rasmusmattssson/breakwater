import * as THREE from 'three'
import { SUN } from './const.js'
import { ROOMS, POWER, thickness } from '../match/sight.js'

// The blizzard as it looks (when it comes: match/storm.js; how far one sees in it: match/sight.js). Not a layer in front of the picture: every surface works out for itself
// how much driving snow lies between it and the eye, with one small function that the port's own haze and three's fog both call. At storm 0 it is skipped.

/** strength, thickness per metre, and how far the gusts have blown along x and z. One array for every material: three.js would copy a vector. */
export const uStorm = { value: new Float32Array(4) }
const v3 = (a) => `vec3(${a.map((v) => v.toFixed(3)).join(',')})`

export const STORM = /* glsl */`
#ifndef STORM_GLSL
#define STORM_GLSL
uniform vec4 uStorm;
const vec3 ROOM_LO[${ROOMS.length}] = vec3[](${ROOMS.map((r) => v3(r[0])).join(',')}); const vec3 ROOM_HI[${ROOMS.length}] = vec3[](${ROOMS.map((r) => v3(r[1])).join(',')});
/** Metres of the way a..b under the open sky. */
float openWay(vec3 a, vec3 b){
  vec3 d = b-a, i = 1./mix(d, vec3(1e-4), vec3(lessThan(abs(d), vec3(1e-4)))); float s = 0.;
  for (int n = 0; n < ${ROOMS.length}; n++) { vec3 p = (ROOM_LO[n]-a)*i, q = (ROOM_HI[n]-a)*i, lo = min(p,q), hi = max(p,q); s += max(0., min(1., min(hi.x,min(hi.y,hi.z)))-max(0., max(lo.x,max(lo.y,lo.z)))); }
  return length(d)*(1.-min(s,1.));
}
/** Sheets of snow that the wind drives past, about -1..1. */
float gusts(vec3 q){ vec2 w = q.xz-uStorm.zw; float a = sin(w.x*.31+w.y*.17+q.y*.23+sin(w.y*.29-w.x*.07)*1.7), b = sin(w.x*.83-w.y*.42+q.y*.51+a*1.3+sin(q.y*1.1+w.y*.6)); float c = sin(w.x*.19-w.y*2.1+q.y*1.7+b*1.1); return a*.5+b*.32+c*.18; }
/** What is left of something at p, 1 = all of it. Cheap enough for the corners of lamps and flakes. */
float stormLeft(vec3 p, vec3 cam){ if (uStorm.x < .002) return 1.; return exp(-pow(openWay(cam, p)*uStorm.y, ${POWER.toFixed(2)})); }
/** The colour of the snow in the air, seen in the direction d: moonlight behind it, dark towards the sea and the ground. */
vec3 stormTone(vec3 d, float g){
  float m = max(dot(d, ${v3(SUN.dir)}), 0.), up = clamp(d.y*.9+.42, 0., 1.);
  vec3 c = mix(vec3(.020,.033,.066), vec3(.060,.090,.160), up); c += vec3(.30,.37,.47)*(m*m*m*.13+pow(m,16.)*.36);
  return c*max(.25, 1.+.95*g);
}
vec3 stormed(vec3 col, vec3 p, vec3 cam){
  if (uStorm.x < .002) return col;
  vec3 d = p-cam; float l = length(d); d /= max(l, 1e-4);
  float g = gusts(cam+d*min(l, 7.))*.62+gusts(cam+d*min(l, 19.)+vec3(9.,0.,4.))*.38, way = openWay(cam, p);
  // a gust takes the sight away, but a lull hardly gives any back: otherwise one would see farther than the rule in match/sight.js, which the bots go by
  float left = exp(-pow(way*uStorm.y*(1.+.34*max(g,-.12)*smoothstep(1.,8.,way)), ${POWER.toFixed(2)}));
  return mix(stormTone(d, g), col, left);
}
#endif
`
// Soldiers, chips, casings, presents: everything that has three's own fog gets the same snow.
const C = THREE.ShaderChunk
if (!C.fog_fragment.includes('stormed(')) {
  C.fog_pars_vertex += '\n#ifdef USE_FOG\n varying vec3 vStormAt;\n#endif\n'
  C.fog_vertex += '\n#ifdef USE_FOG\n vStormAt = cameraPosition + mvPosition.xyz * mat3(viewMatrix);\n#endif\n'
  C.fog_pars_fragment += `\n#ifdef USE_FOG\n varying vec3 vStormAt;\n${STORM}\n#endif\n`
  C.fog_fragment += '\n#ifdef USE_FOG\n gl_FragColor.rgb = stormed(gl_FragColor.rgb, vStormAt, cameraPosition);\n#endif\n'
  for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms?.fogColor) s.uniforms.uStorm = uStorm
}

/** Runs the look of the storm: the numbers for the shaders, the moon behind the clouds. */
export function createStormLook(ctx, { sun, hand, shared }) {
  const S = uStorm.value, bright = sun.intensity, near = hand.intensity; let blow = 0
  return {
    /** Metres the falling snow has been blown so far, on top of its calm drift. */ wind: shared.uBlow.value,
    update(dt) {
      const s = ctx.weather?.storm || 0, w = shared.uBlow.value; S[0] = s; S[1] = thickness(s)
      const g = 0.75 + 0.25 * Math.sin(ctx.time.now * 0.7) * Math.sin(ctx.time.now * 0.31 + 1); blow = s * 15 * g
      if (s > 0) { S[2] += blow * 0.93 * dt; S[3] += blow * 0.36 * dt } else S[2] = S[3] = 0
      w.x += blow * 0.93 * dt; w.y -= s * 1.6 * dt; w.z += blow * 0.36 * dt; w.w = blow
      sun.intensity = bright * (1 - 0.72 * s); hand.intensity = near * (1 - 0.72 * s)
      const ao = ctx.post?.aoReach; if (ao) ao.set(28 - 23 * s, 60 - 44 * s) // the shading between things must not draw what the snow hides
    },
  }
}
