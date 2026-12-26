// What a bullet meets, checked in the real game with the real guns: materials, stairs, every pane, a new match, bots. Prints PASS and FAIL, takes about half a minute.
//   node tools/shot.mjs --port 5228 --query "auto=1&manual=1&bots=6&god=1&seed=7" --size 640x400 --script tools/bullets/test.mjs
// A line of the table: name, from, to (the chest of somebody who stands there), then what must come through: 'all' = nearly everything of every gun,
// 'none' = nothing of any gun, or { gun: [least, most] } as a share of the damage in the open. A new material on the map: add a line.
const NONE = [0, 0], GUNS = ['shotgun', 'pistol', 'smg', 'revolver', 'ar', 'lmg', 'dmr', 'sniper'] // from the weakest to the strongest
const THINGS = [
  ['open air', [-10, 1.5, -18], [-4, 1.5, -18], 'all'],
  ['window', [-16, 4.4, -1.8], [-10, 4.4, -1.8], 'all'],
  ['warehouse wall, sheet metal', [-16, 2, -6], [-12, 2, -6], { shotgun: NONE, pistol: NONE, smg: [0.25, 0.55], ar: [0.55, 0.8], sniper: [0.8, 0.95] }],
  ['warehouse wall, concrete foot', [-16, 0.5, -6], [-12, 0.5, -6], 'none'],
  ['warehouse floor, planks', [0, 1, -6.3], [0, 5, -6.3], { shotgun: [0.2, 0.6], pistol: [0.3, 0.7], ar: [0.7, 0.95], sniper: [0.8, 0.95] }],
  ['open container, one side', [-21.5, 1.2, -25], [-21.5, 1.2, -21.4], { shotgun: NONE, pistol: NONE, ar: [0.4, 0.75], sniper: [0.7, 0.95] }],
  ['open container, both sides', [-21.5, 1.2, -25], [-21.5, 1.2, -18], { shotgun: NONE, pistol: NONE, ar: [0.15, 0.5], sniper: [0.5, 0.8] }],
  ['closed container', [-30, 1.2, -5], [-20, 1.2, -5], 'none'],
  ['goods wagon, wall', [28, 2.2, -33], [28, 2.2, -28.4], { pistol: NONE, ar: [0.4, 0.75], sniper: [0.7, 0.95] }],
  ['goods wagon, under it', [28.3, 0.55, -33], [28.3, 0.55, -24], 'all'],
  ['watch tower, breastwork of planks', [20.2, 5.7, -40], [20.2, 5.7, -31.35], { pistol: [0.3, 0.7], ar: [0.65, 0.95] }],
  ['harbour office, wall', [-30, 1.6, -8], [-36, 1.6, -8], 'none'],
  ['harbour office, drawers of a desk', [-37.0, 0.5, -9.2], [-37.0, 0.5, -7.5], { pistol: NONE, ar: [0.2, 0.65] }],
  ['ship, hull', [22, 1, 18], [22, 1, 24], 'none'],
  ['ship, bulwark', [22, 2.7, 18], [22, 2.7, 24], { shotgun: NONE, pistol: NONE, smg: NONE, ar: NONE, sniper: [0.2, 0.7] }],
  ['ship, wall of the deckhouse', [15, 3.5, 27.0], [10, 3.5, 27.0], { pistol: NONE, ar: [0.15, 0.6], sniper: [0.5, 0.9] }],
  ['small fir, past the trunk', [-1.0, 1.2, 2], [-1.0, 1.2, 7], 'all'],
  ['pipe stack, crosswise', [16, 0.4, -3.6], [22, 0.4, -3.6], 'none'],
  ['market stall, lengthwise', [26, 0.6, 0.7], [32, 0.6, 0.7], { pistol: NONE, ar: NONE, sniper: [0.3, 0.8] }],
]
// foot and head of open stairs, and how wide; 'grating': steps that let everything through
const STAIRS = [['warehouse, west', [-11.8, 0, 0.6], [-11.8, 3.3, -4.72], 1.86], ['warehouse, south', [-3.4, 0, 6.93], [2.03, 3.3, 6.93], 1.8], ['warehouse, outside', [18.4, 0, -9.05], [13.05, 3.3, -9.05], 1.5], ['office, ground floor', [-38.45, 0, -0.3], [-38.45, 3.1, -5.2], 1.65], ['office, upper floor', [-34.55, 3.1, -7.9], [-34.55, 6.2, -3.0], 1.65], ['tank farm', [41, 0, 0.7], [41, 6.2, -9.0], 1.5, 'grating'], ['ship, west', [-16.4, 2.2, 28.85], [-12.1, 4.9, 28.85], 1.7], ['ship, east', [16.4, 2.2, 28.85], [12.1, 4.9, 28.85], 1.7]]

