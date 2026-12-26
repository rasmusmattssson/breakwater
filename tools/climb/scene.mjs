// Big pictures from the real map: soldiers climbing, seen from a few metres away, and the same places through the player's own eyes.
//   OUT=shots/climb node tools/shot.mjs --port 5222 --query "only=world,soldiers,weapons,ui&auto=1&manual=1&bots=7&god=1&seed=7" --size 1280x720 --script tools/climb/scene.mjs
// CASE=ladder,zip,roof from outside, or CASE=eyeladder,eyezip,eyetop,eyerungs through the player's eyes: not both in one run, the outside pictures hold the camera
import { setup } from '../soldiers/lib.mjs'
const CASES = (process.env.CASE || 'ladder,zip,roof').split(','), OUT = process.env.OUT || 'shots/climb'
export default async (t) => {
  const { run, shot } = t, outside = CASES.filter((c) => !c.startsWith('eye'))
  if (outside.length && outside.length < CASES.length) throw new Error('outside pictures and own eyes need a run each')
  if (outside.length) await setup(t)
  for (const name of outside) {
    const ok = await run((name) => {
      const g = window.__game, H = window.__h, T = g.THREE, V = T.Vector3, C = g.climb; H.clear(); g.step(0.05)
      g.ai.update = (dt) => { C.update(dt); C.cables.update(dt); for (const a of H.actors) if (a.alive && a.climb) C.step(a, a.__want, dt) }
      const put = (i, p, yaw) => { const a = H.place(i, { x: p.x, y: p.y, z: p.z, yaw, ads: false }); a.__want = { up: 1, fast: false, drop: false }; return a }, cam = (p, q, fov) => H.cam(p.toArray(), q.toArray(), fov)
      if (name === 'ladder') { const l = C.ladders[4] || C.ladders[0], a = put(0, l.bottom, l.yaw), b = put(1, l.bottom, l.yaw); C.takeLadder(a, l, false); g.step(1.75); C.takeLadder(b, l, false); g.step(0.95); const m = l.line.clone().setY(l.bottom.y + 2.7); cam(m.clone().addScaledVector(l.f, -4.6).addScaledVector(l.r, 3.4).setY(l.bottom.y + 1.7), m, 48); return 1 }
      if (name === 'zip') { const l = C.lines[0], a = put(0, l.from.clone().setY(l.from.y - 2.15), l.yaw); C.takeLine(a, l); g.step(1.0); const m = a.position.clone(); m.y += 1.2; cam(m.clone().addScaledVector(l.r, -5.2).addScaledVector(l.f, 2.6).setY(m.y - 0.6), m, 46); return 1 }
      if (name === 'roof') { // up on a container: the first long edge the bots know
        const N = g.nav.nodes; let e = null, n = null; for (const q of N) for (const l of q.links) if (l.kind === 'edge' && l.n.p.y - q.p.y > 2.3 && !e && Math.abs(q.p.x) < 20 && q.p.z > -20 && q.p.z < 12 && g.physics.lineClear(new V(q.p.x, 1.5, q.p.z), new V(q.p.x - l.dir.x * 5, 1.8, q.p.z - l.dir.z * 5), 'blocksMove')) { e = l; n = q }
        const s = [-0.9, 0.9].map((x, i) => { const p = n.p.clone(); p.x += Math.abs(e.dir.z) * x; p.z += Math.abs(e.dir.x) * x; return put(i, p, Math.atan2(-e.dir.x, -e.dir.z)) }); C.tryLedge(s[0], e.dir, { far: 1.4 }); g.step(0.42); C.tryLedge(s[1], e.dir, { far: 1.4 }); g.step(0.40)
        const m = n.p.clone(); m.y += 1.75; const side = new V(e.dir.z, 0, -e.dir.x); cam(m.clone().addScaledVector(e.dir, -4.6).addScaledVector(side, 2.6).setY(n.p.y + 1.7), m, 48); return s.map((a) => a.climb?.kind).join() }
    }, name)
    console.log(name, ok); await run(() => window.__game.step(1e-6, 1e-6)); await run(() => { window.__still = true }); await t.page.screenshot({ path: `${OUT}/map-${name}.png` }); console.log('saved', `${OUT}/map-${name}.png`)
  }
  for (const name of CASES.filter((c) => c.startsWith('eye'))) {
    if (name === 'eyerungs') { // hands at rest on the map's own rungs: low and near the top of ladders 4 and 6, one sheet
      await run(() => { const g = window.__game; g.match.state = 'playing'; for (const b of g.actors.list) if (b.isBot) { b.alive = false; b.position.set(0, -60, 0) } const c = (window.__sheet = document.createElement('canvas')); c.width = 1600; c.height = 900 })
      for (const [i, [n, y]] of [[4, 0.9], [4, 4.1], [6, 0.5], [6, 1.2]].entries()) console.log(await run(([i, n, y]) => {
        const g = window.__game, C = g.climb, a = g.player.actor, l = C.ladders[n], V = g.THREE.Vector3; g.input.clear(); g.actors.spawn(a, { position: l.bottom.clone(), yaw: l.yaw }); a.pitch = 0.12; g.step(0.4); C.takeLadder(a, l, false); g.input.set('forward', true); let t = 0; while (a.climb && a.climb.y < y && t < 8) { g.step(1 / 60); t += 1 / 60 } g.input.set('forward', false); g.step(0.8)
        window.__sheet.getContext('2d').drawImage(g.renderer.domElement, (i % 2) * 800, Math.floor(i / 2) * 450, 800, 450)
        // the drawn rung nearest to each hand, found by looking for metal with rays
        const c = a.climb, out = []; for (const k of ['hL', 'hR']) { const h = c.grip[k].p, ray = new g.THREE.Raycaster(); let best = 9, dy = 0; for (let q = -0.16; q <= 0.16; q += 0.004) { ray.set(new V(h.x, h.y + q, h.z).addScaledVector(l.f, -0.2), l.f); ray.far = 0.24; const x = ray.intersectObject(g.world.root, true).find((m) => m.distance > 0.1); if (x && Math.abs(q) < best) { best = Math.abs(q); dy = q } } out.push(`${k} ${best > 1 ? 'no rung found' : 'rung ' + (dy * 100).toFixed(1) + ' cm from the grip'}`) }
        return `ladder ${n}, ${c.y.toFixed(2)} m up of ${l.H.toFixed(2)}: ${out.join(', ')}`
      }, [i, n, y]))
      const url = await run(() => window.__sheet.toDataURL('image/png')); (await import('node:fs')).writeFileSync(`${OUT}/map-rungs.png`, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', `${OUT}/map-rungs.png`); continue
    }
    await run((name) => {
      const g = window.__game, V = g.THREE.Vector3, C = g.climb, a = g.player.actor; g.match.state = 'playing'; for (const b of g.actors.list) if (b.isBot) { b.alive = false; b.position.set(0, -60, 0) }
      const put = (p, yaw, pitch = 0) => { g.input.clear(); g.actors.spawn(a, { position: p.clone(), yaw }); a.pitch = pitch; g.step(0.8) }, hold = (k, on) => g.input.set(k, on)
      if (name === 'eyeladder') { const l = C.ladders[4] || C.ladders[0]; put(l.bottom.clone().addScaledVector(l.f, -0.8), l.yaw, 0.35); hold('forward', true); g.step(2.1) }
      if (name === 'eyezip') { const l = C.lines[0]; put(l.from.clone().setY(l.from.y - 2.15), l.yaw, 0.12); C.takeLine(a, l); g.step(1.0) }
      if (name === 'eyetop') { const l = C.ladders[4] || C.ladders[0]; put(l.top.clone().addScaledVector(l.f, 0.3), l.yaw + Math.PI, -0.2) }
    }, name)
    await t.page.screenshot({ path: `${OUT}/map-${name}.png` }); console.log('saved', `${OUT}/map-${name}.png`)
  }
}
