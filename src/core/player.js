import { ICE } from './physics.js'
import * as THREE from 'three'
import { WEAPONS } from '../shared/weaponData.js'
import { createClimb } from './climb.js'
import { createClimbArms } from '../weapons/climb.js'
import { createZiplines } from '../fx/ziplines.js'
import { LIE, postureOfGame } from './posture.js'

const WALK = 4.6, SPRINT = 6.7, CROUCH = 2.5, SLIDE = 8.6, JUMP = 5.4
const damp = THREE.MathUtils.damp, clamp = THREE.MathUtils.clamp
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

// First-person movement and camera: walk, sprint, crouch, slide, jump, lie and crawl, aim zoom, recoil and shake.
export function createPlayer(ctx) {
  const { input, events, camera, settings } = ctx
  const actor = ctx.actors.create({ name: 'You', team: 'blue', isPlayer: true })
  actor.eyeHeight = 1.64
  const p = {
    actor, camera,
    ads: 0,              // 0 hip .. 1 fully aimed. The weapons module writes this.
    adsFov: 55,          // vertical FOV when fully aimed. The weapons module writes this.
    moveScale: 1,        // speed factor from the weapon. The weapons module writes this.
    blockSprint: false,  // true while firing, aiming or reloading. The weapons module writes this.
    bob: 0, bobAmount: 0, sprintAmount: 0, slide: 0, landKick: 0, landDip: 0, // landKick jumps at touchdown, landDip follows it smoothly
    lookDX: 0, lookDY: 0, // camera turn this frame in radians, for weapon sway
    speed: 0,
    handsBusy: 0, // 0..1: both hands are needed for a ladder or a zipline. climb.js writes this; weapons lower the gun and hold fire
    recoil: { pitch: 0, yaw: 0, tp: 0, ty: 0 },
    /** Recoil: kicks the view up by `pitch` and sideways by `yaw`; most of it settles back. */
    kick(pitch, yaw) { p.recoil.tp += pitch; p.recoil.ty += yaw },
    shakeAmount: 0,
    shake(a) { p.shakeAmount = Math.min(1.5, p.shakeAmount + a) },
    get canAct() { return actor.alive && ctx.match?.state === 'playing' && !ctx.paused },
  }
  let crouchT = 0, slideTime = 0, lastBeat = -1, smoothY = 0, coyote = 0, jumpBuffer = 0, killer = null, deathT = 0
  const slideDir = new THREE.Vector3(), wish = new THREE.Vector3(), roll = { v: 0 }
  const climb = ctx.climb = createClimb(ctx), want = { up: 0, fast: false, drop: false }, push = new THREE.Vector3()
  ctx.nav?.connect?.(climb) // the bots, created later, find their ways up, down and across in the same grid
  const posture = postureOfGame(ctx), sway = { x: 0, y: 0, roll: 0, pitch: 0 } // sway: what the view does with each pull of a crawl
  let queued = null, refused = 0, noRoom = '', ease = 0 // asked for on the way down or up; why it did not go; smooths the eyes over a sudden change
  let falling = false, jumping = false, takeoff = 0, turn = 0, turned = 0, turnTime = 0.5, flip = 0, view = { x: 0, y: 0, z: 0, pitch: 0, roll: 0 }

  events.on('spawn', ({ actor: a }) => {
    if (a !== actor) return
    smoothY = a.position.y; slideTime = crouchT = deathT = 0; killer = null
    jumping = false; p.handsBusy = 0; queued = null; refused = ease = 0; for (const k in sway) sway[k] = 0
    p.ads = 0; p.recoil.pitch = p.recoil.yaw = p.recoil.tp = p.recoil.ty = 0; p.shakeAmount = 0; p.landKick = p.landDip = 0
  })
  events.on('kill', ({ victim, attacker }) => { if (victim === actor) { killer = attacker; deathT = 0; p.handsBusy = 0; input.set('fire', false) } })
  events.on('damage', ({ victim, amount }) => { if (victim === actor) p.shake(clamp(amount / 90, 0.08, 0.5)) })
  events.on('lie', ({ actor: a, phase, from }) => {
    if (a !== actor) return
    if (phase === 'hands') p.landKick = Math.max(p.landKick, 0.07)
    else if (phase === 'belly') { p.landKick = Math.max(p.landKick, from === 'run' ? 0.26 : from === 'fall' ? 0.3 : 0.12); if (from !== 'stand' && from !== 'crouch') p.shake(0.16) }
    else if (phase === 'fell') { ease = actor.eyeHeight - 1.02; crouchT = 1 }
  })
  events.on('explosion', ({ position, radius }) => { const d = position.distanceTo(camera.position); p.shake(clamp(1.3 * (1 - d / (radius * 4.5)), 0, 1.2)) })

  const cables = climb.cables = createZiplines(ctx); let arms = null
  p.update = (dt) => {
    p.lookDX = p.lookDY = 0
    climb.update(dt); move(dt); cables.update(dt)
    if (!arms && ctx.weapons) arms = createClimbArms(ctx)
    arms?.update(dt)
  }
  function move(dt) {
    if (!actor.alive) return ctx.match?.night?.watch?.(dt, camera) || deathCam(dt) // The Long Night: whoever is out follows a friend
    const can = p.canAct && input.active
    const look = actor.alive && input.active && !ctx.paused && ctx.match?.state !== 'menu'
    if (look) {
      const zoom = camera.fov / settings.fov
      const s = 0.0021 * settings.sensitivity * THREE.MathUtils.lerp(1, zoom, p.ads)
      p.lookDX = -input.lookX * s; p.lookDY = -input.lookY * s * (settings.invertY ? -1 : 1)
      if (actor.lying) { // the neck turns easily, the rest of the body has to be dragged after it: heavier the further it goes
        const off = turnTo(actor.prone.yaw, actor.yaw), out = off * p.lookDX > 0 ? clamp((Math.abs(off) - LIE.free * 0.6) / (LIE.most - LIE.free * 0.6), 0, 1) : 0
        p.lookDX = clamp(p.lookDX * (1 - 0.72 * out * actor.lieT), -4.5 * dt, 4.5 * dt)
      }
      actor.yaw += p.lookDX; actor.pitch = clamp(actor.pitch + p.lookDY, THREE.MathUtils.lerp(-1.5, LIE.down, actor.lieT), THREE.MathUtils.lerp(1.5, LIE.up, actor.lieT))
    }
    const mx = can ? (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0) : 0
    const mz = can ? (input.down('back') ? 1 : 0) - (input.down('forward') ? 1 : 0) : 0
    const sin = Math.sin(actor.yaw), cos = Math.cos(actor.yaw)
    wish.set(mx * cos + mz * sin, 0, -mx * sin + mz * cos)
    if (wish.lengthSq() > 1) wish.normalize()
    if (refused > 0) { refused -= dt; ctx.ui?.prompt?.('', noRoom) }
    if (startClimb(can, mz) || actor.climb) return climbing(dt, can, mz)
    if (can && !actor.lying && input.pressed('lie')) { if (posture.down(actor)) { input.set('sprint', false); slideTime = 0; queued = null } else if (actor.grounded) refuse('No room to lie down here') }
    if (actor.lying) return lying(dt, can, mz)

    // stance
    if (can && input.pressed('crouch')) {
      if (actor.sprinting && actor.grounded && slideTime <= 0) {
        slideTime = 0.75; slideDir.copy(actor.velocity).setY(0).normalize(); actor.crouching = true
        events.emit('slide', { actor })
      } else if (actor.crouching) { if (ctx.physics.bodyFits(actor.position, 1.8, 0.35)) actor.crouching = false }
      else actor.crouching = true
    }
    if (can && actor.crouching && slideTime <= 0 && (input.pressed('jump') || (input.down('sprint') && mz < 0)) && ctx.physics.bodyFits(actor.position, 1.8, 0.35)) { actor.crouching = false; if (input.pressed('jump')) jumpBuffer = -1 }
    // running lowers a gun that was left aimed; with a scope, sprint steadies the view instead
    if (can && input.pressed('sprint') && !WEAPONS[actor.weaponId]?.scope) input.dropAim()
    actor.sprinting = can && input.down('sprint') && mz < 0 && !actor.crouching && !p.blockSprint && p.ads < 0.3
    actor.height = actor.crouching ? 1.25 : 1.8
    actor.ads = p.ads > 0.6

    // horizontal speed
    slideTime -= dt
    let target = (actor.sprinting ? SPRINT : actor.crouching ? CROUCH : WALK) * p.moveScale
    if (mz > 0) target *= 0.85
    const v = actor.velocity
    if (slideTime > 0) {
      const s = SLIDE * (0.45 + 0.55 * Math.max(0, slideTime / 0.75))
      v.x = damp(v.x, slideDir.x * s, 12, dt); v.z = damp(v.z, slideDir.z * s, 12, dt)
    } else {
      const go = wish.lengthSq() > 0, k = !actor.grounded ? 2.5 : actor.groundSurface === 'ice' ? (go ? ICE.go : ICE.stop) : go ? 13 : 16
      v.x = damp(v.x, wish.x * target, k, dt); v.z = damp(v.z, wish.z * target, k, dt)
    }
    p.slide = damp(p.slide, slideTime > 0 ? 1 : 0, 14, dt)

    // jump with a little forgiveness on both sides of the ledge
    coyote = actor.grounded ? 0.1 : coyote - dt
    if (actor.grounded) { jumping = false; takeoff = actor.position.y }
    if (can && input.pressed('jump') && jumpBuffer !== -1) jumpBuffer = 0.12
    else jumpBuffer = Math.max(0, jumpBuffer - dt)
    if (jumpBuffer > 0 && coyote > 0 && !actor.crouching) { v.y = JUMP; actor.grounded = false; coyote = jumpBuffer = 0; slideTime = 0; jumping = true; events.emit('jump', { actor }) }

    ctx.physics.moveBody(actor, dt)
    if (actor.landed) landed()

    // footsteps and bob
    p.speed = Math.hypot(v.x, v.z)
    if (actor.grounded && slideTime <= 0) {
      const stride = actor.sprinting ? 2.5 : actor.crouching ? 1.5 : 2
      p.bob += (p.speed * dt / stride) * Math.PI
      const beat = Math.floor(p.bob / Math.PI - 0.75) // the foot lands where the view is lowest, also when the pace changes
      if (beat !== lastBeat) { lastBeat = beat; events.emit('footstep', { actor, surface: actor.groundSurface, sprinting: actor.sprinting, crouching: actor.crouching }) }
    }
    p.bobAmount = damp(p.bobAmount, actor.grounded && slideTime <= 0 ? clamp(p.speed / SPRINT, 0, 1) : 0, 9, dt)
    p.sprintAmount = damp(p.sprintAmount, actor.sprinting && p.speed > 3 ? 1 : 0, 10, dt)

    p.handsBusy = p.handsBusy < 0.02 ? 0 : damp(p.handsBusy, 0, 16, dt)
    aimAndCamera(dt)
  }

  function refuse(why) { noRoom = why; refused = 1.1 }
  /** On the ground: crawling, and getting up again. The rules are in posture.js. */
  function lying(dt, can, mz) {
    const v = actor.velocity, x = actor.position.x, z = actor.position.z, P = actor.prone
    if (can && P.s > 0) { const to = input.pressed('crouch') ? 'crouch' : input.pressed('lie') || input.pressed('jump') || (input.pressed('sprint') && mz < 0 && !input.down('ads')) ? 'stand' : null; if (to) queued = to } // s = 0: that press was the one that began it
    if (actor.pinned) queued = null
    if (queued && !P.busy) { if (!posture.rise(actor, queued)) refuse('No room to get up here'); queued = null }
    actor.sprinting = false; actor.ads = p.ads > 0.6; slideTime = coyote = jumpBuffer = 0; jumping = false; takeoff = actor.position.y
    posture.move(actor, wish.x, wish.z, p.moveScale, dt)
    ctx.physics.moveBody(actor, dt)
    if (actor.landed) landed()
    if (actor.lying) posture.after(actor, dt, x, z)
    crouchT = P.to === 'crouch' || (P.goal && P.from === 'crouch') || actor.crouching ? 1 : 0
    p.speed = Math.hypot(v.x, v.z); p.slide = damp(p.slide, P.busy && P.from === 'run' && P.goal ? 1 : 0, 10, dt)
    p.bobAmount = damp(p.bobAmount, 0, 14, dt); p.sprintAmount = damp(p.sprintAmount, 0, 14, dt)
    // the hands: off the gun and on the ground while the body goes down and while it is pushed up again
    const u = P.s, busy = actor.lying && P.busy && (P.goal ? u > 0.06 && u < 0.80 : u > 0.04 && u < 0.66)
    p.handsBusy = p.handsBusy < 0.02 && !busy ? 0 : damp(p.handsBusy, busy ? 0.85 : 0, busy ? 13 : 16, dt)
    aimAndCamera(dt)
  }
  function landed() {
    p.landKick = Math.max(p.landKick, clamp((actor.landSpeed || 0) / 14, 0.08, 0.6))
    events.emit('land', { actor, speed: actor.landSpeed || 0, surface: actor.groundSurface })
    if (actor.landSpeed > 13) ctx.combat.damage(actor, (actor.landSpeed - 13) * 14, { weaponId: 'fall' })
  }

  /** Is there something to climb where the player is heading? Takes hold of it and returns true. */
  function startClimb(can, mz) {
    if (actor.climb || !can || actor.lying) return false
    const line = climb.lineNear(actor)
    if (line && climb.freeLine(line) && !ctx.match?.night?.near(actor)) { // a friend who is down comes before the zipline: both are on X
      if (input.pressed('interact')) { climb.takeLine(actor, line); face(line.yaw, 0.2, 0.55); return true }
      ctx.ui?.prompt?.('X', 'Zipline')
    }
    // ladders: walk into one. After letting go, the way is free again as soon as the key has been up
    const off = actor.offLadder; if (off && !(wish.lengthSq() && wish.x * off.f.x + wish.z * off.f.z > 0.3 && Math.hypot(actor.position.x - off.line.x, actor.position.z - off.line.z) < 1.6)) actor.offLadder = null
    const at = slideTime <= 0 && climb.ladderAt(actor, wish)
    if (at && at.l !== actor.offLadder) { climb.takeLadder(actor, at.l, at.top); flip = at.top ? mz : 0; if (at.top) face(at.l.yaw, 0.9, 0.75); return true }
    // edges: Space towards one, or hold forward into it during a jump
    if (mz >= 0 || actor.crouching || slideTime > 0) return false
    const press = input.pressed('jump'); if (!press && (actor.grounded || !jumping)) return false
    push.copy(wish).normalize(); if (push.x * -Math.sin(actor.yaw) + push.z * -Math.cos(actor.yaw) < 0.6) return false
    const pace = Math.max(0, actor.velocity.x * push.x + actor.velocity.z * push.z)
    return climb.tryLedge(actor, push, { from: actor.grounded ? actor.position.y : Math.min(takeoff, actor.position.y + 0.9), far: actor.grounded ? 0.82 + pace * 0.09 : 0.56 + pace * 0.05, plain: p.blockSprint || p.ads > 0.3 })
  }
  /** Turns the view towards `yaw` if it points more than `most` radians away from it, in `time` seconds. */
  function face(yaw, most, time) { const a = turnTo(actor.yaw, yaw); turn = Math.abs(a) > most ? a : 0; turned = 0; turnTime = time }
  function climbing(dt, can, mz) {
    const c = actor.climb; if (!can || mz !== flip) flip = 0
    want.up = can ? (flip ? -1 : -mz) : 0; want.fast = can && input.down('sprint')
    want.drop = can && c.t > 0 && (c.kind === 'ladder' ? input.pressed('jump') : c.kind === 'zip' ? input.pressed('jump') || input.pressed('interact') : input.pressed('back'))
    if (turn) { const k = Math.min(1, turned + dt / turnTime), s = (x) => x * x * (3 - 2 * x), da = turn * (s(k) - s(turned)); actor.yaw += da; turned = k; if (k >= 1) turn = 0 }
    climb.step(actor, want, dt)
    if (!actor.climb) { turn = 0; jumping = false; takeoff = actor.position.y; coyote = 0; jumpBuffer = 0; if (c.kind === 'mantle') p.landKick = Math.max(p.landKick, 0.1 + 0.05 * c.h) }
    slideTime = 0; p.ads = damp(p.ads, 0, 14, dt); actor.ads = false; actor.sprinting = false
    p.speed = Math.hypot(actor.velocity.x, actor.velocity.z); p.slide = damp(p.slide, 0, 14, dt)
    p.bobAmount = damp(p.bobAmount, 0, 12, dt); p.sprintAmount = damp(p.sprintAmount, actor.climb?.kind === 'zip' ? actor.climb.v / 11 : 0, 5, dt)
    p.handsBusy = damp(p.handsBusy, !actor.climb ? 0 : actor.climb.kind === 'vault' ? 0.36 : 1, 22, dt) // over a low wall one hand is enough: the gun only dips
    aimAndCamera(dt)
  }

  function aimAndCamera(dt) {
    const v = actor.velocity, sin = Math.sin(actor.yaw), cos = Math.cos(actor.yaw), see = climb.look(actor)
    for (const k in view) view[k] = Math.abs(view[k]) + Math.abs(see[k]) < 1e-5 ? 0 : damp(view[k], see[k], 14, dt)
    // recoil: fast rise, slow settle
    const r = p.recoil
    const upP = r.tp * Math.min(1, dt * 28), upY = r.ty * Math.min(1, dt * 28)
    r.tp -= upP; r.ty -= upY; r.pitch += upP; r.yaw += upY
    const keep = 0.25 // this share of the kick stays in the aim and must be pulled down by hand
    actor.pitch = clamp(actor.pitch + upP * keep, -1.5, 1.5); actor.yaw += upY * keep
    r.pitch -= upP * keep; r.yaw -= upY * keep
    r.pitch = damp(r.pitch, 0, 7, dt); r.yaw = damp(r.yaw, 0, 7, dt)

    // camera
    if (!actor.lying) crouchT = damp(crouchT, actor.crouching ? 1 : 0, 12, dt)
    ease = damp(ease, 0, 9, dt)
    actor.eyeHeight = (actor.lying ? posture.eye(actor) : THREE.MathUtils.lerp(1.64, 1.02, crouchT)) + ease
    if (actor.lying && actor.grounded) smoothY = clamp(smoothY, actor.position.y - 0.26, actor.position.y + 0.26) // this low, a step would swallow the view
    if (Math.abs(smoothY - actor.position.y) > 0.8 || !actor.grounded) smoothY = actor.position.y
    else smoothY = damp(smoothY, actor.position.y, actor.lying ? 11 : 18, dt)
    p.landKick = damp(p.landKick, 0, 7, dt)
    p.landDip = damp(p.landDip, p.landKick, 22, dt)
    const bobK = p.bobAmount * (1 - p.ads * 0.85)
    camera.position.set(actor.position.x, smoothY + actor.eyeHeight - p.landDip * 0.45, actor.position.z)
    camera.position.y += Math.sin(p.bob * 2) * 0.035 * bobK
    const side = Math.cos(p.bob) * 0.025 * bobK
    camera.position.x += cos * side; camera.position.z -= sin * side
    camera.position.x += view.x; camera.position.y += view.y; camera.position.z += view.z
    crawlSway(dt)
    camera.position.x += cos * sway.x; camera.position.z -= sin * sway.x; camera.position.y += sway.y
    if (actor.lieT > 0.3) { const g = ctx.physics.groundAt(camera.position.x, camera.position.z, camera.position.y + 0.25, 0.9); if (g && camera.position.y < g.y + 0.17) camera.position.y = g.y + 0.17 }
    p.shakeAmount = damp(p.shakeAmount, 0, 5, dt)
    const t = ctx.time.now * 34, sh = p.shakeAmount ** 1.5 * 0.05
    const strafe = actor.climb ? 0 : (v.x * cos - v.z * sin) / SPRINT
    roll.v = damp(roll.v, -strafe * 0.018 - p.slide * 0.05, 8, dt)
    camera.rotation.set(
      actor.pitch + r.pitch + Math.sin(t * 1.1) * sh - p.landDip * 0.08 + view.pitch + sway.pitch,
      actor.yaw + r.yaw + Math.sin(t * 1.37 + 2) * sh,
      roll.v + Math.sin(t * 0.9 + 4) * sh + Math.sin(p.bob) * 0.004 * bobK + view.roll + sway.roll, 'YXZ')
    const fov = THREE.MathUtils.lerp(settings.fov + p.sprintAmount * 5 + p.slide * 7, p.adsFov * settings.fov / 62, p.ads)
    setFov(fov)
  }
  /** Crawling moves the view: the head goes out over the elbow that carries, lifts a little for the reach and comes forward with the pull. Going down and getting up it leans over the hand on the ground. */
  function crawlSway(dt) {
    const P = actor.prone, w = actor.lying && !P.busy ? P.go * (1 - p.ads * 0.65) : 0, n = P.phase * Math.PI
    let x = Math.cos(n - 0.5) * 0.034 * w, y = -Math.cos(2 * n - 0.6) * 0.013 * w, r = -Math.cos(n - 0.9) * 0.024 * w, k = Math.sin(2 * n - 0.4) * 0.011 * w
    if (actor.lying && P.busy) {
      const u = P.s, hump = (a, b) => (u > a && u < b ? Math.sin(Math.PI * (u - a) / (b - a)) : 0)
      if (P.goal) { const run = P.from === 'run'; r += hump(0.05, 0.8) * (run ? 0.03 : 0.055); k -= hump(0.02, 0.72) * (run ? 0.13 : 0.24); x -= hump(0.1, 0.8) * 0.05 } else { r -= hump(0.05, 0.75) * 0.045; k -= hump(0.02, 0.62) * 0.10; x += hump(0.1, 0.7) * 0.04 }
    }
    sway.x = damp(sway.x, x, 16, dt); sway.y = damp(sway.y, y, 16, dt); sway.roll = damp(sway.roll, r, 14, dt); sway.pitch = damp(sway.pitch, k, 14, dt)
    if (Math.abs(x) + Math.abs(sway.x) + Math.abs(sway.y) + Math.abs(sway.roll) + Math.abs(sway.pitch) < 1e-5) sway.x = sway.y = sway.roll = sway.pitch = 0
  }
  function setFov(f) { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix() } }

  const q0 = new THREE.Quaternion(), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0), tgt = new THREE.Vector3()
  function deathCam(dt) {
    if (ctx.match?.state === 'menu' || actor.diedAt < 0) return
    const g = ctx.physics.groundAt(camera.position.x, camera.position.z, camera.position.y + 0.1, 20)
    if (deathT === 0) falling = !g || camera.position.y - g.y > 2.7 // shot on a ladder, a zipline or in a long fall: the view falls with the body
    deathT += dt
    if (falling) {
      const x = actor.position.x, y = actor.position.y, z = actor.position.z; ctx.physics.moveBody(actor, dt)
      camera.position.x += actor.position.x - x; camera.position.z += actor.position.z - z; camera.position.y = Math.min(camera.position.y + actor.position.y - y, Math.max(actor.position.y + 0.35, damp(camera.position.y, actor.position.y + 0.35, 3, dt)))
      if (actor.grounded) falling = false
    } else camera.position.y = damp(camera.position.y, (g ? g.y : actor.position.y) + 0.35, 6, dt)
    if (killer && deathT > 0.5) {
      m.lookAt(camera.position, killer.eye(tgt), up); q0.setFromRotationMatrix(m)
      camera.quaternion.slerp(q0, 1 - Math.exp(-5 * dt))
    } else camera.rotateZ(dt * 0.9)
    p.ads = damp(p.ads, 0, 10, dt); setFov(damp(camera.fov, killer && deathT > 0.5 ? 42 : settings.fov, 3, dt))
  }
  return p
}
