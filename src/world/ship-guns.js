import * as THREE from 'three'
import { S, GREY } from './ship-skin.js'

// The two gun turrets: how they turn, tilt and kick. The model comes from blender/ship_gun.py.
//   turn    angle from straight outwards (0) over the quay side (90 = across the quay) to nearly inwards. They never swing over the sea side or past the ends.
//   tilt    never below lowest(turn), so that the barrels clear the head of somebody who stands on a box, and never above highest(turn), where containers hang.
// aim(point) both turn towards a point, aim(null) back to rest. fired(i) kicks the barrel that was next. muzzles[i] is always the barrel that fires next.
const D = Math.PI / 180, PIVOT = [0.75, 2.12, 1.0], MUZZLE = 4.5, TURN = [-4 * D, 155 * D], REST = 5 * D, SPIN = 2.5, PUSH = 10, KICK = 0.36
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const lowest = (turn) => REST + 23 * D * step(3 * D, 17 * D, turn) - 14 * D * step(66 * D, 84 * D, turn) // the hump: somebody may stand on the ammunition box there (tools/ship/sweep.mjs)
export const highest = (turn) => 33 * D - 17.5 * D * step(66 * D, 86 * D, turn)

export function createGuns({ centres, consoleAt }) {
  const V = () => new THREE.Vector3(), T = centres.map((c, i) => ({ c, s: Math.sign(c.x), turn: 0, v: 0, tilt: REST, w: 0, goal: 0, up: REST, next: i ? 1 : 0, kick: [0, 0], out: [0, 0], house: new THREE.Matrix4(), gun: [new THREE.Matrix4(), new THREE.Matrix4()], tube: [new THREE.Matrix4(), new THREE.Matrix4()], still: false }))
  const muzzles = T.map(V), directions = T.map(V), m = new THREE.Matrix4(), q = V(); let sets = null
  /** Moves x towards goal with a top speed and a soft start and stop. */
  const drive = (t, x, v, goal, max, push, dt) => { const e = goal - t[x], want = Math.sign(e) * Math.min(max, Math.sqrt(2 * push * 0.8 * Math.abs(e))); t[v] += Math.max(-push * dt, Math.min(push * dt, want - t[v])); if (Math.abs(e) < 0.002 && Math.abs(t[v]) < 0.08) { t[x] = goal; t[v] = 0 } else t[x] += t[v] * dt }
  const place = (t, i) => {
    t.house.makeRotationY(Math.atan2(-t.s * Math.cos(t.turn), Math.sin(t.turn))).setPosition(t.c)
    for (let j = 0; j < 2; j++) { t.gun[j].makeRotationX(t.tilt + t.out[j] * 0.035).setPosition((j ? 1 : -1) * PIVOT[0], PIVOT[1], -PIVOT[2]).premultiply(t.house); t.tube[j].copy(t.gun[j]).multiply(m.makeTranslation(0, 0, t.out[j] * KICK)) }
    const g = t.gun[t.next]; muzzles[i].set(0, 0, -MUZZLE).applyMatrix4(g); directions[i].set(0, 0, -1).transformDirection(g)
  }
  T.forEach(place)
  const api = {
    muzzle: muzzles[1], muzzles, directions, console: consoleAt, turrets: T,
    aim(point) {
      for (const t of T) {
        if (!point) { t.goal = 0; t.up = REST; continue }
        q.copy(point).sub(t.c); const a = Math.atan2(-q.z, t.s * q.x); t.goal = a < TURN[0] ? (a < -Math.PI / 2 ? TURN[1] : TURN[0]) : Math.min(a, TURN[1]); t.up = (11 + Math.hypot(q.x, q.z) * 0.22) * D
      }
    },
    fired(i) { const t = T[i % 2]; if (!t) return; t.kick[t.next] = 1e-4; t.next = 1 - t.next; t.still = false },
    /** Turns, tilts, kicks. Costs nothing while both stand still. */
    update(dt, camera) {
      if (dt > 0.1) dt = 0.1
      for (let i = 0; i < 2; i++) {
        const t = T[i], far = sets && t.c.distanceToSquared(camera.position) > 26 * 26; if (t.still && t.goal === t.turn && t.up === t.asked && far === t.far) continue
        let need = 0; for (let k = 0; k <= 8; k++) need = Math.max(need, lowest(t.turn + (t.goal - t.turn) * k / 8)) // lift first, then swing
        const way = Math.sign(t.goal - t.turn), ready = t.tilt >= lowest(t.turn + way * 5 * D) - 0.01 || t.tilt >= highest(t.turn) - 0.03; drive(t, 'turn', 'v', t.goal, ready ? SPIN : 0.35, PUSH, dt); drive(t, 'tilt', 'w', Math.min(highest(t.turn), Math.max(need, t.up)), 1.7, 14, dt); t.tilt = Math.min(highest(t.turn), Math.max(lowest(t.turn), t.tilt))
        for (let j = 0; j < 2; j++) if (t.kick[j] > 0) { const k = (t.kick[j] += dt); t.out[j] = k < 0.05 ? k / 0.05 : k < 0.12 ? 1 : 1 - step(0.12, 0.95, k); if (k > 0.95) t.kick[j] = t.out[j] = 0 }
        place(t, i); t.asked = t.up; t.far = far; t.still = t.v === 0 && t.w === 0 && t.turn === t.goal && t.kick[0] === 0 && t.kick[1] === 0; api.dirty = true
      }
      if (sets && api.dirty) { api.dirty = false; show() }
    },
    /** A turret nobody looks at is not drawn. */
    look(view) { if (!sets || !sets[0].house.frustumCulled) return; let changed = false; for (const t of T) { ball.center.set(t.c.x, 5, t.c.z); const hid = !view.intersectsSphere(ball); if (hid !== !!t.hid) { t.hid = hid; changed = true } } if (changed) show() },
    mount(parts, material, group) {
      const make = (n, k) => { const mesh = new THREE.InstancedMesh(parts[n], material, k); mesh.name = 'ship ' + n; mesh.receiveShadow = true; mesh.frustumCulled = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, centres[0].z), 32); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh); return mesh }
      sets = [false, true].map((far) => ({ house: make(far ? 'houseFar' : 'house', 2), gun: make(far ? 'gunFar' : 'gun', 4), tube: make(far ? 'tubeFar' : 'tube', 4) })); api.dirty = true; return sets
    },
  }
  const ball = new THREE.Sphere(new THREE.Vector3(), 6.8), show = () => { sets.forEach((s, f) => { let n = 0, b = null; for (const t of T) if (!!t.far === !!f && !t.hid) { s.house.setMatrixAt(n, t.house); for (let j = 0; j < 2; j++) { s.gun.setMatrixAt(n * 2 + j, t.gun[j]); s.tube.setMatrixAt(n * 2 + j, t.tube[j]) } n++; b = t } for (const [k, c] of [['house', 1], ['gun', 2], ['tube', 2]]) { const e = s[k]; e.count = n * c; e.visible = n > 0; e.instanceMatrix.needsUpdate = true; if (n === 1) { e.boundingSphere.center.set(b.c.x, 4, b.c.z); e.boundingSphere.radius = 6.5 } else { e.boundingSphere.center.set(0, 4, b ? b.c.z : 0); e.boundingSphere.radius = 32 } } }) }
  return api
}

