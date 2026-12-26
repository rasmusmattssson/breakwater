import { shot, tail, far } from './guns.js'
import { snowRun } from './snow.js'
import { WEAPONS } from '../shared/weaponData.js'

// The nutcracker: a tonne of old wood on two legs, wound up with a key. You hear it before you see it: the ground thuds, loose parts rattle after
// the thud, and between the steps the clockwork ticks. Its gun has to wind up, and says so. A hit on the key rings like a bell: that is the hint.
export const WIND = 0.9                                                                   // seconds the wind-up lasts in the recording; it is played faster or slower to fit weaponData's `spin`
const GUN = { len: 0.4, push: [0.00034, 1], snap: [2050, 0.0082, 0.8], hiss: [5600, 0.015, 0.26], grit: [1250, 0.046, 0.52], mid: [470, 0.032, 1, 0.55], low: [178, 0.05, 1, 0.6], thump: [142, 46, 0.019, 1, 0.052], mix: [0.45, 1.05], punch: 1.2, drive: 2.9, mech: [[0.022, 0.34, 980], [0.045, 0.24, 1500]], tail: { s: 1.5, t60: 1.3, bright: 2500 }, far: [860, 0.75, 1.7] }

/** A block of dry wood that is struck: short, low, with a hollow note. size 1 = a shoe, 3 = the whole body. */
function block(d, k, x, t, f, g, tau = 0.03) {
  const { R } = d, j = () => R(0.94, 1.06)
  d.modes(x, t, [[f * j(), 0.8, tau], [f * 2.63 * j(), 0.42, tau * 0.55], [f * 4.9 * j(), 0.24, tau * 0.32], [f * 7.7 * j(), 0.12, tau * 0.2]], g)
  k.burst(x, t, { f: [['bp', f * 5.5, 0.6]], a: 0.0003, tau: 0.004, g: g * 0.5 })
}
/** Old wood that gives a little under load: it sticks and slips, a row of tiny cracks whose pitch wanders. */
function creak(d, k, x, t, s, f0, f1, g) {
  const { R } = d; let u = 0; while (u < s) { const q = u / s, f = f0 + (f1 - f0) * q + R(-20, 20), e = Math.sin(Math.PI * Math.min(1, q * 1.05)); d.modes(x, t + u, [[f, 0.5, 0.006], [f * 2.1, 0.4, 0.004], [f * 3.4, 0.2, 0.003]], g * e * R(0.6, 1)); u += R(0.007, 0.013) * (1.3 - q * 0.5) }
}
const tick = (d, k, x, t, g, f = 3100) => k.clack(x, t, f, g, { tau: 0.004, body: 0.2 })
/** The spring that is let go: a buzzing note that falls and shakes. */
function spring(d, x, t, s, f0, g) { const w = d.tone(s, (u) => f0 * Math.exp(-u * 1.7) * (1 + 0.05 * Math.sin(u * 95) * Math.exp(-u * 2)), [1, 0.5, 0.42, 0.25, 0.2, 0.12]); d.mix(x, d.shape(w, [[0, 0], [0.004, 1], [s * 0.35, 0.45], [s, 0]]), t, g) }

