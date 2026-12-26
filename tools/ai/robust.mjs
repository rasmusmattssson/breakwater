// Odd frame rates, restarts, few or many bots, missing player, all difficulties: nothing may throw, no numbers may break.
import { createGame } from './boot.mjs'
const bad = []; const ce = console.error; console.error = (...m) => bad.push(m.map((x) => x?.stack || x).join(' ').slice(0, 300))
const check = (g, name) => { for (const a of g.actors.list) if (a.alive && ![a.position.x, a.position.y, a.position.z, a.yaw, a.pitch, a.velocity.x].every(Number.isFinite)) bad.push(name + ' broken numbers ' + a.name); for (const s of Object.values(g.ai.squads)) for (const v of s.total) if (!Number.isFinite(v) || v < -0.01) { bad.push(name + ' broken belief ' + v); break } }
const run = async (name, opt, fn) => { const n = bad.length, g = await createGame({ map: 'arena', ...opt }); let k = 0, t = 0; g.events.on('kill', () => k++); fn ? fn(g) : null; for (let i = 0; i < 60 / opt.dt; i++) { g.tick(opt.dt); t = Math.max(t, g.aiMs) } check(g, name); console.log(bad.length === n ? 'ok  ' : 'FAIL', name, 'kills', k, 'bots', g.ai.brains.size, 'slowest frame', t.toFixed(1) + ' ms') }
await run('20 fps', { dt: 0.05, seed: 1 })
await run('60 fps', { dt: 1 / 60, seed: 1 })
await run('144 fps', { dt: 1 / 144, seed: 1 })
await run('slow motion', { dt: 1 / 240, seed: 2 })
await run('recruit', { dt: 1 / 60, difficulty: 'recruit' })
await run('veteran', { dt: 1 / 60, difficulty: 'veteran' })
await run('unknown difficulty', { dt: 1 / 60, difficulty: 'nope' })
await run('parked player', { dt: 1 / 60, mode: 'park' })
await run('restart five times', { dt: 1 / 60, seed: 3 }, (g) => { for (let r = 0; r < 5; r++) { for (let i = 0; i < 400; i++) g.tick(1 / 60); g.match.start({}) } })
await run('bots leave mid-match', { dt: 1 / 60, seed: 4 }, (g) => { for (let i = 0; i < 900; i++) { g.tick(1 / 60); if (i % 100 === 99) { const a = g.actors.list.filter((x) => x.isBot); if (a.length > 5) g.actors.remove(a[i % a.length]) } } })
await run('one bot alone', { dt: 1 / 60, seed: 5 }, (g) => { for (const a of g.actors.list.filter((x) => x.isBot).slice(1)) g.actors.remove(a) })
await run('air strikes', { dt: 1 / 60, seed: 6 }, (g) => { const m = g.match.update; let t = 0; g.match.update = (d) => { m(d); if ((t += d) > 6) { t = 0; const a = g.actors.list.find((x) => x.alive); if (a) g.events.emit('airstrike:incoming', { position: a.position.clone(), direction: new g.THREE.Vector3(1, 0, 0), delay: 2.2, kind: 'line', count: 7, gap: 4.5, attacker: a }) } } })
{ const g = await createGame({ map: 'arena', seed: 7 }); g.match.toMenu(); for (let i = 0; i < 100; i++) g.tick(1 / 60); g.params.auto = false; g.match.start({}); const p = new Map(); for (const a of g.actors.list) if (a.isBot) p.set(a, a.position.clone()); for (let i = 0; i < 120; i++) g.tick(1 / 60); let mv = 0; for (const [a, q] of p) mv = Math.max(mv, a.position.distanceTo(q)); console.log(mv < 0.3 ? 'ok  ' : 'FAIL', 'stand still in countdown, moved', mv.toFixed(2), 'm, state', g.match.state); for (let i = 0; i < 600; i++) g.tick(1 / 60); console.log(g.match.state === 'playing' ? 'ok  ' : 'FAIL', 'state after countdown', g.match.state) }
console.log(bad.length ? 'PROBLEMS\n' + [...new Set(bad)].slice(0, 8).join('\n') : 'no problems')
