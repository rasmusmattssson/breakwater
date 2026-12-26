import * as THREE from 'three'
import { Arm, POSES, handMaterial } from './hands.js'

// The player's own hands and sleeves on edges, rungs and the handle of a zipline. core/climb.js says where they hold in the world;
// here two arms are put exactly there. They live in the world's scene, not in front of it, so an edge hides the fingers behind it.
const V3 = THREE.Vector3, Q = THREE.Quaternion, { damp, clamp, lerp } = THREE.MathUtils
const finger = (a, b, c, s = 0) => [a, b, c, s]
// closed round a bar of about 3.5 cm; hooked over an edge; flat on top of it
const BAR = { fingers: [finger(62, 74, 40, 2), finger(64, 76, 42, 0), finger(66, 76, 42, -1), finger(70, 74, 42, -3)], thumb: [-30, 34, 26, 30, 0] }
const HOOK = { fingers: [finger(26, 30, 14, 3), finger(28, 32, 14, 1), finger(29, 32, 16, -1), finger(30, 34, 16, -4)], thumb: [4, -4, 8, 10, 0] }
const FLAT = { fingers: [finger(2, 8, 6, 6), finger(2, 9, 6, 2), finger(3, 10, 8, -3), finger(4, 12, 10, -9)], thumb: [4, -10, 6, 8, 0] }
const LOOSE = POSES.relaxed
// where the thing they hold lies in the hand's own space (wrist at 0, fingers along -Z, back +Y)
const IN_BAR = new V3(0, -0.032, -0.092), IN_HOOK = new V3(0, -0.026, -0.112), IN_FLAT = new V3(0, -0.02, -0.07)
const UPPER = 0.3, FORE = 0.275

