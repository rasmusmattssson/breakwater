import { createChimes } from './chimes.js'
import { snowDrop } from './snow.js'

// The blizzard, and the present that comes down on a parachute. What it does: match/storm.js and match/drops.js.
const slow = (d, s, n, lo, hi) => { const p = Array.from({ length: n }, () => d.rng()); return (t) => { const u = (((t / s) % 1) + 1) % 1 * n, i = Math.floor(u), f = u - i, w = f * f * (3 - 2 * f); return lo + (hi - lo) * (p[i % n] + (p[(i + 1) % n] - p[i % n]) * w) } }

// ---- the storm ----
/** Out in it: a wall of air, the driven snow hissing on everything, and two voices of the wind that rise and fall against each other around cables and masts. */
export function howl(d) {
  const s = 18, c = 2.5, out = [], gust = slow(d, s, 8, 0.25, 1), v1 = slow(d, s, 7, 300, 560), v2 = slow(d, s, 10, 620, 1250), call = slow(d, s, 5, 0, 1)
  for (let ch = 0; ch < 2; ch++) {
    const f = slow(d, s, 9, 240, 620), push = slow(d, s, 11, 0.5, 1), side = (t) => (ch ? 1 - 0.3 * call(t) : 0.7 + 0.3 * call(t))
    const body = d.sweepFilter(d.pink(s + c), 'bp', (t) => f(t) * (0.7 + 0.7 * gust(t)), 0.5), low = d.eq(d.eq(d.pink(s + c), 'lp', 95), 'hp', 26)
    const a = d.sweepFilter(d.noise(s + c), 'bp', (t) => v1(t) * (0.8 + 0.45 * gust(t)) * (ch ? 1.006 : 1), 22), b = d.sweepFilter(d.noise(s + c), 'bp', (t) => v2(t) * (0.8 + 0.4 * gust(t)) * (ch ? 0.995 : 1), 30)
    const hiss = d.eq(d.eq(d.noise(s + c), 'hp', 3000, 0.5), 'lp', 8200, 0.6), grit = d.buf(s + c)
    for (let i = 0; i < 900; i++) { const t = d.R(0, s + c - 0.01), g = d.R(0.05, 0.5) * gust(t) ** 2, at = Math.round(t * d.sr), n = Math.round(d.R(0.0006, 0.002) * d.sr); for (let k = 0; k < n; k++) grit[at + k] += (d.rng() * 2 - 1) * g * (1 - k / n) }
    for (const y of [body, low, a, b, hiss]) d.norm(y, 1); d.eq(grit, 'hp', 2200)
    const x = d.buf(s + c); for (let i = 0; i < x.length; i++) { const t = i / d.sr, q = gust(t); x[i] = body[i] * (0.35 + 0.65 * q) * push(t) * 0.85 + low[i] * (0.3 + 0.35 * q) + side(t) * (a[i] * 0.34 * q ** 1.6 + b[i] * 0.2 * q ** 2.6) + hiss[i] * 0.11 * (0.35 + 0.65 * q) + grit[i] * 0.22 }
    out.push(d.loop(x, c))
  }
  return out
}
/** The same storm from inside: walls that boom, a door that whistles through its crack. */
export function shelter(d, k) {
  const s = 14, c = 2, out = [], gust = slow(d, s, 7, 0.2, 1), w = slow(d, s, 6, 520, 900)
  for (let ch = 0; ch < 2; ch++) {
    const low = d.eq(d.eq(d.pink(s + c), 'lp', 210), 'hp', 34), crack = d.sweepFilter(d.noise(s + c), 'bp', (t) => w(t) * (0.85 + 0.35 * gust(t)) * (ch ? 1.005 : 1), 26), x = d.buf(s + c); d.norm(low, 1); d.norm(crack, 1)
    for (let i = 0; i < x.length; i++) { const t = i / d.sr, q = gust(t); x[i] = low[i] * (0.3 + 0.7 * q) + crack[i] * 0.2 * q ** 3 }
    for (let i = 0; i < 9; i++) { const t = d.R(0, s), g = d.R(0.05, 0.2); d.drop(x, t, d.R(70, 110), d.R(44, 60), 0.03, g, 0.004, 0.12); for (let j = 0; j < 3; j++) k.burst(x, t + d.R(0, 0.2), { f: [['bp', d.R(300, 900), 1]], tau: 0.01, g: g * 0.5 }) } // sheet iron answers
    out.push(d.loop(x, c))
  }
  return out
}
/** It comes over the water: a roar that grows out of nothing for ten seconds. */
export function front(d) {
  const s = 12, out = [], w = (t) => 180 + 520 * (t / s) ** 2
  for (let ch = 0; ch < 2; ch++) {
    const a = d.sweepFilter(d.pink(s), 'lp', (t) => 120 + 900 * (t / s) ** 2.2, 0.6), b = d.sweepFilter(d.noise(s), 'bp', (t) => w(t) * (ch ? 1.01 : 1) * (1 + 0.12 * Math.sin(t * 1.3)), 16); d.norm(a, 1); d.norm(b, 1)
    const x = d.buf(s); for (let i = 0; i < x.length; i++) { const t = i / d.sr; x[i] = a[i] + b[i] * 0.3 } out.push(d.fade(d.shape(x, [[0, 0], [3, 0.12], [8, 0.6], [10, 1], [s, 0]]), 0.02, 0.6))
  }
  return out
}
/** One gust that goes past. */
export function gust(d, k, v) {
  const { R } = d, s = R(2.4, 3.8), x = d.buf(s), p = R(0.35, 0.5), f = R(320, 520) * (v % 2 ? 1.4 : 1)
  k.swish(x, 0, [[0, 0], [s * p, 1], [s * 0.72, 0.4], [s, 0]], { pink: true, g: 0.9, sweep: ['bp', (t) => f * (0.6 + 1.5 * Math.exp(-(((t / s - p) / 0.2) ** 2))), 0.6] }); k.swish(x, 0, [[0, 0], [s * p, 1], [s * 0.6, 0.2], [s, 0]], { g: 0.3, sweep: ['bp', (t) => f * 2.1 * (0.75 + 0.6 * Math.exp(-(((t / s - p) / 0.22) ** 2))), 24] })
  k.swish(x, 0, [[0, 0], [s * p, 1], [s, 0]], { f: [['hp', 3600]], g: 0.16 }); return d.fade(x, 0.02, 0.4)
}

