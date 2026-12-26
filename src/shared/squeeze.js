// Makes pictures small on the graphics card, by the graphics card itself: they come as WebP (small to download) and lie there as BC7 or BC5 blocks,
// a quarter of the memory of an ordinary picture. Works for single pictures and for whole stacks (texture arrays) the game has painted itself.
//   kind 'color'   BC7, red green blue (alpha), kept as sRGB     'data'  BC7, plain numbers     'normal'  BC5, only x and y, each with its own scale
// Every card in an ordinary computer can read these. Where one cannot (telephones), able(gl) is false and pictures stay as they were.
const BC7 = 0x8E8C, BC7_SRGB = 0x8E8D, BC5 = 0x8DBD

const VERT = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`
const HEAD = (stack) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray;
uniform ${stack ? 'sampler2DArray' : 'sampler2D'} src; uniform int lod, layer; uniform bool gamma;
vec4 at(ivec2 p){ return texelFetch(src, ${stack ? 'ivec3(p, layer)' : 'p'}, lod); }
vec3 toLin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 toGam(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }`
// The next smaller size: the mean of four dots, in light and not in stored numbers when it is a colour.
const HALF = (stack) => `${HEAD(stack)}
out vec4 o;
void main(){ ivec2 s = textureSize(src, lod).xy - 1, p = ivec2(gl_FragCoord.xy) * 2; vec4 q[4]; vec4 m = vec4(0.);
  for (int i = 0; i < 4; i++) { q[i] = at(min(p + ivec2(i & 1, i >> 1), s)); if (gamma) q[i].rgb = toLin(q[i].rgb); m += q[i]; } m *= .25; o = gamma ? vec4(toGam(m.rgb), m.a) : m; }`
