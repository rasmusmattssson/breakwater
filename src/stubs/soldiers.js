import * as THREE from 'three'
// Placeholder soldiers: coloured capsules that fall over.
export default function createSoldiers(ctx) {
  const map = new Map(), geo = new THREE.CapsuleGeometry(0.28, 1.2, 4, 10)
  const mats = { blue: new THREE.MeshStandardMaterial({ color: 0x3f7fae }), red: new THREE.MeshStandardMaterial({ color: 0xb8452f }) }
  const add = (a) => {
    if (a.isPlayer) return
    const g = new THREE.Group(), body = new THREE.Mesh(geo, mats[a.team]); body.position.y = 0.9; body.castShadow = true
    const gun = ctx.weaponsMesh?.(a.weaponId) || new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.7), new THREE.MeshStandardMaterial({ color: 0x222222 }))
    gun.position.set(0.2, 1.35, -0.4); g.add(body, gun); ctx.scene.add(g); map.set(a, g)
    a.muzzle = (out = new THREE.Vector3()) => out.set(0.2, 1.35, -0.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), a.yaw).add(a.position)
  }
  ctx.actors.list.forEach(add)
  ctx.events.on('actor:add', ({ actor }) => add(actor))
  ctx.events.on('actor:remove', ({ actor }) => { const g = map.get(actor); if (g) ctx.scene.remove(g); map.delete(actor) })
  return {
    update(dt) {
      for (const [a, g] of map) {
        g.visible = a.alive || (a.diedAt > 0 && ctx.time.now - a.diedAt < 5)
        g.position.copy(a.position); g.rotation.y = a.yaw; g.scale.y = a.crouching ? 0.7 : 1
        g.rotation.x = THREE.MathUtils.damp(g.rotation.x, a.alive ? 0 : Math.PI / 2, 8, dt)
      }
    },
  }
}
