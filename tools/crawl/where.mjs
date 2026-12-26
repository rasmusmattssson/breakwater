// Where does a crawl stop, and against what? AT=[x,y,z,yaw]
import { kit } from './lib.mjs'
export default async (t) => {
  const k = await kit(t), AT = JSON.parse(process.env.AT || '[-6,0,14,-1.57]')
  await k.put(...AT); await k.tap('Z'); await k.go(1); await k.down('W')
  for (let i = 0; i < 8; i++) { await k.go(0.25); const l = await k.look(); console.log(l.p.map((v) => v.toFixed(2)).join(), 'body', l.body.toFixed(2), 'v', l.v.toFixed(2), 'phase', l.phase.toFixed(2)) }
  console.log(await t.run(() => { const g = window.__game, a = g.player.actor, P = a.prone, V = g.THREE.Vector3, out = []; for (const d of [-0.1, 0.3, 0.7, 1.1, 1.42]) { const x = a.position.x + Math.sin(P.yaw) * d, z = a.position.z + Math.cos(P.yaw) * d, gr = g.physics.groundAt(x, z, a.position.y + 0.34, 1), s = new V(x, (gr ? gr.y : a.position.y) + 0.49, z), b = s.clone(); g.physics.resolveSphere(s, 0.21); const near = g.physics.colliders.filter((c) => c.blocksMove && c.aabb.distanceToPoint(b) < 0.24).map((c) => c.surface + ' y' + c.aabb.min.y.toFixed(2) + '..' + c.aabb.max.y.toFixed(2)); out.push([d, gr && +gr.y.toFixed(2), s.sub(b).toArray().map((v) => +v.toFixed(3)).join(), near.join(' | ')]) } return JSON.stringify(out) }))
}
