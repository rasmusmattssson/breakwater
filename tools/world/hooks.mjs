// Does everything the other parts read from the map stand where people can use it? Ladders, ziplines, hold places, drops, the gun console.
//   node tools/shot.mjs --port 5221 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/world/hooks.mjs
export default async ({ run }) => {
  const out = await run(() => {
    const g = window.__game, V = g.THREE.Vector3, { physics: ph, nav, world: w } = g, out = [], ok = (n, v, extra = '') => out.push(`${v ? 'PASS' : 'FAIL'} ${n} ${extra}`), f = (p) => p.toArray().map((v) => v.toFixed(1)).join()
    const stands = (p, r = 0.36) => { const h = ph.groundAt(p.x, p.z, p.y + 0.4, 1.2); return !!h && Math.abs(h.y - p.y) < 0.06 && ph.bodyFits(p, 1.8, r) }
    const near = (p) => { let b = null, d = 1e9; for (const n of nav.nodes) { const q = n.p.distanceTo(p); if (q < d) { d = q; b = n } } return d }
    const bad = [], up = new V(0, 1, 0)
    w.ladders.forEach((l, i) => { for (const k of ['bottom', 'top']) if (!stands(l[k])) bad.push(`${i} ${k} ${f(l[k])}`); if (near(l.bottom) > 1.2) bad.push(`${i} bottom off the walkways ${f(l.bottom)}`)
      const dir = new V(-Math.sin(l.yaw), 0, -Math.cos(l.yaw)), hit = ph.raycast(l.bottom.clone().setY(l.bottom.y + 1.05), dir, 1, 'blocksMove'); if (!hit || hit.distance < 0.3 || hit.distance > 0.7) bad.push(`${i} no wall in front, ${hit?.distance}`)
      for (let y = l.bottom.y; y < l.top.y; y += 0.3) if (!ph.bodyFits(l.bottom.clone().setY(y + 0.02), 1.8, 0.3)) { bad.push(`${i} blocked at ${y.toFixed(1)}`); break } })
    ok('ladders', !bad.length, `${w.ladders.length} ${bad.join(' | ')}`)
    bad.length = 0; w.ziplines.forEach((z, i) => { if (z.from.y <= z.to.y) bad.push(`${i} runs uphill`)
      for (const k of ['from', 'to']) { const h = ph.groundAt(z[k].x, z[k].z, z[k].y - 1.5, 2); if (!h || Math.abs(z[k].y - h.y - 2.2) > 0.12 || !ph.bodyFits(new V(z[k].x, h.y, z[k].z), 1.8, 0.36)) bad.push(`${i} ${k} ${h ? (z[k].y - h.y).toFixed(2) : 'no floor'}`) }
      const len = z.from.distanceTo(z.to); for (let u = 0.12; u < 0.93; u += 0.04) { const p = z.from.clone().lerp(z.to, u); p.y -= len * 0.02 * 4 * u * (1 - u) + 2.16; if (!ph.bodyFits(p, 1.8, 0.3)) { bad.push(`${i} something in the way at ${f(p)}`); break } } })
    ok('ziplines', w.ziplines.length > 1 && !bad.length, `${w.ziplines.length} ${bad.join(' | ')}`)
    bad.length = 0; for (const d of w.drops) { if (!stands(d, 0.5)) bad.push('no floor ' + f(d)); if (ph.raycast(d.clone().setY(d.y + 0.3), up, 60, 'blocksBullets')) bad.push('under a roof ' + f(d)); if (near(d) > 0.9) bad.push('off the walkways ' + f(d)) }
    ok('drops', w.drops.length >= 8 && !bad.length, `${w.drops.length} ${bad.join(' | ')}`)
    const len = (p, a) => { if (!p) return 1e9; let s = 0, q = a; for (const x of p) { s += x.distanceTo(q); q = x } return s }
    for (const z of w.zones) { // free floor inside, and the way there from both sides
      const inside = nav.nodes.filter((n) => z.box.containsPoint(n.p.clone().setY(n.p.y + 0.2))), c = z.box.getCenter(new V()), m = inside.sort((a, b) => a.p.distanceTo(c) - b.p.distanceTo(c))[0]
      const way = (t) => { const l = w.spawns[t].map((s) => (m ? len(nav.findPath(s.position, m.p), s.position) : 1e9)).sort((a, b) => a - b); return [l[0], l.reduce((a, b) => a + b, 0) / l.length] }, b = way('blue'), r = way('red')
      ok(`hold place ${z.letter} ${z.name}`, inside.length > 8 && Math.abs(b[0] - r[0]) < 4 && Math.abs(b[1] - r[1]) < 4, `${inside.length} walkable points, nearest spawn blue ${b[0].toFixed(0)} red ${r[0].toFixed(0)}, average blue ${b[1].toFixed(0)} red ${r[1].toFixed(0)}`)
    }
    ok('gun console', stands(w.shipGuns.console) && near(w.shipGuns.console) < 0.9, f(w.shipGuns.console)); ok('gun muzzle is free', !ph.raycast(w.shipGuns.muzzle, new V(0, 0.8, -0.6).normalize(), 60, 'blocksBullets'), f(w.shipGuns.muzzle))
    return out
  })
  console.log(out.join('\n'))
}
