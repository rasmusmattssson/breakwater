// Numbers. PART=rate|ammo|aim|nade|melee|balance|budget node tools/shot.mjs --port 5183 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/weapons/check.mjs
const lib = () => {
  const g = window.__game, W = g.weapons, V = g.THREE.Vector3, real = g.post.render
  const T = (window.T = { g, W, V, log: [], ok(n, c, i = '') { this.log.push(`${c ? 'ok  ' : 'FAIL'} ${n} ${i}`) }, note(n) { this.log.push('     ' + n) } })
  T.draw = (on) => { g.post.render = on ? real : () => {} }; T.draw(false); g.ai.update = () => {}
  T.go = (s, dt = 1 / 60) => g.step(s, dt)
  T.press = (a, dt = 1 / 60) => { g.input.set(a, true); g.step(dt, dt); g.input.set(a, false) }
  T.gun = (id, pos = [-20, 0, 6], yaw = -0.9, parts = null) => { for (const a of ['fire', 'ads', 'forward', 'sprint', 'crouch', 'grenade']) g.input.set(a, false); const slot = T.data[id].slot, p = slot === 'secondary'; W.setLoadout({ primary: slot === 'primary' ? id : 'ar', secondary: p ? id : 'pistol', parts: parts && { [id]: parts } }); g.actors.spawn(g.player.actor, { position: new V(...pos), yaw }); g.player.actor.pitch = 0; if (p) T.press('weapon2'); if (slot === 'special') { W.giveSpecial(id); T.go(0.6) } T.go(1.6) }
  T.enemy = (pos) => { g.match.scores.blue = g.match.scores.red = 0; g.match.timeLeft = 600; const e = T.e || (T.e = g.actors.create({ name: 'Dummy', team: 'red' })); g.actors.spawn(e, { position: new V(...pos), yaw: 0 }); e.protectedUntil = 0; e.velocity.set(0, 0, 0); return e }
  T.on = (n, f) => g.events.on(n, f)
  // the longest clear lane along x, for shooting tests
  T.lane = (() => { let best = null; for (let z = -20; z <= 20; z += 1) for (let x = -34; x < 0; x += 2) { let d = 99; for (const [y, dz] of [[0.3, 0], [1.6, 0], [1.6, 0.7], [1.6, -0.7]]) { const h = g.physics.raycast(new V(x, y, z + dz), new V(1, 0, 0), 99); d = Math.min(d, h ? h.distance : 99) } const f = g.physics.raycast(new V(x, 1.5, z), new V(0, -1, 0), 3); if (f && Math.abs(f.point.y) < 0.05 && (!best || d > best.d)) best = { x, z, d } } return best })()
}
const parts = {
  rate: () => {
    const { g, W, T = window.T } = window.T, mine = []; T.on('shot', (e) => { if (e.shooter === g.player.actor) mine.push(g.time.now) }); let shells = 0; T.on('shell', () => shells++)
    for (const [id, auto, need] of [['ar', 1, 12], ['smg', 1, 15], ['pistol', 0, 400 / 60], ['shotgun', 0, 1.25], ['sniper', 0, 0.8], ['dmr', 0, 220 / 60], ['lmg', 1, 640 / 60], ['revolver', 0, 135 / 60], ['snowball', 1, 165 / 60], ['firework', 0, 1]]) for (const hz of [30, 60, 144]) {
      T.gun(id); W.ammo[id].mag = 500; mine.length = 0; shells = 0
      if (auto) { g.input.set('fire', true); T.go(4, 1 / hz); g.input.set('fire', false) } else for (let i = 0; i < 4 * hz; i++) { g.input.set('fire', i % 2 === 0); g.step(1 / hz, 1 / hz) }
      g.input.set('fire', false); const r = (mine.length - 1) / (mine[mine.length - 1] - mine[0]); T.go(1.4)
      T.ok(`${id} ${hz} steps/s`, Math.abs(r - need) / need < 0.02 || (!auto && r <= need && r > need * 0.9), `${r.toFixed(2)} shots/s, want ${need.toFixed(2)}; ${mine.length} shots, ${shells} cases`)
      const none = ['revolver', 'snowball', 'firework'].includes(id); T.ok(none ? '  throws no cases' : '  one case per shot', shells === (none ? 0 : mine.length), shells)
    }
  },
  ammo: () => {
    const T = window.T, { g, W } = T, D = {}; let ev = []; T.on('reload', (e) => { if (e.actor === g.player.actor) ev.push([e.phase, g.time.now, e.empty]) }); let n = 0; T.on('shot', () => n++); let dry = 0; T.on('weapon:dry', () => dry++)
    const want = { ar: [2.1, 2.6, 30, 180], smg: [1.8, 2.2, 32, 192], sniper: [2.9, 3.4, 5, 30], pistol: [1.4, 1.7, 13, 52], dmr: [2.3, 2.8, 15, 75], lmg: [5.4, 6.3, 100, 200], ...Object.fromEntries(['revolver', 'snowball', 'firework'].map((k) => { const d = T.data[k]; return [k, [d.reload, d.reloadEmpty, d.mag, d.reserve]] })) }
    for (const id in want) {
      const [tac, emp, mag, res] = want[id]; T.gun(id); n = 0; ev = []
      for (let i = 0; i < 900 && !ev.length; i++) { g.input.set('fire', T.data[id].auto ? true : i % 2 === 0); g.step(1 / 60, 1 / 60) } g.input.set('fire', false)
      T.ok(`${id} empties a full magazine`, n === mag, `${n} shots`); T.go(emp + 0.3); let a = ev[0], b = ev.find((e) => e[0] === 'end')
      T.ok(`${id} empty reload`, b && Math.abs(b[1] - a[1] - emp) < 0.035 && a[2] === true, b && (b[1] - a[1]).toFixed(3)); T.ok(`${id} counts`, W.current.mag === mag && W.current.reserve === res - mag, `${W.current.mag}/${W.current.reserve}, ${ev.map((e) => e[0]).join(' ')}`)
      if (mag === 1) continue // one rocket: loaded or empty, nothing between
      W.ammo[id].mag = 2; ev = []; T.press('reload'); T.go(tac + 0.3); a = ev[0]; b = ev.find((e) => e[0] === 'end')
      T.ok(`${id} tactical reload`, b && Math.abs(b[1] - a[1] - tac) < 0.035 && !a[2], b && (b[1] - a[1]).toFixed(3) + ' ' + ev.map((e) => e[0]).join(' ')); T.ok(`${id} counts`, W.current.mag === mag && W.current.reserve === res - mag - (mag - 2))
      if (T.data[id].slot === 'special') continue // empty means gone: see special
      W.ammo[id].mag = 0; W.ammo[id].reserve = 0; dry = 0; T.press('fire'); T.go(0.3); T.ok(`${id} dry click`, dry === 1, dry)
    }
    for (const id in T.data) { // the bigger magazine: more rounds, a longer reload, a slower gun, and back to normal without it
      if (!T.parts.optionsFor(id).mag) continue
      const b = T.data[id], d = T.parts.statsOf(id, { mag: 'big' }); T.gun(id, undefined, undefined, { mag: 'big' }); T.ok(`${id} bigger magazine`, W.current.mag === d.mag && d.mag > b.mag && d.reload > b.reload && d.adsTime > b.adsTime && d.move < b.move, `${b.mag} -> ${d.mag}`)
      W.ammo[id].mag = 2; ev = []; T.press('reload'); T.go(d.reload + 0.3); const a = ev[0], e = ev.find((x) => x[0] === 'end'); T.ok(`  ${id} reload`, e && Math.abs(e[1] - a[1] - d.reload) < 0.035 && W.current.mag === d.mag, e && (e[1] - a[1]).toFixed(3)); T.gun(id); T.ok('  and back', W.current.mag === b.mag && W.stats.reload === b.reload)
    }
    T.gun('shotgun'); W.ammo.shotgun.mag = 0; ev = []; T.press('reload'); T.go(6.5); T.ok('shotgun full reload', W.current.mag === 7 && W.current.reserve === 35, `${(ev[ev.length - 1][1] - ev[0][1]).toFixed(2)} s ${ev.map((e) => e[0]).join(' ')}`)
    W.ammo.shotgun.mag = 2; ev = []; n = 0; T.press('reload'); T.go(0.36 + 0.55 * 1.9); const m = W.current.mag; T.press('fire'); T.go(0.5); T.ok('shotgun reload interrupted by firing', n === 1 && !W.current.reloading && W.current.mag === m - 1, `had ${m}, now ${W.current.mag}, ${ev.map((e) => e[0]).join(' ')}`)
    T.go(0.6); W.ammo.shotgun.mag = 0; ev = []; n = 0; T.press('reload'); T.go(1.3); T.press('fire'); T.go(0.9); T.ok('shotgun started empty: pumps, then fires', n === 1 && ev.some((e) => e[0] === 'bolt'), ev.map((e) => e[0]).join(' '))
    // swapping
    const eq = []; T.on('weapon:equip', (e) => eq.push(e.weaponId)); T.gun('ar'); eq.length = 0; T.press('weapon2'); T.go(0.7); T.press('weapon1'); T.go(0.8); T.press('swap'); T.go(0.7); g.input.wheel = 1; T.go(1 / 60); T.go(0.9); T.ok('swap by number, key and wheel', eq.join() === 'pistol,ar,pistol,ar', eq.join())
    W.ammo.ar.mag = 1; T.press('reload'); T.go(0.6); T.press('weapon2'); T.go(0.6); T.ok('swap cancels a reload', W.current.id === 'pistol' && !g.player.actor.reloading && W.ammo.ar.mag === 1)
  },
  aim: () => {
    const T = window.T, { g, W, V } = T, v = new V(); let worst = 0, shotN = 0, on = false
    T.on('shot', (e) => { if (!on) return; const p = e.traces[0].end.clone().project(g.camera); worst = Math.max(worst, Math.hypot(p.x * 800, p.y * 450)); shotN++ })
    const upd = W.update; let sw = 0, fw = 0, rw = 0, bolts = 0
    W.update = (dt) => { upd.call(W, dt); if (!on || W.state.scoped) return; const gun = W.view.gun.mesh, n = {}; gun.children.forEach((c) => { n[c.name] = c })
      const px = (o) => { o.getWorldPosition(v).project(g.viewCamera); return Math.hypot(v.x * 800, v.y * 450) }
      sw = Math.max(sw, px(n.sight)); if (n.front) fw = Math.max(fw, px(n.front)); if (gun.userData.reticle) rw = Math.max(rw, gun.userData.reticle.uniforms.uAim.value.angleTo(new V(0, 0, -1)) * 965) }
    const lim = { ar: 6, smg: 8, shotgun: 90, sniper: 1.5, pistol: 7, dmr: 6, lmg: 9, revolver: 7, snowball: 90, firework: 60 } // the launchers aim above the mark on purpose
    for (const id in T.data) for (const how of ['still', 'walking', 'firing']) {
      T.gun(id, [-20, 0, 6], -1.57); g.input.set('ads', true); T.go(0.8); if (how === 'walking') g.input.set('right', true); T.go(0.4); worst = sw = fw = rw = shotN = 0; on = true
      if (how === 'firing' && T.data[id].auto) { g.input.set('fire', true); T.go(1.2); g.input.set('fire', false) } else if (how === 'firing') { for (let i = 0; i < 90; i++) { g.input.set('fire', i % 6 === 0); g.step(1 / 60, 1 / 60) } g.input.set('fire', false) } else { T.go(0.3); const calm = Math.max(sw, fw); T.ok(`${id} ${how}: sights on the centre before the shot`, calm < 2.5, `rear ${sw.toFixed(2)}, front ${fw.toFixed(2)} px`); T.press('fire') }
      on = false; g.input.set('right', false)
      const k = how === 'still' ? 1 : how === 'walking' ? 1.8 : 2
      T.ok(`${id} ${how}`, worst < lim[id] * k, `${shotN} shots, furthest ${worst.toFixed(1)} px from the centre at 1600x900; sight ${sw.toFixed(1)}${fw ? ` front ${fw.toFixed(1)}` : ''}${W.view.gun.reticle ? ` dot ${rw.toFixed(1)}` : ''} px`)
    }
    // every other sight: the shot, the mark in the glass and both iron sights stay on the middle of the screen
    for (const id in T.data) for (const sight of (T.parts.optionsFor(id).sight || []).slice(1)) {
      T.gun(id, [-20, 0, 6], -1.57, { sight }); g.input.set('ads', true); T.go(1.1); const zoom = Math.tan(26 / 57.3) / Math.tan(g.camera.fov / 114.6), u = W.view.gun.tube?.mat.uniforms, F = new V(0, 0, -1); let mark = 0
      for (const how of ['still', 'firing']) {
        worst = sw = fw = rw = shotN = 0; on = true; for (let i = 0; i < 90; i++) { g.input.set('fire', how === 'firing' && (T.data[id].auto || i % 6 === 0)); g.step(1 / 60, 1 / 60); if (u) mark = Math.max(mark, u.uAim.value.angleTo(F) * 965) } g.input.set('fire', false); on = false
        const k = how === 'still' ? 1 : 2, far = (id === 'shotgun' ? 90 : 8) * Math.max(1, zoom) * k
        T.ok(`${id} ${sight} ${how}`, worst < far && fw < 2.5 * k && rw < 1.5 * k && mark < 1.5 * k && (how === 'firing' || sw < 14) && W.state.lens === (u ? 'tube' : null), `${shotN} shots, furthest ${worst.toFixed(1)} px; sight ${sw.toFixed(1)}${fw ? ` front ${fw.toFixed(1)}` : ''} mark ${Math.max(rw, mark).toFixed(1)} px, picture ${g.camera.fov.toFixed(0)} deg`)
      }
      g.input.set('ads', false); T.go(0.4)
    }
    { // running lets go of the aim with every sight except the sniper's own
      for (const [id, parts] of [['sniper', { sight: 'scope4' }], ['ar', { sight: 'scope4' }]]) { T.gun(id, [-20, 0, 6], -1.57, parts); const s = W.stats; T.ok(`${id} with the 4x has no breath to hold`, s.scope === false && s.lens === 'tube' && s.adsFov === 21) }
    }
    // scope sway, free and held
    for (const hold of [false, true]) { T.gun('sniper', [-20, 0, 6], -1.57); g.input.set('ads', true); T.go(1); g.input.set('sprint', hold); T.go(0.6); let a = [9, -9, 9, -9]; for (let i = 0; i < 180; i++) { g.step(1 / 60, 1 / 60); const p = g.player.actor; a = [Math.min(a[0], p.yaw), Math.max(a[1], p.yaw), Math.min(a[2], p.pitch), Math.max(a[3], p.pitch)] } g.input.set('sprint', false); T.note(`scope sway ${hold ? 'holding breath' : 'free'}: ${((a[1] - a[0]) * 1000).toFixed(2)} x ${((a[3] - a[2]) * 1000).toFixed(2)} mrad, breath left ${W.breath.toFixed(2)}, scoped ${W.scoped}`) }
    // kick climb over ten aimed AR shots
    for (const id in T.data) if (T.data[id].auto) { T.gun(id, [-20, 0, 6], -1.57); g.input.set('ads', true); T.go(0.6); const d = new V(0, 0, -1).applyQuaternion(g.camera.quaternion); g.input.set('fire', true); T.go(10 * 60 / T.data[id].rpm); g.input.set('fire', false); const e = new V(0, 0, -1).applyQuaternion(g.camera.quaternion); T.note(`${id} climbs ${((Math.asin(e.y) - Math.asin(d.y)) * 57.3).toFixed(2)} deg and drifts ${((Math.atan2(-e.x, -e.z) - Math.atan2(-d.x, -d.z)) * 57.3).toFixed(2)} deg in ten shots`) }
  },
  nade: () => {
    const T = window.T, { g, W, V } = T; let b = [], ex = [], th = [], pin = []; T.on('grenade:bounce', (e) => b.push({ ...e, t: g.time.now })); T.on('explosion', (e) => ex.push({ ...e, t: g.time.now })); T.on('grenade:throw', (e) => th.push(g.time.now)); T.on('grenade:pin', () => pin.push(g.time.now))
    for (const pitch of [0, 0.35, -0.3]) {
      b = []; ex = []; th = []; pin = []; T.gun('ar', [-20, 0, 6], -1.57); g.player.actor.pitch = pitch; g.input.set('grenade', true); T.go(1); const ring = g.scene.children.find((c) => c.geometry?.type === 'RingGeometry' && c.visible)?.position.clone(); g.input.set('grenade', false); T.go(3.4)
      T.ok(`thrown at ${pitch} rad`, ex.length === 1 && Math.abs(ex[0].t - pin[0] - 3) < 0.05, `boom ${(ex[0]?.t - pin[0]).toFixed(2)} s after the pin, ${b.length} bounces, ${ex[0]?.position.distanceTo(g.player.actor.position).toFixed(1)} m away, height ${ex[0]?.position.y.toFixed(2)}`)
      T.ok('  lands where the ring showed', ring && b[0] && ring.distanceTo(b[0].position) < 0.35, ring && b[0] && `${(ring.distanceTo(b[0].position) * 100).toFixed(0)} cm off, ${b.map((x) => x.speed.toFixed(1)).join(' ')} m/s`); T.ok('  count', W.grenades === 1 && W.live.length === 0)
    }
    ex = []; pin = []; th = []; T.gun('ar'); g.input.set('grenade', true); T.go(4); g.input.set('grenade', false); T.ok('held too long: explodes in the hand', ex.length === 1 && !th.length && W.grenades === 1 && !W.state.nade, `${(ex[0]?.t - pin[0]).toFixed(2)} s`)
    // a bot throws, player far; never through the floor or walls
    const e = T.enemy([10, 0, 6]); ex = []; let min = 9, seen = 0; for (let i = 0, k = 0; k < 40 && i < 2000; i++) { const a = i * 0.7, o = new V(-30 + (i * 7) % 60, 1.5, -20 + (i * 11) % 40), o2 = o.clone(), down = g.physics.raycast(o, new V(0, -1, 0), 2); if (!down || g.physics.resolveSphere(o2, 0.25, null)) continue; k++; W.throwGrenade({ owner: e, origin: o, velocity: new V(Math.cos(a) * 17, 3 + (i % 3) * 3, Math.sin(a) * 17) }) } seen = W.live.length
    for (let i = 0; i < 190; i++) { g.step(1 / 60, 1 / 60); for (const l of W.live) { min = Math.min(min, l.position.y); if (l.position.y < -0.3 && !l.said) { l.said = 1; T.note(`fell: ${l.position.toArray().map((x) => x.toFixed(2))}`) } } } T.ok('forty bot throws', seen === 40 && ex.length === 40 && true, `${ex.length} blasts, lowest height ${min.toFixed(2)} m`)
    const far = ex.filter((x) => Math.abs(x.position.x) > 60 || Math.abs(x.position.z) > 60).length; T.ok('  all stay in the level', far === 0)
    const d = T.enemy([-14, 0, 6]); T.gun('ar', [-20, 0, 6], -1.57); ex = []; let k = 0; T.on('kill', (x) => { if (x.victim === d && x.weaponId === 'frag') k++ }); W.throwGrenade({ owner: g.player.actor, origin: new V(-14.8, 1, 6), velocity: new V(0, 0, 0) }); T.go(3.1); T.ok('frag kills next to it', k === 1, `alive ${d.alive} health ${d.health} at ${d.position.toArray().map((x) => x.toFixed(1))}, ${ex.length} blasts, last at ${ex[ex.length - 1]?.position.toArray().map((x) => x.toFixed(1))}`)
  },
  melee: () => {
    const T = window.T, { g, W } = T; let m = [], sw = 0, k = []; T.on('melee', (e) => m.push(e)); T.on('melee:swing', () => sw++); T.on('kill', (e) => k.push(e.weaponId))
    for (const hz of [30, 60, 144]) for (const [d, off, hit] of [[1.2, 0, 1], [2.8, 0.2, 1], [3.3, 0, 1], [4.5, 0, 0], [2, 2.2, 0]]) {
      T.gun('ar', [-20, 0, 6], -1.57); const e = T.enemy([-20 + d * Math.cos(off), 0, 6 + d * Math.sin(off)]); m = []; k = []; sw = 0; const p0 = g.player.actor.position.clone(); T.press('melee', 1 / hz); T.go(1, 1 / hz)
      T.ok(`${hz}/s knife at ${d} m, ${off} rad off`, sw === 1 && m.length === 1 && m[0].hit === !!hit && !e.alive === !!hit, `moved ${g.player.actor.position.distanceTo(p0).toFixed(2)} m, ${k.join()}`)
    }
  },
  balance: () => {
    const T = window.T, { g, W, V } = T, p = g.player.actor; let dmg = 0, killed = false, n = 0; T.on('damage', (e) => { if (e.victim === T.e) { dmg += e.amount; killed ||= e.killed } }); T.on('shot', () => n++)
    const D = T.lane; T.note(`lane ${D.d.toFixed(0)} m`)
    for (const ads of [false, true]) for (const d of [3, 5, 7, 9, 12, 16]) { let ko = 0, sum = 0; const N = 30; T.gun('shotgun', [D.x, 0, D.z], -1.57); g.input.set('ads', ads); T.go(0.5)
      g.match.timeLeft = 600; for (let i = 0; i < N; i++) { const e = T.enemy([D.x + d, 0, D.z]); e.position.set(D.x + d, 0, D.z); dmg = 0; killed = false; p.yaw = -1.57 + (Math.random() - 0.5) * 0.12 / d; p.pitch = Math.atan2(1.2 - 1.64, d); g.player.recoil?.set?.(0, 0); W.ammo.shotgun.mag = 7; T.press('fire'); sum += dmg; if (killed) ko++; T.go(0.95) }
      T.note(`shotgun ${ads ? 'aimed' : 'hip  '} ${d} m: one shot kills ${Math.round(ko / N * 100)} %, mean ${Math.round(sum / N)}`); if (d === 7) T.ok('  at 7 m', ko / N > 0.8); if (d === 16) T.ok('  not at 16 m', ko / N < 0.1) }
    for (const [id, d] of [['ar', 15], ['ar', 40], ['smg', 8], ['smg', 25], ['pistol', 10]]) { T.gun(id, [D.x, 0, D.z], -1.57); g.input.set('ads', true); T.go(0.5); const e = T.enemy([D.x + d, 0, D.z]); p.pitch = Math.atan2(1.25 - 1.64, d); p.yaw = -1.5708; n = 0; killed = false; const t0 = g.time.now; let t1 = 0
      for (let i = 0; i < 120 && !killed; i++) { g.input.set('fire', id !== 'pistol' || i % 2 === 0); g.step(1 / 60, 1 / 60); if (n === 1 && !t1) t1 = g.time.now } g.input.set('fire', false); T.note(`${id} at ${d} m: ${n} shots, ${killed ? ((g.time.now - t1) * 1000).toFixed(0) + ' ms after the first' : 'no kill'}`) }
    { // the silencer: shorter range, heard less far, and the shared tables are left as they were
      const e = T.enemy([D.x + 34, 0, D.z]), hits = {}, before = JSON.stringify([T.data.ar, T.prof.ar]); let loud = 0; T.on('shot', () => { loud = T.prof.ar.loud })
      for (const muzzle of ['open', 'silencer']) { T.gun('ar', [D.x, 0, D.z], -1.57, { muzzle }); g.input.set('ads', true); T.go(0.6); T.enemy([D.x + 34, 0, D.z]); p.pitch = Math.atan2(1.25 - 1.64, 34); p.yaw = -1.5708; dmg = 0; T.press('fire'); hits[muzzle] = [dmg, loud, !!p.silenced]; T.go(0.3) }
      T.ok('silencer', hits.silencer[0] > 0 && hits.silencer[0] < hits.open[0] && hits.silencer[1] < hits.open[1] * 0.4 && hits.silencer[2] && !hits.open[2], JSON.stringify(hits)); T.ok('  shared tables are untouched', JSON.stringify([T.data.ar, T.prof.ar]) === before)
    }
    T.smooth = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u) }
    // the marksman rifle: two hits to the body kill as far as you normally see, one never does; a hit in the head and one more do too
    { const M = T.data.dmr, at = (d) => { const [a, b] = M.damage, [x, y] = M.range; return a + (b - a) * T.smooth((d - x) / (y - x)) }; T.ok('dmr two shots to the body', at(0) < 100 && at(0) * M.head < 100 && at(100) * 2 >= 100, `${at(0)} near, ${at(100).toFixed(0)} at 100 m`) }
    { // time to kill on paper, without and with raising the gun. The bolt-action comes first everywhere, if you hit: one shot, then 1.25 s for the next
      const line = []; for (const d of [6, 15, 30, 60, 100]) { const t = []; for (const id in T.data) { const w = T.data[id]; if (w.pellets > 1) continue; const [a, b] = w.damage, [x, y] = w.range, h = Math.ceil(100 / (a + (b - a) * T.smooth((d - x) / (y - x)))); t.push([id, Math.round(((h - 1) * 60 / w.rpm) * 1000), Math.round(((h - 1) * 60 / w.rpm + w.adsTime) * 1000), h]) } t.sort((p, q) => p[2] - q[2]); line.push(`${d} m: ` + t.map((q) => `${q[0]} ${q[3]}x ${q[1]}/${q[2]}`).join('  ')) } line.forEach((l) => T.note(l)) }
    { // the machine gun settles while it fires and when you crouch
      const run = (how, id) => { T.gun(id, [D.x, 0, D.z], -1.57); g.input.set('ads', true); if (how === 'crouched') g.input.set('crouch', true); T.go(1.2); const out = [], pitch = () => p.pitch + (g.player.recoil?.pitch || 0), dir = new V()
        const climb = () => { g.camera.getWorldDirection(dir); return Math.asin(dir.y) * 57.3 }; g.input.set('fire', true); const a = climb(), s0 = W.current.spread; T.go(0.6); const b = climb(); T.go(1.4); const c = climb(); T.go(0.6); const d = climb(), s1 = W.current.spread; g.input.set('fire', false); g.input.set('crouch', false); T.go(0.4); return { first: +(b - a).toFixed(2), later: +(d - c).toFixed(2), s0: +(s0 * 1000).toFixed(2), s1: +(s1 * 1000).toFixed(2) } }
      const A = run('standing', 'lmg'), B = run('crouched', 'lmg'), C = run('standing', 'ar'); T.note('climb in the first and a later 0.6 s (degrees), spread before and after (mrad): lmg ' + JSON.stringify(A) + ' crouched ' + JSON.stringify(B) + ' ar ' + JSON.stringify(C))
      T.ok('lmg settles as it fires', A.s1 < A.s0 * 0.85 && A.later < A.first * 0.75); T.ok('lmg settles when you crouch', B.first < A.first * 0.7 && B.s0 < A.s0 * 0.6) }
    const w = W && T.data.sniper; T.ok('sniper kills to the chest at any range, not to the legs', w.damage[1] >= 100 && w.damage[0] * w.legs < 100, `chest ${w.damage}, legs ${(w.damage[0] * w.legs).toFixed(0)}`)
  },
  special: () => {
    const T = window.T, { g, W } = T, a = g.player.actor, ev = []; T.on('weapon:special', (e) => ev.push(e.weaponId)); const eq = []; T.on('weapon:equip', (e) => eq.push(e.weaponId))
    const empty = (s = 6) => { for (let i = 0; i < s * 60 && W.special; i++) { g.input.set('fire', i % 4 < 2); g.step(1 / 60, 1 / 60) } g.input.set('fire', false); T.go(0.9) }, is = (id, mag, res) => W.current.id === id && W.current.mag === mag && W.current.reserve === res
    const spawn = () => { g.params.god = false; a.protectedUntil = 0; g.combat.damage(a, 999, { weaponId: 'ar' }); g.step(1 / 60, 1 / 60); const dead = !a.alive; g.params.god = true; g.actors.spawn(a, { position: a.position.clone(), yaw: 0 }); T.go(1.4); return dead }
    T.gun('ar', undefined, undefined, { sight: 'scope4', mag: 'big' }); W.ammo.ar.mag = 11; W.ammo.ar.reserve = 77; const own = JSON.stringify(g.loadout)
    T.ok('takes it', W.giveSpecial('sniper', { mag: 2, reserve: 1 }) === true && W.current.id === 'ar'); T.go(1.6); T.ok('  the special is in the hands', is('sniper', 2, 1) && a.weaponId === 'sniper' && W.special === 'sniper' && ev.join() === 'sniper', ev.join())
    T.press('weapon2'); T.go(1); T.ok('  the pistol can be drawn', W.current.id === 'pistol' && W.special === 'sniper'); T.press('weapon1'); T.go(1.3); T.ok('  and the special again', is('sniper', 2, 1))
    empty(12); T.ok('empty: your own gun is back with its parts and rounds', is('ar', 11, 77) && W.stats.lens === 'tube' && W.special === null && ev[ev.length - 1] === null, `${W.current.id} ${W.current.mag}/${W.current.reserve}`); T.ok('  the choice was never touched', JSON.stringify(g.loadout) === own && T.data.sniper.mag === 5)
    W.giveSpecial('ar', { mag: 4, reserve: 0 }); T.go(1.5); T.ok('the same gun as your own: a plain one', is('ar', 4, 0) && W.stats.lens !== 'tube'); empty(); T.ok('  and yours comes back', is('ar', 11, 77) && W.stats.lens === 'tube', `${W.current.mag}/${W.current.reserve}`)
    W.giveSpecial('pistol', { mag: 3, reserve: 0 }); T.go(1.3); T.ok('the same as your second gun', is('pistol', 3, 0)); empty(); T.ok('  and yours comes back', is('ar', 11, 77) && W.ammo.pistol.mag === 13)
    T.press('reload'); T.go(0.6); W.giveSpecial('shotgun', { mag: 2, reserve: 0 }); T.go(1.6); T.ok('in the middle of a reload', is('shotgun', 2, 0) && !W.current.reloading && W.state.reload === null)
    T.press('fire'); T.go(1); T.press('fire'); T.press('weapon2'); T.go(1.3); T.ok('put away empty', W.current.id === 'pistol' && W.special === null); T.press('weapon1'); T.go(1.4); T.ok('  your own gun is there', is('ar', 11, 77), `${W.current.id} ${W.current.mag}`)
    g.input.set('grenade', true); T.go(1); W.giveSpecial('smg', { mag: 5, reserve: 0 }); T.go(0.6); const waits = W.current.id === 'ar' && !!W.state.nade; g.input.set('grenade', false); T.go(2.4); T.ok('with a grenade in the hand it waits for the throw', waits && is('smg', 5, 0))
    W.refill(); T.ok('ammunition does not fill a special', W.current.mag === 5 && W.current.reserve === 0); W.giveSpecial('sniper'); T.go(1.6); T.ok('a second one takes the place of the first', is('sniper', 5, 30) && W.special === 'sniper')
    T.ok('dead', spawn()); T.ok('  after dying: your own gun, full', is('ar', W.stats.mag, W.stats.reserve) && W.special === null && W.stats.mag > 30 && W.stats.lens === 'tube' && W.ammo.sniper.reserve === 30)
    W.giveSpecial('sniper'); const gone = spawn(); T.go(1); T.ok('killed before it was in your hands', gone && W.current.id === 'ar' && W.special === null); T.ok('an unknown one is refused', W.giveSpecial('nothing') === false)
    g.player.handsBusy = 1; W.giveSpecial('sniper', { mag: 1, reserve: 0 }); let busy = true; for (let i = 0; i < 60; i++) { g.player.handsBusy = 1; g.step(1 / 60, 1 / 60); busy &&= W.current.id === 'ar' } g.player.handsBusy = 0; T.go(1.6); T.ok('on a ladder it waits for the hands', busy && W.current.id === 'sniper', W.current.id)
    W.setLoadout({ primary: 'smg', secondary: 'pistol' }); T.go(1); T.ok('another choice ends it', W.current.id === 'smg' && W.special === null && W.current.mag === 32)
    // the three guns of part two: run, aim, crouch, fire all of it, die with it, start the match again
    const sane = () => { let bad = 0; W.view.rig.traverse((o) => { for (const k of ['position', 'scale']) if (![o[k].x, o[k].y, o[k].z].every(Number.isFinite)) bad++; if (!Number.isFinite(o.quaternion.w)) bad++ }); return !bad }
    for (const id of ['revolver', 'snowball', 'firework']) {
      const D = T.data[id], S = D.slot === 'special'; let n = 0; T.on('shot', (e) => { if (e.shooter === a && e.weaponId === id) n++ }); T.gun(id); let good = W.current.id === id
      g.input.set('forward', true); g.input.set('sprint', true); T.go(1.2); good &&= sane(); g.input.set('fire', true); T.go(0.6); g.input.set('fire', false); g.input.set('sprint', false); g.input.set('forward', false); T.ok(`${id}: runs, and fires out of the run`, good && n >= 1, `${n} shots`)
      T.gun(id); g.input.set('ads', true); T.go(0.8); const ads = g.player.ads; g.input.set('crouch', true); T.go(0.5); g.input.set('jump', true); T.go(0.2); g.input.set('jump', false); g.input.set('crouch', false); g.input.set('ads', false); T.go(0.8); T.ok('  aims, crouches, jumps', ads > 0.98 && sane() && g.player.ads < 0.02, ads.toFixed(2))
      T.gun(id); n = 0; for (let i = 0; i < 90 * 60 && (S ? W.special : W.ammo[id].mag + W.ammo[id].reserve); i++) { g.input.set('fire', i % 6 < 3); g.step(1 / 60, 1 / 60) } g.input.set('fire', false); T.go(1.2); T.ok('  fires every round it has', n === D.mag + D.reserve && (S ? W.current.id === 'ar' : W.current.id === id), `${n} shots, then ${W.current.id}`)
      T.gun(id); T.press('fire'); T.go(0.5); T.ok('  dies with it', spawn() && W.current.id === 'ar' && W.special === null && !W.current.reloading, W.current.id)
      T.gun(id); T.press('fire'); if (!S) { W.ammo[id].mag = 1; T.press('reload') } T.go(0.5); g.match.toMenu(); T.go(0.5); g.match.start({}); T.go(1.6); T.ok('  a new match starts clean', W.current.id === 'ar' && W.special === null && W.ammo[id].mag === D.mag && !a.reloading && W.flying.length === 0, `${W.current.id} ${W.current.mag}`)
    }
  },
  life: () => {
    const T = window.T, { g, W } = T, a = g.player.actor, die = () => { g.params.god = false; a.protectedUntil = 0; g.combat.damage(a, 999, { weaponId: 'ar' }); g.step(1 / 60, 1 / 60) }, back = (l) => { if (l) W.setLoadout(l); g.actors.spawn(a, { position: a.position.clone(), yaw: 0 }); T.go(1.4) }
    T.gun('ar'); g.input.set('grenade', true); T.go(1); die(); g.input.set('grenade', false); T.ok('dying while cooking drops the grenade', W.live.length === 1 && !W.state.nade && !W.cooking, `fuse ${W.live[0]?.fuse.toFixed(2)}`); T.go(2.5); T.ok('  and it goes off', W.live.length === 0)
    back({ primary: 'smg', secondary: 'pistol' }); T.ok('class change at respawn', W.current.id === 'smg' && W.current.mag === 32 && W.grenades === 2 && a.weaponId === 'smg')
    W.ammo.smg.mag = 3; T.press('reload'); T.go(0.5); die(); T.ok('dying in a reload ends it', !a.reloading && !W.current.reloading); back({ primary: 'sniper', secondary: 'pistol' }); g.input.set('ads', true); T.go(1); T.ok('scoped', W.scoped); die(); T.ok('dying scoped closes the scope', !W.scoped && g.player.ads === 0); back(); T.ok('respawn is not scoped at once', W.current.mag === 5); g.input.set('ads', false); T.go(0.6)
    g.input.set('melee', true); T.go(0.05); g.input.set('melee', false); T.press('fire'); T.go(1); T.ok('gun is back after the knife', W.state.melee === 0 && W.view.rig.visible)
    for (const id of ['ar', 'smg', 'pistol', 'dmr', 'revolver', 'snowball', 'firework']) for (const how of ['melee', 'grenade', 'swap']) { T.gun(id); W.ammo[id].mag = 0; W.state.locked = true; T.press('reload'); T.go(T.data[id].reloadEmpty * ({ revolver: 0.78, firework: 0.68 }[id] || 0.6)); const mid = W.current.mag > 0 && W.current.reloading; if (how === 'swap') { T.press('swap'); T.press('swap') } else { T.press(how) } T.go(1.6); T.ok(`${id}: ${how} between magazine and bolt`, mid && W.current.id === id && W.current.mag > 0 && !W.state.locked) }
    T.gun('sniper')
    g.match.toMenu(); T.go(0.5); g.match.start({}); T.go(1.5); T.ok('match restart', W.current.mag > 0 && W.live.length === 0 && a.alive); g.input.set('fire', true); T.go(0.3); g.input.set('fire', false); T.ok('  and it fires', W.current.mag < 5)
  },
  budget: () => {
    const T = window.T, { g, W } = T; T.draw(true); const info = g.renderer.info.render, r = W.view.rig
    const count = () => { let c = 0, t = 0; r.traverseVisible((o) => { if (o.isMesh) { c++; const n = (o.geometry.index || o.geometry.attributes.position).count; t += n / 3 } }); return [c, Math.round(t)] }
    const code = location.search.includes('models=code'), MAX = () => code ? 60000 : 130000 // CONTRACT.md: 90 k for the gun, 40 k for both hands
    const alone = () => { let n = 0; W.view.gun.mesh.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 }); return n }
    for (const id in T.data) { T.gun(id); T.ok(`${id} the gun alone`, alone() <= 90000, `${alone()} triangles`) }
    if (!code) for (const id in T.data) { // the heaviest mix of parts
      const o = T.parts.optionsFor(id); let most = 0, calls = 0; for (const sight of o.sight || ['']) { T.gun(id, undefined, undefined, { sight, muzzle: 'silencer', mag: 'big' }); const c = count(); if (alone() > most) most = alone(); calls = Math.max(calls, c[0]) } T.ok(`${id} with everything on it`, most <= 90000 && calls <= 25, `${most} triangles, ${calls} calls with hands`)
    }
    for (const id in T.data) { T.gun(id); g.step(1 / 60, 1 / 60); const a = [info.calls, info.triangles]; g.weapons.update = () => {}; r.visible = false; g.step(1 / 60, 1 / 60); const b = [info.calls, info.triangles]; g.weapons.update = T.upd; r.visible = true; const c = count(); T.ok(`${id} draw calls and triangles`, c[0] <= 25 && c[1] <= MAX(id), `${c[0]} calls, ${c[1]} triangles (measured difference ${a[0] - b[0]}, ${a[1] - b[1]})`) }
    for (const id of ['sniper', 'ar']) { T.gun(id); g.input.set('grenade', true); T.go(0.3); const c = count(); T.go(0.6); const d = count(); g.input.set('grenade', false); T.go(4); g.input.set('melee', true); T.go(0.15); const k = count(); g.input.set('melee', false); T.go(1); const m = Math.max(c[1], d[1], k[1]); T.ok(`${id} with grenade or knife in hand`, m <= MAX(id) && Math.max(c[0], d[0], k[0]) <= 25, `${c} ${d} ${k}`) }
    T.gun('ar'); const p = g.player.actor; g.input.set('fire', true); const t0 = performance.now(); T.draw(false); for (let i = 0; i < 1500; i++) W.update(1 / 120); T.note(`weapons.update ${((performance.now() - t0) / 1500).toFixed(3)} ms a frame`)
  },
}
export default async ({ run, page }) => {
  await run(lib)
  await page.evaluate(async () => { window.T.data = Object.fromEntries(Object.entries((await import('/src/shared/weaponData.js')).WEAPONS).filter(([, w]) => w.slot !== 'nutcracker')); /* nobody but the nutcracker ever holds its gun */ window.T.parts = await import('/src/weapons/parts.js'); window.T.prof = (await import('/src/ai/config.js')).PROFILE; window.T.upd = window.__game.weapons.update })
  const also = { melee: ',special', nade: ',life' } // tests that share a page with another one
  for (const p of (process.env.PART || 'rate').split(',').map((n) => n + (process.env.ONLY ? '' : also[n] || '')).join().split(',')) { try { await run(parts[p]) } catch (e) { console.log(`CRASH ${p}: ${e.message.slice(0, 500)}`) } console.log(`--- ${p}\n` + (await run(() => { const l = window.T.log.join('\n'); window.T.log = []; return l }))) }
}
