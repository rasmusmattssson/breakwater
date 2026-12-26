// Tries a finished build as a player would: start screen, film, lobby, three matches, the film once more, a match. PASS or FAIL for each point.
//   node tools/pack/builds.mjs file [dist/index.html]        node tools/pack/builds.mjs web [dist-web]        SLOW=20 = a line of 20 Mbit/s (web only: how long until there is something to press)
import fs from 'node:fs'
import path from 'node:path'
import { chrome } from './chrome.mjs'
import { serve } from './serve.mjs'
import { count } from './memory.mjs'
const what = process.argv[2] || 'web', at = process.argv[3] || (what === 'web' ? 'dist-web' : 'dist/index.html'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), LIMIT = { web: 90e6, file: 150e6, memory: 850 }
const ok = (n, v, x = '') => { if (!v) process.exitCode = 1; console.log(v ? 'PASS' : 'FAIL', n, x) }
const total = fs.statSync(at).isFile() ? fs.statSync(at).size : fs.readdirSync(at, { recursive: true }).map((f) => fs.statSync(path.join(at, f))).reduce((s, x) => s + (x.isFile() ? x.size : 0), 0)
ok(`the whole ${what} build is under ${LIMIT[what] / 1e6} MB`, total <= LIMIT[what], (total / 1e6).toFixed(1) + ' MB')
const s = what === 'web' ? await serve(at) : null, { page, close } = await chrome({ width: 1280, height: 720 })
try {
  const bad = [], got = { n: 0, bytes: 0 }; page.on('console', (m) => { if (m.type() === 'error' || /missing|fallback|could not|stay at home|plain one/.test(m.text())) bad.push(m.text().slice(0, 200)); if (process.env.TALK) console.log(m.text().slice(0, 300)) }); page.on('pageerror', (e) => bad.push(e.message)); page.on('requestfailed', (q) => bad.push('no answer: ' + q.url().slice(0, 120)))
  page.on('response', (r) => { if (r.url().startsWith('http') && !r.fromCache()) { got.n++; got.bytes += Number(r.headers()['content-length'] || 0); if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) } })
  if (process.env.SLOW) await page.emulateNetworkConditions({ download: Number(process.env.SLOW) * 1e6 / 8, upload: 1e6, latency: 25 })
  const g = (e) => page.evaluate((e) => eval(`(()=>{const g=window.__game,m=g?.match;return ${e}})()`), e), until = async (e, sec) => { for (const t = Date.now(); Date.now() - t < sec * 1000; await wait(60)) if (await g(e).catch(() => false)) return true; return false }
  const t0 = Date.now(); await page.goto(s ? `http://localhost:${s.port}/?seed=7` : 'file://' + path.resolve(at) + '?seed=7', { waitUntil: 'domcontentloaded' })
  ok('the start screen asks for a key', await until(`!!document.querySelector('.start.ready')`, 90), `after ${((Date.now() - t0) / 1000).toFixed(1)} s` + (s ? `, ${(got.bytes / 1e6).toFixed(1)} MB in ${got.n} files so far` : ''))
  if (process.env.SLOW) { const t = Date.now(); await page.keyboard.press('Space'); ok('the film starts', await until('g.intro.playing && g.intro.film.time > 0.1', 120), `${((Date.now() - t) / 1000).toFixed(1)} s after the key, ${(got.bytes / 1e6).toFixed(1)} MB so far`) } else {
    await wait(1500); await page.keyboard.press('Space'); ok('the film starts', await until('g.intro.playing && g.intro.film.time > 0.2', 40)); await wait(1500); await g('g.intro.film.seek(43.2)'); ok('it ends in the lobby', await until(`!g.intro.playing && m.state==='menu'`, 10))
    ok('every picture is on the card soon after', await until('g.pictures.ready && g.rehearsed.over', 15)); const mb = async (n) => { const c = await page.evaluate(count); console.log(`     ${n}: ${c.total} MB in ${c.found} pictures (three counts ${c.counted})`); return c }
    await g('(g.input.virtual=true,1)'); const play = async (n) => { await g(`(m.start({}),1)`); ok(`match ${n} runs`, await until(`m.state==='playing'`, 12)); await g('(m.timeLeft=9999,m.scoreLimit=1e9,1)'); await wait(3000); const c = await mb('match ' + n); await g('(m.timeLeft=0.01,1)'); await until(`m.state==='ended'`, 5); return c }
    const a = await play(1); await play(2); const c = await play(3); ok(`graphics memory in a match is under ${LIMIT.memory} MB`, c.total <= LIMIT.memory, c.total + ' MB'); ok('it does not grow over three matches', c.total <= a.total * 1.02 + 2, `${a.total} -> ${c.total} MB`)
    await g('(g.intro.play(),1)'); ok('the film plays a second time', await until('g.intro.playing && g.intro.film.time > 0.2', 30)); await wait(1000); await g('g.intro.film.seek(43.2)'); await until('!g.intro.playing', 10); await wait(1500); const d = await play(4); ok('it does not grow after the film twice', d.total <= a.total * 1.02 + 2, `${a.total} -> ${d.total} MB`)
    const q = await g('g.pictures.check()'); ok('every model and picture that was asked for is there', !q.missing.length, `${q.models} models, ${q.pictures} pictures ${q.missing.join(', ')}`); ok('every picture that can be squeezed is', !q.plain.length, q.plain.join(', '))
  }
  ok('nothing missing, no fallback, no error', !bad.length, bad.slice(0, 5).join(' | '))
} finally { await close(); s?.close() }
