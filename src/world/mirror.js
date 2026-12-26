import * as THREE from 'three'

// A second look at the scene from below a flat surface, for puddles and water.
// It only draws layer 3: the big shapes, simple stand-ins for the detailed ones, the backdrop and the sky.
export const MIRROR_LAYER = 3
const all = []; let part = 1
/** 1 = as sharp as they were made, 0.5 = half as many points along each side. */
export function sizeMirrors(k) { part = k }
/** Draws every mirror that was in view in the last picture, before the picture itself begins. In the middle of it (from onBeforeRender, where one comes into view) the graphics card has to put the half-finished picture away and fetch it again. */
export function drawMirrors(camera) { for (const m of all) m.early(camera) }

export function createMirror(renderer, scene, y, scale) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const cam = new THREE.PerspectiveCamera(), uniforms = { uMir: { value: rt.texture }, uMirM: { value: new THREE.Matrix4() } }
  const size = new THREE.Vector2(), pos = new THREE.Vector3(), look = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), n = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(0, y, 0)
  let dirty = true, lights = 0, busy = false, seen = false
  cam.layers.set(MIRROR_LAYER)
  const mirror = {
    uniforms, target: rt,
    /** Call once per frame before drawing. */
    refresh() { dirty = true },
    /** Call from onBeforeRender of the surface: draws the mirrored view for this camera, once per frame. */
    render(camera) { if (camera.layers.mask !== 1 << MIRROR_LAYER) seen = true; mirror.draw(camera) },
    early(camera) { if (seen) { seen = false; camera.updateMatrixWorld(); mirror.draw(camera) } },
    draw(camera) {
      if (!dirty || busy || camera.position.y <= y + 0.02) return
      dirty = false; busy = true
      if (lights-- <= 0) { lights = 90; scene.traverse((o) => { if (o.isLight) o.layers.enable(MIRROR_LAYER) }) } // same lights in both views, so three can share shaders
      renderer.getDrawingBufferSize(size); const w = Math.max(4, Math.floor(size.x * scale * part)), h = Math.max(4, Math.floor(size.y * scale * part)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
      const e = camera.matrixWorld.elements
      pos.set(e[12], 2 * y - e[13], e[14]); look.set(-e[8], e[9], -e[10]).add(pos)
      cam.position.copy(pos); cam.up.set(e[4], -e[5], e[6]); cam.lookAt(look); cam.updateMatrixWorld() // the mirrored view, without flipping left and right in the matrix
      cam.projectionMatrix.copy(camera.projectionMatrix)
      uniforms.uMirM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse)
      // clip everything below the surface with a slanted near plane
      plane.setFromNormalAndCoplanarPoint(n, at).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant + 0.01)
      const P = cam.projectionMatrix.elements
      q.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); clip.multiplyScalar(2 / clip.dot(q))
      P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1; P[14] = clip.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
      const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, ac = renderer.autoClear
      renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, cam)
      renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = ac; busy = false
    },
  }
  all.push(mirror); return mirror
}