export function createClimbArms(ctx) {
  const { camera, scene, player } = ctx, actor = player.actor, rig = new THREE.Group(); rig.name = 'climbing-arms'; rig.visible = false; scene.add(rig)
  let arms = null, low = 0
  const side = (name, s) => ({ arm: null, s, name, pos: new V3(s * 0.26, -0.62, -0.22), quat: new Q(), on: 0, pose: structuredClone(BAR), from: structuredClone(LOOSE), hold: new V3(), holdQ: new Q(), bar: 1, flat: 0, w: 1 })
  const hands = [side('left', -1), side('right', 1)]
  /** The arms are built once, when the weapons are there: they share the look of the hands on the gun. */
  function build() {
    if (!ctx.weapons) return false
    const mesh = ctx.weapons.buildWeaponMesh?.('pistol', { detail: 'view' }), vol = mesh?.userData.volume; if (!vol) { arms = []; return false }
    const mat = handMaterial({ volume: { ...vol, uGunInv: { value: new THREE.Matrix4().makeTranslation(0, 60, 0) }, uHands: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -9, 0, 0.01)) } } })
    arms = hands.map((h) => { h.arm = new Arm(h.name, mat); rig.add(h.arm.group); return h.arm })
    rig.visible = true; ctx.renderer.compile(rig, camera, scene); rig.visible = false
    return true
  }
  const m = new THREE.Matrix4(), x = new V3(), y = new V3(), z = new V3(), inv = new Q(), sh = new V3(), el = new V3(), a = new V3(), pole = new V3(), t1 = new V3(), rest = new V3(), restQ = new Q(), wrist = new V3(), wq = new Q(), body = new Q(), bodyQ = new Q(), YAW = new V3(0, 1, 0)
  /** Turns "fingers point f, back of the hand faces b" into a rotation. */
  function frame(f, b, out) { z.copy(f).negate().normalize(); x.crossVectors(b, z).normalize(); y.crossVectors(z, x); return out.setFromRotationMatrix(m.makeBasis(x, y, z)) }
  const mix = (out, p, q, k) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) out.fingers[i][j] = lerp(p.fingers[i][j], q.fingers[i][j], k); for (let j = 0; j < 5; j++) out.thumb[j] = lerp(p.thumb[j], q.thumb[j], k); return out }

  // going down on the ground and getting up: the left hand leaves the gun, takes the weight and pushes
  const spot = (s) => ({ on: 0, bar: 0, flat: 1, w: 1, p: new V3(), f: new V3(), b: new V3(0, 1, 0), s }), ground = { yaw: 0, low: 1, grip: { hL: spot(-1), hR: spot(1) }, is: null }
  function onGround() {
    const P = actor.prone; if (!actor.lying || !P.busy) { ground.is = null; return null }
    const g = ground.grip.hL, u = P.s, dive = P.goal && P.from === 'run', key = P.goal + P.from, sin = Math.sin(actor.yaw), cos = Math.cos(actor.yaw), ss = THREE.MathUtils.smoothstep
    if (ground.is !== key || dive || u < 0.12) { // where it goes; from then on it stays there, whatever the body does
      const f = P.goal ? (dive ? 0.5 : 0.55) : 0.34, x = actor.position.x - sin * f - cos * 0.23, z = actor.position.z - cos * f + sin * 0.23, h = ctx.physics.groundAt(x, z, actor.position.y + 0.5, 0.9)
      ground.is = key; g.p.set(x, (h ? h.y : actor.position.y) + 0.012, z); g.f.set(-sin * 0.95 - cos * 0.3, 0.03, -cos * 0.95 + sin * 0.3).normalize(); if (h) g.b.copy(h.normal)
    }
    g.on = P.goal ? ss(u, 0.1, 0.36) * (1 - ss(u, 0.74, 0.94)) : ss(u, 0.0, 0.16) * (1 - ss(u, 0.48, 0.7)); ground.yaw = actor.yaw; return ground
  }

  function update(dt) {
    const c = actor.alive ? actor.climb || onGround() : null
    if (!arms && !build()) return
    if (!arms.length) return
    if (!c && !hands.some((h) => h.on > 0.01)) { rig.visible = false; return }
    rig.visible = ctx.viewScene.visible || !!c
    rig.position.copy(camera.position); rig.quaternion.copy(camera.quaternion); inv.copy(camera.quaternion).invert()
    body.identity().slerp(bodyQ.setFromAxisAngle(YAW, c ? c.yaw : actor.yaw).premultiply(inv), 0.25) // the shoulders follow the look most of the way, or the open end of a sleeve would show
    if (c) low = c.low || 0 // over a low crate the whole body leans in, and the shoulders with it
    for (const h of hands) {
      const g = c && (h.s < 0 ? c.grip.hL : c.grip.hR)
      if (g && g.on > 0.001) { h.on = g.on; h.bar = g.bar; h.flat = g.flat; h.w = g.w; frame(g.f, g.b, h.holdQ); const at = a.copy(g.bar ? IN_BAR : IN_HOOK); if (!g.bar) at.lerp(IN_FLAT, g.flat); h.hold.copy(g.p).sub(at.applyQuaternion(h.holdQ)).sub(camera.position).applyQuaternion(inv); h.holdQ.premultiply(inv) } else h.on = g ? 0 : damp(h.on, 0, 13, dt)
      // hanging free, an arm is just below the picture
      rest.set(h.s * 0.25, -0.58, -0.2); restQ.setFromEuler(new THREE.Euler(0.5, h.s * 0.15, h.s * -0.5))
      const k = h.on * (1 - THREE.MathUtils.smoothstep(h.hold.length(), 0.8 + 0.2 * low, 1.05 + 0.2 * low)); wrist.copy(rest).lerp(h.hold, k); wrist.z -= Math.sin(Math.PI * k) * 0.05; wq.copy(restQ).slerp(h.holdQ, k)
      sh.set(h.s * 0.2, -0.24, 0.06).applyQuaternion(body) // the shoulder, seen from the eye
      // the elbow: hanging down and a little out, further out when the hand is flat on the edge
      const d = t1.subVectors(wrist, sh), short = d.length() - (UPPER + FORE - 0.03); if (low && short > 0) { sh.addScaledVector(d, Math.min(short, 0.3 * low) / d.length()); d.subVectors(wrist, sh) }
      const len = Math.min(d.length(), UPPER + FORE - 0.004); d.normalize()
      const along = (UPPER * UPPER - FORE * FORE + len * len) / (2 * len), off = Math.sqrt(Math.max(0, UPPER * UPPER - along * along))
      pole.set(h.s * (0.45 + 0.5 * h.flat * (1 - h.bar)), -1, 0.25).applyQuaternion(body); pole.addScaledVector(d, -pole.dot(d)).normalize()
      el.copy(sh).addScaledVector(d, along).addScaledVector(pole, off)
      const hold = h.bar ? BAR : mix(h.from, HOOK, FLAT, h.flat); mix(h.pose, LOOSE, hold, clamp(k * 1.2 - 0.2, 0, 1) * (h.bar ? clamp((h.w - 0.62) / 0.3, 0.25, 1) : 1))
      h.arm.setPose(h.pose, h.pose, 0); h.arm.place(wrist, wq, el)
      h.arm.group.visible = k > 0.01
    }
  }
  return { update, rig, get arms() { return arms } }
}
