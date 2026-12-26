import * as THREE from 'three'
import { V, smooth, ease, ramp, clamp, lerp } from './stage.js'
import { height, phys, GATE } from './land.js'
import { euler, place, SIT, FALL, HANG } from './cast.js'
import { pose, mix, add, play, mirrorPose } from './pose.js'
import { local } from './timing.js'
import { crawl as lowCrawl, START } from './crawl.js'
import { rise, FROM, TO } from './rise.js'

// The film, shot by shot. enter() builds the picture from nothing, so every shot can be started on its own; update(t, dt) moves it.
// dt is the time of the story (slow motion makes it small), t the time on the clock of the shot.
const D = Math.PI / 180, ALT = 384, sin = Math.sin, cos = Math.cos, { exp } = Math
const p0 = V(), p1 = V(), p2 = V(), p3 = V(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion()
const path = (keys, t, out) => { // smooth way through [time, x, y, z]
  let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++
  const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(keys.length - 1, i + 2)], h = c[0] - b[0], u = clamp((t - b[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u
  const f = (k) => { const m1 = (c[k] - a[k]) / Math.max(1e-6, c[0] - a[0]) * h, m2 = (d[k] - b[k]) / Math.max(1e-6, d[0] - b[0]) * h; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m2 }
  return out.set(f(1), f(2), f(3))
}

export function createShots(S, E, cast, land) {
  const { world: W, look: L, rnd, cam } = S, { team, hero, squad, reds, chute } = cast, shots = {}
  const RIFLE = { pos: [0.10, 0.60, -0.40], rot: [66, 8, 0] }
  // ---------- parts that several shots share ----------
  /** Above the clouds, flying: v metres a second. */
  function high({ v = 26, moon = [-0.5, 0.3, -0.8], span = 13, x = 0, y = ALT, z = 0, cover = 0 } = {}) {
    W.mode = 'clouds'; W.cover = cover; S.wind.set(0, 0, v * 0.75); team.group.visible = true; cast.fly(x, y, z); S.moonAt(...moon, p0.set(x, y + 1, z - 3), span); S.v = v
    S.moon.intensity = 3.2; S.fill.intensity = 1.9; S.hemi.groundColor.set(0x8fa4d2); S.hemi.intensity = 0.95; L.shutter = 0.24; S.sky.sun.setRGB(0.5, 0.62, 0.9); S.sky.fog.setRGB(0.05, 0.075, 0.14); S.sky.fogDensity = 1 / 1800; E.flakes.on = true; E.flakes.vel.set(0.3, -0.6, v); E.flakes.streak = 1 / 90; E.flakes.u.uAmt.value = 0.5
  }
  const scroll = (dt) => { W.scroll.z -= S.v * dt }
  /** The red lantern over the squad: an accent from one side. The faces get their light from the clouds ahead, cool and soft, and a little back from the lantern's side. */
  const cabin = (p = 2.5, face = 0) => { cast.on(0, 1.96, 0.1, p0); S.lamp(3, p0.x, p0.y, p0.z, p, 0xff3a1c, 0.002, 1); if (face) { cast.key.set(0, -0.30, 0.42, -0.86, 0xdbe6ff, face); cast.key.set(1, 0.7, 0.5, 0.5, 0xbfd2ff, face * 0.22) } }
  const SEATS = [[0.62, 0.62, 90], [0.62, 1.32, 90], [-0.62, 0.30, -90], [-0.62, 0.98, -90], [-0.62, 1.60, -90]]
  const crew = () => [hero, ...squad]
  /** The squad on its benches, rocking with the sleigh. mood(i, pose, gun) may change anything. */
  function ride(t, mood, skip) {
    crew().forEach((p, i) => {
      if (skip?.(i)) return p.show(false)
      p.held = 0; p.show(true); const [x, z, yaw] = SEATS[i]; cast.seat(p, x, z, yaw); const a = mix(SIT, SIT, 0, p.now), s = i * 1.9, b = sin(t * 5.1 + s)
      add(a, 'spine', b * 1.2, 0, sin(t * 3.3 + s) * 2.5); add(a, 'chest', sin(t * 4.2 + s) * 1.5, sin(t * 1.1 + s) * 5, 0); add(a, 'head', sin(t * 2.3 + s) * 3 + 2, sin(t * 0.9 + s * 2) * 16, sin(t * 3.3 + s) * -3); add(a, 'hips', 0, b * 0.006, 0)
      const g = { pos: [...RIFLE.pos], rot: [...RIFLE.rot] }; g.pos[1] += b * 0.006; g.rot[2] += sin(t * 2.2 + s) * 4; g.rot[0] += (i % 3) * 6 - 6; mood?.(i, a, g, p); p.set(a, g)
    })
  }
  const PORT = { x: 0, z: 455 } // from here the port lies ahead and below
  const beams = (t, list, power = 1) => { for (const [x, z, a, b, sp, ph] of list) { const y = height(x, z) + 12, ax = a + sin(t * sp + ph) * 0.22, bz = b + cos(t * sp * 0.8 + ph) * 0.16; p1.set(ax, 1, bz).normalize(); E.beam(x, y, z, p1.x, p1.y, p1.z, 620, 1.2, 15, 0.55 * power, 0.62 * power, 0.72 * power) } }
  const flakSmoke = (n, spread) => { for (let i = 0; i < n; i++) { const a = rnd(6.28), r = rnd(14, spread); E.smoke(team.group.position.x + cos(a) * r, team.group.position.y + rnd(-12, 14), team.group.position.z + sin(a) * r, 0, 0.3, 0, rnd(4, 9), rnd(3, 5), rnd(6, 9), 0.05, { fadeIn: 0, soft: 2, age: 0 }) } }
  /** In the woods at night. */
  function ground({ moon = [-0.52, 0.34, -0.78], center = [0, 0, 0], span = 20, mist = 0.018, places = [V(0, 1, 4)], lod } = {}) {
    W.mode = 'mist'; W.mist = mist; W.mistH = 3.2; W.mistY = 0.2; W.reach = 95; land.show(true); land.gateShade(center[2] < -20); land.uLamp.uFog.value = 0.004; land.dress(places, lod || { low: 46, far: 210 }); S.moonAt(...moon, p0.set(...center), span); S.moon.intensity = 1.3; S.hemi.intensity = 0.42; S.sky.sun.setRGB(0.17, 0.21, 0.31); S.scene.environmentIntensity = 0.45
    S.skyU.veil.value = 0.7; S.skyU.stars.value = 0.6; S.sky.fog.setRGB(0.045, 0.065, 0.12); S.sky.fogDensity = 1 / 420; E.floor = height; E.flakes.on = true; E.flakes.vel.set(0.35, -0.95, 0.25); E.flakes.streak = 1 / 60; E.flakes.u.uAmt.value = 0.7
    land.dig.front.value = 9.9
  }
  /** The searchlight on tower i looks at a point. */
  const search = (i, x, y, z, power = 1700, angle = 0.075) => { const w = land.towers[i].eye; S.spot.position.copy(w); S.spot.target.position.set(x, y, z); S.spot.angle = angle; S.spot.intensity = power; S.spot.penumbra = 0.5; S.spot.shadow.camera.far = 130; W.spotAir = 0.05 }
  /** The low crawl on the lane of the glade; n counts his pulls (crawl.js). The snow gives way as he comes. */
  const crawl = (p, n, o = {}) => { const z = lowCrawl(p, n, { lane: land.lane, height, ...o }); p.held = 0; p.show(true); land.dig.front.value = z; return z }

  // ---------- 1. above the clouds ----------
  const TOP = 338, WAY = [[0, 6, TOP - 40, 52], [2.0, 3.6, TOP - 12.5, 24], [2.5, 2.4, TOP - 6.5, 12.5], [3.1, 1.0, TOP + 0.2, 0.5], [3.7, -1.4, TOP + 4.2, -11.5], [4.4, -3.7, TOP + 6.4, -26], [5.2, -6, TOP + 7.6, -44]]
  shots.breach = {
    enter() { high({ v: 3, moon: [0.34, 0.20, 0.92], cover: -0.03 }); S.skyU.moonSize.value = 0.05; E.flakes.u.uAmt.value = 0.25; this.k = 0; S.moonAt(0.34, 0.20, 0.92, p0.set(0, TOP, 0), 22); team.group.visible = false },
    update(t, dt) {
      scroll(dt); L.fade = ramp(t, 0.1, 1.3); path(WAY, t, p1); path(WAY, t + 0.05, p2); p3.subVectors(p2, p1).normalize(); const pitch = Math.asin(p3.y) / D, yaw = Math.atan2(-p3.x, -p3.z) / D
      team.group.visible = t > 2.3; cast.fly(p1.x, p1.y, p1.z, yaw, pitch, -5 * sin(t * 1.4)); team.climb = 0.05 * (1 - ramp(t, 2.6, 3.6)); team.update(dt); if (t > 2.2) { ride(t); cabin(4) } S.moon.target.position.copy(p1); S.moon.position.copy(p1).addScaledVector(W.moonDir, 60)
      // the sea swells, lit from inside, before it breaks
      const swell = ramp(t, 1.1, 2.45) * (1 - ramp(t, 2.6, 3.5)), lit = ramp(t, 1.0, 2.4) * (1 - ramp(t, 2.6, 3.3)); W.bulge.set(1.6, 2, 17, TOP - 12 + 9 * swell); S.lamp(0, 2.4, TOP - 9 + swell * 6, 3, 46 * lit, 0xff9a4a, 0.4, 6)
      W.wakeA.copy(p1).add(p0.set(0, 0, -8)); W.wakeB.set(4, TOP - 26, 34); W.wake = ramp(t, 2.4, 2.8)
      if (t > 2.42 && t < 3.3) for (let i = 0; i < 7; i++) { const d = S.pick(team.deer), f = d.root.getWorldPosition(p0); if (f.y < TOP + 6 && f.y > TOP - 7) E.powder(f.x + rnd(0.4, 3.0), f.y + rnd(-1.6, 0.4), f.z + rnd(0.5, 3.5), rnd(-1, 9), rnd(0, 7), rnd(-6, 4), rnd(0.8, 1.7), 1.3, rnd(3.4, 6), 0.42, { grav: -4, soft: 2, floor: -1e4 }) }
      if (t > 2.5) for (let i = 0; i < 3; i++) { const d = S.pick(team.deer).root.getWorldPosition(p0); E.fleck(d.x + rnd(-1, 1), d.y + rnd(2), d.z + rnd(-1, 1), rnd(-3, 3), rnd(-1, 4), rnd(-12, 0), rnd(0.8, 1.6), rnd(0.03, 0.07)) }
      const f = ramp(t, 2.4, 3.7); L.shutter = lerp(0.24, 0.10, f); S.fill.intensity = lerp(1.9, 3.6, f); cam.wob = 0.3 + f * 0.9; p0.set(-7.6 + t * 0.15, TOP + 1.8 + t * 0.10, -15); p2.set(1.5, TOP + 0.4, 2).lerp(cast.on(0, 1.2, -5.5 + 5 * ramp(t, 3.6, 4.3), p3), ramp(t, 2.4, 3.1)); S.aim(p0, p2, lerp(34, 56, f), sin(t) * 0.01 - 0.1 * ramp(t, 3.8, 4.5))
      if (!this.k && t > 3.75) { this.k = 1; S.shake(2.0, 2.0) } L.focus = Math.max(4, p0.distanceTo(p1) - 3); L.aperture = 0.16
    },
  }
  // ---------- 2. the running team ----------
  shots.gallop = {
    enter() { high({ moon: [0.30, 0.40, 0.87], v: 30 }); S.moon.intensity = 4.4; S.fill.intensity = 1.2; S.rake.set(-0.9, 0.35, -0.5); L.shutter = 0.16 },
    update(t, dt) {
      scroll(dt); const k = t / 1.5, b = sin(t * 3) * 0.12; cast.fly(0, ALT + b, 0, 0, sin(t * 2.1) * 1.5, sin(t * 1.7) * 2); team.update(dt); ride(t); cabin()
      for (const d of team.deer) if (d.side > 0 && rnd(1) < 0.35) { const h = d.bones.list.head.bone.getWorldPosition(p0); E.powder(h.x, h.y - 0.05, h.z - 0.4, rnd(-0.2, 0.4), rnd(-0.1, 0.3), rnd(-3, 1), 0.5, 0.06, 0.4, 0.28, { grav: 0.3, soft: 0.1 }) }
      const z = lerp(-14.6, -4.6, smooth(k) * 0.65 + k * 0.35); S.aim(p0.set(6.4 - k * 1.2, ALT + 0.75 + k * 0.7, z + 2.2), p1.set(0, ALT + 1.25 + k * 0.35, z - 0.3), 30); cam.wob = 0.55; L.focus = 5.9; L.aperture = 0.22
    },
  }
  // ---------- 3. Santa ----------
  shots.santa = {
    enter() { high({ moon: [0.80, 0.34, -0.50], v: 30 }); S.moon.intensity = 2.5; S.fill.intensity = 0.9; S.hemi.intensity = 0.7; this.c = 0; cast.prop.userData.u.uGlow.value = 0.6; for (const p of crew()) p.winter.set({ snow: 0.24, damp: 0.2, cold: 1, frost: 0.7 }) },
    update(t, dt) {
      scroll(dt); cast.fly(0, ALT, 0, 0, 2 + sin(t * 3), sin(t * 2) * 2); const w = local('whip'); team.whip = ramp(t, w - 0.25, w - 0.05) * (1 - ramp(t, w, w + 0.12)); team.lean = 0.12 * team.whip; team.turn = 0.35 - ramp(t, 0.15, 0.45) * 0.3; team.nod = -0.05 * sin(t * 9); team.update(dt); ride(t); cabin(0.9, 1.3); cast.key.set(0, 0.85, 0.32, -0.62, 0xdfe8ff, 1.5)
      if (!this.c && t > w) { this.c = 1; S.shake(0.7, 5); cast.on(0, 1.8, -1.9, p0); for (let i = 0; i < 16; i++) E.fleck(p0.x + rnd(-0.6, 0.6), p0.y + rnd(-0.2, 0.2), p0.z, rnd(-1, 1), rnd(0.5, 2), rnd(-2, 3), 0.7, 0.02) }
      const k = t; S.aim(cast.on(1.95 - k * 0.15, 2.18 + k * 0.05, -2.30 + k * 0.12, p0), cast.on(0.0, 1.86, -1.0, p1), 30); cam.wob = 0.5; L.focus = 2.35; L.aperture = 0.10; L.exposure = 1.0
    },
  }
  // ---------- 4. on board ----------
  shots.squad = {
    enter() { high({ moon: [0.4, 0.5, 0.76], v: 28 }); this.b = 0; this.f = 0; S.moon.intensity = 1.5; S.hemi.intensity = 0.55; cast.prop.userData.u.uGlow.value = 0.28; for (const p of crew()) p.winter.set({ snow: 0.24, damp: 0.2, cold: 1, frost: 0.5, wool: p === hero }); hero.blink(0.62) },
    update(t, dt) {
      scroll(dt); cast.fly(0, ALT, 0, 0, sin(t * 2.4) * 1.2, sin(t * 1.9) * 2.4); team.update(dt); const r = local('rack'), up = ramp(t, 0.72, 0.95), alert = ramp(t, local('lookUp') + 0.04, local('lookUp') + 0.22), near = t < 0.92
      ride(t, (i, a, g, p) => {
        if (i === 0) { const pull = ramp(t, r - 0.16, r) * (1 - ramp(t, r + 0.07, r + 0.13)); p.pull = pull; g.pos[0] = 0.06; g.pos[1] = 0.80 - pull * 0.01; g.pos[2] = -0.34 + pull * 0.015; g.rot = [30 - pull * 6, 34, 8 + pull * 7]; add(a, 'head', -10 + up * 16, -20 + up * 14, 0); add(a, 'neck', -6 + up * 10, -10, 0) }
        if (alert) { add(a, 'head', 10 * alert, (i === 0 ? -30 : i === 1 ? -26 : 30) * alert, 0); add(a, 'chest', 0, (i < 2 ? -12 : 12) * alert, 0) }
      }, (i) => near && i === 2)
      if (near) hero.gaze(dt, lerp(-0.10, 0.05, up), lerp(-0.12, 0.10, up)); cabin(near ? 0.30 : 0.36, near ? 1.5 : 1.35); if (!near) cast.key.set(1, -0.85, 0.35, -0.25, 0xcfdcff, 0.6); if (near) { cast.on(-0.2, 2.3, -1.4, p1); S.lamp(2, p1.x, p1.y, p1.z, 1.6, 0xb8ceff, 0, 1) }
      if (near) { hero.at('handR', p1); hero.at('head', p2); p1.lerp(p2, 0.52 + up * 0.36); S.aim(cast.on(-0.44, 1.74 + up * 0.08, -0.12, p0), p1, 44); L.focus = p0.distanceTo(p1); L.aperture = 0.07; cam.wob = 0.7 }
      else { if (!this.b) { this.b = 1; S.cut() } const k = t - 0.92; S.aim(cast.on(-0.12 + k * 0.10, 2.02, -1.02 + k * 0.1, p0), cast.on(0.05, 1.42, 1.0, p1), 56); L.focus = 1.9; L.aperture = 0.08; cam.wob = 0.9 }
      const f = local('lookUp'); if (!this.f && t > f) { this.f = 1; cast.on(7, 1.5, 9, p0); E.flak(p0.x, p0.y, p0.z, 1.1, 260); S.shake(1.5, 4, 0.05) }
    },
  }
  // ---------- 5. the port opens below them ----------
  shots.shoulder = {
    enter() { high({ x: 0, z: PORT.z, y: ALT - 4, v: 34, moon: [0.75, 0.42, 0.35] }); W.hole.set(0, 338, 118, 90); team.cheap(true); land.show(true); land.uLamp.uFog.value = 0.0005; land.dress([V(0, 200, -20)], { near: 0, fine: 0, mid: 0, low: 0, far: 720, thin: 7 }); E.beamTop(0); S.moon.intensity = 1.0; S.hemi.intensity = 0.45; cast.prop.userData.u.uGlow.value = 0.6 },
    update(t, dt) {
      W.scroll.z -= 6 * dt; const z = PORT.z - t * 30, k = t / 1.5, y = ALT - 4 - k * 9; cast.fly(0, y, z, 4 * sin(t * 1.3), -20 - k * 8, 5 * sin(t * 2)); team.climb = -0.012 * k; team.nod = -0.1; team.turn = 0.12; team.update(dt); ride(t); cabin(3); S.moon.target.position.set(0, ALT, z)
      beams(t, [[-60, -110, -0.2, 0.55, 0.9, 0], [70, -140, 0.12, 0.7, 0.7, 2], [-120, -190, 0.3, 0.8, 1.1, 4], [30, -200, -0.35, 0.6, 0.8, 1]])
      const g = local('glare'), s = (t - g) / 0.30 // the first beam crosses the lens
      if (Math.abs(s) < 2.4) { const w = exp(-s * s * 2.2); L.flash = w * 0.05; L.chroma = w * 0.02; E.glow(24, 14, -90, 60 + 150 * w, 0.02, 3 * w, 3.2 * w, 3.6 * w, { fadeOut: 0, soft: 4 }) } E.beam(24, 8, -90, 0.0 - s * 0.035, 0.62, 0.79, 640, 1.2, 22, 1.4, 1.5, 1.7)
      cast.on(-3.0 + k * 0.5, 2.15 - k * 0.35, 0.9 - k * 1.9, p0); S.aim(p0, p1.set(4 - k * 1.5, y - 15.5, z - 36), 47, 0.05 - k * 0.07); L.carry.set(0, -6, -30); L.carryZ = 45; cam.wob = 0.8; L.focus = 9; L.aperture = 0.05
    },
  }
  // ---------- 6. flak ----------
  shots.flak = {
    enter() { high({ x: 0, z: 250, y: ALT + 6, v: 30, moon: [-0.72, 0.28, -0.62], span: 20 }); team.cheap(true); this.n = 0; W.cover = -0.12; E.flakes.on = false; flakSmoke(9, 60); W.hole.set(0, 60, 130, 60) },
    update(t, dt) {
      W.scroll.z -= 10 * dt; const k = t / 1.5, x = -22 + k * 26, y = ALT + 5 - k * 3, z = 262 - k * 34; cast.fly(x, y, z, -34 - k * 8, -3 + sin(t * 4), 10 * sin(t * 3)); team.bend = 0.12; team.update(dt); ride(t); cabin(12)
      beams(t, [[-60, 160, -0.05, 0.25, 1.4, 0], [40, 190, -0.16, 0.12, 1.1, 2], [10, 90, -0.05, 0.42, 0.9, 4], [120, 150, -0.35, 0.3, 1.3, 1], [-130, 210, 0.25, 0.1, 1.2, 5]], 2.2); E.beamTop(ALT - 30)
      const F = [[local('flak1'), -16, 8, -14, 1.5], [0.34, 26, -10, 16, 1.2], [local('flak2'), 13, 12, -7, 2.0], [0.88, -24, -6, 22, 1.4], [local('flak3'), -12, 4, -9, 2.4], [1.36, 20, 16, -26, 1.5]]
      while (this.n < F.length && t >= F[this.n][0]) { const [, a, b, c, s] = F[this.n++]; E.flak(x + a, y + b, z + c, s, 420); S.shake(0.5 * s, 4, 0.06) }
      for (let i = 0; i < 2; i++) if (rnd(1) < 0.55) { const a = S.pick([-40, 24, 70]), v = 230; p1.set(x + 6 - a + rnd(-14, 14), 120, rnd(-40, 30)).normalize(); E.tracer(a, y - 118, z + 6, p1.x * v, p1.y * v, p1.z * v, 1.1, 0.5, [15, 4.2, 1.2], 0.045) }
      S.aim(p0.set(x + 17 - k * 5, y + 5.6 - k * 1.2, z + 11 - k * 9), p1.set(x + 3.4, y + 0.9, z - 3.6), 42, -0.05); cam.wob = 1; L.aperture = 0
    },
  }
  // ---------- 7. a near miss ----------
  shots.near = {
    enter() { high({ x: 0, z: 0, v: 34, moon: [-0.55, 0.34, -0.76] }); this.n = 0; W.cover = -0.05; flakSmoke(6, 40) },
    update(t, dt) {
      scroll(dt); const a = local('near1'), b = local('near2'), hit = t > a ? exp(-(t - a) * 2.6) * sin((t - a) * 9) : 0, bank = ramp(t, b - 0.05, b + 0.4); cast.fly(hit * 1.2 + bank * 2.2, ALT + hit * 0.5 + bank * 0.8, 0, -bank * 9, bank * 5 + hit * 3, -hit * 17 - bank * 27); team.bend = bank * 0.34; team.haul = ramp(t, a, a + 0.15) * (1 - ramp(t, a + 0.5, a + 0.9)) + bank; team.lean = -0.2 * bank; for (const d of team.deer) d.panic = clamp(exp(-(t - a) * 2.4) * (t > a ? 0.8 : 0) + bank * 0.35 * (1 - ramp(t, b + 0.4, 1.5)), 0, 0.9); team.update(dt)
      ride(t, (i, p, g) => { const k = Math.abs(hit); add(p, 'chest', -16 * k, 0, hit * 20); add(p, 'head', -14 * k, 0, 0); add(p, 'spine', -8 * k, 0, hit * 14) }); cabin()
      if (this.n === 0 && t >= a) { this.n = 1; cast.on(-5.5, 0.5, 2.5, p0); E.flak(p0.x, p0.y, p0.z, 1.6, 260); S.shake(2.6, 3.2); for (let i = 0; i < 12; i++) { cast.on(rnd(-0.6, 0.6), 2.2, rnd(1.4, 2.2), p1); E.gift(p1.x, p1.y, p1.z, rnd(-1, 4), rnd(1.5, 5), rnd(1, 6), rnd(0.7, 1.1), 0, { g: 0.6, k: 3, floor: null }) } }
      if (this.n === 1 && t >= b) { this.n = 2; E.flak(-3.5, ALT + 5, -15, 1.7, 420); S.shake(2.2, 3.4) }
      if (rnd(1) < 0.4) { p1.set(rnd(-9, 9), ALT - 40, rnd(-20, -4)); E.tracer(p1.x, p1.y, p1.z, rnd(-10, 10), 190, rnd(20, 50), 0.7, 0.3) }
      S.aim(p0.set(3.4 + t * 0.7, ALT + 1.5 + t * 0.5, 9.2), p1.set(hit * 0.4 + bank * 1.4, ALT + 1.7, -3), 46, 0.03 + bank * 0.1); cam.wob = 1.1; L.focus = 8; L.aperture = 0.25
    },
  }
  // ---------- 8. one shell climbs ----------
  shots.hush = {
    enter() { high({ x: 0, z: 60, y: ALT, v: 30, moon: [0.62, 0.42, -0.52] }); W.cover = -0.02; L.sat = 0.75; E.flakes.vel.set(0.1, -0.2, 5); S.wind.set(0, 0, 3); cast.prop.userData.u.uGlow.value = 0.35; S.hemi.intensity = 0.75 },
    update(t, dt) {
      W.scroll.z -= 5 * dt; const k = t; cast.fly(0, ALT, 60, 0, 2, -3 + t * 2); team.update(dt * 0.4); cabin(1.4); ride(t * 0.4, null, () => true)
      // he sits on the far side and sees it first
      hero.held = 0; hero.show(true); cast.seat(hero, -0.60, 0.42, -90); const P = mix(SIT, SIT, 0, hero.now); add(P, 'spine', -4, 0, 0); add(P, 'chest', -4, 6, 0); add(P, 'neck', -4 - 6 * k, 8, 0); add(P, 'head', -8 - 6 * ramp(k, 0.1, 0.5), 12, 0); hero.set(P, { pos: [0.10, 0.62, -0.36], rot: [62, 8, 0] })
      // the shell: a point of light that grows without moving in the picture, which means it is coming here
      const d = lerp(170, 7, ease.in(k)); cast.on(0.6, 1.0, 0.1, p1); p2.set(0.95, -0.13, -0.17).normalize(); p3.copy(p1).addScaledVector(p2, d); const s = 0.9 + d * 0.022; E.glow(p3.x, p3.y, p3.z, s, 0.02, 9, 5, 2.4, { fadeOut: 0, soft: 1 }); E.glow(p3.x, p3.y, p3.z, s * 6, 0.02, 0.35, 0.16, 0.05, { fadeOut: 0, soft: 2 }); if (dt) E.smoke(p3.x + p2.x * 3, p3.y + p2.y * 3, p3.z + p2.z * 3, 0, 0, 0, 1.6, 0.7, 2, 0.18, { fadeIn: 0.05, wind: 0 }); S.lamp(1, p3.x, p3.y, p3.z, 40 + 260 * ease.in3(k), 0xffa24a, 0.03, 2)
      cast.on(-1.28 + k * 0.06, 2.06, 0.72 - k * 0.03, p0); cast.on(5, 0.35, -0.75, p1); S.aim(p0, p1, 46); cam.wob = 0.12; L.focus = lerp(0.75, 60, ramp(k, 0.2, 0.55)); L.aperture = 0.05
    },
  }
  // ---------- 9. direct hit ----------
  shots.hit = {
    // a blow at full speed, then time nearly stops, then it lets go
    speed: (t) => (t < 0.30 ? 1 : lerp(1, 0.13, ramp(t, 0.30, 0.42)) + 0.05 * ramp(t, 0.8, 2.0) + 0.95 * ramp(t, local('fast'), local('fast') + 0.45)),
    enter() { high({ x: 0, z: 0, v: 30, moon: [-0.72, 0.36, 0.42], span: 15 }); this.n = 0; this.s = 0; W.cover = -0.05; L.sat = 0.9; E.dragAir = 0.25; S.hemi.intensity = 0.5 },
    update(t, dt) {
      const s = (this.s += dt) - local('boom'), a = Math.max(0, s), blow = 1 - exp(-a * 5); scroll(dt); cast.fly(-blow * 0.5, ALT + blow * 1.2 - a * a * 1.4, -blow * 0.6, blow * 9, -blow * 15 - a * 5, 4 + blow * 24 + a * 8); team.bend = 0.10 * blow; team.haul = blow; team.lean = 0.35 * blow; team.roll = -0.2 * blow; for (const d of team.deer) d.panic = blow * (1 - 0.35 * d.row / 3); team.update(dt)
      const flail = (i, p) => { const k = blow * (1 - 0.3 * ramp(a, 0.5, 1.2)); add(p, 'spine', -14 * k, 0, (i < 2 ? 26 : -22) * k); add(p, 'chest', -10 * k, 12 * k * (i % 2 ? 1 : -1), (i < 2 ? 14 : -16) * k); add(p, 'head', -20 * k, 24 * k, 0); add(p, 'footL', 0, 0.24 * k, -0.1 * k); add(p, 'footR', 0, 0.12 * k, 0) }
      ride(t, flail, (i) => i === 0); cabin(2.5 * (0.5 + 0.5 * Math.sign(sin(s * 60))))
      if (this.n === 0 && s >= 0) { this.n = 1; p1.set(0.4, ALT - 0.5, 3.0); E.boom(p1.x, p1.y, p1.z, 1.25, { power: 900, sparks: 130, chunks: 26, gifts: 16, push: [1, 2.5, 5], air: 0.02 }); E.ripple(p1.x, p1.y, p1.z, { speed: 1.1, life: 0.8, a: 0.04, w: 0.045 }); S.shake(3.6, 2.2); this.f = 1 }
      this.f = Math.max(0, (this.f || 0) - 6 * S.real); L.flash = this.f * 0.5; L.chroma = this.f * 0.03
      cast.burnt(ramp(s, 0.02, 0.10), 1.6 * exp(-a * 0.9))
      // the runner tears off and turns through the picture
      const r = team.parts.runnerR, k = Math.max(0, s - 0.06); r.position.set(k * 5.0 + k * k * 2, -k * 0.6 - k * k * 6, -k * 5.5); r.rotation.set(k * 2.6, -k * 1.5, -k * 5.2)
      if (s > 0 && dt > 0) { cast.on(0.7, 0.9, 1.9, p1); E.burn(p1, dt, { rate: 150, s: 1.1, spread: 0.7, vz: 9, vy: 2, smoke: 0.7 }, this); r.localToWorld(p2.set(0.85, 0.3, 1.6)); if (k > 0) E.burn(p2, dt, { rate: 90, s: 0.34, spread: 0.12, smoke: 0.4 }, r); S.lamp(1, p1.x, p1.y + 0.8, p1.z + 1.5, 260 * ramp(s, 0.05, 0.2) + 40 * sin(t * 40), 0xff7a26, 0.02, 3) }
      // he goes over the side: thrown up and out, past the lens, arms and legs late behind the body
      const T = Math.max(0, s - 0.03), fly = (u) => p2.set(0.9 + u * 7.2, ALT + 1.5 + u * 4.4 - u * u * 4.6, 0.7 - u * 4.3); if (s <= 0) { const p = hero; p.show(true); cast.seat(p, ...SEATS[0]); p.set(mix(SIT, SIT, 0, p.now), RIFLE) }
      else { const h = fly(T); euler(-34 * blow - T * 95, 90 - T * 70, T * 60, q0); hero.held = 0; hero.show(true); place(hero, h.x, h.y, h.z, q0); const P = mix(SIT, FALL, ease.out(T * 3), hero.now), w = T * 9, m = ramp(T, 0.03, 0.3); add(P, 'handL', -0.1 * m + sin(w) * 0.2 * m, 0.10 * m + cos(w) * 0.26 * m, 0.12 * m); add(P, 'handR', 0.1 * m + sin(w + 2) * 0.16 * m, 0.05 * m + cos(w + 2) * 0.26 * m, 0.16 * m); add(P, 'footL', 0, 0.16 * m + sin(w + 1) * 0.16 * m, -0.34 * m + cos(w) * 0.18 * m); add(P, 'footR', 0, 0.08 * m - sin(w + 1) * 0.16 * m, 0.1 * m - cos(w) * 0.2 * m); add(P, 'spine', 10 * m, 14 * m, -10 * m); add(P, 'head', 16 * m, sin(w) * 14 * m, 0); hero.set(P, { pos: [0.42 + T * 0.5, 1.2 + T * 0.9, -0.42 - T * 0.4], rot: [50 + T * 160, -40 - T * 120, T * 90] }, 'none') }
      const u = t / 3, h = ramp(t, 0.35, 1.2); p1.set(0.2, ALT + 1.2, 0.4).lerp(fly(T), h * 0.62); S.aim(p0.set(8.4 - u * 0.9, ALT + 0.2 + u * 0.8, -6.2 + u * 0.7), p1, 44 - u * 4, 0.03 + u * 0.06); cam.wob = 0.5; L.focus = Math.max(1.5, lerp(9.5, p0.distanceTo(p2), h)); L.aperture = 0.22
    },
  }
  // ---------- 10. away from the sleigh ----------
  shots.thrown = {
    enter() { high({ x: 0, z: 90, y: ALT + 26, v: 0, moon: [-0.45, 0.5, -0.74], span: 30 }); W.cover = -0.02; S.v = 0; S.wind.set(0, 14, 6); this.n = 0; E.gravity = 0; E.dragAir = 0; E.flakes.vel.set(0, 34, 0); E.flakes.streak = 1 / 40; for (let i = 0; i < 13; i++) E.gift(rnd(-6, 6), ALT + rnd(-7, 9), 90 + rnd(-7, 4), rnd(-0.6, 0.6), rnd(-1, 1.6), rnd(-0.6, 0.6), rnd(0.7, 1.1), i % 3 === 0 ? 3 : 0, { floor: null }) },
    update(t, dt) {
      // the frame falls with him: the sleigh climbs away
      const k = t / 1.5, y = ALT + 6.2 + t * 5 + t * t * 4, x = 6.4 + t * 4; cast.fly(x, y, 80 - t * 8, -34, 12, 30 + sin(t * 9) * 6); team.parts.runnerR.visible = false; cast.burnt(1, 0.9); for (const d of team.deer) d.panic = 0.5; team.haul = 0.6; team.update(dt); ride(t, null, (i) => i === 0); cabin(10)
      cast.on(0.9, 0.9, 1.4, p1); E.burn(p1, dt, { rate: 110, s: 1.3, spread: 0.7, vy: 5, vz: 11, vx: -4, smoke: 0.3 }); S.lamp(0, p1.x, p1.y, p1.z, 420 + 90 * sin(t * 40), 0xff7a22, 0.03, 3); S.lamp(1, 2.6, ALT + 2.4, 88.6, 90, 0xff8a3a, 0, 1); S.lamp(2, -3, ALT + 1, 92.5, 16, 0x8fb4ff, 0, 1)
      beams(t, [[-40, 120, -0.05, 0.02, 1.4, 0], [60, 40, -0.12, 0.2, 1.1, 2]], 1.8); E.beamTop(0)
      if (this.n === 0 && t > 0.7) { this.n = 1; E.flak(-12, ALT + 14, 70, 1.6, 300); S.shake(0.8, 4, 0.1) }
      euler(-60 - t * 150, 30 + t * 90, t * 60, q0); place(hero, 0, ALT, 90, q0); const P = mix(FALL, FALL, 0, hero.now), w = t * 11; add(P, 'handL', 0.1 * sin(w), 0.3 * cos(w), 0.1); add(P, 'handR', 0.1 * cos(w * 0.9), 0.3 * sin(w * 0.9), 0.1); add(P, 'footL', 0, 0.12 * sin(w), -0.3 + 0.24 * cos(w)); add(P, 'footR', 0, 0.12 * cos(w), -0.1 - 0.24 * cos(w)); add(P, 'spine', 8 * sin(w * 0.5), 12 * cos(w * 0.5), 0); hero.held = 0; hero.show(true); hero.set(P, { pos: [0.2, 1.05, 0.30], rot: [70, 60, 0] }, 'none')
      S.aim(p0.set(-0.7 - k * 0.4, ALT - 1.9 - k * 0.9, 92.1), p1.set(0.5 + k * 0.7, ALT + 0.7 + k * 1.2, 89.4), 56, 0.12 + k * 0.25); cam.wob = 1.8; L.focus = 2.8; L.aperture = 0.10
    },
  }
  // ---------- 11. through the clouds ----------
  const falling = (t, dt, x, y, z, { spin = 0, pitch = -90, flap = 1, gun = true } = {}) => { euler(pitch + sin(t * 3.1) * 7, spin, sin(t * 2.3) * 13, q0); place(hero, x, y, z, q0); const P = mix(FALL, FALL, 0, hero.now), w = t * 17; for (const [k, s] of [['handL', 1], ['handR', -1]]) add(P, k, 0.05 * sin(w * 0.31) * s, 0.10 * sin(w * 0.23 + s), 0.06 * sin(w + s) * flap); for (const [k, s] of [['footL', 1], ['footR', -1]]) add(P, k, 0.03 * s, 0.05 * sin(w * 0.8 + s), 0.05 * sin(w * 0.9 + s) * flap); add(P, 'spine', 0, 3 * sin(t * 4), 5 * sin(t * 2.7)); add(P, 'head', 0, 8 * sin(t * 3.3), 0); hero.held = 0; hero.show(true); return P }
  const back = { pos: [0.16, 1.12, 0.26], rot: [80, 0, 40] } // the rifle on its sling, on his back
  const low = { pos: [0.24, 0.94, 0.30], rot: [84, 0, 58] } // lower, clear of his face
  shots.white = {
    enter() { high({ x: 0, z: 60, v: 0, moon: [-0.5, 0.45, -0.74] }); team.group.visible = false; W.cover = 0.10; W.thick = 0.10; S.v = 0; S.moon.intensity = 1.5; S.hemi.intensity = 0.3; land.show(true); land.uLamp.uFog.value = 0.0016; land.dress([V(0, 60, 0)], { near: 0, fine: 0, mid: 0, low: 0, far: 700 }); this.y = 352; E.gravity = 0; E.dragAir = 0; E.flakes.vel.set(0, 55, 0); E.flakes.streak = 1 / 45; S.wind.set(0, 20, 0); this.g = Array.from({ length: 9 }, (_, i) => E.gift(rnd(-4, 5), 350 + rnd(-6, 5), 62 + rnd(-5, 4), 0, 0, 0, rnd(0.7, 1), i % 3 ? 0 : 3, { floor: null })) },
    update(t, dt) {
      const v = 78; this.y -= v * dt; const y = this.y; for (const g of this.g) g.vy = -v + rnd(-1, 1); const P = falling(t, dt, 0, y, 60, { spin: t * 26 }); hero.set(P, back, 'none')
      const k = t / 1.25; S.aim(p0.set(0.9 - k * 0.4, y + 3.3 - k * 0.3, 62.6), p1.set(-0.1, y - 1.0, 59.0), 62, t * 0.3); cam.wob = 1.8; W.hole.set(0, 0, 1, 0); L.focus = 4; L.aperture = 0.25
      const w = ramp(t, 0.08, 0.3) * (1 - ramp(t, 0.72, 1.0)); L.lift.set(0.05 * w, 0.065 * w, 0.10 * w); if (t > 0.1 && t < 0.95) for (let i = 0; i < 3; i++) E.powder(rnd(-6, 6), y - 16, 60 + rnd(-6, 6), 0, -10, 0, 0.8, 3, 6, 0.3, { drag: 0, grav: 0, soft: 1 })
    },
  }
  // ---------- 12. the dive ----------
  shots.dive = {
    enter() { W.mode = null; high({ x: 0, z: 40, v: 0, moon: [-0.52, 0.42, -0.74], span: 9 }); team.group.visible = false; W.mode = null; S.v = 0; S.moon.intensity = 0.95; S.hemi.intensity = 0.22; S.scene.environmentIntensity = 0.35; land.show(true); land.uLamp.uFog.value = 0.0009; land.dress([V(0, 40, 20)], { near: 0, fine: 0, mid: 0, low: 45, far: 760 }); S.skyU.veil.value = 0.9; this.y = 250; this.vy = 62; this.c = 0; this.o = 0; this.lag = 0; E.gravity = 0; E.dragAir = 0; E.flakes.vel.set(0, 48, 0); E.flakes.streak = 1 / 45; S.wind.set(0, 24, 0); this.g = Array.from({ length: 8 }, (_, i) => E.gift(rnd(-5, 5), 248 + rnd(-10, 4), 40 + rnd(-6, 5), 0, 0, 0, rnd(0.7, 1), i % 2 ? 0 : 4, { floor: null })) },
    update(t, dt) {
      const h = local('handle'), o = local('open'), open = t > o; this.vy = open ? Math.max(9, this.vy * exp(-dt * 5.2)) : 62; this.y -= this.vy * dt; L.carry.set(0, -this.vy, -9); L.carryZ = 30; const y = this.y, z = 40 - t * 9, near = ramp(t, h - 0.28, h - 0.02); for (const g of this.g) g.vy = -62 + rnd(-2, 2)
      S.moon.target.position.set(0, y, z); S.moon.position.set(0, y, z).addScaledVector(W.moonDir, 60); beams(t, [[-17, -66, -0.1, 0.4, 1.2, 0], [19, -67, 0.1, 0.35, 1.0, 2], [70, -120, -0.2, 0.3, 0.8, 3]], 1.2)
      if (!open) {
        const P = falling(t, dt, 0, y, z, { spin: 8 * sin(t * 1.2), pitch: -78 }), k = near * (1 - 0), pull = ramp(t, h + 0.16, h + 0.32); P.handR[0] = lerp(P.handR[0], 0.10 + pull * 0.42, k); P.handR[1] = lerp(P.handR[1], 1.30 + pull * 0.16, k); P.handR[2] = lerp(P.handR[2], -0.24 - pull * 0.22, k); P.poleR = [0.9, -0.4, 0.1]; add(P, 'neck', -26 * k, 0, 0); add(P, 'head', -22 * k, -6 * k, 0); hero.set(P, low, 'none')
        cast.cane.visible = true; hero.world([0.05, 1.31, -0.20], cast.cane.position); if (pull > 0) hero.at('handR', cast.cane.position); cast.cane.quaternion.copy(hero.quat).multiply(euler(0, 0, 100 + pull * 40, q1))
        if (t < h) S.aim(p0.set(1.2 - t * 0.9, y + 4.2 - t * 0.5, z + 2.4), p1.set(0, y - 1.6 - t * 0.6, z - 1.9), 64, 0.16 - t * 0.2)
        else { if (!this.c) { this.c = 1; S.cut() } hero.world([0.72 - (t - h) * 0.25, 1.22, -1.28], p0); hero.world([0.10, 1.42, -0.12], p1); S.aim(p0, p1, 36, 0.3); hero.world([-0.5, 1.9, -1.0], p2); S.lamp(2, p2.x, p2.y, p2.z, 9, 0xbcd4ff, 0, 1); hero.world([0.9, 1.7, -0.7], p2); S.lamp(3, p2.x, p2.y, p2.z, 1.6, 0xffa050, 0, 1) }
        L.focus = t < h ? 5 : 1.42; L.aperture = t < h ? 0.2 : 0.03; cam.wob = t < h ? 2.4 : 0.9
      } else {
        const u = t - o, f = 1 - exp(-u * 7) * cos(u * 16) * 0.9; if (!this.o) { this.o = 1; S.cut(); S.shake(3, 3.2); this.cy = y + 1.2; chute.group.visible = true; E.flakes.vel.set(0, 10, 0); S.wind.set(0, 8, 0) }
        const sw = sin(u * 4.6) * 16 * exp(-u * 0.6); euler(sw * 0.7, 12, sw, q0); place(hero, 0, y, z, q0); const P = mix(FALL, HANG, ease.out(u * 4), hero.now), jerk = exp(-u * 5); add(P, 'footL', 0, -0.05 + jerk * 0.3 + 0.06 * sin(u * 9), -0.5 * jerk + 0.1 * sin(u * 7)); add(P, 'footR', 0, jerk * 0.2 + 0.06 * cos(u * 8), -0.36 * jerk - 0.1 * sin(u * 7)); add(P, 'head', -30 * jerk, 0, 0); hero.show(true); hero.set(P, back, 'none'); hero.at('armL', chute.hooks[0]); hero.at('armR', chute.hooks[1]); chute.hooks[0].y += 0.1; chute.hooks[1].y += 0.1
        chute.fill = clamp(f, 0.02, 1.08); chute.breathe = 1; chute.dir.set(sin(sw * D) * -0.5, 1, 0.12); chute.update(dt, 6.2); this.cy -= (22 * exp(-u * 2.2) + 9) * dt
        S.lamp(1, -3, y - 9, z + 8, 260, 0xbfd8ff, 0.004, 3); S.aim(p0.set(2.0, this.cy - 5.4, z + 3.4), p1.set(0, y + 3.4, z), 62, -0.14 + u * 0.1); L.focus = 7; L.aperture = 0.2; cam.wob = 1.4
      }
    },
  }
  // ---------- 13. into the trees ----------
  const LAND = { x: 0, z: 10.6 }
  const HITS = [['tree1', -1.0, 7.4, 18.4], ['tree2', 0.8, 4.9, 15.2], ['tree3', -0.4, 2.4, 12.6]]
  shots.crash = {
    enter() { ground({ center: [0, 4, 14], span: 16, places: [V(0, 4, 15), V(4, 3, 8)], mist: 0.02, moon: [0.30, 0.40, 0.86] }); land.dig.front.value = 1e3; this.n = 0; this.v = 0; S.moon.intensity = 2.6; S.sky.sun.setRGB(0.085, 0.105, 0.155); E.flakes.u.uAmt.value = 1 },
    update(t, dt) {
      path([[-0.2, 1.2, 14.5, 24.5], [0.12, ...HITS[0].slice(1)], [0.45, ...HITS[1].slice(1)], [0.78, ...HITS[2].slice(1)], [1.25, 0.1, 0.0, 10.4]], t, p1); const kick = (a) => (t > a ? exp(-(t - a) * 9) * sin((t - a) * 30) : 0), j = kick(0.12) + kick(0.45) + kick(0.78)
      euler(-20 - t * 60 + j * 26, 12 + j * 30, j * 34 - t * 20, q0); place(hero, p1.x, p1.y, p1.z, q0); const P = mix(HANG, FALL, 0.5 + 0.5 * sin(t * 9), hero.now), w = t * 15; add(P, 'handL', 0.12 * sin(w), 0.2 * cos(w), -0.3); add(P, 'handR', 0.1 * cos(w), 0.2 * sin(w), -0.34); add(P, 'footL', 0, 0.2 + 0.1 * sin(w), -0.4 + 0.2 * cos(w)); add(P, 'footR', 0, 0.12, -0.1 - 0.2 * cos(w)); add(P, 'spine', 14 + j * 16, j * 20, 0); add(P, 'head', -16, 0, 0); hero.held = 0; hero.show(true); hero.set(P, back, 'none')
      hero.at('armL', chute.hooks[0]); hero.at('armR', chute.hooks[1]); chute.group.visible = true; chute.fill = lerp(1, 0.45, ramp(t, 0.1, 0.9)); chute.dir.set(0.1 + j * 0.3, 1, 0.5 + t * 0.5); chute.update(dt, 6)
      while (this.n < 3 && t >= local(HITS[this.n][0])) { const [, x, y, z] = HITS[this.n++]; E.snow(x, y, z, 2.0, 22, 0, -1.5, -3, 3, -1); for (let i = 0; i < 7; i++) E.powder(x + rnd(-2, 2), y + rnd(0, 3), z + rnd(-1.5, 1.5), rnd(-1, 1), rnd(-3, 0), rnd(-2, 0.5), rnd(1.4, 2.4), 0.8, rnd(2, 3.4), 0.6, { grav: -4 }); for (let i = 0; i < 16; i++) E.chunk(x, y, z, rnd(-5, 5), rnd(-1, 5), rnd(-7, 1), rnd(0.03, 0.05), rnd(0.03, 0.05), rnd(0.35, 1.2), 2); S.shake(1.8, 5); land.shock(x, z, 0.5) }
      S.aim(p0.set(1.1 - t * 0.5, height(0.8, 4.6) + 1.0 - t * 0.35, 4.6 + t * 0.7), p2.copy(p1).add(p3.set(0, 0.9, 0)), 38, 0.05); cam.wob = 1.4; L.focus = p0.distanceTo(p1); L.aperture = 0.3
    },
  }
  // ---------- 14. black, breath, eyes ----------
  shots.wake = {
    enter() { ground({ center: [0, 4, 10], span: 14, places: [V(0, 2, 10)], lod: { near: 5.2, fine: 8, mid: 13, low: 50, far: 210, small: 6 }, mist: 0.03, moon: [-0.35, 0.80, 0.2] }); S.moon.intensity = 2.0; S.shake(6, 5); W.mistH = 6; hero.show(false); chute.group.visible = true; this.done = 0; land.woods.frame([[-2.7, 2.0, 10.5, -1.45, 0.05, 0.2, 1.25, 0], [2.7, 2.2, 10.2, 1.5, 0.05, -0.1, 1.2, 2], [2.6, 2.6, 9.0, 1.9, 0, 0.1, 1.2, 1]]) },
    update(t, dt) {
      const e = local('eyes'), a = t - e; L.fade = t < 0.1 ? 1 : t < e ? 0 : 1; L.flash = t < 0.07 ? 1 : 0; L.lids = t < e ? 0.0 : clamp(ramp(a, 0, 0.30) * 0.5 - ramp(a, 0.34, 0.44) * 0.44 + ramp(a, 0.5, 0.95) * 1.25, 0, 1.1)
      const b = sin(t * 2.6) * 0.02; const sw = lerp(-1, 1, ramp(a, 0.1, 1.1)); search(0, sw * 9, 7, 9, 1300, 0.09); L.sat = 0.8 + 0.25 * ramp(a, 0.2, 1); L.aperture = lerp(5, 0.20, ramp(a, 0.1, 0.8)); L.focus = 7
      chute.hooks[0].set(-0.6, 5.6, 7.8); chute.hooks[1].set(0.4, 6.0, 8.2); chute.fill = 0.55; chute.radius = 3; chute.dir.set(0.5, -0.32, -0.5); chute.breathe = 1; chute.update(dt * 0.4, 1.2); chute.radius = 4.2
      if (a > 0 && rnd(1) < 0.2) E.powder(rnd(-2, 2), rnd(5, 8), rnd(6, 10), 0, -0.8, 0, 2, 0.15, 0.6, 0.3); if (a > 0 && this.done++ === 0) for (let i = 0; i < 8; i++) E.powder(rnd(-0.4, 0.4), 1.1, 9.4 + rnd(-0.3, 0.3), rnd(-0.2, 0.2), rnd(0.2, 0.6), 0, 2, 0.2, 0.8, 0.15)
      S.aim(p0.set(0.05, height(0, 10.6) + 0.22 + b, 10.6), p1.set(-0.35 + a * 0.1, 9, 7.4 + a * 0.3), 66, 0.35 - a * 0.1); cam.wob = 1.2
    },
  }
  // ---------- 15. the crawl ----------
  // pulls against the clock: one and a half, flat under the light, then on. Every rest falls on a whole number.
  const PULLS = [[0, 0.62], [1.1, 2], [1.95, 2], [3.0, 3.24]], pulls = (t) => { let i = 0; while (i < 2 && t >= PULLS[i + 1][0]) i++; const [a, m] = PULLS[i], [b, n] = PULLS[i + 1]; return m + (n - m) * clamp((t - a) / (b - a), 0, 1.4) }
  shots.crawl = {
    enter() { ground({ center: [0, 0, 6], span: 11, places: [V(0, 0.4, 5), V(0, 0.4, 11)], mist: 0.03, moon: [0.42, 0.42, 0.80] }); S.moon.intensity = 2.1; S.hemi.intensity = 0.42; L.exposure = 1.0; this.eye = null; hero.winter.set({ snow: 1, damp: 1, cold: 1, frost: 0.75, wool: true }); hero.blink(0.45) },
    update(t, dt) {
      const a = local('sweep1'), still = ramp(t, a - 0.3, a - 0.1) * (1 - ramp(t, a + 0.6, a + 0.85)), n = pulls(t), z = crawl(hero, n, { still, gaze: 5 * (1 - still) + 3 * sin(t * 2.1) * (1 - still), turn: 5 * sin(t * 1.3 + 0.6) * (1 - still) })
      // the light comes down the lane from the gate, crosses his face and wanders off
      path([[0, 5.5, 0.5, 2.5], [a - 0.5, 3.2, 0.4, 4.4], [a, 0.5, 0.4, z - 0.6], [a + 0.5, -0.4, 0.4, z - 0.6], [a + 1.1, -4.5, 0.6, 6], [3.2, -9, 0.6, 9]], t, p2); search(0, p2.x, p2.y, p2.z, 700, 0.036); S.spot.position.set(2.2, 9.5, -30); W.spotAir = 0.012
      hero.gaze(dt, lerp(0.05, 0.32, ramp(t, 0.5, a - 0.2)) * (1 - ramp(t, a + 0.2, a + 0.9)) - 0.25 * ramp(t, a + 0.3, a + 1.0), 0.06, { tense: still * 0.7 }); cast.key.set(0, -0.75, 0.75, -0.55, 0xd6e2ff, 1.5) // a cool lamp from the front left, on him only
      // snow flies where the elbow lands and where the boot pushes
      const u = n % 1, side = Math.floor(n) % 2 ? 'L' : 'R', other = side === 'R' ? 'L' : 'R'; if (u > 0.42 && u < 0.66) { hero.at('fore' + side, p1); for (let i = 0; i < 3; i++) E.fleck(p1.x + rnd(-0.04, 0.04), p1.y - 0.02, p1.z, rnd(-0.5, 0.5), rnd(0.3, 1.2), rnd(-0.9, 0.2), 0.5, rnd(0.004, 0.012)) }
      if (u > 0.15 && u < 0.7 && still < 0.5) { hero.at('toe' + side, p1); if (rnd(1) < 0.8) E.fleck(p1.x, p1.y, p1.z, rnd(-0.4, 0.4), rnd(0.3, 1.0), rnd(0.2, 1.1), 0.5, rnd(0.004, 0.012)); hero.at('chest', p1); if (rnd(1) < 0.6) E.fleck(p1.x + rnd(-0.25, 0.25), p1.y - 0.05, p1.z - 0.35, rnd(-0.3, 0.3), rnd(0.1, 0.5), rnd(-0.6, -0.1), 0.4, rnd(0.003, 0.009)) }
      if (t % 1.05 < dt && still < 0.5) { hero.at('head', p1); for (let i = 0; i < 5; i++) E.powder(p1.x, p1.y - 0.01, p1.z - 0.2, rnd(-0.1, 0.1), rnd(0.05, 0.2), rnd(-0.6, -0.3), rnd(0.8, 1.4), 0.05, rnd(0.3, 0.5), 0.3, { grav: 0.15 }) }
      // from the front and a little above, so that the whole man and the furrow behind him are seen; the camera glides back with him
      const k = t / 3; hero.at('head', p2); (this.eye ||= p2.clone()).lerp(p2, 1 - exp(-dt * 2.5)); const e = this.eye; S.aim(p0.set(e.x - 1.02 - k * 0.22, e.y + 0.40 + k * 0.08, e.z - 1.22 + k * 0.20), p1.set(e.x + 0.10, e.y - 0.12, e.z + 0.34), 36, 0.03); cam.wob = 0.5; L.focus = p0.distanceTo(p2) + 0.02; L.aperture = 0.035
    },
  }
  // ---------- 16. the patrol ----------
  shots.patrol = {
    enter() { ground({ center: [0, 0, 2], span: 12, places: [V(0, 0.4, 5), V(0, 0.4, 0)], mist: 0.026, moon: [-0.74, 0.46, 0.42] }); S.moon.intensity = 2.3; S.fill.intensity = 0.6; L.exposure = 1.05
      reds.slice(0, 3).forEach((p, i) => { p.held = 0; p.show(true); const x = -4.6 - i * 1.7; p.startWalk(x, height(x, 1.8 + i * 0.35), 1.8 + i * 0.35, -Math.PI / 2, { sprinting: false }) }); hero.winter.set({ snow: 1, damp: 1, wool: true }) },
    update(t, dt) {
      const stop = local('stop'), turn = local('turn'), hear = local('hear'); crawl(hero, 7.55 + 0.45 * ramp(t, 0, 0.5), { still: ramp(t, 0.35, 0.8), gaze: 8 * (1 - ramp(t, 0.5, 0.9)) })
      reds.slice(0, 3).forEach((p, i) => { const a = p.actor, first = i === 0, v = 1.55 * (first ? 1 - ramp(t, stop - 0.1, stop + 0.25) : 1 - ramp(t, stop + 0.15 + i * 0.1, stop + 0.6)); a.velocity.set(v * 1.6, 0, 0); a.position.x += v * 1.6 * dt; a.position.y = height(a.position.x, a.position.z) - 0.05; a.yaw = -Math.PI / 2 + (first ? (ramp(t, turn, turn + 0.5) * -0.9) + ramp(t, hear, hear + 0.25) * 1.9 : ramp(t, hear + 0.1, hear + 0.35) * (i === 1 ? 1.5 : 1.2)); a.pitch = first ? -0.35 * ramp(t, turn, turn + 0.5) * (1 - ramp(t, hear, hear + 0.2)) + 0.45 * ramp(t, hear, hear + 0.3) : 0.4 * ramp(t, hear, hear + 0.3); p.walk(dt, phys) })
      hero.at('chest', p3); S.lamp(2, p3.x - 0.7, p3.y + 1.1, p3.z + 0.9, 1.5, 0x9fbcff, 0, 1)
      const u = (t - 1.9) / 1.6; search(1, lerp(9, -6, smooth(0.5 + u * 0.5)), 0.6, lerp(-1, 3.4, smooth(0.5 + u * 0.5)), 2000, 0.075)
      const k = t / 3.5; S.aim(p0.set(-0.62 + k * 0.10, height(-0.6, 6.9) + 0.46, 7.0 - k * 0.35), p1.set(-0.95 + k * 0.12, height(0, 2) + 0.66 + 0.22 * ramp(t, 1.6, 2.4), 1.8), 40, 0); cam.wob = 0.35; L.focus = lerp(1.8, 5.2, ramp(t, 0.5, 1.0)); L.aperture = 0.09
    },
  }
  // ---------- 17. it comes back, over the trees and straight at us ----------
  shots.back = {
    enter() { ground({ center: [0, 6, 6], span: 24, places: [V(0.5, 0.4, -4.4), V(0, 0.4, 8)], lod: { near: 3, fine: 5.5, mid: 11, low: 40, far: 210, shade: false, small: 11 }, mist: 0.022, moon: [-0.5, 0.42, -0.72] }); S.moon.intensity = 2.4; team.near = 3; team.cheap(true); this.n = 0; reds.slice(0, 3).forEach((p, i) => { p.held = 0; p.show(true); const x = 1.5 - i * 1.7; p.startWalk(x, height(x, 1.4), 1.4 + (i % 2) * 0.9, 0.3 - i * 0.25) }); team.group.visible = true },
    update(t, dt) {
      const over = local('over'), go1 = (over - t) * 38, x = -1.2 + go1 * 0.60 + sin(t * 3) * 0.4, z = 7 + go1 * 0.80, y = 8.8 + Math.max(0, go1) * 0.13 + Math.max(0, -go1) * 0.08; cast.fly(x, y, z, 37, lerp(-9, 5, ramp(t, over - 0.5, over + 0.2)), 9 * sin(t * 6)); team.parts.runnerR.visible = false; cast.burnt(1, 0.5); team.whip = 0.4; for (const d of team.deer) d.panic = 0.15; team.update(dt); ride(t, null, (i) => i === 0); cabin(10)
      cast.on(1.2, 1.1, 1.4, p1); E.burn(p1, dt, { rate: 130, s: 1.2, spread: 0.6, vx: 8, vz: 12, vy: 3, smoke: 0.7, grow: 4 }, this); S.lamp(0, p1.x, p1.y + 1.5, p1.z + 1, 1100 + 240 * sin(t * 50), 0xff7a22, 0.05, 3)
      const go = ramp(t, over - 0.3, over + 0.1); if (go > 0 && t < over + 0.35) for (let i = 0; i < 3; i++) { const X = rnd(-6, 6), Z = z - 8 + rnd(-6, 6); E.powder(X, rnd(5, 9), Z, rnd(-3, 3), rnd(-5, -1), rnd(-14, -4), rnd(1, 2), 1.2, 2.4, 0.4, { grav: -3 }) }
      if (this.n === 0 && t > over - 0.2) { this.n = 1; S.shake(2.8, 2.0); land.shock(0, 12, 1.1) }
      if (t > over - 0.1 && rnd(1) < 0.3) { cast.on(0, 0.6, 2.2, p1); E.gift(p1.x, p1.y, p1.z, rnd(-2, 2), -3, -42, 1.2, 3) }
      reds.slice(0, 3).forEach((p, i) => { const a = p.actor; a.yaw = lerp(0.3 - i * 0.25, 3.3 - i * 0.2, ramp(t, 0.05 + i * 0.07, 0.42 + i * 0.07)) + ramp(t, over + 0.05, over + 0.3) * 2.6; a.pitch = 0.75 * ramp(t, 0.2, 0.5); a.crouching = t > over - 0.28 + i * 0.05; a.velocity.set(0, 0, 0); p.walk(dt, phys) })
      S.aim(p0.set(0.5, height(0.5, -4.4) + 0.72, -4.4 - t * 0.2), p1.set(3.4 - 3.6 * ramp(t, 0.35, over + 0.2), height(0, 0) + 2.9 + 3.3 * ramp(t, over - 0.6, over + 0.1), 6), 54, 0.03); cam.wob = 0.9; L.focus = 7; L.aperture = 0.12
    },
  }
  // ---------- 18. the gate ----------
  const BOOMS = [['gate1', -11, 1.0, 1.1], ['gate2', 12, 1.0, 1.25], ['gate3', 0.5, 1.8, 2.5], ['gate4', -4, 5, 3.8]]
  shots.gate = {
    enter() { ground({ center: [0, 4, -40], span: 40, places: [V(0, 1.5, -13)], lod: { near: 4, fine: 8, mid: 15, low: 46, far: 420, shade: 'all' }, mist: 0.010, moon: [-0.5, 0.40, -0.75] }); this.n = 0; this.g = 0; W.mistH = 7; W.reach = 160
      const spots = [[-5, -52, 1.2], [4, -50, -0.8], [9, -56, 2.6]]; this.men = spots.map(([x, z, yaw], i) => { const p = reds[i]; p.held = 0; p.show(true); p.startWalk(x, height(x, z), z, yaw, { sprinting: true }); p.down = 0; return p }) },
    update(t, dt) {
      if (this.g < 9 && t > this.g * 0.13) { const [, x, , k] = BOOMS[Math.min(3, this.g >> 1)]; this.g++; E.gift(x + rnd(-2, 2), 15 + rnd(3), -57 + rnd(-3, 3) - k * 2, rnd(-1, 1), -16, -9, 1.6, 2.4) }
      while (this.n < 4 && t >= local(BOOMS[this.n][0])) { const [, x, y, k] = BOOMS[this.n++], z = this.n === 4 ? -78 : -61, g = height(x, z); E.boom(x, g + y, z, k, { ground: g, power: 1000, sparks: 90, chunks: 26, smoke: 1.1, air: 0.012 }); if (this.n === 3) land.shock(x, z, 1.25); p0.set(x, g + y, z).distanceTo(S.camera.position); const far = Math.hypot(x, z + 10); S.shake(0.5 + k * 0.75, 2.4, far / 340); if (k > 1.5) { E.ripple(x, g + y, z, { speed: 0.6, life: 0.9, a: 0.02 * k / 2, w: 0.05 }); this.f = 0.035 * k } if (this.n === 3) { land.breach(true); for (let i = 0; i < 30; i++) E.chunk(rnd(-5, 5), rnd(1, 7), -61, rnd(-9, 9), rnd(6, 22), rnd(4, 26), rnd(0.2, 0.9), rnd(0.1, 0.3), rnd(0.4, 1.8), S.pick([1, 3, 0, 3, 1]), i % 3 ? 0 : 1.6) }
        for (const p of this.men) if (!p.down && this.n >= 2 + this.men.indexOf(p) * 0.5) { p.down = 1; const a = p.actor; p.drop({ weaponId: 'airstrike', dir: V(a.position.x - x, 5, a.position.z - z).normalize(), point: null }) } }
      this.f = Math.max(0, (this.f || 0) - dt * 3); L.flash = this.f
      for (const p of this.men) { if (p.down) p.fall(dt, phys); else { const a = p.actor; a.velocity.set(-sin(a.yaw) * 4.6, 0, -cos(a.yaw) * 4.6); a.position.addScaledVector(a.velocity, dt); a.position.y = height(a.position.x, a.position.z); p.walk(dt, phys) } }
      if (t > 1.2) { E.burn(p1.set(rnd(-6, 6), 0.6, -61), dt, { rate: 70, s: 1.8, spread: 1.6, smoke: 0.6 }, this); S.lamp(0, 0, 3, -60, 900 * ramp(t, 1.2, 2) + 100 * sin(t * 31), 0xff7a26, 0.03, 4) }
      const sn = ramp(t, local('gate3') + 0.38, local('gate3') + 0.9); if (sn > 0 && sn < 1) for (let i = 0; i < 3; i++) E.powder(rnd(-7, 7), rnd(2, 6), rnd(-13, -9), 0, 0, 13, 1.4, 0.7, 2.6, 0.5)
      const k = t / 3.25; search(0, 6 - t * 4, 0, -30, 1100 * (1 - ramp(t, 1.1, 1.2)), 0.08); S.aim(p0.set(0.9 - k * 0.4, height(1, -11.6) + 1.15, -11.6 + k * 0.6), p1.set(-0.4, 5.6 + k * 1.6, -60), 35, 0); cam.wob = 0.7; L.focus = 50; L.aperture = 0.25
    },
  }
  // ---------- 19. he gets up ----------
  const fires = (t, dt, me, n = 1) => { for (const [x, y, z, s, i] of [[-4.5, 1, -61, 2.2, 0], [5, 0.8, -60, 1.8, 1], [1, 0.5, -64, 1.6, 2], [-5, 4, -92, 4.6, 3]]) { p3.set(x, y, z); me['b' + i] ||= {}; E.burn(p3, dt, { rate: 46 * n, s, spread: s * 0.7, smoke: 0.45, tone: 0.07, grow: 3.8 }, me['b' + i]) } S.lamp(0, 0, 4, -58, 2600 + 300 * sin(t * 23), 0xff7a26, 0.03, 5); S.lamp(1, -4, 14, -88, 6000 + 900 * sin(t * 17 + 1), 0xff6a1c, 0.012, 9) }
  shots.rise = {
    enter() { ground({ center: [0, 2, -2], span: 14, places: [V(0, 0.4, 3), V(0, 0.4, -6)], mist: 0.022, moon: [-0.5, 0.4, -0.75] }); land.breach(true); W.mistH = 6; W.reach = 140; S.moon.intensity = 1.8; S.fill.intensity = 0.7; S.rake.set(-0.95, 0.35, 0.4); this.pre = 1; land.dig.front.value = 1.25; hero.winter.set({ snow: 0.7, damp: 1, cold: 1, frost: 0.7, wool: true }) },
    update(t, dt) {
      if (this.pre) { this.pre = 0; for (let i = 0; i < 26; i++) { fires(0, 0.05, this, 1.4); S.P.update(0.05) } } fires(t, dt, this); // the recording of a real person getting up, from the push on both arms until he stands
      const X = land.lane(1), time = FROM + (TO - FROM) * t / 1.75 * (0.86 + 0.14 * t / 1.75), u = t / 1.75; hero.held = 0; hero.show(true); rise(hero, time, { x: X, z: 0.35, height }); hero.gaze(dt, 0, 0.1); cast.key.set(0, -0.75, 0.45, 0.55, 0xa9c0ff, 1.1); cast.key.set(1, 0.6, 0.3, -0.75, 0xff8a48, 1.4)
      if (u < 0.75) for (let i = 0; i < 3; i++) { hero.at(rnd(1) < 0.5 ? 'chest' : i ? 'foreL' : 'shinR', p1); E.fleck(p1.x + rnd(-0.2, 0.2), p1.y + rnd(-0.2, 0.1), p1.z + rnd(-0.1, 0.1), rnd(-0.3, 0.3), rnd(-0.6, 0.2), rnd(-0.2, 0.4), 0.7, rnd(0.004, 0.014)) }
      const k = t / 1.75; S.aim(p0.set(1.15 - k * 0.35, height(0.8, 4.2) + 0.46 + k * 0.10, 4.3 - k * 0.45), p1.set(0.02, height(0, 0) + 0.62 + k * 0.48, -0.6), 40); cam.wob = 0.5; L.focus = lerp(3.4, 4.0, k); L.aperture = 0.09; L.warmth = 1.1
    },
  }
  // ---------- 20. first person ----------
  shots.hands = {
    enter() { ground({ center: [0, 2, -10], span: 20, places: [V(0, 1, -6)], mist: 0.016, moon: [-0.5, 0.4, -0.75] }); land.breach(true); W.reach = 140; this.pre = 1; S.hands = true; S.fp?.start() },
    update(t, dt) {
      if (this.pre) { this.pre = 0; for (let i = 0; i < 26; i++) { fires(0, 0.05, this, 1.4); S.P.update(0.05) } } fires(t, dt, this); const k = t / 1.25; S.aim(p0.set(0, height(0, -6) + 1.62 + 0.02 * sin(t * 4), -6 - k * 0.35), p1.set(0.3, height(0, -14) + 2.4 - 0.4 * sin(clamp(k * 3.1, 0, 3.1)), -30), 50, 0); cam.wob = 0.5; L.focus = 40; L.aperture = 0.1; S.fp?.update(t, dt)
    },
  }
  // ---------- 21. the run ----------
  shots.run = {
    enter() {
      ground({ center: [0, 2, -26], span: 26, places: [V(0, 1, -14), V(0, 1, -30)], lod: { near: 4, fine: 8, mid: 16, low: 60, far: 420, shade: 'all' }, mist: 0.012, moon: [-0.5, 0.4, -0.75] }); land.breach(true); W.reach = 160; W.mistH = 6; this.pre = 1; this.n = 0; this.up = { L: true, R: true }
      hero.held = 0; hero.show(true); hero.startWalk(0.2, height(0.2, -10.6), -10.6, 0, { sprinting: true }); hero.actor.velocity.set(0, 0, -6.4); hero.winter.set({ snow: 0.42, damp: 1, cold: 1, frost: 0.6, wool: true }); hero.blink(1.1)
    },
    update(t, dt) {
      const a = hero.actor, v = 6.4, go = (d, k) => { a.velocity.set(sin(k * 0.9) * 0.4, 0, -v); a.sprinting = true; a.position.addScaledVector(a.velocity, d); a.position.y = height(a.position.x, a.position.z) - 0.04; hero.walk(d, phys) }
      if (this.pre) { this.pre = 0; for (let i = 0; i < 26; i++) { fires(0, 0.05, this, 1.4); S.P.update(0.05) } for (let i = 0; i < 20; i++) go(1 / 30, 0) } fires(t, dt, this); if (dt) go(dt, t)
      const B = [[0.25, -13, -44, 0.9], [0.8, 9, -40, 1.0], [1.72, -8, -62, 1.7], [2.9, 7, -66, 1.2], [3.8, 2, -58, 2.6]]; while (this.n < B.length && t >= B[this.n][0]) { const [, x, z, k] = B[this.n++], g = height(x, z); E.boom(x, g + 0.6, z, k, { ground: g, power: 1100, sparks: 60, chunks: 16, ring: 0 }); S.shake(this.n < 3 ? 0.45 : 0.6 + k * 0.8, 2.6, 0.05) }
      // every step breaks the crust: a ring where the foot lands, a spray behind when it leaves
      for (const s of ['L', 'R']) {
        hero.at('toe' + s, p1); const y = p1.y - height(p1.x, p1.z), was = this.up[s]; if (was && y < 0.045) { this.up[s] = false; for (let i = 0; i < 26; i++) { const w = rnd(6.28); E.fleck(p1.x + cos(w) * 0.06, p1.y, p1.z + sin(w) * 0.1, cos(w) * rnd(0.3, 1.1), rnd(0.5, 1.5), sin(w) * rnd(0.3, 1) - 0.6, 0.55, rnd(0.006, 0.020)) } for (let i = 0; i < 4; i++) E.powder(p1.x + rnd(-0.08, 0.08), p1.y + 0.04, p1.z, rnd(-0.9, 0.9), rnd(0.3, 0.9), rnd(-1.6, 0.2), rnd(0.5, 0.9), 0.07, rnd(0.35, 0.6), 0.6) }
        else if (!was && y > 0.085) { this.up[s] = true; for (let i = 0; i < 40; i++) E.fleck(p1.x + rnd(-0.06, 0.06), p1.y - 0.02, p1.z + rnd(0, 0.1), rnd(-0.7, 0.7), rnd(0.9, 2.7), rnd(0.2, 2.4), 0.75, rnd(0.006, 0.026)); for (let i = 0; i < 7; i++) E.powder(p1.x, p1.y, p1.z + 0.1, rnd(-0.5, 0.5), rnd(0.6, 2.0), rnd(-0.6, 1.4), rnd(0.6, 1.1), 0.07, rnd(0.4, 0.8), 0.62) }
      }
      if (t % 0.62 < dt) { hero.at('head', p1); for (let i = 0; i < 4; i++) E.powder(p1.x, p1.y - 0.02, p1.z - 0.18, rnd(-0.1, 0.1), rnd(0.05, 0.3), -v * 0.72, 0.55, 0.05, 0.42, 0.13) }
      // he comes towards us, low and close; he passes; we turn with him and rise, and there is the gate
      const k = t / 4.25, wide = ramp(t, 1.0, 2.1), P = a.position; path([[0, -1.45, 0.50, -3.3], [0.6, -1.85, 0.46, -1.75], [1.15, -2.05, 0.60, 0.45], [1.8, -1.35, 1.0, 2.7], [2.9, -0.35, 1.75, 5.6], [4.25, 0.15, 2.55, 9.2]], t, p0); p0.add(P); p0.y = Math.max(p0.y, height(p0.x, p0.z) + 0.34)
      p1.set(P.x, P.y + 1.02 - 0.20 * ramp(t, 0.3, 0.9), P.z - 0.25).lerp(p2.set(P.x * 0.6, P.y + 1.5 + k * 1.0, P.z - 7), wide); S.aim(p0, p1, lerp(38, 46, wide) + 9 * ramp(t, 0.35, 0.95) * (1 - ramp(t, 1.7, 2.6))); cam.wob = 1.4 - k; const far = p0.distanceTo(P); L.focus = lerp(far, 30, ramp(k, 0.55, 0.85)); L.aperture = 0.11 * (1 - ramp(k, 0.5, 0.9))
      const near = 1 - ramp(t, 1.3, 2.6); L.shutter = lerp(0.34, 0.13, near); cast.key.set(0, 0.10, 0.30, -0.95, 0xffb27a, 1.25 * near); cast.key.set(1, 0.65, 0.55, 0.55, 0x9db8ff, 1.3 * near + 0.3); hero.gaze(dt, 0, 0, { tense: 0.35 }); L.fade = 1 - ramp(t, 4.12, 4.25); L.flash = 0.4 * ramp(t, 3.81, 3.87) * (1 - ramp(t, 3.87, 4.15))
    },
  }
  return shots
}
