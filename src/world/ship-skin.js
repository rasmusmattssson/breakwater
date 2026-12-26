import * as THREE from 'three'
import { Builder } from './geo.js'
import { SHIP } from './const.js'

// The ship's skin: one material for everything on board. Its pictures are painted by blender/ship_*.py and lie in two texture arrays:
//   uShipA  colour (square root of it) and roughness        uShipN  normal x, y, shade in corners, mask
// Vertices use the map's own Builder with layers below zero (S), so snow, haze and light come from surface.js.
//   aSurf: layer, roughness added, glow, snow (0 none, 1 as outdoors)    aTint: colour of the paint; GREY = as painted
export const S = { steel: -1, deck: -2, fit: -3, room: -4, gun: -5, props: -6, glow: -9 }
export const SHEETS = ['steel', 'deck', 'fit', 'room', 'gun', 'props']
/** The paint in the pictures: a tint of this colour changes nothing. */
export const GREY = 0xbcbcbc
const TILE = 4 // metres one steel or deck picture covers

/** Builder with shapes whose pictures run on from one part to the next: uv = metres on board. */
export class ShipBuilder extends Builder {
  /** Straight box from corner to corner, pictures laid on in ship metres. skip: faces nobody sees, like '-y+x'. */
  slab(x0, y0, z0, x1, y1, z1, o = {}) {
    const st = this.tint(this.style({ layer: S.steel, color: GREY, rust: 1, metal: 0, ...o })), b = Math.min(o.bevel ?? 0.012, (x1 - x0) * 0.4, (y1 - y0) * 0.4, (z1 - z0) * 0.4), lo = [x0, y0, z0], hi = [x1, y1, z1], skip = o.skip || '', first = this.count, id = {}, dx = o.shift || 0
    for (const [a, u, v] of [[0, 2, 1], [1, 0, 2], [2, 0, 1]]) for (const s of [-1, 1]) {
      const name = (s > 0 ? '+' : '-') + 'xyz'[a], n = [0, 0, 0]; n[a] = s; const lu = hi[u] - lo[u], lv = hi[v] - lo[v], q = []
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const p = [0, 0, 0]; p[a] = s > 0 ? hi[a] : lo[a]; p[u] = i ? hi[u] - b : lo[u] + b; p[v] = j ? hi[v] - b : lo[v] + b; const eu = i ? lu - b : b, ev = j ? lv - b : b
        const k = this.vert(...p, ...n, p[u] + dx + (a === 0 ? s * 1.7 : 0), p[v] + (a === 1 ? 0 : dx * 0.3), st, eu, ev, lu - eu, lv - ev); q.push(k); const key = [0, 0, 0]; key[a] = '0'; key[u] = i ? '+' : '-'; key[v] = j ? '+' : '-'; id[name + key.join('')] = k
      }
      if (!skip.includes(name)) this.outQuad(...q, ...n)
    }
    if (b <= 0 || o.sharp) return this
    const sg = (s) => (s > 0 ? '+' : '-'), has = (...f) => f.every((x) => !skip.includes(x))
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const X = sg(s), Y2 = sg(t)
      if (has(X + 'x', Y2 + 'y')) this.outQuad(id[`${X}x0${Y2}-`], id[`${X}x0${Y2}+`], id[`${Y2}y${X}0+`], id[`${Y2}y${X}0-`], s, t, 0)
      if (has(X + 'x', Y2 + 'z')) this.outQuad(id[`${X}x0-${Y2}`], id[`${X}x0+${Y2}`], id[`${Y2}z${X}+0`], id[`${Y2}z${X}-0`], s, 0, t)
      if (has(X + 'y', Y2 + 'z')) this.outQuad(id[`${X}y-0${Y2}`], id[`${X}y+0${Y2}`], id[`${Y2}z+${X}0`], id[`${Y2}z-${X}0`], 0, s, t)
    }
    return this
  }
  /** Bar or pipe with the painted steel on it. */
  bar(a, b, r, seg = 6, o = {}) { return this.tube(a, b, r, seg, { layer: S.steel, color: GREY, rust: 0.6, metal: 0, ...o }) }
}