function step(d, k, soft) {
  const { R } = d, x = d.buf(0.62)
  d.drop(x, 0.001, R(112, 126), 48, 0.024, soft ? 0.6 : 0.62, 0.0016, 0.05, 0.005); k.burst(x, 0.001, { f: [['bp', 310, 0.5]], a: 0.0008, tau: 0.03, g: soft ? 0.7 : 0.95 })   // the ground
  block(d, k, x, 0.0005, R(205, 238), soft ? 0.8 : 1.1, 0.034); if (soft) d.mix(x, snowRun(d, k), 0.0, 0.75); else k.clack(x, 0.003, R(880, 1020), 0.45, { tau: 0.012, body: 0.6 })  // the sole, with its iron
  for (let i = 0; i < 5; i++) block(d, k, x, 0.028 + i * R(0.02, 0.034), R(480, 1080), R(0.2, 0.42) * (1 - i * 0.12), 0.013)                                     // all the joints close, one after the other
  for (let i = 0; i < 3; i++) d.modes(x, 0.05 + i * R(0.018, 0.03), [[R(3300, 4700), 0.12, 0.016], [R(6100, 7600), 0.07, 0.01]], R(0.6, 1.3))              // epaulettes and buttons
  for (let i = 0; i < 4; i++) tick(d, k, x, 0.2 + i * 0.09, 0.12)                                                                                         // the clockwork
  d.norm(x, 1); d.drive(x, 1.4); return d.fade(x, 0.0003, 0.16)
}
const join = (d, k) => { const x = d.buf(0.6); creak(d, k, x, 0, d.R(0.24, 0.42), d.R(330, 520), d.R(560, 860), 0.8); return d.fade(x, 0.002, 0.1) }
/** The teeth: two rows of hard wood. */
const teeth = (d, k) => { const x = d.buf(0.22), { R } = d; block(d, k, x, 0.0005, R(690, 830), 1, 0.014); block(d, k, x, 0.0022, R(1150, 1350), 0.7, 0.009); d.drop(x, 0.0005, 260, 150, 0.008, 0.5, 0.0006, 0.016); return d.fade(x, 0.0002, 0.05) }
/** The barrels get up to speed: a ratchet that turns into a growl. */
function windUp(d, k) {
  const { R } = d, s = WIND + 0.12, x = d.buf(s), sp = (t) => 0.06 + 0.94 * Math.min(1, t / WIND) ** 1.5; let t = 0.004; k.clack(x, 0.001, 620, 0.7, { tau: 0.016, body: 0.8 })
  while (t < WIND) { const v = sp(t); k.clack(x, t, 760 + 900 * v + R(-40, 40), 0.3 + 0.3 * v, { tau: 0.007, body: 0.6 }); t += 1 / (11 + 62 * v) }
  const env = [[0, 0], [WIND * 0.4, 0.25], [WIND, 1], [s, 0.9]]; for (const [m, g] of [[1, 0.42], [2.01, 0.2], [6.02, 0.1]]) d.mix(x, d.shape(d.saw(s, (u) => (26 + 78 * sp(u)) * m, 0.2), env), 0, g)
  k.swish(x, 0, env, { g: 0.3, sweep: ['bp', (u) => 380 + 1300 * sp(u), 0.9], pink: true }); d.eq(x, 'lp', 5200); return d.fade(x, 0.001, 0.1)
}
/** At full speed; it runs round without a seam. */
function whirl(d, k) {
  const { R } = d, s = 1.3, x = d.buf(s); for (const [m, g] of [[1, 0.42], [2.01, 0.2], [6.02, 0.1]]) d.mix(x, d.saw(s, 104 * m, 0.2), 0, g); for (let t = 0; t < s - 0.02; t += 1 / 73) k.clack(x, t, 1660 + R(-60, 60), 0.55, { tau: 0.007, body: 0.6 })
  k.swish(x, 0, [[0, 1], [s, 1]], { f: [['bp', 1650, 0.9]], g: 0.3, pink: true }); d.eq(x, 'lp', 5200); return d.loop(x, 0.1)
}
function runDown(d, k) {
  const { R } = d, s = 1.5, x = d.buf(s), sp = (t) => (1 - t / s) ** 2; let t = 0.004; while (t < s - 0.1) { const v = sp(t); k.clack(x, t, 700 + 960 * v + R(-40, 40), 0.22 + 0.33 * v, { tau: 0.007 + 0.005 * (1 - v), body: 0.6 }); t += 1 / (7 + 66 * v) }
  const env = [[0, 1], [s * 0.5, 0.3], [s, 0]]; for (const [m, g] of [[1, 0.42], [2.01, 0.2], [6.02, 0.1]]) d.mix(x, d.shape(d.saw(s, (u) => (20 + 84 * sp(u)) * m, 0.2), env), 0, g); d.eq(x, 'lp', 4800); return d.fade(x, 0.004, 0.2)
}
/** Too hot: the water in the wood boils off. Its long pause, heard from cover. */
function steam(d, k) { const x = d.buf(2.6); k.clack(x, 0.002, 1100, 0.8, { tau: 0.02, body: 0.8 }); k.swish(x, 0.01, [[0, 0], [0.05, 1], [0.7, 0.55], [2.5, 0]], { g: 0.9, sweep: ['bp', (t) => 5200 - 900 * t, 0.5] }); d.mix(x, d.shape(d.tone(1.5, (t) => 2300 - 500 * t + 40 * Math.sin(t * 60), [1, 0.2]), [[0, 0], [0.1, 1], [0.8, 0.4], [1.5, 0]]), 0.03, 0.09); for (let i = 0; i < 9; i++) tick(d, k, x, 0.5 + i * 0.19 + d.R(0, 0.06), 0.2 - i * 0.015, 2300); return d.fade(x, 0.002, 0.5) }
/** Refilled: nuts pour into the hopper. */
function pour(d, k) { const x = d.buf(1), { R } = d; for (let i = 0; i < 34; i++) { const u = i / 34; block(d, k, x, 0.02 + u * 0.62 + R(0, 0.04), R(900, 1700), R(0.2, 0.7) * (1 - u * 0.4), 0.007); if (i % 5 === 0) d.modes(x, 0.02 + u * 0.62, [[R(2100, 2600), 0.2, 0.04], [R(4100, 4800), 0.1, 0.02]], 0.6) } k.clack(x, 0.78, 900, 0.9, { tau: 0.014, body: 0.8 }); return d.fade(x, 0.001, 0.1) }
/** A bullet in thick, dry wood. */
function chop(d, k) { const { R } = d, x = d.buf(0.34); block(d, k, x, 0.0004, R(270, 350), 0.9, 0.022); k.burst(x, 0.0004, { f: [['bp', R(1500, 2100), 0.5]], a: 0.0002, tau: 0.012, g: 0.9 }); d.drop(x, 0.0006, 190, 88, 0.011, 0.6, 0.0008, 0.022); k.grains(x, 0.012, 0.14, 12, { f: [1600, 5200], tau: [0.0006, 0.002], g: 0.42 }); return d.fade(d.drive(d.norm(x, 1), 1.3), 0.0002, 0.08) }
/** The key: brass that rings on, and the spring behind it. */
function key(d, k) { const { R } = d, x = d.buf(1.1), f = R(1240, 1300); d.modes(x, 0.0004, [[f, 0.7, 0.21], [f * 2.76, 0.5, 0.13], [f * 5.4, 0.3, 0.06], [f * 1.51, 0.25, 0.16]], 1); k.clack(x, 0.0004, 2600, 0.8, { tau: 0.005 }); spring(d, x, 0.004, 0.5, 210, 0.26); return d.fade(x, 0.0002, 0.3) }
/** Something breaks off. */
function snap(d, k) { const { R } = d, x = d.buf(0.7); for (const [t, g] of [[0.0005, 1], [0.021, 0.5], [0.05, 0.7]]) { k.burst(x, t + R(0, 0.006), { f: [['bp', R(1300, 2300), 0.45]], a: 0.0001, tau: 0.009, g }); block(d, k, x, t, R(380, 620), g * 0.6, 0.014) } creak(d, k, x, 0.07, 0.16, 900, 420, 0.4); k.grains(x, 0.06, 0.4, 18, { f: [1500, 5200], tau: [0.0008, 0.003], g: 0.3 }); return d.fade(x, 0.0001, 0.15) }
/** A loose part meets the ground. */
function clatter(d, k, v, big) { const { R } = d, x = d.buf(big ? 0.4 : 0.22), f = big ? R(150, 230) : R(420, 760); block(d, k, x, 0.0005, f, 1, big ? 0.04 : 0.018); d.drop(x, 0.0005, f * 0.8, f * 0.4, 0.012, big ? 0.9 : 0.35, 0.0008, big ? 0.05 : 0.02); block(d, k, x, R(0.04, 0.06), f * 1.3, 0.35, 0.014); if (v % 2) d.modes(x, 0.001, [[R(2900, 3700), 0.2, 0.05], [R(5600, 6900), 0.12, 0.03]], 0.7); return d.fade(x, 0.0002, 0.06) }
/** The end begins: the ratchet slips, the spring runs out, the jaw chatters. Then the pieces. */
function letGo(d, k) {
  const { R } = d, x = d.buf(1.5); k.clack(x, 0.001, 1400, 1, { tau: 0.012, body: 0.9 }); spring(d, x, 0.004, 1.2, 330, 0.55); let t = 0.02; while (t < 0.64) { tick(d, k, x, t, 0.4, 2300 + 900 * t); t += 0.012 + t * 0.02 }
  for (let i = 0; i < 9; i++) block(d, k, x, 0.05 + i * 0.066, R(680, 880), 0.45, 0.012); creak(d, k, x, 0.3, 0.36, 300, 620, 0.6); return d.fade(x, 0.0003, 0.4)
}
/** The body comes down and bursts. */
function crash(d, k) {
  const { R } = d, x = d.buf(1.9); d.drop(x, 0.001, 104, 40, 0.035, 0.75, 0.0018, 0.09, 0.01); k.burst(x, 0.001, { f: [['bp', 420, 0.4]], a: 0.0008, tau: 0.06, g: 1 }); block(d, k, x, 0.001, 168, 1, 0.06)
  for (let i = 0; i < 30; i++) { const u = Math.pow(d.rng(), 1.5), t = 0.012 + u * 1.25; block(d, k, x, t, R(210, 1000), R(0.2, 0.75) * (1 - u * 0.7), R(0.01, 0.03)) } for (let i = 0; i < 10; i++) d.modes(x, 0.05 + R(0, 1), [[R(2400, 3900), 0.2, 0.07], [R(5200, 7200), 0.12, 0.04]], R(0.2, 0.6))
  spring(d, x, 0.1, 1.1, 150, 0.3); k.grains(x, 0.02, 1.3, 60, { f: [1200, 5600], tau: [0.0008, 0.0035], g: 0.4 }); d.norm(x, 1); d.drive(x, 1.6); return d.fade(x, 0.0003, 0.4)
}
/** Both teams hear that they are on their way: a drum of the toy box, played by something that weighs a tonne. */
function come(d, k) {
  const { R } = d, s = 2.5, x = d.buf(s), hit = (t, g) => { k.burst(x, t, { f: [['bp', 1900, 0.5]], a: 0.0003, tau: 0.03, g: 0.95 * g }); d.drop(x, t, 240, 165, 0.012, 0.6 * g, 0.0006, 0.034) }
  for (let t = 0; t < 0.92; t += 0.052) hit(t + R(0, 0.004), 0.18 + 0.5 * (t / 0.92) ** 1.6); hit(0.98, 1)                                                    // the roll
  for (const [t, g] of [[0.98, 1], [1.48, 0.8], [1.98, 0.95]]) { d.drop(x, t, 108, 48, 0.03, g * 0.6, 0.0016, 0.09, 0.01); block(d, k, x, t, 205, 0.85 * g, 0.045) } for (const t of [1.23, 1.355, 1.73, 1.855]) hit(t, 0.42)
  d.norm(x, 1); d.drive(x, 1.4); return k.port(x, s + 0.9, { t60: 1.7, bright: 2300, wash: 0.55, slap: 0.5, size: 2 }).map((c) => d.fade(c, 0.001, 0.7))
}

