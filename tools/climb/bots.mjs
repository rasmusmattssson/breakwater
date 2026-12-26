// Bots on ladders, ziplines, edges and places to jump down. One bot at a time gets a place to go to and does the rest by itself.
//   node tools/shot.mjs --port 5222 --query "stub=world&only=ai,soldiers&auto=1&manual=1&bots=9&god=1&seed=7" --script tools/climb/bots.mjs
import { tally } from './lib.mjs'
export default async ({ run }) => {
  const T = tally()
  console.log('  grid', JSON.stringify(await run(() => window.__game.nav.stats)))
  await run(() => {
    const g = window.__game, V = g.THREE.Vector3, tac = g.ai.tac, N = g.nav.nodes
    g.player.actor.position.set(0, -40, 0); g.player.update = (dt) => { g.climb.update(dt); g.climb.cables.update(dt) }; g.player.actor.alive = false; g.match.update = () => {}
    const team = g.actors.list.filter((a) => a.isBot && a.team === 'blue'), rest = g.actors.list.filter((a) => a.isBot && a.team !== 'blue'); for (const a of [...team, ...rest]) { a.alive = false; a.position.set(0, -40, 0) }
    const B = (window.__b = { team })
    B.find = (x, y, z, r = 3) => { let best = -1, bd = r; for (let i = 0; i < N.length; i++) { const p = N[i].p, d = Math.hypot(p.x - x, (p.y - y) * 2, p.z - z); if (d < bd) { bd = d; best = i } } return best }
    B.put = (i, n, yaw = 0) => { const a = team[i], p = N[n].p; g.actors.spawn(a, { position: new V(p.x, p.y + 0.02, p.z), yaw }); a.protectedUntil = 1e9; const b = g.ai.brains.get(a); b.thinkAt = 1e9; b.mode = 'test'; b.wake = false; return b }
    B.send = (b, n) => { b.sprint = true; const p = b.a.position; b.goal = n; b.req.from = tac.nodeAt(p.x, p.y, p.z, 0.8); b.req.to = n; b.req.cells = null; b.req.lane = -1; b.req.aw = 0; b.reqAt = g.time.now; tac.request(b.req) }
    B.off = () => { for (const a of team) a.alive = false }
    // runs until everybody is there. returns seconds, what was used, longest time standing still
    B.go = (list, max) => { // [[bot, node]]
      const used = {}, evs = []; const un = ['climb', 'zipline'].map((k) => g.events.on(k, (e) => { if (e.phase === 'start') { const w = e.actor.climb.kind === 'ladder' ? (e.actor.climb.enter === 'top' ? 'ladder down' : 'ladder up') : e.actor.climb.kind; used[w] = (used[w] || 0) + 1 } }))
      let t = 0, still = 0; const last = list.map(([b]) => b.a.position.clone()), st = list.map(() => 0), there = list.map(() => 0); for (const [b, n] of list) { b.thinkAt = 1e9; B.send(b, n) }
      while (t < max && there.some((x) => !x)) { g.step(1 / 60, 1 / 60); t += 1 / 60; list.forEach(([b, n], i) => { if (there[i]) return; const p = b.a.position; b.thinkAt = 1e9; if (p.distanceTo(last[i]) > 0.25) { last[i].copy(p); st[i] = 0 } else { st[i] += 1 / 60; still = Math.max(still, st[i]) } if (Math.hypot(p.x - N[n].p.x, p.z - N[n].p.z) < 0.8 && Math.abs(p.y - N[n].p.y) < 0.5 && b.a.grounded) there[i] = t }) }
      for (const u of un) if (typeof u === 'function') u()
      return { t, ok: there.every(Boolean), used, still, there: there.map((x) => +x.toFixed(1)), end: list.map(([b]) => b.a.position.toArray().map((v) => +v.toFixed(1)).join(' ')) }
    }
  })
  const say = (r) => `${r.t.toFixed(1)} s, ${JSON.stringify(r.used)}, stood still ${r.still.toFixed(1)} s at most${r.ok ? '' : ', ended at ' + r.end.join(' | ')}`
  let r = await run(() => { const B = window.__b, b = B.put(0, B.find(-17, 0, -14)); return B.go([[b, B.find(-24, 7, -18)]], 20) })
  T.check(r.ok && r.used['ladder up'] === 1, 'up the ladder onto the tower', say(r))
  r = await run(() => { const B = window.__b, b = B.put(0, B.find(-24, 7, -18)); return B.go([[b, B.find(-20, 0, -21)]], 20) })
  T.check(r.ok && r.used['ladder down'] === 1, 'down again, backwards over the edge', say(r))
  r = await run(() => { const B = window.__b, b = B.put(0, B.find(-24, 7, -19)); return B.go([[b, B.find(0, 3, 1)]], 25) })
  T.check(r.ok && r.used.zip === 1, 'zipline to the platform', say(r))
  // every kind of edge and drop the yard has: a dozen of each, spread out
  r = await run(() => {
    const g = window.__game, B = window.__b, N = g.nav.nodes, id = new Map(N.map((n, i) => [n, i])), out = {}
    for (const kind of ['edge', 'drop']) {
      const all = []; N.forEach((n, i) => { for (const l of n.links) if (l.kind === kind) all.push([i, id.get(l.n), n.p, l.n.p]) })
      const pick = all.filter((_, k) => k % Math.max(1, Math.floor(all.length / 14)) === 0); let good = 0, worst = 0; const bad = []
      for (const [i, j, p, q] of pick) { B.off(); const b = B.put(0, i); b.legs = 'path'; const x = B.go([[b, j]], 6); if (x.ok) { good++; worst = Math.max(worst, x.t) } else bad.push(`${p.toArray().map((v) => v.toFixed(1))} -> ${q.toArray().map((v) => v.toFixed(1))} ended ${x.end}`) }
      out[kind] = { all: all.length, tried: pick.length, good, worst, bad }
    }
    B.off(); return out
  })
  for (const k of ['edge', 'drop']) T.check(r[k].good === r[k].tried, k === 'edge' ? 'edges and low walls' : 'places to jump down', `${r[k].good} of ${r[k].tried} tried (${r[k].all} in the yard), slowest ${r[k].worst.toFixed(1)} s ${r[k].bad.join('; ')}`)
  // several at once
  r = await run(() => { const B = window.__b, top = [[-24, -18], [-25, -19], [-25, -17], [-23.4, -19.4]].slice(0, B.team.length), list = top.map(([x, z], i) => [B.put(i, B.find(-17 + (i % 2) * 1.5, 0, -14 - i * 1.6)), B.find(x, 7, z)]); return B.go(list, 40) })
  T.check(r.ok, 'several up the same ladder', say(r) + ' arrived ' + r.there)
  r = await run(() => { const B = window.__b; B.off(); const a = B.put(0, B.find(-24, 7, -18)), b = B.put(1, B.find(-19, 0, -17)); return B.go([[a, B.find(-19, 0, -21)], [b, B.find(-25, 7, -19)]], 40) })
  T.check(r.ok, 'one up and one down', say(r) + ' arrived ' + r.there)
  // shot while climbing: real bullets hit them there, and the body falls
  r = await run(() => {
    const g = window.__game, B = window.__b, V = g.THREE.Vector3; B.off(); g.step(0.1); const out = {}
    for (const [name, from, to, kind] of [['ladder', [-17, 0, -14], [-24, 7, -18], 'ladder'], ['zip', [-24, 7, -19], [0, 3, 1], 'zip']]) {
      const b = B.put(0, B.find(...from)), a = b.a; B.send(b, B.find(...to)); let t = 0; while (a.climb?.kind !== kind && t < 12) { b.thinkAt = 1e9; g.step(1 / 60, 1 / 60); t += 1 / 60 } for (let i = 0; i < 80; i++) { b.thinkAt = 1e9; g.step(1 / 60, 1 / 60) }
      const p = a.position, parts = {}; let pulled = b.pauseT > g.time.now
      for (const h of [0.3, 0.6, 0.9, 1.2, 1.5, 1.68]) for (const s of [-1, 1]) { const o = new V(p.x + 6 * s * (kind === 'zip' ? 0.6 : 0), p.y + h, p.z + 6 * s), d = new V(p.x, p.y + h, p.z).sub(o).normalize(), x = g.combat.raycastActors(o, d, 20, null); if (x?.actor === a) parts[x.part] = (parts[x.part] || 0) + 1 }
      const y = p.y; a.protectedUntil = 0; g.combat.damage(a, 999, { weaponId: 'ar', part: 'torso', dir: new V(0, 0, -1), point: a.eye() }); g.step(0.05); const c = g.soldiers.corpses?.at(-1), y1 = c?.rag.center.y; g.step(2.2); const y2 = c?.rag.center.y
      out[name] = { y, parts, pulled, y1, y2, held: !!a.climb, free: g.climb.ladders[0].on.length === 0 && g.climb.freeLine(g.climb.lines[0]) }
    }
    return out
  })
  for (const k of ['ladder', 'zip']) { const q = r[k], floor = k === 'zip' ? 3.5 : 0.6; T.check(q.parts.head && q.parts.torso && q.parts.legs && !q.held && q.free && q.pulled && q.y > 1.5 && q.y2 < floor && q.y2 < q.y1 - 0.8, `shot on the ${k}`, `at ${q.y.toFixed(1)} m, bullets hit ${JSON.stringify(q.parts)}, body from ${q.y1?.toFixed(1)} to ${q.y2?.toFixed(1)} m`) }
  T.done()
}
