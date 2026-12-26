// Pictures of every screen in scripted states, plus an overlap check.
//   node tools/shot.mjs --port 5222 --size 1600x900 --query "manual=1&intro=0" --script tools/ui/shots.mjs
//   ONLY=menu,play  only these pictures     V=1  list the boxes     FONT=Verdana  a computer without condensed fonts
//   WHITE=1  no world at all, only snow white behind the interface: the hardest case for contrast
const only = process.env.ONLY?.split(',')
export default async ({ page, run, step, set, shot: save }) => {
  page.on('console', (m) => { if (m.type() === 'error') console.log('ERROR IN PAGE', m.text()) })
  const { width: W, height: H } = page.viewport()
  const g = (expr) => run((e) => eval(`(()=>{const g=window.__game,m=g.match,a=g.player.actor;return ${e}})()`), expr)
  const shot = async (n) => { if (only && !only.includes(n)) return; await new Promise((r) => setTimeout(r, 350)); await save(`xmas/ui/${process.env.WHITE ? 'white-' : ''}${process.env.DIR || ''}${n}-${H}`) }
  // boxes of visible pieces must neither leave the screen nor touch each other
  const layout = async (name, sels) => {
    const r = await run((sels) => {
      const box = (s) => [...document.querySelectorAll('.ui ' + s)].map((e) => { const st = getComputedStyle(e); let b = e.getBoundingClientRect(); if (st.display === 'block' && !e.children.length && e.textContent) { const r = document.createRange(); r.selectNodeContents(e); b = r.getBoundingClientRect() } return { s, x: b.left, y: b.top, r: b.right, b: b.bottom, ok: b.width > 1 && b.height > 1 && st.visibility !== 'hidden' && +st.opacity > 0.02 } }).filter((b) => b.ok)
      const all = sels.flatMap(box), bad = []
      for (const a of all) if (a.x < -1 || a.y < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) bad.push(`${a.s} leaves the screen`)
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; if (a.s !== b.s && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1) bad.push(`${a.s} x ${b.s}`) }
      return { n: all.map((a) => a.s).join(' '), bad }
    }, sels)
    console.log(r.bad.length ? 'OVERLAP' : 'layout ok', `${name} ${W}x${H}`, r.bad.join(', '), process.env.V ? r.n : '')
  }
  if (process.env.FONT) await run((f) => document.querySelector('.ui').style.setProperty('--cond', f), process.env.FONT), await run(() => dispatchEvent(new Event('resize'))) // FONT=Verdana: a computer without condensed fonts
  if (process.env.WHITE) await run(() => { document.getElementById('game').style.visibility = 'hidden'; document.body.style.background = '#f4f8fe' })
  await page.mouse.move(5, 5); await run(() => { window.__game.intro.available = true }) // show the button for the film, also with a placeholder
  await step(1); await shot('menu'); await layout('menu', ['.brand', '.nav', '.go', '.film', '.panel'])
  for (const t of ['Class', 'Settings', 'Controls']) { await page.evaluate((t) => [...document.querySelectorAll('.nav button')].find((b) => b.textContent === t).click(), t); await shot('menu-' + t.toLowerCase()); await layout('menu ' + t, ['.brand', '.nav', '.go', '.panel']) }

  await g('(m.start({difficulty:"regular"}),0)'); await step(1.3); await shot('countdown'); await layout('countdown', ['.score', '.mini', '.count .mode', '.count .goal', '.vital', '.ammo'])
  await step(2); await run((at) => { window.__game.ai.update = () => {}; window.__game.params.god = true; window.STAND = at }, (process.env.AT || '26,14.6,1.5708').split(',').map(Number))
  await step(0.3); await shot('play')
  // the fullest HUD there can be
  await run(() => {
    const g = window.__game, P = g.player.actor, V = (x, y, z) => new g.THREE.Vector3(x, y, z)
    window.put = (a, d, side, crouch) => { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); a.position.set(P.position.x - s * d + c * side, 0, P.position.z - c * d - s * side); a.alive = true; a.health = 100; a.yaw = P.yaw + Math.PI; a.crouching = !!crouch }
    const [px, pz, yaw] = window.STAND; g.actors.spawn(P, { position: V(px, 0, pz), yaw }); P.protectedUntil = Infinity
    const R = g.actors.list.filter((a) => a.team === 'red'), B = g.actors.list.filter((a) => a.team === 'blue' && a.isBot)
    window.R = R; window.B = B
    B.forEach((b, i) => put(b, 7 + i * 2, -7 + i * 2.6))
    R.forEach((r, i) => put(r, 11 + i, 6 + i * 2.2))
    window.hit = (e, w = 'ar', part = 'torso', distance = 20, by = P) => { e.protectedUntil = 0; g.combat.damage(e, 500, { attacker: by, weaponId: w, part, distance, point: e.eye(), dir: V(0, 0, -1) }) }
    g.match.scores.blue = 37; g.match.scores.red = 41; g.match.timeLeft = 83
  })
  await step(1 / 60)
  await run(() => { const g = window.__game; hit(R[0], 'ar', 'head', 60); hit(R[1], 'sniper'); hit(B[4], 'shotgun', 'torso', 5, R[5]); hit(R[2], 'smg'); hit(R[3], 'pistol'); hit(R[4], 'airstrike') })
  await step(0.75)
  await run(() => {
    const g = window.__game, P = g.player.actor, V = (x, y, z) => new g.THREE.Vector3(x, y, z)
    g.match.uavUntil.red = g.time.now + 9; const w = g.weapons, cur = { id: 'ar', mag: 6, reserve: 96, reloading: false, spread: 0.035 }; Object.defineProperty(w, 'current', { get: () => cur, configurable: true }); window.cur = cur
    P.protectedUntil = 0; g.combat.damage(P, 1, { attacker: R[5], weaponId: 'ar', dir: V(-1, 0, 0.2) }); g.params.god = false; g.combat.damage(P, 71, { attacker: B[0], weaponId: 'ar', dir: V(0.3, 0, -1) }); g.params.god = true
    g.events.emit('grenade:throw', { actor: R[5], position: V(P.position.x + 3, 0.1, P.position.z - 4) })
    R[5].alive = true; put(R[5], 12, 0); g.events.emit('damage', { victim: R[5], attacker: P, amount: 30, killed: false, part: 'head', point: R[5].eye(), distance: 12, dir: V(0, 0, 1), weaponId: 'ar' })
  })
  await step(0.1); await shot('full')
  await layout('full HUD', ['.score', '.mini', '.radar', '.feed', '.call .plate', '.medal .badge', '.medal b', '.pts', '.hint', '.vital', '.streaks', '.ammo', '.hit', '.nade .pic'])
  // names of allies must stay clear of every panel, wherever the player looks
  const turns = await run((sels) => {
    const g = window.__game, P = g.player.actor, y0 = P.yaw, p0 = P.pitch, bad = new Set(); let seen = 0
    for (let i = 0; i < 40; i++) {
      P.yaw = y0 + ((i % 8) - 3.5) * 0.2; P.pitch = p0 + (Math.floor(i / 8) - 2) * 0.28; g.step(1 / 60)
      const names = [...document.querySelectorAll('.ui .np:not(.off) b')].map((e) => [e.textContent, e.getBoundingClientRect()]); seen += names.length
      for (const [n, a] of names) { if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.add(n + ' leaves the screen'); for (const s of sels) for (const e of document.querySelectorAll('.ui ' + s)) { const b = e.getBoundingClientRect(); if (b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.add(`${n} x ${s}`) } }
    }
    P.yaw = y0; P.pitch = p0; g.step(1 / 60); return { seen, bad: [...bad] }
  }, ['.score', '.mini', '.radar:not(.off)', '.feed .item', '.vital', '.ammo', '.streaks'])
  console.log(turns.bad.length || !turns.seen ? 'OVERLAP' : 'layout ok', `names in 40 directions ${W}x${H}`, `${turns.seen} names`, turns.bad.join(', '))
  await run(() => { const g = window.__game; cur.id = 'shotgun'; cur.mag = 0; cur.reserve = 14; cur.spread = 0.06; g.weapons.grenades = 0; put(R[0], 3, 8); g.player.actor.health = 100 }); await step(6); await shot('shotgun')
  await run(() => { const g = window.__game; g.match.uavUntil.red = 0; g.match.uavUntil.blue = g.time.now + 12 }); await step(0.2); await shot('uav')
  await set('scoreboard', true); await step(0.1); await shot('scoreboard'); await layout('scoreboard', ['.board', '.score', '.mini', '.radar', '.streaks', '.vital', '.ammo']); await set('scoreboard', false)
  await run(() => { window.__game.match.streaks[1].ready = true }); await set('streak2', true); await step(0.05); await set('streak2', false); await step(0.1); await run(() => { const t = window.__game.match.targeting; if (t) { t.x += 3; t.z += 1 } }); await shot('airstrike'); await layout('airstrike', ['.tac .head', '.tac .field', '.tac .keys', '.feed .item'])
  await set('ads', true); await step(0.05); await set('ads', false)
  await run(() => { const g = window.__game; g.params.god = false; const P = g.player.actor; P.protectedUntil = 0; R[2].alive = true; R[2].health = 42; put(R[2], 18, 3); R[2].health = 42; g.combat.damage(P, 500, { attacker: R[2], weaponId: 'sniper', part: 'head', distance: 18, dir: new g.THREE.Vector3(0, 0, 1) }) })
  await step(1.8); await shot('death'); await layout('death', ['.death', '.score', '.mini', '.feed', '.call .plate'])
  await step(3)
  await run(() => { document.exitPointerLock(); window.__game.events.emit('input:unlock') }); await step(0.1); await shot('pause'); await layout('pause', ['.brand', '.nav', '.go', '.quit', '.panel'])
  await run(() => { const g = window.__game; g.input.virtual = true; g.paused = false; g.events.emit('input:lock'); const w = g.match; g.match.stats.shots = 212; g.match.stats.hits = 61; g.match.timeLeft = 0.01; g.match.scores.blue = 48 })
  await step(1.2); await shot('end-word'); await step(4); await shot('end'); await layout('end', ['.end .word', '.end .why', '.end .tables', '.own', '.btns'])
}
