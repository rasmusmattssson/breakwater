// The blizzard in a real match: when it comes, how it grows and ends, that everything is clean afterwards.
//   node tools/shot.mjs --port 5226 --query "auto=1&manual=1&seed=7&god=1" --script tools/storm/rules.mjs      PICS=1 saves a picture of each phase   MODE=hold
export default async ({ run, step, shot }) => {
  let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`) }, pics = process.env.PICS
  await run((mode) => { const g = window.__game; if (mode) g.match.start({ mode }); window.__log = []; const t = () => +g.time.now.toFixed(1); for (const e of ['storm:coming', 'storm:full', 'storm:passing', 'storm:over', 'drop:coming']) g.events.on(e, () => window.__log.push([e, t()])); g.events.on('announce', ({ text }) => window.__log.push([text, t()])) }, process.env.MODE)
  const s = () => run(() => { const g = window.__game; return { storm: +(g.weather.storm || 0).toFixed(3), st: g.match.storm.state, sun: g.world.sun.intensity, flakes: 0, t: g.time.now, state: g.match.state, live: g.match.drops.live?.state || null, log: window.__log } }), go = async (sec) => { for (let i = 0; i < sec / 2; i++) await step(2) }
  await step(1); let q = await s(); const sun = q.sun; ok('clear at the start', q.storm === 0)
  await run(() => { const m = window.__game.match; m.timeLeft = m.timeLimit * 0.545; m.scoreLimit = 1e4 }) // just before its time at the earliest
  const seen = []; let guard = 0; while (guard++ < 60) { await step(2); q = await s(); if (q.log.some((l) => l[0] === 'storm:coming')) break; await run(() => { const m = window.__game.match; if (!m.drops.live) m.timeLeft -= 4 }) }
  ok('it comes in the middle, announced', q.log.some((l) => l[0] === 'A blizzard is coming in'), JSON.stringify(await run(() => +window.__game.match.progress.toFixed(3)))); const t0 = q.log.find((l) => l[0] === 'storm:coming')[1]
  while (q.t < t0 + 64) { await step(2); q = await s(); seen.push([+(q.t - t0).toFixed(1), q.storm]); if (pics && [6, 12].some((v) => Math.abs(q.t - t0 - v) < 1)) await shot(`storm/m-${Math.round(q.t - t0)}`); if (pics && Math.abs(q.t - t0 - 30) < 1) await shot('storm/m-30') }
  console.log('strength by second: ' + seen.filter((_, i) => i % 2 === 0).map((v) => v.join(':')).join('  '))
  const full = seen.filter((v) => v[1] > 0.95).length * 2; ok('about half a minute at full strength', full >= 28 && full <= 40, full + ' s'); let jump = 0; for (let i = 1; i < seen.length; i++) jump = Math.max(jump, Math.abs(seen[i][1] - seen[i - 1][1])); ok('no jumps', jump < 0.32, jump.toFixed(2))
  ok('no present while it lasts', !q.log.some((l) => l[0] === 'drop:coming' && l[1] > t0 && l[1] < t0 + 60)); ok('over, and as it was', q.storm === 0 && q.st === 'over' && Math.abs(q.sun - sun) < 1e-6, JSON.stringify([q.storm, q.st]))
  await go(10); q = await s(); ok('only once a match', q.log.filter((l) => l[0] === 'storm:coming').length === 1)
  // starting over in the middle of it
  await run(() => { const g = window.__game; g.match.start({}); }); await step(0.2); await run(() => window.__game.match.storm.begin()); await go(20); q = await s(); ok('strong again in the next match', q.storm > 0.9, q.storm)
  await run(() => window.__game.match.start({})); await step(0.1); q = await s(); ok('a new match begins clear', q.storm === 0 && q.st === 'clear')
  // the end of the match in the middle of it
  await run(() => window.__game.match.storm.begin()); await go(20); await run(() => { window.__game.match.timeLeft = 0.01 }); await step(0.5); q = await s(); ok('the match can end in it', q.state === 'ended' && q.storm > 0.5, JSON.stringify([q.state, q.storm])); await go(24); q = await s(); ok('it passes behind the table', q.storm < 0.05, q.storm)
  await run(() => window.__game.match.toMenu()); await step(0.2); q = await s(); ok('clear in the menu', q.storm === 0 && q.state === 'menu')
  // the star waits
  await run(() => { const g = window.__game; g.match.start({}); g.match.storm.begin() }); await go(10); await run(() => { const g = window.__game; g.match.uavUntil.blue = g.time.now + 20 }); await go(12); const u = await run(() => { const g = window.__game; return g.match.uavUntil.blue - g.time.now }); ok('a Guiding Star waits behind the clouds', u <= 0, u)
  await go(48); const v = await run(() => { const g = window.__game; return g.match.uavUntil.blue - g.time.now }); ok('and shines on afterwards', v > 4, v.toFixed(1))
  console.log(bad ? `FAIL ${bad}` : 'PASS all'); if (bad) process.exitCode = 1
}
