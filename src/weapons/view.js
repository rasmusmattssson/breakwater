import * as THREE from 'three'
import { buildWeaponMesh } from './mesh.js'
import { buildEnvironment, SUN } from './materials.js'
import { Arm, POSES, handQuat, handMaterial } from './hands.js'
import { CARRY, stride, offTrigger, mixPose } from './sprint.js'
import { crawlOf, pull } from './prone.js'
import { TUNE, RELOADS, SHELLS, CYCLE } from './tuning.js'
import { Spring, sample, smooth, smoother, ramp } from './spring.js'
import { buildGrenade, buildKnife } from './props.js'
import { createScope } from './scope.js'
import { createDrum, COCK } from './drum.js'
import { createDials } from './dials.js'

// The gun and arms on screen. Reads the state object written by the logic in index.js and never decides anything itself.

const V3 = THREE.Vector3, Q = THREE.Quaternion, { lerp, clamp, damp } = THREE.MathUtils
const LOCKED = 0.86
const viewHold = (pos, fingers, back, pose) => ({ on: 'view', pos: new V3(pos[0], pos[1], -pos[2]), quat: handQuat([fingers[0], fingers[1], -fingers[2]], [back[0], back[1], -back[2]]), pose: POSES[pose] })
const COMMON = {
  pouch: viewHold([-0.2, -0.44, 0.2], [0.45, 0.2, 0.85], [-0.6, -0.6, 0.3], 'mag'),
  shells: viewHold([-0.13, -0.37, 0.27], [0.4, 0.3, 0.85], [-0.62, -0.75, 0.1], 'pinch'),
  nadeLow: viewHold([-0.2, -0.42, 0.3], [0.3, 0.55, 0.75], [-0.5, -0.75, -0.3], 'ball'),
  nadeHold: viewHold([-0.15, -0.165, 0.42], [0.22, 0.86, 0.3], [-0.55, -0.32, -0.75], 'ball'),
  nadeBack: viewHold([-0.185, -0.11, 0.37], [0.1, 0.95, -0.12], [-0.5, 0.05, -0.85], 'ball'),
  nadeThrow: viewHold([-0.05, 0.0, 0.56], [0.12, 0.2, 0.97], [-0.3, 0.92, -0.2], 'open'),
  nadeEnd: viewHold([-0.02, -0.4, 0.45], [0.2, -0.5, 0.8], [-0.2, 0.9, 0.5], 'relaxed'),
  knifeA: viewHold([-0.26, -0.1, 0.3], [0.15, -0.45, 0.88], [-0.95, 0.2, 0], 'fist'),
  knifeB: viewHold([-0.14, -0.05, 0.4], [0.25, -0.35, 0.9], [-0.75, 0.6, 0.1], 'fist'),
  knifeC: viewHold([-0.01, -0.09, 0.48], [0.35, -0.1, 0.93], [-0.3, 0.95, 0.1], 'fist'),
  knifeD: viewHold([0.06, -0.135, 0.45], [0.7, -0.2, 0.7], [0.05, 0.95, 0.2], 'fist'),
  knifeE: viewHold([-0.05, -0.46, 0.28], [0.5, -0.1, 0.8], [-0.2, 0.95, 0], 'fist'),
}
{ // beside the shotgun's pump, clear of it: the last stop on the way back from loading
  const h = TUNE.shotgun.left, d = new V3(-0.035, -0.045, 0); COMMON.pumpOff = { ...h, pos: h.pos.clone().add(d), palm: h.palm.clone().add(d) }
}
const KNIFE = [[0, 0.11, 'knifeA'], [0.11, 0.21, 'knifeB'], [0.21, 0.33, 'knifeC'], [0.33, 0.5, 'knifeD'], [0.5, 0.72, 'knifeE'], [0.74, 1, 'left']]

