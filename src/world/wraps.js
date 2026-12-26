import * as THREE from 'three'
import { inPort, partsOf } from './baked.js'
import { PRINT } from './prints.js'
import { SNOW } from './snow.js'

// Presents, bows and the tarpaulin over a container (blender/xmas_wraps.py). Folds, creases and worn edges are baked;
// the print, its inks, foil and the ribbon are put together here, so few shapes give many different presents.

/** Three colours of a print: paper, first ink, second ink. */
export const SHEETS = [
  [[0.330, 0.020, 0.030], [0.60, 0.54, 0.42], [0.62, 0.42, 0.14]], [[0.016, 0.088, 0.046], [0.58, 0.53, 0.41], [0.62, 0.42, 0.14]], [[0.60, 0.545, 0.43], [0.34, 0.028, 0.036], [0.030, 0.115, 0.060]], [[0.020, 0.046, 0.135], [0.58, 0.61, 0.66], [0.62, 0.42, 0.14]],
  [[0.285, 0.180, 0.095], [0.60, 0.56, 0.48], [0.32, 0.030, 0.034]], [[0.44, 0.285, 0.085], [0.60, 0.54, 0.42], [0.30, 0.020, 0.030]], [[0.40, 0.42, 0.46], [0.030, 0.075, 0.150], [0.62, 0.62, 0.66]],
]
export const SHEET = { red: 0, green: 1, cream: 2, navy: 3, kraft: 4, gold: 5, silver: 6 }
export const BANDS = [[0.40, 0.016, 0.026], [0.56, 0.35, 0.085], [0.020, 0.110, 0.055], [0.60, 0.54, 0.42]]
export const BAND = { red: 0, gold: 1, green: 2, cream: 3 }
const vec = (c) => `vec3(${c.map((v) => v.toFixed(4)).join(',')})`

/** Snow with thickness: a soft round edge, small lumps, shade under its rim. Leaves its cover in sn and its height in metres in sh. */
export const THICK = /* glsl */`
  void lieSnow(vec3 wp, vec3 wn, float amount, sampler2D nz, out float sn, out float sh){
    sn = sh = 0.; if (wn.y < .05 || amount < .01) return;
    vec2 q = vec2(wp.x+wp.z, wp.y); float k = smoothstep(.45,.75,wn.y); vec4 a = mix(texture2D(nz, q*.55), texture2D(nz, wp.xz*.55), k), b = mix(texture2D(nz, q*2.3), texture2D(nz, wp.xz*2.3), k), c = mix(texture2D(nz, q*9.1), texture2D(nz, wp.xz*9.1), k);
    float h = (wn.y-.50)*2.3+(a.r-.5)*1.0+(b.g-.5)*.5+(c.a-.5)*.18+amount*.75-.42; sn = smoothstep(.0,.05,h); sh = sn*(.010+.016*smoothstep(.0,.55,h)+.007*(b.r-.5)+.004*(c.r-.5));
  }
  vec3 raised(vec3 n, vec3 p, float h){ vec3 dx = dFdx(p), dy = dFdy(p), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 g = sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }`

