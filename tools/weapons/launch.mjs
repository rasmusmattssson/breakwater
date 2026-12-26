// Snowballs and rockets, for the player and for bots: path, burst, damage, push, cold, own danger, clearing up. Numbers only.
//   node tools/shot.mjs --port 5223 --size 640x480 --query "only=weapons,world,fx&auto=1&manual=1&bots=0" --script tools/weapons/launch.mjs
export default async ({ run }) => {
  const log = await run(() => {
    const g = window.__game, W = g.weapons, V = g.THREE.Vector3, out = [], ok = (n, c, i = '') => out.push(`${c ? 'ok  ' : 'FAIL'} ${n}  ${i}`), f = (x, d = 2) => Number(x).toFixed(d)
    g.post.render = () => {}; g.ai.update = () => {}; g.match.timeLeft = 9999
    const go = (s, dt = 1 / 60) => g.step(s, dt), me = g.player.actor
    // a long clear lane along x
    const B = g.world.bounds; let lane = null; for (let z = -44; z <= 44; z += 1) for (let x = -60; x < 40; x += 2) { const gr = g.physics.groundAt(x, z, 3, 5); if (!gr || gr.y > 0.5) continue; let d = 99; for (const [y, dz] of [[0.3, 0], [1.6, 0], [3.2, 0], [0.4, 1.4], [1.6, 1.4], [1.6, 0.7], [1.6, -0.8]]) { const h = g.physics.raycast(new V(x, gr.y + y, z + dz), new V(1, 0, 0), 99); d = Math.min(d, h ? h.distance : 99, B.max.x - x) } if (!lane || d > lane.d) lane = { x, y: gr.y, z, d } }
    out.push(`     lane ${f(lane.d, 1)} m at ${lane.x}, ${lane.z}`)
    const put = (a, x, z = 0, yaw = -Math.PI / 2) => { g.actors.spawn(a, { position: new V(lane.x + x, lane.y, lane.z + z), yaw }); a.protectedUntil = 0; a.velocity.set(0, 0, 0); a.health = a.maxHealth; a.lastHurtAt = g.time.now; return a }
    const foe = g.actors.create({ name: 'Foe', team: 'red', isBot: true }), foe2 = g.actors.create({ name: 'Foe2', team: 'red', isBot: true }), mate = g.actors.create({ name: 'Mate', team: 'blue', isBot: true }); for (const a of [foe, foe2, mate]) { a.muzzle ||= (o = new V()) => a.eye(o); a.kills ??= 0 }
    const hits = [], kills = [], bursts = []; g.events.on('damage', (e) => hits.push(e)); g.events.on('kill', (e) => kills.push(e)); g.events.on('launch:burst', (e) => bursts.push(e)); const clear = () => { hits.length = kills.length = bursts.length = 0 }
    const eye = new V(), dir = new V(), to = new V()
    // gravity for the dummies, since nobody moves them
    const settle = (a, s) => { for (let i = 0; i < s * 60; i++) { g.physics.moveBody(a, 1 / 60); const k = Math.exp(-(a.grounded ? 13 : 2.5) / 60); a.velocity.x *= k; a.velocity.z *= k; go(1 / 60) } }
    const aimed = (id, from, at) => { from.eye(eye); at.eye(to); to.y -= 0.5; return W.arc(id, eye, to, dir) }

    put(me, 0)
    for (const d of [8, 18, 30, Math.min(45, lane.d - 3)]) for (const id of ['snowball', 'firework']) {
      put(foe, d); clear(); const t = aimed(id, me, foe), at = g.time.now; W.launch({ shooter: me, weaponId: id, origin: eye.clone(), dir: dir.clone() }); for (let i = 0; i < 200 && !bursts.length; i++) go(1 / 60)
      const b = bursts[0]; ok(`${id} at ${f(d, 0)} m lands where arc() says`, b?.actor === foe && b.point.distanceTo(to) < 0.5, b && `${f(b.point.distanceTo(to))} m off, ${f(g.time.now - at)} s, said ${f(t)}`)
      if (id === 'firework') ok('  and kills', kills[0]?.attacker === me && kills[0].weaponId === 'firework')
      else ok('  and hurts, once', hits.length === 1 && Math.abs(hits[0].amount - 55) < 0.1, hits.map((h) => f(h.amount, 1)).join())
    }
    // cold and push
    put(foe, 10); settle(foe, 0.3); clear(); aimed('snowball', me, foe); const x0 = foe.position.x; W.launch({ shooter: me, weaponId: 'snowball', origin: eye.clone(), dir: dir.clone() }); while (!bursts.length) go(1 / 60)
    ok('snow slows', Math.abs(W.slowOf(foe) - 0.5) < 0.02, f(W.slowOf(foe))); settle(foe, 1); ok('snow pushes', foe.position.x - x0 > 0.7 && foe.position.x - x0 < 2.5, `${f(foe.position.x - x0)} m, blocked by ${g.physics.raycast(foe.eye(new V()).setY(lane.y + 0.5), new V(1, 0, 0), 2)?.surface}`); go(1.2); ok('and wears off', W.slowOf(foe) === 1)
    // beside the target
    const side = [1.3, -1.3].find((z) => g.physics.lineClear(new V(lane.x + 10, lane.y + 0.3, lane.z), new V(lane.x + 10, lane.y + 1, lane.z + z), 'blocksBullets')); put(foe, 10, side); put(foe2, 10, 6); clear(); me.eye(eye); to.set(lane.x + 10, lane.y, lane.z); W.arc('snowball', eye, to, dir); W.launch({ shooter: me, weaponId: 'snowball', origin: eye.clone(), dir: dir.clone() }); while (!bursts.length) go(1 / 60)
    ok('a near miss hurts less', hits.length === 1 && hits[0].victim === foe && hits[0].amount < 27, hits.map((h) => f(h.amount, 1)).join()); ok('  and reports it', bursts[0].hits === 1 && !bursts[0].actor, `${bursts[0].surface} ${bursts[0].point.toArray().map((x) => f(x))}, foe ${foe.position.toArray().map((x) => f(x))}, lane ${f(lane.y)}`)
    // team mates: past them, unhurt
    put(foe, 14); put(mate, 6); clear(); aimed('firework', me, foe); W.launch({ shooter: me, weaponId: 'firework', origin: eye.clone(), dir: dir.clone() }); for (let i = 0; i < 99 && !bursts.length; i++) go(1 / 60); ok('flies past a team mate', bursts[0]?.actor === foe && !hits.some((h) => h.victim === mate))
    // your own rocket
    for (const d of [1, 3, 5, 7]) { put(me, 0); put(foe, 30); put(mate, 34); clear(); me.eye(eye); const h = g.physics.raycast(eye, dir.set(0, -1, 0)); void h; const p = eye.clone(); p.x += d; p.y = lane.y + 1; const L = W.launch({ shooter: me, weaponId: 'firework', origin: p, dir: new V(0, -1, 0) }); void L; while (!bursts.length) go(1 / 60); const own = hits.find((e) => e.victim === me); out.push(`     own rocket ${d} m away: ${own ? f(own.amount, 0) : 0} damage${own?.killed ? ', dead' : ''}`); if (d === 1) ok('your own rocket at 1 m kills you', !!own?.killed); if (d === 7) ok('at 7 m you live', !own?.killed) }
    // a wall right in front of the face
    { let w = null; for (let a = 0; a < 6.28 && !w; a += 0.2) for (let i = 0; i < 40 && !w; i++) { const p = new V(lane.x + i, lane.y + 1.6, lane.z), q = new V(Math.cos(a), 0, Math.sin(a)), h = g.physics.raycast(p, q, 60); if (h && h.distance > 3 && Math.abs(h.normal.y) < 0.1) w = { p: h.point.clone().addScaledVector(h.normal, 0.8), q } }
      g.actors.spawn(me, { position: w.p.clone().setY(lane.y), yaw: 0 }); me.protectedUntil = 0; clear(); W.launch({ shooter: me, weaponId: 'firework', origin: me.eye(new V()), dir: w.q }); go(0.3); ok('a rocket into the wall in front of you', kills[0]?.victim === me && kills[0].attacker === null, `${hits.length} hits, ${bursts.length} bursts on ${bursts[0]?.surface}, ${f(bursts[0]?.point.distanceTo(me.position) ?? -1)} m away`) }
    // a bot fires
    put(me, 0); put(mate, 1, 1); put(foe, 16, 0, Math.PI / 2); put(foe2, 15, 1.2); clear(); foe.damageScale = 0.5; const k0 = foe.kills; g.params.god = false
    aimed('snowball', foe, me); W.launch({ shooter: foe, weaponId: 'snowball', origin: eye.clone(), dir: dir.clone() }); for (let i = 0; i < 99 && !bursts.length; i++) go(1 / 60)
    ok("a bot's snowball hits you with its own strength", hits.some((h) => h.victim === me && Math.abs(h.amount - 27.5) < 0.2), hits.map((h) => `${h.victim.name} ${f(h.amount, 1)}`).join()); ok('  slows you', W.slowOf(me) < 0.6); ok('  the walk is slower', (go(1 / 60), g.player.moveScale < 0.6), f(g.player.moveScale)); ok('  spares its friends', !hits.some((h) => h.victim === foe2))
    put(me, 0); clear(); foe.damageScale = 1; aimed('firework', foe, me); W.launch({ shooter: foe, weaponId: 'firework', origin: eye.clone(), dir: dir.clone() }); for (let i = 0; i < 99 && !bursts.length; i++) go(1 / 60); ok("a bot's rocket kills you and counts", kills.some((k) => k.victim === me && k.attacker === foe) && foe.kills > k0, `${foe.kills - k0} kills`)
    // the shooter dies while it flies; the match goes back to the menu
    put(me, 0); put(foe, 20); clear(); aimed('snowball', me, foe); W.launch({ shooter: me, weaponId: 'snowball', origin: eye.clone(), dir: dir.clone() }); go(0.1); me.protectedUntil = 0; g.combat.damage(me, 999, { attacker: foe2, weaponId: 'ar' }); go(1); ok('it flies on when the shooter dies', bursts[0]?.actor === foe && hits.some((h) => h.victim === foe), `${me.alive ? 'alive' : 'dead'}, ${bursts.length} bursts on ${bursts[0]?.actor?.name || bursts[0]?.surface}, ${hits.map((h) => h.victim.name)}`)
    put(me, 0); for (let i = 0; i < 60; i++) W.launch({ shooter: me, weaponId: i % 2 ? 'snowball' : 'firework', origin: new V(lane.x, 12, lane.z), dir: new V(0.2, 1, 0) }); ok('never more than 24 in the air', W.flying.length === 24, W.flying.length); clear(); go(2.4); ok('a rocket goes off by itself in the sky', bursts.length > 5 && bursts.every((b) => b.weaponId !== 'firework' || b.air)); go(4); ok('and all come down', W.flying.length === 0, W.flying.length)
    // frame rates
    for (const id of ['snowball', 'firework']) { const R = [30, 60, 144].map((hz) => { put(me, 0); put(foe, 60, 9); clear(); W.launch({ shooter: me, weaponId: id, origin: new V(lane.x, 9, lane.z), dir: new V(1, 0.1, 0).normalize() }); for (let i = 0; i < 6 * hz && !bursts.length; i++) go(1 / hz, 1 / hz); return bursts[0]?.point.clone() || new V(0, hz, 0) }); ok(`${id} flies the same at 30, 60 and 144 frames`, R[0].distanceTo(R[1]) < 0.02 && R[2].distanceTo(R[1]) < 0.02, `${f(R[0].distanceTo(R[1]), 3)} ${f(R[2].distanceTo(R[1]), 3)}`) }
    W.launch({ shooter: me, weaponId: 'snowball', origin: new V(lane.x, 9, lane.z), dir: new V(0, 1, 0) }); g.events.emit('match:state', { state: 'menu' }); ok('gone in the menu', W.flying.length === 0)
    // with the real gun, from the keyboard
    put(me, 0); g.input.active = true; for (const [id, mag, res] of [['snowball', 8, 24], ['firework', 1, 4]]) {
      put(me, 0); go(0.2); W.giveSpecial(id); go(2); ok(`${id} is in the hands`, W.special === id && W.current.mag === mag && W.current.reserve === res, `${W.current.id} ${W.current.mag}/${W.current.reserve}`)
      clear(); let n = 0; g.events.on('launch', (e) => { if (e.weaponId === id) n++ }); for (let i = 0; i < 60 * 40 && W.special; i++) { g.input.set('fire', i % 20 < 10); g.step(1 / 60, 1 / 60); me.health = 100; me.alive = true } g.input.set('fire', false); ok('  fires every round and is gone', n === mag + res && !W.special, `${n} shots`)
    }
    return out
  })
  console.log(log.join('\n')); if (log.some((l) => l.startsWith('FAIL'))) process.exitCode = 1
}
