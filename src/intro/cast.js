import * as THREE from 'three'
import { createSleigh, propMaterial } from './sleigh.js'
import { chuteMaterial, candyMaterial } from './cloth.js'
import { Ropes } from './ropes.js'
import { Puppet, pose, mix, REST, B } from './pose.js'
import { createKey, winter, elder } from './winter.js'

// The actors: Santa's team, the squad, the patrol, and the parachute. Built once, used by every shot.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180, e = new THREE.Euler(), q = new THREE.Quaternion(), v = V(), { lerp, clamp } = THREE.MathUtils
export const euler = (x, y, z, out = new THREE.Quaternion(), order = 'YXZ') => out.setFromEuler(e.set(x * D, y * D, z * D, order))

/** A round parachute with candy stripes. fill: 0 a streamer, 1 open. */
export function createChute(S) {
  const G = 20, K = 7, M = 19, n = G * K * M, LONG = 5.1, g = new THREE.BufferGeometry(), idx = [], P = new Float32Array(n * 3), A = new Float32Array(n * 4)
  // every gore is sewn from its own cloth: corners of its own, K across and M from the top to the rim
  for (let i = 0; i < G; i++) for (let k = 0; k < K; k++) for (let j = 0; j < M; j++) { const o = ((i * K + k) * M + j) * 4; A[o] = i + Math.min(0.9999, k / (K - 1)); A[o + 1] = j / (M - 1) }
  for (let i = 0; i < G; i++) for (let k = 0; k < K - 1; k++) for (let j = 0; j < M - 1; j++) { const a = (i * K + k) * M + j, b = a + M; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(A, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(idx)
  const mat = chuteMaterial(LONG), mesh = new THREE.Mesh(g, mat), ropes = new Ropes(G * 6 + 20), group = new THREE.Group(); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh, ropes.mesh); S.scene.add(group)
  const c = { group, mesh, ropes, fill: 1, breathe: 0, t: 0, radius: 4.2, top: V(), dir: V(0, 1, 0), hooks: [V(), V()], swirl: 0 }
  const X = V(), Z = V(), U = V(), rim = Array.from({ length: G }, () => V()), w = V()
  /** hooks: the two shoulder points; the canopy stands `len` metres along dir. */
  c.update = (dt, len = 6.5) => {
    c.t += dt; const f = c.fill, R = lerp(0.35, c.radius, Math.pow(f, 1.3)) * (1 + c.breathe * Math.sin(c.t * 5) * 0.05), H = lerp(3.8, 2.5, f); U.copy(c.dir).normalize(); X.set(U.y, -U.x, 0); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, U)
    const mx = (c.hooks[0].x + c.hooks[1].x) / 2, my = (c.hooks[0].y + c.hooks[1].y) / 2, mz = (c.hooks[0].z + c.hooks[1].z) / 2
    for (let i = 0; i < G; i++) for (let k = 0; k < K; k++) for (let j = 0; j < M; j++) {
      const kk = k / (K - 1), a = ((i + kk) / G) * Math.PI * 2, u = j / (M - 1), mid = Math.pow(Math.sin(kk * Math.PI), 0.8), wrinkle = (1 - f) * (Math.sin(a * 5 + u * 7 + c.t * 26) * 0.28 + Math.sin(a * 23 - u * 9 + c.t * 17) * 0.10) + 0.010 * Math.sin(a * 60 + u * 5 + i) * u, th = lerp(0.05, 1.42, u), puff = 1 + mid * 0.075 * f
      const r = (f > 0.02 ? lerp(u * 0.4 + 0.1, Math.sin(th) * 1.02, Math.min(1, f * 1.2)) : 0.2) * R * puff * (1 + wrinkle), y = len + lerp((1 - u) * H, Math.cos(th) * H - H * 0.15, f) - mid * u * 0.22 * f + (1 - f) * Math.sin(c.t * 31 + u * 9) * 0.2, sw = Math.sin(c.t * 2.3 + a) * 0.06 * R * u
      const px = Math.cos(a) * r + sw, pz = Math.sin(a) * r, o = ((i * K + k) * M + j) * 3; A[o / 3 * 4 + 2] = 2 * Math.PI / G * Math.max(0.05, r); A[o / 3 * 4 + 3] = 1 - Math.min(1, f)
      P[o] = mx + X.x * px + U.x * y + Z.x * pz; P[o + 1] = my + X.y * px + U.y * y + Z.y * pz; P[o + 2] = mz + X.z * px + U.z * y + Z.z * pz; if (k === 0 && j === M - 1) rim[i].set(P[o], P[o + 1], P[o + 2])
    }
    g.attributes.position.needsUpdate = g.attributes.aC.needsUpdate = true; g.computeVertexNormals(); { const n = g.attributes.normal.array; for (let i = 0; i < G; i++) for (let j = 0; j < M; j++) { const a = ((i * K + K - 1) * M + j) * 3, b = (((i + 1) % G) * K * M + j) * 3; for (let k = 0; k < 3; k++) { const s = (n[a + k] + n[b + k]) / 2; n[a + k] = n[b + k] = s } } }
    ropes.begin(); for (let i = 0; i < G; i++) { const h = c.hooks[Math.cos((i / G) * Math.PI * 2) < 0 ? 0 : 1]; ropes.line(h, rim[i], { n: f < 0.6 ? 4 : 1, sag: (1 - f) * 0.3, sway: (1 - f) * Math.sin(c.t * 20 + i) * 0.4, w: 0.008, color: 0xcfd6e2 }) } ropes.end()
  }
  c.dispose = () => { g.dispose(); mat.dispose(); ropes.dispose() }
  S.show.chute = (on) => { group.visible = on }; return c
}

