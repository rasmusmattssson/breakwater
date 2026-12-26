// The three guns of part two in the complete game: bots think, the match runs, every picture is what the player sees. Kills with each gun, your own rocket, respawn,
// snow on a bot that is running, and pushes over the edge of the ship and the quay.
//   node tools/shot.mjs --port 5223 --size 1600x900 --query "auto=1&manual=1&seed=7&bots=15&intro=0" --script tools/weapons/whole-game.mjs     -> shots/weapons/wg-*.png
export default async ({ run, shot }) => {
  let bad = 0; const ok = (n, c, i = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, i) }
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3, me = g.player.actor, G = (window.G = { kills: [], hits: [], bursts: [] }), R = g.post.render; g.match.timeLeft = 9999; g.match.scoreLimit = 9999
    g.events.on('kill', (e) => G.kills.push(e)); g.events.on('damage', (e) => G.hits.push(e)); g.events.on('launch:burst', (e) => G.bursts.push(e))
    // safe: nobody else can hurt the player while something is being set up
    G.go = (s, safe = true) => { g.post.render = () => {}; for (let i = 0; i < s * 60; i++) { if (safe && me.alive) { me.health = 100; me.protectedUntil = g.time.now + 0.2 } g.step(1 / 60, 1 / 60) } g.post.render = R; g.step(1 / 60) }
    // a clear lane along x on the ground
    let L = null; for (let z = -44; z <= 44; z += 1) for (let x = -60; x < 40; x += 2) { const gr = g.physics.groundAt(x, z, 3, 5); if (!gr || gr.y > 0.5) continue; let d = 99; for (const [y, dz] of [[0.3, 0], [1.6, 0], [3.2, 0], [0.4, 1.2], [1.6, 1.2], [1.6, -1.2]]) { const h = g.physics.raycast(new V(x, gr.y + y, z + dz), new V(1, 0, 0), 60); d = Math.min(d, h ? h.distance : 60) } if (!L || d > L.d) L = { x, z, y: gr.y, d } }
    G.lane = L; G.bot = () => g.actors.list.find((a) => a.isBot && a.team !== me.team && a.alive)
    G.face = (at, id) => { const e = me.eye(new V()), d = new V(); if (id) { g.weapons.arc(id, e, at, d) } else d.subVectors(at, e).normalize(); me.yaw = Math.atan2(-d.x, -d.z); me.pitch = Math.asin(d.y) - (id ? { snowball: 0.058, firework: 0.012 }[id] : 0) }
    G.set = (d, all = true) => { const b = G.bot(); if (all) g.actors.spawn(me, { position: new V(L.x + 1, L.y, L.z), yaw: -Math.PI / 2 }); else { me.position.set(L.x + 1, L.y, L.z); me.velocity.set(0, 0, 0) } g.actors.spawn(b, { position: new V(L.x + 1 + d, L.y, L.z), yaw: Math.PI / 2 }); b.protectedUntil = 0; return b }
  })
  for (const [id, d] of [['revolver', 9], ['snowball', 14], ['firework', 16]]) {
    const r = await run(([id, d]) => { const g = window.__game, G = window.G, W = g.weapons, V = g.THREE.Vector3, me = g.player.actor
      if (id === 'revolver') { W.setLoadout({ primary: 'ar', secondary: 'revolver' }); G.set(d); G.go(0.3); g.input.set('weapon2', true); G.go(0.05); g.input.set('weapon2', false); G.go(0.9) } else { G.set(d); W.giveSpecial(id); G.go(1.6) }
      const b = G.set(d, false); G.kills.length = G.hits.length = G.bursts.length = 0; const s0 = g.match.stats.shots, held = W.current.id; let chilled = 1, shots = 0; g.input.set('ads', true); G.go(0.45)
      for (let i = 0; i < 12 && b.alive; i++) { const at = b.eye(new V()); at.y -= 0.35; G.face(at, id === 'revolver' ? null : id); g.input.set('fire', true); G.go(1 / 60); g.input.set('fire', false); shots++; for (let k = 0; k < 26 && b.alive; k++) { G.go(1 / 60); chilled = Math.min(chilled, W.slowOf(b)) } if (id === 'firework' && b.alive) G.go(2.8) }
      g.input.set('ads', false); G.go(0.3); const k = G.kills.find((k) => k.victim === b); return { held, shots, chilled, by: k && k.attacker === me && k.weaponId, own: G.hits.some((h) => h.victim === me && h.attacker === me), feed: document.body.innerText.split('\n').filter((l) => /You|Krampus|Flurry|Midnight/i.test(l)).slice(0, 6).join(' | ') } }, [id, d])
    ok(`${id}: a thinking bot is killed with it`, r.by === id && r.held === id, JSON.stringify(r)); if (id === 'snowball') ok('  and slowed on the way', r.chilled < 0.6, r.chilled); await shot(`weapons/wg-kill-${id}`)
  }
  // your own rocket, one metre from a wall
  await run(() => { const g = window.__game, G = window.G, V = g.THREE.Vector3, me = g.player.actor; let w = null; for (let i = 0; i < 40 && !w; i++) for (let a = 0; a < 6.28 && !w; a += 0.2) { const p = new V(G.lane.x + i, G.lane.y + 1.6, G.lane.z), q = new V(Math.cos(a), 0, Math.sin(a)), h = g.physics.raycast(p, q, 30); if (h && h.distance > 3 && Math.abs(h.normal.y) < 0.1 && h.surface !== 'glass') w = { at: h.point.clone().addScaledVector(q, -1).setY(G.lane.y), yaw: Math.atan2(-q.x, -q.z) } }
    g.actors.spawn(me, { position: w.at, yaw: w.yaw }); G.go(0.3); g.weapons.giveSpecial('firework'); G.go(1.6); me.position.copy(w.at); me.yaw = w.yaw; me.pitch = 0; me.protectedUntil = 0; G.kills.length = 0; g.input.set('fire', true); G.go(1 / 60); g.input.set('fire', false); G.go(1.2, false) })
  ok('your own rocket at one metre', await run(() => { const k = window.G.kills.find((k) => k.victim === window.__game.player.actor); return k && k.weaponId === 'firework' && !k.attacker })); await shot('weapons/wg-own-rocket')
  console.log('     the death screen says:', await run(() => document.querySelector('.death .by')?.innerText.replace(/\n/g, ' / ')))
  const back = await run(() => { const g = window.__game, G = window.G; g.input.active = true; for (let i = 0; i < 8 && !g.player.actor.alive; i++) G.go(1); G.go(1.5); return { alive: g.player.actor.alive, gun: g.weapons.current.id, special: g.weapons.special, stats: g.match.stats } }); ok('back with your own gun', back.alive && back.gun === 'ar' && back.special === null, JSON.stringify(back))
  // over the edge: from every place on ship and quay with a drop beside it, three snowballs in the same direction
  const e = await run(() => { const g = window.__game, V = g.THREE.Vector3, W = g.weapons, me = g.player.actor, out = { tried: 0, moved: 0, down: 0, stuck: [], dead: 0, deadBy: {}, water: [] }; g.post.render = () => {}; const think = g.ai.update; g.ai.update = () => {}; const b = window.G.bot(), P = g.physics, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], t = performance.now()
    const wants = g.nav.nodes.filter((n) => n.p.z > 13).filter((n, i) => i % 3 === 0)
    for (const n of wants) for (const [x, z] of dirs) { if (performance.now() - t > 45000) break; const beside = P.groundAt(n.p.x + x * 1.3, n.p.z + z * 1.3, n.p.y + 0.4, 30); if (beside && beside.y > n.p.y - 1) continue; out.tried++
      g.actors.spawn(b, { position: n.p.clone(), yaw: 0 }); b.protectedUntil = 0; G.kills.length = 0
      for (let s = 0; s < 3 && b.alive; s++) { b.health = b.maxHealth; const o = new V(b.position.x - x * 0.9, b.position.y + 1.2, b.position.z - z * 0.9); W.launch({ shooter: me, weaponId: 'snowball', origin: o, dir: new V(x, 0, z), muzzle: o.clone() }); for (let i = 0; i < 40 && b.alive; i++) { P.moveBody(b, 1 / 60); const k = Math.exp(-(b.grounded ? 13 : 2.5) / 60); b.velocity.x *= k; b.velocity.z *= k; W.update(1 / 60); g.combat.update?.(1 / 60) } }
      for (let i = 0; i < 90 && b.alive; i++) { P.moveBody(b, 1 / 60); const k = Math.exp(-(b.grounded ? 13 : 2.5) / 60); b.velocity.x *= k; b.velocity.z *= k; g.combat.update?.(1 / 60) }
      if (Math.hypot(b.position.x - n.p.x, b.position.z - n.p.z) > 0.8) out.moved++; if (n.p.y - b.position.y > 1) out.down++
      if (!b.alive) { out.dead++; const k = G.kills[0]; const w = k ? `${k.weaponId}${k.attacker ? ' by ' + (k.attacker === me ? 'the player' : 'another') : ''}` : '?'; out.deadBy[w] = (out.deadBy[w] || 0) + 1; continue }
      const s = P.groundAt(b.position.x, b.position.z, b.position.y + 0.3, 3); if (s?.surface === 'water') { out.water.push(b.position.toArray().map((v) => +v.toFixed(1)).join()); continue }
      const lost = (at) => { const near = g.nav.nearest(at); return !near || near.p.distanceTo(at) > 1.6 }; if (lost(n.p)) { out.blind = (out.blind || 0) + 1; if (Math.abs(b.position.y - n.p.y) < 0.5) continue } // the lookup does not find this place even for somebody who stands still on it
      if (lost(b.position)) out.stuck.push(`${n.p.toArray().map((v) => +v.toFixed(1))} -> ${b.position.toArray().map((v) => +v.toFixed(1))}`) }
    g.ai.update = think; out.stuck = [...new Set(out.stuck)]; out.n = out.stuck.length; out.stuck.length = Math.min(8, out.n); out.waters = out.water.length; out.water.length = Math.min(6, out.waters); return out })
  console.log('     over the edge:', JSON.stringify(e)); ok('nobody ends up where they cannot walk on', e.tried > 20 && !e.n && !e.waters)
  console.log(bad ? `${bad} FAILED` : 'ALL PASSED')
}
