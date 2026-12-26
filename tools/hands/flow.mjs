// Follows both wrists frame by frame (60 a second) through every reload and prints the fastest moments and the sharpest jerks, while the hand is in view.
//   GUN=ar,smg node tools/shot.mjs --port 5214 --size 480x270 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/hands/flow.mjs
export default async ({ run, set }) => {
  const go = (s) => run((s) => window.__game.step(s, 1 / 60), s)
  for (const id of (process.env.GUN || 'ar,smg,shotgun,sniper,pistol').split(',')) {
    await run((id) => { const g = window.__game, sec = id === 'pistol'; g.weapons.setLoadout({ primary: sec ? 'ar' : id, secondary: 'pistol' }); g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(-20, 0, 6), yaw: -0.9 }) }, id)
    if (id === 'pistol') { await set('weapon2', true); await go(0.05); await set('weapon2', false) }
    await go(1.4)
    for (const empty of [false, true]) {
      console.log(await run(([id, empty]) => {
        const g = window.__game, T = g.THREE, w = g.weapons, v = w.view, a = w.ammo[id], cam = g.viewCamera, P = { L: [], R: [] }, out = [], p = new T.Vector3(); a.mag = empty ? 0 : id === 'shotgun' ? 5 : 3; a.reserve = 90; w.state.locked = empty && id !== 'shotgun' && id !== 'sniper'
        if (!empty) { g.input.set('reload', true); g.step(1 / 60); g.input.set('reload', false) } else for (let i = 0; i < 30 && !w.state.reload; i++) g.step(1 / 60)
        const render = g.post.render; g.post.render = () => {}; let dur = 0
        for (let i = 0; i < 400; i++) { g.step(1 / 60, 1 / 60); const r = w.state.reload; if (!r && i > 5 && dur++ > 12) break; for (const s of ['L', 'R']) { const h = v.arms[s].hand.position; p.copy(h).project(cam); P[s].push([r ? (r.shells ? r.stage + ' ' + r.q.toFixed(2) : r.t.toFixed(2)) : 'after', h.x, h.y, h.z, Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.25]) } }
        g.post.render = render
        for (const s of ['L', 'R']) { const A = P[s], sp = []; for (let i = 1; i < A.length; i++) sp.push([(A[i][1] - A[i - 1][1]) * 60, (A[i][2] - A[i - 1][2]) * 60, (A[i][3] - A[i - 1][3]) * 60])
          const seen = (i) => A[i][4] && A[i + 1][4], fast = sp.map((q, i) => [Math.hypot(...q), i]).filter((q) => seen(q[1])).sort((x, y) => y[0] - x[0])[0], jerk = sp.slice(1).map((q, i) => [Math.hypot(q[0] - sp[i][0], q[1] - sp[i][1], q[2] - sp[i][2]), i]).filter((q) => seen(q[1])).sort((x, y) => y[0] - x[0]).slice(0, 4)
          if (!fast) { out.push(`${s}: never in view`); continue }
          out.push(`${s}: fastest ${fast[0].toFixed(1)} m/s at ${A[fast[1]][0]}; sharpest change in one frame ${jerk.map((j) => `${j[0].toFixed(1)} at ${A[j[1] + 1][0]}`).join(', ')} m/s`) }
        return `== ${id} ${empty ? 'empty' : 'tac'}, ${P.L.length} frames\n${out.join('\n')}`
      }, [id, empty])); await go(1.5)
    }
  }
}
