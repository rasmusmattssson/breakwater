// The rules of the nutcracker and the marksman in the whole game: who comes when, what gets through, and that nothing of it is left behind.
//   node tools/shot.mjs --port 5227 --query "auto=1&manual=1&god=1&seed=7" --script tools/kinds/rules.mjs      MODE=hold in the other mode
export default async ({ run }) => {
  const l = await run(async (mode) => {
    const g = window.__game, T = g.THREE, V = T.Vector3, M = g.match, out = [], say = (ok, t) => out.push(`${ok ? 'PASS' : 'FAIL'} ${t}`), me = g.player.actor; let errs = 0; const ce = console.error; console.error = (...m) => { errs++; ce(...m) }
    const own = !!M.kinds; say(own, 'the match starts the kinds by itself'); if (!own) { const { createKinds } = await import('/src/match/kinds.js'); M.kinds = createKinds(g, M) }
    const { through } = await import('/src/match/sight.js'), K = M.kinds, NUT = K.NUT, bots = () => g.actors.list.filter((a) => a.isBot), nuts = () => g.actors.list.filter((a) => a.kind === 'nutcracker'), go = (s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60) }, draw = g.post.render; g.post.render = () => {}
    const come = [], part = [], spin = new Map(), lead = []; g.events.on('nutcracker:come', (e) => come.push([g.time.now, ...e.actors])); g.events.on('nutcracker:part', (e) => part.push(e.part)); g.events.on('crank:spin', (e) => { if (e.on && e.actor.spin < 0.02) spin.set(e.actor, g.time.now); else spin.delete(e.actor) }); g.events.on('shot', (e) => { if (e.weaponId === 'crank' && spin.has(e.shooter)) { lead.push(g.time.now - spin.get(e.shooter)); spin.delete(e.shooter) } })
    M.start({ mode, scoreLimit: 1e9 }); const t0 = g.time.now; go(3)
    say(!nuts().length && bots().every((a) => (a.weaponId === 'sniper') === (a.kind === 'scout')), `at the start: no nutcracker, and whoever has the long gun is a scout (${bots().filter((a) => a.kind === 'scout').length})`)
    const live = (a) => g.soldiers.live.get(a)?.body; { const s = bots().find((a) => a.kind === 'scout' && a.alive), o = bots().find((a) => !a.kind && a.alive); say(s && live(s)?.kind === 'scout' && live(s).mesh.material.defines?.SCOUT !== undefined && live(o).mesh.material.defines?.SCOUT === undefined, 'a scout wears white, a soldier does not') }
    K.call(); for (let i = 0; i < 150 && !come.length; i++) go(1) // when nobody of the other team falls for 14 s the call is dropped and made again
    const [at, a, b] = come[0] || []; say(a && b && a.team !== b.team && nuts().length === 2, `one comes for each team in the same instant, ${at ? (at - t0).toFixed(0) : '?'} s after the start of the match (called by hand)`); if (!a) return out
    say(g.actors.list.filter((q) => q.team === 'blue').length === 8 && g.actors.list.filter((q) => q.team === 'red').length === 8, 'eight against eight'); say(a.health === NUT.health && a.weaponId === 'crank' && b.weaponId === 'crank', `${a.health} health and the crank gun`)
    let low = false; for (let i = 0; i < 12; i++) { go(1); low ||= nuts().some((q) => q.crouching || q.sprinting || q.sliding || q.climb) } say(!low, 'it never crouches, runs, slides or climbs in twelve seconds')
    { // the player stands in the open before the other team's until it has fired
      const n = a.team === me.team ? b : a, eye = new V(), at = new V()
      for (let i = 0; i < 25 && !lead.length && n.alive; i++) {
        eye.copy(n.position).setY(n.position.y + 2)
        for (const t of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3]) { at.set(n.position.x - Math.sin(n.yaw + t) * 12, n.position.y + 1.5, n.position.z - Math.cos(n.yaw + t) * 12); const f = g.physics.groundAt(at.x, at.z, at.y, 3); if (f && g.physics.lineClear(eye, at, 'blocksBullets')) { me.position.set(at.x, f.y, at.z); break } }
        go(1)
      }
      say(lead.length && Math.min(...lead) > 0.9, `the barrels turn for ${lead.length ? Math.min(...lead).toFixed(2) : '?'} s at least before the first shot (seen ${lead.length} times)`)
    }
    if (!a.alive || !b.alive) say(false, 'both live long enough to be tested') // from here on by hand
    g.ai.update = () => {}; const hurt = (q, n, o) => { q.health = NUT.health; g.combat.damage(q, n, { attacker: me, weaponId: 'ar', part: 'torso', dir: new V(0, 0, -1), point: q.position.clone(), ...o }); return NUT.health - q.health }, e = a.team === me.team ? b : a; e.protectedUntil = 0
    const body = hurt(e, 30), key = hurt(e, 30, { part: 'key' }), nade = hurt(e, 100, { weaponId: 'frag' }), heavy = hurt(e, 100, { weaponId: 'sniper' }); say(body === 15 && key === 90 && nade === 230 && heavy > 100, `what gets through of 100: body 50, key 300, grenade ${nade}, sniper rifle ${heavy.toFixed(0)}`)
    part.length = 0; e.broken = 0; e.health = NUT.health; for (let i = 0; i < 12 && e.health > 60; i++) { g.combat.damage(e, 120, { attacker: me, weaponId: 'ar', part: 'torso', dir: new V(0, 0, -1), point: e.position.clone() }); go(0.1) } say(part.length === NUT.parts.length, `pieces break off on the way: ${part.join(', ')}`)
    const left = e.health, stride = { ...e.march }; Object.assign(e.march, { t: 0, len: 0, on: false }); e.velocity.set(0, 0, 0); go(6); say(e.health === left && left < NUT.health && e.alive, `wood does not heal (${left.toFixed(0)} left)`); { const r = nuts().find((q) => q === e), ray = g.combat.raycastActors, s = Math.sin(e.yaw), c = Math.cos(e.yaw), from = new V(e.position.x + s * 4, e.position.y + 1.3, e.position.z + c * 4), hit = ray(from, new V(-s, 0, -c), 8, null); say(r && hit?.actor === e && hit.part === 'key', `a shot from straight behind at 1.3 m hits the key (${hit?.part})`); from.set(e.position.x - s * 4, e.position.y + 1.3, e.position.z - c * 4); const h2 = ray(from, new V(s, 0, c), 8, null); say(h2?.part === 'torso', `one from the front hits the chest (${h2?.part}${h2?.part === 'torso' ? '' : ', ' + JSON.stringify([stride, e.march, h2?.point?.y])})`) }
    g.combat.damage(e, 500, { attacker: me, weaponId: 'ar', part: 'torso', dir: new V(0, 0, -1), point: e.position.clone() }); say(!e.alive, 'it falls'); for (let i = 0; i < 12 && !e.alive; i++) go(1)
    say(e.alive && e.kind !== 'nutcracker' && e.weaponId !== 'crank' && e.maxHealth === 100 && e.health === 100 && !e.armour, `and comes back as ${e.kind || 'a soldier'} with ${e.weaponId} and ${e.health} health`)
    // the light in the scope: gone in the blizzard, like the one who holds it
    { const free = (q) => q.kind === 'scout' && q.alive && !q.climb && q.grounded, s = bots().find((q) => free(q) && q.team !== me.team) || bots().find(free) /* on a ladder the gun is on its back */, mesh = g.soldiers.root.getObjectByName('scope glints'), how = mesh.geometry.attributes.aHow, was = g.weather.storm; if (!s) say(false, 'a scout to look at'); else {
      const look = (storm) => { g.weather.storm = storm; s.position.set(-24, 0, -2.5); s.velocity.set(0, 0, 0); s.ads = true; s.glint = 1; s.yaw = 0; g.camera.position.set(-24, 1.6, -28.5); g.camera.lookAt(-24, 1.6, -2.5); g.camera.updateMatrixWorld(); for (let i = 0; i < 40; i++) g.soldiers.update(1 / 60); let k = 0; for (let i = 0; i < mesh.geometry.instanceCount; i++) k = Math.max(k, mesh.visible ? how.getX(i) : 0); return k }
      for (const q of bots()) if (q !== s) q.glint = 0; const clear = look(0), snow = look(1); say(clear > 0.5 && snow < 0.06, `the light in the scope at 26 m: ${clear.toFixed(2)} in clear air, ${snow.toFixed(2)} in the blizzard${clear > 0.5 ? '' : ' ' + JSON.stringify([s.alive, !!s.climb, s.grounded, s.weaponId, s.glint, !!live(s)])}`); g.weather.storm = was; s.glint = 0 } }
    // a new match while one of them still marches
    K.next.add(e); g.actors.spawn(e, { position: e.position.clone(), yaw: 0 }); const marching = nuts().length; M.start({ mode, scoreLimit: 1e9 }); if (!own) K.reset(); go(1); say(marching >= 1 && !nuts().length && bots().every((q) => q.maxHealth === 100 && q.weaponId !== 'crank'), `a new match while ${marching} march: nobody is one any more`)
    say(!g.soldiers.nuts.all.some((n) => n.mesh.visible && !n.dead), 'and none is left standing on the map'); say(!errs, `no errors (${errs})`); g.post.render = draw; return out
  }, process.env.MODE || 'tdm')
  for (const x of l) console.log(x)
}
