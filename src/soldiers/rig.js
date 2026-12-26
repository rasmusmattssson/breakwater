import * as THREE from 'three'

// The skeleton. Every bone's bind rotation is identity, so a bone's quaternion is simply
// "how far it has turned from the bind pose" and its matrix is T(position) R T(-bind).
// Bind pose: standing, facing -Z, arms 45 degrees down and forward. +X is the soldier's right.

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const names = ['hips', 'spine', 'chest', 'neck', 'head',
  'clavL', 'armL', 'foreL', 'twistL', 'handL', 'clavR', 'armR', 'foreR', 'twistR', 'handR',
  'thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR']
export const B = Object.fromEntries(names.map((n, i) => [n, i]))
export const BONES = names
export const BONE_COUNT = names.length

// arm directions in the bind pose, right side
export const ARM_U = V(0.50, -0.76, -0.42).normalize()
export const ARM_F = V(0.28, -0.62, -0.73).normalize()
export const LEN = { upper: 0.285, fore: 0.262 }
const shoulder = V(0.185, 1.415, 0.015)
const elbow = shoulder.clone().addScaledVector(ARM_U, LEN.upper)
const wrist = elbow.clone().addScaledVector(ARM_F, LEN.fore)

const right = {
  clav: V(0.03, 1.43, 0), arm: shoulder, fore: elbow, twist: elbow.clone().addScaledVector(ARM_F, 0.12), hand: wrist,
  thigh: V(0.095, 0.93, 0.005), shin: V(0.106, 0.5, -0.004), foot: V(0.114, 0.095, 0.022), toe: V(0.118, 0.03, -0.108),
}
export const BIND = []
BIND[B.hips] = V(0, 0.97, 0); BIND[B.spine] = V(0, 1.09, 0.005); BIND[B.chest] = V(0, 1.24, 0.01)
BIND[B.neck] = V(0, 1.475, 0.015); BIND[B.head] = V(0, 1.555, 0.005)
for (const [k, v] of Object.entries(right)) { BIND[B[k + 'R']] = v; BIND[B[k + 'L']] = V(-v.x, v.y, v.z) }

LEN.thigh = right.thigh.distanceTo(right.shin); LEN.shin = right.shin.distanceTo(right.foot)

export const mirror = (v) => V(-v.x, v.y, v.z)

/** Rotation whose X axis is `dir` and whose Y axis is `side` made square to it. */
const _x = V(0, 0, 0), _y = V(0, 0, 0), _z = V(0, 0, 0), _m = new THREE.Matrix4()
export function basisQuat(dir, side, out) {
  _x.copy(dir).normalize(); _y.copy(side).addScaledVector(_x, -side.dot(_x))
  if (_y.lengthSq() < 1e-8) _y.set(_x.y, -_x.x, 0).addScaledVector(_x, -(_x.y * _x.x - _x.x * _x.y))
  _y.normalize(); _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z)
  return out.setFromRotationMatrix(_m)
}

// Bind-pose frames for the limbs: bone direction plus hinge axis. IK turns these onto the solved limb.
const qi = (dir, hinge) => basisQuat(dir, hinge, new THREE.Quaternion()).invert()
const limb = (a, b, c, pole) => {
  // hinge = (offset of the middle joint) x (root to tip), the same rule the IK uses
  const n = c.clone().sub(a).normalize()
  const o = pole ? pole.clone() : b.clone().sub(a)
  o.addScaledVector(n, -o.dot(n)).normalize()
  const h = o.clone().cross(n)
  return { hinge: h, upper: qi(b.clone().sub(a), h), lower: qi(c.clone().sub(b), h), l1: a.distanceTo(b), l2: b.distanceTo(c) }
}
export const LIMB = {
  armR: limb(BIND[B.armR], BIND[B.foreR], BIND[B.handR]), armL: limb(BIND[B.armL], BIND[B.foreL], BIND[B.handL]),
  legR: limb(BIND[B.thighR], BIND[B.shinR], BIND[B.footR], V(0, 0, -1)), legL: limb(BIND[B.thighL], BIND[B.shinL], BIND[B.footL], V(0, 0, -1)),
}

// Hands are modelled closed around a gun, in the gun's own space (-Z towards the muzzle).
// `wrist` is where the wrist sits relative to the grip point, `dir` runs from wrist to knuckles, `palm` is the way the palm faces.
export const GRIP = {
  R: { wrist: V(0.014, 0.004, 0.098), dir: V(0.06, -0.06, -1).normalize(), palm: V(-1, 0, 0), bindPalm: V(-1, 0, 0.2) },
  L: { wrist: V(-0.052, -0.048, 0.072), dir: V(0.62, 0.12, -0.76).normalize(), palm: V(0.15, 1, 0.1), bindPalm: V(1, 0, 0.2) },
}
for (const s of ['R', 'L']) {
  const g = GRIP[s], f = s === 'R' ? ARM_F : mirror(ARM_F)
  const gunQ = basisQuat(g.dir, g.palm, new THREE.Quaternion()), bindQ = basisQuat(f, g.bindPalm, new THREE.Quaternion())
  g.toBind = bindQ.clone().multiply(gunQ.clone().invert())   // gun space -> bind pose
  g.fromBind = g.toBind.clone().invert()                     // hand bone turn when the gun is unrotated
}

/** A skeleton whose matrices the animator writes straight from world positions and rotations. */
export class SoldierSkeleton extends THREE.Skeleton {
  constructor() {
    const bones = names.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.copy(BIND[i]); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; b.updateMatrix(); b.matrixWorld.copy(b.matrix); return b })
    super(bones)
    this.pos = BIND.map((v) => v.clone()); this.quat = BIND.map(() => new THREE.Quaternion())
    this.dirty = true
    this.computeBoneTexture()
  }
  /** Writes one matrix per bone into the bone texture. No matrix products needed. */
  update() {
    if (!this.dirty) return
    this.dirty = false
    const m = this.boneMatrices
    for (let i = 0, o = 0; i < BONE_COUNT; i++, o += 16) {
      const q = this.quat[i], p = this.pos[i], b = BIND[i]
      const x2 = q.x + q.x, y2 = q.y + q.y, z2 = q.z + q.z
      const xx = q.x * x2, xy = q.x * y2, xz = q.x * z2, yy = q.y * y2, yz = q.y * z2, zz = q.z * z2, wx = q.w * x2, wy = q.w * y2, wz = q.w * z2
      const a = 1 - yy - zz, d = xy - wz, g = xz + wy, bb = xy + wz, e = 1 - xx - zz, h = yz - wx, c = xz - wy, f = yz + wx, k = 1 - xx - yy
      m[o] = a; m[o + 1] = bb; m[o + 2] = c; m[o + 4] = d; m[o + 5] = e; m[o + 6] = f; m[o + 8] = g; m[o + 9] = h; m[o + 10] = k
      m[o + 12] = p.x - (a * b.x + d * b.y + g * b.z); m[o + 13] = p.y - (bb * b.x + e * b.y + h * b.z); m[o + 14] = p.z - (c * b.x + f * b.y + k * b.z)
      m[o + 15] = 1
    }
    this.boneTexture.needsUpdate = true
  }
}
