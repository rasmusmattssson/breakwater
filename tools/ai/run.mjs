// Runs simulated matches and prints the numbers.
//   node tools/ai/run.mjs [--n 8] [--time 300] [--mode bots|sim] [--difficulty regular] [--map arena|tools/ai/maps/world.json]
//                         [--ai real|stub] [--heat shots/ai/x.png] [--lines] [--per] [--jobs 5] [--seed 1] [--weapons ar,smg] [--dt 0.0166] [--full] [--match real|stub] [--scale 0.5]
import { fork } from 'node:child_process'
import fs from 'node:fs'
const a = {}; const v = process.argv.slice(2)
for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true
const opt = { n: Number(a.n || 4), time: Number(a.time || 300), mode: a.mode || 'bots', difficulty: a.difficulty || 'regular', map: a.map || 'arena', ai: a.ai || 'real', seed: Number(a.seed || 1), weapons: a.weapons ? a.weapons.split(',') : null, dt: Number(a.dt || 1 / 60), damageScale: a.scale ? Number(a.scale) : null, match: a.match || 'real', scoreLimit: a.limit ? Number(a.limit) : 1e9, primary: a.primary || 'ar' }

if (process.send) {
  const { createGame } = await import('./boot.mjs'), { createStats } = await import('./stats.mjs')
  process.on('message', async ({ seed, heat, lines }) => {
    const errors = []; const ce = console.error; console.error = (...m) => { errors.push(m.map((x) => x?.stack || String(x)).join(' ').slice(0, 400)) }
    const g = await createGame({ ...opt, seed })
    if (opt.mode === 'sim') g.control = (await import('./simplayer.mjs')).createSimPlayer(g)
    const s = createStats(g), t0 = performance.now()
    const n = Math.round(opt.time / opt.dt)
    for (let i = 0; i < n && g.match.state === 'playing'; i++) { g.tick(opt.dt); s.sample(opt.dt) }
    const r = s.result(); r.seed = seed; r.simMs = Math.round(performance.now() - t0); r.errors = errors.slice(0, 5); r.errorCount = errors.length; r.navMs = Math.round(g.navMs); r.aiLoadMs = Math.round(g.aiLoadMs); r.nodes = g.nav.nodes.length; r.scores = g.match.scores
    r.frag = g.grenades.log.length; r.debug = g.ai.stats
    if (heat) (await import('./png.mjs')).heatMap(heat, g, s, { lines, scale: r.nodes > 9000 ? 8 : 12 })
    console.error = ce; process.send(r)
  })
  process.send('ready')
} else {
  const seeds = Array.from({ length: opt.n }, (_, i) => opt.seed + i), res = [], jobs = Math.min(Number(a.jobs || 5), opt.n)
  await Promise.all(Array.from({ length: jobs }, () => new Promise((ok) => {
    const c = fork(new URL(import.meta.url).pathname, v, { stdio: 'inherit' })
    const next = () => { if (!seeds.length) { c.kill(); return ok() } const seed = seeds.shift(); c.send({ seed, heat: a.heat && seed === opt.seed ? a.heat : null, lines: !!a.lines }) }
    c.on('message', (m) => { if (m !== 'ready') res.push(m); next() })
    c.on('exit', (code) => { if (code) { console.log('worker died', code); ok() } })
  })))
  res.sort((x, y) => x.seed - y.seed)
  const mean = (f) => +(res.reduce((x, r) => x + f(r), 0) / res.length).toFixed(3), worst = (f) => Math.max(...res.map(f))
  const tot = (f) => res.reduce((x, r) => x + f(r), 0)
  if (a.json) fs.writeFileSync(a.json, JSON.stringify(res))
  if (a.full) console.log(JSON.stringify(res[0], null, 1))
  const B = tot((r) => r.kills.blue), R = tot((r) => r.kills.red)
  console.log(`${opt.mode} ${opt.difficulty} ${opt.map} x${res.length} ${opt.time}s | kills blue ${B} red ${R} (blue ${(B / (B + R) * 100).toFixed(1)}%) wins ${res.filter((r) => r.kills.blue > r.kills.red).length}-${res.filter((r) => r.kills.blue < r.kills.red).length} | per min ${mean((r) => r.killsPerMin)} | errors ${tot((r) => r.errorCount)}`)
  console.log(`acc ${mean((r) => r.acc)} near ${mean((r) => r.accNear)} far ${mean((r) => r.accFar)} | ttk p50 ${mean((r) => r.ttk.p50)} p90 ${mean((r) => r.ttk.p90)} | seen->kill p50 ${mean((r) => r.seenKill.p50)} p90 ${mean((r) => r.seenKill.p90)} fightVis ${mean((r) => r.fightVis)} | dist p10/50/90 ${mean((r) => r.killDist.p10)}/${mean((r) => r.killDist.p50)}/${mean((r) => r.killDist.p90)} | life p50 ${mean((r) => r.life)} | hs ${mean((r) => r.headshots)}`)
  console.log(`coverage ${mean((r) => r.coverage)} bunch ${mean((r) => r.bunch)} | stuck max ${worst((r) => r.stuckMax)} jitter max ${worst((r) => r.jitterMax)} | ownCover ${mean((r) => r.ownCover)} teamBlocked ${mean((r) => r.teamBlocked)} | spawnHits ${mean((r) => r.spawnHits)} spawnKills ${mean((r) => r.spawnKills)} | frags ${mean((r) => r.frags)} | max turn ${worst((r) => r.maxTurnDeg)} deg/s`)
  console.log(`ai ms avg ${mean((r) => r.ai.avg)} p99 ${mean((r) => r.ai.p99)} max ${worst((r) => r.ai.max)} | load ${res[0].aiLoadMs} nav ${res[0].navMs} nodes ${res[0].nodes} | sim ${mean((r) => r.simMs)} ms`)
  const bw = {}; for (const r of res) for (const [k, n] of Object.entries(r.byWeapon)) bw[k] = (bw[k] || 0) + n
  const pw = {}; for (const r of res) for (const p of r.per) if (!p.you) { const q = (pw[p.weapon] ||= { n: 0, k: 0, d: 0, shots: 0, hit: 0, moving: 0, sprint: 0, speed: 0, suicides: 0 }); q.n++; q.k += p.k; q.d += p.d; q.shots += p.shots; q.hit += p.acc * p.shots; q.moving += p.moving; q.sprint += p.sprint; q.speed += p.speed; q.suicides += p.suicides }
  console.log('kills by', JSON.stringify(bw), '| K/D acc moving sprint by gun:', Object.entries(pw).map(([k, q]) => `${k} ${(q.k / Math.max(1, q.d)).toFixed(2)} ${(q.hit / Math.max(1, q.shots)).toFixed(2)} ${(q.moving / q.n).toFixed(2)} ${(q.sprint / q.n).toFixed(2)}${q.suicides ? ' sui' + q.suicides : ''}`).join(' | '))
  const modes = {}; for (const r of res) for (const [k, n] of Object.entries(r.modes)) modes[k] = +((modes[k] || 0) + n / res.length).toFixed(3)
  console.log('modes', JSON.stringify(modes))
  if (a.trans) { const t = {}; for (const r of res) for (const [k, n] of Object.entries(r.trans)) t[k] = (t[k] || 0) + n / res.length; console.log('transitions per match', Object.entries(t).sort((x, y) => y[1] - x[1]).slice(0, 40).map(([k, n]) => `${k} ${n.toFixed(0)}`).join(', ')) }
  const st = res.flatMap((r) => r.stuckList.map((x) => [r.seed, ...x])); if (st.length) console.log('stuck', st.length, JSON.stringify(st.slice(0, 8)))
  if (opt.mode === 'sim') {
    const me = res.map((r) => r.per.find((p) => p.you)), k = me.reduce((x, p) => x + p.k, 0), d = me.reduce((x, p) => x + p.d, 0)
    const f = []; for (const r of res) r.focus.forEach((x, i) => { f[i] = (f[i] || 0) + x / res.length })
    console.log(`PLAYER K/D ${(k / Math.max(1, d)).toFixed(2)} (${k}/${d}, per match ${(k / res.length).toFixed(1)}/${(d / res.length).toFixed(1)}) acc ${mean((r) => r.per.find((p) => p.you).acc)} | enemies on player ${f.map((x) => (x || 0).toFixed(2)).join(' ')} max ${worst((r) => r.focusMax)} | spread of K/D ${me.map((p) => (p.k / Math.max(1, p.d)).toFixed(1)).join(' ')}`)
  }
  if (a.per) for (const p of res[0].per) console.log(JSON.stringify(p))
  const errs = res.flatMap((r) => r.errors); if (errs.length) console.log('ERRORS\n' + [...new Set(errs)].slice(0, 5).join('\n'))
  console.log('')
}
