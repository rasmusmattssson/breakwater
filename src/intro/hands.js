import * as THREE from 'three'
import { local } from './timing.js'
import { RELOADS } from '../weapons/tuning.js'
import { WEAPONS } from '../shared/weaponData.js'

// First person for one shot: the game's own hands and rifle, driven by the film. Everything touched is put back.
export function createHands(ctx, S) {
  let was = null, raised = false; const free = () => null
  const quiet = (fn) => { const r = ctx.physics.raycast; ctx.physics.raycast = free; try { fn() } finally { ctx.physics.raycast = r } } // the film's camera is not in the port: no walls to avoid
  return {
    start() {
      const w = ctx.weapons, st = w?.state, p = ctx.player; if (!st || !w.view?.update) return
      was = { reload: st.reload, trigger: st.trigger, equip: st.equip, holster: st.holster, locked: st.locked, bobAmount: p.bobAmount, sprintAmount: p.sprintAmount, ads: p.ads, vis: ctx.viewScene.visible, grounded: p.actor.grounded }
      p.ads = 0; p.bobAmount = 0; p.sprintAmount = 0; p.actor.grounded = true; st.trigger = false; st.holster = 0
      // the end of an empty reload: the bolt goes home exactly on the beat. A gun without a bolt to rack is simply raised.
      const plan = RELOADS[st.id]?.empty?.events, bolt = plan?.find((e) => e[1] === 'bolt'); this.dur = WEAPONS[st.id]?.reloadEmpty || 2.4; this.hit = bolt; st.equip = bolt ? 1 : 0; st.locked = !!bolt
      st.reload = bolt ? { t: Math.max(0, bolt[0] - local('bolt') / this.dur), dur: this.dur, empty: true, ev: 99 } : null; quiet(() => { for (let i = 0; i < 40; i++) w.view.update(1 / 60) })
    },
    update(t, dt) {
      const w = ctx.weapons, st = w?.state; if (!was) return
      if (st.reload) { const r = st.reload, a = r.t; r.t += dt / this.dur; if (a < this.hit[0] && r.t >= this.hit[0]) { st.locked = false; w.view.thump(...this.hit[2]); S.shake(0.5, 7) } if (r.t >= 1) st.reload = null } else st.equip = Math.min(1, st.equip + dt * 1.8)
      quiet(() => w.view.update(dt))
    },
    stop() { if (!was) return; const st = ctx.weapons.state, p = ctx.player; st.reload = was.reload; st.trigger = was.trigger; st.equip = was.equip; st.holster = was.holster; st.locked = was.locked; p.bobAmount = was.bobAmount; p.sprintAmount = was.sprintAmount; p.ads = was.ads; p.actor.grounded = was.grounded; ctx.viewScene.visible = was.vis; was = null; quiet(() => { for (let i = 0; i < 4; i++) ctx.weapons.view.update(1 / 30) }) },
  }
}
