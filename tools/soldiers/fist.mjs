// The left hand, round the gun and as a fist (`body.fist = true`, for soldiers without a gun in that hand).
//   WEAPON=smg node tools/shot.mjs --port 5213 --query "only=soldiers&auto=1&manual=1&seed=7" --script tools/soldiers/fist.mjs
import { setup } from './lib.mjs'
import fs from 'node:fs'
const E = process.env
export default async (t) => {
  const { run } = t; await setup(t)
  const url = await run(async (o) => {
    const g = window.__game, T = g.THREE, H = window.__h, src = g.renderer.domElement, c = document.createElement('canvas'), W = 460, h = 460; c.width = 5 * W; c.height = 2 * h; const x = c.getContext('2d'), out = []
    for (const [r, weapon] of ['smg', 'pistol'].entries()) {
      H.clear(); g.step(.1); H.cam([-1, 1, 14], [0, 1, 13], 30); const a = H.place(o.i, { x: -3, z: 13, yaw: -Math.PI / 2, ads: false, weapon, sprint: true, v: [5.4, 0] }); g.step(1.0)
      for (let k = 0; k < 5; k++) {
        g.step(k === 4 ? .8 : .11)
        const b = g.soldiers.live.get(a).body; b.fist = k === 1 || k === 3; if (k === 4) { a.sprinting = false; H.script.get(a).v = [0, 0]; g.step(.8) }
        const p = b.skel.pos[g.soldiers.B?.handL ?? o.hand], f = new T.Vector3(-.75, .25, -.65).applyAxisAngle(new T.Vector3(0, 1, 0), 0).multiplyScalar(.85)
        H.cam([p.x + (k === 4 ? .5 : .15), p.y + .22, p.z - .75], [p.x, p.y, p.z], 34); g.step(1 / 120); const s = Math.min(src.width / W, src.height / h); x.drawImage(src, (src.width - W * s) / 2, (src.height - h * s) / 2, W * s, h * s, k * W, r * h, W, h)
        out.push(`${weapon} ${k}: fist ${b.fist} range ${b.mesh.geometry.drawRange.start} ${b.mesh.geometry.drawRange.count}`)
      }
    }
    for (const b of g.soldiers.bodies) b.fist = false; return [c.toDataURL('image/png'), out.join('\n')]
  }, { i: +(E.I || 0), hand: +(E.HAND || 9) })
  fs.mkdirSync('shots/soldiers', { recursive: true }); fs.writeFileSync('shots/soldiers/fist.png', Buffer.from(url[0].split(',')[1], 'base64')); console.log(url[1] + '\nsaved shots/soldiers/fist.png')
}
