// Every way I have to break a window: snowball, rocket, grenade, knife. Numbers only.
//   node tools/shot.mjs --port 5223 --size 640x480 --query "only=weapons,world,fx&auto=1&manual=1&bots=0&god=1" --script tools/weapons/glass.mjs
export default async ({ run }) => {
  const log = await run(() => {
    const g = window.__game, W = g.weapons, V = g.THREE.Vector3, me = g.player.actor, out = [], ok = (n, c, i = '') => out.push(`${c ? 'ok  ' : 'FAIL'} ${n}  ${i}`), f = (x) => Number(x).toFixed(2)
    g.post.render = () => {}; g.ai.update = () => {}; g.match.timeLeft = 9999; g.input.active = true
    const panes = g.combat.panes, broke = [], bursts = []; g.events.on('glass:break', (e) => broke.push(e)); g.events.on('launch:burst', (e) => bursts.push(e)); out.push(`     ${panes.length} panes`)
    // a pane that can be reached: free air on one side of it
    const N = new V(), at = (p, s, d) => p.center.clone().addScaledVector(N, s * d), pick = (d) => { for (const p of panes) { const k = ['x', 'y', 'z'].reduce((a, b) => p.half[a] < p.half[b] ? a : b); N.set(0, 0, 0)[k] = 1; N.applyQuaternion(p.inv.clone().invert()); if (Math.abs(N.y) > 0.3) continue; for (const s of [1, -1]) if (g.physics.lineClear(at(p, s, 0.08), at(p, s, d), 'blocksMove')) return { p, s, n: N.clone() } } }
    const go = (s) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60, 1 / 60) }, reset = () => { g.combat.mendGlass(); broke.length = bursts.length = 0 }
    for (const id of ['snowball', 'firework']) {
      reset(); const { p, s } = pick(5), from = at(p, s, 5), dir = p.center.clone().sub(from).normalize(); W.launch({ shooter: me, weaponId: id, origin: from, dir }); go(0.5)
      ok(`${id} bursts at the window`, bursts.length === 1 && bursts[0].point.distanceTo(p.center) < 0.5, bursts[0] && `${f(bursts[0].point.distanceTo(p.center))} m from the middle`); ok('  and breaks it', p.broken && broke[0].weaponId === id && broke[0].shooter === me, `${broke.length} panes`)
      bursts.length = 0; W.launch({ shooter: me, weaponId: id, origin: from, dir }); go(0.35); ok('  the next one flies through', !bursts.length || (bursts[0].point.clone().sub(p.center).dot(dir) > 1), bursts[0] ? `burst ${f(bursts[0].point.clone().sub(p.center).dot(dir))} m behind it` : 'still flying'); go(2)
    }
    // a grenade and the knife, by hand: stand in front of the lowest pane that has ground below
    let spot = null; for (const p of panes) { const k = ['x', 'y', 'z'].reduce((a, b) => p.half[a] < p.half[b] ? a : b); N.set(0, 0, 0)[k] = 1; N.applyQuaternion(p.inv.clone().invert()); if (Math.abs(N.y) > 0.3) continue; for (const s of [1, -1]) { const q = at(p, s, 4), gr = g.physics.groundAt(q.x, q.z, p.center.y + 0.2, 9); if (gr && g.physics.lineClear(q.clone().setY(gr.y + 1.6), at(p, s, 0.08), 'blocksMove') && (!spot || p.center.y - gr.y < spot.h)) spot = { p, s, n: N.clone(), y: gr.y, h: p.center.y - gr.y } } }
    out.push(`     lowest window ${f(spot.h)} m over the floor`)
    const face = (d, y, up = 0) => { N.copy(spot.n); const q = at(spot.p, spot.s, d); me.position.set(q.x, y, q.z); me.velocity.set(0, 0, 0); const t = spot.p.center.clone().sub(me.eye(new V())); me.yaw = Math.atan2(-t.x, -t.z); me.pitch = Math.atan2(t.y, Math.hypot(t.x, t.z)) + up }
    const hold = (s, d, y, up) => { for (let i = 0; i < s * 60; i++) { face(d, y, up); g.step(1 / 60, 1 / 60) } }
    N.copy(spot.n); g.actors.spawn(me, { position: at(spot.p, spot.s, 4).setY(spot.y), yaw: 0 }); me.protectedUntil = 0; go(1.5); reset()
    g.input.set('grenade', true); hold(1, 4, spot.y, 0.05); g.input.set('grenade', false); hold(1.2, 4, spot.y, 0.05); const first = broke[0]; ok('a grenade breaks it', first?.weaponId === 'frag' && W.live.length === 1, `${broke.map((b) => b.weaponId).join() || 'nothing broke'}, ${W.live.length} in the air`)
    if (W.live[0]) ok('  and flies in', W.live[0].position.clone().sub(spot.p.center).dot(spot.n) * spot.s < -0.5, `${f(-W.live[0].position.clone().sub(spot.p.center).dot(spot.n) * spot.s)} m behind it`)
    go(5); reset(); hold(0.5, 0.9, spot.p.center.y - 1.6); g.input.set('melee', true); hold(0.05, 0.9, spot.p.center.y - 1.6); g.input.set('melee', false); hold(0.5, 0.9, spot.p.center.y - 1.6); ok('the knife breaks it', broke[0]?.weaponId === 'knife', broke.map((b) => b.weaponId).join() || 'nothing broke')
    return out
  })
  console.log(log.join('\n')); if (log.some((l) => l.startsWith('FAIL'))) process.exitCode = 1
}
