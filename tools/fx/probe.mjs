// What is drawn after a ground event / after a burst at a wall?  Lists the biggest bright glow particles with their screen position.
export default async ({ page, run }) => {
  const r = await run(() => { const g = window.__game, a = g.player.actor; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6; g.step(0.5)
    const f = a.forward().setY(0).normalize(), out = {}
    const act = { position: a.position.clone().addScaledVector(f, 4), isPlayer: false, eye: (o) => o.copy(a.position).setY(1.6), team: 'red', id: 3 }
    for (const s of ['concrete', 'dirt', 'metal']) { g.step(2); const b = g.fx.stats().particles; g.events.emit('land', { actor: act, speed: 9, surface: s }); g.step(0.05); const l = g.fx.stats().particles; g.step(2); const c = g.fx.stats().particles; g.events.emit('footstep', { actor: act, surface: s, sprinting: true }); g.step(0.05); out[s] = { before: b, land: l, before2: c, foot: g.fx.stats().particles, ground: g.physics.groundAt(act.position.x, act.position.z, 2)?.y, y: act.position.y } }
    return out })
  console.log(JSON.stringify(r))
}
