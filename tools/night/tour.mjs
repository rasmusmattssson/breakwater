// One whole night in the real game with everything switched on, faster than real time: you stand there and cannot be hurt, your friends fight. For errors, and for anything that has to be made ready on the way.
//   node tools/shot.mjs --port 5232 --size 960x540 --query "night=1&mode=night&auto=1&manual=1&intro=0&seed=5&god=1" --script tools/night/tour.mjs      FROM=5 begins with that wave
export default async ({ run, page }) => {
  let errors = 0; page.on('pageerror', (e) => { errors++; console.log('ERROR IN PAGE', e.message) }); const from = Number(process.env.FROM || 1), to = Number(process.env.TO || 10)
  await run(([from]) => { const g = window.__game, n = g.match.night; g.step(1); const T = (window.T = { p: new Set(g.renderer.info.programs), fresh: [], log: [], w: 0, tris: 0, calls: 0, alive: 0 }); if (from > 1) n.skip(from); g.events.on('night:wave', (d) => T.log.push(`${d.wave}: `)); g.events.on('night:over', () => { T.log[T.log.length - 1] += `${n.since.toFixed(0)} s` }) }, [from])
  let s = null; for (let i = 0; i < 400; i++) {
    s = await run((to) => {
      const g = window.__game, n = g.match.night, T = window.T, me = g.player.actor; for (let k = 0; k < 8 && g.match.state === 'playing'; k++) {
        me.protectedUntil = 1e9; if (n.state === 'calm' && n.rest > 6) n.startsAt = g.time.now + 6
        // look where most of them are, so that everything is drawn
        const f = n.king?.alive ? n.king : n.them.find((a) => a.alive); if (f) { me.yaw = Math.atan2(me.position.x - f.position.x, me.position.z - f.position.z); me.pitch = 0 } if (n.since > 45) for (const a of n.them) if (a.alive && Math.random() < 0.3) { a.armour = null; a.protectedUntil = 0; g.combat.damage(a, 400, { attacker: n.us[1], weaponId: 'ar' }) }
        for (const [a, d] of n.downs) if (d.left < 3) d.left = 9
        g.step(0.5, 1 / 30); const r = g.renderer.info; T.alive = Math.max(T.alive, g.actors.list.filter((a) => a.alive).length); for (const p of r.programs) if (!T.p.has(p)) { T.p.add(p); T.fresh.push(`wave ${n.wave} ${p.name}`) }
      } return { state: g.match.state, wave: n.wave, done: n.done, reason: n.reason, log: T.log, fresh: T.fresh, alive: T.alive, helps: n.helps.length, stop: n.done >= to }
    }, to); if (s.state !== 'playing' || s.stop) break
  }
  console.log(s.done >= to && !errors ? 'PASS' : 'FAIL', `waves ${from} to ${to} without an error`, JSON.stringify(s.log), `${s.helps} helped up, at most ${s.alive} alive, ${s.reason || ''}`); console.log(s.fresh.length ? 'FAIL' : 'PASS', 'no new shader on the way', s.fresh.join())
}
