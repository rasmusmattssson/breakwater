import * as THREE from 'three'
import { makeBox } from '../core/physics.js'
// Placeholder arena: a flat yard with crates, walls, a ramp and a platform.
export default function createWorld(ctx) {
  const root = new THREE.Group(), colliders = []
  const mats = { concrete: 0x8d8a84, metal: 0x4f6d7a, wood: 0x9b7650, dirt: 0x6b6256 }
  const m = Object.fromEntries(Object.entries(mats).map(([k, c]) => [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: k === 'metal' ? 0.3 : 0 })]))
  const add = (center, size, surface = 'concrete', rot = [0, 0, 0]) => {
    colliders.push(makeBox({ center, size, rot, surface }))
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), m[surface])
    mesh.position.set(...center); mesh.rotation.set(...rot, 'YXZ'); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh)
  }
  add([0, -0.5, 0], [64, 1, 48], 'dirt')
  for (const [x, z, w, d] of [[0, -24, 64, 1], [0, 24, 64, 1], [-32, 0, 1, 48], [32, 0, 1, 48]]) add([x, 2, z], [w, 4, d])
  const r = ctx.rng
  for (let i = 0; i < 14; i++) add([r.pick([-1, 1]) * r.range(9, 21), 1.3, r.range(-17, 17)], [6, 2.6, 2.4], 'metal', [0, r.pick([0, Math.PI / 2, 0.4]), 0])
  for (let i = 0; i < 16; i++) add([r.pick([-1, 1]) * r.range(6, 24), 0.55, r.range(-20, 20)], [1.1, 1.1, 1.1], 'wood', [0, r() * 3, 0])
  add([0, 1.5, 0], [8, 3, 8]); add([0, 1.35, 7.2], [3, 0.3, 7.2], 'concrete', [0.43, 0, 0])
  // things to climb: a tower with a ladder, a zipline from it to the platform in the middle, boxes of 1.1, 1.6, 2.1 and 2.6 m in a row
  add([-24, 3.5, -18], [4, 7, 4], 'metal'); add([-21.94, 3.5, -18], [0.12, 7, 0.6], 'metal')
  ;[1.1, 1.6, 2.1, 2.6].forEach((h, i) => add([-12 + i * 5, h / 2, -21], [3, h, 2.4], 'metal'))
  const sun = new THREE.DirectionalLight(0xffd2a0, 3.2)
  sun.position.set(-30, 26, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 40, bottom: -40, near: 1, far: 110 })
  const hemi = new THREE.HemisphereLight(0x9db8d8, 0x6a5a48, 1.1)
  root.add(sun, sun.target, hemi)
  ctx.scene.background = new THREE.Color(0xc7b49c); ctx.scene.fog = new THREE.Fog(0xc7b49c, 40, 160)
  const vs = sun.clone(); vs.castShadow = false; ctx.viewScene.add(vs, hemi.clone())
  const row = (x, yaw) => [-15, -9, -3, 3, 9, 15].map((z) => ({ position: new THREE.Vector3(x, 0, z), yaw }))
  return {
    root, colliders, sun, hemi,
    bounds: new THREE.Box3(new THREE.Vector3(-32, -2, -24), new THREE.Vector3(32, 10, 24)),
    spawns: { blue: row(-29, -Math.PI / 2), red: row(29, Math.PI / 2) },
    ladders: [{ bottom: new THREE.Vector3(-21.5, 0, -18), top: new THREE.Vector3(-22.6, 7, -18), yaw: Math.PI / 2 }],
    ziplines: [{ from: new THREE.Vector3(-22.4, 9.2, -16.6), to: new THREE.Vector3(-3, 5.2, -2) }],
    zones: [['ship', 'A', 'Warship', 0, 17], ['warehouse', 'B', 'Warehouse', 0, 0], ['gate', 'C', 'Forest gate', 0, -17]].map(([id, letter, name, x, z]) => ({ id, letter, name, box: new THREE.Box3(new THREE.Vector3(x - 5, -1, z - 5), new THREE.Vector3(x + 5, 6, z + 5)) })),
    drops: [[-16, 10], [-8, -12], [8, 12], [16, -10], [0, 12], [0, -14]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
    shipGuns: { muzzle: new THREE.Vector3(15, 8, 40), muzzles: [new THREE.Vector3(-15, 8, 40), new THREE.Vector3(15, 8, 40)], console: new THREE.Vector3(3, 3, 0), aim() {}, fired() {} },
    update() {},
  }
}
