// The blizzard from the player's eyes, at the five places where the speed is measured. S=0,0.5,1 strengths, AT=quay,yard picks some, BOTS=1 puts two soldiers at 10, 15 and 25 m.
//   node tools/shot.mjs --port 5226 --query "auto=1&manual=1&bots=0&god=1&seed=7" --script tools/storm/view.mjs
const P = { quay: [4.2, 3.8, 31, 0], yard: [-43, 1.6, 8.6, 270], deck: [-33.4, 3.8, 29.4, 315], woods: [-10, 2.2, -44, 200], warehouse: [0, 1.6, 6, 40], lane: [-24.5, 1.6, 4.4, 0], gate: [0, 1.6, -22, 0], door: [-8, 1.6, 0, 90] }
export default async ({ run, step, shot }) => {
  const list = (process.env.AT || Object.keys(P).join()).split(','), S = (process.env.S || '1').split(',').map(Number)
  await step(0.5)
  if (process.env.BOTS) await run(() => { const g = window.__game; g.ai.update = () => {}; window.__stand = g.actors.list.filter((a) => a.team === 'red').slice(0, 5) })
  for (const n of list) for (const s of S) {
    await run(([p, s]) => { const g = window.__game, a = g.player.actor; window.__s = s; if (!window.__held) { window.__held = true; const o = g.match.storm.update; g.match.storm.update = () => { g.weather.storm = window.__s } } a.position.set(p[0], p[1] - 1.6, p[2]); a.velocity.set(0, 0, 0); a.yaw = p[3] * Math.PI / 180; a.pitch = 0 }, [P[n], s])
    for (let i = 0; i < (process.env.T ? 1 : 8); i++) { await step(0.1); await run((p) => { const a = window.__game.player.actor; a.position.set(p[0], p[1] - 1.6, p[2]); a.velocity.set(0, 0, 0)
      ;(window.__stand || []).forEach((b, i) => { const d = [8, 12, 16, 20, 26][i], y = a.yaw + [0.36, 0.2, 0.06, -0.07, -0.19][i], x = p[0] - Math.sin(y) * d, z = p[2] - Math.cos(y) * d, f = window.__game.physics.groundAt(x, z, p[1] + 0.5, 6); b.position.set(x, f ? f.y : 0, z); b.velocity.set(0, 0, 0); b.yaw = a.yaw + Math.PI; b.health = 100; b.pitch = 0 }) }, P[n]) }
    await shot(`storm/${process.env.TAG || ''}${n}-${s}`)
  }
}
