// The whole game: pictures while firing, then a soak with random input to catch errors.
export default async ({ run, set, page }) => {
  const go = (s, dt = 1 / 60) => run(([a, b]) => window.__game.step(a, b), [s, dt]), id = process.env.GUN || 'ar', pic = (n) => page.screenshot({ path: `shots/weapons/full-${id}-${n}.png` })
  await run((id) => { const g = window.__game; g.weapons.setLoadout({ primary: id, secondary: 'pistol' }); g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(-20, 0, 6), yaw: -0.9 }) }, id); await go(1.4)
  await set('fire', true); await go(1 / 60); await pic('hip0'); await go(3 / 60); await pic('hip1'); await go(0.15); await pic('hip2'); await set('fire', false); await go(1.4)
  await set('ads', true); await go(0.6); await set('fire', true); await go(id === 'ar' || id === 'smg' ? 0.2 : 2 / 60); await pic('ads'); await set('fire', false); await set('ads', false); await go(0.5)
  if (process.env.SOAK) console.log(await run(() => { const g = window.__game, A = ['fire', 'ads', 'forward', 'left', 'right', 'sprint', 'jump', 'crouch', 'reload', 'grenade', 'melee', 'swap', 'weapon1', 'weapon2'], R = g.post.render; let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; g.post.render = () => {}
    let kills = 0, bad = 0, deaths = 0; const guns = {}; g.events.on('kill', (e) => { if (e.attacker === g.player.actor) { kills++; guns[e.weaponId] = (guns[e.weaponId] || 0) + 1 } if (e.victim === g.player.actor) deaths++ }); const t = performance.now(); let n = 0
    for (; n < 7200 && performance.now() - t < 40000; n++) { if (n % 9 === 0) { const a = A[(r() * A.length) | 0]; g.input.set(a, !g.input.down(a)) } g.player.actor.yaw += (r() - 0.5) * 0.1; g.step(1 / 60, 1 / 60); const c = g.weapons.current; if (!(c.mag >= 0 && c.reserve >= 0 && c.spread >= 0 && Number.isFinite(g.player.actor.position.x + g.player.actor.pitch + g.weapons.view.gun.mesh.position.x))) bad++ }
    for (const a of A) g.input.set(a, false); g.post.render = R; g.step(); return `soak ${(n / 60).toFixed(0)} s of play, bad frames ${bad}, player kills ${kills} ${JSON.stringify(guns)}, deaths ${deaths}, state ${g.match.state}` }))
}