// ---- the present ----
/** Heard by everybody: high up something lets go, falls, and its bells come with it. */
export function sky(d, k) {
  const c = createChimes(d, k), s = 3.6, x = d.buf(s); k.swish(x, 0, [[0, 0], [0.5, 0.35], [2.2, 1], [3.2, 0]], { g: 0.5, pink: true, sweep: ['bp', (t) => 1500 - 330 * t, 0.7] })
  for (let i = 0; i < 9; i++) c.shake(x, 0.15 + i * 0.27, 0.16 + 0.07 * i * (i < 7 ? 1 : 0.4), { n: 7, spread: 0.05 })
  for (const [t, f, g] of [[0.1, 1318.5, 0.3], [0.42, 1568, 0.32], [0.74, 2093, 0.4], [1.3, 1568, 0.2]]) c.glass(x, t, f, g, 0.5)
  const [l, r] = d.space(x, { t60: 2.4, size: 3, damp: 2600, tail: 1.2, lowcut: 160 }), o = [d.buf(s + 1.2), d.buf(s + 1.2)]; for (const y of o) d.mix(y, x, 0, 0.75); d.mix(o[0], l, 0, 0.5); d.mix(o[1], r, 0, 0.5); return o.map((y) => d.fade(y, 0.01, 0.8))
}
/** The silk rattles out of its pack, then the air slams into it. */
export function chute(d, k) {
  const { R } = d, x = d.buf(2.4), at = 0.26; k.swish(x, 0, [[0, 0], [0.03, 1], [0.24, 0.8], [0.27, 0]], { f: [['bp', 2100, 0.5]], g: 0.75 }); for (let i = 0; i < 0.27 * d.sr; i++) x[i] *= 0.45 + 0.55 * Math.abs(Math.sin(i / d.sr * 6.283 * 17))
  d.drop(x, at, 120, 34, 0.06, 1.2, 0.003, 0.2, 0.02, 1.5); k.burst(x, at, { f: [['lp', 900, 0.6]], a: 0.002, tau: 0.09, g: 1.1 }); k.burst(x, at, { f: [['bp', 1900, 0.5]], a: 0.0008, tau: 0.03, g: 0.8 })
  const fl = d.eq(d.noise(1.6), 'bp', 900, 0.6); d.norm(fl, 1); for (let i = 0; i < fl.length; i++) { const t = i / d.sr; fl[i] *= Math.exp(-t / 0.4) * (0.4 + 0.6 * Math.abs(Math.sin(t * 6.283 * (9 - 2 * t)))) } d.mix(x, fl, at + 0.03, 0.5)
  for (let i = 0; i < 5; i++) k.clack(x, at + 0.05 + R(0, 0.25), R(700, 1500), R(0.05, 0.2), { tau: 0.01 }); return d.fade(x, 0.001, 0.4)
}
/** Hanging in the air: cloth that beats, ropes that creak, a few bells on the ribbon. A loop. */
export function hang(d, k) {
  const c = createChimes(d, k), { R } = d, s = 5, x = d.buf(s + 1), fl = d.eq(d.eq(d.pink(s + 1), 'bp', 620, 0.5), 'hp', 180), beat = slow(d, s, 13, 0.1, 1); d.norm(fl, 1); let ph = 0
  for (let i = 0; i < x.length; i++) { const t = i / d.sr, q = beat(t); ph += (5 + 5 * q) / d.sr; x[i] = fl[i] * q * (0.35 + 0.65 * Math.abs(Math.sin(ph * Math.PI)) ** 2) * 0.8 }
  for (let i = 0; i < 6; i++) { const t = i * s / 6 + R(0, 0.3), r = R(26, 40); for (let j = 0; j < 14; j++) d.modes(x, t + j / r * R(0.8, 1.2), [[R(240, 280), 0.5, 0.012], [R(600, 680), 0.5, 0.01], [R(1150, 1300), 0.3, 0.007]], 0.07 * Math.sin(Math.PI * j / 14)) }
  for (let i = 0; i < 7; i++) c.shake(x, i * s / 7 + R(0, 0.25), R(0.06, 0.2), { n: 4, spread: 0.05 }); return d.loop(x, 1)
}
/** A heavy box into deep snow. */
export function land(d, k) {
  const c = createChimes(d, k), x = d.buf(1.8); d.drop(x, 0, 104, 31, 0.05, 1, 0.002, 0.18, 0.01, 1.6); k.burst(x, 0, { f: [['lp', 420, 0.7]], a: 0.002, tau: 0.05, g: 1 }); k.burst(x, 0.002, { f: [['bp', 1300, 0.5]], a: 0.002, tau: 0.03, g: 0.5 })
  d.mix(x, snowDrop(d, k), 0.01, 0.8); k.swish(x, 0.02, [[0, 0], [0.06, 1], [0.35, 0.4], [1.3, 0]], { f: [['bp', 1500, 0.5]], g: 0.4, pink: true }); k.clack(x, 0.012, 420, 0.4, { tau: 0.02, body: 0.9 }); c.shake(x, 0.03, 0.5, { n: 12, spread: 0.09 }); c.shake(x, 0.2, 0.2, { n: 8, spread: 0.1 }); return d.fade(x, 0.0006, 0.5)
}
/** Fingers at the wrapping: a ribbon pulled, paper torn. */
export function rip(d, k, v) {
  const { R } = d, x = d.buf(0.55), s = R(0.2, 0.34); if (v % 3 === 2) { k.swish(x, 0, [[0, 0], [0.05, 0.7], [0.22, 1], [0.27, 0]], { g: 0.7, sweep: ['bp', (t) => 1400 + t * 9000, 2] }); k.clack(x, 0.27, 900, 0.3, { tau: 0.01 }) }
  else { const y = d.eq(d.noise(s), 'bp', R(2200, 3200), 0.5); d.norm(y, 1); let e = 1; for (let i = 0; i < y.length; i++) { if (d.rng() < 260 / d.sr) e = R(0.2, 1.2); e *= 0.9992; y[i] *= e } d.mix(x, d.shape(y, [[0, 0], [0.02, 0.6], [s * 0.8, 1], [s, 0]]), 0, 0.9); k.grains(x, 0, s, 40, { f: [1800, 7000], tau: [0.0004, 0.0016], g: 0.35, early: 1 }) }
  return d.fade(x, 0.0006, 0.1)
}
/** The lid comes off, and it was worth it. */
export function lid(d, k) {
  const c = createChimes(d, k), x = d.buf(2.2); d.drop(x, 0.001, 260, 90, 0.02, 0.8, 0.001, 0.05); k.burst(x, 0.001, { f: [['bp', 900, 0.5]], tau: 0.02, g: 0.8 }); k.clack(x, 0.09, 520, 0.4, { tau: 0.02, body: 0.8 }); k.swish(x, 0.005, [[0, 0], [0.02, 1], [0.4, 0.2], [0.9, 0]], { g: 0.4, sweep: ['bp', (t) => 5200 * Math.exp(-t * 2) + 1200, 0.6] })
  ;[[0.04, 1046.5], [0.12, 1318.5], [0.2, 1568], [0.3, 2093], [0.42, 2637]].forEach(([t, f], i) => c.glass(x, t, f, 0.34 + i * 0.05, 0.6)); c.shake(x, 0.3, 0.3, { n: 14, spread: 0.2 }); return d.fade(x, 0.0004, 0.7)
}