export default async ({ run, step }) => {
  const t0 = Date.now(), say = (l) => { for (const s of l) { console.log(s); if (s.startsWith('FAIL')) process.exitCode = 1 } }
  await step(0.3)
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3, T = window.__T = { out: [], heard: {} }
    T.ok = (n, v, extra = '') => T.out.push(`${v ? 'PASS' : 'FAIL'} ${n}${extra === '' ? '' : '  ' + extra}`); T.take = () => T.out.splice(0)
    T.think = g.ai.update; g.ai.update = () => {}; T.match = g.match.update; g.match.update = () => {}; g.match.scoreLimit = 1e9
    for (const n of ['shot', 'impact', 'impact:out', 'glass:break', 'glass:mend', 'damage', 'grenade:bounce']) { T.heard[n] = []; g.events.on(n, (e) => T.heard[n].push(e)) }
    T.quiet = () => { for (const k in T.heard) T.heard[k].length = 0 }
    T.me = g.player.actor; T.foe = g.actors.list.find((a) => a.isBot && a.team !== T.me.team); T.friend = g.actors.list.find((a) => a.isBot && a.team === T.me.team)
    T.away = () => { for (const a of g.actors.list) if (a !== T.me) { a.alive = false; a.position.set(0, -60, 0) } }
    /** Somebody whose chest is at p. */
    T.put = (a, p, h = 1.2) => { a.alive = true; a.health = a.maxHealth = 1e6; a.protectedUntil = 0; a.crouching = false; a.position.copy(p).setY(p.y - h); a.velocity.set(0, 0, 0) }
    /** One shot from a to b by gun; the share of the damage in the open that arrives. */
    T.shoot = (gun, a, b) => { const o = new V(...a), to = new V(...b), d = to.clone().sub(o).normalize(), hit = () => { T.quiet(); g.combat.fire({ shooter: T.me, weaponId: gun, origin: o, dirs: [d], muzzle: o.clone() }); const e = T.heard.damage.find((e) => e.victim === T.foe); return e ? e.amount : 0 }
      T.put(T.foe, to); const got = hit(), hits = T.heard.damage.length; const seen = { tr: T.heard.shot[0]?.traces, n: T.heard.shot.length, out: T.heard['impact:out'].length, glass: T.heard['glass:break'].length, hits }
      T.away(); const far = o.distanceTo(to), up = new V(0, 70, 0), w = g.physics.raycast(up, d, far, 'blocksBullets'); if (w) throw new Error('the sky is not empty'); T.put(T.foe, up.clone().addScaledVector(d, far)); o.copy(up); const open = hit(); T.away()
      return { share: open ? got / open : 0, ...seen } }
    T.guns = Object.values(g.WEAPONS || {}); T.away()
  })

  // ---- materials, with real shots at somebody behind them
  say(await run(([things, guns]) => {
    const g = window.__game, T = window.__T
    for (const [name, a, b, want] of things) {
      const line = [], bad = []; let last = 0
      for (const gun of guns) {
        g.combat.mendGlass(); const r = T.shoot(gun, a, b), [lo, hi] = want === 'all' ? [0.9, 1] : want === 'none' ? [0, 0] : want[gun] || [0, 0.96]
        line.push(`${gun} ${Math.round(r.share * 100)}`)
        if (r.share < lo - 1e-6 || r.share > hi + 1e-6) bad.push(`${gun} ${r.share.toFixed(2)} not in ${lo}-${hi}`)
        if (r.n !== 1 || r.tr.length !== 1) bad.push(`${gun}: ${r.n} shots, ${r.tr?.length} traces`)
        if (r.share + 1e-6 < last) bad.push(`${gun} is weaker than the gun before it`); last = Math.max(last, r.share)
        if (r.share && Math.abs(r.tr[0].distance - Math.hypot(...a.map((v, i) => v - b[i]))) > 1.3) bad.push(`${gun}: the trace ends ${r.tr[0].distance.toFixed(1)} m away`)
      }
      T.ok(name, !bad.length, bad.join('; ') || line.join(', ') + ' %')
    }
    return T.take()
  }, [THINGS, GUNS]))

  // ---- the rules of the contract, for every box on the map
  say(await run(() => {
    const g = window.__game, V = g.THREE.Vector3, T = window.__T, ph = g.physics, bad = [], far = ['sniper'], real = { cover: 0, thin: 0 }
    for (const c of ph.colliders) for (const p of c.parts || [c]) {
      if (!p.blocksBullets) continue
      if ((p.surface === 'concrete' || p.surface === 'dirt' || p.surface === 'sandbag') && !p.stops && p.thin > 0.15 && !(p.per > 20)) bad.push(`${p.surface} at ${p.center.toArray().map((v) => v.toFixed(1))}`)
      if (p.surface === 'metal' && !p.stops && !(p.center.z < -60 && Math.abs(Math.abs(p.center.x) - 22.9) < 0.1) /* the tractor and the hay wagon in the village are no closed boxes */ && p.half.x > 1 && p.half.z > 1 && p.half.y > 1) bad.push(`big metal box at ${p.center.toArray().map((v) => v.toFixed(1))}`)
      if (c.half.y > 0.45 && c.blocksMove) p.holds ? real.cover++ : real.thin++
    }
    T.ok('concrete, earth and big closed steel boxes stop everything', !bad.length, bad.slice(0, 5).join(' | '))
    T.ok('there is still plenty of real cover', real.cover > real.thin, `${real.cover} boxes hold an assault rifle, ${real.thin} do not`)
    // the shotgun: one trace for each pellet, whatever is in the way
    const o = new V(-16, 4.4, -1.8), dirs = []; for (let i = 0; i < 9; i++) dirs.push(new V(1, (i % 3 - 1) * 0.04, (Math.floor(i / 3) - 1) * 0.04).normalize())
    T.quiet(); g.combat.fire({ shooter: T.me, weaponId: 'shotgun', origin: o, dirs, muzzle: o.clone() }); const tr = T.heard.shot[0].traces
    T.ok('one trace for each pellet, with a direction and an end', T.heard.shot.length === 1 && tr.length === 9 && tr.every((t) => t.end && t.dir && t.distance > 0 && (t.normal || t.actor || t.distance > 200)), `${tr.length}`)
    const near = T.shoot('ar', [-16, 2, -6], [-12, 2, -6]); T.ok('a hole on the way in and one on the way out', near.out === 1, `${near.out}`)
    return T.take()
  }))

  // ---- stairs: a gap is a gap, for bullets and for looks, and people walk on the same ramp as ever
  say(await run((all) => {
    const g = window.__game, V = g.THREE.Vector3, T = window.__T, ph = g.physics, o = new V(), d = new V(), p = new V()
    for (const [name, lo, hi, w, kind] of all) {
      const run = new V(hi[0] - lo[0], 0, hi[2] - lo[2]), len = run.length(); run.normalize(); let gap = 0, tread = 0, differ = 0, blocked = 0, steep = 0, ground = 0, n = 0; const cost = []
      for (let i = 0; i < 400; i++) { // from below and behind, 14 to 50 degrees upwards. Level, straight into the edge of a step, it would be 30 cm of steel
        const t = 0.3 + 0.6 * (i / 400), y = lo[1] + (hi[1] - lo[1]) * t - 0.02, off = ((i * 7) % 11 / 10 - 0.5) * (w - 0.5)
        p.set(lo[0], y, lo[2]).addScaledVector(run, len * t); p.x += run.z * off; p.z += run.x * off; d.copy(run).negate(); d.y = 0.25 + (i * 13) % 17 / 16 * 0.95; d.normalize(); o.copy(p).addScaledVector(d, -0.55)
        const b = ph.bullet(o, d, 1.1, 22), see = ph.lineClear(o, p.copy(o).addScaledVector(d, 1.1), 'blocksSight'); n++
        if (b.box) { blocked++; if (d.y > 0.74) steep++ } else if (b.n) { tread++; cost.push(b.keep) } else gap++
        if (see !== (!b.n && !b.box)) differ++
      }
      for (let i = 1; i < 20; i++) { const t = i / 20, q = ph.groundAt(lo[0] + (hi[0] - lo[0]) * t, lo[2] + (hi[2] - lo[2]) * t, lo[1] + (hi[1] - lo[1]) * t + 0.6, 1.5); if (!q || Math.abs(q.y - lo[1] - (hi[1] - lo[1]) * t) > 0.12) ground++ }
      if (kind) T.ok(`stairs ${name}: steps of grating let everything through`, gap === n, `${gap} of ${n} free`)
      else T.ok(`stairs ${name}: gaps are open, steps are thin steel`, gap > n * 0.3 && tread > n * 0.1 && !steep, `from below: ${Math.round(gap / n * 100)} % free, ${Math.round(tread / n * 100)} % through a step with ${Math.round(Math.min(...cost) * 100)}-${Math.round(Math.max(...cost) * 100)} % left, ${Math.round(blocked / n * 100)} % too flat into a step, ${steep} stopped by a step from below`)
      if (!kind) { // level, straight into the edge of a step: an assault rifle goes on with less, an SMG does not
        let hit = 0, held = 0, smg = 0; const left = []
        for (let i = 0; i < 400; i++) {
          const t = 0.3 + 0.6 * (i / 400), off = ((i * 7) % 11 / 10 - 0.5) * (w - 0.5); p.set(lo[0], lo[1] + (hi[1] - lo[1]) * t - 0.02, lo[2]).addScaledVector(run, len * t); p.x += run.z * off; p.z += run.x * off; d.copy(run).negate(); o.copy(p).addScaledVector(d, -0.55)
          let b = ph.bullet(o, d, 1.1, 22); if (b.box) { hit++; held++ } else if (b.n) { hit++; left.push(b.keep) } b = ph.bullet(o, d, 1.1, 10); if (b.box) smg++
        }
        T.ok(`stairs ${name}: a level shot into the edge of a step goes through with a rifle, not with an SMG`, hit > 20 && held <= hit * 0.05 && smg >= hit * 0.95 && Math.min(...left) > 0.3, `${hit} of 400 meet an edge, ${held} stop, ${smg} stop from an SMG, least ${Math.round(Math.min(...left) * 100)} % left`)
      }
      T.ok(`stairs ${name}: one sees exactly where one can shoot, and the ramp carries as before`, !differ && !ground, `${differ} looks differ, ${ground} places without ground`)
    }
    // the wish itself: from the floor under the stairs, somebody on them
    const s = T.shoot('ar', [-11.4, 1.62, -6.4], [-11.8, 2.64, -1.53]); T.ok('from under the warehouse stairs somebody on them is hit through the gap', s.share > 0.99, `${Math.round(s.share * 100)} %`)
    return T.take()
  }, STAIRS))

  // ---- glass: each pane by a bullet, then a blast, a grenade in flight, the knife; a new match mends all
  say(await run(() => {
    const g = window.__game, V = g.THREE.Vector3, T = window.__T, { combat: C, physics: ph } = g, panes = C.panes, o = new V(), n = new V(), bad = [], count = () => panes.filter((p) => p.broken).length
    C.mendGlass(); let worst = 1
    for (const [i, p] of panes.entries()) {
      const flat = p.half.y < 0.05 && p.half.x > 0.1 && p.half.z > 0.1; n.set(...(flat ? [0, 1, 0] : p.half.x < p.half.z ? [1, 0, 0] : [0, 0, 1])).applyQuaternion(p.quat)
      const before = count(), a = p.center.clone().addScaledVector(n, 0.8).toArray(), b = p.center.clone().addScaledVector(n, -0.9).toArray(), r = T.shoot('pistol', a, b), again = T.shoot('pistol', a, b)
      if (r.glass !== 1 || !p.broken || count() !== before + 1) bad.push(`${i}: ${r.glass} breaks, ${count() - before} more broken`); if (again.glass) bad.push(`${i} broke twice`)
      if (r.share < 0.9 || again.share < 0.999) bad.push(`${i}: ${r.share.toFixed(2)} then ${again.share.toFixed(2)}`); worst = Math.min(worst, r.share)
    }
    T.ok(`each of the ${panes.length} panes breaks at the first bullet, alone and once`, !bad.length, bad.slice(0, 5).join(' | ') || `a pistol bullet keeps at least ${Math.round(worst * 100)} %, and everything through the hole`)
    const win = panes.find((p) => p.center.y < 6 && p.half.x < 0.05), roof = panes.find((p) => p.center.y > 6), top = (p) => ph.raycast(new V(p.center.x, p.center.y + 1, p.center.z), new V(0, -1, 0), 1.5, 'blocksMove')?.collider === p.owner
    T.ok('a broken window still stops people, a broken roof light carries nobody', win.owner.blocksMove && !roof.owner.blocksMove && !top(roof))
    T.quiet(); g.events.emit('match:state', { state: 'countdown' }); T.ok('a new match mends every pane', count() === 0 && T.heard['glass:mend'].length === 1 && roof.owner.blocksMove && top(roof) && !ph.lineClear(win.center.clone().add(new V(0.5, 0, 0)), win.center.clone().add(new V(-0.5, 0, 0)), 'blocksBullets') === true, `${count()} broken`)
    // a blast indoors: the panes near it, not those far off
    C.explode({ position: new V(-8.6, 3.4, 6.6), attacker: T.me, weaponId: 'frag' }); const near = count(), east = panes.filter((p) => p.center.x > 12 && p.broken).length; T.ok('a grenade going off breaks the windows around it and not those far away', near > 5 && near < panes.length && !east, `${near} of ${panes.length}`)
    C.mendGlass(); C.explode({ position: new V(-20, 0, -44), attacker: T.me, weaponId: 'frag' }); T.ok('a blast in the wood breaks nothing', count() === 0)
    return T.take()
  }))
  // a grenade really thrown at a window, and the knife really used on one
  await run(() => { const g = window.__game, T = window.__T, V = g.THREE.Vector3; g.combat.mendGlass(); T.quiet(); const w = T.win = g.combat.panes.filter((p) => p.half.x < 0.05 && p.center.x < 0).sort((a, b) => Math.abs(a.center.z + 1.8) - Math.abs(b.center.z + 1.8))[0]; T.nade = g.weapons.throwGrenade({ owner: T.me, origin: new V(w.center.x + 3, w.center.y - 0.15, w.center.z), velocity: new V(-14, 1.2, 0), fuse: 3 }) })
  await step(0.6)
  say(await run(() => {
    const g = window.__game, T = window.__T, V = g.THREE.Vector3, x = T.nade.position.x
    T.ok('a thrown grenade breaks the window', T.heard['glass:break'].some((e) => e.weaponId === 'frag'), `${T.heard['glass:break'].length} panes`); T.ok('and flies on through it', x < T.win.center.x - 1, `it is ${(T.win.center.x - x).toFixed(1)} m behind the window`)
    g.weapons.clearGrenades?.(); T.nade.fuse = 99
    return T.take()
  }))
  await run(() => { const g = window.__game, T = window.__T, V = g.THREE.Vector3, w = T.win; T.nade.fuse = 0.01; T.nade.position.set(0, -40, 0); T.away(); const k = g.combat.panes.filter((p) => p.half.x < 0.05 && p.center.x > 12 && p.center.y < 5).sort((a, b) => Math.abs(a.center.z + 4) - Math.abs(b.center.z + 4))[0]; g.actors.spawn(T.me, { position: new V(k.center.x - 0.8, 3.3, k.center.z), yaw: -Math.PI / 2 }); T.me.pitch = Math.atan2(k.center.y - 4.92, 0.8) })
  await step(1.6); await run(() => { window.__game.combat.mendGlass(); window.__T.quiet(); window.__game.input.set('melee', true) }); await step(0.05); await run(() => window.__game.input.set('melee', false)); await step(0.6)
  say(await run(() => { const g = window.__game, T = window.__T; T.ok('the knife breaks the window in front of you', T.heard['glass:break'].some((e) => e.weaponId === 'knife'), `${T.heard['glass:break'].length} panes, standing at ${T.me.position.toArray().map((v) => v.toFixed(1))}`); return T.take() }))

  // ---- bots, thinking for themselves
  // Somebody in the open walks behind something thin and on. The bot saw them; where does it shoot then? walk: from here to there, unseen after the first steps.
  const scene = (walks, gun, tries) => run(([walks, gun, tries]) => {
    const g = window.__game, T = window.__T, V = g.THREE.Vector3, ph = g.physics, res = { tries: 0, before: 0, on: 0, shots: 0, late: 0, real: 0, last: 0, never: 0, waits: 0 }, B = T.foe, A = T.friend, E = new V(), p = new V(), seen = new V()
    const at = (q, v) => { A.alive = true; A.health = A.maxHealth = 1e6; A.protectedUntil = 0; A.position.copy(q); A.velocity.copy(v); A.spawnedAt = -99; A.lastShotAt = -99 }, still = new V()
    const start = (bot, look) => { g.combat.mendGlass(); T.away(); g.actors.spawn(B, { position: bot.clone(), yaw: Math.atan2(bot.x - look.x, bot.z - look.z), weaponId: gun }); B.protectedUntil = 0; T.quiet(); g.ai.update = T.think }
    const hold = (bot) => { B.position.copy(bot); B.velocity.set(0, 0, 0); B.health = B.maxHealth }
    const visible = () => { B.eye(E); const x = A.position, dx = x.x - E.x, dz = x.z - E.z, k = 0.2 / Math.hypot(dx, dz); return [[0, 1.63, 0], [0, 1.18, 0], [-dz * k, 1.18, dx * k], [dz * k, 1.18, -dx * k]].some(([a, h, c]) => ph.lineClear(E, p.set(x.x + a, x.y + h, x.z + c), 'blocksSight')) }
    for (const [b0, m0, h0] of walks) for (let k = 0; k < tries; k++) {
      const bot = new V(...b0), from = new V(...m0), way = new V(...h0).sub(from), len = way.length(), go = way.clone().divideScalar(len).multiplyScalar(4.5), pos = from.clone(); res.tries++
      start(bot, from); for (let i = 0; i < 110; i++) { hold(bot); at(from, still); g.step(1 / 60, 1 / 60) }
      if (T.heard.shot.some((e) => e.shooter === B)) res.before++
      let gone = 0, fired = 0, away = false
      for (let i = 0; i < 200; i++) {
        hold(bot); if (!away) pos.addScaledVector(go, 1 / 60); at(pos, away ? still : go)
        if (visible()) { seen.copy(pos); gone = g.time.now } else if (!away && gone && g.time.now - gone > 0.06) { // out of sight: now they are somewhere the bot can not guess, 5 m further on or higher up
          away = true; for (const [m, h] of [[5, 0], [6, 0], [4, 0], [0, 4], [0, 6]]) { at(p.copy(seen).addScaledVector(go, m / 4.5).setY(seen.y + h).clone(), still); if (!visible()) { pos.copy(A.position); break } } at(pos, still) } const n = T.heard.shot.length; g.step(1 / 60, 1 / 60)
        for (const e of T.heard.shot.slice(n)) if (e.shooter === B && g.time.now - gone > 0.1) {
          fired++; res.shots++; const t = g.time.now - gone, d = e.traces[0].dir, real = pos.clone().setY(pos.y + 1.1).sub(e.origin).normalize(), last = seen.clone().setY(seen.y + 1.1).sub(e.origin).normalize()
          res.last = Math.max(res.last, t); if (t > 1.2) res.late++; if (d.angleTo(real) < d.angleTo(last)) res.real++ } }
      if (fired) res.on++; g.ai.update = () => {}
    }
    // and somebody who was behind the thin wall all along, whom the bot has neither seen nor heard
    for (const [b0, , h0] of walks) { const bot = new V(...b0), h = new V(...h0); start(bot, h); for (let i = 0; i < 180; i++) { hold(bot); at(h, still); g.step(1 / 60, 1 / 60) } res.waits++; if (T.heard.shot.some((e) => e.shooter === B)) res.never++; g.ai.update = () => {} }
    T.away(); return res
  }, [walks, gun, tries])
  const r = await scene([[[-10.2, 0, 1.4], [-17.4, 0, 10.2], [-15.1, 0, 12.1]], [[10.6, 0, -15.4], [13.8, 0, -7.4], [11, 0, -6.3]], [[-11, 0, -9], [-18.2, 0, -7.4], [-17.5, 0, -4.5]]], 'lmg', 6), P = (v, n, x) => `${v ? 'PASS' : 'FAIL'} ${n}  ${x}`
  say([P(r.before > r.tries * 0.6, 'a bot shoots at somebody it sees', `${r.before} of ${r.tries} times`), P(r.on > 0, 'it may fire on through thin cover where it last saw them', `${r.on} of ${r.tries} times, ${r.shots} shots, the last one after ${r.last.toFixed(2)} s`),
    P(r.real === 0, 'and never where they went unseen', `${r.real} shots`), P(r.late === 0, 'and stops within about a second', `${r.late} later shots`), P(r.never === 0, 'a bot never shoots through a thin wall at somebody it has not seen or heard', `${r.never} of ${r.waits} times`)])
  say(await run(() => {
    // bots see through stairs as well as a person does, and hear a window
    const g = window.__game, T = window.__T, V = g.THREE.Vector3, B = T.foe, A = T.friend; g.combat.mendGlass(); T.away()
    g.actors.spawn(B, { position: new V(-11.4, 0, -6.4), yaw: Math.PI, weaponId: 'ar' }); B.protectedUntil = 0; g.ai.update = T.think; let shots = 0, hurt = 0; T.quiet()
    for (let i = 0; i < 240; i++) { B.position.set(-11.4, 0, -6.4); B.velocity.set(0, 0, 0); A.alive = true; A.health = A.maxHealth = 1e6; A.protectedUntil = 0; A.spawnedAt = -99; A.position.set(-11.8, 1.44, -1.53); A.velocity.set(0, 0, 0); g.step(1 / 60, 1 / 60) }
    shots = T.heard.shot.filter((e) => e.shooter === B).length; hurt = T.heard.damage.filter((e) => e.victim === A && e.attacker === B).length
    T.ok('a bot under the stairs sees and hits somebody on them', shots > 2 && hurt > 0, `${shots} shots, ${hurt} hits in 4 s`); g.ai.update = () => {}; T.away(); g.combat.mendGlass()
    const s = g.fx.stats(); T.ok('the effects stay within their pools', s.decals <= 300 && /* 280 bullet marks and 20 scorches */ s.shards <= 340, JSON.stringify({ decals: s.decals, shards: s.shards }))
    return T.take()
  }))
  // ---- a real pause leaves the holes, a real new match mends them, in both modes
  const holes = () => run(() => window.__game.combat.panes.filter((p) => p.broken).length), smash = () => run(() => { const g = window.__game; g.combat.breakGlass(new g.THREE.Vector3(-8.6, 3.6, 6.6), 6) })
  await run(() => { const g = window.__game; g.match.update = window.__T.match; g.match.scoreLimit = 1e9 })
  for (const mode of ['tdm', 'hold']) {
    await run((mode) => window.__game.match.start({ mode }), mode); await step(5); const playing = await run(() => window.__game.match.state); await smash(); const a = await holes()
    await run(() => window.__game.ui.pause()); await step(0.3); const paused = await run(() => window.__game.paused); await run(() => [...document.querySelectorAll('button')].find((b) => /resume/i.test(b.textContent) && b.offsetParent)?.click()); await step(0.6)
    const on = await run(() => !window.__game.paused), b = await holes(); await step(1); const c = await holes()
    say([`${playing === 'playing' && a > 0 && paused && on && b >= a && c >= a ? 'PASS' : 'FAIL'} ${mode}: pause and resume leave the windows broken  ${a} before, ${b} after${paused ? '' : ', it never paused'}${on ? '' : ', it never went on'}, ${playing}`])
    await run((mode) => window.__game.match.start({ mode }), mode); await step(0.1); const d = await holes(); say([`${d === 0 ? 'PASS' : 'FAIL'} ${mode}: a new match starts with whole windows  ${d} broken`])
  }
  console.log(`tools/bullets/test.mjs took ${((Date.now() - t0) / 1000).toFixed(0)} s`)
}