// ---------- poses ----------
export const SIT = pose({ hips: [0, 0.50, 0.06], hipsR: [-4, 0, 0], spine: [-8, 0, 0], chest: [-10, 0, 0], neck: [6, 0, 0], head: [4, 0, 0], footL: [-0.17, 0.095, -0.40], footR: [0.17, 0.095, -0.36], kneeL: [-0.3, 1, -0.5], kneeR: [0.3, 1, -0.5], poleL: [-0.9, -0.5, 0.3], poleR: [0.9, -0.5, 0.3], handL: [-0.12, 0.62, -0.42], handR: [0.12, 0.62, -0.34] })
export const FALL = pose({ hipsR: [10, 0, 0], spine: [12, 0, 0], chest: [10, 0, 0], neck: [22, 0, 0], head: [24, 0, 0], handL: [-0.62, 1.52, 0.10], handR: [0.62, 1.52, 0.10], poleL: [-0.4, -1, 0.4], poleR: [0.4, -1, 0.4], footL: [-0.26, 0.30, 0.42], footR: [0.26, 0.30, 0.42], kneeL: [-0.35, 0, -1], kneeR: [0.35, 0, -1], footLR: [-55, 10, 0], footRR: [-55, -10, 0] })
export const HANG = pose({ hipsR: [8, 0, 0], spine: [-4, 0, 0], chest: [-6, 0, 0], neck: [6, 0, 0], head: [10, 0, 0], handL: [-0.24, 1.86, -0.06], handR: [0.24, 1.86, -0.06], poleL: [-1, -0.4, -0.2], poleR: [1, -0.4, -0.2], handLR: [40, 0, 0], handRR: [40, 0, 0], footL: [-0.13, 0.16, -0.08], footR: [0.13, 0.22, 0.12], footLR: [-30, 6, 0], footRR: [-38, -6, 0] })
export const PRONE = pose({ hips: [0, 0.97, 0], hipsR: [4, 0, 0], spine: [10, 0, 0], chest: [12, 0, 0], neck: [26, 0, 0], head: [30, 0, 0], handL: [-0.30, 1.66, -0.30], handR: [0.26, 1.62, -0.28], poleL: [-1, 0.3, -0.5], poleR: [1, 0.3, -0.5], footL: [-0.17, 0.10, 0.03], footR: [0.17, 0.10, 0.03], footLR: [-62, 25, 0], footRR: [-62, -25, 0], kneeL: [-0.6, 0, -0.5], kneeR: [0.6, 0, -0.5] })
export const KNEEL = pose({ hips: [0, 0.52, 0.10], hipsR: [-14, 0, 0], spine: [-10, 0, 0], chest: [-6, 0, 0], neck: [14, 0, 0], head: [10, 0, 0], footL: [-0.14, 0.095, -0.30], footR: [0.15, 0.13, 0.52], footRR: [-58, -6, 0], kneeL: [-0.15, 0.6, -1], kneeR: [0.2, -0.4, -1], handL: [-0.2, 0.75, -0.42], handR: [0.2, 0.7, -0.30] })
export const STAND = pose({ hips: [0, 0.93, 0], spine: [-6, 0, 0], chest: [-6, 0, 0], neck: [6, 0, 0], head: [4, 0, 0], footL: [-0.14, 0.095, -0.22], footR: [0.15, 0.095, 0.20], footLR: [0, 10, 0], footRR: [0, -28, 0], handL: [-0.18, 1.2, -0.42], handR: [0.16, 1.15, -0.2] })

