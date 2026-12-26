// A class change right before a spawn, and one in the menu: how many equip events, and is the right gun up?
export default async ({ run }) => console.log(await run(() => {
  const g = window.__game, W = g.weapons, a = g.player.actor, ev = []; g.post.render = () => {}; g.events.on('weapon:equip', (e) => ev.push(e.weaponId)); const out = []
  const die = () => { a.protectedUntil = 0; g.combat.damage(a, 999, { weaponId: 'ar' }); g.step(0.2) }
  for (const id of ['smg', 'sniper', 'shotgun', 'ar']) { die(); ev.length = 0; W.setLoadout({ primary: id, secondary: 'pistol' }); g.actors.spawn(a, { position: a.position.clone(), yaw: 0 }); g.step(1.2); out.push(`${ev.join() === id && W.current.id === id && W.view.gun.info ? 'ok  ' : 'FAIL'} ${id}: events [${ev}], in hand ${W.current.id}`) }
  g.match.toMenu(); g.step(0.2); ev.length = 0; W.setLoadout({ primary: 'smg', secondary: 'pistol' }); g.step(0.2); out.push(`${ev.length === 0 ? 'ok  ' : 'FAIL'} in the menu: events [${ev}], loadout ${g.loadout.primary}, current ${W.current.id}`)
  out.push(`live is one steady array: ${W.live === g.weapons.live && Array.isArray(W.live)}`); return out.join('\n') }))
