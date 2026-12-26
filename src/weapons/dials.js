import * as THREE from 'three'
import { Spring, sample } from './spring.js'

// The small works of the two launchers on screen. view.js calls it once per frame.
// Flurry: the snowballs in the basket (info.rack) and the pressure gauge (info.gauge). Midnight: the tube that breaks open, the rocket in it, the match that falls, and the clock (info.clock).
const { clamp, lerp, damp } = THREE.MathUtils

export function createDials() {
  const air = new Spring(1, 130, 9), time = new Spring(1, 60, 11), arm = new Spring(1, 900, 34), axis = new THREE.Vector3(), one = new Float64Array(1)
  let was = 0, open = 0
  return {
    equip(st) { was = st.rounds; air.x[0] = 0.5; time.x[0] = st.rounds > 0 ? 0 : -1; time.v[0] = 0; arm.x[0] = st.rounds > 0 ? 0 : 1; arm.v[0] = 0; open = 0 },
    update(dt, parts, info, T, track, reload, st) {
      const t = track ? reload.t : 0, fresh = track && t > track.swap, fired = st.rounds < was; was = st.rounds
      if (info.rack) parts[info.rack.part].count = Math.min(info.rack.at.length, fresh ? 99 : st.rounds)
      if (info.gauge) { // the needle jumps down with every shot, creeps back, and climbs with the pump
        const G = info.gauge; if (fired) air.hit(0, -5.5)
        const full = 0.34 + 0.6 * Math.min(1, st.rounds / st.stats[st.id].mag), share = track?.air ? sample(track.air, t, one, 1)[0] : 1
        air.to(clamp((fresh ? 0.94 : full) * share, 0, 1)).step(dt); parts.needle.quaternion.setFromAxisAngle(axis.set(...G.axis), lerp(G.from, G.to, clamp(air.x[0], 0, 1.02)))
      }
      if (!info.single) return
      parts.mag.visible = track ? fresh : st.rounds > 0
      open = track ? sample(track.open, t, one, 1)[0] : damp(open, 0, 18, dt); parts.tube.rotation.x = -open * T.tubeOpen // the muzzle goes down
      // twelve: loaded. The shot lets the clock run back to five past eleven, loading winds it up again
      if (track) { time.x[0] = -sample(track.wind, t, one, 1)[0]; time.v[0] = 0 } else time.to(st.rounds > 0 ? 0 : -1).step(dt)
      const h = time.x[0] * 0.917; parts.minute.rotation.z = -h * Math.PI * 2; parts.hour.rotation.z = -h * Math.PI / 6
      arm.to(track ? 1 - sample(track.cock, t, one, 1)[0] : st.rounds > 0 ? 0 : 1).step(dt); parts.striker.rotation.x = -clamp(arm.x[0], -0.1, 1.05) * T.armFall
    },
  }
}