export function wrapMaterial(set, prints, world, { snow = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ map: set.orm, roughnessMap: set.orm, normalMap: set.normal, aoMap: set.orm, roughness: 1, metalness: 0, sheen: 1, sheenRoughness: 0.45, sheenColor: 0xffffff }); m.userData.u = { tPrint: { value: prints } }
  return inPort(m, world, {
    fine: 0.55, per: 7, key: `wrap${snow}`, edit(s) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 _print; varying vec2 vSheet; varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvSheet = _print;\n{ vec3 q = normal;\n#ifdef USE_INSTANCING\nq = mat3(instanceMatrix)*q;\n#endif\nvWN = mat3(modelMatrix)*q; }')
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', /* glsl */`#include <clipping_planes_pars_fragment>
        precision highp sampler2DArray; uniform sampler2DArray tPrint; varying vec2 vSheet; varying vec3 vWN; float gR, gM, gS, gH, gAO; vec3 gC;
        const vec3 PAPERS[${SHEETS.length * 3}] = vec3[](${SHEETS.flat().map(vec).join(',')}); const vec3 RIBS[${BANDS.length}] = vec3[](${BANDS.map(vec).join(',')});
        ${SNOW} ${THICK}
        void sheet(){
          vec4 o = texture2D(map, vMapUv), big = texture2D(uNoise, vWP.xz*.31+vWP.y*.27+vI.w), mid = texture2D(uNoise, vMapUv*9.+vI.w); float kind = floor(vSheet.x/100.+.5), wear = o.b; vec2 p = vec2(vSheet.x-kind*100., vSheet.y); int sh = int(vI.y+.5)*3; vec3 base = PAPERS[sh], i1 = PAPERS[sh+1], i2 = PAPERS[sh+2];
          gM = 0.; gS = 0.; gH = 0.; gR = o.g; gAO = max(o.r, .22);
          if (kind < 1.5) {
            float cloth = step(.5, kind); vec4 k = texture(tPrint, vec3((p+vI.w*vec2(3.1,1.7))/mix(.42, 1.75, cloth), floor(vI.x+.5))); float eaten = smoothstep(.30,.75,wear+(mid.a-.5)*.7); // ink goes where the sheet is rubbed
            k *= 1.-.85*eaten; bool kraft = sh == 12, foil = sh == 15; vec3 fibre = kraft ? vec3(.42,.31,.20) : vec3(.62,.60,.56);
            gC = base*(.86+.28*mid.r); if (kraft) { float th = texture2D(uNoise, p*vec2(3.,41.)).a; gC *= .78+.44*th; gR += .28; } if (foil) { gM = .75*(1.-eaten); gR = gR*.6+.04; }
            gC = mix(gC, i1*(.90+.2*mid.g), k.r); gM *= 1.-k.r; gC = mix(gC, i2, k.g); float f = k.b*step(.01,k.g); gM = max(gM, f*.92); gR = mix(gR, .20+.12*mid.b, f); gR = mix(gR, gR*.86, max(k.r,k.g)*(1.-f));
            if (cloth > .5) { // coated cloth: threads under the skin, dust, mud from the yard along the hem
              vec2 q = p*330., w = fwidth(q); float fade = 1.-smoothstep(.25,1.1,max(w.x,w.y)); gH = (sin(q.x*6.283)*sin(q.y*6.283))*.00016*fade; gC *= .92+.12*sin(q.x*6.283)*sin(q.y*6.283)*fade;
              gC = mix(gC, gC*1.25+.045, wear*.55); float mud = smoothstep(.95,.15,vWP.y-.20*big.r)*smoothstep(.40,.72,big.g*.6+mid.a*.5); gC = mix(gC, vec3(.115,.090,.068), mud*.62*step(-.2,vWP.y)); gR = mix(gR,.8,mud); gC *= .80+.36*big.r; }
            else gC = mix(gC, fibre*(.8+.3*mid.r), eaten*.62);
          }
          else if (kind < 2.5) { gC = mix(base, vec3(.55,.52,.45), .30)*(.92+.2*wear); }
          else if (kind < 3.5) { gAO = max(texture2D(map, vMapUv, 3.5).r, .55); vec3 r = RIBS[int(vI.z+.5)]; gC = r*(.80+.36*mid.r); gC = mix(gC, r*1.5+.035, wear*.5); gS = 1.; }
          else if (kind < 4.5) gC = mix(vec3(.20,.135,.070), vec3(.44,.34,.20), wear);
          else { gC = mix(vec3(.62,.42,.17), vec3(.16,.22,.17), wear*.7); gM = 1.; gR = gR*.8+.05; }
          float sn, h; lieSnow(vWP, normalize(vWN), ${snow ? 'openAt(vWP, .12)' : '0.'}*(kind > 2.5 ? .72 : 1.), uNoise, sn, h);
          gC = mix(gC, snowTone(big.r, mid.a), sn); gR = mix(gR, .92, sn); gM *= 1.-sn; gS *= 1.-sn; gH = mix(gH, h, sn);
        }`)
        .replace('#include <map_fragment>', '#include <map_fragment>\nsheet(); diffuseColor.rgb = gC;')
        .replace('float roughnessFactor = roughness;', 'float roughnessFactor = roughness; ').replace('roughnessFactor = clamp(roughnessFactor+', 'roughnessFactor = clamp(gR+')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
        .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'gAO')) // thin ribbon shades itself in the bake: soften that
        .replace('mapN = normalize(mapN);', 'mapN.xy *= 1.15; mapN = normalize(mapN);').replace('#include <clearcoat_normal_fragment_begin>', 'normal = raised(normal, -vViewPosition, gH);\n#include <clearcoat_normal_fragment_begin>')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor = gC*gS*1.6+gS*.02; material.sheenRoughness = .42;')
    },
  })
}

/** The box around a shape, a little smaller: enough for the shadow of a wrapped container. */
const boxOf = (g) => { g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); return new THREE.BoxGeometry(s.x - 0.16, s.y - 0.10, s.z - 0.16).translate(c.x, c.y, c.z) }

/** Everything the map needs to show wrapped things: { kinds } for createThings in baked.js. */
export function wrapKinds(model, world) {
  if (!model?.parts) return {}
  const parts = partsOf(model.parts), prints = world.prints, gifts = wrapMaterial({ orm: model.giftsOrm, normal: model.giftsNormal }, prints, world), tarp = wrapMaterial({ orm: model.tarpOrm, normal: model.tarpNormal }, prints, world), out = {}
  for (const k of Object.keys(parts)) if (!k.endsWith('lite')) out[k] = { full: parts[k], lite: parts[k + 'lite'], material: k === 'tarp' ? tarp : gifts, ...(k === 'tarp' ? { shade: boxOf(parts[k]) } : {}), thin: k === 'tarp' ? 0.3 : k === 'bigbow' ? 0.09 : 0, near: k === 'tarp' ? 13 : k === 'bigbow' ? 12 : k === 'g5' ? 9 : k === 'bow' ? 5 : 6, ...(k === 'bow' ? { shadow: false, mirror: false } : {}) }
  return out
}
/** Shapes of presents: wide, high, deep in metres (the same list as in blender/xmas_wraps.py). */
export const GIFTS = [[0.62, 0.57, 0.96], [0.52, 0.53, 0.52], [0.50, 0.57, 0.42], [0.70, 0.44, 0.70], [0.40, 0.28, 0.50], [1.1, 1.1, 1.1]]
export { PRINT }
