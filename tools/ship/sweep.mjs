// The turned barrels must not go through anything: every allowed turn and tilt of both turrets against all colliders, people on deck and on boxes, and riders on the ziplines.
//   node tools/shot.mjs --port 5224 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/ship/sweep.mjs
export default async ({ run }) => {
  const r = await run(async () => {
    const { lowest, highest, createGuns } = await import('/src/world/ship-guns.js'), w = window.__game.world, G = w.shipGuns, V = G.muzzle.constructor, D = Math.PI / 180, out = [], T = G.turrets; if (!T) return { bad: ['no new turrets here (plain ship)'] }
    const guns = createGuns({ centres: T.map((t) => t.c.clone()), consoleAt: null }), cam = { position: new V(0, 99, 0) }, near = w.colliders.map((c) => { const q = c.quat.clone().conjugate(); return { c, q } }).filter(({ c }) => c.surface !== 'water' && T.some((t) => Math.hypot(c.center.x - t.c.x, c.center.z - t.c.z) < 9 + Math.max(c.half.x, c.half.z)))
    const p = new V(), local = new V(), worst = { box: [9], head: [9], rider: [9], reach: 0 }
    // where somebody can stand within reach: on deck and on everything up to 1.7 m high; eyes and hat reach 1.85 m above that
    const stand = T.map((t) => { const list = []; for (let x = -6.4; x <= 6.41; x += 0.4) for (let z = -5.8; z <= 5.81; z += 0.4) { const X = t.c.x + x, Z = t.c.z + z; if (Math.hypot(x, z) > 6.4) continue; let y = 2.2; for (const { c } of near) { if (!c.blocksMove || Math.abs(c.quat.x) + Math.abs(c.quat.z) > 0.01) continue; if (Math.abs(X - c.center.x) < c.half.x + 0.25 && Math.abs(Z - c.center.z) < c.half.z + 0.25) { const top = c.center.y + c.half.y; if (c.center.y - c.half.y < 4 && top > y) y = top } } if (y <= 2.2 + 1.7) list.push([X, y + 1.85, Z]) } return list })
    const riders = w.ziplines?.flatMap((z) => { const a = z.from || z.a || z.start || z.top, b = z.to || z.b || z.end || z.bottom, l = []; if (a && b) for (let i = 0; i <= 60; i++) l.push(new V().lerpVectors(a, b, i / 60)); return l }) || []
    for (let i = 0; i < 2; i++) for (let a = -4; a <= 155; a += 1.5) for (let k = 0; k <= 4; k++) {
      const t = guns.turrets[i], turn = a * D, lo = lowest(turn), tilt = lo + (highest(turn) - lo) * k / 4; t.turn = t.goal = turn; t.v = t.w = 0; t.tilt = t.up = tilt; t.still = false; guns.update(0, cam); const own = T[i].c
      for (const g of t.gun) for (let s = 1.0; s <= 4.5; s += 0.125) {
        const rad = s < 1.95 ? 0.2 : s < 4.1 ? 0.15 : 0.17; p.set(0, 0, -s).applyMatrix4(g); worst.reach = Math.max(worst.reach, Math.hypot(p.x - own.x, p.z - own.z))
        for (const { c, q } of near) { if (Math.abs(c.center.x - own.x) < 0.1 && Math.abs(c.center.z - own.z) < 0.1) continue; local.copy(p).sub(c.center).applyQuaternion(q); const d = Math.hypot(Math.max(0, Math.abs(local.x) - c.half.x), Math.max(0, Math.abs(local.y) - c.half.y), Math.max(0, Math.abs(local.z) - c.half.z)) - rad; if (d < worst.box[0]) worst.box = [d, i, a, Math.round(tilt / D), s, c.surface, c.center.toArray().map((v) => v.toFixed(1)).join(' ')] }
        for (const h of stand[i]) { if (Math.hypot(h[0] - p.x, h[2] - p.z) > 0.35 + rad) continue; const d = p.y - rad - h[1]; if (d < worst.head[0]) worst.head = [d, i, a, Math.round(tilt / D), s, h.map((v) => v.toFixed(1)).join(' ')] }
        for (const z of riders) { const dy = Math.max(0, z.y - 2.3 - p.y, p.y - z.y), d = Math.hypot(z.x - p.x, z.z - p.z, dy) - 0.3 - rad; if (d < worst.rider[0]) worst.rider = [d, i, a, Math.round(tilt / D), s, z.toArray().map((v) => v.toFixed(1)).join(' ')] }
      }
    }
    // how long a full turn takes, and the kick
    const far = new V(45, 1, 10), times = []; guns.turrets.forEach((t) => { t.turn = t.goal = 0; t.v = t.w = 0; t.tilt = t.up = 5 * D; t.still = false }); guns.aim(far); let n = 0; while (n < 400 && !guns.turrets.every((t) => t.still)) { guns.aim(far); guns.update(1 / 60, cam); n++; guns.turrets.forEach((t, i) => { if (t.still && !times[i]) times[i] = n / 60 }) }
    let jump = 0; const at = guns.turrets.map((t) => Math.round(t.turn / D)), m0 = guns.muzzles[0].clone(); guns.fired(0); const same = guns.muzzles[0].equals(m0); guns.update(0.06, cam); const other = guns.muzzles[0].distanceTo(m0), back = guns.turrets[0].out.slice(); for (let i = 0; i < 90; i++) guns.update(1 / 60, cam); guns.aim(null); guns.update(1 / 60, cam); n = 1; while (n < 400 && !guns.turrets.every((t) => t.still)) { guns.update(1 / 60, cam); n++ }
    return { worst, times, at, same, other, back, home: n / 60, riders: riders.length, stand: stand.map((s) => s.length), near: near.length }
  })
  if (r.bad) return console.log('FAIL', r.bad[0]); const f = (a) => a.map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)).join(', '), ok = (t, s) => console.log(`${t ? 'PASS' : 'FAIL'} ${s}`)
  ok(r.worst.box[0] > 0.1, `barrels clear all ${r.near} colliders nearby; closest: ${f(r.worst.box)} (metres, turret, turn, tilt, along the barrel, what)`); ok(r.worst.head[0] > 0.02, `barrels clear heads (${r.stand} places to stand); closest: ${f(r.worst.head)}`)
  ok(r.riders > 0 && r.worst.rider[0] > 0.05, `barrels clear zipline riders (${r.riders} points); closest: ${f(r.worst.rider)}`); console.log(`     muzzles reach ${r.worst.reach.toFixed(2)} m from the middle`)
  ok(Math.max(...r.times) <= 1.8, `turn to the far end of the quay in ${r.times.map((t) => t.toFixed(2))} s, to ${r.at} degrees; home again in ${r.home.toFixed(2)} s`); ok(r.same && r.other > 1 && r.back.some((b) => b > 0.9), `fired: muzzle stays put until the next frame, then the other barrel (${r.other.toFixed(2)} m away), kick ${r.back}`)
}
