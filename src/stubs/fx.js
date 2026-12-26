import * as THREE from 'three'
// Placeholder effects: tracer lines and spark dots.
export default function createFx(ctx) {
  const live = []
  const put = (o, life) => { ctx.scene.add(o); live.push({ o, life }) }
  const line = new THREE.LineBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.7 }), dot = new THREE.MeshBasicMaterial({ color: 0xffc070 }), geo = new THREE.SphereGeometry(0.04, 6, 4)
  ctx.events.on('shot', ({ muzzle, traces }) => traces.forEach((t) => put(new THREE.Line(new THREE.BufferGeometry().setFromPoints([muzzle, t.end]), line), 0.05)))
  ctx.events.on('impact', ({ point }) => { const m = new THREE.Mesh(geo, dot); m.position.copy(point); put(m, 0.3) })
  ctx.events.on('explosion', ({ position, radius }) => { const m = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.4, 16, 12), dot); m.position.copy(position); put(m, 0.2) })
  return { update(dt) { for (let i = live.length; i--;) if ((live[i].life -= dt) <= 0) { ctx.scene.remove(live[i].o); live.splice(i, 1) } } }
}
