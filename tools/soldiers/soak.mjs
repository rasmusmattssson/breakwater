// A whole match for SECS simulated seconds (default 120), then three restarts: errors, leaks, floating or sunken bodies, cost.
export default async ({ run, page }) => {
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
  await run(async () => {
    const B = (await import('/src/soldiers/rig.js')).B, g = window.__game, S = g.soldiers, T = g.THREE; g.match.scoreLimit = 9999; if ('timeLeft' in g.match) g.match.timeLeft = 9999
    const K = (window.__s = { ms: 0, max: 0, n: 0, upd: 0, times: [], kills: 0, shots: 0, bad: [], rest: [], propped: [], far: [], live: [], maxCorpses: 0, spawnless: 0 })
    g.events.on('kill', () => K.kills++); g.events.on('shot', () => K.shots++)
    const up = S.update.bind(S); S.update = (dt) => { const t = performance.now(); up(dt); const e = performance.now() - t; K.ms += e; K.n++; K.upd += S.stats.updates; K.max = Math.max(K.max, e); K.times.push(e); K.maxCorpses = Math.max(K.maxCorpses, S.corpses.length) }
    // the skin itself, not the physics spheres: how far the drawn surface is from the ground under it
    const v = new T.Vector3(), skin = (b) => {
      b.skel.dirty = true; b.skel.update(); const M = b.skel.boneMatrices, p = b.mesh.geometry.attributes.position, I = b.mesh.geometry.attributes.skinIndex, W = b.mesh.geometry.attributes.skinWeight; let low = 9, deep = 0, n = 0, high = -9
      for (let i = 0; i < p.count; i += 7) { v.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; const o = I.getComponent(i, k) * 16, x = p.getX(i), y = p.getY(i), z = p.getZ(i); v.x += w * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]); v.y += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]); v.z += w * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]) }
        const h = g.physics.groundAt(v.x, v.z, v.y + 0.3, 6); if (!h) continue; const e = v.y - h.y; low = Math.min(low, e); high = Math.max(high, e); n++; if (e < -0.03) deep++ }
      return { low: +low.toFixed(3), high: +high.toFixed(2), deepPct: +(deep / n * 100).toFixed(1) }
    }
    K.check = () => {
      for (const b of S.bodies) if (b.mesh.visible && b.skel.pos.some((p) => !Number.isFinite(p.x + p.y + p.z))) K.bad.push('NaN')
      for (const [a, r] of S.live) { if (a.alive && !r.body) K.spawnless++; const A = r.body?.anim; if (a.alive && A && a.grounded && A.air < 0.05 && A.slide < 0.05 && !r.body.owed) for (const f of A.feet) if (!f.swing) { const h = g.physics.groundAt(f.pos.x, f.pos.z, f.pos.y + 0.25, 2); if (h) { const e = f.pos.y - h.y; K.live.push(e); if (Math.abs(e) > 0.1) K.far.push({ off: +e.toFixed(2), actorY: +a.position.y.toFixed(2), footY: +f.pos.y.toFixed(2), vy: +a.velocity.y.toFixed(1), speed: +Math.hypot(a.velocity.x, a.velocity.z).toFixed(1), out: +Math.hypot(f.pos.x - a.position.x, f.pos.z - a.position.z).toFixed(2) }) } } }
      for (const c of S.corpses) if (c.rag.asleep && !c.rag.lost && c.seenAt !== c.rag) {
        c.seenAt = c.rag; const e = { ...skin(c), timedOut: c.rag.age > 6 }; K.rest.push(e)
        // propped up? hips, head, chest, feet over the ground straight below each of them
        const over = (i) => { const p = c.skel.pos[i], h = g.physics.groundAt(p.x, p.z, p.y + 0.1, 8); return h ? +(p.y - h.y).toFixed(2) : null }; const o = { hips: over(B.hips), chest: over(B.chest), head: over(B.head), footL: over(B.footL), footR: over(B.footR) }
        if (e.high > 0.8 || o.hips > 0.45 || o.chest > 0.5) K.propped.push({ ...o, high: e.high, touch: c.rag.touch, still: +c.rag.age.toFixed(1), at: c.skel.pos[B.hips].toArray().map((x) => +x.toFixed(1)) })
      } else if (!c.rag.asleep) c.seenAt = null
    }
  })
  const mem = () => run(() => { const r = window.__game.renderer; return { geo: r.info.memory.geometries, tex: r.info.memory.textures, prog: r.info.programs?.length, bodies: window.__game.soldiers.bodies.length } })
  const secs = Number(process.env.SECS || 120), marks = {}, chunk = Number(process.env.CHUNK || 0.25)
  for (let s = 0; s < secs; s += 10) { await run((c) => { for (let i = 0; i < 10 / c; i++) { window.__game.step(c, 1 / 60); window.__s.check() } }, chunk); if (s === 10 || s === 50 || s + 10 >= secs) marks[s + 10] = await mem() }
  const a = await run(() => { const K = window.__s, q = K.times.sort((x, y) => x - y), g = window.__game; return { frames: K.n, avgMs: +(K.ms / K.n).toFixed(3), p95: +q[Math.floor(q.length * 0.95)].toFixed(2), maxMs: +K.max.toFixed(2), posesPerFrame: +(K.upd / K.n).toFixed(1), kills: K.kills, shots: K.shots, maxCorpses: K.maxCorpses, bad: K.bad.slice(0, 3), withoutBody: K.spawnless, bodies: { checked: K.rest.length, lowestSkin: [Math.min(...K.rest.map((r) => r.low)), Math.max(...K.rest.map((r) => r.low))], worstBelow3cmPct: Math.max(...K.rest.map((r) => r.deepPct)), highest: Math.max(...K.rest.map((r) => r.high)), timedOut: K.rest.filter((r) => r.timedOut).length }, plantedFeet: { n: K.live.length, within3cmPct: +(K.live.filter((d) => Math.abs(d) < 0.03).length / K.live.length * 100).toFixed(1), range: [Math.min(...K.live).toFixed(2), Math.max(...K.live).toFixed(2)] }, state: g.match.state, alive: g.actors.list.filter((x) => x.alive).length } })
  console.log(JSON.stringify(a)); console.log('propped', JSON.stringify(await run(() => window.__s.propped))); console.log('feet over 10 cm off', JSON.stringify(await run(() => window.__s.far.slice(0, 8)))); console.log('memory', JSON.stringify(marks))
  for (let i = 0; i < 3; i++) await run(() => { window.__game.match.start(); for (let k = 0; k < 20; k++) window.__game.step(0.5, 1 / 60) })
  console.log('after 3 restarts', JSON.stringify(await mem())); console.log('errors', errs.length, errs.slice(0, 3))
}
