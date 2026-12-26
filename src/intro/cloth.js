import * as THREE from 'three'

// The parachute's cloth: gores of thin nylon sewn together, with seams, tapes, a woven square grid, creases that run into the seams, old stains, and moonlight that shines through.
// The mesh gives aC = (gore number + place across it 0..1, place from the top to the rim 0..1, width of the gore here in metres, slack 0..1).

const NOISE = /* glsl */`
float c21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(c21(i), c21(i + vec2(1., 0.)), f.x), mix(c21(i + vec2(0., 1.)), c21(i + vec2(1., 1.)), f.x), f.y); }
float cf(vec2 p){ return cn(p) * .5 + cn(p * 2.13 + 7.1) * .27 + cn(p * 4.41 + 3.7) * .15 + cn(p * 9.3) * .08; }
float line(float d, float w){ float a = max(fwidth(d), 1e-4); return 1. - smoothstep(w - a, w + a, abs(d)); }
float fadeAt(float f){ return 1. - smoothstep(.25, .7, f); }`

export function chuteMaterial(length) {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.62, metalness: 0, sheen: 0.5, sheenRoughness: 0.4, sheenColor: 0x8a8f9c }), u = { uLong: { value: length } }; m.userData.u = u
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; varying vec4 vC; varying float vGore;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aC; vGore = floor(aC.x);\nvC.x = aC.x - vGore;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vC; varying float vGore; uniform float uLong; float cH, cThin;\n${NOISE}`)
      .replace('#include <map_fragment>', /* glsl */`
        float gore = floor(vGore + .5), red = mod(gore, 2.); vec2 q = vec2((vC.x - .5) * vC.z, vC.y * uLong); float edge = vC.z * .5 - abs(q.x), rnd = c21(vec2(gore, 3.)); // metres from the middle, from the top, from the seam
        float n1 = cf(q * .9 + gore * 7.3), n2 = cf(q * 4.7 + gore * 3.1), n3 = cf(q * 19.);
        vec3 col = mix(vec3(.80, .785, .74), vec3(.47, .022, .030), red);
        // five cloths to a gore, cut from different rolls
        float panel = q.y / .86 + rnd * .22 * red, pn = floor(panel), pd = (fract(panel) - .5) * .86; pd = .43 - abs(pd); float pr = c21(vec2(gore, pn)); col *= .86 + .26 * pr; col = mix(col, col * vec3(1.10, .98, .84), c21(vec2(pn, gore + 9.)) * .6);
        // sun-bleached near the top, dirt that has been folded in, water rings
        col = mix(col, mix(col, vec3(.72, .55, .50), .32), smoothstep(.55, .0, vC.y) * n1); col *= 1. - .34 * smoothstep(.45, .75, n1) * (.4 + .6 * vC.y); float ring = smoothstep(.020, .006, abs(cn(q * 1.6 + gore) - .56)); col *= 1. - .22 * ring * n2 * 1.6; col *= 1. - .5 * smoothstep(.66, .80, cf(q * 2.6 + 40.)) * smoothstep(.35, 1., vC.y);
        // the pack left its folds: straight, thin, a little pale
        float pack = line(fract(q.y / .37 + .1 * n1) * .37 - .18, .0025) * .5 + line(q.x - .10 * sin(gore * 3.) , .0022) * .6; col += pack * .05 * (.4 + n2);
        // creases: short ones that pull from the seams, long ones down the gore where it is slack
        float a = cn(vec2(q.y * 13. + gore * 5., 1.)) - .5 + .6 * (cn(vec2(q.y * 31., gore)) - .5), pull = a * exp(-edge * 7.) , slack = (cf(vec2(q.x * 9. + n1 * 2., q.y * 1.1 + gore)) - .5) * mix(.5, 2.2, vC.w), rimpull = (cn(vec2(vC.x * 26., gore)) - .5) * smoothstep(.80, 1., vC.y); cH = pull * .020 + slack * .030 + rimpull * .022 + (n2 - .5) * .010 + (n3 - .5) * .0018 + pack * -.0012;
        // tapes and stitches: along both sides, across at every cloth, round the rim and the hole at the top
        float tape = 1. - smoothstep(.026, .029, edge), cross_ = 1. - smoothstep(.013, .015, pd), rim = 1. - smoothstep(.030, .034, (1. - vC.y) * uLong), crown = 1. - smoothstep(.07, .075, q.y - .30), sew = max(max(tape, rim), max(cross_ * .7, crown)); float bump_ = max(max(tape, rim), crown);
        col = mix(col, mix(vec3(.62, .60, .55), vec3(.30, .015, .020), red) * (.8 + .3 * n3), max(bump_ * .85, cross_ * .55)); cH += sew * .0016;
        float st = max(line(edge - .007, .0013), max(line(edge - .022, .0013), max(line(pd - .004, .0011), line((1. - vC.y) * uLong - .026, .0014)))), run = step(.42, fract((edge < .03 ? q.y : q.x) * 190.)), near = fadeAt(fwidth(q.x * 190.) + fwidth(q.y * 190.)); col = mix(col, vec3(.86, .82, .70), st * mix(.45, run, near) * .75); col *= 1. - .35 * line(edge - .030, .004) - .2 * line(pd - .017, .003);
        // square threads that stop a tear, then the weave itself
        vec2 g = q / .009, f = fwidth(g); float grid = max(1. - smoothstep(.06, .10, abs(fract(g.x) - .5)), 1. - smoothstep(.06, .10, abs(fract(g.y) - .5))) * fadeAt(max(f.x, f.y)); col *= 1. + .16 * grid; cH += grid * .00012; vec2 w = q / .0011, wf = fwidth(w); col *= 1. + .10 * sin(w.x * 6.283) * sin(w.y * 6.283) * fadeAt(max(wf.x, wf.y));
        // small burns and patches from other years
        vec2 cell = floor(vec2(panel * 1.0, gore)); float has = step(.80, c21(cell + 5.)); vec2 pc = vec2((c21(cell + 1.) - .5) * vC.z * .45, 0.); vec2 pq = vec2(q.x - pc.x, (fract(panel) - .5) * .86); float pat = max(abs(pq.x) - .085, abs(pq.y) - .065); float on = has * (1. - smoothstep(.0, .003, pat)); col = mix(col, mix(col * 1.25 + .02, vec3(.30, .32, .36), .35 * pr), on * .8); col = mix(col, vec3(.8, .76, .66), has * line(pat + .008, .0014) * mix(.4, run, near) * .8); cH += on * .0010;
        cThin = (1. - sew * .55) * (1. - on * .4) * (1. - grid * .15); diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', /* glsl */`{ vec3 P = -vViewPosition, dx = dFdx(P), dy = dFdy(P), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 gr = sign(det) * (dFdx(cH) * r1 + dFdy(cH) * r2); normal = normalize(abs(det) * normal - gr * 1.6); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.52 + .22 * n2 + .15 * sew, .3, .95);')
      // light from behind comes through the cloth in its own colour
      .replace('#include <opaque_fragment>', /* glsl */`
        #if NUM_DIR_LIGHTS > 0
          { vec3 L = directionalLights[0].direction; float back = saturate(-dot(normal, L)); vec3 v = normalize(vViewPosition); outgoingLight += diffuseColor.rgb * directionalLights[0].color * back * (.20 + .55 * pow(saturate(-dot(v, L)), 3.)) * cThin * .75; }
        #endif
        outgoingLight += diffuseColor.rgb * reflectedLight.indirectDiffuse * .45 * cThin;\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'film-chute'; return m
}

/** The parachute handle: a painted wooden cane. Stripes that wind round it, drops and thin spots in the paint, cracks, bare wood where the hand holds it. uv.x runs along the cane, uv.y round it. */
export function candyMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.4 }); m.defines = { USE_UV: '' }
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nfloat rCane, hCane;`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 q = vec2(vUv.x * .245, vUv.y * .075) * 100.; float n1 = cf(q * .5), n2 = cf(q * 2.3 + 4.), n3 = cf(q * vec2(3., 14.)); // centimetres
        float w = vUv.x * 6.5 + vUv.y + (n2 - .5) * .035, k = abs(fract(w) - .5) * 2., thin = abs(fract(w + .5) - .5) * 2., red = smoothstep(.47, .53, k), pin = smoothstep(.10, .07, thin);
        vec3 paint = mix(vec3(.80, .77, .70), vec3(.43, .018, .026), max(red, pin * .9)); paint *= .80 + .36 * n1; paint = mix(paint, paint * vec3(.70, .60, .46), smoothstep(.50, .80, n2) * .7);
        vec2 cell = q * 1.7; float a = cn(cell + n2 * 2.), crack = 1. - smoothstep(.0, .030, abs(a - .5)); paint *= 1. - .55 * crack;
        float grip = smoothstep(.10, .22, vUv.x) * smoothstep(.62, .48, vUv.x), bare = smoothstep(.62, .68, n1 * .55 + n2 * .35 + grip * .22 + crack * .04); vec3 wood = mix(vec3(.30, .17, .085), vec3(.47, .30, .16), n3);
        diffuseColor.rgb = mix(paint, wood, bare); rCane = mix(.26 + .34 * n2 + .25 * crack, .78, bare); hCane = -.6 * crack - bare * .9 + n3 * bare * .5 + max(red, pin) * .25;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rCane, .08, 1.);')
      .replace('#include <normal_fragment_maps>', '{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1), hx = dFdx(hCane) * .00035, hy = dFdy(hCane) * .00035; normal = normalize(abs(dt) * normal - sign(dt) * (hx * r1 + hy * r2)); }')
  }
  m.customProgramCacheKey = () => 'film-cane'; return m
}
