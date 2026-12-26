// X does two things at the top of a zipline: a friend who is down there comes first, and without one it is the zipline as always.
//   node tools/shot.mjs --port 5232 --size 640x360 --query "night=1&mode=night&auto=1&manual=1&intro=0&seed=5&god=1" --script tools/night/zip.mjs
export default async ({ run }) => {
  const r = await run(() => {
    const g = window.__game, n = g.match.night, me = g.player.actor, C = g.climb, out = { lines: C.lines.length, near: 0, helped: 0, rode: 0 }, wait = (s) => g.step(s); wait(1); n.skip(2); wait(5); const hit = n.them.find((a) => a.alive)
    for (const l of C.lines) {
      const F = n.us.find((a) => a !== me && a.alive && !a.down), at = () => { me.position.copy(l.from); me.position.y = l.from.y - 2.15; me.velocity.set(0, 0, 0) }; if (!F) break; at(); wait(0.05); if (!C.lineNear(me)) continue; out.near++
      F.position.copy(me.position); F.velocity.set(0, 0, 0); F.protectedUntil = 0; g.combat.damage(F, 999, { attacker: hit, weaponId: 'ar' }); wait(0.6); F.position.copy(l.from); F.position.y = l.from.y - 2.15; at(); wait(0.05); const near = n.near(me) === F; g.input.set('interact', true); wait(0.4); const d = n.downs.get(F); out.helped += !!(near && d?.helper === me && !me.climb); g.input.set('interact', false); wait(0.1)
      F.position.set(-30, 0.02, -14); wait(0.1); at(); wait(0.05); g.input.set('interact', true); wait(0.15); out.rode += !!me.climb; g.input.set('interact', false); wait(5)
    } return out
  })
  console.log(r.near && r.helped === r.near && r.rode === r.near ? 'PASS' : 'FAIL', 'a friend first, else the zipline', JSON.stringify(r))
}
