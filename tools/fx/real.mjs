// The effects in the real map with the real guns. PART=ar|shotgun|sniper|smg|pistol|wall|frag|strike|fight|reload   (query: auto=1&manual=1&god=1&bots=0)
import { seq, advance } from './lib.mjs'
const P = process.env.PART || 'ar'
export default async ({ page, run, set }) => {
  await run(() => { const g = window.__game; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6 })
  if (process.env.SEED) await run((n) => { let s = n; const R = Math.random; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; setTimeout(() => { Math.random = R }, 0) }, Number(process.env.SEED))
  // find a spot with a wall 5-9 m ahead and free ground in between
  const spot = await run((want) => { const g = window.__game, V = g.THREE.Vector3; let best = null
    for (let i = 0; i < 4000 && !best; i++) { const p = g.nav.randomPoint(); if (!p || p.y > 1) continue; const yaw = Math.random() * 6.283, d = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), e = p.clone(); e.y += 1.6; const h = g.physics.raycast(e, d, 60); const dist = h ? h.distance : 60; if (want === 'wall' ? h && h.surface === 'metal' && dist > 3 && dist < 5 && -h.normal.dot(d) > 0.8 : dist > 16 && dist < 60) best = [p.toArray(), yaw] } return best }, P === 'wall' ? 'wall' : 'open')
  const gun = ['ar', 'shotgun', 'sniper', 'smg'].includes(P) ? P : 'ar'
  await run(([s, gun]) => { const g = window.__game, V = g.THREE.Vector3, a = g.player.actor; g.weapons.setLoadout({ primary: gun, secondary: 'pistol' }); g.loadout.primary = gun; g.actors.spawn(a, { position: new V(...s[0]), yaw: s[1] }); a.pitch = 0; g.step(1.2) }, [spot, gun])
  if (P === 'pistol') { await set('weapon2', true); await advance(page, 0.05); await set('weapon2', false); await advance(page, 1) }
  const shoot = () => { const g = window.__game; g.input.set('fire', true); g.step(1 / 120, 1 / 120); g.input.set('fire', false) }
  if (['ar', 'shotgun', 'sniper', 'smg', 'pistol'].includes(P)) await seq(page, `real-${P}`, shoot, null, { times: [0, 16, 40, 90, 200, 500] })
  if (P === 'wall') await seq(page, 'real-wall', () => { const g = window.__game; g.input.set('ads', true); g.step(0.4); g.input.set('fire', true); g.step(0.35, 1 / 120); g.input.set('fire', false) }, null, { times: [0, 60, 250, 1200] , cols: 2, scale: 900 })
  if (P === 'frag') await seq(page, 'real-frag', () => { const g = window.__game, a = g.player.actor, f = a.forward(), p = a.position.clone().addScaledVector(f.setY(0).normalize(), 9); p.y = g.physics.groundAt(p.x, p.z, 2)?.y ?? p.y; if (Number.isFinite(p.y) === false) p.y = a.position.y; g.events.emit('explosion', { position: p, radius: 6.5, weaponId: 'frag', attacker: a }) }, null, { times: [0, 30, 80, 200, 600, 1500] })
  if (P === 'strike') { await run(() => { const g = window.__game, a = g.player.actor, f = a.forward().setY(0).normalize(), p = a.position.clone().addScaledVector(f, 26); g.S = { p, f }; a.pitch = 0.16; g.events.emit('airstrike:incoming', { position: p, direction: new g.THREE.Vector3(-f.z, 0, f.x), delay: 2.2, count: 7, gap: 4.5, interval: 0.13, kind: 'line' }) }); await advance(page, 1.6)
    await seq(page, 'real-strike', () => {}, null, { times: [0, 350], cols: 2, scale: 900 }); await run(() => { const g = window.__game; g.step(0.25); for (let i = 0; i < 7; i++) { const q = g.S.p.clone().add(new g.THREE.Vector3(-g.S.f.z, 0, g.S.f.x).multiplyScalar((i - 3) * 4.5)); g.events.emit('explosion', { position: q, radius: 8, weaponId: 'airstrike' }); g.step(0.13) } }); await seq(page, 'real-strike2', () => {}, null, { times: [0, 200, 700, 2000], cols: 2, scale: 900 }) }
  if (P === 'fight') { await advance(page, 6); await run(() => window.__game.input.set('fire', true)); for (let i = 0; i < 1; i++) await seq(page, 'real-fight', () => window.__game.step(0.5), null, { times: [0, 700, 1500, 2600], cols: 2, scale: 900 }) }
  console.log(JSON.stringify(await run(() => { const g = window.__game; g.step(1 / 60); return { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles, ...g.fx.stats() , sky: undefined } })))
}
