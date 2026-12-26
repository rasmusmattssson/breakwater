// Simple frag grenades for the Node simulation: gravity, bounces, a 3 second fuse and the contract's events.
import * as THREE from 'three'
import { OTHER_WEAPONS } from '../../src/shared/weaponData.js'
export function fakeGrenades(ctx, gravity = Number(process.env.GRAV || 14)) {
  const live = [], d = new THREE.Vector3(), log = []
  return {
    live, log,
    throwGrenade({ owner, origin, velocity }) {
      const g = { owner, p: origin.clone(), v: velocity.clone(), t: OTHER_WEAPONS.frag.fuse, from: origin.clone(), get position() { return this.p }, get velocity() { return this.v }, get fuse() { return this.t } }
      live.push(g); ctx.events.emit('grenade:throw', { actor: owner, position: g.p.clone() })
      return true
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const g = live[i]; g.t -= dt; g.v.y -= gravity * dt
        const len = g.v.length() * dt
        if (len > 1e-5) {
          d.copy(g.v).normalize()
          const h = ctx.physics.raycast(g.p, d, len + 0.06, 'blocksMove')
          if (h) {
            const sp = g.v.length()
            g.p.copy(h.point).addScaledVector(h.normal, 0.07)
            const vn = g.v.dot(h.normal); g.v.addScaledVector(h.normal, -1.42 * vn).multiplyScalar(0.62)
            if (sp > 1) ctx.events.emit('grenade:bounce', { position: g.p.clone(), speed: sp, surface: h.surface })
          } else g.p.addScaledVector(g.v, dt)
        }
        if (g.t <= 0) { live.splice(i, 1); log.push({ from: g.from, at: g.p.clone(), owner: g.owner }); ctx.combat.explode({ position: g.p, attacker: g.owner, weaponId: 'frag' }) }
      }
    },
  }
}
