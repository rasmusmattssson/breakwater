// Bots and a present in the real game: one of them opens it, holds the launcher, fires it, and has its own gun back afterwards.
//   GUN=snowball node tools/shot.mjs --port 5226 --query "auto=1&manual=1&seed=7&god=1&storm=0" --script tools/drops/bots.mjs      saves shots/drops/bot-<gun>.png
const gun = process.env.GUN || 'firework'
export default async ({ run, step, shot }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`) }
  await step(6)
  await run((gun) => { const g = window.__game, L = (window.__l = { who: null, launches: 0, bursts: 0, own: null, back: null }); g.match.scoreLimit = 1e6; g.player.actor.position.set(0, -40, 0); g.match.drops.stop(); g.match.drops.begin({ at: 4, weaponId: gun })
    g.events.on('drop:taken', ({ actor }) => { L.who = actor.name; L.own = window.__own.get(actor); window.__a = actor }); window.__own = new Map(g.actors.list.map((a) => [a, a.weaponId])); g.events.on('launch', ({ shooter }) => { if (shooter === window.__a) L.launches++ }); g.events.on('launch:burst', ({ shooter }) => { if (shooter === window.__a) L.bursts++ }) }, gun)
  const s = () => run(() => { const g = window.__game, a = window.__a, b = a && g.ai.brains.get(a); return { ...window.__l, live: g.match.drops.live?.state || null, gun: a?.weaponId, alive: a?.alive, kit: b?.kit ? { id: b.kit.id, mag: b.mag, spare: b.kit.spare, fired: b.kit.fired } : null } })
  let q; for (let i = 0; i < 70; i++) { await step(1); q = await s(); if (q.who) break } ok('a bot opens it', !!q.who, JSON.stringify(q)); if (!q.who) { process.exitCode = 1; return }
  let held = false, pic = false; for (let i = 0; i < 60; i++) { q = await s(); if (q.alive && q.gun === gun) { held = true
      if (!pic) { pic = true; await step(0.9); await run(() => { const g = window.__game, a = window.__a, V = a.position.constructor, me = g.player.actor, f = new V(); let best = null; for (let k = 0; k < 24; k++) { const y = a.yaw + 0.6 + k * 0.26, x = a.position.x - Math.sin(y) * 2.6, z = a.position.z - Math.cos(y) * 2.6, e = new V(x, a.position.y + 1.6, z); if (g.physics.lineClear(e, f.copy(a.position).setY(a.position.y + 1.2), 'blocksSight')) { best = [x, z, y + Math.PI]; break } } if (best) { me.position.set(best[0], a.position.y, best[1]); me.velocity.set(0, 0, 0); me.yaw = best[2]; me.pitch = -0.12 } }); await step(0.05); await shot(`drops/bot-${gun}`); await run(() => window.__game.player.actor.position.set(0, -40, 0)) } }
    if (!q.alive) { await run(() => { const a = window.__a; a.health = 100 }) } if (held && (!q.alive || q.gun === q.own)) break; await run(() => { if (window.__a.alive) window.__a.health = 100 }); await step(1) }
  ok('it holds the launcher', held, q.gun); for (let i = 0; i < 12 && !(await s()).alive; i++) await step(1); await step(0.5); q = await s(); if (!q.launches) console.log('NOT SEEN it met nobody to fire at this time, run it again'); else ok('it fires, and everything that flies bursts', q.bursts >= q.launches - 1, `fired ${q.launches}, burst ${q.bursts}`)
  ok('its own gun again after it fell or ran out', q.gun === q.own || !!q.kit, `${q.gun}, before ${q.own}`)
  console.log(bad ? `FAIL ${bad}` : 'PASS all'); if (bad) process.exitCode = 1
}