/** The sounds in the library; `add` is its own. */
export function addNutcracker(add) {
  const late = { late: true }, low = { rate: 32000, late: true }
  add('gun.crank', -8.5, 4, (d, k) => shot(d, k, GUN), late); add('gun.crank.tail', -18, 1, (d, k) => tail(d, k, GUN), low); add('gun.crank.far', -15.5, 2, (d, k) => far(d, k, GUN), { rate: 24000, late: true })
  add('nut.step', -14, 4, (d, k) => step(d, k, false), low); add('nut.step.snow', -14.5, 4, (d, k) => step(d, k, true), low); add('nut.creak', -27, 4, join, low); add('nut.teeth', -21, 3, teeth, late)
  add('nut.up', -15, 1, windUp, low); add('nut.whirl', -17, 1, whirl, { ...low, loop: true }); add('nut.down', -17, 1, runDown, low); add('nut.steam', -18, 1, steam, late); add('nut.pour', -21, 1, pour, late)
  add('nut.hit', -17.5, 4, chop, late); add('nut.key', -15.5, 2, key, late); add('nut.snap', -14.5, 3, snap, late); add('nut.clatter', -21, 4, (d, k, v = 0) => clatter(d, k, v, false), low); add('nut.clatter.big', -17, 3, (d, k, v = 0) => clatter(d, k, v, true), low)
  add('nut.letgo', -13, 1, letGo, late); add('nut.crash', -9.5, 2, crash, low); add('nut.come', -16, 1, come, low)
}

