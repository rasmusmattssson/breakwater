// What lies on the graphics card in a match: every picture with its size, from the biggest down.
//   node tools/shot.mjs --port 5230 --query "auto=1&manual=1&seed=7&bots=15" --script tools/pack/memory.mjs        LIST=60 how many to print
/** Runs in the page. */
export const count = () => {
  const g = window.__game, seen = new Map(), names = new Map(), r = g.renderer
  const type = { 1009: 1, 1015: 4, 1016: 2, 1014: 4, 1020: 4, 1012: 2, 35902: 4 }, ch = { 1023: 4, 1022: 4, 1028: 1, 1030: 2, 1026: 1, 1027: 1 }
  const size = (t) => {
    const im = Array.isArray(t.image) ? t.image[0] : t.image || {}, w = im.width || im.naturalWidth || t.source?.data?.width || 0, h = im.height || im.naturalHeight || 0, d = im.depth || (Array.isArray(t.image) ? t.image.length : 1) || 1
    if (t.userData.squeezed) return { w, h, d, b: t.userData.squeezed, small: true }
    if (t.isCompressedTexture) { const m0 = t.mipmaps[0], n = im.depth || 1; return { w: m0.width, h: m0.height, d: n, b: t.mipmaps.reduce((s, m) => s + Math.ceil(m.width / 4) * Math.ceil(m.height / 4) * 16 * n, 0), small: true } } // BC7 and BC5: one byte per dot
    const mip = t.generateMipmaps ? 4 / 3 : 1; return { w, h, d, b: w * h * d * (ch[t.format] || 4) * (type[t.type] || 1) * mip }
  }
  const see = (t, who) => { if (!t?.isTexture || !r.properties.get(t).__webglTexture) return; if (!seen.has(t.uuid)) seen.set(t.uuid, { t, ...size(t) }); (names.get(t.uuid) || names.set(t.uuid, new Set()).get(t.uuid)).add(who) }
  const look = (o, who, deep = 0) => { if (!o || deep > 2) return; if (o.isTexture) return see(o, who); if (Array.isArray(o)) return o.forEach((x) => look(x, who, deep + 1)); if (typeof o === 'object' && deep < 2 && !o.isObject3D) for (const k in o) { const v = o[k]; if (v?.isTexture) see(v, who + '.' + k); else if (v && typeof v === 'object' && 'value' in v) look(v.value, who + '.' + k, deep + 1) } }
  const mats = (m, who) => { for (const x of [m].flat()) { if (!x) continue; look(x, who); look(x.uniforms, who); look(x.userData?.u, who); const p = r.properties.get(x); look(p.uniforms, who) } }
  for (const s of [g.scene, g.viewScene]) s.traverse((o) => { if (o.material) mats(o.material, o.name || o.parent?.name || o.type); if (o.shadow?.map) see(o.shadow.map.texture, 'shadow') })
  for (const [k, t] of Object.entries(g.post.targets || {})) if (t?.texture) see(t.texture, 'post.' + k)
  const list = [...seen.entries()].map(([id, s]) => ({ mb: +(s.b / 1048576).toFixed(1), size: `${s.w}x${s.h}${s.d > 1 ? 'x' + s.d : ''}`, who: [...names.get(id)].slice(0, 2).join(' | ').slice(0, 90), file: (s.small ? 'squeezed ' : '') + (s.t.userData?.name || (s.t.image?.currentSrc || '').split('/').pop().slice(0, 40)) })).sort((a, b) => b.mb - a.mb)
  return { counted: r.info.memory.textures, found: list.length, total: Math.round(list.reduce((s, x) => s + x.mb, 0)), list }
}
export default async ({ run, step }) => {
  await step(2); const out = await run(count)
  console.log(`pictures on the card: three counts ${out.counted}, found ${out.found}, ${out.total} MB`)
  for (const x of out.list.slice(0, Number(process.env.LIST || 60))) console.log(String(x.mb).padStart(7), x.size.padEnd(15), x.who, x.file)
}
