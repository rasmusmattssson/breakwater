// Bigger scenes: PART=air | slide | boom | bots | body
import { seq, stage, range, advance } from './lib.mjs'
export default async ({ page, run }) => {
  await range(page)
  const part = process.env.PART
  if (part === 'air') {
    await stage(page, [200, 0, 26], [200, 5, -4])
    await seq(page, 'airstrike', () => { const g = window.__game, V = g.THREE.Vector3; const p = new V(202, 0, -2), d = new V(1, 0, 0); g.events.emit('airstrike:incoming', { position: p, direction: d, delay: 2.2, kind: 'line', count: 7, gap: 4.5, interval: 0.13 }); window.__bombs = Array.from({ length: 7 }, (_, i) => ({ at: g.time.now + 2.2 + i * 0.13, p: p.clone().addScaledVector(d, (i - 3) * 4.5) })); g.events.on('footstep', () => {}); const u = g.match.update; g.match.update = (dt) => { u(dt); for (const b of window.__bombs) if (!b.done && g.time.now >= b.at) { b.done = true; g.combat.explode({ position: b.p, attacker: null, weaponId: 'airstrike', maxDamage: 0.01 }) } } }, null, { times: [500, 1000, 1400, 1900, 2210, 2350, 2700, 3200, 4500], scale: 800 })
    console.log(JSON.stringify(await run(() => { const g = window.__game; return { ...g.fx.stats(), sky: 0, calls: g.renderer.info.render.calls } })))
  }
  if (part === 'jet') {
    await stage(page, [200, 0, 26], [196, 24, -4])
    await seq(page, 'jet', () => { const g = window.__game, V = g.THREE.Vector3; g.events.emit('airstrike:incoming', { position: new V(202, 0, -2), direction: new V(1, 0, 0), delay: 2.2, kind: 'line', count: 7, gap: 4.5, interval: 0.13 }) }, null, { times: [500, 800, 950, 1100, 1250, 1500], scale: 800 })
  }
  if (part === 'scorch') {
    await stage(page, [189, 0, 4], [189, 0.6, 0])
    await run(() => { const g = window.__game; g.viewScene.scale.setScalar(1e-4); g.combat.explode({ position: new g.THREE.Vector3(189, 0.02, -1), attacker: null, weaponId: 'frag', maxDamage: 0.01 }) }); await advance(page, 12); await run(() => { window.__game.player.actor.pitch = -0.5 })
    await seq(page, 'scorch', () => {}, null, { times: [16, 40], scale: 900, cols: 2 })
  }
  if (part === 'shell') {
    await stage(page, [200, 0, 22], [200, 4, -4])
    await seq(page, 'shell', () => { const g = window.__game, V = g.THREE.Vector3; g.events.emit('airstrike:incoming', { position: new V(200, 0, -2), direction: new V(0.62, 0, -0.78), delay: 1.1, kind: 'shell' }) }, null, { times: [600, 800, 1000], scale: 800 })
  }
  if (part === 'slide') {
    await stage(page, [195, 0, 22], [195, 0.9, 0])
    await run(() => { const i = window.__game.input; i.set('forward', true); i.set('sprint', true) }); await advance(page, 0.6)
    await seq(page, 'slide', () => { const g = window.__game; g.player.actor.pitch = -0.5; g.input.set('crouch', true) }, null, { times: [100, 300, 500], scale: 800 })
  }
  if (part === 'boom') {
    await stage(page, [189, 0, 7], [188, 1.2, -1])
    await run(() => { const g = window.__game; g.viewScene.scale.setScalar(1e-4) })
    await seq(page, 'boom-near', () => { const g = window.__game; g.combat.explode({ position: new g.THREE.Vector3(188, 0.05, -2), attacker: null, weaponId: 'frag', maxDamage: 0.01 }) }, null, { times: [16, 100, 200, 350, 700, 1200, 2000, 3500, 6000], scale: 800 })
  }
  if (part === 'bots') {
    await stage(page, [200, 0, 8], [200, 1.4, -4])
    await seq(page, 'bots', () => { const g = window.__game, V = g.THREE.Vector3; for (const [i, w] of ['ar', 'smg', 'shotgun', 'sniper', 'pistol'].entries()) { const o = new V(192 + i * 4, 1.5, -2), t = new V(196 + i * 2, 1.5, 6); g.combat.fire({ shooter: { team: i % 2 ? 'red' : 'blue', id: i, isPlayer: false, isBot: true, alive: true, muzzle: () => o }, weaponId: w, origin: o, dirs: Array.from({ length: w === 'shotgun' ? 9 : 1 }, () => g.combat.spread(t.clone().sub(o).normalize(), 0.03)), muzzle: o }) } }, null, { times: [0, 16, 50, 120, 400, 900], scale: 800 })
  }
  if (part === 'body') {
    await stage(page, [200, 0, 2], [200, 1.3, -2])
    await run(() => { const g = window.__game; g.viewScene.scale.setScalar(1e-4); const a = g.actors.create({ name: 'X', team: 'red' }); g.actors.spawn(a, { position: new g.THREE.Vector3(200.2, 0, -2), yaw: 0 }); a.protectedUntil = 0; window.__a = a })
    await seq(page, 'body', () => { const g = window.__game, a = window.__a; g.combat.damage(a, 30, { attacker: g.player.actor, weaponId: 'ar', part: 'torso', point: a.position.clone().add(new g.THREE.Vector3(0, 1.25, 0.25)), dir: new g.THREE.Vector3(0, 0, -1), distance: 4 }) }, null, { times: [0, 30, 80, 150, 250, 400], scale: 800 })
  }
}
