import * as THREE from 'three'

// Slow camera moves through the best views, one after the other. Each shot drifts from one place
// to another while looking from one target to another. The title and the menu stand on the left and
// the panel on the right, so what matters sits left of the middle and high in the picture.
const SHOTS = [
  { pos: [[23.5, 1.2, 17.4], [18.0, 1.7, 17.6]], look: [[-3, 8.4, 1.6], [-4, 9.0, 3.0]] }, // the tree against the last light in the west
  { pos: [[-20.9, 1.6, -2.1], [-22.4, 1.5, -1.5]], look: [[-29, 3.0, -3.6], [-29, 3.1, -3.2]] }, // the cocoa stall
  { pos: [[-17.6, 1.3, 15.4], [-14.6, 1.7, 15.7]], look: [[0, 7.8, 18.4], [1.5, 8.0, 18.2]] }, // along the quay: workshop door, the big tree and the ship
  { pos: [[-11.4, 1.5, 4.6], [-6.2, 2.0, 5.0]], look: [[2, 2.6, -1.2], [6, 2.4, -1.6]] }, // Santa's workshop
  { pos: [[-30.5, 10.5, -13.5], [-25.5, 12.0, -15.5]], look: [[1, 6.0, 20], [3, 6.0, 20]] }, // over the yard towards the tree
  { pos: [[-47, 3.0, 38], [-38, 5.0, 41]], look: [[4, 9.5, 20], [6, 9.5, 20]] }, // from the ice: warship, tree and cranes
]
const TIME = 11, look = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3()
const mix = (out, [p, q], k) => out.copy(a.fromArray(p)).lerp(b.fromArray(q), k)

export function menuCamera(t, camera) {
  const i = Math.floor(t / TIME) % SHOTS.length, k = (t % TIME) / TIME, s = SHOTS[i]
  mix(camera.position, s.pos, k); mix(look, s.look, k)
  camera.position.y += Math.sin(t * 0.5) * 0.03; camera.up.set(0, 1, 0); camera.lookAt(look)
}
export const MENU = { SHOTS, TIME }
