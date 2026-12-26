// Packs a .glb without changing a single number in it. The numbers of every list are put in an order that zips well, and the whole is deflated: a third of the size, and exactly the same bytes when it is opened.
// Used by both builds (vite.config.js); src/shared/glb-open.js undoes it in the browser. For each list the best of these orders is taken:
//   0  all first bytes, all second bytes ..., each as the step from the one before      1  whole numbers (2 or 4 bytes): the step from the same number of the vertex before, small whichever way it goes, then as 2      2  only sorted by byte
import { deflateRawSync } from 'node:zlib'
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 }
const sorted = (src, n, step, diff) => { const out = Buffer.allocUnsafe(n * step); let o = 0; for (let b = 0; b < step; b++) for (let k = 0, was = 0; k < n; k++) { const v = src[k * step + b]; out[o++] = diff ? (v - was) & 255 : v; was = v } return out }
function steps(src, n, step, word) {
  const z = Buffer.allocUnsafe(n * step), wide = word === 4, per = step / word
  for (let c = 0; c < per; c++) for (let k = 0, was = 0; k < n; k++) { const at = k * step + c * word, v = wide ? src.readUInt32LE(at) : src.readUInt16LE(at), d = wide ? (v - was) | 0 : ((v - was) << 16) >> 16; was = v; wide ? z.writeUInt32LE(((d << 1) ^ (d >> 31)) >>> 0, at) : z.writeUInt16LE(((d << 1) ^ (d >> 15)) & 0xffff, at) }
  return sorted(z, n, step, false)
}
export function pack(glb) {
  const jl = glb.readUInt32LE(12), json = JSON.parse(glb.subarray(20, 20 + jl)), at = 20 + jl + 8, plan = [], out = Buffer.from(glb), len = (b) => deflateRawSync(b, { level: 6 }).length
  ;(json.bufferViews || []).forEach((v, i) => {
    const a = (json.accessors || []).find((a) => a.bufferView === i); if (!a) return
    const word = SIZE[a.componentType], step = v.byteStride || word * NUM[a.type], from = at + (v.byteOffset || 0), n = Math.floor(v.byteLength / step); if (n < 16) return
    const src = glb.subarray(from, from + n * step), ways = [[0, sorted(src, n, step, true)], [2, sorted(src, n, step, false)]]; if (word > 1 && step % word === 0) ways.push([1, steps(src, n, step, word)])
    let best = null; for (const [way, b] of ways) { const l = len(b); if (!best || l < best[2]) best = [way, b, l] }
    best[1].copy(out, from); plan.push([from, n, step, best[0], word])
  })
  const head = Buffer.from(JSON.stringify(plan)), top = Buffer.alloc(8); top.write('BWP1'); top.writeUInt32LE(head.length, 4)
  return deflateRawSync(Buffer.concat([top, head, out]), { level: 9, memLevel: 9 })
}
