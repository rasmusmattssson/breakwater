// Does the nutcracker walk through whoever lies in its way? In whole matches somebody of its own team is laid down 3.4 m in front of it, again and again. Plain Node.   node tools/crawl/nut.mjs [seeds]
import { tally } from '../climb/lib.mjs'
globalThis.location ??= { search: '' }
const { createGame } = await import('../ai/boot.mjs'), { bodyPoint } = await import('../../src/core/physics.js'), { createLaunchers } = await import('../../src/weapons/launchers.js'), THREE = await import('three'), T = tally(), all = [], V = new THREE.Vector3()
for (let seed = 1; seed <= Number(process.argv[2] || 4); seed++) {
  const g = await createGame({ map: new URL('../hold/map.json', import.meta.url).pathname, seed, mode: 'bots', game: 'tdm', difficulty: 'regular', own: true, rules: true }), fly = createLaunchers(g); g.weapons.arc = fly.arc; g.weapons.launch = fly.launch; g.scene.add ??= () => {}
  let t = null, next = 0; const D = 1 / 60
  for (let i = 0; i < 60 * 240 && g.match.state === 'playing'; i++) {
    if (i === 600) g.match.kinds.call(); g.tick(D); fly.update(D); const now = g.time.now
    for (const q of g.actors.list) if (q.kind === 'nutcracker' || q === t?.o) q.health = q.maxHealth
    if (t) {
      const { q, o } = t; o.position.x = t.x; o.position.z = t.z; o.yaw = o.prone.yaw = t.yaw; o.velocity.x = o.velocity.z = 0; /* he keeps still */ if (!q.alive || !o.alive) { t = null; continue }
      const p = bodyPoint(o, q.position, V), d = Math.hypot(p.x - q.position.x, p.z - q.position.z); t.least = Math.min(t.least, d); { const b = g.ai.brains.get(q); if (d < 0.45 && !t.why) t.why = [b.mode, b.legs, 'waited ' + (b.nut.waited || 0).toFixed(1), 'pull ' + b.nut.pull, 'd0 ' + (t.d0 ?? d).toFixed(2), 'after ' + (now - t.at).toFixed(1)].join(', '); t.d0 ??= d } if (d < 0.45) t.on += D; if (g.ai.brains.get(q).legs === 'path' && g.ai.brains.get(q).reloadT <= 0 && g.ai.brains.get(q).mode !== 'fight') t.walk += D
      const past = (q.position.x - o.position.x) * t.dx + (q.position.z - o.position.z) * t.dz > 1.6 || Math.hypot(q.position.x - o.position.x, q.position.z - o.position.z) > 5.5
      if (past || t.walk > 12 || now - t.at > 25) { if (past || t.walk > 12) all.push({ least: t.least, on: t.on, t: t.walk, past, why: t.why, seed, at: q.position.toArray().map((x) => +x.toFixed(1)) }); g.posture.release(o, 'stand'); t = null; next = now + 1.5 } continue
    }
    if (now < next) continue
    const q = g.actors.list.find((a) => a.kind === 'nutcracker' && a.alive && a.march?.on && a.march.len && g.ai.brains.get(a)?.legs === 'path'); if (!q) continue
    const v = Math.hypot(q.velocity.x, q.velocity.z); if (v < 0.4) continue; const dx = q.velocity.x / v, dz = q.velocity.z / v, x = q.position.x + dx * 3.4, z = q.position.z + dz * 3.4, f = g.physics.groundAt(x, z, q.position.y + 0.6, 1.4); if (!f || !g.physics.lineClear(new THREE.Vector3(q.position.x, q.position.y + 0.5, q.position.z), new THREE.Vector3(x + dx, f.y + 0.5, z + dz), 'blocksMove')) continue
    const o = g.actors.list.find((a) => a.alive && a.team === q.team && a.kind !== 'nutcracker' && a.isBot && !a.climb && !a.lying); if (!o) continue
    o.position.set(x, f.y, z); o.velocity.set(0, 0, 0); o.yaw = Math.random() * 6.28; g.posture.pin(o); o.prone.yaw = o.yaw; t = { q, o, dx, dz, x, z, yaw: o.yaw, at: now, least: 9, on: 0, walk: 0 }
  }
}
const n = all.length, over = all.filter((r) => r.on > 0.25), slow = all.filter((r) => !r.past), mid = [...all].sort((a, b) => a.t - b.t)[n >> 1]
console.log(`${n} times somebody lay in its way: walked over ${over.length} times (${(100 * over.length / n).toFixed(0)}%), nearest on average ${(all.reduce((s, r) => s + r.least, 0) / n).toFixed(2)} m; past after ${mid?.t.toFixed(1)} s on average; not past after 12 s: ${slow.length}`, JSON.stringify(slow.slice(0, 5)))
if (process.env.WHY) for (const r of over) console.log(' ', r.seed, r.at.join(' '), r.why)
T.check(n >= 12, 'enough of them', n); T.check(over.length <= n * 0.2, 'the nutcracker walks round whoever lies there', `${over.length} of ${n} over him, where there is no other way`); T.check(slow.length <= n * 0.12, 'and does not stand there for ever', slow.length); T.done(); process.exit(process.exitCode || 0)