/** Packs the loaded pictures into the two arrays on the graphics card and lets go of the originals. */
export function packSkin(renderer, model, size = 2048) {
  const n = SHEETS.length, have = SHEETS.map((s) => !!model[s + 'Color']), opt = { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, anisotropy: 8 }
  const A = new THREE.WebGLArrayRenderTarget(size, size, n, opt), N = new THREE.WebGLArrayRenderTarget(size, size, n, opt)
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { a: { value: null }, b: { value: null }, m: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D a, b; uniform float m; void main(){ vec4 p = texture2D(a, vec2(u.x, 1.-u.y)), q = texture2D(b, vec2(u.x, 1.-u.y)); vec3 l = mix(p.rgb/12.92, pow((p.rgb+.055)/1.055, vec3(2.4)), step(.04045, p.rgb)); gl_FragColor = m < .5 ? vec4(sqrt(l), q.g) : vec4(p.rg, q.r, q.b); }' })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), cam = new THREE.Camera(), old = renderer.getRenderTarget(), ac = renderer.autoClear; quad.frustumCulled = false; renderer.autoClear = false
  const last = have.lastIndexOf(true); for (const rt of [A, N]) rt.texture.generateMipmaps = false
  SHEETS.forEach((s, i) => {
    if (!have[i]) return; const c = model[s + 'Color'], o = model[s + 'Orm'], m = model[s + 'Normal']; c.colorSpace = THREE.NoColorSpace /* the shader above converts it: three times faster than letting the browser do it */; for (const t of [c, o, m]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true }
    if (i === last) for (const rt of [A, N]) rt.texture.generateMipmaps = true
    mat.uniforms.b.value = o; mat.uniforms.a.value = c; mat.uniforms.m.value = 0; renderer.setRenderTarget(A, i); renderer.render(quad, cam); mat.uniforms.a.value = m; mat.uniforms.m.value = 1; renderer.setRenderTarget(N, i); renderer.render(quad, cam)
    for (const t of [c, o, m]) t.dispose()
  })
  renderer.setRenderTarget(old); renderer.autoClear = ac; mat.dispose(); quad.geometry.dispose(); return { A: A.texture, N: N.texture }
}

/** Where snow lies on the main deck, seen from above: red = how deep it was blown against things, green = how much people walked there. */
export function deckMap(boxes, walks) {
  const W = 512, H = 72, x0 = -46, z0 = 20, w = 92, d = 13, data = new Uint8Array(W * H * 4)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + (i + 0.5) / W * w, z = z0 + (j + 0.5) / H * d; let near = 9, tread = 0
    for (const b of boxes) { const dx = Math.max(b[0] - x, x - b[2], 0), dz = Math.max(b[1] - z, z - b[3], 0), q = Math.hypot(dx, dz) * (b[4] || 1); if (q < near) near = q }
    for (const p of walks) { const l = (p[2] - p[0]) ** 2 + (p[3] - p[1]) ** 2, t = l ? Math.min(1, Math.max(0, ((x - p[0]) * (p[2] - p[0]) + (z - p[1]) * (p[3] - p[1])) / l)) : 0, q = Math.hypot(x - p[0] - (p[2] - p[0]) * t, z - p[1] - (p[3] - p[1]) * t), v = 1 - q / p[4]; if (v > tread) tread = v }
    const k = (j * W + i) * 4; data[k] = Math.max(0, 255 * Math.exp(-near / 0.42)); data[k + 1] = 255 * Math.min(1, tread * 1.6); data[k + 3] = 255
  }
  const t = new THREE.DataTexture(data, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { texture: t, area: new THREE.Vector4(x0, z0, w, d) }
}

const HEAD = /* glsl */`
uniform sampler2DArray uShipA, uShipN; uniform sampler2D uDeck; uniform vec4 uDeckAt;
const float SY = ${SHIP.y.toFixed(2)};
`
const MAIN = /* glsl */`
if (layer < -.5) {
  float L = -layer-1., k = vSurf.w; gFold = 0.;
  if (L > 7.5) { gCol = vec3(0.); gGlow = tint*vSurf.z; gRough = .4; gMetal = 0.; gBump = vec2(0.); return; }
  bool tiled = L < 1.5; vec2 t = tiled ? uv/${TILE.toFixed(1)} : uv; if (tiled) { vec2 w = abs(wn.y) > .7 ? vWP.xz : vec2(vWP.x+vWP.z, vWP.y+uv.x*.02); if (textureLod(uNoise, w*.043+.71, 0.).r+(textureLod(uNoise, w*.9, 0.).g-.5)*.06 > .5) t += vec2(.4375, L < .5 ? 1./3. : .5); } vec3 T = vec3(t, L); vec4 A = texture(uShipA, T), N = texture(uShipN, T); vec3 c = A.rgb*A.rgb; float r = A.a, met = 0.; vec2 b = N.xy*2.-1.;
  float flat_ = step(.7, abs(wn.y)); vec2 pw = mix(vec2(vWP.x+vWP.z, vWP.y), vWP.xz, flat_); vec4 big = texture(uNoise, pw*.11+.37), mid = texture(uNoise, pw*.43);
  if (tiled) { // the same four metres again and again: a second, larger pattern of weather breaks them up
    vec4 far = texture(uNoise, pw*.047+.13); c *= L < .5 ? .89+.12*big.r+.10*far.g : .80+.22*big.r+.20*far.g; r += (far.b-.5)*.10+(mid.g-.5)*.06;
    if (L < .5 && k < .01) c = mix(c, vec3(.232,.248,.256), .5); // indoors the paint is cleaner
    c = mix(c, c*tint*2., N.a);
  } else if (L < 3.5) { c *= tint*2.; if (N.a < .25) discard; gGlow = c*1.6*smoothstep(.62,.85,N.a)*vSurf.z; }
  else { met = N.a; vec4 d = texture(uNoise, uv*23.); c *= tint*2.*(.90+.20*d.g); r += (d.r-.5)*.14; } // baked things: metal where the mask says so, a little fine grain for looking at from close by
  c *= mix(1., N.b, .85); r = clamp(r+vSurf.y, .08, 1.);
  float side = 1.-smoothstep(.3,.7,abs(wn.y));
  if (k > .01) { // grime where wall meets deck
    float lo = vWP.y > ${(SHIP.up - 0.02).toFixed(2)} ? (vWP.y > ${(SHIP.bridge - 0.02).toFixed(2)} ? vWP.y-${SHIP.bridge.toFixed(2)} : vWP.y-${SHIP.up.toFixed(2)}) : vWP.y-SY; float foot = side*step(-.02,lo)*exp(-max(lo,0.)*(5.+4.*mid.r)); c *= 1.-.50*foot; r = mix(r, .8, foot*.4);
    if (L < .5 && k > .95) { float line = side*step(-.02,lo)*(1.-smoothstep(.115,.119,lo)); c = mix(c, c*vec3(.30,.31,.33), line*N.a); } // the dark band painted along the foot of every wall
  }
  gCol = max(c, vec3(.004)); gRough = r; gMetal = met; gBump = b; gLie = 0.;
  if ((L > .5 && L < 1.5 || k > 1.5) && wn.y > .7) { // decks: drifts in the corners, trodden thin where people walk, the paint shows through
    float deep = .35, walk = .55; if (vWP.y < SY+.5) { vec2 q = texture(uDeck, (vWP.xz-uDeckAt.xy)/uDeckAt.zw).rg; deep = q.r; walk = q.g; } else { float e = min(min(vEdge.x,vEdge.z),min(vEdge.y,vEdge.w)); deep = exp(-max(e-.05,0.)*2.2); }
    vec2 roof = abs(vWP.xz-vec2(0., 26.5))-(vWP.y < SY+1.6 ? vec2(12., 3.3) : vWP.y < SY+4. ? vec2(3.5, 2.5) : vec2(-9.)); float open = smoothstep(-.03, .05, max(roof.x, roof.y)); /* the houses are the only roofs, and the map of heights is too coarse to draw their edge */ vec4 f = texture(uNoise, vWP.xz*1.7), g = texture(uNoise, vWP.xz*6.3), h2 = texture(uNoise, vWP.xz*.21+.6);
    float h = deep*1.15+(h2.r-.5)*1.1+(mid.r-.5)*.8+(f.r-.5)*.42+(g.g-.5)*.16-.14-walk*(.55+.35*f.b); h *= .10; h -= .16*(1.-open)*k;
    float sn = smoothstep(-.001,.004,h), slush = smoothstep(-.050,-.002,h)*(1.-sn)*open; // thin, trodden: grey ice and grains between
    gCol = mix(gCol, gCol*.72, slush*.8); float film = slush*smoothstep(.42,.62,f.a*.6+g.r*.5); gCol = mix(gCol, vec3(.36,.42,.50)*(.7+.5*g.a), film*.75); gRough = mix(gRough, mix(.30,.75,film), slush); gBump = mix(gBump, gBump*.5+(g.rg-.5)*.3, slush);
    if (sn > .003) { float thick = .05, up = smoothstep(0.,1.,clamp(h/(thick*1.5),0.,1.)), tr = smoothstep(.10,.6,walk); float lump = (f.r-.5)*.75+(g.g-.5)*.30; gLie = sn*thick*(up+(.35+.5*tr)*lump); gCol = mix(gCol, snowTone(big.r, f.a)*mix(.78,1.,up)*mix(1.,.88,tr), sn); gRough = mix(gRough,.92,sn); gBump = mix(gBump,(g.rg-.5)*.4,sn); gGlow += SUN_E*crystals(vWP, wn, cameraPosition)*sn*1.6; }
    return;
  }
  if (k > .01 && (wn.y > .12 || vWP.y > SY+.04)) snowOn(wn, big, mid, min(k, 1.));
  return;
}
`
/** Rust and soot: pictures laid over the plating by multiplying, so welds and light stay as they are. */
const overlay = (A) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, toneMapped: false, uniforms: { uShipA: { value: A } },
  vertexShader: 'attribute vec4 aSurf; varying vec2 vU; varying float vK; void main(){ vU = uv; vec4 p = viewMatrix*vec4(position,1.); vK = aSurf.z*exp(p.z*.012); gl_Position = projectionMatrix*p; }', fragmentShader: 'precision highp sampler2DArray; uniform sampler2DArray uShipA; varying vec2 vU; varying float vK; void main(){ vec3 c = texture(uShipA, vec3(vU, 2.)).rgb; gl_FragColor = vec4(mix(vec3(1.), min(c*c*1.03, vec3(1.)), vK), 1.); }' })

export function createSkin({ renderer, surf, model, deck, size }) {
  const { A, N } = packSkin(renderer, model, size)
  const material = surf.make({ key: 'ship', uniforms: { uShipA: { value: A }, uShipN: { value: N }, uDeck: { value: deck.texture }, uDeckAt: { value: deck.area } }, fragHead: HEAD, pre: MAIN })
  return { material, overlay: overlay(A) }
}
