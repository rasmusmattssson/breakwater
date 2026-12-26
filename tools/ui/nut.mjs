// The player brings a nutcracker down: what the screen says must be what the table gets, and there is a medal for it.
//   node tools/shot.mjs --port 5226 --query "auto=1&manual=1&seed=7&god=1&drops=0&storm=0" --script tools/ui/nut.mjs
export default async ({ run, step, shot }) => {
  await step(1)
  const l = await run(() => {
    const g = window.__game, V = g.THREE.Vector3, me = g.player.actor, m = g.match, out = []; const say = (v, n, x = '') => out.push(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`)
    g.ai.update = () => {}; let said = 0; const got = []; g.events.on('match:points', (p) => { if (p.actor === me) said += p.points }); g.events.on('match:medal', (p) => { if (p.actor === me) { said += p.points; got.push(p.medal) } })
    const foes = g.actors.list.filter((a) => a.isBot && a.team !== me.team), kill = (e) => { const s = me.score; said = 0; got.length = 0; e.health = 5; e.protectedUntil = 0; g.combat.damage(e, 500, { attacker: me, weaponId: 'ar', part: 'torso', dir: new V(0, 0, -1), point: e.position.clone(), distance: 5 }); return me.score - s }
    const a = kill(foes[0]); say(a === said && a >= 100, 'a soldier: the screen says what the table gets', `${said} of ${a}, ${got}`)
    const e = foes[1]; m.kinds.next.add(e); g.actors.spawn(e, { position: e.position.clone(), yaw: 0 }); say(e.kind === 'nutcracker', 'a nutcracker comes'); const b = kill(e)
    say(b === said && b >= 350, 'a nutcracker: the screen says what the table gets', `${said} of ${b}, ${got}`); say(got.includes('nut') && m.stats.medals.nut === 1, 'with its medal'); say(!foes.some((o) => o !== e && o.kind === 'nutcracker'), 'only for a nutcracker'); return out
  })
  for (const s of l) console.log(s); await step(1.6); await shot('ui/nut'); for (let i = 0; i < 4; i++) { await step(0.5); await shot(`ui/nut-${i}`) }
  const bad = l.filter((s) => s.startsWith('FAIL')).length; console.log(bad ? `FAIL ${bad}` : 'PASS all'); if (bad) process.exitCode = 1
}
