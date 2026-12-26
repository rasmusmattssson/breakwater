// Climbing, ladders and ziplines as a player meets them, with real key presses on the plain yard.
//   node tools/shot.mjs --port 5222 --query "stub=world&only=none&auto=1&manual=1&bots=0&god=1&seed=7" --script tools/climb/player.mjs
import { kit, facing, tally } from './lib.mjs'
export default async (t) => {
  const k = await kit(t), T = tally(), ev = async (n) => (await k.log()).ev.filter((e) => !n || e[1] === n)
  const box = { 1.1: -12, 1.6: -7, 2.1: -2, 2.6: 3 }
  // --- edges: close to each box, Space with W held
  const took = {}
  for (const [h, x] of Object.entries(box)) {
    await k.put(x, 0, -18.9, facing.north); await k.down('W'); await k.go(0.12); await k.tap('space'); let r, s = 0; do { r = await k.go(0.05); s += 0.05 } while (r.kind && s < 4)
    await k.up('W'); r = await k.go(0.4); const c = await ev('climb'); took[h] = c.length > 1 ? c[1][0] - c[0][0] : 0
    T.check(Math.abs(r.p[1] - h) < 0.02 && r.grounded, `up on ${h} m`, `${took[h].toFixed(2)} s, at ${r.p}, hands ${r.busy}`)
  }
  T.check(took[2.6] > 1.8 * took[1.1], 'a container takes clearly longer than a crate', `${took[2.6].toFixed(2)} against ${took[1.1].toFixed(2)} s`)
  // --- running jump from further away
  await t.run(() => { const g = window.__game; for (const [x, h] of [[-19, 2.6], [-8, 1.6]]) g.physics.add(window.__box([x, h / 2, 21.5], [2.4, h, 3])) })
  for (const [h, x] of [[2.6, -28], [1.6, -14.8]]) { await k.put(x, 0, 21.4, facing.east); await k.down('W'); await k.down('shift'); await k.go(0.5); if (h > 2) await k.go(0.35); await k.tap('space'); let r, s = 0; do { r = await k.go(0.05); s += 0.05 } while ((await ev('climb')).length < 2 && s < 4); await k.up('W'); r = await k.go(0.3); T.check(r.p[1] === h, `running jump at ${h} m`, r.p + ' ' + JSON.stringify((await ev()).filter((e) => e[1] !== 'climb:touch'))) }
  // --- not meant
  await k.put(3, 0, -18.9, facing.north); await k.tap('space'); let r = await k.go(1.2); T.check(r.p[1] === 0 && !(await ev('climb')).length, 'Space without walking: only a jump')
  await k.put(1.2, 0, -19.3, facing.west); await k.down('W'); await k.go(0.15); await k.tap('space'); r = await k.go(1); T.check(!(await ev('climb')).length, 'jump along the side of a container')
  await k.put(3, 0, -18.9, facing.south); await k.down('S'); await k.go(0.2); await k.tap('space'); r = await k.go(1); T.check(!(await ev('climb')).length, 'jump backwards into a container')
  await k.put(3, 0, -18.9, facing.north); await k.down('W'); r = await k.go(1); T.check(!(await ev('climb')).length && r.p[1] === 0, 'walking into a container')
  // --- change of mind while hanging
  await k.put(3, 0, -18.9, facing.north); await k.down('W'); await k.go(0.12); await k.tap('space'); await k.go(0.35); await k.up('W'); await k.down('S'); await k.go(0.05); r = await k.go(0.8); T.check(!r.kind && r.p[1] === 0, 'S lets go of the edge', r.p.join())
  // --- no room on top: a lid 1 m above the 1.6 m box
  await t.run(() => { const g = window.__game; g.physics.add(g.__lid = Object.assign(Object.create(null), window.__box([-7, 3.1, -21], [3, 1, 2.4]))) }); await k.put(-7, 0, -18.9, facing.north); await k.down('W'); await k.go(0.12); await k.tap('space'); r = await k.go(1.2); T.check(!(await ev('climb')).length && r.p[1] === 0, 'no room on top: only a jump', r.p.join())
  await t.run(() => { const c = window.__game.__lid; c.blocksMove = c.blocksBullets = c.blocksSight = false })
  // --- over a low wall, and never over a rail with a drop behind it
  await t.run(() => { const g = window.__game; g.physics.add(g.__wall = window.__box([-26, 0.5, 21], [0.4, 1, 3])); g.physics.add(g.__rail = window.__box([0, 3.5, 3.95], [4, 1.05, 0.08])) })
  await k.put(-29, 0, 21, facing.east); await k.down('W'); await k.down('shift'); await k.go(0.32); await k.tap('space'); r = await k.go(0.75); T.check((await ev('climb'))[0]?.[3] === 'vault' && r.p[0] > -25.4 && r.p[1] < 0.05, 'over a low wall in one go', `${r.p} ${r.v} m/s ${JSON.stringify(await ev('climb'))}`)
  await k.put(-1, 3, 1.8, facing.south); await k.down('W'); await k.go(0.12); await k.tap('space'); r = await k.go(1); T.check(!(await ev('climb')).length, 'no stepping over a rail with 3 m behind it')
  // --- the ladder, up from the ground
  await k.put(-20.2, 0, -18, facing.west); await k.down('W'); let s = 0; do { r = await k.go(0.1); s += 0.1 } while (!(r.grounded && r.p[1] > 6.9) && s < 12); await k.up('W'); r = await k.go(0.4)
  T.check(r.p[1] === 7 && r.grounded && r.p[0] < -22.2, 'up the ladder', `${s.toFixed(1)} s, at ${r.p}`)
  // --- walk back over the edge: takes hold, and holding W goes on down
  await k.put(-23.6, 7, -18, facing.east); await k.down('W'); s = 0; let low = 9; do { r = await k.go(0.1); s += 0.1 } while (!(r.grounded && r.p[1] < 0.1) && s < 12); T.check(r.p[1] === 0 && r.health === 100 && !(await ev('damage')).length, 'down from above with W held', `${s.toFixed(1)} s, at ${r.p}, looks ${r.yaw}`)
  r = await k.go(0.6); T.check(r.p[1] < 0.4 && !r.kind, 'does not climb up again by itself', r.p.join()); await k.up('W'); await k.go(0.1); await k.down('W'); r = await k.go(1); T.check(r.kind === 'ladder', 'W again: up', r.p.join())
  await k.up('W'); r = await k.go(0.5); const still = r.p[1]; r = await k.go(1); T.check(r.p[1] === still && r.kind === 'ladder', 'hangs still without keys', `${still}`)
  await k.down('S'); r = await k.go(2.5); T.check(r.p[1] === 0 && !r.kind, 'S down to the ground', r.p.join())
  // backwards onto the ladder with S
  await k.put(-23.2, 7, -18, facing.west); await k.down('S'); r = await k.go(1.6); T.check(r.kind === 'ladder' && Math.abs(r.yaw - facing.west) < 0.02, 'backwards onto the ladder', JSON.stringify(r)); await k.up('S')
  // look around, let go halfway
  await k.go(0.3); await k.tap('space'); const y0 = (await k.go(0.02)).p[1]; r = await k.go(1.6); T.check(!r.kind && r.grounded && r.p[1] === 0, 'Space lets go halfway', `from ${y0} to ${r.p}`)
  // into the ladder in a jump
  await k.put(-19.6, 0, -18, facing.west); await k.down('W'); await k.go(0.1); await k.tap('space'); r = await k.go(0.8); T.check(r.kind === 'ladder' && r.p[1] > 0.5, 'jump onto the ladder', r.p.join())
  // --- the zipline
  await k.put(-22.8, 7, -17, facing.east); r = await k.go(0.05); T.check(/Zipline/.test(r.prompt), 'the hint shows at the zipline', r.prompt)
  await k.tap('X'); s = 0; let top = 0; do { r = await k.go(0.05); s += 0.05; top = Math.max(top, r.v) } while (r.kind === 'zip' && s < 9); const at = r.p; r = await k.go(0.5); T.check(r.grounded && Math.abs(r.p[1] - 3) < 0.05 && !(await ev('damage')).length, 'zipline to the platform', `${s.toFixed(2)} s, top speed ${top.toFixed(1)}, let go at ${at}, stands at ${r.p}`)
  await k.put(-22.8, 7, -17, facing.east); await k.tap('X'); await k.go(1.4); await k.tap('space'); r = await k.go(0.05); T.check(!r.kind && r.v > 4, 'Space lets go of the zipline', JSON.stringify(r)); await k.go(1.5)
  await k.put(-22.8, 7, -17, facing.east); await k.tap('X'); await k.go(1.4); await k.tap('X'); r = await k.go(0.05); T.check(!r.kind, 'X lets go too')
  await k.put(-5, 0, 0, facing.east); r = await k.go(0.05); T.check(!r.prompt, 'no hint elsewhere', r.prompt)
  // --- shot on the ladder: hurt and still holding on, then dead and falling to the ground; the next life starts with free hands
  await k.put(-20.2, 0, -18, facing.west); await t.run(() => { window.__game.params.god = false }); await k.down('W'); await k.go(2.2)
  const hit = (n) => t.run((n) => { const g = window.__game, a = g.player.actor; g.combat.damage(a, n, { weaponId: 'ar', part: 'torso', dir: new g.THREE.Vector3(1, 0, 0), point: a.eye() }) }, n)
  await hit(30); r = await k.go(0.3); T.check(r.alive && r.kind === 'ladder', 'hit on the ladder: holds on', `health ${r.health}, at ${r.p}`)
  const high = r.p[1]; await hit(500); r = await k.go(0.1); const free = !r.kind; await k.up('W'); r = await k.go(1.2); T.check(!r.alive && free && r.p[1] < 0.3 && high > 1.5, 'shot dead on the ladder: falls down', `from ${high} to ${r.p}`)
  await k.put(5, 0, 21, facing.east); r = await k.go(0.3); T.check(r.alive && !r.kind && r.busy === 0, 'the next life starts with free hands', JSON.stringify(r)); await k.down('W'); r = await k.go(0.5); T.check(r.p[0] > 6, 'and walks'); await k.up('W')
  await k.put(-22.8, 7, -17, facing.east); await k.tap('X'); await k.go(1.2); await hit(500); r = await k.go(2.2); const eye = await t.run(() => window.__game.camera.position.y); T.check(!r.alive && !r.kind && r.p[1] < 3.3 && eye < 3.8, 'shot dead on the zipline: falls down', `${r.p}, eyes at ${eye.toFixed(2)}`)
  r = await t.run(() => { const l = window.__game.climb.lines[0]; return [window.__game.climb.freeLine(l), window.__game.climb.ladders[0].on.length] }); T.check(r[0] && r[1] === 0, 'ladder and zipline are free again')
  return T.done()
}
