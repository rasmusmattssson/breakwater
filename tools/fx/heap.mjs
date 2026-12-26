// Memory that is really held: heap after a forced clean-up every SEC simulated seconds, STEPS times.
export default async ({ page, run }) => {
  const c = await page.createCDPSession(), out = []; await run(() => { const g = window.__game; g.audio.unlock?.(); g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6 })
  await page.waitForFunction(() => window.__game.audio.stats?.().done ?? true, { timeout: 30000 })
  for (let i = 0; i <= Number(process.env.STEPS || 4); i++) { if (i) for (let k = 0; k < 5; k++) await run((s) => window.__game.step(s), Number(process.env.SEC || 25) / 5)
    await c.send('HeapProfiler.collectGarbage'); await c.send('HeapProfiler.collectGarbage'); const { usedSize } = await c.send('Runtime.getHeapUsage'); out.push(+(usedSize / 1048576).toFixed(1)) }
  console.log('heap after clean-up, MB:', out.join('  '))
}
