// Pictures of shooting through things, through the player's own eyes and with the real trigger: before, during and after.
//   CASE=window,stairs node tools/shot.mjs --port 5228 --query "auto=1&manual=1&bots=3&god=1&seed=7" --size 1280x720 --script tools/bullets/scene.mjs
// Each case: where I stand, what I look at, the gun, who stands where, how long I shoot, and the moments to photograph (seconds after the first shot).
const OUT = process.env.OUT || 'shots/bullets'
const CASES = {
  window: { me: [12.2, 3.3, -3.4], look: [17.8, 2.35, -5.0], foe: [17.8, 1.1, -5.0], gun: 'ar', ads: true, hold: 0.55, at: [0, 0.05, 0.2, 0.75, 2.2] },
  outside: { me: [25, 0, -10.6], look: [11.4, 4.4, -1.8], foe: [11.4, 3.3, -1.8], gun: 'dmr', ads: true, hold: 0.05, at: [0, 0.05, 0.25, 1.4] },
  burst: { me: [-11.8, 3, -4.2], look: [-13, 4.35, -2.4], gun: 'lmg', hold: 1.3, sweep: 0.9, at: [0, 0.4, 1.3, 3] },
  glass: { me: [12.0, 3.3, -3.5], look: [13, 4.6, -4.0], gun: 'ar', hold: 0.05, bare: true, at: [0, 0.034, 0.084, 0.2, 0.5, 2.5] },
  frag: { me: [-8.6, 3.3, -5.8], look: [-9, 4.4, 8], gun: 'ar', hold: 0, blast: [-8.6, 3.9, 6.6], bare: true, at: [0, 0.07, 0.25, 1.2] }, // the long window in the south wall
  roof: { me: [-3.8, 3.3, -6.6], look: [-3, 6.56, -4.5], gun: 'ar', hold: 0.05, bare: true, at: [0, 0.1, 0.5, 2.6] },
  wall: { me: [-8.6, 3.3, -6.4], look: [-13, 4.3, -6.4], gun: 'dmr', hold: 0.05, at: [0, 0.05, 0.12, 0.6] },
  exitwall: { me: [-16.4, 0, -5.2], look: [-13.1, 2.1, -6.6], gun: 'ar', hold: 0, bare: true, by: [[-9, 1.7, -6.6], [-16, 2.1, -6.6], 'ar', 3], at: [0, 0.034, 0.12, 1] },
  exitcrate: null, // found on the map below
  stairs: { me: [-11.4, 0, -6.4], look: [-11.8, 2.75, -1.6], foe: [-11.8, 1.44, -1.53], gun: 'ar', ads: true, hold: 0.6, at: [0, 0.05, 0.35, 1.4] },
  stairsouth: { me: [2.7, 0, 6.6], look: [-1.23, 2.6, 6.93], foe: [-1.23, 1.44, 6.93], gun: 'smg', hold: 0.6, at: [0, 0.05, 0.4, 1.4] },
}
export { CASES }
export default async ({ page, run, step }) => {
  await step(0.5)
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3; g.ai.update = () => {}; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6; g.match.update = () => {}
    for (const b of g.actors.list) if (b.isBot) { b.alive = false; b.position.set(0, -60, 0) }
    window.__stand = (p, look) => { const a = g.player.actor, d = new V(...look).sub(new V(p[0], p[1] + 1.62, p[2])); g.input.clear(); g.actors.spawn(a, { position: new V(...p), yaw: Math.atan2(-d.x, -d.z) }); a.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); a.protectedUntil = 0 }
  })
  for (const name of (process.env.CASE || 'window').split(',')) {
    if (/^exit(crate|stall)$/.test(name)) CASES[name] = await run((name) => { // a wooden thing with room on both sides
      const g = window.__game, V = g.THREE.Vector3, want = name === 'exitcrate' ? (c) => c.surface === 'wood' && c.skin > 5.5 && c.skin < 5.7 && c.half.y > 0.5 : (c) => c.surface === 'wood' && c.skin === 10 && c.half.z > 2.6 && c.half.y < 0.6
      for (const c of g.physics.colliders.filter(want)) for (const ax of [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]]) {
        const n = new V(...ax).applyQuaternion(c.quat), m = c.center.clone().setY(c.center.y + 0.1), a = m.clone().addScaledVector(n, -3), b = m.clone().addScaledVector(n, 3), side = new V(-n.z, 0, n.x), eye = m.clone().addScaledVector(n, 2.4).addScaledVector(side, 1.5)
        const g0 = g.physics.groundAt(eye.x, eye.z, 2.4, 4); if (!g0 || g0.y > c.center.y || !g.physics.lineClear(a, m.clone().addScaledVector(n, -1), 'blocksBullets') || !g.physics.lineClear(m.clone().addScaledVector(n, 1), b, 'blocksBullets') || !g.physics.lineClear(eye.clone().setY(g0.y + 1.6), m.clone().addScaledVector(n, 1), 'blocksMove') || !g.physics.bodyFits(new V(eye.x, g0.y, eye.z))) continue
        return { me: [eye.x, g0.y, eye.z], look: m.clone().addScaledVector(n, 0.8).toArray(), gun: 'ar', hold: 0, bare: true, by: [a.toArray(), b.toArray(), 'dmr', 3], at: [0, 0.034, 0.12, 1] }
      }
      return null
    }, name)
    const c = CASES[name]; if (!c) { console.log('no such case', name); continue }
    await run((c) => {
      const g = window.__game; g.combat.mendGlass?.(); window.__stand(c.me, c.look); g.weapons.setLoadout({ primary: c.gun, secondary: 'pistol' })
      const foe = g.actors.list.find((x) => x.isBot && x.team !== g.player.actor.team); if (c.foe) { g.actors.spawn(foe, { position: new g.THREE.Vector3(...c.foe), yaw: c.foeYaw || 0 }); foe.protectedUntil = 0; foe.health = 100 } else foe.alive = false
      window.__foe = foe; g.uiRoot.style.display = c.bare ? 'none' : ''; for (let i = 0; i < 90; i++) g.step(1 / 60, 1 / 60); window.__stand(c.me, c.look); if (c.ads) g.input.set('ads', true); for (let i = 0; i < 30; i++) g.step(1 / 60, 1 / 60)
    }, c)
    let t = 0
    if (c.by) { await run(() => { const g = window.__game; for (let i = 0; i < 20; i++) g.step(1 / 60, 1 / 60) }) }
    if (c.blast) await run((p) => { const g = window.__game; g.combat.explode({ position: new g.THREE.Vector3(...p), attacker: g.player.actor, weaponId: 'frag' }) }, c.blast)
    for (const [i, at] of c.at.entries()) {
      await run(([from, to, c]) => { const g = window.__game, a = g.player.actor; for (let q = from; q < to - 1e-6; q += 1 / 60) { g.input.set('fire', q < c.hold); if (c.by && Math.round(q * 60) % 6 === 0 && q < c.by[3] * 0.1) { const V = g.THREE.Vector3, o = new V(...c.by[0]), d = new V(...c.by[1]).sub(o).normalize(), who = g.actors.list.find((x) => x.isBot && x.team === a.team) || a; g.combat.fire({ shooter: who, weaponId: c.by[2], origin: o, dirs: [g.combat.spread(d, 0.02)], muzzle: o.clone() }) } if (c.sweep && q < c.hold) a.yaw += c.sweep / 60 * Math.cos(q * 5); g.step(1 / 60, 1 / 60) } g.step(1e-6, 1e-6) }, [t, at, c]); t = at
      if (c.bare) await run(() => { const g = window.__game; g.viewScene.visible = false; g.post.render(0) })
      const f = `${OUT}/${name}-${i}.png`; await page.screenshot({ path: f }); console.log('saved', f, JSON.stringify(await run(() => { const g = window.__game, { particles, decals, chips, shards } = g.fx.stats(); return { gun: g.player.actor.weaponId, broken: (g.combat.panes || []).filter((p) => p.broken).length, foe: Math.round(window.__foe.health), particles, decals, chips, shards } })))
    }
  }
}
