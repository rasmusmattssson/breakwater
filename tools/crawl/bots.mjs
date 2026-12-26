// Whole matches of bots in plain Node: who lies down, where, how long, how near the enemy is, and whether anybody stays lying or gets stuck.
//   node tools/crawl/bots.mjs [--n 6] [--mode tdm|hold] [--jobs 3] [--map tools/hold/map.json]
import { fork } from 'node:child_process'
import { tally } from '../climb/lib.mjs'
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i += 2) a[v[i].slice(2)] = v[i + 1]
if (process.send) {
  globalThis.location ??= { search: '' }
  const { createGame } = await import('../ai/boot.mjs'), { isLow } = await import('../../src/core/physics.js'), { createLaunchers } = await import('../../src/weapons/launchers.js')
  process.on('message', async (seed) => {
    const errors = [], ce = console.error; console.error = (...m) => errors.push(m.map((x) => x?.stack || String(x)).join(' ').slice(0, 500))
    const g = await createGame({ map: new URL('../../' + (a.map || 'tools/hold/map.json'), import.meta.url).pathname, seed, mode: 'bots', game: a.mode || 'tdm', difficulty: 'regular', own: true, rules: true }), D = 1 / 60, fly = createLaunchers(g); g.weapons.arc = fly.arc; g.weapons.launch = fly.launch; g.scene.add = () => {}
    const r = { seed, falls: [], life: 0, low: 0, crawl: 0, two: 0, max: 0, wait: 0, kills: 0, lowDead: 0, lowKill: 0, nut: 0, under: 0, notice: { low: [], up: [] }, errors }, on = new Map()
    const near = (q) => { let d = 99; for (const e of g.actors.list) if (e.alive && e.team !== q.team) d = Math.min(d, e.position.distanceTo(q.position)); return d }
    g.events.on('lie', ({ actor: q, phase }) => { const b = g.ai.brains.get(q); if (phase === 'down') { on.set(q, { t: g.time.now, d: near(q), kind: q.kind || q.weaponId, mode: b?.mode, crawled: 0, at: q.position.toArray().map((x) => +x.toFixed(1)) }); if (q.kind === 'nutcracker') r.nut++ } })
    g.events.on('kill', ({ victim, attacker }) => { r.kills++; if (isLow(victim)) r.lowDead++; if (attacker && isLow(attacker)) r.lowKill++ })
    let i = 0; const wait = new Map()
    for (; i < 60 * 1500 && g.match.state === 'playing'; i++) {
      g.tick(D); fly.update(D); const n = { blue: 0, red: 0 }
      for (const q of g.actors.list) {
        if (!q.alive) { const o = on.get(q); if (o) { on.delete(q); r.falls.push({ ...o, t: g.time.now - o.t, dead: true }) } continue }
        r.life += D; const o = on.get(q)
        if (!q.lying) { if (o) { on.delete(q); r.falls.push({ ...o, t: g.time.now - o.t }) } continue }
        if (isLow(q)) { r.low += D; n[q.team]++; if (o && q.prone.pace > 0.25) { r.crawl += D; o.crawled += q.prone.pace * D } }
        const b = g.ai.brains.get(q), w = b && !b.lie && !q.prone.busy ? (wait.get(q) || 0) + D : 0; wait.set(q, w); r.wait = Math.max(r.wait, w)
        const f = g.physics.groundAt(q.position.x, q.position.z, q.position.y + 0.3, 1.2); if (!f || q.position.y < f.y - 0.06) r.under++
      }
      r.max = Math.max(r.max, n.blue, n.red); if (n.blue + n.red > 1) r.two += D
    }
    r.time = i * D; console.error = ce; process.send(r)
  }); process.send('ready')
} else {
  const N = Number(a.n || 6), seeds = Array.from({ length: N }, (_, i) => i + 1), res = [], T = tally()
  await Promise.all(Array.from({ length: Math.min(N, Number(a.jobs || 3)) }, () => new Promise((ok) => { const c = fork(new URL(import.meta.url).pathname, v); c.on('message', (m) => { if (m !== 'ready') res.push(m); const s = seeds.shift(); if (s === undefined) { c.kill(); ok() } else c.send(s) }); c.on('exit', ok) })))
  const sum = (f) => res.reduce((x, r) => x + f(r), 0), F = res.flatMap((r) => r.falls), min = sum((r) => r.time) / 60, q = (l, k) => [...l].sort((x, y) => x - y)[Math.min(l.length - 1, Math.floor(l.length * k))], by = (k) => { const o = {}; for (const f of F) o[f[k]] = (o[f[k]] || 0) + 1; return JSON.stringify(o) }
  console.log(`${res.length} matches, ${min.toFixed(0)} minutes: ${F.length} times down = ${(F.length / min).toFixed(1)} a minute among all, ${(100 * sum((r) => r.low) / sum((r) => r.life)).toFixed(1)}% of all time alive, crawling ${(100 * sum((r) => r.crawl) / Math.max(1, sum((r) => r.low))).toFixed(0)}% of that`)
  console.log(`who ${by('kind')} | when ${by('mode')} | seconds down: half ${q(F.map((f) => f.t), 0.5)?.toFixed(1)}, longest ${q(F.map((f) => f.t), 1)?.toFixed(1)} | nearest enemy when going down: least ${q(F.map((f) => f.d), 0)?.toFixed(1)} m, one in ten below ${q(F.map((f) => f.d), 0.1)?.toFixed(1)}, half below ${q(F.map((f) => f.d), 0.5)?.toFixed(1)} | killed while down ${sum((r) => r.lowDead)}, killed somebody from the ground ${sum((r) => r.lowKill)} of ${sum((r) => r.kills)}`)
  console.log('where', JSON.stringify(F.slice(0, 12).map((f) => [f.kind, f.mode, ...f.at])))
  const E = res.flatMap((r) => r.errors); T.check(res.length === N && !E.length, 'no errors', E.slice(0, 2).join('\n')); T.check(F.length > 0, 'bots lie down'); T.check(F.length / min < 6, 'not tiresomely often', `${(F.length / min).toFixed(1)} a minute among all`)
  T.check(sum((r) => r.nut) === 0, 'the nutcracker never lies'); T.check(Math.max(...res.map((r) => r.wait)) < 5, 'nobody stays lying against his will', `at most ${Math.max(...res.map((r) => r.wait)).toFixed(2)} s`)
  T.check(q(F.map((f) => f.t), 1) < 60, 'nobody lies for ever'); T.check(sum((r) => r.under) < 30, 'nobody under the ground', `${sum((r) => r.under)} pictures`); T.check(Math.max(...res.map((r) => r.max)) <= 3, 'never a whole team at once', `at most ${Math.max(...res.map((r) => r.max))}`); T.done()
}
