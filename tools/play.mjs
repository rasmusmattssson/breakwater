// An autopilot plays a whole match through the same inputs a person uses, then reports.
//   node tools/play.mjs is run through tools/shot.mjs --query "auto=1&manual=1" --script tools/play.mjs   (LIMIT=25 kills)
export default async ({ run, step, shot }) => {
  await step(0.5)
  await run((limit) => {
    const g = window.__game, V = g.THREE.Vector3, a = g.player.actor, i = g.input, e = new V(), t = new V()
    g.match.start({ scoreLimit: limit }); let path = null, k = 0, think = 0, target = null, react = 0, stuck = 0, last = new V(), ups = 0
    const errs = (window.__errs = []); const ce = console.error; console.error = (...m) => { errs.push(m.map(String).join(' ').slice(0, 300)); ce(...m) }
    const key = (n, on) => i.set(n, !!on)
    window.__pilot = (dt) => {
      if (!a.alive) { path = target = null; for (const n of ['fire', 'ads', 'forward', 'sprint']) key(n, 0); return }
      think -= dt; if (think <= 0) { think = 0.15; const was = target; target = null; let bd = 60; a.eye(e)
        for (const o of g.actors.enemiesOf(a)) if (o.alive) { const d = o.position.distanceTo(a.position); if (d < bd && g.physics.lineClear(e, o.eye(t))) { bd = d; target = o } }
        if (target !== was) react = 0.28 }
      react -= dt
      let yaw = a.yaw, pitch = 0
      if (target?.alive) { target.eye(t); t.y -= 0.35; t.sub(a.eye(e)); yaw = Math.atan2(-t.x, -t.z); pitch = Math.atan2(t.y, Math.hypot(t.x, t.z)) }
      else { if (!path || k >= path.length) { const foes = g.actors.enemiesOf(a).filter((o) => o.alive); path = g.nav.findPath(a.position, foes.length ? foes[Math.floor(Math.random() * foes.length)].position : g.nav.randomPoint()); k = 0 }
        if (path) { const p = path[k]; if (p) { if (Math.hypot(p.x - a.position.x, p.z - a.position.z) < 0.5) k++; yaw = Math.atan2(a.position.x - p.x, a.position.z - p.z) } } }
      const dy = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)), s = 0.0021 * g.settings.sensitivity * (1 - g.player.ads * (1 - g.camera.fov / g.settings.fov)), r = Math.min(1, dt * 9)
      if (react <= 0 || !target) { i.lookX -= dy * r / s; i.lookY -= (pitch - a.pitch) * r / s }
      const on = target?.alive && react <= 0
      key('ads', on); key('fire', on && Math.abs(dy) < 0.05 && Math.floor(g.time.now * 5) % 5 !== 0); key('forward', !target && Math.abs(dy) < 0.8); key('sprint', !target && Math.abs(dy) < 0.4)
      key('streak1', g.match.streaks[0]?.ready && Math.floor(g.time.now) % 2); key('streak3', g.match.streaks[2]?.ready && Math.floor(g.time.now) % 2)
      stuck = !target && last.distanceTo(a.position) < 0.01 ? stuck + dt : 0; last.copy(a.position); if (stuck > 1) { path = null; stuck = 0; ups++; window.__stuck = ups }
    }
  }, Number(process.env.LIMIT || 25))
  let mem0, pics = 0
  for (let n = 0; n < 60; n++) {
    const s = await run(() => { const g = window.__game; for (let f = 0; f < 300 && g.match.state !== 'ended'; f++) { window.__pilot(1 / 60); g.step(1 / 60) } return { state: g.match.state, geo: g.renderer.info.memory.geometries, tex: g.renderer.info.memory.textures, fighting: g.player.ads > 0.8 } })
    mem0 ??= s
    if (s.fighting && pics < 6) await shot(`play-${++pics}`)
    if (s.state === 'ended') { console.log('memory first/last', mem0.geo, mem0.tex, s.geo, s.tex); break }
  }
  await step(3); await shot('play-end')
  console.log(await run(() => { const g = window.__game, a = g.player.actor, t = g.match.stats; return JSON.stringify({ state: g.match.state, winner: g.match.winner, scores: g.match.scores, seconds: Math.round(g.match.timeLimit - g.match.timeLeft), kills: a.kills, deaths: a.deaths, accuracy: Math.round(100 * t.hits / t.shots) + '%', medals: t.medals, stuck: window.__stuck || 0, errors: window.__errs }) }))
}
