// The autopilot plays a real match while both kinds are about (the nutcrackers are called after a few seconds), and pictures are taken from the player's eyes at
// the moments that count: they are announced, one is seen far away, near, firing, it kills somebody, it falls; a scope glints, a scout is seen.
//   node tools/shot.mjs --port 5227 --query "auto=1&manual=1&seed=7" --script tools/kinds/play.mjs       SEC=100 seconds of play, NAME=nut the start of the picture names, HUNT=1 looks for nobody but the nutcracker (with god=1)
export default async ({ run, step, shot }) => {
  const name = process.env.NAME || 'eyes', sec = Number(process.env.SEC || 100); await step(0.5)
  await run(async (hunt) => {
    const g = window.__game, T = g.THREE, V = T.Vector3, a = g.player.actor, i = g.input, e = new V(), t = new V(), errs = (window.__errs = []), ce = console.error; console.error = (...m) => { errs.push(m.map(String).join(' ').slice(0, 300)); ce(...m) }
    if (!g.match.kinds) { const { createKinds } = await import('/src/match/kinds.js'); g.match.kinds = createKinds(g, g.match) }
    g.match.start({ scoreLimit: 1e9 }); g.match.kinds.call(); const key = (n, on) => i.set(n, !!on), log = (window.__log = { deaths: {}, kills: {}, due: null, dueAt: 0, done: {}, crank: 0 })
    const want = (n, wait = 0) => { if (!log.done[n] && !log.due) { log.done[n] = true; log.due = n; log.dueAt = g.time.now + wait } }; window.__want = want
    g.events.on('nutcracker:come', () => { log.come = +g.time.now.toFixed(1); want('announced', 0.7) })
    g.events.on('kill', ({ victim, attacker, weaponId }) => { if (victim === a) log.deaths[attacker?.kind || weaponId] = (log.deaths[attacker?.kind || weaponId] || 0) + 1; if (attacker === a) log.kills[victim.kind || 'soldier'] = (log.kills[victim.kind || 'soldier'] || 0) + 1; if (weaponId === 'crank') { log.crank++; want('feed', 0.3) } if (victim.kind === 'nutcracker' && victim.position.distanceTo(a.position) < 30) want('falls', 0.45) })
    const F = new T.Frustum(), M = new T.Matrix4(), ball = new T.Sphere(new V(), 0.5); let path = null, k = 0, think = 0, target = null, react = 0, stuck = 0; const last = new V()
    const sight = (o) => { g.camera.updateMatrixWorld(); F.setFromProjectionMatrix(M.multiplyMatrices(g.camera.projectionMatrix, M.copy(g.camera.matrixWorld).invert())); o.eye(ball.center); return F.intersectsSphere(ball) && g.physics.lineClear(a.eye(e), o.eye(t)) ? o.position.distanceTo(a.position) : 0 }
    window.__pilot = (dt) => {
      if (log.due && g.time.now >= log.dueAt) return true
      if (!a.alive) { path = target = null; for (const n of ['fire', 'ads', 'forward', 'sprint']) key(n, 0); return false }
      const big = g.actors.list.filter((o) => o.kind === 'nutcracker' && o.alive), foe = big.find((o) => o.team !== a.team)
      think -= dt; if (think <= 0) { think = 0.15; const was = target; target = null; let bd = 60; a.eye(e)
        for (const o of g.actors.enemiesOf(a)) if (o.alive && (!hunt || o.kind === 'nutcracker')) { const d = o.position.distanceTo(a.position) * (o.kind === 'nutcracker' ? 0.6 : 1); if (d < bd && g.physics.lineClear(e, o.eye(t))) { bd = d; target = o } }
        if (target !== was) react = 0.28
        for (const o of big) { const d = sight(o); if (d) { const w = o.team === a.team ? 'mate' : 'foe'; if (d > 24) want(w + '-far'); else if (d > 12) want(w + '-mid'); else if (d > 3) want(w + '-near'); if (o.spin >= 1 && g.time.now - o.lastShotAt < 0.1) want(w + '-fires') } }
        for (const o of g.actors.enemiesOf(a)) if (o.alive && o.kind === 'scout') { const d = sight(o); if (d && o.glint > 0.8) { want('glint'); log.who ??= o } else if (d && d < 25) { want('scout'); log.who ??= o } } }
      react -= dt; let yaw = a.yaw, pitch = 0
      if (target?.alive) { target.eye(t); t.y -= 0.35; t.sub(a.eye(e)); yaw = Math.atan2(-t.x, -t.z); pitch = Math.atan2(t.y, Math.hypot(t.x, t.z)) }
      else { if (!path || k >= path.length) { const foes = g.actors.enemiesOf(a).filter((o) => o.alive), to = foe || foes[Math.floor(Math.random() * foes.length)]; path = g.nav.findPath(a.position, to ? to.position : g.nav.randomPoint()); k = 0 }
        if (path) { const p = path[k]; if (p) { if (Math.hypot(p.x - a.position.x, p.z - a.position.z) < 0.5) k++; yaw = Math.atan2(a.position.x - p.x, a.position.z - p.z) } } }
      const dy = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)), s = 0.0021 * g.settings.sensitivity * (1 - g.player.ads * (1 - g.camera.fov / g.settings.fov)), r = Math.min(1, dt * 9)
      if (react <= 0 || !target) { i.lookX -= dy * r / s; i.lookY -= (pitch - a.pitch) * r / s }
      const on = target?.alive && react <= 0, far = target && target.position.distanceTo(a.position) > 14; key('ads', on && far); key('fire', on && Math.abs(dy) < 0.05 && Math.floor(g.time.now * 5) % 5 !== 0); key('forward', !target && Math.abs(dy) < 0.8); key('sprint', !target && Math.abs(dy) < 0.4)
      stuck = !target && last.distanceTo(a.position) < 0.01 ? stuck + dt : 0; last.copy(a.position); if (stuck > 1) { path = null; stuck = 0 }
      if (hunt && target && react <= 0) { const d = target.position.distanceTo(a.position); if (target.spin > 0.4 && target.spin < 0.9) want('winds-up'); if (g.time.now - target.lastShotAt < 0.06 && d < 20) { want('under-fire'); if (d < 9) want('under-fire-close') } if (target.reloading) want('cools', 0.8); if (target.broken > 2) want('worn') }
      return false
    }
  }, !!process.env.HUNT)
  const end = Date.now() + 75000; let t = 0
  while (t < sec && Date.now() < end) {
    const r = await run(() => { const g = window.__game, L = window.__log, P = g.post, draw = (window.__draw ||= P.render.bind(P)); let f = 0; for (; f < 240; f++) { if (window.__pilot(1 / 60)) { const n = L.due; L.due = null; P.render = draw; g.post.render(1 / 60); let at = null; if (L.who) { const q = L.who.eye(new g.THREE.Vector3()), d = q.distanceTo(g.camera.position); q.project(g.camera); at = { x: Math.round((q.x + 1) * 800), y: Math.round((1 - q.y) * 450), d: +d.toFixed(1), kind: L.who.kind, alive: L.who.alive, glint: +(L.who.glint || 0).toFixed(2), pos: L.who.position.toArray().map((v) => +v.toFixed(1)) } } L.who = null; return { n, f, at } } P.render = f % 4 ? () => {} : draw; g.step(1 / 60) } return { f } }); t += r.f / 60; if (r.n) { await shot(`kinds/${name}-${r.n}`); if (r.at) console.log(r.n, JSON.stringify(r.at)) }
  }
  console.log(await run(() => { const L = window.__log, g = window.__game; return JSON.stringify({ seconds: +g.time.now.toFixed(0), came: L.come, crankKills: L.crank, you: { kills: L.kills, deaths: L.deaths }, seen: Object.keys(L.done), errors: window.__errs }) }))
}