const PACK = (stack) => `${HEAD(stack)}
uniform int kind; uniform bool stored; out uvec4 o; vec4 px[16]; int ix[16], keep[16];
// BC7, mode 6: one line through the 16 colours, 16 steps on it
float place(vec4 a, vec4 b){ vec4 d = b - a; float l = dot(d, d), e = 0.; for (int i = 0; i < 16; i++) { int k = l < .5 ? 0 : clamp(int(dot(px[i] - a, d) / l * 15. + .5), 0, 15); ix[i] = k; float w = floor(float(k) * 64. / 15. + .5); vec4 c = floor((a * (64. - w) + b * w + 32.) / 64.) - px[i]; e += dot(c, c); } return e; }
uvec4 snap(vec4 e, bool full, out float p){ vec4 a = clamp(floor(e * .5 + .5), 0., 127.), b = clamp(floor((e - 1.) * .5 + .5), 0., 127.), da = a * 2. - e, db = b * 2. + 1. - e; bool one = full || dot(db, db) < dot(da, da); p = one ? 1. : 0.; return uvec4(one ? b : a); }
uvec4 bc7(){
  vec4 mean = vec4(0.), lo = vec4(255.), hi = vec4(0.); for (int i = 0; i < 16; i++) { mean += px[i]; lo = min(lo, px[i]); hi = max(hi, px[i]); } mean /= 16.; bool full = lo.a > 254.5;
  mat4 C = mat4(0.); for (int i = 0; i < 16; i++) { vec4 d = px[i] - mean; C += outerProduct(d, d); }
  vec4 v = C[0]; if (dot(C[1], C[1]) > dot(v, v)) v = C[1]; if (dot(C[2], C[2]) > dot(v, v)) v = C[2]; if (dot(C[3], C[3]) > dot(v, v)) v = C[3];
  for (int i = 0; i < 8; i++) { float l = length(v); if (l < 1e-6) break; v = C * (v / l); } float l = length(v); v = l < 1e-6 ? vec4(0.) : v / l;
  float t0 = 0., t1 = 0.; for (int i = 0; i < 16; i++) { float t = dot(px[i] - mean, v); t0 = min(t0, t); t1 = max(t1, t); }
  vec4 a = clamp(mean + v * t0, 0., 255.), b = clamp(mean + v * t1, 0., 255.); float best = 1e9, pa = 0., pb = 0.; uvec4 A = uvec4(0u), B = uvec4(0u);
  for (int n = 0; n < 4; n++) {
    float p, q; uvec4 ia = snap(a, full, p), ib = snap(b, full, q); float e = place(vec4(ia) * 2. + p, vec4(ib) * 2. + q);
    if (e < best) { best = e; A = ia; B = ib; pa = p; pb = q; for (int i = 0; i < 16; i++) keep[i] = ix[i]; } else if (n > 1) break;
    float aa = 0., ab = 0., bb = 0.; vec4 xa = vec4(0.), xb = vec4(0.); // the ends that fit these steps best
    for (int i = 0; i < 16; i++) { float w = float(ix[i]) / 15., u = 1. - w; aa += u * u; ab += u * w; bb += w * w; xa += px[i] * u; xb += px[i] * w; }
    float det = aa * bb - ab * ab; if (abs(det) < 1e-4) break; a = clamp((xa * bb - xb * ab) / det, 0., 255.); b = clamp((xb * aa - xa * ab) / det, 0., 255.);
  }
  if (keep[0] > 7) { uvec4 s = A; A = B; B = s; float p = pa; pa = pb; pb = p; for (int i = 0; i < 16; i++) keep[i] = 15 - keep[i]; }
  uvec4 w = uvec4(0x40u | A.r << 7 | B.r << 14 | A.g << 21 | (B.g & 15u) << 28, B.g >> 4 | A.b << 3 | B.b << 10 | A.a << 17 | B.a << 24 | uint(pa) << 31, uint(pb) | uint(keep[0]) << 1, 0u);
  for (int i = 1; i < 8; i++) w.z |= uint(keep[i]) << (4 * i); for (int i = 8; i < 16; i++) w.w |= uint(keep[i]) << (4 * (i - 8)); return w;
}
// BC5: two pictures of one channel, each with two ends and 8 steps
uvec2 one(int c){
  float lo = 255., hi = 0.; for (int i = 0; i < 16; i++) { lo = min(lo, px[i][c]); hi = max(hi, px[i][c]); }
  float a = hi, b = lo, best = 1e9; uvec2 w = uvec2(0u);
  for (int n = 0; n < 3; n++) { float r0 = floor(a + .5), r1 = floor(b + .5); if (r0 <= r1) { if (n == 0) return uvec2(uint(r0) | uint(r0) << 8, 0u); break; }
    float e = 0., aa = 0., ab = 0., bb = 0., xa = 0., xb = 0.; uvec2 t = uvec2(uint(r0) | uint(r1) << 8, 0u);
    for (int i = 0; i < 16; i++) { float v = px[i][c]; int k = clamp(int((r0 - v) / (r0 - r1) * 7. + .5), 0, 7); float u = float(k) / 7., d = mix(r0, r1, u) - v; e += d * d; aa += (1. - u) * (1. - u); ab += u * (1. - u); bb += u * u; xa += v * (1. - u); xb += v * u;
      uint code = k == 0 ? 0u : k == 7 ? 1u : uint(k + 1); int at = 16 + 3 * i; if (at < 32) t.x |= code << at; if (at > 29) t.y |= at < 32 ? code >> (32 - at) : code << (at - 32); }
    if (e < best) { best = e; w = t; } float det = aa * bb - ab * ab; if (abs(det) < 1e-4) break; a = clamp((xa * bb - xb * ab) / det, 0., 255.); b = clamp((xb * aa - xa * ab) / det, 0., 255.); }
  return w;
}
void main(){ ivec2 b = ivec2(gl_FragCoord.xy) * 4, s = textureSize(src, lod).xy - 1; for (int i = 0; i < 16; i++) { vec4 c = at(min(b + ivec2(i & 3, i >> 2), s)); if (stored) c.rgb = toGam(c.rgb); px[i] = floor(c * 255. + .5); }
  if (kind == 1) o = uvec4(one(0), one(1)); else o = bc7(); }`

const cards = new WeakMap()
export const able = (gl) => !!(gl.getExtension('EXT_texture_compression_bptc') && gl.getExtension('EXT_texture_compression_rgtc'))
function card(gl) {
  let c = cards.get(gl); if (c) return c
  const build = (f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o) } gl.linkProgram(p); return p }
  const ready = (p) => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('squeeze: ' + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' ')); const u = {}; for (const n of ['src', 'lod', 'layer', 'gamma', 'kind', 'stored']) u[n] = gl.getUniformLocation(p, n); return { p, u } }
  const made = {}, want = (n, f) => (made[n] ||= build(f)), done = {}
  c = { get: (n) => (done[n] ||= ready(want(n, (n.startsWith('half') ? HALF : PACK)(n.endsWith('s'))))), start() { for (const n of ['half', 'pack']) want(n, (n === 'half' ? HALF : PACK)(false)) }, vao: gl.createVertexArray(), fb: gl.createFramebuffer(), pbo: gl.createBuffer() }
  cards.set(gl, c); return c
}
/** Lets the browser build the programs beside everything else, so the first picture does not wait for them. */
export const warmSqueeze = (gl) => { if (able(gl)) card(gl).start() }

