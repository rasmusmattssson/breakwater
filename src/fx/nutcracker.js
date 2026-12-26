import * as THREE from 'three'
import { F, ALONG } from './particles.js'
import { SNOW, DUST } from './impacts.js'

// What comes off the nutcracker: splinters and chips of paint where a bullet goes in, sparks from the key, steam from barrels that run hot, dust and
// snow under its feet, and a cloud with half a joiner's shop in it when it falls apart. Only through the pools that are there: no draw call of its own.
const rnd = (a, b) => a + Math.random() * (b - a)
const WOOD = [0.58, 0.41, 0.25], OLD = [0.34, 0.22, 0.13], COAT = { blue: [0.05, 0.17, 0.42], red: [0.42, 0.04, 0.05] }, BRASS = [0.78, 0.55, 0.22], WHITE = [0.8, 0.78, 0.72], STEAM = [1.12, 1.08, 1.03]
const PLACE = { plume: [0, 2.12, -0.2], hat: [0, 1.9, 0], beard: [0, 1.5, -0.2], epauletL: [-0.37, 1.5, 0], epauletR: [0.37, 1.5, 0], foreL: [-0.34, 1.12, -0.12] }

export function createNutFx(ctx, { world, I, sunAt, later }) {
  const { events } = ctx, D = world.data, p = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), far = (v) => v.distanceTo(ctx.camera.position)
  /** Splinters and paint: long ones of raw wood, flat ones in the colour of the coat. */
  function splinters(x, y, z, count, team, floor, speed = 4.4, spread = 0.9) {
    I.chips(x, y, z, Math.ceil(count * 0.6), 0.013, speed, Math.random() < 0.3 ? OLD : WOOD, 3.4, { flat: 0.55, long: rnd(4, 8), floor, spread, drag: 0.5 })
    I.chips(x, y, z, Math.round(count * 0.4), 0.021, speed * 0.7, COAT[team] || WOOD, 3, { flat: 0.16, long: rnd(1, 1.8), floor, spread, drag: 1.4 })
  }
  function cloud(x, y, z, count, size, a, c, sun, along = 0.9) { for (let i = 0; i < count; i++) I.puff(x, y, z, { along: rnd(0.3, 1.4) * along, side: 0.9, s0: size * 0.25, s1: size * rnd(0.7, 1.2), life: rnd(0.7, 1.6), a, c, sun, grav: -0.35, drag: 3.6, thick: i === 0, soft: 0.12 }) }

  events.on('damage', later(({ victim: a, point, dir, part, weaponId, amount }) => {
    if (a.kind !== 'nutcracker' || weaponId === 'fall' || !point) return; const d = far(point); if (d > 70) return
    n.copy(dir || up).multiplyScalar(-1); if (n.lengthSq() < 0.3) n.set(0, 0, 1); I.basis(n.normalize()); const x = point.x + n.x * 0.03, y = point.y + n.y * 0.03, z = point.z + n.z * 0.03, lod = d > 32 ? 0.4 : 1, floor = a.position.y + 0.01
    if (weaponId === 'frag' || weaponId === 'airstrike' || weaponId === 'firework') { I.basis(up); splinters(a.position.x, a.position.y + 1.1, a.position.z, 26 * lod, a.team, floor, 7, 1.6); return }
    if (part === 'key') { // you see at once that this is the place
      I.glow(x, y, z, 0.34, 0.07, 9, 6, 2.2); for (let i = 0; i < 16 * lod; i++) I.spark(x, y, z, n.x + rnd(-0.9, 0.9), n.y + rnd(-0.5, 1), n.z + rnd(-0.9, 0.9), rnd(2, 8), rnd(0.18, 0.6), { floor, w: rnd(0.008, 0.018) })
      I.chips(x, y, z, 3, 0.012, 4, BRASS, 3, { flat: 0.5, floor }); return
    }
    const sun = sunAt(point, n), k = Math.min(1.5, 0.6 + amount / 60), o = I.puff(x, y, z, { along: rnd(2.6, 4.6), side: 0.7, s0: 0.04, s1: 0.34 * k, life: rnd(0.28, 0.44), a: 0.8, c: DUST.wood, sun, grav: -1.2, drag: 6, soft: 0.04 }); D[o + F.mode] = ALONG; D[o + F.stretch] = 0.08
    if (d < 40) I.puff(x, y, z, { along: 0.9, side: 0.6, s0: 0.06, s1: 0.46 * k, life: 0.8, a: 0.42, c: DUST.wood, sun, grav: -0.3, soft: 0.06 }); splinters(x, y, z, rnd(6, 10) * k * lod, a.team, floor)
  }))

  events.on('nutcracker:part', later(({ actor: a, part }) => {
    const q = PLACE[part] || PLACE.beard, s = Math.sin(a.yaw), c = Math.cos(a.yaw); p.set(a.position.x + q[0] * c + q[2] * s, a.position.y + q[1], a.position.z - q[0] * s + q[2] * c); if (far(p) > 60) return
    I.basis(up); cloud(p.x, p.y, p.z, 4, 0.7, 0.55, DUST.wood, sunAt(p, null)); splinters(p.x, p.y, p.z, 18, a.team, a.position.y + 0.01, 4.2, 1.3); if (part[0] === 'e') I.chips(p.x, p.y, p.z, 8, 0.014, 3.4, BRASS, 4, { flat: 0.5, long: 2.4, floor: a.position.y + 0.01, spread: 1.3 }); if (part === 'beard') I.chips(p.x, p.y, p.z, 8, 0.018, 3, WHITE, 4, { flat: 0.4, long: 4, floor: a.position.y + 0.01 })
  }))

  events.on('nutcracker:fall', later(({ actor: a, position: q, blast }) => { // sawdust runs out of the joints
    if (far(q) > 70) return; I.basis(up); const sun = sunAt(p.copy(q).setY(q.y + 1), null); for (const [x, y] of [[-0.14, 0.5], [0.14, 0.5], [-0.37, 1.42], [0.37, 1.42], [0, 1.55]]) cloud(q.x + x * Math.cos(a.yaw), q.y + y, q.z - x * Math.sin(a.yaw), blast ? 3 : 1, blast ? 1.3 : 0.45, 0.55, DUST.wood, sun, blast ? 3 : 0.5); if (blast) splinters(q.x, q.y + 1, q.z, 40, a.team, q.y + 0.01, 7.5, 1.7)
  }))
  events.on('nutcracker:burst', later(({ position: q }) => {
    if (far(q) > 80) return; I.basis(up); const sun = sunAt(p.copy(q).setY(q.y + 0.4), null), white = I.snowy(q), floor = q.y - 0.3
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + rnd(-0.3, 0.3), o = I.puff(q.x + Math.cos(a) * 0.35, q.y - 0.1, q.z + Math.sin(a) * 0.35, { along: rnd(0.2, 0.9), side: 0.3, s0: 0.3, s1: rnd(1, 1.7), life: rnd(0.9, 1.9), a: 0.62, c: white && i % 2 ? SNOW : DUST.wood, sun, grav: -0.3, drag: 3, thick: i % 3 === 0, soft: 0.2 }); D[o + F.vx] += Math.cos(a) * 2.4; D[o + F.vz] += Math.sin(a) * 2.4 }
    splinters(q.x, q.y, q.z, 34, null, floor, 5, 1.6); I.chips(q.x, q.y, q.z, 12, 0.013, 4.6, BRASS, 5, { flat: 0.5, floor, spread: 1.5 })
  }))

  events.on('nutcracker:steam', later(({ position: q, k }) => {
    if (far(q) > 60) return; I.basis(up); const sun = sunAt(q, null); for (let i = 0; i < 2; i++) I.puff(q.x + rnd(-0.05, 0.05), q.y + 0.04, q.z + rnd(-0.05, 0.05), { along: rnd(0.7, 1.7), side: 0.16, s0: 0.10, s1: rnd(0.45, 0.85), life: rnd(1.1, 1.9), a: 0.95 * k, c: STEAM, sun, grav: 0.7, drag: 1.3, soft: 0.05, thick: true })
  }))
  events.on('footstep', later(({ actor: a, heavy, surface }) => { // a tonne comes down: a ring of what lies there
    if (!heavy || surface === 'water') return; const q = a.position; if (far(q) > 40) return; const white = I.snowy(q), sun = sunAt(p.copy(q).setY(q.y + 0.2), null), m = a.march, side = (m?.foot || 1) * 0.14, x = q.x - Math.cos(a.yaw) * side - Math.sin(a.yaw) * 0.3, z = q.z + Math.sin(a.yaw) * side - Math.cos(a.yaw) * 0.3
    I.basis(up); for (let i = 0; i < 6; i++) { const b = i / 6 * 6.28 + rnd(-0.4, 0.4), o = I.puff(x + Math.cos(b) * 0.14, q.y + 0.04, z + Math.sin(b) * 0.14, { along: rnd(0.15, 0.5), side: 0.15, s0: 0.08, s1: rnd(0.4, 0.65), life: rnd(0.5, 0.95), a: white ? 0.62 : 0.34, c: white ? SNOW : DUST[surface] || DUST.concrete, sun, grav: -0.2, drag: 4, soft: 0.12 }); D[o + F.vx] += Math.cos(b) * 1.5; D[o + F.vz] += Math.sin(b) * 1.5 }
    if (white) I.chips(x, q.y + 0.04, z, 4, 0.03, 2, SNOW, 1.4, { floor: q.y, spread: 1.4 })
  }))
}
