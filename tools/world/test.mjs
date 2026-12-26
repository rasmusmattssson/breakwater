// Map check: spawns, sight lines, routes, sun coverage and a bot soak.
//   node tools/shot.mjs --port 5182 --query "only=world&auto=1&manual=1&god=1" --script tools/world/test.mjs
export default async ({ run, step }) => {
  const res = await run(() => {
    const g = window.__game, V = g.THREE.Vector3, { physics: ph, nav, world: w } = g, out = [], ok = (n, v, extra = '') => out.push(`${v ? 'PASS' : 'FAIL'} ${n} ${extra}`)
    const all = [...w.spawns.blue.map((s) => ['blue', s]), ...w.spawns.red.map((s) => ['red', s])]
    for (const [t, s] of all) { const gr = ph.groundAt(s.position.x, s.position.z, s.position.y + 1); if (!ph.bodyFits(s.position, 1.8, 0.45) || !gr || Math.abs(gr.y - s.position.y) > 0.03) ok(`spawn ${t} ${s.position.toArray()}`, false, 'blocked') }
    ok('spawns stand on free ground', true, `${all.length}`)
    const seen = []
    for (const a of w.spawns.blue) for (const b of w.spawns.red) for (const h of [1.1, 1.64]) if (ph.lineClear(a.position.clone().setY(h), b.position.clone().setY(h))) seen.push(`${a.position.z}>${b.position.z}`)
    ok('no spawn sees an enemy spawn', !seen.length, seen.join(' '))
    // sight lines out of the spawns: how far can you see from each
    const far = all.map(([t, s]) => { let m = 0; for (let i = 0; i < 180; i++) { const d = new V(Math.sin(i / 90 * Math.PI), 0, Math.cos(i / 90 * Math.PI)), h = ph.raycast(s.position.clone().setY(1.64), d, 200, 'blocksSight'); m = Math.max(m, h ? h.distance : 200) } return `${t[0]}${s.position.z}:${m.toFixed(0)}` })
    out.push('longest view from spawns ' + far.join(' '))
    const places = {
      'yard north W': [-20, 0, -24.4], 'tunnel W': [-21.5, 0.14, -21.4], 'tunnel mid': [0, 0.14, -21.4], 'tunnel E': [21, 0.14, -20], 'yard main W': [-10, 0, -18], 'yard main E': [10, 0, -17], 'cross tunnel': [0, 0.14, -14.4], 'yard south': [-10, 0, -10.5], 'yard south E': [10, 0, -11],
      'warehouse floor W': [-10, 0, 3], 'warehouse floor E': [10, 0, 0], 'under deck': [3, 0, -6], 'upper deck W': [-8, 3.3, -6.5], 'upper deck E': [8, 3.3, -6.5], 'east catwalk': [11.8, 3.3, 1], 'south catwalk': [6, 3.3, 7], 'outside platform': [11.4, 3.3, -9],
      'west connector': [-16, 0, 0], 'east connector': [16, 0, 0], 'quay W': [-28, 0, 14.5], 'quay mid': [0, 0, 16], 'quay E': [28, 0, 14.5], 'quay by the wall': [0, 0, 9.4],
      gate: [0, 0, -33.6], 'gap W': [-32, 0, -33], 'gap E': [32, 0, -33], 'path mid': [0, 0, -45.3], 'path W': [-30, 0, -46.4], 'path E': [30, 0, -46.4], 'woods W': [-18, 0, -38.6], 'woods E': [18, 0, -38.6], 'woods corner W': [-43, 0, -44], 'woods corner E': [43, 0, -44], 'rise W': [-20, 1.15, -51.6], 'rise E': [20, 1.15, -51.6], 'ridge W': [-16, 1.15, -45], 'ridge E': [16, 1.15, -45],
      'siding W': [-19, 0, -28.4], 'siding E': [19, 0, -28.4], 'boxcar W': [-25, 1.05, -28.4], 'boxcar E': [25, 1.05, -28.4], 'before the gate': [0, 0, -29], 'office floor': [-35, 0, -3.5], 'office upstairs': [-36.4, 3.1, -4], 'office roof': [-37.2, 6.2, -3], 'tank tops': [36.8, 6.2, -5.3], 'between tanks': [36.6, 0, -5.3], 'NW logs': [-41, 0, -26.5], 'NE pipes': [41, 0, -26.5],
      'ship W': [-20, 2.2, 23], 'ship E': [20, 2.2, 23], 'ship bow W': [-36, 2.2, 28.2], 'ship bow E': [36, 2.2, 28.2], 'ship sea side W': [-22, 2.2, 31], 'ship room W': [-10, 2.2, 26], 'ship room mid': [0, 2.2, 27], 'ship room E': [10, 2.2, 26], 'ship upper W': [-6, 4.9, 27.5], 'ship upper E': [6, 4.9, 27.5], wheelhouse: [1.5, 4.9, 26], 'open bridge': [0, 7.4, 26],
    }
    const names = Object.keys(places), from = [w.spawns.blue[4].position, w.spawns.red[4].position], bad = []
    for (const f of [...all.map((s) => s[1].position)]) for (const n of names) { const p = new V(...places[n]), path = nav.findPath(f, p), e = path?.at(-1); if (!e || e.distanceTo(p) > 1.1) bad.push(`${n}(${e ? e.toArray().map((v) => v.toFixed(1)) : 'none'})`) }
    ok('every place is reachable from every spawn', !bad.length, [...new Set(bad)].join(' '))
    const len = (p, a) => { let s = 0, q = a; for (const x of p) { s += x.distanceTo(q); q = x } return s }
    out.push('time balance (path metres blue/red): ' + names.map((n) => { const p = new V(...places[n]), m = (t) => Math.min(...w.spawns[t].map((s) => len(nav.findPath(s.position, p) || [], s.position))); return `${n} ${m('blue').toFixed(0)}/${m('red').toFixed(0)}` }).join(', '))
    out.push('nav ' + JSON.stringify(nav.stats) + ' colliders ' + ph.colliders.length)
    // steep links bodies cannot take
    let steps = 0; const where = []
    for (const n of nav.nodes) for (const l of n.links) { if (l.kind) continue; const dy = Math.abs(l.n.p.y - n.p.y); if (dy > 0.45 && !nav.nodes.some((m) => false)) { const mid = n.p.clone().lerp(l.n.p, 0.5), gr = ph.groundAt(mid.x, mid.z, Math.max(n.p.y, l.n.p.y) + 0.3); if (!gr || gr.normal.y > 0.999) { steps++; if (where.length < 6) where.push(n.p.toArray().map((v) => v.toFixed(1)).join()) } } }
    ok('no ledge that nav takes but bodies cannot', !steps, `${steps} ${where.join(' | ')}`)
    // sun coverage per zone at chest height
    const dir = w.sun.position.clone().sub(w.sun.target.position).normalize(), zones = { woods: [-52, -34], siding: [-32, -25], yard: [-25, -9], middle: [-8, 8], quay: [9, 19], ship: [21, 32] }
    out.push('sun ' + dir.toArray().map((v) => v.toFixed(2)) + ' lit ' + Object.entries(zones).map(([n, [a, b]]) => { let lit = 0, tot = 0; for (let x = -44; x <= 44; x += 1) for (let z = a; z <= b; z += 1) { const p = new V(x, 1, z); if (n === 'middle' && Math.abs(x) < 13) continue; if (n === 'ship' && Math.abs(x) > 30) continue; const y = n === 'ship' ? 2.2 : n === 'woods' ? ph.groundAt(x, z, 1.6)?.y ?? 0 : 0; if (!ph.bodyFits(new V(x, y, z), 1.8, 0.3)) continue; p.y = y + 1; tot++; if (!ph.raycast(p, dir, 120, 'blocksBullets')) lit++ } return `${n} ${Math.round(100 * lit / tot)}%` }).join(', '))
    return out
  })
  console.log(res.join('\n'))
  if (process.env.SOAK === '0') return
  // soak: placeholder bots for two simulated minutes
  const soak = await run(() => {
    const g = window.__game, list = g.actors.list, mem = new Map(), stuck = [], heat = new Map(); let below = 0, inside = 0, upper = 0, ship = 0, woods = 0
    const secs = 120
    // Same behaviour as the placeholder AI, but it drops the old path on respawn (the placeholder walks its old path from the new spot and jams).
    const T = g.THREE, brains = new Map(), e = new T.Vector3(), t = new T.Vector3(), W = 'ar'
    g.events.on('spawn', ({ actor }) => brains.delete(actor))
    g.ai.update = (dt) => {
      for (const a of list) {
        if (!a.isBot || !a.alive) continue
        let m = brains.get(a); if (!m) brains.set(a, (m = { path: null, i: 0, think: Math.random(), cool: 0, target: null }))
        m.think -= dt; m.cool -= dt
        if (m.think <= 0) {
          m.think = 0.25; m.target = null; let bd = 60; a.eye(e)
          for (const o of g.actors.enemiesOf(a)) if (o.alive) { const d = o.position.distanceTo(a.position); if (d < bd && g.physics.lineClear(e, o.eye(t))) { bd = d; m.target = o } }
          if (!m.path || m.i >= m.path.length) { m.path = g.nav.findPath(a.position, g.nav.randomPoint()); m.i = 0 }
        }
        let vx = 0, vz = 0
        if (m.path && m.i < m.path.length) { const p = m.path[m.i], dx = p.x - a.position.x, dz = p.z - a.position.z, d = Math.hypot(dx, dz); a.dbg = p.toArray().map((v) => v.toFixed(1)).join(); if (d < 0.4) m.i++; else { const s = m.target ? 2 : 4; vx = dx / d * s; vz = dz / d * s; if (!m.target) a.yaw = Math.atan2(-dx, -dz) } }
        a.velocity.x = T.MathUtils.damp(a.velocity.x, vx, 8, dt); a.velocity.z = T.MathUtils.damp(a.velocity.z, vz, 8, dt); g.physics.moveBody(a, dt)
        if (m.target?.alive) { m.target.eye(t).sub(a.eye(e)); a.yaw = Math.atan2(-t.x, -t.z); a.pitch = Math.asin(T.MathUtils.clamp(t.y / t.length(), -1, 1)); if (m.cool <= 0) { m.cool = 0.1 + (Math.random() < 0.2 ? 0.7 : 0); g.combat.fire({ shooter: a, weaponId: W, origin: a.eye(), dirs: [g.combat.spread(a.forward(), 0.05)], muzzle: a.muzzle() }) } }
      }
    }
    for (let s = 0; s < secs * 2; s++) {
      g.step(0.5)
      for (const a of list) {
        if (!a.alive) { mem.delete(a); continue }
        if (a.position.y < -0.5) below++
        if (!a.isPlayer) { const k = `${Math.floor((a.position.x + 45) / 6)},${Math.floor((a.position.z + 53) / 6)}`; heat.set(k, (heat.get(k) || 0) + 1); if (a.position.y > 2.5) upper++; if (a.position.z > 20.6) ship++; if (a.position.z < -33) woods++ }
        if (a.isPlayer) continue
        const m = mem.get(a)
        if (!m || m.p.distanceTo(a.position) > 0.5) mem.set(a, { p: a.position.clone(), t: s }); else if (s - m.t === 8 && !(g.time.now - a.lastShotAt < 2)) stuck.push(a.position.toArray().map((v) => v.toFixed(1)).join() + (a.dbg ? ' to ' + a.dbg : ''))
      }
    }
    const rows = []; for (let z = 0; z < 9; z++) rows.push(Array.from({ length: 12 }, (_, x) => String(heat.get(`${x},${z}`) || 0).padStart(4)).join(''))
    return { stuck, below, upper, ship, woods, heat: rows, scores: g.match.scores }
  })
  console.log(soak.stuck.length ? 'FAIL' : 'PASS', 'no bot stuck', soak.stuck.length, soak.stuck.slice(0, 12).join(' | '))
  console.log(soak.below ? 'FAIL' : 'PASS', 'nobody fell out', soak.below); console.log('visits upstairs', soak.upper, 'on the ship', soak.ship, 'in the woods', soak.woods, 'scores', JSON.stringify(soak.scores)); console.log(soak.heat.join('\n'))
}
