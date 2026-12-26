// Where do 16 bots spend their time on the real map, and does anybody get stuck? Ten matches in Node, no browser.
//   node tools/shot.mjs --port 5221 --query "only=world&manual=1" --script tools/world/dump.mjs     (first: saves the map)
//   node tools/world/bots.mjs [--n 10] [--jobs 5] [--time 240] [--hz 60, as in the game] [--heat shots/world/heat.png]
import { fork } from 'node:child_process'
import { registerHooks } from 'node:module'
const a = {}; const v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true
const MAP = new URL('./map.json', import.meta.url).pathname, N = Number(a.n || 10), T = Number(a.time || 240), DT = 1 / Number(a.hz || 30)
const place = (p) => p.z < -33 ? (p.z < -40.5 ? 'woods path' : 'woods front') : p.z > 20 ? (p.y > 4 ? 'ship upper decks' : Math.abs(p.x) < 12 && p.z > 23.3 && p.z < 29.8 ? 'ship rooms' : p.y > 1.2 ? 'ship deck' : 'gangway') : p.z < -25.5 ? 'siding' : Math.abs(p.x) < 13 && Math.abs(p.z) < 8 ? (p.y > 2 ? 'warehouse upstairs' : 'warehouse') : p.x < -33 && p.z > -9.6 && p.z < 0.6 ? 'office' : p.x > 32.6 && p.z > -13 && p.z < 2.4 ? 'tank farm' : p.z < -8.6 ? 'yard' : p.z > 8.6 ? 'quay' : 'connectors'
if (process.send) {
  // Vite's import.meta.glob does not exist in Node: files that use it see an empty list of models
  globalThis.location ??= { search: '' }; registerHooks({ load(url, info, next) { const r = next(url, info); if (/\/src\/.*\.js$/.test(url) && r.source && String(r.source).includes('import.meta.glob')) r.source = String(r.source).replace(/import\.meta\.glob\([^)]*\)/g, '({})')
    // tools/ai/boot.mjs knows no places to hold, no ladders and only 12 soldiers yet
    if (url.endsWith('/tools/ai/boot.mjs')) r.source = String(r.source).replace("bots: mode === 'bots' ? 12 : 11", 'bots: arguments[0].bots').replace('red: sp(d.spawns.red) }, update() {} }', 'red: sp(d.spawns.red) }, zones: d.zones.map((z) => ({ ...z, box: new THREE.Box3(v(z.box.min), v(z.box.max)) })), ladders: d.ladders.map((l) => ({ ...l, bottom: v(l.bottom), top: v(l.top) })), ziplines: d.ziplines.map((z) => ({ from: v(z.from), to: v(z.to) })), update() {} }')
    return r } })
  const { createGame } = await import('../ai/boot.mjs'), { createStats } = await import('../ai/stats.mjs')
  process.on('message', async ({ seed, heat }) => {
    const errors = [], ce = console.error; console.error = (...m) => errors.push(m.map((x) => x?.stack || String(x)).join(' ').slice(0, 300))
    const g = await createGame({ map: MAP, seed, mode: 'bots', bots: 16, time: T }), s = createStats(g), at = {}, died = {}, spots = new Set(); let gone = 0, n = 0
    g.events.on('kill', ({ victim }) => { const k = place(victim.position); died[k] = (died[k] || 0) + 1 })
    for (let i = 0; i < T / DT && g.match.state === 'playing'; i++) { g.tick(DT); s.sample(DT); if (i % Math.round(0.5 / DT)) continue; for (const q of g.actors.list) if (q.alive) { n++; const k = place(q.position); at[k] = (at[k] || 0) + 1; if (q.position.y < -0.5) gone++; spots.add(`${Math.floor(q.position.x / 6)},${Math.floor(q.position.z / 6)}`) } }
    const r = s.result(); if (heat) (await import('../ai/png.mjs')).heatMap(heat, g, s, { scale: 8, lines: true })
    console.error = ce; process.send({ seed, at, died, n, gone, actors: g.actors.list.length, spots: [...spots], kills: r.kills, stuckMax: r.stuckMax, stuck: r.stuckList, jitter: r.jitterMax, nodes: g.nav.nodes.length, coverage: r.coverage, lanes: g.ai.stats, errors })
  }); process.send('ready')
} else {
  const seeds = Array.from({ length: N }, (_, i) => i + 1), res = []
  await Promise.all(Array.from({ length: Math.min(Number(a.jobs || 5), N) }, () => new Promise((ok) => { const c = fork(new URL(import.meta.url).pathname, v, { stdio: 'inherit' }); c.on('message', (m) => { if (m !== 'ready') res.push(m); const seed = seeds.shift(); if (!seed) { c.kill(); return ok() } c.send({ seed, heat: seed === 1 ? a.heat : null }) }); c.on('exit', (code) => { if (code) ok() }) })))
  if (!res.length) { console.log('FAIL no match could be played'); process.exit(1) }
  const sum = (k) => { const o = {}; for (const r of res) for (const [q, n] of Object.entries(r[k])) o[q] = (o[q] || 0) + n; return o }, at = sum('at'), died = sum('died'), n = res.reduce((q, r) => q + r.n, 0), all = new Set(res.flatMap((r) => r.spots))
  console.log(`${res.length} matches of ${T} s, ${res[0]?.actors} soldiers, ${res[0]?.nodes} walkable points, ${res[0]?.lanes}`)
  console.log('time spent   ' + Object.entries(at).sort((p, q) => q[1] - p[1]).map(([k, x]) => `${k} ${(100 * x / n).toFixed(1)}%`).join(', '))
  console.log('died there   ' + Object.entries(died).sort((p, q) => q[1] - p[1]).map(([k, x]) => `${k} ${x}`).join(', '))
  const B = res.reduce((q, r) => q + r.kills.blue, 0), R = res.reduce((q, r) => q + r.kills.red, 0); console.log(`kills blue ${B} red ${R}, ${(B + R) / res.length | 0} a match, wins ${res.filter((r) => r.kills.blue > r.kills.red).length}-${res.filter((r) => r.kills.red > r.kills.blue).length}; squares of 6 m visited ${all.size}; coverage ${(res.reduce((q, r) => q + r.coverage, 0) / res.length).toFixed(2)}`)
  const st = res.flatMap((r) => r.stuck.map((x) => [r.seed, ...x])); console.log(`${res.every((r) => r.stuckMax < 4) ? 'PASS' : 'FAIL'} nobody gets stuck: longest ${Math.max(...res.map((r) => r.stuckMax))} s ${JSON.stringify(st.slice(0, 12))}`); console.log(`${res.every((r) => !r.gone) ? 'PASS' : 'FAIL'} nobody falls out of the map ${res.reduce((q, r) => q + r.gone, 0)}`)
  const e = res.flatMap((r) => r.errors); if (e.length) console.log('ERRORS', e.length, [...new Set(e)].slice(0, 4).join('\n'))
}
