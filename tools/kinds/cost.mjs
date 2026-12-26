// What the two kinds cost in the whole game: the frame in which one is seen for the first time, draw calls and triangles, and the time of a frame with and
// without both nutcrackers close by, in turns (A B A B ...) in the same page, so that a busy computer hurts both alike. Times mean something only when nothing else runs.
//   node tools/shot.mjs --port 5227 --size 1512x900 --dpr 2 --query "auto=1&manual=1&bots=15&god=1&seed=7&kinds=scout" --script tools/kinds/cost.mjs
export default async ({ run, shot }) => {
  let bad = 0; const say = (ok, t) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${t}`); if (!ok) bad++ }
  const r = await run(async () => {
    const g = window.__game, R = g.renderer, gl = R.getContext(), px = new Uint8Array(4), c = g.camera, T = g.THREE, sync = () => { R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }, mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1]
    if (!g.match.kinds) { const { createKinds } = await import('/src/match/kinds.js'); g.match.kinds = createKinds(g, g.match) }
    g.ai.update = () => {}; g.step(1.5, 1 / 60); const bots = g.actors.list.filter((a) => a.isBot), out = { first: {} }
    const me = [-24, 1.62, 1.2]; g.player.update = () => { c.position.set(...me); c.rotation.set(0, 0, 0, 'YXZ'); c.fov = 70; c.updateProjectionMatrix(); c.updateMatrixWorld() }
    const place = (a, x, z, yaw, kind) => { a.alive = false; if (kind === 'nutcracker') g.match.kinds.next.add(a); a.weaponId = kind === 'scout' ? 'sniper' : 'ar'; const q = g.physics.groundAt(x, z, 3, 9); g.actors.spawn(a, { position: new T.Vector3(x, q ? q.y : 0, z), yaw }); a.velocity.set(0, 0, 0); return a.kind }
    const frame = () => { const m = R.info.memory, p0 = R.info.programs.length, t0 = m.textures, s = performance.now(); g.step(1 / 60, 1 / 60); sync(); return { ms: performance.now() - s, programs: R.info.programs.length - p0, textures: m.textures - t0 } }
    bots.forEach((a, i) => place(a, 30 + (i % 4), 6 + i, 0)); const calm = []; for (let i = 0; i < 40; i++) calm.push(frame().ms); out.calm = mid(calm)
    const first = (n, fn) => { fn(); out.first[n] = [frame(), frame(), frame()] }
    first('ordinary soldier', () => place(bots[0], -25.5, -4, 2.8)); first('scout', () => { out.k1 = place(bots[1], -23.6, -4, 2.8, 'scout') }); first('scout, other team', () => place(bots[8], -22.4, -4, 2.8, 'scout'))
    first('nutcracker', () => { out.k2 = place(bots[2], -25, -4.6, 2.9, 'nutcracker') }); first('nutcracker, other team', () => place(bots[9], -22.6, -4.6, 3.4, 'nutcracker')); first('far away', () => { me[2] = 22 }); me[2] = 1.2
    // now both nutcrackers stand close by; in every other turn two ordinary soldiers stand there instead
    const log = {}, passes = () => { const old = R.renderBufferDirect, m = new Map(); R.renderBufferDirect = function (cam, sc, geo, mat, o, gr) { let q = o; while (q.parent && q.parent.type !== 'Scene') q = q.parent; const t = R.getRenderTarget(), k = `${q.name || q.type}/${o.name || o.type}${o.isInstancedMesh ? `[${o.count}]` : ''} in ${cam.isOrthographicCamera ? 'shadow' : t ? `${t.width}x${t.height}` : 'screen'}`; m.set(k, (m.get(k) || 0) + 1); return old.call(this, cam, sc, geo, mat, o, gr) }; g.step(1 / 60, 1 / 60); R.renderBufferDirect = old; return m }
    const info = () => { R.info.autoReset = false; R.info.reset(); g.step(1 / 60, 1 / 60); const o = { calls: R.info.render.calls, tris: R.info.render.triangles }; R.info.autoReset = true; return o }
    const two = [[bots[2], -25, 2.9], [bots[9], -22.6, 3.4]], set = (kind) => { for (const [a, x, yaw] of two) place(a, x, -4.6, yaw, kind); for (let i = 0; i < 4; i++) frame() }, tt = { A: [], B: [] }, cpu = { A: [], B: [] }
    for (let q = 0; q < 14; q++) for (const [n, k] of q % 2 ? [['A', undefined], ['B', 'nutcracker']] : [['B', 'nutcracker'], ['A', undefined]]) { set(k); if (q === 3) { out[n] = info(); log[n] = passes() } sync(); const s = performance.now(); for (let f = 0; f < 8; f++) g.step(1 / 60, 1 / 60); const e = performance.now(); sync(); tt[n].push((performance.now() - s) / 8); cpu[n].push((e - s) / 8); await new Promise((r) => setTimeout(r, 5)) }
    out.ms = { A: mid(tt.A), B: mid(tt.B), pairs: mid(tt.B.map((b, i) => b - tt.A[i])), cpu: mid(cpu.B.map((b, i) => b - cpu.A[i])) }; out.more = [...log.B].map(([k, v]) => [k, v - (log.A.get(k) || 0)]).concat([...log.A].filter(([k]) => !log.B.has(k)).map(([k, v]) => [k, -v])).filter((x) => x[1]); set('nutcracker'); g.step(0.5, 1 / 60); return out
  })
  await shot('cost'); console.log(`a calm frame ${r.calm.toFixed(1)} ms; kinds: ${r.k1}, ${r.k2}`)
  for (const [n, f] of Object.entries(r.first)) console.log(`  first ${n.padEnd(24)} ${f.map((x) => `${x.ms.toFixed(1)} ms${x.programs ? ` +${x.programs} programs` : ''}${x.textures ? ` +${x.textures} pictures` : ''}`).join(', ')}`)
  const worst = Math.max(...Object.entries(r.first).filter(([n]) => /scout|nut/.test(n)).map(([, f]) => Math.max(...f.map((x) => x.ms)))), made = Object.entries(r.first).filter(([n]) => /scout|nut/.test(n)).reduce((s, [, f]) => s + f.reduce((q, x) => q + x.programs, 0), 0)
  say(!made, `no program is made when a scout or a nutcracker is seen for the first time (${made}); longest first frame ${worst.toFixed(1)} ms against ${r.calm.toFixed(1)}`)
  console.log(`both nutcrackers close by instead of two soldiers: calls ${r.A.calls} -> ${r.B.calls}, triangles ${r.A.tris} -> ${r.B.tris}`)
  if (process.env.WHERE) for (const [k, v] of r.more) console.log(`    ${v > 0 ? '+' : ''}${v} ${k}`)
  say(r.B.calls - r.A.calls <= 6, `at most 6 draw calls more (${r.B.calls - r.A.calls})`); say(r.B.calls < 320 && r.B.tris < 2.3e6, 'under 320 calls and 2.3 million triangles')
  say(r.ms.pairs <= 0.7, `time of a frame ${r.ms.A.toFixed(2)} -> ${r.ms.B.toFixed(2)} ms, median difference ${r.ms.pairs.toFixed(2)} ms (of it in JavaScript ${r.ms.cpu.toFixed(2)})`); console.log(bad ? `FAIL ${bad}` : 'PASS all')
}
