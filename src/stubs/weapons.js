import * as THREE from 'three'
import { WEAPONS } from '../shared/weaponData.js'
// Placeholder gun: a box that shoots, aims and reloads.
export function buildWeaponMesh(id) {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x25282b, roughness: 0.5, metalness: 0.6 })
  const L = { ar: 0.7, smg: 0.5, shotgun: 0.8, sniper: 1.05, pistol: 0.2 }[id] || 0.6
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, L), mat); b.position.z = -L / 2 + 0.15; g.add(b)
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.05), mat); h.position.y = -0.09; g.add(h)
  const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, 0.01, -L + 0.15); g.add(muzzle)
  return g
}
export default function createWeapons(ctx) {
  const { player, input, events, viewScene, viewCamera } = ctx
  const actor = player.actor, state = {}
  let id = 'ar', gun = null, cool = 0, reload = 0
  const fresh = () => { for (const k of [ctx.loadout.primary, ctx.loadout.secondary]) state[k] = { mag: WEAPONS[k].mag, reserve: WEAPONS[k].reserve } }
  const equip = (k) => { id = k; actor.weaponId = k; reload = 0; if (gun) viewScene.remove(gun); gun = buildWeaponMesh(k); viewScene.add(gun); events.emit('weapon:equip', { weaponId: k }) }
  fresh(); equip('ar')
  events.on('spawn', ({ actor: a }) => { if (a === actor) { fresh(); equip(ctx.loadout.primary) } })
  actor.muzzle = (out = new THREE.Vector3()) => out.set(0.12, -0.1, -0.7).applyQuaternion(ctx.camera.quaternion).add(ctx.camera.position)
  const w = {
    buildWeaponMesh, grenades: 2,
    get current() { return { id, ...state[id], reloading: reload > 0, spread: 0.03 } },
    setLoadout(l) { Object.assign(ctx.loadout, l) },
    throwGrenade() {},
    refill() { fresh() },
    update(dt) {
      const d = WEAPONS[id], s = state[id], can = player.canAct && input.active
      cool -= dt
      if (reload > 0 && (reload -= dt) <= 0) { const n = Math.min(d.mag - s.mag, s.reserve); s.mag += n; s.reserve -= n }
      actor.reloading = reload > 0
      const ads = can && input.down('ads') && reload <= 0
      player.ads = THREE.MathUtils.clamp(player.ads + (ads ? dt : -dt) / d.adsTime, 0, 1)
      player.adsFov = d.adsFov; player.moveScale = THREE.MathUtils.lerp(d.move, d.moveAds, player.ads); player.blockSprint = can && input.down('fire')
      if (can && input.pressed('reload') && s.mag < d.mag && s.reserve && reload <= 0) { reload = d.reload; events.emit('reload', { actor, weaponId: id }) }
      if (can && input.pressed('swap')) equip(id === ctx.loadout.primary ? ctx.loadout.secondary : ctx.loadout.primary)
      if (can && (d.auto ? input.down('fire') : input.pressed('fire')) && cool <= 0 && reload <= 0) {
        if (s.mag <= 0) { reload = d.reload; return }
        s.mag--; cool = 60 / d.rpm
        const f = new THREE.Vector3(0, 0, -1).applyQuaternion(ctx.camera.quaternion), sp = THREE.MathUtils.lerp(d.spreadHip, d.spreadAds, player.ads)
        ctx.combat.fire({ shooter: actor, weaponId: id, origin: ctx.camera.position.clone(), dirs: Array.from({ length: d.pellets }, () => ctx.combat.spread(f, sp)), muzzle: actor.muzzle() })
        player.kick(d.recoil[0], (Math.random() - 0.5) * d.recoil[1])
      }
      gun.position.set(THREE.MathUtils.lerp(0.14, 0, player.ads), -0.13 + 0.05 * player.ads + (reload > 0 ? -0.12 : 0), -0.35 + Math.max(0, cool) * 0.3)
      gun.rotation.set(reload > 0 ? -0.5 : 0, 0, 0)
    },
  }
  return w
}
