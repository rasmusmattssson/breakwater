// Where the time goes from the address to "ready": its own Chrome, a processor profile and the marks the game prints.
//   node tools/pack/start.mjs [address]        runs alone, or the times mean nothing
import { chrome } from './chrome.mjs'
const url = process.argv[2] || 'http://localhost:5230/?intro=0&seed=7', { page, close } = await chrome()
try {
  page.on('console', (m) => { if (/\[(models|world|boot|intro|start|rehearsal)\]/.test(m.text()) || m.type() === 'error') console.log(m.text().replace(/\((pictures [^)]*)\)/, (x) => process.env.LONG ? x : '').slice(0, 700)) })
  await page.evaluateOnNewDocument(() => { let r; Object.defineProperty(window, '__ready', { get: () => r, set: (v) => { r = v; window.__readyAt = performance.now(); let n = 0; const next = () => { if (++n === 2) window.__movingAt = performance.now(); else requestAnimationFrame(next) }; requestAnimationFrame(next) } })
    const look = () => { const b = document.querySelector('.start.ready') || [...document.querySelectorAll('#ui button')].find((b) => b.offsetParent && getComputedStyle(document.getElementById('ui')).visibility === 'visible'); if (b) requestAnimationFrame(() => { window.__seenAt = performance.now() }); else setTimeout(look, 10) }; addEventListener('DOMContentLoaded', look) }) // the first tick draws everything once and takes about a second: it belongs to the start
  await page.evaluateOnNewDocument(() => { // shaders: how many are built, and how long the game waits for them, up to each mark the game prints
    const P = WebGL2RenderingContext.prototype, S = window.__shaders = { n: 0, ms: 0, tex: 0 }, hook = (f, k) => { const o = P[f]; P[f] = function () { const t = performance.now(), x = o.apply(this, arguments); S[k] += performance.now() - t; if (f === 'linkProgram') S.n++; return x } }
    for (const f of ['linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getUniformLocation', 'getActiveUniform', 'getActiveAttrib', 'getAttribLocation']) hook(f, 'ms'); for (const f of ['texSubImage2D', 'texImage2D', 'texSubImage3D']) hook(f, 'tex')
    const say = console.info; console.info = function (...a) { if (/^\[(models|world|boot|rehearsal)/.test(a[0])) a.push(`   <at ${Math.round(performance.now())} ms: ${S.n} shaders, waited ${Math.round(S.ms)} ms for them, ${Math.round(S.tex)} ms for uploads>`); say.apply(console, a) } })
  const cdp = await page.createCDPSession(); if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start') }
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await page.waitForFunction('window.__ready || window.__error', { timeout: 60000 })
  await new Promise((r) => setTimeout(r, 2500))
  console.log('the first answer from the address came after', await page.evaluate('Math.round(performance.getEntriesByType("navigation")[0].responseStart)'), 'ms')
  const seen = await page.evaluate('Math.round(window.__seenAt || 0)'); if (seen) console.log('something to press after', seen, 'ms')
  console.log('ready after', await page.evaluate('Math.round(window.__readyAt)'), 'ms, first picture that moves after', await page.evaluate('Math.round(window.__movingAt || 0)'), 'ms')
  if (process.env.PROFILE) {
    const { profile: p } = await cdp.send('Profiler.stop'), self = new Map(), by = new Map(p.nodes.map((n) => [n.id, n])), total = new Map(), parent = new Map(); for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id)
    p.samples.forEach((id, i) => { const dt = (p.timeDeltas[i] || 0) / 1000, name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').slice(-2).join('/').split('?')[0]}:${n.callFrame.lineNumber + 1}`; const n = by.get(id); self.set(name(n), (self.get(name(n)) || 0) + dt); const done = new Set(); for (let q = id; q; q = parent.get(q)) { const k = name(by.get(q)); if (!done.has(k)) { done.add(k); total.set(k, (total.get(k) || 0) + dt) } } })
    const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${v.toFixed(0).padStart(6)} ${k}`).join('\n'); console.log('== own time\n' + top(self, 45) + '\n== with everything it calls\n' + top(total, 70))
  }
} finally { await close() }
