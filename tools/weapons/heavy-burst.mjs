// The heaviest view of the map (the ship's deck, over the port) with 15 soldiers in the picture, each launcher in the hands and bursts going off in front of the camera.
//   node tools/shot.mjs --port 5223 --query "auto=1&manual=1&seed=7&god=1&bots=15" --script tools/weapons/heavy-burst.mjs       AT=x,y,z
export default async ({ run }) => {
  const at = (process.env.AT || '-33.4,3.8,29.4').split(',').map(Number), rows = []
  await run(() => { const g = window.__game; g.step(6); g.ai.update = () => {}; g.match.timeLeft = 9999
    window.look = (p, yaw, dt = 1 / 60) => { const c = g.camera, i = g.renderer.info, r = [0, 0]; g.viewScene.visible = true; c.fov = 62; c.updateProjectionMatrix(); for (let k = 0; k < 2; k++) { g.world.update(dt); g.soldiers?.update?.(dt); c.position.set(...p); c.rotation.set(0, yaw, 0, 'YXZ'); c.updateMatrixWorld(); g.weapons.update?.(0); g.fx.update(dt); c.position.set(...p); c.rotation.set(0, yaw, 0, 'YXZ'); c.updateMatrixWorld(); i.reset(); const t0 = performance.now(); g.post.render(dt); r[2] = Math.max(r[2] || 0, performance.now() - t0); r[0] = Math.max(r[0], i.render.triangles); r[1] = Math.max(r[1], i.render.calls) } return r } })
  for (const id of ['ar', 'lmg', 'revolver', 'snowball', 'firework']) rows.push(await run(({ id, p }) => {
    const g = window.__game, V = g.THREE.Vector3, me = g.player.actor; g.events.emit('match:state', { state: 'countdown' }); me.alive = true
    if (id === 'snowball' || id === 'firework') g.weapons.giveSpecial(id); else g.weapons.setLoadout(id === 'revolver' ? { primary: 'ar', secondary: id, own: true } : { primary: id, secondary: 'pistol', own: true })
    g.step(1.6); if (id === 'revolver') { g.input.active = true; g.input.set('swap', true); g.step(0.1); g.input.set('swap', false); g.step(1.5) }
    let best = null; for (let k = 0; k < 16; k++) { const y = k * Math.PI / 8, r = look(p, y); if (!best || r[0] > best.r[0]) best = { y, r } }
    const y = best.y, f = [-Math.sin(y), -Math.cos(y)]; let i = 0; for (const a of g.actors.list) if (a.isBot) { const d = 6 + i * 1.6, s = ((i % 5) - 2) * d * 0.16; a.alive = true; a.position.set(p[0] + f[0] * d - f[1] * s, p[1] - 1.64, p[2] + f[1] * d + f[0] * s); a.velocity?.set(0, 0, 0); i++ }
    for (let k = 0; k < 20; k++) look(p, y)
    const still = look(p, y), peak = [0, 0], after = []
    // four rockets and eight snowballs that burst in the same quarter of a second, a full sky behind them
    for (let k = 0; k < 12; k++) { const d = 7 + (k % 4) * 3, s = ((k % 5) - 2) * 1.6, o = new V(p[0] + f[0] * d - f[1] * s, p[1] + 0.3, p[2] + f[1] * d + f[0] * s); g.events.emit('launch:burst', { shooter: me, weaponId: k % 3 ? 'snowball' : 'firework', point: o, normal: new V(-f[0], 0, -f[1]), dir: new V(f[0], 0, f[1]), surface: 'metal', actor: null, air: k === 9, hits: 0 }) }
    for (let k = 0; k < 24; k++) g.weapons.launch({ shooter: me, weaponId: k % 2 ? 'snowball' : 'firework', origin: new V(p[0], p[1] + 3, p[2]), dir: new V(f[0], 0.5 + k * 0.05, f[1]) })
    for (let k = 0; k < 40; k++) { const r = look(p, y); peak[0] = Math.max(peak[0], r[0]); peak[1] = Math.max(peak[1], r[1]); after.push(r[2]) }
    return { id: g.weapons.current.id, still, peak, yaw: Math.round(y * 57.3), ms: after.sort((a, b) => a - b).at(-3) }
  }, { id, p: at }))
  for (const r of rows) console.log(`${r.id.padEnd(9)} yaw ${r.yaw}  still ${(r.still[0] / 1e6).toFixed(3)}M ${r.still[1]}   bursts ${(r.peak[0] / 1e6).toFixed(3)}M ${r.peak[1]}   +${r.peak[0] - r.still[0]} triangles, +${r.peak[1] - r.still[1]} calls`)
  const W = [Math.max(...rows.map((r) => r.peak[0])), Math.max(...rows.map((r) => r.peak[1]))]; console.log(`${W[0] < 2e6 && W[1] < 320 ? 'PASS' : 'FAIL'} ${(W[0] / 1e6).toFixed(3)}M ${W[1]}`)
}
