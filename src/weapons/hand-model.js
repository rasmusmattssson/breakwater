import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MODELS } from '../shared/models.js'
import { SURF, armMaterial } from './hand-material.js'

// The gloved hand and sleeve made in Blender (blender/hands_build.py), made ready for the game: all pieces in one geometry,
// skinned to the 35 bones of hands.js, with fur grown on the cuff.

/** Is the Blender hand there, pictures included? Otherwise hands.js builds its own from code. */
export const hasModel = () => { const m = MODELS.hands; return !!(m && m.parts && m.mask && m.normal && m.zone) }
export const modelMaterial = ({ volume }) => armMaterial({ volume, maps: MODELS.hands })

const SHELLS = 15, HAIR = 0.0064
/** Metres per unit of the texture layout, so that weave and stitches come out the same size everywhere. */
function metric(P, T, I) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let A = 0, U = 0
  for (let i = 0; i < I.count; i += 3) {
    const [x, y, z] = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; a.fromBufferAttribute(P, x); b.fromBufferAttribute(P, y).sub(a); c.fromBufferAttribute(P, z).sub(a); A += b.cross(c).length()
    U += Math.abs((T.getX(y) - T.getX(x)) * (T.getY(z) - T.getY(x)) - (T.getY(y) - T.getY(x)) * (T.getX(z) - T.getX(x)))
  }
  return Math.sqrt(A / Math.max(U, 1e-9))
}
function piece({ geometry, surface, bones }) {
  const a = geometry.attributes, n = a.position.count, map = bones.map((b) => +b.slice(1)), id = SURF[surface] ?? 0, k = id < 4 ? metric(a.position, a.uv, geometry.index) : 0, layers = id === SURF.fur ? SHELLS + 1 : 1, N = n * layers
  const P = new Float32Array(N * 3), M = new Float32Array(N * 3), T = new Float32Array(N * 4), U = new Float32Array(N * 2), S = new Float32Array(N * 3), J = new Uint16Array(N * 4), W = new Float32Array(N * 4), I = new Uint32Array(geometry.index.count * layers)
  for (let l = 0, o = 0; l < layers; l++) for (let i = 0; i < n; i++, o++) {
    const h = l / SHELLS, rim = id === SURF.fur && a.uv.getY(i) < 0.9551 ? 0 : 1, e = rim * l * HAIR / SHELLS, x = a.normal.getX(i), y = a.normal.getY(i), z = a.normal.getZ(i)
    P[o * 3] = a.position.getX(i) + x * e; P[o * 3 + 1] = a.position.getY(i) + y * e - 0.0016 * h * h * rim; P[o * 3 + 2] = a.position.getZ(i) + z * e - 0.0022 * h * h * rim // hairs hang a little and lie towards the hand; at the back rim (sunk in the cloth) they have no length, so nothing stands off the sleeve
    M[o * 3] = x; M[o * 3 + 1] = y; M[o * 3 + 2] = z; U[o * 2] = a.uv.getX(i); U[o * 2 + 1] = a.uv.getY(i); S[o * 3] = id; S[o * 3 + 1] = h; S[o * 3 + 2] = k
    if (a.tangent && id < 4) for (let c = 0; c < 4; c++) T[o * 4 + c] = a.tangent.getComponent(i, c); else { T[o * 4 + (Math.abs(x) < 0.7 ? 0 : 1)] = 1; T[o * 4 + 3] = 1 }
    let s = 0; for (let c = 0; c < 4; c++) { J[o * 4 + c] = map[a.skinIndex.getComponent(i, c)] ?? 0; s += W[o * 4 + c] = a.skinWeight.getComponent(i, c) } for (let c = 0; c < 4; c++) W[o * 4 + c] /= s || 1
  }
  for (let l = 0, o = 0; l < layers; l++) for (let i = 0; i < geometry.index.count; i++) I[o++] = geometry.index.getX(i) + l * n
  const g = new THREE.BufferGeometry(), set = (name, arr, size) => g.setAttribute(name, new THREE.BufferAttribute(arr, size))
  set('position', P, 3); set('normal', M, 3); set('tangent', T, 4); set('uv', U, 2); set('aSurf', S, 3); set('skinIndex', J, 4); set('skinWeight', W, 4); g.setIndex(new THREE.BufferAttribute(I, 1)); return g
}
/** One geometry, right hand. */
export const modelGeometry = () => mergeGeometries(Object.values(MODELS.hands.parts).flat().sort((a, b) => (SURF[a.surface] === 4) - (SURF[b.surface] === 4)).map(piece))
