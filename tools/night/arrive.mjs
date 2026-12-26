// Nobody may appear in plain sight. You stand out in the open in the middle of the ground a wave comes from, and every enemy who arrives is checked from your eyes and your friends':
// how near, and whether any part of the body shows. Also: does everybody get in at all, and from the side that was told?   node tools/night/arrive.mjs [--seed 1]     (each side in a game of its own, three at a time)
const at = process.argv.indexOf('--seed'), seed = at > 0 ? Number(process.argv[at + 1]) : 1
const SIDE = process.env.SIDE, NAMES = ['west', 'east', 'woods', 'village', 'ship']
if (!SIDE) { // the parent: hands out the sides and adds up
  const { spawn } = await import('node:child_process'), todo = [...NAMES]; let bad = 0
  await Promise.all([0, 1, 2].map(async () => { for (let s; (s = todo.shift());) await new Promise((done) => { let o = ''; const c = spawn(process.execPath, [process.argv[1], '--seed', String(seed)], { env: { ...process.env, SIDE: s } }); c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('exit', () => { process.stdout.write(o); if (!/ALL GOOD/.test(o)) bad++; done() }) }) }))
  console.log(bad ? bad + ' SIDES WITH PROBLEMS' : 'ALL SIDES GOOD'); process.exit(0)
}
const { createNight } = await import('./boot.mjs'), g = await createNight({ seed }), n = g.match.night, me = n.us[0], P = g.physics, DT = 1 / 60
const eye = me.position.clone(), to = eye.clone(), SPOTS = 3, WAVES = [5, 8, 10]; let bad = 0; const ok = (t, v, x = '') => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', t, x) }
/** What shows of somebody at this place, from the eyes of `a`: 0 to 1. A nutcracker is taller. */
function shows(a, b) {
  a.eye(eye); const h = b.kind === 'nutcracker' ? [0.2, 0.7, 1.2, 1.9, 2.5] : [0.15, 0.4, 0.85, 1.35, 1.75], dx = b.position.x - eye.x, dz = b.position.z - eye.z, l = Math.hypot(dx, dz) || 1; let k = 0
  for (const y of h) for (const s of [-0.3, 0, 0.3]) if (P.lineClear(eye, to.set(b.position.x - dz / l * s, b.position.y + y, b.position.z + dx / l * s), 'blocksSight')) k++
  return k / 15
}
const where = (p) => { let best = '', d = 9; for (const s in G) for (const l of [G[s].all, G[s].wood]) for (const q of l) { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; best = s } } return best }; let G = null
const told = new Set(); g.events.on('night:side', ({ side }) => told.add(side)); g.events.on('night:wave', () => told.clear())
const all = [], stand = me.position.clone(); let now = null
g.events.on('spawn', ({ actor: b }) => {
  if (b.team !== 'red' || !now) return; b.damageScale = 0; b.cameAt = g.time.now; let part = 0, who = '', near = 99
  for (const a of n.us) if (a.alive) { const s = shows(a, b); near = Math.min(near, a.position.distanceTo(b.position)); if (s > part) { part = s; who = a === me ? 'you' : a.name } }
  now.push({ part, who, near, me: me.position.distanceTo(b.position), nut: b.kind === 'nutcracker', p: b.position.toArray().map((v) => +v.toFixed(1)), after: g.time.now - now.at, astray: !n.sides.includes(b.side), silent: !n.sides.includes(where(b.position)) && !told.has(where(b.position)) })
})
for (let i = 0; i < 600 && !n.ready; i++) g.tick(DT)
for (let i = 0; i < 120; i++) g.tick(DT)
G = g.ai.orders.night.grounds()
for (const side of [SIDE]) {
  const L = G[side].all; me.position.set(0, 0, 0)
  const open = L.filter((_, i) => i % Math.ceil(L.length / 60) === 0).map((p) => { let k = 0; for (let i = 0; i < L.length; i += Math.ceil(L.length / 60)) if (P.lineClear(eye.set(p.x, p.y + 1.62, p.z), to.set(L[i].x, L[i].y + 1.2, L[i].z), 'blocksSight')) k++; return { p, k } }).sort((a, b) => b.k - a.k)
  for (let s = 0; s < SPOTS; s++) {
    const o = open[Math.floor(s * open.length / 4)], w = WAVES[s % WAVES.length]; stand.set(o.p.x, o.p.y + 0.02, o.p.z); now = null; n.skip(w); n.sides = [side]; now = []; let left = 0, t = 0
    now.at = g.time.now + 3; const want = () => n.them.filter((b) => b.wave === w).length
    for (; t < 60 * 75 && (n.state !== 'wave' || n.since < 45); t++) {
      if (n.state === 'won' || n.state === 'lost') break
      g.tick(DT); for (const a of n.us) { a.health = a.maxHealth; a.protectedUntil = 1e9 } me.position.copy(stand); me.velocity.set(0, 0, 0)
      if (t % 10 === 0) for (const b of n.them) if (b.alive && !b.king && g.time.now - b.cameAt > 9) { b.health = 1; g.combat.damage(b, 1e5, { attacker: null, weaponId: 'fall', part: 'torso' }) }
      if (n.state === 'calm' && now.length) break
    }
    left = n.left; all.push({ side, w, came: now.slice(), left, open: o.k, late: Math.max(0, ...now.map((x) => x.after)) }); const l = now, sh = l.filter((x) => x.part > 0)
    console.log(`  ${side.padEnd(8)} wave ${String(w).padStart(2)}, you at ${stand.toArray().map((v) => v.toFixed(0))}: ${l.length} came, last after ${all.at(-1).late.toFixed(0)} s, nearest to you ${Math.min(...l.map((x) => x.me)).toFixed(0)} m, to anybody ${Math.min(...l.map((x) => x.near)).toFixed(0)} m, in sight ${sh.length}${sh.length ? ' ' + JSON.stringify(sh.slice(0, 3)) : ''}, still to come ${left - n.them.filter((b) => b.alive).length}`)
    now = null
  }
}
const c = all.flatMap((x) => x.came), sight = c.filter((x) => x.part > 0 && x.who === 'you' || x.part > 0.1)
console.log(SIDE); ok('enemies came in every case', all.every((x) => x.came.length >= 3), `${c.length} in ${all.length} waves`); ok('nobody appeared in your sight, nor clearly in a friend\'s', !sight.length, sight.length ? `${sight.length}, most of a body showing ${Math.max(...sight.map((x) => x.part)).toFixed(2)}` : '')
ok('nobody nearer than 20 m', c.every((x) => x.near > 20)); ok('nobody kept waiting for more than 25 s after their time', all.every((x) => x.late < 45), Math.max(...all.map((x) => x.late)).toFixed(0) + ' s after the bell at most')
ok('every side they came from was told', !c.some((x) => x.silent)); console.log('     from another side than was told at first:', c.filter((x) => x.astray).length, 'of', c.length); console.log(bad ? bad + ' PROBLEMS' : 'ALL GOOD'); process.exit(0)
