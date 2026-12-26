// The snowball launcher's three sight beads: how far away does a snowball land where each bead points? The gun camera and the world camera do not have the same field of view, so this is measured, not drawn.
//   node tools/shot.mjs --port 5223 --size 1600x900 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/weapons/beads.mjs
export default async ({ run }) => console.log(await run(() => {
  const g = window.__game, W = g.weapons, V = g.THREE.Vector3, me = g.player.actor, out = []; g.post.render = () => {}; g.match.timeLeft = 9999
  g.actors.spawn(me, { position: new V(0, 0, 0), yaw: 0 }); W.giveSpecial('snowball'); g.step(2); me.pitch = 0; g.input.set('ads', true); g.step(1.2)
  const gun = W.view.gun.mesh, C = g.camera; gun.updateWorldMatrix(true, true); g.viewCamera.updateMatrixWorld(); C.updateMatrixWorld()
  const front = gun.children.find((c) => c.name === 'front'), base = front.getWorldPosition(new V()), up = new V(0, 1, 0).transformDirection(gun.matrixWorld)
  const spec = { speed: 38, gravity: 9.5, loft: 0.058 }
  for (const [name, drop] of [['top', 0], ['middle', 0.0246], ['bottom', 0.0474]]) {
    const p = base.clone().addScaledVector(up, -drop).project(g.viewCamera), ray = new V(p.x, p.y, 0.5).unproject(C).sub(C.position).normalize(), angle = Math.asin(ray.y) - Math.asin(new V(0, 0, -1).applyQuaternion(C.quaternion).y)
    // the ball leaves the eye `loft` above the middle of the picture; the bead lies `angle` from the middle. Where do the two meet again?
    let x = 0, y = 0, vx = spec.speed * Math.cos(spec.loft), vy = spec.speed * Math.sin(spec.loft), was = 1, meet = null; for (let i = 0; i < 600 && meet === null; i++) { vy -= spec.gravity / 60; x += vx / 60; y += vy / 60; const over = y - Math.tan(angle) * x; if (over < 0 && was >= 0 && i > 1) meet = x; was = over }
    out.push(`${name} bead: ${(-angle * 180 / Math.PI).toFixed(2)} degrees below the middle, a snowball meets it at ${meet?.toFixed(1)} m`)
  }
  return out.join('\n')
}))
