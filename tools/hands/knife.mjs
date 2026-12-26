// The knife attack at many moments, in the player's view. AT: parts of the whole attack (0.66 s; it hits at .26). RUN=1 starts from a sprint.
// GUN=ar AT=.05,.11,.16,.21,.26,.33,.42,.5 TAG=-x node tools/shot.mjs --port 5214 --size 1200x675 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/hands/knife.mjs
export default async ({ run, set, page }) => {
  const at = (process.env.AT || '.05,.11,.16,.21,.26,.33,.42,.5').split(',').map(Number), tag = process.env.TAG || '', dir = process.env.DIR || 'shots/hands/wip'
  const go = (s, dt = 1 / 240) => run(([a, b]) => window.__game.step(a, b), [s, dt])
  for (const id of (process.env.GUN || 'ar').split(',')) {
    await run((id) => { const g = window.__game, sec = id === 'pistol'; g.weapons.setLoadout({ primary: sec ? 'ar' : id, secondary: 'pistol' }); g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(-20, 0, 6), yaw: -0.9 }) }, id)
    if (id === 'pistol') { await set('weapon2', true); await go(0.05); await set('weapon2', false) }
    await go(1.4, 1 / 60)
    if (process.env.RUN) { await set('forward', true); await set('sprint', true); await go(0.7, 1 / 60) }
    await set('melee', true); await go(1 / 240); await set('melee', false)
    let p = 0
    for (const a of at) { await go((a - p) * 0.66); p = a; await page.screenshot({ path: `${dir}/knife-${id}-${String(Math.round(a * 100)).padStart(2, '0')}${tag}.png` }) }
    console.log(id, 'part of the attack at the last picture', await run(() => (1 - window.__game.weapons.state.melee).toFixed(3)))
    if (process.env.RUN) { await set('forward', false); await set('sprint', false) }
    await go(1.5, 1 / 60)
  }
}
