// The three streaks the way a player gets and uses them: real kills, the streak keys, the map and the fire key. Then pictures and what they did.
//   node tools/shot.mjs --port 5211 --query "auto=1&manual=1&god=1&bots=12" --script tools/fx/streaks.mjs      PART=star|sleigh|baubles  (default: sleigh)
import { seq, stage, advance } from './lib.mjs'
const P = process.env.PART || 'sleigh'
export default async ({ page, run }) => {
  let bad = 0; const ok = (n, v, x = '') => { console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`); if (!v) bad++ }
  await run(() => { const g = window.__game; g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6; g.ai.update = () => {}; window.__ex = []; g.events.on('explosion', (e) => window.__ex.push([e.position.x, e.position.z, g.time.now])); window.__k = []; g.events.on('kill', (e) => window.__k.push(e.weaponId)) })
  await stage(page, [26, 0, 15.2], [-4, 3.4, 15.2]); await page.waitForFunction(() => window.__game.fx.stats().sleigh, { timeout: 20000 })
  const need = { star: 3, sleigh: 5, baubles: 7 }[P], i = { star: 0, sleigh: 1, baubles: 2 }[P]
  // real kills through the damage call, then the enemies stand in the open on the quay
  for (let n = 0; n < need; n++) { await run((n) => { const g = window.__game, foes = g.actors.list.filter((a) => a.team === 'red'), f = foes[n % foes.length]; if (!f.alive) g.actors.spawn(f, { position: new g.THREE.Vector3(0, 0, -17.5), yaw: 0 }); f.protectedUntil = 0; g.combat.damage(f, 500, { attacker: g.player.actor, weaponId: 'ar', part: 'torso', point: f.position.clone(), dir: new g.THREE.Vector3(0, 0, 1) }) }, n); await advance(page, 0.2) }
  ok('earned after ' + need + ' kills', await run((i) => window.__game.match.streaks[i].ready, i))
  await advance(page, 7) // everybody is back before they are lined up
  await run(() => { const g = window.__game; g.actors.list.filter((a) => a.team === 'red').forEach((f, k) => { g.actors.spawn(f, { position: new g.THREE.Vector3(9 - k * 3.2, 0, 15 + (k % 2) * 1.2), yaw: -Math.PI / 2 }); f.protectedUntil = 0 }); window.__k.length = 0; window.__ex.length = 0 })
  const press = (k) => run((k) => { const g = window.__game; g.input.set(k, true); g.step(1 / 60); g.input.set(k, false); g.step(1 / 60) }, k)
  await press('streak' + (i + 1))
  if (P === 'star') { ok('star is up', await run(() => { const g = window.__game; return g.match.uavUntil.blue > g.time.now + 14 })); await seq(page, 'streak-star', () => {}, null, { times: [600, 2500], scale: 1000, cols: 2 }) }
  if (P === 'sleigh') {
    ok('the map opens', await run(() => !!window.__game.match.targeting)); await page.screenshot({ path: 'shots/fx/streak-map.png' })
    // default: the line the game suggests, across the view.  LINE=along: towards the player
    if (process.env.LINE === 'along') await run(() => { const t = window.__game.match.targeting; t.x = 2; t.z = 15.4; t.angle = Math.PI })
    await run(() => { const g = window.__game, V = g.THREE.Vector3, v = new V(), a = new V(), old = g.fx.update; window.__seen = 0; window.__fxcalls = 0
      g.fx.update = (dt) => { old(dt); const t = g.scene.getObjectByName('fx-sleigh'); if (t?.visible && t.scale.x > 1) { t.getWorldPosition(a); v.copy(a).project(g.camera); if (v.z < 1 && Math.abs(v.x) < 1 && v.y < 0.95 && v.y > -1 && g.physics.lineClear(g.camera.position, a, 'blocksSight')) window.__seen += dt } let n = 0; g.scene.traverseVisible((o) => { if (o.name.startsWith('fx-') && o.isMesh && (o.count ?? 1) > 0 && o.layers.mask !== 0) n++ }); window.__fxcalls = Math.max(window.__fxcalls, n) } })
    console.log('line', JSON.stringify(await run(() => window.__game.match.targeting))); await press('fire'); ok('fire calls the sleigh', await run(() => { const g = window.__game; return !g.match.targeting && !g.match.streaks[1].ready && g.match.bombs.length === 7 }))
    await seq(page, process.env.LINE ? 'streak-sleigh-along' : 'streak-sleigh', () => {}, null, { times: [1900, 2400, 2900, 3550, 3900, 5200], scale: 1000, cols: 2 })
  }
  if (P === 'baubles') { ok('barrage starts', await run(() => !!window.__game.match.salvo)); await seq(page, 'streak-baubles', () => {}, null, { times: [1900, 2200, 2500, 3200], scale: 1000, cols: 2 }); await advance(page, 5) }
  const r = await run(() => { const g = window.__game; return { ex: window.__ex.map((e) => e.map((v) => +v.toFixed(1))), kills: window.__k.length, stats: g.fx.stats() } })
  if (P === 'sleigh') { const s = await run(() => [window.__seen, window.__fxcalls]); ok('sleigh in view for 1 s or more', s[0] >= 1, s[0].toFixed(2) + ' s'); ok('effect meshes at most 25', s[1] <= 25, s[1]) }
  if (P !== 'star') { ok('explosions', r.ex.length === (P === 'sleigh' ? 7 : 6), r.ex.length); ok('it hits', r.kills >= (P === 'sleigh' ? (process.env.LINE ? 5 : 1) : 3), r.kills + ' kills') }
  console.log(JSON.stringify(r)); console.log(bad ? 'FAILED' : 'ALL PASS')
}
