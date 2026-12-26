// Hundreds of nights in plain Node, a bot in the player's place: how often the four stand until dawn, how long it takes, what beats them.
//   node tools/night/nights.mjs [--n 40] [--difficulty regular] [--jobs 3] [--seed 1] [--json file] [--log]
import { fork } from 'node:child_process'
import fs from 'node:fs'
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true
const N = Number(a.n || 40), SEED = Number(a.seed || 1), LEVEL = a.difficulty || 'regular'
if (process.send) {
  const { createNight } = await import('./boot.mjs'), { createStats } = await import('../ai/stats.mjs')
  process.on('message', async (seed) => {
    const errors = [], ce = console.error; console.error = (...m) => errors.push(m.map((x) => x?.stack || String(x)).join(' ').slice(0, 400))
    const t0 = performance.now(), g = await createNight({ seed, difficulty: LEVEL }), t1 = performance.now(), M = g.match.night, s = createStats(g), r = { seed, waves: [], downs: 0, ups: 0, outs: 0, stolen: 0, kills: { blue: 0, red: 0 }, ran: 0, maxAlive: 0, nuts: 0, seenStart: 0, log: [], inside: 0, n: 0, bodies: 0 }
    const say = (t) => a.log && r.log.push(`${g.time.now.toFixed(1)} ${t}`); let w = null
    g.events.on('night:wave', (e) => { w = { wave: e.wave, at: g.time.now, downs: 0, outs: 0 }; r.waves.push(w); say(`WAVE ${e.wave} ${e.name} from ${e.sides}`) }); g.events.on('night:over', () => { w.time = g.time.now - w.at; say('over') })
    g.events.on('night:down', ({ actor, by }) => { r.downs++; if (w) w.downs++; say(`${actor.name} down by ${by?.name} (${by?.kind || by?.weaponId}) at ${actor.position.toArray().map((x) => x.toFixed(0))}`) }); g.events.on('night:up', ({ actor, by }) => { if (by) { r.ups++; say(`${by.name} helped ${actor.name}`) } })
    g.events.on('night:out', ({ actor }) => { r.outs++; if (w) w.outs++; say(actor.name + ' is out') }); g.events.on('night:stolen', ({ left }) => { r.stolen++; say('present gone, left ' + left) }); g.events.on('night:thieves', ({ on }) => say('thieves ' + on))
    g.events.on('kill', ({ victim, attacker, weaponId }) => { r.kills[attacker?.team === 'blue' ? 'blue' : 'red']++ ; if (victim.team === 'red') say(`${attacker?.name} got ${victim.name} (${victim.kind || victim.weaponId}) ${M.left}`) })
    const DT = 1 / 60; let i = 0; const seen = new Map()
    for (; i < 60 * 1800 && g.match.state === 'playing'; i++) {
      g.tick(DT); s.sample(DT); let k = 0, nuts = 0; if (i % 15) continue
      for (const q of g.actors.list) if (q.alive) { k++; if (q.kind === 'nutcracker') nuts++; if (q.team === 'blue') { r.n++; if (M.inside(q)) r.inside++ } if (q.position.y < -1) r.fell = [q.name, g.time.now] }
      r.maxAlive = Math.max(r.maxAlive, k); r.nuts = Math.max(r.nuts, nuts)
      // nobody may stand about: how long the last enemies of a wave take
      if (M.state === 'wave' && M.since > 170) { const q = M.them.find((o) => o.alive); if (q && !w.stuck) { w.stuck = `${q.name} ${q.kind || q.weaponId} at ${q.position.toArray().map((x) => x.toFixed(1))} mode ${g.ai.brains.get(q)?.mode}`; say('LONG ' + w.stuck) } }
    }
    const q = s.result(); r.time = i * DT; r.wave = M.wave; r.done = M.done; r.won = M.state === 'won'; r.reason = M.reason || g.match.endReason || 'NEVER'; r.ran = M.ran; r.presents = M.presents; r.stuck = [q.stuckMax, q.stuckWhere]; r.trap = [q.trapMax, q.trapWhere]; r.ms = [t1 - t0, performance.now() - t1]; r.score = g.actors.list.map((o) => [o.name, o.team, o.kills, o.deaths, o.helped || 0]).filter((o) => o[1] === 'blue'); r.errors = errors
    console.error = ce; process.send(r)
  }); process.send('ready')
} else {
  const seeds = Array.from({ length: N }, (_, i) => SEED + i), res = []
  await Promise.all(Array.from({ length: Math.min(Number(a.jobs || 3), N) }, () => new Promise((ok) => { const c = fork(new URL(import.meta.url).pathname, v, { stdio: 'inherit' }); c.on('message', (m) => { if (m !== 'ready') res.push(m); const s = seeds.shift(); if (s === undefined) { c.kill(); return ok() } c.send(s) }); c.on('exit', () => ok()) })))
  if (!res.length) process.exit(1); if (a.json) fs.writeFileSync(a.json, JSON.stringify(res)); res.sort((x, y) => x.seed - y.seed)
  if (a.log) for (const r of res) console.log(`--- night ${r.seed}\n` + r.log.join('\n'))
  const avg = (f, l = res, d = 1) => +(l.reduce((x, r) => x + f(r), 0) / Math.max(1, l.length)).toFixed(d), pct = (x) => (100 * x).toFixed(0) + '%', W = res.filter((r) => r.won), T = res.map((r) => r.time / 60).sort((x, y) => x - y), p = W.length / res.length
  console.log(`${LEVEL}: ${res.length} nights, won ${W.length} = ${pct(p)} (one standard error ${pct(Math.sqrt(p * (1 - p) / res.length))}) | won nights take ${avg((r) => r.time / 60, W)} min, all ${T[0].toFixed(1)} to ${T.at(-1).toFixed(1)}`)
  console.log('ends: ' + JSON.stringify(res.reduce((o, r) => { const k = r.won ? 'dawn' : `${r.reason} in wave ${r.wave}`; o[k] = (o[k] || 0) + 1; return o }, {})))
  for (let k = 1; k <= 10; k++) { const l = res.flatMap((r) => r.waves.filter((w) => w.wave === k)); if (l.length) console.log(`  wave ${String(k).padStart(2)}: reached ${String(l.length).padStart(3)}, ${avg((w) => w.time || 0, l.filter((w) => w.time))} s on average, longest ${Math.max(0, ...l.map((w) => w.time || 0)).toFixed(0)} s, down ${avg((w) => w.downs, l)}, out ${avg((w) => w.outs, l)}`) }
  console.log(`a night: ${avg((r) => r.downs)} times down, ${avg((r) => r.ups)} helped up, ${avg((r) => r.outs)} out, presents left ${avg((r) => r.presents)}, ran off ${avg((r) => r.ran, res, 2)} | ours inside ${pct(avg((r) => r.inside / r.n, res, 3))} of the time | alive at once at most ${Math.max(...res.map((r) => r.maxAlive))}, nutcrackers ${Math.max(...res.map((r) => r.nuts))}`)
  const st = res.reduce((x, r) => (r.stuck[0] > x.stuck[0] ? r : x)), tr = res.reduce((x, r) => (r.trap[0] > x.trap[0] ? r : x)); console.log(`nobody stuck: longest pushing against something ${st.stuck[0]} s (seed ${st.seed}, ${JSON.stringify(st.stuck[1])}), trapped ${tr.trap[0]} s (seed ${tr.seed}, ${JSON.stringify(tr.trap[1])})`)
  const lg = res.flatMap((r) => r.waves.filter((w) => w.stuck).map((w) => `seed ${r.seed} wave ${w.wave}: ${w.stuck}`)); if (lg.length) console.log('LONG WAVES ' + lg.length + '\n  ' + lg.slice(0, 6).join('\n  '))
  const e = res.flatMap((r) => r.errors); if (e.length) console.log('ERRORS', e.length, [...new Set(e)].slice(0, 4).join('\n')); const f = res.filter((r) => r.fell); if (f.length) console.log('FELL', JSON.stringify(f.map((r) => r.fell)))
  console.log(`${avg((r) => r.ms[1] / 1000)} s to play one, ${avg((r) => r.ms[0] / 1000)} s to load`)
}
