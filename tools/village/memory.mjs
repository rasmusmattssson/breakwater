// Graphics memory by adding up every texture, target and buffer the renderer knows, and how long the start took.
//   node tools/shot.mjs --port 5231 --query "auto=1&manual=1&god=1&bots=0&seed=7&village=1" --script tools/village/memory.mjs      and once more without village=1
export default async ({ run }) => {
  await new Promise((r) => setTimeout(r, 5000)) // the last pictures are still being squeezed when the start screen is up
  const r = await run(() => { const g = window.__game; g.step(1); const T = g.THREE, tex = new Set(), geo = new Set(); const size = (t) => { const i = t.image || {}, w = i.width || t.source?.data?.width || 0, h = i.height || t.source?.data?.height || 0, d = i.depth || 1; const px = t.isCompressedTexture ? null : (t.format === T.RedFormat ? 1 : t.format === T.RGFormat ? 2 : 4) * (t.type === T.HalfFloatType ? 2 : t.type === T.FloatType ? 4 : 1)
      if (px === null) return (t.mipmaps || []).reduce((s, m) => s + (m.data?.byteLength || 0), 0); return w * h * d * px * (t.generateMipmaps || (t.mipmaps || []).length ? 1.333 : 1) }
    const take = (v) => { if (v?.isTexture) tex.add(v); else if (Array.isArray(v)) v.forEach(take) }
    for (const s of [g.scene, g.viewScene]) s.traverse((o) => { if (o.geometry) geo.add(o.geometry); for (const m of [].concat(o.material || [])) { for (const k in m) take(m[k]); for (const k in m.uniforms || {}) take(m.uniforms[k]?.value); const u = g.renderer.properties?.get(m)?.uniforms; for (const k in u || {}) take(u[k]?.value) } if (o.instanceMatrix) geo.add({ attributes: { i: o.instanceMatrix } }) })
    let gb = 0; const seen = new Set(); for (const x of geo) for (const a of [...Object.values(x.attributes || {}), x.index].filter(Boolean)) { const d = a.array || a.data?.array; if (d && !seen.has(d.buffer)) { seen.add(d.buffer); gb += d.byteLength } }
    let tb = 0; const big = []; for (const t of tex) { const b = size(t); tb += b; big.push([b / 1e6, t.name || t.constructor.name, t.image?.width, t.image?.height]) }
    return { shapes: gb / 1e6, textures: tb / 1e6, count: g.renderer.info.memory, big: big.sort((a, b) => b[0] - a[0]).slice(0, 6), start: performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd, marks: performance.getEntriesByType('measure').map((m) => [m.name, Math.round(m.duration)]) } })
  console.log('shapes', r.shapes.toFixed(1), 'MB, pictures', r.textures.toFixed(1), 'MB', JSON.stringify(r.count)); console.log(r.big.map((b) => b[0].toFixed(1) + ' ' + b.slice(1).join(' ')).join(' | ')); if (r.marks.length) console.log(JSON.stringify(r.marks))
}
