// A simulated average player. It uses the real controls (keys and mouse deltas), so movement, aim zoom,
// recoil, spread and reloads follow the real rules. It knows only what a person would: what is on screen,
// where shots came from, and roughly where team mates fight.
// FROZEN: this is the yardstick for difficulty. Tune the bots, not this file.
// Works in Node and in the page: const control = createSimPlayer(window.__game)
export function createSimPlayer(ctx, { reaction = 0.25, aim = 1, seed = 1 } = {}) {
  const V = ctx.THREE.Vector3, input = ctx.input, me = ctx.player.actor
  const W = ctx.weaponData
  let rs = seed * 9301 + 49297
  const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff }
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd()), range = (a, b) => a + (b - a) * rnd()
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const E = new V(), F = new V(), P = new V()
  const s = { path: null, i: 0, target: null, seen: new Map(), look: null, strafe: 0, strafeT: 0, flickT: 0, mvYaw: 0, mvPitch: 0, mvLeft: 0, fireT: 0, hide: 0, stuckT: 0, lx: 0, lz: 0, hx: 0, crouchT: 0, burstT: 0, pauseT: 0 }
  const now = () => ctx.time.now
  const key = (k, on) => input.set(k, !!on)
  const eye = () => ctx.camera.position
  const sees = (e) => {
    const o = eye(); ctx.camera.getWorldDirection(F)
    for (const h of [e.crouching ? 1.1 : 1.62, e.crouching ? 0.7 : 1.15]) {
      P.set(e.position.x, e.position.y + h, e.position.z); const d = P.distanceTo(o)
      E.subVectors(P, o).divideScalar(d || 1)
      if (F.dot(E) > Math.cos(0.72) && ctx.physics.lineClear(o, P)) return h
    }
    return 0
  }
  ctx.events.on('spawn', ({ actor }) => { if (actor === me) { s.path = null; s.target = null; s.seen.clear(); s.look = null; s.hide = 0; for (const k of ['fire', 'ads', 'forward', 'back', 'left', 'right', 'sprint']) key(k, false) } })
  ctx.events.on('damage', ({ victim, attacker }) => { if (victim === me && attacker && attacker !== me) s.look = { x: attacker.position.x + gauss() * 1.5, y: attacker.position.y + 1.2, z: attacker.position.z + gauss() * 1.5, at: now() + reaction, end: now() + 2 } })
  // enemies who shoot show up on the minimap
  const dots = new Map()
  ctx.events.on('shot', ({ shooter }) => { if (shooter.team !== me.team) dots.set(shooter, { x: shooter.position.x, y: shooter.position.y, z: shooter.position.z, t: now() }) })

  function goal() {
    let best = null, bs = 1e9
    for (const [a, p] of dots) { if (!a.alive || now() - p.t > 5) continue; const d = Math.hypot(p.x - me.position.x, p.z - me.position.z) + range(0, 12); if (d < bs) { bs = d; best = p } }
    if (best && rnd() < 0.8) P.set(best.x, best.y, best.z)
    else { // towards the other side of the map
      const mates = ctx.actors.list.filter((a) => a.alive && a.team === me.team && a !== me)
      if (mates.length && rnd() < 0.5) P.copy(mates[Math.floor(rnd() * mates.length)].position); else P.copy(ctx.nav.randomPoint())
    }
    s.path = ctx.nav.findPath(me.position, P); s.i = 0
  }

  return function control(dt) {
    if (!me.alive || ctx.match.state !== 'playing') { key('fire', false); return }
    const t = now(), cur = ctx.weapons.current, gun = W[cur.id], o = eye()
    // see
    let best = null, bd = 1e9
    for (const a of ctx.actors.list) {
      if (a.team === me.team || !a.alive) { s.seen.delete(a); continue }
      const h = sees(a); let k = s.seen.get(a)
      if (!h) { if (k) { k.vis = false; if (t - k.last > 1) s.seen.delete(a) } continue }
      if (!k) { ctx.camera.getWorldDirection(F); E.subVectors(P, o).normalize(); const off = Math.acos(clamp(F.dot(E), -1, 1)); s.seen.set(a, (k = { at: t + reaction * range(0.8, 1.35) + off * 0.4 + P.distanceTo(o) * 0.007, last: t })) }
      k.vis = true; k.last = t; k.h = h
      if (t < k.at) continue
      const d = a.position.distanceTo(me.position) - (a === s.target ? 6 : 0); if (d < bd) { bd = d; best = a }
    }
    if (best !== s.target) { s.target = best; s.flickT = 0; s.fireT = 0 }
    const e = s.target, d = e ? e.position.distanceTo(me.position) : 0
    // aim: quick corrections about five times a second, each a bit off, with imperfect following in between
    let yaw = null, pitch = null
    if (e) { const h = s.seen.get(e).h; const k = Math.min(h, e.crouching ? 0.8 : 1.25); P.set(e.position.x, e.position.y + (h > 1.5 && !e.crouching && k < 1.2 ? h : k), e.position.z) }
    else if (s.look && t > s.look.at && t < s.look.end) P.set(s.look.x, s.look.y, s.look.z)
    else if (s.path && s.i < s.path.length) { const q = s.path[Math.min(s.path.length - 1, s.i + (P.distanceTo(o) < 3 ? 1 : 0))]; P.set(q.x, q.y + 1.5, q.z) }
    else P.set(o.x + 1, o.y, o.z)
    const dx = P.x - o.x, dy = P.y - o.y, dz = P.z - o.z, flat = Math.hypot(dx, dz) || 0.01
    yaw = wrap(Math.atan2(-dx, -dz) - ctx.camera.rotation.y); pitch = Math.atan2(dy, flat) - ctx.camera.rotation.x
    s.flickT -= dt
    if (s.flickT <= 0) {
      s.flickT = range(0.18, 0.3)
      const big = Math.hypot(yaw, pitch), noise = (0.021 + big * 0.17) * aim
      s.mvYaw = clamp(yaw + gauss() * noise, -1.6, 1.6); s.mvPitch = clamp(pitch + gauss() * noise * 0.7, -0.8, 0.8); s.mvLeft = s.mvT = clamp(0.09 + big * 0.14, 0.1, 0.34)
      if (s.mvLeft > s.flickT) s.flickT = s.mvLeft + 0.03
    }
    let ty = 0, tp = 0
    if (s.mvLeft > 0) { const k = Math.min(dt, s.mvLeft) / s.mvT; ty = s.mvYaw * k; tp = s.mvPitch * k; s.mvLeft -= dt }
    if (e) { // follow a moving target, partly
      const vx = e.velocity.x - me.velocity.x, vz = e.velocity.z - me.velocity.z
      s.hx += ((dz * vx - dx * vz) / (flat * flat) - s.hx) * Math.min(1, dt / 0.2); ty += clamp(s.hx, -3, 3) * 0.6 * dt
    } else s.hx = 0
    const zoom = ctx.camera.fov / ctx.settings.fov, sens = 0.0021 * ctx.settings.sensitivity * (1 + (zoom - 1) * ctx.player.ads)
    input.lookX = -ty / sens; input.lookY = -tp / sens

    // shoot
    const off = Math.hypot(yaw * Math.cos(pitch), pitch * 0.6) * d
    key('ads', e && d > 7 && !cur.reloading)
    let fire = false
    if (e && !cur.reloading && cur.mag > 0 && off < 0.5 + d * 0.035 && (d < 7 || ctx.player.ads > 0.7) && d < gun.range[1] * 1.6 + 10) fire = true
    if (fire && t < s.pauseT) fire = false
    if (fire) { s.burstT += dt; if (d > 22 && s.burstT > 0.45) { s.burstT = 0; s.pauseT = t + range(0.12, 0.3) } } else s.burstT = Math.max(0, s.burstT - dt)
    if (!gun.auto && fire) { s.semi = (s.semi || 0) - dt; fire = s.semi <= 0; if (fire) s.semi = range(0.17, 0.25); else key('fire', false) }
    key('fire', fire)
    key('reload', !e && cur.mag < gun.mag * 0.55 && !cur.reloading)
    if (cur.mag === 0 && !cur.reloading) key('reload', true)

    // move
    s.strafeT -= dt
    if (me.health < 38 && t > (s.hideAgain || 0) && (!e || d > 9)) { // back off and heal
      const th = e || [...dots.keys()].find((a) => a.alive)
      if (th) { const c = ctx.nav.findCover(me.position, th.eye(new V()), 14); if (c) { s.path = ctx.nav.findPath(me.position, c); s.i = 0; s.hide = t + 6 } }
      s.hideAgain = t + 7
    }
    if (s.hide > t && me.health > 85) s.hide = 0
    let mx = 0, mz = 0, sprint = false
    if (e && !(s.hide > t)) {
      if (s.strafeT <= 0) { s.strafeT = range(0.35, 0.95); s.strafe = rnd() < 0.2 ? 0 : s.strafe > 0 ? -1 : 1; s.adv = d > 18 && rnd() < 0.5 ? 1 : d < 4 ? -1 : 0 }
      mx = s.strafe; mz = -s.adv
    } else {
      if (!s.path || s.i >= s.path.length) { if (!(s.hide > t)) goal() }
      const q = s.path?.[s.i]
      if (q) {
        const px = q.x - me.position.x, pz = q.z - me.position.z, pd = Math.hypot(px, pz)
        if (pd < 0.6) s.i++
        else { // turn the wanted direction into keys
          const a = wrap(Math.atan2(-px, -pz) - me.yaw)
          mz = Math.abs(a) < 1.18 ? -1 : Math.abs(a) > 1.96 ? 1 : 0; mx = Math.abs(a) > 0.39 && Math.abs(a) < 2.75 ? (a > 0 ? -1 : 1) : 0
          sprint = mz < 0 && !mx && !cur.reloading
        }
      }
      if ((s.stuckT += dt) > 0.8) { if (q && Math.hypot(me.position.x - s.lx, me.position.z - s.lz) < 0.4) { key('jump', true); s.path = null; s.strafe = rnd() < 0.5 ? 1 : -1 } else key('jump', false); s.stuckT = 0; s.lx = me.position.x; s.lz = me.position.z }
    }
    key('forward', mz < 0); key('back', mz > 0); key('left', mx < 0); key('right', mx > 0); key('sprint', sprint)
  }
}
