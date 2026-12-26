// Which side of each hand faces the player, per hold: direction to the eye in (right-hand) hand space. x- thumb side, x+ little finger, y+ back, y- palm, z+ wrist end, z- fingertips.
export default async ({ run }) => console.log(await run(async () => {
  const g = window.__game, W = g.weapons, V = g.THREE.Vector3, Q = g.THREE.Quaternion, out = []; g.post.render = () => {}
  const row = (n, arm) => { const h = arm.hand, p = h.position.clone(), q = h.quaternion.clone().invert(), c = new V(0, 0, 0).sub(new V(0, -0.005, -0.06).applyQuaternion(h.quaternion).add(p)), d = c.length(); c.normalize().applyQuaternion(q); if (arm.side === 'left') c.x *= -1
    const f = arm.forearm, e = c.clone().set(0, 0, 0).sub(new V(0, 0, 0.12).applyQuaternion(f.quaternion).add(f.position)).normalize().applyQuaternion(f.quaternion.clone().invert()); if (arm.side === 'left') e.x *= -1
    const bend = new V(0, 0, 1).applyQuaternion(h.quaternion).angleTo(new V(0, 0, 1).applyQuaternion(f.quaternion)) * 57.3
    out.push(n.padEnd(26) + ` hand ${c.toArray().map((v) => v.toFixed(2)).join(' ')}  ${d.toFixed(2)} m   sleeve ${e.toArray().map((v) => v.toFixed(2)).join(' ')}   wrist bend ${bend.toFixed(0)}`) }
  for (const id of ['ar', 'smg', 'shotgun', 'sniper', 'pistol']) {
    const pi = id === 'pistol'; W.setLoadout({ primary: pi ? 'ar' : id, secondary: 'pistol' }); g.actors.spawn(g.player.actor, { position: new V(-20, 0, 6), yaw: -0.9 }); if (pi) { g.input.set('weapon2', true); g.step(0.05); g.input.set('weapon2', false) } g.step(1.4)
    row(id + ' hip L', W.view.arms.L); row(id + ' hip R', W.view.arms.R)
    g.input.set('ads', true); g.step(0.7); row(id + ' ads L', W.view.arms.L); g.input.set('ads', false); g.step(0.5)
    W.ammo[id].mag = 1; g.input.set('reload', true); g.step(1 / 60); g.input.set('reload', false); const T = W.state.reload.dur; g.step(T * 0.6); row(id + ' reload .6 L', W.view.arms.L); row(id + ' reload .6 R', W.view.arms.R); g.step(5)
  }
  return out.join('\n') }))
