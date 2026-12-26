// Follows one soldier through a stretch of a match, ten lines a second.   node tools/hold/trace.mjs --seed 8 --who Icicle --from 316 --to 323 [--mode hold]
const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true
const { createGame } = await import('../ai/boot.mjs')
const g = await createGame({ map: new URL('./map.json', import.meta.url).pathname, seed: Number(a.seed || 1), mode: 'bots', game: a.mode || 'hold', difficulty: a.difficulty || 'regular', own: !process.argv.includes('--even'), rules: true }), T = g.ai.tac
for (let i = 0; i < Number(a.to) * 60 && g.match.state === 'playing'; i++) {
  g.tick(1 / 60); if (g.time.now < Number(a.from) || i % 6) continue
  const b = [...g.ai.brains.values()].find((x) => x.a.name === a.who); if (!b) break; const p = b.a.position, f = (x) => x.toFixed(2)
  console.log(f(g.time.now), p.toArray().map(f).join(' '), b.mode, b.goalKind, b.order ? b.order.p.id + ' ' + b.order.job : 'free', `path ${b.pi}/${b.pt}/${b.path.length} goal`, b.goal >= 0 ? [T.X[b.goal], T.Y[b.goal], T.Z[b.goal]].map(f).join(' ') : '-', 'next', b.path[b.pt] !== undefined ? [T.X[b.path[b.pt]], T.Y[b.path[b.pt]], T.Z[b.path[b.pt]]].map(f).join(' ') : '-', b.req.state, 'off', b.off, 'lost', b.lost, 'back', b.back, 'stuck', b.stuckN, 'hop', b.hop?.e.kind || '-', 'wish', f(b.wish))
}
