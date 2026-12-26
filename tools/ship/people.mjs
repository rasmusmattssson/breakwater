// Is everybody easy to see inside? Puts soldiers of both teams in the rooms and takes pictures from the doorways.
//   node tools/shot.mjs --port 5224 --query "auto=1&manual=1&god=1&bots=9&seed=7" --script tools/ship/people.mjs      -> shots/ship/<TAG>-people-<name>.png
const D = 3.84, U = 6.54, V = {
  A: [[-3.9, D, 28.9], [1.2, 3.0, 25.2], [[2.9, 2.2, 24.4], [3.4, 2.2, 27.2], [-0.6, 2.2, 27.3], [1.9, 2.2, 28.6]]], Afront: [[0, D, 22.4], [0, 3.0, 27.5], [[-2.6, 2.2, 28.4], [2.8, 2.2, 27.0], [-3.3, 2.2, 25.6]]],
  W: [[-5.0, D, 28.7], [-9.0, 3.0, 25.6], [[-10.6, 2.2, 25.2], [-6.6, 2.2, 25.6], [-10.8, 2.2, 28.6]]], E: [[5.0, D, 28.7], [9.0, 3.0, 25.6], [[10.6, 2.2, 25.2], [6.6, 2.2, 25.6], [10.8, 2.2, 28.6]]], B: [[-2.8, U, 28.1], [1.0, 5.9, 25.0], [[1.2, 4.9, 25.7], [-0.6, 4.9, 25.6]]] }
export default async ({ page, run }) => {
  if (process.env.FLIP) await run(() => { window.__flip = true }) // the two teams change places
  for (const [n, [p, t, who]] of Object.entries(V)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(n)) continue
    await run(([p, t, who]) => {
      const g = window.__game, c = g.camera, all = g.actors.list.filter((a) => a !== g.player && a.position), far = [0, -40, 0], reds = all.filter((a) => a.team === 'red'), blues = all.filter((a) => a.team !== 'red'), order = []; for (let i = 0; i < Math.max(reds.length, blues.length); i++) { if (reds[i]) order.push(reds[i]); if (blues[i]) order.push(blues[i]) } if (window.__flip) order.push(order.shift())
      const put = () => order.forEach((a, i) => { const q = who[i] || far; a.position.set(...q); a.velocity?.set?.(0, 0, 0); if (who[i]) a.yaw = Math.atan2(q[0] - p[0], q[2] - p[2]) + i * 0.7 }), aim = () => { c.position.set(...p); c.up.set(0, 1, 0); c.lookAt(...t); c.fov = 66; c.updateProjectionMatrix(); c.updateMatrixWorld() }
      for (let i = 0; i < 4; i++) { put(); g.step(1 / 60); put() } g.uiRoot.style.display = 'none'; g.viewScene.visible = false; for (let i = 0; i < 2; i++) { g.world.update(1 / 60); aim(); g.post.render(1 / 60) }
    }, [p, t, who]); await page.screenshot({ path: `shots/ship/${process.env.TAG || 'now'}-people-${n}.png` })
  }
  console.log(await run(() => window.__game.actors.list.filter((a) => a.position.y > 0).slice(0, 4).map((a) => [a.team, a.position.toArray().map((v) => +v.toFixed(1)), Object.keys(a).slice(0, 12).join(' ')].join(' | ')).join('\n')))
}
