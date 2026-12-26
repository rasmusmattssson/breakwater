// Triangles and draw calls while the ship's guns fire: 15 bots, the view turning, on the deck, on the quay and where the shells land.
//   node tools/shot.mjs --port 5225 --query "auto=1&manual=1&mode=hold&seed=7&god=1" --script tools/hold/peak.mjs
export default async ({ run }) => {
  for (const [name, x, y, z, tx, tz] of [['deck', 14, 2.2, 22.6, 0, -24], ['quay', 0, 0, 14, 8, -10], ['target', 6, 0, -16, 0, -24], ['bridge', 0, 7.4, 26, -8, 6]]) {
    const r = await run(([x, y, z, tx, tz]) => {
      const g = window.__game, i = g.renderer.info.render, me = g.player.actor, gun = g.match.guns, p = g.match.hold.places[0], out = [], look = () => { g.player.actor.yaw += 0.35; g.step(1 / 60); return [i.triangles, i.calls] }
      g.match.timeLeft = 900; g.actors.spawn(me, { position: new g.THREE.Vector3(x, y, z), yaw: 0 }); g.step(0.5); for (let k = 0; k < 18; k++) out.push([...look(), 0])
      p.owner = 'blue'; p.level = 1; const c = gun.console, bot = g.actors.list.find((a) => a.team === 'blue' && a.isBot); g.actors.spawn(bot, { position: new g.THREE.Vector3(c.x, c.y, c.z + 0.5), yaw: 0 }); g.time.now += gun.wait + 0.1 // the clock jumps, so the guns are loaded
      let ok = false; for (let k = 0; k < 200 && !ok; k++) { bot.position.set(c.x, c.y, c.z + 0.5); ok = gun.order(bot, tx, tz) || gun.shells.length > 0; g.step(1 / 60) } for (let k = 0; k < 330; k++) out.push([...look(), 1])
      const top = (f, n) => Math.max(...out.filter((o) => o[2] === f).map((o) => o[n])); return { ok, before: [top(0, 0), top(0, 1)], during: [top(1, 0), top(1, 1)] }
    }, [x, y, z, tx, tz])
    console.log(name, JSON.stringify(r))
  }
}
