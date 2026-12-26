// What nutcrackers and scouts do in whole matches of bots, in plain Node: how long they live, what they reach, whom they kill and who brings them down.
//   node tools/kinds/lives.mjs [--n 24] [--jobs 4] [--mode hold|tdm] [--map tools/hold/map.json] [--difficulty regular] [--seed 1]
import { fork } from 'node:child_process'
import path from 'node:path'
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true
const N = Number(a.n || 24), MODE = a.mode || 'hold', MAP = path.resolve(a.map || new URL('../hold/map.json', import.meta.url).pathname), r1 = (x) => +x.toFixed(1)
if (process.send) {
  const { createGame } = await import('../ai/boot.mjs'), { createLaunchers } = await import('../../src/weapons/launchers.js')
  process.on('message', async (seed) => {
    const g = await createGame({ map: MAP, seed, mode: 'bots', game: MODE, difficulty: a.difficulty || 'regular', own: true, rules: true }), E = g.events, now = () => g.time.now, K = g.match.kinds
    const fly = createLaunchers(g); g.weapons.arc = fly.arc; g.weapons.launch = fly.launch; g.scene.add = () => {} // the guns out of the presents, without their pictures
    const nuts = [], scouts = [], live = new Map(), held = new Map(), block = { n: 0, max: 0, at: null }, fire = new Map(), calls = [], errors = [], ce = console.error; console.error = (...m) => errors.push(String(m[0]?.stack || m[0]).slice(0, 300))
    E.on('spawn', ({ actor: q }) => { const kind = q.kind || (q.isBot && q.weaponId === 'sniper' ? 'scout' : null); if (!kind) return; const l = { kind, from: { woods: 0, high: 0, low: 0 }, team: q.team, t0: now(), at0: q.position.toArray(), walked: 0, rest: 0, trap: 0, trapMax: 0, places: [], kills: 0, dealt: 0, shots: 0, hits: 0, by: {}, part: {}, still: 0, woods: 0, high: 0, last: q.position.clone(), seen: [], far: [], lead: [], perches: 0 }; live.set(q, l); (q.kind === 'nutcracker' ? nuts : scouts).push(l) })
    E.on('damage', ({ victim, attacker, amount, weaponId, part }) => { const l = live.get(victim); if (l) { l.by[weaponId] = (l.by[weaponId] || 0) + amount; l.part[part] = (l.part[part] || 0) + amount } const k = attacker && live.get(attacker); if (k) { k.dealt += amount; k.hits++ } })
    E.on('kill', ({ victim, attacker, weaponId, distance }) => { const l = live.get(victim); if (l) { l.life = now() - l.t0; l.end = weaponId; live.delete(victim) } const k = attacker && live.get(attacker); if (k) { k.kills++; k.far.push(distance); k.seen.push([victim.id, now()]) } })
    E.on('shot', ({ shooter }) => { const l = live.get(shooter); if (!l) return; l.shots++; if (l.kind === 'scout') { const b = g.ai.brains.get(shooter), c = b.target, y = shooter.position.y; l.from[shooter.position.z < -37 ? 'woods' : y > 2.3 ? 'high' : 'low']++; if (c && l.on === c.e && Math.hypot(c.pos.x - shooter.position.x, c.pos.z - shooter.position.z) > 7 && !l.warned) { l.lead.push(now() - l.gl); l.warned = true } } })
    E.on('nutcracker:come', () => calls.push(now()))
    for (let i = 0; i < 60 * 1500 && g.match.state === 'playing'; i++) {
      g.tick(1 / 60); fly.update(1 / 60)
      for (const [q, l] of live) if (l.kind === 'scout') { const b = g.ai.brains.get(q), e = q.glint > 0 ? b?.target?.e : null; if (e !== l.on) { l.on = e; l.gl = now(); l.warned = false } } // light in the scope, per one it is meant for
      if (i % 6) continue
      for (const q of g.actors.list) { // soldiers who want to go on and stay within a metre while a nutcracker stands against them
        const b = g.ai.brains.get(q); if (!b || q.kind === 'nutcracker') continue
        let w = held.get(q); if (!w || !q.alive || b.legs !== 'path' || b.arrived || Math.hypot(q.position.x - w.x, q.position.z - w.z) > 1.2) held.set(q, w = { x: q.position.x, z: q.position.z, t: 0 })
        if (!q.alive || !(b.wish > 1)) continue; let near = false; for (const o of g.actors.list) if (o.kind === 'nutcracker' && o.alive && o.position.distanceTo(q.position) < 1.4) near = true
        if (near) { w.t += 0.1; if (w.t > 1.5 && !w.told) { w.told = true; block.n++ } if (w.t > block.max) { block.max = w.t; block.at = [...q.position.toArray().map(r1), now().toFixed(0), seed] } }
      }
      for (const [q, l] of live) {
        const b = g.ai.brains.get(q), d = Math.hypot(q.position.x - l.last.x, q.position.z - l.last.z); l.walked += d; l.last.copy(q.position); if (d < 0.05) l.still += 0.1
        const h = g.match.hold?.at(q.position)?.id; if (h && !l.places.includes(h)) l.places.push(h)
        if (l.kind === 'scout') { if (q.position.z < -37) l.woods += 0.1; else if (q.position.y > 2.6) l.high += 0.1; }
        else { const w = l.win, turn = Math.abs(q.yaw - (l.yaw ?? q.yaw)); l.yaw = q.yaw; l.turned = (l.turned || 0) + (q.march?.len ? 0 : turn); if (turn > 0.03 && w) w.t -= 0.1; if (!w || Math.hypot(q.position.x - w.x, q.position.z - w.z) > 1 || b.legs !== 'path' || b.arrived || b.reloadT > 0 || b.mode !== 'go') l.win = { x: q.position.x, z: q.position.z, t: 0 }; else { w.t += 0.1; if (w.t > l.trapMax) { l.trapMax = w.t; l.trapAt = q.position.toArray().map(r1) } } }
      }
    }
    for (const l of [...nuts, ...scouts]) { l.last = l.win = l.on = null; l.life ??= now() - l.t0 }
    console.error = ce; process.send({ seed, T: now(), nuts, scouts, calls, errors, block })
  }); process.send('ready')
} else {
  const seeds = Array.from({ length: N }, (_, i) => Number(a.seed || 1) + i), res = []
  await Promise.all(Array.from({ length: Math.min(Number(a.jobs || 4), N) }, () => new Promise((ok) => { const c = fork(new URL(import.meta.url).pathname, v, { stdio: 'inherit' }); c.on('message', (m) => { if (m !== 'ready') res.push(m); const s = seeds.shift(); if (s === undefined) { c.kill(); return ok() } c.send(s) }); c.on('exit', (code) => { if (code) { console.log('worker died', code); ok() } }) })))
  const q = (l, k) => { const s = [...l].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * k))] : 0 }, sum = (l, f) => l.reduce((x, y) => x + f(y), 0), mean = (l, f) => sum(l, f) / Math.max(1, l.length)
  const tell = (o, tot) => Object.entries(o).sort((x, y) => y[1] - x[1]).map(([k, x]) => `${k} ${Math.round(100 * x / tot)}%`).join(', '), add = (l, f) => { const o = {}; for (const x of l) for (const [k, y] of Object.entries(f(x))) o[k] = (o[k] || 0) + y; return o }
  const nuts = res.flatMap((r) => r.nuts), sc = res.flatMap((r) => r.scouts), fell = nuts.filter((l) => l.end), T = sum(res, (r) => r.T)
  console.log(`${MODE} ${a.difficulty || 'regular'}, ${res.length} matches, ${r1(T / res.length / 60)} min each`)
  console.log(`NUTCRACKERS ${r1(mean(res, (r) => r.calls.length))} rounds a match, first at ${r1(mean(res.filter((r) => r.calls.length), (r) => r.calls[0]))} s | life ${r1(q(fell.map((l) => l.life), 0.1))}/${r1(q(fell.map((l) => l.life), 0.5))}/${r1(q(fell.map((l) => l.life), 0.9))} s (10/50/90 %) | on the map ${Math.round(100 * sum(nuts, (l) => l.life) / 2 / T)}% of the time`)
  console.log(`  kills ${r1(mean(nuts, (l) => l.kills))} each (none: ${Math.round(100 * nuts.filter((l) => !l.kills).length / Math.max(1, nuts.length))}%), damage ${Math.round(mean(nuts, (l) => l.dealt))}, shots ${Math.round(mean(nuts, (l) => l.shots))}, ${Math.round(100 * sum(nuts, (l) => l.hits) / Math.max(1, sum(nuts, (l) => l.shots)))}% hit, at ${r1(q(nuts.flatMap((l) => l.far), 0.5))} m | walks ${r1(mean(nuts, (l) => l.walked))} m, turns round on the spot ${r1(sum(nuts, (l) => l.turned || 0) / 6.283 / (sum(nuts, (l) => l.life) / 60))} times a minute, ${Math.round(100 * nuts.filter((l) => l.places.length).length / Math.max(1, nuts.length))}% reach a place`)
  const by = add(nuts, (l) => l.by), pt = add(nuts, (l) => l.part), tot = sum(Object.values(by), (x) => x); console.log(`  hurt by ${tell(by, tot)} | ${tell(pt, tot)} | last hit ${tell(add(fell, (l) => ({ [l.end]: 1 })), fell.length)}`)
  const tr = nuts.reduce((x, l) => (l.trapMax > (x?.trapMax || 0) ? l : x), null); console.log(`  ${!tr || tr.trapMax < 4 ? 'PASS' : 'FAIL'} never held up on its way: at most ${r1(tr?.trapMax || 0)} s within a metre (${tr?.trapAt}), over 3 s ${nuts.filter((l) => l.trapMax > 3).length} of ${nuts.length} lives`)
  const bl = res.reduce((x, r) => (r.block.max > x.max ? r.block : x), { max: 0 }); console.log(`  ${bl.max < 3 ? 'PASS' : 'FAIL'} never in the way: held somebody up for at most ${r1(bl.max)} s (${bl.at}), longer than 1.5 s ${sum(res, (r) => r.block.n)} times in ${res.length} matches`)
  let again = 0, pairs = 0; for (const l of sc) { const m = new Map(); for (const [id, t] of l.seen) { pairs++; if (m.has(id) && t - m.get(id) < 25) again++; m.set(id, t) } }
  const lead = sc.flatMap((l) => l.lead); console.log(`SCOUTS life ${r1(q(sc.map((l) => l.life), 0.5))} s, kills ${(sum(sc, (l) => l.kills) / (T / 60) / 2).toFixed(2)} a minute each, ${r1(mean(sc, (l) => l.kills))} a life, at ${r1(q(sc.flatMap((l) => l.far), 0.1))}/${r1(q(sc.flatMap((l) => l.far), 0.5))}/${r1(q(sc.flatMap((l) => l.far), 0.9))} m | shots ${(sum(sc, (l) => l.shots) / (T / 60) / 2).toFixed(1)} a minute, ${Math.round(100 * sum(sc, (l) => l.hits) / Math.max(1, sum(sc, (l) => l.shots)))}% hit`)
  const fr = add(sc, (l) => l.from), ft = Math.max(1, sum(Object.values(fr), (x) => x)); console.log(`  shots fired from: ${tell(fr, ft)}`)
  const gaps = res.flatMap((r) => r.calls.map((t) => { const w = r.nuts.filter((l) => l.t0 > t - 0.5 && l.t0 < t + 8).map((l) => l.t0); return w.length < 2 ? 99 : Math.max(...w) - Math.min(...w) })); if (gaps.length) console.log(`  ${Math.max(...gaps) < 0.1 ? 'PASS' : 'FAIL'} both nutcrackers come in the same instant: at most ${Math.max(...gaps).toFixed(2)} s apart, ${gaps.length} times`)
  const st = sum(sc, (l) => l.life); console.log(`  time: woods ${Math.round(100 * sum(sc, (l) => l.woods) / st)}%, high up ${Math.round(100 * sum(sc, (l) => l.high) / st)}%, holding still ${Math.round(100 * sum(sc, (l) => l.still) / st)}% | first shot at somebody beyond 7 m after ${r1(q(lead, 0))}/${r1(q(lead, 0.02))}/${r1(q(lead, 0.5))} s of light (least/2 %/50 %) | same one killed again within 25 s ${again} of ${pairs}`)
  for (const [n, l] of [['nutcrackers', nuts], ['scouts', sc]]) console.log(`  ${n} by team: ` + ['blue', 'red'].map((t) => { const x = l.filter((o) => o.team === t), d = x.filter((o) => o.end).length; return `${t} ${x.length} lives of ${r1(mean(x, (o) => o.life))} s, ${(sum(x, (o) => o.kills) / Math.max(1, d)).toFixed(2)} kills for one death, a life has ${Math.round(mean(x, (o) => o.shots))} shots, ${Math.round(100 * sum(x, (o) => o.hits) / Math.max(1, sum(x, (o) => o.shots)))}% hit, ${Math.round(mean(x, (o) => o.dealt))} damage, ${Math.round(100 * sum(x, (o) => o.woods) / Math.max(1, sum(x, (o) => o.life)))}% in the woods` }).join(' | '))
  const e = res.flatMap((r) => r.errors); if (e.length) console.log('ERRORS', e.length, [...new Set(e)].slice(0, 4).join('\n'))
}
