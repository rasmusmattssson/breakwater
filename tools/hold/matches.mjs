// Whole matches of bots only, in plain Node: how often each team wins, how long it takes, how often places change hands, where bots spend their time.
//   node tools/shot.mjs --port 5225 --query "only=world&manual=1" --script tools/hold/dump.mjs       (first: saves the map)
//   node tools/hold/matches.mjs [--n 40] [--mode hold|tdm] [--difficulty regular] [--jobs 6] [--seed 1] [--guns off] [--even] [--limit 200] [--json file]
// --ends swap plays every other match with the teams' ends changed, as matches in a row do in the game; without it blue always has the west.
// --even gives both teams the same guns, which tells an unfair map from unfair guns. A match runs at 60 steps a second, as in the game.
import { fork } from 'node:child_process'
import fs from 'node:fs'
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true
const N = Number(a.n || 40), MODE = a.mode || 'hold', SEED = Number(a.seed || 1), MAP = new URL(a.map ? '../../' + a.map : './map.json', import.meta.url).pathname
const where = (p, h) => h?.at(p)?.id || (p.z < -25.5 ? (p.z < -54.2 ? 'village' : p.z < -38 ? 'woods' : 'siding') : p.z > 20 ? (p.y > 6.5 ? 'bridge' : p.y > 4 ? 'upper deck' : p.y > 1.2 ? 'deck' : 'gangway') : Math.abs(p.x) < 13 && Math.abs(p.z) < 8 ? 'around warehouse' : p.z < -8.6 ? 'yard' : p.z > 8.6 ? 'quay' : 'between')
if (process.send) {
  globalThis.location ??= { search: '?' + ['drops', 'storm'].filter((k) => a[k] === 'off').map((k) => k + '=0').join('&') }
  const { createGame } = await import('../ai/boot.mjs'), { createStats } = await import('../ai/stats.mjs'), { createLaunchers } = await import('../../src/weapons/launchers.js')
  process.on('message', async (seed) => {
    const errors = [], ce = console.error; console.error = (...m) => errors.push(m.map((x) => x?.stack || String(x)).join(' ').slice(0, 400))
    const g = globalThis.__g = await createGame({ map: MAP, seed, mode: 'bots', game: MODE, difficulty: a.difficulty || 'regular', own: !a.even, rules: true, limit: a.limit ? Number(a.limit) : null, turned: a.ends === 'swap' ? seed % 2 === 1 : null }), s = createStats(g), h = g.match.hold
    // the real snowballs and rockets, without their pictures
    const fly = createLaunchers(g); g.weapons.arc = fly.arc; g.weapons.launch = fly.launch; g.scene.add = () => {}
    if (a.guns === 'off' && g.match.guns) g.match.guns.loaded = () => false
    const r = { seed, at: {}, n: 0, takes: [], salvos: { blue: 0, red: 0 }, gunKills: { blue: 0, red: 0 }, gunHurt: 0, half: null, lead: [], high: 0, zip: 0, ladder: 0, mates: 0, byJob: {}, fell: 0, drops: [], stormed: 0, traps0: [] }
    const cap = h ? h.places.map(() => ({ blue: 0, red: 0, both: 0, none: 0, people: 0 })) : []
    const calls = []; r.asked = r.answered = r.answerT = r.fell2 = 0; g.events.on('hold:taking', ({ place, team }) => { if (place.owner && place.owner !== team) { r.asked++; calls.push({ place, own: place.owner, t: g.time.now }) } })
    g.events.on('hold:taken', ({ place, team, by }) => r.takes.push([+g.time.now.toFixed(1), place.id, team, by.length]))
    g.events.on('shipguns:order', ({ team }) => r.salvos[team]++)
    g.events.on('kill', ({ attacker }) => { if (g.match.blast === 'shipguns' && attacker) r.gunKills[attacker.team]++ })
    g.events.on('damage', ({ weaponId }) => { if (g.match.blast === 'shipguns') r.gunHurt++ })
    g.events.on('climb', ({ phase, kind }) => { if (phase === 'start' && kind === 'ladder') r.ladder++ }); g.events.on('zipline', ({ phase }) => { if (phase === 'start') r.zip++ })
    // presents: who got them, how long they lay there, and what came of the gun
    const got = new Map(); g.events.on('drop:taken', ({ drop: d, actor, weaponId, rounds }) => { const e = { gun: weaponId, team: actor.team, wait: +(g.time.now - d.landAt).toFixed(1), rounds, shots: 0, bursts: 0, hits: 0, kills: 0, self: 0, life: 0, d: [] }; r.drops.push(e); got.set(actor, e); e.at = g.time.now })
    g.events.on('drop:gone', ({ drop: d, quiet }) => { if (!quiet) r.drops.push({ gun: d.weaponId, team: null }) })
    g.events.on('launch', ({ shooter }) => { const e = got.get(shooter); if (e) { e.shots++; e.from = shooter.position.clone() } }); g.events.on('launch:burst', ({ shooter, hits, point }) => { const e = got.get(shooter); if (e) { e.bursts++; e.d.push(+(e.from || shooter.position).distanceTo(point).toFixed(1)); if (hits) e.hits++ } })
    g.events.on('kill', ({ victim, attacker, weaponId }) => { const e = got.get(attacker); if (e && (weaponId === 'snowball' || weaponId === 'firework')) { if (victim === attacker) e.self++; else e.kills++ } const o = got.get(victim); if (o) { o.life = +(g.time.now - o.at).toFixed(1); got.delete(victim) } })
    const DT = 1 / 60; let i = 0; const t0 = performance.now()
    for (; i < 60 * 1500 && g.match.state === 'playing'; i++) {
      g.tick(DT); fly.update(DT); s.sample(DT); if (g.weather?.storm > 0.5) r.stormed += DT
      // an attack on a held place ends when the place is lost, or saved: the level is full again
      if (i % 6 === 0) for (let k = calls.length; k--;) { const c = calls[k], q = c.place; if (!c.in && q[c.own] > 0) { c.in = true; r.answered++; r.answerT += g.time.now - c.t } if (q.owner !== c.own) { r.fell2++; calls.splice(k, 1) } else if (!q.taking) calls.splice(k, 1) }
      if (i % 30) continue
      const S = g.match.scores, L = Math.sign(S.blue - S.red); if (L && L !== r.lead.at(-1)?.[1]) r.lead.push([g.match.timeLimit - g.match.timeLeft, L])
      if (h) h.places.forEach((q, k) => { const c = cap[k]; c[q.owner || 'none'] += 0.5; if (q.contested) c.both += 0.5; c.people += q.blue + q.red })
      for (const q of g.actors.list) if (q.alive) { r.n++; const w = where(q.position, h); r.at[w] = (r.at[w] || 0) + 1; if (q.position.y < -0.5) { r.fell++; if (r.traps0.length < 9) r.traps0.push([q.name, +g.time.now.toFixed(1), 'fell', ...q.position.toArray().map((v) => +v.toFixed(1))]) } const b = g.ai.brains.get(q), j = b?.errand ? 'present' : b?.gun ? 'gun' : b?.order?.job || 'free'; r.byJob[j] = (r.byJob[j] || 0) + 1 }
    }
    const q = s.result(), T = i * DT; r.time = T; r.scores = { ...g.match.scores }; r.winner = g.match.winner; r.reason = g.match.endReason; r.cap = cap; r.kills = q.kills; r.broken = q.broken; r.trapMax = q.trapMax; r.trapWhere = q.trapWhere; r.trapped = q.trapped; r.traps = q.traps; r.stuckMax = q.stuckMax; r.stuckWhere = q.stuckWhere; r.stuck = q.stuckList; r.jitter = q.jitterMax; r.jitterWhere = q.jitterWhere; r.ai = q.ai; r.modes = q.modes; r.frags = q.frags; r.life = q.life; r.simMs = Math.round(performance.now() - t0); r.errors = errors.slice(0, 5); r.names = h?.places.map((p) => p.id)
    console.error = ce; process.send(r)
  }); process.send('ready')
} else {
  const seeds = Array.from({ length: N }, (_, i) => SEED + i), res = []
  await Promise.all(Array.from({ length: Math.min(Number(a.jobs || 6), N) }, () => new Promise((ok) => { const c = fork(new URL(import.meta.url).pathname, v, { stdio: 'inherit' }); c.on('message', (m) => { if (m !== 'ready') res.push(m); const s = seeds.shift(); if (s === undefined) { c.kill(); return ok() } c.send(s) }); c.on('exit', (code) => { if (code) { console.log('worker died', code); ok() } }) })))
  if (!res.length) process.exit(1)
  if (a.json) fs.writeFileSync(a.json, JSON.stringify(res))
  const sum = (f) => res.reduce((x, r) => x + f(r), 0), avg = (f, d = 1) => +(sum(f) / res.length).toFixed(d), pct = (x, d = 0) => (100 * x).toFixed(d) + '%', q = (f, k) => { const l = res.map(f).sort((x, y) => x - y); return l[Math.min(l.length - 1, Math.floor(l.length * k))] }
  const B = res.filter((r) => r.winner === 'blue').length, R = res.filter((r) => r.winner === 'red').length, D = res.length - B - R, KB = sum((r) => r.kills.blue), KR = sum((r) => r.kills.red)
  const se = Math.sqrt(0.25 / Math.max(1, B + R)); console.log(`${MODE} ${a.difficulty || 'regular'}${a.even ? ' same guns' : ''}${a.guns === 'off' ? ' no ship guns' : ''}: ${res.length} matches | wins blue ${B} red ${R} draw ${D} = blue ${pct(B / Math.max(1, B + R), 1)} (one standard error ${pct(se, 1)})`)
  { const d = res.map((r) => r.scores.blue - r.scores.red), m = d.reduce((x, y) => x + y, 0) / d.length, sd = Math.sqrt(d.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, d.length - 1)); console.log(`point difference blue minus red ${m.toFixed(1)}, one standard error ${(sd / Math.sqrt(d.length)).toFixed(1)}`) }
  console.log(`length min/median/max ${(q((r) => r.time, 0) / 60).toFixed(1)}/${(q((r) => r.time, 0.5) / 60).toFixed(1)}/${(q((r) => r.time, 0.999) / 60).toFixed(1)} min, within 8 to 10 min ${pct(res.filter((r) => r.time >= 470 && r.time <= 610).length / res.length)}, ended by ${JSON.stringify(res.reduce((o, r) => (o[r.reason] = (o[r.reason] || 0) + 1, o), {}))}`)
  console.log(`points blue ${avg((r) => r.scores.blue)} red ${avg((r) => r.scores.red)}, loser gets ${avg((r) => Math.min(r.scores.blue, r.scores.red))} | kills blue ${KB} red ${KR} (blue ${pct(KB / (KB + KR), 1)}), ${avg((r) => (r.kills.blue + r.kills.red) / r.time * 60)} a minute, life ${avg((r) => r.life)} s`)
  const third = (r) => r.lead.filter(([t]) => t > r.time * 2 / 3).length - 0, halfWins = res.filter((r) => { const l = r.lead.filter(([t]) => t <= r.time / 2).at(-1); return l && r.winner && (l[1] > 0) === (r.winner === 'blue') }).length
  console.log(`open until late: leader at half time wins ${pct(halfWins / Math.max(1, B + R))}, lead changes ${avg((r) => r.lead.length - 1)} a match, in the last third in ${pct(res.filter((r) => third(r) > 0).length / res.length)} of matches`)
  if (res[0].cap.length) res[0].names.forEach((n, k) => { const T = sum((r) => r.time), c = (f) => sum((r) => r.cap[k][f]) / T, t = res.flatMap((r) => r.takes.filter((x) => x[1] === n)); console.log(`  ${n.padEnd(10)} blue ${pct(c('blue'))} red ${pct(c('red'))} nobody ${pct(c('none'))} fought over ${pct(c('both'))} | changes hands ${(t.length / res.length).toFixed(1)} a match (blue ${t.filter((x) => x[2] === 'blue').length}, red ${t.filter((x) => x[2] === 'red').length}), people there ${(sum((r) => r.cap[k].people) * 0.5 / T).toFixed(2)}, first taken after ${(res.reduce((x, r) => x + (r.takes.find((y) => y[1] === n)?.[0] ?? r.time), 0) / res.length).toFixed(0)} s`) })
  if (res[0].cap.length) console.log(`attacks on a held place ${avg((r) => r.asked)} a match, beaten off ${pct(1 - sum((r) => r.fell2) / Math.max(1, sum((r) => r.asked)))}, a defender steps in ${pct(sum((r) => r.answered) / Math.max(1, sum((r) => r.asked)))}, after ${(sum((r) => r.answerT) / Math.max(1, sum((r) => r.answered))).toFixed(1)} s on average`)
  const n = sum((r) => r.n), at = {}, jb = {}; for (const r of res) { for (const k in r.at) at[k] = (at[k] || 0) + r.at[k]; for (const k in r.byJob) jb[k] = (jb[k] || 0) + r.byJob[k] }
  console.log('time spent ' + Object.entries(at).sort((x, y) => y[1] - x[1]).map(([k, x]) => `${k} ${pct(x / n, 1)}`).join(', ')); console.log('jobs ' + Object.entries(jb).map(([k, x]) => `${k} ${pct(x / n)}`).join(', ') + ` | ladders ${avg((r) => r.ladder)}, ziplines ${avg((r) => r.zip)} a match`)
  console.log(`ship guns: salvos blue ${sum((r) => r.salvos.blue)} red ${sum((r) => r.salvos.red)} (${avg((r) => r.salvos.blue + r.salvos.red)} a match), kills ${sum((r) => r.gunKills.blue + r.gunKills.red)} = ${(sum((r) => r.gunKills.blue + r.gunKills.red) / Math.max(1, sum((r) => r.salvos.blue + r.salvos.red))).toFixed(2)} a salvo, people hurt ${(sum((r) => r.gunHurt) / Math.max(1, sum((r) => r.salvos.blue + r.salvos.red))).toFixed(2)}`)
  { const D = res.flatMap((r) => r.drops), T = D.filter((d) => d.team), n = (f) => T.filter(f).length, S = (l, f) => l.reduce((x, d) => x + f(d), 0)
    if (D.length) { console.log(`presents ${(D.length / res.length).toFixed(1)} a match: blue ${n((d) => d.team === 'blue')} red ${n((d) => d.team === 'red')}, left lying ${D.length - T.length}, opened after ${(S(T, (d) => d.wait) / T.length).toFixed(1)} s on average, at most ${Math.max(...T.map((d) => d.wait))} | storm ${avg((r) => r.stormed)} s a match`)
      for (const id of ['snowball', 'firework']) { const l = T.filter((d) => d.gun === id), far = l.flatMap((d) => d.d).sort((x, y) => x - y); if (l.length) console.log(`  ${id.padEnd(9)} ${l.length} taken: fired ${(S(l, (d) => d.shots) / l.length).toFixed(1)} of ${l[0].rounds}, ${pct(S(l, (d) => d.hits) / Math.max(1, S(l, (d) => d.bursts)))} hurt somebody, kills ${(S(l, (d) => d.kills) / l.length).toFixed(2)} each (blue ${S(l.filter((d) => d.team === 'blue'), (d) => d.kills)} red ${S(l.filter((d) => d.team === 'red'), (d) => d.kills)}), hit the shooter fatally ${S(l, (d) => d.self)} times, burst ${far[0]} m away at least, ${pct(far.filter((v) => v < 9).length / Math.max(1, far.length))} nearer than 9 m, half within ${far[far.length >> 1]} m, never fired ${n((d) => d.gun === id && !d.shots)}`) } } }
  if (a.traps) for (const r of res) for (const t of [...r.traps, ...r.traps0]) console.log('trap', r.seed, JSON.stringify(t))
  const worst = res.reduce((x, r) => (r.stuckMax > x.stuckMax ? r : x)), wt = res.reduce((x, r) => (r.trapMax > x.trapMax ? r : x)), wj = res.reduce((x, r) => (r.jitter > x.jitter ? r : x)); console.log(`${worst.stuckMax < 3 && wt.trapMax < 3 ? 'PASS' : 'FAIL'} nobody stuck: trapped within 1.2 m at most ${wt.trapMax} s (seed ${wt.seed}, ${JSON.stringify(wt.trapWhere)}), over 3 s ${sum((r) => r.trapped)} times in ${N} matches, ${sum((r) => r.broken)} pictures with a broken speed | standing still ${worst.stuckMax} s (seed ${worst.seed}, ${JSON.stringify(worst.stuckWhere)}), to and fro ${wj.jitter} s (seed ${wj.seed}, ${JSON.stringify(wj.jitterWhere)}) | fell out ${sum((r) => r.fell)}`)
  console.log(`time for the bots per frame: average ${avg((r) => r.ai.avg, 3)} ms, p99 ${avg((r) => r.ai.p99, 3)}, worst ${Math.max(...res.map((r) => r.ai.max))} | one match takes ${avg((r) => r.simMs / 1000)} s to simulate`)
  const e = res.flatMap((r) => r.errors); if (e.length) console.log('ERRORS', e.length, [...new Set(e)].slice(0, 4).join('\n'))
}