/**
 * from: an ImageBitmap or picture, or { texture, width, height, layers, srgb } = one that is on the card already with all its smaller sizes (layers: only for a stack; srgb: the card keeps it as sRGB).
 * Gives { texture, w, h, layers, levels, bytes }: a new WebGL texture, or `to`, one that has its room already. Everything it changed in gl has to be reset afterwards (renderer.resetState()).
 */
export function squeeze(gl, from, { kind = 'color', repeat = false, anisotropy = 8, to = null } = {}) {
  const C = card(gl), ours = !from.texture, stack = !!from.layers, w = from.width, h = from.height, layers = from.layers || 1, levels = Math.floor(Math.log2(Math.max(w, h))) + 1
  const T = stack ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, inside = kind === 'normal' ? BC5 : kind === 'color' ? BC7_SRGB : BC7
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.disable(gl.RASTERIZER_DISCARD); gl.colorMask(true, true, true, true); gl.bindVertexArray(C.vao); gl.activeTexture(gl.TEXTURE0); gl.bindSampler?.(0, null)
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.PACK_ALIGNMENT, 4); gl.pixelStorei(gl.PACK_ROW_LENGTH, 0)
  let src = from.texture
  if (ours) {
    src = gl.createTexture(); gl.bindTexture(T, src); gl.texStorage2D(T, levels, gl.RGBA8, w, h); gl.texSubImage2D(T, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from)
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    if (kind === 'color') { // smaller sizes from light, as the card does it for sRGB pictures
      const { p, u } = C.get('half'); gl.useProgram(p); gl.uniform1i(u.src, 0); gl.uniform1i(u.gamma, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, C.fb)
      for (let l = 1; l < levels; l++) { gl.texParameteri(T, gl.TEXTURE_BASE_LEVEL, l - 1); gl.texParameteri(T, gl.TEXTURE_MAX_LEVEL, l - 1); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, src, l); gl.viewport(0, 0, Math.max(1, w >> l), Math.max(1, h >> l)); gl.uniform1i(u.lod, 0); gl.drawArrays(gl.TRIANGLES, 0, 3) }
      gl.texParameteri(T, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(T, gl.TEXTURE_MAX_LEVEL, levels - 1)
    } else gl.generateMipmap(T)
  }
  if (!to) { to = gl.createTexture(); gl.bindTexture(T, to); if (stack) gl.texStorage3D(T, levels, inside, w, h, layers); else gl.texStorage2D(T, levels, inside, w, h)
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(T, gl.TEXTURE_WRAP_T, wrap)
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, anisotropy) }
  const bw = Math.ceil(w / 4), bh = Math.ceil(h / 4), blocks = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, blocks); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, bw, bh); gl.bindTexture(gl.TEXTURE_2D, null)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, C.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, bw * bh * 16, gl.STREAM_COPY)
  const { p, u } = C.get(stack ? 'packs' : 'pack'); gl.useProgram(p); gl.uniform1i(u.src, 0); gl.uniform1i(u.kind, kind === 'normal' ? 1 : 0); gl.uniform1i(u.stored, from.srgb ? 1 : 0); gl.bindFramebuffer(gl.FRAMEBUFFER, C.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, blocks, 0)
  let bytes = 0
  for (let n = 0; n < layers; n++) for (let l = 0; l < levels; l++) {
    const lw = Math.max(1, w >> l), lh = Math.max(1, h >> l), x = Math.ceil(lw / 4), y = Math.ceil(lh / 4), size = x * y * 16
    gl.bindTexture(T, src); gl.uniform1i(u.lod, l); gl.uniform1i(u.layer, n); gl.viewport(0, 0, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.readPixels(0, 0, x, y, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, C.pbo); gl.bindTexture(T, to); if (stack) gl.compressedTexSubImage3D(T, l, 0, 0, n, lw, lh, 1, inside, size, 0); else gl.compressedTexSubImage2D(T, l, 0, 0, lw, lh, inside, size, 0)
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, C.pbo); bytes += size
  }
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.bindTexture(T, null); gl.deleteTexture(blocks); if (ours) gl.deleteTexture(src)
  return { texture: to, w, h, layers, levels, bytes }
}
