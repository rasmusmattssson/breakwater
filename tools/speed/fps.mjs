// Pictures per second in the running game, bots fighting, at the five heavy places, looking slowly around. Needs a quiet computer.
//   node tools/shot.mjs --port 5228 --size 1512x900 --dpr 2 --query "auto=1&bots=15&god=1&seed=7" --script tools/speed/fps.mjs     add &q=auto for Automatic
//   With &q=auto and a --size so large that High is too slow (2560x1600) it shows how Automatic behaves in real play: "changes" = how many times it changed size at that place. TURNS=2 goes round twice.
export default async ({ run }) => {
  await run(() => { const g = window.__game, c = g.camera, F = window.F = { at: null, t: 0, gaps: [], sizes: [] }, upd = g.player.update; g.match.timeLeft = 9999; g.match.scoreLimit = 1e9; let last = 0
    g.player.update = (d) => { if (!F.at) return upd(d); const [x, y, z, yaw] = F.at; F.t += d; c.position.set(x, y, z); c.rotation.set(0, yaw * Math.PI / 180 + Math.sin(F.t * 1.5) * 0.5, 0, 'YXZ'); c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld() }
    const set = g.post.setScale; g.post.setScale = (k) => { F.sizes.push(+k.toFixed(2)); set(k) }; const draw = g.post.render; g.post.render = (dt) => { const n = performance.now(); F.gaps.push(n - last); last = n; draw(dt) } })
  let bad = 0; const turns = +process.env.TURNS || 1
  for (let turn = 0; turn < turns; turn++) for (const [n, ...at] of [['quay', 4.2, 3.8, 31, 0], ['yard', -43, 1.6, 8.6, 270], ['deck', -33.4, 3.8, 29.4, 315], ['woods', -10, 2.2, -44, 200], ['warehouse', 0, 1.6, 6, 40]]) {
    await run((at) => { window.F.at = at; window.F.t = 0 }, at); await new Promise((r) => setTimeout(r, 1500)); await run(() => { window.F.gaps.length = 0 }); await new Promise((r) => setTimeout(r, 7000))
    const r = await run(() => { const g = window.F.gaps.slice(1), s = [...g].sort((a, b) => a - b), sum = g.reduce((a, b) => a + b, 0); return { fps: +(1000 * g.length / sum).toFixed(1), late: g.filter((x) => x > 25).length, of: g.length, worst: +s.at(-1).toFixed(0), scale: +window.__game.post.scale.toFixed(3), changes: window.F.sizes.splice(0) } })
    if (r.fps < 58.5) bad++; console.log(r.fps >= 58.5 ? 'PASS' : 'FAIL', n.padEnd(10), JSON.stringify(r))
  }
  if (bad) process.exitCode = 1
}
