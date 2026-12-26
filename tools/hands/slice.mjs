// Prints how big each gun part is, and the outline at given distances forward: for each height the left and right edge, in mm.
//   GUN=ar AT=0.28,0.31 PART=body node tools/shot.mjs --port 5214 --query "only=none&auto=1&manual=1&bots=0" --script tools/hands/slice.mjs
export default async ({ run }) => {
  for (const id of (process.env.GUN || 'ar').split(',')) console.log(await run(async ({ id, at, parts, axis }) => {
    const { buildWeaponMesh } = await import('/src/weapons/mesh.js'), m = buildWeaponMesh(id, { detail: 'view' }), out = [`== ${id}`], mm = (x) => String(Math.round(x * 1000)).padStart(4)
    for (const [n, p] of Object.entries(m.userData.parts)) { p.geometry.computeBoundingBox(); const b = p.geometry.boundingBox, o = p.position; out.push(`${n.padEnd(8)} x ${mm(b.min.x + o.x)}..${mm(b.max.x + o.x)}  y ${mm(b.min.y + o.y)}..${mm(b.max.y + o.y)}  f ${mm(-b.max.z - o.z)}..${mm(-b.min.z - o.z)}  tris ${p.geometry.index.count / 3}`) }
    for (const f of at) {
      const rows = {}
      for (const [n, p] of Object.entries(m.userData.parts)) {
        if (parts && !parts.includes(n)) continue; if (n === 'shell') continue
        const P = p.geometry.attributes.position, I = p.geometry.index, o = p.position, v = [[], [], []]
        for (let t = 0; t < I.count; t += 3) {
          for (let k = 0; k < 3; k++) { const i = I.getX(t + k); v[k][0] = P.getX(i) + o.x; v[k][1] = P.getY(i) + o.y; v[k][2] = -P.getZ(i) - o.z }
          const hit = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if ((a[2] < f) !== (b[2] < f)) { const u = (f - a[2]) / (b[2] - a[2]); hit.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]) } }
          if (hit.length === 2) for (let s = 0; s <= 8; s++) { const x = hit[0][0] + (hit[1][0] - hit[0][0]) * s / 8, y = hit[0][1] + (hit[1][1] - hit[0][1]) * s / 8, r = Math.round(y * 1000 / 5) * 5; const w = (rows[r] ??= [9, -9, new Set()]); w[0] = Math.min(w[0], x); w[1] = Math.max(w[1], x); w[2].add(n) }
        }
      }
      out.push(`f ${f}: ` + Object.keys(rows).map(Number).sort((a, b) => b - a).map((y) => `${y}[${Math.round(rows[y][0] * 1000)} ${Math.round(rows[y][1] * 1000)}${[...rows[y][2]].filter((n) => n !== 'body').map((n) => ' ' + n[0]).join('')}]`).join(' '))
    }
    return out.join('\n')
  }, { id, at: (process.env.AT || '').split(',').filter(Boolean).map(Number), parts: process.env.PART?.split(',') }))
}
