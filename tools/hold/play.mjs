// The mode Hold (or Team Deathmatch) played in the real game, in real time, with real key presses and trackpad movement, from the lobby to
// the end screen. Nothing is set from outside in FULL: the script looks at the game the way a player would and presses keys.
//   node tools/shot.mjs --port 5225 --query "intro=0&seed=7" --script tools/hold/play.mjs     PART=take (walk there and take a place) or PART=guns (the ship's guns and the end); both without PART
//   FULL=1 [MODE=tdm] [LIMIT=100] TAG=x node tools/shot.mjs --port 5225 --query "intro=0" --script tools/hold/play.mjs     a whole match
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000))
export default async ({ page, run }) => {
  const FULL = !!process.env.FULL, MODE = process.env.MODE || 'hold', LIMIT = process.env.LIMIT, TAG = process.env.TAG || '', k = page.keyboard
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  page.on('pageerror', (e) => { bad++; console.log('ERROR IN PAGE', e.message) }); page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('ERROR IN PAGE', m.text().slice(0, 300)) } })
  const g = (e) => run((e) => eval(`(()=>{const g=window.__game,m=g.match,a=g.player.actor,h=m.hold;return ${e}})()`), e)
  const until = async (e, s = 10) => { for (const t = Date.now(); Date.now() - t < s * 1000;) { if (await g(e)) return true; await wait(0.06) } return false }
  const snap = (n) => page.screenshot({ path: `shots/hold/play${TAG}-${n}.png` })
  const seen = (sel) => run((s) => { const e = document.querySelector('.ui ' + s); return !!e && !!e.offsetParent && +getComputedStyle(e).opacity > 0.05 }, sel)

  // ---- lobby: arrow keys and Enter only
  const label = () => run(() => document.activeElement?.textContent?.trim() || document.activeElement?.type || '')
  const go = async (text) => { // walks with the arrow keys, the way the eye would: compares places on the screen
    for (let i = 0; i < 30; i++) {
      const s = await run((t) => { const b = [...document.querySelectorAll('.ui button,.ui input')].filter((e) => e.offsetParent).find((e) => t === 'range' ? e.type === t : e.textContent.trim().startsWith(t)), a = document.activeElement; if (!b) return 'none'; if (a === b) return 'here'; const r = b.getBoundingClientRect(), q = a.getBoundingClientRect(); const dy = (r.top + r.bottom - q.top - q.bottom) / 2, dx = (r.left + r.right - q.left - q.right) / 2; return a.matches('button,input') ? (Math.abs(dy) > 14 && !(a.closest('.nav,.side') && dx > 300 && Math.abs(dy) < 60) ? (dy > 0 ? 'ArrowDown' : 'ArrowUp') : dx > 0 ? 'ArrowRight' : 'ArrowLeft') : 'ArrowDown' }, text)
      if (s === 'here') return true; if (s === 'none') return false; await k.press(s); await wait(0.04)
    }
    return false
  }
  ok('the lobby is there', await until('g.ui.screen==="menu"', 20)); await wait(0.5)
  ok('Hold is the first choice', await g('g.ui.choice.mode==="hold"'))
  // the arrow keys reach the mode, Enter picks it
  ok('arrow keys reach Team Deathmatch', await go('Team Deathmatch'), await label()); await k.press('Enter'); ok('Enter picks it', await g('g.ui.choice.mode==="tdm"'))
  if (MODE === 'hold') { ok('and back to Hold', await go('Hold')); await k.press('Enter'); ok('Hold picked', await g('g.ui.choice.mode==="hold"')) }
  if (LIMIT) { ok(`score limit ${LIMIT}`, await go(LIMIT)); await k.press('Enter'); ok('is set', await g(`g.ui.choice.limits[g.ui.choice.mode].scoreLimit===${LIMIT}`)) }
  // a quick trackpad, so that this script can turn all the way round inside the window
  for (let i = 0; i < 40 && !(await label()).startsWith('Settings'); i++) await k.press('Tab'); await k.press('Enter'); await wait(0.1)
  for (let i = 0; i < 40 && await label() !== 'range'; i++) await k.press('Tab'); await k.press('End'); await wait(0.2); const fast = await g('g.settings.sensitivity'); ok('settings with the keyboard: a quick trackpad', fast > 3, fast)
  for (let i = 0; i < 40 && !/^Play/.test(await label()); i++) await k.press('Tab'); await k.press('Enter')
  ok('Enter on Play starts the countdown', await until('m.state==="countdown"', 5)); ok('the right mode', await g(`m.modeId==="${MODE}" && g.actors.list.length===16`), await g('m.mode + ", " + g.actors.list.length + " players, first to " + m.scoreLimit')); await wait(1.2); await snap('countdown')
  ok('the match begins', await until('m.state==="playing"', 8))

  // ---- eyes and hands. In the page: where to look and which keys; out here: press them for real
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3, me = g.player.actor, D = (window.D = { goal: null, path: null, i: 0, at: 0, stuck: 0, last: new V(), turnBack: 0, foe: null, since: 0, enemies: 0, log: {} }), eye = new V(), p = new V()
    for (const n of ['hold:taken', 'hold:lost', 'hold:contested', 'shipguns:ordered', 'shipguns:fired', 'match:medal', 'announce']) g.events.on(n, (d) => { if (n !== 'match:medal' || d.actor === me) (D.log[n] ??= []).push(d.text || d.medal || d.place?.id || 1) })
    D.go = (x, y, z) => { if (!D.goal || D.goal.distanceTo(p.set(x, y, z)) > 0.5) { D.goal = new V(x, y, z); D.path = null } }
    D.think = () => { // { yaw, pitch: how far to turn, keys }
      const now = g.time.now, keys = []; if (!me.alive) { D.path = null; return { dead: true, can: g.match.canRespawn } }
      eye.copy(me.position).y += me.eyeHeight ?? 1.6; let foe = null, bd = 48
      if (!D.peace) for (const a of g.actors.list) if (a.alive && a.team !== me.team && !(a.protectedUntil > now)) { const d = a.position.distanceTo(me.position); if (d < bd && (g.physics.lineClear(eye, p.set(a.position.x, a.position.y + 1.2, a.position.z), 'blocksSight'))) { bd = d; foe = a } }
      if (foe !== D.foe) { D.foe = foe; D.since = now } let yaw = me.yaw, pitch = me.pitch
      if (!D.path || now - D.at > 1.4) { D.at = now; D.path = D.goal && g.nav.findPath(me.position, D.goal); D.i = 0 }
      const near = D.goal ? Math.hypot(D.goal.x - me.position.x, D.goal.z - me.position.z) : 0, there = near < 0.9 && Math.abs(D.goal.y - me.position.y) < 1.3; let w = null
      if (D.path && !there) { while (D.i < D.path.length - 1 && Math.hypot(D.path[D.i].x - me.position.x, D.path[D.i].z - me.position.z) < 0.55) D.i++; w = D.i >= D.path.length - 1 && near < 2 ? D.goal : D.path[D.i] }
      if (w) { yaw = Math.atan2(-(w.x - me.position.x), -(w.z - me.position.z)); pitch = 0 }
      if (foe && now - D.since > 0.25) { yaw = Math.atan2(-(foe.position.x - eye.x), -(foe.position.z - eye.z)); pitch = Math.atan2(foe.position.y + 1.15 - eye.y, Math.hypot(foe.position.x - eye.x, foe.position.z - eye.z)); const off = Math.abs(Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw))); if (off < 0.05 && !g.weapons.current.reloading) keys.push('KeyF'); if (bd > 16) w = null; else keys.push(Math.sin(now * 2.6) > 0 ? 'KeyA' : 'KeyD') }
      const off = Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw))
      if (w && Math.abs(off) < 0.6) { keys.push('KeyW'); if (!foe && near > 6 && Math.abs(off) < 0.3) keys.push('ShiftLeft') }
      if (w && now - D.since > 0) { if (me.position.distanceTo(D.last) > 0.35) { D.last.copy(me.position); D.stuck = now } else if (now - D.stuck > 1.2) { keys.push(Math.floor(now) % 2 ? 'KeyA' : 'KeyD', 'Space'); if (now - D.stuck > 2.4) { D.path = null; D.stuck = now - 0.6 } } } else D.stuck = now
      return { yaw: off, pitch: pitch - me.pitch, keys, there, foe: !!foe, d: near }
    }
  })
  const held = new Set(); let mx = 640, my = 360; const per = 0.0021 * fast, W = await run(() => innerWidth), H = await run(() => innerHeight); mx = W / 2; my = H / 2; await page.mouse.move(mx, my)
  const hold = async (keys) => { for (const c of [...held]) if (!keys.includes(c)) { held.delete(c); await k.up(c) } for (const c of keys) if (!held.has(c)) { held.add(c); await k.down(c) } }
  const turn = async (yaw, pitch) => { // the finger may not leave the window, so it goes the other way round when it would
    let dx = -yaw / per; if (mx + dx < 8) dx += 6.2832 / per; else if (mx + dx > W - 8) dx -= 6.2832 / per; if (mx + dx < 1 || mx + dx > W - 1) dx = Math.max(8, Math.min(W - 8, mx + dx)) - mx
    const dy = Math.max(8, Math.min(H - 8, my - pitch / per)) - my; if (Math.abs(dx) < 0.6 && Math.abs(dy) < 0.6) return; mx += dx; my += dy; await page.mouse.move(mx, my)
  }
  const tap = async (c) => { await k.down(c); await wait(0.07); await k.up(c); await wait(0.07) }
  /** One look and one move. */
  const live = async () => { const t = await run(() => window.D.think()); if (t.dead) { await hold([]); if (t.can) await tap('KeyF'); await wait(0.1); return t } await turn(t.yaw * (t.foe ? 0.75 : 0.6), t.pitch * 0.6); await hold(t.keys); await wait(0.015); return t }
  const goal = (x, y, z) => run((v) => window.D.go(...v), [x, y, z])
  const way = { foe: 0, dead: 0 }; const walk = async (x, y, z, s) => { await goal(x, y, z); for (const t = Date.now(); Date.now() - t < s * 1000;) { const t1 = Date.now(), v = await live(); if (v.foe) way.foe += Date.now() - t1; if (v.dead) way.dead += Date.now() - t1; if (v.there) { await hold([]); return true } } await hold([]); return false }
  const order = async (x, z) => { // the console: X, move the target with the trackpad, F
    await tap('KeyX'); if (!await until('!!m.targeting && m.targeting.kind==="guns"', 2)) return false
    for (let i = 0; i < 60; i++) { const d = await run(([x, z]) => { const t = window.__game.match.targeting; return t && [x - t.x, z - t.z, t.x, t.z] }, [x, z]); if (!d) return false; if (Math.hypot(d[0], d[1]) < 1.2) break; const a = await run(() => { const t = window.__game.match.targeting; window.__t = [t.x, t.z]; return 1 }); const sx = Math.sign(d[0]) * Math.min(24, Math.abs(d[0]) * 4), sy = Math.sign(d[1]) * Math.min(24, Math.abs(d[1]) * 4); if (mx + sx < 5 || mx + sx > W - 5 || my + sy < 5 || my + sy > H - 5) break; mx += sx; my += sy; await page.mouse.move(mx, my); await wait(0.03) }
    await snap('target'); await tap('KeyF'); return until('m.guns.shells.length>0', 1.5)
  }
  const mineIs = (id) => `h.places.find(p=>p.id==="${id}").owner==="blue"`

  const PART = process.env.PART || 'take guns'
  if (MODE === 'hold' && !FULL) {
    if (PART.includes('take')) {
    // the way from the spawn to the warehouse, on foot. Only the walking counts here: nobody shoots at us and we do not stop to shoot (a fight on the way
    // cost the time in 4 of 9 runs). The fighting is tested by a whole match, FULL=1
    await run(() => { window.D.peace = true; window.__game.player.actor.protectedUntil = 1e9 })
    const first = await g('a.position.toArray()'), reached = await walk(-3, 0, 1, 25); const now = await g('a.position.toArray()'); ok('walks from the spawn into the warehouse with W and the trackpad', reached || await g('h.at(a.position)?.id==="warehouse"'), `${Math.hypot(now[0] - first[0], now[2] - first[2]).toFixed(0)} m, ${(way.foe / 1000).toFixed(1)} s with an enemy in sight, ${(way.dead / 1000).toFixed(1)} s dead`)
    }
    // from here on nobody disturbs: the rules themselves are tested in tools/hold/rules.mjs
    await run(() => { const g = window.__game; g.ai.update = () => {}; g.player.actor.protectedUntil = 1e9; for (const a of g.actors.list) if (a.isBot) { a.velocity.set(0, 0, 0); if (g.match.hold.at(a.position)) g.combat.damage(a, 999, {}) } }); if (PART.includes('take')) {
    await until('h.at(a.position)', 2); const free = await g('h.places[1].owner'); ok('the bar shows while standing in a place', await until('!!h.at(a.position)', 1) && (await wait(0.3), await seen('.take')) || free === 'blue', free || 'nobody has it')
    ok('the warehouse becomes ours', await until(mineIs('warehouse'), 24)); await wait(0.25); ok('the bauble at the top is ours', await run(() => document.querySelectorAll('.places .ball')[1].classList.contains('ours'))); ok('points and a medal for taking', await g('a.takes>0 && a.score>=100'), await g('a.score + " points"'))
    const p0 = await g('h.points.blue'); await wait(4.2); ok('a held place gives points', await g('h.points.blue') > p0, `${p0} to ${await g('h.points.blue')}`)
    }
    if (!PART.includes('guns')) { await hold([]); console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD'); return }
    // the ship's guns: put next to the console, everything else by key
    await run(() => { const g = window.__game, p = g.match.hold.places[0], c = g.match.guns.console; p.owner = 'blue'; p.level = 1; g.time.now += g.match.guns.wait + 0.1; g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(c.x, c.y, c.z + 0.5), yaw: 0 }); g.player.actor.protectedUntil = 1e9 })
    ok('the console says what X does', await until('m.guns.can(a)', 60) && await until('[...document.querySelectorAll(".ui .hint")].some(e=>e.offsetParent&&e.textContent.includes("guns"))', 3)); ok('X, trackpad and F order a salvo', await order(0, -22)); const n0 = Date.now(); ok('three shots', await until('D.log["shipguns:fired"]?.length===3', 6)); await snap('shot')
    ok('the shells come down after about three seconds and the guns load again', await until('m.guns.shells.length===0 && !m.guns.can(a)', 8), `${((Date.now() - n0) / 1000).toFixed(1)} s after the order`)
    // once more with keys alone
    await run(() => { const g = window.__game; g.time.now += g.match.guns.wait + 0.1 }); await until('m.guns.can(a)', 5); const at = '(()=>{const t=m.targeting,b=g.world.bounds,flip=b.max.z-b.min.z>(b.max.x-b.min.x)*1.15;return t?[...(flip?[t.z,-t.x]:[t.x,t.z]),a.position.x,a.position.z]:null})()' /* right and down on the map, which lies on its side when it is longer than wide (src/match/tactical.js) */
    await tap('KeyX'); await until('!!m.targeting', 2); const k0 = await g(at); await page.keyboard.down('KeyD'); await wait(0.6); await page.keyboard.up('KeyD'); const k1 = await g(at); await wait(0.2); const k2 = await g(at); await page.keyboard.down('ArrowUp'); await wait(0.5); await page.keyboard.up('ArrowUp'); const k3 = await g(at)
    ok('D moves the target to the right, and it stops with the key', k1[0] - k0[0] > 4 && Math.abs(k1[1] - k0[1]) < 0.1 && Math.abs(k2[0] - k1[0]) < 1.5, `${k0[0].toFixed(1)} to ${k2[0].toFixed(1)}`); ok('arrow up moves it up', k2[1] - k3[1] > 3, `${k2[1].toFixed(1)} to ${k3[1].toFixed(1)}`); ok('and the player stands still', Math.hypot(k3[2] - k0[2], k3[3] - k0[3]) < 0.05)
    await tap('KeyF'); ok('F fires where the keys put it', await until('m.guns.shells.length>0', 1.5)); const w0 = await g('a.position.toArray()'); await page.keyboard.down('KeyA'); await wait(0.5); await page.keyboard.up('KeyA'); const w1 = await g('a.position.toArray()'); ok('afterwards the keys walk again', Math.hypot(w1[0] - w0[0], w1[2] - w0[2]) > 0.3)
    // the end
    await run(() => { const g = window.__game; g.match.hold.points.blue = g.match.scoreLimit - 0.2 }); ok('the limit ends the match', await until('m.state==="ended"', 8))
  } else {
    // a whole match: go where the team needs somebody, fire the ship's guns when they are loaded
    const t0 = Date.now(), W3 = { warehouse: [-3, 0, 1], gate: [-2, 0, -32], ship: [0, 2.2, 27.2] }; let salvos = 0, shots = 0, next = 0, target = null, deaths = 0, was = true, frames = [], ends = null
    while (await g('m.state') === 'playing' && Date.now() - t0 < 16 * 60e3) {
      const s = await run(() => { const g = window.__game, m = g.match, a = g.player.actor, q = m.hold; return { alive: a.alive, fps: g.fps, x: a.position.x, z: a.position.z, y: a.position.y, places: q?.places.map((p) => ({ id: p.id, owner: p.owner, level: p.level, d: Math.hypot(p.center.x - a.position.x, p.center.z - a.position.z), in: q.at(a.position) === p })), guns: q && m.guns.can(a), foes: g.actors.list.filter((e) => e.alive && e.team !== a.team).map((e) => [e.position.x, e.position.z]), left: m.timeLeft, sc: [m.scores.blue, m.scores.red] } })
      frames.push(s.fps); if (was && !s.alive) deaths++; was = s.alive
      if (s.places) {
        if (Date.now() > next || !target) { // the nearest place that is not wholly ours; the ship when its guns are ready; else guard where we are
          next = Date.now() + 4000; const need = s.places.filter((p) => p.owner !== 'blue').sort((a, b) => a.d - b.d)[0], ship = s.places[0]
          target = s.guns && ship.owner === 'blue' ? 'console' : s.places.find((p) => p.in && p.owner !== 'blue')?.id || need?.id || 'ship'
        }
        if (target === 'console') { const c = await g('[m.guns.console.x,m.guns.console.y,m.guns.console.z+0.6]'); await goal(...c) } else await goal(...W3[target])
      } else { const f = s.foes.sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.z) - Math.hypot(b[0] - s.x, b[1] - s.z))[0]; if (f && Date.now() > next) { next = Date.now() + 2500; const c = await run(([x, z]) => { const n = window.__game.nav.nearest(new window.__game.THREE.Vector3(x, 0.2, z)); return n && n.p.toArray() }, f); if (c) await goal(...c) } }
      let v; for (let i = 0; i < 6; i++) { v = await live(); if (v.dead) break }
      if (target === 'console' && v.there && !v.foe) { const aim = await g('(()=>{const o=h.places.filter(p=>p.i&&p.owner==="red")[0];return o&&o.id==="gate"?[0,-26]:[-14,-12]})()'); if (await order(...aim)) { salvos++; if (salvos === 1) { await wait(1.4); await snap('shot') } } next = 0; target = null }
      for (const [at, name] of [[60, 'min1'], [180, 'min3']]) if (Date.now() - t0 > at * 1000 && shots < (at === 60 ? 1 : 2)) { shots++; await snap(name) }
    }
    await hold([]); frames.sort((a, b) => a - b)
    ok('the match came to its own end', await g('m.state==="ended"'), await g('`${m.scores.blue} to ${m.scores.red}, winner ${m.winner}, reason ${m.reason || m.endReason || ""}`')); console.log(`took ${((Date.now() - t0) / 60e3).toFixed(1)} min, frames a second median ${frames[frames.length >> 1]?.toFixed(0)}, you: ${await g('`${a.kills} kills, ${a.deaths} deaths, ${a.takes||0} places taken, ${a.guards||0} kills on guard, ${a.score} points`')}, salvos ordered ${salvos}, events ${JSON.stringify(await run(() => Object.fromEntries(Object.entries(window.D.log).map(([k, v]) => [k, v.length]))))}`)
  }
  await wait(1); await snap('result'); ok('the end sheet comes', await until('g.ui.screen==="end"', 12)); await wait(0.7); await snap('end')
  ok('it suits the mode', await run((h) => { const t = document.querySelector('.end').textContent; return h ? t.includes('Places taken') && document.querySelectorAll('.held .had').length === 3 : t.includes('Assists') }, MODE === 'hold')); ok('16 rows', await run(() => document.querySelectorAll('.end tbody tr, .end .tbl tr.r, .end .tbl tr:not(:first-child)').length >= 16))
  await k.press('Enter'); ok('Enter plays again', await until(`m.state==="countdown" && m.scores.blue===0 && m.modeId==="${MODE}"`, 5))
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