export function createView(ctx, st) {
  const { player, viewScene, viewCamera, camera, events } = ctx, actor = player.actor
  const rig = new THREE.Group(); rig.name = 'weapon-view'; viewScene.add(rig)
  const guns = {}, arms = { L: null, R: null }
  let gun = null, T = null, id = null, parts = {}, nodes = {}

  // light that turns with the player
  if (!viewScene.children.some((l) => l.isDirectionalLight || l.isSunLight)) { // the world left it to us
    const w = ctx.world.sun, s = new THREE.DirectionalLight(w?.color || 0xffd9ae, w ? w.intensity : 4); s.position.copy(w ? w.position : new V3(-30, 26, 18)); if (w?.target) s.position.sub(w.target.position); viewScene.add(s)
  }
  const lights = viewScene.children.filter((l) => l.isDirectionalLight || l.isSunLight || l.isHemisphereLight).map((l) => ({ l, dir: l.isHemisphereLight ? new V3(0, 1, 0) : l.position.clone().sub(l.target?.position || new V3()), target: l.target }))
  const sunDir = new V3(-30, 26, 18), sun = ctx.world.sun
  if (sun) sunDir.copy(sun.position).sub(sun.target?.position || new V3()); else if (lights[0] && !lights[0].l.isHemisphereLight) sunDir.copy(lights[0].dir)
  sunDir.normalize()
  if (!viewScene.environment) { viewScene.environment = buildEnvironment(ctx.renderer, sunDir); viewScene.environmentIntensity = 0.9 }
  let sunGoal = 1, sunTick = 0

  const grenade = buildGrenade(), knife = buildKnife(); grenade.visible = knife.visible = false; rig.add(grenade, knife)
  const scope = createScope(viewScene)

  const dressed = {} // every gun with every set of parts that was used so far
  const gunOf = (k) => (guns[k]?.fit === st.stats[k].fit ? guns[k] : (guns[k] = prepare(k, st.stats[k].fit)))
  /** The gun with a set of parts, built once. Can be called long before it is needed. */
  function prepare(k, fit) {
    const key = `${k}-${fit.sight}-${fit.muzzle}-${fit.mag}`
    if (dressed[key]) { dressed[key].fit = fit; return dressed[key] }
    const mesh = buildWeaponMesh(k, { detail: 'view', parts: fit }), vol = mesh.userData.volume, before = guns[k]
    mesh.visible = false; rig.add(mesh)
    // hands are shaded by the gun, but not by their own stand-in spheres
    const handMat = before?.handMat || handMaterial({ volume: { ...vol, uHands: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, 0.01)) } } })
    const n = {}; for (const c of mesh.children) if (!c.isMesh) n[c.name] = c
    return (dressed[key] = { fit, mesh, parts: mesh.userData.parts, nodes: n, handMat, hands: vol.uHands.value, inv: vol.uGunInv.value, info: mesh.userData.info, reticle: mesh.userData.reticle, tube: mesh.userData.tube })
  }
  gunOf(st.id)
  arms.R = new Arm('right', guns[st.id].handMat); arms.L = new Arm('left', guns[st.id].handMat)
  rig.add(arms.R.group, arms.L.group)

  const recoil = new Spring(6, 260, 19), sway = new Spring(5, 150, 15), off = new Spring(6, 340, 29), body = new Spring(4, 130, 14), kickS = new Spring(4, 420, 24), nudge = new Spring(2, 90, 12)
  // carrying the gun while running: 0 = pointed ahead, 1 = carried, always in both hands
  const carry = new Spring(1), settle = new Spring(6, 230, 17), POSE_R = structuredClone(POSES.fist), POSE_T = structuredClone(POSES.fist), sway6 = new Float64Array(6)
  const crawl = new Spring(1) // and while crawling: 0 = pointed ahead, 1 = across the forearms
  let L = null, lieE = 0
  let K = null, lastStep = 0, into = 0
  events.on('land', ({ actor: a, speed }) => { if (a !== actor) return; const s = clamp(speed / 6, 0.3, 1.6); settle.hit(1, -0.62 * s); settle.hit(3, -1.5 * s); settle.hit(5, 0.5 * s) })
  events.on('jump', ({ actor: a }) => { if (a !== actor) return; settle.hit(1, -0.3); settle.hit(3, 0.5) })
  const drum = createDrum(events), bellS = new Spring(2, 95, 3.2), plumb = new V3(), HANG = new V3(0, -1, 0) // a revolver's works; a bell that hangs free
  const dials = createDials() // the works of the launchers
  let lid = 0, laid = 1 // the cover of a belt-fed gun (1 = open) and its belt (1 = in the gun, 0 = hanging out of the tin)
  const beltS = new Spring(2, 210, 9), bp0 = new V3(), bp1 = new V3(), bq = new Q()
  let since = 9, crouchE = 0, slideE = 0, trig = 0, cyc = 9, handle = 0, t = 0, airE = 0, away = 0, strafeE = 0, paceX = 0, paceZ = 0, fall = 0, wasLow = false

  function equip(k) {
    if (gun) gun.mesh.visible = false
    id = k; gun = gunOf(k); T = TUNE[k]; parts = gun.parts; nodes = gun.nodes; gun.mesh.visible = true
    arms.L.mesh.material = arms.R.mesh.material = gun.handMat
    recoil.k = T.kick.k; recoil.d = T.kick.d; cyc = 9; since = 0; K = carryOf(k); L = carryOf(k, lows, crawlOf(k)); crawl.x[0] = Math.min(crawl.x[0], 0.3); crawl.v[0] = 0; soft.L.on = soft.R.on = false; carry.x[0] = Math.min(carry.x[0], 0.3); carry.v[0] = 0
    for (const p of Object.values(parts)) { p.position.copy(p.userData.seat || p.userData.rest); p.quaternion.identity(); p.visible = p.name !== 'shell' && p.name !== 'loader' }
    if (gun.info.drum) drum.equip(st.rounds ?? gun.info.drum.count)
    dials.equip(st)
    off.to(0, -0.17, -0.04, -0.62, 0.18, 0.34); off.snap()
  }

  /** One gun's carry, with the gun's place turned into an offset from its hip pose. */
  const carries = {}, lows = {}
  function carryOf(k, all = carries, c = CARRY[k]) {
    if (all[k]) return all[k]
    const h = TUNE[k].hip, [x, y, f, rx, ry, rz] = c.gun, p = new V3(...PIVOT).applyEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).sub(p2.set(...PIVOT))
    return (all[k] = { ...c, gun: [x + p.x - h.pos[0], y + p.y - h.pos[1], -f + p.z + h.pos[2], rx - h.rot[0], ry - h.rot[1], rz - h.rot[2]], off: offTrigger(TUNE[k].right.pose) })
  }
  /** Moves spring s to 0 so that it arrives, at rest, in T seconds. */
  function arrive(s, T, dt) {
    if (dt >= T) { s.x[0] = s.v[0] = 0; return }
    const u = dt / T, x = s.x[0], v = s.v[0], u2 = u * u
    s.x[0] = (2 * u2 * u - 3 * u2 + 1) * x + (u2 * u - 2 * u2 + u) * T * v; s.v[0] = (6 * u2 - 6 * u) * x / T + (3 * u2 - 4 * u + 1) * v
  }
  function carryStep(dt) {
    if (dt <= 0) return
    const C = CYCLE[id], working = C && st.cycle >= 0 && st.cycle < (C.leave ? C.leave[0] : C.close) // a pump or bolt stroke is finished first
    const run = actor.sprinting && player.speed > 3 && !working && !st.busy && st.equip > 0.62 // a new gun is shown first, then carried
    into = damp(into, run ? 1 : 0, 12, dt)
    if (!run && st.raise) { // to fire or aim: the gun points ahead when index.js lets the first shot go, sprintAmount 0.35, one frame early
      const T = Math.max(Math.log(Math.max(player.sprintAmount, 0.01) / 0.372) / 10, 0.045); arrive(carry, T, dt); return
    }
    if (run) { carry.k = 125; carry.d = 19 } else if (st.busy) { carry.k = 330; carry.d = 27 } else { carry.k = 200; carry.d = 25 }
    carry.to(run ? 1 : 0).step(dt)
  }

  /** Crawling puts the gun across the forearms. It comes out of there at once when it is needed. */
  function crawlStep(dt) {
    if (dt <= 0) return
    const P = actor.prone, on = actor.lying && !P.busy && P.go > 0.25 && !st.busy && !st.raise && !st.reload && st.equip > 0.62 && !(CYCLE[id] && st.cycle >= 0)
    lieE = damp(lieE, actor.lying && !P.busy ? 1 : 0, 9, dt)
    if (!on && st.raise) return arrive(crawl, 0.07 + 0.08 * clamp(crawl.x[0], 0, 1), dt)
    crawl.k = on ? 95 : 130; crawl.d = on ? 18 : 21; crawl.to(on ? 1 : 0).step(dt)
  }

  const PIVOT = [0, 0.02, 0.12], p2 = new V3()
  const gp = new V3(), ge = new THREE.Euler(0, 0, 0, 'YXZ'), gq = new Q(), a6 = new Float64Array(6), b6 = new Float64Array(6), one = new Float64Array(1), v = new V3(), w = new V3(), q = new Q(), q2 = new Q(), m4 = new THREE.Matrix4(), inv = new Q()
  const hp = new V3(), hq = new Q(), hp2 = new V3(), hq2 = new Q(), pose = { a: null, b: null, t: 0 }

  const v3 = new V3()
  /** View-space wrist position and rotation of a hold. */
  function resolve(h, oq, op) {
    if (h.on === 'view') { op.copy(h.pos); oq.copy(h.quat); return }
    const p = parts[h.on] || parts.body
    op.copy(h.pos).sub(p.userData.rest)
    if (h.on === 'bolt' && id === 'sniper') { op.copy(h.palm).sub(p.userData.rest).applyQuaternion(p.quaternion).add(p.position).applyMatrix4(gun.mesh.matrixWorld); oq.copy(gun.mesh.quaternion).multiply(h.quat); op.sub(v3.set(0, -0.0155, -0.06).applyQuaternion(oq)); return } // keeps the wrist straight while the handle turns
    op.applyMatrix4(p.matrixWorld); oq.copy(gun.mesh.quaternion); if (p.parent !== gun.mesh) oq.multiply(p.parent.quaternion); oq.multiply(p.quaternion).multiply(h.quat)
  }
  const named = (n, base) => (n === 'left' ? T.left : n === 'right' ? T.right : T.holds[n] || COMMON[n] || base)
  /** Crossfades along [from, to, hold] keys. A key may start before the last one is finished: then the hand rounds the corner instead of stopping there. */
  function handAt(keys, time, base, oq, op) {
    let first = base, from = base, to = base, u0 = 1, u = 1, end = -9, held = base, pt = 1
    for (const [t0, t1, n] of keys) {
      if (time < t0) break
      first = from; from = to; to = named(n, base); u0 = u; u = smoother((time - t0) / (t1 - t0))
      const s = Math.max(t0, end); if (time >= s) { held = from; pt = smoother((time - s) / (t1 - s)) } end = t1 // the fingers take one thing at a time
    }
    if (u0 < 1) { resolve(first, oq, op); resolve(from, hq2, hp2); op.lerp(hp2, u0); oq.slerp(hq2, u0) } else resolve(from, oq, op)
    if (u > 0) { resolve(to, hq2, hp2); op.lerp(hp2, u); oq.slerp(hq2, u) }
    pose.a = held.pose; pose.b = (held === from ? to : from).pose; pose.t = pt
  }

  const soft = { L: { o: new Float64Array(6), v: new Float64Array(6), p: new V3(), q: new Q(), a: null, b: null, on: false }, R: { o: new Float64Array(6), v: new Float64Array(6), p: new V3(), q: new Q(), a: null, b: null, on: false } }, qd = new Q()
  /** Adds what is left of the jump the hand would have made when its task (a, b) changed, and lets it fade like a damped spring. Changes hp and hq. */
  function soften(s, a, b, dt) {
    if (s.on && (s.a !== a || s.b !== b)) {
      qd.copy(hq).invert().premultiply(s.q); if (qd.w < 0) qd.set(-qd.x, -qd.y, -qd.z, -qd.w); const l = Math.hypot(qd.x, qd.y, qd.z), k = l > 1e-6 ? 2 * Math.atan2(l, qd.w) / l : 0
      s.o[0] = s.p.x - hp.x; s.o[1] = s.p.y - hp.y; s.o[2] = s.p.z - hp.z; s.o[3] = qd.x * k; s.o[4] = qd.y * k; s.o[5] = qd.z * k; s.v.fill(0)
    }
    s.a = a; s.b = b; s.on = true
    const w = 24, e = Math.exp(-w * dt), { o, v: vel } = s; let any = 0
    for (let i = 0; i < 6; i++) { const c = vel[i] + w * o[i]; o[i] = (o[i] + c * dt) * e; vel[i] = (vel[i] - w * c * dt) * e; any += Math.abs(o[i]) }
    if (any > 1e-5) { hp.x += o[0]; hp.y += o[1]; hp.z += o[2]; const a = Math.hypot(o[3], o[4], o[5]); if (a > 1e-6) hq.premultiply(qd.set(o[3] / a * Math.sin(a / 2), o[4] / a * Math.sin(a / 2), o[5] / a * Math.sin(a / 2), Math.cos(a / 2))) }
    s.p.copy(hp); s.q.copy(hq)
  }

  function lighting(dt) {
    inv.copy(camera.quaternion).invert()
    for (const { l, dir, target } of lights) { l.position.copy(dir).applyQuaternion(inv); if (target) target.position.set(0, 0, 0) }
    viewScene.environmentRotation.setFromQuaternion(inv)
    if (--sunTick <= 0) {
      sunTick = 4
      v.set((Math.random() - 0.5) * 0.5, -0.1 + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.5).add(camera.position)
      sunGoal = ctx.physics.raycast(v, sunDir, 120, 'blocksBullets') ? 0.04 : 1
    }
    SUN.value = damp(SUN.value, sunGoal, 7, dt)
  }

  function update(dt) {
    if (st.id !== id || gun !== gunOf(id)) equip(st.id)
    t += dt
    lighting(dt)
    const ads = smoother(player.ads), hip = 1 - ads, info = gun.info, S = info.nodes.sight, F = info.nodes.front
    const reload = st.reload, bobA = player.bobAmount, vel = actor.velocity
    carryStep(dt); crawlStep(dt); since += dt; slideE = damp(slideE, player.slide, 12, dt); crouchE = damp(crouchE, actor.crouching && player.slide < 0.3 ? 1 : 0, 9, dt)
    airE = damp(airE, actor.grounded ? 0 : 1, 10, dt); fall = damp(fall, actor.grounded ? 0 : clamp(vel.y / 5, -1, 1), 11, dt); trig = damp(trig, st.trigger ? 1 : 0, 40, dt); cyc += dt
    const cs = Math.cos(actor.yaw), sn = Math.sin(actor.yaw), side = (vel.x * cs - vel.z * sn) / 5, ahead = -(vel.x * sn + vel.z * cs) / 5
    strafeE = damp(strafeE, clamp(side, -1, 1), 8, dt); paceX = damp(paceX, side, 7, dt); paceZ = damp(paceZ, ahead, 7, dt) // the gun is left behind when you set off, and carries on when you stop
    const down = actor.crouching && player.slide < 0.3; if (down !== wasLow) { wasLow = down; const h = K.heavy; settle.hit(1, (down ? 0.2 : -0.24) * h); settle.hit(3, (down ? 0.55 : -0.7) * h); settle.hit(5, (down ? 0.7 : -0.5) * h) }

    // --- offsets that the hands perform: equip, reload, throw, stab
    a6.fill(0); let mag = null, shellQ = -1
    if (st.equip < 1) { const e = (1 - st.equip) ** 3; a6[1] -= 0.17 * e; a6[2] -= 0.04 * e; a6[3] -= 0.62 * e; a6[4] += 0.18 * e; a6[5] += 0.34 * e }
    if (st.holster > 0) { const e = smooth(st.holster); a6[1] -= 0.26 * e; a6[2] -= 0.06 * e; a6[3] -= 0.75 * e; a6[4] += 0.3 * e; a6[5] += 0.2 * e }
    const track = reload && !reload.shells ? RELOADS[id][reload.empty ? 'empty' : 'tac'] : null
    if (track) { sample(track.gun, reload.t, b6, 6); for (let i = 0; i < 6; i++) a6[i] += b6[i]; mag = track.mag }
    if (reload?.shells) { const e = reload.stage === 'ready' ? smooth(reload.q / 0.9) : reload.stage === 'load' ? 1 : 1 - ramp(reload.pump ? 0.5 : 0, reload.pump ? 1 : 0.8, reload.q), g = SHELLS.gun; for (let i = 0; i < 6; i++) a6[i] += g[i] * e; if (reload.stage === 'load') { shellQ = reload.q; a6[1] += Math.sin(shellQ * Math.PI) * 0.004 } }
    away = damp(away, st.nade || st.melee > 0 ? 1 : 0, 11, dt)
    if (away > 0.001) { a6[0] += 0.035 * away; a6[1] -= 0.05 * away; a6[2] -= 0.03 * away; a6[3] += 0.1 * away; a6[4] -= 0.16 * away; a6[5] -= 0.3 * away }
    if (st.cycle >= 0 && CYCLE[id] && id === 'sniper') { const e = ramp(0.08, 0.3, st.cycle) * (1 - ramp(0.8, 1, st.cycle)); a6[0] -= 0.03 * e; a6[1] -= 0.012 * e; a6[2] += 0.055 * e; a6[3] += 0.05 * e; a6[4] += 0.05 * e; a6[5] += 0.2 * e }
    off.to(...a6); off.step(dt); kickS.step(dt)

    // --- springs
    const rate = dt > 0 ? 1 / dt : 0, lx = clamp(player.lookDX * rate, -9, 9), ly = clamp(player.lookDY * rate, -9, 9), sw = lerp(1, 0.16, ads), wt = lerp(K.heavy * 1.3, 1, ads)
    sway.k = lerp(150 / K.heavy, 150, ads); sway.to(-lx * 0.011 * sw * wt, -ly * 0.010 * sw * wt, lx * 0.0032 * sw * wt, -ly * 0.0028 * sw * wt, -lx * 0.012 * sw * wt); sway.step(dt)
    body.to(clamp(-vel.y * 0.0045, -0.03, 0.035) * airE, clamp(vel.y * 0.012, -0.07, 0.07) * airE, clamp(paceX - side, -1, 1) * 0.014 * K.heavy, clamp(ahead - paceZ, -1, 1) * 0.02 * K.heavy); body.step(dt)
    recoil.step(dt); nudge.step(dt)

    // --- base pose: hip to aimed
    const H = T.hip, k = lerp(1, 0.07, ads), kr = lerp(1, 0.08, ads)
    gp.set(lerp(H.pos[0], -S[0], ads), lerp(H.pos[1], -S[1], ads) - Math.sin(ads * Math.PI) * 0.012, -lerp(H.pos[2], T.eye - (info.eyeAt ?? S[2]), ads))
    let rx = H.rot[0] * hip + (F ? (S[1] - F[1]) / (F[2] - S[2]) * ads : 0), ry = H.rot[1] * hip, rz = H.rot[2] * hip + Math.sin(ads * Math.PI) * 0.09
    // breathing and walking
    const br = Math.sin(t * 1.55), br2 = Math.sin(t * 0.97 + 1), bp = player.bob
    gp.x += br2 * 0.0012 * k; gp.y += br * 0.0019 * k; rx += br * 0.0042 * kr; ry += br2 * 0.0035 * kr
    const cw = carry.x[0], c1 = clamp(cw, 0, 1), walk = bobA * (1 - c1) * lerp(1.35, 1, ads), sinB = Math.sin(bp), cosB = Math.cos(bp), sin2 = Math.sin(bp * 2)
    gp.x += cosB * 0.0085 * walk * k; gp.y += (-Math.abs(sinB) * 0.011 * walk + sin2 * 0.0035 * walk) * k; gp.z += sin2 * 0.004 * walk * k
    rx += sin2 * 0.008 * walk * kr; ry += cosB * 0.012 * walk * kr; rz += cosB * 0.016 * walk * kr
    // stance
    // running: the place in the stride (0 = lowest over the right foot, a little after the camera is), falling faster than it rises
    const beat = (bp + Math.PI / 4 - 0.35) / (2 * Math.PI), u = beat + 0.022 * Math.sin(beat * 4 * Math.PI), swing = smooth(bobA / 0.85) * lerp(0.25, 1, ramp(0.25, 0.8, since)), cwh = cw * hip, step = Math.floor(beat * 2 + 0.12)
    if (step !== lastStep) { // a foot comes down
      const s = bobA * lerp(0.3, 0.55, c1) * hip, side = step & 1 ? 1 : -1; lastStep = step
      settle.hit(1, -0.11 * s * K.heavy); settle.hit(3, -0.34 * s * (0.8 + Math.random() * 0.4)); settle.hit(5, side * 0.3 * s * (0.8 + Math.random() * 0.4))
    }
    if (cwh) {
      const c = K.gun, m = stride(sway6, u, swing * K.move); gp.x += (c[0] + m[0]) * cwh; gp.y += (c[1] + m[1]) * cwh; gp.z += (c[2] + m[2]) * cwh; rx += (c[3] + m[3]) * cwh; ry += (c[4] + m[4]) * cwh; rz += (c[5] + m[5]) * cwh
      const via = 4 * c1 * (1 - c1) * hip; for (let i = 0; i < 6; i++) { const a = lerp(K.out[i], K.in[i], into) * via; if (i === 0) gp.x += a; else if (i === 1) gp.y += a; else if (i === 2) gp.z -= a; else if (i === 3) rx += a; else if (i === 4) ry += a; else rz += a }
      const fl = airE * cwh; const vy = fall; gp.y += (0.026 - 0.028 * vy) * fl; gp.x += 0.012 * vy * fl; rx += (0.1 + 0.1 * vy) * fl; ry -= 0.05 * vy * fl; rz -= (0.06 + 0.07 * vy) * fl // in the air the arms float up
    }
    const lw = crawl.x[0] * hip, l1 = clamp(crawl.x[0], 0, 1) * hip
    if (Math.abs(lw) > 1e-4) { // crawling: the gun lies on the forearms and goes where they go
      const c = L.gun, m = pull(sway6, actor.prone.phase, L.move * clamp(actor.prone.go * 1.2, 0, 1)), via = 4 * l1 * (1 - l1)
      gp.x += (c[0] + m[0]) * lw; gp.y += (c[1] + m[1]) * lw - 0.012 * via; gp.z += (c[2] + m[2]) * lw; rx += (c[3] + m[3]) * lw - 0.04 * via; ry += (c[4] + m[4]) * lw; rz += (c[5] + m[5]) * lw
    }
    if (lieE > 0.001) { const e = lieE * hip * (1 - l1); gp.y -= 0.010 * e; gp.z += 0.012 * e; rz += 0.05 * e } // both elbows on the ground: a little lower, closer and quieter
    settle.step(dt); gp.x += settle.x[0] * k; gp.y += settle.x[1] * k; gp.z += settle.x[2] * k; rx += settle.x[3] * kr; ry += settle.x[4] * kr; rz += settle.x[5] * kr
    gp.x += (-0.03 * slideE - 0.014 * crouchE) * hip; gp.y += (0.012 * slideE + 0.007 * crouchE) * hip; rz += (0.42 * slideE + 0.07 * crouchE) * hip; rx += 0.05 * slideE * hip
    if (slideE > 0.01) { const g = slideE * hip * clamp(player.speed / 8, 0, 1); gp.y += (Math.sin(t * 41) * 0.0016 + Math.sin(t * 27 + 1) * 0.0022) * g; rx += Math.sin(t * 33) * 0.006 * g; rz += Math.sin(t * 23 + 2) * 0.012 * g; ry -= Math.sin(t * 5) * 0.012 * g } // the ground rattles the gun
    gp.x -= strafeE * 0.007 * k; rz -= strafeE * 0.045 * lerp(1, 0.25, ads)
    // springs
    ry += sway.x[0]; rx += sway.x[1]; gp.x += sway.x[2]; gp.y += sway.x[3]; rz += sway.x[4]
    gp.y += body.x[0] * k; rx += (body.x[1] - body.x[3] * 0.9) * kr; gp.x += body.x[2] * k; gp.z += body.x[3] * k; rz += body.x[2] * 2.2 * kr
    const o = off.x; gp.x += o[0]; gp.y += o[1]; gp.z -= o[2]; rx += o[3]; ry += o[4]; rz += o[5]
    gp.x += kickS.x[0] * 0.02; gp.y += kickS.x[1] * 0.02; gp.z += kickS.x[2] * 0.02; rx += kickS.x[3] * 0.05
    const r = recoil.x, ra = lerp(1, T.kick.ads, ads), rp = lerp(1, info.ring ? 0.08 : F ? 0.3 : 0.22, ads)
    rx += r[1] * rp; ry += r[2] * rp; rz += r[3] * lerp(1, 0.5, ads)

    // rotate about the shoulder, not the grip
    ge.set(rx, ry, rz); gq.setFromEuler(ge)
    const piv = lerp(0.12, T.wrist || 0.16, ads); v.set(0, 0.02, piv); w.copy(v).applyQuaternion(gq); gp.add(v).sub(w)
    gp.z += r[0] * ra; gp.y += r[4] * rp

    // aimed: pin the sight picture on the screen centre whatever the springs do
    if (ads > 0.5) {
      const pin = ramp(0.6, 1, ads), A = F || S
      v.set(A[0], A[1], -A[2]).applyQuaternion(gq).add(gp); gp.x -= v.x * pin; gp.y -= v.y * pin * (F ? 1 : 0.92)
    }
    if (player.handsBusy > 0.001) { const b = player.handsBusy; gp.y -= 0.46 * b; gp.z += 0.05 * b } // climbing: the gun goes down out of the picture
    gun.mesh.position.copy(gp); gun.mesh.quaternion.copy(gq)

    // --- moving parts
    let bolt = st.locked ? LOCKED : 0, hnd = 0
    if (T.cyc && cyc < T.cyc) { const u = cyc / T.cyc; bolt = Math.max(bolt, u < 0.35 ? u / 0.35 : 1 - (u - 0.35) / 0.65) }
    if (track) { if (track.bolt.length) { bolt = sample(track.bolt, reload.t, one, 1)[0]; if (track.handle) hnd = sample(track.handle, reload.t, one, 1)[0]; else if (T.handleBack) { hnd = reload.t < 0.69 ? 0 : reload.t < 0.76 ? smooth((reload.t - 0.69) / 0.05) : 1 - smooth((reload.t - 0.765) / 0.02); bolt = reload.t < 0.77 ? LOCKED : 0 } } else bolt = 0 }
    let stroke = 0
    const C = CYCLE[id]
    if (C && st.cycle >= 0) { const c = st.cycle; stroke = c < C.hold ? ramp(C.open, C.back, c) : 1 - ramp(C.hold, C.close, c) }
    if (reload?.shells && reload.stage === 'done' && reload.pump) { const c = reload.q; stroke = c < 0.4 ? ramp(0.12, 0.36, c) : 1 - ramp(0.42, 0.62, c) }
    if (track?.stroke) stroke = sample(track.stroke, reload.t, one, 1)[0]
    if (C) bolt = Math.max(bolt, stroke)
    if (parts.bolt) {
      if (id === 'sniper') { const up = smooth(bolt / 0.3), bk = smooth((bolt - 0.28) / 0.72); parts.bolt.quaternion.setFromAxisAngle(AXIS_Z, up * 1.05); parts.bolt.position.copy(parts.bolt.userData.rest); parts.bolt.position.z += bk * T.boltBack }
      else parts.bolt.position.z = parts.bolt.userData.rest.z + bolt * T.boltBack
    }
    if (parts.slide) parts.slide.position.z = parts.slide.userData.rest.z + bolt * T.boltBack
    if (parts.pump) parts.pump.position.z = parts.pump.userData.rest.z + stroke * T.pumpBack
    handle = hnd; if (parts.handle) parts.handle.position.z = parts.handle.userData.rest.z + handle * (T.handleBack || 0)
    if (parts.trigger) parts.trigger.rotation.x = -trig * 0.26
    if (parts.mag) { const p = parts.mag, s = p.userData.seat || p.userData.rest; if (mag) { sample(mag, reload.t, b6, 4); p.position.set(s.x + b6[0], s.y + b6[1], s.z - b6[2]); p.rotation.x = b6[3] } else { p.position.copy(s); p.rotation.x = 0 } }
    if (parts.cover) { // what is broken off in the middle falls back by itself
      if (track) { lid = sample(track.cover, reload.t, one, 1)[0]; laid = sample(track.lay, reload.t, one, 1)[0] } else { lid = damp(lid, 0, 18, dt); laid = damp(laid, 1, 18, dt) }
      parts.cover.rotation.x = -lid * T.coverOpen
    }
    if (info.drum) drum.update(dt, parts, info.drum, T, track, reload ? reload.t : 0, st)
    if (parts.bell) { // hangs down whatever the gun does, and swings
      plumb.copy(HANG).applyQuaternion(inv.copy(gq).invert()); if (plumb.y > -0.25) { plumb.y = -0.25; plumb.normalize() }
      bellS.to(clamp(plumb.x, -0.95, 0.95), clamp(plumb.z, -0.95, 0.95)).step(dt); const x = clamp(bellS.x[0], -0.95, 0.95), z = clamp(bellS.x[1], -0.95, 0.95); plumb.set(x, -Math.sqrt(Math.max(0.08, 1 - x * x - z * z)), z).normalize(); parts.bell.quaternion.setFromUnitVectors(HANG, plumb)
    }
    if (info.rack || info.single) dials.update(dt, parts, info, T, track, reload, st)
    if (info.belt) belt(info.belt, track && reload.t > track.swap ? 99 : st.rounds, dt)
    gun.mesh.updateMatrixWorld(true); gun.inv.copy(gun.mesh.matrixWorld).invert()

    // --- hands
    let lk = NONE, lt = 0, rk = NONE, rt = 0
    if (track) { lk = track.left; lt = rt = reload.t; if (track.right) rk = track.right }
    if (id === 'sniper' && st.cycle >= 0) { rk = SNIPER_HAND; rt = st.cycle }
    if (info.drum && !track && drum.since < 0.5 && st.rounds > 0 && T.holds.cock) { rk = COCK.thumb; rt = drum.since }
    if (reload?.shells) { lk = reload.stage === 'ready' ? SHELL_READY : reload.stage === 'load' ? (reload.last ? SHELL_LAST : SHELL_LOAD) : reload.pump ? SHELL_PUMP : SHELL_DONE; lt = reload.q }
    if (st.nade) { lk = NADE[st.nade.stage]; lt = st.nade.q }
    if (st.melee > 0) { lk = KNIFE; lt = 1 - st.melee }
    const lbase = reload?.shells && reload.stage !== 'ready' ? (reload.stage === 'done' && reload.last ? T.holds.port : COMMON.shells) : st.nade && st.nade.stage !== 'pull' ? COMMON[st.nade.stage === 'throw' ? 'nadeBack' : 'nadeHold'] : T.left
    handAt(lk, lt, lbase, hq, hp)
    // the pushing hand follows a shell into the tube
    if (shellQ >= 0) { const e = ramp(0.45, SHELLS.insertAt, shellQ) * (1 - ramp(0.78, 0.95, shellQ)); v.set(0.002, 0.016 * e, -0.03 * e).applyQuaternion(gq); hp.add(v) }
    soften(soft.L, reload || st.nade || (st.melee > 0 ? KNIFE : T), reload?.stage || st.nade?.stage, dt)
    const cwr = c1 * hip; elbow(v, T.elbowL, ads, -1); if (cwr > 0) v.lerp(elbowAt(K.elbowL, cwr), cwr); if (l1 > 0) v.lerp(elbowAt(L.elbowL, l1), l1)
    arms.L.setPose(pose.a, pose.b, pose.t); arms.L.place(hp, hq, v)
    const lp = w.set(0, -0.012, -0.055).applyQuaternion(hq).add(hp); sphere(1, lp, 0.034)
    if (parts.shell) { const vis = shellQ >= 0 && shellQ < SHELLS.insertAt + 0.03 && shellQ > 0.02; parts.shell.visible = vis; if (vis) { v.set(-0.002, -0.05, -0.118).applyQuaternion(hq).add(hp).applyMatrix4(gun.inv); const e = ramp(0.3, 0.5, shellQ); v.lerp(w.set(0, 0.012 + 0.014 * ramp(0.5, SHELLS.insertAt, shellQ), -0.095 - 0.06 * ramp(0.5, SHELLS.insertAt, shellQ)), e); parts.shell.position.copy(v) } }
    propsInHand(lt)
    handAt(rk, rt, T.right, hq, hp)
    soften(soft.R, reload || T, null, dt)
    elbow(v, T.elbowR, ads, 1); let pa = pose.a, pb = pose.b, pt = pose.t
    if (cwr > 0) { v.lerp(elbowAt(K.elbowR, cwr), cwr); mixPose(POSE_T, pose.a, pose.b, pose.t); pa = pb = mixPose(POSE_R, POSE_T, K.off, cwr); pt = 0 }
    if (l1 > 0) { v.lerp(elbowAt(L.elbowR, l1), l1); mixPose(POSE_T, pose.a, pose.b, pose.t); pa = pb = mixPose(POSE_R, POSE_T, L.off, l1); pt = 0 }
    arms.R.setPose(pa, pb, pt, pose.b === T.right.pose ? trig : 0); arms.R.place(hp, hq, v)
    sphere(0, w.set(0, -0.012, -0.05).applyQuaternion(hq).add(hp), 0.034)
    arms.L.group.updateMatrixWorld(true); arms.R.group.updateMatrixWorld(true)

    // --- red dot, scope
    if (gun.reticle) { v.set(0, 0, -1).applyQuaternion(gq); gun.reticle.uniforms.uAim.value.copy(v).lerp(FWD, ramp(0.55, 0.95, ads)).normalize() }
    if (gun.tube) { const u = gun.tube.mat.uniforms; u.uA.value = ramp(0.5, 0.85, ads); u.uAim.value.set(0, 0, -1).applyQuaternion(gq).lerp(FWD, ramp(0.55, 0.95, ads)).normalize(); gun.tube.hole.visible = ads > 0.5 }
    const scoped = st.lens === 'full', U = scope.u
    st.scoped = scoped && player.ads > 0.84
    scope.mesh.visible = scoped && player.ads > 0.6
    rig.visible = !(scoped && player.ads > 0.84)
    if (scope.mesh.visible) {
      U.uAspect.value = viewCamera.aspect; U.uA.value = ramp(0.62, 0.84, player.ads); U.uOpen.value = ramp(0.86, 1, player.ads) * (1 - 0.22 * (st.cycle >= 0 ? Math.sin(clamp(st.cycle, 0, 1) * Math.PI) : 0))
      nudge.to(clamp(-lx * 0.012 + strafeE * 0.02, -0.12, 0.12), clamp(-ly * 0.012, -0.12, 0.12))
      const cy = st.cycle >= 0 ? stroke : 0
      U.uShift.value.set(nudge.x[0] + cy * 0.03, nudge.x[1] - cy * 0.045 + r[1] * 0.5); U.uTilt.value = cy * 0.035 - strafeE * 0.012
    }
  }
  /** Where the belt is at place u (0 = the round in the feedway), on its way between hanging out of the tin and lying in the gun. */
  function beltAt(b, u, out) {
    const n = b.count - 1, i = Math.min(n - 1, Math.floor(u)), t = u - i, [ax, ay] = b.laid[i], [bx, by] = b.laid[i + 1], [cx, cy] = b.loose[i], [dx, dy] = b.loose[i + 1], g = parts.mag, w = Math.min(1, u / n), k = 1 - laid
    const swing = Math.sin(Math.PI * w), x1 = ax + (bx - ax) * t + beltS.x[0] * swing, y1 = ay + (by - ay) * t + beltS.x[1] * swing
    out.set(cx + (dx - cx) * t + beltS.x[0] * 1.6 * (1 - w), cy + (dy - cy) * t, -b.f).applyQuaternion(g.quaternion).add(g.position).sub(g.userData.rest) // hanging: goes where the tin goes
    const x2 = lerp(-0.050, -0.037, w), y2 = lerp(0.128, -0.012, w), p = k * k, q = 2 * k * laid, r = laid * laid // lifted over the side of the gun by the hand
    return out.set(out.x * p + x2 * q + x1 * r, out.y * p + y2 * q + y1 * r, out.z * p - b.f * (1 - p))
  }
  function belt(b, rounds, dt) {
    const m = parts.round, feed = cyc < T.cyc ? 1 - smooth(cyc / T.cyc) : 0; beltS.to(-strafeE * 0.005, 0).step(dt)
    m.count = Math.min(b.count, rounds); m.visible = m.count > 0
    for (let i = 0; i < m.count; i++) {
      const u = i + feed; beltAt(b, Math.max(0, u - 0.4), bp0); beltAt(b, u + 0.4, bp1); bq.setFromAxisAngle(AXIS_Z, Math.atan2(bp0.y - bp1.y, bp0.x - bp1.x)); beltAt(b, u, bp0)
      m.setMatrixAt(i, m4.makeRotationFromQuaternion(bq).setPosition(bp0))
    }
    m.instanceMatrix.needsUpdate = true; beltAt(b, 2, parts.beltEnd.position)
  }
  const FWD = new V3(0, 0, -1), AXIS_Z = new V3(0, 0, 1), NONE = []
  const [R0, R1] = CYCLE.sniper.reach, [E0, E1] = CYCLE.sniper.leave
  const SNIPER_HAND = [[R0 - 0.03, R0 + 0.06, 'gripOff'], [R0 + 0.03, R0 + 0.14, 'boltOff'], [R0 + 0.11, R1 + 0.03, 'bolt'], [E0, E0 + 0.06, 'boltOff'], [E0 + 0.04, E0 + 0.11, 'gripOff'], [E0 + 0.09, E1 + 0.03, 'right']] // down off the grip first, then up to the bolt from the side
  const SHELL_READY = [[0.05, 1, 'shells']], SHELL_LOAD = [[0, 0.46, 'port'], [0.8, 1, 'shells']], SHELL_LAST = [[0, 0.46, 'port'], [0.84, 1, 'port']], SHELL_DONE = [[0, 0.62, 'pumpOff'], [0.24, 0.8, 'left']], SHELL_PUMP = [[-0.2, 0.12, 'left']]
  const NADE = { pull: [[0, 0.45, 'nadeLow'], [0.45, 1, 'nadeHold']], hold: [[0, 0.5, 'nadeBack']], throw: [[0, 0.34, 'nadeThrow'], [0.36, 0.7, 'nadeEnd'], [0.7, 1, 'left']] }

  function elbow(out, e, ads, s) { out.set(lerp(e[0], e[0] * 0.75, ads), lerp(e[1], e[1] - 0.02, ads), -e[2]); out.x += (gp.x - T.hip.pos[0]) * 0.35; out.y += Math.max(-0.1, (gp.y - T.hip.pos[1]) * 0.35 * (1 - ads)) }
  /** Where an elbow is while running: it follows about half of what the gun does. */
  const elbowAt = (e, w) => hp2.set(e[0] + sway6[0] * 0.5 * w, e[1] + sway6[1] * 0.5 * w, -e[2])
  const sp4 = new V3()
  function sphere(i, p, r) { sp4.copy(p).applyMatrix4(gun.inv); gun.hands[i].set(sp4.x, sp4.y, sp4.z, r) }

  function propsInHand(lt) {
    const n = st.nade; grenade.visible = !!n && !(n.stage === 'pull' && lt < 0.4) && !(n.stage === 'throw' && lt > 0.2); knife.visible = st.melee > 0 && lt > 0.07 && lt < 0.78
    if (grenade.visible) {
      grenade.position.set(-0.004, -0.05, -0.088).applyQuaternion(hq).add(hp); grenade.quaternion.copy(hq).multiply(NADE_Q)
      grenade.children[2].visible = n.stage === 'pull' && lt < 0.8
    }
    if (knife.visible) { knife.position.set(0.012, -0.0385, -0.078).applyQuaternion(hq).add(hp); knife.quaternion.copy(hq).multiply(KNIFE_Q) }
  }
  const NADE_Q = new Q().setFromEuler(new THREE.Euler(-0.5, 0.4, -0.2)), KNIFE_Q = new Q().setFromEuler(new THREE.Euler(Math.PI, 0, 0))

  /** One shot: kick the springs and start the bolt. p, y: this shot's pattern values. */
  function shot(p, y) {
    const K = T.kick, wv = Math.sqrt(K.k) * 1.75, rnd = Math.random() - 0.5
    recoil.hit(0, K.z * wv * (0.9 + Math.random() * 0.2)); recoil.hit(1, K.pitch * wv * (0.8 + 0.3 * p)); recoil.hit(2, -K.yaw * wv * (y + rnd * 0.8)); recoil.hit(3, K.roll * wv * (rnd * 1.6 + y * 0.3)); recoil.hit(4, K.y * wv)
    cyc = 0; if (gun.info.drum) { drum.shot(); bellS.hit(1, -5 - Math.random() * 2); bellS.hit(0, rnd * 5) }
    if (gun.info.belt) { beltS.hit(0, -0.16 - Math.random() * 0.16); beltS.hit(1, 0.12 * rnd) }
  }
  const thump = (x, y, z, p) => { kickS.hit(0, x * 14); kickS.hit(1, y * 14); kickS.hit(2, z * 14); kickS.hit(3, p * 14) }

  equip(st.id)
  return {
    rig, update, shot, thump, gunOf, prepare, arms, scope, drum,
    /** 0..1: how far the gun lies across the forearms of somebody who crawls. No shot leaves it there. */
    get tucked() { return crawl.x[0] },
    get gun() { return gun }, get built() { return Object.keys(dressed).length },
    /** Muzzle in view space. */
    muzzle: (out) => nodes.muzzle.getWorldPosition(out),
    eject: (out) => nodes.eject.getWorldPosition(out),
    gunQuat: gq, TUNE,
    warm() { const all = []; for (const g of Object.values(dressed)) { for (const t of g.mesh.userData.textures) ctx.renderer.initTexture(t); all.push([g.mesh, g.mesh.visible]); g.mesh.visible = true } const s = [grenade, knife, scope.mesh].map((o) => [o, o.visible]); for (const [o] of s) o.visible = true; ctx.renderer.compile(viewScene, viewCamera); for (const [o, x] of [...all, ...s]) o.visible = x },
  }
}
