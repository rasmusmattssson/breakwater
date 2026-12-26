// What climbing costs to draw, in the whole game on the real map: the same view with and without own arms, cables and handles.
//   node tools/shot.mjs --port 5222 --query "auto=1&manual=1&bots=15&god=1&seed=7&intro=0" --size 1280x720 --script tools/climb/cost.mjs
export default async ({ run }) => console.log(await run(() => {
  const g = window.__game, C = g.climb, a = g.player.actor, V = g.THREE.Vector3, out = []; g.match.state = 'playing'; g.match.update = () => {}; a.protectedUntil = 1e9
  const count = () => { g.step(1e-5, 1e-5); const i = g.renderer.info; i.autoReset = false; i.reset(); g.step(1e-5, 1e-5); const r = [i.render.calls, i.render.triangles]; i.autoReset = true; return r }
  const cables = g.scene.children.filter((o) => /zip|cable/i.test(o.name)), arms = g.scene.getObjectByName('climbing-arms')
  const look = (name) => { const full = count(), was = [...cables, arms].map((o) => [o, o?.parent]); for (const [o, p] of was) p?.remove(o); const less = count(); for (const [o, p] of was) p?.add(o); out.push(`${name}: ${full[0]} calls, ${(full[1] / 1e6).toFixed(2)} M triangles; of these climbing ${full[0] - less[0]} calls, ${((full[1] - less[1]) / 1e3).toFixed(0)} k`) }
  const l = C.lines[0]; g.actors.spawn(a, { position: l.from.clone().setY(l.from.y - 2.15), yaw: l.yaw }); g.step(0.3); look('at the zipline'); C.takeLine(a, l); for (let i = 0; i < 50; i++) g.step(1 / 60); look('on the zipline')
  for (let i = 0; i < 200 && a.climb; i++) g.step(1 / 60); const d = C.ladders.reduce((m, q) => q.H > m.H ? q : m); g.actors.spawn(a, { position: d.bottom.clone(), yaw: d.yaw }); g.step(0.3); C.takeLadder(a, d, false); g.input.clear(); for (let i = 0; i < 50; i++) g.step(1 / 60); look('on the highest ladder')
  a.yaw += Math.PI; g.step(1 / 60); look('there, looking out over the map')
  return `cables found ${cables.length}, arms ${!!arms}\n` + out.join('\n')
}))
