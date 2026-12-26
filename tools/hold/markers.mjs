// STORM=1: the same in the blizzard, where one sees about 16 m, and an enemy in the snow must not change anything either.
// The markers over the three places: never in front of an enemy you can see, never a hint about one you cannot see, never over the sights.
//   node tools/shot.mjs --port 5225 --query "auto=1&manual=1&mode=hold&seed=4" --script tools/hold/markers.mjs
export default async ({ page, step, run, shot }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  const storm = process.env.STORM ? 1 : 0; await step(4); await run(async (storm) => { window.canSee = (await import('/src/match/sight.js')).canSee; window.howl = storm; window.__game.weather.storm = storm }, storm)
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3; g.ai.update = () => {};
    window.beat = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { g.time.dt = dt; g.time.now += dt; g.player.update(dt); g.camera.updateMatrixWorld(true); g.camera.matrixWorldInverse.copy(g.camera.matrixWorld).invert(); g.ui.update(dt) } } // no drawing: only the player and the display
    window.put = (a, x, y, z, yaw = 0) => { g.actors.spawn(a, { position: new V(x, y, z), yaw }); a.protectedUntil = 1e9; a.velocity.set(0, 0, 0) }
    window.away = () => { let i = 0; for (const a of g.actors.list) if (a.isBot) put(a, a.team === 'blue' ? -40 + i++ * 0.6 : 40 - i++ * 0.6, 0, 16) }
    /** Opacity of every marker, and how much of an enemy the marker box covers in pixels. */
    window.look = (foe) => { const cam = g.camera, W = innerWidth, H = innerHeight, k = H / 2 / Math.tan(cam.fov * Math.PI / 360), v = new V(), box = [1e9, 1e9, -1e9, -1e9]
      if (foe) for (const [dx, y] of [[-0.35, 0], [0.35, 0], [-0.35, 1.8], [0.35, 1.8]]) { v.set(foe.position.x, foe.position.y + y, foe.position.z).applyMatrix4(cam.matrixWorldInverse); v.x += dx; const X = W / 2 + v.x / -v.z * k, Y = H / 2 - v.y / -v.z * k; box[0] = Math.min(box[0], X); box[1] = Math.min(box[1], Y); box[2] = Math.max(box[2], X); box[3] = Math.max(box[3], Y) }
      return [...document.querySelectorAll('.marks .mark:not(.gift)')].map((m, i) => { const r = [m.querySelector('.ball').getBoundingClientRect(), m.querySelector('span').getBoundingClientRect()], shown = m.offsetParent !== null && !m.classList.contains('off'), hit = foe && shown && r.some((q) => q.left < box[2] && q.right > box[0] && q.top < box[3] && q.bottom > box[1]); return { id: 'ABC'[i], shown, a: +getComputedStyle(m).opacity, hit: !!hit, x: r[0].left + r[0].width / 2, y: r[0].top + r[0].height / 2 } }) }
  })
  // many places to stand, many places for one enemy: whenever a marker lies over an enemy in view, it has to be almost gone
  const r = await run(() => {
    const g = window.__game, me = g.player.actor, foe = g.actors.list.find((a) => a.team === 'red'), V = g.THREE.Vector3, eye = new V(), t = new V(); let over = 0, worst = 0, where = null, hidden = 0, told = 0, same = 0, tests = 0, rnd = 7; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647
    away(); const N = g.nav.nodes, open = (y) => g.physics.lineClear(eye, t.set(foe.position.x, foe.position.y + y, foe.position.z), 'blocksSight'), clear = (y) => open(y) && canSee(howl, eye, t); let snow = 0
    for (let i = 0; i < 700; i++) {
      const n = N[Math.floor(R() * N.length)].p, p = g.match.hold.places[i % 3]; put(me, n.x, n.y, n.z)
      // look at the marker's place, the enemy somewhere on that line
      const c = p.center, d = Math.hypot(c.x - n.x, c.z - n.z); if (d < 8) continue; const s = 0.25 + R() * 0.75, q = g.nav.nearest(t.set(n.x + (c.x - n.x) * s, n.y + (c.y - n.y) * s, n.z + (c.z - n.z) * s)); if (!q) continue
      put(foe, q.p.x, q.p.y, q.p.z); me.yaw = Math.atan2(-(c.x - n.x), -(c.z - n.z)) + (R() - 0.5) * 0.5; me.pitch = 0.05 + (R() - 0.5) * 0.3; beat(8)
      g.camera.getWorldPosition(eye); const sees = clear(1.55) || clear(0.95), m = look(foe); tests++
      for (const e of m) if (e.shown && e.hit) { if (sees) { over++; if (e.a > worst) { worst = e.a; where = [n.x, n.z, foe.position.x, foe.position.z].map((v) => +v.toFixed(1)) } } else hidden++ }
      // behind a wall: with and without the enemy the marker must look the same
      if (!sees && !clear(0.3)) { same++; if (open(1.55)) snow++; beat(10, 0.05); const a0 = look(foe).map((e) => e.a); put(foe, 40, -40, 16); beat(10, 0.05); const a1 = look(foe).map((e) => e.a); if (a0.some((v, j) => m[j].shown && Math.abs(v - a1[j]) > 0.02)) told++ }
    }
    return { tests, over, worst, where, hidden, told, same, snow }
  })
  ok('over an enemy in view the marker is almost gone', r.over > (storm ? 5 : 20) && r.worst <= 0.12, `${r.over} times in ${r.tests} views, strongest ${r.worst} ${r.where || ''}`)
  ok('an enemy behind a wall changes nothing', r.same > 50 && r.hidden > 10 && r.told === 0, `${r.same} views with somebody behind a wall, ${r.hidden} of them right behind the marker, ${r.told} times it changed`)
  if (storm) ok('and an enemy hidden only by the snow changes nothing', r.snow > 20 && r.told === 0, `${r.snow} views`)
  // the present's mark, the crosshair and the shots on the map: an enemy on the open line to a present, at 11 and at 20 metres
  const q = await run(() => {
    const g = window.__game, me = g.player.actor, foe = g.actors.list.find((a) => a.team === 'red'), V = g.THREE.Vector3, from = new V(), to = new V(); away(); let best = null
    for (let at = 0; at < g.world.drops.length && !best; at++) { g.match.drops.stop(); const d = g.match.drops.begin({ at, weaponId: 'firework' }), p = d.ground; for (let k = 0; k < 48 && !best; k++) { const a = k * Math.PI / 24, x = p.x + Math.sin(a) * 25, z = p.z + Math.cos(a) * 25, f = g.physics.groundAt(x, z, p.y + 1, 2); if (!f || Math.abs(f.y - p.y) > 0.2) continue
      from.set(x, f.y + 1.62, z); if ([11, 20, 24].every((m) => { const X = x - Math.sin(a) * m, Z = z - Math.cos(a) * m, h = g.physics.groundAt(X, Z, p.y + 1, 2); return h && Math.abs(h.y - p.y) < 0.2 && [0.5, 1.2, 1.7].every((y) => g.physics.lineClear(from, to.set(X, p.y + y, Z), 'blocksMove')) })) best = { x, y: f.y, z, a, d } } }
    if (!best) return null; const d = best.d; d.state = 'landed'; d.position.copy(d.ground); d.landAt = g.time.now
    const gift = document.querySelector('.mark.gift'), cross = document.querySelector('.hud .cross'), out = {}
    for (const m of [0, 11, 20]) { if (m) put(foe, best.x - Math.sin(best.a) * m, best.y, best.z - Math.cos(best.a) * m); else put(foe, 40, 0, 16); put(me, best.x, best.y, best.z); me.yaw = best.a; me.pitch = 0; beat(30, 0.05); const c0 = cross.className; out[m] = { mark: +getComputedStyle(gift).opacity, cross: c0 } }
    return out
  })
  if (!q) ok('an open line of 25 m to a present', false); else { ok('the crosshair says so when it is on an enemy at 11 m', q[11].cross !== q[0].cross, JSON.stringify([q[0].cross, q[11].cross])); ok('the mark of a present is almost gone over an enemy at 11 m', q[11].mark < 0.12 && q[0].mark > 0.3, `${q[0].mark} and ${q[11].mark}`)
    ok(storm ? 'nothing at all tells of an enemy at 20 m in the snow' : 'the same at 20 m in clear weather', storm ? q[20].cross === q[0].cross && Math.abs(q[20].mark - q[0].mark) < 0.03 : q[20].cross !== q[0].cross && q[20].mark < 0.12, JSON.stringify(q[20])) }
  // in the sights: turn until the marker is in the middle, then beside it
  const s = await run(() => {
    const g = window.__game, me = g.player.actor; away(); put(me, 3, 0, -13); me.yaw = me.pitch = 0; beat(6, 0.05); const at = (dx) => { let m; for (let i = 0; i < 40; i++) { m = look()[2]; if (!m.shown) return m; me.yaw -= (m.x - innerWidth / 2 - dx) * 0.0007; me.pitch -= (m.y - innerHeight / 2) * 0.0007; beat(1) } beat(12, 0.05); return look()[2] }
    return { mid: at(0), side: at(innerWidth * 0.2) }
  })
  ok('faint in the middle of the view, clear beside it', s.mid.shown && s.side.shown && s.mid.a <= 0.2 && s.side.a > 0.8, `${s.mid.a} and ${s.side.a}`)
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
