// Where does the loading time go? Reloads the page with the profiler on and lists the functions of src/world that take longest by themselves, and in all.
//   node tools/shot.mjs --port 5221 --query "auto=1&manual=1&seed=7&god=1&bots=0" --script tools/world/loadprof.mjs      TOP=25
export default async ({ page }) => {
  const c = await page.createCDPSession(); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 }); await c.send('Profiler.start')
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__game?.world?.colliders?.length > 500, { timeout: 60000 }); const { profile: p } = await c.send('Profiler.stop')
  const by = new Map(p.nodes.map((n) => [n.id, n])), self = new Map(), all = new Map(), up = new Map(); for (const n of p.nodes) for (const k of n.children || []) up.set(k, n.id)
  const name = (n) => { const f = n.callFrame, u = f.url.split('?')[0].replace(/.*\/(src|node_modules)\//, '$1/').replace('src/', ''); return `${f.functionName || '(anon)'} ${u.slice(-42)}:${f.lineNumber + 1}` }
  p.samples.forEach((id, i) => { const d = p.timeDeltas[i] / 1000, k = name(by.get(id)); self.set(k, (self.get(k) || 0) + d); const seen = new Set(); for (let q = id; q; q = up.get(q)) { const s = name(by.get(q)); if (!seen.has(s)) { seen.add(s); all.set(s, (all.get(s) || 0) + d) } } })
  const who = new Map(); p.samples.forEach((id, i) => { const n = by.get(id); if (!/^(readPixels|texSubImage2D|getProgramInfoLog|createImageBitmap|texImage2D|linkProgram)$/.test(n.callFrame.functionName)) return; const w = []; for (let q = up.get(id); q; q = up.get(q)) { const s = name(by.get(q)); if (/^(?!.*node_modules)(?!.*vite).*\.js:/.test(s)) w.push(s) } const k = n.callFrame.functionName + ' < ' + w.slice(0, 4).join(' < '); who.set(k, (who.get(k) || 0) + p.timeDeltas[i] / 1000) })
  const list = (m, f) => [...m].filter(([k]) => f(k)).sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOP || 25)).map(([k, v]) => `${v.toFixed(0).padStart(6)} ms  ${k}`).join('\n')
  console.log('BY THEMSELVES\n' + list(self, () => true) + '\nWAITING FOR THE GRAPHICS CARD\n' + list(who, () => true) + '\nIN ALL (src/world)\n' + list(all, (k) => /world\//.test(k)))
}
