// Runs in the page: closes a hand round a gun part until the skin touches, and measures how well a hand holds something.
import * as THREE from 'three'
import { Field, Skin } from '/tools/hands/field.js'
const V3 = THREE.Vector3, V = new V3(), V2 = new V3(), V4 = new V3(), PALM = new V3(0, -0.0155, -0.06)

/** Where the body is a slotted tube, forward from the grip. */
const HOLLOW = { ar: [0.165, 0.42], smg: [0.13, 0.31], sniper: [0.16, 0.5], shotgun: [-0.39, -0.03], dmr: [0.18, 0.432], lmg: [0.25, 0.43] }
export class Bench {
  constructor(H, buildWeaponMesh, handMaterial) { this.H = H; this.build = buildWeaponMesh; this.arms = {}; this.guns = {}; this.mat = new THREE.MeshBasicMaterial() }
  arm(side) { if (!this.arms[side]) { const a = new this.H.Arm(side, this.mat); this.arms[side] = { a, skin: new Skin(a) } } return this.arms[side] }
  /** Fields of the gun's parts, each in its own rest space. */
  gun(id) {
    if (this.guns[id]) return this.guns[id]
    if (this.things?.[id]) { const m = this.things[id](), F = {}; m.updateMatrixWorld(true); m.traverse((p) => { if (p.isMesh && (p.name !== 'pin')) F[p.name === id ? 'body' : p.name] = { f: new Field([{ geo: p.geometry, matrix: new THREE.Matrix4() }], 0.001), p, inv: new THREE.Matrix4() } }); return (this.guns[id] = { m, F }) }
    const m = this.build(id, { detail: 'view' }), F = {}; m.position.set(0, 0, 0); m.updateMatrixWorld(true)
    const b = m.userData.info.belt // the belt as it lies in the gun
    if (b) { const p = new THREE.Object3D(); m.add(p); F.round = { p, inv: new THREE.Matrix4(), f: new Field(b.laid.slice(0, 8).map(([x, y]) => ({ geo: m.userData.parts.round.geometry, matrix: new THREE.Matrix4().makeTranslation(x, y, -b.f) })), 0.0012) } }
    for (const [n, p] of Object.entries(m.userData.parts)) if (p.isMesh && !p.isInstancedMesh) F[n] = { f: new Field([{ geo: p.geometry, matrix: new THREE.Matrix4() }], n === 'body' ? 0.0016 : 0.0012, null, n === 'body' ? HOLLOW[id] : n === 'pump' ? [0.12, 0.42] : null), p, inv: new THREE.Matrix4() }
    return (this.guns[id] = { m, F })
  }
  /** The other hand, as it stands now, as a solid thing. */
  skinField(side) {
    const { a, skin } = this.arm(side), g = a.mesh.geometry, P = new Float32Array(g.attributes.position.count * 3), v = new V3(); for (let i = 0; i < P.length / 3; i++) { if (g.attributes.aSurf.getX(i) > 2.5) continue; skin.point(i, v); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z }
    const I = []; for (let t = 0; t < g.index.count; t += 3) if (g.attributes.aSurf.getX(g.index.getX(t)) < 0.5) I.push(g.index.getX(t), g.index.getX(t + 1), g.index.getX(t + 2))
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(I); return new Field([{ geo, matrix: new THREE.Matrix4() }], 0.0014)
  }
  /** Distance function in the gun's space. parts: which ones count. */
  dist(id, parts) {
    const g = this.gun(id), list = Object.entries(g.F).filter(([n, x]) => (parts ? parts.includes(n) : x.p.visible)).map(([, x]) => { x.p.updateMatrixWorld(true); x.inv.copy(x.p.matrixWorld).invert(); return x }), v = new V3()
    return (p) => { let d = !parts || parts.includes('other') ? (this.other ? this.other.at(p) : 1) : 1; for (const x of list) { v.copy(p).applyMatrix4(x.inv); const e = x.f.at(v); if (e < d) d = e } return d }
  }
  put(side, palm, fingers, back, pose, off = 0) {
    const { a } = this.arm(side), q = this.H.handQuat([fingers[0], fingers[1], -fingers[2]], [back[0], back[1], -back[2]]), up = new V3(0, 1, 0).applyQuaternion(q)
    const pos = PALM.clone().applyQuaternion(q).negate().add(new V3(palm[0], palm[1], -palm[2])).addScaledVector(up, off)
    a.setPose(pose, pose, 0); a.place(pos, q, pos.clone().add(new V3(side === 'left' ? -0.12 : 0.12, -0.2, 0.3))); a.group.updateMatrixWorld(true); return a
  }
  /**
   * Finds the grip that touches. o: { gun, on: part it holds, touch: parts that count as contact (default: on), side, palm [x,y,f], fingers, back, pose: start,
   * press: how deep the palm may sink, aim: { finger: [x,y,f] } where a finger pad should land, loose: fingers that need not touch, roam: [mm, degrees] the palm may wander, thumb: start }
   */
  solve(o) { if (!o.starts) return this.solveOnce(o); let b = null; for (const d of o.starts) { const r = this.solveOnce({ ...o, palm: o.palm.map((x, k) => x + (d[k] || 0)) }); if (!b || r.cost < b.cost) b = r; else continue } return this.solveOnce({ ...o, palm: b.palm, fingers: b.fingers, back: b.back, pose: b.pose, roam: o.roam && [3, 4] }) }
  solveOnce(o) {
    const { skin } = this.arm(o.side), S = skin.parts, all = [...Object.keys(this.gun(o.gun).F).filter((n) => n !== 'shell' && n !== 'loader'), 'other'], solid = this.dist(o.gun, o.solid || all), hold = o.touch || o.on ? this.dist(o.gun, o.touch || [o.on]) : solid
    const pose = structuredClone(o.pose), sink = o.sink ?? 0.0009, press = o.press ?? 0.0016, W = o.flat ? [1.1, 0.8, 0.5] : [0.25, 0.7, 1.1], v = new V3(); let palm = [...o.palm], fd = [...o.fingers], bk = [...o.back]
    const set = () => this.put(o.side, palm, fd, bk, pose)
    const pen = (list, s) => Math.max(0, -skin.near(list, solid).d - s) * 16
    const pad = (i, t) => { const b = this.arm(o.side).a.bones[2 + i * 3 + 2], r = i === 4 ? 0.0112 : 0.0092, l = i === 4 ? 0.0150 : 0.0110; v.set(0, -r, -l).applyMatrix4(b.matrixWorld); return Math.hypot(v.x - t[0], v.y - t[1], v.z + t[2]) }
    const seg = (i) => { const B = this.arm(o.side).a.bones, L = this.H.skeleton().fingers[i], out = []; for (let j = 0; j < 3; j++) { const m = B[2 + i * 3 + j].matrixWorld; out.push([new V3().setFromMatrixPosition(m), new V3(0, 0, -L.len[j]).applyMatrix4(m), L.r[j + 1]]) } return out }
    /** Neighbouring fingers may not run through each other. */
    const rub = (i) => { let c = 0; const A = seg(i); for (const n of [i - 1, i + 1]) if (n >= 0 && n < 4) { const B = seg(n); for (const a of A) for (const b of B) for (const u of [0.25, 0.6, 0.95]) { const p = V.copy(a[0]).lerp(a[1], u), d = V2.subVectors(b[1], b[0]), k = Math.min(1, Math.max(0, V4.subVectors(p, b[0]).dot(d) / d.lengthSq())); c += Math.max(0, a[2] + b[2] - 0.0035 - p.distanceTo(V4.copy(b[0]).addScaledVector(d, k))) } } return c * 1.5 }
    const high = (list) => { if (o.top === undefined) return 0; let m = -9; for (let k = 0; k < list.length; k += 3) m = Math.max(m, skin.point(list[k]).y); return Math.max(0, m - o.top) * 8 }
    const finger = (i) => {
      const f = pose.fingers[i]; set(); let c = 0
      for (let j = 0; j < 3; j++) { c += pen(S.f[i][j], sink); if (!o.aim?.[i] && !o.loose?.includes(i)) c += W[j] * Math.min(0.03, Math.max(0, skin.near(S.f[i][j], hold).d)) }
      c += high(S.f[i][2]); if (o.aim?.[i]) c += pad(i, o.aim[i]) * 2.5
      c += rub(i); for (const n of [i - 1, i + 1]) if (n >= 0 && n < 4 && !o.aim?.[i] && !o.aim?.[n]) c += (Math.abs(f[0] - pose.fingers[n][0]) + Math.abs(f[1] - pose.fingers[n][1])) * 0.00004
      const r = o.pose.fingers[i]; c += Math.abs(f[2] - 0.72 * f[1]) * 0.00003 + Math.abs(f[3] - r[3]) * 0.0003; if (o.loose?.includes(i)) c += (Math.abs(f[0] - r[0]) + Math.abs(f[1] - r[1])) * 0.0001; return c
    }
    const FL = [o.mcp || [-12, 92], o.pip || [0, 104], [0, 66], [-9, 9]], TL = [[-46, 24], [-24, 66], [-6, 44], [-8, 56], [-34, 34]]
    const thumb = () => { const t = pose.thumb, r = o.pose.thumb; set(); let c = pen([...S.f[4][0]], 0.002) + pen(S.f[4][1], sink) + pen(S.f[4][2], sink) + high(S.f[4][2]) + high(S.f[4][1]); if (o.aim?.[4]) c += pad(4, o.aim[4]) * 2.5; else if (!o.loose?.includes(4)) c += 1.2 * Math.min(0.03, Math.max(0, skin.near(S.f[4][2], hold).d)) + 0.5 * Math.min(0.03, Math.max(0, skin.near(S.f[4][1], hold).d)); for (let k = 0; k < 5; k++) c += Math.abs(t[k] - r[k]) * 0.00005; return c }
    const down = (arr, lim, cost, st0, rounds) => { let b = cost(), st = st0; for (let r = 0; r < rounds; r++) { let go = true, n = 0; while (go && n++ < 12) { go = false; for (let k = 0; k < arr.length; k++) for (const s of [1, -1]) { const was = arr[k], x = Math.min(lim[k][1], Math.max(lim[k][0], was + s * st)); if (x === was) continue; arr[k] = x; const c = cost(); if (c < b - 1e-6) { b = c; go = true } else arr[k] = was } } st /= 2 } set(); return b }
    const palmCost = () => { set(); const d = skin.near(S.palm, solid).d, h = skin.near(S.palm, hold).d; return Math.max(0, -d - press) * 16 + Math.max(0, h) * (o.palmFree ? 0 : 3) }
    const tries = (arr, lim, cost, n, starts) => { let b = down(arr, lim, cost, 12, n), keep = [...arr]; for (const s0 of starts) { for (let k = 0; k < arr.length; k++) arr[k] = Math.min(lim[k][1], Math.max(lim[k][0], s0[k])); const c = down(arr, lim, cost, 12, n); if (c < b - 1e-6) { b = c; keep = [...arr] } } for (let k = 0; k < arr.length; k++) arr[k] = keep[k]; set(); return b }
    const hands = (st, n, wide) => { let c = palmCost(); for (let i = 0; i < 4; i++) { const r = o.pose.fingers[i]; c += wide ? tries(pose.fingers[i], FL, () => finger(i), n, [0.2, 0.6, 1.35].map((k) => [r[0] * k, r[1] * k, r[2] * k, r[3]])) : down(pose.fingers[i], FL, () => finger(i), st, n) } const r = o.pose.thumb; return c + (wide ? tries(pose.thumb, TL, thumb, n, [[r[0] + 14, r[1] - 12, r[2], r[3], r[4]], [r[0] - 12, r[1] + 14, r[2] + 6, r[3], r[4]]]) : down(pose.thumb, TL, thumb, st, n)) }
    // settle the palm along its own normal first
    const up = () => new V3(...bk).cross(new V3(...fd)).cross(new V3(...fd)).negate().normalize()
    // come from outside, straight at the thing, until the palm meets it
    if (!o.palmFree) { const u = up(), p0 = [...palm], at = (m) => { palm = p0.map((x, k) => x + u.getComponent(k) * m); set(); return skin.near(S.palm, solid).d < -press }; let m = 0.03; while (m > -0.03 && !at(m)) m -= 0.001; let lo = m, hi = m + 0.001; for (let i = 0; i < 6; i++) { const c = (lo + hi) / 2; if (at(c)) lo = c; else hi = c } at(hi) }
    let best = hands(16, 5, true)
    if (o.roam) {
      const [mm, deg] = o.roam, keep = () => ({ palm: [...palm], fd: [...fd], bk: [...bk], pose: structuredClone(pose) }), back = (k) => { palm = [...k.palm]; fd = [...k.fd]; bk = [...k.bk]; pose.fingers = structuredClone(k.pose.fingers); pose.thumb = [...k.pose.thumb] }
      const spin = (axis, a) => { const f = new V3(...fd).applyAxisAngle(axis, a), b = new V3(...bk).applyAxisAngle(axis, a); fd = f.toArray(); bk = b.toArray() }
      const away = () => (Math.max(0, Math.hypot(...palm.map((x, k) => x - o.palm[k])) * 1000 - mm) + Math.max(0, new V3(...fd).angleTo(new V3(...o.fingers)) * 57.3 - deg) + Math.max(0, up().angleTo(up0) * 57.3 - deg)) * 0.004, up0 = up()
      for (const s of [1, 0.5, 0.25]) for (let k = 0; k < 6; k++) for (const g of [1, -1]) {
        for (let n = 0; n < 3; n++) { const was = keep(); if (k < 3) palm[k] += g * mm * 0.0005 * s; else spin(new V3(+(k === 3), +(k === 4), +(k === 5)), g * deg * 0.5 * s / 57.3); const c = hands(4, 2) + away(); if (c < best - 1e-5) best = c; else { back(was); set(); break } }
      }
    }
    best = hands(6, 4, true); set(); const R = (a, n) => a.map((x) => +x.toFixed(n)); fd = new V3(...fd).normalize().toArray(); bk = up().toArray()
    return { cost: +(best * 1000).toFixed(1), palm: R(palm, 4), fingers: R(fd, 3), back: R(bk, 3), pose: { fingers: pose.fingers.map((f) => R(f, 0)), thumb: R(pose.thumb, 0) }, report: this.report(o.side, hold), solid: this.report(o.side, solid) }
  }
  /** Millimetres per finger: smallest distance (minus = inside) of each joint, and of the palm. */
  report(side, dist) {
    const { skin } = this.arm(side), S = skin.parts, mm = (x) => +(x * 1000).toFixed(1)
    return { palm: mm(skin.near(S.palm, dist).d), index: S.f[0].map((l) => mm(skin.near(l, dist).d)), middle: S.f[1].map((l) => mm(skin.near(l, dist).d)), ring: S.f[2].map((l) => mm(skin.near(l, dist).d)), little: S.f[3].map((l) => mm(skin.near(l, dist).d)), thumb: S.f[4].map((l) => mm(skin.near(l, dist).d)) }
  }
}
/** The palm's outward direction in [x, y, f]. */
function back2(b, f) { const z = new V3(f[0], f[1], -f[2]).normalize().negate(), x = new V3(b[0], b[1], -b[2]).cross(z).normalize(), y = new V3().crossVectors(z, x); return [y.x, y.y, -y.z] }
export const line = (p) => `{ fingers: [${p.fingers.map((f) => `[${f.map((x) => +x.toFixed(0)).join(', ')}]`).join(', ')}], thumb: [${p.thumb.map((x) => +x.toFixed(0)).join(', ')}] }`
