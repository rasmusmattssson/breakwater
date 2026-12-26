// Does the parachute touch anything on its way down, at any of the twelve places? Looks at the triangles that are drawn, not only at what can be collided with.
//   node tools/shot.mjs --port 5226 --query "auto=1&manual=1&bots=0&seed=7" --script tools/drops/ways.mjs
export default async ({ run }) => {
  console.log(await run(() => {
    const g = window.__game, P = g.world.drops.map((d) => d.position || d), R = 2.75, ways = []
    for (let i = 0; i < P.length; i++) { const d = g.match.drops.begin({ at: i }); ways.push({ x: d.ground.x, y: d.ground.y, z: d.ground.z, sx: d.slant.x, sz: d.slant.z, hits: new Map(), n: 0 }); g.match.drops.stop() }
    g.scene.traverse((o) => { if (!o.isMesh || !/^(solid|detail|far|containers (20|40)|props casting)/.test(o.name)) return
      const p = o.geometry.attributes.position.array, ix = o.geometry.index?.array, n = ix ? ix.length : p.length / 3, e = o.matrixWorld.elements
      for (let i = 0; i < n; i += 3) for (let k = 0; k < 4; k++) { // corners and the middle of each triangle
        let x = 0, y = 0, z = 0; for (let q = 0; q < 3; q++) if (k === 3 || q === k) { const v = (ix ? ix[i + q] : i + q) * 3, w = k === 3 ? 1 / 3 : 1; x += p[v] * w; y += p[v + 1] * w; z += p[v + 2] * w }
        if (y < 4.3 && k < 3) continue; const X = x * e[0] + e[12], Y = y + e[13], Z = z * e[10] + e[14]
        for (const w of ways) { const h = Y - w.y - 5.4; if (h < -0.9 || h > 38) continue; const a = X - w.x - w.sx * Math.max(0, h), b = Z - w.z - w.sz * Math.max(0, h); if (a * a + b * b < R * R) { w.n++; const key = `${o.name} y ${Y.toFixed(0)}`; w.hits.set(key, (w.hits.get(key) || 0) + 1) } }
      } })
    let bad = 0; const l = ways.map((w, i) => { if (w.n > 0) bad++; return `${w.n ? 'FAIL' : 'PASS'} place ${i} (${w.x.toFixed(1)}, ${w.z.toFixed(1)}) leans ${w.sx.toFixed(2)}, ${w.sz.toFixed(2)}${w.n ? ' touches ' + [...w.hits].slice(0, 5).map((q) => q.join(' x')).join(', ') : ''}` })
    const half = [0, 0]; for (const w of ways) half[w.x > 0 ? 1 : 0]++
    return l.join('\n') + `\n${bad ? 'FAIL' : 'PASS'} ways ${ways.length - bad} of ${ways.length} free\n${half[0] === half[1] ? 'PASS' : 'FAIL'} halves ${half}` }))
}
