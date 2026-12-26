// Every ladder and zipline of the map as it is now, first by the player with real keys, then by a bot; and a spread of the edges and drops the bots know.
//   node tools/shot.mjs --port 5222 --query "only=world,ai,ui&auto=1&manual=1&bots=9&god=1&seed=7" --script tools/climb/map.mjs
// PART=player|bots runs one half.
import { kit, tally } from './lib.mjs'
export default async (t) => {
  const { run } = t, T = tally(), part = process.env.PART, k = await kit(t), f = (v) => v.map((x) => x.toFixed(1)).join(' ')
  const map = await run(() => {
    const g = window.__game, c = g.climb, B = g.world.bounds; g.match.update = () => {}; for (const a of g.actors.list) if (a.isBot) { a.alive = false; a.position.set(0, -40, 0) }
    window.__ai = g.ai.update; g.ai.update = () => {}
    return { nav: g.nav.stats, b: [B.min.toArray(), B.max.toArray()], ladders: c.ladders.map((l) => ({ b: l.bottom.toArray(), t: l.top.toArray(), yaw: l.yaw, H: l.H, gap: l.gap, f: l.f.toArray() })), lines: c.lines.map((l) => ({ a: l.from.toArray(), b: l.to.toArray(), yaw: l.yaw, len: l.len, f: l.f.toArray() })) }
  })
  console.log('  grid', JSON.stringify(map.nav), 'from', f(map.b[0]), 'to', f(map.b[1]))
  if (part !== 'bots') {
    for (const [i, l] of map.ladders.entries()) {
      await k.put(l.b[0] - l.f[0] * 0.9, l.b[1], l.b[2] - l.f[2] * 0.9, l.yaw); await k.down('W'); let s = 0, r; do { r = await k.go(0.1); s += 0.1 } while (!(r.grounded && r.p[1] > l.t[1] - 0.3) && s < l.H / 1.2 + 3); const up = s, top = r.p; await k.up('W'); await k.go(0.3)
      // turn round and walk back over the edge
      await k.put(l.t[0] + l.f[0] * 0.45, l.t[1], l.t[2] + l.f[2] * 0.45, l.yaw + Math.PI); await k.down('W'); s = 0; do { r = await k.go(0.1); s += 0.1 } while (!(r.grounded && r.p[1] < l.b[1] + 0.3) && s < l.H / 1.2 + 4); await k.up('W'); const hurt = (await k.log()).ev.filter((e) => e[1] === 'damage').length, used = (await k.log()).ev.some((e) => e[1] === 'climb')
      T.check(Math.abs(top[1] - l.t[1]) < 0.3 && Math.abs(r.p[1] - l.b[1]) < 0.3 && !hurt && used, `ladder ${i}, ${l.H.toFixed(1)} m at ${f(l.b)}`, `up ${up.toFixed(1)} s to ${top}, down ${s.toFixed(1)} s to ${r.p}, wall ${l.gap.toFixed(2)} m away${hurt ? ', hurt' : ''}${used ? '' : ', never took hold from the top'}`)
    }
    for (const [i, l] of map.lines.entries()) {
      await k.put(l.a[0] + l.f[0] * 0.1, l.a[1] - 2.15, l.a[2] + l.f[2] * 0.1, l.yaw + 0.4); let r = await k.go(0.05); const at = r.p, hint = r.prompt; await k.tap('X'); let s = 0, top = 0; do { r = await k.go(0.1); s += 0.1; top = Math.max(top, r.v) } while (r.kind === 'zip' && s < 14); const off = r.p; r = await k.go(0.8); const hurt = (await k.log()).ev.filter((e) => e[1] === 'damage').length
      T.check(/Zipline/.test(hint) && r.grounded && !hurt && Math.hypot(r.p[0] - l.b[0], r.p[2] - l.b[2]) < 7 && r.p[1] > l.b[1] - 3.4, `zipline ${i}, ${l.len.toFixed(0)} m from ${f(l.a)}`, `stands at ${at}, ${s.toFixed(1)} s, top speed ${top.toFixed(1)}, off at ${off} (end ${f(l.b)}), then ${r.p}${hint ? '' : ', no hint'}`)
    }
  }
  if (part !== 'player') {
    const r = await run(() => {
      const g = window.__game, V = g.THREE.Vector3, N = g.nav.nodes, id = new Map(N.map((n, i) => [n, i])), tac = g.ai.tac, out = [], bots = g.actors.list.filter((a) => a.isBot && a.team === 'blue')
      g.ai.update = window.__ai; g.player.actor.alive = false; g.player.actor.position.set(0, -60, 0); g.player.update = (dt) => { g.climb.update(dt); g.climb.cables.update(dt) }
      const kinds = { ladder: [], zip: [], edge: [], drop: [] }; N.forEach((n, i) => { for (const l of n.links) if (l.kind) kinds[l.kind].push([i, id.get(l.n), l]) })
      for (const kind in kinds) {
        const all = kinds[kind], some = kind === 'edge' || kind === 'drop' ? all.filter((_, q) => q % Math.max(1, Math.floor(all.length / 44)) === 0) : all, res = { kind, all: all.length, n: 0, good: 0, bad: [], worst: 0 }
        for (let q = 0; q < some.length; q += bots.length) { // several bots at a time, each somewhere else
          const now = some.slice(q, q + bots.length).map(([i, j, l], w) => { const a = bots[w], p = N[i].p; g.actors.spawn(a, { position: new V(p.x, p.y + 0.02, p.z), yaw: 0 }); a.protectedUntil = 1e9; const b = g.ai.brains.get(a); b.thinkAt = 1e9; b.mode = 'test'; b.sprint = true; b.req.from = i; b.req.to = j; b.req.cells = null; b.req.lane = -1; b.req.aw = 0; b.reqAt = g.time.now; tac.request(b.req); return { b, i, j, l, there: 0 } })
          // whoever comes off a zipline lands at speed, a little past the end of it
          const max = kind === 'ladder' ? 14 : kind === 'zip' ? 14 : 6; let t = 0
          while (t < max && now.some((x) => !x.there)) { g.step(1 / 60, 1 / 60, false); t += 1 / 60; for (const x of now) { x.b.thinkAt = 1e9; const p = x.b.a.position, e = N[x.j].p; if (!x.there && Math.hypot(p.x - e.x, p.z - e.z) < (kind === 'zip' ? 1.5 : 0.9) && Math.abs(p.y - e.y) < 0.5 && x.b.a.grounded) x.there = t } }
          for (const x of now) { res.n++; if (x.there) { res.good++; res.worst = Math.max(res.worst, x.there) } else res.bad.push(`${N[x.i].p.toArray().map((v) => v.toFixed(1))} -> ${N[x.j].p.toArray().map((v) => v.toFixed(1))} ended ${x.b.a.position.toArray().map((v) => v.toFixed(1))}`); x.b.a.alive = false }
        }
        out.push(res)
      }
      const hist = {}; for (const n of N) if (n.high) { const y = Math.round(n.p.y * 2) / 2; hist[y] = (hist[y] || 0) + 1 }
      return { out, hist }
    })
    console.log('  high places, cells per height', JSON.stringify(r.hist))
    for (const x of r.out) T.check(x.good >= x.n * 0.97, `bots: ${x.kind}`, `${x.good} of ${x.n} tried (${x.all} on the map), slowest ${x.worst.toFixed(1)} s ${x.bad.slice(0, 6).join('; ')}`)
  }
  T.done()
}
