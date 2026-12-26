// A match with bots only (the player lies dead below the map): who climbs what, and does anybody get stuck?
//   SECONDS=150 node tools/shot.mjs --port 5222 --query "stub=world&only=ai,weapons,soldiers,match&auto=1&manual=1&bots=15&seed=7" --script tools/climb/match.mjs
// SECONDS=600 WALL=240 plays a match to its end. On the real map: leave stub=world out. Another seed gives another match.
import { tally } from './lib.mjs'
export default async ({ run, step, page }) => {
  const T = tally(), secs = +(process.env.SECONDS || 150), errors = []; page.on('pageerror', (e) => errors.push(e.message))
  await run(() => {
    const g = window.__game, W = (window.__w = { used: {}, stuck: [], hang: [], kills: 0, up: 0, onLadder: 0, worst: 0, cut: 0, away: 0, open: new Map() }), last = new Map()
    g.match.start?.({}); g.player.actor.protectedUntil = 1e9
    const me = g.player.actor, wasUpdate = g.player.update; g.player.update = (dt) => { g.climb.update(dt); g.climb.cables.update(dt) }; void wasUpdate
    const hide = () => { me.alive = false; me.position.set(0, -60, 0) }; hide(); g.events.on('spawn', ({ actor }) => { if (actor === me) hide(); last.delete(actor) })
    g.events.on('kill', ({ victim }) => { W.kills++ })
    for (const k of ['climb', 'zipline']) g.events.on(k, (e) => {
      if (e.phase === 'end') { const o = W.open.get(e.actor); W.open.delete(e.actor); if (!e.actor.alive) W.away++; if (o && g.time.now - o.t > (o.kind === 'zip' ? 9 : o.kind === 'ladder' ? 12 : 2)) W.hang.push(`${o.kind} ${(g.time.now - o.t).toFixed(1)} s`); return }
      const c = e.actor.climb, w = c.kind === 'ladder' ? (c.enter === 'top' ? 'ladder down' : 'ladder up') : c.kind; W.used[w] = (W.used[w] || 0) + 1; W.open.set(e.actor, { t: g.time.now, kind: c.kind })
    })
    // stuck: wants to get somewhere, but has not moved half a metre in four seconds
    W.look = (dt) => { if (g.match.state !== 'playing') return; for (const [a, b] of g.ai.brains) { if (!a.alive) { last.delete(a); continue } const wants = b.legs === 'path' && !b.arrived || a.climb, l = last.get(a); if (!l || !wants || l.p.distanceTo(a.position) > 0.5) { last.set(a, { p: a.position.clone(), t: 0, told: false }); continue } l.t += dt; W.worst = Math.max(W.worst, l.t); if (l.t > 4 && !l.told) { l.told = true; W.stuck.push(`${a.position.toArray().map((v) => v.toFixed(1)).join(' ')} ${b.mode} ${b.hop ? b.hop.e.kind : ''} ${a.climb?.kind || ''}`) } if (a.position.y > 2) W.up++ } }
  })
  const t0 = Date.now(); let k = 0
  for (; k < secs; k += 2) { await run(() => { const g = window.__game; for (let i = 0; i < 12; i++) { for (let j = 0; j < 10; j++) g.step(1 / 60, 1 / 60, false); window.__w.look(1 / 6) } }); if (Date.now() - t0 > (process.env.WALL || 75) * 1000 || await run(() => window.__game.match.state === 'ended')) break }
  const r = await run(() => { const g = window.__game, w = window.__w; return { nav: g.nav.stats, used: w.used, stuck: w.stuck, hang: w.hang, kills: w.kills, worst: w.worst, away: w.away, ai: g.stats?.ai, state: g.match.state, n: g.ai.brains.size, pulled: [...g.ai.brains.values()].reduce((s, b) => s + b.stuckAll, 0) } })
  console.log(`  ${k} s of match in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${r.n} bots, ${r.state}, grid ${JSON.stringify(r.nav)}`)
  console.log(`  climbed ${JSON.stringify(r.used)}, ${r.kills} kills, ${r.away} of them while climbing, small jams ${r.pulled}`)
  T.check(r.stuck.length === 0, 'nobody stuck', `longest standstill on the way ${r.worst.toFixed(1)} s ${r.stuck.slice(0, 6).join(' | ')}`)
  T.check(r.hang.length === 0, 'nobody left hanging', r.hang.join(', '))
  T.check(errors.length === 0, 'no errors', errors.slice(0, 2).join(' '))
  T.done()
}
