// connected pieces of each gun's body with their boxes, to see which can be lifted off
export default async ({ run }) => {
  for (const id of (process.env.GUN || 'ar').split(',')) {
    const r = await run(async (id) => {
      const { buildWeaponMesh } = await import('/src/weapons/mesh.js'); const g = buildWeaponMesh(id, { detail: 'view' })
      const geo = g.userData.parts.body.geometry, P = geo.attributes.position, I = geo.index, n = P.count, t0 = performance.now()
      const id2 = new Map(), par = new Int32Array(n).map((_, i) => i), find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i }
      for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 5e4)},${Math.round(P.getY(i) * 5e4)},${Math.round(P.getZ(i) * 5e4)}`, j = id2.get(k); if (j === undefined) id2.set(k, i); else par[find(i)] = find(j) }
      for (let i = 0; i < I.count; i += 3) { const a = find(I.getX(i)); par[find(I.getX(i + 1))] = a; par[find(I.getX(i + 2))] = find(a) }
      const B = new Map(); for (let i = 0; i < I.count; i++) { const v = I.getX(i), f = find(v); let b = B.get(f); if (!b) B.set(f, (b = [9, 9, 9, -9, -9, -9, 0])); const x = P.getX(v), y = P.getY(v), z = -P.getZ(v); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z); b[6] += 1 / 3 }
      return { ms: performance.now() - t0, tris: I.count / 3, list: [...B.values()].filter((b) => b[4] > 0.075).sort((a, b) => a[2] - b[2]).map((b) => b.map((v, i) => i < 6 ? (v * 1000).toFixed(0) : Math.round(v)).join(' ')) }
    }, id)
    console.log(id, r.ms.toFixed(0) + ' ms', r.tris, r.list.length + ' pieces\n' + r.list.join('\n'))
  }
}
