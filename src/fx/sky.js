import * as THREE from 'three'

/** What lights the smoke: the sun and the average sky and ground light, measured on a small white ball. */
export function measureSky(ctx) {
  const { renderer, scene, world } = ctx
  const out = { dir: new THREE.Vector3(-0.6, 0.5, 0.4), sun: new THREE.Color(1, 0.8, 0.6), up: new THREE.Color(0.3, 0.38, 0.5), down: new THREE.Color(0.2, 0.17, 0.14), wind: new THREE.Vector3(0.5, 0, 0.22) }
  const sun = world.sun
  if (sun?.isLight) {
    sun.updateMatrixWorld(); sun.target?.updateMatrixWorld()
    out.dir.setFromMatrixPosition(sun.matrixWorld)
    if (sun.target) out.dir.sub(new THREE.Vector3().setFromMatrixPosition(sun.target.matrixWorld))
    if (out.dir.lengthSq() < 1e-6) out.dir.set(-0.6, 0.5, 0.4)
    out.dir.normalize(); out.sun.copy(sun.color).multiplyScalar(sun.intensity / Math.PI)
  }
  try {
    const s = new THREE.Scene(); s.environment = scene.environment; s.environmentIntensity = scene.environmentIntensity; s.environmentRotation.copy(scene.environmentRotation)
    scene.traverse((o) => { if (o.isHemisphereLight || o.isAmbientLight) s.add(o.clone()) })
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 })); s.add(ball)
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); cam.position.z = 4
    const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }), old = renderer.getRenderTarget(), px = new Uint16Array(4)
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam)
    const read = (x, y, c) => { renderer.readRenderTargetPixels(rt, x, y, 1, 1, px); c.setRGB(...[0, 1, 2].map((i) => THREE.DataUtils.fromHalfFloat(px[i]))) }
    const up = new THREE.Color(), down = new THREE.Color(); read(8, 14, up); read(8, 1, down)
    renderer.setRenderTarget(old); rt.dispose(); ball.geometry.dispose(); ball.material.dispose()
    if (up.r + up.g + up.b > 0.01 && Number.isFinite(up.r)) { out.up.copy(up); out.down.copy(down) }
  } catch (e) { console.warn('[fx] sky measurement failed, using defaults', e) }
  return out
}