/** Puts the sounds to what happens. Called once by events.js, which lends its tools; update moves the sound of the barrels along with them. */
export function wireNutcracker(ctx, on, { desk, shift, at, ear, air, wall, SOUND }) {
  const p = new ctx.THREE.Vector3(), turning = new Map(), me = () => ctx.player?.actor, foeOf = (a) => a.team !== me()?.team, snowy = (v) => (ctx.world?.snowAt?.(v) ?? 0) > 0.4
  /** One sound at a place. */
  function say(name, v, { ref = 4, roll = 1, prio = 4, gain = 1, pitch = 0.05, send = 0.3, near = 10, high = 1300, loss = 0.7, delay = 0, rate = 1 } = {}) {
    const M = desk(), d = p.copy(v).distanceTo(ear), o = at(shift(M.order(name, d < near ? 'near' : 'wide', prio), pitch), p); o.ref = ref; o.roll = roll; o.gain *= gain; o.rate *= rate; o.send = send; o.lp = air(d); o.delay = d / SOUND + delay; wall(o, p, high, loss); return M.play()
  }
  on('footstep', ({ actor, heavy }) => {
    if (!heavy) return; p.copy(actor.position); p.y += 0.3; const d = p.distanceTo(ear), foe = foeOf(actor); if (d > 60) return
    say(snowy(actor.position) ? 'nut.step.snow' : 'nut.step', p, { ref: 7, roll: 0.95, prio: foe ? 6 : 3, gain: foe ? 1 : 0.5, high: 900, loss: 0.85 }) // low sound comes through walls
    if (d < 16 && Math.random() < 0.6) say('nut.creak', p.copy(actor.position).setY(actor.position.y + 1), { ref: 2.6, prio: 1.5, gain: foe ? 1 : 0.6, delay: 0.16, pitch: 0.12 })
  })
  on('crank:spin', ({ actor, on: go }) => {
    const old = turning.get(actor); if (go === !!old?.go) return
    p.copy(actor.position); p.y += 1.05; if (p.distanceTo(ear) > 75) { if (old) stop(actor, old); return }
    if (go) { if (old) stop(actor, old); const spin = WEAPONS.crank.spin, v = say('nut.up', p, { ref: 6, roll: 0.9, prio: 7, pitch: 0.01, rate: WIND / spin, loss: 0.75, high: 1600 }); turning.set(actor, { go: true, v, src: v?.src, from: ctx.time.now, full: ctx.time.now + spin - 0.04, loop: null }) } else { stop(actor, old); say('nut.down', p, { ref: 5, prio: 4, pitch: 0.02 }) }
  })
  const stop = (a, o) => { turning.delete(a); if (o.loop) { o.loop.stop(0.12); o.loop = null } else if (o.v && o.v.src === o.src) { const g = o.v.gain.gain, t = o.v.gain.context.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.03) } }
  on('reload', ({ actor, weaponId, phase }) => { if (weaponId !== 'crank') return; actor.eye(p); p.y -= 0.9; if (phase === 'start') say('nut.steam', p, { ref: 5, prio: 5, pitch: 0.02 }); else if (phase === 'end') say('nut.pour', p, { ref: 3, prio: 3 }) })
  on('damage', ({ victim, attacker, point, part, weaponId, killed }) => {
    if (victim.kind !== 'nutcracker' || weaponId === 'fall' || point.distanceTo(ear) > 60) return; const mine = attacker?.isPlayer
    if (part === 'key') say('nut.key', point, { ref: mine ? 9 : 4, prio: mine ? 7 : 3, pitch: 0.03, near: mine ? 40 : 8 }); else if (mine || point.distanceTo(ear) < 30) say('nut.hit', point, { ref: mine ? 6 : 2.8, prio: mine ? 4.5 : 2, pitch: 0.08, gain: mine ? 1 : 0.75, near: mine ? 24 : 6 })
    if (killed) { const o = turning.get(victim); if (o) stop(victim, o) }
  })
  on('nutcracker:part', ({ actor }) => { actor.eye(p); say('nut.snap', p, { ref: 7, prio: 5 }) })
  on('nutcracker:clack', ({ actor, k }) => { if (!actor.alive) return; actor.eye(p); if (p.distanceTo(ear) < 32) say('nut.teeth', p, { ref: 3.4, prio: 2 + k, gain: 0.45 + 0.55 * k, pitch: 0.04 }) })
  on('nutcracker:clatter', ({ position, k, size }) => { if (k > 0.12) say(size > 0.32 ? 'nut.clatter.big' : 'nut.clatter', position, { ref: 4, prio: 2 + k, gain: Math.min(1, 0.25 + k), pitch: 0.14 }) })
  on('nutcracker:fall', ({ position, blast }) => { if (!blast) say('nut.letgo', p.copy(position).setY(position.y + 1.2), { ref: 7, prio: 6, pitch: 0.02 }) })
  on('nutcracker:burst', ({ position }) => say('nut.crash', position, { ref: 9, roll: 0.9, prio: 7 }))
  on('nutcracker:come', () => { const M = desk(); M.order('nut.come', 'ui', 7).delay = 0.1; M.play() })
  return {
    update() {
      const now = ctx.time.now
      for (const [a, o] of turning) {
        if (!a.alive || a.kind !== 'nutcracker' || o.from > now || ctx.match?.state !== 'playing') { stop(a, o); continue } // dead, or a new match
        if (!o.loop && now >= o.full) { o.loop = desk().loop('nut.whirl', desk().dull, { place: true, ref: 6, roll: 0.95 }); o.loop?.level(foeOf(a) ? 0.85 : 0.5, 0.05); o.v = null }
        const pan = o.loop?.pan || (o.v?.src === o.src ? o.v?.pan : null); if (pan) { pan.positionX.value = a.position.x; pan.positionY.value = a.position.y + 1.05; pan.positionZ.value = a.position.z }
      }
    },
  }
}