/** Puts a puppet's hips at a world point. */
export const place = (p, x, y, z, quat) => { p.quat.copy(quat); p.pos.set(0, 0.97, 0).applyQuaternion(quat).multiplyScalar(-1); p.pos.x += x; p.pos.y += y; p.pos.z += z; return p }

export function createCast(S, sleighModel) {
  const { ctx, scene } = S, prop = propMaterial(), people = [], key = createKey()
  const team = createSleigh(sleighModel, { pairs: 4, material: prop }); scene.add(team.group); for (const m of new Set(team.santa.near.map((o) => o.material))) if (['suit', 'face', 'wool'].includes(m.name)) elder(m, m.name, key)
  const actor = (o) => { const f = ctx.soldiers.figure(o), p = new Puppet(f); scene.add(f.mesh, f.gun); p.team = o.team; p.winter = winter(f, key); p.gaze = (dt, yaw = 0, pitch = 0, o = {}) => f.face?.update(dt, { look: [yaw, pitch], ...o }); p.blink = (at) => { if (f.face) { f.face.t = 0; f.face.next = at } }; p.show(false); people.push(p); return p }
  const hero = actor({ team: 'blue', look: 0, weaponId: 'ar' }), squad = [['smg', 1], ['ar', 2], ['shotgun', 3], ['sniper', 0]].map(([weaponId, look]) => actor({ team: 'blue', look, weaponId }))
  const reds = [['ar', 0], ['smg', 1], ['shotgun', 2], ['ar', 3], ['smg', 0]].map(([weaponId, look]) => actor({ team: 'red', look, weaponId })), chute = createChute(S)
  // the handle he pulls: a candy cane on the chest strap
  const cane = new THREE.Group(); { const pts = []; for (let i = 0; i <= 8; i++) pts.push(V(0, -0.09 + i * 0.018, 0)); for (let i = 1; i <= 8; i++) { const a = Math.PI - (i / 8) * Math.PI; pts.push(V(0.032 + Math.cos(a) * 0.032, 0.054 + Math.sin(a) * 0.032, 0)) } const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, 60, 0.012, 14); cane.add(new THREE.Mesh(g, candyMaterial())) } cane.visible = false; scene.add(cane)
  const cast = {
    team, hero, squad, reds, chute, prop, cane, people, key, base: { pos: V(), quat: new THREE.Quaternion() },
    /** Places the whole team: position of the sleigh, heading, climb and roll in degrees. */
    fly(x, y, z, yaw = 0, pitch = 0, roll = 0) { team.group.position.set(x, y, z); euler(pitch, yaw, roll, team.group.quaternion); team.group.updateMatrixWorld(true) },
    /** A point of the sleigh in the world. */
    on(x, y, z, out = V()) { return team.sleigh.localToWorld(out.set(x, y, z)) },
    /** The hole and the soot at the back right, 0 whole .. 1 burnt; heat: glowing edges. */
    burnt(k, heat = 0) { const u = team.u; if (!u.uSoot) return; u.uSoot.value = k; u.uHeat.value = heat; u.uHit.value.set(0.92, 0.74, 1.62, 1.25) },
    /** Seats a puppet: place in the sleigh, yaw in degrees. */
    seat(p, x, z, yaw, y = 0.70) { team.sleigh.localToWorld(p.pos.set(x, y, z)); team.sleigh.getWorldQuaternion(p.quat).multiply(euler(0, yaw, 0, q)); return p },
    dispose() { for (const p of people) p.winter.dispose(); team.dispose(); chute.dispose(); cane.children[0].geometry.dispose(); cane.children[0].material.dispose() },
  }
  S.show.cast = (on) => { if (!on) { key.off(); for (const p of people) p.winter.set(); team.group.visible = false; for (const p of people) p.show(false); cane.visible = false; chute.group.visible = false; team.sleigh.rotation.set(0, 0, 0); team.sleigh.position.set(0, 0, 0); for (const n of ['runnerL', 'runnerR']) { const r = team.parts[n]; r.visible = true; r.position.set(0, 0, 0); r.rotation.set(0, 0, 0) } for (const d of team.deer) { d.panic = d.look = 0; d.pos.set(0, 0, 0) } team.cheap(false); Object.assign(team, { near: 9, bend: 0, climb: 0, bob: 1, whip: 0, speed: 1, reins: 1, lean: 0, roll: 0, nod: 0, turn: 0, haul: 0 }); prop.userData.u.uGlow.value = 1; cast.burnt(0) } }
  return cast
}
export { V, D, B, pose, mix, REST }
