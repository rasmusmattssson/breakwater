/** Undoes tools/pack/glb.js: gives exactly the bytes of the .glb again. (Only the built versions carry packed shapes; the dev server gives out the .glb files as they are.) */
export async function openPacked(buffer) {
  const all = new Uint8Array(await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), hl = new DataView(all.buffer).getUint32(4, true), plan = JSON.parse(new TextDecoder().decode(all.subarray(8, 8 + hl))), out = all.slice(8 + hl), v = new DataView(out.buffer)
  for (const [from, n, step, way, word] of plan) {
    const src = out.slice(from, from + n * step), diff = way === 0
    for (let b = 0, s = 0; b < step; b++) { let was = 0; for (let k = 0, o = from + b; k < n; k++, o += step) out[o] = was = diff ? (was + src[s++]) & 255 : src[s++] }
    if (way !== 1) continue
    if (word === 4) for (let c = 0; c < step; c += 4) for (let k = 0, was = 0, o = from + c; k < n; k++, o += step) { const q = v.getUint32(o, true); was = (was + ((q >>> 1) ^ -(q & 1))) | 0; v.setInt32(o, was, true) }
    else for (let c = 0; c < step; c += 2) for (let k = 0, was = 0, o = from + c; k < n; k++, o += step) { const q = v.getUint16(o, true); was = (was + ((q >>> 1) ^ -(q & 1))) & 0xffff; v.setUint16(o, was, true) }
  }
  return out.buffer
}
