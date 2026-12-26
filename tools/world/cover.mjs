// Is there cover everywhere? Lists open ground more than 5 m from the nearest thing you can crouch behind, and the longest straight views.
//   node tools/shot.mjs --port 5221 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/world/cover.mjs
export default async ({ run }) => {
  console.log((await run(() => {
    const g = window.__game, V = g.THREE.Vector3, { nav, physics: ph } = g, out = [], grid = new Map(), C = 5
    for (const n of nav.nodes) if (n.cover) { const k = `${Math.floor(n.p.x / C)},${Math.floor(n.p.z / C)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n.p) }
    const far = []; for (const n of nav.nodes) { if (n.high) continue; let d = 99; const a = Math.floor(n.p.x / C), b = Math.floor(n.p.z / C); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const p of grid.get(`${a + i},${b + j}`) || []) if (Math.abs(p.y - n.p.y) < 1) d = Math.min(d, p.distanceTo(n.p)); if (d > 5) far.push([d, n.p]) }
    far.sort((a, b) => b[0] - a[0]); const seen = []; for (const [d, p] of far) if (!seen.some((s) => s[1].distanceTo(p) < 5)) seen.push([d, p])
    out.push(`${far.length} of ${nav.nodes.length} walkable points are more than 5 m from cover: ` + seen.slice(0, 14).map(([d, p]) => `${p.toArray().map((v) => v.toFixed(0))} (${d.toFixed(1)})`).join(' | '))
    const long = []; for (let i = 0; i < nav.nodes.length; i += 5) { if (nav.nodes[i].high || nav.nodes[i].p.y > 1.3) continue; const o = nav.nodes[i].p.clone(); o.y += 1.6; for (let k = 0; k < 24; k++) { const y = k * Math.PI / 12, h = ph.raycast(o, new V(-Math.sin(y), 0, -Math.cos(y)), 120, 'blocksSight'); const d = h ? h.distance : 120; if (d < 119) long.push([d, o, k * 15]) } }
    long.sort((a, b) => b[0] - a[0]); const L = []; for (const l of long) if (!L.some((s) => s[1].distanceTo(l[1]) < 9)) { L.push(l); if (L.length > 9) break }
    out.push(`${(100 * new Set(long.filter((l) => l[0] > 60).map((l) => l[1])).size / Math.ceil(nav.nodes.length / 5)).toFixed(1)}% of the ground sees further than 60 m. Longest: ` + L.map(([d, o, y]) => `${d.toFixed(0)} m at ${o.x.toFixed(0)},${(o.y - 1.6).toFixed(1)},${o.z.toFixed(0)} yaw ${y}`).join(' | ')); return out
  })).join('\n'))
}
