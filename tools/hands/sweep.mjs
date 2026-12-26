// Plays every reload and bolt stroke in the real game and measures, moment by moment, how deep each hand sinks into the gun (mm, only when over LIMIT)
// and how far the hand is from the part it should be holding.
//   GUN=ar,smg MODE=tac,empty,cycle node tools/shot.mjs --port 5214 --size 480x270 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/hands/sweep.mjs
export default async ({ run, set }) => {
  const guns = (process.env.GUN || 'ar,smg,shotgun,sniper,pistol').split(','), modes = (process.env.MODE || 'tac,empty,cycle').split(','), limit = +(process.env.LIMIT || 2.5), every = +(process.env.EVERY || 0.025)
  const go = (s) => run((s) => window.__game.step(s, 1 / 60), s)
  await run(async () => { const { Bench } = await import('/tools/hands/fit.js'), H = await import('/src/weapons/hands.js'), { buildWeaponMesh } = await import('/src/weapons/mesh.js'); window.__bench = new Bench(H, buildWeaponMesh) })
  for (const id of guns) {
    await run((id) => { const g = window.__game, sec = id === 'pistol'; g.weapons.setLoadout({ primary: sec ? 'ar' : id, secondary: 'pistol' }); g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(-20, 0, 6), yaw: -0.9 }) }, id)
    if (id === 'pistol') { await set('weapon2', true); await go(0.05); await set('weapon2', false) }
    await go(1.4)
    // the live gun and arms, measured with the fields of a gun at rest
    await run(async (id) => {
      const { Skin } = await import('/tools/hands/field.js'), b = window.__bench, F = b.gun(id).F, v = window.__game.weapons.view, T = window.__game.THREE, p = new T.Vector3(), skins = { L: new Skin(v.arms.L, 2), R: new Skin(v.arms.R, 2) }, M = new T.Matrix4()
      window.__probe = (limit) => {
        const live = v.gun.parts, out = []; v.rig.updateMatrixWorld(true)
        for (const s of ['L', 'R']) {
          const skin = skins[s], S = skin.parts, names = Object.keys(F).filter((n) => n !== 'shell' || live.shell?.visible), inv = names.map((n) => M.copy(live[n].matrixWorld).invert().clone())
          const near = (list, only) => { let d = 1, who = ''; for (const i of list) { const q = skin.point(i); for (let k = 0; k < names.length; k++) { if (only && names[k] !== only) continue; p.copy(q).applyMatrix4(inv[k]); const e = F[names[k]].f.at(p); if (e < d) { d = e; who = names[k] } } } return [d * 1000, who] }
          const bad = [], add = (n, l) => { const [d, w] = near(l); if (d < -limit) bad.push(`${n}-${w} ${d.toFixed(0)}`) }
          add('palm', S.palm); ['index', 'middle', 'ring', 'little', 'thumb'].forEach((n, i) => add(n, [...S.f[i][0], ...S.f[i][1], ...S.f[i][2]]))
          const hold = (n) => near([...S.palm, ...S.f[0][2], ...S.f[1][2], ...S.f[4][2]], n)[0].toFixed(0)
          out.push({ bad: bad.join(', '), mag: s === 'L' && live.mag ? hold('mag') : '', bolt: id === 'sniper' && s === 'R' ? hold('bolt') : '', slide: id === 'pistol' && s === 'L' ? hold('slide') : '', handle: id === 'smg' && s === 'L' ? hold('handle') : '', shell: s === 'L' && live.shell?.visible ? hold('shell') : '' })
        }
        return out
      }
    }, id)
    for (const m of modes) {
      if (m === 'cycle' && id !== 'sniper') continue
      let total, rows = []
      if (m === 'cycle') { await run((id) => { window.__game.weapons.ammo[id].mag = 5 }, id); await set('fire', true); await go(1 / 60); await set('fire', false); total = await run(() => 1.35) }
      else {
        await run(([id, e]) => { const a = window.__game.weapons.ammo[id]; a.mag = e ? 0 : id === 'shotgun' ? 5 : 3; a.reserve = 90; window.__game.weapons.state.locked = e && id !== 'shotgun' && id !== 'sniper' }, [id, m === 'empty'])
        if (m === 'tac') { await set('reload', true); await go(1 / 60); await set('reload', false) } else await go(0.2)
      }
      let gone = 0
      for (let n = 0; n < 90; n++) {
        const st = await run(() => { const s = window.__game.weapons.state; return { t: s.reload ? (s.reload.shells ? `${s.reload.stage} ${s.reload.q.toFixed(2)}` : s.reload.t.toFixed(3)) : s.cycle >= 0 ? s.cycle.toFixed(2) : null, dur: s.reload?.dur || 1 } })
        if (!st.t) { if (gone++ > 6) break; await go(0.03); continue }
        const [L, R] = await run((l) => window.__probe(l), limit); rows.push(`${String(st.t).padEnd(10)} L ${(L.bad || 'ok').padEnd(46)} ${['mag', 'slide', 'handle', 'shell'].filter((k) => L[k] !== '').map((k) => `${k} ${L[k]}`).join(' ').padEnd(18)} R ${R.bad || 'ok'} ${R.bolt !== '' ? 'bolt ' + R.bolt : ''}`)
        await go(m === 'cycle' ? 0.04 : id === 'shotgun' ? 0.05 : every * st.dur)
      }
      console.log(`== ${id} ${m}\n` + rows.join('\n')); await go(2)
    }
  }
}
