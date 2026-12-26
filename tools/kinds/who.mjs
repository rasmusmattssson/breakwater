// Who kills whom in whole Team Deathmatches of bots, by kind and by team: what tilts a match to one side. In plain Node.
//   node tools/kinds/who.mjs [--n 200] [--jobs 3] [--seed 3001] [--map map.json] [--out file.json]      KINDS=0 without the two kinds
// "blue 2.79 red 3.09" = so many a match by each team. A map file with the two start areas swapped tells the side of the map from the team.
import { fork } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[++i]
const N = Number(a.n || 60), J = Number(a.jobs || 4), MAP = new URL('../hold/' + (a.map || 'map.json'), import.meta.url).pathname
if (process.send) {
  const { createGame } = await import('../ai/boot.mjs'), { createLaunchers } = await import('../../src/weapons/launchers.js')
  process.on('message', async (seed) => {
    const g = await createGame({ map: MAP, seed, mode: 'bots', game: 'tdm', difficulty: 'regular', own: true, rules: true }), fly = createLaunchers(g); g.weapons.arc = fly.arc; g.weapons.launch = fly.launch; g.scene.add = () => {}
    const kills = [], short = { blue: 0, red: 0 }, held = { blue: 0, red: 0 }, by = { blue: 0, red: 0 }; const kd = (q) => q ? (q.kind === 'nutcracker' ? 'nut' : q.weaponId === 'sniper' ? 'scout' : 'soldier') : 'none'
    g.events.on('kill', ({ victim: x, attacker: y, weaponId, distance }) => kills.push([y ? y.team : '-', kd(y), x.team, kd(x), weaponId, +g.time.now.toFixed(1), Math.round(x.position.x), Math.round(x.position.z), Math.round(distance || 0), g.actors.list.some((o) => o.kind === 'nutcracker' && o.alive) ? 1 : 0]))
    let marching = 0
    for (let i = 0; i < 60 * 1500 && g.match.state === 'playing'; i++) { g.tick(1 / 60); fly.update(1 / 60); if (i % 6 === 0) { let nb = false; for (const q of g.actors.list) { if (!q.alive) { short[q.team] += 0.1; if (g.match.kinds?.holds(q)) held[q.team] += 0.1 } else if (q.kind === 'nutcracker') { by[q.team] += 0.1; nb = true } } if (nb) marching += 0.1 } }
    process.send({ seed, T: g.time.now, W: g.match.winner, S: { ...g.match.scores }, kills, short, held, by, marching })
  })
} else {
  const res = []; let next = Number(a.seed || 3001), left = N; await Promise.all(Array.from({ length: J }, () => new Promise((ok) => { const w = fork(process.argv[1], v, { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }); const go = () => { if (left-- > 0) w.send(next++); else { w.kill(); ok() } }; w.on('message', (m) => { res.push(m); go() }); go() })))
  if (a.out) writeFileSync(a.out, JSON.stringify(res)); const s = (f) => res.reduce((x, r) => x + f(r), 0), n = res.length, d = res.map((r) => r.S.blue - r.S.red), m = d.reduce((x, y) => x + y, 0) / n, se = Math.sqrt(d.reduce((x, y) => x + (y - m) ** 2, 0) / n / n)
  console.log(`${n} matches, blue wins ${(100 * s((r) => r.W === 'blue') / n).toFixed(1)} %, blue minus red ${m.toFixed(2)} (se ${se.toFixed(2)}), ${(s((r) => r.T) / n / 60).toFixed(1)} min`)
  for (const [k, f] of [['dead or waiting', 'short'], ['of it held for the other nutcracker', 'held'], ['nutcracker alive', 'by']]) console.log(`  ${k}: blue ${(s((r) => r[f].blue) / n).toFixed(1)} s, red ${(s((r) => r[f].red) / n).toFixed(1)} s a match`)
  const K = ['soldier', 'scout', 'nut', 'none'], row = (t, y, x) => s((r) => r.kills.filter((k) => k[1] === y && k[3] === x && k[2] !== t && (k[0] === t || k[0] === '-')).length) / n
  for (const y of K) for (const x of K.slice(0, 3)) { const b = row('blue', y, x), r = row('red', y, x); if (b + r > 0.02) console.log(`  ${y} kills ${x}: blue ${b.toFixed(2)} red ${r.toFixed(2)} = ${(b - r).toFixed(2)}`) }
  for (const z of [1, 0]) { const q = (t) => s((r) => r.kills.filter((k) => k[0] === t && k[9] === z).length) / n; console.log(`  while ${z ? 'a nutcracker marches' : 'none does'}: blue ${q('blue').toFixed(1)} red ${q('red').toFixed(1)}`) }
}