/** Takes the parts out of a loaded scene and gives them the values per point that the ship's material reads. -> { name: BufferGeometry } */
export function bakedParts(gltf, layer, { snow = 1, tint = GREY } = {}) {
  const out = {}, c = new THREE.Color(tint), v = new THREE.Vector3(), nm = new THREE.Matrix3(); gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return; const name = (o.parent?.isMesh === undefined && /^[a-zA-Z]+$/.test(o.parent?.name || '') && !/Root$|^Scene$/.test(o.parent.name) ? o.parent.name : o.name).replace(/[._]\d+$/, ''), g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, n = P.count
    const p = new Float32Array(n * 3), q = new Int8Array(n * 4), u = new Float32Array(n * 2), t = new Uint8Array(n * 4), s = new Float32Array(n * 4), e = new Float32Array(n * 4).fill(9); nm.getNormalMatrix(o.matrixWorld)
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); p.set([v.x, v.y, v.z], i * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); q.set([v.x * 127, v.y * 127, v.z * 127, 0], i * 4); u[i * 2] = U.getX(i); u[i * 2 + 1] = 1 - U.getY(i); t.set([Math.sqrt(c.r) * 255, Math.sqrt(c.g) * 255, Math.sqrt(c.b) * 255, 255], i * 4); s.set([layer, 0, 0, snow], i * 4) }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.BufferAttribute(q, 4, true)); b.setAttribute('uv', new THREE.BufferAttribute(u, 2)); b.setAttribute('aTint', new THREE.BufferAttribute(t, 4, true)); b.setAttribute('aSurf', new THREE.BufferAttribute(s, 4)); b.setAttribute('aEdge', new THREE.BufferAttribute(e, 4)); b.setIndex(g.index); b.computeBoundingSphere(); b.computeBoundingBox(); out[name] = b; g.dispose()
  }); return out
}
/** Puts a finished part into a builder, so that it is drawn together with everything else there. */
export function stamp(b, geo, matrix, { snow, tint, glow = 0 } = {}) {
  const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, S_ = geo.attributes.aSurf, C = tint === undefined ? null : new THREE.Color(tint), T = geo.attributes.aTint, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), first = b.count
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(matrix); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(U.getX(i), U.getY(i)); if (C) b.c.push(C.r, C.g, C.b); else b.c.push(T.getX(i) ** 2, T.getY(i) ** 2, T.getZ(i) ** 2); b.s.push(S_.getX(i), 0, glow, snow ?? S_.getW(i)); b.e.push(9, 9, 9, 9) }
  for (let i = 0; i < geo.index.count; i++) b.i.push(first + geo.index.getX(i)); return b
}
