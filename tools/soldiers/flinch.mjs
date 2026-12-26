// Hit a standing soldier from four sides, in the torso, head and legs: how far does the body move along the bullet's direction?
import { setup } from './lib.mjs'
export default async (t) => {
  await setup(t)
  const out = await t.run(async () => {
    const g = window.__game, H = window.__h, V = g.THREE.Vector3, B = (await import('/src/soldiers/rig.js')).B, rows = []
    for (const yaw of [0, 1.1]) for (const part of ['torso', 'head', 'legs']) for (const [name, ang] of [['front', 0], ['back', Math.PI], ['left', -Math.PI / 2], ['right', Math.PI / 2]]) {
      const row = [yaw, part, name]
      const peak = (hit) => { // the same soldier with and without the hit, so that breathing and sway do not count
        H.clear(); const a = H.place(0, { x: 0, z: 16, yaw, ads: true }); g.step(1, 1 / 60)
        const s = g.soldiers.live.get(a).body.skel, back = yaw + ang, dir = new V(Math.sin(back), 0, Math.cos(back)) // from in front: the bullet flies towards +Z of the soldier
        if (hit) g.combat.damage(a, 25, { weaponId: 'ar', part, dir, point: new V(a.position.x, part === 'head' ? 1.65 : part === 'legs' ? 0.5 : 1.25, a.position.z) })
        const tr = []; for (let f = 0; f < 30; f++) { g.step(1 / 60, 1 / 60); tr.push([s.pos[B.head].clone(), s.pos[B.chest].clone()]) } return { tr, dir }
      }
      const a = peak(false), b = peak(true), best = [0, 0], tmp = new V()
      for (let f = 0; f < 30; f++) for (let k = 0; k < 2; k++) { const d = tmp.subVectors(b.tr[f][k], a.tr[f][k]).dot(b.dir) * 100; if (Math.abs(d) > Math.abs(best[k])) best[k] = d }
      rows.push([...row, best[0].toFixed(1), best[1].toFixed(1)].join('\t'))
    }
    return rows
  })
  console.log('yaw\tpart\tfrom\thead cm\tchest cm (positive = pushed along the bullet)'); console.log(out.join('\n'))
}
