// The bell in the church tower: shoots at it, looks whether it swings, tolls and is heard, and what a grenade and a miss do.
//   node tools/shot.mjs --port 5231 --query "auto=1&manual=1&seed=7&god=1&bots=0&village=1" --script tools/village/bell.mjs
export default async ({ run }) => {
  const r = await run(() => {
    const g = window.__game, V = g.THREE.Vector3, tolls = [], hits = []; g.events.on('bell:toll', (e) => tolls.push([+g.time.now.toFixed(2), +e.strength.toFixed(2)])); g.events.on('impact', (e) => hits.push([e.surface, ...e.point.toArray().map((v) => +v.toFixed(2))]))
    g.step(1); const bell = g.world.root.getObjectByName('village life')?.children.find((o) => o.type === 'Group'), from = new V(0, 1.64, -57), to = new V(0, 8.8, -71.2), dir = to.clone().sub(from).normalize()
    const out = {}, shoot = (d) => { hits.length = 0; g.combat.fire({ shooter: g.player.actor, weaponId: 'ar', origin: from.clone(), dirs: [d.clone()] }) }
    out.missed = (shoot(new V(0.25, 0.4, -1).normalize()), g.step(0.05), tolls.length); shoot(dir); g.step(0.05); out.hits = hits.slice(0, 3); out.first = [...tolls]; let most = 0; for (let i = 0; i < 240; i++) { g.step(1 / 60); most = Math.max(most, Math.hypot(bell.rotation.x, bell.rotation.z)) } out.swing = +most.toFixed(3); out.after4s = [...tolls]
    for (let i = 0; i < 900; i++) g.step(1 / 60); out.after19s = tolls.length; out.still = +Math.hypot(bell.rotation.x, bell.rotation.z).toFixed(4); return out
  })
  console.log(JSON.stringify(r))
}
