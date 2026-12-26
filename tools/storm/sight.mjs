// What one can see in the blizzard against what the rules say: a soldier is put at 8..26 metres, the picture is taken with and without, and the difference on the screen is compared with the same in clear weather.
// Then: the bots' limit, and that the way there and back is the same. What the marks and the crosshair tell is in STORM=1 tools/hold/markers.mjs.
//   node tools/shot.mjs --port 5226 --size 1280x720 --query "auto=1&manual=1&bots=1&god=1&seed=7&drops=0&storm=0" --script tools/storm/sight.mjs
export default async ({ run, step }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`) }; await step(1)
  const r = await run(async () => {
    const g = window.__game, { canSee, through, LOST } = await import('/src/match/sight.js'), R = g.renderer, gl = R.getContext(), V = g.THREE.Vector3; g.ai.update = () => {}; g.weather.storm = 0
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, bots = g.actors.list.filter((a) => a.isBot), b = bots.find((a) => a.team !== g.player.actor.team) || bots[0], me = g.player.actor
    // the longest open line on the ground
    let best = null; const from = new V(), to = new V(); for (const n of g.nav.nodes) { if (n.p.y > 0.3) continue; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = -Math.sin(a), z = -Math.cos(a); from.set(n.p.x, 1.64, n.p.z); let l = 0; for (const d of [8, 12, 15, 18, 22, 26]) { const f = g.physics.groundAt(n.p.x + x * d, n.p.z + z * d, 2, 3); if (!f || Math.abs(f.y) > 0.3 || ![0.3, 1, 1.7].every((h) => [-0.35, 0.35].every((w) => g.physics.lineClear(from, to.set(n.p.x + x * d - z * w, h, n.p.z + z * d + x * w), 'blocksMove')))) break; l = d } if (l === 26 && !canSee(1, from, to)) { best = { l, x: n.p.x, z: n.p.z, a, dx: x, dz: z }; break } } if (best) break }
    if (!best) return { rows: [], lim: 0 }
    for (const o of bots) if (o !== b) { o.alive = false; o.position.set(0, -50, 0) }
    const c = g.camera, eye = new V(best.x, 1.64, best.z), read = () => { const w = 260, h = 300, px = new Uint8Array(w * h * 4); R.setRenderTarget(null); gl.readPixels((W - w) >> 1, (H - h) >> 1, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px }
    const flakes = []; g.scene.traverse((o) => { if (o.name === 'snowfall') flakes.push(o) })
    let people = null; g.scene.traverse((o) => { if (o.isSkinnedMesh && !people) people = o.parent }); const hold = g.match.storm.update; let now = 0; g.match.storm.update = () => { g.weather.storm = now }
    const pic = (d, on, s) => { // the game runs for a moment, so that the soldier stands there properly; then the same picture with and without everybody
      if (on) { now = s; for (let i = 0; i < 12; i++) { me.position.set(best.x, 0, best.z); me.velocity.set(0, 0, 0); me.yaw = best.a; me.pitch = 0; b.alive = true; b.health = 100; b.position.set(best.x + best.dx * d, 0, best.z + best.dz * d); b.velocity.set(0, 0, 0); b.yaw = best.a + Math.PI; b.pitch = 0; g.step(1 / 60, 1 / 60) } }
      people.visible = on; g.viewScene.visible = false; for (const f of flakes) f.visible = false; c.position.copy(eye); c.rotation.set(0, best.a, 0, 'YXZ'); c.fov = 14; c.updateProjectionMatrix(); c.updateMatrixWorld(); g.post.render(0); g.post.render(0); const px = read(); people.visible = true; return px }
    const diff = (d, s) => { const A = pic(d, true, s), B = pic(d, false, s), l = []; for (let i = 0; i < A.length; i += 4) l.push(Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])); l.sort((a, b) => b - a); const n = Math.max(20, Math.round(260 * 300 * 0.02 * (12 / d) ** 2)); let q = 0; for (let i = 0; i < n; i++) q += l[i]; return q / n / 3 }
    const rows = []; for (const d of [8, 12, 15, 18, 22, 26]) { to.set(best.x + best.dx * d, 1.3, best.z + best.dz * d); rows.push([d, +diff(d, 0).toFixed(1), +diff(d, 1).toFixed(1), +through(1, eye, to).toFixed(3), canSee(1, eye, to), canSee(1, to, eye)]) }
    let lim = 0; for (let d = 5; d < 34; d += 0.1) { to.set(best.x + best.dx * d, 1.3, best.z + best.dz * d); if (canSee(1, eye, to)) lim = d }
    return { rows, LOST, lim, at: best }
  })
  console.log('metres | on the screen, clear and in the storm (of 255) | what comes through by the rule | seen, seen back'); for (const v of r.rows) console.log('  ' + v.join('  '))
  if (!r.rows.length) { console.log('FAIL no open line of 26 m on the map'); process.exitCode = 1; return }
  ok('in clear weather one sees everybody', r.rows.every((v) => v[1] > 25)); const at = (d) => r.rows.find((v) => v[0] === d); ok('at 12 m somebody is plain to see', at(12)[2] > 14, at(12)[2]); ok('at 22 m almost nothing is left', at(22)[2] < at(22)[1] * 0.16, `${at(22)[2]} of ${at(22)[1]}`); ok('bots lose sight between 12 and 18 m', r.lim > 12 && r.lim < 18, r.lim.toFixed(1)); ok('the same both ways', r.rows.every((v) => v[4] === v[5]))
  console.log(bad ? `FAIL ${bad}` : 'PASS all'); if (bad) process.exitCode = 1
}