/** Their sounds in the library; `add` is its own. */
export function addWeather(add) {
  add('storm.howl', -21.5, 1, howl, { rate: 24000, loop: true, late: true }); add('storm.shelter', -27, 1, shelter, { rate: 16000, loop: true, late: true }); add('storm.front', -20, 1, front, { rate: 24000, late: true }); add('storm.gust', -24, 4, gust, { rate: 24000, late: true })
  add('drop.sky', -21, 1, sky, { rate: 32000, late: true }); add('drop.chute', -11, 1, chute, { rate: 32000, late: true }); add('drop.hang', -20, 1, hang, { rate: 32000, loop: true, late: true }); add('drop.land', -12, 1, land, { rate: 32000, late: true }); add('drop.rip', -19, 6, rip, { late: true }); add('drop.lid', -15, 1, lid, { rate: 44100, late: true })
}

/** Puts them to what happens. Called once by events.js, which lends its tools. */
export function wireWeather(ctx, on, { desk, shift, at, ear, air, wall, SOUND }) {
  const p = new ctx.THREE.Vector3(); let howling = null, room = null, hanging = null, gustIn = 3, ripIn = 0, drop = null
  const place = (name, bus, prio, v, { ref = 12, roll = 0.8, send = 0.4, soft = 1 } = {}) => { const M = desk(), d = p.copy(v).distanceTo(ear), o = at(shift(M.order(name, bus, prio), 0.03), p); o.ref = ref; o.roll = roll; o.delay = d / SOUND; o.lp = air(d * soft); o.send = send; if (d > 4) { p.y += 1; wall(o, p, 1800, 0.65) } return M.play() }
  on('storm:coming', () => { desk().order('storm.front', 'flat', 8); desk().play() })
  on('drop:coming', ({ drop: d }) => { drop = d; const M = desk(), o = M.order('drop.sky', 'wide', 8); p.copy(d.position).sub(ear).setLength(16).add(ear); at(o, p); o.ref = 16; o.roll = 0.3; M.play() }) // from where it will come, equally loud for everybody
  on('drop:chute', ({ drop: d }) => place('drop.chute', 'wide', 7, d.position, { ref: 22, roll: 0.7, soft: 0.5 }))
  on('drop:landed', ({ drop: d }) => place('drop.land', 'wide', 7, d.position, { ref: 13, roll: 0.8 }))
  on('drop:taken', ({ drop: d, actor }) => { drop = null; place('drop.lid', actor.isPlayer ? 'near' : 'wide', 6, d.position, { ref: 9 }) })
  on('drop:gone', () => { drop = null })
  return {
    /** How much the storm muffles everything else, 0..1 on the scale of `shut` in events.js. */
    shut: () => 0.26 * (ctx.weather?.storm || 0),
    update(dt, { bed, covered }) {
      const M = desk(), s = ctx.weather?.storm || 0
      if (s > 0.01 || howling) {
        howling ||= M.loop('storm.howl', M.bus.beds); room ||= M.loop('storm.shelter', M.bus.beds); if (s <= 0.01 && howling) { howling.stop(1.5); room?.stop(1.5); howling = room = null }
        const k = s ** 1.4; howling?.level(bed * k * (covered ? 0.2 : 1), 0.7); room?.level(bed * k * (covered ? 1 : 0.15), 0.7)
        if (s > 0.35 && (gustIn -= dt) <= 0) { gustIn = 1.6 + Math.random() * 3.4; const a = Math.random() * 6.283, o = M.order('storm.gust', 'wide', 2); p.set(ear.x + Math.cos(a) * 9, ear.y + 3, ear.z + Math.sin(a) * 9); at(shift(o, 0.14, 2), p); o.ref = 9; o.roll = 0.5; o.gain *= s * (covered ? 0.3 : 1) * bed; if (covered) o.lp = 700; M.play() }
      }
      const d = drop && drop.state === 'air' && drop.caught ? drop : null
      if (d) { hanging ||= M.loop('drop.hang', M.bus.dull, { place: true, ref: 9, roll: 1 }); if (hanging) { hanging.level(1, 0.3); const P = hanging.pan; P.positionX.value = d.position.x; P.positionY.value = d.position.y + 3; P.positionZ.value = d.position.z } } else if (hanging) { hanging.stop(0.25); hanging = null }
      if (drop?.opener && (ripIn -= dt) <= 0) { ripIn = 0.28 + Math.random() * 0.2; place('drop.rip', 'near', drop.opener.isPlayer ? 5 : 4, drop.position, { ref: 4, roll: 1.1, send: 0.2 }) }
    },
  }
}
