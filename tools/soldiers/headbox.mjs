// How far heads and hats stick out of the hit volumes (src/core/physics.js), standing and crouched, aiming or not, level, up and down.
//   node tools/shot.mjs --port 5213 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/soldiers/headbox.mjs
import { setup, P } from './lib.mjs'
export default async (t) => {
  const { run } = t; await setup(t)
  const out = await run(async () => {
    const { HITBOX } = await import('/src/core/physics.js'), { BIND } = await import('/src/soldiers/rig.js'), q = new (window.__game.THREE.Vector3)(), g = window.__game, H = window.__h, S = g.soldiers, T = g.THREE, v = new T.Vector3(), rows = []
    const far = (p, [lo, hi, r]) => Math.hypot(p.x, p.y - Math.min(hi, Math.max(lo, p.y)), p.z) - r
    for (const crouch of [false, true]) for (const ads of [true, false]) for (const pitch of [0, 0.5, -0.5]) for (const i of [0, 1, 6, 7]) {
      H.clear(); H.cam([0, 1.5, 9], [0, 1.2, 13]); const a = H.place(i, { x: 0, z: 13, y: 0, yaw: 0, ads, crouch, pitch }); g.step(1.2); const b = S.live.get(a).body, box = HITBOX[crouch ? 'crouch' : 'stand']; b.mesh.updateMatrixWorld(true)
      const res = {}; for (const [name, m, keep] of [['face', b.head, (y) => y > 1.52], ['hat', b.mesh, (y) => y > 1.665]]) {
        const p = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight; let worst = -1, n = 0, outN = 0; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); if (!keep(v.y)) continue; const o = v.clone(); v.set(0, 0, 0); for (let j = 0; j < 4; j++) { const w = sw.getComponent(k, j), bn = si.getComponent(k, j); if (w) v.addScaledVector(q.copy(o).sub(BIND[bn]).applyQuaternion(b.skel.quat[bn]).add(b.skel.pos[bn]), w) } v.sub(a.position); const d = Math.min(...Object.values(box).map((c) => far(v, c))); n++; if (d > 0.005) outN++; if (d > worst) worst = d }
        res[name] = `${(worst * 100).toFixed(1).padStart(5)} cm, ${String(Math.round(100 * outN / n)).padStart(3)}% outside`
      }
      const h = b.skel.pos[4]; rows.push(`${crouch ? 'crouch' : 'stand '} ${ads ? 'aim  ' : 'ready'} pitch ${String(pitch).padStart(4)}  look ${i}  face ${res.face}   hat ${res.hat}   head joint ${(100 * (h.x - a.position.x)).toFixed(1)} right, ${(100 * (a.position.z - h.z)).toFixed(1)} forward, ${(100 * h.y).toFixed(0)} up`)
    }
    return rows
  })
  console.log(out.join('\n'))
}
