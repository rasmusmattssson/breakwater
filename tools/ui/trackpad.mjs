// Shooting and aiming with keys only, in real time with real key presses.
//   node tools/shot.mjs --query "bots=0&auto=1" --script tools/ui/trackpad.mjs
export default async ({ page, run }) => {
  // Waits in the game's own time: on a busy computer the game runs slower than the clock.
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), clock = () => run(() => window.__game.time.now)
  const nap = async (s) => { const from = await clock(), t = Date.now(); await wait(s); while (await clock() < from + s && Date.now() - t < 15000) await wait(0.02) }
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  const g = (e) => run((e) => eval(`(()=>{const g=window.__game,a=g.player.actor;return ${e}})()`), e), k = page.keyboard
  const tap = async (key) => { await k.down(key); await wait(0.08); await k.up(key); await nap(0.05) }
  await run(() => { const g = window.__game; g.actors.spawn(g.player.actor, { position: new g.THREE.Vector3(0, 0, 14), yaw: -Math.PI / 2 }) }); await nap(1.5)
  let m = await g('g.weapons.current.mag'); await k.down('KeyF'); await nap(0.6); await k.up('KeyF'); let n = await g('g.weapons.current.mag')
  ok('F fires while held', n < m - 3, `${m} -> ${n}`); await nap(0.4); ok('and stops when released', (await g('g.weapons.current.mag')) === n)
  await tap('KeyE'); await nap(0.6); ok('tapping E stays aimed', (await g('g.player.ads')) > 0.99)
  const from = await g('a.position.toArray()'); m = await g('g.weapons.current.mag'); await k.down('KeyD'); await k.down('AltLeft'); await nap(0.5)
  const now = await g('({ p: a.position.toArray(), mag: g.weapons.current.mag, ads: g.player.ads })'); await page.screenshot({ path: 'shots/xmas/ui/trackpad-aim.png' }); await k.up('AltLeft'); await k.up('KeyD')
  // the gun fires while the picture is taken; on a slow computer that empties it, and nobody can aim while reloading
  await nap(0.3); await page.waitForFunction(() => !window.__game.weapons.current.reloading, { timeout: 20000 })
  const moved = Math.hypot(now.p[0] - from[0], now.p[2] - from[2]); ok('steps right, aims and fires with Option together', now.mag < m - 2 && moved > 0.4 && now.ads > 0.99, `${moved.toFixed(2)} m, ${m} -> ${now.mag} rounds, aim ${now.ads.toFixed(2)}`)
  await tap('KeyE'); await nap(0.6); ok('tapping E again lowers the gun', (await g('g.player.ads')) < 0.01)
  await k.down('KeyE'); await nap(0.6); const up = await g('g.player.ads'), gun = await g('({ mag: g.weapons.current.mag, reloading: !!g.weapons.reloading, state: g.weapons.state, active: i.active })'.replace('i.active', 'g.input.active')); await k.up('KeyE'); await nap(0.6); const down = await g('g.player.ads'); ok('holding E aims only while held', up > 0.99 && down < 0.01, `held ${up.toFixed(2)}, released ${down.toFixed(2)}, ${JSON.stringify(gun)}`)
  await tap('KeyE'); await nap(0.4); await k.down('KeyW'); await k.down('ShiftLeft'); await nap(0.7); ok('sprinting lowers the gun', (await g('g.player.ads')) < 0.1 && (await g('a.sprinting'))); await k.up('ShiftLeft'); await k.up('KeyW')
  await tap('KeyE'); await nap(0.4); await run(() => { const g = window.__game, a = g.player.actor; a.protectedUntil = 0; g.combat.damage(a, 999, {}) }); await nap(1.8); await tap('KeyF'); await nap(0.3)
  ok('F respawns when dead', await g('a.alive')); await nap(0.8); ok('and you are not left aiming', (await g('g.player.ads')) < 0.01)
  await run(() => { const g = window.__game, s = g.match.streaks[1]; for (let i = 0; i < 5; i++) { const e = g.actors.create({ name: 'T' + i, team: 'red' }); g.actors.spawn(e, { position: new g.THREE.Vector3(20 + i, 0, 14), yaw: 0 }); e.protectedUntil = 0; g.combat.damage(e, 999, { attacker: g.player.actor, weaponId: 'ar' }) } }); await nap(0.3)
  await tap('Digit4'); await nap(0.3); ok('sleigh map opens', await g('!!g.match.targeting')); const an = await g('g.match.targeting.angle'); await tap('KeyR'); await nap(0.15); ok('R turns it', (await g('g.match.targeting.angle')) !== an); await page.screenshot({ path: 'shots/xmas/ui/trackpad-strike.png' })
  await tap('KeyE'); await nap(0.3); ok('E cancels it and does not aim', (await g('!g.match.targeting')) && (await g('g.player.ads')) < 0.01)
  await tap('Digit4'); await nap(0.3); m = await g('g.weapons.current.mag'); await tap('KeyF'); await nap(0.3); ok('F calls it in without firing the gun', (await g('!g.match.targeting && !g.match.streaks[1].ready')) && m === (await g('g.weapons.current.mag')))
  console.log(bad ? bad + ' FAILED' : 'ALL GOOD')
}
