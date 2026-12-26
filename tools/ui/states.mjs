// The screens and lines that shots.mjs does not reach: defeat, draw, deaths by your own hand, the feed with every source, all announcements.
//   node tools/shot.mjs --port 5222 --query "manual=1&intro=0" --script tools/ui/states.mjs
export default async ({ page, run, step, shot }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', n, x) }
  const g = (e) => run((e) => eval(`(()=>{const g=window.__game,m=g.match,a=g.player.actor;return ${e}})()`), e), text = (s) => run((s) => document.querySelector('.ui ' + s).textContent, s), pic = async (n) => { await new Promise((r) => setTimeout(r, 350)); await shot(`xmas/ui/${n}`) }
  const begin = async () => { await g('(m.start({mode:"tdm",difficulty:"regular",scoreLimit:50,timeLimit:600}),0)'); await step(3.2); await run(() => { window.__game.ai.update = () => {} }) }
  const own = async (weaponId, blast) => { await run(([w, b]) => { const g = window.__game, P = g.player.actor; if (!P.alive) g.actors.spawn(P, g.world.spawns.blue[2]); P.protectedUntil = 0; g.match.blast = b; g.combat.damage(P, 999, { attacker: P, weaponId: w }); g.match.blast = null }, [weaponId, blast]); await step(1.2) }
  await run(() => { window.A = []; window.__game.events.on('announce', (a) => window.A.push(a.text)) })
  await begin()
  await own('airstrike', 'airstrike'); ok('killed by your own present', (await text('.death .by')).includes('Your own present'), await text('.death .by')); await pic('death-present')
  await step(3.5); await own('airstrike', 'broadside'); ok('killed by your own bauble', (await text('.death .by')).includes('Your own bauble')); await step(3.5)
  await own('frag'); ok('killed by your own grenade', (await text('.death .by')).includes('Your own grenade')); await step(3.5); await own('fall'); ok('a fall', (await text('.death .by')).includes('A long fall')); await step(3.5)
  await run(() => { const g = window.__game, P = g.player.actor; g.actors.spawn(P, { position: new g.THREE.Vector3(26, 0, 14.6), yaw: 1.57 }); const reds = g.actors.list.filter((a) => a.team === 'red'); const hit = (e, w, b) => { e.protectedUntil = 0; g.match.blast = b; g.combat.damage(e, 500, { attacker: P, weaponId: w, distance: 9 }); g.match.blast = null }; hit(reds[0], 'airstrike', 'airstrike'); hit(reds[1], 'airstrike', 'broadside'); hit(reds[2], 'knife'); hit(reds[3], 'frag') })
  await step(0.6); ok('the feed knows the sleigh from the baubles', await run(() => { const v = [...document.querySelectorAll('.feed .item .gun')].slice(-4).map((e) => e.getAttribute('viewBox')); return new Set(v).size === 4 })); await pic('feed')
  for (const [id, key, want] of [['uav', 'streak1', 'Guiding Star'], ['broadside', 'streak3', 'Bauble Barrage']]) { await run((k) => { const g = window.__game; g.match.streaks.find((s) => s.action === k).ready = true; g.input.set(k, true) }, key); await step(0.05); await run((k) => window.__game.input.set(k, false), key); await step(3.2); ok(`${id} is announced`, await run((w) => window.A.some((t) => t.startsWith(w) && !t.includes('ready')), want), await run(() => window.A.slice(-3).join(' / '))); if (id === 'broadside') await pic('barrage') }
  const end = async (name, set, word) => { await begin(); await run(set); await step(1.6); ok(`${name}: word`, (await text('.end .word')) === word, await text('.end .why')); await pic(`${name}-word`); await step(3.5); await pic(`${name}`) }
  await end('defeat', () => { const g = window.__game; g.match.scores.blue = 31; g.match.scores.red = 40; g.match.timeLeft = 0.01 }, 'Defeat')
  await end('draw', () => { const g = window.__game; g.match.scores.blue = g.match.scores.red = 27; g.match.timeLeft = 0.01 }, 'Draw')
  await run(() => { window.__game.input.virtual = false }); await page.keyboard.press('Enter'); await step(0.2); ok('Enter plays again', await g('m.state==="countdown"'), await g('m.state'))
  console.log(bad ? `${bad} PROBLEMS` : 'ALL GOOD')
}
