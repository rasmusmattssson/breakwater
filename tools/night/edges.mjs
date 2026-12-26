// Going down at awkward moments, and every way out of it.   PART=fall|hands|gift|ways|room, prints PASS or FAIL
//   fall   on a ladder, on a zipline, in mid-air, over an edge: you and a friend        hands  aiming, a grenade in the hand, reloading, the target map, a launcher out of a present
//   gift   X beside a supply present with a friend on the ground there                  ways   helped, nobody came, the wave ends, dawn, lost, leaving, another mode: nobody stays protected, pinned or down
//   room   shot down in 45 places in and round the warehouse, facing anywhere, 15 of them from three metres up: you can always crawl somewhere
//   PART=fall node tools/shot.mjs --port 5232 --size 640x360 --query "night=1&mode=night&auto=1&manual=1&intro=0&seed=5" --script tools/night/edges.mjs
const PART = process.env.PART || 'fall'
export default async ({ page, run }) => {
  page.on('pageerror', (e) => console.log('ERROR IN PAGE', e.message))
  const list = await run(async (PART) => {
    const g = window.__game, m = g.match, me = g.player.actor, W = g.weapons, C = g.climb, V = g.THREE.Vector3, out = [], ok = (t, v, x = '') => out.push([!!v, t, String(x)]), I = g.input, r1 = (v) => Math.round(v * 100) / 100
    const wait = (s, each) => { for (let t = 0; t < s - 1e-6; t += 0.1) { each?.(); safe(); g.step(0.1) } }, until = (f, s, each) => { for (let t = 0; t < s; t += 0.1) { if (f()) return true; each?.(); safe(); g.step(0.1) } return !!f() }
    const safe = () => { if (tough && m.night) for (const b of g.actors.list) if (b.alive && !b.down) b.protectedUntil = g.time.now + 0.5 } // knives and grenades: nobody goes down but by this script, the wave lasts, and a helper is not drawn into a fight
    let n = m.night, tough = false; const kills = [], hurts = []; g.events.on('kill', (e) => kills.push(e)); g.events.on('damage', (e) => hurts.push(e)); g.events.on('spawn', ({ actor }) => { if (m.night && (actor.team === 'red' || tough)) actor.damageScale = 0 })
    const wave = (w = 2) => { n.skip(w); until(() => n.state === 'wave' && n.them.filter((b) => b.alive).length > 2, 12); for (const b of n.them) b.damageScale = 0; if (tough) for (const b of n.us) b.damageScale = 0 }
    const foe = () => n.them.find((b) => b.alive), hit = (a, by = foe()) => { a.protectedUntil = 0; g.combat.damage(a, 999, { attacker: by, weaponId: 'ar' }) }
    const still = (a, x, y, z) => { a.position.set(x, y, z); a.velocity.set(0, 0, 0) }
    /** A friend kneels down beside them, without waiting for one to walk there. */
    const help = (a, H = n.us.find((b) => b !== a && b !== me && n.up(b)) || n.us.find((b) => b !== a && n.up(b))) => until(() => !a.down, 5, () => { if (!H) throw new Error('nobody left to help: ' + n.us.map((b) => `${b.name} alive ${b.alive} down ${!!b.down} by ${b.down?.by?.name || ''} ${b.down?.info?.weaponId || ''}`).join(', ') + ' wave ' + n.wave + ' ' + n.state + ' ' + n.since); still(H, a.position.x + 0.7, a.position.y, a.position.z); n.help(H, a) })
    const whole = (a) => !a.down && !a.pinned && Number.isFinite(a.protectedUntil) && a.protectedUntil <= g.time.now + 1.51
    const mortal = (a) => { wait(1.7); const h = a.health, D = a.damageScale; g.combat.damage(a, 7, { attacker: foe() || m.night?.them[0] || g.actors.list.find((b) => b.team !== a.team), weaponId: 'ar' }); return a.health < h }
    const flat = (a) => a.alive && a.down && a.pinned && a.lying && !a.climb && a.health === 1

    if (PART === 'fall') {
      tough = true; wave(); const F = n.us.find((b) => b !== me), L = C.ladders.filter((l) => l.H > 2.5), Z = C.lines
      const cases = {
        'on a ladder': (a) => { const l = L[0]; still(a, l.bottom.x, l.bottom.y + 1.6, l.bottom.z); a.yaw = l.yaw; C.takeLadder(a, l, false); wait(0.3); return a.climb?.kind === 'ladder' },
        'high on a ladder': (a) => { const l = L.reduce((p, q) => (q.H > p.H ? q : p)); still(a, l.bottom.x, l.bottom.y + l.H * 0.6, l.bottom.z); C.takeLadder(a, l, false); wait(0.2); return a.climb?.kind === 'ladder' },
        'on a zipline': (a) => { const l = Z[0]; still(a, l.from.x, l.from.y - 2.15, l.from.z); C.takeLine(a, l); wait(1.6); return a.climb?.kind === 'zip' },
        'in mid-air': (a) => { const o = g.world.drops[1], q = o.position || o; still(a, q.x, q.y + 6, q.z); a.grounded = false; wait(0.1); return !a.grounded },
        'pulling up on a crate': (a) => { for (const [x, z, dx, dz] of (window.EDGES ||= edges())) { still(a, x, g.nav.heightAt?.(x, z) ?? 0.02, z); wait(0.1); if (C.tryLedge(a, new V(dx, 0, dz), { far: 1 })) { wait(0.35); return !!a.climb } } return false },
      }
      function edges() { const l = [], p = me.position.clone(); for (let x = -24; x <= 24; x += 1.5) for (let z = -34; z <= 14; z += 1.5) for (const [dx, dz] of [[1, 0], [0, 1]]) { const y = g.physics.raycast(new V(x, 3, z), new V(0, -1, 0), 4, 'blocksMove'); if (!y || y.distance < 2.6) continue; const q = new V(x, 3 - y.distance + 0.02, z); if (!g.physics.bodyFits(q, 1.8, 0.35)) continue; const hitWall = g.physics.raycast(new V(x, q.y + 1.0, z), new V(dx, 0, dz), 0.8, 'blocksMove'), over = g.physics.raycast(new V(x, q.y + 2.1, z), new V(dx, 0, dz), 1.5, 'blocksMove'); if (hitWall && !over) l.push([x, z, dx, dz]); if (l.length > 20) return l } return l }
      for (const [who, a] of [['you', me], ['a friend', F]]) for (const [name, go] of Object.entries(cases)) {
        if (a.down) help(a); if (a.climb) C.letGo(a); a.health = 100; if (n.state !== 'wave' || n.since > 60) wave(); if (!go(a)) { ok(`${who} ${name}: could be set up`, false); continue }
        const y0 = a.position.y; hit(a); g.step(0.1); const free = !a.climb; wait(2.4, () => { for (const b of n.us) if (b !== a && b !== me) still(b, 0, 0.02, 0); if (a !== me) still(me, 2, 0.02, 0) }); const fits = g.physics.bodyFits(a.position, 0.5, 0.2), rider = Z.some((l) => l.cars.some((c) => c.rider === a)) || L.some((l) => l.on.includes(a))
        ok(`${who} ${name}: lets go, falls and lies there`, free && flat(a) && a.grounded && fits && !rider, `from ${r1(y0)} m to ${r1(a.position.y)} m${flat(a) ? '' : ` alive ${a.alive} down ${!!a.down} pinned ${a.pinned} lying ${a.lying}`}${a.grounded ? '' : ' NOT ON THE GROUND'}${fits ? '' : ' IN SOMETHING'}${rider ? ' STILL ON THE LIST' : ''}`)
        const up = help(a); ok(`${who} ${name}: is helped up again`, up && whole(a) && a.health === 50, `health ${a.health}`); wait(1.4)
        const p = a.position.clone(); if (a === me) { me.yaw += 1.2; for (let i = 0; i < 4 && p.distanceTo(a.position) < 0.8; i++) { I.set('forward', true); wait(0.7); I.set('forward', false); me.yaw += 1.6 } } else until(() => p.distanceTo(a.position) > 0.8, 9)
        ok(`${who} ${name}: and walks on`, !a.lying && p.distanceTo(a.position) > 0.8, `${r1(p.distanceTo(a.position))} m`)
      }
    }

    if (PART === 'hands') {
      tough = true; wave(); g.ai.update = () => {}; still(me, -2, 0.02, 4); wait(0.5); const gun = W.current.id, back = () => { const u = help(me); wait(2.2); return u }, fine = (t) => ok(`${t}: your own gun afterwards`, W.current.id === gun && !W.special, W.current.id)
      I.set('ads', true); wait(0.6); hit(me); wait(1.2); ok('aiming: down with the pistol', flat(me) && W.current.id === 'pistol', W.current.id); I.set('ads', false); back(); fine('aiming')
      W.current.mag = 3; I.set('reload', true); g.step(0.1); I.set('reload', false); wait(0.4); hit(me); wait(1.2); ok('reloading: down with the pistol', flat(me) && W.current.id === 'pistol' && !me.reloading, W.current.id); back(); fine('reloading'); wait(2)
      const nades = W.grenades; I.set('grenade', true); wait(1); hit(me); wait(0.2); I.set('grenade', false); wait(1.6); ok('a grenade in the hand: it flies, and none are left on the ground', flat(me) && W.grenades === 0, W.grenades); wait(3); const kept = back(); ok('a grenade in the hand: it is not given back', kept && W.grenades === nades - 1, `${nades} before, ${W.grenades} after`); fine('a grenade in the hand')
      W.grenades = 2; I.set('grenade', true); wait(1); hit(me); wait(5); I.set('grenade', false); ok('a grenade held too long goes off in the hand: still down, not dead', flat(me), `health ${me.health}, grenades ${W.grenades}`); ok('and none are left', W.grenades === 0, W.grenades); back(); ok('nor given back', W.grenades === 1, W.grenades); fine('held too long')
      for (const b of n.us) b.health = 100; for (const s of m.streaks) s.ready = true; I.set('streak2', true); g.step(0.1); I.set('streak2', false); g.step(0.1); ok('the target map is open', !!m.targeting); hit(me); wait(0.4); ok('the target map closes', flat(me) && !m.targeting); back(); fine('the target map')
      W.giveSpecial('firework'); until(() => W.current.id === 'firework', 4); const mag = W.current.mag + W.current.reserve; hit(me); wait(1.4); ok('a launcher out of a present: the pistol instead', W.current.id === 'pistol', W.current.id); back(); until(() => W.current.id === 'firework', 3); ok('and it is back afterwards, with its rockets', W.current.id === 'firework' && W.current.mag + W.current.reserve === mag, `${W.current.id} ${W.current.mag + W.current.reserve} of ${mag}`)
      I.set('ads', true); hit(me); wait(1); for (const b of n.us) if (!b.down) hit(b); until(() => m.state === 'ended', 5); ok('lost with it', m.state === 'ended' && n.reason === 'fallen', n.reason); m.start({ mode: 'night' }); until(() => m.state === 'playing', 9); wait(4); ok('the next night begins with your own gun', !W.special && W.current.id === gun, `${W.current.id}, special ${W.special}`)
    }

    if (PART === 'room') {
      tough = true; wave(); g.ai.update = () => {}; let q = 7919 * (g.params?.seed || 5); const R = () => ((q = (q * 16807) % 2147483647) / 2147483647), N = g.nav.nodes.map((x) => x.p).filter((p) => Math.abs(p.x) < 15 && Math.abs(p.z) < 10), H = n.us.find((b) => b !== me), bad = [], walls = []; let free = 0, turned = 0
      for (let k = 0; k < 45; k++) {
        if (n.state !== 'wave' || n.since > 90) { wave(); H.position.set(0, 0.02, 0) }
        const p = N[Math.floor(R() * N.length)], high = k % 3 === 2 && !g.physics.raycast(new V(p.x, p.y + 0.5, p.z), new V(0, 1, 0), 5, 'blocksMove') ? 3 : 0; still(me, p.x + (R() - 0.5) * 0.3, p.y + 0.02 + high, p.z + (R() - 0.5) * 0.3); me.yaw = R() * 6.283; me.pitch = 0; if (high) me.grounded = false; else wait(0.2); const yaw = me.yaw
        hit(me); wait(high ? 2.2 : 1.3); if (Math.abs(Math.atan2(Math.sin(me.yaw - yaw), Math.cos(me.yaw - yaw))) > 0.05) turned++; const go = []; for (const key of ['forward', 'back', 'left', 'right']) { const o = me.position.clone(); I.set(key, true); wait(1); I.set(key, false); wait(0.2); go.push(r1(o.distanceTo(me.position))) }
        free += go.filter((x) => x > 0.15).length; const t = `${[p.x, p.y, p.z].map(r1)}${high ? ' from above' : ''} facing ${r1(yaw)}: ${go}`; if (go.every((x) => x < 0.15)) bad.push(t); if (!flat(me)) walls.push(t); help(me, H); wait(1)
      }
      ok('shot down anywhere you can crawl', !bad.length, `45 times, ${free} of 180 directions free, turned to find room ${turned} times ${bad.join(' | ')}`); ok('and you lie there, down', !walls.length, walls.join(' | '))
    }

    if (PART === 'gift') {
      wave(3); const F = n.us.find((b) => b !== me), D = m.drops; if (D.live) D.stop(); let d = null; for (let i = 0; i < 12 && !d; i++) { d = D.begin({ at: 0, weaponId: 'snowball' }) } until(() => d.state === 'landed', 25); const p = d.ground; for (const b of n.them) if (b.alive) b.damageScale = 0
      const prompt = () => [...document.querySelectorAll('.ui *')].filter((e) => e.offsetParent && e.textContent.length < 60 && /Hold to (help|open)/.test(e.textContent)).map((e) => e.textContent).join('|')
      const at = () => { still(me, p.x + 1.3, p.y + 0.02, p.z) }, lies = () => { F.position.set(p.x + 1.3, p.y + 0.02, p.z + 0.9) }
      at(); wait(0.3); ok('beside a present alone: the hint is about the present', /open the present/.test(prompt()), prompt())
      const think = g.ai.update; still(F, p.x + 1.3, p.y + 0.02, p.z + 0.9); hit(F); wait(1.2, at); lies(); for (const b of n.us) if (b !== F && b !== me) still(b, 0, 0.02, 0); at(); g.step(0.1); ok('with a friend on the ground there: the hint is about the friend', n.near(me) === F && new RegExp('help ' + F.name).test(prompt()) && !/open the present/.test(prompt()), prompt())
      I.set('interact', true); wait(1, at); const dn = n.downs.get(F); ok('X helps the friend and leaves the present alone', dn?.helper === me && d.opener !== me && d.progress === 0, `helper ${dn?.helper?.name}, present ${r1(d.progress)}`); const up = until(() => !F.down, 5, at); ok('the friend is up', up); I.set('interact', false); wait(0.3, at)
      hit(me); wait(1, at); I.set('interact', true); wait(0.8, at); ok('lying down you cannot open it', !!me.down && d.opener !== me && d.progress === 0 && !/open the present/.test(prompt()), `${prompt()} ${r1(d.progress)}`); I.set('interact', false); help(me, F); wait(1.5, at)
      I.set('interact', true); wait(3, at); I.set('interact', false); ok('on your feet again you can', g.match.drops.live !== d || d.state !== 'landed', d.state)
    }

    if (PART === 'ways') {
      let F = n.us.find((b) => b !== me); const all = () => g.actors.list.filter((a) => a.alive), clean = () => all().every(whole), who = () => all().filter((a) => !whole(a)).map((a) => `${a.name} ${a.protectedUntil} ${a.pinned} ${!!a.down}`).join()
      const down2 = () => { hit(me); hit(F); wait(0.6); return !!me.down && !!F.down }, clear = () => { for (let i = 0; i < 12 && n.state === 'wave'; i++) { for (const b of n.them) if (b.alive) { b.armour = null; b.protectedUntil = 0; g.combat.damage(b, 1e8, { attacker: n.us[2], weaponId: 'ar' }) } wait(1, () => { }) } }
      wave(); const by = foe(); hurts.length = kills.length = 0; const k0 = by.kills, s0 = by.score, d0 = me.deaths, h0 = document.querySelectorAll('.ui .feed > *').length; hit(me, by); wait(0.5)
      ok('the hit that puts you down says damage, not killed, and nobody has died', hurts.some((e) => e.victim === me && !e.killed) && !kills.some((e) => e.victim === me)); ok('no point yet for whoever did it, and no death for you', by.kills === k0 && by.score === s0 && me.deaths === d0); ok('nothing in the list of the fallen', document.querySelectorAll('.ui .feed > *').length <= h0 && !document.querySelector('.ui .death')?.offsetParent)
      help(me); ok('helped up: whole again', whole(me)); ok('and mortal', mortal(me), me.health); ok('still no point for whoever did it', by.kills === k0 && me.deaths === d0); me.health = 100
      hit(F, by); wait(0.6); n.downs.get(F).left = 0.05; kills.length = 0; for (const b of n.us) if (b !== F) still(b, b.position.x, b.position.y, b.position.z); wait(0.6); ok('nobody came: now it is a kill, once, for whoever did it', !F.alive && !F.down && kills.filter((e) => e.victim === F).length === 1 && by.kills === k0 + 1, `${kills.filter((e) => e.victim === F).length} kills, ${by.kills - k0} point`)
      clear(); ok('the wave ends: back and whole', n.state === 'calm' && F.alive && clean(), who()); ok('and mortal', mortal(F), F.health)
      wave(3); ok('both on the ground', down2()); clear(); wait(0.3); ok('the wave ends while two are down: both whole', n.state === 'calm' && clean() && me.health === 100, who()); wait(1.5); ok('and on their feet, mortal', !me.lying && !F.lying && mortal(me) && mortal(F)); ok('with your own gun', W.current.id === g.loadout.primary && !W.special, W.current.id)
      n.skip(10); until(() => n.king?.alive, 30); for (let i = 0; i < 60 && n.left > 1; i++) { for (const b of n.them) if (b.alive && !b.king) { b.protectedUntil = 0; g.combat.damage(b, 1e8, { attacker: n.us[2], weaponId: 'ar' }) } wait(0.5) } ok('two down before the King falls', down2()); clear(); until(() => m.state === 'ended', 6); wait(2.5); ok('dawn while two are down: they get up to see it', n.reason === 'dawn' && n.us.every((a) => !a.down && !a.pinned) && !me.lying, `${n.reason} ` + n.us.map((a) => `${a.name} ${!!a.down} ${a.lying}`).join()); ok('no panel about lying down is left', ![...document.querySelectorAll('.ui .floor, .ui .fallen')].some((e) => e.offsetParent && +getComputedStyle(e).opacity > 0.05 && !e.classList.contains('off')))
      m.start({ mode: 'night' }); until(() => m.state === 'playing', 9); wait(0.3); ok('another night: everybody whole', n.wave === 1 && clean(), who()); ok('and mortal', mortal(me) && mortal(F = n.us[1]))
      wave(2); for (const b of n.us) hit(b); until(() => m.state === 'ended', 5); wait(1); ok('lost with all four down', n.reason === 'fallen'); m.start({ mode: 'hold' }); until(() => m.state === 'playing', 9); wait(0.3); ok('Hold afterwards: everybody whole', !m.night && !m.catches && g.actors.list.length === 16 && clean(), who()); ok('and dying is dying', (() => { wait(1.7); me.protectedUntil = 0; g.combat.damage(me, 999, { attacker: g.actors.list.find((b) => b.team !== me.team), weaponId: 'ar' }); return !me.alive })())
      m.start({ mode: 'night' }); until(() => m.state === 'playing', 9); n = m.night; wave(4); hit(me); hit(n.us[1]); wait(0.6); m.toMenu(); wait(0.5); ok('leaving with two down: nothing left of it', !m.night && !me.down && !me.pinned); m.start({ mode: 'tdm' }); until(() => m.state === 'playing', 9); wait(0.3); ok('Team Deathmatch afterwards: everybody whole', g.actors.list.length === 16 && clean() && !me.lying, who()); wait(1.7); ok('your own gun, grenades and full health', W.current.id === g.loadout.primary && !W.special && W.grenades > 0 && me.health > 0, `${W.current.id} ${W.grenades}`)
    }
    return out
  }, PART)
  for (const [v, t, x] of list) console.log(v ? 'PASS' : 'FAIL', t, x); const bad = list.filter((l) => !l[0]).length; console.log(bad ? bad + ' PROBLEMS' : 'ALL GOOD')
}
