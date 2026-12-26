// First-person pictures. GUN=ar,smg SET=hip,ads,sprint,fire,reload node tools/shot.mjs --port 5183 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/weapons/fp.mjs
export default async ({ run, step, set, shot, page }) => {
  // LOOKS="ar:sight=dot,mag=big smg:sight=iron" does many in one page load: fp-ar-ads-dot-big.png and so on
  const read = (t) => (t ? Object.fromEntries(t.split(',').map((p) => p.split('='))) : {}), looks = process.env.LOOKS ? process.env.LOOKS.split(' ').map((l) => { const [id, t] = l.split(':'), p = read(t); return { id, parts: p, tag: Object.values(p).map((v) => '-' + v).join('') } }) : (process.env.GUN || 'ar').split(',').map((id) => ({ id, parts: read(process.env.PARTS), tag: process.env.TAG || '' }))
  const sets = (process.env.SET || 'hip,ads').split(',') // PARTS="sight=dot,muzzle=silencer,mag=big"
  const go = (s, dt = 1 / 60) => run(([a, b]) => window.__game.step(a, b), [s, dt])
  for (const { id, parts, tag } of looks) {
    await run(([id, parts]) => { const g = window.__game; const sec = id === 'pistol' || id === 'revolver'; if (id === 'snowball' || id === 'firework') { g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(-20, 0, 6), yaw: -0.9 }); g.weapons.giveSpecial(id); return } g.weapons.setLoadout({ primary: sec ? 'ar' : id, secondary: sec ? id : 'pistol', parts: { [id]: parts } }); g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(-20, 0, 6), yaw: -0.9 }) }, [id, parts])
    if (id === 'pistol' || id === 'revolver') { await set('weapon2', true); await go(0.05); await set('weapon2', false) }
    await go(1.4)
    const pic = async (n) => { await go(1 / 60); await page.screenshot({ path: `${process.env.DIR || "shots/weapons"}/fp-${id}-${n}${tag}.png` }) }
    for (const s of sets) {
      if (s === 'hip') await pic('hip')
      if (s === 'ads') { await set('ads', true); await go(0.7); await pic('ads'); await set('ads', false); await go(0.5) }
      if (s === 'sprint') { await set('forward', true); await set('sprint', true); await go(0.62); await pic('sprint'); await set('forward', false); await set('sprint', false); await go(0.6) }
      if (s === 'fire') { await set('fire', true); await go(id === 'ar' || id === 'smg' ? 0.36 : 0.05); await pic('fire'); await set('fire', false); await go(1.5) }
      if (s.startsWith('reload') || s.startsWith('empty')) {
        const at = s.split('@').slice(1).map(Number), empty = s.startsWith('empty')
        await run(([id, empty]) => { const a = window.__game.weapons.ammo[id]; a.mag = empty ? 0 : 3; window.__game.weapons.state.locked = empty && id !== 'shotgun' && id !== 'sniper' }, [id, empty])
        if (!empty) { await set('reload', true); await go(1 / 60); await set('reload', false) } else await go(0.2)
        let prev = 0; const total = await run(() => window.__game.weapons.state.reload?.dur || 1)
        for (const a of at) { await go((a - prev) * total); prev = a; await pic(`${empty ? 'empty' : 'reload'}${Math.round(a * 100)}`) }
        await go(4)
      }
      if (s.startsWith('cycle')) { const at = s.split('@').slice(1).map(Number); await set('fire', true); await go(1 / 60); await set('fire', false); let p = 0; for (const a of at) { await go(a - p); p = a; await pic(`cycle${Math.round(a * 100)}`) } await go(2) }
      if (s === 'slide') { await set('forward', true); await set('sprint', true); await go(0.8); await set('crouch', true); await go(0.02); await set('crouch', false); await go(0.25); await pic('slide'); await set('forward', false); await set('sprint', false); await go(1.2) }
      if (s === 'air') { await set('jump', true); await go(0.02); await set('jump', false); await go(0.12); await pic('air'); await go(0.45); await pic('land'); await go(0.8) }
      if (s === 'strafe') { await set('right', true); await go(0.5); await pic('strafe'); await set('right', false); await go(0.6) }
      if (s === 'equip') { const sec = id === 'pistol' || id === 'revolver', a = sec ? 'weapon1' : 'weapon2', b = sec ? 'weapon2' : 'weapon1'; await set(a, true); await go(0.02); await set(a, false); await go(0.1); await pic('holster'); await go(0.9); await set(b, true); await go(0.02); await set(b, false); for (const [i, t] of [0.22, 0.12, 0.12].entries()) { await go(t); await pic('equip' + i) } await go(1) }
      if (s === 'knife') { await set('melee', true); await go(0.02); await set('melee', false); for (let i = 0; i < 4; i++) { await go(0.085); await pic(`knife${i}`) } await go(1) }
      if (s === 'nade') { await set('grenade', true); await go(0.25); await pic('nade0'); await go(0.6); await pic('nade1'); await set('grenade', false); await go(0.09); await pic('nade2'); await go(0.12); await pic('nade3'); await go(3.5) }
    }
  }
}
