// Collects match numbers. Works in Node and in the page (no imports).
export function createStats(ctx) {
  const V = ctx.THREE.Vector3
  const b = ctx.world.bounds, CELL = 1
  const W = Math.ceil((b.max.x - b.min.x) / CELL), H = Math.ceil((b.max.z - b.min.z) / CELL)
  const s = {
    per: new Map(), W, H, CELL, heat: { blue: new Float32Array(W * H), red: new Float32Array(W * H) }, deathsAt: [], killLines: [],
    ttk: [], seenKill: [], fightVis: 0, fightT: 0, trans: {}, killDist: [], kills: { blue: 0, red: 0 }, byWeapon: {}, headshots: 0, spawnHits: 0, spawnKills: 0, lifetimes: [], ownCover: 0, teamBlocked: 0,
    playerFocus: [], playerFocusMax: 0, aiMs: [], worst: [], maxTurn: 0, steps: 0, reloads: 0, frags: 0, knife: 0, time: 0, modes: {}, stuckMax: 0, stuckList: [], trapMax: 0, trapped: 0, broken: 0, traps: [], jitterMax: 0, unfair: 0, pairs: 0, nearPairs: 0,
  }
  const per = (a) => {
    let p = s.per.get(a)
    if (!p) s.per.set(a, (p = { name: a.name, team: a.team, weapon: a.weaponId, isPlayer: a.isPlayer, shots: 0, hits: 0, kills: 0, deaths: 0, dmg: 0, taken: 0, alive: 0, moving: 0, sprint: 0, stuck: 0, stuckMax: 0, dist: 0, last: new V(), yaw: a.yaw, pitch: 0, win: null, first: new Map(), farShots: 0, farHits: 0, nearShots: 0, nearHits: 0 }))
    return p
  }
  const f = new V(), e = new V()
  const inView = (who, at) => { who.forward(f); who.eye(e); e.subVectors(at, e).normalize(); return f.dot(e) > Math.cos(0.9) }
  const off = [
    ctx.events.on('spawn', ({ actor }) => { const p = per(actor); p.weapon = actor.weaponId; p.last.copy(actor.position); p.win = null; p.cur = 0; p.v = 5; p.yaw = actor.yaw; p.pitch = 0; p.first.clear(); p.hurtUnseen = false }),
    ctx.events.on('shot', ({ shooter, traces, origin }) => {
      const p = per(shooter); p.shots++
      const hit = traces.find((t) => t.actor && t.actor.team !== shooter.team); if (hit) p.hits++
      if (traces.every((t) => !t.actor && t.distance < 1.5)) { s.ownCover++; p.own = (p.own || 0) + 1 }
      if (traces.some((t) => t.actor && t.actor.team === shooter.team)) s.teamBlocked++
      let near = 99; for (const o of ctx.actors.list) if (o.team !== shooter.team && o.alive) near = Math.min(near, o.position.distanceTo(origin))
      if (near > 20) { p.farShots++; if (hit) p.farHits++ } else { p.nearShots++; if (hit) p.nearHits++ }
    }),
    ctx.events.on('damage', ({ victim, attacker, amount }) => {
      if (!attacker || attacker === victim) return
      const p = per(attacker), v = per(victim); p.dmg += amount; v.taken += amount
      const fh = v.first.get(attacker); if (!fh || ctx.time.now - fh.last > 5) v.first.set(attacker, { t: ctx.time.now, last: ctx.time.now }); else fh.last = ctx.time.now
      if (ctx.time.now - victim.spawnedAt < 3 && !inView(victim, attacker.position)) { s.spawnHits++; v.hurtUnseen = true }
    }),
    ctx.events.on('kill', ({ victim, attacker, weaponId, headshot, distance }) => {
      const v = per(victim); v.deaths++; s.lifetimes.push(ctx.time.now - victim.spawnedAt)
      s.deathsAt.push([victim.position.x, victim.position.z, victim.team])
      if (attacker) {
        const c = ctx.ai.brains?.get(attacker)?.contactOf(victim); if (c && c.seenFrom > 0) s.seenKill.push(ctx.time.now - c.seenFrom)
        const p = per(attacker); p.kills++; s.kills[attacker.team]++; s.byWeapon[weaponId] = (s.byWeapon[weaponId] || 0) + 1
        if (headshot) s.headshots++
        s.killDist.push(attacker.position.distanceTo(victim.position)); s.ttk.push(ctx.time.now - (v.first.get(attacker)?.t ?? ctx.time.now))
        s.killLines.push([attacker.position.x, attacker.position.z, victim.position.x, victim.position.z, attacker.team])
        if (ctx.time.now - victim.spawnedAt < 3 && v.hurtUnseen) s.spawnKills++
      } else { v.suicides = (v.suicides || 0) + 1 }
      v.first.clear()
    }),
    ctx.events.on('footstep', ({ actor }) => { if (actor.isBot) s.steps++ }),
    ctx.events.on('reload', ({ actor, phase }) => { if (actor.isBot && phase === 'start') s.reloads++ }),
    ctx.events.on('grenade:throw', () => { s.frags++ }),
  ]
  s.stop = () => off.forEach((o) => o())
  s.sample = (dt) => {
    s.time += dt
    if (ctx.aiMs !== undefined && s.time > 2) { s.aiMs.push(ctx.aiMs) }
    let focus = 0
    const player = ctx.actors.list.find((a) => a.isPlayer)
    const list = ctx.actors.list
    for (const a of list) {
      if (!a.alive) continue
      const p = per(a), br = ctx.ai.brains?.get(a)
      if (br && ctx.match.state === 'playing') {
        const m = br.mode; s.modes[m] = (s.modes[m] || 0) + dt
        if (m === 'fight') { s.fightT += dt; if (br.target?.vis) s.fightVis += dt }
        if (p.mode !== m) { const k = `${p.mode}>${m}`; s.trans[k] = (s.trans[k] || 0) + 1; p.mode = m }
        if (player?.alive && br.target?.e === player && br.target.vis) focus++
      }
      const d = Math.hypot(a.position.x - p.last.x, a.position.z - p.last.z)
      if (a.isBot) {
        const c = Math.cos(a.pitch), turn = Math.hypot(Math.atan2(Math.sin(a.yaw - p.yaw), Math.cos(a.yaw - p.yaw)) * c, a.pitch - p.pitch) / dt
        if (turn > s.maxTurn) s.maxTurn = turn
      }
      p.yaw = a.yaw; p.pitch = a.pitch
      p.alive += dt; p.dist += d; if (d / dt > 1) p.moving += dt; if (a.sprinting) p.sprint += dt
      p.last.copy(a.position)
      const ix = Math.floor((a.position.x - b.min.x) / CELL), iz = Math.floor((a.position.z - b.min.z) / CELL)
      if (ix >= 0 && iz >= 0 && ix < W && iz < H) s.heat[a.team][iz * W + ix] += dt
      // stuck: the bot wants to walk but its real speed stays under a fifth of that, in one unbroken stretch
      if (br) {
        p.v = (p.v ?? 5) + (d / dt - (p.v ?? 5)) * Math.min(1, dt / 0.25)
        if (br.wish > 1 && p.v < br.wish * 0.2) { p.cur = (p.cur || 0) + dt; if (p.cur > s.stuckMax) { s.stuckMax = p.cur; s.stuckWhere = [a.name, ctx.time.now.toFixed(1), a.position.toArray().map((v) => +v.toFixed(2)), br.mode] } }
        else { if (p.cur) { p.stuck += p.cur; p.stuckMax = Math.max(p.stuckMax, p.cur); if (p.cur > 1) s.stuckList.push([p.name, +p.cur.toFixed(1), +a.position.x.toFixed(1), +a.position.z.toFixed(1), br.mode]) } p.cur = 0 }
        if (!(a.velocity.x * a.velocity.z * a.velocity.y < 1e9) || !(a.position.x < 1e9)) s.broken++ // a speed that is not a number freezes a soldier for good
        // trapped: tries to walk somewhere but stays within 1.2 m, whatever it does in between (jumps, a new goal, a shot). The strictest of the three
        const q = p.trap; if (!q || br.arrived || !a.alive || Math.hypot(a.position.x - q.x, a.position.z - q.z) > 1.2) p.trap = { x: a.position.x, z: a.position.z, t: 0 }
        else if (br.wish < 0.1) { if ((q.rest = (q.rest || 0) + dt) > 1.5) p.trap = null } // stands there on purpose
        else if (br.legs === 'path' && br.wish > 1) { q.rest = 0; q.t += dt; if (q.t > 1) for (const o of ctx.actors.list) if (o !== a && o.alive && o.kind === 'nutcracker') q.nut = Math.min(q.nut ?? 99, o.position.distanceTo(a.position)); if (q.t > 3 && !q.told) { q.told = true; s.trapped++; s.traps.push([a.name, ctx.time.now.toFixed(1), ...a.position.toArray().map((v) => +v.toFixed(1)), br.mode, 'nutcracker ' + (q.nut ?? 99).toFixed(1) + ' m']) } if (q.t > s.trapMax) { s.trapMax = q.t; s.trapWhere = [a.name, ctx.time.now.toFixed(1), a.position.toArray().map((v) => +v.toFixed(2)), br.mode] } }
        // walking to and fro: same mode, following a path, no ground gained
        const w = p.win; if (!w || w.m !== br.mode || br.legs !== 'path' || br.arrived || br.wish < 1 || Math.hypot(a.position.x - w.x, a.position.z - w.z) > 0.8) p.win = { m: br.mode, x: a.position.x, z: a.position.z, t: 0 }
        else { w.t += dt; if (w.t > s.jitterMax) { s.jitterMax = w.t; s.jitterWhere = [a.name, ctx.time.now.toFixed(1), a.position.toArray().map((v) => +v.toFixed(2)), br.mode] } }
      }
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (list[i].alive && list[j].alive && list[i].team === list[j].team) { s.pairs += dt; if (list[i].position.distanceTo(list[j].position) < 2) s.nearPairs += dt }
    if (player?.alive) { s.playerFocus[focus] = (s.playerFocus[focus] || 0) + dt; s.playerFocusMax = Math.max(s.playerFocusMax, focus) }
  }
  s.result = () => {
    const q = (arr, k) => { if (!arr.length) return 0; const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * k))] }
    const r = (v, n = 2) => +(+v).toFixed(n), avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0
    const reach = new Set(ctx.nav.nodes.map((n) => Math.floor((n.p.z - b.min.z) / CELL) * W + Math.floor((n.p.x - b.min.x) / CELL)))
    let seen = 0, all = 0; for (const i of reach) { all++; if (s.heat.blue[i] + s.heat.red[i] > 0) seen++ }
    const bots = [...s.per.values()]
    const mt = Object.values(s.modes).reduce((x, y) => x + y, 0) || 1
    const sum = (k, l = bots) => l.reduce((x, p) => x + p[k], 0)
    return {
      time: r(s.time, 0), kills: s.kills, killsPerMin: r((s.kills.blue + s.kills.red) / (s.time / 60), 1), headshots: r(s.headshots / Math.max(1, s.kills.blue + s.kills.red)),
      seenKill: { p50: r(q(s.seenKill, 0.5)), p90: r(q(s.seenKill, 0.9)) }, fightVis: r(s.fightVis / Math.max(1, s.fightT)), trans: Object.fromEntries(Object.entries(s.trans).sort((x, y) => y[1] - x[1])),
      ttk: { p50: r(q(s.ttk, 0.5)), p90: r(q(s.ttk, 0.9)) }, killDist: { p10: r(q(s.killDist, 0.1), 1), p50: r(q(s.killDist, 0.5), 1), p90: r(q(s.killDist, 0.9), 1) },
      life: r(q(s.lifetimes, 0.5), 1), byWeapon: s.byWeapon, coverage: r(seen / all), frags: s.frags, reloads: s.reloads, steps: s.steps, ownCover: s.ownCover, teamBlocked: s.teamBlocked,
      spawnHits: s.spawnHits, spawnKills: s.spawnKills, maxTurnDeg: r(s.maxTurn * 57.3, 0), bunch: r(s.nearPairs / Math.max(1, s.pairs), 3),
      broken: s.broken, trapMax: r(s.trapMax, 2), trapWhere: s.trapWhere, trapped: s.trapped, traps: s.traps, stuckMax: r(s.stuckMax, 2), jitterMax: r(s.jitterMax, 2), jitterWhere: s.jitterWhere, stuckWhere: s.stuckWhere, stuckList: s.stuckList, ai: { avg: r(avg(s.aiMs), 3), p99: r(q(s.aiMs, 0.99), 3), max: r(Math.max(0, ...s.aiMs.slice(-60000)), 2) },
      modes: Object.fromEntries(Object.entries(s.modes).map(([k, v]) => [k, r(v / mt)]).sort((x, y) => y[1] - x[1])),
      acc: r(sum('hits', bots.filter((p) => !p.isPlayer)) / Math.max(1, sum('shots', bots.filter((p) => !p.isPlayer)))), accNear: r(sum('nearHits', bots.filter((p) => !p.isPlayer)) / Math.max(1, sum('nearShots', bots.filter((p) => !p.isPlayer)))), accFar: r(sum('farHits', bots.filter((p) => !p.isPlayer)) / Math.max(1, sum('farShots', bots.filter((p) => !p.isPlayer)))),
      focus: s.playerFocus.map((v) => r((v || 0) / s.time)), focusMax: s.playerFocusMax,
      per: bots.map((p) => ({ name: p.name, team: p.team, weapon: p.weapon, you: p.isPlayer || undefined, k: p.kills, d: p.deaths, acc: r(p.hits / Math.max(1, p.shots)), shots: p.shots, dmg: Math.round(p.dmg), moving: r(p.moving / Math.max(0.1, p.alive)), sprint: r(p.sprint / Math.max(0.1, p.alive)), speed: r(p.dist / Math.max(0.1, p.alive), 1), stuck: r(p.stuck, 1), suicides: p.suicides || 0, own: p.own || 0 })),
    }
  }
  return s
}
