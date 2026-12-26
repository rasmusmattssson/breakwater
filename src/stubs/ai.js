import * as THREE from 'three'
import { WEAPONS } from '../shared/weaponData.js'
// Placeholder bots: walk to random points and shoot what they see.
export default function createAI(ctx) {
  const mem = new Map(), e = new THREE.Vector3(), t = new THREE.Vector3()
  return {
    update(dt) {
      for (const a of ctx.actors.list) {
        if (!a.isBot || !a.alive) continue
        let m = mem.get(a); if (!m) mem.set(a, (m = { path: null, i: 0, think: Math.random(), cool: 0, target: null }))
        m.think -= dt; m.cool -= dt
        if (m.think <= 0) {
          m.think = 0.25; m.target = null; let bd = 60; a.eye(e)
          for (const o of ctx.actors.enemiesOf(a)) if (o.alive) { const d = o.position.distanceTo(a.position); if (d < bd && ctx.physics.lineClear(e, o.eye(t))) { bd = d; m.target = o } }
          if (!m.path || m.i >= m.path.length) { m.path = ctx.nav.findPath(a.position, ctx.nav.randomPoint()); m.i = 0 }
        }
        let vx = 0, vz = 0
        if (ctx.match.state !== 'playing') m.target = null
        else if (m.path && m.i < m.path.length) {
          const p = m.path[m.i], dx = p.x - a.position.x, dz = p.z - a.position.z, d = Math.hypot(dx, dz)
          if (d < 0.4) m.i++; else { const s = m.target ? 2 : 4; vx = dx / d * s; vz = dz / d * s; if (!m.target) a.yaw = Math.atan2(-dx, -dz) }
        }
        a.velocity.x = THREE.MathUtils.damp(a.velocity.x, vx, 8, dt); a.velocity.z = THREE.MathUtils.damp(a.velocity.z, vz, 8, dt)
        ctx.physics.moveBody(a, dt)
        if (m.target?.alive) {
          m.target.eye(t).sub(a.eye(e)); a.yaw = Math.atan2(-t.x, -t.z); a.pitch = Math.asin(THREE.MathUtils.clamp(t.y / t.length(), -1, 1))
          if (m.cool <= 0) { const w = WEAPONS[a.weaponId]; m.cool = 60 / w.rpm + (Math.random() < 0.2 ? 0.7 : 0); ctx.combat.fire({ shooter: a, weaponId: a.weaponId, origin: a.eye(), dirs: [ctx.combat.spread(a.forward(), 0.05)], muzzle: a.muzzle() }) }
        }
      }
    },
  }
}
